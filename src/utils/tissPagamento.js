export const TIPO_PAGAMENTO_TISS = Object.freeze({
  PRODUCAO_MEDICA: '1',
  RECURSO_GLOSA: '2'
})

export const normalizarIdentificadorTiss = (valor) => String(valor ?? '')
  .trim()
  .replace(/^0+(?=\d)/, '')

export const normalizarLoteTiss = (valor) => {
  const texto = String(valor ?? '').trim()
  if (!texto) return ''
  const sufixoNumerico = texto.match(/(\d+)\s*$/)?.[1]
  return normalizarIdentificadorTiss(sufixoNumerico || texto)
}

export const normalizarCodigoPrestadorTiss = (valor) => {
  const texto = String(valor ?? '').trim()
  if (!texto) return ''
  const somenteNumeros = texto.replace(/\D/g, '')
  return somenteNumeros
    ? normalizarIdentificadorTiss(somenteNumeros)
    : texto.toUpperCase()
}

export const extrairCodigosPrestador = (valor) => {
  if (Array.isArray(valor)) {
    return [...new Set(valor.flatMap(extrairCodigosPrestador).filter(Boolean))]
  }
  return [...new Set(
    String(valor ?? '')
      .split(/[,;|\s/]+/)
      .map(normalizarCodigoPrestadorTiss)
      .filter(Boolean)
  )]
}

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
  const notas = [metadata?.nota_fiscal, metadata?.notaFiscal, conciliacao?.nota_fiscal]
    .flatMap((nota) => Array.isArray(nota) ? nota : [nota])
    .filter(Boolean)

  for (const nota of notas) {
    if (nota && typeof nota === 'object') {
      const data = nota.data_emissao || nota.dataEmissao || nota.emissao || nota.data_emissao_nf || nota.dataEmissaoNotaFiscal || nota.data
      if (data && String(data).trim()) return String(data).trim()
    }
  }

  const candidatos = [
    metadata?.nota_fiscal_data,
    metadata?.data_emissao_nota_fiscal,
    metadata?.data_emissao_nf,
    metadata?.nf_data_emissao,
    conciliacao?.nota_fiscal_data,
    conciliacao?.data_emissao_nota_fiscal,
    conciliacao?.data_emissao_nf
  ]
  const encontrado = candidatos.find((valor) => valor && String(valor).trim())
  return encontrado ? String(encontrado).trim() : null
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

