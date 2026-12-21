import { supabase } from '../lib/supabase/client'
import { listarPorIdClinica } from '../lib/clinica/consultasClinica.js'
import { limitesAtividadeAuditoria, resumirAtividadeAuditoria, resumirSituacoesHistoricasAuditoria } from '../lib/clinica/indicadoresAuditoria.js'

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

// Escopo histórico não depende da fila aberta. A relação FK é explícita;
// RLS da guia e do evento é preservada pelo inner join do PostgREST.
export async function consultarAtividadeHistoricaAuditoria({tenantId,unidadeId=null,pacienteId=null,inicio,fim,ativo=()=>true}){
  if(!tenantId)throw new Error('Selecione a organização.')
  const limites=limitesAtividadeAuditoria(inicio,fim)
  const consulta=()=>{
    let q=supabase.from('clinica_guia_eventos')
      .select('id,guia_id,created_at,created_by,situacao:dados->>situacao,autor_nome:dados->>autor_nome,guia:clinica_guias_tiss!clinica_guia_eventos_guia_id_fkey!inner(id,tenant_id,status,unidade_id,paciente_id)')
      .eq('tenant_id',tenantId).eq('tipo','auditoria_pre_faturamento').eq('guia.tenant_id',tenantId)
    if(unidadeId)q=q.eq('guia.unidade_id',unidadeId)
    if(pacienteId)q=q.eq('guia.paciente_id',pacienteId)
    return q
  }
  const confirmar=rows=>{
    if(rows.some(e=>!e.guia||e.guia.id!==e.guia_id||e.guia.tenant_id!==tenantId||
        (unidadeId&&e.guia.unidade_id!==unidadeId)||(pacienteId&&e.guia.paciente_id!==pacienteId)))
      throw new Error('Não foi possível confirmar o escopo de todas as guias do histórico.')
    return rows
  }
  const noPeriodo=confirmar(await listarPorIdClinica(()=>consulta().gte('created_at',limites.de).lt('created_at',limites.ate)))
  if(!ativo())return null
  const ids=[...new Set(noPeriodo.map(e=>e.guia_id))]
  const eventos=[...noPeriodo]
  for(let i=0;i<ids.length&&ativo();i+=100){
    eventos.push(...confirmar(await listarPorIdClinica(()=>consulta().in('guia_id',ids.slice(i,i+100)).lt('created_at',limites.de))))
  }
  return ativo()?{...resumirAtividadeAuditoria(eventos,limites),escopo:'historico',situacoesGuias:resumirSituacoesHistoricasAuditoria(noPeriodo)}:null
}

export async function consultarPrazosAuditoria({tenantId,registros,ativo=()=>true}){
  if(!tenantId||registros.some(r=>r.guia.tenant_id!==tenantId))throw new Error('Escopo de prazos inválido.')
  const ids=[...new Set(registros.map(r=>r.guia.convenio_id).filter(Boolean))]
  const configuracoes=[]
  for(let i=0;i<ids.length&&ativo();i+=100){
    configuracoes.push(...await listarPorIdClinica(()=>supabase.from('clinica_convenio_configuracoes')
      .select('id,tenant_id,convenio_id,prazo_faturamento_dias').eq('tenant_id',tenantId).in('convenio_id',ids.slice(i,i+100))))
  }
  return ativo()?configuracoes:null
}
