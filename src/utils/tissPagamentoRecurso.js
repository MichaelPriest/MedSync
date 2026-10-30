import {
  normalizarIdentificadorTiss,
  normalizarLoteTiss,
} from './tissPagamentoBase.js'

const chavePagamentoRecurso = (pagamento = {}) => {
  const _lote = normalizarLoteTiss(pagamento.numero_lote || pagamento.numeroLote)
  const guia = normalizarIdentificadorTiss(
    pagamento.numero_guia_prestador || pagamento.numeroGuiaPrestador ||
    pagamento.numero_guia_operadora || pagamento.numeroGuiaOperadora
  )
  const data = String(pagamento.data_pagamento || pagamento.dataPagamento || '').trim()

  // Com guia e data, a grafia tipada ou legada do lote não muda a identidade
  // do mesmo crédito de recurso reemitido pela operadora.
  if (guia && data) return `REC|GUIA:${guia}|${data}`
  if (pagamento?.chave_movimento) return String(pagamento.chave_movimento)

  return [
    'DOC',
    String(pagamento.numero_demonstrativo || pagamento.numeroDemonstrativo || '').trim(),
    String(pagamento.numero_protocolo || pagamento.numeroProtocolo || '').trim(),
    guia,
    data,
  ].join('|')
}

const limparControlePagamentoRecurso = (item = {}) => {
  const {
    historico_versoes: _historico,
    qtd_importacoes: _qtd,
    primeira_importacao_em: _primeira,
    ultima_importacao_em: _ultima,
    ...snapshot
  } = item || {}
  return snapshot
}

const chaveVersaoPagamentoRecurso = (item = {}) => JSON.stringify({
  numero_demonstrativo: String(item?.numero_demonstrativo || item?.numeroDemonstrativo || ''),
  numero_protocolo: String(item?.numero_protocolo || item?.numeroProtocolo || ''),
  arquivo: String(item?.arquivo || ''),
  data_emissao: String(item?.data_emissao || item?.dataEmissao || ''),
  data_pagamento: String(item?.data_pagamento || item?.dataPagamento || ''),
  valor_pago: Number(item?.valor_pago ?? item?.valor_liberado ?? 0) || 0,
  valor_tributos: Number(item?.valor_tributos ?? 0) || 0,
})

const timestampEmissaoPagamento = (item = {}) => {
  const valor = item?.data_emissao || item?.dataEmissao || ''
  if (!valor) return null
  const timestamp = Date.parse(String(valor).includes('T') ? String(valor) : `${valor}T00:00:00`)
  return Number.isFinite(timestamp) ? timestamp : null
}

const pagamentoNovoDeveSubstituir = (atual = {}, novo = {}) => {
  const atualTs = timestampEmissaoPagamento(atual)
  const novoTs = timestampEmissaoPagamento(novo)
  if (atualTs !== null && novoTs !== null) return novoTs >= atualTs
  if (novoTs !== null) return true
  if (atualTs !== null) return false
  return true
}

const adicionarVersaoPagamento = (historico = [], item = {}) => {
  const snapshot = limparControlePagamentoRecurso(item)
  const chave = chaveVersaoPagamentoRecurso(snapshot)
  const resultado = Array.isArray(historico) ? [...historico] : []
  if (!resultado.some(versao => chaveVersaoPagamentoRecurso(versao) === chave)) resultado.push(snapshot)
  return resultado
}

export const upsertPagamentoRecurso = (lista = [], pagamento = {}) => {
  const resultado = Array.isArray(lista) ? [...lista] : []
  const chave = chavePagamentoRecurso(pagamento)
  const indice = resultado.findIndex(item => chavePagamentoRecurso(item) === chave)
  const importadoEm = pagamento?.data_processamento || null

  if (indice < 0) {
    resultado.push({
      ...pagamento,
      chave_movimento: chave,
      historico_versoes: [],
      qtd_importacoes: 1,
      primeira_importacao_em: importadoEm,
      ultima_importacao_em: importadoEm,
    })
    return resultado
  }

  const atual = resultado[indice] || {}
  let historico = Array.isArray(atual.historico_versoes) ? [...atual.historico_versoes] : []
  const mesmaVersao = chaveVersaoPagamentoRecurso(atual) === chaveVersaoPagamentoRecurso(pagamento)

  if (!mesmaVersao) {
    historico = adicionarVersaoPagamento(historico, atual)
    if (!pagamentoNovoDeveSubstituir(atual, pagamento)) historico = adicionarVersaoPagamento(historico, pagamento)
  }

  const corrente = pagamentoNovoDeveSubstituir(atual, pagamento)
    ? { ...atual, ...pagamento }
    : { ...atual }

  resultado[indice] = {
    ...corrente,
    chave_movimento: chave,
    historico_versoes: historico,
    qtd_importacoes: Math.max(1, Number(atual.qtd_importacoes || 1)) + 1,
    primeira_importacao_em: atual.primeira_importacao_em || atual.data_processamento || importadoEm,
    ultima_importacao_em: importadoEm || atual.ultima_importacao_em || atual.data_processamento || null,
  }
  return resultado
}

export const calcularEstadoGuiaAposPagamentoRecurso = (guiaExistente = {}, pagamento = {}) => {
  const metadataAtual = guiaExistente?.metadata || {}
  const pagamentosAnteriores = Array.isArray(metadataAtual.pagamentos_recurso)
    ? metadataAtual.pagamentos_recurso
    : []

  const pagamentosRecurso = upsertPagamentoRecurso(pagamentosAnteriores, pagamento)
  const totalRecursoPago = pagamentosRecurso.reduce(
    (soma, item) => soma + Math.max(0, Number(item.valor_pago ?? item.valor_liberado ?? 0) || 0),
    0
  )

  const valorInformado = Math.max(0, Number(guiaExistente.valor_informado_guia || pagamento.valor_informado_guia || 0) || 0)
  const valorPagoAtual = Math.max(0, Number(guiaExistente.valor_pago_guia || 0) || 0)
  const recursoJaContabilizado = Math.max(0, Number(guiaExistente.valor_recurso_deferido || 0) || 0)

  const baseProducao = Math.max(0, valorPagoAtual - Math.min(valorPagoAtual, recursoJaContabilizado))
  const valorPagoGuia = valorInformado > 0
    ? Math.min(valorInformado, baseProducao + totalRecursoPago)
    : baseProducao + totalRecursoPago

  const incrementoConfirmado = Math.max(0, totalRecursoPago - recursoJaContabilizado)
  const valorGlosaAtual = Math.max(0, Number(guiaExistente.valor_glosa_guia || 0) || 0)
  const valorGlosaGuia = Math.max(0, valorGlosaAtual - incrementoConfirmado)
  const valorRecursoDeferido = Math.max(recursoJaContabilizado, totalRecursoPago)

  return {
    valorPagoGuia,
    valorLiberadoGuia: valorPagoGuia,
    valorGlosaGuia,
    valorRecursoDeferido,
    pagamentosRecurso,
  }
}
