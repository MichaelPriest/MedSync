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
  Upload, Send, FileUp, Scale, FileSpreadsheet, FileJson,
  Sparkles, Shield, Zap, Loader, FolderOpen, FolderSync,
  XCircle as XCircleIcon, Layers
} from 'lucide-react'

// =============================================
// FUNÇÃO AUXILIAR: formatar data corretamente (SEM FUSO HORÁRIO)
// =============================================
const formatarData = (dataString) => {
  if (!dataString) return 'N/A'
  
  // Se já estiver no formato YYYY-MM-DD, converte diretamente sem fuso horário
  if (typeof dataString === 'string') {
    // Remove qualquer parte de hora que possa existir
    const dataLimpa = dataString.split('T')[0]
    const partes = dataLimpa.split('-')
    if (partes.length === 3) {
      const ano = partes[0]
      const mes = partes[1]
      const dia = partes[2]
      // Verificar se é uma data válida
      if (ano && mes && dia && ano.length === 4 && mes.length === 2 && dia.length === 2) {
        return `${dia}/${mes}/${ano}`
      }
    }
  }
  
  // Tentar converter de outras formas como fallback
  try {
    const data = new Date(dataString)
    if (isNaN(data.getTime())) return 'N/A'
    const ano = data.getFullYear()
    const mes = String(data.getMonth() + 1).padStart(2, '0')
    const dia = String(data.getDate()).padStart(2, '0')
    return `${dia}/${mes}/${ano}`
  } catch (e) {
    return 'N/A'
  }
}

