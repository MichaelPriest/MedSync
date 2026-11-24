import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CalendarClock, Filter, RefreshCw, Search, ShieldAlert } from 'lucide-react'
import { NotaFiscalIcon as Receipt, FinanceiroClinicoIcon as WalletCards, PendenciasIcon } from '../../components/layout/MedSyncCoreIcons'
import { GlosaGuiaIcon as FileWarning } from '../../components/layout/MedSyncTissIcons'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import DataTable from '../../components/ui/DataTable'
import { temEvidenciaPagamento, valorPagoEvidenciado } from '../../utils/conciliacaoPageModel.js'

const dinheiro = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const dias = (date) => date ? Math.floor((Date.now() - new Date(`${String(date).slice(0, 10)}T12:00:00`).getTime()) / 86400000) : 0
const notaFiscal = (row) => row?.metadata?.nota_fiscal
const temNota = (row) => Boolean(typeof notaFiscal(row) === 'string' ? notaFiscal(row) : notaFiscal(row)?.numero)
const temProtocolo = (row) => Boolean(row?.protocolo || row?.metadata?.protocolo || row?.metadata?.protocolos?.length)
const temPagamentoReal = (row) => temEvidenciaPagamento(row)
const recursoAberto = (row) => Array.isArray(row?.recursos) && row.recursos.some((item) => !['finalizado', 'deferido', 'indeferido', 'cancelado', 'encerrado'].includes(String(item?.status || '').toLowerCase()))

export const classificarPendencias = (row) => {
  const items = []
  const cobrado = Number(row?.valor_cobrado || 0)
  const pago = valorPagoEvidenciado(row)
  const glosa = Number(row?.valor_glosa || 0)
  const previsao = row?.data_pagamento
  const regras = row?.metadata?.regras_convenio_snapshot || row?.convenios || {}
  const toleranciaAtrasoDias = Math.max(0, Number(regras?.tolerancia_atraso_dias || 0))
  const limiteGlosaPercentual = Number(regras?.limite_glosa_percentual || 0)
  const percentualGlosa = cobrado > 0 ? (glosa / cobrado) * 100 : 0
  const status = String(row?.status || '').toLowerCase()
  const encerrado = ['finalizada', 'finalizado', 'fechada', 'fechado', 'conciliada', 'conciliada_com_glosa'].includes(status)

  if (!temProtocolo(row)) items.push({ codigo: 'SEM_PROTOCOLO', severidade: 'alta', titulo: 'Protocolo ausente', descricao: 'A conciliação ainda não possui protocolo confirmado.', icone: ShieldAlert })
  if (previsao && !temPagamentoReal(row) && dias(previsao) > toleranciaAtrasoDias) items.push({
    codigo: 'PAGAMENTO_ATRASADO',
    severidade: 'alta',
    titulo: 'Pagamento previsto vencido',
    descricao: `Previsão vencida há ${dias(previsao)} dia(s). Tolerância contratual: ${toleranciaAtrasoDias} dia(s).`,
    icone: CalendarClock,
  })
  if (limiteGlosaPercentual > 0 && percentualGlosa > limiteGlosaPercentual) items.push({
    codigo: 'LIMITE_GLOSA_EXCEDIDO',
    severidade: 'alta',
    titulo: 'Limite de glosa excedido',
    descricao: `Glosa de ${percentualGlosa.toFixed(2).replace('.', ',')}% supera o limite contratual de ${limiteGlosaPercentual.toFixed(2).replace('.', ',')}%.`,
    icone: AlertTriangle,
  })
  if (glosa > 0 && !recursoAberto(row) && !encerrado) items.push({ codigo: 'GLOSA_SEM_RECURSO', severidade: 'media', titulo: 'Glosa sem recurso aberto', descricao: `Há ${dinheiro(glosa)} de glosa e nenhum recurso em andamento.`, icone: FileWarning })
  if (recursoAberto(row)) items.push({ codigo: 'RECURSO_ABERTO', severidade: 'media', titulo: 'Recurso aguardando desfecho', descricao: 'Existe recurso em andamento nesta conciliação.', icone: RefreshCw })
  if (!temNota(row) && (temPagamentoReal(row) || encerrado)) items.push({ codigo: 'NF_AUSENTE', severidade: 'media', titulo: 'Nota fiscal ausente', descricao: 'Há evidência de recebimento/fechamento sem nota fiscal vinculada.', icone: Receipt })
  const saldo = Math.max(0, cobrado - pago - glosa)
  if (!encerrado && temPagamentoReal(row) && saldo > 0.01) items.push({ codigo: 'SALDO_ABERTO', severidade: 'alta', titulo: 'Saldo financeiro em aberto', descricao: `Saldo estimado de ${dinheiro(saldo)} após pagamento evidenciado e glosa informada.`, icone: WalletCards })
  return items
}

const severidadeStyle = {
  alta: 'border-rose-200 bg-rose-50 text-rose-700',
  media: 'border-amber-200 bg-amber-50 text-amber-700',
  baixa: 'border-sky-200 bg-sky-50 text-sky-700',
}

