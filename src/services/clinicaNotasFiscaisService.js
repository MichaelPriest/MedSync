import { supabase } from '../lib/supabase/client'
import { conciliarNotasDosLotes, lotePendenteNF, STATUS_LOTE_NF } from '../lib/clinica/notasFiscais.js'

// Consulta somente leitura. Nenhuma permissão ou rota de gravação nova.
export async function confirmarAcessoUnidadeNF(unidadeId) {
  if (!unidadeId) return false
  const { data, error } = await supabase.rpc('usuario_tem_acesso_unidade', { unidade_id_param: unidadeId })
  if (error) throw error
  return data === true
}

export async function carregarNotasLotes({ tenantId, unidadeId, lotes, ativo = () => true }) {
  const vazio = { mapa: {}, autorizados: [] }
  if (!tenantId || !ativo()) return vazio
  const candidatos = lotes.filter(l => l.tenant_id === tenantId && (!unidadeId || l.unidade_id === unidadeId) && STATUS_LOTE_NF.includes(l.status) && l.unidade_id)
  const unidades = [...new Set(candidatos.map(l => l.unidade_id))]
  const acessos = await Promise.all(unidades.map(async id => [id, await confirmarAcessoUnidadeNF(id)]))
  const permitidas = new Set(acessos.filter(([, ok]) => ok).map(([id]) => id))
  const elegiveis = candidatos.filter(l => permitidas.has(l.unidade_id))
  const rows = []
  for (const unidade of permitidas) {
    const ids = [...new Set(elegiveis.filter(l => l.unidade_id === unidade).map(l => l.id))]
    for (let i = 0; i < ids.length; i += 100) {
      for (let offset = 0; ; offset += 200) {
        if (!ativo()) return vazio
        const { data, error } = await supabase.from('conciliacoes')
          .select('id,tenant_id,unidade_id,convenio_id,metadata')
          .eq('tenant_id', tenantId).eq('unidade_id', unidade)
          .in('metadata->>clinica_lote_id', ids.slice(i,i+100))
          .order('id').range(offset,offset+199)
        if (error) throw error
        rows.push(...(data || []))
        if ((data || []).length < 200) break
      }
    }
  }
  if (!ativo()) return vazio
  return { mapa: conciliarNotasDosLotes(elegiveis,rows), autorizados: elegiveis.map(l=>l.id) }
}

export async function contarLotesPendentesNF({ tenantId, unidadeId, ativo = () => true }) {
  if (!tenantId) return null
  let total = 0
  for (let inicio = 0; ; inicio += 200) {
    if (!ativo()) return null
    let q = supabase.from('clinica_lotes_tiss').select('id,tenant_id,unidade_id,convenio_id,status')
      .eq('tenant_id',tenantId).in('status',STATUS_LOTE_NF).order('id').range(inicio,inicio+199)
    if (unidadeId) q = q.eq('unidade_id',unidadeId)
    const { data, error } = await q
    if (error) throw error
    const lotes = data || []
    const { mapa, autorizados } = await carregarNotasLotes({tenantId,unidadeId,lotes,ativo})
    if (!ativo()) return null
    const ids = new Set(autorizados)
    total += lotes.filter(l => ids.has(l.id) && lotePendenteNF(l,mapa)).length
    if (lotes.length < 200) return total
  }
}
