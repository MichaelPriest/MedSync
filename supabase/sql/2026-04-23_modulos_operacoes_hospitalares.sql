-- Estrutura inicial para novos módulos operacionais hospitalares.
-- Escopo: cadastro (planos/tabelas), atendimento, faturamento TISS, lotes e financeiro.

create extension if not exists pgcrypto;

-- =============================================
-- CADASTRO
-- =============================================
create table if not exists public.convenio_planos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  convenio_id uuid not null references public.convenios(id) on delete cascade,
  codigo varchar(50),
  nome varchar(200) not null,
  tipo_acomodacao varchar(50),
  segmento varchar(100),
  status varchar(20) not null default 'ativo',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.convenio_tabelas (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  convenio_id uuid not null references public.convenios(id) on delete cascade,
  plano_id uuid references public.convenio_planos(id) on delete set null,
  codigo_tabela varchar(50),
  descricao varchar(255) not null,
  vigencia_inicio date not null,
  vigencia_fim date,
  status varchar(20) not null default 'ativo',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- =============================================
-- ATENDIMENTO E FATURAMENTO
-- =============================================
create table if not exists public.atendimentos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  unidade_id uuid references public.unidades(id) on delete set null,
  convenio_id uuid references public.convenios(id) on delete set null,
  plano_id uuid references public.convenio_planos(id) on delete set null,
  codigo_atendimento varchar(60) not null,
  paciente_nome varchar(255) not null,
  paciente_documento varchar(40),
  tipo_atendimento varchar(50),
  data_entrada timestamptz not null default now(),
  data_alta timestamptz,
  status varchar(30) not null default 'aberto',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, codigo_atendimento)
);

create table if not exists public.contas_hospitalares (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  atendimento_id uuid not null references public.atendimentos(id) on delete cascade,
  convenio_id uuid references public.convenios(id) on delete set null,
  competencia date not null,
  numero_conta varchar(60) not null,
  valor_bruto numeric(14,2) not null default 0,
  valor_glosa numeric(14,2) not null default 0,
  valor_liquido numeric(14,2) generated always as (valor_bruto - valor_glosa) stored,
  status varchar(30) not null default 'em_faturamento',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, numero_conta)
);

-- =============================================
-- LOTES TISS
-- =============================================
create table if not exists public.lotes_tiss (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  convenio_id uuid references public.convenios(id) on delete set null,
  numero_lote varchar(60) not null,
  competencia date not null,
  data_envio timestamptz,
  status varchar(30) not null default 'rascunho',
  protocolo varchar(100),
  total_contas integer not null default 0,
  valor_total numeric(14,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, numero_lote)
);

create table if not exists public.lotes_tiss_contas (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  lote_id uuid not null references public.lotes_tiss(id) on delete cascade,
  conta_id uuid not null references public.contas_hospitalares(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (lote_id, conta_id)
);

-- =============================================
-- FINANCEIRO (BAIXA DE CONTAS)
-- =============================================
create table if not exists public.baixas_contas (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  conta_id uuid not null references public.contas_hospitalares(id) on delete cascade,
  data_baixa date not null,
  valor_pago numeric(14,2) not null,
  valor_glosado numeric(14,2) not null default 0,
  forma_pagamento varchar(40),
  observacao text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_convenio_planos_tenant_convenio on public.convenio_planos(tenant_id, convenio_id);
create index if not exists idx_convenio_tabelas_tenant_convenio on public.convenio_tabelas(tenant_id, convenio_id);
create index if not exists idx_atendimentos_tenant_status on public.atendimentos(tenant_id, status);
create index if not exists idx_contas_hospitalares_tenant_status on public.contas_hospitalares(tenant_id, status);
create index if not exists idx_lotes_tiss_tenant_status on public.lotes_tiss(tenant_id, status);
create index if not exists idx_baixas_contas_tenant_data on public.baixas_contas(tenant_id, data_baixa);
