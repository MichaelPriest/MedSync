import { useEffect, useMemo, useState } from 'react'
import { Wallet, TrendingUp, TrendingDown, Landmark } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import FluxoTissHeader from '../../components/hospitalar/FluxoTissHeader'

export default function Financeiro() {
  const { tenantAtual } = useTenant()
  const [contas, setContas] = useState([])
  const [baixas, setBaixas] = useState([])

  useEffect(() => {
    const carregar = async () => {
      if (!tenantAtual?.id) return
      const [{ data: ctas }, { data: bxs }] = await Promise.all([
        supabase.from('contas_hospitalares').select('valor_bruto').eq('tenant_id', tenantAtual.id),
        supabase.from('baixas_contas').select('valor_pago,valor_glosado').eq('tenant_id', tenantAtual.id)
      ])
      setContas(ctas || [])
      setBaixas(bxs || [])
    }
    carregar()
  }, [tenantAtual?.id])

  const kpi = useMemo(() => {
    const faturado = contas.reduce((a, c) => a + Number(c.valor_bruto || 0), 0)
    const recebido = baixas.reduce((a, b) => a + Number(b.valor_pago || 0), 0)
    const glosa = baixas.reduce((a, b) => a + Number(b.valor_glosado || 0), 0)
    return { faturado, recebido, glosa, receber: faturado - recebido }
  }, [contas, baixas])

  const cards = [
    { label: 'A Receber', valor: kpi.receber, icon: Wallet, color: 'text-blue-600' },
    { label: 'Recebido', valor: kpi.recebido, icon: TrendingUp, color: 'text-green-600' },
    { label: 'Glosas', valor: kpi.glosa, icon: TrendingDown, color: 'text-red-600' },
    { label: 'Faturado', valor: kpi.faturado, icon: Landmark, color: 'text-indigo-600' }
  ]

  return (
    <div className="p-6 bg-slate-50 min-h-screen space-y-5">
      <FluxoTissHeader etapa="financeiro" />
      <h1 className="text-2xl font-bold mb-4">Financeiro</h1>
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => {
          const Icon = card.icon
          return (
            <div key={card.label} className="bg-white border rounded-2xl p-4 shadow-sm">
              <div className="flex items-center justify-between"><p className="text-sm text-gray-600">{card.label}</p><Icon className={`w-4 h-4 ${card.color}`} /></div>
              <p className="text-xl font-bold mt-2">R$ {card.valor.toFixed(2)}</p>
            </div>
          )
        })}
      </div>
    </div>
  )
}
