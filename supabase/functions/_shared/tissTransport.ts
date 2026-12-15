import forgeImport from 'npm:node-forge@1.3.1'
import { HttpError } from './auth.ts'
import { assertTissPayloadBeforeTransport } from './tissSchemaValidation.ts'
import {
  assertOrizonResourceBatch,
  extractOrizonFault,
  isOrizonProvider,
  orizonEndpointPreset,
  orizonRequiresGzip,
  type OrizonEndpointKind,
} from './tissProviders/orizon.ts'
import { isCarePlusProvider, carePlusEndpointPreset, isManagedCarePlusEndpoint, type CarePlusEndpointKind } from './tissProviders/careplus.ts'
import {
  isManagedSulAmericaEndpoint,
  isSulAmericaProvider,
  sulAmericaEndpointPreset,
  type SulAmericaEndpointKind,
} from './tissProviders/sulamerica.ts'

const forge: any = (forgeImport as any)?.default || forgeImport
const trim = (value: unknown) => String(value ?? '').trim()
const tokenCache = new Map<string, { token: string; expiresAt: number }>()

export const assertHttpsOrRelative = (value: unknown, label: string) => {
  const text = trim(value)
  if (!text) return ''
  if (text.startsWith('/')) return text
  let url: URL
  try { url = new URL(text) } catch { throw new HttpError(400, `${label} inválido.`) }
  if (url.protocol !== 'https:') throw new HttpError(400, `${label} deve usar HTTPS.`)
  return url.toString()
}

