import { supabase } from '../lib/supabase/client'

// Retorna apenas agendamentos da competência e da organização do usuário.
// A baixa é disparada exclusivamente por uma ação explícita na Agenda.
export async function listarSessoesBaixaClinica({ tenantId, competencia, unidadeId = null }) {
  if (!tenantId || !/^\d{4}-(0[1-9]|1[0-2])$/.test(String(competencia || ''))) {
    throw new Error('Selecione uma competência válida para a baixa.')
  }
  const [ano, mes] = competencia.split('-').map(Number)
  // A lista de calendário em modo mês mostra também dias dos meses vizinhos.
  // Aqui buscamos exclusivamente a competência, no horário de São Paulo.
  const primeiroDia = new Date(Date.UTC(ano, mes - 1, 1, 3)).toISOString()
  const primeiroDiaProximoMes = new Date(Date.UTC(ano, mes, 1, 3)).toISOString()
  const registros=[]
  for(let offset=0;;offset+=500){
    let query=supabase.from('clinica_agenda').select('*,clinica_pacientes(nome),clinica_profissionais(nome),convenios(nome),unidades(nome)').eq('tenant_id',tenantId).eq('tipo','terapia').not('serie_id','is',null).in('status',['agendado','confirmado','presente','atendido']).gte('inicio',primeiroDia).lt('inicio',primeiroDiaProximoMes).order('inicio').order('id')
    if(unidadeId)query=query.eq('unidade_id',unidadeId)
    const {data,error}=await query.range(offset,offset+499)
    if(error)throw error
    registros.push(...(data||[]))
    if((data||[]).length<500)break
  }
  const execIds=[...new Set(registros.map(a=>a.procedimento_executado_id).filter(Boolean))]
  const executions=new Map(),items=new Map()
  for(let offset=0;offset<execIds.length;offset+=100){
   const {data,error}=await supabase.from('clinica_procedimentos_executados').select('id,guia_item_id,guia_id,materializacao_erro').eq('tenant_id',tenantId).in('id',execIds.slice(offset,offset+100))
   if(error)throw error
   for(const row of data||[])executions.set(row.id,row)
  }
  const itemIds=[...new Set([...executions.values()].map(e=>e.guia_item_id).filter(Boolean))]
  for(let offset=0;offset<itemIds.length;offset+=100){
   const {data,error}=await supabase.from('clinica_guia_itens').select('id,metadata').eq('tenant_id',tenantId).in('id',itemIds.slice(offset,offset+100))
   if(error)throw error
   for(const row of data||[])items.set(row.id,row)
  }
  return registros.filter(item=>dataLocalSaoPaulo(item.inicio).slice(0,7)===competencia).map(a=>{
   const e=executions.get(a.procedimento_executado_id),i=items.get(e?.guia_item_id)
   return {...a,baixa_materializada:Boolean(e?.guia_item_id&&i),baixa_autorizada:i?.metadata?.autorizacao_status==='autorizado',baixa_erro:e?.materializacao_erro||null}
  })
}

export function agruparSessoesBaixaClinica(sessoes) {
  const grupos = new Map()
  for (const sessao of sessoes || []) {
    if (!sessao.serie_id || sessao.tipo!=='terapia' || !sessao.beneficiario_id || !sessao.codigo_tuss_previsto || !sessao.codigo_tabela_previsto || !['agendado','confirmado','presente','atendido'].includes(sessao.status)) continue
    const id = [sessao.serie_id, sessao.convenio_id, sessao.paciente_id, sessao.beneficiario_id, sessao.unidade_id,sessao.codigo_tabela_previsto,sessao.codigo_tuss_previsto].join(':')
    if (!grupos.has(id)) {
      grupos.set(id, {
        id,
        serieId: sessao.serie_id,
        paciente: sessao.clinica_pacientes?.nome || 'Paciente',
        convenio: sessao.convenios?.nome || 'Sem convênio',
        unidade: sessao.unidades?.nome || 'Unidade',
        codigo:sessao.codigo_tuss_previsto,
        tabela:sessao.codigo_tabela_previsto,
        descricao:sessao.descricao_procedimento_previsto,
        sessoes: [],
      })
    }
    grupos.get(id).sessoes.push(sessao)
  }
  return [...grupos.values()].map((grupo) => ({
    ...grupo,
    sessoes: [...grupo.sessoes].sort((a, b) => String(a.inicio).localeCompare(String(b.inicio))),
  }))
}

function dataLocalSaoPaulo(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) throw new Error('Data da sessão inválida.')
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date).filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]),
  )
  return `${parts.year}-${parts.month}-${parts.day}`
}

export const sessaoElegivelBaixa = s => Boolean(!s?.baixa_autorizada && s?.fim && Number.isFinite(Date.parse(s.fim)) && Date.parse(s.fim)<=Date.now() && Date.parse(s.fim)>Date.parse(s.inicio))
export async function listarAutorizacoesBaixaClinica({tenantId,sessoes}){
 if(!tenantId||!sessoes?.length||sessoes.length>100)return []
 const args={p_tenant_id:tenantId,p_agenda_ids:sessoes.map(s=>s.id)}
 const [operacional,previa]=await Promise.all([supabase.rpc('clinica_opcoes_autorizacao_baixa',args),supabase.rpc('clinica_opcoes_previas_baixa',args)])
 if(operacional.error||previa.error)throw operacional.error||previa.error
 return [...(operacional.data||[]).map(a=>({...a,opcao_id:'tiss:'+a.item_id})),...(previa.data||[]).map(a=>({...a,opcao_id:'previa:'+a.previa_id}))]
}
export async function processarBaixaSequencialClinica({tenantId,sessoes,autorizacao,confirmouRealizacao,onProgress}){
 if(!tenantId||!sessoes?.length||sessoes.length>100||!confirmouRealizacao||sessoes.some(s=>!sessaoElegivelBaixa(s)))throw new Error('Selecione de 1 a 100 sessões encerradas no horário e confirme a realização efetiva.')
 onProgress?.({atual:0,total:sessoes.length,etapa:'Validando autorização, saldo e execução em transação única'})
 const args={p_tenant_id:tenantId,p_agenda_ids:sessoes.map(s=>s.id),p_confirmou_realizacao:true}
 const {data,error}=autorizacao?.previa_id
  ?await supabase.rpc('clinica_baixa_sequencial_previa',{...args,p_previa_id:autorizacao.previa_id})
  :await supabase.rpc('clinica_baixa_sequencial_integrada',{...args,p_guia_id:autorizacao?.guia_id||null,p_item_id:autorizacao?.item_id||null})
 if(error)throw new Error(error.message+' — atualize a Agenda antes de tentar novamente.')
 if(data?.processadas!==sessoes.length)throw new Error('Resposta não confirmada. Atualize a agenda antes de repetir.')
 return data
}
