import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.102.1'
import { HttpError } from '../_shared/auth.ts'
import { assertTissVersion, TISS_DEFAULT_VERSION } from '../_shared/tiss.ts'
import { endpointFor, fetchTiss } from '../_shared/tissTransport.ts'
import { requestDemonstrative, requestStatusResource } from '../_shared/tissRequests.ts'
import { persistIncomingXml } from '../_shared/tissQueue.ts'

const nowIso = () => new Date().toISOString()
const trim = (value: unknown) => String(value ?? '').trim()
const digits = (value: unknown) => String(value || '').replace(/\D/g, '')
const asArray = (value: unknown) => Array.isArray(value) ? value : []

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
})

const shouldRun = (config: any) => {
  if (!config?.sincronizacao_automatica || config?.ativo === false) return false
  const interval = Math.max(15, Number(config?.intervalo_sincronizacao_minutos || 60)) * 60_000
  const last = config?.ultima_sincronizacao_em ? Date.parse(config.ultima_sincronizacao_em) : 0
  return !last || !Number.isFinite(last) || Date.now() - last >= interval
}

const requireSoap = (response: Response, text: string) => {
  const recognizable = /<[^>]*(Envelope|Fault|mensagemTISS|demonstrativo|situacao|protocolo)[^>]*>/i.test(text)
  if (!response.ok && !recognizable) throw new HttpError(502, `Operadora respondeu HTTP ${response.status} sem XML TISS/SOAP reconhecível.`)
}

async function verifyKey(admin: any, req: Request) {
  const key = trim(req.headers.get('x-medsync-sync-key'))
  if (!key) throw new HttpError(401, 'Chave interna de sincronização ausente.')
  const { data, error } = await admin.rpc('verify_tiss_sync_key', { p_key: key })
  if (error || data !== true) throw new HttpError(403, 'Chave interna de sincronização inválida.')
}

async function syncAnalysis(admin: any, config: any, convenio: any) {
  const { data: concs, error } = await admin.from('conciliacoes')
    .select('id, protocolo, status')
    .eq('tenant_id', convenio.tenant_id).eq('convenio_id', convenio.id)
    .not('protocolo', 'is', null)
    .not('status', 'in', '(cancelada,quitada)')
    .order('updated_at', { ascending: false }).limit(90)
  if (error) throw error
  const protocols = [...new Set((concs || []).map((row: any) => trim(row.protocolo)).filter(Boolean))].slice(0, 90)
  if (!protocols.length) return { requisicoes: 0, mensagens: 0, detalhe: 'sem protocolos elegíveis' }

  let requests = 0
  let messages = 0
  for (let offset = 0; offset < protocols.length; offset += 30) {
    const batch = protocols.slice(offset, offset + 30)
    const request = requestDemonstrative(config, digits(convenio.registro_ans || convenio.codigo_ans), { tipo: 'ANALISE_CONTA', protocolos: batch })
    const endpoint = endpointFor(config, 'solicitacao_demonstrativo')
    const response = await fetchTiss(endpoint, config, request.xml)
    const text = await response.text()
    requireSoap(response, text)
    const queued = await persistIncomingXml({ admin, tenantId: convenio.tenant_id, convenioId: convenio.id, requestProtocol: request.requestProtocol, expectedType: request.expectedType, endpoint, httpStatus: response.status, requestedVersion: config.versao_padrao || TISS_DEFAULT_VERSION, xml: text, origem: 'cron_webservice' })
    requests += 1
    if (!queued?.duplicate) messages += 1
  }
  return { requisicoes: requests, mensagens: messages }
}

async function syncResources(admin: any, config: any, convenio: any) {
  const { data: resources, error } = await admin.from('recursos')
    .select('id, conciliacao_id, numero_protocolo, status, updated_at')
    .eq('tenant_id', convenio.tenant_id)
    .not('numero_protocolo', 'is', null)
    .not('status', 'in', '(deferido,indeferido,cancelado)')
    .order('updated_at', { ascending: false }).limit(100)
  if (error) throw error

  const unique = new Map<string, string | null>()
  for (const row of resources || []) {
    const protocol = trim(row.numero_protocolo)
    if (protocol && !unique.has(protocol)) unique.set(protocol, row.conciliacao_id || null)
  }
  let requests = 0
  let messages = 0
  for (const [protocol, conciliacaoId] of [...unique.entries()].slice(0, 50)) {
    const endpoint = endpointFor(config, 'status_recurso_glosa')
    const xml = requestStatusResource(config, digits(convenio.registro_ans || convenio.codigo_ans), protocol)
    const response = await fetchTiss(endpoint, config, xml)
    const text = await response.text()
    requireSoap(response, text)
    const queued = await persistIncomingXml({ admin, tenantId: convenio.tenant_id, convenioId: convenio.id, conciliacaoId, requestProtocol: protocol, expectedType: 'STATUS_RECURSO_GLOSA', endpoint, httpStatus: response.status, requestedVersion: config.versao_padrao || TISS_DEFAULT_VERSION, xml: text, origem: 'cron_webservice' })
    requests += 1
    if (!queued?.duplicate) messages += 1
  }
  return { requisicoes: requests, mensagens: messages }
}

