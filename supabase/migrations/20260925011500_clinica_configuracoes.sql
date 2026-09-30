-- Configuracoes próprias do produto MedSync Clínica.
create table if not exists public.clinica_configuracoes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  unidade_id uuid references public.unidades(id) on delete cascade,
  versao_tiss_padrao text not null default '4.03.00'
    check (versao_tiss_padrao in ('3.05.00','4.00.00','4.00.01','4.01.00','4.02.00','4.03.00')),
  validar_xsd_antes_envio boolean not null default true,
  permitir_versoes_historicas boolean not null default true,
  exigir_autorizacao_quando_aplicavel boolean not null default true,
  gerar_guia_ao_encerrar boolean not null default false,
  bloquear_envio_com_pendencias boolean not null default true,
  timezone text not null default 'America/Sao_Paulo',
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists clinica_configuracoes_tenant_unidade_uidx
on public.clinica_configuracoes (tenant_id, coalesce(unidade_id, '00000000-0000-0000-0000-000000000000'::uuid));

alter table public.clinica_configuracoes enable row level security;

drop policy if exists clinica_configuracoes_select_tenant on public.clinica_configuracoes;
create policy clinica_configuracoes_select_tenant on public.clinica_configuracoes
for select to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = auth.uid()
    and coalesce(p.status,'ativo')='ativo'
    and p.tenant_id = clinica_configuracoes.tenant_id
));

drop policy if exists clinica_configuracoes_insert_tenant on public.clinica_configuracoes;
create policy clinica_configuracoes_insert_tenant on public.clinica_configuracoes
for insert to authenticated
with check (exists (
  select 1 from public.profiles p
  where p.id = auth.uid()
    and coalesce(p.status,'ativo')='ativo'
    and p.tenant_id = clinica_configuracoes.tenant_id
));

drop policy if exists clinica_configuracoes_update_tenant on public.clinica_configuracoes;
create policy clinica_configuracoes_update_tenant on public.clinica_configuracoes
for update to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = auth.uid()
    and coalesce(p.status,'ativo')='ativo'
    and p.tenant_id = clinica_configuracoes.tenant_id
))
with check (exists (
  select 1 from public.profiles p
  where p.id = auth.uid()
    and coalesce(p.status,'ativo')='ativo'
    and p.tenant_id = clinica_configuracoes.tenant_id
));

revoke all on table public.clinica_configuracoes from anon;
revoke truncate, references, trigger on table public.clinica_configuracoes from authenticated;
grant select, insert, update on table public.clinica_configuracoes to authenticated;

comment on table public.clinica_configuracoes is
'Configurações operacionais do produto Clínica; não altera configurações financeiras da Conciliação.';
