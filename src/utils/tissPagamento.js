export const TIPO_PAGAMENTO_TISS = Object.freeze({
  PRODUCAO_MEDICA: '1',
  RECURSO_GLOSA: '2'
})

export const normalizarIdentificadorTiss = (valor) => String(valor ?? '')
  .trim()
  .replace(/^0+(?=\d)/, '')

export const classificarTipoPagamentoTiss = (tipo) => {
  const codigo = String(tipo ?? '').trim()
  if (codigo === TIPO_PAGAMENTO_TISS.PRODUCAO_MEDICA) {
    return { codigo, chave: 'producao_medica', label: 'Produção Médica', ehRecurso: false }
  }
  if (codigo === TIPO_PAGAMENTO_TISS.RECURSO_GLOSA) {
    return { codigo, chave: 'recurso_glosa', label: 'Recurso de Glosa', ehRecurso: true }
  }
  return { codigo, chave: 'desconhecido', label: 'Não identificado', ehRecurso: false }
}

export const obterDataEmissaoNotaFiscal = (conciliacao) => {
  const metadata = conciliacao?.metadata || {}
  const nota = metadata?.nota_fiscal || conciliacao?.nota_fiscal || null
  if (nota && typeof nota === 'object') {
    return nota.data_emissao || nota.dataEmissao || nota.emissao || null
  }
  return metadata?.nota_fiscal_data || conciliacao?.nota_fiscal_data || null
}

export const normalizarDataISO = (valor) => {
  if (!valor) return null
  const texto = String(valor).trim()
  if (!texto) return null
  const data = new Date(texto.includes('T') ? texto : `${texto}T00:00:00`)
  return Number.isNaN(data.getTime()) ? null : data
}

export const dataDentroPeriodo = (valor, inicio, fim) => {
  const data = normalizarDataISO(valor)
  if (!data) return false
  const dataInicio = normalizarDataISO(inicio)
  const dataFim = normalizarDataISO(fim)
  if (dataInicio && data < dataInicio) return false
  if (dataFim) {
    const limiteFim = new Date(dataFim)
    limiteFim.setHours(23, 59, 59, 999)
    if (data > limiteFim) return false
  }
  return true
}

const ehPagamentoRecurso = (item = {}) => {
  const tipo = String(item?.tipo_pagamento_tiss || item?.tipoPagamentoTiss || '').trim()
  if (tipo === TIPO_PAGAMENTO_TISS.RECURSO_GLOSA) return true
  const tipos = Array.isArray(item?.tipos_pagamento_tiss) ? item.tipos_pagamento_tiss.map(String) : []
  return tipos.includes(TIPO_PAGAMENTO_TISS.RECURSO_GLOSA)
}

