import { listarPorIdClinica, janelaDashboardClinica } from '../lib/clinica/consultasClinica.js'
import { buscarItensComerciaisPorDataClinica } from './clinicaContratosService'
import { supabase } from '../lib/supabase/client'
import { construirDatasMesmoMes, construirSessoesPersonalizadas } from '../lib/clinica/agendaMultipleDates'
import { integracaoTissService } from './integracaoTissService'
import { clinicalAuthorizationStatus } from '../../supabase/functions/_shared/tissClinicalReturn.mjs'
import { normalizarVersaoTiss } from '../utils/tissVersionRegistry'
import { resolverCodigoCobrancaConvenioClinica } from './clinicaCadastrosService'
import { planejarLotesTiss } from '../lib/clinica/tissLotePlanner'

const clean = (value) => {
  const text = String(value ?? '').trim()
  return text || null
}

const clinicRuntimeError = (error) => {
  if (!error) return error
  const code = String(error.code || '')
  const rawMessage = String(error.message || '')
  const message = rawMessage.toLowerCase()

  if (rawMessage.includes('GUIA_COM_DADOS_TISS_ATENDIMENTO_INCOMPLETOS')) {
    let mensagens = []
    try {
      const detalhes = JSON.parse(String(error.details || '[]'))
      mensagens = Array.isArray(detalhes)
        ? detalhes.map((item) => String(item?.mensagem || '').trim()).filter(Boolean)
        : []
    } catch {
      mensagens = []
    }

    return new Error(
      mensagens.length
        ? `Complete os Dados do Atendimento TISS antes de liberar a guia: ${mensagens.join(' · ')}`
        : 'Complete os Dados do Atendimento TISS antes de liberar a guia.'
    )
  }

  if (
    ['42P01', '42703', 'PGRST204', 'PGRST205'].includes(code)
    || message.includes('schema cache')
    || (message.includes('does not exist') && message.includes('clinica_'))
  ) {
    return new Error('A estrutura clínica ainda não está disponível nesta conexão ou o cache do banco ainda não foi atualizado. Atualize a página e tente novamente.')
  }
  return error
}

// Paginação determinística para listas operacionais: a API pode limitar cada resposta.
const listarPaginasClinica = async (query) => {
  const rows = []
  const pageSize = 500
  const ordered = query.order('id', { ascending: true })
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await ordered.range(offset, offset + pageSize - 1)
    if (error) throw clinicRuntimeError(error)
    rows.push(...(data || []))
    if ((data || []).length < pageSize) return rows
  }
}

