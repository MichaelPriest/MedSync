import { avaliarAutorizacaoAuditoria, conferirItensAutorizacaoAuditoria } from './auditoriaPreFaturamento.js'

// Usa somente itens cuja origem foi materializada e confirmada, sem somar
// itens da guia compartilhada que pertencem a outro mês ou atendimento.
export function selecionarItensFechamento(rows,tenantId){
  const candidatos=rows.flatMap(r=>r.situacao==='inconsistente'?[]:r.linhas
    .filter(l=>l.itemId&&l.situacao!=='inconsistente'&&l.detalhe?.guia.tenant_id===tenantId)
    .map(l=>({...l.detalhe,unidade:r.unidade,convenio:r.convenio,origem:r.id})))
  const counts=new Map()
  for(const r of candidatos)counts.set(r.item.id,(counts.get(r.item.id)||0)+1)
  return candidatos.filter(r=>counts.get(r.item.id)===1).sort((a,b)=>a.item.id.localeCompare(b.item.id))
}
const despesa=i=>i.tipo_lancamento==='outra_despesa'||[18,19,20].includes(Number(i.codigo_tabela))
const numero=v=>v!=null&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null
const saldo=(a,u)=>a===null||u===null?null:Number((a-u).toFixed(8))

export function conferirConsumoFechamento(selecionados,itensAutorizacao,tenantId){
  const porAuth=new Map(),porItem=new Map(),semVinculo=[]
  const escopo=selecionados.filter(r=>r.guia.tenant_id===tenantId)
  const procedimentos=escopo.filter(r=>!despesa(r.item))
  for(const ai of itensAutorizacao){
    if(ai.tenant_id!==tenantId)continue
    if(!porItem.has(ai.autorizacao_id))porItem.set(ai.autorizacao_id,[])
    porItem.get(ai.autorizacao_id).push(ai)
  }
  for(const r of procedimentos){
    if(!r.autorizacao){semVinculo.push({...r,avisos:['Autorização não confirmada no escopo.']});continue}
    if(!porAuth.has(r.autorizacao.id))porAuth.set(r.autorizacao.id,[])
    porAuth.get(r.autorizacao.id).push(r)
  }
  const grupos=[],linhas=[...semVinculo]
  for(const [id,rs] of porAuth){
    const auth={...rs[0].autorizacao,itens:porItem.get(id)||[]}
    const dados=conferirItensAutorizacaoAuditoria(auth,rs.map(r=>r.item))
    const candidatos=new Map(dados.linhas.map(l=>[l.item.id,l]))
    const avisosCab=avaliarAutorizacaoAuditoria(auth,rs.map(r=>r.item),{verificarSenha:false})
    for(const r of rs){
      const l=candidatos.get(r.item.id)
      const confirmado=Boolean(l?.autorizacaoItem&&l.vinculo==='explícito'&&r.item.metadata?.autorizacao_status==='autorizado'&&
        String(l.autorizacaoItem.codigo_tabela).trim()===String(r.item.codigo_tabela).trim()&&String(l.autorizacaoItem.codigo_procedimento).trim()===String(r.item.codigo_procedimento).trim()&&numero(r.item.quantidade)>0)
      const avisos=[...avisosCab,...(l?.avisos||[])]
      if(!confirmado)avisos.push('Consumo explícito não comprovado.')
      linhas.push({...r,confirmado,avisos:[...new Set(avisos)]})
    }
    for(const c of dados.consumos){
      const autorizada=numero(c.autorizada),utilizada=numero(c.utilizada)
      grupos.push({...c,autorizacaoId:id,unidade:rs[0].unidade,convenio:rs[0].convenio,autorizada,utilizada,saldo:saldo(autorizada,utilizada),
        avisos:[...new Set([...avisosCab,...c.avisos])]})
    }
  }
  return {grupos,linhas,totalProcedimentos:procedimentos.length,despesasExcluidas:escopo.length-procedimentos.length,
    semConsumoConfirmado:linhas.filter(r=>!r.confirmado).length}
}
