import { supabase } from '../lib/supabase/client'

const invokeBilling = async (body) => {
  const { data, error } = await supabase.functions.invoke('billing-asaas', { body })
  if (error) throw error
  if (!data?.success) throw new Error(data?.error || 'Não foi possível concluir a operação de cobrança.')
  return data
}

export const billingService = {
  async status() {
    return invokeBilling({ action: 'status' })
  },

  async createCheckout(planId, cycle = 'monthly') {
    if (!planId) throw new Error('Plano é obrigatório para iniciar o checkout.')
    return invokeBilling({
      action: 'create_checkout',
      plan_id: planId,
      cycle,
    })
  },
}

export default billingService
