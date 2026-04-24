-- Tabelas complementares para suportar o kernel hospitalar estilo Tasy/MV.

create extension if not exists pgcrypto;

create table if not exists public.diagnosticos (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null, atendimento_id uuid, descricao text not null, created_at timestamptz default now()
);
create table if not exists public.alergias (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null, paciente_id uuid, descricao text not null, created_at timestamptz default now()
);
create table if not exists public.protocolos_execucoes (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null, atendimento_id uuid, protocolo varchar(120), status varchar(30) default 'executado', created_at timestamptz default now()
);
create table if not exists public.alertas_clinicos (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null, atendimento_id uuid, alerta text not null, nivel varchar(20) default 'medio', created_at timestamptz default now()
);
create table if not exists public.enfermagem_medicacoes (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null, atendimento_id uuid, medicamento varchar(255), checado_em timestamptz default now()
);
create table if not exists public.enfermagem_procedimentos (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null, atendimento_id uuid, procedimento text, created_at timestamptz default now()
);
create table if not exists public.internacoes (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null, atendimento_id uuid, leito_id uuid, status varchar(30) default 'ativa', created_at timestamptz default now()
);
create table if not exists public.consultas (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null, paciente_id uuid, data_hora timestamptz not null, status varchar(20) default 'agendada'
);
create table if not exists public.farmacia_estoque (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null, item varchar(255) not null, lote varchar(80), quantidade numeric(14,2) default 0
);
create table if not exists public.farmacia_dispensacoes (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null, atendimento_id uuid, item varchar(255), quantidade numeric(14,2), created_at timestamptz default now()
);
create table if not exists public.estoque_movimentacoes (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null, item varchar(255), tipo varchar(20), quantidade numeric(14,2), created_at timestamptz default now()
);
create table if not exists public.compras (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null, item varchar(255), quantidade numeric(14,2), status varchar(20) default 'solicitada', created_at timestamptz default now()
);
create table if not exists public.financeiro_contas_pagar (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null, descricao varchar(255), valor numeric(14,2), vencimento date, status varchar(20) default 'aberta'
);
create table if not exists public.financeiro_fluxo_caixa (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null, data_movimento date not null, entrada numeric(14,2) default 0, saida numeric(14,2) default 0
);
create table if not exists public.cirurgias (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null, paciente_id uuid, data_prevista timestamptz, sala varchar(40), planejamento text, registro text
);
create table if not exists public.telemedicina_consultas (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null, paciente_id uuid, iniciado_em timestamptz default now(), status varchar(20) default 'ativa'
);
create table if not exists public.usuarios_hospitalar (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null, email varchar(255) not null, perfil varchar(60) default 'assistencial', ativo boolean default true
);
create table if not exists public.parametrizacoes_hospitalar (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null, chave varchar(120) not null, valor jsonb, unique (tenant_id, chave)
);
create table if not exists public.regras_negocio_hospitalar (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null, nome varchar(120) not null, definicao jsonb
);
create table if not exists public.workflows_hospitalar (
  id uuid primary key default gen_random_uuid(), tenant_id uuid not null, nome varchar(120) not null, etapas jsonb
);
