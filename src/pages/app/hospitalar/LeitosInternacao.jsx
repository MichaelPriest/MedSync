import { useEffect, useState } from 'react'
import HospitalarModuloBase from '../../../components/hospitalar/HospitalarModuloBase'
import { useTenant } from '../../../contexts/TenantContext'
import { tasy } from '../../../services/hospitalarKernelService'
import { supabase } from '../../../lib/supabase/client'

export default function LeitosInternacao() {
  const { tenantAtual } = useTenant()
  const [leitos, setLeitos] = useState([])
  const [novo, setNovo] = useState({ codigo: '', setor: '' })
  const carregar = async () => { if (!tenantAtual?.id) return; const { data } = await supabase.from('leitos').select('*').eq('tenant_id', tenantAtual.id).order('codigo'); setLeitos(data || []) }
  useEffect(() => { carregar() }, [tenantAtual?.id])
  const criar = async () => { if (!tenantAtual?.id || !novo.codigo) return; await supabase.from('leitos').insert({ tenant_id: tenantAtual.id, codigo: novo.codigo, setor: novo.setor }); setNovo({ codigo: '', setor: '' }); carregar() }
  const toggle = async (l) => { if (l.status === 'livre') await tasy.leito.ocupar({ id: l.id }); else await tasy.leito.liberar({ id: l.id }); carregar() }
  return <div className="space-y-4"><HospitalarModuloBase etapa="atendimento" titulo="Leitos / Internação" descricao="Controle em tempo real da ocupação e giro." comandos={['tasy.leito.consultar_disponibilidade()','tasy.leito.ocupar()','tasy.leito.liberar()']} /><div className="bg-white border rounded-2xl p-5 mx-6 mb-6"><div className="grid grid-cols-3 gap-2"><input className="border rounded px-3 py-2" placeholder="Código" value={novo.codigo} onChange={(e) => setNovo({ ...novo, codigo: e.target.value })} /><input className="border rounded px-3 py-2" placeholder="Setor" value={novo.setor} onChange={(e) => setNovo({ ...novo, setor: e.target.value })} /><button className="bg-blue-600 text-white rounded px-3 py-2" onClick={criar}>Novo leito</button></div><div className="mt-3 space-y-2">{leitos.map((l) => <div key={l.id} className="border rounded p-2 flex justify-between text-sm"><span>{l.codigo} · {l.setor} · {l.status}</span><button className="text-blue-600" onClick={() => toggle(l)}>{l.status === 'livre' ? 'Ocupar' : 'Liberar'}</button></div>)}</div></div></div>
}
