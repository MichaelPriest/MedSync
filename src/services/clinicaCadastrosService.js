import { supabase } from '../lib/supabase/client'
import { TISS_VERSOES_SUPORTADAS, normalizarVersaoTiss } from '../utils/tissVersionRegistry'

const clean = (value) => {
  const text = String(value ?? '').trim()
  return text || null
}

export async function listarUnidadesClinica({ tenantId }) {
  if (!tenantId) return []
  const { data, error } = await supabase
    .from('unidades')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('nome')
  if (error) throw error
  return data || []
}

export async function salvarUnidadeClinica({ tenantId, unidade }) {
  if (!tenantId) throw new Error('Organização não selecionada.')
  if (!clean(unidade?.nome)) throw new Error('Nome da unidade é obrigatório.')

  const payload = {
    tenant_id: tenantId,
    nome: clean(unidade.nome),
    cnpj: clean(unidade.cnpj),
    cnes: clean(unidade.cnes),
    tipo: clean(unidade.tipo) || 'clinica',
    cep: clean(unidade.cep),
    logradouro: clean(unidade.logradouro),
    numero: clean(unidade.numero),
    complemento: clean(unidade.complemento),
    bairro: clean(unidade.bairro),
    cidade: clean(unidade.cidade),
    uf: clean(unidade.uf)?.toUpperCase(),
    telefone: clean(unidade.telefone),
    email: clean(unidade.email),
    status: unidade.status || 'ativo',
    updated_at: new Date().toISOString(),
  }

  let query
  if (unidade.id) {
    query = supabase.from('unidades').update(payload).eq('tenant_id', tenantId).eq('id', unidade.id)
  } else {
    query = supabase.from('unidades').insert(payload)
  }

  const { data, error } = await query.select('*').single()
  if (error) throw error
  return data
}

export async function listarConveniosClinica({ tenantId }) {
  if (!tenantId) return []
  const [
    { data: convenios, error },
    { data: vinculos, error: vinculosError },
    { data: configs, error: configsError },
    { data: contatos, error: contatosError },
    { data: planos, error: planosError },
    { data: tissVigencias, error: tissVigenciasError },
    { data: codigosCobranca, error: codigosCobrancaError },
    { data: cboCodigos, error: cboCodigosError },
  ] = await Promise.all([
    supabase.from('convenios').select('*').eq('tenant_id', tenantId).order('nome'),
    supabase.from('convenios_unidades').select('id,convenio_id,unidade_id,codigo_prestador').eq('tenant_id', tenantId),
    supabase.from('clinica_convenio_configuracoes').select('*').eq('tenant_id', tenantId),
    supabase.from('clinica_convenio_contatos').select('*').eq('tenant_id', tenantId).eq('ativo', true).order('setor').order('nome'),
    supabase.from('clinica_convenio_planos').select('*').eq('tenant_id', tenantId).eq('ativo', true).order('nome'),
    supabase.from('clinica_convenio_tiss_vigencias').select('*').eq('tenant_id', tenantId).eq('ativo', true).order('vigencia_inicio', { ascending: false }),
    supabase.from('clinica_convenio_codigos_cobranca').select('*').eq('tenant_id', tenantId).eq('ativo', true).order('prioridade').order('tipo_cobranca'),
    supabase.from('clinica_convenio_cbo_codigos').select('*').eq('tenant_id', tenantId).eq('ativo', true).order('cbo').order('tipo_agendamento'),
  ])
  if (error) throw error
  if (vinculosError) throw vinculosError
  if (configsError) throw configsError
  if (contatosError) throw contatosError
  if (planosError) throw planosError
  if (tissVigenciasError) throw tissVigenciasError
  if (codigosCobrancaError) throw codigosCobrancaError
  if (cboCodigosError) throw cboCodigosError

  const group = (rows = []) => {
    const map = new Map()
    for (const row of rows) {
      if (!map.has(row.convenio_id)) map.set(row.convenio_id, [])
      map.get(row.convenio_id).push(row)
    }
    return map
  }

  const byConvenio = group(vinculos)
  const contatosByConvenio = group(contatos)
  const planosByConvenio = group(planos)
  const tissByConvenio = group(tissVigencias)
  const cobrancaByConvenio = group(codigosCobranca)
  const cboCobrancaByConvenio = group(cboCodigos)
  const configByConvenio = new Map((configs || []).map((row) => [row.convenio_id, row]))

  return (convenios || []).map((convenio) => ({
    ...convenio,
    unidades_vinculadas: byConvenio.get(convenio.id) || [],
    clinica_configuracao: configByConvenio.get(convenio.id) || null,
    clinica_contatos: contatosByConvenio.get(convenio.id) || [],
    clinica_planos: planosByConvenio.get(convenio.id) || [],
    clinica_tiss_vigencias: tissByConvenio.get(convenio.id) || [],
    clinica_codigos_cobranca: cobrancaByConvenio.get(convenio.id) || [],
    clinica_codigos_cbo: cboCobrancaByConvenio.get(convenio.id) || [],
  }))
}

