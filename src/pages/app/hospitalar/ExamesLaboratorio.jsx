import { useEffect, useState } from 'react'
import HospitalarModuloBase from '../../../components/hospitalar/HospitalarModuloBase'
import { useTenant } from '../../../contexts/TenantContext'
import { tasy } from '../../../services/hospitalarKernelService'
import { supabase } from '../../../lib/supabase/client'

export default function ExamesLaboratorio() {
  const { tenantAtual } = useTenant()
  const [atendimentos, setAtendimentos] = useState([])
  const [exames, setExames] = useState([])
  const [form, setForm] = useState({ atendimentoId: '', codigoTuss: '' })
  const carregar = async () => { if (!tenantAtual?.id) return; const [{ data: atd }, { data: ex }] = await Promise.all([supabase.from('atendimentos').select('id,paciente_nome').eq('tenant_id', tenantAtual.id), supabase.from('exames').select('*').eq('tenant_id', tenantAtual.id).order('id', { ascending: false })]); setAtendimentos(atd || []); setExames(ex || []) }
  useEffect(() => { carregar() }, [tenantAtual?.id])
  const solicitar = async () => { if (!tenantAtual?.id || !form.atendimentoId) return; await tasy.exame.solicitar({ payload: { tenant_id: tenantAtual.id, atendimento_id: form.atendimentoId, codigo_tuss: form.codigoTuss || null } }); setForm({ atendimentoId: '', codigoTuss: '' }); carregar() }
  const avancar = async (e) => { const prox = e.status === 'solicitado' ? 'processando' : e.status === 'processando' ? 'validado' : 'entregue'; await supabase.from('exames').update({ status: prox }).eq('id', e.id); carregar() }
  return <div className="space-y-4"><HospitalarModuloBase etapa="atendimento" titulo="Exames / Laboratório" descricao="Solicitação, processamento, validação e entrega de resultados." comandos={['tasy.exame.solicitar()','tasy.exame.processar()','tasy.exame.validar_resultado()','tasy.exame.entregar()']} /><div className="bg-white border rounded-2xl p-5 mx-6 mb-6"><div className="grid md:grid-cols-3 gap-2"><select className="border rounded px-3 py-2" value={form.atendimentoId} onChange={(ev) => setForm({ ...form, atendimentoId: ev.target.value })}><option value="">Atendimento</option>{atendimentos.map((a) => <option key={a.id} value={a.id}>{a.paciente_nome}</option>)}</select><input className="border rounded px-3 py-2" placeholder="Código TUSS" value={form.codigoTuss} onChange={(ev) => setForm({ ...form, codigoTuss: ev.target.value })} /><button className="bg-blue-600 text-white rounded px-3 py-2" onClick={solicitar}>Solicitar exame</button></div><div className="mt-3 space-y-2">{exames.map((e) => <div key={e.id} className="border rounded p-2 text-sm flex justify-between"><span>{e.codigo_tuss || '-'} · {e.status}</span><button className="text-blue-600" onClick={() => avancar(e)}>Avançar</button></div>)}</div></div></div>
}
