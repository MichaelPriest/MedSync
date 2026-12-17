const asNumber = (value: unknown) => Number.isFinite(Number(value)) ? Number(value) : 0
const asObject = (value: unknown): Record<string, any> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : {}
const asArray = (value: unknown): any[] => Array.isArray(value) ? value : []
import { isTissAnalysisFinalized } from './tissDomains.ts'

const nowIso = () => new Date().toISOString()
const normalizeIdentifier = (value: unknown) => {
  const text = String(value ?? '').trim().toUpperCase()
  if (!text) return ''
  return /^\d+$/.test(text) ? text.replace(/^0+(?=\d)/, '') : text.replace(/\s+/g, ' ')
}
const validDate = (value: unknown) => {
  const text = String(value ?? '').trim()
  if (!text) return null
  const date = /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : text.slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null
}

export const semanticAnalysisKey = (item: Record<string, any>) => [
  normalizeIdentifier(item?.numero_protocolo),
  asNumber(item?.valor_informado).toFixed(2),
  asNumber(item?.valor_processado).toFixed(2),
  asNumber(item?.valor_liberado).toFixed(2),
  asNumber(item?.valor_glosa).toFixed(2),
].join('|')

export const guideLookupKeys = (guide: Record<string, any>) => {
  const keys: string[] = []
  const provider = normalizeIdentifier(guide?.numero_guia_prestador)
  const operator = normalizeIdentifier(guide?.numero_guia_operadora)
  if (provider) keys.push(`P:${provider}`)
  if (operator) keys.push(`O:${operator}`)
  return keys
}

const isPendingTissStatus = (value: unknown) => !isTissAnalysisFinalized(value)

const statusForGuide = (guide: Record<string, any>, protocolStatus = '') => {
  if (isPendingTissStatus(protocolStatus) || isPendingTissStatus(guide?.situacao_guia)) return 'pendente'
  const informed = Math.max(0, asNumber(guide?.valor_informado))
  const released = Math.max(0, asNumber(guide?.valor_liberado))
  const glosa = Math.max(0, asNumber(guide?.valor_glosa))
  if (glosa > 0) return 'com_glosa'
  if (informed > 0 && released < informed) return 'parcial'
  if (informed > 0 && released >= informed) return 'aprovada'
  return 'pendente'
}

