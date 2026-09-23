import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, BarChart3, RefreshCw, ShieldCheck, WalletCards } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import { montarDashboardExecutivo } from '../../lib/operacao/dashboardExecutivo'
import DataTable from '../../components/ui/DataTable'

const dinheiro = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const percentual = (value) => `${Number(value || 0).toFixed(1).replace('.', ',')}%`

export default function DashboardExecutivo() {
  const { tenantAtual } = useTenant()
  const [loading, setLoading] = useState(false)
  const [conciliacoes, setConciliacoes] = useState([])

  const carregar = async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    const { data, error } = await supabase
      .from('conciliacoes')
      .select('id,valor_cobrado,valor_glosa,valor_pago,data_pagamento,data_pagamento_realizada,metadata,convenios(nome),recursos(id,status,valor_deferido)')
      .eq('tenant_id', tenantAtual.id)
      .limit(5000)
    if (error) console.error('Erro ao carregar dashboard executivo:', error)
    setConciliacoes(data || [])
    setLoading(false)
  }

  useEffect(() => { carregar() }, [tenantAtual?.id])
  const { resumo, convenios } = useMemo(() => montarDashboardExecutivo(conciliacoes), [conciliacoes])

  const convenioColumns = useMemo(() => [
    {
      accessorKey: 'convenio',
      header: 'Convênio',
      cell: ({ getValue }) => <span className="font-medium text-gray-900">{getValue()}</span>,
    },
    { accessorKey: 'conciliacoes', header: 'Conciliações', meta: { align: 'right' } },
    {
      accessorKey: 'apresentado',
      header: 'Apresentado',
      meta: { align: 'right' },
      cell: ({ getValue }) => dinheiro(getValue()),
    },
    {
      accessorKey: 'glosa',
      header: 'Glosa',
      meta: { align: 'right' },
      cell: ({ getValue }) => <span className="text-rose-700">{dinheiro(getValue())}</span>,
    },
    {
      accessorKey: 'pago_evidenciado',
      header: 'Pago evidenciado',
      meta: { align: 'right' },
      cell: ({ getValue }) => <span className="font-medium text-emerald-700">{dinheiro(getValue())}</span>,
    },
  ], [])

  return <div className="min-h-screen bg-gray-50 p-4 md:p-6">
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2"><BarChart3 className="h-6 w-6 text-indigo-600" /><h1 className="text-2xl font-bold text-gray-900">Dashboard Executivo</h1></div>
          <p className="mt-1 text-sm text-gray-500">Visão consolidada do ciclo financeiro com pagamento reconhecido somente quando existe evidência real.</p>
        </div>
        <button data-manual-id="executivo-atualizar" type="button" onClick={carregar} className="inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Atualizar</button>
      </div>

      <div data-manual-id="executivo-indicadores" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border bg-white p-4 shadow-sm"><p className="text-xs font-medium uppercase tracking-wide text-gray-500">Valor apresentado</p><p className="mt-1 text-2xl font-bold text-gray-900">{dinheiro(resumo.valor_apresentado)}</p><p className="mt-1 text-xs text-gray-400">{resumo.conciliacoes} conciliações</p></div>
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4"><p className="text-xs font-medium uppercase tracking-wide text-emerald-600">Recebido com evidência</p><p className="mt-1 text-2xl font-bold text-emerald-700">{dinheiro(resumo.valor_pago_evidenciado)}</p><p className="mt-1 text-xs text-emerald-600">{percentual(resumo.taxa_recebimento_evidenciado)} do apresentado</p></div>
        <div className="rounded-2xl border border-rose-100 bg-rose-50 p-4"><p className="text-xs font-medium uppercase tracking-wide text-rose-600">Glosa</p><p className="mt-1 text-2xl font-bold text-rose-700">{dinheiro(resumo.valor_glosa)}</p><p className="mt-1 text-xs text-rose-600">{percentual(resumo.taxa_glosa)} do apresentado</p></div>
        <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4"><p className="text-xs font-medium uppercase tracking-wide text-amber-600">Saldo operacional</p><p className="mt-1 text-2xl font-bold text-amber-700">{dinheiro(resumo.saldo_operacional)}</p><p className="mt-1 text-xs text-amber-600">diagnóstico, não baixa financeira</p></div>
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        <div className="rounded-2xl border bg-white p-4"><div className="flex items-center gap-2 text-sm font-medium text-gray-700"><WalletCards className="h-4 w-4 text-emerald-600" />Pagamentos evidenciados</div><p className="mt-2 text-2xl font-bold">{resumo.com_pagamento_evidenciado}</p></div>
        <div className="rounded-2xl border bg-white p-4"><div className="flex items-center gap-2 text-sm font-medium text-gray-700"><AlertTriangle className="h-4 w-4 text-amber-600" />Aguardando pagamento</div><p className="mt-2 text-2xl font-bold">{resumo.aguardando_pagamento}</p></div>
        <div className="rounded-2xl border bg-white p-4"><div className="flex items-center gap-2 text-sm font-medium text-gray-700"><AlertTriangle className="h-4 w-4 text-rose-600" />Previsão vencida</div><p className="mt-2 text-2xl font-bold">{resumo.previsao_vencida}</p></div>
        <div className="rounded-2xl border bg-white p-4"><div className="flex items-center gap-2 text-sm font-medium text-gray-700"><ShieldCheck className="h-4 w-4 text-indigo-600" />Recursos abertos</div><p className="mt-2 text-2xl font-bold">{resumo.recursos_abertos}</p><p className="mt-1 text-xs text-gray-400">Recuperado: {dinheiro(resumo.valor_recuperado_recursos)}</p></div>
      </div>

      <section data-manual-id="executivo-convenios" className="space-y-2">
        <div><h2 className="font-semibold text-gray-900">Performance por convênio</h2><p className="text-xs text-gray-500">Pesquise, ordene e navegue pelos convênios sem alterar os indicadores financeiros.</p></div>
        <DataTable
          data={convenios}
          columns={convenioColumns}
          loading={loading}
          pageSize={10}
          searchPlaceholder="Buscar convênio..."
          emptyMessage="Nenhum dado disponível."
          getRowId={(row) => row.convenio}
        />
      </section>

      <div className="rounded-2xl border border-indigo-100 bg-indigo-50 p-4 text-sm text-indigo-800">Este painel é <strong>somente leitura</strong>. <strong>data_pagamento</strong> é usada apenas para identificar previsão vencida; nunca confirma recebimento. O valor pago só entra nos indicadores quando existe <strong>data_pagamento_realizada</strong> ou histórico de pagamentos.</div>
    </div>
  </div>
}
