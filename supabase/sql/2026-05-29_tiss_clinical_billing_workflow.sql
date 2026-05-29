-- Fluxo operacional TISS para clínica, laboratório e hospital.
-- Cria cadastros reais para acompanhar o atendimento desde o paciente até o lote de faturamento.

create extension if not exists pgcrypto;

create table if not exists public.tiss_pacientes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  unidade_id uuid references public.unidades(id) on delete set null,
  convenio_id uuid references public.convenios(id) on delete set null,
  nome text not null,
  cpf text,
  data_nascimento date,
  sexo text,
  numero_carteira text,
  validade_carteira date,
  telefone text,
  email text,
  status text not null default 'ativo',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tiss_atendimentos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  paciente_id uuid not null references public.tiss_pacientes(id) on delete restrict,
  unidade_id uuid references public.unidades(id) on delete set null,
  convenio_id uuid references public.convenios(id) on delete set null,
  tipo_unidade text not null default 'clinica',
  tipo_guia text not null default 'consulta',
  numero_guia_prestador text,
  numero_guia_operadora text,
  senha text,
  data_atendimento date not null default current_date,
  carater_atendimento text not null default 'eletivo',
  tipo_atendimento text,
  status text not null default 'aberto',
  observacoes text,
  valor_total numeric(14,2) not null default 0,
  lote_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tiss_atendimento_procedimentos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  atendimento_id uuid not null references public.tiss_atendimentos(id) on delete cascade,
  codigo_tabela text not null default '22',
  codigo_procedimento text not null,
  descricao text not null,
  quantidade numeric(12,2) not null default 1,
  valor_unitario numeric(14,2) not null default 0,
  valor_total numeric(14,2) not null default 0,
  status text not null default 'executado',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tiss_lotes_faturamento (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  unidade_id uuid references public.unidades(id) on delete set null,
  convenio_id uuid references public.convenios(id) on delete set null,
  numero_lote text not null,
  competencia text not null,
  status text not null default 'gerado',
  quantidade_guias integer not null default 0,
  valor_total numeric(14,2) not null default 0,
  protocolo text,
  data_envio date,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'tiss_atendimentos_lote_id_fkey'
  ) then
    alter table public.tiss_atendimentos
      add constraint tiss_atendimentos_lote_id_fkey
      foreign key (lote_id) references public.tiss_lotes_faturamento(id) on delete set null;
  end if;
end $$;

create index if not exists idx_tiss_pacientes_tenant on public.tiss_pacientes(tenant_id);
create index if not exists idx_tiss_pacientes_carteira on public.tiss_pacientes(tenant_id, numero_carteira);
create index if not exists idx_tiss_atendimentos_tenant_status on public.tiss_atendimentos(tenant_id, status);
create index if not exists idx_tiss_atendimentos_paciente on public.tiss_atendimentos(paciente_id);
create index if not exists idx_tiss_procedimentos_atendimento on public.tiss_atendimento_procedimentos(atendimento_id);
create index if not exists idx_tiss_lotes_tenant on public.tiss_lotes_faturamento(tenant_id, competencia);

alter table public.tiss_pacientes enable row level security;
alter table public.tiss_atendimentos enable row level security;
alter table public.tiss_atendimento_procedimentos enable row level security;
alter table public.tiss_lotes_faturamento enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'tiss_pacientes' and policyname = 'Tenant members manage tiss_pacientes') then
    create policy "Tenant members manage tiss_pacientes" on public.tiss_pacientes
      for all using (tenant_id in (select tenant_id from public.profiles where id = auth.uid()))
      with check (tenant_id in (select tenant_id from public.profiles where id = auth.uid()));
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'tiss_atendimentos' and policyname = 'Tenant members manage tiss_atendimentos') then
    create policy "Tenant members manage tiss_atendimentos" on public.tiss_atendimentos
      for all using (tenant_id in (select tenant_id from public.profiles where id = auth.uid()))
      with check (tenant_id in (select tenant_id from public.profiles where id = auth.uid()));
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'tiss_atendimento_procedimentos' and policyname = 'Tenant members manage tiss_atendimento_procedimentos') then
    create policy "Tenant members manage tiss_atendimento_procedimentos" on public.tiss_atendimento_procedimentos
      for all using (tenant_id in (select tenant_id from public.profiles where id = auth.uid()))
      with check (tenant_id in (select tenant_id from public.profiles where id = auth.uid()));
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'tiss_lotes_faturamento' and policyname = 'Tenant members manage tiss_lotes_faturamento') then
    create policy "Tenant members manage tiss_lotes_faturamento" on public.tiss_lotes_faturamento
      for all using (tenant_id in (select tenant_id from public.profiles where id = auth.uid()))
      with check (tenant_id in (select tenant_id from public.profiles where id = auth.uid()));
  end if;
end $$;
