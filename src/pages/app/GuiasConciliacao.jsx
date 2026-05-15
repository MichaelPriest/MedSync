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
  HandCoins, // Substitui Handshake
  FileWarning // Alternativa
} from 'lucide-react'

// =============================================
// COMPONENTE: StatusBadge - COM NOVO STATUS "CONCILIADA COM GLOSA"
// =============================================
const StatusBadge = ({ status, possuiRecurso, statusRecurso }) => {
  // USA EXATAMENTE O STATUS DO BANCO DE DADOS
  let finalStatus = status || 'pendente'
  let tooltip = ''
  
  // Adiciona tooltips baseados no status do banco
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
  
  // Se tem recurso pendente, ajusta o tooltip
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
    conciliada_parcial: <FileWarning className="w-3 h-3" />,
    cancelada: <XCircle className="w-3 h-3" />,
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
  
  // Determina se é conciliação parcial com glosa
  const isConciliadaParcial = valorPago > 0 && valorGlosa > 0 && valorPago < valorInformado
  
  const statusOptions = [
    { value: 'pendente', label: 'Pendente', icon: <Clock className="w-4 h-4" />, color: 'text-yellow-600', bgColor: 'bg-yellow-50' },
    { value: 'com_glosa', label: 'Com Glosa (0% pago)', icon: <AlertCircle className="w-4 h-4" />, color: 'text-red-600', bgColor: 'bg-red-50' },
    { value: 'conciliada_parcial', label: 'Conciliada com Glosa (parcial)', icon: <Handshake className="w-4 h-4" />, color: 'text-blue-600', bgColor: 'bg-blue-50' },
    { value: 'conciliada', label: 'Conciliada Total (100% pago)', icon: <CheckCircle className="w-4 h-4" />, color: 'text-green-600', bgColor: 'bg-green-50' },
    { value: 'cancelada', label: 'Cancelada', icon: <XCircle className="w-4 h-4" />, color: 'text-gray-600', bgColor: 'bg-gray-50' },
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
                
                {isConciliadaParcial && (
                  <div className="bg-blue-50 p-2 rounded-lg text-xs text-blue-700">
                    <Info className="w-3 h-3 inline mr-1" />
                    💡 Esta guia tem pagamento parcial (R$ {valorPago.toLocaleString('pt-BR')}) e glosa (R$ {valorGlosa.toLocaleString('pt-BR')}). 
                    Recomendado status: "Conciliada com Glosa"
                  </div>
                )}
                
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
              
              {valorGlosa > 0 && (
                <div className="flex justify-between">
                  <span className="text-gray-600">Valor Glosa:</span>
                  <span className="font-medium text-red-600">- R$ {valorGlosa.toLocaleString('pt-BR')}</span>
                </div>
              )}
              
              <div className="flex justify-between">
                <span className="text-gray-600">Valor Líquido Esperado:</span>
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
              
              {/* Resumo da situação */}
              <div className="mt-3 pt-3 border-t border-dashed">
                <h5 className="text-sm font-medium text-gray-700 mb-2">📊 Resumo da Situação:</h5>
                {valorPago === 0 && valorGlosa > 0 && (
                  <p className="text-sm text-red-600">❌ Nada foi pago. Há uma glosa de R$ {valorGlosa.toLocaleString('pt-BR')}</p>
                )}
                {valorPago > 0 && valorGlosa === 0 && valorPago < valorInformado && (
                  <p className="text-sm text-yellow-600">⚠️ Pagamento parcial de R$ {valorPago.toLocaleString('pt-BR')}. Faltam R$ {(valorInformado - valorPago).toLocaleString('pt-BR')}</p>
                )}
                {valorPago > 0 && valorGlosa > 0 && valorPago < valorInformado && (
                  <p className="text-sm text-blue-600">🤝 Conciliação parcial com glosa. Pago: R$ {valorPago.toLocaleString('pt-BR')} | Glosa: R$ {valorGlosa.toLocaleString('pt-BR')}</p>
                )}
                {valorPago >= valorInformado && (
                  <p className="text-sm text-green-600">✅ Totalmente conciliado! Valor integral pago.</p>
                )}
                {valorPago >= valorLiquido && valorLiquido > 0 && valorGlosa > 0 && (
                  <p className="text-sm text-green-600">✅ Conciliação total realizada! O valor líquido foi pago integralmente.</p>
                )}
              </div>
              
              {valorPago > 0 && valorLiquido > 0 && (
                <div className="mt-2">
                  <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-green-500 rounded-full transition-all"
                      style={{ width: `${(valorPago / valorLiquido) * 100}%` }}
                    ></div>
                  </div>
                  <p className="text-xs text-gray-500 mt-1 text-center">
                    {((valorPago / valorLiquido) * 100).toFixed(1)}% do valor líquido pago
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
              </div>
            </div>
          )}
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
          
          {valorGlosa > 0 && (
            <div className="bg-yellow-50 p-3 rounded-lg">
              <p className="text-xs text-yellow-700">
                ⚠️ Esta guia possui glosa. O valor a pagar é o valor líquido (informado - glosa).
              </p>
            </div>
          )}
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
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-1">Motivo do Recurso</label>
            <textarea
              value={motivoRecurso}
              onChange={(e) => setMotivoRecurso(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border rounded-lg"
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
      
      // Estatísticas baseadas no status do banco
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

    // Filtro baseado no status do banco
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

  // Função para determinar o status correto baseado nos valores
  const determinarStatus = (valorInformado, valorPago, valorGlosa) => {
    if (valorPago === 0 && valorGlosa > 0) {
      return 'com_glosa' // Nada pago, tem glosa
    } else if (valorPago >= valorInformado) {
      return 'conciliada' // Pagou tudo (ou mais)
    } else if (valorPago > 0 && valorGlosa > 0 && valorPago < valorInformado) {
      return 'conciliada_parcial' // Pagou parte, tem glosa
    } else if (valorPago > 0 && valorPago < valorInformado && valorGlosa === 0) {
      return 'pendente' // Pagou parte, sem glosa - ainda pendente
    } else if (valorGlosa > 0 && valorPago === 0) {
      return 'com_glosa' // Tem glosa e nada pago
    } else {
      return 'pendente' // Padrão
    }
  }

  // Função para alterar status manualmente
  const handleStatusChange = async (guiaId, novoStatus) => {
    console.log('Alterando status da guia:', guiaId, 'para:', novoStatus)
    
    try {
      const { data: guiaAtual, error: fetchError } = await supabase
        .from('guias_tiss')
        .select('*')
        .eq('id', guiaId)
        .single()
      
      if (fetchError) {
        console.error('Erro ao buscar guia:', fetchError)
        return { success: false, error: fetchError.message }
      }
      
      if (!guiaAtual) {
        return { success: false, error: 'Guia não encontrada' }
      }
      
      const updateData = {
        status_conciliacao: novoStatus,
        updated_at: new Date().toISOString()
      }
      
      // Se for conciliada total, garantir que o valor pago está correto
      if (novoStatus === 'conciliada') {
        const valorInformado = Number(guiaAtual.valor_informado_guia) || 0
        const valorGlosa = Number(guiaAtual.valor_glosa_guia) || 0
        const valorLiquido = valorInformado - valorGlosa
        
        if (valorLiquido > 0) {
          updateData.valor_pago_guia = valorLiquido
          updateData.data_pagamento = new Date().toISOString().split('T')[0]
        }
      }
      
      // Se for conciliada parcial com glosa
      if (novoStatus === 'conciliada_parcial') {
        const valorInformado = Number(guiaAtual.valor_informado_guia) || 0
        const valorGlosa = Number(guiaAtual.valor_glosa_guia) || 0
        
        // Se não tem glosa, não pode ser conciliada_parcial
        if (valorGlosa === 0) {
          return { success: false, error: 'Para "Conciliada com Glosa" é necessário ter uma glosa registrada' }
        }
        
        // Se já tem valor pago, mantém; senão, sugere um valor
        if (!guiaAtual.valor_pago_guia || guiaAtual.valor_pago_guia === 0) {
          const valorSugerido = valorInformado - valorGlosa
          updateData.valor_pago_guia = valorSugerido
          updateData.data_pagamento = new Date().toISOString().split('T')[0]
        }
      }
      
      // Se for com glosa, garantir que não tem pagamento
      if (novoStatus === 'com_glosa') {
        const valorGlosa = Number(guiaAtual.valor_glosa_guia) || 0
        if (valorGlosa === 0) {
          return { success: false, error: 'Não é possível marcar como "Com Glosa" pois não há glosa registrada' }
        }
        updateData.valor_pago_guia = 0
        updateData.data_pagamento = null
      }
      
      console.log('Atualizando com dados:', updateData)
      
      const { error: updateError } = await supabase
        .from('guias_tiss')
        .update(updateData)
        .eq('id', guiaId)
      
      if (updateError) {
        console.error('Erro ao atualizar:', updateError)
        return { success: false, error: updateError.message }
      }
      
      await recalcularTotaisConciliacao()
      await carregarDados()
      
      console.log('Status alterado com sucesso!')
      return { success: true }
      
    } catch (error) {
      console.error('Erro inesperado:', error)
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
      
      // Determinar o status baseado nos valores
      let novoStatus = determinarStatus(valorInformadoNum, valorPago, valorGlosaNum)
      
      // Se tem recurso e está decidido, ajusta
      if (possuiRecurso && recursoInfo && recursoInfo.status !== 'aberto') {
        if (recursoInfo.status === 'deferido') {
          novoStatus = 'conciliada'
          valorPago = valorInformadoNum
        } else if (recursoInfo.status === 'parcialmente_deferido') {
          const novoValorGlosa = Math.max(0, valorGlosaNum - (recursoInfo.valor_deferido || 0))
          if (novoValorGlosa === 0) {
            novoStatus = 'conciliada'
          } else if (valorPago > 0 && valorPago < valorInformadoNum) {
            novoStatus = 'conciliada_parcial'
          } else {
            novoStatus = 'com_glosa'
          }
        } else if (recursoInfo.status === 'indeferido') {
          novoStatus = 'com_glosa'
          valorPago = 0
        }
      }
      
      const updateData = {
        updated_at: new Date(),
        valor_pago_guia: valorPago,
        status_conciliacao: novoStatus,
        data_pagamento: valorPago > 0 ? new Date().toISOString().split('T')[0] : null
      }
      
      // Salvar glosa original se necessário
      if (valorGlosaNum > 0 && !guia.valor_glosa_original) {
        updateData.valor_glosa_original = valorGlosaNum
      }
      
      // Se tem recurso e foi decidido
      if (possuiRecurso && recursoInfo && recursoInfo.status !== 'aberto') {
        if (recursoInfo.status === 'deferido') {
          updateData.valor_glosa_guia = 0
          updateData.valor_recurso_deferido = valorInformadoNum
          updateData.status_recurso = 'deferido'
          updateData.data_decisao_recurso = new Date().toISOString().split('T')[0]
        } else if (recursoInfo.status === 'parcialmente_deferido') {
          const novoValorGlosa = Math.max(0, valorGlosaNum - (recursoInfo.valor_deferido || 0))
          updateData.valor_glosa_guia = novoValorGlosa
          updateData.valor_recurso_deferido = recursoInfo.valor_deferido
          updateData.status_recurso = 'parcialmente_deferido'
          updateData.data_decisao_recurso = new Date().toISOString().split('T')[0]
        } else if (recursoInfo.status === 'indeferido') {
          updateData.valor_glosa_guia = guia.valor_glosa_original || valorGlosaNum
          updateData.valor_recurso_deferido = 0
          updateData.status_recurso = 'indeferido'
          updateData.data_decisao_recurso = new Date().toISOString().split('T')[0]
        }
      }
      
      const { error } = await supabase
        .from('guias_tiss')
        .update(updateData)
        .eq('id', guiaId)
      
      if (error) throw error
      
      // Se o recurso estava em aberto e foi pago, atualizar o recurso
      if (possuiRecurso && recursoInfo && recursoInfo.status === 'aberto' && valorPago > 0) {
        const valorSolicitado = Number(recursoInfo.valor_solicitado) || 0
        const novoStatusRecurso = valorPago >= valorSolicitado ? 'deferido' : 'parcialmente_deferido'
        
        await supabase
          .from('recursos')
          .update({
            valor_deferido: valorPago,
            status: novoStatusRecurso,
            data_resposta: new Date().toISOString().split('T')[0],
            updated_at: new Date()
          })
          .eq('id', recursoInfo.id)
      }
      
      await recalcularTotaisConciliacao()
      await carregarDados()
      
      setModalPagamentoOpen(false)
      setGuiaSelecionada(null)
      
      // Mensagem de feedback
      if (novoStatus === 'conciliada') {
        notify.success(`✅ Guia conciliada com sucesso!`)
      } else if (novoStatus === 'conciliada_parcial') {
        notify.success(`🤝 Conciliação parcial com glosa registrada! Pago: R$ ${valorPago.toLocaleString('pt-BR')} | Glosa: R$ ${valorGlosaNum.toLocaleString('pt-BR')}`)
      } else if (novoStatus === 'com_glosa') {
        notify.warning(`⚠️ Glosa registrada. Nenhum valor foi pago.`)
      } else {
        notify.success(`💰 Operação realizada com sucesso!`)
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
      
      // Inserir o recurso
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
      
      // Atualizar a guia para status "em_recurso"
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
      idsParaConciliar = filteredGuias.filter(g => (g.valor_glosa_guia || 0) === 0 && !recursosInfo[g.id]).map(g => g.id)
    } else if (tipo === 'selecionadas') {
      idsParaConciliar = Array.from(selectedGuias)
    }
    
    if (idsParaConciliar.length === 0) {
      notify.error('Nenhuma guia selecionada para conciliar')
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
        
        // Determinar o status
        let status = determinarStatus(valorInformado, valorPago, valorGlosa)
        if (temRecurso && status !== 'conciliada') {
          status = 'em_recurso'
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
    const headers = ['Guia Prestador', 'Guia Operadora', 'Senha', 'Carteira', 'Valor Informado', 'Valor Pago', 'Valor Glosa', 'Status', 'Status Recurso', 'Data Atualização']
    const rows = filteredGuias.map(g => [
      g.numero_guia_prestador || '',
      g.numero_guia_operadora || '',
      g.senha || '',
      g.numero_carteira || '',
      ((g.valor_informado_guia || 0).toFixed(2)),
      ((g.valor_pago_guia || 0).toFixed(2)),
      ((g.valor_glosa_guia || 0).toFixed(2)),
      g.status_conciliacao || 'pendente',
      g.status_recurso || '-',
      g.updated_at ? new Date(g.updated_at).toLocaleString() : ''
    ])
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
        
        {/* Cards de estatísticas */}
        <div className="grid grid-cols-6 gap-3 mt-3 pt-3 border-t">
          <div className="bg-blue-50 rounded-lg p-2 text-center">
            <p className="text-xs text-gray-500">Total</p>
            <p className="text-lg font-bold text-blue-600">{stats.total}</p>
          </div>
          <div className="bg-red-50 rounded-lg p-2 text-center">
            <p className="text-xs text-gray-500">Com Glosa</p>
            <p className="text-lg font-bold text-red-600">{stats.comGlosa}</p>
          </div>
          <div className="bg-green-50 rounded-lg p-2 text-center">
            <p className="text-xs text-gray-500">Conciliadas Total</p>
            <p className="text-lg font-bold text-green-600">{stats.conciliadas}</p>
          </div>
          <div className="bg-blue-100 rounded-lg p-2 text-center">
            <p className="text-xs text-gray-500">Conciliada c/ Glosa</p>
            <p className="text-lg font-bold text-blue-600">{stats.conciliadasParciais}</p>
          </div>
          <div className="bg-purple-50 rounded-lg p-2 text-center">
            <p className="text-xs text-gray-500">Em Recurso</p>
            <p className="text-lg font-bold text-purple-600">{stats.emRecurso}</p>
          </div>
          <div className="bg-yellow-50 rounded-lg p-2 text-center">
            <p className="text-xs text-gray-500">Pendentes</p>
            <p className="text-lg font-bold text-yellow-600">{stats.pendentes}</p>
          </div>
        </div>
      </div>

      <div className="p-4">
        {/* Filtros */}
        <div className="bg-white rounded-lg shadow-sm p-3 mb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[250px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input 
                type="text" 
                placeholder="Buscar por guia, senha ou carteira..." 
                value={searchTerm} 
                onChange={(e) => setSearchTerm(e.target.value)} 
                className="w-full pl-9 pr-3 py-1.5 border rounded-lg text-sm" 
              />
            </div>
            <select 
              value={statusFilter} 
              onChange={(e) => setStatusFilter(e.target.value)} 
              className="px-3 py-1.5 border rounded-lg text-sm bg-white"
            >
              <option value="todas">📋 Todos os Status</option>
              <option value="pendente">⏳ Pendente</option>
              <option value="com_glosa">⚠️ Com Glosa</option>
              <option value="conciliada_parcial">🤝 Conciliada com Glosa</option>
              <option value="conciliada">✅ Conciliada Total</option>
              <option value="em_recurso">⚖️ Em Recurso</option>
              <option value="cancelada">✗ Cancelada</option>
            </select>
            <button onClick={carregarDados} className="p-2 border rounded-lg hover:bg-gray-50">
              <RefreshCw className="w-4 h-4" />
            </button>
            <button onClick={handleExport} className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm flex items-center gap-1.5">
              <Download className="w-4 h-4" /> Exportar
            </button>
          </div>
        </div>

        {/* Tabela de Guias */}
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
                  <th className="text-right py-3 px-3 text-xs font-medium text-gray-500">% Pago</th>
                  <th className="text-center py-3 px-3 text-xs font-medium text-gray-500">Status</th>
                  <th className="text-center py-3 px-3 text-xs font-medium text-gray-500">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredGuias.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="text-center py-8 text-gray-500">
                      <FileText className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                      Nenhuma guia encontrada
                    </td>
                  </tr>
                ) : (
                  filteredGuias.map((guia) => {
                    const temRecurso = !!recursosInfo[guia.id]
                    const valorInformado = Number(guia.valor_informado_guia) || 0
                    const valorGlosa = Number(guia.valor_glosa_guia) || 0
                    const valorPago = Number(guia.valor_pago_guia) || 0
                    const valorLiquido = valorInformado - valorGlosa
                    const percentualPago = valorLiquido > 0 ? (valorPago / valorLiquido) * 100 : 0
                    
                    return (
                      <tr key={guia.id} className={`hover:bg-gray-50 transition-colors ${
                        guia.status_conciliacao === 'conciliada_parcial' ? 'bg-blue-50' : 
                        guia.status_conciliacao === 'com_glosa' ? 'bg-red-50' : ''
                      }`}>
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
                        <td className="py-3 px-3 text-sm text-right font-medium">R$ {valorInformado.toLocaleString('pt-BR')}</td>
                        <td className="py-3 px-3 text-sm text-right">
                          <span className={valorPago > 0 ? 'text-green-600 font-bold' : 'text-gray-500'}>
                            R$ {valorPago.toLocaleString('pt-BR')}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-sm text-right">
                          <span className={valorGlosa > 0 ? 'text-red-600 font-medium' : 'text-gray-500'}>
                            R$ {valorGlosa.toLocaleString('pt-BR')}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-sm text-right">
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div 
                              className={`h-2 rounded-full ${percentualPago >= 100 ? 'bg-green-500' : percentualPago > 0 ? 'bg-blue-500' : 'bg-gray-400'}`}
                              style={{ width: `${Math.min(percentualPago, 100)}%` }}
                            ></div>
                          </div>
                          <span className="text-xs">{percentualPago.toFixed(0)}%</span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <StatusBadge 
                            status={guia.status_conciliacao}
                            possuiRecurso={temRecurso}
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
                    <td className="py-3 px-3 text-right font-bold">
                      {totalInformado > 0 ? ((totalPago / totalInformado) * 100).toFixed(1) : 0}%
                    </td>
                    <td colSpan="2"></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>

      {/* Modals */}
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
