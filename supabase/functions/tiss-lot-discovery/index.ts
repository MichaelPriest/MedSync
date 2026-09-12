import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.102.1'
import {
  errorResponse,
  HttpError,
  jsonResponse,
  requireActiveProfile,
  requireRole,
} from '../_shared/auth.ts'
import {
  configuredProviderCodes,
  TISS_DEFAULT_VERSION,
  withProviderCode,
} from '../_shared/tiss.ts'
import { requestDemonstrative } from '../_shared/tissRequests.ts'
import { endpointFor, fetchTiss } from '../_shared/tissTransport.ts'
import { resolveSharedIntegrationCredentials } from '../_shared/tissCredentials.ts'
import { extractAutoConciliationSeeds } from '../_shared/tissAutoConciliation.ts'

const ADMIN_ROLES = ['admin_grupo']
const trim = (value: unknown) => String(value ?? '').trim()
const digits = (value: unknown) => String(value || '').replace(/\D/g, '')
const normalizeIdentifier = (value: unknown) => {
  const text = trim(value).toUpperCase()
  if (!text) return ''
  if (/^\d+$/.test(text)) return text.replace(/^0+(?=\d)/, '')
  return text.replace(/\s+/g, ' ')
}
const normalizeLot = (value: unknown) => trim(value)
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toUpperCase()
  .replace(/[^A-Z0-9]/g, '')
  .replace(/^0+(?=\d)/, '')

const normalizeCompetence = (value: unknown) => {
  const raw = trim(value)
  const match = raw.match(/^(\d{4})[-/]?(\d{2})$/)
  if (!match) throw new HttpError(400, 'Competência inválida. Use AAAA-MM.')
  const month = Number(match[2])
  if (month < 1 || month > 12) throw new HttpError(400, 'Competência inválida. Mês deve estar entre 01 e 12.')
  return `${match[1]}-${match[2]}`
}

