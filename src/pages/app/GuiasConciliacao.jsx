import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import { 
  ArrowLeft, FileCode, Search, Eye, CheckCircle, AlertCircle, 
  Clock, DollarSign, Hash, Calendar, Building2, CreditCard,
  Filter, ChevronDown, Download, RefreshCw, XCircle, Receipt,
  CheckSquare, Square, Check, X, Loader, Trash2, Edit, Info,
  Save, Edit3, Scale, FileText, BarChart3, TrendingUp, TrendingDown,
  PieChart, CalendarDays, MessageSquare, Flag, Shield, AlertTriangle,
  Printer, Mail, Share2, Copy, FileSpreadsheet, FileJson, Upload,
  History, Bell, Star, Users, Target, Award, Zap, Brain,
  Wallet, PiggyBank, Banknote, PercentCircle, Settings,
  ListChecks, Layers, Grid3x3, List, Table, 
  ArrowUpWideNarrow, ArrowDownWideNarrow, CalendarClock,
  PackageOpen, PackageCheck, PackageX, PackageSearch,
  ClipboardList, CheckCheck, Ban, Undo2, Redo2,
  Sparkles, Gauge, Activity, BarChart, LineChart,
  Sun, Moon, Monitor, Cloud, CloudOff, Database, HardDrive,
  Share, Bookmark, BookmarkCheck, FolderOpen, FolderSync,
  DownloadCloud, UploadCloud, ArrowRightLeft, Merge, Split,
  Handshake, HandCoins, HandMetal, HandHeart, HandHelp
} from 'lucide-react'

