-- Hardening SaaS: separa administrador do tenant de administrador global da plataforma.
-- Também remove grants legados excessivos e substitui policies baseadas em auth.role().

create schema if not exists private;

create table if not exists private.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  notes text
);

alter table private.platform_admins enable row level security;
revoke all on table private.platform_admins from public, anon, authenticated;
grant usage on schema private to authenticated;

create or replace function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
     and exists (
       select 1
       from private.platform_admins pa
       where pa.user_id = (select auth.uid())
         and pa.active = true
     );
$$;

revoke all on function private.is_platform_admin() from public;
revoke all on function private.is_platform_admin() from anon;
grant execute on function private.is_platform_admin() to authenticated;

-- Bootstrap seguro: promove somente admin ativo do tenant interno MedSync.
-- Não usa UUID hardcoded para manter a migration portável.
insert into private.platform_admins(user_id, created_by, notes)
select p.id, p.id, 'Bootstrap do tenant interno MedSync'
from public.profiles p
join public.tenants t on t.id = p.tenant_id
where p.role = 'admin_grupo'
  and coalesce(p.status, 'ativo') = 'ativo'
  and coalesce(t.status, 'ativo') = 'ativo'
  and lower(trim(t.nome)) = lower('MedSync Tecnologia em Saúde Ltda')
on conflict (user_id) do update set
  active = true,
  notes = excluded.notes;

-- View mínima para o frontend consultar somente o próprio privilégio.
drop view if exists public.current_platform_access;
create view public.current_platform_access
with (security_invoker = true)
as
select (select private.is_platform_admin()) as is_platform_admin;

revoke all on table public.current_platform_access from public, anon;
grant select on table public.current_platform_access to authenticated;

-- Impede que administradores de tenant alterem plano, status ou campos de billing
-- mesmo possuindo UPDATE para manter configurações básicas do próprio tenant.
create or replace function private.guard_tenant_sensitive_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.is_platform_admin() then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.plano is distinct from old.plano
     or new.status is distinct from old.status
     or new.data_criacao is distinct from old.data_criacao
     or new.data_expiracao_trial is distinct from old.data_expiracao_trial
     or new.created_at is distinct from old.created_at
     or new.is_active is distinct from old.is_active
     or new.billing_provider is distinct from old.billing_provider
     or new.billing_customer_id is distinct from old.billing_customer_id
     or new.billing_metadata is distinct from old.billing_metadata
     or new.billing_enforcement_enabled is distinct from old.billing_enforcement_enabled
     or new.billing_grace_until is distinct from old.billing_grace_until then
    raise exception 'Somente administradores da plataforma podem alterar plano, status ou billing do tenant.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function private.guard_tenant_sensitive_update() from public, anon, authenticated;

drop trigger if exists trg_guard_tenant_sensitive_update on public.tenants;
create trigger trg_guard_tenant_sensitive_update
before update on public.tenants
for each row execute function private.guard_tenant_sensitive_update();

-- TENANTS --------------------------------------------------------------------
drop policy if exists tenants_select on public.tenants;
drop policy if exists tenants_select_policy on public.tenants;
drop policy if exists tenants_select_scoped on public.tenants;
drop policy if exists tenants_insert_platform on public.tenants;
drop policy if exists tenants_update_scoped on public.tenants;
drop policy if exists tenants_delete_platform on public.tenants;

create policy tenants_select_scoped
on public.tenants for select
to authenticated
using (
  id = public.get_current_tenant_id()
  or (select private.is_platform_admin())
);

create policy tenants_insert_platform
on public.tenants for insert
to authenticated
with check ((select private.is_platform_admin()));

create policy tenants_update_scoped
on public.tenants for update
to authenticated
using (
  id = public.get_current_tenant_id()
  or (select private.is_platform_admin())
)
with check (
  id = public.get_current_tenant_id()
  or (select private.is_platform_admin())
);

create policy tenants_delete_platform
on public.tenants for delete
to authenticated
using ((select private.is_platform_admin()));

revoke all on table public.tenants from anon;
revoke truncate, references, trigger on table public.tenants from authenticated;
grant select, insert, update, delete on table public.tenants to authenticated;

-- ASSINATURAS ----------------------------------------------------------------
drop policy if exists assinaturas_select_policy on public.assinaturas;
drop policy if exists tenant_select_assinaturas on public.assinaturas;
drop policy if exists tenant_insert_assinaturas on public.assinaturas;
drop policy if exists tenant_update_assinaturas on public.assinaturas;
drop policy if exists tenant_delete_assinaturas on public.assinaturas;
drop policy if exists assinaturas_select_scoped on public.assinaturas;
drop policy if exists assinaturas_insert_platform on public.assinaturas;
drop policy if exists assinaturas_update_platform on public.assinaturas;
drop policy if exists assinaturas_delete_platform on public.assinaturas;

create policy assinaturas_select_scoped
on public.assinaturas for select
to authenticated
using (
  tenant_id = public.get_current_tenant_id()
  or (select private.is_platform_admin())
);

create policy assinaturas_insert_platform
on public.assinaturas for insert
to authenticated
with check ((select private.is_platform_admin()));

create policy assinaturas_update_platform
on public.assinaturas for update
to authenticated
using ((select private.is_platform_admin()))
with check ((select private.is_platform_admin()));

create policy assinaturas_delete_platform
on public.assinaturas for delete
to authenticated
using ((select private.is_platform_admin()));

revoke all on table public.assinaturas from anon;
revoke truncate, references, trigger on table public.assinaturas from authenticated;
grant select, insert, update, delete on table public.assinaturas to authenticated;

