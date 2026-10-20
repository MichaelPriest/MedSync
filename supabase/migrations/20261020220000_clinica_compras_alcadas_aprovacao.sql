-- Alçadas por perfil/usuário e limite de valor para aprovação de compras.
begin;

create table if not exists public.clinica_compras_alcadas (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  unidade_id uuid references public.unidades(id) on delete cascade,
  perfil_role text,
  usuario_id uuid references public.profiles(id) on delete cascade,
  limite_valor numeric(14,2) not null check (limite_valor >= 0),
  pode_aprovar boolean not null default true,
  ativo boolean not null default true,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  updated_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clinica_compras_alcadas_alvo_check
    check ((perfil_role is not null) <> (usuario_id is not null)),
  constraint clinica_compras_alcadas_unidade_tenant_fk
    foreign key (tenant_id, unidade_id) references public.unidades(tenant_id, id) on delete cascade
);
create unique index if not exists clinica_compras_alcadas_alvo_unico
  on public.clinica_compras_alcadas(tenant_id, unidade_id, perfil_role, usuario_id) nulls not distinct;
create index if not exists clinica_compras_alcadas_usuario_idx
  on public.clinica_compras_alcadas(tenant_id, usuario_id) where usuario_id is not null;
create index if not exists clinica_compras_alcadas_role_idx
  on public.clinica_compras_alcadas(tenant_id, perfil_role) where perfil_role is not null;

alter table public.clinica_compras_alcadas enable row level security;
drop policy if exists clinica_compras_alcadas_select_tenant on public.clinica_compras_alcadas;
create policy clinica_compras_alcadas_select_tenant
on public.clinica_compras_alcadas for select to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = (select auth.uid())
    and coalesce(p.status,'ativo') = 'ativo'
    and p.tenant_id = clinica_compras_alcadas.tenant_id
));
revoke all on public.clinica_compras_alcadas from anon, authenticated;
grant select on public.clinica_compras_alcadas to authenticated;

drop trigger if exists trg_auditoria_clinica_compras_alcadas on public.clinica_compras_alcadas;
create trigger trg_auditoria_clinica_compras_alcadas
after insert or update or delete on public.clinica_compras_alcadas
for each row execute function private.clinica_financeiro_registrar_auditoria();

-- Toda organização ganha uma alçada inicial de administrador do grupo; limites
-- de usuários e unidades podem ser configurados pelo administrador no módulo.
insert into public.clinica_compras_alcadas(
  tenant_id, perfil_role, usuario_id, limite_valor, pode_aprovar, ativo, created_by, updated_by
)
select distinct p.tenant_id, 'admin_grupo', null, 999999999.99, true, true, null, null
from public.profiles p
where p.tenant_id is not null and p.role = 'admin_grupo'
on conflict (tenant_id, unidade_id, perfil_role, usuario_id) do nothing;

create or replace function private.clinica_compras_validar_alcada()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_rule public.clinica_compras_alcadas%rowtype;
begin
  if new.status <> 'aprovada' or old.status = 'aprovada' then
    return new;
  end if;

  if v_uid is null then
    raise exception 'Autenticação obrigatória para aprovar compra.' using errcode = '42501';
  end if;
  if new.aprovado_por is distinct from v_uid then
    raise exception 'O aprovador registrado precisa ser o usuário autenticado.' using errcode = '42501';
  end if;
  if new.created_by = v_uid then
    raise exception 'Quem solicitou a compra não pode aprovar a própria solicitação.' using errcode = '42501';
  end if;

  select p.role into v_role
  from public.profiles p
  where p.id = v_uid and p.tenant_id = new.tenant_id and coalesce(p.status,'ativo') = 'ativo';
  if not found then
    raise exception 'Perfil ativo não encontrado na organização.' using errcode = '42501';
  end if;

  select a.* into v_rule
  from public.clinica_compras_alcadas a
  where a.tenant_id = new.tenant_id
    and (a.unidade_id is null or a.unidade_id = new.unidade_id)
    and (a.usuario_id = v_uid or (a.usuario_id is null and a.perfil_role = v_role))
  order by (a.usuario_id = v_uid) desc, (a.unidade_id is not null) desc, a.updated_at desc
  limit 1;

  if not found then
    raise exception 'ALCADA_APROVACAO_NAO_CONFIGURADA: usuário sem alçada para aprovar compras.' using errcode = '42501';
  end if;
  if not v_rule.ativo or not v_rule.pode_aprovar or v_rule.limite_valor < coalesce(new.total,0) then
    raise exception 'ALCADA_APROVACAO_INSUFICIENTE: a compra excede o limite ou a alçada está desativada.' using errcode = '42501';
  end if;

  return new;
