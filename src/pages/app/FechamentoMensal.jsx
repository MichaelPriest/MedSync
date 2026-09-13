import { useEffect, useMemo, useState } from 'react'
import { CalendarRange, RefreshCw } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import { montarFechamentoMensal } from '../../lib/operacao/fechamentoMensal'

const dinheiro = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export default function FechamentoMensal() {
  const { tenantAtual } = useTenant()
  const [loading, setLoading] = useState(false)
  const [conciliacoes, setConciliacoes] = useState([])

  const carregar = async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    const { data, error } = await supabase
      .from('conciliacoes')
      .select('id,competencia,created_at,valor_cobrado,valor_glosa,valor_pago,data_pagamento,data_pagamento_realizada,metadata')
      .eq('tenant_id', tenantAtual.id)
      .limit(5000)
    if (error) console.error('Erro ao carregar fechamento mensal:', error)
    setConciliacoes(data || [])
    setLoading(false)
  }

  useEffect(() => { carregar() }, [tenantAtual?.id])
  const meses = useMemo(() => montarFechamentoMensal(conciliacoes), [conciliacoes])

  return <div className="min-h-screen bg-gray-50 p-4 md:p-6">
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2"><CalendarRange className="h-6 w-6 text-indigo-600" /><h1 className="text-2xl font-bold text-gray-900">Fechamento Mensal</h1></div>
          <p className="mt-1 text-sm text-gray-500">Posição operacional por competência. Previsão de pagamento não é tratada como recebimento realizado.</p>
        </div>
        <button type="button" onClick={carregar} className="inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Atualizar</button>
      </div>

      <div className="overflow-hidden rounded-2xl border bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-100 text-sm">
            <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500"><tr><th className="px-4 py-3">Competência</th><th className="px-4 py-3 text-right">Conciliações</th><th className="px-4 py-3 text-right">Apresentado</th><th className="px-4 py-3 text-right">Glosa</th><th className="px-4 py-3 text-right">Pago com evidência</th><th className="px-4 py-3 text-right">Saldo operacional</th><th className="px-4 py-3 text-right">Pendentes</th></tr></thead>
            <tbody className="divide-y divide-gray-100">
              {meses.map((mes) => <tr key={mes.competencia} className="hover:bg-gray-50"><td className="px-4 py-3 font-semibold text-gray-900">{mes.competencia}</td><td className="px-4 py-3 text-right">{mes.conciliacoes}</td><td className="px-4 py-3 text-right">{dinheiro(mes.valor_apresentado)}</td><td className="px-4 py-3 text-right text-rose-700">{dinheiro(mes.valor_glosa)}</td><td className="px-4 py-3 text-right font-medium text-emerald-700">{dinheiro(mes.valor_pago_documentado)}</td><td className="px-4 py-3 text-right font-medium text-amber-700">{dinheiro(mes.saldo_operacional)}</td><td className="px-4 py-3 text-right">{mes.pendentes_pagamento}</td></tr>)}
            </tbody>
          </table>
        </div>
        {!loading && !meses.length && <div className="p-10 text-center text-sm text-gray-500">Nenhuma competência encontrada.</div>}
      </div>

      <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4 text-sm text-amber-800">Este painel é somente leitura. <strong>data_pagamento</strong> permanece previsão; somente <strong>data_pagamento_realizada</strong> ou histórico de pagamentos fornece evidência de recebimento para este fechamento.</div>
    </div>
  </div>
}
