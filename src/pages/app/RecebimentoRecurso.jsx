import { swalConfirmText, swalInfo } from '../../lib/swal'
import { useState, useEffect, useMemo, useCallback } from 'react'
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
  FileCheck, Clipboard, MessageSquare, Layers, Grid3x3, LayoutGrid, ListChecks, Upload, Printer
} from 'lucide-react'

const elementosXmlPorNome = (elemento, nome) => Array.from(elemento?.getElementsByTagNameNS?.('*', nome) || [])
const textoXml = (elemento, nome) => elementosXmlPorNome(elemento, nome)[0]?.textContent?.trim() || ''
const normalizarIdentificadorTiss = (valor) => String(valor || '').trim().replace(/^0+(?=\d)/, '')

// =============================================
// COMPONENTE: StatusBadge
// =============================================
const StatusBadge = ({ status, valorGlosa, valorPago, possuiRecurso, quantidadeRecursos, protocolo }) => {
  let finalStatus = status
  let tooltip = ''
  
  if (status === 'conciliada' || (valorPago && valorPago > 0)) {
    finalStatus = 'conciliada'
    tooltip = protocolo ? `Conciliada - Protocolo: ${protocolo}` : 'Guia conciliada - pagamento confirmado'
  } else if (possuiRecurso) {
    finalStatus = 'em_recurso'
    tooltip = quantidadeRecursos > 1 
      ? `${quantidadeRecursos} recursos protocolados - aguardando decisão`
      : 'Glosa contestada via recurso - aguardando decisão'
  } else if (valorGlosa && valorGlosa > 0) {
    finalStatus = 'com_glosa'
    tooltip = 'Guia com glosa - valor não pago'
  } else if (status === 'pendente') {
    finalStatus = 'pendente'
    tooltip = 'Aguardando processamento'
  } else if (status === 'cancelada') {
    finalStatus = 'cancelada'
    tooltip = 'Guia cancelada'
  } else if (status === 'glosa_mantida') {
    finalStatus = 'glosa_mantida'
    tooltip = 'Glosa mantida após análise'
  }
  
  const styles = {
    pendente: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    com_glosa: 'bg-red-100 text-red-700 border-red-200',
    conciliada: 'bg-green-100 text-green-700 border-green-200',
    cancelada: 'bg-gray-100 text-gray-700 border-gray-200',
    em_recurso: 'bg-blue-100 text-blue-700 border-blue-200',
    glosa_mantida: 'bg-orange-100 text-orange-700 border-orange-200'
  }
  
  const labels = {
    pendente: 'Pendente',
    com_glosa: 'Com Glosa',
    conciliada: 'Conciliada',
    cancelada: 'Cancelada',
    em_recurso: 'Em Recurso',
    glosa_mantida: 'Glosa Mantida'
  }
  
  const icons = {
    pendente: <Clock className="w-3 h-3" />,
    com_glosa: <AlertCircle className="w-3 h-3" />,
    conciliada: <CheckCircle className="w-3 h-3" />,
    cancelada: <XCircle className="w-3 h-3" />,
    em_recurso: <Scale className="w-3 h-3" />,
    glosa_mantida: <AlertCircle className="w-3 h-3" />
  }
  
  return (
    <span 
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${styles[finalStatus] || 'bg-gray-100 text-gray-700 border-gray-200'}`}
      title={tooltip}
    >
      {icons[finalStatus]}
      {labels[finalStatus] || finalStatus}
      {protocolo && (
        <span className="ml-1 text-[10px] opacity-70">📋</span>
      )}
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
        <div className="absolute z-50 px-2 py-1 text-xs text-white bg-gray-900 rounded shadow-lg -top-8 left-1/2 transform -translate-x-1/2 whitespace-nowrap max-w-xs">
          {content}
          <div className="absolute w-2 h-2 bg-gray-900 transform rotate-45 -bottom-1 left-1/2 -translate-x-1/2"></div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: StatCard
// =============================================
const StatCard = ({ label, value, icon: Icon, color }) => {
  const colors = {
    blue: 'border-blue-500 bg-blue-50 text-blue-600',
    green: 'border-green-500 bg-green-50 text-green-600',
    red: 'border-red-500 bg-red-50 text-red-600',
    purple: 'border-purple-500 bg-purple-50 text-purple-600',
    yellow: 'border-yellow-500 bg-yellow-50 text-yellow-600',
    orange: 'border-orange-500 bg-orange-50 text-orange-600',
    indigo: 'border-indigo-500 bg-indigo-50 text-indigo-600',
    emerald: 'border-emerald-500 bg-emerald-50 text-emerald-600'
  }
  
  return (
    <div className={`bg-white rounded-xl shadow-sm p-4 border-l-4 ${colors[color] || colors.blue}`}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">{label}</p>
          <p className="text-xl font-bold text-gray-900 mt-1">{value}</p>
        </div>
        <div className={`p-2 rounded-lg ${colors[color] || colors.blue}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: ModalConfirmacao
// =============================================
const ModalConfirmacao = ({ isOpen, onClose, onConfirm, title, message, loading }) => {
  if (!isOpen) return null
  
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
          <button onClick={onConfirm} disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm text-white hover:bg-green-700 sm:w-auto">
            {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            Confirmar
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
      const orConditions = [
        `metadata->>numero_guia_origem.eq.${guia.numero_guia_prestador}`,
        `metadata->>numero_guia_origem.eq.${guia.numero_guia_operadora}`
      ].filter(Boolean).join(',')
      
      const { data: recursosList, error } = await supabase
        .from('recursos')
        .select('*')
        .eq('conciliacao_id', guia.conciliacao_id)
        .or(orConditions)
        .order('created_at', { ascending: false })
      
      let recursosFiltrados = []
      if (recursosList && recursosList.length > 0) {
        recursosFiltrados = recursosList.filter(r => {
          if (guia.senha && r.metadata?.senha && r.metadata.senha !== guia.senha) {
            return false
          }
          return true
        })
      }
      
      if (recursosFiltrados && recursosFiltrados.length > 0) {
        setPossuiRecurso(true)
        const valorTotalSolicitado = recursosFiltrados.reduce((sum, r) => sum + (r.valor_solicitado || 0), 0)
        const valorTotalDeferido = recursosFiltrados.reduce((sum, r) => sum + (r.valor_deferido || 0), 0)
        const valorTotalIndeferido = recursosFiltrados.reduce((sum, r) => sum + (Number(r.metadata?.valor_indeferido) || 0), 0)
        
        setRecursoInfo({
          ...recursosFiltrados[0],
          valor_solicitado_total: valorTotalSolicitado,
          valor_deferido_total: valorTotalDeferido,
          valor_indeferido_total: valorTotalIndeferido,
          quantidade_recursos: recursosFiltrados.length,
          recursos: recursosFiltrados
        })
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
      void swalInfo('Aviso', 'Informe um valor válido')
      return
    }
    
    if (valor > valorMaximo && valorMaximo > 0) {
      void swalInfo('Aviso', `Valor não pode ser maior que R$ ${valorMaximo.toLocaleString('pt-BR')}`)
      return
    }
    
    if (valor > 0 && !numeroProtocolo.trim()) {
      void swalInfo('Aviso', 'Informe o número do protocolo de recebimento')
      return
    }
    
    onConfirm(guia.id, valor, possuiRecurso, recursoInfo, {
      protocolo: numeroProtocolo,
      data_protocolo: dataProtocolo,
      tipo_protocolo: tipoProtocolo
    })
  }
  
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4">
      <div className="max-h-[calc(100dvh-1rem)] w-full overflow-y-auto rounded-xl bg-white shadow-2xl sm:max-h-[90vh] sm:max-w-md">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b bg-gradient-to-r from-green-50 to-emerald-50 p-3 sm:p-4">
          <div className="min-w-0">
            <h3 className="font-bold text-gray-900">
              {isEditMode ? 'Editar Conciliação' : 'Registrar Pagamento'}
            </h3>
            <p className="break-all text-sm text-gray-600">Guia: {guia.numero_guia_prestador || guia.numero_guia_operadora}</p>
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
            {possuiRecurso && recursoInfo && (
              <div className="bg-blue-50 p-3 rounded-lg border border-blue-200">
                <div className="flex items-center gap-2 mb-2">
                  <Scale className="w-4 h-4 text-blue-600" />
                  <span className="font-medium text-blue-800">
                    {recursoInfo.quantidade_recursos > 1 
                      ? `${recursoInfo.quantidade_recursos} Recursos em Andamento` 
                      : 'Recurso em Andamento'}
                  </span>
                  <button 
                    onClick={() => setMostrarDetalhesRecursos(!mostrarDetalhesRecursos)}
                    className="text-xs text-blue-600 hover:text-blue-800"
                  >
                    {mostrarDetalhesRecursos ? 'Ocultar' : 'Ver detalhes e justificativas'}
                  </button>
                </div>
                {mostrarDetalhesRecursos && recursoInfo.recursos?.map((rec, idx) => {
                  const isExpanded = recursoExpandido === rec.id
                  return (
                    <div key={rec.id} className="mt-2 text-xs border-t border-blue-100 pt-2 first:border-t-0 first:pt-0">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <p><strong>Protocolo:</strong> {rec.numero_protocolo || 'N/A'}</p>
                          <p><strong>Solicitado:</strong> R$ {rec.valor_solicitado?.toLocaleString('pt-BR')}</p>
                          <p><strong>Status:</strong> {rec.status === 'deferido' ? '✅ Deferido' : 
                                                      rec.status === 'parcialmente_deferido' ? '🔄 Parcialmente Deferido' : 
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
                      {isExpanded && (
                        <div className="mt-2 p-2 bg-white/70 rounded border border-blue-200">
                          <p className="text-gray-700 flex items-start gap-1">
                            <MessageSquare className="w-3 h-3 mt-0.5 text-blue-500 flex-shrink-0" />
                            <span className="whitespace-pre-wrap break-words">{rec.justificativa || 'Justificativa não informada'}</span>
                          </p>
                        </div>
                      )}
                    </div>
                  )
                })}
                <p className="text-xs text-blue-600 mt-2 pt-2 border-t border-blue-200">
                  Valor total solicitado: <strong>R$ {(recursoInfo.valor_solicitado_total || recursoInfo.valor_solicitado)?.toLocaleString('pt-BR')}</strong>
                </p>
              </div>
            )}
            {valorPagoExistente > 0 && !editando && (
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Valor já Conciliado:</span>
                <span className="font-bold text-green-600">R$ {valorPagoExistente.toLocaleString('pt-BR')}</span>
              </div>
            )}
            <div className="flex justify-between pt-2 border-t border-dashed">
              <span className="text-sm font-semibold text-gray-700">Valor a Conciliar:</span>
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
            <p className="text-xs text-gray-500 mt-1">
              Valor máximo permitido: R$ {valorMaximo.toLocaleString('pt-BR')}
            </p>
          </div>

          <div className="border-t pt-4">
            <div className="flex items-center gap-2 mb-3">
              <FileCheck className="w-4 h-4 text-blue-600" />
              <h4 className="font-medium text-sm text-gray-700">Protocolo de Recebimento</h4>
            </div>
            
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Número do Protocolo *
                </label>
                <input
                  type="text"
                  value={numeroProtocolo}
                  onChange={(e) => setNumeroProtocolo(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 border rounded-lg text-sm font-mono"
                  placeholder="Ex: PROTO-2024-001"
                />
                <p className="text-xs text-gray-400 mt-1">
                  Obrigatório para registrar pagamento
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Data do Protocolo
                  </label>
                  <input
                    type="date"
                    value={dataProtocolo}
                    onChange={(e) => setDataProtocolo(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Tipo de Protocolo
                  </label>
                  <select
                    value={tipoProtocolo}
                    onChange={(e) => setTipoProtocolo(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-white"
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
            <div className="bg-yellow-50 p-2 rounded-lg text-xs text-yellow-700">
              <Info className="w-3 h-3 inline mr-1" />
              Editando valor já conciliado. O sistema irá atualizar o valor e o protocolo.
            </div>
          )}
        </div>
        
        <div className="sticky bottom-0 flex flex-col-reverse gap-2 border-t bg-gray-50 p-3 sm:flex-row sm:justify-end sm:p-4">
          <button onClick={onClose} className="w-full rounded-lg border px-4 py-2 text-sm hover:bg-white sm:w-auto">
            Cancelar
          </button>
          <button onClick={handleConfirm} disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm text-white hover:bg-green-700 sm:w-auto">
            {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            {isEditMode ? 'Atualizar' : 'Registrar Pagamento'}
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: ModalVisualizacaoGuia
// =============================================
const ModalVisualizacaoGuia = ({ isOpen, onClose, guia }) => {
  const [activeTab, setActiveTab] = useState('principal')
  const [recursosDaGuia, setRecursosDaGuia] = useState([])
  const [loadingRecursos, setLoadingRecursos] = useState(false)
  const [itensGuia, setItensGuia] = useState([])
  const [loadingItens, setLoadingItens] = useState(false)
  
  useEffect(() => {
    if (isOpen && guia?.id) {
      carregarRecursosDaGuia()
      carregarItensDaGuia()
    }
  }, [isOpen, guia])
  
  const carregarRecursosDaGuia = async () => {
    if (!guia?.id) return
    setLoadingRecursos(true)
    try {
      const orConditions = [
        `metadata->>numero_guia_origem.eq.${guia.numero_guia_prestador}`,
        `metadata->>numero_guia_origem.eq.${guia.numero_guia_operadora}`
      ].filter(Boolean).join(',')
      
      const { data } = await supabase
        .from('recursos')
        .select('*')
        .eq('conciliacao_id', guia.conciliacao_id)
        .or(orConditions)
        .order('created_at', { ascending: false })
      
      let recursosFiltrados = []
      if (data && data.length > 0) {
        recursosFiltrados = data.filter(r => {
          if (guia.senha && r.metadata?.senha && r.metadata.senha !== guia.senha) {
            return false
          }
          return true
        })
      }
      setRecursosDaGuia(recursosFiltrados || [])
    } catch (error) {
      console.error('Erro ao carregar recursos da guia:', error)
    } finally {
      setLoadingRecursos(false)
    }
  }
  
  const carregarItensDaGuia = async () => {
    if (!guia?.id) return
    setLoadingItens(true)
    try {
      const itens = []
      
      if (guia.itens) {
        let itensArray = []
        if (typeof guia.itens === 'string') {
          try {
            itensArray = JSON.parse(guia.itens)
          } catch (e) {
            itensArray = []
          }
        } else if (Array.isArray(guia.itens)) {
          itensArray = guia.itens
        }
        
        itensArray.forEach((item, index) => {
          itens.push({
            id: `item_${index}`,
            sequencial_item: item.sequencial_item || (index + 1),
            codigo_procedimento: item.codigo_procedimento || '',
            descricao_procedimento: item.descricao_procedimento || '',
            data_realizacao: item.data_realizacao || '',
            valor: item.valor || item.valor_glosa || 0,
            valor_glosa: item.valor_glosa || 0,
            codigo_glosa: item.codigo_glosa || '',
            codigo_tabela: item.codigo_tabela || '',
            grau_participacao: item.grau_participacao || '',
            quantidade: item.quantidade || 1
          })
        })
      }
      
      if (itens.length === 0 && guia.metadata && guia.metadata.itens) {
        const itensArray = guia.metadata.itens
        itensArray.forEach((item, index) => {
          itens.push({
            id: `item_${index}`,
            sequencial_item: item.sequencial_item || (index + 1),
            codigo_procedimento: item.codigo_procedimento || '',
            descricao_procedimento: item.descricao_procedimento || '',
            data_realizacao: item.data_realizacao || '',
            valor: item.valor || item.valor_glosa || 0,
            valor_glosa: item.valor_glosa || 0,
            codigo_glosa: item.codigo_glosa || '',
            codigo_tabela: item.codigo_tabela || '',
            grau_participacao: item.grau_participacao || '',
            quantidade: item.quantidade || 1
          })
        })
      }
      
      setItensGuia(itens)
    } catch (error) {
      console.error('Erro ao carregar itens da guia:', error)
      setItensGuia([])
    } finally {
      setLoadingItens(false)
    }
  }
  
  if (!isOpen || !guia) return null

  const formatarDate = (data) => {
    if (!data) return 'N/A'
    return new Date(data).toLocaleDateString('pt-BR')
  }

  const formatarValor = (valor) => {
    return `R$ ${(valor || 0).toLocaleString('pt-BR')}`
  }

  const outrasDespesas = (() => {
    const origem = guia.outras_despesas || guia.metadata?.outras_despesas || []
    if (Array.isArray(origem)) return origem
    if (typeof origem === 'string') {
      try { return JSON.parse(origem) } catch (e) { return [] }
    }
    return []
  })()
  const somarDespesas = (tipos) => outrasDespesas.reduce((total, despesa) => {
    const tipo = String(despesa.tipo || despesa.categoria || despesa.codigo || '').toLowerCase()
    return tipos.some(item => tipo.includes(item)) ? total + (Number(despesa.valor || despesa.valor_total) || 0) : total
  }, 0)
  const resumoDespesas = {
    procedimentos: Number(guia.valor_procedimentos) || itensGuia.reduce((total, item) => total + (Number(item.valor) || 0), 0),
    diarias: Number(guia.valor_diarias || guia.metadata?.valor_diarias) || somarDespesas(['diaria']),
    taxas: Number(guia.valor_taxas_alugueis || guia.metadata?.valor_taxas_alugueis) || somarDespesas(['taxa', 'aluguel']),
    materiais: Number(guia.valor_materiais || guia.metadata?.valor_materiais) || somarDespesas(['material']),
    medicamentos: Number(guia.valor_medicamentos || guia.metadata?.valor_medicamentos) || somarDespesas(['medicamento']),
    opme: Number(guia.valor_opme || guia.metadata?.valor_opme) || somarDespesas(['opme', 'ortese', 'prótese', 'protese'])
  }

  const imprimirGuia = () => {
    const escapar = (valor) => String(valor ?? '').replace(/[&<>"']/g, caractere => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[caractere])
    const linhasProcedimentos = itensGuia.map(item => `<tr><td>${escapar(item.sequencial_item)}</td><td>${escapar(item.codigo_procedimento)}</td><td>${escapar(item.descricao_procedimento)}</td><td>${escapar(formatarDate(item.data_realizacao))}</td><td class="valor">${escapar(formatarValor(item.valor))}</td><td class="valor">${escapar(formatarValor(item.valor_glosa))}</td></tr>`).join('')
    const linhasRecursos = recursosDaGuia.map(recurso => `<tr><td>${escapar(recurso.numero_protocolo || '-')}</td><td>${escapar(recurso.status)}</td><td class="valor">${escapar(formatarValor(recurso.valor_solicitado))}</td><td class="valor">${escapar(formatarValor(recurso.valor_deferido))}</td><td>${escapar(recurso.parecer || '-')}</td></tr>`).join('')
    const janela = window.open('', '_blank', 'width=1000,height=800')
    if (!janela) { notify.error('Permita pop-ups para imprimir a guia.'); return }
    janela.document.write(`<!doctype html><html><head><title>Guia ${escapar(guia.numero_guia_prestador || guia.numero_guia_operadora)}</title><style>@page{size:A4;margin:12mm}body{font-family:Arial,sans-serif;color:#111;font-size:12px}h1{font-size:20px;margin:0}h2{font-size:14px;border-bottom:1px solid #bbb;padding-bottom:4px;margin-top:20px}.cabecalho{display:flex;justify-content:space-between;margin-bottom:20px}.grade{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.campo{border:1px solid #ddd;padding:8px}.rotulo{font-size:10px;color:#666}.valor{font-weight:bold;text-align:right}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ccc;padding:6px;text-align:left}th{background:#f3f4f6}.rodape{margin-top:24px;font-size:10px;color:#666;text-align:center}@media print{button{display:none}}</style></head><body><div class="cabecalho"><div><h1>Visualização da Guia</h1><div>MedSync • Documento para conferência</div></div><div>Impresso em ${escapar(new Date().toLocaleString('pt-BR'))}</div></div><h2>Identificação</h2><div class="grade"><div class="campo"><div class="rotulo">Guia prestador</div>${escapar(guia.numero_guia_prestador || '-')}</div><div class="campo"><div class="rotulo">Guia operadora</div>${escapar(guia.numero_guia_operadora || '-')}</div><div class="campo"><div class="rotulo">Beneficiário</div>${escapar(guia.nome_beneficiario || '-')}</div><div class="campo"><div class="rotulo">Senha</div>${escapar(guia.senha || '-')}</div><div class="campo"><div class="rotulo">Carteira</div>${escapar(guia.numero_carteira || '-')}</div><div class="campo"><div class="rotulo">Status</div>${escapar(guia.status_conciliacao || '-')}</div></div><h2>Valores</h2><div class="grade"><div class="campo"><div class="rotulo">Informado</div>${escapar(formatarValor(guia.valor_informado_guia))}</div><div class="campo"><div class="rotulo">Pago</div>${escapar(formatarValor(guia.valor_pago_guia))}</div><div class="campo"><div class="rotulo">Glosa</div>${escapar(formatarValor(guia.valor_glosa_guia))}</div><div class="campo"><div class="rotulo">Glosa aceita</div>${escapar(formatarValor(guia.valor_glosa_aceito))}</div></div><h2>Procedimentos</h2><table><thead><tr><th>Seq.</th><th>Código</th><th>Descrição</th><th>Data</th><th>Valor</th><th>Glosa</th></tr></thead><tbody>${linhasProcedimentos || '<tr><td colspan="6">Nenhum procedimento</td></tr>'}</tbody></table><h2>Recursos</h2><table><thead><tr><th>Protocolo</th><th>Status</th><th>Solicitado</th><th>Deferido</th><th>Parecer</th></tr></thead><tbody>${linhasRecursos || '<tr><td colspan="5">Nenhum recurso</td></tr>'}</tbody></table><div class="rodape">Documento gerado pelo MedSync</div><script>window.onload=()=>{window.print()}<\/script></body></html>`)
    janela.document.close()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4">
      <div className="flex max-h-[calc(100dvh-1rem)] w-full flex-col overflow-hidden rounded-xl bg-white shadow-2xl sm:max-h-[90vh] sm:max-w-5xl">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b bg-gradient-to-r from-blue-50 to-indigo-50 p-3 sm:items-center sm:p-4">
          <div className="min-w-0">
            <h3 className="font-bold text-gray-900 flex items-center gap-2">
              <Eye className="w-5 h-5 text-blue-600" />
              Visualização da Guia
            </h3>
            <p className="break-all text-sm text-gray-600">
              {guia.tipo_guia || 'Guia'} | {guia.numero_guia_prestador || guia.numero_guia_operadora}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button onClick={imprimirGuia} className="hidden items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-700 sm:flex">
              <Printer className="w-4 h-4" /> Imprimir guia
            </button>
            <button onClick={onClose} className="p-1.5 hover:bg-white/50 rounded"><X className="w-5 h-5" /></button>
          </div>
        </div>

        <div className="flex gap-2 px-4 pt-3 border-b bg-gray-50 shrink-0 overflow-x-auto">
          <button
            onClick={() => setActiveTab('principal')}
            className={`px-3 py-1.5 text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap ${
              activeTab === 'principal' 
                ? 'bg-white text-blue-600 border-t border-l border-r' 
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <FileText className="w-4 h-4 inline mr-1" /> Dados Principais
          </button>
          <button
            onClick={() => setActiveTab('procedimentos')}
            className={`px-3 py-1.5 text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap ${
              activeTab === 'procedimentos' 
                ? 'bg-white text-blue-600 border-t border-l border-r' 
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Activity className="w-4 h-4 inline mr-1" /> Procedimentos ({itensGuia.length})
          </button>
          <button
            onClick={() => setActiveTab('protocolo')}
            className={`px-3 py-1.5 text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap ${
              activeTab === 'protocolo' 
                ? 'bg-white text-blue-600 border-t border-l border-r' 
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <FileCheck className="w-4 h-4 inline mr-1" /> Protocolo
          </button>
          <button
            onClick={() => setActiveTab('recursos')}
            className={`px-3 py-1.5 text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap ${
              activeTab === 'recursos' 
                ? 'bg-white text-blue-600 border-t border-l border-r' 
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Scale className="w-4 h-4 inline mr-1" /> Recursos ({recursosDaGuia.length})
          </button>
          <button
            onClick={() => setActiveTab('despesas')}
            className={`px-3 py-1.5 text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap ${
              activeTab === 'despesas' 
                ? 'bg-white text-blue-600 border-t border-l border-r' 
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Receipt className="w-4 h-4 inline mr-1" /> Outras Despesas
          </button>
          <button
            onClick={() => setActiveTab('internacao')}
            className={`px-3 py-1.5 text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap ${
              activeTab === 'internacao' 
                ? 'bg-white text-blue-600 border-t border-l border-r' 
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Building2 className="w-4 h-4 inline mr-1" /> Internação
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {activeTab === 'principal' && (
            <div className="space-y-4">
              <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                <h4 className="font-medium text-sm text-blue-800 mb-3 flex items-center gap-2">
                  <CreditCardIcon className="w-4 h-4" /> Dados da Guia
                </h4>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-gray-500">Nº Guia Prestador</p>
                    <p className="font-mono font-medium">{guia.numero_guia_prestador || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Nº Guia Operadora</p>
                    <p className="font-mono font-medium">{guia.numero_guia_operadora || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Senha</p>
                    <p className="font-mono font-medium">{guia.senha || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Nº Carteira</p>
                    <p className="font-mono font-medium">{guia.numero_carteira || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Nº Lote</p>
                    <p className="font-mono font-medium">{guia.numero_lote || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Protocolo</p>
                    <p className="font-mono font-medium">{guia.numero_protocolo || '-'}</p>
                  </div>
                </div>
              </div>

              <div className="bg-gray-50 rounded-lg p-4 border">
                <h4 className="font-medium text-sm mb-3 flex items-center gap-2">
                  <User className="w-4 h-4 text-green-600" /> Dados do Beneficiário
                </h4>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                  <div className="col-span-2 md:col-span-4">
                    <p className="text-xs text-gray-500">Nome</p>
                    <p className="font-medium">{guia.nome_beneficiario || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">CNS</p>
                    <p className="font-medium">{guia.cns || '-'}</p>
                  </div>
                </div>
              </div>

              <div className="bg-green-50 rounded-lg p-4 border border-green-200">
                <h4 className="font-medium text-sm mb-3 flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-green-600" /> Valores da Guia
                </h4>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-gray-500">Valor Informado</p>
                    <p className="font-bold text-blue-600">{formatarValor(guia.valor_informado_guia)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Valor Processado</p>
                    <p className="font-medium">{formatarValor(guia.valor_processado_guia)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Valor Pago</p>
                    <p className="font-bold text-green-600">{formatarValor(guia.valor_pago_guia)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Valor Glosa</p>
                    <p className="font-bold text-red-600">{formatarValor(guia.valor_glosa_guia)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Glosa Aceita</p>
                    <p className="font-bold text-orange-600">{formatarValor(guia.valor_glosa_aceito)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Recurso Deferido</p>
                    <p className="font-bold text-emerald-600">{formatarValor(guia.valor_recurso_deferido)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Recurso Indeferido</p>
                    <p className="font-bold text-orange-600">{formatarValor(guia.valor_recurso_indeferido)}</p>
                  </div>
                </div>
              </div>

              <div className="bg-yellow-50 rounded-lg p-4 border border-yellow-200">
                <h4 className="font-medium text-sm mb-3 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-yellow-600" /> Informações de Glosa
                </h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-gray-500">Código Glosa</p>
                    <p className="font-mono font-medium text-red-600">{guia.codigo_glosa || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Descrição Glosa</p>
                    <p className="font-medium">{guia.descricao_glosa || '-'}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-xs text-gray-500">Motivo</p>
                    <p className="font-medium">{guia.motivo_glosa || '-'}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'procedimentos' && (
            <div className="space-y-3">
              {loadingItens ? (
                <div className="flex justify-center py-8">
                  <Loader className="w-8 h-8 animate-spin text-blue-600" />
                </div>
              ) : itensGuia.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <Activity className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                  <p>Nenhum procedimento encontrado para esta guia</p>
                </div>
              ) : (
                itensGuia.map((item, idx) => (
                  <div key={item.id || idx} className="bg-white border rounded-lg p-4 hover:shadow-md transition-shadow">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-mono bg-gray-100 px-2 py-0.5 rounded">
                            Seq: {item.sequencial_item}
                          </span>
                          {item.codigo_glosa && (
                            <span className="text-xs text-red-600 bg-red-50 px-2 py-0.5 rounded-full">
                              Glosa: {item.codigo_glosa}
                            </span>
                          )}
                        </div>
                        <p className="font-medium text-sm">{item.descricao_procedimento || 'Procedimento não especificado'}</p>
                        <div className="flex flex-wrap gap-3 mt-1 text-xs text-gray-500">
                          <span>Código: {item.codigo_procedimento || '-'}</span>
                          <span>Tabela: {item.codigo_tabela || '-'}</span>
                          <span>Grau: {item.grau_participacao || '-'}</span>
                          <span>Qtd: {item.quantidade || 1}</span>
                          {item.data_realizacao && (
                            <span>Data: {formatarDate(item.data_realizacao)}</span>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-purple-600">{formatarValor(item.valor)}</p>
                        {item.valor_glosa > 0 && (
                          <p className="text-xs text-red-500">Glosa: {formatarValor(item.valor_glosa)}</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'protocolo' && (
            <div className="space-y-4">
              <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                <h4 className="font-medium text-sm text-blue-800 mb-3 flex items-center gap-2">
                  <FileCheck className="w-4 h-4" /> Protocolo de Recebimento
                </h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-gray-500">Número do Protocolo</p>
                    <p className="font-mono font-bold text-blue-700">
                      {guia.protocolo_recebimento || 'Não registrado'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Data do Protocolo</p>
                    <p className="font-medium">
                      {guia.data_protocolo_recebimento ? formatarDate(guia.data_protocolo_recebimento) : 'Não registrado'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Tipo de Protocolo</p>
                    <p className="font-medium">
                      {guia.tipo_protocolo_recebimento ? 
                        guia.tipo_protocolo_recebimento.charAt(0).toUpperCase() + guia.tipo_protocolo_recebimento.slice(1) : 
                        'Não registrado'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Status da Conciliação</p>
                    <StatusBadge 
                      status={guia.status_conciliacao}
                      valorPago={guia.valor_pago_guia}
                      valorGlosa={guia.valor_glosa_guia}
                      protocolo={guia.protocolo_recebimento}
                    />
                  </div>
                </div>
                {guia.protocolo_recebimento && (
                  <div className="mt-3 pt-3 border-t border-blue-200">
                    <p className="text-xs text-gray-500">Protocolo informado no recebimento</p>
                    <p className="text-sm font-mono text-blue-600">{guia.protocolo_recebimento}</p>
                  </div>
                )}
              </div>

              <div className="bg-gray-50 rounded-lg p-4 border">
                <h4 className="font-medium text-sm mb-3 flex items-center gap-2">
                  <Clipboard className="w-4 h-4 text-gray-600" />
                  Histórico de Conciliação
                </h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between border-b pb-2">
                    <span className="text-gray-500">Data da Conciliação:</span>
                    <span className="font-medium">{guia.data_conciliacao ? formatarDate(guia.data_conciliacao) : 'Não conciliada'}</span>
                  </div>
                  <div className="flex justify-between border-b pb-2">
                    <span className="text-gray-500">Última Atualização:</span>
                    <span className="font-medium">{guia.updated_at ? formatarDate(guia.updated_at) : 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Conciliado por:</span>
                    <span className="font-medium">{guia.conciliado_por || 'Sistema'}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'recursos' && (
            <div className="space-y-4">
              <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
                <div className="flex items-center gap-2 mb-3">
                  <Scale className="w-5 h-5 text-purple-600" />
                  <h4 className="font-medium text-purple-800">Recursos Associados</h4>
                  <span className="text-xs bg-purple-200 text-purple-700 px-2 py-0.5 rounded-full">
                    {recursosDaGuia.length} registro(s)
                  </span>
                </div>
                
                {loadingRecursos ? (
                  <div className="flex justify-center py-4"><Loader className="w-6 h-6 animate-spin text-purple-600" /></div>
                ) : recursosDaGuia.length === 0 ? (
                  <p className="text-sm text-gray-500">Nenhum recurso registrado para esta guia.</p>
                ) : (
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {recursosDaGuia.map((recurso, idx) => (
                      <div key={recurso.id} className="bg-white rounded-lg border border-purple-100 p-3 shadow-sm">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-sm font-medium text-purple-700">
                                Protocolo: {recurso.numero_protocolo || 'N/A'}
                              </span>
                              <span className={`text-xs px-2 py-0.5 rounded-full ${
                                recurso.status === 'deferido' ? 'bg-green-100 text-green-700' :
                                recurso.status === 'parcialmente_deferido' ? 'bg-yellow-100 text-yellow-700' :
                                recurso.status === 'aberto' ? 'bg-blue-100 text-blue-700' :
                                'bg-gray-100 text-gray-700'
                              }`}>
                                {recurso.status === 'deferido' ? '✅ Deferido' :
                                 recurso.status === 'parcialmente_deferido' ? '🔄 Parcial' :
                                 recurso.status === 'aberto' ? '⏳ Em aberto' : recurso.status}
                              </span>
                              {recurso.data_envio && (
                                <span className="text-xs text-gray-400">
                                  Enviado: {formatarDate(recurso.data_envio)}
                                </span>
                              )}
                            </div>
                            <div className="mt-1 text-xs text-gray-600 flex flex-wrap gap-3">
                              <span>Solicitado: <strong>R$ {recurso.valor_solicitado?.toLocaleString('pt-BR')}</strong></span>
                              <span>Deferido: <strong>R$ {recurso.valor_deferido?.toLocaleString('pt-BR')}</strong></span>
                              {recurso.data_resposta && (
                                <span>Resposta: {formatarDate(recurso.data_resposta)}</span>
                              )}
                            </div>
                            {recurso.justificativa && (
                              <div className="mt-2 p-2 bg-gray-50 rounded border border-gray-200">
                                <p className="text-xs text-gray-700 flex items-start gap-1">
                                  <MessageSquare className="w-3 h-3 mt-0.5 text-purple-500 flex-shrink-0" />
                                  <span className="whitespace-pre-wrap break-words"><strong>Justificativa:</strong> {recurso.justificativa}</span>
                                </p>
                              </div>
                            )}
                            {recurso.parecer && (
                              <div className="mt-1 p-2 bg-blue-50 rounded border border-blue-200">
                                <p className="text-xs text-blue-700 flex items-start gap-1">
                                  <Info className="w-3 h-3 mt-0.5 text-blue-500 flex-shrink-0" />
                                  <span><strong>Parecer da Operadora:</strong> {recurso.parecer}</span>
                                </p>
                              </div>
                            )}
                          </div>
                          <div className="text-right text-xs text-gray-400">
                            <div>ID: {recurso.id.substring(0, 8)}</div>
                            <div>Data: {formatarDate(recurso.created_at)}</div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'despesas' && (
            <div className="space-y-3">
              <div className="bg-white border rounded-lg p-4">
                <h4 className="font-medium text-sm mb-3">Resumo de Despesas</h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-gray-500">Procedimentos</p>
                    <p className="font-bold">{formatarValor(resumoDespesas.procedimentos)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Diárias</p>
                    <p className="font-bold">{formatarValor(resumoDespesas.diarias)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Taxas/Aluguéis</p>
                    <p className="font-bold">{formatarValor(resumoDespesas.taxas)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Materiais</p>
                    <p className="font-bold">{formatarValor(resumoDespesas.materiais)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Medicamentos</p>
                    <p className="font-bold">{formatarValor(resumoDespesas.medicamentos)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">OPME</p>
                    <p className="font-bold">{formatarValor(resumoDespesas.opme)}</p>
                  </div>
                </div>
              </div>
              {outrasDespesas.length > 0 && (
                <div>
                  <h4 className="font-medium text-sm mb-2 text-gray-700">Outras Despesas</h4>
                  {outrasDespesas.map((desp, idx) => (
                    <div key={idx} className="bg-white border rounded-lg p-3 mb-2">
                      <div className="flex justify-between">
                        <div>
                          <p className="font-medium text-sm">{desp.descricao}</p>
                          <p className="text-xs text-gray-500">Código: {desp.codigo}</p>
                        </div>
                        <p className="font-bold text-purple-600">{formatarValor(Number(desp.valor || desp.valor_total) || 0)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'internacao' && (
            <div className="space-y-4">
              <div className="bg-gray-50 rounded-lg p-4 border">
                <h4 className="font-medium text-sm mb-3 flex items-center gap-2">
                  <CalendarIcon className="w-4 h-4 text-blue-600" /> Período de Internação
                </h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-gray-500">Data Início Faturamento</p>
                    <p className="font-medium">{formatarDate(guia.data_inicio_fat)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Data Final Faturamento</p>
                    <p className="font-medium">{formatarDate(guia.data_final_fat)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Hora Início</p>
                    <p className="font-medium">{guia.hora_inicio_fat?.substring(0, 5) || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Hora Final</p>
                    <p className="font-medium">{guia.hora_final_fat?.substring(0, 5) || '-'}</p>
                  </div>
                </div>
              </div>

              <div className="bg-gray-50 rounded-lg p-4 border">
                <h4 className="font-medium text-sm mb-3 flex items-center gap-2">
                  <Stethoscope className="w-4 h-4 text-purple-600" /> Dados Clínicos
                </h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-gray-500">Tipo Internação</p>
                    <p className="font-medium">
                      {guia.tipo_internacao === '1' ? 'Eletiva' : 
                       guia.tipo_internacao === '2' ? 'Urgência/Emergência' : '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Regime Internação</p>
                    <p className="font-medium">
                      {guia.regime_internacao === '1' ? 'Hospitalar' : 
                       guia.regime_internacao === '2' ? 'Dia' : '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Tipo Atendimento</p>
                    <p className="font-medium">
                      {guia.tipo_atendimento === '1' ? 'Ambulatorial' : 
                       guia.tipo_atendimento === '2' ? 'Internação' : '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Caráter Atendimento</p>
                    <p className="font-medium">
                      {guia.carater_atendimento === '1' ? 'Eletivo' : 
                       guia.carater_atendimento === '2' ? 'Urgência' : 
                       guia.carater_atendimento === '3' ? 'Emergência' : '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Motivo Encerramento</p>
                    <p className="font-medium">
                      {guia.motivo_encerramento === '1' ? 'Alta Médica' : 
                       guia.motivo_encerramento === '2' ? 'Alta a Pedido' : 
                       guia.motivo_encerramento === '3' ? 'Transferência' : 
                       guia.motivo_encerramento === '4' ? 'Óbito' : '-'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-gray-50 rounded-lg p-4 border">
                <h4 className="font-medium text-sm mb-3 flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-red-600" /> Diagnósticos
                </h4>
                <div className="space-y-2 text-sm">
                  <div>
                    <p className="text-xs text-gray-500">Diagnóstico Principal (CID)</p>
                    <p className="font-mono font-medium">{guia.diagnostico || '-'}</p>
                  </div>
                </div>
              </div>

              <div className="bg-gray-50 rounded-lg p-4 border">
                <h4 className="font-medium text-sm mb-3 flex items-center gap-2">
                  <User className="w-4 h-4 text-green-600" /> Profissionais
                </h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-gray-500">Médico Solicitante</p>
                    <p className="font-medium">{guia.nome_solicitante || '-'}</p>
                    <p className="text-xs text-gray-500">CNPJ: {guia.cnpj_solicitante || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Código Prestador</p>
                    <p className="font-medium">{guia.codigo_prestador || '-'}</p>
                    <p className="text-xs text-gray-500">CNPJ: {guia.cnpj_executante || '-'}</p>
                  </div>
                </div>
                {guia.profissional_solicitante && (
                  <div className="mt-2 pt-2 border-t text-xs">
                    <p className="text-gray-500">
                      CRM: {guia.profissional_solicitante.crm} - {guia.profissional_solicitante.nome}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-col-reverse gap-2 border-t bg-gray-50 p-3 sm:flex-row sm:justify-end sm:p-4">
          <button onClick={onClose} className="w-full rounded-lg border px-4 py-2 text-sm hover:bg-white sm:w-auto">
            Fechar
          </button>
          <button onClick={() => window.print()} className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 sm:w-auto">
            <FileText className="w-4 h-4" /> Imprimir
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL - RecebimentoRecurso (OTIMIZADO)
// =============================================
export default function RecebimentoRecurso() {
  const { id } = useParams()
  const navigate = useNavigate()
  
  // Estados
  const [loading, setLoading] = useState(true)
  const [loadingProgress, setLoadingProgress] = useState({ etapa: 'Iniciando...', progresso: 0 })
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
  const [recursoSearchTerm, setRecursoSearchTerm] = useState('')
  const [recursoStatusFilter, setRecursoStatusFilter] = useState('todos')
  const [ordenacao, setOrdenacao] = useState({ campo: 'numero_guia_prestador', direcao: 'asc' })
  const [importandoRespostaXml, setImportandoRespostaXml] = useState(false)
  
  // Cache
  const [dataCache, setDataCache] = useState({
    guias: null,
    recursos: null,
    recursosInfo: null,
    lastUpdate: null
  })

  const [formData, setFormData] = useState({
    recurso_id: '',
    valor_recebido: '',
    data_recebimento: new Date().toISOString().split('T')[0],
    observacoes: ''
  })

  const handleImportarRespostaRecurso = async (event) => {
    const arquivo = event.target.files?.[0]
    event.target.value = ''
    if (!arquivo) return

    setImportandoRespostaXml(true)
    try {
      const documento = new DOMParser().parseFromString(await arquivo.text(), 'application/xml')
      if (documento.querySelector('parsererror')) throw new Error('XML inválido ou mal formatado.')
      if (textoXml(documento, 'tipoTransacao') !== 'RESPOSTA_RECURSO_GLOSA') {
        throw new Error('O arquivo não é uma RESPOSTA_RECURSO_GLOSA.')
      }

      const protocoloResposta = textoXml(documento, 'numeroProtocolo')
      const dataResposta = textoXml(documento, 'dataRegistroTransacao') || new Date().toISOString().split('T')[0]
      const respostas = elementosXmlPorNome(documento, 'respostaGuiaItens').map(item => ({
        numeroPrestador: textoXml(item, 'numeroGuiaPrestador'),
        numeroOperadora: textoXml(item, 'numeroGuiaOperadora'),
        codigoProcedimento: textoXml(item, 'codigoProcedimento'),
        valorRecursado: Number(textoXml(item, 'valorRecursado')) || 0,
        valorAcatado: Number(textoXml(item, 'valorAcatadado') || textoXml(item, 'valorAcatado')) || 0,
        justificativaOperadora: textoXml(item, 'justificativaOperadora')
      }))
      if (respostas.length === 0) throw new Error('Nenhuma guia foi encontrada na resposta do recurso.')

      const guiasPorNumero = new Map()
      guias.forEach(guia => {
        if (guia.numero_guia_prestador) guiasPorNumero.set(normalizarIdentificadorTiss(guia.numero_guia_prestador), guia)
        if (guia.numero_guia_operadora) guiasPorNumero.set(normalizarIdentificadorTiss(guia.numero_guia_operadora), guia)
      })

      // A tela pode estar com dados antigos em cache. Consulta novamente as
      // guias citadas no XML para garantir que a associação seja feita pelos
      // números persistidos no banco.
      const numerosPrestador = [...new Set(respostas.map(item => item.numeroPrestador).filter(Boolean))]
      const numerosOperadora = [...new Set(respostas.map(item => item.numeroOperadora).filter(Boolean))]
      const consultasGuias = []
      if (numerosPrestador.length > 0) {
        consultasGuias.push(supabase.from('guias_tiss').select('*').eq('conciliacao_id', id).in('numero_guia_prestador', numerosPrestador))
      }
      if (numerosOperadora.length > 0) {
        consultasGuias.push(supabase.from('guias_tiss').select('*').eq('conciliacao_id', id).in('numero_guia_operadora', numerosOperadora))
      }
      const resultadosGuias = await Promise.all(consultasGuias)
      resultadosGuias.forEach(resultado => {
        if (resultado.error) throw resultado.error
        ;(resultado.data || []).forEach(guia => {
          if (guia.numero_guia_prestador) guiasPorNumero.set(normalizarIdentificadorTiss(guia.numero_guia_prestador), guia)
          if (guia.numero_guia_operadora) guiasPorNumero.set(normalizarIdentificadorTiss(guia.numero_guia_operadora), guia)
        })
      })

      const { data: recursosBanco, error: recursosBancoError } = await supabase
        .from('recursos')
        .select('*, glosas(guia_tiss_id, metadata)')
        .eq('conciliacao_id', id)
      if (recursosBancoError) throw recursosBancoError
      const recursosDisponiveis = recursosBanco || []
      const atualizacoesPorGuia = new Map()
      const recursosUtilizados = new Set()
      let recursosAtualizados = 0
      let naoEncontradas = 0

      for (const resposta of respostas) {
        const numeroPrestadorResposta = normalizarIdentificadorTiss(resposta.numeroPrestador)
        const numeroOperadoraResposta = normalizarIdentificadorTiss(resposta.numeroOperadora)
        let guia = guiasPorNumero.get(numeroPrestadorResposta) || guiasPorNumero.get(numeroOperadoraResposta)

        const candidatos = recursosDisponiveis.filter(recurso => {
          if (recursosUtilizados.has(recurso.id)) return false
          const numero = normalizarIdentificadorTiss(recurso.numero_guia || recurso.metadata?.numero_guia_origem)
          const numeroOperadora = normalizarIdentificadorTiss(recurso.metadata?.numero_guia_operadora)
          const numeroGlosa = normalizarIdentificadorTiss(recurso.glosas?.metadata?.numero_guia)
          const procedimento = normalizarIdentificadorTiss(recurso.metadata?.codigo_procedimento)
          const procedimentoResposta = normalizarIdentificadorTiss(resposta.codigoProcedimento)
          const guiaIdRecurso = recurso.guia_tiss_id || recurso.glosas?.guia_tiss_id
          const mesmaGuia = (guia && guiaIdRecurso === guia.id)
            || numero === numeroPrestadorResposta
            || numero === numeroOperadoraResposta
            || numeroOperadora === numeroOperadoraResposta
            || numeroGlosa === numeroPrestadorResposta
            || numeroGlosa === numeroOperadoraResposta
          return mesmaGuia
            && (!procedimentoResposta || !procedimento || procedimento === procedimentoResposta)
        })
        const recurso = candidatos.find(item => item.status !== 'deferido' && item.status !== 'indeferido') || candidatos[0]
        if (!recurso) { naoEncontradas += 1; continue }
        if (!guia) {
          const guiaIdRecurso = recurso.guia_tiss_id || recurso.glosas?.guia_tiss_id
          guia = guias.find(item => item.id === guiaIdRecurso)
            || Array.from(guiasPorNumero.values()).find(item => item.id === guiaIdRecurso)
        }
        if (!guia) { naoEncontradas += 1; continue }
        recursosUtilizados.add(recurso.id)

        const status = resposta.valorAcatado >= resposta.valorRecursado
          ? 'deferido'
          : resposta.valorAcatado > 0 ? 'parcialmente_deferido' : 'indeferido'
        const { error: recursoError } = await supabase.from('recursos').update({
          valor_deferido: resposta.valorAcatado,
          status,
          data_resposta: dataResposta,
          parecer: resposta.justificativaOperadora || null,
          metadata: {
            ...(recurso.metadata || {}),
            protocolo_resposta_recurso: protocoloResposta,
            justificativa_operadora: resposta.justificativaOperadora,
            valor_indeferido: Math.max(0, resposta.valorRecursado - resposta.valorAcatado),
            origem_resposta: 'XML_RESPOSTA_RECURSO_GLOSA'
          }
        }).eq('id', recurso.id)
        if (recursoError) throw recursoError

        const acumulado = atualizacoesPorGuia.get(guia.id) || { guia, valorAcatado: 0, valorIndeferido: 0 }
        acumulado.valorAcatado += resposta.valorAcatado
        acumulado.valorIndeferido += Math.max(0, resposta.valorRecursado - resposta.valorAcatado)
        atualizacoesPorGuia.set(guia.id, acumulado)
        recursosAtualizados += 1
      }

      for (const { guia, valorAcatado, valorIndeferido } of atualizacoesPorGuia.values()) {
        const valorInformadoGuia = Number(guia.valor_informado_guia) || 0
        const pagoComRecurso = (Number(guia.valor_pago_guia) || 0) + valorAcatado
        const novoPago = valorInformadoGuia > 0 ? Math.min(valorInformadoGuia, pagoComRecurso) : pagoComRecurso
        const novaGlosa = Math.max(0, (Number(guia.valor_glosa_guia) || 0) - valorAcatado)
        const { error: guiaError } = await supabase.from('guias_tiss').update({
          valor_pago_guia: novoPago,
          valor_glosa_guia: novaGlosa,
          valor_recurso_deferido: valorAcatado,
          valor_recurso_indeferido: valorIndeferido,
          status_conciliacao: novaGlosa === 0 ? 'conciliada' : 'conciliada_parcial',
          protocolo_recebimento: protocoloResposta,
          data_protocolo_recebimento: dataResposta,
          tipo_protocolo_recebimento: 'resposta_recurso',
          updated_at: new Date()
        }).eq('id', guia.id)
        if (guiaError) throw guiaError
      }

      const { data: guiasAtualizadas, error: totaisError } = await supabase
        .from('guias_tiss')
        .select('valor_pago_guia, valor_glosa_guia, valor_informado_guia, valor_recurso_deferido, valor_recurso_indeferido')
        .eq('conciliacao_id', id)
      if (totaisError) throw totaisError
      const totalPagoAtualizado = (guiasAtualizadas || []).reduce((soma, guia) => soma + (Number(guia.valor_pago_guia) || 0), 0)
      const totalGlosaAtualizado = (guiasAtualizadas || []).reduce((soma, guia) => soma + (Number(guia.valor_glosa_guia) || 0), 0)
      const totalCobradoAtualizado = (guiasAtualizadas || []).reduce((soma, guia) => soma + (Number(guia.valor_informado_guia) || 0), 0)
      const totalRecursoDeferido = (guiasAtualizadas || []).reduce((soma, guia) => soma + (Number(guia.valor_recurso_deferido) || 0), 0)
      const totalRecursoIndeferido = (guiasAtualizadas || []).reduce((soma, guia) => soma + (Number(guia.valor_recurso_indeferido) || 0), 0)
      const { error: conciliacaoError } = await supabase.from('conciliacoes').update({
        valor_pago: totalPagoAtualizado,
        valor_glosa: totalGlosaAtualizado,
        valor_recurso_deferido: totalRecursoDeferido,
        valor_recurso_indeferido: totalRecursoIndeferido,
        status: totalCobradoAtualizado > 0 && totalPagoAtualizado >= totalCobradoAtualizado
          ? 'conciliada' : totalGlosaAtualizado > 0 ? 'processada' : 'pendente',
        updated_at: new Date()
      }).eq('id', id)
      if (conciliacaoError) throw conciliacaoError
      setDataCache({ guias: null, recursos: null, recursosInfo: null, lastUpdate: null })
      await carregarDados(true)
      notify.success(`${recursosAtualizados} item(ns) de recurso importado(s); ${atualizacoesPorGuia.size} guia(s) atualizada(s).${naoEncontradas ? ` ${naoEncontradas} item(ns) não localizado(s).` : ''}`)
    } catch (error) {
      console.error('Erro ao importar resposta de recurso:', error)
      notify.error(`Erro ao importar XML: ${error.message}`)
    } finally {
      setImportandoRespostaXml(false)
    }
  }

  // =============================================
  // FUNÇÃO PARA EXTRAIR ITENS DA GUIA
  // =============================================
  const extrairItensDaGuia = useCallback((guia) => {
    let itens = []
    
    if (guia.itens) {
      if (typeof guia.itens === 'string') {
        try {
          itens = JSON.parse(guia.itens)
        } catch (e) {
          itens = []
        }
      } else if (Array.isArray(guia.itens)) {
        itens = guia.itens
      }
    }
    
    if (itens.length === 0 && guia.metadata?.itens) {
      itens = guia.metadata.itens
    }
    
    if (itens.length === 0) {
      const valorInformado = Number(guia.valor_informado_guia) || 0
      const valorGlosa = Number(guia.valor_glosa_guia) || 0
      const valorPago = Number(guia.valor_pago_guia) || 0
      
      let codigoGlosa = guia.codigo_glosa || ''
      let descricaoGlosa = guia.descricao_glosa || ''
      let codigoProcedimento = guia.codigo_procedimento || ''
      let descricaoProcedimento = guia.descricao_glosa || 'Procedimento não especificado'
      let dataRealizacao = guia.data_inicio_fat || guia.data_identificacao || ''
      
      if (guia.metadata) {
        codigoGlosa = guia.metadata.cod_glosa || guia.metadata.codigo_glosa || codigoGlosa
        descricaoGlosa = guia.metadata.descricao_glosa || guia.metadata.descricao || descricaoGlosa
        codigoProcedimento = guia.metadata.codigo_procedimento || codigoProcedimento
        descricaoProcedimento = guia.metadata.descricao_procedimento || guia.metadata.descricao || descricaoProcedimento
        dataRealizacao = guia.metadata.data_realizacao || guia.metadata.data_identificacao || dataRealizacao
      }
      
      return [{
        sequencial_item: '1',
        codigo_procedimento: codigoProcedimento,
        descricao_procedimento: descricaoProcedimento,
        data_realizacao: dataRealizacao,
        valor: valorInformado,
        valor_glosa: valorGlosa,
        valor_pago: valorPago,
        codigo_glosa: codigoGlosa,
        descricao_glosa: descricaoGlosa,
        codigo_tabela: guia.codigo_tabela || '',
        grau_participacao: guia.grau_participacao || '',
        quantidade: 1
      }]
    }
    
    return itens.map((item, index) => {
      const valor = Number(item.valor || item.valor_glosa || guia.valor_informado_guia || 0)
      const valorGlosa = Number(item.valor_glosa || guia.valor_glosa_guia || 0)
      // Não replica valor_pago_guia em cada item: em guias com dois ou mais
      // procedimentos isso multiplicava o total pago. Sem pagamento por item,
      // a base paga é o valor do item que não ficou glosado.
      const valorPago = item.valor_pago !== undefined && item.valor_pago !== null
        ? Number(item.valor_pago) || 0
        : Math.max(0, valor - valorGlosa)
      const codigoGlosa = item.codigo_glosa || guia.codigo_glosa || ''
      const descricaoGlosa = item.descricao_glosa || item.descricao || guia.descricao_glosa || guia.descricao || ''
      const codigoProcedimento = item.codigo_procedimento || guia.codigo_procedimento || ''
      const descricaoProcedimento = item.descricao_procedimento || item.descricao || guia.descricao_glosa || 'Procedimento não especificado'
      const dataRealizacao = item.data_realizacao || guia.data_inicio_fat || guia.data_identificacao || ''
      const codigoTabela = item.codigo_tabela || guia.codigo_tabela || ''
      const grauParticipacao = item.grau_participacao || guia.grau_participacao || ''
      const quantidade = Number(item.quantidade || 1)
      const sequencialItem = item.sequencial_item || (index + 1).toString()
      
      return {
        sequencial_item: sequencialItem,
        codigo_procedimento: codigoProcedimento,
        descricao_procedimento: descricaoProcedimento,
        data_realizacao: dataRealizacao,
        valor: valor,
        valor_glosa: valorGlosa,
        valor_pago: valorPago,
        codigo_glosa: codigoGlosa,
        descricao_glosa: descricaoGlosa,
        codigo_tabela: codigoTabela,
        grau_participacao: grauParticipacao,
        quantidade: quantidade
      }
    })
  }, [])

  // =============================================
  // CARREGAR DADOS OTIMIZADO
  // =============================================
  const carregarDados = useCallback(async (forceRefresh = false) => {
    // Verificar cache
    const cacheValido = dataCache.lastUpdate && 
      (Date.now() - dataCache.lastUpdate < 30000) && 
      !forceRefresh

    if (cacheValido && dataCache.guias && dataCache.recursos) {
      console.log('📦 Usando dados em cache')
      setGuias(dataCache.guias)
      setFilteredGuias(dataCache.guias)
      setRecursos(dataCache.recursos)
      if (dataCache.recursosInfo) {
        setRecursosInfo(dataCache.recursosInfo)
      }
      setLoading(false)
      return
    }

    setLoading(true)
    setLoadingProgress({ etapa: 'Carregando conciliação...', progresso: 10 })

    try {
      // 1. Carregar conciliação
      const { data: conc, error: concError } = await supabase
        .from('conciliacoes')
        .select('*, unidades(nome), convenios(nome)')
        .eq('id', id)
        .single()
      
      if (concError) throw concError
      setConciliacao(conc)
      setLoadingProgress({ etapa: 'Conciliação carregada', progresso: 25 })

      // 2. Carregar recursos e guias em paralelo
      setLoadingProgress({ etapa: 'Carregando recursos e guias...', progresso: 35 })
      
      const [recResult, guiasResult] = await Promise.all([
        supabase
          .from('recursos')
          .select('*, glosas(descricao, valor, codigo_glosa)')
          .eq('conciliacao_id', id)
          .in('status', ['aberto', 'em_analise', 'parcialmente_deferido', 'deferido'])
          .order('data_abertura', { ascending: false }),
        supabase
          .from('guias_tiss')
          .select('*')
          .eq('conciliacao_id', id)
          .order('created_at', { ascending: false })
      ])

      if (recResult.error) throw recResult.error
      if (guiasResult.error) throw guiasResult.error

      const recData = recResult.data || []
      const guiasData = guiasResult.data || []

      setLoadingProgress({ etapa: 'Processando recursos...', progresso: 55 })

      // 3. Enriquecer recursos com número da guia (otimizado com Map)
      const guiasMap = new Map()
      guiasData.forEach(g => {
        guiasMap.set(g.numero_guia_prestador, g)
        if (g.numero_guia_operadora) {
          guiasMap.set(g.numero_guia_operadora, g)
        }
      })

      const recursosEnriquecidos = recData.map(recurso => {
        const guiaOrigem = recurso.metadata?.numero_guia_origem
        if (guiaOrigem && guiasMap.has(guiaOrigem)) {
          const guia = guiasMap.get(guiaOrigem)
          return { 
            ...recurso, 
            numero_guia: guia.numero_guia_prestador || guia.numero_guia_operadora 
          }
        }
        return recurso
      })

      setRecursos(recursosEnriquecidos)
      setGuias(guiasData)
      setFilteredGuias(guiasData)

      setLoadingProgress({ etapa: 'Carregando informações de recursos...', progresso: 70 })

      // 4. Carregar recursos info otimizado (uma consulta só)
      const recursosInfoMap = await carregarRecursosInfoOtimizado(guiasData, id)
      setRecursosInfo(recursosInfoMap)

      // 5. Atualizar cache
      setDataCache({
        guias: guiasData,
        recursos: recursosEnriquecidos,
        recursosInfo: recursosInfoMap,
        lastUpdate: Date.now()
      })

      setLoadingProgress({ etapa: 'Concluído!', progresso: 100 })
      
    } catch (error) {
      console.error('Erro ao carregar:', error)
      notify.error('Erro ao carregar dados: ' + error.message)
    } finally {
      setLoading(false)
    }
  }, [id, dataCache])

  // =============================================
  // CARREGAR RECURSOS INFO OTIMIZADO
  // =============================================
  const carregarRecursosInfoOtimizado = useCallback(async (guiasList, conciliacaoId) => {
    if (!guiasList || guiasList.length === 0) return {}

    // Buscar TODOS os recursos da conciliação de uma vez
    const { data: allRecursos } = await supabase
      .from('recursos')
      .select('*')
      .eq('conciliacao_id', conciliacaoId)
      .order('created_at', { ascending: false })

    if (!allRecursos || allRecursos.length === 0) return {}

    const recursosMap = {}
    
    for (const guia of guiasList) {
      // Filtrar recursos localmente (em vez de fazer consulta por guia)
      let recursosFiltrados = allRecursos.filter(r => {
        const guiaOrigem = r.metadata?.numero_guia_origem
        if (!guiaOrigem) return false
        return guiaOrigem === guia.numero_guia_prestador || 
               guiaOrigem === guia.numero_guia_operadora
      })

      // Filtrar por senha
      if (guia.senha) {
        recursosFiltrados = recursosFiltrados.filter(r => {
          const senha = r.metadata?.senha
          return !senha || senha === guia.senha
        })
      }

      if (recursosFiltrados.length > 0) {
        const valorTotalSolicitado = recursosFiltrados.reduce((sum, r) => sum + (r.valor_solicitado || 0), 0)
        const valorTotalDeferido = recursosFiltrados.reduce((sum, r) => sum + (r.valor_deferido || 0), 0)
        const valorTotalIndeferido = recursosFiltrados.reduce((sum, r) => sum + (Number(r.metadata?.valor_indeferido) || 0), 0)
        
        recursosMap[guia.id] = {
          id: guia.id,
          quantidade_recursos: recursosFiltrados.length,
          valor_solicitado_total: valorTotalSolicitado,
          valor_deferido_total: valorTotalDeferido,
          valor_indeferido_total: valorTotalIndeferido,
          protocolo_recurso: recursosFiltrados.find(r => r.numero_protocolo)?.numero_protocolo || '',
          recursos: recursosFiltrados,
          status: recursosFiltrados.some(r => r.status === 'deferido') ? 'deferido' :
                  recursosFiltrados.some(r => r.status === 'parcialmente_deferido') ? 'parcialmente_deferido' : 'aberto'
        }
      }
    }

    return recursosMap
  }, [])

  // =============================================
  // FILTRAR GUIAS
  // =============================================
  const filtrarGuias = useCallback(() => {
    let filtered = [...guias]
    
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      filtered = filtered.filter(g =>
        (g.numero_guia_prestador || '').toLowerCase().includes(term) ||
        (g.numero_guia_operadora || '').toLowerCase().includes(term) ||
        (g.senha || '').toLowerCase().includes(term) ||
        (g.numero_carteira || '').toLowerCase().includes(term) ||
        (g.nome_beneficiario || '').toLowerCase().includes(term) ||
        (g.protocolo_recebimento || '').toLowerCase().includes(term) ||
        (recursosInfo[g.id]?.protocolo_recurso || '').toLowerCase().includes(term)
      )
    }
    
    if (statusFilter !== 'todas') {
      if (statusFilter === 'com_glosa') {
        filtered = filtered.filter(g => (g.valor_glosa_guia || 0) > 0 && !recursosInfo[g.id])
      } else if (statusFilter === 'em_recurso') {
        filtered = filtered.filter(g => recursosInfo[g.id])
      } else if (statusFilter === 'conciliada') {
        filtered = filtered.filter(g => g.status_conciliacao === 'conciliada' || (g.valor_pago_guia || 0) > 0)
      } else if (statusFilter === 'paga') {
        filtered = filtered.filter(g => (g.valor_pago_guia || 0) > 0)
      } else if (statusFilter === 'pendente') {
        filtered = filtered.filter(g => g.status_conciliacao === 'pendente' && ((g.valor_glosa_guia || 0) === 0) && ((g.valor_pago_guia || 0) === 0) && !recursosInfo[g.id])
      } else if (statusFilter === 'com_protocolo') {
        filtered = filtered.filter(g => g.protocolo_recebimento && g.protocolo_recebimento.length > 0)
      } else if (statusFilter === 'sem_protocolo') {
        filtered = filtered.filter(g => !g.protocolo_recebimento || g.protocolo_recebimento.length === 0)
      }
    }
    
    setFilteredGuias(filtered)
    setSelectedGuias(new Set())
  }, [guias, searchTerm, statusFilter, recursosInfo])

  // =============================================
  // ITENS PARA EXIBIR NA TABELA (MEMOIZADO)
  // =============================================
  const itensParaExibir = useMemo(() => {
    const itens = []
    for (const guia of filteredGuias) {
      const itensDaGuia = extrairItensDaGuia(guia)
      for (const item of itensDaGuia) {
        const recursosDaGuia = recursosInfo[guia.id]?.recursos || []
        const codigoItem = normalizarIdentificadorTiss(item.codigo_procedimento)
        const sequencialItem = String(item.sequencial_item || '')
        const recursosDoItem = recursosDaGuia.filter(recurso => {
          const codigoRecurso = normalizarIdentificadorTiss(recurso.metadata?.codigo_procedimento)
          const sequencialRecurso = String(recurso.metadata?.sequencial_item || '')
          if (codigoItem && codigoRecurso) return codigoItem === codigoRecurso
          if (sequencialItem && sequencialRecurso) return sequencialItem === sequencialRecurso
          return recursosDaGuia.length === 1
        })
        const valorDeferidoItem = recursosDoItem.reduce((soma, recurso) => soma + (Number(recurso.valor_deferido) || 0), 0)
        const valorIndeferidoItem = recursosDoItem.reduce((soma, recurso) => {
          const indeferidoMetadata = Number(recurso.metadata?.valor_indeferido)
          if (Number.isFinite(indeferidoMetadata)) return soma + indeferidoMetadata
          if (recurso.status === 'indeferido' || recurso.status === 'parcialmente_deferido') {
            return soma + Math.max(0, (Number(recurso.valor_solicitado) || 0) - (Number(recurso.valor_deferido) || 0))
          }
          return soma
        }, 0)
        itens.push({
          ...item,
          guiaId: guia.id,
          numero_guia_prestador: guia.numero_guia_prestador || '',
          numero_guia_operadora: guia.numero_guia_operadora || '',
          nome_beneficiario: guia.nome_beneficiario || '',
          senha: guia.senha || '',
          numero_carteira: guia.numero_carteira || '',
          data_inicio_fat: guia.data_inicio_fat || '',
          valor_informado_item: item.valor || 0,
          valor_glosa_item: item.valor_glosa || 0,
          valor_deferido_item: valorDeferidoItem,
          valor_indeferido_item: valorIndeferidoItem,
          valor_pago_item: (item.valor_pago || 0) + valorDeferidoItem,
          protocolo_recebimento: guia.protocolo_recebimento || '',
          status_conciliacao: guia.status_conciliacao || 'pendente',
          possui_recurso: !!recursosInfo[guia.id],
          recursos_info: recursosInfo[guia.id],
          guia_original: guia
        })
      }
    }
    return itens
  }, [filteredGuias, recursosInfo, extrairItensDaGuia])

  // =============================================
  // ITENS ORDENADOS (MEMOIZADO)
  // =============================================
  const itensOrdenados = useMemo(() => {
    const sorted = [...itensParaExibir]
    const { campo, direcao } = ordenacao
    const mult = direcao === 'asc' ? 1 : -1
    
    sorted.sort((a, b) => {
      let valA = a[campo] ?? ''
      let valB = b[campo] ?? ''
      
      if (['valor', 'valor_glosa', 'valor_informado_item', 'valor_glosa_item', 'valor_deferido_item', 'valor_indeferido_item', 'valor_pago_item', 'quantidade'].includes(campo)) {
        valA = Number(valA) || 0
        valB = Number(valB) || 0
        return (valA - valB) * mult
      }
      
      if (['data_inicio_fat', 'data_realizacao'].includes(campo)) {
        valA = valA ? new Date(valA) : new Date(0)
        valB = valB ? new Date(valB) : new Date(0)
        return (valA - valB) * mult
      }
      
      return valA.toString().localeCompare(valB.toString()) * mult
    })
    
    return sorted
  }, [itensParaExibir, ordenacao])

  // =============================================
  // RECURSOS FILTRADOS (MEMOIZADO)
  // =============================================
  const recursosAbertos = useMemo(() => recursos.filter(recurso => {
    const saldo = (Number(recurso.valor_solicitado) || 0) - (Number(recurso.valor_deferido) || 0)
    return saldo > 0.009 && ['aberto', 'em_analise', 'parcialmente_deferido'].includes(recurso.status || 'aberto')
  }), [recursos])

  const recursosFiltrados = useMemo(() => {
    // Registrar recebimento somente para recursos que ainda possuem saldo e
    // continuam em aberto/análise. Deferidos e indeferidos são apenas histórico.
    let filtrados = recursosAbertos
    if (recursoSearchTerm) {
      const term = recursoSearchTerm.toLowerCase()
      filtrados = filtrados.filter(r =>
        (r.numero_guia || '').toLowerCase().includes(term) ||
        (r.metadata?.numero_guia_origem || '').toLowerCase().includes(term) ||
        (r.glosas?.descricao || '').toLowerCase().includes(term) ||
        (r.numero_protocolo || '').toLowerCase().includes(term)
      )
    }
    if (recursoStatusFilter !== 'todos') {
      filtrados = filtrados.filter(r => r.status === recursoStatusFilter)
    }
    return filtrados
  }, [recursosAbertos, recursoSearchTerm, recursoStatusFilter])

  // =============================================
  // FUNÇÕES DE AÇÃO (mantidas do original)
  // =============================================
  const handleSelectAll = () => {
    if (selectedGuias.size === filteredGuias.length) {
      setSelectedGuias(new Set())
    } else {
      setSelectedGuias(new Set(filteredGuias.map(g => g.id)))
    }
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

  const handleSelectAllRecursos = () => {
    setFormData({ ...formData, recurso_id: formData.recurso_id === 'all' ? '' : 'all' })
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
      const totalRecursoDeferido = guiasData.reduce((sum, g) => sum + (g.valor_recurso_deferido || 0), 0)
      const totalRecursoIndeferido = guiasData.reduce((sum, g) => sum + (g.valor_recurso_indeferido || 0), 0)
      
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
          valor_recurso_deferido: totalRecursoDeferido,
          valor_recurso_indeferido: totalRecursoIndeferido,
          status: statusConciliacao,
          updated_at: new Date()
        })
        .eq('id', id)
    } catch (error) {
      console.error('Erro ao recalcular totais:', error)
    }
  }

  const handleConciliarGuia = async (guiaId, valorPago, possuiRecurso, recursoInfo, protocoloData) => {
    setProcessingAll(true)
    try {
      const guia = guias.find(g => g.id === guiaId)
      if (!guia) throw new Error('Guia não encontrada')
      
      const valorInformado = Number(guia.valor_informado_guia) || 0
      const valorGlosa = Number(guia.valor_glosa_guia) || 0
      const valorLiquido = valorInformado - valorGlosa
      
      let novoValorPagoGuia = valorPago
      let novaValorGlosa = valorGlosa
      let statusFinal = 'pendente'
      
      if (possuiRecurso && recursoInfo?.status === 'deferido' && recursoInfo?.valor_deferido_total > 0) {
        novaValorGlosa = Math.max(0, valorGlosa - recursoInfo.valor_deferido_total)
        novoValorPagoGuia = valorInformado - novaValorGlosa
        statusFinal = 'conciliada'
      } else if (novoValorPagoGuia >= valorLiquido && valorLiquido > 0) {
        statusFinal = 'conciliada'
      } else if (possuiRecurso) {
        statusFinal = 'em_recurso'
      } else if (novoValorPagoGuia > 0 && novoValorPagoGuia < valorLiquido) {
        statusFinal = 'pendente'
      }
      
      await supabase
        .from('guias_tiss')
        .update({
          valor_pago_guia: novoValorPagoGuia,
          valor_glosa_guia: novaValorGlosa,
          valor_recurso_deferido: recursoInfo?.valor_deferido_total || 0,
          valor_recurso_indeferido: recursoInfo?.valor_indeferido_total || 0,
          status_conciliacao: statusFinal,
          data_pagamento: novoValorPagoGuia > 0 ? new Date().toISOString().split('T')[0] : null,
          protocolo_recebimento: protocoloData?.protocolo || null,
          data_protocolo_recebimento: protocoloData?.data_protocolo || null,
          tipo_protocolo_recebimento: protocoloData?.tipo_protocolo || null,
          data_conciliacao: novoValorPagoGuia > 0 ? new Date().toISOString().split('T')[0] : null,
          conciliado_por: 'Sistema',
          updated_at: new Date()
        })
        .eq('id', guiaId)
      
      await recalcularTotaisConciliacao()
      await carregarDados()
      
      setModalPagamentoOpen(false)
      setGuiaSelecionada(null)
      
      notify.success(`Conciliação registrada com sucesso! Protocolo: ${protocoloData?.protocolo || 'N/A'}`)
    } catch (error) {
      console.error('Erro ao conciliar:', error)
      notify.error(`Erro ao conciliar guia: ${error.message}`)
    } finally {
      setProcessingAll(false)
    }
  }

  const handleConciliarMultiplas = async (tipo) => {
    let idsParaConciliar = []
    
    if (tipo === 'todas') {
      idsParaConciliar = filteredGuias.map(g => g.id)
    } else if (tipo === 'sem_glosa') {
      idsParaConciliar = filteredGuias.filter(g => (g.valor_glosa_guia || 0) === 0 && g.status_conciliacao !== 'conciliada' && !recursosInfo[g.id]).map(g => g.id)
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
    
    setProcessingAll(true)
    try {
      for (const guiaId of idsParaConciliar) {
        const guia = guias.find(g => g.id === guiaId)
        if (!guia) continue
        
        const valorInformado = Number(guia.valor_informado_guia) || 0
        const valorGlosa = Number(guia.valor_glosa_guia) || 0
        const valorPago = Math.max(0, valorInformado - valorGlosa)
        
        await supabase
          .from('guias_tiss')
          .update({
            valor_pago_guia: valorPago,
            status_conciliacao: 'conciliada',
            data_pagamento: valorPago > 0 ? new Date().toISOString().split('T')[0] : null,
            data_conciliacao: new Date().toISOString().split('T')[0],
            conciliado_por: 'Sistema (Lote)',
            updated_at: new Date()
          })
          .eq('id', guiaId)
      }
      
      await recalcularTotaisConciliacao()
      await carregarDados()
      setSelectedGuias(new Set())
      setModalConfirmOpen(false)
      notify.success(`${idsParaConciliar.length} guia(s) conciliada(s) com sucesso!`)
    } catch (error) {
      console.error('Erro ao conciliar:', error)
      notify.error(`Erro ao conciliar guias: ${error.message}`)
    } finally {
      setProcessingAll(false)
    }
  }

  const handleRecursoSelect = (recursoId) => {
    if (recursoId === 'all') {
      setRecursoSelecionado(null)
      setFormData({ ...formData, recurso_id: 'all', valor_recebido: '' })
      return
    }
    
    const recurso = recursos.find(r => r.id === recursoId)
    if (recurso) {
      setRecursoSelecionado(recurso)
      const valorPendente = (recurso.valor_solicitado || 0) - (recurso.valor_deferido || 0)
      setFormData({
        ...formData,
        recurso_id: recursoId,
        valor_recebido: valorPendente > 0 ? valorPendente.toString() : ''
      })
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    
    if (formData.recurso_id === 'all') {
      setSaving(true)
      try {
        let totalProcessado = 0
        for (const recurso of recursosAbertos) {
          const valorPendente = (recurso.valor_solicitado || 0) - (recurso.valor_deferido || 0)
          if (valorPendente > 0) {
            await supabase
              .from('recursos')
              .update({
                valor_deferido: recurso.valor_solicitado,
                status: 'deferido',
                data_resposta: formData.data_recebimento,
                parecer: formData.observacoes || null,
                updated_at: new Date()
              })
              .eq('id', recurso.id)
            totalProcessado += valorPendente
          }
        }
        notify.success(`${recursosAbertos.length} recurso(s) processado(s)! Total: R$ ${totalProcessado.toLocaleString('pt-BR')}`)
        navigate('/conciliacao')
      } catch (error) {
        console.error('Erro ao salvar:', error)
        notify.error('Erro ao processar recursos: ' + error.message)
      } finally {
        setSaving(false)
      }
      return
    }
    
    if (!recursoSelecionado) {
      notify.error('Selecione um recurso')
      return
    }
    
    const valorRecebido = parseFloat(formData.valor_recebido)
    const valorPendente = (recursoSelecionado.valor_solicitado || 0) - (recursoSelecionado.valor_deferido || 0)
    
    if (valorRecebido <= 0) {
      notify.error('Informe um valor válido')
      return
    }
    
    if (valorRecebido > valorPendente) {
      notify.error(`O valor recebido não pode ser maior que o valor pendente (R$ ${valorPendente.toFixed(2)})`)
      return
    }
    
    setSaving(true)
    
    try {
      const round2 = (value) => Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100
      const valorSolicitado = round2(recursoSelecionado.valor_solicitado || 0)
      const novoValorDeferido = round2((recursoSelecionado.valor_deferido || 0) + valorRecebido)
      const totalmenteDeferido = novoValorDeferido >= (valorSolicitado - 0.009)
      const novoStatus = totalmenteDeferido ? 'deferido' : 'parcialmente_deferido'

      const { error } = await supabase
        .from('recursos')
        .update({
          valor_deferido: novoValorDeferido,
          status: novoStatus,
          data_resposta: formData.data_recebimento,
          parecer: formData.observacoes || null,
          updated_at: new Date()
        })
        .eq('id', formData.recurso_id)
      
      if (error) throw error

      if (novoStatus === 'deferido' && recursoSelecionado.glosa_id) {
        await supabase
          .from('glosas')
          .update({ status: 'deferida', possui_recurso: false })
          .eq('id', recursoSelecionado.glosa_id)
      }

      notify.success('Recebimento de recurso registrado com sucesso!')
      navigate('/conciliacao')
    } catch (error) {
      console.error('Erro ao salvar:', error)
      notify.error('Erro ao registrar recebimento: ' + error.message)
    } finally {
      setSaving(false)
    }
  }

  const handleVisualizarGuia = (guia) => {
    setGuiaSelecionada(guia)
    setModalVisualizacaoOpen(true)
  }

  const handleExportGuias = () => {
    const headers = ['Guia Prestador', 'Guia Operadora', 'Seq', 'Cód. Procedimento', 'Descrição', 'Beneficiário', 'Senha', 'Carteira', 'Data Início', 'Data Realização', 'Valor Item', 'Valor Glosa', 'Valor Deferido', 'Valor Indeferido', 'Valor Pago', 'Protocolo', 'Status']
    const rows = itensOrdenados.map(item => [
      item.numero_guia_prestador || '',
      item.numero_guia_operadora || '',
      item.sequencial_item || '',
      item.codigo_procedimento || '',
      item.descricao_procedimento || '',
      item.nome_beneficiario || '',
      item.senha || '',
      item.numero_carteira || '',
      item.data_inicio_fat ? new Date(item.data_inicio_fat).toLocaleDateString('pt-BR') : '',
      item.data_realizacao ? new Date(item.data_realizacao).toLocaleDateString('pt-BR') : '',
      ((item.valor_informado_item || 0).toFixed(2)),
      ((item.valor_glosa_item || 0).toFixed(2)),
      ((item.valor_deferido_item || 0).toFixed(2)),
      ((item.valor_indeferido_item || 0).toFixed(2)),
      ((item.valor_pago_item || 0).toFixed(2)),
      item.protocolo_recebimento || '',
      item.status_conciliacao || ((item.valor_glosa_item || 0) > 0 ? 'com_glosa' : 'pendente')
    ])
    const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `itens_guias_${conciliacao?.numero_lote}_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
  }

  const formatarData = (data) => {
    if (!data) return 'N/A'
    return new Date(data).toLocaleDateString('pt-BR')
  }

  // =============================================
  // COMPONENTE DE ORDENAÇÃO DO CABEÇALHO
  // =============================================
  const ThOrdenavel = ({ campo, children, className = '' }) => {
    const isActive = ordenacao.campo === campo
    const direcao = isActive ? ordenacao.direcao : 'asc'
    
    return (
      <th 
        className={`text-left py-3 px-3 text-xs font-medium text-gray-500 cursor-pointer hover:text-blue-600 select-none whitespace-nowrap ${className}`}
        onClick={() => setOrdenacao({ 
          campo, 
          direcao: isActive && ordenacao.direcao === 'asc' ? 'desc' : 'asc' 
        })}
      >
        <div className="flex items-center gap-1">
          {children}
          {isActive ? (
            <span className="text-blue-600">{direcao === 'asc' ? '↑' : '↓'}</span>
          ) : (
            <span className="text-gray-300">↕</span>
          )}
        </div>
      </th>
    )
  }

  // =============================================
  // EFFECTS
  // =============================================
  useEffect(() => {
    carregarDados()
  }, [id])

  useEffect(() => {
    filtrarGuias()
  }, [guias, searchTerm, statusFilter, recursosInfo, filtrarGuias])

  // =============================================
  // RENDER
  // =============================================
  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="text-center max-w-md">
          <Loader className="w-12 h-12 animate-spin text-green-600 mx-auto mb-4" />
          <p className="text-gray-500">{loadingProgress.etapa}</p>
          <div className="w-full bg-gray-200 rounded-full h-2 mt-3 overflow-hidden">
            <div 
              className="bg-green-600 h-2 rounded-full transition-all duration-300 ease-out"
              style={{ width: `${loadingProgress.progresso}%` }}
            />
          </div>
          <p className="text-xs text-gray-400 mt-2">{loadingProgress.progresso}%</p>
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

  // Totais baseados nos valores INDIVIDUAIS dos itens
  const totalInformado = itensOrdenados.reduce((sum, item) => sum + (item.valor_informado_item || 0), 0)
  const totalGlosa = itensOrdenados.reduce((sum, item) => sum + (item.valor_glosa_item || 0), 0)
  const totalDeferido = itensOrdenados.reduce((sum, item) => sum + (item.valor_deferido_item || 0), 0)
  const totalIndeferido = itensOrdenados.reduce((sum, item) => sum + (item.valor_indeferido_item || 0), 0)
  const totalPago = itensOrdenados.reduce((sum, item) => sum + (item.valor_pago_item || 0), 0)

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="sticky top-0 z-20 flex flex-wrap items-start gap-3 border-b bg-white px-3 py-3 shadow-sm sm:px-4">
        <Link to="/conciliacao" className="p-1.5 hover:bg-gray-100 rounded-lg">
          <ArrowLeft className="w-5 h-5 text-gray-600" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-2 text-lg font-bold text-gray-900">
            <CheckCircle className="w-5 h-5 text-green-600" />
            Recebimento de Recurso
          </h1>
          <p className="break-all text-sm text-gray-600">Conciliação: {conciliacao?.numero_lote}</p>
        </div>
        <label className={`flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition sm:w-auto ${importandoRespostaXml ? 'bg-gray-100 text-gray-400 cursor-wait' : 'bg-purple-600 text-white hover:bg-purple-700 cursor-pointer'}`}>
          {importandoRespostaXml ? <Loader className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
          {importandoRespostaXml ? 'Importando...' : 'Importar resposta XML'}
          <input
            type="file"
            accept=".xml,text/xml,application/xml"
            onChange={handleImportarRespostaRecurso}
            disabled={importandoRespostaXml}
            className="hidden"
          />
        </label>
        <button 
          onClick={() => carregarDados(true)} 
          className="ml-auto rounded-lg p-2 transition hover:bg-gray-100 sm:ml-0" 
          title="Forçar recarregamento"
        >
          <RefreshCw className="w-5 h-5 text-gray-500" />
        </button>
      </div>

      <div className="max-w-full p-3 sm:p-4">
        <div className="mb-4 flex gap-2 overflow-x-auto border-b">
          <button
            onClick={() => setShowGuiasList(false)}
            className={`whitespace-nowrap px-3 py-2 text-sm font-medium border-b-2 transition-colors sm:px-4 ${
              !showGuiasList ? 'border-green-600 text-green-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            <DollarSign className="w-4 h-4 inline mr-1" />
            Registrar Recebimento
          </button>
          <button
            onClick={() => setShowGuiasList(true)}
            className={`whitespace-nowrap px-3 py-2 text-sm font-medium border-b-2 transition-colors sm:px-4 ${
              showGuiasList ? 'border-green-600 text-green-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            <List className="w-4 h-4 inline mr-1" />
            Conciliação de Guias ({guias.length})
          </button>
        </div>

        {!showGuiasList ? (
          // ====== ABA REGISTRAR RECEBIMENTO ======
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <div className="bg-white rounded-lg border p-4">
                <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <h3 className="font-medium text-sm flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-green-600" />
                    Dados do Recebimento
                  </h3>
                  <button
                    onClick={handleSelectAllRecursos}
                    className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
                  >
                    {formData.recurso_id === 'all' ? (
                      <><CheckSquare className="w-3 h-3" /> Desmarcar Todos</>
                    ) : (
                      <><Square className="w-3 h-3" /> Selecionar Todos</>
                    )}
                  </button>
                </div>

                <div className="mb-4 flex flex-col gap-2 rounded-lg bg-gray-50 p-2 sm:flex-row sm:flex-wrap sm:items-center">
                  <div className="relative w-full min-w-0 sm:flex-1 sm:min-w-[200px]">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Buscar por guia, descrição ou protocolo..."
                      value={recursoSearchTerm}
                      onChange={(e) => setRecursoSearchTerm(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 text-xs border rounded-lg focus:ring-1 focus:ring-green-500"
                    />
                  </div>
                  <select
                    value={recursoStatusFilter}
                    onChange={(e) => setRecursoStatusFilter(e.target.value)}
                    className="w-full rounded-lg border bg-white px-3 py-1.5 text-xs focus:ring-1 focus:ring-green-500 sm:w-auto"
                  >
                    <option value="todos">Todos os status</option>
                    <option value="aberto">Aberto</option>
                    <option value="em_analise">Em Análise</option>
                    <option value="parcialmente_deferido">Parcialmente Deferido</option>
                  </select>
                  <span className="text-xs text-gray-400">
                    {recursosFiltrados.length} recurso(s)
                  </span>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium mb-1">Selecione o Recurso *</label>
                    <select
                      value={formData.recurso_id}
                      onChange={(e) => handleRecursoSelect(e.target.value)}
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                      required
                    >
                      <option value="">Selecione um recurso</option>
                      <option value="all">✅ TODOS OS RECURSOS EM ABERTO ({recursosAbertos.length})</option>
                      {recursosFiltrados.map((recurso) => {
                        const valorPendente = (recurso.valor_solicitado || 0) - (recurso.valor_deferido || 0)
                        const numeroGuia = recurso.numero_guia || recurso.metadata?.numero_guia_origem || 'SEM GUIA'
                        return (
                          <option key={recurso.id} value={recurso.id}>
                            {numeroGuia} - {recurso.glosas?.descricao?.substring(0, 25)} - Pendente: R$ {valorPendente.toLocaleString('pt-BR')} {recurso.numero_protocolo ? `| Protocolo: ${recurso.numero_protocolo}` : ''}
                          </option>
                        )
                      })}
                    </select>
                  </div>

                  {recursoSelecionado && formData.recurso_id !== 'all' && (
                    <>
                      <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-3 border border-green-200">
                        <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                          <div>
                            <p className="text-xs text-gray-500">Nº Guia</p>
                            <p className="font-medium">{recursoSelecionado.numero_guia || recursoSelecionado.metadata?.numero_guia_origem || '-'}</p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-500">Protocolo</p>
                            <p className="font-mono font-medium text-blue-600">{recursoSelecionado.numero_protocolo || 'N/A'}</p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-500">Valor Solicitado</p>
                            <p className="font-bold text-purple-600">R$ {recursoSelecionado.valor_solicitado?.toLocaleString('pt-BR')}</p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-500">Já Recebido</p>
                            <p className="font-bold text-green-600">R$ {(recursoSelecionado.valor_deferido || 0).toLocaleString('pt-BR')}</p>
                          </div>
                          <div className="col-span-2">
                            <p className="text-xs text-gray-500">Valor Pendente</p>
                            <p className="font-bold text-orange-600">R$ {((recursoSelecionado.valor_solicitado || 0) - (recursoSelecionado.valor_deferido || 0)).toLocaleString('pt-BR')}</p>
                          </div>
                          {recursoSelecionado.justificativa && (
                            <div className="col-span-2 mt-2 p-2 bg-blue-50 rounded border border-blue-200">
                              <p className="text-xs text-blue-700 flex items-start gap-1">
                                <MessageSquare className="w-3 h-3 mt-0.5 text-blue-500 flex-shrink-0" />
                                <span><strong>Justificativa:</strong> {recursoSelecionado.justificativa}</span>
                              </p>
                            </div>
                          )}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium mb-1">Valor Recebido *</label>
                        <div className="relative">
                          <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            max={(recursoSelecionado.valor_solicitado || 0) - (recursoSelecionado.valor_deferido || 0)}
                            value={formData.valor_recebido}
                            onChange={(e) => setFormData({...formData, valor_recebido: e.target.value})}
                            className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
                            required
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {formData.recurso_id === 'all' && (
                    <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
                      <p className="text-sm font-medium text-blue-800">
                        Você selecionou TODOS os recursos em aberto ({recursosAbertos.length} recursos)
                      </p>
                      <p className="text-xs text-blue-600 mt-1">
                        Todos os recursos serão marcados como deferidos integralmente.
                      </p>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium mb-1">Data do Recebimento *</label>
                    <div className="relative">
                      <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="date"
                        value={formData.data_recebimento}
                        onChange={(e) => setFormData({...formData, data_recebimento: e.target.value})}
                        className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">Observações</label>
                    <textarea
                      rows={3}
                      value={formData.observacoes}
                      onChange={(e) => setFormData({...formData, observacoes: e.target.value})}
                      className="w-full px-3 py-2 border rounded-lg text-sm resize-none"
                      placeholder="Observações sobre o recebimento..."
                    />
                  </div>

                  <div className="flex flex-col-reverse gap-2 border-t pt-3 sm:flex-row sm:justify-end">
                    <Link to="/conciliacao" className="flex w-full items-center justify-center rounded-lg border px-4 py-2 text-sm hover:bg-gray-50 sm:w-auto">
                      Cancelar
                    </Link>
                    <button
                      type="submit"
                      disabled={saving || (!recursoSelecionado && formData.recurso_id !== 'all')}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-5 py-2 text-sm text-white hover:bg-green-700 disabled:opacity-50 sm:w-auto"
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
                  <div className="bg-white rounded-lg border p-4">
                    <h3 className="font-medium text-sm mb-3 flex items-center gap-2 text-purple-700">
                      <FileText className="w-4 h-4" />
                      Detalhes do Recurso
                    </h3>
                    
                    <div className="space-y-2 text-sm">
                      <div><p className="text-xs text-gray-500">Protocolo</p><p className="font-mono font-medium">{recursoSelecionado.numero_protocolo || 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500">Data Abertura</p><p className="font-medium">{formatarData(recursoSelecionado.data_abertura)}</p></div>
                      <div><p className="text-xs text-gray-500">Status</p><StatusBadge status={recursoSelecionado.status || 'aberto'} /></div>
                      <div><p className="text-xs text-gray-500">Glosa</p><p className="font-medium">{recursoSelecionado.glosas?.descricao || 'N/A'}</p></div>
                      {recursoSelecionado.justificativa && (
                        <div className="mt-2 p-2 bg-blue-50 rounded border border-blue-200">
                          <p className="text-xs text-blue-700 flex items-start gap-1">
                            <MessageSquare className="w-3 h-3 mt-0.5 text-blue-500 flex-shrink-0" />
                            <span><strong>Justificativa:</strong> {recursoSelecionado.justificativa}</span>
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {recursoSelecionado.metadata && (
                    <div className="bg-white rounded-lg border p-4">
                      <button onClick={() => setShowGuiaDetails(!showGuiaDetails)} className="w-full flex items-center justify-between">
                        <h3 className="font-medium text-sm flex items-center gap-2 text-blue-700">
                          <FileCode className="w-4 h-4" />Dados da Guia
                        </h3>
                        {showGuiaDetails ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      </button>
                      {showGuiaDetails && (
                        <div className="mt-3 space-y-2 text-xs">
                          <div className="grid grid-cols-2 gap-1">
                            <span className="text-gray-500">Guia:</span>
                            <span className="font-medium">{recursoSelecionado.metadata.numero_guia_origem || 'N/A'}</span>
                            <span className="text-gray-500">Senha:</span>
                            <span className="font-medium">{recursoSelecionado.metadata.senha || 'N/A'}</span>
                            <span className="text-gray-500">Cód. Glosa:</span>
                            <span className="font-medium text-red-600">{recursoSelecionado.metadata.cod_glosa || 'N/A'}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-white rounded-lg border p-6 text-center">
                  <FileText className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                  <p className="text-sm text-gray-500">Selecione um recurso</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          // ====== ABA CONCILIAÇÃO DE GUIAS ======
          <div>
            {/* Stats Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3 mb-4">
              <StatCard label="Total Guias" value={statsGuias.total} icon={Layers} color="blue" />
              <StatCard label="Com Glosa" value={statsGuias.comGlosa} icon={AlertCircle} color="red" />
              <StatCard label="Em Recurso" value={statsGuias.emRecurso} icon={Scale} color="purple" />
              <StatCard label="Conciliadas" value={statsGuias.conciliadas} icon={CheckCircle} color="green" />
              <StatCard label="Pagas" value={statsGuias.pagas} icon={DollarSign} color="emerald" />
              <StatCard label="Pendentes" value={statsGuias.pendentes} icon={Clock} color="yellow" />
              <StatCard label="Total Recursos" value={statsGuias.totalRecursos} icon={FileCheck} color="orange" />
              <StatCard label="Com Protocolo" value={statsGuias.comProtocolo} icon={FileCheck} color="indigo" />
            </div>

            {/* Resumo Financeiro */}
            <div className="bg-gray-50 rounded-lg p-3 mb-4">
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                <div>
                  <p className="text-xs text-gray-500">Total Valor Itens</p>
                  <p className="break-words text-base font-bold text-blue-600 sm:text-lg">R$ {totalInformado.toLocaleString('pt-BR')}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Total Glosa Itens</p>
                  <p className="break-words text-base font-bold text-red-600 sm:text-lg">R$ {totalGlosa.toLocaleString('pt-BR')}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Total Deferido</p>
                  <p className="break-words text-base font-bold text-emerald-600 sm:text-lg">R$ {totalDeferido.toLocaleString('pt-BR')}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Total Indeferido</p>
                  <p className="break-words text-base font-bold text-orange-600 sm:text-lg">R$ {totalIndeferido.toLocaleString('pt-BR')}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Total Pago Itens</p>
                  <p className="break-words text-base font-bold text-green-600 sm:text-lg">R$ {totalPago.toLocaleString('pt-BR')}</p>
                </div>
              </div>
            </div>

            {/* Botões de Ação Rápida */}
            <div className="mb-4 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
              <Tooltip content="Concilia todas as guias da lista">
                <button
                  onClick={() => { setConfirmAction('todas'); setModalConfirmOpen(true); }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-green-600 px-3 py-2 text-sm text-white hover:bg-green-700 sm:w-auto sm:py-1.5"
                >
                  <CheckCircle className="w-4 h-4" /> Conciliar Todas
                </button>
              </Tooltip>
              
              <Tooltip content="Concilia apenas guias sem glosa">
                <button
                  onClick={() => { setConfirmAction('sem_glosa'); setModalConfirmOpen(true); }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm text-white hover:bg-blue-700 sm:w-auto sm:py-1.5"
                >
                  <CheckSquare className="w-4 h-4" /> Conciliar sem Glosa
                </button>
              </Tooltip>
              
              {selectedGuias.size > 0 && (
                <Tooltip content={`Concilia ${selectedGuias.size} guia(s) selecionada(s)`}>
                  <button
                    onClick={() => { setConfirmAction('selecionadas'); setModalConfirmOpen(true); }}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-purple-600 px-3 py-2 text-sm text-white hover:bg-purple-700 sm:w-auto sm:py-1.5"
                  >
                    <CheckSquare className="w-4 h-4" /> Conciliar Selecionadas ({selectedGuias.size})
                  </button>
                </Tooltip>
              )}
            </div>

            {/* Filtros */}
            <div className="bg-white rounded-lg shadow-sm p-3 mb-4">
              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
                <div className="relative col-span-2 w-full min-w-0 sm:flex-1 sm:min-w-[250px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Buscar por guia, senha, carteira, beneficiário ou protocolo..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 border rounded-lg text-sm"
                  />
                </div>
                
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="col-span-2 w-full rounded-lg border bg-white px-3 py-2 text-sm sm:w-auto sm:py-1.5"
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

                <button onClick={() => carregarDados(true)} className="flex items-center justify-center rounded-lg border p-2 hover:bg-gray-50" title="Forçar recarregamento">
                  <RefreshCw className="w-4 h-4" />
                </button>

                <button onClick={handleExportGuias} className="flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm hover:bg-gray-50 sm:py-1.5">
                  <Download className="w-4 h-4" /> Exportar
                </button>
              </div>
            </div>

            {/* Tabela de Itens */}
            <div className="bg-white rounded-lg shadow-sm overflow-hidden">
              <div className="overflow-x-auto overscroll-x-contain">
                <table className="w-full min-w-[2200px] text-sm">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <ThOrdenavel campo="numero_guia_prestador" className="w-40">Guia Prestador</ThOrdenavel>
                      <ThOrdenavel campo="numero_guia_operadora" className="w-32">Guia Operadora</ThOrdenavel>
                      <ThOrdenavel campo="sequencial_item" className="w-12 text-center">Seq</ThOrdenavel>
                      <ThOrdenavel campo="codigo_procedimento" className="w-20">Cód. Proc</ThOrdenavel>
                      <ThOrdenavel campo="descricao_procedimento" className="min-w-[200px]">Descrição</ThOrdenavel>
                      <ThOrdenavel campo="nome_beneficiario" className="w-32">Beneficiário</ThOrdenavel>
                      <ThOrdenavel campo="senha" className="w-20">Senha</ThOrdenavel>
                      <ThOrdenavel campo="numero_carteira" className="w-24">Carteira</ThOrdenavel>
                      <ThOrdenavel campo="data_inicio_fat" className="w-28">Data Início</ThOrdenavel>
                      <ThOrdenavel campo="data_realizacao" className="w-28">Data Realização</ThOrdenavel>
                      <ThOrdenavel campo="valor_informado_item" className="text-right w-28">Valor Item</ThOrdenavel>
                      <ThOrdenavel campo="valor_glosa_item" className="text-right w-28">Valor Glosa</ThOrdenavel>
                      <ThOrdenavel campo="valor_deferido_item" className="text-right w-28">Deferido</ThOrdenavel>
                      <ThOrdenavel campo="valor_indeferido_item" className="text-right w-28">Indeferido</ThOrdenavel>
                      <ThOrdenavel campo="valor_pago_item" className="text-right w-28">Valor Pago</ThOrdenavel>
                      <ThOrdenavel campo="protocolo_recebimento" className="w-40">Protocolos</ThOrdenavel>
                      <ThOrdenavel campo="status_conciliacao" className="text-center w-28">Status</ThOrdenavel>
                      <th className="text-center py-3 px-3 text-xs font-medium text-gray-500 w-24">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {itensOrdenados.length === 0 ? (
                      <tr>
                        <td colSpan={18} className="text-center py-8 text-gray-500">
                          Nenhum item encontrado
                        </td>
                      </tr>
                    ) : (
                      itensOrdenados.map((item, index) => {
                        const isConciliada = item.status_conciliacao === 'conciliada' || item.valor_pago_item > 0
                        const possuiRecurso = !!item.possui_recurso
                        const quantidadeRecursos = item.recursos_info?.quantidade_recursos || 0
                        const temProtocolo = item.protocolo_recebimento && item.protocolo_recebimento.length > 0
                        const protocoloRecurso = item.recursos_info?.protocolo_recurso
                        const recurso = item.recursos_info?.recursos?.[0]
                        
                        return (
                          <tr key={`${item.guiaId}_${index}`} className="hover:bg-gray-50">
                            <td className="py-2 px-3 text-sm font-mono">{item.numero_guia_prestador || '-'}</td>
                            <td className="py-2 px-3 text-sm">{item.numero_guia_operadora || '-'}</td>
                            <td className="py-2 px-3 text-sm text-center">{item.sequencial_item || '-'}</td>
                            <td className="py-2 px-3 text-sm font-mono">{item.codigo_procedimento || '-'}</td>
                            <td className="py-2 px-3 text-sm max-w-[200px] truncate" title={item.descricao_procedimento}>
                              {item.descricao_procedimento || '-'}
                              <div className="text-[10px] text-gray-400">
                                Tab: {item.codigo_tabela || '-'} | Grau: {item.grau_participacao || '-'} | Qtd: {item.quantidade || 1}
                              </div>
                            </td>
                            <td className="py-2 px-3 text-sm">{item.nome_beneficiario || '-'}</td>
                            <td className="py-2 px-3 text-sm font-mono">{item.senha || '-'}</td>
                            <td className="py-2 px-3 text-sm font-mono">{item.numero_carteira || '-'}</td>
                            <td className="py-2 px-3 text-sm">
                              {item.data_inicio_fat ? new Date(item.data_inicio_fat).toLocaleDateString('pt-BR') : '-'}
                            </td>
                            <td className="py-2 px-3 text-sm">
                              {item.data_realizacao ? new Date(item.data_realizacao).toLocaleDateString('pt-BR') : '-'}
                            </td>
                            <td className="py-2 px-3 text-sm text-right">
                              <span className="text-blue-600 font-medium">
                                R$ {(item.valor_informado_item || 0).toLocaleString('pt-BR')}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-sm text-right">
                              <span className={(item.valor_glosa_item || 0) > 0 ? 'text-red-600 font-medium' : 'text-gray-400'}>
                                R$ {(item.valor_glosa_item || 0).toLocaleString('pt-BR')}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-sm text-right font-medium text-emerald-600">
                              R$ {(item.valor_deferido_item || 0).toLocaleString('pt-BR')}
                            </td>
                            <td className="py-2 px-3 text-sm text-right font-medium text-orange-600">
                              R$ {(item.valor_indeferido_item || 0).toLocaleString('pt-BR')}
                            </td>
                            <td className="py-2 px-3 text-sm text-right font-medium text-green-700">
                              R$ {(item.valor_pago_item || 0).toLocaleString('pt-BR')}
                            </td>
                            <td className="py-2 px-3 text-sm">
                              {protocoloRecurso || temProtocolo ? (
                                <div className="space-y-1">
                                  {protocoloRecurso && (
                                    <div className="flex items-center gap-1" title={protocoloRecurso}>
                                      <Scale className="w-3 h-3 text-purple-600 flex-shrink-0" />
                                      <span className="text-[10px] text-purple-600">Recurso:</span>
                                      <span className="text-xs font-mono text-purple-700 truncate max-w-[100px]">{protocoloRecurso}</span>
                                    </div>
                                  )}
                                  {temProtocolo && (
                                    <div className="flex items-center gap-1" title={item.protocolo_recebimento}>
                                      <FileCheck className="w-3 h-3 text-green-600 flex-shrink-0" />
                                      <span className="text-[10px] text-green-600">Receb.:</span>
                                      <span className="text-xs font-mono text-gray-600 truncate max-w-[100px]">{item.protocolo_recebimento}</span>
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <span className="text-xs text-gray-400">-</span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-center">
                              {possuiRecurso && quantidadeRecursos > 1 ? (
                                <Tooltip content={`${quantidadeRecursos} recursos | ${item.recursos_info?.recursos?.map(r => r.justificativa || 'Sem justificativa').join(' | ')}`}>
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-700 border border-purple-200 cursor-help">
                                    <Scale className="w-3 h-3" />
                                    {quantidadeRecursos}x Recursos
                                  </span>
                                </Tooltip>
                              ) : possuiRecurso && quantidadeRecursos === 1 && recurso ? (
                                <Tooltip content={`Justificativa: ${recurso.justificativa || 'Não informada'}`}>
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700 border border-blue-200 cursor-help">
                                    <Scale className="w-3 h-3" />
                                    Recurso
                                  </span>
                                </Tooltip>
                              ) : (
                                <StatusBadge 
                                  status={item.status_conciliacao} 
                                  valorGlosa={item.valor_glosa_item}
                                  valorPago={item.valor_pago_item}
                                  possuiRecurso={possuiRecurso}
                                  quantidadeRecursos={quantidadeRecursos}
                                  protocolo={item.protocolo_recebimento}
                                />
                              )}
                            </td>
                            <td className="py-2 px-3 text-center">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  onClick={() => handleVisualizarGuia(item.guia_original)}
                                  className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition"
                                  title="Ver detalhes da guia"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                                {!isConciliada && (
                                  <button
                                    onClick={() => {
                                      setGuiaSelecionada(item.guia_original)
                                      setModalPagamentoOpen(true)
                                    }}
                                    className="p-1.5 text-green-600 hover:bg-green-50 rounded transition"
                                    title="Registrar pagamento"
                                  >
                                    <DollarSign className="w-4 h-4" />
                                  </button>
                                )}
                                {temProtocolo && (
                                  <button
                                    onClick={() => {
                                      navigator.clipboard.writeText(item.protocolo_recebimento)
                                      notify.success('Protocolo copiado!')
                                    }}
                                    className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded transition"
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
                  {itensOrdenados.length > 0 && (
                    <tfoot className="bg-gray-50 border-t">
                      <tr>
                        <td colSpan={10} className="py-2 px-3 text-right text-sm font-medium">Totais:</td>
                        <td className="py-2 px-3 text-right text-sm font-medium text-blue-600">
                          R$ {totalInformado.toLocaleString('pt-BR')}
                        </td>
                        <td className="py-2 px-3 text-right text-sm font-medium text-red-600">
                          R$ {totalGlosa.toLocaleString('pt-BR')}
                        </td>
                        <td colSpan={2}></td>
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