export const obterValorPagoRecursoConciliacao = (conciliacao = {}) => {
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

export const calcularSaldoReceber = ({
  valorApresentado = 0,
  valorPagoBruto = 0,
  valorPagoRecurso = 0,
  valorGlosaAceita = 0,
  valorRecursado = 0
} = {}) => {
  const pagoTotal = Math.max(0, Number(valorPagoBruto || 0))
  const pagoRecurso = Math.min(pagoTotal, Math.max(0, Number(valorPagoRecurso || 0)))
  const pagoProducao = Math.max(0, pagoTotal - pagoRecurso)

  return Math.max(
    0,
    Number(valorApresentado || 0)
      - pagoProducao
      - Number(valorGlosaAceita || 0)
      - Number(valorRecursado || 0)
  )
}

const adicionarMapa = (mapa, chave, conciliacao) => {
  const normalizada = normalizarIdentificadorTiss(chave)
  if (!normalizada || !conciliacao) return
  const atual = mapa.get(normalizada) || []
  if (!atual.some(item => String(item.id) === String(conciliacao.id))) atual.push(conciliacao)
  mapa.set(normalizada, atual)
}

export const criarIndicesPagamentoTiss = (conciliacoes = [], guias = []) => {
  const porId = new Map((conciliacoes || []).map(c => [String(c.id), c]))
  const porProtocolo = new Map()
  const porLote = new Map()
  const porGuiaPrestador = new Map()
  const porGuiaOperadora = new Map()
  const porCarteira = new Map()

  for (const conciliacao of conciliacoes || []) {
    adicionarMapa(porProtocolo, conciliacao?.protocolo, conciliacao)
    adicionarMapa(porLote, conciliacao?.numero_lote, conciliacao)
  }

  for (const guia of guias || []) {
    const conciliacao = porId.get(String(guia?.conciliacao_id))
    if (!conciliacao) continue
    adicionarMapa(porGuiaPrestador, guia?.numero_guia_prestador, conciliacao)
    adicionarMapa(porGuiaOperadora, guia?.numero_guia_operadora, conciliacao)
    adicionarMapa(porCarteira, guia?.numero_carteira, conciliacao)
  }

  return { porId, porProtocolo, porLote, porGuiaPrestador, porGuiaOperadora, porCarteira }
}

const candidatosUnicosPorGuias = (guias = [], indices) => {
  const candidatos = new Map()
  for (const guia of guias || []) {
    const chaves = [
      [indices.porGuiaPrestador, guia?.numeroGuiaPrestador ?? guia?.numero_guia_prestador],
      [indices.porGuiaOperadora, guia?.numeroGuiaOperadora ?? guia?.numero_guia_operadora]
    ]
    for (const [mapa, chave] of chaves) {
      const normalizada = normalizarIdentificadorTiss(chave)
      if (!normalizada) continue
      for (const conciliacao of mapa.get(normalizada) || []) {
        candidatos.set(String(conciliacao.id), conciliacao)
      }
    }
  }
  return [...candidatos.values()]
}

const unico = (lista = []) => lista.length === 1 ? lista[0] : null

export const localizarConciliacaoPagamentoTiss = ({
  tipoPagamento,
  numeroProtocolo,
  numeroLote,
  guias = [],
  indices
} = {}) => {
  if (!indices) return { conciliacao: null, criterio: 'sem_indices' }

  const tipo = classificarTipoPagamentoTiss(tipoPagamento)
  const protocolo = normalizarIdentificadorTiss(numeroProtocolo)
  const lote = normalizarIdentificadorTiss(numeroLote)
  const porGuia = candidatosUnicosPorGuias(guias, indices)
  const porLote = lote ? (indices.porLote.get(lote) || []) : []
  const porProtocolo = protocolo ? (indices.porProtocolo.get(protocolo) || []) : []

  // TISS 4.01.00: tipoPagamento=2 identifica Recurso de Glosa. Nesse caso
  // o protocolo do demonstrativo pode ser o protocolo do recurso, diferente
  // do protocolo de faturamento. Por isso guia/lote têm precedência.
  if (tipo.ehRecurso) {
    const guiaUnica = unico(porGuia)
    if (guiaUnica) return { conciliacao: guiaUnica, criterio: 'guia_recurso', tipo }
    const loteUnico = unico(porLote)
    if (loteUnico) return { conciliacao: loteUnico, criterio: 'lote_recurso', tipo }
    const protocoloUnico = unico(porProtocolo)
    if (protocoloUnico) return { conciliacao: protocoloUnico, criterio: 'protocolo_recurso_fallback', tipo }
    return { conciliacao: null, criterio: 'recurso_nao_localizado', tipo, candidatos: { porGuia, porLote, porProtocolo } }
  }

  const protocoloUnico = unico(porProtocolo)
  if (protocoloUnico) return { conciliacao: protocoloUnico, criterio: 'protocolo_producao', tipo }
  const loteUnico = unico(porLote)
  if (loteUnico) return { conciliacao: loteUnico, criterio: 'lote_producao_fallback', tipo }
  const guiaUnica = unico(porGuia)
  if (guiaUnica) return { conciliacao: guiaUnica, criterio: 'guia_producao_fallback', tipo }

  return { conciliacao: null, criterio: 'producao_nao_localizada', tipo, candidatos: { porGuia, porLote, porProtocolo } }
}

const chavePagamentoRecurso = (pagamento = {}) => [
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

  // A tela de recebimento de recurso já pode ter incorporado o deferimento
  // ao valor_pago_guia. Retiramos essa parcela para obter a base de produção
  // e substituímos pelo valor de recurso efetivamente confirmado em pagamento.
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
    pagamentosRecurso
  }
}

export const obterChaveBeneficiario = (guia) => {
  const carteira = String(guia?.numero_carteira || '').trim()
  if (carteira) return carteira
  const nome = String(guia?.nome_beneficiario || '').trim().toUpperCase()
  if (nome) return `SEM_CARTEIRA:${nome}`
  const referencia = guia?.id || guia?.numero_guia_prestador || guia?.numero_guia_operadora || 'DESCONHECIDO'
  return `SEM_IDENTIFICACAO:${referencia}`
}
