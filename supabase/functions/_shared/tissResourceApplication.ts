import { normalizeResourceReturnGroups } from './tissResourceReturn.ts'

const nowIso = () => new Date().toISOString()
const asNumber = (value: unknown) => Number.isFinite(Number(value)) ? Number(value) : 0
const asObject = (value: unknown): Record<string, any> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : {}
const asArray = (value: unknown): any[] => Array.isArray(value) ? value : []
const normalizeIdentifier = (value: unknown) => {
  const text = String(value ?? '').trim().toUpperCase()
  if (!text) return ''
  if (/^\d+$/.test(text)) return text.replace(/^0+(?=\d)/, '')
  return text.replace(/\s+/g, ' ')
}
const validDate = (value: unknown) => {
  const text = String(value ?? '').trim()
  if (!text) return null
  const candidate = /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : text.slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(candidate) ? candidate : null
}

const mapStatus = (raw: unknown, deferred = 0, denied = 0, requested = 0) => {
  const text = String(raw ?? '').trim().toUpperCase()
  if (text.includes('INDEFER') || ['0', 'N', 'NAO', 'NÃO', 'FALSE'].includes(text)) return 'indeferido'
  if (text.includes('PARCIAL')) return 'parcialmente_deferido'
  if (text.includes('DEFER') || text.includes('ACAT') || ['1', 'S', 'SIM', 'TRUE'].includes(text)) {
    if (requested > 0 && deferred > 0 && deferred + 0.005 < requested) return 'parcialmente_deferido'
    return 'deferido'
  }
  if (deferred > 0 && requested > 0 && deferred + 0.005 < requested) return 'parcialmente_deferido'
  if (deferred > 0) return 'deferido'
  if (denied > 0) return 'indeferido'
  if (text.includes('PROTOCO') || text.includes('ANALIS') || text.includes('PROCESS')) return 'protocolado'
  return null
}

const resourceGuideKeys = (row: Record<string, any>, guidesById: Map<string, any>) => {
  const metadata = asObject(row.metadata)
  const guide = row.guia_tiss_id ? guidesById.get(String(row.guia_tiss_id)) : null
  return [...new Set([
    metadata.numero_guia_origem,
    metadata.numero_guia_prestador,
    metadata.numero_guia_operadora,
    guide?.numero_guia_prestador,
    guide?.numero_guia_operadora,
  ].map(normalizeIdentifier).filter(Boolean))]
}

const itemGuideKeys = (item: Record<string, any>) => [...new Set([
  item.numero_guia_prestador,
  item.numero_guia_operadora,
].map(normalizeIdentifier).filter(Boolean))]

const resourceMatchesItem = (row: Record<string, any>, item: Record<string, any>, guidesById: Map<string, any>) => {
  const itemKeys = itemGuideKeys(item)
  if (!itemKeys.length) return false
  const rowKeys = resourceGuideKeys(row, guidesById)
  if (!itemKeys.some((key) => rowKeys.includes(key))) return false
  const metadata = asObject(row.metadata)
  const itemProcedure = normalizeIdentifier(item.codigo_procedimento)
  const rowProcedure = normalizeIdentifier(metadata.codigo_procedimento)
  if (itemProcedure && rowProcedure && itemProcedure !== rowProcedure) return false
  const itemSeq = normalizeIdentifier(item.sequencial_item)
  const rowSeq = normalizeIdentifier(metadata.sequencial_item)
  if (itemSeq && rowSeq && itemSeq !== rowSeq) return false
  return true
}

const responseHistory = (metadata: Record<string, any>, entry: Record<string, any>) => {
  const current = asArray(metadata.retornos_tiss_recurso)
  const key = [entry.tiss_mensagem_id, entry.numero_protocolo, entry.numero_guia_prestador, entry.numero_guia_operadora, entry.codigo_procedimento, entry.sequencial_item].join('|')
  const map = new Map(current.map((item) => {
    const obj = asObject(item)
    return [[obj.tiss_mensagem_id, obj.numero_protocolo, obj.numero_guia_prestador, obj.numero_guia_operadora, obj.codigo_procedimento, obj.sequencial_item].join('|'), obj]
  }))
  map.set(key, entry)
  return [...map.values()]
}

