export const TISS_RETURN_VERSIONS = Object.freeze([
  '3.05.00',
  '4.00.00',
  '4.00.01',
  '4.01.00',
  '4.02.00',
  '4.03.00',
])

export const TISS_RETURN_TYPES = Object.freeze({
  ANALISE_CONTA: 'DEMONSTRATIVO_ANALISE_CONTA',
  PAGAMENTO: 'DEMONSTRATIVO_PAGAMENTO',
  RETORNO_RECURSO_GLOSA: 'RETORNO_RECURSO_GLOSA',
  STATUS_RECURSO_GLOSA: 'STATUS_RECURSO_GLOSA',
})

const XML_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

const decodeXml = (value = '') => String(value)
  .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
  .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16)))
  .replace(/&(amp|lt|gt|quot|apos);/g, (match, name) => XML_ENTITIES[name] || match)
  .trim()

const canonicalVersion = (value = '') => {
  const raw = String(value).trim()
  if (!raw) return null
  const parts = raw.match(/\b(\d{1,2})[._-](\d{1,2})[._-](\d{1,2})\b/)
  if (parts) return `${Number(parts[1])}.${parts[2].padStart(2, '0')}.${parts[3].padStart(2, '0')}`

  const digits = raw.replace(/\D/g, '')
  if (digits.length === 6) {
    return `${Number(digits.slice(0, 2))}.${digits.slice(2, 4)}.${digits.slice(4, 6)}`
  }
  return raw.replace(/^0(?=\d\.)/, '')
}

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const tagRegex = (tag, global = false) => new RegExp(
  `<(?:[A-Za-z_][\\w.-]*:)?${escapeRegex(tag)}\\b[^>]*>([\\s\\S]*?)<\\/(?:[A-Za-z_][\\w.-]*:)?${escapeRegex(tag)}\\s*>`,
  global ? 'gi' : 'i',
)

const first = (xml, tags = []) => {
  for (const tag of tags) {
    const match = String(xml || '').match(tagRegex(tag))
    if (match?.[1] !== undefined) return decodeXml(match[1].replace(/<[^>]+>/g, ''))
  }
  return ''
}

const blocks = (xml, tags = []) => {
  const result = []
  for (const tag of tags) {
    const regex = tagRegex(tag, true)
    let match
    while ((match = regex.exec(String(xml || ''))) !== null) {
      result.push(match[1])
      if (match.index === regex.lastIndex) regex.lastIndex += 1
    }
  }
  return result
}

const money = (value) => {
  const raw = String(value ?? '').trim()
  if (!raw) return 0
  const normalized = raw.includes(',') && raw.includes('.')
    ? raw.replace(/\./g, '').replace(',', '.')
    : raw.replace(',', '.')
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : 0
}
const firstMoney = (xml, tags) => money(first(xml, tags))

export const detectTissReturnVersion = (xml) => {
  const explicit = canonicalVersion(first(xml, ['Padrao', 'padrao', 'versaoPadrao', 'versaoTISS']))
  if (TISS_RETURN_VERSIONS.includes(explicit)) return explicit

  const source = String(xml || '')
  for (const version of TISS_RETURN_VERSIONS) {
    const [major, minor, patch] = version.split('.')
    const schemaToken = `${major}[_-]${minor}[_-]${patch}`
    if (new RegExp(`(?:tissV?|versao)[_-]?0?${schemaToken}`, 'i').test(source)) return version
    if (source.includes(`${major}${minor}${patch}`) || source.includes(`0${major}${minor}${patch}`)) return version
  }
  return explicit
}

export const detectTissReturnType = (xml) => {
  const source = String(xml || '')
  if (/(?:<|:)demonstrativoAnaliseConta\b/i.test(source)) return TISS_RETURN_TYPES.ANALISE_CONTA
  if (/(?:<|:)demonstrativoPagamento\b/i.test(source)) return TISS_RETURN_TYPES.PAGAMENTO
  if (/(?:<|:)(?:respostaRecursoGlosa|retornoRecursoGlosa)\b/i.test(source)) return TISS_RETURN_TYPES.RETORNO_RECURSO_GLOSA
  if (/(?:<|:)(?:situacaoRecursoGlosa|statusRecursoGlosa)\b/i.test(source)) return TISS_RETURN_TYPES.STATUS_RECURSO_GLOSA
  return null
}

