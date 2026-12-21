import { diaClinica } from './consultasClinica.js'

export const SITUACOES_FECHAMENTO={
  sem_atendimento:'Agenda sem atendimento vinculado',sem_execucao:'Sem procedimento executado confirmado',
  sem_item:'Execução sem item confirmado',inconsistente:'Vínculos a conferir',pendencia:'Guia em elaboração ou pendência',
  liberada:'Guia liberada sem lote ativo',em_lote:'Em lote sem envio registrado',rejeitado:'Lote rejeitado',
  enviado:'Envio registrado',
}
const ordem=Object.keys(SITUACOES_FECHAMENTO)
const abertos=['rascunho','pendencia','pronta_envio']
const ativos=['rascunho','pronto_envio','enviado','protocolado','processado']
const enviados=['enviado','protocolado','processado']
const guiaEnviada=['enviada','enviada_lote','protocolada','processada']
const valor=v=>v!=null&&String(v).trim()!==''&&Number.isFinite(Number(v))?Math.round(Number(v)*100):null
const lista=(map,id)=>map.get(id)||[]
const por=(rows,campo)=>{
  const m=new Map()
  for(const r of rows){if(!r[campo])continue;if(!m.has(r[campo]))m.set(r[campo],[]);m.get(r[campo]).push(r)}
  return m
}
const indice=rows=>new Map(rows.map(r=>[r.id,r]))
const mesmoEscopo=(a,b)=>a&&b&&a.tenant_id===b.tenant_id&&a.paciente_id===b.paciente_id&&a.unidade_id===b.unidade_id&&a.convenio_id===b.convenio_id
export function limitesFechamento(competencia){
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(competencia||''))throw new Error('Selecione um mês válido.')
  const inicio=competencia+'-01T00:00:00-03:00'
  const [ano,mes]=competencia.split('-').map(Number)
  return {de:new Date(inicio).toISOString(),ate:new Date(Date.UTC(ano,mes,1,3)).toISOString()}
}

