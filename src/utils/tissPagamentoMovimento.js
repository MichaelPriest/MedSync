import {
  TIPO_PAGAMENTO_TISS,
  normalizarLoteTiss,
} from './tissPagamentoBase.js'

const ehPagamentoRecurso = (item = {}) => {
  const tipo = String(item?.tipo_pagamento_tiss || item?.tipoPagamentoTiss || '').trim()
  if (tipo === TIPO_PAGAMENTO_TISS.RECURSO_GLOSA) return true
  const tipos = Array.isArray(item?.tipos_pagamento_tiss) ? item.tipos_pagamento_tiss.map(String) : []
  return tipos.includes(TIPO_PAGAMENTO_TISS.RECURSO_GLOSA)
}

const obterGuiasMovimentoPagamento = (item = {}) => {
  const fontes = [item?.guias_movimento, item?.guiasMovimento, item?.numeros_guias, item?.numerosGuias]
  const valores = fontes.find(Array.isArray) || []
  return [...new Set(valores.map(valor => String(valor || '').trim()).filter(Boolean))].sort()
}

export const chaveMovimentoPagamentoConciliacao = (item = {}) => {
  const lote = normalizarLoteTiss(item?.numero_lote || item?.numeroLote)
  const data = String(item?.data_pagamento || item?.dataPagamento || '').trim()
  const tipoDireto = String(item?.tipo_pagamento_tiss || item?.tipoPagamentoTiss || '').trim()
  const tipos = Array.isArray(item?.tipos_pagamento_tiss)
    ? item.tipos_pagamento_tiss.map(String).map(v => v.trim()).filter(Boolean).sort().join(',')
    : ''
  const tipo = tipoDireto || tipos
  const guias = obterGuiasMovimentoPagamento(item)

  // Para deduplicação de versões documentais do MESMO movimento, a guia é mais
  // estável que a grafia do lote. Isso preserva histórico antigo em que a operadora
  // alternou entre "AMB/250" e "250", sem permitir que o localizador financeiro
  // confunda PS/250 com AMB/250: o vínculo usa identidade de lote tipada em outro módulo.
  if (guias.length && data && tipo) return `MOV|G:${guias.join(',')}|${data}|${tipo}`
  if (lote && data && tipo) return `MOV|${lote}|${data}|${tipo}`
  if (item?.chave_movimento) return String(item.chave_movimento)

  return [
    'DOC',
    item?.numero_demonstrativo || item?.arquivo || '',
    item?.numero_protocolo || '',
    lote,
    data,
  ].join('|')
}

export const obterValorPagoRecursoConciliacao = (conciliacao = {}) => {
  const demonstrativos = Array.isArray(conciliacao?.metadata?.demonstrativos_pagamento)
    ? conciliacao.metadata.demonstrativos_pagamento
    : []

  const demonstrativosRecurso = demonstrativos.filter(ehPagamentoRecurso)
  if (demonstrativosRecurso.length > 0) {
    const unicos = new Map()
    for (const item of demonstrativosRecurso) unicos.set(chaveMovimentoPagamentoConciliacao(item), item)
    return [...unicos.values()].reduce(
      (soma, item) => soma + Math.max(0, Number(item?.valor_liberado ?? item?.valor_pago ?? 0) || 0),
      0,
    )
  }

  const historico = Array.isArray(conciliacao?.historico_pagamentos)
    ? conciliacao.historico_pagamentos
    : []
  const unicos = new Map()
  for (const item of historico.filter(ehPagamentoRecurso)) unicos.set(chaveMovimentoPagamentoConciliacao(item), item)
  return [...unicos.values()].reduce(
    (soma, item) => soma + Math.max(0, Number(item?.valor_pago ?? item?.valor_liberado ?? 0) || 0),
    0,
  )
}
