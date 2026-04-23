import { Stethoscope, UserRound, Building2, FileCheck2, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function Atendimento() {
  const cards = [
    { label: 'Atendimentos Abertos', valor: '0', icon: UserRound },
    { label: 'Em Auditoria', valor: '0', icon: FileCheck2 },
    { label: 'Prontos p/ Faturar', valor: '0', icon: Building2 }
  ]

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-white border rounded-2xl p-6">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-blue-50 text-blue-700"><Stethoscope className="w-5 h-5" /></div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Módulo de Atendimento</h1>
              <p className="text-sm text-gray-600">Gestão do ciclo assistencial até o fechamento da conta.</p>
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          {cards.map((card) => {
            const Icon = card.icon
            return (
              <div key={card.label} className="bg-white border rounded-xl p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-gray-600">{card.label}</p>
                  <Icon className="w-4 h-4 text-blue-600" />
                </div>
                <p className="text-2xl font-bold mt-2">{card.valor}</p>
              </div>
            )
          })}
        </div>

        <div className="bg-white border rounded-xl p-4">
          <h2 className="font-semibold text-gray-900">Próxima integração</h2>
          <p className="text-sm text-gray-600 mt-1">Após fechamento do atendimento, seguir para faturamento no padrão TISS.</p>
          <Link to="/faturamento-tiss" className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 mt-3">
            Ir para faturamento <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  )
}
