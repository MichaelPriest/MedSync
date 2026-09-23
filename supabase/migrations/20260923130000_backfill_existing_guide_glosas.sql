-- Backfill idempotente das glosas já reconhecidas nas guias TISS.
-- Registra somente dados financeiros/de vínculo no snapshot de auditoria.

insert into public.finance_reconciliation_audit_20260923 (entity_type, entity_id, snapshot)
select
  'guia_pre_materializacao_glosa_20260923',
  gt.id,
  jsonb_build_object(
    'conciliacao_id', gt.conciliacao_id,
    'numero_guia_prestador', gt.numero_guia_prestador,
    'numero_guia_operadora', gt.numero_guia_operadora,
    'valor_glosa_guia', coalesce(gt.valor_glosa_guia,0),
    'valor_glosa_original', coalesce(gt.valor_glosa_original,0),
    'codigo_glosa', gt.codigo_glosa,
    'status_recurso', gt.status_recurso
  )
from public.guias_tiss gt
where coalesce(gt.valor_glosa_guia,0)>0
  and not exists (select 1 from public.glosas g where g.guia_tiss_id=gt.id)
  and not exists (select 1 from public.recursos r where r.guia_tiss_id=gt.id)
on conflict (entity_type, entity_id) do nothing;

do $block$
declare
  v_conciliacao_id uuid;
begin
  for v_conciliacao_id in
    select distinct gt.conciliacao_id
    from public.guias_tiss gt
    where coalesce(gt.valor_glosa_guia,0)>0
      and not exists (select 1 from public.glosas g where g.guia_tiss_id=gt.id)
      and not exists (select 1 from public.recursos r where r.guia_tiss_id=gt.id)
  loop
    perform public.materializar_glosas_existentes_conciliacao(v_conciliacao_id);
  end loop;
end;
$block$;
