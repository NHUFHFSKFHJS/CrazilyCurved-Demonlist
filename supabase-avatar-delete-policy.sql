create policy avatar_delete_own on storage.objects for delete to authenticated
  using (bucket_id='profile-avatars' and (storage.foldername(name))[1]=auth.uid()::text);
