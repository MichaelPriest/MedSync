-- Numeracao fixa de prontuario e sequencial compartilhada entre atendimento e guia.
-- A sequencia e unica por organizacao; configuracoes permitem migrar de sistema legado
-- informando o proximo numero ainda nao utilizado.

create table if not exists public.clinica_numeradores (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  tipo text not null check (tipo in ('prontuario','atendimento_guia')),
  valor_inicial bigint not null default 1 check (valor_inicial >= 1),
  proximo_numero bigint not null default 1 check (proximo_numero >= 1),
  updated_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (tenant_id, tipo)
);

alter table public.clinica_numeradores enable row level security;

drop policy if exists clinica_numeradores_select_tenant on public.clinica_numeradores;
drop policy if exists clinica_numeradores_insert_tenant on public.clinica_numeradores;
drop policy if exists clinica_numeradores_update_tenant on public.clinica_numeradores;

create policy clinica_numeradores_select_tenant
on public.clinica_numeradores for select to authenticated
using (
  exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and coalesce(p.status,'ativo') = 'ativo'
      and p.tenant_id = clinica_numeradores.tenant_id
  )
);

create policy clinica_numeradores_insert_tenant
on public.clinica_numeradores for insert to authenticated
with check (
  exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and coalesce(p.status,'ativo') = 'ativo'
      and p.tenant_id = clinica_numeradores.tenant_id
  )
);

create policy clinica_numeradores_update_tenant
on public.clinica_numeradores for update to authenticated
using (
  exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and coalesce(p.status,'ativo') = 'ativo'
      and p.tenant_id = clinica_numeradores.tenant_id
  )
)
with check (
  exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and coalesce(p.status,'ativo') = 'ativo'
      and p.tenant_id = clinica_numeradores.tenant_id
  )
);

revoke all on table public.clinica_numeradores from anon;
grant select, insert, update on table public.clinica_numeradores to authenticated;

alter table public.clinica_pacientes
  add column if not exists numero_prontuario bigint;

alter table public.clinica_atendimentos
  add column if not exists numero_atendimento bigint;

with ranked as (
  select id, tenant_id,
         row_number() over (partition by tenant_id order by created_at, id) as numero
  from public.clinica_pacientes
  where numero_prontuario is null
)
update public.clinica_pacientes p
set numero_prontuario = r.numero
from ranked r
where p.id = r.id;

with guia_existente as (
  select distinct on (g.atendimento_id)
         g.atendimento_id,
         g.tenant_id,
         case
           when g.numero_guia_prestador ~ '^[0-9]+$'
             then g.numero_guia_prestador::bigint
           else null
         end as numero
  from public.clinica_guias_tiss g
  where g.numero_guia_prestador is not null
  order by g.atendimento_id, g.created_at
)
update public.clinica_atendimentos a
set numero_atendimento = ge.numero
from guia_existente ge
where a.id = ge.atendimento_id
  and a.tenant_id = ge.tenant_id
  and a.numero_atendimento is null
  and ge.numero is not null;

with maximos as (
  select tenant_id, coalesce(max(numero_atendimento),0) as max_num
  from public.clinica_atendimentos
  group by tenant_id
),
pendentes as (
  select a.id, a.tenant_id,
         coalesce(m.max_num,0)
         + row_number() over (partition by a.tenant_id order by a.created_at, a.id) as numero
  from public.clinica_atendimentos a
  left join maximos m on m.tenant_id = a.tenant_id
  where a.numero_atendimento is null
)
update public.clinica_atendimentos a
set numero_atendimento = p.numero
from pendentes p
where a.id = p.id;

update public.clinica_atendimentos
set codigo_atendimento = numero_atendimento::text
where numero_atendimento is not null
  and codigo_atendimento is distinct from numero_atendimento::text;

