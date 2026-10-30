import { calcularGlosaOriginal, consolidarRecursosComFallback } from '../../utils/recursoConsolidacao.js'
import { temEvidenciaPagamento, valorPagoEvidenciado } from '../../utils/conciliacaoPageModel.js'

const n = (v) => { const num = Number(v); return Number.isFinite(num) ? num : 0 }
const cents = (v) => Math.round(n(v) * 100)
const money = (v) => Math.round(v * 100) / 100
const lowercase = (s) => String(s ?? '').trim().toLocaleLowerCase('pt-BR')

export function montarLotesGlosas({ conciliacoes = [], glosas = [], recursos = [] } = {}) {
  const itensPorLote = new Map()
  for (const g of glosas) {
    if (!g?.conciliacao_id) continue
    if (!itensPorLote.has(g.conciliacao_id)) itensPorLote.set(g.conciliacao_id, [])
    itensPorLote.get(g.conciliacao_id).push(g)
  }
  const recursosPorLote = new Map()
  for (const r of recursos) {
    if (!r?.conciliacao_id) continue
    if (!recursosPorLote.has(r.conciliacao_id)) recursosPorLote.set(r.conciliacao_id, [])
    recursosPorLote.get(r.conciliacao_id).push(r)
  }
  // Garantir um registro por conciliação; glosas e recursos nunca multiplicam seu valor.
  return [...new Map(conciliacoes.filter((c) => c?.id).map((c) => [c.id, c])).values()].map((c) => {
    const glosasLote = itensPorLote.get(c.id) || []
    const recursosLote = recursosPorLote.get(c.id) || []
    const recurso = consolidarRecursosComFallback({ recursos: recursosLote, conciliacao: c, metadata: c.metadata || {} })
    const glosaAtual = Math.max(0, n(c.valor_glosa))
    const glosaOriginal = calcularGlosaOriginal({
      conciliacao: c, valorRecursado: recurso.solicitado,
      valorGlosaAtual: glosaAtual, valorGlosaAceita: c.valor_glosa_aceito,
    })
    const somaDetalhada = money(glosasLote.reduce((sum, g) => sum + Math.max(0, n(g.valor)), 0))
    const pagoEvidenciado = temEvidenciaPagamento(c)
    const recebido = pagoEvidenciado ? money(valorPagoEvidenciado(c)) : 0
    const divergenciaGlosa = glosasLote.length > 0 && cents(somaDetalhada) !== cents(glosaAtual)
    const divergenciaDeferido = recursosLote.length > 0
      && cents(recurso.deferido) !== cents(c.valor_recurso_deferido)
    const pendentes = recursosLote.some((r) => !['deferido', 'indeferido', 'cancelado', 'finalizado', 'encerrado'].includes(lowercase(r.status)))
      || (recursosLote.length === 0 && n(recurso.emAberto) > 0)
    const glosasPendentes = glosasLote.some((g) => ['pendente','em_recurso'].includes(lowercase(g.status)))
    const situacao = divergenciaGlosa || divergenciaDeferido ? 'divergencia'
      : pendentes ? 'em_recurso'
      : glosasPendentes || glosaAtual > 0 ? 'com_glosa'
      : pagoEvidenciado ? 'pago'
      : 'sem_pendencia_glosa'
    return {
      ...c,
      qtd_glosas: glosasLote.length,
      qtd_recursos: recursosLote.length,
      glosa_original_relatorio: money(glosaOriginal),
      glosa_atual: money(glosaAtual),
      glosa_detalhada: somaDetalhada,
      valor_recursado_consolidado: money(recurso.solicitado),
      valor_deferido_consolidado: money(recurso.deferido),
      valor_indeferido_consolidado: money(recurso.indeferido),
      valor_recurso_aberto: money(recurso.emAberto),
      valor_pago_evidenciado: recebido,
      tem_pagamento_evidenciado: pagoEvidenciado,
      divergencia_glosa: divergenciaGlosa,
      divergencia_deferido: divergenciaDeferido,
      situacao_central: situacao,
    }
  })
}

export function indicadoresLotesGlosas(lotes = []) {
  const sum = (key) => money(lotes.reduce((total, c) => total + n(c[key]), 0))
  return {
    quantidade: lotes.length,
    faturado: sum('valor_cobrado'),
    recebido: sum('valor_pago_evidenciado'),
    glosa_original: sum('glosa_original_relatorio'),
    glosa_atual: sum('glosa_atual'),
    glosa_detalhada: sum('glosa_detalhada'),
    recursado: sum('valor_recursado_consolidado'),
    deferido: sum('valor_deferido_consolidado'),
    indeferido: sum('valor_indeferido_consolidado'),
    recurso_aberto: sum('valor_recurso_aberto'),
    conciliacoes_com_glosa: lotes.filter((c) => c.glosa_atual > 0 || c.qtd_glosas > 0).length,
    conciliacoes_com_recurso: lotes.filter((c) => c.qtd_recursos > 0 || c.valor_recursado_consolidado > 0).length,
    conciliacoes_pagas: lotes.filter((c) => c.tem_pagamento_evidenciado).length,
    divergencias: lotes.filter((c) => c.divergencia_glosa || c.divergencia_deferido).length,
  }
}

export function filtrarLotesGlosas(lotes = [], { busca = '', status = 'todos', unidade = '', convenio = '', competenciaInicio = '', competenciaFim = '' } = {}) {
  const buscaLimpa = lowercase(busca)
  return lotes.filter((row) => {
    if (unidade && row.unidade_id !== unidade) return false
    if (convenio && row.convenio_id !== convenio) return false
    const competencia = String(row.data_competencia || '').slice(0,10)
    if (competenciaInicio && (!competencia || competencia < competenciaInicio)) return false
    if (competenciaFim && (!competencia || competencia > competenciaFim)) return false
    if (status === 'com_glosa' && !(row.glosa_atual > 0 || row.qtd_glosas > 0)) return false
    if (status === 'com_recurso' && !(row.qtd_recursos > 0 || row.valor_recursado_consolidado > 0)) return false
    if (status === 'pagas' && !row.tem_pagamento_evidenciado) return false
    if (status === 'divergencias' && !(row.divergencia_glosa || row.divergencia_deferido)) return false
    if (status === 'sem_glosa' && (row.glosa_atual > 0 || row.qtd_glosas > 0)) return false
    if (buscaLimpa && ![row.numero_lote,row.protocolo,row.convenios?.nome,row.unidades?.nome,row.id].some((v) => lowercase(v).includes(buscaLimpa))) return false
    return true
  })
}
