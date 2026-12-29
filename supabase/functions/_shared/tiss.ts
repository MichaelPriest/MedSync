import { assertOrizonVersion, isOrizonProvider } from './tissProviders/orizon.ts'

export const TISS_SUPPORTED_VERSIONS = [
  '3.05.00',
  '4.00.00',
  '4.00.01',
  '4.01.00',
  '4.02.00',
  '4.03.00',
] as const

export const TISS_DEFAULT_VERSION = '4.03.00'

export const normalizeTissVersion = (value: unknown) => {
  const raw = String(value || '').trim().replace(/^v/i, '').replaceAll('_', '.')
  const match = raw.match(/^0?([34])\.(\d{2})\.(\d{2})$/)
  if (!match) return null
  const normalized = `${Number(match[1])}.${match[2]}.${match[3]}`
  return TISS_SUPPORTED_VERSIONS.includes(normalized as (typeof TISS_SUPPORTED_VERSIONS)[number]) ? normalized : null
}

export const assertTissVersion = (value: unknown) => {
  const version = normalizeTissVersion(value)
  if (!version) throw Object.assign(new Error('Versão TISS não suportada. O MedSync aceita versões a partir da 3.05.00 até 4.03.00.'), { status: 400 })
  return version
}

export const escapeXml = (value: unknown) => String(value ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&apos;')

const rotl = (value: number, shift: number) => (value << shift) | (value >>> (32 - shift))
const add = (a: number, b: number) => (a + b) | 0

/**
 * O Componente Organizacional TISS determina ISO-8859-1 para a cadeia usada
 * no MD5. TextEncoder usa UTF-8 e produz hash divergente em textos acentuados.
 * Rejeitamos caracteres fora de Latin-1 em vez de alterar silenciosamente o
 * conteúdo enviado à operadora.
 */
export const iso88591Bytes = (value: string) => {
  const bytes: number[] = []
  for (const char of String(value ?? '')) {
    const codePoint = char.codePointAt(0) ?? 0
    if (codePoint > 0xff) {
      throw Object.assign(
        new Error(`Conteúdo TISS possui caractere fora do ISO-8859-1: ${JSON.stringify(char)}.`),
        { status: 400 },
      )
    }
    bytes.push(codePoint)
  }
  return Uint8Array.from(bytes)
}

export const md5 = (value: string) => {
  const bytes = iso88591Bytes(value)
  const size = (((bytes.length + 8) >>> 6) + 1) * 16
  const words = new Uint32Array(size)
  bytes.forEach((byte, index) => { words[index >> 2] |= byte << ((index % 4) * 8) })
  words[bytes.length >> 2] |= 0x80 << ((bytes.length % 4) * 8)
  words[size - 2] = bytes.length * 8

  const shifts = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21]
  const constants = Array.from({ length: 64 }, (_, index) => Math.floor(Math.abs(Math.sin(index + 1)) * 0x100000000) | 0)
  let a0 = 0x67452301
  let b0 = 0xefcdab89 | 0
  let c0 = 0x98badcfe | 0
  let d0 = 0x10325476

  for (let block = 0; block < words.length; block += 16) {
    let a = a0; let b = b0; let c = c0; let d = d0
    for (let index = 0; index < 64; index += 1) {
      let f: number; let wordIndex: number
      if (index < 16) { f = (b & c) | (~b & d); wordIndex = index }
      else if (index < 32) { f = (d & b) | (~d & c); wordIndex = (5 * index + 1) % 16 }
      else if (index < 48) { f = b ^ c ^ d; wordIndex = (3 * index + 5) % 16 }
      else { f = c ^ (b | ~d); wordIndex = (7 * index) % 16 }
      const previousD = d
      d = c
      c = b
      const shift = shifts[(Math.floor(index / 16) * 4) + (index % 4)]
      b = add(b, rotl(add(add(a, f), add(constants[index], words[block + wordIndex])), shift))
      a = previousD
    }
    a0 = add(a0, a); b0 = add(b0, b); c0 = add(c0, c); d0 = add(d0, d)
  }

  return [a0, b0, c0, d0]
    .map((number) => Array.from({ length: 4 }, (_, index) => ((number >>> (index * 8)) & 0xff).toString(16).padStart(2, '0')).join(''))
    .join('')
}

export const sha256Hex = async (value: string) => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

