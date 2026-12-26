alter table public.profiles add column avatar_url text;
alter table public.profiles add constraint profiles_avatar_url_check
  check (avatar_url is null or (avatar_url ~ '^https://' and char_length(avatar_url) <= 2048));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('profile-avatars','profile-avatars',true,2097152,array['image/webp'])
on conflict (id) do nothing;
create policy avatar_read_own on storage.objects for select to authenticated
  using (bucket_id='profile-avatars' and (storage.foldername(name))[1]=auth.uid()::text);
create policy avatar_insert_own on storage.objects for insert to authenticated
  with check (bucket_id='profile-avatars' and (storage.foldername(name))[1]=auth.uid()::text);
create policy avatar_update_own on storage.objects for update to authenticated
  using (bucket_id='profile-avatars' and (storage.foldername(name))[1]=auth.uid()::text)
  with check (bucket_id='profile-avatars' and (storage.foldername(name))[1]=auth.uid()::text);
create function public.set_profile_avatar(new_avatar_url text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  update public.profiles set avatar_url=nullif(new_avatar_url,'') where id=auth.uid();
  if not found then raise exception 'Profile not found'; end if;
end;
$$;
revoke all on function public.set_profile_avatar(text) from public;
grant execute on function public.set_profile_avatar(text) to authenticated;
