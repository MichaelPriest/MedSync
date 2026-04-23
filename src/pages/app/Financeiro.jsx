import { useEffect, useMemo, useState } from 'react'
import { Wallet, TrendingUp, TrendingDown, Landmark } from 'lucide-react'
import { getContas, getBaixas } from '../../services/hospitalOpsStorage'

export default function Financeiro() {
  const [contas, setContas] = useState([])
  const [baixas, setBaixas] = useState([])

  useEffect(() => {
    setContas(getContas())
    setBaixas(getBaixas())
  }, [])

  const indicadores = useMemo(() => {
    const totalContas = contas.reduce((acc, c) => acc + Number(c.valor || 0), 0)
    const totalPago = baixas.reduce((acc, b) => acc + Number(b.valorPago || 0), 0)
    const totalGlosa = baixas.reduce((acc, b) => acc + Number(b.valorGlosa || 0), 0)
    return {
      receber: totalContas - totalPago,
      recebido: totalPago,
      glosa: totalGlosa,
      projecao: totalContas - totalGlosa
    }
  }, [contas, baixas])

  const cards = [
    { label: 'A Receber', valor: indicadores.receber, icon: Wallet, color: 'text-blue-600' },
    { label: 'Recebido', valor: indicadores.recebido, icon: TrendingUp, color: 'text-green-600' },
    { label: 'Glosas', valor: indicadores.glosa, icon: TrendingDown, color: 'text-red-600' },
    { label: 'Projeção Líquida', valor: indicadores.projecao, icon: Landmark, color: 'text-purple-600' }
  ]

  return (
    <div className="p-6 bg-gray-50 min-h-screen space-y-6">
      <div className="bg-white border rounded-xl p-5"><h1 className="text-2xl font-bold">Financeiro</h1></div>
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => {
          const Icon = card.icon
          return (
            <div key={card.label} className="bg-white border rounded-xl p-4">
              <div className="flex items-center justify-between"><p className="text-sm text-gray-600">{card.label}</p><Icon className={`w-4 h-4 ${card.color}`} /></div>
              <p className="text-xl font-bold mt-2">R$ {card.valor.toFixed(2)}</p>
            </div>
          )
        })}
      </div>
    </div>
  )
}
