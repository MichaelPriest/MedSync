const SUPPORTED_TISS_RETURN_VERSIONS = Object.freeze([
  '3.05.00',
  '4.00.00',
  '4.00.01',
  '4.01.00',
  '4.02.00',
  '4.03.00',
])

export const TISS_RETURN_VERSIONS = SUPPORTED_TISS_RETURN_VERSIONS

export const TISS_RETURN_TYPES = Object.freeze({
  ANALISE_CONTA: 'DEMONSTRATIVO_ANALISE_CONTA',
  PAGAMENTO: 'DEMONSTRATIVO_PAGAMENTO',
  RETORNO_RECURSO_GLOSA: 'RETORNO_RECURSO_GLOSA',
  STATUS_RECURSO_GLOSA: 'STATUS_RECURSO_GLOSA',
})

const XML_ENTITY_MAP = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
}

const decodeXml = (value = '') => String(value)
  .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
  .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16)))
  .replace(/&(amp|lt|gt|quot|apos);/g, (_, name) => XML_ENTITY_MAP[name] || _)
  .trim()

const normalizeVersion = (value = '') => {
  const raw = String(value).trim()
  if (!raw) return null

  const dotted = raw.match(/\b(\d{1,2})[._-](\d{1,2})[._-](\d{1,2})\b/)
  if (dotted) {
    return dotted.slice(1).map((part) => part.padStart(2, '0')).join('.')
  }

  const digits = raw.replace(/\D/g, '')
  if (digits.length === 6) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 4)}.${digits.slice(4, 6)}`
  }

  return raw
}

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const tagPattern = (tag, global = false) => new RegExp(
  `<(?:[A-Za-z_][\\w.-]*:)?${escapeRegex(tag)}\\b[^>]*>([\\s\\S]*?)<\\/(?:[A-Za-z_][\\w.-]*:)?${escapeRegex(tag)}\\s*>`,
  global ? 'gi' : 'i',
)

const extractFirst = (xml, tags = []) => {
  for (const tag of tags) {
    const match = String(xml || '').match(tagPattern(tag))
    if (match?.[1] !== undefined) return decodeXml(match[1].replace(/<[^>]+>/g, ''))
  }
  return ''
}

const extractBlocks = (xml, tags = []) => {
  const result = []
  for (const tag of tags) {
    const regex = tagPattern(tag, true)
    let match
    while ((match = regex.exec(String(xml || ''))) !== null) {
      result.push(match[1])
      if (match.index === regex.lastIndex) regex.lastIndex += 1
    }
  }
  return result
}

const parseMoney = (value) => {
  const raw = String(value ?? '').trim()
  if (!raw) return 0
  const normalized = raw.includes(',') && raw.includes('.')
    ? raw.replace(/\./g, '').replace(',', '.')
    : raw.replace(',', '.')
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : 0
}

const firstMoney = (xml, tags) => parseMoney(extractFirst(xml, tags))

const unique = (values) => [...new Set(values.filter(Boolean))]

const detectVersion = (xml) => {
  const explicit = normalizeVersion(extractFirst(xml, ['Padrao', 'padrao', 'versaoPadrao', 'versaoTISS']))
  if (SUPPORTED_TISS_RETURN_VERSIONS.includes(explicit)) return explicit

  const source = String(xml || '')
  for (const version of SUPPORTED_TISS_RETURN_VERSIONS) {
    const token = version.replace(/\./g, '[_-]')
    const digits = version.replace(/\./g, '')
    if (new RegExp(`(?:tissV?|versao)[_-]?${token}`, 'i').test(source) || source.includes(digits)) {
      return version
    }
  }

  return explicit
}

const detectType = (xml) => {
  const source = String(xml || '')
  if (/(?:<|:)demonstrativoAnaliseConta\b/i.test(source)) return TISS_RETURN_TYPES.ANALISE_CONTA
  if (/(?:<|:)demonstrativoPagamento\b/i.test(source)) return TISS_RETURN_TYPES.PAGAMENTO
  if (/(?:<|:)(?:respostaRecursoGlosa|retornoRecursoGlosa)\b/i.test(source)) return TISS_RETURN_TYPES.RETORNO_RECURSO_GLOSA
  if (/(?:<|:)(?:situacaoRecursoGlosa|statusRecursoGlosa)\b/i.test(source)) return TISS_RETURN_TYPES.STATUS_RECURSO_GLOSA
  return null
}

const normalizeGuia = (block) => ({
  numero_guia_prestador: extractFirst(block, ['numeroGuiaPrestador', 'numeroGuiaOrigem']),
  numero_guia_operadora: extractFirst(block, ['numeroGuiaOperadora']),
  numero_carteira: extractFirst(block, ['numeroCarteira']),
  valor_informado: firstMoney(block, ['valorInformadoGuia', 'valorInformado']),
  valor_processado: firstMoney(block, ['valorProcessadoGuia', 'valorProcessado']),
  valor_liberado: firstMoney(block, ['valorLiberadoGuia', 'valorLiberado']),
  valor_glosa: firstMoney(block, ['valorGlosaGuia', 'valorGlosa']),
})

const normalizeGlosaItems = (xml) => {
  const candidates = extractBlocks(xml, [
    'procedimentosRealizados',
    'procedimento',
    'itemGuia',
    'itensGuia',
    'procedimentoExecutado',
  ])

  return candidates.map((block, index) => {
    const codigoGlosa = extractFirst(block, ['codigoGlosa', 'codGlosa', 'tipoGlosa'])
    const valorGlosa = firstMoney(block, ['valorGlosa', 'valorGlosaProcedimento'])
    const codigoProcedimento = extractFirst(block, ['codigoProcedimento'])

    if (!codigoGlosa && !valorGlosa) return null

    return {
      sequencial_item: extractFirst(block, ['sequencialItem']) || String(index + 1),
      codigo_tabela: extractFirst(block, ['codigoTabela']),
      codigo_procedimento: codigoProcedimento,
      descricao_procedimento: extractFirst(block, ['descricaoProcedimento']),
      codigo_glosa: codigoGlosa,
      valor_glosa: valorGlosa,
      valor_informado: firstMoney(block, ['valorInformado', 'valorInformadoProcedimento']),
      valor_processado: firstMoney(block, ['valorProcessado', 'valorProcessadoProcedimento']),
      valor_liberado: firstMoney(block, ['valorLiberado', 'valorLiberadoProcedimento']),
    }
  }).filter(Boolean)
}

const normalizeAnaliseConta = (xml) => {
  const demonstrativos = extractBlocks(xml, ['demonstrativoAnaliseConta'])
  const scope = demonstrativos[0] || xml
  const guiaBlocks = extractBlocks(scope, ['dadosGuia', 'guia', 'guiasTISS'])
  const guias = guiaBlocks.map(normalizeGuia).filter((guia) => (
    guia.numero_guia_prestador || guia.numero_guia_operadora || guia.valor_informado || guia.valor_glosa
  ))

  const glosas = normalizeGlosaItems(scope)
  const totalInformado = firstMoney(scope, ['valorInformadoProtocolo', 'valorTotalInformado', 'valorInformado'])
  const totalProcessado = firstMoney(scope, ['valorProcessadoProtocolo', 'valorTotalProcessado', 'valorProcessado'])
  const totalLiberado = firstMoney(scope, ['valorLiberadoProtocolo', 'valorTotalLiberado', 'valorLiberado'])
  const totalGlosa = firstMoney(scope, ['valorGlosaProtocolo', 'valorTotalGlosa', 'valorGlosa'])

  return {
    numero_protocolo: extractFirst(scope, ['numeroProtocolo', 'numeroProtocoloPrestador']),
    numero_demonstrativo: extractFirst(scope, ['numeroDemonstrativoAnaliseConta', 'numeroDemonstrativo']),
    data_emissao: extractFirst(scope, ['dataEmissao', 'dataEmissaoDemonstrativo']),
    totais: {
      valor_informado: totalInformado,
      valor_processado: totalProcessado,
      valor_liberado: totalLiberado,
      valor_glosa: totalGlosa || Math.max(0, totalInformado - totalLiberado),
    },
    guias,
    glosas,
  }
}

const normalizePagamento = (xml) => {
  const demonstrativos = extractBlocks(xml, ['demonstrativoPagamento'])
  const scope = demonstrativos[0] || xml
  const loteBlocks = extractBlocks(scope, ['dadosPagamento', 'pagamento', 'dadosLote', 'loteGuias'])
  const movimentos = loteBlocks.map((block) => ({
    numero_lote: extractFirst(block, ['numeroLote', 'numeroLotePrestador']),
    numero_protocolo: extractFirst(block, ['numeroProtocolo']),
    tipo_pagamento_tiss: extractFirst(block, ['tipoPagamento']),
    data_pagamento: extractFirst(block, ['dataPagamento']),
    valor_informado: firstMoney(block, ['valorInformado', 'valorInformadoLote']),
    valor_processado: firstMoney(block, ['valorProcessado', 'valorProcessadoLote']),
    valor_liberado: firstMoney(block, ['valorLiberado', 'valorLiberadoLote', 'valorPagamento']),
    valor_glosa: firstMoney(block, ['valorGlosa', 'valorGlosaLote']),
  })).filter((item) => item.numero_lote || item.numero_protocolo || item.valor_liberado)

  const debitCreditBlocks = extractBlocks(scope, ['debitosCreditos'])
  const debitos_creditos = debitCreditBlocks.map((block) => ({
    indicador: extractFirst(block, ['indicador']),
    tipo: extractFirst(block, ['tipoDebitoCredito']),
    descricao: extractFirst(block, ['descricaoDbCr', 'descricaoDebitoCredito']),
    valor: firstMoney(block, ['valorDbCr', 'valorDebitoCredito']),
  }))

  return {
    numero_protocolo: extractFirst(scope, ['numeroProtocolo']),
    numero_demonstrativo: extractFirst(scope, ['numeroDemonstrativoPagamento', 'numeroDemonstrativo']),
    data_emissao: extractFirst(scope, ['dataEmissao', 'dataEmissaoDemonstrativo']),
    data_pagamento: extractFirst(scope, ['dataPagamento']),
    tipo_pagamento_tiss: extractFirst(scope, ['tipoPagamento']),
    totais: {
      valor_informado: firstMoney(scope, ['valorInformado', 'valorTotalInformado']),
      valor_processado: firstMoney(scope, ['valorProcessado', 'valorTotalProcessado']),
      valor_liberado: firstMoney(scope, ['valorLiberado', 'valorTotalLiberado', 'valorPagamento']),
      valor_glosa: firstMoney(scope, ['valorGlosa', 'valorTotalGlosa']),
    },
    movimentos,
    debitos_creditos,
  }
}

const normalizeResourceResponse = (xml, type) => {
  const scope = extractBlocks(xml, [
    'respostaRecursoGlosa',
    'retornoRecursoGlosa',
    'situacaoRecursoGlosa',
    'statusRecursoGlosa',
  ])[0] || xml

  const itemBlocks = extractBlocks(scope, ['itensGuia', 'itemRecurso', 'procedimento'])
  const itens = itemBlocks.map((block) => ({
    sequencial_item: extractFirst(block, ['sequencialItem']),
    codigo_glosa: extractFirst(block, ['codGlosaItem', 'codigoGlosa', 'codGlosa']),
    valor_recursado: firstMoney(block, ['valorRecursado', 'valorRecurso']),
    valor_deferido: firstMoney(block, ['valorDeferido']),
    valor_indeferido: firstMoney(block, ['valorIndeferido']),
    justificativa: extractFirst(block, ['justificativaOperadora', 'justificativaItem', 'parecer']),
    status: extractFirst(block, ['situacao', 'statusRecurso', 'situacaoRecurso']),
  })).filter((item) => item.sequencial_item || item.codigo_glosa || item.valor_recursado || item.status)

  return {
    tipo: type,
    numero_protocolo: extractFirst(scope, ['numeroProtocoloRecurso', 'numeroProtocolo', 'protocoloRecursoGlosa']),
    numero_lote: extractFirst(scope, ['numeroLote']),
    data_resposta: extractFirst(scope, ['dataResposta', 'dataProcessamento', 'dataProtocolo']),
    status: extractFirst(scope, ['situacaoRecurso', 'statusRecurso', 'situacao']),
    valor_recursado: firstMoney(scope, ['valorTotalRecursado', 'valorRecursado']),
    valor_deferido: firstMoney(scope, ['valorTotalDeferido', 'valorDeferido']),
    valor_indeferido: firstMoney(scope, ['valorTotalIndeferido', 'valorIndeferido']),
    itens,
  }
}

export const normalizeTissReturnXml = (xml, options = {}) => {
  const source = String(xml || '').trim()
  if (!source) throw new Error('XML TISS vazio.')

  const version = normalizeVersion(options.version || detectVersion(source))
  if (!SUPPORTED_TISS_RETURN_VERSIONS.includes(version)) {
    throw new Error(`Versão TISS não suportada para retorno: ${version || 'não identificada'}.`)
  }

  const type = options.type || detectType(source)
  if (!Object.values(TISS_RETURN_TYPES).includes(type)) {
    throw new Error('Tipo de retorno TISS não reconhecido.')
  }

  let payload
  if (type === TISS_RETURN_TYPES.ANALISE_CONTA) payload = normalizeAnaliseConta(source)
  else if (type === TISS_RETURN_TYPES.PAGAMENTO) payload = normalizePagamento(source)
  else payload = normalizeResourceResponse(source, type)

  const protocolos = unique([
    payload.numero_protocolo,
    ...extractBlocks(source, ['numeroProtocolo']).map((value) => decodeXml(value.replace(/<[^>]+>/g, ''))),
  ])

  return {
    versao_tiss: version,
    tipo_mensagem: type,
    numero_protocolo: payload.numero_protocolo || protocolos[0] || '',
    numero_demonstrativo: payload.numero_demonstrativo || '',
    protocolos,
    payload,
  }
}

export const detectTissReturnVersion = detectVersion
export const detectTissReturnType = detectType
