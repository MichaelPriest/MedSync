-- Campos provider-neutral necessários para acompanhar a jornada de checkout.
-- Nenhum plano/preço é publicado por esta migration.

alter table public.assinaturas
  add column if not exists provider_checkout_id text,
  add column if not exists checkout_url text,
  add column if not exists checkout_expires_at timestamptz,
  add column if not exists billing_method text,
  add column if not exists checkout_created_at timestamptz;

create unique index if not exists assinaturas_provider_checkout_uidx
  on public.assinaturas(provider, provider_checkout_id)
  where provider_checkout_id is not null;

create index if not exists assinaturas_checkout_pending_idx
  on public.assinaturas(tenant_id, provider, provider_status, updated_at desc)
  where provider_checkout_id is not null;
