-- Arquitetura multi-produto do MedSync.
-- Clínica e Conciliação são produtos comerciais distintos, integrados pelo mesmo tenant/core.
-- As tabelas legadas permanecem em public para compatibilidade; schemas de domínio expõem
-- a separação lógica sem quebrar o aplicativo atual.

create schema if not exists medsync_core;
create schema if not exists medsync_clinica;
create schema if not exists medsync_conciliacao;

comment on schema medsync_core is
  'Domínio compartilhado entre produtos MedSync: tenant, unidades, convênios e identidade operacional.';
comment on schema medsync_clinica is
  'Domínio do produto MedSync Clínica. Dados assistenciais e faturamento TISS de origem clínica.';
comment on schema medsync_conciliacao is
  'Domínio do produto MedSync Conciliação. Retornos, recebimentos, glosas, recursos e fechamento financeiro.';

revoke create on schema medsync_core from public;
revoke create on schema medsync_clinica from public;
revoke create on schema medsync_conciliacao from public;
grant usage on schema medsync_core, medsync_clinica, medsync_conciliacao to authenticated;

-- Catálogo de produtos vendidos separadamente.
create table if not exists public.saas_produtos (
  product_key text primary key,
  nome text not null,
  descricao text,
  categoria text not null default 'produto',
  vendido_separadamente boolean not null default true,
  public_visible boolean not null default false,
  ativo boolean not null default true,
  ordem integer not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint saas_produtos_key_check check (product_key ~ '^[a-z0-9_]+$')
);

insert into public.saas_produtos (
  product_key, nome, descricao, categoria, vendido_separadamente, public_visible, ativo, ordem, metadata
) values
  (
    'conciliacao',
    'MedSync Conciliação',
    'Conciliação TISS, recebimentos, glosas, recursos, fechamento e indicadores financeiros.',
    'financeiro',
    true,
    true,
    true,
    10,
    '{"route":"/dashboard","accent":"violet"}'::jsonb
  ),
  (
    'clinica',
    'MedSync Clínica',
    'Agenda, atendimento, prontuário, autorizações, faturamento e lotes TISS integrados.',
    'assistencial',
    true,
    true,
    true,
    20,
    '{"route":"/clinica","accent":"sky"}'::jsonb
  )
on conflict (product_key) do update set
  nome = excluded.nome,
  descricao = excluded.descricao,
  categoria = excluded.categoria,
  vendido_separadamente = excluded.vendido_separadamente,
  public_visible = excluded.public_visible,
  ativo = excluded.ativo,
  ordem = excluded.ordem,
  metadata = excluded.metadata,
  updated_at = now();

-- Um feature pode pertencer a um produto ou ser compartilhado por mais de um.
create table if not exists public.saas_produto_features (
  product_key text not null references public.saas_produtos(product_key) on delete cascade,
  feature_key text not null references public.saas_features(feature_key) on delete cascade,
  shared boolean not null default false,
  default_enabled boolean not null default true,
  ordem integer not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  primary key (product_key, feature_key)
);

-- Provisionamento por tenant. Não substitui assinatura/billing; representa acesso efetivo ao produto.
create table if not exists public.tenant_produtos (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  product_key text not null references public.saas_produtos(product_key) on delete cascade,
  status text not null default 'ativo'
    check (status in ('trial','ativo','suspenso','cancelado','expirado')),
  source text not null default 'manual'
    check (source in ('legacy','manual','billing','internal_preview','migration','signup')),
  plan_id uuid references public.planos_config(id) on delete set null,
  assinatura_id uuid references public.assinaturas(id) on delete set null,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (tenant_id, product_key)
);

create index if not exists tenant_produtos_product_status_idx
  on public.tenant_produtos (product_key, status, tenant_id);

-- Planos e assinaturas passam a ter identidade de produto.
alter table public.planos_config
  add column if not exists produto_key text;

update public.planos_config
set produto_key = 'conciliacao'
where produto_key is null or btrim(produto_key) = '';

alter table public.planos_config
  alter column produto_key set default 'conciliacao';

alter table public.planos_config
  alter column produto_key set not null;

