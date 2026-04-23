import { Receipt, FileCheck2, Send, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function FaturamentoTiss() {
  const etapas = [
    'Consolidação de contas por competência',
    'Validação de campos obrigatórios do padrão TISS',
    'Preparação para geração e envio de lotes'
  ]

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-white border rounded-2xl p-6">
          <div className="flex items-center gap-2">
            <Receipt className="w-5 h-5 text-blue-700" />
            <h1 className="text-2xl font-bold text-gray-900">Faturamento TISS</h1>
          </div>
          <p className="text-sm text-gray-600 mt-1">Fluxo de faturamento seguindo padronização TISS.</p>
        </div>

        <div className="bg-white border rounded-xl p-4 space-y-3">
          {etapas.map((etapa) => (
            <div key={etapa} className="flex items-start gap-2 text-sm text-gray-700">
              <FileCheck2 className="w-4 h-4 mt-0.5 text-green-600" />
              <span>{etapa}</span>
            </div>
          ))}
        </div>

        <div className="bg-white border rounded-xl p-4">
          <p className="text-sm text-gray-600">Geração operacional de lotes de envio:</p>
          <Link to="/lotes-tiss" className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 mt-2">
            Abrir lotes TISS <ArrowRight className="w-4 h-4" />
          </Link>
          <div className="mt-3 inline-flex items-center gap-2 px-2 py-1 bg-blue-50 text-blue-700 rounded text-xs">
            <Send className="w-3 h-3" /> Integração preparada para próxima etapa
          </div>
        </div>
      </div>
    </div>
  )
}