export function montarFechamento({agendas,atendimentos,execucoes,guias,itens,autorizacoes,vinculos,lotes}){
  const atPorAgenda=por(atendimentos,'agenda_id'),exPorAt=por(execucoes,'atendimento_id'),guiaPorAt=por(guias,'atendimento_id')
  const copias=por(itens,'origem_item_id'),vincPorGuia=por(vinculos,'guia_id')
  const authPorAt=por(autorizacoes,'atendimento_id'),authPorId=indice(autorizacoes),guiaPorId=indice(guias),itemPorId=indice(itens),lotePorId=indice(lotes)
  const evidencias=[]
  const candidatos=[
    ...agendas.map(a=>({id:'agenda:'+a.id,origem:'Agenda',base:a,ag:a,ats:lista(atPorAgenda,a.id),data:a.inicio})),
    ...atendimentos.filter(a=>!a.agenda_id&&['pronto_faturar','encerrado'].includes(a.status)).map(a=>({id:'atendimento:'+a.id,origem:'Atendimento',base:a,ag:null,ats:[a],data:a.data_entrada})),
  ]
  const vistos=new Set(),rows=[]
  const estadoGuia=g=>{
    const vincs=lista(vincPorGuia,g.id).map(v=>lotePorId.get(v.lote_id))
    if(vincs.some(l=>!l||l.tenant_id!==g.tenant_id||l.unidade_id!==g.unidade_id||l.convenio_id!==g.convenio_id))return {situacao:'inconsistente',lotes:[]}
    const atuais=vincs.filter(l=>ativos.includes(l.status))
    if(atuais.length>1)return {situacao:'inconsistente',lotes:atuais}
    if(atuais.length){
      const l=atuais[0]
      if(g.status==='cancelada')return {situacao:'inconsistente',lotes:atuais}
      if(enviados.includes(l.status))return {situacao:guiaEnviada.includes(g.status)||g.status==='em_lote'?'enviado':'inconsistente',lotes:atuais}
      return {situacao:guiaEnviada.includes(g.status)?'inconsistente':'em_lote',lotes:atuais}
    }
    const rejeitados=vincs.filter(l=>l.status==='rejeitado')
    if(rejeitados.length)return {situacao:'rejeitado',lotes:rejeitados}
    if(guiaEnviada.includes(g.status))return {situacao:'enviado',lotes:[]}
    if(g.status==='pronta_envio')return {situacao:'liberada',lotes:[]}
    return {situacao:abertos.includes(g.status)?'pendencia':'inconsistente',lotes:[]}
  }
  for(const c of candidatos){
    if(vistos.has(c.id))continue
    vistos.add(c.id)
    const base=c.base
    const ats=c.ats.filter(a=>mesmoEscopo(base,a)&&a.status!=='cancelado')
    const motivos=[],referencias=new Map(),auths=new Map(),linhas=[]
    const guardarGuia=g=>{if(g)referencias.set(g.id,g)}
    const guardarAuth=id=>{
      if(!id)return
      const a=authPorId.get(id)
      if(a&&a.tenant_id===base.tenant_id&&a.convenio_id===base.convenio_id&&mesmoEscopo(base,a.atendimento))auths.set(a.id,a.status)
      else auths.set(id,'vinculo_nao_confirmado')
    }
    if(c.ats.length!==ats.length)motivos.push('Atendimento cancelado ou divergente do escopo da origem.')
    if(ats.length>1)motivos.push('Mais de um atendimento vinculado à mesma agenda.')
    for(const a of ats){
      for(const g of lista(guiaPorAt,a.id))if(mesmoEscopo(a,g))guardarGuia(g)
      for(const au of lista(authPorAt,a.id))guardarAuth(au.id)
    }
    const ex=ats.flatMap(a=>lista(exPorAt,a.id)).filter(e=>e.status==='executado')
    if(c.ag?.procedimento_executado_id&&!ex.some(e=>e.id===c.ag.procedimento_executado_id))motivos.push('Procedimento vinculado na agenda não localizado entre as execuções.')
    for(const e of ex){
      let i=itemPorId.get(e.guia_item_id),g=guiaPorId.get(e.guia_id)
      if(!i||!g||i.guia_id!==g.id||i.tenant_id!==base.tenant_id||!mesmoEscopo(base,g)||e.tenant_id!==base.tenant_id||e.paciente_id!==base.paciente_id||
         (i.origem_atendimento_id&&i.origem_atendimento_id!==e.atendimento_id)||(g.atendimento_id!==e.atendimento_id&&i.origem_atendimento_id!==e.atendimento_id)){
        linhas.push({execucaoId:e.id,situacao:e.guia_id||e.guia_item_id?'inconsistente':'sem_item',valor:null})
        continue
      }
      guardarGuia(g);guardarAuth(g.autorizacao_id)
      // O consolidador preserva o item original e registra a cópia no destino.
      if(g.status==='cancelada'){
        const destino=guiaPorId.get(g.consolidada_na_guia_id)
        const candidatas=lista(copias,i.id).filter(x=>destino&&x.tenant_id===base.tenant_id&&x.guia_id===destino.id&&x.origem_guia_id===g.id&&x.origem_atendimento_id===e.atendimento_id)
        if(!destino||destino.status==='cancelada'||!mesmoEscopo(base,destino)||candidatas.length!==1){
          linhas.push({execucaoId:e.id,situacao:'inconsistente',valor:null});continue
        }
        if(candidatas[0].codigo_tabela!==i.codigo_tabela||candidatas[0].codigo_procedimento!==i.codigo_procedimento||Number(candidatas[0].quantidade)!==Number(i.quantidade)){
          linhas.push({execucaoId:e.id,situacao:'inconsistente',valor:null});continue
        }
        i=candidatas[0];g=destino;guardarGuia(g)
      }
      if(i.codigo_tabela!==e.codigo_tabela||i.codigo_procedimento!==e.codigo_tuss||Number(i.quantidade)!==Number(e.quantidade)){
        linhas.push({execucaoId:e.id,situacao:'inconsistente',valor:null});continue
      }
      guardarAuth(i.autorizacao_id||g.autorizacao_id)
      const estado=estadoGuia(g)
      const authId=i.autorizacao_id||g.autorizacao_id
      const auth=authPorId.get(authId)
      const authConfirmada=auth&&auth.tenant_id===base.tenant_id&&auth.convenio_id===base.convenio_id&&mesmoEscopo(base,auth.atendimento)
      const linha={execucaoId:e.id,itemId:i.id,guiaId:g.id,situacao:estado.situacao,lotes:estado.lotes,valor:estado.situacao==='inconsistente'?null:valor(i.valor_total),
        detalhe:{guia:{id:g.id,tenant_id:g.tenant_id,unidade_id:g.unidade_id,convenio_id:g.convenio_id,numero_guia_prestador:g.numero_guia_prestador},
          item:{id:i.id,codigo_tabela:i.codigo_tabela,codigo_procedimento:i.codigo_procedimento,quantidade:i.quantidade,valor_total:i.valor_total,data_execucao:i.data_execucao,tipo_lancamento:i.tipo_lancamento,reducao_acrescimo:i.reducao_acrescimo,
            metadata:{autorizacao_id:i.autorizacao_id,autorizacao_item_id:i.autorizacao_item_id,autorizacao_status:i.autorizacao_status}},
          autorizacao:authConfirmada?{id:auth.id,status:auth.status,cobertura_inicio:auth.cobertura_inicio,cobertura_fim:auth.cobertura_fim,validade_senha:auth.validade_senha}:null}}
      linhas.push(linha);evidencias.push(linha)
    }
    if(!ex.length&&referencias.size)motivos.push('Guia localizada, mas sem execução confirmada; conferir lançamentos manuais.')
    const row={id:c.id,origem:c.origem,data:diaClinica(c.data),unidadeId:base.unidade_id,convenioId:base.convenio_id,
      unidade:base.unidades?.nome||base.unidade_id||'Sem unidade',convenio:base.convenios?.nome||base.convenio_id||'Sem convênio',
      paciente:base.clinica_pacientes?.nome||'—',atendimentos:ats.map(a=>a.codigo_atendimento||a.id),agendamento:c.ag?.id||null,
      guias:[...referencias.values()].map(g=>({id:g.id,numero:g.numero_guia_prestador||g.id,status:g.status})),
      autorizacoes:[...auths.values()],motivos,linhas,execucoes:ex.length}
    rows.push(row)
  }
  // Um item em mais de uma execução nunca é creditado duas vezes.
  const ocorrencias=por(evidencias,'itemId')
  for(const grupo of ocorrencias.values())if(grupo.length>1)for(const linha of grupo){linha.situacao='inconsistente';linha.valor=null}
  for(const r of rows){
    r.situacao=r.motivos.length?'inconsistente':!r.atendimentos.length?'sem_atendimento':!r.execucoes?'sem_execucao':
      [...r.linhas].sort((a,b)=>ordem.indexOf(a.situacao)-ordem.indexOf(b.situacao))[0].situacao
    r.valorItens=r.linhas.reduce((s,l)=>s+(l.valor??0),0)/100
    r.valorSemEnvio=r.linhas.filter(l=>l.situacao!=='enviado').reduce((s,l)=>s+(l.valor??0),0)/100
    r.itensConfirmados=r.linhas.filter(l=>l.itemId&&l.situacao!=='inconsistente').length
    r.semValor=r.linhas.filter(l=>l.valor===null).length
    r.lotes=[...new Map(r.linhas.flatMap(l=>l.lotes||[]).map(l=>[l.id,{id:l.id,numero:l.numero_lote,competencia:l.competencia,status:l.status}])).values()]
  }
  return rows.sort((a,b)=>ordem.indexOf(a.situacao)-ordem.indexOf(b.situacao)||a.data.localeCompare(b.data)||a.id.localeCompare(b.id))
}