drop index if exists public.planos_config_slug_uidx;
create unique index if not exists planos_config_produto_slug_uidx
  on public.planos_config (produto_key, slug);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'planos_config_produto_key_fkey'
      and conrelid = 'public.planos_config'::regclass
  ) then
    alter table public.planos_config
      add constraint planos_config_produto_key_fkey
      foreign key (produto_key) references public.saas_produtos(product_key);
  end if;
end
$$;

create index if not exists planos_config_produto_idx
  on public.planos_config (produto_key, ativo, ordem);

alter table public.assinaturas
  add column if not exists produto_key text;

update public.assinaturas a
set produto_key = coalesce(p.produto_key, 'conciliacao')
from public.planos_config p
where a.plan_id = p.id
  and (a.produto_key is null or btrim(a.produto_key) = '');

update public.assinaturas
set produto_key = 'conciliacao'
where produto_key is null or btrim(produto_key) = '';

alter table public.assinaturas
  alter column produto_key set default 'conciliacao';

alter table public.assinaturas
  alter column produto_key set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'assinaturas_produto_key_fkey'
      and conrelid = 'public.assinaturas'::regclass
  ) then
    alter table public.assinaturas
      add constraint assinaturas_produto_key_fkey
      foreign key (produto_key) references public.saas_produtos(product_key);
  end if;
end
$$;

create index if not exists assinaturas_tenant_produto_status_idx
  on public.assinaturas (tenant_id, produto_key, status, updated_at desc);

-- Features do produto Clínica.
insert into public.saas_features (
  feature_key, nome, descricao, categoria, tipo, unidade, ordem, ativo, publico
) values
  ('clinica', 'MedSync Clínica', 'Acesso ao produto MedSync Clínica.', 'produto_clinica', 'boolean', null, 300, true, true),
  ('clinica_dashboard', 'Dashboard da Clínica', 'Indicadores operacionais e assistenciais da clínica.', 'produto_clinica', 'boolean', null, 310, true, true),
  ('clinica_pacientes', 'Pacientes e beneficiários', 'Cadastro de pacientes, beneficiários e elegibilidade.', 'produto_clinica', 'boolean', null, 320, true, true),
  ('clinica_profissionais', 'Profissionais e CBO', 'Cadastro de profissionais, conselhos, especialidades e CBO.', 'produto_clinica', 'boolean', null, 330, true, true),
  ('clinica_agenda', 'Agenda clínica', 'Agenda assistencial por unidade e profissional.', 'produto_clinica', 'boolean', null, 340, true, true),
  ('clinica_atendimentos', 'Atendimentos', 'Abertura e acompanhamento de atendimentos assistenciais.', 'produto_clinica', 'boolean', null, 350, true, true),
  ('clinica_autorizacoes', 'Autorizações TISS', 'Consulta e histórico de autorizações junto às operadoras.', 'produto_clinica', 'boolean', null, 360, true, true),
  ('clinica_prontuario', 'Prontuário', 'Registros e evoluções clínicas vinculados ao atendimento.', 'produto_clinica', 'boolean', null, 370, true, true),
  ('clinica_faturamento_tiss', 'Faturamento TISS da Clínica', 'Formação de guias a partir do atendimento clínico.', 'produto_clinica', 'boolean', null, 380, true, true),
  ('clinica_lotes_tiss', 'Lotes TISS da Clínica', 'Agrupamento e envio de guias TISS originadas na clínica.', 'produto_clinica', 'boolean', null, 390, true, true)
on conflict (feature_key) do update set
  nome = excluded.nome,
  descricao = excluded.descricao,
  categoria = excluded.categoria,
  tipo = excluded.tipo,
  unidade = excluded.unidade,
  ordem = excluded.ordem,
  ativo = excluded.ativo,
  publico = excluded.publico,
  updated_at = now();

-- Mapeamento do produto Conciliação.
insert into public.saas_produto_features (product_key, feature_key, shared, default_enabled, ordem)
select 'conciliacao', f.feature_key,
  f.feature_key in ('convenios','unidades','notificacoes','anexos','tiss_webservice','configuracoes_integracao','configuracoes_sistema'),
  true,
  f.ordem
