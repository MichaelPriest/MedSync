import { supabase } from '../lib/supabase/client'

const clean = (value) => {
  const text = String(value ?? '').trim()
  return text || null
}

const clinicError = (error) => {
  if (!error) return error
  const code = String(error.code || '')
  const message = String(error.message || '').toLowerCase()
  if (
    ['42P01', '42703', 'PGRST202', 'PGRST204', 'PGRST205'].includes(code)
    || message.includes('schema cache')
    || (message.includes('does not exist') && message.includes('clinica_'))
  ) {
    return new Error('A estrutura do prontuário ambulatorial ainda não está disponível nesta conexão. Atualize a página após a migration da Clínica ser aplicada.')
  }

  const rawMessage = String(error.message || '')
  if (rawMessage.includes('ATENDIMENTO_SEM_REGISTRO_CLINICO_ASSINADO')) {
    return new Error('Assine ao menos uma anamnese ou evolução clínica antes de encerrar o atendimento.')
  }
  if (rawMessage.includes('PRESCRICOES_EM_RASCUNHO')) {
    return new Error('Existem prescrições em rascunho. Finalize ou remova os rascunhos antes de encerrar o atendimento.')
  }
  if (rawMessage.includes('DOCUMENTOS_CLINICOS_EM_RASCUNHO')) {
    return new Error('Existem documentos clínicos em rascunho. Finalize ou remova os rascunhos antes de encerrar o atendimento.')
  }
  if (rawMessage.includes('CONVENIO_SEM_VERSAO_TISS_VIGENTE')) {
    return new Error('O convênio não possui uma versão TISS vigente para a data deste atendimento.')
  }
  if (rawMessage.includes('ATENDIMENTO_SEM_CONVENIO')) {
    return new Error('Vincule um convênio ao atendimento antes de encaminhá-lo ao faturamento.')
  }
  if (rawMessage.includes('ATENDIMENTO_NAO_PODE_SER_ENCERRADO')) {
    return new Error('Este atendimento já foi encerrado, cancelado ou não pode mais ser finalizado.')
  }
  if (rawMessage.includes('ORIENTACOES_OBRIGATORIAS')) {
    return new Error('Informe as orientações ao paciente antes de encerrar o atendimento.')
  }
  return error
}

const currentUserId = async () => {
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  const userId = data?.session?.user?.id
  if (!userId) throw new Error('Usuário não autenticado.')
  return userId
}

export async function carregarRascunhoProntuarioClinica({
  tenantId,
  atendimentoId,
  tipoRegistro,
  chave = 'novo',
}) {
  if (!tenantId || !atendimentoId || !tipoRegistro) return null
  const userId = await currentUserId()
  const { data, error } = await supabase
    .from('clinica_prontuario_rascunhos')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('atendimento_id', atendimentoId)
    .eq('usuario_id', userId)
    .eq('tipo_registro', tipoRegistro)
    .eq('chave', chave)
    .maybeSingle()
  if (error) throw clinicError(error)
  return data || null
}

export async function salvarRascunhoProntuarioClinica({
  tenantId,
  atendimentoId,
  pacienteId = null,
  profissionalId = null,
  tipoRegistro,
  chave = 'novo',
  formato = null,
  payload = {},
}) {
  if (!tenantId || !atendimentoId || !tipoRegistro) throw new Error('Contexto do rascunho inválido.')
  const userId = await currentUserId()
  const { data, error } = await supabase
    .from('clinica_prontuario_rascunhos')
    .upsert({
      tenant_id: tenantId,
      atendimento_id: atendimentoId,
      paciente_id: pacienteId || null,
      profissional_id: profissionalId || null,
      usuario_id: userId,
      tipo_registro: tipoRegistro,
      chave,
      formato: clean(formato),
      payload: payload || {},
      updated_at: new Date().toISOString(),
    }, {
      onConflict: 'tenant_id,atendimento_id,usuario_id,tipo_registro,chave',
    })
    .select('*')
    .single()
  if (error) throw clinicError(error)
  return data
}

export async function excluirRascunhoProntuarioClinica({
  tenantId,
  atendimentoId,
  tipoRegistro,
  chave = 'novo',
}) {
  if (!tenantId || !atendimentoId || !tipoRegistro) return
  const userId = await currentUserId()
  const { error } = await supabase
    .from('clinica_prontuario_rascunhos')
    .delete()
    .eq('tenant_id', tenantId)
    .eq('atendimento_id', atendimentoId)
    .eq('usuario_id', userId)
    .eq('tipo_registro', tipoRegistro)
    .eq('chave', chave)
  if (error) throw clinicError(error)
}

