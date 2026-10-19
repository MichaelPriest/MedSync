-- MedSync Clinica — assinaturas digitais capturadas em tablet.
-- O arquivo da assinatura fica no Storage privado; a tabela guarda metadados e hash.

create table if not exists public.clinica_assinaturas_digitais (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  atendimento_id uuid references public.clinica_atendimentos(id) on delete set null,
  paciente_id uuid references public.clinica_pacientes(id) on delete set null,
  profissional_id uuid references public.clinica_profissionais(id) on delete set null,
  guia_id uuid references public.clinica_guias_tiss(id) on delete set null,
  tipo_documento text not null,
  referencia_id uuid,
  papel_assinante text not null
    check (papel_assinante in ('paciente','responsavel','profissional','testemunha','outro')),
  nome_assinante text not null,
  documento_assinante text,
  storage_path text not null,
  mime_type text not null default 'image/png',
  sha256 text not null,
  largura integer,
  altura integer,
  capturada_em timestamptz not null default now(),
  capturada_por uuid references auth.users(id) on delete set null default auth.uid(),
  dispositivo jsonb not null default '{}'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists clinica_assinaturas_digitais_atendimento_idx
  on public.clinica_assinaturas_digitais (tenant_id, atendimento_id, capturada_em desc);
create index if not exists clinica_assinaturas_digitais_paciente_idx
  on public.clinica_assinaturas_digitais (tenant_id, paciente_id, capturada_em desc);
create index if not exists clinica_assinaturas_digitais_guia_idx
  on public.clinica_assinaturas_digitais (tenant_id, guia_id, capturada_em desc);

alter table public.clinica_assinaturas_digitais enable row level security;

drop policy if exists clinica_assinaturas_digitais_select_tenant
  on public.clinica_assinaturas_digitais;
create policy clinica_assinaturas_digitais_select_tenant
  on public.clinica_assinaturas_digitais
  for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and coalesce(p.status,'ativo') = 'ativo'
        and p.tenant_id = clinica_assinaturas_digitais.tenant_id
    )
  );

drop policy if exists clinica_assinaturas_digitais_insert_tenant
  on public.clinica_assinaturas_digitais;
create policy clinica_assinaturas_digitais_insert_tenant
  on public.clinica_assinaturas_digitais
  for insert to authenticated
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and coalesce(p.status,'ativo') = 'ativo'
        and p.tenant_id = clinica_assinaturas_digitais.tenant_id
    )
  );

revoke all on table public.clinica_assinaturas_digitais from anon, authenticated;
grant select, insert on table public.clinica_assinaturas_digitais to authenticated;

comment on table public.clinica_assinaturas_digitais is
  'Assinaturas manuscritas capturadas em tablet. Registros são append-only; imagem fica no Storage privado e o hash SHA-256 preserva integridade.';