export async function salvarConvenioClinica({ tenantId, convenio }) {
  if (!tenantId) throw new Error('Organização não selecionada.')
  if (!clean(convenio?.nome)) throw new Error('Nome do convênio é obrigatório.')

  const payload = {
    tenant_id: tenantId,
    nome: clean(convenio.nome),
    codigo_ans: clean(convenio.codigoAns),
    registro_ans: clean(convenio.registroAns),
    cnpj: clean(convenio.cnpj),
    tipo: clean(convenio.tipo) || 'operadora',
    status: convenio.status || 'ativo',
    telefone: clean(convenio.telefone),
    email: clean(convenio.email),
    site: clean(convenio.site),
    logo_url: clean(convenio.logoUrl),
    updated_at: new Date().toISOString(),
  }

  let query
  if (convenio.id) {
    query = supabase.from('convenios').update(payload).eq('tenant_id', tenantId).eq('id', convenio.id)
  } else {
    query = supabase.from('convenios').insert(payload)
  }

  const { data, error } = await query.select('*').single()
  if (error) throw error
  return data
}

export async function salvarConfiguracaoOperacionalConvenioClinica({
  tenantId,
  convenioId,
  configuracao = {},
}) {
  if (!tenantId || !convenioId) throw new Error('Convênio inválido.')

  const payload = {
    tenant_id: tenantId,
    convenio_id: convenioId,
    razao_social: clean(configuracao.razaoSocial),
    nome_fantasia: clean(configuracao.nomeFantasia),
    inscricao_estadual: clean(configuracao.inscricaoEstadual),
    inscricao_municipal: clean(configuracao.inscricaoMunicipal),
    cep: clean(configuracao.cep),
    logradouro: clean(configuracao.logradouro),
    numero: clean(configuracao.numero),
    complemento: clean(configuracao.complemento),
    bairro: clean(configuracao.bairro),
    cidade: clean(configuracao.cidade),
    uf: clean(configuracao.uf)?.toUpperCase(),
    telefone_geral: clean(configuracao.telefoneGeral),
    email_geral: clean(configuracao.emailGeral),
    portal_corporativo_url: clean(configuracao.portalCorporativoUrl),
    portal_tiss_url: clean(configuracao.portalTissUrl),
    portal_autorizacao_url: clean(configuracao.portalAutorizacaoUrl),
    portal_recurso_glosa_url: clean(configuracao.portalRecursoGlosaUrl),
    portal_faturamento_url: clean(configuracao.portalFaturamentoUrl),
    tiss_modo_envio: ['webservice', 'portal_xml'].includes(configuracao.tissModoEnvio) ? configuracao.tissModoEnvio : 'webservice',
    tiss_importar_retorno_xml: configuracao.tissImportarRetornoXml !== false,
    tiss_exigir_validacao_xml: configuracao.tissExigirValidacaoXml !== false,
    coordenador_tiss_nome: clean(configuracao.coordenadorTissNome),
    coordenador_tiss_email: clean(configuracao.coordenadorTissEmail),
    coordenador_tiss_telefone: clean(configuracao.coordenadorTissTelefone),
    suplente_tiss_nome: clean(configuracao.suplenteTissNome),
    suplente_tiss_email: clean(configuracao.suplenteTissEmail),
    suplente_tiss_telefone: clean(configuracao.suplenteTissTelefone),
    exige_elegibilidade_previa: configuracao.exigeElegibilidadePrevia !== false,
    exige_autorizacao_consulta: configuracao.exigeAutorizacaoConsulta === true,
    exige_autorizacao_sadt: configuracao.exigeAutorizacaoSadt !== false,
    exige_autorizacao_terapias: configuracao.exigeAutorizacaoTerapias !== false,
    exige_autorizacao_materiais_opme: configuracao.exigeAutorizacaoMateriaisOpme !== false,
    permite_autorizacao_manual: configuracao.permiteAutorizacaoManual !== false,
    exige_senha_autorizacao: configuracao.exigeSenhaAutorizacao === true,
    prazo_validade_autorizacao_dias: configuracao.prazoValidadeAutorizacaoDias === '' ? null : Number(configuracao.prazoValidadeAutorizacaoDias),
    prazo_faturamento_dias: configuracao.prazoFaturamentoDias === '' ? null : Number(configuracao.prazoFaturamentoDias),
    prazo_recurso_glosa_dias: configuracao.prazoRecursoGlosaDias === '' ? null : Number(configuracao.prazoRecursoGlosaDias),
    prazo_pagamento_dias: configuracao.prazoPagamentoDias === '' ? null : Number(configuracao.prazoPagamentoDias),
    dia_fechamento: configuracao.diaFechamento === '' ? null : Number(configuracao.diaFechamento),
    exige_guia_assinada: configuracao.exigeGuiaAssinada === true,
    aceita_assinatura_digital: configuracao.aceitaAssinaturaDigital !== false,
    exige_anexos: configuracao.exigeAnexos === true,
    exige_laudo_sadt: configuracao.exigeLaudoSadt === true,
    lote_max_guias: configuracao.loteMaxGuias === '' ? null : Number(configuracao.loteMaxGuias),
    lote_max_itens: configuracao.loteMaxItens === '' ? null : Number(configuracao.loteMaxItens),
    observacoes_operacionais: clean(configuracao.observacoesOperacionais),
    updated_at: new Date().toISOString(),
  }

  const { data, error } = await supabase
    .from('clinica_convenio_configuracoes')
    .upsert(payload, { onConflict: 'tenant_id,convenio_id' })
    .select('*')
    .single()

  if (error) throw error
  return data
}

