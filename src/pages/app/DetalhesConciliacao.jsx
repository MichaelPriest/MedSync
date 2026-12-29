import { swalConfirmText, swalInfo } from '../../lib/swal'
// src/pages/app/DetalhesConciliacao.jsx
import { useState, useEffect } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { ActionButtons } from './Conciliacao'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { buscarTodasPaginas } from '../../lib/supabase/queryAllPages'
import { abrirAnexoPrivado } from '../../services/anexosService'
import { notify } from '../../lib/notify'
import TimelineConciliacao from '../../components/conciliacao/TimelineConciliacao'
import HistoricoObservacoes from '../../components/conciliacao/HistoricoObservacoes'
import { calcularResumoFinanceiroConciliacao, extrairDemonstrativosSolusConciliacao } from '../../utils/detalhesConciliacaoFinanceiro.js'
import * as XLSX from 'xlsx'
import jsPDF from 'jspdf'
import _autoTable from 'jspdf-autotable'
import { RefreshCw, AlertCircle, Paperclip, Eye, Trash2, Plus, ChevronDown, ChevronRight, ChevronLeft, Image, File, Download, Clock, Hash, MapPin, Phone, Mail, User, Package, TrendingUp, TrendingDown, CheckCircle, XCircle, ExternalLink, Copy, Check, Info, PieChart, Activity, Send, FileUp, Scale, FileSpreadsheet, FileJson, Sparkles, Shield, Zap, Loader, FolderOpen, FolderSync, XCircle as XCircleIcon } from 'lucide-react'
import { DocumentoClinicoIcon as FileText, UnidadeClinicaIcon as Building2, AgendaClinicaIcon as Calendar, FinanceiroClinicoIcon as DollarSign, NotaFiscalIcon as Receipt, RelatorioClinicoIcon as BarChart3, FinanceiroClinicoIcon as Wallet, ImportarDemonstrativoIcon as Upload, ConciliacaoIcon } from '../../components/layout/MedSyncCoreIcons'
import { ConvenioCardIcon as CreditCard, GuiaFaturamentoIcon as FileCode, LoteGuiasIcon as Layers } from '../../components/layout/MedSyncTissIcons'

// =============================================
// FUNÇÃO AUXILIAR: formatar data corretamente (SEM FUSO HORÁRIO)
// =============================================
const formatarData = (dataString) => {
  if (!dataString) return 'N/A'

  if (typeof dataString === 'string') {
    const dataLimpa = dataString.split('T')[0]
    const partes = dataLimpa.split('-')
    if (partes.length === 3) {
      const ano = partes[0]
      const mes = partes[1]
      const dia = partes[2]
      if (ano && mes && dia && ano.length === 4 && mes.length === 2 && dia.length === 2) {
        return `${dia}/${mes}/${ano}`
      }
    }
  }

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

const MESES_COMPETENCIA = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
]

const formatarCompetencia = (value) => {
  if (!value) return 'N/A'
  const match = String(value).trim().match(/^(\d{4})-(\d{2})/)
  if (!match) return 'N/A'
  const mes = Number(match[2])
  if (!Number.isInteger(mes) || mes < 1 || mes > 12) return 'N/A'
  return `${MESES_COMPETENCIA[mes - 1]}/${match[1]}`
}

