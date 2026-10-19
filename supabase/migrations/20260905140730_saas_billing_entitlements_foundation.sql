-- Fundação SaaS: planos configuráveis, entitlements e billing provider-neutral.
-- Mantém colunas legadas durante a transição para não interromper o app atual.

alter table public.planos_config
  add column if not exists slug text,
  add column if not exists moeda text not null default 'BRL',
  add column if not exists pricing_status text not null default 'draft',
  add column if not exists public_visible boolean not null default false,
  add column if not exists checkout_enabled boolean not null default false,
  add column if not exists trial_days integer not null default 0,
  add column if not exists limites jsonb not null default '{}'::jsonb,
  add column if not exists metadata jsonb not null default '{}'::jsonb;

update public.planos_config
set slug = lower(regexp_replace(trim(nome), '[^a-zA-Z0-9]+', '-', 'g'))
where slug is null or trim(slug) = '';

update public.planos_config
set limites = jsonb_strip_nulls(jsonb_build_object(
  'unidades', max_unidades,
  'usuarios', max_usuarios,
  'guias_mes', max_guias_por_mes
)) || coalesce(limites, '{}'::jsonb);

update public.planos_config
set pricing_status = 'draft',
    public_visible = false,
    checkout_enabled = false;

update public.planos_config
set trial_days = case when slug = 'trial' then 14 else trial_days end;

alter table public.planos_config alter column slug set not null;
create unique index if not exists planos_config_slug_uidx on public.planos_config(slug);

