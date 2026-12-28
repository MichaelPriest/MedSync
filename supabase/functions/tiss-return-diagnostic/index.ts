import { readTissXml } from '../_shared/tissPackedXml.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.102.1'
import { normalizeTissReturnXml, TISS_RETURN_TYPES } from '../_shared/tiss-return.ts'
import { normalizeResourceReturnGroups } from '../_shared/tissResourceReturn.ts'
import { readArchivedDiagnostic } from '../_shared/tissArchiveHistory.ts'

const STORAGE_BUCKET = 'anexos'
const trim = (value: unknown) => String(value ?? '').trim()
const asObject = (value: unknown): Record<string, any> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : {}
const asArray = (value: unknown): any[] => Array.isArray(value) ? value : []
const money = (value: unknown) => Number.isFinite(Number(value)) ? Number(value) : 0

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
})

async function verifyKey(admin: any, req: Request) {
  const key = trim(req.headers.get('x-medsync-sync-key'))
  if (!key) throw new Error('Chave interna de sincronização ausente.')
  const { data, error } = await admin.rpc('verify_tiss_sync_key', { p_key: key })
  if (error || data !== true) throw new Error('Chave interna de sincronização inválida.')
}

const guideSummary = (guide: any) => ({
  numero_guia_prestador: trim(guide?.numero_guia_prestador) || null,
  numero_guia_operadora: trim(guide?.numero_guia_operadora) || null,
  valor_informado: money(guide?.valor_informado),
  valor_processado: money(guide?.valor_processado),
  valor_liberado: money(guide?.valor_liberado),
  valor_glosa: money(guide?.valor_glosa),
})

const analysisSummary = (item: any) => ({
  numero_protocolo: trim(item?.numero_protocolo) || null,
  numero_lote: trim(item?.numero_lote) || null,
  data_protocolo: trim(item?.data_protocolo) || null,
  totais: asObject(item?.totais),
  guias: asArray(item?.guias).map(guideSummary),
  quantidade_glosas: asArray(item?.glosas).length,
})

const paymentSummary = (item: any) => ({
  numero_protocolo: trim(item?.numero_protocolo) || null,
  numero_lote: trim(item?.numero_lote) || null,
  data_pagamento: trim(item?.data_pagamento) || null,
  tipo_pagamento_tiss: trim(item?.tipo_pagamento_tiss) || null,
  valor_informado: money(item?.valor_informado),
  valor_processado: money(item?.valor_processado),
  valor_liberado: money(item?.valor_liberado),
  valor_glosa: money(item?.valor_glosa),
  guias: asArray(item?.guias).map(guideSummary),
})

const resourceSummary = (item: any) => ({
  numero_protocolo: trim(item?.numero_protocolo) || null,
  numero_protocolo_recursado: trim(item?.numero_protocolo_recursado) || null,
  numero_lote: trim(item?.numero_lote) || null,
  data_resposta: trim(item?.data_resposta) || null,
  status: trim(item?.status) || null,
  valor_recursado: money(item?.valor_recursado),
  valor_deferido: money(item?.valor_deferido),
  valor_indeferido: money(item?.valor_indeferido),
  itens: asArray(item?.itens).map((detail) => ({
    numero_guia_prestador: trim(detail?.numero_guia_prestador) || null,
    numero_guia_operadora: trim(detail?.numero_guia_operadora) || null,
    codigo_procedimento: trim(detail?.codigo_procedimento) || null,
    sequencial_item: trim(detail?.sequencial_item) || null,
    valor_recursado: money(detail?.valor_recursado),
    valor_deferido: money(detail?.valor_deferido),
    valor_indeferido: money(detail?.valor_indeferido),
    status: trim(detail?.status) || null,
  })),
})

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ success: false, error: 'Método não permitido.' }, 405)
  const supabaseUrl = Deno.env.get('SUPABASE_URL') || ''
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
  if (!supabaseUrl || !serviceRoleKey) return json({ success: false, error: 'Configuração interna indisponível.' }, 500)
  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })

  try {
    await verifyKey(admin, req)
    const body = await req.json().catch(() => ({}))
    const messageId = trim(body?.mensagem_id)
    if (!/^[0-9a-f-]{36}$/i.test(messageId)) return json({ success: false, error: 'mensagem_id inválido.' }, 400)

    const { data: activeQueue, error: queueError } = await admin.from('tiss_mensagens_recebidas')
      .select('id, tenant_id, convenio_id, conciliacao_id, tipo_mensagem, versao_tiss, numero_protocolo, numero_demonstrativo, storage_path, hash_sha256, metadata')
      .eq('id', messageId).maybeSingle()
    if (queueError) throw queueError
    let queue = activeQueue
    let xml = ''
    if (queue?.storage_path) {
      const row=queue
      const {blob}=await readTissXml(admin,row,()=>admin.storage.from(STORAGE_BUCKET).download(row.storage_path))
      xml = await blob.text()
    } else if (!queue) {
      const archived = await readArchivedDiagnostic(admin,messageId)
      if(!archived)return json({ success: false, error: 'Mensagem TISS/XML não encontrado.' }, 404)
      queue=archived.queue
      xml=archived.xml
    } else return json({ success: false, error: 'Mensagem TISS/XML não encontrado.' }, 404)
    if (!xml.trim()) throw new Error('XML armazenado está vazio.')

    const expectedType = trim(asObject(queue.metadata).tipo_esperado)
    const supported = Object.values(TISS_RETURN_TYPES)
    const queueType = supported.includes(queue.tipo_mensagem)
      ? queue.tipo_mensagem
      : supported.includes(expectedType) ? expectedType : undefined
    const normalized = normalizeTissReturnXml(xml, { version: queue.versao_tiss || undefined, type: queueType })
    const payload = asObject(normalized.payload)
    const analyses = asArray(payload.analises)
    const movements = asArray(payload.movimentos)
    const resourceTypes = new Set([TISS_RETURN_TYPES.RETORNO_RECURSO_GLOSA, TISS_RETURN_TYPES.STATUS_RECURSO_GLOSA])
    const resources = resourceTypes.has(normalized.tipo_mensagem)
      ? normalizeResourceReturnGroups(xml, normalized.tipo_mensagem)
      : []

    return json({
      success: true,
      data: {
        mensagem_id: queue.id,
        convenio_id: queue.convenio_id,
        conciliacao_id_original: queue.conciliacao_id,
        tipo_mensagem: normalized.tipo_mensagem,
        versao_tiss: normalized.versao_tiss,
        numero_demonstrativo: normalized.numero_demonstrativo || queue.numero_demonstrativo || null,
        numero_protocolo_inicial: normalized.numero_protocolo || queue.numero_protocolo || null,
        totais_gerais: asObject(payload.totais),
        analises: (analyses.length ? analyses : normalized.tipo_mensagem === TISS_RETURN_TYPES.ANALISE_CONTA ? [payload] : []).map(analysisSummary),
        pagamentos: ([TISS_RETURN_TYPES.PAGAMENTO, TISS_RETURN_TYPES.PAGAMENTO_ODONTOLOGICO].includes(normalized.tipo_mensagem)
          ? (movements.length ? movements : [payload]) : []).map(paymentSummary),
        recursos: resources.map(resourceSummary),
      },
    })
  } catch (error) {
    return json({ success: false, error: error instanceof Error ? error.message : 'Falha no diagnóstico TISS.' }, 422)
  }
})