const _gerarCodigoAtendimento = () => {
  const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14)
  return `ATD-${stamp}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
}

export async function buscarProcedimentosTuss({ busca, pagina = 1 }) {
  const termo = String(busca || '').trim()
  if (termo.length < 2) return { itens: [], total: 0, pagina: 1, fonte: 'ANS/OCL' }

  const { data, error } = await supabase.functions.invoke('tuss-catalogo', {
    body: {
      tabela: '22',
      busca: termo,
      pagina: Math.max(1, Number(pagina || 1)),
    },
  })

  if (error) {
    throw new Error(error.message || 'Falha ao consultar o catálogo TUSS oficial da ANS.')
  }

  if (!data?.success) {
    throw new Error(data?.error || 'A consulta ao catálogo TUSS oficial não retornou sucesso.')
  }

  return {
    itens: Array.isArray(data?.data?.itens) ? data.data.itens : [],
    total: Number(data?.data?.total || 0),
    pagina: Number(data?.data?.pagina || 1),
    fonte: data?.data?.fonte || 'ANS/OCL',
    fonteUrl: data?.data?.fonte_url || null,
    atualizadoEm: data?.data?.atualizado_em || null,
    origemLocal: data?.data?.origem_local === true,
    aviso: data?.data?.aviso || '',
  }
}

export async function buscarOutrasDespesasTuss({
  tenantId,
  convenioId,
  unidadeId = null,
  busca,
  tabelaTuss = 18,
  tipoDespesa = '',
  limite = 30,
  dataExecucao = null,
}) {
  const termo = String(busca || '').trim()
  const tabela = Number(tabelaTuss)
  if (termo.length < 2) return { itens: [], total: 0, fonte: `TUSS ${tabela}` }

  let data
  let error

  if (tabela === 18) {
    void ({ data, error } = await supabase.rpc('clinica_buscar_tuss18_catalogo', {
      p_busca: termo,
      p_limit: Math.max(1, Math.min(Number(limite || 30), 50)),
    }))
  } else if (dataExecucao) {
    data = await buscarItensComerciaisPorDataClinica({ tenantId, convenioId, unidadeId, tabelaTuss: tabela, busca: termo, dataExecucao, limite })
  } else {
    if (!tenantId || !convenioId) throw new Error('Convênio obrigatório para consultar itens comerciais.')
    void ({ data, error } = await supabase.rpc('clinica_buscar_itens_tuss_contrato', {
      p_tenant_id: tenantId,
      p_convenio_id: convenioId,
      p_unidade_id: unidadeId || null,
      p_tabela_tuss: tabela,
      p_busca: termo,
      p_limit: Math.max(1, Math.min(Number(limite || 30), 50)),
    }))
  }

  if (error) throw clinicRuntimeError(error)

  let itens = (data || []).map((row) => ({
    codigo: row.codigo,
    descricao: row.descricao,
    tabela: Number(row.tabela_tuss || tabela),
    tipoDespesa: row.tipo_despesa || tipoDespesa || 'outra',
    tabelaNome: row.tabela_nome || null,
    categoria: row.categoria || null,
  }))

  if (tabela === 18 && tipoDespesa) {
    itens = itens.filter((row) => {
      if (tipoDespesa === 'taxa_aluguel') return ['taxa_aluguel','outra'].includes(row.tipoDespesa)
      return row.tipoDespesa === tipoDespesa
    })
  }

  return {
    itens,
    total: itens.length,
    fonte: tabela === 18
      ? 'TUSS 18 — Diárias, taxas e gases medicinais'
      : `Tabela comercial vigente · TUSS ${tabela}`,
    origemLocal: true,
    aviso: tabela !== 18 && !itens.length
      ? 'Nenhum item desta categoria está precificado no contrato vigente para a data de execução.'
      : '',
  }
}

export async function precificarLancamentoClinica({
  tenantId,
  convenioId,
  unidadeId = null,
  tabelaTuss,
  codigoTuss,
  quantidade = 1,
  dataHora = null,
}) {
  const qtd = Number(quantidade || 1)
  if (!tenantId || !convenioId || !codigoTuss) {
    throw new Error('Dados insuficientes para calcular o valor contratado.')
  }
  if (!Number.isFinite(qtd) || qtd <= 0) throw new Error('Informe uma quantidade maior que zero.')

  const { data, error } = await supabase.rpc('clinica_calcular_valor_procedimento', {
    p_tenant_id: tenantId,
    p_convenio_id: convenioId,
    p_unidade_id: unidadeId || null,
    p_data_hora: dataHora || new Date().toISOString(),
    p_tabela_tuss: Number(tabelaTuss),
    p_codigo_tuss: String(codigoTuss).trim(),
    p_quantidade: qtd,
    p_contexto: { origem: 'preview_lancamento_guia' },
  })

  if (error) {
    const message = String(error.message || '')
    if (
      message.includes('CONTRATO_PRECIFICACAO_NAO_LOCALIZADO')
      || message.includes('DEPARA_TUSS_PRECIFICACAO_NAO_LOCALIZADO')
      || message.includes('VALOR_BASE_NAO_CONFIGURADO')
      || message.includes('VALOR_REFERENCIAL_NAO_CONFIGURADO')
      || message.includes('REFERENCIA_')
      || message.includes('VALOR_PORTE_')
    ) {
      throw new Error('Sem preço contratado vigente para este código. Configure a tabela comercial do convênio antes do lançamento.')
    }
    throw clinicRuntimeError(error)
  }

  return data || null
}

export async function listarPacientesClinica({ tenantId, busca = '' }) {
  if (!tenantId) return []
  let query = supabase
    .from('clinica_pacientes')
    .select('*,clinica_beneficiarios(id,convenio_id,unidade_id,numero_carteira,plano,validade_carteira,ativo,elegibilidade_status,elegibilidade_verificada_em,elegibilidade_protocolo,elegibilidade_mensagem,convenios(nome,registro_ans,codigo_ans))')
    .eq('tenant_id', tenantId)
    .order('nome')
  if (busca.trim()) query = query.ilike('nome', `%${busca.trim()}%`)
  return listarPaginasClinica(query)
}

export async function criarPacienteClinica({ tenantId, unidadeId = null, paciente, beneficiario = null }) {
  if (!tenantId) throw new Error('Organização não selecionada.')
  if (!clean(paciente?.nome)) throw new Error('Nome do paciente é obrigatório.')

  const { data: criado, error } = await supabase
    .from('clinica_pacientes')
    .insert({
      tenant_id: tenantId,
      nome: clean(paciente.nome),
      nome_social: clean(paciente.nomeSocial),
      cpf: clean(paciente.cpf),
      cns: clean(paciente.cns),
      data_nascimento: paciente.dataNascimento || null,
      sexo: clean(paciente.sexo),
      telefone: clean(paciente.telefone),
      telefone_secundario: clean(paciente.telefoneSecundario),
      email: clean(paciente.email),
      rg: clean(paciente.rg),
      orgao_emissor_rg: clean(paciente.orgaoEmissorRg),
      uf_rg: clean(paciente.ufRg)?.toUpperCase(),
      data_emissao_rg: paciente.dataEmissaoRg || null,
      nome_mae: clean(paciente.nomeMae),
      nome_pai: clean(paciente.nomePai),
      estado_civil: clean(paciente.estadoCivil),
      nacionalidade: clean(paciente.nacionalidade),
      naturalidade: clean(paciente.naturalidade),
      profissao: clean(paciente.profissao),
      cep: clean(paciente.cep),
      logradouro: clean(paciente.logradouro),
      numero: clean(paciente.numero),
      complemento: clean(paciente.complemento),
      bairro: clean(paciente.bairro),
      cidade: clean(paciente.cidade),
      uf: clean(paciente.uf)?.toUpperCase(),
      contato_emergencia_nome: clean(paciente.contatoEmergenciaNome),
      contato_emergencia_parentesco: clean(paciente.contatoEmergenciaParentesco),
      contato_emergencia_telefone: clean(paciente.contatoEmergenciaTelefone),
      responsavel_nome: clean(paciente.responsavelNome),
      responsavel_cpf: clean(paciente.responsavelCpf),
      responsavel_parentesco: clean(paciente.responsavelParentesco),
      responsavel_telefone: clean(paciente.responsavelTelefone),
      observacoes_cadastrais: clean(paciente.observacoesCadastrais),
    })
    .select('*')
    .single()
  if (error) throw clinicRuntimeError(error)

  if (beneficiario?.convenioId && clean(beneficiario.numeroCarteira)) {
    const { error: benError } = await supabase
      .from('clinica_beneficiarios')
      .insert({
        tenant_id: tenantId,
        paciente_id: criado.id,
        convenio_id: beneficiario.convenioId,
        unidade_id: unidadeId || null,
        numero_carteira: clean(beneficiario.numeroCarteira),
        plano: clean(beneficiario.plano),
        validade_carteira: beneficiario.validadeCarteira || null,
        registro_ans: clean(beneficiario.registroAns),
      })
    if (benError) {
      await supabase.from('clinica_pacientes').delete().eq('tenant_id', tenantId).eq('id', criado.id)
      throw clinicRuntimeError(benError)
    }
  }

  return criado
}

export async function atualizarPacienteClinica({
  tenantId,
  unidadeId = null,
  pacienteId,
  paciente,
  beneficiario = null,
}) {
  if (!tenantId || !pacienteId) throw new Error('Paciente inválido.')
  if (!clean(paciente?.nome)) throw new Error('Nome do paciente é obrigatório.')

  const { data: atualizado, error } = await supabase
    .from('clinica_pacientes')
    .update({
      nome: clean(paciente.nome),
      nome_social: clean(paciente.nomeSocial),
      cpf: clean(paciente.cpf),
      cns: clean(paciente.cns),
      data_nascimento: paciente.dataNascimento || null,
      sexo: clean(paciente.sexo),
      telefone: clean(paciente.telefone),
      telefone_secundario: clean(paciente.telefoneSecundario),
      email: clean(paciente.email),
      rg: clean(paciente.rg),
      orgao_emissor_rg: clean(paciente.orgaoEmissorRg),
      uf_rg: clean(paciente.ufRg)?.toUpperCase(),
      data_emissao_rg: paciente.dataEmissaoRg || null,
      nome_mae: clean(paciente.nomeMae),
      nome_pai: clean(paciente.nomePai),
      estado_civil: clean(paciente.estadoCivil),
      nacionalidade: clean(paciente.nacionalidade),
      naturalidade: clean(paciente.naturalidade),
      profissao: clean(paciente.profissao),
      cep: clean(paciente.cep),
      logradouro: clean(paciente.logradouro),
      numero: clean(paciente.numero),
      complemento: clean(paciente.complemento),
      bairro: clean(paciente.bairro),
      cidade: clean(paciente.cidade),
      uf: clean(paciente.uf)?.toUpperCase(),
      contato_emergencia_nome: clean(paciente.contatoEmergenciaNome),
      contato_emergencia_parentesco: clean(paciente.contatoEmergenciaParentesco),
      contato_emergencia_telefone: clean(paciente.contatoEmergenciaTelefone),
      responsavel_nome: clean(paciente.responsavelNome),
      responsavel_cpf: clean(paciente.responsavelCpf),
      responsavel_parentesco: clean(paciente.responsavelParentesco),
      responsavel_telefone: clean(paciente.responsavelTelefone),
      observacoes_cadastrais: clean(paciente.observacoesCadastrais),
      status: paciente.status || 'ativo',
      updated_at: new Date().toISOString(),
    })
    .eq('tenant_id', tenantId)
    .eq('id', pacienteId)
    .select('*')
    .single()
  if (error) throw clinicRuntimeError(error)

  const beneficiaryId = clean(beneficiario?.id)
  const hasBeneficiary = Boolean(beneficiario?.convenioId && clean(beneficiario?.numeroCarteira))

  if (beneficiaryId && hasBeneficiary) {
    const { error: benError } = await supabase
      .from('clinica_beneficiarios')
      .update({
        convenio_id: beneficiario.convenioId,
        unidade_id: Object.prototype.hasOwnProperty.call(beneficiario, 'unidadeId') ? (beneficiario.unidadeId || null) : (unidadeId || null),
        numero_carteira: clean(beneficiario.numeroCarteira),
        plano: clean(beneficiario.plano),
        validade_carteira: beneficiario.validadeCarteira || null,
        registro_ans: clean(beneficiario.registroAns),
        ativo: true,
        updated_at: new Date().toISOString(),
      })
      .eq('tenant_id', tenantId)
      .eq('paciente_id', pacienteId)
      .eq('id', beneficiaryId)
    if (benError) throw clinicRuntimeError(benError)
  } else if (beneficiaryId && !hasBeneficiary) {
    const { error: benError } = await supabase
      .from('clinica_beneficiarios')
      .update({ ativo: false, updated_at: new Date().toISOString() })
      .eq('tenant_id', tenantId)
      .eq('paciente_id', pacienteId)
      .eq('id', beneficiaryId)
    if (benError) throw clinicRuntimeError(benError)
  } else if (hasBeneficiary) {
    const { error: benError } = await supabase
      .from('clinica_beneficiarios')
      .insert({
        tenant_id: tenantId,
        paciente_id: pacienteId,
        convenio_id: beneficiario.convenioId,
        unidade_id: unidadeId || null,
        numero_carteira: clean(beneficiario.numeroCarteira),
        plano: clean(beneficiario.plano),
        validade_carteira: beneficiario.validadeCarteira || null,
        registro_ans: clean(beneficiario.registroAns),
        ativo: true,
      })
    if (benError) throw clinicRuntimeError(benError)
  }

  return atualizado
}

export async function salvarBeneficiarioClinica({
  tenantId,
  pacienteId,
  unidadeId = null,
  beneficiario,
}) {
  if (!tenantId || !pacienteId) throw new Error('Paciente inválido.')
  if (!beneficiario?.convenioId) throw new Error('Selecione o convênio.')
  if (!clean(beneficiario?.numeroCarteira)) throw new Error('Informe o número da carteirinha.')

  const payload = {
    convenio_id: beneficiario.convenioId,
    unidade_id: Object.prototype.hasOwnProperty.call(beneficiario, 'unidadeId')
      ? (beneficiario.unidadeId || null)
      : (unidadeId || null),
    numero_carteira: clean(beneficiario.numeroCarteira),
    plano: clean(beneficiario.plano),
    validade_carteira: beneficiario.validadeCarteira || null,
    registro_ans: clean(beneficiario.registroAns),
    ativo: beneficiario.ativo !== false,
    updated_at: new Date().toISOString(),
  }

  let query
  if (clean(beneficiario.id)) {
    query = supabase
      .from('clinica_beneficiarios')
      .update(payload)
      .eq('tenant_id', tenantId)
      .eq('paciente_id', pacienteId)
      .eq('id', beneficiario.id)
  } else {
    query = supabase
      .from('clinica_beneficiarios')
      .insert({
        tenant_id: tenantId,
        paciente_id: pacienteId,
        ...payload,
      })
  }

  const { data, error } = await query.select('*,convenios(nome,registro_ans,codigo_ans)').single()
  if (error) throw clinicRuntimeError(error)
  return data
}

export async function listarConsentimentosPacienteClinica({ tenantId, pacienteId }) {
  if (!tenantId || !pacienteId) return { consentimentos: [], eventos: [] }

  const [consentimentosResult, eventosResult] = await Promise.all([
    supabase
      .from('clinica_consentimentos_paciente')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('paciente_id', pacienteId)
      .order('created_at', { ascending: false }),
    supabase
      .from('clinica_consentimento_eventos')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('paciente_id', pacienteId)
      .order('ocorrido_em', { ascending: false }),
  ])

  if (consentimentosResult.error) throw clinicRuntimeError(consentimentosResult.error)
  if (eventosResult.error) throw clinicRuntimeError(eventosResult.error)

  return {
    consentimentos: consentimentosResult.data || [],
    eventos: eventosResult.data || [],
  }
}

export async function registrarConsentimentoPacienteClinica({ tenantId, pacienteId, consentimento }) {
  if (!tenantId || !pacienteId) throw new Error('Paciente inválido.')
  if (!clean(consentimento?.tipo)) throw new Error('Informe o tipo do consentimento.')
  if (!clean(consentimento?.versaoTermo)) throw new Error('Informe a versão do termo.')
  if (!clean(consentimento?.titulo)) throw new Error('Informe o título do termo.')

  const { data, error } = await supabase.rpc('clinica_registrar_consentimento_paciente', {
    p_tenant_id: tenantId,
    p_paciente_id: pacienteId,
    p_tipo: clean(consentimento.tipo),
    p_versao_termo: clean(consentimento.versaoTermo),
    p_titulo: clean(consentimento.titulo),
    p_canal: consentimento.canal || 'presencial',
    p_concedido_em: consentimento.concedidoEm ? new Date(consentimento.concedidoEm).toISOString() : null,
    p_representante_nome: clean(consentimento.representanteNome),
    p_representante_documento: clean(consentimento.representanteDocumento),
    p_evidencia_tipo: clean(consentimento.evidenciaTipo),
    p_evidencia_referencia: clean(consentimento.evidenciaReferencia),
    p_evidencia_hash_sha256: clean(consentimento.evidenciaHashSha256),
    p_observacoes: clean(consentimento.observacoes),
  })

  if (error) {
    const message = String(error.message || '')
    if (message.includes('CONSENTIMENTO_ATIVO_DESTA_VERSAO_JA_EXISTE')) {
      throw new Error('Este paciente já possui consentimento ativo para o mesmo tipo e versão do termo.')
    }
    throw clinicRuntimeError(error)
  }
  return data
}

export async function revogarConsentimentoPacienteClinica({ tenantId, consentimentoId, motivo = '', revogadoEm = null }) {
  if (!tenantId || !consentimentoId) throw new Error('Consentimento inválido.')

  const { data, error } = await supabase.rpc('clinica_revogar_consentimento_paciente', {
    p_tenant_id: tenantId,
    p_consentimento_id: consentimentoId,
    p_motivo: clean(motivo),
    p_revogado_em: revogadoEm ? new Date(revogadoEm).toISOString() : null,
  })

  if (error) throw clinicRuntimeError(error)
  return data
}

export async function listarDocumentosPacienteClinica({ tenantId, pacienteId }) {
  if (!tenantId || !pacienteId) return []
  const { data, error } = await supabase
    .from('clinica_paciente_documentos')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('paciente_id', pacienteId)
    .order('created_at', { ascending: false })
  if (error) throw clinicRuntimeError(error)
  return data || []
}

export async function salvarDocumentoPacienteClinica({ tenantId, pacienteId, documento }) {
  if (!tenantId || !pacienteId) throw new Error('Paciente inválido.')
  if (!clean(documento?.tipo)) throw new Error('Informe o tipo do documento.')

  const payload = {
    tipo: clean(documento.tipo),
    numero: clean(documento.numero),
    orgao_emissor: clean(documento.orgaoEmissor),
    emitido_em: documento.emitidoEm || null,
    validade_ate: documento.validadeAte || null,
    status: documento.status || 'valido',
    observacoes: clean(documento.observacoes),
    updated_at: new Date().toISOString(),
  }

  let query
  if (clean(documento.id)) {
    query = supabase
      .from('clinica_paciente_documentos')
      .update(payload)
      .eq('tenant_id', tenantId)
      .eq('paciente_id', pacienteId)
      .eq('id', documento.id)
  } else {
    query = supabase
      .from('clinica_paciente_documentos')
      .insert({
        tenant_id: tenantId,
        paciente_id: pacienteId,
        ...payload,
      })
  }

  const { data, error } = await query.select('*').single()
  if (error) throw clinicRuntimeError(error)
  return data
}

export async function listarBeneficiariosClinica({ tenantId, pacienteId = null }) {
  if (!tenantId) return []
  let query = supabase
    .from('clinica_beneficiarios')
    .select('*,clinica_pacientes(nome),convenios(nome,registro_ans,codigo_ans)')
    .eq('tenant_id', tenantId)
    .eq('ativo', true)
    .order('created_at', { ascending: false })
  if (pacienteId) query = query.eq('paciente_id', pacienteId)
  return listarPaginasClinica(query)
}

export async function listarUsuariosClinica({ tenantId }) {
  if (!tenantId) return []
  const { data, error } = await supabase
    .from('profiles')
    .select('id,nome_completo,email,cargo,role,status,unidade_id,is_tenant_admin')
    .eq('tenant_id', tenantId)
    .eq('status', 'ativo')
    .order('nome_completo')
  if (error) throw clinicRuntimeError(error)
  return data || []
}

export async function obterProfissionalLogadoClinica({ tenantId, userId = null }) {
  if (!tenantId || !userId) return null
  const { data, error } = await supabase
    .from('clinica_profissionais')
    .select('id,tenant_id,unidade_id,nome,cbo,especialidade,conselho,numero_conselho,uf_conselho,email,auth_user_id,ativo')
    .eq('tenant_id', tenantId)
    .eq('auth_user_id', userId)
    .eq('ativo', true)
    .maybeSingle()
  if (error) throw clinicRuntimeError(error)
  return data || null
}

export async function listarProfissionaisClinica({ tenantId, unidadeId = null }) {
  if (!tenantId) return []
  let query = supabase
    .from('clinica_profissionais')
    .select('*,clinica_profissional_contratos(id,unidade_id,convenio_id,numero_contrato,tipo_vinculo,forma_remuneracao,vigencia_inicio,vigencia_fim,valor_salario,percentual_repasse,valor_hora,valor_fixo_procedimento,carga_horaria_mensal,dia_pagamento,status,observacoes),clinica_profissional_documentos(id,tipo,numero,orgao_emissor,emitido_em,validade_ate,status,observacoes),clinica_profissional_horarios(id,unidade_id,dia_semana,hora_inicio,hora_fim,intervalo_minutos,ativo),clinica_profissional_excecoes_agenda(id,unidade_id,tipo,inicio,fim,motivo,ativo)')
    .eq('tenant_id', tenantId)
    .order('nome')
  if (unidadeId) query = query.or(`unidade_id.eq.${unidadeId},unidade_id.is.null`)
  return listarPaginasClinica(query)
}

export async function listarSalasClinica({ tenantId, unidadeId = null }) {
  if (!tenantId || !unidadeId) return []
  const { data, error } = await supabase
    .from('clinica_salas')
    .select('id,codigo,nome,tipo,capacidade,acessivel,equipamentos')
    .eq('tenant_id', tenantId)
    .eq('unidade_id', unidadeId)
    .eq('ativo', true)
    .order('nome')
  if (error) throw clinicRuntimeError(error)
  return data || []
}

export async function salvarHorariosProfissionalClinica({
  tenantId,
  profissionalId,
  unidadeId = null,
  horarios = [],
}) {
  if (!tenantId || !profissionalId) throw new Error('Profissional inválido.')

  const normalizados = (horarios || []).map((horario) => ({
    dia_semana: Number(horario.diaSemana),
    hora_inicio: clean(horario.horaInicio),
    hora_fim: clean(horario.horaFim),
    intervalo_minutos: Number(horario.intervaloMinutos || 30),
    ativo: horario.ativo !== false,
  }))

  for (const horario of normalizados) {
    if (!Number.isInteger(horario.dia_semana) || horario.dia_semana < 1 || horario.dia_semana > 7) {
      throw new Error('Dia da semana inválido na escala.')
    }
    if (!/^\d{2}:\d{2}$/.test(horario.hora_inicio) || !/^\d{2}:\d{2}$/.test(horario.hora_fim)) {
      throw new Error('Informe início e fim válidos para todos os períodos da escala.')
    }
    if (horario.hora_fim <= horario.hora_inicio) {
      throw new Error('O horário final da escala deve ser posterior ao início.')
    }
  }

  const { data, error } = await supabase.rpc('clinica_substituir_horarios_profissional', {
    p_tenant_id: tenantId,
    p_profissional_id: profissionalId,
    p_unidade_id: unidadeId || null,
    p_horarios: normalizados,
  })

  if (error) {
    const message = String(error.message || '')
    if (message.includes('ESCALA_PROFISSIONAL_SOBREPOSTA')) {
      throw new Error('Existem períodos sobrepostos na escala do mesmo dia.')
    }
    throw clinicRuntimeError(error)
  }
  return data
}

export async function salvarExcecaoAgendaProfissionalClinica({
  tenantId,
  profissionalId,
  unidadeId = null,
  excecao,
}) {
  if (!tenantId || !profissionalId) throw new Error('Profissional inválido.')
  if (!excecao?.inicio || !excecao?.fim) throw new Error('Informe início e fim da exceção.')

  const inicio = new Date(excecao.inicio)
  const fim = new Date(excecao.fim)
  if (Number.isNaN(inicio.getTime()) || Number.isNaN(fim.getTime()) || fim <= inicio) {
    throw new Error('Período da exceção inválido.')
  }

  const tipos = new Set(['bloqueio','ferias','folga','reuniao','disponivel','outro'])
  const tipo = tipos.has(excecao.tipo) ? excecao.tipo : 'bloqueio'
  const payload = {
    tenant_id: tenantId,
    profissional_id: profissionalId,
    unidade_id: unidadeId || null,
    tipo,
    inicio: inicio.toISOString(),
    fim: fim.toISOString(),
    motivo: clean(excecao.motivo),
    ativo: excecao.ativo !== false,
    updated_at: new Date().toISOString(),
  }

  const query = excecao.id
    ? supabase.from('clinica_profissional_excecoes_agenda').update(payload)
        .eq('tenant_id', tenantId).eq('profissional_id', profissionalId).eq('id', excecao.id)
    : supabase.from('clinica_profissional_excecoes_agenda').insert(payload)

  const { data, error } = await query.select('*').single()
  if (error) throw clinicRuntimeError(error)
  return data
}

export async function excluirExcecaoAgendaProfissionalClinica({ tenantId, profissionalId, excecaoId }) {
  if (!tenantId || !profissionalId || !excecaoId) throw new Error('Exceção inválida.')
  const { error } = await supabase
    .from('clinica_profissional_excecoes_agenda')
    .delete()
    .eq('tenant_id', tenantId)
    .eq('profissional_id', profissionalId)
    .eq('id', excecaoId)
  if (error) throw clinicRuntimeError(error)
}

export async function criarProfissionalClinica({
  tenantId,
  unidadeId = null,
  profissional,
  contrato = null,
  documento = null,
}) {
  if (!clean(profissional?.nome)) throw new Error('Nome do profissional é obrigatório.')
  const { data, error } = await supabase
    .from('clinica_profissionais')
    .insert({
      tenant_id: tenantId,
      unidade_id: unidadeId || null,
      nome: clean(profissional.nome),
      cpf: clean(profissional.cpf),
      rg: clean(profissional.rg),
      orgao_emissor_rg: clean(profissional.orgaoEmissorRg),
      data_nascimento: profissional.dataNascimento || null,
      telefone: clean(profissional.telefone),
      celular: clean(profissional.celular),
      email: clean(profissional.email),
      cep: clean(profissional.cep),
      logradouro: clean(profissional.logradouro),
      numero: clean(profissional.numero),
      complemento: clean(profissional.complemento),
      bairro: clean(profissional.bairro),
      cidade: clean(profissional.cidade),
      uf: clean(profissional.uf)?.toUpperCase(),
      chave_pix: clean(profissional.chavePix),
      banco: clean(profissional.banco),
      agencia: clean(profissional.agencia),
      conta: clean(profissional.conta),
      tipo_conta: clean(profissional.tipoConta),
      conselho: clean(profissional.conselho),
      codigo_conselho_ans: clean(profissional.codigoConselhoAns),
      numero_conselho: clean(profissional.numeroConselho),
      uf_conselho: clean(profissional.ufConselho)?.toUpperCase(),
      cbo: clean(profissional.cbo),
      especialidade: clean(profissional.especialidade),
      ...(Array.isArray(profissional.especialidadesAdicionais) ? { especialidades_adicionais: profissional.especialidadesAdicionais } : {}),
      codigo_prestador: clean(profissional.codigoPrestador),
      habilitado_tiss: profissional.supervisorId ? false : profissional.habilitadoTiss === true,
      supervisor_id: clean(profissional.supervisorId) || null,
      auth_user_id: clean(profissional.usuarioId) || null,
    })
    .select('*')
    .single()
  if (error) {
    const message = String(error.message || '')
    if (message.includes('clinica_profissionais_tenant_auth_user_uidx')) {
      throw new Error('Este usuário do MedSync já está vinculado a outro profissional.')
    }
    throw clinicRuntimeError(error)
  }

  try {
    if (contrato?.vigenciaInicio) {
      const { error: contractError } = await supabase
        .from('clinica_profissional_contratos')
        .insert({
          tenant_id: tenantId,
          profissional_id: data.id,
          unidade_id: unidadeId || null,
          convenio_id: contrato.convenioId || null,
          numero_contrato: clean(contrato.numeroContrato),
          tipo_vinculo: contrato.tipoVinculo || 'prestacao_servico',
          forma_remuneracao: contrato.formaRemuneracao || 'salario',
          vigencia_inicio: contrato.vigenciaInicio,
          vigencia_fim: contrato.vigenciaFim || null,
          valor_salario: contrato.valorSalario === '' ? null : Number(contrato.valorSalario),
          percentual_repasse: contrato.percentualRepasse === '' ? null : Number(contrato.percentualRepasse),
          valor_hora: contrato.valorHora === '' ? null : Number(contrato.valorHora),
          valor_fixo_procedimento: contrato.valorFixoProcedimento === '' ? null : Number(contrato.valorFixoProcedimento),
          carga_horaria_mensal: contrato.cargaHorariaMensal === '' ? null : Number(contrato.cargaHorariaMensal),
          dia_pagamento: contrato.diaPagamento === '' ? null : Number(contrato.diaPagamento),
          status: contrato.status || 'ativo',
          observacoes: clean(contrato.observacoes),
        })
      if (contractError) throw contractError
    }

    if (documento && (clean(documento.tipo) || clean(documento.numero))) {
      const { error: documentError } = await supabase
        .from('clinica_profissional_documentos')
        .insert({
          tenant_id: tenantId,
          profissional_id: data.id,
          tipo: clean(documento.tipo) || 'documento',
          numero: clean(documento.numero),
          orgao_emissor: clean(documento.orgaoEmissor),
          emitido_em: documento.emitidoEm || null,
          validade_ate: documento.validadeAte || null,
          status: documento.status || 'valido',
          observacoes: clean(documento.observacoes),
        })
      if (documentError) throw documentError
    }
  } catch (detailError) {
    await supabase.from('clinica_profissionais').delete().eq('tenant_id', tenantId).eq('id', data.id)
    throw clinicRuntimeError(detailError)
  }

  return data
}

export async function atualizarProfissionalClinica({
  tenantId,
  unidadeId = null,
  profissionalId,
  profissional,
  contrato = null,
  documento = null,
}) {
  if (!tenantId || !profissionalId) throw new Error('Profissional inválido.')
  if (!clean(profissional?.nome)) throw new Error('Nome do profissional é obrigatório.')

  const { data, error } = await supabase
    .from('clinica_profissionais')
    .update({
      unidade_id: Object.prototype.hasOwnProperty.call(profissional, 'unidadeId') ? (profissional.unidadeId || null) : (unidadeId || null),
      nome: clean(profissional.nome),
      cpf: clean(profissional.cpf),
      rg: clean(profissional.rg),
      orgao_emissor_rg: clean(profissional.orgaoEmissorRg),
      data_nascimento: profissional.dataNascimento || null,
      telefone: clean(profissional.telefone),
      celular: clean(profissional.celular),
      email: clean(profissional.email),
      cep: clean(profissional.cep),
      logradouro: clean(profissional.logradouro),
      numero: clean(profissional.numero),
      complemento: clean(profissional.complemento),
      bairro: clean(profissional.bairro),
      cidade: clean(profissional.cidade),
      uf: clean(profissional.uf)?.toUpperCase(),
      chave_pix: clean(profissional.chavePix),
      banco: clean(profissional.banco),
      agencia: clean(profissional.agencia),
      conta: clean(profissional.conta),
      tipo_conta: clean(profissional.tipoConta),
      conselho: clean(profissional.conselho),
      codigo_conselho_ans: clean(profissional.codigoConselhoAns),
      numero_conselho: clean(profissional.numeroConselho),
      uf_conselho: clean(profissional.ufConselho)?.toUpperCase(),
      cbo: clean(profissional.cbo),
      especialidade: clean(profissional.especialidade),
      ...(Array.isArray(profissional.especialidadesAdicionais) ? { especialidades_adicionais: profissional.especialidadesAdicionais } : {}),
      codigo_prestador: clean(profissional.codigoPrestador),
      habilitado_tiss: profissional.supervisorId ? false : profissional.habilitadoTiss === true,
      supervisor_id: clean(profissional.supervisorId) || null,
      auth_user_id: clean(profissional.usuarioId) || null,
      ativo: profissional.ativo !== false,
      updated_at: new Date().toISOString(),
    })
    .eq('tenant_id', tenantId)
    .eq('id', profissionalId)
    .select('*')
    .single()
  if (error) {
    const message = String(error.message || '')
    if (message.includes('clinica_profissionais_tenant_auth_user_uidx')) {
      throw new Error('Este usuário do MedSync já está vinculado a outro profissional.')
    }
    throw clinicRuntimeError(error)
  }

  if (contrato?.vigenciaInicio) {
    const contractPayload = {
      unidade_id: Object.prototype.hasOwnProperty.call(contrato, 'unidadeId') ? (contrato.unidadeId || null) : (unidadeId || null),
      convenio_id: contrato.convenioId || null,
      numero_contrato: clean(contrato.numeroContrato),
      tipo_vinculo: contrato.tipoVinculo || 'prestacao_servico',
      forma_remuneracao: contrato.formaRemuneracao || 'salario',
      vigencia_inicio: contrato.vigenciaInicio,
      vigencia_fim: contrato.vigenciaFim || null,
      valor_salario: contrato.valorSalario === '' ? null : Number(contrato.valorSalario),
      percentual_repasse: contrato.percentualRepasse === '' ? null : Number(contrato.percentualRepasse),
      valor_hora: contrato.valorHora === '' ? null : Number(contrato.valorHora),
      valor_fixo_procedimento: contrato.valorFixoProcedimento === '' ? null : Number(contrato.valorFixoProcedimento),
      carga_horaria_mensal: contrato.cargaHorariaMensal === '' ? null : Number(contrato.cargaHorariaMensal),
      dia_pagamento: contrato.diaPagamento === '' ? null : Number(contrato.diaPagamento),
      status: contrato.status || 'ativo',
      observacoes: clean(contrato.observacoes),
      updated_at: new Date().toISOString(),
    }

    const contractId = clean(contrato.id)
    const contractQuery = contractId
      ? supabase.from('clinica_profissional_contratos').update(contractPayload)
          .eq('tenant_id', tenantId).eq('profissional_id', profissionalId).eq('id', contractId)
      : supabase.from('clinica_profissional_contratos').insert({
          tenant_id: tenantId,
          profissional_id: profissionalId,
          ...contractPayload,
        })
    const { error: contractError } = await contractQuery
    if (contractError) throw clinicRuntimeError(contractError)
  }

  if (documento && (clean(documento.tipo) || clean(documento.numero))) {
    const documentPayload = {
      tipo: clean(documento.tipo) || 'documento',
      numero: clean(documento.numero),
      orgao_emissor: clean(documento.orgaoEmissor),
      emitido_em: documento.emitidoEm || null,
      validade_ate: documento.validadeAte || null,
      status: documento.status || 'valido',
      observacoes: clean(documento.observacoes),
      updated_at: new Date().toISOString(),
    }

    const documentId = clean(documento.id)
    const documentQuery = documentId
      ? supabase.from('clinica_profissional_documentos').update(documentPayload)
          .eq('tenant_id', tenantId).eq('profissional_id', profissionalId).eq('id', documentId)
      : supabase.from('clinica_profissional_documentos').insert({
          tenant_id: tenantId,
          profissional_id: profissionalId,
          ...documentPayload,
        })
    const { error: documentError } = await documentQuery
    if (documentError) throw clinicRuntimeError(documentError)
  }

  return data
}

export async function salvarContratoProfissionalClinica({
  tenantId,
  profissionalId,
  unidadeId = null,
  contrato,
}) {
  if (!tenantId || !profissionalId) throw new Error('Profissional inválido.')
  if (!contrato?.vigenciaInicio) throw new Error('Informe o início da vigência do contrato.')

  const payload = {
    unidade_id: Object.prototype.hasOwnProperty.call(contrato, 'unidadeId')
      ? (contrato.unidadeId || null)
      : (unidadeId || null),
    convenio_id: contrato.convenioId || null,
    numero_contrato: clean(contrato.numeroContrato),
    tipo_vinculo: contrato.tipoVinculo || 'prestacao_servico',
    forma_remuneracao: contrato.formaRemuneracao || 'salario',
    vigencia_inicio: contrato.vigenciaInicio,
    vigencia_fim: contrato.vigenciaFim || null,
    valor_salario: contrato.valorSalario === '' ? null : Number(contrato.valorSalario),
    percentual_repasse: contrato.percentualRepasse === '' ? null : Number(contrato.percentualRepasse),
    valor_hora: contrato.valorHora === '' ? null : Number(contrato.valorHora),
    valor_fixo_procedimento: contrato.valorFixoProcedimento === '' ? null : Number(contrato.valorFixoProcedimento),
    carga_horaria_mensal: contrato.cargaHorariaMensal === '' ? null : Number(contrato.cargaHorariaMensal),
    dia_pagamento: contrato.diaPagamento === '' ? null : Number(contrato.diaPagamento),
    status: contrato.status || 'ativo',
    observacoes: clean(contrato.observacoes),
    updated_at: new Date().toISOString(),
  }

  let query
  if (clean(contrato.id)) {
    query = supabase
      .from('clinica_profissional_contratos')
      .update(payload)
      .eq('tenant_id', tenantId)
      .eq('profissional_id', profissionalId)
      .eq('id', contrato.id)
  } else {
    query = supabase
      .from('clinica_profissional_contratos')
      .insert({
        tenant_id: tenantId,
        profissional_id: profissionalId,
        ...payload,
      })
  }

  const { data, error } = await query.select('*').single()
  if (error) throw clinicRuntimeError(error)
  return data
}

export async function salvarDocumentoProfissionalClinica({ tenantId, profissionalId, documento }) {
  if (!tenantId || !profissionalId) throw new Error('Profissional inválido.')
  if (!clean(documento?.tipo)) throw new Error('Informe o tipo do documento.')

  const payload = {
    tipo: clean(documento.tipo),
    numero: clean(documento.numero),
    orgao_emissor: clean(documento.orgaoEmissor),
    emitido_em: documento.emitidoEm || null,
    validade_ate: documento.validadeAte || null,
    status: documento.status || 'valido',
    observacoes: clean(documento.observacoes),
    updated_at: new Date().toISOString(),
  }

  let query
  if (clean(documento.id)) {
    query = supabase
      .from('clinica_profissional_documentos')
      .update(payload)
      .eq('tenant_id', tenantId)
      .eq('profissional_id', profissionalId)
      .eq('id', documento.id)
  } else {
    query = supabase
      .from('clinica_profissional_documentos')
      .insert({
        tenant_id: tenantId,
        profissional_id: profissionalId,
        ...payload,
      })
  }

  const { data, error } = await query.select('*').single()
  if (error) throw clinicRuntimeError(error)
  return data
}

export async function listarCodigosCobrancaProfissionalClinica({ tenantId, profissionalId = null }) {
  if (!tenantId) return []
  let query = supabase
    .from('clinica_profissional_codigos_cobranca')
    .select('*,convenios(nome),unidades(nome)')
    .eq('tenant_id', tenantId)
    .eq('ativo', true)
    .order('tipo_agendamento')
    .order('created_at')
  if (profissionalId) query = query.eq('profissional_id', profissionalId)
  const { data, error } = await query
  if (error) throw clinicRuntimeError(error)
  return data || []
}

export async function salvarCodigoCobrancaProfissionalClinica({ tenantId, profissionalId, vinculo }) {
  if (!tenantId || !profissionalId) throw new Error('Selecione o profissional.')
  const codigo = clean(vinculo?.codigoTuss)
  const descricao = clean(vinculo?.descricao)
  if (!/^\d{8}$/.test(codigo || '')) throw new Error('Informe um código TUSS de 8 dígitos.')
  if (!descricao) throw new Error('Informe a descrição do procedimento.')
  if (!['consulta','retorno','terapia','exame','procedimento'].includes(vinculo?.tipoAgendamento)) {
    throw new Error('Tipo de agenda inválido.')
  }
  const payload = {
    tenant_id: tenantId,
    profissional_id: profissionalId,
    convenio_id: vinculo.convenioId || null,
    unidade_id: vinculo.unidadeId || null,
    tipo_agendamento: vinculo.tipoAgendamento,
    codigo_tabela: '22',
    codigo_tuss: codigo,
    descricao,
    codigo_cobranca_operadora: clean(vinculo.codigoOperadora),
    ativo: true,
    updated_at: new Date().toISOString(),
  }
  const query = vinculo.id
    ? supabase.from('clinica_profissional_codigos_cobranca').update(payload)
        .eq('tenant_id',tenantId).eq('profissional_id',profissionalId).eq('id',vinculo.id)
    : supabase.from('clinica_profissional_codigos_cobranca').insert(payload)
  const { data, error } = await query.select('*').single()
  if (error) {
    if (String(error.code) === '23505') throw new Error('Já existe um código ativo para este profissional, tipo de agenda, convênio e unidade.')
    throw clinicRuntimeError(error)
  }
  return data
}

export async function desativarCodigoCobrancaProfissionalClinica({ tenantId, profissionalId, vinculoId }) {
  const { data, error } = await supabase
    .from('clinica_profissional_codigos_cobranca')
    .update({ ativo: false, updated_at: new Date().toISOString() })
    .eq('id', vinculoId)
    .eq('tenant_id', tenantId)
    .eq('profissional_id', profissionalId)
    .select('id')
  if (error) throw clinicRuntimeError(error)
  if (!data?.length) throw new Error('Vínculo de cobrança não localizado.')
}

export async function listarAgendaClinica({ tenantId, unidadeId = null, inicio = null, fim = null }) {
  if (!tenantId) return []
  let query = supabase
    .from('clinica_agenda')
    .select('*,clinica_pacientes(nome,cpf),clinica_profissionais(id,nome,supervisor_id),convenios(nome),unidades(nome),clinica_salas(nome,codigo)')
    .eq('tenant_id', tenantId)
    .order('inicio', { ascending: true })
  if (unidadeId) query = query.eq('unidade_id', unidadeId)
  if (inicio) query = query.gte('inicio', inicio)
  if (fim) query = query.lt('inicio', fim)
  const rows = await listarPaginasClinica(query)
  const supervisorIds = [...new Set(rows.map((row) => row.clinica_profissionais?.supervisor_id).filter(Boolean))]
  if (!supervisorIds.length) return rows
  const { data: supervisors, error: supervisorError } = await supabase
    .from('clinica_profissionais')
    .select('id,nome')
    .eq('tenant_id', tenantId)
    .in('id', supervisorIds)
  if (supervisorError) throw clinicRuntimeError(supervisorError)
  const supervisorById = new Map((supervisors || []).map((item) => [item.id, item]))
  return rows.map((row) => ({
    ...row,
    clinica_profissionais: row.clinica_profissionais
      ? { ...row.clinica_profissionais, supervisor: supervisorById.get(row.clinica_profissionais.supervisor_id) || null }
      : row.clinica_profissionais,
  }))
}


const TIPOS_TISS_SADT_AGENDA = new Set(['01','02','03','04','08','09','10','13','23'])

function tipoTissPadraoAgendamento(tipo) {
  if (tipo === 'terapia') return '03'
  if (tipo === 'exame') return '23'
  return ''
}

function validarCabecalhoTissAntesDeAgendar(payload) {
  if (!payload?.convenioId) return
  if (!['0','1','2','9'].includes(String(payload.tissIndicadorAcidente || '9'))) {
    throw new Error('Informe o indicador de acidente TISS no agendamento.')
  }
  if (!['01','02','04','05'].includes(String(payload.tissRegimeAtendimento || '01'))) {
    throw new Error('Informe o regime de atendimento TISS no agendamento.')
  }

  const sessoes = payload.modoAgendamento === 'personalizado'
    ? payload.sessoesPersonalizadas
    : [{ tipo: payload.tipo, tissTipoAtendimento: payload.tissTipoAtendimento, tissTipoConsulta: payload.tissTipoConsulta }]
  if (!Array.isArray(sessoes) || sessoes.length === 0) {
    throw new Error('Informe as sessões do agendamento.')
  }
  sessoes.forEach((sessao, index) => {
    const tipo = sessao.tipo || 'consulta'
    if (['consulta','retorno'].includes(tipo)) {
      const tipoConsulta = String(sessao.tissTipoConsulta || payload.tissTipoConsulta || '')
      if (!['1','2','3','4'].includes(tipoConsulta)) {
        throw new Error('Selecione o tipo de consulta TISS para a sessão ' + (index + 1) + '.')
      }
    } else {
      const tipoAtendimento = String(sessao.tissTipoAtendimento || tipoTissPadraoAgendamento(tipo) || payload.tissTipoAtendimento || '')
      if (!TIPOS_TISS_SADT_AGENDA.has(tipoAtendimento)) {
        throw new Error('Selecione o tipo de atendimento TISS para a sessão ' + (index + 1) + '.')
      }
    }
  })
}

async function salvarCabecalhoTissAgendamentosCriados({ tenantId, payload, resultado }) {
  const temEspecialidade = Boolean(payload.cboAtendimento || payload.sessoesPersonalizadas?.some((sessao) => sessao.cboAtendimento))
  if (!payload.convenioId && !temEspecialidade) return resultado

  const agendamentos = Array.isArray(resultado?.agendamentos)
    ? resultado.agendamentos
    : Array.isArray(resultado) ? resultado : resultado?.id ? [resultado] : []
  if (!agendamentos.length || agendamentos.some((agenda) => !agenda?.id)) {
    throw new Error('As sessões foram criadas, mas o retorno não permitiu gravar o cabeçalho TISS. Confira a agenda antes de repetir o cadastro.')
  }

  const linhas = agendamentos.map((agenda, index) => {
    const dadosSessao = payload.modoAgendamento === 'personalizado'
      ? payload.sessoesPersonalizadas[index]
      : null
    const tipo = agenda.tipo || dadosSessao?.tipo || payload.tipo || 'consulta'
    return {
      id: agenda.id,
      ...(dadosSessao ? { cbo_atendimento: dadosSessao.cboAtendimento || null, regra_cbo_id: dadosSessao.regraCboId || null } : { cbo_atendimento: payload.cboAtendimento || null, regra_cbo_id: payload.regraCboId || null }),
      indicador_acidente: String(payload.tissIndicadorAcidente || '9'),
      regime_atendimento: String(payload.tissRegimeAtendimento || '01'),
      tipo_atendimento: ['consulta','retorno'].includes(tipo)
        ? null
        : String(dadosSessao?.tissTipoAtendimento || tipoTissPadraoAgendamento(tipo) || payload.tissTipoAtendimento || ''),
      tipo_consulta: ['consulta','retorno'].includes(tipo)
        ? String(dadosSessao?.tissTipoConsulta || payload.tissTipoConsulta || '') : null,
    }
  })

  const { data, error } = await supabase.rpc('clinica_definir_cabecalho_tiss_agendamentos', {
    p_tenant_id: tenantId,
    p_agendamentos: linhas,
  })
  if (error || Number(data?.quantidade) !== linhas.length) {
    throw new Error(
      'As sessões foram criadas, mas o cabeçalho TISS não pôde ser salvo. '
      + 'Confira os agendamentos antes de tentar novamente. '
      + (error ? clinicRuntimeError(error).message : 'Quantidade de cabeçalhos divergente.')
    )
  }
  return resultado
}

export async function definirEspecialidadeAgendaClinica({ tenantId, agendaId, cbo, regraCboId = null }) {
  if (!tenantId || !agendaId || !/^\d{6}$/.test(String(cbo || ''))) throw new Error('Selecione a especialidade do atendimento.')
  const { data, error } = await supabase.from('clinica_agenda')
    .update({ cbo_atendimento: cbo, codigo_convenio_cbo_id: regraCboId || null, updated_at: new Date().toISOString() })
    .eq('tenant_id', tenantId).eq('id', agendaId)
    .in('status', ['agendado', 'confirmado']).is('checkin_em', null).is('atendido_em', null)
    .select('*').single()
  if (error) throw clinicRuntimeError(error)
  return data
}

export async function criarAgendamentoClinica({ tenantId, unidadeId = null, payload }) {
  if (!tenantId || !payload?.pacienteId) {
    throw new Error('Paciente e organização são obrigatórios.')
  }
  if (!unidadeId) {
    throw new Error('Selecione a unidade do atendimento antes de agendar.')
  }

  validarCabecalhoTissAntesDeAgendar(payload)

  if (payload.modoAgendamento === 'personalizado') {
    const sessoes = construirSessoesPersonalizadas(payload.sessoesPersonalizadas)
    const { data, error } = await supabase.rpc('clinica_criar_agendamentos_personalizados', {
      p_tenant_id: tenantId,
      p_unidade_id: unidadeId,
      p_paciente_id: payload.pacienteId,
      p_beneficiario_id: payload.beneficiarioId || null,
      p_convenio_id: payload.convenioId || null,
      p_sessoes: sessoes,
    })
    if (error) {
      const message = String(error.message || '')
      if (message.includes('CONFLITO_AGENDA_')) {
        throw new Error('O paciente, especialista ou sala possui conflito em uma das sessões. Nenhuma sessão foi criada. ' + message)
      }
      if (message.includes('PROFISSIONAL_FORA_DA_ESCALA')) {
        throw new Error('Uma das sessões está fora da escala do especialista. Nenhuma sessão foi criada.')
      }
      if (message.includes('SESSOES_DEVEM_SER_DO_MESMO_MES')) {
        throw new Error('As sessões devem pertencer ao mesmo mês.')
      }
      throw clinicRuntimeError(error)
    }
    return salvarCabecalhoTissAgendamentosCriados({ tenantId, payload, resultado: data })
  }

  if (!payload?.inicio) {
    throw new Error('Informe a data e o horário inicial.')
  }

  if (payload.recorrencia === 'datas_mes') {
    if (payload.encaixe) throw new Error('Agendamento com várias datas não permite encaixe.')
    if (!payload.profissionalId) throw new Error('Selecione o profissional para as sessões do mês.')
    const inicio = new Date(payload.inicio)
    const fim = new Date(payload.fim)
    const duracaoMinutos = Math.round((fim.getTime() - inicio.getTime()) / 60000)
    if (!Number.isFinite(duracaoMinutos) || duracaoMinutos < 5 || duracaoMinutos > 480) {
      throw new Error('Duração inválida para os agendamentos.')
    }
    const horarios = construirDatasMesmoMes(payload.inicio, payload.datasMes)
    const { data, error } = await supabase.rpc('clinica_criar_agendamentos_multiplas_datas', {
      p_tenant_id: tenantId,
      p_unidade_id: unidadeId,
      p_paciente_id: payload.pacienteId,
      p_beneficiario_id: payload.beneficiarioId || null,
      p_profissional_id: payload.profissionalId,
      p_convenio_id: payload.convenioId || null,
      p_datas: horarios,
      p_duracao_minutos: duracaoMinutos,
      p_tipo: payload.tipo || 'consulta',
      p_observacao: clean(payload.observacao),
      p_sala_id: payload.salaId || null,
    })
    if (error) {
      const message = String(error.message || '')
      if (message.includes('CONFLITO_AGENDA_')) throw new Error('Conflito de horário para paciente, profissional ou sala em uma das datas selecionadas. Nenhuma sessão foi criada.')
      if (message.includes('PROFISSIONAL_FORA_DA_ESCALA')) throw new Error('Uma das datas está fora da escala cadastrada do profissional. Nenhuma sessão foi criada.')
      throw clinicRuntimeError(error)
    }
    return salvarCabecalhoTissAgendamentosCriados({ tenantId, payload, resultado: data })
  }

  const repeticoes = Math.max(1, Math.min(52, Number(payload.repeticoes || 1)))
  const intervaloDias = payload.recorrencia === 'quinzenal'
    ? 14
    : payload.recorrencia === 'semanal'
      ? 7
      : 0

  const encaixe = Boolean(payload.encaixe)
  if (encaixe && !clean(payload.motivoEncaixe)) throw new Error('Informe o motivo do encaixe.')
  if (encaixe && repeticoes > 1) throw new Error('Encaixe não pode ser criado como recorrência.')

  const recurring = repeticoes > 1 && intervaloDias > 0
  const comSala = Boolean(payload.salaId)
  const rpc = encaixe
    ? (comSala ? 'clinica_criar_agendamento_encaixe_com_sala' : 'clinica_criar_agendamento_encaixe')
    : recurring
      ? (comSala ? 'clinica_criar_agendamentos_recorrentes_com_sala' : 'clinica_criar_agendamentos_recorrentes')
      : (comSala ? 'clinica_criar_agendamento_com_sala' : 'clinica_criar_agendamento')
  const args = {
    p_tenant_id: tenantId,
    p_unidade_id: unidadeId || null,
    p_paciente_id: payload.pacienteId,
    p_beneficiario_id: payload.beneficiarioId || null,
    p_profissional_id: payload.profissionalId || null,
    p_convenio_id: payload.convenioId || null,
    p_inicio: payload.inicio,
    p_fim: payload.fim || null,
    p_tipo: payload.tipo || 'consulta',
    p_observacao: clean(payload.observacao),
    ...(encaixe ? { p_motivo_encaixe: clean(payload.motivoEncaixe) } : {}),
    ...(recurring ? {
      p_repeticoes: repeticoes,
      p_intervalo_dias: intervaloDias,
    } : {}),
    ...(comSala ? { p_sala_id: payload.salaId } : {}),
  }

  const { data, error } = await supabase.rpc(rpc, args)

  if (error) {
    const message = String(error.message || '')
    if (message.includes('MOTIVO_ENCAIXE_OBRIGATORIO')) {
      throw new Error('Informe o motivo do encaixe.')
    }
    if (message.includes('PROFISSIONAL_ENCAIXE_OBRIGATORIO')) {
      throw new Error('Selecione o profissional para realizar o encaixe.')
    }
    if (message.includes('CONFLITO_AGENDA_PROFISSIONAL')) {
      throw new Error('Conflito de agenda: o profissional já possui outro agendamento em uma das datas solicitadas.')
    }
    if (message.includes('CONFLITO_AGENDA_PACIENTE')) {
      throw new Error('Conflito de agenda: o paciente já possui outro agendamento em uma das datas solicitadas.')
    }
    if (message.includes('CONFLITO_AGENDA_SALA')) {
      throw new Error('Conflito de sala: a sala já está ocupada nesse horário ou em uma ocorrência da recorrência.')
    }
    if (message.includes('SALA_OBRIGATORIA_NESTA_OPERACAO')) {
      throw new Error('Selecione uma sala válida para este agendamento.')
    }
    if (message.includes('PROFISSIONAL_INDISPONIVEL_EXCECAO')) {
      throw new Error('O profissional está indisponível nesse período por bloqueio, férias, folga ou outra exceção da agenda.')
    }
    if (message.includes('PROFISSIONAL_FORA_DA_ESCALA')) {
      throw new Error('O horário solicitado está fora da escala cadastrada para o profissional.')
    }
    if (message.includes('REPETICOES_AGENDA_INVALIDAS') || message.includes('INTERVALO_RECORRENCIA_INVALIDO')) {
      throw new Error('Configuração de recorrência inválida.')
    }
    throw clinicRuntimeError(error)
  }
  return salvarCabecalhoTissAgendamentosCriados({ tenantId, payload, resultado: data })
}

export async function atualizarStatusAgendaClinica({ tenantId, id, status, motivoCancelamento = null }) {
  const statusPermitidos = new Set(['agendado', 'confirmado', 'presente', 'atendido', 'cancelado', 'faltou'])
  if (!statusPermitidos.has(status)) throw new Error('Status de agenda inválido.')

  const agora = new Date().toISOString()
  const patch = {
    status,
    updated_at: agora,
  }

  if (status === 'confirmado') patch.confirmado_em = agora
  if (status === 'presente') patch.checkin_em = agora
  if (status === 'atendido') patch.atendido_em = agora
  if (status === 'cancelado') {
    if (!clean(motivoCancelamento)) throw new Error('Informe o motivo do cancelamento.')
    const { data: authData } = await supabase.auth.getUser()
    patch.cancelado_em = agora
    patch.motivo_cancelamento = clean(motivoCancelamento)
    patch.cancelado_por = authData?.user?.id || null
  }

  const { error } = await supabase
    .from('clinica_agenda')
    .update(patch)
    .eq('id', id)
    .eq('tenant_id', tenantId)

  if (error) {
    const message = String(error.message || '')
    if (message.includes('REALIZE_CHECKIN_ANTES_DE_CONCLUIR')) {
      throw new Error('Realize o check-in para abrir o atendimento antes de concluir a sessão.')
    }
    if (message.includes('ATENDIMENTO_JA_FECHADO_REVISAR_FATURAMENTO')) {
      throw new Error('O atendimento já está encerrado. Confira o lançamento no faturamento antes de concluir esta agenda.')
    }
    throw clinicRuntimeError(error)
  }

  // A conclusão da sessão na agenda também prepara a guia de faturamento.
  // A guia permanece em rascunho, aguardando validação TISS e autorização.
  // O encerramento assistencial formal continua sendo feito no prontuário.
  if (status === 'atendido') {
    const { data: atendimento, error: atendimentoError } = await supabase
      .from('clinica_atendimentos')
      .select('id')
      .eq('tenant_id', tenantId)
      .eq('agenda_id', id)
      .maybeSingle()

    if (atendimentoError || !atendimento?.id) {
      return {
        status,
        faturamentoErro: 'Sessão concluída, mas o atendimento não foi localizado para preparar a guia TISS.',
      }
    }

    const { data: guia, error: guiaError } = await supabase.rpc('clinica_garantir_guia_faturamento', {
      p_tenant_id: tenantId,
      p_atendimento_id: atendimento.id,
    })

    if (guiaError || !guia?.id) {
      return {
        status,
        faturamentoErro: `Sessão concluída, mas a guia TISS não foi preparada: ${clinicRuntimeError(guiaError || new Error('Guia não retornada')).message}`,
      }
    }

    return { status, guiaId: guia.id, guiaStatus: guia.status }
  }

  return { status }
}

export async function checkinAgendaClinica({ tenantId, agendaId }) {
  if (!tenantId || !agendaId) throw new Error('Agendamento inválido.')

  const { data, error } = await supabase.rpc('clinica_checkin_agenda', {
    p_tenant_id: tenantId,
    p_agenda_id: agendaId,
  })

  if (error) throw clinicRuntimeError(error)
  return data
}

export async function listarAtendimentosClinica({ tenantId, unidadeId = null, profissionalId = null }) {
  if (!tenantId) return []
  let query = supabase
    .from('clinica_atendimentos')
    .select('*,clinica_pacientes(nome,numero_prontuario),clinica_beneficiarios(numero_carteira,plano),clinica_profissionais(nome,cbo,conselho,numero_conselho,especialidade),convenios(nome)')
    .eq('tenant_id', tenantId)
    .order('data_entrada', { ascending: false })
  if (unidadeId) query = query.eq('unidade_id', unidadeId)
  if (profissionalId) query = query.eq('profissional_id', profissionalId)
  return listarPaginasClinica(query)
}

export async function atualizarStatusAtendimentoClinica({ tenantId, atendimentoId, status }) {
  if (!tenantId || !atendimentoId) throw new Error('Atendimento inválido.')
  if (!['aberto', 'em_atendimento', 'aguardando_autorizacao'].includes(status)) {
    throw new Error('Transição de atendimento inválida.')
  }

  const { data, error } = await supabase
    .from('clinica_atendimentos')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('tenant_id', tenantId)
    .eq('id', atendimentoId)
    .select('*')
    .single()

  if (error) {
    if (String(error.code || '') === '42501' || String(error.message || '').toLowerCase().includes('row-level security')) {
      throw new Error('Este atendimento não pertence ao especialista logado.')
    }
    throw clinicRuntimeError(error)
  }
  return data
}

export async function abrirAtendimentoClinica({ tenantId, unidadeId = null, payload }) {
  if (!payload?.pacienteId) throw new Error('Selecione o paciente.')
  if (!payload?.beneficiarioId) throw new Error('Selecione o convênio/carteirinha do beneficiário.')
  if (!payload?.profissionalId) throw new Error('Selecione o profissional executante.')

  const tipoAtendimento = clean(payload?.tipoAtendimento) || 'ambulatorial'
  const tipoGuiaTiss = clean(payload?.tipoGuiaTiss) || 'SP_SADT'
  const tipoCobranca = clean(payload?.tipoCobranca) || (tipoGuiaTiss === 'CONSULTA' ? 'consulta' : 'procedimento')
  const tissTipoAtendimento = clean(payload?.tissTipoAtendimento)
  const tissIndicadorAcidente = clean(payload?.tissIndicadorAcidente)
  const tissTipoConsulta = clean(payload?.tissTipoConsulta)
  const tissMotivoEncerramento = clean(payload?.tissMotivoEncerramento)
  const tissCoberturaEspecial = clean(payload?.tissCoberturaEspecial)
  const tissRegimeAtendimento = clean(payload?.tissRegimeAtendimento)
  const tissSaudeOcupacional = clean(payload?.tissSaudeOcupacional)
  const atendimentoRn = clean(payload?.atendimentoRn)

  if (tipoAtendimento !== 'ambulatorial') {
    throw new Error('O MedSync Clínica aceita somente atendimentos ambulatoriais.')
  }
  if (!['CONSULTA', 'SP_SADT', 'HONORARIO_INDIVIDUAL'].includes(tipoGuiaTiss)) {
    throw new Error('Tipo de guia não permitido no produto Clínica.')
  }
  if (!['consulta','retorno','terapia','exame','procedimento'].includes(tipoCobranca)) {
    throw new Error('Tipo operacional/cobrança inválido.')
  }
  if (tissTipoAtendimento && !['01','02','03','04','08','09','10','13','23'].includes(tissTipoAtendimento)) {
    throw new Error('Tipo de Atendimento TISS inválido.')
  }
  if (tipoGuiaTiss === 'SP_SADT' && !tissTipoAtendimento) {
    throw new Error('Selecione o Tipo de Atendimento TISS.')
  }

  if (tissIndicadorAcidente && !['0','1','2','9'].includes(tissIndicadorAcidente)) {
    throw new Error('Indicação de Acidente TISS inválida.')
  }
  if (['CONSULTA', 'SP_SADT'].includes(tipoGuiaTiss) && !tissIndicadorAcidente) {
    throw new Error('Selecione a Indicação de Acidente TISS.')
  }

  if (tissTipoConsulta && !['1','2','3','4'].includes(tissTipoConsulta)) {
    throw new Error('Tipo de Consulta TISS inválido.')
  }
  if (tipoGuiaTiss === 'CONSULTA' && !tissTipoConsulta) {
    throw new Error('Selecione o Tipo de Consulta TISS.')
  }

  if (tissRegimeAtendimento && !['01','02','04','05'].includes(tissRegimeAtendimento)) {
    throw new Error('Regime de Atendimento TISS inválido para a Clínica ambulatorial.')
  }
  if (['CONSULTA', 'SP_SADT'].includes(tipoGuiaTiss) && !tissRegimeAtendimento) {
    throw new Error('Selecione um Regime de Atendimento compatível com a Clínica ambulatorial.')
  }
  if (!['S','N'].includes(atendimentoRn)) {
    throw new Error('Informe se o atendimento é para recém-nascido.')
  }

  const { data: beneficio, error: beneficioError } = await supabase
    .from('clinica_beneficiarios')
    .select('id,convenio_id,paciente_id')
    .eq('id', payload.beneficiarioId)
    .eq('tenant_id', tenantId)
    .eq('paciente_id', payload.pacienteId)
    .single()
  if (beneficioError) throw beneficioError

  const { data, error } = await supabase
    .from('clinica_atendimentos')
    .insert({
      tenant_id: tenantId,
      unidade_id: unidadeId || null,
      paciente_id: payload.pacienteId,
      beneficiario_id: payload.beneficiarioId,
      convenio_id: beneficio.convenio_id,
      profissional_id: payload.profissionalId,
      tipo_atendimento: tipoAtendimento,
      tipo_cobranca: tipoCobranca,
      tipo_guia_tiss: tipoGuiaTiss,
      carater_atendimento: payload.caraterAtendimento || 'ELETIVO',
      indicacao_clinica: clean(payload.indicacaoClinica),
      tiss_tipo_atendimento: tissTipoAtendimento,
      tiss_indicador_acidente: tissIndicadorAcidente,
      tiss_tipo_consulta: tissTipoConsulta,
      tiss_motivo_encerramento: tissMotivoEncerramento,
      tiss_cobertura_especial: tissCoberturaEspecial,
      tiss_regime_atendimento: tissRegimeAtendimento,
      tiss_saude_ocupacional: tissSaudeOcupacional,
      atendimento_rn: atendimentoRn === 'S',
      status: 'aberto',
    })
    .select('*')
    .single()
  if (error) {
    if (String(error.code || '') === '42501' || String(error.message || '').toLowerCase().includes('row-level security')) {
      throw new Error('O especialista logado só pode abrir ou alterar atendimentos vinculados ao próprio cadastro profissional.')
    }
    throw clinicRuntimeError(error)
  }
  return data
}

async function resolverVersaoTiss({ tenantId, convenioId, dataReferencia = null }) {
  if (!tenantId || !convenioId) {
    throw new Error('Convênio e organização são obrigatórios para resolver a versão TISS.')
  }

  const { data, error } = await supabase.rpc('clinica_resolver_versao_tiss', {
    p_tenant_id: tenantId,
    p_convenio_id: convenioId,
    p_data: dataReferencia || new Date().toISOString().slice(0, 10),
  })

  if (error) throw clinicRuntimeError(error)
  const versao = normalizarVersaoTiss(data?.versao_tiss)
  if (!versao) {
    throw new Error('Este convênio não possui uma versão TISS vigente configurada para a data do atendimento.')
  }
  return versao
}

export async function atualizarDadosTissAtendimentoClinica({
  tenantId,
  atendimentoId,
  dados = {},
}) {
  if (!tenantId || !atendimentoId) throw new Error('Atendimento inválido.')

  const payload = {
    tiss_tipo_atendimento: clean(dados.tissTipoAtendimento),
    tiss_indicador_acidente: clean(dados.tissIndicadorAcidente),
    tiss_tipo_consulta: clean(dados.tissTipoConsulta),
    tiss_motivo_encerramento: clean(dados.tissMotivoEncerramento),
    tiss_cobertura_especial: clean(dados.tissCoberturaEspecial),
    tiss_regime_atendimento: clean(dados.tissRegimeAtendimento),
    tiss_saude_ocupacional: clean(dados.tissSaudeOcupacional),
    atendimento_rn: clean(dados.atendimentoRn) === 'S',
    updated_at: new Date().toISOString(),
  }

  const { data, error } = await supabase
    .from('clinica_atendimentos')
    .update(payload)
    .eq('tenant_id', tenantId)
    .eq('id', atendimentoId)
    .select('*')
    .single()

  if (error) throw clinicRuntimeError(error)
  return data
}

export async function encerrarAtendimentoClinica({ tenantId, atendimentoId }) {
  if (!tenantId || !atendimentoId) throw new Error('Atendimento inválido.')
  const { data, error } = await supabase
    .from('clinica_atendimentos')
    .update({
      status: 'encerrado',
      data_saida: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('tenant_id', tenantId)
    .eq('id', atendimentoId)
    .select('*')
    .single()
  if (error) throw clinicRuntimeError(error)
  return data
}

export async function gerarGuiaRascunhoClinica({ tenantId, atendimentoId }) {
  const { data: atendimento, error: atdError } = await supabase
    .from('clinica_atendimentos')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('id', atendimentoId)
    .single()
  if (atdError) throw atdError

  const { data: existente, error: existenteError } = await supabase
    .from('clinica_guias_tiss')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('atendimento_id', atendimento.id)
    .eq('tipo_guia', atendimento.tipo_guia_tiss)
    .maybeSingle()
  if (existenteError) throw clinicRuntimeError(existenteError)

  if (existente && !['rascunho', 'pendencia'].includes(existente.status)) {
    return existente
  }

  const versaoTiss = await resolverVersaoTiss({
    tenantId,
    convenioId: atendimento.convenio_id,
    dataReferencia: String(atendimento.data_entrada || '').slice(0, 10) || null,
  })
  const codigoCobranca = await resolverCodigoCobrancaConvenioClinica({
    tenantId,
    convenioId: atendimento.convenio_id,
    unidadeId: atendimento.unidade_id || null,
    tipoCobranca: atendimento.tipo_cobranca || (atendimento.tipo_guia_tiss === 'CONSULTA' ? 'consulta' : 'procedimento'),
  })
  const camposCobranca = codigoCobranca ? {
    tipoCobranca: codigoCobranca.tipo_cobranca,
    codigoCobrancaOperadora: codigoCobranca.codigo_cobranca,
    codigoTabelaCobranca: codigoCobranca.codigo_tabela_tuss || '22',
    codigoTussCobranca: codigoCobranca.codigo_tuss || null,
    descricaoCobranca: codigoCobranca.descricao || null,
  } : {
    tipoCobranca: atendimento.tipo_cobranca || null,
  }

  let data
  let error
  if (existente) {
    const result = await supabase
      .from('clinica_guias_tiss')
      .update({
        unidade_id: atendimento.unidade_id,
        paciente_id: atendimento.paciente_id,
        beneficiario_id: atendimento.beneficiario_id,
        convenio_id: atendimento.convenio_id,
        profissional_id: atendimento.profissional_id,
        versao_tiss: versaoTiss,
        campos_tiss: {
          ...(existente.campos_tiss || {}),
          caraterAtendimento: atendimento.carater_atendimento,
          indicacaoClinica: atendimento.indicacao_clinica || null,
          tipoAtendimento: atendimento.tiss_tipo_atendimento || null,
          indicadorAcidente: atendimento.tiss_indicador_acidente || null,
          tipoConsulta: atendimento.tiss_tipo_consulta || null,
          motivoEncerramento: atendimento.tiss_motivo_encerramento || null,
          coberturaEspecial: atendimento.tiss_cobertura_especial || null,
          regimeAtendimento: atendimento.tiss_regime_atendimento || null,
          saudeOcupacional: atendimento.tiss_saude_ocupacional || null,
          atendimentoRN: atendimento.atendimento_rn ? 'S' : 'N',
          ...camposCobranca,
        },
        updated_at: new Date().toISOString(),
      })
      .eq('tenant_id', tenantId)
      .eq('id', existente.id)
      .select('*')
      .single()
    data = result.data
    error = result.error
  } else {
    const result = await supabase
      .from('clinica_guias_tiss')
      .insert({
        tenant_id: tenantId,
        unidade_id: atendimento.unidade_id,
        atendimento_id: atendimento.id,
        paciente_id: atendimento.paciente_id,
        beneficiario_id: atendimento.beneficiario_id,
        convenio_id: atendimento.convenio_id,
        profissional_id: atendimento.profissional_id,
        tipo_guia: atendimento.tipo_guia_tiss,
        versao_tiss: versaoTiss,
        status: 'rascunho',
        campos_tiss: {
          caraterAtendimento: atendimento.carater_atendimento,
          indicacaoClinica: atendimento.indicacao_clinica || null,
          tipoAtendimento: atendimento.tiss_tipo_atendimento || null,
          indicadorAcidente: atendimento.tiss_indicador_acidente || null,
          tipoConsulta: atendimento.tiss_tipo_consulta || null,
          motivoEncerramento: atendimento.tiss_motivo_encerramento || null,
          coberturaEspecial: atendimento.tiss_cobertura_especial || null,
          regimeAtendimento: atendimento.tiss_regime_atendimento || null,
          saudeOcupacional: atendimento.tiss_saude_ocupacional || null,
          atendimentoRN: atendimento.atendimento_rn ? 'S' : 'N',
          ...camposCobranca,
        },
      })
      .select('*')
      .single()
    data = result.data
    error = result.error
  }
  if (error) throw clinicRuntimeError(error)

  return data
}

export async function listarGuiasClinica({
  tenantId,
  unidadeId = null,
  somenteDisponiveisParaLote = false,
  somenteFaturamentoAberto = false,
  pacienteId = null,
}) {
  if (!tenantId) return []
  let query = supabase
    .from('clinica_tiss_fila_faturamento')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false })
  if (unidadeId) query = query.eq('unidade_id', unidadeId)
  if (pacienteId) query = query.eq('paciente_id',pacienteId)
  if (somenteDisponiveisParaLote) {
    query = query.eq('status', 'pronta_envio')
  } else if (somenteFaturamentoAberto) {
    query = query.in('status', ['rascunho', 'pendencia', 'pronta_envio'])
  }
  const guias = await listarPaginasClinica(query)
  if (!somenteDisponiveisParaLote || !guias.length) return guias

  const lotesAtivos = await listarPaginasClinica(supabase
    .from('clinica_lotes_tiss')
    .select('id')
    .eq('tenant_id', tenantId)
    .in('status', ['rascunho', 'pronto_envio', 'enviado', 'protocolado', 'processado']))

  const loteIds = lotesAtivos.map(lote => lote.id).filter(Boolean)
  if (!loteIds.length) return guias

  const vinculos = []
  for (let offset = 0; offset < loteIds.length; offset += 100) {
    const page = await listarPaginasClinica(supabase
      .from('clinica_lote_guias')
      .select('id,guia_id')
      .eq('tenant_id', tenantId)
      .in('lote_id', loteIds.slice(offset, offset + 100)))
    vinculos.push(...page)
  }

  const guiasEmLoteAtivo = new Set((vinculos || []).map((vinculo) => vinculo.guia_id).filter(Boolean))
  return guias.filter((guia) => !guiasEmLoteAtivo.has(guia.id))
}

export async function listarItensGuiaClinica({ tenantId, guiaId }) {
  const { data, error } = await supabase
    .from('clinica_guia_itens')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('guia_id', guiaId)
    .order('sequencia')
  if (error) throw clinicRuntimeError(error)
  return data || []
}

export async function adicionarItemGuiaClinica({ tenantId, guiaId, item }) {
  if (!clean(item?.codigoProcedimento)) throw new Error('Informe o código TUSS/procedimento.')

  const quantidade = Number(item.quantidade || 1)
  if (!Number.isFinite(quantidade) || quantidade <= 0) {
    throw new Error('Informe uma quantidade maior que zero.')
  }

  const fator = Number(item.reducaoAcrescimo || 1)
  if (!Number.isFinite(fator) || fator <= 0) {
    throw new Error('Informe um fator de redução/acréscimo maior que zero.')
  }

  let dataExecucao = null
  if (item.dataExecucao) {
    const parsed = new Date(item.dataExecucao)
    if (Number.isNaN(parsed.getTime())) throw new Error('Data/hora de execução inválida.')
    dataExecucao = parsed.toISOString()
  }

  const codigoTabela = clean(item.codigoTabela) || '22'
  let data
  let error

  if ([18, 19, 20].includes(Number(codigoTabela))) {
    const unidadeMedida = clean(item.unidadeMedida)
    if (!clean(item.codigoDespesa)) throw new Error('Selecione a categoria TISS da outra despesa.')
    if (!unidadeMedida) throw new Error('Selecione a unidade de medida TISS da despesa.')

    void ({ data, error } = await supabase.rpc('clinica_lancar_outra_despesa_guia_tiss_completa', {
      p_tenant_id: tenantId,
      p_guia_id: guiaId,
      p_tabela_tuss: Number(codigoTabela),
      p_codigo_tuss: clean(item.codigoProcedimento),
      p_codigo_despesa: clean(item.codigoDespesa),
      p_descricao: clean(item.descricao),
      p_data_execucao: dataExecucao,
      p_quantidade: quantidade,
      p_unidade_medida: unidadeMedida,
      p_reducao_acrescimo: fator,
      p_hora_final: clean(item.horaFinal) || null,
      p_registro_anvisa: clean(item.registroAnvisa) || null,
      p_referencia_fabricante: clean(item.referenciaFabricante) || null,
      p_autorizacao_funcionamento: clean(item.autorizacaoFuncionamento) || null,
    }))
  } else {
    void ({ data, error } = await supabase.rpc('clinica_lancar_item_guia_tiss_completo', {
      p_tenant_id: tenantId,
      p_guia_id: guiaId,
      p_codigo_tabela: codigoTabela,
      p_codigo_procedimento: clean(item.codigoProcedimento),
      p_descricao: clean(item.descricao),
      p_data_execucao: dataExecucao,
      p_quantidade: quantidade,
      p_profissional_id: item.profissionalId || null,
      p_cbo: clean(item.cbo),
      p_via_acesso: clean(item.viaAcesso) || null,
      p_tecnica_utilizada: clean(item.tecnicaUtilizada) || null,
      p_reducao_acrescimo: fator,
      p_hora_final: clean(item.horaFinal) || null,
      p_grau_participacao: clean(item.grauParticipacao) || null,
    }))
  }

  if (error) {
    const message = String(error.message || '')
    if (message.includes('OUTRA_DESPESA_EXIGE_GUIA_SP_SADT')) {
      throw new Error('Outras despesas só podem ser lançadas em guia SP/SADT.')
    }
    if (message.includes('SEM_PRECO_CONTRATADO_VIGENTE')) {
      throw new Error('Sem preço contratado vigente para este item. Configure a tabela comercial do convênio antes do lançamento.')
    }
    if (message.includes('UNIDADE_MEDIDA_TISS60_INVALIDA')) {
      throw new Error('Unidade de medida TISS inválida.')
    }
    if (message.includes('FATOR_REDUCAO_ACRESCIMO_INVALIDO')) {
      throw new Error('Fator de redução/acréscimo TISS inválido.')
    }
    if (message.includes('HORA_FINAL_TISS_INVALIDA')) {
      throw new Error('Hora final inválida. Use HH:MM.')
    }
    throw clinicRuntimeError(error)
  }

  return {
    ...(data?.item || {}),
    precificacao_lancamento: data?.precificacao || null,
    autorizacao_lancamento: data?.autorizacao || null,
  }
}

export async function atualizarGuiaClinica({ tenantId, guiaId, patch }) {
  const update = { updated_at: new Date().toISOString() }
  if (Object.prototype.hasOwnProperty.call(patch, 'numeroGuiaPrestador')) update.numero_guia_prestador = clean(patch.numeroGuiaPrestador)
  if (Object.prototype.hasOwnProperty.call(patch, 'numeroGuiaOperadora')) update.numero_guia_operadora = clean(patch.numeroGuiaOperadora)
  if (Object.prototype.hasOwnProperty.call(patch, 'numeroLote')) update.numero_lote = clean(patch.numeroLote)
  if (Object.prototype.hasOwnProperty.call(patch, 'protocolo')) update.protocolo = clean(patch.protocolo)
  if (patch.status) update.status = patch.status

  const { data, error } = await supabase
    .from('clinica_guias_tiss')
    .update(update)
    .eq('tenant_id', tenantId)
    .eq('id', guiaId)
    .select('*')
    .single()
  if (error) throw clinicRuntimeError(error)
  return data
}

/**
 * Libera em lote as guias selecionadas, sem sobrescrever o cabeçalho TISS.
 * Cada alteração respeita tenant, status editável e as validações do banco
 * (autorização, dados obrigatórios e proteção de transmissão de testes).
 * Falhas individuais não impedem a liberação das demais.
 */
/**
 * Consolida SP/SADT pelo vínculo seguro (beneficiário, convênio, unidade,
 * versão TISS, autorização e campos regulatórios). Transação única no banco.
 * Guias de origem permanecem canceladas para rastreabilidade.
 */
export async function consolidarGuiasSadtClinica({ tenantId, guiaIds, dataAutorizacao }) {
  const ids = [...new Set((guiaIds || []).filter(Boolean))]
  if (!tenantId || ids.length < 2 || ids.length > 100) {
    throw new Error('Selecione de 2 a 100 guias SP/SADT elegíveis.')
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dataAutorizacao || ''))) {
    throw new Error('Informe a data efetiva da autorização.')
  }
  const { data, error } = await supabase.rpc('clinica_consolidar_guias_sadt_autorizacao', {
    p_tenant_id: tenantId,
    p_guia_ids: ids,
    p_data_autorizacao: dataAutorizacao,
  })
  if (error) throw clinicRuntimeError(error)
  if (!data?.guia_id || data?.guias_origem !== ids.length) {
    throw new Error('A consolidação não confirmou todas as guias. Atualize a listagem.')
  }
  return data
}

export async function liberarGuiasParaLoteClinica({ tenantId, guias, onProgress }) {
  if (!tenantId) throw new Error('Selecione a organização antes de liberar as guias.')
  const unicas = [...new Map((guias || []).filter((guia) => guia?.id).map((guia) => [guia.id, guia])).values()]
  if (!unicas.length) throw new Error('Selecione ao menos uma guia para liberar.')

  const liberadas = []
  const falhas = []
  const total = unicas.length

  for (const guia of unicas) {
    const identificacao = guia.numero_guia_prestador || guia.codigo_atendimento || guia.id
    try {
      if (!['rascunho', 'pendencia'].includes(guia.status)) {
        throw new Error('Guia não está disponível para liberação.')
      }
      const pendencias = avaliarPendenciasGuia(guia)
      if (pendencias.length) {
        throw new Error(pendencias.join(' · '))
      }

      // Protege contra mudanças concorrentes: não altera guias que já foram
      // liberadas, canceladas ou colocadas em um lote por outro usuário.
      const { data, error } = await supabase
        .from('clinica_guias_tiss')
        .update({ status: 'pronta_envio', updated_at: new Date().toISOString() })
        .eq('tenant_id', tenantId)
        .eq('id', guia.id)
        .in('status', ['rascunho', 'pendencia'])
        .select('id,status')
        .maybeSingle()

      if (error) throw clinicRuntimeError(error)
      if (!data?.id || data.status !== 'pronta_envio') {
        throw new Error('A situação da guia mudou. Atualize a listagem e confira.')
      }
      liberadas.push({ id: data.id, numero: identificacao })
    } catch (error) {
      falhas.push({
        id: guia.id,
        numero: identificacao,
        motivo: error?.message || 'Falha na liberação.',
      })
    }
    onProgress?.({ concluidas: liberadas.length + falhas.length, total })
  }
  return { liberadas, falhas, total }
}

export function avaliarPendenciasGuia(guia) {
  const pendencias = []
  if (!guia?.numero_carteira) pendencias.push('Carteirinha do beneficiário')
  if (!guia?.profissional_nome) pendencias.push('Profissional executante')
  if (!guia?.cbo) pendencias.push('CBO do profissional')
  if (!guia?.tem_itens) pendencias.push('Procedimento/TUSS')
  if (!guia?.numero_guia_prestador) pendencias.push('Número da guia do prestador')

  if (guia?.tipo_guia === 'CONSULTA') {
    if (!guia?.tiss_indicador_acidente) pendencias.push('Indicador de acidente TISS')
    if (!guia?.tiss_regime_atendimento) pendencias.push('Regime de atendimento TISS')
    if (!guia?.tiss_tipo_consulta) pendencias.push('Tipo de consulta TISS')
  }

  if (guia?.tipo_guia === 'SP_SADT') {
    if (!guia?.tiss_tipo_atendimento) pendencias.push('Tipo de atendimento TISS')
    if (!guia?.tiss_indicador_acidente) pendencias.push('Indicador de acidente TISS')
    if (!guia?.tiss_regime_atendimento) pendencias.push('Regime de atendimento TISS')
  }

  return pendencias
}


export async function listarLotesClinica({ tenantId, unidadeId = null }) {
  if (!tenantId) return []
  let query = supabase
    .from('clinica_lotes_tiss')
    .select('*,convenios(nome,clinica_convenio_configuracoes(tiss_modo_envio,portal_tiss_url,tiss_importar_retorno_xml,tiss_exigir_validacao_xml)),clinica_lote_guias(id,guia_id,valor_guia,tipo_guia)')
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false })
  if (unidadeId) query = query.eq('unidade_id', unidadeId)
  return listarPaginasClinica(query)
}

// Guias do lote mantidas no historico, mesmo apos cancelamento.
// Usado para refazer um lote ou revisar a composicao de um lote aberto.
export async function listarEventosLoteClinica({ tenantId, loteId }) {
  if (!tenantId || !loteId) return []
  const { data: vinculos, error: vinculosError } = await supabase
    .from('clinica_lote_guias')
    .select('guia_id')
    .eq('tenant_id', tenantId)
    .eq('lote_id', loteId)
  if (vinculosError) throw clinicRuntimeError(vinculosError)
  const guiaIds = [...new Set((vinculos || []).map((item) => item.guia_id).filter(Boolean))]
  if (!guiaIds.length) return []
  const query = supabase
    .from('clinica_guia_eventos')
    .select('id,tenant_id,guia_id,tipo,status_anterior,status_novo,descricao,dados,created_at')
    .eq('tenant_id', tenantId)
    .in('guia_id', guiaIds)
    .order('created_at', { ascending: false })
  return listarPaginasClinica(query)
}


export async function listarArquivosHistoricoLoteClinica({ tenantId, loteId }) {
  if (!tenantId || !loteId) return { versoes: [], retornos: [] }

  const [{ data: versoes, error: versoesError }, { data: mensagens, error: mensagensError }] = await Promise.all([
    supabase.from('clinica_lote_xml_versoes')
      .select('id,numero_versao,nome_arquivo,storage_path,hash_sha256,tamanho_bytes,versao_tiss,origem,validacao_xsd,created_at,created_by')
      .eq('tenant_id', tenantId).eq('lote_id', loteId).order('numero_versao', { ascending: false }),
    supabase.from('tiss_mensagens_recebidas')
      .select('id,tipo_mensagem,versao_tiss,status_processamento,storage_path,hash_sha256,created_at,metadata')
      .eq('tenant_id', tenantId).eq('metadata->>clinica_lote_id', loteId)
      .not('storage_path', 'is', null).order('created_at', { ascending: false }),
  ])
  if (versoesError) throw clinicRuntimeError(versoesError)
  if (mensagensError) throw clinicRuntimeError(mensagensError)

  const assinar = async (item) => {
    if (!item.storage_path) return { ...item, signed_url: null }
    const { data, error } = await supabase.storage.from('anexos').createSignedUrl(item.storage_path, 300)
    if (error) throw clinicRuntimeError(error)
    return { ...item, signed_url: data?.signedUrl || null }
  }
  // Open each return on demand. Eager signing cannot address compressed XMLs
  // and would download the entire history when expanding a lot.
  const versoesAssinadas = await Promise.all((versoes || []).map(assinar))
  return { versoes: versoesAssinadas, retornos: mensagens || [] }
}

export async function listarGuiasVinculadasLoteClinica({ tenantId, loteId }) {
  if (!tenantId || !loteId) throw new Error('Lote TISS nao informado.')
  const { data: vinculos, error: vinculosError } = await supabase
    .from('clinica_lote_guias')
    .select('guia_id')
    .eq('tenant_id', tenantId)
    .eq('lote_id', loteId)
  if (vinculosError) throw clinicRuntimeError(vinculosError)
  const ids = [...new Set((vinculos || []).map((vinculo) => vinculo.guia_id).filter(Boolean))]
  if (!ids.length) return []
  const { data: guias, error } = await supabase
    .from('clinica_tiss_fila_faturamento')
    .select('*')
    .eq('tenant_id', tenantId)
    .in('id', ids)
  if (error) throw clinicRuntimeError(error)
  if ((guias || []).length !== ids.length) {
    throw new Error('Nem todas as guias historicas do lote foram encontradas. Confira o cadastro antes de editar.')
  }
  return guias || []
}

export async function atualizarGuiasLoteClinica({ loteId, guiaIds, descricao = null }) {
  if (!loteId) throw new Error('Selecione o lote a ser editado.')
  const ids = [...new Set((guiaIds || []).filter(Boolean))]
  if (!ids.length || ids.length > 100) {
    throw new Error('Selecione entre 1 e 100 guias para manter no lote.')
  }
  const { data, error } = await supabase.rpc('clinica_atualizar_guias_lote_tiss', {
    p_lote_id: loteId,
    p_guia_ids: ids,
    p_descricao: String(descricao || '').trim() || null,
  })
  if (error) throw clinicRuntimeError(error)
  return data
}

export async function criarLoteClinica({ guiaIds, competencia, descricao = null }) {
  const ids = [...new Set((guiaIds || []).filter(Boolean))]
  const competenciaNormalizada = String(competencia || '').trim()

  if (!ids.length) throw new Error('Selecione ao menos uma guia.')
  if (!/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(competenciaNormalizada)) {
    throw new Error('Informe a competência do lote no formato AAAA-MM.')
  }

  const { data, error } = await supabase.rpc('criar_lote_clinica_tiss', {
    p_guia_ids: ids,
    p_competencia: competenciaNormalizada,
    p_descricao: String(descricao || '').trim() || null,
  })
  if (error) throw clinicRuntimeError(error)
  return data
}


export async function criarLotesClinica({ guias, guiaIds = null, competencia, descricao = null }) {
  const idsSolicitados = [...new Set((guiaIds || (guias || []).map((guia) => guia?.id)).filter(Boolean))]
  const rows = (guias || []).filter((guia) => idsSolicitados.includes(guia?.id))

  if (!idsSolicitados.length) throw new Error('Selecione ao menos uma guia.')
  if (rows.length !== idsSolicitados.length) {
    throw new Error('Algumas guias selecionadas não estão mais disponíveis. Atualize a lista antes de montar os lotes.')
  }

  const plano = planejarLotesTiss(rows)
  if (!plano.length) throw new Error('Nenhum lote TISS pôde ser planejado.')

  const criados = []
  for (let index = 0; index < plano.length; index += 1) {
    const parte = plano[index]
    const descricaoParte = plano.length > 1
      ? [String(descricao || '').trim(), `Parte ${index + 1}/${plano.length}`].filter(Boolean).join(' · ')
      : descricao

    try {
      const lote = await criarLoteClinica({
        guiaIds: parte.guiaIds,
        competencia,
        descricao: descricaoParte,
      })
      criados.push(lote)
    } catch (error) {
      const wrapped = new Error(
        criados.length
          ? `${error.message || 'Falha ao criar lote.'} ${criados.length} lote(s) anterior(es) já foram criados; atualize a tela antes de tentar novamente.`
          : (error.message || 'Falha ao criar os lotes TISS.')
      )
      wrapped.lotesCriados = criados
      throw wrapped
    }
  }

  return criados
}

export async function registrarEnvioPortalLoteClinica({
  tenantId,
  loteId,
  protocolo,
  dataEnvio = null,
}) {
  if (!tenantId || !loteId) throw new Error('Lote TISS inválido.')
  if (!clean(protocolo)) throw new Error('Informe o protocolo retornado pelo portal da operadora.')

  const { data, error } = await supabase.rpc('clinica_registrar_envio_portal_tiss', {
    p_tenant_id: tenantId,
    p_lote_id: loteId,
    p_protocolo: clean(protocolo),
    p_data_envio: dataEnvio || new Date().toISOString(),
  })

  if (error) throw clinicRuntimeError(error)
  return data
}

export async function cancelarLoteClinica({ loteId, motivo = null }) {
  if (!loteId) throw new Error('Lote TISS inválido.')
  const { data, error } = await supabase.rpc('cancelar_lote_clinica_tiss', {
    p_lote_id: loteId,
    p_motivo: clean(motivo),
  })
  if (error) throw clinicRuntimeError(error)
  return data
}

export async function gerarXmlLoteClinica({ lote }) {
  if (!lote?.id || !lote?.convenio_id) throw new Error('Lote TISS inválido.')
  return integracaoTissService.gerarXmlLoteClinica(lote.id, lote.convenio_id)
}

export async function registrarXmlLoteClinica({ lote, xmlContent }) {
  if (!lote?.id || !lote?.convenio_id) throw new Error('Lote TISS inválido.')
  if (!clean(xmlContent)?.startsWith('<')) throw new Error('Informe um XML TISS válido para o lote.')
  return integracaoTissService.registrarXmlLoteClinica(lote.id, lote.convenio_id, xmlContent)
}

export async function enviarLoteWebserviceClinica({ lote, xmlContent = null }) {
  if (!lote?.id || !lote?.convenio_id) throw new Error('Lote TISS inválido.')
  return integracaoTissService.enviarLoteClinica(lote.id, lote.convenio_id, xmlContent || null)
}

export async function consultarStatusProtocoloLoteClinica({ lote }) {
  if (!lote?.id || !lote?.convenio_id) throw new Error('Lote TISS inválido.')
  if (!clean(lote?.protocolo)) throw new Error('O lote ainda não possui protocolo para consulta.')
  return integracaoTissService.consultarStatusProtocoloClinica(
    lote.id,
    lote.convenio_id,
    lote.protocolo,
    lote.unidade_id || null,
  )
}

export async function recuperarTransmissaoClinica({ lote, xmlContent }) {
  if (!lote?.id || !lote?.convenio_id || !clean(xmlContent)?.startsWith('<')) throw new Error('Selecione o recibo XML do lote.')
  return integracaoTissService.recuperarTransmissaoClinica(lote.id,lote.convenio_id,xmlContent,lote.unidade_id)
}

export async function importarRetornoPortalClinica({ lote, xmlContent }) {
  if (!lote?.id || !lote?.convenio_id) throw new Error('Lote TISS inválido.')
  const xml = clean(xmlContent)
  if (!xml?.startsWith('<')) throw new Error('Selecione um XML de retorno TISS válido.')
  return integracaoTissService.importarRetornoPortalClinica(lote.id, lote.convenio_id, xml)
}


const mapearStatusAutorizacao = (situacao) => clinicalAuthorizationStatus(situacao)?.status || null

export async function listarGuiasAutorizacaoClinica({ tenantId, unidadeId = null, pacienteId = null }) {
  if (!tenantId) return []
  let query = supabase
    .from('clinica_guias_tiss')
    .select('id,tenant_id,unidade_id,atendimento_id,paciente_id,beneficiario_id,convenio_id,numero_guia_prestador,numero_guia_operadora,protocolo,tipo_guia,status,autorizacao_id,resposta_tiss,clinica_pacientes(nome),clinica_beneficiarios(numero_carteira,atendimento_rn),convenios(nome)')
    .eq('tenant_id', tenantId)
    .neq('status', 'cancelada')
    .order('created_at', { ascending: false })
  if (unidadeId) query = query.eq('unidade_id', unidadeId)
  if (pacienteId) query = query.eq('paciente_id',pacienteId)
  const guias = await listarPaginasClinica(query)
  const ids = [...new Set(guias.map(g => g.atendimento_id).filter(Boolean))]
  const explicitIds = [...new Set(guias.map(g => g.autorizacao_id).filter(Boolean))]
  const porAutorizacao = new Map()
  // A autorização compartilhada pode pertencer a outro episódio do mesmo paciente.
  // O vínculo explícito é prioritário; não substituí-lo por uma autorização recente.
  for (const [field, values] of [['atendimento_id', ids], ['id', explicitIds]]) {
    for (let offset = 0; offset < values.length; offset += 100) {
      const rows = await listarPaginasClinica(supabase
        .from('clinica_autorizacoes_tiss')
        .select('*')
        .eq('tenant_id', tenantId)
        .in(field, values.slice(offset, offset + 100))
        .order('created_at', { ascending: false }))
      rows.forEach(item => porAutorizacao.set(item.id, item))
    }
  }
  const autorizacoes = [...porAutorizacao.values()].sort((a,b) => String(b.created_at || '').localeCompare(String(a.created_at || '')) || String(a.id).localeCompare(String(b.id)))

  const ultima = new Map()
  for (const item of autorizacoes || []) {
    if (!ultima.has(item.atendimento_id)) ultima.set(item.atendimento_id, item)
  }

  const porId=new Map((autorizacoes||[]).map(a=>[a.id,a]))
  return (guias || []).map((guia) => ({ ...guia, ultima_autorizacao: guia.autorizacao_id ? porId.get(guia.autorizacao_id)||null : ultima.get(guia.atendimento_id) || null }))
}

export async function listarItensAutorizacaoClinica({ tenantId, atendimentoId, autorizacaoId = null }) {
  if (!tenantId || !atendimentoId) return []

  let query = supabase
    .from('clinica_autorizacao_itens')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('atendimento_id', atendimentoId)
    .order('sequencia')

  if (autorizacaoId) query = query.eq('autorizacao_id', autorizacaoId)

  const { data, error } = await query
  if (error) throw clinicRuntimeError(error)
  return data || []
}

export async function salvarItemAutorizacaoClinica({
  tenantId,
  autorizacaoId,
  atendimentoId,
  guiaItem,
  quantidadeAutorizada,
  status = 'autorizado',
  validadeAte = null,
}) {
  if (!tenantId || !autorizacaoId || !atendimentoId || !guiaItem?.id) {
    throw new Error('Dados do item de autorização incompletos.')
  }

  const autorizada = Number(quantidadeAutorizada)
  if (!Number.isFinite(autorizada) || autorizada < 0) {
    throw new Error('Informe uma quantidade autorizada válida.')
  }

  const { data, error } = await supabase.rpc('clinica_regularizar_item_guia_autorizacao', {
    p_tenant_id: tenantId,
    p_autorizacao_id: autorizacaoId,
    p_guia_item_id: guiaItem.id,
    p_quantidade_autorizada: autorizada,
    p_status: status,
    p_validade_ate: validadeAte || null,
  })

  if (error) throw clinicRuntimeError(error)
  return data
}

export async function registrarAutorizacaoManualClinica({
  tenantId,
  guia,
  status = 'autorizada',
  numeroGuiaOperadora = null,
  senhaAutorizacao = null,
  validadeSenha = null,
  dataAutorizacao = null,
  coberturaInicio = null,
  coberturaFim = null,
  protocolo = null,
  observacao = null,
}) {
  if (!tenantId || !guia?.id) throw new Error('Selecione uma guia para registrar a autorização manual.')

  const statuses = ['solicitada', 'autorizada', 'parcial', 'negada', 'cancelada']
  if (!statuses.includes(status)) throw new Error('Status de autorização inválido.')

  const { data, error } = await supabase.rpc('clinica_registrar_autorizacao_manual_periodo', {
    p_tenant_id: tenantId,
    p_guia_id: guia.id,
    p_status: status,
    p_numero_guia_operadora: clean(numeroGuiaOperadora),
    p_senha_autorizacao: clean(senhaAutorizacao),
    p_validade_senha: validadeSenha || null,
    p_data_autorizacao:dataAutorizacao||null,
    p_cobertura_inicio:coberturaInicio||null,
    p_cobertura_fim:coberturaFim||null,
    p_protocolo: clean(protocolo),
    p_observacao: clean(observacao),
  })

  if (error) throw clinicRuntimeError(error)
  return data
}

export async function definirPeriodoAutorizacaoClinica({tenantId,guiaId,coberturaInicio,coberturaFim}){
 const {data,error}=await supabase.rpc('clinica_definir_periodo_autorizacao',{p_tenant_id:tenantId,p_guia_id:guiaId,p_cobertura_inicio:coberturaInicio||null,p_cobertura_fim:coberturaFim||null})
 if(error)throw clinicRuntimeError(error)
 return data
}

export async function consultarAutorizacaoClinica({ tenantId, guia }) {
  if (!tenantId || (guia?.tenant_id && guia.tenant_id !== tenantId)) throw new Error('Organização incompatível com a guia.')
  if (!guia?.numero_guia_prestador) throw new Error('Informe o número da guia do prestador antes de consultar a autorização.')
  if (!guia?.clinica_beneficiarios?.numero_carteira) throw new Error('A guia não possui carteirinha do beneficiário.')

  const resposta = await integracaoTissService.consultarStatusAutorizacao(
    guia.convenio_id,
    guia.numero_guia_prestador,
    {
      unidade_id: guia.unidade_id || undefined,
      contexto: 'clinica',
      clinica_guia_id: guia.id,
      numero_carteira: guia.clinica_beneficiarios.numero_carteira,
      atendimento_rn: guia.clinica_beneficiarios.atendimento_rn ? 'S' : 'N',
      nome_beneficiario: guia.clinica_pacientes?.nome || undefined,
    },
  )

  const status = mapearStatusAutorizacao(resposta?.situacao)
  if (!status || resposta?.validado_xsd !== true) throw new Error('Retorno de autorização não validado. Nenhum vínculo foi alterado.')

  // Consulta é observação operacional. Não substitua uma autorização compartilhada,
  // não apague saldos e não crie um segundo registro durante o acompanhamento.
  // A aplicação de uma nova concessão exige conferência dos itens e vínculo transacional.
  return { status, resposta, consulta_apenas: true, persistido: resposta?.consulta_registrada === true }
}

export async function listarEvolucoesClinica({ tenantId, atendimentoId }) {
  if (!tenantId || !atendimentoId) return []
  const { data, error } = await supabase
    .from('clinica_prontuario_evolucoes')
    .select('*,clinica_profissionais(nome,conselho,numero_conselho,cbo)')
    .eq('tenant_id', tenantId)
    .eq('atendimento_id', atendimentoId)
    .order('created_at', { ascending: false })
  if (error) throw clinicRuntimeError(error)
  return data || []
}

export async function registrarEvolucaoClinica({ tenantId, atendimentoId, profissionalId = null, tipo = 'evolucao', conteudo }) {
  if (!String(conteudo || '').trim()) throw new Error('A evolução clínica não pode ficar vazia.')
  const { data, error } = await supabase
    .from('clinica_prontuario_evolucoes')
    .insert({
      tenant_id: tenantId,
      atendimento_id: atendimentoId,
      profissional_id: profissionalId || null,
      tipo,
      conteudo: String(conteudo).trim(),
    })
    .select('*')
    .single()
  if (error) throw clinicRuntimeError(error)
  return data
}


export async function listarSinaisVitaisClinica({ tenantId, atendimentoId }) {
  if (!tenantId || !atendimentoId) return []
  const { data, error } = await supabase
    .from('clinica_sinais_vitais')
    .select('*,clinica_profissionais(nome,cbo)')
    .eq('tenant_id', tenantId)
    .eq('atendimento_id', atendimentoId)
    .order('aferido_em', { ascending: false })
  if (error) throw clinicRuntimeError(error)
  return data || []
}

export async function registrarSinaisVitaisClinica({ tenantId, atendimentoId, profissionalId = null, sinais = {} }) {
  if (!tenantId || !atendimentoId) throw new Error('Atendimento inválido.')
  const numeric = (value) => value === '' || value === null || value === undefined ? null : Number(value)
  const { data, error } = await supabase
    .from('clinica_sinais_vitais')
    .insert({
      tenant_id: tenantId,
      atendimento_id: atendimentoId,
      profissional_id: profissionalId || null,
      aferido_em: sinais.aferidoEm || new Date().toISOString(),
      pressao_sistolica: numeric(sinais.pressaoSistolica),
      pressao_diastolica: numeric(sinais.pressaoDiastolica),
      frequencia_cardiaca: numeric(sinais.frequenciaCardiaca),
      frequencia_respiratoria: numeric(sinais.frequenciaRespiratoria),
      temperatura: numeric(sinais.temperatura),
      spo2: numeric(sinais.spo2),
      peso_kg: numeric(sinais.pesoKg),
      altura_cm: numeric(sinais.alturaCm),
      glicemia_mg_dl: numeric(sinais.glicemiaMgDl),
      escala_dor: numeric(sinais.escalaDor),
      observacao: clean(sinais.observacao),
    })
    .select('*')
    .single()
  if (error) throw clinicRuntimeError(error)
  return data
}

export async function listarPrescricoesClinica({ tenantId, atendimentoId }) {
  if (!tenantId || !atendimentoId) return []
  const { data, error } = await supabase
    .from('clinica_prescricoes')
    .select('*,clinica_profissionais(nome,cbo,conselho,numero_conselho,uf_conselho,especialidade),clinica_prescricao_itens(*)')
    .eq('tenant_id', tenantId)
    .eq('atendimento_id', atendimentoId)
    .order('prescrita_em', { ascending: false })
  if (error) throw clinicRuntimeError(error)
  return data || []
}

export async function criarPrescricaoClinica({
  tenantId,
  atendimentoId,
  profissionalId = null,
  tipo = 'medicamento',
  titulo = null,
  observacoes = null,
  validadeAte = null,
  itens = [],
}) {
  if (!tenantId || !atendimentoId) throw new Error('Atendimento inválido.')

  const normalizedItems = (itens || [])
    .map((item) => ({
      descricao: clean(item?.descricao),
      dose: clean(item?.dose),
      unidade: clean(item?.unidade),
      via: clean(item?.via),
      frequencia: clean(item?.frequencia),
      duracao: clean(item?.duracao),
      quantidade: item?.quantidade === '' || item?.quantidade === null || item?.quantidade === undefined
        ? null
        : Number(item.quantidade),
      instrucoes: clean(item?.instrucoes),
      metadata: item?.metadata || {},
    }))
    .filter((item) => item.descricao)

  if (!normalizedItems.length && !clean(observacoes)) {
    throw new Error('Informe ao menos um item ou uma orientação para a prescrição.')
  }

  const invalidQuantity = normalizedItems.find((item) => item.quantidade !== null && (!Number.isFinite(item.quantidade) || item.quantidade <= 0))
  if (invalidQuantity) throw new Error('A quantidade dos itens deve ser maior que zero.')

  const { data, error } = await supabase.rpc('clinica_criar_prescricao_com_itens', {
    p_tenant_id: tenantId,
    p_atendimento_id: atendimentoId,
    p_profissional_id: profissionalId || null,
    p_tipo: tipo,
    p_titulo: clean(titulo),
    p_observacoes: clean(observacoes),
    p_validade_ate: validadeAte || null,
    p_itens: normalizedItems,
  })

  if (error) throw clinicRuntimeError(error)
  return {
    ...(data?.prescricao || {}),
    clinica_prescricao_itens: data?.itens || [],
  }
}

export async function assinarPrescricaoClinica({ tenantId, prescricaoId }) {
  if (!tenantId || !prescricaoId) throw new Error('Prescrição inválida.')
  const { data, error } = await supabase.rpc('clinica_assinar_prescricao', {
    p_tenant_id: tenantId,
    p_prescricao_id: prescricaoId,
  })
  if (error) {
    const message = String(error.message || '')
    if (message.includes('PRESCRICAO_ASSINADA_IMUTAVEL')) {
      throw new Error('A prescrição já foi assinada e não pode mais ser alterada.')
    }
    throw clinicRuntimeError(error)
  }
  return data
}

export async function listarExamesClinica({ tenantId, atendimentoId }) {
  if (!tenantId || !atendimentoId) return []
  const { data, error } = await supabase
    .from('clinica_exames')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('atendimento_id', atendimentoId)
    .order('solicitado_em', { ascending: false })
  if (error) throw clinicRuntimeError(error)
  return data || []
}

export async function criarExameClinica({
  tenantId,
  atendimentoId,
  profissionalId = null,
  codigoTuss = null,
  descricao,
  justificativa = null,
}) {
  if (!clean(descricao)) throw new Error('Informe o exame solicitado.')
  const { data, error } = await supabase
    .from('clinica_exames')
    .insert({
      tenant_id: tenantId,
      atendimento_id: atendimentoId,
      profissional_id: profissionalId || null,
      codigo_tuss: clean(codigoTuss),
      descricao: clean(descricao),
      justificativa: clean(justificativa),
      status: 'solicitado',
    })
    .select('*')
    .single()
  if (error) throw clinicRuntimeError(error)
  return data
}

export async function listarHistoricoGuiaClinica({ tenantId, guiaId }) {
  if (!tenantId || !guiaId) return []
  const { data, error } = await supabase
    .from('clinica_guia_eventos')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('guia_id', guiaId)
    .order('created_at', { ascending: false })
  if (error) throw clinicRuntimeError(error)
  return data || []
}

export async function listarAnexosClinica({ tenantId, atendimentoId = null, pacienteId = null }) {
  if (!tenantId) return []
  let query = supabase
    .from('clinica_anexos')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false })
  if (atendimentoId) query = query.eq('atendimento_id', atendimentoId)
  if (pacienteId) query = query.eq('paciente_id', pacienteId)
  const { data, error } = await query
  if (error) throw clinicRuntimeError(error)
  return data || []
}

// Uma guia SP/SADT consolidada pode reunir vários atendimentos.
// A consolidação preserva os IDs das guias de origem em campos_tiss.consolidacaoAutorizacao.guiasOrigem.
export async function listarAnexosGuiaClinica({ tenantId, guia, auditoriaCompleta = false, atendimentosOrigem = [] }) {
  if (!tenantId || !guia?.id) return []
  // A fila de faturamento é uma view resumida e não expõe campos_tiss/paciente_id.
  // Busca o cabeçalho real para recuperar as guias de origem da consolidação.
  const { data: guiaBase, error: guiaError } = await supabase
    .from('clinica_guias_tiss')
    .select('id,atendimento_id,paciente_id,campos_tiss')
    .eq('tenant_id', tenantId)
    .eq('id', guia.id)
    .maybeSingle()
  if (guiaError) throw clinicRuntimeError(guiaError)
  if (!guiaBase) {
    if (auditoriaCompleta) throw new Error('Guia não localizada para conferência documental.')
    return []
  }

  const consolidacao = guiaBase.campos_tiss?.consolidacaoAutorizacao || {}
  const guiasOrigem = Array.isArray(consolidacao.guiasOrigem) ? consolidacao.guiasOrigem : []
  const guiaIds = [...new Set([guiaBase.id, ...guiasOrigem].filter(Boolean))]
  // A auditoria exige paginação completa e origem confirmada para não
  // apresentar ausência de anexo a partir de resultados parciais.
  if (auditoriaCompleta) {
    const pacienteId = guiaBase.paciente_id
    if (!pacienteId) throw new Error('Paciente da guia não identificado para conferir documentos.')
    const origens = []
    for(let i=0;i<guiaIds.length;i+=100){
      const lote=guiaIds.slice(i,i+100)
      const rows=await listarPorIdClinica(()=>supabase.from('clinica_guias_tiss').select('id,atendimento_id,paciente_id').eq('tenant_id',tenantId).in('id',lote))
      if(lote.some(id=>!rows.some(g=>g.id===id&&g.paciente_id===pacienteId)))throw new Error('Não foi possível confirmar todas as guias de origem do paciente.')
      origens.push(...rows)
    }
    const idsAtendimento=[...new Set([...origens.map(g=>g.atendimento_id),...atendimentosOrigem].filter(Boolean))]
    const anexos=[]
    for(let i=0;i<idsAtendimento.length;i+=100){
      const lote=idsAtendimento.slice(i,i+100)
      const rows=await listarPorIdClinica(()=>supabase.from('clinica_atendimentos').select('id,paciente_id').eq('tenant_id',tenantId).eq('paciente_id',pacienteId).in('id',lote))
      if(lote.some(id=>!rows.some(a=>a.id===id)))throw new Error('Não foi possível confirmar todos os atendimentos de origem do paciente.')
      anexos.push(...await listarPorIdClinica(()=>supabase.from('clinica_anexos').select('id,categoria,nome_arquivo,atendimento_id').eq('tenant_id',tenantId).eq('paciente_id',pacienteId).in('atendimento_id',lote)))
    }
    anexos.push(...await listarPorIdClinica(()=>supabase.from('clinica_anexos').select('id,categoria,nome_arquivo,atendimento_id').eq('tenant_id',tenantId).eq('paciente_id',pacienteId).is('atendimento_id',null)))
    return [...new Map(anexos.map(a=>[a.id,a])).values()]
  }
  let guias = [guiaBase]
  if (guiasOrigem.length) {
    const { data, error } = await supabase
      .from('clinica_guias_tiss')
      .select('id,atendimento_id,paciente_id')
      .eq('tenant_id', tenantId)
      .in('id', guiaIds)
    if (error) throw clinicRuntimeError(error)
    guias = data || [guiaBase]
  }

  const atendimentoIds = [...new Set(guias.map((item) => item.atendimento_id).filter(Boolean))]
  const pacienteId = guiaBase.paciente_id || guias.find((item) => item.paciente_id)?.paciente_id || null
  const consultas = []
  if (atendimentoIds.length) {
    consultas.push(
      supabase.from('clinica_anexos').select('*').eq('tenant_id', tenantId)
        .in('atendimento_id', atendimentoIds).order('created_at', { ascending: false })
    )
  }
  if (pacienteId) {
    consultas.push(
      supabase.from('clinica_anexos').select('*').eq('tenant_id', tenantId)
        .eq('paciente_id', pacienteId).is('atendimento_id', null)
        .order('created_at', { ascending: false })
    )
  }
  const resultados = await Promise.all(consultas)
  const erro = resultados.find((result) => result.error)?.error
  if (erro) throw clinicRuntimeError(erro)
  const anexos = [...new Map(resultados.flatMap((result) => result.data || []).map((anexo) => [anexo.id, anexo])).values()]
  const idsAtendimentoAnexos = [...new Set(anexos.map((anexo) => anexo.atendimento_id).filter(Boolean))]
  let atendimentosPorId = new Map()
  if (idsAtendimentoAnexos.length) {
    const { data, error } = await supabase
      .from('clinica_atendimentos')
      .select('id,codigo_atendimento,data_entrada')
      .eq('tenant_id', tenantId)
      .in('id', idsAtendimentoAnexos)
    if (error) throw clinicRuntimeError(error)
    atendimentosPorId = new Map((data || []).map((item) => [item.id, item]))
  }
  return anexos
    .map((anexo) => ({
      ...anexo,
      atendimento_codigo: atendimentosPorId.get(anexo.atendimento_id)?.codigo_atendimento || null,
      atendimento_data: atendimentosPorId.get(anexo.atendimento_id)?.data_entrada || null,
    }))
    .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
}

export async function uploadAnexoClinica({
  tenantId,
  atendimentoId = null,
  pacienteId,
  file,
  categoria = 'documento',
  descricao = null,
  metadata = null,
}) {
  if (!tenantId || !pacienteId || !file) throw new Error('Selecione um arquivo para anexar.')
  if (!file.name || !file.size) throw new Error('O arquivo selecionado está vazio ou inválido.')

  const originalName = String(file.name).trim()
  const safeName = originalName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(-120) || 'anexo'

  const unique = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  const context = atendimentoId || 'paciente'
  const storagePath = `${tenantId}/clinica/${pacienteId}/${context}/${unique}-${safeName}`

  const { error: uploadError } = await supabase.storage
    .from('anexos')
    .upload(storagePath, file, {
      cacheControl: '3600',
      contentType: file.type || 'application/octet-stream',
      upsert: false,
    })

  if (uploadError) throw uploadError

  try {
    return await registrarAnexoClinicaMetadata({
      tenantId,
      atendimentoId,
      pacienteId,
      categoria,
      nomeArquivo: originalName,
      mimeType: file.type || null,
      storagePath,
      tamanhoBytes: file.size,
      descricao,
      metadata,
    })
  } catch (error) {
    await supabase.storage.from('anexos').remove([storagePath])
    throw error
  }
}

export async function criarUrlAssinadaAnexoClinica({ storagePath, expiresIn = 120 }) {
  const path = clean(storagePath)
  if (!path) throw new Error('Arquivo do anexo não localizado.')

  const { data, error } = await supabase.storage
    .from('anexos')
    .createSignedUrl(path, Math.max(30, Math.min(Number(expiresIn) || 120, 900)))

  if (error) throw error
  if (!data?.signedUrl) throw new Error('Não foi possível gerar o acesso temporário ao anexo.')
  return data.signedUrl
}

export async function registrarAnexoClinicaMetadata({
  tenantId,
  atendimentoId = null,
  pacienteId,
  categoria = 'documento',
  nomeArquivo,
  mimeType = null,
  storagePath,
  tamanhoBytes = null,
  descricao = null,
  metadata = null,
}) {
  if (!tenantId || !pacienteId || !clean(nomeArquivo) || !clean(storagePath)) {
    throw new Error('Dados do anexo incompletos.')
  }
  const { data, error } = await supabase
    .from('clinica_anexos')
    .insert({
      tenant_id: tenantId,
      atendimento_id: atendimentoId || null,
      paciente_id: pacienteId,
      categoria,
      nome_arquivo: clean(nomeArquivo),
      mime_type: clean(mimeType),
      storage_path: clean(storagePath),
      tamanho_bytes: tamanhoBytes === null || tamanhoBytes === undefined ? null : Number(tamanhoBytes),
      descricao: clean(descricao),
      metadata: metadata && typeof metadata === 'object' ? metadata : {},
    })
    .select('*')
    .single()
  if (error) throw clinicRuntimeError(error)
  return data
}


// O gráfico lê apenas a janela visível; a lista é uma prévia, nunca um total.
export async function listarDadosDashboardClinica({ tenantId, unidadeId = null, janela = janelaDashboardClinica() }) {
  if (!tenantId) return { agenda: [], guias: [], guiasAbertas: [] }
  const unidade = query => unidadeId ? query.eq('unidade_id', unidadeId) : query
  const [agenda, guias, abertas] = await Promise.all([
    listarAgendaClinica({ tenantId, unidadeId, inicio: janela.inicio, fim: janela.fim }),
    listarPorIdClinica(() => unidade(supabase.from('clinica_guias_tiss')
      .select('id,created_at,status,valor_total').eq('tenant_id', tenantId)
      .gte('created_at', janela.inicio).lt('created_at', janela.fim))),
    unidade(supabase.from('clinica_tiss_fila_faturamento')
      .select('id,numero_guia_prestador,paciente_nome,convenio_nome,status')
      .eq('tenant_id', tenantId).in('status', ['rascunho','pendencia','pronta_envio'])
      .order('created_at', { ascending: false }).order('id', { ascending: true }).limit(5)),
  ])
  if (abertas.error) throw clinicRuntimeError(abertas.error)
  return { agenda, guias, guiasAbertas: abertas.data || [] }
}

export async function obterResumoClinica({ tenantId, unidadeId = null, janela = janelaDashboardClinica() }) {
  if (!tenantId) return {
    pacientes: 0,
    agendaHoje: 0,
    atendimentosAbertos: 0,
    guiasPendentes: 0,
    guiasProntas: 0,
    lotesAbertos: 0,
    valorProntoFaturar: 0,
  }

  const { inicioDia, fimDia } = janela

  const unidade = (query) => unidadeId ? query.eq('unidade_id', unidadeId) : query

  const [
    pacientesResult,
    agendaResult,
    atendimentosResult,
    guiasPendentesResult,
    guiasProntasResult,
    lotesResult,
    valoresResult,
  ] = await Promise.all([
    supabase.from('clinica_pacientes').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId).eq('status', 'ativo'),
    unidade(supabase.from('clinica_agenda').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId).gte('inicio', inicioDia).lt('inicio', fimDia).neq('status', 'cancelado')),
    unidade(supabase.from('clinica_atendimentos').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId).in('status', ['aberto','em_atendimento','aguardando_autorizacao'])),
    unidade(supabase.from('clinica_guias_tiss').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId).in('status', ['rascunho','pendencia'])),
    unidade(supabase.from('clinica_guias_tiss').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId).eq('status', 'pronta_envio')),
    unidade(supabase.from('clinica_lotes_tiss').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId).in('status', ['rascunho','pronto_envio','enviado','protocolado'])),
    listarPorIdClinica(() => unidade(supabase.from('clinica_guias_tiss').select('id,valor_total').eq('tenant_id', tenantId).eq('status', 'pronta_envio'))),
  ])

  const firstError = [
    pacientesResult, agendaResult, atendimentosResult, guiasPendentesResult,
    guiasProntasResult, lotesResult,
  ].find((result) => result.error)?.error
  if (firstError) throw clinicRuntimeError(firstError)

  return {
    pacientes: pacientesResult.count || 0,
    agendaHoje: agendaResult.count || 0,
    atendimentosAbertos: atendimentosResult.count || 0,
    guiasPendentes: guiasPendentesResult.count || 0,
    guiasProntas: guiasProntasResult.count || 0,
    lotesAbertos: lotesResult.count || 0,
    valorProntoFaturar: valoresResult.reduce((total, guia) => total + Number(guia.valor_total || 0), 0),
  }
}