const mergeEndpoint = (base: string, configured: unknown, fallbackPath: string) => {
  const explicit = trim(configured)
  if (explicit) {
    if (/^https:\/\//i.test(explicit)) return explicit
    if (/^http:\/\//i.test(explicit)) throw new HttpError(400, 'Endpoints TISS devem usar HTTPS.')
    return new URL(explicit, base.endsWith('/') ? base : `${base}/`).toString()
  }
  return new URL(fallbackPath, base.endsWith('/') ? base : `${base}/`).toString()
}

const SULAMERICA_KIND_MAP: Record<string, [string, SulAmericaEndpointKind]> = {
  lote_guias: ['url_lote_guias', 'lote_guias'],
  status_protocolo: ['url_status_protocolo', 'status_protocolo'],
}

const effectiveSulAmericaEndpoint = (config: any, field: string, kind: SulAmericaEndpointKind) => {
  const canonical = sulAmericaEndpointPreset(config?.versao_padrao, config?.integration_environment, kind)
  const explicit = trim(config?.[field])
  if (!explicit) return canonical
  const validated = assertHttpsOrRelative(explicit, `Endpoint SulAmérica ${kind}`)
  // URLs oficiais sempre seguem o ambiente configurado; proxy HTTPS próprio continua permitido.
  return isManagedSulAmericaEndpoint(validated) ? canonical : validated
}

const ORIZON_KIND_MAP: Record<string, [string, OrizonEndpointKind]> = {
  lote_guias: ['url_lote_guias', 'lote_guias'],
  status_protocolo: ['url_status_protocolo', 'status_protocolo'],
  recurso_glosa: ['url_recurso_glosa', 'recurso_glosa'],
  status_recurso_glosa: ['url_status_recurso_glosa', 'status_recurso_glosa'],
  solicitacao_demonstrativo: ['url_solicitacao_demonstrativo', 'solicitacao_demonstrativo'],
  cancelamento: ['url_cancelamento', 'cancelamento'],
  comprovante: ['url_comprovante', 'comprovante'],
  documentos: ['url_documentos', 'documentos'],
}

const isManagedOrizonEndpoint = (value: string) => {
  try {
    const host = new URL(value).hostname.toLowerCase()
    return host === 'wsp.hom.orizonbrasil.com.br'
      || host === 'wsp.orizonbrasil.com.br'
      || host === 'wsp-hom.orizonbrasil.com.br'
      || host === 'tiss-hml-documentos.orizon.com.br'
      || host === 'tiss-documentos.orizon.com.br'
  } catch {
    return false
  }
}

const effectiveOrizonEndpoint = (config: any, field: string, kind: OrizonEndpointKind) => {
  const canonical = orizonEndpointPreset(config?.versao_padrao, config?.integration_environment, kind)
  const explicit = trim(config?.[field])
  if (!explicit) return canonical
  const validated = assertHttpsOrRelative(explicit, `Endpoint Orizon ${kind}`)
  // Endpoints oficiais da Orizon são derivados sempre de ambiente + versão.
  // Isso evita que um URL de HOMOLOG salvo anteriormente seja reutilizado após
  // a integração ser promovida para PRODUCTION (ou vice-versa). Overrides em
  // hosts próprios/proxy continuam possíveis e são preservados.
  return isManagedOrizonEndpoint(validated) ? canonical : validated
}

const CAREPLUS_KIND_MAP: Record<string,[string,CarePlusEndpointKind]> = {
  lote_anexo: ['url_lote_anexo','lote_anexo'],
  lote_guias: ['url_lote_guias','lote_guias'],
  status_protocolo: ['url_status_protocolo','status_protocolo'],
  cancelamento: ['url_cancelamento','cancelamento'],
  solicitacao_demonstrativo: ['url_solicitacao_demonstrativo','solicitacao_demonstrativo'],
  recurso_glosa: ['url_recurso_glosa','recurso_glosa'],
  status_recurso_glosa: ['url_status_recurso_glosa','status_recurso_glosa'],
}

export const endpointFor = (config: any, kind: string) => {
  if (isCarePlusProvider(config)) {
    const mapping = CAREPLUS_KIND_MAP[kind]
    if (!mapping) {
      throw new HttpError(400, `Operação ${kind} não documentada para Care Plus TISS 4.03.00.`)
    }
    const canonical = carePlusEndpointPreset(config?.versao_padrao, config?.integration_environment, mapping[1])
    const explicit = trim(config?.[mapping[0]])
    if (explicit) {
      const checked = assertHttpsOrRelative(explicit, `Endpoint Care Plus ${kind}`)
      if (!isManagedCarePlusEndpoint(checked)) {
        throw new HttpError(400, 'Os endpoints Care Plus devem usar ws.careplus.com.br. Homologação/proxy requer documentação e revisão separadas.')
      }
    }
    return canonical
  }
  if (isSulAmericaProvider(config)) {
    const mapped = SULAMERICA_KIND_MAP[kind]
    if (mapped) return effectiveSulAmericaEndpoint(config, mapped[0], mapped[1])

    const explicitFields: Record<string, string> = {
      status_autorizacao: 'url_status_autorizacao',
      elegibilidade: 'url_verifica_elegibilidade',
      recurso_glosa: 'url_recurso_glosa',
      status_recurso_glosa: 'url_status_recurso_glosa',
      solicitacao_demonstrativo: 'url_solicitacao_demonstrativo',
      cancelamento: 'url_cancelamento',
      comprovante: 'url_comprovante',
      documentos: 'url_documentos',
    }
    const field = explicitFields[kind]
    const explicit = field ? trim(config?.[field]) : ''
    if (explicit) return assertHttpsOrRelative(explicit, `Endpoint SulAmérica ${kind}`)
    throw new HttpError(
      400,
      `A documentação SulAmérica fornecida não descreve a operação ${kind}. Configure um endpoint específico somente se houver documentação adicional da operadora.`,
    )
  }

  if (isOrizonProvider(config)) {
    const mapped = ORIZON_KIND_MAP[kind]
    if (mapped) {
      return effectiveOrizonEndpoint(config, mapped[0], mapped[1])
    }
    const manualOnly: Record<string, string> = {
      status_autorizacao: 'url_status_autorizacao',
      elegibilidade: 'url_verifica_elegibilidade',
    }
    const field = manualOnly[kind]
    const explicit = field ? trim(config?.[field]) : ''
    if (explicit) return assertHttpsOrRelative(explicit, `Endpoint ${kind}`)
    throw new HttpError(400, `A operação ${kind} não possui endpoint padrão no manual Orizon/Fature; configure um endpoint específico se a operadora disponibilizar.`)
  }

  const base = assertHttpsOrRelative(config?.url_base, 'URL base')
  if (!base || !/^https:\/\//i.test(base)) throw new HttpError(400, 'URL base HTTPS não configurada.')
  const map: Record<string, [string, string]> = {
    lote_guias: ['url_lote_guias', 'tissLoteGuias'],
    status_protocolo: ['url_status_protocolo', 'tissSolicitacaoStatusProtocolo'],
    status_autorizacao: ['url_status_autorizacao', 'tissSolicitacaoStatusAutorizacao'],
    elegibilidade: ['url_verifica_elegibilidade', 'tissVerificaElegibilidade'],
    recurso_glosa: ['url_recurso_glosa', 'tissRecursoGlosa'],
    status_recurso_glosa: ['url_status_recurso_glosa', 'tissSolicitacaoStatusRecursoGlosa'],
    solicitacao_demonstrativo: ['url_solicitacao_demonstrativo', 'tissSolicitacaoDemonstrativoRetorno'],
    cancelamento: ['url_cancelamento', 'tissCancelaGuia'],
    comprovante: ['url_comprovante', 'wsGerarProtocolo'],
    documentos: ['url_documentos', 'EnvioDocumentos'],
  }
  const entry = map[kind]
  if (!entry) throw new HttpError(400, 'Tipo de endpoint TISS inválido.')
  return mergeEndpoint(base, config?.[entry[0]], entry[1])
}

const decodeBase64 = (value: string) => Uint8Array.from(atob(value.replace(/\s+/g, '')), (char) => char.charCodeAt(0))

export const pfxToPem = (config: any) => {
  const raw = trim(config?.certificado_base64)
  if (!raw) throw new HttpError(400, 'Certificado digital não configurado.')
  try {
    const decoded = new TextDecoder().decode(decodeBase64(raw))
    if (decoded.includes('-----BEGIN CERTIFICATE-----') && decoded.includes('PRIVATE KEY-----')) {
      const certMatch = decoded.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/)
      const keyMatch = decoded.match(/-----BEGIN (?:RSA )?PRIVATE KEY-----[\s\S]+?-----END (?:RSA )?PRIVATE KEY-----/)
      if (certMatch && keyMatch) return { cert: certMatch[0], key: keyMatch[0] }
    }
  } catch {
    // tenta PKCS#12 abaixo
  }

  try {
    const binary = forge.util.decode64(raw.replace(/\s+/g, ''))
    const asn1 = forge.asn1.fromDer(binary)
    const p12 = forge.pkcs12.pkcs12FromAsn1(asn1, false, String(config?.certificado_senha || ''))
    const certBags = p12.getBags({ bagType: forge.pki.oids.certBag })?.[forge.pki.oids.certBag] || []
    const keyBags = [
      ...(p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })?.[forge.pki.oids.pkcs8ShroudedKeyBag] || []),
      ...(p12.getBags({ bagType: forge.pki.oids.keyBag })?.[forge.pki.oids.keyBag] || []),
    ]
    const cert = certBags[0]?.cert ? forge.pki.certificateToPem(certBags[0].cert) : ''
    const key = keyBags[0]?.key ? forge.pki.privateKeyToPem(keyBags[0].key) : ''
    if (!cert || !key) throw new Error('Certificado ou chave privada ausente no arquivo.')
    return { cert, key }
  } catch (error) {
    throw new HttpError(400, `Não foi possível abrir o certificado digital: ${error instanceof Error ? error.message : 'arquivo inválido'}.`)
  }
}

