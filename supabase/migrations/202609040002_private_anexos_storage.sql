-- Hardening de documentos financeiros/assistenciais.
-- Não aplicar em produção antes da validação do pacote em Preview.
alter table if exists public.anexos add column if not exists storage_path text;
create index if not exists anexos_storage_path_idx on public.anexos (storage_path) where storage_path is not null;
comment on column public.anexos.storage_path is 'Caminho interno no bucket privado anexos; URLs devem ser assinadas e temporárias.';
update public.anexos set storage_path = split_part(split_part(url, '/storage/v1/object/public/anexos/', 2), '?', 1) where storage_path is null and url like '%/storage/v1/object/public/anexos/%';
update storage.buckets set public = false where id = 'anexos';
alter table public.anexos enable row level security;
drop policy if exists "anexos_table_select_tenant" on public.anexos;
create policy "anexos_table_select_tenant" on public.anexos for select to authenticated using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.status = 'ativo' and p.tenant_id = anexos.tenant_id));
drop policy if exists "anexos_table_insert_tenant" on public.anexos;
create policy "anexos_table_insert_tenant" on public.anexos for insert to authenticated with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.status = 'ativo' and p.tenant_id = anexos.tenant_id));
drop policy if exists "anexos_table_update_tenant" on public.anexos;
create policy "anexos_table_update_tenant" on public.anexos for update to authenticated using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.status = 'ativo' and p.tenant_id = anexos.tenant_id)) with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.status = 'ativo' and p.tenant_id = anexos.tenant_id));
drop policy if exists "anexos_table_delete_tenant" on public.anexos;
create policy "anexos_table_delete_tenant" on public.anexos for delete to authenticated using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.status = 'ativo' and p.tenant_id = anexos.tenant_id));
drop policy if exists "anexos_select_tenant" on storage.objects;
create policy "anexos_select_tenant" on storage.objects for select to authenticated using (bucket_id = 'anexos' and exists (select 1 from public.profiles p where p.id = auth.uid() and p.status = 'ativo' and p.tenant_id::text = (storage.foldername(name))[1]));
drop policy if exists "anexos_insert_tenant" on storage.objects;
create policy "anexos_insert_tenant" on storage.objects for insert to authenticated with check (bucket_id = 'anexos' and exists (select 1 from public.profiles p where p.id = auth.uid() and p.status = 'ativo' and p.tenant_id::text = (storage.foldername(name))[1]));
drop policy if exists "anexos_update_tenant" on storage.objects;
create policy "anexos_update_tenant" on storage.objects for update to authenticated using (bucket_id = 'anexos' and exists (select 1 from public.profiles p where p.id = auth.uid() and p.status = 'ativo' and p.tenant_id::text = (storage.foldername(name))[1])) with check (bucket_id = 'anexos' and exists (select 1 from public.profiles p where p.id = auth.uid() and p.status = 'ativo' and p.tenant_id::text = (storage.foldername(name))[1]));
drop policy if exists "anexos_delete_tenant" on storage.objects;
create policy "anexos_delete_tenant" on storage.objects for delete to authenticated using (bucket_id = 'anexos' and exists (select 1 from public.profiles p where p.id = auth.uid() and p.status = 'ativo' and p.tenant_id::text = (storage.foldername(name))[1]));
