import { supabase } from '../lib/supabase/client'

const clean = (value) => {
  const text = String(value ?? '').trim()
  return text || null
}

export const METODO_POR_TIPO_TABELA = {
  AMB90: 'ch_sadt_filme',
  AMB92: 'ch_sadt_filme',
  AMB96: 'valor_direto',
  AMB99: 'valor_direto',
  CBHPM: 'cbhpm',
  PROPRIA: 'valor_direto',
  SIMPRO: 'referencial',
  BRASINDICE: 'referencial',
}

export async function listarTabelasPrecificacaoClinica({ tenantId }) {
  if (!tenantId) return []
  const { data, error } = await supabase
    .from('clinica_tabelas_precificacao')
    .select('*,clinica_tabela_itens_precificacao(id),clinica_regras_precificacao(id)')
    .eq('tenant_id', tenantId)
    .order('vigencia_inicio', { ascending: false })
    .order('nome')
  if (error) throw error
  return (data || []).map((item) => ({
    ...item,
    total_itens: item.clinica_tabela_itens_precificacao?.length || 0,
    total_regras: item.clinica_regras_precificacao?.length || 0,
  }))
}

export async function salvarTabelaPrecificacaoClinica({ tenantId, tabela }) {
  if (!tenantId) throw new Error('Organização não selecionada.')
  if (!clean(tabela?.nome)) throw new Error('Informe o nome da tabela.')
  if (!tabela?.tipo) throw new Error('Selecione o tipo da tabela.')
  if (!tabela?.vigenciaInicio) throw new Error('Informe o início da vigência.')

  const payload = {
    tenant_id: tenantId,
    nome: clean(tabela.nome),
    tipo: tabela.tipo,
    edicao: clean(tabela.edicao),
    metodo_calculo: tabela.metodoCalculo || METODO_POR_TIPO_TABELA[tabela.tipo] || 'valor_direto',
    vigencia_inicio: tabela.vigenciaInicio,
    vigencia_fim: tabela.vigenciaFim || null,
    fonte: tabela.fonte || 'manual',
    documento_referencia: clean(tabela.documentoReferencia),
    licenca_referencia: clean(tabela.licencaReferencia),
    status: tabela.status || 'ativo',
    updated_at: new Date().toISOString(),
  }

  let query
  if (tabela.id) {
    query = supabase
      .from('clinica_tabelas_precificacao')
      .update(payload)
      .eq('tenant_id', tenantId)
      .eq('id', tabela.id)
  } else {
    query = supabase.from('clinica_tabelas_precificacao').insert(payload)
  }

  const { data, error } = await query.select('*').single()
  if (error) throw error
  return data
}

export async function listarItensTabelaPrecificacaoClinica({ tenantId, tabelaId }) {
  if (!tenantId || !tabelaId) return []
  const [{ data: itens, error }, { data: deparas, error: deparaError }] = await Promise.all([
    supabase
      .from('clinica_tabela_itens_precificacao')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('tabela_id', tabelaId)
      .order('codigo_origem'),
    supabase
      .from('clinica_tabela_depara_tuss')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('tabela_id', tabelaId)
      .eq('ativo', true)
      .order('vigencia_inicio', { ascending: false }),
  ])
  if (error) throw error
  if (deparaError) throw deparaError

  const porItem = new Map()
  for (const depara of deparas || []) {
    if (!porItem.has(depara.item_id)) porItem.set(depara.item_id, [])
    porItem.get(depara.item_id).push(depara)
  }

  return (itens || []).map((item) => ({
    ...item,
    deparas_tuss: porItem.get(item.id) || [],
  }))
}

