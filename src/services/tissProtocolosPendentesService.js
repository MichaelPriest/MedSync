import { supabase } from '../lib/supabase/client'

const texto = (value) => String(value ?? '').trim()
const numero = (value) => Number(value || 0)

export async function listarProtocolosPendentesTiss({ tenantId, limit = 100 } = {}) {
  if (!tenantId) return []

  const { data, error } = await supabase
    .from('conciliacoes')
    .select(`
      id, tenant_id, convenio_id, numero_lote, protocolo, data_competencia,
      data_pagamento, data_pagamento_realizada, valor_cobrado, valor_pago,
      status, liberacao_status, codigo_prestador_operadora,
      convenios ( id, nome, registro_ans, codigo_ans )
    `)
    .eq('tenant_id', tenantId)
    .eq('status', 'pendente')
    .order('data_competencia', { ascending: false })
    .order('updated_at', { ascending: false })
    .limit(limit)

  if (error) throw error

  const candidatos = (data || []).filter((item) => (
    Boolean(texto(item.protocolo)) &&
    numero(item.valor_pago) === 0 &&
    !texto(item.data_pagamento) &&
    !texto(item.data_pagamento_realizada)
  ))

  if (!candidatos.length) return []

  const ids = candidatos.map((item) => item.id)
  const { data: demonstrativos, error: demonstrativosError } = await supabase
    .from('demonstrativos_importados')
    .select('conciliacao_id')
    .eq('tenant_id', tenantId)
    .in('conciliacao_id', ids)

  if (demonstrativosError) throw demonstrativosError
  const comDemonstrativo = new Set((demonstrativos || []).map((item) => item.conciliacao_id).filter(Boolean))

  return candidatos.filter((item) => !comDemonstrativo.has(item.id))
}

export function competenciaTissDaConciliacao(item = {}) {
  const value = texto(item.data_competencia)
  const match = value.match(/^(\d{4})-(\d{2})/)
  return match ? `${match[1]}-${match[2]}` : ''
}
