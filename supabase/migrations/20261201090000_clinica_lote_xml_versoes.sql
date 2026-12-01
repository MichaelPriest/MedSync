-- Histórico imutável de versões dos XMLs de envio dos lotes clínicos TISS.
-- Os arquivos permanecem no bucket privado "anexos"; esta tabela guarda somente metadados.
create table if not exists public.clinica_lote_xml_versoes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  lote_id uuid not null references public.clinica_lotes_tiss(id) on delete cascade,
  numero_versao integer not null check (numero_versao > 0),
  nome_arquivo text not null,
  storage_path text not null,
  hash_sha256 text not null,
  tamanho_bytes bigint not null check (tamanho_bytes >= 0),
  versao_tiss text not null,
  origem text not null default 'geracao' check (origem in ('geracao','registro_manual')),
  validacao_xsd boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint clinica_lote_xml_versoes_numero_unique unique (tenant_id, lote_id, numero_versao),
  constraint clinica_lote_xml_versoes_hash_unique unique (tenant_id, lote_id, hash_sha256)
);

create index if not exists clinica_lote_xml_versoes_lote_idx
  on public.clinica_lote_xml_versoes (tenant_id, lote_id, created_at desc);

alter table public.clinica_lote_xml_versoes enable row level security;
drop policy if exists clinica_lote_xml_versoes_select_tenant on public.clinica_lote_xml_versoes;
create policy clinica_lote_xml_versoes_select_tenant
  on public.clinica_lote_xml_versoes for select to authenticated
  using (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and coalesce(p.status, 'ativo') = 'ativo'
      and p.tenant_id = clinica_lote_xml_versoes.tenant_id
  ));
revoke all on table public.clinica_lote_xml_versoes from anon;
revoke insert, update, delete, truncate, references, trigger on table public.clinica_lote_xml_versoes from authenticated;
grant select on table public.clinica_lote_xml_versoes to authenticated;
comment on table public.clinica_lote_xml_versoes is
  'Histórico de versões de XML TISS gerados/registrados para lotes da Clínica. Arquivos no bucket privado anexos.';
