-- Run in the Supabase SQL editor on a new project.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (name ~ '^[a-zA-Z0-9_-]{3,32}$'),
  admin boolean not null default false
);
create unique index profiles_name_unique on public.profiles (lower(name));
create table public.levels (
  id uuid primary key default gen_random_uuid(),
  rank integer not null unique check (rank between 1 and 100),
  name text not null check (char_length(name) between 1 and 100),
  creator text not null default '',
  verifier text not null default '',
  points numeric not null default 0 check (points >= 0),
  thumbnail text not null default '' check (thumbnail = '' or thumbnail like 'https://%')
);
create table public.records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  level_id uuid not null references public.levels(id),
  progress integer not null check (progress between 1 and 100),
  video text not null check (video like 'https://%'),
  notes text not null default '' check (char_length(notes) <= 2000),
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  comment text not null default '' check (char_length(comment) <= 2000),
  date timestamptz not null default now()
);
create function public.make_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id,name)
  values (new.id, new.raw_user_meta_data->>'username');
  return new;
end;
$$;
create trigger create_profile after insert on auth.users
for each row execute function public.make_profile();
create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles where id = auth.uid() and admin);
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;
alter table public.profiles enable row level security;
alter table public.levels enable row level security;
alter table public.records enable row level security;
grant select on public.profiles, public.levels to anon, authenticated;
grant insert, update on public.levels to authenticated;
grant select, insert on public.records to authenticated;
grant update(status, comment) on public.records to authenticated;
create policy profile_read on public.profiles for select using (true);
create policy level_read on public.levels for select using (true);
create policy level_write on public.levels for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy record_read on public.records for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy record_insert on public.records for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending' and comment = '');
create policy record_review on public.records for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
-- Public completions expose only fields intended for the leaderboard.
create view public.public_records with (security_barrier=true) as
  select id,user_id,level_id,progress,date from public.records where status='accepted';
grant select on public.public_records to anon, authenticated;
create function public.grant_admin(target_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  update public.profiles set admin=true where lower(name)=lower(target_name);
  if not found then raise exception 'User not found'; end if;
end;
$$;
revoke all on function public.grant_admin(text) from public;
grant execute on function public.grant_admin(text) to authenticated;
-- After creating the intended users through Auth, assign admin in the SQL editor:
-- update public.profiles set admin=true where lower(name) in ('curvedgmd','crazilycrazy29');