-- FATURAS --------------------------------------------------------------------
drop policy if exists tenant_select_faturas on public.faturas;
drop policy if exists tenant_insert_faturas on public.faturas;
drop policy if exists tenant_update_faturas on public.faturas;
drop policy if exists tenant_delete_faturas on public.faturas;
drop policy if exists faturas_select_scoped on public.faturas;
drop policy if exists faturas_insert_platform on public.faturas;
drop policy if exists faturas_update_platform on public.faturas;
drop policy if exists faturas_delete_platform on public.faturas;

create policy faturas_select_scoped
on public.faturas for select
to authenticated
using (
  tenant_id = public.get_current_tenant_id()
  or (select private.is_platform_admin())
);

create policy faturas_insert_platform
on public.faturas for insert
to authenticated
with check ((select private.is_platform_admin()));

create policy faturas_update_platform
on public.faturas for update
to authenticated
using ((select private.is_platform_admin()))
with check ((select private.is_platform_admin()));

create policy faturas_delete_platform
on public.faturas for delete
to authenticated
using ((select private.is_platform_admin()));

revoke all on table public.faturas from anon;
revoke truncate, references, trigger on table public.faturas from authenticated;
grant select, insert, update, delete on table public.faturas to authenticated;

-- PAGAMENTOS -----------------------------------------------------------------
drop policy if exists tenant_select_pagamentos on public.pagamentos;
drop policy if exists tenant_insert_pagamentos on public.pagamentos;
drop policy if exists tenant_update_pagamentos on public.pagamentos;
drop policy if exists tenant_delete_pagamentos on public.pagamentos;
drop policy if exists pagamentos_select_scoped on public.pagamentos;
drop policy if exists pagamentos_insert_platform on public.pagamentos;
drop policy if exists pagamentos_update_platform on public.pagamentos;
drop policy if exists pagamentos_delete_platform on public.pagamentos;

create policy pagamentos_select_scoped
on public.pagamentos for select
to authenticated
using (
  tenant_id = public.get_current_tenant_id()
  or (select private.is_platform_admin())
);

create policy pagamentos_insert_platform
on public.pagamentos for insert
to authenticated
with check ((select private.is_platform_admin()));

create policy pagamentos_update_platform
on public.pagamentos for update
to authenticated
using ((select private.is_platform_admin()))
with check ((select private.is_platform_admin()));

create policy pagamentos_delete_platform
on public.pagamentos for delete
to authenticated
using ((select private.is_platform_admin()));

revoke all on table public.pagamentos from anon;
revoke truncate, references, trigger on table public.pagamentos from authenticated;
grant select, insert, update, delete on table public.pagamentos to authenticated;

-- CATÁLOGO SaaS ---------------------------------------------------------------
-- Leitura segue as policies existentes. Escrita é exclusiva de platform admin.
drop policy if exists planos_config_insert_platform on public.planos_config;
drop policy if exists planos_config_update_platform on public.planos_config;
drop policy if exists planos_config_delete_platform on public.planos_config;

create policy planos_config_insert_platform
on public.planos_config for insert
to authenticated
with check ((select private.is_platform_admin()));

create policy planos_config_update_platform
on public.planos_config for update
to authenticated
using ((select private.is_platform_admin()))
with check ((select private.is_platform_admin()));

create policy planos_config_delete_platform
on public.planos_config for delete
to authenticated
using ((select private.is_platform_admin()));

revoke insert, update, delete, truncate, references, trigger on table public.planos_config from anon;
revoke truncate, references, trigger on table public.planos_config from authenticated;
grant select, insert, update, delete on table public.planos_config to authenticated;
grant select on table public.planos_config to anon;

drop policy if exists saas_features_select_platform on public.saas_features;
drop policy if exists saas_features_insert_platform on public.saas_features;
drop policy if exists saas_features_update_platform on public.saas_features;
drop policy if exists saas_features_delete_platform on public.saas_features;

create policy saas_features_select_platform
on public.saas_features for select
to authenticated
using ((select private.is_platform_admin()));

create policy saas_features_insert_platform
on public.saas_features for insert
to authenticated
with check ((select private.is_platform_admin()));

create policy saas_features_update_platform
on public.saas_features for update
to authenticated
using ((select private.is_platform_admin()))
with check ((select private.is_platform_admin()));

create policy saas_features_delete_platform
on public.saas_features for delete
to authenticated
using ((select private.is_platform_admin()));

revoke insert, update, delete, truncate, references, trigger on table public.saas_features from anon;
revoke truncate, references, trigger on table public.saas_features from authenticated;
grant select, insert, update, delete on table public.saas_features to authenticated;
grant select on table public.saas_features to anon;

drop policy if exists plano_entitlements_insert_platform on public.plano_entitlements;
drop policy if exists plano_entitlements_update_platform on public.plano_entitlements;
drop policy if exists plano_entitlements_delete_platform on public.plano_entitlements;

create policy plano_entitlements_insert_platform
on public.plano_entitlements for insert
to authenticated
with check ((select private.is_platform_admin()));

create policy plano_entitlements_update_platform
on public.plano_entitlements for update
to authenticated
using ((select private.is_platform_admin()))
with check ((select private.is_platform_admin()));

create policy plano_entitlements_delete_platform
on public.plano_entitlements for delete
to authenticated
using ((select private.is_platform_admin()));

revoke insert, update, delete, truncate, references, trigger on table public.plano_entitlements from anon;
revoke truncate, references, trigger on table public.plano_entitlements from authenticated;
grant select, insert, update, delete on table public.plano_entitlements to authenticated;
grant select on table public.plano_entitlements to anon;
