-- A step into ranks 2–20 costs 40 points. A step into rank 21 or later costs 3.
create or replace function public.rank_point_drop(from_rank integer, to_rank integer)
returns numeric language sql immutable set search_path = '' as $$
 select greatest(0,least(to_rank,20)-from_rank)*40
   + greatest(0,to_rank-greatest(from_rank,20))*3
   where to_rank >= from_rank
 union all select 0::numeric where to_rank < from_rank
$$;

create or replace function public.save_ranked_level(target_id uuid, details jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  old_level public.levels%rowtype;
  new_level public.levels%rowtype;
  target_rank integer;
  gap integer;
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  target_rank := (details->>'rank')::integer;
  if target_rank is null or target_rank not between 1 and 100 then
    raise exception 'Rank must be between 1 and 100';
  end if;
  lock table public.levels in exclusive mode;
  set constraints public.levels_rank_key deferred;
  if target_id is not null then
    select * into old_level from public.levels where id=target_id;
    if not found then raise exception 'Level not found'; end if;
  end if;
  new_level := jsonb_populate_record(old_level, details);
  if new_level.name is null or char_length(new_level.name) not between 1 and 100
     or new_level.points is null or new_level.points < 0 then
    raise exception 'Invalid level details';
  end if;
  if target_id is null then
    select min(n) into gap from generate_series(target_rank,100) n
      where not exists(select 1 from public.levels l where l.rank=n);
    if gap is null then raise exception 'No space below this rank. Free a slot first.'; end if;
    update public.levels set rank=rank+1, points=greatest(0,points-public.rank_point_drop(rank,rank+1)) where rank>=target_rank and rank<gap;
  elsif old_level.rank<>target_rank and exists(select 1 from public.levels where rank=target_rank) then
    if target_rank<old_level.rank then
      update public.levels set rank=rank+1, points=greatest(0,points-public.rank_point_drop(rank,rank+1)) where rank>=target_rank and rank<old_level.rank;
    else
      update public.levels set rank=rank-1 where rank>old_level.rank and rank<=target_rank;
    end if;
  end if;
  if target_id is null then
    insert into public.levels(rank,name,creator,verifier,points,thumbnail,gd_id,duration,game_version,description,video_url,list_percent,list_points)
    values(target_rank,new_level.name,coalesce(new_level.creator,''),coalesce(new_level.verifier,''),new_level.points,
      coalesce(new_level.thumbnail,''),coalesce(new_level.gd_id,''),coalesce(new_level.duration,''),
      coalesce(new_level.game_version,''),coalesce(new_level.description,''),coalesce(new_level.video_url,''),
      new_level.list_percent,new_level.list_points);
  else
    update public.levels set rank=target_rank,name=new_level.name,creator=new_level.creator,
      verifier=new_level.verifier,points=new_level.points,thumbnail=new_level.thumbnail,
      gd_id=new_level.gd_id,duration=new_level.duration,game_version=new_level.game_version,
      description=new_level.description,video_url=new_level.video_url,
      list_percent=new_level.list_percent,list_points=new_level.list_points
      where id=target_id;
  end if;
end;
$$;
revoke all on function public.save_ranked_level(uuid,jsonb) from public;
grant execute on function public.save_ranked_level(uuid,jsonb) to authenticated;

-- Import Pointercrate metadata with individually reviewed Global Demonlist percentages.
create or replace function public.import_pointercrate_levels_from_catalog(entries jsonb, start_rank integer, start_points numeric)
returns void language plpgsql security definer set search_path = '' as $$
declare item jsonb; n integer; i integer := 0; gid text; level_name text; pct integer;
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  if jsonb_typeof(entries) is distinct from 'array' then raise exception 'Invalid import'; end if;
  n := jsonb_array_length(entries);
  if n not between 1 and 100 or start_rank is null or start_rank < 1 or start_rank+n-1 > 100
     or start_points is null or start_points < 0 then raise exception 'Invalid import settings'; end if;
  lock table public.levels in exclusive mode;
  for item in select value from jsonb_array_elements(entries) loop
    gid := coalesce(item->>'gd_id',''); level_name := btrim(coalesce(item->>'name',''));
    pct := (item->>'list_percent')::integer;
    if gid !~ '^[0-9]+$' or char_length(level_name) not between 1 and 100
       or (pct is not null and pct not between 1 and 100) then raise exception 'Invalid level details'; end if;
    if exists(select 1 from public.levels where gd_id=gid or lower(btrim(name))=lower(level_name)) then
      raise exception 'Level already exists: %', level_name;
    end if;
    perform public.save_ranked_level(null, jsonb_build_object(
      'rank',start_rank+i,'name',level_name,'creator',coalesce(item->>'creator',''),
      'verifier',coalesce(item->>'verifier',''),'gd_id',gid,'thumbnail',coalesce(item->>'thumbnail',''),
      'video_url',coalesce(item->>'video_url',''),'points',greatest(0,start_points-public.rank_point_drop(start_rank,start_rank+i)),
      'list_percent',pct,'list_points',null));
    i := i+1;
  end loop;
end;
$$;
revoke all on function public.import_pointercrate_levels_from_catalog(jsonb,integer,numeric) from public;
grant execute on function public.import_pointercrate_levels_from_catalog(jsonb,integer,numeric) to authenticated;

-- Align existing ranks below #20 to the current #20 score, when present.
update public.levels l set points=greatest(0,anchor.points-public.rank_point_drop(20,l.rank))
from public.levels anchor where anchor.rank=20 and l.rank>20
and l.points is distinct from greatest(0,anchor.points-public.rank_point_drop(20,l.rank));
