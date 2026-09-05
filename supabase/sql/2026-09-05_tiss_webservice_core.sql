-- MedSync — núcleo de integração TISS / Webservice
-- Reproduz e endurece o schema necessário para mensagens TISS 3.05.00+.
-- Não expõe credenciais de operadora ao cliente; configuração e logs ficam
-- acessíveis apenas ao backend com service_role.

create extension if not exists pgcrypto;

create table if not exists public.convenios_integracao (
  id uuid primary key default gen_random_uuid(),
  convenio_id uuid not null references public.convenios(id) on delete cascade,
  url_base text not null,
  url_lote_guias text,
  url_status_protocolo text,
  url_status_autorizacao text,
  url_verifica_elegibilidade text,
  url_recurso_glosa text,
  auth_type varchar default 'BASIC',
  login varchar,
  senha varchar,
  api_key varchar,
  api_secret varchar,
  certificado_base64 text,
  certificado_senha varchar,
  cnpj_prestador varchar,
  registro_ans_prestador varchar,
  codigo_prestador_operadora varchar,
  versao_padrao varchar default '4.03.00',
  timeout_segundos integer default 60,
  ativo boolean default true,
  created_at timestamp without time zone default now(),
  updated_at timestamp without time zone default now(),
  url_solicitacao_demonstrativo text,
  url_status_recurso_glosa text,
  sincronizacao_automatica boolean not null default false,
  intervalo_sincronizacao_minutos integer not null default 60,
  tipos_demonstrativos text[] not null default array['ANALISE_CONTA','PAGAMENTO','RETORNO_RECURSO_GLOSA']::text[],
  versoes_aceitas text[] not null default array['3.05.00','4.00.00','4.00.01','4.01.00','4.02.00','4.03.00']::text[],
  ultima_sincronizacao_em timestamptz,
  ultima_sincronizacao_status text,
  nome_prestador text
);

-- Compatibilidade com bases que já possuíam a tabela antes deste pacote.
alter table public.convenios_integracao add column if not exists url_solicitacao_demonstrativo text;
alter table public.convenios_integracao add column if not exists url_status_recurso_glosa text;
alter table public.convenios_integracao add column if not exists sincronizacao_automatica boolean not null default false;
alter table public.convenios_integracao add column if not exists intervalo_sincronizacao_minutos integer not null default 60;
alter table public.convenios_integracao add column if not exists tipos_demonstrativos text[] not null default array['ANALISE_CONTA','PAGAMENTO','RETORNO_RECURSO_GLOSA']::text[];
alter table public.convenios_integracao add column if not exists versoes_aceitas text[] not null default array['3.05.00','4.00.00','4.00.01','4.01.00','4.02.00','4.03.00']::text[];
alter table public.convenios_integracao add column if not exists ultima_sincronizacao_em timestamptz;
alter table public.convenios_integracao add column if not exists ultima_sincronizacao_status text;
alter table public.convenios_integracao add column if not exists nome_prestador text;

alter table public.convenios_integracao alter column versao_padrao set default '4.03.00';

-- Cada convênio deve possuir no máximo uma configuração ativa de transporte.
create unique index if not exists convenios_integracao_convenio_unique
  on public.convenios_integracao (convenio_id);
create index if not exists idx_convenios_integracao_convenio
  on public.convenios_integracao (convenio_id);
create index if not exists idx_convenios_integracao_ativo
  on public.convenios_integracao (ativo);

