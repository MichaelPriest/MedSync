export const ROTULOS_FECHAMENTO_ADMIN={sem_registro:'Sem registro',fechado:'Fechado administrativamente',reaberto:'Reaberto'}
export function acaoFechamentoAdministrativo(contexto){
 if(!contexto?.pode_registrar)return null
 if(contexto.situacao==='fechado')return 'reaberto'
 if(['sem_registro','reaberto'].includes(contexto.situacao)&&contexto.fotografia?.lotes_ativos>0)return 'fechado'
 return null
}
export const possuiRessalvas=f=>Boolean(f&&(f.lotes_abertos>0||f.lotes_divergentes>0||f.guias_repetidas>0||f.lotes_rejeitados>0))
export function podeRegistrarFechamento(contexto,justificativa,ciente){
 const n=String(justificativa??'').trim().length
 return Boolean(acaoFechamentoAdministrativo(contexto)&&ciente===true&&n>=3&&n<=500)
}
export const mudouComposicao=contexto=>Boolean(contexto?.fotografia_registrada&&contexto.fotografia?.composicao!==contexto.fotografia_registrada.composicao)