const oauthToken = async (config: any) => {
  const tokenUrl = assertHttpsOrRelative(config?.oauth_token_url, 'Token endpoint OAuth2')
  if (!tokenUrl || !/^https:\/\//i.test(tokenUrl)) throw new HttpError(400, 'Token endpoint OAuth2 HTTPS não configurado.')
  const clientId = trim(config?.oauth_client_id)
  const clientSecret = trim(config?.oauth_client_secret)
  if (!clientId || !clientSecret) throw new HttpError(400, 'Client ID e Client Secret OAuth2 não configurados.')

  const credentialScope = trim(config?._unit_config_id || config?._requested_unidade_id || config?.id)
  const cacheKey = [credentialScope, tokenUrl, clientId].join('|')
  const cached = tokenCache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now() + 30_000) return cached.token

  const body = new URLSearchParams({ grant_type: 'client_credentials' })
  const scope = trim(config?.oauth_scope)
  const audience = trim(config?.oauth_audience)
  if (scope) body.set('scope', scope)
  if (audience) body.set('audience', audience)

  const method = String(config?.oauth_client_auth_method || 'BASIC').toUpperCase()
  const headers: Record<string, string> = { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }
  if (method === 'POST') {
    body.set('client_id', clientId)
    body.set('client_secret', clientSecret)
  } else {
    headers.Authorization = `Basic ${btoa(`${clientId}:${clientSecret}`)}`
  }

  const response = await fetch(tokenUrl, { method: 'POST', headers, body: body.toString(), redirect: 'error' })
  const text = await response.text()
  let payload: any = null
  try { payload = JSON.parse(text) } catch { payload = null }
  if (!response.ok || !payload?.access_token) {
    const detail = trim(payload?.error_description || payload?.error || '')
    throw new HttpError(502, `Falha ao obter token OAuth2 da operadora (HTTP ${response.status})${detail ? `: ${detail}` : '.'}`)
  }
  const expiresIn = Math.max(60, Number(payload.expires_in || 300))
  tokenCache.set(cacheKey, { token: String(payload.access_token), expiresAt: Date.now() + expiresIn * 1000 })
  return String(payload.access_token)
}

