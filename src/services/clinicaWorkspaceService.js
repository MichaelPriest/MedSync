import { supabase } from '../lib/supabase/client'

const clean = (value) => {
  const text = String(value ?? '').trim()
  return text || null
}

const workspaceError = (error) => {
  if (!error) return error
  const code = String(error.code || '')
  const message = String(error.message || '').toLowerCase()
  if (
    ['42P01', '42703', 'PGRST202', 'PGRST204', 'PGRST205'].includes(code)
    || message.includes('schema cache')
    || (message.includes('does not exist') && message.includes('clinica_'))
  ) {
    return new Error('O workspace clínico complementar ainda não está disponível nesta conexão. Verifique se as migrations da Clínica foram aplicadas e atualize a página.')
  }
  return error
}

export async function carregarHistoricoLongitudinalClinica({ tenantId, pacienteId }) {
  if (!tenantId || !pacienteId) return []

  const { data: atendimentos, error: atendimentoError } = await supabase
    .from('clinica_atendimentos')
    .select('id,codigo_atendimento,data_entrada,data_saida,status,tipo_guia_tiss')
    .eq('tenant_id', tenantId)
    .eq('paciente_id', pacienteId)
    .order('data_entrada', { ascending: false })
    .limit(25)

  if (atendimentoError) throw workspaceError(atendimentoError)
  const ids = (atendimentos || []).map((item) => item.id)
  if (!ids.length) return []

  const [evolucoes, anamneses, exames, prescricoes, documentos, diagnosticos, procedimentos, adendos] = await Promise.all([
    supabase
      .from('clinica_prontuario_evolucoes')
      .select('id,atendimento_id,tipo,titulo,conteudo,created_at')
      .eq('tenant_id', tenantId)
      .in('atendimento_id', ids)
      .order('created_at', { ascending: false })
      .limit(120),
    supabase
      .from('clinica_anamneses')
      .select('id,atendimento_id,queixa_principal,hipotese_diagnostica,conduta_inicial,created_at')
      .eq('tenant_id', tenantId)
      .in('atendimento_id', ids)
      .order('created_at', { ascending: false })
      .limit(80),
    supabase
      .from('clinica_exames')
      .select('id,atendimento_id,codigo_tuss,descricao,status,resultado_resumo,solicitado_em,laudado_em')
      .eq('tenant_id', tenantId)
      .in('atendimento_id', ids)
      .order('solicitado_em', { ascending: false })
      .limit(120),
    supabase
      .from('clinica_prescricoes')
      .select('id,atendimento_id,tipo,titulo,observacoes,status,prescrita_em')
      .eq('tenant_id', tenantId)
      .in('atendimento_id', ids)
      .order('prescrita_em', { ascending: false })
      .limit(120),
    supabase
      .from('clinica_documentos_clinicos')
      .select('id,atendimento_id,tipo_documento,titulo,conteudo,status,emitido_em')
      .eq('tenant_id', tenantId)
      .in('atendimento_id', ids)
      .order('emitido_em', { ascending: false })
      .limit(120),
    supabase
      .from('clinica_diagnosticos')
      .select('id,atendimento_id,sistema_codigo,codigo,descricao,status,observado_em')
      .eq('tenant_id', tenantId)
      .in('atendimento_id', ids)
      .order('observado_em', { ascending: false })
      .limit(120),
    supabase
      .from('clinica_procedimentos_executados')
      .select('id,atendimento_id,codigo_tuss,descricao,quantidade,status,executado_em,materializado_em,materializacao_erro')
      .eq('tenant_id', tenantId)
      .in('atendimento_id', ids)
      .order('executado_em', { ascending: false })
      .limit(120),
    supabase
      .from('clinica_prontuario_adendos')
      .select('id,atendimento_id,tipo_registro,registro_origem_id,titulo,conteudo,assinado_em,created_at')
      .eq('tenant_id', tenantId)
      .in('atendimento_id', ids)
      .order('created_at', { ascending: false })
      .limit(120),
  ])

  const firstError = [evolucoes, anamneses, exames, prescricoes, documentos, diagnosticos, procedimentos, adendos]
    .find((result) => result?.error)?.error
  if (firstError) throw workspaceError(firstError)

  const atendimentoMap = new Map((atendimentos || []).map((item) => [item.id, item]))
  const wrap = (item, tipo, titulo, detalhe, data) => ({
    id: `${tipo}-${item.id}`,
    tipo,
    titulo,
    detalhe,
    data,
    atendimento: atendimentoMap.get(item.atendimento_id) || null,
  })

  return [
    ...(evolucoes.data || []).map((item) => wrap(
      item,
      'evolucao',
      item.titulo || item.tipo || 'Evolução',
      item.conteudo,
      item.created_at,
    )),
    ...(anamneses.data || []).map((item) => wrap(
      item,
      'anamnese',
      'Anamnese',
      item.queixa_principal || item.hipotese_diagnostica || item.conduta_inicial,
      item.created_at,
    )),
    ...(exames.data || []).map((item) => wrap(
      item,
      'exame',
      item.descricao || 'Exame',
      [item.codigo_tuss && `TUSS ${item.codigo_tuss}`, item.status, item.resultado_resumo].filter(Boolean).join(' · '),
      item.laudado_em || item.solicitado_em,
    )),
    ...(prescricoes.data || []).map((item) => wrap(
      item,
      'prescricao',
      item.titulo || item.tipo || 'Prescrição',
      item.observacoes || item.status,
      item.prescrita_em,
    )),
    ...(documentos.data || []).map((item) => wrap(
      item,
      'documento',
      item.titulo || item.tipo_documento || 'Documento clínico',
      item.conteudo,
      item.emitido_em,
    )),
    ...(diagnosticos.data || []).map((item) => wrap(
      item,
      'diagnostico',
      item.descricao || 'Diagnóstico',
      [item.codigo && `${item.sistema_codigo} ${item.codigo}`, item.status].filter(Boolean).join(' · '),
      item.observado_em,
    )),
    ...(procedimentos.data || []).map((item) => wrap(
      item,
      'procedimento',
      item.descricao || 'Procedimento executado',
      [
        item.codigo_tuss && `TUSS ${item.codigo_tuss}`,
        item.quantidade && `Qtd. ${item.quantidade}`,
        item.status,
        item.materializado_em ? 'materializado na guia' : item.materializacao_erro ? 'pendência de faturamento' : 'aguardando guia',
      ].filter(Boolean).join(' · '),
      item.executado_em,
    )),
    ...(adendos.data || []).map((item) => wrap(
      item,
      'adendo',
      item.titulo || (item.tipo_registro === 'triagem' ? 'Adendo da triagem' : item.tipo_registro === 'encerramento' ? 'Adendo do encerramento' : 'Adendo da avaliação'),
      item.conteudo,
      item.assinado_em || item.created_at,
    )),
  ].sort((a, b) => new Date(b.data || 0) - new Date(a.data || 0))
}

