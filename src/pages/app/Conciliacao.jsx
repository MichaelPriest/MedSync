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
  Info, Bell, Columns, Layout, Archive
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
// COMPONENTES REUTILIZÁVEIS
// =============================================

const Tooltip = ({ children, content }) => {
  const [show, setShow] = useState(false)
  return (
    <div className="relative inline-block">
      <span onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)} className="cursor-help">
        {children}
      </span>
      {show && (
        <div className="absolute z-50 px-2 py-1 text-xs text-white bg-gray-900 rounded shadow-lg -top-8 left-1/2 transform -translate-x-1/2 whitespace-nowrap">
          {content}
          <div className="absolute w-2 h-2 bg-gray-900 transform rotate-45 -bottom-1 left-1/2 -translate-x-1/2"></div>
        </div>
      )}
    </div>
  )
}

const StatusBadge = ({ status }) => {
  const styles = {
    conciliada: 'bg-green-100 text-green-700 border-green-200',
    pendente: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    processada: 'bg-blue-100 text-blue-700 border-blue-200',
    cancelada: 'bg-red-100 text-red-700 border-red-200'
  }
  const labels = { conciliada: 'Conciliada', pendente: 'Pendente', processada: 'Processada', cancelada: 'Cancelada' }
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${styles[status] || 'bg-gray-100'}`}>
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
      <button onClick={() => setIsOpen(!isOpen)} className="flex items-center gap-2 px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm">
        <Filter className="w-4 h-4" />
        <span>{selected?.label || label || 'Filtrar'}</span>
        <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {isOpen && (
        <div className="absolute left-0 mt-1 w-44 bg-white rounded-lg shadow-lg border py-1 z-50">
          {options.map((o) => (
            <button key={o.value} onClick={() => { onChange(o.value); setIsOpen(false) }} className="w-full px-3 py-1.5 text-left text-sm hover:bg-gray-50 flex items-center justify-between">
              {o.label}
              {value === o.value && <Check className="w-4 h-4 text-blue-600" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

const StatCard = ({ title, value, icon: Icon, color, onClick, active, subtitle }) => {
  const colors = { 
    blue: 'border-blue-200 bg-blue-50', 
    green: 'border-green-200 bg-green-50', 
    yellow: 'border-yellow-200 bg-yellow-50', 
    red: 'border-red-200 bg-red-50', 
    orange: 'border-orange-200 bg-orange-50', 
    purple: 'border-purple-200 bg-purple-50', 
    teal: 'border-teal-200 bg-teal-50' 
  }
  const textColors = { 
    blue: 'text-blue-600', 
    green: 'text-green-600', 
    yellow: 'text-yellow-600', 
    red: 'text-red-600', 
    orange: 'text-orange-600', 
    purple: 'text-purple-600', 
    teal: 'text-teal-600' 
  }
  
  return (
    <div className={`bg-white rounded-lg border p-3 cursor-pointer transition-all duration-200 hover:shadow-md ${active ? 'ring-2 ring-blue-500 shadow-md' : ''}`} onClick={onClick}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-gray-500">{title}</p>
          <p className={`text-xl font-bold ${active ? textColors[color] : 'text-gray-900'}`}>{value}</p>
          {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
        </div>
        <div className={`p-2 rounded-lg ${colors[color]}`}>
          <Icon className={`w-4 h-4 ${textColors[color]}`} />
        </div>
      </div>
    </div>
  )
}

// =============================================
// ACTION BUTTONS (COM QUICK VIEW EM OVERLAY)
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

  if (loading) return <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>

  return (
    <div className="flex items-center gap-0.5 relative">
      <Tooltip content="Visualizar detalhes">
        <button onClick={() => navigate(`/conciliacao/detalhes/${id}`)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded">
          <Eye className="w-4 h-4" />
        </button>
      </Tooltip>
      
      {/* Quick View - Versão em overlay (por cima) */}
      <div className="relative">
        <Tooltip content="Visualização rápida">
          <button 
            onMouseEnter={() => setShowQuickView(true)} 
            onMouseLeave={() => setShowQuickView(false)} 
            className="p-1.5 text-gray-600 hover:bg-gray-50 rounded"
          >
            <Info className="w-4 h-4" />
          </button>
        </Tooltip>
        
        {showQuickView && (
          <div 
            onMouseEnter={() => setShowQuickView(true)} 
            onMouseLeave={() => setShowQuickView(false)} 
            className="fixed z-50 bg-white rounded-lg shadow-2xl p-4 w-96 border-2"
            style={{
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              maxHeight: '80vh',
              overflowY: 'auto'
            }}
          >
            <div className="flex justify-between items-center mb-3 sticky top-0 bg-white pb-2 border-b">
              <h4 className="font-bold text-base">Prévia Rápida</h4>
              <button onClick={() => setShowQuickView(false)} className="p-1 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <div className="space-y-3 text-sm">
              <div className="bg-gray-50 p-3 rounded-lg">
                <p className="text-xs text-gray-500 uppercase mb-2">Informações Gerais</p>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Pré-Nota:</span>
                    <span className="font-medium">{conciliacao.numero_lote || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Convênio:</span>
                    <span className="font-medium">{conciliacao.convenios?.nome || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Unidade:</span>
                    <span className="font-medium">{conciliacao.unidades?.nome || 'N/A'}</span>
                  </div>
                </div>
              </div>
              
              <div className="bg-gray-50 p-3 rounded-lg">
                <p className="text-xs text-gray-500 uppercase mb-2">Valores</p>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Valor Cobrado:</span>
                    <span className="font-bold text-blue-600">R$ {(conciliacao.valor_cobrado || 0).toLocaleString('pt-BR')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Valor Pago:</span>
                    <span className="font-medium text-green-600">R$ {(conciliacao.valor_pago || 0).toLocaleString('pt-BR')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Valor Glosa:</span>
                    <span className="font-medium text-red-600">R$ {(conciliacao.valor_glosa || 0).toLocaleString('pt-BR')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Valor Recurso:</span>
                    <span className="font-medium text-purple-600">R$ {(conciliacao.valor_recurso || 0).toLocaleString('pt-BR')}</span>
                  </div>
                </div>
              </div>
              
              <div className="bg-gray-50 p-3 rounded-lg">
                <p className="text-xs text-gray-500 uppercase mb-2">Datas</p>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Apresentação:</span>
                    <span>{conciliacao.data_processamento ? new Date(conciliacao.data_processamento).toLocaleDateString('pt-BR') : 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Previsão:</span>
                    <span>{conciliacao.data_pagamento ? new Date(conciliacao.data_pagamento).toLocaleDateString('pt-BR') : 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Competência:</span>
                    <span>{conciliacao.data_competencia ? new Date(conciliacao.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</span>
                  </div>
                </div>
              </div>
              
              <div className="flex justify-between items-center">
                <span className="text-gray-500">Status:</span>
                <StatusBadge status={conciliacao.status} />
              </div>
              
              {conciliacao.observacoes && (
                <div className="bg-yellow-50 p-3 rounded-lg">
                  <p className="text-xs text-gray-500 uppercase mb-1">Observações</p>
                  <p className="text-xs text-gray-700">{conciliacao.observacoes}</p>
                </div>
              )}
              
              <button 
                onClick={() => { setShowQuickView(false); onViewDetails && onViewDetails(conciliacao) }} 
                className="mt-2 w-full px-3 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 transition font-medium"
              >
                Ver Detalhes Completos
              </button>
            </div>
          </div>
        )}
      </div>

      <Tooltip content={recebido ? 'Recebimento já registrado' : 'Registrar recebimento'}>
        <button onClick={() => navigate(`/conciliacao/recebimento/${id}`)} className={`p-1.5 rounded ${getButtonClass(!recebido, 'text-green-600 hover:bg-green-50', 'text-green-600 bg-green-50', 'text-gray-300', recebido)}`}>
          <DollarSign className="w-4 h-4" />
        </button>
      </Tooltip>
      
      <Tooltip content={!recebido ? '⚠️ Registrar recebimento primeiro' : 'Glosas'}>
        <button onClick={() => { if (!recebido) return notify.error('Registre o recebimento antes'); navigate(`/conciliacao/glosas/${id}`) }} className={`p-1.5 rounded ${getButtonClass(recebido, 'text-blue-600 hover:bg-blue-50', 'text-green-600 bg-green-50', 'text-gray-300', hasGlosa || hasRecurso)}`}>
          <FileText className="w-4 h-4" />
        </button>
      </Tooltip>
      
      <Tooltip content={!hasGlosa ? '⚠️ Registrar glosa primeiro' : 'Recursos'}>
        <button onClick={() => { if (!hasGlosa) return notify.error('Registre uma glosa antes'); navigate(`/conciliacao/recursos/${id}`) }} className={`p-1.5 rounded ${getButtonClass(hasGlosa, 'bg-orange-100 text-orange-700 hover:bg-orange-200', 'text-green-600 bg-green-50', 'text-gray-300', hasRecurso)}`}>
          <RecursosIcon className="w-4 h-4" />
        </button>
      </Tooltip>
      
      <Tooltip content={!hasRecurso ? 'Nenhum recurso' : 'Pagamento do recurso'}>
        <button onClick={() => { if (!hasRecurso) return notify.error('Nenhum recurso registrado'); navigate(`/conciliacao/recebimento-recurso/${id}`) }} className={`p-1.5 rounded ${getButtonClass(hasRecurso, 'text-green-600 hover:bg-green-50', 'text-green-600 bg-green-50', 'text-gray-300', recursoRecebido)}`}>
          <CheckCircle className="w-4 h-4" />
        </button>
      </Tooltip>
      
      <Tooltip content={nota_fiscal ? 'Nota fiscal já adicionada' : 'Adicionar nota fiscal'}>
        <button onClick={() => navigate(`/conciliacao/upload-nota-fiscal/${id}`)} className={`p-1.5 rounded ${getButtonClass(!nota_fiscal, 'text-blue-600 hover:bg-blue-50', 'text-blue-600 bg-blue-50', 'text-gray-300', Boolean(nota_fiscal))}`}>
          <Receipt className="w-4 h-4" />
        </button>
      </Tooltip>
      
      <Tooltip content={protocolo ? 'Protocolo já adicionado' : 'Adicionar protocolo'}>
        <button onClick={() => navigate(`/conciliacao/upload-protocolo/${id}`)} className={`p-1.5 rounded ${getButtonClass(!protocolo, 'text-purple-600 hover:bg-purple-50', 'text-purple-600 bg-purple-50', 'text-gray-300', Boolean(protocolo))}`}>
          <Hash className="w-4 h-4" />
        </button>
      </Tooltip>
      
      <Tooltip content={arquivo_xml_url ? 'XML já enviado' : 'Upload XML'}>
        <button onClick={() => navigate(`/conciliacao/upload-xml/${id}`)} className={`p-1.5 rounded ${getButtonClass(!arquivo_xml_url, 'text-indigo-600 hover:bg-indigo-50', 'text-indigo-600 bg-indigo-50', 'text-gray-300', Boolean(arquivo_xml_url))}`}>
          <FileCode className="w-4 h-4" />
        </button>
      </Tooltip>
      
      {isAdmin && (
        <Tooltip content={isConciliada ? 'Finalizada' : !recebido ? 'Registre o recebimento' : !podeFinalizar ? 'Pendências' : 'Finalizar'}>
          <button onClick={() => !isConciliada && podeFinalizar && handleFinalizar()} disabled={isConciliada || !podeFinalizar} className={`p-1.5 rounded ${getButtonClass(!isConciliada && podeFinalizar, 'text-green-600 hover:bg-green-50', isConciliada ? 'text-gray-300' : 'text-green-300')}`}>
            <CheckCircle className="w-4 h-4" />
          </button>
        </Tooltip>
      )}
      
      <Tooltip content="Listar conciliações associadas">
        <button onClick={() => navigate(`/conciliacao/listar/${id}`)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded">
          <List className="w-4 h-4" />
        </button>
      </Tooltip>
      
      <Tooltip content="Ver resumo estatístico">
        <button onClick={() => navigate(`/conciliacao/resumo/${id}`)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded">
          <PieChart className="w-4 h-4" />
        </button>
      </Tooltip>
      
      {isAdmin && (
        <>
          <Tooltip content={isConciliada ? 'Finalizada' : 'Editar'}>
            <button onClick={() => !isConciliada && navigate(`/conciliacao/editar/${id}`)} disabled={isConciliada} className={`p-1.5 rounded ${getButtonClass(!isConciliada, 'text-orange-600 hover:bg-orange-50', 'text-gray-300')}`}>
              <Edit className="w-4 h-4" />
            </button>
          </Tooltip>
          <Tooltip content={isConciliada ? 'Finalizada' : 'Excluir'}>
            <button onClick={() => !isConciliada && handleDelete()} disabled={isConciliada} className={`p-1.5 rounded ${getButtonClass(!isConciliada, 'text-red-600 hover:bg-red-50', 'text-gray-300')}`}>
              <Trash2 className="w-4 h-4" />
            </button>
          </Tooltip>
        </>
      )}
    </div>
  )
}

// =============================================
// VISUALIZAÇÃO: Tabela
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
    <div className="bg-white rounded-lg border overflow-hidden">
      <div className="overflow-x-auto" style={{ maxHeight: 'calc(100vh - 280px)' }}>
        <table className="w-full">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="w-8 py-2.5 px-2">
                <input type="checkbox" checked={selectAll && paginatedData.length > 0} onChange={onSelectAll} className="w-4 h-4 rounded border-gray-300" />
              </th>
              {columns.filter(col => visibleColumns[col.key]).map(col => (
                <th key={col.key} className="text-left py-2.5 px-2 text-xs font-medium text-gray-500 cursor-pointer hover:text-gray-700 group relative" style={{ width: columnWidths[col.key] }} onClick={() => col.key !== 'acoes' && onSort(col.key)}>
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
          <tbody className="divide-y">
            {paginatedData.length === 0 ? (
              <tr>
                <td colSpan={columns.filter(c => visibleColumns[c.key]).length + 1} className="text-center py-8 text-gray-500">
                  Nenhuma conciliação encontrada
                </td>
              </tr>
            ) : (
              paginatedData.map((conc) => (
                <tr key={conc.id} className="hover:bg-gray-50">
                  <td className="py-2.5 px-2">
                    <input type="checkbox" checked={selectedRows.has(conc.id)} onChange={() => onSelectRow(conc.id)} className="w-4 h-4 rounded border-gray-300" />
                  </td>
                  {visibleColumns.id && <td className="py-2.5 px-2 text-xs font-mono text-gray-500">{conc.id?.substring(0, 8)}...</td>}
                  {visibleColumns.pre_nota && <td className="py-2.5 px-2 text-sm">{conc.numero_lote || '-'}</td>}
                  {visibleColumns.convenio && <td className="py-2.5 px-2 text-sm">{conc.convenios?.nome || '-'}</td>}
                  {visibleColumns.valor && <td className="py-2.5 px-2 text-sm text-right font-medium">R$ {(conc.valor_cobrado || 0).toLocaleString('pt-BR')}</td>}
                  {visibleColumns.apresentacao && <td className="py-2.5 px-2 text-sm">{conc.data_processamento ? new Date(conc.data_processamento).toLocaleDateString('pt-BR') : '-'}</td>}
                  {visibleColumns.previsao && <td className="py-2.5 px-2 text-sm">{conc.data_pagamento ? new Date(conc.data_pagamento).toLocaleDateString('pt-BR') : '-'}</td>}
                  {visibleColumns.competencia && <td className="py-2.5 px-2 text-sm">{conc.data_competencia ? new Date(conc.data_competencia).toLocaleDateString('pt-BR') : '-'}</td>}
                  {visibleColumns.status && <td className="py-2.5 px-2 text-center"><StatusBadge status={conc.status} /></td>}
                  {visibleColumns.unidade && <td className="py-2.5 px-2 text-sm">{conc.unidades?.nome || '-'}</td>}
                  {visibleColumns.acoes && <td className="py-2.5 px-2"><ActionButtons conciliacao={conc} onRefresh={onRefresh} profile={profile} /></td>}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {conciliacoes.length > 0 && (
        <div className="flex items-center justify-between px-4 py-2.5 border-t">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <span>Mostrar</span>
            <select value={pagination.itemsPerPage} onChange={(e) => onItemsPerPageChange(Number(e.target.value))} className="px-2 py-1 border rounded">
              <option value={10}>10</option><option value={25}>25</option><option value={50}>50</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => onPageChange(pagination.current - 1)} disabled={pagination.current === 1} className="p-1.5 border rounded disabled:opacity-50">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm">{pagination.current} / {totalPages || 1}</span>
            <button onClick={() => onPageChange(pagination.current + 1)} disabled={pagination.current === totalPages} className="p-1.5 border rounded disabled:opacity-50">
              <ChevronRightIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// VISUALIZAÇÃO: Kanban
// =============================================
const KanbanView = ({ conciliacoes, onViewDetails, onRefresh, profile }) => {
  const groups = {
    pendente: conciliacoes.filter(c => c.status === 'pendente'),
    processada: conciliacoes.filter(c => c.status === 'processada'),
    conciliada: conciliacoes.filter(c => c.status === 'conciliada'),
    cancelada: conciliacoes.filter(c => c.status === 'cancelada')
  }
  const config = { pendente: { title: 'Pendentes', color: 'bg-yellow-50' }, processada: { title: 'Processadas', color: 'bg-blue-50' }, conciliada: { title: 'Conciliadas', color: 'bg-green-50' }, cancelada: { title: 'Canceladas', color: 'bg-red-50' } }
  
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {Object.entries(groups).map(([status, items]) => (
        <div key={status} className={`rounded-lg border ${config[status].color} p-3`}>
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold">{config[status].title}</h3>
            <span className="px-2 py-0.5 bg-white rounded-full text-xs font-medium">{items.length}</span>
          </div>
          <div className="space-y-2 max-h-[70vh] overflow-y-auto">
            {items.map(conc => (
              <div key={conc.id} className="bg-white rounded-lg p-3 shadow-sm border hover:shadow-md transition-all cursor-pointer" onClick={() => onViewDetails(conc)}>
                <p className="font-medium text-sm">{conc.numero_lote || 'Sem número'}</p>
                <p className="text-xs text-gray-500 mt-1">{conc.convenios?.nome}</p>
                <p className="text-xs font-bold mt-2">R$ {conc.valor_cobrado?.toLocaleString('pt-BR')}</p>
                <div className="mt-2 pt-2 border-t">
                  <ActionButtons conciliacao={conc} onRefresh={onRefresh} profile={profile} />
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
// VISUALIZAÇÃO: Calendário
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
    return conciliacoes.filter(c => c.data_processamento === dateStr)
  }
  
  const { daysInMonth, startingDayOfWeek } = getDaysInMonth(currentDate)
  
  return (
    <div className="bg-white rounded-lg border p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold">{monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}</h3>
        <div className="flex gap-2">
          <button onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))} className="p-1.5 border rounded-lg hover:bg-gray-50">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))} className="p-1.5 border rounded-lg hover:bg-gray-50">
            <ChevronRightIcon className="w-4 h-4" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 mb-2">
        {weekDays.map(day => (<div key={day} className="text-center text-xs font-medium text-gray-500 py-2">{day}</div>))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: startingDayOfWeek }).map((_, i) => (<div key={`empty-${i}`} className="h-24 bg-gray-50 rounded-lg"></div>))}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), i + 1)
          const concs = getConciliacoesByDate(date)
          const isToday = new Date().toDateString() === date.toDateString()
          return (
            <div key={i} className={`h-24 border rounded-lg p-1 cursor-pointer hover:shadow-md ${isToday ? 'bg-blue-50' : ''}`} onClick={() => concs.length === 1 && onViewDetails(concs[0])}>
              <div className="flex justify-between items-start">
                <span className={`text-xs font-medium ${isToday ? 'text-blue-600' : 'text-gray-700'}`}>{i + 1}</span>
                {concs.length > 0 && <span className="px-1.5 py-0.5 bg-blue-100 text-blue-700 rounded-full text-xs">{concs.length}</span>}
              </div>
              <div className="mt-1 space-y-1">
                {concs.slice(0, 2).map(conc => (<div key={conc.id} className="text-xs truncate hover:underline" onClick={(e) => { e.stopPropagation(); onViewDetails(conc) }}>{conc.numero_lote}</div>))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// =============================================
// VISUALIZAÇÃO: Gantt
// =============================================
const GanttView = ({ conciliacoes, onViewDetails }) => {
  const [zoom, setZoom] = useState(7)
  const dates = conciliacoes.map(c => c.data_pagamento).filter(Boolean)
  const min = dates.length ? new Date(Math.min(...dates.map(d => new Date(d)))) : new Date()
  const max = dates.length ? new Date(Math.max(...dates.map(d => new Date(d)))) : new Date()
  const totalDays = Math.ceil((max - min) / (1000 * 60 * 60 * 24)) + 30
  const columns = Math.ceil(totalDays / zoom)
  
  const columnDates = []
  for (let i = 0; i <= columns; i++) { const date = new Date(min); date.setDate(min.getDate() + (i * zoom)); columnDates.push(date) }
  
  const getPosition = (date) => {
    if (!date) return { left: 0, width: 0 }
    const diffDays = Math.ceil((new Date(date) - min) / (1000 * 60 * 60 * 24))
    return { left: Math.max(0, (diffDays / zoom) * 100), width: 100 }
  }
  
  const getStatusColor = (status) => ({ conciliada: 'bg-green-500', pendente: 'bg-yellow-500', processada: 'bg-blue-500' }[status] || 'bg-gray-500')
  
  return (
    <div className="bg-white rounded-lg border overflow-hidden">
      <div className="p-3 border-b bg-gray-50 flex justify-between items-center">
        <h3 className="font-semibold">Cronograma de Pagamentos</h3>
        <select value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="px-2 py-1 border rounded text-sm">
          <option value={3}>3 dias</option><option value={7}>7 dias</option><option value={14}>14 dias</option><option value={30}>30 dias</option>
        </select>
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-[800px]">
          <div className="flex border-b">
            <div className="w-48 flex-shrink-0 p-2 bg-gray-50 font-medium text-sm">Conciliação</div>
            <div className="flex-1 flex">
              {columnDates.map((date, idx) => (<div key={idx} className="flex-1 text-center text-xs text-gray-500 p-2 border-l" style={{ minWidth: '60px' }}>{date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</div>))}
            </div>
          </div>
          {conciliacoes.map(conc => {
            const { left, width } = getPosition(conc.data_pagamento)
            const diasRestantes = conc.data_pagamento ? Math.ceil((new Date(conc.data_pagamento) - new Date()) / (1000 * 60 * 60 * 24)) : null
            return (
              <div key={conc.id} className="flex border-b hover:bg-gray-50 cursor-pointer" onClick={() => onViewDetails(conc)}>
                <div className="w-48 flex-shrink-0 p-2">
                  <p className="font-medium text-sm truncate">{conc.numero_lote || 'N/A'}</p>
                  <p className="text-xs text-gray-500">{conc.convenios?.nome}</p>
                  {diasRestantes !== null && <p className={`text-xs ${diasRestantes < 0 ? 'text-red-600' : 'text-green-600'}`}>{diasRestantes < 0 ? `${Math.abs(diasRestantes)} dias atrás` : `${diasRestantes} dias restantes`}</p>}
                </div>
                <div className="flex-1 relative p-2">
                  <div className={`absolute h-8 rounded-full ${getStatusColor(conc.status)} opacity-80 hover:opacity-100 transition`} style={{ left: `${left}%`, width: `${width}%`, top: '8px' }}>
                    <div className="px-2 py-1 text-xs text-white truncate">R$ {conc.valor_cobrado?.toLocaleString('pt-BR')}</div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// =============================================
// MODAL: Personalizar Colunas
// =============================================
const ColumnVisibilityModal = ({ isOpen, onClose, columns, visibleColumns, onToggleColumn, onReset }) => {
  if (!isOpen) return null
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4">
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="font-bold flex items-center gap-2"><Columns className="w-5 h-5" /> Personalizar Colunas</h3>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-4">
          <p className="text-sm text-gray-600 mb-4">Selecione as colunas que deseja exibir:</p>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {columns.map(col => (
              <label key={col.key} className="flex items-center justify-between py-2 border-b">
                <span className="text-sm text-gray-700">{col.label}</span>
                <input type="checkbox" checked={visibleColumns[col.key]} onChange={() => onToggleColumn(col.key)} className="w-4 h-4 text-blue-600 rounded" />
              </label>
            ))}
          </div>
        </div>
        <div className="p-4 border-t bg-gray-50 flex justify-between">
          <button onClick={onReset} className="px-4 py-2 text-gray-600 hover:text-gray-800 text-sm">Restaurar Padrão</button>
          <button onClick={onClose} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm">Aplicar</button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// BARRA DE AÇÕES EM MASSA
// =============================================
const MassActionsBar = ({ selectedCount, onExport, onDelete, onArchive, onClear }) => {
  return (
    <div className="fixed bottom-4 left-1/2 transform -translate-x-1/2 bg-gradient-to-r from-blue-600 to-indigo-700 text-white rounded-lg shadow-xl p-3 flex items-center gap-4 z-50 animate-slide-up">
      <div className="flex items-center gap-2">
        <CheckCircle className="w-5 h-5" />
        <span className="font-medium">{selectedCount} conciliação(ões) selecionada(s)</span>
      </div>
      <div className="w-px h-6 bg-white/30"></div>
      <button onClick={onExport} className="flex items-center gap-1.5 px-3 py-1.5 bg-white text-blue-700 rounded-lg text-sm hover:bg-gray-100 transition font-medium">
        <Download className="w-4 h-4" /> Exportar
      </button>
      <button onClick={onArchive} className="flex items-center gap-1.5 px-3 py-1.5 bg-yellow-600 text-white rounded-lg text-sm hover:bg-yellow-700 transition">
        <Archive className="w-4 h-4" /> Arquivar
      </button>
      <button onClick={onDelete} className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700 transition">
        <Trash2 className="w-4 h-4" /> Excluir
      </button>
      <button onClick={onClear} className="p-1.5 hover:bg-white/20 rounded transition">
        <X className="w-4 h-4" />
      </button>
    </div>
  )
}

// =============================================
// PAINEL DE ALERTAS
// =============================================
const AlertsPanel = ({ conciliacoes, onClose }) => {
  const [alerts, setAlerts] = useState([])
  
  useEffect(() => {
    const novosAlertas = []
    conciliacoes.forEach(conc => {
      if (conc.data_pagamento) {
        const dias = Math.ceil((new Date(conc.data_pagamento) - new Date()) / (1000 * 60 * 60 * 24))
        if (dias <= 5 && dias >= 0) {
          novosAlertas.push({ id: conc.id, type: 'warning', title: 'Vencimento Próximo', message: `Conciliação ${conc.numero_lote} vence em ${dias} dias`, conciliacao: conc, severity: dias <= 2 ? 'high' : 'medium' })
        }
        if (dias < 0) {
          novosAlertas.push({ id: conc.id, type: 'error', title: 'Pagamento Atrasado', message: `Conciliação ${conc.numero_lote} está atrasada há ${Math.abs(dias)} dias`, conciliacao: conc, severity: 'high' })
        }
      }
      if (conc.valor_glosa > 0 && conc.valor_recurso === 0) {
        novosAlertas.push({ id: `${conc.id}-glosa`, type: 'warning', title: 'Glosa Pendente', message: `Conciliação ${conc.numero_lote} possui glosa de R$ ${conc.valor_glosa.toLocaleString('pt-BR')}`, conciliacao: conc, severity: 'medium' })
      }
    })
    setAlerts(novosAlertas)
  }, [conciliacoes])
  
  const getAlertIcon = (type) => type === 'error' ? <AlertCircle className="w-5 h-5 text-red-500" /> : <AlertTriangle className="w-5 h-5 text-yellow-500" />
  const getAlertBg = (severity) => severity === 'high' ? 'bg-red-50 border-red-200' : 'bg-yellow-50 border-yellow-200'
  
  return (
    <div className="fixed right-4 top-20 w-96 z-50 space-y-2 max-h-[80vh] overflow-y-auto">
      <div className="bg-white rounded-lg shadow-lg border p-3 sticky top-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-blue-600" />
            <h3 className="font-bold text-gray-900">Alertas e Notificações</h3>
            <span className="px-2 py-0.5 bg-red-100 text-red-600 rounded-full text-xs">{alerts.length}</span>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
      {alerts.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm border p-8 text-center">
          <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-2" />
          <p className="text-gray-500">Nenhum alerta no momento</p>
        </div>
      ) : (
        alerts.map((alert) => (
          <div key={alert.id} className={`${getAlertBg(alert.severity)} rounded-lg shadow-sm border p-3 cursor-pointer hover:shadow-md transition`} onClick={() => window.open(`/conciliacao/detalhes/${alert.conciliacao.id}`, '_blank')}>
            <div className="flex items-start gap-3">
              {getAlertIcon(alert.type)}
              <div className="flex-1">
                <p className="font-medium text-gray-900 text-sm">{alert.title}</p>
                <p className="text-xs text-gray-600 mt-1">{alert.message}</p>
                <p className="text-xs text-gray-400 mt-2">{alert.conciliacao.unidades?.nome} • {alert.conciliacao.convenios?.nome}</p>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  )
}

// =============================================
// MODAL DE AJUDA
// =============================================
const AjudaModal = ({ isOpen, onClose }) => {
  if (!isOpen) return null
  
  const botoesInfo = [
    { icone: <Eye className="w-5 h-5" />, nome: "Visualizar", descricao: "Exibe todos os detalhes da conciliação" },
    { icone: <DollarSign className="w-5 h-5" />, nome: "Registrar Recebimento", descricao: "Registra o valor pago pela operadora" },
    { icone: <FileText className="w-5 h-5" />, nome: "Adicionar Glosa", descricao: "Registra valores glosados" },
    { icone: <RecursosIcon className="w-5 h-5" />, nome: "Registrar Recurso", descricao: "Cria recurso contestando glosa" },
    { icone: <CheckCircle className="w-5 h-5" />, nome: "Finalizar", descricao: "Finaliza a conciliação" },
  ]
  
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[85vh] overflow-hidden mx-4">
        <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-blue-600 to-indigo-700">
          <h3 className="text-xl font-bold text-white">📖 Guia dos Botões</h3>
          <button onClick={onClose} className="text-white hover:text-blue-200"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-6 overflow-y-auto max-h-[calc(85vh-70px)]">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {botoesInfo.map((botao, idx) => (
              <div key={idx} className="border rounded-lg p-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 rounded-lg bg-gray-100 text-blue-600">{botao.icone}</div>
                  <h4 className="font-semibold text-gray-900">{botao.nome}</h4>
                </div>
                <p className="text-sm text-gray-600">{botao.descricao}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="p-4 border-t bg-gray-50 flex justify-end">
          <button onClick={onClose} className="px-4 py-2 bg-blue-600 text-white rounded-lg">Entendi</button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL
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
  const [massActionLoading, setMassActionLoading] = useState(false)
  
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
    
    if (selected.length === 0) {
      notify.error('Nenhuma conciliação selecionada para exportar')
      return
    }
    
    try {
      const headers = ['ID', 'Pré-Nota', 'Convênio', 'Valor Cobrado', 'Valor Pago', 'Glosa', 'Recurso', 'Status', 'Unidade', 'Data Apresentação', 'Previsão Pagamento']
      const rows = selected.map(c => [
        c.id?.substring(0, 8),
        c.numero_lote || '',
        c.convenios?.nome || '',
        (c.valor_cobrado || 0).toFixed(2),
        (c.valor_pago || 0).toFixed(2),
        (c.valor_glosa || 0).toFixed(2),
        (c.valor_recurso || 0).toFixed(2),
        c.status,
        c.unidades?.nome || '',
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
    } catch (error) {
      console.error('Erro na exportação:', error)
      notify.error('Erro ao exportar conciliações')
    }
  }
  
  const handleMassDelete = async () => {
    if (selectedRows.size === 0) {
      notify.error('Nenhuma conciliação selecionada para excluir')
      return
    }
    
    if (!confirm(`⚠️ Atenção!\n\nDeseja excluir permanentemente ${selectedRows.size} conciliação(ões)?\n\nEsta ação não pode ser desfeita.`)) {
      return
    }
    
    const loadingToast = notify.loading(`Excluindo ${selectedRows.size} conciliação(ões)...`)
    
    try {
      let successCount = 0
      let errorCount = 0
      
      for (const id of selectedRows) {
        const { error } = await supabase.from('conciliacoes').delete().eq('id', id)
        if (error) {
          console.error(`Erro ao excluir ${id}:`, error)
          errorCount++
        } else {
          successCount++
        }
      }
      
      notify.dismiss(loadingToast)
      
      if (errorCount === 0) {
        notify.success(`✅ ${successCount} conciliação(ões) excluída(s) com sucesso!`)
      } else {
        notify.warning(`⚠️ ${successCount} excluída(s), ${errorCount} erro(s)`)
      }
      
      setSelectedRows(new Set())
      carregarConciliacoes()
    } catch (error) {
      notify.dismiss(loadingToast)
      console.error('Erro ao excluir conciliações:', error)
      notify.error('Erro ao excluir conciliações')
    }
  }
  
  const handleMassArchive = async () => {
    if (selectedRows.size === 0) {
      notify.error('Nenhuma conciliação selecionada para arquivar')
      return
    }
    
    if (!confirm(`Arquivar ${selectedRows.size} conciliação(ões)?\n\nAs conciliações serão movidas para o status "Cancelada".`)) {
      return
    }
    
    const loadingToast = notify.loading(`Arquivando ${selectedRows.size} conciliação(ões)...`)
    
    try {
      let successCount = 0
      let errorCount = 0
      
      for (const id of selectedRows) {
        const { error } = await supabase.from('conciliacoes').update({ status: 'cancelada' }).eq('id', id)
        if (error) {
          errorCount++
        } else {
          successCount++
        }
      }
      
      notify.dismiss(loadingToast)
      
      if (errorCount === 0) {
        notify.success(`📦 ${successCount} conciliação(ões) arquivada(s) com sucesso!`)
      } else {
        notify.warning(`⚠️ ${successCount} arquivada(s), ${errorCount} erro(s)`)
      }
      
      setSelectedRows(new Set())
      carregarConciliacoes()
    } catch (error) {
      notify.dismiss(loadingToast)
      console.error('Erro ao arquivar conciliações:', error)
      notify.error('Erro ao arquivar conciliações')
    }
  }
  
  const handleExport = () => {
    if (filteredConciliacoes.length === 0) {
      notify.error('Nenhuma conciliação para exportar')
      return
    }
    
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
    } catch (error) {
      console.error('Erro na exportação:', error)
      notify.error('Erro ao exportar conciliações')
    }
  }
  
  const handleViewConciliacao = (conc) => { setConciliacaoSelecionada(conc); setModalOpen(true) }
  const filtrarPorStatus = (statusKey, filterValue) => {
    if (activeFilter === statusKey) { setActiveFilter(null); setStatusFilter('todas') }
    else { setActiveFilter(statusKey); setStatusFilter(filterValue) }
  }
  
  const pagination = { current: currentPage, itemsPerPage, totalPages: Math.ceil(filteredConciliacoes.length / itemsPerPage) }
  
  if (loading) return <div className="flex items-center justify-center h-screen bg-gray-50"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div></div>
  
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b px-4 py-3 sticky top-0 z-10">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue-600" />
              Conciliações
            </h1>
            <p className="text-sm text-gray-600">Total: {stats.total} conciliações</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setShowAlerts(!showAlerts)} className="relative p-2 border rounded-lg hover:bg-gray-50">
              <Bell className="w-4 h-4" />
            </button>
            <div className="flex border rounded-lg overflow-hidden">
              <button onClick={() => setViewMode('table')} className={`p-1.5 px-3 text-sm ${viewMode === 'table' ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}>
                <List className="w-4 h-4" />
              </button>
              <button onClick={() => setViewMode('kanban')} className={`p-1.5 px-3 text-sm ${viewMode === 'kanban' ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}>
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button onClick={() => setViewMode('calendar')} className={`p-1.5 px-3 text-sm ${viewMode === 'calendar' ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}>
                <Calendar className="w-4 h-4" />
              </button>
              <button onClick={() => setViewMode('gantt')} className={`p-1.5 px-3 text-sm ${viewMode === 'gantt' ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}>
                <Layout className="w-4 h-4" />
              </button>
            </div>
            {viewMode === 'table' && (
              <button onClick={() => setShowColumnModal(true)} className="p-2 border rounded-lg hover:bg-gray-50">
                <Columns className="w-4 h-4" />
              </button>
            )}
            <button onClick={carregarConciliacoes} className="p-2 border rounded-lg hover:bg-gray-50">
              <RefreshCw className="w-4 h-4" />
            </button>
            <button onClick={handleMassExport} disabled={massActionLoading} className="...">
              {massActionLoading ? <Loader className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              Exportar
            </button>
            <button onClick={() => setAjudaModalOpen(true)} className="p-2 border rounded-lg hover:bg-gray-50 text-gray-600 hover:text-blue-600">
              <HelpCircle className="w-4 h-4" />
            </button>
            <button onClick={() => navigate('/conciliacao/nova')} className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm">
              <Plus className="w-4 h-4" /> Nova
            </button>
          </div>
        </div>
      </div>
      
      <div className="p-4">
        <div className="grid grid-cols-2 lg:grid-cols-8 gap-2 mb-4">
          <StatCard title="Total" value={stats.total} icon={FileText} color="blue" active={activeFilter === 'total'} onClick={() => filtrarPorStatus('total', 'todas')} />
          <StatCard title="Pendentes" value={stats.pendentes} icon={Clock} color="yellow" active={activeFilter === 'pendentes'} onClick={() => filtrarPorStatus('pendentes', 'pendentes')} />
          <StatCard title="Processadas" value={stats.processadas} icon={RefreshCw} color="blue" active={activeFilter === 'processadas'} onClick={() => filtrarPorStatus('processadas', 'processadas')} />
          <StatCard title="Finalizadas" value={stats.conciliadas} icon={CheckCircle} color="green" active={activeFilter === 'conciliadas'} onClick={() => filtrarPorStatus('conciliadas', 'conciliadas')} />
          <StatCard title="Canceladas" value={stats.canceladas} icon={X} color="red" active={activeFilter === 'canceladas'} onClick={() => filtrarPorStatus('canceladas', 'canceladas')} />
          <StatCard title="Com Glosa" value={stats.comGlosa} icon={AlertCircle} color="orange" active={activeFilter === 'com_glosa'} onClick={() => filtrarPorStatus('com_glosa', 'com_glosa')} />
          <StatCard title="Com Recurso" value={stats.comRecurso} icon={FileWarning} color="purple" active={activeFilter === 'com_recurso'} onClick={() => filtrarPorStatus('com_recurso', 'com_recurso')} />
          <StatCard title="% Conciliação" value={`${stats.total > 0 ? ((stats.conciliadas / stats.total) * 100).toFixed(0) : 0}%`} icon={TrendingUp} color="teal" active={false} onClick={() => {}} />
        </div>
        
        <div className="bg-white rounded-lg border p-3 mb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input type="text" placeholder="Buscar..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-9 pr-3 py-1.5 border rounded-lg text-sm" />
            </div>
            <FilterDropdown options={[{ value: 'todas', label: 'Todas' }, { value: 'pendentes', label: 'Pendentes' }, { value: 'processadas', label: 'Processadas' }, { value: 'conciliadas', label: 'Conciliadas' }, { value: 'canceladas', label: 'Canceladas' }, { value: 'com_glosa', label: 'Com Glosa' }, { value: 'com_recurso', label: 'Com Recurso' }]} value={statusFilter} onChange={(val) => { setStatusFilter(val); setActiveFilter(val === 'todas' ? null : val) }} label="Status" />
            <FilterDropdown options={[{ value: 'todos', label: 'Todos' }, { value: 'hoje', label: 'Hoje' }, { value: 'semana', label: 'Esta Semana' }, { value: 'mes', label: 'Este Mês' }]} value={dateFilter} onChange={setDateFilter} label="Período" />
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Calendar className="w-4 h-4" />
              {new Date().toLocaleDateString('pt-BR')}
            </div>
          </div>
        </div>
        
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
        {viewMode === 'calendar' && <CalendarView conciliacoes={filteredConciliacoes} onViewDetails={handleViewConciliacao} />}
        {viewMode === 'gantt' && <GanttView conciliacoes={filteredConciliacoes} onViewDetails={handleViewConciliacao} />}
      </div>
      
      {selectedRows.size > 0 && (
        <MassActionsBar 
          selectedCount={selectedRows.size} 
          onExport={handleMassExport} 
          onDelete={handleMassDelete} 
          onArchive={handleMassArchive} 
          onClear={() => { setSelectedRows(new Set()); setSelectAll(false) }} 
        />
      )}
      
      {showAlerts && <AlertsPanel conciliacoes={conciliacoes} onClose={() => setShowAlerts(false)} />}
      
      {modalOpen && conciliacaoSelecionada && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[85vh] overflow-hidden mx-4">
            <div className="flex items-center justify-between p-4 border-b">
              <h2 className="font-bold text-gray-900">Detalhes da Conciliação</h2>
              <button onClick={() => setModalOpen(false)} className="p-1.5 hover:bg-gray-100 rounded"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-4 overflow-y-auto max-h-[calc(85vh-70px)]">
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="bg-gray-50 p-3 rounded"><p className="text-xs text-gray-500">Unidade</p><p className="font-medium">{conciliacaoSelecionada.unidades?.nome || 'N/A'}</p></div>
                <div className="bg-gray-50 p-3 rounded"><p className="text-xs text-gray-500">Convênio</p><p className="font-medium">{conciliacaoSelecionada.convenios?.nome || 'N/A'}</p></div>
              </div>
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="bg-gray-50 p-3 rounded"><p className="text-xs text-gray-500">Pré-Nota</p><p className="font-medium">{conciliacaoSelecionada.numero_lote || 'N/A'}</p></div>
                <div className="bg-gray-50 p-3 rounded"><p className="text-xs text-gray-500">Protocolo</p><p className="font-medium">{conciliacaoSelecionada.protocolo || 'N/A'}</p></div>
              </div>
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-3 mb-4">
                <div className="grid grid-cols-2 gap-3">
                  <div><p className="text-xs text-gray-600">Valor Cobrado</p><p className="text-lg font-bold">R$ {(conciliacaoSelecionada.valor_cobrado || 0).toLocaleString('pt-BR')}</p></div>
                  <div><p className="text-xs text-gray-600">Valor Pago</p><p className="text-lg font-bold text-green-600">R$ {(conciliacaoSelecionada.valor_pago || 0).toLocaleString('pt-BR')}</p></div>
                  <div><p className="text-xs text-gray-600">Valor Glosa</p><p className="text-lg font-bold text-red-600">R$ {(conciliacaoSelecionada.valor_glosa || 0).toLocaleString('pt-BR')}</p></div>
                  <div><p className="text-xs text-gray-600">Valor Recurso</p><p className="text-lg font-bold text-purple-600">R$ {(conciliacaoSelecionada.valor_recurso || 0).toLocaleString('pt-BR')}</p></div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <p className="text-sm text-gray-600">Status:</p>
                <StatusBadge status={conciliacaoSelecionada.status} />
              </div>
            </div>
            <div className="p-4 border-t bg-gray-50 flex justify-end">
              <button onClick={() => setModalOpen(false)} className="px-4 py-1.5 border rounded-lg hover:bg-white text-sm">Fechar</button>
            </div>
          </div>
        </div>
      )}
      
      <ColumnVisibilityModal isOpen={showColumnModal} onClose={() => setShowColumnModal(false)} columns={COLUMNS} visibleColumns={visibleColumns} onToggleColumn={handleToggleColumn} onReset={handleResetColumns} />
      <AjudaModal isOpen={ajudaModalOpen} onClose={() => setAjudaModalOpen(false)} />
    </div>
  )
}
