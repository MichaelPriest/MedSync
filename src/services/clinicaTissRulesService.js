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
