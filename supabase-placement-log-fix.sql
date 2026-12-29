-- Enforce scores for every client and keep placement events separate from score edits.
begin;
lock table public.levels in exclusive mode;
create or replace function public.crystal_rank_points(r integer) returns numeric
language sql immutable strict set search_path = '' as $$
  select case when r<1 then 0
    when r<=20 then 1000-40*(r-1)
    when r<=75 then 240-3*(r-20)
    when r<=100 then (101-r)*2.5
    else 0.5 end::numeric
$$;
create or replace function public.enforce_crystal_points() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.points := public.crystal_rank_points(new.rank);
  return new;
end;
$$;
drop trigger if exists enforce_crystal_points on public.levels;
create trigger enforce_crystal_points before insert or update on public.levels
for each row execute function public.enforce_crystal_points();

create table if not exists public.level_placements (
  id uuid primary key default gen_random_uuid(),
  level_id uuid not null references public.levels(id) on delete cascade,
  previous_rank integer,
  rank integer not null,
  points numeric not null,
  date timestamptz not null default clock_timestamp()
);
alter table public.level_placements enable row level security;
grant select on public.level_placements to anon, authenticated;
drop policy if exists placement_read on public.level_placements;
create policy placement_read on public.level_placements for select using (true);
-- Backfill only genuine rank changes. Score-only updates do not count as placements.
insert into public.level_placements(id,level_id,previous_rank,rank,points,date)
select id,level_id,previous_rank,rank,points,date from (
  select id,level_id,rank,points,date,
    lag(rank) over(partition by level_id order by date,id) as previous_rank
  from public.level_history
) h where previous_rank is distinct from rank
on conflict(id) do nothing;
create or replace function public.track_crystal_placement() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if TG_OP='INSERT' then
    insert into public.level_placements(level_id,previous_rank,rank,points)
      values(new.id,null,new.rank,new.points);
  elsif new.rank is distinct from old.rank then
    insert into public.level_placements(level_id,previous_rank,rank,points)
      values(new.id,old.rank,new.rank,new.points);
  end if;
  return new;
end;
$$;
drop trigger if exists track_crystal_placement on public.levels;
create trigger track_crystal_placement after insert or update of rank on public.levels
for each row execute function public.track_crystal_placement();
update public.levels set points=public.crystal_rank_points(rank)
  where points is distinct from public.crystal_rank_points(rank);
commit;
