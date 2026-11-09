-- Dossiê privado de réplica/tréplica (PDF/JPEG/PNG).
-- Bucket separado, SEM leitura pública e SEM upsert/delete no frontend.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'recurso-instancias',
  'recurso-instancias',
  false,
  10485760,
  array['application/pdf','image/jpeg','image/png']::text[]
)
on conflict (id) do nothing;

-- Caminho: <tenant-uuid>/<instancia-uuid>/<nome-arquivo>.
-- A leitura verifica perfil ativo do tenant e instância do MESMO tenant.
drop policy if exists recurso_instancias_documentos_select on storage.objects;
create policy recurso_instancias_documentos_select on storage.objects
for select to authenticated using (
  bucket_id = 'recurso-instancias'
  and exists (
    select 1 from public.recurso_instancias i
    join public.profiles p
      on p.tenant_id = i.tenant_id
      and p.id = (select auth.uid())
      and coalesce(p.status,'ativo') = 'ativo'
    where i.id::text = (storage.foldername(name))[2]
      and i.tenant_id::text = (storage.foldername(name))[1]
      and array_length(storage.foldername(name),1) = 2
  )
);

-- Somente administradores podem anexar a rascunhos, garantindo imutabilidade
-- depois de protocolado. Sem policy de UPDATE ou DELETE neste bucket.
drop policy if exists recurso_instancias_documentos_insert on storage.objects;
create policy recurso_instancias_documentos_insert on storage.objects
for insert to authenticated with check (
  bucket_id = 'recurso-instancias'
  and exists (
    select 1 from public.recurso_instancias i
    join public.profiles p
      on p.tenant_id = i.tenant_id
      and p.id = (select auth.uid())
      and coalesce(p.status,'ativo') = 'ativo'
      and p.role in ('admin_grupo','admin')
    where i.id::text = (storage.foldername(name))[2]
      and i.tenant_id::text = (storage.foldername(name))[1]
      and array_length(storage.foldername(name),1) = 2
      and i.status = 'rascunho'
  )
);

comment on table public.recurso_instancia_eventos is
  'Trilha append-only das contestações, sem anexos embutidos. Evidências em storage privado recurso-instancias/<tenant>/<instancia>/.';
