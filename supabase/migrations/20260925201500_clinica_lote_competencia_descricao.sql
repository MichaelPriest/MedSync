-- Competência e descrição explícitas na criação de lotes TISS da Clínica.

alter table public.clinica_lotes_tiss
  add column if not exists descricao text;

drop function if exists public.criar_lote_clinica_tiss(uuid[]);

create function public.criar_lote_clinica_tiss(
  p_guia_ids uuid[],
  p_competencia varchar,
  p_descricao text default null
)
returns public.clinica_lotes_tiss
language plpgsql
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
  v_competencia varchar(7);
  v_descricao text;
begin
  select p.tenant_id into v_tenant_id
  from public.profiles p
  where p.id = (select auth.uid())
    and coalesce(p.status, 'ativo') = 'ativo';

  if v_tenant_id is null then
    raise exception 'Perfil ativo sem organização vinculada.' using errcode = '42501';
  end if;

  v_competencia := trim(coalesce(p_competencia, ''));
  if v_competencia !~ '^[0-9]{4}-(0[1-9]|1[0-2]) then
    raise exception 'Informe a competência no formato AAAA-MM.' using errcode = '22023';
  end if;

  v_descricao := nullif(trim(coalesce(p_descricao, '')), '');
  if length(coalesce(v_descricao, '')) > 500 then
    raise exception 'A descrição do lote deve ter no máximo 500 caracteres.' using errcode = '22023';
  end if;

  select count(distinct guia_id) into v_total
  from unnest(coalesce(p_guia_ids, array[]::uuid[])) as u(guia_id);

  if v_total = 0 then
    raise exception 'Selecione ao menos uma guia para formar o lote.' using errcode = '22023';
  end if;

  if v_total > 100 then
    raise exception 'Um lote TISS aceita no máximo 100 guias. Divida as guias em mais de um lote.' using errcode = '22023';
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
    and g.versao_tiss = v_primeira.versao_tiss
    and g.tipo_guia = v_primeira.tipo_guia;

  if v_validas <> v_total then
    raise exception 'O lote só pode conter guias prontas do mesmo tipo, operadora, unidade e versão TISS.' using errcode = '22023';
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
    tenant_id, unidade_id, convenio_id, numero_lote, competencia, descricao,
    versao_tiss, status, quantidade_guias, valor_total, created_by
  )
  select
    v_tenant_id,
    v_primeira.unidade_id,
    v_primeira.convenio_id,
    v_numero_lote,
    v_competencia,
    v_descricao,
    v_primeira.versao_tiss,
    'pronto_envio',
    count(*),
    coalesce(sum(g.valor_total), 0),
    (select auth.uid())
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

revoke all on function public.criar_lote_clinica_tiss(uuid[], varchar, text)
  from public, anon;
grant execute on function public.criar_lote_clinica_tiss(uuid[], varchar, text)
  to authenticated;

comment on column public.clinica_lotes_tiss.descricao is
  'Descrição operacional opcional informada pelo usuário na criação do lote.';
 then
    raise exception 'Informe a competência no formato AAAA-MM.' using errcode = '22023';
  end if;

  v_descricao := nullif(trim(coalesce(p_descricao, '')), '');
  if length(coalesce(v_descricao, '')) > 500 then
    raise exception 'A descrição do lote deve ter no máximo 500 caracteres.' using errcode = '22023';
  end if;

  select count(distinct guia_id) into v_total
  from unnest(coalesce(p_guia_ids, array[]::uuid[])) as u(guia_id);

  if v_total = 0 then
    raise exception 'Selecione ao menos uma guia para formar o lote.' using errcode = '22023';
  end if;

  if v_total > 100 then
    raise exception 'Um lote TISS aceita no máximo 100 guias. Divida as guias em mais de um lote.' using errcode = '22023';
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
    and g.versao_tiss = v_primeira.versao_tiss
    and g.tipo_guia = v_primeira.tipo_guia;

  if v_validas <> v_total then
    raise exception 'O lote só pode conter guias prontas do mesmo tipo, operadora, unidade e versão TISS.' using errcode = '22023';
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
    tenant_id, unidade_id, convenio_id, numero_lote, competencia, descricao,
    versao_tiss, status, quantidade_guias, valor_total, created_by
  )
  select
    v_tenant_id,
    v_primeira.unidade_id,
    v_primeira.convenio_id,
    v_numero_lote,
    v_competencia,
    v_descricao,
    v_primeira.versao_tiss,
    'pronto_envio',
    count(*),
    coalesce(sum(g.valor_total), 0),
    (select auth.uid())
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

revoke all on function public.criar_lote_clinica_tiss(uuid[], varchar, text)
  from public, anon;
grant execute on function public.criar_lote_clinica_tiss(uuid[], varchar, text)
  to authenticated;

comment on column public.clinica_lotes_tiss.descricao is
  'Descrição operacional opcional informada pelo usuário na criação do lote.';
