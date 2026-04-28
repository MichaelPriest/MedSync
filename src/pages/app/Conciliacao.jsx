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

const FilterDropdown = ({ options, value, onChange, label }) => {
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
        <Filter className="w-4 h-4 text-gray-400" />
        <span>{selected?.label || label || 'Filtrar'}</span>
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
  const nota_fiscal = metadata?.nota_fiscal?.numero || metadata?.nota_fiscal || null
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
    <div className="flex items-center gap-1 relative">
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
              
              <div className="flex justify-between items-center">
                <span className="text-gray-500">Status:</span>
                <StatusBadge status={conciliacao.status} />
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
        <button onClick={() => navigate(`/conciliacao/upload-nota-fiscal/${id}`)} className={`${buttonBase} ${getButtonClass(!nota_fiscal, 'text-sky-600 hover:bg-sky-50', 'text-sky-600 bg-sky-50', 'text-gray-300', Boolean(nota_fiscal))}`}>
          <Receipt className="w-4 h-4" />
        </button>
      </Tooltip>
      
      <Tooltip content={protocolo ? 'Protocolo já adicionado' : 'Adicionar protocolo'}>
        <button onClick={() => navigate(`/conciliacao/upload-protocolo/${id}`)} className={`${buttonBase} ${getButtonClass(!protocolo, 'text-purple-600 hover:bg-purple-50', 'text-purple-600 bg-purple-50', 'text-gray-300', Boolean(protocolo))}`}>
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
                  {visibleColumns.apresentacao && <td className="py-3 px-3 text-sm text-gray-500">{conc.data_processamento ? new Date(conc.data_processamento).toLocaleDateString('pt-BR') : '-'}</td>}
                  {visibleColumns.previsao && <td className="py-3 px-3 text-sm text-gray-500">{conc.data_pagamento ? new Date(conc.data_pagamento).toLocaleDateString('pt-BR') : '-'}</td>}
                  {visibleColumns.competencia && <td className="py-3 px-3 text-sm text-gray-500">{conc.data_competencia ? new Date(conc.data_competencia).toLocaleDateString('pt-BR') : '-'}</td>}
                  {visibleColumns.status && <td className="py-3 px-3"><StatusBadge status={conc.status} /></td>}
                  {visibleColumns.unidade && <td className="py-3 px-3 text-sm text-gray-600">{conc.unidades?.nome || '-'}</td>}
                  {visibleColumns.acoes && <td className="py-3 px-3"><ActionButtons conciliacao={conc} onRefresh={onRefresh} profile={profile} /></td>}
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
// COMPONENTE PRINCIPAL MODERNO
// =============================================
export default function Conciliacao() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { tenantAtual, unidadeAtual } = useTenant()
  
  const [loading, setLoading] = useState(true)
  const [conciliacoes, setConciliacoes] = useState([])
  const [filteredConciliacoes, setFilteredConciliacoes] = useState([])
  const [stats, setStats] = useState({ total: 0, pendentes: 0, processadas: 0, conciliadas: 0, canceladas: 0, comGlosa: 0, comRecurso: 0 })
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('todas')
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
  
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.VIEW_MODE, viewMode) }, [viewMode])
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.SORT_FIELD, sortField) }, [sortField])
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.SORT_DIRECTION, sortDirection) }, [sortDirection])
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.VISIBLE_COLUMNS, JSON.stringify(visibleColumns)) }, [visibleColumns])
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.COLUMN_WIDTHS, JSON.stringify(columnWidths)) }, [columnWidths])
  
  useEffect(() => { if (tenantAtual?.id) carregarConciliacoes() }, [tenantAtual, unidadeAtual, sortField, sortDirection])
  useEffect(() => { filtrarConciliacoes() }, [conciliacoes, searchTerm, statusFilter, dateFilter])
  useEffect(() => { setSelectAll(selectedRows.size === filteredConciliacoes.length && filteredConciliacoes.length > 0) }, [selectedRows, filteredConciliacoes])
  
  const carregarConciliacoes = async () => {
    setLoading(true)
    try {
      const tenantId = tenantAtual?.id
      if (!tenantId) { setConciliacoes([]); setLoading(false); return }
      
      let query = supabase.from('conciliacoes').select('*').eq('tenant_id', tenantId).order(sortField, { ascending: sortDirection === 'asc' })
      if (unidadeAtual?.id) query = query.eq('unidade_id', unidadeAtual.id)
      
      const { data: conciliacoesData, error } = await query
      if (error) throw error
      
      if (!conciliacoesData?.length) { setConciliacoes([]); setLoading(false); return }
      
      const unidadeIds = [...new Set(conciliacoesData.map(c => c.unidade_id).filter(Boolean))]
      const convenioIds = [...new Set(conciliacoesData.map(c => c.convenio_id).filter(Boolean))]
      
      const [unidadesResult, conveniosResult] = await Promise.all([
        unidadeIds.length ? supabase.from('unidades').select('id, nome').in('id', unidadeIds) : { data: [] },
        convenioIds.length ? supabase.from('convenios').select('id, nome').in('id', convenioIds) : { data: [] }
      ])
      
      const unidadesMap = (unidadesResult.data || []).reduce((acc, u) => ({ ...acc, [u.id]: u }), {})
      const conveniosMap = (conveniosResult.data || []).reduce((acc, c) => ({ ...acc, [c.id]: c }), {})
      
      const conciliacoesCompletas = conciliacoesData.map(c => ({ ...c, unidades: unidadesMap[c.unidade_id] || { nome: 'N/A' }, convenios: conveniosMap[c.convenio_id] || { nome: 'N/A' } }))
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
    } catch (error) { console.error('Erro:', error) } finally { setLoading(false) }
  }
  
  const filtrarConciliacoes = () => {
    let filtered = [...conciliacoes]
    if (searchTerm) filtered = filtered.filter(c => c.numero_lote?.toLowerCase().includes(searchTerm.toLowerCase()) || c.unidades?.nome?.toLowerCase().includes(searchTerm.toLowerCase()) || c.convenios?.nome?.toLowerCase().includes(searchTerm.toLowerCase()))
    if (statusFilter !== 'todas') {
      if (statusFilter === 'pendentes') filtered = filtered.filter(c => c.status === 'pendente')
      else if (statusFilter === 'processadas') filtered = filtered.filter(c => c.status === 'processada')
      else if (statusFilter === 'conciliadas') filtered = filtered.filter(c => c.status === 'conciliada')
      else if (statusFilter === 'canceladas') filtered = filtered.filter(c => c.status === 'cancelada')
      else if (statusFilter === 'com_glosa') filtered = filtered.filter(c => c.valor_glosa > 0)
      else if (statusFilter === 'com_recurso') filtered = filtered.filter(c => c.valor_recurso > 0)
    }
    if (dateFilter === 'hoje') { const hoje = new Date().toDateString(); filtered = filtered.filter(c => new Date(c.created_at).toDateString() === hoje) }
    else if (dateFilter === 'semana') { const umaSemana = new Date(); umaSemana.setDate(umaSemana.getDate() - 7); filtered = filtered.filter(c => new Date(c.created_at) >= umaSemana) }
    else if (dateFilter === 'mes') { const umMes = new Date(); umMes.setMonth(umMes.getMonth() - 1); filtered = filtered.filter(c => new Date(c.created_at) >= umMes) }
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
      const headers = ['ID', 'Pré-Nota', 'Convênio', 'Valor Cobrado', 'Valor Pago', 'Glosa', 'Recurso', 'Status', 'Unidade', 'Data Apresentação', 'Previsão Pagamento']
      const rows = selected.map(c => [
        c.id?.substring(0, 8), c.numero_lote || '', c.convenios?.nome || '',
        (c.valor_cobrado || 0).toFixed(2), (c.valor_pago || 0).toFixed(2),
        (c.valor_glosa || 0).toFixed(2), (c.valor_recurso || 0).toFixed(2),
        c.status, c.unidades?.nome || '',
        c.data_processamento ? new Date(c.data_processamento).toLocaleDateString('pt-BR') : '',
        c.data_pagamento ? new Date(c.data_pagamento).toLocaleDateString('pt-BR') : ''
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
      const headers = visibleCols.map(col => col.label)
      const rows = filteredConciliacoes.map(c => {
        const row = []
        visibleCols.forEach(col => {
          switch(col.key) {
            case 'id': row.push(c.id?.substring(0, 8)); break
            case 'pre_nota': row.push(c.numero_lote || ''); break
            case 'convenio': row.push(c.convenios?.nome || ''); break
            case 'valor': row.push((c.valor_cobrado || 0).toFixed(2)); break
            case 'apresentacao': row.push(c.data_processamento ? new Date(c.data_processamento).toLocaleDateString('pt-BR') : ''); break
            case 'previsao': row.push(c.data_pagamento ? new Date(c.data_pagamento).toLocaleDateString('pt-BR') : ''); break
            case 'competencia': row.push(c.data_competencia ? new Date(c.data_competencia).toLocaleDateString('pt-BR') : ''); break
            case 'status': row.push(c.status); break
            case 'unidade': row.push(c.unidades?.nome || ''); break
            default: row.push('')
          }
        })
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
            <p className="text-sm text-gray-500 mt-1">Total: {stats.total} conciliações cadastradas</p>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => setShowAlerts(!showAlerts)} className="relative p-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition shadow-sm">
              <Bell className="w-4 h-4 text-gray-600" />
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
              <input type="text" placeholder="Buscar por pré-nota, convênio ou unidade..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm bg-gray-50 focus:bg-white focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition" />
            </div>
            <FilterDropdown options={[{ value: 'todas', label: 'Todas' }, { value: 'pendentes', label: 'Pendentes' }, { value: 'processadas', label: 'Processadas' }, { value: 'conciliadas', label: 'Conciliadas' }, { value: 'canceladas', label: 'Canceladas' }, { value: 'com_glosa', label: 'Com Glosa' }, { value: 'com_recurso', label: 'Com Recurso' }]} value={statusFilter} onChange={(val) => { setStatusFilter(val); setActiveFilter(val === 'todas' ? null : val) }} label="Status" />
            <FilterDropdown options={[{ value: 'todos', label: 'Todos' }, { value: 'hoje', label: 'Hoje' }, { value: 'semana', label: 'Esta Semana' }, { value: 'mes', label: 'Este Mês' }]} value={dateFilter} onChange={setDateFilter} label="Período" />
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
        {viewMode === 'kanban' && <KanbanView conciliacoes={filteredConciliacoes} onViewDetails={handleViewConciliacao} onRefresh={carregarConciliacoes} profile={profile} />}
      </div>
      
      {/* Mass Actions Bar */}
      {selectedRows.size > 0 && (
        <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2 bg-white rounded-2xl shadow-2xl p-3 flex items-center gap-4 z-50 animate-slideIn border border-gray-100">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-emerald-500" />
            <span className="font-medium text-gray-900">{selectedRows.size} conciliação(ões) selecionada(s)</span>
          </div>
          <div className="w-px h-6 bg-gray-200"></div>
          <button onClick={handleMassExport} className="flex items-center gap-1.5 px-4 py-1.5 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl text-sm hover:from-sky-600 hover:to-indigo-600 transition font-medium">
            <Download className="w-4 h-4" /> Exportar
          </button>
          <button onClick={handleMassArchive} className="flex items-center gap-1.5 px-4 py-1.5 bg-amber-500 text-white rounded-xl text-sm hover:bg-amber-600 transition font-medium">
            <Archive className="w-4 h-4" /> Arquivar
          </button>
          <button onClick={handleMassDelete} className="flex items-center gap-1.5 px-4 py-1.5 bg-rose-500 text-white rounded-xl text-sm hover:bg-rose-600 transition font-medium">
            <Trash2 className="w-4 h-4" /> Excluir
          </button>
          <button onClick={() => { setSelectedRows(new Set()); setSelectAll(false) }} className="p-1.5 hover:bg-gray-100 rounded-lg transition">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>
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
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-500">Status:</p>
                <StatusBadge status={conciliacaoSelecionada.status} />
              </div>
            </div>
            <div className="p-5 border-t bg-gray-50 flex justify-end">
              <button onClick={() => setModalOpen(false)} className="px-5 py-2 border border-gray-200 rounded-xl hover:bg-white text-gray-700 transition font-medium">Fechar</button>
            </div>
          </div>
        </div>
      )}
      
      {/* Modals */}
      {showColumnModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full mx-4">
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg flex items-center gap-2"><Columns className="w-5 h-5 text-sky-600" /> Personalizar Colunas</h3>
              <button onClick={() => setShowColumnModal(false)} className="p-1 hover:bg-gray-100 rounded-lg"><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <div className="p-5">
              <p className="text-sm text-gray-500 mb-4">Selecione as colunas que deseja exibir:</p>
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {COLUMNS.map(col => (
                  <label key={col.key} className="flex items-center justify-between py-2 border-b border-gray-100">
                    <span className="text-sm text-gray-700">{col.label}</span>
                    <input type="checkbox" checked={visibleColumns[col.key]} onChange={() => handleToggleColumn(col.key)} className="w-4 h-4 text-sky-600 rounded border-gray-300 focus:ring-sky-500" />
                  </label>
                ))}
              </div>
            </div>
            <div className="p-5 border-t bg-gray-50 flex justify-between">
              <button onClick={handleResetColumns} className="px-4 py-2 text-gray-600 hover:text-gray-800 text-sm">Restaurar Padrão</button>
              <button onClick={() => setShowColumnModal(false)} className="px-5 py-2 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl hover:from-sky-600 hover:to-indigo-600 transition font-medium">Aplicar</button>
            </div>
          </div>
        </div>
      )}
      
      <AjudaModal isOpen={ajudaModalOpen} onClose={() => setAjudaModalOpen(false)} />
    </div>
  )
}