async function recalcConciliationResourceTotals(admin: any, tenantId: string, conciliationId: string) {
  const { data, error } = await admin.from('recursos')
    .select('valor_solicitado, valor_deferido, valor_indeferido, status')
    .eq('tenant_id', tenantId).eq('conciliacao_id', conciliationId)
  if (error) throw error
  const rows = data || []
  const requested = rows.reduce((sum: number, item: any) => sum + Math.max(0, asNumber(item.valor_solicitado)), 0)
  const deferred = rows.reduce((sum: number, item: any) => sum + Math.max(0, asNumber(item.valor_deferido)), 0)
  const denied = rows.reduce((sum: number, item: any) => sum + Math.max(0, asNumber(item.valor_indeferido)), 0)
  const open = rows.reduce((sum: number, item: any) => {
    const status = String(item.status || '')
    if (['deferido', 'indeferido'].includes(status)) return sum
    const requestedItem = Math.max(0, asNumber(item.valor_solicitado))
    const deferredItem = Math.max(0, asNumber(item.valor_deferido))
    const deniedItem = Math.max(0, asNumber(item.valor_indeferido))
    return sum + Math.max(0, requestedItem - deferredItem - deniedItem)
  }, 0)
  const { error: updateError } = await admin.from('conciliacoes').update({
    valor_recurso: requested,
    valor_recurso_deferido: deferred,
    valor_recurso_indeferido: denied,
    valor_recurso_em_aberto: open,
    updated_at: nowIso(),
  }).eq('id', conciliationId).eq('tenant_id', tenantId)
  if (updateError) throw updateError
  return { solicitado: requested, deferido: deferred, indeferido: denied, em_aberto: open }
}

