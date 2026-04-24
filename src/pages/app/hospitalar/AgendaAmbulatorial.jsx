import { useEffect, useState } from 'react'
import HospitalarModuloBase from '../../../components/hospitalar/HospitalarModuloBase'
import { tasy } from '../../../services/hospitalarKernelService'
import { useTenant } from '../../../contexts/TenantContext'
import { supabase } from '../../../lib/supabase/client'

export default function AgendaAmbulatorial() {
  const { tenantAtual } = useTenant()
  const [pacientes, setPacientes] = useState([])
  const [agendas, setAgendas] = useState([])
  const [form, setForm] = useState({ pacienteId: '', dataHora: '' })
  const carregar = async () => {
    if (!tenantAtual?.id) return
    const [{ data: p }, { data: a }] = await Promise.all([
      supabase.from('pacientes').select('id,nome').eq('tenant_id', tenantAtual.id),
      supabase.from('agendas').select('id,paciente_id,data_hora,status').eq('tenant_id', tenantAtual.id).order('data_hora', { ascending: false })
    ])
    setPacientes(p || []); setAgendas(a || [])
  }
  useEffect(() => { carregar() }, [tenantAtual?.id])
  const criar = async () => { if (!tenantAtual?.id || !form.pacienteId || !form.dataHora) return; await tasy.agenda.criar({ payload: { tenant_id: tenantAtual.id, paciente_id: form.pacienteId, data_hora: form.dataHora } }); setForm({ pacienteId: '', dataHora: '' }); carregar() }
  const cancelar = async (id) => { await tasy.agenda.cancelar({ id }); carregar() }
  return <div className="space-y-4"><HospitalarModuloBase etapa="cadastro" titulo="Agenda / Ambulatorial" descricao="Agendamento, remarcação e cancelamento." comandos={['tasy.agenda.criar()','tasy.agenda.cancelar()']} /><div className="bg-white border rounded-2xl p-5 mx-6 mb-6"><div className="grid md:grid-cols-3 gap-2"><select className="border rounded px-3 py-2" value={form.pacienteId} onChange={(e) => setForm({ ...form, pacienteId: e.target.value })}><option value="">Paciente</option>{pacientes.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select><input type="datetime-local" className="border rounded px-3 py-2" value={form.dataHora} onChange={(e) => setForm({ ...form, dataHora: e.target.value })} /><button className="bg-blue-600 text-white rounded px-3 py-2" onClick={criar}>Agendar</button></div><div className="mt-3 space-y-2">{agendas.map((a) => <div key={a.id} className="border rounded p-2 text-sm flex justify-between"><span>{new Date(a.data_hora).toLocaleString('pt-BR')} · {a.status}</span><button className="text-red-600" onClick={() => cancelar(a.id)}>Cancelar</button></div>)}</div></div></div>
}
