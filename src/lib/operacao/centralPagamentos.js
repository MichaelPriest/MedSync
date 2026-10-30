import { temEvidenciaPagamento, valorPagoEvidenciado } from '../../utils/conciliacaoPageModel.js'

// Indicadores financeiros por conciliação (lote), sem misturar os totais por glosa.
// Não presume recebimento: exige data real ou histórico de pagamento no cadastro.
const centavos = (valor) => {
  const numero = Number(valor || 0)
  return Number.isFinite(numero) ? Math.max(0, Math.round(numero * 100)) : 0
}
const reais = (valor) => valor / 100
const status = (valor) => String(valor || '').trim().toLowerCase()
const cancelada = (glosa) => ['cancelada', 'cancelado', 'estornada', 'estornado'].includes(status(glosa?.status))
// Mesma política de evidência da página Conciliações e dos Relatórios.
export const temPagamentoRegistrado = (c = {}) => temEvidenciaPagamento(c)

export function resumirPagamentosCentral({ conciliacoes = [], glosas = [] } = {}) {
  // Uma conciliação pode conter diversas glosas: nunca somar pagamento por item.
  const concilPorId = new Map(conciliacoes.filter((c) => c?.id).map((c) => [c.id, c]))
  const lotesComGlosas = new Set(
    glosas.filter((g) => g?.conciliacao_id && centavos(g.valor) > 0 && !cancelada(g))
      .map((g) => g.conciliacao_id),
  )
  const resumo = {
    total_pago_registrado: 0,
    total_pago_sem_glosa: 0,
    total_pago_com_glosa_ou_divergencia: 0,
    pagamento_sem_evidencia: 0,
    valor_divergencia_cabecalho: 0,
    lotes_pagos: 0,
    lotes_sem_glosa: 0,
    lotes_divergencia_cabecalho: 0,
    total_conciliacoes: concilPorId.size,
  }
  let total = 0
  let semGlosa = 0
  let divergencia = 0
  let semEvidencia = 0
  for (const c of concilPorId.values()) {
    const informado = centavos(c.valor_pago)
    const evidencia = temPagamentoRegistrado(c)
    const pago = evidencia ? centavos(valorPagoEvidenciado(c)) : 0
    if (!evidencia) {
      semEvidencia += informado
      continue
    }
    if (!pago) continue
    resumo.lotes_pagos += 1
    total += pago
    const glosaNaTabela = lotesComGlosas.has(c.id)
    const cabecalhoSemGlosa =
      centavos(c.valor_glosa) === 0 && centavos(c.valor_glosa_original) === 0
    if (cabecalhoSemGlosa && glosaNaTabela) {
      resumo.lotes_divergencia_cabecalho += 1
      divergencia += pago
    }
    if (cabecalhoSemGlosa && !glosaNaTabela) {
      resumo.lotes_sem_glosa += 1
      semGlosa += pago
    }
  }
  resumo.total_pago_registrado = reais(total)
  resumo.total_pago_sem_glosa = reais(semGlosa)
  resumo.total_pago_com_glosa_ou_divergencia = reais(total - semGlosa)
  resumo.pagamento_sem_evidencia = reais(semEvidencia)
  resumo.valor_divergencia_cabecalho = reais(divergencia)
  return resumo
}
