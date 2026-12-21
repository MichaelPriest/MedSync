import { diaClinica } from './consultasClinica.js'
import { situacaoTratamentoAuditoria } from './auditoriaTratamento.js'

const DIA=86400000
const cents=v=>v!=null&&String(v).trim()!==''&&Number.isFinite(Number(v))?Math.round(Number(v)*100):null
const texto=v=>String(v??'').trim()
const estadoValido=s=>['pendente','em_tratamento','aguardando','revisado'].includes(s)
const ordenar=(a,b)=>a.nome.localeCompare(b.nome,'pt-BR')||a.id.localeCompare(b.id)

export function periodoAtividadeAuditoria(agora=new Date()){
  const fim=diaClinica(agora)
  const inicio=new Date(Date.parse(fim+'T12:00:00Z')-6*DIA).toISOString().slice(0,10)
  return {inicio,fim}
}

export function limitesAtividadeAuditoria(inicio,fim){
  const valida=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'')&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
  if(!valida(inicio)||!valida(fim))throw new Error('Informe datas válidas.')
  const a=Date.parse(inicio+'T00:00:00-03:00'),b=Date.parse(fim+'T00:00:00-03:00')+DIA
  if(b<=a||b-a>93*DIA)throw new Error('Selecione um período de até 93 dias.')
  return {de:new Date(a).toISOString(),ate:new Date(b).toISOString()}
}

export function chaveResponsavelAuditoria(r){
  if(!r.tratamentoConsultado)return 'nao_consultado'
  return r.tratamento?.responsavel_id||'sem_responsavel'
}

export function resumirCarteiraAuditoria(registros){
  const resumo={total:0,comAlertas:0,liberadas:0,liberadasSemAlerta:0,valor:0,valorComAlertas:0,valorLiberadasSemAlerta:0,valorIndisponivel:0}
  const grupos=new Map(),responsaveis=new Map(),liberadas=[]
  const acumular=(g,r)=>{
    const valor=cents(r.guia.valor_total)
    const alerta=r.situacao!=='sem_alerta',liberada=r.guia.status==='pronta_envio'
    g.total++
    if(valor===null)g.valorIndisponivel++
    else g.valor+=valor
    if(alerta){g.comAlertas++;g.valorComAlertas+=valor??0}
    if(liberada)g.liberadas++
    if(liberada&&!alerta){g.liberadasSemAlerta++;g.valorLiberadasSemAlerta+=valor??0}
  }
  const vazio=()=>({...resumo,total:0,comAlertas:0,liberadas:0,liberadasSemAlerta:0,valor:0,valorComAlertas:0,valorLiberadasSemAlerta:0,valorIndisponivel:0})
  const vistos=new Set()
  for(const r of registros){
    if(!r.guia?.id||vistos.has(r.guia.id))continue
    vistos.add(r.guia.id)
    acumular(resumo,r)
    const id=chaveResponsavelAuditoria(r),nome=id==='nao_consultado'?'Não consultado':id==='sem_responsavel'?'Sem responsável':r.tratamento?.responsavel_nome||'Usuário sem nome'
    if(!responsaveis.has(id))responsaveis.set(id,{id,nome,...vazio(),pendente:0,em_tratamento:0,aguardando:0,revisado:0,indisponivel:0})
    const resp=responsaveis.get(id)
    acumular(resp,r);resp[situacaoTratamentoAuditoria(r)]++
    const unidade=r.guia.unidade_nome||r.guia.unidade_id||'Sem unidade',convenio=r.guia.convenio_nome||r.guia.convenio_id||'Sem convênio'
    const chave=JSON.stringify([r.guia.unidade_id||null,r.guia.convenio_id||null])
    if(!grupos.has(chave))grupos.set(chave,{id:chave,unidade,convenio,...vazio()})
    acumular(grupos.get(chave),r)
    if(r.guia.status==='pronta_envio'&&r.situacao==='sem_alerta')liberadas.push(r)
  }
  const converter=g=>({...g,valor:g.valor/100,valorComAlertas:g.valorComAlertas/100,valorLiberadasSemAlerta:g.valorLiberadasSemAlerta/100})
  return {resumo:converter(resumo),responsaveis:[...responsaveis.values()].sort(ordenar).map(converter),
    grupos:[...grupos.values()].sort((a,b)=>a.unidade.localeCompare(b.unidade)||a.convenio.localeCompare(b.convenio)).map(converter),liberadas}
}

