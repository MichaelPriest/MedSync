-- Códigos de cobrança por convênio e tipo operacional do atendimento.
-- Mantém separado o tipo operacional do Tipo de Atendimento TISS.

alter table public.clinica_atendimentos
  add column if not exists tipo_cobranca text;

update public.clinica_atendimentos
set tipo_cobranca = case
  when tipo_guia_tiss = 'CONSULTA' and tiss_tipo_consulta = '2' then 'retorno'
  when tipo_guia_tiss = 'CONSULTA' then 'consulta'
  else 'procedimento'
end
where tipo_cobranca is null;

alter table public.clinica_atendimentos
  alter column tipo_cobranca set default 'consulta',
  alter column tipo_cobranca set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'clinica_atendimentos_tipo_cobranca_check'
  ) then
    alter table public.clinica_atendimentos
      add constraint clinica_atendimentos_tipo_cobranca_check
      check (tipo_cobranca in ('consulta','retorno','terapia','exame','procedimento'));
  end if;
end
$$;

create table if not exists public.clinica_convenio_codigos_cobranca (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  convenio_id uuid not null references public.convenios(id) on delete cascade,
  unidade_id uuid references public.unidades(id) on delete cascade,
  tipo_cobranca text not null check (tipo_cobranca in ('consulta','retorno','terapia','exame','procedimento')),
  codigo_cobranca text not null check (nullif(btrim(codigo_cobranca),'') is not null),
  codigo_tabela_tuss text not null default '22',
  codigo_tuss text,
  descricao text,
  prioridade integer not null default 100 check (prioridade >= 0),
  observacoes text,
  ativo boolean not null default true,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists clinica_convenio_codigos_cobranca_lookup_idx
  on public.clinica_convenio_codigos_cobranca
  (tenant_id, convenio_id, tipo_cobranca, unidade_id, ativo, prioridade);

alter table public.clinica_convenio_codigos_cobranca enable row level security;

drop policy if exists clinica_convenio_codigos_cobranca_select_tenant on public.clinica_convenio_codigos_cobranca;
create policy clinica_convenio_codigos_cobranca_select_tenant
on public.clinica_convenio_codigos_cobranca for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and coalesce(p.status,'ativo') = 'ativo'
      and p.tenant_id = clinica_convenio_codigos_cobranca.tenant_id
  )
);

drop policy if exists clinica_convenio_codigos_cobranca_insert_tenant on public.clinica_convenio_codigos_cobranca;
create policy clinica_convenio_codigos_cobranca_insert_tenant
on public.clinica_convenio_codigos_cobranca for insert to authenticated
with check (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and coalesce(p.status,'ativo') = 'ativo'
      and p.tenant_id = clinica_convenio_codigos_cobranca.tenant_id
  )
);

drop policy if exists clinica_convenio_codigos_cobranca_update_tenant on public.clinica_convenio_codigos_cobranca;
create policy clinica_convenio_codigos_cobranca_update_tenant
on public.clinica_convenio_codigos_cobranca for update to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and coalesce(p.status,'ativo') = 'ativo'
      and p.tenant_id = clinica_convenio_codigos_cobranca.tenant_id
  )
)
with check (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and coalesce(p.status,'ativo') = 'ativo'
      and p.tenant_id = clinica_convenio_codigos_cobranca.tenant_id
  )
);

revoke all on table public.clinica_convenio_codigos_cobranca from anon;
revoke truncate, references, trigger on table public.clinica_convenio_codigos_cobranca from authenticated;
grant select, insert, update on table public.clinica_convenio_codigos_cobranca to authenticated;

comment on table public.clinica_convenio_codigos_cobranca is
  'Associa códigos operacionais de cobrança da operadora aos tipos de atendimento da Clínica, com override opcional por unidade.';
