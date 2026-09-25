-- Busca local de procedimentos TUSS 22 já vinculados às tabelas comerciais da Clínica.
-- Usada como resposta rápida/fallback quando a API pública ANS/OCL estiver lenta.

create or replace function public.clinica_buscar_tuss_22_local(
  p_tenant_id uuid,
  p_busca text,
  p_limit integer default 30
)
returns table (
  codigo text,
  descricao text,
  versao text,
  ativo boolean,
  fonte text
)
language sql
stable
security invoker
set search_path = public, pg_catalog
as $$
  with candidatos as (
    select
      d.codigo_tuss as codigo,
      i.descricao,
      coalesce(t.edicao, t.vigencia_inicio::text) as versao,
      true as ativo,
      t.nome as fonte,
      case
        when d.codigo_tuss = regexp_replace(coalesce(p_busca, ''), '\\D', '', 'g') then 0
        when d.codigo_tuss ilike trim(coalesce(p_busca, '')) || '%' then 1
        when i.descricao ilike trim(coalesce(p_busca, '')) || '%' then 2
        else 3
      end as prioridade,
      row_number() over (
        partition by d.codigo_tuss
        order by
          case when t.tipo = 'PROPRIA' then 0 else 1 end,
          t.vigencia_inicio desc nulls last,
          i.updated_at desc
      ) as rn
    from public.clinica_tabela_depara_tuss d
    join public.clinica_tabela_itens_precificacao i
      on i.id = d.item_id
     and i.tenant_id = d.tenant_id
    join public.clinica_tabelas_precificacao t
      on t.id = d.tabela_id
     and t.tenant_id = d.tenant_id
    where d.tenant_id = p_tenant_id
      and d.tabela_tuss = 22
      and d.ativo = true
      and i.ativo = true
      and t.status = 'ativo'
      and (
        d.codigo_tuss ilike '%' || trim(coalesce(p_busca, '')) || '%'
        or i.descricao ilike '%' || trim(coalesce(p_busca, '')) || '%'
      )
  )
  select codigo, descricao, versao, ativo, fonte
  from candidatos
  where rn = 1
  order by prioridade, codigo
  limit least(greatest(coalesce(p_limit, 30), 1), 50);
$$;

revoke all on function public.clinica_buscar_tuss_22_local(uuid, text, integer)
  from public, anon, authenticated;
grant execute on function public.clinica_buscar_tuss_22_local(uuid, text, integer)
  to service_role;

comment on function public.clinica_buscar_tuss_22_local(uuid, text, integer) is
  'Busca TUSS 22 nas tabelas comerciais/de-para já validadas para o tenant, usada como fallback rápido da consulta ANS/OCL.';