// =============================================
// COMPONENTE: PreNotasAssociadas
// =============================================
const PreNotasAssociadas = ({ conciliacaoId, convenioId, tenantId, notaFiscalNumero, onNavigate }) => {
  const [preNotas, setPreNotas] = useState([])
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState(true)

  useEffect(() => {
    if (convenioId && notaFiscalNumero) {
      carregarPreNotas()
    } else {
      setLoading(false)
    }
  }, [convenioId, notaFiscalNumero])

  const carregarPreNotas = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('conciliacoes')
        .select(`
          id,
          numero_lote,
          valor_cobrado,
          valor_pago,
          valor_glosa,
          data_competencia,
          data_processamento,
          data_pagamento,
          status,
          metadata,
          unidades (id, nome),
          convenios (id, nome)
        `)
        .eq('tenant_id', tenantId)
        .eq('convenio_id', convenioId)
        .neq('id', conciliacaoId)
        .order('data_competencia', { ascending: false })

      if (error) throw error

      const associadas = (data || []).filter(conc => {
        const notaFiscal = conc.metadata?.nota_fiscal
        if (!notaFiscal) return false
        
        const numeroNF = typeof notaFiscal === 'string' ? notaFiscal : notaFiscal.numero
        return numeroNF === notaFiscalNumero
      })

      setPreNotas(associadas)
    } catch (error) {
      console.error('Erro ao carregar pré-notas:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-4">
        <Loader className="w-5 h-5 animate-spin text-sky-500" />
      </div>
    )
  }

  if (preNotas.length === 0) {
    return null
  }

  const totalValor = preNotas.reduce((sum, p) => sum + (p.valor_cobrado || 0), 0)

  return (
    <div className="mt-4 pt-4 border-t border-gray-100">
      <button 
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between mb-3"
      >
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-purple-600" />
          <h3 className="text-sm font-medium text-gray-700">Pré-Notas Associadas</h3>
          <span className="px-2 py-0.5 bg-purple-100 text-purple-700 text-xs rounded-full">
            {preNotas.length}
          </span>
        </div>
        {expanded ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronRight className="w-4 h-4 text-gray-400" />}
      </button>
      
      {expanded && (
        <div className="space-y-2">
          {preNotas.map((preNota) => (
            <div 
              key={preNota.id} 
              className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 cursor-pointer transition"
              onClick={() => onNavigate && onNavigate(`/conciliacao/detalhes/${preNota.id}`)}
            >
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm text-gray-900">{preNota.unidades?.nome || 'N/A'}</span>
                  <span className="text-xs text-gray-400">•</span>
                  <span className="text-xs text-gray-500">Lote: {preNota.numero_lote || 'N/A'}</span>
                </div>
                <div className="flex items-center gap-3 mt-1 flex-wrap">
                  <span className="text-xs text-gray-400">
                    Competência: {preNota.data_competencia ? formatarData(preNota.data_competencia) : 'N/A'}
                  </span>
                  {preNota.data_processamento && (
                    <span className="text-xs text-gray-400">
                      Apresentação: {formatarData(preNota.data_processamento)}
                    </span>
                  )}
                  {preNota.data_pagamento && (
                    <span className="text-xs text-gray-400">
                      Pagamento: {formatarData(preNota.data_pagamento)}
                    </span>
                  )}
                </div>
              </div>
              <div className="text-right">
                <p className="font-semibold text-gray-900 text-sm">
                  R$ {(preNota.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
                <span className={`text-xs px-2 py-0.5 rounded-full ${
                  preNota.status === 'conciliada' ? 'bg-emerald-100 text-emerald-700' :
                  preNota.status === 'pendente' ? 'bg-amber-100 text-amber-700' :
                  'bg-gray-100 text-gray-700'
                }`}>
                  {preNota.status === 'conciliada' ? 'Conciliada' : 
                   preNota.status === 'pendente' ? 'Pendente' : preNota.status}
                </span>
              </div>
            </div>
          ))}
          <div className="flex justify-between pt-2 text-sm font-medium">
            <span className="text-gray-600">Total das Pré-Notas</span>
            <span className="text-purple-600 font-bold">R$ {totalValor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
          </div>
        </div>
      )}
    </div>
  )
}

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
  
  const config = {
    conciliada: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    pendente: 'bg-amber-100 text-amber-700 border-amber-200',
    processada: 'bg-sky-100 text-sky-700 border-sky-200',
    cancelada: 'bg-gray-100 text-gray-700 border-gray-200',
    enviado: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    processando: 'bg-amber-100 text-amber-700 border-amber-200',
    erro: 'bg-rose-100 text-rose-700 border-rose-200',
    com_glosa: 'bg-rose-100 text-rose-700 border-rose-200',
    em_recurso: 'bg-sky-100 text-sky-700 border-sky-200',
    deferido: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    parcialmente_deferido: 'bg-amber-100 text-amber-700 border-amber-200',
    indeferido: 'bg-rose-100 text-rose-700 border-rose-200',
    parcial: 'bg-orange-100 text-orange-700 border-orange-200'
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
  
  const style = config[finalStatus] || 'bg-gray-100 text-gray-700 border-gray-200'
  
  return (
    <span className={`px-2.5 py-1 rounded-full text-xs font-medium border ${style}`}>
      {labels[displayStatus] || displayStatus}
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
    purple: 'from-purple-100 to-indigo-100',
    orange: 'from-orange-100 to-amber-100'
  }
  
  const iconColors = {
    blue: 'text-sky-600',
    green: 'text-emerald-600',
    red: 'text-rose-600',
    yellow: 'text-amber-600',
    purple: 'text-purple-600',
    orange: 'text-orange-600'
  }
  
  const gradient = gradients[color] || gradients.blue
  const iconColor = iconColors[color] || iconColors.blue
  
  return (
    <div className={`bg-gradient-to-r ${gradient} border rounded-xl p-3 transition-all hover:shadow-md`}>
      <div className="flex items-center gap-2 mb-1">
        <Icon className={`w-4 h-4 ${iconColor}`} />
        <span className="text-xs font-medium text-gray-600">{title}</span>
      </div>
      <p className="text-lg font-bold text-gray-900">{value}</p>
      {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
    </div>
  )
}

// =============================================
// COMPONENTE: ProgressBar
// =============================================
const ProgressBar = ({ value, max, color, label }) => {
  const percent = max > 0 ? (value / max) * 100 : 0
  const colors = {
    green: 'bg-emerald-500',
    red: 'bg-rose-500',
    purple: 'bg-purple-500',
    blue: 'bg-sky-500'
  }
  
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-gray-600">{label}</span>
        <span className="font-medium text-gray-700">{percent.toFixed(1)}%</span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-2.5">
        <div 
          className={`h-2.5 rounded-full ${colors[color] || 'bg-sky-500'} transition-all duration-500`}
          style={{ width: `${Math.min(percent, 100)}%` }}
        />
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: UploadAnexo
// =============================================
const UploadAnexo = ({ conciliacaoId, categoria, onUploaded, tenantId }) => {
  const [uploading, setUploading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [descricao, setDescricao] = useState('')
  const [arquivosSelecionados, setArquivosSelecionados] = useState([])
  const [uploadProgress, setUploadProgress] = useState({})
  const [error, setError] = useState(null)

  const handleFilesSelect = (e) => {
    const files = Array.from(e.target.files)
    setArquivosSelecionados(files)
    setUploadProgress({})
    setError(null)
  }

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const getFileIcon = (tipo) => {
    if (tipo?.includes('image')) return <Image className="w-3.5 h-3.5 text-blue-500" />
    if (tipo?.includes('pdf')) return <File className="w-3.5 h-3.5 text-red-500" />
    if (tipo?.includes('sheet') || tipo?.includes('excel')) return <FileSpreadsheet className="w-3.5 h-3.5 text-green-500" />
    if (tipo?.includes('document') || tipo?.includes('word')) return <FileText className="w-3.5 h-3.5 text-blue-500" />
    if (tipo?.includes('xml')) return <FileCode className="w-3.5 h-3.5 text-purple-500" />
    return <Paperclip className="w-3.5 h-3.5 text-gray-500" />
  }

  const limparSelecao = () => {
    setArquivosSelecionados([])
    setUploadProgress({})
    setError(null)
  }

  const limparArquivoComErro = (fileName) => {
    setUploadProgress(prev => {
      const newProgress = { ...prev }
      delete newProgress[fileName]
      return newProgress
    })
    setArquivosSelecionados(prev => prev.filter(f => f.name !== fileName))
  }

  const handleUploadMultiplos = async () => {
    if (arquivosSelecionados.length === 0) {
      notify.warning('Selecione pelo menos um arquivo')
      return
    }

    setUploading(true)
    setError(null)
    
    let sucesso = 0
    let falhas = 0

    for (const file of arquivosSelecionados) {
      try {
        setUploadProgress(prev => ({ ...prev, [file.name]: 'uploading' }))
        
        const fileName = `${tenantId}/${categoria}/${conciliacaoId}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`
        
        const { error: uploadError } = await supabase.storage
          .from('anexos')
          .upload(fileName, file, {
            cacheControl: '3600',
            upsert: false
          })
        
        if (uploadError) throw uploadError

        const { data: { publicUrl } } = supabase.storage
          .from('anexos')
          .getPublicUrl(fileName)

        const anexoData = {
          tenant_id: tenantId,
          conciliacao_id: conciliacaoId,
          categoria: categoria,
          nome: file.name,
          descricao: descricao || null,
          url: publicUrl,
          tipo: file.type,
          tamanho: file.size,
          created_at: new Date(),
          updated_at: new Date()
        }

        const { error: insertError } = await supabase
          .from('anexos')
          .insert(anexoData)
        
        if (insertError) throw insertError
        
        setUploadProgress(prev => ({ ...prev, [file.name]: 'success' }))
        sucesso++
        
      } catch (error) {
        console.error(`Erro ao enviar ${file.name}:`, error)
        setUploadProgress(prev => ({ ...prev, [file.name]: 'error', error: error.message }))
        falhas++
      }
    }
    
    setTimeout(() => {
      setUploadProgress({})
      setArquivosSelecionados([])
      setDescricao('')
      setShowForm(false)
      onUploaded()
      
      if (sucesso > 0) {
        notify.success(`${sucesso} arquivo(s) enviado(s) com sucesso!${falhas > 0 ? ` ${falhas} falha(s).` : ''}`)
      } else {
        notify.error(`Falha ao enviar ${falhas} arquivo(s)`)
      }
    }, 1500)
    
    setUploading(false)
  }

  return (
    <div>
      {!showForm ? (
        <button 
          onClick={() => setShowForm(true)} 
          className="flex items-center gap-1.5 text-xs text-sky-600 hover:text-sky-700 font-medium transition"
        >
          <Upload className="w-3.5 h-3.5" /> Adicionar anexos
        </button>
      ) : (
        <div className="border border-gray-200 rounded-xl p-4 bg-gray-50 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-gray-700 flex items-center gap-2">
              <Upload className="w-4 h-4 text-sky-500" />
              Upload de Arquivos
            </span>
            <button 
              onClick={() => {
                setShowForm(false)
                setArquivosSelecionados([])
                setUploadProgress({})
                setDescricao('')
                setError(null)
              }} 
              className="p-1 hover:bg-gray-200 rounded-lg transition"
            >
              <XCircleIcon className="w-4 h-4 text-gray-400 hover:text-gray-600" />
            </button>
          </div>
          
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Descrição (opcional - será aplicada a todos)
            </label>
            <input 
              type="text" 
              placeholder="Ex: Documentação da conciliação, comprovantes..." 
              value={descricao} 
              onChange={(e) => setDescricao(e.target.value)} 
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
            />
          </div>
          
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Selecionar Arquivos
            </label>
            <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center hover:border-sky-400 transition cursor-pointer bg-white">
              <input 
                type="file" 
                multiple
                onChange={handleFilesSelect} 
                className="hidden" 
                id={`multi-upload-${categoria}-${Date.now()}`} 
                accept=".pdf,.jpg,.jpeg,.png,.xls,.xlsx,.doc,.docx,.txt,.xml"
              />
              <label 
                htmlFor={`multi-upload-${categoria}-${Date.now()}`} 
                className="cursor-pointer flex flex-col items-center gap-2"
              >
                <Upload className="w-10 h-10 text-gray-400" />
                <span className="text-sm text-gray-600 font-medium">Clique para selecionar ou arraste arquivos</span>
                <span className="text-xs text-gray-400">PDF, imagens, planilhas, documentos, XML - até 10MB por arquivo</span>
              </label>
            </div>
          </div>
          
          {arquivosSelecionados.length > 0 && (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              <div className="flex items-center justify-between text-xs font-medium text-gray-600 mb-1">
                <span>{arquivosSelecionados.length} arquivo(s) selecionado(s)</span>
                <button 
                  onClick={limparSelecao}
                  className="text-rose-500 hover:text-rose-600 text-xs flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" /> Limpar todos
                </button>
              </div>
              {arquivosSelecionados.map((file, idx) => {
                const status = uploadProgress[file.name]
                return (
                  <div key={idx} className="flex items-center justify-between p-2 bg-white rounded-lg border border-gray-100">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <div className="p-1.5 bg-gray-100 rounded-lg flex-shrink-0">
                        {getFileIcon(file.type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-gray-700 truncate">{file.name}</p>
                        <p className="text-xs text-gray-400">{formatFileSize(file.size)}</p>
                        {status === 'error' && uploadProgress[file.name]?.error && (
                          <p className="text-xs text-rose-500 truncate mt-0.5">{uploadProgress[file.name].error}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 ml-2">
                      {status === 'uploading' && (
                        <Loader className="w-4 h-4 animate-spin text-sky-500" />
                      )}
                      {status === 'success' && (
                        <CheckCircle className="w-4 h-4 text-emerald-500" />
                      )}
                      {status === 'error' && (
                        <button onClick={() => limparArquivoComErro(file.name)} title="Remover">
                          <XCircleIcon className="w-4 h-4 text-rose-500 hover:text-rose-600" />
                        </button>
                      )}
                      {!status && (
                        <div className="w-4 h-4" />
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          
          {error && (
            <div className="p-2 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-start gap-1">
              <AlertCircle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}
          
          <div className="flex gap-2 pt-2">
            <button
              onClick={handleUploadMultiplos}
              disabled={uploading || arquivosSelecionados.length === 0}
              className="flex-1 px-3 py-2 bg-gradient-to-r from-sky-600 to-indigo-600 text-white rounded-xl hover:from-sky-700 hover:to-indigo-700 text-sm flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed transition font-medium"
            >
              {uploading ? (
                <Loader className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
              {uploading ? 'Enviando...' : `Enviar ${arquivosSelecionados.length} arquivo(s)`}
            </button>
            <button
              onClick={() => {
                setShowForm(false)
                setArquivosSelecionados([])
                setUploadProgress({})
                setDescricao('')
                setError(null)
              }}
              className="px-3 py-2 border border-gray-200 rounded-xl hover:bg-gray-100 text-sm transition"
            >
              Cancelar
            </button>
          </div>
          
          <div className="text-xs text-gray-400 text-center flex items-center justify-center gap-2">
            <Zap className="w-3 h-3" />
            Dica: Você pode selecionar múltiplos arquivos de uma vez (Ctrl+Click ou Shift+Click)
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

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const getFileIcon = (tipo) => {
    if (tipo?.includes('image')) return <Image className="w-3.5 h-3.5 text-blue-500" />
    if (tipo?.includes('pdf')) return <File className="w-3.5 h-3.5 text-red-500" />
    if (tipo?.includes('sheet') || tipo?.includes('excel')) return <FileSpreadsheet className="w-3.5 h-3.5 text-green-500" />
    if (tipo?.includes('document') || tipo?.includes('word')) return <FileText className="w-3.5 h-3.5 text-blue-500" />
    if (tipo?.includes('xml')) return <FileCode className="w-3.5 h-3.5 text-purple-500" />
    return <Paperclip className="w-3.5 h-3.5 text-gray-500" />
  }

  return (
    <div className="border border-gray-100 rounded-xl overflow-hidden bg-white shadow-sm">
      <button 
        onClick={() => setExpanded(!expanded)} 
        className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 hover:bg-gray-100 transition"
      >
        <div className="flex items-center gap-2">
          <Paperclip className="w-4 h-4 text-gray-500" />
          <span className="font-medium text-sm text-gray-700">{titulo}</span>
          {anexosFiltrados.length > 0 && (
            <span className="px-2 py-0.5 bg-sky-100 text-sky-700 text-xs rounded-full">{anexosFiltrados.length}</span>
          )}
        </div>
        {expanded ? <ChevronDown className="w-4 h-4 text-gray-500" /> : <ChevronRight className="w-4 h-4 text-gray-500" />}
      </button>
      
      {expanded && (
        <div className="p-4">
          {anexosFiltrados.length === 0 ? (
            <div className="text-center py-6">
              <Paperclip className="w-8 h-8 text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-500">Nenhum anexo</p>
              <p className="text-xs text-gray-400 mt-1">Clique em "Adicionar anexos" para fazer upload</p>
            </div>
          ) : (
            <div className="space-y-2 mb-4 max-h-64 overflow-y-auto">
              {anexosFiltrados.map((anexo) => (
                <div key={anexo.id} className="flex items-center justify-between p-2 border border-gray-100 rounded-lg hover:bg-gray-50 transition group">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <div className="p-1.5 bg-gray-100 rounded-lg flex-shrink-0">
                      {getFileIcon(anexo.tipo)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-xs text-gray-700 truncate">{anexo.nome}</p>
                      <div className="flex items-center gap-2 text-xs text-gray-400">
                        <span>{formatarData(anexo.created_at)}</span>
                        <span>•</span>
                        <span>{formatFileSize(anexo.tamanho)}</span>
                      </div>
                      {anexo.descricao && (
                        <p className="text-xs text-gray-500 truncate mt-0.5">{anexo.descricao}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                    <button 
                      onClick={() => window.open(anexo.url, '_blank')} 
                      className="p-1.5 text-gray-500 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition" 
                      title="Visualizar"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button 
                      onClick={async () => { 
                        if (confirm(`Excluir "${anexo.nome}"?`)) { 
                          await supabase.from('anexos').delete().eq('id', anexo.id)
                          onRefresh()
                          notify.success('Anexo excluído')
                        } 
                      }} 
                      className="p-1.5 text-gray-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition" 
                      title="Excluir"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <UploadAnexo 
            conciliacaoId={conciliacaoId} 
            categoria={categoria} 
            tenantId={tenantId} 
            onUploaded={onRefresh} 
          />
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
    notify.success('ID copiado!')
  }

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
        'Data Apresentação': conciliacao.data_processamento,
        'Data Pagamento': conciliacao.data_pagamento,
        'Data Criação': conciliacao.created_at
      }]
      
      const ws = XLSX.utils.json_to_sheet(dadosConciliacao)
      const csvContent = XLSX.utils.sheet_to_csv(ws)
      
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
  
const exportToExcel = async () => {
  try {
    // ========== ABA 1: RESUMO EXECUTIVO (CORRIGIDO) ==========
    const resumoExecutivo = [
      { 'RELATÓRIO DE CONCILIAÇÃO': '', '': '', '': '' },
      { 'INFORMAÇÕES GERAIS': '', '': '', '': '' },
      { 
        'Número do Lote': conciliacao.numero_lote || 'N/A', 
        'Unidade': conciliacao.unidades?.nome || 'N/A', 
        'Convênio': conciliacao.convenios?.nome || 'N/A' 
      },
      { 
        'Status': conciliacao.status || 'N/A', 
        'Data de Geração': new Date().toLocaleDateString('pt-BR'), 
        'Horário': new Date().toLocaleTimeString('pt-BR') 
      },
      { 'linha_vazia_1': '', 'linha_vazia_2': '', 'linha_vazia_3': '' },
      { 'DATAS IMPORTANTES': '', '': '', '': '' },
      { 
        'Data Competência': conciliacao.data_competencia ? formatarData(conciliacao.data_competencia) : 'N/A',
        'Data Apresentação': conciliacao.data_processamento ? formatarData(conciliacao.data_processamento) : 'N/A',
        'Data Pagamento': conciliacao.data_pagamento ? formatarData(conciliacao.data_pagamento) : 'N/A'
      },
      { 'linha_vazia_4': '', 'linha_vazia_5': '', 'linha_vazia_6': '' },
      { 'RESUMO FINANCEIRO': '', '': '', '': '' },
      { 'Descrição': 'Valor (R$)', 'Percentual': '', '': '' },
      { 
        'Valor Cobrado': (conciliacao.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
        '100%': '',
        '': '' 
      },
      { 
        'Valor Pago': (conciliacao.valor_pago || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
        'Percentual Pago': `${conciliacao.valor_cobrado > 0 ? ((conciliacao.valor_pago / conciliacao.valor_cobrado) * 100).toFixed(1) : 0}%`,
        '': '' 
      },
      { 
        'Valor Glosa': totalGlosas.toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
        'Percentual Glosa': `${taxaGlosa.toFixed(1)}%`,
        '': '' 
      },
      { 
        'Saldo a Receber': saldoReceber.toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
        'Percentual Saldo': `${conciliacao.valor_cobrado > 0 ? ((saldoReceber / conciliacao.valor_cobrado) * 100).toFixed(1) : 0}%`,
        '': '' 
      },
      { 'linha_vazia_7': '', 'linha_vazia_8': '', 'linha_vazia_9': '' },
      { 'RECURSOS': '', '': '', '': '' },
      { 
        'Total Solicitado': totalRecursos.toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
        'Total Deferido': totalRecursosDeferidos.toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
        'Taxa de Aprovação': `${totalRecursos > 0 ? ((totalRecursosDeferidos / totalRecursos) * 100).toFixed(1) : 0}%`
      },
      { 'linha_vazia_10': '', 'linha_vazia_11': '', 'linha_vazia_12': '' },
      { 'MÉTRICAS ADICIONAIS': '', '': '', '': '' },
      { 
        'Total de Guias': guias.length,
        'Guias com Glosa': guiasComGlosa,
        'Guias Pagas': guiasPagas
      },
      { 
        'Total de Glosas': glosas.length,
        'Glosas Pendentes': glosas.filter(g => g.status === 'pendente').length,
        'Glosas em Recurso': glosas.filter(g => g.status === 'em_recurso').length
      },
      { 
        'Total de Recursos': recursos.length,
        'Recursos Abertos': recursos.filter(r => r.status === 'aberto').length,
        'Recursos Finalizados': recursos.filter(r => r.status !== 'aberto' && r.status !== 'em_analise').length
      }
    ]
    
    const wsResumo = XLSX.utils.json_to_sheet(resumoExecutivo, { skipHeader: true })
    wsResumo['!cols'] = [{ wch: 25 }, { wch: 20 }, { wch: 20 }]
  
      // ========== ABA 2: DETALHES DA CONCILIAÇÃO ==========
      const dadosConciliacao = [{
        'ID': conciliacao.id,
        'Número Lote': conciliacao.numero_lote,
        'Unidade': conciliacao.unidades?.nome,
        'CNPJ Unidade': conciliacao.unidades?.cnpj,
        'Convênio': conciliacao.convenios?.nome,
        'CNPJ Convênio': conciliacao.convenios?.cnpj,
        'Código ANS': conciliacao.convenios?.codigo_ans,
        'Protocolo': conciliacao.protocolo || 'N/A',
        'Status': conciliacao.status,
        'Data Competência': conciliacao.data_competencia ? formatarData(conciliacao.data_competencia) : 'N/A',
        'Data Apresentação': conciliacao.data_processamento ? formatarData(conciliacao.data_processamento) : 'N/A',
        'Data Pagamento': conciliacao.data_pagamento ? formatarData(conciliacao.data_pagamento) : 'N/A',
        'Data Criação': formatarData(conciliacao.created_at),
        'Valor Cobrado': conciliacao.valor_cobrado || 0,
        'Valor Pago': conciliacao.valor_pago || 0,
        'Valor Glosa': totalGlosas,
        'Saldo a Receber': saldoReceber,
        'Taxa de Glosa': `${taxaGlosa.toFixed(1)}%`,
        'Observações': conciliacao.observacoes || ''
      }]
      
      const wsConciliacao = XLSX.utils.json_to_sheet(dadosConciliacao)
      wsConciliacao['!cols'] = [
        { wch: 38 }, { wch: 15 }, { wch: 20 }, { wch: 20 },
        { wch: 20 }, { wch: 20 }, { wch: 12 }, { wch: 15 },
        { wch: 12 }, { wch: 15 }, { wch: 15 }, { wch: 15 },
        { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 15 },
        { wch: 15 }, { wch: 12 }, { wch: 40 }
      ]
  
      // ========== ABA 3: GLOSAS ==========
      const dadosGlosas = glosas.map(g => ({
        'ID': g.id,
        'Código Glosa': g.codigo_glosa,
        'Descrição': g.descricao,
        'Motivo': g.motivo,
        'Valor': g.valor || 0,
        'Status': g.status === 'pendente' ? 'Pendente' : g.status === 'em_recurso' ? 'Em Recurso' : 'Resolvida',
        'Possui Recurso': g.possui_recurso ? 'Sim' : 'Não',
        'Data Identificação': g.data_identificacao ? formatarData(g.data_identificacao) : 'N/A'
      }))
      
      const wsGlosas = XLSX.utils.json_to_sheet(dadosGlosas)
      wsGlosas['!cols'] = [
        { wch: 38 }, { wch: 12 }, { wch: 40 }, { wch: 40 },
        { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 15 }
      ]
  
      // ========== ABA 4: RECURSOS ==========
      const dadosRecursos = recursos.map(r => ({
        'ID': r.id,
        'Glosa Associada': r.glosas?.descricao || 'N/A',
        'Protocolo': r.numero_protocolo || 'N/A',
        'Valor Solicitado': r.valor_solicitado || 0,
        'Valor Deferido': r.valor_deferido || 0,
        'Valor Indeferido': (r.valor_solicitado || 0) - (r.valor_deferido || 0),
        'Status': r.status === 'aberto' ? 'Aberto' : r.status === 'em_analise' ? 'Em Análise' : 'Finalizado',
        'Data Abertura': r.data_abertura ? formatarData(r.data_abertura) : 'N/A',
        'Data Resposta': r.data_resposta ? formatarData(r.data_resposta) : 'N/A',
        'Justificativa': r.justificativa || ''
      }))
      
      const wsRecursos = XLSX.utils.json_to_sheet(dadosRecursos)
      wsRecursos['!cols'] = [
        { wch: 38 }, { wch: 40 }, { wch: 20 }, { wch: 18 },
        { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 15 },
        { wch: 15 }, { wch: 50 }
      ]
  
      // ========== ABA 5: GUIAS TISS ==========
      const dadosGuias = guias.map(g => ({
        'ID': g.id,
        'Guia Prestador': g.numero_guia_prestador || 'N/A',
        'Guia Operadora': g.numero_guia_operadora || 'N/A',
        'Senha': g.senha || 'N/A',
        'Número Carteira': g.numero_carteira || 'N/A',
        'Valor Informado': g.valor_informado_guia || 0,
        'Valor Processado': g.valor_processado_guia || 0,
        'Valor Liberado': g.valor_liberado_guia || 0,
        'Valor Pago': g.valor_pago_guia || 0,
        'Valor Glosa': g.valor_glosa_guia || 0,
        'Valor Glosa Original': g.valor_glosa_original || 0,
        'Valor Recurso Deferido': g.valor_recurso_deferido || 0,
        'Status Guia': g.status_conciliacao === 'conciliada' ? 'Conciliada' : 
                      g.valor_glosa_guia > 0 ? 'Com Glosa' : 'Pendente',
        'Status Recurso': g.status_recurso === 'deferido' ? 'Deferido' :
                         g.status_recurso === 'parcialmente_deferido' ? 'Parcialmente Deferido' :
                         g.status_recurso === 'indeferido' ? 'Indeferido' : 'Nenhum',
        'Data Realização': g.data_realizacao ? formatarData(g.data_realizacao) : 'N/A',
        'Data Autorização': g.data_autorizacao ? formatarData(g.data_autorizacao) : 'N/A',
        'Data Decisão Recurso': g.data_decisao_recurso ? formatarData(g.data_decisao_recurso) : 'N/A'
      }))
      
      const wsGuias = XLSX.utils.json_to_sheet(dadosGuias)
      wsGuias['!cols'] = [
        { wch: 38 }, { wch: 20 }, { wch: 20 }, { wch: 20 },
        { wch: 20 }, { wch: 18 }, { wch: 18 }, { wch: 18 },
        { wch: 18 }, { wch: 18 }, { wch: 20 }, { wch: 20 },
        { wch: 18 }, { wch: 18 }, { wch: 15 }, { wch: 15 },
        { wch: 18 }
      ]
  
      // ========== ABA 6: NOTA FISCAL ==========
      const notaFiscal = conciliacao.metadata?.nota_fiscal
      let dadosNotaFiscal = []
      
      if (notaFiscal) {
        const notaFiscalNumero = typeof notaFiscal === 'string' ? notaFiscal : notaFiscal.numero
        dadosNotaFiscal = [{
          'Número da Nota Fiscal': notaFiscalNumero || 'N/A',
          'Código de Verificação': notaFiscal.codigo_verificacao || 'N/A',
          'Data Emissão': notaFiscal.data_emissao ? formatarData(notaFiscal.data_emissao) : 'N/A',
          'Hora Emissão': notaFiscal.hora_emissao || 'N/A',
          'Valor Total': notaFiscal.valor_total || 0,
          'CNPJ Emitente': notaFiscal.emitente?.cnpj || 'N/A',
          'Nome Emitente': notaFiscal.emitente?.nome || 'N/A',
          'Inscrição Municipal': notaFiscal.emitente?.inscricao_municipal || 'N/A',
          'CNPJ Intermediário': notaFiscal.intermediario?.cnpj || 'N/A',
          'Nome Intermediário': notaFiscal.intermediario?.nome || 'N/A',
          'Protocolo': notaFiscal.protocolo || 'N/A',
          'Lote': notaFiscal.lote || 'N/A',
          'Vencimento': notaFiscal.vencimento ? formatarData(notaFiscal.vencimento) : 'N/A',
          'Discriminação': notaFiscal.discriminacao || 'N/A',
          'URL do Arquivo': notaFiscal.url_arquivo || 'N/A'
        }]
      } else {
        dadosNotaFiscal = [{ 'Mensagem': 'Nenhuma nota fiscal associada a esta conciliação' }]
      }
      
      const wsNotaFiscal = XLSX.utils.json_to_sheet(dadosNotaFiscal)
      wsNotaFiscal['!cols'] = [
        { wch: 25 }, { wch: 20 }, { wch: 15 }, { wch: 12 },
        { wch: 15 }, { wch: 20 }, { wch: 30 }, { wch: 20 },
        { wch: 20 }, { wch: 30 }, { wch: 20 }, { wch: 15 },
        { wch: 15 }, { wch: 50 }, { wch: 50 }
      ]
  
      // ========== ABA 7: PRÉ-NOTAS ASSOCIADAS ==========
      let preNotas = []
      let wsPreNotas
      
      if (notaFiscalNumero && conciliacao.convenio_id) {
        try {
          const { data: preNotasData } = await supabase
            .from('conciliacoes')
            .select(`
              id,
              numero_lote,
              valor_cobrado,
              data_competencia,
              data_processamento,
              data_pagamento,
              status,
              unidades (id, nome),
              convenios (id, nome)
            `)
            .eq('tenant_id', conciliacao.tenant_id)
            .eq('convenio_id', conciliacao.convenio_id)
            .neq('id', id)
          
          const preNotasFiltradas = (preNotasData || []).filter(conc => {
            const nf = conc.metadata?.nota_fiscal
            if (!nf) return false
            const numero = typeof nf === 'string' ? nf : nf.numero
            return numero === notaFiscalNumero
          })
          
          preNotas = preNotasFiltradas.map(p => ({
            'ID': p.id,
            'Número Lote': p.numero_lote || 'N/A',
            'Unidade': p.unidades?.nome || 'N/A',
            'Valor Cobrado': p.valor_cobrado || 0,
            'Status': p.status || 'N/A',
            'Data Competência': p.data_competencia ? formatarData(p.data_competencia) : 'N/A',
            'Data Apresentação': p.data_processamento ? formatarData(p.data_processamento) : 'N/A',
            'Data Pagamento': p.data_pagamento ? formatarData(p.data_pagamento) : 'N/A'
          }))
        } catch (e) {
          console.error('Erro ao buscar pré-notas:', e)
        }
      }
      
      if (preNotas.length > 0) {
        wsPreNotas = XLSX.utils.json_to_sheet(preNotas)
        wsPreNotas['!cols'] = [
          { wch: 38 }, { wch: 15 }, { wch: 25 }, { wch: 18 },
          { wch: 15 }, { wch: 18 }, { wch: 18 }, { wch: 18 }
        ]
      } else {
        wsPreNotas = XLSX.utils.json_to_sheet([{ 'Mensagem': 'Nenhuma pré-nota associada a esta nota fiscal' }])
      }
  
      // ========== ABA 8: ANEXOS ==========
      const dadosAnexos = anexos.map(a => ({
        'ID': a.id,
        'Nome do Arquivo': a.nome,
        'Descrição': a.descricao || 'N/A',
        'Categoria': a.categoria || 'geral',
        'Tipo': a.tipo || 'N/A',
        'Tamanho': a.tamanho ? `${(a.tamanho / 1024).toFixed(2)} KB` : 'N/A',
        'Data Upload': formatarData(a.created_at),
        'URL': a.url || 'N/A'
      }))
      
      const wsAnexos = XLSX.utils.json_to_sheet(dadosAnexos)
      wsAnexos['!cols'] = [
        { wch: 38 }, { wch: 30 }, { wch: 30 }, { wch: 15 },
        { wch: 20 }, { wch: 12 }, { wch: 15 }, { wch: 60 }
      ]
  
      // ========== CRIAR WORKBOOK ==========
      const workbook = XLSX.utils.book_new()
      
      XLSX.utils.book_append_sheet(workbook, wsResumo, 'Resumo Executivo')
      XLSX.utils.book_append_sheet(workbook, wsConciliacao, 'Detalhes Conciliação')
      XLSX.utils.book_append_sheet(workbook, wsGlosas, 'Glosas')
      XLSX.utils.book_append_sheet(workbook, wsRecursos, 'Recursos')
      XLSX.utils.book_append_sheet(workbook, wsGuias, 'Guias TISS')
      XLSX.utils.book_append_sheet(workbook, wsNotaFiscal, 'Nota Fiscal')
      XLSX.utils.book_append_sheet(workbook, wsPreNotas, 'Pré-Notas Associadas')
      XLSX.utils.book_append_sheet(workbook, wsAnexos, 'Anexos')
      
      XLSX.writeFile(workbook, `relatorio_conciliacao_${conciliacao.numero_lote}_${new Date().toISOString().split('T')[0]}.xlsx`)
      notify.success('Excel exportado com sucesso!')
      
    } catch (error) {
      console.error('Erro ao exportar Excel:', error)
      notify.error('Erro ao exportar Excel')
    }
  }

  const exportToPDF = () => {
    try {
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      })
      
      const pageWidth = doc.internal.pageSize.getWidth()
      const marginLeft = 15
      const marginRight = 15
      const contentWidth = pageWidth - marginLeft - marginRight
      const dataAtual = new Date().toLocaleDateString('pt-BR')
      const horaAtual = new Date().toLocaleTimeString('pt-BR')
      
      // ========== FUNÇÃO PARA ADICIONAR CABEÇALHO ==========
      const adicionarCabecalho = () => {
        doc.setFillColor(14, 165, 233)
        doc.rect(0, 0, pageWidth, 40, 'F')
        doc.setFillColor(99, 102, 241)
        doc.rect(0, 0, pageWidth, 8, 'F')
        
        doc.setTextColor(255, 255, 255)
        doc.setFontSize(22)
        doc.setFont('helvetica', 'bold')
        doc.text('Relatório de Conciliação', marginLeft, 22)
        
        doc.setFontSize(10)
        doc.setFont('helvetica', 'normal')
        doc.text(`Gerado em: ${dataAtual} às ${horaAtual}`, marginLeft, 32)
        
        doc.setDrawColor(229, 231, 235)
        doc.setLineWidth(0.5)
        doc.line(marginLeft, 45, pageWidth - marginRight, 45)
        return 55
      }
      
      let yPos = adicionarCabecalho()
      
      // ========== INFORMAÇÕES DA CONCILIAÇÃO ==========
      doc.setFillColor(249, 250, 251)
      doc.rect(marginLeft, yPos - 5, contentWidth, 35, 'F')
      
      doc.setTextColor(17, 24, 39)
      doc.setFontSize(14)
      doc.setFont('helvetica', 'bold')
      doc.text(`Conciliação: ${conciliacao.numero_lote || 'N/A'}`, marginLeft, yPos)
      
      yPos += 8
      doc.setFontSize(9)
      doc.setFont('helvetica', 'normal')
      doc.text(`Unidade: ${conciliacao.unidades?.nome || 'N/A'}`, marginLeft, yPos)
      doc.text(`Convênio: ${conciliacao.convenios?.nome || 'N/A'}`, pageWidth - marginRight - 70, yPos)
      
      yPos += 6
      doc.text(`Protocolo: ${conciliacao.protocolo || 'N/A'}`, marginLeft, yPos)
      
      yPos += 6
      doc.text(`Status: ${conciliacao.status || 'N/A'}`, marginLeft, yPos)
      
      // Badge de status
      let statusColor = [16, 185, 129]
      if (conciliacao.status === 'pendente') statusColor = [245, 158, 11]
      else if (conciliacao.status === 'com_glosa') statusColor = [239, 68, 68]
      else if (conciliacao.status === 'processada') statusColor = [14, 165, 233]
      
      doc.setFillColor(statusColor[0], statusColor[1], statusColor[2])
      doc.roundedRect(pageWidth - marginRight - 40, yPos - 4, 40, 6, 3, 3, 'F')
      doc.setTextColor(255, 255, 255)
      doc.setFontSize(7)
      let statusText = conciliacao.status === 'conciliada' ? 'CONCILIADA' : 
                       conciliacao.status === 'pendente' ? 'PENDENTE' :
                       conciliacao.status === 'com_glosa' ? 'COM GLOSA' : 
                       conciliacao.status?.toUpperCase() || 'N/A'
      doc.text(statusText, pageWidth - marginRight - 20, yPos)
      
      yPos += 12
      
      // ========== DATAS IMPORTANTES ==========
      doc.setFillColor(241, 245, 249)
      doc.rect(marginLeft, yPos - 3, contentWidth, 20, 'F')
      doc.setTextColor(71, 85, 105)
      doc.setFontSize(8)
      doc.setFont('helvetica', 'bold')
      doc.text('DATAS IMPORTANTES', marginLeft, yPos + 2)
      doc.setTextColor(51, 65, 85)
      doc.setFont('helvetica', 'normal')
      
      doc.text(`Competência: ${conciliacao.data_competencia ? formatarData(conciliacao.data_competencia) : 'N/A'}`, marginLeft + 10, yPos + 8)
      doc.text(`Apresentação: ${conciliacao.data_processamento ? formatarData(conciliacao.data_processamento) : 'N/A'}`, marginLeft + 80, yPos + 8)
      doc.text(`Previsão Pagamento: ${conciliacao.data_pagamento ? formatarData(conciliacao.data_pagamento) : 'N/A'}`, marginLeft + 150, yPos + 8)
      
      yPos += 22
      
      // ========== RESUMO FINANCEIRO (CARDS) ==========
      doc.setFillColor(14, 165, 233, 0.1)
      doc.rect(marginLeft, yPos - 3, contentWidth, 45, 'F')
      
      doc.setTextColor(17, 24, 39)
      doc.setFontSize(11)
      doc.setFont('helvetica', 'bold')
      doc.text('Resumo Financeiro', marginLeft, yPos + 3)
      
      const cardWidth = (contentWidth / 4) - 5
      
      // Card 1 - Valor Cobrado
      doc.setFillColor(239, 246, 255)
      doc.roundedRect(marginLeft, yPos + 8, cardWidth, 25, 3, 3, 'F')
      doc.setTextColor(14, 165, 233)
      doc.setFontSize(8)
      doc.text('Valor Cobrado', marginLeft + 5, yPos + 15)
      doc.setTextColor(0, 0, 0)
      doc.setFontSize(11)
      doc.setFont('helvetica', 'bold')
      doc.text(`R$ ${(conciliacao.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, marginLeft + 5, yPos + 26)
      
      // Card 2 - Valor Pago
      doc.setFillColor(236, 253, 245)
      doc.roundedRect(marginLeft + cardWidth + 5, yPos + 8, cardWidth, 25, 3, 3, 'F')
      doc.setTextColor(16, 185, 129)
      doc.setFontSize(8)
      doc.text('Valor Pago', marginLeft + 5 + cardWidth + 5, yPos + 15)
      doc.setTextColor(0, 0, 0)
      doc.setFontSize(11)
      doc.setFont('helvetica', 'bold')
      doc.text(`R$ ${(conciliacao.valor_pago || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, marginLeft + 5 + cardWidth + 5, yPos + 26)
      
      // Card 3 - Valor Glosa
      doc.setFillColor(254, 242, 242)
      doc.roundedRect(marginLeft + (cardWidth + 5) * 2, yPos + 8, cardWidth, 25, 3, 3, 'F')
      doc.setTextColor(239, 68, 68)
      doc.setFontSize(8)
      doc.text('Valor Glosa', marginLeft + 5 + (cardWidth + 5) * 2, yPos + 15)
      doc.setTextColor(0, 0, 0)
      doc.setFontSize(11)
      doc.setFont('helvetica', 'bold')
      doc.text(`R$ ${totalGlosas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, marginLeft + 5 + (cardWidth + 5) * 2, yPos + 26)
      
      // Card 4 - Saldo a Receber
      doc.setFillColor(255, 237, 213)
      doc.roundedRect(marginLeft + (cardWidth + 5) * 3, yPos + 8, cardWidth, 25, 3, 3, 'F')
      doc.setTextColor(249, 115, 22)
      doc.setFontSize(8)
      doc.text('Saldo a Receber', marginLeft + 5 + (cardWidth + 5) * 3, yPos + 15)
      doc.setTextColor(0, 0, 0)
      doc.setFontSize(11)
      doc.setFont('helvetica', 'bold')
      doc.text(`R$ ${saldoReceber.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, marginLeft + 5 + (cardWidth + 5) * 3, yPos + 26)
      
      yPos += 45
      
      // ========== RECURSOS ==========
      if (totalRecursos > 0 || totalRecursosDeferidos > 0) {
        doc.setFillColor(245, 243, 255)
        doc.rect(marginLeft, yPos - 3, contentWidth, 30, 'F')
        doc.setTextColor(17, 24, 39)
        doc.setFontSize(10)
        doc.setFont('helvetica', 'bold')
        doc.text('Recursos', marginLeft, yPos + 3)
        
        doc.setFontSize(8)
        doc.setFont('helvetica', 'normal')
        doc.text(`Total Solicitado: R$ ${totalRecursos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, marginLeft + 10, yPos + 12)
        doc.text(`Total Deferido: R$ ${totalRecursosDeferidos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, marginLeft + 90, yPos + 12)
        doc.text(`Taxa de Aprovação: ${totalRecursos > 0 ? ((totalRecursosDeferidos / totalRecursos) * 100).toFixed(1) : 0}%`, marginLeft + 170, yPos + 12)
        
        yPos += 32
      }
      
      // ========== MÉTRICAS DE GUIAS ==========
      if (guias.length > 0) {
        if (yPos > 250) {
          doc.addPage()
          yPos = adicionarCabecalho()
        }
        
        doc.setFillColor(241, 245, 249)
        doc.rect(marginLeft, yPos - 3, contentWidth, 10, 'F')
        doc.setTextColor(17, 24, 39)
        doc.setFontSize(11)
        doc.setFont('helvetica', 'bold')
        doc.text('Métricas de Guias', marginLeft, yPos + 3)
        
        yPos += 10
        
        // Cards de métricas de guias
        const cardWidthGuias = (contentWidth / 3) - 5
        
        // Total de Guias
        doc.setFillColor(239, 246, 255)
        doc.roundedRect(marginLeft, yPos, cardWidthGuias, 20, 3, 3, 'F')
        doc.setTextColor(14, 165, 233)
        doc.setFontSize(7)
        doc.text('Total de Guias', marginLeft + 5, yPos + 8)
        doc.setTextColor(0, 0, 0)
        doc.setFontSize(12)
        doc.setFont('helvetica', 'bold')
        doc.text(`${guias.length}`, marginLeft + 5, yPos + 16)
        
        // Guias com Glosa
        doc.setFillColor(254, 242, 242)
        doc.roundedRect(marginLeft + cardWidthGuias + 5, yPos, cardWidthGuias, 20, 3, 3, 'F')
        doc.setTextColor(239, 68, 68)
        doc.setFontSize(7)
        doc.text('Guias com Glosa', marginLeft + 5 + cardWidthGuias + 5, yPos + 8)
        doc.setTextColor(0, 0, 0)
        doc.setFontSize(12)
        doc.setFont('helvetica', 'bold')
        doc.text(`${guiasComGlosa}`, marginLeft + 5 + cardWidthGuias + 5, yPos + 16)
        
        // Guias Pagas
        doc.setFillColor(236, 253, 245)
        doc.roundedRect(marginLeft + (cardWidthGuias + 5) * 2, yPos, cardWidthGuias, 20, 3, 3, 'F')
        doc.setTextColor(16, 185, 129)
        doc.setFontSize(7)
        doc.text('Guias Pagas', marginLeft + 5 + (cardWidthGuias + 5) * 2, yPos + 8)
        doc.setTextColor(0, 0, 0)
        doc.setFontSize(12)
        doc.setFont('helvetica', 'bold')
        doc.text(`${guiasPagas}`, marginLeft + 5 + (cardWidthGuias + 5) * 2, yPos + 16)
        
        yPos += 25
      }
      
      // ========== NOTA FISCAL ==========
      const notaFiscal = conciliacao.metadata?.nota_fiscal
      if (notaFiscal) {
        if (yPos > 250) {
          doc.addPage()
          yPos = adicionarCabecalho()
        }
        
        doc.setFillColor(241, 245, 249)
        doc.rect(marginLeft, yPos - 3, contentWidth, 10, 'F')
        doc.setTextColor(17, 24, 39)
        doc.setFontSize(11)
        doc.setFont('helvetica', 'bold')
        doc.text('Nota Fiscal', marginLeft, yPos + 3)
        
        yPos += 10
        
        const notaFiscalNumero = typeof notaFiscal === 'string' ? notaFiscal : notaFiscal.numero
        const linha1Y = yPos
        
        doc.setFontSize(8)
        doc.setFont('helvetica', 'normal')
        doc.text(`Número: ${notaFiscalNumero || 'N/A'}`, marginLeft + 5, linha1Y)
        doc.text(`Valor Total: R$ ${(notaFiscal.valor_total || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, marginLeft + 80, linha1Y)
        doc.text(`Data Emissão: ${notaFiscal.data_emissao ? formatarData(notaFiscal.data_emissao) : 'N/A'}`, marginLeft + 150, linha1Y)
        
        if (notaFiscal.codigo_verificacao) {
          yPos += 5
          doc.text(`Código Verificação: ${notaFiscal.codigo_verificacao}`, marginLeft + 5, yPos)
        }
        
        if (notaFiscal.emitente?.nome) {
          yPos += 5
          doc.text(`Emitente: ${notaFiscal.emitente.nome}`, marginLeft + 5, yPos)
          doc.text(`CNPJ: ${notaFiscal.emitente.cnpj || 'N/A'}`, marginLeft + 120, yPos)
        }
        
        if (notaFiscal.intermediario?.nome) {
          yPos += 5
          doc.text(`Intermediário: ${notaFiscal.intermediario.nome}`, marginLeft + 5, yPos)
          doc.text(`CNPJ: ${notaFiscal.intermediario.cnpj || 'N/A'}`, marginLeft + 120, yPos)
        }
        
        yPos += 15
      }
      
      // ========== TABELA DE GLOSAS ==========
      if (glosas.length > 0) {
        if (yPos > 250) {
          doc.addPage()
          yPos = adicionarCabecalho()
        }
        
        doc.setFillColor(241, 245, 249)
        doc.rect(marginLeft, yPos - 3, contentWidth, 10, 'F')
        doc.setTextColor(17, 24, 39)
        doc.setFontSize(11)
        doc.setFont('helvetica', 'bold')
        doc.text(`Glosas (${glosas.length})`, marginLeft, yPos + 3)
        
        yPos += 10
        
        autoTable(doc, {
          startY: yPos,
          head: [['Código', 'Descrição', 'Valor', 'Status']],
          body: glosas.map(g => [
            g.codigo_glosa || '-',
            g.descricao?.substring(0, 50) || '-',
            `R$ ${(g.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
            g.status === 'pendente' ? 'Pendente' : g.status === 'em_recurso' ? 'Em Recurso' : 'Resolvida'
          ]),
          theme: 'striped',
          headStyles: { 
            fillColor: [14, 165, 233], 
            textColor: 255,
            fontStyle: 'bold',
            fontSize: 9
          },
          bodyStyles: { fontSize: 8 },
          columnStyles: {
            0: { cellWidth: 30 },
            1: { cellWidth: 80 },
            2: { cellWidth: 35, halign: 'right' },
            3: { cellWidth: 30, halign: 'center' }
          },
          margin: { left: marginLeft, right: marginRight }
        })
        
        yPos = doc.lastAutoTable.finalY + 10
      }
      
      // ========== TABELA DE RECURSOS ==========
      if (recursos.length > 0) {
        if (yPos > 250) {
          doc.addPage()
          yPos = adicionarCabecalho()
        }
        
        doc.setFillColor(241, 245, 249)
        doc.rect(marginLeft, yPos - 3, contentWidth, 10, 'F')
        doc.setTextColor(17, 24, 39)
        doc.setFontSize(11)
        doc.setFont('helvetica', 'bold')
        doc.text(`Recursos (${recursos.length})`, marginLeft, yPos + 3)
        
        yPos += 10
        
        autoTable(doc, {
          startY: yPos,
          head: [['Protocolo', 'Justificativa', 'Solicitado', 'Deferido', 'Status']],
          body: recursos.map(r => [
            r.numero_protocolo || '-',
            r.justificativa?.substring(0, 40) || '-',
            `R$ ${(r.valor_solicitado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
            `R$ ${(r.valor_deferido || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
            r.status === 'aberto' ? 'Aberto' : r.status === 'em_analise' ? 'Em Análise' : 'Finalizado'
          ]),
          theme: 'striped',
          headStyles: { 
            fillColor: [139, 92, 246], 
            textColor: 255,
            fontStyle: 'bold',
            fontSize: 9
          },
          bodyStyles: { fontSize: 8 },
          columnStyles: {
            0: { cellWidth: 35 },
            1: { cellWidth: 70 },
            2: { cellWidth: 30, halign: 'right' },
            3: { cellWidth: 30, halign: 'right' },
            4: { cellWidth: 25, halign: 'center' }
          },
          margin: { left: marginLeft, right: marginRight }
        })
        
        yPos = doc.lastAutoTable.finalY + 10
      }
      
      // ========== TABELA DE GUIAS ==========
      if (guias.length > 0) {
        if (yPos > 220) {
          doc.addPage()
          yPos = adicionarCabecalho()
        }
        
        doc.setFillColor(241, 245, 249)
        doc.rect(marginLeft, yPos - 3, contentWidth, 10, 'F')
        doc.setTextColor(17, 24, 39)
        doc.setFontSize(11)
        doc.setFont('helvetica', 'bold')
        doc.text(`Guias TISS (${guias.length})`, marginLeft, yPos + 3)
        
        yPos += 10
        
        const guiasLimitadas = guias.slice(0, 15)
        
        autoTable(doc, {
          startY: yPos,
          head: [['Guia', 'Senha', 'Valor Informado', 'Valor Pago', 'Valor Glosa', 'Status']],
          body: guiasLimitadas.map(g => [
            g.numero_guia_prestador || g.numero_guia_operadora || '-',
            g.senha || '-',
            `R$ ${(g.valor_informado_guia || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
            `R$ ${(g.valor_pago_guia || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
            `R$ ${(g.valor_glosa_guia || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
            g.status_conciliacao === 'conciliada' ? 'Conciliada' : 
            g.valor_glosa_guia > 0 ? 'Com Glosa' : 'Pendente'
          ]),
          theme: 'striped',
          headStyles: { 
            fillColor: [16, 185, 129], 
            textColor: 255,
            fontStyle: 'bold',
            fontSize: 8
          },
          bodyStyles: { fontSize: 7 },
          columnStyles: {
            0: { cellWidth: 35 },
            1: { cellWidth: 30 },
            2: { cellWidth: 35, halign: 'right' },
            3: { cellWidth: 35, halign: 'right' },
            4: { cellWidth: 35, halign: 'right' },
            5: { cellWidth: 25, halign: 'center' }
          },
          margin: { left: marginLeft, right: marginRight }
        })
        
        if (guias.length > 15) {
          yPos = doc.lastAutoTable.finalY + 5
          doc.setFontSize(8)
          doc.setTextColor(107, 114, 128)
          doc.text(`* Exibindo as primeiras 15 guias de um total de ${guias.length}`, marginLeft, yPos)
        }
      }
      
      // ========== RODAPÉ ==========
      const pageCount = doc.internal.getNumberOfPages()
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i)
        doc.setFontSize(8)
        doc.setTextColor(156, 163, 175)
        doc.text(
          `Sistema de Conciliação - Documento gerado em ${dataAtual} - Página ${i} de ${pageCount}`,
          pageWidth / 2,
          doc.internal.pageSize.getHeight() - 10,
          { align: 'center' }
        )
      }
      
      doc.save(`relatorio_conciliacao_${conciliacao.numero_lote}_${new Date().toISOString().split('T')[0]}.pdf`)
      notify.success('PDF exportado com sucesso!')
      
    } catch (error) {
      console.error('Erro ao exportar PDF:', error)
      notify.error('Erro ao exportar PDF')
    }
  }

  const totalGlosas = glosas?.reduce((sum, g) => sum + (g.valor || 0), 0) || 0
  const totalRecursos = recursos?.reduce((sum, r) => sum + (r.valor_solicitado || 0), 0) || 0
  const totalRecursosDeferidos = recursos?.reduce((sum, r) => sum + (r.valor_deferido || 0), 0) || 0
  const totalRecursosIndeferidos = recursos
    ?.filter(r => r.status === 'indeferido')
    .reduce((sum, r) => sum + (r.valor_solicitado || 0), 0) || 0
  
  const guiasComGlosa = guias?.filter(g => g.valor_glosa_guia > 0 && g.status_recurso !== 'deferido' && g.status_recurso !== 'parcialmente_deferido').length || 0
  const guiasComRecursoDeferido = guias?.filter(g => g.status_recurso === 'deferido').length || 0
  const guiasPagas = guias?.filter(g => (g.valor_pago_guia || 0) > 0).length || 0
  const saldoReceber = (conciliacao?.valor_cobrado || 0) - (conciliacao?.valor_pago || 0)
  const taxaGlosa = conciliacao?.valor_cobrado > 0 ? (totalGlosas / conciliacao.valor_cobrado) * 100 : 0

  const notaFiscal = conciliacao?.metadata?.nota_fiscal
  const notaFiscalNumero = notaFiscal ? (typeof notaFiscal === 'string' ? notaFiscal : notaFiscal.numero) : null

  if (loading) return (
    <div className="flex items-center justify-center h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-sky-600"></div>
    </div>
  )
  
  if (!conciliacao) return (
    <div className="p-8 text-center">
      <p className="text-gray-500">Conciliação não encontrada</p>
      <Link to="/conciliacao" className="text-sky-600 hover:underline mt-4 inline-block">Voltar</Link>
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
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header com gradiente moderno */}
      <div className="bg-gradient-to-r from-sky-600 to-indigo-700 text-white px-6 py-5">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2 flex-wrap">
              <Link to="/conciliacao" className="p-1.5 hover:bg-white/20 rounded-xl transition">
                <ChevronLeft className="w-5 h-5" />
              </Link>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm">
                  <FileText className="w-5 h-5" />
                </div>
                <h1 className="text-2xl font-bold">{conciliacao.numero_lote || 'N/A'}</h1>
              </div>
              <StatusBadge 
                status={conciliacao.status} 
                valorPago={conciliacao.valor_pago}
                valorInformado={conciliacao.valor_cobrado}
              />
            </div>
            <div className="flex items-center gap-4 text-sm text-sky-100 ml-14">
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
                className="px-4 py-2 bg-white/20 rounded-xl hover:bg-white/30 text-sm flex items-center gap-2 transition backdrop-blur-sm font-medium"
              >
                <Download className="w-4 h-4" /> Exportar
              </button>
              {showExportMenu && (
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-gray-100 z-10 animate-fadeIn">
                  <button onClick={() => { exportToCSV(); setShowExportMenu(false) }} className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2 rounded-t-xl">
                    <FileJson className="w-4 h-4 text-emerald-600" /> CSV
                  </button>
                  <button onClick={() => { exportToExcel(); setShowExportMenu(false) }} className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-700" /> Excel
                  </button>
                  <button onClick={() => { exportToPDF(); setShowExportMenu(false) }} className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2 rounded-b-xl">
                    <FileText className="w-4 h-4 text-rose-600" /> PDF
                  </button>
                </div>
              )}
            </div>
            <button onClick={handleCopyId} className="px-4 py-2 bg-white/20 rounded-xl hover:bg-white/30 text-sm flex items-center gap-2 transition backdrop-blur-sm font-medium">
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copiado!' : 'Copiar ID'}
            </button>
            <Link to={`/conciliacao/editar/${id}`} className="px-4 py-2 bg-white text-sky-700 rounded-xl hover:bg-sky-50 flex items-center gap-2 text-sm font-medium transition shadow-md">
              <Edit className="w-4 h-4" /> Editar
            </Link>
          </div>
        </div>
      </div>

      {/* Cards de Resumo Rápido */}
      <div className="px-6 py-4 bg-white border-b border-gray-100">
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

      {/* Tabs Modernas */}
      <div className="px-6 pt-4 bg-white border-b border-gray-100">
        <nav className="flex gap-1 overflow-x-auto">
          {tabs.map((tab) => { 
            const Icon = tab.icon
            const isActive = activeTab === tab.id
            return (
              <button 
                key={tab.id} 
                onClick={() => setActiveTab(tab.id)} 
                className={`flex items-center gap-2 px-5 py-3 text-sm font-medium rounded-t-xl transition-all whitespace-nowrap ${
                  isActive 
                    ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white shadow-md' 
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                <Icon className="w-4 h-4" /> {tab.label}
              </button>
            )
          })}
        </nav>
      </div>

      {/* Conteúdo das Tabs */}
      <div className="p-6">
        <div className="space-y-5">
          {/* Tab Geral */}
          {activeTab === 'geral' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 space-y-5">
                {/* Informações da Conciliação */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
                  <div className="px-5 py-4 border-b bg-gradient-to-r from-gray-50 to-white rounded-t-2xl">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                      <Info className="w-4 h-4 text-sky-600" />
                      Informações da Conciliação
                    </h2>
                  </div>
                  <div className="p-5">
                    <div className="grid grid-cols-2 lg:grid-cols-3 gap-5">
                      <div><p className="text-xs text-gray-500 uppercase tracking-wide">Protocolo</p><p className="font-medium text-gray-900 mt-1">{conciliacao.protocolo || 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500 uppercase tracking-wide">Competência</p><p className="font-medium text-gray-900 mt-1">{conciliacao.data_competencia ? formatarData(conciliacao.data_competencia) : 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500 uppercase tracking-wide">Apresentação</p><p className="font-medium text-gray-900 mt-1">{conciliacao.data_processamento ? formatarData(conciliacao.data_processamento) : 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500 uppercase tracking-wide">Pagamento</p><p className="font-medium text-gray-900 mt-1">{conciliacao.data_pagamento ? formatarData(conciliacao.data_pagamento) : 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500 uppercase tracking-wide">Criado em</p><p className="font-medium text-gray-900 mt-1">{formatarData(conciliacao.created_at)}</p></div>
                      <div><p className="text-xs text-gray-500 uppercase tracking-wide">Atualizado</p><p className="font-medium text-gray-900 mt-1">{formatarData(conciliacao.updated_at)}</p></div>
                    </div>
                    {conciliacao.observacoes && (
                      <div className="mt-5 pt-4 border-t border-gray-100">
                        <p className="text-xs text-gray-500 uppercase tracking-wide mb-2">Observações</p>
                        <p className="text-sm text-gray-700 bg-gray-50 p-4 rounded-xl">{conciliacao.observacoes}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Unidade */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
                  <div className="px-5 py-4 border-b bg-gradient-to-r from-gray-50 to-white rounded-t-2xl">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-emerald-600" />
                      Unidade
                    </h2>
                  </div>
                  <div className="p-5">
                    <div className="grid grid-cols-2 gap-5">
                      <div><p className="text-xs text-gray-500 uppercase tracking-wide">Nome</p><p className="font-medium text-gray-900 mt-1">{conciliacao.unidades?.nome || 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500 uppercase tracking-wide">CNPJ</p><p className="font-mono text-sm text-gray-900 mt-1">{conciliacao.unidades?.cnpj || 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500 uppercase tracking-wide">Cidade/UF</p><p className="font-medium text-gray-900 mt-1">{conciliacao.unidades?.cidade}/{conciliacao.unidades?.uf}</p></div>
                      <div><p className="text-xs text-gray-500 uppercase tracking-wide">Telefone</p><p className="font-medium text-gray-900 mt-1">{conciliacao.unidades?.telefone || 'N/A'}</p></div>
                      <div className="col-span-2"><p className="text-xs text-gray-500 uppercase tracking-wide">Email</p><p className="font-medium text-gray-900 mt-1">{conciliacao.unidades?.email || 'N/A'}</p></div>
                    </div>
                  </div>
                </div>

                {/* Convênio */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
                  <div className="px-5 py-4 border-b bg-gradient-to-r from-gray-50 to-white rounded-t-2xl">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-purple-600" />
                      Convênio
                    </h2>
                  </div>
                  <div className="p-5">
                    <div className="grid grid-cols-2 gap-5">
                      <div><p className="text-xs text-gray-500 uppercase tracking-wide">Nome</p><p className="font-medium text-gray-900 mt-1">{conciliacao.convenios?.nome || 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500 uppercase tracking-wide">CNPJ</p><p className="font-mono text-sm text-gray-900 mt-1">{conciliacao.convenios?.cnpj || 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500 uppercase tracking-wide">Código ANS</p><p className="font-medium text-gray-900 mt-1">{conciliacao.convenios?.codigo_ans || 'N/A'}</p></div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-5">
                {/* Nota Fiscal com Pré-Notas Associadas */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
                  <div className="px-5 py-4 border-b bg-gradient-to-r from-gray-50 to-white rounded-t-2xl">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                      <Receipt className="w-4 h-4 text-amber-600" />
                      Nota Fiscal
                    </h2>
                  </div>
                  <div className="p-5">
                    {notaFiscal ? (
                      <div className="space-y-3">
                        <div className="flex justify-between">
                          <span className="text-xs text-gray-500">Número</span>
                          <span className="font-medium text-sm text-gray-900">{notaFiscalNumero || 'N/A'}</span>
                        </div>
                        {notaFiscal.data_emissao && (
                          <div className="flex justify-between">
                            <span className="text-xs text-gray-500">Data Emissão</span>
                            <span className="font-medium text-sm text-gray-900">{formatarData(notaFiscal.data_emissao)}</span>
                          </div>
                        )}
                        {notaFiscal.valor_total && (
                          <div className="flex justify-between">
                            <span className="text-xs text-gray-500">Valor Total</span>
                            <span className="font-medium text-sm text-emerald-600">
                              R$ {parseFloat(notaFiscal.valor_total).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </span>
                          </div>
                        )}
                        {notaFiscal.codigo_verificacao && (
                          <div className="flex justify-between">
                            <span className="text-xs text-gray-500">Código Verificação</span>
                            <span className="font-mono text-sm text-gray-900">{notaFiscal.codigo_verificacao}</span>
                          </div>
                        )}
                        {notaFiscal.url_arquivo && (
                          <a 
                            href={notaFiscal.url_arquivo} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="mt-3 inline-flex items-center gap-2 px-4 py-2 bg-sky-50 text-sky-700 rounded-xl hover:bg-sky-100 transition text-sm font-medium"
                          >
                            <ExternalLink className="w-4 h-4" />
                            Visualizar PDF
                          </a>
                        )}
                        
                        {/* Pré-Notas Associadas */}
                        <PreNotasAssociadas 
                          conciliacaoId={id}
                          convenioId={conciliacao.convenio_id}
                          tenantId={conciliacao.tenant_id}
                          notaFiscalNumero={notaFiscalNumero}
                          onNavigate={navigate}
                        />
                      </div>
                    ) : (
                      <div className="text-center py-6">
                        <Receipt className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                        <p className="text-sm text-gray-500">Nenhuma nota fiscal</p>
                      </div>
                    )}
                  </div>
                </div>

                <SecaoAnexos titulo="Documentos Gerais" categoria="geral" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
              </div>
            </div>
          )}

          {/* Tab Valores */}
          {activeTab === 'valores' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 space-y-5">
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
                  <div className="px-5 py-4 border-b bg-gradient-to-r from-gray-50 to-white rounded-t-2xl">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-emerald-600" />
                      Resumo Financeiro
                    </h2>
                  </div>
                  <div className="p-5">
                    <div className="bg-gradient-to-r from-sky-50 to-indigo-50 rounded-xl p-5 mb-5">
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                        <div><p className="text-xs text-gray-500">Valor Cobrado</p><p className="text-xl font-bold text-gray-900">R$ {(conciliacao.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p></div>
                        <div><p className="text-xs text-gray-500">Valor Pago</p><p className="text-xl font-bold text-emerald-600">R$ {(conciliacao.valor_pago || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p></div>
                        <div><p className="text-xs text-gray-500">Tributos/Retenções</p><p className="text-xl font-bold text-amber-600">R$ {(conciliacao.valor_tributos || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p></div>
                        <div><p className="text-xs text-gray-500">Valor Glosa</p><p className="text-xl font-bold text-rose-600">R$ {totalGlosas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p></div>
                        <div><p className="text-xs text-gray-500">Valor Recurso</p><p className="text-xl font-bold text-purple-600">R$ {totalRecursos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p></div>
                      </div>
                    </div>
                    
                    <div className="space-y-4">
                      <ProgressBar value={conciliacao.valor_pago || 0} max={conciliacao.valor_cobrado || 1} color="green" label="Percentual Pago" />
                      <ProgressBar value={totalGlosas} max={conciliacao.valor_cobrado || 1} color="red" label="Percentual Glosado" />
                      <ProgressBar value={totalRecursos} max={totalGlosas || 1} color="purple" label="Percentual em Recurso" />
                      <ProgressBar value={totalRecursosDeferidos} max={totalRecursos || 1} color="blue" label="Percentual Deferido" />
                    </div>

                    <div className="grid grid-cols-2 gap-4 mt-6 pt-5 border-t border-gray-100">
                      <div className="bg-emerald-50 p-4 rounded-xl">
                        <p className="text-xs text-gray-500">Saldo a Receber</p>
                        <p className="text-xl font-bold text-emerald-600">R$ {saldoReceber.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                      </div>
                      <div className="bg-sky-50 p-4 rounded-xl">
                        <p className="text-xs text-gray-500">Valor Líquido</p>
                        <p className="text-xl font-bold text-sky-600">R$ {((conciliacao.valor_cobrado || 0) - totalGlosas + totalRecursosDeferidos).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="space-y-5">
                <SecaoAnexos titulo="Comprovantes de Pagamento" categoria="pagamento" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
              </div>
            </div>
          )}

          {/* Tab Glosas */}
          {activeTab === 'glosas' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2">
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
                  <div className="px-5 py-4 border-b bg-gradient-to-r from-gray-50 to-white rounded-t-2xl flex items-center justify-between">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-rose-600" />
                      Glosas ({glosas.length})
                    </h2>
                    <Link to={`/conciliacao/glosas/${id}`} className="px-4 py-2 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl hover:from-sky-600 hover:to-indigo-600 flex items-center gap-1.5 text-sm font-medium shadow-sm">
                      <Plus className="w-3.5 h-3.5" /> Adicionar
                    </Link>
                  </div>
                  <div className="divide-y divide-gray-100">
                    {glosas.length === 0 ? (
                      <p className="p-8 text-center text-gray-500 text-sm">Nenhuma glosa registrada</p>
                    ) : (
                      glosas.map((glosa) => (
                        <div key={glosa.id} className="p-4 hover:bg-gray-50 transition">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <p className="font-medium text-gray-900">{glosa.descricao}</p>
                              <p className="text-xs text-gray-500 mt-1">Código: {glosa.codigo_glosa}</p>
                              {glosa.motivo && <p className="text-sm text-gray-600 mt-2 bg-gray-50 p-2 rounded-lg">{glosa.motivo}</p>}
                              <div className="flex items-center gap-3 mt-3">
                                <StatusBadge status={glosa.status} />
                                <span className="text-xs text-gray-400">{glosa.data_identificacao ? formatarData(glosa.data_identificacao) : 'N/A'}</span>
                                {glosa.possui_recurso && (
                                  <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">Possui recurso</span>
                                )}
                              </div>
                            </div>
                            <p className="text-lg font-bold text-rose-600">R$ {glosa.valor?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                  {glosas.length > 0 && (
                    <div className="px-5 py-4 border-t bg-gray-50 rounded-b-2xl flex justify-between">
                      <span className="font-medium text-gray-700">Total</span>
                      <span className="font-bold text-rose-600">R$ {totalGlosas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                    </div>
                  )}
                </div>
              </div>
              <div className="space-y-5">
                <SecaoAnexos titulo="Documentos de Glosa" categoria="glosa" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
              </div>
            </div>
          )}

          {/* Tab Recursos */}
          {activeTab === 'recursos' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2">
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
                  <div className="px-5 py-4 border-b bg-gradient-to-r from-gray-50 to-white rounded-t-2xl flex items-center justify-between">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                      <Scale className="w-4 h-4 text-purple-600" />
                      Recursos ({recursos.length})
                    </h2>
                    <Link to={`/conciliacao/recursos/${id}`} className="px-4 py-2 bg-gradient-to-r from-purple-500 to-indigo-500 text-white rounded-xl hover:from-purple-600 hover:to-indigo-600 flex items-center gap-1.5 text-sm font-medium shadow-sm">
                      <Plus className="w-3.5 h-3.5" /> Adicionar
                    </Link>
                  </div>
                  <div className="divide-y divide-gray-100">
                    {recursos.length === 0 ? (
                      <p className="p-8 text-center text-gray-500 text-sm">Nenhum recurso registrado</p>
                    ) : (
                      recursos.map((recurso) => (
                        <div key={recurso.id} className="p-4 hover:bg-gray-50 transition">
                          <div className="mb-3">
                            <p className="font-medium text-gray-900">{recurso.glosas?.descricao || 'N/A'}</p>
                            <p className="text-xs text-gray-500">Protocolo: {recurso.numero_protocolo || 'N/A'}</p>
                          </div>
                          <div className="bg-gray-50 p-3 rounded-xl mb-3">
                            <p className="text-sm text-gray-600">{recurso.justificativa || 'Sem justificativa'}</p>
                          </div>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <StatusBadge status={recurso.status} />
                              <span className="text-xs text-gray-400">{recurso.data_abertura ? formatarData(recurso.data_abertura) : 'N/A'}</span>
                            </div>
                            <div className="text-right">
                              <p className="text-xs text-gray-500">Solicitado</p>
                              <p className="font-bold text-purple-600">R$ {recurso.valor_solicitado?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                              {recurso.valor_deferido > 0 && (
                                <>
                                  <p className="text-xs text-gray-500 mt-1">Deferido</p>
                                  <p className="font-bold text-emerald-600">R$ {recurso.valor_deferido?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                  {recursos.length > 0 && (
                    <div className="px-5 py-4 border-t bg-gray-50 rounded-b-2xl space-y-2">
                      <div className="flex justify-between">
                        <span className="font-medium text-gray-700">Total Solicitado</span>
                        <span className="font-bold text-purple-600">R$ {totalRecursos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-medium text-gray-700">Total Deferido</span>
                        <span className="font-bold text-emerald-600">R$ {totalRecursosDeferidos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-medium text-gray-700">Total Indeferido</span>
                        <span className="font-bold text-rose-600">R$ {totalRecursosIndeferidos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <div className="space-y-5">
                <SecaoAnexos titulo="Documentos de Recurso" categoria="recurso" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
              </div>
            </div>
          )}

          {/* Tab Guias */}
          {activeTab === 'guias' && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-5 py-4 border-b bg-gradient-to-r from-gray-50 to-white flex items-center justify-between">
                <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                  <FileCode className="w-4 h-4 text-emerald-600" />
                  Guias TISS ({guias.length})
                </h2>
                <Link to={`/conciliacao/guias/${id}`} className="text-sm text-sky-600 hover:text-sky-700 flex items-center gap-1 font-medium">
                  Ver todas <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-100">
                    <tr>
                      <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Guia</th>
                      <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Senha</th>
                      <th className="text-right py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Valor Info.</th>
                      <th className="text-right py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Valor Pago</th>
                      <th className="text-right py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Valor Glosa</th>
                      <th className="text-right py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Glosa Original</th>
                      <th className="text-right py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Recurso Deferido</th>
                      <th className="text-center py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status Recurso</th>
                      <th className="text-center py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status Guia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {guias.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="text-center py-12 text-gray-500">
                          <FileCode className="w-12 h-12 text-gray-300 mx-auto mb-2" />
                          Nenhuma guia importada
                        </td>
                      </tr>
                    ) : (
                      guias.map((guia) => (
                        <tr key={guia.id} className="hover:bg-gray-50 transition">
                          <td className="py-3 px-4 text-sm text-gray-900 font-mono">{guia.numero_guia_prestador || guia.numero_guia_operadora || '-'}</td>
                          <td className="py-3 px-4 text-sm text-gray-900">{guia.senha || '-'}</td>
                          <td className="py-3 px-4 text-sm text-right text-gray-900">R$ {(guia.valor_informado_guia || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                          <td className="py-3 px-4 text-sm text-right">
                            <span className={(guia.valor_pago_guia || 0) > 0 ? 'text-emerald-600 font-bold' : 'text-gray-900'}>
                              R$ {(guia.valor_pago_guia || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-sm text-right">
                            <span className={guia.valor_glosa_guia > 0 ? 'text-rose-600 font-medium' : 'text-gray-900'}>
                              R$ {(guia.valor_glosa_guia || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-sm text-right">
                            {guia.valor_glosa_original > 0 ? (
                              <span className="text-gray-400 line-through">R$ {guia.valor_glosa_original.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                            ) : '-'}
                          </td>
                          <td className="py-3 px-4 text-sm text-right">
                            <span className="text-emerald-600">R$ {guia.valor_recurso_deferido?.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) || '0,00'}</span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <StatusBadge status={guia.status_recurso} />
                          </td>
                          <td className="py-3 px-4 text-center">
                            <StatusBadge status={guia.status_conciliacao} />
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
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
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

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .animate-fadeIn {
          animation: fadeIn 0.2s ease-out;
        }
      `}</style>
    </div>
  )
}
