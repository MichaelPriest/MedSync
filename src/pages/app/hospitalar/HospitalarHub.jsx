import { Link } from 'react-router-dom'
import { Boxes } from 'lucide-react'

const modulos = [
  ['Pacientes', '/hospitalar/pacientes'],
  ['Prontuário', '/hospitalar/prontuario'],
  ['Assistencial Clínico', '/hospitalar/assistencial'],
  ['Leitos/Internação', '/hospitalar/leitos'],
  ['Agenda Ambulatorial', '/hospitalar/agenda'],
  ['Exames/Laboratório', '/hospitalar/exames'],
  ['Farmácia/Suprimentos', '/hospitalar/farmacia'],
  ['Faturamento TISS', '/hospitalar/faturamento'],
  ['Glosas/Recursos', '/hospitalar/glosas'],
  ['Financeiro', '/hospitalar/financeiro'],
  ['BI/Analytics', '/hospitalar/bi'],
  ['Integrações', '/hospitalar/integracoes'],
  ['Segurança/Auditoria', '/hospitalar/seguranca']
]

export default function HospitalarHub() {
  return (
    <div className="p-6 bg-slate-50 min-h-screen space-y-5">
      <div className="bg-white border rounded-2xl p-5 shadow-sm">
        <h1 className="text-2xl font-bold flex items-center gap-2"><Boxes className="w-5 h-5 text-blue-600" />Sistema Hospitalar End-to-End</h1>
        <p className="text-sm text-gray-600 mt-1">Estrutura completa baseada em fluxos TISS/TUSS com referência em Tasy/MV.</p>
      </div>
      <div className="grid md:grid-cols-3 gap-3">
        {modulos.map(([label, to]) => <Link key={to} to={to} className="bg-white border rounded-xl p-3 hover:bg-blue-50 text-sm font-medium">{label}</Link>)}
      </div>
    </div>
  )
}
