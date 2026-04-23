import { useEffect, useMemo, useState } from 'react'
import { Stethoscope, Plus, Trash2, Search } from 'lucide-react'
import { getAtendimentos, saveAtendimentos, uid } from '../../services/hospitalOpsStorage'

export default function Atendimento() {
  const [atendimentos, setAtendimentos] = useState([])
  const [busca, setBusca] = useState('')
  const [form, setForm] = useState({ paciente: '', convenio: '', tipo: 'internacao', status: 'aberto' })

  useEffect(() => setAtendimentos(getAtendimentos()), [])

  const salvar = (lista) => {
    setAtendimentos(lista)
    saveAtendimentos(lista)
  }

  const criar = (e) => {
    e.preventDefault()
    if (!form.paciente || !form.convenio) return
    salvar([{ id: uid('atd'), data: new Date().toISOString(), ...form }, ...atendimentos])
    setForm({ paciente: '', convenio: '', tipo: 'internacao', status: 'aberto' })
  }

  const remover = (id) => salvar(atendimentos.filter((a) => a.id !== id))

  const atualizarStatus = (id, status) => {
    salvar(atendimentos.map((a) => (a.id === id ? { ...a, status } : a)))
  }

  const filtrados = useMemo(() => {
    return atendimentos.filter((a) => [a.paciente, a.convenio, a.tipo, a.status].join(' ').toLowerCase().includes(busca.toLowerCase()))
  }, [atendimentos, busca])

  return (
    <div className="p-6 bg-gray-50 min-h-screen space-y-6">
      <div className="bg-white border rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4"><Stethoscope className="w-5 h-5 text-blue-600" /><h1 className="font-bold text-xl">Atendimento</h1></div>
        <form onSubmit={criar} className="grid md:grid-cols-5 gap-3">
          <input className="border rounded px-3 py-2" placeholder="Paciente" value={form.paciente} onChange={(e) => setForm({ ...form, paciente: e.target.value })} />
          <input className="border rounded px-3 py-2" placeholder="Convênio" value={form.convenio} onChange={(e) => setForm({ ...form, convenio: e.target.value })} />
          <select className="border rounded px-3 py-2" value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
            <option value="internacao">Internação</option><option value="ambulatorial">Ambulatorial</option><option value="urgencia">Urgência</option>
          </select>
          <select className="border rounded px-3 py-2" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            <option value="aberto">Aberto</option><option value="auditoria">Auditoria</option><option value="pronto_faturar">Pronto p/ faturar</option>
          </select>
          <button className="bg-blue-600 text-white rounded px-3 py-2 inline-flex items-center justify-center gap-1"><Plus className="w-4 h-4" />Adicionar</button>
        </form>
      </div>

      <div className="bg-white border rounded-xl p-5">
        <div className="relative mb-3"><Search className="w-4 h-4 absolute left-2 top-3 text-gray-400" /><input className="border rounded pl-8 pr-3 py-2 w-full" placeholder="Buscar atendimento" value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left border-b"><th className="py-2">Paciente</th><th>Convênio</th><th>Tipo</th><th>Status</th><th>Data</th><th></th></tr></thead>
            <tbody>
              {filtrados.map((a) => (
                <tr key={a.id} className="border-b">
                  <td className="py-2">{a.paciente}</td><td>{a.convenio}</td><td>{a.tipo}</td>
                  <td>
                    <select className="border rounded px-2 py-1" value={a.status} onChange={(e) => atualizarStatus(a.id, e.target.value)}>
                      <option value="aberto">Aberto</option><option value="auditoria">Auditoria</option><option value="pronto_faturar">Pronto p/ faturar</option>
                    </select>
                  </td>
                  <td>{new Date(a.data).toLocaleDateString('pt-BR')}</td>
                  <td><button onClick={() => remover(a.id)} className="text-red-600"><Trash2 className="w-4 h-4" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
