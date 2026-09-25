-- MedSync Clinica — versão TISS por convênio e vigência.
-- A versão regulatória passa a pertencer ao convênio. A configuração técnica do
-- WebService continua em convenios_integracao e não é a autoridade de versão da Clínica.

create table if not exists public.clinica_convenio_tiss_vigencias (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  convenio_id uuid not null references public.convenios(id) on delete cascade,
  versao_tiss text not null check (versao_tiss in ('3.05.00','4.00.00','4.00.01','4.01.00','4.02.00','4.03.00')),
  vigencia_inicio date not null,
  vigencia_fim date,
  ativo boolean not null default true,
  origem text not null default 'manual' check (origem in ('manual','migracao','integracao')),
  observacoes text,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clinica_convenio_tiss_vigencias_datas_check
    check (vigencia_fim is null or vigencia_fim >= vigencia_inicio),
  constraint clinica_convenio_tiss_vigencias_inicio_unique
    unique (tenant_id, convenio_id, vigencia_inicio)
);

create index if not exists clinica_convenio_tiss_vigencias_resolucao_idx
  on public.clinica_convenio_tiss_vigencias
  (tenant_id, convenio_id, ativo, vigencia_inicio desc, vigencia_fim);

alter table public.clinica_convenio_tiss_vigencias enable row level security;

drop policy if exists clinica_convenio_tiss_vigencias_select_tenant
  on public.clinica_convenio_tiss_vigencias;

create policy clinica_convenio_tiss_vigencias_select_tenant
  on public.clinica_convenio_tiss_vigencias
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and coalesce(p.status, 'ativo') = 'ativo'
        and p.tenant_id = clinica_convenio_tiss_vigencias.tenant_id
    )
  );

revoke all on table public.clinica_convenio_tiss_vigencias from anon, authenticated;
grant select on table public.clinica_convenio_tiss_vigencias to authenticated;

