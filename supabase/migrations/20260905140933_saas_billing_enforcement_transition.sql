alter table public.tenants
  add column if not exists billing_enforcement_enabled boolean not null default false,
  add column if not exists billing_grace_until timestamptz;

comment on column public.tenants.billing_enforcement_enabled is
'Quando true, o plano efetivo deve ser resolvido pela assinatura/billing; false preserva tenants.plano durante a transição SaaS.';
comment on column public.tenants.billing_grace_until is
'Período opcional de tolerância de acesso após falha/atraso de cobrança.';