from public.saas_features f
where f.feature_key in (
  'dashboard','conciliacoes','importar_demonstrativo','glosas','recursos','recebimento_recurso',
  'relatorios','relatorios_avancados','notificacoes','convenios','anexos','tiss_retornos',
  'tiss_webservice','configuracoes_integracao','configuracoes_sistema','exportacoes','api_integracao',
  'multi_unidade','suporte_premium','unidades','usuarios','guias_mes'
)
on conflict (product_key, feature_key) do update set
  shared = excluded.shared,
  default_enabled = excluded.default_enabled,
  ordem = excluded.ordem;

-- Mapeamento do produto Clínica. Alguns recursos são compartilhados com Conciliação,
-- mas continuam habilitados pela assinatura do produto Clínica quando adquirido isoladamente.
insert into public.saas_produto_features (product_key, feature_key, shared, default_enabled, ordem)
select 'clinica', f.feature_key,
  f.feature_key in ('convenios','unidades','notificacoes','anexos','tiss_webservice','configuracoes_integracao','configuracoes_sistema'),
  true,
  f.ordem
from public.saas_features f
where f.feature_key in (
  'clinica','clinica_dashboard','clinica_pacientes','clinica_profissionais','clinica_agenda',
  'clinica_atendimentos','clinica_autorizacoes','clinica_prontuario','clinica_faturamento_tiss',
  'clinica_lotes_tiss','convenios','unidades','notificacoes','anexos','tiss_webservice',
  'configuracoes_integracao','configuracoes_sistema','multi_unidade','usuarios','guias_mes'
)
on conflict (product_key, feature_key) do update set
  shared = excluded.shared,
  default_enabled = excluded.default_enabled,
  ordem = excluded.ordem;

-- Integridade comercial: um plano só pode habilitar features mapeadas ao seu produto.
create or replace function private.guard_plan_entitlement_product()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product_key text;
begin
  select p.produto_key
    into v_product_key
  from public.planos_config p
  where p.id = new.plan_id;

  if v_product_key is null then
    raise exception 'Plano sem produto associado.' using errcode = '23514';
  end if;

  if not exists (
    select 1
    from public.saas_produto_features pf
    where pf.product_key = v_product_key
      and pf.feature_key = new.feature_key
  ) then
    raise exception 'A funcionalidade % não pertence ao produto %.', new.feature_key, v_product_key
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function private.guard_plan_entitlement_product() from public, anon, authenticated;

drop trigger if exists trg_guard_plan_entitlement_product on public.plano_entitlements;
create trigger trg_guard_plan_entitlement_product
before insert or update of plan_id, feature_key
on public.plano_entitlements
for each row execute function private.guard_plan_entitlement_product();

create or replace function private.guard_plan_product_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.produto_key is not distinct from old.produto_key then
    return new;
  end if;

  if exists (
    select 1
    from public.plano_entitlements pe
    where pe.plan_id = new.id
      and not exists (
        select 1
        from public.saas_produto_features pf
        where pf.product_key = new.produto_key
          and pf.feature_key = pe.feature_key
      )
  ) then
    raise exception 'O plano possui funcionalidades incompatíveis com o produto de destino.'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function private.guard_plan_product_change() from public, anon, authenticated;

drop trigger if exists trg_guard_plan_product_change on public.planos_config;
create trigger trg_guard_plan_product_change
before update of produto_key
on public.planos_config
for each row execute function private.guard_plan_product_change();

-- Todo tenant legado já utiliza o produto Conciliação.
insert into public.tenant_produtos (tenant_id, product_key, status, source, config)
select t.id, 'conciliacao', 'ativo', 'legacy', '{"migrado_do_produto_original":true}'::jsonb
from public.tenants t
on conflict (tenant_id, product_key) do nothing;

-- O tenant interno da MedSync recebe Clínica somente para desenvolvimento/preview.
insert into public.tenant_produtos (tenant_id, product_key, status, source, config)
select t.id, 'clinica', 'ativo', 'internal_preview', '{"preview":true}'::jsonb
from public.tenants t
where lower(trim(t.nome)) = lower('MedSync Tecnologia em Saúde Ltda')
on conflict (tenant_id, product_key) do nothing;

