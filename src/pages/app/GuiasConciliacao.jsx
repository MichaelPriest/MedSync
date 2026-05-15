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

  // Modal de Detalhes simplificado
  const ModalDetalhes = ({ isOpen, onClose, guia }) => {
    if (!isOpen || !guia) return null
    
    const temRecurso = !!recursosInfo[guia.id]
    const recurso = recursosInfo[guia.id]
    const valorInformado = Number(guia.valor_informado_guia) || 0
    const valorGlosa = Number(guia.valor_glosa_guia) || 0
    const valorPago = Number(guia.valor_pago_guia) || 0
    const valorLiquido = valorInformado - valorGlosa
    
    const [editandoStatus, setEditandoStatus] = useState(false)
    const [novoStatus, setNovoStatus] = useState(guia.status_conciliacao || 'pendente')
    const [salvando, setSalvando] = useState(false)
    
    const statusOptions = [
      { value: 'pendente', label: 'Pendente', color: 'bg-yellow-100 text-yellow-700' },
      { value: 'com_glosa', label: 'Com Glosa', color: 'bg-red-100 text-red-700' },
      { value: 'conciliada_parcial', label: 'Conciliada com Glosa', color: 'bg-blue-100 text-blue-700' },
      { value: 'conciliada', label: 'Conciliada Total', color: 'bg-green-100 text-green-700' },
      { value: 'cancelada', label: 'Cancelada', color: 'bg-gray-100 text-gray-700' },
      { value: 'em_recurso', label: 'Em Recurso', color: 'bg-purple-100 text-purple-700' }
    ]
    
    const handleSalvarStatus = async () => {
      setSalvando(true)
      const resultado = await handleStatusChange(guia.id, novoStatus)
      if (resultado?.success) {
        setEditandoStatus(false)
        notify.success('Status atualizado com sucesso!')
        carregarDados()
        onClose()
      } else {
        notify.error(resultado?.error || 'Erro ao atualizar status')
      }
      setSalvando(false)
    }
    
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50">
            <div>
              <h3 className="font-bold text-gray-900 flex items-center gap-2">
                <Eye className="w-5 h-5 text-blue-600" />
                Detalhes da Guia
              </h3>
              <p className="text-sm text-gray-600">{guia.numero_guia_prestador || guia.numero_guia_operadora}</p>
            </div>
            <button onClick={onClose} className="p-1.5 hover:bg-white/50 rounded">
              <X className="w-5 h-5" />
            </button>
          </div>
          
          <div className="p-4 space-y-4">
            <div className="bg-gray-50 p-4 rounded-lg">
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-medium text-gray-700">Status da Guia</h4>
                {!editandoStatus ? (
                  <button onClick={() => setEditandoStatus(true)} className="text-sm text-blue-600 hover:text-blue-700 flex items-center gap-1">
                    <Edit3 className="w-3 h-3" /> Alterar Status
                  </button>
                ) : (
                  <button onClick={() => setEditandoStatus(false)} className="text-sm text-gray-500">Cancelar</button>
                )}
              </div>
              
              {!editandoStatus ? (
                <div className="flex items-center justify-between">
                  <StatusBadge status={guia.status_conciliacao} possuiRecurso={temRecurso} statusRecurso={guia.status_recurso} />
                  <span className="text-xs text-gray-400">Atualizado: {guia.updated_at ? new Date(guia.updated_at).toLocaleString() : '-'}</span>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    {statusOptions.map(opt => (
                      <button
                        key={opt.value}
                        onClick={() => setNovoStatus(opt.value)}
                        className={`p-2 rounded-lg border text-left text-sm ${novoStatus === opt.value ? opt.color + ' border-blue-500' : 'border-gray-200 hover:bg-gray-50'}`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex justify-end gap-2">
                    <button onClick={() => setEditandoStatus(false)} className="px-3 py-1 text-sm border rounded-lg">Cancelar</button>
                    <button onClick={handleSalvarStatus} disabled={salvando} className="px-3 py-1 text-sm bg-blue-600 text-white rounded-lg">
                      {salvando ? <Loader className="w-3 h-3 animate-spin inline" /> : <Save className="w-3 h-3 inline" />} Salvar
                    </button>
                  </div>
                </div>
              )}
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-gray-50 p-3 rounded-lg"><p className="text-xs text-gray-500">Guia Prestador</p><p className="font-medium">{guia.numero_guia_prestador || '-'}</p></div>
              <div className="bg-gray-50 p-3 rounded-lg"><p className="text-xs text-gray-500">Guia Operadora</p><p className="font-medium">{guia.numero_guia_operadora || '-'}</p></div>
              <div className="bg-gray-50 p-3 rounded-lg"><p className="text-xs text-gray-500">Senha</p><p className="font-medium">{guia.senha || '-'}</p></div>
              <div className="bg-gray-50 p-3 rounded-lg"><p className="text-xs text-gray-500">Carteira</p><p className="font-medium">{guia.numero_carteira || '-'}</p></div>
            </div>
            
            <div className="bg-gradient-to-r from-gray-50 to-white p-4 rounded-lg">
              <h4 className="font-medium text-gray-700 mb-3">Valores Financeiros</h4>
              <div className="space-y-2">
                <div className="flex justify-between"><span>Valor Informado:</span><span className="font-bold">R$ {valorInformado.toLocaleString('pt-BR')}</span></div>
                {valorGlosa > 0 && <div className="flex justify-between"><span>Valor Glosa:</span><span className="text-red-600">- R$ {valorGlosa.toLocaleString('pt-BR')}</span></div>}
                <div className="flex justify-between"><span>Valor Líquido:</span><span className="font-bold text-blue-600">R$ {valorLiquido.toLocaleString('pt-BR')}</span></div>
                <div className="flex justify-between"><span>Valor Pago:</span><span className="font-bold text-green-600">R$ {valorPago.toLocaleString('pt-BR')}</span></div>
                {valorPago > 0 && valorLiquido > 0 && (
                  <div className="mt-2">
                    <div className="h-2 bg-gray-200 rounded-full"><div className="h-full bg-green-500 rounded-full" style={{ width: `${(valorPago / valorLiquido) * 100}%` }}></div></div>
                    <p className="text-xs text-center mt-1">{((valorPago / valorLiquido) * 100).toFixed(1)}% pago</p>
                  </div>
                )}
              </div>
            </div>
            
            {temRecurso && recurso && (
              <div className="bg-purple-50 p-4 rounded-lg">
                <h4 className="font-medium text-purple-800 mb-3">Informações do Recurso</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between"><span>Status:</span><span>{recurso.status === 'deferido' ? 'Deferido' : recurso.status === 'parcialmente_deferido' ? 'Parcialmente Deferido' : recurso.status === 'indeferido' ? 'Indeferido' : 'Em Análise'}</span></div>
                  <div className="flex justify-between"><span>Valor Solicitado:</span><span>R$ {Number(recurso.valor_solicitado || 0).toLocaleString('pt-BR')}</span></div>
                  {recurso.valor_deferido > 0 && <div className="flex justify-between text-green-600"><span>Valor Deferido:</span><span>+ R$ {Number(recurso.valor_deferido).toLocaleString('pt-BR')}</span></div>}
                </div>
              </div>
            )}
          </div>
          
          <div className="p-4 border-t bg-gray-50 flex justify-end">
            <button onClick={onClose} className="px-4 py-2 border rounded-lg">Fechar</button>
          </div>
        </div>
      </div>
    )
  }

  const ModalPagamentoComponent = ({ isOpen, onClose, guia }) => {
    const [valorPago, setValorPago] = useState('')
    
    useEffect(() => {
      if (guia && isOpen) {
        setValorPago(guia.valor_pago_guia?.toString() || '')
      }
    }, [guia, isOpen])
    
    if (!isOpen || !guia) return null
    
    const valorInformado = Number(guia.valor_informado_guia) || 0
    const valorGlosa = Number(guia.valor_glosa_guia) || 0
    const valorLiquido = valorInformado - valorGlosa
    const valorExistente = Number(guia.valor_pago_guia) || 0
    
    const handleConfirm = () => {
      const valor = parseFloat(valorPago)
      if (isNaN(valor) || valor < 0) return alert('Valor inválido')
      if (valor > valorLiquido) return alert(`Valor máximo: R$ ${valorLiquido.toLocaleString('pt-BR')}`)
      handleConciliarGuia(guia.id, valor, false, null, valor < valorLiquido, valorGlosa, valorInformado)
      onClose()
    }
    
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4">
          <div className="p-4 border-b bg-gradient-to-r from-green-50 to-emerald-50">
            <h3 className="font-bold">Registrar Pagamento</h3>
            <p className="text-sm text-gray-600">{guia.numero_guia_prestador}</p>
          </div>
          <div className="p-4 space-y-4">
            <div className="bg-gray-50 p-3 rounded-lg">
              <div className="flex justify-between"><span>Valor Informado:</span><span>R$ {valorInformado.toLocaleString('pt-BR')}</span></div>
              {valorGlosa > 0 && <div className="flex justify-between"><span>Valor Glosa:</span><span className="text-red-600">- R$ {valorGlosa.toLocaleString('pt-BR')}</span></div>}
              <div className="flex justify-between pt-2 border-t"><span>Valor Líquido:</span><span className="font-bold">R$ {valorLiquido.toLocaleString('pt-BR')}</span></div>
              {valorExistente > 0 && <div className="flex justify-between"><span>Já pago:</span><span className="text-green-600">R$ {valorExistente.toLocaleString('pt-BR')}</span></div>}
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Valor a Pagar (R$)</label>
              <input type="number" step="0.01" value={valorPago} onChange={(e) => setValorPago(e.target.value)} className="w-full px-3 py-2 border rounded-lg" autoFocus />
            </div>
          </div>
          <div className="p-4 border-t bg-gray-50 flex justify-end gap-2">
            <button onClick={onClose} className="px-4 py-2 border rounded-lg">Cancelar</button>
            <button onClick={handleConfirm} disabled={processing} className="px-4 py-2 bg-green-600 text-white rounded-lg">Registrar</button>
          </div>
        </div>
      </div>
    )
  }

  const ModalRecursoComponent = ({ isOpen, onClose, guia }) => {
    const [valorRecurso, setValorRecurso] = useState('')
    const [motivoRecurso, setMotivoRecurso] = useState('')
    
    useEffect(() => {
      if (guia && isOpen) setValorRecurso((guia.valor_glosa_guia || 0).toString())
    }, [guia, isOpen])
    
    if (!isOpen || !guia) return null
    
    const valorGlosa = Number(guia.valor_glosa_guia) || 0
    
    const handleConfirm = () => {
      const valor = parseFloat(valorRecurso)
      if (isNaN(valor) || valor <= 0) return alert('Valor inválido')
      if (valor > valorGlosa) return alert(`Valor máximo: R$ ${valorGlosa.toLocaleString('pt-BR')}`)
      if (!motivoRecurso.trim()) return alert('Informe o motivo')
      handleRegistrarRecurso(guia.id, valor, motivoRecurso, 'administrativo', new Date().toISOString().split('T')[0], '')
      onClose()
    }
    
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4">
          <div className="p-4 border-b bg-gradient-to-r from-purple-50 to-blue-50">
            <h3 className="font-bold">Registrar Recurso</h3>
            <p className="text-sm text-gray-600">{guia.numero_guia_prestador}</p>
          </div>
          <div className="p-4 space-y-4">
            <div className="bg-gray-50 p-3 rounded-lg">
              <div className="flex justify-between"><span>Valor Glosa:</span><span className="text-red-600">R$ {valorGlosa.toLocaleString('pt-BR')}</span></div>
            </div>
            <div><label className="block text-sm font-medium mb-1">Valor a Recorrer (R$)</label><input type="number" step="0.01" max={valorGlosa} value={valorRecurso} onChange={(e) => setValorRecurso(e.target.value)} className="w-full px-3 py-2 border rounded-lg" /></div>
            <div><label className="block text-sm font-medium mb-1">Motivo</label><textarea value={motivoRecurso} onChange={(e) => setMotivoRecurso(e.target.value)} rows={3} className="w-full px-3 py-2 border rounded-lg" /></div>
          </div>
          <div className="p-4 border-t bg-gray-50 flex justify-end gap-2">
            <button onClick={onClose} className="px-4 py-2 border rounded-lg">Cancelar</button>
            <button onClick={handleConfirm} disabled={processing} className="px-4 py-2 bg-purple-600 text-white rounded-lg">Registrar</button>
          </div>
        </div>
      </div>
    )
  }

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
            <p className="text-sm text-gray-600">{conciliacao?.numero_lote} • {conciliacao?.unidades?.nome} • {conciliacao?.convenios?.nome}</p>
          </div>
        </div>
        
        <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t">
          <button onClick={() => { setConfirmAction('todas'); setModalConfirmOpen(true) }} className="px-3 py-1.5 bg-green-600 text-white rounded-lg text-sm flex items-center gap-1.5">
            <CheckCircle className="w-4 h-4" /> Conciliar Todas
          </button>
          <button onClick={() => { setConfirmAction('sem_glosa'); setModalConfirmOpen(true) }} className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm flex items-center gap-1.5">
            <CheckSquare className="w-4 h-4" /> Conciliar sem Glosa
          </button>
          {selectedGuias.size > 0 && (
            <button onClick={() => { setConfirmAction('selecionadas'); setModalConfirmOpen(true) }} className="px-3 py-1.5 bg-purple-600 text-white rounded-lg text-sm flex items-center gap-1.5">
              <CheckSquare className="w-4 h-4" /> Conciliar Selecionadas ({selectedGuias.size})
            </button>
          )}
        </div>
        
        <div className="grid grid-cols-6 gap-3 mt-3 pt-3 border-t">
          <div className="bg-blue-50 rounded-lg p-2 text-center"><p className="text-xs text-gray-500">Total</p><p className="text-lg font-bold text-blue-600">{stats.total}</p></div>
          <div className="bg-red-50 rounded-lg p-2 text-center"><p className="text-xs text-gray-500">Com Glosa</p><p className="text-lg font-bold text-red-600">{stats.comGlosa}</p></div>
          <div className="bg-green-50 rounded-lg p-2 text-center"><p className="text-xs text-gray-500">Conciliadas Total</p><p className="text-lg font-bold text-green-600">{stats.conciliadas}</p></div>
          <div className="bg-blue-100 rounded-lg p-2 text-center"><p className="text-xs text-gray-500">Conciliada c/ Glosa</p><p className="text-lg font-bold text-blue-600">{stats.conciliadasParciais}</p></div>
          <div className="bg-purple-50 rounded-lg p-2 text-center"><p className="text-xs text-gray-500">Em Recurso</p><p className="text-lg font-bold text-purple-600">{stats.emRecurso}</p></div>
          <div className="bg-yellow-50 rounded-lg p-2 text-center"><p className="text-xs text-gray-500">Pendentes</p><p className="text-lg font-bold text-yellow-600">{stats.pendentes}</p></div>
        </div>
      </div>

      <div className="p-4">
        <div className="bg-white rounded-lg shadow-sm p-3 mb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[250px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input type="text" placeholder="Buscar..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-9 pr-3 py-1.5 border rounded-lg text-sm" />
            </div>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-1.5 border rounded-lg text-sm bg-white">
              <option value="todas">Todos os Status</option>
              <option value="pendente">Pendente</option>
              <option value="com_glosa">Com Glosa</option>
              <option value="conciliada_parcial">Conciliada com Glosa</option>
              <option value="conciliada">Conciliada Total</option>
              <option value="em_recurso">Em Recurso</option>
            </select>
            <button onClick={carregarDados} className="p-2 border rounded-lg"><RefreshCw className="w-4 h-4" /></button>
            <button onClick={handleExport} className="px-3 py-1.5 border rounded-lg text-sm flex items-center gap-1.5"><Download className="w-4 h-4" /> Exportar</button>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="w-10 py-3 px-3 text-center">
                    <button onClick={handleSelectAll} className="p-1">
                      {selectedGuias.size === filteredGuias.length && filteredGuias.length > 0 ? <CheckSquare className="w-4 h-4 text-blue-600" /> : <Square className="w-4 h-4 text-gray-400" />}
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
                  <tr><td colSpan="9" className="text-center py-8 text-gray-500">Nenhuma guia encontrada</td></tr>
                ) : (
                  filteredGuias.map((guia) => {
                    const temRecurso = !!recursosInfo[guia.id]
                    const valorInformado = Number(guia.valor_informado_guia) || 0
                    const valorGlosa = Number(guia.valor_glosa_guia) || 0
                    const valorPago = Number(guia.valor_pago_guia) || 0
                    const valorLiquido = valorInformado - valorGlosa
                    const percentualPago = valorLiquido > 0 ? (valorPago / valorLiquido) * 100 : 0
                    
                    return (
                      <tr key={guia.id} className={`hover:bg-gray-50 ${guia.status_conciliacao === 'conciliada_parcial' ? 'bg-blue-50' : guia.status_conciliacao === 'com_glosa' ? 'bg-red-50' : ''}`}>
                        <td className="py-3 px-3 text-center">
                          <button onClick={() => handleSelectGuia(guia.id)} className="p-1">
                            {selectedGuias.has(guia.id) ? <CheckSquare className="w-4 h-4 text-blue-600" /> : <Square className="w-4 h-4 text-gray-400" />}
                          </button>
                        </td>
                        <td className="py-3 px-3 text-sm font-mono">{guia.numero_guia_prestador || '-'}</td>
                        <td className="py-3 px-3 text-sm">{guia.numero_guia_operadora || '-'}</td>
                        <td className="py-3 px-3 text-sm text-right font-medium">R$ {valorInformado.toLocaleString('pt-BR')}</td>
                        <td className="py-3 px-3 text-sm text-right"><span className={valorPago > 0 ? 'text-green-600 font-bold' : ''}>R$ {valorPago.toLocaleString('pt-BR')}</span></td>
                        <td className="py-3 px-3 text-sm text-right"><span className={valorGlosa > 0 ? 'text-red-600 font-medium' : ''}>R$ {valorGlosa.toLocaleString('pt-BR')}</span></td>
                        <td className="py-3 px-3 text-sm text-right">
                          <div className="w-full bg-gray-200 rounded-full h-2"><div className={`h-2 rounded-full ${percentualPago >= 100 ? 'bg-green-500' : percentualPago > 0 ? 'bg-blue-500' : 'bg-gray-400'}`} style={{ width: `${Math.min(percentualPago, 100)}%` }}></div></div>
                          <span className="text-xs">{percentualPago.toFixed(0)}%</span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <StatusBadge status={guia.status_conciliacao} possuiRecurso={temRecurso} statusRecurso={guia.status_recurso} />
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button onClick={() => { setGuiaSelecionada(guia); setModalDetalhesOpen(true) }} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded" title="Detalhes"><Eye className="w-4 h-4" /></button>
                            <button onClick={() => { setGuiaSelecionada(guia); setModalPagamentoOpen(true) }} className="p-1.5 text-green-600 hover:bg-green-50 rounded" title={valorPago > 0 ? "Editar" : "Pagar"}>{valorPago > 0 ? <Edit3 className="w-4 h-4" /> : <DollarSign className="w-4 h-4" />}</button>
                            {valorGlosa > 0 && !temRecurso && guia.status_recurso !== 'deferido' && (
                              <button onClick={() => { setGuiaSelecionada(guia); setModalRecursoOpen(true) }} className="p-1.5 text-purple-600 hover:bg-purple-50 rounded" title="Recurso"><Flag className="w-4 h-4" /></button>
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
                    <td className="py-3 px-3 text-right font-bold">{totalInformado > 0 ? ((totalPago / totalInformado) * 100).toFixed(1) : 0}%</td>
                    <td colSpan="2"></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>

      <ModalConfirmacao isOpen={modalConfirmOpen} onClose={() => setModalConfirmOpen(false)} onConfirm={() => handleConciliarMultiplas(confirmAction)} title="Confirmar Conciliação" message={`Deseja conciliar ${confirmAction === 'todas' ? 'todas as guias' : confirmAction === 'sem_glosa' ? 'guias sem glosa' : `${selectedGuias.size} guia(s) selecionada(s)`}?`} loading={processing} />
      <ModalPagamentoComponent isOpen={modalPagamentoOpen} onClose={() => { setModalPagamentoOpen(false); setGuiaSelecionada(null) }} guia={guiaSelecionada} />
      <ModalRecursoComponent isOpen={modalRecursoOpen} onClose={() => { setModalRecursoOpen(false); setGuiaSelecionada(null) }} guia={guiaSelecionada} />
      <ModalDetalhes isOpen={modalDetalhesOpen} onClose={() => { setModalDetalhesOpen(false); setGuiaSelecionada(null) }} guia={guiaSelecionada} />
    </div>
  )
}
