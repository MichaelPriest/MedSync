create or replace function public.platform_admin_candidates()
returns table (
  user_id uuid,
  nome_completo text,
  email text,
  tenant_id uuid,
  tenant_nome text,
  role text,
  status text,
  is_platform_admin boolean
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'Acesso restrito a administradores da plataforma.' using errcode = '42501';
  end if;

  return query
  select p.id,
         p.nome_completo::text,
         p.email::text,
         p.tenant_id,
         t.nome::text,
         p.role::text,
         p.status::text,
         coalesce(pa.active, false)
  from public.profiles p
  join public.tenants t on t.id = p.tenant_id
  left join private.platform_admins pa on pa.user_id = p.id
  where coalesce(p.status, 'ativo') = 'ativo'
  order by t.nome, p.nome_completo;
end;
$$;

revoke all on function public.platform_admin_candidates() from public, anon;
grant execute on function public.platform_admin_candidates() to authenticated;

create or replace function public.platform_usage_summary()
returns table (
  tenant_id uuid,
  tenant_nome text,
  tenant_status text,
  plan_id uuid,
  plan_slug text,
  plan_nome text,
  billing_enforcement_enabled boolean,
  subscription_status text,
  usuarios_count bigint,
  unidades_count bigint,
  guias_mes_count bigint,
  limite_usuarios numeric,
  limite_unidades numeric,
  limite_guias_mes numeric
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'Acesso restrito a administradores da plataforma.' using errcode = '42501';
  end if;

  return query
  with active_sub as (
    select distinct on (a.tenant_id)
      a.tenant_id, a.plan_id, a.plano, a.status
    from public.assinaturas a
    where a.status in ('ativa','trial','vencendo','active','trialing','past_due')
    order by a.tenant_id, coalesce(a.updated_at, a.created_at::timestamptz) desc
  ), resolved_plan as (
    select t.id as tenant_id,
           case when t.billing_enforcement_enabled then a.plan_id else pc_legacy.id end as plan_id,
           case when t.billing_enforcement_enabled then coalesce(pc_sub.slug, a.plano, t.plano, 'trial') else coalesce(pc_legacy.slug, t.plano, 'trial') end as plan_slug,
           case when t.billing_enforcement_enabled then coalesce(pc_sub.nome, a.plano, t.plano, 'Trial') else coalesce(pc_legacy.nome, t.plano, 'Trial') end as plan_nome,
           a.status as subscription_status
    from public.tenants t
    left join active_sub a on a.tenant_id = t.id
    left join public.planos_config pc_sub on pc_sub.id = a.plan_id
    left join public.planos_config pc_legacy on pc_legacy.slug = lower(coalesce(t.plano, 'trial'))
  ), ent as (
    select pe.plan_id,
      max(case when pe.feature_key='usuarios' then pe.limit_value end) as limite_usuarios,
      max(case when pe.feature_key='unidades' then pe.limit_value end) as limite_unidades,
      max(case when pe.feature_key='guias_mes' then pe.limit_value end) as limite_guias_mes
    from public.plano_entitlements pe
    group by pe.plan_id
  ), users_count as (
    select p.tenant_id, count(*)::bigint as total
    from public.profiles p
    where coalesce(p.status,'ativo')='ativo'
    group by p.tenant_id
  ), units_count as (
    select u.tenant_id, count(*)::bigint as total
    from public.unidades u
    where coalesce(u.status,'ativo')='ativo'
    group by u.tenant_id
  ), guides_count as (
    select g.tenant_id, count(*)::bigint as total
    from public.guias_tiss g
    where g.created_at >= date_trunc('month', now())
    group by g.tenant_id
  )
  select t.id,
         t.nome::text,
         t.status::text,
         rp.plan_id,
         rp.plan_slug::text,
         rp.plan_nome::text,
         coalesce(t.billing_enforcement_enabled, false),
         rp.subscription_status::text,
         coalesce(uc.total,0),
         coalesce(un.total,0),
         coalesce(gc.total,0),
         e.limite_usuarios,
         e.limite_unidades,
         e.limite_guias_mes
  from public.tenants t
  left join resolved_plan rp on rp.tenant_id=t.id
  left join ent e on e.plan_id=rp.plan_id
  left join users_count uc on uc.tenant_id=t.id
  left join units_count un on un.tenant_id=t.id
  left join guides_count gc on gc.tenant_id=t.id
  order by t.nome;
end;
$$;

revoke all on function public.platform_usage_summary() from public, anon;
grant execute on function public.platform_usage_summary() to authenticated;