export async function listarVersoesRascunhoProntuarioClinica({
  tenantId,
  atendimentoId,
  tipoRegistro,
  chave = 'novo',
}) {
  if (!tenantId || !atendimentoId || !tipoRegistro) return []
  const userId = await currentUserId()

  const [rascunhoAtual, versoes] = await Promise.all([
    supabase
      .from('clinica_prontuario_rascunhos')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('atendimento_id', atendimentoId)
      .eq('usuario_id', userId)
      .eq('tipo_registro', tipoRegistro)
      .eq('chave', chave)
      .maybeSingle(),
    supabase
      .from('clinica_prontuario_rascunho_versoes')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('atendimento_id', atendimentoId)
      .eq('usuario_id', userId)
      .eq('tipo_registro', tipoRegistro)
      .eq('chave', chave)
      .order('versao', { ascending: false }),
  ])

  const error = rascunhoAtual.error || versoes.error
  if (error) throw clinicError(error)

  const historico = (versoes.data || []).map((item) => ({
    ...item,
    atual: false,
    payload: item.payload || {},
    dataVersao: item.snapshot_em || null,
  }))

  if (rascunhoAtual.data) {
    historico.push({
      ...rascunhoAtual.data,
      id: `atual-${rascunhoAtual.data.id}`,
      rascunho_id: rascunhoAtual.data.id,
      atual: true,
      payload: rascunhoAtual.data.payload || {},
      dataVersao: rascunhoAtual.data.updated_at || rascunhoAtual.data.created_at || null,
    })
  }

  return historico.sort((a, b) => {
    const versaoDiff = Number(b.versao || 1) - Number(a.versao || 1)
    if (versaoDiff) return versaoDiff
    return new Date(b.dataVersao || 0) - new Date(a.dataVersao || 0)
  })
}

export async function listarTemplatesProntuarioClinica({
  tenantId,
  tipoRegistro,
  especialidade = null,
  tipoAtendimento = null,
}) {
  if (!tenantId || !tipoRegistro) return []
  const { data, error } = await supabase
    .from('clinica_prontuario_templates')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('tipo_registro', tipoRegistro)
    .eq('ativo', true)
    .order('nome')
  if (error) throw clinicError(error)

  const especialidadeNormalizada = clean(especialidade)?.toLowerCase() || null
  const tipoAtendimentoNormalizado = clean(tipoAtendimento)?.toLowerCase() || null
  return (data || []).filter((template) => {
    const templateEspecialidade = clean(template.especialidade)?.toLowerCase() || null
    const templateTipoAtendimento = clean(template.tipo_atendimento)?.toLowerCase() || null
    const especialidadeOk = !templateEspecialidade || templateEspecialidade === especialidadeNormalizada
    const tipoAtendimentoOk = !templateTipoAtendimento || templateTipoAtendimento === tipoAtendimentoNormalizado
    return especialidadeOk && tipoAtendimentoOk
  })
}

export async function salvarTemplateProntuarioClinica({
  tenantId,
  tipoRegistro,
  nome,
  formato = null,
  escopo = 'pessoal',
  especialidade = null,
  tipoAtendimento = null,
  payload = {},
}) {
  if (!tenantId || !tipoRegistro || !clean(nome)) throw new Error('Informe o nome do modelo.')
  const userId = await currentUserId()
  const { data, error } = await supabase
    .from('clinica_prontuario_templates')
    .insert({
      tenant_id: tenantId,
      tipo_registro: tipoRegistro,
      nome: clean(nome),
      formato: clean(formato),
      escopo: escopo === 'tenant' ? 'tenant' : 'pessoal',
      especialidade: clean(especialidade),
      tipo_atendimento: clean(tipoAtendimento),
      payload: payload || {},
      created_by: userId,
    })
    .select('*')
    .single()
  if (error) throw clinicError(error)
  return data
}

export async function listarVersoesEvolucaoClinica({ tenantId, evolucaoId }) {
  if (!tenantId || !evolucaoId) return []
  const { data, error } = await supabase
    .from('clinica_prontuario_evolucao_versoes')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('evolucao_id', evolucaoId)
    .order('versao', { ascending: false })
  if (error) throw clinicError(error)
  return data || []
}

