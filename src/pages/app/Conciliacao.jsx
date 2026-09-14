import { swalConfirmText, swalPromptText } from '../../lib/swal'
// src/pages/app/Conciliacao.jsx
import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import * as XLSX from 'xlsx'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import {  
  FileText, Search, Filter, ChevronDown, ChevronRight, ChevronUp,
  Eye, Edit, Trash2, Download, CheckCircle, Clock,
  AlertCircle, DollarSign, Calendar, X,
  ChevronLeft, ChevronRight as ChevronRightIcon, RefreshCw,
  Plus, FileWarning, Check, Receipt, Hash, List, PieChart,
  FileCode, Upload, RefreshCw as RecursosIcon, HelpCircle,
  TrendingUp, TrendingDown, Grid, LayoutGrid, AlertTriangle,
  Info, Bell, Columns, Layout, Archive, Loader,
  Lightbulb, Sparkles, Shield, Zap, Save, FilterX,
  Keyboard, Users, GitBranch, Thermometer, History,
  Bookmark, Sliders, Building2, GitMerge
} from 'lucide-react'

// =============================================
// FUNÇÃO AUXILIAR: formatar data sem fuso horário
// =============================================
const formatarDataLocal = (dataString) => {
  if (!dataString) return '-'
  if (typeof dataString === 'string' && dataString.match(/^\d{4}-\d{2}-\d{2}/)) {
    const [ano, mes, dia] = dataString.split('T')[0].split('-')
    return `${dia}/${mes}/${ano}`
  }
  try {
    const data = new Date(dataString)
    if (isNaN(data.getTime())) return '-'
    return data.toLocaleDateString('pt-BR')
  } catch {
    return '-'
  }
}

// =============================================
// FUNÇÕES AUXILIARES: Verificar Nota e Protocolo
// =============================================
const temNotaFiscal = (conciliacao) => {
  const notaFiscal = conciliacao.metadata?.nota_fiscal
  if (!notaFiscal) return false
  const temNumero = notaFiscal.numero && notaFiscal.numero.toString().trim() !== '' && notaFiscal.numero !== '0'
  const temUrl = notaFiscal.url_arquivo && notaFiscal.url_arquivo.toString().trim() !== ''
  const temDataEmissao = notaFiscal.data_emissao && notaFiscal.data_emissao !== ''
  return temNumero || temUrl || temDataEmissao
}

const temProtocolo = (conciliacao) => {
  return conciliacao.protocolo && conciliacao.protocolo.toString().trim() !== ''
}

const temEvidenciaPagamento = (conciliacao) => Boolean(
  conciliacao?.data_pagamento_realizada ||
  conciliacao?.metadata?.historico_pagamentos?.length ||
  conciliacao?.metadata?.demonstrativos_pagamento?.length
)

// =============================================
// FUNÇÃO: formatar múltiplas datas de pagamento
// =============================================
const formatarDatasPagamento = (dataString) => {
  if (!dataString) return 'Não registrado'
  if (typeof dataString === 'string' && dataString.includes(',')) {
    const datas = dataString.split(',').map(d => d.trim()).filter(d => d)
    return datas.map(d => formatarDataLocal(d)).join(' | ')
  }
  return formatarDataLocal(dataString)
}

// =============================================
// CONSTANTES
// =============================================
const STORAGE_KEYS = {
  VIEW_MODE: 'conciliacao_view_mode',
  VISIBLE_COLUMNS: 'conciliacao_visible_columns',
  COLUMN_WIDTHS: 'conciliacao_column_widths',
  SORT_FIELD: 'conciliacao_sort_field',
  SORT_DIRECTION: 'conciliacao_sort_direction',
  SAVED_FILTERS: 'conciliacao_saved_filters'
}

const DEFAULT_VISIBLE_COLUMNS = {
  id: true, pre_nota: true, convenio: true, valor: true,
  data_processamento: true, data_pagamento: true, data_pagamento_realizada: true,
  data_competencia: true, status: true, unidade: true, acoes: true
}

const DEFAULT_COLUMN_WIDTHS = {
  id: 80, pre_nota: 120, convenio: 150, valor: 120,
  data_processamento: 110, data_pagamento: 110, data_pagamento_realizada: 130,
  data_competencia: 110, status: 120, unidade: 150, acoes: 180
}

const COLUMNS = [
  { key: 'id', label: 'ID', width: 80, align: 'center' },
  { key: 'pre_nota', label: 'Pré-Nota', width: 120, align: 'left' },
  { key: 'convenio', label: 'Convênio', width: 150, align: 'left' },
  { key: 'valor', label: 'Valor', width: 120, align: 'right' },
  { key: 'data_processamento', label: 'Apresentação', width: 110, align: 'center' },
  { key: 'data_pagamento', label: 'Previsão', width: 110, align: 'center' },
  { key: 'data_pagamento_realizada', label: 'Data Pagamento', width: 130, align: 'center' },
  { key: 'data_competencia', label: 'Competência', width: 110, align: 'center' },
  { key: 'status', label: 'Status', width: 120, align: 'center' },
  { key: 'unidade', label: 'Unidade', width: 150, align: 'left' },
  { key: 'acoes', label: 'Ações', width: 200, align: 'center' }
]

// =============================================
// COMPONENTE: Tooltip (posicionado à esquerda)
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
        <div className="absolute z-50 px-3 py-2 text-xs text-white bg-gray-900 rounded-lg shadow-lg -top-2 right-full mr-2 whitespace-nowrap max-w-xs">
          {content}
          <div className="absolute w-2 h-2 bg-gray-900 transform rotate-45 -right-1 top-3"></div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: StatusBadge
// =============================================
const StatusBadge = ({ status }) => {
  const config = {
    conciliada: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    conciliada_com_glosa: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    pendente: 'bg-amber-100 text-amber-700 border-amber-200',
    processada: 'bg-sky-100 text-sky-700 border-sky-200',
    cancelada: 'bg-rose-100 text-rose-700 border-rose-200',
    com_glosa: 'bg-rose-100 text-rose-700 border-rose-200',
    parcial: 'bg-orange-100 text-orange-700 border-orange-200'
  }
  const labels = { 
    conciliada: 'Conciliada', 
    conciliada_com_glosa: 'Conciliada c/ Glosa',
    pendente: 'Pendente', 
    processada: 'Processada', 
    cancelada: 'Cancelada',
    com_glosa: 'Com Glosa',
    parcial: 'Parcial'
  }
  return (
    <span className={`px-2.5 py-1 rounded-full text-xs font-medium border ${config[status] || 'bg-gray-100 text-gray-600 border-gray-200'}`}>
      {labels[status] || status}
    </span>
  )
}

// =============================================
// COMPONENTE: PagamentoRealizadoBadge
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
        {formatarDataLocal(datas[0])}
      </span>
    )
  }
  
  return (
    <span className="px-2.5 py-1 rounded-full text-xs font-medium border border-emerald-200 bg-emerald-100 text-emerald-700 whitespace-nowrap" title={datas.map(d => formatarDataLocal(d)).join(' | ')}>
      <CheckCircle className="w-3 h-3 inline mr-1" />
      {datas.map(d => formatarDataLocal(d)).join(' | ')}
    </span>
  )
}

