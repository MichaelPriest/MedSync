import { Layers, FileSpreadsheet, Clock3 } from 'lucide-react'

export default function LotesTiss() {
  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-white border rounded-2xl p-6">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-blue-700" />
            <h1 className="text-2xl font-bold text-gray-900">Geração de Lotes TISS</h1>
          </div>
          <p className="text-sm text-gray-600 mt-1">Agrupamento de contas para envio, protocolo e rastreabilidade.</p>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-white border rounded-xl p-4">
            <FileSpreadsheet className="w-4 h-4 text-blue-600" />
            <h2 className="font-semibold mt-2">Relação de Contas</h2>
            <p className="text-sm text-gray-600">Pronta para montar lotes por convênio e competência.</p>
          </div>
          <div className="bg-white border rounded-xl p-4">
            <Clock3 className="w-4 h-4 text-amber-600" />
            <h2 className="font-semibold mt-2">Status de Envio</h2>
            <p className="text-sm text-gray-600">Rascunho, enviado, aceito, pendente ou devolvido.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
