-- Hardening final da arquitetura multi-produto.
-- Esta migration replica de forma idempotente as travas essenciais para ambientes
-- que possam ter aplicado uma versão anterior das migrations desta branch.

-- A fonte signup deve ser aceita mesmo se tenant_produtos já tiver sido criado.
alter table public.tenant_produtos
  drop constraint if exists tenant_produtos_source_check;

alter table public.tenant_produtos
  add constraint tenant_produtos_source_check
  check (source in ('legacy','manual','billing','internal_preview','migration','signup'));

-- Slug é único por produto, não globalmente.
drop index if exists public.planos_config_slug_uidx;
create unique index if not exists planos_config_produto_slug_uidx
  on public.planos_config (produto_key, slug);

-- Primeiro signup do tenant: provisiona apenas produtos públicos selecionados.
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

-- Plano só recebe feature pertencente ao próprio produto.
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

-- Recria o vínculo Clínica/Conciliação com proteção contra duplicidade ambígua.
create or replace function private.link_conciliacao_guia_to_clinica()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
  v_clinica_guia_id uuid;
begin
  if new.tenant_id is null
     or new.convenio_id is null
     or coalesce(btrim(new.numero_guia_prestador), '') = '' then
    return new;
  end if;

  select array_agg(cg.id order by cg.created_at desc)
    into v_ids
  from public.clinica_guias_tiss cg
  where cg.tenant_id = new.tenant_id
    and cg.convenio_id = new.convenio_id
    and cg.unidade_id is not distinct from new.unidade_id
    and btrim(coalesce(cg.numero_guia_prestador, '')) = btrim(new.numero_guia_prestador);

  if coalesce(array_length(v_ids, 1), 0) <> 1 then
    return new;
  end if;

  v_clinica_guia_id := v_ids[1];

  if exists (
    select 1
    from medsync_core.clinica_conciliacao_bridge b
    where b.conciliacao_guia_id = new.id
      and b.clinica_guia_id <> v_clinica_guia_id
      and b.status <> 'desvinculado'
  ) then
    return new;
  end if;

  update public.clinica_guias_tiss cg
     set guia_conciliacao_id = new.id,
         updated_at = now()
   where cg.id = v_clinica_guia_id
     and (cg.guia_conciliacao_id is null or cg.guia_conciliacao_id = new.id);

  if not found then
    return new;
  end if;

  insert into medsync_core.clinica_conciliacao_bridge (
    tenant_id, clinica_guia_id, conciliacao_guia_id, conciliacao_id,
    vinculo_por, status, metadata
  ) values (
    new.tenant_id, v_clinica_guia_id, new.id, new.conciliacao_id,
    'numero_guia_prestador', 'vinculado',
    jsonb_build_object(
      'numero_guia_prestador', new.numero_guia_prestador,
      'numero_guia_operadora', new.numero_guia_operadora
    )
  )
  on conflict (clinica_guia_id) do update
  set conciliacao_guia_id = excluded.conciliacao_guia_id,
      conciliacao_id = excluded.conciliacao_id,
      status = 'vinculado',
      metadata = excluded.metadata,
      updated_at = now();

  return new;
end;
$$;

revoke all on function private.link_conciliacao_guia_to_clinica() from public, anon, authenticated;

create or replace function private.link_clinica_guia_to_conciliacao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
  v_conciliacao_guia_id uuid;
  v_conciliacao_id uuid;
begin
  if new.guia_conciliacao_id is not null
     or new.tenant_id is null
     or new.convenio_id is null
     or coalesce(btrim(new.numero_guia_prestador), '') = '' then
    return new;
  end if;

  select array_agg(g.id order by g.created_at desc)
    into v_ids
  from public.guias_tiss g
  where g.tenant_id = new.tenant_id
    and g.convenio_id = new.convenio_id
    and g.unidade_id is not distinct from new.unidade_id
    and btrim(coalesce(g.numero_guia_prestador, '')) = btrim(new.numero_guia_prestador);

  if coalesce(array_length(v_ids, 1), 0) <> 1 then
    return new;
  end if;

  v_conciliacao_guia_id := v_ids[1];

  select g.conciliacao_id
    into v_conciliacao_id
  from public.guias_tiss g
  where g.id = v_conciliacao_guia_id;

  if exists (
    select 1
    from medsync_core.clinica_conciliacao_bridge b
    where b.conciliacao_guia_id = v_conciliacao_guia_id
      and b.clinica_guia_id <> new.id
      and b.status <> 'desvinculado'
  ) or exists (
    select 1
    from medsync_core.clinica_conciliacao_bridge b
    where b.clinica_guia_id = new.id
      and b.conciliacao_guia_id <> v_conciliacao_guia_id
      and b.status <> 'desvinculado'
  ) then
    return new;
  end if;

  update public.clinica_guias_tiss
     set guia_conciliacao_id = v_conciliacao_guia_id,
         updated_at = now()
   where id = new.id
     and guia_conciliacao_id is null;

  insert into medsync_core.clinica_conciliacao_bridge (
    tenant_id, clinica_guia_id, conciliacao_guia_id, conciliacao_id,
    vinculo_por, status, metadata
  ) values (
    new.tenant_id, new.id, v_conciliacao_guia_id, v_conciliacao_id,
    'numero_guia_prestador', 'vinculado',
    jsonb_build_object(
      'numero_guia_prestador', new.numero_guia_prestador,
      'numero_guia_operadora', new.numero_guia_operadora
    )
  )
  on conflict (clinica_guia_id) do update
  set conciliacao_guia_id = excluded.conciliacao_guia_id,
      conciliacao_id = excluded.conciliacao_id,
      status = 'vinculado',
      metadata = excluded.metadata,
      updated_at = now();

  return new;
end;
$$;

revoke all on function private.link_clinica_guia_to_conciliacao() from public, anon, authenticated;
