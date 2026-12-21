// Conferência do lote na competência fiscal, independente da data da execução.
const centavos=v=>v!=null&&String(v).trim()!==''&&Number.isFinite(Number(v))?Math.round(Number(v)*100):null
const soma=valores=>valores.some(v=>v===null)?null:valores.reduce((a,b)=>a+b,0)
const reais=v=>v===null?null:v/100
const agrupar=(rows,key)=>{
  const m=new Map()
  for(const row of rows){if(!m.has(row[key]))m.set(row[key],[]);m.get(row[key]).push(row)}
  return m
}
const ativos=new Set(['rascunho','pronto_envio','enviado','protocolado','processado'])
export function conferirLotesFechamento({lotes,vinculos,guias,itens}){
  const porLote=agrupar(vinculos,'lote_id'),porGuia=agrupar(itens,'guia_id'),guiaPorId=new Map(guias.map(g=>[g.id,g]))
  return lotes.map(l=>{
    const vs=porLote.get(l.id)||[],motivos=[]
    const valor=centavos(l.valor_total),registrado=soma(vs.map(v=>centavos(v.valor_guia)))
    const historico=!ativos.has(l.status)
    if(!vs.length)motivos.push('Sem guias vinculadas visíveis')
    if(!Number.isInteger(Number(l.quantidade_guias))||l.quantidade_guias==null||Number(l.quantidade_guias)!==vs.length)motivos.push('Quantidade declarada difere dos vínculos visíveis')
    if(valor===null||registrado===null)motivos.push('Valor declarado ou vinculado indisponível')
    else if(valor!==registrado)motivos.push('Valor declarado difere da soma dos vínculos')
    if(new Set(vs.map(v=>v.guia_id)).size!==vs.length)motivos.push('Guia vinculada mais de uma vez')
    let divergencias=0,indisponiveis=0
    if(!historico)for(const v of vs){
      const g=guiaPorId.get(v.guia_id)
      if(!g||v.tenant_id!==l.tenant_id||g.tenant_id!==l.tenant_id||g.unidade_id!==l.unidade_id||g.convenio_id!==l.convenio_id){indisponiveis++;continue}
      const is=porGuia.get(g.id)||[]
      const total=centavos(g.valor_total),vinc=centavos(v.valor_guia)
      if(!is.length||is.some(i=>i.tenant_id!==l.tenant_id)||total===null||vinc===null){indisponiveis++;continue}
      const somaItens=soma(is.map(i=>centavos(i.valor_total)))
      if(somaItens===null){indisponiveis++;continue}
      if(total!==vinc||total!==somaItens||g.status==='cancelada')divergencias++
    }
    if(divergencias)motivos.push(divergencias+' vínculo(s) com divergência entre guia, itens ou valor registrado')
    if(indisponiveis)motivos.push(indisponiveis+' vínculo(s) sem evidência completa')
    return {id:l.id,numero:l.numero_lote,unidade:l.unidades?.nome||l.unidade_id,convenio:l.convenios?.nome||l.convenio_id,status:l.status,
      quantidade:l.quantidade_guias,vinculos:vs.length,valor:reais(valor),registrado:reais(registrado),divergencias,indisponiveis,motivos,
      situacao:historico?'historico':motivos.length?'conferir':'coerente'}
  })
}