const soapLooksRecognizable = (xml: string) => /<[^>]*(Envelope|Fault|mensagemTISS|demonstrativo|operadoraParaPrestador)[^>]*>/i.test(xml)
const xmlValue = (xml: string, tag: string) => {
  const match = String(xml || '').match(new RegExp(`<(?:[\\w.-]+:)?${tag}\\b[^>]*>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?${tag}>`, 'i'))
  return trim((match?.[1] || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').slice(0, 500)
}

async function loadConvenio(admin: any, tenantId: string, convenioId: string) {
  const { data, error } = await admin.from('convenios')
    .select('id, tenant_id, nome, registro_ans, codigo_ans')
    .eq('id', convenioId)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (error) throw error
  if (!data) throw new HttpError(404, 'Convênio não encontrado nesta organização.')
  return data
}

async function loadConfig(admin: any, tenantId: string, convenioId: string) {
  await loadConvenio(admin, tenantId, convenioId)
  const { data, error } = await admin.from('convenios_integracao')
    .select('*')
    .eq('convenio_id', convenioId)
    .maybeSingle()
  if (error) throw error
  if (!data) throw new HttpError(404, 'Integração TISS não configurada para este convênio.')
  if (data.ativo === false) throw new HttpError(409, 'Integração TISS está desativada para este convênio.')
  return resolveSharedIntegrationCredentials(admin, data)
}

async function configuredOperators(admin: any, tenantId: string) {
  const { data, error } = await admin.from('convenios')
    .select('id, nome, registro_ans, codigo_ans, convenios_integracao!inner(ativo, versao_padrao, sincronizacao_automatica)')
    .eq('tenant_id', tenantId)
    .eq('convenios_integracao.ativo', true)
    .order('nome')
  if (error) throw error
  return (data || []).map((item: any) => {
    const integration = Array.isArray(item.convenios_integracao) ? item.convenios_integracao[0] : item.convenios_integracao
    return {
      id: item.id,
      nome: item.nome,
      registro_ans: digits(item.registro_ans || item.codigo_ans),
      versao_tiss: integration?.versao_padrao || TISS_DEFAULT_VERSION,
      sincronizacao_automatica: Boolean(integration?.sincronizacao_automatica),
    }
  })
}

async function existingIdentifiers(admin: any, tenantId: string, convenioId: string) {
  const { data, error } = await admin.from('conciliacoes')
    .select('protocolo, numero_lote')
    .eq('tenant_id', tenantId)
    .eq('convenio_id', convenioId)
    .limit(3000)
  if (error) throw error
  const protocols = new Set<string>()
  const lots = new Set<string>()
  for (const row of data || []) {
    const protocol = normalizeIdentifier(row.protocolo)
    const lot = normalizeLot(row.numero_lote)
    if (protocol) protocols.add(protocol)
    if (lot) lots.add(lot)
  }
  return { protocols, lots }
}

const scopedConfigs = (config: any, requestedCode: string) => {
  if (requestedCode) return [withProviderCode(config, requestedCode)]
  const mappings = configuredProviderCodes(config)
  if (!mappings.length) return [config]
  return mappings.map((item) => withProviderCode(config, item.codigo))
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return jsonResponse({ success: false, error: 'Método não permitido.' }, 405, req)

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || ''
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })

  try {
    if (!supabaseUrl || !serviceRoleKey) throw new HttpError(500, 'Configuração interna do Supabase indisponível.')
    const { profile } = await requireActiveProfile(req, admin)
    requireRole(profile, ADMIN_ROLES)
    const body = await req.json().catch(() => ({}))
    const action = trim(body?.acao || 'diagnosticar')

    if (action === 'listar_operadoras') {
      return jsonResponse({ success: true, data: await configuredOperators(admin, profile.tenant_id) }, 200, req)
    }
    if (action !== 'diagnosticar') throw new HttpError(400, 'Ação de descoberta de lotes inválida.')

    const convenioId = trim(body?.convenio_id)
    if (!convenioId) throw new HttpError(400, 'Convênio não informado.')
    const competence = normalizeCompetence(body?.competencia)
    const convenio = await loadConvenio(admin, profile.tenant_id, convenioId)
    const config = await loadConfig(admin, profile.tenant_id, convenioId)
    const operatorAns = digits(convenio.registro_ans || convenio.codigo_ans)
    const requestedCode = trim(body?.codigo_prestador_operadora)
    const existing = await existingIdentifiers(admin, profile.tenant_id, convenioId)
    const results = []

    for (const scopedConfig of scopedConfigs(config, requestedCode)) {
      const providerCode = trim(scopedConfig?._codigo_prestador_resolvido || scopedConfig?.codigo_prestador_operadora) || null
      const request = requestDemonstrative(scopedConfig, operatorAns, {
        tipo: 'PAGAMENTO',
        tipo_demonstrativo: trim(scopedConfig?.tipo_demonstrativo_pagamento_auto) || '1',
        competencia: competence,
      })
      const endpoint = endpointFor(scopedConfig, 'solicitacao_demonstrativo')
      const response = await fetchTiss(endpoint, scopedConfig, request.xml, { detectProviderFault: false })
      const responseXml = await response.text()
      const recognizable = soapLooksRecognizable(responseXml)
      const faultCode = xmlValue(responseXml, 'tissFault') || xmlValue(responseXml, 'faultcode') || null
      const faultMessage = xmlValue(responseXml, 'faultstring') || null
      const seeds = response.ok && recognizable
        ? extractAutoConciliationSeeds(responseXml, request.expectedType)
        : []

      const lots = seeds.map((seed) => {
        const normalizedProtocol = normalizeIdentifier(seed.protocol)
        const normalizedLot = normalizeLot(seed.lot)
        const exists = Boolean(
          (normalizedProtocol && existing.protocols.has(normalizedProtocol)) ||
          (normalizedLot && existing.lots.has(normalizedLot))
        )
        return {
          protocolo: seed.protocol || null,
          lote: seed.lot || null,
          existente_medsync: exists,
          novo_no_medsync: !exists,
        }
      })

      results.push({
        codigo_prestador_operadora: providerCode,
        http_status: response.status,
        soap_reconhecido: recognizable,
        resultado: !response.ok
          ? 'erro_operadora'
          : lots.length
            ? 'lotes_encontrados'
            : 'sem_lotes_no_demonstrativo',
        fault_code: faultCode,
        fault_message: faultMessage,
        lotes: lots,
        total_encontrado: lots.length,
        novos_no_medsync: lots.filter((item) => item.novo_no_medsync).length,
      })
    }

    return jsonResponse({
      success: true,
      data: {
        modo: 'somente_leitura',
        persistiu_retorno: false,
        alterou_financeiro: false,
        criou_conciliacao: false,
        operadora: convenio.nome,
        registro_ans: operatorAns,
        competencia: competence,
        estrategia: 'DEMONSTRATIVO_PAGAMENTO_POR_COMPETENCIA',
        resultados: results,
        limite_tiss_padrao: 'O TISS padrão não possui operação para listar todos os lotes abertos do portal. Este diagnóstico encontra somente lotes que a operadora expõe no demonstrativo de pagamento da competência. Lotes ainda não pagos podem exigir API/integração específica do portal da operadora.',
      },
    }, 200, req)
  } catch (error) {
    return errorResponse(error, req)
  }
})
