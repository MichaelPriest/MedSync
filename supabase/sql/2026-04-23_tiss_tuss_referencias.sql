-- Referências mínimas TISS/TUSS (ANS) para padronização do sistema hospitalar secundário.

create table if not exists public.tuss_procedimentos (
  id uuid primary key default gen_random_uuid(),
  codigo_tuss varchar(20) not null,
  descricao varchar(255) not null,
  grupo varchar(100),
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  unique (codigo_tuss)
);

create table if not exists public.tiss_status_fluxo (
  id uuid primary key default gen_random_uuid(),
  codigo varchar(40) not null unique,
  descricao varchar(255) not null,
  ordem integer not null
);

insert into public.tiss_status_fluxo (codigo, descricao, ordem)
values
  ('aberto', 'Atendimento aberto', 1),
  ('auditoria', 'Em auditoria interna', 2),
  ('pronto_faturar', 'Pronto para faturamento TISS', 3),
  ('em_faturamento', 'Conta em faturamento', 4),
  ('lote_gerado', 'Conta vinculada a lote', 5),
  ('baixa_financeira', 'Conta baixada financeiramente', 6)
on conflict (codigo) do nothing;
