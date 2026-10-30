import { useEffect, useMemo, useState } from 'react'
import { CalendarRange, RefreshCw } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import { montarFechamentoMensal } from '../../lib/operacao/fechamentoMensal'
import { buscarTodasPaginas } from '../../lib/operacao/centralConsultaCompleta'
import DataTable from '../../components/ui/DataTable'

const dinheiro = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export default function FechamentoMensal() {
  const { tenantAtual } = useTenant()
  const [loading, setLoading] = useState(false)
  const [conciliacoes, setConciliacoes] = useState([])
  const [erro, setErro] = useState('')

  const carregar = async () => {
    if (!tenantAtual?.id) {
      setConciliacoes([])
      setErro('Selecione uma organização para visualizar o fechamento mensal.')
      setLoading(false)
      return
    }
    setLoading(true)
    setErro('')
    try {
      const { data, error } = await buscarTodasPaginas(
        () => supabase
          .from('conciliacoes')
          .select('id,data_competencia,created_at,valor_cobrado,valor_glosa,valor_pago,data_pagamento,data_pagamento_realizada,historico_pagamentos,metadata')
          .eq('tenant_id', tenantAtual.id)
          .order('data_competencia', { ascending: false })
          .order('id', { ascending: false }),
      )
      if (error) throw error
      setConciliacoes(data || [])
    } catch (error) {
      console.error('Erro ao carregar fechamento mensal:', error)
      setConciliacoes([])
      setErro(`Não foi possível consultar as conciliações: ${error?.message || 'erro desconhecido'}. Os indicadores não foram calculados com dados incompletos.`)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { carregar() }, [tenantAtual?.id])
  const meses = useMemo(() => montarFechamentoMensal(conciliacoes), [conciliacoes])
  const totais = useMemo(() => meses.reduce((acc, mes) => {
    acc.conciliacoes += mes.conciliacoes
    acc.valor_apresentado += mes.valor_apresentado
    acc.valor_glosa += mes.valor_glosa
    acc.valor_pago_documentado += mes.valor_pago_documentado
    return acc
  }, { conciliacoes: 0, valor_apresentado: 0, valor_glosa: 0, valor_pago_documentado: 0 }), [meses])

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
          <div className="flex items-center gap-2"><CalendarRange className="h-6 w-6 text-indigo-600" /><h1 className="text-2xl font-bold text-gray-900">Fechamento Mensal</h1></div>
          <p className="mt-1 text-sm text-gray-500">Posição operacional por competência. Previsão de pagamento não é tratada como recebimento realizado.</p>
        </div>
        <button data-manual-id="fechamento-atualizar" type="button" onClick={carregar} className="inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Atualizar</button>
      </div>

      {erro && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
        {erro} <button type="button" onClick={carregar} className="ml-2 font-semibold underline">Tentar novamente</button>
      </div>}
      {!erro && <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Conciliações', totais.conciliacoes.toLocaleString('pt-BR')],
          ['Total apresentado', dinheiro(totais.valor_apresentado)],
          ['Glosa atual', dinheiro(totais.valor_glosa)],
          ['Recebido evidenciado', dinheiro(totais.valor_pago_documentado)],
        ].map(([label, value]) => <div key={label} className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
          <p className="mt-1 text-xl font-bold text-slate-900">{value}</p>
        </div>)}
      </div>}

      {!erro && <div data-manual-id="fechamento-tabela">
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
      </div>}

      <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4 text-sm text-amber-800">Este painel é somente leitura. <strong>data_pagamento</strong> permanece previsão; somente <strong>data_pagamento_realizada</strong>, histórico de pagamentos ou demonstrativo registrado fornece evidência de recebimento. O saldo operacional é estimativo e não constitui baixa financeira.</div>
    </div>
  </div>
}
