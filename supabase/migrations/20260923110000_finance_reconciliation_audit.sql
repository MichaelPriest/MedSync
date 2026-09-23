create table if not exists public.finance_reconciliation_audit_20260923 (
  entity_type text not null,
  entity_id uuid not null,
  snapshot jsonb not null,
  created_at timestamptz not null default now(),
  primary key (entity_type, entity_id)
);

alter table public.finance_reconciliation_audit_20260923 enable row level security;
