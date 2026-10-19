const centavos = (value) => Math.round((Number(value || 0) + Number.EPSILON) * 100)

const normalizarTexto = (value) => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-zA-Z0-9 ]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()
  .toLowerCase()

const dataDia = (value) => {
  if (!value) return null
  const date = new Date(String(value).slice(0, 10) + 'T12:00:00')
  return Number.isNaN(date.getTime()) ? null : Math.floor(date.getTime() / 86400000)
}

const diferencaDias = (a, b) => {
  const da = dataDia(a)
  const db = dataDia(b)
  if (da === null || db === null) return null
  return Math.abs(da - db)
}

const tokens = (value) => new Set(normalizarTexto(value).split(' ').filter((item) => item.length >= 3))

const similaridadeTexto = (a, b) => {
  const aa = tokens(a)
  const bb = tokens(b)
  if (!aa.size || !bb.size) return 0
  let comuns = 0
  aa.forEach((item) => { if (bb.has(item)) comuns += 1 })
  return comuns / Math.max(aa.size, bb.size)
}

const historicoPagamentos = (conciliacao) => Array.isArray(conciliacao?.metadata?.historico_pagamentos)
  ? conciliacao.metadata.historico_pagamentos
  : []

const temEvidenciaPagamento = (conciliacao) => Boolean(
  conciliacao?.data_pagamento_realizada || historicoPagamentos(conciliacao).length
)

const valorEsperadoBanco = (conciliacao) => {
  const valorLiquidoCalculado = Number(conciliacao.valor_cobrado || 0)
    - Number(conciliacao.valor_glosa || 0)
    - Number(conciliacao.valor_tributos || 0)

  if (temEvidenciaPagamento(conciliacao) && Number(conciliacao.valor_pago || 0) > 0) {
    return [Number(conciliacao.valor_pago), valorLiquidoCalculado]
  }

  return [valorLiquidoCalculado]
}

export const sugerirVinculosBancarios = ({ movimentos = [], conciliacoes = [], toleranciaDias = 5 } = {}) => {
  return movimentos.map((movimento) => {
    if (centavos(movimento.valor) <= 0) return { movimento, sugestoes: [], status: 'ignorado' }

    const sugestoes = conciliacoes.map((conciliacao) => {
      const valoresEsperados = valorEsperadoBanco(conciliacao)
      const valorMatch = valoresEsperados.some((valor) => centavos(movimento.valor) === centavos(valor))
      if (!valorMatch) return null

      const dataReferencia = conciliacao.data_pagamento_realizada || conciliacao.data_pagamento || conciliacao.updated_at
      const dias = diferencaDias(movimento.data, dataReferencia)
      if (dias !== null && dias > toleranciaDias) return null

      const textoMovimento = `${movimento.descricao || ''} ${movimento.documento || ''}`
      const textoConciliacao = `${conciliacao.convenios?.nome || conciliacao.convenio_nome || ''} ${conciliacao.protocolo || ''} ${conciliacao.numero_lote || ''}`
      const textoScore = similaridadeTexto(textoMovimento, textoConciliacao)
      const score = 70 + (dias === null ? 0 : Math.max(0, 20 - dias * 4)) + Math.round(textoScore * 10)

      return {
        conciliacao_id: conciliacao.id,
        score: Math.min(100, score),
        criterios: {
          valor_exato: true,
          diferenca_dias: dias,
          similaridade_texto: Number(textoScore.toFixed(2)),
          pagamento_com_evidencia: temEvidenciaPagamento(conciliacao),
        },
      }
    }).filter(Boolean).sort((a, b) => b.score - a.score)

    const melhor = sugestoes[0]
    const segundo = sugestoes[1]
    const confiavel = Boolean(melhor && melhor.score >= 85 && (!segundo || melhor.score - segundo.score >= 8))

    return {
      movimento,
      sugestoes,
      status: confiavel ? 'sugestao_forte' : sugestoes.length ? 'revisao_manual' : 'sem_correspondencia',
      melhor_sugestao: confiavel ? melhor : null,
    }
  })
}

export const validarVinculoBancario = ({ movimento, conciliacao }) => {
  if (!movimento || !conciliacao) return { valido: false, motivo: 'Dados insuficientes.' }
  if (centavos(movimento.valor) <= 0) return { valido: false, motivo: 'Movimento sem crédito positivo.' }
  if (!conciliacao.id) return { valido: false, motivo: 'Conciliação sem identificador.' }
  return { valido: true }
}
