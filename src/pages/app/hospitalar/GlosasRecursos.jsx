import { useEffect, useState } from 'react'
import HospitalarModuloBase from '../../../components/hospitalar/HospitalarModuloBase'
import { useTenant } from '../../../contexts/TenantContext'
import { tasy } from '../../../services/hospitalarKernelService'
import { supabase } from '../../../lib/supabase/client'

export default function GlosasRecursos() {
  const { tenantAtual } = useTenant()
  const [glosas, setGlosas] = useState([])
  const [descricao, setDescricao] = useState('')
  const carregar = async () => { if (!tenantAtual?.id) return; const { data } = await supabase.from('glosas').select('*').eq('tenant_id', tenantAtual.id).order('created_at', { ascending: false }); setGlosas(data || []) }
  useEffect(() => { carregar() }, [tenantAtual?.id])
  const registrar = async () => { if (!tenantAtual?.id || !descricao) return; await tasy.glosa.registrar({ payload: { tenant_id: tenantAtual.id, descricao, status: 'aberta' } }); setDescricao(''); carregar() }
  return <div className="space-y-4"><HospitalarModuloBase etapa="baixa" titulo="Glosas e Recursos" descricao="Registro e tratamento de glosas." comandos={['tasy.glosa.registrar()','tasy.glosa.recurso()']} /><div className="bg-white border rounded-2xl p-5 mx-6 mb-6"><div className="flex gap-2"><input className="border rounded px-3 py-2 flex-1" placeholder="Descrição da glosa" value={descricao} onChange={(e) => setDescricao(e.target.value)} /><button className="bg-blue-600 text-white rounded px-3 py-2" onClick={registrar}>Registrar</button></div><div className="mt-3 space-y-2">{glosas.map((g) => <div key={g.id} className="border rounded p-2 text-sm">{g.descricao} · {g.status}</div>)}</div></div></div>
}