export function resumirFechamento(rows){
  const novo=()=>({total:0,enviado:0,aConferir:0,execucoes:0,itensConfirmados:0,semValor:0,valorItens:0,valorSemEnvio:0})
  const total=novo(),grupos=new Map(),situacoes=new Map()
  const acumular=(g,r)=>{
    g.total++;g.enviado+=Number(r.situacao==='enviado');g.aConferir+=Number(r.situacao!=='enviado')
    for(const k of ['execucoes','itensConfirmados','semValor'])g[k]+=r[k]
    g.valorItens+=Math.round(r.valorItens*100);g.valorSemEnvio+=Math.round(r.valorSemEnvio*100)
  }
  for(const r of rows){
    acumular(total,r)
    const k=JSON.stringify([r.unidadeId,r.convenioId])
    if(!grupos.has(k))grupos.set(k,{id:k,unidade:r.unidade,convenio:r.convenio,...novo()})
    if(!situacoes.has(r.situacao))situacoes.set(r.situacao,{id:r.situacao,...novo()})
    acumular(grupos.get(k),r);acumular(situacoes.get(r.situacao),r)
  }
  const moeda=g=>({...g,valorItens:g.valorItens/100,valorSemEnvio:g.valorSemEnvio/100})
  return {total:moeda(total),grupos:[...grupos.values()].map(moeda),situacoes:[...situacoes.values()].map(moeda)}
}
