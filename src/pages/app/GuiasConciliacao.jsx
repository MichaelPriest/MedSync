import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import { 
  ArrowLeft, FileCode, Search, Eye, CheckCircle, AlertCircle, 
  Clock, DollarSign, Hash, Calendar, Building2, CreditCard,
  Filter, ChevronDown, Download, RefreshCw, XCircle, Receipt,
  CheckSquare, Square, Check, X, Loader, Trash2, Edit, Info,
  Save, Edit3, Scale
} from 'lucide-react'

// =============================================
// COMPONENTE: StatusBadge
// =============================================
const StatusBadge = ({ status, valorGlosa, valorPago, possuiRecurso, quantidadeRecursos, statusRecurso }) => {
  let finalStatus = status
  let tooltip = ''
  
  if (status === 'conciliada' || (valorPago && valorPago > 0)) {
    finalStatus = 'conciliada'
    tooltip = 'Guia conciliada - pagamento confirmado'
  } else if (possuiRecurso) {
    finalStatus = 'em_recurso'
    if (statusRecurso === 'deferido') {
      finalStatus = 'conciliada'
      tooltip = 'Recurso deferido - glosa cancelada'
    } else if (statusRecurso === 'parcialmente_deferido') {
      finalStatus = 'conciliada'
      tooltip = 'Recurso deferido parcialmente - glosa reduzida'
    } else if (statusRecurso === 'indeferido') {
      finalStatus = 'com_glosa'
      tooltip = 'Recurso indeferido - glosa mantida'
    } else {
      tooltip = quantidadeRecursos > 1 
        ? `${quantidadeRecursos} recursos protocolados - aguardando decisão`
        : 'Glosa contestada via recurso - aguardando decisão'
    }
  } else if (valorGlosa && valorGlosa > 0) {
    finalStatus = 'com_glosa'
    tooltip = 'Guia com glosa - valor não pago'
  } else if (status === 'pendente') {
    finalStatus = 'pendente'
    tooltip = 'Aguardando processamento'
  } else if (status === 'cancelada') {
    finalStatus = 'cancelada'
    tooltip = 'Guia cancelada'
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
// COMPONENTE: ModalPagamento (COM RECURSO)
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
  const valorLiquido = valorInformado - valorGlosa
  const valorMaximo = valorLiquido
  const isEditMode = editando || valorPagoExistente > 0
  const statusRecurso = guia.status_recurso || recursoInfo?.status || 'pendente'
  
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
    
    onConfirm(guia.id, valor, possuiRecurso, recursoInfo)
  }
  
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4">
        <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-green-50 to-emerald-50">
          <div>
            <h3 className="font-bold text-gray-900">
              {isEditMode ? 'Editar Conciliação' : 'Registrar Pagamento'}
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
            
            {/* Mostrar glosa original se houver recurso */}
            {valorGlosaOriginal > 0 && valorGlosaOriginal !== valorGlosa && (
              <div className="flex justify-between mb-1">
                <span className="text-sm text-gray-600">Valor Glosa Original:</span>
                <span className="font-bold text-gray-500 line-through">R$ {valorGlosaOriginal.toLocaleString('pt-BR')}</span>
              </div>
            )}
            
            {valorGlosa > 0 && (
              <div className="flex justify-between mb-2">
                <span className="text-sm text-gray-600">Valor Glosa Atual:</span>
                <span className="font-bold text-red-600">- R$ {valorGlosa.toLocaleString('pt-BR')}</span>
              </div>
            )}
            
            {possuiRecurso && recursoInfo && (
              <div className="mt-2 bg-blue-50 p-2 rounded">
                <div className="flex items-center gap-2 mb-1">
                  <Scale className="w-3 h-3 text-blue-600" />
                  <span className="text-xs font-medium text-blue-800">Informações do Recurso</span>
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
                      {recursoInfo.status === 'deferido' ? 'Deferido' :
                       recursoInfo.status === 'parcialmente_deferido' ? 'Parcialmente Deferido' :
                       recursoInfo.status === 'indeferido' ? 'Indeferido' : 'Em análise'}
                    </span>
                  </p>
                </div>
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
          
          {isEditMode && (
            <div className="bg-yellow-50 p-2 rounded-lg text-xs text-yellow-700">
              <Info className="w-3 h-3 inline mr-1" />
              Editando valor já conciliado. O sistema irá atualizar o valor.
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
      const comGlosa = guiasList.filter(g => (g.valor_glosa_guia || 0) > 0 && !recursosMap[g.id] && g.status_recurso !== 'deferido').length
      const emRecurso = guiasList.filter(g => recursosMap[g.id] && g.status_recurso === 'pendente').length
      const conciliadas = guiasList.filter(g => g.status_conciliacao === 'conciliada' || (g.valor_pago_guia || 0) > 0 || g.status_recurso === 'deferido').length
      const pendentes = guiasList.filter(g => g.status_conciliacao === 'pendente' && (g.valor_glosa_guia === 0 || !g.valor_glosa_guia) && ((g.valor_pago_guia === 0 || !g.valor_pago_guia)) && !recursosMap[g.id]).length
      const pagas = guiasList.filter(g => (g.valor_pago_guia || 0) > 0).length
      const totalRecursos = Object.keys(recursosMap).length

      setStats({ total, comGlosa, conciliadas, pendentes, pagas, emRecurso, totalRecursos })
    } catch (error) {
      console.error('Erro ao carregar:', error)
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
        filtered = filtered.filter(g => (g.valor_glosa_guia || 0) > 0 && !recursosInfo[g.id] && g.status_recurso !== 'deferido')
      } else if (statusFilter === 'em_recurso') {
        filtered = filtered.filter(g => recursosInfo[g.id] && g.status_recurso === 'pendente')
      } else if (statusFilter === 'conciliada') {
        filtered = filtered.filter(g => g.status_conciliacao === 'conciliada' || (g.valor_pago_guia || 0) > 0 || g.status_recurso === 'deferido')
      } else if (statusFilter === 'paga') {
        filtered = filtered.filter(g => (g.valor_pago_guia || 0) > 0)
      } else if (statusFilter === 'pendente') {
        filtered = filtered.filter(g => g.status_conciliacao === 'pendente' && ((g.valor_glosa_guia || 0) === 0) && ((g.valor_pago_guia || 0) === 0) && !recursosInfo[g.id])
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

  const handleConciliarGuia = async (guiaId, valorPago, possuiRecurso, recursoInfo) => {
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
          // Recurso deferido totalmente: zera a glosa
          updateData.valor_glosa_guia = 0
          updateData.valor_pago_guia = valorInformado
          updateData.status_conciliacao = 'conciliada'
          updateData.valor_recurso_deferido = valorInformado
          updateData.status_recurso = 'deferido'
          updateData.data_decisao_recurso = new Date().toISOString().split('T')[0]
          notify.success(`Recurso deferido! Glosa zerada. Valor pago: R$ ${valorInformado.toLocaleString('pt-BR')}`)
        } 
        else if (recursoParcial && valorDeferido > 0) {
          // Recurso deferido parcialmente: reduz a glosa
          const novoValorGlosa = Math.max(0, valorGlosaAtual - valorDeferido)
          updateData.valor_glosa_guia = novoValorGlosa
          updateData.valor_pago_guia = valorInformado - novoValorGlosa
          updateData.status_conciliacao = novoValorGlosa === 0 ? 'conciliada' : 'em_recurso'
          updateData.valor_recurso_deferido = valorDeferido
          updateData.status_recurso = 'parcialmente_deferido'
          updateData.data_decisao_recurso = new Date().toISOString().split('T')[0]
          notify.success(`Recurso deferido parcialmente! Glosa reduzida para R$ ${novoValorGlosa.toLocaleString('pt-BR')}`)
        }
        else if (recursoIndeferido) {
          // Recurso indeferido: mantém a glosa original
          updateData.valor_glosa_guia = valorGlosaOriginal
          updateData.valor_pago_guia = 0
          updateData.status_conciliacao = 'com_glosa'
          updateData.valor_recurso_deferido = 0
          updateData.status_recurso = 'indeferido'
          updateData.data_decisao_recurso = new Date().toISOString().split('T')[0]
          notify.warning('Recurso indeferido! Glosa mantida.')
        }
      } else if (valorPago > 0) {
        // Pagamento sem recurso ou recurso ainda em aberto
        const valorLiquido = valorInformado - valorGlosaAtual
        const estaTotalmentePaga = valorPago >= valorLiquido && valorLiquido > 0
        
        updateData.status_conciliacao = estaTotalmentePaga ? 'conciliada' : 'pendente'
        updateData.data_pagamento = valorPago > 0 ? new Date().toISOString().split('T')[0] : null
        
        if (estaTotalmentePaga && valorGlosaAtual > 0 && !guia.valor_glosa_original) {
          updateData.valor_glosa_original = valorGlosaAtual
        }
        
        notify.success(estaTotalmentePaga ? 'Guia conciliada com sucesso!' : 'Pagamento registrado com sucesso!')
      }
      
      await supabase
        .from('guias_tiss')
        .update(updateData)
        .eq('id', guiaId)
      
      // Se o recurso estava em aberto e foi pago, atualizar o recurso também
      if (possuiRecurso && recursoInfo && recursoInfo.status === 'aberto' && valorPago > 0) {
        const valorSolicitado = Number(recursoInfo.valor_solicitado) || 0
        const novoStatus = valorPago >= valorSolicitado ? 'deferido' : 'parcialmente_deferido'
        
        await supabase
          .from('recursos')
          .update({
            valor_deferido: valorPago,
            status: novoStatus,
            data_resposta: new Date().toISOString().split('T')[0],
            updated_at: new Date()
          })
          .eq('id', recursoInfo.id)
      }
      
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
      notify.success(`${idsParaConciliar.length} guia(s) conciliada(s) com sucesso!`)
    } catch (error) {
      console.error('Erro ao conciliar:', error)
      notify.error(`Erro ao conciliar guias: ${error.message}`)
    } finally {
      setProcessing(false)
    }
  }

  const handleExport = () => {
    const headers = ['Guia Prestador', 'Guia Operadora', 'Senha', 'Carteira', 'Data Início', 'Valor Informado', 'Valor Conciliado', 'Valor Glosa Original', 'Valor Glosa Atual', 'Valor Recurso Deferido', 'Status Recurso', 'Status']
    const rows = filteredGuias.map(g => [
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
      g.status_recurso || (recursosInfo[g.id] ? 'pendente' : '-'),
      g.status_conciliacao || ((g.valor_glosa_guia || 0) > 0 ? 'com_glosa' : 'pendente')
    ])
    const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `guias_${conciliacao?.numero_lote}_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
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
          <Tooltip content="Concilia todas as guias da lista">
            <button onClick={() => { setConfirmAction('todas'); setModalConfirmOpen(true) }} className="px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm flex items-center gap-1.5">
              <CheckCircle className="w-4 h-4" /> Conciliar Todas
            </button>
          </Tooltip>
          
          <Tooltip content="Concilia apenas guias sem glosa">
            <button onClick={() => { setConfirmAction('sem_glosa'); setModalConfirmOpen(true) }} className="px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm flex items-center gap-1.5">
              <CheckSquare className="w-4 h-4" /> Conciliar sem Glosa
            </button>
          </Tooltip>
          
          {selectedGuias.size > 0 && (
            <Tooltip content={`Concilia ${selectedGuias.size} guia(s) selecionada(s)`}>
              <button onClick={() => { setConfirmAction('selecionadas'); setModalConfirmOpen(true) }} className="px-3 py-1.5 bg-purple-600 text-white rounded-lg hover:bg-purple-700 text-sm flex items-center gap-1.5">
                <CheckSquare className="w-4 h-4" /> Conciliar Selecionadas ({selectedGuias.size})
              </button>
            </Tooltip>
          )}
        </div>
        
        <div className="grid grid-cols-3 gap-3 mt-3 pt-3 border-t">
          <div><p className="text-xs text-gray-500">Total Informado</p><p className="text-lg font-bold text-blue-600">R$ {totalInformado.toLocaleString('pt-BR')}</p></div>
          <div><p className="text-xs text-gray-500">Total Conciliado</p><p className="text-lg font-bold text-green-600">R$ {totalPago.toLocaleString('pt-BR')}</p></div>
          <div><p className="text-xs text-gray-500">Total Glosa</p><p className="text-lg font-bold text-red-600">R$ {totalGlosa.toLocaleString('pt-BR')}</p></div>
        </div>
      </div>

      <div className="p-4">
        <div className="grid grid-cols-7 gap-3 mb-4">
          <div className="bg-white rounded-lg shadow-sm p-3 border-l-4 border-l-blue-500"><p className="text-xs text-gray-500">Total de Guias</p><p className="text-xl font-bold">{stats.total}</p></div>
          <div className="bg-white rounded-lg shadow-sm p-3 border-l-4 border-l-red-500"><p className="text-xs text-gray-500">Com Glosa</p><p className="text-xl font-bold text-red-600">{stats.comGlosa}</p></div>
          <div className="bg-white rounded-lg shadow-sm p-3 border-l-4 border-l-purple-500"><p className="text-xs text-gray-500">Em Recurso</p><p className="text-xl font-bold text-purple-600">{stats.emRecurso}</p><p className="text-xs text-purple-600">{stats.totalRecursos} protocolo(s)</p></div>
          <div className="bg-white rounded-lg shadow-sm p-3 border-l-4 border-l-green-500"><p className="text-xs text-gray-500">Conciliadas</p><p className="text-xl font-bold text-green-600">{stats.conciliadas}</p></div>
          <div className="bg-white rounded-lg shadow-sm p-3 border-l-4 border-l-emerald-500"><p className="text-xs text-gray-500">Pagas</p><p className="text-xl font-bold text-emerald-600">{stats.pagas}</p></div>
          <div className="bg-white rounded-lg shadow-sm p-3 border-l-4 border-l-yellow-500"><p className="text-xs text-gray-500">Pendentes</p><p className="text-xl font-bold text-yellow-600">{stats.pendentes}</p></div>
          <div className="bg-white rounded-lg shadow-sm p-3 border-l-4 border-l-orange-500"><p className="text-xs text-gray-500">Total Recursos</p><p className="text-xl font-bold text-orange-600">{stats.totalRecursos}</p></div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-3 mb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[250px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input type="text" placeholder="Buscar por guia, senha ou carteira..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-9 pr-3 py-1.5 border rounded-lg text-sm" />
            </div>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-1.5 border rounded-lg text-sm bg-white">
              <option value="todas">Todas</option><option value="pendente">Pendentes</option><option value="com_glosa">Com Glosa</option>
              <option value="em_recurso">Em Recurso</option><option value="conciliada">Conciliadas</option><option value="paga">Pagas</option>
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
                  <th className="w-10 py-3 px-3 text-center"><button onClick={handleSelectAll} className="p-1">{selectedGuias.size === filteredGuias.length && filteredGuias.length > 0 ? <CheckSquare className="w-4 h-4 text-blue-600" /> : <Square className="w-4 h-4 text-gray-400" />}</button></th>
                  <th className="text-left py-3 px-3 text-xs font-medium text-gray-500">Guia Prestador</th>
                  <th className="text-left py-3 px-3 text-xs font-medium text-gray-500">Guia Operadora</th>
                  <th className="text-left py-3 px-3 text-xs font-medium text-gray-500">Senha</th>
                  <th className="text-left py-3 px-3 text-xs font-medium text-gray-500">Carteira</th>
                  <th className="text-left py-3 px-3 text-xs font-medium text-gray-500">Data Início</th>
                  <th className="text-right py-3 px-3 text-xs font-medium text-gray-500">Valor Informado</th>
                  <th className="text-right py-3 px-3 text-xs font-medium text-gray-500">Valor Conciliado</th>
                  <th className="text-right py-3 px-3 text-xs font-medium text-gray-500">Valor Glosa</th>
                  <th className="text-center py-3 px-3 text-xs font-medium text-gray-500">Status</th>
                  <th className="text-center py-3 px-3 text-xs font-medium text-gray-500">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredGuias.length === 0 ? (
                  <tr><td colSpan={11} className="text-center py-8 text-gray-500">Nenhuma guia encontrada</td></tr>
                ) : (
                  filteredGuias.map((guia) => {
                    const temRecurso = !!recursosInfo[guia.id]
                    const quantidadeRecursos = temRecurso ? 1 : 0
                    return (
                      <tr key={guia.id} className="hover:bg-gray-50">
                        <td className="py-3 px-3 text-center"><button onClick={() => handleSelectGuia(guia.id)} className="p-1">{selectedGuias.has(guia.id) ? <CheckSquare className="w-4 h-4 text-blue-600" /> : <Square className="w-4 h-4 text-gray-400" />}</button></td>
                        <td className="py-3 px-3 text-sm font-mono">{guia.numero_guia_prestador || '-'}</td>
                        <td className="py-3 px-3 text-sm">{guia.numero_guia_operadora || '-'}</td>
                        <td className="py-3 px-3 text-sm">{guia.senha || '-'}</td>
                        <td className="py-3 px-3 text-sm">{guia.numero_carteira || '-'}</td>
                        <td className="py-3 px-3 text-sm">{guia.data_inicio_fat ? new Date(guia.data_inicio_fat).toLocaleDateString('pt-BR') : '-'}</td>
                        <td className="py-3 px-3 text-sm text-right">R$ {(guia.valor_informado_guia || 0).toLocaleString('pt-BR')}</td>
                        <td className="py-3 px-3 text-sm text-right"><span className={(guia.valor_pago_guia || 0) > 0 ? 'text-green-600 font-medium' : ''}>R$ {(guia.valor_pago_guia || 0).toLocaleString('pt-BR')}</span></td>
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
                            status={guia.status_conciliacao} 
                            valorGlosa={guia.valor_glosa_guia}
                            valorPago={guia.valor_pago_guia}
                            possuiRecurso={temRecurso}
                            quantidadeRecursos={quantidadeRecursos}
                            statusRecurso={guia.status_recurso}
                          />
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <Link to={`/conciliacao/guia/${guia.id}`} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition"><Eye className="w-4 h-4" /></Link>
                            <button onClick={() => { setGuiaSelecionada(guia); setModalPagamentoOpen(true) }} className="p-1.5 text-green-600 hover:bg-green-50 rounded transition" title={guia.valor_pago_guia > 0 ? "Editar conciliação" : "Registrar pagamento"}>
                              {guia.valor_pago_guia > 0 ? <Edit3 className="w-4 h-4" /> : <DollarSign className="w-4 h-4" />}
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
              {filteredGuias.length > 0 && (
                <tfoot className="bg-gray-50 border-t">
                  <tr><td colSpan={6} className="py-2 px-3 text-right text-sm font-medium">Totais:</td>
                    <td className="py-2 px-3 text-right text-sm font-medium text-blue-600">R$ {totalInformado.toLocaleString('pt-BR')}</td>
                    <td className="py-2 px-3 text-right text-sm font-medium text-green-600">R$ {totalPago.toLocaleString('pt-BR')}</td>
                    <td className="py-2 px-3 text-right text-sm font-medium text-red-600">R$ {totalGlosa.toLocaleString('pt-BR')}</td>
                    <td colSpan={2}></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>

      <ModalConfirmacao isOpen={modalConfirmOpen} onClose={() => setModalConfirmOpen(false)} onConfirm={() => handleConciliarMultiplas(confirmAction)} title="Confirmar Conciliação" message={confirmAction === 'todas' ? 'Conciliar todas as guias da lista?' : confirmAction === 'sem_glosa' ? 'Conciliar todas as guias sem glosa?' : `Conciliar ${selectedGuias.size} guia(s) selecionada(s)?`} loading={processing} />
      <ModalPagamento isOpen={modalPagamentoOpen} onClose={() => { setModalPagamentoOpen(false); setGuiaSelecionada(null) }} onConfirm={handleConciliarGuia} guia={guiaSelecionada} loading={processing} />
    </div>
  )
}