// O tempo é de calendário entre um evento não revisado e a próxima mudança
// para revisado. Não é tempo trabalhado nem prova de solução da crítica.
export function resumirAtividadeAuditoria(eventos,{de,ate}){
  const a=Date.parse(de),b=Date.parse(ate),porGuia=new Map(),autores=new Map(),vistos=new Set()
  const total={eventos:0,guias:0,revisoes:0,reaberturas:0,medidas:0,horas:0}
  const guiasTotal=new Set()
  for(const e of eventos){
    const t=Date.parse(e.created_at)
    if(!e.id||!e.guia_id||vistos.has(e.id)||!Number.isFinite(t)||t>=b||!estadoValido(e.situacao))continue
    vistos.add(e.id)
    if(!porGuia.has(e.guia_id))porGuia.set(e.guia_id,[])
    porGuia.get(e.guia_id).push({...e,t})
  }
  for(const [guia,rows] of porGuia){
    let anterior=null,abertura=null
    for(const e of rows.sort((x,y)=>x.t-y.t||texto(x.created_at).localeCompare(texto(y.created_at))||x.id.localeCompare(y.id))){
      const revisao=e.situacao==='revisado'&&anterior!=='revisado'
      const reabertura=e.situacao!=='revisado'&&anterior==='revisado'
      if(e.situacao!=='revisado'&&(abertura===null||reabertura))abertura=e.t
      if(e.t>=a){
        const id=e.created_by||'sem_autor'
        if(!autores.has(id))autores.set(id,{id,nome:e.autor_nome||'Autor não identificado',eventos:0,guias:new Set(),revisoes:0,reaberturas:0,medidas:0,horas:0})
        const autor=autores.get(id)
        autor.guias.add(guia);guiasTotal.add(guia)
        for(const g of [autor,total]){
          g.eventos++
          if(reabertura)g.reaberturas++
          if(revisao){
            g.revisoes++
            if(abertura!==null){g.medidas++;g.horas+=(e.t-abertura)/3600000}
          }
        }
      }
      if(e.situacao==='revisado')abertura=null
      anterior=e.situacao
    }
  }
  const finalizar=r=>({...r,guias:r.guias instanceof Set?r.guias.size:r.guias,mediaHoras:r.medidas?r.horas/r.medidas:null})
  total.guias=guiasTotal.size
  return {resumo:finalizar(total),autores:[...autores.values()].map(finalizar).sort(ordenar)}
}

export function exportarIndicadoresAuditoria(carteira,atividade,periodo){
  const colunas=['Guias abertas','Com alertas','Liberadas','Liberadas sem alerta','Valor aberto (R$)','Valor com alertas (R$)','Valor liberadas sem alerta (R$)','Guias sem valor confirmado']
  const valores=r=>[r.total,r.comAlertas,r.liberadas,r.liberadasSemAlerta,r.valor,r.valorComAlertas,r.valorLiberadasSemAlerta,r.valorIndisponivel]
  const abas={
    Responsáveis:[['Responsável',...colunas,'Pendente','Em tratamento','Aguardando','Revisado','Não consultado'],...carteira.responsaveis.map(r=>[r.nome,...valores(r),r.pendente,r.em_tratamento,r.aguardando,r.revisado,r.indisponivel])],
    Unidades:[['Unidade','Convênio',...colunas],...carteira.grupos.map(r=>[r.unidade,r.convenio,...valores(r)])],
    Liberadas:[['Guia prestador','Unidade','Convênio','Valor (R$)'],...carteira.liberadas.map(r=>[texto(r.guia.numero_guia_prestador),texto(r.guia.unidade_nome||r.guia.unidade_id),texto(r.guia.convenio_nome),cents(r.guia.valor_total)===null?null:cents(r.guia.valor_total)/100])],
    Notas:[['Informação','Descrição'],['Escopo','Somente guias abertas dos filtros atuais. Valores não são receita garantida.'],['Liberadas','Status pronta_envio sem alerta inicial; não confirma disponibilidade para lote ou homologação.'],['Atividade',atividade?(atividade.escopo==='historico'?'Histórico de todas as situações da organização, unidade e paciente selecionados; demais filtros da carteira não se aplicam.':'Eventos de tratamento das guias abertas filtradas, por autor; inclui reaberturas.'):'Não consultada.'],['Período de atividade',atividade?periodo.inicio+' a '+periodo.fim:'—'],['Tempo','Horas corridas entre primeiro evento não revisado e transição para revisado, não tempo trabalhado ou garantia de resolução.'],['Privacidade','Não contém dados de paciente, senha, justificativas ou conteúdo de anexos. Números de guia são restritos.']]
  }
  if(atividade)abas.Atividade=[['Autor','Eventos','Guias únicas','Transições para revisado','Reaberturas','Ciclos medidos','Horas médias'],...atividade.autores.map(r=>[r.nome,r.eventos,r.guias,r.revisoes,r.reaberturas,r.medidas,r.mediaHoras])]
  if(atividade?.situacoesGuias)abas.Histórico=[['Situação atual da guia','Guias únicas com atividade'],...atividade.situacoesGuias.map(r=>[r.status,r.guias])]
  return abas
}