export async function salvarItemTabelaPrecificacaoClinica({ tenantId, tabelaId, item }) {
  if (!tenantId || !tabelaId) throw new Error('Tabela inválida.')
  if (!clean(item?.codigoOrigem)) throw new Error('Informe o código de origem.')
  if (!clean(item?.descricao)) throw new Error('Informe a descrição do item.')
  const codigoTabelaTiss = clean(item?.tussTabela)
  const codigoTuss = clean(item?.tussCodigo)
  if (!codigoTabelaTiss || !codigoTuss) throw new Error('Informe o de-para TUSS.')
  if (!/^\d{1,2}$/.test(codigoTabelaTiss)) {
    throw new Error('Tabela TISS inválida. Informe um código de 00 a 99, como 00 (tabela própria) ou 22 (procedimentos).')
  }
  const tabelaTuss = Number(codigoTabelaTiss)

  const payload = {
    tenant_id: tenantId,
    tabela_id: tabelaId,
    codigo_origem: clean(item.codigoOrigem),
    descricao: clean(item.descricao),
    categoria: item.categoria || 'outro',
    unidade_cobranca: clean(item.unidadeCobranca),
    quantidade_hm: Number(item.quantidadeHm || item.quantidadeCh || 0),
    quantidade_ch: Number(item.quantidadeCh || 0),
    quantidade_sadt: Number(item.quantidadeSadt || 0),
    quantidade_filme_m2: Number(item.quantidadeFilmeM2 || item.quantidadeFilme || 0),
    quantidade_filme: Number(item.quantidadeFilme || 0),
    porte: clean(item.porte),
    porte_anestesico: clean(item.porteAnestesico),
    quantidade_uco: Number(item.quantidadeUco || 0),
    valor_base: item.valorBase === '' || item.valorBase === null || item.valorBase === undefined
      ? null
      : Number(item.valorBase),
    multiplicador_padrao: Number(item.multiplicadorPadrao || 1),
    ativo: item.ativo !== false,
    updated_at: new Date().toISOString(),
  }

  let row
  if (item.id) {
    const result = await supabase
      .from('clinica_tabela_itens_precificacao')
      .update(payload)
      .eq('tenant_id', tenantId)
      .eq('id', item.id)
      .select('*')
      .single()
    if (result.error) throw result.error
    row = result.data
  } else {
    const result = await supabase
      .from('clinica_tabela_itens_precificacao')
      .insert(payload)
      .select('*')
      .single()
    if (result.error) throw result.error
    row = result.data
  }

  const { data: existente, error: readError } = await supabase
    .from('clinica_tabela_depara_tuss')
    .select('id')
    .eq('tenant_id', tenantId)
    .eq('item_id', row.id)
    .eq('tabela_tuss', tabelaTuss)
    .eq('codigo_tuss', codigoTuss)
    .eq('vigencia_inicio', item.vigenciaInicio)
    .maybeSingle()
  if (readError) throw readError

  const deparaPayload = {
    tenant_id: tenantId,
    tabela_id: tabelaId,
    item_id: row.id,
    tabela_tuss: tabelaTuss,
    codigo_tuss: codigoTuss,
    vigencia_inicio: item.vigenciaInicio,
    vigencia_fim: item.vigenciaFim || null,
    origem: item.origemDepara || 'manual',
    ativo: true,
    updated_at: new Date().toISOString(),
  }

  const deparaResult = existente?.id
    ? await supabase
      .from('clinica_tabela_depara_tuss')
      .update(deparaPayload)
      .eq('tenant_id', tenantId)
      .eq('id', existente.id)
      .select('*')
      .single()
    : await supabase
      .from('clinica_tabela_depara_tuss')
      .insert(deparaPayload)
      .select('*')
      .single()

  if (deparaResult.error) {
    if (!item.id) {
      await supabase
        .from('clinica_tabela_itens_precificacao')
        .delete()
        .eq('tenant_id', tenantId)
        .eq('id', row.id)
    }
    throw deparaResult.error
  }

  return { ...row, depara_tuss: deparaResult.data }
}

export async function listarInstrucoesTabelaClinica({ tenantId, tabelaId }) {
  if (!tenantId || !tabelaId) return []
  const { data, error } = await supabase
    .from('clinica_tabela_instrucoes')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('tabela_id', tabelaId)
    .eq('ativo', true)
    .order('ordem')
    .order('created_at')
  if (error) throw error
  return data || []
}

export async function listarRegrasPrecificacaoClinica({ tenantId, tabelaId = null, contratoId = null }) {
  if (!tenantId) return []
  let query = supabase
    .from('clinica_regras_precificacao')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('prioridade')
    .order('created_at')
  if (tabelaId) query = query.eq('tabela_id', tabelaId)
  if (contratoId) query = query.eq('contrato_id', contratoId)
  const { data, error } = await query
  if (error) throw error
  return data || []
}

