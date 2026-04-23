-- Módulo de Pacientes integrado às tabelas operacionais existentes.

create extension if not exists pgcrypto;

create table if not exists public.pacientes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  nome varchar(255) not null,
  documento varchar(40),
  data_nascimento date,
  telefone varchar(30),
  email varchar(255),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_pacientes_tenant_nome on public.pacientes(tenant_id, nome);

alter table public.atendimentos
  add column if not exists paciente_id uuid references public.pacientes(id) on delete set null;

create index if not exists idx_atendimentos_paciente_id on public.atendimentos(paciente_id);
