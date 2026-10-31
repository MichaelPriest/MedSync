import { swalConfirmText, swalPromptText } from '../../lib/swal'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import MedSyncIcon from '../../components/ui/MedSyncIcon'
import { notify } from '../../lib/notify'
import {
  AlertCircle, Building2, Calendar, Check, CheckCircle, ChevronDown,
  ChevronLeft, ChevronRight, ChevronUp, Clock, Columns, DollarSign,
  Edit, Eye, FileCode, FileText, FileWarning,
  GitBranch, Hash, History, Layout, LayoutGrid, List, Loader,
  PieChart, Receipt, RefreshCw, Search, Thermometer,
  Trash2, Users, X,
} from 'lucide-react'
import {
  atendeFiltroDiasAberto,
  criarDataLocal,
  datasPagamentoEvidenciadas,
  escaparCsv,
  eventosPagamentoEvidenciado,
  formatarDataSomente,
  grupoKanbanConciliacao,
  isConciliacaoFinalizada,
  normalizarFiltroSalvo,
  temEvidenciaPagamento,
  valorPagoEvidenciado,
} from '../../utils/conciliacaoPageModel'
import {
  classificarEtapaFechamento,
  statusFinalConciliacao,
} from '../../utils/conciliacaoFechamento'

const STORAGE_KEYS = {
  VIEW_MODE: 'conciliacao_view_mode',
  VISIBLE_COLUMNS: 'conciliacao_visible_columns',
  COLUMN_WIDTHS: 'conciliacao_column_widths',
  SORT_FIELD: 'conciliacao_sort_field',
  SORT_DIRECTION: 'conciliacao_sort_direction',
  SAVED_FILTERS: 'conciliacao_saved_filters',
}

const DEFAULT_VISIBLE_COLUMNS = {
  id: true,
  pre_nota: true,
  convenio: true,
  valor: true,
  valor_pago: true,
  data_processamento: true,
  data_pagamento: true,
  data_pagamento_realizada: true,
  data_competencia: true,
  status: true,
  unidade: true,
  acoes: true,
}

const DEFAULT_COLUMN_WIDTHS = {
  id: 90,
  pre_nota: 130,
  convenio: 170,
  valor: 125,
  valor_pago: 140,
  data_processamento: 115,
  data_pagamento: 115,
  data_pagamento_realizada: 150,
  data_competencia: 115,
  status: 145,
  unidade: 160,
  acoes: 294,
}

const COLUMNS = [
  { key: 'id', label: 'ID', width: 90, align: 'center' },
  { key: 'pre_nota', label: 'Pré-Nota', width: 130 },
  { key: 'convenio', label: 'Convênio', width: 170 },
  { key: 'valor', label: 'Cobrado', width: 125, align: 'right' },
  { key: 'valor_pago', label: 'Recebido evidenciado', width: 140, align: 'right' },
  { key: 'data_processamento', label: 'Apresentação', width: 115, align: 'center' },
  { key: 'data_pagamento', label: 'Previsão', width: 115, align: 'center' },
  { key: 'data_pagamento_realizada', label: 'Pagamento real', width: 150, align: 'center' },
  { key: 'data_competencia', label: 'Competência', width: 115, align: 'center' },
  { key: 'status', label: 'Status', width: 145, align: 'center' },
  { key: 'unidade', label: 'Unidade', width: 160 },
  { key: 'acoes', label: 'Ações', width: 294, align: 'center' },
]

const FINAL_STATUSES = new Set(['conciliada', 'conciliada_com_glosa'])
const RESOURCE_PENDING_STATUSES = new Set(['aberto', 'pendente', 'protocolado', 'enviado', 'em_analise', 'parcialmente_deferido'])

const numero = (value) => Number.isFinite(Number(value)) ? Number(value) : 0
const moeda = (value) => numero(value).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const formatarDataLocal = (dataString) => {
  const key = formatarDataSomente(dataString)
  if (!key) return '-'
  const [ano, mes, dia] = key.split('-')
  return `${dia}/${mes}/${ano}`
}

const formatarDatasPagamento = (conciliacao) => {
  const datas = datasPagamentoEvidenciadas(conciliacao)
  if (!datas.length) return temEvidenciaPagamento(conciliacao) ? 'Evidência sem data disponível' : 'Não registrado'
  return datas.map(formatarDataLocal).join(' | ')
}

const temNotaFiscal = (conciliacao = {}) => {
  const nota = conciliacao.metadata?.nota_fiscal
  if (!nota || typeof nota !== 'object') return false
  return Boolean(
    String(nota.numero || '').trim()
    || String(nota.url_arquivo || '').trim()
    || String(nota.data_emissao || '').trim()
  )
}

const temProtocolo = (conciliacao = {}) => Boolean(String(conciliacao.protocolo || '').trim())

const readStoredJson = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    return parsed ?? fallback
  } catch {
    return fallback
  }
}

const sortValue = (row, field) => {
  switch (field) {
    case 'pre_nota': return String(row.numero_lote || '')
    case 'convenio': return String(row.convenios?.nome || '')
    case 'unidade': return String(row.unidades?.nome || '')
    case 'valor': return numero(row.valor_cobrado)
    case 'valor_pago': return valorPagoEvidenciado(row)
    case 'data_pagamento_realizada': return datasPagamentoEvidenciadas(row).at(-1) || ''
    case 'acoes': return ''
    default: return row[field] ?? ''
  }
}

const ordenarConciliacoes = (rows, field, direction) => {
  const fator = direction === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    const av = sortValue(a, field)
    const bv = sortValue(b, field)
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * fator
    return String(av).localeCompare(String(bv), 'pt-BR', { numeric: true, sensitivity: 'base' }) * fator
  })
}

const Tooltip = ({ children, content }) => {
  const [show, setShow] = useState(false)
  return (
    <div className="relative inline-block">
      <span onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)}>{children}</span>
      {show && (
        <div className="absolute z-[80] -top-2 right-full mr-2 max-w-xs whitespace-nowrap rounded-lg bg-gray-900 px-3 py-2 text-xs text-white shadow-lg">
          {content}
        </div>
      )}
    </div>
  )
}

