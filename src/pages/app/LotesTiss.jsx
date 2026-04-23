import { useEffect, useState } from 'react'
import { Layers, Plus } from 'lucide-react'
import { getContas, getLotes, saveLotes, uid } from '../../services/hospitalOpsStorage'

export default function LotesTiss() {
  const [contas, setContas] = useState([])
  const [lotes, setLotes] = useState([])
  const [selecionadas, setSelecionadas] = useState([])

  useEffect(() => {
    setContas(getContas())
    setLotes(getLotes())
  }, [])

  const toggleConta = (id) => {
    setSelecionadas((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])
  }

  const criarLote = () => {
    if (selecionadas.length === 0) return
    const contasLote = contas.filter((c) => selecionadas.includes(c.id))
    const lote = {
      id: uid('lot'),
      numero: `L${Date.now().toString().slice(-6)}`,
      status: 'rascunho',
      contaIds: selecionadas,
      total: contasLote.reduce((acc, c) => acc + Number(c.valor || 0), 0)
    }
    const lista = [lote, ...lotes]
    setLotes(lista)
    saveLotes(lista)
    setSelecionadas([])
  }

  const atualizarStatus = (id, status) => {
    const lista = lotes.map((l) => l.id === id ? { ...l, status } : l)
    setLotes(lista)
    saveLotes(lista)
  }

  return (
    <div className="p-6 bg-gray-50 min-h-screen grid lg:grid-cols-2 gap-5">
      <section className="bg-white border rounded-xl p-5">
        <h1 className="font-bold text-lg flex items-center gap-2"><Layers className="w-5 h-5 text-blue-600" />Gerar lote TISS</h1>
        <div className="space-y-2 mt-3 max-h-[420px] overflow-auto">
          {contas.map((c) => (
            <label key={c.id} className="flex items-center justify-between border rounded p-2 text-sm">
              <span>{c.paciente} - {c.convenio}</span>
              <input type="checkbox" checked={selecionadas.includes(c.id)} onChange={() => toggleConta(c.id)} />
            </label>
          ))}
        </div>
        <button onClick={criarLote} className="mt-3 bg-blue-600 text-white rounded px-3 py-2 inline-flex items-center gap-1"><Plus className="w-4 h-4" />Criar lote</button>
      </section>

      <section className="bg-white border rounded-xl p-5 overflow-auto">
        <h2 className="font-semibold mb-3">Lotes gerados</h2>
        <table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="py-2">Número</th><th>Contas</th><th>Total</th><th>Status</th></tr></thead>
          <tbody>{lotes.map((l) => <tr key={l.id} className="border-b"><td className="py-2">{l.numero}</td><td>{l.contaIds.length}</td><td>R$ {l.total.toFixed(2)}</td><td><select className="border rounded px-2 py-1" value={l.status} onChange={(e) => atualizarStatus(l.id, e.target.value)}><option value="rascunho">Rascunho</option><option value="enviado">Enviado</option><option value="aceito">Aceito</option><option value="devolvido">Devolvido</option></select></td></tr>)}</tbody></table>
      </section>
    </div>
  )
}
