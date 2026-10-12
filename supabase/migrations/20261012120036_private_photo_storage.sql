insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('lean-photos','lean-photos',false,20971520,array['image/jpeg','image/png','image/webp']) on conflict(id) do nothing;
create policy "Lean owner photo read" on storage.objects for select to authenticated
using (bucket_id='lean-photos' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "Lean owner immutable photo insert" on storage.objects for insert to authenticated
with check (bucket_id='lean-photos' and (storage.foldername(name))[1]=(select auth.uid())::text
and name ~ '^[0-9a-f-]{36}/[0-9a-f]{64}$');