create or replace function public.clinica_configurar_versao_tiss_convenio(
  p_tenant_id uuid,
  p_convenio_id uuid,
  p_versao_tiss text,
  p_vigencia_inicio date,
  p_vigencia_fim date default null,
  p_observacoes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $fn$
declare
  v_row public.clinica_convenio_tiss_vigencias%rowtype;
  v_existing public.clinica_convenio_tiss_vigencias%rowtype;
  v_previous public.clinica_convenio_tiss_vigencias%rowtype;
  v_next_start date;
  v_effective_end date;
  v_user uuid := auth.uid();
begin
  if p_tenant_id is null or p_convenio_id is null then
    raise exception 'CONVENIO_INVALIDO' using errcode='22023';
  end if;

  if p_versao_tiss is null or p_versao_tiss not in ('3.05.00','4.00.00','4.00.01','4.01.00','4.02.00','4.03.00') then
    raise exception 'VERSAO_TISS_NAO_SUPORTADA' using errcode='22023';
  end if;

  if p_vigencia_inicio is null then
    raise exception 'VIGENCIA_INICIO_OBRIGATORIA' using errcode='22023';
  end if;

  if p_vigencia_fim is not null and p_vigencia_fim < p_vigencia_inicio then
    raise exception 'VIGENCIA_FINAL_ANTERIOR_A_INICIAL' using errcode='22023';
  end if;

  if current_user <> 'service_role'
     and not exists (
       select 1
       from public.profiles p
       where p.id = v_user
         and coalesce(p.status, 'ativo') = 'ativo'
         and p.tenant_id = p_tenant_id
     ) then
    raise exception 'TENANT_NAO_AUTORIZADO' using errcode='42501';
  end if;

  if not exists (
    select 1 from public.convenios c
    where c.id = p_convenio_id and c.tenant_id = p_tenant_id
  ) then
    raise exception 'CONVENIO_NAO_ENCONTRADO' using errcode='P0002';
  end if;

  perform 1
    from public.clinica_convenio_tiss_vigencias v
   where v.tenant_id = p_tenant_id
     and v.convenio_id = p_convenio_id
   for update;

  select *
    into v_existing
    from public.clinica_convenio_tiss_vigencias v
   where v.tenant_id = p_tenant_id
     and v.convenio_id = p_convenio_id
     and v.vigencia_inicio = p_vigencia_inicio
   limit 1;

  select min(v.vigencia_inicio)
    into v_next_start
    from public.clinica_convenio_tiss_vigencias v
   where v.tenant_id = p_tenant_id
     and v.convenio_id = p_convenio_id
     and v.ativo = true
     and v.vigencia_inicio > p_vigencia_inicio;

  if p_vigencia_fim is not null
     and v_next_start is not null
     and p_vigencia_fim >= v_next_start then
    raise exception 'VIGENCIA_TISS_SOBREPOSTA_A_PROXIMA_VIGENCIA' using errcode='23514';
  end if;

  v_effective_end := coalesce(
    p_vigencia_fim,
    case when v_next_start is not null then v_next_start - 1 else null end
  );

  select *
    into v_previous
    from public.clinica_convenio_tiss_vigencias v
   where v.tenant_id = p_tenant_id
     and v.convenio_id = p_convenio_id
     and v.ativo = true
     and v.vigencia_inicio < p_vigencia_inicio
     and (v.vigencia_fim is null or v.vigencia_fim >= p_vigencia_inicio)
   order by v.vigencia_inicio desc
   limit 1;

  if v_previous.id is not null then
    update public.clinica_convenio_tiss_vigencias
       set vigencia_fim = p_vigencia_inicio - 1,
           updated_at = now()
     where id = v_previous.id;
  end if;

  if v_existing.id is not null then
    update public.clinica_convenio_tiss_vigencias
       set versao_tiss = p_versao_tiss,
           vigencia_fim = v_effective_end,
           ativo = true,
           origem = 'manual',
           observacoes = nullif(btrim(coalesce(p_observacoes, '')), ''),
           updated_at = now()
     where id = v_existing.id
     returning * into v_row;
  else
    insert into public.clinica_convenio_tiss_vigencias (
      tenant_id,
      convenio_id,
      versao_tiss,
      vigencia_inicio,
      vigencia_fim,
      ativo,
      origem,
      observacoes,
      created_by
    ) values (
      p_tenant_id,
      p_convenio_id,
      p_versao_tiss,
      p_vigencia_inicio,
      v_effective_end,
      true,
      'manual',
      nullif(btrim(coalesce(p_observacoes, '')), ''),
      v_user
    )
    returning * into v_row;
  end if;

  return jsonb_build_object(
    'id', v_row.id,
    'convenio_id', v_row.convenio_id,
    'versao_tiss', v_row.versao_tiss,
    'vigencia_inicio', v_row.vigencia_inicio,
    'vigencia_fim', v_row.vigencia_fim,
    'ativo', v_row.ativo,
    'origem', v_row.origem
  );
end
$fn$;

revoke all on function public.clinica_configurar_versao_tiss_convenio(
  uuid, uuid, text, date, date, text
) from public, anon;
grant execute on function public.clinica_configurar_versao_tiss_convenio(
  uuid, uuid, text, date, date, text
) to authenticated, service_role;

create or replace function public.clinica_resolver_versao_tiss(
  p_tenant_id uuid,
  p_convenio_id uuid,
  p_data date default current_date
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public, pg_catalog
as $fn$
declare
  v_row public.clinica_convenio_tiss_vigencias%rowtype;
begin
  select *
    into v_row
    from public.clinica_convenio_tiss_vigencias v
   where v.tenant_id = p_tenant_id
     and v.convenio_id = p_convenio_id
     and v.ativo = true
     and v.vigencia_inicio <= coalesce(p_data, current_date)
     and (v.vigencia_fim is null or v.vigencia_fim >= coalesce(p_data, current_date))
   order by v.vigencia_inicio desc
   limit 1;

  if v_row.id is null then
    return null;
  end if;

  return jsonb_build_object(
    'id', v_row.id,
    'convenio_id', v_row.convenio_id,
    'versao_tiss', v_row.versao_tiss,
    'vigencia_inicio', v_row.vigencia_inicio,
    'vigencia_fim', v_row.vigencia_fim,
    'origem', v_row.origem
  );
end
$fn$;

revoke all on function public.clinica_resolver_versao_tiss(uuid, uuid, date)
  from public, anon;
grant execute on function public.clinica_resolver_versao_tiss(uuid, uuid, date)
  to authenticated, service_role;

-- Migração segura do estado atual: usa a versão técnica já configurada quando ela é
-- suportada; caso contrário cria a vigência inicial com a versão preferencial atual.
insert into public.clinica_convenio_tiss_vigencias (
  tenant_id,
  convenio_id,
  versao_tiss,
  vigencia_inicio,
  ativo,
  origem,
  observacoes
)
select
  c.tenant_id,
  c.id,
  case
    when ci.versao_padrao in ('3.05.00','4.00.00','4.00.01','4.01.00','4.02.00','4.03.00')
      then ci.versao_padrao
    else '4.03.00'
  end,
  current_date,
  true,
  'migracao',
  'Vigência inicial criada automaticamente ao separar a versão TISS da configuração técnica do WebService.'
from public.convenios c
left join lateral (
  select i.versao_padrao
  from public.convenios_integracao i
  where i.convenio_id = c.id
  order by i.updated_at desc nulls last
  limit 1
) ci on true
where not exists (
  select 1
  from public.clinica_convenio_tiss_vigencias v
  where v.tenant_id = c.tenant_id
    and v.convenio_id = c.id
);

comment on table public.clinica_convenio_tiss_vigencias is
  'Histórico de vigência da versão TISS por convênio. É a autoridade regulatória usada pelo runtime da Clínica.';
comment on function public.clinica_resolver_versao_tiss(uuid, uuid, date) is
  'Resolve a versão TISS vigente do convênio para uma data de referência.';
