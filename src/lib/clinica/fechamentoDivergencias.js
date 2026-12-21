// Agrupa apenas divergências comparáveis por guia, sem misturar consultas
// desta sessão com referências históricas recuperadas do rascunho pessoal.
const abertos=new Set(['rascunho','pendencia','pronta_envio'])
const cents=v=>v==null||String(v).trim()===''||!Number.isFinite(Number(v))||Number(v)<0?null:Math.round(Number(v)*100)
const moeda=v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const vazio=()=>({itens:0,abaixo:0,acima:0})

export function agruparDivergenciasFechamento(linhas,tenantId){
 const ids=new Set(),duplicados=new Set(),grupos=new Map()
 for(const r of linhas){
   if(!r?.item?.id)continue
   if(ids.has(r.item.id))duplicados.add(r.item.id)
   ids.add(r.item.id)
 }
 for(const r of linhas){
   const g=r?.guia,i=r?.item
   if(!tenantId||!g?.id||g.tenant_id!==tenantId||!i?.id||duplicados.has(i.id)||r.situacao!=='divergente')continue
   const c=cents(r.cobrado),e=cents(r.esperado)
   if(c===null||e===null||c===e)continue
   if(!grupos.has(g.id))grupos.set(g.id,{id:g.id,guia:g,unidade:r.unidade,convenio:r.convenio,aberta:abertos.has(g.status),atuais:vazio(),historicos:vazio()})
   const a=grupos.get(g.id)
   // Respostas incoerentes nunca transformam uma guia em elegível.
   if(a.guia.unidade_id!==g.unidade_id||a.guia.convenio_id!==g.convenio_id||a.guia.status!==g.status){a.inconsistente=true;continue}
   const t=r.recuperado||!Number.isFinite(Date.parse(r.consultadoEm))?a.historicos:a.atuais
   t.itens++;t.abaixo+=Math.max(0,e-c);t.acima+=Math.max(0,c-e)
 }
 return [...grupos.values()].filter(g=>!g.inconsistente).map(g=>({...g,
   atuais:{...g.atuais,abaixo:g.atuais.abaixo/100,acima:g.atuais.acima/100},
   historicos:{...g.historicos,abaixo:g.historicos.abaixo/100,acima:g.historicos.acima/100}
 })).sort((a,b)=>Number(b.aberta&&b.atuais.itens>0)-Number(a.aberta&&a.atuais.itens>0)||
   (b.atuais.abaixo+b.atuais.acima)-(a.atuais.abaixo+a.atuais.acima)||a.id.localeCompare(b.id))
}
export const podeEncaminharDivergencia=g=>Boolean(g?.aberta&&g.atuais.itens>0)

export function sugestaoDivergenciaFechamento(g,competencia){
 if(!podeEncaminharDivergencia(g)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(competencia))return ''
 const a=g.atuais
 return 'Conferência contratual indicativa · mês de origem '+competencia+': '+a.itens+' item(ns) divergente(s) consultado(s) nesta sessão; '+moeda(a.abaixo)+' abaixo e '+moeda(a.acima)+' acima da referência. Conferir vigência, tabela, fator e cobrança. Não representa glosa ou perda confirmada.'
}
