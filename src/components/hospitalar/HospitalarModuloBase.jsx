import FluxoTissHeader from './FluxoTissHeader'
import { CheckCircle2 } from 'lucide-react'

export default function HospitalarModuloBase({ etapa, titulo, descricao, comandos = [] }) {
  return (
    <div className="p-6 bg-slate-50 min-h-screen space-y-5">
      <FluxoTissHeader etapa={etapa} />
      <div className="bg-white border rounded-2xl p-5 shadow-sm">
        <h1 className="text-2xl font-bold text-gray-900">{titulo}</h1>
        <p className="text-sm text-gray-600 mt-1">{descricao}</p>
      </div>
      <div className="bg-white border rounded-2xl p-5 shadow-sm">
        <h2 className="font-semibold mb-3">Comandos-base do kernel</h2>
        <ul className="space-y-2">
          {comandos.map((cmd) => (
            <li key={cmd} className="flex items-center gap-2 text-sm">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <code className="bg-gray-50 border rounded px-2 py-1">{cmd}</code>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
