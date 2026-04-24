import { useEffect, useState } from 'react'
import { tasy } from '../../../services/hospitalarKernelService'
import HospitalarModuloBase from '../../../components/hospitalar/HospitalarModuloBase'
import { useTenant } from '../../../contexts/TenantContext'
import { supabase } from '../../../lib/supabase/client'

export default function ProntuarioEletronico() {
  const { tenantAtual } = useTenant()
  const [atendimentos, setAtendimentos] = useState([])
  const [atendimentoId, setAtendimentoId] = useState('')
  const [evolucao, setEvolucao] = useState('')
  const [historico, setHistorico] = useState(null)

  const carregar = async () => {
    if (!tenantAtual?.id) return
    const { data } = await supabase.from('atendimentos').select('id,paciente_nome').eq('tenant_id', tenantAtual.id).order('created_at', { ascending: false }).limit(50)
    setAtendimentos(data || [])
  }
  useEffect(() => { carregar() }, [tenantAtual?.id])

  const abrir = async () => {
    if (!atendimentoId) return
    const { data: prontuario } = await tasy.prontuario.visualizar({ atendimentoId })
    setHistorico(prontuario)
  }

  const registrar = async () => {
    if (!tenantAtual?.id || !atendimentoId || !evolucao) return
    let prontuarioId = historico?.id
    if (!prontuarioId) {
      const { data } = await supabase.from('prontuarios').insert({ tenant_id: tenantAtual.id, atendimento_id: atendimentoId }).select('id').single()
      prontuarioId = data?.id
    }
    await tasy.prontuario.registrar_evolucao({ payload: { tenant_id: tenantAtual.id, prontuario_id: prontuarioId, evolucao, profissional: 'Equipe Clínica' } })
    setEvolucao('')
    abrir()
  }

  return (
    <div className="space-y-4">
      <HospitalarModuloBase etapa="atendimento" titulo="Prontuário Eletrônico (PEP)" descricao="Histórico clínico, alergias, evoluções e anexos" comandos={['tasy.prontuario.visualizar()','tasy.prontuario.registrar_evolucao()']} />
      <div className="bg-white border rounded-2xl p-5 mx-6 mb-6">
        <div className="grid md:grid-cols-4 gap-2">
          <select className="border rounded px-3 py-2" value={atendimentoId} onChange={(e) => setAtendimentoId(e.target.value)}><option value="">Atendimento</option>{atendimentos.map((a) => <option key={a.id} value={a.id}>{a.paciente_nome}</option>)}</select>
          <button className="bg-blue-600 text-white rounded px-3 py-2" onClick={abrir}>Visualizar</button>
          <input className="border rounded px-3 py-2 md:col-span-2" placeholder="Registrar evolução" value={evolucao} onChange={(e) => setEvolucao(e.target.value)} />
        </div>
        <button className="mt-2 border rounded px-3 py-2" onClick={registrar}>Registrar evolução</button>
      </div>
    </div>
  )
}