export async function salvarVigenciaTissConvenioClinica({
  tenantId,
  convenioId,
  versaoTiss,
  vigenciaInicio,
  vigenciaFim = null,
  observacoes = null,
}) {
  if (!tenantId || !convenioId) throw new Error('Convênio inválido.')
  const versao = normalizarVersaoTiss(versaoTiss)
  if (!versao || !TISS_VERSOES_SUPORTADAS.includes(versao)) {
    throw new Error('Selecione uma versão TISS suportada.')
  }
  if (!vigenciaInicio) throw new Error('Informe o início da vigência TISS.')

  const { data, error } = await supabase.rpc('clinica_configurar_versao_tiss_convenio', {
    p_tenant_id: tenantId,
    p_convenio_id: convenioId,
    p_versao_tiss: versao,
    p_vigencia_inicio: vigenciaInicio,
    p_vigencia_fim: vigenciaFim || null,
    p_observacoes: clean(observacoes),
  })

  if (error) throw error
  return data
}

export async function resolverVersaoTissConvenioClinica({ tenantId, convenioId, dataReferencia = null }) {
  if (!tenantId || !convenioId) return null
  const { data, error } = await supabase.rpc('clinica_resolver_versao_tiss', {
    p_tenant_id: tenantId,
    p_convenio_id: convenioId,
    p_data: dataReferencia || new Date().toISOString().slice(0, 10),
  })
  if (error) throw error
  return data || null
}

