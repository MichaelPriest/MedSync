import { useEffect, useMemo, useState } from 'react'
import { FileSpreadsheet } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import FluxoTissHeader from '../../components/hospitalar/FluxoTissHeader'

export default function RelacaoContas() {
  const { tenantAtual } = useTenant()
  const [contas, setContas] = useState([])
  const [convenio, setConvenio] = useState('')

  useEffect(() => {
    const carregar = async () => {
      if (!tenantAtual?.id) return
      const { data } = await supabase.from('contas_hospitalares').select('id,numero_conta,status,valor_bruto,atendimentos(paciente_nome),convenios(id,nome)').eq('tenant_id', tenantAtual.id).order('created_at', { ascending: false })
      setContas(data || [])
    }
    carregar()
  }, [tenantAtual?.id])

  const convenios = [...new Map(contas.map((c) => [c.convenios?.id, c.convenios?.nome]).filter(([id]) => id)).entries()].map(([id, nome]) => ({ id, nome }))
  const filtradas = useMemo(() => convenio ? contas.filter((c) => c.convenios?.id === convenio) : contas, [contas, convenio])
  const total = filtradas.reduce((acc, c) => acc + Number(c.valor_bruto || 0), 0)

  return (
    <div className="p-6 bg-slate-50 min-h-screen space-y-5">
      <FluxoTissHeader etapa="lotes" />
      <div className="bg-white border rounded-2xl p-5 shadow-sm flex items-center gap-2"><FileSpreadsheet className="w-5 h-5 text-blue-600" /><h1 className="font-bold text-xl">Relação de Contas</h1></div>
      <div className="bg-white border rounded-2xl p-5 shadow-sm">
        <select className="border rounded-lg px-3 py-2" value={convenio} onChange={(e) => setConvenio(e.target.value)}><option value="">Todos convênios</option>{convenios.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
        <p className="text-sm text-gray-600 mt-2">Total: <strong>R$ {total.toFixed(2)}</strong></p>
        <table className="w-full text-sm mt-3"><thead><tr className="border-b text-left"><th className="py-2">Conta</th><th>Paciente</th><th>Convênio</th><th>Status</th><th>Valor</th></tr></thead>
          <tbody>{filtradas.map((c) => <tr key={c.id} className="border-b"><td className="py-2">{c.numero_conta}</td><td>{c.atendimentos?.paciente_nome}</td><td>{c.convenios?.nome}</td><td>{c.status}</td><td>R$ {Number(c.valor_bruto).toFixed(2)}</td></tr>)}</tbody></table>
      </div>
    </div>
  )
}
