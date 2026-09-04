from pathlib import Path


def replace_once(text: str, old: str, new: str, label: str) -> str:
    count = text.count(old)
    if count != 1:
        raise RuntimeError(f'{label}: expected exactly 1 anchor, found {count}')
    return text.replace(old, new, 1)


# -----------------------------------------------------------------------------
# tissPagamento.js: dedupe resource payments by logical movement, not document id
# -----------------------------------------------------------------------------
tiss_path = Path('src/utils/tissPagamento.js')
tiss = tiss_path.read_text(encoding='utf-8')

old_resource_total = r'''export const obterValorPagoRecursoConciliacao = (conciliacao = {}) => {
  const demonstrativos = Array.isArray(conciliacao?.metadata?.demonstrativos_pagamento)
    ? conciliacao.metadata.demonstrativos_pagamento
    : []

  const demonstrativosRecurso = demonstrativos.filter(ehPagamentoRecurso)
  if (demonstrativosRecurso.length > 0) {
    const unicos = new Map()
    for (const item of demonstrativosRecurso) {
      const chave = [
        item?.numero_demonstrativo || item?.arquivo || '',
        item?.numero_protocolo || '',
        item?.numero_lote || '',
        item?.data_pagamento || ''
      ].join('|')
      unicos.set(chave, item)
    }
    return [...unicos.values()].reduce(
      (soma, item) => soma + Math.max(0, Number(item?.valor_liberado ?? item?.valor_pago ?? 0) || 0),
      0
    )
  }

  const historico = Array.isArray(conciliacao?.historico_pagamentos)
    ? conciliacao.historico_pagamentos
    : []
  const unicos = new Map()
  for (const item of historico.filter(ehPagamentoRecurso)) {
    const chave = [
      item?.numero_demonstrativo || item?.arquivo || '',
      item?.numero_protocolo || '',
      item?.numero_lote || '',
      item?.data_pagamento || ''
    ].join('|')
    unicos.set(chave, item)
  }
  return [...unicos.values()].reduce(
    (soma, item) => soma + Math.max(0, Number(item?.valor_pago ?? item?.valor_liberado ?? 0) || 0),
    0
  )
}
'''

new_resource_total = r'''const obterGuiasMovimentoPagamento = (item = {}) => {
  const fontes = [item?.guias_movimento, item?.guiasMovimento, item?.numeros_guias, item?.numerosGuias]
  const valores = fontes.find(Array.isArray) || []
  return [...new Set(valores.map(valor => String(valor || '').trim()).filter(Boolean))].sort()
}

export const chaveMovimentoPagamentoConciliacao = (item = {}) => {
  if (item?.chave_movimento) return String(item.chave_movimento)
  const lote = normalizarLoteTiss(item?.numero_lote || item?.numeroLote)
  const data = String(item?.data_pagamento || item?.dataPagamento || '').trim()
  const tipoDireto = String(item?.tipo_pagamento_tiss || item?.tipoPagamentoTiss || '').trim()
  const tipos = Array.isArray(item?.tipos_pagamento_tiss)
    ? item.tipos_pagamento_tiss.map(String).map(v => v.trim()).filter(Boolean).sort().join(',')
    : ''
  const tipo = tipoDireto || tipos
  const guias = obterGuiasMovimentoPagamento(item)

  if (lote && data && tipo) {
    return guias.length
      ? `MOV|${lote}|${data}|${tipo}|G:${guias.join(',')}`
      : `MOV|${lote}|${data}|${tipo}`
  }

  return [
    'DOC',
    item?.numero_demonstrativo || item?.arquivo || '',
    item?.numero_protocolo || '',
    lote,
    data
  ].join('|')
}

export const obterValorPagoRecursoConciliacao = (conciliacao = {}) => {
  const demonstrativos = Array.isArray(conciliacao?.metadata?.demonstrativos_pagamento)
    ? conciliacao.metadata.demonstrativos_pagamento
    : []

  const demonstrativosRecurso = demonstrativos.filter(ehPagamentoRecurso)
  if (demonstrativosRecurso.length > 0) {
    const unicos = new Map()
    for (const item of demonstrativosRecurso) {
      const chave = chaveMovimentoPagamentoConciliacao(item)
      unicos.set(chave, item)
    }
    return [...unicos.values()].reduce(
      (soma, item) => soma + Math.max(0, Number(item?.valor_liberado ?? item?.valor_pago ?? 0) || 0),
      0
    )
  }

  const historico = Array.isArray(conciliacao?.historico_pagamentos)
    ? conciliacao.historico_pagamentos
    : []
  const unicos = new Map()
  for (const item of historico.filter(ehPagamentoRecurso)) {
    const chave = chaveMovimentoPagamentoConciliacao(item)
    unicos.set(chave, item)
  }
  return [...unicos.values()].reduce(
    (soma, item) => soma + Math.max(0, Number(item?.valor_pago ?? item?.valor_liberado ?? 0) || 0),
    0
  )
}
'''

