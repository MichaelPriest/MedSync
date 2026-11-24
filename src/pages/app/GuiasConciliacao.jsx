import { swalConfirmText, swalInfo } from '../../lib/swal'
import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { buscarTodasPaginas } from '../../lib/supabase/queryAllPages'
import DataTable from '../../components/ui/DataTable'
import { notify } from '../../lib/notify'
import { recalcularFinanceiroConciliacao, recalcularRecursosConciliacao } from '../../services/conciliacaoFinanceiroService'
import { ArrowLeft, Search, Eye, CheckCircle, AlertCircle, Clock, Hash, Filter, ChevronDown, Download, RefreshCw, XCircle, CheckSquare, Square, Check, X, Loader, Trash2, Edit, Info, Save, Edit3, Scale, TrendingUp, TrendingDown, PieChart, MessageSquare, Flag, Shield, AlertTriangle, Printer, Mail, Share2, Copy, FileSpreadsheet, FileJson, Star, Users, Target, Award, Zap, Brain, Wallet, PiggyBank, Banknote, PercentCircle, Settings, ListChecks, Layers, Grid3x3, List, Table, ArrowUpWideNarrow, ArrowDownWideNarrow, CalendarClock, PackageOpen, PackageCheck, PackageX, PackageSearch, ClipboardList, CheckCheck, Ban, Undo2, Redo2, Sparkles, Gauge, Activity, BarChart, LineChart, Sun, Moon, Monitor, Cloud, CloudOff, Database, HardDrive, Share, Bookmark, BookmarkCheck, FolderOpen, FolderSync, DownloadCloud, UploadCloud, ArrowRightLeft, Merge, Split, Hand } from 'lucide-react'
import { FinanceiroClinicoIcon as DollarSign, AgendaClinicaIcon as Calendar, UnidadeClinicaIcon as Building2, NotaFiscalIcon as Receipt, DocumentoClinicoIcon as FileText, RelatorioClinicoIcon as BarChart3, AgendaClinicaIcon as CalendarDays, ImportarDemonstrativoIcon as Upload, HistoricoGuiasIcon as History, NotificacaoIcon as Bell } from '../../components/layout/MedSyncCoreIcons'
import { GuiaFaturamentoIcon as FileCode, ConvenioCardIcon as CreditCard } from '../../components/layout/MedSyncTissIcons'

