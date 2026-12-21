import { supabase } from '../lib/supabase/client'

// A leitura do tratamento é independente da análise: uma migration ainda
// não aplicada não transforma uma falha de consulta em "pendente".
export async function consultarTratamentosAuditoria({tenantId,registros,ativo=()=>true}){
  if(!tenantId||registros.some(r=>r.guia.tenant_id!==tenantId))throw new Error('Escopo de tratamento inválido.')
  const porGuia=new Map()
  for(let i=0;i<registros.length&&ativo();i+=100){
    const {data,error}=await supabase.rpc('clinica_auditoria_tratamentos_resumo_v2',{p_tenant_id:tenantId,p_guia_ids:registros.slice(i,i+100).map(r=>r.guia.id)})
    if(error)throw error
    for(const r of data||[])porGuia.set(r.guia_id,r)
  }
  return ativo()?registros.map(r=>({...r,tratamentoConsultado:true,tratamento:porGuia.get(r.guia.id)||null})):[]
}
export async function consultarContextoTratamentoAuditoria({tenantId,guiaId}){
  const {data,error}=await supabase.rpc('clinica_auditoria_tratamento_contexto',{p_tenant_id:tenantId,p_guia_id:guiaId})
  if(error)throw error
  return data
}
export async function registrarTratamentoAuditoria({tenantId,guiaId,eventoEsperado,situacao,responsavelId,justificativa,prazoAte}){
  const {data,error}=await supabase.rpc('clinica_registrar_tratamento_auditoria_v2',{
    p_tenant_id:tenantId,p_guia_id:guiaId,p_evento_esperado:eventoEsperado||null,p_situacao:situacao,p_responsavel_id:responsavelId||null,p_justificativa:justificativa,p_prazo_ate:prazoAte??null,
  })
  if(error)throw error
  return data
}
