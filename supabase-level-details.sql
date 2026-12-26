alter table public.levels
  add column gd_id text not null default '',
  add column copy_password text not null default '',
  add column duration text not null default '',
  add column object_count bigint check (object_count >= 0),
  add column game_version text not null default '',
  add column description text not null default '',
  add column video_url text not null default '',
  add column list_percent numeric check (list_percent between 1 and 100),
  add column list_points numeric check (list_points >= 0);

create table public.level_history (
  id uuid primary key default gen_random_uuid(),
  level_id uuid not null references public.levels(id),
  rank integer not null,
  points numeric not null,
  date timestamptz not null default now()
);
alter table public.level_history enable row level security;
grant select on public.level_history to anon, authenticated;
create policy history_read on public.level_history for select using (true);
create function public.track_level_history() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if TG_OP = 'INSERT' then
    insert into public.level_history(level_id,rank,points) values(new.id,new.rank,new.points);
  elsif new.rank is distinct from old.rank or new.points is distinct from old.points then
    insert into public.level_history(level_id,rank,points) values(new.id,new.rank,new.points);
  end if;
  return new;
end;
$$;
create trigger track_level_history after insert or update on public.levels
for each row execute function public.track_level_history();
insert into public.level_history(level_id,rank,points)
select id,rank,points from public.levels;

-- Append the public video URL to the existing view.
create or replace view public.public_records with (security_barrier=true) as
  select id,user_id,level_id,progress,date,video
  from public.records where status='accepted';
