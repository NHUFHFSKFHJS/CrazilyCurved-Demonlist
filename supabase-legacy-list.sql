-- Run once in the Crystal Demonlist Supabase SQL editor.
begin;
lock table public.levels in exclusive mode;
-- Replace the original 1–100 rank bound, retaining all level IDs and records.
do $$
declare c record;
begin
  for c in select conname from pg_constraint
    where conrelid='public.levels'::regclass and contype='c'
      and position('rank' in pg_get_constraintdef(oid))>0
  loop
    execute format('alter table public.levels drop constraint %I',c.conname);
  end loop;
end $$;
alter table public.levels add constraint levels_rank_positive check (rank>=1);
alter table public.levels drop constraint if exists levels_rank_key;
alter table public.levels add constraint levels_rank_key unique(rank) deferrable initially immediate;

create or replace function public.crystal_rank_points(r integer) returns numeric
language sql immutable strict set search_path = '' as $$
  select case when r<1 then 0
    when r<=20 then 1000-40*(r-1)
    when r<=75 then 240-3*(r-20)
    when r<=100 then (101-r)*2.5
    else 0.5 end::numeric
$$;

create or replace function public.align_crystal_scores() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  update public.levels set points=public.crystal_rank_points(rank)
    where points is distinct from public.crystal_rank_points(rank);
end;
$$;
revoke all on function public.align_crystal_scores() from public;
grant execute on function public.align_crystal_scores() to authenticated;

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
  if target_rank is null or target_rank<1 or target_rank>2147483646 then
    raise exception 'Rank must be a positive integer';
  end if;
  lock table public.levels in exclusive mode;
  set constraints public.levels_rank_key deferred;
  if target_id is not null then
    select * into old_level from public.levels where id=target_id;
    if not found then raise exception 'Level not found'; end if;
  end if;
  new_level := jsonb_populate_record(old_level,details);
  if new_level.name is null or char_length(new_level.name) not between 1 and 100 then
    raise exception 'Invalid level details';
  end if;
  if target_id is null then
    select min(n) into gap from generate_series(target_rank,
      greatest(target_rank,coalesce((select max(rank)+1 from public.levels),target_rank))) n
      where not exists(select 1 from public.levels l where l.rank=n);
    update public.levels set rank=rank+1,points=public.crystal_rank_points(rank+1) where rank>=target_rank and rank<gap;
  elsif old_level.rank<>target_rank and exists(select 1 from public.levels where rank=target_rank) then
    if target_rank<old_level.rank then
      update public.levels set rank=rank+1,points=public.crystal_rank_points(rank+1) where rank>=target_rank and rank<old_level.rank;
    else
      update public.levels set rank=rank-1,points=public.crystal_rank_points(rank-1) where rank>old_level.rank and rank<=target_rank;
    end if;
  end if;
  if target_id is null then
    insert into public.levels(rank,name,creator,verifier,points,thumbnail,gd_id,duration,game_version,description,video_url,list_percent,list_points)
    values(target_rank,new_level.name,coalesce(new_level.creator,''),coalesce(new_level.verifier,''),public.crystal_rank_points(target_rank),
      coalesce(new_level.thumbnail,''),coalesce(new_level.gd_id,''),coalesce(new_level.duration,''),
      coalesce(new_level.game_version,''),coalesce(new_level.description,''),coalesce(new_level.video_url,''),
      new_level.list_percent,new_level.list_points);
  else
    update public.levels set rank=target_rank,name=new_level.name,creator=new_level.creator,
      verifier=new_level.verifier,points=public.crystal_rank_points(target_rank),thumbnail=new_level.thumbnail,
      gd_id=new_level.gd_id,duration=new_level.duration,game_version=new_level.game_version,
      description=new_level.description,video_url=new_level.video_url,
      list_percent=new_level.list_percent,list_points=new_level.list_points where id=target_id;
  end if;
  update public.levels set points=public.crystal_rank_points(rank)
    where points is distinct from public.crystal_rank_points(rank);
end;
$$;

create or replace function public.import_pointercrate_levels_from_catalog(entries jsonb, start_rank integer, start_points numeric)
returns void language plpgsql security definer set search_path = '' as $$
declare item jsonb; n integer; i integer := 0; gid text; level_name text; pct integer;
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  if jsonb_typeof(entries) is distinct from 'array' then raise exception 'Invalid import'; end if;
  n := jsonb_array_length(entries);
  if n not between 1 and 100 or start_rank is null or start_rank<1 or start_rank>2147483547 then
    raise exception 'Invalid import settings';
  end if;
  lock table public.levels in exclusive mode;
  for item in select value from jsonb_array_elements(entries) loop
    gid := coalesce(item->>'gd_id',''); level_name := btrim(coalesce(item->>'name',''));
    pct := (item->>'list_percent')::integer;
    if gid !~ '^[0-9]+$' or char_length(level_name) not between 1 and 100
       or (pct is not null and pct not between 1 and 100) then raise exception 'Invalid level details'; end if;
    if exists(select 1 from public.levels where gd_id=gid or lower(btrim(name))=lower(level_name)) then
      raise exception 'Level already exists: %',level_name;
    end if;
    perform public.save_ranked_level(null,jsonb_build_object(
      'rank',start_rank+i,'name',level_name,'creator',coalesce(item->>'creator',''),
      'verifier',coalesce(item->>'verifier',''),'gd_id',gid,'thumbnail',coalesce(item->>'thumbnail',''),
      'video_url',coalesce(item->>'video_url',''),'points',public.crystal_rank_points(start_rank+i),
      'list_percent',pct,'list_points',null));
    i := i+1;
  end loop;
end;
$$;
revoke all on function public.save_ranked_level(uuid,jsonb) from public;
grant execute on function public.save_ranked_level(uuid,jsonb) to authenticated;
revoke all on function public.import_pointercrate_levels_from_catalog(jsonb,integer,numeric) from public;
grant execute on function public.import_pointercrate_levels_from_catalog(jsonb,integer,numeric) to authenticated;
update public.levels set points=public.crystal_rank_points(rank)
  where points is distinct from public.crystal_rank_points(rank);
commit;
