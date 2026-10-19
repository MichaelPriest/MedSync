export const TISS_SYNC_STAGE_ORDER = Object.freeze([
  'analise_conta',
  'pagamento',
  'recurso_glosa',
] as const)

type StageDetail = Record<string, unknown> | null | undefined

type SyncDetails = Record<string, StageDetail>

const number = (value: unknown) => Number.isFinite(Number(value)) ? Number(value) : 0

export function summarizeTissSync(details: SyncDetails) {
  const stages = TISS_SYNC_STAGE_ORDER.filter((key) => details[key] != null)
  let processingErrors = 0
  let awaitingReview = 0
  let providerIdentityReview = 0

  for (const key of stages) {
    const detail = details[key] || {}
    processingErrors += number(detail.erros_processamento_automatico)
    awaitingReview += number(detail.mensagens_aguardando_revisao)
    awaitingReview += number(detail.itens_revisao_auto_conciliacao)
    providerIdentityReview += number(detail.ignorados_sem_codigo)
  }

  const attentionItems = processingErrors + awaitingReview + providerIdentityReview
  return {
    status: attentionItems > 0 ? 'atencao' : 'sucesso',
    etapas_executadas: stages,
    erros_processamento_automatico: processingErrors,
    itens_aguardando_revisao: awaitingReview,
    itens_sem_identidade_prestador: providerIdentityReview,
    requer_atencao: attentionItems > 0,
  }
}
