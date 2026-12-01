-- Numeração de guia de faturamento independente por unidade.
-- Prontuário e RA permanecem globais por tenant; a guia só consome número ao ser criada.

create table if not exists public.clinica_numeradores_guias_unidade (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  unidade_id uuid not null references public.unidades(id) on delete cascade,
  proximo_numero bigint not null default 1 check (proximo_numero >= 1),
  updated_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (tenant_id, unidade_id)
);

alter table public.clinica_numeradores_guias_unidade enable row level security;
drop policy if exists clinica_numeradores_guias_unidade_select on public.clinica_numeradores_guias_unidade;
drop policy if exists clinica_numeradores_guias_unidade_insert on public.clinica_numeradores_guias_unidade;
drop policy if exists clinica_numeradores_guias_unidade_update on public.clinica_numeradores_guias_unidade;

create policy clinica_numeradores_guias_unidade_select
on public.clinica_numeradores_guias_unidade for select to authenticated
using (exists (
  select 1 from public.profiles p
  join public.unidades u on u.id = clinica_numeradores_guias_unidade.unidade_id
  where p.id = (select auth.uid()) and coalesce(p.status,'ativo') = 'ativo'
    and p.tenant_id = clinica_numeradores_guias_unidade.tenant_id
    and u.tenant_id = clinica_numeradores_guias_unidade.tenant_id
));

create policy clinica_numeradores_guias_unidade_insert
on public.clinica_numeradores_guias_unidade for insert to authenticated
with check (exists (
  select 1 from public.profiles p
  join public.unidades u on u.id = clinica_numeradores_guias_unidade.unidade_id
  where p.id = (select auth.uid()) and coalesce(p.status,'ativo') = 'ativo'
    and p.tenant_id = clinica_numeradores_guias_unidade.tenant_id
    and u.tenant_id = clinica_numeradores_guias_unidade.tenant_id
));

create policy clinica_numeradores_guias_unidade_update
on public.clinica_numeradores_guias_unidade for update to authenticated
using (exists (
  select 1 from public.profiles p
  join public.unidades u on u.id = clinica_numeradores_guias_unidade.unidade_id
  where p.id = (select auth.uid()) and coalesce(p.status,'ativo') = 'ativo'
    and p.tenant_id = clinica_numeradores_guias_unidade.tenant_id
    and u.tenant_id = clinica_numeradores_guias_unidade.tenant_id
))
with check (exists (
  select 1 from public.profiles p
  join public.unidades u on u.id = clinica_numeradores_guias_unidade.unidade_id
  where p.id = (select auth.uid()) and coalesce(p.status,'ativo') = 'ativo'
    and p.tenant_id = clinica_numeradores_guias_unidade.tenant_id
    and u.tenant_id = clinica_numeradores_guias_unidade.tenant_id
));

revoke all on table public.clinica_numeradores_guias_unidade from anon;
grant select, insert, update on table public.clinica_numeradores_guias_unidade to authenticated;

-- Backfill seguro: não renumera nenhuma guia existente.
update public.clinica_guias_tiss g
set unidade_id = a.unidade_id
from public.clinica_atendimentos a
where a.id = g.atendimento_id and a.tenant_id = g.tenant_id
  and g.unidade_id is null and a.unidade_id is not null;

insert into public.clinica_numeradores_guias_unidade (tenant_id, unidade_id, proximo_numero)
select g.tenant_id, g.unidade_id,
       coalesce(max(case when g.numero_guia_prestador ~ '^[0-9]+$'
                         then g.numero_guia_prestador::bigint end),0) + 1
from public.clinica_guias_tiss g
where g.unidade_id is not null
group by g.tenant_id, g.unidade_id
on conflict (tenant_id, unidade_id) do update
set proximo_numero = greatest(
      public.clinica_numeradores_guias_unidade.proximo_numero,
      excluded.proximo_numero
    ),
    updated_at = clock_timestamp();

drop index if exists public.clinica_guias_numero_prestador_uidx;
drop index if exists public.clinica_guias_numero_idx;
create unique index clinica_guias_numero_prestador_unidade_uidx
  on public.clinica_guias_tiss (tenant_id, unidade_id, numero_guia_prestador)
  where numero_guia_prestador is not null and unidade_id is not null;
create index clinica_guias_numero_unidade_idx
  on public.clinica_guias_tiss (tenant_id, unidade_id, numero_guia_prestador)
  where numero_guia_prestador is not null;

create or replace function public.clinica_reservar_proxima_guia_unidade(
  p_tenant_id uuid,
  p_unidade_id uuid
)
returns bigint
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
declare v_numero bigint;
begin
  if (select auth.uid()) is null and current_user <> 'service_role' then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;
  if not exists (
    select 1 from public.unidades u
    where u.id = p_unidade_id and u.tenant_id = p_tenant_id
  ) then
    raise exception 'UNIDADE_FORA_DO_TENANT' using errcode='42501';
  end if;
  if current_user <> 'service_role' and not exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.tenant_id = p_tenant_id
      and coalesce(p.status,'ativo') = 'ativo'
  ) then
    raise exception 'UNIDADE_FORA_DO_TENANT' using errcode='42501';
  end if;

  insert into public.clinica_numeradores_guias_unidade (
    tenant_id, unidade_id, proximo_numero, updated_by
  ) values (p_tenant_id, p_unidade_id, 2, (select auth.uid()))
  on conflict (tenant_id, unidade_id) do update
    set proximo_numero = public.clinica_numeradores_guias_unidade.proximo_numero + 1,
        updated_by = (select auth.uid()),
        updated_at = clock_timestamp()
  returning proximo_numero - 1 into v_numero;
  return v_numero;
