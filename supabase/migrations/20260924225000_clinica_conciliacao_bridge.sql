-- Ponte entre os produtos MedSync Clínica e MedSync Conciliação.
-- Mantém os domínios comercialmente independentes e integra as guias quando
-- ambos os fluxos existem para o mesmo tenant.

create schema if not exists medsync_core;
revoke all on schema medsync_core from public, anon;

create table if not exists medsync_core.clinica_conciliacao_bridge (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  clinica_guia_id uuid not null references public.clinica_guias_tiss(id) on delete cascade,
  conciliacao_guia_id uuid not null references public.guias_tiss(id) on delete cascade,
  conciliacao_id uuid references public.conciliacoes(id) on delete set null,
  vinculo_por text not null default 'numero_guia_prestador'
    check (vinculo_por in ('lote_clinica','numero_guia_prestador','manual','protocolo')),
  status text not null default 'vinculado'
    check (status in ('vinculado','conciliado','desvinculado')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clinica_conciliacao_bridge_clinica_unique unique (clinica_guia_id),
  constraint clinica_conciliacao_bridge_conciliacao_unique unique (conciliacao_guia_id)
);

create index if not exists clinica_conciliacao_bridge_tenant_idx
  on medsync_core.clinica_conciliacao_bridge (tenant_id, conciliacao_id, created_at desc);

alter table medsync_core.clinica_conciliacao_bridge enable row level security;

drop policy if exists clinica_conciliacao_bridge_select_tenant
  on medsync_core.clinica_conciliacao_bridge;
create policy clinica_conciliacao_bridge_select_tenant
on medsync_core.clinica_conciliacao_bridge
for select to authenticated
using (
  exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and coalesce(p.status, 'ativo') = 'ativo'
      and p.tenant_id = clinica_conciliacao_bridge.tenant_id
  )
  or (select private.is_platform_admin())
);

revoke all on table medsync_core.clinica_conciliacao_bridge from public, anon;
revoke insert, update, delete, truncate, references, trigger
  on medsync_core.clinica_conciliacao_bridge from authenticated;
grant select on medsync_core.clinica_conciliacao_bridge to authenticated;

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
    tenant_id,
    clinica_guia_id,
    conciliacao_guia_id,
    conciliacao_id,
    vinculo_por,
    status,
    metadata
  ) values (
    new.tenant_id,
    v_clinica_guia_id,
    new.id,
    new.conciliacao_id,
    'numero_guia_prestador',
    'vinculado',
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

drop trigger if exists trg_link_conciliacao_guia_to_clinica on public.guias_tiss;
create trigger trg_link_conciliacao_guia_to_clinica
after insert or update of tenant_id, convenio_id, unidade_id, numero_guia_prestador, numero_guia_operadora, conciliacao_id
on public.guias_tiss
for each row execute function private.link_conciliacao_guia_to_clinica();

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
    tenant_id,
    clinica_guia_id,
    conciliacao_guia_id,
    conciliacao_id,
    vinculo_por,
    status,
    metadata
  ) values (
    new.tenant_id,
    new.id,
    v_conciliacao_guia_id,
    v_conciliacao_id,
    'numero_guia_prestador',
    'vinculado',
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

drop trigger if exists trg_link_clinica_guia_to_conciliacao on public.clinica_guias_tiss;
create trigger trg_link_clinica_guia_to_conciliacao
after insert or update of tenant_id, convenio_id, unidade_id, numero_guia_prestador
on public.clinica_guias_tiss
for each row execute function private.link_clinica_guia_to_conciliacao();

create or replace view medsync_core.fluxo_tiss_integrado
with (security_invoker = true)
as
select
  cg.tenant_id,
  cg.id as clinica_guia_id,
  cg.atendimento_id,
  cg.convenio_id,
  cg.unidade_id,
  cg.numero_guia_prestador,
  cg.numero_guia_operadora,
  cg.numero_lote as clinica_numero_lote,
  cg.status as clinica_status,
  cg.valor_total as clinica_valor_total,
  b.conciliacao_guia_id,
  b.conciliacao_id,
  g.status_conciliacao,
  g.valor_informado_guia as conciliacao_valor_informado,
  g.valor_pago_guia as conciliacao_valor_pago,
  g.valor_glosa_guia as conciliacao_valor_glosa,
  c.numero_lote as conciliacao_numero_lote,
  c.protocolo as conciliacao_protocolo,
  c.status as conciliacao_status,
  b.vinculo_por,
  b.updated_at as vinculado_em
from public.clinica_guias_tiss cg
left join medsync_core.clinica_conciliacao_bridge b
  on b.clinica_guia_id = cg.id
left join public.guias_tiss g
  on g.id = b.conciliacao_guia_id
left join public.conciliacoes c
  on c.id = b.conciliacao_id;

grant select on medsync_core.fluxo_tiss_integrado to authenticated;

comment on table medsync_core.clinica_conciliacao_bridge is
  'Ponte entre a guia originada no produto Clínica e a guia materializada no produto Conciliação. O vínculo automático só ocorre quando existe uma correspondência única.';