update public.clinica_guias_tiss g
set numero_guia_prestador = a.numero_atendimento::text
from public.clinica_atendimentos a
where a.id = g.atendimento_id
  and a.tenant_id = g.tenant_id
  and a.numero_atendimento is not null
  and g.status in ('rascunho','pendencia')
  and g.numero_guia_prestador is distinct from a.numero_atendimento::text;

alter table public.clinica_pacientes
  alter column numero_prontuario set not null;

alter table public.clinica_atendimentos
  alter column numero_atendimento set not null;

create unique index if not exists clinica_pacientes_numero_prontuario_uidx
  on public.clinica_pacientes (tenant_id, numero_prontuario);

create unique index if not exists clinica_atendimentos_numero_atendimento_uidx
  on public.clinica_atendimentos (tenant_id, numero_atendimento);

create unique index if not exists clinica_guias_numero_prestador_uidx
  on public.clinica_guias_tiss (tenant_id, numero_guia_prestador)
  where numero_guia_prestador is not null;

insert into public.clinica_numeradores (tenant_id,tipo,valor_inicial,proximo_numero)
select tenant_id,'prontuario',1,coalesce(max(numero_prontuario),0)+1
from public.clinica_pacientes
group by tenant_id
on conflict (tenant_id,tipo) do update
set proximo_numero = greatest(public.clinica_numeradores.proximo_numero, excluded.proximo_numero),
    updated_at = now();

insert into public.clinica_numeradores (tenant_id,tipo,valor_inicial,proximo_numero)
select tenant_id,'atendimento_guia',1,coalesce(max(numero_atendimento),0)+1
from public.clinica_atendimentos
group by tenant_id
on conflict (tenant_id,tipo) do update
set proximo_numero = greatest(public.clinica_numeradores.proximo_numero, excluded.proximo_numero),
    updated_at = now();

create or replace function public.clinica_reservar_proximo_numero(
  p_tenant_id uuid,
  p_tipo text
)
returns bigint
language plpgsql
security invoker
set search_path = public, pg_catalog
as $num$
declare
  v_numero bigint;
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;

  if p_tipo not in ('prontuario','atendimento_guia') then
    raise exception 'TIPO_NUMERADOR_INVALIDO' using errcode='23514';
  end if;

  insert into public.clinica_numeradores (
    tenant_id, tipo, valor_inicial, proximo_numero, updated_by
  )
  values (
    p_tenant_id, p_tipo, 1, 2, (select auth.uid())
  )
  on conflict (tenant_id,tipo) do update
    set proximo_numero = public.clinica_numeradores.proximo_numero + 1,
        updated_by = (select auth.uid()),
        updated_at = clock_timestamp()
  returning proximo_numero - 1 into v_numero;

  return v_numero;
end
$num$;

revoke all on function public.clinica_reservar_proximo_numero(uuid,text) from public, anon;
grant execute on function public.clinica_reservar_proximo_numero(uuid,text) to authenticated;

