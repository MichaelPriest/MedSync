const VERSION_DEFINITIONS = [
  {
    version: '3.05.00',
    aliases: ['03.05.00', '3.05.00', '3_05_00', '03_05_00'],
    ansCommunicationCode: '030500',
    schemaToken: 'V3_05_00',
    schemaVersion: '3.05.00',
    xsdFiles: [
      'tissSimpleTypesV3_04_02.xsd',
      'tissComplexTypesV3_04_02.xsd',
      'tissGuiasV3_05_00.xsd',
      'tissV3_05_00.xsd',
      'tissWebServicesV3_05_00.xsd',
      'tissAssinaturaDigital_v1.01.xsd',
      'xmldsig-core-schema.xsd',
    ],
    wsdlToken: 'V3_05_00',
    generation: 3,
  },
  {
    version: '4.00.00',
    aliases: ['04.00.00', '4.00.00', '4_00_00', '04_00_00'],
    ansCommunicationCode: '040000',
    schemaToken: 'V4_00_00',
    schemaVersion: '4.00.00',
    xsdFiles: [
      'tissSimpleTypesV4_00_00.xsd',
      'tissComplexTypesV4_00_00.xsd',
      'tissGuiasV4_00_00.xsd',
      'tissV4_00_00.xsd',
      'tissWebServicesV4_00_00.xsd',
      'tissAssinaturaDigital_v1.01.xsd',
      'xmldsig-core-schema.xsd',
    ],
    wsdlToken: 'V4_00_00',
    generation: 4,
  },
  {
    version: '4.00.01',
    aliases: ['04.00.01', '4.00.01', '4_00_01', '04_00_01'],
    ansCommunicationCode: '040001',
    schemaToken: 'V4_00_01',
    schemaVersion: '4.00.01',
    xsdFiles: [
      'tissSimpleTypesV4_00_01.xsd',
      'tissComplexTypesV4_00_01.xsd',
      'tissGuiasV4_00_01.xsd',
      'tissV4_00_01.xsd',
      'tissWebServicesV4_00_01.xsd',
      'tissAssinaturaDigital_v1.01.xsd',
      'xmldsig-core-schema.xsd',
    ],
    wsdlToken: 'V4_00_01',
    generation: 4,
  },
  {
    version: '4.01.00',
    aliases: ['04.01.00', '4.01.00', '4_01_00', '04_01_00'],
    ansCommunicationCode: '040100',
    schemaToken: 'V4_00_01',
    schemaVersion: '4.00.01',
    xsdFiles: [
      'tissSimpleTypesV4_00_01.xsd',
      'tissComplexTypesV4_00_01.xsd',
      'tissGuiasV4_00_01.xsd',
      'tissV4_00_01.xsd',
      'tissWebServicesV4_00_01.xsd',
      'tissAssinaturaDigital_v1.01.xsd',
      'xmldsig-core-schema.xsd',
    ],
    wsdlToken: 'V4_00_01',
    generation: 4,
  },
  {
    version: '4.02.00',
    aliases: ['04.02.00', '4.02.00', '4_02_00', '04_02_00'],
    ansCommunicationCode: '040200',
    schemaToken: 'V4_02_00',
    schemaVersion: '4.02.00',
    xsdFiles: [
      'tissSimpleTypesV4_03_00.xsd',
      'tissComplexTypesV4_03_00.xsd',
      'tissGuiasV4_03_00.xsd',
      'tissV4_03_00.xsd',
      'tissWebServicesV4_03_00.xsd',
      'tissAssinaturaDigital_v1.01.xsd',
      'xmldsig-core-schema.xsd',
    ],
    wsdlToken: 'V4_02_00',
    generation: 4,
  },
  {
    version: '4.03.00',
    aliases: ['04.03.00', '4.03.00', '4_03_00', '04_03_00'],
    ansCommunicationCode: '040300',
    schemaToken: 'V4_03_00',
    schemaVersion: '4.03.00',
    xsdFiles: [
      'tissSimpleTypesV4_03_00.xsd',
      'tissComplexTypesV4_03_00.xsd',
      'tissGuiasV4_03_00.xsd',
      'tissV4_03_00.xsd',
      'tissWebServicesV4_03_00.xsd',
      'tissAssinaturaDigital_v1.01.xsd',
      'xmldsig-core-schema.xsd',
    ],
    wsdlToken: 'V4_02_00',
    generation: 4,
  },
]

export const TISS_VERSOES_SUPORTADAS = Object.freeze(VERSION_DEFINITIONS.map((item) => item.version))
export const TISS_VERSAO_MINIMA = '3.05.00'
export const TISS_VERSAO_PREFERENCIAL_ATUAL = '4.03.00'
export const TISS_VERSION_DEFINITIONS = Object.freeze(VERSION_DEFINITIONS.map((item) => Object.freeze({ ...item, xsdFiles: Object.freeze([...item.xsdFiles]) })))

export const TISS_TIPOS_MENSAGEM = Object.freeze({
  DEMONSTRATIVO_ANALISE_CONTA: 'DEMONSTRATIVO_ANALISE_CONTA',
  DEMONSTRATIVO_PAGAMENTO: 'DEMONSTRATIVO_PAGAMENTO',
  RECURSO_GLOSA: 'RECURSO_GLOSA',
  RETORNO_RECURSO_GLOSA: 'RETORNO_RECURSO_GLOSA',
  STATUS_RECURSO_GLOSA: 'STATUS_RECURSO_GLOSA',
  SOLICITACAO_DEMONSTRATIVO_RETORNO: 'SOLICITACAO_DEMONSTRATIVO_RETORNO',
  DEMONSTRATIVOS_RETORNO: 'DEMONSTRATIVOS_RETORNO',
  DESCONHECIDO: 'DESCONHECIDO',
})

