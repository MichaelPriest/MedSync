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

export const orizonRequiresGzip = (config: any) => isOrizonProvider(config)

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

  // Manuais Fature TISS 4.02.00 (out/2025) e 4.03.00 (mai/2026):
  // - homologação usa wsp.hom.orizonbrasil.com.br para cobrança, demonstrativos
  //   e recurso de glosa;
  // - em produção, a solicitação de demonstrativo fica em /tiss (sem /fature),
  //   enquanto lote/status de protocolo permanecem em /fature/tiss.
  const demonstrativeBase = homolog ? 'fature/tiss' : 'tiss'

  const endpoints: Record<OrizonEndpointKind, string> = {
    lote_guias: `https://${host}:6281/fature/tiss/v${token}/tissLoteGuias`,
    status_protocolo: `https://${host}:6281/fature/tiss/v${token}/tissSolicitacaoStatusProtocolo`,
    cancelamento: `https://${host}:6281/tiss/v${token}/tissCancelaGuia`,
    comprovante: homolog
      ? `https://${host}:6280/wsGeraPDF/wsGerarProtocolo`
      : `https://${host}:6290/gerapdf/wsGerarProtocolo`,
    solicitacao_demonstrativo: `https://${host}:6281/${demonstrativeBase}/v${token}/tissSolicitaDemonstrativo`,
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

const stripXmlText = (value: string) => value.replace(/<[^>]+>/g, '').trim()
const xmlTagValues = (xml: string, tag: string) => {
  const pattern = new RegExp(`<(?:[\\w.-]+:)?${tag}\\b[^>]*>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?${tag}>`, 'gi')
  return [...String(xml || '').matchAll(pattern)].map((match) => stripXmlText(match[1] || '')).filter(Boolean)
}

/**
 * O retorno de protocolo Orizon pode trazer críticas em motivoGlosa. A descrição
 * usa o formato CODIGO|MENSAGEM ORIZON; mantemos a descrição integral e também
 * expomos a parte posterior ao pipe para não perder o diagnóstico do Fature.
 */
export const extractOrizonGlosaReasons = (xml: string) => {
  const source = String(xml || '')
  const blocks = [...source.matchAll(/<(?:[\w.-]+:)?motivoGlosa\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?motivoGlosa>/gi)]
  return blocks.map((match) => {
    const block = match[1] || ''
    const codigoGlosa = xmlTagValues(block, 'codigoGlosa')[0] || ''
    const descricaoGlosa = xmlTagValues(block, 'descricaoGlosa')[0] || ''
    const pipe = descricaoGlosa.indexOf('|')
    return {
      codigo_glosa: codigoGlosa,
      descricao_glosa: descricaoGlosa,
      codigo_orizon: pipe >= 0 ? descricaoGlosa.slice(0, pipe).trim() : '',
      mensagem_orizon: pipe >= 0 ? descricaoGlosa.slice(pipe + 1).trim() : descricaoGlosa,
    }
  }).filter((reason) => reason.codigo_glosa || reason.descricao_glosa)
}

/**
 * O manual Fature limita RECURSO_GLOSA a 100 recursos e exige que todas as
 * guias do arquivo pertençam ao mesmo lote de cobrança.
 */
export const inspectOrizonResourceBatch = (xml: string) => {
  const source = String(xml || '')
  const resourceCount = [...source.matchAll(/<(?:[\w.-]+:)?recursoGuia\b/gi)].length
  const lots = [...new Set(xmlTagValues(source, 'numeroLote'))]
  return {
    resource_count: resourceCount,
    lotes: lots,
    dentro_limite: resourceCount > 0 && resourceCount <= 100,
    mesmo_lote: lots.length <= 1,
  }
}

export const assertOrizonResourceBatch = (xml: string) => {
  const batch = inspectOrizonResourceBatch(xml)
  if (!batch.resource_count) throw badRequest('O XML de recurso Orizon não contém recursoGuia.')
  if (batch.resource_count > 100) throw badRequest('A Orizon aceita no máximo 100 recursos por mensagem RECURSO_GLOSA.')
  if (!batch.mesmo_lote) throw badRequest('As guias do RECURSO_GLOSA Orizon devem pertencer ao mesmo lote de cobrança.')
  return batch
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