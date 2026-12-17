-- Private storage buckets. Object paths must start with the organisation id:
--   <organisation_id>/<anything>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('aircraft-images', 'aircraft-images', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('documents', 'documents', false, 26214400, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'text/csv'])
on conflict (id) do nothing;

create policy "storage: org members read" on storage.objects for select to authenticated
  using (bucket_id in ('aircraft-images', 'documents')
         and public.is_org_member(((storage.foldername(name))[1])::uuid));

create policy "storage: org writers upload" on storage.objects for insert to authenticated
  with check (bucket_id in ('aircraft-images', 'documents')
              and public.can_write_org(((storage.foldername(name))[1])::uuid));

create policy "storage: org writers update" on storage.objects for update to authenticated
  using (bucket_id in ('aircraft-images', 'documents')
         and public.can_write_org(((storage.foldername(name))[1])::uuid));

create policy "storage: org writers delete" on storage.objects for delete to authenticated
  using (bucket_id in ('aircraft-images', 'documents')
         and public.can_write_org(((storage.foldername(name))[1])::uuid));
