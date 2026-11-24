import { useEffect, useMemo, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { FechamentoMensalIcon as CalendarRange, FechamentoMensalIcon } from '../../components/layout/MedSyncCoreIcons'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import { montarFechamentoMensal } from '../../lib/operacao/fechamentoMensal'
import DataTable from '../../components/ui/DataTable'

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

  const columns = useMemo(() => [
    {
      accessorKey: 'competencia',
      header: 'Competência',
      cell: ({ getValue }) => <span className="font-semibold text-gray-900">{getValue()}</span>,
    },
    { accessorKey: 'conciliacoes', header: 'Conciliações', meta: { align: 'right' } },
    {
      accessorKey: 'valor_apresentado',
      header: 'Apresentado',
      meta: { align: 'right' },
      cell: ({ getValue }) => dinheiro(getValue()),
    },
    {
      accessorKey: 'valor_glosa',
      header: 'Glosa',
      meta: { align: 'right' },
      cell: ({ getValue }) => <span className="text-rose-700">{dinheiro(getValue())}</span>,
    },
    {
      accessorKey: 'valor_pago_documentado',
      header: 'Pago com evidência',
      meta: { align: 'right' },
      cell: ({ getValue }) => <span className="font-medium text-emerald-700">{dinheiro(getValue())}</span>,
    },
    {
      accessorKey: 'saldo_operacional',
      header: 'Saldo operacional',
      meta: { align: 'right' },
      cell: ({ getValue }) => <span className="font-medium text-amber-700">{dinheiro(getValue())}</span>,
    },
    { accessorKey: 'pendentes_pagamento', header: 'Pendentes', meta: { align: 'right' } },
  ], [])

  return <div className="min-h-screen bg-gray-50 p-4 md:p-6">
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2"><CalendarRange className="h-6 w-6 text-indigo-600" /><h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2"><FechamentoMensalIcon className="h-7 w-7 shrink-0 text-blue-700 dark:text-blue-300"/>Fechamento Mensal</h1></div>
          <p className="mt-1 text-sm text-gray-500">Posição operacional por competência. Previsão de pagamento não é tratada como recebimento realizado.</p>
        </div>
        <button data-manual-id="fechamento-atualizar" type="button" onClick={carregar} className="inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Atualizar</button>
      </div>

      <div data-manual-id="fechamento-tabela">
      <DataTable
        data={meses}
        columns={columns}
        loading={loading}
        pageSize={12}
        pageSizeOptions={[12, 24, 48]}
        searchPlaceholder="Buscar competência..."
        emptyMessage="Nenhuma competência encontrada."
        getRowId={(row) => row.competencia}
      />
      </div>

      <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4 text-sm text-amber-800">Este painel é somente leitura. <strong>data_pagamento</strong> permanece previsão; somente <strong>data_pagamento_realizada</strong> ou histórico de pagamentos fornece evidência de recebimento para este fechamento.</div>
    </div>
  </div>
}
