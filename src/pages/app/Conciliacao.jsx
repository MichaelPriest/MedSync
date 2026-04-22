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
  Info, Bell, Trash, Archive, Printer, Share2, Star, Flag,
  Layout, Columns, Settings, Save, EyeOff
} from 'lucide-react'

// =============================================
// COMPONENTE: Modal de Ajuda dos Botões
// =============================================
const AjudaBotoesModal = ({ isOpen, onClose }) => {
  if (!isOpen) return null
  // ... (mantido igual ao original)
  return null // placeholder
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
// COMPONENTE: StatusBadge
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
  
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${styles[status] || 'bg-gray-100 text-gray-700 border-gray-200'}`}>
      {labels[status] || status}
    </span>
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
// COMPONENTE: ActionButtons
// =============================================
const ActionButtons = ({ conciliacao, onRefresh, profile }) => {
  const [recursoRecebido, setRecursoRecebido] = useState(false)
  const [hasGlosa, setHasGlosa] = useState(false)
  const [hasRecurso, setHasRecurso] = useState(false)
  const [podeFinalizar, setPodeFinalizar] = useState(false)
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  const {
    id, valor_pago = 0, valor_glosa = 0,
    valor_cobrado = 0, protocolo, arquivo_xml_url, metadata = {},
    status
  } = conciliacao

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
    <div className="flex items-center gap-0.5">
      <Tooltip content="Visualizar detalhes">
        <button onClick={() => navigate(`/conciliacao/detalhes/${id}`)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition">
          <Eye className="w-4 h-4" />
        </button>
      </Tooltip>

      <Tooltip content={recebido ? 'Recebimento já registrado' : 'Registrar recebimento'}>
        <button onClick={() => navigate(`/conciliacao/recebimento/${id}`)} className={`p-1.5 rounded transition ${getButtonClass(!recebido, 'text-green-600 hover:bg-green-50', 'text-green-600 bg-green-50', 'text-gray-300', recebido)}`}>
          <DollarSign className="w-4 h-4" />
        </button>
      </Tooltip>

      <Tooltip content={!recebido ? '⚠️ Registrar recebimento primeiro' : 'Glosas'}>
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

      <Tooltip content={!hasGlosa ? '⚠️ Registrar glosa primeiro' : 'Recursos'}>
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

      <Tooltip content={!hasRecurso ? 'Nenhum recurso' : 'Pagamento do recurso'}>
        <button
          onClick={() => {
            if (!hasRecurso) return notify.error('Nenhum recurso registrado')
            navigate(`/conciliacao/recebimento-recurso/${id}`)
          }}
          className={`p-1.5 rounded transition ${getButtonClass(hasRecurso, 'text-green-600 hover:bg-green-50', 'text-green-600 bg-green-50', 'text-gray-300', recursoRecebido)}`}
        >
          <CheckCircle className="w-4 h-4" />
        </button>
      </Tooltip>

      {isAdmin && (
        <Tooltip content={isConciliada ? 'Finalizada' : !recebido ? 'Registre o recebimento' : !podeFinalizar ? 'Pendências' : 'Finalizar'}>
          <button onClick={() => !isConciliada && podeFinalizar && handleFinalizar()} disabled={isConciliada || !podeFinalizar} className={`p-1.5 rounded transition ${getButtonClass(!isConciliada && podeFinalizar, 'text-green-600 hover:bg-green-50', isConciliada ? 'text-gray-300' : 'text-green-300')}`}>
            <CheckCircle className="w-4 h-4" />
          </button>
        </Tooltip>
      )}

      {isAdmin && (
        <>
          <Tooltip content={isConciliada ? 'Finalizada' : 'Editar'}>
            <button onClick={() => !isConciliada && navigate(`/conciliacao/editar/${id}`)} disabled={isConciliada} className={`p-1.5 rounded transition ${getButtonClass(!isConciliada, 'text-orange-600 hover:bg-orange-50', 'text-gray-300')}`}>
              <Edit className="w-4 h-4" />
            </button>
          </Tooltip>
          <Tooltip content={isConciliada ? 'Finalizada' : 'Excluir'}>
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
// COMPONENTE: CardView (Kanban por Status)
// =============================================
const CardView = ({ conciliacoes, onViewDetails, onRefresh, profile }) => {
  const statusGroups = {
    pendente: conciliacoes.filter(c => c.status === 'pendente'),
    processada: conciliacoes.filter(c => c.status === 'processada'),
    conciliada: conciliacoes.filter(c => c.status === 'conciliada'),
    cancelada: conciliacoes.filter(c => c.status === 'cancelada')
  }
  
  const statusConfig = {
    pendente: { title: 'Pendentes', color: 'bg-yellow-50 border-yellow-200', textColor: 'text-yellow-700' },
    processada: { title: 'Processadas', color: 'bg-blue-50 border-blue-200', textColor: 'text-blue-700' },
    conciliada: { title: 'Conciliadas', color: 'bg-green-50 border-green-200', textColor: 'text-green-700' },
    cancelada: { title: 'Canceladas', color: 'bg-red-50 border-red-200', textColor: 'text-red-700' }
  }
  
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {Object.entries(statusGroups).map(([status, items]) => (
        <div key={status} className={`rounded-lg border ${statusConfig[status].color} p-3`}>
          <div className="flex items-center justify-between mb-3">
            <h3 className={`font-semibold ${statusConfig[status].textColor}`}>
              {statusConfig[status].title}
            </h3>
            <span className="px-2 py-0.5 bg-white rounded-full text-xs font-medium">{items.length}</span>
          </div>
          <div className="space-y-2 max-h-[70vh] overflow-y-auto">
            {items.map(conc => (
              <div
                key={conc.id}
                className="bg-white rounded-lg p-3 shadow-sm border hover:shadow-md transition-all cursor-pointer"
                onClick={() => onViewDetails(conc)}
              >
                <p className="font-medium text-sm">{conc.numero_lote || 'Sem número'}</p>
                <p className="text-xs text-gray-500 mt-1">{conc.convenios?.nome}</p>
                <p className="text-xs font-bold mt-2">R$ {conc.valor_cobrado?.toLocaleString('pt-BR')}</p>
                <div className="mt-2 pt-2 border-t">
                  <ActionButtons conciliacao={conc} onRefresh={onRefresh} profile={profile} />
                </div>
              </div>
            ))}
            {items.length === 0 && (
              <div className="text-center py-8 text-gray-400 text-sm">
                Nenhuma conciliação
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}

// =============================================
// COMPONENTE: CalendarView (por data de apresentação)
// =============================================
const CalendarView = ({ conciliacoes, onViewDetails }) => {
  const [currentDate, setCurrentDate] = useState(new Date())
  const [selectedDate, setSelectedDate] = useState(null)
  
  const getDaysInMonth = (date) => {
    const year = date.getFullYear()
    const month = date.getMonth()
    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)
    const daysInMonth = lastDay.getDate()
    const startingDayOfWeek = firstDay.getDay()
    
    return { daysInMonth, startingDayOfWeek }
  }
  
  const getConciliacoesByDate = (date) => {
    const dateStr = date.toISOString().split('T')[0]
    return conciliacoes.filter(c => c.data_processamento === dateStr)
  }
  
  const { daysInMonth, startingDayOfWeek } = getDaysInMonth(currentDate)
  const monthNames = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
  const weekDays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
  
  const prevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))
  }
  
  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))
  }
  
  return (
    <div className="bg-white rounded-lg border p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-gray-900">
          {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
        </h3>
        <div className="flex gap-2">
          <button onClick={prevMonth} className="p-1.5 border rounded-lg hover:bg-gray-50">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button onClick={nextMonth} className="p-1.5 border rounded-lg hover:bg-gray-50">
            <ChevronRightIcon className="w-4 h-4" />
          </button>
        </div>
      </div>
      
      <div className="grid grid-cols-7 gap-1 mb-2">
        {weekDays.map(day => (
          <div key={day} className="text-center text-xs font-medium text-gray-500 py-2">
            {day}
          </div>
        ))}
      </div>
      
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: startingDayOfWeek }).map((_, i) => (
          <div key={`empty-${i}`} className="h-24 bg-gray-50 rounded-lg"></div>
        ))}
        
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), i + 1)
          const concs = getConciliacoesByDate(date)
          const isToday = new Date().toDateString() === date.toDateString()
          
          return (
            <div
              key={i}
              className={`h-24 border rounded-lg p-1 cursor-pointer hover:shadow-md transition-all ${selectedDate === i ? 'ring-2 ring-blue-500' : ''} ${isToday ? 'bg-blue-50' : ''}`}
              onClick={() => setSelectedDate(i)}
            >
              <div className="flex justify-between items-start">
                <span className={`text-xs font-medium ${isToday ? 'text-blue-600' : 'text-gray-700'}`}>
                  {i + 1}
                </span>
                {concs.length > 0 && (
                  <span className="px-1.5 py-0.5 bg-blue-100 text-blue-700 rounded-full text-xs">
                    {concs.length}
                  </span>
                )}
              </div>
              <div className="mt-1 space-y-1">
                {concs.slice(0, 2).map(conc => (
                  <div
                    key={conc.id}
                    className="text-xs truncate hover:underline cursor-pointer"
                    onClick={(e) => { e.stopPropagation(); onViewDetails(conc) }}
                  >
                    {conc.numero_lote}
                  </div>
                ))}
                {concs.length > 2 && (
                  <div className="text-xs text-gray-400">+{concs.length - 2}</div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: GanttView (por previsão de pagamento)
// =============================================
const GanttView = ({ conciliacoes, onViewDetails }) => {
  const [timelineStart, setTimelineStart] = useState(new Date())
  const [zoom, setZoom] = useState(7) // dias por coluna
  
  const getDateRange = () => {
    const dates = conciliacoes.map(c => c.data_pagamento).filter(Boolean)
    if (dates.length === 0) return { min: new Date(), max: new Date() }
    const min = new Date(Math.min(...dates.map(d => new Date(d))))
    const max = new Date(Math.max(...dates.map(d => new Date(d))))
    return { min, max }
  }
  
  const { min, max } = getDateRange()
  const totalDays = Math.ceil((max - min) / (1000 * 60 * 60 * 24)) + 30
  const columns = Math.ceil(totalDays / zoom)
  
  const getColumnDates = () => {
    const dates = []
    for (let i = 0; i <= columns; i++) {
      const date = new Date(min)
      date.setDate(min.getDate() + (i * zoom))
      dates.push(date)
    }
    return dates
  }
  
  const getPosition = (date) => {
    if (!date) return { left: 0, width: 0 }
    const dateObj = new Date(date)
    const diffDays = Math.ceil((dateObj - min) / (1000 * 60 * 60 * 24))
    const left = (diffDays / zoom) * 100
    return { left: Math.max(0, left), width: 100 }
  }
  
  const getStatusColor = (status) => {
    switch(status) {
      case 'conciliada': return 'bg-green-500'
      case 'pendente': return 'bg-yellow-500'
      case 'processada': return 'bg-blue-500'
      default: return 'bg-gray-500'
    }
  }
  
  const columnDates = getColumnDates()
  
  return (
    <div className="bg-white rounded-lg border overflow-hidden">
      <div className="p-3 border-b bg-gray-50 flex justify-between items-center">
        <h3 className="font-semibold text-gray-900">Cronograma de Pagamentos</h3>
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500">Zoom:</span>
          <select
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="px-2 py-1 border rounded text-sm"
          >
            <option value={3}>3 dias</option>
            <option value={7}>7 dias</option>
            <option value={14}>14 dias</option>
            <option value={30}>30 dias</option>
          </select>
        </div>
      </div>
      
      <div className="overflow-x-auto">
        <div className="min-w-[800px]">
          {/* Header com datas */}
          <div className="flex border-b">
            <div className="w-48 flex-shrink-0 p-2 bg-gray-50 font-medium text-sm">Conciliação</div>
            <div className="flex-1 flex">
              {columnDates.map((date, idx) => (
                <div
                  key={idx}
                  className="flex-1 text-center text-xs text-gray-500 p-2 border-l"
                  style={{ minWidth: '60px' }}
                >
                  {date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
                </div>
              ))}
            </div>
          </div>
          
          {/* Linhas de cada conciliação */}
          {conciliacoes.map(conc => {
            const { left, width } = getPosition(conc.data_pagamento)
            const diasRestantes = conc.data_pagamento ? 
              Math.ceil((new Date(conc.data_pagamento) - new Date()) / (1000 * 60 * 60 * 24)) : null
            const isAtrasado = diasRestantes !== null && diasRestantes < 0
            
            return (
              <div
                key={conc.id}
                className="flex border-b hover:bg-gray-50 cursor-pointer"
                onClick={() => onViewDetails(conc)}
              >
                <div className="w-48 flex-shrink-0 p-2">
                  <p className="font-medium text-sm truncate">{conc.numero_lote || 'N/A'}</p>
                  <p className="text-xs text-gray-500">{conc.convenios?.nome}</p>
                  {diasRestantes !== null && (
                    <p className={`text-xs ${isAtrasado ? 'text-red-600' : 'text-green-600'}`}>
                      {isAtrasado ? `${Math.abs(diasRestantes)} dias atrás` : `${diasRestantes} dias restantes`}
                    </p>
                  )}
                </div>
                <div className="flex-1 relative p-2">
                  <div
                    className={`absolute h-8 rounded-full ${getStatusColor(conc.status)} opacity-80 hover:opacity-100 transition`}
                    style={{
                      left: `${left}%`,
                      width: `${width}%`,
                      top: '8px'
                    }}
                  >
                    <div className="px-2 py-1 text-xs text-white truncate">
                      R$ {conc.valor_cobrado?.toLocaleString('pt-BR')}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
          
          {conciliacoes.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              Nenhuma conciliação com previsão de pagamento
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: ColumnVisibilityModal
// =============================================
const ColumnVisibilityModal = ({ isOpen, onClose, columns, visibleColumns, onToggleColumn, onReset }) => {
  if (!isOpen) return null
  
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4">
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="font-bold text-gray-900 flex items-center gap-2">
            <Columns className="w-5 h-5" />
            Personalizar Colunas
          </h3>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-4">
          <p className="text-sm text-gray-600 mb-4">Selecione as colunas que deseja exibir na tabela:</p>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {columns.map(col => (
              <label key={col.key} className="flex items-center justify-between py-2 border-b">
                <span className="text-sm text-gray-700">{col.label}</span>
                <input
                  type="checkbox"
                  checked={visibleColumns[col.key]}
                  onChange={() => onToggleColumn(col.key)}
                  className="w-4 h-4 text-blue-600 rounded border-gray-300"
                />
              </label>
            ))}
          </div>
        </div>
        <div className="p-4 border-t bg-gray-50 flex justify-between">
          <button
            onClick={onReset}
            className="px-4 py-2 text-gray-600 hover:text-gray-800 text-sm"
          >
            Restaurar Padrão
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm"
          >
            Aplicar
          </button>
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
  const [stats, setStats] = useState({ 
    total: 0, pendentes: 0, processadas: 0,
    conciliadas: 0, canceladas: 0, comGlosa: 0, comRecurso: 0 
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
  
  // Visualizações
  const [viewMode, setViewMode] = useState(() => {
    const saved = localStorage.getItem('conciliacao_view_mode')
    return saved || 'table'
  })
  
  // Ordenação
  const [sortField, setSortField] = useState('created_at')
  const [sortDirection, setSortDirection] = useState('desc')
  
  // Colunas personalizáveis
  const [showColumnModal, setShowColumnModal] = useState(false)
  const [visibleColumns, setVisibleColumns] = useState(() => {
    const saved = localStorage.getItem('conciliacao_visible_columns')
    if (saved) return JSON.parse(saved)
    return {
      id: true,
      pre_nota: true,
      convenio: true,
      valor: true,
      apresentacao: true,
      previsao: true,
      competencia: true,
      status: true,
      unidade: true,
      acoes: true
    }
  })
  
  // Largura das colunas
  const [columnWidths, setColumnWidths] = useState(() => {
    const saved = localStorage.getItem('conciliacao_column_widths')
    if (saved) return JSON.parse(saved)
    return {
      id: 80,
      pre_nota: 120,
      convenio: 150,
      valor: 120,
      apresentacao: 100,
      previsao: 100,
      competencia: 100,
      status: 100,
      unidade: 150,
      acoes: 120
    }
  })
  
  const columns = [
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
  
  // Salvar preferências
  useEffect(() => {
    localStorage.setItem('conciliacao_view_mode', viewMode)
  }, [viewMode])
  
  useEffect(() => {
    localStorage.setItem('conciliacao_visible_columns', JSON.stringify(visibleColumns))
  }, [visibleColumns])
  
  useEffect(() => {
    localStorage.setItem('conciliacao_column_widths', JSON.stringify(columnWidths))
  }, [columnWidths])
  
  useEffect(() => {
    if (tenantAtual?.id) carregarConciliacoes()
  }, [tenantAtual, unidadeAtual])
  
  useEffect(() => {
    filtrarConciliacoes()
  }, [conciliacoes, searchTerm, statusFilter, dateFilter])
  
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

      let query = supabase
        .from('conciliacoes')
        .select('*')
        .eq('tenant_id', tenantId)
        .order(sortField, { ascending: sortDirection === 'asc' })
      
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
  }

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortDirection('asc')
    }
    carregarConciliacoes()
  }

  const handleToggleColumn = (columnKey) => {
    setVisibleColumns(prev => ({ ...prev, [columnKey]: !prev[columnKey] }))
  }

  const handleResetColumns = () => {
    setVisibleColumns({
      id: true,
      pre_nota: true,
      convenio: true,
      valor: true,
      apresentacao: true,
      previsao: true,
      competencia: true,
      status: true,
      unidade: true,
      acoes: true
    })
  }

  const handleResizeColumn = (columnKey, newWidth) => {
    setColumnWidths(prev => ({ ...prev, [columnKey]: Math.max(60, newWidth) }))
  }

  const handleExport = () => {
    const visibleCols = columns.filter(col => visibleColumns[col.key])
    const headers = visibleCols.map(col => col.label)
    const rows = filteredConciliacoes.map(c => {
      const row = []
      visibleCols.forEach(col => {
        switch(col.key) {
          case 'id': row.push(c.id?.substring(0, 8)); break
          case 'pre_nota': row.push(c.numero_lote || ''); break
          case 'convenio': row.push(c.convenios?.nome || ''); break
          case 'valor': row.push(c.valor_cobrado?.toFixed(2) || '0.00'); break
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

  const renderSortIcon = (field) => {
    if (sortField !== field) return null
    return sortDirection === 'asc' ? 
      <ChevronDown className="w-3 h-3 ml-1" /> : 
      <ChevronUp className="w-3 h-3 ml-1" />
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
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
            {/* Botões de visualização */}
            <div className="flex border rounded-lg overflow-hidden">
              <button
                onClick={() => setViewMode('table')}
                className={`p-1.5 px-3 text-sm ${viewMode === 'table' ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
                title="Visualização em Tabela"
              >
                <List className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('kanban')}
                className={`p-1.5 px-3 text-sm ${viewMode === 'kanban' ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
                title="Visualização em Cards (Kanban)"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('calendar')}
                className={`p-1.5 px-3 text-sm ${viewMode === 'calendar' ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
                title="Visualização em Calendário"
              >
                <Calendar className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('gantt')}
                className={`p-1.5 px-3 text-sm ${viewMode === 'gantt' ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
                title="Visualização em Gantt"
              >
                <Layout className="w-4 h-4" />
              </button>
            </div>
            
            {/* Botão personalizar colunas (só na tabela) */}
            {viewMode === 'table' && (
              <button
                onClick={() => setShowColumnModal(true)}
                className="p-2 border rounded-lg hover:bg-gray-50"
                title="Personalizar colunas"
              >
                <Columns className="w-4 h-4" />
              </button>
            )}
            
            <button onClick={carregarConciliacoes} className="p-2 border rounded-lg hover:bg-gray-50" title="Atualizar">
              <RefreshCw className="w-4 h-4" />
            </button>
            <button onClick={handleExport} className="flex items-center gap-1.5 px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm">
              <Download className="w-4 h-4" /> Exportar
            </button>
            <button 
              onClick={() => setAjudaModalOpen(true)} 
              className="p-2 border rounded-lg hover:bg-gray-50 text-gray-600 hover:text-blue-600"
              title="Ajuda"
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
          <StatCard title="Total" value={stats.total} icon={FileText} color="blue" active={activeFilter === 'total'} onClick={() => filtrarPorStatus('total', 'todas')} />
          <StatCard title="Pendentes" value={stats.pendentes} icon={Clock} color="yellow" active={activeFilter === 'pendentes'} onClick={() => filtrarPorStatus('pendentes', 'pendentes')} />
          <StatCard title="Processadas" value={stats.processadas} icon={RefreshCw} color="blue" active={activeFilter === 'processadas'} onClick={() => filtrarPorStatus('processadas', 'processadas')} />
          <StatCard title="Finalizadas" value={stats.conciliadas} icon={CheckCircle} color="green" active={activeFilter === 'conciliadas'} onClick={() => filtrarPorStatus('conciliadas', 'conciliadas')} />
          <StatCard title="Canceladas" value={stats.canceladas} icon={X} color="red" active={activeFilter === 'canceladas'} onClick={() => filtrarPorStatus('canceladas', 'canceladas')} />
          <StatCard title="Com Glosa" value={stats.comGlosa} icon={AlertCircle} color="orange" active={activeFilter === 'com_glosa'} onClick={() => filtrarPorStatus('com_glosa', 'com_glosa')} />
          <StatCard title="Com Recurso" value={stats.comRecurso} icon={FileWarning} color="purple" active={activeFilter === 'com_recurso'} onClick={() => filtrarPorStatus('com_recurso', 'com_recurso')} />
          <StatCard title="% Conciliação" value={`${stats.total > 0 ? ((stats.conciliadas / stats.total) * 100).toFixed(0) : 0}%`} icon={TrendingUp} color="teal" active={false} onClick={() => {}} />
        </div>

        {/* Filtros */}
        <div className="bg-white rounded-lg border p-3 mb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input type="text" placeholder="Buscar..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-9 pr-3 py-1.5 border rounded-lg text-sm" />
            </div>
            <FilterDropdown options={statusOptions} value={statusFilter} onChange={(val) => { setStatusFilter(val); setActiveFilter(val === 'todas' ? null : val) }} label="Status" />
            <FilterDropdown options={dateOptions} value={dateFilter} onChange={setDateFilter} label="Período" />
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Calendar className="w-4 h-4" />
              {new Date().toLocaleDateString('pt-BR')}
            </div>
          </div>
        </div>

        {/* Visualização */}
        {viewMode === 'table' && (
          <div className="bg-white rounded-lg border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    {columns.filter(col => visibleColumns[col.key]).map(col => (
                      <th
                        key={col.key}
                        className="text-left py-2.5 px-2 text-xs font-medium text-gray-500 cursor-pointer hover:text-gray-700 group"
                        style={{ width: columnWidths[col.key] }}
                        onClick={() => col.key !== 'acoes' && handleSort(col.key)}
                      >
                        <div className="flex items-center gap-1">
                          {col.label}
                          {col.key !== 'acoes' && renderSortIcon(col.key)}
                          {col.key !== 'acoes' && (
                            <div 
                              className="w-1 h-6 bg-gray-300 absolute right-0 top-1/2 transform -translate-y-1/2 cursor-col-resize opacity-0 group-hover:opacity-100 transition"
                              onMouseDown={(e) => {
                                e.preventDefault()
                                const startX = e.clientX
                                const startWidth = columnWidths[col.key]
                                const onMouseMove = (moveEvent) => {
                                  const newWidth = startWidth + (moveEvent.clientX - startX)
                                  handleResizeColumn(col.key, newWidth)
                                }
                                const onMouseUp = () => {
                                  document.removeEventListener('mousemove', onMouseMove)
                                  document.removeEventListener('mouseup', onMouseUp)
                                }
                                document.addEventListener('mousemove', onMouseMove)
                                document.addEventListener('mouseup', onMouseUp)
                              }}
                            />
                          )}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {paginatedConciliacoes.length === 0 ? (
                    <tr><td colSpan={columns.filter(c => visibleColumns[c.key]).length} className="text-center py-8 text-gray-500">Nenhuma conciliação encontrada</td></tr>
                  ) : (
                    paginatedConciliacoes.map((conc) => (
                      <tr key={conc.id} className="hover:bg-gray-50">
                        {visibleColumns.id && <td className="py-2.5 px-2 text-xs font-mono text-gray-500">{conc.id?.substring(0, 8)}...</td>}
                        {visibleColumns.pre_nota && <td className="py-2.5 px-2 text-sm">{conc.numero_lote || '-'}</td>}
                        {visibleColumns.convenio && <td className="py-2.5 px-2 text-sm">{conc.convenios?.nome || '-'}</td>}
                        {visibleColumns.valor && <td className="py-2.5 px-2 text-sm text-right font-medium">R$ {(conc.valor_cobrado || 0).toLocaleString('pt-BR')}</td>}
                        {visibleColumns.apresentacao && <td className="py-2.5 px-2 text-sm">{conc.data_processamento ? new Date(conc.data_processamento).toLocaleDateString('pt-BR') : '-'}</td>}
                        {visibleColumns.previsao && <td className="py-2.5 px-2 text-sm">{conc.data_pagamento ? new Date(conc.data_pagamento).toLocaleDateString('pt-BR') : '-'}</td>}
                        {visibleColumns.competencia && <td className="py-2.5 px-2 text-sm">{conc.data_competencia ? new Date(conc.data_competencia).toLocaleDateString('pt-BR') : '-'}</td>}
                        {visibleColumns.status && <td className="py-2.5 px-2 text-center"><StatusBadge status={conc.status} /></td>}
                        {visibleColumns.unidade && <td className="py-2.5 px-2 text-sm">{conc.unidades?.nome || '-'}</td>}
                        {visibleColumns.acoes && <td className="py-2.5 px-2"><ActionButtons conciliacao={conc} onRefresh={carregarConciliacoes} profile={profile} /></td>}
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
        )}

        {viewMode === 'kanban' && (
          <CardView conciliacoes={filteredConciliacoes} onViewDetails={handleViewConciliacao} onRefresh={carregarConciliacoes} profile={profile} />
        )}

        {viewMode === 'calendar' && (
          <CalendarView conciliacoes={filteredConciliacoes} onViewDetails={handleViewConciliacao} />
        )}

        {viewMode === 'gantt' && (
          <GanttView conciliacoes={filteredConciliacoes} onViewDetails={handleViewConciliacao} />
        )}
      </div>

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

      {/* Modal de Personalização de Colunas */}
      <ColumnVisibilityModal
        isOpen={showColumnModal}
        onClose={() => setShowColumnModal(false)}
        columns={columns}
        visibleColumns={visibleColumns}
        onToggleColumn={handleToggleColumn}
        onReset={handleResetColumns}
      />

      {/* Modal de Ajuda */}
      <AjudaBotoesModal isOpen={ajudaModalOpen} onClose={() => setAjudaModalOpen(false)} />
    </div>
  )
}
