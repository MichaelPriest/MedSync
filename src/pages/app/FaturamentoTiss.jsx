import { useEffect, useState } from 'react'
import { Receipt, PlusCircle } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import FluxoTissHeader from '../../components/hospitalar/FluxoTissHeader'
import { tasy } from '../../services/hospitalarKernelService'

export default function FaturamentoTiss() {
  const { tenantAtual } = useTenant()
  const [atendimentos, setAtendimentos] = useState([])
  const [contas, setContas] = useState([])
  const [form, setForm] = useState({ atendimentoId: '', valor: '' })

  const carregar = async () => {
    if (!tenantAtual?.id) return
    const [{ data: atd }, { data: ctas }] = await Promise.all([
      supabase.from('atendimentos').select('id,paciente_nome,convenio_id,status').eq('tenant_id', tenantAtual.id).eq('status', 'pronto_faturar'),
      supabase.from('contas_hospitalares').select('id,numero_conta,valor_bruto,status,competencia,atendimentos(paciente_nome),convenios(nome)').eq('tenant_id', tenantAtual.id).order('created_at', { ascending: false })
    ])
    setAtendimentos(atd || [])
    setContas(ctas || [])
  }

  useEffect(() => { carregar() }, [tenantAtual?.id])

  const gerarConta = async (e) => {
    e.preventDefault()
    if (!tenantAtual?.id || !form.atendimentoId || !form.valor) return
    const atd = atendimentos.find((a) => a.id === form.atendimentoId)
    await tasy.faturamento.gerar_conta({
      payload: {
        tenant_id: tenantAtual.id,
        atendimento_id: form.atendimentoId,
        convenio_id: atd?.convenio_id || null,
        competencia: new Date().toISOString().slice(0, 10),
        numero_conta: `CT-${Date.now()}`,
        valor_bruto: Number(form.valor),
        status: 'em_faturamento'
      }
    })
    setForm({ atendimentoId: '', valor: '' })
    carregar()
  }

  return (
    <div className="p-6 bg-slate-50 min-h-screen space-y-5">
      <FluxoTissHeader etapa="faturamento" />
      <div className="bg-white border rounded-2xl p-5 shadow-sm">
        <h1 className="text-xl font-bold flex items-center gap-2"><Receipt className="w-5 h-5 text-blue-600" />Faturamento TISS</h1>
        <form onSubmit={gerarConta} className="grid md:grid-cols-3 gap-2 mt-4">
          <select className="border rounded-lg px-3 py-2" value={form.atendimentoId} onChange={(e) => setForm({ ...form, atendimentoId: e.target.value })}><option value="">Atendimento pronto para faturar</option>{atendimentos.map((a) => <option key={a.id} value={a.id}>{a.paciente_nome}</option>)}</select>
          <input type="number" step="0.01" className="border rounded-lg px-3 py-2" placeholder="Valor bruto" value={form.valor} onChange={(e) => setForm({ ...form, valor: e.target.value })} />
          <button className="bg-blue-600 text-white rounded-lg px-3 py-2 inline-flex items-center justify-center gap-1"><PlusCircle className="w-4 h-4" />Gerar conta</button>
        </form>
      </div>

      <div className="bg-white border rounded-2xl p-5 shadow-sm overflow-auto">
        <table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="py-2">Conta</th><th>Paciente</th><th>Convênio</th><th>Competência</th><th>Valor</th><th>Status</th></tr></thead>
          <tbody>{contas.map((c) => <tr key={c.id} className="border-b"><td className="py-2">{c.numero_conta}</td><td>{c.atendimentos?.paciente_nome}</td><td>{c.convenios?.nome || '-'}</td><td>{new Date(c.competencia).toLocaleDateString('pt-BR')}</td><td>R$ {Number(c.valor_bruto).toFixed(2)}</td><td>{c.status}</td></tr>)}</tbody></table>
      </div>
    </div>
  )
}