export async function atualizarEvolucaoRascunhoClinica({
  tenantId,
  evolucaoId,
  tipo = 'evolucao',
  titulo = null,
  formato = 'soap',
  conteudo = null,
  subjetivo = null,
  objetivo = null,
  avaliacao = null,
  plano = null,
}) {
  if (!tenantId || !evolucaoId) throw new Error('Registro clínico inválido.')
  const campos = [conteudo, subjetivo, objetivo, avaliacao, plano].map((value) => clean(value))
  if (!campos.some(Boolean)) throw new Error('Preencha ao menos um campo do registro clínico.')

  const textoComposto = clean(conteudo) || [
    clean(subjetivo) && `S: ${clean(subjetivo)}`,
    clean(objetivo) && `O: ${clean(objetivo)}`,
    clean(avaliacao) && `A: ${clean(avaliacao)}`,
    clean(plano) && `P: ${clean(plano)}`,
  ].filter(Boolean).join('\n\n')

  const { data, error } = await supabase
    .from('clinica_prontuario_evolucoes')
    .update({
      tipo,
      titulo: clean(titulo),
      conteudo: textoComposto,
      subjetivo: formato === 'soap' ? clean(subjetivo) : null,
      objetivo: formato === 'soap' ? clean(objetivo) : null,
      avaliacao: formato === 'soap' ? clean(avaliacao) : null,
      plano: formato === 'soap' ? clean(plano) : null,
      conteudo_estruturado: {
        formato: formato === 'soap' ? 'SOAP' : 'texto_livre',
        versao: 1,
      },
      updated_at: new Date().toISOString(),
    })
    .eq('tenant_id', tenantId)
    .eq('id', evolucaoId)
    .is('assinado_em', null)
    .select('*')
    .maybeSingle()

  if (error) throw clinicError(error)
  if (!data) throw new Error('O registro já foi assinado ou não está mais disponível para edição.')
  return data
}