export async function salvarContatoConvenioClinica({ tenantId, convenioId, contato }) {
  if (!tenantId || !convenioId) throw new Error('Convênio inválido.')
  if (!contato?.setor) throw new Error('Selecione o setor do contato.')

  const payload = {
    tenant_id: tenantId,
    convenio_id: convenioId,
    setor: contato.setor,
    nome: clean(contato.nome),
    cargo: clean(contato.cargo),
    telefone: clean(contato.telefone),
    whatsapp: clean(contato.whatsapp),
    email: clean(contato.email),
    horario_atendimento: clean(contato.horarioAtendimento),
    observacoes: clean(contato.observacoes),
    principal: contato.principal === true,
    ativo: contato.ativo !== false,
    updated_at: new Date().toISOString(),
  }

  let query
  if (contato.id) {
    query = supabase
      .from('clinica_convenio_contatos')
      .update(payload)
      .eq('tenant_id', tenantId)
      .eq('id', contato.id)
  } else {
    query = supabase.from('clinica_convenio_contatos').insert(payload)
  }

  const { data, error } = await query.select('*').single()
  if (error) throw error
  return data
}

export async function salvarPlanoConvenioClinica({ tenantId, convenioId, plano }) {
  if (!tenantId || !convenioId) throw new Error('Convênio inválido.')
  if (!clean(plano?.nome)) throw new Error('Informe o nome do plano.')

  const payload = {
    tenant_id: tenantId,
    convenio_id: convenioId,
    codigo: clean(plano.codigo),
    nome: clean(plano.nome),
    registro_ans_produto: clean(plano.registroAnsProduto),
    rede: clean(plano.rede),
    abrangencia: clean(plano.abrangencia),
    segmentacao_assistencial: clean(plano.segmentacaoAssistencial),
    coparticipacao: plano.coparticipacao === true,
    coparticipacao_percentual: plano.coparticipacaoPercentual === '' ? null : Number(plano.coparticipacaoPercentual),
    vigencia_inicio: plano.vigenciaInicio || null,
    vigencia_fim: plano.vigenciaFim || null,
    observacoes: clean(plano.observacoes),
    ativo: plano.ativo !== false,
    updated_at: new Date().toISOString(),
  }

  let query
  if (plano.id) {
    query = supabase
      .from('clinica_convenio_planos')
      .update(payload)
      .eq('tenant_id', tenantId)
      .eq('id', plano.id)
  } else {
    query = supabase.from('clinica_convenio_planos').insert(payload)
  }

  const { data, error } = await query.select('*').single()
  if (error) throw error
  return data
}


// Regras de cobrança do atendimento clínico por convênio e CBO TUSS 24.
// Não associa códigos por profissional; a agenda utiliza o CBO do cadastro.
export async function listarCodigosCboConvenioClinica({ tenantId, convenioId = null }) {
  if (!tenantId) return []
  let query = supabase.from('clinica_convenio_cbo_codigos')
    .select('*').eq('tenant_id', tenantId).eq('ativo', true)
    .order('convenio_id').order('cbo').order('tipo_agendamento')
  if (convenioId) query = query.eq('convenio_id', convenioId)
  const { data, error } = await query
  if (error) throw error
  return data || []
}

