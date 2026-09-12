import { orizonRequiresGzip } from './tissProviders/orizon.ts'

const trim = (value: unknown) => String(value ?? '').trim()
const digits = (value: unknown) => trim(value).replace(/\D/g, '')

const blockFor = (xml: string, tag: string) => {
  const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return String(xml || '').match(
    new RegExp(`<(?:[\\w.-]+:)?${escaped}\\b[^>]*>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?${escaped}>`, 'i'),
  )?.[1] || ''
}

const valueFor = (xml: string, tag: string) => trim(blockFor(xml, tag).replace(/<[^>]+>/g, ''))

const hasValueTag = (xml: string, tag: string) => {
  const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`<(?:[\\w.-]+:)?${escaped}\\b[^>]*>\\s*[^<\\s][\\s\\S]*?<\\/(?:[\\w.-]+:)?${escaped}>`, 'i').test(String(xml || ''))
}

const wrapperName = (xml: string) => String(xml || '').match(
  /<(?:[\w.-]+:)?(solicitacaoStatusProtocoloWS)\b/i,
)?.[1] || ''

const selectedIdentity = (requestXml: string) => {
  const header = blockFor(requestXml, 'cabecalho')
  const origin = blockFor(header, 'origem')
  const identification = blockFor(origin, 'identificacaoPrestador')
  const candidates = [
    ['codigoPrestadorNaOperadora', valueFor(identification, 'codigoPrestadorNaOperadora')],
    ['CNPJ', valueFor(identification, 'CNPJ')],
    ['CPF', valueFor(identification, 'CPF')],
  ] as const
  const chosen = candidates.find(([, value]) => Boolean(value))
  return chosen ? { tipo: chosen[0], valor: chosen[1] } : { tipo: 'nao_identificada', valor: null }
}

export type StatusProtocolRequestDiagnostic = {
  wrapper: string
  tipo_transacao: string
  identidade_escolhida: { tipo: string; valor: string | null }
  ans: string
  versao: string
  login_presente: boolean
  chave_presente: boolean
  codigo_dados_prestador: string | null
  protocolo: string
  encoding: string
  gzip: boolean
  endpoint: string
}

/**
 * Resume somente metadados operacionais seguros da mensagem de status.
 * Nunca retorna XML bruto, login, senha/chave, hash ou conteúdo de paciente.
 */
export const buildStatusProtocolRequestDiagnostic = ({
  config,
  operatorAns,
  protocol,
  endpoint,
  requestXml,
}: {
  config: any
  operatorAns: unknown
  protocol: unknown
  endpoint: unknown
  requestXml: string
}): StatusProtocolRequestDiagnostic => {
  const statusBlock = blockFor(requestXml, 'solicitacaoStatusProtocolo')
  const providerBlock = blockFor(statusBlock, 'dadosPrestador')
  const declarationEncoding = String(requestXml || '').match(/<\?xml\b[^>]*\bencoding=["']([^"']+)["']/i)?.[1]

  return {
    wrapper: wrapperName(requestXml),
    tipo_transacao: valueFor(requestXml, 'tipoTransacao'),
    identidade_escolhida: selectedIdentity(requestXml),
    ans: valueFor(requestXml, 'registroANS') || digits(operatorAns),
    versao: valueFor(requestXml, 'Padrao') || trim(config?.versao_padrao),
    login_presente: hasValueTag(requestXml, 'loginPrestador'),
    chave_presente: hasValueTag(requestXml, 'senhaPrestador'),
    codigo_dados_prestador: valueFor(providerBlock, 'codigoPrestadorNaOperadora') || null,
    protocolo: valueFor(statusBlock, 'numeroProtocolo') || trim(protocol),
    encoding: trim(declarationEncoding || 'UTF-8').toUpperCase(),
    gzip: orizonRequiresGzip(config),
    endpoint: trim(endpoint),
  }
}
