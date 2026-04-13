import { useState, useEffect } from 'react'
import { useNavigate, Link, useParams } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { 
  Save, X, FileText, Building2, CreditCard, Calendar,
  DollarSign, Hash, Clock, AlertCircle, CheckCircle,
  Info, ChevronDown, Trash2, ArrowLeft, Receipt,
  FileCode, Package, User, MapPin, Phone, Mail
} from 'lucide-react'

// =============================================
// COMPONENTE: Alert
// =============================================
const Alert = ({ type, message, onClose }) => {
  const styles = {
    success: 'bg-green-50 border-green-200 text-green-800',
    error: 'bg-red-50 border-red-200 text-red-800',
    warning: 'bg-yellow-50 border-yellow-200 text-yellow-800',
    info: 'bg-blue-50 border-blue-200 text-blue-800'
  }
  
  const icons = {
    success: <CheckCircle className="w-5 h-5 text-green-600" />,
    error: <AlertCircle className="w-5 h-5 text-red-600" />,
    warning: <AlertCircle className="w-5 h-5 text-yellow-600" />,
    info: <Info className="w-5 h-5 text-blue-600" />
  }
  
  return (
    <div className={`${styles[type]} border rounded-lg p-3 mb-3 flex items-start gap-3`}>
      {icons[type]}
      <div className="flex-1 text-sm">{message}</div>
      {onClose && (
        <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: StatusBadge
// =============================================
const StatusBadge = ({ status }) => {
  const styles = {
    conciliada: 'bg-green-100 text-green-700',
    pendente: 'bg-yellow-100 text-yellow-700',
    processada: 'bg-blue-100 text-blue-700',
    cancelada: 'bg-red-100 text-red-700'
  }
  
  const labels = {
    conciliada: 'Conciliada', pendente: 'Pendente',
    processada: 'Processada', cancelada: 'Cancelada'
  }
  
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${styles[status] || 'bg-gray-100'}`}>
      {labels[status] || status}
    </span>
  )
}

// =============================================
// COMPONENTE: ModalConfirmacao
// =============================================
const ModalConfirmacao = ({ isOpen, onClose, onConfirm, title, message, confirmText = 'Confirmar', confirmColor = 'red' }) => {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4">
        <div className="p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-2">{title}</h3>
          <p className="text-gray-600">{message}</p>
        </div>
        <div className="p-6 border-t bg-gray-50 flex justify-end gap-3 rounded-b-xl">
          <button onClick={onClose} className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-white">
            Cancelar
          </button>
          <button onClick={onConfirm} className={`px-4 py-2 bg-${confirmColor}-600 text-white rounded-lg hover:bg-${confirmColor}-700`}>
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function EditarConciliacao() {
  const navigate = useNavigate()
  const { id } = useParams()
  const { profile } = useAuth()
  const { tenantAtual, unidades } = useTenant()
  
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [convenios, setConvenios] = useState([])
  const [alert, setAlert] = useState(null)
  const [errors, setErrors] = useState({})
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  
  const [formData, setFormData] = useState({
    pre_nota_tipo: 'PS',
    pre_nota_numero: '',
    convenio_id: '',
    unidade_id: '',
    tipo_atendimento: '',
    nota_fiscal: '',
    protocolo: '',
    competencia_mes: '',
    competencia_ano: '',
    ano: '',
    qtd_contas: '',
    valor_apresentado: '',
    valor_pago: '',
    valor_glosa: '',
    valor_recurso: '',
    data_apresentacao: '',
    data_previsao_pagamento: '',
    data_pagamento: '',
    status: 'pendente',
    observacoes: ''
  })

  const [valorFormatado, setValorFormatado] = useState('')
  const [valorPagoFormatado, setValorPagoFormatado] = useState('')

  useEffect(() => {
    if (tenantAtual?.id && id) {
      carregarDados()
      carregarConvenios()
    }
  }, [tenantAtual, id])

  const carregarConvenios = async () => {
    try {
      const { data } = await supabase
        .from('convenios')
        .select('id, nome, codigo_ans')
        .eq('tenant_id', tenantAtual.id)
        .eq('status', 'ativo')
        .order('nome')
      setConvenios(data || [])
    } catch (error) {
      console.error('Erro ao carregar convênios:', error)
    }
  }

  const carregarDados = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('conciliacoes')
        .select(`*, unidades (id, nome), convenios (id, nome)`)
        .eq('id', id)
        .single()
      
      if (error) throw error
      
      const preNotaParts = data.numero_lote?.split('/') || ['PS', '']
      const competenciaParts = data.data_competencia?.split('-') || []
      const metadata = data.metadata || {}
      
      setFormData({
        pre_nota_tipo: preNotaParts[0] || 'PS',
        pre_nota_numero: preNotaParts[1] || '',
        convenio_id: data.convenio_id || '',
        unidade_id: data.unidade_id || '',
        tipo_atendimento: metadata.tipo_atendimento || '',
        nota_fiscal: metadata.nota_fiscal?.numero || metadata.nota_fiscal || '',
        protocolo: data.protocolo || '',
        competencia_mes: competenciaParts[1] || '',
        competencia_ano: competenciaParts[0] || '',
        ano: metadata.ano || new Date().getFullYear().toString(),
        qtd_contas: metadata.qtd_contas || '',
        valor_apresentado: data.valor_cobrado?.toString() || '',
        valor_pago: data.valor_pago?.toString() || '',
        valor_glosa: data.valor_glosa?.toString() || '',
        valor_recurso: data.valor_recurso?.toString() || '',
        data_apresentacao: data.data_processamento || '',
        data_previsao_pagamento: data.data_pagamento || '',
        data_pagamento: data.data_pagamento || '',
        status: data.status || 'pendente',
        observacoes: data.observacoes || ''
      })
      
      if (data.valor_cobrado) {
        setValorFormatado(data.valor_cobrado.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }))
      }
      if (data.valor_pago) {
        setValorPagoFormatado(data.valor_pago.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }))
      }
      
    } catch (error) {
      console.error('Erro ao carregar:', error)
      setAlert({ type: 'error', message: 'Erro ao carregar dados da conciliação' })
    } finally {
      setLoading(false)
    }
  }

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: null }))
  }

  const handleValorChange = (field, value) => {
    let cleanValue = value.replace(/[^\d.]/g, '')
    const parts = cleanValue.split('.')
    if (parts.length > 2) cleanValue = parts[0] + '.' + parts.slice(1).join('')
    
    setFormData(prev => ({ ...prev, [field]: cleanValue }))
    
    if (cleanValue) {
      const num = parseFloat(cleanValue)
      if (!isNaN(num)) {
        const formatado = num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
        if (field === 'valor_apresentado') setValorFormatado(formatado)
        else if (field === 'valor_pago') setValorPagoFormatado(formatado)
      }
    }
  }

  const validarFormulario = () => {
    const newErrors = {}
    if (!formData.pre_nota_numero.trim()) newErrors.pre_nota_numero = 'Pré-nota é obrigatória'
    if (!formData.convenio_id) newErrors.convenio_id = 'Convênio é obrigatório'
    if (!formData.unidade_id) newErrors.unidade_id = 'Unidade é obrigatória'
    if (!formData.qtd_contas || parseInt(formData.qtd_contas) <= 0) newErrors.qtd_contas = 'Quantidade de contas deve ser maior que zero'
    if (!formData.valor_apresentado || parseFloat(formData.valor_apresentado) <= 0) newErrors.valor_apresentado = 'Valor apresentado deve ser maior que zero'
    if (!formData.data_apresentacao) newErrors.data_apresentacao = 'Data de apresentação é obrigatória'
    
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    
    if (!validarFormulario()) {
      setAlert({ type: 'error', message: 'Por favor, corrija os erros no formulário.' })
      return
    }
    
    setSaving(true)
    setAlert(null)
    
    try {
      const preNotaCompleta = `${formData.pre_nota_tipo}/${formData.pre_nota_numero}`
      
      const conciliacaoData = {
        unidade_id: formData.unidade_id,
        convenio_id: formData.convenio_id,
        numero_lote: preNotaCompleta,
        data_competencia: formData.competencia_mes && formData.competencia_ano 
          ? `${formData.competencia_ano}-${formData.competencia_mes.padStart(2, '0')}-01` : null,
        data_processamento: formData.data_apresentacao,
        data_pagamento: formData.data_pagamento || formData.data_previsao_pagamento || null,
        valor_cobrado: parseFloat(formData.valor_apresentado) || 0,
        valor_pago: parseFloat(formData.valor_pago) || 0,
        valor_glosa: parseFloat(formData.valor_glosa) || 0,
        valor_recurso: parseFloat(formData.valor_recurso) || 0,
        status: formData.status,
        observacoes: formData.observacoes,
        protocolo: formData.protocolo,
        metadata: {
          tipo_atendimento: formData.tipo_atendimento,
          qtd_contas: parseInt(formData.qtd_contas),
          nota_fiscal: formData.nota_fiscal,
          ano: formData.ano
        },
        updated_at: new Date()
      }
      
      const { error } = await supabase.from('conciliacoes').update(conciliacaoData).eq('id', id)
      if (error) throw error
      
      setAlert({ type: 'success', message: 'Conciliação atualizada com sucesso!' })
      setTimeout(() => navigate('/conciliacao'), 1500)
      
    } catch (error) {
      console.error('Erro ao atualizar:', error)
      setAlert({ type: 'error', message: `Erro ao atualizar conciliação: ${error.message}` })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    try {
      const { error } = await supabase.from('conciliacoes').delete().eq('id', id)
      if (error) throw error
      setAlert({ type: 'success', message: 'Conciliação excluída com sucesso!' })
      setTimeout(() => navigate('/conciliacao'), 1500)
    } catch (error) {
      setAlert({ type: 'error', message: `Erro ao excluir conciliação: ${error.message}` })
    }
    setShowDeleteModal(false)
  }

  const meses = [
    { value: '01', label: 'Janeiro' }, { value: '02', label: 'Fevereiro' }, { value: '03', label: 'Março' },
    { value: '04', label: 'Abril' }, { value: '05', label: 'Maio' }, { value: '06', label: 'Junho' },
    { value: '07', label: 'Julho' }, { value: '08', label: 'Agosto' }, { value: '09', label: 'Setembro' },
    { value: '10', label: 'Outubro' }, { value: '11', label: 'Novembro' }, { value: '12', label: 'Dezembro' }
  ]

  const anos = Array.from({ length: 10 }, (_, i) => new Date().getFullYear() - i)
  
  const statusOptions = [
    { value: 'pendente', label: 'Pendente' },
    { value: 'processada', label: 'Processada' },
    { value: 'conciliada', label: 'Conciliada' },
    { value: 'cancelada', label: 'Cancelada' }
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
      {/* Header */}
      <div className="bg-white border-b px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/conciliacao" className="p-1.5 hover:bg-gray-100 rounded-lg">
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </Link>
            <div>
              <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <FileText className="w-5 h-5 text-blue-600" />
                Editar Conciliação
              </h1>
              <p className="text-sm text-gray-600">
                ID: {id?.substring(0, 8)}... • <StatusBadge status={formData.status} />
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowDeleteModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-red-300 text-red-700 rounded-lg hover:bg-red-50 text-sm"
            >
              <Trash2 className="w-4 h-4" /> Excluir
            </button>
          </div>
        </div>
      </div>

      <div className="p-4">
        <div className="max-w-4xl mx-auto">
          {alert && <Alert type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

          <form onSubmit={handleSubmit} className="bg-white rounded-lg border">
            <div className="px-4 py-3 border-b bg-gray-50">
              <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-600" />
                Dados da Conciliação
              </h2>
            </div>

            <div className="p-4 space-y-4">
              {/* Status */}
              <div>
                <label className="block text-xs font-medium mb-1">Status *</label>
                <select
                  value={formData.status}
                  onChange={(e) => handleInputChange('status', e.target.value)}
                  className="w-full md:w-48 px-3 py-1.5 border rounded-lg text-sm"
                >
                  {statusOptions.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </div>

              {/* Pré-Nota, Convênio, Unidade */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Pré-Nota *</label>
                  <div className="flex gap-2">
                    <select
                      value={formData.pre_nota_tipo}
                      onChange={(e) => handleInputChange('pre_nota_tipo', e.target.value)}
                      className="w-20 px-2 py-1.5 border rounded-lg text-sm"
                    >
                      <option value="PS">PS</option>
                      <option value="INT">INT</option>
                      <option value="AMB">AMB</option>
                      <option value="EXA">EXA</option>
                    </select>
                    <input
                      type="text"
                      value={formData.pre_nota_numero}
                      onChange={(e) => handleInputChange('pre_nota_numero', e.target.value)}
                      className={`flex-1 px-3 py-1.5 border rounded-lg text-sm ${errors.pre_nota_numero ? 'border-red-300' : ''}`}
                    />
                  </div>
                  {errors.pre_nota_numero && <p className="text-xs text-red-600 mt-0.5">{errors.pre_nota_numero}</p>}
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Convênio *</label>
                  <div className="relative">
                    <select
                      value={formData.convenio_id}
                      onChange={(e) => handleInputChange('convenio_id', e.target.value)}
                      className={`w-full px-3 py-1.5 border rounded-lg text-sm appearance-none ${errors.convenio_id ? 'border-red-300' : ''}`}
                    >
                      <option value="">Selecione</option>
                      {convenios.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                    </select>
                    <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                  </div>
                  {errors.convenio_id && <p className="text-xs text-red-600 mt-0.5">{errors.convenio_id}</p>}
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Unidade *</label>
                  <div className="relative">
                    <select
                      value={formData.unidade_id}
                      onChange={(e) => handleInputChange('unidade_id', e.target.value)}
                      className={`w-full px-3 py-1.5 border rounded-lg text-sm appearance-none ${errors.unidade_id ? 'border-red-300' : ''}`}
                    >
                      <option value="">Selecione</option>
                      {unidades.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                    </select>
                    <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                  </div>
                  {errors.unidade_id && <p className="text-xs text-red-600 mt-0.5">{errors.unidade_id}</p>}
                </div>
              </div>

              {/* Tipo Atendimento */}
              <div>
                <label className="block text-xs font-medium mb-1">Tipo Atendimento</label>
                <input
                  type="text"
                  value={formData.tipo_atendimento}
                  onChange={(e) => handleInputChange('tipo_atendimento', e.target.value)}
                  className="w-full md:w-64 px-3 py-1.5 border rounded-lg text-sm"
                />
              </div>

              {/* Nota Fiscal e Protocolo */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Nota Fiscal</label>
                  <div className="relative">
                    <Receipt className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      value={formData.nota_fiscal}
                      onChange={(e) => handleInputChange('nota_fiscal', e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 border rounded-lg text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Protocolo</label>
                  <div className="relative">
                    <Hash className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      value={formData.protocolo}
                      onChange={(e) => handleInputChange('protocolo', e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 border rounded-lg text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Valores */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Valor Cobrado *</label>
                  <div className="relative">
                    <DollarSign className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      value={formData.valor_apresentado}
                      onChange={(e) => handleValorChange('valor_apresentado', e.target.value)}
                      className={`w-full pl-8 pr-3 py-1.5 border rounded-lg text-sm ${errors.valor_apresentado ? 'border-red-300' : ''}`}
                    />
                  </div>
                  {valorFormatado && <p className="text-xs text-gray-500 mt-0.5">{valorFormatado}</p>}
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Valor Pago</label>
                  <div className="relative">
                    <DollarSign className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      value={formData.valor_pago}
                      onChange={(e) => handleValorChange('valor_pago', e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 border rounded-lg text-sm"
                    />
                  </div>
                  {valorPagoFormatado && <p className="text-xs text-gray-500 mt-0.5">{valorPagoFormatado}</p>}
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Valor Glosa</label>
                  <div className="relative">
                    <DollarSign className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      value={formData.valor_glosa}
                      onChange={(e) => handleInputChange('valor_glosa', e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 border rounded-lg text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Valor Recurso</label>
                  <div className="relative">
                    <DollarSign className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      value={formData.valor_recurso}
                      onChange={(e) => handleInputChange('valor_recurso', e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 border rounded-lg text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Qtd Contas */}
              <div>
                <label className="block text-xs font-medium mb-1">Qtd Contas *</label>
                <div className="relative w-full md:w-32">
                  <Hash className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="number"
                    min="1"
                    value={formData.qtd_contas}
                    onChange={(e) => handleInputChange('qtd_contas', e.target.value)}
                    className={`w-full pl-8 pr-3 py-1.5 border rounded-lg text-sm ${errors.qtd_contas ? 'border-red-300' : ''}`}
                  />
                </div>
                {errors.qtd_contas && <p className="text-xs text-red-600 mt-0.5">{errors.qtd_contas}</p>}
              </div>

              {/* Datas */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Data Apresentação *</label>
                  <div className="relative">
                    <Calendar className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="date"
                      value={formData.data_apresentacao}
                      onChange={(e) => handleInputChange('data_apresentacao', e.target.value)}
                      className={`w-full pl-8 pr-3 py-1.5 border rounded-lg text-sm ${errors.data_apresentacao ? 'border-red-300' : ''}`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Previsão Pagamento</label>
                  <div className="relative">
                    <Clock className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="date"
                      value={formData.data_previsao_pagamento}
                      onChange={(e) => handleInputChange('data_previsao_pagamento', e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 border rounded-lg text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Data Pagamento</label>
                  <div className="relative">
                    <CheckCircle className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="date"
                      value={formData.data_pagamento}
                      onChange={(e) => handleInputChange('data_pagamento', e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 border rounded-lg text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Observações */}
              <div>
                <label className="block text-xs font-medium mb-1">Observações</label>
                <textarea
                  rows={2}
                  value={formData.observacoes}
                  onChange={(e) => handleInputChange('observacoes', e.target.value)}
                  className="w-full px-3 py-1.5 border rounded-lg text-sm resize-none"
                />
              </div>
            </div>

            <div className="px-4 py-3 border-t bg-gray-50 flex justify-end gap-2 rounded-b-lg">
              <Link to="/conciliacao" className="px-4 py-1.5 border rounded-lg text-sm hover:bg-white">
                Cancelar
              </Link>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 text-sm flex items-center gap-1.5"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Salvando...' : 'Salvar Alterações'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <ModalConfirmacao
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={handleDelete}
        title="Excluir Conciliação"
        message="Tem certeza que deseja excluir esta conciliação? Esta ação não pode ser desfeita."
        confirmText="Sim, excluir"
        confirmColor="red"
      />
    </div>
  )
}