-- RLS do catálogo comercial.
alter table public.saas_produtos enable row level security;
alter table public.saas_produto_features enable row level security;
alter table public.tenant_produtos enable row level security;

drop policy if exists saas_produtos_select_catalogo on public.saas_produtos;
create policy saas_produtos_select_catalogo
on public.saas_produtos for select
to anon, authenticated
using (
  (ativo = true and (public_visible = true or auth.uid() is not null))
  or (auth.uid() is not null and (select private.is_platform_admin()))
);

drop policy if exists saas_produtos_insert_platform on public.saas_produtos;
create policy saas_produtos_insert_platform
on public.saas_produtos for insert
to authenticated
with check ((select private.is_platform_admin()));

drop policy if exists saas_produtos_update_platform on public.saas_produtos;
create policy saas_produtos_update_platform
on public.saas_produtos for update
to authenticated
using ((select private.is_platform_admin()))
with check ((select private.is_platform_admin()));

drop policy if exists saas_produtos_delete_platform on public.saas_produtos;
create policy saas_produtos_delete_platform
on public.saas_produtos for delete
to authenticated
using ((select private.is_platform_admin()));

drop policy if exists saas_produto_features_select_catalogo on public.saas_produto_features;
create policy saas_produto_features_select_catalogo
on public.saas_produto_features for select
to authenticated
using (true);

drop policy if exists saas_produto_features_insert_platform on public.saas_produto_features;
create policy saas_produto_features_insert_platform
on public.saas_produto_features for insert
to authenticated
with check ((select private.is_platform_admin()));

drop policy if exists saas_produto_features_update_platform on public.saas_produto_features;
create policy saas_produto_features_update_platform
on public.saas_produto_features for update
to authenticated
using ((select private.is_platform_admin()))
with check ((select private.is_platform_admin()));

drop policy if exists saas_produto_features_delete_platform on public.saas_produto_features;
create policy saas_produto_features_delete_platform
on public.saas_produto_features for delete
to authenticated
using ((select private.is_platform_admin()));

drop policy if exists tenant_produtos_select_tenant on public.tenant_produtos;
create policy tenant_produtos_select_tenant
on public.tenant_produtos for select
to authenticated
using (
  (select private.is_platform_admin())
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and coalesce(p.status, 'ativo') = 'ativo'
      and p.tenant_id = tenant_produtos.tenant_id
  )
);

drop policy if exists tenant_produtos_insert_platform on public.tenant_produtos;
create policy tenant_produtos_insert_platform
on public.tenant_produtos for insert
to authenticated
with check ((select private.is_platform_admin()));

drop policy if exists tenant_produtos_update_platform on public.tenant_produtos;
create policy tenant_produtos_update_platform
on public.tenant_produtos for update
to authenticated
using ((select private.is_platform_admin()))
with check ((select private.is_platform_admin()));

drop policy if exists tenant_produtos_delete_platform on public.tenant_produtos;
create policy tenant_produtos_delete_platform
on public.tenant_produtos for delete
to authenticated
using ((select private.is_platform_admin()));

revoke insert, update, delete, truncate, references, trigger
  on public.saas_produtos, public.saas_produto_features, public.tenant_produtos
  from anon;
revoke truncate, references, trigger
  on public.saas_produtos, public.saas_produto_features, public.tenant_produtos
  from authenticated;
grant select on public.saas_produtos to anon, authenticated;
grant select, insert, update, delete on public.saas_produtos, public.saas_produto_features, public.tenant_produtos to authenticated;

-- Provisionamento inicial no cadastro público. A escolha vem do metadata
-- do próprio signup e só aceita produtos públicos/ativos do catálogo.
create or replace function private.provision_signup_products()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_metadata jsonb := '{}'::jsonb;
  v_products jsonb := '[]'::jsonb;
  v_product_key text;
  v_plan_id uuid;