export async function carregarComplementoProntuarioClinica({ tenantId, atendimentoId, pacienteId }) {
  if (!tenantId || !atendimentoId) {
    return {
      triagens: [],
      anamneses: [],
      avaliacoes: [],
      documentos: [],
      procedimentosExecutados: [],
      adendos: [],
      profissionais: [],
      historico: [],
      prontidao: null,
    }
  }

  const [triagens, anamneses, avaliacoes, documentos, procedimentosExecutados, adendos, profissionais, prontidao, historico] = await Promise.all([
    supabase
      .from('clinica_triagens')
      .select('*,clinica_profissionais(nome,cbo,especialidade)')
      .eq('tenant_id', tenantId)
      .eq('atendimento_id', atendimentoId)
      .order('concluida_em', { ascending: false }),
    supabase
      .from('clinica_anamneses')
      .select('*,clinica_profissionais(nome,cbo,especialidade,conselho,numero_conselho,uf_conselho)')
      .eq('tenant_id', tenantId)
      .eq('atendimento_id', atendimentoId)
      .order('created_at', { ascending: false }),
    supabase
      .from('clinica_avaliacoes_interprofissionais')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('atendimento_id', atendimentoId)
      .order('solicitada_em', { ascending: false }),
    supabase
      .from('clinica_documentos_clinicos')
      .select('*,clinica_profissionais(nome,cbo,conselho,numero_conselho,uf_conselho)')
      .eq('tenant_id', tenantId)
      .eq('atendimento_id', atendimentoId)
      .order('emitido_em', { ascending: false }),
    supabase
      .from('clinica_procedimentos_executados')
      .select('*,clinica_profissionais(nome,cbo,especialidade)')
      .eq('tenant_id', tenantId)
      .eq('atendimento_id', atendimentoId)
      .order('executado_em', { ascending: false }),
    supabase
      .from('clinica_prontuario_adendos')
      .select('*,clinica_profissionais(nome,cbo,especialidade,conselho,numero_conselho,uf_conselho)')
      .eq('tenant_id', tenantId)
      .eq('atendimento_id', atendimentoId)
      .order('created_at', { ascending: false }),
    supabase
      .from('clinica_profissionais')
      .select('id,nome,cbo,especialidade,conselho,numero_conselho,uf_conselho,habilitado_tiss')
      .eq('tenant_id', tenantId)
      .eq('ativo', true)
      .order('nome'),
    supabase.rpc('clinica_prontidao_antiglosa_ambulatorial', {
      p_tenant_id: tenantId,
      p_atendimento_id: atendimentoId,
    }),
    carregarHistoricoLongitudinalClinica({ tenantId, pacienteId }),
  ])

  const firstError = [triagens, anamneses, avaliacoes, documentos, procedimentosExecutados, adendos, profissionais, prontidao]
    .find((result) => result?.error)?.error
  if (firstError) throw workspaceError(firstError)

  return {
    triagens: triagens.data || [],
    anamneses: anamneses.data || [],
    avaliacoes: avaliacoes.data || [],
    documentos: documentos.data || [],
    procedimentosExecutados: procedimentosExecutados.data || [],
    adendos: adendos.data || [],
    profissionais: profissionais.data || [],
    historico: historico || [],
    prontidao: prontidao.data || null,
  }
}