const normalizeGuide = (xml) => ({
  numero_guia_prestador: first(xml, ['numeroGuiaPrestador', 'numeroGuiaOrigem']),
  numero_guia_operadora: first(xml, ['numeroGuiaOperadora']),
  numero_carteira: first(xml, ['numeroCarteira']),
  valor_informado: firstMoney(xml, ['valorInformadoGuia', 'valorInformado']),
  valor_processado: firstMoney(xml, ['valorProcessadoGuia', 'valorProcessado']),
  valor_liberado: firstMoney(xml, ['valorLiberadoGuia', 'valorLiberado']),
  valor_glosa: firstMoney(xml, ['valorGlosaGuia', 'valorGlosa']),
})

const normalizeGlosaItems = (xml) => blocks(xml, [
  'procedimentosRealizados', 'procedimento', 'itemGuia', 'itensGuia', 'procedimentoExecutado',
]).map((item, index) => {
  const codigoGlosa = first(item, ['codigoGlosa', 'codGlosa', 'tipoGlosa'])
  const valorGlosa = firstMoney(item, ['valorGlosa', 'valorGlosaProcedimento'])
  if (!codigoGlosa && !valorGlosa) return null
  return {
    sequencial_item: first(item, ['sequencialItem']) || String(index + 1),
    codigo_tabela: first(item, ['codigoTabela']),
    codigo_procedimento: first(item, ['codigoProcedimento']),
    descricao_procedimento: first(item, ['descricaoProcedimento']),
    codigo_glosa: codigoGlosa,
    valor_glosa: valorGlosa,
    valor_informado: firstMoney(item, ['valorInformado', 'valorInformadoProcedimento']),
    valor_processado: firstMoney(item, ['valorProcessado', 'valorProcessadoProcedimento']),
    valor_liberado: firstMoney(item, ['valorLiberado', 'valorLiberadoProcedimento']),
  }
}).filter(Boolean)

const normalizeAnalysis = (xml) => {
  const scope = blocks(xml, ['demonstrativoAnaliseConta'])[0] || xml
  const valorInformado = firstMoney(scope, ['valorInformadoProtocolo', 'valorTotalInformado', 'valorInformado'])
  const valorLiberado = firstMoney(scope, ['valorLiberadoProtocolo', 'valorTotalLiberado', 'valorLiberado'])
  const valorGlosa = firstMoney(scope, ['valorGlosaProtocolo', 'valorTotalGlosa', 'valorGlosa'])
  const guias = blocks(scope, ['dadosGuia', 'guia', 'guiasTISS'])
    .map(normalizeGuide)
    .filter((guia) => guia.numero_guia_prestador || guia.numero_guia_operadora || guia.valor_informado || guia.valor_glosa)

  return {
    numero_protocolo: first(scope, ['numeroProtocolo', 'numeroProtocoloPrestador']),
    numero_demonstrativo: first(scope, ['numeroDemonstrativoAnaliseConta', 'numeroDemonstrativo']),
    numero_lote: first(scope, ['numeroLote', 'numeroLotePrestador']),
    data_emissao: first(scope, ['dataEmissao', 'dataEmissaoDemonstrativo']),
    totais: {
      valor_informado: valorInformado,
      valor_processado: firstMoney(scope, ['valorProcessadoProtocolo', 'valorTotalProcessado', 'valorProcessado']),
      valor_liberado: valorLiberado,
      valor_glosa: valorGlosa || Math.max(0, valorInformado - valorLiberado),
    },
    guias,
    glosas: normalizeGlosaItems(scope),
  }
}

