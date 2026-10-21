-- Corrige glosas legadas que permaneceram pendentes após a decisão final do recurso.
-- Mantém os registros para auditoria; não altera valores financeiros nem remove histórico.
UPDATE public.glosas AS g
SET
  status = CASE
    WHEN lower(coalesce(gt.status_recurso, '')) = 'deferido' THEN 'deferida'
    WHEN lower(coalesce(gt.status_recurso, '')) = 'indeferido' THEN 'indeferida'
    WHEN lower(coalesce(gt.status_recurso, '')) = 'parcialmente_deferido' THEN 'parcialmente_deferida'
    ELSE g.status
  END,
  data_resolucao = coalesce(g.data_resolucao, current_date),
  updated_at = now()
FROM public.guias_tiss AS gt
WHERE g.guia_tiss_id = gt.id
  AND g.tenant_id = gt.tenant_id
  AND g.status = 'pendente'
  AND lower(coalesce(gt.status_recurso, '')) IN ('deferido', 'indeferido', 'parcialmente_deferido')
  AND coalesce(gt.valor_recurso_em_aberto, 0) <= 0.01
  AND EXISTS (
    SELECT 1
    FROM public.recursos AS r
    WHERE r.tenant_id = gt.tenant_id
      AND r.guia_tiss_id = gt.id
  )
  AND NOT EXISTS (
    SELECT 1
    FROM public.recursos AS r
    WHERE r.tenant_id = gt.tenant_id
      AND r.guia_tiss_id = gt.id
      AND lower(coalesce(r.status, '')) NOT IN ('deferido', 'indeferido', 'parcialmente_deferido')
  );
