import { supabase } from '../lib/supabase/client'

export async function listarRegrasPrestadorTiss({ convenioId = null, unidadeId = null } = {}) {
  const { data, error } = await supabase.rpc('listar_regras_prestador_tiss', {
    p_convenio_id: convenioId || null,
    p_unidade_id: unidadeId || null,
  })
  if (error) throw error
  return Array.isArray(data) ? data : []
}

export async function salvarRegraPrestadorTiss(regra) {
  const { data, error } = await supabase.rpc('salvar_regra_prestador_tiss', {
    p_convenio_id: regra.convenio_id,
    p_codigo_procedimento: String(regra.codigo_procedimento || '').replace(/\\D/g, ''),
    p_papel: regra.papel,
    p_codigo_prestador: String(regra.codigo_prestador || '').trim(),
    p_escopo: regra.escopo || null,
    p_unidade_id: regra.unidade_id || null,
    p_vigencia_inicio: regra.vigencia_inicio || null,
    p_vigencia_fim: regra.vigencia_fim || null,
    p_evidencia: regra.evidencia || null,
    p_id: regra.id || null,
  })
  if (error) throw error
  return data
}

export async function desativarRegraPrestadorTiss(id) {
  const { data, error } = await supabase.rpc('desativar_regra_prestador_tiss', { p_id: id })
  if (error) throw error
  return data
}


const emptyXmlConfiguration = {
  cabecalho: {},
  prestador: {},
  identificacao_beneficiario: {},
  autorizacao: {},
  atendimento: {},
  procedimentos: {},
  equipe: {},
  valores: {},
  regras_condicionais: [],
  observacoes: '',
}

export async function listarConfiguracoesXmlTiss({ convenioId = null, unidadeId = null } = {}) {
  const { data, error } = await supabase.rpc('listar_configuracoes_xml_tiss', {
    p_convenio_id: convenioId || null,
    p_unidade_id: unidadeId || null,
  })
  if (error) throw error
  return Array.isArray(data) ? data : []
}

export async function salvarConfiguracaoXmlTiss(configuracao) {
  const { data, error } = await supabase.rpc('salvar_configuracao_xml_tiss', {
    p_convenio_id: configuracao.convenio_id,
    p_unidade_id: configuracao.unidade_id || null,
    p_versao_tiss: configuracao.versao_tiss,
    p_tipo_guia: configuracao.tipo_guia,
    p_nome: String(configuracao.nome || '').trim(),
    p_configuracao: configuracao.configuracao || emptyXmlConfiguration,
    p_id: configuracao.id || null,
    p_canal: configuracao.canal || 'TODOS',
    p_vigencia_inicio: configuracao.vigencia_inicio || null,
    p_vigencia_fim: configuracao.vigencia_fim || null,
  })
  if (error) throw error
  return data
}

export async function desativarConfiguracaoXmlTiss(id) {
  const { data, error } = await supabase.rpc('desativar_configuracao_xml_tiss', { p_id: id })
  if (error) throw error
  return data
}

export { emptyXmlConfiguration }
