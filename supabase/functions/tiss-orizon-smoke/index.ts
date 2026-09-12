import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.102.1'
import { HttpError } from '../_shared/auth.ts'
import {
  configuredProviderCodes,
  extractXmlTag,
  TISS_DEFAULT_VERSION,
  withProviderCode,
} from '../_shared/tiss.ts'
import { requestStatusProtocol } from '../_shared/tissRequests.ts'
import { endpointFor, fetchTiss } from '../_shared/tissTransport.ts'
import { buildStatusProtocolRequestDiagnostic, type StatusProtocolRequestDiagnostic } from '../_shared/tissStatusProtocolDiagnostic.ts'
import { resolveSharedIntegrationCredentials } from '../_shared/tissCredentials.ts'
import {
  assertOrizonVersion,
  isOrizonProvider,
  normalizeOrizonProtocolStatus,
  orizonEndpointPreset,
} from '../_shared/tissProviders/orizon.ts'

const trim = (value: unknown) => String(value ?? '').trim()
const digits = (value: unknown) => String(value || '').replace(/\D/g, '')
const uuid = (value: unknown) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(trim(value))

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
})

async function verifyKey(admin: any, req: Request) {
  const key = trim(req.headers.get('x-medsync-sync-key'))
  if (!key) throw new HttpError(401, 'Chave interna de diagnóstico ausente.')
  const { data, error } = await admin.rpc('verify_tiss_sync_key', { p_key: key })
  if (error || data !== true) throw new HttpError(403, 'Chave interna de diagnóstico inválida.')
}

const requireRecognizableSoap = (response: Response, xml: string) => {
  const recognizable = /<[^>]*(Envelope|Fault|mensagemTISS|situacao|statusProtocolo|protocolo)[^>]*>/i.test(xml)
  if (!recognizable) throw new HttpError(502, `Orizon respondeu HTTP ${response.status}, mas sem XML TISS/SOAP reconhecível.`)
  if (!response.ok) throw new HttpError(502, `Orizon respondeu HTTP ${response.status}.`)
}

const normalizeDiagnosticEnvironment = (value: unknown) => {
  const environment = trim(value).toUpperCase()
  if (!environment) return ''
  if (!['HOMOLOG', 'PRODUCTION'].includes(environment)) {
    throw new HttpError(400, 'Ambiente diagnóstico inválido. Use HOMOLOG ou PRODUCTION.')
  }
  return environment
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ success: false, error: 'Método não permitido.' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || ''
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
  let requestDiagnostic: StatusProtocolRequestDiagnostic | null = null

  try {
    if (!supabaseUrl || !serviceRoleKey) throw new HttpError(500, 'Configuração interna do Supabase indisponível.')
    await verifyKey(admin, req)
    const body = await req.json().catch(() => ({}))
    const convenioId = trim(body?.convenio_id)
    const protocolo = trim(body?.numero_protocolo)
    const providerCode = trim(body?.codigo_prestador_operadora)
    const versionOverride = trim(body?.versao_tiss)
    const environmentOverride = normalizeDiagnosticEnvironment(body?.ambiente)

    if (!uuid(convenioId)) throw new HttpError(400, 'Convênio inválido para diagnóstico Orizon.')
    if (!protocolo || protocolo.length > 80) throw new HttpError(400, 'Informe um protocolo real para o diagnóstico Orizon.')

    const { data: convenio, error: convenioError } = await admin.from('convenios')
      .select('id, tenant_id, nome, registro_ans, codigo_ans')
      .eq('id', convenioId)
      .maybeSingle()
    if (convenioError) throw convenioError
    if (!convenio) throw new HttpError(404, 'Convênio não encontrado.')

    const { data: rawConfig, error: configError } = await admin.from('convenios_integracao')
      .select('*')
      .eq('convenio_id', convenioId)
      .maybeSingle()
    if (configError) throw configError
    if (!rawConfig || !isOrizonProvider(rawConfig)) throw new HttpError(409, 'Convênio não está configurado no provider Orizon/Fature.')

    let config = await resolveSharedIntegrationCredentials(admin, rawConfig)
    const configuredVersion = trim(config.versao_padrao || TISS_DEFAULT_VERSION)
    const configuredEnvironment = normalizeDiagnosticEnvironment(config.integration_environment || 'HOMOLOG')
    const diagnosticVersion = versionOverride ? assertOrizonVersion(versionOverride) : configuredVersion
    const diagnosticEnvironment = environmentOverride || configuredEnvironment

    if (versionOverride || environmentOverride) {
      config = {
        ...config,
        versao_padrao: diagnosticVersion,
        integration_environment: diagnosticEnvironment,
        url_status_protocolo: orizonEndpointPreset(
          diagnosticVersion,
          diagnosticEnvironment,
          'status_protocolo',
        ),
      }
    }

    const mappings = configuredProviderCodes(config)
    if (providerCode) {
      config = withProviderCode(config, providerCode)
    } else if (mappings.length === 1) {
      config = withProviderCode(config, mappings[0].codigo)
    } else if (mappings.length > 1) {
      throw new HttpError(409, 'Há múltiplos códigos de prestador. Informe codigo_prestador_operadora explicitamente para o teste.')
    }

    const operatorAns = digits(convenio.registro_ans || convenio.codigo_ans)
    const endpoint = endpointFor(config, 'status_protocolo')
    const requestXml = requestStatusProtocol(config, operatorAns, protocolo)
    requestDiagnostic = buildStatusProtocolRequestDiagnostic({
      config,
      operatorAns,
      protocol: protocolo,
      endpoint,
      requestXml,
    })

    const response = await fetchTiss(endpoint, config, requestXml)
    const responseXml = await response.text()
    requireRecognizableSoap(response, responseXml)

    const rawStatus = extractXmlTag(responseXml, 'statusProtocolo') || extractXmlTag(responseXml, 'situacaoProtocolo') || extractXmlTag(responseXml, 'situacao')
    const status = normalizeOrizonProtocolStatus(rawStatus)

    return json({ success: true, data: {
      modo: 'somente_leitura',
      persistiu_retorno: false,
      alterou_financeiro: false,
      override_diagnostico: Boolean(versionOverride || environmentOverride),
      convenio_id: convenio.id,
      operadora: convenio.nome,
      registro_ans: operatorAns,
      ambiente_configurado: configuredEnvironment,
      ambiente: diagnosticEnvironment,
      versao_configurada: configuredVersion,
      versao_tiss: config.versao_padrao || TISS_DEFAULT_VERSION,
      endpoint,
      protocolo_solicitado: protocolo,
      codigo_prestador_operadora: trim(config._codigo_prestador_resolvido || config.codigo_prestador_operadora) || null,
      diagnostico_request: requestDiagnostic,
      http_status: response.status,
      situacao: status.code || rawStatus || null,
      situacao_label: status.label || null,
      terminal: Boolean(status.terminal),
      sucesso: Boolean(status.success),
    } })
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500
    const message = error instanceof Error ? error.message : 'Falha interna no diagnóstico Orizon.'
    return json({
      success: false,
      error: message.slice(0, 1500),
      ...(requestDiagnostic ? { diagnostico_request: requestDiagnostic } : {}),
    }, status)
  }
})
