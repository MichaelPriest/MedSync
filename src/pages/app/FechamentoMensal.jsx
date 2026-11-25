import { useEffect, useMemo, useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { FechamentoMensalIcon as CalendarRange, FechamentoMensalIcon } from '../../components/layout/MedSyncCoreIcons'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import { montarFechamentoMensal } from '../../lib/operacao/fechamentoMensal'
import DataTable from '../../components/ui/DataTable'

const dinheiro = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export default function FechamentoMensal() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState('')
  const requestRef = useRef(0)
  const [conciliacoes, setConciliacoes] = useState([])

  const carregar = async () => {
    const request = ++requestRef.current
    setConciliacoes([])
    setErro('')
    if (!tenantAtual?.id) { setLoading(false); return }
    setLoading(true)
    const paginar = async criarConsulta => {
      const rows = []
      const pageSize = 500
      for (let offset = 0; ; offset += pageSize) {
        if (request !== requestRef.current) return []
        let query = criarConsulta()
        if (unidadeAtual?.id) query = query.eq('unidade_id', unidadeAtual.id)
        const { data, error } = await query.order('id').range(offset, offset + pageSize - 1)
        if (error) throw error
        rows.push(...(data || []))
        if ((data || []).length < pageSize) return rows
      }
    }
    try {
      const rows = await paginar(() => supabase.from('conciliacoes').select('id,data_competencia,created_at,valor_cobrado,valor_glosa,valor_pago,data_pagamento,data_pagamento_realizada,historico_pagamentos,metadata').eq('tenant_id', tenantAtual.id))
      if (request === requestRef.current) setConciliacoes(rows)
    } catch (error) {
      if (request === requestRef.current) { setConciliacoes([]); setErro(error.message || 'Falha ao carregar os dados.'); }
    } finally {
      if (request === requestRef.current) setLoading(false)
    }
  }

  useEffect(() => { void carregar(); return () => { requestRef.current += 1 } }, [tenantAtual?.id, unidadeAtual?.id])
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
        <button data-manual-id="fechamento-atualizar" type="button" disabled={loading} onClick={carregar} className="inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Atualizar</button>
      </div>

      {erro && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">Não foi possível carregar os dados: {erro}. Os indicadores não estão disponíveis. <button type="button" onClick={carregar} className="font-semibold underline">Tentar novamente</button></div>}
      <div data-manual-id="fechamento-tabela">
      <DataTable
        data={meses}
        columns={columns}
        loading={loading}
        pageSize={12}
        pageSizeOptions={[12, 24, 48]}
        searchPlaceholder="Buscar competência..."
        emptyMessage={erro ? 'Dados indisponíveis por erro de consulta.' : 'Nenhuma competência encontrada.'}
        getRowId={(row) => row.competencia}
      />
      </div>

      <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4 text-sm text-amber-800">Este painel é somente leitura. <strong>data_pagamento</strong> permanece previsão; somente <strong>data_pagamento_realizada</strong> ou histórico de pagamentos fornece evidência de recebimento para este fechamento.</div>
    </div>
  </div>
}
