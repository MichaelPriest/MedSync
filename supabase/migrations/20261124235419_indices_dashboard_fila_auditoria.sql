-- Índices de apoio às consultas financeiras e à fila por organização.
-- Não remove índices nem altera registros.
CREATE INDEX IF NOT EXISTS idx_conciliacoes_tenant_competencia ON public.conciliacoes (tenant_id, data_competencia);
CREATE INDEX IF NOT EXISTS idx_glosas_tenant_status ON public.glosas (tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_recursos_tenant_status ON public.recursos (tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_clinica_atendimentos_tenant_entrada ON public.clinica_atendimentos (tenant_id, data_entrada DESC);