const normalizeDigits = (value: unknown) => String(value || '').replace(/\D/g, '')
const normalizeProviderCodeKey = (value: unknown) => {
  const digits = normalizeDigits(value)
  return digits.replace(/^0+/, '') || digits
}

const providerCnpj = (config: any) => normalizeDigits(config?.cnpj_prestador)
const globalProviderCode = (config: any) => String(config?.codigo_prestador_operadora || '').trim()
const explicitProviderCode = (config: any) => String(config?._codigo_prestador_resolvido || '').trim()
const sameProviderIdentity = (code: unknown, cnpj: string) => {
  const normalizedCode = normalizeDigits(code)
  return Boolean(cnpj && cnpj.length === 14 && normalizedCode === cnpj)
}
const providerCodeIdentity = (code: string) => ({
  xml: `<tiss:codigoPrestadorNaOperadora>${escapeXml(code)}</tiss:codigoPrestadorNaOperadora>`,
  values: [code],
})
const providerCnpjIdentity = (cnpj: string) => ({
  xml: `<tiss:CNPJ>${escapeXml(cnpj)}</tiss:CNPJ>`,
  values: [cnpj],
})

export type PrestadorCodigoConfig = {
  codigo: string
  escopo?: string
  descricao?: string
  ativo?: boolean
}

export const configuredProviderCodes = (config: any): PrestadorCodigoConfig[] => {
  const items = Array.isArray(config?.prestador_codigos) ? config.prestador_codigos : []
  const unique = new Map<string, PrestadorCodigoConfig>()
  for (const item of items) {
    const codigo = String(item?.codigo || '').trim()
    const codeKey = normalizeProviderCodeKey(codigo)
    const scopeKey = String(item?.escopo || '').trim().toUpperCase()
    const key = `${codeKey}:${scopeKey}`
    if (!codigo || !codeKey || item?.ativo === false || unique.has(key)) continue
    unique.set(key, {
      codigo,
      escopo: String(item?.escopo || '').trim().toUpperCase(),
      descricao: String(item?.descricao || '').trim(),
      ativo: true,
    })
  }
  return [...unique.values()]
}

export const resolveProviderCode = (config: any, requested?: unknown) => {
  const mappings = configuredProviderCodes(config)
  const explicit = String(requested ?? config?._codigo_prestador_resolvido ?? '').trim()
  if (explicit) {
    const key = normalizeProviderCodeKey(explicit)
    const mapped = mappings.find((item) => normalizeProviderCodeKey(item.codigo) === key)
    if (mappings.length && !mapped) {
      throw Object.assign(new Error(`Código do prestador ${explicit} não está configurado para este convênio.`), { status: 400 })
    }
    return mapped?.codigo || explicit
  }

  const legacy = globalProviderCode(config)
  if (legacy) {
    const key = normalizeProviderCodeKey(legacy)
    const mapped = mappings.find((item) => normalizeProviderCodeKey(item.codigo) === key)
    return mapped?.codigo || legacy
  }

  const identities = [...new Map(mappings.map((item) => [normalizeProviderCodeKey(item.codigo), item])).values()]
  if (identities.length === 1) return identities[0].codigo
  if (identities.length > 1) {
    throw Object.assign(new Error('Este convênio possui múltiplos códigos de prestador. Informe o código da guia/conciliação ou o escopo assistencial antes de gerar a mensagem TISS.'), { status: 400 })
  }
  return ''
}

export const resolveProviderCodeByScope = (config: any, scope: unknown) => {
  const normalizedScope = String(scope || '').trim().toUpperCase()
  const mappings = configuredProviderCodes(config)
  if (!normalizedScope) return resolveProviderCode(config)
  const matches = mappings.filter((item) => item.escopo === normalizedScope)
  if (matches.length === 1) return matches[0].codigo
  if (matches.length > 1) {
    throw Object.assign(new Error(`Há mais de um código de prestador configurado para o escopo ${normalizedScope}.`), { status: 400 })
  }
  throw Object.assign(new Error(`Não há código de prestador configurado para o escopo ${normalizedScope}.`), { status: 400 })
}

export const withProviderCode = (config: any, code: unknown) => ({
  ...config,
  _codigo_prestador_resolvido: resolveProviderCode(config, code),
})

