import { CheckCheck, Wallet, AlertCircle } from 'lucide-react'

export default function BaixaContas() {
  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-white border rounded-2xl p-6">
          <div className="flex items-center gap-2">
            <CheckCheck className="w-5 h-5 text-blue-700" />
            <h1 className="text-2xl font-bold text-gray-900">Baixa de Contas</h1>
          </div>
          <p className="text-sm text-gray-600 mt-1">Controle de recebimento, baixa parcial/total e pendências de glosa.</p>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          <div className="bg-white border rounded-xl p-4"><Wallet className="w-4 h-4 text-blue-600" /><p className="mt-2 text-sm">Baixas no período</p><p className="text-2xl font-bold">0</p></div>
          <div className="bg-white border rounded-xl p-4"><AlertCircle className="w-4 h-4 text-amber-600" /><p className="mt-2 text-sm">Contas pendentes</p><p className="text-2xl font-bold">0</p></div>
          <div className="bg-white border rounded-xl p-4"><CheckCheck className="w-4 h-4 text-green-600" /><p className="mt-2 text-sm">Contas baixadas</p><p className="text-2xl font-bold">0</p></div>
        </div>
      </div>
    </div>
  )
}
