-- Fotos opcionais de identificação; somente um WebP privado por cadastro.
alter table public.clinica_pacientes add column if not exists foto_atualizada_em timestamptz;
alter table public.clinica_profissionais add column if not exists foto_atualizada_em timestamptz;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('clinica-fotos-perfil','clinica-fotos-perfil',false,32768,array['image/webp'])
on conflict (id) do update set public=false,file_size_limit=32768,allowed_mime_types=array['image/webp'];
drop policy if exists clinica_foto_select on storage.objects;
create policy clinica_foto_select on storage.objects for select to authenticated
using (bucket_id = 'clinica-fotos-perfil'
  and array_length(storage.foldername(name), 1) = 2
  and exists (select 1 from public.profiles p
    where p.id = (select auth.uid()) and coalesce(p.status,'ativo') = 'ativo'
      and p.tenant_id::text = (storage.foldername(name))[1])
  and (
    ((storage.foldername(name))[2] = 'pacientes' and exists (
      select 1 from public.clinica_pacientes c
      where c.tenant_id::text = (storage.foldername(storage.objects.name))[1]
        and c.id::text || '.webp' = storage.filename(storage.objects.name)))
    or ((storage.foldername(name))[2] = 'profissionais' and exists (
      select 1 from public.clinica_profissionais c
      where c.tenant_id::text = (storage.foldername(storage.objects.name))[1]
        and c.id::text || '.webp' = storage.filename(storage.objects.name)))
  ));
drop policy if exists clinica_foto_insert on storage.objects;
create policy clinica_foto_insert on storage.objects for insert to authenticated
with check (bucket_id = 'clinica-fotos-perfil'
  and array_length(storage.foldername(name), 1) = 2
  and exists (select 1 from public.profiles p
    where p.id = (select auth.uid()) and coalesce(p.status,'ativo') = 'ativo'
      and p.tenant_id::text = (storage.foldername(name))[1])
  and (
    ((storage.foldername(name))[2] = 'pacientes' and exists (
      select 1 from public.clinica_pacientes c
      where c.tenant_id::text = (storage.foldername(storage.objects.name))[1]
        and c.id::text || '.webp' = storage.filename(storage.objects.name)))
    or ((storage.foldername(name))[2] = 'profissionais' and exists (
      select 1 from public.clinica_profissionais c
      where c.tenant_id::text = (storage.foldername(storage.objects.name))[1]
        and c.id::text || '.webp' = storage.filename(storage.objects.name)))
  ));
drop policy if exists clinica_foto_update on storage.objects;
create policy clinica_foto_update on storage.objects for update to authenticated
using (bucket_id = 'clinica-fotos-perfil'
  and array_length(storage.foldername(name), 1) = 2
  and exists (select 1 from public.profiles p
    where p.id = (select auth.uid()) and coalesce(p.status,'ativo') = 'ativo'
      and p.tenant_id::text = (storage.foldername(name))[1])
  and (
    ((storage.foldername(name))[2] = 'pacientes' and exists (
      select 1 from public.clinica_pacientes c
      where c.tenant_id::text = (storage.foldername(storage.objects.name))[1]
        and c.id::text || '.webp' = storage.filename(storage.objects.name)))
    or ((storage.foldername(name))[2] = 'profissionais' and exists (
      select 1 from public.clinica_profissionais c
      where c.tenant_id::text = (storage.foldername(storage.objects.name))[1]
        and c.id::text || '.webp' = storage.filename(storage.objects.name)))
  )) with check (bucket_id = 'clinica-fotos-perfil'
  and array_length(storage.foldername(name), 1) = 2
  and exists (select 1 from public.profiles p
    where p.id = (select auth.uid()) and coalesce(p.status,'ativo') = 'ativo'
      and p.tenant_id::text = (storage.foldername(name))[1])
  and (
    ((storage.foldername(name))[2] = 'pacientes' and exists (
      select 1 from public.clinica_pacientes c
      where c.tenant_id::text = (storage.foldername(storage.objects.name))[1]
        and c.id::text || '.webp' = storage.filename(storage.objects.name)))
    or ((storage.foldername(name))[2] = 'profissionais' and exists (
      select 1 from public.clinica_profissionais c
      where c.tenant_id::text = (storage.foldername(storage.objects.name))[1]
        and c.id::text || '.webp' = storage.filename(storage.objects.name)))
  ));
drop policy if exists clinica_foto_delete on storage.objects;
create policy clinica_foto_delete on storage.objects for delete to authenticated
using (bucket_id = 'clinica-fotos-perfil'
  and array_length(storage.foldername(name), 1) = 2
  and exists (select 1 from public.profiles p
    where p.id = (select auth.uid()) and coalesce(p.status,'ativo') = 'ativo'
      and p.tenant_id::text = (storage.foldername(name))[1])
  and (
    ((storage.foldername(name))[2] = 'pacientes' and exists (
      select 1 from public.clinica_pacientes c
      where c.tenant_id::text = (storage.foldername(storage.objects.name))[1]
        and c.id::text || '.webp' = storage.filename(storage.objects.name)))
    or ((storage.foldername(name))[2] = 'profissionais' and exists (
      select 1 from public.clinica_profissionais c
      where c.tenant_id::text = (storage.foldername(storage.objects.name))[1]
        and c.id::text || '.webp' = storage.filename(storage.objects.name)))
  ));
