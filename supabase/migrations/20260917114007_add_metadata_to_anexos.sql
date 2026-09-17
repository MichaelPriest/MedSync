-- Mantem a tabela public.anexos alinhada com o fluxo de upload/compartilhamento de notas fiscais.
ALTER TABLE public.anexos
ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN public.anexos.metadata IS
  'Metadados estruturados do anexo, incluindo origem e vínculos de nota fiscal compartilhada.';
