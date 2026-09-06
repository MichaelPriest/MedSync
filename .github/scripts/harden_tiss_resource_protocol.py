from pathlib import Path

loader_path = Path('supabase/functions/_shared/tissResourceData.ts')
loader = loader_path.read_text()
old_status = "['protocolado', 'deferido', 'indeferido', 'finalizado', 'encerrado', 'cancelado'].includes(status)"
new_status = "['protocolado', 'deferido', 'indeferido', 'parcialmente_deferido', 'finalizado', 'encerrado', 'cancelado'].includes(status)"
if new_status not in loader:
    if old_status not in loader:
        raise SystemExit('loader status anchor not found')
    loader = loader.replace(old_status, new_status, 1)
loader_path.write_text(loader)

index_path = Path('supabase/functions/integracao-tiss/index.ts')
index = index_path.read_text()
old_update = """async function updateResourceProtocol(admin: any, tenantId: string, conciliacaoId: string, protocol: string, resourceIds: string[] = []) {
  if (!protocol) return
  const date = new Date().toISOString().slice(0, 10)
  let query = admin.from('recursos').update({
    numero_protocolo: protocol, data_envio: date, data_protocolo: date, status: 'protocolado', updated_at: nowIso(),
  }).eq('tenant_id', tenantId).eq('conciliacao_id', conciliacaoId)
  query = resourceIds.length
    ? query.in('id', resourceIds)
    : query.not('status', 'in', '(deferido,indeferido)')
  const { error } = await query
  if (error) throw error
}"""
new_update = """async function updateResourceProtocol(admin: any, tenantId: string, conciliacaoId: string, protocol: string, resourceIds: string[] = []) {
  // Nunca aplicar protocolo em massa por conciliação. Somente o fluxo novo,
  // que envia IDs explícitos e validados, pode persistir o protocolo recebido.
  // O fallback legado por XML continua aceito para transporte, mas sem mutação
  // automática porque não existe identidade confiável dos recursos enviados.
  if (!protocol || !resourceIds.length) return
  const date = new Date().toISOString().slice(0, 10)
  const { error } = await admin.from('recursos').update({
    numero_protocolo: protocol, data_envio: date, data_protocolo: date, status: 'protocolado', updated_at: nowIso(),
  }).eq('tenant_id', tenantId).eq('conciliacao_id', conciliacaoId).in('id', resourceIds)
  if (error) throw error
}"""
if new_update not in index:
    if old_update not in index:
        raise SystemExit('updateResourceProtocol anchor not found')
    index = index.replace(old_update, new_update, 1)

old_response = """          modo_geracao: resourceIds.length ? 'server' : 'legacy_xml',
          lote_recurso: generated?.numero_lote_recurso || null,"""
new_response = """          modo_geracao: resourceIds.length ? 'server' : 'legacy_xml',
          protocolo_persistido: Boolean(protocol && resourceIds.length),
          lote_recurso: generated?.numero_lote_recurso || null,"""
if 'protocolo_persistido:' not in index:
    if old_response not in index:
        raise SystemExit('response anchor not found')
    index = index.replace(old_response, new_response, 1)

if ".not('status', 'in', '(deferido,indeferido)')" in index:
    raise SystemExit('unsafe conciliation-wide protocol update still present')
index_path.write_text(index)