const obterGuiasMovimentoPagamento = (item = {}) => {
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

const adicionarMapa = (mapa, chave, conciliacao, normalizador = normalizarIdentificadorTiss) => {
  const normalizada = normalizador(chave)
  if (!normalizada || !conciliacao) return
  const atual = mapa.get(normalizada) || []
  if (!atual.some(item => String(item.id) === String(conciliacao.id))) atual.push(conciliacao)
  mapa.set(normalizada, atual)
}

const adicionarMapaComposto = (mapa, partes, conciliacao) => {
  if (partes.some(parte => !String(parte ?? '').trim()) || !conciliacao) return
  const chave = partes.join('|')
  const atual = mapa.get(chave) || []
  if (!atual.some(item => String(item.id) === String(conciliacao.id))) atual.push(conciliacao)
  mapa.set(chave, atual)
}

const obterLotesConciliacao = (conciliacao = {}) => [
  conciliacao?.numero_lote,
  conciliacao?.metadata?.numero_lote,
  conciliacao?.metadata?.lote,
  conciliacao?.metadata?.xml_processado?.numero_lote,
  conciliacao?.metadata?.pre_nota,
  conciliacao?.metadata?.preNota
].map(normalizarLoteTiss).filter(Boolean)

const obterProtocolosConciliacao = (conciliacao = {}) => {
  const protocolosMetadata = Array.isArray(conciliacao?.metadata?.protocolos)
    ? conciliacao.metadata.protocolos.map(item => item?.numero)
    : []
  return [
    conciliacao?.protocolo,
    conciliacao?.numero_protocolo,
    conciliacao?.metadata?.protocolo,
    conciliacao?.metadata?.numero_protocolo,
    conciliacao?.metadata?.xml_processado?.numero_protocolo,
    ...protocolosMetadata
  ].map(normalizarIdentificadorTiss).filter(Boolean)
}

export const criarIndicesPagamentoTiss = (conciliacoes = [], guias = [], associacoesPrestador = []) => {
  const porId = new Map((conciliacoes || []).map(c => [String(c.id), c]))
  const porProtocolo = new Map()
  const porLote = new Map()
  const porLoteConvenio = new Map()
  const porGuiaPrestador = new Map()
  const porGuiaOperadora = new Map()
  const porCarteira = new Map()
  const codigosPrestadorPorConvenioUnidade = new Map()

  for (const associacao of associacoesPrestador || []) {
    const chave = `${associacao?.convenio_id || ''}|${associacao?.unidade_id || ''}`
    if (chave === '|') continue
    const codigos = extrairCodigosPrestador(associacao?.codigo_prestador)
    if (!codigos.length) continue
    const atual = codigosPrestadorPorConvenioUnidade.get(chave) || new Set()
    codigos.forEach(codigo => atual.add(codigo))
    codigosPrestadorPorConvenioUnidade.set(chave, atual)
  }

  for (const conciliacao of conciliacoes || []) {
    for (const protocolo of obterProtocolosConciliacao(conciliacao)) {
      adicionarMapa(porProtocolo, protocolo, conciliacao)
    }
    for (const lote of obterLotesConciliacao(conciliacao)) {
      adicionarMapa(porLote, lote, conciliacao, normalizarLoteTiss)
      if (conciliacao?.convenio_id) {
        adicionarMapaComposto(porLoteConvenio, [String(conciliacao.convenio_id), lote], conciliacao)
      }
    }
  }

  for (const guia of guias || []) {
    const conciliacao = porId.get(String(guia?.conciliacao_id))
    if (!conciliacao) continue
    adicionarMapa(porGuiaPrestador, guia?.numero_guia_prestador, conciliacao)
    adicionarMapa(porGuiaOperadora, guia?.numero_guia_operadora, conciliacao)
    adicionarMapa(porCarteira, guia?.numero_carteira, conciliacao)
  }

  return {
    porId,
    porProtocolo,
    porLote,
    porLoteConvenio,
    porGuiaPrestador,
    porGuiaOperadora,
    porCarteira,
    codigosPrestadorPorConvenioUnidade
  }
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

const filtrarPorCodigoPrestador = (candidatos = [], codigoPrestador, indices) => {
  const codigo = normalizarCodigoPrestadorTiss(codigoPrestador)
  if (!codigo) return { compativeis: [], comCadastro: [], codigo: '' }
  const compativeis = []
  const comCadastro = []
  for (const conciliacao of candidatos) {
    const chave = `${conciliacao?.convenio_id || ''}|${conciliacao?.unidade_id || ''}`
    const codigos = indices.codigosPrestadorPorConvenioUnidade.get(chave) || new Set()
    if (codigos.size > 0) comCadastro.push(conciliacao)
    if (codigos.has(codigo)) compativeis.push(conciliacao)
  }
  return { compativeis, comCadastro, codigo }
}

const intersectarCandidatos = (a = [], b = []) => {
  const idsB = new Set(b.map(item => String(item.id)))
  return a.filter(item => idsB.has(String(item.id)))
}

export const localizarConciliacaoPagamentoTiss = ({
  tipoPagamento,
  numeroProtocolo,
  numeroLote,
  convenioId,
  codigoPrestador,
  guias = [],
  indices
} = {}) => {
  if (!indices) return { conciliacao: null, criterio: 'sem_indices' }

  const tipo = classificarTipoPagamentoTiss(tipoPagamento)
  const protocolo = normalizarIdentificadorTiss(numeroProtocolo)
  const lote = normalizarLoteTiss(numeroLote)
  const porGuia = candidatosUnicosPorGuias(guias, indices)
  const porLote = lote ? (indices.porLote.get(lote) || []) : []
  const porLoteConvenio = lote && convenioId
    ? (indices.porLoteConvenio.get(`${String(convenioId)}|${lote}`) || [])
    : porLote
  const porProtocolo = protocolo ? (indices.porProtocolo.get(protocolo) || []) : []
  const prestador = filtrarPorCodigoPrestador(porLoteConvenio, codigoPrestador, indices)

  // TISS 4.01.00: tipoPagamento=2 identifica Recurso de Glosa. O protocolo
  // do demonstrativo pode ser o protocolo do recurso e não o do faturamento.
  // Regra principal: lote normalizado + convênio + código(s) do prestador.
  if (tipo.ehRecurso) {
    const prestadorUnico = unico(prestador.compativeis)
    if (prestadorUnico) {
      const confirmacaoGuia = intersectarCandidatos(prestador.compativeis, porGuia)
      if (confirmacaoGuia.length === 1) {
        return { conciliacao: confirmacaoGuia[0], criterio: 'lote_convenio_prestador_guia', tipo }
      }
      return { conciliacao: prestadorUnico, criterio: 'lote_convenio_prestador', tipo }
    }

    if (prestador.compativeis.length > 1) {
      const confirmacaoGuia = intersectarCandidatos(prestador.compativeis, porGuia)
      const confirmado = unico(confirmacaoGuia)
      if (confirmado) return { conciliacao: confirmado, criterio: 'lote_convenio_prestador_guia', tipo }
    }

    // Convênio + lote é suficiente quando identifica uma única conciliação.
    // O código do prestador continua sendo usado para validar/desempatar quando há
    // múltiplas unidades; se o alias ainda não estiver cadastrado, mantemos o vínculo
    // único e sinalizamos a divergência para auditoria em vez de perder o pagamento.
    const loteConvenioUnico = unico(porLoteConvenio)
    if (loteConvenioUnico) {
      const confirmacaoGuia = intersectarCandidatos([loteConvenioUnico], porGuia)
      const codigoDivergente = prestador.comCadastro.length > 0 && prestador.compativeis.length === 0
      return {
        conciliacao: loteConvenioUnico,
        criterio: codigoDivergente
          ? (confirmacaoGuia.length === 1 ? 'lote_convenio_guia_codigo_divergente' : 'lote_convenio_unico_codigo_nao_cadastrado')
          : (confirmacaoGuia.length === 1 ? 'lote_convenio_guia' : 'lote_convenio_sem_codigo_prestador'),
        tipo,
        alerta: codigoDivergente ? 'codigo_prestador_divergente' : null
      }
    }

    const guiaNoConvenio = convenioId
      ? porGuia.filter(item => String(item?.convenio_id) === String(convenioId))
      : porGuia
    const guiaUnica = unico(guiaNoConvenio)
    if (guiaUnica) return { conciliacao: guiaUnica, criterio: 'guia_recurso_fallback', tipo }

    const protocoloNoConvenio = convenioId
      ? porProtocolo.filter(item => String(item?.convenio_id) === String(convenioId))
      : porProtocolo
    const protocoloUnico = unico(protocoloNoConvenio)
    if (protocoloUnico) return { conciliacao: protocoloUnico, criterio: 'protocolo_recurso_fallback', tipo }

    return {
      conciliacao: null,
      criterio: prestador.comCadastro.length > 0 ? 'codigo_prestador_divergente' : 'recurso_nao_localizado',
      tipo,
      candidatos: { porGuia, porLote, porLoteConvenio, porProtocolo, prestador: prestador.compativeis }
    }
  }

  const protocoloNoConvenio = convenioId
    ? porProtocolo.filter(item => String(item?.convenio_id) === String(convenioId))
    : porProtocolo
  const protocoloUnico = unico(protocoloNoConvenio)
  if (protocoloUnico) return { conciliacao: protocoloUnico, criterio: 'protocolo_producao', tipo }

  const prestadorUnico = unico(prestador.compativeis)
  if (prestadorUnico) return { conciliacao: prestadorUnico, criterio: 'lote_convenio_prestador_producao', tipo }
  const loteConvenioUnico = unico(porLoteConvenio)
  if (loteConvenioUnico) return { conciliacao: loteConvenioUnico, criterio: 'lote_convenio_producao_fallback', tipo }
  const guiaUnica = unico(porGuia)
  if (guiaUnica) return { conciliacao: guiaUnica, criterio: 'guia_producao_fallback', tipo }

  return { conciliacao: null, criterio: 'producao_nao_localizada', tipo, candidatos: { porGuia, porLote, porLoteConvenio, porProtocolo } }
}

const chavePagamentoRecurso = (pagamento = {}) => {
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
