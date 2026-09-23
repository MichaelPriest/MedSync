-- Reconciliação financeira de recursos/glosas.
-- Seguro para reexecução: todos os consolidados são derivados dos registros detalhados.

-- 1) Preenche guia_tiss_id quando o vínculo pela glosa é inequívoco.
update public.recursos r
set guia_tiss_id = g.guia_tiss_id,
    updated_at = now()
from public.glosas g
where r.guia_tiss_id is null
  and r.glosa_id = g.id
  and g.guia_tiss_id is not null;

-- 2) Para os restantes, usa número de guia somente quando houver um único match na mesma conciliação.
with base as (
  select r.id, r.conciliacao_id,
         nullif(upper(ltrim(trim(coalesce(r.metadata->>'numero_guia_origem','')), '0')),'') as guia_origem,
         nullif(upper(ltrim(trim(coalesce(r.metadata->>'numero_guia_operadora','')), '0')),'') as guia_operadora_meta
  from public.recursos r
  where r.guia_tiss_id is null
),
matches_numero as (
  select b.id as recurso_id, gt.id as guia_id
  from base b
  join public.guias_tiss gt on gt.conciliacao_id=b.conciliacao_id
   and (
      (b.guia_origem is not null and b.guia_origem in (
        nullif(upper(ltrim(trim(coalesce(gt.numero_guia_prestador,'')), '0')),''),
        nullif(upper(ltrim(trim(coalesce(gt.numero_guia_operadora,'')), '0')),'')
      ))
      or
      (b.guia_operadora_meta is not null and b.guia_operadora_meta in (
        nullif(upper(ltrim(trim(coalesce(gt.numero_guia_prestador,'')), '0')),''),
        nullif(upper(ltrim(trim(coalesce(gt.numero_guia_operadora,'')), '0')),'')
      ))
   )
),
unique_numero as (
  select recurso_id, min(guia_id::text)::uuid as guia_id
  from matches_numero
  group by recurso_id
  having count(distinct guia_id)=1
)
update public.recursos r
set guia_tiss_id=u.guia_id,
    updated_at=now()
from unique_numero u
where r.id=u.recurso_id
  and r.guia_tiss_id is null;

-- 3) Recalcula os campos derivados das guias que possuem recurso identificado.
with recurso_base as (
  select
    guia_tiss_id,
    greatest(coalesce(valor_solicitado,0),0)::numeric as solicitado,
    least(greatest(coalesce(valor_deferido,0),0), greatest(coalesce(valor_solicitado,0),0))::numeric as deferido,
    least(
      greatest(coalesce(valor_solicitado,0)-coalesce(valor_deferido,0),0),
      greatest(
        coalesce(
          nullif(valor_indeferido,0),
          nullif(nullif(metadata->>'valor_indeferido','')::numeric,0),
          case when status='indeferido' then greatest(coalesce(valor_solicitado,0)-coalesce(valor_deferido,0),0) else 0 end
        ),0
      )
    )::numeric as indeferido,
    status
  from public.recursos
  where guia_tiss_id is not null
),
agg as (
  select
    guia_tiss_id,
    round(sum(solicitado),2) solicitado,
    round(sum(deferido),2) deferido,
    round(sum(indeferido),2) indeferido,
    round(sum(case when status in ('deferido','indeferido') then 0 else greatest(solicitado-deferido-indeferido,0) end),2) aberto
  from recurso_base
  group by guia_tiss_id
)
update public.guias_tiss g
set valor_recurso_deferido=a.deferido,
    valor_recurso_indeferido=a.indeferido,
    valor_recurso_em_aberto=a.aberto,
    valor_glosa_original=case
      when coalesce(g.valor_informado_guia,0)>0 then least(
        g.valor_informado_guia,
        greatest(coalesce(g.valor_glosa_original,0), coalesce(g.valor_glosa_guia,0), coalesce(g.valor_glosa_aceito,0)+a.solicitado)
      )
      else greatest(coalesce(g.valor_glosa_original,0), coalesce(g.valor_glosa_guia,0), coalesce(g.valor_glosa_aceito,0)+a.solicitado)
    end,
    updated_at=now()
from agg a
where g.id=a.guia_tiss_id;

-- 4) Recalcula a conciliação usando recursos como fonte primária.
with resource_rows as (
  select
    conciliacao_id,
    greatest(coalesce(valor_solicitado,0),0)::numeric solicitado,
    least(greatest(coalesce(valor_deferido,0),0), greatest(coalesce(valor_solicitado,0),0))::numeric deferido,
    least(
      greatest(coalesce(valor_solicitado,0)-coalesce(valor_deferido,0),0),
      greatest(
        coalesce(
          nullif(valor_indeferido,0),
          nullif(nullif(metadata->>'valor_indeferido','')::numeric,0),
          case when status='indeferido' then greatest(coalesce(valor_solicitado,0)-coalesce(valor_deferido,0),0) else 0 end
        ),0
      )
    )::numeric indeferido,
    status
  from public.recursos
),
r as (
  select conciliacao_id,
    round(sum(solicitado),2) solicitado,
    round(sum(deferido),2) deferido,
    round(sum(indeferido),2) indeferido,
    round(sum(case when status in ('deferido','indeferido') then 0 else greatest(solicitado-deferido-indeferido,0) end),2) aberto
  from resource_rows
  group by conciliacao_id
)
update public.conciliacoes c
set valor_recurso=r.solicitado,
    valor_recurso_deferido=r.deferido,
    valor_recurso_indeferido=r.indeferido,
    valor_recurso_em_aberto=r.aberto,
    valor_glosa_original=case
      when coalesce(c.valor_cobrado,0)>0 then least(
        c.valor_cobrado,
        greatest(coalesce(c.valor_glosa_original,0), coalesce(c.valor_glosa,0), coalesce(c.valor_glosa_aceito,0)+r.solicitado)
      )
      else greatest(coalesce(c.valor_glosa_original,0), coalesce(c.valor_glosa,0), coalesce(c.valor_glosa_aceito,0)+r.solicitado)
    end,
    updated_at=now()
from r
where c.id=r.conciliacao_id;