create table if not exists public.saas_features (
  feature_key text primary key,
  nome text not null,
  descricao text,
  categoria text not null default 'core',
  tipo text not null default 'boolean',
  unidade text,
  ordem integer not null default 0,
  ativo boolean not null default true,
  publico boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.plano_entitlements (
  plan_id uuid not null references public.planos_config(id) on delete cascade,
  feature_key text not null references public.saas_features(feature_key) on delete cascade,
  enabled boolean not null default false,
  limit_value numeric,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (plan_id, feature_key)
);

insert into public.saas_features(feature_key, nome, descricao, categoria, tipo, unidade, ordem)
values
  ('dashboard', 'Dashboard', 'Visão geral operacional e financeira.', 'core', 'boolean', null, 10),
  ('conciliacoes', 'Conciliações', 'Gestão do fluxo completo de conciliação.', 'core', 'boolean', null, 20),
  ('importar_demonstrativo', 'Importação de demonstrativos', 'Importação e processamento de XML/demonstrativos TISS.', 'tiss', 'boolean', null, 30),
  ('glosas', 'Gestão de glosas', 'Análise, registro e tratamento de glosas.', 'core', 'boolean', null, 40),
  ('recursos', 'Recursos de glosa', 'Criação, envio e acompanhamento de recursos.', 'core', 'boolean', null, 50),
  ('recebimento_recurso', 'Recebimento de recurso', 'Baixa e conciliação de retornos de recursos.', 'core', 'boolean', null, 60),
  ('relatorios', 'Relatórios', 'Relatórios operacionais e financeiros.', 'analytics', 'boolean', null, 70),
  ('relatorios_avancados', 'Relatórios avançados', 'Análises avançadas e visões gerenciais.', 'analytics', 'boolean', null, 80),
  ('notificacoes', 'Notificações', 'Central de notificações e alertas.', 'core', 'boolean', null, 90),
  ('convenios', 'Convênios', 'Cadastro e configuração de operadoras/convênios.', 'cadastros', 'boolean', null, 100),
  ('anexos', 'Anexos', 'Armazenamento privado de documentos e anexos.', 'core', 'boolean', null, 110),
  ('tiss_retornos', 'Retornos TISS', 'Fila e processamento de retornos das operadoras.', 'tiss', 'boolean', null, 120),
  ('tiss_webservice', 'Integração TISS por webservice', 'Envio e consulta automática com operadoras configuradas.', 'tiss', 'boolean', null, 130),
  ('configuracoes_integracao', 'Configuração de integrações', 'Configuração técnica de integrações por convênio.', 'admin', 'boolean', null, 140),
  ('configuracoes_sistema', 'Configurações avançadas', 'Configurações administrativas avançadas do tenant.', 'admin', 'boolean', null, 150),
  ('exportacoes', 'Exportações', 'Exportação de dados e relatórios.', 'analytics', 'boolean', null, 160),
  ('api_integracao', 'API de integração', 'Acesso às integrações/API disponibilizadas pelo produto.', 'integracoes', 'boolean', null, 170),
  ('multi_unidade', 'Multi-unidade', 'Operação com múltiplas unidades no mesmo tenant.', 'cadastros', 'boolean', null, 180),
  ('suporte_premium', 'Suporte premium', 'Atendimento prioritário/dedicado conforme contrato.', 'suporte', 'boolean', null, 190),
  ('unidades', 'Limite de unidades', 'Quantidade máxima de unidades permitidas.', 'limites', 'limit', 'unidades', 200),
  ('usuarios', 'Limite de usuários', 'Quantidade máxima de usuários permitidos.', 'limites', 'limit', 'usuarios', 210),
  ('guias_mes', 'Limite mensal de guias', 'Quantidade máxima de guias/processamentos por mês.', 'limites', 'limit', 'guias', 220)
on conflict (feature_key) do update set
  nome = excluded.nome,
  descricao = excluded.descricao,
  categoria = excluded.categoria,
  tipo = excluded.tipo,
  unidade = excluded.unidade,
  ordem = excluded.ordem,
  updated_at = now();

insert into public.plano_entitlements(plan_id, feature_key, enabled)
select p.id, f.feature_key,
  case
    when p.slug = 'trial' then f.feature_key in (
      'dashboard','conciliacoes','importar_demonstrativo','glosas','notificacoes','convenios','anexos'
    )
    when p.slug = 'basic' then f.feature_key in (
      'dashboard','conciliacoes','importar_demonstrativo','glosas','recursos','recebimento_recurso',
      'relatorios','notificacoes','convenios','anexos','tiss_retornos','tiss_webservice',
      'configuracoes_integracao','configuracoes_sistema','exportacoes','api_integracao'
    )
    when p.slug = 'pro' then f.feature_key in (
      'dashboard','conciliacoes','importar_demonstrativo','glosas','recursos','recebimento_recurso',
      'relatorios','relatorios_avancados','notificacoes','convenios','anexos','tiss_retornos',
      'tiss_webservice','configuracoes_integracao','configuracoes_sistema','exportacoes','api_integracao','multi_unidade'
    )
    when p.slug = 'enterprise' then f.tipo = 'boolean'
    else false
  end
from public.planos_config p
cross join public.saas_features f
where f.tipo = 'boolean'
on conflict (plan_id, feature_key) do nothing;

insert into public.plano_entitlements(plan_id, feature_key, enabled, limit_value)
select id, 'unidades', coalesce(max_unidades,0) <> 0, max_unidades from public.planos_config
on conflict (plan_id, feature_key) do nothing;
insert into public.plano_entitlements(plan_id, feature_key, enabled, limit_value)
select id, 'usuarios', coalesce(max_usuarios,0) <> 0, max_usuarios from public.planos_config
on conflict (plan_id, feature_key) do nothing;
insert into public.plano_entitlements(plan_id, feature_key, enabled, limit_value)
select id, 'guias_mes', coalesce(max_guias_por_mes,0) <> 0, max_guias_por_mes from public.planos_config
on conflict (plan_id, feature_key) do nothing;

alter table public.assinaturas
  add column if not exists plan_id uuid references public.planos_config(id),
  add column if not exists moeda text not null default 'BRL',
  add column if not exists provider text not null default 'manual',
  add column if not exists provider_customer_id text,
  add column if not exists provider_subscription_id text,
  add column if not exists provider_status text,
  add column if not exists current_period_start timestamptz,
  add column if not exists current_period_end timestamptz,
  add column if not exists trial_ends_at timestamptz,
  add column if not exists cancel_at_period_end boolean not null default false,
  add column if not exists canceled_at timestamptz,
  add column if not exists metadata jsonb not null default '{}'::jsonb;

update public.assinaturas a
set plan_id = p.id
from public.planos_config p
where a.plan_id is null and lower(p.nome) = lower(a.plano);

update public.assinaturas
set current_period_start = coalesce(current_period_start, data_inicio::timestamptz),
    current_period_end = coalesce(current_period_end, data_fim::timestamptz),
    provider_status = coalesce(provider_status, status);

create index if not exists assinaturas_tenant_status_idx on public.assinaturas(tenant_id, status);
create index if not exists assinaturas_plan_id_idx on public.assinaturas(plan_id);
create unique index if not exists assinaturas_provider_subscription_uidx
  on public.assinaturas(provider, provider_subscription_id)
  where provider_subscription_id is not null;

alter table public.tenants
  add column if not exists billing_provider text,
  add column if not exists billing_customer_id text,
  add column if not exists billing_metadata jsonb not null default '{}'::jsonb;
create unique index if not exists tenants_billing_customer_uidx
  on public.tenants(billing_provider, billing_customer_id)
  where billing_customer_id is not null;

alter table public.faturas
  add column if not exists assinatura_id uuid references public.assinaturas(id) on delete set null,
  add column if not exists provider text not null default 'manual',
  add column if not exists provider_invoice_id text,
  add column if not exists provider_status text,
  add column if not exists moeda text not null default 'BRL',
  add column if not exists checkout_url text,
  add column if not exists metadata jsonb not null default '{}'::jsonb,
  add column if not exists updated_at timestamptz not null default now();
create index if not exists faturas_assinatura_idx on public.faturas(assinatura_id);
create unique index if not exists faturas_provider_invoice_uidx
  on public.faturas(provider, provider_invoice_id)
  where provider_invoice_id is not null;

alter table public.pagamentos
  add column if not exists fatura_id uuid references public.faturas(id) on delete set null,
  add column if not exists provider text not null default 'manual',
  add column if not exists provider_payment_id text,
  add column if not exists provider_status text,
  add column if not exists moeda text not null default 'BRL',
  add column if not exists metadata jsonb not null default '{}'::jsonb,
  add column if not exists updated_at timestamptz not null default now();
create index if not exists pagamentos_assinatura_idx on public.pagamentos(assinatura_id);
create index if not exists pagamentos_fatura_idx on public.pagamentos(fatura_id);
create unique index if not exists pagamentos_provider_payment_uidx
  on public.pagamentos(provider, provider_payment_id)
  where provider_payment_id is not null;

create table if not exists public.billing_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  external_event_id text not null,
  event_type text,
  payload jsonb not null default '{}'::jsonb,
  payload_hash text,
  status text not null default 'received',
  attempts integer not null default 0,
  processed_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(provider, external_event_id)
);

