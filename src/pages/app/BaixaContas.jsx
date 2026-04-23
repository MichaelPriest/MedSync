import { useEffect, useMemo, useState } from 'react'
import { CheckCheck } from 'lucide-react'
import { getContas, getBaixas, saveBaixas, uid } from '../../services/hospitalOpsStorage'

export default function BaixaContas() {
  const [contas, setContas] = useState([])
  const [baixas, setBaixas] = useState([])
  const [form, setForm] = useState({ contaId: '', valorPago: '', valorGlosa: '0' })

  useEffect(() => {
    setContas(getContas())
    setBaixas(getBaixas())
  }, [])

  const contasDisponiveis = useMemo(() => contas.filter((c) => !baixas.some((b) => b.contaId === c.id)), [contas, baixas])

  const registrar = (e) => {
    e.preventDefault()
    if (!form.contaId || !form.valorPago) return
    const baixa = { id: uid('bxa'), contaId: form.contaId, valorPago: Number(form.valorPago), valorGlosa: Number(form.valorGlosa || 0), data: new Date().toISOString() }
    const lista = [baixa, ...baixas]
    setBaixas(lista)
    saveBaixas(lista)
    setForm({ contaId: '', valorPago: '', valorGlosa: '0' })
  }

  return (
    <div className="p-6 bg-gray-50 min-h-screen space-y-6">
      <div className="bg-white border rounded-xl p-5">
        <h1 className="font-bold text-xl flex items-center gap-2"><CheckCheck className="w-5 h-5 text-blue-600" />Baixa de Contas</h1>
        <form onSubmit={registrar} className="grid md:grid-cols-4 gap-3 mt-4">
          <select className="border rounded px-3 py-2" value={form.contaId} onChange={(e) => setForm({ ...form, contaId: e.target.value })}>
            <option value="">Conta</option>
            {contasDisponiveis.map((c) => <option key={c.id} value={c.id}>{c.paciente} - R$ {Number(c.valor).toFixed(2)}</option>)}
          </select>
          <input className="border rounded px-3 py-2" type="number" step="0.01" placeholder="Valor pago" value={form.valorPago} onChange={(e) => setForm({ ...form, valorPago: e.target.value })} />
          <input className="border rounded px-3 py-2" type="number" step="0.01" placeholder="Valor glosa" value={form.valorGlosa} onChange={(e) => setForm({ ...form, valorGlosa: e.target.value })} />
          <button className="bg-blue-600 text-white rounded px-3 py-2">Registrar baixa</button>
        </form>
      </div>
      <div className="bg-white border rounded-xl p-5 overflow-auto">
        <table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="py-2">Conta</th><th>Pago</th><th>Glosa</th><th>Data</th></tr></thead>
          <tbody>{baixas.map((b) => <tr key={b.id} className="border-b"><td className="py-2">{b.contaId}</td><td>R$ {b.valorPago.toFixed(2)}</td><td>R$ {b.valorGlosa.toFixed(2)}</td><td>{new Date(b.data).toLocaleDateString('pt-BR')}</td></tr>)}</tbody></table>
      </div>
    </div>
  )
}
