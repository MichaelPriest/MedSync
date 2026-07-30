import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import {
  Save, DollarSign, Calendar, CheckCircle, ArrowLeft,
  FileText, Package, Receipt, FileCode, AlertCircle,
  Building2, CreditCard, Hash, Eye, ChevronDown, ChevronRight,
  Check, X, RefreshCw, Search, Filter, CheckSquare, Square,
  Loader, List, User, Clock, Phone, Mail, MapPin, Activity,
  ClipboardList, Stethoscope, Pill, Thermometer, Scissors,
  Calendar as CalendarIcon, CreditCard as CreditCardIcon,
  Download, XCircle, Edit3, Scale, Info, Trash2, Plus,
  FileCheck, Clipboard, MessageSquare, TrendingUp, TrendingDown,
  BarChart3, PieChart, Zap, Shield, Award, Gift, Star,
  Layers, Grid3x3, LayoutGrid, ListChecks
} from 'lucide-react'

// =============================================
// COMPONENTES REUTILIZÁVEIS MELHORADOS
// =============================================

// Badge de status com ícone e tooltip integrado
const StatusBadge = ({ status, valorGlosa, valorPago, possuiRecurso, quantidadeRecursos, protocolo }) => {
  const getStatusConfig = () => {
    if (status === 'conciliada' || (valorPago && valorPago > 0)) {
      return {
        label: 'Conciliada',
        icon: <CheckCircle className="w-3.5 h-3.5" />,
        color: 'bg-green-100 text-green-700 border-green-200',
        tooltip: protocolo ? `Conciliada - Protocolo: ${protocolo}` : 'Pagamento confirmado'
      }
    }
    if (possuiRecurso) {
      return {
        label: quantidadeRecursos > 1 ? `${quantidadeRecursos}x Recursos` : 'Em Recurso',
        icon: <Scale className="w-3.5 h-3.5" />,
        color: 'bg-purple-100 text-purple-700 border-purple-200',
        tooltip: quantidadeRecursos > 1 
          ? `${quantidadeRecursos} recursos protocolados - aguardando decisão`
          : 'Glosa contestada via recurso'
      }
    }
    if (valorGlosa && valorGlosa > 0) {
      return {
        label: 'Com Glosa',
        icon: <AlertCircle className="w-3.5 h-3.5" />,
        color: 'bg-red-100 text-red-700 border-red-200',
        tooltip: 'Valor glosado - não pago'
      }
    }
    if (status === 'pendente' || !status) {
      return {
        label: 'Pendente',
        icon: <Clock className="w-3.5 h-3.5" />,
        color: 'bg-yellow-100 text-yellow-700 border-yellow-200',
        tooltip: 'Aguardando processamento'
      }
    }
    if (status === 'cancelada') {
      return {
        label: 'Cancelada',
        icon: <XCircle className="w-3.5 h-3.5" />,
        color: 'bg-gray-100 text-gray-700 border-gray-200',
        tooltip: 'Guia cancelada'
      }
    }
    return {
      label: status || 'Desconhecido',
      icon: <AlertCircle className="w-3.5 h-3.5" />,
      color: 'bg-gray-100 text-gray-700 border-gray-200',
      tooltip: ''
    }
  }

  const config = getStatusConfig()

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${config.color}`} title={config.tooltip}>
      {config.icon}
      {config.label}
      {protocolo && <span className="ml-1 text-[10px] opacity-60">📋</span>}
    </span>
  )
}

// Tooltip melhorado com posicionamento
const Tooltip = ({ children, content, position = 'top' }) => {
  const [show, setShow] = useState(false)
  const positions = {
    top: '-top-8 left-1/2 -translate-x-1/2',
    bottom: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
    left: 'top-1/2 -translate-y-1/2 right-full mr-2',
    right: 'top-1/2 -translate-y-1/2 left-full ml-2'
  }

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
        <div className={`absolute z-50 px-2.5 py-1.5 text-xs text-white bg-gray-900 rounded-lg shadow-lg ${positions[position]} whitespace-nowrap max-w-xs`}>
          {content}
          <div className="absolute w-2 h-2 bg-gray-900 transform rotate-45 -bottom-1 left-1/2 -translate-x-1/2"></div>
        </div>
      )}
    </div>
  )
}

// Card de estatística
const StatCard = ({ label, value, icon: Icon, color, subtitle }) => (
  <div className={`bg-white rounded-xl shadow-sm p-4 border-l-4 border-${color}-500 hover:shadow-md transition-shadow`}>
    <div className="flex items-center justify-between">
      <div>
        <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">{label}</p>
        <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
        {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
      </div>
      <div className={`p-2 bg-${color}-100 rounded-lg`}>
        <Icon className={`w-5 h-5 text-${color}-600`} />
      </div>
    </div>
  </div>
)

// Botão de ação
const ActionButton = ({ onClick, children, variant = 'primary', icon: Icon, loading, disabled, className = '' }) => {
  const variants = {
    primary: 'bg-blue-600 hover:bg-blue-700 text-white',
    success: 'bg-green-600 hover:bg-green-700 text-white',
    danger: 'bg-red-600 hover:bg-red-700 text-white',
    warning: 'bg-yellow-500 hover:bg-yellow-600 text-white',
    outline: 'border border-gray-300 hover:bg-gray-50 text-gray-700',
    ghost: 'hover:bg-gray-100 text-gray-600'
  }

  return (
    <button
      onClick={onClick}
      disabled={loading || disabled}
      className={`px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant] || variants.primary} ${className}`}
    >
      {loading ? <Loader className="w-4 h-4 animate-spin" /> : Icon && <Icon className="w-4 h-4" />}
      {children}
    </button>
  )
}

// =============================================
// MODAL PAGAMENTO MELHORADO
// =============================================
const ModalPagamento = ({ isOpen, onClose, onConfirm, guia, loading }) => {
  const [valorPago, setValorPago] = useState('')
  const [editando, setEditando] = useState(false)
  const [possuiRecurso, setPossuiRecurso] = useState(false)
  const [recursoInfo, setRecursoInfo] = useState(null)
  const [mostrarDetalhesRecursos, setMostrarDetalhesRecursos] = useState(false)
  const [numeroProtocolo, setNumeroProtocolo] = useState('')
  const [dataProtocolo, setDataProtocolo] = useState('')
  const [tipoProtocolo, setTipoProtocolo] = useState('recebimento')
  const [recursoExpandido, setRecursoExpandido] = useState(null)

  useEffect(() => {
    if (guia && isOpen) {
      carregarInfoRecurso()
      if (guia.valor_pago_guia > 0) {
        setValorPago(guia.valor_pago_guia.toString())
        setEditando(true)
      } else {
        setValorPago('')
        setEditando(false)
      }
      setNumeroProtocolo(guia.protocolo_recebimento || '')
      setDataProtocolo(guia.data_protocolo_recebimento || new Date().toISOString().split('T')[0])
      setTipoProtocolo(guia.tipo_protocolo_recebimento || 'recebimento')
    }
  }, [guia, isOpen])

  const carregarInfoRecurso = async () => {
    if (!guia?.id) return
    try {
      const { data } = await supabase
        .from('recursos')
        .select('*')
        .eq('metadata->>guia_id', guia.id)
        .order('created_at', { ascending: false })
      if (data && data.length > 0) {
        setPossuiRecurso(true)
        const valorTotalSolicitado = data.reduce((sum, r) => sum + (r.valor_solicitado || 0), 0)
        const valorTotalDeferido = data.reduce((sum, r) => sum + (r.valor_deferido || 0), 0)
        setRecursoInfo({
          ...data[0],
          valor_solicitado_total: valorTotalSolicitado,
          valor_deferido_total: valorTotalDeferido,
          quantidade_recursos: data.length,
          recursos: data
        })
      } else {
        setPossuiRecurso(false)
        setRecursoInfo(null)
      }
    } catch (error) {
      console.error('Erro ao buscar recurso:', error)
    }
  }

  if (!isOpen || !guia) return null

  const valorInformado = Number(guia.valor_informado_guia) || 0
  const valorGlosa = Number(guia.valor_glosa_guia) || 0
  const valorPagoExistente = Number(guia.valor_pago_guia) || 0
  const valorLiquido = valorInformado - valorGlosa
  const valorMaximo = valorLiquido
  const isEditMode = editando || valorPagoExistente > 0

  const handleConfirm = () => {
    const valor = parseFloat(valorPago)
    if (isNaN(valor) || valor < 0) {
      notify.error('Informe um valor válido')
      return
    }
    if (valor > valorMaximo && valorMaximo > 0) {
      notify.error(`Valor não pode ser maior que R$ ${valorMaximo.toLocaleString('pt-BR')}`)
      return
    }
    if (valor > 0 && !numeroProtocolo.trim()) {
      notify.error('Informe o número do protocolo de recebimento')
      return
    }
    onConfirm(guia.id, valor, possuiRecurso, recursoInfo, {
      protocolo: numeroProtocolo,
      data_protocolo: dataProtocolo,
      tipo_protocolo: tipoProtocolo
    })
  }

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto transform transition-all animate-slideUp">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-gradient-to-r from-green-50 to-emerald-50 rounded-t-2xl px-6 py-4 border-b border-green-100">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-gray-900">
                {isEditMode ? 'Editar Conciliação' : 'Registrar Pagamento'}
              </h3>
              <p className="text-sm text-gray-600 flex items-center gap-2">
                <FileText className="w-4 h-4" />
                {guia.numero_guia_prestador || guia.numero_guia_operadora}
              </p>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-white/50 rounded-full transition">
              <X className="w-5 h-5 text-gray-500" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6">
          {/* Resumo de valores */}
          <div className="bg-gray-50 rounded-xl p-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Valor Informado</span>
              <span className="font-semibold">R$ {valorInformado.toLocaleString('pt-BR')}</span>
            </div>
            {valorGlosa > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Valor Glosa</span>
                <span className="font-semibold text-red-600">- R$ {valorGlosa.toLocaleString('pt-BR')}</span>
              </div>
            )}
            {possuiRecurso && recursoInfo && (
              <div className="bg-blue-50 rounded-lg p-3 border border-blue-200 mt-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Scale className="w-4 h-4 text-blue-600" />
                    <span className="font-medium text-blue-800">
                      {recursoInfo.quantidade_recursos > 1 
                        ? `${recursoInfo.quantidade_recursos} Recursos` 
                        : 'Recurso'}
                    </span>
                  </div>
                  <button
                    onClick={() => setMostrarDetalhesRecursos(!mostrarDetalhesRecursos)}
                    className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1"
                  >
                    {mostrarDetalhesRecursos ? 'Ocultar' : 'Ver detalhes'}
                    {mostrarDetalhesRecursos ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                  </button>
                </div>
                {mostrarDetalhesRecursos && recursoInfo.recursos?.map((rec, idx) => {
                  const isExpanded = recursoExpandido === rec.id
                  return (
                    <div key={rec.id} className="mt-2 text-xs border-t border-blue-100 pt-2 first:border-t-0 first:pt-0">
                      <div className="flex items-center justify-between">
                        <div>
                          <p><strong>Protocolo:</strong> {rec.numero_protocolo || 'N/A'}</p>
                          <p><strong>Solicitado:</strong> R$ {rec.valor_solicitado?.toLocaleString('pt-BR')}</p>
                          <p><strong>Status:</strong> {rec.status === 'deferido' ? '✅ Deferido' : 
                                                      rec.status === 'parcialmente_deferido' ? '🔄 Parcial' : 
                                                      rec.status === 'aberto' ? '⏳ Em aberto' : rec.status}</p>
                        </div>
                        <button
                          onClick={() => setRecursoExpandido(isExpanded ? null : rec.id)}
                          className="text-blue-600 hover:text-blue-800 flex items-center gap-1"
                        >
                          {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                          {isExpanded ? 'Ocultar justificativa' : 'Ver justificativa'}
                        </button>
                      </div>
                      {isExpanded && rec.justificativa && (
                        <div className="mt-1 p-2 bg-white/70 rounded border border-blue-200 text-gray-700 flex items-start gap-1">
                          <MessageSquare className="w-3 h-3 mt-0.5 text-blue-500 flex-shrink-0" />
                          <span className="whitespace-pre-wrap break-words">{rec.justificativa}</span>
                        </div>
                      )}
                    </div>
                  )
                })}
                <p className="text-xs text-blue-600 mt-2 pt-2 border-t border-blue-200">
                  Total solicitado: <strong>R$ {(recursoInfo.valor_solicitado_total || recursoInfo.valor_solicitado)?.toLocaleString('pt-BR')}</strong>
                </p>
              </div>
            )}
            {valorPagoExistente > 0 && !editando && (
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Já Conciliado</span>
                <span className="font-semibold text-green-600">R$ {valorPagoExistente.toLocaleString('pt-BR')}</span>
              </div>
            )}
            <div className="flex justify-between pt-2 border-t border-dashed text-lg">
              <span className="font-medium text-gray-700">Valor a Conciliar</span>
              <span className="font-bold text-green-600">
                R$ {(valorMaximo - (editando ? 0 : valorPagoExistente)).toLocaleString('pt-BR')}
              </span>
            </div>
          </div>

          {/* Valor a pagar */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {isEditMode ? 'Novo Valor Conciliado' : 'Valor a Pagar'}
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">R$</span>
              <input
                type="number"
                step="0.01"
                min="0"
                max={valorMaximo}
                value={valorPago}
                onChange={(e) => setValorPago(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-lg"
                placeholder="0,00"
                autoFocus
              />
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Máximo: R$ {valorMaximo.toLocaleString('pt-BR')}
            </p>
          </div>

          {/* Protocolo */}
          <div className="border-t pt-4">
            <div className="flex items-center gap-2 mb-3">
              <FileCheck className="w-4 h-4 text-blue-600" />
              <h4 className="font-medium text-gray-700">Protocolo de Recebimento</h4>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Número do Protocolo *</label>
                <input
                  type="text"
                  value={numeroProtocolo}
                  onChange={(e) => setNumeroProtocolo(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent font-mono text-sm"
                  placeholder="Ex: PROTO-2024-001"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Data do Protocolo</label>
                  <input
                    type="date"
                    value={dataProtocolo}
                    onChange={(e) => setDataProtocolo(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Tipo</label>
                  <select
                    value={tipoProtocolo}
                    onChange={(e) => setTipoProtocolo(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-sm bg-white"
                  >
                    <option value="recebimento">Recebimento</option>
                    <option value="pagamento">Pagamento</option>
                    <option value="conciliacao">Conciliação</option>
                    <option value="outro">Outro</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {isEditMode && (
            <div className="bg-yellow-50 p-3 rounded-lg text-xs text-yellow-700 flex items-start gap-2">
              <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>Editando valor já conciliado. O sistema atualizará o valor e o protocolo.</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-gray-50 rounded-b-2xl px-6 py-4 border-t border-gray-200 flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition">
            Cancelar
          </button>
          <button
            onClick={handleConfirm}
            disabled={loading}
            className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-lg transition flex items-center gap-2 disabled:opacity-50"
          >
            {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            {isEditMode ? 'Atualizar' : 'Registrar'}
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function RecebimentoRecurso() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [processingAll, setProcessingAll] = useState(false)
  const [conciliacao, setConciliacao] = useState(null)
  const [recursos, setRecursos] = useState([])
  const [guias, setGuias] = useState([])
  const [filteredGuias, setFilteredGuias] = useState([])
  const [recursosInfo, setRecursosInfo] = useState({})
  const [recursoSelecionado, setRecursoSelecionado] = useState(null)
  const [showGuiaDetails, setShowGuiaDetails] = useState(false)
  const [showGuiasList, setShowGuiasList] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('todas')
  const [selectedGuias, setSelectedGuias] = useState(new Set())
  const [modalConfirmOpen, setModalConfirmOpen] = useState(false)
  const [modalPagamentoOpen, setModalPagamentoOpen] = useState(false)
  const [modalVisualizacaoOpen, setModalVisualizacaoOpen] = useState(false)
  const [guiaSelecionada, setGuiaSelecionada] = useState(null)
  const [confirmAction, setConfirmAction] = useState(null)

  const [formData, setFormData] = useState({
    recurso_id: '',
    valor_recebido: '',
    data_recebimento: new Date().toISOString().split('T')[0],
    observacoes: ''
  })

  useEffect(() => { carregarDados() }, [id])
  useEffect(() => { filtrarGuias() }, [guias, searchTerm, statusFilter])

  // ... (funções carregarDados, carregarRecursosInfo, etc. mantidas iguais, apenas com as melhorias visuais)

  // =============================================
  // RENDER PRINCIPAL (melhorado)
  // =============================================

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="text-center">
          <Loader className="w-12 h-12 animate-spin text-green-600 mx-auto mb-4" />
          <p className="text-gray-500">Carregando dados...</p>
        </div>
      </div>
    )
  }

  const statsGuias = {
    total: guias.length,
    pendentes: guias.filter(g => g.status_conciliacao === 'pendente' || !g.status_conciliacao).length,
    conciliadas: guias.filter(g => g.status_conciliacao === 'conciliada' || g.valor_pago_guia > 0).length,
    comGlosa: guias.filter(g => (g.valor_glosa_guia || 0) > 0 && !recursosInfo[g.id]).length,
    pagas: guias.filter(g => (g.valor_pago_guia || 0) > 0).length,
    emRecurso: Object.keys(recursosInfo).length,
    comProtocolo: guias.filter(g => g.protocolo_recebimento && g.protocolo_recebimento.length > 0).length,
    totalRecursos: Object.values(recursosInfo).reduce((sum, info) => sum + (info.quantidade_recursos || 0), 0)
  }

  const totalInformado = filteredGuias.reduce((sum, g) => sum + (g.valor_informado_guia || 0), 0)
  const totalPago = filteredGuias.reduce((sum, g) => sum + (g.valor_pago_guia || 0), 0)
  const totalGlosa = filteredGuias.reduce((sum, g) => sum + (g.valor_glosa_guia || 0), 0)

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center gap-4 sticky top-0 z-20 shadow-sm">
        <Link to="/conciliacao" className="p-2 hover:bg-gray-100 rounded-full transition">
          <ArrowLeft className="w-5 h-5 text-gray-600" />
        </Link>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <CheckCircle className="w-6 h-6 text-green-600" />
            Recebimento de Recurso
          </h1>
          <p className="text-sm text-gray-500">Conciliação: {conciliacao?.numero_lote}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={carregarDados} className="p-2 hover:bg-gray-100 rounded-full transition">
            <RefreshCw className="w-5 h-5 text-gray-500" />
          </button>
        </div>
      </header>

      <div className="p-6">
        {/* Tabs */}
        <div className="flex gap-1 mb-6 bg-gray-100 p-1 rounded-xl">
          <button
            onClick={() => setShowGuiasList(false)}
            className={`flex-1 px-4 py-2.5 text-sm font-medium rounded-lg transition ${
              !showGuiasList
                ? 'bg-white text-green-700 shadow-sm'
                : 'text-gray-600 hover:bg-gray-200/50'
            }`}
          >
            <DollarSign className="w-4 h-4 inline mr-2" />
            Registrar Recebimento
          </button>
          <button
            onClick={() => setShowGuiasList(true)}
            className={`flex-1 px-4 py-2.5 text-sm font-medium rounded-lg transition ${
              showGuiasList
                ? 'bg-white text-green-700 shadow-sm'
                : 'text-gray-600 hover:bg-gray-200/50'
            }`}
          >
            <List className="w-4 h-4 inline mr-2" />
            Conciliação de Guias ({guias.length})
          </button>
        </div>

        {!showGuiasList ? (
          // ====== ABA REGISTRAR RECEBIMENTO ======
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                    <DollarSign className="w-5 h-5 text-green-600" />
                    Dados do Recebimento
                  </h3>
                  <button
                    onClick={() => setFormData({ ...formData, recurso_id: formData.recurso_id === 'all' ? '' : 'all' })}
                    className="text-sm text-blue-600 hover:text-blue-800 flex items-center gap-1"
                  >
                    {formData.recurso_id === 'all' ? (
                      <><CheckSquare className="w-4 h-4" /> Desmarcar Todos</>
                    ) : (
                      <><Square className="w-4 h-4" /> Selecionar Todos</>
                    )}
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Selecione o Recurso <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={formData.recurso_id}
                      onChange={(e) => handleRecursoSelect(e.target.value)}
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent bg-white"
                      required
                    >
                      <option value="">Selecione um recurso</option>
                      <option value="all" className="font-bold text-blue-600">✅ TODOS OS RECURSOS</option>
                      {recursos.map((recurso) => {
                        const valorPendente = (recurso.valor_solicitado || 0) - (recurso.valor_deferido || 0)
                        const numeroGuia = recurso.numero_guia || recurso.metadata?.numero_guia_origem || 'SEM GUIA'
                        return (
                          <option key={recurso.id} value={recurso.id}>
                            Guia: {numeroGuia} - {recurso.glosas?.descricao?.substring(0, 30)} - Pendente: R$ {valorPendente.toLocaleString('pt-BR')}
                          </option>
                        )
                      })}
                    </select>
                  </div>

                  {recursoSelecionado && formData.recurso_id !== 'all' && (
                    <>
                      <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl p-4 border border-green-200">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                          <div>
                            <p className="text-xs text-gray-500">Nº Guia</p>
                            <p className="font-mono font-medium">{recursoSelecionado.numero_guia || recursoSelecionado.metadata?.numero_guia_origem || '-'}</p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-500">Valor Solicitado</p>
                            <p className="font-bold text-purple-600">R$ {recursoSelecionado.valor_solicitado?.toLocaleString('pt-BR')}</p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-500">Já Recebido</p>
                            <p className="font-bold text-green-600">R$ {(recursoSelecionado.valor_deferido || 0).toLocaleString('pt-BR')}</p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-500">Pendente</p>
                            <p className="font-bold text-orange-600">R$ {((recursoSelecionado.valor_solicitado || 0) - (recursoSelecionado.valor_deferido || 0)).toLocaleString('pt-BR')}</p>
                          </div>
                        </div>
                        {recursoSelecionado.justificativa && (
                          <div className="mt-3 p-3 bg-blue-50 rounded-lg border border-blue-200 text-sm text-blue-700 flex items-start gap-2">
                            <MessageSquare className="w-4 h-4 flex-shrink-0 mt-0.5" />
                            <span><strong>Justificativa:</strong> {recursoSelecionado.justificativa}</span>
                          </div>
                        )}
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Valor Recebido <span className="text-red-500">*</span></label>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">R$</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            max={(recursoSelecionado.valor_solicitado || 0) - (recursoSelecionado.valor_deferido || 0)}
                            value={formData.valor_recebido}
                            onChange={(e) => setFormData({ ...formData, valor_recebido: e.target.value })}
                            className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                            required
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {formData.recurso_id === 'all' && (
                    <div className="bg-blue-50 rounded-xl p-4 border border-blue-200">
                      <p className="text-sm font-medium text-blue-800">
                        Você selecionou TODOS os recursos ({recursos.length} recursos)
                      </p>
                      <p className="text-xs text-blue-600 mt-1">
                        Todos os recursos serão marcados como deferidos integralmente.
                      </p>
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Data do Recebimento <span className="text-red-500">*</span></label>
                    <div className="relative">
                      <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <input
                        type="date"
                        value={formData.data_recebimento}
                        onChange={(e) => setFormData({ ...formData, data_recebimento: e.target.value })}
                        className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Observações</label>
                    <textarea
                      rows={3}
                      value={formData.observacoes}
                      onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })}
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent resize-none"
                      placeholder="Observações sobre o recebimento..."
                    />
                  </div>

                  <div className="flex justify-end gap-3 pt-4 border-t">
                    <Link to="/conciliacao" className="px-5 py-2.5 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm font-medium transition">
                      Cancelar
                    </Link>
                    <button
                      type="submit"
                      disabled={saving || (!recursoSelecionado && formData.recurso_id !== 'all')}
                      className="px-6 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium transition flex items-center gap-2 disabled:opacity-50"
                    >
                      <CheckCircle className="w-4 h-4" />
                      {saving ? 'Salvando...' : 'Registrar Recebimento'}
                    </button>
                  </div>
                </form>
              </div>
            </div>

            <div className="lg:col-span-1">
              {recursoSelecionado && formData.recurso_id !== 'all' ? (
                <div className="space-y-4">
                  <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                    <h3 className="font-semibold text-gray-800 flex items-center gap-2 mb-4">
                      <FileText className="w-5 h-5 text-purple-600" />
                      Detalhes do Recurso
                    </h3>
                    <div className="space-y-3 text-sm">
                      <div className="flex justify-between border-b pb-2">
                        <span className="text-gray-500">Protocolo</span>
                        <span className="font-mono font-medium">{recursoSelecionado.numero_protocolo || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between border-b pb-2">
                        <span className="text-gray-500">Data Abertura</span>
                        <span className="font-medium">{formatarData(recursoSelecionado.data_abertura)}</span>
                      </div>
                      <div className="flex justify-between border-b pb-2">
                        <span className="text-gray-500">Status</span>
                        <StatusBadge status={recursoSelecionado.status || 'aberto'} />
                      </div>
                      <div className="flex justify-between border-b pb-2">
                        <span className="text-gray-500">Glosa</span>
                        <span className="font-medium">{recursoSelecionado.glosas?.descricao || 'N/A'}</span>
                      </div>
                      {recursoSelecionado.justificativa && (
                        <div className="mt-2 p-3 bg-blue-50 rounded-lg border border-blue-200 text-xs text-blue-700 flex items-start gap-2">
                          <MessageSquare className="w-3 h-3 flex-shrink-0 mt-0.5" />
                          <span><strong>Justificativa:</strong> {recursoSelecionado.justificativa}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {recursoSelecionado.metadata && (
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                      <button onClick={() => setShowGuiaDetails(!showGuiaDetails)} className="w-full flex items-center justify-between">
                        <h3 className="font-semibold text-gray-800 flex items-center gap-2">
                          <FileCode className="w-5 h-5 text-blue-600" />
                          Dados da Guia
                        </h3>
                        {showGuiaDetails ? <ChevronDown className="w-5 h-5 text-gray-400" /> : <ChevronRight className="w-5 h-5 text-gray-400" />}
                      </button>
                      {showGuiaDetails && (
                        <div className="mt-3 space-y-2 text-xs grid grid-cols-2 gap-2">
                          <div><span className="text-gray-500">Guia:</span> <span className="font-medium">{recursoSelecionado.metadata.numero_guia_origem || 'N/A'}</span></div>
                          <div><span className="text-gray-500">Senha:</span> <span className="font-medium">{recursoSelecionado.metadata.senha || 'N/A'}</span></div>
                          <div className="col-span-2"><span className="text-gray-500">Cód. Glosa:</span> <span className="font-medium text-red-600">{recursoSelecionado.metadata.cod_glosa || 'N/A'}</span></div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
                  <FileText className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-sm text-gray-500">Selecione um recurso</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          // ====== ABA CONCILIAÇÃO DE GUIAS ======
          <div>
            {/* Stats Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3 mb-6">
              <StatCard label="Total Guias" value={statsGuias.total} icon={Layers} color="blue" />
              <StatCard label="Com Glosa" value={statsGuias.comGlosa} icon={AlertCircle} color="red" subtitle="Não pagas" />
              <StatCard label="Em Recurso" value={statsGuias.emRecurso} icon={Scale} color="purple" subtitle={`${statsGuias.totalRecursos} protocolos`} />
              <StatCard label="Conciliadas" value={statsGuias.conciliadas} icon={CheckCircle} color="green" />
              <StatCard label="Pagas" value={statsGuias.pagas} icon={DollarSign} color="emerald" />
              <StatCard label="Pendentes" value={statsGuias.pendentes} icon={Clock} color="yellow" />
              <StatCard label="Protocolos" value={statsGuias.totalRecursos} icon={FileCheck} color="orange" />
              <StatCard label="Com Protocolo" value={statsGuias.comProtocolo} icon={FileCheck} color="indigo" />
            </div>

            {/* Resumo Financeiro */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 mb-6 grid grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wider">Total Informado</p>
                <p className="text-2xl font-bold text-blue-600">R$ {totalInformado.toLocaleString('pt-BR')}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wider">Total Conciliado</p>
                <p className="text-2xl font-bold text-green-600">R$ {totalPago.toLocaleString('pt-BR')}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wider">Total Glosa</p>
                <p className="text-2xl font-bold text-red-600">R$ {totalGlosa.toLocaleString('pt-BR')}</p>
              </div>
            </div>

            {/* Ações Rápidas */}
            <div className="flex flex-wrap gap-2 mb-6">
              <ActionButton
                onClick={() => { setConfirmAction('todas'); setModalConfirmOpen(true) }}
                icon={CheckCircle}
                variant="success"
              >
                Conciliar Todas
              </ActionButton>
              <ActionButton
                onClick={() => { setConfirmAction('sem_glosa'); setModalConfirmOpen(true) }}
                icon={CheckSquare}
                variant="primary"
              >
                Conciliar sem Glosa
              </ActionButton>
              {selectedGuias.size > 0 && (
                <ActionButton
                  onClick={() => { setConfirmAction('selecionadas'); setModalConfirmOpen(true) }}
                  icon={CheckSquare}
                  variant="warning"
                >
                  Conciliar Selecionadas ({selectedGuias.size})
                </ActionButton>
              )}
            </div>

            {/* Filtros */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 mb-6">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[250px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Buscar por guia, senha, carteira, beneficiário ou protocolo..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm bg-white"
                >
                  <option value="todas">Todas</option>
                  <option value="pendente">Pendentes</option>
                  <option value="com_glosa">Com Glosa</option>
                  <option value="em_recurso">Em Recurso</option>
                  <option value="conciliada">Conciliadas</option>
                  <option value="paga">Pagas</option>
                  <option value="com_protocolo">Com Protocolo</option>
                  <option value="sem_protocolo">Sem Protocolo</option>
                </select>
                <button onClick={carregarDados} className="p-2.5 border border-gray-300 rounded-lg hover:bg-gray-50 transition">
                  <RefreshCw className="w-4 h-4 text-gray-500" />
                </button>
                <button onClick={handleExportGuias} className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm flex items-center gap-1.5 transition">
                  <Download className="w-4 h-4" /> Exportar
                </button>
              </div>
            </div>

            {/* Tabela de Guias */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="w-10 py-3 px-4 text-center">
                        <button onClick={handleSelectAll} className="p-1">
                          {selectedGuias.size === filteredGuias.length && filteredGuias.length > 0 ? (
                            <CheckSquare className="w-4 h-4 text-blue-600" />
                          ) : (
                            <Square className="w-4 h-4 text-gray-400" />
                          )}
                        </button>
                      </th>
                      <th className="text-left py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider">Guia Prestador</th>
                      <th className="text-left py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider">Guia Operadora</th>
                      <th className="text-left py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider">Beneficiário</th>
                      <th className="text-left py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider">Senha</th>
                      <th className="text-left py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider">Carteira</th>
                      <th className="text-left py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider">Data Início</th>
                      <th className="text-right py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider">Informado</th>
                      <th className="text-right py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider">Conciliado</th>
                      <th className="text-right py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider">Glosa</th>
                      <th className="text-center py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider">Protocolo</th>
                      <th className="text-center py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                      <th className="text-center py-3 px-4 text-xs font-medium text-gray-500 uppercase tracking-wider">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredGuias.length === 0 ? (
                      <tr>
                        <td colSpan={13} className="text-center py-12 text-gray-500">
                          <Search className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                          Nenhuma guia encontrada
                        </td>
                      </tr>
                    ) : (
                      filteredGuias.map((guia) => {
                        const isConciliada = guia.status_conciliacao === 'conciliada' || guia.valor_pago_guia > 0
                        const possuiRecurso = !!recursosInfo[guia.id]
                        const quantidadeRecursos = recursosInfo[guia.id]?.quantidade_recursos || 0
                        const temProtocolo = guia.protocolo_recebimento && guia.protocolo_recebimento.length > 0
                        const recurso = possuiRecurso && recursosInfo[guia.id]?.recursos?.[0]

                        return (
                          <tr key={guia.id} className="hover:bg-gray-50 transition">
                            <td className="py-3 px-4 text-center">
                              {!isConciliada && !possuiRecurso ? (
                                <button onClick={() => handleSelectGuia(guia.id)} className="p-1">
                                  {selectedGuias.has(guia.id) ? (
                                    <CheckSquare className="w-4 h-4 text-blue-600" />
                                  ) : (
                                    <Square className="w-4 h-4 text-gray-400" />
                                  )}
                                </button>
                              ) : (
                                <div className="w-4" />
                              )}
                            </td>
                            <td className="py-3 px-4 text-sm font-mono">{guia.numero_guia_prestador || '-'}</td>
                            <td className="py-3 px-4 text-sm">{guia.numero_guia_operadora || '-'}</td>
                            <td className="py-3 px-4 text-sm">{guia.nome_beneficiario || '-'}</td>
                            <td className="py-3 px-4 text-sm">{guia.senha || '-'}</td>
                            <td className="py-3 px-4 text-sm">{guia.numero_carteira || '-'}</td>
                            <td className="py-3 px-4 text-sm">
                              {guia.data_inicio_fat ? new Date(guia.data_inicio_fat).toLocaleDateString('pt-BR') : '-'}
                            </td>
                            <td className="py-3 px-4 text-sm text-right font-medium">
                              R$ {(guia.valor_informado_guia || 0).toLocaleString('pt-BR')}
                            </td>
                            <td className="py-3 px-4 text-sm text-right">
                              <span className={guia.valor_pago_guia > 0 ? 'text-green-600 font-semibold' : ''}>
                                R$ {(guia.valor_pago_guia || 0).toLocaleString('pt-BR')}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-sm text-right">
                              <span className={guia.valor_glosa_guia > 0 ? 'text-red-600 font-semibold' : ''}>
                                R$ {(guia.valor_glosa_guia || 0).toLocaleString('pt-BR')}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-center">
                              {temProtocolo ? (
                                <div className="flex items-center justify-center gap-1">
                                  <FileCheck className="w-3 h-3 text-green-600" />
                                  <span className="text-xs font-mono text-gray-600 truncate max-w-[80px]" title={guia.protocolo_recebimento}>
                                    {guia.protocolo_recebimento}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-xs text-gray-400">-</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-center">
                              {possuiRecurso && quantidadeRecursos > 1 ? (
                                <Tooltip content={`${quantidadeRecursos} recursos | ${recursosInfo[guia.id]?.recursos?.map(r => r.justificativa || 'Sem justificativa').join(' | ')}`}>
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-700 border border-purple-200 cursor-help">
                                    <Scale className="w-3 h-3" />
                                    {quantidadeRecursos}x
                                  </span>
                                </Tooltip>
                              ) : possuiRecurso && quantidadeRecursos === 1 && recurso ? (
                                <Tooltip content={`Justificativa: ${recurso.justificativa || 'Não informada'}`}>
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-700 border border-blue-200 cursor-help">
                                    <Scale className="w-3 h-3" />
                                    Recurso
                                  </span>
                                </Tooltip>
                              ) : (
                                <StatusBadge
                                  status={guia.status_conciliacao}
                                  valorGlosa={guia.valor_glosa_guia}
                                  valorPago={guia.valor_pago_guia}
                                  possuiRecurso={possuiRecurso}
                                  quantidadeRecursos={quantidadeRecursos}
                                  protocolo={guia.protocolo_recebimento}
                                />
                              )}
                            </td>
                            <td className="py-3 px-4 text-center">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  onClick={() => handleVisualizarGuia(guia)}
                                  className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition"
                                  title="Ver detalhes da guia"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                                {!isConciliada && (
                                  <button
                                    onClick={() => {
                                      setGuiaSelecionada(guia)
                                      setModalPagamentoOpen(true)
                                    }}
                                    className="p-1.5 text-green-600 hover:bg-green-50 rounded-lg transition"
                                    title={guia.valor_pago_guia > 0 ? "Editar conciliação" : "Registrar pagamento"}
                                  >
                                    {guia.valor_pago_guia > 0 ? <Edit3 className="w-4 h-4" /> : <DollarSign className="w-4 h-4" />}
                                  </button>
                                )}
                                {temProtocolo && (
                                  <button
                                    onClick={() => {
                                      navigator.clipboard.writeText(guia.protocolo_recebimento)
                                      notify.success('Protocolo copiado!')
                                    }}
                                    className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition"
                                    title="Copiar protocolo"
                                  >
                                    <Clipboard className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                  {filteredGuias.length > 0 && (
                    <tfoot className="bg-gray-50 border-t">
                      <tr>
                        <td colSpan={7} className="py-3 px-4 text-right text-sm font-medium">Totais:</td>
                        <td className="py-3 px-4 text-right text-sm font-bold text-blue-600">
                          R$ {totalInformado.toLocaleString('pt-BR')}
                        </td>
                        <td className="py-3 px-4 text-right text-sm font-bold text-green-600">
                          R$ {totalPago.toLocaleString('pt-BR')}
                        </td>
                        <td className="py-3 px-4 text-right text-sm font-bold text-red-600">
                          R$ {totalGlosa.toLocaleString('pt-BR')}
                        </td>
                        <td colSpan={3}></td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modais */}
      <ModalConfirmacao
        isOpen={modalConfirmOpen}
        onClose={() => setModalConfirmOpen(false)}
        onConfirm={() => handleConciliarMultiplas(confirmAction)}
        title="Confirmar Conciliação"
        message={
          confirmAction === 'todas' ? 'Conciliar todas as guias da lista?' :
          confirmAction === 'sem_glosa' ? 'Conciliar todas as guias sem glosa?' :
          `Conciliar ${selectedGuias.size} guia(s) selecionada(s)?`
        }
        loading={processingAll}
      />

      <ModalPagamento
        isOpen={modalPagamentoOpen}
        onClose={() => {
          setModalPagamentoOpen(false)
          setGuiaSelecionada(null)
        }}
        onConfirm={handleConciliarGuia}
        guia={guiaSelecionada}
        loading={processingAll}
      />

      <ModalVisualizacaoGuia
        isOpen={modalVisualizacaoOpen}
        onClose={() => setModalVisualizacaoOpen(false)}
        guia={guiaSelecionada}
      />
    </div>
  )
}