/**
 * ANS TISS: cabecalho/origem/identificacaoPrestador usa ct_prestadorIdentificacao,
 * que é um choice entre CNPJ, CPF ou codigoPrestadorNaOperadora. O WebService
 * deve enviar exatamente a identidade homologada pela operadora, nunca o CNPJ
 * dentro do elemento codigoPrestadorNaOperadora.
 *
 * Regras MedSync:
 * - código global distinto do CNPJ = identidade global por código;
 * - código global igual ao CNPJ = CNPJ (corrige cadastros legados);
 * - CNPJ sem código global = CNPJ no cabeçalho, mesmo com códigos assistenciais
 *   por escopo; esses códigos pertencem à guia/contrato, não substituem o remetente;
 * - sem identidade global, mantém a resolução segura por código e rejeita ambiguidade.
 */
export const providerIdentityXml = (config: any) => {
  const cnpj = providerCnpj(config)
  const globalCode = globalProviderCode(config)
  const explicitCode = explicitProviderCode(config)

  // Orizon/Fature distingue a identidade do remetente WebService dos códigos
  // assistenciais usados por guia/escopo. Quando houver um código global
  // homologado, ele identifica o remetente no cabeçalho e não pode ser
  // substituído pelo código assistencial resolvido para Consulta/Terapia.
  if (globalCode && !sameProviderIdentity(globalCode, cnpj)) return providerCodeIdentity(globalCode)
  if (isOrizonProvider(config) && explicitCode) return providerCodeIdentity(resolveProviderCode(config, explicitCode))
  if (cnpj) return providerCnpjIdentity(cnpj)

  const code = resolveProviderCode(config)
  if (code) return providerCodeIdentity(code)
  throw Object.assign(new Error('Informe o código do prestador na operadora ou o CNPJ do prestador.'), { status: 400 })
}

/**
 * ct_contratadoDados no TISS 4.x também é um choice: codigoPrestadorNaOperadora,
 * cpfContratado ou cnpjContratado. O 3.05 mantém o CNPJ/nome no corpo legado.
 * Um código selecionado explicitamente para a guia/escopo pode ser usado no corpo,
 * enquanto o cabeçalho continua usando o CNPJ global quando esse for o remetente.
 */
export const providerContractXml = (config: any) => {
  const version = assertTissVersion(config?.versao_padrao || TISS_DEFAULT_VERSION)
  const cnpj = providerCnpj(config)
  const explicitCode = explicitProviderCode(config)
  const globalCode = globalProviderCode(config)
  // Algumas operadoras homologam uma identidade no cabecalho/autenticacao e
  // outra identidade contratual no corpo TISS. A familia Porto e um caso real:
  // o remetente usa o codigo com sufixo do contrato, enquanto dadosPrestador
  // deve usar o codigo base do prestador. Quando configurado, este campo vale
  // apenas para o corpo e nunca altera origem/loginSenhaPrestador do cabecalho.
  const contractCode = String(config?.codigo_prestador_corpo || '').trim()

  let code = ''
  if (contractCode && !sameProviderIdentity(contractCode, cnpj)) {
    code = contractCode
  } else if (explicitCode && !sameProviderIdentity(explicitCode, cnpj)) {
    code = resolveProviderCode(config, explicitCode)
  } else if (globalCode && !sameProviderIdentity(globalCode, cnpj)) {
    code = resolveProviderCode(config, globalCode)
  } else if (!cnpj) {
    code = resolveProviderCode(config)
  }

  let identityXml = ''
  let identityValue = ''
  if (code) {
    identityXml = `<tiss:codigoPrestadorNaOperadora>${escapeXml(code)}</tiss:codigoPrestadorNaOperadora>`
    identityValue = code
  } else if (cnpj) {
    identityXml = version.startsWith('3.')
      ? `<tiss:CNPJ>${escapeXml(cnpj)}</tiss:CNPJ>`
      : `<tiss:cnpjContratado>${escapeXml(cnpj)}</tiss:cnpjContratado>`
    identityValue = cnpj
  } else {
    throw Object.assign(new Error('Informe o código do prestador na operadora ou o CNPJ do prestador.'), { status: 400 })
  }

  if (version.startsWith('3.')) {
    const name = String(config?.nome_prestador || '').trim()
    if (!name) throw Object.assign(new Error('Informe o nome/razão social do prestador para mensagens TISS 3.05.'), { status: 400 })
    return {
      xml: `<tiss:dadosPrestador>${identityXml}<tiss:nomeContratado>${escapeXml(name)}</tiss:nomeContratado></tiss:dadosPrestador>`,
      values: [identityValue, name],
    }
  }

  return {
    xml: `<tiss:dadosPrestador>${identityXml}</tiss:dadosPrestador>`,
    values: [identityValue],
  }
}

