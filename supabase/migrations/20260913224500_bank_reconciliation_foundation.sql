create table if not exists public.bank_imports (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  arquivo_nome text not null,
  formato text not null check (formato in ('csv','ofx','cnab240','cnab400')),
  hash_arquivo text,
  total_movimentos integer not null default 0 check (total_movimentos >= 0),
  total_creditos numeric(14,2) not null default 0,
  status text not null default 'importado' check (status in ('importado','em_revisao','revisado','cancelado')),
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists bank_imports_tenant_hash_uidx
  on public.bank_imports(tenant_id, hash_arquivo)
  where hash_arquivo is not null;
create index if not exists bank_imports_tenant_created_idx
  on public.bank_imports(tenant_id, created_at desc);

create table if not exists public.bank_movements (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  import_id uuid not null references public.bank_imports(id) on delete cascade,
  external_id text,
  data_movimento date not null,
  valor numeric(14,2) not null check (valor > 0),
  descricao text,
  documento text,
  tipo text not null default 'credito' check (tipo in ('credito')),
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists bank_movements_tenant_date_idx
  on public.bank_movements(tenant_id, data_movimento desc);
create index if not exists bank_movements_import_idx
  on public.bank_movements(import_id);
create unique index if not exists bank_movements_import_external_uidx
  on public.bank_movements(import_id, external_id)
  where external_id is not null;

create table if not exists public.bank_match_decisions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  movimento_id uuid not null references public.bank_movements(id) on delete cascade,
  conciliacao_id uuid references public.conciliacoes(id) on delete restrict,
  status text not null check (status in ('sugerido','revisao_manual','confirmado_vinculo','rejeitado')),
  score numeric(6,2),
  motivos jsonb not null default '[]'::jsonb,
  observacao text,
  decidido_por uuid references auth.users(id),
  decidido_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (movimento_id)
);

create index if not exists bank_match_decisions_tenant_status_idx
  on public.bank_match_decisions(tenant_id, status);
create index if not exists bank_match_decisions_conciliacao_idx
  on public.bank_match_decisions(conciliacao_id)
  where conciliacao_id is not null;

alter table public.bank_imports enable row level security;
alter table public.bank_movements enable row level security;
alter table public.bank_match_decisions enable row level security;

create policy "bank_imports_select_tenant" on public.bank_imports
for select to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and coalesce(p.status, 'ativo') = 'ativo' and p.tenant_id = bank_imports.tenant_id
));
create policy "bank_imports_insert_tenant" on public.bank_imports
for insert to authenticated
with check (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and coalesce(p.status, 'ativo') = 'ativo' and p.tenant_id = bank_imports.tenant_id
));
create policy "bank_imports_update_tenant" on public.bank_imports
for update to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and coalesce(p.status, 'ativo') = 'ativo' and p.tenant_id = bank_imports.tenant_id
))
with check (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and coalesce(p.status, 'ativo') = 'ativo' and p.tenant_id = bank_imports.tenant_id
));

create policy "bank_movements_select_tenant" on public.bank_movements
for select to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and coalesce(p.status, 'ativo') = 'ativo' and p.tenant_id = bank_movements.tenant_id
));
create policy "bank_movements_insert_tenant" on public.bank_movements
for insert to authenticated
with check (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and coalesce(p.status, 'ativo') = 'ativo' and p.tenant_id = bank_movements.tenant_id
));

create policy "bank_match_decisions_select_tenant" on public.bank_match_decisions
for select to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and coalesce(p.status, 'ativo') = 'ativo' and p.tenant_id = bank_match_decisions.tenant_id
));
create policy "bank_match_decisions_insert_tenant" on public.bank_match_decisions
for insert to authenticated
with check (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and coalesce(p.status, 'ativo') = 'ativo' and p.tenant_id = bank_match_decisions.tenant_id
));
create policy "bank_match_decisions_update_tenant" on public.bank_match_decisions
for update to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and coalesce(p.status, 'ativo') = 'ativo' and p.tenant_id = bank_match_decisions.tenant_id
))
with check (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and coalesce(p.status, 'ativo') = 'ativo' and p.tenant_id = bank_match_decisions.tenant_id
));

comment on table public.bank_match_decisions is 'Decisoes de vinculo bancario. Confirmar vinculo NAO confirma pagamento nem altera valores financeiros da conciliacao.';