end $$;
revoke all on function private.clinica_compras_validar_alcada() from public, anon, authenticated;

drop trigger if exists trg_clinica_compras_validar_alcada on public.clinica_compras;
create trigger trg_clinica_compras_validar_alcada
before update of status on public.clinica_compras
for each row execute function private.clinica_compras_validar_alcada();

create or replace function public.clinica_compras_definir_alcada(
  p_tenant_id uuid,
  p_unidade_id uuid,
  p_perfil_role text,
  p_usuario_id uuid,
  p_limite_valor numeric,
  p_pode_aprovar boolean,
  p_ativo boolean default true
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
begin
  if v_uid is null then raise exception 'Autenticação obrigatória.' using errcode = '42501'; end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = v_uid and p.tenant_id = p_tenant_id and p.role = 'admin_grupo' and coalesce(p.status,'ativo') = 'ativo'
  ) then
    raise exception 'Somente administrador do grupo pode configurar alçadas.' using errcode = '42501';
  end if;
  if ((p_perfil_role is not null) = (p_usuario_id is not null)) then
    raise exception 'Defina exatamente um alvo: perfil ou usuário.' using errcode = '22023';
  end if;
  if p_limite_valor is null or p_limite_valor < 0 then
    raise exception 'O limite de aprovação não pode ser negativo.' using errcode = '22023';
  end if;
  if p_unidade_id is not null and not exists (
    select 1 from public.unidades u where u.id = p_unidade_id and u.tenant_id = p_tenant_id
  ) then
    raise exception 'Unidade inválida para a organização.' using errcode = '42501';
  end if;
  if p_usuario_id is not null and not exists (
    select 1 from public.profiles p where p.id = p_usuario_id and p.tenant_id = p_tenant_id and coalesce(p.status,'ativo') = 'ativo'
  ) then
    raise exception 'Usuário alvo inválido ou inativo nesta organização.' using errcode = '42501';
  end if;
  if p_perfil_role is not null and not exists (
    select 1 from public.profiles p where p.tenant_id = p_tenant_id and p.role = p_perfil_role
  ) then
    raise exception 'Perfil alvo não existe nesta organização.' using errcode = '22023';
  end if;

  insert into public.clinica_compras_alcadas(
    tenant_id, unidade_id, perfil_role, usuario_id, limite_valor,
    pode_aprovar, ativo, created_by, updated_by, updated_at
  ) values (
    p_tenant_id, p_unidade_id, p_perfil_role, p_usuario_id, p_limite_valor,
    coalesce(p_pode_aprovar,false), coalesce(p_ativo,true), v_uid, v_uid, now()
  )
  on conflict (tenant_id, unidade_id, perfil_role, usuario_id) do update
  set limite_valor = excluded.limite_valor,
      pode_aprovar = excluded.pode_aprovar,
      ativo = excluded.ativo,
      updated_by = v_uid,
      updated_at = now()
  returning id into v_id;
  return v_id;
end $$;

revoke all on function public.clinica_compras_definir_alcada(uuid,uuid,text,uuid,numeric,boolean,boolean) from public, anon;
grant execute on function public.clinica_compras_definir_alcada(uuid,uuid,text,uuid,numeric,boolean,boolean) to authenticated;

comment on table public.clinica_compras_alcadas is 'Matriz de aprovação de compras por perfil/usuário, unidade e limite monetário.';
comment on function public.clinica_compras_definir_alcada(uuid,uuid,text,uuid,numeric,boolean,boolean)
is 'Cria ou atualiza uma alçada de aprovação; somente admin_grupo do tenant pode configurar.';

commit;