export async function registrarProcedimentoExecutadoClinica({
  tenantId,
  atendimentoId,
  codigoTuss,
  descricao,
  executadoEm,
  fimEm = null,
  quantidade = 1,
  profissionalId = null,
  viaAcesso = null,
  tecnicaUtilizada = null,
  reducaoAcrescimo = 1,
  grauParticipacao = null,
}) {
  if (!tenantId || !atendimentoId) throw new Error('Atendimento inválido.')
  if (!clean(codigoTuss) || !clean(descricao)) throw new Error('Selecione um procedimento TUSS 22.')
  const qtd = Number(quantidade || 0)
  const fator = Number(reducaoAcrescimo || 1)
  if (!Number.isFinite(qtd) || qtd <= 0) throw new Error('Informe uma quantidade maior que zero.')
  if (!Number.isFinite(fator) || fator <= 0) throw new Error('Informe um fator de redução/acréscimo maior que zero.')

  const inicio = executadoEm ? new Date(executadoEm) : new Date()
  if (Number.isNaN(inicio.getTime())) throw new Error('Data/hora de execução inválida.')

  let fim = null
  if (fimEm) {
    fim = new Date(fimEm)
    if (Number.isNaN(fim.getTime()) || fim <= inicio) {
      throw new Error('O horário final deve ser posterior ao início do procedimento.')
    }
  }

  const { data, error } = await supabase.rpc('clinica_registrar_procedimento_executado', {
    p_tenant_id: tenantId,
    p_atendimento_id: atendimentoId,
    p_codigo_tuss: clean(codigoTuss),
    p_descricao: clean(descricao),
    p_executado_em: inicio.toISOString(),
    p_fim_em: fim ? fim.toISOString() : null,
    p_quantidade: qtd,
    p_profissional_id: profissionalId || null,
    p_via_acesso: clean(viaAcesso),
    p_tecnica_utilizada: clean(tecnicaUtilizada),
    p_reducao_acrescimo: fator,
    p_grau_participacao: clean(grauParticipacao),
  })

  if (error) throw workspaceError(error)
  return data
}

