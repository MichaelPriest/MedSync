-- Índice de leitura para a Caixa de Retornos TISS em produção.
-- Evita varredura e ordenação completa ao listar por organização e data.
-- Preserva RLS, hash, XMLs, protocolos e estados; nenhum registro é alterado.
CREATE INDEX IF NOT EXISTS tiss_mensagens_recebidas_tenant_recebido_idx
ON public.tiss_mensagens_recebidas (tenant_id, recebido_em DESC, id DESC);
