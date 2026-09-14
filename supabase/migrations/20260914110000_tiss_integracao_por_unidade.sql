-- Credenciais/configurações TISS específicas por unidade.
--
-- IMPORTANTE: convenios_integracao continua com exatamente uma linha por convênio.
-- Isso preserva compatibilidade com conectores legados, Orizon e rotinas já
-- implantadas. Overrides de unidade ficam isolados nesta tabela backend-only.

create table if not exists public.convenios_integracao_unidades (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  convenio_integracao_id uuid not null references public.convenios_integracao(id) on delete cascade,
  convenio_id uuid not null references public.convenios(id) on delete cascade,
  unidade_id uuid not null references public.unidades(id) on delete cascade,

  -- Endpoints podem ser herdados do padrão; preenchidos aqui viram override.
  url_base text,
  url_lote_guias text,
  url_status_protocolo text,
  url_status_autorizacao text,
  url_verifica_elegibilidade text,
  url_recurso_glosa text,
  url_solicitacao_demonstrativo text,
  url_status_recurso_glosa text,

  -- Autenticação/segredos por unidade. NULL/vazio herda o padrão da operadora.
  auth_type varchar(30),
  basic_auth_mode text,
  login text,
  senha text,
  api_key text,
  api_key_header text,
  certificado_base64 text,
  certificado_senha text,
  oauth_token_url text,
  oauth_client_id text,
  oauth_client_secret text,
  oauth_scope text,
  oauth_audience text,
  oauth_client_auth_method text,

  -- Identidade do prestador pode ser diferente em cada unidade.
  cnpj_prestador text,
  nome_prestador text,
  codigo_prestador_operadora text,
  prestador_codigos jsonb,

  -- Parâmetros operacionais opcionais. NULL herda o padrão.
  versao_padrao varchar(20),
  versoes_aceitas text[],
  timeout_segundos integer,
  ativo boolean,
  sincronizacao_automatica boolean,
  intervalo_sincronizacao_minutos integer,
  tipos_demonstrativos text[],
  tipo_demonstrativo_pagamento_auto text,

  ultima_sincronizacao_em timestamptz,
  ultima_sincronizacao_status text,
  ultima_sincronizacao_detalhes jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint convenios_integracao_unidades_unique unique (tenant_id, convenio_id, unidade_id),
  constraint convenios_integracao_unidades_auth_type_check
    check (auth_type is null or upper(auth_type) in ('NONE','BASIC','API_KEY','CERTIFICATE','OAUTH2')),
  constraint convenios_integracao_unidades_basic_mode_check
    check (basic_auth_mode is null or upper(basic_auth_mode) in ('HTTP_BASIC','TISS_HEADER','BOTH')),
  constraint convenios_integracao_unidades_timeout_check
    check (timeout_segundos is null or timeout_segundos between 5 and 180),
  constraint convenios_integracao_unidades_interval_check
    check (intervalo_sincronizacao_minutos is null or intervalo_sincronizacao_minutos between 15 and 1440)
);

create index if not exists idx_convenios_integracao_unidades_integracao
  on public.convenios_integracao_unidades (convenio_integracao_id);

create index if not exists idx_convenios_integracao_unidades_unidade
  on public.convenios_integracao_unidades (tenant_id, unidade_id);

alter table public.convenios_integracao_unidades enable row level security;

-- Segredos de unidade são backend-only. O navegador nunca consulta esta tabela
-- diretamente; integracao-tiss usa service role e devolve apenas flags sanitizadas.
revoke all on table public.convenios_integracao_unidades from anon, authenticated;
grant all on table public.convenios_integracao_unidades to service_role;

comment on table public.convenios_integracao_unidades is
  'Overrides backend-only da integração TISS por unidade. Ausência de linha significa herdar integralmente convenios_integracao.';
comment on column public.convenios_integracao_unidades.convenio_integracao_id is
  'Configuração padrão da operadora da qual os campos não sobrescritos são herdados.';
comment on column public.convenios_integracao_unidades.unidade_id is
  'Unidade à qual as credenciais/identidade TISS específicas pertencem.';
