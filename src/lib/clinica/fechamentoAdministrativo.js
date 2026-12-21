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

// Somente métricas da fotografia fiscal, sem dados pessoais ou justificativas.
export const METRICAS_FISCAIS=[
 ['lotes_ativos','Lotes ativos'],['lotes_abertos','Lotes em aberto'],['lotes_envio_registrado','Lotes com envio registrado'],
 ['guias_declaradas','Guias declaradas'],['vinculos','Vínculos'],['valor_declarado','Valor declarado','moeda'],['valor_vinculos','Valor dos vínculos','moeda'],
 ['lotes_divergentes','Lotes divergentes'],['guias_repetidas','Guias repetidas'],['lotes_historicos','Lotes históricos'],['lotes_rejeitados','Lotes rejeitados']
]
const valorMetrica=v=>v!=null&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null
export function compararFotografiasFiscais(contexto){
 return METRICAS_FISCAIS.map(([id,label,tipo])=>{
  const atual=valorMetrica(contexto?.fotografia?.[id]),registrado=valorMetrica(contexto?.fotografia_registrada?.[id])
  const delta=atual===null||registrado===null?null:tipo==='moeda'?(Math.round(atual*100)-Math.round(registrado*100))/100:atual-registrado
  return {id,label,tipo,atual,registrado,delta}
 })
}
export function checklistFiscal(contexto){
 const f=contexto?.fotografia
 return [
  ['lotes_ativos','Há lotes ativos',f?.lotes_ativos,v=>v>0],
  ['lotes_abertos','Sem lotes em aberto',f?.lotes_abertos,v=>v===0],
  ['lotes_divergentes','Sem divergências numéricas de composição',f?.lotes_divergentes,v=>v===0],
  ['guias_repetidas','Sem guias repetidas nos lotes ativos',f?.guias_repetidas,v=>v===0],
  ['lotes_rejeitados','Sem lotes rejeitados no recorte',f?.lotes_rejeitados,v=>v===0],
 ].map(([id,label,v,testar])=>({id,label,valor:valorMetrica(v),situacao:valorMetrica(v)===null?'inconclusivo':testar(valorMetrica(v))?'ok':'conferir'}))
}