begin
  if new.tenant_id is null then
    return new;
  end if;

  -- Somente o primeiro provisionamento do tenant pode nascer do signup.
  -- Usuários adicionais/invitados nunca podem ampliar o catálogo contratado.
  if exists (
    select 1
    from public.tenant_produtos tp
    where tp.tenant_id = new.tenant_id
  ) then
    return new;
  end if;

  select coalesce(u.raw_user_meta_data, '{}'::jsonb)
    into v_metadata
  from auth.users u
  where u.id = new.id;

  v_products := v_metadata->'produtos_interesse';
  if jsonb_typeof(v_products) <> 'array' or jsonb_array_length(v_products) = 0 then
    v_products := '["conciliacao"]'::jsonb;
  end if;

  for v_product_key in
    select distinct value
    from jsonb_array_elements_text(v_products)
  loop
    if not exists (
      select 1
      from public.saas_produtos sp
      where sp.product_key = v_product_key
        and sp.ativo = true
        and sp.public_visible = true
    ) then
      continue;
    end if;

    select p.id
      into v_plan_id
    from public.planos_config p
    where p.produto_key = v_product_key
      and p.slug = 'trial'
      and p.ativo = true
    order by p.ordem, p.created_at
    limit 1;

    insert into public.tenant_produtos (
      tenant_id, product_key, status, source, plan_id, starts_at, config
    ) values (
      new.tenant_id,
      v_product_key,
      'trial',
      'signup',
      v_plan_id,
      now(),
      jsonb_build_object('signup_user_id', new.id)
    )
    on conflict (tenant_id, product_key) do nothing;

    v_plan_id := null;
  end loop;

  if not exists (
    select 1
    from public.tenant_produtos tp
    where tp.tenant_id = new.tenant_id
      and tp.status in ('ativo','trial')
  ) then
    insert into public.tenant_produtos (
      tenant_id, product_key, status, source, starts_at, config
    ) values (
      new.tenant_id,
      'conciliacao',
      'trial',
      'signup',
      now(),
      jsonb_build_object('signup_user_id', new.id, 'fallback', true)
    )
    on conflict (tenant_id, product_key) do nothing;
  end if;

  return new;
end;
$$;

revoke all on function private.provision_signup_products() from public, anon, authenticated;

drop trigger if exists trg_provision_signup_products on public.profiles;
create trigger trg_provision_signup_products
after insert or update of tenant_id
on public.profiles
for each row
when (new.tenant_id is not null)
execute function private.provision_signup_products();

-- Views de domínio. Mantêm uma única fonte de verdade e permitem migração gradual.
create or replace view medsync_core.tenants
with (security_invoker = true)
as select * from public.tenants;

create or replace view medsync_core.unidades
with (security_invoker = true)
as select * from public.unidades;

create or replace view medsync_core.convenios
with (security_invoker = true)
as select * from public.convenios;

create or replace view medsync_clinica.pacientes
with (security_invoker = true)
as select * from public.clinica_pacientes;

create or replace view medsync_clinica.beneficiarios
with (security_invoker = true)
as select * from public.clinica_beneficiarios;

create or replace view medsync_clinica.profissionais
with (security_invoker = true)
as select * from public.clinica_profissionais;

create or replace view medsync_clinica.agenda
with (security_invoker = true)
as select * from public.clinica_agenda;

create or replace view medsync_clinica.atendimentos
with (security_invoker = true)
as select * from public.clinica_atendimentos;

create or replace view medsync_clinica.autorizacoes_tiss
with (security_invoker = true)
as select * from public.clinica_autorizacoes_tiss;

create or replace view medsync_clinica.guias_tiss
with (security_invoker = true)
as select * from public.clinica_guias_tiss;

create or replace view medsync_clinica.guia_itens
with (security_invoker = true)
as select * from public.clinica_guia_itens;

create or replace view medsync_clinica.lotes_tiss
with (security_invoker = true)
as select * from public.clinica_lotes_tiss;

create or replace view medsync_clinica.prontuario_evolucoes
with (security_invoker = true)
as select * from public.clinica_prontuario_evolucoes;

create or replace view medsync_conciliacao.conciliacoes
with (security_invoker = true)
as select * from public.conciliacoes;

create or replace view medsync_conciliacao.guias_tiss
with (security_invoker = true)
as select * from public.guias_tiss;

grant select on all tables in schema medsync_core, medsync_clinica, medsync_conciliacao to authenticated;