export default function CentralPendencias() {
  const { tenantAtual } = useTenant()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState('')
  const [severidade, setSeveridade] = useState('todas')

  const carregar = async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    const { data, error } = await supabase.from('conciliacoes').select('*, unidades(id,nome), convenios(id,nome,tolerancia_atraso_dias,limite_glosa_percentual,limite_diferenca_pagamento_percentual,prazo_pagamento_dias,prazo_recurso_glosa_dias), recursos(id,status,valor_solicitado,valor_deferido)').eq('tenant_id', tenantAtual.id).order('updated_at', { ascending: false }).limit(500)
    if (error) console.error('Erro ao carregar pendências:', error)
    setRows(data || [])
    setLoading(false)
  }

  useEffect(() => { void carregar() }, [tenantAtual?.id])

  const pendencias = useMemo(() => rows.flatMap((row) => classificarPendencias(row).map((p) => ({ ...p, id: `${row.id}-${p.codigo}`, row }))), [rows])
  const filtradas = useMemo(() => pendencias.filter((item) => {
    if (severidade !== 'todas' && item.severidade !== severidade) return false
    const termo = busca.trim().toLowerCase()
    if (!termo) return true
    return [item.titulo, item.codigo, item.row?.numero_lote, item.row?.protocolo, item.row?.convenios?.nome, item.row?.unidades?.nome].filter(Boolean).some((v) => String(v).toLowerCase().includes(termo))
  }), [pendencias, busca, severidade])

  const altas = pendencias.filter((p) => p.severidade === 'alta').length
  const medias = pendencias.filter((p) => p.severidade === 'media').length

  const columns = useMemo(() => [
    {
      accessorKey: 'severidade',
      header: 'Prioridade',
      cell: ({ row }) => {
        const item = row.original
        const Icon = item.icone || AlertTriangle
        return <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${severidadeStyle[item.severidade]}`}><Icon className="h-3.5 w-3.5" />{item.severidade === 'alta' ? 'Alta' : item.severidade === 'media' ? 'Média' : 'Baixa'}</span>
      },
    },
    {
      accessorKey: 'titulo',
      header: 'Pendência',
      cell: ({ row }) => <div><p className="font-semibold text-gray-900">{row.original.titulo}</p><p className="mt-1 text-xs text-gray-500">{row.original.codigo}</p></div>,
    },
    {
      id: 'conciliacao',
      accessorFn: (item) => item.row?.numero_lote || '',
      header: 'Conciliação',
      cell: ({ row }) => <div><p className="font-medium text-gray-800">Lote {row.original.row?.numero_lote || '—'}</p><p className="mt-1 text-xs text-gray-500">Prot. {row.original.row?.protocolo || '—'}</p></div>,
    },
    {
      id: 'origem',
      accessorFn: (item) => `${item.row?.convenios?.nome || ''} ${item.row?.unidades?.nome || ''}`,
      header: 'Convênio / unidade',
      cell: ({ row }) => <div><p className="text-gray-800">{row.original.row?.convenios?.nome || '—'}</p><p className="mt-1 text-xs text-gray-500">{row.original.row?.unidades?.nome || '—'}</p></div>,
    },
    {
      accessorKey: 'descricao',
      header: 'Descrição',
      enableSorting: false,
      cell: ({ getValue }) => <span className="text-sm text-gray-600">{getValue()}</span>,
    },
    {
      id: 'acao',
      header: 'Ação',
      enableSorting: false,
      meta: { align: 'right' },
      cell: ({ row }) => <Link to={`/conciliacao/detalhes/${row.original.row.id}`} className="inline-flex rounded-lg bg-sky-600 px-3 py-2 text-xs font-medium text-white hover:bg-sky-700">Abrir conciliação</Link>,
    },
  ], [])

  return <div className="min-h-screen bg-gray-50 p-4 md:p-6">
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2"><PendenciasIcon className="h-7 w-7 shrink-0 text-blue-700 dark:text-blue-300"/>Central de Pendências</h1><p className="mt-1 text-sm text-gray-500">Fila operacional gerada somente a partir de dados existentes, sem alterar valores financeiros.</p></div>
        <button data-manual-id="pendencias-atualizar" type="button" onClick={carregar} className="inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Atualizar</button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border bg-white p-4 shadow-sm"><p className="text-xs font-medium uppercase tracking-wide text-gray-500">Pendências</p><p className="mt-1 text-3xl font-bold text-gray-900">{pendencias.length}</p></div>
        <div className="rounded-2xl border border-rose-100 bg-rose-50 p-4"><p className="text-xs font-medium uppercase tracking-wide text-rose-600">Alta prioridade</p><p className="mt-1 text-3xl font-bold text-rose-700">{altas}</p></div>
        <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4"><p className="text-xs font-medium uppercase tracking-wide text-amber-600">Média prioridade</p><p className="mt-1 text-3xl font-bold text-amber-700">{medias}</p></div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border bg-white p-4 shadow-sm md:flex-row">
        <div className="relative flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><input data-manual-id="pendencias-busca" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por lote, protocolo, convênio, unidade ou tipo" className="w-full rounded-xl border border-gray-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100" /></div>
        <div className="flex items-center gap-2"><Filter className="h-4 w-4 text-gray-400" /><select data-manual-id="pendencias-prioridade" value={severidade} onChange={(e) => setSeveridade(e.target.value)} className="rounded-xl border border-gray-200 px-3 py-2.5 text-sm"><option value="todas">Todas as prioridades</option><option value="alta">Alta</option><option value="media">Média</option></select></div>
      </div>

      <div data-manual-id="pendencias-tabela">
      <DataTable
        data={filtradas}
        columns={columns}
        loading={loading}
        searchable={false}
        pageSize={25}
        pageSizeOptions={[10, 25, 50, 100]}
        emptyMessage="Nenhuma pendência encontrada para os filtros atuais."
        getRowId={(row) => row.id}
      />
      </div>
    </div>
  </div>
}