create or replace function public.clinica_configurar_proximo_numero(
  p_tenant_id uuid,
  p_tipo text,
  p_proximo_numero bigint
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_catalog
as $cfg$
declare
  v_max_usado bigint := 0;
  v_atual bigint;
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;

  if p_tipo not in ('prontuario','atendimento_guia') then
    raise exception 'TIPO_NUMERADOR_INVALIDO' using errcode='23514';
  end if;

  if p_proximo_numero is null or p_proximo_numero < 1 then
    raise exception 'PROXIMO_NUMERO_INVALIDO' using errcode='23514';
  end if;

  if p_tipo = 'prontuario' then
    select coalesce(max(numero_prontuario),0)
      into v_max_usado
      from public.clinica_pacientes
     where tenant_id = p_tenant_id;
  else
    select greatest(
      coalesce((select max(numero_atendimento)
                from public.clinica_atendimentos
                where tenant_id=p_tenant_id),0),
      coalesce((select max(numero_guia_prestador::bigint)
                from public.clinica_guias_tiss
                where tenant_id=p_tenant_id
                  and numero_guia_prestador ~ '^[0-9]+$'),0)
    ) into v_max_usado;
  end if;

  if p_proximo_numero <= v_max_usado then
    raise exception 'PROXIMO_NUMERO_DEVE_SER_MAIOR_QUE_%', v_max_usado
      using errcode='23514';
  end if;

  insert into public.clinica_numeradores (
    tenant_id,tipo,valor_inicial,proximo_numero,updated_by
  )
  values (
    p_tenant_id,p_tipo,p_proximo_numero,p_proximo_numero,(select auth.uid())
  )
  on conflict (tenant_id,tipo) do update
  set valor_inicial = excluded.valor_inicial,
      proximo_numero = excluded.proximo_numero,
      updated_by = (select auth.uid()),
      updated_at = clock_timestamp()
  returning proximo_numero into v_atual;

  return jsonb_build_object(
    'tipo', p_tipo,
    'proximo_numero', v_atual,
    'maior_numero_usado', v_max_usado
  );
end
$cfg$;

revoke all on function public.clinica_configurar_proximo_numero(uuid,text,bigint) from public, anon;
grant execute on function public.clinica_configurar_proximo_numero(uuid,text,bigint) to authenticated;

create or replace function public.clinica_atribuir_numero_prontuario()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_catalog
as $patient$
begin
  if new.numero_prontuario is null then
    new.numero_prontuario :=
      public.clinica_reservar_proximo_numero(new.tenant_id,'prontuario');
  end if;
  return new;
end
$patient$;

drop trigger if exists clinica_paciente_numero_prontuario on public.clinica_pacientes;
create trigger clinica_paciente_numero_prontuario
before insert on public.clinica_pacientes
for each row execute function public.clinica_atribuir_numero_prontuario();

create or replace function public.clinica_atribuir_numero_atendimento()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_catalog
as $attendance$
begin
  if new.numero_atendimento is null then
    new.numero_atendimento :=
      public.clinica_reservar_proximo_numero(new.tenant_id,'atendimento_guia');
  end if;
  new.codigo_atendimento := new.numero_atendimento::text;
  return new;
end
$attendance$;

drop trigger if exists clinica_atendimento_numero_sequencial on public.clinica_atendimentos;
create trigger clinica_atendimento_numero_sequencial
before insert on public.clinica_atendimentos
for each row execute function public.clinica_atribuir_numero_atendimento();

create or replace function public.clinica_sincronizar_numero_guia_atendimento()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_catalog
as $guide$
declare
  v_numero bigint;
begin
  select a.numero_atendimento
    into v_numero
    from public.clinica_atendimentos a
   where a.tenant_id = new.tenant_id
     and a.id = new.atendimento_id;

  if v_numero is null then
    raise exception 'ATENDIMENTO_SEM_NUMERO_SEQUENCIAL';
  end if;

  if tg_op = 'UPDATE'
     and old.numero_guia_prestador is not null
     and new.numero_guia_prestador is distinct from old.numero_guia_prestador then
    raise exception 'NUMERO_GUIA_PRESTADOR_EH_GERADO_PELO_ATENDIMENTO';
  end if;

  new.numero_guia_prestador := v_numero::text;
  return new;
end
$guide$;

drop trigger if exists clinica_guia_numero_atendimento on public.clinica_guias_tiss;
create trigger clinica_guia_numero_atendimento
before insert or update of atendimento_id, numero_guia_prestador
on public.clinica_guias_tiss
for each row execute function public.clinica_sincronizar_numero_guia_atendimento();

comment on column public.clinica_pacientes.numero_prontuario is
  'Numero fixo e sequencial do prontuario do paciente, unico por organizacao.';
comment on column public.clinica_atendimentos.numero_atendimento is
  'Numero sequencial do atendimento; o mesmo numero e usado como numero da guia do prestador.';
comment on table public.clinica_numeradores is
  'Controla de forma transacional os proximos numeros de prontuario e atendimento/guia, permitindo migracao segura de sistemas legados.';