type TissFetchOptions = {
  gzip?: boolean
  soapAction?: string
  detectProviderFault?: boolean
  preventRedirect?: boolean
}

const requestHeaders = async (config: any, options: TissFetchOptions = {}) => {
  const orizon = isOrizonProvider(config)
  const headers: Record<string, string> = {
    'Content-Type': 'text/xml; charset=utf-8',
    Accept: 'text/xml, application/soap+xml',
    SOAPAction: options.soapAction ?? '',
  }
  if (options.gzip) {
    headers['Content-Encoding'] = 'gzip'
    headers['Accept-Encoding'] = 'gzip'
  }

  const authType = String(config?.auth_type || 'NONE').toUpperCase()
  const basicAuthMode = String(config?.basic_auth_mode || 'HTTP_BASIC').toUpperCase()
  if (authType === 'BASIC') {
    if (!config?.login || !config?.senha) throw new HttpError(400, orizon
      ? 'Login e Chave de Transmissão Orizon não configurados.'
      : 'Login e senha TISS não configurados.')
    if (!orizon && ['HTTP_BASIC', 'BOTH'].includes(basicAuthMode)) {
      headers.Authorization = `Basic ${btoa(`${config.login}:${config.senha}`)}`
    }
  } else if (authType === 'API_KEY') {
    if (!config?.api_key) throw new HttpError(400, 'API key TISS não configurada.')
    headers[String(config?.api_key_header || 'X-API-Key')] = String(config.api_key)
  } else if (authType === 'OAUTH2') {
    headers.Authorization = `Bearer ${await oauthToken(config)}`
  } else if (
    authType === 'CERTIFICATE' &&
    config?.login &&
    config?.senha &&
    !orizon &&
    ['HTTP_BASIC', 'BOTH'].includes(basicAuthMode)
  ) {
    headers.Authorization = `Basic ${btoa(`${config.login}:${config.senha}`)}`
  }
  return headers
}

const gzipUtf8 = async (value: string) => {
  const source = new Blob([new TextEncoder().encode(value)]).stream()
  const compressed = source.pipeThrough(new CompressionStream('gzip'))
  return new Uint8Array(await new Response(compressed).arrayBuffer())
}