const StatusBadge = ({ status }) => {
  const config = {
    conciliada: ['Conciliada', 'bg-emerald-100 text-emerald-700 border-emerald-200'],
    conciliada_com_glosa: ['Conciliada c/ glosa', 'bg-emerald-100 text-emerald-700 border-emerald-200'],
    pendente: ['Pendente', 'bg-amber-100 text-amber-700 border-amber-200'],
    aguardando_processamento: ['Aguardando processamento', 'bg-sky-100 text-sky-700 border-sky-200'],
    processada: ['Processada', 'bg-sky-100 text-sky-700 border-sky-200'],
    cancelada: ['Cancelada', 'bg-rose-100 text-rose-700 border-rose-200'],
    com_glosa: ['Com glosa', 'bg-rose-100 text-rose-700 border-rose-200'],
    parcial: ['Parcial', 'bg-orange-100 text-orange-700 border-orange-200'],
  }
  const [label, style] = config[status] || [status || 'Sem status', 'bg-gray-100 text-gray-600 border-gray-200']
  return <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${style}`}>{label}</span>
}

const PagamentoRealizadoBadge = ({ conciliacao }) => {
  const evidencia = temEvidenciaPagamento(conciliacao)
  if (!evidencia) {
    return <span className="inline-flex items-center rounded-full border border-gray-200 bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-500"><Clock className="mr-1 h-3 w-3" />Aguardando</span>
  }
  return (
    <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-700" title={formatarDatasPagamento(conciliacao)}>
      <CheckCircle className="mr-1 h-3 w-3" />{formatarDatasPagamento(conciliacao)}
    </span>
  )
}

const QuickView = ({ conciliacao, onClose, onOpenDetails }) => {
  if (!conciliacao) return null
  const evidencia = temEvidenciaPagamento(conciliacao)
  const recebido = valorPagoEvidenciado(conciliacao)
  return (
    <div className="absolute left-1/2 top-full z-[70] mt-2 w-[min(22rem,calc(100vw-2rem))] -translate-x-1/2 rounded-xl border border-gray-200 bg-white p-4 shadow-2xl">
      <div className="mb-3 flex items-center justify-between">
        <h4 className="text-sm font-semibold text-gray-900">Visualização rápida</h4>
        <button type="button" onClick={onClose} aria-label="Fechar visualização rápida" title="Fechar" className="rounded-lg p-1 hover:bg-gray-100"><MedSyncIcon name="fechar" size="xs" /></button>
      </div>
      <div className="space-y-2 text-xs">
        <div className="flex justify-between gap-3"><span className="text-gray-500">Pré-Nota</span><strong>{conciliacao.numero_lote || '-'}</strong></div>
        <div className="flex justify-between gap-3"><span className="text-gray-500">Convênio</span><strong>{conciliacao.convenios?.nome || '-'}</strong></div>
        <div className="flex justify-between gap-3"><span className="text-gray-500">Valor cobrado</span><strong>R$ {moeda(conciliacao.valor_cobrado)}</strong></div>
        <div className="flex justify-between gap-3"><span className="text-gray-500">Recebido evidenciado</span><strong className={evidencia ? 'text-emerald-600' : 'text-gray-500'}>R$ {moeda(recebido)}</strong></div>
        {!evidencia && numero(conciliacao.valor_pago) > 0 && <p className="rounded-lg bg-amber-50 p-2 text-amber-700">Há valor_pago registrado, mas sem evidência documental de recebimento.</p>}
        <div className="flex justify-between gap-3"><span className="text-gray-500">Pagamento real</span><strong className={evidencia ? 'text-emerald-600' : 'text-amber-600'}>{formatarDatasPagamento(conciliacao)}</strong></div>
        <div className="flex justify-between gap-3"><span className="text-gray-500">Previsão</span><strong>{formatarDataLocal(conciliacao.data_pagamento)}</strong></div>
        <div className="flex justify-between gap-3"><span className="text-gray-500">Status</span><StatusBadge status={conciliacao.status} /></div>
        <div className="flex justify-between gap-3"><span className="text-gray-500">Nota fiscal</span><strong>{temNotaFiscal(conciliacao) ? 'Anexada' : 'Pendente'}</strong></div>
        <div className="flex justify-between gap-3"><span className="text-gray-500">Protocolo</span><strong>{temProtocolo(conciliacao) ? conciliacao.protocolo : 'Pendente'}</strong></div>
      </div>
      <div className="mt-3 flex justify-end border-t border-gray-100 pt-3">
        <button type="button" onClick={() => { onClose(); onOpenDetails(conciliacao.id) }} className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-3 py-1.5 text-xs text-white hover:bg-sky-700"><MedSyncIcon name="detalhes" size="xs" />Ver detalhes</button>
      </div>
    </div>
  )
}

const ActionButtons = ({ conciliacao, onRefresh, profile, user }) => {
  const [showQuickView, setShowQuickView] = useState(false)
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  const id = conciliacao.id
  const finalizada = isConciliacaoFinalizada(conciliacao)
  const recebido = temEvidenciaPagamento(conciliacao)
  const hasGlosa = numero(conciliacao.valor_glosa) > 0
  const hasRecurso = numero(conciliacao.valor_recurso) > 0 || numero(conciliacao.valor_recurso_em_aberto) > 0
  const isAdmin = ['admin_grupo', 'financeiro'].includes(profile?.role)
  const buttonBase = 'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-100 bg-white shadow-sm transition hover:border-sky-200 hover:bg-sky-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 disabled:cursor-not-allowed disabled:opacity-40'

  const verificarDadosRelacionados = useCallback(async () => {
    const [glosasResult, recursosResult] = await Promise.all([
      supabase.from('glosas').select('id,status').eq('conciliacao_id', id),
      supabase.from('recursos').select('id,status,valor_deferido,metadata').eq('conciliacao_id', id),
    ])
    if (glosasResult.error) throw glosasResult.error
    if (recursosResult.error) throw recursosResult.error
    return { glosas: glosasResult.data || [], recursos: recursosResult.data || [] }
  }, [id])

  const verificarPodeFinalizar = useCallback(async () => {
    if (!recebido) return { pode: false, motivo: 'Não existe evidência real de pagamento.' }
    const relacionados = await verificarDadosRelacionados()
    const glosaPendente = relacionados.glosas.some((g) => ['pendente', 'em_recurso'].includes(String(g.status || '').toLowerCase()))
    if (glosaPendente) return { pode: false, motivo: 'Existem glosas pendentes ou em recurso.' }
    const recursoPendente = relacionados.recursos.some((r) => RESOURCE_PENDING_STATUSES.has(String(r.status || '').toLowerCase()))
    if (recursoPendente) return { pode: false, motivo: 'Existem recursos ainda não encerrados.' }
    const estado = classificarEtapaFechamento(conciliacao, relacionados.recursos)
    if (!estado.podeFechar && estado.etapa !== 'fechada') return { pode: false, motivo: estado.motivoBloqueio || 'A conciliação ainda não está pronta para fechamento.' }
    return { pode: true, relacionados, estado }
  }, [conciliacao, recebido, verificarDadosRelacionados])

  const handleFinalizar = async () => {
    if (finalizada) return navigate(`/conciliacao/detalhes/${id}`)
    setBusy(true)
    try {
      const verificacao = await verificarPodeFinalizar()
      if (!verificacao.pode) return notify.error(verificacao.motivo)
      if (!await swalConfirmText('Finalizar administrativamente esta conciliação? A ação não cria data ou valor de pagamento.')) return
      const now = new Date().toISOString()
      const status = statusFinalConciliacao(conciliacao)
      const { error } = await supabase.from('conciliacoes').update({
        status,
        liberacao_status: 'liberada',
        liberacao_decidida_em: now,
        liberacao_decidida_por: user?.id || profile?.user_id || profile?.id || null,
      }).eq('id', id)
      if (error) throw error
      notify.success('Conciliação finalizada sem alterar evidências financeiras.')
      await onRefresh()
    } catch (error) {
      console.error('Erro ao finalizar conciliação:', error)
      notify.error(error?.message || 'Erro ao finalizar conciliação')
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async () => {
    if (finalizada || recebido) return notify.error('Não é possível excluir conciliação finalizada ou com evidência de pagamento.')
    setBusy(true)
    try {
      const relacionados = await verificarDadosRelacionados()
      if (relacionados.glosas.length || relacionados.recursos.length) {
        return notify.error('Não é possível excluir: existem glosas ou recursos vinculados. Cancele administrativamente em vez de apagar o histórico.')
      }
      if (!await swalConfirmText('Excluir esta conciliação sem histórico financeiro relacionado?')) return
      const { error } = await supabase.from('conciliacoes').delete().eq('id', id)
      if (error) throw error
      notify.success('Conciliação excluída.')
      await onRefresh()
    } catch (error) {
      console.error('Erro ao excluir conciliação:', error)
      notify.error(error?.message || 'Erro ao excluir')
    } finally {
      setBusy(false)
    }
  }

  const go = (path) => navigate(path)
  const action = (content, name, Icon, path, disabled = false, onClick = null, manualId = null, variant = 'blue') => (
    <Tooltip content={content}>
      <button
        type="button"
        title={content}
        aria-label={content}
        data-manual-id={manualId || undefined}
        disabled={busy || disabled}
        onClick={onClick || (() => go(path))}
        className={buttonBase}
      >
        <MedSyncIcon name={name} icon={Icon} size="sm" variant={variant} />
      </button>
    </Tooltip>
  )

  return (
    <div className="relative flex max-w-[294px] flex-wrap items-center justify-center gap-1" role="group" aria-label="Ações da conciliação">
      {action('Detalhes', 'detalhes', Eye, `/conciliacao/detalhes/${id}`)}
      <div className="relative">
        <Tooltip content="Visualização rápida">
          <button type="button" title="Visualização rápida" aria-label="Visualização rápida" aria-expanded={showQuickView} onClick={() => setShowQuickView((v) => !v)} className={buttonBase}>
            <MedSyncIcon name="visualizacao_rapida" size="sm" active={showQuickView} />
          </button>
        </Tooltip>
        {showQuickView && <QuickView conciliacao={conciliacao} onClose={() => setShowQuickView(false)} onOpenDetails={(targetId) => go(`/conciliacao/detalhes/${targetId}`)} />}
      </div>
      {action(recebido ? 'Consultar recebimento' : 'Recebimento', 'recebimento', DollarSign, `/conciliacao/recebimento/${id}`, false, null, 'conciliacao-acao-recebimento', 'green')}
      {action(hasGlosa ? 'Glosas' : 'Registrar/consultar glosas', 'glosas', FileWarning, `/conciliacao/glosas/${id}`, !recebido && !hasGlosa, null, 'conciliacao-acao-glosas', 'alert')}
      {action(hasRecurso ? 'Recursos' : 'Recursos (requer glosa)', 'recursos', RefreshCw, `/conciliacao/recursos/${id}`, !hasGlosa && !hasRecurso, null, 'conciliacao-acao-recursos', 'indigo')}
      {action('Pagamento de recurso', 'pagamento_recurso', CheckCircle, `/conciliacao/recebimento-recurso/${id}`, !hasRecurso, null, null, 'green')}
      {action(temNotaFiscal(conciliacao) ? 'Ver/substituir nota fiscal' : 'Adicionar nota fiscal', 'nota_fiscal', Receipt, `/conciliacao/upload-nota-fiscal/${id}`, false, null, 'conciliacao-acao-nota')}
      {action(temProtocolo(conciliacao) ? 'Ver/substituir protocolo' : 'Adicionar protocolo', 'protocolo', Hash, `/conciliacao/upload-protocolo/${id}`, false, null, 'conciliacao-acao-protocolo')}
      {action(conciliacao.arquivo_xml_url ? 'Ver/substituir XML' : 'Upload XML', 'xml', FileCode, `/conciliacao/upload-xml/${id}`, false, null, 'conciliacao-acao-xml', 'teal')}
      {action('Conciliações associadas', 'conciliacoes_associadas', List, `/conciliacao/listar/${id}`)}
      {action('Resumo estatístico', 'resumo_estatistico', PieChart, `/conciliacao/resumo/${id}`)}
      {isAdmin && action(finalizada ? 'Já finalizada' : 'Finalizar', 'finalizar', busy ? Loader : Check, null, false, handleFinalizar, null, 'green')}
      {isAdmin && action(finalizada ? 'Finalizada: somente leitura' : 'Editar', 'editar', Edit, finalizada ? `/conciliacao/detalhes/${id}` : `/conciliacao/editar/${id}`)}
      {isAdmin && action(finalizada || recebido ? 'Exclusão bloqueada por integridade' : 'Excluir', 'excluir', Trash2, null, false, handleDelete, null, 'danger')}
    </div>
  )
}

const StatCard = ({ title, value, icon: Icon, active, onClick }) => (
  <button onClick={onClick} className={`min-w-[140px] rounded-xl border bg-white p-4 text-left shadow-sm transition hover:shadow-md ${active ? 'ring-2 ring-sky-500' : 'border-gray-100'}`}>
    <div className="flex items-center justify-between gap-3"><div><p className="text-xs font-medium uppercase text-gray-500">{title}</p><p className="mt-1 text-2xl font-bold text-gray-900">{value}</p></div><MedSyncIcon name={title} icon={Icon} size="md" active={active} variant={title === 'Glosa' ? 'alert' : title === 'Pagas' || title === 'Finalizadas' ? 'green' : 'blue'} /></div>
  </button>
)

const FilterDropdown = ({ options, value, onChange, label }) => {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    const close = (event) => { if (ref.current && !ref.current.contains(event.target)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])
  const selected = options.find((item) => item.value === value)
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((v) => !v)} className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"><MedSyncIcon name="filtrar" size="sm" />{selected?.label || label}<ChevronDown className="h-4 w-4" /></button>
      {open && <div className="absolute left-0 top-full z-50 mt-2 w-52 rounded-xl border border-gray-100 bg-white py-2 shadow-lg">{options.map((option) => <button key={option.value} onClick={() => { onChange(option.value); setOpen(false) }} className="flex w-full items-center justify-between px-4 py-2 text-left text-sm hover:bg-gray-50">{option.label}{value === option.value && <Check className="h-4 w-4 text-sky-600" />}</button>)}</div>}
    </div>
  )
}

const FiltrosAvancados = ({ filters, onChange, onClear }) => (
  <div className="mb-4 rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
    <div className="mb-4 flex items-center justify-between"><h3 className="flex items-center gap-2 font-semibold"><MedSyncIcon name="avancados" size="sm" />Filtros avançados</h3><button onClick={onClear} className="flex items-center gap-1 text-sm text-rose-600"><MedSyncIcon name="limpar" size="sm" variant="alert" />Limpar</button></div>
    <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
      <label className="text-xs text-gray-600">Valor mínimo (R$)<input type="number" value={filters.valorMin || ''} onChange={(e) => onChange('valorMin', e.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm" /></label>
      <label className="text-xs text-gray-600">Valor máximo (R$)<input type="number" value={filters.valorMax || ''} onChange={(e) => onChange('valorMax', e.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm" /></label>
      <label className="text-xs text-gray-600">Dias em aberto<select value={filters.diasAberto || ''} onChange={(e) => onChange('diasAberto', e.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"><option value="">Todos</option><option value="0-30">0-30 dias</option><option value="30-60">31-60 dias</option><option value="60-90">61-90 dias</option><option value="90+">Mais de 90 dias</option></select></label>
      <label className="text-xs text-gray-600">Tributos acima de (R$)<input type="number" value={filters.tributosAcima || ''} onChange={(e) => onChange('tributosAcima', e.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm" /></label>
    </div>
  </div>
)

const TableView = ({ rows, visibleColumns, columnWidths, sortField, sortDirection, onSort, onResize, page, itemsPerPage, onPage, onItemsPerPage, selectedRows, onToggleRow, onTogglePage, onRefresh, profile, user }) => {
  const totalPages = Math.max(1, Math.ceil(rows.length / itemsPerPage))
  const current = Math.min(page, totalPages)
  const pageRows = rows.slice((current - 1) * itemsPerPage, current * itemsPerPage)
  const pageSelected = pageRows.length > 0 && pageRows.every((row) => selectedRows.has(row.id))
  return (
    <div data-manual-id="conciliacao-tabela" className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
      <div className="max-h-[calc(100vh-290px)] overflow-auto">
        <table className="w-full min-w-[1250px]">
          <thead className="sticky top-0 z-20 border-b border-gray-100 bg-gray-50"><tr>
            <th className="w-10 p-3"><input type="checkbox" checked={pageSelected} onChange={() => onTogglePage(pageRows)} /></th>
            {COLUMNS.filter((col) => visibleColumns[col.key]).map((col) => <th key={col.key} style={{ width: columnWidths[col.key] || col.width }} className={`group relative p-3 text-xs font-semibold uppercase text-gray-500 ${col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'} ${col.key !== 'acoes' ? 'cursor-pointer' : ''}`} onClick={() => col.key !== 'acoes' && onSort(col.key)}><span className={`inline-flex items-center gap-1 ${col.align === 'right' ? 'justify-end' : ''}`}>{col.label}{sortField === col.key && (sortDirection === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}</span>{col.key !== 'acoes' && <span className="absolute right-0 top-1/2 h-6 w-1 -translate-y-1/2 cursor-col-resize bg-gray-300 opacity-0 group-hover:opacity-100" onMouseDown={(event) => { event.preventDefault(); event.stopPropagation(); const startX = event.clientX; const startWidth = columnWidths[col.key] || col.width; const move = (e) => onResize(col.key, startWidth + e.clientX - startX); const up = () => { document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up) }; document.addEventListener('mousemove', move); document.addEventListener('mouseup', up) }} />}</th>)}
          </tr></thead>
          <tbody className="divide-y divide-gray-100">{pageRows.length === 0 ? <tr><td colSpan={COLUMNS.length + 1} className="p-12 text-center text-gray-500">Nenhuma conciliação encontrada.</td></tr> : pageRows.map((conc) => <tr key={conc.id} className="hover:bg-gray-50">
            <td className="p-3 text-center"><input type="checkbox" checked={selectedRows.has(conc.id)} onChange={() => onToggleRow(conc.id)} /></td>
            {visibleColumns.id && <td className="p-3 text-center font-mono text-xs text-gray-500">{String(conc.id).slice(0, 8)}…</td>}
            {visibleColumns.pre_nota && <td className="p-3 text-sm font-medium">{conc.numero_lote || '-'}</td>}
            {visibleColumns.convenio && <td className="p-3 text-sm text-gray-600">{conc.convenios?.nome || '-'}</td>}
            {visibleColumns.valor && <td className="p-3 text-right text-sm font-semibold">R$ {moeda(conc.valor_cobrado)}</td>}
            {visibleColumns.valor_pago && <td className={`p-3 text-right text-sm font-semibold ${temEvidenciaPagamento(conc) ? 'text-emerald-700' : 'text-gray-400'}`}>R$ {moeda(valorPagoEvidenciado(conc))}</td>}
            {visibleColumns.data_processamento && <td className="p-3 text-center text-sm text-gray-500">{formatarDataLocal(conc.data_processamento)}</td>}
            {visibleColumns.data_pagamento && <td className="p-3 text-center text-sm text-gray-500">{formatarDataLocal(conc.data_pagamento)}</td>}
            {visibleColumns.data_pagamento_realizada && <td className="p-3 text-center"><PagamentoRealizadoBadge conciliacao={conc} /></td>}
            {visibleColumns.data_competencia && <td className="p-3 text-center text-sm text-gray-500">{formatarDataLocal(conc.data_competencia)}</td>}
            {visibleColumns.status && <td className="p-3 text-center"><div className="flex flex-wrap items-center justify-center gap-1"><StatusBadge status={conc.status} />{!temNotaFiscal(conc) && <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-700">NF</span>}{!temProtocolo(conc) && <span className="rounded-full bg-purple-100 px-1.5 py-0.5 text-[10px] text-purple-700">Prot</span>}</div></td>}
            {visibleColumns.unidade && <td className="p-3 text-sm text-gray-600">{conc.unidades?.nome || '-'}</td>}
            {visibleColumns.acoes && <td className="p-3"><ActionButtons conciliacao={conc} onRefresh={onRefresh} profile={profile} user={user} /></td>}
          </tr>)}</tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 bg-gray-50 px-4 py-3 text-sm"><label className="flex items-center gap-2 text-gray-600">Mostrar<select value={itemsPerPage} onChange={(e) => onItemsPerPage(Number(e.target.value))} className="rounded-lg border border-gray-200 bg-white px-2 py-1"><option value="10">10</option><option value="25">25</option><option value="50">50</option><option value="100">100</option></select></label><div className="flex items-center gap-2"><button disabled={current <= 1} onClick={() => onPage(current - 1)} className="rounded-lg border p-2 disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button><span>{current} / {totalPages}</span><button disabled={current >= totalPages} onClick={() => onPage(current + 1)} className="rounded-lg border p-2 disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button></div></div>
    </div>
  )
}

const KanbanView = ({ rows, onOpen }) => {
  const config = {
    pendente: ['Pendentes', 'bg-amber-50 border-amber-200'],
    processada: ['Processadas', 'bg-sky-50 border-sky-200'],
    atencao: ['Glosa / parcial', 'bg-orange-50 border-orange-200'],
    conciliada: ['Finalizadas', 'bg-emerald-50 border-emerald-200'],
    cancelada: ['Canceladas', 'bg-rose-50 border-rose-200'],
    outros: ['Outros', 'bg-gray-50 border-gray-200'],
  }
  const groups = Object.fromEntries(Object.keys(config).map((key) => [key, rows.filter((row) => grupoKanbanConciliacao(row) === key)]))
  return <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">{Object.entries(groups).map(([key, items]) => <div key={key} className={`rounded-xl border p-3 ${config[key][1]}`}><div className="mb-3 flex items-center justify-between"><h3 className="font-semibold">{config[key][0]}</h3><span className="rounded-full bg-white px-2 py-0.5 text-xs">{items.length}</span></div><div className="max-h-[68vh] space-y-2 overflow-y-auto">{items.map((conc) => <button key={conc.id} onClick={() => onOpen(conc)} className="w-full rounded-xl border border-gray-100 bg-white p-3 text-left shadow-sm hover:shadow-md"><div className="flex items-start justify-between gap-2"><div><p className="font-semibold">{conc.numero_lote || 'Sem número'}</p><p className="text-xs text-gray-500">{conc.convenios?.nome}</p></div>{temEvidenciaPagamento(conc) && <CheckCircle className="h-4 w-4 text-emerald-600" />}</div><p className="mt-2 text-sm font-bold">R$ {moeda(conc.valor_cobrado)}</p><p className="mt-1 text-xs text-gray-500">Previsão: {formatarDataLocal(conc.data_pagamento)}</p>{temEvidenciaPagamento(conc) && <p className="mt-1 text-xs text-emerald-700">Pago: {formatarDatasPagamento(conc)}</p>}</button>)}</div></div>)}</div>
}

const CalendarView = ({ rows, onOpen }) => {
  const [currentDate, setCurrentDate] = useState(new Date())
  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()
  const days = new Date(year, month + 1, 0).getDate()
  const start = new Date(year, month, 1).getDay()
  const dateKey = (day) => `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  const rowsForDay = (key) => rows.filter((row) => [formatarDataSomente(row.data_processamento), formatarDataSomente(row.data_pagamento), ...datasPagamentoEvidenciadas(row)].includes(key))
  return <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm"><div className="mb-4 flex items-center justify-between"><h3 className="font-semibold">{currentDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</h3><div className="flex gap-2"><button onClick={() => setCurrentDate(new Date(year, month - 1, 1))} className="rounded-lg border p-2"><ChevronLeft className="h-4 w-4" /></button><button onClick={() => setCurrentDate(new Date())} className="rounded-lg border px-3 text-sm">Hoje</button><button onClick={() => setCurrentDate(new Date(year, month + 1, 1))} className="rounded-lg border p-2"><ChevronRight className="h-4 w-4" /></button></div></div><div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-gray-500">{['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map((d) => <div key={d} className="py-2">{d}</div>)}</div><div className="grid grid-cols-7 gap-2">{Array.from({ length: start }).map((_, i) => <div key={`e-${i}`} className="h-28 rounded-xl bg-gray-50" />)}{Array.from({ length: days }).map((_, index) => { const day = index + 1; const key = dateKey(day); const items = rowsForDay(key); return <div key={key} className="h-28 overflow-hidden rounded-xl border border-gray-100 p-2"><div className="mb-1 flex justify-between"><strong className="text-sm">{day}</strong>{items.length > 0 && <span className="rounded-full bg-sky-100 px-1.5 text-xs text-sky-700">{items.length}</span>}</div>{items.slice(0, 3).map((conc) => { const isPaidDate = datasPagamentoEvidenciadas(conc).includes(key); return <button key={conc.id} onClick={() => onOpen(conc)} className={`mb-1 block w-full truncate text-left text-[11px] ${isPaidDate ? 'font-semibold text-emerald-700' : 'text-gray-600'}`}>{isPaidDate ? '✓ ' : ''}{conc.numero_lote || 'Sem lote'}</button>})}{items.length > 3 && <p className="text-[10px] text-gray-400">+{items.length - 3}</p>}</div>})}</div><p className="mt-4 text-xs text-gray-500">O calendário exibe apresentação, previsão e datas de pagamento real. Somente datas evidenciadas recebem ✓.</p></div>
}

const GanttView = ({ rows, onOpen }) => {
  const forecasts = rows.map((row) => criarDataLocal(row.data_pagamento)).filter(Boolean)
  if (!forecasts.length) return <div className="rounded-2xl border bg-white p-12 text-center text-gray-500">Nenhuma previsão de pagamento para exibir no Gantt.</div>
  const min = new Date(Math.min(...forecasts.map((d) => d.getTime())))
  const max = new Date(Math.max(...forecasts.map((d) => d.getTime())))
  const totalDays = Math.max(30, Math.ceil((max - min) / 86400000) + 15)
  return <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm"><div className="border-b bg-gray-50 p-4"><h3 className="font-semibold">Cronograma de previsões de pagamento</h3><p className="text-xs text-gray-500">`data_pagamento` é exibida somente como previsão. O contorno verde indica que existe evidência real separada.</p></div><div className="min-w-[900px] overflow-x-auto">{rows.map((conc) => { const date = criarDataLocal(conc.data_pagamento); const left = date ? Math.max(0, ((date - min) / 86400000) / totalDays * 100) : null; return <button key={conc.id} onClick={() => onOpen(conc)} className="flex w-full border-b text-left hover:bg-gray-50"><div className="w-64 shrink-0 p-3"><p className="truncate text-sm font-semibold">{conc.numero_lote || 'N/A'}</p><p className="text-xs text-gray-500">{conc.convenios?.nome}</p><p className="text-xs">Previsão: {formatarDataLocal(conc.data_pagamento)}</p></div><div className="relative min-h-16 flex-1 border-l bg-gray-50/30">{left !== null && <div style={{ left: `${left}%`, width: '3%' }} className={`absolute top-4 h-8 min-w-8 rounded-lg bg-sky-500 ${temEvidenciaPagamento(conc) ? 'border-2 border-emerald-600' : ''}`} title={`Previsão ${formatarDataLocal(conc.data_pagamento)}`} />}</div></button>})}</div></div>
}

const VisaoPorConvenio = ({ rows, onOpen }) => {
  const [expanded, setExpanded] = useState(null)
  const groups = useMemo(() => {
    const map = new Map()
    rows.forEach((conc) => {
      const key = conc.convenios?.nome || 'Outros'
      if (!map.has(key)) map.set(key, { nome: key, total: 0, recebido: 0, glosa: 0, tributos: 0, pagos: 0, items: [] })
      const item = map.get(key)
      item.total += numero(conc.valor_cobrado)
      item.recebido += valorPagoEvidenciado(conc)
      item.glosa += numero(conc.valor_glosa)
      item.tributos += numero(conc.valor_tributos)
      if (temEvidenciaPagamento(conc)) item.pagos += 1
      item.items.push(conc)
    })
    return [...map.values()].sort((a, b) => b.total - a.total)
  }, [rows])
  return <div className="space-y-3">{groups.map((group) => <div key={group.nome} className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm"><button onClick={() => setExpanded(expanded === group.nome ? null : group.nome)} className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left"><div className="flex items-center gap-3"><Building2 className="h-5 w-5 text-purple-600" /><div><h3 className="font-semibold">{group.nome}</h3><p className="text-xs text-gray-500">{group.items.length} conciliações · {group.pagos} com recebimento evidenciado</p></div></div><div className="text-right"><p className="text-xs text-gray-500">Faturado</p><p className="font-bold text-sky-700">R$ {moeda(group.total)}</p></div></button>{expanded === group.nome && <div className="border-t p-4"><div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4"><div><p className="text-xs text-gray-500">Recebido evidenciado</p><p className="font-bold text-emerald-700">R$ {moeda(group.recebido)}</p></div><div><p className="text-xs text-gray-500">Glosa</p><p className="font-bold text-rose-700">R$ {moeda(group.glosa)}</p></div><div><p className="text-xs text-gray-500">Tributos</p><p className="font-bold text-amber-700">R$ {moeda(group.tributos)}</p></div><div><p className="text-xs text-gray-500">Cobertura evidenciada</p><p className="font-bold">{group.total > 0 ? ((group.recebido / group.total) * 100).toFixed(1) : 0}%</p></div></div><div className="max-h-80 space-y-2 overflow-y-auto">{group.items.map((conc) => <button key={conc.id} onClick={() => onOpen(conc)} className="flex w-full items-center justify-between rounded-xl bg-gray-50 p-3 text-left hover:bg-gray-100"><div><p className="text-sm font-medium">{conc.numero_lote || 'N/A'}</p><p className="text-xs text-gray-500">{temEvidenciaPagamento(conc) ? `Pago: ${formatarDatasPagamento(conc)}` : 'Sem pagamento evidenciado'}</p></div><StatusBadge status={conc.status} /></button>)}</div></div>}</div>)}</div>
}

const TimelineView = ({ rows, onOpen }) => {
  const [month, setMonth] = useState(new Date().getMonth())
  const [year, setYear] = useState(new Date().getFullYear())
  const years = [...new Set(rows.map((row) => criarDataLocal(row.data_competencia)?.getFullYear()).filter(Boolean))].sort((a, b) => b - a)
  const filtered = rows.filter((row) => { const date = criarDataLocal(row.data_competencia); return date && date.getMonth() === month && date.getFullYear() === year }).sort((a, b) => String(b.data_competencia || '').localeCompare(String(a.data_competencia || '')))
  return <div className="rounded-2xl border border-gray-100 bg-white shadow-sm"><div className="flex flex-wrap items-center justify-between gap-2 border-b bg-gray-50 p-4"><h3 className="flex items-center gap-2 font-semibold"><GitBranch className="h-4 w-4 text-sky-600" />Timeline por competência</h3><div className="flex gap-2"><select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="rounded-lg border px-2 py-1 text-sm">{Array.from({ length: 12 }).map((_, i) => <option key={i} value={i}>{new Date(2026, i, 1).toLocaleDateString('pt-BR', { month: 'short' })}</option>)}</select><select value={year} onChange={(e) => setYear(Number(e.target.value))} className="rounded-lg border px-2 py-1 text-sm">{(years.length ? years : [new Date().getFullYear()]).map((y) => <option key={y} value={y}>{y}</option>)}</select></div></div><div className="max-h-[520px] space-y-3 overflow-y-auto p-4">{filtered.length === 0 ? <p className="py-8 text-center text-gray-500">Nenhuma conciliação para o período.</p> : filtered.map((conc) => <button key={conc.id} onClick={() => onOpen(conc)} className="flex w-full items-start justify-between gap-3 rounded-xl border border-gray-100 bg-gray-50 p-3 text-left hover:bg-gray-100"><div><div className="flex flex-wrap items-center gap-2"><strong>{conc.numero_lote || 'Sem lote'}</strong><StatusBadge status={conc.status} />{temEvidenciaPagamento(conc) && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] text-emerald-700">Pagamento evidenciado</span>}</div><p className="mt-1 text-xs text-gray-500">{conc.convenios?.nome} · {conc.unidades?.nome}</p><p className="text-xs text-gray-400">Competência: {formatarDataLocal(conc.data_competencia)}</p></div><strong className="text-sm">R$ {moeda(conc.valor_cobrado)}</strong></button>)}</div></div>
}

const HeatmapView = ({ rows }) => {
  const [mode, setMode] = useState('valor')
  const values = Array.from({ length: 7 }, (_, day) => ({ day, total: 0, count: 0 }))
  rows.forEach((conc) => eventosPagamentoEvidenciado(conc).forEach((event) => { const date = criarDataLocal(event.data); if (!date) return; values[date.getDay()].total += numero(event.valor); values[date.getDay()].count += 1 }))
  const max = Math.max(1, ...values.map((item) => mode === 'valor' ? item.total : item.count))
  const intensity = (value) => value / max >= .75 ? 'bg-rose-500' : value / max >= .5 ? 'bg-orange-500' : value / max >= .25 ? 'bg-amber-500' : 'bg-emerald-500'
  return <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm"><div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h3 className="flex items-center gap-2 font-semibold"><Thermometer className="h-4 w-4 text-sky-600" />Mapa de calor — pagamentos reais por dia da semana</h3><select value={mode} onChange={(e) => setMode(e.target.value)} className="rounded-lg border px-3 py-1.5 text-sm"><option value="valor">Valor evidenciado</option><option value="quantidade">Quantidade de eventos</option></select></div><div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">{values.map((item) => { const value = mode === 'valor' ? item.total : item.count; return <div key={item.day} className={`rounded-xl p-4 text-center text-white ${intensity(value)}`}><p className="text-lg font-bold">{mode === 'valor' ? `R$ ${moeda(value)}` : value}</p><p className="text-xs">{['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'][item.day]}</p></div> })}</div><p className="mt-4 text-xs text-gray-500">Previsões de pagamento não entram neste mapa.</p></div>
}

const ColumnsMenu = ({ visible, onToggle, onReset }) => {
  const [open, setOpen] = useState(false)
  return <div className="relative"><button onClick={() => setOpen((v) => !v)} className="flex items-center gap-2 rounded-xl border bg-white px-3 py-2 text-sm"><Columns className="h-4 w-4" />Colunas</button>{open && <div className="absolute right-0 z-50 mt-2 w-64 rounded-xl border bg-white p-3 shadow-lg"><div className="space-y-2">{COLUMNS.map((col) => <label key={col.key} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(visible[col.key])} onChange={() => onToggle(col.key)} />{col.label}</label>)}</div><button onClick={onReset} className="mt-3 w-full rounded-lg border px-3 py-2 text-sm hover:bg-gray-50">Restaurar padrão</button></div>}</div>
}

const LogAuditoria = ({ open, onClose, conciliacaoId }) => {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    if (!open || !conciliacaoId) return
    let mounted = true
    setLoading(true)
    supabase.from('logs_auditoria').select('*').eq('conciliacao_id', conciliacaoId).order('created_at', { ascending: false }).limit(100).then(({ data, error }) => {
      if (!mounted) return
      if (error) { console.error(error); setLogs([]) } else setLogs(data || [])
      setLoading(false)
    })
    return () => { mounted = false }
  }, [open, conciliacaoId])
  if (!open) return null
  return <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-3"><div className="max-h-[85vh] w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl"><div className="flex items-center justify-between border-b bg-sky-600 p-4 text-white"><h3 className="flex items-center gap-2 font-bold"><History className="h-5 w-5" />Auditoria</h3><button onClick={onClose}><X className="h-5 w-5" /></button></div><div className="max-h-[70vh] overflow-y-auto p-4">{loading ? <Loader className="mx-auto h-7 w-7 animate-spin" /> : logs.length === 0 ? <p className="py-8 text-center text-gray-500">Nenhum evento de auditoria encontrado.</p> : <div className="space-y-2">{logs.map((log) => <div key={log.id} className="rounded-xl bg-gray-50 p-3"><div className="flex justify-between gap-3"><strong className="text-sm">{log.acao || 'Alteração'}</strong><span className="text-xs text-gray-400">{log.created_at ? new Date(log.created_at).toLocaleString('pt-BR') : '-'}</span></div><p className="mt-1 text-sm text-gray-600">{log.descricao || 'Sem descrição'}</p></div>)}</div>}</div></div></div>
}

export default function Conciliacao() {
  const navigate = useNavigate()
  const { profile, user } = useAuth()
  const { tenantAtual, unidadeAtual } = useTenant()
  const [loading, setLoading] = useState(true)
  const [conciliacoes, setConciliacoes] = useState([])
  const [lotesClinicaAguardando, setLotesClinicaAguardando] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('todas')
  const [notaFilter, setNotaFilter] = useState('todas')
  const [protocoloFilter, setProtocoloFilter] = useState('todas')
  const [dateFilter, setDateFilter] = useState('todos')
  const [filters, setFilters] = useState({})
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const [activeFilter, setActiveFilter] = useState(null)
  const [viewMode, setViewMode] = useState(() => localStorage.getItem(STORAGE_KEYS.VIEW_MODE) || (window.innerWidth < 768 ? 'convenio' : 'table'))
  const [sortField, setSortField] = useState(() => localStorage.getItem(STORAGE_KEYS.SORT_FIELD) || 'data_processamento')
  const [sortDirection, setSortDirection] = useState(() => localStorage.getItem(STORAGE_KEYS.SORT_DIRECTION) || 'desc')
  const [visibleColumns, setVisibleColumns] = useState(() => ({ ...DEFAULT_VISIBLE_COLUMNS, ...readStoredJson(STORAGE_KEYS.VISIBLE_COLUMNS, {}) }))
  const [columnWidths, setColumnWidths] = useState(() => ({ ...DEFAULT_COLUMN_WIDTHS, ...readStoredJson(STORAGE_KEYS.COLUMN_WIDTHS, {}) }))
  const [savedFilters, setSavedFilters] = useState(() => readStoredJson(STORAGE_KEYS.SAVED_FILTERS, []))
  const [savedFiltersOpen, setSavedFiltersOpen] = useState(false)
  const [selectedRows, setSelectedRows] = useState(new Set())
  const [itemsPerPage, setItemsPerPage] = useState(25)
  const [page, setPage] = useState(1)
  const [details, setDetails] = useState(null)
  const [auditId, setAuditId] = useState(null)

  useEffect(() => { localStorage.setItem(STORAGE_KEYS.VIEW_MODE, viewMode) }, [viewMode])
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.SORT_FIELD, sortField) }, [sortField])
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.SORT_DIRECTION, sortDirection) }, [sortDirection])
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.VISIBLE_COLUMNS, JSON.stringify(visibleColumns)) }, [visibleColumns])
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.COLUMN_WIDTHS, JSON.stringify(columnWidths)) }, [columnWidths])

  const carregarConciliacoes = useCallback(async () => {
    if (!tenantAtual?.id) { setConciliacoes([]); setLoading(false); return }
    setLoading(true)
    try {
      let query = supabase.from('conciliacoes').select('*').eq('tenant_id', tenantAtual.id)
      let lotesQuery = supabase
        .from('clinica_lotes_tiss')
        .select('id,unidade_id,convenio_id,numero_lote,competencia,versao_tiss,status,quantidade_guias,valor_total,xml_gerado_em,created_at,metadata')
        .eq('tenant_id', tenantAtual.id)
        .eq('status', 'pronto_envio')
        .order('created_at', { ascending: false })
      if (unidadeAtual?.id) {
        query = query.eq('unidade_id', unidadeAtual.id)
        lotesQuery = lotesQuery.eq('unidade_id', unidadeAtual.id)
      }

      const [concResult, lotesResult] = await Promise.all([
        query.order('data_processamento', { ascending: false }),
        lotesQuery,
      ])
      if (concResult.error) throw concResult.error
      if (lotesResult.error) throw lotesResult.error

      const base = concResult.data || []
      const lotesClinica = (lotesResult.data || []).filter((lote) => !lote.metadata?.conciliacao_id)
      const unidadeIds = [...new Set([...base.map((row) => row.unidade_id), ...lotesClinica.map((row) => row.unidade_id)].filter(Boolean))]
      const convenioIds = [...new Set([...base.map((row) => row.convenio_id), ...lotesClinica.map((row) => row.convenio_id)].filter(Boolean))]
      const [uResult, cResult] = await Promise.all([
        unidadeIds.length ? supabase.from('unidades').select('id,nome').in('id', unidadeIds) : Promise.resolve({ data: [], error: null }),
        convenioIds.length ? supabase.from('convenios').select('id,nome').in('id', convenioIds) : Promise.resolve({ data: [], error: null }),
      ])
      if (uResult.error) throw uResult.error
      if (cResult.error) throw cResult.error
      const unidades = new Map((uResult.data || []).map((item) => [item.id, item]))
      const convenios = new Map((cResult.data || []).map((item) => [item.id, item]))
      setConciliacoes(base.map((row) => ({ ...row, unidades: unidades.get(row.unidade_id) || null, convenios: convenios.get(row.convenio_id) || null })))
      setLotesClinicaAguardando(lotesClinica.map((row) => ({ ...row, unidades: unidades.get(row.unidade_id) || null, convenios: convenios.get(row.convenio_id) || null })))
    } catch (error) {
      console.error('Erro ao carregar conciliações:', error)
      notify.error(error?.message || 'Erro ao carregar conciliações')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id])

  useEffect(() => { carregarConciliacoes() }, [carregarConciliacoes])

  const filteredRows = useMemo(() => {
    const term = searchTerm.trim().toLocaleLowerCase('pt-BR')
    const now = new Date()
    let rows = conciliacoes.filter((row) => {
      if (term && ![row.numero_lote, row.protocolo, row.unidades?.nome, row.convenios?.nome].some((value) => String(value || '').toLocaleLowerCase('pt-BR').includes(term))) return false
      if (statusFilter === 'pendentes' && !['pendente', 'aguardando_processamento'].includes(row.status)) return false
      if (statusFilter === 'processadas' && row.status !== 'processada') return false
      if (statusFilter === 'conciliadas' && !FINAL_STATUSES.has(row.status)) return false
      if (statusFilter === 'canceladas' && row.status !== 'cancelada') return false
      if (statusFilter === 'com_glosa' && numero(row.valor_glosa) <= 0) return false
      if (statusFilter === 'com_recurso' && numero(row.valor_recurso) <= 0 && numero(row.valor_recurso_em_aberto) <= 0) return false
      if (statusFilter === 'pagas' && !temEvidenciaPagamento(row)) return false
      if (statusFilter === 'com_tributos' && numero(row.valor_tributos) <= 0) return false
      if (notaFilter === 'pendentes' && temNotaFiscal(row)) return false
      if (notaFilter === 'anexadas' && !temNotaFiscal(row)) return false
      if (protocoloFilter === 'pendentes' && temProtocolo(row)) return false
      if (protocoloFilter === 'anexados' && !temProtocolo(row)) return false
      if (filters.valorMin && numero(row.valor_cobrado) < numero(filters.valorMin)) return false
      if (filters.valorMax && numero(row.valor_cobrado) > numero(filters.valorMax)) return false
      if (filters.tributosAcima && numero(row.valor_tributos) < numero(filters.tributosAcima)) return false
      if (!atendeFiltroDiasAberto(row, filters.diasAberto, now)) return false
      if (dateFilter !== 'todos') {
        const created = row.created_at ? new Date(row.created_at) : null
        if (!created || Number.isNaN(created.getTime())) return false
        if (dateFilter === 'hoje' && created.toDateString() !== now.toDateString()) return false
        if (dateFilter === 'semana') { const start = new Date(now); start.setDate(now.getDate() - 7); if (created < start) return false }
        if (dateFilter === 'mes') { const start = new Date(now); start.setMonth(now.getMonth() - 1); if (created < start) return false }
      }
      return true
    })
    rows = ordenarConciliacoes(rows, sortField, sortDirection)
    return rows
  }, [conciliacoes, searchTerm, statusFilter, notaFilter, protocoloFilter, dateFilter, filters, sortField, sortDirection])

  useEffect(() => { setPage(1); setSelectedRows(new Set()) }, [searchTerm, statusFilter, notaFilter, protocoloFilter, dateFilter, filters])
  useEffect(() => { const max = Math.max(1, Math.ceil(filteredRows.length / itemsPerPage)); if (page > max) setPage(max) }, [filteredRows.length, itemsPerPage, page])

  const stats = useMemo(() => ({
    total: conciliacoes.length,
    pendentes: conciliacoes.filter((row) => ['pendente', 'aguardando_processamento'].includes(row.status)).length,
    processadas: conciliacoes.filter((row) => row.status === 'processada').length,
    conciliadas: conciliacoes.filter((row) => FINAL_STATUSES.has(row.status)).length,
    canceladas: conciliacoes.filter((row) => row.status === 'cancelada').length,
    pagas: conciliacoes.filter(temEvidenciaPagamento).length,
    comGlosa: conciliacoes.filter((row) => numero(row.valor_glosa) > 0).length,
    comRecurso: conciliacoes.filter((row) => numero(row.valor_recurso) > 0 || numero(row.valor_recurso_em_aberto) > 0).length,
    comTributos: conciliacoes.filter((row) => numero(row.valor_tributos) > 0).length,
  }), [conciliacoes])

  const handleSort = (field) => {
    if (field === 'acoes') return
    if (sortField === field) setSortDirection((value) => value === 'asc' ? 'desc' : 'asc')
    else { setSortField(field); setSortDirection('asc') }
  }

  const toggleRow = (id) => setSelectedRows((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next })
  const togglePage = (pageRows) => setSelectedRows((current) => { const next = new Set(current); const all = pageRows.every((row) => next.has(row.id)); pageRows.forEach((row) => all ? next.delete(row.id) : next.add(row.id)); return next })

  const exportCsv = (rows, suffix = 'filtradas') => {
    if (!rows.length) return notify.error('Nenhuma conciliação para exportar.')
    const headers = ['ID','Pré-Nota','Convênio','Valor cobrado','Recebido evidenciado','Evidência pagamento','Pagamento real','Previsão','Glosa','Tributos','Status','Unidade','Nota fiscal','Protocolo']
    const body = rows.map((row) => [row.id, row.numero_lote, row.convenios?.nome, numero(row.valor_cobrado).toFixed(2), valorPagoEvidenciado(row).toFixed(2), temEvidenciaPagamento(row) ? 'Sim' : 'Não', formatarDatasPagamento(row), formatarDataLocal(row.data_pagamento), numero(row.valor_glosa).toFixed(2), numero(row.valor_tributos).toFixed(2), row.status, row.unidades?.nome, temNotaFiscal(row) ? 'Sim' : 'Não', row.protocolo || ''])
    const csv = [headers, ...body].map((line) => line.map(escaparCsv).join(';')).join('\n')
    const blob = new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `conciliacoes_${suffix}_${new Date().toISOString().slice(0, 10)}.csv`
    anchor.click()
    URL.revokeObjectURL(url)
    notify.success(`${rows.length} conciliação(ões) exportada(s).`)
  }

  const selected = useMemo(() => conciliacoes.filter((row) => selectedRows.has(row.id)), [conciliacoes, selectedRows])
  const selectedProtected = selected.filter((row) => isConciliacaoFinalizada(row) || temEvidenciaPagamento(row) || numero(row.valor_glosa) > 0 || numero(row.valor_recurso) > 0 || numero(row.valor_recurso_em_aberto) > 0)

  const massDelete = async () => {
    if (!selected.length) return
    if (selectedProtected.length) return notify.error('A seleção contém conciliações com histórico financeiro/assistencial. Exclusão em lote foi bloqueada.')
    if (!await swalConfirmText(`Excluir ${selected.length} conciliação(ões) sem histórico financeiro?`)) return
    const { error } = await supabase.from('conciliacoes').delete().in('id', selected.map((row) => row.id))
    if (error) return notify.error(error.message)
    setSelectedRows(new Set()); notify.success('Conciliações excluídas.'); await carregarConciliacoes()
  }

  const massCancel = async () => {
    const elegiveis = selected.filter((row) => !isConciliacaoFinalizada(row))
    if (!elegiveis.length) return notify.error('Nenhuma conciliação elegível para cancelamento.')
    if (elegiveis.length !== selected.length) return notify.error('A seleção contém conciliações finalizadas. Remova-as antes de cancelar em lote.')
    if (!await swalConfirmText(`Cancelar administrativamente ${elegiveis.length} conciliação(ões)? Nenhum valor financeiro será alterado.`)) return
    const { error } = await supabase.from('conciliacoes').update({ status: 'cancelada' }).in('id', elegiveis.map((row) => row.id))
    if (error) return notify.error(error.message)
    setSelectedRows(new Set()); notify.success('Conciliações canceladas.'); await carregarConciliacoes()
  }

  const massProcess = async () => {
    const elegiveis = selected.filter((row) => row.status === 'pendente')
    if (!elegiveis.length) return notify.error('Selecione conciliações pendentes para processar.')
    if (elegiveis.length !== selected.length) return notify.error('A seleção contém itens que não estão pendentes.')
    const { error } = await supabase.from('conciliacoes').update({ status: 'processada' }).in('id', elegiveis.map((row) => row.id))
    if (error) return notify.error(error.message)
    setSelectedRows(new Set()); notify.success('Conciliações marcadas como processadas.'); await carregarConciliacoes()
  }

  const batchObservation = async () => {
    const value = await swalPromptText('Observação para os itens selecionados:')
    if (!value) return
    const { error } = await supabase.from('conciliacoes').update({ observacoes: value }).in('id', selected.map((row) => row.id))
    if (error) return notify.error(error.message)
    setSelectedRows(new Set()); notify.success('Observação aplicada.'); await carregarConciliacoes()
  }

  const saveFilter = async () => {
    const name = await swalPromptText('Nome do filtro:')
    if (!name) return
    const novo = { id: Date.now(), nome: name, filters: { searchTerm, statusFilter, notaFilter, protocoloFilter, dateFilter, ...filters } }
    const next = [...savedFilters, novo]
    setSavedFilters(next); localStorage.setItem(STORAGE_KEYS.SAVED_FILTERS, JSON.stringify(next)); notify.success('Filtro salvo.')
  }

  const loadFilter = (saved) => {
    const value = normalizarFiltroSalvo(saved)
    setSearchTerm(value.searchTerm); setStatusFilter(value.statusFilter); setNotaFilter(value.notaFilter); setProtocoloFilter(value.protocoloFilter); setDateFilter(value.dateFilter); setFilters(value.avancados); setSavedFiltersOpen(false)
  }

  const removeSavedFilter = (id) => {
    const next = savedFilters.filter((item) => item.id !== id)
    setSavedFilters(next); localStorage.setItem(STORAGE_KEYS.SAVED_FILTERS, JSON.stringify(next))
  }

  const clearFilters = () => { setSearchTerm(''); setStatusFilter('todas'); setNotaFilter('todas'); setProtocoloFilter('todas'); setDateFilter('todos'); setFilters({}); setActiveFilter(null) }
  const statFilter = (key, value) => { if (activeFilter === key) { setActiveFilter(null); setStatusFilter('todas') } else { setActiveFilter(key); setStatusFilter(value) } }

  if (loading) return <div className="flex h-screen items-center justify-center"><Loader className="h-10 w-10 animate-spin text-sky-600" /></div>

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="sticky top-0 z-30 border-b border-gray-100 bg-white px-4 py-4 shadow-sm sm:px-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold text-gray-900">Conciliações</h1><p className="text-sm text-gray-500">Pagamento real somente com evidência da operadora/banco; previsão permanece separada.</p></div><div className="flex gap-2"><button onClick={carregarConciliacoes} className="rounded-xl border bg-white p-2"><MedSyncIcon name="atualizar" size="sm" /></button><button data-manual-id="conciliacao-sem-xml" onClick={() => navigate('/conciliacao/sem-xml')} className="flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2 text-sm font-medium text-sky-700 hover:bg-sky-100"><MedSyncIcon name="sem_xml" size="sm" />Sem XML</button><button data-manual-id="conciliacao-nova" onClick={() => navigate('/conciliacao/nova')} className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white"><MedSyncIcon name="novo" size="sm" variant="green" />Nova</button></div></div></header>
      <main className="p-3 sm:p-6">
        <div className="mb-5 flex gap-3 overflow-x-auto pb-1 xl:grid xl:grid-cols-9 xl:overflow-visible">
          <StatCard title="Total" value={stats.total} icon={FileText} active={activeFilter === 'total'} onClick={() => statFilter('total', 'todas')} />
          <StatCard title="Pendentes" value={stats.pendentes} icon={Clock} active={activeFilter === 'pendentes'} onClick={() => statFilter('pendentes', 'pendentes')} />
          <StatCard title="Processadas" value={stats.processadas} icon={RefreshCw} active={activeFilter === 'processadas'} onClick={() => statFilter('processadas', 'processadas')} />
          <StatCard title="Finalizadas" value={stats.conciliadas} icon={CheckCircle} active={activeFilter === 'conciliadas'} onClick={() => statFilter('conciliadas', 'conciliadas')} />
          <StatCard title="Pagas" value={stats.pagas} icon={DollarSign} active={activeFilter === 'pagas'} onClick={() => statFilter('pagas', 'pagas')} />
          <StatCard title="Glosa" value={stats.comGlosa} icon={AlertCircle} active={activeFilter === 'com_glosa'} onClick={() => statFilter('com_glosa', 'com_glosa')} />
          <StatCard title="Recurso" value={stats.comRecurso} icon={FileWarning} active={activeFilter === 'com_recurso'} onClick={() => statFilter('com_recurso', 'com_recurso')} />
          <StatCard title="Tributos" value={stats.comTributos} icon={Receipt} active={activeFilter === 'com_tributos'} onClick={() => statFilter('com_tributos', 'com_tributos')} />
          <StatCard title="Canceladas" value={stats.canceladas} icon={X} active={activeFilter === 'canceladas'} onClick={() => statFilter('canceladas', 'canceladas')} />
        </div>

        {lotesClinicaAguardando.length > 0 && (
          <section className="mb-5 overflow-hidden rounded-2xl border border-violet-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-violet-100 bg-violet-50/70 p-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-bold text-slate-900">Clínica · aguardando apresentação</h2>
                  <span className="rounded-full bg-violet-100 px-2.5 py-1 text-xs font-bold text-violet-700">{lotesClinicaAguardando.length}</span>
                </div>
                <p className="mt-1 max-w-3xl text-xs leading-5 text-slate-600">
                  Lotes montados na Clínica que ainda não foram enviados/protocolados. Eles aparecem aqui para continuidade operacional, mas não entram nos totais de conciliação nem são tratados como recebimento antes da apresentação à operadora.
                </p>
              </div>
              <button type="button" onClick={() => navigate('/clinica/lotes-tiss')} className="inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-white px-3 py-2 text-sm font-semibold text-violet-700 hover:bg-violet-50">
                <MedSyncIcon name="guias_tiss" size="sm" variant="teal" />Abrir Lotes TISS
              </button>
            </div>
            <div className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-3">
              {lotesClinicaAguardando.map((lote) => (
                <button key={lote.id} type="button" onClick={() => navigate('/clinica/lotes-tiss')} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-left transition hover:border-violet-200 hover:bg-violet-50/50">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">Lote {lote.numero_lote || '—'}</p>
                      <p className="mt-1 truncate text-xs text-slate-500">{lote.convenios?.nome || 'Convênio'} · {lote.unidades?.nome || 'Unidade'}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold ${lote.xml_gerado_em ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                      {lote.xml_gerado_em ? 'XML pronto' : 'XML pendente'}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                    <div><p className="text-[10px] text-slate-400">Guias</p><p className="font-bold text-slate-800">{lote.quantidade_guias || 0}</p></div>
                    <div><p className="text-[10px] text-slate-400">Competência</p><p className="font-bold text-slate-800">{lote.competencia || '—'}</p></div>
                    <div><p className="text-[10px] text-slate-400">Valor</p><p className="font-bold text-slate-800">R$ {moeda(lote.valor_total)}</p></div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        <section data-manual-id="conciliacao-filtros" className="mb-4 rounded-xl border border-gray-100 bg-white p-4 shadow-sm"><div className="flex flex-wrap items-center gap-2"><div className="relative min-w-[240px] flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><input data-manual-id="conciliacao-busca" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Buscar lote, protocolo, unidade ou convênio" className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-3 text-sm" /></div><FilterDropdown label="Status" value={statusFilter} onChange={(value) => { setStatusFilter(value); setActiveFilter(value === 'todas' ? null : value) }} options={[['todas','Todas'],['pendentes','Pendentes'],['processadas','Processadas'],['conciliadas','Finalizadas'],['pagas','Pagas com evidência'],['com_glosa','Com glosa'],['com_recurso','Com recurso'],['com_tributos','Com tributos'],['canceladas','Canceladas']].map(([value,label]) => ({ value, label }))} /><FilterDropdown label="NF" value={notaFilter} onChange={setNotaFilter} options={[{value:'todas',label:'Todas NFs'},{value:'pendentes',label:'NF pendente'},{value:'anexadas',label:'NF anexada'}]} /><FilterDropdown label="Protocolo" value={protocoloFilter} onChange={setProtocoloFilter} options={[{value:'todas',label:'Todos protocolos'},{value:'pendentes',label:'Protocolo pendente'},{value:'anexados',label:'Protocolo anexado'}]} /><FilterDropdown label="Período" value={dateFilter} onChange={setDateFilter} options={[{value:'todos',label:'Todo período'},{value:'hoje',label:'Criadas hoje'},{value:'semana',label:'Últimos 7 dias'},{value:'mes',label:'Último mês'}]} /><button onClick={() => setAdvancedOpen((v) => !v)} className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm ${advancedOpen ? 'bg-sky-600 text-white' : 'bg-white'}`}><MedSyncIcon name="avancados" size="sm" />Avançados</button><button onClick={saveFilter} className="flex items-center gap-2 rounded-xl border px-3 py-2 text-sm"><MedSyncIcon name="salvar_filtro" size="sm" />Salvar filtro</button><div className="relative"><button onClick={() => setSavedFiltersOpen((v) => !v)} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm"><MedSyncIcon name="filtrar" size="sm" />Filtros salvos ({savedFilters.length})</button>{savedFiltersOpen && <div className="absolute right-0 z-50 mt-2 w-64 rounded-xl border bg-white py-2 shadow-lg">{savedFilters.length === 0 ? <p className="px-4 py-2 text-sm text-gray-500">Nenhum filtro salvo.</p> : savedFilters.map((item) => <div key={item.id} className="flex items-center gap-2 px-3 py-1"><button onClick={() => loadFilter(item)} className="flex-1 rounded-lg px-2 py-2 text-left text-sm hover:bg-gray-50">{item.nome}</button><button type="button" aria-label={`Excluir filtro salvo ${item.nome}`} title="Excluir filtro salvo" onClick={() => removeSavedFilter(item.id)} className="p-2 text-rose-600"><MedSyncIcon name="excluir" size="xs" variant="danger" /></button></div>)}</div>}</div><ColumnsMenu visible={visibleColumns} onToggle={(key) => setVisibleColumns((current) => ({ ...current, [key]: !current[key] }))} onReset={() => { setVisibleColumns(DEFAULT_VISIBLE_COLUMNS); setColumnWidths(DEFAULT_COLUMN_WIDTHS) }} /><button onClick={() => exportCsv(filteredRows)} className="flex items-center gap-2 rounded-xl border px-3 py-2 text-sm"><MedSyncIcon name="exportacoes" size="sm" />Exportar</button>{(searchTerm || statusFilter !== 'todas' || notaFilter !== 'todas' || protocoloFilter !== 'todas' || dateFilter !== 'todos' || Object.values(filters).some(Boolean)) && <button onClick={clearFilters} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm text-rose-600"><MedSyncIcon name="limpar" size="sm" variant="alert" />Limpar</button>}</div></section>
        {advancedOpen && <FiltrosAvancados filters={filters} onChange={(key, value) => setFilters((current) => ({ ...current, [key]: value }))} onClear={() => setFilters({})} />}

        <div data-manual-id="conciliacao-visualizacoes" className="mb-4 flex gap-2 overflow-x-auto">{[['table',List,'Tabela'],['kanban',LayoutGrid,'Kanban'],['calendar',Calendar,'Calendário'],['gantt',Layout,'Gantt'],['convenio',Users,'Convênio'],['timeline',GitBranch,'Timeline'],['heatmap',Thermometer,'Mapa de calor']].map(([mode, Icon, label]) => <button key={mode} onClick={() => setViewMode(mode)} className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm ${viewMode === mode ? 'bg-sky-600 text-white' : 'border bg-white text-gray-600'}`}><MedSyncIcon name={label} icon={Icon} size="sm" active={viewMode === mode} />{label}</button>)}</div>

        {viewMode === 'table' && <TableView rows={filteredRows} visibleColumns={visibleColumns} columnWidths={columnWidths} sortField={sortField} sortDirection={sortDirection} onSort={handleSort} onResize={(key, width) => setColumnWidths((current) => ({ ...current, [key]: Math.max(60, width) }))} page={page} itemsPerPage={itemsPerPage} onPage={setPage} onItemsPerPage={(value) => { setItemsPerPage(value); setPage(1); setSelectedRows(new Set()) }} selectedRows={selectedRows} onToggleRow={toggleRow} onTogglePage={togglePage} onRefresh={carregarConciliacoes} profile={profile} user={user} />}
        {viewMode === 'kanban' && <KanbanView rows={filteredRows} onOpen={setDetails} />}
        {viewMode === 'calendar' && <CalendarView rows={filteredRows} onOpen={setDetails} />}
        {viewMode === 'gantt' && <GanttView rows={filteredRows} onOpen={setDetails} />}
        {viewMode === 'convenio' && <VisaoPorConvenio rows={filteredRows} onOpen={setDetails} />}
        {viewMode === 'timeline' && <TimelineView rows={filteredRows} onOpen={setDetails} />}
        {viewMode === 'heatmap' && <HeatmapView rows={filteredRows} />}
      </main>

      {selectedRows.size > 0 && <div className="fixed bottom-5 left-1/2 z-50 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-2xl border bg-white p-3 shadow-2xl"><strong className="px-2 text-sm">{selectedRows.size} selecionada(s)</strong><button onClick={() => exportCsv(selected, 'selecionadas')} className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-3 py-2 text-sm text-white"><MedSyncIcon name="exportacoes" size="sm" />Exportar</button><button onClick={massProcess} className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-sm text-white"><MedSyncIcon name="processar" size="sm" variant="green" />Processar</button><button onClick={massCancel} className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-2 text-sm text-white"><MedSyncIcon name="cancelar" size="sm" variant="alert" />Cancelar</button><button onClick={batchObservation} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"><MedSyncIcon name="observacao" size="sm" />Observação</button><button onClick={massDelete} className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-3 py-2 text-sm text-white"><MedSyncIcon name="excluir" size="sm" variant="danger" />Excluir</button><button onClick={() => setSelectedRows(new Set())} aria-label="Limpar seleção" title="Limpar seleção" className="p-2"><MedSyncIcon name="fechar" size="sm" /></button></div>}

      {details && <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-3"><div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"><div className="flex items-center justify-between bg-sky-600 p-4 text-white"><h2 className="text-lg font-bold">Detalhes da conciliação</h2><div className="flex gap-2"><button onClick={() => { setAuditId(details.id); setDetails(null) }} className="rounded-lg p-1.5 hover:bg-white/20"><MedSyncIcon name="historico" size="sm" /></button><button onClick={() => setDetails(null)}><X className="h-5 w-5" /></button></div></div><div className="space-y-4 p-5"><div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">Pré-Nota</p><strong>{details.numero_lote || '-'}</strong></div><div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">Protocolo</p><strong>{details.protocolo || 'Pendente'}</strong></div><div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">Convênio</p><strong>{details.convenios?.nome || '-'}</strong></div><div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">Unidade</p><strong>{details.unidades?.nome || '-'}</strong></div></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><div><p className="text-xs text-gray-500">Cobrado</p><p className="font-bold">R$ {moeda(details.valor_cobrado)}</p></div><div><p className="text-xs text-gray-500">Recebido evidenciado</p><p className="font-bold text-emerald-700">R$ {moeda(valorPagoEvidenciado(details))}</p></div><div><p className="text-xs text-gray-500">Glosa</p><p className="font-bold text-rose-700">R$ {moeda(details.valor_glosa)}</p></div><div><p className="text-xs text-gray-500">Tributos</p><p className="font-bold text-amber-700">R$ {moeda(details.valor_tributos)}</p></div></div><div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">Previsão de pagamento</p><strong>{formatarDataLocal(details.data_pagamento)}</strong></div><div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">Pagamento real</p><strong className={temEvidenciaPagamento(details) ? 'text-emerald-700' : 'text-amber-700'}>{formatarDatasPagamento(details)}</strong></div></div>{!temEvidenciaPagamento(details) && numero(details.valor_pago) > 0 && <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">O campo valor_pago possui R$ {moeda(details.valor_pago)}, mas não existe evidência real persistida. O valor não foi contabilizado como recebido nesta página.</div>}<div className="flex flex-wrap items-center gap-2"><StatusBadge status={details.status} />{temNotaFiscal(details) ? <span className="rounded-full bg-emerald-100 px-2 py-1 text-xs text-emerald-700">NF anexada</span> : <span className="rounded-full bg-amber-100 px-2 py-1 text-xs text-amber-700">NF pendente</span>}{temProtocolo(details) ? <span className="rounded-full bg-emerald-100 px-2 py-1 text-xs text-emerald-700">Protocolo real</span> : <span className="rounded-full bg-purple-100 px-2 py-1 text-xs text-purple-700">Protocolo pendente</span>}</div><div className="flex justify-end gap-2 border-t pt-4"><button onClick={() => navigate(`/conciliacao/detalhes/${details.id}`)} className="rounded-xl bg-sky-600 px-4 py-2 text-sm text-white">Abrir página completa</button><button onClick={() => setDetails(null)} className="rounded-xl border px-4 py-2 text-sm">Fechar</button></div></div></div></div>}
      <LogAuditoria open={Boolean(auditId)} conciliacaoId={auditId} onClose={() => setAuditId(null)} />
    </div>
  )
}
