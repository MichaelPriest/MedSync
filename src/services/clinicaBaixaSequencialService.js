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
    let query=supabase.from('clinica_agenda').select('*,clinica_pacientes(nome),clinica_profissionais(nome),convenios(nome),unidades(nome)').eq('tenant_id',tenantId).gte('inicio',primeiroDia).lt('inicio',primeiroDiaProximoMes).order('inicio').order('id')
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
  }).filter(a=>!['cancelado','cancelada','cancelled'].includes(String(a.status||'').toLowerCase())&&!a.baixa_materializada&&!a.baixa_autorizada)
}

export function agruparSessoesBaixaClinica(sessoes) {
  const grupos = new Map()
  for (const sessao of sessoes || []) {
    if (!sessao.serie_id || sessao.tipo!=='terapia' || !sessao.beneficiario_id || !sessao.codigo_tuss_previsto || !sessao.codigo_tabela_previsto || !['agendado','confirmado','presente','atendido'].includes(sessao.status)) continue
    const id = [sessao.serie_id, sessao.convenio_id, sessao.paciente_id, sessao.beneficiario_id, sessao.unidade_id,sessao.codigo_tabela_previsto,sessao.codigo_tuss_previsto,sessao.tiss_tipo_atendimento,sessao.tiss_regime_atendimento,sessao.tiss_indicador_acidente,sessao.autorizacao_guia_compartilhada_id,sessao.autorizacao_item_compartilhado_id].join(':')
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

export function agruparPacientesBaixaClinica(sessoes){
 const pacientes=new Map()
 for(const s of sessoes||[]){
  if(!s.paciente_id)continue
  if(!pacientes.has(s.paciente_id))pacientes.set(s.paciente_id,{id:s.paciente_id,paciente:s.clinica_pacientes?.nome||'Paciente',sessoes:[]})
  pacientes.get(s.paciente_id).sessoes.push(s)
 }
 return [...pacientes.values()].map(p=>({...p,sessoes:p.sessoes.sort((a,b)=>String(a.inicio).localeCompare(String(b.inicio))||a.id.localeCompare(b.id))})).sort((a,b)=>a.paciente.localeCompare(b.paciente,'pt-BR'))
}
export function motivoBloqueioBaixa(s){
 if(s.baixa_materializada||s.baixa_autorizada)return 'Baixa já realizada'
 if(['cancelado','faltou'].includes(s.status))return s.status==='faltou'?'Falta registrada':'Cancelado'
 if(s.tipo!=='terapia')return 'Fora do fluxo de sessões de terapia'
 if(!s.serie_id)return 'Sessão avulsa — utilizar baixa individual'
 if(!s.beneficiario_id||!s.convenio_id||!s.codigo_tuss_previsto||!s.codigo_tabela_previsto||!s.profissional_id)return 'Cadastro ou procedimento incompleto'
 if(!['agendado','confirmado','presente','atendido'].includes(s.status))return 'Status não elegível'
 if(!s.fim||!Number.isFinite(Date.parse(s.fim))||Date.parse(s.fim)<=Date.parse(s.inicio))return 'Horário inválido'
 if(Date.parse(s.fim)>Date.now())return 'Horário ainda não encerrado'
 return ''
}
export const sessaoElegivelBaixa=s=>!motivoBloqueioBaixa(s)

// Rejeita seleções inconsistentes antes de qualquer operação que altere saldo ou execução.
export function validarSessoesUnicasBaixa(sessoes = []) {
 const ids = sessoes.map(s => s?.id)
 if (ids.some(id => !id) || new Set(ids).size !== ids.length) throw new Error('A seleção contém sessões duplicadas ou inválidas. Atualize a Agenda.')
}
export async function listarAutorizacoesBaixaClinica({tenantId,sessoes}){
 if(!tenantId||!sessoes?.length)return []
 if(sessoes.length>100)throw new Error('Selecione até 100 sessões por grupo para consultar autorizações.')
 validarSessoesUnicasBaixa(sessoes)
 const args={p_tenant_id:tenantId,p_agenda_ids:sessoes.map(s=>s.id)}
 const [operacional,previa]=await Promise.all([supabase.rpc('clinica_opcoes_autorizacao_baixa',args),supabase.rpc('clinica_opcoes_previas_baixa',args)])
 if(operacional.error||previa.error)throw operacional.error||previa.error
 return [...(operacional.data||[]).map(a=>({...a,opcao_id:'tiss:'+a.item_id})),...(previa.data||[]).map(a=>({...a,opcao_id:'previa:'+a.previa_id}))]
}
export async function processarBaixaSequencialClinica({tenantId,sessoes,autorizacao,confirmouRealizacao,onProgress}){
 if(!tenantId||!sessoes?.length||sessoes.length>100||!confirmouRealizacao||sessoes.some(s=>!sessaoElegivelBaixa(s)))throw new Error('Selecione de 1 a 100 sessões encerradas no horário e confirme a realização efetiva.')
 validarSessoesUnicasBaixa(sessoes)
 onProgress?.({atual:0,total:sessoes.length,etapa:'Validando autorização, saldo e execução em transação única'})
 const args={p_tenant_id:tenantId,p_agenda_ids:sessoes.map(s=>s.id),p_confirmou_realizacao:true}
 const {data,error}=autorizacao?.previa_id
  ?await supabase.rpc('clinica_baixa_sequencial_previa',{...args,p_previa_id:autorizacao.previa_id})
  :await supabase.rpc('clinica_baixa_sequencial_integrada',{...args,p_guia_id:autorizacao?.guia_id||null,p_item_id:autorizacao?.item_id||null})
 if(error)throw new Error(error.message+' — atualize a Agenda antes de tentar novamente.')
 if(data?.processadas!==sessoes.length)throw new Error('Resposta não confirmada. Atualize a agenda antes de repetir.')
 return data
}

 // Mantém cada grupo atômico no banco, sem simular uma transação global no navegador.
 // Quando uma prévia for ativada por outro grupo, reutiliza exclusivamente a guia criada por ela.
export async function processarBaixaPacienteClinica({tenantId,grupos,confirmouRealizacao,onProgress}){
 if(!tenantId||!confirmouRealizacao||!grupos?.length)throw new Error('Confirme as sessões e suas autorizações.')
 if(grupos.some(g=>!g.sessoes?.length||g.sessoes.length>100||g.sessoes.some(s=>!sessaoElegivelBaixa(s))))throw new Error('Revise todos os grupos: selecione de 1 a 100 sessões elegíveis por grupo.')
 validarSessoesUnicasBaixa(grupos.flatMap(g=>g.sessoes))
 const total=grupos.reduce((n,g)=>n+g.sessoes.length,0),resultado={total,processadas:0,pendentesCobertura:0,guias:[],falhas:[],gruposConcluidos:0}
 const ativadas=new Map()
 for(const grupo of grupos){
  let autorizacao=grupo.autorizacao
  try{
   onProgress?.({atual:resultado.processadas,total,etapa:'Conferindo '+grupo.tabela+'/'+grupo.codigo})
   if(autorizacao){
    const opcoes=await listarAutorizacoesBaixaClinica({tenantId,sessoes:grupo.sessoes})
    const guia=autorizacao.previa_id&&ativadas.get(autorizacao.previa_id)
    autorizacao=guia?opcoes.find(a=>a.guia_id===guia&&a.codigo===grupo.codigo&&a.codigo_tabela===grupo.tabela):opcoes.find(a=>a.opcao_id===autorizacao.opcao_id)
    if(!autorizacao)throw new Error('Autorização não está mais disponível para este grupo. Confira o saldo, validade e vínculo.')
   }
   const r=await processarBaixaSequencialClinica({tenantId,sessoes:grupo.sessoes,autorizacao,confirmouRealizacao})
   if(autorizacao?.previa_id&&r.guias?.[0]?.guiaId)ativadas.set(autorizacao.previa_id,r.guias[0].guiaId)
   resultado.processadas+=r.processadas
   resultado.pendentesCobertura+=r.pendentesCobertura||0
   resultado.guias.push(...(r.guias||[]))
   resultado.gruposConcluidos++
  }catch(error){
   for(const sessao of grupo.sessoes)resultado.falhas.push({id:sessao.id,data:dataLocalSaoPaulo(sessao.inicio),motivo:grupo.tabela+'/'+grupo.codigo+' · '+(error.message||'Falha na baixa')})
   // Em caso de erro, interromper para que a atualização do estado preceda a próxima baixa.
   const index=grupos.indexOf(grupo)
   for(const restante of grupos.slice(index+1))for(const sessao of restante.sessoes)resultado.falhas.push({id:sessao.id,data:dataLocalSaoPaulo(sessao.inicio),motivo:'Não processada — revise a falha anterior e atualize a lista.'})
   break
  }
 }
 return resultado
}

export async function vincularAutorizacoesBaixaClinica({tenantId,grupos}){
 if(!tenantId||!grupos?.length||grupos.some(g=>!g.autorizacao?.guia_id||!g.autorizacao?.item_id||!g.sessoes?.length))throw new Error('Selecione autorizações TISS existentes para todos os grupos.')
 validarSessoesUnicasBaixa(grupos.flatMap(g=>g.sessoes))
 const p_grupos=grupos.map(g=>({guia_id:g.autorizacao.guia_id,item_id:g.autorizacao.item_id,agenda_ids:g.sessoes.map(s=>s.id)}))
 const {data,error}=await supabase.rpc('clinica_vincular_autorizacoes_baixa',{p_tenant_id:tenantId,p_grupos})
 if(error)throw new Error(error.message+' — atualize a grade antes de repetir.')
 if(data?.quantidade!==grupos.reduce((n,g)=>n+g.sessoes.length,0))throw new Error('Vínculo não confirmado. Atualize a grade.')
 return data
}