// =============================================
// FUNÇÃO: formatar múltiplas datas de pagamento
// =============================================
const formatarDatasPagamento = (dataString) => {
  if (!dataString) return 'Não registrado'

  if (typeof dataString === 'string' && dataString.includes(',')) {
    const datas = dataString.split(',').map(d => d.trim()).filter(d => d)
    return datas.map(d => formatarData(d)).join(' | ')
  }

  return formatarData(dataString)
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
          valor_tributos,
          data_competencia,
          data_processamento,
          data_pagamento,
          data_pagamento_realizada,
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
              className="flex cursor-pointer flex-col gap-2 rounded-lg bg-gray-50 p-3 transition hover:bg-gray-100 sm:flex-row sm:items-center sm:justify-between"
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
                    Competência: {preNota.data_competencia ? formatarCompetencia(preNota.data_competencia) : 'N/A'}
                  </span>
                  {preNota.data_processamento && (
                    <span className="text-xs text-gray-400">
                      Apresentação: {formatarData(preNota.data_processamento)}
                    </span>
                  )}
                  {preNota.data_pagamento && (
                    <span className="text-xs text-gray-400">
                      Previsão: {formatarData(preNota.data_pagamento)}
                    </span>
                  )}
                  {preNota.data_pagamento_realizada && (
                    <span className="text-xs text-emerald-600">
                      Pago em: {formatarDatasPagamento(preNota.data_pagamento_realizada)}
                    </span>
                  )}
                </div>
              </div>
              <div className="text-left sm:text-right">
                <p className="font-semibold text-gray-900 text-sm">
                  R$ {(preNota.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
                {(preNota.valor_tributos || 0) > 0 && (
                  <p className="text-xs text-red-500">Tributos: - R$ {preNota.valor_tributos.toFixed(2)}</p>
                )}
                <span className={`text-xs px-2 py-0.5 rounded-full ${
                  preNota.status === 'conciliada' || preNota.status === 'conciliada_com_glosa' ? 'bg-emerald-100 text-emerald-700' :
                  preNota.status === 'pendente' ? 'bg-amber-100 text-amber-700' :
                  preNota.status === 'com_glosa' ? 'bg-rose-100 text-rose-700' :
                  preNota.status === 'parcial' ? 'bg-orange-100 text-orange-700' :
                  'bg-gray-100 text-gray-700'
                }`}>
                  {preNota.status === 'conciliada' ? 'Conciliada' :
                   preNota.status === 'conciliada_com_glosa' ? 'Conciliada c/ Glosa' :
                   preNota.status === 'com_glosa' ? 'Com Glosa' :
                   preNota.status === 'parcial' ? 'Parcial' :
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
// COMPONENTE: StatusBadge (CORRIGIDO)
// =============================================
const StatusBadge = ({ status, valorPago, valorInformado, statusRecurso }) => {
  let finalStatus = status
  let displayStatus = status

  const statusMap = {
    'conciliada': { label: '✅ Conciliada', style: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
    'conciliada_com_glosa': { label: '✅ Conciliada c/ Glosa', style: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
    'pendente': { label: '⏳ Pendente', style: 'bg-amber-100 text-amber-700 border-amber-200' },
    'processada': { label: '🔄 Processada', style: 'bg-sky-100 text-sky-700 border-sky-200' },
    'cancelada': { label: '❌ Cancelada', style: 'bg-rose-100 text-rose-700 border-rose-200' },
    'com_glosa': { label: '⚠️ Com Glosa', style: 'bg-rose-100 text-rose-700 border-rose-200' },
    'parcial': { label: '🟠 Parcial', style: 'bg-orange-100 text-orange-700 border-orange-200' },
    'em_recurso': { label: '🔄 Em Recurso', style: 'bg-purple-100 text-purple-700 border-purple-200' },
    'deferido': { label: '✅ Deferido', style: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
    'indeferido': { label: '❌ Indeferido', style: 'bg-rose-100 text-rose-700 border-rose-200' },
    'enviado': { label: '📤 Enviado', style: 'bg-sky-100 text-sky-700 border-sky-200' },
    'processando': { label: '🔄 Processando', style: 'bg-amber-100 text-amber-700 border-amber-200' }
  }

  if (statusRecurso === 'deferido') {
    finalStatus = 'deferido'
    displayStatus = 'deferido'
  } else if (statusRecurso === 'indeferido') {
    finalStatus = 'indeferido'
    displayStatus = 'indeferido'
  } else if (statusRecurso === 'em_analise' || statusRecurso === 'aberto') {
    finalStatus = 'em_recurso'
    displayStatus = 'em_recurso'
  } else if (status === 'conciliada_com_glosa') {
    finalStatus = 'conciliada_com_glosa'
    displayStatus = 'conciliada_com_glosa'
  } else if (status === 'com_glosa') {
    finalStatus = 'com_glosa'
    displayStatus = 'com_glosa'
  } else if (status === 'parcial') {
    finalStatus = 'parcial'
    displayStatus = 'parcial'
  }

  if (valorPago !== undefined && valorPago > 0) {
    const pago = Number(valorPago) || 0
    const informado = Number(valorInformado) || 0
    if (pago >= informado && !statusRecurso && status !== 'conciliada_com_glosa') {
      finalStatus = 'conciliada'
      displayStatus = 'conciliada'
    } else if (pago > 0 && pago < informado && !statusRecurso) {
      finalStatus = 'parcial'
      displayStatus = 'parcial'; void displayStatus;
    }
  }

  const statusInfo = statusMap[finalStatus] || { label: finalStatus || 'Desconhecido', style: 'bg-gray-100 text-gray-700 border-gray-200' }

  return (
    <span className={`px-2.5 py-1 rounded-full text-xs font-medium border ${statusInfo.style}`}>
      {statusInfo.label}
    </span>
  )
}

// =============================================
// COMPONENTE: PagamentoRealizadoBadge (MOSTRA TODAS AS DATAS)
// =============================================
const PagamentoRealizadoBadge = ({ dataPagamentoRealizada }) => {
  if (!dataPagamentoRealizada) {
    return (
      <span className="px-2.5 py-1 rounded-full text-xs font-medium border border-gray-200 bg-gray-100 text-gray-500">
        <Clock className="w-3 h-3 inline mr-1" />
        Aguardando
      </span>
    )
  }

  const datas = dataPagamentoRealizada.split(',').map(d => d.trim()).filter(d => d)

  if (datas.length === 1) {
    return (
      <span className="px-2.5 py-1 rounded-full text-xs font-medium border border-emerald-200 bg-emerald-100 text-emerald-700 whitespace-nowrap">
        <CheckCircle className="w-3 h-3 inline mr-1" />
        {formatarData(datas[0])}
      </span>
    )
  }

  return (
    <span className="px-2.5 py-1 rounded-full text-xs font-medium border border-emerald-200 bg-emerald-100 text-emerald-700 whitespace-nowrap" title={datas.map(d => formatarData(d)).join(' | ')}>
      <CheckCircle className="w-3 h-3 inline mr-1" />
      {datas.map(d => formatarData(d)).join(' | ')}
    </span>
  )
}

// =============================================
// COMPONENTE: InfoCard (com tooltip)
// =============================================
const InfoCard = ({ title, value, icon: Icon, color, subtitle, tooltip }) => {
  const gradients = {
    blue: 'from-sky-100 to-indigo-100',
    green: 'from-emerald-100 to-teal-100',
    red: 'from-rose-100 to-red-100',
    yellow: 'from-amber-100 to-orange-100',
    purple: 'from-purple-100 to-indigo-100',
    orange: 'from-orange-100 to-amber-100',
    amber: 'from-amber-100 to-yellow-100',
    teal: 'from-teal-100 to-emerald-100'
  }

  const iconColors = {
    blue: 'text-sky-600',
    green: 'text-emerald-600',
    red: 'text-rose-600',
    yellow: 'text-amber-600',
    purple: 'text-purple-600',
    orange: 'text-orange-600',
    amber: 'text-amber-600',
    teal: 'text-teal-600'
  }

  const gradient = gradients[color] || gradients.blue
  const iconColor = iconColors[color] || iconColors.blue

  return (
    <div className={`group relative rounded-xl border bg-gradient-to-r ${gradient} p-2.5 transition-all hover:shadow-md sm:p-3`}>
      <div className="flex items-center gap-2 mb-1">
        <Icon className={`w-4 h-4 ${iconColor}`} />
        <span className="text-xs font-medium text-gray-600">{title}</span>
        {tooltip && (
          <div className="relative">
            <span className="text-xs text-gray-400 cursor-help">ⓘ</span>
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition pointer-events-none whitespace-nowrap z-10">
              {tooltip}
              <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900"></div>
            </div>
          </div>
        )}
      </div>
      <p className="break-words text-base font-bold text-gray-900 sm:text-lg">{value}</p>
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
    blue: 'bg-sky-500',
    amber: 'bg-amber-500',
    orange: 'bg-orange-500'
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
    const value = Number(bytes)
    if (!Number.isFinite(value) || value < 0) return 'Tamanho não informado'
    if (value === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.min(sizes.length - 1, Math.floor(Math.log(value) / Math.log(k)))
    return parseFloat((value / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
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
            <div className="cursor-pointer rounded-xl border-2 border-dashed border-gray-300 bg-white p-4 text-center transition hover:border-sky-400 sm:p-6">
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

          <div className="flex flex-col gap-2 pt-2 sm:flex-row">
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
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm transition hover:bg-gray-100 sm:w-auto"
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
const SecaoAnexos = ({ titulo, categoria, categorias = null, anexos, conciliacaoId, tenantId, onRefresh, permitirUpload = true }) => {
  const [expanded, setExpanded] = useState(true)
  const categoriasAceitas = new Set(Array.isArray(categorias) && categorias.length ? categorias : [categoria])
  const anexosFiltrados = anexos.filter(a => categoriasAceitas.has(a.categoria || 'geral'))

  const formatFileSize = (bytes) => {
    const value = Number(bytes)
    if (!Number.isFinite(value) || value < 0) return 'Tamanho não informado'
    if (value === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.min(sizes.length - 1, Math.floor(Math.log(value) / Math.log(k)))
    return parseFloat((value / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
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
                  <div className="flex shrink-0 items-center gap-1 opacity-100 transition md:opacity-0 md:group-hover:opacity-100">
                    <button
                      onClick={() => abrirAnexoPrivado(anexo).catch((error) => { console.error('Erro ao abrir anexo:', error); void swalInfo('Aviso', 'Não foi possível abrir o anexo.') })}
                      className="p-1.5 text-gray-500 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition"
                      title="Visualizar"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={async () => {
                        if (await swalConfirmText(`Excluir "${anexo.nome}"?`)) {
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
          {permitirUpload && (
            <UploadAnexo
              conciliacaoId={conciliacaoId}
              categoria={categoria}
              tenantId={tenantId}
              onUploaded={onRefresh}
            />
          )}
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function DetalhesConciliacao() {
  const { profile, user } = useAuth()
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
      const [concResult, glosasResult, recursosResult, anexosResult, guiasResult] = await Promise.all([
        supabase
          .from('conciliacoes')
          .select(`*, unidades (id, nome, cidade, uf, cnpj, telefone, email), convenios (id, nome, codigo_ans, cnpj)`)
          .eq('id', id)
          .single(),
        supabase.from('glosas').select('*').eq('conciliacao_id', id).order('created_at', { ascending: false }),
        supabase.from('recursos').select('*, glosas(descricao, valor)').eq('conciliacao_id', id).order('created_at', { ascending: false }),
        supabase.from('anexos').select('*').eq('conciliacao_id', id).order('created_at', { ascending: false }),
        buscarTodasPaginas(() => supabase.from('guias_tiss').select('*').eq('conciliacao_id', id).order('created_at', { ascending: false }).order('id', { ascending: false })),
      ])

      const falhas = [
        ['conciliação', concResult.error],
        ['glosas', glosasResult.error],
        ['recursos', recursosResult.error],
        ['anexos', anexosResult.error],
        ['guias', guiasResult.error],
      ].filter(([, error]) => Boolean(error))

      if (falhas.length > 0) {
        const descricao = falhas.map(([nome, error]) => `${nome}: ${error.message || 'erro desconhecido'}`).join(' | ')
        throw new Error(descricao)
      }

      setConciliacao(concResult.data)
      setGlosas(glosasResult.data || [])
      setRecursos(recursosResult.data || [])
      setAnexos(anexosResult.data || [])
      setGuias(guiasResult.data || [])
    } catch (error) {
      console.error('Erro ao carregar detalhes da conciliação:', error)
      setConciliacao(null)
      setGlosas([])
      setRecursos([])
      setAnexos([])
      setGuias([])
      notify.error('Erro ao carregar os dados completos da conciliação')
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

  // =============================================
  // EXPORTAÇÃO PARA CSV
  // =============================================
  const exportToCSV = () => {
    try {
      const dadosConciliacao = [{
        'ID': conciliacao.id,
        'Número Lote': conciliacao.numero_lote,
        'Unidade': conciliacao.unidades?.nome,
        'Convênio': conciliacao.convenios?.nome,
        'Valor Cobrado': conciliacao.valor_cobrado || 0,
        'Recebido Evidenciado (bruto)': valorPago,
        'Glosa Original': glosaOriginal,
        'Glosa Atual': totalGlosas,
        'Valor Glosa Aceito': totalGlosasAceitas,
        'Valor Tributos': totalTributos,
        ...Object.fromEntries(detalhamentoTributos.itens.map((item) => [`Tributo ${item.label}`, item.valor])),
        'Tributo não detalhado': detalhamentoTributos.naoDetalhado,
        'Valor Recurso Solicitado': totalRecursos,
        'Recurso Deferido (Pago)': totalRecursosDeferidos,
        'Valor Recurso Indeferido': totalRecursosIndeferidos,
        'Saldo a Receber': saldoReceber,
        'Valor Líquido Recebido': valorLiquidoRecebido,
        'Status': conciliacao.status,
        'Data Competência': conciliacao.data_competencia,
        'Data Apresentação': conciliacao.data_processamento,
        'Data Previsão': conciliacao.data_pagamento,
        'Data Pagamento Real': datasPagamentoReal.join(', '),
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

// =============================================
// EXPORTAÇÃO PARA EXCEL - COMPLETA (CORRIGIDA)
// =============================================
const exportToExcel = async () => {
  try {
    const _notaFiscalNumero = notaFiscal ? (typeof notaFiscal === 'string' ? notaFiscal : notaFiscal.numero) : null

    // 🔥 CORRIGIDO: Usando arrays em vez de objetos com chaves duplicadas
    const resumoExecutivo = [
      ['RELATÓRIO DE CONCILIAÇÃO', '', ''],
      ['INFORMAÇÕES GERAIS', '', ''],
      ['Número do Lote', conciliacao.numero_lote || 'N/A', ''],
      ['Unidade', conciliacao.unidades?.nome || 'N/A', ''],
      ['Convênio', conciliacao.convenios?.nome || 'N/A', ''],
      ['Status', conciliacao.status || 'N/A', ''],
      ['Data de Geração', new Date().toLocaleDateString('pt-BR'), ''],
      ['Horário', new Date().toLocaleTimeString('pt-BR'), ''],
      ['', '', ''],
      ['RESUMO FINANCEIRO', '', ''],
      ['Descrição', 'Valor (R$)', 'Percentual'],
      ['Valor Cobrado', (conciliacao.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 }), '100%'],
      ['Produção liberada inicial', (valorBasePago).toLocaleString('pt-BR', { minimumFractionDigits: 2 }), `${valorCobrado > 0 ? ((valorBasePago / valorCobrado) * 100).toFixed(1) : 0}% do cobrado`],
      ['Recebido evidenciado (bruto)', valorPago.toLocaleString('pt-BR', { minimumFractionDigits: 2 }), `${valorCobrado > 0 ? ((valorPago / valorCobrado) * 100).toFixed(1) : 0}% do cobrado`],
      ['Glosa original', glosaOriginal.toLocaleString('pt-BR', { minimumFractionDigits: 2 }), `${taxaGlosa.toFixed(1)}% do cobrado`],
      ['Glosa atual', totalGlosas.toLocaleString('pt-BR', { minimumFractionDigits: 2 }), ''],
      ['Valor Tributos', totalTributos.toLocaleString('pt-BR', { minimumFractionDigits: 2 }), `${taxaTributos.toFixed(1)}% do recebido`],
      ...detalhamentoTributos.itens.map((item) => [`  ${item.label}`, item.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 }), item.descricao]),
      ...(detalhamentoTributos.naoDetalhado > 0 ? [['  Não detalhado', detalhamentoTributos.naoDetalhado.toLocaleString('pt-BR', { minimumFractionDigits: 2 }), 'Sem natureza tributária identificável no TISS']] : []),
      ['Valor Recurso Solicitado', totalRecursos.toLocaleString('pt-BR', { minimumFractionDigits: 2 }), ''],
      ['Recurso Deferido (Pago)', totalRecursosDeferidos.toLocaleString('pt-BR', { minimumFractionDigits: 2 }), `${totalRecursos > 0 ? ((totalRecursosDeferidos / totalRecursos) * 100).toFixed(1) : 0}%`],
      ['Valor Recurso Indeferido', totalRecursosIndeferidos.toLocaleString('pt-BR', { minimumFractionDigits: 2 }), `${totalRecursos > 0 ? ((totalRecursosIndeferidos / totalRecursos) * 100).toFixed(1) : 0}%`],
      ['Saldo a Receber', saldoReceber.toLocaleString('pt-BR', { minimumFractionDigits: 2 }), `${valorBaseAjustado > 0 ? ((saldoReceber / valorBaseAjustado) * 100).toFixed(1) : 0}%`],
      ['Valor Líquido Recebido', valorLiquidoRecebido.toLocaleString('pt-BR', { minimumFractionDigits: 2 }), `${valorCobrado > 0 ? ((valorLiquidoRecebido / valorCobrado) * 100).toFixed(1) : 0}%`]
    ]

    // 🔥 CORRIGIDO: Usando aoa_to_sheet em vez de json_to_sheet
    const wsResumo = XLSX.utils.aoa_to_sheet(resumoExecutivo)
    wsResumo['!cols'] = [{ wch: 25 }, { wch: 20 }, { wch: 20 }]

    const dadosConciliacao = [{
      'ID': conciliacao.id,
      'Número Lote': conciliacao.numero_lote,
      'Unidade': conciliacao.unidades?.nome,
      'Convênio': conciliacao.convenios?.nome,
      'Valor Cobrado': conciliacao.valor_cobrado || 0,
      'Produção Liberada Inicial': valorBasePago,
      'Recebido Evidenciado (bruto)': valorPago,
      'Glosa Original': glosaOriginal,
        'Glosa Atual': totalGlosas,
      'Valor Glosa Aceito': totalGlosasAceitas,
      'Valor Tributos': totalTributos,
      ...Object.fromEntries(detalhamentoTributos.itens.map((item) => [`Tributo ${item.label}`, item.valor])),
      'Tributo não detalhado': detalhamentoTributos.naoDetalhado,
      'Valor Recurso Solicitado': totalRecursos,
      'Recurso Deferido (Pago)': totalRecursosDeferidos,
      'Valor Recurso Indeferido': totalRecursosIndeferidos,
      'Saldo a Receber': saldoReceber,
      'Valor Líquido Recebido': valorLiquidoRecebido,
      'Status': conciliacao.status,
      'Data Pagamento Real': datasPagamentoReal.join(', ') || 'N/A',
      'Data Previsão': conciliacao.data_pagamento || 'N/A',
      'Data Competência': conciliacao.data_competencia || 'N/A'
    }]

    const wsConciliacao = XLSX.utils.json_to_sheet(dadosConciliacao)
    wsConciliacao['!cols'] = [
      { wch: 38 }, { wch: 15 }, { wch: 25 }, { wch: 25 },
      { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 18 },
      { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 18 },
      { wch: 18 }, { wch: 18 }, { wch: 15 }, { wch: 18 },
      { wch: 18 }, { wch: 18 }
    ]

    // ABA 3: GLOSAS
    const dadosGlosas = glosas.map(g => ({
      'Código': g.codigo_glosa || 'N/A',
      'Descrição': g.descricao || 'N/A',
      'Motivo': g.motivo || 'N/A',
      'Valor': g.valor || 0,
      'Valor Aceito': Number(g.valor_aceito) || 0,
      'Status': g.status || 'N/A'
    }))
    const wsGlosas = XLSX.utils.json_to_sheet(dadosGlosas)
    wsGlosas['!cols'] = [{ wch: 15 }, { wch: 40 }, { wch: 40 }, { wch: 15 }, { wch: 15 }]

    // ABA 4: RECURSOS
    const dadosRecursos = recursos.map(r => ({
      'Protocolo': r.numero_protocolo || r.metadata?.protocolo_resposta_recurso || 'N/A',
      'Guia': r.metadata?.numero_guia_origem || 'N/A',
      'Procedimento': r.metadata?.codigo_procedimento || 'N/A',
      'Valor Solicitado': Number(r.valor_solicitado) || 0,
      'Valor Indeferido': Number(r.valor_indeferido ?? r.metadata?.valor_indeferido) || 0,
      'Status': r.status || 'N/A',
      'Data Resposta': r.data_resposta || 'N/A',
      'Parecer Operadora': r.parecer || r.metadata?.justificativa_operadora || 'N/A'
    }))
    const wsRecursos = XLSX.utils.json_to_sheet(dadosRecursos)
    wsRecursos['!cols'] = [{ wch: 20 }, { wch: 20 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 15 }, { wch: 15 }, { wch: 45 }]

    // ABA 5: GUIAS TISS
    const dadosGuias = guias.map(g => ({
      'Guia Prestador': g.numero_guia_prestador || 'N/A',
      'Valor Informado': g.valor_informado_guia || 0,
      'Valor Pago': g.valor_pago_guia || 0,
      'Valor Glosa': g.valor_glosa_guia || 0,
      'Valor Glosa Aceito': Number(g.valor_glosa_aceito) || 0,
      'Valor Tributos': g.valor_tributos || 0,
      'Status': g.status_conciliacao || 'N/A'
    }))
    const wsGuias = XLSX.utils.json_to_sheet(dadosGuias)
    wsGuias['!cols'] = [{ wch: 20 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 15 }]

    // ABA 6: NOTAS FISCAIS (todas as notas vinculadas à conciliação)
    const dadosNotaFiscal = notasFiscais.map((nota, index) => {
      const nf = typeof nota === 'string' ? { numero: nota } : (nota || {})
      return {
        'Item': index + 1,
        'Número': nf.numero || nf.nota_fiscal || 'N/A',
        'Valor Total': Number(nf.valor_total || 0),
        'Data Emissão': nf.data_emissao || 'N/A',
        'Código Verificação': nf.codigo_verificacao || 'N/A',
        'URL': nf.url_arquivo || 'N/A'
      }
    })
    const wsNotaFiscal = XLSX.utils.json_to_sheet(dadosNotaFiscal)
    wsNotaFiscal['!cols'] = [{ wch: 20 }, { wch: 18 }, { wch: 15 }, { wch: 20 }, { wch: 50 }]

    // ABA 7: ANEXOS
    const dadosAnexos = anexos.map(a => ({
      'Nome': a.nome || 'N/A',
      'Descrição': a.descricao || 'N/A',
      'Categoria': a.categoria || 'geral',
      'Data Upload': formatarData(a.created_at)
    }))
    const wsAnexos = XLSX.utils.json_to_sheet(dadosAnexos)
    wsAnexos['!cols'] = [{ wch: 30 }, { wch: 30 }, { wch: 15 }, { wch: 15 }]

    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, wsResumo, 'Resumo Executivo')
    XLSX.utils.book_append_sheet(workbook, wsConciliacao, 'Detalhes Conciliação')
    XLSX.utils.book_append_sheet(workbook, wsGlosas, 'Glosas')
    XLSX.utils.book_append_sheet(workbook, wsRecursos, 'Recursos')
    XLSX.utils.book_append_sheet(workbook, wsGuias, 'Guias TISS')
    XLSX.utils.book_append_sheet(workbook, wsNotaFiscal, 'Notas Fiscais')
    XLSX.utils.book_append_sheet(workbook, wsAnexos, 'Anexos')

    XLSX.writeFile(workbook, `relatorio_conciliacao_${conciliacao.numero_lote}_${new Date().toISOString().split('T')[0]}.xlsx`)
    notify.success('Excel exportado com sucesso!')

  } catch (error) {
    console.error('Erro ao exportar Excel:', error)
    notify.error('Erro ao exportar Excel')
  }
}

// =============================================
// EXPORTAÇÃO PARA PDF - COMPLETA
// =============================================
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

    let yPos = 55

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
    yPos += 15

    // Resumo Financeiro
    doc.setFillColor(14, 165, 233, 0.1)
    doc.rect(marginLeft, yPos - 3, contentWidth, 45, 'F')

    doc.setTextColor(17, 24, 39)
    doc.setFontSize(11)
    doc.setFont('helvetica', 'bold')
    doc.text('Resumo Financeiro', marginLeft, yPos + 3)

    const cardWidth = (contentWidth / 4) - 5

    // Valor Cobrado
    doc.setFillColor(239, 246, 255)
    doc.roundedRect(marginLeft, yPos + 8, cardWidth, 25, 3, 3, 'F')
    doc.setTextColor(14, 165, 233)
    doc.setFontSize(8)
    doc.text('Valor Cobrado', marginLeft + 5, yPos + 15)
    doc.setTextColor(0, 0, 0)
    doc.setFontSize(10)
    doc.setFont('helvetica', 'bold')
    doc.text(`R$ ${(conciliacao.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, marginLeft + 5, yPos + 26)

    // Produção liberada inicial
    doc.setFillColor(219, 234, 254)
    doc.roundedRect(marginLeft + cardWidth + 5, yPos + 8, cardWidth, 25, 3, 3, 'F')
    doc.setTextColor(37, 99, 235)
    doc.setFontSize(8)
    doc.text('Produção liberada', marginLeft + 5 + cardWidth + 5, yPos + 15)
    doc.setTextColor(0, 0, 0)
    doc.setFontSize(10)
    doc.setFont('helvetica', 'bold')
    doc.text(`R$ ${valorBasePago.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, marginLeft + 5 + cardWidth + 5, yPos + 26)

    // Valor Pago
    doc.setFillColor(236, 253, 245)
    doc.roundedRect(marginLeft + (cardWidth + 5) * 2, yPos + 8, cardWidth, 25, 3, 3, 'F')
    doc.setTextColor(16, 185, 129)
    doc.setFontSize(8)
    doc.text('Recebido evidenciado', marginLeft + 5 + (cardWidth + 5) * 2, yPos + 15)
    doc.setTextColor(0, 0, 0)
    doc.setFontSize(10)
    doc.setFont('helvetica', 'bold')
    doc.text(`R$ ${valorPago.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, marginLeft + 5 + (cardWidth + 5) * 2, yPos + 26)

    // Glosa
    doc.setFillColor(254, 242, 242)
    doc.roundedRect(marginLeft + (cardWidth + 5) * 3, yPos + 8, cardWidth, 25, 3, 3, 'F')
    doc.setTextColor(239, 68, 68)
    doc.setFontSize(8)
    doc.text('Glosa original', marginLeft + 5 + (cardWidth + 5) * 3, yPos + 15)
    doc.setTextColor(0, 0, 0)
    doc.setFontSize(10)
    doc.setFont('helvetica', 'bold')
    doc.text(`R$ ${glosaOriginal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, marginLeft + 5 + (cardWidth + 5) * 3, yPos + 26)

    yPos += 45

    // Tributos e Recursos
    doc.setFillColor(14, 165, 233, 0.05)
    doc.rect(marginLeft, yPos - 3, contentWidth, 45, 'F')

    doc.setTextColor(17, 24, 39)
    doc.setFontSize(11)
    doc.setFont('helvetica', 'bold')
    doc.text('Tributos e Recursos', marginLeft, yPos + 3)

    const smallCardWidth = (contentWidth / 3) - 5

    // Tributos
    doc.setFillColor(254, 243, 199)
    doc.roundedRect(marginLeft, yPos + 8, smallCardWidth, 25, 3, 3, 'F')
    doc.setTextColor(245, 158, 11)
    doc.setFontSize(8)
    doc.text('Tributos Retidos', marginLeft + 5, yPos + 15)
    doc.setTextColor(0, 0, 0)
    doc.setFontSize(10)
    doc.setFont('helvetica', 'bold')
    doc.text(`R$ ${totalTributos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, marginLeft + 5, yPos + 26)

    // Recurso Deferido
    doc.setFillColor(236, 253, 245)
    doc.roundedRect(marginLeft + smallCardWidth + 5, yPos + 8, smallCardWidth, 25, 3, 3, 'F')
    doc.setTextColor(16, 185, 129)
    doc.setFontSize(8)
    doc.text('Recurso Deferido (Pago)', marginLeft + 5 + smallCardWidth + 5, yPos + 15)
    doc.setTextColor(0, 0, 0)
    doc.setFontSize(10)
    doc.setFont('helvetica', 'bold')
    doc.text(`R$ ${totalRecursosDeferidos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, marginLeft + 5 + smallCardWidth + 5, yPos + 26)

    // Recurso Indeferido
    doc.setFillColor(254, 242, 242)
    doc.roundedRect(marginLeft + (smallCardWidth + 5) * 2, yPos + 8, smallCardWidth, 25, 3, 3, 'F')
    doc.setTextColor(239, 68, 68)
    doc.setFontSize(8)
    doc.text('Recurso Indeferido', marginLeft + 5 + (smallCardWidth + 5) * 2, yPos + 15)
    doc.setTextColor(0, 0, 0)
    doc.setFontSize(10)
    doc.setFont('helvetica', 'bold')
    doc.text(`R$ ${totalRecursosIndeferidos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, marginLeft + 5 + (smallCardWidth + 5) * 2, yPos + 26)

    yPos += 45

    // Saldo e Líquido
    doc.setFillColor(14, 165, 233, 0.05)
    doc.rect(marginLeft, yPos - 3, contentWidth, 35, 'F')

    doc.setTextColor(17, 24, 39)
    doc.setFontSize(11)
    doc.setFont('helvetica', 'bold')
    doc.text('Saldo e Valor Líquido', marginLeft, yPos + 3)

    const halfWidth = (contentWidth / 2) - 5

    // Saldo a Receber
    doc.setFillColor(254, 243, 199)
    doc.roundedRect(marginLeft, yPos + 8, halfWidth, 20, 3, 3, 'F')
    doc.setTextColor(245, 158, 11)
    doc.setFontSize(8)
    doc.text('Saldo a Receber', marginLeft + 5, yPos + 14)
    doc.setTextColor(0, 0, 0)
    doc.setFontSize(11)
    doc.setFont('helvetica', 'bold')
    doc.text(`R$ ${saldoReceber.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, marginLeft + 5, yPos + 23)

    // Valor Líquido
    doc.setFillColor(236, 253, 245)
    doc.roundedRect(marginLeft + halfWidth + 5, yPos + 8, halfWidth, 20, 3, 3, 'F')
    doc.setTextColor(16, 185, 129)
    doc.setFontSize(8)
    doc.text('Valor Líquido Recebido', marginLeft + 5 + halfWidth + 5, yPos + 14)
    doc.setTextColor(0, 0, 0)
    doc.setFontSize(11)
    doc.setFont('helvetica', 'bold')
    doc.text(`R$ ${valorLiquidoRecebido.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, marginLeft + 5 + halfWidth + 5, yPos + 23)

    yPos += 35

    // Pagamento evidenciado
    if (datasPagamentoReal.length > 0) {
      doc.setFillColor(236, 253, 245)
      doc.rect(marginLeft, yPos - 3, contentWidth, 12, 'F')
      doc.setTextColor(16, 185, 129)
      doc.setFontSize(8)
      doc.setFont('helvetica', 'bold')
      doc.text('Pagamento evidenciado', marginLeft, yPos + 3)

      yPos += 8
      doc.setFontSize(8)
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(0, 0, 0)
      doc.text(`Data(s): ${datasPagamentoReal.map(formatarData).join(' | ')}`, marginLeft + 5, yPos)
      yPos += 8
    }

    doc.save(`relatorio_conciliacao_${conciliacao.numero_lote}_${new Date().toISOString().split('T')[0]}.pdf`)
    notify.success('PDF exportado com sucesso!')

  } catch (error) {
    console.error('Erro ao exportar PDF:', error)
    notify.error('Erro ao exportar PDF')
  }
}

  // =============================================
  // MÉTRICAS FINANCEIRAS - FONTE ÚNICA
  // =============================================
  const resumoFinanceiro = calcularResumoFinanceiroConciliacao({
    conciliacao: conciliacao || {},
    recursos,
    glosas,
    guias,
  })

  const {
    valorCobrado,
    valorPago,
    totalTributos,
    detalhamentoTributos,
    glosaAtual: totalGlosas,
    glosaAceita: totalGlosasAceitas,
    glosaOriginal,
    totalRecursos,
    totalRecursosDeferidos,
    totalRecursosIndeferidos,
    totalRecursosEmAberto,
    valorBaseProducao: valorBasePago,
    valorPotencialReceber: valorBaseAjustado,
    valorLiquidoRecebido,
    saldoReceber,
    perdasDefinitivas,
    totalDescontos,
    taxaGlosa,
    taxaTributos,
    taxaRecursoDeferido,
    guiasComGlosa,
    historicoPagamentos,
    datasPagamentoReal,
  } = resumoFinanceiro

  const demonstrativosSolus = extrairDemonstrativosSolusConciliacao(conciliacao || {})
  const moeda = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

  const notaFiscal = conciliacao?.metadata?.nota_fiscal
  const notasFiscais = Array.isArray(conciliacao?.metadata?.notas_fiscais) && conciliacao.metadata.notas_fiscais.length
    ? conciliacao.metadata.notas_fiscais
    : (notaFiscal ? [notaFiscal] : [])
  const notaFiscalNumero = notaFiscal ? (typeof notaFiscal === 'string' ? notaFiscal : notaFiscal.numero) : null

  const categoriasAnexoConhecidas = new Set(['geral', 'pagamento', 'nota_fiscal', 'glosa', 'recurso', 'xml', 'xml_tiss_webservice', 'protocolo'])
  const categoriasAnexosExtras = [...new Set((anexos || []).map((item) => item.categoria || 'geral').filter((categoria) => !categoriasAnexoConhecidas.has(categoria)))]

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
    { id: 'recursos', label: `Itens de recurso (${recursos.length})`, icon: Scale },
    { id: 'guias', label: `Guias (${guias.length})`, icon: FileCode },
    { id: 'historico', label: 'Histórico / Logs', icon: Clock },
    { id: 'anexos', label: `Anexos (${anexos.length})`, icon: Paperclip }
  ]

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header com gradiente moderno */}
      <div className="bg-gradient-to-r from-sky-600 to-indigo-700 px-3 py-4 text-white sm:px-6 sm:py-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2 flex-wrap">
              <Link to="/conciliacao" className="p-1.5 hover:bg-white/20 rounded-xl transition">
                <ChevronLeft className="w-5 h-5" />
              </Link>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm">
                  <FileText className="w-5 h-5" />
                </div>
                <h1 className="text-2xl font-bold flex items-center gap-2"><ConciliacaoIcon className="h-7 w-7 shrink-0"/>{conciliacao.numero_lote || 'N/A'}</h1>
              </div>
              <StatusBadge
                status={conciliacao.status}
                valorPago={valorPago}
                valorInformado={conciliacao.valor_cobrado}
              />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-sky-100 sm:ml-14 sm:mt-0">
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

          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
            <div className="relative">
              <button
                onClick={() => setShowExportMenu(!showExportMenu)}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-white/20 px-2 py-2 text-sm font-medium backdrop-blur-sm transition hover:bg-white/30 sm:w-auto sm:px-4"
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
            <button onClick={handleCopyId} className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-white/20 px-2 py-2 text-sm font-medium backdrop-blur-sm transition hover:bg-white/30 sm:w-auto sm:px-4">
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copiado!' : 'Copiar ID'}
            </button>
          </div>
        </div>
      </div>

      <section aria-label="Atalhos da conciliação" className="border-b border-gray-100 bg-white px-3 py-3 sm:px-6">
        <ActionButtons inDetails conciliacao={conciliacao} profile={profile} user={user} onRefresh={carregarDados} />
      </section>

      {/* Cards de Resumo Rápido - COM RECURSOS */}
      <div className="border-b border-gray-100 bg-white px-3 py-3 sm:px-6 sm:py-4">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-6 xl:grid-cols-12">
          <InfoCard
            title="Valor Cobrado"
            value={`R$ ${valorCobrado.toLocaleString('pt-BR')}`}
            icon={DollarSign}
            color="blue"
            tooltip="Valor total faturado no lote (bruto)"
          />
          <InfoCard
            title="Produção Liberada Inicial"
            value={`R$ ${valorBasePago.toLocaleString('pt-BR')}`}
            icon={FileText}
            color="blue"
            subtitle={`${valorCobrado > 0 ? ((valorBasePago / valorCobrado) * 100).toFixed(1) : 0}% do cobrado`}
            tooltip="Produção inicialmente liberada: valor cobrado menos a glosa original"
          />
          <InfoCard
            title="Recebido Evidenciado"
            value={`R$ ${valorPago.toLocaleString('pt-BR')}`}
            icon={CheckCircle}
            color="green"
            tooltip="Valor bruto pago pela operadora (antes dos tributos)"
          />
          <InfoCard
            title="Glosa original"
            value={`R$ ${glosaOriginal.toLocaleString('pt-BR')}`}
            icon={AlertCircle}
            color="red"
            subtitle={`${taxaGlosa.toFixed(1)}% do cobrado`}
            tooltip="Valor originalmente glosado antes dos recursos e decisões"
          />
          <InfoCard
            title="Glosa atual"
            value={`R$ ${totalGlosas.toLocaleString('pt-BR')}`}
            icon={AlertCircle}
            color="red"
            tooltip="Glosa que permanece registrada no estado financeiro atual"
          />
          <InfoCard
            title="Glosa Aceita"
            value={`R$ ${totalGlosasAceitas.toLocaleString('pt-BR')}`}
            icon={CheckCircle}
            color="orange"
            tooltip="Parcela da glosa aceita pelo prestador sem apresentação de recurso"
          />
          <InfoCard
            title="Tributos Retidos"
            value={`R$ ${totalTributos.toLocaleString('pt-BR')}`}
            icon={Receipt}
            color="red"
            subtitle={`${taxaTributos.toFixed(1)}% do recebido`}
            tooltip="Valor total de tributos/retenções descontados do pagamento evidenciado"
          />
          <InfoCard
            title="Recurso Solic."
            value={`R$ ${totalRecursos.toLocaleString('pt-BR')}`}
            icon={Scale}
            color="purple"
            tooltip="Valor total solicitado em recursos"
          />
          <InfoCard
            title="Recurso Defer."
            value={`R$ ${totalRecursosDeferidos.toLocaleString('pt-BR')}`}
            icon={CheckCircle}
            color="green"
            subtitle={`${taxaRecursoDeferido.toFixed(1)}%`}
            tooltip="Valor de recurso efetivamente pago em demonstrativo TISS"
          />
          <InfoCard
            title="Recurso Indefer."
            value={`R$ ${totalRecursosIndeferidos.toLocaleString('pt-BR')}`}
            icon={XCircle}
            color="red"
            tooltip="Valor indeferido nos recursos"
          />
          <InfoCard
            title="Valor Líquido"
            value={`R$ ${valorLiquidoRecebido.toLocaleString('pt-BR')}`}
            icon={Wallet}
            color="purple"
            tooltip="Valor líquido recebido (recebido evidenciado - tributos)"
          />
          <InfoCard
            title="Saldo a Receber"
            value={`R$ ${saldoReceber.toLocaleString('pt-BR')}`}
            icon={Clock}
            color="orange"
            tooltip="Valor bruto que ainda pode entrar no caixa; tributos não reduzem este saldo"
          />
          <InfoCard
            title="Guias"
            value={guias.length.toString()}
            icon={FileCode}
            color="blue"
            subtitle={`${guiasComGlosa} com glosa`}
          />
        </div>
      </div>

      {/* Tabs Modernas */}
      <div className="border-b border-gray-100 bg-white px-3 pt-3 sm:px-6 sm:pt-4">
        <nav className="flex gap-1 overflow-x-auto pb-1 overscroll-x-contain">
          {tabs.map((tab) => {
            const Icon = tab.icon
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-t-xl px-3 py-2.5 text-sm font-medium transition-all sm:gap-2 sm:px-5 sm:py-3 ${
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
      <div className="p-3 sm:p-6">
        <div className="space-y-4 sm:space-y-5">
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
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
                      <div><p className="text-xs text-gray-500 uppercase tracking-wide">Protocolo</p><p className="font-medium text-gray-900 mt-1">{conciliacao.protocolo || 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500 uppercase tracking-wide">Competência</p><p className="font-medium text-gray-900 mt-1">{conciliacao.data_competencia ? formatarCompetencia(conciliacao.data_competencia) : 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500 uppercase tracking-wide">Apresentação</p><p className="font-medium text-gray-900 mt-1">{conciliacao.data_processamento ? formatarData(conciliacao.data_processamento) : 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500 uppercase tracking-wide">Previsão Pagamento</p><p className="font-medium text-gray-900 mt-1">{conciliacao.data_pagamento ? formatarData(conciliacao.data_pagamento) : 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500 uppercase tracking-wide">Criado em</p><p className="font-medium text-gray-900 mt-1">{formatarData(conciliacao.created_at)}</p></div>
                      <div><p className="text-xs text-gray-500 uppercase tracking-wide">Atualizado</p><p className="font-medium text-gray-900 mt-1">{formatarData(conciliacao.updated_at)}</p></div>
                    </div>

                    {datasPagamentoReal.length > 0 && (
                      <div className="mt-4 pt-4 border-t border-gray-100">
                        <p className="text-xs text-gray-500 uppercase tracking-wide mb-2">Pagamento evidenciado</p>
                        <div className="bg-emerald-50 p-4 rounded-xl">
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                              <p className="text-xs text-gray-500">Data(s) reais de pagamento</p>
                              <p className="font-medium text-gray-900 mt-1">
                                {datasPagamentoReal.map((data, i) => (
                                  <span key={`${data}-${i}`} className="mb-1 mr-1 inline-block rounded bg-white px-2 py-0.5 text-sm">
                                    {formatarData(data)}
                                  </span>
                                ))}
                              </p>
                            </div>
                            <div>
                              <p className="text-xs text-gray-500">Recebido evidenciado</p>
                              <p className="font-bold text-emerald-600 mt-1">
                                R$ {valorPago.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                              </p>
                            </div>
                          </div>
                          {totalTributos > 0 && (
                            <div className="mt-2 flex justify-between border-t border-emerald-200 pt-2">
                              <span className="text-xs text-gray-500">Tributos Retidos</span>
                              <span className="text-xs font-medium text-red-600">
                                - R$ {totalTributos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {conciliacao.observacoes && (
                      <div className="mt-5 border-t border-gray-100 pt-4">
                        <HistoricoObservacoes
                          observacoes={conciliacao.observacoes}
                          compacto
                          onAbrirCompleto={() => setActiveTab('historico')}
                        />
                      </div>
                    )}
                  </div>
                </div>

                <TimelineConciliacao conciliacao={{ ...conciliacao, recursos }} />

                {/* Unidade */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
                  <div className="px-5 py-4 border-b bg-gradient-to-r from-gray-50 to-white rounded-t-2xl">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-emerald-600" />
                      Unidade
                    </h2>
                  </div>
                  <div className="p-5">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
                      <div><p className="text-xs text-gray-500 uppercase tracking-wide">Nome</p><p className="font-medium text-gray-900 mt-1">{conciliacao.unidades?.nome || 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500 uppercase tracking-wide">CNPJ</p><p className="font-mono text-sm text-gray-900 mt-1">{conciliacao.unidades?.cnpj || 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500 uppercase tracking-wide">Cidade/UF</p><p className="font-medium text-gray-900 mt-1">{conciliacao.unidades?.cidade}/{conciliacao.unidades?.uf}</p></div>
                      <div><p className="text-xs text-gray-500 uppercase tracking-wide">Telefone</p><p className="font-medium text-gray-900 mt-1">{conciliacao.unidades?.telefone || 'N/A'}</p></div>
                      <div className="sm:col-span-2"><p className="text-xs text-gray-500 uppercase tracking-wide">Email</p><p className="font-medium text-gray-900 mt-1">{conciliacao.unidades?.email || 'N/A'}</p></div>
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
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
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
                    {notasFiscais.length > 0 ? (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2">
                          <span className="text-sm font-medium text-amber-900">Notas fiscais vinculadas</span>
                          <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">{notasFiscais.length}</span>
                        </div>
                        {notasFiscais.map((nota, index) => {
                          const nf = typeof nota === 'string' ? { numero: nota } : (nota || {})
                          const numero = nf.numero || nf.nota_fiscal || 'N/A'
                          const valor = Number(nf.valor_total || 0)
                          return (
                            <div key={`nota-fiscal-${index}-${numero}`} className="rounded-xl border border-gray-200 p-4">
                              <div className="mb-3 flex items-center justify-between gap-3">
                                <h3 className="text-sm font-semibold text-gray-900">Nota fiscal {index + 1}</h3>
                                <span className="rounded-lg bg-gray-100 px-2 py-1 text-xs font-medium text-gray-700">Nº {numero}</span>
                              </div>
                              <div className="space-y-3">
                                <div className="flex justify-between gap-3">
                                  <span className="text-xs text-gray-500">Número</span>
                                  <span className="text-right text-sm font-medium text-gray-900">{numero}</span>
                                </div>
                                {nf.data_emissao && (
                                  <div className="flex justify-between gap-3">
                                    <span className="text-xs text-gray-500">Data Emissão</span>
                                    <span className="text-right text-sm text-gray-900">{formatarData(nf.data_emissao)}</span>
                                  </div>
                                )}
                                {nf.valor_total !== undefined && nf.valor_total !== null && nf.valor_total !== '' && (
                                  <div className="flex justify-between gap-3">
                                    <span className="text-xs text-gray-500">Valor Total</span>
                                    <span className="text-right text-sm font-semibold text-emerald-600">{moeda(valor)}</span>
                                  </div>
                                )}
                                {nf.codigo_verificacao && (
                                  <div className="flex justify-between gap-3">
                                    <span className="text-xs text-gray-500">Código Verificação</span>
                                    <span className="break-all text-right font-mono text-sm text-gray-900">{nf.codigo_verificacao}</span>
                                  </div>
                                )}
                                {nf.url_arquivo && (
                                  <button
                                    type="button"
                                    onClick={() => abrirAnexoPrivado(nf.url_arquivo).catch((error) => { console.error('Erro ao abrir nota fiscal:', error); void swalInfo('Aviso', 'Não foi possível abrir a nota fiscal.') })}
                                    className="mt-1 inline-flex items-center gap-2 rounded-xl bg-sky-50 px-4 py-2 text-sm font-medium text-sky-700 transition hover:bg-sky-100"
                                  >
                                    <ExternalLink className="w-4 h-4" />
                                    Visualizar anexo da NF {numero}
                                  </button>
                                )}
                              </div>
                            </div>
                          )
                        })}
                        {notasFiscais.some((nota) => Number((typeof nota === 'string' ? 0 : nota?.valor_total) || 0) > 0) && (
                          <div className="flex justify-between border-t pt-3 text-sm font-semibold">
                            <span className="text-gray-600">Total das notas fiscais</span>
                            <span className="text-emerald-700">{moeda(notasFiscais.reduce((total, nota) => total + Number((typeof nota === 'string' ? 0 : nota?.valor_total) || 0), 0))}</span>
                          </div>
                        )}
                        {notaFiscalNumero && (
                          <PreNotasAssociadas
                            conciliacaoId={id}
                            convenioId={conciliacao.convenio_id}
                            tenantId={conciliacao.tenant_id}
                            notaFiscalNumero={notaFiscalNumero}
                            onNavigate={navigate}
                          />
                        )}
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

          {/* Tab Valores - COM RECURSOS */}
          {activeTab === 'valores' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 space-y-5">
                {demonstrativosSolus.aplicavel && demonstrativosSolus.regra?.minimo > 0 && (
                  <div className="space-y-4">
                    <div className="overflow-hidden rounded-2xl border border-violet-200 bg-white shadow-sm">
                      <div className="border-b border-violet-100 bg-violet-50 px-5 py-4">
                        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <h2 className="flex items-center gap-2 font-semibold text-gray-900">
                              <Shield className="h-4 w-4 text-violet-600" />
                              Faturamento mínimo contratual
                            </h2>
                            <p className="mt-1 text-xs text-gray-500">Regra do convênio usada para calcular o complemento. Não substitui os valores reais dos demonstrativos.</p>
                          </div>
                          <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-semibold text-violet-700">Regra contratual</span>
                        </div>
                      </div>
                      <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-5">
                        <div className="rounded-xl bg-violet-50 p-4">
                          <p className="text-xs text-violet-700">Mínimo mensal</p>
                          <p className="mt-1 text-lg font-bold text-violet-900">{moeda(demonstrativosSolus.regra.minimo)}</p>
                        </div>
                        <div className="rounded-xl bg-sky-50 p-4">
                          <p className="text-xs text-sky-700">Base elegível ao mínimo</p>
                          <p className="mt-1 text-lg font-bold text-sky-900">{moeda(demonstrativosSolus.regra.baseElegivelMinimo)}</p>
                        </div>
                        <div className="rounded-xl bg-amber-50 p-4">
                          <p className="text-xs text-amber-700">ATS fora do mínimo</p>
                          <p className="mt-1 text-lg font-bold text-amber-900">{moeda(demonstrativosSolus.regra.valorForaMinimo)}</p>
                          {demonstrativosSolus.regra.procedimentosForaMinimo.length > 0 && (
                            <p className="mt-1 break-words font-mono text-[10px] text-amber-700">
                              {demonstrativosSolus.regra.procedimentosForaMinimo.join(' · ')}
                            </p>
                          )}
                        </div>
                        <div className="rounded-xl bg-indigo-50 p-4">
                          <p className="text-xs text-indigo-700">Complemento do mínimo</p>
                          <p className="mt-1 text-lg font-bold text-indigo-900">{moeda(demonstrativosSolus.regra.complementoInformado || demonstrativosSolus.regra.complementoCalculado)}</p>
                        </div>
                        <div className="rounded-xl bg-emerald-50 p-4">
                          <p className="text-xs text-emerald-700">Previsão contratual após glosa</p>
                          <p className="mt-1 text-lg font-bold text-emerald-900">{moeda(demonstrativosSolus.regra.valorPrevistoContratual)}</p>
                        </div>
                      </div>
                    </div>

                    <div className="overflow-hidden rounded-2xl border border-sky-200 bg-white shadow-sm">
                      <div className="border-b border-sky-100 bg-sky-50 px-5 py-4">
                        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <h2 className="flex items-center gap-2 font-semibold text-gray-900">
                              <Receipt className="h-4 w-4 text-sky-600" />
                              Valores reais dos demonstrativos
                            </h2>
                            <p className="mt-1 text-xs text-gray-500">Informação documental original dos PDFs, exibida separadamente da regra de faturamento mínimo.</p>
                          </div>
                          <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-700">Fonte: demonstrativo</span>
                        </div>
                      </div>

                      <div className="space-y-4 p-5">
                        {[demonstrativosSolus.producao, demonstrativosSolus.complemento].filter(Boolean).map((demo) => (
                          <div key={demo.titulo} className="rounded-xl border border-gray-200 bg-gray-50/50 p-4">
                            <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                              <div>
                                <h3 className="text-sm font-semibold text-gray-900">{demo.titulo}</h3>
                                {demo.arquivo && <p className="mt-0.5 text-xs text-gray-500">{demo.arquivo}</p>}
                              </div>
                              {demo.quantidadeAtendimentos > 0 && (
                                <span className="text-xs font-medium text-gray-500">{demo.quantidadeAtendimentos.toLocaleString('pt-BR')} atendimento(s)</span>
                              )}
                            </div>
                            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                              <div><p className="text-[11px] text-gray-500">Créditos / produção</p><p className="font-semibold text-gray-900">{moeda(demo.creditos)}</p></div>
                              <div><p className="text-[11px] text-gray-500">Glosas</p><p className="font-semibold text-rose-600">{moeda(demo.glosas)}</p></div>
                              <div><p className="text-[11px] text-gray-500">Total após glosa</p><p className="font-semibold text-gray-900">{moeda(demo.totalAposGlosas)}</p></div>
                              <div><p className="text-[11px] text-gray-500">Tributos</p><p className="font-semibold text-amber-700">{moeda(demo.totalTributos)}</p></div>
                              <div><p className="text-[11px] text-gray-500">Débitos</p><p className="font-semibold text-red-600">{moeda(demo.debitos)}</p></div>
                              <div><p className="text-[11px] text-gray-500">Líquido</p><p className="font-semibold text-emerald-700">{moeda(demo.liquido)}</p></div>
                            </div>
                            {demo.totalTributos > 0 && (
                              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 border-t border-gray-200 pt-3 text-xs text-gray-600 sm:grid-cols-3 lg:grid-cols-6">
                                <span>IRRF: <strong>{moeda(demo.tributos.irrf)}</strong></span>
                                <span>CSLL: <strong>{moeda(demo.tributos.csll)}</strong></span>
                                <span>PIS: <strong>{moeda(demo.tributos.pis)}</strong></span>
                                <span>COFINS: <strong>{moeda(demo.tributos.cofins)}</strong></span>
                                <span>ISS: <strong>{moeda(demo.tributos.iss)}</strong></span>
                                <span>INSS: <strong>{moeda(demo.tributos.inss)}</strong></span>
                              </div>
                            )}
                          </div>
                        ))}

                        <div className="rounded-xl border-2 border-sky-200 bg-sky-50 p-4">
                          <h3 className="mb-3 text-sm font-semibold text-sky-900">Consolidado real dos demonstrativos</h3>
                          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                            <div><p className="text-[11px] text-sky-700">Créditos</p><p className="font-bold text-sky-950">{moeda(demonstrativosSolus.consolidado.creditos)}</p></div>
                            <div><p className="text-[11px] text-sky-700">Glosas</p><p className="font-bold text-rose-700">{moeda(demonstrativosSolus.consolidado.glosas)}</p></div>
                            <div><p className="text-[11px] text-sky-700">Total após glosa</p><p className="font-bold text-sky-950">{moeda(demonstrativosSolus.consolidado.totalAposGlosas)}</p></div>
                            <div><p className="text-[11px] text-sky-700">Tributos previstos</p><p className="font-bold text-amber-800">{moeda(demonstrativosSolus.consolidado.tributos)}</p></div>
                            <div><p className="text-[11px] text-sky-700">Débitos</p><p className="font-bold text-red-700">{moeda(demonstrativosSolus.consolidado.debitos)}</p></div>
                            <div><p className="text-[11px] text-sky-700">Líquido previsto</p><p className="font-bold text-emerald-800">{moeda(demonstrativosSolus.consolidado.liquido)}</p></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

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
                        <div>
                          <p className="text-xs text-gray-500">Valor Cobrado</p>
                          <p className="text-xl font-bold text-gray-900">
                            R$ {valorCobrado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Produção liberada inicial</p>
                          <p className="text-xl font-bold text-blue-600">
                            R$ {valorBasePago.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </p>
                          <p className="text-xs text-gray-400">Cobrado - glosa original</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Recebido evidenciado</p>
                          <p className="text-xl font-bold text-emerald-600">
                            R$ {valorPago.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Tributos Retidos</p>
                          <p className="text-xl font-bold text-red-600">
                            R$ {totalTributos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Glosa original</p>
                          <p className="text-xl font-bold text-rose-600">
                            R$ {glosaOriginal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Glosa atual</p>
                          <p className="text-xl font-bold text-rose-500">
                            R$ {totalGlosas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Potencialmente recuperável</p>
                          <p className="text-xl font-bold text-indigo-600">
                            R$ {valorBaseAjustado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </p>
                          <p className="text-xs text-gray-400">Cobrado - perdas definitivas</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Saldo a Receber</p>
                          <p className="text-xl font-bold text-amber-600">
                            R$ {saldoReceber.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </p>
                          <p className="text-xs text-gray-400">Potencial - recebido evidenciado</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Valor Líquido Recebido</p>
                          <p className="text-xl font-bold text-emerald-700">
                            R$ {valorLiquidoRecebido.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </p>
                          <p className="text-xs text-gray-400">Recebido - tributos</p>
                        </div>
                      </div>
                    </div>

                    {totalTributos > 0 && (
                      <div className="mb-5 overflow-hidden rounded-xl border border-amber-200 bg-amber-50/50">
                        <div className="flex flex-col gap-2 border-b border-amber-100 bg-white/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                              <Receipt className="h-4 w-4 text-amber-600" />
                              Tributos por tipo
                            </h3>
                            <p className="mt-1 text-xs text-gray-500">
                              O detalhamento fecha com o total financeiro de tributos considerado na conciliação.
                            </p>
                          </div>
                          <div className="text-left sm:text-right">
                            <p className="text-[11px] uppercase tracking-wide text-gray-400">Total considerado</p>
                            <p className="text-lg font-bold text-amber-700">
                              R$ {detalhamentoTributos.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-3 lg:grid-cols-6">
                          {detalhamentoTributos.itens.map((item) => {
                            const percentual = detalhamentoTributos.total > 0
                              ? (item.valor / detalhamentoTributos.total) * 100
                              : 0
                            return (
                              <div key={item.natureza} className="rounded-lg border border-amber-100 bg-white p-3">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-gray-700">{item.label}</span>
                                  <span className="text-[10px] text-gray-400">TISS {item.codigo}</span>
                                </div>
                                <p className="mt-1 text-base font-bold text-gray-900">
                                  R$ {item.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                </p>
                                <p className="mt-0.5 text-[10px] text-gray-400" title={item.descricao}>
                                  {percentual.toFixed(1)}% dos tributos
                                </p>
                              </div>
                            )
                          })}
                        </div>

                        <div className="flex flex-col gap-2 border-t border-amber-100 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between">
                          <div className="text-gray-500">
                            {detalhamentoTributos.fonte === 'colunas_conciliacao'
                              ? 'Fonte: detalhamento tributário persistido na conciliação.'
                              : detalhamentoTributos.fonte === 'demonstrativos_tiss_rateados'
                                ? 'Fonte: códigos tributários dos demonstrativos TISS, reconciliados ao total financeiro.'
                                : detalhamentoTributos.fonte === 'colunas_conciliacao_parcial'
                                  ? 'Fonte: detalhamento parcial persistido; a diferença permanece como não detalhada.'
                                  : 'Fonte: total financeiro sem composição tributária identificável.'}
                          </div>
                          <div className="flex flex-wrap gap-3">
                            <span className="font-medium text-gray-600">
                              Detalhado: R$ {detalhamentoTributos.somaDetalhada.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </span>
                            {detalhamentoTributos.naoDetalhado > 0 && (
                              <span className="font-medium text-amber-700">
                                Não detalhado: R$ {detalhamentoTributos.naoDetalhado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="space-y-4">
                      <ProgressBar
                        value={valorPago + perdasDefinitivas}
                        max={valorCobrado || 1}
                        color="green"
                        label="Recebido + perdas definitivas"
                      />
                      <ProgressBar
                        value={valorPago}
                        max={valorCobrado || 1}
                        color="green"
                        label="Percentual recebido (bruto)"
                      />
                      <ProgressBar
                        value={glosaOriginal}
                        max={valorCobrado || 1}
                        color="red"
                        label="Percentual de glosa original"
                      />
                      <ProgressBar
                        value={totalRecursosDeferidos}
                        max={totalRecursos || 1}
                        color="green"
                        label="Percentual de Recursos Deferidos"
                      />
                      <ProgressBar
                        value={totalRecursosIndeferidos}
                        max={totalRecursos || 1}
                        color="red"
                        label="Percentual de Recursos Indeferidos"
                      />
                      <ProgressBar
                        value={totalTributos}
                        max={valorPago || 1}
                        color="red"
                        label="Percentual Tributos Retidos (sobre o recebido)"
                      />
                      <ProgressBar
                        value={valorLiquidoRecebido}
                        max={valorPago || 1}
                        color="purple"
                        label="Percentual líquido do recebido"
                      />
                    </div>

                    {/* Recursos */}
                    <div className="mt-6 pt-5 border-t border-gray-100">
                      <h3 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                        <Scale className="w-4 h-4 text-purple-600" />
                        Recursos
                      </h3>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                          <p className="text-xs text-gray-500">Total Solicitado</p>
                          <p className="text-xl font-bold text-purple-600">
                            R$ {totalRecursos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </p>
                        </div>
                        <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-100">
                          <p className="text-xs text-gray-500">Deferido (pago)</p>
                          <p className="text-xl font-bold text-emerald-600">
                            R$ {totalRecursosDeferidos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </p>
                        </div>
                        <div className="bg-rose-50 p-4 rounded-xl border border-rose-100">
                          <p className="text-xs text-gray-500">Indeferido</p>
                          <p className="text-xl font-bold text-rose-600">
                            R$ {totalRecursosIndeferidos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </p>
                        </div>
                        <div className="bg-amber-50 p-4 rounded-xl border border-amber-100">
                          <p className="text-xs text-gray-500">Em Aberto</p>
                          <p className="text-xl font-bold text-amber-600">
                            R$ {totalRecursosEmAberto.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 grid grid-cols-1 gap-3 border-t border-gray-100 pt-5 sm:grid-cols-2 sm:gap-4">
                      <div className="bg-red-50 p-4 rounded-xl">
                        <p className="text-xs text-gray-500">Perdas definitivas + tributos</p>
                        <p className="text-xl font-bold text-red-600">
                          R$ {totalDescontos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </p>
                        <p className="text-xs text-gray-400 mt-1">Glosa aceita + recurso indeferido + tributos</p>
                      </div>
                      <div className="bg-emerald-50 p-4 rounded-xl">
                        <p className="text-xs text-gray-500">Valor Líquido Recebido</p>
                        <p className="text-xl font-bold text-emerald-600">
                          R$ {valorLiquidoRecebido.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </p>
                        <p className="text-xs text-gray-400 mt-1">Pago - Tributos</p>
                      </div>
                    </div>

                    {/* Saldo a Receber Bruto */}
                    <div className="mt-4 bg-gradient-to-r from-amber-50 to-orange-50 rounded-xl p-4 border border-amber-200">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="text-xs text-gray-500">Saldo a Receber (Bruto)</p>
                          <p className="text-xs text-gray-400">Cobrado - recebido - glosa aceita - recurso indeferido</p>
                        </div>
                        <p className="text-2xl font-bold text-amber-700">
                          R$ {saldoReceber.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </p>
                      </div>
                    </div>

                    {/* Histórico de Pagamentos */}
                    {historicoPagamentos.length > 0 && (
                      <div className="mt-6 pt-5 border-t border-gray-100">
                        <h3 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                          <Clock className="w-4 h-4 text-gray-500" />
                          Histórico de Pagamentos
                        </h3>
                        <div className="space-y-2 max-h-64 overflow-y-auto">
                          {historicoPagamentos.map((item, idx) => {
                            const pago = item.valor_pago || 0
                            const tributos = item.valor_tributos || 0
                            const liquido = pago - tributos

                            return (
                              <div key={idx} className="flex flex-col gap-2 rounded-lg border border-gray-100 bg-gray-50 p-3 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                  <p className="text-sm font-medium text-gray-900">
                                    {item.data_pagamento ? formatarData(item.data_pagamento) : 'N/A'}
                                  </p>
                                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-500">
                                    {item.numero_demonstrativo && <span>Demonstrativo: {item.numero_demonstrativo}</span>}
                                    {item.categoria_pagamento && <span>{item.categoria_pagamento === 'recurso' ? 'Recebimento de recurso' : 'Recebimento de produção'}</span>}
                                  </div>
                                  {item.arquivo && (
                                    <p className="mt-1 text-xs text-gray-400">Arquivo: {item.arquivo}</p>
                                  )}
                                </div>
                                <div className="text-right">
                                  <p className="font-bold text-emerald-600 text-sm">
                                    R$ {pago.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                  </p>
                                  {(item.valor_glosa || 0) > 0 && (
                                    <p className="text-xs text-rose-500">Glosa: - R$ {item.valor_glosa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                                  )}
                                  {(item.valor_tributos || 0) > 0 && (
                                    <p className="text-xs text-red-500">Tributos: - R$ {item.valor_tributos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                                  )}
                                  <p className="text-xs text-purple-600 font-medium">
                                    Líquido: R$ {liquido.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                  </p>
                                  {item.status && (
                                    <StatusBadge status={item.status} className="text-xs mt-1" />
                                  )}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}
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
                  <div className="flex flex-col gap-3 rounded-t-2xl border-b bg-gradient-to-r from-gray-50 to-white px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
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
                      glosas.map((glosa) => {
                        const recursosRelacionados = recursos.filter((recurso) => (
                          recurso.glosa_id === glosa.id
                          || recurso.metadata?.glosa_origem_id === glosa.id
                          || (glosa.guia_tiss_id && recurso.guia_tiss_id === glosa.guia_tiss_id)
                        ))
                        const recursado = recursosRelacionados.reduce((sum, recurso) => sum + (Number(recurso.valor_solicitado) || 0), 0)
                        const indeferido = recursosRelacionados.reduce((sum, recurso) => sum + (Number(recurso.valor_indeferido ?? recurso.metadata?.valor_indeferido) || 0), 0)
                        const guiaRelacionada = guias.find((guia) => guia.id === glosa.guia_tiss_id)
                        const deferidoPago = Number(guiaRelacionada?.valor_recurso_deferido) || 0
                        const emAberto = Math.max(0, recursado - deferidoPago - indeferido)
                        const statusEfetivo = recursosRelacionados.length === 0
                          ? glosa.status
                          : emAberto > 0
                            ? 'em_analise'
                            : deferidoPago > 0 && indeferido > 0
                              ? 'parcialmente_deferido'
                              : deferidoPago > 0
                                ? 'deferido'
                                : indeferido > 0
                                  ? 'indeferido'
                                  : glosa.status

                        return (
                          <div key={glosa.id} className="p-4 hover:bg-gray-50 transition">
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                              <div className="flex-1">
                                <p className="font-medium text-gray-900">{glosa.descricao}</p>
                                <p className="text-xs text-gray-500 mt-1">Código: {glosa.codigo_glosa}</p>
                                {glosa.motivo && <p className="text-sm text-gray-600 mt-2 bg-gray-50 p-2 rounded-lg">{glosa.motivo}</p>}
                                <div className="mt-3 flex flex-wrap items-center gap-2 sm:gap-3">
                                  <StatusBadge status={statusEfetivo} />
                                  <span className="text-xs text-gray-400">{glosa.data_identificacao ? formatarData(glosa.data_identificacao) : 'N/A'}</span>
                                  {recursosRelacionados.length > 0 && (
                                    <span className="rounded-full bg-purple-100 px-2 py-0.5 text-xs text-purple-700">
                                      Recursada: R$ {recursado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                    </span>
                                  )}
                                </div>
                                {recursosRelacionados.length > 0 && (
                                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                                    {deferidoPago > 0 && <span className="rounded-lg bg-emerald-50 px-2 py-1 text-emerald-700">Deferido pago: R$ {deferidoPago.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>}
                                    {indeferido > 0 && <span className="rounded-lg bg-rose-50 px-2 py-1 text-rose-700">Indeferido: R$ {indeferido.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>}
                                    {emAberto > 0 && <span className="rounded-lg bg-amber-50 px-2 py-1 text-amber-700">Em aberto: R$ {emAberto.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>}
                                  </div>
                                )}
                              </div>
                              <p className="text-lg font-bold text-rose-600">R$ {(Number(glosa.valor) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>
                  {glosas.length > 0 && (
                    <div className="space-y-2 rounded-b-2xl border-t bg-gray-50 px-5 py-4">
                      <div className="flex justify-between gap-3">
                        <span className="font-medium text-gray-700">Glosa original consolidada</span>
                        <span className="font-bold text-rose-600">R$ {glosaOriginal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span className="font-medium text-gray-700">Glosa atual</span>
                        <span className="font-bold text-rose-500">R$ {totalGlosas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                      </div>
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
                  <div className="flex flex-col gap-3 rounded-t-2xl border-b bg-gradient-to-r from-gray-50 to-white px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                      <Scale className="w-4 h-4 text-purple-600" />
                      Itens de recurso ({recursos.length})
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
                            <p className="font-medium text-gray-900">
                              {recurso.glosas?.descricao || recurso.metadata?.descricao_procedimento || (recurso.metadata?.numero_guia_origem ? `Guia ${recurso.metadata.numero_guia_origem}` : 'Recurso')}
                            </p>
                            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-500">
                              <span>Protocolo: {recurso.numero_protocolo || recurso.metadata?.protocolo_resposta_recurso || 'N/A'}</span>
                              {recurso.metadata?.numero_guia_origem && <span>Guia: {recurso.metadata.numero_guia_origem}</span>}
                              {recurso.metadata?.codigo_procedimento && <span>Proc.: {recurso.metadata.codigo_procedimento}</span>}
                            </div>
                          </div>
                          <div className="bg-gray-50 p-3 rounded-xl mb-3">
                            <p className="text-sm text-gray-600">{recurso.justificativa || 'Sem justificativa do prestador'}</p>
                            {(recurso.parecer || recurso.metadata?.justificativa_operadora) && (
                              <div className="mt-2 border-t border-gray-200 pt-2">
                                <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">Retorno da operadora</p>
                                <p className="mt-1 text-sm text-gray-700">{recurso.parecer || recurso.metadata?.justificativa_operadora}</p>
                              </div>
                            )}
                          </div>
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                              <StatusBadge status={recurso.status} />
                              <span className="text-xs text-gray-400">{recurso.data_abertura ? formatarData(recurso.data_abertura) : 'N/A'}</span>
                            </div>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-right sm:grid-cols-1">
                              <div>
                                <p className="text-xs text-gray-500">Solicitado</p>
                                <p className="font-bold text-purple-600">R$ {(Number(recurso.valor_solicitado) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                              </div>
                              {(Number(recurso.valor_indeferido ?? recurso.metadata?.valor_indeferido) || 0) > 0 && (
                                <div>
                                  <p className="text-xs text-gray-500">Indeferido</p>
                                  <p className="font-bold text-rose-600">R$ {(Number(recurso.valor_indeferido ?? recurso.metadata?.valor_indeferido) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                                </div>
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
                        <span className="font-medium text-gray-700">Total Deferido (pago)</span>
                        <span className="font-bold text-emerald-600">R$ {totalRecursosDeferidos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-medium text-gray-700">Total Indeferido</span>
                        <span className="font-bold text-rose-600">R$ {totalRecursosIndeferidos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-medium text-gray-700">Em Aberto</span>
                        <span className="font-bold text-amber-600">R$ {totalRecursosEmAberto.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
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
              <div className="overflow-x-auto overscroll-x-contain">
                <table className="w-full min-w-[860px]">
                  <thead className="bg-gray-50 border-b border-gray-100">
                    <tr>
                      <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Guia</th>
                      <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Senha</th>
                      <th className="text-right py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Valor Info.</th>
                      <th className="text-right py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Valor Pago</th>
                      <th className="text-right py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Valor Glosa</th>
                      <th className="text-right py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Tributos</th>
                      <th className="text-center py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {guias.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-12 text-gray-500">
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
                            <span className={guia.valor_tributos > 0 ? 'text-red-600 font-medium' : 'text-gray-900'}>
                              R$ {(guia.valor_tributos || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </span>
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

          {/* Tab Histórico / Logs */}
          {activeTab === 'historico' && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-5 py-4 border-b bg-gradient-to-r from-gray-50 to-white">
                <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-sky-600" />
                  Histórico operacional e logs
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  Eventos extraídos das observações originais. O conteúdo bruto permanece disponível para auditoria.
                </p>
              </div>
              <div className="p-4 sm:p-5">
                {conciliacao.observacoes ? (
                  <HistoricoObservacoes observacoes={conciliacao.observacoes} />
                ) : (
                  <div className="rounded-xl border border-dashed border-gray-200 p-10 text-center text-sm text-gray-500">
                    Nenhuma observação ou log registrado nesta conciliação.
                  </div>
                )}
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
              <SecaoAnexos titulo="Retornos TISS / XML do Webservice" categoria="xml" categorias={['xml', 'xml_tiss_webservice']} anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
              <SecaoAnexos titulo="Protocolos de Envio" categoria="protocolo" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
              {categoriasAnexosExtras.length > 0 && (
                <SecaoAnexos titulo="Outros documentos" categoria={categoriasAnexosExtras[0]} categorias={categoriasAnexosExtras} anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} permitirUpload={false} />
              )}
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
