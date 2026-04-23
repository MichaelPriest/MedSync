-- Base estrutural inspirada em kernels hospitalares (Tasy/MV) para fluxo end-to-end.

create extension if not exists pgcrypto;

create table if not exists public.prontuarios (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  atendimento_id uuid not null references public.atendimentos(id) on delete cascade,
  alergias text,
  historico_clinico text,
  created_at timestamptz not null default now()
);

create table if not exists public.prontuario_evolucoes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  prontuario_id uuid not null references public.prontuarios(id) on delete cascade,
  evolucao text not null,
  profissional varchar(120),
  created_at timestamptz not null default now()
);

create table if not exists public.prontuario_documentos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  prontuario_id uuid not null references public.prontuarios(id) on delete cascade,
  nome varchar(255) not null,
  arquivo_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.prescricoes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  atendimento_id uuid not null references public.atendimentos(id) on delete cascade,
  descricao text not null,
  status varchar(30) not null default 'criada',
  horario_aprazado timestamptz,
  validado_por varchar(120),
  created_at timestamptz not null default now()
);

create table if not exists public.leitos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  codigo varchar(40) not null,
  setor varchar(120),
  status varchar(20) not null default 'livre',
  unique (tenant_id, codigo)
);

create table if not exists public.agendas (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  paciente_id uuid references public.pacientes(id) on delete set null,
  data_hora timestamptz not null,
  status varchar(20) not null default 'agendada'
);

create table if not exists public.exames (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  atendimento_id uuid references public.atendimentos(id) on delete set null,
  codigo_tuss varchar(20),
  status varchar(20) not null default 'solicitado'
);

create table if not exists public.registros_multiprofissionais (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  atendimento_id uuid references public.atendimentos(id) on delete set null,
  area varchar(50) not null,
  registro text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.auditoria_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  acao varchar(120) not null,
  entidade varchar(120),
  entidade_id uuid,
  payload jsonb,
  created_at timestamptz not null default now()
);
