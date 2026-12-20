import { supabase } from '../lib/supabase/client'
import {
  mapaDuplicidadesCatalogo, prepararVinculoCatalogo, registrarVinculoCatalogo,
  permiteVinculoValorDireto, valorVinculoCatalogo, ajustePercentualNegociado, exigeUnidadeTiss60, normalizarUnidadeClinica,
} from '../utils/clinicaVinculoCatalogo'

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
  if (tabela.vigenciaFim && tabela.vigenciaFim < tabela.vigenciaInicio) throw new Error('Vigência final anterior à inicial.')
  if (['SIMPRO', 'BRASINDICE'].includes(tabela.tipo) && (!clean(tabela.edicao) || !clean(tabela.licencaReferencia))) throw new Error('Informe a edição e a referência da licença.')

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
    ...(tabela.periodicidade ? { metadata: { ...(tabela.metadata || {}), periodicidade: tabela.periodicidade } } : {}),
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
  const [itens, deparas] = await Promise.all([
    listarPaginasVinculo(() => supabase.from('clinica_tabela_itens_precificacao').select('*').eq('tenant_id', tenantId).eq('tabela_id', tabelaId)),
    listarPaginasVinculo(() => supabase.from('clinica_tabela_depara_tuss').select('*').eq('tenant_id', tenantId).eq('tabela_id', tabelaId).eq('ativo', true)),
  ])
  itens.sort((a, b) => String(a.codigo_origem).localeCompare(String(b.codigo_origem)))
  deparas.sort((a, b) => String(b.vigencia_inicio).localeCompare(String(a.vigencia_inicio)))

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
  const exigeTiss = exigeUnidadeTiss60(item.categoria, tabelaTuss)
  const unidadeCobranca = normalizarUnidadeClinica(item.unidadeCobranca, exigeTiss)
  if (exigeTiss && !unidadeCobranca) throw new Error('Selecione a unidade de cobrança TUSS 60 do item.')

  const payload = {
    tenant_id: tenantId,
    tabela_id: tabelaId,
    codigo_origem: clean(item.codigoOrigem),
    descricao: clean(item.descricao),
    categoria: item.categoria || 'outro',
    unidade_cobranca: unidadeCobranca || null,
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

// Pagina todas as linhas: o limite padrão da Data API não pode ocultar itens
// ou de-paras durante a checagem de duplicidade.
async function listarPaginasVinculo(query) {
  const rows = []
  const tamanho = 500
  for (let inicio = 0; ; inicio += tamanho) {
    const { data, error } = await query().order('id').range(inicio, inicio + tamanho - 1)
    if (error) throw error
    rows.push(...(data || []))
    if (!data || data.length < tamanho) return rows
  }
}

const CAMPOS_CATALOGO_VINCULO = 'id,nome,tipo_item,codigo_interno,codigo_tuss,tabela_tuss,codigo_simpro,codigo_brasindice,unidade_medida,unidade_cobranca,valor_venda,valor_referencia,ativo,bloqueado_cobranca,vigencia_inicio,vigencia_fim,grupo_id,subgrupo_id,grupo:clinica_itens_grupos(nome),subgrupo:clinica_itens_subgrupos(nome)'

export async function listarCatalogoParaTabelaClinica({ tenantId, tabelaId }) {
  if (!tenantId || !tabelaId) throw new Error('Organização e tabela são obrigatórias.')
  const [catalogo, itens, deparas] = await Promise.all([
    listarPaginasVinculo(() => supabase.from('clinica_itens_catalogo').select(CAMPOS_CATALOGO_VINCULO).eq('tenant_id', tenantId).eq('ativo', true)),
    listarPaginasVinculo(() => supabase.from('clinica_tabela_itens_precificacao').select('id,catalogo_item_id,codigo_origem').eq('tenant_id', tenantId).eq('tabela_id', tabelaId)),
    listarPaginasVinculo(() => supabase.from('clinica_tabela_depara_tuss').select('id,tabela_tuss,codigo_tuss').eq('tenant_id', tenantId).eq('tabela_id', tabelaId)),
  ])
  return { catalogo, existentes: mapaDuplicidadesCatalogo(itens, deparas) }
}

export async function vincularItensCatalogoTabelaClinica({ tenantId, tabelaId, selecionados, vigenciaInicio, vigenciaFim, onProgress }) {
  if (!tenantId || !tabelaId || !Array.isArray(selecionados) || !selecionados.length) throw new Error('Selecione pelo menos um item.')
  const { data: tabela, error: tabelaError } = await supabase.from('clinica_tabelas_precificacao').select('id,tipo,metodo_calculo,vigencia_inicio,vigencia_fim').eq('tenant_id', tenantId).eq('id', tabelaId).single()
  if (tabelaError) throw tabelaError
  if (!permiteVinculoValorDireto(tabela)) throw new Error('Vinculação por preço unitário disponível para tabelas de valor direto ou referencial.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(vigenciaInicio || '') || vigenciaInicio < tabela.vigencia_inicio
      || (vigenciaFim && (!/^\d{4}-\d{2}-\d{2}$/.test(vigenciaFim) || vigenciaFim < vigenciaInicio))
      || (tabela.vigencia_fim && (vigenciaInicio > tabela.vigencia_fim || (vigenciaFim && vigenciaFim > tabela.vigencia_fim)))) {
    throw new Error('Informe a vigência dentro do período da tabela.')
  }
  const { catalogo, existentes } = await listarCatalogoParaTabelaClinica({ tenantId, tabelaId })
  const porId = new Map(catalogo.map(item => [item.id, item]))
  const preparados = []
  const falhas = []
  const concluidos = []
  // Revalida dados, preço e duplicidade no momento da gravação.
  for (const selecionado of selecionados) {
    const item = porId.get(selecionado.id)
    const dados = prepararVinculoCatalogo(item, existentes, tabela)
    const preco = valorVinculoCatalogo(selecionado.preco)
    const fim = vigenciaFim || tabela.vigencia_fim || null
    if (dados.erro || preco === null || (item?.vigencia_inicio && vigenciaInicio < item.vigencia_inicio)
        || (item?.vigencia_fim && (!fim || fim > item.vigencia_fim || vigenciaInicio > item.vigencia_fim))) {
      falhas.push({ id: selecionado.id, nome: item?.nome || selecionado.id, motivo: dados.erro || (preco === null ? 'Preço unitário positivo obrigatório.' : 'Vigência fora do cadastro mestre.') })
      continue
    }
    registrarVinculoCatalogo(existentes, item, dados)
    preparados.push({ item, dados, preco })
  }
  // Grava em lotes limitados, com reversão dos itens recém-criados caso
  // a criação dos de-paras falhe. Não atualiza nem exclui itens preexistentes.
  const tamanho = 50
  for (let inicio = 0; inicio < preparados.length; inicio += tamanho) {
    const lote = preparados.slice(inicio, inicio + tamanho)
    const payload = lote.map(({ item, dados, preco }) => ({
      tenant_id: tenantId, tabela_id: tabelaId, catalogo_item_id: item.id,
      codigo_origem: dados.origem, descricao: item.nome, categoria: dados.categoria,
      unidade_cobranca: dados.unidade, valor_base: preco, multiplicador_padrao: 1, ativo: true,
      metadata: { origem: 'catalogo_itens' },
    }))
    const { data: criados, error: erroItens } = await supabase.from('clinica_tabela_itens_precificacao').insert(payload).select('id,catalogo_item_id')
    if (erroItens) {
      falhas.push(...lote.map(({ item }) => ({ id: item.id, nome: item.nome, motivo: erroItens.message || 'Falha ao gravar lote.' })))
    } else {
      const mapeados = new Map((criados || []).map(row => [row.catalogo_item_id, row.id]))
      let erroDepara = null
      if (mapeados.size !== lote.length || lote.some(({ item }) => !mapeados.has(item.id))) {
        erroDepara = { message: 'O banco não retornou todos os itens gravados.' }
      } else {
        const deparas = lote.map(({ item, dados }) => ({
          tenant_id: tenantId, tabela_id: tabelaId, item_id: mapeados.get(item.id),
          tabela_tuss: dados.tabela, codigo_tuss: dados.codigo, vigencia_inicio: vigenciaInicio,
          vigencia_fim: vigenciaFim || tabela.vigencia_fim || null, origem: 'manual', ativo: true,
        }))
        const res = await supabase.from('clinica_tabela_depara_tuss').insert(deparas)
        erroDepara = res.error
      }
      if (erroDepara) {
        const ids = (criados || []).map(row => row.id)
        let erroReversao = null
        if (ids.length) {
          const res = await supabase.from('clinica_tabela_itens_precificacao').delete().eq('tenant_id', tenantId).eq('tabela_id', tabelaId).in('id', ids).select('id')
          erroReversao = res.error || (res.data?.length !== ids.length ? { message: 'Nem todos os itens foram revertidos.' } : null)
        }
        const motivo = (erroDepara.message || 'Falha ao criar de-para.') + (erroReversao ? ' Atenção: revisão manual necessária; ' + erroReversao.message : '')
        falhas.push(...lote.map(({ item }) => ({ id: item.id, nome: item.nome, motivo })))
        if (erroReversao) {
          falhas.push(...preparados.slice(inicio + tamanho).map(({ item }) => ({ id: item.id, nome: item.nome, motivo: 'Não processado após falha na reversão.' })))
          break
        }
      } else {
        concluidos.push(...lote.map(({ item }) => item.id))
      }
    }
    onProgress?.({ feitos: concluidos.length + falhas.length, total: selecionados.length })
  }
  return { concluidos, falhas }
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
  const ajuste = ajustePercentualNegociado(vinculo.ajustePercentual ?? '0', vinculo.modoPercentual)
  const prioridade = Number(vinculo.prioridade ?? 100)
  if (ajuste === null) throw new Error('Informe um percentual que resulte em preço positivo.')
  if (!Number.isInteger(prioridade) || prioridade < 0) throw new Error('Prioridade deve ser um inteiro não negativo.')
  if (!vinculo.vigenciaInicio || (vinculo.vigenciaFim && vinculo.vigenciaFim < vinculo.vigenciaInicio)) throw new Error('Vigência inválida.')
  const escopo = vinculo.escopoCategoria || 'todos'
  const existentes = await listarPaginasVinculo(() => supabase.from('clinica_contrato_tabelas_precificacao').select('id,vigencia_inicio,vigencia_fim').eq('tenant_id', tenantId).eq('contrato_id', contratoId).eq('tabela_id', vinculo.tabelaId).eq('escopo_categoria', escopo))
  if (existentes.some(row => row.id !== vinculo.id && row.vigencia_inicio <= (vinculo.vigenciaFim || '9999-12-31') && vinculo.vigenciaInicio <= (row.vigencia_fim || '9999-12-31'))) {
    throw new Error('Já existe vínculo com a mesma tabela e categoria nesse período. Encerre a vigência anterior antes de cadastrar outra.')
  }
  const payload = {
    tenant_id: tenantId,
    contrato_id: contratoId,
    tabela_id: vinculo.tabelaId,
    escopo_categoria: escopo,
    prioridade,
    ajuste_percentual: ajuste,
    vigencia_inicio: vinculo.vigenciaInicio,
    vigencia_fim: vinculo.vigenciaFim || null,
    updated_at: new Date().toISOString(),
  }
  const base = supabase.from('clinica_contrato_tabelas_precificacao')
  const query = vinculo.id
    ? base.update({ prioridade, ajuste_percentual: ajuste, vigencia_fim: payload.vigencia_fim, updated_at: payload.updated_at })
      .eq('tenant_id', tenantId).eq('contrato_id', contratoId).eq('id', vinculo.id)
      .eq('tabela_id', vinculo.tabelaId).eq('escopo_categoria', escopo).eq('vigencia_inicio', vinculo.vigenciaInicio)
    : base.insert(payload)
  const { data, error } = await query.select('*').single()
  if (error) throw error
  return data
}

// A edição fica disponível para precificação apenas quando ativada e vinculada ao contrato.
export async function ativarEdicaoReferencialClinica({ tenantId, tabelaId }) {
  if (!tenantId || !tabelaId) throw new Error('Edição inválida.')
  const { data: tabela, error: erroTabela } = await supabase.from('clinica_tabelas_precificacao')
    .select('id,tipo,edicao,licenca_referencia').eq('tenant_id', tenantId).eq('id', tabelaId).single()
  if (erroTabela) throw erroTabela
  if (!['SIMPRO', 'BRASINDICE'].includes(tabela.tipo) || !tabela.edicao || !tabela.licenca_referencia) throw new Error('Informe a edição e a licença antes de ativar.')
  const itens = await listarItensTabelaPrecificacaoClinica({ tenantId, tabelaId })
  if (!itens.length || itens.some(i => i.ativo !== false && (valorVinculoCatalogo(i.valor_base) === null || !i.deparas_tuss.length))) throw new Error('A edição precisa ter itens com valor-base positivo e de-para TUSS.')
  if (!itens.some(i => i.ativo !== false && i.deparas_tuss.length)) throw new Error('Nenhum item ativo na edição.')
  const { data, error } = await supabase.from('clinica_tabelas_precificacao').update({ status: 'ativo', updated_at: new Date().toISOString() }).eq('tenant_id', tenantId).eq('id', tabelaId).select('*').single()
  if (error) throw error
  return data
}

export async function encerrarVigenciaEdicaoReferencialClinica({ tenantId, tabelaId, fim }) {
  if (!tenantId || !tabelaId || !/^\d{4}-\d{2}-\d{2}$/.test(fim || '')) throw new Error('Informe a data final.')
  const { data, error } = await supabase.from('clinica_tabelas_precificacao').update({ vigencia_fim: fim, updated_at: new Date().toISOString() })
    .eq('tenant_id', tenantId).eq('id', tabelaId).in('tipo', ['SIMPRO','BRASINDICE']).lte('vigencia_inicio', fim).select('*').single()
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

// Consulta comercial por data de execução. O cálculo final continua sendo
// autoritativo no RPC clinica_calcular_valor_procedimento.
export async function buscarItensComerciaisPorDataClinica({ tenantId, convenioId, unidadeId = null, tabelaTuss, busca, dataExecucao, limite = 30 }) {
  const dia = String(dataExecucao || '').slice(0, 10)
  if (!tenantId || !convenioId || !/^\d{4}-\d{2}-\d{2}$/.test(dia)) throw new Error('Informe convênio e data de execução.')
  const dataFim = 'vigencia_fim.is.null,vigencia_fim.gte.' + dia
  const validos = query => query.lte('vigencia_inicio', dia).or(dataFim)
  const contratos = await listarPaginasVinculo(() => validos(supabase.from('clinica_contratos_precificacao').select('id,unidade_id,vigencia_inicio,created_at').eq('tenant_id', tenantId).eq('convenio_id', convenioId).eq('status', 'ativo')))
  const contrato = contratos.filter(c => !c.unidade_id || c.unidade_id === unidadeId)
    .sort((a,b) => Number(b.unidade_id === unidadeId && Boolean(unidadeId)) - Number(a.unidade_id === unidadeId && Boolean(unidadeId)) || String(b.vigencia_inicio).localeCompare(String(a.vigencia_inicio)) || String(b.created_at).localeCompare(String(a.created_at)))[0]
  if (!contrato) return []
  const vinculos = await listarPaginasVinculo(() => validos(supabase.from('clinica_contrato_tabelas_precificacao').select('id,tabela_id,escopo_categoria,prioridade').eq('tenant_id', tenantId).eq('contrato_id', contrato.id)))
  if (!vinculos.length) return []
  const tabelas = await listarPaginasVinculo(() => validos(supabase.from('clinica_tabelas_precificacao').select('id,nome,vigencia_inicio').eq('tenant_id', tenantId).eq('status','ativo')))
  const porId = new Map(tabelas.map(t => [t.id,t]))
  const termo = String(busca || '').trim()
  const resultados = []
  // Busca por código e descrição separadamente para não depender de OR
  // entre tabelas distintas na API.
  for (const vinculo of vinculos) {
    const tabela = porId.get(vinculo.tabela_id)
    if (!tabela) continue
    const base = () => {
      let query = validos(supabase.from('clinica_tabela_depara_tuss')
        .select('id,codigo_tuss,tabela_tuss,vigencia_inicio,item:clinica_tabela_itens_precificacao!inner(descricao,categoria,ativo)')
        .eq('tenant_id', tenantId).eq('tabela_id', tabela.id).eq('tabela_tuss', Number(tabelaTuss)).eq('ativo', true).eq('item.ativo', true))
      if (vinculo.escopo_categoria !== 'todos') query = query.eq('item.categoria', vinculo.escopo_categoria)
      return query
    }
    const [codigo, descricao] = await Promise.all([
      base().ilike('codigo_tuss', '%' + termo + '%').order('codigo_tuss').limit(100),
      base().ilike('item.descricao', '%' + termo + '%').order('codigo_tuss').limit(100),
    ])
    if (codigo.error || descricao.error) throw codigo.error || descricao.error
    for (const row of [...(codigo.data || []), ...(descricao.data || [])]) {
      if (!row.item) continue
      resultados.push({ codigo: row.codigo_tuss, descricao: row.item.descricao, tabela_tuss: row.tabela_tuss, tabela_nome: tabela.nome, categoria: row.item.categoria, prioridade: Number(vinculo.prioridade), especifico: vinculo.escopo_categoria === row.item.categoria, edicao: tabela.vigencia_inicio, depara: row.vigencia_inicio })
    }
  }
  resultados.sort((a,b) => a.prioridade - b.prioridade || Number(b.especifico) - Number(a.especifico) || String(b.edicao).localeCompare(String(a.edicao)) || String(b.depara).localeCompare(String(a.depara)))
  const unicos = new Map()
  for (const row of resultados) if (!unicos.has(row.codigo)) unicos.set(row.codigo, row)
  const rank = row => row.codigo === termo ? 0 : String(row.codigo).startsWith(termo) ? 1 : String(row.descricao).toLowerCase().startsWith(termo.toLowerCase()) ? 2 : 3
  return [...unicos.values()].sort((a,b) => rank(a) - rank(b) || String(a.codigo).localeCompare(String(b.codigo))).slice(0, Math.max(1, Math.min(Number(limite) || 30,50)))
}
