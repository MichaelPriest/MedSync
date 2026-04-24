import { useEffect, useState } from 'react'
import HospitalarModuloBase from '../../../components/hospitalar/HospitalarModuloBase'
import { useTenant } from '../../../contexts/TenantContext'
import { supabase } from '../../../lib/supabase/client'
import { tasy } from '../../../services/hospitalarKernelService'

export default function AssistencialClinico() {
  const { tenantAtual } = useTenant()
  const [atendimentos, setAtendimentos] = useState([])
  const [prescricoes, setPrescricoes] = useState([])
  const [form, setForm] = useState({ atendimentoId: '', descricao: '' })

  const carregar = async () => {
    if (!tenantAtual?.id) return
    const [{ data: atd }, { data: prs }] = await Promise.all([
      supabase.from('atendimentos').select('id,paciente_nome').eq('tenant_id', tenantAtual.id).order('created_at', { ascending: false }),
      supabase.from('prescricoes').select('id,descricao,status,atendimento_id').eq('tenant_id', tenantAtual.id).order('created_at', { ascending: false })
    ])
    setAtendimentos(atd || [])
    setPrescricoes(prs || [])
  }
  useEffect(() => { carregar() }, [tenantAtual?.id])

  const criar = async () => {
    if (!tenantAtual?.id || !form.atendimentoId || !form.descricao) return
    await tasy.prescricao.criar({ payload: { tenant_id: tenantAtual.id, atendimento_id: form.atendimentoId, descricao: form.descricao } })
    setForm({ atendimentoId: '', descricao: '' })
    carregar()
  }

  const validar = async (id) => { await tasy.prescricao.validar({ id, validado_por: 'Farmácia Clínica' }); carregar() }

  return (
    <div className="space-y-4">
      <HospitalarModuloBase etapa="atendimento" titulo="Assistencial Clínico" descricao="Prescrição, validação e segurança do paciente." comandos={['tasy.prescricao.criar()','tasy.prescricao.validar()']} />
      <div className="bg-white border rounded-2xl p-5 mx-6 mb-6 space-y-2">
        <div className="grid md:grid-cols-3 gap-2">
          <select className="border rounded px-3 py-2" value={form.atendimentoId} onChange={(e) => setForm({ ...form, atendimentoId: e.target.value })}><option value="">Atendimento</option>{atendimentos.map((a) => <option key={a.id} value={a.id}>{a.paciente_nome}</option>)}</select>
          <input className="border rounded px-3 py-2" placeholder="Descrição da prescrição" value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} />
          <button className="bg-blue-600 text-white rounded px-3 py-2" onClick={criar}>Criar prescrição</button>
        </div>
        {prescricoes.map((p) => <div key={p.id} className="border rounded p-2 text-sm flex items-center justify-between"><span>{p.descricao} · {p.status}</span><button className="text-blue-600" onClick={() => validar(p.id)}>Validar</button></div>)}
      </div>
    </div>
  )
}