export async function carregarProntuarioAmbulatorial({ tenantId, atendimentoId, pacienteId }) {
  if (!tenantId || !atendimentoId) {
    return {
      evolucoes: [],
      sinaisVitais: [],
      prescricoes: [],
      exames: [],
      anexos: [],
      alertas: [],
      diagnosticos: [],
      encerramento: null,
    }
  }

  const [
    evolucoes,
    sinaisVitais,
    prescricoes,
    exames,
    anexos,
    alertas,
    diagnosticos,
    encerramento,
  ] = await Promise.all([
    supabase
      .from('clinica_prontuario_evolucoes')
      .select('*,clinica_profissionais(nome,conselho,numero_conselho,uf_conselho,cbo)')
      .eq('tenant_id', tenantId)
      .eq('atendimento_id', atendimentoId)
      .order('created_at', { ascending: false }),
    supabase
      .from('clinica_sinais_vitais')
      .select('*,clinica_profissionais(nome,cbo)')
      .eq('tenant_id', tenantId)
      .eq('atendimento_id', atendimentoId)
      .order('aferido_em', { ascending: false }),
    supabase
      .from('clinica_prescricoes')
      .select('*,clinica_profissionais(nome,cbo,conselho,numero_conselho,uf_conselho,especialidade),clinica_prescricao_itens(*)')
      .eq('tenant_id', tenantId)
      .eq('atendimento_id', atendimentoId)
      .order('prescrita_em', { ascending: false }),
    supabase
      .from('clinica_exames')
      .select('*,clinica_profissionais:clinica_profissionais!clinica_exames_profissional_id_fkey(nome,cbo),laudador:clinica_profissionais!clinica_exames_laudado_por_profissional_id_fkey(nome,cbo,conselho,numero_conselho,uf_conselho)')
      .eq('tenant_id', tenantId)
      .eq('atendimento_id', atendimentoId)
      .order('solicitado_em', { ascending: false }),
    supabase
      .from('clinica_anexos')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('atendimento_id', atendimentoId)
      .order('created_at', { ascending: false }),
    pacienteId
      ? supabase
        .from('clinica_paciente_alertas')
        .select('*,clinica_profissionais(nome,cbo)')
        .eq('tenant_id', tenantId)
        .eq('paciente_id', pacienteId)
        .eq('ativo', true)
        .order('created_at', { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    supabase
      .from('clinica_diagnosticos')
      .select('*,clinica_profissionais(nome,cbo)')
      .eq('tenant_id', tenantId)
      .eq('atendimento_id', atendimentoId)
      .order('observado_em', { ascending: false }),
    supabase
      .from('clinica_atendimento_encerramentos')
      .select('*,clinica_profissionais(nome,cbo)')
      .eq('tenant_id', tenantId)
      .eq('atendimento_id', atendimentoId)
      .maybeSingle(),
  ])

  const results = [
    evolucoes,
    sinaisVitais,
    prescricoes,
    exames,
    anexos,
    alertas,
    diagnosticos,
    encerramento,
  ]
  const firstError = results.find((result) => result?.error)?.error
  if (firstError) throw clinicError(firstError)

  return {
    evolucoes: evolucoes.data || [],
    sinaisVitais: sinaisVitais.data || [],
    prescricoes: prescricoes.data || [],
    exames: exames.data || [],
    anexos: anexos.data || [],
    alertas: alertas.data || [],
    diagnosticos: diagnosticos.data || [],
    encerramento: encerramento.data || null,
  }
}

export async function carregarProntuarioLongitudinalClinica({ tenantId, pacienteId }) {
  const vazio = {
    paciente: null,
    atendimentos: [],
    timeline: [],
    alertas: [],
    alertasAtivos: [],
  }
  if (!tenantId || !pacienteId) return vazio

  const [pacienteResult, atendimentosResult, alertasResult] = await Promise.all([
    supabase
      .from('clinica_pacientes')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('id', pacienteId)
      .maybeSingle(),
    supabase
      .from('clinica_atendimentos')
      .select('*,clinica_profissionais(nome,cbo,conselho,numero_conselho,uf_conselho,especialidade),convenios(nome)')
      .eq('tenant_id', tenantId)
      .eq('paciente_id', pacienteId)
      .order('data_entrada', { ascending: false }),
    supabase
      .from('clinica_paciente_alertas')
      .select('*,clinica_profissionais(nome,cbo)')
      .eq('tenant_id', tenantId)
      .eq('paciente_id', pacienteId)
      .order('inicio_em', { ascending: false }),
  ])

  const initialError = [pacienteResult, atendimentosResult, alertasResult]
    .find((result) => result?.error)?.error
  if (initialError) throw clinicError(initialError)

  const atendimentos = atendimentosResult.data || []
  const ids = atendimentos.map((item) => item.id)
  const alertas = alertasResult.data || []

  const labelLongitudinal = (tipo) => ({
    alergia: 'Alergia',
    comorbidade: 'Comorbidade',
    medicacao_continua: 'Medicação contínua',
    antecedente: 'Antecedente',
    informacao_permanente: 'Informação permanente',
    gestacao: 'Gestação',
    assistencial: 'Alerta assistencial',
    operacional: 'Alerta operacional',
  }[tipo] || 'Informação longitudinal')

  const eventosLongitudinais = alertas.map((item) => ({
    id: `alerta-${item.id}`,
    atendimentoId: item.atendimento_id || null,
    date: item.inicio_em || item.created_at,
    kind: item.ativo ? 'Informação longitudinal' : 'Informação longitudinal encerrada',
    title: labelLongitudinal(item.tipo),
    detail: item.descricao,
    tone: item.ativo ? (['alta', 'critica'].includes(item.severidade) ? 'rose' : 'amber') : 'slate',
    longitudinal: true,
  }))

  if (!ids.length) {
    return {
      ...vazio,
      paciente: pacienteResult.data || null,
      alertas,
      alertasAtivos: alertas.filter((item) => item.ativo),
      timeline: eventosLongitudinais.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0)),
    }
  }

  const byAtendimento = new Map(atendimentos.map((item) => [item.id, item]))
  const episodioMeta = (atendimentoId) => {
    const episodio = byAtendimento.get(atendimentoId)
    return {
      episodioCodigo: episodio?.codigo_atendimento || episodio?.numero_atendimento?.toString() || null,
      episodioData: episodio?.data_entrada || episodio?.created_at || null,
      profissionalNome: episodio?.clinica_profissionais?.nome || null,
      convenioNome: episodio?.convenios?.nome || null,
    }
  }
  const inAtendimentos = (table, select = '*') => supabase
    .from(table)
    .select(select)
    .eq('tenant_id', tenantId)
    .in('atendimento_id', ids)

  const [
    evolucoes, sinaisVitais, prescricoes, exames, anexos, diagnosticos,
    triagens, anamneses, avaliacoes, documentos, procedimentos, adendos,
    encerramentos, guias, autorizacoes,
  ] = await Promise.all([
    inAtendimentos('clinica_prontuario_evolucoes').order('created_at', { ascending: false }),
    inAtendimentos('clinica_sinais_vitais').order('aferido_em', { ascending: false }),
    inAtendimentos('clinica_prescricoes', '*,clinica_prescricao_itens(*)').order('prescrita_em', { ascending: false }),
    inAtendimentos('clinica_exames').order('solicitado_em', { ascending: false }),
    inAtendimentos('clinica_anexos').order('created_at', { ascending: false }),
    inAtendimentos('clinica_diagnosticos').order('observado_em', { ascending: false }),
    inAtendimentos('clinica_triagens').order('concluida_em', { ascending: false }),
    inAtendimentos('clinica_anamneses').order('created_at', { ascending: false }),
    inAtendimentos('clinica_avaliacoes_interprofissionais').order('solicitada_em', { ascending: false }),
    inAtendimentos('clinica_documentos_clinicos').order('emitido_em', { ascending: false }),
    inAtendimentos('clinica_procedimentos_executados').order('executado_em', { ascending: false }),
    inAtendimentos('clinica_prontuario_adendos', '*,clinica_profissionais(nome,cbo,especialidade,conselho,numero_conselho,uf_conselho)').order('created_at', { ascending: false }),
    inAtendimentos('clinica_atendimento_encerramentos').order('encerrado_em', { ascending: false }),
    inAtendimentos('clinica_guias_tiss').order('created_at', { ascending: false }),
    inAtendimentos('clinica_autorizacoes_tiss').order('created_at', { ascending: false }),
  ])

  const results = [
    evolucoes, sinaisVitais, prescricoes, exames, anexos, diagnosticos,
    triagens, anamneses, avaliacoes, documentos, procedimentos, adendos,
    encerramentos, guias, autorizacoes,
  ]
  const firstError = results.find((result) => result?.error)?.error
  if (firstError) throw clinicError(firstError)

  const withEpisode = (item, extra = {}) => ({
    ...extra,
    atendimentoId: item.atendimento_id || null,
    ...episodioMeta(item.atendimento_id),
  })

  const timeline = [
    ...atendimentos.map((item) => ({
      id: `episodio-${item.id}`,
      atendimentoId: item.id,
      date: item.data_entrada || item.created_at,
      kind: 'Atendimento',
      title: `Episódio ${item.codigo_atendimento || item.numero_atendimento || ''}`.trim(),
      detail: [item.clinica_profissionais?.nome, item.convenios?.nome, item.status].filter(Boolean).join(' · '),
      tone: ['encerrado', 'pronto_faturar'].includes(item.status) ? 'emerald' : 'sky',
      ...episodioMeta(item.id),
    })),
    ...eventosLongitudinais.map((item) => ({
      ...item,
      ...(item.atendimentoId ? episodioMeta(item.atendimentoId) : {}),
    })),
    ...(evolucoes.data || []).map((item) => withEpisode(item, {
      id: `evolucao-${item.id}`,
      date: item.created_at,
      kind: item.natureza === 'adendo' || item.tipo === 'adendo' ? 'Adendo' : 'Registro clínico',
      title: item.titulo || item.tipo || 'Evolução',
      detail: item.conteudo,
      tone: item.assinado_em ? 'emerald' : 'amber',
      signed: Boolean(item.assinado_em),
      registroOrigemId: item.registro_origem_id || null,
    })),
    ...(adendos.data || []).map((item) => withEpisode(item, {
      id: `adendo-prontuario-${item.id}`,
      date: item.assinado_em || item.created_at,
      kind: 'Adendo',
      title: item.titulo || (item.tipo_registro === 'triagem' ? 'Adendo da triagem' : item.tipo_registro === 'encerramento' ? 'Adendo do encerramento' : 'Adendo da avaliação interprofissional'),
      detail: item.conteudo,
      tone: item.assinado_em ? 'emerald' : 'amber',
      signed: Boolean(item.assinado_em),
      registroOrigemId: item.registro_origem_id || null,
      tipoRegistroOrigem: item.tipo_registro || null,
      profissionalNome: item.clinica_profissionais?.nome || episodioMeta(item.atendimento_id).profissionalNome,
    })),
    ...(sinaisVitais.data || []).map((item) => withEpisode(item, {
      id: `vital-${item.id}`,
      date: item.aferido_em || item.created_at,
      kind: 'Sinais vitais',
      title: 'Aferição clínica',
      detail: [
        item.pressao_sistolica && item.pressao_diastolica ? `PA ${item.pressao_sistolica}/${item.pressao_diastolica}` : null,
        item.frequencia_cardiaca ? `FC ${item.frequencia_cardiaca}` : null,
        item.spo2 ? `SpO₂ ${item.spo2}%` : null,
        item.temperatura ? `${item.temperatura} °C` : null,
      ].filter(Boolean).join(' · '),
      tone: 'violet',
    })),
    ...(prescricoes.data || []).map((item) => withEpisode(item, {
      id: `prescricao-${item.id}`,
      date: item.prescrita_em || item.created_at,
      kind: 'Prescrição',
      title: item.titulo || item.tipo || 'Prescrição clínica',
      detail: item.clinica_prescricao_itens?.[0]?.descricao || item.observacoes || null,
      tone: item.assinado_em ? 'emerald' : 'sky',
      signed: Boolean(item.assinado_em),
    })),
    ...(exames.data || []).map((item) => withEpisode(item, {
      id: `exame-${item.id}`,
      date: item.solicitado_em || item.created_at,
      kind: item.laudado_em ? 'Laudo / exame' : 'Exame',
      title: item.descricao || 'Exame',
      detail: [item.codigo_tuss ? `TUSS ${item.codigo_tuss}` : null, item.status].filter(Boolean).join(' · '),
      tone: item.laudado_em ? 'emerald' : 'amber',
    })),
    ...(diagnosticos.data || []).map((item) => withEpisode(item, {
      id: `diagnostico-${item.id}`,
      date: item.observado_em || item.created_at,
      kind: 'Diagnóstico',
      title: item.descricao,
      detail: [item.codigo ? `${item.sistema_codigo} ${item.codigo}` : item.sistema_codigo, item.status].filter(Boolean).join(' · '),
      tone: item.status === 'confirmado' ? 'emerald' : item.status === 'descartado' ? 'slate' : 'amber',
    })),
    ...(triagens.data || []).map((item) => withEpisode(item, {
      id: `triagem-${item.id}`,
      date: item.concluida_em || item.created_at,
      kind: 'Triagem',
      title: item.queixa_principal || 'Triagem ambulatorial',
      detail: item.observacoes || item.prioridade_assistencial,
      tone: item.prioridade_assistencial === 'prioritaria' ? 'rose' : 'sky',
    })),
    ...(anamneses.data || []).map((item) => withEpisode(item, {
      id: `anamnese-${item.id}`,
      date: item.created_at,
      kind: 'Anamnese',
      title: item.queixa_principal || 'Anamnese',
      detail: item.historia_doenca_atual || item.hipotese_diagnostica || null,
      tone: item.assinado_em ? 'emerald' : 'amber',
      signed: Boolean(item.assinado_em),
    })),
    ...(avaliacoes.data || []).map((item) => withEpisode(item, {
      id: `avaliacao-${item.id}`,
      date: item.respondida_em || item.solicitada_em || item.created_at,
      kind: 'Avaliação interprofissional',
      title: item.especialidade || 'Avaliação interprofissional',
      detail: item.parecer || item.motivo,
      tone: item.status === 'concluida' ? 'emerald' : 'violet',
    })),
    ...(documentos.data || []).map((item) => withEpisode(item, {
      id: `documento-${item.id}`,
      date: item.emitido_em || item.created_at,
      kind: 'Documento clínico',
      title: item.titulo || item.tipo_documento || 'Documento',
      detail: item.conteudo,
      tone: item.assinado_em ? 'emerald' : 'slate',
      signed: Boolean(item.assinado_em),
    })),
    ...(procedimentos.data || []).map((item) => withEpisode(item, {
      id: `procedimento-${item.id}`,
      date: item.executado_em || item.created_at,
      kind: 'Procedimento',
      title: item.descricao || item.codigo_tuss || 'Procedimento executado',
      detail: item.codigo_tuss ? `TUSS ${item.codigo_tuss}` : null,
      tone: item.cancelado_em ? 'slate' : 'violet',
    })),
    ...(guias.data || []).map((item) => withEpisode(item, {
      id: `guia-${item.id}`,
      date: item.updated_at || item.created_at,
      kind: 'Guia TISS',
      title: item.numero_guia_prestador ? `Guia ${item.numero_guia_prestador}` : item.tipo_guia || 'Guia TISS',
      detail: [item.tipo_guia, item.status, item.versao_tiss].filter(Boolean).join(' · '),
      tone: ['enviada', 'aceita', 'processada'].includes(item.status) ? 'emerald' : 'sky',
    })),
    ...(autorizacoes.data || []).map((item) => withEpisode(item, {
      id: `autorizacao-${item.id}`,
      date: item.updated_at || item.created_at,
      kind: 'Autorização',
      title: item.senha_autorizacao ? `Senha ${item.senha_autorizacao}` : 'Autorização TISS',
      detail: [item.status, item.protocolo].filter(Boolean).join(' · '),
      tone: ['autorizada', 'aprovada'].includes(item.status) ? 'emerald' : 'amber',
    })),
    ...(anexos.data || []).map((item) => withEpisode(item, {
      id: `anexo-${item.id}`,
      date: item.created_at,
      kind: 'Anexo',
      title: item.nome_arquivo || 'Documento anexado',
      detail: item.descricao || item.categoria || null,
      tone: 'slate',
    })),
    ...(encerramentos.data || []).map((item) => withEpisode(item, {
      id: `encerramento-${item.id}`,
      date: item.encerrado_em || item.created_at,
      kind: 'Encerramento',
      title: 'Atendimento encerrado',
      detail: [item.desfecho, item.orientacoes].filter(Boolean).join(' · '),
      tone: 'emerald',
    })),
  ].filter((item) => item.date)
    .sort((a, b) => new Date(b.date) - new Date(a.date))

  return {
    paciente: pacienteResult.data || null,
    atendimentos,
    timeline,
    alertas,
    alertasAtivos: alertas.filter((item) => item.ativo),
  }
}

