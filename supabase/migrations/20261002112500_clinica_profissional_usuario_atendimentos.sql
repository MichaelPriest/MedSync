-- Vincula o profissional clínico ao usuário autenticado e restringe a tela de
-- atendimentos ao próprio especialista quando esse vínculo existir.
alter table public.clinica_profissionais
  add column if not exists auth_user_id uuid references auth.users(id) on delete set null;

create unique index if not exists clinica_profissionais_tenant_auth_user_uidx
  on public.clinica_profissionais (tenant_id, auth_user_id)
  where auth_user_id is not null;

-- Backfill seguro somente quando houver correspondência exata de e-mail dentro do tenant.
update public.clinica_profissionais cp
   set auth_user_id = p.id,
       updated_at = now()
  from public.profiles p
 where cp.auth_user_id is null
   and cp.tenant_id = p.tenant_id
   and nullif(btrim(cp.email), '') is not null
   and nullif(btrim(p.email), '') is not null
   and lower(btrim(cp.email)) = lower(btrim(p.email))
   and coalesce(p.status, 'ativo') = 'ativo'
   and not exists (
     select 1
       from public.clinica_profissionais other
      where other.tenant_id = cp.tenant_id
        and other.auth_user_id = p.id
        and other.id <> cp.id
   );

create or replace function private.clinica_profissional_usuario(p_tenant_id uuid)
returns uuid
language sql
stable
security definer
set search_path = pg_catalog, public, private
as $fn$
  select cp.id
    from public.profiles p
    join public.clinica_profissionais cp
      on cp.tenant_id = p.tenant_id
     and cp.auth_user_id = p.id
     and cp.ativo = true
   where p.id = (select auth.uid())
     and p.tenant_id = p_tenant_id
     and coalesce(p.status, 'ativo') = 'ativo'
   order by cp.updated_at desc nulls last, cp.created_at desc
   limit 1
$fn$;

revoke all on function private.clinica_profissional_usuario(uuid) from public, anon;
grant execute on function private.clinica_profissional_usuario(uuid) to authenticated;

create or replace function private.clinica_usuario_pode_acessar_atendimento(
  p_tenant_id uuid,
  p_profissional_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, private
as $fn$
  select coalesce((
    select
      p.role = 'admin_grupo'
      or coalesce(p.is_tenant_admin, false)
      or not exists (
        select 1
          from public.clinica_profissionais linked
         where linked.tenant_id = p_tenant_id
           and linked.auth_user_id = p.id
           and linked.ativo = true
      )
      or exists (
        select 1
          from public.clinica_profissionais linked
         where linked.tenant_id = p_tenant_id
           and linked.auth_user_id = p.id
           and linked.ativo = true
           and linked.id = p_profissional_id
      )
    from public.profiles p
    where p.id = (select auth.uid())
      and p.tenant_id = p_tenant_id
      and coalesce(p.status, 'ativo') = 'ativo'
    limit 1
  ), false)
$fn$;

revoke all on function private.clinica_usuario_pode_acessar_atendimento(uuid, uuid) from public, anon;
grant execute on function private.clinica_usuario_pode_acessar_atendimento(uuid, uuid) to authenticated;

drop policy if exists clinica_atendimentos_escopo_profissional on public.clinica_atendimentos;
create policy clinica_atendimentos_escopo_profissional
on public.clinica_atendimentos
as restrictive
for all
to authenticated
using (
  private.clinica_usuario_pode_acessar_atendimento(tenant_id, profissional_id)
)
with check (
  private.clinica_usuario_pode_acessar_atendimento(tenant_id, profissional_id)
);

comment on column public.clinica_profissionais.auth_user_id is
  'Usuário do MedSync vinculado ao profissional. Quando preenchido para usuário não administrador, limita os atendimentos ao próprio profissional.';
