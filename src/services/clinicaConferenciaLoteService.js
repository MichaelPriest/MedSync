import { supabase } from '../lib/supabase/client'
import { listarPorIdClinica } from '../lib/clinica/consultasClinica.js'
import { consultarAuditoriaClinica } from './clinicaAuditoriaService'
import { validarSelecaoConferencia, montarConferenciaLote } from '../lib/clinica/conferenciaLoteAuditoria.js'

export async function conferirSelecaoLoteClinica({ tenantId, unidadeId, convenioId, loteId = null, guiaIds, ativo = () => true }) {
  if (!tenantId || !convenioId || !guiaIds?.length) throw new Error('Selecione as guias do lote.')
  const registros = await consultarAuditoriaClinica({ tenantId, unidadeId, guiaIds, incluirEmLote:Boolean(loteId), ativo })
  if (!ativo()) return null
  const vinculos = []
  for (let i=0;i<guiaIds.length && ativo();i+=100) {
    vinculos.push(...await listarPorIdClinica(()=>supabase.from('clinica_lote_guias')
      .select('id,guia_id,lote_id').eq('tenant_id',tenantId).in('guia_id',guiaIds.slice(i,i+100))))
  }
  const loteIds = [...new Set([...vinculos.map(v=>v.lote_id), ...(loteId?[loteId]:[])])]
  const lotes = []
  for (let i=0;i<loteIds.length && ativo();i+=100) {
    lotes.push(...await listarPorIdClinica(()=>supabase.from('clinica_lotes_tiss')
      .select('id,status,convenio_id,unidade_id').eq('tenant_id',tenantId).in('id',loteIds.slice(i,i+100))))
  }
  if (!ativo()) return null
  const estados = new Map(lotes.map(l=>[l.id,l]))
  if (loteIds.some(id=>!estados.has(id))) throw new Error('Não foi possível confirmar os lotes vinculados.')
  if (loteId) {
    const lote=estados.get(loteId)
    if (!['rascunho','pronto_envio'].includes(lote?.status) || lote.convenio_id!==convenioId ||
        (unidadeId && lote.unidade_id!==unidadeId) || registros.some(r=>r.guia.unidade_id!==lote.unidade_id)) throw new Error('O lote não está mais disponível para edição.')
  }
  const vinculosAtivos = vinculos.filter(v=>['rascunho','pronto_envio','enviado','protocolado','processado'].includes(estados.get(v.lote_id)?.status))
  validarSelecaoConferencia({tenantId,unidadeId,convenioId,loteId,guiaIds,registros,vinculosAtivos})
  return montarConferenciaLote(registros)
}
