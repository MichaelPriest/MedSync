import { validarBlocoPrecos } from './fechamentoPrecosConsolidado.js'

// Hash apenas dos dados que determinam o comparativo, escopo e origem.
// Não armazena nome, descrição, código, senha, erro de rede ou metadata.
export async function assinaturaPreco(r){
 const i=r.item,g=r.guia
 const campos=[1,r.origem,g.id,g.tenant_id,g.unidade_id,g.convenio_id,i.id,i.codigo_tabela,i.codigo_procedimento,
   i.data_execucao,i.quantidade,i.valor_total,i.reducao_acrescimo]
 const digest=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(campos)))
 return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')
}

export async function prepararRegistroPreco(r){
 if(r.recuperado||!r.consultadoEm||!Number.isFinite(Date.parse(r.consultadoEm)))throw new Error('Recompare o item antes de salvar.')
 return {item_id:r.item.id,assinatura:await assinaturaPreco(r),consultado_em:r.consultadoEm,
   referencia:r.situacao==='inconclusivo'?null:r.esperado}
}

// Recuperação só de blocos íntegros. Não sobrescreve consulta recém-realizada.
// O valor cobrado é lido do item atual, nunca do checkpoint.
export async function recuperarBlocoPreco(bloco,registros){
 const porId=new Map(registros.map(r=>[r.item_id,r]))
 if(porId.size!==registros.length)return null
 const linhas=await Promise.all(bloco.map(async r=>{
   const s=porId.get(r.item.id)
   if(!s||s.assinatura!==await assinaturaPreco(r)||!Number.isFinite(Date.parse(s.consultado_em)))return null
   return {...r,cobrado:r.item.valor_total,esperado:s.referencia,situacao:s.referencia==null?'inconclusivo':'divergente',
     motivo:'Referência não confirmada na consulta salva.'}
 }))
 if(linhas.some(r=>!r))return null
 return validarBlocoPrecos(bloco,linhas).map(r=>({...r,recuperado:true,consultadoEm:porId.get(r.item.id).consultado_em}))
}
