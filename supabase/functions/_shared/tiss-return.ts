export const SUPPORTED_TISS_RETURN_VERSIONS = Object.freeze([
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

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
}

const decodeXml = (value = '') => String(value)
  .replace(/&#(\d+);/g, (_match, code) => String.fromCodePoint(Number(code)))
  .replace(/&#x([0-9a-f]+);/gi, (_match, code) => String.fromCodePoint(Number.parseInt(code, 16)))
  .replace(/&(amp|lt|gt|quot|apos);/g, (match, name) => ENTITIES[name] || match)
  .trim()

const escapeRegex = (value: string) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const tagPattern = (tag: string, global = false) => new RegExp(
  `<(?:[A-Za-z_][\\w.-]*:)?${escapeRegex(tag)}\\b[^>]*>([\\s\\S]*?)<\\/(?:[A-Za-z_][\\w.-]*:)?${escapeRegex(tag)}\\s*>`,
  global ? 'gi' : 'i',
)

const extractFirst = (xml: string, tags: string[]) => {
  for (const tag of tags) {
    const match = String(xml || '').match(tagPattern(tag))
    if (match?.[1] !== undefined) return decodeXml(match[1].replace(/<[^>]+>/g, ''))
  }
  return ''
}

const extractBlocks = (xml: string, tags: string[]) => {
  const result: string[] = []
  for (const tag of tags) {
    const regex = tagPattern(tag, true)
    let match: RegExpExecArray | null
    while ((match = regex.exec(String(xml || ''))) !== null) {
      result.push(match[1])
      if (match.index === regex.lastIndex) regex.lastIndex += 1
    }
  }
  return result
}

const parseMoney = (value: unknown) => {
  const raw = String(value ?? '').trim()
  if (!raw) return 0
  const normalized = raw.includes(',') && raw.includes('.')
    ? raw.replace(/\./g, '').replace(',', '.')
    : raw.replace(',', '.')
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : 0
}

const firstMoney = (xml: string, tags: string[]) => parseMoney(extractFirst(xml, tags))
const unique = (values: string[]) => [...new Set(values.filter(Boolean))]

const normalizeVersion = (value = '') => {
  const raw = String(value).trim()
  if (!raw) return null
  const dotted = raw.match(/\b(\d{1,2})[._-](\d{1,2})[._-](\d{1,2})\b/)
  if (dotted) return dotted.slice(1).map((part) => part.padStart(2, '0')).join('.')
  const digits = raw.replace(/\D/g, '')
  if (digits.length === 6) return `${digits.slice(0, 2)}.${digits.slice(2, 4)}.${digits.slice(4, 6)}`
  return raw
}

export const detectTissReturnVersion = (xml: string) => {
  const explicit = normalizeVersion(extractFirst(xml, ['Padrao', 'padrao', 'versaoPadrao', 'versaoTISS']))
  if (explicit && SUPPORTED_TISS_RETURN_VERSIONS.includes(explicit)) return explicit

  const source = String(xml || '')
  for (const version of SUPPORTED_TISS_RETURN_VERSIONS) {
    const token = version.replace(/\./g, '[_-]')
    const digits = version.replace(/\./g, '')
    if (new RegExp(`(?:tissV?|versao)[_-]?${token}`, 'i').test(source) || source.includes(digits)) return version
  }
  return explicit
}

export const detectTissReturnType = (xml: string) => {
  const source = String(xml || '')
  if (/(?:<|:)demonstrativoAnaliseConta\b/i.test(source)) return TISS_RETURN_TYPES.ANALISE_CONTA
  if (/(?:<|:)demonstrativoPagamento\b/i.test(source)) return TISS_RETURN_TYPES.PAGAMENTO
  if (/(?:<|:)(?:respostaRecursoGlosa|retornoRecursoGlosa)\b/i.test(source)) return TISS_RETURN_TYPES.RETORNO_RECURSO_GLOSA
  if (/(?:<|:)(?:situacaoRecursoGlosa|statusRecursoGlosa)\b/i.test(source)) return TISS_RETURN_TYPES.STATUS_RECURSO_GLOSA
  return null
}

const normalizeGuia = (block: string) => ({
  numero_guia_prestador: extractFirst(block, ['numeroGuiaPrestador', 'numeroGuiaOrigem']),
  numero_guia_operadora: extractFirst(block, ['numeroGuiaOperadora']),
  numero_carteira: extractFirst(block, ['numeroCarteira']),
  valor_informado: firstMoney(block, ['valorInformadoGuia', 'valorInformado']),
  valor_processado: firstMoney(block, ['valorProcessadoGuia', 'valorProcessado']),
  valor_liberado: firstMoney(block, ['valorLiberadoGuia', 'valorLiberado']),
  valor_glosa: firstMoney(block, ['valorGlosaGuia', 'valorGlosa']),
})

const normalizeGlosaItems = (xml: string) => extractBlocks(xml, [
  'procedimentosRealizados',
  'procedimento',
  'itemGuia',
  'itensGuia',
  'procedimentoExecutado',
]).map((block, index) => {
  const codigoGlosa = extractFirst(block, ['codigoGlosa', 'codGlosa', 'tipoGlosa'])
  const valorGlosa = firstMoney(block, ['valorGlosa', 'valorGlosaProcedimento'])
  if (!codigoGlosa && !valorGlosa) return null
  return {
    sequencial_item: extractFirst(block, ['sequencialItem']) || String(index + 1),
    codigo_tabela: extractFirst(block, ['codigoTabela']),
    codigo_procedimento: extractFirst(block, ['codigoProcedimento']),
    descricao_procedimento: extractFirst(block, ['descricaoProcedimento']),
    codigo_glosa: codigoGlosa,
    valor_glosa: valorGlosa,
    valor_informado: firstMoney(block, ['valorInformado', 'valorInformadoProcedimento']),
    valor_processado: firstMoney(block, ['valorProcessado', 'valorProcessadoProcedimento']),
    valor_liberado: firstMoney(block, ['valorLiberado', 'valorLiberadoProcedimento']),
  }
}).filter(Boolean)

const normalizeAnaliseConta = (xml: string) => {
  const scope = extractBlocks(xml, ['demonstrativoAnaliseConta'])[0] || xml
  const guiaBlocks = extractBlocks(scope, ['dadosGuia', 'guia', 'guiasTISS'])
  const guias = guiaBlocks.map(normalizeGuia).filter((guia) => (
    guia.numero_guia_prestador || guia.numero_guia_operadora || guia.valor_informado || guia.valor_glosa
  ))
  const valorInformado = firstMoney(scope, ['valorInformadoProtocolo', 'valorTotalInformado', 'valorInformado'])
  const valorLiberado = firstMoney(scope, ['valorLiberadoProtocolo', 'valorTotalLiberado', 'valorLiberado'])
  const valorGlosa = firstMoney(scope, ['valorGlosaProtocolo', 'valorTotalGlosa', 'valorGlosa'])

  return {
    numero_protocolo: extractFirst(scope, ['numeroProtocolo', 'numeroProtocoloPrestador']),
    numero_demonstrativo: extractFirst(scope, ['numeroDemonstrativoAnaliseConta', 'numeroDemonstrativo']),
    data_emissao: extractFirst(scope, ['dataEmissao', 'dataEmissaoDemonstrativo']),
    numero_lote: extractFirst(scope, ['numeroLote', 'numeroLotePrestador']),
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

const normalizePagamento = (xml: string) => {
  const scope = extractBlocks(xml, ['demonstrativoPagamento'])[0] || xml
  const movimentos = extractBlocks(scope, ['dadosPagamento', 'pagamento', 'dadosLote', 'loteGuias']).map((block) => ({
    numero_lote: extractFirst(block, ['numeroLote', 'numeroLotePrestador']),
    numero_protocolo: extractFirst(block, ['numeroProtocolo']),
    tipo_pagamento_tiss: extractFirst(block, ['tipoPagamento']),
    data_pagamento: extractFirst(block, ['dataPagamento']),
    valor_informado: firstMoney(block, ['valorInformado', 'valorInformadoLote']),
    valor_processado: firstMoney(block, ['valorProcessado', 'valorProcessadoLote']),
    valor_liberado: firstMoney(block, ['valorLiberado', 'valorLiberadoLote', 'valorPagamento']),
    valor_glosa: firstMoney(block, ['valorGlosa', 'valorGlosaLote']),
  })).filter((item) => item.numero_lote || item.numero_protocolo || item.valor_liberado)

  const debitos_creditos = extractBlocks(scope, ['debitosCreditos']).map((block) => ({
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

const normalizeResourceResponse = (xml: string, type: string) => {
  const scope = extractBlocks(xml, [
    'respostaRecursoGlosa',
    'retornoRecursoGlosa',
    'situacaoRecursoGlosa',
    'statusRecursoGlosa',
  ])[0] || xml

  const itens = extractBlocks(scope, ['itensGuia', 'itemRecurso', 'procedimento']).map((block) => ({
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

export function normalizeTissReturnXml(xml: string, options: { version?: string | null; type?: string | null } = {}) {
  const source = String(xml || '').trim()
  if (!source) throw new Error('XML TISS vazio.')

  const version = normalizeVersion(options.version || detectTissReturnVersion(source) || '')
  if (!version || !SUPPORTED_TISS_RETURN_VERSIONS.includes(version)) {
    throw new Error(`Versão TISS não suportada para retorno: ${version || 'não identificada'}.`)
  }

  const type = options.type || detectTissReturnType(source)
  if (!type || !Object.values(TISS_RETURN_TYPES).includes(type)) throw new Error('Tipo de retorno TISS não reconhecido.')

  let payload: any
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
