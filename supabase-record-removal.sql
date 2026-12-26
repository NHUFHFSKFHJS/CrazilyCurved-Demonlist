alter table public.records drop constraint records_status_check;
alter table public.records add constraint records_status_check
  check (status in ('pending','accepted','rejected','removed'));

create table public.record_audit (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references public.records(id),
  actor_id uuid references public.profiles(id),
  previous_status text not null,
  new_status text not null,
  reason text not null default '',
  date timestamptz not null default now()
);
alter table public.record_audit enable row level security;
revoke all on public.record_audit from anon, authenticated;
grant select on public.record_audit to authenticated;
create policy audit_admin_read on public.record_audit for select to authenticated
  using (public.is_admin());
create function public.audit_record_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'removed' and
       (not public.is_admin() or char_length(trim(new.comment)) < 3) then
      raise exception 'Admin access and a removal reason are required';
    end if;
    insert into public.record_audit(record_id,actor_id,previous_status,new_status,reason)
    values(new.id,auth.uid(),old.status,new.status,new.comment);
  end if;
  return new;
end;
$$;
create trigger audit_record_status after update of status on public.records
for each row execute function public.audit_record_status();
create function public.remove_record(target_id uuid, removal_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  if char_length(trim(coalesce(removal_reason,''))) not between 3 and 2000 then
    raise exception 'Provide a reason of 3 to 2000 characters';
  end if;
  update public.records set status='removed',comment=trim(removal_reason)
  where id=target_id and status='accepted';
  if not found then raise exception 'Accepted record not found'; end if;
end;
$$;
revoke all on function public.remove_record(uuid,text) from public;
grant execute on function public.remove_record(uuid,text) to authenticated;