const normalizePayment = (xml) => {
  const scope = blocks(xml, ['demonstrativoPagamento'])[0] || xml
  const movimentos = blocks(scope, ['dadosPagamento', 'pagamento', 'dadosLote', 'loteGuias']).map((item) => ({
    numero_lote: first(item, ['numeroLote', 'numeroLotePrestador']),
    numero_protocolo: first(item, ['numeroProtocolo']),
    tipo_pagamento_tiss: first(item, ['tipoPagamento']),
    data_pagamento: first(item, ['dataPagamento']),
    valor_informado: firstMoney(item, ['valorInformado', 'valorInformadoLote']),
    valor_processado: firstMoney(item, ['valorProcessado', 'valorProcessadoLote']),
    valor_liberado: firstMoney(item, ['valorLiberado', 'valorLiberadoLote', 'valorPagamento']),
    valor_glosa: firstMoney(item, ['valorGlosa', 'valorGlosaLote']),
  })).filter((item) => item.numero_lote || item.numero_protocolo || item.valor_liberado)

  const debitos_creditos = blocks(scope, ['debitosCreditos']).map((item) => ({
    indicador: first(item, ['indicador']),
    tipo: first(item, ['tipoDebitoCredito']),
    descricao: first(item, ['descricaoDbCr', 'descricaoDebitoCredito']),
    valor: firstMoney(item, ['valorDbCr', 'valorDebitoCredito']),
  }))

  return {
    numero_protocolo: first(scope, ['numeroProtocolo']),
    numero_demonstrativo: first(scope, ['numeroDemonstrativoPagamento', 'numeroDemonstrativo']),
    data_emissao: first(scope, ['dataEmissao', 'dataEmissaoDemonstrativo']),
    data_pagamento: first(scope, ['dataPagamento']),
    tipo_pagamento_tiss: first(scope, ['tipoPagamento']),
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

const normalizeResource = (xml, type) => {
  const scope = blocks(xml, [
    'respostaRecursoGlosa', 'retornoRecursoGlosa', 'situacaoRecursoGlosa', 'statusRecursoGlosa',
  ])[0] || xml
  const itens = blocks(scope, ['itensGuia', 'itemRecurso', 'procedimento']).map((item) => ({
    sequencial_item: first(item, ['sequencialItem']),
    codigo_glosa: first(item, ['codGlosaItem', 'codigoGlosa', 'codGlosa']),
    valor_recursado: firstMoney(item, ['valorRecursado', 'valorRecurso']),
    valor_deferido: firstMoney(item, ['valorDeferido']),
    valor_indeferido: firstMoney(item, ['valorIndeferido']),
    justificativa: first(item, ['justificativaOperadora', 'justificativaItem', 'parecer']),
    status: first(item, ['situacao', 'statusRecurso', 'situacaoRecurso']),
  })).filter((item) => item.sequencial_item || item.codigo_glosa || item.valor_recursado || item.status)

  return {
    tipo: type,
    numero_protocolo: first(scope, ['numeroProtocoloRecurso', 'numeroProtocolo', 'protocoloRecursoGlosa']),
    numero_lote: first(scope, ['numeroLote']),
    data_resposta: first(scope, ['dataResposta', 'dataProcessamento', 'dataProtocolo']),
    status: first(scope, ['situacaoRecurso', 'statusRecurso', 'situacao']),
    valor_recursado: firstMoney(scope, ['valorTotalRecursado', 'valorRecursado']),
    valor_deferido: firstMoney(scope, ['valorTotalDeferido', 'valorDeferido']),
    valor_indeferido: firstMoney(scope, ['valorTotalIndeferido', 'valorIndeferido']),
    itens,
  }
}

export const normalizeTissReturnXml = (xml, options = {}) => {
  const source = String(xml || '').trim()
  if (!source) throw new Error('XML TISS vazio.')

  const version = canonicalVersion(options.version || detectTissReturnVersion(source) || '')
  if (!version || !TISS_RETURN_VERSIONS.includes(version)) {
    throw new Error(`Versão TISS não suportada para retorno: ${version || 'não identificada'}.`)
  }

  const type = options.type || detectTissReturnType(source)
  if (!type || !Object.values(TISS_RETURN_TYPES).includes(type)) throw new Error('Tipo de retorno TISS não reconhecido.')

  const payload = type === TISS_RETURN_TYPES.ANALISE_CONTA
    ? normalizeAnalysis(source)
    : type === TISS_RETURN_TYPES.PAGAMENTO
      ? normalizePayment(source)
      : normalizeResource(source, type)

  const protocolos = [...new Set([
    payload.numero_protocolo,
    ...blocks(source, ['numeroProtocolo']).map((value) => decodeXml(value.replace(/<[^>]+>/g, ''))),
  ].filter(Boolean))]

  return {
    versao_tiss: version,
    tipo_mensagem: type,
    numero_protocolo: payload.numero_protocolo || protocolos[0] || '',
    numero_demonstrativo: payload.numero_demonstrativo || '',
    protocolos,
    payload,
  }
}
