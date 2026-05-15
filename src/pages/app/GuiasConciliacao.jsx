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
  History, Bell, Star, Users, Target, Award, Zap, Brain
} from 'lucide-react'

// =============================================
// COMPONENTE: StatusBadge MELHORADO
// =============================================
const StatusBadge = ({ status, valorGlosa, valorPago, possuiRecurso, quantidadeRecursos, statusRecurso, recorrencia }) => {
  let finalStatus = status
  let tooltip = ''
  
  if (status === 'conciliada' || (valorPago && valorPago > 0)) {
    finalStatus = 'conciliada'
    tooltip = '✓ Guia conciliada - pagamento confirmado'
  } else if (possuiRecurso) {
    finalStatus = 'em_recurso'
    if (statusRecurso === 'deferido') {
      finalStatus = 'conciliada'
      tooltip = '✓ Recurso deferido - glosa cancelada'
    } else if (statusRecurso === 'parcialmente_deferido') {
      finalStatus = 'conciliada'
      tooltip = '⚠ Recurso deferido parcialmente - glosa reduzida'
    } else if (statusRecurso === 'indeferido') {
      finalStatus = 'com_glosa'
      tooltip = '✗ Recurso indeferido - glosa mantida'
    } else {
      tooltip = quantidadeRecursos > 1 
        ? `${quantidadeRecursos} recursos protocolados - aguardando decisão`
        : '⏳ Glosa contestada via recurso - aguardando decisão'
    }
  } else if (valorGlosa && valorGlosa > 0) {
    finalStatus = 'com_glosa'
    tooltip = '⚠ Guia com glosa - valor não pago'
  } else if (status === 'pendente') {
    finalStatus = 'pendente'
    tooltip = '⏳ Aguardando processamento'
  } else if (status === 'cancelada') {
    finalStatus = 'cancelada'
    tooltip = '✗ Guia cancelada'
  } else if (status === 'recursada') {
    finalStatus = 'recursada'
    tooltip = '⚡ Glosa recursada - recurso protocolado'
  } else if (status === 'parcial') {
    finalStatus = 'parcial'
    tooltip = '💰 Conciliação parcial - valor parcialmente pago'
  }
  
  const styles = {
    pendente: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    com_glosa: 'bg-red-100 text-red-700 border-red-200',
    conciliada: 'bg-green-100 text-green-700 border-green-200',
    cancelada: 'bg-gray-100 text-gray-700 border-gray-200',
    em_recurso: 'bg-blue-100 text-blue-700 border-blue-200',
    recursada: 'bg-purple-100 text-purple-700 border-purple-200',
    parcial: 'bg-orange-100 text-orange-700 border-orange-200'
  }
  
  const labels = {
    pendente: 'Pendente',
    com_glosa: 'Com Glosa',
    conciliada: 'Conciliada',
    cancelada: 'Cancelada',
    em_recurso: quantidadeRecursos > 1 ? `${quantidadeRecursos}x Recursos` : 'Em Recurso',
    recursada: 'Recursada',
    parcial: 'Parcial'
  }
  
  const icons = {
    pendente: <Clock className="w-3 h-3" />,
    com_glosa: <AlertCircle className="w-3 h-3" />,
    conciliada: <CheckCircle className="w-3 h-3" />,
    cancelada: <XCircle className="w-3 h-3" />,
    em_recurso: <Scale className="w-3 h-3" />,
    recursada: <Flag className="w-3 h-3" />,
    parcial: <TrendingUp className="w-3 h-3" />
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
const ModalConfirmacao = ({ isOpen, onClose, onConfirm, title, message, loading, type = 'default' }) => {
  if (!isOpen) return null
  
  const colors = {
    default: 'bg-green-600 hover:bg-green-700',
    danger: 'bg-red-600 hover:bg-red-700',
    warning: 'bg-yellow-600 hover:bg-yellow-700',
    info: 'bg-blue-600 hover:bg-blue-700'
  }
  
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4 animate-in fade-in zoom-in duration-200">
        <div className="p-4 border-b">
          <h3 className="font-bold text-lg">{title}</h3>
        </div>
        <div className="p-4">
          <p className="text-gray-600">{message}</p>
        </div>
        <div className="p-4 border-t bg-gray-50 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 border rounded-lg hover:bg-white text-sm transition-all">
            Cancelar
          </button>
          <button onClick={onConfirm} disabled={loading} className={`px-4 py-2 text-white rounded-lg text-sm flex items-center gap-2 transition-all ${colors[type]}`}>
            {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            Confirmar
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: ModalPagamento (COM RECURSO E PARCIAL)
// =============================================
const ModalPagamento = ({ isOpen, onClose, onConfirm, guia, loading }) => {
  const [valorPago, setValorPago] = useState('')
  const [editando, setEditando] = useState(false)
  const [possuiRecurso, setPossuiRecurso] = useState(false)
  const [recursoInfo, setRecursoInfo] = useState(null)
  const [isParcial, setIsParcial] = useState(false)
  
  useEffect(() => {
    if (guia && isOpen) {
      carregarInfoRecurso()
      
      if (guia.valor_pago_guia > 0) {
        setValorPago(guia.valor_pago_guia.toString())
        setEditando(true)
        setIsParcial(guia.valor_pago_guia < (Number(guia.valor_informado_guia) - Number(guia.valor_glosa_guia)))
      } else {
        setValorPago('')
        setEditando(false)
        setIsParcial(false)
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
  const valorGlosaOriginal = Number(guia.valor_glosa_original) || valorGlosa
  const valorPagoExistente = Number(guia.valor_pago_guia) || 0
  const valorLiquido = valorInformado - valorGlosa
  const valorMaximo = valorLiquido
  const isEditMode = editando || valorPagoExistente > 0
  const valorRestante = valorLiquido - valorPagoExistente
  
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
    onConfirm(guia.id, valor, possuiRecurso, recursoInfo, isPartial)
  }
  
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4 animate-in fade-in zoom-in duration-200">
        <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-green-50 to-emerald-50">
          <div>
            <h3 className="font-bold text-gray-900">
              {isEditMode ? '✏️ Editar Conciliação' : '💰 Registrar Pagamento'}
            </h3>
            <p className="text-sm text-gray-600">Guia: {guia.numero_guia_prestador || guia.numero_guia_operadora}</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/50 rounded transition-all">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="p-4 space-y-4">
          <div className="bg-gray-50 p-3 rounded-lg">
            <div className="flex justify-between mb-2">
              <span className="text-sm text-gray-600">💰 Valor Informado:</span>
              <span className="font-bold">R$ {valorInformado.toLocaleString('pt-BR')}</span>
            </div>
            
            {/* Mostrar glosa original se houver recurso */}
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
                  <p><strong>Solicitado:</strong> R$ {recursoInfo.valor_solicitado?.toLocaleString('pt-BR')}</p>
                  {recursoInfo.valor_deferido > 0 && (
                    <p><strong>Deferido:</strong> R$ {recursoInfo.valor_deferido.toLocaleString('pt-BR')}</p>
                  )}
                  <p><strong>Status:</strong> 
                    <span className={`ml-1 px-1.5 py-0.5 rounded text-xs ${
                      recursoInfo.status === 'deferido' ? 'bg-green-100 text-green-700' :
                      recursoInfo.status === 'parcialmente_deferido' ? 'bg-yellow-100 text-yellow-700' :
                      recursoInfo.status === 'indeferido' ? 'bg-red-100 text-red-700' :
                      'bg-blue-100 text-blue-700'
                    }`}>
                      {recursoInfo.status === 'deferido' ? '✓ Deferido' :
                       recursoInfo.status === 'parcialmente_deferido' ? '⚠ Parcialmente Deferido' :
                       recursoInfo.status === 'indeferido' ? '✗ Indeferido' : '⏳ Em análise'}
                    </span>
                  </p>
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
          
          {isEditMode && (
            <div className="bg-yellow-50 p-2 rounded-lg text-xs text-yellow-700">
              <Info className="w-3 h-3 inline mr-1" />
              ⚠️ Editando valor já conciliado. O sistema irá atualizar o valor.
            </div>
          )}
          
          {!isEditMode && valorLiquido > 0 && (
            <div className="bg-blue-50 p-2 rounded-lg text-xs text-blue-700">
              <Info className="w-3 h-3 inline mr-1" />
              💡 Dica: Você pode fazer uma conciliação parcial pagando apenas parte do valor.
            </div>
          )}
        </div>
        
        <div className="p-4 border-t bg-gray-50 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 border rounded-lg hover:bg-white text-sm transition-all">
            Cancelar
          </button>
          <button onClick={handleConfirm} disabled={loading} className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm flex items-center gap-2 transition-all">
            {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            {isEditMode ? 'Atualizar' : 'Registrar Pagamento'}
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: ModalRecursoGlosa (NOVO - Para marcar glosa como recursada)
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
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4 animate-in fade-in zoom-in duration-200">
        <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-purple-50 to-blue-50">
          <div>
            <h3 className="font-bold text-gray-900">⚡ Registrar Recurso de Glosa</h3>
            <p className="text-sm text-gray-600">Guia: {guia.numero_guia_prestador || guia.numero_guia_operadora}</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/50 rounded transition-all">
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
            💡 Ao registrar o recurso, a guia será marcada como "Recursada" e poderá ser conciliada parcialmente.
          </div>
        </div>
        
        <div className="p-4 border-t bg-gray-50 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 border rounded-lg hover:bg-white text-sm transition-all">
            Cancelar
          </button>
          <button onClick={handleConfirm} disabled={loading} className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 text-sm flex items-center gap-2 transition-all">
            {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Flag className="w-4 h-4" />}
            Registrar Recurso
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: DashboardCards (NOVO - Cards com métricas avançadas)
// =============================================
const DashboardCards = ({ stats, totalInformado, totalPago, totalGlosa, percentualConciliação }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl shadow-lg p-4 text-white transform hover:scale-105 transition-transform duration-300">
        <div className="flex items-center justify-between mb-2">
          <FileText className="w-8 h-8 opacity-80" />
          <TrendingUp className="w-5 h-5 opacity-80" />
        </div>
        <p className="text-sm opacity-80">Total de Guias</p>
        <p className="text-2xl font-bold">{stats.total}</p>
        <div className="mt-2 h-1 bg-white/30 rounded-full overflow-hidden">
          <div className="h-full bg-white rounded-full" style={{ width: '100%' }}></div>
        </div>
      </div>
      
      <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-xl shadow-lg p-4 text-white transform hover:scale-105 transition-transform duration-300">
        <div className="flex items-center justify-between mb-2">
          <CheckCircle className="w-8 h-8 opacity-80" />
          <Award className="w-5 h-5 opacity-80" />
        </div>
        <p className="text-sm opacity-80">Conciliadas</p>
        <p className="text-2xl font-bold">{stats.conciliadas}</p>
        <div className="mt-2 h-1 bg-white/30 rounded-full overflow-hidden">
          <div className="h-full bg-white rounded-full" style={{ width: `${(stats.conciliadas / stats.total) * 100}%` }}></div>
        </div>
        <p className="text-xs mt-1">{((stats.conciliadas / stats.total) * 100).toFixed(1)}% do total</p>
      </div>
      
      <div className="bg-gradient-to-br from-red-500 to-red-600 rounded-xl shadow-lg p-4 text-white transform hover:scale-105 transition-transform duration-300">
        <div className="flex items-center justify-between mb-2">
          <AlertCircle className="w-8 h-8 opacity-80" />
          <TrendingDown className="w-5 h-5 opacity-80" />
        </div>
        <p className="text-sm opacity-80">Com Glosa</p>
        <p className="text-2xl font-bold">{stats.comGlosa}</p>
        <div className="mt-2 h-1 bg-white/30 rounded-full overflow-hidden">
          <div className="h-full bg-white rounded-full" style={{ width: `${(stats.comGlosa / stats.total) * 100}%` }}></div>
        </div>
        <p className="text-xs mt-1">R$ {totalGlosa.toLocaleString('pt-BR')}</p>
      </div>
      
      <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl shadow-lg p-4 text-white transform hover:scale-105 transition-transform duration-300">
        <div className="flex items-center justify-between mb-2">
          <Scale className="w-8 h-8 opacity-80" />
          <Zap className="w-5 h-5 opacity-80" />
        </div>
        <p className="text-sm opacity-80">Em Recurso</p>
        <p className="text-2xl font-bold">{stats.emRecurso}</p>
        <div className="mt-2 h-1 bg-white/30 rounded-full overflow-hidden">
          <div className="h-full bg-white rounded-full" style={{ width: `${(stats.emRecurso / stats.total) * 100}%` }}></div>
        </div>
        <p className="text-xs mt-1">{stats.totalRecursos} protocolos</p>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: QuickActions (NOVO - Ações rápidas)
// =============================================
const QuickActions = ({ onQuickAction, stats }) => {
  const actions = [
    { id: 'todas', label: 'Conciliar Todas', icon: <CheckCircle className="w-4 h-4" />, color: 'bg-green-600 hover:bg-green-700', tooltip: 'Concilia todas as guias da lista' },
    { id: 'sem_glosa', label: 'Conciliar sem Glosa', icon: <CheckSquare className="w-4 h-4" />, color: 'bg-blue-600 hover:bg-blue-700', tooltip: 'Concilia apenas guias sem glosa' },
    { id: 'pendentes', label: 'Pendentes', icon: <Clock className="w-4 h-4" />, color: 'bg-yellow-600 hover:bg-yellow-700', tooltip: 'Concilia guias pendentes' },
    { id: 'com_recurso', label: 'Guias com Recurso', icon: <Scale className="w-4 h-4" />, color: 'bg-purple-600 hover:bg-purple-700', tooltip: 'Processar guias com recurso' },
  ]
  
  return (
    <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold text-gray-900 flex items-center gap-2">
          <Zap className="w-5 h-5 text-yellow-500" />
          Ações Rápidas
        </h3>
        <span className="text-xs text-gray-500">{stats.total} guias no total</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {actions.map(action => (
          <Tooltip key={action.id} content={action.tooltip}>
            <button
              onClick={() => onQuickAction(action.id)}
              className={`px-3 py-1.5 ${action.color} text-white rounded-lg text-sm flex items-center gap-1.5 transition-all hover:shadow-md`}
            >
              {action.icon}
              {action.label}
            </button>
          </Tooltip>
        ))}
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: AdvancedFilters (NOVO - Filtros avançados)
// =============================================
const AdvancedFilters = ({ filters, onFilterChange, onClearFilters }) => {
  const [isOpen, setIsOpen] = useState(false)
  
  return (
    <div className="bg-white rounded-lg shadow-sm mb-4">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-4 py-2 flex items-center justify-between text-left hover:bg-gray-50 rounded-lg transition-all"
      >
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-gray-500" />
          <span className="text-sm font-medium">Filtros Avançados</span>
          {Object.values(filters).some(v => v) && (
            <span className="px-1.5 py-0.5 bg-blue-100 text-blue-700 text-xs rounded-full">Ativo</span>
          )}
        </div>
        <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      
      {isOpen && (
        <div className="p-4 border-t space-y-3 animate-in slide-down duration-200">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="🔍 Buscar por guia..."
              value={filters.search}
              onChange={(e) => onFilterChange('search', e.target.value)}
              className="px-3 py-1.5 border rounded-lg text-sm"
            />
            <select
              value={filters.status}
              onChange={(e) => onFilterChange('status', e.target.value)}
              className="px-3 py-1.5 border rounded-lg text-sm bg-white"
            >
              <option value="todas">📋 Todas</option>
              <option value="pendente">⏳ Pendentes</option>
              <option value="com_glosa">⚠️ Com Glosa</option>
              <option value="em_recurso">⚖️ Em Recurso</option>
              <option value="conciliada">✅ Conciliadas</option>
              <option value="paga">💰 Pagas</option>
              <option value="recursada">⚡ Recursadas</option>
              <option value="parcial">💳 Parciais</option>
            </select>
            <select
              value={filters.ordenacao}
              onChange={(e) => onFilterChange('ordenacao', e.target.value)}
              className="px-3 py-1.5 border rounded-lg text-sm bg-white"
            >
              <option value="data_desc">📅 Data (mais recente)</option>
              <option value="data_asc">📅 Data (mais antiga)</option>
              <option value="valor_desc">💰 Maior valor</option>
              <option value="valor_asc">💰 Menor valor</option>
              <option value="glosa_desc">⚠️ Maior glosa</option>
            </select>
          </div>
          
          <div className="flex justify-end">
            <button
              onClick={onClearFilters}
              className="px-3 py-1 text-sm text-gray-600 hover:text-gray-900 transition-colors"
            >
              Limpar filtros
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: ExportOptions (NOVO - Múltiplas opções de exportação)
// =============================================
const ExportOptions = ({ onExport, filteredGuias }) => {
  const [isOpen, setIsOpen] = useState(false)
  
  const exportFormats = [
    { id: 'csv', label: 'CSV', icon: <FileSpreadsheet className="w-4 h-4" />, color: 'text-green-600' },
    { id: 'json', label: 'JSON', icon: <FileJson className="w-4 h-4" />, color: 'text-blue-600' },
    { id: 'pdf', label: 'PDF', icon: <FileText className="w-4 h-4" />, color: 'text-red-600' },
  ]
  
  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm flex items-center gap-1.5 transition-all"
      >
        <Download className="w-4 h-4" />
        Exportar
        <ChevronDown className="w-3 h-3" />
      </button>
      
      {isOpen && (
        <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border z-10 animate-in slide-down duration-200">
          <div className="p-2 space-y-1">
            {exportFormats.map(format => (
              <button
                key={format.id}
                onClick={() => {
                  onExport(format.id, filteredGuias)
                  setIsOpen(false)
                }}
                className={`w-full px-3 py-2 text-left text-sm hover:bg-gray-50 rounded flex items-center gap-2 ${format.color}`}
              >
                {format.icon}
                Exportar como {format.label}
              </button>
            ))}
            <div className="border-t my-1"></div>
            <button
              onClick={() => {
                onExport('imprimir', filteredGuias)
                setIsOpen(false)
              }}
              className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 rounded flex items-center gap-2 text-gray-600"
            >
              <Printer className="w-4 h-4" />
              Imprimir Relatório
            </button>
            <button
              onClick={() => {
                onExport('email', filteredGuias)
                setIsOpen(false)
              }}
              className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 rounded flex items-center gap-2 text-gray-600"
            >
              <Mail className="w-4 h-4" />
              Enviar por E-mail
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: BatchActions (NOVO - Ações em lote)
// =============================================
const BatchActions = ({ selectedCount, onBatchAction, loading }) => {
  const [showBatchMenu, setShowBatchMenu] = useState(false)
  
  const batchOptions = [
    { id: 'conciliar', label: 'Conciliar selecionadas', icon: <CheckCircle className="w-4 h-4" />, color: 'text-green-600' },
    { id: 'recursar', label: 'Marcar como recursadas', icon: <Flag className="w-4 h-4" />, color: 'text-purple-600' },
    { id: 'exportar', label: 'Exportar selecionadas', icon: <Download className="w-4 h-4" />, color: 'text-blue-600' },
  ]
  
  if (selectedCount === 0) return null
  
  return (
    <div className="fixed bottom-4 right-4 z-40 animate-in slide-in-from-bottom duration-300">
      <div className="bg-white rounded-lg shadow-xl border p-2 flex items-center gap-2">
        <span className="text-sm font-medium px-2">{selectedCount} selecionada(s)</span>
        <div className="w-px h-6 bg-gray-200"></div>
        
        {batchOptions.map(option => (
          <button
            key={option.id}
            onClick={() => onBatchAction(option.id)}
            disabled={loading}
            className={`px-3 py-1.5 rounded-lg text-sm flex items-center gap-1.5 transition-all ${option.color} hover:bg-gray-50`}
          >
            {option.icon}
            {option.label}
          </button>
        ))}
        
        <button
          onClick={() => onBatchAction('limpar')}
          className="px-2 py-1.5 text-gray-400 hover:text-gray-600 transition-all"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: ProgressBar (NOVO - Barra de progresso)
// =============================================
const ProgressBar = ({ value, max, label }) => {
  const percentage = (value / max) * 100
  
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span>{label}</span>
        <span>{value.toLocaleString('pt-BR')} / {max.toLocaleString('pt-BR')}</span>
      </div>
      <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
        <div 
          className="h-full bg-gradient-to-r from-green-500 to-green-600 rounded-full transition-all duration-500"
          style={{ width: `${percentage}%` }}
        ></div>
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
  const [selectedGuias, setSelectedGuias] = useState(new Set())
  const [modalConfirmOpen, setModalConfirmOpen] = useState(false)
  const [modalPagamentoOpen, setModalPagamentoOpen] = useState(false)
  const [modalRecursoOpen, setModalRecursoOpen] = useState(false)
  const [guiaSelecionada, setGuiaSelecionada] = useState(null)
  const [confirmAction, setConfirmAction] = useState(null)
  const [recursosInfo, setRecursosInfo] = useState({})
  const [filters, setFilters] = useState({
    search: '',
    status: 'todas',
    ordenacao: 'data_desc'
  })
  const [stats, setStats] = useState({ 
    total: 0, comGlosa: 0, conciliadas: 0, pendentes: 0, 
    pagas: 0, emRecurso: 0, totalRecursos: 0, recursadas: 0, 
    parciais: 0, taxaSucessoRecursos: 0 
  })

  useEffect(() => {
    carregarDados()
  }, [id])

  useEffect(() => {
    filtrarGuias()
  }, [guias, filters])

  const carregarRecursosInfo = async (guiasList) => {
    try {
      const recursosMap = {}
      let recursosDeferidos = 0
      let recursosTotais = 0
      
      for (const guia of guiasList) {
        const { data: recurso } = await supabase
          .from('recursos')
          .select('*')
          .eq('metadata->>guia_id', guia.id)
          .maybeSingle()
        
        if (recurso) {
          recursosMap[guia.id] = recurso
          recursosTotais++
          if (recurso.status === 'deferido' || recurso.status === 'parcialmente_deferido') {
            recursosDeferidos++
          }
        }
      }
      
      setRecursosInfo(recursosMap)
      return { recursosMap, recursosDeferidos, recursosTotais }
    } catch (error) {
      console.error('Erro ao carregar recursos:', error)
      return { recursosMap: {}, recursosDeferidos: 0, recursosTotais: 0 }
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
      
      const { recursosMap, recursosDeferidos, recursosTotais } = await carregarRecursosInfo(guiasList)

      const total = guiasList.length
      const comGlosa = guiasList.filter(g => (g.valor_glosa_guia || 0) > 0 && !recursosMap[g.id] && g.status_recurso !== 'deferido' && g.status_conciliacao !== 'recursada').length
      const emRecurso = guiasList.filter(g => recursosMap[g.id] && g.status_recurso === 'pendente').length
      const conciliadas = guiasList.filter(g => g.status_conciliacao === 'conciliada' || (g.valor_pago_guia || 0) > 0 || g.status_recurso === 'deferido').length
      const pendentes = guiasList.filter(g => g.status_conciliacao === 'pendente' && (g.valor_glosa_guia === 0 || !g.valor_glosa_guia) && ((g.valor_pago_guia === 0 || !g.valor_pago_guia)) && !recursosMap[g.id]).length
      const pagas = guiasList.filter(g => (g.valor_pago_guia || 0) > 0).length
      const totalRecursos = Object.keys(recursosMap).length
      const recursadas = guiasList.filter(g => g.status_conciliacao === 'recursada').length
      const parciais = guiasList.filter(g => g.status_conciliacao === 'parcial' || ((g.valor_pago_guia || 0) > 0 && (g.valor_pago_guia || 0) < ((g.valor_informado_guia || 0) - (g.valor_glosa_guia || 0)))).length
      const taxaSucessoRecursos = recursosTotais > 0 ? (recursosDeferidos / recursosTotais) * 100 : 0

      setStats({ total, comGlosa, conciliadas, pendentes, pagas, emRecurso, totalRecursos, recursadas, parciais, taxaSucessoRecursos })
    } catch (error) {
      console.error('Erro ao carregar:', error)
      notify.error('Erro ao carregar dados da conciliação')
    } finally {
      setLoading(false)
    }
  }

  const filtrarGuias = () => {
    let filtered = [...guias]

    if (filters.search) {
      filtered = filtered.filter(g =>
        (g.numero_guia_prestador || '').toLowerCase().includes(filters.search.toLowerCase()) ||
        (g.numero_guia_operadora || '').toLowerCase().includes(filters.search.toLowerCase()) ||
        (g.senha || '').toLowerCase().includes(filters.search.toLowerCase()) ||
        (g.numero_carteira || '').toLowerCase().includes(filters.search.toLowerCase())
      )
    }

    if (filters.status !== 'todas') {
      if (filters.status === 'com_glosa') {
        filtered = filtered.filter(g => (g.valor_glosa_guia || 0) > 0 && !recursosInfo[g.id] && g.status_recurso !== 'deferido' && g.status_conciliacao !== 'recursada')
      } else if (filters.status === 'em_recurso') {
        filtered = filtered.filter(g => recursosInfo[g.id] && g.status_recurso === 'pendente')
      } else if (filters.status === 'conciliada') {
        filtered = filtered.filter(g => g.status_conciliacao === 'conciliada' || (g.valor_pago_guia || 0) > 0 || g.status_recurso === 'deferido')
      } else if (filters.status === 'paga') {
        filtered = filtered.filter(g => (g.valor_pago_guia || 0) > 0)
      } else if (filters.status === 'pendente') {
        filtered = filtered.filter(g => g.status_conciliacao === 'pendente' && ((g.valor_glosa_guia || 0) === 0) && ((g.valor_pago_guia || 0) === 0) && !recursosInfo[g.id])
      } else if (filters.status === 'recursada') {
        filtered = filtered.filter(g => g.status_conciliacao === 'recursada')
      } else if (filters.status === 'parcial') {
        filtered = filtered.filter(g => g.status_conciliacao === 'parcial' || ((g.valor_pago_guia || 0) > 0 && (g.valor_pago_guia || 0) < ((g.valor_informado_guia || 0) - (g.valor_glosa_guia || 0))))
      }
    }

    // Ordenação
    if (filters.ordenacao === 'data_desc') {
      filtered.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    } else if (filters.ordenacao === 'data_asc') {
      filtered.sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
    } else if (filters.ordenacao === 'valor_desc') {
      filtered.sort((a, b) => (b.valor_informado_guia || 0) - (a.valor_informado_guia || 0))
    } else if (filters.ordenacao === 'valor_asc') {
      filtered.sort((a, b) => (a.valor_informado_guia || 0) - (b.valor_informado_guia || 0))
    } else if (filters.ordenacao === 'glosa_desc') {
      filtered.sort((a, b) => (b.valor_glosa_guia || 0) - (a.valor_glosa_guia || 0))
    }

    setFilteredGuias(filtered)
  }

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }))
  }

  const handleClearFilters = () => {
    setFilters({
      search: '',
      status: 'todas',
      ordenacao: 'data_desc'
    })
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

  const handleConciliarGuia = async (guiaId, valorPago, possuiRecurso, recursoInfo, isPartial = false) => {
    setProcessing(true)
    try {
      const guia = guias.find(g => g.id === guiaId)
      if (!guia) throw new Error('Guia não encontrada')
      
      const valorInformado = Number(guia.valor_informado_guia) || 0
      const valorGlosaOriginal = Number(guia.valor_glosa_original) || Number(guia.valor_glosa_guia) || 0
      let valorGlosaAtual = Number(guia.valor_glosa_guia) || 0
      
      let updateData = {
        updated_at: new Date(),
        valor_pago_guia: valorPago
      }
      
      // Se tem recurso e foi decidido
      if (possuiRecurso && recursoInfo && recursoInfo.status !== 'aberto') {
        const recursoDeferido = recursoInfo.status === 'deferido'
        const recursoParcial = recursoInfo.status === 'parcialmente_deferido'
        const recursoIndeferido = recursoInfo.status === 'indeferido'
        const valorDeferido = Number(recursoInfo.valor_deferido) || 0
        
        // Salvar o valor original da glosa se ainda não foi salvo
        if (!guia.valor_glosa_original || guia.valor_glosa_original === 0) {
          updateData.valor_glosa_original = valorGlosaAtual
        }
        
        if (recursoDeferido) {
          updateData.valor_glosa_guia = 0
          updateData.valor_pago_guia = valorInformado
          updateData.status_conciliacao = 'conciliada'
          updateData.valor_recurso_deferido = valorInformado
          updateData.status_recurso = 'deferido'
          updateData.data_decisao_recurso = new Date().toISOString().split('T')[0]
          notify.success(`✓ Recurso deferido! Glosa zerada. Valor pago: R$ ${valorInformado.toLocaleString('pt-BR')}`)
        } 
        else if (recursoParcial && valorDeferido > 0) {
          const novoValorGlosa = Math.max(0, valorGlosaAtual - valorDeferido)
          updateData.valor_glosa_guia = novoValorGlosa
          updateData.valor_pago_guia = valorInformado - novoValorGlosa
          updateData.status_conciliacao = novoValorGlosa === 0 ? 'conciliada' : isPartial ? 'parcial' : 'em_recurso'
          updateData.valor_recurso_deferido = valorDeferido
          updateData.status_recurso = 'parcialmente_deferido'
          updateData.data_decisao_recurso = new Date().toISOString().split('T')[0]
          notify.success(`⚠ Recurso deferido parcialmente! Glosa reduzida para R$ ${novoValorGlosa.toLocaleString('pt-BR')}`)
        }
        else if (recursoIndeferido) {
          updateData.valor_glosa_guia = valorGlosaOriginal
          updateData.valor_pago_guia = 0
          updateData.status_conciliacao = 'com_glosa'
          updateData.valor_recurso_deferido = 0
          updateData.status_recurso = 'indeferido'
          updateData.data_decisao_recurso = new Date().toISOString().split('T')[0]
          notify.warning('✗ Recurso indeferido! Glosa mantida.')
        }
      } else if (valorPago > 0) {
        // Pagamento sem recurso ou recurso ainda em aberto
        const valorLiquido = valorInformado - valorGlosaAtual
        const estaTotalmentePaga = valorPago >= valorLiquido && valorLiquido > 0
        
        updateData.status_conciliacao = estaTotalmentePaga ? 'conciliada' : (isPartial ? 'parcial' : 'pendente')
        updateData.data_pagamento = valorPago > 0 ? new Date().toISOString().split('T')[0] : null
        
        if (estaTotalmentePaga && valorGlosaAtual > 0 && !guia.valor_glosa_original) {
          updateData.valor_glosa_original = valorGlosaAtual
        }
        
        notify.success(estaTotalmentePaga ? '✅ Guia conciliada com sucesso!' : (isPartial ? '💳 Pagamento parcial registrado!' : '💰 Pagamento registrado com sucesso!'))
      }
      
      await supabase
        .from('guias_tiss')
        .update(updateData)
        .eq('id', guiaId)
      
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
      
      // Salvar o recurso no banco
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
      
      // Atualizar a guia para status "recursada"
      await supabase
        .from('guias_tiss')
        .update({
          status_conciliacao: 'recursada',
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
      notify.success(`⚡ Recurso registrado com sucesso! Protocolo: ${numeroProtocolo || 'Não informado'}`)
      
    } catch (error) {
      console.error('Erro ao registrar recurso:', error)
      notify.error(`Erro ao registrar recurso: ${error.message}`)
    } finally {
      setProcessing(false)
    }
  }

  const handleQuickAction = async (action) => {
    let idsParaConciliar = []
    
    if (action === 'todas') {
      idsParaConciliar = filteredGuias.map(g => g.id)
    } else if (action === 'sem_glosa') {
      idsParaConciliar = filteredGuias.filter(g => (g.valor_glosa_guia || 0) === 0 && !recursosInfo[g.id] && g.status_recurso !== 'deferido').map(g => g.id)
    } else if (action === 'pendentes') {
      idsParaConciliar = filteredGuias.filter(g => g.status_conciliacao === 'pendente' && (g.valor_pago_guia === 0 || !g.valor_pago_guia)).map(g => g.id)
    } else if (action === 'com_recurso') {
      idsParaConciliar = filteredGuias.filter(g => recursosInfo[g.id] && recursosInfo[g.id].status === 'aberto').map(g => g.id)
    }
    
    if (idsParaConciliar.length === 0) {
      notify.error('Nenhuma guia encontrada para esta ação')
      return
    }
    
    setConfirmAction(action)
    setModalConfirmOpen(true)
  }

  const handleConciliarMultiplas = async (tipo) => {
    let idsParaConciliar = []
    
    if (tipo === 'todas') {
      idsParaConciliar = filteredGuias.map(g => g.id)
    } else if (tipo === 'sem_glosa') {
      idsParaConciliar = filteredGuias.filter(g => (g.valor_glosa_guia || 0) === 0 && !recursosInfo[g.id] && g.status_recurso !== 'deferido').map(g => g.id)
    } else if (tipo === 'pendentes') {
      idsParaConciliar = filteredGuias.filter(g => g.status_conciliacao === 'pendente' && (g.valor_pago_guia === 0 || !g.valor_pago_guia)).map(g => g.id)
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
        
        await supabase
          .from('guias_tiss')
          .update({
            valor_pago_guia: valorPago,
            status_conciliacao: temRecurso ? 'em_recurso' : 'conciliada',
            data_pagamento: valorPago > 0 ? new Date().toISOString().split('T')[0] : null,
            updated_at: new Date()
          })
          .eq('id', guiaId)
      }
      
      await recalcularTotaisConciliacao()
      await carregarDados()
      setSelectedGuias(new Set())
      setModalConfirmOpen(false)
      notify.success(`✅ ${idsParaConciliar.length} guia(s) conciliada(s) com sucesso!`)
    } catch (error) {
      console.error('Erro ao conciliar:', error)
      notify.error(`Erro ao conciliar guias: ${error.message}`)
    } finally {
      setProcessing(false)
    }
  }

  const handleBatchAction = async (action) => {
    if (action === 'limpar') {
      setSelectedGuias(new Set())
      return
    }
    
    if (action === 'conciliar') {
      setConfirmAction('selecionadas')
      setModalConfirmOpen(true)
    } else if (action === 'recursar') {
      if (selectedGuias.size === 0) {
        notify.error('Selecione pelo menos uma guia')
        return
      }
      // Aqui poderia abrir um modal para recursar múltiplas guias
      notify.info('Funcionalidade de recursar múltiplas guias em desenvolvimento')
    } else if (action === 'exportar') {
      const guiasSelecionadas = guias.filter(g => selectedGuias.has(g.id))
      handleExport('csv', guiasSelecionadas)
      setSelectedGuias(new Set())
    }
  }

  const handleExport = (format, guiasToExport = null) => {
    const dataToExport = guiasToExport || filteredGuias
    
    if (format === 'csv') {
      const headers = ['Guia Prestador', 'Guia Operadora', 'Senha', 'Carteira', 'Data Início', 'Valor Informado', 'Valor Conciliado', 'Valor Glosa Original', 'Valor Glosa Atual', 'Valor Recurso Deferido', 'Status Recurso', 'Status', 'Motivo Recurso', 'Protocolo Recurso']
      const rows = dataToExport.map(g => [
        g.numero_guia_prestador || '',
        g.numero_guia_operadora || '',
        g.senha || '',
        g.numero_carteira || '',
        g.data_inicio_fat ? new Date(g.data_inicio_fat).toLocaleDateString('pt-BR') : '',
        ((g.valor_informado_guia || 0).toFixed(2)),
        ((g.valor_pago_guia || 0).toFixed(2)),
        ((g.valor_glosa_original || 0).toFixed(2)),
        ((g.valor_glosa_guia || 0).toFixed(2)),
        ((g.valor_recurso_deferido || 0).toFixed(2)),
        g.status_recurso || (recursosInfo[g.id] ? recursosInfo[g.id].status : '-'),
        g.status_conciliacao || ((g.valor_glosa_guia || 0) > 0 ? 'com_glosa' : 'pendente'),
        g.motivo_recurso || '',
        g.numero_recurso_protocolo || ''
      ])
      const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n')
      const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `guias_${conciliacao?.numero_lote}_${new Date().toISOString().split('T')[0]}.csv`
      a.click()
      notify.success(`📁 ${dataToExport.length} guias exportadas com sucesso!`)
    } else if (format === 'json') {
      const json = JSON.stringify(dataToExport, null, 2)
      const blob = new Blob([json], { type: 'application/json' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `guias_${conciliacao?.numero_lote}_${new Date().toISOString().split('T')[0]}.json`
      a.click()
      notify.success(`📁 ${dataToExport.length} guias exportadas em JSON!`)
    } else if (format === 'imprimir') {
      const printWindow = window.open('', '_blank')
      printWindow.document.write(`
        <html>
          <head><title>Relatório de Guias - ${conciliacao?.numero_lote}</title></head>
          <body>
            <h1>Relatório de Guias - ${conciliacao?.numero_lote}</h1>
            <table border="1" cellpadding="5">
              <thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>
              <tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>
            </table>
          </body>
        </html>
      `)
      printWindow.print()
    } else if (format === 'email') {
      notify.info('Funcionalidade de envio por e-mail em desenvolvimento')
    }
  }

  const getTotalValores = () => {
    const totalInformado = filteredGuias.reduce((sum, g) => sum + (g.valor_informado_guia || 0), 0)
    const totalPago = filteredGuias.reduce((sum, g) => sum + (g.valor_pago_guia || 0), 0)
    const totalGlosa = filteredGuias.reduce((sum, g) => sum + (g.valor_glosa_guia || 0), 0)
    const percentualConciliação = totalInformado > 0 ? (totalPago / totalInformado) * 100 : 0
    return { totalInformado, totalPago, totalGlosa, percentualConciliação }
  }

  const { totalInformado, totalPago, totalGlosa, percentualConciliação } = getTotalValores()

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Carregando guias da conciliação...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Cabeçalho */}
      <div className="bg-white border-b sticky top-0 z-30">
        <div className="px-4 py-3">
          <div className="flex items-center gap-3 mb-2">
            <Link to={`/conciliacao/glosas/${id}`} className="p-1.5 hover:bg-gray-100 rounded-lg transition-all">
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </Link>
            <div className="flex-1">
              <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <FileCode className="w-5 h-5 text-blue-600" />
                Guias da Conciliação
                <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                  {stats.total} guias
                </span>
              </h1>
              <p className="text-sm text-gray-600">
                📋 {conciliacao?.numero_lote} • 🏢 {conciliacao?.unidades?.nome} • 🏥 {conciliacao?.convenios?.nome}
              </p>
            </div>
            
            {/* Export Options */}
            <ExportOptions onExport={handleExport} filteredGuias={filteredGuias} />
          </div>
        </div>
      </div>

      <div className="p-4">
        {/* Dashboard Cards */}
        <DashboardCards 
          stats={stats} 
          totalInformado={totalInformado} 
          totalPago={totalPago} 
          totalGlosa={totalGlosa}
          percentualConciliação={percentualConciliação}
        />

        {/* Progress Bar */}
        <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
          <ProgressBar 
            value={totalPago} 
            max={totalInformado} 
            label="💰 Progresso de Conciliação Financeira" 
          />
          <div className="mt-3 grid grid-cols-2 gap-4 text-sm">
            <div className="text-center p-2 bg-green-50 rounded-lg">
              <p className="text-gray-600">Taxa de Conciliação</p>
              <p className="text-xl font-bold text-green-600">{percentualConciliação.toFixed(1)}%</p>
            </div>
            <div className="text-center p-2 bg-purple-50 rounded-lg">
              <p className="text-gray-600">Taxa de Sucesso em Recursos</p>
              <p className="text-xl font-bold text-purple-600">{stats.taxaSucessoRecursos.toFixed(1)}%</p>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <QuickActions onQuickAction={handleQuickAction} stats={stats} />

        {/* Advanced Filters */}
        <AdvancedFilters 
          filters={filters} 
          onFilterChange={handleFilterChange} 
          onClearFilters={handleClearFilters} 
        />

        {/* Tabela de Guias */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b sticky top-0">
                <tr>
                  <th className="w-10 py-3 px-3 text-center">
                    <button onClick={handleSelectAll} className="p-1 hover:bg-gray-200 rounded transition-all">
                      {selectedGuias.size === filteredGuias.length && filteredGuias.length > 0 ? 
                        <CheckSquare className="w-4 h-4 text-blue-600" /> : 
                        <Square className="w-4 h-4 text-gray-400" />
                      }
                    </button>
                  </th>
                  <th className="text-left py-3 px-3 text-xs font-medium text-gray-500">📄 Guia Prestador</th>
                  <th className="text-left py-3 px-3 text-xs font-medium text-gray-500">🏥 Guia Operadora</th>
                  <th className="text-left py-3 px-3 text-xs font-medium text-gray-500">🔑 Senha</th>
                  <th className="text-left py-3 px-3 text-xs font-medium text-gray-500">💳 Carteira</th>
                  <th className="text-left py-3 px-3 text-xs font-medium text-gray-500">📅 Data Início</th>
                  <th className="text-right py-3 px-3 text-xs font-medium text-gray-500">💰 Valor Informado</th>
                  <th className="text-right py-3 px-3 text-xs font-medium text-gray-500">✅ Valor Conciliado</th>
                  <th className="text-right py-3 px-3 text-xs font-medium text-gray-500">⚠️ Valor Glosa</th>
                  <th className="text-center py-3 px-3 text-xs font-medium text-gray-500">📊 Status</th>
                  <th className="text-center py-3 px-3 text-xs font-medium text-gray-500">⚡ Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredGuias.length === 0 ? (
                  <tr>
                    <td colSpan="11" className="text-center py-8 text-gray-500">
                      <FileText className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                      Nenhuma guia encontrada
                    </td>
                  </tr>
                ) : (
                  filteredGuias.map((guia) => {
                    const temRecurso = !!recursosInfo[guia.id]
                    const quantidadeRecursos = temRecurso ? 1 : 0
                    const statusRecurso = guia.status_recurso || (temRecurso ? recursosInfo[guia.id]?.status : null)
                    const isParcial = guia.status_conciliacao === 'parcial' || 
                      ((guia.valor_pago_guia || 0) > 0 && 
                       (guia.valor_pago_guia || 0) < ((guia.valor_informado_guia || 0) - (guia.valor_glosa_guia || 0)))
                    
                    return (
                      <tr key={guia.id} className="hover:bg-gray-50 transition-colors">
                        <td className="py-3 px-3 text-center">
                          <button onClick={() => handleSelectGuia(guia.id)} className="p-1 hover:bg-gray-200 rounded transition-all">
                            {selectedGuias.has(guia.id) ? 
                              <CheckSquare className="w-4 h-4 text-blue-600" /> : 
                              <Square className="w-4 h-4 text-gray-400" />
                            }
                          </button>
                        </td>
                        <td className="py-3 px-3 text-sm font-mono font-medium">{guia.numero_guia_prestador || '-'}</td>
                        <td className="py-3 px-3 text-sm">{guia.numero_guia_operadora || '-'}</td>
                        <td className="py-3 px-3 text-sm">{guia.senha || '-'}</td>
                        <td className="py-3 px-3 text-sm">{guia.numero_carteira || '-'}</td>
                        <td className="py-3 px-3 text-sm">{guia.data_inicio_fat ? new Date(guia.data_inicio_fat).toLocaleDateString('pt-BR') : '-'}</td>
                        <td className="py-3 px-3 text-sm text-right font-medium">R$ {(guia.valor_informado_guia || 0).toLocaleString('pt-BR')}</td>
                        <td className="py-3 px-3 text-sm text-right">
                          <span className={`${(guia.valor_pago_guia || 0) > 0 ? 'text-green-600 font-bold' : 'text-gray-500'}`}>
                            R$ {(guia.valor_pago_guia || 0).toLocaleString('pt-BR')}
                          </span>
                          {isParcial && (guia.valor_pago_guia || 0) > 0 && (
                            <div className="text-xs text-orange-500">Pagamento parcial</div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-sm text-right">
                          {guia.valor_glosa_original > 0 && guia.valor_glosa_original !== guia.valor_glosa_guia && (
                            <div className="text-xs text-gray-400 line-through">R$ {guia.valor_glosa_original.toLocaleString('pt-BR')}</div>
                          )}
                          <span className={(guia.valor_glosa_guia || 0) > 0 ? 'text-red-600 font-medium' : 'text-green-600'}>
                            R$ {(guia.valor_glosa_guia || 0).toLocaleString('pt-BR')}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <StatusBadge 
                            status={guia.status_conciliacao || (isParcial ? 'parcial' : (guia.valor_glosa_guia > 0 ? 'com_glosa' : 'pendente'))}
                            valorGlosa={guia.valor_glosa_guia}
                            valorPago={guia.valor_pago_guia}
                            possuiRecurso={temRecurso}
                            quantidadeRecursos={quantidadeRecursos}
                            statusRecurso={statusRecurso}
                          />
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <Tooltip content="Visualizar detalhes da guia">
                              <Link to={`/conciliacao/guia/${guia.id}`} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-all">
                                <Eye className="w-4 h-4" />
                              </Link>
                            </Tooltip>
                            
                            <Tooltip content={guia.valor_pago_guia > 0 ? "Editar conciliação" : "Registrar pagamento"}>
                              <button 
                                onClick={() => { setGuiaSelecionada(guia); setModalPagamentoOpen(true) }} 
                                className="p-1.5 text-green-600 hover:bg-green-50 rounded transition-all"
                              >
                                {guia.valor_pago_guia > 0 ? <Edit3 className="w-4 h-4" /> : <DollarSign className="w-4 h-4" />}
                              </button>
                            </Tooltip>
                            
                            {(guia.valor_glosa_guia || 0) > 0 && !temRecurso && guia.status_conciliacao !== 'recursada' && (
                              <Tooltip content="Registrar recurso da glosa">
                                <button 
                                  onClick={() => { setGuiaSelecionada(guia); setModalRecursoOpen(true) }} 
                                  className="p-1.5 text-purple-600 hover:bg-purple-50 rounded transition-all"
                                >
                                  <Flag className="w-4 h-4" />
                                </button>
                              </Tooltip>
                            )}
                            
                            {temRecurso && (
                              <Tooltip content="Recurso protocolado">
                                <span className="p-1.5 text-blue-400">
                                  <Scale className="w-4 h-4" />
                                </span>
                              </Tooltip>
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
                    <td colSpan="6" className="py-3 px-3 text-right text-sm font-bold">📊 Totais:</td>
                    <td className="py-3 px-3 text-right text-sm font-bold text-blue-600">R$ {totalInformado.toLocaleString('pt-BR')}</td>
                    <td className="py-3 px-3 text-right text-sm font-bold text-green-600">R$ {totalPago.toLocaleString('pt-BR')}</td>
                    <td className="py-3 px-3 text-right text-sm font-bold text-red-600">R$ {totalGlosa.toLocaleString('pt-BR')}</td>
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
        title="Confirmar Conciliação em Lote" 
        message={
          confirmAction === 'todas' ? `Conciliar todas as ${filteredGuias.length} guias da lista?` :
          confirmAction === 'sem_glosa' ? `Conciliar ${filteredGuias.filter(g => (g.valor_glosa_guia || 0) === 0).length} guias sem glosa?` :
          confirmAction === 'pendentes' ? `Conciliar ${filteredGuias.filter(g => g.status_conciliacao === 'pendente').length} guias pendentes?` :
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

      {/* Batch Actions Floating Bar */}
      <BatchActions 
        selectedCount={selectedGuias.size} 
        onBatchAction={handleBatchAction} 
        loading={processing} 
      />
    </div>
  )
}
