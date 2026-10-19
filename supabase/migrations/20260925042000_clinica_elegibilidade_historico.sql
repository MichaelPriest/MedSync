-- Histórico de elegibilidade TISS por beneficiário ambulatorial.
-- A gravação é server-side pela Edge Function integracao-tiss.
-- O frontend possui somente leitura, sempre isolada por tenant_id.

create table if not exists public.clinica_elegibilidade_historico (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  beneficiario_id uuid not null references public.clinica_beneficiarios(id) on delete cascade,
  paciente_id uuid not null references public.clinica_pacientes(id) on delete cascade,
  convenio_id uuid not null references public.convenios(id) on delete restrict,
  unidade_id uuid references public.unidades(id) on delete set null,
  numero_carteira_snapshot text not null,
  elegivel boolean,
  status_resultado text not null
    check (status_resultado in ('ativa','inativa','erro')),
  resposta text,
  motivo_negativa text,
  codigo_glosa text,
  validade_carteira date,
  http_status integer,
  dados_operacionais jsonb not null default '{}'::jsonb,
  consultado_por uuid references auth.users(id) on delete set null,
  consultado_em timestamptz not null default now()
);

create index if not exists clinica_elegibilidade_hist_beneficiario_idx
  on public.clinica_elegibilidade_historico (tenant_id, beneficiario_id, consultado_em desc);

create index if not exists clinica_elegibilidade_hist_paciente_idx
  on public.clinica_elegibilidade_historico (tenant_id, paciente_id, consultado_em desc);

create index if not exists clinica_elegibilidade_hist_convenio_idx
  on public.clinica_elegibilidade_historico (tenant_id, convenio_id, consultado_em desc);

create index if not exists clinica_elegibilidade_hist_unidade_fk_idx
  on public.clinica_elegibilidade_historico (unidade_id)
  where unidade_id is not null;

create index if not exists clinica_elegibilidade_hist_consultado_por_fk_idx
  on public.clinica_elegibilidade_historico (consultado_por)
  where consultado_por is not null;

alter table public.clinica_elegibilidade_historico enable row level security;

drop policy if exists clinica_elegibilidade_historico_tenant_select
  on public.clinica_elegibilidade_historico;

create policy clinica_elegibilidade_historico_tenant_select
  on public.clinica_elegibilidade_historico
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and coalesce(p.status, 'ativo') = 'ativo'
        and p.tenant_id = clinica_elegibilidade_historico.tenant_id
    )
  );

revoke all on table public.clinica_elegibilidade_historico from public, anon, authenticated;
grant select on table public.clinica_elegibilidade_historico to authenticated;

comment on table public.clinica_elegibilidade_historico is
  'Histórico imutável das consultas reais de elegibilidade TISS de beneficiários da Clínica, gravado server-side e isolado por tenant.';

comment on column public.clinica_elegibilidade_historico.dados_operacionais is
  'Metadados não clínicos da integração, como escopo/unidade/provedor efetivo, sem armazenar o SOAP completo.';