// =============================================
// COMPONENTE: QuickView (Visualização Rápida)
// =============================================
const QuickView = ({ conciliacao, onClose }) => {
  if (!conciliacao) return null

  return (
    <div className="absolute z-50 w-[min(20rem,calc(100vw-2rem))] bg-white rounded-xl shadow-2xl border border-gray-200 p-4 animate-fadeIn" style={{ top: '100%', left: '50%', transform: 'translateX(-50%)', marginTop: '8px' }}>
      <div className="flex items-center justify-between mb-3">
        <h4 className="font-semibold text-sm text-gray-900">Visualização Rápida</h4>
        <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-lg transition">
          <X className="w-4 h-4 text-gray-500" />
        </button>
      </div>
      
      <div className="space-y-2">
        <div className="flex justify-between">
          <span className="text-xs text-gray-500">Pré-Nota</span>
          <span className="text-xs font-medium text-gray-900">{conciliacao.numero_lote || '-'}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-xs text-gray-500">Convênio</span>
          <span className="text-xs font-medium text-gray-900">{conciliacao.convenios?.nome || '-'}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-xs text-gray-500">Valor</span>
          <span className="text-xs font-bold text-gray-900">R$ {(conciliacao.valor_cobrado || 0).toLocaleString('pt-BR')}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-xs text-gray-500">Valor Pago</span>
          <span className="text-xs font-bold text-emerald-600">R$ {(conciliacao.valor_pago || 0).toLocaleString('pt-BR')}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-xs text-gray-500">Tributos/Retenções</span>
          <span className="text-xs font-medium text-amber-600">R$ {(conciliacao.valor_tributos || 0).toLocaleString('pt-BR')}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-xs text-gray-500">Status</span>
          <StatusBadge status={conciliacao.status} />
        </div>
        <div className="flex justify-between">
          <span className="text-xs text-gray-500">Data Pagamento</span>
          <span className={`text-xs font-medium ${conciliacao.data_pagamento_realizada ? 'text-emerald-600' : 'text-amber-600'}`}>
            {conciliacao.data_pagamento_realizada ? formatarDatasPagamento(conciliacao.data_pagamento_realizada) : 'Não registrado'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-xs text-gray-500">Nota Fiscal</span>
          <span className={`text-xs font-medium ${temNotaFiscal(conciliacao) ? 'text-emerald-600' : 'text-amber-600'}`}>
            {temNotaFiscal(conciliacao) ? '✅ Anexada' : '❌ Pendente'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-xs text-gray-500">Protocolo</span>
          <span className={`text-xs font-medium ${temProtocolo(conciliacao) ? 'text-emerald-600' : 'text-amber-600'}`}>
            {temProtocolo(conciliacao) ? '✅ Anexado' : '❌ Pendente'}
          </span>
        </div>
        {conciliacao.valor_glosa > 0 && (
          <div className="flex justify-between">
            <span className="text-xs text-gray-500">Valor Glosa</span>
            <span className="text-xs font-bold text-rose-600">R$ {(conciliacao.valor_glosa || 0).toLocaleString('pt-BR')}</span>
          </div>
        )}
        {conciliacao.valor_recurso > 0 && (
          <div className="flex justify-between">
            <span className="text-xs text-gray-500">Valor Recurso</span>
            <span className="text-xs font-bold text-purple-600">R$ {(conciliacao.valor_recurso || 0).toLocaleString('pt-BR')}</span>
          </div>
        )}
      </div>
      
      <div className="mt-3 pt-3 border-t border-gray-100 flex justify-end">
        <button 
          onClick={() => {
            onClose()
            window.location.href = `/conciliacao/detalhes/${conciliacao.id}`
          }} 
          className="px-3 py-1.5 text-xs bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-lg hover:from-sky-600 hover:to-indigo-600 transition"
        >
          Ver detalhes
        </button>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: ActionButtons
// =============================================
const ActionButtons = ({ conciliacao, onRefresh, profile, onViewDetails }) => {
  const [recursoRecebido, setRecursoRecebido] = useState(false)
  const [hasGlosa, setHasGlosa] = useState(false)
  const [hasRecurso, setHasRecurso] = useState(false)
  const [podeFinalizar, setPodeFinalizar] = useState(false)
  const [loading, setLoading] = useState(true)
  const [showQuickView, setShowQuickView] = useState(false)
  const navigate = useNavigate()

  const { 
    id, 
    valor_pago = 0, 
    valor_glosa = 0, 
    protocolo, 
    arquivo_xml_url, 
    metadata = {}, 
    status,
    data_pagamento_realizada
  } = conciliacao
  
  const nota_fiscal = temNotaFiscal(conciliacao)
  const recebido = temEvidenciaPagamento(conciliacao)
  const isConciliada = status === 'conciliada' || status === 'conciliada_com_glosa'
  const pagamentoRealizado = data_pagamento_realizada !== null && data_pagamento_realizada !== undefined

  useEffect(() => {
    if (id) {
      verificarDadosRelacionados()
      verificarPodeFinalizar()
    }
  }, [id])

  const verificarDadosRelacionados = async () => {
    setLoading(true)
    try {
      const { data: glosas, error: glosasError } = await supabase.from('glosas').select('id, status').eq('conciliacao_id', id)
      if (glosasError) throw glosasError
      const existeGlosa = glosas && glosas.length > 0
      setHasGlosa(existeGlosa)
      
      const { data: recursos, error: recursosError } = await supabase.from('recursos').select('id, status').eq('conciliacao_id', id)
      if (recursosError) throw recursosError
      const listaRecursos = recursos || []
      const recursosEmAberto = ['aberto', 'em_analise', 'parcialmente_deferido']
      const possuiRecursoPendente = listaRecursos.some(r => recursosEmAberto.includes(r.status))
      const existeRecurso = listaRecursos.length > 0
      setHasRecurso(existeRecurso)
      setRecursoRecebido(existeRecurso && !possuiRecursoPendente)
    } catch (error) { console.error('Erro:', error) } finally { setLoading(false) }
  }

  const verificarPodeFinalizar = async () => {
    if (!recebido) { setPodeFinalizar(false); return }
    try {
      const { data: glosasPendentes, error: glosasError } = await supabase.from('glosas').select('id').eq('conciliacao_id', id).in('status', ['pendente', 'em_recurso'])
      if (glosasError) throw glosasError
      const { data: recursosData, error: recursosError } = await supabase.from('recursos').select('id, status').eq('conciliacao_id', id)
      if (recursosError) throw recursosError
      const recursosPendentes = recursosData?.filter(r => ['aberto', 'em_analise', 'parcialmente_deferido'].includes(r.status)) || []
      setPodeFinalizar(!(glosasPendentes?.length > 0) && !(recursosPendentes.length > 0))
    } catch (error) { setPodeFinalizar(false) }
  }

  const handleFinalizar = async () => {
    if (!recebido) {
      notify.error('Não é possível finalizar sem evidência real de pagamento. Importe o demonstrativo de pagamento primeiro.')
      return
    }
    if (!podeFinalizar) {
      notify.error('Não é possível finalizar: existem glosas ou recursos pendentes')
      return
    }
    if (!await swalConfirmText('Confirmar finalização?')) return
    try {
      const { error } = await supabase
        .from('conciliacoes')
        .update({ status: 'conciliada' })
        .eq('id', id)
      if (error) throw error
      notify.success('Conciliação finalizada!')
      onRefresh()
    } catch (error) {
      console.error('Erro ao finalizar conciliação:', error)
      notify.error(error?.message || 'Erro ao finalizar')
    }
  }

  const handleDelete = async () => {
    if (isConciliada) { 
      notify.error('Não é possível excluir uma conciliação já finalizada'); 
      return 
    }
    if (!await swalConfirmText('Excluir conciliação?')) return
    try {
      const { error } = await supabase.from('conciliacoes').delete().eq('id', id)
      if (error) throw error
      notify.success('Conciliação excluída')
      onRefresh()
    } catch (error) {
      console.error('Erro ao excluir conciliação:', error)
      notify.error(error?.message || 'Erro ao excluir')
    }
  }

  const isAdmin = profile?.role === 'admin_grupo' || profile?.role === 'financeiro'
  
  const getButtonClass = (condition, colorClass) => {
    return `${colorClass} ${condition ? '' : 'opacity-50'}`
  }

  if (loading) return <div className="w-5 h-5 border-2 border-sky-500 border-t-transparent rounded-full animate-spin"></div>

  const buttonBase = "p-1.5 rounded-lg transition-all duration-200 hover:scale-110"

  const isRecebimentoRealizado = recebido || isConciliada
  const isGlosaRealizada = !recebido || isConciliada
  const isRecursoRealizado = !hasGlosa || isConciliada
  const isRecebimentoRecursoRealizado = !hasRecurso || isConciliada
  const isNotaFiscalRealizada = nota_fiscal || isConciliada
  const isProtocoloRealizado = temProtocolo(conciliacao) || isConciliada
  const isXmlRealizado = arquivo_xml_url || isConciliada
  const isFinalizarRealizado = !podeFinalizar || isConciliada

  const confirmarAcao = async (acao, mensagem, callback) => {
    if (!await swalConfirmText(`⚠️ ${mensagem}\n\nDeseja continuar?`)) return
    callback()
  }

  return (
    <div className="flex items-center gap-1 relative flex-wrap">
      <Tooltip content="Visualizar detalhes">
        <button onClick={() => navigate(`/conciliacao/detalhes/${id}`)} className={`${buttonBase} text-sky-600 hover:bg-sky-50`}>
          <Eye className="w-4 h-4" />
        </button>
      </Tooltip>
      
      <div className="relative">
        <Tooltip content="Visualização rápida">
          <button onMouseEnter={() => setShowQuickView(true)} onMouseLeave={() => setShowQuickView(false)} className={`${buttonBase} text-gray-500 hover:bg-gray-100`}>
            <Info className="w-4 h-4" />
          </button>
        </Tooltip>
        {showQuickView && <QuickView conciliacao={conciliacao} onClose={() => setShowQuickView(false)} />}
      </div>

      <Tooltip content={isRecebimentoRealizado ? 'Recebimento já registrado' : 'Registrar recebimento'}>
        <button onClick={() => { if (isRecebimentoRealizado) { confirmarAcao('Recebimento', 'O recebimento já foi registrado. Deseja visualizar?', () => navigate(`/conciliacao/recebimento/${id}`)); return } navigate(`/conciliacao/recebimento/${id}`) }} className={`${buttonBase} ${getButtonClass(!isRecebimentoRealizado, 'text-emerald-600 hover:bg-emerald-50')}`}>
          <DollarSign className="w-4 h-4" />
        </button>
      </Tooltip>
      
      <Tooltip content={isGlosaRealizada ? (isConciliada ? 'Conciliação finalizada' : 'Registre o recebimento primeiro') : 'Glosas'}>
        <button onClick={() => { if (isGlosaRealizada) { if (isConciliada) { confirmarAcao('Glosas', 'Conciliação finalizada. Visualizar?', () => navigate(`/conciliacao/glosas/${id}`)); return } if (!recebido) { confirmarAcao('Glosas', 'Registre o recebimento primeiro. Ir para recebimento?', () => navigate(`/conciliacao/recebimento/${id}`)); return } return } navigate(`/conciliacao/glosas/${id}`) }} className={`${buttonBase} ${getButtonClass(!isGlosaRealizada, 'text-amber-600 hover:bg-amber-50')}`}>
          <FileText className="w-4 h-4" />
        </button>
      </Tooltip>
      
      <Tooltip content={isRecursoRealizado ? (isConciliada ? 'Conciliação finalizada' : 'Registre uma glosa antes') : 'Recursos'}>
        <button onClick={() => { if (isRecursoRealizado) { if (isConciliada) { confirmarAcao('Recursos', 'Conciliação finalizada. Visualizar?', () => navigate(`/conciliacao/recursos/${id}`)); return } if (!hasGlosa) { confirmarAcao('Recursos', 'Registre uma glosa primeiro. Ir para glosas?', () => navigate(`/conciliacao/glosas/${id}`)); return } return } navigate(`/conciliacao/recursos/${id}`) }} className={`${buttonBase} ${getButtonClass(!isRecursoRealizado, 'text-orange-600 hover:bg-orange-50')}`}>
          <RecursosIcon className="w-4 h-4" />
        </button>
      </Tooltip>
      
      <Tooltip content={isRecebimentoRecursoRealizado ? (isConciliada ? 'Conciliação finalizada' : 'Nenhum recurso registrado') : 'Pagamento do recurso'}>
        <button onClick={() => { if (isRecebimentoRecursoRealizado) { if (isConciliada) { confirmarAcao('Recebimento Recurso', 'Conciliação finalizada. Visualizar?', () => navigate(`/conciliacao/recebimento-recurso/${id}`)); return } if (!hasRecurso) { confirmarAcao('Recebimento Recurso', 'Nenhum recurso registrado. Ir para recursos?', () => navigate(`/conciliacao/recursos/${id}`)); return } return } navigate(`/conciliacao/recebimento-recurso/${id}`) }} className={`${buttonBase} ${getButtonClass(!isRecebimentoRecursoRealizado, 'text-emerald-600 hover:bg-emerald-50')}`}>
          <CheckCircle className="w-4 h-4" />
        </button>
      </Tooltip>
      
      <Tooltip content={isNotaFiscalRealizada ? (isConciliada ? 'Conciliação finalizada' : 'Nota fiscal já adicionada') : 'Adicionar nota fiscal'}>
        <button onClick={() => { if (isNotaFiscalRealizada) { if (isConciliada) { confirmarAcao('Nota Fiscal', 'Conciliação finalizada. Visualizar?', () => navigate(`/conciliacao/upload-nota-fiscal/${id}`)); return } if (nota_fiscal) { confirmarAcao('Nota Fiscal', 'Nota fiscal já adicionada. Visualizar ou substituir?', () => navigate(`/conciliacao/upload-nota-fiscal/${id}`)); return } return } navigate(`/conciliacao/upload-nota-fiscal/${id}`) }} className={`${buttonBase} ${getButtonClass(!isNotaFiscalRealizada, 'text-sky-600 hover:bg-sky-50')}`}>
          <Receipt className="w-4 h-4" />
        </button>
      </Tooltip>
      
      <Tooltip content={isProtocoloRealizado ? (isConciliada ? 'Conciliação finalizada' : 'Protocolo já adicionado') : 'Adicionar protocolo'}>
        <button onClick={() => { if (isProtocoloRealizado) { if (isConciliada) { confirmarAcao('Protocolo', 'Conciliação finalizada. Visualizar?', () => navigate(`/conciliacao/upload-protocolo/${id}`)); return } if (temProtocolo(conciliacao)) { confirmarAcao('Protocolo', 'Protocolo já adicionado. Visualizar ou substituir?', () => navigate(`/conciliacao/upload-protocolo/${id}`)); return } return } navigate(`/conciliacao/upload-protocolo/${id}`) }} className={`${buttonBase} ${getButtonClass(!isProtocoloRealizado, 'text-purple-600 hover:bg-purple-50')}`}>
          <Hash className="w-4 h-4" />
        </button>
      </Tooltip>
      
      <Tooltip content={isXmlRealizado ? (isConciliada ? 'Conciliação finalizada' : 'XML já enviado') : 'Upload XML'}>
        <button onClick={() => { if (isXmlRealizado) { if (isConciliada) { confirmarAcao('XML', 'Conciliação finalizada. Visualizar?', () => navigate(`/conciliacao/upload-xml/${id}`)); return } if (arquivo_xml_url) { confirmarAcao('XML', 'XML já enviado. Visualizar ou substituir?', () => navigate(`/conciliacao/upload-xml/${id}`)); return } return } navigate(`/conciliacao/upload-xml/${id}`) }} className={`${buttonBase} ${getButtonClass(!isXmlRealizado, 'text-indigo-600 hover:bg-indigo-50')}`}>
          <FileCode className="w-4 h-4" />
        </button>
      </Tooltip>
      
      {isAdmin && (
        <Tooltip content={isFinalizarRealizado ? (isConciliada ? 'Já finalizada' : !recebido ? 'Registre o recebimento' : 'Pendências') : 'Finalizar'}>
          <button onClick={() => { if (isFinalizarRealizado) { if (isConciliada) { confirmarAcao('Finalizar', 'Já finalizada. Visualizar?', () => navigate(`/conciliacao/detalhes/${id}`)); return } if (!recebido) { confirmarAcao('Finalizar', 'Registre o recebimento primeiro. Ir para recebimento?', () => navigate(`/conciliacao/recebimento/${id}`)); return } if (!podeFinalizar) { confirmarAcao('Finalizar', 'Existem pendências. Visualizar glosas?', () => navigate(`/conciliacao/glosas/${id}`)); return } return } handleFinalizar() }} className={`${buttonBase} ${getButtonClass(!isFinalizarRealizado, 'text-emerald-600 hover:bg-emerald-50')}`}>
            <CheckCircle className="w-4 h-4" />
          </button>
        </Tooltip>
      )}
      
      <Tooltip content="Listar conciliações associadas">
        <button onClick={() => navigate(`/conciliacao/listar/${id}`)} className={`${buttonBase} text-sky-600 hover:bg-sky-50`}>
          <List className="w-4 h-4" />
        </button>
      </Tooltip>
      
      <Tooltip content="Ver resumo estatístico">
        <button onClick={() => navigate(`/conciliacao/resumo/${id}`)} className={`${buttonBase} text-sky-600 hover:bg-sky-50`}>
          <PieChart className="w-4 h-4" />
        </button>
      </Tooltip>
      
      {isAdmin && (
        <>
          <Tooltip content={isConciliada ? 'Conciliação finalizada' : 'Editar'}>
            <button onClick={() => { if (isConciliada) { confirmarAcao('Editar', 'Já finalizada. Visualizar?', () => navigate(`/conciliacao/detalhes/${id}`)); return } navigate(`/conciliacao/editar/${id}`) }} className={`${buttonBase} ${getButtonClass(!isConciliada, 'text-amber-600 hover:bg-amber-50')}`}>
              <Edit className="w-4 h-4" />
            </button>
          </Tooltip>
          <Tooltip content={isConciliada ? 'Conciliação finalizada' : 'Excluir'}>
            <button onClick={() => { if (isConciliada) { notify.error('Não é possível excluir uma conciliação finalizada'); return } handleDelete() }} className={`${buttonBase} ${getButtonClass(!isConciliada, 'text-rose-600 hover:bg-rose-50')}`}>
              <Trash2 className="w-4 h-4" />
            </button>
          </Tooltip>
        </>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: FilterDropdown
// =============================================
const FilterDropdown = ({ options, value, onChange, label, icon: Icon, count }) => {
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef(null)
  
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setIsOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])
  
  const selected = options.find(o => o.value === value)
  
  return (
    <div className="relative" ref={dropdownRef}>
      <button onClick={() => setIsOpen(!isOpen)} className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 text-gray-700 text-sm transition shadow-sm">
        <Filter className="w-4 h-4 text-gray-400" />
        <span>{selected?.label || label || 'Filtrar'}</span>
        {count !== undefined && count > 0 && (
          <span className="px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded-full text-xs">{count}</span>
        )}
        <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {isOpen && (
        <div className="absolute left-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-gray-100 py-2 z-50">
          {options.map((o) => (
            <button key={o.value} onClick={() => { onChange(o.value); setIsOpen(false) }} className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 text-gray-700 flex items-center justify-between transition">
              {o.label}
              {value === o.value && <Check className="w-4 h-4 text-sky-500" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: StatCard
// =============================================
const StatCard = ({ title, value, icon: Icon, color, onClick, active, subtitle }) => {
  const gradients = {
    blue: 'from-sky-500 to-indigo-500',
    green: 'from-emerald-500 to-teal-500',
    yellow: 'from-amber-500 to-orange-500',
    red: 'from-rose-500 to-red-500',
    orange: 'from-orange-500 to-amber-500',
    purple: 'from-purple-500 to-indigo-500',
    teal: 'from-teal-500 to-emerald-500'
  }
  
  const gradient = gradients[color] || gradients.blue
  
  return (
    <div 
      className={`min-w-[148px] flex-none bg-white rounded-xl border border-gray-100 p-4 cursor-pointer transition-all duration-200 hover:shadow-lg lg:min-w-0 ${active ? 'ring-2 ring-sky-500 shadow-md' : ''}`} 
      onClick={onClick}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">{title}</p>
          <p className={`text-2xl font-bold mt-1 ${active ? `bg-gradient-to-r ${gradient} bg-clip-text text-transparent` : 'text-gray-900'}`}>{value}</p>
          {subtitle && <p className="text-xs text-gray-400 mt-1">{subtitle}</p>}
        </div>
        <div className={`p-3 rounded-xl bg-gradient-to-r ${gradient} shadow-md`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: TableView
// =============================================
const TableView = ({ conciliacoes, columns, visibleColumns, columnWidths, sortField, sortDirection, onSort, onResizeColumn, onViewDetails, onRefresh, profile, selectedRows, onSelectRow, onSelectAll, selectAll, pagination, onPageChange, onItemsPerPageChange }) => {
  const renderSortIcon = (field) => {
    if (sortField !== field) return null
    return sortDirection === 'asc' ? <ChevronUp className="w-3 h-3 ml-1" /> : <ChevronDown className="w-3 h-3 ml-1" />
  }

  const startIndex = (pagination.current - 1) * pagination.itemsPerPage
  const paginatedData = conciliacoes.slice(startIndex, startIndex + pagination.itemsPerPage)
  const totalPages = Math.ceil(conciliacoes.length / pagination.itemsPerPage)

  const getAlignClass = (align) => {
    switch(align) {
      case 'right': return 'text-right'
      case 'center': return 'text-center'
      default: return 'text-left'
    }
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
      <div className="overflow-x-auto" style={{ maxHeight: 'calc(100vh - 280px)' }}>
        <table className="w-full">
          <thead className="bg-gray-50 border-b border-gray-100 sticky top-0 z-10">
            <tr>
              <th className="w-8 py-3 px-3 text-center">
                <input type="checkbox" checked={selectAll && paginatedData.length > 0} onChange={onSelectAll} className="w-4 h-4 rounded border-gray-300 text-sky-600 focus:ring-sky-500" />
              </th>
              {columns.filter(col => visibleColumns[col.key]).map(col => (
                <th 
                  key={col.key} 
                  className={`py-3 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider cursor-pointer hover:text-gray-700 group relative ${getAlignClass(col.align)}`} 
                  style={{ width: columnWidths[col.key] || col.width }} 
                  onClick={() => col.key !== 'acoes' && onSort(col.key)}
                >
                  <div className={`flex items-center gap-1 ${col.align === 'right' ? 'justify-end' : col.align === 'center' ? 'justify-center' : 'justify-start'}`}>
                    {col.label}
                    {col.key !== 'acoes' && renderSortIcon(col.key)}
                    {col.key !== 'acoes' && (
                      <div className="w-1 h-6 bg-gray-300 absolute right-0 top-1/2 transform -translate-y-1/2 cursor-col-resize opacity-0 group-hover:opacity-100 transition"
                        onMouseDown={(e) => {
                          e.preventDefault()
                          const startX = e.clientX
                          const startWidth = columnWidths[col.key] || col.width
                          const onMouseMove = (moveEvent) => onResizeColumn(col.key, startWidth + (moveEvent.clientX - startX))
                          const onMouseUp = () => { document.removeEventListener('mousemove', onMouseMove); document.removeEventListener('mouseup', onMouseUp) }
                          document.addEventListener('mousemove', onMouseMove); document.addEventListener('mouseup', onMouseUp)
                        }}
                      />
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {paginatedData.length === 0 ? (
              <tr>
                <td colSpan={columns.filter(c => visibleColumns[c.key]).length + 1} className="text-center py-12 text-gray-500">
                  <div className="flex flex-col items-center gap-2">
                    <FileText className="w-12 h-12 text-gray-300" />
                    <p>Nenhuma conciliação encontrada</p>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedData.map((conc) => (
                <tr key={conc.id} className="hover:bg-gray-50 transition-colors">
                  <td className="py-3 px-3 text-center">
                    <input type="checkbox" checked={selectedRows.has(conc.id)} onChange={() => onSelectRow(conc.id)} className="w-4 h-4 rounded border-gray-300 text-sky-600 focus:ring-sky-500" />
                  </td>
                  {visibleColumns.id && <td className="py-3 px-3 text-xs font-mono text-gray-500 text-center">{conc.id?.substring(0, 8)}...</td>}
                  {visibleColumns.pre_nota && <td className="py-3 px-3 text-sm font-medium text-gray-900 text-left">{conc.numero_lote || '-'}</td>}
                  {visibleColumns.convenio && <td className="py-3 px-3 text-sm text-gray-600 text-left">{conc.convenios?.nome || '-'}</td>}
                  {visibleColumns.valor && <td className="py-3 px-3 text-sm text-right font-semibold text-gray-900">R$ {(conc.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>}
                  {visibleColumns.data_processamento && <td className="py-3 px-3 text-sm text-gray-500 text-center">{formatarDataLocal(conc.data_processamento)}</td>}
                  {visibleColumns.data_pagamento && <td className="py-3 px-3 text-sm text-gray-500 text-center">{formatarDataLocal(conc.data_pagamento)}</td>}
                  {visibleColumns.data_pagamento_realizada && (
                    <td className="py-3 px-3 text-center">
                      <PagamentoRealizadoBadge dataPagamentoRealizada={conc.data_pagamento_realizada} />
                    </td>
                  )}
                  {visibleColumns.data_competencia && <td className="py-3 px-3 text-sm text-gray-500 text-center">{formatarDataLocal(conc.data_competencia)}</td>}
                  {visibleColumns.status && (
                    <td className="py-3 px-3 text-center">
                      <div className="flex items-center justify-center gap-1 flex-wrap">
                        <StatusBadge status={conc.status} />
                        {conc.valor_tributos > 0 && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded-full text-[10px] font-medium">
                            <Receipt className="w-2.5 h-2.5" /> Trib
                          </span>
                        )}
                        {!temNotaFiscal(conc) && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded-full text-[10px] font-medium">
                            <Receipt className="w-2.5 h-2.5" /> NF
                          </span>
                        )}
                        {!temProtocolo(conc) && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-purple-100 text-purple-700 rounded-full text-[10px] font-medium">
                            <Hash className="w-2.5 h-2.5" /> Prot
                          </span>
                        )}
                      </div>
                    </td>
                  )}
                  {visibleColumns.unidade && <td className="py-3 px-3 text-sm text-gray-600 text-left">{conc.unidades?.nome || '-'}</td>}
                  {visibleColumns.acoes && <td className="py-3 px-3"><ActionButtons conciliacao={conc} onRefresh={onRefresh} profile={profile} onViewDetails={onViewDetails} /></td>}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {conciliacoes.length > 0 && (
        <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 bg-gray-50">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <span>Mostrar</span>
            <select value={pagination.itemsPerPage} onChange={(e) => onItemsPerPageChange(Number(e.target.value))} className="px-2 py-1 border border-gray-200 rounded-lg bg-white text-gray-700 text-sm">
              <option value={10}>10</option><option value={25}>25</option><option value={50}>50</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => onPageChange(pagination.current - 1)} disabled={pagination.current === 1} className="p-2 border border-gray-200 rounded-lg disabled:opacity-50 hover:bg-white transition">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm text-gray-700">{pagination.current} / {totalPages || 1}</span>
            <button onClick={() => onPageChange(pagination.current + 1)} disabled={pagination.current === totalPages} className="p-2 border border-gray-200 rounded-lg disabled:opacity-50 hover:bg-white transition">
              <ChevronRightIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: KanbanView
// =============================================
const KanbanView = ({ conciliacoes, onViewDetails, onRefresh, profile }) => {
  const groups = {
    pendente: conciliacoes.filter(c => c.status === 'pendente'),
    processada: conciliacoes.filter(c => c.status === 'processada'),
    conciliada: conciliacoes.filter(c => c.status === 'conciliada' || c.status === 'conciliada_com_glosa'),
    cancelada: conciliacoes.filter(c => c.status === 'cancelada')
  }
  const config = { 
    pendente: { title: 'Pendentes', bg: 'bg-amber-50', border: 'border-amber-200', header: 'from-amber-500 to-orange-500' }, 
    processada: { title: 'Processadas', bg: 'bg-sky-50', border: 'border-sky-200', header: 'from-sky-500 to-indigo-500' }, 
    conciliada: { title: 'Conciliadas', bg: 'bg-emerald-50', border: 'border-emerald-200', header: 'from-emerald-500 to-teal-500' }, 
    cancelada: { title: 'Canceladas', bg: 'bg-rose-50', border: 'border-rose-200', header: 'from-rose-500 to-red-500' } 
  }
  
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
      {Object.entries(groups).map(([status, items]) => (
        <div key={status} className={`rounded-xl border ${config[status].border} ${config[status].bg} overflow-hidden shadow-sm`}>
          <div className={`p-3 bg-gradient-to-r ${config[status].header}`}>
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-white">{config[status].title}</h3>
              <span className="px-2.5 py-1 bg-white/20 backdrop-blur-sm rounded-full text-xs font-medium text-white">{items.length}</span>
            </div>
          </div>
          <div className="p-3 space-y-2 max-h-[70vh] overflow-y-auto">
            {items.map(conc => (
              <div 
                key={conc.id} 
                className={`bg-white rounded-xl p-3 shadow-sm border ${conc.status === 'conciliada' || conc.status === 'conciliada_com_glosa' ? 'border-emerald-200 bg-emerald-50/30' : 'border-gray-100'} hover:shadow-md transition-all cursor-pointer`} 
                onClick={() => {
                  if (conc && conc.id) {
                    onViewDetails(conc)
                  }
                }}
              >
                <p className="font-semibold text-sm text-gray-900">{conc.numero_lote || 'Sem número'}</p>
                <p className="text-xs text-gray-500 mt-1">{conc.convenios?.nome}</p>
                <p className="text-sm font-bold mt-2 text-gray-900">R$ {conc.valor_cobrado?.toLocaleString('pt-BR')}</p>
                {conc.valor_tributos > 0 && (
                  <p className="text-xs text-amber-600 mt-1 flex items-center gap-1">
                    <Receipt className="w-3 h-3" />
                    Tributos: R$ {conc.valor_tributos.toLocaleString('pt-BR')}
                  </p>
                )}
                {conc.data_pagamento_realizada && (
                  <p className="text-xs text-emerald-600 mt-1 flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" />
                    Pago em: {formatarDatasPagamento(conc.data_pagamento_realizada)}
                  </p>
                )}
                <div className="flex gap-1 mt-2 flex-wrap">
                  {conc.valor_tributos > 0 && (
                    <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full">Tributos</span>
                  )}
                  {!temNotaFiscal(conc) && (
                    <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full">Sem NF</span>
                  )}
                  {!temProtocolo(conc) && (
                    <span className="text-[10px] bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded-full">Sem Protocolo</span>
                  )}
                  {conc.data_pagamento_realizada && (
                    <span className="text-[10px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-full">Pago</span>
                  )}
                </div>
                <div className="mt-3 pt-2 border-t border-gray-100">
                  <ActionButtons conciliacao={conc} onRefresh={onRefresh} profile={profile} onViewDetails={onViewDetails} />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

// =============================================
// COMPONENTE: CalendarView
// =============================================
const CalendarView = ({ conciliacoes, onViewDetails }) => {
  const [currentDate, setCurrentDate] = useState(new Date())
  const monthNames = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
  const weekDays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
  
  const getDaysInMonth = (date) => {
    const year = date.getFullYear(), month = date.getMonth()
    const firstDay = new Date(year, month, 1)
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    return { daysInMonth, startingDayOfWeek: firstDay.getDay() }
  }
  
  const getConciliacoesByDate = (date) => {
    const dateStr = date.toISOString().split('T')[0]
    return conciliacoes.filter(c => 
      c.data_processamento === dateStr || 
      c.data_pagamento === dateStr || 
      c.data_pagamento_realizada === dateStr
    )
  }
  
  const { daysInMonth, startingDayOfWeek } = getDaysInMonth(currentDate)
  
  const getStatusColor = (status) => {
    const colors = {
      conciliada: 'bg-emerald-500',
      conciliada_com_glosa: 'bg-emerald-500',
      pendente: 'bg-amber-500',
      processada: 'bg-sky-500',
      cancelada: 'bg-rose-500'
    }
    return colors[status] || 'bg-gray-500'
  }
  
  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
      <div className="flex items-center justify-between mb-5">
        <h3 className="font-semibold text-lg text-gray-900">{monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}</h3>
        <div className="flex gap-2">
          <button onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))} className="p-2 border border-gray-200 rounded-xl hover:bg-gray-50 transition shadow-sm">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button onClick={() => setCurrentDate(new Date())} className="px-3 py-2 text-sm bg-gray-100 rounded-xl hover:bg-gray-200 transition">
            Hoje
          </button>
          <button onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))} className="p-2 border border-gray-200 rounded-xl hover:bg-gray-50 transition shadow-sm">
            <ChevronRightIcon className="w-4 h-4" />
          </button>
        </div>
      </div>
      
      <div className="grid grid-cols-7 gap-2 mb-3">
        {weekDays.map(day => (
          <div key={day} className="text-center text-xs font-semibold text-gray-500 py-2 uppercase tracking-wide">
            {day}
          </div>
        ))}
      </div>
      
      <div className="grid grid-cols-7 gap-2">
        {Array.from({ length: startingDayOfWeek }).map((_, i) => (
          <div key={`empty-${i}`} className="h-28 bg-gray-50 rounded-xl border border-gray-100"></div>
        ))}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), i + 1)
          const concs = getConciliacoesByDate(date)
          const isToday = new Date().toDateString() === date.toDateString()
          const valorTotalDia = concs.reduce((sum, c) => sum + (c.valor_cobrado || 0), 0)
          const temPagamentoRealizado = concs.some(c => c.data_pagamento_realizada)
          
          return (
            <div 
              key={i} 
              className={`h-28 border rounded-xl p-2 cursor-pointer transition-all hover:shadow-md ${isToday ? 'bg-gradient-to-r from-sky-50 to-indigo-50 border-sky-300' : 'bg-white border-gray-100'} ${temPagamentoRealizado ? 'border-emerald-300' : ''}`} 
              onClick={() => concs.length === 1 && onViewDetails(concs[0])}
            >
              <div className="flex justify-between items-start">
                <span className={`text-sm font-semibold ${isToday ? 'text-sky-600' : 'text-gray-700'}`}>{i + 1}</span>
                {concs.length > 0 && (
                  <span className="px-2 py-0.5 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-full text-xs font-medium shadow-sm">
                    {concs.length}
                  </span>
                )}
              </div>
              <div className="mt-2 space-y-1">
                {concs.slice(0, 2).map(conc => (
                  <div 
                    key={conc.id} 
                    className="text-xs truncate hover:underline flex items-center gap-1"
                    onClick={(e) => { e.stopPropagation(); onViewDetails(conc) }}
                  >
                    <div className={`w-1.5 h-1.5 rounded-full ${getStatusColor(conc.status)}`}></div>
                    <span className="text-gray-600">{conc.numero_lote?.substring(0, 12)}...</span>
                    {conc.valor_tributos > 0 && (
                      <span className="text-[10px] text-amber-600">🧾</span>
                    )}
                    {conc.data_pagamento_realizada && (
                      <span className="text-[10px] text-emerald-600">✓</span>
                    )}
                  </div>
                ))}
                {concs.length > 2 && (
                  <div className="text-xs text-gray-400 text-center mt-1">
                    +{concs.length - 2} outras
                  </div>
                )}
                {concs.length > 0 && valorTotalDia > 0 && (
                  <div className="text-xs font-semibold text-emerald-600 mt-1 text-right">
                    R$ {valorTotalDia.toLocaleString('pt-BR')}
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
      
      <div className="mt-5 pt-4 border-t border-gray-100 flex flex-wrap gap-4">
        <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-emerald-500"></div><span className="text-xs text-gray-600">Conciliada</span></div>
        <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-amber-500"></div><span className="text-xs text-gray-600">Pendente</span></div>
        <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-sky-500"></div><span className="text-xs text-gray-600">Processada</span></div>
        <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-rose-500"></div><span className="text-xs text-gray-600">Cancelada</span></div>
        <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-emerald-300 border border-emerald-500"></div><span className="text-xs text-gray-600">Pagamento Realizado</span></div>
        <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-amber-300 border border-amber-500"></div><span className="text-xs text-gray-600">Com Tributos</span></div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: GanttView
// =============================================
const GanttView = ({ conciliacoes, onViewDetails }) => {
  const [zoom, setZoom] = useState(7)
  const dates = conciliacoes.map(c => c.data_pagamento).filter(Boolean)
  const minDate = dates.length ? new Date(Math.min(...dates.map(d => new Date(d)))) : new Date()
  const maxDate = dates.length ? new Date(Math.max(...dates.map(d => new Date(d)))) : new Date()
  const totalDays = Math.ceil((maxDate - minDate) / (1000 * 60 * 60 * 24)) + 30
  const columns = Math.ceil(totalDays / zoom)
  
  const columnDates = []
  for (let i = 0; i <= columns; i++) { 
    const date = new Date(minDate); 
    date.setDate(minDate.getDate() + (i * zoom)); 
    columnDates.push(date) 
  }
  
  const getPosition = (date) => {
    if (!date) return { left: 0, width: 0 }
    const diffDays = Math.ceil((new Date(date) - minDate) / (1000 * 60 * 60 * 24))
    return { left: Math.max(0, (diffDays / zoom) * 100), width: 100 }
  }
  
  const getStatusColor = (status) => ({ 
    conciliada: 'bg-gradient-to-r from-emerald-500 to-teal-500', 
    conciliada_com_glosa: 'bg-gradient-to-r from-emerald-500 to-teal-500',
    pendente: 'bg-gradient-to-r from-amber-500 to-orange-500', 
    processada: 'bg-gradient-to-r from-sky-500 to-indigo-500',
    cancelada: 'bg-gradient-to-r from-rose-500 to-red-500'
  }[status] || 'bg-gradient-to-r from-gray-500 to-gray-600')
  
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)
  
  return (
    <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
      <div className="p-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-gradient-to-r from-sky-500 to-indigo-500 rounded-xl shadow-sm">
            <Layout className="w-4 h-4 text-white" />
          </div>
          <h3 className="font-semibold text-gray-900">Cronograma de Pagamentos</h3>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-gray-500">Zoom:</span>
          <select value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm bg-white text-gray-700">
            <option value={3}>3 dias</option>
            <option value={7}>7 dias</option>
            <option value={14}>14 dias</option>
            <option value={30}>30 dias</option>
          </select>
        </div>
      </div>
      
      <div className="overflow-x-auto">
        <div className="min-w-[1000px]">
          <div className="flex border-b border-gray-200 bg-gray-50">
            <div className="w-56 flex-shrink-0 p-3 font-semibold text-sm text-gray-700">Conciliação</div>
            <div className="flex-1 flex">
              {columnDates.map((date, idx) => {
                const isHoje = date.toDateString() === hoje.toDateString()
                const isFimDeSemana = date.getDay() === 0 || date.getDay() === 6
                return (
                  <div 
                    key={idx} 
                    className={`flex-1 text-center text-xs p-2 border-l border-gray-200 ${isHoje ? 'bg-sky-100' : isFimDeSemana ? 'bg-gray-100' : ''}`} 
                    style={{ minWidth: '70px' }}
                  >
                    <div className="font-medium">{formatarDataLocal(date.toISOString().split('T')[0])}</div>
                    <div className="text-gray-400 text-[10px]">{date.toLocaleDateString('pt-BR', { weekday: 'short' })}</div>
                  </div>
                )
              })}
            </div>
          </div>
          
          {conciliacoes.map(conc => {
            const { left, width } = getPosition(conc.data_pagamento)
            const dataPagamento = conc.data_pagamento ? new Date(conc.data_pagamento) : null
            const diasRestantes = dataPagamento ? Math.ceil((dataPagamento - hoje) / (1000 * 60 * 60 * 24)) : null
            const isAtrasado = diasRestantes !== null && diasRestantes < 0
            const isProximo = diasRestantes !== null && diasRestantes >= 0 && diasRestantes <= 7
            const pagamentoRealizado = conc.data_pagamento_realizada !== null && conc.data_pagamento_realizada !== undefined
            
            return (
              <div 
                key={conc.id} 
                className={`flex border-b border-gray-100 hover:bg-gray-50 cursor-pointer transition group ${pagamentoRealizado ? 'bg-emerald-50/30' : ''}`}
                onClick={() => onViewDetails(conc)}
              >
                <div className="w-56 flex-shrink-0 p-3">
                  <p className="font-semibold text-sm text-gray-900 truncate">{conc.numero_lote || 'N/A'}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{conc.convenios?.nome}</p>
                  <p className="text-xs font-semibold mt-1">
                    <span className="text-gray-700">R$ {(conc.valor_cobrado || 0).toLocaleString('pt-BR')}</span>
                  </p>
                  {conc.valor_tributos > 0 && (
                    <p className="text-xs text-amber-600 mt-0.5">Tributos: R$ {conc.valor_tributos.toLocaleString('pt-BR')}</p>
                  )}
                  {diasRestantes !== null && (
                    <p className={`text-xs mt-1 font-medium ${isAtrasado ? 'text-rose-600' : isProximo ? 'text-amber-600' : 'text-emerald-600'}`}>
                      {isAtrasado ? `⏰ Atrasado ${Math.abs(diasRestantes)} dias` : `📅 ${diasRestantes} dias restantes`}
                    </p>
                  )}
                  {pagamentoRealizado && (
                    <p className="text-xs mt-1 text-emerald-600 font-medium flex items-center gap-1">
                      <CheckCircle className="w-3 h-3" />
                      Pago em: {formatarDatasPagamento(conc.data_pagamento_realizada)}
                    </p>
                  )}
                  <div className="flex gap-1 mt-1">
                    {conc.valor_tributos > 0 && (
                      <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full">Tributos</span>
                    )}
                    {!temNotaFiscal(conc) && (
                      <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full">Sem NF</span>
                    )}
                    {!temProtocolo(conc) && (
                      <span className="text-[10px] bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded-full">Sem Protocolo</span>
                    )}
                  </div>
                </div>
                
                <div className="flex-1 relative p-3">
                  {left > 0 && (
                    <div 
                      className={`absolute h-9 rounded-lg ${getStatusColor(conc.status)} ${pagamentoRealizado ? 'border-2 border-emerald-600' : ''} ${conc.valor_tributos > 0 ? 'border-l-4 border-amber-400' : ''} opacity-90 hover:opacity-100 transition-all shadow-sm group-hover:shadow-md`} 
                      style={{ left: `${left}%`, width: `${width}%`, top: '12px' }}
                    >
                      <div className="px-3 py-2 text-xs text-white truncate font-medium flex items-center justify-between">
                        <span>R$ {(conc.valor_cobrado || 0).toLocaleString('pt-BR')}</span>
                        {conc.valor_tributos > 0 && <span className="text-[10px] bg-amber-400/30 px-1 rounded">🧾</span>}
                        {pagamentoRealizado && <CheckCircle className="w-3 h-3 text-white" />}
                      </div>
                    </div>
                  )}
                  
                  {new Date() >= minDate && new Date() <= maxDate && (
                    <div 
                      className="absolute w-0.5 h-full bg-rose-500 z-10 shadow-sm"
                      style={{ 
                        left: `${((new Date() - minDate) / (1000 * 60 * 60 * 24) / zoom) * 100}%`, 
                        top: 0 
                      }}
                    >
                      <div className="absolute -top-1 -left-1 w-2 h-2 bg-rose-500 rounded-full"></div>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
          
          {conciliacoes.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              <Calendar className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p>Nenhuma conciliação com data de pagamento</p>
            </div>
          )}
        </div>
      </div>
      
      <div className="p-4 border-t border-gray-100 bg-gray-50 flex flex-wrap gap-4">
        <div className="flex items-center gap-2"><div className="w-4 h-4 rounded bg-gradient-to-r from-emerald-500 to-teal-500"></div><span className="text-xs text-gray-600">Conciliada</span></div>
        <div className="flex items-center gap-2"><div className="w-4 h-4 rounded bg-gradient-to-r from-amber-500 to-orange-500"></div><span className="text-xs text-gray-600">Pendente</span></div>
        <div className="flex items-center gap-2"><div className="w-4 h-4 rounded bg-gradient-to-r from-sky-500 to-indigo-500"></div><span className="text-xs text-gray-600">Processada</span></div>
        <div className="flex items-center gap-2"><div className="w-4 h-4 rounded bg-gradient-to-r from-rose-500 to-red-500"></div><span className="text-xs text-gray-600">Cancelada</span></div>
        <div className="flex items-center gap-2"><div className="w-4 h-4 rounded border-2 border-emerald-600 bg-emerald-100"></div><span className="text-xs text-gray-600">Pagamento Realizado</span></div>
        <div className="flex items-center gap-2"><div className="w-4 h-4 rounded border-2 border-amber-500 bg-amber-100"></div><span className="text-xs text-gray-600">Com Tributos</span></div>
        <div className="flex items-center gap-2 ml-4"><div className="w-4 h-0.5 bg-rose-500"></div><span className="text-xs text-gray-600">Hoje</span></div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: Filtros Avançados
// =============================================
const FiltrosAvancados = ({ filters, onFilterChange, onClearFilters, isOpen }) => {
  if (!isOpen) return null

  return (
    <div className="bg-white rounded-xl border border-gray-100 p-4 mb-4 shadow-sm animate-fadeIn">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-gray-900 flex items-center gap-2">
          <Sliders className="w-4 h-4 text-sky-600" />
          Filtros Avançados
        </h3>
        <button onClick={onClearFilters} className="text-sm text-rose-600 hover:text-rose-700 flex items-center gap-1">
          <FilterX className="w-3 h-3" /> Limpar todos
        </button>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Valor Mínimo (R$)</label>
          <input type="number" placeholder="Mínimo" value={filters.valorMin || ''} onChange={(e) => onFilterChange('valorMin', e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Valor Máximo (R$)</label>
          <input type="number" placeholder="Máximo" value={filters.valorMax || ''} onChange={(e) => onFilterChange('valorMax', e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Dias em Aberto</label>
          <select value={filters.diasAberto || ''} onChange={(e) => onFilterChange('diasAberto', e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm">
            <option value="">Todos</option>
            <option value="0-30">0-30 dias</option>
            <option value="30-60">30-60 dias</option>
            <option value="60-90">60-90 dias</option>
            <option value="90+">90+ dias</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Tributos Acima de (R$)</label>
          <input type="number" placeholder="Valor mínimo dos tributos" value={filters.tributosAcima || ''} onChange={(e) => onFilterChange('tributosAcima', e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" />
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: MassActionsBar
// =============================================
const MassActionsBar = ({ selectedCount, onExport, onDelete, onArchive, onClear, onMarkAsProcessed, onSendReminder, onBatchUpdate, onGenerateReport }) => {
  const [showBatchModal, setShowBatchModal] = useState(false)
  const [batchAction, setBatchAction] = useState('')
  const [batchValue, setBatchValue] = useState('')

  const handleBatchAction = () => {
    onBatchUpdate(batchAction, batchValue)
    setShowBatchModal(false)
    setBatchValue('')
  }

  return (
    <>
      <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2 bg-white rounded-2xl shadow-2xl p-3 flex items-center gap-3 z-50 animate-slideIn border border-gray-100">
        <div className="flex items-center gap-2 px-2">
          <CheckCircle className="w-5 h-5 text-emerald-500" />
          <span className="font-medium text-gray-900">{selectedCount} selecionada(s)</span>
        </div>
        <div className="w-px h-6 bg-gray-200"></div>
        
        <div className="flex items-center gap-1">
          <button onClick={onExport} className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl text-sm hover:from-sky-600 hover:to-indigo-600 transition font-medium shadow-sm">
            <Download className="w-3.5 h-3.5" /> Exportar
          </button>
          <button onClick={onArchive} className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-xl text-sm hover:from-amber-600 hover:to-orange-600 transition font-medium shadow-sm">
            <Archive className="w-3.5 h-3.5" /> Arquivar
          </button>
          <button onClick={onMarkAsProcessed} className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl text-sm hover:from-emerald-600 hover:to-teal-600 transition font-medium shadow-sm">
            <Check className="w-3.5 h-3.5" /> Processar
          </button>
          <button onClick={onSendReminder} className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-purple-500 to-indigo-500 text-white rounded-xl text-sm hover:from-purple-600 hover:to-indigo-600 transition font-medium shadow-sm">
            <Bell className="w-3.5 h-3.5" /> Lembrete
          </button>
          <button onClick={() => { setBatchAction('status'); setShowBatchModal(true) }} className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl text-sm hover:from-sky-600 hover:to-indigo-600 transition font-medium shadow-sm">
            <GitMerge className="w-3.5 h-3.5" /> Atualizar
          </button>
          <button onClick={onGenerateReport} className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-xl text-sm hover:from-amber-600 hover:to-orange-600 transition font-medium shadow-sm">
            <FileText className="w-3.5 h-3.5" /> Relatório
          </button>
          <button onClick={onDelete} className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-rose-500 to-red-500 text-white rounded-xl text-sm hover:from-rose-600 hover:to-red-600 transition font-medium shadow-sm">
            <Trash2 className="w-3.5 h-3.5" /> Excluir
          </button>
          <button onClick={onClear} className="p-1.5 hover:bg-gray-100 rounded-lg transition">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>
      </div>

      {showBatchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 backdrop-blur-sm animate-fadeIn sm:p-4">
          <div className="max-h-[calc(100dvh-1rem)] w-full overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl sm:max-w-md sm:p-6">
            <h3 className="font-bold text-lg mb-4">Atualizar em Lote</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Campo</label>
                <select value={batchAction} onChange={(e) => setBatchAction(e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm">
                  <option value="">Selecione</option>
                  <option value="status">Status</option>
                  <option value="observacao">Observação</option>
                </select>
              </div>
              {batchAction === 'status' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Novo Status</label>
                  <select value={batchValue} onChange={(e) => setBatchValue(e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm">
                    <option value="">Selecione</option>
                    <option value="pendente">Pendente</option>
                    <option value="processada">Processada</option>
                    <option value="conciliada">Conciliada</option>
                    <option value="cancelada">Cancelada</option>
                  </select>
                </div>
              )}
              {batchAction === 'observacao' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Observação</label>
                  <textarea value={batchValue} onChange={(e) => setBatchValue(e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" rows={3} placeholder="Digite a observação..." />
                </div>
              )}
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button onClick={() => setShowBatchModal(false)} className="px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 text-sm">Cancelar</button>
              <button onClick={handleBatchAction} className="px-4 py-2 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-lg hover:from-sky-600 hover:to-indigo-600 text-sm">Aplicar em {selectedCount} itens</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

// =============================================
// COMPONENTE: TourGuide
// =============================================
const TourGuide = ({ isOpen, onClose, steps, currentStep, onNext, onPrev }) => {
  if (!isOpen || !steps[currentStep]) return null

  const step = steps[currentStep]
  const element = document.querySelector(step.target)
  const rect = element?.getBoundingClientRect()

  if (!rect) return null

  return (
    <div className="fixed inset-0 z-[100] pointer-events-none">
      <div className="fixed inset-0 bg-black/50 pointer-events-auto" onClick={onClose} />
      <div className="absolute bg-white rounded-2xl shadow-2xl p-5 pointer-events-auto animate-fadeIn" style={{ top: rect.bottom + 10, left: rect.left + rect.width / 2 - 150, width: 300 }}>
        <div className="flex items-center gap-2 mb-3">
          <Lightbulb className="w-5 h-5 text-amber-500" />
          <h4 className="font-bold text-gray-900">{step.title}</h4>
        </div>
        <p className="text-sm text-gray-600 mb-4">{step.description}</p>
        <div className="flex items-center justify-between">
          <div className="flex gap-1">
            {steps.map((_, idx) => (<div key={idx} className={`w-1.5 h-1.5 rounded-full ${idx === currentStep ? 'bg-sky-600' : 'bg-gray-300'}`} />))}
          </div>
          <div className="flex gap-2">
            {currentStep > 0 && <button onClick={onPrev} className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg hover:bg-gray-50">Anterior</button>}
            <button onClick={onNext} className="px-3 py-1.5 text-sm bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-lg hover:from-sky-600 hover:to-indigo-600">
              {currentStep === steps.length - 1 ? 'Concluir' : 'Próximo'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: VisaoPorConvenio
// =============================================
const VisaoPorConvenio = ({ conciliacoes, onViewDetails }) => {
  const [expandedConvenio, setExpandedConvenio] = useState(null)
  
  const conveniosMap = conciliacoes.reduce((acc, conc) => {
    const nome = conc.convenios?.nome || 'Outros'
    if (!acc[nome]) {
      acc[nome] = { nome, total: 0, quantidade: 0, valorPago: 0, valorGlosa: 0, valorTributos: 0, items: [], pagamentosRealizados: 0 }
    }
    acc[nome].total += conc.valor_cobrado || 0
    acc[nome].quantidade++
    acc[nome].valorPago += conc.valor_pago || 0
    acc[nome].valorGlosa += conc.valor_glosa || 0
    acc[nome].valorTributos += conc.valor_tributos || 0
    if (conc.data_pagamento_realizada) {
      acc[nome].pagamentosRealizados++
    }
    acc[nome].items.push(conc)
    return acc
  }, {})

  const conveniosList = Object.values(conveniosMap).sort((a, b) => b.total - a.total)

  return (
    <div className="space-y-4">
      {conveniosList.map((convenio) => (
        <div key={convenio.nome} className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
          <div className="p-4 bg-gradient-to-r from-gray-50 to-white cursor-pointer hover:bg-gray-50 transition flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" onClick={() => setExpandedConvenio(expandedConvenio === convenio.nome ? null : convenio.nome)}>
            <div className="flex-1">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-100 rounded-xl"><Building2 className="w-5 h-5 text-purple-600" /></div>
                <div>
                  <h3 className="font-semibold text-gray-900">{convenio.nome}</h3>
                  <p className="text-xs text-gray-500">{convenio.quantidade} conciliação(ões) - {convenio.pagamentosRealizados} pagas</p>
                </div>
              </div>
            </div>
            <div className="w-full text-left sm:w-auto sm:text-right">
              <p className="text-sm text-gray-500">Total Faturado</p>
              <p className="text-lg font-bold text-sky-600">R$ {convenio.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
            </div>
            <ChevronRight className={`w-5 h-5 text-gray-400 transition-transform ml-4 ${expandedConvenio === convenio.nome ? 'rotate-90' : ''}`} />
          </div>
          
          {expandedConvenio === convenio.nome && (
            <div className="border-t border-gray-100 p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4 mb-4 pb-4 border-b border-gray-100">
                <div className="text-center">
                  <p className="text-xs text-gray-500">Total Pago</p>
                  <p className="text-lg font-bold text-emerald-600">R$ {convenio.valorPago.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                  <p className="text-xs text-gray-400">{convenio.total > 0 ? ((convenio.valorPago / convenio.total) * 100).toFixed(1) : 0}%</p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-gray-500">Total Glosa</p>
                  <p className="text-lg font-bold text-rose-600">R$ {convenio.valorGlosa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                  <p className="text-xs text-gray-400">{convenio.total > 0 ? ((convenio.valorGlosa / convenio.total) * 100).toFixed(1) : 0}%</p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-gray-500">Total Tributos</p>
                  <p className="text-lg font-bold text-amber-600">R$ {convenio.valorTributos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                  <p className="text-xs text-gray-400">{convenio.total > 0 ? ((convenio.valorTributos / convenio.total) * 100).toFixed(1) : 0}%</p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-gray-500">Taxa de Conciliação</p>
                  <p className="text-lg font-bold text-sky-600">{convenio.total > 0 ? ((convenio.valorPago / convenio.total) * 100).toFixed(1) : 0}%</p>
                </div>
              </div>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {convenio.items.map((conc) => (
                  <div key={conc.id} className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between p-3 rounded-xl cursor-pointer hover:bg-gray-100 transition ${conc.data_pagamento_realizada ? 'bg-emerald-50/50' : 'bg-gray-50'}`} onClick={() => onViewDetails(conc)}>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-sm text-gray-900">{conc.numero_lote || 'N/A'}</p>
                        {conc.data_pagamento_realizada && (
                          <span className="text-[10px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-full flex items-center gap-1">
                            <CheckCircle className="w-2.5 h-2.5" /> Pago
                          </span>
                        )}
                        {conc.valor_tributos > 0 && (
                          <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full flex items-center gap-1">
                            <Receipt className="w-2.5 h-2.5" /> Trib
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500">{conc.unidades?.nome}</p>
                      <p className="text-xs text-gray-400">{formatarDataLocal(conc.data_competencia)}</p>
                    </div>
                    <div className="w-full text-left sm:w-auto sm:text-right">
                      <p className="font-semibold text-gray-900">R$ {(conc.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                      <StatusBadge status={conc.status} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

// =============================================
// COMPONENTE: TimelineInterativa
// =============================================
const TimelineInterativa = ({ conciliacoes, onViewDetails }) => {
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth())
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear())
  
  const anos = [...new Set(conciliacoes.map(c => new Date(c.data_competencia).getFullYear()).filter(Boolean))].sort((a, b) => b - a)
  const meses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
  
  const conciliacoesFiltradas = conciliacoes.filter(c => {
    if (!c.data_competencia) return false
    const data = new Date(c.data_competencia)
    return data.getMonth() === selectedMonth && data.getFullYear() === selectedYear
  })
  
  const timelineEvents = conciliacoesFiltradas.map(c => ({
    id: c.id, title: c.numero_lote, subtitle: `${c.convenios?.nome} - ${c.unidades?.nome}`,
    date: c.data_competencia, type: c.status, value: c.valor_cobrado, status: c.status,
    pagamentoRealizado: c.data_pagamento_realizada, tributos: c.valor_tributos || 0
  })).sort((a, b) => new Date(b.date) - new Date(a.date))
  
  const getStatusColor = (status) => {
    const colors = { 
      conciliada: 'border-emerald-500 bg-emerald-50', 
      conciliada_com_glosa: 'border-emerald-500 bg-emerald-50',
      pendente: 'border-amber-500 bg-amber-50', 
      processada: 'border-sky-500 bg-sky-50', 
      cancelada: 'border-rose-500 bg-rose-50' 
    }
    return colors[status] || 'border-gray-500 bg-gray-50'
  }
  
  const getStatusIcon = (status) => {
    const icons = { 
      conciliada: <CheckCircle className="w-4 h-4 text-emerald-600" />,
      conciliada_com_glosa: <CheckCircle className="w-4 h-4 text-emerald-600" />,
      pendente: <Clock className="w-4 h-4 text-amber-600" />, 
      processada: <RefreshCw className="w-4 h-4 text-sky-600" />, 
      cancelada: <X className="w-4 h-4 text-rose-600" /> 
    }
    return icons[status] || <AlertCircle className="w-4 h-4 text-gray-600" />
  }
  
  return (
    <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
      <div className="p-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
        <h3 className="font-semibold text-gray-900 flex items-center gap-2"><GitBranch className="w-4 h-4 text-sky-600" /> Timeline de Conciliações</h3>
        <div className="flex gap-2">
          <select value={selectedMonth} onChange={(e) => setSelectedMonth(parseInt(e.target.value))} className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm">
            {meses.map((mes, idx) => (<option key={idx} value={idx}>{mes}</option>))}
          </select>
          <select value={selectedYear} onChange={(e) => setSelectedYear(parseInt(e.target.value))} className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm">
            {anos.map(ano => (<option key={ano} value={ano}>{ano}</option>))}
          </select>
        </div>
      </div>
      
      <div className="p-4 space-y-4 max-h-[500px] overflow-y-auto">
        {timelineEvents.length === 0 ? (
          <div className="text-center py-8 text-gray-500"><p>Nenhuma conciliação encontrada para {meses[selectedMonth]}/{selectedYear}</p></div>
        ) : (
          timelineEvents.map((event, idx) => (
            <div key={event.id} className="relative pl-6 pb-4">
              {idx < timelineEvents.length - 1 && <div className="absolute left-2 top-6 bottom-0 w-px bg-gray-200"></div>}
              <div className={`absolute left-0 top-1 w-4 h-4 rounded-full border-2 ${getStatusColor(event.type)}`}>
                <div className="absolute -left-1 top-0.5">{getStatusIcon(event.type)}</div>
              </div>
              <div className={`rounded-xl p-3 ml-4 cursor-pointer hover:bg-gray-100 transition ${event.pagamentoRealizado ? 'bg-emerald-50/50' : 'bg-gray-50'}`} onClick={() => onViewDetails({ id: event.id })}>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-gray-900">{event.title}</p>
                      <StatusBadge status={event.status} />
                      {event.pagamentoRealizado && (
                        <span className="text-[10px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-full flex items-center gap-1">
                          <CheckCircle className="w-2.5 h-2.5" /> Pago
                        </span>
                      )}
                      {event.tributos > 0 && (
                        <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full flex items-center gap-1">
                          <Receipt className="w-2.5 h-2.5" /> Trib
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-1">{event.subtitle}</p>
                    <p className="text-xs text-gray-400 mt-1">{formatarDataLocal(event.date)}</p>
                    {event.tributos > 0 && (
                      <p className="text-xs text-amber-600 mt-1">Tributos: R$ {event.tributos.toLocaleString('pt-BR')}</p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-gray-900">R$ {event.value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: MapaCalor
// =============================================
const MapaCalor = ({ conciliacoes }) => {
  const [tipo, setTipo] = useState('faturamento')
  const diasSemana = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
  
  const dadosHeatmap = diasSemana.map((dia, diaIdx) => {
    const total = conciliacoes.reduce((sum, c) => {
      const data = c.data_pagamento_realizada || c.data_pagamento
      if (data) {
        const dataObj = new Date(data)
        if (dataObj.getDay() === diaIdx) {
          return sum + (tipo === 'faturamento' ? (c.valor_cobrado || 0) : 1)
        }
      }
      return sum
    }, 0)
    return { dia, total, diaIdx }
  })
  
  const maxTotal = Math.max(...dadosHeatmap.map(d => d.total), 1)
  const getIntensidade = (valor) => {
    const percent = (valor / maxTotal) * 100
    if (percent >= 75) return 'bg-red-500'
    if (percent >= 50) return 'bg-orange-500'
    if (percent >= 25) return 'bg-yellow-500'
    return 'bg-green-500'
  }
  
  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-gray-900 flex items-center gap-2"><Thermometer className="w-4 h-4 text-sky-600" /> Mapa de Calor - Pagamentos por Dia da Semana</h3>
        <select value={tipo} onChange={(e) => setTipo(e.target.value)} className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm">
          <option value="faturamento">Por Faturamento (R$)</option><option value="quantidade">Por Quantidade</option>
        </select>
      </div>
      <div className="grid grid-cols-7 gap-2">
        {dadosHeatmap.map((item) => (
          <div key={item.dia} className="text-center">
            <div className={`${getIntensidade(item.total)} rounded-xl p-3 text-white transition-all hover:scale-105`}>
              <p className="text-lg font-bold">{item.total.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}</p>
              <p className="text-xs font-medium">{item.dia}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 pt-3 border-t border-gray-100">
        <div className="flex items-center justify-center gap-2 text-xs text-gray-500">
          <div className="flex items-center gap-1"><div className="w-3 h-3 bg-green-500 rounded"></div><span>Baixo</span></div>
          <div className="flex items-center gap-1"><div className="w-3 h-3 bg-yellow-500 rounded"></div><span>Médio</span></div>
          <div className="flex items-center gap-1"><div className="w-3 h-3 bg-orange-500 rounded"></div><span>Alto</span></div>
          <div className="flex items-center gap-1"><div className="w-3 h-3 bg-red-500 rounded"></div><span>Muito Alto</span></div>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: LogAuditoria
// =============================================
const LogAuditoria = ({ isOpen, onClose, conciliacaoId }) => {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  
  useEffect(() => {
    if (isOpen && conciliacaoId) {
      const carregarLogs = async () => {
        setLoading(true)
        try {
          // Buscar logs reais do banco
          const { data, error } = await supabase
            .from('logs_auditoria')
            .select('*')
            .eq('conciliacao_id', conciliacaoId)
            .order('created_at', { ascending: false })
            .limit(50)
          
          if (error) {
            console.error('Erro ao buscar logs:', error)
            setLogs([])
          } else if (data && data.length > 0) {
            setLogs(data)
          } else {
            // Se não houver logs, mostrar mensagem
            setLogs([])
          }
        } catch (error) {
          console.error('Erro ao carregar logs:', error)
          setLogs([])
        } finally {
          setLoading(false)
        }
      }
      carregarLogs()
    }
  }, [isOpen, conciliacaoId])
  
  if (!isOpen) return null
  
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 backdrop-blur-sm animate-fadeIn sm:p-4">
      <div className="flex max-h-[calc(100dvh-1rem)] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:max-h-[85vh] sm:max-w-4xl">
        <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-sky-500 to-indigo-500">
          <div><h3 className="font-bold text-xl text-white flex items-center gap-2"><History className="w-5 h-5" /> Log de Auditoria</h3><p className="text-white/80 text-sm mt-1">Histórico completo de alterações</p></div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/20 rounded-xl transition"><X className="w-5 h-5 text-white" /></button>
        </div>
        <div className="p-5 overflow-y-auto max-h-[calc(85vh-120px)]">
          {loading ? (
            <div className="flex justify-center py-8"><Loader className="w-8 h-8 animate-spin text-sky-600" /></div>
          ) : logs.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <History className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p>Nenhum log encontrado para esta conciliação</p>
            </div>
          ) : (
            <div className="space-y-3">
              {logs.map((log) => (
                <div key={log.id} className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
                  <div className="p-2 bg-white rounded-lg"><Shield className="w-4 h-4 text-sky-600" /></div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <p className="font-medium text-gray-900">{log.acao || 'Alteração'}</p>
                      <p className="text-xs text-gray-400">{log.created_at ? new Date(log.created_at).toLocaleString('pt-BR') : 'N/A'}</p>
                    </div>
                    <p className="text-sm text-gray-600">{log.descricao || 'Sem descrição'}</p>
                    <p className="text-xs text-gray-500 mt-1">Usuário: {log.usuario || 'Sistema'}</p>
                    {log.detalhes && (
                      <pre className="mt-2 text-xs bg-white p-2 rounded-lg overflow-x-auto">
                        {JSON.stringify(log.detalhes, null, 2)}
                      </pre>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="p-5 border-t bg-gray-50 flex justify-end rounded-b-2xl">
          <button onClick={onClose} className="px-5 py-2 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl hover:from-sky-600 hover:to-indigo-600 transition font-medium">Fechar</button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function Conciliacao() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { tenantAtual, unidadeAtual } = useTenant()
  
  const [loading, setLoading] = useState(true)
  const [conciliacoes, setConciliacoes] = useState([])
  const [filteredConciliacoes, setFilteredConciliacoes] = useState([])
  const [stats, setStats] = useState({ total: 0, pendentes: 0, processadas: 0, conciliadas: 0, canceladas: 0, comGlosa: 0, comRecurso: 0, pagas: 0, comTributos: 0 })
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('todas')
  const [notaFilter, setNotaFilter] = useState('todas')
  const [protocoloFilter, setProtocoloFilter] = useState('todas')
  const [dateFilter, setDateFilter] = useState('todos')
  const [activeFilter, setActiveFilter] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [conciliacaoSelecionada, setConciliacaoSelecionada] = useState(null)
  const [selectedRows, setSelectedRows] = useState(new Set())
  const [selectAll, setSelectAll] = useState(false)
  const [viewMode, setViewMode] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.VIEW_MODE)
    if (typeof window !== 'undefined' && window.innerWidth < 768 && (!saved || saved === 'table')) return 'convenio'
    return saved || 'table'
  })
  const [sortField, setSortField] = useState(() => localStorage.getItem(STORAGE_KEYS.SORT_FIELD) || 'data_processamento')
  const [sortDirection, setSortDirection] = useState(() => localStorage.getItem(STORAGE_KEYS.SORT_DIRECTION) || 'desc')
  const [visibleColumns, setVisibleColumns] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.VISIBLE_COLUMNS)
    return saved ? JSON.parse(saved) : DEFAULT_VISIBLE_COLUMNS
  })
  const [columnWidths, setColumnWidths] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.COLUMN_WIDTHS)
    return saved ? JSON.parse(saved) : DEFAULT_COLUMN_WIDTHS
  })
  const [itemsPerPage, setItemsPerPage] = useState(25)
  const [currentPage, setCurrentPage] = useState(1)
  
  const [mostrarFiltrosAvancados, setMostrarFiltrosAvancados] = useState(false)
  const [filters, setFilters] = useState({})
  const [filtrosSalvos, setFiltrosSalvos] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.SAVED_FILTERS)
    return saved ? JSON.parse(saved) : []
  })
  const [tourAberto, setTourAberto] = useState(false)
  const [tourStep, setTourStep] = useState(0)
  const [logAuditoriaAberto, setLogAuditoriaAberto] = useState(false)
  const [conciliacaoLogId, setConciliacaoLogId] = useState(null)
  
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'n') { e.preventDefault(); navigate('/conciliacao/nova') }
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') { e.preventDefault(); document.getElementById('search-input')?.focus() }
      if ((e.ctrlKey || e.metaKey) && e.key === 'r') { e.preventDefault(); carregarConciliacoes() }
      if ((e.ctrlKey || e.metaKey) && e.key === 'a') { e.preventDefault(); if (filteredConciliacoes.length > 0) setSelectedRows(new Set(filteredConciliacoes.map(c => c.id))) }
      if (e.key === 'Escape') { setSelectedRows(new Set()); setSearchTerm('') }
      if ((e.ctrlKey || e.metaKey) && e.key === 'e') { e.preventDefault(); handleExport() }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [filteredConciliacoes])
  
  useEffect(() => {
    const tourVisto = localStorage.getItem('tour_visto')
    if (!tourVisto) setTimeout(() => setTourAberto(true), 1000)
  }, [])
  
  const tourSteps = [
    { target: '.stats-cards', title: 'Dashboard de Métricas', description: 'Acompanhe os principais indicadores da sua conciliação' },
    { target: '.search-bar', title: 'Busca Rápida', description: 'Use Ctrl+F para focar rapidamente na busca' },
    { target: '.filter-buttons', title: 'Filtros Avançados', description: 'Filtre por status, período, valores e muito mais' },
    { target: '.view-mode-buttons', title: 'Modos de Visualização', description: 'Alterne entre os diferentes modos de visualização' }
  ]
  
  const handleNextTour = () => {
    if (tourStep === tourSteps.length - 1) { setTourAberto(false); localStorage.setItem('tour_visto', 'true') }
    else setTourStep(tourStep + 1)
  }
  
  const handlePrevTour = () => { if (tourStep > 0) setTourStep(tourStep - 1) }
  
  const carregarConciliacoes = async () => {
    setLoading(true)
    try {
      const tenantId = tenantAtual?.id
      if (!tenantId) { setConciliacoes([]); setLoading(false); return }
      
      let query = supabase.from('conciliacoes')
        .select('*')
        .eq('tenant_id', tenantId)
        .order(sortField, { ascending: sortDirection === 'asc' })
      
      if (unidadeAtual?.id) query = query.eq('unidade_id', unidadeAtual.id)
      
      const { data: conciliacoesData, error } = await query
      if (error) throw error
      
      if (!conciliacoesData?.length) { setConciliacoes([]); setLoading(false); return }
      
      const unidadeIds = [...new Set(conciliacoesData.map(c => c.unidade_id).filter(Boolean))]
      const convenioIds = [...new Set(conciliacoesData.map(c => c.convenio_id).filter(Boolean))]
      
      const [unidadesResult, conveniosResult] = await Promise.all([
        unidadeIds.length ? supabase.from('unidades').select('id, nome').in('id', unidadeIds) : { data: [] },
        convenioIds.length ? supabase.from('convenios').select('id, nome').in('id', convenioIds) : { data: [] }
      ])
      
      const unidadesMap = (unidadesResult.data || []).reduce((acc, u) => ({ ...acc, [u.id]: u }), {})
      const conveniosMap = (conveniosResult.data || []).reduce((acc, c) => ({ ...acc, [c.id]: c }), {})
      
      const conciliacoesCompletas = conciliacoesData.map(c => ({ 
        ...c, 
        unidades: unidadesMap[c.unidade_id] || { nome: 'N/A' }, 
        convenios: conveniosMap[c.convenio_id] || { nome: 'N/A' } 
      }))
      
      setConciliacoes(conciliacoesCompletas)
      
      setStats({
        total: conciliacoesCompletas.length,
        pendentes: conciliacoesCompletas.filter(c => c.status === 'pendente').length,
        processadas: conciliacoesCompletas.filter(c => c.status === 'processada').length,
        conciliadas: conciliacoesCompletas.filter(c => c.status === 'conciliada' || c.status === 'conciliada_com_glosa').length,
        canceladas: conciliacoesCompletas.filter(c => c.status === 'cancelada').length,
        comGlosa: conciliacoesCompletas.filter(c => c.valor_glosa > 0).length,
        comRecurso: conciliacoesCompletas.filter(c => c.valor_recurso > 0).length,
        pagas: conciliacoesCompletas.filter(c => c.data_pagamento_realizada !== null && c.data_pagamento_realizada !== undefined).length,
        comTributos: conciliacoesCompletas.filter(c => c.valor_tributos > 0).length
      })
    } catch (error) { 
      console.error('Erro:', error); 
      notify.error('Erro ao carregar conciliações') 
    } finally { 
      setLoading(false) 
    }
  }
  
  const filtrarConciliacoes = () => {
    let filtered = [...conciliacoes]
    if (searchTerm) filtered = filtered.filter(c => 
      c.numero_lote?.toLowerCase().includes(searchTerm.toLowerCase()) || 
      c.unidades?.nome?.toLowerCase().includes(searchTerm.toLowerCase()) || 
      c.convenios?.nome?.toLowerCase().includes(searchTerm.toLowerCase())
    )
    
    if (statusFilter !== 'todas') {
      if (statusFilter === 'pendentes') filtered = filtered.filter(c => c.status === 'pendente')
      else if (statusFilter === 'processadas') filtered = filtered.filter(c => c.status === 'processada')
      else if (statusFilter === 'conciliadas') filtered = filtered.filter(c => c.status === 'conciliada' || c.status === 'conciliada_com_glosa')
      else if (statusFilter === 'canceladas') filtered = filtered.filter(c => c.status === 'cancelada')
      else if (statusFilter === 'com_glosa') filtered = filtered.filter(c => c.valor_glosa > 0)
      else if (statusFilter === 'com_recurso') filtered = filtered.filter(c => c.valor_recurso > 0)
      else if (statusFilter === 'pagas') filtered = filtered.filter(c => c.data_pagamento_realizada !== null && c.data_pagamento_realizada !== undefined)
      else if (statusFilter === 'com_tributos') filtered = filtered.filter(c => c.valor_tributos > 0)
    }
    
    if (notaFilter === 'pendentes') filtered = filtered.filter(c => !temNotaFiscal(c))
    else if (notaFilter === 'anexadas') filtered = filtered.filter(c => temNotaFiscal(c))
    if (protocoloFilter === 'pendentes') filtered = filtered.filter(c => !temProtocolo(c))
    else if (protocoloFilter === 'anexados') filtered = filtered.filter(c => temProtocolo(c))
    
    if (dateFilter === 'hoje') { 
      const hoje = new Date().toDateString(); 
      filtered = filtered.filter(c => new Date(c.created_at).toDateString() === hoje) 
    } else if (dateFilter === 'semana') { 
      const umaSemana = new Date(); 
      umaSemana.setDate(umaSemana.getDate() - 7); 
      filtered = filtered.filter(c => new Date(c.created_at) >= umaSemana) 
    } else if (dateFilter === 'mes') { 
      const umMes = new Date(); 
      umMes.setMonth(umMes.getMonth() - 1); 
      filtered = filtered.filter(c => new Date(c.created_at) >= umMes) 
    }
    
    if (filters.valorMin) filtered = filtered.filter(c => (c.valor_cobrado || 0) >= parseFloat(filters.valorMin))
    if (filters.valorMax) filtered = filtered.filter(c => (c.valor_cobrado || 0) <= parseFloat(filters.valorMax))
    if (filters.tributosAcima) filtered = filtered.filter(c => (c.valor_tributos || 0) >= parseFloat(filters.tributosAcima))
    
    setFilteredConciliacoes(filtered)
    setCurrentPage(1)
    setSelectedRows(new Set())
  }
  
  useEffect(() => { if (tenantAtual?.id) carregarConciliacoes() }, [tenantAtual?.id, unidadeAtual?.id, sortField, sortDirection])
  useEffect(() => { filtrarConciliacoes() }, [conciliacoes, searchTerm, statusFilter, notaFilter, protocoloFilter, dateFilter, filters])
  
  const handleSort = (field) => {
    if (sortField === field) setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')
    else { setSortField(field); setSortDirection('asc') }
    carregarConciliacoes()
  }
  
  const handleResizeColumn = (columnKey, newWidth) => setColumnWidths(prev => ({ ...prev, [columnKey]: Math.max(60, newWidth) }))
  const handleToggleColumn = (columnKey) => setVisibleColumns(prev => ({ ...prev, [columnKey]: !prev[columnKey] }))
  const handleResetColumns = () => setVisibleColumns(DEFAULT_VISIBLE_COLUMNS)
  
  const handleSelectRow = (id) => {
    const newSelected = new Set(selectedRows)
    if (newSelected.has(id)) newSelected.delete(id)
    else newSelected.add(id)
    setSelectedRows(newSelected)
  }
  
  const handleSelectAll = () => {
    if (selectAll) setSelectedRows(new Set())
    else setSelectedRows(new Set(filteredConciliacoes.map(c => c.id)))
    setSelectAll(!selectAll)
  }
  
  const handleExport = () => {
    if (filteredConciliacoes.length === 0) { notify.error('Nenhuma conciliação para exportar'); return }
    try {
      const headers = ['ID', 'Pré-Nota', 'Convênio', 'Valor', 'Valor Pago', 'Valor Glosa', 'Valor Tributos', 'Apresentação', 'Previsão', 'Data Pagamento', 'Competência', 'Status', 'Unidade', 'Nota Fiscal', 'Protocolo']
      const rows = filteredConciliacoes.map(c => [
        c.id?.substring(0, 8), c.numero_lote || '', c.convenios?.nome || '',
        (c.valor_cobrado || 0).toFixed(2), (c.valor_pago || 0).toFixed(2),
        (c.valor_glosa || 0).toFixed(2), (c.valor_tributos || 0).toFixed(2),
        formatarDataLocal(c.data_processamento), formatarDataLocal(c.data_pagamento),
        formatarDataLocal(c.data_pagamento_realizada), formatarDataLocal(c.data_competencia),
        c.status, c.unidades?.nome || '',
        temNotaFiscal(c) ? 'Sim' : 'Não', temProtocolo(c) ? 'Sim' : 'Não'
      ])
      const csv = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n')
      const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `conciliacoes_${new Date().toISOString().split('T')[0]}.csv`
      a.click()
      URL.revokeObjectURL(url)
      notify.success(`📊 ${filteredConciliacoes.length} conciliação(ões) exportada(s)!`)
    } catch (error) { notify.error('Erro ao exportar') }
  }
  
  const handleMassExport = () => handleExport()
  const handleMassDelete = async () => {
    if (selectedRows.size === 0) return notify.error('Nenhuma conciliação selecionada')
    if (!await swalConfirmText(`Excluir ${selectedRows.size} conciliação(ões)?`)) return
    try {
      for (const id of selectedRows) await supabase.from('conciliacoes').delete().eq('id', id)
      notify.success(`${selectedRows.size} conciliação(ões) excluída(s)!`)
      setSelectedRows(new Set())
      carregarConciliacoes()
    } catch (error) { notify.error('Erro ao excluir') }
  }
  
  const handleMassArchive = async () => {
    if (selectedRows.size === 0) return notify.error('Nenhuma conciliação selecionada')
    if (!await swalConfirmText(`Arquivar ${selectedRows.size} conciliação(ões)?`)) return
    try {
      for (const id of selectedRows) await supabase.from('conciliacoes').update({ status: 'cancelada' }).eq('id', id)
      notify.success(`${selectedRows.size} conciliação(ões) arquivada(s)!`)
      setSelectedRows(new Set())
      carregarConciliacoes()
    } catch (error) { notify.error('Erro ao arquivar') }
  }
  
  const handleMarkAsProcessed = async () => {
    if (selectedRows.size === 0) return notify.error('Nenhuma conciliação selecionada')
    try {
      for (const id of selectedRows) await supabase.from('conciliacoes').update({ status: 'processada' }).eq('id', id)
      notify.success(`${selectedRows.size} conciliação(ões) processada(s)!`)
      setSelectedRows(new Set())
      carregarConciliacoes()
    } catch (error) { notify.error('Erro ao processar') }
  }
  
  const handleSendReminder = () => notify.success(`Lembrete enviado para ${selectedRows.size} conciliação(ões)!`)
  
  const handleBatchUpdate = async (campo, valor) => {
    if (selectedRows.size === 0) return
    try {
      const updateData = campo === 'status' ? { status: valor } : { observacoes: valor }
      for (const id of selectedRows) await supabase.from('conciliacoes').update(updateData).eq('id', id)
      notify.success(`${selectedRows.size} conciliação(ões) atualizada(s)!`)
      setSelectedRows(new Set())
      carregarConciliacoes()
    } catch (error) { notify.error('Erro ao atualizar') }
  }
  
  const handleGenerateReport = () => {
    const selected = conciliacoes.filter(c => selectedRows.has(c.id))
    const totalValor = selected.reduce((sum, c) => sum + (c.valor_cobrado || 0), 0)
    const totalPago = selected.reduce((sum, c) => sum + (c.valor_pago || 0), 0)
    const totalTributos = selected.reduce((sum, c) => sum + (c.valor_tributos || 0), 0)
    const pagas = selected.filter(c => c.data_pagamento_realizada).length
    
    const report = `Relatório de Conciliações Selecionadas
Data: ${new Date().toLocaleString('pt-BR')}
Total: ${selected.length}
Pagas: ${pagas}
Valor total: R$ ${totalValor.toLocaleString('pt-BR')}
Valor pago: R$ ${totalPago.toLocaleString('pt-BR')}
Tributos: R$ ${totalTributos.toLocaleString('pt-BR')}
`
    const blob = new Blob([report], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `relatorio_conciliacoes_${new Date().toISOString().split('T')[0]}.txt`
    a.click()
    URL.revokeObjectURL(url)
    notify.success('Relatório gerado!')
  }
  
  const handleFilterChange = (key, value) => setFilters(prev => ({ ...prev, [key]: value }))
  const handleClearFilters = () => { setFilters({}); setSearchTerm(''); setStatusFilter('todas'); setNotaFilter('todas'); setProtocoloFilter('todas'); setDateFilter('todos'); setActiveFilter(null) }
  
  const handleSalvarFiltro = async () => {
    const nome = await swalPromptText('Nome do filtro:')
    if (nome) {
      const novoFiltro = { id: Date.now(), nome, filters: { searchTerm, statusFilter, notaFilter, protocoloFilter, dateFilter, ...filters } }
      setFiltrosSalvos([...filtrosSalvos, novoFiltro])
      localStorage.setItem(STORAGE_KEYS.SAVED_FILTERS, JSON.stringify([...filtrosSalvos, novoFiltro]))
      notify.success('Filtro salvo!')
    }
  }
  
  const handleCarregarFiltro = (filtro) => {
    setSearchTerm(filtro.filters.searchTerm || '')
    setStatusFilter(filtro.filters.statusFilter || 'todas')
    setNotaFilter(filtro.filters.notaFilter || 'todas')
    setProtocoloFilter(filtro.filters.protocoloFilter || 'todas')
    setDateFilter(filtro.filters.dateFilter || 'todos')
    setFilters(filtro.filters.filters || {})
    notify.success(`Filtro "${filtro.nome}" aplicado!`)
  }
  
  const handleRemoverFiltroSalvo = (id) => {
    const novos = filtrosSalvos.filter(f => f.id !== id)
    setFiltrosSalvos(novos)
    localStorage.setItem(STORAGE_KEYS.SAVED_FILTERS, JSON.stringify(novos))
    notify.success('Filtro removido!')
  }
  
  const handleViewConciliacao = (conc) => { 
    if (!conc || !conc.id) {
      notify.error('Conciliação inválida')
      return
    }
    setConciliacaoSelecionada(conc); 
    setModalOpen(true) 
  }
  
  const filtrarPorStatus = (statusKey, filterValue) => {
    if (activeFilter === statusKey) { setActiveFilter(null); setStatusFilter('todas') }
    else { setActiveFilter(statusKey); setStatusFilter(filterValue) }
  }
  
  const pagination = { current: currentPage, itemsPerPage, totalPages: Math.ceil(filteredConciliacoes.length / itemsPerPage) }
  const notasPendentesCount = conciliacoes.filter(c => !temNotaFiscal(c)).length
  const protocolosPendentesCount = conciliacoes.filter(c => !temProtocolo(c)).length
  
  if (loading) return <div className="flex items-center justify-center h-screen"><div className="w-12 h-12 border-3 border-sky-500 border-t-transparent rounded-full animate-spin"></div></div>
  
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="bg-white border-b border-gray-100 px-4 py-3 sm:px-6 sm:py-4 sticky top-0 z-10 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-sky-700 to-indigo-700 bg-clip-text text-transparent flex items-center gap-2">
              <div className="p-2 bg-gradient-to-r from-sky-500 to-indigo-500 rounded-xl shadow-md"><FileText className="w-5 h-5 text-white" /></div>
              Conciliações
            </h1>
            <p className="hidden text-sm text-gray-500 mt-1 items-center gap-2 sm:flex">
              <Keyboard className="w-3 h-3" /> Atalhos: Ctrl+N (nova) | Ctrl+F (buscar) | Ctrl+R (recarregar) | Ctrl+A (selecionar) | Esc (limpar)
            </p>
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto sm:gap-3">
            <button onClick={() => setTourAberto(true)} className="p-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition shadow-sm"><HelpCircle className="w-4 h-4 text-gray-600" /></button>
            <button onClick={() => navigate('/conciliacao/nova')} className="flex flex-1 items-center justify-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl hover:from-emerald-600 hover:to-teal-600 transition shadow-md font-medium sm:flex-none">
              <Plus className="w-4 h-4" /> Nova
            </button>
          </div>
        </div>
      </div>
      
      <div className="p-3 sm:p-6">
        <div className="stats-cards -mx-1 mb-6 flex gap-3 overflow-x-auto px-1 pb-1 scrollbar-none lg:mx-0 lg:grid lg:grid-cols-10 lg:overflow-visible lg:px-0 lg:pb-0">
          <StatCard title="Total" value={stats.total} icon={FileText} color="blue" active={activeFilter === 'total'} onClick={() => filtrarPorStatus('total', 'todas')} />
          <StatCard title="Pendentes" value={stats.pendentes} icon={Clock} color="yellow" active={activeFilter === 'pendentes'} onClick={() => filtrarPorStatus('pendentes', 'pendentes')} />
          <StatCard title="Processadas" value={stats.processadas} icon={RefreshCw} color="blue" active={activeFilter === 'processadas'} onClick={() => filtrarPorStatus('processadas', 'processadas')} />
          <StatCard title="Finalizadas" value={stats.conciliadas} icon={CheckCircle} color="green" active={activeFilter === 'conciliadas'} onClick={() => filtrarPorStatus('conciliadas', 'conciliadas')} />
          <StatCard title="Canceladas" value={stats.canceladas} icon={X} color="red" active={activeFilter === 'canceladas'} onClick={() => filtrarPorStatus('canceladas', 'canceladas')} />
          <StatCard title="Pagas" value={stats.pagas} icon={Calendar} color="teal" active={activeFilter === 'pagas'} onClick={() => filtrarPorStatus('pagas', 'pagas')} />
          <StatCard title="Com Glosa" value={stats.comGlosa} icon={AlertCircle} color="orange" active={activeFilter === 'com_glosa'} onClick={() => filtrarPorStatus('com_glosa', 'com_glosa')} />
          <StatCard title="Com Recurso" value={stats.comRecurso} icon={FileWarning} color="purple" active={activeFilter === 'com_recurso'} onClick={() => filtrarPorStatus('com_recurso', 'com_recurso')} />
          <StatCard title="Com Tributos" value={stats.comTributos} icon={Receipt} color="amber" active={activeFilter === 'com_tributos'} onClick={() => filtrarPorStatus('com_tributos', 'com_tributos')} />
          <StatCard title="% Conciliação" value={`${stats.total > 0 ? ((stats.conciliadas / stats.total) * 100).toFixed(0) : 0}%`} icon={TrendingUp} color="teal" active={false} onClick={() => {}} />
        </div>
        
        <div className="search-bar bg-white rounded-xl border border-gray-100 p-4 mb-4 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative w-full flex-1 sm:min-w-[250px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input id="search-input" type="text" placeholder="Buscar... (Ctrl+F)" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm bg-gray-50 focus:bg-white focus:ring-2 focus:ring-sky-500 transition" />
            </div>
            
            <div className="filter-buttons grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
              <button onClick={() => setMostrarFiltrosAvancados(!mostrarFiltrosAvancados)} className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm transition ${mostrarFiltrosAvancados ? 'bg-sky-600 text-white' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'}`}>
                <Sliders className="w-4 h-4" /> Filtros Avançados
              </button>
              <button onClick={handleSalvarFiltro} className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 text-gray-700 text-sm"><Save className="w-4 h-4" /> Salvar Filtro</button>
              {filtrosSalvos.length > 0 && (
                <div className="relative group">
                  <button className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 text-gray-700 text-sm"><Bookmark className="w-4 h-4" /> Filtros Salvos</button>
                  <div className="absolute top-full left-0 mt-2 w-64 bg-white rounded-xl shadow-lg border border-gray-100 py-2 hidden group-hover:block group-focus-within:block z-50">
                    {filtrosSalvos.map(filtro => (
                      <div key={filtro.id} className="flex items-center justify-between px-4 py-2 hover:bg-gray-50">
                        <button onClick={() => handleCarregarFiltro(filtro)} className="text-sm text-gray-700 flex-1 text-left">{filtro.nome}</button>
                        <button onClick={() => handleRemoverFiltroSalvo(filtro.id)} className="text-rose-500 hover:text-rose-700"><Trash2 className="w-3 h-3" /></button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            
            <FilterDropdown options={[
              { value: 'todas', label: 'Todas' }, 
              { value: 'pendentes', label: 'Pendentes' }, 
              { value: 'processadas', label: 'Processadas' }, 
              { value: 'conciliadas', label: 'Conciliadas' }, 
              { value: 'canceladas', label: 'Canceladas' },
              { value: 'pagas', label: 'Pagas' },
              { value: 'com_glosa', label: 'Com Glosa' }, 
              { value: 'com_recurso', label: 'Com Recurso' },
              { value: 'com_tributos', label: 'Com Tributos' }
            ]} value={statusFilter} onChange={(val) => { setStatusFilter(val); setActiveFilter(val === 'todas' ? null : val) }} label="Status" />
            <FilterDropdown options={[{ value: 'todas', label: 'Todas' }, { value: 'pendentes', label: 'Notas Pendentes' }, { value: 'anexadas', label: 'Notas Anexadas' }]} value={notaFilter} onChange={setNotaFilter} label="Nota Fiscal" count={notaFilter === 'pendentes' ? notasPendentesCount : 0} />
            <FilterDropdown options={[{ value: 'todas', label: 'Todas' }, { value: 'pendentes', label: 'Protocolos Pendentes' }, { value: 'anexados', label: 'Protocolos Anexados' }]} value={protocoloFilter} onChange={setProtocoloFilter} label="Protocolo" count={protocoloFilter === 'pendentes' ? protocolosPendentesCount : 0} />
            <FilterDropdown options={[{ value: 'todos', label: 'Todos' }, { value: 'hoje', label: 'Hoje' }, { value: 'semana', label: 'Esta Semana' }, { value: 'mes', label: 'Este Mês' }]} value={dateFilter} onChange={setDateFilter} label="Período" />
            
            <div className="flex items-center gap-2 text-sm text-gray-500 bg-gray-50 px-3 py-2 rounded-xl"><Calendar className="w-4 h-4" /> {new Date().toLocaleDateString('pt-BR')}</div>
          </div>
        </div>
        
        <FiltrosAvancados filters={filters} onFilterChange={handleFilterChange} onClearFilters={handleClearFilters} isOpen={mostrarFiltrosAvancados} />
        
        <div className="view-mode-buttons -mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-none">
          {['table', 'kanban', 'calendar', 'gantt', 'convenio', 'timeline', 'heatmap'].map(mode => (
            <button key={mode} onClick={() => setViewMode(mode)} className={`shrink-0 p-2 px-4 rounded-xl text-sm transition ${viewMode === mode ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white' : 'bg-white border border-gray-200 text-gray-600'}`}>
              {mode === 'table' && <List className="w-4 h-4 inline mr-1" />}
              {mode === 'kanban' && <LayoutGrid className="w-4 h-4 inline mr-1" />}
              {mode === 'calendar' && <Calendar className="w-4 h-4 inline mr-1" />}
              {mode === 'gantt' && <Layout className="w-4 h-4 inline mr-1" />}
              {mode === 'convenio' && <Users className="w-4 h-4 inline mr-1" />}
              {mode === 'timeline' && <GitBranch className="w-4 h-4 inline mr-1" />}
              {mode === 'heatmap' && <Thermometer className="w-4 h-4 inline mr-1" />}
              {mode.charAt(0).toUpperCase() + mode.slice(1)}
            </button>
          ))}
        </div>
        
        {viewMode === 'table' && <TableView conciliacoes={filteredConciliacoes} columns={COLUMNS} visibleColumns={visibleColumns} columnWidths={columnWidths} sortField={sortField} sortDirection={sortDirection} onSort={handleSort} onResizeColumn={handleResizeColumn} onViewDetails={handleViewConciliacao} onRefresh={carregarConciliacoes} profile={profile} selectedRows={selectedRows} onSelectRow={handleSelectRow} onSelectAll={handleSelectAll} selectAll={selectAll} pagination={pagination} onPageChange={setCurrentPage} onItemsPerPageChange={setItemsPerPage} />}
        {viewMode === 'kanban' && <KanbanView conciliacoes={filteredConciliacoes} onViewDetails={handleViewConciliacao} onRefresh={carregarConciliacoes} profile={profile} />}
        {viewMode === 'calendar' && <CalendarView conciliacoes={filteredConciliacoes} onViewDetails={handleViewConciliacao} />}
        {viewMode === 'gantt' && <GanttView conciliacoes={filteredConciliacoes} onViewDetails={handleViewConciliacao} />}
        {viewMode === 'convenio' && <VisaoPorConvenio conciliacoes={filteredConciliacoes} onViewDetails={handleViewConciliacao} />}
        {viewMode === 'timeline' && <TimelineInterativa conciliacoes={filteredConciliacoes} onViewDetails={handleViewConciliacao} />}
        {viewMode === 'heatmap' && <MapaCalor conciliacoes={filteredConciliacoes} />}
      </div>
      
      {selectedRows.size > 0 && <MassActionsBar selectedCount={selectedRows.size} onExport={handleMassExport} onDelete={handleMassDelete} onArchive={handleMassArchive} onClear={() => setSelectedRows(new Set())} onMarkAsProcessed={handleMarkAsProcessed} onSendReminder={handleSendReminder} onBatchUpdate={handleBatchUpdate} onGenerateReport={handleGenerateReport} />}
      
      {/* Modal de Detalhes com tratamento de erro */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[calc(100dvh-2rem)] overflow-hidden mx-3 sm:mx-4">
            <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-sky-500 to-indigo-500">
              <h2 className="font-bold text-xl text-white">Detalhes da Conciliação</h2>
              <div className="flex gap-2">
                {conciliacaoSelecionada && (
                  <button 
                    onClick={() => { 
                      setModalOpen(false); 
                      setConciliacaoLogId(conciliacaoSelecionada.id); 
                      setLogAuditoriaAberto(true) 
                    }} 
                    className="p-1.5 hover:bg-white/20 rounded-lg transition"
                  >
                    <History className="w-5 h-5 text-white" />
                  </button>
                )}
                <button 
                  onClick={() => setModalOpen(false)} 
                  className="p-1.5 hover:bg-white/20 rounded-lg transition"
                >
                  <X className="w-5 h-5 text-white" />
                </button>
              </div>
            </div>
            
            {!conciliacaoSelecionada ? (
              <div className="p-8 text-center">
                <AlertCircle className="w-12 h-12 text-rose-500 mx-auto mb-3" />
                <p className="text-gray-600">Conciliação não encontrada</p>
                <button 
                  onClick={() => setModalOpen(false)} 
                  className="mt-4 px-4 py-2 bg-sky-500 text-white rounded-lg hover:bg-sky-600 transition"
                >
                  Fechar
                </button>
              </div>
            ) : (
              <div className="p-4 sm:p-6 overflow-y-auto max-h-[calc(100dvh-10rem)]">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 mb-5">
                  <div className="bg-gray-50 p-4 rounded-xl">
                    <p className="text-xs text-gray-500 mb-1">Unidade</p>
                    <p className="font-semibold text-gray-900">{conciliacaoSelecionada.unidades?.nome || 'N/A'}</p>
                  </div>
                  <div className="bg-gray-50 p-4 rounded-xl">
                    <p className="text-xs text-gray-500 mb-1">Convênio</p>
                    <p className="font-semibold text-gray-900">{conciliacaoSelecionada.convenios?.nome || 'N/A'}</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 mb-5">
                  <div className="bg-gray-50 p-4 rounded-xl">
                    <p className="text-xs text-gray-500 mb-1">Pré-Nota</p>
                    <p className="font-semibold text-gray-900">{conciliacaoSelecionada.numero_lote || 'N/A'}</p>
                  </div>
                  <div className="bg-gray-50 p-4 rounded-xl">
                    <p className="text-xs text-gray-500 mb-1">Protocolo</p>
                    <p className="font-semibold text-gray-900">{conciliacaoSelecionada.protocolo || 'N/A'}</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 mb-5">
                  <div className="bg-gray-50 p-4 rounded-xl">
                    <p className="text-xs text-gray-500 mb-1">Data Pagamento</p>
                    <p className="font-semibold text-gray-900">
                      {conciliacaoSelecionada.data_pagamento_realizada 
                        ? formatarDatasPagamento(conciliacaoSelecionada.data_pagamento_realizada)
                        : <span className="text-amber-600">Não registrado</span>
                      }
                    </p>
                  </div>
                  <div className="bg-gray-50 p-4 rounded-xl">
                    <p className="text-xs text-gray-500 mb-1">Previsão de Pagamento</p>
                    <p className="font-semibold text-gray-900">{formatarDataLocal(conciliacaoSelecionada.data_pagamento)}</p>
                  </div>
                </div>
                <div className="bg-gradient-to-r from-sky-50 to-indigo-50 rounded-xl p-5 mb-5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                    <div>
                      <p className="text-xs text-gray-500 mb-1">Valor Cobrado</p>
                      <p className="text-2xl font-bold text-sky-600">
                        R$ {(conciliacaoSelecionada.valor_cobrado || 0).toLocaleString('pt-BR')}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 mb-1">Valor Pago</p>
                      <p className="text-2xl font-bold text-emerald-600">
                        R$ {(conciliacaoSelecionada.valor_pago || 0).toLocaleString('pt-BR')}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 mb-1">Tributos/Retenções</p>
                      <p className="text-2xl font-bold text-amber-600">
                        R$ {(conciliacaoSelecionada.valor_tributos || 0).toLocaleString('pt-BR')}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 mb-1">Valor Glosa</p>
                      <p className="text-2xl font-bold text-rose-600">
                        R$ {(conciliacaoSelecionada.valor_glosa || 0).toLocaleString('pt-BR')}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 mb-1">Valor Recurso</p>
                      <p className="text-2xl font-bold text-purple-600">
                        R$ {(conciliacaoSelecionada.valor_recurso || 0).toLocaleString('pt-BR')}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-gray-500">Status:</p>
                  <StatusBadge status={conciliacaoSelecionada.status} />
                  {!temNotaFiscal(conciliacaoSelecionada) && (
                    <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">Nota Fiscal Pendente</span>
                  )}
                  {!temProtocolo(conciliacaoSelecionada) && (
                    <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">Protocolo Pendente</span>
                  )}
                  {conciliacaoSelecionada.valor_tributos > 0 && (
                    <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                      <Receipt className="w-3 h-3" /> Tributos
                    </span>
                  )}
                  {conciliacaoSelecionada.data_pagamento_realizada && (
                    <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                      <CheckCircle className="w-3 h-3" /> Pagamento Realizado
                    </span>
                  )}
                </div>
              </div>
            )}
            
            <div className="p-5 border-t bg-gray-50 flex justify-end rounded-b-2xl">
              <button 
                onClick={() => setModalOpen(false)} 
                className="px-5 py-2 border border-gray-200 rounded-xl hover:bg-white text-gray-700 transition font-medium"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
      
      <TourGuide isOpen={tourAberto} onClose={() => { setTourAberto(false); localStorage.setItem('tour_visto', 'true') }} steps={tourSteps} currentStep={tourStep} onNext={handleNextTour} onPrev={handlePrevTour} />
      
      <LogAuditoria isOpen={logAuditoriaAberto} onClose={() => { setLogAuditoriaAberto(false); setConciliacaoLogId(null) }} conciliacaoId={conciliacaoLogId} />
    </div>
  )
}
