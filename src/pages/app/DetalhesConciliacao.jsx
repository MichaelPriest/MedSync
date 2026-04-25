import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import * as XLSX from 'xlsx'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { 
  FileText, Building2, CreditCard, Calendar, 
  DollarSign, RefreshCw, AlertCircle, Edit,
  Paperclip, Eye, Trash2, Plus, ChevronDown, 
  ChevronRight, ChevronLeft, Image, File, FileCode, Receipt,
  Download, Clock, Hash, MapPin, Phone, Mail,
  User, Package, TrendingUp, TrendingDown,
  CheckCircle, XCircle, BarChart3, ExternalLink,
  Copy, Check, Info, Wallet, PieChart, Activity,
  Upload, Send, FileUp, Scale, FileSpreadsheet, FileJson, FilePdf
} from 'lucide-react'

// =============================================
// COMPONENTE: StatusBadge
// =============================================
const StatusBadge = ({ status, valorPago, valorInformado, statusRecurso }) => {
  let finalStatus = status
  let displayStatus = status
  
  if (statusRecurso === 'indeferido') {
    finalStatus = 'com_glosa'
    displayStatus = 'Com Glosa'
  }
  else if (valorPago && valorPago > 0) {
    if (valorPago >= (valorInformado || 0)) {
      finalStatus = 'conciliada'
      displayStatus = 'Conciliada'
    } else if (valorPago > 0 && valorPago < (valorInformado || 0)) {
      finalStatus = 'parcial'
      displayStatus = 'Parcial'
    }
  }
  else if (statusRecurso === 'deferido') {
    finalStatus = 'conciliada'
    displayStatus = 'Conciliada'
  }
  else if (statusRecurso === 'parcialmente_deferido') {
    finalStatus = 'parcial'
    displayStatus = 'Parcial'
  }
  else if (status === 'com_glosa') {
    finalStatus = 'com_glosa'
    displayStatus = 'Com Glosa'
  }
  
  const styles = {
    conciliada: 'bg-green-100 text-green-700',
    pendente: 'bg-yellow-100 text-yellow-700',
    processada: 'bg-blue-100 text-blue-700',
    cancelada: 'bg-gray-100 text-gray-700',
    enviado: 'bg-green-100 text-green-700',
    processando: 'bg-yellow-100 text-yellow-700',
    erro: 'bg-red-100 text-red-700',
    com_glosa: 'bg-red-100 text-red-700',
    em_recurso: 'bg-blue-100 text-blue-700',
    deferido: 'bg-green-100 text-green-700',
    parcialmente_deferido: 'bg-yellow-100 text-yellow-700',
    indeferido: 'bg-red-100 text-red-700',
    parcial: 'bg-orange-100 text-orange-700'
  }
  
  const labels = {
    conciliada: 'Conciliada', 
    pendente: 'Pendente', 
    processada: 'Processada', 
    cancelada: 'Cancelada',
    enviado: 'Enviado', 
    processando: 'Processando', 
    erro: 'Erro',
    com_glosa: 'Com Glosa',
    em_recurso: 'Em Recurso',
    deferido: 'Deferido',
    parcialmente_deferido: 'Parcialmente Deferido',
    indeferido: 'Indeferido',
    parcial: 'Parcial'
  }
  
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${styles[finalStatus] || 'bg-gray-100'}`}>
      {labels[displayStatus] || displayStatus}
    </span>
  )
}

// =============================================
// COMPONENTE: InfoCard
// =============================================
const InfoCard = ({ title, value, icon: Icon, color, subtitle }) => {
  const colors = {
    blue: {
      light: 'bg-blue-50 border-blue-200 text-blue-700',
      dark: 'dark:bg-blue-900/20 dark:border-blue-800 dark:text-blue-400'
    },
    green: {
      light: 'bg-green-50 border-green-200 text-green-700',
      dark: 'dark:bg-green-900/20 dark:border-green-800 dark:text-green-400'
    },
    red: {
      light: 'bg-red-50 border-red-200 text-red-700',
      dark: 'dark:bg-red-900/20 dark:border-red-800 dark:text-red-400'
    },
    yellow: {
      light: 'bg-yellow-50 border-yellow-200 text-yellow-700',
      dark: 'dark:bg-yellow-900/20 dark:border-yellow-800 dark:text-yellow-400'
    },
    purple: {
      light: 'bg-purple-50 border-purple-200 text-purple-700',
      dark: 'dark:bg-purple-900/20 dark:border-purple-800 dark:text-purple-400'
    },
    orange: {
      light: 'bg-orange-50 border-orange-200 text-orange-700',
      dark: 'dark:bg-orange-900/20 dark:border-orange-800 dark:text-orange-400'
    }
  }
  
  return (
    <div className={`${colors[color].light} ${colors[color].dark} border rounded-lg p-3 transition-colors`}>
      <div className="flex items-center gap-2 mb-1">
        <Icon className={`w-4 h-4 ${color === 'blue' ? 'text-blue-600 dark:text-blue-400' : 
          color === 'green' ? 'text-green-600 dark:text-green-400' :
          color === 'red' ? 'text-red-600 dark:text-red-400' :
          color === 'yellow' ? 'text-yellow-600 dark:text-yellow-400' :
          color === 'purple' ? 'text-purple-600 dark:text-purple-400' :
          'text-orange-600 dark:text-orange-400'}`} />
        <span className="text-xs font-medium text-gray-600 dark:text-gray-400">{title}</span>
      </div>
      <p className="text-lg font-bold text-gray-900 dark:text-white">{value}</p>
      {subtitle && <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">{subtitle}</p>}
    </div>
  )
}

// =============================================
// COMPONENTE: StatusBadge (com suporte a modo escuro)
// =============================================
const StatusBadge = ({ status, valorPago, valorInformado, statusRecurso }) => {
  let finalStatus = status
  let displayStatus = status
  
  if (statusRecurso === 'indeferido') {
    finalStatus = 'com_glosa'
    displayStatus = 'Com Glosa'
  }
  else if (valorPago && valorPago > 0) {
    if (valorPago >= (valorInformado || 0)) {
      finalStatus = 'conciliada'
      displayStatus = 'Conciliada'
    } else if (valorPago > 0 && valorPago < (valorInformado || 0)) {
      finalStatus = 'parcial'
      displayStatus = 'Parcial'
    }
  }
  else if (statusRecurso === 'deferido') {
    finalStatus = 'conciliada'
    displayStatus = 'Conciliada'
  }
  else if (statusRecurso === 'parcialmente_deferido') {
    finalStatus = 'parcial'
    displayStatus = 'Parcial'
  }
  else if (status === 'com_glosa') {
    finalStatus = 'com_glosa'
    displayStatus = 'Com Glosa'
  }
  
  const styles = {
    conciliada: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 dark:border-green-800',
    pendente: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400 dark:border-yellow-800',
    processada: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800',
    cancelada: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700',
    enviado: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 dark:border-green-800',
    processando: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400 dark:border-yellow-800',
    erro: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800',
    com_glosa: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800',
    em_recurso: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800',
    deferido: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 dark:border-green-800',
    parcialmente_deferido: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400 dark:border-yellow-800',
    indeferido: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800',
    parcial: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-800'
  }
  
  const labels = {
    conciliada: 'Conciliada', 
    pendente: 'Pendente', 
    processada: 'Processada', 
    cancelada: 'Cancelada',
    enviado: 'Enviado', 
    processando: 'Processando', 
    erro: 'Erro',
    com_glosa: 'Com Glosa',
    em_recurso: 'Em Recurso',
    deferido: 'Deferido',
    parcialmente_deferido: 'Parcialmente Deferido',
    indeferido: 'Indeferido',
    parcial: 'Parcial'
  }
  
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${styles[finalStatus] || 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400'}`}>
      {labels[displayStatus] || displayStatus}
    </span>
  )
}