async function syncPayments(admin: any, config: any, convenio: any) {
  const paymentType = trim(config.tipo_demonstrativo_pagamento_auto)
  if (!paymentType) return { requisicoes: 0, mensagens: 0, detalhe: 'tipo de demonstrativo de pagamento não configurado' }
  const competence = new Date().toISOString().slice(0, 7)
  const request = requestDemonstrative(config, digits(convenio.registro_ans || convenio.codigo_ans), { tipo: 'PAGAMENTO', tipo_demonstrativo: paymentType, competencia: competence })
  const endpoint = endpointFor(config, 'solicitacao_demonstrativo')
  const response = await fetchTiss(endpoint, config, request.xml)
  const text = await response.text()
  requireSoap(response, text)
  const queued = await persistIncomingXml({ admin, tenantId: convenio.tenant_id, convenioId: convenio.id, expectedType: request.expectedType, endpoint, httpStatus: response.status, requestedVersion: config.versao_padrao || TISS_DEFAULT_VERSION, xml: text, origem: 'cron_webservice' })
  return { requisicoes: 1, mensagens: queued?.duplicate ? 0 : 1, competencia }
}

async function runConfig(admin: any, config: any) {
  assertTissVersion(config.versao_padrao || TISS_DEFAULT_VERSION)
  const { data: convenio, error } = await admin.from('convenios').select('id, tenant_id, nome, registro_ans, codigo_ans').eq('id', config.convenio_id).maybeSingle()
  if (error) throw error
  if (!convenio?.tenant_id) throw new Error('Convênio/tenant não encontrado para sincronização.')

  const types = asArray(config.tipos_demonstrativos).map((item) => String(item))
  const details: Record<string, unknown> = {}
  if (types.includes('ANALISE_CONTA')) details.analise_conta = await syncAnalysis(admin, config, convenio)
  if (types.includes('RETORNO_RECURSO_GLOSA')) details.recurso_glosa = await syncResources(admin, config, convenio)
  if (types.includes('PAGAMENTO')) details.pagamento = await syncPayments(admin, config, convenio)

  await admin.from('convenios_integracao').update({
    ultima_sincronizacao_em: nowIso(),
    ultima_sincronizacao_status: 'sucesso',
    ultima_sincronizacao_detalhes: details,
    updated_at: nowIso(),
  }).eq('id', config.id)
  return { convenio_id: convenio.id, nome: convenio.nome, status: 'sucesso', detalhes: details }
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ success: false, error: 'Método não permitido.' }, 405)
  const supabaseUrl = Deno.env.get('SUPABASE_URL') || ''
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
  try {
    await verifyKey(admin, req)
    const { data: configs, error } = await admin.from('convenios_integracao').select('*').eq('ativo', true).eq('sincronizacao_automatica', true).limit(100)
    if (error) throw error
    const due = (configs || []).filter(shouldRun)
    const results: any[] = []
    for (const config of due) {
      try {
        results.push(await runConfig(admin, config))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Falha desconhecida na sincronização.'
        await admin.from('convenios_integracao').update({
          ultima_sincronizacao_em: nowIso(), ultima_sincronizacao_status: 'erro',
          ultima_sincronizacao_detalhes: { erro: message.slice(0, 1500) }, updated_at: nowIso(),
        }).eq('id', config.id)
        results.push({ convenio_id: config.convenio_id, status: 'erro', erro: message })
      }
    }
    return json({ success: true, data: { elegiveis: due.length, processados: results.length, resultados: results } })
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500
    return json({ success: false, error: error instanceof Error ? error.message : 'Erro interno.' }, status)
  }
})
