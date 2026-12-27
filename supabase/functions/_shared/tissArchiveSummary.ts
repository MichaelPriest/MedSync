// Only aggregate verified packages. Never return private paths, IDs or XML.
export async function archiveSummary(user:any, getAdmin:()=>any, tenant:string) {
  const count = async (state?:string) => {
    let query = user.from('medsync_tiss_archive_items')
      .select('message_id',{count:'exact',head:true}).eq('tenant_id',tenant)
    if (state) query = query.eq('arquivo_estado',state)
    const result = await query
    if (result.error || !Number.isSafeInteger(result.count)) throw Error('archive_count_failed')
    return result.count as number
  }
  const total = await count()
  const summary = { total, copied:0, archived:0, restored:0, pending:0, batches:0,
    raw:0, gzip:0, latest:null as string|null }
  // Empty and unauthorized tenants are indistinguishable under inbox RLS.
  if (!total) return summary
  const [copied,archived,restored] = await Promise.all(['copiado','arquivado','restaurado'].map(count))
  const pending = total-copied-archived-restored
  if (pending<0) throw Error('archive_state_changed')
  Object.assign(summary,{copied,archived,restored,pending})
  const admin = getAdmin()
  let entries = 0
  let cursor = ''
  do {
    let query = admin.from('medsync_tiss_archive_batches')
      .select('id,item_count,uncompressed_bytes,compressed_bytes,verified_at')
      .eq('tenant_id',tenant).not('verified_at','is',null).order('id').limit(500)
    if (cursor) query = query.gt('id',cursor)
    const {data,error} = await query
    if (error || !data) throw Error('archive_metrics_failed')
    if (!data.length) break
    for (const row of data) {
      const sizes = [row.item_count,row.uncompressed_bytes,row.compressed_bytes].map(Number)
      if (!sizes.every(v=>Number.isSafeInteger(v)&&v>0) || !row.id || row.id<=cursor)
        throw Error('invalid_manifest')
      cursor = row.id
      entries += sizes[0]
      summary.raw += sizes[1]
      summary.gzip += sizes[2]
      summary.batches++
      if (!summary.latest || Date.parse(row.verified_at)>Date.parse(summary.latest)) summary.latest=row.verified_at
    }
    if (entries>total) throw Error('archive_index_mismatch')
  } while (true)
  if (entries!==total) throw Error('archive_index_mismatch')
  return summary
}
