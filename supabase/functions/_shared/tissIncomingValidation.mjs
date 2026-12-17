// Compatibilidade de entrada, restrita a desvios conhecidos em demonstrativos recebidos.
const PAYMENT_TYPES = new Set(['DEMONSTRATIVO_PAGAMENTO', 'DEMONSTRATIVO_PAGAMENTO_ODONTOLOGICO'])
const ANALYSIS_TYPE = 'DEMONSTRATIVO_ANALISE_CONTA'
const PROTOCOL_STATUS_ERROR = /Element '\{http:\/\/www\.ans\.gov\.br\/padroes\/tiss\/schemas\}situacaoProtocolo':\s*\[facet 'enumeration'\]/
const STATUS_OPEN = /^<((?:[\w.-]+:)?situacaoProtocolo)\s*>$/
const DESCRIPTION_LIMIT = 40
const DESCRIPTION_ERROR = /Element '\{http:\/\/www\.ans\.gov\.br\/padroes\/tiss\/schemas\}descricaoDbCr':\s*\[facet 'maxLength'\][\s\S]*?allowed maximum length of '40'/
// Tokeniza construções XML completas para nunca editar comentários, CDATA,
// atributos ou instruções de processamento. A normalização só aceita texto simples.
const XML_TOKEN = /<!--[^]*?-->|<!\[CDATA\[[^]*?\]\]>|<\?[^]*?\?>|<(?:[^<>"']|"[^"]*"|'[^']*')*>|[^<]+/g
const DESCRIPTION_OPEN = /^<((?:[\w.-]+:)?descricaoDbCr)\s*>$/
const XML_CHARACTER = /&(?:amp|lt|gt|quot|apos|#\d+|#x[\da-fA-F]+);|\r\n|[^&]/gu

function projectPaymentDescriptions(xml) {
  const tokens = Array.from(xml.matchAll(XML_TOKEN), (match) => match[0])
  if (tokens.join('') !== xml) return { xml, adjustments: [] }
  const adjustments = []
  for (let i = 0; i < tokens.length - 2; i++) {
    const opening = DESCRIPTION_OPEN.exec(tokens[i])
    if (!opening || tokens[i + 1].startsWith('<')) continue
    const closing = tokens[i + 2]
    if (closing.replace(/\s+>$/, '>') !== '</' + opening[1] + '>') continue
    const text = tokens[i + 1]
    const characters = Array.from(text.matchAll(XML_CHARACTER), (match) => match[0])
    // Cada entidade XML válida representa um caractere. Não mexer em entidades
    // desconhecidas, DTD, markup, números, datas ou outros campos.
    if (characters.join('') !== text || characters.length <= DESCRIPTION_LIMIT) continue
    tokens[i + 1] = characters.slice(0, DESCRIPTION_LIMIT).join('')
    adjustments.push({ campo: 'descricaoDbCr', tamanho_original: characters.length, limite_xsd: DESCRIPTION_LIMIT })
    i += 2
  }
  return { xml: tokens.join(''), adjustments }
}

// Apenas o rótulo inequívoco observado em retorno 4.02.00; nenhum valor
// desconhecido, situação de guia ou outro tipo de mensagem é convertido.
function projectAnalysisProtocolStatus(xml) {
  const tokens = Array.from(xml.matchAll(XML_TOKEN), match => match[0])
  if (tokens.join('') !== xml) return { xml, adjustments: [] }
  const adjustments = []
  for (let i = 0; i < tokens.length - 2; i++) {
    const opening = STATUS_OPEN.exec(tokens[i])
    if (!opening || tokens[i + 1].startsWith('<')) continue
    if (tokens[i + 2].replace(/\s+>$/, '>') !== '</' + opening[1] + '>') continue
    if (tokens[i + 1].trim().toLowerCase() !== 'pagamento efetuado') continue
    adjustments.push({ campo: 'situacaoProtocolo', valor_original: tokens[i + 1], codigo_ans: '6' })
    tokens[i + 1] = '6'
    i += 2
  }
  return { xml: tokens.join(''), adjustments }
}

export function validateIncomingTissReturn(xml, version, type, validateStrict) {
  try {
    return { ...validateStrict(xml, version), projection_validated: false, adjustments: [] }
  } catch (error) {
    if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw error
    const message = String(error?.message || '')
    const paymentDescription = PAYMENT_TYPES.has(type) && DESCRIPTION_ERROR.test(message)
    const analysisStatus = type === ANALYSIS_TYPE && version === '4.02.00' && PROTOCOL_STATUS_ERROR.test(message)
    if (!paymentDescription && !analysisStatus) throw error
    const projection = analysisStatus ? projectAnalysisProtocolStatus(xml) : projectPaymentDescriptions(xml)
    if (!projection.adjustments.length) throw error
    // Qualquer outro erro do XSD continua bloqueando o processamento.
    const validation = validateStrict(projection.xml, version)
    return {
      ...validation,
      validated: false,
      projection_validated: true,
      adjustments: projection.adjustments,
      reason: analysisStatus
        ? 'XML original fora do XSD ANS: situação do protocolo informada por extenso. Cópia de validação convertida exclusivamente de Pagamento Efetuado para o código ANS 6 e aprovada pelo XSD; XML original, hash e valores financeiros preservados.'
        : 'XML original fora do XSD ANS: descrição de débito/crédito acima de 40 caracteres. Cópia de validação ajustada exclusivamente nesse texto e aprovada pelo XSD; XML original, hash, descrição integral e valores financeiros preservados.',
    }
  }
}