-- Constraints adicionadas de forma idempotente.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.convenios_integracao'::regclass
      and conname = 'convenios_integracao_intervalo_sync_check'
  ) then
    alter table public.convenios_integracao
      add constraint convenios_integracao_intervalo_sync_check
      check (intervalo_sincronizacao_minutos between 15 and 1440);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.convenios_integracao'::regclass
      and conname = 'convenios_integracao_versao_padrao_check'
  ) then
    alter table public.convenios_integracao
      add constraint convenios_integracao_versao_padrao_check
      check (
        versao_padrao is null or versao_padrao = any (
          array['3.05.00','4.00.00','4.00.01','4.01.00','4.02.00','4.03.00']::text[]
        )
      );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.convenios_integracao'::regclass
      and conname = 'convenios_integracao_auth_type_check'
  ) then
    alter table public.convenios_integracao
      add constraint convenios_integracao_auth_type_check
      check (upper(coalesce(auth_type, 'NONE')) = any (array['NONE','BASIC','API_KEY','CERTIFICATE','OAUTH2']::text[]));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.convenios_integracao'::regclass
      and conname = 'convenios_integracao_timeout_check'
  ) then
    alter table public.convenios_integracao
      add constraint convenios_integracao_timeout_check
      check (timeout_segundos is null or timeout_segundos between 5 and 180);
  end if;
end $$;

create table if not exists public.integracao_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.tenants(id) on delete set null,
  convenio_id uuid references public.convenios(id),
  tipo varchar,
  endpoint varchar,
  request_body text,
  response_body text,
  status_code integer,
  success boolean,
  error_message text,
  duracao_ms integer,
  created_at timestamp without time zone default now()
);

alter table public.integracao_logs add column if not exists tenant_id uuid references public.tenants(id) on delete set null;
create index if not exists integracao_logs_tenant_created_idx
  on public.integracao_logs (tenant_id, created_at desc);
create index if not exists integracao_logs_convenio_created_idx
  on public.integracao_logs (convenio_id, created_at desc);

create table if not exists public.tiss_mensagens_recebidas (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  convenio_id uuid not null references public.convenios(id) on delete cascade,
  conciliacao_id uuid references public.conciliacoes(id) on delete set null,
  origem text not null default 'webservice',
  tipo_mensagem text not null,
  versao_tiss text,
  numero_protocolo text,
  numero_demonstrativo text,
  hash_sha256 text not null,
  storage_path text not null,
  status_processamento text not null default 'pendente',
  tentativas integer not null default 0,
  recebido_em timestamptz not null default now(),
  processado_em timestamptz,
  erro_processamento text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tiss_mensagens_recebidas_origem_check
    check (origem = any (array['webservice','upload','reprocessamento']::text[])),
  constraint tiss_mensagens_recebidas_status_check
    check (status_processamento = any (array['pendente','processando','processado','ignorado','erro']::text[])),
  constraint tiss_mensagens_recebidas_hash_unique unique (tenant_id, hash_sha256)
);

create index if not exists tiss_mensagens_recebidas_convenio_idx
  on public.tiss_mensagens_recebidas (tenant_id, convenio_id, recebido_em desc);
create index if not exists tiss_mensagens_recebidas_pendentes_idx
  on public.tiss_mensagens_recebidas (tenant_id, status_processamento, recebido_em)
  where status_processamento = any (array['pendente','erro']::text[]);

-- RLS e privilégios: configuração/segredos e logs são backend-only.
alter table public.convenios_integracao enable row level security;
alter table public.integracao_logs enable row level security;
alter table public.tiss_mensagens_recebidas enable row level security;

revoke all on table public.convenios_integracao from anon, authenticated;
revoke all on table public.integracao_logs from anon, authenticated;
revoke all on table public.tiss_mensagens_recebidas from anon, authenticated;

grant select on table public.tiss_mensagens_recebidas to authenticated;

-- A caixa TISS pode ser lida somente pelo tenant da sessão. Escritas são feitas
-- pelas Edge Functions com service_role, mantendo o XML e o financeiro fora do cliente.
drop policy if exists tiss_mensagens_select_tenant on public.tiss_mensagens_recebidas;
create policy tiss_mensagens_select_tenant
  on public.tiss_mensagens_recebidas
  for select
  to authenticated
  using (public.check_tenant_access(tenant_id));

comment on table public.convenios_integracao is
  'Configuração backend-only de transporte TISS por convênio; pode conter credenciais sensíveis.';
comment on table public.integracao_logs is
  'Auditoria sanitizada das chamadas de integração; acesso direto do cliente revogado.';
comment on table public.tiss_mensagens_recebidas is
  'Fila idempotente de retornos TISS; XML bruto permanece no Storage privado.';