tiss = replace_once(tiss, old_resource_total, new_resource_total, 'resource total movement key')

old_resource_upsert = r'''const chavePagamentoRecurso = (pagamento = {}) => [
  String(pagamento.numero_demonstrativo || pagamento.numeroDemonstrativo || '').trim(),
  String(pagamento.numero_protocolo || pagamento.numeroProtocolo || '').trim(),
  String(pagamento.numero_guia_prestador || pagamento.numeroGuiaPrestador || '').trim(),
  String(pagamento.data_pagamento || pagamento.dataPagamento || '').trim()
].join('|')

export const upsertPagamentoRecurso = (lista = [], pagamento = {}) => {
  const resultado = Array.isArray(lista) ? [...lista] : []
  const chave = chavePagamentoRecurso(pagamento)
  const indice = resultado.findIndex(item => chavePagamentoRecurso(item) === chave)
  if (indice >= 0) resultado[indice] = { ...resultado[indice], ...pagamento }
  else resultado.push({ ...pagamento })
  return resultado
}
'''

new_resource_upsert = r'''const chavePagamentoRecurso = (pagamento = {}) => {
  if (pagamento?.chave_movimento) return String(pagamento.chave_movimento)
  const lote = normalizarLoteTiss(pagamento.numero_lote || pagamento.numeroLote)
  const guia = normalizarIdentificadorTiss(
    pagamento.numero_guia_prestador || pagamento.numeroGuiaPrestador ||
    pagamento.numero_guia_operadora || pagamento.numeroGuiaOperadora
  )
  const data = String(pagamento.data_pagamento || pagamento.dataPagamento || '').trim()

  // A lista fica dentro da própria guia, portanto lote + guia + data identifica o
  // movimento de recurso. Número de demonstrativo/protocolo é versão documental.
  if (guia && data) return `REC|${lote}|${guia}|${data}`

  return [
    'DOC',
    String(pagamento.numero_demonstrativo || pagamento.numeroDemonstrativo || '').trim(),
    String(pagamento.numero_protocolo || pagamento.numeroProtocolo || '').trim(),
    guia,
    data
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
  valor_tributos: Number(item?.valor_tributos ?? 0) || 0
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
      ultima_importacao_em: importadoEm
    })
    return resultado
  }

  const atual = resultado[indice] || {}
  let historico = Array.isArray(atual.historico_versoes) ? [...atual.historico_versoes] : []
  const mesmaVersao = chaveVersaoPagamentoRecurso(atual) === chaveVersaoPagamentoRecurso(pagamento)

  if (!mesmaVersao) {
    historico = adicionarVersaoPagamento(historico, atual)
    if (!pagamentoNovoDeveSubstituir(atual, pagamento)) {
      historico = adicionarVersaoPagamento(historico, pagamento)
    }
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
    ultima_importacao_em: importadoEm || atual.ultima_importacao_em || atual.data_processamento || null
  }
  return resultado
}
'''

tiss = replace_once(tiss, old_resource_upsert, new_resource_upsert, 'resource payment upsert')
tiss_path.write_text(tiss, encoding='utf-8')


# -----------------------------------------------------------------------------
# ImportarDemonstrativo.jsx: provide movement details to idempotency utilities
# -----------------------------------------------------------------------------
imp_path = Path('src/pages/app/ImportarDemonstrativo.jsx')
imp = imp_path.read_text(encoding='utf-8')

old_payment_call = r'''        estadoPagamentoRecurso = calcularEstadoGuiaAposPagamentoRecurso(existingGuia, {
          numero_demonstrativo: guiaData.numero_demonstrativo,
          numero_protocolo: guiaData.numero_protocolo,
          numero_guia_prestador: guiaData.numero_guia_prestador,
          data_pagamento: dataPagamentoReal,
          valor_pago: Number(guiaData.valor_pago_guia) || Number(guiaData.valor_liberado_guia) || 0,
          valor_liberado: Number(guiaData.valor_liberado_guia) || 0,
          valor_tributos: valorTributos,
          valor_informado_guia: Number(guiaData.valor_informado_guia) || 0
        });'''