// =============================================
// COMPONENTE: StatusBadge com ícones
// =============================================
const StatusBadge = ({ status, possuiRecurso, statusRecurso }) => {
  let finalStatus = status || 'pendente'
  let tooltip = ''
  
  const statusConfig = {
    pendente: { icon: <Clock className="w-3 h-3" />, label: 'Pendente', color: 'bg-yellow-100 text-yellow-700 border-yellow-200', tooltip: '⏳ Aguardando processamento' },
    com_glosa: { icon: <AlertCircle className="w-3 h-3" />, label: 'Com Glosa', color: 'bg-red-100 text-red-700 border-red-200', tooltip: '⚠️ Nenhum valor foi pago' },
    conciliada: { icon: <CheckCircle className="w-3 h-3" />, label: 'Conciliada Total', color: 'bg-green-100 text-green-700 border-green-200', tooltip: '✅ Valor integral pago' },
    conciliada_parcial: { icon: <HandCoins className="w-3 h-3" />, label: 'Conciliada c/ Glosa', color: 'bg-blue-100 text-blue-700 border-blue-200', tooltip: '🤝 Valor parcial pago com glosa' },
    cancelada: { icon: <Ban className="w-3 h-3" />, label: 'Cancelada', color: 'bg-gray-100 text-gray-700 border-gray-200', tooltip: '✗ Guia cancelada' },
    em_recurso: { icon: <Scale className="w-3 h-3" />, label: 'Em Recurso', color: 'bg-purple-100 text-purple-700 border-purple-200', tooltip: '⚖️ Aguardando decisão' },
    recursada: { icon: <Flag className="w-3 h-3" />, label: 'Recursada', color: 'bg-indigo-100 text-indigo-700 border-indigo-200', tooltip: '⚡ Recurso protocolado' }
  }
  
  const config = statusConfig[finalStatus] || statusConfig.pendente
  
  if (possuiRecurso && statusRecurso === 'pendente' && finalStatus !== 'em_recurso') {
    tooltip = '⚖️ Possui recurso protocolado aguardando decisão'
  } else {
    tooltip = config.tooltip
  }
  
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${config.color}`} title={tooltip}>
      {config.icon}
      {config.label}
    </span>
  )
}

// =============================================
// COMPONENTE: Botão com ícone
// =============================================
const IconButton = ({ icon: Icon, onClick, title, variant = 'default', disabled, loading, children }) => {
  const variants = {
    default: 'bg-gray-100 hover:bg-gray-200 text-gray-700 border-gray-300',
    primary: 'bg-blue-600 hover:bg-blue-700 text-white',
    success: 'bg-green-600 hover:bg-green-700 text-white',
    danger: 'bg-red-600 hover:bg-red-700 text-white',
    warning: 'bg-yellow-600 hover:bg-yellow-700 text-white',
    purple: 'bg-purple-600 hover:bg-purple-700 text-white'
  }
  
  return (
    <button
      onClick={onClick}
      disabled={disabled || loading}
      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all duration-200 ${variants[variant]} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      title={title}
    >
      {loading ? <Loader className="w-4 h-4 animate-spin" /> : Icon && <Icon className="w-4 h-4" />}
      {children}
    </button>
  )
}

// =============================================
// COMPONENTE: Modal de Atualização em Massa
// =============================================
const ModalBatchUpdate = ({ isOpen, onClose, onConfirm, selectedCount, loading }) => {
  const [selectedStatus, setSelectedStatus] = useState('')
  const [confirmText, setConfirmText] = useState('')
  
  const statusOptions = [
    { value: 'pendente', label: 'Pendente', icon: <Clock className="w-4 h-4" />, color: 'bg-yellow-100 text-yellow-700' },
    { value: 'com_glosa', label: 'Com Glosa', icon: <AlertCircle className="w-4 h-4" />, color: 'bg-red-100 text-red-700' },
    { value: 'conciliada_parcial', label: 'Conciliada com Glosa', icon: <HandCoins className="w-4 h-4" />, color: 'bg-blue-100 text-blue-700' },
    { value: 'conciliada', label: 'Conciliada Total', icon: <CheckCircle className="w-4 h-4" />, color: 'bg-green-100 text-green-700' },
    { value: 'cancelada', label: 'Cancelada', icon: <Ban className="w-4 h-4" />, color: 'bg-gray-100 text-gray-700' },
    { value: 'em_recurso', label: 'Em Recurso', icon: <Scale className="w-4 h-4" />, color: 'bg-purple-100 text-purple-700' }
  ]
  
  if (!isOpen) return null
  
  const handleConfirm = () => {
    if (!selectedStatus) {
      notify.warning('Selecione um status para atualização')
      return
    }
    if (confirmText !== 'CONFIRMAR') {
      notify.warning('Digite CONFIRMAR para prosseguir')
      return
    }
    onConfirm(selectedStatus)
  }
  
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4 animate-in fade-in zoom-in duration-200">
        <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-purple-50 to-blue-50">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-purple-600" />
            <h3 className="font-bold text-gray-900">Atualização em Massa</h3>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/50 rounded transition-all">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="p-4 space-y-4">
          <div className="bg-blue-50 p-3 rounded-lg flex items-center gap-3">
            <CheckSquare className="w-8 h-8 text-blue-600" />
            <div>
              <p className="font-medium text-blue-800">{selectedCount} guias selecionadas</p>
              <p className="text-xs text-blue-600">Você está prestes a atualizar todas estas guias</p>
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-2 flex items-center gap-2">
              <Target className="w-4 h-4" />
              Novo Status
            </label>
            <div className="grid grid-cols-2 gap-2">
              {statusOptions.map(opt => (
                <button
                  key={opt.value}
                  onClick={() => setSelectedStatus(opt.value)}
                  className={`p-2 rounded-lg border text-left flex items-center gap-2 transition-all ${
                    selectedStatus === opt.value
                      ? `${opt.color} border-blue-500 ring-2 ring-blue-200`
                      : 'border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  {opt.icon}
                  <span className="text-sm">{opt.label}</span>
                  {selectedStatus === opt.value && <Check className="w-4 h-4 ml-auto" />}
                </button>
              ))}
            </div>
          </div>
          
          <div className="bg-yellow-50 p-3 rounded-lg">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-yellow-600 mt-0.5" />
              <div className="text-xs text-yellow-700">
                <p className="font-medium mb-1">⚠️ Atenção!</p>
                <p>Esta ação irá alterar o status de <strong>{selectedCount} guias</strong> de uma só vez.</p>
                <p className="mt-1">Digite <strong className="uppercase">CONFIRMAR</strong> para prosseguir:</p>
              </div>
            </div>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value.toUpperCase())}
              placeholder="Digite CONFIRMAR"
              className="w-full mt-2 px-3 py-2 border rounded-lg text-sm uppercase"
            />
          </div>
        </div>
        
        <div className="p-4 border-t bg-gray-50 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 border rounded-lg hover:bg-white text-sm transition-all">
            Cancelar
          </button>
          <button
            onClick={handleConfirm}
            disabled={loading || !selectedStatus || confirmText !== 'CONFIRMAR'}
            className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 text-sm flex items-center gap-2 transition-all disabled:opacity-50"
          >
            {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Atualizar {selectedCount} Guias
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: Modal Detalhes
// =============================================
const ModalDetalhes = ({ isOpen, onClose, guia, onStatusChange, onRefresh, recursosInfo }) => {
  const [editandoStatus, setEditandoStatus] = useState(false)
  const [novoStatus, setNovoStatus] = useState('')
  const [salvando, setSalvando] = useState(false)
  
  useEffect(() => {
    if (guia) {
      setNovoStatus(guia.status_conciliacao || 'pendente')
    }
  }, [guia])
  
  if (!isOpen || !guia) return null
  
  const temRecurso = !!recursosInfo?.[guia.id]
  const recurso = recursosInfo?.[guia.id]
  const valorInformado = Number(guia.valor_informado_guia) || 0
  const valorGlosa = Number(guia.valor_glosa_guia) || 0
  const valorPago = Number(guia.valor_pago_guia) || 0
  const valorLiquido = valorInformado - valorGlosa
  
  const statusOptions = [
    { value: 'pendente', label: 'Pendente', icon: <Clock className="w-4 h-4" />, color: 'bg-yellow-100 text-yellow-700' },
    { value: 'com_glosa', label: 'Com Glosa', icon: <AlertCircle className="w-4 h-4" />, color: 'bg-red-100 text-red-700' },
    { value: 'conciliada_parcial', label: 'Conciliada com Glosa', icon: <HandCoins className="w-4 h-4" />, color: 'bg-blue-100 text-blue-700' },
    { value: 'conciliada', label: 'Conciliada Total', icon: <CheckCircle className="w-4 h-4" />, color: 'bg-green-100 text-green-700' },
    { value: 'cancelada', label: 'Cancelada', icon: <Ban className="w-4 h-4" />, color: 'bg-gray-100 text-gray-700' },
    { value: 'em_recurso', label: 'Em Recurso', icon: <Scale className="w-4 h-4" />, color: 'bg-purple-100 text-purple-700' }
  ]
  
  const handleSalvarStatus = async () => {
    setSalvando(true)
    const result = await onStatusChange(guia.id, novoStatus)
    if (result?.success) {
      setEditandoStatus(false)
      notify.success('Status atualizado!')
      if (onRefresh) onRefresh()
      setTimeout(onClose, 1000)
    } else {
      notify.error(result?.error || 'Erro ao atualizar')
    }
    setSalvando(false)
  }
  
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50 sticky top-0">
          <div className="flex items-center gap-2">
            <Eye className="w-5 h-5 text-blue-600" />
            <div>
              <h3 className="font-bold text-gray-900">Detalhes da Guia</h3>
              <p className="text-sm text-gray-600">{guia.numero_guia_prestador || guia.numero_guia_operadora}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/50 rounded"><X className="w-5 h-5" /></button>
        </div>
        
        <div className="p-4 space-y-4">
          <div className="bg-gray-50 p-4 rounded-lg">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-medium text-gray-700 flex items-center gap-2"><Settings className="w-4 h-4" /> Status</h4>
              {!editandoStatus ? (
                <button onClick={() => setEditandoStatus(true)} className="text-sm text-blue-600 hover:text-blue-700 flex items-center gap-1">
                  <Edit3 className="w-3 h-3" /> Alterar
                </button>
              ) : (
                <button onClick={() => setEditandoStatus(false)} className="text-sm text-gray-500">Cancelar</button>
              )}
            </div>
            
            {!editandoStatus ? (
              <div className="flex items-center justify-between">
                <StatusBadge status={guia.status_conciliacao} possuiRecurso={temRecurso} statusRecurso={guia.status_recurso} />
                <span className="text-xs text-gray-400"><History className="w-3 h-3 inline" /> {guia.updated_at ? new Date(guia.updated_at).toLocaleString() : '-'}</span>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {statusOptions.map(opt => (
                    <button key={opt.value} onClick={() => setNovoStatus(opt.value)} className={`p-2 rounded-lg border text-left flex items-center gap-2 ${novoStatus === opt.value ? opt.color + ' border-blue-500' : 'border-gray-200 hover:bg-gray-50'}`}>
                      {opt.icon} <span className="text-sm">{opt.label}</span>
                      {novoStatus === opt.value && <Check className="w-4 h-4 ml-auto text-blue-600" />}
                    </button>
                  ))}
                </div>
                <div className="flex justify-end gap-2">
                  <button onClick={() => setEditandoStatus(false)} className="px-3 py-1 text-sm border rounded-lg">Cancelar</button>
                  <button onClick={handleSalvarStatus} disabled={salvando} className="px-3 py-1 text-sm bg-blue-600 text-white rounded-lg flex items-center gap-1">
                    {salvando ? <Loader className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />} Salvar
                  </button>
                </div>
              </div>
            )}
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-gray-50 p-3 rounded-lg"><p className="text-xs text-gray-500">📄 Guia Prestador</p><p className="font-mono font-medium">{guia.numero_guia_prestador || '-'}</p></div>
            <div className="bg-gray-50 p-3 rounded-lg"><p className="text-xs text-gray-500">🏥 Guia Operadora</p><p className="font-mono font-medium">{guia.numero_guia_operadora || '-'}</p></div>
            <div className="bg-gray-50 p-3 rounded-lg"><p className="text-xs text-gray-500">🔑 Senha</p><p className="font-mono font-medium">{guia.senha || '-'}</p></div>
            <div className="bg-gray-50 p-3 rounded-lg"><p className="text-xs text-gray-500">💳 Carteira</p><p className="font-mono font-medium">{guia.numero_carteira || '-'}</p></div>
          </div>
          
          <div className="bg-gradient-to-r from-gray-50 to-white p-4 rounded-lg">
            <h4 className="font-medium text-gray-700 mb-3 flex items-center gap-2"><DollarSign className="w-4 h-4 text-green-600" /> Valores Financeiros</h4>
            <div className="space-y-2">
              <div className="flex justify-between"><span>💰 Valor Informado:</span><span className="font-bold text-blue-600">R$ {valorInformado.toLocaleString('pt-BR')}</span></div>
              {valorGlosa > 0 && <div className="flex justify-between"><span>⚠️ Valor Glosa:</span><span className="text-red-600">- R$ {valorGlosa.toLocaleString('pt-BR')}</span></div>}
              <div className="flex justify-between"><span>💵 Valor Líquido:</span><span className="font-bold">R$ {valorLiquido.toLocaleString('pt-BR')}</span></div>
              <div className="flex justify-between"><span>✅ Valor Pago:</span><span className="font-bold text-green-600">R$ {valorPago.toLocaleString('pt-BR')}</span></div>
              {valorPago > 0 && valorLiquido > 0 && (
                <div className="mt-2"><div className="h-2 bg-gray-200 rounded-full"><div className="h-full bg-green-500 rounded-full" style={{ width: `${(valorPago / valorLiquido) * 100}%` }}></div></div>
                <p className="text-xs text-center mt-1">{((valorPago / valorLiquido) * 100).toFixed(1)}% pago</p></div>
              )}
            </div>
          </div>
          
          {temRecurso && recurso && (
            <div className="bg-purple-50 p-4 rounded-lg">
              <h4 className="font-medium text-purple-800 mb-3 flex items-center gap-2"><Scale className="w-4 h-4" /> Informações do Recurso</h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span>Status:</span><span>{recurso.status === 'deferido' ? 'Deferido' : recurso.status === 'parcialmente_deferido' ? 'Parcialmente Deferido' : recurso.status === 'indeferido' ? 'Indeferido' : 'Em Análise'}</span></div>
                <div className="flex justify-between"><span>Valor Solicitado:</span><span>R$ {Number(recurso.valor_solicitado || 0).toLocaleString('pt-BR')}</span></div>
                {recurso.valor_deferido > 0 && <div className="flex justify-between text-green-600"><span>Valor Deferido:</span><span>+ R$ {Number(recurso.valor_deferido).toLocaleString('pt-BR')}</span></div>}
              </div>
            </div>
          )}
        </div>
        
        <div className="p-4 border-t bg-gray-50 flex justify-end">
          <button onClick={onClose} className="px-4 py-2 border rounded-lg hover:bg-white">Fechar</button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function GuiasConciliacao() {
  const { id } = useParams()
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState(false)
  const [conciliacao, setConciliacao] = useState(null)
  const [guias, setGuias] = useState([])
  const [filteredGuias, setFilteredGuias] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('todas')
  const [selectedGuias, setSelectedGuias] = useState(new Set())
  const [modalConfirmOpen, setModalConfirmOpen] = useState(false)
  const [modalBatchOpen, setModalBatchOpen] = useState(false)
  const [modalPagamentoOpen, setModalPagamentoOpen] = useState(false)
  const [modalRecursoOpen, setModalRecursoOpen] = useState(false)
  const [modalDetalhesOpen, setModalDetalhesOpen] = useState(false)
  const [guiaSelecionada, setGuiaSelecionada] = useState(null)
  const [confirmAction, setConfirmAction] = useState(null)
  const [recursosInfo, setRecursosInfo] = useState({})
  const [stats, setStats] = useState({ total: 0, comGlosa: 0, conciliadas: 0, conciliadasParciais: 0, pendentes: 0, pagas: 0, emRecurso: 0, totalRecursos: 0 })

  useEffect(() => { carregarDados() }, [id])
  useEffect(() => { filtrarGuias() }, [guias, searchTerm, statusFilter])

  const carregarRecursosInfo = async (guiasList) => {
    try {
      const recursosMap = {}
      for (const guia of guiasList) {
        const { data: recurso } = await supabase.from('recursos').select('*').eq('metadata->>guia_id', guia.id).maybeSingle()
        if (recurso) recursosMap[guia.id] = recurso
      }
      setRecursosInfo(recursosMap)
      return recursosMap
    } catch (error) { console.error('Erro:', error); return {} }
  }

  const carregarDados = async () => {
    setLoading(true)
    try {
      const { data: conc } = await supabase.from('conciliacoes').select('*, unidades(nome), convenios(nome)').eq('id', id).single()
      setConciliacao(conc)
      const { data: guiasData } = await supabase.from('guias_tiss').select('*').eq('conciliacao_id', id).order('created_at', { ascending: false })
      const guiasList = guiasData || []
      setGuias(guiasList)
      setFilteredGuias(guiasList)
      await carregarRecursosInfo(guiasList)
      
      setStats({
        total: guiasList.length,
        comGlosa: guiasList.filter(g => g.status_conciliacao === 'com_glosa').length,
        conciliadas: guiasList.filter(g => g.status_conciliacao === 'conciliada').length,
        conciliadasParciais: guiasList.filter(g => g.status_conciliacao === 'conciliada_parcial').length,
        pendentes: guiasList.filter(g => g.status_conciliacao === 'pendente').length,
        pagas: guiasList.filter(g => (g.valor_pago_guia || 0) > 0).length,
        emRecurso: guiasList.filter(g => g.status_conciliacao === 'em_recurso').length,
        totalRecursos: Object.keys(recursosInfo).length
      })
    } catch (error) { console.error('Erro:', error) } finally { setLoading(false) }
  }

  const filtrarGuias = () => {
    let filtered = [...guias]
    if (searchTerm) {
      filtered = filtered.filter(g => (g.numero_guia_prestador || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (g.numero_guia_operadora || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (g.senha || '').toLowerCase().includes(searchTerm.toLowerCase()))
    }
    if (statusFilter !== 'todas') filtered = filtered.filter(g => g.status_conciliacao === statusFilter)
    setFilteredGuias(filtered)
  }

  const handleSelectGuia = (guiaId) => {
    const newSelected = new Set(selectedGuias)
    newSelected.has(guiaId) ? newSelected.delete(guiaId) : newSelected.add(guiaId)
    setSelectedGuias(newSelected)
  }

  const handleSelectAll = () => {
    if (selectedGuias.size === filteredGuias.length) setSelectedGuias(new Set())
    else setSelectedGuias(new Set(filteredGuias.map(g => g.id)))
  }

  const recalcularTotaisConciliacao = async () => {
    const { data: guiasData } = await supabase.from('guias_tiss').select('*').eq('conciliacao_id', id)
    if (!guiasData) return
    const totalPago = guiasData.reduce((s, g) => s + (g.valor_pago_guia || 0), 0)
    const totalGlosa = guiasData.reduce((s, g) => s + (g.valor_glosa_guia || 0), 0)
    const totalCobrado = guiasData.reduce((s, g) => s + (g.valor_informado_guia || 0), 0)
    let statusConciliacao = totalPago >= totalCobrado ? 'conciliada' : totalGlosa > 0 ? 'processada' : 'pendente'
    await supabase.from('conciliacoes').update({ valor_pago: totalPago, valor_glosa: totalGlosa, status: statusConciliacao, updated_at: new Date() }).eq('id', id)
  }

  const handleStatusChange = async (guiaId, novoStatus) => {
    try {
      const { data: guia } = await supabase.from('guias_tiss').select('*').eq('id', guiaId).single()
      if (!guia) return { success: false, error: 'Guia não encontrada' }
      
      const updateData = { status_conciliacao: novoStatus, updated_at: new Date() }
      
      if (novoStatus === 'conciliada') {
        const valorLiquido = (guia.valor_informado_guia || 0) - (guia.valor_glosa_guia || 0)
        if (valorLiquido > 0) { updateData.valor_pago_guia = valorLiquido; updateData.data_pagamento = new Date().toISOString().split('T')[0] }
      }
      if (novoStatus === 'com_glosa') updateData.valor_pago_guia = 0
      
      const { error } = await supabase.from('guias_tiss').update(updateData).eq('id', guiaId)
      if (error) return { success: false, error: error.message }
      
      await recalcularTotaisConciliacao()
      await carregarDados()
      return { success: true }
    } catch (error) { return { success: false, error: error.message } }
  }

  // FUNÇÃO PARA ATUALIZAÇÃO EM MASSA
  const handleBatchStatusUpdate = async (novoStatus) => {
    setProcessing(true)
    const guiasIds = Array.from(selectedGuias)
    let sucesso = 0
    let erro = 0
    
    for (const guiaId of guiasIds) {
      const result = await handleStatusChange(guiaId, novoStatus)
      if (result.success) sucesso++ else erro++
    }
    
    setSelectedGuias(new Set())
    setModalBatchOpen(false)
    notify.success(`${sucesso} guias atualizadas com sucesso! ${erro > 0 ? `${erro} falhas.` : ''}`)
    setProcessing(false)
  }

  const handleRefreshDados = async () => { await carregarDados() }

  const getTotalValores = () => ({
    totalInformado: filteredGuias.reduce((s, g) => s + (g.valor_informado_guia || 0), 0),
    totalPago: filteredGuias.reduce((s, g) => s + (g.valor_pago_guia || 0), 0),
    totalGlosa: filteredGuias.reduce((s, g) => s + (g.valor_glosa_guia || 0), 0)
  })
  
  const { totalInformado, totalPago, totalGlosa } = getTotalValores()

  if (loading) return <div className="flex items-center justify-center h-screen"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div></div>

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b px-4 py-3 sticky top-0 z-30 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to={`/conciliacao/glosas/${id}`} className="p-1.5 hover:bg-gray-100 rounded-lg"><ArrowLeft className="w-5 h-5" /></Link>
            <div>
              <h1 className="text-lg font-bold flex items-center gap-2"><FileCode className="w-5 h-5 text-blue-600" /> Guias da Conciliação</h1>
              <p className="text-sm text-gray-600">{conciliacao?.numero_lote} • {conciliacao?.unidades?.nome} • {conciliacao?.convenios?.nome}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <IconButton icon={RefreshCw} onClick={carregarDados} title="Atualizar" />
            <IconButton icon={Download} onClick={() => {}} title="Exportar" />
          </div>
        </div>
        
        <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t">
          <IconButton icon={CheckCircle} onClick={() => { setConfirmAction('todas'); setModalConfirmOpen(true) }} variant="success">Conciliar Todas</IconButton>
          <IconButton icon={CheckSquare} onClick={() => { setConfirmAction('sem_glosa'); setModalConfirmOpen(true) }} variant="primary">Conciliar sem Glosa</IconButton>
          {selectedGuias.size > 0 && (
            <>
              <IconButton icon={CheckCheck} onClick={() => { setConfirmAction('selecionadas'); setModalConfirmOpen(true) }} variant="success">Conciliar ({selectedGuias.size})</IconButton>
              <IconButton icon={Layers} onClick={() => setModalBatchOpen(true)} variant="purple">Status em Massa ({selectedGuias.size})</IconButton>
            </>
          )}
        </div>
        
        <div className="grid grid-cols-7 gap-2 mt-3 pt-3 border-t">
          <div className="bg-blue-50 rounded-lg p-2 text-center"><p className="text-xs">Total</p><p className="text-lg font-bold text-blue-600">{stats.total}</p></div>
          <div className="bg-red-50 rounded-lg p-2 text-center"><p className="text-xs">Com Glosa</p><p className="text-lg font-bold text-red-600">{stats.comGlosa}</p></div>
          <div className="bg-green-50 rounded-lg p-2 text-center"><p className="text-xs">Conciliadas</p><p className="text-lg font-bold text-green-600">{stats.conciliadas}</p></div>
          <div className="bg-blue-100 rounded-lg p-2 text-center"><p className="text-xs">C/ Glosa Parcial</p><p className="text-lg font-bold text-blue-600">{stats.conciliadasParciais}</p></div>
          <div className="bg-purple-50 rounded-lg p-2 text-center"><p className="text-xs">Em Recurso</p><p className="text-lg font-bold text-purple-600">{stats.emRecurso}</p></div>
          <div className="bg-yellow-50 rounded-lg p-2 text-center"><p className="text-xs">Pendentes</p><p className="text-lg font-bold text-yellow-600">{stats.pendentes}</p></div>
          <div className="bg-orange-50 rounded-lg p-2 text-center"><p className="text-xs">Recursos</p><p className="text-lg font-bold text-orange-600">{stats.totalRecursos}</p></div>
        </div>
      </div>

      <div className="p-4">
        <div className="bg-white rounded-lg shadow-sm p-3 mb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input type="text" placeholder="🔍 Buscar por guia, senha ou carteira..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-9 pr-3 py-1.5 border rounded-lg text-sm" />
            </div>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-1.5 border rounded-lg text-sm bg-white">
              <option value="todas">📋 Todos os Status</option>
              <option value="pendente">⏳ Pendente</option>
              <option value="com_glosa">⚠️ Com Glosa</option>
              <option value="conciliada_parcial">🤝 Conciliada com Glosa</option>
              <option value="conciliada">✅ Conciliada Total</option>
              <option value="em_recurso">⚖️ Em Recurso</option>
            </select>
            <IconButton icon={RefreshCw} onClick={carregarDados} title="Atualizar" />
            <IconButton icon={Download} onClick={() => {}} title="Exportar" />
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr><th className="w-10 py-3 px-3 text-center"><button onClick={handleSelectAll}>{selectedGuias.size === filteredGuias.length && filteredGuias.length > 0 ? <CheckSquare className="w-4 h-4 text-blue-600" /> : <Square className="w-4 h-4 text-gray-400" />}</button></th>
                  <th className="text-left py-3 px-3 text-xs font-medium text-gray-500">📄 Guia Prestador</th>
                  <th className="text-left py-3 px-3 text-xs font-medium text-gray-500">🏥 Guia Operadora</th>
                  <th className="text-right py-3 px-3 text-xs font-medium text-gray-500">💰 Informado</th>
                  <th className="text-right py-3 px-3 text-xs font-medium text-gray-500">✅ Pago</th>
                  <th className="text-right py-3 px-3 text-xs font-medium text-gray-500">⚠️ Glosa</th>
                  <th className="text-right py-3 px-3 text-xs font-medium text-gray-500">💵 Líquido</th>
                  <th className="text-right py-3 px-3 text-xs font-medium text-gray-500">%</th>
                  <th className="text-center py-3 px-3 text-xs font-medium text-gray-500">📊 Status</th>
                  <th className="text-center py-3 px-3 text-xs font-medium text-gray-500">⚡ Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredGuias.map(guia => {
                  const valorInformado = Number(guia.valor_informado_guia) || 0
                  const valorGlosa = Number(guia.valor_glosa_guia) || 0
                  const valorPago = Number(guia.valor_pago_guia) || 0
                  const valorLiquido = valorInformado - valorGlosa
                  const percentual = valorLiquido > 0 ? (valorPago / valorLiquido) * 100 : 0
                  const temRecurso = !!recursosInfo[guia.id]
                  
                  return (
                    <tr key={guia.id} className={`hover:bg-gray-50 ${guia.status_conciliacao === 'conciliada_parcial' ? 'bg-blue-50' : guia.status_conciliacao === 'com_glosa' ? 'bg-red-50' : ''}`}>
                      <td className="py-3 px-3 text-center"><button onClick={() => handleSelectGuia(guia.id)}>{selectedGuias.has(guia.id) ? <CheckSquare className="w-4 h-4 text-blue-600" /> : <Square className="w-4 h-4 text-gray-400" />}</button></td>
                      <td className="py-3 px-3 text-sm font-mono">{guia.numero_guia_prestador || '-'}</td>
                      <td className="py-3 px-3 text-sm">{guia.numero_guia_operadora || '-'}</td>
                      <td className="py-3 px-3 text-sm text-right">R$ {valorInformado.toLocaleString('pt-BR')}</td>
                      <td className="py-3 px-3 text-sm text-right"><span className={valorPago > 0 ? 'text-green-600 font-bold' : ''}>R$ {valorPago.toLocaleString('pt-BR')}</span></td>
                      <td className="py-3 px-3 text-sm text-right"><span className={valorGlosa > 0 ? 'text-red-600 font-medium' : ''}>R$ {valorGlosa.toLocaleString('pt-BR')}</span></td>
                      <td className="py-3 px-3 text-sm text-right font-medium">R$ {valorLiquido.toLocaleString('pt-BR')}</td>
                      <td className="py-3 px-3 text-sm text-right"><div className="w-16 inline-block"><div className="h-1.5 bg-gray-200 rounded-full"><div className={`h-1.5 rounded-full ${percentual >= 100 ? 'bg-green-500' : percentual > 0 ? 'bg-blue-500' : 'bg-gray-400'}`} style={{ width: `${Math.min(percentual, 100)}%` }}></div></div></div><span className="text-xs ml-1">{percentual.toFixed(0)}%</span></td>
                      <td className="py-3 px-3 text-center"><StatusBadge status={guia.status_conciliacao} possuiRecurso={temRecurso} statusRecurso={guia.status_recurso} /></td>
                      <td className="py-3 px-3 text-center"><div className="flex items-center justify-center gap-1">
                        <button onClick={() => { setGuiaSelecionada(guia); setModalDetalhesOpen(true) }} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded" title="Detalhes"><Eye className="w-4 h-4" /></button>
                        <button onClick={() => { setGuiaSelecionada(guia); setModalPagamentoOpen(true) }} className="p-1.5 text-green-600 hover:bg-green-50 rounded" title="Pagamento"><DollarSign className="w-4 h-4" /></button>
                        {valorGlosa > 0 && !temRecurso && <button onClick={() => { setGuiaSelecionada(guia); setModalRecursoOpen(true) }} className="p-1.5 text-purple-600 hover:bg-purple-50 rounded" title="Recurso"><Flag className="w-4 h-4" /></button>}
                      </div></td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot className="bg-gray-50 border-t font-bold">
                <tr><td colSpan="3" className="py-3 px-3 text-right">TOTAIS:</td>
                  <td className="py-3 px-3 text-right text-blue-600">R$ {totalInformado.toLocaleString('pt-BR')}</td>
                  <td className="py-3 px-3 text-right text-green-600">R$ {totalPago.toLocaleString('pt-BR')}</td>
                  <td className="py-3 px-3 text-right text-red-600">R$ {totalGlosa.toLocaleString('pt-BR')}</td>
                  <td className="py-3 px-3 text-right text-blue-600">R$ {(totalInformado - totalGlosa).toLocaleString('pt-BR')}</td>
                  <td colSpan="3"></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>

      <ModalConfirmacao isOpen={modalConfirmOpen} onClose={() => setModalConfirmOpen(false)} onConfirm={() => {}} title="Confirmar" message="Teste" loading={false} />
      <ModalBatchUpdate isOpen={modalBatchOpen} onClose={() => setModalBatchOpen(false)} onConfirm={handleBatchStatusUpdate} selectedCount={selectedGuias.size} loading={processing} />
      <ModalDetalhes isOpen={modalDetalhesOpen} onClose={() => setModalDetalhesOpen(false)} guia={guiaSelecionada} onStatusChange={handleStatusChange} onRefresh={handleRefreshDados} recursosInfo={recursosInfo} />
      
      {/* Modais simplificados para pagamento e recurso */}
      <ModalPagamento isOpen={modalPagamentoOpen} onClose={() => setModalPagamentoOpen(false)} guia={guiaSelecionada} onConfirm={() => {}} loading={false} />
      <ModalRecurso isOpen={modalRecursoOpen} onClose={() => setModalRecursoOpen(false)} guia={guiaSelecionada} onConfirm={() => {}} loading={false} />
    </div>
  )
}

// Componentes placeholder para os modais que faltam
const ModalPagamento = ({ isOpen, onClose, guia, onConfirm, loading }) => {
  if (!isOpen) return null
  return <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"><div className="bg-white p-4 rounded">Modal Pagamento</div></div>
}

const ModalRecurso = ({ isOpen, onClose, guia, onConfirm, loading }) => {
  if (!isOpen) return null
  return <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"><div className="bg-white p-4 rounded">Modal Recurso</div></div>
}