export async function registrarEvolucaoEstruturadaClinica({
  tenantId,
  atendimentoId,
  profissionalId = null,
  tipo = 'evolucao',
  titulo = null,
  conteudo = null,
  subjetivo = null,
  objetivo = null,
  avaliacao = null,
  plano = null,
}) {
  const campos = [conteudo, subjetivo, objetivo, avaliacao, plano].map((value) => clean(value))
  if (!campos.some(Boolean)) throw new Error('Preencha ao menos um campo do registro clínico.')

  const textoComposto = clean(conteudo) || [
    clean(subjetivo) && `S: ${clean(subjetivo)}`,
    clean(objetivo) && `O: ${clean(objetivo)}`,
    clean(avaliacao) && `A: ${clean(avaliacao)}`,
    clean(plano) && `P: ${clean(plano)}`,
  ].filter(Boolean).join('\n\n')

  const { data, error } = await supabase
    .from('clinica_prontuario_evolucoes')
    .insert({
      tenant_id: tenantId,
      atendimento_id: atendimentoId,
      profissional_id: profissionalId || null,
      tipo,
      titulo: clean(titulo),
      conteudo: textoComposto,
      subjetivo: clean(subjetivo),
      objetivo: clean(objetivo),
      avaliacao: clean(avaliacao),
      plano: clean(plano),
      conteudo_estruturado: {
        formato: campos.slice(1).some(Boolean) ? 'SOAP' : 'texto_livre',
        versao: 1,
      },
    })
    .select('*')
    .single()

  if (error) throw clinicError(error)
  return data
}