// =============================================
// COMPONENTE: StatusBadge - SEM ÍCONES PROBLEMÁTICOS
// =============================================
const StatusBadge = ({ status, possuiRecurso, statusRecurso }) => {
  let finalStatus = status || 'pendente'
  let tooltip = ''
  
  if (status === 'com_glosa') {
    tooltip = '⚠️ Status: Com Glosa - Nenhum valor foi pago'
  } else if (status === 'conciliada') {
    tooltip = '✅ Status: Conciliada Total - Valor integral pago'
  } else if (status === 'conciliada_parcial') {
    tooltip = '🤝 Status: Conciliada com Glosa - Valor parcial pago com glosa'
  } else if (status === 'pendente') {
    tooltip = '⏳ Status: Pendente - Aguardando processamento'
  } else if (status === 'cancelada') {
    tooltip = '✗ Status: Cancelada'
  } else if (status === 'em_recurso') {
    tooltip = '⚖️ Status: Em Recurso - Aguardando decisão'
  } else if (status === 'recursada') {
    tooltip = '⚡ Status: Recursada - Recurso protocolado'
  }
  
  if (possuiRecurso && statusRecurso === 'pendente' && status !== 'em_recurso') {
    tooltip = '⚖️ Possui recurso protocolado aguardando decisão'
  }
  
  const styles = {
    pendente: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    com_glosa: 'bg-red-100 text-red-700 border-red-200',
    conciliada: 'bg-green-100 text-green-700 border-green-200',
    conciliada_parcial: 'bg-blue-100 text-blue-700 border-blue-200',
    cancelada: 'bg-gray-100 text-gray-700 border-gray-200',
    em_recurso: 'bg-purple-100 text-purple-700 border-purple-200',
    recursada: 'bg-indigo-100 text-indigo-700 border-indigo-200'
  }
  
  const labels = {
    pendente: 'Pendente',
    com_glosa: 'Com Glosa',
    conciliada: 'Conciliada Total',
    conciliada_parcial: 'Conciliada c/ Glosa',
    cancelada: 'Cancelada',
    em_recurso: 'Em Recurso',
    recursada: 'Recursada'
  }
  
  const icons = {
    pendente: <Clock className="w-3 h-3" />,
    com_glosa: <AlertCircle className="w-3 h-3" />,
    conciliada: <CheckCircle className="w-3 h-3" />,
    conciliada_parcial: <Receipt className="w-3 h-3" />,
    cancelada: <Ban className="w-3 h-3" />,
    em_recurso: <Scale className="w-3 h-3" />,
    recursada: <Flag className="w-3 h-3" />
  }
  
  return (
    <span 
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${styles[finalStatus] || 'bg-gray-100 text-gray-700 border-gray-200'}`}
      title={tooltip}
    >
      {icons[finalStatus] || icons.pendente}
      {labels[finalStatus] || finalStatus}
    </span>
  )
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
// COMPONENTE: ModalConfirmacao
// =============================================
const ModalConfirmacao = ({ isOpen, onClose, onConfirm, title, message, loading, type = 'default' }) => {
  if (!isOpen) return null
  
  const colors = {
    default: 'bg-green-600 hover:bg-green-700',
    danger: 'bg-red-600 hover:bg-red-700',
    warning: 'bg-yellow-600 hover:bg-yellow-700',
    info: 'bg-blue-600 hover:bg-blue-700'
  }
  
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4">
      <div className="max-h-[calc(100dvh-1rem)] w-full overflow-y-auto rounded-xl bg-white shadow-2xl sm:max-h-[90vh] sm:max-w-md">
        <div className="p-4 border-b">
          <h3 className="font-bold text-lg">{title}</h3>
        </div>
        <div className="p-4">
          <p className="text-gray-600">{message}</p>
        </div>
        <div className="flex flex-col-reverse gap-2 border-t bg-gray-50 p-4 sm:flex-row sm:justify-end">
          <button onClick={onClose} className="w-full rounded-lg border px-4 py-2 text-sm hover:bg-white sm:w-auto">
            Cancelar
          </button>
          <button onClick={onConfirm} disabled={loading} className={`flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm text-white sm:w-auto ${colors[type]}`}>
            {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            Confirmar
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: ModalBatchUpdate (Status em Massa)
// =============================================
const ModalBatchUpdate = ({ isOpen, onClose, onConfirm, selectedCount, loading }) => {
  const [selectedStatus, setSelectedStatus] = useState('')
  const [confirmText, setConfirmText] = useState('')
  
  const statusOptions = [
    { value: 'pendente', label: 'Pendente', icon: <Clock className="w-4 h-4" />, color: 'bg-yellow-100 text-yellow-700' },
    { value: 'com_glosa', label: 'Com Glosa', icon: <AlertCircle className="w-4 h-4" />, color: 'bg-red-100 text-red-700' },
    { value: 'conciliada_parcial', label: 'Conciliada com Glosa', icon: <Receipt className="w-4 h-4" />, color: 'bg-blue-100 text-blue-700' },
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4">
      <div className="max-h-[calc(100dvh-1rem)] w-full overflow-y-auto rounded-xl bg-white shadow-2xl sm:max-h-[90vh] sm:max-w-md">
        <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-purple-50 to-blue-50">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-purple-600" />
            <h3 className="font-bold text-gray-900">Atualização em Massa</h3>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/50 rounded">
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
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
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
        
        <div className="flex flex-col-reverse gap-2 border-t bg-gray-50 p-4 sm:flex-row sm:justify-end">
          <button onClick={onClose} className="w-full rounded-lg border px-4 py-2 text-sm hover:bg-white sm:w-auto">
            Cancelar
          </button>
          <button
            onClick={handleConfirm}
            disabled={loading || !selectedStatus || confirmText !== 'CONFIRMAR'}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-sm text-white hover:bg-purple-700 disabled:opacity-50 sm:w-auto"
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
// COMPONENTE: ModalVisualizarDetalhes
// =============================================
const ModalVisualizarDetalhes = ({ isOpen, onClose, guia, recursosInfo, onStatusChange, onRefresh }) => {
  const [editandoStatus, setEditandoStatus] = useState(false)
  const [novoStatus, setNovoStatus] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [mensagemErro, setMensagemErro] = useState('')
  const [statusAtual, setStatusAtual] = useState('')
  
  useEffect(() => {
    if (guia) {
      setStatusAtual(guia.status_conciliacao || 'pendente')
      setNovoStatus(guia.status_conciliacao || 'pendente')
      setMensagemErro('')
    }
  }, [guia])
  
  if (!isOpen || !guia) return null
  
  const temRecurso = !!recursosInfo[guia.id]
  const recurso = recursosInfo[guia.id]
  
  const valorInformado = Number(guia.valor_informado_guia) || 0
  const valorGlosa = Number(guia.valor_glosa_guia) || 0
  const valorPago = Number(guia.valor_pago_guia) || 0
  const valorLiquido = valorInformado - valorGlosa
  const saldoPendente = valorLiquido - valorPago
  
  const statusOptions = [
    { value: 'pendente', label: 'Pendente', icon: <Clock className="w-4 h-4" />, color: 'text-yellow-600', bgColor: 'bg-yellow-50' },
    { value: 'com_glosa', label: 'Com Glosa (0% pago)', icon: <AlertCircle className="w-4 h-4" />, color: 'text-red-600', bgColor: 'bg-red-50' },
    { value: 'conciliada_parcial', label: 'Conciliada com Glosa (parcial)', icon: <Receipt className="w-4 h-4" />, color: 'text-blue-600', bgColor: 'bg-blue-50' },
    { value: 'conciliada', label: 'Conciliada Total (100% pago)', icon: <CheckCircle className="w-4 h-4" />, color: 'text-green-600', bgColor: 'bg-green-50' },
    { value: 'cancelada', label: 'Cancelada', icon: <Ban className="w-4 h-4" />, color: 'text-gray-600', bgColor: 'bg-gray-50' },
    { value: 'em_recurso', label: 'Em Recurso', icon: <Scale className="w-4 h-4" />, color: 'text-purple-600', bgColor: 'bg-purple-50' }
  ]
  
  const handleSalvarStatus = async () => {
    setSalvando(true)
    setMensagemErro('')
    
    try {
      const resultado = await onStatusChange(guia.id, novoStatus)
      
      if (resultado && resultado.success) {
        setEditandoStatus(false)
        setStatusAtual(novoStatus)
        const statusLabel = statusOptions.find(s => s.value === novoStatus)?.label
        notify.success(`Status alterado para ${statusLabel}`)
        
        if (onRefresh) {
          await onRefresh()
        }
        
        setTimeout(() => {
          onClose()
        }, 1000)
      } else {
        throw new Error(resultado?.error || 'Erro ao alterar status')
      }
    } catch (error) {
      console.error('Erro detalhado:', error)
      setMensagemErro(error.message || 'Erro ao alterar status. Tente novamente.')
      notify.error(error.message || 'Erro ao alterar status')
    } finally {
      setSalvando(false)
    }
  }
  
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4">
      <div className="max-h-[calc(100dvh-1rem)] w-full overflow-y-auto rounded-xl bg-white shadow-2xl sm:max-h-[90vh] sm:max-w-2xl">
        <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50 sticky top-0">
          <div>
            <h3 className="font-bold text-gray-900 flex items-center gap-2">
              <Eye className="w-5 h-5 text-blue-600" />
              Detalhes da Guia
            </h3>
            <p className="text-sm text-gray-600">
              {guia.numero_guia_prestador || guia.numero_guia_operadora}
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/50 rounded transition-all">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="p-4 space-y-4">
          <div className="bg-gray-50 p-4 rounded-lg">
            <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h4 className="font-medium text-gray-700 flex items-center gap-2">
                <Settings className="w-4 h-4" />
                Status da Guia
              </h4>
              {!editandoStatus ? (
                <button
                  onClick={() => setEditandoStatus(true)}
                  className="text-sm text-blue-600 hover:text-blue-700 flex items-center gap-1 transition-all"
                >
                  <Edit3 className="w-3 h-3" />
                  Alterar Status
                </button>
              ) : (
                <button
                  onClick={() => {
                    setEditandoStatus(false)
                    setMensagemErro('')
                    setNovoStatus(statusAtual)
                  }}
                  className="text-sm text-gray-500 hover:text-gray-700"
                >
                  Cancelar
                </button>
              )}
            </div>
            
            {!editandoStatus ? (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <StatusBadge 
                  status={statusAtual}
                  possuiRecurso={temRecurso}
                  statusRecurso={guia.status_recurso}
                />
                {guia.updated_at && (
                  <span className="text-xs text-gray-400">
                    Última atualização: {new Date(guia.updated_at).toLocaleString()}
                  </span>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {statusOptions.map(option => (
                    <button
                      key={option.value}
                      onClick={() => setNovoStatus(option.value)}
                      className={`p-2 rounded-lg border text-left flex items-center gap-2 transition-all ${
                        novoStatus === option.value
                          ? `${option.bgColor} border-blue-500 ring-2 ring-blue-200`
                          : 'border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      <span className={option.color}>{option.icon}</span>
                      <span className="text-sm">{option.label}</span>
                      {novoStatus === option.value && (
                        <Check className="w-4 h-4 text-blue-600 ml-auto" />
                      )}
                    </button>
                  ))}
                </div>
                
                {mensagemErro && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-2 text-sm text-red-700">
                    <AlertCircle className="w-4 h-4 inline mr-1" />
                    {mensagemErro}
                  </div>
                )}
                
                <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                  <button
                    onClick={() => {
                      setEditandoStatus(false)
                      setMensagemErro('')
                      setNovoStatus(statusAtual)
                    }}
                    className="w-full rounded-lg border px-3 py-1.5 text-sm transition-all hover:bg-gray-50 sm:w-auto"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={handleSalvarStatus}
                    disabled={salvando}
                    className="flex w-full items-center justify-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-sm text-white transition-all hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
                  >
                    {salvando ? <Loader className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                    {salvando ? 'Salvando...' : 'Salvar'}
                  </button>
                </div>
              </div>
            )}
          </div>
          
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-xs text-gray-500 mb-1">Número da Guia (Prestador)</p>
              <p className="font-mono font-medium">{guia.numero_guia_prestador || '-'}</p>
            </div>
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-xs text-gray-500 mb-1">Número da Guia (Operadora)</p>
              <p className="font-mono font-medium">{guia.numero_guia_operadora || '-'}</p>
            </div>
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-xs text-gray-500 mb-1">Senha</p>
              <p className="font-mono font-medium">{guia.senha || '-'}</p>
            </div>
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-xs text-gray-500 mb-1">Número da Carteira</p>
              <p className="font-mono font-medium">{guia.numero_carteira || '-'}</p>
            </div>
          </div>
          
          <div className="bg-gradient-to-r from-gray-50 to-white p-4 rounded-lg">
            <h4 className="font-medium text-gray-700 mb-3 flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-green-600" />
              Valores Financeiros
            </h4>
            <div className="space-y-2">
              <div className="flex justify-between items-center pb-2 border-b">
                <span className="text-gray-600">Valor Informado:</span>
                <span className="font-bold text-lg text-blue-600">R$ {valorInformado.toLocaleString('pt-BR')}</span>
              </div>
              {guia.valor_glosa_original > 0 && guia.valor_glosa_original !== valorGlosa && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Glosa Original:</span>
                  <span className="text-gray-500 line-through">R$ {guia.valor_glosa_original.toLocaleString('pt-BR')}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-gray-600">Valor Glosa:</span>
                <span className="font-medium text-red-600">- R$ {valorGlosa.toLocaleString('pt-BR')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Valor Líquido:</span>
                <span className="font-bold text-blue-600">R$ {valorLiquido.toLocaleString('pt-BR')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Valor Pago:</span>
                <span className="font-bold text-green-600">R$ {valorPago.toLocaleString('pt-BR')}</span>
              </div>
              {saldoPendente > 0 && (
                <div className="flex justify-between bg-orange-50 p-2 rounded">
                  <span className="text-orange-700">Saldo Pendente:</span>
                  <span className="font-bold text-orange-700">R$ {saldoPendente.toLocaleString('pt-BR')}</span>
                </div>
              )}
              {valorPago > 0 && valorLiquido > 0 && (
                <div className="mt-2">
                  <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-green-500 rounded-full transition-all"
                      style={{ width: `${(valorPago / valorLiquido) * 100}%` }}
                    ></div>
                  </div>
                  <p className="text-xs text-gray-500 mt-1 text-center">
                    {((valorPago / valorLiquido) * 100).toFixed(1)}% pago
                  </p>
                </div>
              )}
            </div>
          </div>
          
          {temRecurso && recurso && (
            <div className="bg-purple-50 p-4 rounded-lg">
              <h4 className="font-medium text-purple-800 mb-3 flex items-center gap-2">
                <Scale className="w-4 h-4" />
                Informações do Recurso
              </h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-purple-700">Status:</span>
                  <span className={`px-2 py-0.5 rounded text-xs ${
                    recurso.status === 'deferido' ? 'bg-green-100 text-green-700' :
                    recurso.status === 'parcialmente_deferido' ? 'bg-yellow-100 text-yellow-700' :
                    recurso.status === 'indeferido' ? 'bg-red-100 text-red-700' :
                    'bg-blue-100 text-blue-700'
                  }`}>
                    {recurso.status === 'deferido' ? 'Deferido' :
                     recurso.status === 'parcialmente_deferido' ? 'Parcialmente Deferido' :
                     recurso.status === 'indeferido' ? 'Indeferido' : 'Em Análise'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-purple-700">Valor Solicitado:</span>
                  <span className="font-medium">R$ {Number(recurso.valor_solicitado || 0).toLocaleString('pt-BR')}</span>
                </div>
                {(Number(guia.valor_recurso_deferido) || 0) > 0 && (
                  <div className="flex justify-between text-green-600">
                    <span>Recurso Deferido (Pago):</span>
                    <span className="font-medium">+ R$ {Number(guia.valor_recurso_deferido).toLocaleString('pt-BR')}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-purple-700">Data Protocolo:</span>
                  <span>{recurso.data_protocolo ? new Date(recurso.data_protocolo).toLocaleDateString('pt-BR') : '-'}</span>
                </div>
                {recurso.numero_protocolo && (
                  <div className="flex justify-between">
                    <span className="text-purple-700">Nº Protocolo:</span>
                    <span className="font-mono">{recurso.numero_protocolo}</span>
                  </div>
                )}
                {recurso.motivo && (
                  <div className="mt-2 pt-2 border-t border-purple-200">
                    <p className="text-purple-700 mb-1">Motivo:</p>
                    <p className="text-sm text-gray-700">{recurso.motivo}</p>
                  </div>
                )}
              </div>
            </div>
          )}
          
          <div className="bg-gray-50 p-3 rounded-lg text-xs text-gray-500">
            <div className="flex justify-between">
              <span>Criado em:</span>
              <span>{guia.created_at ? new Date(guia.created_at).toLocaleString() : '-'}</span>
            </div>
            <div className="flex justify-between mt-1">
              <span>Atualizado em:</span>
              <span>{guia.updated_at ? new Date(guia.updated_at).toLocaleString() : '-'}</span>
            </div>
          </div>
        </div>
        
        <div className="sticky bottom-0 flex flex-col-reverse gap-2 border-t bg-gray-50 p-4 sm:flex-row sm:justify-end">
          <button onClick={onClose} className="w-full rounded-lg border px-4 py-2 text-sm transition-all hover:bg-white sm:w-auto">
            Fechar
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: ModalPagamento
// =============================================
const ModalPagamento = ({ isOpen, onClose, onConfirm, guia, loading }) => {
  const [valorPago, setValorPago] = useState('')
  const [editando, setEditando] = useState(false)
  const [possuiRecurso, setPossuiRecurso] = useState(false)
  const [recursoInfo, setRecursoInfo] = useState(null)
  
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
    }
  }, [guia, isOpen])
  
  const carregarInfoRecurso = async () => {
    if (!guia?.id) return
    
    try {
      const { data: recurso, error } = await supabase
        .from('recursos')
        .select('*')
        .eq('guia_tiss_id', guia.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      
      if (recurso && !error) {
        setPossuiRecurso(true)
        setRecursoInfo(recurso)
      } else {
        setPossuiRecurso(false)
        setRecursoInfo(null)
      }
    } catch (error) {
      console.error('Erro ao buscar recurso:', error)
      setPossuiRecurso(false)
    }
  }
  
  if (!isOpen || !guia) return null
  
  const valorInformado = Number(guia.valor_informado_guia) || 0
  const valorGlosa = Number(guia.valor_glosa_guia) || 0
  const valorGlosaOriginal = Number(guia.valor_glosa_original) || valorGlosa
  const valorPagoExistente = Number(guia.valor_pago_guia) || 0
  const valorLiquido = valorInformado - valorGlosa
  const valorMaximo = valorLiquido
  const isEditMode = editando || valorPagoExistente > 0
  const valorRestante = valorLiquido - valorPagoExistente
  
  const handleConfirm = () => {
    const valor = parseFloat(valorPago)
    
    if (isNaN(valor) || valor < 0) {
      void swalInfo('Aviso', 'Informe um valor válido')
      return
    }
    
    if (valor > valorMaximo && valorMaximo > 0) {
      void swalInfo('Aviso', `Valor não pode ser maior que R$ ${valorMaximo.toLocaleString('pt-BR')}`)
      return
    }
    
    const isPartial = valor < valorLiquido && valor > 0
    onConfirm(guia.id, valor, possuiRecurso, recursoInfo, isPartial, valorGlosa, valorInformado)
  }
  
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4">
      <div className="max-h-[calc(100dvh-1rem)] w-full overflow-y-auto rounded-xl bg-white shadow-2xl sm:max-h-[90vh] sm:max-w-md">
        <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-green-50 to-emerald-50">
          <div>
            <h3 className="font-bold text-gray-900">
              {isEditMode ? '✏️ Editar Conciliação' : '💰 Registrar Pagamento'}
            </h3>
            <p className="text-sm text-gray-600">Guia: {guia.numero_guia_prestador || guia.numero_guia_operadora}</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/50 rounded">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="p-4 space-y-4">
          <div className="bg-gray-50 p-3 rounded-lg">
            <div className="flex justify-between mb-2">
              <span className="text-sm text-gray-600">💰 Valor Informado:</span>
              <span className="font-bold">R$ {valorInformado.toLocaleString('pt-BR')}</span>
            </div>
            
            {valorGlosaOriginal > 0 && valorGlosaOriginal !== valorGlosa && (
              <div className="flex justify-between mb-1">
                <span className="text-sm text-gray-600">📝 Valor Glosa Original:</span>
                <span className="font-bold text-gray-500 line-through">R$ {valorGlosaOriginal.toLocaleString('pt-BR')}</span>
              </div>
            )}
            
            {valorGlosa > 0 && (
              <div className="flex justify-between mb-2">
                <span className="text-sm text-gray-600">⚠️ Valor Glosa Atual:</span>
                <span className="font-bold text-red-600">- R$ {valorGlosa.toLocaleString('pt-BR')}</span>
              </div>
            )}
            
            {possuiRecurso && recursoInfo && (
              <div className="mt-2 bg-blue-50 p-2 rounded">
                <div className="flex items-center gap-2 mb-1">
                  <Scale className="w-3 h-3 text-blue-600" />
                  <span className="text-xs font-medium text-blue-800">⚖️ Informações do Recurso</span>
                </div>
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span>Solicitado:</span>
                    <strong>R$ {recursoInfo.valor_solicitado?.toLocaleString('pt-BR')}</strong>
                  </div>
                  {(Number(guia.valor_recurso_deferido) || 0) > 0 && (
                    <div className="flex justify-between text-green-600">
                      <span>Deferido (pago):</span>
                      <strong>+ R$ {Number(guia.valor_recurso_deferido).toLocaleString('pt-BR')}</strong>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Status:</span>
                    <span className={`px-1.5 py-0.5 rounded text-xs ${
                      recursoInfo.status === 'deferido' ? 'bg-green-100 text-green-700' :
                      recursoInfo.status === 'parcialmente_deferido' ? 'bg-yellow-100 text-yellow-700' :
                      recursoInfo.status === 'indeferido' ? 'bg-red-100 text-red-700' :
                      'bg-blue-100 text-blue-700'
                    }`}>
                      {recursoInfo.status === 'deferido' ? '✓ Deferido' :
                       recursoInfo.status === 'parcialmente_deferido' ? '⚠ Parcialmente Deferido' :
                       recursoInfo.status === 'indeferido' ? '✗ Indeferido' : '⏳ Em análise'}
                    </span>
                  </div>
                </div>
              </div>
            )}
            
            <div className="flex justify-between pt-2 border-t mt-2">
              <span className="text-sm text-gray-600">💵 Valor Líquido:</span>
              <span className="font-bold text-blue-600">R$ {valorLiquido.toLocaleString('pt-BR')}</span>
            </div>
            
            {valorPagoExistente > 0 && !editando && (
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">✅ Valor já Conciliado:</span>
                <span className="font-bold text-green-600">R$ {valorPagoExistente.toLocaleString('pt-BR')}</span>
              </div>
            )}
            
            {valorRestante > 0 && valorPagoExistente > 0 && (
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">💳 Valor Restante:</span>
                <span className="font-bold text-orange-600">R$ {valorRestante.toLocaleString('pt-BR')}</span>
              </div>
            )}
            
            <div className="flex justify-between pt-2 border-t border-dashed">
              <span className="text-sm font-semibold text-gray-700">
                {isEditMode ? '🔄 Novo Valor a Conciliar:' : '💳 Valor a Pagar:'}
              </span>
              <span className="text-xl font-bold text-green-600">
                R$ {(valorMaximo - (editando ? 0 : valorPagoExistente)).toLocaleString('pt-BR')}
              </span>
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-1">
              {isEditMode ? '✏️ Novo Valor Conciliado (R$)' : '💵 Valor a Pagar (R$)'}
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              max={valorMaximo}
              value={valorPago}
              onChange={(e) => setValorPago(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all"
              placeholder={`Digite o valor (máx: R$ ${valorMaximo.toLocaleString('pt-BR')})`}
              autoFocus
            />
            <p className="text-xs text-gray-500 mt-1">
              💡 Valor máximo permitido: R$ {valorMaximo.toLocaleString('pt-BR')}
            </p>
          </div>
          
          {valorGlosa > 0 && valorLiquido > 0 && (
            <div className="bg-yellow-50 p-3 rounded-lg">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-yellow-600 mt-0.5" />
                <div className="text-xs text-yellow-700">
                  <p className="font-medium mb-1">⚠️ Esta guia possui glosa no valor de R$ {valorGlosa.toLocaleString('pt-BR')}</p>
                  <p>Você pode:</p>
                  <ul className="list-disc list-inside ml-2 space-y-0.5">
                    <li>Pagar o valor líquido total de <strong>R$ {valorLiquido.toLocaleString('pt-BR')}</strong> para conciliar completamente</li>
                    <li>Pagar um valor <strong>parcial</strong> e manter o status "Com Glosa"</li>
                    <li>Registrar um <strong>recurso</strong> para contestar a glosa</li>
                  </ul>
                </div>
              </div>
            </div>
          )}
          
          {isEditMode && (
            <div className="bg-orange-50 p-2 rounded-lg text-xs text-orange-700">
              <Info className="w-3 h-3 inline mr-1" />
              ⚠️ Editando valor já conciliado. O sistema irá atualizar o valor pago.
            </div>
          )}
        </div>
        
        <div className="flex flex-col-reverse gap-2 border-t bg-gray-50 p-4 sm:flex-row sm:justify-end">
          <button onClick={onClose} className="w-full rounded-lg border px-4 py-2 text-sm transition-all hover:bg-white sm:w-auto">
            Cancelar
          </button>
          <button onClick={handleConfirm} disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm text-white transition-all hover:bg-green-700 sm:w-auto">
            {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            {isEditMode ? 'Atualizar Pagamento' : 'Registrar Pagamento'}
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: ModalRecursoGlosa
// =============================================
const ModalRecursoGlosa = ({ isOpen, onClose, onConfirm, guia, loading }) => {
  const [valorRecurso, setValorRecurso] = useState('')
  const [motivoRecurso, setMotivoRecurso] = useState('')
  const [tipoRecurso, setTipoRecurso] = useState('administrativo')
  const [dataProtocolo, setDataProtocolo] = useState(new Date().toISOString().split('T')[0])
  const [numeroProtocolo, setNumeroProtocolo] = useState('')
  
  useEffect(() => {
    if (guia && isOpen) {
      const valorGlosa = Number(guia.valor_glosa_guia) || 0
      setValorRecurso(valorGlosa.toString())
      setMotivoRecurso('')
      setNumeroProtocolo('')
    }
  }, [guia, isOpen])
  
  if (!isOpen || !guia) return null
  
  const valorGlosa = Number(guia.valor_glosa_guia) || 0
  const valorInformado = Number(guia.valor_informado_guia) || 0
  
  const handleConfirm = () => {
    const valor = parseFloat(valorRecurso)
    
    if (isNaN(valor) || valor <= 0) {
      void swalInfo('Aviso', 'Informe um valor válido para o recurso')
      return
    }
    
    if (valor > valorGlosa) {
      void swalInfo('Aviso', `Valor do recurso não pode ser maior que a glosa (R$ ${valorGlosa.toLocaleString('pt-BR')})`)
      return
    }
    
    if (!motivoRecurso.trim()) {
      void swalInfo('Aviso', 'Informe o motivo do recurso')
      return
    }
    
    onConfirm(guia.id, valor, motivoRecurso, tipoRecurso, dataProtocolo, numeroProtocolo)
  }
  
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4">
      <div className="max-h-[calc(100dvh-1rem)] w-full overflow-y-auto rounded-xl bg-white shadow-2xl sm:max-h-[90vh] sm:max-w-md">
        <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-purple-50 to-blue-50">
          <div>
            <h3 className="font-bold text-gray-900">⚡ Registrar Recurso de Glosa</h3>
            <p className="text-sm text-gray-600">Guia: {guia.numero_guia_prestador || guia.numero_guia_operadora}</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/50 rounded">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="p-4 space-y-4">
          <div className="bg-gray-50 p-3 rounded-lg">
            <div className="flex justify-between mb-2">
              <span className="text-sm text-gray-600">💰 Valor Informado:</span>
              <span className="font-bold">R$ {valorInformado.toLocaleString('pt-BR')}</span>
            </div>
            <div className="flex justify-between mb-2">
              <span className="text-sm text-gray-600">⚠️ Valor Glosa:</span>
              <span className="font-bold text-red-600">R$ {valorGlosa.toLocaleString('pt-BR')}</span>
            </div>
            <div className="flex justify-between pt-2 border-t">
              <span className="text-sm text-gray-600">💵 Valor Líquido Atual:</span>
              <span className="font-bold text-blue-600">
                R$ {(valorInformado - valorGlosa).toLocaleString('pt-BR')}
              </span>
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-1">📝 Tipo do Recurso</label>
            <select
              value={tipoRecurso}
              onChange={(e) => setTipoRecurso(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500"
            >
              <option value="administrativo">🏢 Recurso Administrativo</option>
              <option value="judicial">⚖️ Recurso Judicial</option>
              <option value="medico">🩺 Recurso Médico</option>
              <option value="trabalhista">👔 Recurso Trabalhista</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-1">💰 Valor a Recorrer (R$)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              max={valorGlosa}
              value={valorRecurso}
              onChange={(e) => setValorRecurso(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500"
              placeholder={`Valor da glosa a ser contestada`}
            />
            <p className="text-xs text-gray-500 mt-1">
              💡 Valor máximo: R$ {valorGlosa.toLocaleString('pt-BR')}
            </p>
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-1">📅 Data do Protocolo</label>
            <input
              type="date"
              value={dataProtocolo}
              onChange={(e) => setDataProtocolo(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-1">🔢 Número do Protocolo</label>
            <input
              type="text"
              value={numeroProtocolo}
              onChange={(e) => setNumeroProtocolo(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500"
              placeholder="Número do protocolo do recurso"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-1">📋 Motivo do Recurso</label>
            <textarea
              value={motivoRecurso}
              onChange={(e) => setMotivoRecurso(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500"
              placeholder="Descreva o motivo do recurso..."
            />
          </div>
          
          <div className="bg-purple-50 p-2 rounded-lg text-xs text-purple-700">
            <Info className="w-3 h-3 inline mr-1" />
            💡 Ao registrar o recurso, a glosa será contestada e aguardará decisão.
          </div>
        </div>
        
        <div className="flex flex-col-reverse gap-2 border-t bg-gray-50 p-4 sm:flex-row sm:justify-end">
          <button onClick={onClose} className="w-full rounded-lg border px-4 py-2 text-sm transition-all hover:bg-white sm:w-auto">
            Cancelar
          </button>
          <button onClick={handleConfirm} disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-sm text-white transition-all hover:bg-purple-700 sm:w-auto">
            {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Flag className="w-4 h-4" />}
            Registrar Recurso
          </button>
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
  const [stats, setStats] = useState({ 
    total: 0, comGlosa: 0, conciliadas: 0, conciliadasParciais: 0,
    pendentes: 0, pagas: 0, emRecurso: 0, totalRecursos: 0 
  })

  useEffect(() => {
    carregarDados()
  }, [id])

  useEffect(() => {
    filtrarGuias()
  }, [guias, searchTerm, statusFilter])

  const carregarRecursosInfo = async (guiasList) => {
    try {
      const recursosMap = {}
      const ids = (guiasList || []).map((guia) => guia.id).filter(Boolean)

      for (let inicio = 0; inicio < ids.length; inicio += 100) {
        const loteIds = ids.slice(inicio, inicio + 100)
        const { data: recursosLote, error } = await buscarTodasPaginas(() => supabase
          .from('recursos')
          .select('*')
          .in('guia_tiss_id', loteIds)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false }))

        if (error) throw error
        for (const recurso of recursosLote || []) {
          if (recurso.guia_tiss_id && !recursosMap[recurso.guia_tiss_id]) {
            recursosMap[recurso.guia_tiss_id] = recurso
          }
        }
      }

      setRecursosInfo(recursosMap)
      return recursosMap
    } catch (error) {
      console.error('Erro ao carregar recursos:', error)
      return {}
    }
  }

  const carregarDados = async () => {
    setLoading(true)
    try {
      const { data: conc, error: concError } = await supabase
        .from('conciliacoes')
        .select('*, unidades(nome), convenios(nome)')
        .eq('id', id)
        .single()
      
      if (concError) throw concError
      setConciliacao(conc)

      const { data: guiasData, error: guiasError } = await buscarTodasPaginas(() => supabase
        .from('guias_tiss')
        .select('*')
        .eq('conciliacao_id', id)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false }))

      if (guiasError) throw guiasError
      
      const guiasList = guiasData || []
      setGuias(guiasList)
      setFilteredGuias(guiasList)
      setSelectedGuias(new Set())
      
      const recursosMap = await carregarRecursosInfo(guiasList)

      const total = guiasList.length
      const comGlosa = guiasList.filter(g => g.status_conciliacao === 'com_glosa').length
      const conciliadas = guiasList.filter(g => g.status_conciliacao === 'conciliada').length
      const conciliadasParciais = guiasList.filter(g => g.status_conciliacao === 'conciliada_parcial').length
      const pendentes = guiasList.filter(g => g.status_conciliacao === 'pendente').length
      const pagas = guiasList.filter(g => (g.valor_pago_guia || 0) > 0).length
      const emRecurso = guiasList.filter(g => g.status_conciliacao === 'em_recurso' || recursosMap[g.id]).length
      const totalRecursos = Object.keys(recursosMap).length

      setStats({ total, comGlosa, conciliadas, conciliadasParciais, pendentes, pagas, emRecurso, totalRecursos })
    } catch (error) {
      console.error('Erro ao carregar:', error)
      notify.error('Erro ao carregar dados')
    } finally {
      setLoading(false)
    }
  }

  const filtrarGuias = () => {
    let filtered = [...guias]

    if (searchTerm) {
      filtered = filtered.filter(g =>
        (g.numero_guia_prestador || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (g.numero_guia_operadora || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (g.senha || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (g.numero_carteira || '').toLowerCase().includes(searchTerm.toLowerCase())
      )
    }

    if (statusFilter !== 'todas') {
      filtered = filtered.filter(g => g.status_conciliacao === statusFilter)
    }

    setFilteredGuias(filtered)
  }

  const handleSelectGuia = (guiaId) => {
    const newSelected = new Set(selectedGuias)
    if (newSelected.has(guiaId)) {
      newSelected.delete(guiaId)
    } else {
      newSelected.add(guiaId)
    }
    setSelectedGuias(newSelected)
  }

  const handleSelectAll = () => {
    const idsFiltrados = filteredGuias.map((guia) => guia.id)
    const todosSelecionados = idsFiltrados.length > 0 && idsFiltrados.every((guiaId) => selectedGuias.has(guiaId))
    const novaSelecao = new Set(selectedGuias)

    if (todosSelecionados) idsFiltrados.forEach((guiaId) => novaSelecao.delete(guiaId))
    else idsFiltrados.forEach((guiaId) => novaSelecao.add(guiaId))

    setSelectedGuias(novaSelecao)
  }

  const recalcularTotaisConciliacao = async () => {
    try {
      await recalcularFinanceiroConciliacao(supabase, id)
    } catch (error) {
      console.error('Erro ao recalcular totais:', error)
    }
  }

  const determinarStatus = (valorInformado, valorPago, valorGlosa) => {
    if (valorPago === 0 && valorGlosa > 0) return 'com_glosa'
    if (valorPago >= valorInformado) return 'conciliada'
    if (valorPago > 0 && valorGlosa > 0 && valorPago < valorInformado) return 'conciliada_parcial'
    if (valorPago > 0 && valorPago < valorInformado && valorGlosa === 0) return 'pendente'
    return 'pendente'
  }

  const handleStatusChange = async (guiaId, novoStatus) => {
    try {
      const { data: guiaAtual, error: fetchError } = await supabase
        .from('guias_tiss')
        .select('*')
        .eq('id', guiaId)
        .single()
      
      if (fetchError) return { success: false, error: fetchError.message }
      if (!guiaAtual) return { success: false, error: 'Guia não encontrada' }
      
      const updateData = {
        status_conciliacao: novoStatus,
        updated_at: new Date().toISOString()
      }
      
      if (novoStatus === 'conciliada') {
        const valorInformado = Number(guiaAtual.valor_informado_guia) || 0
        const valorGlosa = Number(guiaAtual.valor_glosa_guia) || 0
        const valorLiquido = valorInformado - valorGlosa
        if (valorLiquido > 0) {
          updateData.valor_pago_guia = valorLiquido
          updateData.data_pagamento = new Date().toISOString().split('T')[0]
        }
      }
      
      if (novoStatus === 'conciliada_parcial') {
        const valorInformado = Number(guiaAtual.valor_informado_guia) || 0
        const valorGlosa = Number(guiaAtual.valor_glosa_guia) || 0
        if (valorGlosa === 0) {
          return { success: false, error: 'Para "Conciliada com Glosa" é necessário ter uma glosa registrada' }
        }
        if (!guiaAtual.valor_pago_guia || guiaAtual.valor_pago_guia === 0) {
          const valorSugerido = valorInformado - valorGlosa
          updateData.valor_pago_guia = valorSugerido
          updateData.data_pagamento = new Date().toISOString().split('T')[0]
        }
      }
      
      if (novoStatus === 'com_glosa') {
        const valorGlosa = Number(guiaAtual.valor_glosa_guia) || 0
        if (valorGlosa === 0) {
          return { success: false, error: 'Não é possível marcar como "Com Glosa" pois não há glosa registrada' }
        }
        updateData.valor_pago_guia = 0
        updateData.data_pagamento = null
      }
      
      const { error: updateError } = await supabase
        .from('guias_tiss')
        .update(updateData)
        .eq('id', guiaId)
      
      if (updateError) return { success: false, error: updateError.message }
      
      await recalcularTotaisConciliacao()
      await carregarDados()
      
      return { success: true }
      
    } catch (error) {
      console.error('Erro inesperado:', error)
      return { success: false, error: error.message }
    }
  }

  const handleBatchStatusUpdate = async (novoStatus) => {
    setProcessing(true)
    const guiasIds = Array.from(selectedGuias)
    let sucesso = 0
    let erro = 0
    
    for (const guiaId of guiasIds) {
      const result = await handleStatusChange(guiaId, novoStatus)
      if (result.success) {
        sucesso++
      } else {
        erro++
      }
    }
    
    setSelectedGuias(new Set())
    setModalBatchOpen(false)
    
    if (sucesso > 0) {
      notify.success(`${sucesso} guias atualizadas com sucesso!${erro > 0 ? ` ${erro} falhas.` : ''}`)
    } else {
      notify.error(`Falha ao atualizar ${erro} guias`)
    }
    
    setProcessing(false)
  }

  const handleRefreshDados = async () => {
    await carregarDados()
  }

  const handleConciliarGuia = async (guiaId, valorPago, possuiRecurso, recursoInfo, isPartial, valorGlosaAtual, valorInformado) => {
    setProcessing(true)
    try {
      const guia = guias.find(g => g.id === guiaId)
      if (!guia) throw new Error('Guia não encontrada')
      
      const valorInformadoNum = Number(valorInformado) || Number(guia.valor_informado_guia) || 0
      const valorGlosaNum = Number(valorGlosaAtual) || Number(guia.valor_glosa_guia) || 0
      
      let novoStatus = determinarStatus(valorInformadoNum, valorPago, valorGlosaNum)
      
      const updateData = {
        updated_at: new Date(),
        valor_pago_guia: valorPago,
        status_conciliacao: novoStatus,
        data_pagamento: valorPago > 0 ? new Date().toISOString().split('T')[0] : null
      }
      
      if (valorGlosaNum > 0 && !guia.valor_glosa_original) {
        updateData.valor_glosa_original = valorGlosaNum
      }
      
      const { error } = await supabase
        .from('guias_tiss')
        .update(updateData)
        .eq('id', guiaId)
      
      if (error) throw error
      
      await recalcularTotaisConciliacao()
      await carregarDados()
      
      setModalPagamentoOpen(false)
      setGuiaSelecionada(null)
      
      if (novoStatus === 'conciliada') {
        notify.success(`✅ Guia conciliada com sucesso!`)
      } else if (novoStatus === 'conciliada_parcial') {
        notify.success(`🤝 Conciliação parcial com glosa registrada!`)
      } else if (novoStatus === 'com_glosa') {
        notify.warning(`⚠️ Glosa registrada. Nenhum valor foi pago.`)
      }
      
    } catch (error) {
      console.error('Erro ao conciliar:', error)
      notify.error(`Erro ao conciliar guia: ${error.message}`)
    } finally {
      setProcessing(false)
    }
  }

  const handleRegistrarRecurso = async (guiaId, valorRecurso, motivoRecurso, tipoRecurso, dataProtocolo, numeroProtocolo) => {
    setProcessing(true)
    try {
      const guia = guias.find(g => g.id === guiaId)
      if (!guia) throw new Error('Guia não encontrada')
      
      const { error: recursoError } = await supabase
        .from('recursos')
        .insert({
          tenant_id: guia.tenant_id,
          unidade_id: guia.unidade_id || conciliacao?.unidade_id,
          conciliacao_id: guia.conciliacao_id || id,
          guia_tiss_id: guiaId,
          glosa_id: guia.glosa_id || null,
          valor_solicitado: valorRecurso,
          justificativa: motivoRecurso || null,
          data_protocolo: dataProtocolo,
          numero_protocolo: numeroProtocolo,
          status: 'aberto',
          metadata: {
            guia_id: guiaId,
            numero_guia: guia.numero_guia_prestador,
            valor_original_glosa: guia.valor_glosa_guia,
            tipo_recurso: tipoRecurso || null,
            motivo_recurso: motivoRecurso || null
          },
          created_at: new Date(),
          updated_at: new Date()
        })
      
      if (recursoError) throw recursoError
      
      await supabase
        .from('guias_tiss')
        .update({
          status_conciliacao: 'em_recurso',
          status_recurso: 'pendente',
          valor_recurso_em_aberto: valorRecurso,
          valor_glosa_original: Math.max(Number(guia.valor_glosa_original) || 0, Number(guia.valor_glosa_guia) || 0),
          updated_at: new Date()
        })
        .eq('id', guiaId)
      
      await recalcularRecursosConciliacao(supabase, id)
      await carregarDados()
      
      setModalRecursoOpen(false)
      setGuiaSelecionada(null)
      notify.success(`⚡ Recurso registrado com sucesso!`)
      
    } catch (error) {
      console.error('Erro ao registrar recurso:', error)
      notify.error(`Erro ao registrar recurso: ${error.message}`)
    } finally {
      setProcessing(false)
    }
  }

  const handleConciliarMultiplas = async (tipo) => {
    let idsParaConciliar = []
    
    if (tipo === 'todas') {
      idsParaConciliar = filteredGuias.map(g => g.id)
    } else if (tipo === 'sem_glosa') {
      idsParaConciliar = filteredGuias.filter(g => (g.valor_glosa_guia || 0) === 0 && !recursosInfo[g.id] && g.status_recurso !== 'deferido').map(g => g.id)
    } else if (tipo === 'selecionadas') {
      idsParaConciliar = Array.from(selectedGuias)
    }
    
    if (idsParaConciliar.length === 0) {
      notify.error('Nenhuma guia selecionada para conciliar')
      return
    }
    
    if (!await swalConfirmText(`Deseja conciliar ${idsParaConciliar.length} guia(s) com o valor líquido (informado - glosa)?`)) {
      return
    }
    
    setProcessing(true)
    try {
      for (const guiaId of idsParaConciliar) {
        const guia = guias.find(g => g.id === guiaId)
        if (!guia) continue
        
        const valorInformado = Number(guia.valor_informado_guia) || 0
        const valorGlosa = Number(guia.valor_glosa_guia) || 0
        const valorPago = Math.max(0, valorInformado - valorGlosa)
        const temRecurso = !!recursosInfo[guiaId]
        
        let status = temRecurso ? 'em_recurso' : 'conciliada'
        if (valorGlosa > 0 && valorPago < (valorInformado - valorGlosa)) {
          status = 'com_glosa'
        }
        
        await supabase
          .from('guias_tiss')
          .update({
            valor_pago_guia: valorPago,
            status_conciliacao: status,
            data_pagamento: valorPago > 0 ? new Date().toISOString().split('T')[0] : null,
            updated_at: new Date()
          })
          .eq('id', guiaId)
      }
      
      await recalcularTotaisConciliacao()
      await carregarDados()
      setSelectedGuias(new Set())
      setModalConfirmOpen(false)
      notify.success(`${idsParaConciliar.length} guia(s) processada(s) com sucesso!`)
    } catch (error) {
      console.error('Erro ao conciliar:', error)
      notify.error(`Erro ao conciliar guias: ${error.message}`)
    } finally {
      setProcessing(false)
    }
  }

  const handleExport = () => {
    const headers = ['Guia Prestador', 'Guia Operadora', 'Senha', 'Carteira', 'Data Início', 'Valor Informado', 'Valor Pago', 'Valor Glosa Original', 'Valor Glosa Atual', 'Valor Glosa Aceito', 'Valor Líquido', 'Saldo Pendente', 'Valor Recurso Deferido (Pago)', 'Status Recurso', 'Status']
    const rows = filteredGuias.map(g => {
      const valorInformado = Number(g.valor_informado_guia) || 0
      const valorGlosa = Number(g.valor_glosa_guia) || 0
      const valorPago = Number(g.valor_pago_guia) || 0
      const valorLiquido = valorInformado - valorGlosa
      const saldoPendente = valorLiquido - valorPago
      
      return [
        g.numero_guia_prestador || '',
        g.numero_guia_operadora || '',
        g.senha || '',
        g.numero_carteira || '',
        g.data_inicio_fat ? new Date(g.data_inicio_fat).toLocaleDateString('pt-BR') : '',
        ((valorInformado).toFixed(2)),
        ((valorPago).toFixed(2)),
        ((g.valor_glosa_original || 0).toFixed(2)),
        ((valorGlosa).toFixed(2)),
        ((Number(g.valor_glosa_aceito) || 0).toFixed(2)),
        ((valorLiquido).toFixed(2)),
        ((saldoPendente).toFixed(2)),
        ((g.valor_recurso_deferido || 0).toFixed(2)),
        g.status_recurso || (recursosInfo[g.id] ? 'pendente' : '-'),
        g.status_conciliacao || (valorGlosa > 0 ? 'com_glosa' : (valorPago > 0 ? 'conciliada' : 'pendente'))
      ]
    })
    const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `guias_${conciliacao?.numero_lote}_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    notify.success('Exportação realizada com sucesso!')
  }

  const getTotalValores = () => {
    const totalInformado = filteredGuias.reduce((sum, g) => sum + (g.valor_informado_guia || 0), 0)
    const totalPago = filteredGuias.reduce((sum, g) => sum + (g.valor_pago_guia || 0), 0)
    const totalGlosa = filteredGuias.reduce((sum, g) => sum + (g.valor_glosa_guia || 0), 0)
    return { totalInformado, totalPago, totalGlosa }
  }

  const { totalInformado, totalPago, totalGlosa } = getTotalValores()
  const todosFiltradosSelecionados = filteredGuias.length > 0
    && filteredGuias.every((guia) => selectedGuias.has(guia.id))

  const columnsGuias = [
    {
      id: 'selecao',
      header: () => (
        <button type="button" onClick={handleSelectAll} className="rounded p-1 transition hover:bg-gray-200" title="Selecionar/desmarcar todas as guias filtradas">
          {todosFiltradosSelecionados
            ? <CheckSquare className="h-4 w-4 text-blue-600" />
            : <Square className="h-4 w-4 text-gray-400" />}
        </button>
      ),
      cell: ({ row }) => (
        <button type="button" onClick={() => handleSelectGuia(row.original.id)} className="rounded p-1 transition hover:bg-gray-200">
          {selectedGuias.has(row.original.id)
            ? <CheckSquare className="h-4 w-4 text-blue-600" />
            : <Square className="h-4 w-4 text-gray-400" />}
        </button>
      ),
      enableSorting: false,
      meta: { align: 'center', headerClassName: 'w-12', cellClassName: 'w-12' },
    },
    {
      accessorKey: 'numero_guia_prestador',
      header: 'Guia Prestador',
      cell: ({ row }) => <span className="font-mono font-semibold">{row.original.numero_guia_prestador || '-'}</span>,
    },
    {
      accessorKey: 'numero_guia_operadora',
      header: 'Guia Operadora',
      cell: ({ row }) => row.original.numero_guia_operadora || '-',
    },
    {
      accessorKey: 'nome_beneficiario',
      header: 'Beneficiário',
      cell: ({ row }) => (
        <div className="min-w-[180px]">
          <div className="font-medium text-gray-800">{row.original.nome_beneficiario || '-'}</div>
          {row.original.metadata?.plano_solus && <div className="text-xs text-gray-400">{row.original.metadata.plano_solus}</div>}
          {row.original.metadata?.numero_conta_solus && <div className="text-xs text-gray-400">Conta Solus: {row.original.metadata.numero_conta_solus}</div>}
          {row.original.metadata?.prestador_solus && <div className="text-xs text-gray-400">Prestador Solus: {row.original.metadata.prestador_solus}</div>}
        </div>
      ),
    },
    {
      accessorKey: 'senha',
      header: 'Senha',
      cell: ({ row }) => row.original.senha || '-',
    },
    {
      accessorKey: 'numero_carteira',
      header: 'Carteira',
      cell: ({ row }) => row.original.numero_carteira || '-',
    },
    {
      accessorKey: 'data_inicio_fat',
      header: 'Data Início',
      cell: ({ row }) => row.original.data_inicio_fat
        ? new Date(`${row.original.data_inicio_fat}T12:00:00`).toLocaleDateString('pt-BR')
        : '-',
    },
    {
      accessorKey: 'valor_informado_guia',
      header: 'Informado',
      cell: ({ row }) => `R$ ${(Number(row.original.valor_informado_guia) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
      meta: { align: 'right' },
    },
    {
      accessorKey: 'valor_pago_guia',
      header: 'Pago',
      cell: ({ row }) => {
        const valor = Number(row.original.valor_pago_guia) || 0
        return <span className={valor > 0 ? 'font-bold text-green-600' : 'text-gray-500'}>R$ {valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
      },
      meta: { align: 'right' },
    },
    {
      accessorKey: 'valor_glosa_guia',
      header: 'Glosa',
      cell: ({ row }) => {
        const guia = row.original
        const valor = Number(guia.valor_glosa_guia) || 0
        return (
          <div>
            {Number(guia.valor_glosa_original) > 0 && Number(guia.valor_glosa_original) !== valor && (
              <div className="text-xs text-gray-400 line-through">R$ {Number(guia.valor_glosa_original).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
            )}
            <span className={valor > 0 ? 'font-semibold text-red-600' : 'text-green-600'}>R$ {valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
          </div>
        )
      },
      meta: { align: 'right' },
    },
    {
      accessorKey: 'valor_glosa_aceito',
      header: 'Glosa Aceita',
      cell: ({ row }) => <span className="font-medium text-orange-600">R$ {(Number(row.original.valor_glosa_aceito) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>,
      meta: { align: 'right' },
    },
    {
      id: 'valor_liquido',
      accessorFn: (row) => (Number(row.valor_informado_guia) || 0) - (Number(row.valor_glosa_guia) || 0),
      header: 'Líquido',
      cell: ({ row }) => {
        const informado = Number(row.original.valor_informado_guia) || 0
        const glosa = Number(row.original.valor_glosa_guia) || 0
        const pago = Number(row.original.valor_pago_guia) || 0
        const liquido = informado - glosa
        const percentual = liquido > 0 ? (pago / liquido) * 100 : 0
        return (
          <div className="font-medium text-blue-600">
            R$ {liquido.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            <div className="text-xs font-normal text-gray-400">{percentual.toFixed(0)}% pago</div>
          </div>
        )
      },
      meta: { align: 'right' },
    },
    {
      accessorKey: 'status_conciliacao',
      header: 'Status',
      cell: ({ row }) => (
        <StatusBadge
          status={row.original.status_conciliacao}
          possuiRecurso={Boolean(recursosInfo[row.original.id])}
          statusRecurso={row.original.status_recurso}
        />
      ),
      meta: { align: 'center' },
    },
    {
      id: 'acoes',
      header: 'Ações',
      cell: ({ row }) => {
        const guia = row.original
        const valorPago = Number(guia.valor_pago_guia) || 0
        const valorGlosa = Number(guia.valor_glosa_guia) || 0
        const temRecurso = Boolean(recursosInfo[guia.id])
        return (
          <div className="flex items-center justify-center gap-1">
            <Tooltip content="Visualizar detalhes">
              <button type="button" onClick={() => { setGuiaSelecionada(guia); setModalDetalhesOpen(true) }} className="rounded p-1.5 text-blue-600 transition hover:bg-blue-50">
                <Eye className="h-4 w-4" />
              </button>
            </Tooltip>
            <Tooltip content={valorPago > 0 ? 'Editar conciliação' : 'Registrar pagamento'}>
              <button type="button" onClick={() => { setGuiaSelecionada(guia); setModalPagamentoOpen(true) }} className="rounded p-1.5 text-green-600 transition hover:bg-green-50">
                {valorPago > 0 ? <Edit3 className="h-4 w-4" /> : <DollarSign className="h-4 w-4" />}
              </button>
            </Tooltip>
            {valorGlosa > 0 && !temRecurso && guia.status_recurso !== 'deferido' && (
              <Tooltip content="Registrar recurso da glosa">
                <button type="button" onClick={() => { setGuiaSelecionada(guia); setModalRecursoOpen(true) }} className="rounded p-1.5 text-purple-600 transition hover:bg-purple-50">
                  <Flag className="h-4 w-4" />
                </button>
              </Tooltip>
            )}
          </div>
        )
      },
      enableSorting: false,
      meta: { align: 'center' },
    },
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
      <div className="sticky top-0 z-30 border-b bg-white px-3 py-3 sm:px-4">
        <div className="mb-2 flex flex-wrap items-start gap-3">
          <Link to={`/conciliacao/glosas/${id}`} className="p-1.5 hover:bg-gray-100 rounded-lg transition-all">
            <ArrowLeft className="w-5 h-5 text-gray-600" />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="flex flex-wrap items-center gap-2 text-lg font-bold text-gray-900">
              <FileCode className="w-5 h-5 text-blue-600" />
              Guias da Conciliação
              <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                {stats.total} guias
              </span>
            </h1>
            <p className="break-words text-sm text-gray-600">
              📋 {conciliacao?.numero_lote} • 🏢 {conciliacao?.unidades?.nome} • 🏥 {conciliacao?.convenios?.nome}
            </p>
          </div>
          
          <button onClick={handleExport} className="flex w-full items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm transition-all hover:bg-gray-50 sm:w-auto sm:py-1.5">
            <Download className="w-4 h-4" />
            Exportar
          </button>
        </div>
        
        <div className="mt-3 flex flex-wrap gap-2 border-t pt-3">
          <Tooltip content="Concilia todas as guias da lista">
            <button onClick={() => { setConfirmAction('todas'); setModalConfirmOpen(true) }} className="flex min-w-[145px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-green-600 px-3 py-2 text-sm text-white transition-all hover:bg-green-700 sm:flex-none sm:py-1.5">
              <CheckCircle className="w-4 h-4" /> Conciliar Todas
            </button>
          </Tooltip>
          
          <Tooltip content="Concilia apenas guias sem glosa">
            <button onClick={() => { setConfirmAction('sem_glosa'); setModalConfirmOpen(true) }} className="flex min-w-[145px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm text-white transition-all hover:bg-blue-700 sm:flex-none sm:py-1.5">
              <CheckSquare className="w-4 h-4" /> Conciliar sem Glosa
            </button>
          </Tooltip>
          
          {selectedGuias.size > 0 && (
            <>
              <Tooltip content={`Concilia ${selectedGuias.size} guia(s) selecionada(s)`}>
                <button onClick={() => { setConfirmAction('selecionadas'); setModalConfirmOpen(true) }} className="flex min-w-[145px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-purple-600 px-3 py-2 text-sm text-white transition-all hover:bg-purple-700 sm:flex-none sm:py-1.5">
                  <CheckSquare className="w-4 h-4" /> Conciliar ({selectedGuias.size})
                </button>
              </Tooltip>
              
              <Tooltip content={`Alterar status de ${selectedGuias.size} guia(s) em massa`}>
                <button onClick={() => setModalBatchOpen(true)} className="flex min-w-[145px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm text-white transition-all hover:bg-indigo-700 sm:flex-none sm:py-1.5">
                  <Layers className="w-4 h-4" /> Status em Massa ({selectedGuias.size})
                </button>
              </Tooltip>
            </>
          )}
        </div>
        
        <div className="mt-3 grid grid-cols-2 gap-2 border-t pt-3 sm:grid-cols-4 sm:gap-3 lg:grid-cols-7">
          <div className="bg-blue-50 rounded-lg p-2 text-center"><p className="text-xs text-gray-500">Total Guias</p><p className="text-xl font-bold text-blue-600">{stats.total}</p></div>
          <div className="bg-red-50 rounded-lg p-2 text-center"><p className="text-xs text-gray-500">Com Glosa</p><p className="text-xl font-bold text-red-600">{stats.comGlosa}</p></div>
          <div className="bg-green-50 rounded-lg p-2 text-center"><p className="text-xs text-gray-500">Conciliadas</p><p className="text-xl font-bold text-green-600">{stats.conciliadas}</p></div>
          <div className="bg-blue-100 rounded-lg p-2 text-center"><p className="text-xs text-gray-500">C/ Glosa Parcial</p><p className="text-xl font-bold text-blue-600">{stats.conciliadasParciais}</p></div>
          <div className="bg-purple-50 rounded-lg p-2 text-center"><p className="text-xs text-gray-500">Em Recurso</p><p className="text-xl font-bold text-purple-600">{stats.emRecurso}</p></div>
          <div className="bg-yellow-50 rounded-lg p-2 text-center"><p className="text-xs text-gray-500">Pendentes</p><p className="text-xl font-bold text-yellow-600">{stats.pendentes}</p></div>
          <div className="bg-orange-50 rounded-lg p-2 text-center"><p className="text-xs text-gray-500">Total Recursos</p><p className="text-xl font-bold text-orange-600">{stats.totalRecursos}</p></div>
        </div>
      </div>

      <div className="p-3 sm:p-4">
        <div className="mb-4 rounded-lg bg-white p-3 shadow-sm">
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
            <div className="relative col-span-2 w-full min-w-0 sm:flex-1 sm:min-w-[250px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input 
                type="text" 
                placeholder="🔍 Buscar por guia, senha ou carteira..." 
                value={searchTerm} 
                onChange={(e) => setSearchTerm(e.target.value)} 
                className="w-full pl-9 pr-3 py-1.5 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500" 
              />
            </div>
            <select 
              value={statusFilter} 
              onChange={(e) => setStatusFilter(e.target.value)} 
              className="col-span-2 w-full rounded-lg border bg-white px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 sm:w-auto sm:py-1.5"
            >
              <option value="todas">📋 Todos os Status</option>
              <option value="pendente">⏳ Pendente</option>
              <option value="com_glosa">⚠️ Com Glosa</option>
              <option value="conciliada_parcial">🤝 Conciliada com Glosa</option>
              <option value="conciliada">✅ Conciliada Total</option>
              <option value="em_recurso">⚖️ Em Recurso</option>
              <option value="cancelada">✗ Cancelada</option>
            </select>
            <button onClick={carregarDados} className="flex items-center justify-center rounded-lg border p-2 transition-all hover:bg-gray-50">
              <RefreshCw className="w-4 h-4" />
            </button>
            <button onClick={handleExport} className="flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm transition-all hover:bg-gray-50 sm:py-1.5">
              <Download className="w-4 h-4" /> Exportar
            </button>
          </div>
        </div>

        <DataTable
          data={filteredGuias}
          columns={columnsGuias}
          searchable={false}
          pageSize={50}
          pageSizeOptions={[25, 50, 100, 250]}
          getRowId={(row) => row.id}
          emptyMessage="Nenhuma guia encontrada."
          getRowClassName={(guia) => guia.status_conciliacao === 'conciliada_parcial'
            ? 'bg-blue-50/60'
            : guia.status_conciliacao === 'com_glosa' || Number(guia.valor_glosa_guia) > 0
              ? 'bg-red-50/50'
              : ''}
        />

        {filteredGuias.length > 0 && (
          <div className="mt-3 grid gap-2 rounded-xl border border-gray-200 bg-white p-3 shadow-sm sm:grid-cols-4">
            <div><p className="text-xs text-gray-500">Guias filtradas</p><p className="text-lg font-bold text-gray-900">{filteredGuias.length.toLocaleString('pt-BR')}</p></div>
            <div><p className="text-xs text-gray-500">Informado</p><p className="text-lg font-bold text-blue-600">R$ {totalInformado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p></div>
            <div><p className="text-xs text-gray-500">Pago</p><p className="text-lg font-bold text-green-600">R$ {totalPago.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p></div>
            <div><p className="text-xs text-gray-500">Glosa</p><p className="text-lg font-bold text-red-600">R$ {totalGlosa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p></div>
          </div>
        )}
      </div>

      <ModalConfirmacao 
        isOpen={modalConfirmOpen} 
        onClose={() => setModalConfirmOpen(false)} 
        onConfirm={() => handleConciliarMultiplas(confirmAction)} 
        title="Confirmar Conciliação em Lote" 
        message={
          confirmAction === 'todas' ? `Conciliar todas as ${filteredGuias.length} guias da lista?` :
          confirmAction === 'sem_glosa' ? `Conciliar ${filteredGuias.filter(g => (g.valor_glosa_guia || 0) === 0).length} guias sem glosa?` :
          `Conciliar ${selectedGuias.size} guia(s) selecionada(s)?`
        } 
        loading={processing} 
      />
      
      <ModalBatchUpdate 
        isOpen={modalBatchOpen} 
        onClose={() => setModalBatchOpen(false)} 
        onConfirm={handleBatchStatusUpdate} 
        selectedCount={selectedGuias.size} 
        loading={processing} 
      />
      
      <ModalPagamento 
        isOpen={modalPagamentoOpen} 
        onClose={() => { setModalPagamentoOpen(false); setGuiaSelecionada(null) }} 
        onConfirm={handleConciliarGuia} 
        guia={guiaSelecionada} 
        loading={processing} 
      />
      
      <ModalRecursoGlosa 
        isOpen={modalRecursoOpen} 
        onClose={() => { setModalRecursoOpen(false); setGuiaSelecionada(null) }} 
        onConfirm={handleRegistrarRecurso} 
        guia={guiaSelecionada} 
        loading={processing} 
      />

      <ModalVisualizarDetalhes 
        isOpen={modalDetalhesOpen} 
        onClose={() => { 
          setModalDetalhesOpen(false)
          setGuiaSelecionada(null)
          carregarDados()
        }} 
        guia={guiaSelecionada} 
        recursosInfo={recursosInfo}
        onStatusChange={handleStatusChange}
        onRefresh={handleRefreshDados}
      />
    </div>
  )
}
