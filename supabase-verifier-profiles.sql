-- Verifier profiles are public identities derived from level credits.
-- An admin can link a verified identity to an existing authenticated account.
create table public.verifier_links (
  verifier_key text primary key,
  user_id uuid not null unique references public.profiles(id) on delete cascade
);
alter table public.verifier_links enable row level security;
grant select on public.verifier_links to anon, authenticated;
create policy verifier_links_read on public.verifier_links for select using (true);
create function public.link_verifier(verifier_name text, target_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare k text := lower(btrim(verifier_name)); target uuid;
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  if k is null or not exists(select 1 from public.levels where lower(btrim(verifier))=k) then
    raise exception 'Verifier not found';
  end if;
  if nullif(btrim(target_name),'') is null then
    delete from public.verifier_links where verifier_key=k;
    return;
  end if;
  select id into target from public.profiles where lower(name)=lower(btrim(target_name));
  if target is null then raise exception 'Account not found'; end if;
  insert into public.verifier_links(verifier_key,user_id) values(k,target)
    on conflict(verifier_key) do update set user_id=excluded.user_id;
end;
$$;
revoke all on function public.link_verifier(text,text) from public;
grant execute on function public.link_verifier(text,text) to authenticated;
