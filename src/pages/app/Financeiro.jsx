import { Wallet, TrendingUp, TrendingDown, Landmark } from 'lucide-react'

export default function Financeiro() {
  const indicadores = [
    { label: 'A Receber', valor: 'R$ 0,00', icon: Wallet, color: 'text-blue-600' },
    { label: 'Recebido no Mês', valor: 'R$ 0,00', icon: TrendingUp, color: 'text-green-600' },
    { label: 'Glosa no Mês', valor: 'R$ 0,00', icon: TrendingDown, color: 'text-red-600' },
    { label: 'Projeção', valor: 'R$ 0,00', icon: Landmark, color: 'text-purple-600' }
  ]

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-white border rounded-2xl p-6">
          <h1 className="text-2xl font-bold text-gray-900">Financeiro</h1>
          <p className="text-sm text-gray-600">Visão financeira integrada com contas hospitalares, baixas e glosas.</p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
          {indicadores.map((kpi) => {
            const Icon = kpi.icon
            return (
              <div key={kpi.label} className="bg-white border rounded-xl p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-gray-600">{kpi.label}</p>
                  <Icon className={`w-4 h-4 ${kpi.color}`} />
                </div>
                <p className="text-xl font-bold mt-2">{kpi.valor}</p>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