const normalizeCandidate = (value) => String(value || '')
  .trim()
  .replace(/^v/i, '')
  .replace(/_/g, '.')
  .replace(/[^0-9.]/g, '')

export function normalizarVersaoTiss(value) {
  const candidate = normalizeCandidate(value)
  if (!candidate) return null

  for (const definition of VERSION_DEFINITIONS) {
    const normalizedAliases = definition.aliases.map(normalizeCandidate)
    if (candidate === normalizeCandidate(definition.version) || normalizedAliases.includes(candidate)) {
      return definition.version
    }
  }

  const match = candidate.match(/^0?(\d)\.(\d{2})\.(\d{2})$/)
  if (!match) return null
  const normalized = `${Number(match[1])}.${match[2]}.${match[3]}`
  return TISS_VERSOES_SUPORTADAS.includes(normalized) ? normalized : null
}

export function obterDefinicaoVersaoTiss(value) {
  const version = normalizarVersaoTiss(value)
  if (!version) return null
  return VERSION_DEFINITIONS.find((item) => item.version === version) || null
}

export function versaoTissSuportada(value) {
  return Boolean(normalizarVersaoTiss(value))
}

export function compararVersoesTiss(a, b) {
  const parse = (value) => {
    const normalized = normalizarVersaoTiss(value)
    if (!normalized) return null
    return normalized.split('.').map(Number)
  }

  const av = parse(a)
  const bv = parse(b)
  if (!av || !bv) return null

  for (let index = 0; index < Math.max(av.length, bv.length); index += 1) {
    const diff = (av[index] || 0) - (bv[index] || 0)
    if (diff !== 0) return diff > 0 ? 1 : -1
  }
  return 0
}

const extractPadraoTag = (xml) => {
  const match = String(xml || '').match(/<(?:[\w.-]+:)?Padrao\b[^>]*>\s*([^<]+?)\s*<\/(?:[\w.-]+:)?Padrao>/i)
  return match?.[1]?.trim() || null
}

const detectFromKnownTokens = (xml) => {
  const content = String(xml || '')

  for (const definition of [...VERSION_DEFINITIONS].reverse()) {
    const tokens = new Set([
      definition.version,
      ...definition.aliases,
      definition.schemaToken,
      definition.schemaToken.toLowerCase(),
      `tissV${definition.schemaToken.slice(1)}`,
      `tissWebServices${definition.schemaToken}`,
      `tissGuias${definition.schemaToken}`,
    ])

    for (const token of tokens) {
      if (token && content.toLowerCase().includes(String(token).toLowerCase())) return definition.version
    }
  }

  const genericMatch = content.match(/(?:tiss(?:webservices|guias)?v?|vers[aã]o[^0-9]{0,8})0?([34])[._-](\d{2})[._-](\d{2})/i)
  if (!genericMatch) return null
  return normalizarVersaoTiss(`${genericMatch[1]}.${genericMatch[2]}.${genericMatch[3]}`)
}

export function detectarVersaoTiss(xml) {
  if (!xml) return null

  const fromHeader = normalizarVersaoTiss(extractPadraoTag(xml))
  if (fromHeader) return fromHeader

  return detectFromKnownTokens(xml)
}

export function detectarTipoMensagemTiss(xml) {
  const content = String(xml || '').toLowerCase()
  if (!content) return TISS_TIPOS_MENSAGEM.DESCONHECIDO

  if (content.includes('demonstrativoanaliseconta') || content.includes('demonstrativoanalisecontas')) {
    return TISS_TIPOS_MENSAGEM.DEMONSTRATIVO_ANALISE_CONTA
  }
  if (content.includes('demonstrativopagamento')) {
    return TISS_TIPOS_MENSAGEM.DEMONSTRATIVO_PAGAMENTO
  }
  if (content.includes('solicitacaostatusrecursoglosa') || content.includes('statusrecursoglosa')) {
    return TISS_TIPOS_MENSAGEM.STATUS_RECURSO_GLOSA
  }
  if (content.includes('retornorecursoglosa') || content.includes('respostarecursoglosa')) {
    return TISS_TIPOS_MENSAGEM.RETORNO_RECURSO_GLOSA
  }
  if (content.includes('recursoglosa')) {
    return TISS_TIPOS_MENSAGEM.RECURSO_GLOSA
  }
  if (content.includes('solicitacaodemonstrativoretorno')) {
    return TISS_TIPOS_MENSAGEM.SOLICITACAO_DEMONSTRATIVO_RETORNO
  }
  if (content.includes('demonstrativosretorno')) {
    return TISS_TIPOS_MENSAGEM.DEMONSTRATIVOS_RETORNO
  }

  return TISS_TIPOS_MENSAGEM.DESCONHECIDO
}

export function inspecionarMensagemTiss(xml) {
  const versao = detectarVersaoTiss(xml)
  return {
    versao,
    suportada: Boolean(versao),
    tipo: detectarTipoMensagemTiss(xml),
    definicao: versao ? obterDefinicaoVersaoTiss(versao) : null,
  }
}
