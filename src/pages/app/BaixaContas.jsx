import { useEffect, useState } from 'react'
import { CheckCheck, Wallet2 } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import FluxoTissHeader from '../../components/hospitalar/FluxoTissHeader'

export default function BaixaContas() {
  const { tenantAtual } = useTenant()
  const [contas, setContas] = useState([])
  const [baixas, setBaixas] = useState([])
  const [form, setForm] = useState({ contaId: '', valorPago: '', valorGlosado: '0' })

  const carregar = async () => {
    if (!tenantAtual?.id) return
    const [{ data: ctas }, { data: bxs }] = await Promise.all([
      supabase.from('contas_hospitalares').select('id,numero_conta,valor_bruto').eq('tenant_id', tenantAtual.id),
      supabase.from('baixas_contas').select('id,conta_id,valor_pago,valor_glosado,data_baixa').eq('tenant_id', tenantAtual.id).order('data_baixa', { ascending: false })
    ])
    setContas(ctas || [])
    setBaixas(bxs || [])
  }

  useEffect(() => { carregar() }, [tenantAtual?.id])

  const registrar = async (e) => {
    e.preventDefault()
    if (!tenantAtual?.id || !form.contaId || !form.valorPago) return
    await supabase.from('baixas_contas').insert({ tenant_id: tenantAtual.id, conta_id: form.contaId, data_baixa: new Date().toISOString().slice(0, 10), valor_pago: Number(form.valorPago), valor_glosado: Number(form.valorGlosado || 0) })
    setForm({ contaId: '', valorPago: '', valorGlosado: '0' })
    carregar()
  }

  return (
    <div className="p-6 bg-slate-50 min-h-screen space-y-5">
      <FluxoTissHeader etapa="baixa" />
      <div className="bg-white border rounded-2xl p-5 shadow-sm">
        <h1 className="text-xl font-bold flex items-center gap-2"><CheckCheck className="w-5 h-5 text-blue-600" />Baixa de Contas</h1>
        <form onSubmit={registrar} className="grid md:grid-cols-4 gap-2 mt-4">
          <select className="border rounded-lg px-3 py-2" value={form.contaId} onChange={(e) => setForm({ ...form, contaId: e.target.value })}><option value="">Conta</option>{contas.map((c) => <option key={c.id} value={c.id}>{c.numero_conta} · R$ {Number(c.valor_bruto).toFixed(2)}</option>)}</select>
          <input type="number" step="0.01" className="border rounded-lg px-3 py-2" placeholder="Valor pago" value={form.valorPago} onChange={(e) => setForm({ ...form, valorPago: e.target.value })} />
          <input type="number" step="0.01" className="border rounded-lg px-3 py-2" placeholder="Valor glosado" value={form.valorGlosado} onChange={(e) => setForm({ ...form, valorGlosado: e.target.value })} />
          <button className="bg-blue-600 text-white rounded-lg px-3 py-2 inline-flex items-center justify-center gap-1"><Wallet2 className="w-4 h-4" />Registrar</button>
        </form>
      </div>
      <div className="bg-white border rounded-2xl p-5 shadow-sm overflow-auto">
        <table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="py-2">Conta</th><th>Pago</th><th>Glosa</th><th>Data</th></tr></thead>
          <tbody>{baixas.map((b) => <tr key={b.id} className="border-b"><td className="py-2">{b.conta_id}</td><td>R$ {Number(b.valor_pago).toFixed(2)}</td><td>R$ {Number(b.valor_glosado).toFixed(2)}</td><td>{new Date(b.data_baixa).toLocaleDateString('pt-BR')}</td></tr>)}</tbody></table>
      </div>
    </div>
  )
}