new_payment_call = r'''        estadoPagamentoRecurso = calcularEstadoGuiaAposPagamentoRecurso(existingGuia, {
          numero_demonstrativo: guiaData.numero_demonstrativo,
          numero_protocolo: guiaData.numero_protocolo,
          numero_lote: guiaData.numero_lote,
          numero_guia_prestador: guiaData.numero_guia_prestador,
          numero_guia_operadora: guiaData.numero_guia_operadora,
          data_pagamento: dataPagamentoReal,
          data_emissao: guiaData.data_emissao,
          arquivo: guiaData.demonstrativo_pagamento?.arquivo || null,
          tipo_pagamento_tiss: tipoPagamentoTiss,
          data_processamento: now,
          valor_pago: Number(guiaData.valor_pago_guia) || Number(guiaData.valor_liberado_guia) || 0,
          valor_liberado: Number(guiaData.valor_liberado_guia) || 0,
          valor_tributos: valorTributos,
          valor_informado_guia: Number(guiaData.valor_informado_guia) || 0
        });'''
imp = replace_once(imp, old_payment_call, new_payment_call, 'resource payment fields')

old_demo_metadata = r'''            demonstrativo_pagamento: {
              tipo_pagamento_tiss: tipoPagamento,
              codigo_prestador_operadora: codigoPrestadorDemonstrativo || null,
              dados_bancarios: dadosBancarios,'''
new_demo_metadata = r'''            demonstrativo_pagamento: {
              tipo_pagamento_tiss: tipoPagamento,
              codigo_prestador_operadora: codigoPrestadorDemonstrativo || null,
              numero_lote: numeroLote,
              data_emissao: dataEmissao,
              arquivo: fileName,
              dados_bancarios: dadosBancarios,'''
imp = replace_once(imp, old_demo_metadata, new_demo_metadata, 'guide demonstrative metadata')

old_summary_init = r'''          tiposPagamentoTiss: [],
          observacoes: []
        };'''
new_summary_init = r'''          tiposPagamentoTiss: [],
          guiasMovimento: [],
          dataEmissaoDemonstrativo: dataEmissao,
          observacoes: []
        };'''
imp = replace_once(imp, old_summary_init, new_summary_init, 'summary movement fields')

old_summary_types = r'''        const tiposPagamentoProtocolo = [...new Set(guias.map(g => getElementText(g, 'tipoPagamento')).filter(Boolean))];
        resumo.tiposPagamentoTiss = [...new Set([...(resumo.tiposPagamentoTiss || []), ...tiposPagamentoProtocolo])];
        resumo.totalGuias += guias.length;'''
new_summary_types = r'''        const tiposPagamentoProtocolo = [...new Set(guias.map(g => getElementText(g, 'tipoPagamento')).filter(Boolean))];
        resumo.tiposPagamentoTiss = [...new Set([...(resumo.tiposPagamentoTiss || []), ...tiposPagamentoProtocolo])];
        resumo.guiasMovimento = [...new Set([
          ...(resumo.guiasMovimento || []),
          ...guias.map(g => getElementText(g, 'numeroGuiaPrestador').trim()).filter(Boolean)
        ])].sort();
        resumo.totalGuias += guias.length;'''
imp = replace_once(imp, old_summary_types, new_summary_types, 'summary guide fingerprint')

old_destructure = r'''    const { conciliacao, numeroProtocolo, numeroLote, totalGuias, valorTotalInformado, valorTotalLiberado, valorTotalGlosa, valorTotalTributos, dataPagamentoRealizada, numeroDemonstrativo, debitosCreditos, tiposPagamentoTiss, observacoes } = resumo;'''
new_destructure = r'''    const { conciliacao, numeroProtocolo, numeroLote, totalGuias, valorTotalInformado, valorTotalLiberado, valorTotalGlosa, valorTotalTributos, dataPagamentoRealizada, numeroDemonstrativo, debitosCreditos, tiposPagamentoTiss, guiasMovimento, dataEmissaoDemonstrativo, observacoes } = resumo;'''
imp = replace_once(imp, old_destructure, new_destructure, 'summary destructure')

old_current_demo = r'''      numero_lote: numeroLote,
      data_processamento: new Date().toISOString(),
      total_guias: totalGuias,'''
new_current_demo = r'''      numero_lote: numeroLote,
      data_pagamento: dataPagamentoRealizada,
      data_emissao: dataEmissaoDemonstrativo || null,
      guias_movimento: Array.isArray(guiasMovimento) ? guiasMovimento : [],
      data_processamento: new Date().toISOString(),
      total_guias: totalGuias,'''
imp = replace_once(imp, old_current_demo, new_current_demo, 'current demonstrative movement fingerprint')

# The object already had data_pagamento later; remove the duplicate later field.
old_late_date = r'''      debitos_creditos: debitosCreditos,
      data_pagamento: dataPagamentoRealizada,
      status_calculado: calcularStatusDemonstrativo'''
new_late_date = r'''      debitos_creditos: debitosCreditos,
      status_calculado: calcularStatusDemonstrativo'''
imp = replace_once(imp, old_late_date, new_late_date, 'remove duplicate data_pagamento')

imp_path.write_text(imp, encoding='utf-8')
print('Idempotency patch applied successfully.')
