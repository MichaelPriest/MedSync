import { supabase } from '../lib/supabase/client'

const erros={
 ACESSO_FECHAMENTO_NEGADO:'Seu perfil não tem acesso a este escopo.',
 COMPETENCIA_FECHAMENTO_INVALIDA:'Selecione uma competência válida.',
 ESCOPO_FECHAMENTO_INVALIDO:'Selecione unidade e convênio.',
 REVISAO_FECHAMENTO_DESATUALIZADA:'Outro usuário alterou o fechamento. Atualize a conferência.',
 COMPOSICAO_FECHAMENTO_DESATUALIZADA:'A composição dos lotes mudou. Atualize e confira novamente.',
 TRANSICAO_FECHAMENTO_INVALIDA:'A situação atual não permite esta ação.',
 JUSTIFICATIVA_FECHAMENTO_INVALIDA:'Informe uma justificativa de 3 a 500 caracteres.',
 CIENCIA_FECHAMENTO_OBRIGATORIA:'Confirme a ciência sobre o registro administrativo.',
 SEM_LOTES_ATIVOS_FECHAMENTO:'Não há lotes ativos para registrar o fechamento.',
}
async function chamar(nome,args){
 const {data,error}=await supabase.rpc(nome,args)
 if(error)throw new Error(erros[error.message]||'Não foi possível consultar ou registrar o fechamento. Atualize e tente novamente.')
 return data
}
const escopo=({tenantId,competencia,unidadeId,convenioId})=>({p_tenant:tenantId,p_competencia:competencia,p_unidade:unidadeId,p_convenio:convenioId})
export const listarFechamentosAdministrativos=({tenantId,competencia,unidadeId})=>chamar('clinica_listar_fechamentos',{p_tenant:tenantId,p_competencia:competencia,p_unidade:unidadeId||null})
export const consultarFechamentoAdministrativo=(args,antes=null)=>chamar('clinica_contexto_fechamento',{...escopo(args),p_antes:antes})
export const registrarFechamentoAdministrativo=(args,{revisao,acao,justificativa,fotografia,ciente})=>chamar('clinica_registrar_fechamento',{...escopo(args),p_revisao:revisao,p_acao:acao,p_justificativa:justificativa,p_fotografia:fotografia,p_ciente:ciente})