export async function applyResourceReturnGroups({ admin, queue, normalized, xml }: any) {
  const type = String(normalized?.tipo_mensagem || queue?.tipo_mensagem || 'RETORNO_RECURSO_GLOSA')
  let groups = normalizeResourceReturnGroups(xml, type)
  if (!groups.length) groups = [asObject(normalized?.payload)]

  const { data: resources, error: resourcesError } = await admin.from('recursos')
    .select('id, tenant_id, conciliacao_id, guia_tiss_id, numero_protocolo, valor_solicitado, valor_deferido, valor_indeferido, status, metadata, parecer, conciliacoes!inner(id, convenio_id)')
    .eq('tenant_id', queue.tenant_id).eq('conciliacoes.convenio_id', queue.convenio_id).limit(5000)
  if (resourcesError) throw resourcesError

  const guideIds = [...new Set((resources || []).map((row: any) => String(row.guia_tiss_id || '')).filter(Boolean))]
  const guidesById = new Map<string, any>()
  if (guideIds.length) {
    const { data: guides, error: guidesError } = await admin.from('guias_tiss')
      .select('id, numero_guia_prestador, numero_guia_operadora').eq('tenant_id', queue.tenant_id).in('id', guideIds)
    if (guidesError) throw guidesError
    for (const guide of guides || []) guidesById.set(String(guide.id), guide)
  }

  const affectedConciliations = new Set<string>()
  const applications: any[] = []

  for (const group of groups) {
    const protocol = normalizeIdentifier(group.numero_protocolo || normalized?.numero_protocolo || queue?.numero_protocolo)
    let candidates = (resources || []).filter((row: any) => normalizeIdentifier(row.numero_protocolo) === protocol)
    if (!protocol && queue.conciliacao_id) candidates = (resources || []).filter((row: any) => String(row.conciliacao_id) === String(queue.conciliacao_id))
    if (!candidates.length) throw new Error(`Nenhum recurso de glosa foi localizado para o protocolo ${protocol || 'não informado'}.`)

    const items = asArray(group.itens)
    const statusOnly = type === 'STATUS_RECURSO_GLOSA'
    const used = new Set<string>()
    const updates: Array<{ row: any; item: any | null }> = []

    if (items.length) {
      for (const rawItem of items) {
        const item = asObject(rawItem)
        const matches = candidates.filter((row: any) => !used.has(String(row.id)) && resourceMatchesItem(row, item, guidesById))
        if (matches.length !== 1) {
          const guideLabel = item.numero_guia_prestador || item.numero_guia_operadora || 'sem número de guia'
          throw new Error(matches.length > 1
            ? `Retorno de recurso ambíguo para a guia ${guideLabel}; ${matches.length} itens do recurso atendem ao mesmo vínculo.`
            : `Item do retorno de recurso não localizado para a guia ${guideLabel}.`)
        }
        used.add(String(matches[0].id))
        updates.push({ row: matches[0], item })
      }
    } else if (candidates.length === 1) {
      updates.push({ row: candidates[0], item: null })
    } else if (statusOnly) {
      for (const row of candidates) updates.push({ row, item: null })
    } else {
      throw new Error(`Retorno financeiro de recurso possui ${candidates.length} itens no protocolo ${protocol}, mas não trouxe detalhamento suficiente para distribuir os valores com segurança.`)
    }

    for (const { row, item } of updates) {
      const requested = Math.max(0, asNumber(row.valor_solicitado))
      const source = item || group
      const rawStatus = source.status || group.status
      const hasFinancialDetail = asNumber(source.valor_recursado) > 0 || asNumber(source.valor_deferido) > 0 || asNumber(source.valor_indeferido) > 0
      let deferred = Math.max(0, asNumber(row.valor_deferido))
      let denied = Math.max(0, asNumber(row.valor_indeferido))

      if (!statusOnly && hasFinancialDetail) {
        deferred = Math.max(0, asNumber(source.valor_deferido))
        denied = Math.max(0, asNumber(source.valor_indeferido))
        if (!denied && requested > 0) denied = Math.max(0, requested - deferred)
      } else if (!statusOnly) {
        const mapped = mapStatus(rawStatus, 0, 0, requested)
        if (mapped === 'deferido') { deferred = requested; denied = 0 }
        else if (mapped === 'indeferido') { deferred = 0; denied = requested }
        else if (candidates.length > 1) throw new Error('Resposta de recurso sem valores e sem decisão suficiente para distribuir automaticamente.')
      }

      // O recibo de situação do recurso usa dm_statusProtocolo (1–10), não dm_simNao.
      // É acompanhamento operacional e nunca equivale a deferimento/indeferimento financeiro.
      const status = statusOnly ? row.status : (mapStatus(rawStatus, deferred, denied, requested) || row.status)
      const entry = {
        origem: 'webservice_tiss',
        tiss_mensagem_id: queue.id,
        versao_tiss: normalized?.versao_tiss || null,
        tipo_mensagem: type,
        numero_protocolo: group.numero_protocolo || row.numero_protocolo || null,
        numero_protocolo_recursado: group.numero_protocolo_recursado || null,
        numero_lote: group.numero_lote || null,
        numero_guia_prestador: item?.numero_guia_prestador || null,
        numero_guia_operadora: item?.numero_guia_operadora || null,
        codigo_procedimento: item?.codigo_procedimento || null,
        sequencial_item: item?.sequencial_item || null,
        valor_recursado: asNumber(source.valor_recursado) || requested,
        valor_deferido: deferred,
        valor_indeferido: denied,
        status_operadora: rawStatus || null,
        status_operadora_tipo: statusOnly ? 'dm_statusProtocolo' : 'dm_simNao_ou_decisao_financeira',
        data_resposta: group.data_resposta || null,
      }
      const metadata = asObject(row.metadata)
      const patch: Record<string, any> = {
        status,
        data_resposta: validDate(group.data_resposta) || undefined,
        parecer: item?.justificativa || row.parecer || null,
        metadata: {
          ...metadata,
          protocolo_resposta_recurso: group.numero_protocolo || row.numero_protocolo || null,
          numero_lote_resposta_recurso: group.numero_lote || null,
          origem_resposta: 'WEBSERVICE_TISS',
          retornos_tiss_recurso: responseHistory(metadata, entry),
          ultimo_retorno_tiss_em: nowIso(),
        },
        updated_at: nowIso(),
      }
      if (!statusOnly) {
        patch.valor_deferido = deferred
        patch.valor_indeferido = denied
      }
      const { error: updateError } = await admin.from('recursos').update(patch).eq('id', row.id).eq('tenant_id', queue.tenant_id)
      if (updateError) throw updateError
      if (row.conciliacao_id) affectedConciliations.add(String(row.conciliacao_id))
    }

    applications.push({
      numero_protocolo: group.numero_protocolo || null,
      numero_lote: group.numero_lote || null,
      itens_retornados: items.length,
      recursos_atualizados: updates.length,
      status_apenas: statusOnly,
    })
  }

  const totals: any[] = []
  for (const conciliationId of affectedConciliations) {
    totals.push({ conciliacao_id: conciliationId, ...(await recalcConciliationResourceTotals(admin, queue.tenant_id, conciliationId)) })
  }

  // Sincroniza o estado operacional das glosas com a decisão final dos recursos.
  // Reconsulta os recursos após as gravações para não decidir com dados antigos.
  const affectedGuideIds = [...new Set((resources || [])
    .filter((row: any) => row.conciliacao_id && affectedConciliations.has(String(row.conciliacao_id)) && row.guia_tiss_id)
    .map((row: any) => String(row.guia_tiss_id)))]
  for (const guideId of affectedGuideIds) {
    const { data: guideResources, error: guideResourcesError } = await admin.from('recursos')
      .select('status, valor_solicitado, valor_deferido, valor_indeferido')
      .eq('tenant_id', queue.tenant_id).eq('guia_tiss_id', guideId)
    if (guideResourcesError) throw guideResourcesError
    if (!guideResources?.length || guideResources.some((row: any) => !['deferido', 'indeferido', 'parcialmente_deferido'].includes(String(row.status || '').toLowerCase()))) continue

    const solicitado = guideResources.reduce((sum: number, row: any) => sum + Math.max(0, asNumber(row.valor_solicitado)), 0)
    const deferido = guideResources.reduce((sum: number, row: any) => sum + Math.max(0, asNumber(row.valor_deferido)), 0)
    const indeferido = guideResources.reduce((sum: number, row: any) => sum + Math.max(0, asNumber(row.valor_indeferido)), 0)
    if (Math.max(0, solicitado - deferido - indeferido) > 0.01) continue

    const glosaStatus = deferido > 0 && indeferido > 0
      ? 'parcialmente_deferida'
      : deferido > 0 ? 'deferida' : indeferido > 0 ? 'indeferida' : null
    if (!glosaStatus) continue

    const { error: glosaError } = await admin.from('glosas')
      .update({ status: glosaStatus, data_resolucao: validDate(new Date().toISOString()), updated_at: nowIso() })
      .eq('tenant_id', queue.tenant_id).eq('guia_tiss_id', guideId).eq('status', 'pendente')
    if (glosaError) throw glosaError
  }

  return {
    tipo: type === 'STATUS_RECURSO_GLOSA' ? 'status_recurso_glosa' : 'recurso_glosa',
    conciliacoes: [...affectedConciliations],
    grupos_processados: groups.length,
    aplicacoes: applications,
    totais_conciliacoes: totals,
  }
}