const validateProviderPayload = (config: any, body: string) => {
  if (!isOrizonProvider(config)) return
  if (/<(?:[\w.-]+:)?recursoGuia\b/i.test(body)) assertOrizonResourceBatch(body)
}

const isOrizonStatusProtocolEndpoint = (endpoint: string) => /tissSolicitacaoStatusProtocolo/i.test(endpoint)

const shouldRetryOrizonStatusWithoutGzip = (endpoint: string, config: any, faultString: string) => {
  if (!isOrizonProvider(config)) return false
  if (!['4.02.00', '4.03.00'].includes(String(config?.versao_padrao || ''))) return false
  if (!isOrizonStatusProtocolEndpoint(endpoint)) return false
  return /0x1f|hexadecimal value 0x1f|invalid character\.\s*line 1,\s*position 1/i.test(faultString)
}

export const fetchTiss = async (endpoint: string, config: any, body: string, options: TissFetchOptions = {}) => {
  const controller = new AbortController()
  const timeout = Math.min(180, Math.max(5, Number(config?.timeout_segundos || 60))) * 1000
  const timer = setTimeout(() => controller.abort(), timeout)
  let client: Deno.HttpClient | null = null
  try {
    assertTissPayloadBeforeTransport(config, body)
    validateProviderPayload(config, body)
    const orizon = isOrizonProvider(config)
    const authType = String(config?.auth_type || 'BASIC').toUpperCase()
    if (orizon && authType === 'CERTIFICATE') {
      if (!trim(config?.certificado_base64)) {
        throw new HttpError(400, 'Certificado digital Orizon não configurado para o modo de autenticação por certificado.')
      }
      const { cert, key } = pfxToPem(config)
      client = Deno.createHttpClient({ cert, key })
    } else if (!orizon && authType === 'CERTIFICATE') {
      const { cert, key } = pfxToPem(config)
      client = Deno.createHttpClient({ cert, key })
    }
    const effectiveOptions: TissFetchOptions = {
      ...options,
      gzip: options.gzip ?? orizonRequiresGzip(config),
    }
    const buildInit = async (gzip: boolean) => {
      const requestOptions: TissFetchOptions = { ...effectiveOptions, gzip }
      const init: any = {
        method: 'POST',
        headers: await requestHeaders(config, requestOptions),
        body: gzip ? await gzipUtf8(body) : body,
        signal: controller.signal,
        redirect: effectiveOptions.preventRedirect ? 'error' : 'follow',
      }
      if (client) init.client = client
      return init
    }

    let response: Response = await (fetch as any)(endpoint, await buildInit(Boolean(effectiveOptions.gzip)))
    if (orizon && effectiveOptions.detectProviderFault !== false) {
      let responseText = await response.clone().text()
      let fault = extractOrizonFault(responseText)

      if (
        fault &&
        Boolean(effectiveOptions.gzip) &&
        shouldRetryOrizonStatusWithoutGzip(endpoint, config, fault.faultString || fault.message || '')
      ) {
        console.warn('Orizon não descompactou Content-Encoding:gzip no status; repetindo uma vez com XML puro.')
        response = await (fetch as any)(endpoint, await buildInit(false))
        responseText = await response.clone().text()
        fault = extractOrizonFault(responseText)
      }

      if (fault) {
        const status = isOrizonStatusProtocolEndpoint(endpoint) ? 200 : (response.ok ? 422 : 502)
        throw new HttpError(status, `Orizon: ${fault.message}${fault.code ? ` (${fault.code})` : ''}.`)
      }
    }
    return response
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') throw new HttpError(504, 'Tempo limite excedido ao chamar o webservice da operadora.')
    if (error instanceof HttpError) throw error
    throw new HttpError(502, `Falha de transporte TISS: ${error instanceof Error ? error.message : 'erro desconhecido'}.`)
  } finally {
    clearTimeout(timer)
    client?.close()
  }
}
