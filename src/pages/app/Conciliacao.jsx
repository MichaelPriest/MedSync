import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import {  
  FileText, Search, Filter, ChevronDown, ChevronRight, ChevronUp,
  Eye, Edit, Trash2, Download, CheckCircle, Clock,
  AlertCircle, DollarSign, Calendar, X,
  ChevronLeft, ChevronRight as ChevronRightIcon, RefreshCw,
  Plus, FileWarning, Check, Receipt, Hash, List, PieChart,
  FileCode, Upload, RefreshCw as RecursosIcon, HelpCircle,
  TrendingUp, TrendingDown, Grid, LayoutGrid, AlertTriangle,
  Info, Bell, Columns, Layout, Archive, Loader,
  Palette, Lightbulb, Sparkles, Shield, Zap
} from 'lucide-react'

// =============================================
// FUNÇÃO AUXILIAR: formatar data sem fuso horário
// =============================================
const formatarDataLocal = (dataString) => {
  if (!dataString) return '-'
  // Se for string no formato YYYY-MM-DD
  if (typeof dataString === 'string' && dataString.match(/^\d{4}-\d{2}-\d{2}/)) {
    const [ano, mes, dia] = dataString.split('T')[0].split('-')
    return `${dia}/${mes}/${ano}`
  }
  // Fallback
  try {
    const data = new Date(dataString)
    if (isNaN(data.getTime())) return '-'
    return data.toLocaleDateString('pt-BR')
  } catch {
    return '-'
  }
}

// =============================================
// FUNÇÕES AUXILIARES: Verificar Nota e Protocolo
// =============================================
const temNotaFiscal = (conciliacao) => {
  const notaFiscal = conciliacao.metadata?.nota_fiscal
  if (!notaFiscal) return false
  
  const temNumero = notaFiscal.numero && notaFiscal.numero.toString().trim() !== '' && notaFiscal.numero !== '0'
  const temUrl = notaFiscal.url_arquivo && notaFiscal.url_arquivo.toString().trim() !== ''
  const temDataEmissao = notaFiscal.data_emissao && notaFiscal.data_emissao !== ''
  
  return temNumero || temUrl || temDataEmissao
}

const temProtocolo = (conciliacao) => {
  return conciliacao.protocolo && conciliacao.protocolo.toString().trim() !== ''
}

// =============================================
// CONSTANTES
// =============================================
const STORAGE_KEYS = {
  VIEW_MODE: 'conciliacao_view_mode',
  VISIBLE_COLUMNS: 'conciliacao_visible_columns',
  COLUMN_WIDTHS: 'conciliacao_column_widths',
  SORT_FIELD: 'conciliacao_sort_field',
  SORT_DIRECTION: 'conciliacao_sort_direction'
}

const DEFAULT_VISIBLE_COLUMNS = {
  id: true, pre_nota: true, convenio: true, valor: true,
  apresentacao: true, previsao: true, competencia: true,
  status: true, unidade: true, acoes: true
}

const DEFAULT_COLUMN_WIDTHS = {
  id: 80, pre_nota: 120, convenio: 150, valor: 120,
  apresentacao: 100, previsao: 100, competencia: 100,
  status: 100, unidade: 150, acoes: 120
}

const COLUMNS = [
  { key: 'id', label: 'ID', width: 80 },
  { key: 'pre_nota', label: 'Pré-Nota', width: 120 },
  { key: 'convenio', label: 'Convênio', width: 150 },
  { key: 'valor', label: 'Valor', width: 120 },
  { key: 'apresentacao', label: 'Apresentação', width: 100 },
  { key: 'previsao', label: 'Previsão', width: 100 },
  { key: 'competencia', label: 'Competência', width: 100 },
  { key: 'status', label: 'Status', width: 100 },
  { key: 'unidade', label: 'Unidade', width: 150 },
  { key: 'acoes', label: 'Ações', width: 120 }
]

// =============================================
// COMPONENTES REUTILIZÁVEIS MODERNOS
// =============================================

const Tooltip = ({ children, content }) => {
  const [show, setShow] = useState(false)
  return (
    <div className="relative inline-block">
      <span onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)} className="cursor-help">
        {children}
      </span>
      {show && (
        <div className="absolute z-50 px-3 py-2 text-xs text-white bg-gray-900 rounded-lg shadow-lg -top-2 left-full ml-2 backdrop-blur-sm whitespace-nowrap">
          {content}
          <div className="absolute w-2 h-2 bg-gray-900 transform rotate-45 -left-1 top-3"></div>
        </div>
      )}
    </div>
  )
}

const StatusBadge = ({ status }) => {
  const config = {
    conciliada: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    pendente: 'bg-amber-100 text-amber-700 border-amber-200',
    processada: 'bg-sky-100 text-sky-700 border-sky-200',
    cancelada: 'bg-rose-100 text-rose-700 border-rose-200'
  }
  const labels = { conciliada: 'Conciliada', pendente: 'Pendente', processada: 'Processada', cancelada: 'Cancelada' }
  return (
    <span className={`px-2.5 py-1 rounded-full text-xs font-medium border ${config[status] || 'bg-gray-100 text-gray-600 border-gray-200'}`}>
      {labels[status] || status}
    </span>
  )
}