export async function salvarCodigoCboConvenioClinica({ tenantId, convenioId, codigo }) {
  if (!tenantId || !convenioId) throw new Error('Convênio inválido.')
  const cbo = clean(codigo?.cbo)
  const codigoTuss = clean(codigo?.codigoTuss)
  const descricao = clean(codigo?.descricao)
  const tipo = clean(codigo?.tipoAgendamento)
  const codigoTabela = clean(codigo?.codigoTabela) || '22'
  const unidadeId = clean(codigo?.unidadeId)
  if (!/^\d{6}$/.test(cbo || '')) throw new Error('Escolha um CBO válido da tabela TUSS 24.')
  if (!['consulta','retorno','terapia','exame','procedimento'].includes(tipo)) throw new Error('Selecione o tipo de sessão.')
  if (!/^\d{2}$/.test(codigoTabela)) throw new Error('Informe a tabela TISS com dois dígitos (ex.: 00 ou 22).')
  if (!/^\d{8}$/.test(codigoTuss || '')) throw new Error('Informe o código do procedimento com 8 dígitos.')
  if (!descricao) throw new Error('Informe a descrição do procedimento do contrato.')

  const payload = {
    tenant_id: tenantId, convenio_id: convenioId, cbo,
    tipo_agendamento: tipo, codigo_tabela: codigoTabela, unidade_id: unidadeId,
    codigo_tuss: codigoTuss, descricao,
    codigo_cobranca_operadora: clean(codigo.codigoOperadora),
    ativo: true, updated_at: new Date().toISOString(),
  }
  // Cada operadora/unidade pode possuir vários procedimentos por CBO e tipo.
  // A atualização é autorizada pelas políticas RLS de admin_grupo.
  const query = codigo?.id
    ? supabase.from('clinica_convenio_cbo_codigos').update(payload)
        .eq('id', codigo.id).eq('tenant_id', tenantId).eq('convenio_id', convenioId)
    : supabase.from('clinica_convenio_cbo_codigos').insert(payload)
  const { data, error } = await query.select('*').single()
  if (error) {
    if (String(error.code || '') === '23505') throw new Error('Esta combinação de operadora, unidade, CBO, tabela e procedimento já está cadastrada. Edite a regra existente.')
    throw error
  }
  return data
}

export async function desativarCodigoCboConvenioClinica({ tenantId, convenioId, codigoId }) {
  if (!tenantId || !convenioId || !codigoId) throw new Error('Regra inválida.')
  const { data, error } = await supabase.from('clinica_convenio_cbo_codigos')
    .update({ ativo: false, updated_at: new Date().toISOString() })
    .eq('tenant_id', tenantId).eq('convenio_id', convenioId).eq('id', codigoId)
    .select('id')
  if (error) throw error
  if (!data?.length) throw new Error('Regra não localizada ou acesso de administrador necessário.')
}

export async function salvarCodigoCobrancaConvenioClinica({
  tenantId,
  convenioId,
  codigo = {},
}) {
  if (!tenantId || !convenioId) throw new Error('Convênio inválido.')
  const tipoCobranca = clean(codigo.tipoCobranca)
  const codigoCobranca = clean(codigo.codigoCobranca)
  if (!['consulta','retorno','terapia','exame','procedimento'].includes(tipoCobranca)) {
    throw new Error('Selecione um tipo de atendimento/cobrança válido.')
  }
  if (!codigoCobranca) throw new Error('Informe o código de cobrança da operadora.')

  const unidadeId = codigo.unidadeId || null
  let existenteQuery = supabase
    .from('clinica_convenio_codigos_cobranca')
    .select('id')
    .eq('tenant_id', tenantId)
    .eq('convenio_id', convenioId)
    .eq('tipo_cobranca', tipoCobranca)
    .eq('ativo', true)

  existenteQuery = unidadeId
    ? existenteQuery.eq('unidade_id', unidadeId)
    : existenteQuery.is('unidade_id', null)

  const { data: existente, error: readError } = await existenteQuery.maybeSingle()
  if (readError) throw readError

  const payload = {
    tenant_id: tenantId,
    convenio_id: convenioId,
    unidade_id: unidadeId,
    tipo_cobranca: tipoCobranca,
    codigo_cobranca: codigoCobranca,
    codigo_tabela_tuss: clean(codigo.codigoTabelaTuss) || '22',
    codigo_tuss: clean(codigo.codigoTuss),
    descricao: clean(codigo.descricao),
    prioridade: Number.isFinite(Number(codigo.prioridade)) ? Number(codigo.prioridade) : 100,
    observacoes: clean(codigo.observacoes),
    ativo: true,
    updated_at: new Date().toISOString(),
  }

  const query = existente?.id
    ? supabase.from('clinica_convenio_codigos_cobranca').update(payload).eq('tenant_id', tenantId).eq('id', existente.id)
    : supabase.from('clinica_convenio_codigos_cobranca').insert(payload)

  const { data, error } = await query.select('*').single()
  if (error) throw error
  return data
}

