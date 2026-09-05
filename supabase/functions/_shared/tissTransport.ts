import forgeImport from 'npm:node-forge@1.3.1'
import { HttpError } from './auth.ts'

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

export const endpointFor = (config: any, kind: string) => {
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
  }
  const entry = map[kind]
  if (!entry) throw new HttpError(400, 'Tipo de endpoint TISS inválido.')
  return mergeEndpoint(base, config?.[entry[0]], entry[1])
}

const decodeBase64 = (value: string) => Uint8Array.from(atob(value.replace(/\s+/g, '')), (char) => char.charCodeAt(0))

const pfxToPem = (config: any) => {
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

  const cacheKey = String(config?.id || `${tokenUrl}|${clientId}`)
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

const requestHeaders = async (config: any) => {
  const headers: Record<string, string> = {
    'Content-Type': 'text/xml; charset=utf-8',
    Accept: 'text/xml, application/soap+xml',
    SOAPAction: '',
  }
  const authType = String(config?.auth_type || 'NONE').toUpperCase()
  if (authType === 'BASIC') {
    if (!config?.login || !config?.senha) throw new HttpError(400, 'Login e senha TISS não configurados.')
    headers.Authorization = `Basic ${btoa(`${config.login}:${config.senha}`)}`
  } else if (authType === 'API_KEY') {
    if (!config?.api_key) throw new HttpError(400, 'API key TISS não configurada.')
    headers[String(config?.api_key_header || 'X-API-Key')] = String(config.api_key)
  } else if (authType === 'OAUTH2') {
    headers.Authorization = `Bearer ${await oauthToken(config)}`
  } else if (authType === 'CERTIFICATE' && config?.login && config?.senha) {
    headers.Authorization = `Basic ${btoa(`${config.login}:${config.senha}`)}`
  }
  return headers
}

export const fetchTiss = async (endpoint: string, config: any, body: string) => {
  const controller = new AbortController()
  const timeout = Math.min(180, Math.max(5, Number(config?.timeout_segundos || 60))) * 1000
  const timer = setTimeout(() => controller.abort(), timeout)
  let client: Deno.HttpClient | null = null
  try {
    if (String(config?.auth_type || '').toUpperCase() === 'CERTIFICATE') {
      const { cert, key } = pfxToPem(config)
      client = Deno.createHttpClient({ cert, key })
    }
    const init: any = {
      method: 'POST',
      headers: await requestHeaders(config),
      body,
      signal: controller.signal,
      redirect: 'follow',
    }
    if (client) init.client = client
    return await (fetch as any)(endpoint, init)
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') throw new HttpError(504, 'Tempo limite excedido ao chamar o webservice da operadora.')
    if (error instanceof HttpError) throw error
    throw new HttpError(502, `Falha de transporte TISS: ${error instanceof Error ? error.message : 'erro desconhecido'}.`)
  } finally {
    clearTimeout(timer)
    client?.close()
  }
}
