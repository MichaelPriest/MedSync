import { useEffect, useMemo, useState } from 'react'
import { FileSpreadsheet } from 'lucide-react'
import { getContas } from '../../services/hospitalOpsStorage'

export default function RelacaoContas() {
  const [contas, setContas] = useState([])
  const [convenio, setConvenio] = useState('')

  useEffect(() => setContas(getContas()), [])

  const convenios = [...new Set(contas.map((c) => c.convenio).filter(Boolean))]
  const filtradas = useMemo(() => convenio ? contas.filter((c) => c.convenio === convenio) : contas, [contas, convenio])
  const total = filtradas.reduce((acc, c) => acc + Number(c.valor || 0), 0)

  return (
    <div className="p-6 bg-gray-50 min-h-screen space-y-6">
      <div className="bg-white border rounded-xl p-5 flex items-center gap-2"><FileSpreadsheet className="w-5 h-5 text-blue-600" /><h1 className="font-bold text-xl">Relação de Contas</h1></div>
      <div className="bg-white border rounded-xl p-5">
        <select className="border rounded px-3 py-2" value={convenio} onChange={(e) => setConvenio(e.target.value)}>
          <option value="">Todos convênios</option>
          {convenios.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <p className="text-sm text-gray-600 mt-2">Total selecionado: <strong>R$ {total.toFixed(2)}</strong></p>
        <div className="mt-3 overflow-auto">
          <table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="py-2">Paciente</th><th>Convênio</th><th>Status</th><th>Valor</th></tr></thead>
            <tbody>{filtradas.map((c) => <tr key={c.id} className="border-b"><td className="py-2">{c.paciente}</td><td>{c.convenio}</td><td>{c.status}</td><td>R$ {Number(c.valor).toFixed(2)}</td></tr>)}</tbody></table>
        </div>
      </div>
    </div>
  )
}