export async function materializeAnalysisGuides({ admin, queue, conciliation, normalized }: { admin: any; queue: any; conciliation: Record<string, any>; normalized: Record<string, any> }) {
  const payload = asObject(normalized?.payload)
  const totals = asObject(payload?.totais)
  const guides = asArray(payload?.guias).filter((guide) => guideLookupKeys(asObject(guide)).length > 0)
  if (!guides.length) return { total: 0, inserted: 0, updated: 0, idsByKey: {} as Record<string, string> }
  const protocolStatus = String(payload?.situacao_protocolo ?? '').trim()
  const analysisPending = isPendingTissStatus(protocolStatus) || guides.some((guide) => isPendingTissStatus(asObject(guide).situacao_guia))
  const analysisBlocked = analysisPending || Boolean(payload.glosa_divergente)

  const { data: existing, error: existingError } = await admin.from('guias_tiss')
    .select('id, numero_guia_prestador, numero_guia_operadora, metadata, valor_informado_guia, valor_processado_guia, valor_liberado_guia, valor_glosa_guia, valor_informado_protocolo, valor_processado_protocolo, valor_liberado_protocolo, valor_glosa_protocolo, valor_informado_geral, valor_processado_geral, valor_liberado_geral, valor_glosa_geral, status_conciliacao')
    .eq('tenant_id', queue.tenant_id).eq('conciliacao_id', conciliation.id).limit(5000)
  if (existingError) throw existingError
  const rows = [...(existing || [])]
  const idsByKey: Record<string, string> = {}
  for (const row of rows) for (const key of guideLookupKeys(row)) idsByKey[key] = row.id

  let inserted = 0
  let updated = 0
  const resultingIds: Record<string, string> = { ...idsByKey }

  for (const rawGuide of guides) {
    const guide = asObject(rawGuide)
    const keys = guideLookupKeys(guide)
    const matchedIds = [...new Set(keys.map((key) => idsByKey[key]).filter(Boolean))]
    if (matchedIds.length > 1) throw new Error(`Guia TISS ambígua no demonstrativo: os identificadores ${keys.join(' / ')} apontam para registros diferentes.`)
    const existingRow = matchedIds.length === 1 ? rows.find((row: any) => row.id === matchedIds[0]) : null
    const metadata = asObject(existingRow?.metadata)
    const patch: Record<string, any> = {
      numero_demonstrativo: normalized.numero_demonstrativo || null,
      numero_protocolo: normalized.numero_protocolo || payload.numero_protocolo || null,
      numero_lote: conciliation.numero_lote || payload.numero_lote || null,
      // Identificadores regulatórios de guias já emitidas são imutáveis.
      // O retorno da operadora pode trazer identificadores divergentes; preservamos
      // o cadastro original e guardamos o valor recebido para auditoria.
      numero_guia_prestador: existingRow?.numero_guia_prestador || guide.numero_guia_prestador || null,
      numero_guia_operadora: existingRow?.numero_guia_operadora || guide.numero_guia_operadora || null,
      numero_carteira: guide.numero_carteira || null,
      nome_beneficiario: guide.nome_beneficiario || null,
      codigo_prestador_operadora: conciliation.codigo_prestador_operadora || null,
      valor_informado_guia: analysisBlocked ? Math.max(0, asNumber(existingRow?.valor_informado_guia ?? guide.valor_informado)) : Math.max(0, asNumber(guide.valor_informado)),
      valor_processado_guia: analysisBlocked ? Math.max(0, asNumber(existingRow?.valor_processado_guia)) : Math.max(0, asNumber(guide.valor_processado)),
      valor_liberado_guia: analysisBlocked ? Math.max(0, asNumber(existingRow?.valor_liberado_guia)) : Math.max(0, asNumber(guide.valor_liberado)),
      valor_glosa_guia: analysisBlocked ? Math.max(0, asNumber(existingRow?.valor_glosa_guia)) : Math.max(0, asNumber(guide.valor_glosa)),
      valor_informado_protocolo: analysisBlocked ? Math.max(0, asNumber(existingRow?.valor_informado_protocolo ?? totals.valor_informado)) : Math.max(0, asNumber(totals.valor_informado)),
      valor_processado_protocolo: analysisBlocked ? Math.max(0, asNumber(existingRow?.valor_processado_protocolo)) : Math.max(0, asNumber(totals.valor_processado)),
      valor_liberado_protocolo: analysisBlocked ? Math.max(0, asNumber(existingRow?.valor_liberado_protocolo)) : Math.max(0, asNumber(totals.valor_liberado)),
      valor_glosa_protocolo: analysisBlocked ? Math.max(0, asNumber(existingRow?.valor_glosa_protocolo)) : Math.max(0, asNumber(totals.valor_glosa)),
      valor_informado_geral: analysisBlocked ? Math.max(0, asNumber(existingRow?.valor_informado_geral ?? totals.valor_informado)) : Math.max(0, asNumber(totals.valor_informado)),
      valor_processado_geral: analysisBlocked ? Math.max(0, asNumber(existingRow?.valor_processado_geral)) : Math.max(0, asNumber(totals.valor_processado)),
      valor_liberado_geral: analysisBlocked ? Math.max(0, asNumber(existingRow?.valor_liberado_geral)) : Math.max(0, asNumber(totals.valor_liberado)),
      valor_glosa_geral: analysisBlocked ? Math.max(0, asNumber(existingRow?.valor_glosa_geral)) : Math.max(0, asNumber(totals.valor_glosa)),
      status_conciliacao: analysisBlocked
        ? (existingRow?.status_conciliacao || 'pendente')
        : statusForGuide(guide, protocolStatus),
      data_emissao: validDate(payload.data_emissao),
      metadata: {
        ...metadata,
        origem: 'webservice_tiss',
        ultimo_tiss_mensagem_id: queue.id,
        ultimo_demonstrativo_analise: normalized.numero_demonstrativo || null,
        versao_tiss: normalized.versao_tiss || null,
        ...(!analysisBlocked ? {
          motivos_glosa_guia: Array.isArray(guide.motivos_glosa) ? guide.motivos_glosa : [],
          valor_glosa_guia_original: guide.valor_glosa_explicito ? guide.valor_glosa : null,
        } : {}),
        retorno_identificadores_tiss: {
          numero_guia_prestador: guide.numero_guia_prestador || null,
          numero_guia_operadora: guide.numero_guia_operadora || null,
          preservados_identificadores_originais: Boolean(existingRow),
        },
        ...(payload.glosa_divergente ? {
          glosa_tiss_requer_revisao: {
            motivo: 'Os totais de glosa do protocolo, guias e itens não conferem entre si.',
            aguardando_revisao: true,
          },
        } : {}),
        ...(analysisPending ? {
          retorno_tiss_pendente: {
            situacao_protocolo: protocolStatus || null,
            situacao_guia: guide.situacao_guia || null,
            valor_glosa_informado_operadora: Math.max(0, asNumber(guide.valor_glosa)),
            aguardando_conclusao_analise: true,
          },
        } : { retorno_tiss_pendente: null }),
        analise_atualizada_em: nowIso(),
      },
      updated_at: nowIso(),
    }

    let id = existingRow?.id || ''
    if (existingRow) {
      const { error } = await admin.from('guias_tiss').update(patch).eq('id', existingRow.id).eq('tenant_id', queue.tenant_id)
      if (error) throw error
      Object.assign(existingRow, patch)
      updated += 1
    } else {
      const { data, error } = await admin.from('guias_tiss').insert({
        tenant_id: queue.tenant_id, conciliacao_id: conciliation.id, unidade_id: conciliation.unidade_id || null,
        convenio_id: queue.convenio_id, status_utilizacao: 'disponivel', status_recurso: 'pendente', ...patch,
      }).select('id').single()
      if (error) throw error
      id = data.id
      rows.push({ id, numero_guia_prestador: guide.numero_guia_prestador || null, numero_guia_operadora: guide.numero_guia_operadora || null, metadata: patch.metadata })
      inserted += 1
    }
    for (const key of keys) if (id) { idsByKey[key] = id; resultingIds[key] = id }
  }
  return { total: guides.length, inserted, updated, idsByKey: resultingIds }
}

export const guideIdForGlosa = (idsByKey: Record<string, string>, item: Record<string, any>) => {
  const ids = [...new Set(guideLookupKeys(item).map((key) => idsByKey[key]).filter(Boolean))]
  return ids.length === 1 ? ids[0] : null
}
