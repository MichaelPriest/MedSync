import { supabase } from '../lib/supabase/client'
import { listarAgendaClinica } from './clinicaTissRuntimeService'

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
  const registros = await listarAgendaClinica({
    tenantId,
    unidadeId,
    inicio: primeiroDia,
    fim: primeiroDiaProximoMes,
  })
  return registros.filter((item) => dataLocalSaoPaulo(item.inicio).slice(0, 7) === competencia)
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

export const sessaoElegivelBaixa = s => Boolean(s?.fim && Number.isFinite(Date.parse(s.fim)) && Date.parse(s.fim)<=Date.now() && Date.parse(s.fim)>Date.parse(s.inicio))
export async function listarAutorizacoesBaixaClinica({tenantId,sessoes}){
 if(!tenantId||!sessoes?.length||sessoes.length>100)return []
 const {data,error}=await supabase.rpc('clinica_opcoes_autorizacao_baixa',{p_tenant_id:tenantId,p_agenda_ids:sessoes.map(s=>s.id)})
 if(error)throw error
 return Array.isArray(data)?data:[]
}
export async function processarBaixaSequencialClinica({tenantId,sessoes,autorizacao,confirmouRealizacao,onProgress}){
 if(!tenantId||!sessoes?.length||sessoes.length>100||!confirmouRealizacao||sessoes.some(s=>!sessaoElegivelBaixa(s)))throw new Error('Selecione de 1 a 100 sessões encerradas no horário e confirme a realização efetiva.')
 onProgress?.({atual:0,total:sessoes.length,etapa:'Validando autorização, saldo e execução em transação única'})
 const {data,error}=await supabase.rpc('clinica_baixa_sequencial_integrada',{p_tenant_id:tenantId,p_agenda_ids:sessoes.map(s=>s.id),p_guia_id:autorizacao?.guia_id||null,p_item_id:autorizacao?.item_id||null,p_confirmou_realizacao:true})
 if(error)throw new Error(error.message+' — nenhuma sessão deste lote foi alterada.')
 if(data?.processadas!==sessoes.length)throw new Error('Resposta não confirmada. Atualize a agenda antes de repetir.')
 return data
}