const FilterDropdown = ({ options, value, onChange, label, icon: Icon, count }) => {
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef(null)
  
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setIsOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])
  
  const selected = options.find(o => o.value === value)
  
  return (
    <div className="relative" ref={dropdownRef}>
      <button onClick={() => setIsOpen(!isOpen)} className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 text-gray-700 text-sm transition shadow-sm">
        {Icon && <Icon className="w-4 h-4 text-gray-400" />}
        <Filter className="w-4 h-4 text-gray-400" />
        <span>{selected?.label || label || 'Filtrar'}</span>
        {count !== undefined && count > 0 && (
          <span className="px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded-full text-xs">{count}</span>
        )}
        <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {isOpen && (
        <div className="absolute left-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-gray-100 py-2 z-50">
          {options.map((o) => (
            <button key={o.value} onClick={() => { onChange(o.value); setIsOpen(false) }} className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 text-gray-700 flex items-center justify-between transition">
              {o.label}
              {value === o.value && <Check className="w-4 h-4 text-sky-500" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

const StatCard = ({ title, value, icon: Icon, color, onClick, active, subtitle }) => {
  const gradients = {
    blue: 'from-sky-500 to-indigo-500',
    green: 'from-emerald-500 to-teal-500',
    yellow: 'from-amber-500 to-orange-500',
    red: 'from-rose-500 to-red-500',
    orange: 'from-orange-500 to-amber-500',
    purple: 'from-purple-500 to-indigo-500',
    teal: 'from-teal-500 to-emerald-500'
  }
  
  const gradient = gradients[color] || gradients.blue
  
  return (
    <div 
      className={`bg-white rounded-xl border border-gray-100 p-4 cursor-pointer transition-all duration-200 hover:shadow-lg ${active ? 'ring-2 ring-sky-500 shadow-md' : ''}`} 
      onClick={onClick}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">{title}</p>
          <p className={`text-2xl font-bold mt-1 ${active ? `bg-gradient-to-r ${gradient} bg-clip-text text-transparent` : 'text-gray-900'}`}>{value}</p>
          {subtitle && <p className="text-xs text-gray-400 mt-1">{subtitle}</p>}
        </div>
        <div className={`p-3 rounded-xl bg-gradient-to-r ${gradient} shadow-md`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
      </div>
    </div>
  )
}

// =============================================
// ACTION BUTTONS MODERNOS
// =============================================
const ActionButtons = ({ conciliacao, onRefresh, profile, onViewDetails }) => {
  const [recursoRecebido, setRecursoRecebido] = useState(false)
  const [hasGlosa, setHasGlosa] = useState(false)
  const [hasRecurso, setHasRecurso] = useState(false)
  const [podeFinalizar, setPodeFinalizar] = useState(false)
  const [loading, setLoading] = useState(true)
  const [showQuickView, setShowQuickView] = useState(false)
  const navigate = useNavigate()

  const { id, valor_pago = 0, valor_glosa = 0, protocolo, arquivo_xml_url, metadata = {}, status } = conciliacao
  const nota_fiscal = temNotaFiscal(conciliacao)
  const recebido = valor_pago > 0
  const isConciliada = status === 'conciliada'

  useEffect(() => {
    if (id) {
      verificarDadosRelacionados()
      verificarPodeFinalizar()
    }
  }, [id])

  const verificarDadosRelacionados = async () => {
    setLoading(true)
    try {
      const { data: glosas } = await supabase.from('glosas').select('id, status').eq('conciliacao_id', id)
      const existeGlosa = glosas && glosas.length > 0
      setHasGlosa(existeGlosa)
      
      const { data: recursos } = await supabase.from('recursos').select('id, status').eq('conciliacao_id', id)
      const listaRecursos = recursos || []
      const recursosEmAberto = ['aberto', 'em_analise', 'parcialmente_deferido']
      const possuiRecursoPendente = listaRecursos.some(r => recursosEmAberto.includes(r.status))
      const existeRecurso = listaRecursos.length > 0
      setHasRecurso(existeRecurso)
      setRecursoRecebido(existeRecurso && !possuiRecursoPendente)
    } catch (error) { console.error('Erro:', error) } finally { setLoading(false) }
  }

  const verificarPodeFinalizar = async () => {
    if (!recebido) { setPodeFinalizar(false); return }
    try {
      const { data: glosasPendentes } = await supabase.from('glosas').select('id').eq('conciliacao_id', id).in('status', ['pendente', 'em_recurso'])
      const { data: recursosData } = await supabase.from('recursos').select('id, status').eq('conciliacao_id', id)
      const recursosPendentes = recursosData?.filter(r => ['aberto', 'em_analise', 'parcialmente_deferido'].includes(r.status)) || []
      setPodeFinalizar(!(glosasPendentes?.length > 0) && !(recursosPendentes.length > 0))
    } catch (error) { setPodeFinalizar(false) }
  }

  const handleFinalizar = async () => {
    if (!podeFinalizar) { notify.error('Não é possível finalizar: Existem glosas ou recursos pendentes'); return }
    if (!confirm('Confirmar finalização?')) return
    try { await supabase.from('conciliacoes').update({ status: 'conciliada' }).eq('id', id); notify.success('Conciliação finalizada!'); onRefresh() } 
    catch (error) { notify.error('Erro ao finalizar') }
  }

  const handleDelete = async () => {
    if (isConciliada) { notify.error('Não é possível excluir uma conciliação já finalizada'); return }
    if (!confirm('Excluir conciliação?')) return
    try { await supabase.from('conciliacoes').delete().eq('id', id); onRefresh() } 
    catch (error) { notify.error('Erro ao excluir') }
  }

  const isAdmin = profile?.role === 'admin_grupo' || profile?.role === 'financeiro'
  const getButtonClass = (ativo, corAtivo, corRegistrado, corDesabilitado = 'text-gray-300', registrado = false) => {
    if (registrado) return `${corRegistrado} opacity-40 saturate-50`
    if (ativo) return corAtivo
    return `${corDesabilitado} opacity-50 cursor-not-allowed`
  }

  if (loading) return <div className="w-5 h-5 border-2 border-sky-500 border-t-transparent rounded-full animate-spin"></div>

  const buttonBase = "p-1.5 rounded-lg transition-all duration-200 hover:scale-110"

  return (
    <div className="flex items-center gap-1 relative flex-wrap">
      <Tooltip content="Visualizar detalhes">
        <button onClick={() => navigate(`/conciliacao/detalhes/${id}`)} className={`${buttonBase} text-sky-600 hover:bg-sky-50`}>
          <Eye className="w-4 h-4" />
        </button>
      </Tooltip>
      
      {/* Quick View */}
      <div className="relative">
        <Tooltip content="Visualização rápida">
          <button 
            onMouseEnter={() => setShowQuickView(true)} 
            onMouseLeave={() => setShowQuickView(false)} 
            className={`${buttonBase} text-gray-500 hover:bg-gray-100`}
          >
            <Info className="w-4 h-4" />
          </button>
        </Tooltip>
        
        {showQuickView && (
          <div 
            onMouseEnter={() => setShowQuickView(true)} 
            onMouseLeave={() => setShowQuickView(false)} 
            className="fixed z-50 bg-white rounded-xl shadow-2xl p-5 w-96 border border-gray-100"
            style={{
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              maxHeight: '80vh',
              overflowY: 'auto'
            }}
          >
            <div className="flex justify-between items-center mb-4 sticky top-0 bg-white pb-3 border-b">
              <h4 className="font-bold text-lg text-gray-900">Prévia Rápida</h4>
              <button onClick={() => setShowQuickView(false)} className="p-1 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <div className="space-y-4 text-sm">
              <div className="bg-gray-50 p-4 rounded-xl">
                <p className="text-xs text-gray-500 uppercase tracking-wide mb-3">Informações Gerais</p>
                <div className="space-y-2">
                  <div className="flex justify-between"><span className="text-gray-500">Pré-Nota:</span><span className="font-medium text-gray-900">{conciliacao.numero_lote || 'N/A'}</span></div>
                  <div className="flex justify-between"><span className="text-gray-500">Convênio:</span><span className="font-medium text-gray-900">{conciliacao.convenios?.nome || 'N/A'}</span></div>
                  <div className="flex justify-between"><span className="text-gray-500">Unidade:</span><span className="font-medium text-gray-900">{conciliacao.unidades?.nome || 'N/A'}</span></div>
                </div>
              </div>
              
              <div className="bg-gradient-to-r from-sky-50 to-indigo-50 p-4 rounded-xl">
                <p className="text-xs text-gray-500 uppercase tracking-wide mb-3">Valores</p>
                <div className="space-y-2">
                  <div className="flex justify-between"><span className="text-gray-500">Valor Cobrado:</span><span className="font-bold text-sky-600">R$ {(conciliacao.valor_cobrado || 0).toLocaleString('pt-BR')}</span></div>
                  <div className="flex justify-between"><span className="text-gray-500">Valor Pago:</span><span className="font-medium text-emerald-600">R$ {(conciliacao.valor_pago || 0).toLocaleString('pt-BR')}</span></div>
                  <div className="flex justify-between"><span className="text-gray-500">Valor Glosa:</span><span className="font-medium text-rose-600">R$ {(conciliacao.valor_glosa || 0).toLocaleString('pt-BR')}</span></div>
                  <div className="flex justify-between"><span className="text-gray-500">Valor Recurso:</span><span className="font-medium text-purple-600">R$ {(conciliacao.valor_recurso || 0).toLocaleString('pt-BR')}</span></div>
                </div>
              </div>
              
              <div className="flex flex-wrap justify-between items-center gap-2">
                <span className="text-gray-500">Status:</span>
                <StatusBadge status={conciliacao.status} />
                {!temNotaFiscal(conciliacao) && (
                  <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">Sem NF</span>
                )}
                {!temProtocolo(conciliacao) && (
                  <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">Sem Protocolo</span>
                )}
              </div>
              
              <button 
                onClick={() => { setShowQuickView(false); onViewDetails && onViewDetails(conciliacao) }} 
                className="w-full px-4 py-2.5 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl hover:from-sky-600 hover:to-indigo-600 transition font-medium shadow-md"
              >
                Ver Detalhes Completos
              </button>
            </div>
          </div>
        )}
      </div>

      <Tooltip content={recebido ? 'Recebimento já registrado' : 'Registrar recebimento'}>
        <button onClick={() => navigate(`/conciliacao/recebimento/${id}`)} className={`${buttonBase} ${getButtonClass(!recebido, 'text-emerald-600 hover:bg-emerald-50', 'text-emerald-600 bg-emerald-50', 'text-gray-300', recebido)}`}>
          <DollarSign className="w-4 h-4" />
        </button>
      </Tooltip>
      
      <Tooltip content={!recebido ? '⚠️ Registrar recebimento primeiro' : 'Glosas'}>
        <button onClick={() => { if (!recebido) return notify.error('Registre o recebimento antes'); navigate(`/conciliacao/glosas/${id}`) }} className={`${buttonBase} ${getButtonClass(recebido, 'text-amber-600 hover:bg-amber-50', 'text-emerald-600 bg-emerald-50', 'text-gray-300', hasGlosa || hasRecurso)}`}>
          <FileText className="w-4 h-4" />
        </button>
      </Tooltip>
      
      <Tooltip content={!hasGlosa ? '⚠️ Registrar glosa primeiro' : 'Recursos'}>
        <button onClick={() => { if (!hasGlosa) return notify.error('Registre uma glosa antes'); navigate(`/conciliacao/recursos/${id}`) }} className={`${buttonBase} ${getButtonClass(hasGlosa, 'text-orange-600 hover:bg-orange-50', 'text-emerald-600 bg-emerald-50', 'text-gray-300', hasRecurso)}`}>
          <RecursosIcon className="w-4 h-4" />
        </button>
      </Tooltip>
      
      <Tooltip content={!hasRecurso ? 'Nenhum recurso' : 'Pagamento do recurso'}>
        <button onClick={() => { if (!hasRecurso) return notify.error('Nenhum recurso registrado'); navigate(`/conciliacao/recebimento-recurso/${id}`) }} className={`${buttonBase} ${getButtonClass(hasRecurso, 'text-emerald-600 hover:bg-emerald-50', 'text-emerald-600 bg-emerald-50', 'text-gray-300', recursoRecebido)}`}>
          <CheckCircle className="w-4 h-4" />
        </button>
      </Tooltip>
      
      <Tooltip content={nota_fiscal ? 'Nota fiscal já adicionada' : 'Adicionar nota fiscal'}>
        <button onClick={() => navigate(`/conciliacao/upload-nota-fiscal/${id}`)} className={`${buttonBase} ${getButtonClass(!nota_fiscal, 'text-sky-600 hover:bg-sky-50', 'text-sky-600 bg-sky-50', 'text-gray-300', nota_fiscal)}`}>
          <Receipt className="w-4 h-4" />
        </button>
      </Tooltip>
      
      <Tooltip content={temProtocolo(conciliacao) ? 'Protocolo já adicionado' : 'Adicionar protocolo'}>
        <button onClick={() => navigate(`/conciliacao/upload-protocolo/${id}`)} className={`${buttonBase} ${getButtonClass(!temProtocolo(conciliacao), 'text-purple-600 hover:bg-purple-50', 'text-purple-600 bg-purple-50', 'text-gray-300', temProtocolo(conciliacao))}`}>
          <Hash className="w-4 h-4" />
        </button>
      </Tooltip>
      
      <Tooltip content={arquivo_xml_url ? 'XML já enviado' : 'Upload XML'}>
        <button onClick={() => navigate(`/conciliacao/upload-xml/${id}`)} className={`${buttonBase} ${getButtonClass(!arquivo_xml_url, 'text-indigo-600 hover:bg-indigo-50', 'text-indigo-600 bg-indigo-50', 'text-gray-300', Boolean(arquivo_xml_url))}`}>
          <FileCode className="w-4 h-4" />
        </button>
      </Tooltip>
      
      {isAdmin && (
        <Tooltip content={isConciliada ? 'Finalizada' : !recebido ? 'Registre o recebimento' : !podeFinalizar ? 'Pendências' : 'Finalizar'}>
          <button onClick={() => !isConciliada && podeFinalizar && handleFinalizar()} disabled={isConciliada || !podeFinalizar} className={`${buttonBase} ${getButtonClass(!isConciliada && podeFinalizar, 'text-emerald-600 hover:bg-emerald-50', isConciliada ? 'text-gray-300' : 'text-emerald-300')}`}>
            <CheckCircle className="w-4 h-4" />
          </button>
        </Tooltip>
      )}
      
      <Tooltip content="Listar conciliações associadas">
        <button onClick={() => navigate(`/conciliacao/listar/${id}`)} className={`${buttonBase} text-sky-600 hover:bg-sky-50`}>
          <List className="w-4 h-4" />
        </button>
      </Tooltip>
      
      <Tooltip content="Ver resumo estatístico">
        <button onClick={() => navigate(`/conciliacao/resumo/${id}`)} className={`${buttonBase} text-sky-600 hover:bg-sky-50`}>
          <PieChart className="w-4 h-4" />
        </button>
      </Tooltip>
      
      {isAdmin && (
        <>
          <Tooltip content={isConciliada ? 'Finalizada' : 'Editar'}>
            <button onClick={() => !isConciliada && navigate(`/conciliacao/editar/${id}`)} disabled={isConciliada} className={`${buttonBase} ${getButtonClass(!isConciliada, 'text-amber-600 hover:bg-amber-50', 'text-gray-300')}`}>
              <Edit className="w-4 h-4" />
            </button>
          </Tooltip>
          <Tooltip content={isConciliada ? 'Finalizada' : 'Excluir'}>
            <button onClick={() => !isConciliada && handleDelete()} disabled={isConciliada} className={`${buttonBase} ${getButtonClass(!isConciliada, 'text-rose-600 hover:bg-rose-50', 'text-gray-300')}`}>
              <Trash2 className="w-4 h-4" />
            </button>
          </Tooltip>
        </>
      )}
    </div>
  )
}

// =============================================
// VISUALIZAÇÃO: Tabela Moderna
// =============================================
const TableView = ({ conciliacoes, columns, visibleColumns, columnWidths, sortField, sortDirection, onSort, onResizeColumn, onViewDetails, onRefresh, profile, selectedRows, onSelectRow, onSelectAll, selectAll, pagination, onPageChange, onItemsPerPageChange }) => {
  const renderSortIcon = (field) => {
    if (sortField !== field) return null
    return sortDirection === 'asc' ? <ChevronDown className="w-3 h-3 ml-1" /> : <ChevronUp className="w-3 h-3 ml-1" />
  }

  const startIndex = (pagination.current - 1) * pagination.itemsPerPage
  const paginatedData = conciliacoes.slice(startIndex, startIndex + pagination.itemsPerPage)
  const totalPages = Math.ceil(conciliacoes.length / pagination.itemsPerPage)

  return (
    <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
      <div className="overflow-x-auto" style={{ maxHeight: 'calc(100vh - 280px)' }}>
        <table className="w-full">
          <thead className="bg-gray-50 border-b border-gray-100">
            <tr>
              <th className="w-8 py-3 px-3">
                <input type="checkbox" checked={selectAll && paginatedData.length > 0} onChange={onSelectAll} className="w-4 h-4 rounded border-gray-300 text-sky-600 focus:ring-sky-500" />
              </th>
              {columns.filter(col => visibleColumns[col.key]).map(col => (
                <th key={col.key} className="text-left py-3 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider cursor-pointer hover:text-gray-700 group relative" style={{ width: columnWidths[col.key] }} onClick={() => col.key !== 'acoes' && onSort(col.key)}>
                  <div className="flex items-center gap-1">
                    {col.label}
                    {col.key !== 'acoes' && renderSortIcon(col.key)}
                    {col.key !== 'acoes' && (
                      <div className="w-1 h-6 bg-gray-300 absolute right-0 top-1/2 transform -translate-y-1/2 cursor-col-resize opacity-0 group-hover:opacity-100 transition"
                        onMouseDown={(e) => {
                          e.preventDefault()
                          const startX = e.clientX
                          const startWidth = columnWidths[col.key]
                          const onMouseMove = (moveEvent) => onResizeColumn(col.key, startWidth + (moveEvent.clientX - startX))
                          const onMouseUp = () => { document.removeEventListener('mousemove', onMouseMove); document.removeEventListener('mouseup', onMouseUp) }
                          document.addEventListener('mousemove', onMouseMove); document.addEventListener('mouseup', onMouseUp)
                        }}
                      />
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {paginatedData.length === 0 ? (
              <tr>
                <td colSpan={columns.filter(c => visibleColumns[c.key]).length + 1} className="text-center py-12 text-gray-500">
                  <div className="flex flex-col items-center gap-2">
                    <FileText className="w-12 h-12 text-gray-300" />
                    <p>Nenhuma conciliação encontrada</p>
                  </div>
                 </td>
               </tr>
            ) : (
              paginatedData.map((conc) => (
                <tr key={conc.id} className="hover:bg-gray-50 transition-colors">
                  <td className="py-3 px-3">
                    <input type="checkbox" checked={selectedRows.has(conc.id)} onChange={() => onSelectRow(conc.id)} className="w-4 h-4 rounded border-gray-300 text-sky-600 focus:ring-sky-500" />
                  </td>
                  {visibleColumns.id && <td className="py-3 px-3 text-xs font-mono text-gray-500">{conc.id?.substring(0, 8)}...</td>}
                  {visibleColumns.pre_nota && <td className="py-3 px-3 text-sm font-medium text-gray-900">{conc.numero_lote || '-'}</td>}
                  {visibleColumns.convenio && <td className="py-3 px-3 text-sm text-gray-600">{conc.convenios?.nome || '-'}</td>}
                  {visibleColumns.valor && <td className="py-3 px-3 text-sm text-right font-semibold text-gray-900">R$ {(conc.valor_cobrado || 0).toLocaleString('pt-BR')}</td>}
                  {visibleColumns.apresentacao && <td className="py-3 px-3 text-sm text-gray-500">{formatarDataLocal(conc.data_processamento)}</td>}
                  {visibleColumns.previsao && <td className="py-3 px-3 text-sm text-gray-500">{formatarDataLocal(conc.data_pagamento)}</td>}
                  {visibleColumns.competencia && <td className="py-3 px-3 text-sm text-gray-500">{formatarDataLocal(conc.data_competencia)}</td>}
                  {visibleColumns.status && (
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1 flex-wrap">
                        <StatusBadge status={conc.status} />
                        {!temNotaFiscal(conc) && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded-full text-[10px] font-medium">
                            <Receipt className="w-2.5 h-2.5" /> NF
                          </span>
                        )}
                        {!temProtocolo(conc) && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-purple-100 text-purple-700 rounded-full text-[10px] font-medium">
                            <Hash className="w-2.5 h-2.5" /> Prot
                          </span>
                        )}
                      </div>
                    </td>
                  )}
                  {visibleColumns.unidade && <td className="py-3 px-3 text-sm text-gray-600">{conc.unidades?.nome || '-'}</td>}
                  {visibleColumns.acoes && <td className="py-3 px-3"><ActionButtons conciliacao={conc} onRefresh={onRefresh} profile={profile} onViewDetails={onViewDetails} /></td>}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {conciliacoes.length > 0 && (
        <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 bg-gray-50">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <span>Mostrar</span>
            <select value={pagination.itemsPerPage} onChange={(e) => onItemsPerPageChange(Number(e.target.value))} className="px-2 py-1 border border-gray-200 rounded-lg bg-white text-gray-700 text-sm">
              <option value={10}>10</option><option value={25}>25</option><option value={50}>50</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => onPageChange(pagination.current - 1)} disabled={pagination.current === 1} className="p-2 border border-gray-200 rounded-lg disabled:opacity-50 hover:bg-white transition">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm text-gray-700">{pagination.current} / {totalPages || 1}</span>
            <button onClick={() => onPageChange(pagination.current + 1)} disabled={pagination.current === totalPages} className="p-2 border border-gray-200 rounded-lg disabled:opacity-50 hover:bg-white transition">
              <ChevronRightIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// VISUALIZAÇÃO: Kanban Moderno
// =============================================
const KanbanView = ({ conciliacoes, onViewDetails, onRefresh, profile }) => {
  const groups = {
    pendente: conciliacoes.filter(c => c.status === 'pendente'),
    processada: conciliacoes.filter(c => c.status === 'processada'),
    conciliada: conciliacoes.filter(c => c.status === 'conciliada'),
    cancelada: conciliacoes.filter(c => c.status === 'cancelada')
  }
  const config = { 
    pendente: { title: 'Pendentes', bg: 'bg-amber-50', border: 'border-amber-200', header: 'from-amber-500 to-orange-500' }, 
    processada: { title: 'Processadas', bg: 'bg-sky-50', border: 'border-sky-200', header: 'from-sky-500 to-indigo-500' }, 
    conciliada: { title: 'Conciliadas', bg: 'bg-emerald-50', border: 'border-emerald-200', header: 'from-emerald-500 to-teal-500' }, 
    cancelada: { title: 'Canceladas', bg: 'bg-rose-50', border: 'border-rose-200', header: 'from-rose-500 to-red-500' } 
  }
  
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
      {Object.entries(groups).map(([status, items]) => (
        <div key={status} className={`rounded-xl border ${config[status].border} ${config[status].bg} overflow-hidden shadow-sm`}>
          <div className={`p-3 bg-gradient-to-r ${config[status].header}`}>
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-white">{config[status].title}</h3>
              <span className="px-2.5 py-1 bg-white/20 backdrop-blur-sm rounded-full text-xs font-medium text-white">{items.length}</span>
            </div>
          </div>
          <div className="p-3 space-y-2 max-h-[70vh] overflow-y-auto">
            {items.map(conc => (
              <div key={conc.id} className="bg-white rounded-xl p-3 shadow-sm border border-gray-100 hover:shadow-md transition-all cursor-pointer" onClick={() => onViewDetails(conc)}>
                <p className="font-semibold text-sm text-gray-900">{conc.numero_lote || 'Sem número'}</p>
                <p className="text-xs text-gray-500 mt-1">{conc.convenios?.nome}</p>
                <p className="text-sm font-bold mt-2 text-gray-900">R$ {conc.valor_cobrado?.toLocaleString('pt-BR')}</p>
                <div className="flex gap-1 mt-2 flex-wrap">
                  {!temNotaFiscal(conc) && (
                    <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full">Sem NF</span>
                  )}
                  {!temProtocolo(conc) && (
                    <span className="text-[10px] bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded-full">Sem Protocolo</span>
                  )}
                </div>
                <div className="mt-3 pt-2 border-t border-gray-100">
                  <ActionButtons conciliacao={conc} onRefresh={onRefresh} profile={profile} onViewDetails={onViewDetails} />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

// =============================================
// VISUALIZAÇÃO: Calendário (MODERNIZADO)
// =============================================
const CalendarView = ({ conciliacoes, onViewDetails }) => {
  const [currentDate, setCurrentDate] = useState(new Date())
  const monthNames = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
  const weekDays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
  
  const getDaysInMonth = (date) => {
    const year = date.getFullYear(), month = date.getMonth()
    const firstDay = new Date(year, month, 1)
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    return { daysInMonth, startingDayOfWeek: firstDay.getDay() }
  }
  
  const getConciliacoesByDate = (date) => {
    const dateStr = date.toISOString().split('T')[0]
    return conciliacoes.filter(c => c.data_processamento === dateStr || c.data_pagamento === dateStr)
  }
  
  const { daysInMonth, startingDayOfWeek } = getDaysInMonth(currentDate)
  
  const getStatusColor = (status) => {
    const colors = {
      conciliada: 'bg-emerald-500',
      pendente: 'bg-amber-500',
      processada: 'bg-sky-500',
      cancelada: 'bg-rose-500'
    }
    return colors[status] || 'bg-gray-500'
  }
  
  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
      <div className="flex items-center justify-between mb-5">
        <h3 className="font-semibold text-lg text-gray-900">{monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}</h3>
        <div className="flex gap-2">
          <button onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))} className="p-2 border border-gray-200 rounded-xl hover:bg-gray-50 transition shadow-sm">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button onClick={() => setCurrentDate(new Date())} className="px-3 py-2 text-sm bg-gray-100 rounded-xl hover:bg-gray-200 transition">
            Hoje
          </button>
          <button onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))} className="p-2 border border-gray-200 rounded-xl hover:bg-gray-50 transition shadow-sm">
            <ChevronRightIcon className="w-4 h-4" />
          </button>
        </div>
      </div>
      
      <div className="grid grid-cols-7 gap-2 mb-3">
        {weekDays.map(day => (
          <div key={day} className="text-center text-xs font-semibold text-gray-500 py-2 uppercase tracking-wide">
            {day}
          </div>
        ))}
      </div>
      
      <div className="grid grid-cols-7 gap-2">
        {Array.from({ length: startingDayOfWeek }).map((_, i) => (
          <div key={`empty-${i}`} className="h-28 bg-gray-50 rounded-xl border border-gray-100"></div>
        ))}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), i + 1)
          const concs = getConciliacoesByDate(date)
          const isToday = new Date().toDateString() === date.toDateString()
          const valorTotalDia = concs.reduce((sum, c) => sum + (c.valor_cobrado || 0), 0)
          
          return (
            <div 
              key={i} 
              className={`h-28 border rounded-xl p-2 cursor-pointer transition-all hover:shadow-md ${isToday ? 'bg-gradient-to-r from-sky-50 to-indigo-50 border-sky-300' : 'bg-white border-gray-100'}`} 
              onClick={() => concs.length === 1 && onViewDetails(concs[0])}
            >
              <div className="flex justify-between items-start">
                <span className={`text-sm font-semibold ${isToday ? 'text-sky-600' : 'text-gray-700'}`}>{i + 1}</span>
                {concs.length > 0 && (
                  <span className="px-2 py-0.5 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-full text-xs font-medium shadow-sm">
                    {concs.length}
                  </span>
                )}
              </div>
              <div className="mt-2 space-y-1">
                {concs.slice(0, 2).map(conc => (
                  <div 
                    key={conc.id} 
                    className="text-xs truncate hover:underline flex items-center gap-1"
                    onClick={(e) => { e.stopPropagation(); onViewDetails(conc) }}
                  >
                    <div className={`w-1.5 h-1.5 rounded-full ${getStatusColor(conc.status)}`}></div>
                    <span className="text-gray-600">{conc.numero_lote?.substring(0, 12)}...</span>
                  </div>
                ))}
                {concs.length > 2 && (
                  <div className="text-xs text-gray-400 text-center mt-1">
                    +{concs.length - 2} outras
                  </div>
                )}
                {concs.length > 0 && valorTotalDia > 0 && (
                  <div className="text-xs font-semibold text-emerald-600 mt-1 text-right">
                    R$ {valorTotalDia.toLocaleString('pt-BR')}
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
      
      {/* Legenda de Status */}
      <div className="mt-5 pt-4 border-t border-gray-100 flex flex-wrap gap-4">
        <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-emerald-500"></div><span className="text-xs text-gray-600">Conciliada</span></div>
        <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-amber-500"></div><span className="text-xs text-gray-600">Pendente</span></div>
        <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-sky-500"></div><span className="text-xs text-gray-600">Processada</span></div>
        <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-rose-500"></div><span className="text-xs text-gray-600">Cancelada</span></div>
      </div>
    </div>
  )
}

// =============================================
// VISUALIZAÇÃO: Gantt Moderno
// =============================================
const GanttView = ({ conciliacoes, onViewDetails }) => {
  const [zoom, setZoom] = useState(7)
  const dates = conciliacoes.map(c => c.data_pagamento).filter(Boolean)
  const minDate = dates.length ? new Date(Math.min(...dates.map(d => new Date(d)))) : new Date()
  const maxDate = dates.length ? new Date(Math.max(...dates.map(d => new Date(d)))) : new Date()
  const totalDays = Math.ceil((maxDate - minDate) / (1000 * 60 * 60 * 24)) + 30
  const columns = Math.ceil(totalDays / zoom)
  
  const columnDates = []
  for (let i = 0; i <= columns; i++) { 
    const date = new Date(minDate); 
    date.setDate(minDate.getDate() + (i * zoom)); 
    columnDates.push(date) 
  }
  
  const getPosition = (date) => {
    if (!date) return { left: 0, width: 0 }
    const diffDays = Math.ceil((new Date(date) - minDate) / (1000 * 60 * 60 * 24))
    return { left: Math.max(0, (diffDays / zoom) * 100), width: 100 }
  }
  
  const getStatusColor = (status) => ({ 
    conciliada: 'bg-gradient-to-r from-emerald-500 to-teal-500', 
    pendente: 'bg-gradient-to-r from-amber-500 to-orange-500', 
    processada: 'bg-gradient-to-r from-sky-500 to-indigo-500',
    cancelada: 'bg-gradient-to-r from-rose-500 to-red-500'
  }[status] || 'bg-gradient-to-r from-gray-500 to-gray-600')
  
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)
  
  return (
    <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
      <div className="p-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-gradient-to-r from-sky-500 to-indigo-500 rounded-xl shadow-sm">
            <Layout className="w-4 h-4 text-white" />
          </div>
          <h3 className="font-semibold text-gray-900">Cronograma de Pagamentos</h3>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-gray-500">Zoom:</span>
          <select value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm bg-white text-gray-700">
            <option value={3}>3 dias</option>
            <option value={7}>7 dias</option>
            <option value={14}>14 dias</option>
            <option value={30}>30 dias</option>
          </select>
        </div>
      </div>
      
      <div className="overflow-x-auto">
        <div className="min-w-[1000px]">
          {/* Cabeçalho com datas */}
          <div className="flex border-b border-gray-200 bg-gray-50">
            <div className="w-56 flex-shrink-0 p-3 font-semibold text-sm text-gray-700">Conciliação</div>
            <div className="flex-1 flex">
              {columnDates.map((date, idx) => {
                const isHoje = date.toDateString() === hoje.toDateString()
                const isFimDeSemana = date.getDay() === 0 || date.getDay() === 6
                return (
                  <div 
                    key={idx} 
                    className={`flex-1 text-center text-xs p-2 border-l border-gray-200 ${isHoje ? 'bg-sky-100' : isFimDeSemana ? 'bg-gray-100' : ''}`} 
                    style={{ minWidth: '70px' }}
                  >
                    <div className="font-medium">{formatarDataLocal(date.toISOString().split('T')[0])}</div>
                    <div className="text-gray-400 text-[10px]">{date.toLocaleDateString('pt-BR', { weekday: 'short' })}</div>
                  </div>
                )
              })}
            </div>
          </div>
          
          {/* Linhas das conciliações */}
          {conciliacoes.map(conc => {
            const { left, width } = getPosition(conc.data_pagamento)
            const dataPagamento = conc.data_pagamento ? new Date(conc.data_pagamento) : null
            const diasRestantes = dataPagamento ? Math.ceil((dataPagamento - hoje) / (1000 * 60 * 60 * 24)) : null
            const isAtrasado = diasRestantes !== null && diasRestantes < 0
            const isProximo = diasRestantes !== null && diasRestantes >= 0 && diasRestantes <= 7
            
            return (
              <div 
                key={conc.id} 
                className="flex border-b border-gray-100 hover:bg-gray-50 cursor-pointer transition group"
                onClick={() => onViewDetails(conc)}
              >
                <div className="w-56 flex-shrink-0 p-3">
                  <p className="font-semibold text-sm text-gray-900 truncate">{conc.numero_lote || 'N/A'}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{conc.convenios?.nome}</p>
                  <p className="text-xs font-semibold mt-1">
                    <span className="text-gray-700">R$ {(conc.valor_cobrado || 0).toLocaleString('pt-BR')}</span>
                  </p>
                  {diasRestantes !== null && (
                    <p className={`text-xs mt-1 font-medium ${isAtrasado ? 'text-rose-600' : isProximo ? 'text-amber-600' : 'text-emerald-600'}`}>
                      {isAtrasado ? `⏰ Atrasado ${Math.abs(diasRestantes)} dias` : `📅 ${diasRestantes} dias restantes`}
                    </p>
                  )}
                  <div className="flex gap-1 mt-1">
                    {!temNotaFiscal(conc) && (
                      <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full">Sem NF</span>
                    )}
                    {!temProtocolo(conc) && (
                      <span className="text-[10px] bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded-full">Sem Protocolo</span>
                    )}
                  </div>
                </div>
                
                <div className="flex-1 relative p-3">
                  {left > 0 && (
                    <div 
                      className={`absolute h-9 rounded-lg ${getStatusColor(conc.status)} opacity-90 hover:opacity-100 transition-all shadow-sm group-hover:shadow-md`} 
                      style={{ left: `${left}%`, width: `${width}%`, top: '12px' }}
                    >
                      <div className="px-3 py-2 text-xs text-white truncate font-medium">
                        R$ {(conc.valor_cobrado || 0).toLocaleString('pt-BR')}
                      </div>
                    </div>
                  )}
                  
                  {/* Linha do tempo atual */}
                  {new Date() >= minDate && new Date() <= maxDate && (
                    <div 
                      className="absolute w-0.5 h-full bg-rose-500 z-10 shadow-sm"
                      style={{ 
                        left: `${((new Date() - minDate) / (1000 * 60 * 60 * 24) / zoom) * 100}%`, 
                        top: 0 
                      }}
                    >
                      <div className="absolute -top-1 -left-1 w-2 h-2 bg-rose-500 rounded-full"></div>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
          
          {conciliacoes.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              <Calendar className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p>Nenhuma conciliação com data de pagamento</p>
            </div>
          )}
        </div>
      </div>
      
      {/* Legenda */}
      <div className="p-4 border-t border-gray-100 bg-gray-50 flex flex-wrap gap-4">
        <div className="flex items-center gap-2"><div className="w-4 h-4 rounded bg-gradient-to-r from-emerald-500 to-teal-500"></div><span className="text-xs text-gray-600">Conciliada</span></div>
        <div className="flex items-center gap-2"><div className="w-4 h-4 rounded bg-gradient-to-r from-amber-500 to-orange-500"></div><span className="text-xs text-gray-600">Pendente</span></div>
        <div className="flex items-center gap-2"><div className="w-4 h-4 rounded bg-gradient-to-r from-sky-500 to-indigo-500"></div><span className="text-xs text-gray-600">Processada</span></div>
        <div className="flex items-center gap-2"><div className="w-4 h-4 rounded bg-gradient-to-r from-rose-500 to-red-500"></div><span className="text-xs text-gray-600">Cancelada</span></div>
        <div className="flex items-center gap-2 ml-4"><div className="w-4 h-0.5 bg-rose-500"></div><span className="text-xs text-gray-600">Hoje</span></div>
      </div>
    </div>
  )
}

// =============================================
// MODAL: Personalizar Colunas (MODERNIZADO)
// =============================================
const ColumnVisibilityModal = ({ isOpen, onClose, columns, visibleColumns, onToggleColumn, onReset }) => {
  if (!isOpen) return null
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full mx-4 animate-scaleIn">
        <div className="flex items-center justify-between p-5 border-b">
          <h3 className="font-bold text-lg flex items-center gap-2 text-gray-900">
            <Columns className="w-5 h-5 text-sky-600" /> 
            Personalizar Colunas
          </h3>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-lg transition">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>
        <div className="p-5">
          <p className="text-sm text-gray-500 mb-4">Selecione as colunas que deseja exibir na tabela:</p>
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {columns.map(col => (
              <label key={col.key} className="flex items-center justify-between py-2 border-b border-gray-100">
                <span className="text-sm text-gray-700">{col.label}</span>
                <input 
                  type="checkbox" 
                  checked={visibleColumns[col.key]} 
                  onChange={() => onToggleColumn(col.key)} 
                  className="w-4 h-4 text-sky-600 rounded border-gray-300 focus:ring-sky-500" 
                />
              </label>
            ))}
          </div>
        </div>
        <div className="p-5 border-t bg-gray-50 flex justify-between rounded-b-2xl">
          <button onClick={onReset} className="px-4 py-2 text-gray-600 hover:text-gray-800 text-sm font-medium transition">
            Restaurar Padrão
          </button>
          <button onClick={onClose} className="px-5 py-2 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl hover:from-sky-600 hover:to-indigo-600 transition font-medium shadow-sm">
            Aplicar
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// BARRA DE AÇÕES EM MASSA MODERNA
// =============================================
const MassActionsBar = ({ selectedCount, onExport, onDelete, onArchive, onClear }) => {
  return (
    <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2 bg-white rounded-2xl shadow-2xl p-3 flex items-center gap-4 z-50 animate-slideIn border border-gray-100">
      <div className="flex items-center gap-2">
        <CheckCircle className="w-5 h-5 text-emerald-500" />
        <span className="font-medium text-gray-900">{selectedCount} conciliação(ões) selecionada(s)</span>
      </div>
      <div className="w-px h-6 bg-gray-200"></div>
      <button onClick={onExport} className="flex items-center gap-1.5 px-4 py-1.5 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl text-sm hover:from-sky-600 hover:to-indigo-600 transition font-medium shadow-sm">
        <Download className="w-4 h-4" /> Exportar
      </button>
      <button onClick={onArchive} className="flex items-center gap-1.5 px-4 py-1.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-xl text-sm hover:from-amber-600 hover:to-orange-600 transition font-medium shadow-sm">
        <Archive className="w-4 h-4" /> Arquivar
      </button>
      <button onClick={onDelete} className="flex items-center gap-1.5 px-4 py-1.5 bg-gradient-to-r from-rose-500 to-red-500 text-white rounded-xl text-sm hover:from-rose-600 hover:to-red-600 transition font-medium shadow-sm">
        <Trash2 className="w-4 h-4" /> Excluir
      </button>
      <button onClick={onClear} className="p-1.5 hover:bg-gray-100 rounded-lg transition">
        <X className="w-4 h-4 text-gray-500" />
      </button>
    </div>
  )
}

// =============================================
// PAINEL DE ALERTAS MODERNO
// =============================================
const AlertsPanel = ({ conciliacoes, onClose }) => {
  const [alerts, setAlerts] = useState([])
  
  useEffect(() => {
    const novosAlertas = []
    conciliacoes.forEach(conc => {
      if (conc.data_pagamento) {
        const dias = Math.ceil((new Date(conc.data_pagamento) - new Date()) / (1000 * 60 * 60 * 24))
        if (dias <= 5 && dias >= 0) {
          novosAlertas.push({ 
            id: conc.id, 
            type: 'warning', 
            title: 'Vencimento Próximo', 
            message: `Conciliação ${conc.numero_lote} vence em ${dias} dias`, 
            conciliacao: conc, 
            severity: dias <= 2 ? 'high' : 'medium' 
          })
        }
        if (dias < 0) {
          novosAlertas.push({ 
            id: conc.id, 
            type: 'error', 
            title: 'Pagamento Atrasado', 
            message: `Conciliação ${conc.numero_lote} está atrasada há ${Math.abs(dias)} dias`, 
            conciliacao: conc, 
            severity: 'high' 
          })
        }
      }
      if (conc.valor_glosa > 0 && conc.valor_recurso === 0) {
        novosAlertas.push({ 
          id: `${conc.id}-glosa`, 
          type: 'warning', 
          title: 'Glosa Pendente', 
          message: `Conciliação ${conc.numero_lote} possui glosa de R$ ${conc.valor_glosa.toLocaleString('pt-BR')}`, 
          conciliacao: conc, 
          severity: 'medium' 
        })
      }
    })
    setAlerts(novosAlertas)
  }, [conciliacoes])
  
  const getAlertConfig = (type, severity) => {
    if (type === 'error' || severity === 'high') {
      return {
        bg: 'bg-gradient-to-r from-rose-50 to-red-50',
        border: 'border-rose-200',
        icon: <AlertCircle className="w-5 h-5 text-rose-600" />,
        text: 'text-rose-800'
      }
    }
    return {
      bg: 'bg-gradient-to-r from-amber-50 to-orange-50',
      border: 'border-amber-200',
      icon: <AlertTriangle className="w-5 h-5 text-amber-600" />,
      text: 'text-amber-800'
    }
  }
  
  return (
    <div className="fixed right-6 top-20 w-96 z-50 space-y-3 max-h-[80vh] overflow-y-auto animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-4 sticky top-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-gradient-to-r from-sky-500 to-indigo-500 rounded-xl">
              <Bell className="w-4 h-4 text-white" />
            </div>
            <h3 className="font-bold text-gray-900">Alertas e Notificações</h3>
            <span className="px-2 py-0.5 bg-rose-100 text-rose-600 rounded-full text-xs font-medium">{alerts.length}</span>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-lg transition">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>
      </div>
      
      {alerts.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
          <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
          <p className="text-gray-500">Nenhum alerta no momento</p>
          <p className="text-xs text-gray-400 mt-1">Todas as conciliações estão em dia</p>
        </div>
      ) : (
        alerts.map((alert) => {
          const config = getAlertConfig(alert.type, alert.severity)
          return (
            <div 
              key={alert.id} 
              className={`${config.bg} ${config.border} rounded-xl border p-4 cursor-pointer hover:shadow-md transition-all`} 
              onClick={() => window.open(`/conciliacao/detalhes/${alert.conciliacao.id}`, '_blank')}
            >
              <div className="flex items-start gap-3">
                {config.icon}
                <div className="flex-1">
                  <p className="font-semibold text-gray-900 text-sm">{alert.title}</p>
                  <p className="text-xs text-gray-600 mt-1">{alert.message}</p>
                  <p className="text-xs text-gray-400 mt-2">
                    {alert.conciliacao.unidades?.nome} • {alert.conciliacao.convenios?.nome}
                  </p>
                </div>
              </div>
            </div>
          )
        })
      )}
    </div>
  )
}

// =============================================
// MODAL DE AJUDA MODERNO
// =============================================
const AjudaModal = ({ isOpen, onClose }) => {
  if (!isOpen) return null
  
  const botoesInfo = [
    { icone: <Eye className="w-5 h-5" />, nome: "Visualizar Detalhes", descricao: "Exibe todos os detalhes completos da conciliação em uma página dedicada", cor: "text-sky-600", bg: "bg-sky-50" },
    { icone: <Info className="w-5 h-5" />, nome: "Visualização Rápida", descricao: "Abre um modal sobreposto com as principais informações da conciliação", cor: "text-indigo-600", bg: "bg-indigo-50" },
    { icone: <DollarSign className="w-5 h-5" />, nome: "Registrar Recebimento", descricao: "Registra o valor pago pela operadora referente a esta conciliação", cor: "text-emerald-600", bg: "bg-emerald-50" },
    { icone: <FileText className="w-5 h-5" />, nome: "Gerenciar Glosas", descricao: "Visualiza, adiciona e gerencia todas as glosas da conciliação", cor: "text-amber-600", bg: "bg-amber-50" },
    { icone: <RecursosIcon className="w-5 h-5" />, nome: "Gerenciar Recursos", descricao: "Cria e acompanha recursos contestando glosas aplicadas", cor: "text-orange-600", bg: "bg-orange-50" },
    { icone: <Receipt className="w-5 h-5" />, nome: "Nota Fiscal", descricao: "Adiciona ou visualiza a nota fiscal eletrônica da conciliação", cor: "text-sky-600", bg: "bg-sky-50" },
    { icone: <Hash className="w-5 h-5" />, nome: "Protocolo", descricao: "Adiciona ou visualiza o número de protocolo da conciliação", cor: "text-purple-600", bg: "bg-purple-50" },
    { icone: <FileCode className="w-5 h-5" />, nome: "Upload XML", descricao: "Faz upload do arquivo XML TISS da conciliação", cor: "text-indigo-600", bg: "bg-indigo-50" },
    { icone: <Edit className="w-5 h-5" />, nome: "Editar", descricao: "Edita as informações da conciliação (admin/financeiro)", cor: "text-amber-600", bg: "bg-amber-50" },
    { icone: <Trash2 className="w-5 h-5" />, nome: "Excluir", descricao: "Exclui permanentemente a conciliação (admin/financeiro)", cor: "text-rose-600", bg: "bg-rose-50" },
  ]
  
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden mx-4">
        <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-sky-500 to-indigo-500">
          <div>
            <h3 className="text-xl font-bold text-white flex items-center gap-2">
              <HelpCircle className="w-6 h-6" />
              Guia de Botões - Conciliações
            </h3>
            <p className="text-white/80 text-sm mt-1">Clique nos botões para executar ações específicas</p>
          </div>
          <button onClick={onClose} className="text-white hover:text-white/80 transition-colors p-1">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {botoesInfo.map((botao, idx) => (
              <div key={idx} className="border border-gray-100 rounded-xl p-4 bg-white hover:shadow-md transition-all group">
                <div className="flex items-center gap-3 mb-2">
                  <div className={`p-2 rounded-xl ${botao.bg} ${botao.cor} group-hover:scale-110 transition-transform`}>
                    {botao.icone}
                  </div>
                  <h4 className="font-semibold text-gray-900">{botao.nome}</h4>
                </div>
                <p className="text-sm text-gray-500 pl-11">{botao.descricao}</p>
              </div>
            ))}
          </div>
          
          <div className="mt-6 p-4 bg-gradient-to-r from-sky-50 to-indigo-50 rounded-xl">
            <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-sky-600" />
              Dicas Importantes
            </h4>
            <ul className="space-y-1 text-sm text-gray-600">
              <li className="flex items-start gap-2"><span className="text-sky-600 mt-1">•</span> Fluxo recomendado: <strong>Recebimento → Glosas → Recursos → Finalização</strong></li>
              <li className="flex items-start gap-2"><span className="text-amber-600 mt-1">•</span> Botões desabilitados indicam ações que dependem de etapas anteriores</li>
              <li className="flex items-start gap-2"><span className="text-emerald-600 mt-1">•</span> Botões verdes indicam ações de confirmação ou finalização</li>
              <li className="flex items-start gap-2"><span className="text-rose-600 mt-1">•</span> Botões vermelhos são ações irreversíveis (exclusão)</li>
            </ul>
          </div>
        </div>
        
        <div className="p-4 border-t bg-gray-50 flex justify-between items-center">
          <p className="text-xs text-gray-500">Versão 3.0 • Conciliações TISS</p>
          <button onClick={onClose} className="px-5 py-2 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl hover:from-sky-600 hover:to-indigo-600 transition font-medium">Entendi</button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL MODERNO (COMPLETO)
// =============================================
export default function Conciliacao() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { tenantAtual, unidadeAtual, unidades } = useTenant()
  
  const [loading, setLoading] = useState(true)
  const [conciliacoes, setConciliacoes] = useState([])
  const [filteredConciliacoes, setFilteredConciliacoes] = useState([])
  const [stats, setStats] = useState({ total: 0, pendentes: 0, processadas: 0, conciliadas: 0, canceladas: 0, comGlosa: 0, comRecurso: 0 })
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('todas')
  const [notaFilter, setNotaFilter] = useState('todas')
  const [protocoloFilter, setProtocoloFilter] = useState('todas')
  const [dateFilter, setDateFilter] = useState('todos')
  const [activeFilter, setActiveFilter] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [conciliacaoSelecionada, setConciliacaoSelecionada] = useState(null)
  const [ajudaModalOpen, setAjudaModalOpen] = useState(false)
  const [showColumnModal, setShowColumnModal] = useState(false)
  const [showAlerts, setShowAlerts] = useState(false)
  const [selectedRows, setSelectedRows] = useState(new Set())
  const [selectAll, setSelectAll] = useState(false)
  
  const [viewMode, setViewMode] = useState(() => localStorage.getItem(STORAGE_KEYS.VIEW_MODE) || 'table')
  const [sortField, setSortField] = useState(() => localStorage.getItem(STORAGE_KEYS.SORT_FIELD) || 'created_at')
  const [sortDirection, setSortDirection] = useState(() => localStorage.getItem(STORAGE_KEYS.SORT_DIRECTION) || 'desc')
  const [visibleColumns, setVisibleColumns] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.VISIBLE_COLUMNS)
    return saved ? JSON.parse(saved) : DEFAULT_VISIBLE_COLUMNS
  })
  const [columnWidths, setColumnWidths] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.COLUMN_WIDTHS)
    return saved ? JSON.parse(saved) : DEFAULT_COLUMN_WIDTHS
  })
  
  const [itemsPerPage, setItemsPerPage] = useState(25)
  const [currentPage, setCurrentPage] = useState(1)
  
  // Persistência
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.VIEW_MODE, viewMode) }, [viewMode])
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.SORT_FIELD, sortField) }, [sortField])
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.SORT_DIRECTION, sortDirection) }, [sortDirection])
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.VISIBLE_COLUMNS, JSON.stringify(visibleColumns)) }, [visibleColumns])
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.COLUMN_WIDTHS, JSON.stringify(columnWidths)) }, [columnWidths])
  
  // Calcular contadores para exibir nos filtros
  const notasPendentesCount = conciliacoes.filter(c => !temNotaFiscal(c)).length
  const protocolosPendentesCount = conciliacoes.filter(c => !temProtocolo(c)).length
  
  // Carregar conciliações
  const carregarConciliacoes = async () => {
    setLoading(true)
    try {
      const tenantId = tenantAtual?.id
      if (!tenantId) { 
        setConciliacoes([])
        setStats({ total: 0, pendentes: 0, processadas: 0, conciliadas: 0, canceladas: 0, comGlosa: 0, comRecurso: 0 })
        setLoading(false)
        return 
      }
      
      console.log('🔄 Carregando conciliações para unidade:', unidadeAtual?.id || 'TODAS')
      
      let query = supabase
        .from('conciliacoes')
        .select('*')
        .eq('tenant_id', tenantId)
        .order(sortField, { ascending: sortDirection === 'asc' })
      
      if (unidadeAtual?.id) {
        query = query.eq('unidade_id', unidadeAtual.id)
      }
      
      const { data: conciliacoesData, error } = await query
      if (error) throw error
      
      if (!conciliacoesData?.length) { 
        setConciliacoes([])
        setStats({ total: 0, pendentes: 0, processadas: 0, conciliadas: 0, canceladas: 0, comGlosa: 0, comRecurso: 0 })
        setLoading(false)
        return 
      }
      
      const unidadeIds = [...new Set(conciliacoesData.map(c => c.unidade_id).filter(Boolean))]
      const convenioIds = [...new Set(conciliacoesData.map(c => c.convenio_id).filter(Boolean))]
      
      const [unidadesResult, conveniosResult] = await Promise.all([
        unidadeIds.length ? supabase.from('unidades').select('id, nome').in('id', unidadeIds) : { data: [] },
        convenioIds.length ? supabase.from('convenios').select('id, nome').in('id', convenioIds) : { data: [] }
      ])
      
      const unidadesMap = (unidadesResult.data || []).reduce((acc, u) => ({ ...acc, [u.id]: u }), {})
      const conveniosMap = (conveniosResult.data || []).reduce((acc, c) => ({ ...acc, [c.id]: c }), {})
      
      const conciliacoesCompletas = conciliacoesData.map(c => ({ 
        ...c, 
        unidades: unidadesMap[c.unidade_id] || { nome: 'N/A' }, 
        convenios: conveniosMap[c.convenio_id] || { nome: 'N/A' } 
      }))
      setConciliacoes(conciliacoesCompletas)
      
      setStats({
        total: conciliacoesCompletas.length,
        pendentes: conciliacoesCompletas.filter(c => c.status === 'pendente').length,
        processadas: conciliacoesCompletas.filter(c => c.status === 'processada').length,
        conciliadas: conciliacoesCompletas.filter(c => c.status === 'conciliada').length,
        canceladas: conciliacoesCompletas.filter(c => c.status === 'cancelada').length,
        comGlosa: conciliacoesCompletas.filter(c => c.valor_glosa > 0).length,
        comRecurso: conciliacoesCompletas.filter(c => c.valor_recurso > 0).length
      })
      
      console.log(`✅ ${conciliacoesCompletas.length} conciliações carregadas`)
    } catch (error) { 
      console.error('Erro ao carregar conciliações:', error)
      notify.error('Erro ao carregar conciliações')
    } finally { 
      setLoading(false)
    }
  }
  
  useEffect(() => { 
    if (tenantAtual?.id) {
      carregarConciliacoes()
    }
  }, [tenantAtual?.id, unidadeAtual?.id, sortField, sortDirection])
  
  useEffect(() => { 
    filtrarConciliacoes() 
  }, [conciliacoes, searchTerm, statusFilter, notaFilter, protocoloFilter, dateFilter])
  
  useEffect(() => { 
    setSelectAll(selectedRows.size === filteredConciliacoes.length && filteredConciliacoes.length > 0) 
  }, [selectedRows, filteredConciliacoes])
  
  const filtrarConciliacoes = () => {
    let filtered = [...conciliacoes]
    
    // Busca por texto
    if (searchTerm) {
      filtered = filtered.filter(c => 
        c.numero_lote?.toLowerCase().includes(searchTerm.toLowerCase()) || 
        c.unidades?.nome?.toLowerCase().includes(searchTerm.toLowerCase()) || 
        c.convenios?.nome?.toLowerCase().includes(searchTerm.toLowerCase())
      )
    }
    
    // Filtro por status
    if (statusFilter !== 'todas') {
      if (statusFilter === 'pendentes') filtered = filtered.filter(c => c.status === 'pendente')
      else if (statusFilter === 'processadas') filtered = filtered.filter(c => c.status === 'processada')
      else if (statusFilter === 'conciliadas') filtered = filtered.filter(c => c.status === 'conciliada')
      else if (statusFilter === 'canceladas') filtered = filtered.filter(c => c.status === 'cancelada')
      else if (statusFilter === 'com_glosa') filtered = filtered.filter(c => c.valor_glosa > 0)
      else if (statusFilter === 'com_recurso') filtered = filtered.filter(c => c.valor_recurso > 0)
    }
    
    // Filtro por nota fiscal
    if (notaFilter === 'pendentes') {
      filtered = filtered.filter(c => !temNotaFiscal(c))
    } else if (notaFilter === 'anexadas') {
      filtered = filtered.filter(c => temNotaFiscal(c))
    }
    
    // Filtro por protocolo
    if (protocoloFilter === 'pendentes') {
      filtered = filtered.filter(c => !temProtocolo(c))
    } else if (protocoloFilter === 'anexados') {
      filtered = filtered.filter(c => temProtocolo(c))
    }
    
    // Filtro por data
    if (dateFilter === 'hoje') { 
      const hoje = new Date().toDateString(); 
      filtered = filtered.filter(c => new Date(c.created_at).toDateString() === hoje) 
    } else if (dateFilter === 'semana') { 
      const umaSemana = new Date(); umaSemana.setDate(umaSemana.getDate() - 7); 
      filtered = filtered.filter(c => new Date(c.created_at) >= umaSemana) 
    } else if (dateFilter === 'mes') { 
      const umMes = new Date(); umMes.setMonth(umMes.getMonth() - 1); 
      filtered = filtered.filter(c => new Date(c.created_at) >= umMes) 
    }
    
    setFilteredConciliacoes(filtered)
    setCurrentPage(1)
    setSelectedRows(new Set())
    setSelectAll(false)
  }
  
  const handleSort = (field) => {
    if (sortField === field) setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')
    else { setSortField(field); setSortDirection('asc') }
    carregarConciliacoes()
  }
  
  const handleResizeColumn = (columnKey, newWidth) => setColumnWidths(prev => ({ ...prev, [columnKey]: Math.max(60, newWidth) }))
  const handleToggleColumn = (columnKey) => setVisibleColumns(prev => ({ ...prev, [columnKey]: !prev[columnKey] }))
  const handleResetColumns = () => setVisibleColumns(DEFAULT_VISIBLE_COLUMNS)
  
  const handleSelectRow = (id) => {
    const newSelected = new Set(selectedRows)
    if (newSelected.has(id)) newSelected.delete(id)
    else newSelected.add(id)
    setSelectedRows(newSelected)
  }
  
  const handleSelectAll = () => {
    if (selectAll) setSelectedRows(new Set())
    else setSelectedRows(new Set(filteredConciliacoes.map(c => c.id)))
  }
  
  const handleMassExport = async () => {
    const selected = conciliacoes.filter(c => selectedRows.has(c.id))
    if (selected.length === 0) { notify.error('Nenhuma conciliação selecionada para exportar'); return }
    
    try {
      const headers = ['ID', 'Pré-Nota', 'Convênio', 'Valor Cobrado', 'Valor Pago', 'Glosa', 'Recurso', 'Status', 'Unidade', 'Data Apresentação', 'Previsão Pagamento', 'Nota Fiscal', 'Protocolo']
      const rows = selected.map(c => [
        c.id?.substring(0, 8), c.numero_lote || '', c.convenios?.nome || '',
        (c.valor_cobrado || 0).toFixed(2), (c.valor_pago || 0).toFixed(2),
        (c.valor_glosa || 0).toFixed(2), (c.valor_recurso || 0).toFixed(2),
        c.status, c.unidades?.nome || '',
        formatarDataLocal(c.data_processamento), formatarDataLocal(c.data_pagamento),
        temNotaFiscal(c) ? 'Sim' : 'Não', temProtocolo(c) ? 'Sim' : 'Não'
      ])
      
      const csv = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n')
      const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `conciliacoes_exportadas_${new Date().toISOString().split('T')[0]}.csv`
      a.click()
      URL.revokeObjectURL(url)
      notify.success(`${selected.length} conciliação(ões) exportada(s) com sucesso!`)
    } catch (error) { notify.error('Erro ao exportar conciliações') }
  }
  
  const handleMassDelete = async () => {
    if (selectedRows.size === 0) { notify.error('Nenhuma conciliação selecionada para excluir'); return }
    if (!confirm(`⚠️ Atenção!\n\nDeseja excluir permanentemente ${selectedRows.size} conciliação(ões)?\n\nEsta ação não pode ser desfeita.`)) return
    
    try {
      let successCount = 0
      for (const id of selectedRows) {
        const { error } = await supabase.from('conciliacoes').delete().eq('id', id)
        if (!error) successCount++
      }
      notify.success(`✅ ${successCount} conciliação(ões) excluída(s) com sucesso!`)
      setSelectedRows(new Set())
      carregarConciliacoes()
    } catch (error) { notify.error('Erro ao excluir conciliações') }
  }
  
  const handleMassArchive = async () => {
    if (selectedRows.size === 0) { notify.error('Nenhuma conciliação selecionada para arquivar'); return }
    if (!confirm(`Arquivar ${selectedRows.size} conciliação(ões)?\n\nAs conciliações serão movidas para o status "Cancelada".`)) return
    
    try {
      let successCount = 0
      for (const id of selectedRows) {
        const { error } = await supabase.from('conciliacoes').update({ status: 'cancelada' }).eq('id', id)
        if (!error) successCount++
      }
      notify.success(`📦 ${successCount} conciliação(ões) arquivada(s) com sucesso!`)
      setSelectedRows(new Set())
      carregarConciliacoes()
    } catch (error) { notify.error('Erro ao arquivar conciliações') }
  }
  
  const handleExport = () => {
    if (filteredConciliacoes.length === 0) { notify.error('Nenhuma conciliação para exportar'); return }
    
    try {
      const visibleCols = COLUMNS.filter(col => visibleColumns[col.key])
      const headers = [...visibleCols.map(col => col.label), 'Nota Fiscal', 'Protocolo']
      const rows = filteredConciliacoes.map(c => {
        const row = []
        visibleCols.forEach(col => {
          switch(col.key) {
            case 'id': row.push(c.id?.substring(0, 8)); break
            case 'pre_nota': row.push(c.numero_lote || ''); break
            case 'convenio': row.push(c.convenios?.nome || ''); break
            case 'valor': row.push((c.valor_cobrado || 0).toFixed(2)); break
            case 'apresentacao': row.push(formatarDataLocal(c.data_processamento)); break
            case 'previsao': row.push(formatarDataLocal(c.data_pagamento)); break
            case 'competencia': row.push(formatarDataLocal(c.data_competencia)); break
            case 'status': row.push(c.status); break
            case 'unidade': row.push(c.unidades?.nome || ''); break
            default: row.push('')
          }
        })
        row.push(temNotaFiscal(c) ? 'Sim' : 'Não')
        row.push(temProtocolo(c) ? 'Sim' : 'Não')
        return row
      })
      
      const csv = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n')
      const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `conciliacoes_${new Date().toISOString().split('T')[0]}.csv`
      a.click()
      URL.revokeObjectURL(url)
      notify.success(`📊 ${filteredConciliacoes.length} conciliação(ões) exportada(s) com sucesso!`)
    } catch (error) { notify.error('Erro ao exportar conciliações') }
  }
  
  const handleViewConciliacao = (conc) => { setConciliacaoSelecionada(conc); setModalOpen(true) }
  const filtrarPorStatus = (statusKey, filterValue) => {
    if (activeFilter === statusKey) { setActiveFilter(null); setStatusFilter('todas') }
    else { setActiveFilter(statusKey); setStatusFilter(filterValue) }
  }
  
  const pagination = { current: currentPage, itemsPerPage, totalPages: Math.ceil(filteredConciliacoes.length / itemsPerPage) }
  
  if (loading) return <div className="flex items-center justify-center h-screen bg-gradient-to-br from-gray-50 to-gray-100"><div className="w-12 h-12 border-3 border-sky-500 border-t-transparent rounded-full animate-spin"></div></div>
  
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header Moderno */}
      <div className="bg-white border-b border-gray-100 px-6 py-4 sticky top-0 z-10 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-sky-700 to-indigo-700 bg-clip-text text-transparent flex items-center gap-2">
              <div className="p-2 bg-gradient-to-r from-sky-500 to-indigo-500 rounded-xl shadow-md">
                <FileText className="w-5 h-5 text-white" />
              </div>
              Conciliações
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Total: {stats.total} conciliações 
              {unidadeAtual?.nome ? ` • Unidade: ${unidadeAtual.nome}` : ' • Todas as unidades'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => setShowAlerts(!showAlerts)} className="relative p-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition shadow-sm">
              <Bell className="w-4 h-4 text-gray-600" />
              {showAlerts && (
                <span className="absolute -top-1 -right-1 w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
              )}
            </button>
            <div className="flex bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
              <button onClick={() => setViewMode('table')} className={`p-2 px-4 text-sm transition ${viewMode === 'table' ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white' : 'text-gray-600 hover:bg-gray-50'}`}>
                <List className="w-4 h-4" />
              </button>
              <button onClick={() => setViewMode('kanban')} className={`p-2 px-4 text-sm transition ${viewMode === 'kanban' ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white' : 'text-gray-600 hover:bg-gray-50'}`}>
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button onClick={() => setViewMode('calendar')} className={`p-2 px-4 text-sm transition ${viewMode === 'calendar' ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white' : 'text-gray-600 hover:bg-gray-50'}`}>
                <Calendar className="w-4 h-4" />
              </button>
              <button onClick={() => setViewMode('gantt')} className={`p-2 px-4 text-sm transition ${viewMode === 'gantt' ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white' : 'text-gray-600 hover:bg-gray-50'}`}>
                <Layout className="w-4 h-4" />
              </button>
            </div>
            {viewMode === 'table' && (
              <button onClick={() => setShowColumnModal(true)} className="p-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition shadow-sm">
                <Columns className="w-4 h-4 text-gray-600" />
              </button>
            )}
            <button onClick={carregarConciliacoes} className="p-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition shadow-sm">
              <RefreshCw className="w-4 h-4 text-gray-600" />
            </button>
            <button onClick={handleExport} className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl hover:from-sky-600 hover:to-indigo-600 transition shadow-md font-medium">
              <Download className="w-4 h-4" /> Exportar
            </button>
            <button onClick={() => setAjudaModalOpen(true)} className="p-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition shadow-sm">
              <HelpCircle className="w-4 h-4 text-gray-600" />
            </button>
            <button onClick={() => navigate('/conciliacao/nova')} className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl hover:from-emerald-600 hover:to-teal-600 transition shadow-md font-medium">
              <Plus className="w-4 h-4" /> Nova
            </button>
          </div>
        </div>
      </div>
      
      <div className="p-6">
        {/* Stats Cards Modernos */}
        <div className="grid grid-cols-2 lg:grid-cols-8 gap-3 mb-6">
          <StatCard title="Total" value={stats.total} icon={FileText} color="blue" active={activeFilter === 'total'} onClick={() => filtrarPorStatus('total', 'todas')} />
          <StatCard title="Pendentes" value={stats.pendentes} icon={Clock} color="yellow" active={activeFilter === 'pendentes'} onClick={() => filtrarPorStatus('pendentes', 'pendentes')} />
          <StatCard title="Processadas" value={stats.processadas} icon={RefreshCw} color="blue" active={activeFilter === 'processadas'} onClick={() => filtrarPorStatus('processadas', 'processadas')} />
          <StatCard title="Finalizadas" value={stats.conciliadas} icon={CheckCircle} color="green" active={activeFilter === 'conciliadas'} onClick={() => filtrarPorStatus('conciliadas', 'conciliadas')} />
          <StatCard title="Canceladas" value={stats.canceladas} icon={X} color="red" active={activeFilter === 'canceladas'} onClick={() => filtrarPorStatus('canceladas', 'canceladas')} />
          <StatCard title="Com Glosa" value={stats.comGlosa} icon={AlertCircle} color="orange" active={activeFilter === 'com_glosa'} onClick={() => filtrarPorStatus('com_glosa', 'com_glosa')} />
          <StatCard title="Com Recurso" value={stats.comRecurso} icon={FileWarning} color="purple" active={activeFilter === 'com_recurso'} onClick={() => filtrarPorStatus('com_recurso', 'com_recurso')} />
          <StatCard title="% Conciliação" value={`${stats.total > 0 ? ((stats.conciliadas / stats.total) * 100).toFixed(0) : 0}%`} icon={TrendingUp} color="teal" active={false} onClick={() => {}} />
        </div>
        
        {/* Barra de Busca e Filtros Moderna */}
        <div className="bg-white rounded-xl border border-gray-100 p-4 mb-6 shadow-sm">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[250px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input 
                type="text" 
                placeholder="Buscar por pré-nota, convênio ou unidade..." 
                value={searchTerm} 
                onChange={(e) => setSearchTerm(e.target.value)} 
                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm bg-gray-50 focus:bg-white focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition" 
              />
            </div>
            
            <FilterDropdown 
              options={[
                { value: 'todas', label: 'Todas' },
                { value: 'pendentes', label: 'Pendentes' },
                { value: 'processadas', label: 'Processadas' },
                { value: 'conciliadas', label: 'Conciliadas' },
                { value: 'canceladas', label: 'Canceladas' },
                { value: 'com_glosa', label: 'Com Glosa' },
                { value: 'com_recurso', label: 'Com Recurso' }
              ]} 
              value={statusFilter} 
              onChange={(val) => { setStatusFilter(val); setActiveFilter(val === 'todas' ? null : val) }} 
              label="Status" 
            />
            
            <FilterDropdown 
              options={[
                { value: 'todas', label: 'Todas' },
                { value: 'pendentes', label: 'Notas Pendentes', icon: Receipt },
                { value: 'anexadas', label: 'Notas Anexadas', icon: Receipt }
              ]} 
              value={notaFilter} 
              onChange={setNotaFilter} 
              label="Nota Fiscal" 
              icon={Receipt}
              count={notaFilter === 'pendentes' ? notasPendentesCount : 0}
            />
            
            <FilterDropdown 
              options={[
                { value: 'todas', label: 'Todos' },
                { value: 'pendentes', label: 'Protocolos Pendentes', icon: Hash },
                { value: 'anexados', label: 'Protocolos Anexados', icon: Hash }
              ]} 
              value={protocoloFilter} 
              onChange={setProtocoloFilter} 
              label="Protocolo" 
              icon={Hash}
              count={protocoloFilter === 'pendentes' ? protocolosPendentesCount : 0}
            />
            
            <FilterDropdown 
              options={[
                { value: 'todos', label: 'Todos' },
                { value: 'hoje', label: 'Hoje' },
                { value: 'semana', label: 'Esta Semana' },
                { value: 'mes', label: 'Este Mês' }
              ]} 
              value={dateFilter} 
              onChange={setDateFilter} 
              label="Período" 
            />
            
            <div className="flex items-center gap-2 text-sm text-gray-500 bg-gray-50 px-3 py-2 rounded-xl">
              <Calendar className="w-4 h-4" />
              {new Date().toLocaleDateString('pt-BR')}
            </div>
          </div>
        </div>
        
        {/* Views */}
        {viewMode === 'table' && (
          <TableView 
            conciliacoes={filteredConciliacoes} 
            columns={COLUMNS} 
            visibleColumns={visibleColumns} 
            columnWidths={columnWidths} 
            sortField={sortField} 
            sortDirection={sortDirection} 
            onSort={handleSort} 
            onResizeColumn={handleResizeColumn} 
            onViewDetails={handleViewConciliacao} 
            onRefresh={carregarConciliacoes} 
            profile={profile} 
            selectedRows={selectedRows} 
            onSelectRow={handleSelectRow} 
            onSelectAll={handleSelectAll} 
            selectAll={selectAll} 
            pagination={pagination} 
            onPageChange={setCurrentPage} 
            onItemsPerPageChange={setItemsPerPage} 
          />
        )}
        
        {viewMode === 'kanban' && (
          <KanbanView 
            conciliacoes={filteredConciliacoes} 
            onViewDetails={handleViewConciliacao} 
            onRefresh={carregarConciliacoes} 
            profile={profile} 
          />
        )}
        
        {viewMode === 'calendar' && (
          <CalendarView 
            conciliacoes={filteredConciliacoes} 
            onViewDetails={handleViewConciliacao} 
          />
        )}
        
        {viewMode === 'gantt' && (
          <GanttView 
            conciliacoes={filteredConciliacoes} 
            onViewDetails={handleViewConciliacao} 
          />
        )}
      </div>
      
      {/* Mass Actions Bar */}
      {selectedRows.size > 0 && (
        <MassActionsBar 
          selectedCount={selectedRows.size} 
          onExport={handleMassExport} 
          onDelete={handleMassDelete} 
          onArchive={handleMassArchive} 
          onClear={() => { setSelectedRows(new Set()); setSelectAll(false) }} 
        />
      )}
      
      {/* Painel de Alertas */}
      {showAlerts && (
        <AlertsPanel 
          conciliacoes={conciliacoes} 
          onClose={() => setShowAlerts(false)} 
        />
      )}
      
      {/* Modal de Detalhes */}
      {modalOpen && conciliacaoSelecionada && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[85vh] overflow-hidden mx-4 animate-scaleIn">
            <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-sky-500 to-indigo-500">
              <h2 className="font-bold text-xl text-white">Detalhes da Conciliação</h2>
              <button onClick={() => setModalOpen(false)} className="p-1.5 hover:bg-white/20 rounded-lg transition"><X className="w-5 h-5 text-white" /></button>
            </div>
            <div className="p-6 overflow-y-auto max-h-[calc(85vh-70px)]">
              <div className="grid grid-cols-2 gap-4 mb-5">
                <div className="bg-gray-50 p-4 rounded-xl"><p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Unidade</p><p className="font-semibold text-gray-900">{conciliacaoSelecionada.unidades?.nome || 'N/A'}</p></div>
                <div className="bg-gray-50 p-4 rounded-xl"><p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Convênio</p><p className="font-semibold text-gray-900">{conciliacaoSelecionada.convenios?.nome || 'N/A'}</p></div>
              </div>
              <div className="grid grid-cols-2 gap-4 mb-5">
                <div className="bg-gray-50 p-4 rounded-xl"><p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Pré-Nota</p><p className="font-semibold text-gray-900">{conciliacaoSelecionada.numero_lote || 'N/A'}</p></div>
                <div className="bg-gray-50 p-4 rounded-xl"><p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Protocolo</p><p className="font-semibold text-gray-900">{conciliacaoSelecionada.protocolo || 'N/A'}</p></div>
              </div>
              <div className="bg-gradient-to-r from-sky-50 to-indigo-50 rounded-xl p-5 mb-5">
                <div className="grid grid-cols-2 gap-4">
                  <div><p className="text-xs text-gray-500 mb-1">Valor Cobrado</p><p className="text-2xl font-bold text-sky-600">R$ {(conciliacaoSelecionada.valor_cobrado || 0).toLocaleString('pt-BR')}</p></div>
                  <div><p className="text-xs text-gray-500 mb-1">Valor Pago</p><p className="text-2xl font-bold text-emerald-600">R$ {(conciliacaoSelecionada.valor_pago || 0).toLocaleString('pt-BR')}</p></div>
                  <div><p className="text-xs text-gray-500 mb-1">Valor Glosa</p><p className="text-2xl font-bold text-rose-600">R$ {(conciliacaoSelecionada.valor_glosa || 0).toLocaleString('pt-BR')}</p></div>
                  <div><p className="text-xs text-gray-500 mb-1">Valor Recurso</p><p className="text-2xl font-bold text-purple-600">R$ {(conciliacaoSelecionada.valor_recurso || 0).toLocaleString('pt-BR')}</p></div>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-gray-500">Status:</p>
                <StatusBadge status={conciliacaoSelecionada.status} />
                {!temNotaFiscal(conciliacaoSelecionada) && (
                  <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">Nota Fiscal Pendente</span>
                )}
                {!temProtocolo(conciliacaoSelecionada) && (
                  <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">Protocolo Pendente</span>
                )}
              </div>
            </div>
            <div className="p-5 border-t bg-gray-50 flex justify-end">
              <button onClick={() => setModalOpen(false)} className="px-5 py-2 border border-gray-200 rounded-xl hover:bg-white text-gray-700 transition font-medium">Fechar</button>
            </div>
          </div>
        </div>
      )}
      
      {/* Modal de Personalização de Colunas */}
      {showColumnModal && (
        <ColumnVisibilityModal 
          isOpen={showColumnModal} 
          onClose={() => setShowColumnModal(false)} 
          columns={COLUMNS} 
          visibleColumns={visibleColumns} 
          onToggleColumn={handleToggleColumn} 
          onReset={handleResetColumns} 
        />
      )}
      
      {/* Modal de Ajuda */}
      <AjudaModal isOpen={ajudaModalOpen} onClose={() => setAjudaModalOpen(false)} />
    </div>
  )
}