export async function cancelarProcedimentoExecutadoClinica({
  tenantId,
  procedimentoId,
  motivo = null,
}) {
  if (!tenantId || !procedimentoId) throw new Error('Procedimento executado inválido.')
  const { data, error } = await supabase.rpc('clinica_cancelar_procedimento_executado', {
    p_tenant_id: tenantId,
    p_procedimento_id: procedimentoId,
    p_motivo: clean(motivo),
  })
  if (error) {
    const message = String(error.message || '')
    if (message.includes('PROCEDIMENTO_NAO_LOCALIZADO_OU_JA_FATURADO')) {
      throw new Error('O procedimento já foi materializado na guia e não pode ser cancelado pelo prontuário.')
    }
    throw workspaceError(error)
  }
  return data
}

export async function registrarTriagemClinica({
  tenantId,
  atendimentoId,
  pacienteId,
  profissionalId = null,
  queixaPrincipal = null,
  prioridadeAssistencial = 'rotina',
  observacoes = null,
}) {
  if (!clean(queixaPrincipal) && !clean(observacoes)) {
    throw new Error('Informe a queixa principal ou uma observação de triagem.')
  }

  const { data, error } = await supabase
    .from('clinica_triagens')
    .insert({
      tenant_id: tenantId,
      atendimento_id: atendimentoId,
      paciente_id: pacienteId,
      profissional_id: profissionalId || null,
      queixa_principal: clean(queixaPrincipal),
      prioridade_assistencial: prioridadeAssistencial,
      observacoes: clean(observacoes),
      concluida_em: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .select('*')
    .single()

  if (error?.code === '23505') {
    throw new Error('A triagem deste episódio já foi concluída e não pode ser sobrescrita.')
  }
  if (error) throw workspaceError(error)
  return data
}

export async function registrarAnamneseClinica({ tenantId, atendimentoId, pacienteId, profissionalId = null, form }) {
  const payload = {
    queixa_principal: clean(form?.queixaPrincipal),
    historia_doenca_atual: clean(form?.historiaDoencaAtual),
    antecedentes_pessoais: clean(form?.antecedentesPessoais),
    antecedentes_familiares: clean(form?.antecedentesFamiliares),
    habitos_vida: clean(form?.habitosVida),
    medicacoes_uso: clean(form?.medicacoesUso),
    revisao_sistemas: clean(form?.revisaoSistemas),
    exame_fisico_geral: clean(form?.exameFisicoGeral),
    hipotese_diagnostica: clean(form?.hipoteseDiagnostica),
    conduta_inicial: clean(form?.condutaInicial),
  }
  if (!Object.values(payload).some(Boolean)) throw new Error('Preencha ao menos um campo da anamnese.')

  const { data, error } = await supabase
    .from('clinica_anamneses')
    .insert({
      tenant_id: tenantId,
      atendimento_id: atendimentoId,
      paciente_id: pacienteId,
      profissional_id: profissionalId || null,
      ...payload,
    })
    .select('*')
    .single()

  if (error) throw workspaceError(error)
  return data
}

export async function listarVersoesAnamneseClinica({ tenantId, anamneseId }) {
  if (!tenantId || !anamneseId) return []
  const { data, error } = await supabase
    .from('clinica_anamnese_versoes')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('anamnese_id', anamneseId)
    .order('versao', { ascending: false })
  if (error) throw workspaceError(error)
  return data || []
}

export async function atualizarAnamneseRascunhoClinica({
  tenantId,
  anamneseId,
  form,
}) {
  if (!tenantId || !anamneseId) throw new Error('Anamnese inválida.')

  const payload = {
    queixa_principal: clean(form?.queixaPrincipal),
    historia_doenca_atual: clean(form?.historiaDoencaAtual),
    antecedentes_pessoais: clean(form?.antecedentesPessoais),
    antecedentes_familiares: clean(form?.antecedentesFamiliares),
    habitos_vida: clean(form?.habitosVida),
    medicacoes_uso: clean(form?.medicacoesUso),
    revisao_sistemas: clean(form?.revisaoSistemas),
    exame_fisico_geral: clean(form?.exameFisicoGeral),
    hipotese_diagnostica: clean(form?.hipoteseDiagnostica),
    conduta_inicial: clean(form?.condutaInicial),
    updated_at: new Date().toISOString(),
  }

  if (!Object.values(payload).some((value) => value && value !== payload.updated_at)) {
    throw new Error('Preencha ao menos um campo da anamnese.')
  }

  const { data, error } = await supabase
    .from('clinica_anamneses')
    .update(payload)
    .eq('tenant_id', tenantId)
    .eq('id', anamneseId)
    .is('assinado_em', null)
    .select('*')
    .maybeSingle()

  if (error) throw workspaceError(error)
  if (!data) throw new Error('A anamnese já foi assinada ou não está mais disponível para edição.')
  return data
}

export async function assinarAnamneseClinica({ tenantId, anamneseId }) {
  const { data, error } = await supabase.rpc('clinica_assinar_anamnese', {
    p_tenant_id: tenantId,
    p_anamnese_id: anamneseId,
  })
  if (error) throw workspaceError(error)
  return data
}

export async function criarAvaliacaoInterprofissionalClinica({
  tenantId,
  atendimentoId,
  pacienteId,
  solicitanteProfissionalId = null,
  profissionalResponsavelId = null,
  especialidade = null,
  motivo,
  prioridade = 'rotina',
}) {
  if (!clean(motivo)) throw new Error('Informe o motivo da avaliação/interconsulta.')

  const { data, error } = await supabase
    .from('clinica_avaliacoes_interprofissionais')
    .insert({
      tenant_id: tenantId,
      atendimento_id: atendimentoId,
      paciente_id: pacienteId,
      solicitante_profissional_id: solicitanteProfissionalId || null,
      profissional_responsavel_id: profissionalResponsavelId || null,
      especialidade: clean(especialidade),
      motivo: clean(motivo),
      prioridade,
    })
    .select('*')
    .single()

  if (error) throw workspaceError(error)
  return data
}

export async function responderAvaliacaoInterprofissionalClinica({
  tenantId,
  avaliacaoId,
  profissionalResponsavelId = null,
  parecer,
}) {
  if (!clean(parecer)) throw new Error('Informe o parecer da avaliação.')

  const { data, error } = await supabase
    .from('clinica_avaliacoes_interprofissionais')
    .update({
      profissional_responsavel_id: profissionalResponsavelId || null,
      parecer: clean(parecer),
      status: 'concluida',
      respondida_em: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('tenant_id', tenantId)
    .eq('id', avaliacaoId)
    .in('status', ['solicitada', 'em_avaliacao'])
    .select('*')
    .maybeSingle()

  if (error) throw workspaceError(error)
  if (!data) throw new Error('A avaliação já foi finalizada e não pode ser sobrescrita.')
  return data
}

export async function criarAdendoRegistroClinicoClinica({
  tenantId,
  atendimentoId,
  pacienteId,
  profissionalId = null,
  tipoRegistro,
  registroOrigemId,
  titulo = null,
  conteudo,
}) {
  if (!tenantId || !atendimentoId || !pacienteId || !registroOrigemId) {
    throw new Error('Contexto do adendo clínico inválido.')
  }
  if (!['triagem', 'avaliacao_interprofissional', 'encerramento'].includes(tipoRegistro)) {
    throw new Error('Tipo de registro original inválido para adendo.')
  }
  if (!clean(conteudo)) throw new Error('Informe o conteúdo do adendo.')

  const { data, error } = await supabase
    .from('clinica_prontuario_adendos')
    .insert({
      tenant_id: tenantId,
      atendimento_id: atendimentoId,
      paciente_id: pacienteId,
      profissional_id: profissionalId || null,
      tipo_registro: tipoRegistro,
      registro_origem_id: registroOrigemId,
      titulo: clean(titulo),
      conteudo: clean(conteudo),
    })
    .select('*')
    .single()

  if (error) throw workspaceError(error)
  return data
}

export async function atualizarAdendoRegistroClinicoClinica({
  tenantId,
  adendoId,
  titulo = null,
  conteudo,
}) {
  if (!tenantId || !adendoId) throw new Error('Adendo clínico inválido.')
  if (!clean(conteudo)) throw new Error('Informe o conteúdo do adendo.')

  const { data, error } = await supabase
    .from('clinica_prontuario_adendos')
    .update({
      titulo: clean(titulo),
      conteudo: clean(conteudo),
      updated_at: new Date().toISOString(),
    })
    .eq('tenant_id', tenantId)
    .eq('id', adendoId)
    .is('assinado_em', null)
    .select('*')
    .maybeSingle()

  if (error) throw workspaceError(error)
  if (!data) throw new Error('O adendo já foi assinado ou não está mais disponível para edição.')
  return data
}

export async function assinarAdendoRegistroClinicoClinica({ tenantId, adendoId }) {
  if (!tenantId || !adendoId) throw new Error('Adendo clínico inválido.')
  const { data, error } = await supabase.rpc('clinica_assinar_adendo_prontuario', {
    p_tenant_id: tenantId,
    p_adendo_id: adendoId,
  })
  if (error) throw workspaceError(error)
  return data
}

export async function criarDocumentoClinicoClinica({
  tenantId,
  atendimentoId,
  pacienteId,
  profissionalId = null,
  prescricaoId = null,
  tipoDocumento = 'orientacao',
  titulo = null,
  conteudo,
}) {
  if (!clean(conteudo)) throw new Error('Informe o conteúdo do documento clínico.')

  const { data, error } = await supabase
    .from('clinica_documentos_clinicos')
    .insert({
      tenant_id: tenantId,
      atendimento_id: atendimentoId,
      paciente_id: pacienteId,
      profissional_id: profissionalId || null,
      prescricao_id: prescricaoId || null,
      tipo_documento: tipoDocumento,
      titulo: clean(titulo),
      conteudo: clean(conteudo),
      status: 'rascunho',
    })
    .select('*')
    .single()

  if (error) throw workspaceError(error)
  return data
}

export async function assinarDocumentoClinicoClinica({ tenantId, documentoId }) {
  const { data, error } = await supabase.rpc('clinica_assinar_documento_clinico', {
    p_tenant_id: tenantId,
    p_documento_id: documentoId,
  })
  if (error) throw workspaceError(error)
  return data
}

export async function registrarLaudoExameClinica({
  tenantId,
  exameId,
  profissionalId = null,
  resultadoResumo = null,
  laudoTexto,
  assinar = false,
}) {
  if (!clean(laudoTexto)) throw new Error('Informe o texto do laudo.')

  const { data, error } = await supabase.rpc('clinica_registrar_laudo_exame', {
    p_tenant_id: tenantId,
    p_exame_id: exameId,
    p_profissional_id: profissionalId || null,
    p_resultado_resumo: clean(resultadoResumo),
    p_laudo_texto: clean(laudoTexto),
    p_assinar: assinar === true,
  })

  if (error) throw workspaceError(error)
  return data
}

export async function validarSaldoAutorizadoClinica({
  tenantId,
  atendimentoId,
  codigoProcedimento,
  quantidade,
  quantidadeRestaurada = 0,
}) {
  const { data, error } = await supabase.rpc('clinica_validar_saldo_autorizado', {
    p_tenant_id: tenantId,
    p_atendimento_id: atendimentoId,
    p_codigo_procedimento: clean(codigoProcedimento),
    p_quantidade: Number(quantidade || 0),
    p_quantidade_restaurada: Number(quantidadeRestaurada || 0),
  })
  if (error) throw workspaceError(error)
  return data
}