export const providerWebServiceContractXml = (config: any) => {
  if (!isOrizonProvider(config)) return providerContractXml(config)

  const cnpj = providerCnpj(config)
  const globalCode = globalProviderCode(config)
  if (globalCode && !sameProviderIdentity(globalCode, cnpj)) {
    return {
      xml: `<tiss:dadosPrestador><tiss:codigoPrestadorNaOperadora>${escapeXml(globalCode)}</tiss:codigoPrestadorNaOperadora></tiss:dadosPrestador>`,
      values: [globalCode],
    }
  }

  return providerContractXml(config)
}

export type TissHeaderContext = {
  xml: string
  values: string[]
  sequence: string
  date: string
  time: string
  version: string
}

export const orizonTransmissionKeyHash = (value: unknown) => {
  const secret = String(value ?? '').trim()
  if (!secret) throw Object.assign(new Error('Chave de Transmissão Orizon não configurada.'), { status: 400 })
  // Aceita uma chave já persistida em MD5 para migração/compatibilidade e evita hash duplo.
  return /^[a-f0-9]{32}$/i.test(secret) ? secret.toLowerCase() : md5(secret)
}

export const buildTissHeader = (config: any, operatorAns: string, transactionType: string): TissHeaderContext => {
  const version = assertTissVersion(config?.versao_padrao || TISS_DEFAULT_VERSION)
  const origin = providerIdentityXml(config)
  const now = new Date()
  const sequence = String(Date.now()).slice(-12)
  const date = now.toISOString().slice(0, 10)
  const time = now.toISOString().slice(11, 19)
  const ans = normalizeDigits(operatorAns)
  if (!ans) throw Object.assign(new Error('Registro ANS da operadora não configurado no convênio.'), { status: 400 })

  let credentialsXml = ''
  let credentialValues: string[] = []
  const authType = String(config?.auth_type || 'BASIC').toUpperCase()
  if (isOrizonProvider(config)) {
    assertOrizonVersion(version)
    if (!['BASIC', 'CERTIFICATE'].includes(authType)) {
      throw Object.assign(new Error('A integração Orizon/Fature suporta Login + Chave de Transmissão ou Certificado Digital.'), { status: 400 })
    }
    if (authType === 'BASIC') {
      const login = String(config?.login || '').trim()
      if (!login) throw Object.assign(new Error('Login Web Services Orizon não configurado.'), { status: 400 })
      const keyHash = orizonTransmissionKeyHash(config?.senha)
      credentialsXml = `<tiss:loginSenhaPrestador><tiss:loginPrestador>${escapeXml(login)}</tiss:loginPrestador><tiss:senhaPrestador>${keyHash}</tiss:senhaPrestador></tiss:loginSenhaPrestador>`
      credentialValues = [login, keyHash]
    }
  } else if (authType === 'BASIC') {
    const basicMode = String(config?.basic_auth_mode || 'HTTP_BASIC').toUpperCase()
    if (basicMode === 'TISS_HEADER' || basicMode === 'BOTH') {
      const login = String(config?.login || '').trim()
      const password = String(config?.senha || '').trim()
      if (!login || !password) throw Object.assign(new Error('Login e senha/chave do prestador não configurados para o cabeçalho TISS.'), { status: 400 })
      credentialsXml = `<tiss:loginSenhaPrestador><tiss:loginPrestador>${escapeXml(login)}</tiss:loginPrestador><tiss:senhaPrestador>${escapeXml(password)}</tiss:senhaPrestador></tiss:loginSenhaPrestador>`
      credentialValues = [login, password]
    }
  }

  return {
    version,
    sequence,
    date,
    time,
    values: [transactionType, sequence, date, time, ...origin.values, ans, version, ...credentialValues],
    xml: `<tiss:cabecalho><tiss:identificacaoTransacao><tiss:tipoTransacao>${escapeXml(transactionType)}</tiss:tipoTransacao><tiss:sequencialTransacao>${escapeXml(sequence)}</tiss:sequencialTransacao><tiss:dataRegistroTransacao>${date}</tiss:dataRegistroTransacao><tiss:horaRegistroTransacao>${time}</tiss:horaRegistroTransacao></tiss:identificacaoTransacao><tiss:origem><tiss:identificacaoPrestador>${origin.xml}</tiss:identificacaoPrestador></tiss:origem><tiss:destino><tiss:registroANS>${escapeXml(ans)}</tiss:registroANS></tiss:destino><tiss:Padrao>${escapeXml(version)}</tiss:Padrao>${credentialsXml}</tiss:cabecalho>`,
  }
}

