import { supabase } from '../lib/supabase/client'

const eligibilityError = (error) => {
  if (!error) return error
  const message = String(error.message || '')
  return new Error(message || 'Falha na elegibilidade da Clínica.')
}

export async function verificarElegibilidadeBeneficiarioClinica({ beneficiarioId, unidadeId = null }) {
  if (!beneficiarioId) throw new Error('Beneficiário não informado.')

  const { data, error } = await supabase.functions.invoke('clinica-elegibilidade', {
    body: {
      beneficiario_id: beneficiarioId,
      unidade_id: unidadeId || undefined,
    },
  })

  if (error) throw eligibilityError(error)
  if (data?.success === false) throw new Error(data.error || 'Falha na verificação de elegibilidade.')
  return data?.data ?? data
}

export async function listarHistoricoElegibilidadeClinica({
  tenantId,
  pacienteId = null,
  beneficiarioId = null,
  limit = 50,
}) {
  if (!tenantId) return []

  let query = supabase
    .from('clinica_elegibilidade_historico')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('consultado_em', { ascending: false })
    .limit(Math.max(1, Math.min(200, Number(limit || 50))))

  if (pacienteId) query = query.eq('paciente_id', pacienteId)
  if (beneficiarioId) query = query.eq('beneficiario_id', beneficiarioId)

  const { data, error } = await query
  if (error) throw eligibilityError(error)
  return data || []
}