export async function salvarRegraPrecificacaoClinica({ tenantId, tabelaId = null, contratoId = null, regra }) {
  if (!tenantId || (!tabelaId && !contratoId)) throw new Error('Tabela ou contrato não informado.')
  if (!clean(regra?.nome)) throw new Error('Informe o nome da regra.')
  if (!regra?.tipoRegra) throw new Error('Selecione o tipo da regra.')
  if (!regra?.vigenciaInicio) throw new Error('Informe o início da vigência.')

  const componentes = Array.isArray(regra.componentes) && regra.componentes.length
    ? regra.componentes
    : ['total']

  const condicoes = {}
  if (regra.categoria) condicoes.categorias = [regra.categoria]
  if (regra.horaInicio) condicoes.hora_inicio = regra.horaInicio
  if (regra.horaFim) condicoes.hora_fim = regra.horaFim
  if (Array.isArray(regra.diasSemana) && regra.diasSemana.length) condicoes.dias_semana = regra.diasSemana
  if (regra.urgencia === 'sim') condicoes.urgencia = true
  if (regra.urgencia === 'nao') condicoes.urgencia = false
  if (regra.bilateral === 'sim') condicoes.bilateral = true
  if (regra.bilateral === 'nao') condicoes.bilateral = false
  if (regra.feriado === 'sim') condicoes.feriado = true
  if (regra.feriado === 'nao') condicoes.feriado = false
  if (clean(regra.viaAcesso)) condicoes.via_acesso = clean(regra.viaAcesso)
  if (regra.idadeMin !== '' && regra.idadeMin !== null && regra.idadeMin !== undefined) condicoes.idade_min = Number(regra.idadeMin)
  if (regra.idadeMax !== '' && regra.idadeMax !== null && regra.idadeMax !== undefined) condicoes.idade_max = Number(regra.idadeMax)
  if (regra.ordemNoAtoMin !== '' && regra.ordemNoAtoMin !== null && regra.ordemNoAtoMin !== undefined) condicoes.ordem_no_ato_min = Number(regra.ordemNoAtoMin)
  if (regra.ordemNoAtoMax !== '' && regra.ordemNoAtoMax !== null && regra.ordemNoAtoMax !== undefined) condicoes.ordem_no_ato_max = Number(regra.ordemNoAtoMax)

  const payload = {
    tenant_id: tenantId,
    tabela_id: tabelaId || null,
    contrato_id: contratoId || null,
    nome: clean(regra.nome),
    descricao: clean(regra.descricao),
    origem: regra.origem || (contratoId ? 'contratual' : 'manual'),
    documento_referencia: clean(regra.documentoReferencia),
    pagina_referencia: clean(regra.paginaReferencia),
    prioridade: Number(regra.prioridade || 100),
    tipo_regra: regra.tipoRegra,
    percentual: regra.tipoRegra.includes('percentual') ? Number(regra.percentual || 0) : null,
    multiplicador: regra.tipoRegra === 'multiplicador' ? Number(regra.multiplicador || 1) : null,
    valor_fixo: regra.tipoRegra === 'valor_fixo' ? Number(regra.valorFixo || 0) : null,
    aplica_componentes: componentes,
    condicoes,
    vigencia_inicio: regra.vigenciaInicio,
    vigencia_fim: regra.vigenciaFim || null,
    ativo: regra.ativo !== false,
    updated_at: new Date().toISOString(),
  }

  let query
  if (regra.id) {
    query = supabase
      .from('clinica_regras_precificacao')
      .update(payload)
      .eq('tenant_id', tenantId)
      .eq('id', regra.id)
  } else {
    query = supabase.from('clinica_regras_precificacao').insert(payload)
  }
  const { data, error } = await query.select('*').single()
  if (error) throw error
  return data
}

export async function listarContratosPrecificacaoClinica({ tenantId }) {
  if (!tenantId) return []
  const { data, error } = await supabase
    .from('clinica_contratos_precificacao')
    .select('*,convenios(nome,registro_ans),unidades(nome),clinica_contrato_tabelas_precificacao(*,clinica_tabelas_precificacao(nome,tipo,edicao,metodo_calculo)),clinica_contrato_referencias_precificacao(*),clinica_regras_precificacao(id,nome,tipo_regra,origem,ativo)')
    .eq('tenant_id', tenantId)
    .order('vigencia_inicio', { ascending: false })
  if (error) throw error
  return data || []
}