export const buildTissWebServiceEnvelope = ({
  wrapper,
  bodyElement,
  bodyXml,
  bodyValues,
  header,
}: {
  wrapper: string
  bodyElement: string
  bodyXml: string
  bodyValues: unknown[]
  header: TissHeaderContext
}) => {
  const hashBase = [...header.values, ...bodyValues].map((value) => String(value ?? '')).join('')
  const hash = md5(hashBase)
  return `<?xml version="1.0" encoding="utf-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:tiss="http://www.ans.gov.br/padroes/tiss/schemas"><soap:Header/><soap:Body><tiss:${wrapper}>${header.xml}<tiss:${bodyElement}>${bodyXml}</tiss:${bodyElement}><tiss:hash>${hash}</tiss:hash></tiss:${wrapper}></soap:Body></soap:Envelope>`
}

export const detectTissVersion = (xml: string) => {
  const padrao = xml.match(/<(?:[\w.-]+:)?Padrao\b[^>]*>\s*([^<]+?)\s*<\/(?:[\w.-]+:)?Padrao>/i)?.[1]
  const direct = normalizeTissVersion(padrao)
  if (direct) return direct

  const token = xml.match(/(?:tiss(?:webservices|guias)?v?)0?([34])[_\.](\d{2})[_\.](\d{2})/i)
  return token ? normalizeTissVersion(`${token[1]}.${token[2]}.${token[3]}`) : null
}

export const detectTissMessageType = (xml: string) => {
  const text = String(xml || '').toLowerCase()
  if (text.includes('<fault') || text.includes(':fault') || (text.includes('mensagemerro') && !text.includes('demonstrativoanaliseconta') && !text.includes('demonstrativopagamento'))) return 'ERRO_NEGOCIO'
  if (text.includes('demonstrativopagamentoodonto')) return 'DEMONSTRATIVO_PAGAMENTO_ODONTOLOGICO'
  if (text.includes('demonstrativoanaliseconta')) return 'DEMONSTRATIVO_ANALISE_CONTA'
  if (text.includes('demonstrativopagamento')) return 'DEMONSTRATIVO_PAGAMENTO'
  if (text.includes('situacaodemonstrativoretorno')) return 'SITUACAO_DEMONSTRATIVO_RETORNO'
  if (text.includes('reciboglosastatus')) return 'STATUS_RECURSO_GLOSA'
  if (text.includes('respostarecursoglosa') || text.includes('glosarecibo') || text.includes('reciboglosa')) return 'RETORNO_RECURSO_GLOSA'
  if (text.includes('situacaoprotocolows') || text.includes('situacaodoprotocolo') || text.includes('detalhelote')) return 'STATUS_PROTOCOLO'
  if (text.includes('mensagemerro') || text.includes('codigoerro') || text.includes('codigofalha')) return 'ERRO_NEGOCIO'
  if ([
    'recebimentolote', 'recebimentoanexo', 'recebimentorecursoglosa',
    'protocolorecebimento', 'protocolorecebimentoanexo', 'recibocancelaguia',
    'recibocomunicacao', 'recebimentodocumentos', 'recebimentodocumento', 'recibodocumentos', 'recibodocumento',
    'respostaelegibilidade', 'reciboelegibilidade', 'autorizacaoservicos', 'autorizacaoservico', 'autorizacaoprocedimento',
    'situacaoautorizacao', 'situacaoprotocoloanexo',
  ].some((tag) => text.includes(tag))) return 'RETORNO_TECNICO_INFORMATIVO'
  if (text.includes('operadoraparaprestador')) return 'RETORNO_TECNICO_INFORMATIVO'
  if (text.includes('recursoglosa')) return 'RECURSO_GLOSA'
  if (text.includes('demonstrativoretornows') || text.includes('demonstrativosretorno')) return 'DEMONSTRATIVOS_RETORNO'
  return 'DESCONHECIDO'
}

export const extractXmlTag = (xml: string, tag: string) => {
  const pattern = new RegExp(`<[^>]*${tag}[^>]*>(.*?)<\\/[^>]*${tag}>`, 'is')
  return xml.match(pattern)?.[1]?.replace(/<[^>]+>/g, '').trim() || ''
}