export async function criarAdendoEvolucaoClinica({
  tenantId,
  registroOrigemId,
  atendimentoId,
  profissionalId = null,
  titulo = null,
  conteudo,
}) {
  if (!tenantId || !registroOrigemId || !atendimentoId) {
    throw new Error('Contexto do adendo inválido.')
  }
  if (!clean(conteudo)) throw new Error('Descreva a correção ou complementação do adendo.')

  const { data, error } = await supabase.rpc('clinica_criar_adendo_evolucao', {
    p_tenant_id: tenantId,
    p_registro_origem_id: registroOrigemId,
    p_atendimento_id: atendimentoId,
    p_profissional_id: profissionalId || null,
    p_titulo: clean(titulo),
    p_conteudo: clean(conteudo),
  })
  if (error) throw clinicError(error)
  return data
}

export async function assinarEvolucaoClinica({ tenantId, evolucaoId }) {
  const { data, error } = await supabase.rpc('clinica_assinar_evolucao', {
    p_tenant_id: tenantId,
    p_evolucao_id: evolucaoId,
  })
  if (error) throw clinicError(error)
  return data
}

export async function criarAlertaPacienteClinica({
  tenantId,
  pacienteId,
  atendimentoId = null,
  profissionalId = null,
  tipo = 'assistencial',
  severidade = 'media',
  descricao,
}) {
  if (!clean(descricao)) throw new Error('Informe a descrição do alerta.')

  const { data, error } = await supabase
    .from('clinica_paciente_alertas')
    .insert({
      tenant_id: tenantId,
      paciente_id: pacienteId,
      atendimento_id: atendimentoId || null,
      profissional_id: profissionalId || null,
      tipo,
      severidade,
      descricao: clean(descricao),
    })
    .select('*')
    .single()

  if (error) throw clinicError(error)
  return data
}

