import { supabase } from '../lib/supabase/client'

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
  const [{ data: convenios, error }, { data: vinculos, error: vinculosError }] = await Promise.all([
    supabase.from('convenios').select('*').eq('tenant_id', tenantId).order('nome'),
    supabase.from('convenios_unidades').select('id,convenio_id,unidade_id,codigo_prestador').eq('tenant_id', tenantId),
  ])
  if (error) throw error
  if (vinculosError) throw vinculosError

  const byConvenio = new Map()
  for (const vinculo of vinculos || []) {
    if (!byConvenio.has(vinculo.convenio_id)) byConvenio.set(vinculo.convenio_id, [])
    byConvenio.get(vinculo.convenio_id).push(vinculo)
  }
  return (convenios || []).map((convenio) => ({
    ...convenio,
    unidades_vinculadas: byConvenio.get(convenio.id) || [],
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

export async function salvarConfiguracaoClinica({ tenantId, unidadeId = null, configuracao }) {
  if (!tenantId) throw new Error('Organização não selecionada.')
  const atual = await obterConfiguracaoClinica({ tenantId, unidadeId })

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
