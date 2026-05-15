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
  Wallet, PiggyBank, Banknote, PercentCircle, Settings
} from 'lucide-react'

// =============================================
// COMPONENTE: StatusBadge
// =============================================
const StatusBadge = ({ status, valorGlosa, valorPago, valorInformado, possuiRecurso, quantidadeRecursos, statusRecurso }) => {
  // REGRA IMPORTANTE: PRIORIZAR O STATUS DO BANCO (status_conciliacao)
  // Só recalcular se o status do banco for nulo/indefinido ou se for 'pendente' com valores inconsistentes
  
  let finalStatus = status // Começa com o status do banco
  let tooltip = ''
  let valorLiquido = (valorInformado || 0) - (valorGlosa || 0)
  
  // Se o status do banco já está definido e não é 'pendente', usa ele diretamente
  // Isso garante que status alterados manualmente sejam respeitados
  if (status && status !== 'pendente') {
    // Usa o status do banco, mas adiciona tooltips informativos
    finalStatus = status
    
    if (status === 'com_glosa') {
      if (valorPago && valorPago > 0 && valorPago < valorLiquido) {
        tooltip = `⚠️ Status definido manualmente como "Com Glosa" - Pago: R$ ${valorPago.toLocaleString('pt-BR')} | Glosa: R$ ${valorGlosa.toLocaleString('pt-BR')}`
      } else if (valorPago && valorPago >= valorLiquido) {
        tooltip = `⚠️ Status definido manualmente como "Com Glosa" - Apesar de estar totalmente pago (R$ ${valorPago.toLocaleString('pt-BR')})`
      } else {
        tooltip = `⚠️ Status definido manualmente como "Com Glosa" - Valor da glosa: R$ ${valorGlosa.toLocaleString('pt-BR')}`
      }
    }
    else if (status === 'conciliada') {
      tooltip = `✅ Status definido manualmente como "Conciliada" - Pago: R$ ${valorPago.toLocaleString('pt-BR')}`
    }
    else if (status === 'cancelada') {
      tooltip = `✗ Status definido manualmente como "Cancelada"`
    }
    else if (status === 'em_recurso') {
      tooltip = `⚖️ Status definido manualmente como "Em Recurso" - Aguardando decisão`
    }
    else if (status === 'pendente') {
      tooltip = `⏳ Status definido manualmente como "Pendente"`
    }
  } 
  else {
    // Só recalcula automaticamente se o status do banco for 'pendente' ou nulo
    // Isso é para compatibilidade com dados antigos que não tinham status definido
    
    if ((valorGlosa && valorGlosa > 0) && (!valorPago || valorPago < valorLiquido)) {
      finalStatus = 'com_glosa'
      if (valorPago && valorPago > 0) {
        tooltip = `⚠️ Glosa parcial (automático) - Pago: R$ ${valorPago.toLocaleString('pt-BR')} | Glosa: R$ ${valorGlosa.toLocaleString('pt-BR')}`
      } else {
        tooltip = `⚠️ Guia com glosa (automático) - R$ ${valorGlosa.toLocaleString('pt-BR')}`
      }
    } 
    else if (valorPago && valorPago >= valorLiquido && valorLiquido > 0) {
      finalStatus = 'conciliada'
      tooltip = `✅ Guia conciliada (automático) - Pago: R$ ${valorPago.toLocaleString('pt-BR')}`
    }
    else if (possuiRecurso) {
      finalStatus = 'em_recurso'
      if (statusRecurso === 'deferido') {
        finalStatus = 'conciliada'
        tooltip = '✅ Recurso deferido - glosa cancelada'
      } else if (statusRecurso === 'parcialmente_deferido') {
        finalStatus = 'conciliada'
        tooltip = '⚠️ Recurso deferido parcialmente - glosa reduzida'
      } else if (statusRecurso === 'indeferido') {
        finalStatus = 'com_glosa'
        tooltip = '✗ Recurso indeferido - glosa mantida'
      } else {
        tooltip = '⏳ Aguardando decisão do recurso'
      }
    }
  }
  
  const styles = {
    pendente: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    com_glosa: 'bg-red-100 text-red-700 border-red-200',
    conciliada: 'bg-green-100 text-green-700 border-green-200',
    cancelada: 'bg-gray-100 text-gray-700 border-gray-200',
    em_recurso: 'bg-blue-100 text-blue-700 border-blue-200'
  }
  
  const labels = {
    pendente: 'Pendente',
    com_glosa: 'Com Glosa',
    conciliada: 'Conciliada',
    cancelada: 'Cancelada',
    em_recurso: 'Em Recurso'
  }
  
  const icons = {
    pendente: <Clock className="w-3 h-3" />,
    com_glosa: <AlertCircle className="w-3 h-3" />,
    conciliada: <CheckCircle className="w-3 h-3" />,
    cancelada: <XCircle className="w-3 h-3" />,
    em_recurso: <Scale className="w-3 h-3" />
  }
  
  return (
    <span 
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${styles[finalStatus] || 'bg-gray-100 text-gray-700 border-gray-200'}`}
      title={tooltip}
    >
      {icons[finalStatus]}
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
const ModalConfirmacao = ({ isOpen, onClose, onConfirm, title, message, loading }) => {
  if (!isOpen) return null
  
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4">
        <div className="p-4 border-b">
          <h3 className="font-bold text-lg">{title}</h3>
        </div>
        <div className="p-4">
          <p className="text-gray-600">{message}</p>
        </div>
        <div className="p-4 border-t bg-gray-50 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 border rounded-lg hover:bg-white text-sm">
            Cancelar
          </button>
          <button onClick={onConfirm} disabled={loading} className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm flex items-center gap-2">
            {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            Confirmar
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: ModalVisualizarDetalhes (CORRIGIDO - VERSÃO FINAL)
// =============================================
const ModalVisualizarDetalhes = ({ isOpen, onClose, guia, recursosInfo, onStatusChange, onRefresh }) => {
  const [editandoStatus, setEditandoStatus] = useState(false)
  const [novoStatus, setNovoStatus] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [mensagemErro, setMensagemErro] = useState('')
  const [statusAtual, setStatusAtual] = useState('')
  
  useEffect(() => {
    if (guia) {
      const valorInformado = Number(guia.valor_informado_guia) || 0
      const valorGlosa = Number(guia.valor_glosa_guia) || 0
      const valorPago = Number(guia.valor_pago_guia) || 0
      const valorLiquido = valorInformado - valorGlosa
      
      let statusCalculado = guia.status_conciliacao || 'pendente'
      
      if (valorGlosa > 0 && (valorPago === 0 || valorPago < valorLiquido)) {
        statusCalculado = 'com_glosa'
      } else if (valorPago >= valorLiquido && valorLiquido > 0) {
        statusCalculado = 'conciliada'
      }
      
      setStatusAtual(statusCalculado)
      setNovoStatus(statusCalculado)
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
    { value: 'com_glosa', label: 'Com Glosa', icon: <AlertCircle className="w-4 h-4" />, color: 'text-red-600', bgColor: 'bg-red-50' },
    { value: 'conciliada', label: 'Conciliada', icon: <CheckCircle className="w-4 h-4" />, color: 'text-green-600', bgColor: 'bg-green-50' },
    { value: 'cancelada', label: 'Cancelada', icon: <XCircle className="w-4 h-4" />, color: 'text-gray-600', bgColor: 'bg-gray-50' },
    { value: 'em_recurso', label: 'Em Recurso', icon: <Scale className="w-4 h-4" />, color: 'text-blue-600', bgColor: 'bg-blue-50' }
  ]
  
  const handleSalvarStatus = async () => {
    setSalvando(true)
    setMensagemErro('')
    
    try {
      // Chamar a função de atualização
      const resultado = await onStatusChange(guia.id, novoStatus)
      
      if (resultado && resultado.success) {
        setEditandoStatus(false)
        setStatusAtual(novoStatus)
        notify.success(`Status alterado para ${statusOptions.find(s => s.value === novoStatus)?.label}`)
        
        // Recarregar dados
        if (onRefresh) {
          await onRefresh()
        }
        
        // Fechar modal após 1 segundo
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
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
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
          {/* Status Section */}
          <div className="bg-gray-50 p-4 rounded-lg">
            <div className="flex items-center justify-between mb-3">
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
              <div className="flex items-center justify-between">
                <StatusBadge 
                  status={statusAtual}
                  valorGlosa={valorGlosa}
                  valorPago={valorPago}
                  valorInformado={valorInformado}
                  possuiRecurso={temRecurso}
                  quantidadeRecursos={temRecurso ? 1 : 0}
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
                <div className="grid grid-cols-2 gap-2">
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
                
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    onClick={() => {
                      setEditandoStatus(false)
                      setMensagemErro('')
                      setNovoStatus(statusAtual)
                    }}
                    className="px-3 py-1.5 text-sm border rounded-lg hover:bg-gray-50 transition-all"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={handleSalvarStatus}
                    disabled={salvando}
                    className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-1 transition-all disabled:opacity-50"
                  >
                    {salvando ? <Loader className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                    {salvando ? 'Salvando...' : 'Salvar'}
                  </button>
                </div>
              </div>
            )}
          </div>
          
          {/* Informações da Guia */}
          <div className="grid grid-cols-2 gap-4">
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
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-xs text-gray-500 mb-1">Data de Início</p>
              <p className="font-medium">{guia.data_inicio_fat ? new Date(guia.data_inicio_fat).toLocaleDateString('pt-BR') : '-'}</p>
            </div>
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-xs text-gray-500 mb-1">Data de Fim</p>
              <p className="font-medium">{guia.data_fim_fat ? new Date(guia.data_fim_fat).toLocaleDateString('pt-BR') : '-'}</p>
            </div>
          </div>
          
          {/* Valores Financeiros */}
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
          
          {/* Informações do Recurso */}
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
                {recurso.valor_deferido > 0 && (
                  <div className="flex justify-between text-green-600">
                    <span>Valor Deferido:</span>
                    <span className="font-medium">+ R$ {Number(recurso.valor_deferido).toLocaleString('pt-BR')}</span>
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
          
          {/* Datas de Registro */}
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
        
        <div className="p-4 border-t bg-gray-50 flex justify-end gap-2 sticky bottom-0">
          <button onClick={onClose} className="px-4 py-2 border rounded-lg hover:bg-white text-sm transition-all">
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
        .eq('metadata->>guia_id', guia.id)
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
  const valorPagoExistente = Number(guia.valor_pago_guia) || 0
  const valorLiquido = valorInformado - valorGlosa
  const valorMaximo = valorLiquido
  const isEditMode = editando || valorPagoExistente > 0
  
  const handleConfirm = () => {
    const valor = parseFloat(valorPago)
    
    if (isNaN(valor) || valor < 0) {
      alert('Informe um valor válido')
      return
    }
    
    if (valor > valorMaximo && valorMaximo > 0) {
      alert(`Valor não pode ser maior que R$ ${valorMaximo.toLocaleString('pt-BR')}`)
      return
    }
    
    const isPartial = valor < valorLiquido && valor > 0
    onConfirm(guia.id, valor, possuiRecurso, recursoInfo, isPartial, valorGlosa, valorInformado)
  }
  
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4">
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
              <span className="text-sm text-gray-600">Valor Informado:</span>
              <span className="font-bold">R$ {valorInformado.toLocaleString('pt-BR')}</span>
            </div>
            
            {valorGlosa > 0 && (
              <div className="flex justify-between mb-2">
                <span className="text-sm text-gray-600">Valor Glosa:</span>
                <span className="font-bold text-red-600">- R$ {valorGlosa.toLocaleString('pt-BR')}</span>
              </div>
            )}
            
            <div className="flex justify-between pt-2 border-t mt-2">
              <span className="text-sm text-gray-600">Valor Líquido:</span>
              <span className="font-bold text-blue-600">R$ {valorLiquido.toLocaleString('pt-BR')}</span>
            </div>
            
            {valorPagoExistente > 0 && !editando && (
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Valor já Conciliado:</span>
                <span className="font-bold text-green-600">R$ {valorPagoExistente.toLocaleString('pt-BR')}</span>
              </div>
            )}
            
            <div className="flex justify-between pt-2 border-t border-dashed">
              <span className="text-sm font-semibold text-gray-700">
                {isEditMode ? 'Novo Valor a Conciliar:' : 'Valor a Pagar:'}
              </span>
              <span className="text-xl font-bold text-green-600">
                R$ {(valorMaximo - (editando ? 0 : valorPagoExistente)).toLocaleString('pt-BR')}
              </span>
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-1">
              {isEditMode ? 'Novo Valor Conciliado (R$)' : 'Valor a Pagar (R$)'}
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              max={valorMaximo}
              value={valorPago}
              onChange={(e) => setValorPago(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg"
              placeholder={`Digite o valor (máx: R$ ${valorMaximo.toLocaleString('pt-BR')})`}
              autoFocus
            />
          </div>
        </div>
        
        <div className="p-4 border-t bg-gray-50 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 border rounded-lg hover:bg-white text-sm">
            Cancelar
          </button>
          <button onClick={handleConfirm} disabled={loading} className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm flex items-center gap-2">
            {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            {isEditMode ? 'Atualizar' : 'Registrar Pagamento'}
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
      alert('Informe um valor válido para o recurso')
      return
    }
    
    if (valor > valorGlosa) {
      alert(`Valor do recurso não pode ser maior que a glosa (R$ ${valorGlosa.toLocaleString('pt-BR')})`)
      return
    }
    
    if (!motivoRecurso.trim()) {
      alert('Informe o motivo do recurso')
      return
    }
    
    onConfirm(guia.id, valor, motivoRecurso, tipoRecurso, dataProtocolo, numeroProtocolo)
  }
  
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4">
        <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-purple-50 to-blue-50">
          <div>
            <h3 className="font-bold text-gray-900">Registrar Recurso de Glosa</h3>
            <p className="text-sm text-gray-600">Guia: {guia.numero_guia_prestador || guia.numero_guia_operadora}</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/50 rounded">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="p-4 space-y-4">
          <div className="bg-gray-50 p-3 rounded-lg">
            <div className="flex justify-between mb-2">
              <span className="text-sm text-gray-600">Valor Informado:</span>
              <span className="font-bold">R$ {valorInformado.toLocaleString('pt-BR')}</span>
            </div>
            <div className="flex justify-between mb-2">
              <span className="text-sm text-gray-600">Valor Glosa:</span>
              <span className="font-bold text-red-600">R$ {valorGlosa.toLocaleString('pt-BR')}</span>
            </div>
            <div className="flex justify-between pt-2 border-t">
              <span className="text-sm text-gray-600">Valor Líquido:</span>
              <span className="font-bold text-blue-600">
                R$ {(valorInformado - valorGlosa).toLocaleString('pt-BR')}
              </span>
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-1">Tipo do Recurso</label>
            <select
              value={tipoRecurso}
              onChange={(e) => setTipoRecurso(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg"
            >
              <option value="administrativo">Recurso Administrativo</option>
              <option value="judicial">Recurso Judicial</option>
              <option value="medico">Recurso Médico</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-1">Valor a Recorrer (R$)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              max={valorGlosa}
              value={valorRecurso}
              onChange={(e) => setValorRecurso(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg"
              placeholder="Valor da glosa a ser contestada"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-1">Data do Protocolo</label>
            <input
              type="date"
              value={dataProtocolo}
              onChange={(e) => setDataProtocolo(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-1">Número do Protocolo</label>
            <input
              type="text"
              value={numeroProtocolo}
              onChange={(e) => setNumeroProtocolo(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg"
              placeholder="Número do protocolo"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-1">Motivo do Recurso</label>
            <textarea
              value={motivoRecurso}
              onChange={(e) => setMotivoRecurso(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border rounded-lg"
              placeholder="Descreva o motivo do recurso..."
            />
          </div>
        </div>
        
        <div className="p-4 border-t bg-gray-50 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 border rounded-lg hover:bg-white text-sm">
            Cancelar
          </button>
          <button onClick={handleConfirm} disabled={loading} className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 text-sm flex items-center gap-2">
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
  const [modalPagamentoOpen, setModalPagamentoOpen] = useState(false)
  const [modalRecursoOpen, setModalRecursoOpen] = useState(false)
  const [modalDetalhesOpen, setModalDetalhesOpen] = useState(false)
  const [guiaSelecionada, setGuiaSelecionada] = useState(null)
  const [confirmAction, setConfirmAction] = useState(null)
  const [recursosInfo, setRecursosInfo] = useState({})
  const [stats, setStats] = useState({ total: 0, comGlosa: 0, conciliadas: 0, pendentes: 0, pagas: 0, emRecurso: 0, totalRecursos: 0 })

  useEffect(() => {
    carregarDados()
  }, [id])

  useEffect(() => {
    filtrarGuias()
  }, [guias, searchTerm, statusFilter])

  const carregarRecursosInfo = async (guiasList) => {
    try {
      const recursosMap = {}
      for (const guia of guiasList) {
        const { data: recurso } = await supabase
          .from('recursos')
          .select('*')
          .eq('metadata->>guia_id', guia.id)
          .maybeSingle()
        
        if (recurso) {
          recursosMap[guia.id] = recurso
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

      const { data: guiasData, error: guiasError } = await supabase
        .from('guias_tiss')
        .select('*')
        .eq('conciliacao_id', id)
        .order('created_at', { ascending: false })

      if (guiasError) throw guiasError
      
      const guiasList = guiasData || []
      setGuias(guiasList)
      setFilteredGuias(guiasList)
      setSelectedGuias(new Set())
      
      const recursosMap = await carregarRecursosInfo(guiasList)

      const total = guiasList.length
      const comGlosa = guiasList.filter(g => {
        const valorGlosa = Number(g.valor_glosa_guia) || 0
        const valorInformado = Number(g.valor_informado_guia) || 0
        const valorPago = Number(g.valor_pago_guia) || 0
        const valorLiquido = valorInformado - valorGlosa
        return valorGlosa > 0 && (valorPago === 0 || valorPago < valorLiquido)
      }).length
      
      const conciliadas = guiasList.filter(g => {
        const valorInformado = Number(g.valor_informado_guia) || 0
        const valorGlosa = Number(g.valor_glosa_guia) || 0
        const valorPago = Number(g.valor_pago_guia) || 0
        const valorLiquido = valorInformado - valorGlosa
        return valorPago >= valorLiquido && valorLiquido > 0
      }).length
      
      const pendentes = guiasList.filter(g => {
        const valorGlosa = Number(g.valor_glosa_guia) || 0
        const valorPago = Number(g.valor_pago_guia) || 0
        return valorGlosa === 0 && valorPago === 0
      }).length
      
      const pagas = guiasList.filter(g => (g.valor_pago_guia || 0) > 0).length
      const emRecurso = guiasList.filter(g => recursosMap[g.id] && g.status_recurso === 'pendente').length
      const totalRecursos = Object.keys(recursosMap).length

      setStats({ total, comGlosa, conciliadas, pendentes, pagas, emRecurso, totalRecursos })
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
      if (statusFilter === 'com_glosa') {
        filtered = filtered.filter(g => {
          const valorGlosa = Number(g.valor_glosa_guia) || 0
          const valorInformado = Number(g.valor_informado_guia) || 0
          const valorPago = Number(g.valor_pago_guia) || 0
          const valorLiquido = valorInformado - valorGlosa
          return valorGlosa > 0 && (valorPago === 0 || valorPago < valorLiquido)
        })
      } else if (statusFilter === 'em_recurso') {
        filtered = filtered.filter(g => recursosInfo[g.id] && g.status_recurso === 'pendente')
      } else if (statusFilter === 'conciliada') {
        filtered = filtered.filter(g => {
          const valorInformado = Number(g.valor_informado_guia) || 0
          const valorGlosa = Number(g.valor_glosa_guia) || 0
          const valorPago = Number(g.valor_pago_guia) || 0
          const valorLiquido = valorInformado - valorGlosa
          return valorPago >= valorLiquido && valorLiquido > 0
        })
      } else if (statusFilter === 'paga') {
        filtered = filtered.filter(g => (g.valor_pago_guia || 0) > 0)
      } else if (statusFilter === 'pendente') {
        filtered = filtered.filter(g => {
          const valorGlosa = Number(g.valor_glosa_guia) || 0
          const valorPago = Number(g.valor_pago_guia) || 0
          return valorGlosa === 0 && valorPago === 0 && !recursosInfo[g.id]
        })
      }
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
    if (selectedGuias.size === filteredGuias.length) {
      setSelectedGuias(new Set())
    } else {
      setSelectedGuias(new Set(filteredGuias.map(g => g.id)))
    }
  }

  const recalcularTotaisConciliacao = async () => {
    try {
      const { data: guiasData } = await supabase
        .from('guias_tiss')
        .select('*')
        .eq('conciliacao_id', id)
      
      if (!guiasData) return
      
      const totalPago = guiasData.reduce((sum, g) => sum + (g.valor_pago_guia || 0), 0)
      const totalGlosa = guiasData.reduce((sum, g) => sum + (g.valor_glosa_guia || 0), 0)
      const totalCobrado = guiasData.reduce((sum, g) => sum + (g.valor_informado_guia || 0), 0)
      
      let statusConciliacao = 'pendente'
      if (totalPago >= totalCobrado && totalCobrado > 0) {
        statusConciliacao = 'conciliada'
      } else if (totalGlosa > 0) {
        statusConciliacao = 'processada'
      }
      
      await supabase
        .from('conciliacoes')
        .update({
          valor_pago: totalPago,
          valor_glosa: totalGlosa,
          status: statusConciliacao,
          updated_at: new Date()
        })
        .eq('id', id)
    } catch (error) {
      console.error('Erro ao recalcular totais:', error)
    }
  }

  // FUNÇÃO CORRIGIDA - AGORA FUNCIONA!
  const handleStatusChange = async (guiaId, novoStatus) => {
    console.log('🔧 Iniciando alteração de status:', { guiaId, novoStatus })
    
    try {
      // 1. Buscar a guia atual
      const { data: guiaAtual, error: fetchError } = await supabase
        .from('guias_tiss')
        .select('*')
        .eq('id', guiaId)
        .single()
      
      if (fetchError) {
        console.error('❌ Erro ao buscar guia:', fetchError)
        return { success: false, error: fetchError.message }
      }
      
      if (!guiaAtual) {
        console.error('❌ Guia não encontrada')
        return { success: false, error: 'Guia não encontrada' }
      }
      
      console.log('📋 Guia encontrada:', guiaAtual.id, 'Status atual:', guiaAtual.status_conciliacao)
      
      // 2. Preparar dados para atualização
      const updateData = {
        status_conciliacao: novoStatus,
        updated_at: new Date().toISOString()
      }
      
      // 3. Validações específicas
      if (novoStatus === 'com_glosa') {
        const valorGlosa = Number(guiaAtual.valor_glosa_guia) || 0
        if (valorGlosa === 0) {
          const errorMsg = 'Não é possível marcar como "Com Glosa" pois não há glosa registrada'
          console.error('❌', errorMsg)
          return { success: false, error: errorMsg }
        }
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
      
      if (novoStatus === 'em_recurso') {
        const { data: recursoExistente } = await supabase
          .from('recursos')
          .select('id')
          .eq('metadata->>guia_id', guiaId)
          .maybeSingle()
        
        if (!recursoExistente) {
          const errorMsg = 'Para marcar como "Em Recurso", primeiro registre um recurso'
          console.error('❌', errorMsg)
          return { success: false, error: errorMsg }
        }
        
        updateData.status_recurso = 'pendente'
      }
      
      console.log('📝 Dados para atualização:', updateData)
      
      // 4. Executar a atualização
      const { error: updateError } = await supabase
        .from('guias_tiss')
        .update(updateData)
        .eq('id', guiaId)
      
      if (updateError) {
        console.error('❌ Erro ao atualizar:', updateError)
        return { success: false, error: updateError.message }
      }
      
      console.log('✅ Status atualizado com sucesso!')
      
      // 5. Recalcular totais da conciliação
      await recalcularTotaisConciliacao()
      
      // 6. Recarregar os dados
      await carregarDados()
      
      return { success: true }
      
    } catch (error) {
      console.error('❌ Erro inesperado:', error)
      return { success: false, error: error.message }
    }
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
      const valorLiquido = valorInformadoNum - valorGlosaNum
      
      let updateData = {
        updated_at: new Date(),
        valor_pago_guia: valorPago
      }
      
      if (possuiRecurso && recursoInfo && recursoInfo.status !== 'aberto') {
        const recursoDeferido = recursoInfo.status === 'deferido'
        const recursoParcial = recursoInfo.status === 'parcialmente_deferido'
        const recursoIndeferido = recursoInfo.status === 'indeferido'
        const valorDeferido = Number(recursoInfo.valor_deferido) || 0
        
        if (!guia.valor_glosa_original || guia.valor_glosa_original === 0) {
          updateData.valor_glosa_original = valorGlosaNum
        }
        
        if (recursoDeferido) {
          updateData.valor_glosa_guia = 0
          updateData.valor_pago_guia = valorInformadoNum
          updateData.status_conciliacao = 'conciliada'
          updateData.valor_recurso_deferido = valorInformadoNum
          updateData.status_recurso = 'deferido'
          updateData.data_decisao_recurso = new Date().toISOString().split('T')[0]
          notify.success(`✅ Recurso deferido! Glosa zerada.`)
        } 
        else if (recursoParcial && valorDeferido > 0) {
          const novoValorGlosa = Math.max(0, valorGlosaNum - valorDeferido)
          const novoValorLiquido = valorInformadoNum - novoValorGlosa
          updateData.valor_glosa_guia = novoValorGlosa
          updateData.valor_pago_guia = Math.min(valorPago, novoValorLiquido)
          updateData.status_conciliacao = updateData.valor_pago_guia >= novoValorLiquido ? 'conciliada' : 'com_glosa'
          updateData.valor_recurso_deferido = valorDeferido
          updateData.status_recurso = 'parcialmente_deferido'
          updateData.data_decisao_recurso = new Date().toISOString().split('T')[0]
          notify.success(`⚠️ Recurso deferido parcialmente!`)
        }
        else if (recursoIndeferido) {
          updateData.valor_glosa_guia = guia.valor_glosa_original || valorGlosaNum
          updateData.valor_pago_guia = valorPago
          updateData.status_conciliacao = valorPago >= (valorInformadoNum - updateData.valor_glosa_guia) ? 'conciliada' : 'com_glosa'
          updateData.valor_recurso_deferido = 0
          updateData.status_recurso = 'indeferido'
          updateData.data_decisao_recurso = new Date().toISOString().split('T')[0]
          notify.warning('✗ Recurso indeferido! Glosa mantida.')
        }
      } 
      else if (valorPago > 0) {
        updateData.valor_glosa_guia = valorGlosaNum
        
        const pagamentoTotal = valorPago >= valorLiquido
        
        if (valorGlosaNum > 0 && !pagamentoTotal) {
          updateData.status_conciliacao = 'com_glosa'
          notify.warning(`⚠️ Glosa parcial - Pago: R$ ${valorPago.toLocaleString('pt-BR')}`)
        } else if (pagamentoTotal) {
          updateData.status_conciliacao = 'conciliada'
          notify.success(`✅ Guia conciliada com sucesso!`)
        } else if (valorGlosaNum === 0) {
          updateData.status_conciliacao = valorPago >= valorInformadoNum ? 'conciliada' : 'pendente'
          notify.success(`💰 Pagamento registrado!`)
        } else {
          updateData.status_conciliacao = 'com_glosa'
          notify.info(`💳 Pagamento parcial registrado!`)
        }
        
        updateData.data_pagamento = valorPago > 0 ? new Date().toISOString().split('T')[0] : null
        
        if (valorGlosaNum > 0 && !guia.valor_glosa_original) {
          updateData.valor_glosa_original = valorGlosaNum
        }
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
          guia_id: guiaId,
          valor_solicitado: valorRecurso,
          motivo: motivoRecurso,
          tipo: tipoRecurso,
          data_protocolo: dataProtocolo,
          numero_protocolo: numeroProtocolo,
          status: 'aberto',
          metadata: {
            guia_id: guiaId,
            numero_guia: guia.numero_guia_prestador,
            valor_original_glosa: guia.valor_glosa_guia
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
          data_recurso_protocolo: dataProtocolo,
          numero_recurso_protocolo: numeroProtocolo,
          motivo_recurso: motivoRecurso,
          valor_recurso_solicitado: valorRecurso,
          updated_at: new Date()
        })
        .eq('id', guiaId)
      
      await recalcularTotaisConciliacao()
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
    
    if (!confirm(`Deseja conciliar ${idsParaConciliar.length} guia(s) com o valor líquido?`)) {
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
    const headers = ['Guia Prestador', 'Guia Operadora', 'Senha', 'Carteira', 'Data Início', 'Valor Informado', 'Valor Pago', 'Valor Glosa Original', 'Valor Glosa Atual', 'Valor Líquido', 'Saldo Pendente', 'Status']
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
        ((valorLiquido).toFixed(2)),
        ((saldoPendente).toFixed(2)),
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

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b px-4 py-3">
        <div className="flex items-center gap-3 mb-2">
          <Link to={`/conciliacao/glosas/${id}`} className="p-1.5 hover:bg-gray-100 rounded-lg">
            <ArrowLeft className="w-5 h-5 text-gray-600" />
          </Link>
          <div>
            <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <FileCode className="w-5 h-5 text-blue-600" />
              Guias da Conciliação
            </h1>
            <p className="text-sm text-gray-600">
              {conciliacao?.numero_lote} • {conciliacao?.unidades?.nome} • {conciliacao?.convenios?.nome}
            </p>
          </div>
        </div>
        
        <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t">
          <button onClick={() => { setConfirmAction('todas'); setModalConfirmOpen(true) }} className="px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm flex items-center gap-1.5">
            <CheckCircle className="w-4 h-4" /> Conciliar Todas
          </button>
          
          <button onClick={() => { setConfirmAction('sem_glosa'); setModalConfirmOpen(true) }} className="px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm flex items-center gap-1.5">
            <CheckSquare className="w-4 h-4" /> Conciliar sem Glosa
          </button>
          
          {selectedGuias.size > 0 && (
            <button onClick={() => { setConfirmAction('selecionadas'); setModalConfirmOpen(true) }} className="px-3 py-1.5 bg-purple-600 text-white rounded-lg hover:bg-purple-700 text-sm flex items-center gap-1.5">
              <CheckSquare className="w-4 h-4" /> Conciliar Selecionadas ({selectedGuias.size})
            </button>
          )}
        </div>
        
        <div className="grid grid-cols-5 gap-3 mt-3 pt-3 border-t">
          <div><p className="text-xs text-gray-500">Total Guias</p><p className="text-lg font-bold">{stats.total}</p></div>
          <div><p className="text-xs text-gray-500">Com Glosa</p><p className="text-lg font-bold text-red-600">{stats.comGlosa}</p></div>
          <div><p className="text-xs text-gray-500">Conciliadas</p><p className="text-lg font-bold text-green-600">{stats.conciliadas}</p></div>
          <div><p className="text-xs text-gray-500">Em Recurso</p><p className="text-lg font-bold text-blue-600">{stats.emRecurso}</p></div>
          <div><p className="text-xs text-gray-500">Pendentes</p><p className="text-lg font-bold text-yellow-600">{stats.pendentes}</p></div>
        </div>
      </div>

      <div className="p-4">
        <div className="bg-white rounded-lg shadow-sm p-3 mb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[250px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input type="text" placeholder="Buscar por guia, senha ou carteira..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-9 pr-3 py-1.5 border rounded-lg text-sm" />
            </div>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-1.5 border rounded-lg text-sm bg-white">
              <option value="todas">Todas</option>
              <option value="pendente">Pendentes</option>
              <option value="com_glosa">Com Glosa</option>
              <option value="em_recurso">Em Recurso</option>
              <option value="conciliada">Conciliadas</option>
              <option value="paga">Pagas</option>
            </select>
            <button onClick={carregarDados} className="p-2 border rounded-lg hover:bg-gray-50"><RefreshCw className="w-4 h-4" /></button>
            <button onClick={handleExport} className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm flex items-center gap-1.5"><Download className="w-4 h-4" /> Exportar</button>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="w-10 py-3 px-3 text-center">
                    <button onClick={handleSelectAll} className="p-1">
                      {selectedGuias.size === filteredGuias.length && filteredGuias.length > 0 ? 
                        <CheckSquare className="w-4 h-4 text-blue-600" /> : 
                        <Square className="w-4 h-4 text-gray-400" />
                      }
                    </button>
                  </th>
                  <th className="text-left py-3 px-3 text-xs font-medium text-gray-500">Guia Prestador</th>
                  <th className="text-left py-3 px-3 text-xs font-medium text-gray-500">Guia Operadora</th>
                  <th className="text-right py-3 px-3 text-xs font-medium text-gray-500">Valor Informado</th>
                  <th className="text-right py-3 px-3 text-xs font-medium text-gray-500">Valor Pago</th>
                  <th className="text-right py-3 px-3 text-xs font-medium text-gray-500">Valor Glosa</th>
                  <th className="text-right py-3 px-3 text-xs font-medium text-gray-500">Valor Líquido</th>
                  <th className="text-center py-3 px-3 text-xs font-medium text-gray-500">Status</th>
                  <th className="text-center py-3 px-3 text-xs font-medium text-gray-500">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredGuias.length === 0 ? (
                  <tr><td colSpan="9" className="text-center py-8 text-gray-500">Nenhuma guia encontrada</td></tr>
                ) : (
                  filteredGuias.map((guia) => {
                    const temRecurso = !!recursosInfo[guia.id]
                    const valorInformado = Number(guia.valor_informado_guia) || 0
                    const valorGlosa = Number(guia.valor_glosa_guia) || 0
                    const valorPago = Number(guia.valor_pago_guia) || 0
                    const valorLiquido = valorInformado - valorGlosa
                    
                    return (
                      <tr key={guia.id} className="hover:bg-gray-50">
                        <td className="py-3 px-3 text-center">
                          <button onClick={() => handleSelectGuia(guia.id)} className="p-1">
                            {selectedGuias.has(guia.id) ? 
                              <CheckSquare className="w-4 h-4 text-blue-600" /> : 
                              <Square className="w-4 h-4 text-gray-400" />
                            }
                          </button>
                        </td>
                        <td className="py-3 px-3 text-sm font-mono">{guia.numero_guia_prestador || '-'}</td>
                        <td className="py-3 px-3 text-sm">{guia.numero_guia_operadora || '-'}</td>
                        <td className="py-3 px-3 text-sm text-right">R$ {valorInformado.toLocaleString('pt-BR')}</td>
                        <td className="py-3 px-3 text-sm text-right">
                          <span className={valorPago > 0 ? 'text-green-600 font-bold' : ''}>
                            R$ {valorPago.toLocaleString('pt-BR')}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-sm text-right">
                          <span className={valorGlosa > 0 ? 'text-red-600 font-medium' : ''}>
                            R$ {valorGlosa.toLocaleString('pt-BR')}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-sm text-right font-medium text-blue-600">
                          R$ {valorLiquido.toLocaleString('pt-BR')}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <StatusBadge 
                            status={guia.status_conciliacao}
                            valorGlosa={valorGlosa}
                            valorPago={valorPago}
                            valorInformado={valorInformado}
                            possuiRecurso={temRecurso}
                            quantidadeRecursos={temRecurso ? 1 : 0}
                            statusRecurso={guia.status_recurso}
                          />
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button 
                              onClick={() => { setGuiaSelecionada(guia); setModalDetalhesOpen(true) }} 
                              className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-all"
                              title="Visualizar detalhes"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            
                            <button 
                              onClick={() => { setGuiaSelecionada(guia); setModalPagamentoOpen(true) }} 
                              className="p-1.5 text-green-600 hover:bg-green-50 rounded transition-all"
                              title={valorPago > 0 ? "Editar conciliação" : "Registrar pagamento"}
                            >
                              {valorPago > 0 ? <Edit3 className="w-4 h-4" /> : <DollarSign className="w-4 h-4" />}
                            </button>
                            
                            {valorGlosa > 0 && !temRecurso && guia.status_recurso !== 'deferido' && (
                              <button 
                                onClick={() => { setGuiaSelecionada(guia); setModalRecursoOpen(true) }} 
                                className="p-1.5 text-purple-600 hover:bg-purple-50 rounded transition-all"
                                title="Registrar recurso"
                              >
                                <Flag className="w-4 h-4" />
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
                    <td colSpan="3" className="py-3 px-3 text-right font-bold">TOTAIS:</td>
                    <td className="py-3 px-3 text-right font-bold text-blue-600">R$ {totalInformado.toLocaleString('pt-BR')}</td>
                    <td className="py-3 px-3 text-right font-bold text-green-600">R$ {totalPago.toLocaleString('pt-BR')}</td>
                    <td className="py-3 px-3 text-right font-bold text-red-600">R$ {totalGlosa.toLocaleString('pt-BR')}</td>
                    <td className="py-3 px-3 text-right font-bold text-blue-600">R$ {(totalInformado - totalGlosa).toLocaleString('pt-BR')}</td>
                    <td colSpan="2"></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>

      <ModalConfirmacao 
        isOpen={modalConfirmOpen} 
        onClose={() => setModalConfirmOpen(false)} 
        onConfirm={() => handleConciliarMultiplas(confirmAction)} 
        title="Confirmar Conciliação" 
        message={
          confirmAction === 'todas' ? `Conciliar todas as ${filteredGuias.length} guias da lista?` :
          confirmAction === 'sem_glosa' ? `Conciliar ${filteredGuias.filter(g => (g.valor_glosa_guia || 0) === 0).length} guias sem glosa?` :
          `Conciliar ${selectedGuias.size} guia(s) selecionada(s)?`
        } 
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
