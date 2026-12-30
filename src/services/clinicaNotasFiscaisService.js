import { supabase } from '../lib/supabase/client'
import { conciliarNotasDosLotes, lotePendenteNF, STATUS_LOTE_NF } from '../lib/clinica/notasFiscais.js'

export async function confirmarAcessoUnidadeNF(unidadeId) {
  if(!unidadeId) return false
  const {data,error}=await supabase.rpc('usuario_tem_acesso_unidade',{unidade_id_param:unidadeId})
  if(error)throw error
  return data===true
}

export async function carregarNotasLotes({tenantId, unidadeId, lotes}) {
  if (!tenantId) return {}
  const candidatos = lotes.filter(l=>l.tenant_id===tenantId && (!unidadeId || l.unidade_id===unidadeId) && STATUS_LOTE_NF.includes(l.status))
  const unidades=[...new Set(candidatos.map(l=>l.unidade_id).filter(Boolean))]
  const acessos=await Promise.all(unidades.map(async id=>[id,await confirmarAcessoUnidadeNF(id)]))
  const permitidas=new Set(acessos.filter(([,ok])=>ok).map(([id])=>id))
  const elegiveis=candidatos.filter(l=>permitidas.has(l.unidade_id))
  const rows = []
  for(let i=0;i<elegiveis.length;i+=100){
    let q=supabase.from('conciliacoes').select('id,tenant_id,unidade_id,convenio_id,metadata')
      .eq('tenant_id',tenantId).in('metadata->>clinica_lote_id',elegiveis.slice(i,i+100).map(l=>l.id))
    if(unidadeId) q=q.eq('unidade_id',unidadeId)
    const {data,error}=await q
    if(error) throw error
    rows.push(...(data||[]))
  }
  return conciliarNotasDosLotes(elegiveis,rows)
}

export async function contarLotesPendentesNF({tenantId, unidadeId}){
  if(!tenantId) return null
  let total=0
  for(let inicio=0;;inicio+=200){
    let q=supabase.from('clinica_lotes_tiss').select('id,tenant_id,unidade_id,convenio_id,status')
      .eq('tenant_id',tenantId).in('status',STATUS_LOTE_NF).order('id').range(inicio,inicio+199)
    if(unidadeId) q=q.eq('unidade_id',unidadeId)
    const {data,error}=await q
    if(error) throw error
    const lotes=data||[]
    const unidades=[...new Set(lotes.map(l=>l.unidade_id).filter(Boolean))]
    const acessos=await Promise.all(unidades.map(async id=>[id,await confirmarAcessoUnidadeNF(id)]))
    const permitidas=new Set(acessos.filter(([,ok])=>ok).map(([id])=>id))
    const autorizados=lotes.filter(l=>permitidas.has(l.unidade_id))
    const mapa=await carregarNotasLotes({tenantId,unidadeId,lotes:autorizados})
    total+=autorizados.filter(l=>lotePendenteNF(l,mapa)).length
    if(lotes.length<200) return total
  }
}