alter table public.saas_features enable row level security;
alter table public.plano_entitlements enable row level security;
alter table public.billing_webhook_events enable row level security;

drop policy if exists saas_features_select_public on public.saas_features;
create policy saas_features_select_public on public.saas_features for select to anon, authenticated using (ativo = true and publico = true);

drop policy if exists plano_entitlements_select_authenticated on public.plano_entitlements;
create policy plano_entitlements_select_authenticated on public.plano_entitlements for select to authenticated using (true);
drop policy if exists plano_entitlements_select_public on public.plano_entitlements;
create policy plano_entitlements_select_public on public.plano_entitlements for select to anon using (
  exists (
    select 1 from public.planos_config p
    where p.id = plano_entitlements.plan_id and p.public_visible = true and p.ativo = true
  )
);

drop policy if exists planos_config_select on public.planos_config;
drop policy if exists planos_config_select_anon on public.planos_config;
drop policy if exists planos_config_select_authenticated on public.planos_config;
create policy planos_config_select_anon on public.planos_config for select to anon using (public_visible = true and ativo = true);
create policy planos_config_select_authenticated on public.planos_config for select to authenticated using (true);

grant select on public.planos_config, public.saas_features, public.plano_entitlements to anon, authenticated;
revoke insert, update, delete on public.saas_features, public.plano_entitlements, public.billing_webhook_events from anon, authenticated;
revoke select, insert, update, delete on public.billing_webhook_events from anon, authenticated;
