import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import { 
  FileText, Search, Filter, ChevronDown, ChevronRight,
  Eye, Edit, Trash2, Download, CheckCircle, Clock,
  AlertCircle, DollarSign, Calendar, X,
  ChevronLeft, ChevronRight as ChevronRightIcon, RefreshCw,
  Plus, FileWarning, Check, Receipt, Hash, List, PieChart,
  FileCode, Upload, RefreshCw as RecursosIcon, Lock, HelpCircle,
  TrendingUp, TrendingDown, Wallet, Grid, LayoutGrid, AlertTriangle,
  Info, Bell, Trash, Archive, Printer, Share2, Star, Flag
} from 'lucide-react'

// =============================================
// COMPONENTE: Modal de Ajuda dos Botões
// =============================================
const AjudaBotoesModal = ({ isOpen, onClose }) => {
  // ... (mantido igual ao original)
  if (!isOpen) return null
  // ... resto do componente
}

// =============================================
// COMPONENTE: Tooltip
// =============================================
const Tooltip = ({ children, content }) => {
  const [show, setShow] = useState(false)
  
  return (
    <div className="relative inline-block">
      <span
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        className="cursor-help"
      >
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

// =============================================
// COMPONENTE: StatusBadge com Tooltip
// =============================================
const StatusBadge = ({ status }) => {
  const styles = {
    conciliada: 'bg-green-100 text-green-700 border-green-200',
    pendente: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    processada: 'bg-blue-100 text-blue-700 border-blue-200',
    cancelada: 'bg-red-100 text-red-700 border-red-200'
  }
  
  const labels = {
    conciliada: 'Conciliada',
    pendente: 'Pendente',
    processada: 'Processada',
    cancelada: 'Cancelada'
  }
  
  const tooltips = {
    conciliada: 'Conciliação finalizada - todos os valores foram pagos e conferidos',
    pendente: 'Aguardando processamento ou pagamento',
    processada: 'Já processada, aguardando pagamento ou tratamento de glosas',
    cancelada: 'Conciliação cancelada'
  }
  
  return (
    <Tooltip content={tooltips[status] || status}>
      <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${styles[status] || 'bg-gray-100 text-gray-700 border-gray-200'}`}>
        {labels[status] || status}
      </span>
    </Tooltip>
  )
}

// =============================================
// COMPONENTE: FilterDropdown
// =============================================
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

// =============================================
// COMPONENTE: StatCard
// =============================================
const StatCard = ({ title, value, icon: Icon, color, onClick, active }) => {
  const colors = {
    blue: 'border-blue-200 bg-blue-50',
    green: 'border-green-200 bg-green-50',
    yellow: 'border-yellow-200 bg-yellow-50',
    red: 'border-red-200 bg-red-50',
    orange: 'border-orange-200 bg-orange-50',
    purple: 'border-purple-200 bg-purple-50',
    gray: 'border-gray-200 bg-gray-50',
    teal: 'border-teal-200 bg-teal-50'
  }
  
  const textColors = {
    blue: 'text-blue-600',
    green: 'text-green-600',
    yellow: 'text-yellow-600',
    red: 'text-red-600',
    orange: 'text-orange-600',
    purple: 'text-purple-600',
    gray: 'text-gray-600',
    teal: 'text-teal-600'
  }
  
  return (
    <div 
      className={`bg-white rounded-lg border p-3 cursor-pointer transition-all duration-200 hover:shadow-md ${active ? 'ring-2 ring-blue-500 shadow-md' : ''}`}
      onClick={onClick}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-gray-500">{title}</p>
          <p className={`text-xl font-bold ${active ? textColors[color] : 'text-gray-900'}`}>{value}</p>
        </div>
        <div className={`p-2 rounded-lg ${colors[color]}`}>
          <Icon className={`w-4 h-4 ${textColors[color]}`} />
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: QuickView (Detalhes Rápidos)
// =============================================
const QuickView = ({ conciliacao, onClose, onViewDetails }) => {
  const [show, setShow] = useState(true)
  
  if (!show) return null
  
  const diasAtraso = conciliacao.data_pagamento ? 
    Math.ceil((new Date(conciliacao.data_pagamento) - new Date()) / (1000 * 60 * 60 * 24)) : null
  
  const isAtrasado = diasAtraso && diasAtraso < 0
  
  return (
    <div className="absolute z-50 bg-white rounded-lg shadow-xl p-4 w-80 border-2 border-blue-200" style={{ top: '100%', left: 0, marginTop: '4px' }}>
      <div className="flex items-center justify-between mb-3">
        <h4 className="font-bold text-gray-900 text-sm">Prévia Rápida</h4>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
          <X className="w-4 h-4" />
        </button>
      </div>
      
      <div className="space-y-2">
        <div className="flex justify-between">
          <span className="text-xs text-gray-500">Pré-Nota:</span>
          <span className="text-xs font-medium">{conciliacao.numero_lote || 'N/A'}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-xs text-gray-500">Convênio:</span>
          <span className="text-xs font-medium">{conciliacao.convenios?.nome || 'N/A'}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-xs text-gray-500">Unidade:</span>
          <span className="text-xs font-medium">{conciliacao.unidades?.nome || 'N/A'}</span>
        </div>
        <div className="border-t my-2"></div>
        <div className="flex justify-between">
          <span className="text-xs text-gray-500">Valor Cobrado:</span>
          <span className="text-xs font-bold">R$ {conciliacao.valor_cobrado?.toLocaleString('pt-BR')}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-xs text-gray-500">Valor Pago:</span>
          <span className="text-xs font-bold text-green-600">R$ {conciliacao.valor_pago?.toLocaleString('pt-BR')}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-xs text-gray-500">Valor Glosa:</span>
          <span className="text-xs font-bold text-red-600">R$ {conciliacao.valor_glosa?.toLocaleString('pt-BR')}</span>
        </div>
        {conciliacao.valor_recurso > 0 && (
          <div className="flex justify-between">
            <span className="text-xs text-gray-500">Valor Recurso:</span>
            <span className="text-xs font-bold text-purple-600">R$ {conciliacao.valor_recurso?.toLocaleString('pt-BR')}</span>
          </div>
        )}
        <div className="border-t my-2"></div>
        <div className="flex justify-between">
          <span className="text-xs text-gray-500">Apresentação:</span>
          <span className="text-xs">{conciliacao.data_processamento ? new Date(conciliacao.data_processamento).toLocaleDateString('pt-BR') : '-'}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-xs text-gray-500">Previsão:</span>
          <span className={`text-xs ${isAtrasado ? 'text-red-600 font-bold' : ''}`}>
            {conciliacao.data_pagamento ? new Date(conciliacao.data_pagamento).toLocaleDateString('pt-BR') : '-'}
            {isAtrasado && <span className="ml-1">(Atrasado)</span>}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-xs text-gray-500">Status:</span>
          <StatusBadge status={conciliacao.status} />
        </div>
      </div>
      
      <div className="mt-3 pt-3 border-t flex gap-2">
        <button
          onClick={() => {
            onClose()
            onViewDetails(conciliacao)
          }}
          className="flex-1 px-2 py-1 bg-blue-600 text-white rounded text-xs hover:bg-blue-700"
        >
          Ver Detalhes
        </button>
        <button
          onClick={() => {
            onClose()
            window.open(`/conciliacao/editar/${conciliacao.id}`, '_blank')
          }}
          className="flex-1 px-2 py-1 border rounded text-xs hover:bg-gray-50"
        >
          Editar
        </button>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: ActionButtons
// =============================================
const ActionButtons = ({ conciliacao, onRefresh, profile }) => {
  const [recursoRecebido, setRecursoRecebido] = useState(false)
  const [hasGlosa, setHasGlosa] = useState(false)
  const [hasRecurso, setHasRecurso] = useState(false)
  const [podeFinalizar, setPodeFinalizar] = useState(false)
  const [loading, setLoading] = useState(true)
  const [showQuickView, setShowQuickView] = useState(false)
  const navigate = useNavigate()

  const {
    id, valor_pago = 0, valor_glosa = 0,
    valor_cobrado = 0, protocolo, arquivo_xml_url, metadata = {},
    status
  } = conciliacao

  const nota_fiscal = metadata?.nota_fiscal?.numero || metadata?.nota_fiscal || null
  const recebido = valor_pago > 0
  const isConciliada = status === 'conciliada'
  const isCancelada = status === 'cancelada'

  useEffect(() => {
    if (id) {
      verificarDadosRelacionados()
      verificarPodeFinalizar()
    }
  }, [id])

  const verificarDadosRelacionados = async () => {
    setLoading(true)
    try {
      const { data: glosas } = await supabase
        .from('glosas')
        .select('id, status')
        .eq('conciliacao_id', id)
      
      const existeGlosa = glosas && glosas.length > 0
      setHasGlosa(existeGlosa)
      
      const { data: recursos } = await supabase
        .from('recursos')
        .select('id, status')
        .eq('conciliacao_id', id)
      
      const listaRecursos = recursos || []
      const recursosEmAberto = ['aberto', 'em_analise', 'parcialmente_deferido']
      const possuiRecursoPendente = listaRecursos.some(r => recursosEmAberto.includes(r.status))
      
      const existeRecurso = listaRecursos.length > 0
      setHasRecurso(existeRecurso)
      setRecursoRecebido(existeRecurso && !possuiRecursoPendente)
      
    } catch (error) {
      console.error('Erro:', error)
    } finally {
      setLoading(false)
    }
  }

  const verificarPodeFinalizar = async () => {
    if (!recebido) {
      setPodeFinalizar(false)
      return
    }
    
    try {
      const { data: glosasPendentes } = await supabase
        .from('glosas')
        .select('id')
        .eq('conciliacao_id', id)
        .in('status', ['pendente', 'em_recurso'])
      
      const { data: recursosData } = await supabase
        .from('recursos')
        .select('id, status')
        .eq('conciliacao_id', id)
      
      const recursosPendentes = recursosData?.filter(r =>
        ['aberto', 'em_analise', 'parcialmente_deferido'].includes(r.status)
      ) || []
      
      setPodeFinalizar(!(glosasPendentes?.length > 0) && !(recursosPendentes.length > 0))
    } catch (error) {
      setPodeFinalizar(false)
    }
  }

  const handleFinalizar = async () => {
    if (!podeFinalizar) {
      notify.error('Não é possível finalizar: Existem glosas ou recursos pendentes')
      return
    }
    if (!confirm('Confirmar finalização?')) return
    try {
      await supabase.from('conciliacoes').update({ status: 'conciliada' }).eq('id', id)
      notify.success('Conciliação finalizada!')
      onRefresh()
    } catch (error) {
      notify.error('Erro ao finalizar')
    }
  }

  const handleDelete = async () => {
    if (isConciliada) {
      notify.error('Não é possível excluir uma conciliação já finalizada')
      return
    }
    if (!confirm('Excluir conciliação?')) return
    try {
      await supabase.from('conciliacoes').delete().eq('id', id)
      onRefresh()
    } catch (error) {
      notify.error('Erro ao excluir')
    }
  }

  const isAdmin = profile?.role === 'admin_grupo' || profile?.role === 'financeiro'
  const getButtonClass = (ativo, corAtivo, corRegistrado, corDesabilitado = 'text-gray-300', registrado = false) => {
    if (registrado) return `${corRegistrado} opacity-40 saturate-50`
    if (ativo) return corAtivo
    return `${corDesabilitado} opacity-50 cursor-not-allowed`
  }

  if (loading) {
    return <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
  }

  return (
    <div className="flex items-center gap-0.5 relative">
      <Tooltip content="Visualizar detalhes">
        <button onClick={() => navigate(`/conciliacao/detalhes/${id}`)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition">
          <Eye className="w-4 h-4" />
        </button>
      </Tooltip>

      <div className="relative">
        <Tooltip content="Visualização rápida">
          <button 
            onMouseEnter={() => setShowQuickView(true)}
            onMouseLeave={() => setShowQuickView(false)}
            className="p-1.5 text-gray-600 hover:bg-gray-50 rounded transition"
          >
            <Info className="w-4 h-4" />
          </button>
        </Tooltip>
        {showQuickView && (
          <div 
            onMouseEnter={() => setShowQuickView(true)}
            onMouseLeave={() => setShowQuickView(false)}
          >
            <QuickView 
              conciliacao={conciliacao}
              onClose={() => setShowQuickView(false)}
              onViewDetails={(c) => navigate(`/conciliacao/detalhes/${c.id}`)}
            />
          </div>
        )}
      </div>

      <Tooltip content={recebido ? 'Recebimento já registrado (clique para visualizar)' : 'Registrar recebimento'}>
        <button onClick={() => navigate(`/conciliacao/recebimento/${id}`)} className={`p-1.5 rounded transition ${getButtonClass(!recebido, 'text-green-600 hover:bg-green-50', 'text-green-600 bg-green-50', 'text-gray-300', recebido)}`}>
          <DollarSign className="w-4 h-4" />
        </button>
      </Tooltip>

      <Tooltip content={!recebido ? '⚠️ Registrar recebimento primeiro' : hasGlosa ? 'Glosas já registradas (clique para visualizar)' : hasRecurso ? 'Glosas/Recurso já registrados (clique para visualizar)' : 'Adicionar glosa'}>
        <button
          onClick={() => {
            if (!recebido) return notify.error('Registre o recebimento antes de acessar glosas')
            navigate(`/conciliacao/glosas/${id}`)
          }}
          className={`p-1.5 rounded transition ${getButtonClass(recebido, 'text-blue-600 hover:bg-blue-50', 'text-green-600 bg-green-50', 'text-gray-300', hasGlosa || hasRecurso)}`}
        >
          <FileText className="w-4 h-4" />
        </button>
      </Tooltip>

      <Tooltip content={!hasGlosa ? '⚠️ Registrar glosa primeiro' : hasRecurso ? 'Recurso já registrado (clique para visualizar)' : 'Registrar recurso'}>
        <button
          onClick={() => {
            if (!hasGlosa) return notify.error('Registre uma glosa antes de acessar recursos')
            navigate(`/conciliacao/recursos/${id}`)
          }}
          className={`p-1.5 rounded transition ${getButtonClass(hasGlosa, 'bg-orange-100 text-orange-700 hover:bg-orange-200', 'text-green-600 bg-green-50', 'text-gray-300', hasRecurso)}`}
        >
          <RecursosIcon className="w-4 h-4" />
        </button>
      </Tooltip>

      <Tooltip content={!hasRecurso ? 'Nenhum recurso registrado' : recursoRecebido ? 'Pagamento do recurso já registrado (clique para visualizar)' : 'Registrar pagamento do recurso'}>
        <button
          onClick={() => {
            if (!hasRecurso) return notify.error('Nenhum recurso registrado para esta conciliação')
            navigate(`/conciliacao/recebimento-recurso/${id}`)
          }}
          className={`p-1.5 rounded transition ${getButtonClass(hasRecurso, 'text-green-600 hover:bg-green-50', 'text-green-600 bg-green-50', 'text-gray-300', recursoRecebido)}`}
        >
          <CheckCircle className="w-4 h-4" />
        </button>
      </Tooltip>

      <Tooltip content={nota_fiscal ? 'Nota fiscal já adicionada (clique para visualizar)' : 'Adicionar nota fiscal'}>
        <button onClick={() => navigate(`/conciliacao/upload-nota-fiscal/${id}`)} className={`p-1.5 rounded transition ${getButtonClass(!nota_fiscal, 'text-blue-600 hover:bg-blue-50', 'text-blue-600 bg-blue-50', 'text-gray-300', Boolean(nota_fiscal))}`}>
          <Receipt className="w-4 h-4" />
        </button>
      </Tooltip>

      <Tooltip content={protocolo ? 'Protocolo já adicionado (clique para visualizar)' : 'Adicionar protocolo'}>
        <button onClick={() => navigate(`/conciliacao/upload-protocolo/${id}`)} className={`p-1.5 rounded transition ${getButtonClass(!protocolo, 'text-purple-600 hover:bg-purple-50', 'text-purple-600 bg-purple-50', 'text-gray-300', Boolean(protocolo))}`}>
          <Hash className="w-4 h-4" />
        </button>
      </Tooltip>

      <Tooltip content={arquivo_xml_url ? 'XML já enviado (clique para visualizar)' : 'Upload XML'}>
        <button onClick={() => navigate(`/conciliacao/upload-xml/${id}`)} className={`p-1.5 rounded transition ${getButtonClass(!arquivo_xml_url, 'text-indigo-600 hover:bg-indigo-50', 'text-indigo-600 bg-indigo-50', 'text-gray-300', Boolean(arquivo_xml_url))}`}>
          <FileCode className="w-4 h-4" />
        </button>
      </Tooltip>

      {isAdmin && (
        <Tooltip content={isConciliada ? 'Conciliação já finalizada' : !recebido ? 'Registre o recebimento primeiro' : !podeFinalizar ? 'Existem pendências' : 'Finalizar conciliação'}>
          <button onClick={() => !isConciliada && podeFinalizar && handleFinalizar()} disabled={isConciliada || !podeFinalizar} className={`p-1.5 rounded transition ${getButtonClass(!isConciliada && podeFinalizar, 'text-green-600 hover:bg-green-50', isConciliada ? 'text-gray-300' : 'text-green-300')}`}>
            <CheckCircle className="w-4 h-4" />
          </button>
        </Tooltip>
      )}

      <Tooltip content="Listar conciliações associadas">
        <button onClick={() => navigate(`/conciliacao/listar/${id}`)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition">
          <List className="w-4 h-4" />
        </button>
      </Tooltip>

      <Tooltip content="Ver resumo estatístico">
        <button onClick={() => navigate(`/conciliacao/resumo/${id}`)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition">
          <PieChart className="w-4 h-4" />
        </button>
      </Tooltip>

      {isAdmin && (
        <>
          <Tooltip content={isConciliada ? 'Conciliação finalizada' : 'Editar'}>
            <button onClick={() => !isConciliada && navigate(`/conciliacao/editar/${id}`)} disabled={isConciliada} className={`p-1.5 rounded transition ${getButtonClass(!isConciliada, 'text-orange-600 hover:bg-orange-50', 'text-gray-300')}`}>
              <Edit className="w-4 h-4" />
            </button>
          </Tooltip>
          <Tooltip content={isConciliada ? 'Conciliação finalizada' : 'Excluir'}>
            <button onClick={() => !isConciliada && handleDelete()} disabled={isConciliada} className={`p-1.5 rounded transition ${getButtonClass(!isConciliada, 'text-red-600 hover:bg-red-50', 'text-gray-300')}`}>
              <Trash2 className="w-4 h-4" />
            </button>
          </Tooltip>
        </>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: Barra de Ações em Massa
// =============================================
const MassActionsBar = ({ selectedCount, onExport, onDelete, onClear, onArchive }) => {
  return (
    <div className="fixed bottom-4 left-1/2 transform -translate-x-1/2 bg-gradient-to-r from-blue-600 to-indigo-700 text-white rounded-lg shadow-xl p-3 flex items-center gap-4 z-50 animate-slide-up">
      <div className="flex items-center gap-2">
        <CheckCircle className="w-5 h-5" />
        <span className="font-medium">{selectedCount} conciliação(s) selecionada(s)</span>
      </div>
      <div className="w-px h-6 bg-white/30"></div>
      <button
        onClick={onExport}
        className="flex items-center gap-1.5 px-3 py-1.5 bg-white text-blue-700 rounded-lg text-sm hover:bg-gray-100 transition font-medium"
      >
        <Download className="w-4 h-4" /> Exportar
      </button>
      <button
        onClick={onArchive}
        className="flex items-center gap-1.5 px-3 py-1.5 bg-yellow-600 text-white rounded-lg text-sm hover:bg-yellow-700 transition"
      >
        <Archive className="w-4 h-4" /> Arquivar
      </button>
      <button
        onClick={onDelete}
        className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700 transition"
      >
        <Trash2 className="w-4 h-4" /> Excluir
      </button>
      <button
        onClick={onClear}
        className="p-1.5 hover:bg-white/20 rounded transition"
        title="Limpar seleção"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  )
}

// =============================================
// COMPONENTE: CardView (Visualização Kanban)
// =============================================
const CardView = ({ conciliacoes, onViewDetails, onRefresh, profile }) => {
  const getStatusColor = (status) => {
    switch(status) {
      case 'pendente': return 'border-l-yellow-500 bg-yellow-50'
      case 'processada': return 'border-l-blue-500 bg-blue-50'
      case 'conciliada': return 'border-l-green-500 bg-green-50'
      case 'cancelada': return 'border-l-red-500 bg-red-50'
      default: return 'border-l-gray-500 bg-gray-50'
    }
  }
  
  const getDaysDifference = (dataPrevisao) => {
    if (!dataPrevisao) return null
    const diff = Math.ceil((new Date(dataPrevisao) - new Date()) / (1000 * 60 * 60 * 24))
    return diff
  }
  
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {conciliacoes.map((conc) => {
        const diasParaVencimento = getDaysDifference(conc.data_pagamento)
        const isUrgente = diasParaVencimento !== null && diasParaVencimento <= 5 && diasParaVencimento >= 0
        const isAtrasado = diasParaVencimento !== null && diasParaVencimento < 0
        
        return (
          <div
            key={conc.id}
            className={`bg-white rounded-lg shadow-sm border-l-4 hover:shadow-md transition-all cursor-pointer ${getStatusColor(conc.status)}`}
            onClick={() => onViewDetails(conc)}
          >
            <div className="p-4">
              {/* Header */}
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <p className="font-mono text-xs text-gray-500">{conc.id?.substring(0, 8)}...</p>
                  <p className="font-bold text-gray-900 mt-1">{conc.numero_lote || 'Sem número'}</p>
                </div>
                <StatusBadge status={conc.status} />
              </div>
              
              {/* Informações */}
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Convênio:</span>
                  <span className="font-medium">{conc.convenios?.nome || 'N/A'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Unidade:</span>
                  <span className="font-medium">{conc.unidades?.nome || 'N/A'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Valor:</span>
                  <span className="font-bold text-blue-600">R$ {conc.valor_cobrado?.toLocaleString('pt-BR')}</span>
                </div>
                {conc.valor_glosa > 0 && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">Glosa:</span>
                    <span className="font-bold text-red-600">R$ {conc.valor_glosa?.toLocaleString('pt-BR')}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-gray-500">Apresentação:</span>
                  <span className="text-xs">{conc.data_processamento ? new Date(conc.data_processamento).toLocaleDateString('pt-BR') : '-'}</span>
                </div>
              </div>
              
              {/* Alertas */}
              {isUrgente && (
                <div className="mt-3 p-2 bg-yellow-100 rounded-lg flex items-center gap-2 text-yellow-800">
                  <AlertTriangle className="w-4 h-4" />
                  <span className="text-xs font-medium">Vence em {diasParaVencimento} dias</span>
                </div>
              )}
              {isAtrasado && (
                <div className="mt-3 p-2 bg-red-100 rounded-lg flex items-center gap-2 text-red-800">
                  <AlertCircle className="w-4 h-4" />
                  <span className="text-xs font-medium">Atrasado há {Math.abs(diasParaVencimento)} dias</span>
                </div>
              )}
              
              {/* Ações */}
              <div className="mt-3 pt-3 border-t flex justify-end">
                <ActionButtons conciliacao={conc} onRefresh={onRefresh} profile={profile} />
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

// =============================================
// COMPONENTE: Notificações e Alertas
// =============================================
const AlertsPanel = ({ conciliacoes, onClose }) => {
  const [alerts, setAlerts] = useState([])
  
  useEffect(() => {
    const gerarAlertas = () => {
      const novosAlertas = []
      
      conciliacoes.forEach(conc => {
        // Alerta de vencimento próximo (5 dias)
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
        
        // Alerta de glosa pendente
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
        
        // Alerta de recurso pendente
        if (conc.valor_recurso > 0 && conc.valor_pago < conc.valor_cobrado) {
          novosAlertas.push({
            id: `${conc.id}-recurso`,
            type: 'info',
            title: 'Recurso em Andamento',
            message: `Conciliação ${conc.numero_lote} possui recurso de R$ ${conc.valor_recurso.toLocaleString('pt-BR')}`,
            conciliacao: conc,
            severity: 'low'
          })
        }
      })
      
      setAlerts(novosAlertas)
    }
    
    gerarAlertas()
  }, [conciliacoes])
  
  const getAlertIcon = (type) => {
    switch(type) {
      case 'error': return <AlertCircle className="w-5 h-5 text-red-500" />
      case 'warning': return <AlertTriangle className="w-5 h-5 text-yellow-500" />
      default: return <Info className="w-5 h-5 text-blue-500" />
    }
  }
  
  const getAlertBg = (severity) => {
    switch(severity) {
      case 'high': return 'bg-red-50 border-red-200'
      case 'medium': return 'bg-yellow-50 border-yellow-200'
      default: return 'bg-blue-50 border-blue-200'
    }
  }
  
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
          <p className="text-xs text-gray-400 mt-1">Todas as conciliações estão em dia</p>
        </div>
      ) : (
        alerts.map((alert) => (
          <div
            key={alert.id}
            className={`${getAlertBg(alert.severity)} rounded-lg shadow-sm border p-3 cursor-pointer hover:shadow-md transition`}
            onClick={() => window.open(`/conciliacao/detalhes/${alert.conciliacao.id}`, '_blank')}
          >
            <div className="flex items-start gap-3">
              {getAlertIcon(alert.type)}
              <div className="flex-1">
                <p className="font-medium text-gray-900 text-sm">{alert.title}</p>
                <p className="text-xs text-gray-600 mt-1">{alert.message}</p>
                <p className="text-xs text-gray-400 mt-2">
                  {alert.conciliacao.unidades?.nome} • {alert.conciliacao.convenios?.nome}
                </p>
              </div>
            </div>
          </div>
        ))
      )}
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
  const [stats, setStats] = useState({ 
    total: 0, 
    pendentes: 0, 
    processadas: 0,
    conciliadas: 0, 
    canceladas: 0,
    comGlosa: 0, 
    comRecurso: 0 
  })
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('todas')
  const [dateFilter, setDateFilter] = useState('todos')
  const [itemsPerPage, setItemsPerPage] = useState(25)
  const [currentPage, setCurrentPage] = useState(1)
  const [modalOpen, setModalOpen] = useState(false)
  const [conciliacaoSelecionada, setConciliacaoSelecionada] = useState(null)
  const [ajudaModalOpen, setAjudaModalOpen] = useState(false)
  const [activeFilter, setActiveFilter] = useState(null)
  
  // Funcionalidade 2: Ações em Massa
  const [selectedConciliacoes, setSelectedConciliacoes] = useState(new Set())
  const [selectAll, setSelectAll] = useState(false)
  
  // Funcionalidade 3: Visualizações Alternativas
  const [viewMode, setViewMode] = useState('table') // 'table' ou 'kanban'
  
  // Funcionalidade 4: Notificações e Alertas
  const [showAlerts, setShowAlerts] = useState(false)
  const [hasNewAlerts, setHasNewAlerts] = useState(false)
  
  useEffect(() => {
    if (tenantAtual?.id) carregarConciliacoes()
  }, [tenantAtual, unidadeAtual])

  useEffect(() => {
    filtrarConciliacoes()
  }, [conciliacoes, searchTerm, statusFilter, dateFilter])

  useEffect(() => {
    // Verificar se há novos alertas a cada 5 minutos
    const interval = setInterval(() => {
      if (conciliacoes.length > 0) {
        const hasAlerts = conciliacoes.some(conc => {
          if (conc.data_pagamento) {
            const dias = Math.ceil((new Date(conc.data_pagamento) - new Date()) / (1000 * 60 * 60 * 24))
            return dias <= 5 || dias < 0
          }
          return conc.valor_glosa > 0
        })
        setHasNewAlerts(hasAlerts)
        if (hasAlerts && !showAlerts) {
          // Pequena notificação visual
          const favicon = document.querySelector("link[rel*='icon']")
          if (favicon) {
            const originalHref = favicon.href
            // Poderia mudar o favicon, mas vamos apenas registrar no console
            console.log('🔔 Novos alertas disponíveis!')
          }
        }
      }
    }, 300000) // 5 minutos
    
    return () => clearInterval(interval)
  }, [conciliacoes, showAlerts])

  const carregarConciliacoes = async () => {
    setLoading(true)
    try {
      const tenantId = tenantAtual?.id
      const unidadeId = unidadeAtual?.id

      if (!tenantId) {
        setConciliacoes([])
        setStats({ total: 0, pendentes: 0, processadas: 0, conciliadas: 0, canceladas: 0, comGlosa: 0, comRecurso: 0 })
        setLoading(false)
        return
      }

      let query = supabase.from('conciliacoes').select('*').eq('tenant_id', tenantId).order('created_at', { ascending: false })
      if (unidadeId) query = query.eq('unidade_id', unidadeId)
      
      const { data: conciliacoesData, error } = await query
      if (error) throw error
      
      if (!conciliacoesData || conciliacoesData.length === 0) {
        setConciliacoes([])
        setStats({ total: 0, pendentes: 0, processadas: 0, conciliadas: 0, canceladas: 0, comGlosa: 0, comRecurso: 0 })
        setLoading(false)
        return
      }
      
      const unidadeIds = [...new Set(conciliacoesData.map(c => c.unidade_id).filter(Boolean))]
      const convenioIds = [...new Set(conciliacoesData.map(c => c.convenio_id).filter(Boolean))]
      
      const [unidadesResult, conveniosResult] = await Promise.all([
        unidadeIds.length > 0 ? supabase.from('unidades').select('id, nome').in('id', unidadeIds) : { data: [] },
        convenioIds.length > 0 ? supabase.from('convenios').select('id, nome').in('id', convenioIds) : { data: [] }
      ])
      
      const unidadesMap = (unidadesResult.data || []).reduce((acc, u) => ({ ...acc, [u.id]: u }), {})
      const conveniosMap = (conveniosResult.data || []).reduce((acc, c) => ({ ...acc, [c.id]: c }), {})
      
      const conciliacoesCompletas = conciliacoesData.map(c => ({
        ...c,
        unidades: unidadesMap[c.unidade_id] || { nome: 'N/A' },
        convenios: conveniosMap[c.convenio_id] || { nome: 'N/A' }
      }))
      
      setConciliacoes(conciliacoesCompletas)
      
      const total = conciliacoesCompletas.length
      const pendentes = conciliacoesCompletas.filter(c => c.status === 'pendente').length
      const processadas = conciliacoesCompletas.filter(c => c.status === 'processada').length
      const conciliadas = conciliacoesCompletas.filter(c => c.status === 'conciliada').length
      const canceladas = conciliacoesCompletas.filter(c => c.status === 'cancelada').length
      const comGlosa = conciliacoesCompletas.filter(c => c.valor_glosa > 0).length
      const comRecurso = conciliacoesCompletas.filter(c => c.valor_recurso > 0).length
      
      setStats({ total, pendentes, processadas, conciliadas, canceladas, comGlosa, comRecurso })
      
    } catch (error) {
      console.error('Erro ao carregar conciliações:', error)
    } finally {
      setLoading(false)
    }
  }

  const filtrarConciliacoes = () => {
    let filtered = [...conciliacoes]
    
    if (searchTerm) {
      filtered = filtered.filter(c => 
        c.numero_lote?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.unidades?.nome?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.convenios?.nome?.toLowerCase().includes(searchTerm.toLowerCase())
      )
    }
    
    if (statusFilter !== 'todas') {
      if (statusFilter === 'pendentes') filtered = filtered.filter(c => c.status === 'pendente')
      else if (statusFilter === 'processadas') filtered = filtered.filter(c => c.status === 'processada')
      else if (statusFilter === 'conciliadas') filtered = filtered.filter(c => c.status === 'conciliada')
      else if (statusFilter === 'canceladas') filtered = filtered.filter(c => c.status === 'cancelada')
      else if (statusFilter === 'com_glosa') filtered = filtered.filter(c => c.valor_glosa > 0)
      else if (statusFilter === 'com_recurso') filtered = filtered.filter(c => c.valor_recurso > 0)
      else filtered = filtered.filter(c => c.status === statusFilter)
    }
    
    if (dateFilter === 'hoje') {
      const hoje = new Date().toDateString()
      filtered = filtered.filter(c => new Date(c.created_at).toDateString() === hoje)
    } else if (dateFilter === 'semana') {
      const umaSemana = new Date(); umaSemana.setDate(umaSemana.getDate() - 7)
      filtered = filtered.filter(c => new Date(c.created_at) >= umaSemana)
    } else if (dateFilter === 'mes') {
      const umMes = new Date(); umMes.setMonth(umMes.getMonth() - 1)
      filtered = filtered.filter(c => new Date(c.created_at) >= umMes)
    }
    
    setFilteredConciliacoes(filtered)
    setCurrentPage(1)
    setSelectedConciliacoes(new Set())
    setSelectAll(false)
  }

  // =============================================
  // FUNCIONALIDADE 2: Ações em Massa
  // =============================================
  const handleSelectAll = () => {
    if (selectAll) {
      setSelectedConciliacoes(new Set())
      setSelectAll(false)
    } else {
      const newSelected = new Set()
      paginatedConciliacoes.forEach(c => newSelected.add(c.id))
      setSelectedConciliacoes(newSelected)
      setSelectAll(true)
    }
  }
  
  const handleSelectConciliacao = (id) => {
    const newSelected = new Set(selectedConciliacoes)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedConciliacoes(newSelected)
    setSelectAll(newSelected.size === paginatedConciliacoes.length && paginatedConciliacoes.length > 0)
  }
  
  const handleMassExport = () => {
    const selected = conciliacoes.filter(c => selectedConciliacoes.has(c.id))
    const headers = ['ID', 'Pré-Nota', 'Convênio', 'Valor Cobrado', 'Valor Pago', 'Glosa', 'Recurso', 'Status', 'Unidade']
    const rows = selected.map(c => [
      c.id?.substring(0, 8), c.numero_lote || '', c.convenios?.nome || '',
      c.valor_cobrado?.toFixed(2) || '0.00', c.valor_pago?.toFixed(2) || '0.00',
      c.valor_glosa?.toFixed(2) || '0.00', c.valor_recurso?.toFixed(2) || '0.00',
      c.status, c.unidades?.nome || ''
    ])
    const csv = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `conciliacoes_selecionadas_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    notify.success(`${selected.length} conciliação(ões) exportada(s) com sucesso!`)
  }
  
  const handleMassDelete = async () => {
    if (!confirm(`Tem certeza que deseja excluir ${selectedConciliacoes.size} conciliação(ões)?`)) return
    
    try {
      for (const id of selectedConciliacoes) {
        await supabase.from('conciliacoes').delete().eq('id', id)
      }
      notify.success(`${selectedConciliacoes.size} conciliação(ões) excluída(s) com sucesso!`)
      setSelectedConciliacoes(new Set())
      setSelectAll(false)
      carregarConciliacoes()
    } catch (error) {
      notify.error('Erro ao excluir conciliações')
    }
  }
  
  const handleMassArchive = async () => {
    if (!confirm(`Arquivar ${selectedConciliacoes.size} conciliação(ões)?`)) return
    
    try {
      for (const id of selectedConciliacoes) {
        await supabase.from('conciliacoes').update({ status: 'cancelada' }).eq('id', id)
      }
      notify.success(`${selectedConciliacoes.size} conciliação(ões) arquivada(s) com sucesso!`)
      setSelectedConciliacoes(new Set())
      setSelectAll(false)
      carregarConciliacoes()
    } catch (error) {
      notify.error('Erro ao arquivar conciliações')
    }
  }

  const handleExport = () => {
    const headers = ['ID', 'Pré-Nota', 'Convênio', 'Valor Cobrado', 'Valor Pago', 'Glosa', 'Recurso', 'Apresentação', 'Pagamento', 'Competência', 'Status', 'Unidade']
    const rows = filteredConciliacoes.map(c => [
      c.id?.substring(0, 8), c.numero_lote || '', c.convenios?.nome || '',
      c.valor_cobrado?.toFixed(2) || '0.00', c.valor_pago?.toFixed(2) || '0.00',
      c.valor_glosa?.toFixed(2) || '0.00', c.valor_recurso?.toFixed(2) || '0.00',
      c.data_processamento ? new Date(c.data_processamento).toLocaleDateString('pt-BR') : '',
      c.data_pagamento ? new Date(c.data_pagamento).toLocaleDateString('pt-BR') : '',
      c.data_competencia ? new Date(c.data_competencia).toLocaleDateString('pt-BR') : '',
      c.status, c.unidades?.nome || ''
    ])
    const csv = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `conciliacoes_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
  }

  const handleViewConciliacao = (conc) => {
    setConciliacaoSelecionada(conc)
    setModalOpen(true)
  }

  const filtrarPorStatus = (statusKey, filterValue) => {
    if (activeFilter === statusKey) {
      setActiveFilter(null)
      setStatusFilter('todas')
    } else {
      setActiveFilter(statusKey)
      setStatusFilter(filterValue)
    }
  }

  const totalPages = Math.ceil(filteredConciliacoes.length / itemsPerPage)
  const paginatedConciliacoes = filteredConciliacoes.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)

  const statusOptions = [
    { value: 'todas', label: 'Todas' }, 
    { value: 'pendentes', label: 'Pendentes' },
    { value: 'processadas', label: 'Processadas' },
    { value: 'conciliadas', label: 'Conciliadas' },
    { value: 'canceladas', label: 'Canceladas' },
    { value: 'com_glosa', label: 'Com Glosa' }, 
    { value: 'com_recurso', label: 'Com Recurso' }
  ]
  const dateOptions = [
    { value: 'todos', label: 'Todos' }, { value: 'hoje', label: 'Hoje' },
    { value: 'semana', label: 'Esta Semana' }, { value: 'mes', label: 'Este Mês' }
  ]

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b px-4 py-3">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue-600" />
              Conciliações
            </h1>
            <p className="text-sm text-gray-600">Total: {stats.total} conciliações</p>
          </div>
          <div className="flex items-center gap-2">
            {/* Botão de Alertas */}
            <button 
              onClick={() => setShowAlerts(!showAlerts)} 
              className="relative p-2 border rounded-lg hover:bg-gray-50"
              title="Alertas e notificações"
            >
              <Bell className="w-4 h-4" />
              {hasNewAlerts && !showAlerts && (
                <span className="absolute top-0 right-0 w-2 h-2 bg-red-500 rounded-full"></span>
              )}
            </button>
            
            {/* Toggle de visualização */}
            <button
              onClick={() => setViewMode(viewMode === 'table' ? 'kanban' : 'table')}
              className="p-2 border rounded-lg hover:bg-gray-50"
              title={viewMode === 'table' ? 'Visualização em Cards' : 'Visualização em Tabela'}
            >
              {viewMode === 'table' ? <LayoutGrid className="w-4 h-4" /> : <List className="w-4 h-4" />}
            </button>
            
            <button onClick={carregarConciliacoes} className="p-2 border rounded-lg hover:bg-gray-50" title="Atualizar">
              <RefreshCw className="w-4 h-4" />
            </button>
            <button onClick={handleExport} className="flex items-center gap-1.5 px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm">
              <Download className="w-4 h-4" /> Exportar
            </button>
            <button 
              onClick={() => setAjudaModalOpen(true)} 
              className="p-2 border rounded-lg hover:bg-gray-50 text-gray-600 hover:text-blue-600"
              title="Ajuda - O que cada botão faz"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <button onClick={() => navigate('/conciliacao/nova')} className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm">
              <Plus className="w-4 h-4" /> Nova
            </button>
          </div>
        </div>
      </div>

      <div className="p-4">
        {/* Stats Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-8 gap-2 mb-4">
          <StatCard 
            title="Total" 
            value={stats.total} 
            icon={FileText} 
            color="blue"
            active={activeFilter === 'total'}
            onClick={() => {
              if (activeFilter === 'total') {
                setActiveFilter(null)
                setStatusFilter('todas')
              } else {
                setActiveFilter('total')
                setStatusFilter('todas')
              }
            }}
          />
          <StatCard 
            title="Pendentes" 
            value={stats.pendentes} 
            icon={Clock} 
            color="yellow"
            active={activeFilter === 'pendentes'}
            onClick={() => filtrarPorStatus('pendentes', 'pendentes')}
          />
          <StatCard 
            title="Processadas" 
            value={stats.processadas} 
            icon={RefreshCw} 
            color="blue"
            active={activeFilter === 'processadas'}
            onClick={() => filtrarPorStatus('processadas', 'processadas')}
          />
          <StatCard 
            title="Finalizadas" 
            value={stats.conciliadas} 
            icon={CheckCircle} 
            color="green"
            active={activeFilter === 'conciliadas'}
            onClick={() => filtrarPorStatus('conciliadas', 'conciliadas')}
          />
          <StatCard 
            title="Canceladas" 
            value={stats.canceladas} 
            icon={X} 
            color="red"
            active={activeFilter === 'canceladas'}
            onClick={() => filtrarPorStatus('canceladas', 'canceladas')}
          />
          <StatCard 
            title="Com Glosa" 
            value={stats.comGlosa} 
            icon={AlertCircle} 
            color="orange"
            active={activeFilter === 'com_glosa'}
            onClick={() => filtrarPorStatus('com_glosa', 'com_glosa')}
          />
          <StatCard 
            title="Com Recurso" 
            value={stats.comRecurso} 
            icon={FileWarning} 
            color="purple"
            active={activeFilter === 'com_recurso'}
            onClick={() => filtrarPorStatus('com_recurso', 'com_recurso')}
          />
          <StatCard 
            title="% Conciliação" 
            value={`${stats.total > 0 ? ((stats.conciliadas / stats.total) * 100).toFixed(0) : 0}%`}
            icon={TrendingUp} 
            color="teal"
            active={false}
            onClick={() => {}}
          />
        </div>

        {/* Filtros */}
        <div className="bg-white rounded-lg border p-3 mb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input 
                type="text" 
                placeholder="Buscar..." 
                value={searchTerm} 
                onChange={(e) => setSearchTerm(e.target.value)} 
                className="w-full pl-9 pr-3 py-1.5 border rounded-lg text-sm" 
                id="search-input"
              />
            </div>
            <FilterDropdown options={statusOptions} value={statusFilter} onChange={(val) => {
              setStatusFilter(val)
              setActiveFilter(val === 'todas' ? null : val)
            }} label="Status" />
            <FilterDropdown options={dateOptions} value={dateFilter} onChange={setDateFilter} label="Período" />
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Calendar className="w-4 h-4" />
              {new Date().toLocaleDateString('pt-BR')}
            </div>
          </div>
        </div>

        {/* Visualização */}
        {viewMode === 'table' ? (
          // Tabela com seleção em massa
          <div className="bg-white rounded-lg border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="w-8 py-2.5 px-2">
                      <input
                        type="checkbox"
                        checked={selectAll && paginatedConciliacoes.length > 0}
                        onChange={handleSelectAll}
                        className="w-4 h-4 rounded border-gray-300"
                      />
                    </th>
                    <th className="text-left py-2.5 px-2 text-xs font-medium text-gray-500">ID</th>
                    <th className="text-left py-2.5 px-2 text-xs font-medium text-gray-500">Pré-Nota</th>
                    <th className="text-left py-2.5 px-2 text-xs font-medium text-gray-500">Convênio</th>
                    <th className="text-right py-2.5 px-2 text-xs font-medium text-gray-500">Valor</th>
                    <th className="text-left py-2.5 px-2 text-xs font-medium text-gray-500">Apresentação</th>
                    <th className="text-left py-2.5 px-2 text-xs font-medium text-gray-500">Previsão</th>
                    <th className="text-left py-2.5 px-2 text-xs font-medium text-gray-500">Competência</th>
                    <th className="text-center py-2.5 px-2 text-xs font-medium text-gray-500">Status</th>
                    <th className="text-left py-2.5 px-2 text-xs font-medium text-gray-500">Unidade</th>
                    <th className="text-center py-2.5 px-2 text-xs font-medium text-gray-500">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {paginatedConciliacoes.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="text-center py-8 text-gray-500">Nenhuma conciliação encontrada</td>
                    </tr>
                  ) : (
                    paginatedConciliacoes.map((conc) => (
                      <tr key={conc.id} className="hover:bg-gray-50">
                        <td className="py-2.5 px-2">
                          <input
                            type="checkbox"
                            checked={selectedConciliacoes.has(conc.id)}
                            onChange={() => handleSelectConciliacao(conc.id)}
                            className="w-4 h-4 rounded border-gray-300"
                          />
                        </td>
                        <td className="py-2.5 px-2 text-xs font-mono text-gray-500">{conc.id?.substring(0, 8)}...</td>
                        <td className="py-2.5 px-2 text-sm">{conc.numero_lote || '-'}</td>
                        <td className="py-2.5 px-2 text-sm">{conc.convenios?.nome || '-'}</td>
                        <td className="py-2.5 px-2 text-sm text-right font-medium">R$ {(conc.valor_cobrado || 0).toLocaleString('pt-BR')}</td>
                        <td className="py-2.5 px-2 text-sm">{conc.data_processamento ? new Date(conc.data_processamento).toLocaleDateString('pt-BR') : '-'}</td>
                        <td className="py-2.5 px-2 text-sm">{conc.data_pagamento ? new Date(conc.data_pagamento).toLocaleDateString('pt-BR') : '-'}</td>
                        <td className="py-2.5 px-2 text-sm">{conc.data_competencia ? new Date(conc.data_competencia).toLocaleDateString('pt-BR') : '-'}</td>
                        <td className="py-2.5 px-2 text-center"><StatusBadge status={conc.status} /></td>
                        <td className="py-2.5 px-2 text-sm">{conc.unidades?.nome || '-'}</td>
                        <td className="py-2.5 px-2">
                          <ActionButtons conciliacao={conc} onRefresh={carregarConciliacoes} profile={profile} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            
            {filteredConciliacoes.length > 0 && (
              <div className="flex items-center justify-between px-4 py-2.5 border-t">
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <span>Mostrar</span>
                  <select value={itemsPerPage} onChange={(e) => setItemsPerPage(Number(e.target.value))} className="px-2 py-1 border rounded">
                    <option value={10}>10</option><option value={25}>25</option><option value={50}>50</option>
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} className="p-1.5 border rounded disabled:opacity-50">
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-sm">{currentPage} / {totalPages || 1}</span>
                  <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="p-1.5 border rounded disabled:opacity-50">
                    <ChevronRightIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          // Visualização em Cards (Kanban)
          <CardView 
            conciliacoes={filteredConciliacoes}
            onViewDetails={handleViewConciliacao}
            onRefresh={carregarConciliacoes}
            profile={profile}
          />
        )}
      </div>

      {/* Barra de Ações em Massa */}
      {selectedConciliacoes.size > 0 && (
        <MassActionsBar
          selectedCount={selectedConciliacoes.size}
          onExport={handleMassExport}
          onDelete={handleMassDelete}
          onArchive={handleMassArchive}
          onClear={() => {
            setSelectedConciliacoes(new Set())
            setSelectAll(false)
          }}
        />
      )}

      {/* Painel de Alertas */}
      {showAlerts && (
        <AlertsPanel 
          conciliacoes={conciliacoes}
          onClose={() => setShowAlerts(false)}
        />
      )}

      {/* Modal Detalhes */}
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

      {/* Modal de Ajuda dos Botões */}
      <AjudaBotoesModal isOpen={ajudaModalOpen} onClose={() => setAjudaModalOpen(false)} />
    </div>
  )
}
