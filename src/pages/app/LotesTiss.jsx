import { useEffect, useState } from 'react'
import { Layers, Send } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import FluxoTissHeader from '../../components/hospitalar/FluxoTissHeader'

export default function LotesTiss() {
  const { tenantAtual } = useTenant()
  const [contas, setContas] = useState([])
  const [lotes, setLotes] = useState([])
  const [selecionadas, setSelecionadas] = useState([])

  const carregar = async () => {
    if (!tenantAtual?.id) return
    const [{ data: ctas }, { data: lts }] = await Promise.all([
      supabase.from('contas_hospitalares').select('id,numero_conta,valor_bruto,convenios(nome)').eq('tenant_id', tenantAtual.id).order('created_at', { ascending: false }),
      supabase.from('lotes_tiss').select('id,numero_lote,status,total_contas,valor_total').eq('tenant_id', tenantAtual.id).order('created_at', { ascending: false })
    ])
    setContas(ctas || [])
    setLotes(lts || [])
  }

  useEffect(() => { carregar() }, [tenantAtual?.id])

  const criarLote = async () => {
    if (!tenantAtual?.id || selecionadas.length === 0) return
    const contasLote = contas.filter((c) => selecionadas.includes(c.id))
    const total = contasLote.reduce((acc, c) => acc + Number(c.valor_bruto || 0), 0)

    const { data: lote } = await supabase.from('lotes_tiss').insert({
      tenant_id: tenantAtual.id,
      numero_lote: `LT-${Date.now()}`,
      competencia: new Date().toISOString().slice(0, 10),
      total_contas: selecionadas.length,
      valor_total: total,
      status: 'rascunho'
    }).select('id').single()

    if (lote?.id) {
      await supabase.from('lotes_tiss_contas').insert(selecionadas.map((contaId) => ({ tenant_id: tenantAtual.id, lote_id: lote.id, conta_id: contaId })))
    }

    setSelecionadas([])
    carregar()
  }

  return (
    <div className="p-6 bg-slate-50 min-h-screen space-y-5">
      <FluxoTissHeader etapa="lotes" />
      <div className="grid lg:grid-cols-2 gap-5">
      <section className="bg-white border rounded-2xl p-5 shadow-sm">
        <h1 className="text-lg font-bold flex items-center gap-2"><Layers className="w-5 h-5 text-blue-600" />Geração de Lotes TISS</h1>
        <div className="space-y-2 mt-4 max-h-[420px] overflow-auto">
          {contas.map((c) => <label key={c.id} className="border rounded-lg p-2 flex items-center justify-between text-sm"><span>{c.numero_conta} · {c.convenios?.nome || '-'}</span><input type="checkbox" checked={selecionadas.includes(c.id)} onChange={() => setSelecionadas((p) => p.includes(c.id) ? p.filter((x) => x !== c.id) : [...p, c.id])} /></label>)}
        </div>
        <button onClick={criarLote} className="mt-3 bg-blue-600 text-white rounded-lg px-3 py-2 inline-flex items-center gap-1"><Send className="w-4 h-4" />Criar lote</button>
      </section>

      <section className="bg-white border rounded-2xl p-5 shadow-sm overflow-auto">
        <h2 className="font-semibold mb-3">Lotes criados</h2>
        <table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="py-2">Lote</th><th>Contas</th><th>Total</th><th>Status</th></tr></thead>
          <tbody>{lotes.map((l) => <tr key={l.id} className="border-b"><td className="py-2">{l.numero_lote}</td><td>{l.total_contas}</td><td>R$ {Number(l.valor_total).toFixed(2)}</td><td>{l.status}</td></tr>)}</tbody></table>
      </section>
      </div>
    </div>
  )
}
