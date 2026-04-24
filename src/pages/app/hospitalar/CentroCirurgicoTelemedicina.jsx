import { useEffect, useState } from 'react'
import HospitalarModuloBase from '../../../components/hospitalar/HospitalarModuloBase'
import { useTenant } from '../../../contexts/TenantContext'
import { tasy } from '../../../services/hospitalarKernelService'
import { supabase } from '../../../lib/supabase/client'

export default function CentroCirurgicoTelemedicina() {
  const { tenantAtual } = useTenant()
  const [pacientes, setPacientes] = useState([])
  const [cirurgias, setCirurgias] = useState([])
  const [form, setForm] = useState({ pacienteId: '', data: '' })
  const carregar = async () => {
    if (!tenantAtual?.id) return
    const [{ data: pac }, { data: cir }] = await Promise.all([
      supabase.from('pacientes').select('id,nome').eq('tenant_id', tenantAtual.id),
      supabase.from('cirurgias').select('*').eq('tenant_id', tenantAtual.id).order('data_prevista', { ascending: false })
    ])
    setPacientes(pac || []); setCirurgias(cir || [])
  }
  useEffect(() => { carregar() }, [tenantAtual?.id])
  const agendar = async () => { if (!tenantAtual?.id || !form.pacienteId || !form.data) return; await tasy.cirurgia.agendar({ payload: { tenant_id: tenantAtual.id, paciente_id: form.pacienteId, data_prevista: form.data } }); setForm({ pacienteId: '', data: '' }); carregar() }
  return <div className="space-y-4"><HospitalarModuloBase etapa="atendimento" titulo="Centro Cirúrgico / Telemedicina" descricao="Agendamento cirúrgico e teleatendimento." comandos={['tasy.cirurgia.agendar()','tasy.telemedicina.iniciar_consulta()']} /><div className="bg-white border rounded-2xl p-5 mx-6 mb-6"><div className="grid md:grid-cols-3 gap-2"><select className="border rounded px-3 py-2" value={form.pacienteId} onChange={(e) => setForm({ ...form, pacienteId: e.target.value })}><option value="">Paciente</option>{pacientes.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select><input type="datetime-local" className="border rounded px-3 py-2" value={form.data} onChange={(e) => setForm({ ...form, data: e.target.value })} /><button className="bg-blue-600 text-white rounded px-3 py-2" onClick={agendar}>Agendar cirurgia</button></div><div className="mt-3 space-y-2">{cirurgias.map((c) => <div key={c.id} className="border rounded p-2 text-sm">{new Date(c.data_prevista).toLocaleString('pt-BR')} · Sala {c.sala || '-'}</div>)}</div></div></div>
}
