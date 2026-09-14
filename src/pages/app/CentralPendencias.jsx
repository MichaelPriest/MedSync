import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CalendarClock, CheckCircle2, FileWarning, Filter, RefreshCw, Receipt, Search, ShieldAlert, WalletCards } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'

const dinheiro = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const dias = (date) => date ? Math.floor((Date.now() - new Date(`${String(date).slice(0, 10)}T12:00:00`).getTime()) / 86400000) : 0
const notaFiscal = (row) => row?.metadata?.nota_fiscal
const temNota = (row) => Boolean(typeof notaFiscal(row) === 'string' ? notaFiscal(row) : notaFiscal(row)?.numero)
const temProtocolo = (row) => Boolean(row?.protocolo || row?.metadata?.protocolo || row?.metadata?.protocolos?.length)
const temPagamentoReal = (row) => Boolean(row?.data_pagamento_realizada || row?.metadata?.historico_pagamentos?.length || Number(row?.valor_pago || 0) > 0)
const recursoAberto = (row) => Array.isArray(row?.recursos) && row.recursos.some((item) => !['finalizado', 'deferido', 'indeferido', 'cancelado', 'encerrado'].includes(String(item?.status || '').toLowerCase()))

export const classificarPendencias = (row) => {
  const items = []
  const cobrado = Number(row?.valor_cobrado || 0)
  const pago = Number(row?.valor_pago || 0)
  const glosa = Number(row?.valor_glosa || 0)
  const previsao = row?.data_pagamento
  const status = String(row?.status || '').toLowerCase()
  const encerrado = ['finalizada', 'finalizado', 'fechada', 'fechado', 'conciliada'].includes(status)

  if (!temProtocolo(row)) items.push({ codigo: 'SEM_PROTOCOLO', severidade: 'alta', titulo: 'Protocolo ausente', descricao: 'A conciliação ainda não possui protocolo confirmado.', icone: ShieldAlert })
  if (previsao && !temPagamentoReal(row) && dias(previsao) > 0) items.push({ codigo: 'PAGAMENTO_ATRASADO', severidade: 'alta', titulo: 'Pagamento previsto vencido', descricao: `Previsão vencida há ${dias(previsao)} dia(s), sem pagamento efetivo confirmado.`, icone: CalendarClock })
  if (glosa > 0 && !recursoAberto(row) && !encerrado) items.push({ codigo: 'GLOSA_SEM_RECURSO', severidade: 'media', titulo: 'Glosa sem recurso aberto', descricao: `Há ${dinheiro(glosa)} de glosa e nenhum recurso em andamento.`, icone: FileWarning })
  if (recursoAberto(row)) items.push({ codigo: 'RECURSO_ABERTO', severidade: 'media', titulo: 'Recurso aguardando desfecho', descricao: 'Existe recurso em andamento nesta conciliação.', icone: RefreshCw })
  if (!temNota(row) && (temPagamentoReal(row) || pago > 0 || encerrado)) items.push({ codigo: 'NF_AUSENTE', severidade: 'media', titulo: 'Nota fiscal ausente', descricao: 'Há evidência de recebimento/fechamento sem nota fiscal vinculada.', icone: Receipt })
  const saldo = Math.max(0, cobrado - pago - glosa)
  if (!encerrado && temPagamentoReal(row) && saldo > 0.01) items.push({ codigo: 'SALDO_ABERTO', severidade: 'alta', titulo: 'Saldo financeiro em aberto', descricao: `Saldo estimado de ${dinheiro(saldo)} após pagamento e glosa informados.`, icone: WalletCards })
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
    const { data, error } = await supabase.from('conciliacoes').select('*, unidades(id,nome), convenios(id,nome), recursos(id,status,valor_solicitado,valor_deferido)').eq('tenant_id', tenantAtual.id).order('updated_at', { ascending: false }).limit(500)
    if (error) console.error('Erro ao carregar pendências:', error)
    setRows(data || [])
    setLoading(false)
  }

  useEffect(() => { void carregar() }, [tenantAtual?.id])

  const pendencias = useMemo(() => rows.flatMap((row) => classificarPendencias(row).map((p) => ({ ...p, row }))), [rows])
  const filtradas = useMemo(() => pendencias.filter((item) => {
    if (severidade !== 'todas' && item.severidade !== severidade) return false
    const termo = busca.trim().toLowerCase()
    if (!termo) return true
    return [item.titulo, item.codigo, item.row?.numero_lote, item.row?.protocolo, item.row?.convenios?.nome, item.row?.unidades?.nome].filter(Boolean).some((v) => String(v).toLowerCase().includes(termo))
  }), [pendencias, busca, severidade])

  const altas = pendencias.filter((p) => p.severidade === 'alta').length
  const medias = pendencias.filter((p) => p.severidade === 'media').length

  return <div className="min-h-screen bg-gray-50 p-4 md:p-6">
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-gray-900">Central de Pendências</h1><p className="mt-1 text-sm text-gray-500">Fila operacional gerada somente a partir de dados existentes, sem alterar valores financeiros.</p></div>
        <button type="button" onClick={carregar} className="inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50"><RefreshCw className="h-4 w-4" />Atualizar</button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border bg-white p-4 shadow-sm"><p className="text-xs font-medium uppercase tracking-wide text-gray-500">Pendências</p><p className="mt-1 text-3xl font-bold text-gray-900">{pendencias.length}</p></div>
        <div className="rounded-2xl border border-rose-100 bg-rose-50 p-4"><p className="text-xs font-medium uppercase tracking-wide text-rose-600">Alta prioridade</p><p className="mt-1 text-3xl font-bold text-rose-700">{altas}</p></div>
        <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4"><p className="text-xs font-medium uppercase tracking-wide text-amber-600">Média prioridade</p><p className="mt-1 text-3xl font-bold text-amber-700">{medias}</p></div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border bg-white p-4 shadow-sm md:flex-row">
        <div className="relative flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por lote, protocolo, convênio, unidade ou tipo" className="w-full rounded-xl border border-gray-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100" /></div>
        <div className="flex items-center gap-2"><Filter className="h-4 w-4 text-gray-400" /><select value={severidade} onChange={(e) => setSeveridade(e.target.value)} className="rounded-xl border border-gray-200 px-3 py-2.5 text-sm"><option value="todas">Todas as prioridades</option><option value="alta">Alta</option><option value="media">Média</option></select></div>
      </div>

      <div className="space-y-3">
        {loading && <div className="rounded-2xl border bg-white p-8 text-center text-sm text-gray-500">Carregando pendências...</div>}
        {!loading && filtradas.map((item, index) => { const Icon = item.icone || AlertTriangle; return <div key={`${item.row.id}-${item.codigo}-${index}`} className="rounded-2xl border bg-white p-4 shadow-sm"><div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"><div className="flex gap-3"><div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${severidadeStyle[item.severidade]}`}><Icon className="h-5 w-5" /></div><div><div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold text-gray-900">{item.titulo}</h2><span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${severidadeStyle[item.severidade]}`}>{item.severidade === 'alta' ? 'Alta prioridade' : 'Média prioridade'}</span></div><p className="mt-1 text-sm text-gray-600">{item.descricao}</p><div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500"><span>Convênio: {item.row?.convenios?.nome || '—'}</span><span>Unidade: {item.row?.unidades?.nome || '—'}</span><span>Lote: {item.row?.numero_lote || '—'}</span><span>Protocolo: {item.row?.protocolo || '—'}</span></div></div></div><Link to={`/conciliacao/detalhes/${item.row.id}`} className="shrink-0 rounded-xl bg-sky-600 px-4 py-2 text-center text-sm font-medium text-white hover:bg-sky-700">Abrir conciliação</Link></div></div> })}
        {!loading && filtradas.length === 0 && <div className="rounded-2xl border bg-white p-10 text-center"><CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" /><p className="mt-3 font-semibold text-gray-900">Nenhuma pendência encontrada</p><p className="mt-1 text-sm text-gray-500">Os filtros atuais não retornaram itens para ação.</p></div>}
      </div>
    </div>
  </div>
}