export async function salvarContratoPrecificacaoClinica({ tenantId, contrato }) {
  if (!tenantId) throw new Error('Organização não selecionada.')
  if (!contrato?.convenioId) throw new Error('Selecione o convênio.')
  if (!clean(contrato?.nome)) throw new Error('Informe o nome do contrato.')
  if (!contrato?.vigenciaInicio) throw new Error('Informe o início da vigência.')

  const payload = {
    tenant_id: tenantId,
    convenio_id: contrato.convenioId,
    unidade_id: contrato.unidadeId || null,
    nome: clean(contrato.nome),
    numero_contrato: clean(contrato.numeroContrato),
    vigencia_inicio: contrato.vigenciaInicio,
    vigencia_fim: contrato.vigenciaFim || null,
    status: contrato.status || 'ativo',
    observacoes: clean(contrato.observacoes),
    updated_at: new Date().toISOString(),
  }

  let query
  if (contrato.id) {
    query = supabase
      .from('clinica_contratos_precificacao')
      .update(payload)
      .eq('tenant_id', tenantId)
      .eq('id', contrato.id)
  } else {
    query = supabase.from('clinica_contratos_precificacao').insert(payload)
  }
  const { data, error } = await query.select('*').single()
  if (error) throw error
  return data
}

export async function vincularTabelaContratoClinica({ tenantId, contratoId, vinculo }) {
  if (!tenantId || !contratoId || !vinculo?.tabelaId) throw new Error('Contrato e tabela são obrigatórios.')
  const payload = {
    tenant_id: tenantId,
    contrato_id: contratoId,
    tabela_id: vinculo.tabelaId,
    escopo_categoria: vinculo.escopoCategoria || 'todos',
    prioridade: Number(vinculo.prioridade || 100),
    ajuste_percentual: Number(vinculo.ajustePercentual || 0),
    vigencia_inicio: vinculo.vigenciaInicio,
    vigencia_fim: vinculo.vigenciaFim || null,
    updated_at: new Date().toISOString(),
  }
  const { data, error } = await supabase
    .from('clinica_contrato_tabelas_precificacao')
    .insert(payload)
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function salvarReferenciaContratoClinica({ tenantId, contratoId, referencia }) {
  if (!tenantId || !contratoId) throw new Error('Contrato inválido.')
  if (!referencia?.componente) throw new Error('Selecione o componente de referência.')
  if (referencia?.valor === '' || referencia?.valor === null || referencia?.valor === undefined) throw new Error('Informe o valor da referência.')
  if (!referencia?.vigenciaInicio) throw new Error('Informe o início da vigência.')

  const payload = {
    tenant_id: tenantId,
    contrato_id: contratoId,
    componente: referencia.componente,
    codigo: clean(referencia.codigo) || '',
    valor: Number(referencia.valor),
    vigencia_inicio: referencia.vigenciaInicio,
    vigencia_fim: referencia.vigenciaFim || null,
    updated_at: new Date().toISOString(),
  }

  const { data, error } = await supabase
    .from('clinica_contrato_referencias_precificacao')
    .upsert(payload, { onConflict: 'contrato_id,componente,codigo,vigencia_inicio' })
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function calcularValorProcedimentoClinica({
  tenantId,
  convenioId,
  unidadeId = null,
  dataHora,
  tabelaTuss = 22,
  codigoTuss,
  quantidade = 1,
  contexto = {},
}) {
  if (!tenantId || !convenioId || !clean(codigoTuss)) throw new Error('Informe convênio e código TUSS.')
  const { data, error } = await supabase.rpc('clinica_calcular_valor_procedimento', {
    p_tenant_id: tenantId,
    p_convenio_id: convenioId,
    p_unidade_id: unidadeId || null,
    p_data_hora: dataHora || new Date().toISOString(),
    p_tabela_tuss: Number(clean(tabelaTuss) ?? 22),
    p_codigo_tuss: clean(codigoTuss),
    p_quantidade: Number(quantidade || 1),
    p_contexto: contexto || {},
  })
  if (error) throw error
  return data
}
