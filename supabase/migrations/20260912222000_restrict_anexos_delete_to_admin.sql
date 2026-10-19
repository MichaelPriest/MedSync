drop policy if exists tenant_delete_anexos on public.anexos;
create policy tenant_delete_anexos
on public.anexos
for delete
to authenticated
using (
  check_tenant_access(tenant_id)
  and exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.tenant_id = anexos.tenant_id
      and coalesce(p.status, 'ativo') = 'ativo'
      and p.role = 'admin_grupo'
  )
);

drop policy if exists anexos_delete_tenant on storage.objects;
create policy anexos_delete_tenant
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'anexos'
  and exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and coalesce(p.status, 'ativo') = 'ativo'
      and p.role = 'admin_grupo'
      and p.tenant_id::text = (storage.foldername(objects.name))[1]
  )
);
