import { supabase } from '../lib/supabase/client'
import { listarPorIdClinica } from '../lib/clinica/consultasClinica.js'
import { limitesAtividadeAuditoria, resumirAtividadeAuditoria } from '../lib/clinica/indicadoresAuditoria.js'

// Apenas guias já acessíveis na fila de auditoria, com RLS de leitura da trilha.
// Não carrega justificativa ou dados brutos. Primeiro encontra guias com
// atividade no intervalo, depois lê os eventos anteriores somente delas.
export async function consultarAtividadeAuditoria({tenantId,registros,inicio,fim,ativo=()=>true}){
  if(!tenantId||registros.some(r=>r.guia.tenant_id!==tenantId))throw new Error('Escopo de atividade inválido.')
  const limites=limitesAtividadeAuditoria(inicio,fim)
  const ids=[...new Set(registros.map(r=>r.guia.id))]
  const eventos=[]
  const consulta=lote=>supabase.from('clinica_guia_eventos')
    .select('id,guia_id,created_at,created_by,situacao:dados->>situacao,autor_nome:dados->>autor_nome')
    .eq('tenant_id',tenantId).eq('tipo','auditoria_pre_faturamento').in('guia_id',lote)
  for(let i=0;i<ids.length&&ativo();i+=100){
    const noPeriodo=await listarPorIdClinica(()=>consulta(ids.slice(i,i+100)).gte('created_at',limites.de).lt('created_at',limites.ate))
    if(!ativo())return null
    eventos.push(...noPeriodo)
    const ativas=[...new Set(noPeriodo.map(e=>e.guia_id))]
    if(ativas.length){
      eventos.push(...await listarPorIdClinica(()=>consulta(ativas).lt('created_at',limites.de)))
    }
  }
  return ativo()?resumirAtividadeAuditoria(eventos,limites):null
}
