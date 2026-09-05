export const ORIZON_SUPPORTED_VERSIONS = ['4.02.00', '4.03.00'] as const
export type OrizonVersion = (typeof ORIZON_SUPPORTED_VERSIONS)[number]
export type OrizonEnvironment = 'HOMOLOG' | 'PRODUCTION'

const trim = (value: unknown) => String(value ?? '').trim()
const upper = (value: unknown) => trim(value).toUpperCase()
const badRequest = (message: string) => Object.assign(new Error(message), { status: 400 })

export const isOrizonProvider = (config: any) => {
  if (upper(config?.integration_provider) === 'ORIZON') return true
  const urls = [config?.url_base, config?.url_lote_guias, config?.url_solicitacao_demonstrativo, config?.url_recurso_glosa]
    .map((value) => trim(value).toLowerCase())
  return urls.some((value) => value.includes('orizonbrasil.com.br') || value.includes('orizon.com.br'))
}

export const normalizeOrizonEnvironment = (value: unknown): OrizonEnvironment =>
  upper(value) === 'HOMOLOG' ? 'HOMOLOG' : 'PRODUCTION'

export const assertOrizonVersion = (value: unknown): OrizonVersion => {
  const version = trim(value)
  if (!ORIZON_SUPPORTED_VERSIONS.includes(version as OrizonVersion)) {
    throw badRequest('O adapter Orizon/Fature suporta TISS 4.02.00 e 4.03.00 conforme os manuais técnicos disponíveis.')
  }
  return version as OrizonVersion
}

const versionToken = (version: OrizonVersion) => version === '4.03.00' ? '40300' : '40200'

export type OrizonEndpointKind =
  | 'lote_guias'
  | 'status_protocolo'
  | 'cancelamento'
  | 'comprovante'
  | 'solicitacao_demonstrativo'
  | 'recurso_glosa'
  | 'status_recurso_glosa'
  | 'documentos'

export const orizonEndpointPreset = (
  versionInput: unknown,
  environmentInput: unknown,
  kind: OrizonEndpointKind,
) => {
  const version = assertOrizonVersion(versionInput)
  const environment = normalizeOrizonEnvironment(environmentInput)
  const token = versionToken(version)
  const homolog = environment === 'HOMOLOG'
  const host = homolog ? 'wsp.hom.orizonbrasil.com.br' : 'wsp.orizonbrasil.com.br'

  const endpoints: Record<OrizonEndpointKind, string> = {
    lote_guias: `https://${host}:6281/fature/tiss/v${token}/tissLoteGuias`,
    status_protocolo: `https://${host}:6281/fature/tiss/v${token}/tissSolicitacaoStatusProtocolo`,
    cancelamento: `https://${host}:6281/tiss/v${token}/tissCancelaGuia`,
    comprovante: homolog
      ? `https://${host}:6280/wsGeraPDF/wsGerarProtocolo`
      : `https://${host}:6290/gerapdf/wsGerarProtocolo`,
    solicitacao_demonstrativo: homolog
      ? `https://${host}:6281/fature/tiss/v${token}/tissSolicitaDemonstrativo`
      : `https://${host}:6281/tiss/v${token}/tissSolicitaDemonstrativo`,
    recurso_glosa: `https://${host}:6281/tiss/v${token}/tissEnviaRecursoGlosa`,
    status_recurso_glosa: `https://${host}:6281/tiss/v${token}/tissSolicitaStatusRecurso`,
    documentos: homolog
      ? `https://tiss-hml-documentos.orizon.com.br/EnvioDocumentosV${token}.asmx`
      : `https://tiss-documentos.orizon.com.br/EnvioDocumentosV${token}.asmx`,
  }
  return endpoints[kind]
}

export const orizonPresetConfig = (versionInput: unknown, environmentInput: unknown) => {
  const version = assertOrizonVersion(versionInput)
  const environment = normalizeOrizonEnvironment(environmentInput)
  return {
    integration_provider: 'ORIZON',
    integration_environment: environment,
    url_base: orizonEndpointPreset(version, environment, 'lote_guias').replace(/\/fature\/tiss\/v\d+\/tissLoteGuias$/, '/'),
    url_lote_guias: orizonEndpointPreset(version, environment, 'lote_guias'),
    url_status_protocolo: orizonEndpointPreset(version, environment, 'status_protocolo'),
    url_cancelamento: orizonEndpointPreset(version, environment, 'cancelamento'),
    url_comprovante: orizonEndpointPreset(version, environment, 'comprovante'),
    url_solicitacao_demonstrativo: orizonEndpointPreset(version, environment, 'solicitacao_demonstrativo'),
    url_recurso_glosa: orizonEndpointPreset(version, environment, 'recurso_glosa'),
    url_status_recurso_glosa: orizonEndpointPreset(version, environment, 'status_recurso_glosa'),
    url_documentos: orizonEndpointPreset(version, environment, 'documentos'),
    versao_padrao: version,
  }
}

export const ORIZON_STATUS_PROTOCOLO: Record<string, { label: string; terminal: boolean; success: boolean }> = {
  '1': { label: 'Recebido', terminal: false, success: true },
  '2': { label: 'Em Análise', terminal: false, success: true },
  '4': { label: 'Encerrado sem pagamento', terminal: true, success: false },
  '7': { label: 'Não Localizado', terminal: true, success: false },
}

export const normalizeOrizonProtocolStatus = (value: unknown) => {
  const code = trim(value)
  return { code, ...(ORIZON_STATUS_PROTOCOLO[code] || { label: code || 'Desconhecido', terminal: false, success: false }) }
}

export const extractOrizonFault = (xml: string) => {
  const source = String(xml || '')
  const code = source.match(/<(?:[\w.-]+:)?tissFault\b[^>]*>\s*([^<]+?)\s*<\/(?:[\w.-]+:)?tissFault>/i)?.[1]?.trim() || ''
  const faultString = source.match(/<(?:[\w.-]+:)?faultstring\b[^>]*>\s*([\s\S]*?)\s*<\/(?:[\w.-]+:)?faultstring>/i)?.[1]?.replace(/<[^>]+>/g, '').trim() || ''
  if (!code && !faultString) return null
  const labels: Record<string, string> = {
    SchemaInvalido: 'Schema inválido',
    DestinatarioInvalido: 'Destinatário inválido',
    RemetenteInvalido: 'Remetente inválido',
    LoginInvalido: 'Login inválido',
    VersaoInvalida: 'Versão inválida',
  }
  return {
    code: code || 'SOAP_FAULT',
    message: labels[code] || faultString || code,
    faultString,
  }
}

export const orizonCapability = (config: any, capability: string) => {
  if (!isOrizonProvider(config)) return false
  if (capability === 'documentos') return config?.orizon_documentos_enabled === true
  return ['lote_guias', 'status_protocolo', 'cancelamento', 'comprovante', 'solicitacao_demonstrativo', 'recurso_glosa', 'status_recurso_glosa'].includes(capability)
}