export async function desativarCodigoCobrancaConvenioClinica({ tenantId, codigoId }) {
  if (!tenantId || !codigoId) throw new Error('Código de cobrança inválido.')
  const { error } = await supabase
    .from('clinica_convenio_codigos_cobranca')
    .update({ ativo: false, updated_at: new Date().toISOString() })
    .eq('tenant_id', tenantId)
    .eq('id', codigoId)
  if (error) throw error
}

export async function resolverCodigoCobrancaConvenioClinica({
  tenantId,
  convenioId,
  unidadeId = null,
  tipoCobranca,
}) {
  if (!tenantId || !convenioId || !tipoCobranca) return null
  const { data, error } = await supabase
    .from('clinica_convenio_codigos_cobranca')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('convenio_id', convenioId)
    .eq('tipo_cobranca', tipoCobranca)
    .eq('ativo', true)
    .order('prioridade')
  if (error) throw error
  const rows = data || []
  return rows.find((item) => unidadeId && item.unidade_id === unidadeId)
    || rows.find((item) => !item.unidade_id)
    || null
}

export async function vincularConvenioUnidadeClinica({ tenantId, convenioId, unidadeId, codigoPrestador = null }) {
  if (!tenantId || !convenioId || !unidadeId) throw new Error('Convênio e unidade são obrigatórios.')
  const { data: existente, error: readError } = await supabase
    .from('convenios_unidades')
    .select('id')
    .eq('tenant_id', tenantId)
    .eq('convenio_id', convenioId)
    .eq('unidade_id', unidadeId)
    .maybeSingle()
  if (readError) throw readError

  if (existente?.id) {
    const { data, error } = await supabase
      .from('convenios_unidades')
      .update({ codigo_prestador: clean(codigoPrestador) })
      .eq('tenant_id', tenantId)
      .eq('id', existente.id)
      .select('*')
      .single()
    if (error) throw error
    return data
  }

  const { data, error } = await supabase
    .from('convenios_unidades')
    .insert({
      tenant_id: tenantId,
      convenio_id: convenioId,
      unidade_id: unidadeId,
      codigo_prestador: clean(codigoPrestador),
    })
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function obterConfiguracaoClinica({ tenantId, unidadeId = null }) {
  if (!tenantId) return null
  let query = supabase
    .from('clinica_configuracoes')
    .select('*')
    .eq('tenant_id', tenantId)
  query = unidadeId ? query.eq('unidade_id', unidadeId) : query.is('unidade_id', null)
  const { data, error } = await query.maybeSingle()
  if (error) throw error
  return data
}

export async function listarConfiguracoesClinica({ tenantId }) {
  if (!tenantId) return []
  const { data, error } = await supabase
    .from('clinica_configuracoes')
    .select('*')
    .eq('tenant_id', tenantId)
  if (error) throw error
  return data || []
}

export async function salvarConfiguracaoClinica({ tenantId, unidadeId = null, configuracao }) {
  if (!tenantId) throw new Error('Organização não selecionada.')
  const atual = await obterConfiguracaoClinica({ tenantId, unidadeId })

  const agendaHoraInicio = clean(configuracao.agendaHoraInicio) || '07:00'
  const agendaHoraFim = clean(configuracao.agendaHoraFim) || '20:00'
  const agendaIntervaloMinutos = Number(configuracao.agendaIntervaloMinutos || 30)
  const duracoes = {
    consulta: Number(configuracao.duracaoConsultaMinutos || 30),
    retorno: Number(configuracao.duracaoRetornoMinutos || 20),
    terapia: Number(configuracao.duracaoTerapiaMinutos || 50),
    exame: Number(configuracao.duracaoExameMinutos || 30),
    procedimento: Number(configuracao.duracaoProcedimentoMinutos || 30),
  }

  if (!/^\d{2}:\d{2}$/.test(agendaHoraInicio) || !/^\d{2}:\d{2}$/.test(agendaHoraFim) || agendaHoraFim <= agendaHoraInicio) {
    throw new Error('Informe um período válido para a agenda.')
  }
  if (!Number.isInteger(agendaIntervaloMinutos) || agendaIntervaloMinutos < 5 || agendaIntervaloMinutos > 120) {
    throw new Error('O intervalo da grade deve ficar entre 5 e 120 minutos.')
  }
  for (const duracao of Object.values(duracoes)) {
    if (!Number.isInteger(duracao) || duracao < 5 || duracao > 480) {
      throw new Error('As durações dos atendimentos devem ficar entre 5 e 480 minutos.')
    }
  }

  const payload = {
    tenant_id: tenantId,
    unidade_id: unidadeId || null,
    versao_tiss_padrao: configuracao.versaoTissPadrao || '4.03.00',
    validar_xsd_antes_envio: configuracao.validarXsdAntesEnvio !== false,
    permitir_versoes_historicas: configuracao.permitirVersoesHistoricas !== false,
    exigir_autorizacao_quando_aplicavel: configuracao.exigirAutorizacaoQuandoAplicavel !== false,
    gerar_guia_ao_encerrar: configuracao.gerarGuiaAoEncerrar === true,
    bloquear_envio_com_pendencias: configuracao.bloquearEnvioComPendencias !== false,
    timezone: clean(configuracao.timezone) || 'America/Sao_Paulo',
    agenda_hora_inicio: agendaHoraInicio,
    agenda_hora_fim: agendaHoraFim,
    agenda_intervalo_minutos: agendaIntervaloMinutos,
    duracao_consulta_minutos: duracoes.consulta,
    duracao_retorno_minutos: duracoes.retorno,
    duracao_terapia_minutos: duracoes.terapia,
    duracao_exame_minutos: duracoes.exame,
    duracao_procedimento_minutos: duracoes.procedimento,
    updated_at: new Date().toISOString(),
  }

  let result
  if (atual?.id) {
    result = await supabase
      .from('clinica_configuracoes')
      .update(payload)
      .eq('tenant_id', tenantId)
      .eq('id', atual.id)
      .select('*')
      .single()
  } else {
    result = await supabase.from('clinica_configuracoes').insert(payload).select('*').single()
  }

  if (result.error) throw result.error
  return result.data
}

export async function obterNumeracaoClinica({ tenantId, unidadeId = null }) {
  const vazio = { proximoNumero: 1, valorInicial: 1, updatedAt: null }
  if (!tenantId) return { prontuario: { ...vazio }, atendimentoGuia: { ...vazio }, guiaFaturamento: { ...vazio } }

  const [{ data, error }, guiaResult] = await Promise.all([
    supabase.from('clinica_numeradores')
      .select('tipo,valor_inicial,proximo_numero,updated_at')
      .eq('tenant_id', tenantId),
    unidadeId
      ? supabase.from('clinica_numeradores_guias_unidade')
          .select('proximo_numero,updated_at')
          .eq('tenant_id', tenantId).eq('unidade_id', unidadeId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ])
  if (error) throw error
  if (guiaResult.error) throw guiaResult.error

  const prontuario = (data || []).find((item) => item.tipo === 'prontuario')
  const atendimento = (data || []).find((item) => item.tipo === 'atendimento_guia')
  return {
    prontuario: {
      proximoNumero: Number(prontuario?.proximo_numero || 1),
      valorInicial: Number(prontuario?.valor_inicial || 1),
      updatedAt: prontuario?.updated_at || null,
    },
    atendimentoGuia: {
      proximoNumero: Number(atendimento?.proximo_numero || 1),
      valorInicial: Number(atendimento?.valor_inicial || 1),
      updatedAt: atendimento?.updated_at || null,
    },
    guiaFaturamento: {
      proximoNumero: Number(guiaResult.data?.proximo_numero || 1),
      valorInicial: 1,
      updatedAt: guiaResult.data?.updated_at || null,
    },
  }
}

export async function configurarProximoNumeroClinica({ tenantId, tipo, proximoNumero }) {
  if (!tenantId) throw new Error('Organização não selecionada.')
  const numero = Number(proximoNumero)
  if (!Number.isInteger(numero) || numero < 1) {
    throw new Error('Informe um próximo número inteiro maior que zero.')
  }

  const { data, error } = await supabase.rpc('clinica_configurar_proximo_numero', {
    p_tenant_id: tenantId,
    p_tipo: tipo,
    p_proximo_numero: numero,
  })

  if (error) {
    const match = String(error.message || '').match(/PROXIMO_NUMERO_DEVE_SER_MAIOR_QUE_(\d+)/)
    if (match) {
      throw new Error(`O próximo número deve ser maior que ${match[1]} para não repetir uma numeração já utilizada.`)
    }
    throw error
  }

  return data
}

export async function configurarProximoNumeroGuiaUnidadeClinica({ tenantId, unidadeId, proximoNumero }) {
  if (!tenantId || !unidadeId) throw new Error('Selecione uma unidade para configurar a numeração das guias.')
  const numero = Number(proximoNumero)
  if (!Number.isInteger(numero) || numero < 1) throw new Error('Informe um próximo número inteiro maior que zero.')
  const { data, error } = await supabase.rpc('clinica_configurar_proximo_numero_guia_unidade', {
    p_tenant_id: tenantId,
    p_unidade_id: unidadeId,
    p_proximo_numero: numero,
  })
  if (error) {
    const match = String(error.message || '').match(/PROXIMO_NUMERO_DEVE_SER_MAIOR_QUE_(\\d+)/)
    if (match) throw new Error(`O próximo número da guia deve ser maior que ${match[1]} para não repetir uma guia já emitida nesta unidade.`)
    throw error
  }
  return data
}

export async function listarDiariasTaxasTussClinica({ busca = '', limit = 1000 } = {}) {
  let query = supabase
    .from('clinica_tuss_diarias_taxas_catalogo')
    .select('id,tabela_tuss,codigo,descricao,fonte_documento,registro_ans_fonte,metadata')
    .eq('ativo', true)
    .order('codigo')
    .limit(Math.min(Math.max(Number(limit) || 1000, 1), 1000))

  const termo = busca.trim()
  if (termo) query = query.or(`codigo.ilike.%${termo}%,descricao.ilike.%${termo}%`)

  const { data, error } = await query
  if (error) throw error
  return data || []
}

export async function listarGlosasAnsClinica({ busca = '', limit = 200 } = {}) {
  let query = supabase
    .from('glosas_ans')
    .select('id,codigo,descricao,data_inicio_vigencia,data_fim_vigencia')
    .order('codigo')
    .limit(limit)

  const termo = busca.trim()
  if (termo) query = query.or(`codigo.ilike.%${termo}%,descricao.ilike.%${termo}%`)

  const { data, error } = await query
  if (error) throw error
  return data || []
}


export async function listarDominioTussClinica(tabela) {
  const { data, error } = await supabase
    .from('ans_fhir_dominios_ativos')
    .select('tabela,canonical,versao,titulo,conceito_id,codigo,display,ordem')
    .eq('tabela', Number(tabela))
    .order('ordem', { ascending: true })
    .order('codigo', { ascending: true })
  if (error) throw error
  return data || []
}

export async function listarProntidaoTissClinica({ tenantId }) {
  if (!tenantId) return []
  const { data, error } = await supabase
    .from('clinica_tiss_prontidao_cadastros')
    .select('tipo,tenant_id,entidade_id,entidade_nome,pronto_tiss,pendencias')
    .eq('tenant_id', tenantId)
    .order('tipo')
    .order('entidade_nome')
  if (error) throw error
  return data || []
}
