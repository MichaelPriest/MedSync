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
  Wallet, PiggyBank, Banknote, PercentCircle
} from 'lucide-react'

// =============================================
// COMPONENTE: StatusBadge MELHORADO COM GLOSA PARCIAL
// =============================================
const StatusBadge = ({ status, valorGlosa, valorPago, valorInformado, possuiRecurso, quantidadeRecursos, statusRecurso }) => {
  let finalStatus = status
  let tooltip = ''
  let valorLiquido = (valorInformado || 0) - (valorGlosa || 0)
  
  // REGRA: Se tem glosa (>0) e não está totalmente paga, mantém como "com_glosa"
  if ((valorGlosa && valorGlosa > 0) && (!valorPago || valorPago < valorLiquido)) {
    finalStatus = 'com_glosa'
    if (valorPago && valorPago > 0) {
      tooltip = `⚠️ Glosa parcial - Pago: R$ ${valorPago.toLocaleString('pt-BR')} | Glosa: R$ ${valorGlosa.toLocaleString('pt-BR')} | Restante: R$ ${(valorLiquido - valorPago).toLocaleString('pt-BR')}`
    } else {
      tooltip = `⚠️ Guia com glosa de R$ ${valorGlosa.toLocaleString('pt-BR')} - Nada pago`
    }
  } 
  // Se está totalmente paga e tem glosa, considera conciliada
  else if (valorPago && valorPago >= valorLiquido && valorLiquido > 0) {
    finalStatus = 'conciliada'
    tooltip = `✅ Guia conciliada - Pago: R$ ${valorPago.toLocaleString('pt-BR')} | Glosa: R$ ${(valorGlosa || 0).toLocaleString('pt-BR')}`
  }
  // Se tem recurso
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
      tooltip = quantidadeRecursos > 1 
        ? `${quantidadeRecursos} recursos protocolados - aguardando decisão`
        : '⏳ Glosa contestada via recurso - aguardando decisão'
    }
  } 
  else if (status === 'pendente') {
    finalStatus = 'pendente'
    tooltip = '⏳ Aguardando processamento'
  } 
  else if (status === 'cancelada') {
    finalStatus = 'cancelada'
    tooltip = '✗ Guia cancelada'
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
    com_glosa: valorPago > 0 ? `Glosa Parcial (Pago: ${((valorPago/valorLiquido)*100).toFixed(0)}%)` : 'Com Glosa',
    conciliada: 'Conciliada',
    cancelada: 'Cancelada',
    em_recurso: quantidadeRecursos > 1 ? `${quantidadeRecursos}x Recursos` : 'Em Recurso'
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
// COMPONENTE: ModalPagamento COM LÓGICA CORRETA DE GLOSA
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
  const valorGlosaOriginal = Number(guia.valor_glosa_original) || valorGlosa
  const valorPagoExistente = Number(guia.valor_pago_guia) || 0
  const valorLiquido = valorInformado - valorGlosa // Valor que deve ser pago
  const valorMaximo = valorLiquido // Máximo que pode ser pago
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
    
    // Calcula se o pagamento é parcial (menor que o valor líquido)
    const isPartial = valor < valorLiquido && valor > 0
    
    onConfirm(guia.id, valor, possuiRecurso, recursoInfo, isPartial, valorGlosa, valorInformado)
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
          {/* Card de Valores */}
          <div className="bg-gray-50 p-3 rounded-lg space-y-2">
            <div className="flex justify-between items-center pb-2 border-b">
              <span className="text-sm text-gray-600 flex items-center gap-1">
                <Banknote className="w-4 h-4" />
                Valor Informado:
              </span>
              <span className="font-bold text-lg text-blue-600">R$ {valorInformado.toLocaleString('pt-BR')}</span>
            </div>
            
            {/* Glosa Original (se houver recurso) */}
            {valorGlosaOriginal > 0 && valorGlosaOriginal !== valorGlosa && (
              <div className="flex justify-between">
                <span className="text-sm text-gray-500 flex items-center gap-1">
                  <History className="w-3 h-3" />
                  Glosa Original:
                </span>
                <span className="text-sm text-gray-500 line-through">R$ {valorGlosaOriginal.toLocaleString('pt-BR')}</span>
              </div>
            )}
            
            {/* Glosa Atual */}
            <div className="flex justify-between">
              <span className="text-sm text-gray-600 flex items-center gap-1">
                <AlertCircle className="w-4 h-4 text-red-500" />
                Valor Glosa:
              </span>
              <span className="font-bold text-red-600">
                - R$ {valorGlosa.toLocaleString('pt-BR')}
                {valorGlosa > 0 && valorGlosaOriginal !== valorGlosa && (
                  <span className="text-xs text-green-600 ml-1">
                    (reduzida em R$ {(valorGlosaOriginal - valorGlosa).toLocaleString('pt-BR')})
                  </span>
                )}
              </span>
            </div>
            
            {/* Informações do Recurso */}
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
                  {recursoInfo.valor_deferido > 0 && (
                    <div className="flex justify-between text-green-600">
                      <span>Deferido:</span>
                      <strong>+ R$ {recursoInfo.valor_deferido.toLocaleString('pt-BR')}</strong>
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
            
            {/* Linha divisória */}
            <div className="border-t border-dashed my-2"></div>
            
            {/* Valor Líquido (Valor a ser pago) */}
            <div className="flex justify-between">
              <span className="text-sm font-semibold text-gray-700 flex items-center gap-1">
                <Target className="w-4 h-4 text-green-600" />
                Valor a Pagar:
              </span>
              <span className="text-xl font-bold text-green-600">
                R$ {valorLiquido.toLocaleString('pt-BR')}
              </span>
            </div>
            
            {/* Valor já pago */}
            {valorPagoExistente > 0 && !editando && (
              <div className="flex justify-between text-sm">
                <span className="text-gray-600 flex items-center gap-1">
                  <CheckCircle className="w-3 h-3 text-green-500" />
                  Valor já Conciliado:
                </span>
                <span className="font-medium text-green-600">R$ {valorPagoExistente.toLocaleString('pt-BR')}</span>
              </div>
            )}
            
            {/* Valor Restante */}
            {valorRestante > 0 && valorPagoExistente > 0 && (
              <div className="flex justify-between text-sm bg-orange-50 p-2 rounded">
                <span className="text-orange-700 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  Saldo Restante:
                </span>
                <span className="font-bold text-orange-700">R$ {valorRestante.toLocaleString('pt-BR')}</span>
              </div>
            )}
          </div>
          
          {/* Input do Valor a Pagar */}
          <div>
            <label className="block text-sm font-medium mb-1">
              {isEditMode ? '✏️ Novo Valor a Pagar (R$)' : '💵 Valor a Pagar (R$)'}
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
          
          {/* Avisos */}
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
          
          {valorPagoExistente > 0 && valorRestante > 0 && (
            <div className="bg-blue-50 p-2 rounded-lg text-xs text-blue-700">
              <Info className="w-3 h-3 inline mr-1" />
              💡 Dica: Ainda falta R$ {valorRestante.toLocaleString('pt-BR')} para quitar esta guia. Você pode complementar o pagamento agora.
            </div>
          )}
          
          {isEditMode && (
            <div className="bg-orange-50 p-2 rounded-lg text-xs text-orange-700">
              <Info className="w-3 h-3 inline mr-1" />
              ⚠️ Editando valor já conciliado. O sistema irá atualizar o valor pago.
            </div>
          )}
        </div>
        
        <div className="p-4 border-t bg-gray-50 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 border rounded-lg hover:bg-white text-sm transition-all">
            Cancelar
          </button>
          <button onClick={handleConfirm} disabled={loading} className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm flex items-center gap-2 transition-all">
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
            💡 Ao registrar o recurso, a glosa será contestada e aguardará decisão.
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
// COMPONENTE: DashboardCards
// =============================================
const DashboardCards = ({ stats, totalInformado, totalPago, totalGlosa }) => {
  const percentualConciliação = totalInformado > 0 ? (totalPago / totalInformado) * 100 : 0
  const percentualGlosa = totalInformado > 0 ? (totalGlosa / totalInformado) * 100 : 0
  
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
      <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl shadow-lg p-4 text-white transform hover:scale-105 transition-transform duration-300">
        <div className="flex items-center justify-between mb-2">
          <FileText className="w-8 h-8 opacity-80" />
          <span className="text-2xl font-bold">{stats.total}</span>
        </div>
        <p className="text-sm opacity-80">Total de Guias</p>
        <div className="mt-2 h-1 bg-white/30 rounded-full overflow-hidden">
          <div className="h-full bg-white rounded-full" style={{ width: '100%' }}></div>
        </div>
      </div>
      
      <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-xl shadow-lg p-4 text-white transform hover:scale-105 transition-transform duration-300">
        <div className="flex items-center justify-between mb-2">
          <CheckCircle className="w-8 h-8 opacity-80" />
          <span className="text-2xl font-bold">{stats.conciliadas}</span>
        </div>
        <p className="text-sm opacity-80">Conciliadas</p>
        <div className="mt-2 h-1 bg-white/30 rounded-full overflow-hidden">
          <div className="h-full bg-white rounded-full" style={{ width: `${(stats.conciliadas / stats.total) * 100}%` }}></div>
        </div>
      </div>
      
      <div className="bg-gradient-to-br from-red-500 to-red-600 rounded-xl shadow-lg p-4 text-white transform hover:scale-105 transition-transform duration-300">
        <div className="flex items-center justify-between mb-2">
          <AlertCircle className="w-8 h-8 opacity-80" />
          <span className="text-2xl font-bold">{stats.comGlosa}</span>
        </div>
        <p className="text-sm opacity-80">Com Glosa</p>
        <div className="mt-2 h-1 bg-white/30 rounded-full overflow-hidden">
          <div className="h-full bg-white rounded-full" style={{ width: `${(stats.comGlosa / stats.total) * 100}%` }}></div>
        </div>
        <p className="text-xs mt-1">R$ {totalGlosa.toLocaleString('pt-BR')}</p>
      </div>
      
      <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl shadow-lg p-4 text-white transform hover:scale-105 transition-transform duration-300">
        <div className="flex items-center justify-between mb-2">
          <Scale className="w-8 h-8 opacity-80" />
          <span className="text-2xl font-bold">{stats.emRecurso}</span>
        </div>
        <p className="text-sm opacity-80">Em Recurso</p>
        <div className="mt-2 h-1 bg-white/30 rounded-full overflow-hidden">
          <div className="h-full bg-white rounded-full" style={{ width: `${(stats.emRecurso / stats.total) * 100}%` }}></div>
        </div>
      </div>
      
      <div className="bg-gradient-to-br from-yellow-500 to-yellow-600 rounded-xl shadow-lg p-4 text-white transform hover:scale-105 transition-transform duration-300">
        <div className="flex items-center justify-between mb-2">
          <PercentCircle className="w-8 h-8 opacity-80" />
          <span className="text-2xl font-bold">{percentualConciliação.toFixed(1)}%</span>
        </div>
        <p className="text-sm opacity-80">Taxa de Conciliação</p>
        <div className="mt-2 h-1 bg-white/30 rounded-full overflow-hidden">
          <div className="h-full bg-white rounded-full" style={{ width: `${percentualConciliação}%` }}></div>
        </div>
        <p className="text-xs mt-1">Glosa: {percentualGlosa.toFixed(1)}%</p>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: ResumoFinanceiro
// =============================================
const ResumoFinanceiro = ({ guias, recursosInfo }) => {
  const [expanded, setExpanded] = useState(false)
  
  const totalInformado = guias.reduce((sum, g) => sum + (g.valor_informado_guia || 0), 0)
  const totalPago = guias.reduce((sum, g) => sum + (g.valor_pago_guia || 0), 0)
  const totalGlosa = guias.reduce((sum, g) => sum + (g.valor_glosa_guia || 0), 0)
  const totalGlosaOriginal = guias.reduce((sum, g) => sum + (g.valor_glosa_original || 0), 0)
  const totalRecursosDeferidos = guias.reduce((sum, g) => sum + (g.valor_recurso_deferido || 0), 0)
  
  const valorLiquido = totalInformado - totalGlosa
  const saldoPendente = valorLiquido - totalPago
  const reducaoGlosa = totalGlosaOriginal - totalGlosa
  
  return (
    <div className="bg-white rounded-lg shadow-sm mb-6 overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full px-4 py-3 flex items-center justify-between bg-gradient-to-r from-gray-50 to-white hover:from-gray-100 transition-all"
      >
        <div className="flex items-center gap-2">
          <PiggyBank className="w-5 h-5 text-green-600" />
          <span className="font-bold text-gray-900">Resumo Financeiro Detalhado</span>
        </div>
        <ChevronDown className={`w-4 h-4 transition-transform ${expanded ? 'rotate-180' : ''}`} />
      </button>
      
      {expanded && (
        <div className="p-4 border-t space-y-3 animate-in slide-down duration-200">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center p-3 bg-blue-50 rounded-lg">
              <p className="text-xs text-gray-500">💰 Valor Total Informado</p>
              <p className="text-xl font-bold text-blue-600">R$ {totalInformado.toLocaleString('pt-BR')}</p>
            </div>
            <div className="text-center p-3 bg-green-50 rounded-lg">
              <p className="text-xs text-gray-500">✅ Valor Total Pago</p>
              <p className="text-xl font-bold text-green-600">R$ {totalPago.toLocaleString('pt-BR')}</p>
            </div>
            <div className="text-center p-3 bg-red-50 rounded-lg">
              <p className="text-xs text-gray-500">⚠️ Valor Total Glosa</p>
              <p className="text-xl font-bold text-red-600">R$ {totalGlosa.toLocaleString('pt-BR')}</p>
            </div>
            <div className="text-center p-3 bg-orange-50 rounded-lg">
              <p className="text-xs text-gray-500">📊 Saldo Pendente</p>
              <p className="text-xl font-bold text-orange-600">R$ {saldoPendente.toLocaleString('pt-BR')}</p>
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-sm font-medium text-gray-700 mb-2">📈 Detalhamento</p>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span>Valor Líquido a Receber:</span>
                  <strong>R$ {valorLiquido.toLocaleString('pt-BR')}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Percentual Pago:</span>
                  <strong>{totalInformado > 0 ? ((totalPago / totalInformado) * 100).toFixed(1) : 0}%</strong>
                </div>
                <div className="flex justify-between">
                  <span>Percentual de Glosa:</span>
                  <strong className="text-red-600">{totalInformado > 0 ? ((totalGlosa / totalInformado) * 100).toFixed(1) : 0}%</strong>
                </div>
              </div>
            </div>
            
            <div className="bg-purple-50 p-3 rounded-lg">
              <p className="text-sm font-medium text-gray-700 mb-2">⚖️ Recursos</p>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span>Total de Recursos:</span>
                  <strong>{Object.keys(recursosInfo).length}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Glosa Original Total:</span>
                  <strong>R$ {totalGlosaOriginal.toLocaleString('pt-BR')}</strong>
                </div>
                <div className="flex justify-between text-green-600">
                  <span>Redução via Recurso:</span>
                  <strong>R$ {reducaoGlosa.toLocaleString('pt-BR')}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Valor Deferido em Recursos:</span>
                  <strong>R$ {totalRecursosDeferidos.toLocaleString('pt-BR')}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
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

      // CORREÇÃO: Estatísticas considerando glosa parcial
      const total = guiasList.length
      
      // Guias com glosa (tem glosa > 0 E NÃO está totalmente paga)
      const comGlosa = guiasList.filter(g => {
        const valorGlosa = Number(g.valor_glosa_guia) || 0
        const valorInformado = Number(g.valor_informado_guia) || 0
        const valorPago = Number(g.valor_pago_guia) || 0
        const valorLiquido = valorInformado - valorGlosa
        
        // Tem glosa E (não tem pagamento OU pagamento menor que o valor líquido)
        return valorGlosa > 0 && (valorPago === 0 || valorPago < valorLiquido)
      }).length
      
      // Guias conciliadas (pagamento >= valor líquido)
      const conciliadas = guiasList.filter(g => {
        const valorInformado = Number(g.valor_informado_guia) || 0
        const valorGlosa = Number(g.valor_glosa_guia) || 0
        const valorPago = Number(g.valor_pago_guia) || 0
        const valorLiquido = valorInformado - valorGlosa
        
        return valorPago >= valorLiquido && valorLiquido > 0
      }).length
      
      const pendentes = guiasList.filter(g => {
        const valorInformado = Number(g.valor_informado_guia) || 0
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

  // CORREÇÃO: Lógica principal de conciliação mantendo glosa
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
      
      // REGRA 1: Se tem recurso e foi decidido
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
          notify.success(`✅ Recurso deferido! Glosa zerada. Valor pago: R$ ${valorInformadoNum.toLocaleString('pt-BR')}`)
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
          notify.success(`⚠️ Recurso deferido parcialmente! Glosa reduzida para R$ ${novoValorGlosa.toLocaleString('pt-BR')}`)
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
      // REGRA 2: Pagamento normal (com ou sem glosa)
      else if (valorPago > 0) {
        // Mantém a glosa existente
        updateData.valor_glosa_guia = valorGlosaNum
        
        // Verifica se o pagamento é total ou parcial
        const pagamentoTotal = valorPago >= valorLiquido
        
        // REGRA IMPORTANTE: Se tem glosa (>0) e pagamento parcial, mantém status "com_glosa"
        if (valorGlosaNum > 0 && !pagamentoTotal) {
          updateData.status_conciliacao = 'com_glosa' // Mantém como glosa
          notify.warning(`⚠️ Glosa parcial detectada! Valor pago: R$ ${valorPago.toLocaleString('pt-BR')} | Glosa: R$ ${valorGlosaNum.toLocaleString('pt-BR')} | Restante: R$ ${(valorLiquido - valorPago).toLocaleString('pt-BR')}`)
        } else if (pagamentoTotal) {
          updateData.status_conciliacao = 'conciliada'
          notify.success(`✅ Guia conciliada com sucesso! Valor pago: R$ ${valorPago.toLocaleString('pt-BR')}`)
        } else if (valorGlosaNum === 0) {
          updateData.status_conciliacao = valorPago >= valorInformadoNum ? 'conciliada' : 'pendente'
          notify.success(`💰 Pagamento registrado: R$ ${valorPago.toLocaleString('pt-BR')}`)
        } else {
          updateData.status_conciliacao = 'com_glosa'
          notify.info(`💳 Pagamento parcial registrado: R$ ${valorPago.toLocaleString('pt-BR')} | Faltam: R$ ${(valorLiquido - valorPago).toLocaleString('pt-BR')}`)
        }
        
        updateData.data_pagamento = valorPago > 0 ? new Date().toISOString().split('T')[0] : null
        
        // Salva glosa original se necessário
        if (valorGlosaNum > 0 && !guia.valor_glosa_original) {
          updateData.valor_glosa_original = valorGlosaNum
        }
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
      notify.success(`⚡ Recurso registrado com sucesso! Protocolo: ${numeroProtocolo || 'Não informado'}`)
      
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
    
    if (!confirm(`Deseja conciliar ${idsParaConciliar.length} guia(s) com o valor líquido (informado - glosa)?`)) {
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
        
        // Mantém glosa se existir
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
    const headers = ['Guia Prestador', 'Guia Operadora', 'Senha', 'Carteira', 'Data Início', 'Valor Informado', 'Valor Pago', 'Valor Glosa Original', 'Valor Glosa Atual', 'Valor Líquido', 'Saldo Pendente', 'Valor Recurso Deferido', 'Status Recurso', 'Status']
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

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Cabeçalho */}
      <div className="bg-white border-b px-4 py-3 sticky top-0 z-30">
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
          
          <button onClick={handleExport} className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm flex items-center gap-1.5 transition-all">
            <Download className="w-4 h-4" />
            Exportar
          </button>
        </div>
        
        {/* Ações rápidas */}
        <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t">
          <Tooltip content="Concilia todas as guias da lista">
            <button onClick={() => { setConfirmAction('todas'); setModalConfirmOpen(true) }} className="px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm flex items-center gap-1.5 transition-all">
              <CheckCircle className="w-4 h-4" /> Conciliar Todas
            </button>
          </Tooltip>
          
          <Tooltip content="Concilia apenas guias sem glosa">
            <button onClick={() => { setConfirmAction('sem_glosa'); setModalConfirmOpen(true) }} className="px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm flex items-center gap-1.5 transition-all">
              <CheckSquare className="w-4 h-4" /> Conciliar sem Glosa
            </button>
          </Tooltip>
          
          {selectedGuias.size > 0 && (
            <Tooltip content={`Concilia ${selectedGuias.size} guia(s) selecionada(s)`}>
              <button onClick={() => { setConfirmAction('selecionadas'); setModalConfirmOpen(true) }} className="px-3 py-1.5 bg-purple-600 text-white rounded-lg hover:bg-purple-700 text-sm flex items-center gap-1.5 transition-all">
                <CheckSquare className="w-4 h-4" /> Conciliar Selecionadas ({selectedGuias.size})
              </button>
            </Tooltip>
          )}
        </div>
      </div>

      <div className="p-4">
        {/* Dashboard Cards */}
        <DashboardCards stats={stats} totalInformado={totalInformado} totalPago={totalPago} totalGlosa={totalGlosa} />
        
        {/* Resumo Financeiro */}
        <ResumoFinanceiro guias={filteredGuias} recursosInfo={recursosInfo} />

        {/* Filtros */}
        <div className="bg-white rounded-lg shadow-sm p-3 mb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[250px]">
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
              className="px-3 py-1.5 border rounded-lg text-sm bg-white focus:ring-2 focus:ring-blue-500"
            >
              <option value="todas">📋 Todas</option>
              <option value="pendente">⏳ Pendentes</option>
              <option value="com_glosa">⚠️ Com Glosa</option>
              <option value="em_recurso">⚖️ Em Recurso</option>
              <option value="conciliada">✅ Conciliadas</option>
              <option value="paga">💰 Pagas</option>
            </select>
            <button onClick={carregarDados} className="p-2 border rounded-lg hover:bg-gray-50 transition-all">
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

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
                  <th className="text-right py-3 px-3 text-xs font-medium text-gray-500">💰 Informado</th>
                  <th className="text-right py-3 px-3 text-xs font-medium text-gray-500">✅ Pago</th>
                  <th className="text-right py-3 px-3 text-xs font-medium text-gray-500">⚠️ Glosa</th>
                  <th className="text-right py-3 px-3 text-xs font-medium text-gray-500">💵 Líquido</th>
                  <th className="text-center py-3 px-3 text-xs font-medium text-gray-500">📊 Status</th>
                  <th className="text-center py-3 px-3 text-xs font-medium text-gray-500">⚡ Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredGuias.length === 0 ? (
                  <tr>
                    <td colSpan="12" className="text-center py-8 text-gray-500">
                      <FileText className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                      Nenhuma guia encontrada
                    </td>
                  </tr>
                ) : (
                  filteredGuias.map((guia) => {
                    const temRecurso = !!recursosInfo[guia.id]
                    const quantidadeRecursos = temRecurso ? 1 : 0
                    const valorInformado = Number(guia.valor_informado_guia) || 0
                    const valorGlosa = Number(guia.valor_glosa_guia) || 0
                    const valorPago = Number(guia.valor_pago_guia) || 0
                    const valorLiquido = valorInformado - valorGlosa
                    const saldoPendente = valorLiquido - valorPago
                    const temGlosaParcial = valorGlosa > 0 && valorPago > 0 && valorPago < valorLiquido
                    
                    return (
                      <tr key={guia.id} className={`hover:bg-gray-50 transition-colors ${temGlosaParcial ? 'bg-yellow-50' : ''}`}>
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
                        <td className="py-3 px-3 text-sm text-right font-medium">R$ {valorInformado.toLocaleString('pt-BR')}</td>
                        <td className="py-3 px-3 text-sm text-right">
                          <span className={`${valorPago > 0 ? 'text-green-600 font-bold' : 'text-gray-500'}`}>
                            R$ {valorPago.toLocaleString('pt-BR')}
                          </span>
                          {temGlosaParcial && (
                            <div className="text-xs text-orange-500">Pago {((valorPago/valorLiquido)*100).toFixed(0)}%</div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-sm text-right">
                          {guia.valor_glosa_original > 0 && guia.valor_glosa_original !== valorGlosa && (
                            <div className="text-xs text-gray-400 line-through">R$ {guia.valor_glosa_original.toLocaleString('pt-BR')}</div>
                          )}
                          <span className={valorGlosa > 0 ? 'text-red-600 font-medium' : 'text-green-600'}>
                            R$ {valorGlosa.toLocaleString('pt-BR')}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-sm text-right font-medium text-blue-600">
                          R$ {valorLiquido.toLocaleString('pt-BR')}
                          {saldoPendente > 0 && valorPago > 0 && (
                            <div className="text-xs text-orange-500">Falta: R$ {saldoPendente.toLocaleString('pt-BR')}</div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <StatusBadge 
                            status={guia.status_conciliacao}
                            valorGlosa={valorGlosa}
                            valorPago={valorPago}
                            valorInformado={valorInformado}
                            possuiRecurso={temRecurso}
                            quantidadeRecursos={quantidadeRecursos}
                            statusRecurso={guia.status_recurso}
                          />
                          {temGlosaParcial && (
                            <div className="text-xs text-orange-500 mt-1">Pagamento Parcial</div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <Tooltip content="Visualizar detalhes">
                              <Link to={`/conciliacao/guia/${guia.id}`} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-all">
                                <Eye className="w-4 h-4" />
                              </Link>
                            </Tooltip>
                            
                            <Tooltip content={valorPago > 0 ? "Editar conciliação" : "Registrar pagamento"}>
                              <button 
                                onClick={() => { setGuiaSelecionada(guia); setModalPagamentoOpen(true) }} 
                                className="p-1.5 text-green-600 hover:bg-green-50 rounded transition-all"
                              >
                                {valorPago > 0 ? <Edit3 className="w-4 h-4" /> : <DollarSign className="w-4 h-4" />}
                              </button>
                            </Tooltip>
                            
                            {valorGlosa > 0 && !temRecurso && guia.status_recurso !== 'deferido' && (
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
                <tfoot className="bg-gray-50 border-t font-bold">
                  <tr>
                    <td colSpan="6" className="py-3 px-3 text-right">📊 TOTAIS:</td>
                    <td className="py-3 px-3 text-right text-blue-600">R$ {totalInformado.toLocaleString('pt-BR')}</td>
                    <td className="py-3 px-3 text-right text-green-600">R$ {totalPago.toLocaleString('pt-BR')}</td>
                    <td className="py-3 px-3 text-right text-red-600">R$ {totalGlosa.toLocaleString('pt-BR')}</td>
                    <td className="py-3 px-3 text-right text-blue-600">R$ {(totalInformado - totalGlosa).toLocaleString('pt-BR')}</td>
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
    </div>
  )
}