end
$$;

revoke all on function public.clinica_reservar_proxima_guia_unidade(uuid,uuid) from public, anon;
grant execute on function public.clinica_reservar_proxima_guia_unidade(uuid,uuid) to authenticated;

create or replace function public.clinica_configurar_proximo_numero_guia_unidade(
  p_tenant_id uuid,
  p_unidade_id uuid,
  p_proximo_numero bigint
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
declare v_max_usado bigint := 0; v_atual bigint;
begin
  if (select auth.uid()) is null and current_user <> 'service_role' then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;
  if p_proximo_numero is null or p_proximo_numero < 1 then
    raise exception 'PROXIMO_NUMERO_INVALIDO' using errcode='23514';
  end if;
  if not exists (
    select 1 from public.unidades u
    where u.id = p_unidade_id and u.tenant_id = p_tenant_id
  ) then
    raise exception 'UNIDADE_FORA_DO_TENANT' using errcode='42501';
  end if;
  if current_user <> 'service_role' and not exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.tenant_id = p_tenant_id
      and coalesce(p.status,'ativo') = 'ativo'
  ) then
    raise exception 'UNIDADE_FORA_DO_TENANT' using errcode='42501';
  end if;

  select coalesce(max(numero_guia_prestador::bigint),0)
    into v_max_usado
  from public.clinica_guias_tiss
  where tenant_id = p_tenant_id and unidade_id = p_unidade_id
    and numero_guia_prestador ~ '^[0-9]+$';

  if p_proximo_numero <= v_max_usado then
    raise exception 'PROXIMO_NUMERO_DEVE_SER_MAIOR_QUE_%', v_max_usado
      using errcode='23514';
  end if;

  insert into public.clinica_numeradores_guias_unidade (
    tenant_id, unidade_id, proximo_numero, updated_by
  ) values (p_tenant_id, p_unidade_id, p_proximo_numero, (select auth.uid()))
  on conflict (tenant_id, unidade_id) do update
    set proximo_numero = excluded.proximo_numero,
        updated_by = (select auth.uid()),
        updated_at = clock_timestamp()
  returning proximo_numero into v_atual;

  return jsonb_build_object(
    'unidade_id', p_unidade_id,
    'proximo_numero', v_atual,
    'maior_numero_usado', v_max_usado
  );
end
$$;

revoke all on function public.clinica_configurar_proximo_numero_guia_unidade(uuid,uuid,bigint) from public, anon;
grant execute on function public.clinica_configurar_proximo_numero_guia_unidade(uuid,uuid,bigint) to authenticated;

-- Remove a cópia indevida do número do RA para a guia.
drop trigger if exists clinica_guia_numero_atendimento on public.clinica_guias_tiss;

create or replace function public.clinica_sincronizar_numero_guia_atendimento()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
declare v_unidade_id uuid; v_tenant_id uuid; v_numero bigint;
begin
  if tg_op = 'UPDATE' then
    if new.numero_guia_prestador is distinct from old.numero_guia_prestador then
      raise exception 'NUMERO_GUIA_PRESTADOR_EH_IMUTAVEL' using errcode='23514';
    end if;
    if new.unidade_id is distinct from old.unidade_id then
      raise exception 'UNIDADE_DA_GUIA_EH_IMUTAVEL' using errcode='23514';
    end if;
    if new.atendimento_id is distinct from old.atendimento_id then
      raise exception 'ATENDIMENTO_DA_GUIA_EH_IMUTAVEL' using errcode='23514';
    end if;
    return new;
  end if;

  select a.unidade_id, a.tenant_id into v_unidade_id, v_tenant_id
  from public.clinica_atendimentos a
  where a.id = new.atendimento_id;
  if not found or v_tenant_id is distinct from new.tenant_id then
    raise exception 'ATENDIMENTO_FORA_DO_TENANT' using errcode='23514';
  end if;
  new.unidade_id := coalesce(new.unidade_id, v_unidade_id);
  if new.unidade_id is null then
    raise exception 'UNIDADE_OBRIGATORIA_PARA_NUMERAR_GUIA' using errcode='23514';
  end if;
  if new.unidade_id is distinct from v_unidade_id then
    raise exception 'UNIDADE_DA_GUIA_DIVERGE_DO_ATENDIMENTO' using errcode='23514';
  end if;

  v_numero := public.clinica_reservar_proxima_guia_unidade(new.tenant_id, new.unidade_id);
  new.numero_guia_prestador := v_numero::text;
  return new;
end
$$;

create trigger clinica_guia_numero_atendimento
before insert or update of atendimento_id, unidade_id, numero_guia_prestador
on public.clinica_guias_tiss
for each row execute function public.clinica_sincronizar_numero_guia_atendimento();

comment on table public.clinica_numeradores_guias_unidade is
  'Sequência independente de número da guia de faturamento por tenant e unidade. Não é consumida por cadastro de paciente ou criação de atendimento.';
comment on column public.clinica_atendimentos.numero_atendimento is
  'Número RA/atendimento sequencial compartilhado por todas as unidades do tenant.';
comment on column public.clinica_guias_tiss.numero_guia_prestador is
  'Número sequencial da guia de faturamento, independente por unidade dentro do tenant.';
