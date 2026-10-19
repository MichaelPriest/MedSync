import { calcularGlosaOriginal, consolidarRecursosComFallback } from '../utils/recursoConsolidacao.js'

const n = (value) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}
const sum = (rows, field) => (rows || []).reduce((total, row) => total + (Number(row?.[field]) || 0), 0)

export const obterConsolidacaoRecursosConciliacao = async (supabase, conciliacaoId, conciliacaoAtual = null) => {
  const [conciliacaoResult, recursosResult] = await Promise.all([
    conciliacaoAtual
      ? Promise.resolve({ data: conciliacaoAtual, error: null })
      : supabase.from('conciliacoes')
          .select('id, valor_cobrado, valor_recurso, valor_recurso_deferido, valor_recurso_indeferido, valor_recurso_em_aberto, valor_glosa, valor_glosa_original, valor_glosa_aceito, metadata')
          .eq('id', conciliacaoId).single(),
    supabase.from('recursos')
      .select('id, glosa_id, guia_tiss_id, valor_solicitado, valor_deferido, valor_indeferido, status, metadata')
      .eq('conciliacao_id', conciliacaoId),
  ])
  if (conciliacaoResult.error) throw conciliacaoResult.error
  if (recursosResult.error) throw recursosResult.error

  const conciliacao = conciliacaoResult.data || conciliacaoAtual || {}
  return {
    conciliacao,
    recursos: recursosResult.data || [],
    totais: consolidarRecursosComFallback({
      recursos: recursosResult.data || [],
      conciliacao,
      metadata: conciliacao.metadata || {},
    }),
  }
}

export const recalcularRecursosConciliacao = async (supabase, conciliacaoId, conciliacaoAtual = null) => {
  const { conciliacao, recursos, totais } = await obterConsolidacaoRecursosConciliacao(supabase, conciliacaoId, conciliacaoAtual)
  const valorGlosaOriginalCalculado = calcularGlosaOriginal({
    conciliacao,
    valorRecursado: totais.solicitado,
  })
  const valorGlosaOriginal = n(conciliacao.valor_cobrado) > 0
    ? Math.min(n(conciliacao.valor_cobrado), valorGlosaOriginalCalculado)
    : valorGlosaOriginalCalculado

  const { error } = await supabase.from('conciliacoes').update({
    valor_recurso: totais.solicitado,
    valor_recurso_deferido: totais.deferido,
    valor_recurso_indeferido: totais.indeferido,
    valor_recurso_em_aberto: totais.emAberto,
    valor_glosa_original: valorGlosaOriginal,
    updated_at: new Date().toISOString(),
  }).eq('id', conciliacaoId)
  if (error) throw error
  return { ...totais, recursos }
}

export const recalcularFinanceiroConciliacao = async (
  supabase,
  conciliacaoId,
  { recalcularPagamento = true, recalcularGlosa = true, recalcularStatus = true } = {}
) => {
  const [conciliacaoResult, guiasResult, recursosResult] = await Promise.all([
    supabase.from('conciliacoes')
      .select('id, valor_cobrado, valor_pago, valor_glosa, valor_glosa_original, valor_glosa_aceito, valor_recurso, valor_recurso_deferido, valor_recurso_indeferido, valor_recurso_em_aberto, metadata, status')
      .eq('id', conciliacaoId).single(),
    supabase.from('guias_tiss')
      .select('id, valor_informado_guia, valor_pago_guia, valor_glosa_guia, valor_glosa_original, valor_glosa_aceito')
      .eq('conciliacao_id', conciliacaoId),
    supabase.from('recursos')
      .select('id, glosa_id, guia_tiss_id, valor_solicitado, valor_deferido, valor_indeferido, status, metadata')
      .eq('conciliacao_id', conciliacaoId),
  ])
  if (conciliacaoResult.error) throw conciliacaoResult.error
  if (guiasResult.error) throw guiasResult.error
  if (recursosResult.error) throw recursosResult.error

  const conciliacao = conciliacaoResult.data || {}
  const guias = guiasResult.data || []
  const recursos = recursosResult.data || []
  const recursosTotais = consolidarRecursosComFallback({ recursos, conciliacao, metadata: conciliacao.metadata || {} })

  const temGuias = guias.length > 0
  const valorCobrado = temGuias ? sum(guias, 'valor_informado_guia') : n(conciliacao.valor_cobrado)
  const valorPago = recalcularPagamento && temGuias
    ? sum(guias, 'valor_pago_guia')
    : n(conciliacao.valor_pago)
  const valorGlosaAtual = recalcularGlosa && temGuias
    ? sum(guias, 'valor_glosa_guia')
    : n(conciliacao.valor_glosa)
  const valorGlosaAceitaGuias = temGuias ? sum(guias, 'valor_glosa_aceito') : n(conciliacao.valor_glosa_aceito)
  const originalGuias = temGuias ? sum(guias, 'valor_glosa_original') : 0
  const valorGlosaOriginalCalculado = Math.max(
    originalGuias,
    calcularGlosaOriginal({
      conciliacao,
      valorRecursado: recursosTotais.solicitado,
      valorGlosaAtual,
      valorGlosaAceita: Math.max(n(conciliacao.valor_glosa_aceito), valorGlosaAceitaGuias),
    })
  )
  const valorGlosaOriginal = valorCobrado > 0
    ? Math.min(valorCobrado, valorGlosaOriginalCalculado)
    : valorGlosaOriginalCalculado

  let status = conciliacao.status || 'pendente'
  const statusProtegido = ['cancelada', 'conciliada', 'conciliada_com_glosa'].includes(String(status))
  if (recalcularStatus && !statusProtegido) {
    if (valorCobrado > 0 && valorPago >= valorCobrado) status = 'conciliada'
    else if (valorGlosaAtual > 0) status = 'processada'
  }

  const update = {
    valor_glosa_original: Number(valorGlosaOriginal.toFixed(2)),
    valor_recurso: recursosTotais.solicitado,
    valor_recurso_deferido: recursosTotais.deferido,
    valor_recurso_indeferido: recursosTotais.indeferido,
    valor_recurso_em_aberto: recursosTotais.emAberto,
    updated_at: new Date().toISOString(),
  }
  if (recalcularPagamento) update.valor_pago = Number(valorPago.toFixed(2))
  if (recalcularGlosa) update.valor_glosa = Number(valorGlosaAtual.toFixed(2))
  if (recalcularStatus) update.status = status

  const { error } = await supabase.from('conciliacoes').update(update).eq('id', conciliacaoId)
  if (error) throw error

  return { valorCobrado, valorPago, valorGlosaAtual, valorGlosaOriginal, ...recursosTotais }
}
