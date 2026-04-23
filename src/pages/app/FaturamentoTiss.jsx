import { useEffect, useMemo, useState } from 'react'
import { Receipt, Plus } from 'lucide-react'
import { getAtendimentos, getContas, saveContas, uid } from '../../services/hospitalOpsStorage'

export default function FaturamentoTiss() {
  const [atendimentos, setAtendimentos] = useState([])
  const [contas, setContas] = useState([])
  const [form, setForm] = useState({ atendimentoId: '', valor: '' })

  useEffect(() => {
    setAtendimentos(getAtendimentos())
    setContas(getContas())
  }, [])

  const prontos = useMemo(() => atendimentos.filter((a) => a.status === 'pronto_faturar'), [atendimentos])

  const gerarConta = (e) => {
    e.preventDefault()
    if (!form.atendimentoId || !form.valor) return
    const atendimento = atendimentos.find((a) => a.id === form.atendimentoId)
    const conta = {
      id: uid('cta'),
      atendimentoId: form.atendimentoId,
      paciente: atendimento?.paciente,
      convenio: atendimento?.convenio,
      valor: Number(form.valor),
      status: 'em_faturamento',
      competencia: new Date().toISOString().slice(0, 10)
    }
    const lista = [conta, ...contas]
    setContas(lista)
    saveContas(lista)
    setForm({ atendimentoId: '', valor: '' })
  }

  const atualizarStatus = (id, status) => {
    const lista = contas.map((c) => (c.id === id ? { ...c, status } : c))
    setContas(lista)
    saveContas(lista)
  }

  return (
    <div className="p-6 bg-gray-50 min-h-screen space-y-6">
      <div className="bg-white border rounded-xl p-5">
        <h1 className="font-bold text-xl flex items-center gap-2"><Receipt className="w-5 h-5 text-blue-600" />Faturamento TISS</h1>
        <form onSubmit={gerarConta} className="grid md:grid-cols-3 gap-3 mt-4">
          <select className="border rounded px-3 py-2" value={form.atendimentoId} onChange={(e) => setForm({ ...form, atendimentoId: e.target.value })}>
            <option value="">Selecione atendimento pronto para faturar</option>
            {prontos.map((a) => <option key={a.id} value={a.id}>{a.paciente} - {a.convenio}</option>)}
          </select>
          <input className="border rounded px-3 py-2" type="number" step="0.01" placeholder="Valor da conta" value={form.valor} onChange={(e) => setForm({ ...form, valor: e.target.value })} />
          <button className="bg-blue-600 text-white rounded px-3 py-2 inline-flex items-center justify-center gap-1"><Plus className="w-4 h-4" />Gerar conta</button>
        </form>
      </div>

      <div className="bg-white border rounded-xl p-5 overflow-auto">
        <table className="w-full text-sm">
          <thead><tr className="border-b text-left"><th className="py-2">Paciente</th><th>Convênio</th><th>Competência</th><th>Valor</th><th>Status</th></tr></thead>
          <tbody>
            {contas.map((c) => (
              <tr className="border-b" key={c.id}>
                <td className="py-2">{c.paciente}</td><td>{c.convenio}</td><td>{new Date(c.competencia).toLocaleDateString('pt-BR')}</td><td>R$ {c.valor.toFixed(2)}</td>
                <td>
                  <select className="border rounded px-2 py-1" value={c.status} onChange={(e) => atualizarStatus(c.id, e.target.value)}>
                    <option value="em_faturamento">Em faturamento</option>
                    <option value="faturada">Faturada</option>
                    <option value="enviada">Enviada</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