// Antiguidade da guia, não da crítica: a auditoria inicial não persiste
// o instante em que cada crítica surgiu. Prazo é referência operacional.
const diaValido=v=>{
  if(v==null||texto(v)==='')return null
  if(/^\d{4}-\d{2}-\d{2}$/.test(v)){
    return Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v?v:null
  }
  return Number.isFinite(Date.parse(v))?diaClinica(v):null
}
const diferencaDias=(a,b)=>(Date.parse(a+'T00:00:00Z')-Date.parse(b+'T00:00:00Z'))/DIA
export const FAIXAS_ANTIGUIDADE={'0_7':'0–7 dias','8_15':'8–15 dias','16_30':'16–30 dias','31_mais':'31 dias ou mais',indisponivel:'Sem data confirmada'}
export const SITUACOES_PRAZO={ultrapassado:'Referência ultrapassada',proximo:'Até 7 dias da referência',no_prazo:'Mais de 7 dias',sem_configuracao:'Sem prazo cadastrado',sem_execucao:'Execução inconclusiva',nao_consultado:'Prazo não consultado'}

export function montarAntiguidadeAuditoria(registros,configuracoes=null,agora=new Date()){
  const hoje=diaClinica(agora)
  const config=new Map()
  for(const c of configuracoes||[]){
    const dias=c.prazo_faturamento_dias
    const valido=dias!=null&&texto(dias)!==''&&Number.isInteger(Number(dias))&&Number(dias)>=0
    const chave=JSON.stringify([c.tenant_id,c.convenio_id])
    // Não escolhe arbitrariamente uma configuração duplicada.
    config.set(chave,config.has(chave)?null:valido?Number(dias):null)
  }
  const vistos=new Set(),linhas=[]
  const faixas=Object.keys(FAIXAS_ANTIGUIDADE).map(id=>({id,guias:0,valor:0,semValor:0}))
  const prazos=Object.keys(SITUACOES_PRAZO).map(id=>({id,guias:0,valor:0,semValor:0}))
  const acumular=(grupo,valor)=>{grupo.guias++;if(valor===null)grupo.semValor++;else grupo.valor+=valor}
  for(const r of registros){
    const g=r.guia
    if(!g?.id||vistos.has(g.id))continue
    vistos.add(g.id)
    const criada=diaValido(g.created_at)
    const idade=criada&&criada<=hoje?diferencaDias(hoje,criada):null
    const faixa=idade===null?'indisponivel':idade<=7?'0_7':idade<=15?'8_15':idade<=30?'16_30':'31_mais'
    const alertas=r.situacao!=='sem_alerta'
    const valor=cents(g.valor_total)
    if(alertas)acumular(faixas.find(x=>x.id===faixa),valor)
    const dias=(r.itens||[]).map(i=>diaValido(i.data_execucao))
    const primeira=dias.length&&dias.every(d=>d&&d<=hoje)?[...dias].sort()[0]:null
    const prazo=config.get(JSON.stringify([g.tenant_id,g.convenio_id]))??null
    const restante=prazo!==null&&primeira?prazo-diferencaDias(hoje,primeira):null
    const situacao=configuracoes===null?'nao_consultado':prazo===null?'sem_configuracao':restante===null?'sem_execucao':restante<0?'ultrapassado':restante<=7?'proximo':'no_prazo'
    acumular(prazos.find(x=>x.id===situacao),valor)
    linhas.push({id:g.id,guia:g,alertas,idade,faixa,primeira,prazo,restante,situacao,valor:valor===null?null:valor/100})
  }
  const converter=r=>({...r,valor:r.valor/100})
  linhas.sort((a,b)=>(a.restante??Infinity)-(b.restante??Infinity)|| (b.idade??-1)-(a.idade??-1)||a.id.localeCompare(b.id))
  return {hoje,faixas:faixas.map(converter),prazos:prazos.map(converter),linhas}
}

export function resumirSituacoesHistoricasAuditoria(eventos){
  const guias=new Map()
  for(const e of eventos){
    if(!e.guia_id||!e.guia?.status)continue
    guias.set(e.guia_id,e.guia.status)
  }
  const grupos=new Map()
  for(const status of guias.values())grupos.set(status,(grupos.get(status)||0)+1)
  return [...grupos].map(([status,guias])=>({status,guias})).sort((a,b)=>b.guias-a.guias||a.status.localeCompare(b.status))
}