export async function desativarAlertaPacienteClinica({ tenantId, alertaId }) {
  const { error } = await supabase
    .from('clinica_paciente_alertas')
    .update({
      ativo: false,
      fim_em: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('tenant_id', tenantId)
    .eq('id', alertaId)

  if (error) throw clinicError(error)
}

export async function criarDiagnosticoClinica({
  tenantId,
  pacienteId,
  atendimentoId,
  profissionalId = null,
  sistemaCodigo = 'CID10',
  codigo = null,
  descricao,
  tipo = 'secundario',
  status = 'suspeito',
}) {
  if (!clean(descricao)) throw new Error('Informe a descrição do diagnóstico ou hipótese.')

  const { data, error } = await supabase
    .from('clinica_diagnosticos')
    .insert({
      tenant_id: tenantId,
      paciente_id: pacienteId,
      atendimento_id: atendimentoId,
      profissional_id: profissionalId || null,
      sistema_codigo: clean(sistemaCodigo) || 'CID10',
      codigo: clean(codigo),
      descricao: clean(descricao),
      tipo,
      status,
    })
    .select('*')
    .single()

  if (error) throw clinicError(error)
  return data
}


export async function obterProntidaoEncerramentoClinica({ tenantId, atendimentoId }) {
  const vazio = {
    temRegistroAssinado: false,
    evolucaoAssinada: false,
    anamneseAssinada: false,
    prescricoesRascunho: 0,
    documentosRascunho: 0,
    bloqueios: ['registro_assinado'],
    podeEncerrar: false,
  }
  if (!tenantId || !atendimentoId) return vazio

  const [evolucao, anamnese, prescricoes, documentos] = await Promise.all([
    supabase
      .from('clinica_prontuario_evolucoes')
      .select('id')
      .eq('tenant_id', tenantId)
      .eq('atendimento_id', atendimentoId)
      .not('assinado_em', 'is', null)
      .limit(1),
    supabase
      .from('clinica_anamneses')
      .select('id')
      .eq('tenant_id', tenantId)
      .eq('atendimento_id', atendimentoId)
      .not('assinado_em', 'is', null)
      .limit(1),
    supabase
      .from('clinica_prescricoes')
      .select('id')
      .eq('tenant_id', tenantId)
      .eq('atendimento_id', atendimentoId)
      .eq('status', 'rascunho'),
    supabase
      .from('clinica_documentos_clinicos')
      .select('id')
      .eq('tenant_id', tenantId)
      .eq('atendimento_id', atendimentoId)
      .eq('status', 'rascunho'),
  ])

  const firstError = [evolucao, anamnese, prescricoes, documentos].find((result) => result?.error)?.error
  if (firstError) throw clinicError(firstError)

  const evolucaoAssinada = Boolean(evolucao.data?.length)
  const anamneseAssinada = Boolean(anamnese.data?.length)
  const prescricoesRascunho = prescricoes.data?.length || 0
  const documentosRascunho = documentos.data?.length || 0
  const temRegistroAssinado = evolucaoAssinada || anamneseAssinada
  const bloqueios = [
    !temRegistroAssinado ? 'registro_assinado' : null,
    prescricoesRascunho > 0 ? 'prescricoes_rascunho' : null,
    documentosRascunho > 0 ? 'documentos_rascunho' : null,
  ].filter(Boolean)

  return {
    temRegistroAssinado,
    evolucaoAssinada,
    anamneseAssinada,
    prescricoesRascunho,
    documentosRascunho,
    bloqueios,
    podeEncerrar: bloqueios.length === 0,
  }
}

export async function encerrarAtendimentoAmbulatorialClinica({
  tenantId,
  atendimentoId,
  desfecho,
  orientacoes,
  retornoEm = null,
  destinoEncaminhamento = null,
}) {
  const { data, error } = await supabase.rpc('clinica_encerrar_atendimento_ambulatorial', {
    p_tenant_id: tenantId,
    p_atendimento_id: atendimentoId,
    p_desfecho: desfecho,
    p_orientacoes: clean(orientacoes),
    p_retorno_em: retornoEm || null,
    p_destino_encaminhamento: clean(destinoEncaminhamento),
  })
  if (error) throw clinicError(error)
  return data
}
