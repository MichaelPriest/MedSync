import { useEffect, useState } from 'react'
import { Stethoscope, Plus, ClipboardCheck } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import FluxoTissHeader from '../../components/hospitalar/FluxoTissHeader'
import { tasy } from '../../services/hospitalarKernelService'

export default function Atendimento() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [pacientes, setPacientes] = useState([])
  const [convenios, setConvenios] = useState([])
  const [atendimentos, setAtendimentos] = useState([])
  const [form, setForm] = useState({ pacienteId: '', convenioId: '', tipo: 'internacao', status: 'aberto' })

  const carregar = async () => {
    if (!tenantAtual?.id) return
    const [{ data: pac }, { data: conv }, { data: atd }] = await Promise.all([
      supabase.from('pacientes').select('id, nome').eq('tenant_id', tenantAtual.id).order('nome'),
      supabase.from('convenios').select('id, nome').eq('tenant_id', tenantAtual.id).order('nome'),
      supabase.from('atendimentos').select('id, paciente_nome, tipo_atendimento, status, data_entrada, convenios(nome)').eq('tenant_id', tenantAtual.id).order('created_at', { ascending: false })
    ])
    setPacientes(pac || [])
    setConvenios(conv || [])
    setAtendimentos(atd || [])
  }

  useEffect(() => { carregar() }, [tenantAtual?.id])

  const criar = async (e) => {
    e.preventDefault()
    const paciente = pacientes.find((p) => p.id === form.pacienteId)
    if (!tenantAtual?.id || !paciente) return
    await tasy.atendimento.abrir({
      payload: {
        tenant_id: tenantAtual.id,
        unidade_id: unidadeAtual?.id || null,
        convenio_id: form.convenioId || null,
        codigo_atendimento: `ATD-${Date.now()}`,
        paciente_id: paciente.id,
        paciente_nome: paciente.nome,
        tipo_atendimento: form.tipo,
        status: form.status
      }
    })
    setForm({ pacienteId: '', convenioId: '', tipo: 'internacao', status: 'aberto' })
    carregar()
  }

  const atualizarStatus = async (id, status) => {
    if (status === 'encerrado') await tasy.atendimento.encerrar({ id })
    else await tasy.atendimento.classificar_risco({ id, classificacao_risco: status })
    await supabase.from('atendimentos').update({ status }).eq('id', id)
    carregar()
  }

  return (
    <div className="p-6 bg-slate-50 min-h-screen space-y-5">
      <FluxoTissHeader etapa="atendimento" />
      <div className="bg-white border rounded-2xl p-5 shadow-sm">
        <h1 className="text-xl font-bold flex items-center gap-2"><Stethoscope className="w-5 h-5 text-blue-600" />Atendimento</h1>
        <form onSubmit={criar} className="grid md:grid-cols-5 gap-2 mt-4">
          <select className="border rounded-lg px-3 py-2" value={form.pacienteId} onChange={(e) => setForm({ ...form, pacienteId: e.target.value })}><option value="">Paciente</option>{pacientes.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select>
          <select className="border rounded-lg px-3 py-2" value={form.convenioId} onChange={(e) => setForm({ ...form, convenioId: e.target.value })}><option value="">Convênio</option>{convenios.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
          <select className="border rounded-lg px-3 py-2" value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}><option value="internacao">Internação</option><option value="ambulatorial">Ambulatorial</option></select>
          <select className="border rounded-lg px-3 py-2" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="aberto">Aberto</option><option value="auditoria">Auditoria</option><option value="pronto_faturar">Pronto p/ faturar</option></select>
          <button className="bg-blue-600 text-white rounded-lg px-3 py-2 inline-flex items-center justify-center gap-1"><Plus className="w-4 h-4" />Novo</button>
        </form>
      </div>

      <div className="bg-white border rounded-2xl p-5 shadow-sm overflow-auto">
        <h2 className="font-semibold flex items-center gap-2 mb-3"><ClipboardCheck className="w-4 h-4 text-indigo-600" />Lista de atendimentos</h2>
        <table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="py-2">Paciente</th><th>Convênio</th><th>Tipo</th><th>Status</th><th>Entrada</th></tr></thead>
          <tbody>{atendimentos.map((a) => <tr key={a.id} className="border-b"><td className="py-2">{a.paciente_nome}</td><td>{a.convenios?.nome || '-'}</td><td>{a.tipo_atendimento}</td><td><select className="border rounded px-2 py-1" value={a.status} onChange={(e) => atualizarStatus(a.id, e.target.value)}><option value="aberto">Aberto</option><option value="auditoria">Auditoria</option><option value="pronto_faturar">Pronto p/ faturar</option><option value="encerrado">Encerrado</option></select></td><td>{new Date(a.data_entrada).toLocaleDateString('pt-BR')}</td></tr>)}</tbody></table>
      </div>
    </div>
  )
}
