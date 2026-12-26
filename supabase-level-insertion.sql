-- Allow rank changes to be applied atomically while preserving level IDs.
alter table public.levels drop constraint levels_rank_key;
alter table public.levels add constraint levels_rank_key unique (rank) deferrable initially immediate;

create function public.save_ranked_level(target_id uuid, details jsonb) returns void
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
    update public.levels set rank=rank+1, points=greatest(0,points-40) where rank>=target_rank and rank<gap;
  elsif old_level.rank<>target_rank and exists(select 1 from public.levels where rank=target_rank) then
    if target_rank<old_level.rank then
      update public.levels set rank=rank+1, points=greatest(0,points-40) where rank>=target_rank and rank<old_level.rank;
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
