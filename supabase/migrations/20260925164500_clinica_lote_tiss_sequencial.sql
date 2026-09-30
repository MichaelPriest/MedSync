-- MedSync Clínica — numeração sequencial de lotes TISS por organização.
-- Lotes antigos com numeração baseada em timestamp são preservados; novos lotes
-- usam o numerador transacional "lote_tiss" e são formatados com 12 dígitos.

alter table public.clinica_numeradores
  drop constraint if exists clinica_numeradores_tipo_check;

alter table public.clinica_numeradores
  add constraint clinica_numeradores_tipo_check
  check (tipo in ('prontuario','atendimento_guia','lote_tiss'));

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

  if p_tipo not in ('prontuario','atendimento_guia','lote_tiss') then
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

  if p_tipo not in ('prontuario','atendimento_guia','lote_tiss') then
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
  elsif p_tipo = 'atendimento_guia' then
    select greatest(
      coalesce((select max(numero_atendimento)
                from public.clinica_atendimentos
                where tenant_id=p_tenant_id),0),
      coalesce((select max(numero_guia_prestador::bigint)
                from public.clinica_guias_tiss
                where tenant_id=p_tenant_id
                  and numero_guia_prestador ~ '^[0-9]+$'),0)
    ) into v_max_usado;
  else
    select coalesce(max(proximo_numero - 1),0)
      into v_max_usado
      from public.clinica_numeradores
     where tenant_id = p_tenant_id
       and tipo = 'lote_tiss';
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

insert into public.clinica_numeradores (
  tenant_id, tipo, valor_inicial, proximo_numero
)
select distinct l.tenant_id, 'lote_tiss', 1, 1
from public.clinica_lotes_tiss l
on conflict (tenant_id,tipo) do nothing;

create or replace function public.criar_lote_clinica_tiss(p_guia_ids uuid[])
returns public.clinica_lotes_tiss
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
declare
  v_tenant_id uuid;
  v_primeira public.clinica_guias_tiss%rowtype;
  v_lote public.clinica_lotes_tiss%rowtype;
  v_total integer;
  v_validas integer;
  v_numero_seq bigint;
  v_numero_lote text;
begin
  select p.tenant_id into v_tenant_id
  from public.profiles p
  where p.id = (select auth.uid())
    and coalesce(p.status, 'ativo') = 'ativo';

  if v_tenant_id is null then
    raise exception 'Perfil ativo sem organização vinculada.' using errcode = '42501';
  end if;

  select count(distinct guia_id) into v_total
  from unnest(coalesce(p_guia_ids, array[]::uuid[])) as u(guia_id);

  if v_total = 0 then
    raise exception 'Selecione ao menos uma guia para formar o lote.' using errcode = '22023';
  end if;

  select g.* into v_primeira
  from public.clinica_guias_tiss g
  where g.tenant_id = v_tenant_id
    and g.id = any(p_guia_ids)
  order by g.created_at
  limit 1;

  if not found then
    raise exception 'Nenhuma guia válida encontrada.' using errcode = '22023';
  end if;

  select count(*) into v_validas
  from public.clinica_guias_tiss g
  where g.tenant_id = v_tenant_id
    and g.id = any(p_guia_ids)
    and g.status = 'pronta_envio'
    and g.convenio_id = v_primeira.convenio_id
    and g.unidade_id is not distinct from v_primeira.unidade_id
    and g.versao_tiss = v_primeira.versao_tiss;

  if v_validas <> v_total then
    raise exception 'O lote só pode conter guias prontas da mesma operadora, unidade e versão TISS.' using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.clinica_lote_guias lg
    join public.clinica_lotes_tiss l on l.id = lg.lote_id
    where lg.tenant_id = v_tenant_id
      and lg.guia_id = any(p_guia_ids)
      and l.status not in ('cancelado','rejeitado')
  ) then
    raise exception 'Uma ou mais guias já pertencem a outro lote ativo.' using errcode = '23505';
  end if;

  loop
    v_numero_seq := public.clinica_reservar_proximo_numero(v_tenant_id, 'lote_tiss');
    v_numero_lote := lpad(v_numero_seq::text, 12, '0');

    exit when not exists (
      select 1
      from public.clinica_lotes_tiss l
      where l.tenant_id = v_tenant_id
        and l.numero_lote = v_numero_lote
    );
  end loop;

  insert into public.clinica_lotes_tiss (
    tenant_id, unidade_id, convenio_id, numero_lote, competencia, versao_tiss,
    status, quantidade_guias, valor_total
  )
  select
    v_tenant_id,
    v_primeira.unidade_id,
    v_primeira.convenio_id,
    v_numero_lote,
    to_char(current_date, 'YYYY-MM'),
    v_primeira.versao_tiss,
    'pronto_envio',
    count(*),
    coalesce(sum(g.valor_total), 0)
  from public.clinica_guias_tiss g
  where g.tenant_id = v_tenant_id and g.id = any(p_guia_ids)
  returning * into v_lote;

  insert into public.clinica_lote_guias (
    tenant_id, lote_id, guia_id, valor_guia, versao_tiss, tipo_guia
  )
  select
    v_tenant_id, v_lote.id, g.id, g.valor_total, g.versao_tiss, g.tipo_guia
  from public.clinica_guias_tiss g
  where g.tenant_id = v_tenant_id and g.id = any(p_guia_ids);

  update public.clinica_guias_tiss
     set status = 'em_lote',
         numero_lote = v_lote.numero_lote,
         updated_at = now()
   where tenant_id = v_tenant_id
     and id = any(p_guia_ids);

  return v_lote;
end;
$$;

comment on table public.clinica_numeradores is
  'Controla de forma transacional os próximos números de prontuário, atendimento/guia e lote TISS por organização.';
comment on column public.clinica_lotes_tiss.numero_lote is
  'Número sequencial do lote TISS. Novos lotes são gerados pelo numerador lote_tiss com 12 dígitos.';
