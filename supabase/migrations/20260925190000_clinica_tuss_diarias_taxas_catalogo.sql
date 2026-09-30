-- MedSync Clinica - catálogo TUSS de diárias e taxas.
-- A tabela é somente referência técnica. Itens hospitalares presentes no catálogo
-- não habilitam internação, leitos, UTI ou centro cirúrgico no produto ambulatorial.

create table if not exists public.clinica_tuss_diarias_taxas_catalogo (
  id uuid primary key default gen_random_uuid(),
  tabela_tuss integer not null default 22 check (tabela_tuss > 0),
  codigo text not null,
  descricao text not null,
  fonte_documento text,
  registro_ans_fonte text,
  ativo boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tabela_tuss, codigo)
);

create index if not exists clinica_tuss_diarias_taxas_codigo_idx
  on public.clinica_tuss_diarias_taxas_catalogo (codigo);

alter table public.clinica_tuss_diarias_taxas_catalogo enable row level security;

drop policy if exists clinica_tuss_diarias_taxas_select_authenticated
  on public.clinica_tuss_diarias_taxas_catalogo;

create policy clinica_tuss_diarias_taxas_select_authenticated
  on public.clinica_tuss_diarias_taxas_catalogo
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and coalesce(p.status, 'ativo') = 'ativo'
    )
  );

revoke all on table public.clinica_tuss_diarias_taxas_catalogo from anon;
revoke insert, update, delete, truncate, references, trigger
  on table public.clinica_tuss_diarias_taxas_catalogo
  from authenticated;
grant select on table public.clinica_tuss_diarias_taxas_catalogo to authenticated;

comment on table public.clinica_tuss_diarias_taxas_catalogo is
  'Catálogo TUSS de referência para diárias e taxas. Não representa escopo assistencial habilitado no MedSync Clínica.';
