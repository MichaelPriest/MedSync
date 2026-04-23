import { useEffect, useState } from 'react'
import { UserRound, Plus, Trash2, Search } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import FluxoTissHeader from '../../components/hospitalar/FluxoTissHeader'
import { tasy } from '../../services/hospitalarKernelService'

export default function Pacientes() {
  const { tenantAtual } = useTenant()
  const [pacientes, setPacientes] = useState([])
  const [busca, setBusca] = useState('')
  const [form, setForm] = useState({ nome: '', documento: '', nascimento: '', telefone: '' })

  const carregar = async () => {
    if (!tenantAtual?.id) return
    const { data } = await tasy.paciente.consultar({ tenantId: tenantAtual.id })
    setPacientes(data || [])
  }

  useEffect(() => { carregar() }, [tenantAtual?.id])

  const salvar = async (e) => {
    e.preventDefault()
    if (!tenantAtual?.id || !form.nome) return
    await tasy.paciente.cadastrar({
      tenantId: tenantAtual.id,
      payload: { nome: form.nome, documento: form.documento, data_nascimento: form.nascimento || null, telefone: form.telefone }
    })
    setForm({ nome: '', documento: '', nascimento: '', telefone: '' })
    carregar()
  }

  const remover = async (id) => {
    await supabase.from('pacientes').delete().eq('id', id)
    carregar()
  }

  const filtrados = pacientes.filter((p) => `${p.nome} ${p.documento || ''}`.toLowerCase().includes(busca.toLowerCase()))

  return (
    <div className="p-6 bg-slate-50 min-h-screen space-y-5">
      <FluxoTissHeader etapa="cadastro" />
      <div className="bg-white rounded-2xl border p-5 shadow-sm">
        <h1 className="text-xl font-bold flex items-center gap-2"><UserRound className="w-5 h-5 text-blue-600" />Pacientes</h1>
        <p className="text-sm text-gray-600 mt-1">Cadastro mestre de pacientes para atendimento e faturamento.</p>
        <form onSubmit={salvar} className="grid md:grid-cols-5 gap-2 mt-4">
          <input className="border rounded-lg px-3 py-2" placeholder="Nome" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
          <input className="border rounded-lg px-3 py-2" placeholder="Documento" value={form.documento} onChange={(e) => setForm({ ...form, documento: e.target.value })} />
          <input type="date" className="border rounded-lg px-3 py-2" value={form.nascimento} onChange={(e) => setForm({ ...form, nascimento: e.target.value })} />
          <input className="border rounded-lg px-3 py-2" placeholder="Telefone" value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} />
          <button className="bg-blue-600 text-white rounded-lg px-3 py-2 inline-flex items-center justify-center gap-1"><Plus className="w-4 h-4" />Cadastrar</button>
        </form>
      </div>

      <div className="bg-white rounded-2xl border p-5 shadow-sm">
        <div className="relative mb-3"><Search className="w-4 h-4 absolute left-2 top-3 text-gray-400" /><input className="border rounded-lg pl-8 pr-3 py-2 w-full" placeholder="Buscar paciente" value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
        <table className="w-full text-sm">
          <thead><tr className="border-b text-left"><th className="py-2">Nome</th><th>Documento</th><th>Nascimento</th><th>Telefone</th><th></th></tr></thead>
          <tbody>{filtrados.map((p) => <tr key={p.id} className="border-b"><td className="py-2">{p.nome}</td><td>{p.documento || '-'}</td><td>{p.data_nascimento ? new Date(p.data_nascimento).toLocaleDateString('pt-BR') : '-'}</td><td>{p.telefone || '-'}</td><td><button onClick={() => remover(p.id)} className="text-red-600"><Trash2 className="w-4 h-4" /></button></td></tr>)}</tbody>
        </table>
      </div>
    </div>
  )
}
