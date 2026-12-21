import { supabase } from '../lib/supabase/client'
import { listarPorIdClinica } from '../lib/clinica/consultasClinica.js'
import { consultarTratamentosAuditoria } from './clinicaAuditoriaTratamentoService'
import { montarAuditoriaDashboard } from '../lib/clinica/dashboardClinica.js'

const estadosAbertos=['rascunho','pendencia','pronta_envio']
const escopo=(q,tenantId,unidadeId)=>{q=q.eq('tenant_id',tenantId);return unidadeId?q.eq('unidade_id',unidadeId):q}
const verificar=ativo=>{if(!ativo())throw new Error('Consulta interrompida.')}
export async function listarPainelClinica({tenantId,unidadeId,janela,ativo=()=>true}){
 if(!tenantId)throw new Error('Selecione a organização.')
 const query=(t,c)=>{verificar(ativo);return escopo(supabase.from(t).select(c),tenantId,unidadeId)}
 const [agenda,guias,abertas]=await Promise.all([
   // Projeção mínima para o painel, sem CPF, prontuário, observações ou supervisor.
   listarPorIdClinica(()=>query('clinica_agenda','id,inicio,status,tipo,profissional_id,clinica_pacientes(nome),clinica_profissionais(nome)').gte('inicio',janela.inicio).lt('inicio',janela.fim)),
   listarPorIdClinica(()=>query('clinica_guias_tiss','id,created_at,status,valor_total').gte('created_at',janela.inicio).lt('created_at',janela.fim)),
   query('clinica_tiss_fila_faturamento','id,numero_guia_prestador,paciente_nome,convenio_nome,status').in('status',estadosAbertos).order('created_at',{ascending:false}).order('id',{ascending:true}).limit(5),
 ])
 if(abertas.error)throw abertas.error
 verificar(ativo)
 return {agenda,guias,guiasAbertas:abertas.data||[]}
}
// Leitura sob demanda de todas as guias abertas com os mesmos filtros da
// Central de Auditoria. Sem consultar itens, pacientes ou motor contratual.
export async function consultarPrazosDashboardClinica({tenantId,unidadeId,hoje,ativo=()=>true}){
 if(!tenantId)throw new Error('Selecione a organização.')
 const guias=await listarPorIdClinica(()=>{
   verificar(ativo)
   return escopo(supabase.from('clinica_tiss_fila_faturamento').select('id,tenant_id,unidade_id,status'),tenantId,unidadeId).in('status',estadosAbertos)
 })
 verificar(ativo)
 if(guias.some(g=>g.tenant_id!==tenantId||(unidadeId&&g.unidade_id!==unidadeId)))throw new Error('Consulta fora do escopo.')
 const registros=await consultarTratamentosAuditoria({tenantId,registros:guias.map(guia=>({guia})),ativo})
 verificar(ativo)
 if(registros.length!==guias.length)throw new Error('Consulta incompleta.')
 return montarAuditoriaDashboard(registros,hoje)
}
