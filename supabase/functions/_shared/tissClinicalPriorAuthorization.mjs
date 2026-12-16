// Pure guards for the electronic prior authorisation flow.
const trim=value=>String(value??'').trim()
export function priorAuthEndpoint(base,path){
 const root=new URL(base)
 if(root.protocol!=='https:'||root.username||root.password||root.hash||!trim(path).startsWith('/')||trim(path).startsWith('//')||/[\\?#]/.test(path))throw new Error('Informe o caminho absoluto do endpoint HTTPS homologado no mesmo domínio da integração.')
 const endpoint=new URL(path,root.origin)
 if(endpoint.origin!==root.origin||endpoint.username||endpoint.password||endpoint.pathname==='/')throw new Error('Endpoint de autorização inválido.')
 return endpoint.toString()
}
export function validatePriorAuthItems(items){
 if(!Array.isArray(items)||!items.length||items.length>50)throw new Error('Informe de 1 a 50 procedimentos cadastrados.')
 const seen=new Set()
 return items.map(i=>{
  const tabela=trim(i.tabela),codigo=trim(i.codigo),descricao=trim(i.descricao),quantidade=Number(i.solicitada)
  const key=tabela+':'+codigo
  if(!/^\d{2}$/.test(tabela)||!codigo||codigo.length>10||!descricao||Array.from(descricao).length>150||!Number.isInteger(quantidade)||quantidade<1||quantidade>999||seen.has(key)||Number(i.concedida||0)!==0)throw new Error('Procedimento, descrição ou quantidade incompatível com a solicitação TISS.')
  seen.add(key)
  return {codigo_tabela:tabela,codigo_procedimento:codigo,descricao,quantidade}
 })
}
export function validatePriorAuthResponse(receipt,items){
 const expected=new Map(items.map(i=>[trim(i.tabela)+':'+trim(i.codigo),Number(i.solicitada)]))
 const seen=new Set()
 for(const i of receipt.itens_autorizados||[]){
  const key=trim(i.codigo_tabela)+':'+trim(i.codigo_procedimento)
  if(!expected.has(key)||seen.has(key)||i.quantidade_solicitada!==expected.get(key)||!Number.isInteger(i.quantidade_autorizada)||i.quantidade_autorizada<0||i.quantidade_autorizada>expected.get(key))throw new Error('Itens da resposta divergem da solicitação original.')
  seen.add(key)
 }
 if(['autorizada','parcial'].includes(receipt.status)&&(!receipt.numero_guia_operadora||!(receipt.itens_autorizados||[]).some(i=>i.quantidade_autorizada>0)))throw new Error('Concessão sem identificação ou quantidade autorizada.')
 if(receipt.status==='autorizada'&&(seen.size!==expected.size||receipt.itens_autorizados.some(i=>i.quantidade_autorizada!==i.quantidade_solicitada)))throw new Error('Autorização integral com itens ausentes ou quantidades divergentes.')
 return {...receipt,alteracao_financeira:false,alteracao_saldo:false}
}
