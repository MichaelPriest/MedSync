import { supabase } from '../lib/supabase/client'
import {
  atualizarStatusAgendaClinica,
  checkinAgendaClinica,
  listarAgendaClinica,
  listarItensGuiaClinica,
  registrarAutorizacaoManualClinica,
  consolidarGuiasSadtClinica,
} from './clinicaTissRuntimeService'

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
    if (!sessao.serie_id || ['cancelado', 'faltou'].includes(sessao.status)) continue
    const id = [sessao.serie_id, sessao.convenio_id, sessao.paciente_id, sessao.unidade_id].join(':')
    if (!grupos.has(id)) {
      grupos.set(id, {
        id,
        serieId: sessao.serie_id,
        paciente: sessao.clinica_pacientes?.nome || 'Paciente',
        convenio: sessao.convenios?.nome || 'Sem convênio',
        unidade: sessao.unidades?.nome || 'Unidade',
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

async function carregarRegistroAtual({ tenantId, agendaId }) {
  const { data, error } = await supabase
    .from('clinica_agenda')
    .select('id,inicio,fim,status,tipo,serie_id,tenant_id,unidade_id,convenio_id,paciente_id,beneficiario_id,procedimento_executado_id,checkin_em,autorizacao_guia_compartilhada_id,autorizacao_item_compartilhado_id')
    .eq('tenant_id', tenantId)
    .eq('id', agendaId)
    .single()
  if (error) throw error
  return data
}

async function garantirGuia({ tenantId, agendaId, atendimentoId, resultadoConclusao }) {
  if (resultadoConclusao?.faturamentoErro) throw new Error(resultadoConclusao.faturamentoErro)
  if (resultadoConclusao?.guiaId) {
    const { data, error } = await supabase.from('clinica_guias_tiss')
      .select('id,status,autorizacao_id,numero_guia_operadora,atendimento_id')
      .eq('tenant_id', tenantId).eq('id', resultadoConclusao.guiaId).single()
    if (error) throw error
    if (data.atendimento_id !== atendimentoId) throw new Error('Guia vinculada a atendimento diferente.')
    return data
  }

  const { data: guias, error: guiasError } = await supabase.from('clinica_guias_tiss')
    .select('id,status,autorizacao_id,numero_guia_operadora,atendimento_id')
    .eq('tenant_id', tenantId).eq('atendimento_id', atendimentoId).eq('tipo_guia', 'SP_SADT')
    .order('created_at', { ascending: false }).limit(2)
  if (guiasError) throw guiasError
  if (guias.length > 1) throw new Error('Há mais de uma guia SP/SADT para este atendimento. Faça a conferência manual.')
  if (guias.length === 1) return guias[0]

  const { data, error } = await supabase.rpc('clinica_garantir_guia_faturamento', {
    p_tenant_id: tenantId,
    p_atendimento_id: atendimentoId,
  })
  if (error || !data?.id) throw new Error(error?.message || 'A guia TISS não foi gerada.')
  if (!['rascunho', 'pendencia'].includes(data.status)) {
    throw new Error('A guia recém-gerada não está em situação editável.')
  }
  return data
}

async function processarUmaSessao({ tenantId, sessao, senha, numeroGuiaOperadora, dataAutorizacao, userId, onEtapa }) {
  let atual = await carregarRegistroAtual({ tenantId, agendaId: sessao.id })
  if (atual.serie_id !== sessao.serie_id
    || atual.paciente_id !== sessao.paciente_id
    || atual.convenio_id !== sessao.convenio_id
    || atual.unidade_id !== sessao.unidade_id
    || atual.inicio !== sessao.inicio
    || atual.beneficiario_id !== sessao.beneficiario_id
    || (atual.autorizacao_guia_compartilhada_id || null) !== (sessao.autorizacao_guia_compartilhada_id || null)
    || (atual.autorizacao_item_compartilhado_id || null) !== (sessao.autorizacao_item_compartilhado_id || null)
    || !['agendado', 'confirmado', 'presente', 'atendido'].includes(atual.status)
    || atual.tipo !== 'terapia'
    || !atual.convenio_id) {
    throw new Error('Os dados ou o status da sessão mudaram. Revise o agendamento.')
  }

  // A autorização compartilhada é a origem real do saldo, não uma nova
  // autorização manual para cada sessão.
  if (atual.autorizacao_guia_compartilhada_id) {
    const {data: principal,error: principalError}=await supabase.from('clinica_guias_tiss')
      .select('id,status,autorizacao_id').eq('tenant_id',tenantId).eq('id',atual.autorizacao_guia_compartilhada_id).single()
    if(principalError||!principal?.autorizacao_id)throw new Error('Guia principal não localizada.')
    const {data: auth,error: authError}=await supabase.from('clinica_autorizacoes_tiss')
      .select('status,senha_autorizacao,numero_guia_operadora,resposta,respondido_em').eq('tenant_id',tenantId).eq('id',principal.autorizacao_id).single()
    const dataReal=auth?.resposta?.data_autorizacao_informada || (auth?.resposta?.origem!=='manual'&&auth?.respondido_em?dataLocalSaoPaulo(auth.respondido_em):null)
    if(authError||auth?.status!=='autorizada'||auth.senha_autorizacao!==senha||auth.numero_guia_operadora!==numeroGuiaOperadora||dataReal!==dataAutorizacao)throw new Error('Os dados informados divergem da autorização compartilhada. Nenhuma baixa foi iniciada.')
    if(atual.status!=='atendido'&&!['rascunho','pendencia'].includes(principal.status))throw new Error('A guia principal não está mais aberta.')
  }

  // Confirmar -> Check-in -> Concluir, sem pular etapas.
  if (atual.status === 'agendado') {
    onEtapa?.('Confirmando')
    await atualizarStatusAgendaClinica({ tenantId, id: sessao.id, status: 'confirmado' })
    atual = await carregarRegistroAtual({ tenantId, agendaId: sessao.id })
    if (atual.status !== 'confirmado') throw new Error('Não foi possível confirmar a sessão.')
  }

  if (atual.status === 'confirmado') {
    onEtapa?.('Fazendo check-in')
    await checkinAgendaClinica({ tenantId, agendaId: sessao.id })
    atual = await carregarRegistroAtual({ tenantId, agendaId: sessao.id })
    if (atual.status !== 'presente') throw new Error('Check-in não confirmado.')
  }

  // A inclusão é tardia: o horário de check-in permanece no momento real do lançamento.
  // A data de entrada assistencial corresponde à sessão cuja realização o operador declarou.
  const { data: atendimento, error: atdError } = await supabase
    .from('clinica_atendimentos')
    .select('id,data_entrada,status,metadata')
    .eq('tenant_id', tenantId).eq('agenda_id', sessao.id).maybeSingle()
  if (atdError || !atendimento?.id) {
    throw new Error(atdError?.message || 'Atendimento clínico não foi aberto.')
  }
  if (atual.status === 'presente' && atendimento.status === 'aberto') {
    onEtapa?.('Registrando baixa administrativa')
    const { data: updated, error } = await supabase.from('clinica_atendimentos').update({
      data_entrada: atual.inicio,
      metadata: {
        ...(atendimento.metadata || {}),
        baixa_administrativa_tardia: true,
        data_assistencial_declarada: atual.inicio,
        baixa_registrada_em: new Date().toISOString(),
        baixa_registrada_por: userId,
        origem_baixa: 'regularizacao_manual_agenda',
        autorizacao_data_informada: dataAutorizacao,
        autorizacao_verificada_na_operadora: false,
      },
      updated_at: new Date().toISOString(),
    }).eq('tenant_id', tenantId).eq('id', atendimento.id).eq('status', 'aberto')
      .select('id').maybeSingle()
    if (error) throw error
    if (!updated?.id) throw new Error('Baixa administrativa não persistida. Atualize o atendimento e tente novamente.')
  }

  let resultadoConclusao = null
  if (atual.status === 'presente') {
    onEtapa?.('Concluindo e gerando guia')
    resultadoConclusao = await atualizarStatusAgendaClinica({
      tenantId,
      id: sessao.id,
      status: 'atendido',
    })
  }

  onEtapa?.('Conferindo guia')
  if(atual.autorizacao_guia_compartilhada_id){
    if(resultadoConclusao?.faturamentoErro)throw new Error(resultadoConclusao.faturamentoErro)
    const {data:principal,error}=await supabase.rpc('clinica_garantir_guia_faturamento',{p_tenant_id:tenantId,p_atendimento_id:atendimento.id})
    if(error||principal?.id!==atual.autorizacao_guia_compartilhada_id)throw new Error(error?.message||'A sessão não foi lançada na guia principal.')
    const {data:executados,error:execError}=await supabase.from('clinica_procedimentos_executados').select('id,guia_item_id,guia_id').eq('tenant_id',tenantId).eq('atendimento_id',atendimento.id).eq('guia_id',principal.id)
    if(execError||!executados?.some(pe=>pe.guia_item_id))throw new Error(execError?.message||'Lançamento compartilhado não confirmado.')
    return {guiaId:principal.id,precisaConferencia:false,compartilhada:true}
  }
  const guia = await garantirGuia({
    tenantId,
    agendaId: sessao.id,
    atendimentoId: atendimento.id,
    resultadoConclusao,
  })
  if (!['rascunho', 'pendencia'].includes(guia.status)) {
    throw new Error('A guia já foi movimentada no faturamento; a autorização não será sobrescrita.')
  }
  const itens = await listarItensGuiaClinica({ tenantId, guiaId: guia.id })
  if (!itens.length) throw new Error('Guia sem item TUSS materializado; verifique o procedimento.')

  const precisaConferencia = dataLocalSaoPaulo(atual.inicio) < dataAutorizacao
  let autorizacaoId = guia.autorizacao_id
  if (autorizacaoId) {
    const { data: existente, error } = await supabase
      .from('clinica_autorizacoes_tiss')
      .select('id,senha_autorizacao,numero_guia_operadora,resposta')
      .eq('tenant_id', tenantId).eq('id', autorizacaoId).single()
    if (error) throw error
    if (existente.senha_autorizacao !== senha
      || existente.numero_guia_operadora !== numeroGuiaOperadora
      || existente.resposta?.origem !== 'manual') {
      throw new Error('Guia já possui autorização diferente. Conferir manualmente antes de substituir.')
    }
  } else {
    onEtapa?.('Registrando autorização informada')
    const resposta = await registrarAutorizacaoManualClinica({
      tenantId,
      guia,
      status: precisaConferencia ? 'solicitada' : 'autorizada',
      numeroGuiaOperadora,
      senhaAutorizacao: senha,
      observacao: `Data da autorização declarada: ${dataAutorizacao}. Informação do operador, não verificada na Care Plus. ${precisaConferencia ? 'ATENÇÃO: sessão anterior à data declarada; verificar cobertura retroativa.' : 'Sessão posterior à data informada.'}`,
    })
    autorizacaoId = resposta?.autorizacao?.id
    if (!autorizacaoId) throw new Error('Registro de autorização manual não confirmado.')
  }

  if (!precisaConferencia) {
    for (const item of itens) {
      if (item.metadata?.autorizacao_status === 'autorizado') continue
      onEtapa?.('Vinculando autorização ao procedimento')
      const { data, error } = await supabase.rpc('clinica_regularizar_item_guia_autorizacao', {
        p_tenant_id: tenantId,
        p_autorizacao_id: autorizacaoId,
        p_guia_item_id: item.id,
        p_quantidade_autorizada: item.quantidade,
        p_status: 'autorizado',
        p_validade_ate: null,
      })
      if (error || data?.status !== 'autorizado') {
        throw new Error(error?.message || 'O procedimento não foi vinculado à autorização.')
      }
    }
  }
  return { guiaId: guia.id, precisaConferencia }
}

export async function processarBaixaSequencialClinica({
  tenantId, sessoes, senha, numeroGuiaOperadora, dataAutorizacao, onProgress,
}) {
  if (!tenantId || !Array.isArray(sessoes) || !sessoes.length || sessoes.length > 100) {
    throw new Error('Selecione entre 1 e 100 sessões para concluir.')
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dataAutorizacao || ''))) {
    throw new Error('Informe a data da autorização no formato correto.')
  }
  if (!String(senha || '').trim() || !String(numeroGuiaOperadora || '').trim()) {
    throw new Error('Informe o número da guia da operadora e a senha da autorização.')
  }
  const ids = new Set(sessoes.map((s) => s.id))
  if (ids.size !== sessoes.length) throw new Error('Há sessões duplicadas na seleção.')
  const series = new Set(sessoes.map((s) => [s.serie_id,s.paciente_id,s.convenio_id,s.unidade_id].join(':')))
  if (series.size !== 1 || sessoes.some((s) => !s.serie_id)) {
    throw new Error('Selecione sessões de uma única série, paciente, convênio e unidade.')
  }

  const compartilhadas=sessoes.filter(s=>s.autorizacao_guia_compartilhada_id)
  if(compartilhadas.length&&(compartilhadas.length!==sessoes.length||new Set(compartilhadas.map(s=>s.autorizacao_guia_compartilhada_id)).size!==1))throw new Error('Processe separadamente sessões vinculadas à mesma guia principal e sessões sem autorização compartilhada.')

  const { data: userInfo, error: userError } = await supabase.auth.getUser()
  if (userError || !userInfo?.user?.id) throw new Error('Faça login para registrar a baixa.')
  const feitas = []
  const falhas = []
  for (const sessao of [...sessoes].sort((a,b) => String(a.inicio).localeCompare(String(b.inicio)))) {
    const num = feitas.length + falhas.length + 1
    const onEtapa = (etapa) => onProgress?.({ atual: num, total: sessoes.length, etapa, sessao: sessao.id })
    try {
      onEtapa('Preparando')
      const resultado = await processarUmaSessao({
        tenantId,
        sessao,
        senha: String(senha).trim(),
        numeroGuiaOperadora: String(numeroGuiaOperadora).trim(),
        dataAutorizacao,
        userId: userInfo.user.id,
        onEtapa,
      })
      feitas.push({ id: sessao.id, ...resultado })
    } catch (error) {
      falhas.push({
        id: sessao.id,
        data: dataLocalSaoPaulo(sessao.inicio),
        motivo: error?.message || 'Falha desconhecida.',
      })
    }
    onProgress?.({ atual: num, total: sessoes.length, etapa: 'Concluída nesta sessão', sessao: sessao.id })
  }
  // Após gerar e autorizar as sessões, agrupa os lançamentos elegíveis
  // em UMA guia SP/SADT na mesma autorização, preservando origens.
  const elegiveis = [...new Set(feitas.filter((item) => !item.precisaConferencia && !item.compartilhada)
    .map((item) => item.guiaId).filter(Boolean))]
  let consolidacao = null
  let consolidacaoErro = null
  if (elegiveis.length >= 2) {
    onProgress?.({ atual: sessoes.length, total: sessoes.length, etapa: 'Consolidando SP/SADT da autorização' })
    try {
      consolidacao = await consolidarGuiasSadtClinica({
        tenantId,
        guiaIds: elegiveis,
        dataAutorizacao,
      })
    } catch (error) {
      consolidacaoErro = error?.message || 'A consolidação não pôde ser realizada.'
    }
  }
  return {
    total: sessoes.length,
    processadas: feitas.length,
    pendentesCobertura: feitas.filter((item) => item.precisaConferencia).length,
    consolidacao,
    consolidacaoErro,
    guias: feitas,
    falhas,
  }
}
