import { useState, useEffect } from 'react'
import { useNavigate, Link, useParams } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import { buildConciliationLot, canonicalConciliationLot, parseConciliationReference } from '../../utils/conciliacaoIdentity'
import { 
  Save, X, FileText, Building2, CreditCard, Calendar,
  DollarSign, Hash, Clock, AlertCircle, CheckCircle,
  Info, ChevronDown, Trash2, ArrowLeft, Receipt,
  FileCode, Package, User, MapPin, Phone, Mail,
  Scale, FileWarning, TrendingUp, TrendingDown, Wallet,
  Shield, Sparkles, Zap, Bell, Eye, Edit, RefreshCw
} from 'lucide-react'

const parseValorMonetario = (valor) => {
  if (valor === null || valor === undefined || valor === '') return 0
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : 0
  let texto = String(valor).trim().replace(/R\$\s?/g, '').replace(/\s/g, '')
  if (texto.includes(',')) {
    texto = texto.replace(/\./g, '').replace(',', '.')
  } else {
    const partes = texto.split('.')
    if (partes.length > 2 || (partes.length === 2 && partes[1].length === 3)) texto = texto.replace(/\./g, '')
  }
  const numero = Number(texto)
  return Number.isFinite(numero) ? numero : 0
}

const formatarMoeda = (valor) => parseValorMonetario(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

// =============================================
// COMPONENTE: Alert Moderno
// =============================================
const Alert = ({ type, message, onClose }) => {
  const config = {
    success: 'bg-emerald-50 border-emerald-200 text-emerald-800',
    error: 'bg-rose-50 border-rose-200 text-rose-800',
    warning: 'bg-amber-50 border-amber-200 text-amber-800',
    info: 'bg-sky-50 border-sky-200 text-sky-800'
  }
  
  const icons = {
    success: <CheckCircle className="w-5 h-5 text-emerald-600" />,
    error: <AlertCircle className="w-5 h-5 text-rose-600" />,
    warning: <AlertCircle className="w-5 h-5 text-amber-600" />,
    info: <Info className="w-5 h-5 text-sky-600" />
  }
  
  return (
    <div className={`${config[type]} border rounded-xl p-4 mb-4 flex items-start gap-3 shadow-sm`}>
      {icons[type]}
      <div className="flex-1 text-sm">{message}</div>
      {onClose && (
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: StatusBadge Moderno
// =============================================
const StatusBadge = ({ status }) => {
  const config = {
    conciliada: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    pendente: 'bg-amber-100 text-amber-700 border-amber-200',
    processada: 'bg-sky-100 text-sky-700 border-sky-200',
    cancelada: 'bg-rose-100 text-rose-700 border-rose-200'
  }
  
  const labels = {
    conciliada: 'Conciliada', pendente: 'Pendente',
    processada: 'Processada', cancelada: 'Cancelada'
  }
  
  const style = config[status] || 'bg-gray-100 text-gray-700 border-gray-200'
  
  return (
    <span className={`px-2.5 py-1 rounded-full text-xs font-medium border ${style}`}>
      {labels[status] || status}
    </span>
  )
}

// =============================================
// COMPONENTE: InfoCard
// =============================================
const InfoCard = ({ title, value, icon: Icon, color, subtitle }) => {
  const gradients = {
    blue: 'from-sky-100 to-indigo-100',
    green: 'from-emerald-100 to-teal-100',
    red: 'from-rose-100 to-red-100',
    yellow: 'from-amber-100 to-orange-100',
    purple: 'from-purple-100 to-indigo-100'
  }
  
  const iconColors = {
    blue: 'text-sky-600',
    green: 'text-emerald-600',
    red: 'text-rose-600',
    yellow: 'text-amber-600',
    purple: 'text-purple-600'
  }
  
  return (
    <div className={`bg-gradient-to-r ${gradients[color]} rounded-xl p-3 transition-all hover:shadow-md`}>
      <div className="flex items-center gap-2 mb-1">
        <Icon className={`w-4 h-4 ${iconColors[color]}`} />
        <span className="text-xs font-medium text-gray-600">{title}</span>
      </div>
      <p className="text-lg font-bold text-gray-900">{value}</p>
      {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
    </div>
  )
}

// =============================================
// COMPONENTE: Switch
// =============================================
const Switch = ({ checked, onChange, label }) => {
  return (
    <label className="relative inline-flex items-center cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="sr-only peer"
      />
      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-sky-300 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-sky-600"></div>
      {label && <span className="ms-3 text-sm text-gray-600">{label}</span>}
    </label>
  )
}

// =============================================
// COMPONENTE: ModalConfirmacao Moderno
// =============================================
const ModalConfirmacao = ({ isOpen, onClose, onConfirm, title, message, confirmText = 'Confirmar', confirmColor = 'red' }) => {
  if (!isOpen) return null

  const colorConfig = {
    red: 'bg-gradient-to-r from-rose-500 to-red-500 hover:from-rose-600 hover:to-red-600',
    blue: 'bg-gradient-to-r from-sky-500 to-indigo-500 hover:from-sky-600 hover:to-indigo-600',
    green: 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600'
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 backdrop-blur-sm animate-fadeIn sm:p-4">
      <div className="max-h-[calc(100dvh-1rem)] w-full overflow-y-auto rounded-2xl bg-white shadow-2xl animate-scaleIn sm:max-w-md">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-rose-100 rounded-xl">
              <AlertCircle className="w-5 h-5 text-rose-600" />
            </div>
            <h3 className="text-xl font-bold text-gray-900">{title}</h3>
          </div>
          <p className="text-gray-600 pl-11">{message}</p>
        </div>
        <div className="p-5 border-t bg-gray-50 flex justify-end gap-3 rounded-b-2xl">
          <button onClick={onClose} className="px-5 py-2 border border-gray-200 text-gray-700 rounded-xl hover:bg-white transition font-medium">
            Cancelar
          </button>
          <button onClick={onConfirm} className={`px-5 py-2 ${colorConfig[confirmColor]} text-white rounded-xl transition shadow-sm font-medium`}>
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
  const [unidadeInfo, setUnidadeInfo] = useState(null)
  const [convenioInfo, setConvenioInfo] = useState(null)
  const [guias, setGuias] = useState([])
  const [glosas, setGlosas] = useState([])
  const [recursos, setRecursos] = useState([])
  
  const [formData, setFormData] = useState({
    // Dados básicos
    pre_nota_tipo: '',
    pre_nota_numero: '',
    convenio_id: '',
    unidade_id: '',
    tipo_atendimento: '',
    protocolo: '',
    
    // Datas
    data_competencia: '',
    data_processamento: '',
    data_pagamento: '',
    data_previsao_pagamento: '',
    data_pagamento_realizada: '',
    
    // Valores
    valor_cobrado: '',
    valor_pago: '',
    valor_glosa: '',
    valor_recurso: '',
    valor_tributos: '',
    
    // Controle
    status: 'pendente',
    observacoes: '',
    
    // Metadados
    ano: '',
    competencia_mes: '',
    competencia_ano: '',
    qtd_contas: '',
    nota_fiscal: '',
    nota_fiscal_data: '',
    nota_fiscal_valor: '',
    nota_fiscal_url: '',
    
    // Notificações
    notificado_previsao: false,
    notificado_atraso: false,
    notificado_sem_recebimento: false,
    data_ultima_notificacao: '',
    ultimo_alerta_atraso: '',
    
    // Outros
    arquivo_xml_url: '',
    metadata: {}
  })

  // Formatações
  const [valorCobradoFormatado, setValorCobradoFormatado] = useState('')
  const [valorPagoFormatado, setValorPagoFormatado] = useState('')
  const [valorGlosaFormatado, setValorGlosaFormatado] = useState('')
  const [valorRecursoFormatado, setValorRecursoFormatado] = useState('')
  const [valorTributosFormatado, setValorTributosFormatado] = useState('')

  useEffect(() => {
    if (tenantAtual?.id && id) {
      carregarDados()
      carregarConvenios()
      carregarDadosRelacionados()
    }
  }, [tenantAtual, id])

  const carregarConvenios = async () => {
    try {
      const { data } = await supabase
        .from('convenios')
        .select('id, nome, codigo_ans, cnpj')
        .eq('tenant_id', tenantAtual.id)
        .eq('status', 'ativo')
        .order('nome')
      setConvenios(data || [])
    } catch (error) {
      console.error('Erro ao carregar convênios:', error)
    }
  }

  const carregarDadosRelacionados = async () => {
    try {
      // Carregar guias
      const { data: guiasData } = await supabase
        .from('guias_tiss')
        .select('*')
        .eq('conciliacao_id', id)
      setGuias(guiasData || [])
      
      // Carregar glosas
      const { data: glosasData } = await supabase
        .from('glosas')
        .select('*')
        .eq('conciliacao_id', id)
      setGlosas(glosasData || [])
      
      // Carregar recursos
      const { data: recursosData } = await supabase
        .from('recursos')
        .select('*')
        .eq('conciliacao_id', id)
      setRecursos(recursosData || [])
    } catch (error) {
      console.error('Erro ao carregar dados relacionados:', error)
    }
  }

  const carregarDados = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('conciliacoes')
        .select(`*, unidades (id, nome, cidade, uf, cnpj, telefone, email), convenios (id, nome, codigo_ans, cnpj)`)
        .eq('id', id)
        .single()
      
      if (error) throw error
      
      // Buscar informações adicionais
      if (data.unidade_id) {
        const { data: unidadeInfoData } = await supabase
          .from('unidades')
          .select('nome, cidade, uf, cnpj, telefone, email')
          .eq('id', data.unidade_id)
          .single()
        setUnidadeInfo(unidadeInfoData)
      }
      
      if (data.convenio_id) {
        const { data: convenioInfoData } = await supabase
          .from('convenios')
          .select('nome, codigo_ans, cnpj')
          .eq('id', data.convenio_id)
          .single()
        setConvenioInfo(convenioInfoData)
      }
      
      const preNotaRef = parseConciliationReference(data.numero_lote)
      const metadata = data.metadata || {}
      const notaFiscal = metadata.nota_fiscal || {}
      
      // Extrair competência da data_competencia
      let competenciaMes = ''
      let competenciaAno = ''
      if (data.data_competencia) {
        const competenciaParts = data.data_competencia.split('-')
        if (competenciaParts.length === 3) {
          competenciaAno = competenciaParts[0]
          competenciaMes = competenciaParts[1]
        }
      }
      
      setFormData({
        // Dados básicos
        pre_nota_tipo: preNotaRef.type || metadata.tipo_pre_nota || '',
        pre_nota_numero: preNotaRef.reference || '',
        convenio_id: data.convenio_id || '',
        unidade_id: data.unidade_id || '',
        tipo_atendimento: metadata.tipo_atendimento || '',
        protocolo: data.protocolo || '',
        
        // Datas
        data_competencia: data.data_competencia || '',
        data_processamento: data.data_processamento || '',
        data_pagamento: data.data_pagamento_realizada || '',
        data_previsao_pagamento: data.data_pagamento || '',
        data_pagamento_realizada: data.data_pagamento_realizada || '',
        
        // Valores
        valor_cobrado: data.valor_cobrado?.toString() || '',
        valor_pago: data.valor_pago?.toString() || '',
        valor_glosa: data.valor_glosa?.toString() || '',
        valor_recurso: data.valor_recurso?.toString() || '',
        valor_tributos: data.valor_tributos?.toString() || '',
        
        // Controle
        status: data.status || 'pendente',
        observacoes: data.observacoes || '',
        
        // Metadados
        ano: metadata.ano || new Date().getFullYear().toString(),
        competencia_mes: competenciaMes,
        competencia_ano: competenciaAno,
        qtd_contas: metadata.qtd_contas || '',
        nota_fiscal: notaFiscal.numero || '',
        nota_fiscal_data: notaFiscal.data_emissao || '',
        nota_fiscal_valor: notaFiscal.valor_total?.toString() || '',
        nota_fiscal_url: notaFiscal.url_arquivo || '',
        
        // Notificações
        notificado_previsao: data.notificado_previsao || false,
        notificado_atraso: data.notificado_atraso || false,
        notificado_sem_recebimento: data.notificado_sem_recebimento || false,
        data_ultima_notificacao: data.data_ultima_notificacao || '',
        ultimo_alerta_atraso: data.ultimo_alerta_atraso || '',
        
        // Outros
        arquivo_xml_url: data.arquivo_xml_url || '',
        metadata: metadata
      })
      
      // Formatar valores
      if (data.valor_cobrado) {
        setValorCobradoFormatado(data.valor_cobrado.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }))
      }
      if (data.valor_pago) {
        setValorPagoFormatado(data.valor_pago.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }))
      }
      if (data.valor_glosa) {
        setValorGlosaFormatado(data.valor_glosa.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }))
      }
      if (data.valor_recurso) {
        setValorRecursoFormatado(formatarMoeda(data.valor_recurso))
      }
      if (data.valor_tributos) {
        setValorTributosFormatado(formatarMoeda(data.valor_tributos))
      }
      
    } catch (error) {
      console.error('Erro ao carregar:', error)
      notify.error('Erro ao carregar dados da conciliação')
    } finally {
      setLoading(false)
    }
  }

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: null }))
  }

  const handleValorChange = (field, value) => {
    let cleanValue = value.replace(/[^\d.,]/g, '')
    const possuiVirgula = cleanValue.includes(',')
    if (possuiVirgula) cleanValue = cleanValue.replace(/\./g, '').replace(',', '.')
    const parts = cleanValue.split('.')
    if (parts.length > 2) cleanValue = parts[0] + '.' + parts.slice(1).join('')
    
    setFormData(prev => ({ ...prev, [field]: cleanValue }))
    
    if (cleanValue) {
      const num = parseValorMonetario(cleanValue)
      const formatado = formatarMoeda(num)
      if (field === 'valor_cobrado') setValorCobradoFormatado(formatado)
      else if (field === 'valor_pago') setValorPagoFormatado(formatado)
      else if (field === 'valor_glosa') setValorGlosaFormatado(formatado)
      else if (field === 'valor_recurso') setValorRecursoFormatado(formatado)
      else if (field === 'valor_tributos') setValorTributosFormatado(formatado)
    } else {
      if (field === 'valor_cobrado') setValorCobradoFormatado('')
      else if (field === 'valor_pago') setValorPagoFormatado('')
      else if (field === 'valor_glosa') setValorGlosaFormatado('')
      else if (field === 'valor_recurso') setValorRecursoFormatado('')
      else if (field === 'valor_tributos') setValorTributosFormatado('')
    }
  }

  const validarFormulario = () => {
    const newErrors = {}
    if (!formData.pre_nota_tipo) newErrors.pre_nota_tipo = 'Selecione PS, INT, AMB ou EXA'
    if (!formData.pre_nota_numero.trim()) newErrors.pre_nota_numero = 'Pré-nota é obrigatória'
    if (!formData.convenio_id) newErrors.convenio_id = 'Convênio é obrigatório'
    if (!formData.unidade_id) newErrors.unidade_id = 'Unidade é obrigatória'
    if (!formData.data_competencia) newErrors.data_competencia = 'Data de competência é obrigatória'
    if (!formData.data_processamento) newErrors.data_processamento = 'Data de apresentação é obrigatória'
    
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    
    if (!validarFormulario()) {
      notify.error('Por favor, corrija os erros no formulário.')
      return
    }
    
    setSaving(true)
    
    try {
      const preNotaCompleta = buildConciliationLot(formData.pre_nota_tipo, formData.pre_nota_numero)
      
      const { data: duplicadas, error: duplicateError } = await supabase.rpc('find_conciliacao_duplicate', {
        p_tenant_id: tenantAtual.id,
        p_convenio_id: formData.convenio_id,
        p_unidade_id: formData.unidade_id,
        p_numero_lote: preNotaCompleta,
        p_exclude_id: id
      })
      if (duplicateError) throw duplicateError
      if (duplicadas?.length) throw new Error(`Duplicidade bloqueada: já existe ${duplicadas[0].numero_lote} para a mesma operadora e unidade.`)

      // Construir metadata
      const metadata = {
        tipo_atendimento: formData.tipo_atendimento,
        tipo_pre_nota: formData.pre_nota_tipo,
        identidade_lote: canonicalConciliationLot(preNotaCompleta),
        qtd_contas: parseInt(formData.qtd_contas) || 0,
        ano: formData.ano,
        nota_fiscal: {
          numero: formData.nota_fiscal,
          data_emissao: formData.nota_fiscal_data,
          valor_total: parseFloat(formData.nota_fiscal_valor) || 0,
          url_arquivo: formData.nota_fiscal_url
        }
      }
      
      const conciliacaoData = {
        unidade_id: formData.unidade_id,
        convenio_id: formData.convenio_id,
        numero_lote: preNotaCompleta,
        data_competencia: formData.data_competencia,
        data_processamento: formData.data_processamento,
        data_pagamento: formData.data_previsao_pagamento || null,
        data_pagamento_realizada: formData.data_pagamento_realizada || formData.data_pagamento || null,
        valor_cobrado: parseValorMonetario(formData.valor_cobrado),
        valor_pago: parseValorMonetario(formData.valor_pago),
        valor_glosa: parseValorMonetario(formData.valor_glosa),
        valor_recurso: parseValorMonetario(formData.valor_recurso),
        valor_tributos: parseValorMonetario(formData.valor_tributos),
        status: formData.status,
        observacoes: formData.observacoes,
        protocolo: formData.protocolo,
        arquivo_xml_url: formData.arquivo_xml_url,
        metadata: metadata,
        notificado_previsao: formData.notificado_previsao,
        notificado_atraso: formData.notificado_atraso,
        notificado_sem_recebimento: formData.notificado_sem_recebimento,
        data_ultima_notificacao: formData.data_ultima_notificacao || null,
        ultimo_alerta_atraso: formData.ultimo_alerta_atraso || null,
        updated_at: new Date()
      }
      
      // Remover campos undefined
      Object.keys(conciliacaoData).forEach(key => {
        if (conciliacaoData[key] === undefined) delete conciliacaoData[key]
      })
      
      const { error } = await supabase.from('conciliacoes').update(conciliacaoData).eq('id', id)
      if (error) throw error
      
      notify.success('Conciliação atualizada com sucesso!')
      setTimeout(() => navigate('/conciliacao'), 1500)
      
    } catch (error) {
      console.error('Erro ao atualizar:', error)
      if (error?.code === '23505') notify.error('Já existe uma conciliação com a mesma operadora, unidade e lote/pré-nota.')
      else notify.error(`Erro ao atualizar conciliação: ${error.message}`)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    try {
      const { error } = await supabase.from('conciliacoes').delete().eq('id', id)
      if (error) throw error
      notify.success('Conciliação excluída com sucesso!')
      setTimeout(() => navigate('/conciliacao'), 1500)
    } catch (error) {
      notify.error(`Erro ao excluir conciliação: ${error.message}`)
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
    { value: 'pendente', label: 'Pendente', color: 'bg-amber-100 text-amber-700' },
    { value: 'processada', label: 'Processada', color: 'bg-sky-100 text-sky-700' },
    { value: 'conciliada', label: 'Conciliada', color: 'bg-emerald-100 text-emerald-700' },
    { value: 'cancelada', label: 'Cancelada', color: 'bg-rose-100 text-rose-700' }
  ]

  const totalLiquido = (parseFloat(formData.valor_cobrado) || 0) - (parseFloat(formData.valor_glosa) || 0) + (parseFloat(formData.valor_recurso) || 0)
  const saldoPendente = (parseFloat(formData.valor_cobrado) || 0) - (parseFloat(formData.valor_pago) || 0)
  const taxaGlosa = (parseFloat(formData.valor_cobrado) || 0) > 0 
    ? ((parseFloat(formData.valor_glosa) || 0) / (parseFloat(formData.valor_cobrado) || 1)) * 100 
    : 0

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gradient-to-br from-gray-50 to-gray-100">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-sky-600"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header Moderno */}
      <div className="bg-white border-b border-gray-100 px-6 py-4 sticky top-0 z-10 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/conciliacao" className="p-2 hover:bg-gray-100 rounded-xl transition group">
              <ArrowLeft className="w-5 h-5 text-gray-500 group-hover:text-sky-600" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-sky-700 to-indigo-700 bg-clip-text text-transparent flex items-center gap-2">
                <div className="p-1.5 bg-gradient-to-r from-sky-500 to-indigo-500 rounded-xl shadow-md">
                  <Edit className="w-4 h-4 text-white" />
                </div>
                Editar Conciliação
              </h1>
              <p className="text-sm text-gray-500 mt-0.5 flex items-center gap-2">
                ID: {id?.substring(0, 8)}...
                <span className="w-1 h-1 bg-gray-300 rounded-full"></span>
                <StatusBadge status={formData.status} />
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowDeleteModal(true)}
              className="flex items-center gap-2 px-4 py-2 border border-rose-200 text-rose-700 rounded-xl hover:bg-rose-50 transition font-medium"
            >
              <Trash2 className="w-4 h-4" /> Excluir
            </button>
          </div>
        </div>
      </div>

      <div className="p-6">
        <div className="max-w-6xl mx-auto">
          {/* Cards de Resumo Financeiro */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
            <InfoCard title="Valor Cobrado" value={valorCobradoFormatado || 'R$ 0,00'} icon={DollarSign} color="blue" />
            <InfoCard title="Valor Pago" value={valorPagoFormatado || 'R$ 0,00'} icon={CheckCircle} color="green" />
            <InfoCard title="Tributos" value={valorTributosFormatado || 'R$ 0,00'} icon={Receipt} color="yellow" />
            <InfoCard title="Valor Glosa" value={valorGlosaFormatado || 'R$ 0,00'} icon={AlertCircle} color="red" subtitle={`${taxaGlosa.toFixed(1)}%`} />
            <InfoCard title="Saldo Pendente" value={saldoPendente.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} icon={Wallet} color="yellow" />
            <InfoCard title="Valor Líquido" value={totalLiquido.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} icon={TrendingUp} color="purple" />
          </div>

          {/* Alertas */}
          {alert && <Alert type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

          {/* Formulário Principal */}
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Seção 1: Dados Básicos */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-6 py-4 border-b bg-gradient-to-r from-gray-50 to-white">
                <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                  <div className="p-1.5 bg-gradient-to-r from-sky-500 to-indigo-500 rounded-lg">
                    <FileText className="w-4 h-4 text-white" />
                  </div>
                  Dados Básicos
                </h2>
              </div>
              <div className="p-6 space-y-5">
                {/* Status */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Status *</label>
                  <div className="flex flex-wrap gap-2">
                    {statusOptions.map((s) => (
                      <button
                        key={s.value}
                        type="button"
                        onClick={() => handleInputChange('status', s.value)}
                        className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                          formData.status === s.value
                            ? `${s.color} ring-2 ring-offset-2 ring-sky-500 shadow-md`
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Pré-Nota, Convênio, Unidade */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Pré-Nota *</label>
                    <div className="flex gap-2">
                      <select
                        value={formData.pre_nota_tipo}
                        onChange={(e) => handleInputChange('pre_nota_tipo', e.target.value)}
                        className="w-24 px-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 bg-gray-50 text-gray-700"
                      >
                        <option value="">Selecione</option>
                        <option value="PS">PS</option>
                        <option value="INT">INT</option>
                        <option value="AMB">AMB</option>
                        <option value="EXA">EXA</option>
                      </select>
                      <input
                        type="text"
                        value={formData.pre_nota_numero}
                        onChange={(e) => handleInputChange('pre_nota_numero', e.target.value)}
                        className={`flex-1 px-3 py-2.5 border rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition ${errors.pre_nota_numero ? 'border-rose-300 bg-rose-50' : 'border-gray-200'}`}
                      />
                    </div>
                    {errors.pre_nota_numero && <p className="text-xs text-rose-600 mt-1">{errors.pre_nota_numero}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Convênio *</label>
                    <div className="relative">
                      <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <select
                        value={formData.convenio_id}
                        onChange={(e) => handleInputChange('convenio_id', e.target.value)}
                        className={`w-full pl-10 pr-10 py-2.5 border rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 appearance-none ${errors.convenio_id ? 'border-rose-300 bg-rose-50' : 'border-gray-200'}`}
                      >
                        <option value="">Selecione um convênio</option>
                        {convenios.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                      </select>
                      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                    </div>
                    {errors.convenio_id && <p className="text-xs text-rose-600 mt-1">{errors.convenio_id}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Unidade *</label>
                    <div className="relative">
                      <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <select
                        value={formData.unidade_id}
                        onChange={(e) => handleInputChange('unidade_id', e.target.value)}
                        className={`w-full pl-10 pr-10 py-2.5 border rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 appearance-none ${errors.unidade_id ? 'border-rose-300 bg-rose-50' : 'border-gray-200'}`}
                      >
                        <option value="">Selecione a unidade</option>
                        {unidades.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                      </select>
                      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                    </div>
                    {errors.unidade_id && <p className="text-xs text-rose-600 mt-1">{errors.unidade_id}</p>}
                  </div>
                </div>

                {/* Tipo Atendimento e Protocolo */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Tipo Atendimento</label>
                    <div className="relative">
                      <Package className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="text"
                        value={formData.tipo_atendimento}
                        onChange={(e) => handleInputChange('tipo_atendimento', e.target.value)}
                        className="w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
                        placeholder="Ex: Pronto Socorro, Internação, Ambulatorial"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Protocolo</label>
                    <div className="relative">
                      <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="text"
                        value={formData.protocolo}
                        onChange={(e) => handleInputChange('protocolo', e.target.value)}
                        className="w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
                        placeholder="Número do protocolo"
                      />
                    </div>
                  </div>
                </div>

                {/* Informações da Unidade */}
                {unidadeInfo && (
                  <div className="bg-gradient-to-r from-sky-50 to-indigo-50 rounded-xl p-4 border border-sky-200">
                    <p className="text-xs font-semibold text-sky-700 uppercase tracking-wide mb-2 flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> Informações da Unidade
                    </p>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                      <div><span className="text-gray-500">Cidade/UF:</span> <span className="font-medium text-gray-700">{unidadeInfo.cidade}/{unidadeInfo.uf}</span></div>
                      <div><span className="text-gray-500">CNPJ:</span> <span className="font-mono text-gray-700">{unidadeInfo.cnpj}</span></div>
                      <div><span className="text-gray-500">Telefone:</span> <span className="text-gray-700">{unidadeInfo.telefone || 'N/A'}</span></div>
                      <div><span className="text-gray-500">Email:</span> <span className="text-gray-700">{unidadeInfo.email || 'N/A'}</span></div>
                    </div>
                  </div>
                )}

                {/* Informações do Convênio */}
                {convenioInfo && (
                  <div className="bg-gradient-to-r from-purple-50 to-indigo-50 rounded-xl p-4 border border-purple-200">
                    <p className="text-xs font-semibold text-purple-700 uppercase tracking-wide mb-2 flex items-center gap-1">
                      <CreditCard className="w-3 h-3" /> Informações do Convênio
                    </p>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                      <div><span className="text-gray-500">Código ANS:</span> <span className="font-medium text-gray-700">{convenioInfo.codigo_ans || 'N/A'}</span></div>
                      <div><span className="text-gray-500">CNPJ:</span> <span className="font-mono text-gray-700">{convenioInfo.cnpj || 'N/A'}</span></div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Seção 2: Datas */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-6 py-4 border-b bg-gradient-to-r from-gray-50 to-white">
                <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                  <div className="p-1.5 bg-gradient-to-r from-emerald-500 to-teal-500 rounded-lg">
                    <Calendar className="w-4 h-4 text-white" />
                  </div>
                  Datas
                </h2>
              </div>
              <div className="p-6 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Data Competência *</label>
                    <div className="relative">
                      <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="date"
                        value={formData.data_competencia}
                        onChange={(e) => handleInputChange('data_competencia', e.target.value)}
                        className={`w-full pl-10 pr-3 py-2.5 border rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition ${errors.data_competencia ? 'border-rose-300 bg-rose-50' : 'border-gray-200'}`}
                      />
                    </div>
                    {errors.data_competencia && <p className="text-xs text-rose-600 mt-1">{errors.data_competencia}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Data Apresentação *</label>
                    <div className="relative">
                      <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="date"
                        value={formData.data_processamento}
                        onChange={(e) => handleInputChange('data_processamento', e.target.value)}
                        className={`w-full pl-10 pr-3 py-2.5 border rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition ${errors.data_processamento ? 'border-rose-300 bg-rose-50' : 'border-gray-200'}`}
                      />
                    </div>
                    {errors.data_processamento && <p className="text-xs text-rose-600 mt-1">{errors.data_processamento}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Data Previsão Pagamento</label>
                    <div className="relative">
                      <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="date"
                        value={formData.data_previsao_pagamento}
                        onChange={(e) => handleInputChange('data_previsao_pagamento', e.target.value)}
                        className="w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Data Pagamento Real</label>
                    <div className="relative">
                      <CheckCircle className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="date"
                        value={formData.data_pagamento_realizada}
                        onChange={(e) => handleInputChange('data_pagamento_realizada', e.target.value)}
                        className="w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Seção 3: Valores Financeiros */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-6 py-4 border-b bg-gradient-to-r from-gray-50 to-white">
                <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                  <div className="p-1.5 bg-gradient-to-r from-sky-500 to-indigo-500 rounded-lg">
                    <DollarSign className="w-4 h-4 text-white" />
                  </div>
                  Valores Financeiros
                </h2>
              </div>
              <div className="p-6 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Valor Cobrado *</label>
                    <div className="relative">
                      <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="text"
                        value={formData.valor_cobrado}
                        onChange={(e) => handleValorChange('valor_cobrado', e.target.value)}
                        className={`w-full pl-10 pr-3 py-2.5 border rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition ${errors.valor_cobrado ? 'border-rose-300 bg-rose-50' : 'border-gray-200'}`}
                        placeholder="0,00"
                      />
                    </div>
                    {valorCobradoFormatado && <p className="text-xs text-emerald-600 mt-1">{valorCobradoFormatado}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Valor Pago</label>
                    <div className="relative">
                      <CheckCircle className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="text"
                        value={formData.valor_pago}
                        onChange={(e) => handleValorChange('valor_pago', e.target.value)}
                        className="w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
                        placeholder="0,00"
                      />
                    </div>
                    {valorPagoFormatado && <p className="text-xs text-emerald-600 mt-1">{valorPagoFormatado}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Valor Glosa</label>
                    <div className="relative">
                      <AlertCircle className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="text"
                        value={formData.valor_glosa}
                        onChange={(e) => handleValorChange('valor_glosa', e.target.value)}
                        className="w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
                        placeholder="0,00"
                      />
                    </div>
                    {valorGlosaFormatado && <p className="text-xs text-rose-600 mt-1">{valorGlosaFormatado}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Tributos/Retenções</label>
                    <div className="relative">
                      <Receipt className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="text"
                        value={formData.valor_tributos}
                        onChange={(e) => handleValorChange('valor_tributos', e.target.value)}
                        className="w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
                        placeholder="0,00"
                      />
                    </div>
                    {valorTributosFormatado && <p className="text-xs text-amber-600 mt-1">{valorTributosFormatado}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Valor Recurso</label>
                    <div className="relative">
                      <Scale className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="text"
                        value={formData.valor_recurso}
                        onChange={(e) => handleValorChange('valor_recurso', e.target.value)}
                        className="w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
                        placeholder="0,00"
                      />
                    </div>
                    {valorRecursoFormatado && <p className="text-xs text-purple-600 mt-1">{valorRecursoFormatado}</p>}
                  </div>
                </div>
              </div>
            </div>

            {/* Seção 4: Metadados */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-6 py-4 border-b bg-gradient-to-r from-gray-50 to-white">
                <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                  <div className="p-1.5 bg-gradient-to-r from-amber-500 to-orange-500 rounded-lg">
                    <Package className="w-4 h-4 text-white" />
                  </div>
                  Metadados
                </h2>
              </div>
              <div className="p-6 space-y-5">
                {/* Competência e Ano */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Mês Competência</label>
                    <select
                      value={formData.competencia_mes}
                      onChange={(e) => handleInputChange('competencia_mes', e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                    >
                      <option value="">Selecione</option>
                      {meses.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Ano Competência</label>
                    <select
                      value={formData.competencia_ano}
                      onChange={(e) => handleInputChange('competencia_ano', e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                    >
                      <option value="">Selecione</option>
                      {anos.map((ano) => <option key={ano} value={ano}>{ano}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Ano Referência</label>
                    <select
                      value={formData.ano}
                      onChange={(e) => handleInputChange('ano', e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                    >
                      <option value="">Selecione</option>
                      {anos.map((ano) => <option key={ano} value={ano}>{ano}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Qtd Contas</label>
                    <div className="relative">
                      <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="number"
                        min="0"
                        value={formData.qtd_contas}
                        onChange={(e) => handleInputChange('qtd_contas', e.target.value)}
                        className="w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
                      />
                    </div>
                  </div>
                </div>

                {/* Nota Fiscal */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Nota Fiscal Número</label>
                    <div className="relative">
                      <Receipt className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="text"
                        value={formData.nota_fiscal}
                        onChange={(e) => handleInputChange('nota_fiscal', e.target.value)}
                        className="w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
                        placeholder="Número da NF"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Nota Fiscal Data Emissão</label>
                    <div className="relative">
                      <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="date"
                        value={formData.nota_fiscal_data}
                        onChange={(e) => handleInputChange('nota_fiscal_data', e.target.value)}
                        className="w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Nota Fiscal Valor</label>
                    <div className="relative">
                      <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="text"
                        value={formData.nota_fiscal_valor}
                        onChange={(e) => handleInputChange('nota_fiscal_valor', e.target.value)}
                        className="w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
                        placeholder="0,00"
                      />
                    </div>
                  </div>
                </div>

                {/* Nota Fiscal URL */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Nota Fiscal URL</label>
                  <div className="relative">
                    <Link className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="url"
                      value={formData.nota_fiscal_url}
                      onChange={(e) => handleInputChange('nota_fiscal_url', e.target.value)}
                      className="w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
                      placeholder="https://..."
                    />
                  </div>
                </div>

                {/* XML URL */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Arquivo XML URL</label>
                  <div className="relative">
                    <FileCode className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="url"
                      value={formData.arquivo_xml_url}
                      onChange={(e) => handleInputChange('arquivo_xml_url', e.target.value)}
                      className="w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
                      placeholder="https://... (URL do arquivo XML)"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Seção 5: Notificações */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-6 py-4 border-b bg-gradient-to-r from-gray-50 to-white">
                <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                  <div className="p-1.5 bg-gradient-to-r from-rose-500 to-pink-500 rounded-lg">
                    <Bell className="w-4 h-4 text-white" />
                  </div>
                  Controle de Notificações
                </h2>
              </div>
              <div className="p-6 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-700">Notificado Previsão</span>
                    <Switch
                      checked={formData.notificado_previsao}
                      onChange={() => handleInputChange('notificado_previsao', !formData.notificado_previsao)}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-700">Notificado Atraso</span>
                    <Switch
                      checked={formData.notificado_atraso}
                      onChange={() => handleInputChange('notificado_atraso', !formData.notificado_atraso)}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-700">Notificado Sem Recebimento</span>
                    <Switch
                      checked={formData.notificado_sem_recebimento}
                      onChange={() => handleInputChange('notificado_sem_recebimento', !formData.notificado_sem_recebimento)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Data Última Notificação</label>
                    <div className="relative">
                      <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="datetime-local"
                        value={formData.data_ultima_notificacao}
                        onChange={(e) => handleInputChange('data_ultima_notificacao', e.target.value)}
                        className="w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Último Alerta Atraso</label>
                    <div className="relative">
                      <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="datetime-local"
                        value={formData.ultimo_alerta_atraso}
                        onChange={(e) => handleInputChange('ultimo_alerta_atraso', e.target.value)}
                        className="w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Seção 6: Observações */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-6 py-4 border-b bg-gradient-to-r from-gray-50 to-white">
                <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                  <div className="p-1.5 bg-gradient-to-r from-gray-500 to-gray-600 rounded-lg">
                    <FileText className="w-4 h-4 text-white" />
                  </div>
                  Observações
                </h2>
              </div>
              <div className="p-6">
                <textarea
                  rows={4}
                  value={formData.observacoes}
                  onChange={(e) => handleInputChange('observacoes', e.target.value)}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition resize-none"
                  placeholder="Informações adicionais sobre esta conciliação..."
                />
              </div>
            </div>

            {/* Footer com botões */}
            <div className="flex justify-end gap-3">
              <Link to="/conciliacao" className="px-6 py-2.5 border border-gray-200 text-gray-700 rounded-xl hover:bg-white transition font-medium">
                Cancelar
              </Link>
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl hover:from-sky-600 hover:to-indigo-600 disabled:opacity-50 flex items-center gap-2 transition shadow-md font-medium"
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