// =============================================
// COMPONENTE: ProgressBar (com suporte a modo escuro)
// =============================================
const ProgressBar = ({ value, max, color, label }) => {
  const percent = max > 0 ? (value / max) * 100 : 0
  
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-gray-600 dark:text-gray-400">{label}</span>
        <span className="font-medium text-gray-700 dark:text-gray-300">{percent.toFixed(1)}%</span>
      </div>
      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
        <div 
          className={`h-2 rounded-full ${color}`}
          style={{ width: `${Math.min(percent, 100)}%` }}
        />
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: SecaoAnexos (com suporte a modo escuro)
// =============================================
const SecaoAnexos = ({ titulo, categoria, anexos, conciliacaoId, tenantId, onRefresh }) => {
  const [expanded, setExpanded] = useState(true)
  const anexosFiltrados = anexos.filter(a => a.categoria === categoria)

  return (
    <div className="border rounded-lg overflow-hidden bg-white dark:bg-gray-800 shadow-sm transition-colors">
      <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center justify-between px-3 lg:px-4 py-2.5 bg-gray-50 dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 transition">
        <div className="flex items-center gap-2">
          <Paperclip className="w-4 h-4 text-gray-500 dark:text-gray-400" />
          <span className="font-medium text-sm text-gray-700 dark:text-gray-300">{titulo}</span>
          {anexosFiltrados.length > 0 && <span className="px-1.5 py-0.5 bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 text-xs rounded-full">{anexosFiltrados.length}</span>}
        </div>
        {expanded ? <ChevronDown className="w-4 h-4 text-gray-500 dark:text-gray-400" /> : <ChevronRight className="w-4 h-4 text-gray-500 dark:text-gray-400" />}
      </button>
      {expanded && (
        <div className="p-3">
          {anexosFiltrados.length === 0 ? (
            <div className="text-center py-4">
              <Paperclip className="w-6 h-6 text-gray-300 dark:text-gray-600 mx-auto mb-1" />
              <p className="text-xs text-gray-500 dark:text-gray-400">Nenhum anexo</p>
            </div>
          ) : (
            <div className="space-y-2 mb-3 max-h-64 overflow-y-auto">
              {anexosFiltrados.map((anexo) => (
                <div key={anexo.id} className="flex items-center justify-between p-2 border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 dark:border-gray-700 transition-colors">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <div className="p-1.5 bg-gray-100 dark:bg-gray-700 rounded flex-shrink-0">
                      {anexo.tipo?.includes('image') ? <Image className="w-3.5 h-3.5 text-gray-500 dark:text-gray-400" /> : 
                       anexo.tipo?.includes('pdf') ? <File className="w-3.5 h-3.5 text-gray-500 dark:text-gray-400" /> : 
                       anexo.tipo?.includes('xml') ? <FileCode className="w-3.5 h-3.5 text-gray-500 dark:text-gray-400" /> : 
                       <Paperclip className="w-3.5 h-3.5 text-gray-500 dark:text-gray-400" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-xs text-gray-700 dark:text-gray-300 truncate">{anexo.nome}</p>
                      <p className="text-xs text-gray-400 dark:text-gray-500">{new Date(anexo.created_at).toLocaleDateString('pt-BR')}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button onClick={() => window.open(anexo.url, '_blank')} className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded transition" title="Visualizar">
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={async () => { if (confirm('Excluir este anexo?')) { await supabase.from('anexos').delete().eq('id', anexo.id); onRefresh() } }} className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded transition" title="Excluir">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <UploadAnexo conciliacaoId={conciliacaoId} categoria={categoria} tenantId={tenantId} onUploaded={onRefresh} />
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: UploadAnexo (com suporte a modo escuro)
// =============================================
const UploadAnexo = ({ conciliacaoId, categoria, onUploaded, tenantId }) => {
  const [uploading, setUploading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [descricao, setDescricao] = useState('')

  const handleFileSelect = async (e) => {
    const file = e.target.files[0]
    if (!file) return

    setUploading(true)
    try {
      const fileName = `${tenantId}/${categoria}/${Date.now()}_${file.name}`
      
      const { error } = await supabase.storage
        .from('anexos')
        .upload(fileName, file)
      
      if (error) throw error

      const { data: { publicUrl } } = supabase.storage
        .from('anexos')
        .getPublicUrl(fileName)

      await supabase.from('anexos').insert({
        tenant_id: tenantId,
        conciliacao_id: conciliacaoId,
        categoria: categoria,
        nome: file.name,
        descricao: descricao,
        url: publicUrl,
        tipo: file.type,
        tamanho: file.size
      })

      setDescricao('')
      setShowForm(false)
      onUploaded()
    } catch (error) {
      console.error('Erro ao enviar:', error)
      alert('Erro ao enviar arquivo')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div>
      {!showForm ? (
        <button onClick={() => setShowForm(true)} className="flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300">
          <Plus className="w-3.5 h-3.5" /> Adicionar anexo
        </button>
      ) : (
        <div className="border rounded-lg p-3 bg-gray-50 dark:bg-gray-700 dark:border-gray-600">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-gray-700 dark:text-gray-300">Novo Anexo</span>
            <button onClick={() => setShowForm(false)}><XCircle className="w-3.5 h-3.5 text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300" /></button>
          </div>
          <input type="text" placeholder="Descrição (opcional)" value={descricao} onChange={(e) => setDescricao(e.target.value)} className="w-full px-2.5 py-1.5 border rounded-lg mb-2 text-xs bg-white dark:bg-gray-800 dark:border-gray-600 dark:text-white" />
          <div className="flex items-center gap-2">
            <input type="file" onChange={handleFileSelect} className="hidden" id={`upload-${categoria}-${Date.now()}`} />
            <label htmlFor={`upload-${categoria}-${Date.now()}`} className="flex-1 px-3 py-1.5 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg text-center cursor-pointer hover:border-blue-400 dark:hover:border-blue-500 text-xs text-gray-600 dark:text-gray-400">
              <Upload className="w-3.5 h-3.5 inline mr-1" />
              {uploading ? 'Enviando...' : 'Selecionar arquivo'}
            </label>
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: SecaoAnexos
// =============================================
const SecaoAnexos = ({ titulo, categoria, anexos, conciliacaoId, tenantId, onRefresh }) => {
  const [expanded, setExpanded] = useState(true)
  const anexosFiltrados = anexos.filter(a => a.categoria === categoria)

  return (
    <div className="border rounded-lg overflow-hidden bg-white shadow-sm">
      <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center justify-between px-3 lg:px-4 py-2.5 bg-gray-50 hover:bg-gray-100 transition">
        <div className="flex items-center gap-2">
          <Paperclip className="w-4 h-4 text-gray-500" />
          <span className="font-medium text-sm">{titulo}</span>
          {anexosFiltrados.length > 0 && <span className="px-1.5 py-0.5 bg-blue-100 text-blue-700 text-xs rounded-full">{anexosFiltrados.length}</span>}
        </div>
        {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
      </button>
      {expanded && (
        <div className="p-3">
          {anexosFiltrados.length === 0 ? (
            <div className="text-center py-4">
              <Paperclip className="w-6 h-6 text-gray-300 mx-auto mb-1" />
              <p className="text-xs text-gray-500">Nenhum anexo</p>
            </div>
          ) : (
            <div className="space-y-2 mb-3 max-h-64 overflow-y-auto">
              {anexosFiltrados.map((anexo) => (
                <div key={anexo.id} className="flex items-center justify-between p-2 border rounded-lg hover:bg-gray-50">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <div className="p-1.5 bg-gray-100 rounded flex-shrink-0">
                      {anexo.tipo?.includes('image') ? <Image className="w-3.5 h-3.5" /> : 
                       anexo.tipo?.includes('pdf') ? <File className="w-3.5 h-3.5" /> : 
                       anexo.tipo?.includes('xml') ? <FileCode className="w-3.5 h-3.5" /> : 
                       <Paperclip className="w-3.5 h-3.5" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-xs truncate">{anexo.nome}</p>
                      <p className="text-xs text-gray-400">{new Date(anexo.created_at).toLocaleDateString('pt-BR')}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button onClick={() => window.open(anexo.url, '_blank')} className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded" title="Visualizar">
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={async () => { if (confirm('Excluir este anexo?')) { await supabase.from('anexos').delete().eq('id', anexo.id); onRefresh() } }} className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded" title="Excluir">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <UploadAnexo conciliacaoId={conciliacaoId} categoria={categoria} tenantId={tenantId} onUploaded={onRefresh} />
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function DetalhesConciliacao() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [conciliacao, setConciliacao] = useState(null)
  const [glosas, setGlosas] = useState([])
  const [recursos, setRecursos] = useState([])
  const [anexos, setAnexos] = useState([])
  const [guias, setGuias] = useState([])
  const [activeTab, setActiveTab] = useState('geral')
  const [copied, setCopied] = useState(false)
  const [showExportMenu, setShowExportMenu] = useState(false)

  useEffect(() => {
    carregarDados()
  }, [id])

  const carregarDados = async () => {
    setLoading(true)
    try {
      const { data: conc } = await supabase
        .from('conciliacoes')
        .select(`*, unidades (id, nome, cidade, uf, cnpj, telefone, email), convenios (id, nome, codigo_ans, cnpj)`)
        .eq('id', id)
        .single()
      setConciliacao(conc)
      
      const { data: glos } = await supabase.from('glosas').select('*').eq('conciliacao_id', id).order('created_at', { ascending: false })
      setGlosas(glos || [])
      
      const { data: rec } = await supabase.from('recursos').select('*, glosas(descricao, valor)').eq('conciliacao_id', id).order('created_at', { ascending: false })
      setRecursos(rec || [])
      
      const { data: anex } = await supabase.from('anexos').select('*').eq('conciliacao_id', id).order('created_at', { ascending: false })
      setAnexos(anex || [])
      
      const { data: guiasData } = await supabase.from('guias_tiss').select('*').eq('conciliacao_id', id).order('created_at', { ascending: false })
      setGuias(guiasData || [])
    } catch (error) { 
      console.error('Erro ao carregar:', error) 
      notify.error('Erro ao carregar dados')
    } finally { 
      setLoading(false) 
    }
  }

  const handleCopyId = () => {
    navigator.clipboard?.writeText(id)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  // =============================================
  // FUNÇÕES DE EXPORTAÇÃO
  // =============================================

  // Exportar para CSV
  const exportToCSV = () => {
    try {
      const dadosConciliacao = [{
        'ID': conciliacao.id,
        'Número Lote': conciliacao.numero_lote,
        'Unidade': conciliacao.unidades?.nome,
        'Convênio': conciliacao.convenios?.nome,
        'Valor Cobrado': conciliacao.valor_cobrado || 0,
        'Valor Pago': conciliacao.valor_pago || 0,
        'Valor Glosa': totalGlosas,
        'Valor Recurso Solicitado': totalRecursos,
        'Valor Recurso Deferido': totalRecursosDeferidos,
        'Valor Recurso Indeferido': totalRecursosIndeferidos,
        'Status': conciliacao.status,
        'Data Competência': conciliacao.data_competencia,
        'Data Pagamento': conciliacao.data_pagamento,
        'Data Criação': conciliacao.created_at
      }]
      
      const wsConciliacao = XLSX.utils.json_to_sheet(dadosConciliacao)
      const csvContent = XLSX.utils.sheet_to_csv(wsConciliacao)
      
      const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `conciliacao_${conciliacao.numero_lote}_${new Date().toISOString().split('T')[0]}.csv`
      a.click()
      URL.revokeObjectURL(url)
      notify.success('CSV exportado com sucesso!')
    } catch (error) {
      console.error('Erro ao exportar CSV:', error)
      notify.error('Erro ao exportar CSV')
    }
  }

  // Exportar para Excel
  const exportToExcel = () => {
    try {
      const dadosConciliacao = [{
        'ID': conciliacao.id,
        'Número Lote': conciliacao.numero_lote,
        'Unidade': conciliacao.unidades?.nome,
        'Convênio': conciliacao.convenios?.nome,
        'Valor Cobrado': conciliacao.valor_cobrado || 0,
        'Valor Pago': conciliacao.valor_pago || 0,
        'Valor Glosa': totalGlosas,
        'Valor Recurso Solicitado': totalRecursos,
        'Valor Recurso Deferido': totalRecursosDeferidos,
        'Valor Recurso Indeferido': totalRecursosIndeferidos,
        'Status': conciliacao.status,
        'Data Competência': conciliacao.data_competencia,
        'Data Pagamento': conciliacao.data_pagamento,
        'Data Criação': conciliacao.created_at
      }]
      
      const dadosGlosas = glosas.map(g => ({
        'ID': g.id,
        'Código Glosa': g.codigo_glosa,
        'Descrição': g.descricao,
        'Motivo': g.motivo,
        'Valor': g.valor,
        'Status': g.status,
        'Possui Recurso': g.possui_recurso ? 'Sim' : 'Não',
        'Data Identificação': g.data_identificacao
      }))
      
      const dadosRecursos = recursos.map(r => ({
        'ID': r.id,
        'Glosa': r.glosas?.descricao,
        'Protocolo': r.numero_protocolo,
        'Valor Solicitado': r.valor_solicitado,
        'Valor Deferido': r.valor_deferido,
        'Status': r.status,
        'Data Abertura': r.data_abertura,
        'Data Resposta': r.data_resposta,
        'Justificativa': r.justificativa
      }))
      
      const dadosGuias = guias.map(g => ({
        'ID': g.id,
        'Guia Prestador': g.numero_guia_prestador,
        'Guia Operadora': g.numero_guia_operadora,
        'Senha': g.senha,
        'Carteira': g.numero_carteira,
        'Valor Informado': g.valor_informado_guia,
        'Valor Pago': g.valor_pago_guia,
        'Valor Glosa': g.valor_glosa_guia,
        'Valor Glosa Original': g.valor_glosa_original,
        'Valor Recurso Deferido': g.valor_recurso_deferido,
        'Status Guia': g.status_conciliacao,
        'Status Recurso': g.status_recurso,
        'Data Decisão': g.data_decisao_recurso
      }))
      
      const workbook = XLSX.utils.book_new()
      const wsConciliacao = XLSX.utils.json_to_sheet(dadosConciliacao)
      const wsGlosas = XLSX.utils.json_to_sheet(dadosGlosas)
      const wsRecursos = XLSX.utils.json_to_sheet(dadosRecursos)
      const wsGuias = XLSX.utils.json_to_sheet(dadosGuias)
      
      XLSX.utils.book_append_sheet(workbook, wsConciliacao, 'Conciliação')
      XLSX.utils.book_append_sheet(workbook, wsGlosas, 'Glosas')
      XLSX.utils.book_append_sheet(workbook, wsRecursos, 'Recursos')
      XLSX.utils.book_append_sheet(workbook, wsGuias, 'Guias')
      
      XLSX.writeFile(workbook, `conciliacao_${conciliacao.numero_lote}_${new Date().toISOString().split('T')[0]}.xlsx`)
      notify.success('Excel exportado com sucesso!')
    } catch (error) {
      console.error('Erro ao exportar Excel:', error)
      notify.error('Erro ao exportar Excel')
    }
  }

  // Exportar para PDF (versão corrigida SEM "as any")
  const exportToPDF = () => {
    try {
      const doc = new jsPDF()
      const dataAtual = new Date().toLocaleDateString('pt-BR')
      
      doc.setFontSize(16)
      doc.text(`Conciliação - ${conciliacao.numero_lote}`, 14, 20)
      doc.setFontSize(10)
      doc.text(`Gerado em: ${dataAtual}`, 14, 30)
      doc.text(`Unidade: ${conciliacao.unidades?.nome || 'N/A'}`, 14, 38)
      doc.text(`Convênio: ${conciliacao.convenios?.nome || 'N/A'}`, 14, 46)
      
      doc.setFontSize(12)
      doc.text('Resumo Financeiro', 14, 58)
      autoTable(doc, {
        startY: 62,
        head: [['Descrição', 'Valor']],
        body: [
          ['Valor Cobrado', `R$ ${(conciliacao.valor_cobrado || 0).toLocaleString('pt-BR')}`],
          ['Valor Pago', `R$ ${(conciliacao.valor_pago || 0).toLocaleString('pt-BR')}`],
          ['Valor Glosa', `R$ ${totalGlosas.toLocaleString('pt-BR')}`],
          ['Recurso Solicitado', `R$ ${totalRecursos.toLocaleString('pt-BR')}`],
          ['Recurso Deferido', `R$ ${totalRecursosDeferidos.toLocaleString('pt-BR')}`],
          ['Recurso Indeferido', `R$ ${totalRecursosIndeferidos.toLocaleString('pt-BR')}`],
          ['Saldo a Receber', `R$ ${saldoReceber.toLocaleString('pt-BR')}`]
        ],
        theme: 'striped',
        headStyles: { fillColor: [41, 128, 185], textColor: 255 },
        styles: { fontSize: 9 }
      })
      
      // Calcular Y final sem usar "as any"
      let yFinal = 100 // valor default
      
      // Glosas
      if (glosas.length > 0) {
        doc.text('Glosas', 14, 100)
        autoTable(doc, {
          startY: 104,
          head: [['Código', 'Descrição', 'Valor', 'Status']],
          body: glosas.map(g => [
            g.codigo_glosa || '-',
            g.descricao?.substring(0, 40) || '-',
            `R$ ${(g.valor || 0).toLocaleString('pt-BR')}`,
            g.status || 'pendente'
          ]),
          theme: 'striped',
          headStyles: { fillColor: [41, 128, 185], textColor: 255 },
          styles: { fontSize: 8 }
        })
        yFinal = 100 + (glosas.length * 15) + 20
      }
      
      // Recursos
      if (recursos.length > 0) {
        doc.addPage()
        doc.text('Recursos', 14, 20)
        autoTable(doc, {
          startY: 24,
          head: [['Protocolo', 'Valor Solicitado', 'Valor Deferido', 'Status', 'Data']],
          body: recursos.map(r => [
            r.numero_protocolo || '-',
            `R$ ${(r.valor_solicitado || 0).toLocaleString('pt-BR')}`,
            `R$ ${(r.valor_deferido || 0).toLocaleString('pt-BR')}`,
            r.status || 'aberto',
            new Date(r.data_abertura).toLocaleDateString('pt-BR')
          ]),
          theme: 'striped',
          headStyles: { fillColor: [41, 128, 185], textColor: 255 },
          styles: { fontSize: 8 }
        })
      }
      
      // Guias
      if (guias.length > 0) {
        doc.addPage()
        doc.text('Guias TISS', 14, 20)
        autoTable(doc, {
          startY: 24,
          head: [['Guia', 'Senha', 'Valor Info.', 'Valor Pago', 'Valor Glosa', 'Status']],
          body: guias.slice(0, 20).map(g => [
            g.numero_guia_prestador || g.numero_guia_operadora || '-',
            g.senha || '-',
            `R$ ${(g.valor_informado_guia || 0).toLocaleString('pt-BR')}`,
            `R$ ${(g.valor_pago_guia || 0).toLocaleString('pt-BR')}`,
            `R$ ${(g.valor_glosa_guia || 0).toLocaleString('pt-BR')}`,
            g.status_conciliacao || (g.valor_glosa_guia > 0 ? 'Com Glosa' : 'Pendente')
          ]),
          theme: 'striped',
          headStyles: { fillColor: [41, 128, 185], textColor: 255 },
          styles: { fontSize: 7 }
        })
      }
      
      doc.save(`conciliacao_${conciliacao.numero_lote}_${new Date().toISOString().split('T')[0]}.pdf`)
      notify.success('PDF exportado com sucesso!')
    } catch (error) {
      console.error('Erro ao exportar PDF:', error)
      notify.error('Erro ao exportar PDF')
    }
  }

  const totalGlosas = glosas.reduce((sum, g) => sum + (g.valor || 0), 0)
  const totalRecursos = recursos.reduce((sum, r) => sum + (r.valor_solicitado || 0), 0)
  const totalRecursosDeferidos = recursos.reduce((sum, r) => sum + (r.valor_deferido || 0), 0)
  const totalRecursosIndeferidos = recursos
    .filter(r => r.status === 'indeferido')
    .reduce((sum, r) => sum + (r.valor_solicitado || 0), 0)
  
  const guiasComGlosa = guias.filter(g => g.valor_glosa_guia > 0 && g.status_recurso !== 'deferido' && g.status_recurso !== 'parcialmente_deferido').length
  const guiasComRecursoDeferido = guias.filter(g => g.status_recurso === 'deferido').length
  const guiasPagas = guias.filter(g => (g.valor_pago_guia || 0) > 0).length
  const saldoReceber = (conciliacao.valor_cobrado || 0) - (conciliacao.valor_pago || 0)
  const taxaGlosa = conciliacao.valor_cobrado > 0 ? (totalGlosas / conciliacao.valor_cobrado) * 100 : 0

  if (loading) return (
    <div className="flex items-center justify-center h-screen bg-gray-50">
      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
    </div>
  )
  
  if (!conciliacao) return (
    <div className="p-8 text-center">
      <p className="text-gray-500">Conciliação não encontrada</p>
      <Link to="/conciliacao" className="text-blue-600 hover:underline mt-4 block">Voltar</Link>
    </div>
  )

  const tabs = [
    { id: 'geral', label: 'Geral', icon: FileText },
    { id: 'valores', label: 'Valores', icon: DollarSign },
    { id: 'glosas', label: `Glosas (${glosas.length})`, icon: AlertCircle },
    { id: 'recursos', label: `Recursos (${recursos.length})`, icon: Scale },
    { id: 'guias', label: `Guias (${guias.length})`, icon: FileCode },
    { id: 'anexos', label: `Anexos (${anexos.length})`, icon: Paperclip }
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header com gradiente */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-700 text-white px-4 py-4">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <Link to="/conciliacao" className="p-1.5 hover:bg-white/20 rounded-lg transition">
                <ChevronLeft className="w-5 h-5" />
              </Link>
              <h1 className="text-xl font-bold">{conciliacao.numero_lote || 'N/A'}</h1>
              <StatusBadge 
                status={conciliacao.status} 
                valorPago={conciliacao.valor_pago}
                valorInformado={conciliacao.valor_cobrado}
              />
            </div>
            <div className="flex items-center gap-4 text-sm text-blue-100">
              <span className="flex items-center gap-1">
                <Building2 className="w-4 h-4" />
                {conciliacao.unidades?.nome}
              </span>
              <span className="flex items-center gap-1">
                <CreditCard className="w-4 h-4" />
                {conciliacao.convenios?.nome}
              </span>
            </div>
          </div>
          <div className="flex gap-2">
            <div className="relative">
              <button
                onClick={() => setShowExportMenu(!showExportMenu)}
                className="px-3 py-1.5 bg-white/20 rounded-lg hover:bg-white/30 text-sm flex items-center gap-1.5 transition"
              >
                <Download className="w-4 h-4" /> Exportar
              </button>
              {showExportMenu && (
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border z-10">
                  <button
                    onClick={() => { exportToCSV(); setShowExportMenu(false) }}
                    className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-2"
                  >
                    <FileJson className="w-4 h-4 text-green-600" />
                    Exportar CSV
                  </button>
                  <button
                    onClick={() => { exportToExcel(); setShowExportMenu(false) }}
                    className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-2"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-green-700" />
                    Exportar Excel
                  </button>
                  <button
                    onClick={() => { exportToPDF(); setShowExportMenu(false) }}
                    className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-2"
                  >
                    <FilePdf className="w-4 h-4 text-red-600" />
                    Exportar PDF
                  </button>
                </div>
              )}
            </div>
            <button
              onClick={handleCopyId}
              className="px-3 py-1.5 bg-white/20 rounded-lg hover:bg-white/30 text-sm flex items-center gap-1.5 transition"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copiado!' : 'Copiar ID'}
            </button>
            <Link to={`/conciliacao/editar/${id}`} className="px-3 py-1.5 bg-white text-blue-700 rounded-lg hover:bg-blue-50 flex items-center gap-1.5 text-sm transition">
              <Edit className="w-4 h-4" /> Editar
            </Link>
          </div>
        </div>
      </div>

      {/* Cards de Resumo Rápido */}
      <div className="px-4 py-3 bg-white border-b">
        <div className="grid grid-cols-2 lg:grid-cols-9 gap-3">
          <InfoCard title="Cobrado" value={`R$ ${(conciliacao.valor_cobrado || 0).toLocaleString('pt-BR')}`} icon={DollarSign} color="blue" />
          <InfoCard title="Pago" value={`R$ ${(conciliacao.valor_pago || 0).toLocaleString('pt-BR')}`} icon={CheckCircle} color="green" />
          <InfoCard title="Glosa" value={`R$ ${totalGlosas.toLocaleString('pt-BR')}`} icon={AlertCircle} color="red" subtitle={`${taxaGlosa.toFixed(1)}%`} />
          <InfoCard title="Recurso Solic." value={`R$ ${totalRecursos.toLocaleString('pt-BR')}`} icon={Scale} color="purple" />
          <InfoCard title="Recurso Defer." value={`R$ ${totalRecursosDeferidos.toLocaleString('pt-BR')}`} icon={CheckCircle} color="green" />
          <InfoCard title="Recurso Indefer." value={`R$ ${totalRecursosIndeferidos.toLocaleString('pt-BR')}`} icon={XCircle} color="red" />
          <InfoCard title="Saldo" value={`R$ ${saldoReceber.toLocaleString('pt-BR')}`} icon={Wallet} color="orange" />
          <InfoCard title="Guias" value={guias.length.toString()} icon={FileCode} color="blue" subtitle={`${guiasComGlosa} glosa`} />
          <InfoCard title="Pagas" value={guiasPagas.toString()} icon={CheckCircle} color="green" subtitle={`${guiasComRecursoDeferido} deferido`} />
        </div>
      </div>

      {/* Tabs */}
      <div className="px-4 pt-3 border-b bg-white">
        <nav className="flex overflow-x-auto gap-1">
          {tabs.map((tab) => { 
            const Icon = tab.icon
            return (
              <button 
                key={tab.id} 
                onClick={() => setActiveTab(tab.id)} 
                className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                  activeTab === tab.id 
                    ? 'border-blue-600 text-blue-600' 
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                <Icon className="w-4 h-4" /> {tab.label}
              </button>
            )
          })}
        </nav>
      </div>

      {/* Conteúdo das Tabs (mesmo código anterior das tabs) */}
      <div className="p-4">
        <div className="space-y-4">
          {/* Tab Geral */}
          {activeTab === 'geral' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 space-y-4">
                <div className="bg-white rounded-lg shadow-sm border">
                  <div className="px-4 py-3 border-b bg-gray-50">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                      <Info className="w-4 h-4 text-blue-600" />
                      Informações da Conciliação
                    </h2>
                  </div>
                  <div className="p-4">
                    <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                      <div><p className="text-xs text-gray-500">Protocolo</p><p className="font-medium">{conciliacao.protocolo || 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500">Competência</p><p className="font-medium">{conciliacao.data_competencia ? new Date(conciliacao.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500">Apresentação</p><p className="font-medium">{conciliacao.data_processamento ? new Date(conciliacao.data_processamento).toLocaleDateString('pt-BR') : 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500">Pagamento</p><p className="font-medium">{conciliacao.data_pagamento ? new Date(conciliacao.data_pagamento).toLocaleDateString('pt-BR') : 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500">Criado em</p><p className="font-medium">{conciliacao.created_at ? new Date(conciliacao.created_at).toLocaleDateString('pt-BR') : 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500">Atualizado</p><p className="font-medium">{conciliacao.updated_at ? new Date(conciliacao.updated_at).toLocaleDateString('pt-BR') : 'N/A'}</p></div>
                    </div>
                    {conciliacao.observacoes && (
                      <div className="mt-4 pt-4 border-t">
                        <p className="text-xs text-gray-500 mb-1">Observações</p>
                        <p className="text-sm text-gray-700 bg-gray-50 p-3 rounded-lg">{conciliacao.observacoes}</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="bg-white rounded-lg shadow-sm border">
                  <div className="px-4 py-3 border-b bg-gray-50">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-green-600" />
                      Unidade
                    </h2>
                  </div>
                  <div className="p-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div><p className="text-xs text-gray-500">Nome</p><p className="font-medium">{conciliacao.unidades?.nome || 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500">CNPJ</p><p className="font-medium">{conciliacao.unidades?.cnpj || 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500">Cidade/UF</p><p className="font-medium">{conciliacao.unidades?.cidade}/{conciliacao.unidades?.uf}</p></div>
                      <div><p className="text-xs text-gray-500">Telefone</p><p className="font-medium">{conciliacao.unidades?.telefone || 'N/A'}</p></div>
                      <div className="col-span-2"><p className="text-xs text-gray-500">Email</p><p className="font-medium">{conciliacao.unidades?.email || 'N/A'}</p></div>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-lg shadow-sm border">
                  <div className="px-4 py-3 border-b bg-gray-50">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-purple-600" />
                      Convênio
                    </h2>
                  </div>
                  <div className="p-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div><p className="text-xs text-gray-500">Nome</p><p className="font-medium">{conciliacao.convenios?.nome || 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500">CNPJ</p><p className="font-medium">{conciliacao.convenios?.cnpj || 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500">Código ANS</p><p className="font-medium">{conciliacao.convenios?.codigo_ans || 'N/A'}</p></div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="bg-white rounded-lg shadow-sm border">
                  <div className="px-4 py-3 border-b bg-gray-50">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                      <Receipt className="w-4 h-4 text-orange-600" />
                      Nota Fiscal
                    </h2>
                  </div>
                  <div className="p-4">
                    {conciliacao.metadata?.nota_fiscal ? (
                      <div className="space-y-3">
                        <div className="flex justify-between">
                          <span className="text-xs text-gray-500">Número</span>
                          <span className="font-medium text-sm">
                            {typeof conciliacao.metadata.nota_fiscal === 'string' 
                              ? conciliacao.metadata.nota_fiscal 
                              : conciliacao.metadata.nota_fiscal.numero || 'N/A'}
                          </span>
                        </div>
                        {conciliacao.metadata.nota_fiscal.data_emissao && (
                          <div className="flex justify-between">
                            <span className="text-xs text-gray-500">Data Emissão</span>
                            <span className="font-medium text-sm">
                              {new Date(conciliacao.metadata.nota_fiscal.data_emissao).toLocaleDateString('pt-BR')}
                            </span>
                          </div>
                        )}
                        {conciliacao.metadata.nota_fiscal.valor_total && (
                          <div className="flex justify-between">
                            <span className="text-xs text-gray-500">Valor Total</span>
                            <span className="font-medium text-sm text-green-600">
                              R$ {parseFloat(conciliacao.metadata.nota_fiscal.valor_total).toLocaleString('pt-BR')}
                            </span>
                          </div>
                        )}
                        {conciliacao.metadata.nota_fiscal.url_arquivo && (
                          <a 
                            href={conciliacao.metadata.nota_fiscal.url_arquivo} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 text-sm"
                          >
                            <ExternalLink className="w-4 h-4" />
                            Visualizar PDF
                          </a>
                        )}
                      </div>
                    ) : (
                      <div className="text-center py-4">
                        <Receipt className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                        <p className="text-sm text-gray-500">Nenhuma nota fiscal</p>
                      </div>
                    )}
                  </div>
                </div>

                <SecaoAnexos titulo="Documentos Gerais" categoria="geral" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
              </div>
            </div>
          )}

          {/* Tab Valores (mesmo código) */}
          {activeTab === 'valores' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 space-y-4">
                <div className="bg-white rounded-lg shadow-sm border">
                  <div className="px-4 py-3 border-b bg-gray-50">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-green-600" />
                      Resumo Financeiro
                    </h2>
                  </div>
                  <div className="p-4">
                    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-4 mb-4">
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                        <div><p className="text-xs text-gray-600">Valor Cobrado</p><p className="text-xl font-bold text-gray-900">R$ {(conciliacao.valor_cobrado || 0).toLocaleString('pt-BR')}</p></div>
                        <div><p className="text-xs text-gray-600">Valor Pago</p><p className="text-xl font-bold text-green-600">R$ {(conciliacao.valor_pago || 0).toLocaleString('pt-BR')}</p></div>
                        <div><p className="text-xs text-gray-600">Valor Glosa</p><p className="text-xl font-bold text-red-600">R$ {totalGlosas.toLocaleString('pt-BR')}</p></div>
                        <div><p className="text-xs text-gray-600">Valor Recurso</p><p className="text-xl font-bold text-purple-600">R$ {totalRecursos.toLocaleString('pt-BR')}</p></div>
                      </div>
                    </div>
                    
                    <div className="space-y-3">
                      <ProgressBar value={conciliacao.valor_pago || 0} max={conciliacao.valor_cobrado || 1} color="bg-green-600" label="Percentual Pago" />
                      <ProgressBar value={totalGlosas} max={conciliacao.valor_cobrado || 1} color="bg-red-600" label="Percentual Glosado" />
                      <ProgressBar value={totalRecursos} max={totalGlosas || 1} color="bg-purple-600" label="Percentual em Recurso" />
                      <ProgressBar value={totalRecursosDeferidos} max={totalRecursos || 1} color="bg-blue-600" label="Percentual Deferido" />
                    </div>

                    <div className="grid grid-cols-2 gap-4 mt-6 pt-4 border-t">
                      <div className="bg-green-50 p-3 rounded-lg">
                        <p className="text-xs text-gray-600">Saldo a Receber</p>
                        <p className="text-xl font-bold text-green-600">R$ {saldoReceber.toLocaleString('pt-BR')}</p>
                      </div>
                      <div className="bg-blue-50 p-3 rounded-lg">
                        <p className="text-xs text-gray-600">Valor Líquido</p>
                        <p className="text-xl font-bold text-blue-600">R$ {((conciliacao.valor_cobrado || 0) - totalGlosas + totalRecursosDeferidos).toLocaleString('pt-BR')}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="space-y-4">
                <SecaoAnexos titulo="Comprovantes de Pagamento" categoria="pagamento" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
              </div>
            </div>
          )}

          {/* Tab Glosas */}
          {activeTab === 'glosas' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2">
                <div className="bg-white rounded-lg shadow-sm border">
                  <div className="px-4 py-3 border-b bg-gray-50 flex items-center justify-between">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-red-600" />
                      Glosas ({glosas.length})
                    </h2>
                    <Link to={`/conciliacao/glosas/${id}`} className="px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-1.5 text-sm">
                      <Plus className="w-3.5 h-3.5" /> Adicionar
                    </Link>
                  </div>
                  <div className="divide-y">
                    {glosas.length === 0 ? (
                      <p className="p-6 text-center text-gray-500 text-sm">Nenhuma glosa registrada</p>
                    ) : (
                      glosas.map((glosa) => (
                        <div key={glosa.id} className="p-4 hover:bg-gray-50">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <p className="font-medium">{glosa.descricao}</p>
                              <p className="text-xs text-gray-500 mt-1">Código: {glosa.codigo_glosa}</p>
                              {glosa.motivo && <p className="text-sm text-gray-600 mt-2">{glosa.motivo}</p>}
                              <div className="flex items-center gap-3 mt-2">
                                <span className={`px-2 py-0.5 rounded-full text-xs ${
                                  glosa.status === 'pendente' ? 'bg-yellow-100 text-yellow-700' :
                                  glosa.status === 'deferida' ? 'bg-green-100 text-green-700' :
                                  glosa.status === 'em_recurso' ? 'bg-blue-100 text-blue-700' :
                                  'bg-gray-100 text-gray-700'
                                }`}>
                                  {glosa.status}
                                </span>
                                <span className="text-xs text-gray-400">
                                  {new Date(glosa.data_identificacao).toLocaleDateString('pt-BR')}
                                </span>
                                {glosa.possui_recurso && (
                                  <span className="text-xs text-purple-600 bg-purple-50 px-2 py-0.5 rounded">Possui recurso</span>
                                )}
                              </div>
                            </div>
                            <p className="text-lg font-bold text-red-600">R$ {glosa.valor?.toLocaleString('pt-BR')}</p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                  {glosas.length > 0 && (
                    <div className="px-4 py-3 border-t bg-gray-50 flex justify-between">
                      <span className="font-medium">Total</span>
                      <span className="font-bold text-red-600">R$ {totalGlosas.toLocaleString('pt-BR')}</span>
                    </div>
                  )}
                </div>
              </div>
              <div className="space-y-4">
                <SecaoAnexos titulo="Documentos de Glosa" categoria="glosa" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
              </div>
            </div>
          )}

          {/* Tab Recursos */}
          {activeTab === 'recursos' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2">
                <div className="bg-white rounded-lg shadow-sm border">
                  <div className="px-4 py-3 border-b bg-gray-50 flex items-center justify-between">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                      <Scale className="w-4 h-4 text-purple-600" />
                      Recursos ({recursos.length})
                    </h2>
                    <Link to={`/conciliacao/recursos/${id}`} className="px-3 py-1.5 bg-purple-600 text-white rounded-lg hover:bg-purple-700 flex items-center gap-1.5 text-sm">
                      <Plus className="w-3.5 h-3.5" /> Adicionar
                    </Link>
                  </div>
                  <div className="divide-y">
                    {recursos.length === 0 ? (
                      <p className="p-6 text-center text-gray-500 text-sm">Nenhum recurso registrado</p>
                    ) : (
                      recursos.map((recurso) => (
                        <div key={recurso.id} className="p-4 hover:bg-gray-50">
                          <div className="mb-3">
                            <p className="font-medium">{recurso.glosas?.descricao || 'N/A'}</p>
                            <p className="text-xs text-gray-500">Protocolo: {recurso.numero_protocolo || 'N/A'}</p>
                          </div>
                          <div className="bg-gray-50 p-3 rounded-lg mb-3">
                            <p className="text-sm text-gray-600">{recurso.justificativa || 'Sem justificativa'}</p>
                          </div>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <span className={`px-2 py-0.5 rounded-full text-xs ${
                                recurso.status === 'aberto' ? 'bg-yellow-100 text-yellow-700' :
                                recurso.status === 'deferido' ? 'bg-green-100 text-green-700' :
                                recurso.status === 'parcialmente_deferido' ? 'bg-blue-100 text-blue-700' :
                                recurso.status === 'indeferido' ? 'bg-red-100 text-red-700' :
                                'bg-gray-100 text-gray-700'
                              }`}>
                                {recurso.status === 'aberto' ? 'Em aberto' : 
                                 recurso.status === 'deferido' ? 'Deferido' :
                                 recurso.status === 'parcialmente_deferido' ? 'Parcialmente Deferido' : 
                                 recurso.status === 'indeferido' ? 'Indeferido' : recurso.status}
                              </span>
                              <span className="text-xs text-gray-400">{new Date(recurso.data_abertura).toLocaleDateString('pt-BR')}</span>
                            </div>
                            <div className="text-right">
                              <p className="text-xs text-gray-500">Solicitado</p>
                              <p className="font-bold text-purple-600">R$ {recurso.valor_solicitado?.toLocaleString('pt-BR')}</p>
                              {recurso.valor_deferido > 0 && (
                                <>
                                  <p className="text-xs text-gray-500 mt-1">Deferido</p>
                                  <p className="font-bold text-green-600">R$ {recurso.valor_deferido?.toLocaleString('pt-BR')}</p>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                  {recursos.length > 0 && (
                    <div className="px-4 py-3 border-t bg-gray-50 space-y-2">
                      <div className="flex justify-between">
                        <span className="font-medium">Total Solicitado</span>
                        <span className="font-bold text-purple-600">R$ {totalRecursos.toLocaleString('pt-BR')}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-medium">Total Deferido</span>
                        <span className="font-bold text-green-600">R$ {totalRecursosDeferidos.toLocaleString('pt-BR')}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-medium">Total Indeferido</span>
                        <span className="font-bold text-red-600">R$ {totalRecursosIndeferidos.toLocaleString('pt-BR')}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <div className="space-y-4">
                <SecaoAnexos titulo="Documentos de Recurso" categoria="recurso" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
              </div>
            </div>
          )}

          {/* Tab Guias */}
          {activeTab === 'guias' && (
            <div className="bg-white rounded-lg shadow-sm border overflow-hidden">
              <div className="px-4 py-3 border-b bg-gray-50 flex items-center justify-between">
                <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                  <FileCode className="w-4 h-4 text-green-600" />
                  Guias TISS ({guias.length})
                </h2>
                <Link to={`/conciliacao/guias/${id}`} className="text-sm text-blue-600 hover:underline flex items-center gap-1">
                  Ver todas <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="text-left py-3 px-4 text-xs font-medium text-gray-500">Guia</th>
                      <th className="text-left py-3 px-4 text-xs font-medium text-gray-500">Senha</th>
                      <th className="text-right py-3 px-4 text-xs font-medium text-gray-500">Valor Info.</th>
                      <th className="text-right py-3 px-4 text-xs font-medium text-gray-500">Valor Pago</th>
                      <th className="text-right py-3 px-4 text-xs font-medium text-gray-500">Valor Glosa</th>
                      <th className="text-right py-3 px-4 text-xs font-medium text-gray-500">Glosa Original</th>
                      <th className="text-right py-3 px-4 text-xs font-medium text-gray-500">Recurso Deferido</th>
                      <th className="text-center py-3 px-4 text-xs font-medium text-gray-500">Status Recurso</th>
                      <th className="text-center py-3 px-4 text-xs font-medium text-gray-500">Status Guia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {guias.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="text-center py-8 text-gray-500">
                          Nenhuma guia importada
                        </td>
                      </tr>
                    ) : (
                      guias.map((guia) => (
                        <tr key={guia.id} className="hover:bg-gray-50">
                          <td className="py-3 px-4 text-sm">{guia.numero_guia_prestador || guia.numero_guia_operadora || '-'}</td>
                          <td className="py-3 px-4 text-sm">{guia.senha || '-'}</td>
                          <td className="py-3 px-4 text-sm text-right">
                            R$ {guia.valor_informado_guia?.toLocaleString('pt-BR') || '0,00'}
                          </td>
                          <td className="py-3 px-4 text-sm text-right">
                            <span className={(guia.valor_pago_guia || 0) > 0 ? 'text-green-600 font-bold' : ''}>
                              R$ {guia.valor_pago_guia?.toLocaleString('pt-BR') || '0,00'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-sm text-right">
                            <span className={guia.valor_glosa_guia > 0 ? 'text-red-600 font-medium' : ''}>
                              R$ {guia.valor_glosa_guia?.toLocaleString('pt-BR') || '0,00'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-sm text-right">
                            {guia.valor_glosa_original > 0 ? (
                              <span className="text-gray-500 line-through">
                                R$ {guia.valor_glosa_original.toLocaleString('pt-BR')}
                              </span>
                            ) : '-'}
                          </td>
                          <td className="py-3 px-4 text-sm text-right">
                            <span className="text-green-600">
                              R$ {guia.valor_recurso_deferido?.toLocaleString('pt-BR') || '0,00'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <StatusBadge 
                              status={guia.status_recurso || '-'}
                              valorPago={guia.valor_pago_guia}
                              valorInformado={guia.valor_informado_guia}
                              statusRecurso={guia.status_recurso}
                            />
                          </td>
                          <td className="py-3 px-4 text-center">
                            <StatusBadge 
                              status={guia.status_conciliacao}
                              valorPago={guia.valor_pago_guia}
                              valorInformado={guia.valor_informado_guia}
                              statusRecurso={guia.status_recurso}
                            />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab Anexos */}
          {activeTab === 'anexos' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <SecaoAnexos titulo="Documentos Gerais" categoria="geral" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
              <SecaoAnexos titulo="Comprovantes de Pagamento" categoria="pagamento" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
              <SecaoAnexos titulo="Notas Fiscais" categoria="nota_fiscal" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
              <SecaoAnexos titulo="Documentos de Glosa" categoria="glosa" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
              <SecaoAnexos titulo="Documentos de Recurso" categoria="recurso" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
              <SecaoAnexos titulo="Arquivos XML" categoria="xml" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
              <SecaoAnexos titulo="Protocolos de Envio" categoria="protocolo" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
