// = ============================================
// RELATORIOS.jsx - VERSÃO CORRIGIDA COM VALORES REAIS POR DATA
// Adicionado: Tributos NF (6,15%) e duas colunas de valor líquido
// =============================================

import { useState, useEffect, useRef, useMemo } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import { Download, Filter, ChevronDown, Check, RefreshCw, TrendingUp, TrendingDown, PieChart, Activity, DollarSign, AlertCircle, CheckCircle, Clock, Printer, Eye, ChevronRight, Zap, Target, Award, Percent, Gauge, ClipboardList, Stethoscope, LayoutDashboard, Brain, AlertTriangle, Info, Coins, TrendingUp as TrendingUpIcon, ArrowUp, ArrowDown, Circle, Maximize2, Minimize2, X, Loader, Search, Grid, List, Layers, Sparkles, Gift, Star, Medal, Trophy, Crown, Rocket, Heart, Smile, ExternalLink, ArrowUpDown, Hash, FileCheck, XCircle, Scale } from 'lucide-react'
import { RelatorioClinicoIcon as BarChart3, DocumentoClinicoIcon as FileText, AgendaClinicaIcon as Calendar, UnidadeClinicaIcon as Building2, PacienteIcon as Users, FinanceiroClinicoIcon as Wallet, NotaFiscalIcon as Receipt, HistoricoGuiasIcon as History, AjudaIcon as HelpCircle } from '../../components/layout/MedSyncCoreIcons'
import { ConvenioCardIcon as CreditCard, TabelaTissIcon as FileSpreadsheet, GuiaAutorizadaIcon as ShieldCheck } from '../../components/layout/MedSyncTissIcons'
import {
  LineChart, Line, BarChart, Bar, PieChart as RePieChart, Pie,
  XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer,
  Cell, AreaChart, Area, ComposedChart, RadarChart, Radar, PolarGrid, PolarAngleAxis
} from 'recharts'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import { extrairPagamentosPorDemonstrativo, reconciliarCategoriasPagamento } from '../../utils/pagamentoPorData'
import { normalizarRetencoesDuplicadasOperadora } from '../../utils/retencaoOperadora'
import { calcularSaldoReceber, dataDentroPeriodo, obterDataEmissaoNotaFiscal } from '../../utils/tissPagamento'
import { calcularGlosaOriginal, consolidarRecursosComFallback } from '../../utils/recursoConsolidacao'
import { gerarRelatorioAtendimentosBeneficiario } from '../../services/relatorioAtendimentoService'
import RelatorioAtendimentosBeneficiario from '../../components/relatorios/RelatorioAtendimentosBeneficiario'
import { agruparPendenciasPorConvenio, calcularDiasAtraso, calcularPerformanceConvenio, calcularProjecaoMensal, calcularScoreFinanceiro, calcularValorEmAberto, gerarAlertasFinanceiros, obterDataVencimento } from '../../utils/financeMetrics'
import { resumirGlosasDaConciliacao } from '../../utils/conferenciaFinanceira'

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16', '#F97316', '#6366F1']

// =============================================
// UTILITÁRIOS
// =============================================
const formatarMoeda = (valor) => `R$ ${(Number(valor) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
const formatarMoedaSeguro = (valor) => {
  const num = Number(valor) || 0
  return `R$ ${num.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
}
const normalizarDataRelatorio = (data) => {
  if (!data) return null
  const texto = String(data)
  return new Date(texto.includes('T') ? texto : `${texto}T00:00:00`)
}
const formatarDataRelatorio = (data) => {
  const dataNormalizada = normalizarDataRelatorio(data)
  return dataNormalizada && !Number.isNaN(dataNormalizada.getTime()) ? dataNormalizada.toLocaleDateString('pt-BR') : 'N/A'
}
const formatarDatasPagamentoRelatorio = (dataString) => {
  if (!dataString) return 'N/A'
  if (typeof dataString === 'string' && dataString.includes(',')) {
    const datas = dataString.split(',').map(d => d.trim()).filter(d => d)
    return datas.map(d => formatarDataRelatorio(d)).join(' | ')
  }
  return formatarDataRelatorio(dataString)
}
const competenciaRelatorio = (data) => {
  const dataNormalizada = normalizarDataRelatorio(data)
  return dataNormalizada && !Number.isNaN(dataNormalizada.getTime()) ? dataNormalizada.toLocaleDateString('pt-BR', { month: '2-digit', year: 'numeric' }) : 'N/A'
}
const normalizarValorRelatorio = (valor) => {
  if (valor === null || valor === undefined || valor === '') return 'N/A'
  if (typeof valor === 'string' || typeof valor === 'number' || typeof valor === 'boolean') return String(valor)
  if (Array.isArray(valor)) return valor.map(normalizarValorRelatorio).filter(v => v && v !== 'N/A').join(', ') || 'N/A'
  if (typeof valor === 'object') {
    const candidato = valor.numero || valor.nome || valor.descricao || valor.label || valor.url_arquivo || valor.url
    return candidato ? String(candidato) : JSON.stringify(valor)
  }
  return String(valor)
}

// =============================================
// FUNÇÃO: calcularTributoNF (6,15% fixo)
// =============================================
const calcularTributoNF = (valorBruto) => {
  return Number((Number(valorBruto || 0) * 0.0615).toFixed(2))
}

// =============================================
// FUNÇÕES DE EXTRAÇÃO
// =============================================
const getNotaFiscalConciliacao = (conciliacao) => {
  const metadata = conciliacao?.metadata || {}
  const notas = Array.isArray(metadata.notas_fiscais) && metadata.notas_fiscais.length
    ? metadata.notas_fiscais
    : [metadata.nota_fiscal || conciliacao?.nota_fiscal || conciliacao?.nota_fiscal_numero || conciliacao?.numero_nota_fiscal].filter(Boolean)
  const numeros = notas.map((nota) => {
    if (!nota) return null
    if (typeof nota === 'string') return nota.trim() || null
    if (typeof nota === 'object') {
      const numero = nota.numero || nota.nf || nota.nota_fiscal_numero || nota.notaFiscalNumero
      if (numero && String(numero).trim()) return String(numero).trim()
      if (nota.url_arquivo) return nota.url_arquivo.split('/').pop() || 'arquivo'
      if (nota.data_emissao) return `NF ${formatarDataRelatorio(nota.data_emissao)}`
    }
    return null
  }).filter(Boolean)
  return numeros.length ? [...new Set(numeros)].join(', ') : 'N/A'
}

const getProtocoloLote = (conciliacao) => {
  const protocolo = conciliacao?.protocolo ||
    conciliacao?.metadata?.protocolo ||
    conciliacao?.metadata?.protocolos?.[0]?.numero ||
    conciliacao?.numero_protocolo
  if (protocolo) return String(protocolo).trim()
  if (conciliacao?.metadata?.xml_processado?.numero_protocolo) {
    return String(conciliacao.metadata.xml_processado.numero_protocolo).trim()
  }
  if (conciliacao?.metadata?.protocolos && Array.isArray(conciliacao.metadata.protocolos)) {
    const protocolosValidos = conciliacao.metadata.protocolos
      .filter(p => p.numero)
      .map(p => p.numero)
    if (protocolosValidos.length > 0) return protocolosValidos.join(', ')
  }
  return 'N/A'
}

const obterHistoricoPagamentoReal = (conciliacao) => {
  const historico = Array.isArray(conciliacao?.historico_pagamentos)
    ? conciliacao.historico_pagamentos
    : []

  return historico
    .map((item, index) => {
      const data = String(
        item?.data_pagamento_realizada ||
        item?.data_pagamento ||
        item?.data_recebimento ||
        item?.data ||
        ''
      ).trim()
      const valorBruto = Number(
        item?.valor_pago_bruto ??
        item?.valor_bruto ??
        item?.valor_pago ??
        item?.valor ??
        0
      ) || 0
      const valorTributos = Number(item?.valor_tributos ?? item?.tributos ?? 0) || 0
      const valorLiquidoInformado = Number(item?.valor_liquido ?? item?.valor_pago_liquido ?? 0) || 0
      const valorLiquido = valorLiquidoInformado > 0
        ? valorLiquidoInformado
        : Math.max(0, valorBruto - valorTributos)

      return {
        id: item?.id || `historico-${index}`,
        data,
        valorBruto,
        valorTributos,
        valorLiquido,
        origem: item?.origem || item?.tipo || 'historico_pagamentos'
      }
    })
    .filter(item => item.data)
}

const obterDatasPagamento = (conciliacao) => {
  const datasHistorico = obterHistoricoPagamentoReal(conciliacao)
    .map(item => item.data)
    .filter(Boolean)
  if (datasHistorico.length > 0) return [...new Set(datasHistorico)]

  const dataString = conciliacao?.data_pagamento_realizada
  if (dataString && typeof dataString === 'string') {
    return [...new Set(dataString.split(',').map(d => d.trim()).filter(Boolean))]
  }

  // data_pagamento é previsão. Demonstrativo é evidência documental, mas não
  // substitui o campo/histórico de recebimento real para este relatório.
  return []
}

// =============================================
// COMPONENTES DE FILTRO E SELETOR
// =============================================
const MultiSelectFilter = ({ options, selectedValues, onChange, placeholder = 'Selecione...', label, searchPlaceholder = 'Buscar...', className = '' }) => {
  const [isOpen, setIsOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const dropdownRef = useRef(null)
  
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) setIsOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])
  
  const filteredOptions = useMemo(() => {
    if (!searchTerm.trim()) return options
    const term = searchTerm.trim().toLowerCase()
    return options.filter(opt => opt.label.toLowerCase().includes(term) || opt.value.toLowerCase().includes(term))
  }, [options, searchTerm])
  
  const sortedOptions = useMemo(() => {
    return [...filteredOptions].sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'))
  }, [filteredOptions])
  
  const toggleOption = (value) => {
    if (selectedValues.includes(value)) onChange(selectedValues.filter(v => v !== value))
    else onChange([...selectedValues, value])
  }
  
  const selectAll = () => {
    const allValues = options.map(opt => opt.value)
    if (selectedValues.length === allValues.length) onChange([])
    else onChange(allValues)
  }
  
  const isAllSelected = options.length > 0 && selectedValues.length === options.length
  
  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      {label && <label className="block text-xs font-medium text-gray-700 mb-1">{label}</label>}
      <button type="button" onClick={() => setIsOpen(!isOpen)} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition flex items-center justify-between hover:border-gray-300">
        <span className="truncate">
          {selectedValues.length === 0 && placeholder}
          {selectedValues.length === 1 && options.find(o => o.value === selectedValues[0])?.label}
          {selectedValues.length > 1 && `${selectedValues.length} selecionados`}
          {selectedValues.length === options.length && 'Todos selecionados'}
        </span>
        <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {isOpen && (
        <div className="absolute z-50 mt-1 w-full bg-white border border-gray-200 rounded-xl shadow-lg max-h-80 flex flex-col">
          <div className="p-2 border-b border-gray-100 sticky top-0 bg-white rounded-t-xl">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder={searchPlaceholder} className="w-full pl-9 pr-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500" onClick={(e) => e.stopPropagation()} />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-1">
            <button type="button" onClick={selectAll} className="w-full text-left px-3 py-1.5 text-sm text-blue-600 hover:bg-blue-50 rounded-lg flex items-center gap-2">
              <Check className={`w-4 h-4 ${isAllSelected ? 'text-blue-600' : 'text-gray-300'}`} />
              {isAllSelected ? 'Deselecionar Todos' : 'Selecionar Todos'}
            </button>
            {sortedOptions.length === 0 && <div className="px-3 py-2 text-sm text-gray-500 text-center">Nenhuma opção encontrada</div>}
            {sortedOptions.map((option) => (
              <button key={option.value} type="button" onClick={() => toggleOption(option.value)} className="w-full text-left px-3 py-1.5 text-sm hover:bg-gray-100 rounded-lg flex items-center gap-2 transition">
                <Check className={`w-4 h-4 ${selectedValues.includes(option.value) ? 'text-blue-600' : 'text-gray-300'}`} />
                <span className={selectedValues.includes(option.value) ? 'text-blue-700 font-medium' : ''}>{option.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

const SeletorColunas = ({ colunas, colunasVisiveis, setColunasVisiveis, label = 'Colunas' }) => {
  const [mostrarSeletor, setMostrarSeletor] = useState(false)
  const seletorRef = useRef(null)
  
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (seletorRef.current && !seletorRef.current.contains(event.target)) setMostrarSeletor(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])
  
  const qtdVisiveis = colunas.filter(col => colunasVisiveis[col.key] !== false).length
  
  return (
    <div className="relative w-full sm:w-auto" ref={seletorRef}>
      <button onClick={() => setMostrarSeletor(!mostrarSeletor)} className="flex w-full items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm shadow-sm transition hover:bg-gray-50 sm:w-auto">
        <Layers className="w-4 h-4 text-blue-600" />
        <span>{label}</span>
        <span className="text-xs text-gray-400">({qtdVisiveis}/{colunas.length})</span>
        <ChevronDown className={`w-4 h-4 text-gray-400 transition ${mostrarSeletor ? 'rotate-180' : ''}`} />
      </button>
      {mostrarSeletor && (
        <div className="absolute right-0 z-30 mt-1 max-h-[350px] w-[min(280px,calc(100vw-2rem))] overflow-y-auto rounded-xl border border-gray-200 bg-white p-3 shadow-lg">
          <div className="flex items-center justify-between mb-2 pb-2 border-b border-gray-100">
            <span className="text-sm font-medium text-gray-700">Colunas</span>
            <div className="flex gap-2">
              <button onClick={() => { const todas = {}; colunas.forEach(col => { todas[col.key] = true }); setColunasVisiveis(todas) }} className="text-xs text-blue-600 hover:text-blue-800">Todas</button>
              <button onClick={() => { const nenhuma = {}; colunas.forEach(col => { nenhuma[col.key] = false }); setColunasVisiveis(nenhuma) }} className="text-xs text-gray-500 hover:text-gray-700">Nenhuma</button>
            </div>
          </div>
          {colunas.map(col => (
            <label key={col.key} className="flex items-center gap-2 py-1.5 text-sm hover:bg-gray-50 px-2 rounded-lg cursor-pointer">
              <input type="checkbox" checked={colunasVisiveis[col.key] !== false} onChange={() => setColunasVisiveis(prev => ({ ...prev, [col.key]: prev[col.key] === false ? true : false }))} className="rounded border-gray-300 text-blue-600 focus:ring-blue-500" />
              <span className="text-gray-700">{col.label}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTES REUTILIZÁVEIS
// =============================================
const CustomTooltip = ({ children, content }) => {
  const [show, setShow] = useState(false)
  return (
    <div className="relative inline-block shrink-0">
      <span onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)} className="cursor-help">{children}</span>
      {show && (
        <div className="absolute z-50 px-3 py-2 text-xs text-white bg-gray-900 rounded-lg shadow-lg -top-2 left-full ml-2 whitespace-nowrap">
          {content}
          <div className="absolute w-2 h-2 bg-gray-900 transform rotate-45 -left-1 top-3"></div>
        </div>
      )}
    </div>
  )
}

const StatCard = ({ title, value, change, icon: Icon, color, prefix = '', suffix = '', status = 'normal', subtitle }) => {
  const statusColors = { normal: 'bg-white border-gray-100', warning: 'bg-yellow-50 border-yellow-200', danger: 'bg-red-50 border-red-200', success: 'bg-green-50 border-green-200' }
  const gradients = { blue: 'from-blue-500 to-indigo-500', green: 'from-emerald-500 to-teal-500', red: 'from-rose-500 to-red-500', yellow: 'from-amber-500 to-orange-500', purple: 'from-purple-500 to-indigo-500', orange: 'from-orange-500 to-amber-500' }
  const gradient = gradients[color] || gradients.blue
  
  return (
    <div className={`rounded-xl border p-4 hover:shadow-lg transition-all duration-200 ${statusColors[status]}`}>
      <div className="flex items-center justify-between mb-2">
        <p className="text-sm text-gray-600">{title}</p>
        <div className={`p-2 rounded-xl bg-gradient-to-r ${gradient} shadow-sm`}><Icon className="w-4 h-4 text-white" /></div>
      </div>
      <p className="text-2xl font-bold text-gray-900">{prefix}{typeof value === 'number' ? value.toLocaleString('pt-BR') : value}{suffix}</p>
      {subtitle && <p className="text-xs text-gray-500 mt-1">{subtitle}</p>}
      {change !== undefined && (
        <div className="mt-1.5 flex items-center gap-1">
          {change >= 0 ? <TrendingUp className="w-4 h-4 text-green-600" /> : <TrendingDown className="w-4 h-4 text-red-600" />}
          <span className={`text-[11px] ${change >= 0 ? 'text-green-600' : 'text-red-600'}`}>{Math.abs(change)}% vs mês anterior</span>
        </div>
      )}
    </div>
  )
}

const ReportHeader = ({ title, subtitle, periodo }) => (
  <div className="mb-3 border-b border-gray-100 pb-2.5 text-center">
    <div className="mb-1.5 inline-flex items-center justify-center rounded-lg bg-gradient-to-r from-blue-500 to-indigo-500 p-1.5 shadow-sm">
      <BarChart3 className="h-4 w-4 text-white" />
    </div>
    <h2 className="bg-gradient-to-r from-gray-900 to-gray-600 bg-clip-text text-lg font-bold leading-tight text-transparent sm:text-xl">{title}</h2>
    {subtitle && <p className="mt-0.5 text-xs text-gray-500">{subtitle}</p>}
    <div className="mt-1 flex flex-col items-center justify-center gap-0.5 text-[11px] text-gray-400 sm:flex-row sm:gap-3">
      <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> Período: {periodo}</span>
      <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> Gerado em: {new Date().toLocaleString('pt-BR')}</span>
    </div>
  </div>
)

const KpiCard = ({ title, value, change, icon: Icon, color, prefix = '', suffix = '', tooltip }) => {
  const gradients = { blue: 'from-blue-500 to-indigo-500', green: 'from-emerald-500 to-teal-500', red: 'from-rose-500 to-red-500', yellow: 'from-amber-500 to-orange-500', purple: 'from-purple-500 to-indigo-500', orange: 'from-orange-500 to-amber-500' }
  const gradient = gradients[color] || gradients.blue
  
  return (
    <div className="group relative min-w-0 rounded-lg border border-gray-100 bg-white p-2.5 transition-all duration-150 hover:shadow-md sm:p-3">
      <div className="mb-1 flex items-start justify-between gap-2">
        <p className="min-w-0 pr-1 text-[11px] font-medium leading-4 text-gray-600 sm:text-xs">{title}</p>
        <div className={`shrink-0 rounded-lg bg-gradient-to-r ${gradient} p-1.5 shadow-sm`}><Icon className="h-3.5 w-3.5 text-white" /></div>
      </div>
      <p className="break-words text-lg font-bold leading-tight text-gray-900 xl:text-xl">{prefix}{typeof value === 'number' ? value.toLocaleString('pt-BR') : value}{suffix}</p>
      {tooltip && (
        <div className="absolute right-0.5 top-0.5">
          <span className="text-gray-400 text-xs cursor-help">ⓘ</span>
          <div className="pointer-events-none absolute bottom-full right-0 z-20 mb-1.5 max-w-[260px] whitespace-normal rounded-lg bg-gray-900 px-2.5 py-1.5 text-[11px] text-white opacity-0 shadow-lg transition group-hover:opacity-100">
            {tooltip}
            <div className="absolute top-full right-3 border-4 border-transparent border-t-gray-900"></div>
          </div>
        </div>
      )}
      {change !== undefined && (
        <div className="flex items-center gap-1 mt-2">
          {change >= 0 ? <TrendingUp className="w-4 h-4 text-green-600" /> : <TrendingDown className="w-4 h-4 text-red-600" />}
          <span className={`text-sm ${change >= 0 ? 'text-green-600' : 'text-red-600'}`}>{Math.abs(change)}% vs mês anterior</span>
        </div>
      )}
    </div>
  )
}

// =============================================
// TABELA DETALHADA COM SELETOR DE COLUNAS
// =============================================
const TabelaDetalhada = ({ titulo, colunas, dados, totalizadores, onFiltroChange, colunasVisiveis, setColunasVisiveis, onRowClick }) => {
  const [ordenacao, setOrdenacao] = useState({ key: null, direction: 'asc' })
  const [pesquisa, setPesquisa] = useState('')
  const [filtrosColuna, setFiltrosColuna] = useState({})
  const [filtroAtivo, setFiltroAtivo] = useState(null)
  const [valoresUnicos, setValoresUnicos] = useState({})

  useEffect(() => {
    if (colunas.length > 0 && colunasVisiveis && Object.keys(colunasVisiveis).length === 0) {
      const inicial = {}
      colunas.forEach(col => { inicial[col.key] = col.defaultVisible !== false })
      setColunasVisiveis(inicial)
    }
  }, [colunas, colunasVisiveis, setColunasVisiveis])

  useEffect(() => {
    const unicos = {}
    colunas.forEach(col => {
      const valores = [...new Set((dados || []).map(row => {
        const valor = row[col.key]
        return typeof valor === 'string' ? valor.trim() : normalizarValorRelatorio(valor)
      }).filter(v => v && v !== 'N/A' && v !== 'undefined'))]
      unicos[col.key] = valores.slice(0, 50)
    })
    setValoresUnicos(unicos)
  }, [dados, colunas])

  const termoPesquisa = pesquisa.trim().toLowerCase()
  const dadosFiltrados = useMemo(() => {
    let filtrados = [...(dados || [])]
    if (termoPesquisa) {
      filtrados = filtrados.filter(row => colunas.some(col => normalizarValorRelatorio(row[col.key]).toLowerCase().includes(termoPesquisa)))
    }
    Object.entries(filtrosColuna).forEach(([key, valorFiltro]) => {
      if (valorFiltro && valorFiltro !== 'todos') {
        filtrados = filtrados.filter(row => normalizarValorRelatorio(row[key]) === valorFiltro)
      }
    })
    return filtrados
  }, [dados, termoPesquisa, colunas, filtrosColuna])

  const dadosOrdenados = useMemo(() => {
    const sorted = [...dadosFiltrados]
    if (ordenacao.key) {
      sorted.sort((a, b) => {
        const valorA = a[ordenacao.key]
        const valorB = b[ordenacao.key]
        const numeroA = Number(valorA)
        const numeroB = Number(valorB)
        const comparacao = !Number.isNaN(numeroA) && !Number.isNaN(numeroB)
          ? numeroA - numeroB
          : String(valorA || '').localeCompare(String(valorB || ''), 'pt-BR', { numeric: true, sensitivity: 'base' })
        return ordenacao.direction === 'asc' ? comparacao : -comparacao
      })
    }
    return sorted
  }, [dadosFiltrados, ordenacao])

  const totaisDinamicos = useMemo(() => {
    if (!totalizadores) return null
    const totais = {}
    colunas.forEach(col => {
      if (totalizadores[col.key]) {
        const valores = dadosOrdenados.map(row => Number(row[col.key])).filter(v => !isNaN(v))
        if (valores.length > 0) {
          const soma = valores.reduce((a, b) => a + b, 0)
          if (totalizadores[col.key] && typeof totalizadores[col.key] === 'string' && totalizadores[col.key].includes('R$')) {
            totais[col.key] = formatarMoeda(soma)
          } else {
            totais[col.key] = soma.toLocaleString('pt-BR')
          }
        } else {
          totais[col.key] = dadosOrdenados.length
        }
      }
    })
    return totais
  }, [dadosOrdenados, colunas, totalizadores])

  useEffect(() => {
    if (onFiltroChange) {
      onFiltroChange({
        totalItems: dadosOrdenados.length,
        totalOriginal: (dados || []).length,
        filtrosAtivos: Object.keys(filtrosColuna).filter(k => filtrosColuna[k] && filtrosColuna[k] !== 'todos')
      })
    }
  }, [dadosOrdenados, dados, filtrosColuna, onFiltroChange])

  const alternarOrdenacao = (key) => setOrdenacao(prev => prev.key === key ? { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' } : { key, direction: 'asc' })
  const aplicarFiltroColuna = (key, valor) => {
    if (valor === 'todos' || !valor) {
      const novosFiltros = { ...filtrosColuna }
      delete novosFiltros[key]
      setFiltrosColuna(novosFiltros)
    } else {
      setFiltrosColuna({ ...filtrosColuna, [key]: valor })
    }
    setFiltroAtivo(null)
  }
  const limparTodosFiltros = () => { setFiltrosColuna({}); setPesquisa(''); setFiltroAtivo(null) }
  const mostrarColunasEssenciais = () => {
    const essenciais = {}
    colunas.forEach(col => { essenciais[col.key] = col.defaultVisible !== false })
    setColunasVisiveis(essenciais)
  }
  const mostrarTodasColunas = () => {
    const todas = {}
    colunas.forEach(col => { todas[col.key] = true })
    setColunasVisiveis(todas)
  }
  const temFiltroAtivo = Object.keys(filtrosColuna).some(k => filtrosColuna[k] && filtrosColuna[k] !== 'todos') || termoPesquisa
  const colunasVisiveisLista = colunas.filter(col => colunasVisiveis?.[col.key] !== false)

  return (
    <div className="mt-4 overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
      <div className="border-b bg-gradient-to-r from-gray-50 to-white px-3 py-2.5 sm:px-4">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900">
            <FileText className="w-4 h-4 text-blue-600" />
            {titulo}
            <span className="ml-1 text-[11px] font-normal text-gray-400">({dadosOrdenados.length} {dadosOrdenados.length === 1 ? 'registro' : 'registros'})</span>
          </h3>
          <div className="grid w-full grid-cols-1 gap-1.5 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
            <div className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-0.5">
              <button type="button" onClick={mostrarColunasEssenciais} className="rounded-md px-2 py-1 text-[11px] font-medium text-gray-600 transition hover:bg-white hover:text-blue-700 hover:shadow-sm">Essenciais</button>
              <button type="button" onClick={mostrarTodasColunas} className="rounded-md px-2 py-1 text-[11px] font-medium text-gray-600 transition hover:bg-white hover:text-blue-700 hover:shadow-sm">Todas</button>
            </div>
            <SeletorColunas colunas={colunas} colunasVisiveis={colunasVisiveis} setColunasVisiveis={setColunasVisiveis} />
            <div className="relative w-full md:w-52">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
              <input type="search" value={pesquisa} onChange={(e) => setPesquisa(e.target.value)} placeholder="Pesquisar..." className="w-full rounded-lg border border-gray-200 bg-white py-1.5 pl-8 pr-2.5 text-xs focus:border-blue-500 focus:ring-2 focus:ring-blue-500" />
            </div>
            {temFiltroAtivo && (
              <button onClick={limparTodosFiltros} className="px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-xl transition">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
        {temFiltroAtivo && (
          <div className="mt-2 flex flex-wrap gap-2">
            <span className="text-xs text-gray-500">Filtros ativos:</span>
            {Object.entries(filtrosColuna).map(([key, valor]) => (
              <span key={key} className="inline-flex items-center gap-1 px-2 py-1 bg-blue-50 text-blue-700 rounded-lg text-xs">
                {colunas.find(c => c.key === key)?.label || key}: {valor}
                <button onClick={() => aplicarFiltroColuna(key, 'todos')} className="hover:text-red-600"><X className="w-3 h-3" /></button>
              </span>
            ))}
            {termoPesquisa && (
              <span className="inline-flex items-center gap-1 px-2 py-1 bg-gray-100 text-gray-700 rounded-lg text-xs">
                Busca: "{pesquisa}"
              </span>
            )}
          </div>
        )}
      </div>
      <div className="max-h-[70vh] overflow-auto overscroll-contain">
        <table className="w-max min-w-full">
          <thead className="sticky top-0 z-10 bg-gray-50 shadow-[0_1px_0_rgba(229,231,235,1)]">
            <tr>
              {colunasVisiveisLista.map((col, idx) => (
                <th key={idx} className={`text-${col.alinhamento || 'left'} px-2.5 py-2 text-[10px] font-semibold uppercase tracking-wide text-gray-500 sm:text-[11px]`}>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => alternarOrdenacao(col.key)} className={`inline-flex items-center gap-1 hover:text-blue-600 transition ${col.alinhamento === 'right' ? 'justify-end w-full' : ''}`}>
                      {col.label}
                      <ArrowUpDown className={`w-3 h-3 ${ordenacao.key === col.key ? 'text-blue-600' : 'text-gray-300'}`} />
                      {ordenacao.key === col.key && <span className="text-[10px] text-blue-600">{ordenacao.direction === 'asc' ? 'ASC' : 'DESC'}</span>}
                    </button>
                    {valoresUnicos[col.key] && valoresUnicos[col.key].length > 1 && (
                      <div className="relative">
                        <button onClick={() => setFiltroAtivo(filtroAtivo === col.key ? null : col.key)} className="p-1 hover:bg-gray-200 rounded transition">
                          <Filter className="w-3 h-3 text-gray-400" />
                        </button>
                        {filtroAtivo === col.key && (
                          <div className="absolute z-20 top-full left-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg p-2 min-w-[150px] max-h-[200px] overflow-y-auto">
                            <button onClick={() => aplicarFiltroColuna(col.key, 'todos')} className={`block w-full text-left px-3 py-1.5 text-sm rounded-lg hover:bg-gray-100 transition ${!filtrosColuna[col.key] ? 'bg-blue-50 text-blue-700' : ''}`}>Todos</button>
                            {valoresUnicos[col.key]?.map(valor => (
                              <button key={valor} onClick={() => aplicarFiltroColuna(col.key, valor)} className={`block w-full text-left px-3 py-1.5 text-sm rounded-lg hover:bg-gray-100 transition ${filtrosColuna[col.key] === valor ? 'bg-blue-50 text-blue-700' : ''}`}>{valor}</button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {dadosOrdenados.length === 0 ? (
              <tr><td colSpan={colunasVisiveisLista.length} className="text-center py-8 text-gray-500">Nenhum dado encontrado com os filtros aplicados</td></tr>
            ) : (
              dadosOrdenados.map((row, idx) => (
                <tr key={idx} className="hover:bg-gray-50 transition cursor-pointer" onClick={() => onRowClick && onRowClick(row)}>
                  {colunasVisiveisLista.map((col, colIdx) => (
                    <td key={colIdx} className={`whitespace-nowrap px-2.5 py-1.5 text-[11px] sm:text-xs ${col.alinhamento === 'right' ? 'text-right' : col.alinhamento === 'center' ? 'text-center' : 'text-left'} ${col.className || ''}`}>
                      {col.formatter ? col.formatter(row[col.key], row) : normalizarValorRelatorio(row[col.key])}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
          {totalizadores && dadosOrdenados.length > 0 && (
            <tfoot className="bg-gray-50 border-t font-semibold">
              <tr>
                {colunasVisiveisLista.map((col, idx) => {
                  const valorTotal = totaisDinamicos?.[col.key]
                  return <td key={idx} className={`px-2.5 py-2 text-xs ${col.alinhamento === 'right' ? 'text-right' : 'text-left'}`}>{valorTotal || (totalizadores[col.key] || '')}</td>
                })}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  )
}

// =============================================
// FILTERBAR
// =============================================
const FilterBar = ({ periodo, setPeriodo, dataInicio, setDataInicio, dataFim, setDataFim, dataRecebimentoInicio, setDataRecebimentoInicio, dataRecebimentoFim, setDataRecebimentoFim, notaFiscalFiltro, setNotaFiscalFiltro, unidadesSelecionadas, setUnidadesSelecionadas, unidades, conveniosSelecionados, setConveniosSelecionados, convenios }) => {
  const periodoOptions = [{ value: 'mes', label: '📅 Este mês' }, { value: 'trimestre', label: '📊 Este trimestre' }, { value: 'semestre', label: '📈 Este semestre' }, { value: 'ano', label: '🎯 Este ano' }, { value: 'personalizado', label: '⚙️ Personalizado' }]
  const unidadeOptions = useMemo(() => (unidades || []).map(u => ({ value: u.id, label: `🏥 ${u.nome}` })), [unidades])
  const convenioOptions = useMemo(() => (convenios || []).map(c => ({ value: c.id, label: `🏥 ${c.nome}` })), [convenios])
  
  return (
    <div className="mb-6 rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-center gap-2 mb-4"><Filter className="w-4 h-4 text-blue-600" /><h2 className="font-medium text-gray-900">Filtros</h2></div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-8">
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Período</label>
          <select value={periodo} onChange={(e) => setPeriodo(e.target.value)} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition">
            {periodoOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        {periodo === 'personalizado' && (
          <>
            <div><label className="block text-xs font-medium text-gray-700 mb-1">Data Início</label><input type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition" /></div>
            <div><label className="block text-xs font-medium text-gray-700 mb-1">Data Fim</label><input type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition" /></div>
          </>
        )}
        <div><label className="block text-xs font-medium text-gray-700 mb-1">Data Recebimento Início</label><input type="date" value={dataRecebimentoInicio} onChange={(e) => setDataRecebimentoInicio(e.target.value)} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition" /></div>
        <div><label className="block text-xs font-medium text-gray-700 mb-1">Data Recebimento Fim</label><input type="date" value={dataRecebimentoFim} onChange={(e) => setDataRecebimentoFim(e.target.value)} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition" /></div>
        <div><label className="block text-xs font-medium text-gray-700 mb-1">Nota Fiscal</label><input type="text" value={notaFiscalFiltro} onChange={(e) => setNotaFiscalFiltro(e.target.value)} placeholder="Número da NF..." className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition" /></div>
        <div><MultiSelectFilter label="Unidades" options={unidadeOptions} selectedValues={unidadesSelecionadas} onChange={setUnidadesSelecionadas} placeholder="🏢 Todas as Unidades" searchPlaceholder="Buscar unidade..." /></div>
        <div><MultiSelectFilter label="Convênios" options={convenioOptions} selectedValues={conveniosSelecionados} onChange={setConveniosSelecionados} placeholder="🤝 Todos os Convênios" searchPlaceholder="Buscar convênio..." /></div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE CORRIGIDO: RelatorioPagamentosPorData
// Com Tributos NF (6,15%) e duas colunas de valor líquido
// =============================================
const RelatorioPagamentosPorData = ({ data, periodo }) => {
  const [colunasVisiveis, setColunasVisiveis] = useState({})
  const [filtroData, setFiltroData] = useState('')
  const [filtroConvenio, setFiltroConvenio] = useState('')
  const [filtroUnidade, setFiltroUnidade] = useState('')

  // 🔥 PASSO 1: Processar dados - UMA LINHA POR DATA DE PAGAMENTO REAL
  const dadosTabela = useMemo(() => {
    if (!data || !data.pagamentosPorData || data.pagamentosPorData.length === 0) {
      return []
    }

    // 🔥 Mapa para evitar duplicatas
    const chavesUnicas = new Map()

    data.pagamentosPorData.filter(item => Boolean(item?.data)).forEach(item => {
      const dataPrincipal = item.data || null
      const chaveData = dataPrincipal || '__SEM_DATA_REAL__'

      const chave = `${chaveData}|${item.lote || 'N/A'}|${item.numeroDemonstrativo || ''}`

      if (!chavesUnicas.has(chave)) {
        const valorBruto = Number(item.valorBruto) || 0
        const tributosOperadoraXml = Number(item.tributosXml ?? item.valorTributos) || 0
        const tributosOperadora = Number(item.tributosConsiderados ?? item.valorTributos) || 0
        const tributosNF = calcularTributoNF(valorBruto)
        const valorLiquidoOperadora = Number(item.valorLiquidoConsiderado ?? Math.max(0, valorBruto - tributosOperadora)) || 0
        const valorLiquidoNF = Math.max(0, valorBruto - tributosNF)

        chavesUnicas.set(chave, {
          data: dataPrincipal,
          dataFormatada: formatarDataRelatorio(dataPrincipal),
          unidade: item.unidade || 'N/A',
          convenio: item.convenio || 'N/A',
          lote: item.lote || 'N/A',
          numeroDemonstrativo: item.numeroDemonstrativo || '',
          notaFiscal: item.notaFiscal || 'N/A',
          dataEmissaoNotaFiscal: item.dataEmissaoNotaFiscal || null,
          valorApresentado: Number(item.valorApresentado) || 0,
          valorGlosado: Number(item.valorGlosado) || 0,
          valorBruto: valorBruto,
          tributosOperadoraXml: tributosOperadoraXml,
          tributosOperadora: tributosOperadora,
          tributosNF: tributosNF,
          valorLiquidoOperadora: valorLiquidoOperadora,
          divergenciaOperadora: Boolean(item.divergenciaOperadora),
          tipoDivergencia: item.tipoDivergencia || '',
          demonstrativoReferencia: item.demonstrativoReferencia || '',
          impactoNormalizacao: Number(item.impactoNormalizacao) || 0,
          situacaoRetencao: item.divergenciaOperadora ? 'Divergência da operadora' : 'Normal',
          valorLiquidoNF: valorLiquidoNF,
          qtdGuias: Number(item.qtdGuias) || 0,
          status: item.status || '',
          todasDatas: item.datas || [dataPrincipal],
          qtdDatas: (item.datas || []).length
        })
      } else {
        const existente = chavesUnicas.get(chave)
        if ((item.qtdGuias || 0) > (existente.qtdGuias || 0)) {
          existente.qtdGuias = item.qtdGuias
        }
        if (item.status && !existente.status) {
          existente.status = item.status
        }
        if (!existente.dataEmissaoNotaFiscal && item.dataEmissaoNotaFiscal) {
          existente.dataEmissaoNotaFiscal = item.dataEmissaoNotaFiscal
        }
        existente.valorApresentado += Number(item.valorApresentado) || 0
        existente.valorGlosado += Number(item.valorGlosado) || 0
        if (item.valorBruto) {
          const novoBruto = existente.valorBruto + Number(item.valorBruto)
          existente.valorBruto = novoBruto
          existente.tributosNF = calcularTributoNF(novoBruto)
          existente.tributosOperadoraXml += Number(item.tributosXml ?? item.valorTributos) || 0
          existente.tributosOperadora += Number(item.tributosConsiderados ?? item.valorTributos) || 0
          existente.valorLiquidoOperadora = Math.max(0, existente.valorBruto - existente.tributosOperadora)
          if (item.divergenciaOperadora) {
            existente.divergenciaOperadora = true
            existente.tipoDivergencia = item.tipoDivergencia || existente.tipoDivergencia
            existente.demonstrativoReferencia = item.demonstrativoReferencia || existente.demonstrativoReferencia
            existente.impactoNormalizacao += Number(item.impactoNormalizacao) || 0
            existente.situacaoRetencao = 'Divergência da operadora'
          }
          existente.valorLiquidoNF = Math.max(0, existente.valorBruto - existente.tributosNF)
        }
      }
    })

    return Array.from(chavesUnicas.values())
      .sort((a, b) => {
        if (!a.data && !b.data) return 0
        if (!a.data) return 1
        if (!b.data) return -1
        return a.data.localeCompare(b.data)
      })
  }, [data])

  // 🔥 PASSO 2: Aplicar filtros
  const dadosFiltrados = useMemo(() => {
    let filtrados = dadosTabela

    if (filtroData) {
      filtrados = filtrados.filter(item => item.data === filtroData)
    }
    if (filtroConvenio) {
      filtrados = filtrados.filter(item => item.convenio === filtroConvenio)
    }
    if (filtroUnidade) {
      filtrados = filtrados.filter(item => item.unidade === filtroUnidade)
    }

    return filtrados
  }, [dadosTabela, filtroData, filtroConvenio, filtroUnidade])

  // 🔥 PASSO 3: Calcular totais
  const totais = useMemo(() => {
    return dadosFiltrados.reduce((acc, row) => ({
      totalApresentado: acc.totalApresentado + row.valorApresentado,
      totalGlosado: acc.totalGlosado + row.valorGlosado,
      totalBruto: acc.totalBruto + row.valorBruto,
      totalTributosOperadoraXml: acc.totalTributosOperadoraXml + row.tributosOperadoraXml,
      totalTributosOperadora: acc.totalTributosOperadora + row.tributosOperadora,
      totalTributosNF: acc.totalTributosNF + row.tributosNF,
      impactoDivergencias: acc.impactoDivergencias + row.impactoNormalizacao,
      qtdDivergencias: acc.qtdDivergencias + (row.divergenciaOperadora ? 1 : 0),
      totalLiquidoOperadora: acc.totalLiquidoOperadora + row.valorLiquidoOperadora,
      totalLiquidoNF: acc.totalLiquidoNF + row.valorLiquidoNF,
      totalGuias: acc.totalGuias + row.qtdGuias,
      qtdRegistros: acc.qtdRegistros + 1
    }), {
      totalApresentado: 0,
      totalGlosado: 0,
      totalBruto: 0,
      totalTributosOperadoraXml: 0,
      totalTributosOperadora: 0,
      totalTributosNF: 0,
      impactoDivergencias: 0,
      qtdDivergencias: 0,
      totalLiquidoOperadora: 0,
      totalLiquidoNF: 0,
      totalGuias: 0,
      qtdRegistros: 0
    })
  }, [dadosFiltrados])

  // 🔥 PASSO 4: Dados para gráfico (agregado por data)
  const chartData = useMemo(() => {
    const mapa = {}
    dadosFiltrados.forEach(row => {
      if (!row.data) return
      if (!mapa[row.data]) {
        mapa[row.data] = {
          data: row.data,
          bruto: 0,
          tributosOperadora: 0,
          tributosNF: 0,
          liquidoOperadora: 0,
          liquidoNF: 0,
          qtd: 0
        }
      }
      mapa[row.data].bruto += row.valorBruto
      mapa[row.data].tributosOperadora += row.tributosOperadora
      mapa[row.data].tributosNF += row.tributosNF
      mapa[row.data].liquidoOperadora += row.valorLiquidoOperadora
      mapa[row.data].liquidoNF += row.valorLiquidoNF
      mapa[row.data].qtd += 1
    })
    return Object.values(mapa)
      .sort((a, b) => a.data.localeCompare(b.data))
      .map(item => ({
        data: formatarDataRelatorio(item.data),
        bruto: item.bruto,
        tributosOperadora: item.tributosOperadora,
        tributosNF: item.tributosNF,
        liquidoOperadora: item.liquidoOperadora,
        liquidoNF: item.liquidoNF,
        qtd: item.qtd
      }))
  }, [dadosFiltrados])

  // 🔥 PASSO 5: Obter listas únicas para filtros
  const datasDisponiveis = useMemo(() => {
    const datasSet = new Set()
    dadosTabela.forEach(row => {
      if (row.data) datasSet.add(row.data)
    })
    return Array.from(datasSet).sort()
  }, [dadosTabela])

  const conveniosDisponiveis = useMemo(() => {
    const convSet = new Set()
    dadosTabela.forEach(row => {
      if (row.convenio && row.convenio !== 'N/A') convSet.add(row.convenio)
    })
    return Array.from(convSet).sort()
  }, [dadosTabela])

  const unidadesDisponiveis = useMemo(() => {
    const uniSet = new Set()
    dadosTabela.forEach(row => {
      if (row.unidade && row.unidade !== 'N/A') uniSet.add(row.unidade)
    })
    return Array.from(uniSet).sort()
  }, [dadosTabela])

  // 🔥 PASSO 6: Definir colunas da tabela
  const colunas = [
    {
      key: 'dataFormatada',
      label: 'Data Pagamento Real',
      formatter: (v, row) => (
        <div>
          <span className="font-medium">{v}</span>
          {row.qtdDatas > 1 && (
            <span className="ml-2 text-xs text-gray-400">
              (outras datas: {row.todasDatas?.filter(d => d !== row.data).map(d => formatarDataRelatorio(d)).join(', ')})
            </span>
          )}
        </div>
      )
    },
    { key: 'unidade', label: 'Unidade' },
    { key: 'convenio', label: 'Convênio' },
    { key: 'lote', label: 'Lote' },
    { key: 'numeroDemonstrativo', label: 'Nº Demonstrativo', defaultVisible: false },
    { key: 'notaFiscal', label: 'Nota Fiscal', defaultVisible: false },
    { key: 'dataEmissaoNotaFiscal', label: 'Data Emissão Nota Fiscal', defaultVisible: false, formatter: (v) => formatarDataRelatorio(v) },
    {
      key: 'valorApresentado',
      label: 'Valor Apresentado',
      defaultVisible: false,
      alinhamento: 'right',
      formatter: (v) => formatarMoedaSeguro(v),
      className: 'font-semibold text-gray-900'
    },
    {
      key: 'valorGlosado',
      label: 'Valor Glosado',
      defaultVisible: false,
      alinhamento: 'right',
      formatter: (v) => formatarMoedaSeguro(v),
      className: 'font-semibold text-red-600'
    },
    {
      key: 'valorBruto',
      label: 'Valor Bruto',
      alinhamento: 'right',
      formatter: (v) => formatarMoedaSeguro(v)
    },
    {
      key: 'tributosOperadoraXml',
      label: 'Tributos XML',
      defaultVisible: false,
      alinhamento: 'right',
      formatter: (v) => Number(v) > 0 ? `- ${formatarMoedaSeguro(v)}` : 'R$ 0,00'
    },
    {
      key: 'tributosOperadora',
      label: 'Tributos Considerados',
      alinhamento: 'right',
      formatter: (v) => Number(v) > 0 ? `- ${formatarMoedaSeguro(v)}` : 'R$ 0,00'
    },
    {
      key: 'situacaoRetencao',
      label: 'Situação Retenção',
      defaultVisible: false,
      alinhamento: 'center',
      formatter: (v, row) => row.divergenciaOperadora ? (
        <CustomTooltip content={row.tipoDivergencia === 'retencao_compartilhada_operadora'
          ? `Retenção compartilhada entre demonstrativos. O XML original foi preservado; o consolidado usa a parcela auditada deste pagamento. Referência: ${row.demonstrativoReferencia || 'outro demonstrativo'}. Ajuste no consolidado: ${formatarMoedaSeguro(row.impactoNormalizacao)}`
          : `Retenção repetida no XML. Original preservado; consolidado referencia o demonstrativo ${row.demonstrativoReferencia || 'anterior'}. Impacto evitado: ${formatarMoedaSeguro(row.impactoNormalizacao)}`}>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-800"><AlertTriangle className="h-3 w-3" /> Divergência</span>
        </CustomTooltip>
      ) : <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-1 text-xs font-medium text-emerald-700"><CheckCircle className="h-3 w-3" /> Normal</span>
    },
    {
      key: 'tributosNF',
      label: 'Tributos NF (6,15%)',
      alinhamento: 'right',
      formatter: (v) => Number(v) > 0 ? `- ${formatarMoedaSeguro(v)}` : 'R$ 0,00'
    },
    {
      key: 'valorLiquidoOperadora',
      label: 'Valor c/ Desc. Tributos Operadora',
      alinhamento: 'right',
      formatter: (v) => formatarMoedaSeguro(v),
      className: 'text-blue-600 font-bold'
    },
    {
      key: 'valorLiquidoNF',
      label: 'Valor c/ Desc. Tributos NF',
      alinhamento: 'right',
      formatter: (v) => formatarMoedaSeguro(v),
      className: 'text-emerald-600 font-bold'
    },
    {
      key: 'qtdGuias',
      label: 'Qtd Guias',
      defaultVisible: false,
      alinhamento: 'center'
    },
    {
      key: 'status',
      label: 'Status',
      defaultVisible: false,
      alinhamento: 'center',
      formatter: (v) => {
        const statusMap = {
          'conciliada': { label: '✅ Conciliada', class: 'bg-green-100 text-green-700' },
          'conciliada_com_glosa': { label: '⚠️ Conciliada c/ Glosa', class: 'bg-yellow-100 text-yellow-700' },
          'processada': { label: '📋 Processada', class: 'bg-blue-100 text-blue-700' },
          'pendente': { label: '⏳ Pendente', class: 'bg-gray-100 text-gray-700' },
          'com_glosa': { label: '❌ Com Glosa', class: 'bg-red-100 text-red-700' },
          'parcial': { label: '🔄 Parcial', class: 'bg-orange-100 text-orange-700' }
        }
        const info = statusMap[v] || { label: v || 'N/A', class: 'bg-gray-100 text-gray-700' }
        return <span className={`px-2 py-1 rounded-full text-xs font-medium ${info.class}`}>{info.label}</span>
      }
    }
  ]

  // 🔥 PASSO 7: Renderizar
  return (
    <div>
      <ReportHeader
        title="Pagamentos por Data"
        subtitle="Somente pagamentos efetivamente recebidos, organizados pela data real do recebimento"
        periodo={periodo}
      />

      {totais.qtdDivergencias > 0 && (
        <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold text-amber-900">Divergências de retenção informadas pela operadora</p>
              <p className="mt-1 text-sm text-amber-800">{totais.qtdDivergencias} demonstrativo(s) repetem retenções já informadas em outro demonstrativo. O XML original foi preservado e o consolidado evitou somar novamente {formatarMoedaSeguro(totais.impactoDivergencias)}.</p>
            </div>
          </div>
        </div>
      )}

      {/* Cards de resumo */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-8">
        <KpiCard
          title="Total de Pagamentos"
          value={totais.qtdRegistros}
          icon={FileText}
          color="blue"
          tooltip="Total de linhas (uma por data de pagamento)"
        />
        <KpiCard
          title="Valor Bruto"
          value={formatarMoedaSeguro(totais.totalBruto)}
          icon={DollarSign}
          color="blue"
        />
        <KpiCard
          title="Tributos XML"
          value={`- ${formatarMoedaSeguro(totais.totalTributosOperadoraXml)}`}
          icon={Receipt}
          color="red"
          tooltip="Valor documental exatamente como informado nos XMLs"
        />
        <KpiCard
          title="Tributos Considerados"
          value={`- ${formatarMoedaSeguro(totais.totalTributosOperadora)}`}
          icon={Receipt}
          color="orange"
          tooltip="Valor usado no consolidado após tratamento auditável de repetição"
        />
        <KpiCard
          title="Divergências"
          value={totais.qtdDivergencias}
          icon={AlertTriangle}
          color="yellow"
          tooltip={totais.qtdDivergencias > 0 ? `Impacto evitado: ${formatarMoedaSeguro(totais.impactoDivergencias)}` : 'Nenhuma divergência detectada'}
        />
        <KpiCard
          title="Tributos NF (6,15%)"
          value={`- ${formatarMoedaSeguro(totais.totalTributosNF)}`}
          icon={FileText}
          color="orange"
        />
        <KpiCard
          title="Líquido (Operadora)"
          value={formatarMoedaSeguro(totais.totalLiquidoOperadora)}
          icon={Wallet}
          color="blue"
        />
        <KpiCard
          title="Líquido (NF)"
          value={formatarMoedaSeguro(totais.totalLiquidoNF)}
          icon={Wallet}
          color="green"
        />
        <KpiCard
          title="Total de Guias"
          value={totais.totalGuias}
          icon={FileText}
          color="purple"
        />
      </div>

      {/* Gráfico de evolução */}
      {chartData.length > 0 && (
        <div className="mb-4 rounded-xl border border-gray-100 bg-white p-3 shadow-sm sm:p-3.5">
          <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-blue-600" />
            Evolução Diária dos Pagamentos
          </h3>
          <ResponsiveContainer width="100%" height={250}>
            <ComposedChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="data" />
              <YAxis yAxisId="left" tickFormatter={(v) => `R$ ${(v / 1000).toFixed(0)}k`} />
              <YAxis yAxisId="right" orientation="right" />
              <RechartsTooltip
                formatter={(v, name) => {
                  if (name === 'bruto') return `Bruto: ${formatarMoedaSeguro(v)}`
                  if (name === 'liquidoOperadora') return `Líquido Operadora: ${formatarMoedaSeguro(v)}`
                  if (name === 'liquidoNF') return `Líquido NF: ${formatarMoedaSeguro(v)}`
                  if (name === 'tributosOperadora') return `Tributos Operadora: - ${formatarMoedaSeguro(v)}`
                  if (name === 'tributosNF') return `Tributos NF: - ${formatarMoedaSeguro(v)}`
                  return v
                }}
              />
              <Legend />
              <Bar yAxisId="left" dataKey="bruto" fill="#93C5FD" name="Valor Bruto" radius={[4, 4, 0, 0]} />
              <Bar yAxisId="left" dataKey="tributosOperadora" fill="#EF4444" name="Tributos Operadora" radius={[4, 4, 0, 0]} />
              <Bar yAxisId="left" dataKey="tributosNF" fill="#F59E0B" name="Tributos NF (6,15%)" radius={[4, 4, 0, 0]} />
              <Bar yAxisId="left" dataKey="liquidoOperadora" fill="#3B82F6" name="Líquido Operadora" radius={[4, 4, 0, 0]} />
              <Bar yAxisId="left" dataKey="liquidoNF" fill="#10B981" name="Líquido NF" radius={[4, 4, 0, 0]} />
              <Line yAxisId="right" type="monotone" dataKey="qtd" stroke="#8B5CF6" name="Qtd Pagamentos" />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Filtros */}
      <div className="mb-4 flex items-center gap-3 flex-wrap">
        <label className="text-sm font-medium text-gray-700">Filtrar por:</label>
        
        <select
          value={filtroData}
          onChange={(e) => setFiltroData(e.target.value)}
          className="px-3 py-1.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 bg-white"
        >
          <option value="">Todas as datas</option>
          {datasDisponiveis.map(data => (
            <option key={data} value={data}>{formatarDataRelatorio(data)}</option>
          ))}
        </select>

        <select
          value={filtroConvenio}
          onChange={(e) => setFiltroConvenio(e.target.value)}
          className="px-3 py-1.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 bg-white"
        >
          <option value="">Todos os convênios</option>
          {conveniosDisponiveis.map(conv => (
            <option key={conv} value={conv}>{conv}</option>
          ))}
        </select>

        <select
          value={filtroUnidade}
          onChange={(e) => setFiltroUnidade(e.target.value)}
          className="px-3 py-1.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 bg-white"
        >
          <option value="">Todas as unidades</option>
          {unidadesDisponiveis.map(uni => (
            <option key={uni} value={uni}>{uni}</option>
          ))}
        </select>

        {(filtroData || filtroConvenio || filtroUnidade) && (
          <button
            onClick={() => {
              setFiltroData('')
              setFiltroConvenio('')
              setFiltroUnidade('')
            }}
            className="text-sm text-red-500 hover:text-red-700 font-medium"
          >
            Limpar filtros
          </button>
        )}

        <span className="text-xs text-gray-500 ml-auto">
          {dadosFiltrados.length} registro(s) exibido(s)
        </span>
      </div>

      {/* Tabela detalhada */}
      <TabelaDetalhada
        titulo="Pagamentos Reais por Data"
        colunas={colunas}
        dados={dadosFiltrados}
        colunasVisiveis={colunasVisiveis}
        setColunasVisiveis={setColunasVisiveis}
        totalizadores={{
          valorApresentado: formatarMoedaSeguro(totais.totalApresentado),
          valorGlosado: formatarMoedaSeguro(totais.totalGlosado),
          valorBruto: formatarMoedaSeguro(totais.totalBruto),
          tributosOperadoraXml: `- ${formatarMoedaSeguro(totais.totalTributosOperadoraXml)}`,
          tributosOperadora: `- ${formatarMoedaSeguro(totais.totalTributosOperadora)}`,
          tributosNF: `- ${formatarMoedaSeguro(totais.totalTributosNF)}`,
          valorLiquidoOperadora: formatarMoedaSeguro(totais.totalLiquidoOperadora),
          valorLiquidoNF: formatarMoedaSeguro(totais.totalLiquidoNF),
          qtdGuias: totais.totalGuias,
          dataFormatada: `${totais.qtdRegistros} pagamentos`
        }}
      />

      {/* Rodapé com resumo adicional */}
      <div className="mt-4 p-4 bg-gradient-to-r from-gray-50 to-gray-100 rounded-xl border border-gray-200">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-center">
          <div>
            <p className="text-xs text-gray-500">Total de Datas</p>
            <p className="text-lg font-bold text-gray-900">{chartData.length}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Ticket Médio por Data (Operadora)</p>
            <p className="text-lg font-bold text-blue-600">
              {chartData.length > 0
                ? formatarMoedaSeguro(totais.totalLiquidoOperadora / chartData.length)
                : 'R$ 0,00'}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Ticket Médio por Data (NF)</p>
            <p className="text-lg font-bold text-emerald-600">
              {chartData.length > 0
                ? formatarMoedaSeguro(totais.totalLiquidoNF / chartData.length)
                : 'R$ 0,00'}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Média de Guias por Data</p>
            <p className="text-lg font-bold text-gray-900">
              {chartData.length > 0
                ? (totais.totalGuias / chartData.length).toFixed(1)
                : '0'}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Eficiência de Pagamento</p>
            <p className="text-lg font-bold text-emerald-600">
              {totais.totalBruto > 0
                ? ((totais.totalLiquidoNF / totais.totalBruto) * 100).toFixed(1) + '%'
                : '0%'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

// =============================================
// RELATÓRIO DE PAGAMENTOS (DETALHADO)
// =============================================
const RelatorioPagamentosDetalhado = ({ data, periodo }) => {
  const [agruparConvenio, setAgruparConvenio] = useState(false)
  const [filtroStatus, setFiltroStatus] = useState('todos')
  const [expandirFaturamento, setExpandirFaturamento] = useState({})
  const [expandirDetalhesFinanceiros, setExpandirDetalhesFinanceiros] = useState({})
  const [resumoPorDataAberto, setResumoPorDataAberto] = useState(false)
  const [colunasVisiveis, setColunasVisiveis] = useState({})
  const linhas = agruparConvenio ? data?.agrupadoPorConvenio || [] : data?.pagamentos || []
  const linhasFiltradas = useMemo(() => {
    if (filtroStatus === 'todos') return linhas
    if (filtroStatus === 'pagos') return linhas.filter(l => (Number(l.valorPagoBruto) || Number(l.valorPago) || 0) > 0)
    if (filtroStatus === 'abertos') return linhas.filter(l => l.valorAberto > 0)
    if (filtroStatus === 'glosados') return linhas.filter(l => l.valorGlosado > 0)
    if (filtroStatus === 'com_tributos') return linhas.filter(l => l.tributos > 0 || l.tributosNF > 0)
    if (filtroStatus === 'com_recurso') return linhas.filter(l => l.valorRecursado > 0)
    return linhas
  }, [linhas, filtroStatus])

  const totaisFiltrados = useMemo(() => {
    return linhasFiltradas.reduce((acc, p) => ({
      valor: acc.valor + (Number(p.valor) || 0),
      valorPago: acc.valorPago + (Number(p.valorPago) || 0),
      valorPagoBruto: acc.valorPagoBruto + (Number(p.valorPagoBruto) || 0),
      valorPagoComDescTributosNF: acc.valorPagoComDescTributosNF + (Number(p.valorPagoComDescTributosNF) || 0),
      valorPagoProducao: acc.valorPagoProducao + (Number(p.valorPagoProducao) || 0),
      valorPagoRecurso: acc.valorPagoRecurso + (Number(p.valorPagoRecurso) || 0),
      valorGlosado: acc.valorGlosado + (Number(p.valorGlosado) || 0),
      valorGlosaEmAberto: acc.valorGlosaEmAberto + (Number(p.valorGlosaEmAberto) || 0),
      qtdGlosasEmAberto: acc.qtdGlosasEmAberto + (Number(p.qtdGlosasEmAberto) || 0),
      valorGlosaAceito: acc.valorGlosaAceito + (Number(p.valorGlosaAceito) || 0),
      valorRecursado: acc.valorRecursado + (Number(p.valorRecursado) || 0),
      valorRecursoDeferido: acc.valorRecursoDeferido + (Number(p.valorRecursoDeferido) || 0),
      valorRecursoIndeferido: acc.valorRecursoIndeferido + (Number(p.valorRecursoIndeferido) || 0),
      valorRecursoEmAberto: acc.valorRecursoEmAberto + (Number(p.valorRecursoEmAberto) || 0),
      valorAberto: acc.valorAberto + (Number(p.valorAberto) || 0),
      tributos: acc.tributos + (Number(p.tributos) || 0),
      tributosNF: acc.tributosNF + (Number(p.tributosNF) || 0),
      qtdGuias: acc.qtdGuias + (Number(p.qtdGuias) || 0),
      qtdLotes: acc.qtdLotes + 1,
      qtdRecursos: acc.qtdRecursos + (Number(p.qtdRecursos) || 0),
      qtdGuiasRecursadas: acc.qtdGuiasRecursadas + (Number(p.qtdGuiasRecursadas) || 0)
    }), { valor: 0, valorPago: 0, valorPagoBruto: 0, valorPagoComDescTributosNF: 0, valorPagoProducao: 0, valorPagoRecurso: 0, valorGlosado: 0, valorGlosaEmAberto: 0, qtdGlosasEmAberto: 0, valorGlosaAceito: 0, valorRecursado: 0, valorRecursoDeferido: 0, valorRecursoIndeferido: 0, valorRecursoEmAberto: 0, valorAberto: 0, tributos: 0, tributosNF: 0, qtdGuias: 0, qtdLotes: 0, qtdRecursos: 0, qtdGuiasRecursadas: 0 })
  }, [linhasFiltradas])

  const resumoPorData = useMemo(() => {
    const mapa = {}
    linhasFiltradas.forEach(p => {
      const movimentos = Array.isArray(p.pagamentosPorData) ? p.pagamentosPorData.filter(item => item?.data) : []
      movimentos.forEach(item => {
        const data = item.data
        if (!mapa[data]) mapa[data] = { data, valorPago: 0, qtdLotes: 0, qtdGuias: 0, lotes: new Set() }
        mapa[data].valorPago += Number(item.valorLiquido ?? item.valorBruto ?? 0) || 0
        const loteKey = item.conciliacaoId || item.lote || p.id || p.lote
        if (loteKey && !mapa[data].lotes.has(loteKey)) {
          mapa[data].lotes.add(loteKey)
          mapa[data].qtdLotes += 1
          mapa[data].qtdGuias += Number(item.totalGuias) || 0
        }
      })
    })
    return Object.values(mapa)
      .map(({ lotes: _lotes, ...item }) => item)
      .sort((a, b) => a.data.localeCompare(b.data))
  }, [linhasFiltradas])

  const chartData = resumoPorData.map(item => ({ data: formatarDataRelatorio(item.data), valorPago: Number(item.valorPago) || 0, qtdLotes: Number(item.qtdLotes) || 0, qtdGuias: Number(item.qtdGuias) || 0 }))

  const alternarDetalheFinanceiro = (row, campo) => {
    const chave = `${row.id || row.lote || 'linha'}|${campo}`
    setExpandirDetalhesFinanceiros(prev => ({ ...prev, [chave]: !prev[chave] }))
  }

  const detalheFinanceiroAberto = (row, campo) => Boolean(expandirDetalhesFinanceiros[`${row.id || row.lote || 'linha'}|${campo}`])

  const formatterDetalheFinanceiro = (campo) => (valor, row) => {
    const total = Number(valor) || 0
    if (total <= 0) return '-'

    const pagamentoRecurso = campo === 'valorPagoRecurso' || campo === 'valorRecursoDeferido'
    const recursos = Array.isArray(row.recursos) ? row.recursos : []
    const itens = pagamentoRecurso
      ? (Array.isArray(row.pagamentosPorData) ? row.pagamentosPorData : [])
          .filter(item => item?.categoriaPagamento === 'recurso' && (Number(item.valorBruto) || 0) > 0)
          .map(item => ({
            id: `pag|${item.numeroDemonstrativo || ''}|${item.data || ''}`,
            data: item.data,
            referencia: item.numeroDemonstrativo ? `Demonstrativo ${item.numeroDemonstrativo}` : 'Pagamento de recurso',
            guia: Array.isArray(item.guiasMovimento) ? item.guiasMovimento.join(', ') : '',
            procedimento: '',
            protocolo: item.numeroProtocolo || '',
            status: 'pago',
            valor: Number(item.valorBruto) || 0,
            observacao: item.arquivo || '',
          }))
      : recursos
          .map(recurso => {
            const metadata = recurso?.metadata || {}
            const solicitado = Number(recurso?.valor_solicitado) || 0
            const indeferido = Number(recurso?.valor_indeferido ?? metadata?.valor_indeferido) || 0
            const valorItem = campo === 'valorRecursado' ? solicitado : indeferido
            return {
              id: recurso.id || `${metadata.numero_guia_origem || ''}|${metadata.codigo_procedimento || ''}`,
              data: recurso.data_resposta || recurso.data_protocolo || recurso.data_abertura || '',
              referencia: metadata.numero_guia_origem ? `Guia ${metadata.numero_guia_origem}` : 'Recurso',
              guia: metadata.numero_guia_origem || '',
              procedimento: metadata.codigo_procedimento || '',
              protocolo: recurso.numero_protocolo || metadata.protocolo_resposta_recurso || '',
              status: recurso.status || '',
              valor: valorItem,
              observacao: recurso.parecer || metadata.justificativa_operadora || '',
            }
          })
          .filter(item => item.valor > 0)

    const aberto = detalheFinanceiroAberto(row, campo)
    return (
      <div className="min-w-[150px] text-right">
        <div className="font-medium">{formatarMoedaSeguro(total)}</div>
        {itens.length > 0 && (
          <>
            <button
              type="button"
              onClick={() => alternarDetalheFinanceiro(row, campo)}
              className="ml-auto mt-0.5 flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800"
            >
              {aberto ? '▲ Ocultar dados' : '▼ Ver dados'}
            </button>
            {aberto && (
              <div className="mt-2 min-w-[360px] rounded-lg border border-gray-200 bg-gray-50 p-2 text-left text-xs shadow-sm">
                <div className="mb-1 font-medium text-gray-700">{pagamentoRecurso ? 'Pagamentos de recurso (deferido)' : 'Detalhamento do recurso'}</div>
                <div className="space-y-1.5">
                  {itens.map((item, index) => (
                    <div key={item.id || index} className="rounded border border-gray-100 bg-white p-2">
                      <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
                        <span className="font-medium text-gray-800">{item.referencia}</span>
                        <span className="font-semibold text-gray-900">{formatarMoedaSeguro(item.valor)}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-gray-500">
                        {item.data && <span>Data: {formatarDataRelatorio(item.data)}</span>}
                        {item.protocolo && <span>Protocolo: {item.protocolo}</span>}
                        {item.procedimento && <span>Proc.: {item.procedimento}</span>}
                        {item.status && <span>Status: {item.status}</span>}
                      </div>
                      {item.observacao && <div className="mt-1 text-gray-600">{item.observacao}</div>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    )
  }

  const colunasPagamentos = [
    { key: 'unidade', label: 'Unidade' },
    { key: 'competencia', label: 'Competência' },
    { key: 'convenio', label: 'Convênio' },
    { key: 'lote', label: 'Lote', formatter: (_, row) => row.lotes?.length ? <div className="flex flex-wrap gap-1">{row.lotes.map(lote => <a key={`${lote.id}-${lote.numero}`} href={lote.link} className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-medium">{lote.numero}<ExternalLink className="w-3 h-3" /></a>)}</div> : row.link ? <a href={row.link} className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-medium">{row.lote}<ExternalLink className="w-3 h-3" /></a> : row.lote },
    { key: 'qtdGuias', label: 'Qtd guias', alinhamento: 'right', defaultVisible: false },
    { key: 'valor', label: 'Valor Faturado', alinhamento: 'right', formatter: (v, row) => {
      const temMultiplasDatas = row.pagamentosPorData && row.pagamentosPorData.length > 1
      const isExpanded = expandirFaturamento[row.id || row.lote]
      return (
        <div className="text-right">
          <div className="font-bold">{formatarMoedaSeguro(v)}</div>
          {temMultiplasDatas && (
            <>
              <button onClick={() => setExpandirFaturamento(prev => ({ ...prev, [row.id || row.lote]: !prev[row.id || row.lote] }))} className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1 ml-auto mt-0.5">
                {isExpanded ? '▲ Ocultar datas' : '▼ Ver por data'}
              </button>
              {isExpanded && row.pagamentosPorData && (
                <div className="mt-2 p-3 bg-gray-50 rounded-lg text-left text-xs border border-gray-200">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-gray-700">Detalhamento por data de pagamento</span>
                    <span className="text-gray-500">
                      Bruto: {formatarMoedaSeguro(row.pagamentosPorData.reduce((s, p) => s + (Number(p.valorBruto || p.valor) || 0), 0))}
                      {' · '}Líquido operadora: {formatarMoedaSeguro(row.pagamentosPorData.reduce((s, p) => s + (Number(p.valorLiquido || p.valor) || 0), 0))}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[620px]">
                      <thead>
                        <tr className="border-b border-gray-200 text-gray-500">
                          <th className="py-1 text-left">Data</th>
                          <th className="py-1 text-right">Sem descontos</th>
                          <th className="py-1 text-right">C/ desc. operadora</th>
                          <th className="py-1 text-right">C/ desc. NF (6,15%)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {row.pagamentosPorData.map((p, idx) => {
                          const bruto = Number(p.valorBruto || p.valor) || 0
                          const liquidoOperadora = Number(p.valorLiquido || p.valor) || 0
                          const liquidoNF = Math.max(0, bruto - calcularTributoNF(bruto))
                          return (
                            <tr key={idx} className="border-t border-gray-100">
                              <td className="py-1 text-left">{formatarDataRelatorio(p.data)}</td>
                              <td className="py-1 text-right font-medium text-gray-900">{formatarMoedaSeguro(bruto)}</td>
                              <td className="py-1 text-right font-medium text-blue-600">{formatarMoedaSeguro(liquidoOperadora)}</td>
                              <td className="py-1 text-right font-medium text-emerald-600">{formatarMoedaSeguro(liquidoNF)}</td>
                            </tr>
                          )
                        })}
                        <tr className="border-t border-gray-200 font-medium">
                          <td className="py-1 text-left text-gray-600">Total</td>
                          <td className="py-1 text-right text-gray-900">{formatarMoedaSeguro(row.pagamentosPorData.reduce((s, p) => s + (Number(p.valorBruto || p.valor) || 0), 0))}</td>
                          <td className="py-1 text-right text-blue-700">{formatarMoedaSeguro(row.pagamentosPorData.reduce((s, p) => s + (Number(p.valorLiquido || p.valor) || 0), 0))}</td>
                          <td className="py-1 text-right text-emerald-700">{formatarMoedaSeguro(row.pagamentosPorData.reduce((s, p) => {
                            const bruto = Number(p.valorBruto || p.valor) || 0
                            return s + Math.max(0, bruto - calcularTributoNF(bruto))
                          }, 0))}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  {row.pagamentosPorData.length > 1 && (
                    <div className="mt-3 h-16">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={row.pagamentosPorData.map(p => {
                          const bruto = Number(p.valorBruto || p.valor) || 0
                          return {
                            data: formatarDataRelatorio(p.data),
                            bruto,
                            liquido: Number(p.valorLiquido || p.valor) || 0,
                            liquidoNF: Math.max(0, bruto - calcularTributoNF(bruto))
                          }
                        })}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                          <XAxis dataKey="data" tick={{ fontSize: 8 }} />
                          <YAxis hide />
                          <RechartsTooltip formatter={(v) => formatarMoedaSeguro(v)} />
                          <Bar dataKey="bruto" name="Sem descontos" fill="#94A3B8" radius={[2, 2, 0, 0]} />
                          <Bar dataKey="liquido" name="Líquido operadora" fill="#3B82F6" radius={[2, 2, 0, 0]} />
                          <Bar dataKey="liquidoNF" name="Líquido NF" fill="#10B981" radius={[2, 2, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )
    } },
    { key: 'protocoloLote', label: 'Protocolo Lote', defaultVisible: false, formatter: (v) => v && v !== 'N/A' ? <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded">{v}</span> : 'N/A' },
    { key: 'previsaoPagamento', label: 'Previsão pagamento', defaultVisible: false, formatter: formatarDataRelatorio },
    { key: 'notaFiscal', label: 'Nota fiscal', defaultVisible: false },
    { key: 'dataEmissaoNotaFiscal', label: 'Data Emissão Nota Fiscal', defaultVisible: false, formatter: (v) => v ? formatarDatasPagamentoRelatorio(v) : 'N/A' },
    { key: 'valorPagoBruto', label: 'Total recebido', alinhamento: 'right', formatter: (v) => formatarMoedaSeguro(v) },
    { key: 'valorPagoProducao', label: 'Recebido · Produção', alinhamento: 'right', defaultVisible: false, formatter: (v) => formatarMoedaSeguro(v) },
    { key: 'valorPagoRecurso', label: 'Recebido · Recurso', alinhamento: 'right', defaultVisible: false, formatter: formatterDetalheFinanceiro('valorPagoRecurso') },
    { key: 'pagamentoReal', label: 'Data(s) Pagamento Real', formatter: (v) => v ? formatarDatasPagamentoRelatorio(v) : 'N/A' },
    { key: 'tributos', label: 'Tributos Retidos', alinhamento: 'right', formatter: (v) => Number(v) > 0 ? `- ${formatarMoedaSeguro(v)}` : '-' },
    { key: 'tributosNF', label: 'Tributos NF (6,15%)', alinhamento: 'right', formatter: (v) => Number(v) > 0 ? `- ${formatarMoedaSeguro(v)}` : '-' },
    { key: 'valorPago', label: 'Valor c/ Desc. Tributos Operadora', alinhamento: 'right', formatter: (v) => formatarMoedaSeguro(v) },
    { key: 'valorPagoComDescTributosNF', label: 'Valor c/ Desc. Tributos NF', alinhamento: 'right', formatter: (v) => formatarMoedaSeguro(v), className: 'font-semibold text-emerald-700' },
    { key: 'valorGlosado', label: 'Glosa original', alinhamento: 'right', formatter: (v) => formatarMoedaSeguro(v) },
    { key: 'valorGlosaAceito', label: 'Glosa aceita', alinhamento: 'right', formatter: (v) => Number(v) > 0 ? formatarMoedaSeguro(v) : '-' },
    { key: 'valorRecursado', label: 'Valor Recursado', alinhamento: 'right', formatter: formatterDetalheFinanceiro('valorRecursado') },
    { key: 'qtdGuiasRecursadas', label: 'Qtd Guias Recursadas', alinhamento: 'right', defaultVisible: false },
    { key: 'valorRecursoDeferido', label: 'Recurso Deferido', alinhamento: 'right', formatter: formatterDetalheFinanceiro('valorRecursoDeferido') },
    { key: 'valorRecursoIndeferido', label: 'Recurso Indeferido', alinhamento: 'right', formatter: formatterDetalheFinanceiro('valorRecursoIndeferido') },
    { key: 'valorRecursoEmAberto', label: 'Recurso Em Aberto', alinhamento: 'right', formatter: (v) => Number(v) > 0 ? formatarMoedaSeguro(v) : '-' },
    { key: 'valorAberto', label: 'Saldo a Receber', alinhamento: 'right', formatter: (v) => formatarMoedaSeguro(v) }
  ]

  return (
    <div>
      <ReportHeader title="Relatório de Pagamentos" subtitle="Todos os pagamentos por unidade, convênio, lote e data de recebimento" periodo={periodo} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-100 bg-blue-50 px-2.5 py-1.5 text-xs text-blue-700">
          <input type="checkbox" checked={agruparConvenio} onChange={(e) => setAgruparConvenio(e.target.checked)} className="rounded border-blue-300" />
          Agrupar por convênio na mesma previsão de pagamento
        </label>
        <select value={filtroStatus} onChange={(e) => setFiltroStatus(e.target.value)} className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-blue-500">
          <option value="todos">Todos os status</option>
          <option value="pagos">✅ Pagos</option>
          <option value="abertos">⏳ Em aberto</option>
          <option value="glosados">⚠️ Com glosa</option>
          <option value="com_tributos">🧾 Com tributos</option>
          <option value="com_recurso">🔄 Com recurso</option>
        </select>
        <span className="text-xs text-gray-500">{linhasFiltradas.length} linha(s) exibidas</span>
      </div>
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6 xl:grid-cols-8 2xl:grid-cols-12">
        <KpiCard title="Valor Faturado" value={formatarMoedaSeguro(totaisFiltrados.valor)} icon={DollarSign} color="blue" tooltip="Valor total faturado (bruto)" />
        <KpiCard title="Total recebido" value={formatarMoedaSeguro(totaisFiltrados.valorPagoBruto)} icon={CreditCard} color="blue" tooltip="Produção recebida + recursos efetivamente pagos, antes dos tributos" />
        <KpiCard title="Recebido · Produção" value={formatarMoedaSeguro(totaisFiltrados.valorPagoProducao)} icon={Wallet} color="green" tooltip="Pagamentos TISS de produção efetivamente documentados" />
        <KpiCard title="Recebido · Recurso" value={formatarMoedaSeguro(totaisFiltrados.valorPagoRecurso)} icon={Scale} color="purple" tooltip="Pagamentos TISS tipo 2 efetivamente documentados; recurso apenas deferido não entra" />
        <KpiCard title="Tributos Retidos" value={`- ${formatarMoedaSeguro(totaisFiltrados.tributos)}`} icon={Receipt} color="red" tooltip="Tributos descontados do valor faturado" />
        <KpiCard title="Tributos NF (6,15%)" value={`- ${formatarMoedaSeguro(totaisFiltrados.tributosNF)}`} icon={FileText} color="orange" tooltip="Tributos estimados da NF: 6,15% sobre o total recebido bruto" />
        <KpiCard title="Líquido · Operadora" value={formatarMoedaSeguro(totaisFiltrados.valorPago)} icon={CheckCircle} color="green" tooltip="Valor líquido efetivamente recebido após retenções da operadora" />
        <KpiCard title="Líquido · NF 6,15%" value={formatarMoedaSeguro(totaisFiltrados.valorPagoComDescTributosNF)} icon={FileCheck} color="green" tooltip="Comparativo: total recebido bruto menos 6,15% calculado sobre o próprio total recebido" />
        <KpiCard title="Glosa original" value={formatarMoedaSeguro(totaisFiltrados.valorGlosado)} icon={AlertCircle} color="red" tooltip="Valor original glosado antes das decisões de recurso" />
        <KpiCard title="Glosas em Aberto" value={formatarMoedaSeguro(totaisFiltrados.valorGlosaEmAberto)} icon={Clock} color="yellow" tooltip="Glosas pendentes ainda não recursadas e sem decisão definitiva" />
        <KpiCard title="Glosa Aceita" value={formatarMoedaSeguro(totaisFiltrados.valorGlosaAceito)} icon={CheckCircle} color="orange" tooltip="Valor da glosa aceito pelo prestador sem recurso" />
        <KpiCard title="Valor Recursado" value={formatarMoedaSeguro(totaisFiltrados.valorRecursado)} icon={Scale} color="orange" tooltip="Valor total em recursos: deferido + indeferido + em aberto" />
        <KpiCard title="Recurso Deferido" value={formatarMoedaSeguro(totaisFiltrados.valorRecursoDeferido)} icon={CheckCircle} color="green" tooltip="Valor de recurso efetivamente pago em demonstrativo TISS; deve acompanhar Recebido · Recurso no mesmo filtro" />
        <KpiCard title="Recurso Indeferido" value={formatarMoedaSeguro(totaisFiltrados.valorRecursoIndeferido)} icon={XCircle} color="red" tooltip="Valor indeferido em recurso (perdido)" />
        <KpiCard title="Recurso Em Aberto" value={formatarMoedaSeguro(totaisFiltrados.valorRecursoEmAberto)} icon={Clock} color="yellow" tooltip="Valor recursado ainda não pago e não indeferido" />
        <KpiCard title="Saldo a Receber" value={formatarMoedaSeguro(totaisFiltrados.valorAberto)} icon={Clock} color="yellow" tooltip="Tudo que ainda pode entrar no caixa; exclui glosa aceita, recurso indeferido e valores já pagos" />
      </div>
      {resumoPorData.length > 0 && (
        <div className="mb-4 rounded-xl border border-gray-100 bg-white p-3 shadow-sm sm:p-3.5">
          <button
            type="button"
            onClick={() => setResumoPorDataAberto(prev => !prev)}
            className="flex w-full items-center justify-between gap-3 text-left"
          >
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900"><Calendar className="h-4 w-4 text-sky-600" /> Resumo por Data de Pagamento Real</h3>
            <span className="flex items-center gap-1 text-xs font-medium text-blue-600">
              {resumoPorDataAberto ? 'Ocultar' : 'Abrir'} {resumoPorDataAberto ? <ChevronDown className="h-4 w-4 rotate-180" /> : <ChevronDown className="h-4 w-4" />}
            </span>
          </button>
          {resumoPorDataAberto && (
          <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100"><tr><th className="text-left py-2 px-3 font-semibold text-gray-600">Data</th><th className="text-right py-2 px-3 font-semibold text-gray-600">Valor Pago</th><th className="text-center py-2 px-3 font-semibold text-gray-600">Lotes</th><th className="text-center py-2 px-3 font-semibold text-gray-600">Guias</th></tr></thead>
                <tbody className="divide-y divide-gray-100">
                  {resumoPorData.map(item => <tr key={item.data} className="hover:bg-gray-50"><td className="py-2 px-3 font-medium">{formatarDataRelatorio(item.data)}</td><td className="py-2 px-3 text-right font-bold text-emerald-600">{formatarMoedaSeguro(item.valorPago)}</td><td className="py-2 px-3 text-center">{item.qtdLotes}</td><td className="py-2 px-3 text-center">{item.qtdGuias}</td></tr>)}
                </tbody>
                <tfoot className="bg-gray-50 border-t font-semibold"><tr><td className="py-2 px-3">TOTAL</td><td className="py-2 px-3 text-right text-emerald-700">{formatarMoedaSeguro(resumoPorData.reduce((acc, i) => acc + Number(i.valorPago), 0))}</td><td className="py-2 px-3 text-center">{resumoPorData.reduce((acc, i) => acc + Number(i.qtdLotes), 0)}</td><td className="py-2 px-3 text-center">{resumoPorData.reduce((acc, i) => acc + Number(i.qtdGuias), 0)}</td></tr></tfoot>
              </table>
            </div>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="data" /><YAxis tickFormatter={(v) => `R$ ${(v / 1000).toFixed(0)}k`} /><RechartsTooltip formatter={(v) => `R$ ${Number(v)?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} /><Bar dataKey="valorPago" fill="#10B981" name="Valor Pago" radius={[4, 4, 0, 0]} /></BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          )}
        </div>
      )}
      <TabelaDetalhada
        titulo={agruparConvenio ? 'Pagamentos agrupados por convênio e previsão' : 'Pagamentos por lote'}
        colunas={colunasPagamentos}
        dados={linhasFiltradas}
        colunasVisiveis={colunasVisiveis}
        setColunasVisiveis={setColunasVisiveis}
        totalizadores={{
          valor: formatarMoedaSeguro(totaisFiltrados.valor),
          valorPagoBruto: formatarMoedaSeguro(totaisFiltrados.valorPagoBruto),
          valorPagoProducao: formatarMoedaSeguro(totaisFiltrados.valorPagoProducao),
          valorPagoRecurso: formatarMoedaSeguro(totaisFiltrados.valorPagoRecurso),
          valorPago: formatarMoedaSeguro(totaisFiltrados.valorPago),
          valorPagoComDescTributosNF: formatarMoedaSeguro(totaisFiltrados.valorPagoComDescTributosNF),
          valorGlosado: formatarMoedaSeguro(totaisFiltrados.valorGlosado),
          valorGlosaEmAberto: formatarMoedaSeguro(totaisFiltrados.valorGlosaEmAberto),
          valorRecursado: formatarMoedaSeguro(totaisFiltrados.valorRecursado),
          valorRecursoDeferido: formatarMoedaSeguro(totaisFiltrados.valorRecursoDeferido),
          valorRecursoIndeferido: formatarMoedaSeguro(totaisFiltrados.valorRecursoIndeferido),
          valorRecursoEmAberto: formatarMoedaSeguro(totaisFiltrados.valorRecursoEmAberto),
          valorAberto: formatarMoedaSeguro(totaisFiltrados.valorAberto),
          tributos: `- ${formatarMoedaSeguro(totaisFiltrados.tributos)}`,
          tributosNF: `- ${formatarMoedaSeguro(totaisFiltrados.tributosNF)}`,
          qtdGuias: totaisFiltrados.qtdGuias || 0,
          qtdLotes: totaisFiltrados.qtdLotes || 0,
          qtdRecursos: totaisFiltrados.qtdRecursos || 0,
          qtdGuiasRecursadas: totaisFiltrados.qtdGuiasRecursadas || 0
        }}
      />
      <div className="mt-6 bg-gradient-to-r from-gray-50 to-gray-100 rounded-xl p-4 border border-gray-200">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
          <div><p className="text-xs text-gray-500">Total de Lotes</p><p className="text-lg font-bold text-gray-900">{totaisFiltrados.qtdLotes || 0}</p></div>
          <div><p className="text-xs text-gray-500">Total de Guias</p><p className="text-lg font-bold text-gray-900">{totaisFiltrados.qtdGuias || 0}</p></div>
          <div><p className="text-xs text-gray-500">Guias com Recurso</p><p className="text-lg font-bold text-gray-900">{totaisFiltrados.qtdGuiasRecursadas || 0}</p></div>
          <div><p className="text-xs text-gray-500">Ticket Médio por Guia</p><p className="text-lg font-bold text-gray-900">{totaisFiltrados.qtdGuias > 0 ? formatarMoedaSeguro(totaisFiltrados.valor / totaisFiltrados.qtdGuias) : 'R$ 0,00'}</p></div>
        </div>
        <div className="mt-3 pt-3 border-t border-gray-200 grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
          <div className="flex justify-between"><span className="text-gray-500">Total de Tributos/Retenções</span><span className="font-bold text-red-600">- {formatarMoedaSeguro(totaisFiltrados.tributos)}</span></div>
          <div className="flex justify-between"><span className="text-gray-500">Tributos NF (6,15%)</span><span className="font-bold text-orange-600">- {formatarMoedaSeguro(totaisFiltrados.tributosNF)}</span></div>
          <div className="flex justify-between"><span className="text-gray-500">Valor Líquido Recebido</span><span className="font-bold text-emerald-600">{formatarMoedaSeguro(totaisFiltrados.valorPago)}</span></div>
          <div className="flex justify-between"><span className="text-gray-500">Total Recursado</span><span className="font-bold text-purple-600">{formatarMoedaSeguro(totaisFiltrados.valorRecursado)}</span></div>
        </div>
      </div>
    </div>
  )
}

// =============================================
// FUNÇÃO CORRIGIDA: gerarRelatorioPagamentos
// Processa os pagamentos com rateio correto por data
// =============================================
const gerarRelatorioPagamentos = async (conciliacoes, filtros = {}) => {
  try {
    if (!conciliacoes || conciliacoes.length === 0) {
      return {
        pagamentos: [],
        agrupadoPorConvenio: [],
        totais: {
          valor: 0,
          valorPago: 0,
          valorPagoBruto: 0,
          valorPagoComDescTributosNF: 0,
          valorPagoProducao: 0,
          valorPagoRecurso: 0,
          valorGlosado: 0,
          valorGlosaEmAberto: 0,
          qtdGlosasEmAberto: 0,
          valorRecursado: 0,
          valorRecursoDeferido: 0,
          valorRecursoIndeferido: 0,
          valorRecursoEmAberto: 0,
          valorAberto: 0,
          tributos: 0,
          tributosNF: 0,
          qtdGuias: 0,
          qtdLotes: 0,
          qtdRecursos: 0,
          qtdGuiasRecursadas: 0
        }
      }
    }

    let conciliacoesFiltradas = conciliacoes
    if (filtros.dataRecebimentoInicio || filtros.dataRecebimentoFim) {
      const inicio = filtros.dataRecebimentoInicio ? normalizarDataRelatorio(filtros.dataRecebimentoInicio) : null
      const fim = filtros.dataRecebimentoFim ? normalizarDataRelatorio(filtros.dataRecebimentoFim) : null
      
      conciliacoesFiltradas = conciliacoes.filter(c => {
        const pagamentosDemo = extrairPagamentosPorDemonstrativo(c.metadata || {})
        const datas = pagamentosDemo.length > 0
          ? [...new Set(pagamentosDemo.map(item => item.data).filter(Boolean))]
          : obterDatasPagamento(c)
        if (datas.length === 0) return false
        
        return datas.some(dataStr => {
          const data = normalizarDataRelatorio(dataStr)
          if (!data) return false
          if (inicio && data < inicio) return false
          if (fim && data > fim) return false
          return true
        })
      })
    }

    const idsConciliacoes = conciliacoesFiltradas.map(c => c.id)
    let recursosPorConciliacao = {}
    let glosasPorConciliacao = {}
    if (idsConciliacoes.length > 0) {
      const [{ data: recursos, error: errRecursos }, { data: glosas, error: errGlosas }] = await Promise.all([
        supabase.from('recursos').select('*').in('conciliacao_id', idsConciliacoes),
        supabase.from('glosas').select('*').in('conciliacao_id', idsConciliacoes),
      ])

      if (!errRecursos && recursos) {
        recursosPorConciliacao = recursos.reduce((acc, r) => {
          if (!acc[r.conciliacao_id]) acc[r.conciliacao_id] = []
          acc[r.conciliacao_id].push(r)
          return acc
        }, {})
      }

      if (!errGlosas && glosas) {
        glosasPorConciliacao = glosas.reduce((acc, g) => {
          if (!acc[g.conciliacao_id]) acc[g.conciliacao_id] = []
          acc[g.conciliacao_id].push(g)
          return acc
        }, {})
      }
    }


    const pagamentos = conciliacoesFiltradas.map(c => {
      const metadata = c.metadata || {}
      const qtdContas = metadata.qtd_contas || c.qtd_guias || 0
      const notaFiscal = getNotaFiscalConciliacao(c)
      const protocoloLote = getProtocoloLote(c)
      
      const valor = Number(c.valor_cobrado || 0)
      const valorPagoInformado = Number(c.valor_pago || 0)
      const valorGlosaAtual = Number(c.valor_glosa || 0)
      const valorGlosaAceito = Number(c.valor_glosa_aceito) || 0
      const tributos = Number(c.valor_tributos || 0)

      const historicoPagamentoReal = obterHistoricoPagamentoReal(c)
      const pagamentosPorDemonstrativo = extrairPagamentosPorDemonstrativo(metadata)
      let valorPago = 0
      let valorPagoBruto = 0
      let valorPagoProducao = 0
      let valorPagoRecursoPeriodo = 0
      const pagamentosPorData = []

      const historicoComValores = historicoPagamentoReal.filter(item => item.valorBruto > 0 || item.valorLiquido > 0)

      if (pagamentosPorDemonstrativo.length > 0) {
        pagamentosPorDemonstrativo.forEach(item => {
          // O demonstrativo detalhado é a fonte primária para o relatório por data:
          // cada movimento mantém sua própria data e seus próprios valores.
          const valorBrutoXml = Number(item.valorBruto) || 0
          const valorTributosXml = Number(item.valorTributos) || 0
          const valorLiquidoXml = Number(item.valorLiquido) || Math.max(0, valorBrutoXml - valorTributosXml)

          valorPago += valorLiquidoXml
          valorPagoBruto += valorBrutoXml
          if (item.categoriaPagamento === 'recurso') valorPagoRecursoPeriodo += valorBrutoXml
          else valorPagoProducao += valorBrutoXml

          pagamentosPorData.push({
            data: item.data,
            datas: [item.data],
            valorLiquido: valorLiquidoXml,
            valorBruto: valorBrutoXml,
            valorTributos: valorTributosXml,
            debitosCreditos: item.debitosCreditos || [],
            registroANS: item.registroANS || '',
            unidadeId: c.unidade_id || '',
            conciliacaoId: c.id,
            lote: c.numero_lote || 'N/A',
            numeroDemonstrativo: item.numeroDemonstrativo || '',
            numeroProtocolo: item.numeroProtocolo || '',
            valorInformado: Number(item.valorInformado) || 0,
            valorGlosa: Number(item.valorGlosa) || 0,
            status_calculado: item.status_calculado || '',
            arquivo: item.arquivo || '',
            totalGuias: Number(item.totalGuias) || Number(item.qtd_contas_original) || 0,
            guiasMovimento: Array.isArray(item.guiasMovimento) ? item.guiasMovimento : [],
            origemData: 'demonstrativo_pagamento',
            tipoPagamento: item.tipoPagamento || '',
            categoriaPagamento: item.categoriaPagamento || 'producao'
          })
        })
      } else if (historicoComValores.length > 0) {
        historicoComValores.forEach(item => {
          valorPago += Number(item.valorLiquido) || 0
          const valorBrutoHistorico = Number(item.valorBruto) || Number(item.valorLiquido) || 0
          valorPagoBruto += valorBrutoHistorico
          if (item.categoriaPagamento === 'recurso') valorPagoRecursoPeriodo += valorBrutoHistorico
          else valorPagoProducao += valorBrutoHistorico
          pagamentosPorData.push({
            data: item.data,
            datas: [item.data],
            valorLiquido: Number(item.valorLiquido) || 0,
            valorBruto: Number(item.valorBruto) || Number(item.valorLiquido) || 0,
            valorTributos: Number(item.valorTributos) || 0,
            conciliacaoId: c.id,
            lote: c.numero_lote || 'N/A',
            origemData: 'historico_pagamentos'
          })
        })
      } else {
        valorPagoBruto = Math.min(valorPagoInformado, Math.max(0, valor - valorGlosaAtual))
        valorPagoProducao = valorPagoBruto
        // Líquido da operadora desconta apenas retenções reais da operadora.
        // Tributos NF (6,15%) são um cenário comparativo do relatório.
        valorPago = Math.max(0, valorPagoBruto - tributos)
        
        const datas = obterDatasPagamento(c)
        // Sem um demonstrativo/histórico detalhado, só atribuímos o agregado quando
        // existe exatamente uma data real. Nunca dividimos um total entre datas.
        if (datas.length === 1 && valorPagoBruto > 0) {
          const data = datas[0].trim()
          pagamentosPorData.push({
            data,
            datas: [data],
            valorLiquido: valorPago,
            valorBruto: valorPagoBruto,
            valorTributos: tributos,
            conciliacaoId: c.id,
            lote: c.numero_lote || 'N/A',
            origemData: 'conciliacao'
          })
        }
      }

      const valorPagoBrutoTotalConciliacao = Math.max(valorPagoBruto, valorPagoInformado)
      const filtrarPorDataRecebimento = Boolean(filtros.dataRecebimentoInicio || filtros.dataRecebimentoFim)
      let pagamentosPorDataPeriodo = filtrarPorDataRecebimento
        ? pagamentosPorData.filter(item => dataDentroPeriodo(
            item.data,
            filtros.dataRecebimentoInicio || null,
            filtros.dataRecebimentoFim || null
          ))
        : pagamentosPorData

      if (filtrarPorDataRecebimento) {
        valorPago = pagamentosPorDataPeriodo.reduce((soma, item) => soma + (Number(item.valorLiquido) || 0), 0)
        valorPagoBruto = pagamentosPorDataPeriodo.reduce((soma, item) => soma + (Number(item.valorBruto) || 0), 0)
        valorPagoProducao = pagamentosPorDataPeriodo
          .filter(item => item.categoriaPagamento !== 'recurso')
          .reduce((soma, item) => soma + (Number(item.valorBruto) || 0), 0)
        valorPagoRecursoPeriodo = pagamentosPorDataPeriodo
          .filter(item => item.categoriaPagamento === 'recurso')
          .reduce((soma, item) => soma + (Number(item.valorBruto) || 0), 0)
      }

      // Tributos NF comparativos usam a mesma base do card "Total recebido":
      // 6,15% sobre o valor bruto efetivamente recebido, nunca sobre o faturado.
      const tributosNF = calcularTributoNF(valorPagoBruto)
      const valorPagoComDescTributosNF = Math.max(0, valorPagoBruto - tributosNF)

      const recursosBanco = recursosPorConciliacao[c.id] || []
      const glosasBanco = glosasPorConciliacao[c.id] || []
      const resumoGlosas = resumirGlosasDaConciliacao(glosasBanco, recursosBanco)
      const valorGlosaEmAberto = Number(resumoGlosas.valorDisponivel || 0)
      const qtdGlosasEmAberto = resumoGlosas.disponiveis.length

      // A tabela recursos é a fonte primária. Metadata só entra como fallback legado,
      // nunca somada ao mesmo recurso já persistido no banco.
      const recursosConsolidados = consolidarRecursosComFallback({
        recursos: recursosBanco,
        conciliacao: c,
        metadata,
      })
      const valorRecursado = recursosConsolidados.solicitado
      const valorRecursoIndeferido = recursosConsolidados.indeferido
      const qtdGuiasRecursadas = recursosConsolidados.qtdGuias

      // Compatibilidade legada: respostas antigas de recurso podem ser a única
      // pista para classificar um pagamento sem tipo TISS. Esse valor NÃO entra
      // como "Recurso Deferido" no relatório; serve apenas para reconhecer o
      // movimento financeiro antigo.
      const referenciaLegadaPagamentoRecurso = recursosConsolidados.deferido
      const pagamentosReconciliados = reconciliarCategoriasPagamento(
        pagamentosPorData,
        referenciaLegadaPagamentoRecurso
      )
      pagamentosPorDataPeriodo = filtrarPorDataRecebimento
        ? pagamentosReconciliados.filter(item => dataDentroPeriodo(
            item.data,
            filtros.dataRecebimentoInicio || null,
            filtros.dataRecebimentoFim || null
          ))
        : pagamentosReconciliados

      valorPagoProducao = pagamentosPorDataPeriodo
        .filter(item => item.categoriaPagamento !== 'recurso')
        .reduce((soma, item) => soma + (Number(item.valorBruto) || 0), 0)
      valorPagoRecursoPeriodo = pagamentosPorDataPeriodo
        .filter(item => item.categoriaPagamento === 'recurso')
        .reduce((soma, item) => soma + (Number(item.valorBruto) || 0), 0)

      // Regra financeira MedSync:
      // "Recurso Deferido" só existe quando há pagamento de recurso documentado.
      // Resposta/acatamento da operadora não cria um estágio financeiro separado.
      const valorRecursoDeferido = Number(valorPagoRecursoPeriodo.toFixed(2))
      const valorRecursoEmAberto = Number(Math.max(
        0,
        valorRecursado - valorRecursoDeferido - valorRecursoIndeferido
      ).toFixed(2))

      const valorGlosado = calcularGlosaOriginal({
        conciliacao: c,
        valorRecursado,
        valorGlosaAtual,
        valorGlosaAceita: valorGlosaAceito,
      })
      
      // Saldo financeiro representa tudo que ainda pode ser recebido.
      // Recursos em aberto e deferidos sem pagamento permanecem no saldo;
      // glosa aceita e recurso indeferido são perdas definitivas.
      const valorAberto = calcularSaldoReceber({
        valorApresentado: valor,
        valorPagoBruto: valorPagoBrutoTotalConciliacao,
        valorGlosaAceita: valorGlosaAceito,
        valorRecursoIndeferido
      })

      const datasUnicas = [...new Set(pagamentosPorDataPeriodo.flatMap(p => p.datas || []))].sort()
      const pagamentoRealString = datasUnicas.join(', ')

      return {
        id: c.id,
        unidade: c.unidades?.nome || 'N/A',
        convenio: c.convenios?.nome || 'N/A',
        competencia: competenciaRelatorio(c.data_competencia),
        qtdGuias: qtdContas,
        qtdGuiasRecursadas,
        valor,
        tributos,
        tributosNF,
        lote: c.numero_lote || 'N/A',
        protocoloLote,
        link: `/conciliacao/detalhes/${c.id}`,
        lotes: [{ id: c.id, numero: c.numero_lote || 'N/A', link: `/conciliacao/detalhes/${c.id}` }],
        notaFiscal,
        dataEmissaoNotaFiscal: obterDataEmissaoNotaFiscal(c),
        previsaoPagamento: c.data_pagamento,
        pagamentoReal: pagamentoRealString,
        pagamentosPorData: pagamentosPorDataPeriodo,
        valorPago,
        valorPagoBruto,
        valorPagoComDescTributosNF,
        valorPagoProducao,
        valorPagoRecurso: valorPagoRecursoPeriodo,
        valorGlosado,
        valorGlosaEmAberto,
        qtdGlosasEmAberto,
        valorGlosaAceito,
        valorRecursado,
        valorRecursoDeferido,
        valorRecursoIndeferido,
        valorRecursoEmAberto,
        valorAberto,
        metadata,
        status: c.status || 'pendente',
        recursos: recursosBanco,
        qtdRecursos: recursosBanco.length > 0
          ? recursosBanco.length
          : (Array.isArray(metadata?.protocolos)
              ? metadata.protocolos.filter(p => p?.tipo === 'recurso').length
              : 0)
      }
    })

    const totais = pagamentos.reduce((a, p) => ({
      valor: a.valor + p.valor,
      valorPago: a.valorPago + p.valorPago,
      valorPagoBruto: a.valorPagoBruto + p.valorPagoBruto,
      valorPagoComDescTributosNF: a.valorPagoComDescTributosNF + p.valorPagoComDescTributosNF,
      valorPagoProducao: a.valorPagoProducao + p.valorPagoProducao,
      valorPagoRecurso: a.valorPagoRecurso + p.valorPagoRecurso,
      valorGlosado: a.valorGlosado + p.valorGlosado,
      valorGlosaEmAberto: a.valorGlosaEmAberto + p.valorGlosaEmAberto,
      qtdGlosasEmAberto: a.qtdGlosasEmAberto + p.qtdGlosasEmAberto,
      valorGlosaAceito: a.valorGlosaAceito + p.valorGlosaAceito,
      valorRecursado: a.valorRecursado + p.valorRecursado,
      valorRecursoDeferido: a.valorRecursoDeferido + p.valorRecursoDeferido,
      valorRecursoIndeferido: a.valorRecursoIndeferido + p.valorRecursoIndeferido,
      valorRecursoEmAberto: a.valorRecursoEmAberto + p.valorRecursoEmAberto,
      valorAberto: a.valorAberto + p.valorAberto,
      tributos: a.tributos + p.tributos,
      tributosNF: a.tributosNF + p.tributosNF,
      qtdGuias: a.qtdGuias + p.qtdGuias,
      qtdLotes: a.qtdLotes + 1,
      qtdRecursos: a.qtdRecursos + p.qtdRecursos,
      qtdGuiasRecursadas: a.qtdGuiasRecursadas + p.qtdGuiasRecursadas
    }), {
      valor: 0,
      valorPago: 0,
      valorPagoBruto: 0,
      valorPagoComDescTributosNF: 0,
      valorPagoProducao: 0,
      valorPagoRecurso: 0,
      valorGlosado: 0,
      valorGlosaEmAberto: 0,
      qtdGlosasEmAberto: 0,
      valorGlosaAceito: 0,
      valorRecursado: 0,
      valorRecursoDeferido: 0,
      valorRecursoIndeferido: 0,
      valorRecursoEmAberto: 0,
      valorAberto: 0,
      tributos: 0,
      tributosNF: 0,
      qtdGuias: 0,
      qtdLotes: 0,
      qtdRecursos: 0,
      qtdGuiasRecursadas: 0
    })

    const agrupadoMap = pagamentos.reduce((acc, p) => {
      const key = `${p.unidade}|${p.convenio}|${p.previsaoPagamento || 'sem_previsao'}`
      
      if (!acc[key]) {
        acc[key] = {
          ...p,
          lote: '',
          link: '',
          lotes: [],
          notasFiscais: [],
          datasEmissaoNotaFiscal: [],
          pagamentosReais: [],
          protocolosLote: [],
          qtdGuias: 0,
          qtdGuiasRecursadas: 0,
          valor: 0,
          tributos: 0,
          tributosNF: 0,
          valorPago: 0,
          valorPagoBruto: 0,
          valorPagoComDescTributosNF: 0,
          valorPagoProducao: 0,
          valorPagoRecurso: 0,
          valorGlosado: 0,
          valorGlosaEmAberto: 0,
          qtdGlosasEmAberto: 0,
          valorGlosaAceito: 0,
          valorRecursado: 0,
          valorRecursoDeferido: 0,
          valorRecursoIndeferido: 0,
          valorRecursoEmAberto: 0,
          valorAberto: 0,
          qtdRecursos: 0,
          pagamentosPorData: [],
          recursos: []
        }
      }

      const item = acc[key]
      
      item.qtdGuias += p.qtdGuias
      item.qtdGuiasRecursadas += p.qtdGuiasRecursadas
      item.valor += p.valor
      item.tributos += p.tributos
      item.tributosNF += p.tributosNF
      item.valorPago += p.valorPago
      item.valorPagoBruto += p.valorPagoBruto
      item.valorPagoComDescTributosNF += p.valorPagoComDescTributosNF
      item.valorPagoProducao += p.valorPagoProducao
      item.valorPagoRecurso += p.valorPagoRecurso
      item.valorGlosado += p.valorGlosado
      item.valorGlosaEmAberto += p.valorGlosaEmAberto
      item.qtdGlosasEmAberto += p.qtdGlosasEmAberto
      item.valorGlosaAceito += p.valorGlosaAceito
      item.valorRecursado += p.valorRecursado
      item.valorRecursoDeferido += p.valorRecursoDeferido
      item.valorRecursoIndeferido += p.valorRecursoIndeferido
      item.valorRecursoEmAberto += p.valorRecursoEmAberto
      item.valorAberto += p.valorAberto
      item.qtdRecursos += p.qtdRecursos

      if (p.pagamentosPorData && p.pagamentosPorData.length > 0) {
        item.pagamentosPorData = [...item.pagamentosPorData, ...p.pagamentosPorData]
      }
      if (Array.isArray(p.recursos) && p.recursos.length > 0) {
        item.recursos = [...item.recursos, ...p.recursos]
      }
      
      if (p.lote && p.lote !== 'N/A') {
        item.lote = item.lote ? `${item.lote}, ${p.lote}` : p.lote
      }
      
      if (p.protocoloLote && p.protocoloLote !== 'N/A') {
        item.protocolosLote.push(p.protocoloLote)
        item.protocoloLote = [...new Set(item.protocolosLote)].join(', ')
      }
      
      if (p.lotes) {
        item.lotes = [...item.lotes, ...p.lotes]
      }
      
      if (p.notaFiscal && p.notaFiscal !== 'N/A') {
        item.notasFiscais.push(p.notaFiscal)
        item.notaFiscal = [...new Set(item.notasFiscais)].join(', ')
      }

      if (p.dataEmissaoNotaFiscal) {
        item.datasEmissaoNotaFiscal.push(p.dataEmissaoNotaFiscal)
        item.dataEmissaoNotaFiscal = [...new Set(item.datasEmissaoNotaFiscal)].join(', ')
      }
      
      if (p.pagamentoReal && p.pagamentoReal !== 'N/A') {
        item.pagamentosReais.push(p.pagamentoReal)
        item.pagamentoReal = [...new Set(item.pagamentosReais)].join(', ')
      }

      return acc
    }, {})

    return {
      pagamentos,
      agrupadoPorConvenio: Object.values(agrupadoMap),
      totais
    }

  } catch (error) {
    console.error('❌ Erro ao gerar relatório de pagamentos:', error)
    return {
      pagamentos: [],
      agrupadoPorConvenio: [],
      totais: {
        valor: 0,
        valorPago: 0,
        valorPagoBruto: 0,
        valorPagoComDescTributosNF: 0,
        valorGlosado: 0,
        valorGlosaEmAberto: 0,
        qtdGlosasEmAberto: 0,
        valorRecursado: 0,
        valorRecursoDeferido: 0,
        valorRecursoIndeferido: 0,
        valorRecursoEmAberto: 0,
        valorAberto: 0,
        tributos: 0,
        tributosNF: 0,
        qtdGuias: 0,
        qtdLotes: 0,
        qtdRecursos: 0,
        qtdGuiasRecursadas: 0
      }
    }
  }
}

// =============================================
// RELATÓRIO DE FATURAMENTO
// =============================================
const RelatorioFaturamentoDetalhado = ({ data, periodo }) => {
  const [colunasVisiveis, setColunasVisiveis] = useState({})
  const evolucaoData = data?.evolucaoMensal || []
  const distribuicaoData = Object.entries(data?.porConvenio || {}).map(([name, value]) => ({ name, value }))
  const topConvenios = distribuicaoData.sort((a, b) => b.value - a.value).slice(0, 5)
  const outrosValue = distribuicaoData.slice(5).reduce((sum, item) => sum + item.value, 0)
  const pieData = [...topConvenios]
  if (outrosValue > 0) pieData.push({ name: 'Outros', value: outrosValue })
  const colunas = [
    { key: 'unidade', label: 'Unidade' },
    { key: 'convenio', label: 'Convênio' },
    { key: 'valor', label: 'Valor Faturado', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}` },
    { key: 'quantidade', label: 'Qtd', alinhamento: 'right' },
    { key: 'ticketMedio', label: 'Ticket Médio', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}` },
    { key: 'participacao', label: 'Participação', alinhamento: 'center', formatter: (v) => `${v?.toFixed(1)}%` }
  ]
  return (
    <div className="space-y-6">
      <ReportHeader title="Relatório de Faturamento" subtitle="Análise completa do faturamento por período, unidade e convênio" periodo={periodo} />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Faturamento Total" value={data?.total || 0} change={12.5} icon={DollarSign} color="green" prefix="R$ " />
        <KpiCard title="Ticket Médio" value={data?.ticketMedio || 0} change={5.2} icon={TrendingUp} color="blue" prefix="R$ " />
        <KpiCard title="Conciliações" value={data?.quantidade || 0} change={8.3} icon={FileText} color="purple" />
        <KpiCard title="Taxa de Crescimento" value={data?.crescimento || 0} icon={Activity} color="yellow" suffix="%" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <h3 className="font-semibold text-gray-900 mb-4">Evolução Mensal do Faturamento</h3>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={evolucaoData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="mes" />
              <YAxis tickFormatter={(v) => `R$ ${(v / 1000).toFixed(0)}k`} />
              <RechartsTooltip formatter={(v) => `R$ ${v?.toLocaleString('pt-BR')}`} />
              <Area type="monotone" dataKey="valor" stroke="#3B82F6" fill="url(#colorGradient)" />
              <defs><linearGradient id="colorGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#3B82F6" stopOpacity={0.8}/><stop offset="95%" stopColor="#3B82F6" stopOpacity={0.1}/></linearGradient></defs>
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <h3 className="font-semibold text-gray-900 mb-4">Distribuição por Convênio</h3>
          <ResponsiveContainer width="100%" height={300}>
            <RePieChart>
              <Pie data={pieData} cx="50%" cy="50%" label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`} outerRadius={100} dataKey="value">
                {pieData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
              </Pie>
              <RechartsTooltip formatter={(v) => `R$ ${v?.toLocaleString('pt-BR')}`} />
            </RePieChart>
          </ResponsiveContainer>
        </div>
      </div>
      <TabelaDetalhada titulo="Detalhamento por Unidade e Convênio" colunas={colunas} dados={data?.detalhes || []} colunasVisiveis={colunasVisiveis} setColunasVisiveis={setColunasVisiveis} totalizadores={{ valor: `R$ ${data?.total?.toLocaleString('pt-BR')}`, quantidade: data?.quantidade, participacao: '100%' }} />
    </div>
  )
}

// =============================================
// RELATÓRIO DE GLOSAS
// =============================================
const RelatorioGlosasDetalhado = ({ data, periodo }) => {
  const [colunasVisiveis, setColunasVisiveis] = useState({})
  const statusData = Object.entries(data?.porStatus || {}).map(([name, value]) => ({ name, value }))
  const motivoData = Object.entries(data?.porMotivo || {}).slice(0, 5).map(([name, value]) => ({ name, value }))
  const colunas = [
    { key: 'data', label: 'Data', alinhamento: 'left', formatter: (v) => new Date(v).toLocaleDateString('pt-BR') },
    { key: 'unidade', label: 'Unidade' },
    { key: 'convenio', label: 'Convênio' },
    { key: 'codigo', label: 'Código' },
    { key: 'descricao', label: 'Descrição' },
    { key: 'notaFiscal', label: 'NF' },
    { key: 'valor', label: 'Valor', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}`, className: 'text-red-600 font-medium' },
    { key: 'valorAceito', label: 'Valor aceito', alinhamento: 'right', formatter: (v) => Number(v) > 0 ? `R$ ${Number(v).toLocaleString('pt-BR')}` : '-', className: 'text-orange-600 font-medium' },
    { key: 'status', label: 'Status', alinhamento: 'center', formatter: (v) => {
      const statusClass = v === 'pendente' ? 'bg-yellow-100 text-yellow-700' : ['aceito', 'aceita', 'deferida'].includes(v) ? 'bg-green-100 text-green-700' : v === 'em_recurso' ? 'bg-blue-100 text-blue-700' : 'bg-red-100 text-red-700'
      return <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusClass}`}>{v === 'em_recurso' ? 'Em Recurso' : v}</span>
    }}
  ]
  return (
    <div className="space-y-6">
      <ReportHeader title="Relatório de Glosas" subtitle="Detalhamento de glosas por tipo, motivo e status" periodo={periodo} />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard title="Total Glosado" value={data?.total || 0} icon={AlertCircle} color="red" prefix="R$ " />
        <KpiCard title="Glosa Aceita" value={data?.totalAceito || 0} icon={CheckCircle} color="orange" prefix="R$ " />
        <KpiCard title="Quantidade" value={data?.quantidade || 0} icon={FileText} color="orange" />
        <KpiCard title="Taxa de Glosa" value={data?.taxaGlosa || 0} icon={Percent} color="yellow" suffix="%" />
        <KpiCard title="Média por Glosa" value={data?.mediaGlosa || 0} icon={DollarSign} color="purple" prefix="R$ " />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <h3 className="font-semibold text-gray-900 mb-4">Distribuição por Status</h3>
          <ResponsiveContainer width="100%" height={300}>
            <RePieChart>
              <Pie data={statusData} cx="50%" cy="50%" label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`} outerRadius={100} dataKey="value">
                {statusData.map((entry, index) => <Cell key={`cell-${index}`} fill={index === 0 ? '#EF4444' : index === 1 ? '#10B981' : '#F59E0B'} />)}
              </Pie>
              <RechartsTooltip formatter={(v) => `R$ ${v?.toLocaleString('pt-BR')}`} />
            </RePieChart>
          </ResponsiveContainer>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <h3 className="font-semibold text-gray-900 mb-4">Principais Motivos de Glosa</h3>
          <div className="space-y-3">
            {motivoData.map(({ name, value }) => {
              const percentual = data?.total > 0 ? (value / data.total) * 100 : 0
              return (
                <div key={name}>
                  <div className="flex justify-between text-sm mb-1"><span className="text-gray-700">{name}</span><span className="font-medium text-red-600">R$ {value?.toLocaleString('pt-BR')}</span></div>
                  <div className="w-full h-2 bg-gray-200 rounded-full"><div className="h-2 bg-gradient-to-r from-red-500 to-red-600 rounded-full" style={{ width: `${percentual}%` }} /></div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
      <TabelaDetalhada titulo="Lista de Glosas" colunas={colunas} dados={data?.listaGlosas || []} colunasVisiveis={colunasVisiveis} setColunasVisiveis={setColunasVisiveis} totalizadores={{ valor: `R$ ${data?.total?.toLocaleString('pt-BR')}`, valorAceito: `R$ ${(data?.totalAceito || 0).toLocaleString('pt-BR')}` }} />
    </div>
  )
}

// =============================================
// RELATÓRIO DE RECURSOS
// =============================================
const RelatorioRecursosDetalhado = ({ data, periodo }) => {
  const [colunasVisiveis, setColunasVisiveis] = useState({})
  const taxaSucesso = data?.totalSolicitado > 0 ? (data.totalDeferido / data.totalSolicitado) * 100 : 0
  const colunas = [
    { key: 'dataAbertura', label: 'Data Abertura', alinhamento: 'left', formatter: (v) => new Date(v).toLocaleDateString('pt-BR') },
    { key: 'unidade', label: 'Unidade' },
    { key: 'protocolo', label: 'Protocolo', className: 'font-mono' },
    { key: 'valorSolicitado', label: 'Valor Recursado', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}` },
    { key: 'valorIndeferido', label: 'Valor Indeferido', alinhamento: 'right', formatter: (v) => Number(v) > 0 ? `R$ ${v?.toLocaleString('pt-BR')}` : '-', className: 'text-red-600 font-medium' },
    { key: 'status', label: 'Status do retorno', alinhamento: 'center', formatter: (v) => {
      const statusClass = v === 'indeferido' ? 'bg-red-100 text-red-700' : v === 'aberto' || v === 'em_analise' ? 'bg-yellow-100 text-yellow-700' : 'bg-blue-100 text-blue-700'
      return <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusClass}`}>{v}</span>
    }}
  ]
  return (
    <div className="space-y-6">
      <ReportHeader title="Relatório de Recursos" subtitle="Recursado, pagamentos efetivos de recurso, indeferidos e valores ainda em aberto" periodo={periodo} />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Valor Recursado" value={data?.totalSolicitado || 0} icon={TrendingUp} color="blue" prefix="R$ " />
        <KpiCard title="Recurso Deferido (Pago)" value={data?.totalDeferido || 0} icon={CheckCircle} color="green" prefix="R$ " />
        <KpiCard title="Recurso Indeferido" value={data?.totalIndeferido || 0} icon={XCircle} color="red" prefix="R$ " />
        <KpiCard title="Recurso Em Aberto" value={data?.totalEmAberto || 0} icon={Clock} color="yellow" prefix="R$ " />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-4 text-center border border-blue-100"><p className="text-sm text-gray-600">Ticket Médio Recursado</p><p className="text-xl font-bold text-blue-600">R$ {(data?.totalSolicitado / (data?.quantidade || 1)).toLocaleString('pt-BR')}</p></div>
        <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl p-4 text-center border border-green-100"><p className="text-sm text-gray-600">Ticket Médio Deferido (Pago)</p><p className="text-xl font-bold text-green-600">R$ {(data?.totalDeferido / (data?.quantidade || 1)).toLocaleString('pt-BR')}</p></div>
        <div className="bg-gradient-to-r from-purple-50 to-pink-50 rounded-xl p-4 text-center border border-purple-100"><p className="text-sm text-gray-600">Recuperação efetiva</p><p className="text-xl font-bold text-purple-600">{taxaSucesso.toFixed(1)}%</p></div>
      </div>
      <TabelaDetalhada
        titulo="Itens de Recurso"
        colunas={colunas}
        dados={data?.listaRecursos || []}
        colunasVisiveis={colunasVisiveis}
        setColunasVisiveis={setColunasVisiveis}
        totalizadores={{
          valorSolicitado: `R$ ${data?.totalSolicitado?.toLocaleString('pt-BR')}`,
          valorIndeferido: `R$ ${data?.totalIndeferido?.toLocaleString('pt-BR')}`
        }}
      />
    </div>
  )
}

// =============================================
// RELATÓRIO DE CONCILIAÇÃO
// =============================================
const RelatorioConciliacaoDetalhado = ({ data, periodo }) => {
  const [colunasVisiveis, setColunasVisiveis] = useState({})
  const eficiencia = data?.quantidade > 0 ? (data.conciliadas / data.quantidade) * 100 : 0
  const colunas = [
    { key: 'data', label: 'Data', alinhamento: 'left', formatter: (v) => new Date(v).toLocaleDateString('pt-BR') },
    { key: 'unidade', label: 'Unidade' },
    { key: 'convenio', label: 'Convênio' },
    { key: 'numeroLote', label: 'Pré-Nota', className: 'font-mono' },
    { key: 'valorCobrado', label: 'Cobrado', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}` },
    { key: 'valorPago', label: 'Pago', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}`, className: 'text-green-600 font-medium' },
    { key: 'status', label: 'Status', alinhamento: 'center', formatter: (v) => {
      const statusClass = v === 'conciliada' || v === 'conciliada_com_glosa' ? 'bg-green-100 text-green-700' : v === 'pendente' ? 'bg-yellow-100 text-yellow-700' : 'bg-blue-100 text-blue-700'
      return <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusClass}`}>{v === 'conciliada_com_glosa' ? 'Conciliada c/ Glosa' : v}</span>
    }}
  ]
  return (
    <div className="space-y-6">
      <ReportHeader title="Relatório de Conciliação" subtitle="Resumo das conciliações realizadas com valores e status" periodo={periodo} />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Total Cobrado" value={data?.totalCobrado || 0} icon={DollarSign} color="blue" prefix="R$ " />
        <KpiCard title="Total Pago" value={data?.totalPago || 0} icon={CheckCircle} color="green" prefix="R$ " />
        <KpiCard title="Total Glosa" value={data?.totalGlosa || 0} icon={AlertCircle} color="red" prefix="R$ " />
        <KpiCard title="Eficiência" value={eficiencia} icon={Target} color="purple" suffix="%" />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {Object.entries(data?.porStatus || {}).map(([status, qtd]) => (
          <div key={status} className="bg-white rounded-xl border border-gray-100 p-4 text-center hover:shadow-md transition">
            <p className="text-sm text-gray-500 capitalize">{status === 'conciliada' || status === 'conciliada_com_glosa' ? 'Conciliadas' : status === 'pendente' ? 'Pendentes' : status}</p>
            <p className="text-2xl font-bold text-gray-900">{qtd}</p>
            <p className="text-xs text-gray-400">{data?.quantidade > 0 ? ((qtd / data.quantidade) * 100).toFixed(1) : 0}% do total</p>
          </div>
        ))}
      </div>
      <TabelaDetalhada titulo="Lista de Conciliações" colunas={colunas} dados={data?.listaConciliacoes || []} colunasVisiveis={colunasVisiveis} setColunasVisiveis={setColunasVisiveis} totalizadores={{ valorCobrado: `R$ ${data?.totalCobrado?.toLocaleString('pt-BR')}`, valorPago: `R$ ${data?.totalPago?.toLocaleString('pt-BR')}` }} />
    </div>
  )
}

// =============================================
// RELATÓRIO DE PRODUÇÃO
// =============================================
const RelatorioProducaoDetalhado = ({ data, periodo }) => {
  const [colunasVisiveis, setColunasVisiveis] = useState({})
  const unidadeData = Object.entries(data?.porUnidade || {}).map(([name, value]) => ({ name, value }))
  const colunas = [
    { key: 'unidade', label: 'Unidade', className: 'font-medium' },
    { key: 'quantidade', label: 'Qtd Guias', alinhamento: 'right' },
    { key: 'percentual', label: 'Participação', alinhamento: 'center', formatter: (v) => `${v?.toFixed(1)}%` }
  ]
  return (
    <div className="space-y-6">
      <ReportHeader title="Relatório de Produção" subtitle="Volume de guias processadas por unidade e período" periodo={periodo} />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard title="Total de Guias" value={data?.totalGuias || 0} icon={FileText} color="blue" />
        <StatCard title="Média Diária" value={data?.mediaDiaria || 0} icon={Calendar} color="green" />
        <StatCard title="Produtividade" value={data?.produtividade || 0} icon={Zap} color="purple" suffix=" guias/dia" />
      </div>
      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
        <h3 className="font-semibold text-gray-900 mb-4">Produção por Unidade</h3>
        <ResponsiveContainer width="100%" height={350}>
          <BarChart data={unidadeData}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" angle={-45} textAnchor="end" height={80} /><YAxis /><RechartsTooltip formatter={(v) => `${v} guias`} /><Bar dataKey="value" fill="#3B82F6" radius={[8, 8, 0, 0]}>{unidadeData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}</Bar></BarChart>
        </ResponsiveContainer>
      </div>
      <TabelaDetalhada titulo="Produção Detalhada por Unidade" colunas={colunas} dados={data?.detalhesUnidades || []} colunasVisiveis={colunasVisiveis} setColunasVisiveis={setColunasVisiveis} totalizadores={{ quantidade: data?.totalGuias, percentual: '100%' }} />
    </div>
  )
}

// =============================================
// RELATÓRIO DE INADIMPLÊNCIA
// =============================================
const RelatorioInadimplenciaDetalhado = ({ data, periodo }) => {
  const [colunasVisiveis, setColunasVisiveis] = useState({})
  const colunas = [
    { key: 'convenio', label: 'Convênio', className: 'font-medium' },
    { key: 'valorPendente', label: 'Valor Pendente', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}`, className: 'text-red-600 font-medium' },
    { key: 'diasAtraso', label: 'Dias em Atraso', alinhamento: 'right', className: 'text-orange-600' },
    { key: 'status', label: 'Situação', alinhamento: 'center', formatter: (v) => {
      const statusClass = v === 'critico' ? 'bg-red-100 text-red-700' : v === 'alerta' ? 'bg-yellow-100 text-yellow-700' : 'bg-green-100 text-green-700'
      return <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusClass}`}>{v === 'critico' ? 'Crítico' : v === 'alerta' ? 'Alerta' : 'Normal'}</span>
    }}
  ]
  return (
    <div className="space-y-6">
      <ReportHeader title="Relatório de Inadimplência" subtitle="Pagamentos pendentes e atrasados por convênio" periodo={periodo} />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <KpiCard title="Total Pendente" value={data?.totalPendente || 0} icon={Clock} color="red" prefix="R$ " />
        <KpiCard title="Conciliações Atrasadas" value={data?.quantidadeAtrasadas || 0} icon={AlertCircle} color="orange" />
        <KpiCard title="Ticket Médio Pendente" value={data?.ticketMedioPendente || 0} icon={DollarSign} color="yellow" prefix="R$ " />
      </div>
      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
        <h3 className="font-semibold text-gray-900 mb-4">Pendências por Convênio</h3>
        <div className="space-y-3">
          {Object.entries(data?.porConvenio || {}).map(([nome, valor]) => {
            const percentual = data?.totalPendente > 0 ? (valor / data.totalPendente) * 100 : 0
            return (
              <div key={nome}>
                <div className="flex justify-between text-sm mb-1"><span className="text-gray-700">{nome}</span><span className="font-medium text-red-600">R$ {valor?.toLocaleString('pt-BR')}</span></div>
                <div className="w-full h-2 bg-gray-200 rounded-full"><div className="h-2 bg-gradient-to-r from-red-500 to-red-600 rounded-full" style={{ width: `${percentual}%` }} /></div>
              </div>
            )
          })}
        </div>
      </div>
      <TabelaDetalhada titulo="Detalhamento de Pendências" colunas={colunas} dados={data?.detalhesPendencias || []} colunasVisiveis={colunasVisiveis} setColunasVisiveis={setColunasVisiveis} totalizadores={{ valorPendente: `R$ ${data?.totalPendente?.toLocaleString('pt-BR')}` }} />
    </div>
  )
}

// =============================================
// RELATÓRIO DE DESEMPENHO POR CONVÊNIO
// =============================================
const RelatorioDesempenhoConvenio = ({ data, periodo }) => {
  const [colunasVisiveis, setColunasVisiveis] = useState({})
  const colunas = [
    { key: 'posicao', label: '#', alinhamento: 'center', formatter: (v) => (
      <div className="flex items-center justify-center">
        {v === 1 && <Trophy className="w-4 h-4 text-yellow-500" />}
        {v === 2 && <Medal className="w-4 h-4 text-gray-400" />}
        {v === 3 && <Medal className="w-4 h-4 text-amber-600" />}
        {v > 3 && <span className="text-gray-500">{v}</span>}
      </div>
    ) },
    { key: 'nome', label: 'Convênio', className: 'font-medium' },
    { key: 'faturamento', label: 'Faturamento', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}` },
    { key: 'ticketMedio', label: 'Ticket Médio', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}` },
    { key: 'taxaGlosa', label: 'Taxa Glosa', alinhamento: 'right', formatter: (v) => `${v?.toFixed(1)}%`, className: 'text-red-600' },
    { key: 'performance', label: 'Performance', alinhamento: 'center', formatter: (v) => (
      <div className="flex items-center gap-2">
        <div className="w-20 bg-gray-200 rounded-full h-2"><div className="bg-green-600 h-2 rounded-full" style={{ width: `${v}%` }} /></div>
        <span className="text-xs font-medium">{v}%</span>
      </div>
    )}
  ]
  return (
    <div className="space-y-6">
      <ReportHeader title="Relatório de Desempenho por Convênio" subtitle="Ranking e análise de performance por operadora" periodo={periodo} />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Ticket Médio Geral" value={data?.ticketMedioGeral || 0} icon={DollarSign} color="blue" prefix="R$ " />
        <StatCard title="Taxa Glosa Média" value={data?.taxaGlosaMedia || 0} icon={Percent} color="red" suffix="%" />
        <StatCard title="Melhor Desempenho" value={data?.melhorConvenio || 'N/A'} icon={Award} color="green" />
        <StatCard title="Pior Desempenho" value={data?.piorConvenio || 'N/A'} icon={AlertCircle} color="orange" />
      </div>
      <TabelaDetalhada titulo="Ranking de Convênios" colunas={colunas} dados={data?.rankingConvenios?.map((c, i) => ({ ...c, posicao: i + 1 })) || []} colunasVisiveis={colunasVisiveis} setColunasVisiveis={setColunasVisiveis} />
    </div>
  )
}

// =============================================
// RELATÓRIO DE GUIAS EM ABERTO
// =============================================
const RelatorioGuiasEmAberto = ({ data, periodo }) => {
  const [filtroStatus, setFiltroStatus] = useState('todos')
  const [colunasVisiveis, setColunasVisiveis] = useState({})
  const guiasFiltradas = useMemo(() => {
    if (filtroStatus === 'todos') return data?.guias || []
    if (filtroStatus === 'com_glosa') return (data?.guias || []).filter(g => g.valorGlosado > 0)
    if (filtroStatus === 'com_recurso') return (data?.guias || []).filter(g => g.valorRecursado > 0)
    if (filtroStatus === 'com_tributos') return (data?.guias || []).filter(g => g.valorTributos > 0)
    return data?.guias || []
  }, [data?.guias, filtroStatus])
  const totaisFiltrados = useMemo(() => {
    return guiasFiltradas.reduce((acc, g) => ({
      qtdGuias: acc.qtdGuias + 1,
      valorAberto: acc.valorAberto + (g.valorAberto || 0),
      valorGlosado: acc.valorGlosado + (g.valorGlosado || 0),
      valorRecursado: acc.valorRecursado + (g.valorRecursado || 0),
      valorTributos: acc.valorTributos + (g.valorTributos || 0)
    }), { qtdGuias: 0, valorAberto: 0, valorGlosado: 0, valorRecursado: 0, valorTributos: 0 })
  }, [guiasFiltradas])
  const colunas = [
    { key: 'unidade', label: 'Unidade' },
    { key: 'convenio', label: 'Convênio' },
    { key: 'lote', label: 'Lote', formatter: (_, row) => <a href={row.link} className="text-blue-600 hover:text-blue-800 font-medium">{row.lote}</a> },
    { key: 'protocoloLote', label: 'Protocolo Lote', formatter: (v) => v && v !== 'N/A' ? <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded">{v}</span> : 'N/A' },
    { key: 'numeroGuia', label: 'Guia' },
    { key: 'beneficiario', label: 'Beneficiário' },
    { key: 'notaFiscal', label: 'NF' },
    { key: 'valor', label: 'Valor guia', alinhamento: 'right', formatter: formatarMoeda },
    { key: 'valorPago', label: 'Pago', alinhamento: 'right', formatter: formatarMoeda },
    { key: 'valorAberto', label: 'Saldo a Receber', alinhamento: 'right', formatter: formatarMoeda },
    { key: 'valorGlosado', label: 'Glosado', alinhamento: 'right', formatter: formatarMoeda },
    { key: 'valorRecursado', label: 'Recursado', alinhamento: 'right', formatter: formatarMoeda },
    { key: 'valorTributos', label: 'Tributos Retidos', alinhamento: 'right', formatter: (v) => v > 0 ? `- ${formatarMoeda(v)}` : '-' },
    { key: 'status', label: 'Status' }
  ]
  return (
    <div>
      <ReportHeader title="Guias com Pagamentos em Aberto" subtitle="Detalhamento por guia de cada lote ou de todos os lotes do convênio" periodo={periodo} />
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <select value={filtroStatus} onChange={(e) => setFiltroStatus(e.target.value)} className="px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500">
          <option value="todos">Todas as guias em aberto</option>
          <option value="com_glosa">⚠️ Com glosa</option>
          <option value="com_recurso">🔄 Com recurso</option>
          <option value="com_tributos">🧾 Com tributos</option>
        </select>
        <span className="text-xs text-gray-500">{guiasFiltradas.length} guia(s) exibida(s)</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
        <KpiCard title="Guias em aberto" value={totaisFiltrados.qtdGuias} icon={FileText} color="orange" />
        <KpiCard title="Saldo a Receber" value={formatarMoeda(totaisFiltrados.valorAberto)} icon={Clock} color="yellow" />
        <KpiCard title="Valor glosado" value={formatarMoeda(totaisFiltrados.valorGlosado)} icon={AlertCircle} color="red" />
        <KpiCard title="Valor recursado" value={formatarMoeda(totaisFiltrados.valorRecursado)} icon={Activity} color="purple" />
        <KpiCard title="Tributos Retidos" value={`- ${formatarMoeda(totaisFiltrados.valorTributos)}`} icon={Receipt} color="red" tooltip="Tributos descontados das guias" />
      </div>
      <TabelaDetalhada titulo="Guias pendentes por lote" colunas={colunas} dados={guiasFiltradas} colunasVisiveis={colunasVisiveis} setColunasVisiveis={setColunasVisiveis} totalizadores={{ valor: `R$ ${(guiasFiltradas.reduce((s, g) => s + (g.valor || 0), 0)).toLocaleString('pt-BR')}`, valorAberto: `R$ ${totaisFiltrados.valorAberto.toLocaleString('pt-BR')}`, valorGlosado: `R$ ${totaisFiltrados.valorGlosado.toLocaleString('pt-BR')}`, valorRecursado: `R$ ${totaisFiltrados.valorRecursado.toLocaleString('pt-BR')}`, valorTributos: `- R$ ${totaisFiltrados.valorTributos.toLocaleString('pt-BR')}` }} />
    </div>
  )
}

// =============================================
// RELATÓRIO DE GUIAS PAGAS
// =============================================
const RelatorioGuiasPagas = ({ data, periodo }) => {
  const [filtroMes, setFiltroMes] = useState('todos')
  const [colunasVisiveis, setColunasVisiveis] = useState({})
  const guiasFiltradas = useMemo(() => {
    if (filtroMes === 'todos') return data?.guias || []
    const agora = new Date()
    const meses = { '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6 }
    const mesesAtras = meses[filtroMes] || 0
    const dataCorte = new Date(agora.getFullYear(), agora.getMonth() - mesesAtras, 1)
    return (data?.guias || []).filter(g => {
      const dataPag = g.pagamentoReal ? new Date(g.pagamentoReal.split('|')[0].trim()) : null
      return dataPag && dataPag >= dataCorte
    })
  }, [data?.guias, filtroMes])
  const totaisFiltrados = useMemo(() => {
    return guiasFiltradas.reduce((acc, g) => ({
      qtdGuias: acc.qtdGuias + 1,
      valor: acc.valor + (g.valor || 0),
      valorPago: acc.valorPago + (g.valorPago || 0),
      valorGlosado: acc.valorGlosado + (g.valorGlosado || 0),
      valorRecursado: acc.valorRecursado + (g.valorRecursado || 0),
      valorTributos: acc.valorTributos + (g.valorTributos || 0),
      valorLiquido: acc.valorLiquido + ((g.valorPago || 0) - (g.valorTributos || 0))
    }), { qtdGuias: 0, valor: 0, valorPago: 0, valorGlosado: 0, valorRecursado: 0, valorTributos: 0, valorLiquido: 0 })
  }, [guiasFiltradas])
  const colunas = [
    { key: 'unidade', label: 'Unidade' },
    { key: 'convenio', label: 'Convênio' },
    { key: 'lote', label: 'Lote', formatter: (_, row) => <a href={row.link} className="text-blue-600 hover:text-blue-800 font-medium">{row.lote}</a> },
    { key: 'protocoloLote', label: 'Protocolo Lote', formatter: (v) => v && v !== 'N/A' ? <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded">{v}</span> : 'N/A' },
    { key: 'numeroGuia', label: 'Guia' },
    { key: 'beneficiario', label: 'Beneficiário' },
    { key: 'notaFiscal', label: 'NF' },
    { key: 'dataEmissaoNotaFiscal', label: 'Data Emissão NF', formatter: (v) => formatarDataRelatorio(v) },
    { key: 'pagamentoReal', label: 'Data(s) Pagamento Real', formatter: (v) => v ? formatarDatasPagamentoRelatorio(v) : 'N/A' },
    { key: 'valor', label: 'Valor Faturado', alinhamento: 'right', formatter: formatarMoeda },
    { key: 'valorPago', label: 'Valor Pago (bruto)', alinhamento: 'right', formatter: formatarMoeda },
    { key: 'valorGlosado', label: 'Glosado', alinhamento: 'right', formatter: formatarMoeda },
    { key: 'valorRecursado', label: 'Recursado', alinhamento: 'right', formatter: formatarMoeda },
    { key: 'valorTributos', label: 'Tributos Retidos', alinhamento: 'right', formatter: (v) => v > 0 ? `- ${formatarMoeda(v)}` : '-' },
    { key: 'valorLiquido', label: 'Valor Líquido', alinhamento: 'right', formatter: (_, row) => formatarMoeda((row.valorPago || 0) - (row.valorTributos || 0)) },
    { key: 'status', label: 'Status' }
  ]
  return (
    <div>
      <ReportHeader title="Guias Pagas" subtitle="Guias com pagamento realizado por unidade, convênio e lote" periodo={periodo} />
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <select value={filtroMes} onChange={(e) => setFiltroMes(e.target.value)} className="px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500">
          <option value="todos">Todos os períodos</option>
          <option value="1">Último mês</option>
          <option value="2">Últimos 2 meses</option>
          <option value="3">Últimos 3 meses</option>
          <option value="6">Últimos 6 meses</option>
        </select>
        <span className="text-xs text-gray-500">{guiasFiltradas.length} guia(s) exibida(s)</span>
      </div>
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-7">
        <KpiCard title="Guias pagas" value={totaisFiltrados.qtdGuias} icon={CheckCircle} color="green" />
        <KpiCard title="Valor Faturado" value={formatarMoeda(totaisFiltrados.valor)} icon={DollarSign} color="blue" />
        <KpiCard title="Valor Pago (bruto)" value={formatarMoeda(totaisFiltrados.valorPago)} icon={Wallet} color="green" tooltip="Valor bruto pago (antes dos tributos)" />
        <KpiCard title="Glosado" value={formatarMoeda(totaisFiltrados.valorGlosado)} icon={AlertCircle} color="red" />
        <KpiCard title="Recursado" value={formatarMoeda(totaisFiltrados.valorRecursado)} icon={Activity} color="purple" />
        <KpiCard title="Tributos Retidos" value={`- ${formatarMoeda(totaisFiltrados.valorTributos)}`} icon={Receipt} color="red" tooltip="Tributos descontados das guias" />
        <KpiCard title="Valor Líquido" value={formatarMoeda(totaisFiltrados.valorLiquido)} icon={Wallet} color="purple" tooltip="Valor líquido recebido (pago - tributos)" />
      </div>
      <TabelaDetalhada titulo="Guias pagas por lote" colunas={colunas} dados={guiasFiltradas} colunasVisiveis={colunasVisiveis} setColunasVisiveis={setColunasVisiveis} totalizadores={{ valor: `R$ ${totaisFiltrados.valor.toLocaleString('pt-BR')}`, valorPago: `R$ ${totaisFiltrados.valorPago.toLocaleString('pt-BR')}`, valorGlosado: `R$ ${totaisFiltrados.valorGlosado.toLocaleString('pt-BR')}`, valorRecursado: `R$ ${totaisFiltrados.valorRecursado.toLocaleString('pt-BR')}`, valorTributos: `- R$ ${totaisFiltrados.valorTributos.toLocaleString('pt-BR')}`, valorLiquido: `R$ ${totaisFiltrados.valorLiquido.toLocaleString('pt-BR')}` }} />
    </div>
  )
}

// =============================================
// RELATÓRIO DASHBOARD EXECUTIVO
// =============================================
const RelatorioDashboardExecutivo = ({ data, periodo }) => {
  const radarData = [
    { subject: 'Faturamento', value: data?.radarFaturamento || 85, fullMark: 100 },
    { subject: 'Eficiência', value: data?.radarEficiencia || 70, fullMark: 100 },
    { subject: 'Glosas', value: data?.radarGlosas || 45, fullMark: 100 },
    { subject: 'Recursos', value: data?.radarRecursos || 60, fullMark: 100 },
    { subject: 'Pagamentos', value: data?.radarPagamentos || 75, fullMark: 100 },
    { subject: 'Produtividade', value: data?.radarProdutividade || 80, fullMark: 100 }
  ]
  return (
    <div className="space-y-6">
      <ReportHeader title="Dashboard Executivo" subtitle="Visão estratégica com KPIs, metas e alertas" periodo={periodo} />
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatCard title="Score Global" value={data?.scoreGlobal || 0} icon={Target} color="purple" suffix=" pts" />
        <StatCard title="Meta Mês" value={data?.metaMes || 0} icon={Target} color="blue" prefix="R$ " />
        <StatCard title="Realizado" value={data?.realizadoMes || 0} icon={CheckCircle} color="green" prefix="R$ " />
        <StatCard title="% Meta" value={data?.percentualMeta || 0} icon={Percent} color="yellow" suffix="%" />
        <StatCard title="Projeção" value={data?.projecao || 0} icon={TrendingUp} color="purple" prefix="R$ " />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <h3 className="font-semibold text-gray-900 mb-4">Desempenho por Dimensão</h3>
          <ResponsiveContainer width="100%" height={300}>
            <RadarChart data={radarData}><PolarGrid /><PolarAngleAxis dataKey="subject" /><Radar name="Performance" dataKey="value" stroke="#3B82F6" fill="#3B82F6" fillOpacity={0.3} /><RechartsTooltip /></RadarChart>
          </ResponsiveContainer>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <h3 className="font-semibold text-gray-900 mb-4">Meta vs Realizado</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data?.metaRealizado || []}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="mes" /><YAxis tickFormatter={(v) => `R$ ${(v / 1000).toFixed(0)}k`} /><RechartsTooltip formatter={(v) => `R$ ${v?.toLocaleString('pt-BR')}`} /><Legend /><Bar dataKey="meta" fill="#93C5FD" name="Meta" radius={[4, 4, 0, 0]} /><Bar dataKey="realizado" fill="#3B82F6" name="Realizado" radius={[4, 4, 0, 0]} /></BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="bg-gradient-to-r from-yellow-50 to-orange-50 rounded-xl border border-yellow-100 p-5">
        <h3 className="font-semibold text-gray-900 mb-4">Alertas e Recomendações</h3>
        <div className="space-y-3">
          {data?.alertas?.map((alerta, idx) => (
            <div key={idx} className={`p-3 rounded-lg flex items-start gap-3 ${alerta.tipo === 'warning' ? 'bg-white border-l-4 border-yellow-500' : alerta.tipo === 'danger' ? 'bg-white border-l-4 border-red-500' : 'bg-white border-l-4 border-blue-500'}`}>
              {alerta.tipo === 'warning' && <AlertCircle className="w-5 h-5 text-yellow-500 flex-shrink-0" />}
              {alerta.tipo === 'danger' && <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />}
              {alerta.tipo === 'info' && <Info className="w-5 h-5 text-blue-500 flex-shrink-0" />}
              <div><p className="font-medium text-sm text-gray-900">{alerta.mensagem}</p><p className="text-xs text-gray-600 mt-1">{alerta.sugestao}</p></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// =============================================
// GERAR RELATÓRIO DE GUIAS (AUXILIAR)
// =============================================
const gerarRelatorioGuias = async (conciliacoes, tipo) => {
  try {
    if (!conciliacoes || conciliacoes.length === 0) {
      return { guias: [], totais: { qtdGuias: 0, valor: 0, valorPago: 0, valorGlosado: 0, valorRecursado: 0, valorAberto: 0, valorTributos: 0 } }
    }
    const idsConciliacoes = conciliacoes.map(c => c.id)
    const { data: guias, error } = await supabase
      .from('guias_tiss')
      .select('*')
      .in('conciliacao_id', idsConciliacoes)
    if (error) {
      console.error('❌ Erro ao buscar guias:', error)
      return { guias: [], totais: { qtdGuias: 0, valor: 0, valorPago: 0, valorGlosado: 0, valorRecursado: 0, valorAberto: 0, valorTributos: 0 } }
    }
    const conciliacoesMap = conciliacoes.reduce((acc, c) => { acc[c.id] = c; return acc }, {})
    let todasGuias = []
    guias.forEach(g => {
      const conciliacao = conciliacoesMap[g.conciliacao_id] || {}
      const valor = Number(g.valor_informado_guia || g.valor || 0)
      const valorPago = Number(g.valor_pago_guia || 0)
      const valorGlosado = Number(g.valor_glosa_guia || 0)
      const valorRecursado = Number(g.valor_recurso_deferido || 0)
      const valorTributos = Number(g.valor_tributos || 0)
      const dataPagamentoRealizada = g.data_pagamento_realizada || null
      const valorAberto = Math.max(0, valor - valorPago - valorGlosado - valorRecursado - valorTributos)
      todasGuias.push({
        unidade: conciliacao.unidades?.nome || 'N/A',
        convenio: conciliacao.convenios?.nome || 'N/A',
        lote: conciliacao.numero_lote || 'N/A',
        protocoloLote: getProtocoloLote(conciliacao),
        link: `/conciliacao/detalhes/${conciliacao.id}`,
        numeroGuia: g.numero_guia_prestador || g.numero_guia_operadora || 'N/A',
        beneficiario: g.nome_beneficiario || 'N/A',
        notaFiscal: getNotaFiscalConciliacao(conciliacao),
        pagamentoReal: dataPagamentoRealizada,
        dataPagamento: g.data_pagamento || dataPagamentoRealizada,
        valor,
        valorPago,
        valorAberto,
        valorGlosado,
        valorRecursado,
        valorTributos,
        status: g.status_conciliacao || (valorPago > 0 ? 'paga' : 'pendente')
      })
    })
    const guiasFiltradas = tipo === 'guias_pagas'
      ? todasGuias.filter(g => g.valorPago > 0 || g.status === 'conciliada' || g.status === 'paga')
      : todasGuias.filter(g => g.valorAberto > 0)
    const totais = guiasFiltradas.reduce((a, g) => ({
      qtdGuias: a.qtdGuias + 1,
      valor: a.valor + g.valor,
      valorPago: a.valorPago + g.valorPago,
      valorGlosado: a.valorGlosado + g.valorGlosado,
      valorRecursado: a.valorRecursado + g.valorRecursado,
      valorAberto: a.valorAberto + g.valorAberto,
      valorTributos: a.valorTributos + g.valorTributos
    }), { qtdGuias: 0, valor: 0, valorPago: 0, valorGlosado: 0, valorRecursado: 0, valorAberto: 0, valorTributos: 0 })
    return { guias: guiasFiltradas, totais }
  } catch (error) {
    console.error('❌ Erro ao gerar relatório de guias:', error)
    return { guias: [], totais: { qtdGuias: 0, valor: 0, valorPago: 0, valorGlosado: 0, valorRecursado: 0, valorAberto: 0, valorTributos: 0 } }
  }
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function Relatorios() {
  const { profile: _profile } = useAuth()
  const { tenantAtual, unidades } = useTenant()
  const [loading, setLoading] = useState(false)
  const [periodo, setPeriodo] = useState('mes')
  const [dataInicio, setDataInicio] = useState('')
  const [dataFim, setDataFim] = useState('')
  const [dataRecebimentoInicio, setDataRecebimentoInicio] = useState('')
  const [dataRecebimentoFim, setDataRecebimentoFim] = useState('')
  const [notaFiscalFiltro, setNotaFiscalFiltro] = useState('')
  const [unidadesSelecionadas, setUnidadesSelecionadas] = useState([])
  const [conveniosSelecionados, setConveniosSelecionados] = useState([])
  const [convenios, setConvenios] = useState([])
  const [showPreview, setShowPreview] = useState(false)
  const [previewData, setPreviewData] = useState(null)
  const previewRef = useRef(null)

  const relatorios = [
    { id: 'financeiro', title: 'Dashboard Financeiro', description: 'Visão completa do faturamento, recebimentos, glosas e recursos', icon: LayoutDashboard, color: 'purple', badge: 'NOVO' },
    { id: 'faturamento', title: 'Relatório de Faturamento', description: 'Análise completa do faturamento por período e convênio', icon: DollarSign, color: 'green' },
    { id: 'glosas', title: 'Relatório de Glosas', description: 'Detalhamento de glosas por tipo, motivo e status', icon: AlertCircle, color: 'red' },
    { id: 'recursos', title: 'Relatório de Recursos', description: 'Acompanhamento de recursos abertos, deferidos e indeferidos', icon: Activity, color: 'purple' },
    { id: 'conciliacao', title: 'Relatório de Conciliação', description: 'Resumo das conciliações realizadas com valores e status', icon: CheckCircle, color: 'blue' },
    { id: 'producao', title: 'Relatório de Produção', description: 'Volume de guias processadas por unidade e período', icon: FileSpreadsheet, color: 'orange' },
    { id: 'pagamentos', title: 'Relatório de Pagamentos', description: 'Todos os pagamentos com opção de agrupar por convênio e previsão', icon: Wallet, color: 'green', badge: 'NOVO' },
    { id: 'pagamentos_por_data', title: 'Pagamentos por Data', description: 'Somente pagamentos efetivamente recebidos, pela data real do recebimento', icon: Calendar, color: 'blue', badge: 'NOVO' },
    { id: 'atendimentos_beneficiario', title: 'Atendimentos por Beneficiário', description: 'Histórico longitudinal completo do beneficiário usando a carteira como chave', icon: Users, color: 'indigo', badge: 'NOVO' },
    { id: 'guias_aberto', title: 'Guias com Pagamento em Aberto', description: 'Guias em aberto por lote ou convênio com glosas, recursos e status', icon: ClipboardList, color: 'orange', badge: 'NOVO' },
    { id: 'guias_pagas', title: 'Guias Pagas', description: 'Guias pagas por lote, convênio, data de pagamento e status', icon: CheckCircle, color: 'green', badge: 'NOVO' },
    { id: 'inadimplencia', title: 'Relatório de Inadimplência', description: 'Pagamentos pendentes e atrasados por convênio', icon: Clock, color: 'red' },
    { id: 'desempenho_convenio', title: 'Desempenho por Convênio', description: 'Ranking de performance por operadora', icon: Award, color: 'indigo' }
  ]

  useEffect(() => {
    const carregarConvenios = async () => {
      if (!tenantAtual?.id) { setConvenios([]); return }
      const { data, error } = await supabase.from('convenios').select('id, nome').eq('tenant_id', tenantAtual.id).order('nome')
      if (error) { console.error('Erro ao carregar convênios:', error); setConvenios([]); return }
      setConvenios(data || [])
    }
    carregarConvenios()
  }, [tenantAtual?.id])

  const getPeriodoTexto = () => {
    if (periodo === 'personalizado') return `${new Date(dataInicio).toLocaleDateString('pt-BR')} a ${new Date(dataFim).toLocaleDateString('pt-BR')}`
    const opcoes = { mes: 'Mês atual', trimestre: 'Trimestre atual', semestre: 'Semestre atual', ano: 'Ano atual' }
    return opcoes[periodo] || 'Período selecionado'
  }

  const obterTabelasRelatorio = () => {
    if (!previewRef.current) return []
    return Array.from(previewRef.current.querySelectorAll('table')).map((table, index) => {
      const headerRow = table.tHead?.rows?.[0]
      const headers = headerRow ? Array.from(headerRow.cells).map((th) => {
        const button = th.querySelector('button')
        const primeiroTexto = button ? Array.from(button.childNodes).find((node) => node.nodeType === Node.TEXT_NODE)?.textContent : null
        return String(primeiroTexto || th.innerText || th.textContent || '').trim().replace(/\s+/g, ' ')
      }) : []
      const rows = Array.from(table.tBodies || []).flatMap((tbody) => Array.from(tbody.rows).map((tr) => Array.from(tr.cells).map((td) => String(td.innerText || td.textContent || '').trim().replace(/\s+/g, ' '))))
      const footers = table.tFoot ? Array.from(table.tFoot.rows).map((tr) => Array.from(tr.cells).map((td) => String(td.innerText || td.textContent || '').trim().replace(/\s+/g, ' '))) : []
      return { index, headers, rows, footers }
    }).filter((table) => table.headers.length > 0)
  }

  const csvCell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`

  const obterLogoRelatorio = async () => {
    const logoUrl = tenantAtual?.configuracoes?.logo_url || localStorage.getItem('tenant_logo') || ''
    if (!logoUrl) return null
    try {
      const response = await fetch(logoUrl)
      if (!response.ok) return null
      const blob = await response.blob()
      return await new Promise((resolve) => {
        const reader = new FileReader()
        reader.onload = () => resolve({ dataUrl: reader.result, format: blob.type.includes('png') ? 'PNG' : 'JPEG' })
        reader.onerror = () => resolve(null)
        reader.readAsDataURL(blob)
      })
    } catch { return null }
  }

  const exportarPDF = async () => {
    if (!previewData) return
    try {
      const tabelas = obterTabelasRelatorio()
      const maiorNumeroColunas = Math.max(1, ...tabelas.map((t) => t.headers.length))
      const orientation = maiorNumeroColunas > 8 ? 'landscape' : 'portrait'
      const pdf = new jsPDF({ orientation, unit: 'mm', format: 'a4' })
      const pageWidth = pdf.internal.pageSize.getWidth()
      const titulo = relatorios.find((r) => r.id === previewData.tipo)?.title || 'Relatório MedSync'
      const logo = await obterLogoRelatorio()
      let titleX = 14
      if (logo?.dataUrl) {
        try { pdf.addImage(logo.dataUrl, logo.format, 14, 10, 22, 14); titleX = 40 } catch { titleX = 14 }
      }
      pdf.setFontSize(16)
      pdf.text('MedSync', titleX, 16)
      pdf.setFontSize(12)
      pdf.text(titulo, titleX, 23)
      pdf.setFontSize(8)
      pdf.text(`Período: ${getPeriodoTexto()}`, 14, 31)
      pdf.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, pageWidth - 14, 31, { align: 'right' })

      let startY = 37
      if (tabelas.length === 0) {
        pdf.setFontSize(10)
        pdf.text('Nenhuma tabela disponível para exportação.', 14, startY)
      }
      tabelas.forEach((tabela, index) => {
        if (index > 0) { pdf.addPage(); startY = 18 }
        autoTable(pdf, {
          startY,
          head: [tabela.headers],
          body: tabela.rows,
          foot: tabela.footers,
          theme: 'grid',
          styles: { fontSize: maiorNumeroColunas > 12 ? 5.5 : 7, cellPadding: 1.4, overflow: 'linebreak' },
          headStyles: { fontStyle: 'bold' },
          margin: { left: 8, right: 8, bottom: 12 },
          showHead: 'everyPage',
          didDrawPage: () => {
            const current = pdf.internal.getNumberOfPages()
            pdf.setFontSize(7)
            pdf.text(`MedSync • ${titulo}`, 8, pdf.internal.pageSize.getHeight() - 5)
            pdf.text(`Página ${current}`, pdf.internal.pageSize.getWidth() - 8, pdf.internal.pageSize.getHeight() - 5, { align: 'right' })
          }
        })
      })
      pdf.save(`relatorio_${previewData.tipo}_${new Date().toISOString().split('T')[0]}.pdf`)
      notify.success('PDF estruturado gerado com sucesso!')
    } catch (error) {
      console.error('Erro ao gerar PDF:', error)
      notify.error('Erro ao gerar PDF')
    }
  }

  const exportarCSV = () => {
    if (!previewData) return
    const tabelas = obterTabelasRelatorio()
    let linhas = []
    if (tabelas.length) {
      tabelas.forEach((tabela, index) => {
        if (index > 0) linhas.push([])
        linhas.push(tabela.headers, ...tabela.rows, ...tabela.footers)
      })
    } else {
      const dados = getDadosExportacao()
      const headers = [...new Set(dados.flatMap((item) => Object.keys(item || {})))]
      linhas = [headers, ...dados.map((item) => headers.map((h) => normalizarValorRelatorio(item?.[h])))]
    }
    const csv = '\ufeff' + linhas.map((row) => row.map(csvCell).join(';')).join('\r\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `relatorio_${previewData.tipo}_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
    notify.success('CSV exportado com a mesma ordem da tela!')
  }

  const getDadosExportacao = () => {
    if (!previewData) return []
    const { tipo, data } = previewData
    switch (tipo) {
      case 'pagamentos': return data?.pagamentos || []
      case 'pagamentos_por_data': return data?.pagamentosPorData || []
      case 'atendimentos_beneficiario': return data?.atendimentos || []
      case 'guias_aberto': case 'guias_pagas': return data?.guias || []
      case 'glosas': return data?.listaGlosas || []
      case 'recursos': return data?.listaRecursos || []
      case 'conciliacao': return data?.listaConciliacoes || []
      case 'producao': return data?.detalhesUnidades || []
      case 'inadimplencia': return data?.detalhesPendencias || []
      case 'desempenho_convenio': return data?.rankingConvenios || []
      case 'faturamento': return data?.detalhes || data?.evolucaoMensal || []
      default: return Object.entries(data || {}).map(([indicador, valor]) => ({ indicador, valor: typeof valor === 'object' ? JSON.stringify(valor) : valor }))
    }
  }

  const exportarExcel = () => {
    if (!previewData) return
    try {
      const workbook = XLSX.utils.book_new()
      const tabelas = obterTabelasRelatorio()
      if (tabelas.length) {
        tabelas.forEach((tabela, index) => {
          const aoa = [tabela.headers, ...tabela.rows, ...tabela.footers]
          const worksheet = XLSX.utils.aoa_to_sheet(aoa)
          XLSX.utils.book_append_sheet(workbook, worksheet, `Relatório ${index + 1}`.slice(0, 31))
        })
      } else {
        const dados = getDadosExportacao()
        const headers = [...new Set(dados.flatMap((item) => Object.keys(item || {})))]
        const aoa = [headers, ...dados.map((item) => headers.map((h) => normalizarValorRelatorio(item?.[h])))]
        XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(aoa), 'Relatório')
      }
      XLSX.writeFile(workbook, `relatorio_${previewData.tipo}_${new Date().toISOString().split('T')[0]}.xlsx`)
      notify.success('Excel exportado com a mesma ordem da tela!')
    } catch (error) {
      console.error('Erro ao exportar Excel:', error)
      notify.error('Erro ao exportar Excel')
    }
  }

  const imprimirRelatorio = () => {
    if (!previewRef.current) return
    const janela = window.open('', '_blank', 'noopener,noreferrer')
    if (!janela) { notify.error('Permita pop-ups para imprimir o relatório.'); return }
    const logoUrl = tenantAtual?.configuracoes?.logo_url || localStorage.getItem('tenant_logo') || ''
    janela.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Relatório MedSync</title><style>body{font-family:Arial,sans-serif;color:#111;padding:20px}header{display:flex;align-items:center;gap:16px;margin-bottom:18px}header img{max-height:48px;max-width:150px}table{width:100%;border-collapse:collapse;font-size:9px;margin:12px 0}th,td{border:1px solid #bbb;padding:4px;text-align:left}th{background:#f2f2f2}@page{size:landscape;margin:10mm}.no-print{display:none!important}</style></head><body><header>${logoUrl ? `<img src="${logoUrl}" alt="Logo">` : ''}<div><strong>MedSync</strong><br>${relatorios.find((r) => r.id === previewData?.tipo)?.title || 'Relatório'}<br><small>${getPeriodoTexto()}</small></div></header>${previewRef.current.innerHTML}</body></html>`)
    janela.document.close()
    janela.focus()
    setTimeout(() => janela.print(), 250)
  }

  const exportarJSON = () => {
    if (!previewData) return
    const blob = new Blob([JSON.stringify(previewData, null, 2)], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `relatorio_${previewData.tipo}_${new Date().toISOString().split('T')[0]}.json`
    a.click()
    URL.revokeObjectURL(url)
    notify.success('JSON exportado com sucesso!')
  }

  // =============================================
  // GERAR RELATÓRIO FINANCEIRO
  // =============================================
  const gerarRelatorioFinanceiro = async () => {
    setLoading(true)
    try {
      const tenantId = tenantAtual.id
      let query = supabase.from('conciliacoes')
        .select('*, unidades(id, nome), convenios(id, nome)')
        .eq('tenant_id', tenantId)

      if (unidadesSelecionadas.length > 0) query = query.in('unidade_id', unidadesSelecionadas)
      if (conveniosSelecionados.length > 0) query = query.in('convenio_id', conveniosSelecionados)
      if (periodo === 'personalizado' && dataInicio && dataFim) query = query.gte('data_competencia', dataInicio).lte('data_competencia', dataFim)
      // No dashboard financeiro não existe variável de tipo de relatório neste escopo.
      // Quando informado, o período de recebimento é aplicado diretamente à consulta financeira.
      if (dataRecebimentoInicio) query = query.gte('data_pagamento_realizada', dataRecebimentoInicio)
      if (dataRecebimentoFim) query = query.lte('data_pagamento_realizada', dataRecebimentoFim)
      if (notaFiscalFiltro && notaFiscalFiltro.trim()) {
        const notaFiscalNumero = notaFiscalFiltro.trim()
        query = query.or(`metadata->nota_fiscal.eq."${notaFiscalNumero}",nota_fiscal.eq."${notaFiscalNumero}",nota_fiscal_numero.eq."${notaFiscalNumero}",numero_nota_fiscal.eq."${notaFiscalNumero}"`)
      }

      const { data: conciliacoes } = await query
      const ids = (conciliacoes || []).map(c => c.id)
      let glosas = [], recursos = []
      if (ids.length) {
        const { data: g } = await supabase.from('glosas').select('*, unidades(nome), convenios(nome)').in('conciliacao_id', ids)
        glosas = g || []
        const { data: r } = await supabase.from('recursos').select('*, unidades(nome)').in('conciliacao_id', ids)
        recursos = r || []
      }

      const totalFaturado = conciliacoes?.reduce((s, c) => s + (c.valor_cobrado || 0), 0) || 0
      const totalRecebido = conciliacoes?.reduce((s, c) => s + (c.valor_pago || 0), 0) || 0
      const totalPendente = totalFaturado - totalRecebido
      const totalTributosGeral = conciliacoes?.reduce((s, c) => s + (c.valor_tributos || 0), 0) || 0

      const glosasAberto = glosas.filter(g => g.status === 'pendente' || g.status === 'em_recurso') || []
      const totalGlosasAberto = glosasAberto.reduce((s, g) => s + (g.valor || 0), 0)
      const glosasComRecurso = glosasAberto.filter(g => g.possui_recurso === true)
      const totalGlosasComRecurso = glosasComRecurso.reduce((s, g) => s + (g.valor || 0), 0)

      const recursosAberto = recursos.filter(r => r.status === 'aberto' || r.status === 'em_analise') || []
      const totalRecursosAberto = recursosAberto.reduce((s, r) => s + (r.valor_solicitado || 0), 0)

      const evolucaoMensal = []
      const hoje = new Date()
      for (let i = 5; i >= 0; i--) {
        const mes = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1)
        const nomeMes = mes.toLocaleString('pt-BR', { month: 'short' })
        let valorMes = 0, recebidoMes = 0, tributosMes = 0
        conciliacoes?.forEach(c => {
          const data = new Date(c.created_at)
          if (data.getMonth() === mes.getMonth() && data.getFullYear() === mes.getFullYear()) {
            valorMes += c.valor_cobrado || 0
            recebidoMes += c.valor_pago || 0
            tributosMes += c.valor_tributos || 0
          }
        })
        evolucaoMensal.push({ mes: nomeMes, valor: valorMes, recebido: recebidoMes, pendente: valorMes - recebidoMes, tributos: tributosMes })
      }

      const porConvenio = {}
      conciliacoes?.forEach(c => { const conv = c.convenios?.nome || 'N/A'; porConvenio[conv] = (porConvenio[conv] || 0) + (c.valor_cobrado || 0) })
      const porConvenioArray = Object.entries(porConvenio).map(([name, value]) => ({ name, value }))

      const agora = new Date()
      const pagamentosAberto = conciliacoes?.filter(c => calcularValorEmAberto(c) > 0) || []
      const totalPagamentosAberto = pagamentosAberto.reduce((s, c) => s + calcularValorEmAberto(c), 0)
      const listaPendencias = agruparPendenciasPorConvenio(pagamentosAberto, agora)

      const vencendo7dias = pagamentosAberto.filter((c) => {
        const vencimento = obterDataVencimento(c)
        if (!vencimento) return false
        const dataVencimento = new Date(String(vencimento).slice(0, 10) + 'T00:00:00')
        const hoje = new Date(agora)
        hoje.setHours(0, 0, 0, 0)
        const dias = Math.ceil((dataVencimento.getTime() - hoje.getTime()) / (24 * 60 * 60 * 1000))
        return dias >= 0 && dias <= 7
      }).reduce((s, c) => s + calcularValorEmAberto(c), 0)
      const vencidos = pagamentosAberto.filter(c => calcularDiasAtraso(c, agora) > 0).reduce((s, c) => s + calcularValorEmAberto(c), 0)

      const listaGlosas = Object.entries(glosasAberto.reduce((acc, g) => {
        const conv = g.convenios?.nome || 'N/A'
        acc[conv] = { convenio: conv, valor: (acc[conv]?.valor || 0) + (g.valor || 0), quantidade: (acc[conv]?.quantidade || 0) + 1, status: g.status === 'pendente' ? 'pendente' : 'recurso' }
        return acc
      }, {})).map(([_, item]) => item)

      const listaRecursos = recursosAberto.map(r => ({
        protocolo: r.numero_protocolo || 'N/A',
        convenio: r.unidades?.nome || 'N/A',
        valorSolicitado: r.valor_solicitado,
        valorIndeferido: Number(r.valor_indeferido ?? r.metadata?.valor_indeferido) || 0,
        dataAbertura: r.data_abertura,
        diasAguardando: Math.floor((new Date() - new Date(r.data_abertura)) / (1000 * 60 * 60 * 24))
      }))

      const taxaGlosaFinanceira = totalFaturado > 0 ? (totalGlosasAberto / totalFaturado) * 100 : 0
      const taxaRecebimento = totalFaturado > 0 ? (totalRecebido / totalFaturado) * 100 : 0
      const taxaAtraso = totalFaturado > 0 ? (vencidos / totalFaturado) * 100 : 0

      const recursosPorConciliacaoFinanceiro = recursos.reduce((acc, recurso) => {
        if (!acc[recurso.conciliacao_id]) acc[recurso.conciliacao_id] = []
        acc[recurso.conciliacao_id].push(recurso)
        return acc
      }, {})
      let totalRecursosDeferidos = 0
      let totalRecursosSolicitados = 0

      for (const conciliacao of conciliacoes || []) {
        const consolidado = consolidarRecursosComFallback({
          recursos: recursosPorConciliacaoFinanceiro[conciliacao.id] || [],
          conciliacao,
          metadata: conciliacao.metadata || {},
        })
        const pagamentos = reconciliarCategoriasPagamento(
          extrairPagamentosPorDemonstrativo(conciliacao.metadata || {}),
          consolidado.deferido
        )
        const pagoRecurso = pagamentos
          .filter((item) => item.categoriaPagamento === 'recurso')
          .reduce((sum, item) => sum + (Number(item.valorBruto) || 0), 0)

        totalRecursosSolicitados += Number(consolidado.solicitado) || 0
        totalRecursosDeferidos += pagoRecurso
      }

      const taxaRecuperacaoRecursos = totalRecursosSolicitados > 0 ? (totalRecursosDeferidos / totalRecursosSolicitados) * 100 : 0
      const conciliadas = (conciliacoes || []).filter(c => ['conciliada', 'conciliada_com_glosa'].includes(c.status)).length
      const taxaConclusao = (conciliacoes || []).length > 0 ? (conciliadas / conciliacoes.length) * 100 : 0
      const realizadoMes = evolucaoMensal.at(-1)?.valor || 0
      const metaMes = Number(tenantAtual?.configuracoes?.meta_faturamento_mensal || 0)
      const percentualMeta = metaMes > 0 ? (realizadoMes / metaMes) * 100 : 0
      const projecao = calcularProjecaoMensal(realizadoMes, agora)
      const scoreGlobal = calcularScoreFinanceiro({ faturado: totalFaturado, recebido: totalRecebido, glosas: totalGlosasAberto, atrasado: vencidos, recursosAbertos: recursosAberto.length })
      const alertas = gerarAlertasFinanceiros({ taxaGlosa: taxaGlosaFinanceira, pendencias: listaPendencias, recursos: listaRecursos })
      if (metaMes <= 0) alertas.push({ tipo: 'info', mensagem: 'Meta mensal de faturamento não configurada.', sugestao: 'Configure a meta da organização para habilitar o indicador de atingimento.' })

      const financeiroData = {
        faturamento: { total: totalFaturado, recebido: totalRecebido, pendente: totalPendente, tributos: totalTributosGeral, evolucao: evolucaoMensal, porConvenio: porConvenioArray },
        glosas: { total: totalGlosasAberto, taxa: taxaGlosaFinanceira, comRecurso: totalGlosasComRecurso, semRecurso: totalGlosasAberto - totalGlosasComRecurso, listaGlosas },
        pagamentos: { totalAberto: totalPagamentosAberto, vencendo7dias, vencidos, maiorPendencia: listaPendencias[0]?.convenio || 'N/A', listaPendencias },
        recursos: { quantidade: recursosAberto.length, totalAguardando: totalRecursosAberto, maiorTempo: Math.max(...recursosAberto.map(r => Math.floor((new Date() - new Date(r.data_abertura)) / (1000 * 60 * 60 * 24))), 0), listaRecursos },
        guias: { porTipo: [], tipos: [{ nome: 'SP-SADT' }, { nome: 'Resumo Internação' }, { nome: 'Consulta' }, { nome: 'Internação' }] },
        radarFaturamento: metaMes > 0 ? Math.min(100, percentualMeta) : 0,
        radarEficiencia: Math.min(100, taxaRecebimento),
        radarGlosas: Math.max(0, 100 - taxaGlosaFinanceira),
        radarRecursos: Math.min(100, taxaRecuperacaoRecursos),
        radarPagamentos: Math.max(0, 100 - taxaAtraso),
        radarProdutividade: Math.min(100, taxaConclusao),
        scoreGlobal,
        metaMes,
        realizadoMes,
        percentualMeta,
        projecao,
        metaRealizado: evolucaoMensal.map(item => ({ mes: item.mes, meta: metaMes || 0, realizado: item.valor })),
        alertas
      }

      setPreviewData({ tipo: 'financeiro', data: financeiroData })
      setShowPreview(true)
      notify.success('Relatório financeiro gerado com sucesso!')
    } catch (error) {
      console.error('Erro ao gerar relatório financeiro:', error)
      notify.error('Erro ao gerar relatório financeiro')
    } finally {
      setLoading(false)
    }
  }

  // =============================================
  // GERAR RELATÓRIO (GERAL)
  // =============================================
  const gerarRelatorio = async (tipo) => {
    if (tipo === 'financeiro') { await gerarRelatorioFinanceiro(); return }

    setLoading(true)
    try {
      const tenantId = tenantAtual.id

      let queryConc = supabase.from('conciliacoes')
        .select('*, unidades(id, nome), convenios(id, nome)')
        .eq('tenant_id', tenantId)

      if (unidadesSelecionadas.length > 0) queryConc = queryConc.in('unidade_id', unidadesSelecionadas)
      if (conveniosSelecionados.length > 0) queryConc = queryConc.in('convenio_id', conveniosSelecionados)
      if (periodo === 'personalizado' && dataInicio && dataFim) queryConc = queryConc.gte('data_competencia', dataInicio).lte('data_competencia', dataFim)
      if (notaFiscalFiltro && notaFiscalFiltro.trim()) {
        const notaFiscalNumero = notaFiscalFiltro.trim()
        queryConc = queryConc.or(`metadata->nota_fiscal.eq."${notaFiscalNumero}",nota_fiscal.eq."${notaFiscalNumero}",nota_fiscal_numero.eq."${notaFiscalNumero}",numero_nota_fiscal.eq."${notaFiscalNumero}"`)
      }

      const { data: conciliacoes } = await queryConc
      const idsConciliacoes = (conciliacoes || []).map(c => c.id)

      let glosas = [], recursos = []
      if (idsConciliacoes.length) {
        const { data: g } = await supabase.from('glosas').select('*, unidades(nome), convenios(nome)').in('conciliacao_id', idsConciliacoes)
        glosas = g || []
        const { data: r } = await supabase.from('recursos').select('*, unidades(nome)').in('conciliacao_id', idsConciliacoes)
        recursos = r || []
      }

      let processedData = {}

      if (tipo === 'pagamentos') {
        const filtros = { dataRecebimentoInicio: dataRecebimentoInicio || null, dataRecebimentoFim: dataRecebimentoFim || null }
        processedData = await gerarRelatorioPagamentos(conciliacoes, filtros)
      } else if (tipo === 'pagamentos_por_data') {
        const relatorioPagamentos = await gerarRelatorioPagamentos(conciliacoes, { dataRecebimentoInicio: dataRecebimentoInicio || null, dataRecebimentoFim: dataRecebimentoFim || null })
        const pagamentosPorData = []
        let _totalBrutoGeral = 0, _totalTributosOperadoraGeral = 0, _totalTributosNFGeral = 0
        relatorioPagamentos.pagamentos.forEach(p => {
          if (p.pagamentosPorData && p.pagamentosPorData.length > 0) {
            p.pagamentosPorData.forEach(item => {
              const valorBruto = Number(item.valorBruto) || 0
              const tributosOperadora = Number(item.valorTributos) || 0
              const tributosNF = calcularTributoNF(valorBruto)
              const valorLiquidoOperadora = Math.max(0, valorBruto - tributosOperadora)
              const valorLiquidoNF = Math.max(0, valorBruto - tributosNF)
              const demonstrativoFonte = (Array.isArray(p.metadata?.demonstrativos_pagamento)
                ? p.metadata.demonstrativos_pagamento
                : []).find((demo) => {
                  const numeroDemo = String(demo?.numero_demonstrativo || demo?.numeroDemonstrativo || '').trim()
                  const dataDemo = String(demo?.data_pagamento || demo?.dataPagamento || '').trim()
                  return numeroDemo === String(item.numeroDemonstrativo || '').trim() && dataDemo === String(item.data || '').trim()
                })
              const normalizacaoFinanceira = demonstrativoFonte?.normalizacao_financeira || demonstrativoFonte?.normalizacaoFinanceira || null
              
              pagamentosPorData.push({
                data: item.data,
                valorLiquido: item.valorLiquido || 0,
                valorBruto: valorBruto,
                valorTributos: item.valorTributos || 0,
                debitosCreditos: item.debitosCreditos || [],
                registroANS: item.registroANS || '',
                unidadeId: item.unidadeId || p.unidadeId || '',
                normalizacaoFinanceira,
                tributosOperadora: tributosOperadora,
                tributosNF: tributosNF,
                valorLiquidoOperadora: valorLiquidoOperadora,
                valorLiquidoNF: valorLiquidoNF,
                convenio: p.convenio,
                lote: p.lote,
                qtdGuias: Number(item.totalGuias) || p.qtdGuias,
                unidade: p.unidade,
                notaFiscal: p.notaFiscal || 'N/A',
                dataEmissaoNotaFiscal: p.dataEmissaoNotaFiscal || null,
                valorApresentado: Number(item.valorInformado ?? item.valorApresentado ?? p.valor ?? 0),
                valorGlosado: Number(item.valorGlosa ?? item.valorGlosado ?? 0),
                numeroDemonstrativo: item.numeroDemonstrativo || '',
                status: item.status_calculado || p.status || 'N/A'
              })
              _totalBrutoGeral += valorBruto
              _totalTributosOperadoraGeral += tributosOperadora
              _totalTributosNFGeral += tributosNF
            })
          } else if (p.pagamentoReal) {
            const datas = [...new Set(p.pagamentoReal.split(',').map(d => d.trim()).filter(Boolean))]
            // Sem histórico por pagamento, só é seguro atribuir o valor quando existe
            // exatamente uma data real. Com múltiplas datas, não inventamos rateio.
            if (datas.length === 1) {
              const data = datas[0]
              const valorBruto = p.valorPagoBruto || 0
              const tributosOperadora = p.tributos || 0
              const tributosNF = calcularTributoNF(valorBruto)
              const valorLiquidoOperadora = Math.max(0, valorBruto - tributosOperadora)
              const valorLiquidoNF = Math.max(0, valorBruto - tributosNF)

              pagamentosPorData.push({
                data,
                valorLiquido: p.valorPago || 0,
                valorBruto,
                valorTributos: tributosOperadora,
                tributosOperadora,
                tributosNF,
                valorLiquidoOperadora,
                valorLiquidoNF,
                convenio: p.convenio,
                lote: p.lote,
                qtdGuias: p.qtdGuias,
                unidade: p.unidade,
                notaFiscal: p.notaFiscal || 'N/A',
                dataEmissaoNotaFiscal: p.dataEmissaoNotaFiscal || null,
                valorApresentado: Number(p.valor) || 0,
                valorGlosado: Number(p.valorGlosado) || 0,
                numeroDemonstrativo: '',
                status: p.status || 'N/A'
              })
              _totalBrutoGeral += valorBruto
              _totalTributosOperadoraGeral += tributosOperadora
              _totalTributosNFGeral += tributosNF
            }
          }
        })
        const pagamentosPorDataFiltrados = pagamentosPorData.filter(item => {
          if (!item?.data) return false
          if (!dataRecebimentoInicio && !dataRecebimentoFim) return true
          return dataDentroPeriodo(item.data, dataRecebimentoInicio || null, dataRecebimentoFim || null)
        })
        const pagamentosPorDataNormalizados = normalizarRetencoesDuplicadasOperadora(pagamentosPorDataFiltrados)
        const totaisPeriodo = pagamentosPorDataNormalizados.reduce((acc, item) => {
          acc.totalBrutoGeral += Number(item.valorBruto) || 0
          acc.totalTributosOperadoraXmlGeral += Number(item.tributosXml ?? item.valorTributos) || 0
          acc.totalTributosOperadoraGeral += Number(item.tributosConsiderados ?? item.valorTributos) || 0
          acc.totalTributosNFGeral += Number(item.tributosNF) || 0
          acc.impactoDivergencias += Number(item.impactoNormalizacao) || 0
          if (item.divergenciaOperadora) acc.qtdDivergencias += 1
          return acc
        }, { totalBrutoGeral: 0, totalTributosOperadoraXmlGeral: 0, totalTributosOperadoraGeral: 0, totalTributosNFGeral: 0, impactoDivergencias: 0, qtdDivergencias: 0 })
        processedData = { pagamentosPorData: pagamentosPorDataNormalizados, ...totaisPeriodo }
      } else if (tipo === 'atendimentos_beneficiario') {
        processedData = await gerarRelatorioAtendimentosBeneficiario(supabase, tenantId)
      } else if (tipo === 'guias_aberto') {
        processedData = await gerarRelatorioGuias(conciliacoes, 'guias_aberto')
      } else if (tipo === 'guias_pagas') {
        processedData = await gerarRelatorioGuias(conciliacoes, 'guias_pagas')
      } else if (tipo === 'faturamento') {
        let total = 0, totalTributos = 0
        const porUnidade = {}, porConvenio = {}, _detalhes = []
        conciliacoes?.forEach(c => {
          const v = c.valor_cobrado || 0
          total += v
          totalTributos += c.valor_tributos || 0
          const unidade = c.unidades?.nome || 'N/A'
          const convenio = c.convenios?.nome || 'N/A'
          porUnidade[unidade] = (porUnidade[unidade] || 0) + v
          porConvenio[convenio] = (porConvenio[convenio] || 0) + v
        })
        const evolucaoMensal = []
        const hoje = new Date()
        for (let i = 5; i >= 0; i--) {
          const mes = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1)
          const nomeMes = mes.toLocaleString('pt-BR', { month: 'short' })
          let valorMes = 0
          conciliacoes?.forEach(c => {
            const d = new Date(c.created_at)
            if (d.getMonth() === mes.getMonth() && d.getFullYear() === mes.getFullYear()) valorMes += c.valor_cobrado || 0
          })
          evolucaoMensal.push({ mes: nomeMes, valor: valorMes })
        }
        const ticketMedio = total / (conciliacoes?.length || 1)
        const detalhesArray = Object.entries(porUnidade).map(([unidade, valor]) => ({
          unidade,
          convenio: 'Todos',
          valor,
          tributos: (conciliacoes?.filter(c => c.unidades?.nome === unidade).reduce((s, c) => s + (c.valor_tributos || 0), 0) || 0),
          quantidade: conciliacoes?.filter(c => c.unidades?.nome === unidade).length || 0,
          ticketMedio: valor / (conciliacoes?.filter(c => c.unidades?.nome === unidade).length || 1),
          participacao: total > 0 ? (valor / total) * 100 : 0
        }))
        const valorAtual = evolucaoMensal.at(-1)?.valor || 0
        const valorAnterior = evolucaoMensal.at(-2)?.valor || 0
        const crescimento = valorAnterior > 0 ? ((valorAtual - valorAnterior) / valorAnterior) * 100 : 0
        processedData = { total, totalTributos, porUnidade, porConvenio, detalhes: detalhesArray, quantidade: conciliacoes?.length || 0, ticketMedio, crescimento, evolucaoMensal }
      } else if (tipo === 'glosas') {
        const porStatus = { pendente: 0, deferida: 0, indeferida: 0, em_recurso: 0 }
        const porMotivo = {}
        let total = 0, totalAceito = 0
        const listaGlosas = []
        glosas.forEach(g => {
          const v = g.valor || 0
          const valorAceito = Number(g.valor_aceito) || 0
          total += v
          totalAceito += valorAceito
          porStatus[g.status] = (porStatus[g.status] || 0) + v
          porMotivo[g.motivo || 'Não informado'] = (porMotivo[g.motivo || 'Não informado'] || 0) + v
          const conc = conciliacoes.find(c => c.id === g.conciliacao_id) || {}
          listaGlosas.push({
            data: g.data_identificacao,
            unidade: g.unidades?.nome || 'N/A',
            convenio: g.convenios?.nome || 'N/A',
            codigo: g.codigo_glosa,
            descricao: g.descricao,
            notaFiscal: getNotaFiscalConciliacao(conc),
            valor: g.valor,
            valorAceito,
            status: g.status
          })
        })
        const totalFaturado = conciliacoes.reduce((s, c) => s + (c.valor_cobrado || 0), 0)
        const taxaGlosa = totalFaturado > 0 ? (total / totalFaturado) * 100 : 0
        const mediaGlosa = total / (glosas.length || 1)
        processedData = { total, totalAceito, porStatus, porMotivo, listaGlosas, quantidade: glosas.length, taxaGlosa, mediaGlosa }
      } else if (tipo === 'recursos') {
        const recursosPorConciliacao = recursos.reduce((acc, recurso) => {
          if (!acc[recurso.conciliacao_id]) acc[recurso.conciliacao_id] = []
          acc[recurso.conciliacao_id].push(recurso)
          return acc
        }, {})

        let totalSolicitado = 0
        let totalDeferido = 0
        let totalIndeferido = 0
        let totalEmAberto = 0
        const porStatus = { aberto: 0, deferido: 0, indeferido: 0 }

        for (const conciliacao of conciliacoes || []) {
          const recursosConciliacao = recursosPorConciliacao[conciliacao.id] || []
          const consolidado = consolidarRecursosComFallback({
            recursos: recursosConciliacao,
            conciliacao,
            metadata: conciliacao.metadata || {},
          })

          const pagamentos = reconciliarCategoriasPagamento(
            extrairPagamentosPorDemonstrativo(conciliacao.metadata || {}),
            consolidado.deferido
          )
          const deferidoPago = pagamentos
            .filter((item) => item.categoriaPagamento === 'recurso')
            .reduce((sum, item) => sum + (Number(item.valorBruto) || 0), 0)

          totalSolicitado += Number(consolidado.solicitado) || 0
          totalDeferido += deferidoPago
          totalIndeferido += Number(consolidado.indeferido) || 0
          totalEmAberto += Math.max(
            0,
            (Number(consolidado.solicitado) || 0)
              - deferidoPago
              - (Number(consolidado.indeferido) || 0)
          )
        }

        const listaRecursos = recursos.map((r) => ({
          dataAbertura: r.data_abertura,
          unidade: r.unidades?.nome || 'N/A',
          protocolo: r.numero_protocolo,
          valorSolicitado: Number(r.valor_solicitado) || 0,
          valorIndeferido: Number(r.valor_indeferido ?? r.metadata?.valor_indeferido) || 0,
          status: r.status
        }))

        processedData = {
          totalSolicitado: Number(totalSolicitado.toFixed(2)),
          totalDeferido: Number(totalDeferido.toFixed(2)),
          totalIndeferido: Number(totalIndeferido.toFixed(2)),
          totalEmAberto: Number(totalEmAberto.toFixed(2)),
          porStatus,
          listaRecursos,
          quantidade: recursos.length
        }
      } else if (tipo === 'conciliacao') {
        const porStatus = { pendente: 0, processada: 0, conciliada: 0, cancelada: 0 }
        let totalCobrado = 0, totalPago = 0, totalGlosa = 0, conciliadas = 0
        const listaConciliacoes = []
        conciliacoes?.forEach(c => {
          totalCobrado += c.valor_cobrado || 0
          totalPago += c.valor_pago || 0
          totalGlosa += c.valor_glosa || 0
          porStatus[c.status] = (porStatus[c.status] || 0) + 1
          if (c.status === 'conciliada' || c.status === 'conciliada_com_glosa') conciliadas++
          listaConciliacoes.push({
            data: c.created_at,
            unidade: c.unidades?.nome || 'N/A',
            convenio: c.convenios?.nome || 'N/A',
            numeroLote: c.numero_lote,
            valorCobrado: c.valor_cobrado,
            valorPago: c.valor_pago,
            status: c.status
          })
        })
        processedData = { totalCobrado, totalPago, totalGlosa, porStatus, listaConciliacoes, quantidade: conciliacoes?.length || 0, conciliadas }
      } else if (tipo === 'producao') {
        const porUnidade = {}
        conciliacoes?.forEach(c => {
          const u = c.unidades?.nome || 'N/A'
          porUnidade[u] = (porUnidade[u] || 0) + 1
        })
        const detalhesUnidades = Object.entries(porUnidade).map(([unidade, qtd]) => ({
          unidade,
          quantidade: qtd,
          percentual: (qtd / (conciliacoes?.length || 1)) * 100
        }))
        processedData = {
          porUnidade,
          detalhesUnidades,
          totalGuias: conciliacoes?.length || 0,
          mediaDiaria: Math.round((conciliacoes?.length || 0) / 30),
          produtividade: Math.round((conciliacoes?.length || 0) / 22)
        }
      } else if (tipo === 'inadimplencia') {
        const pagamentosAberto = conciliacoes?.filter(c => calcularValorEmAberto(c) > 0) || []
        const agrupadas = agruparPendenciasPorConvenio(pagamentosAberto, new Date())
        const totalPendente = agrupadas.reduce((s, item) => s + item.valor, 0)
        const porConvenio = Object.fromEntries(agrupadas.map(item => [item.convenio, item.valor]))
        const detalhesPendencias = agrupadas.map(item => ({ convenio: item.convenio, valorPendente: item.valor, diasAtraso: item.diasAtraso, status: item.status }))
        processedData = {
          totalPendente,
          porConvenio,
          detalhesPendencias,
          quantidadeAtrasadas: pagamentosAberto.filter(c => calcularDiasAtraso(c, new Date()) > 0).length,
          ticketMedioPendente: totalPendente / (pagamentosAberto.length || 1)
        }
      } else if (tipo === 'desempenho_convenio') {
        const porConvenio = {}
        conciliacoes?.forEach(c => {
          const conv = c.convenios?.nome || 'N/A'
          if (!porConvenio[conv]) porConvenio[conv] = { faturamento: 0, recebido: 0, quantidade: 0, glosa: 0, tributos: 0, valorAtrasado: 0 }
          porConvenio[conv].faturamento += c.valor_cobrado || 0
          porConvenio[conv].recebido += c.valor_pago || 0
          porConvenio[conv].quantidade += 1
          porConvenio[conv].tributos += c.valor_tributos || 0
          if (calcularDiasAtraso(c, new Date()) > 0) porConvenio[conv].valorAtrasado += calcularValorEmAberto(c)
        })
        glosas.forEach(g => {
          const conv = g.convenios?.nome || 'N/A'
          if (porConvenio[conv]) porConvenio[conv].glosa += g.valor || 0
        })
        const rankingConvenios = Object.entries(porConvenio).map(([nome, d]) => ({
          nome,
          faturamento: d.faturamento,
          ticketMedio: d.faturamento / (d.quantidade || 1),
          taxaGlosa: d.faturamento > 0 ? (d.glosa / d.faturamento) * 100 : 0,
          taxaTributos: d.faturamento > 0 ? (d.tributos / d.faturamento) * 100 : 0,
          performance: calcularPerformanceConvenio(d)
        })).sort((a, b) => b.performance - a.performance || b.faturamento - a.faturamento)
        const ticketMedioGeral = rankingConvenios.reduce((s, c) => s + c.ticketMedio, 0) / (rankingConvenios.length || 1)
        const taxaGlosaMedia = rankingConvenios.reduce((s, c) => s + c.taxaGlosa, 0) / (rankingConvenios.length || 1)
        processedData = {
          rankingConvenios,
          ticketMedioGeral,
          taxaGlosaMedia,
          melhorConvenio: rankingConvenios[0]?.nome || 'N/A',
          piorConvenio: rankingConvenios[rankingConvenios.length - 1]?.nome || 'N/A'
        }
      }

      setPreviewData({ tipo, data: processedData })
      setShowPreview(true)
      notify.success(`Relatório gerado com sucesso!`)
    } catch (error) {
      console.error('Erro ao gerar relatório:', error)
      notify.error('Erro ao gerar relatório')
    } finally {
      setLoading(false)
    }
  }

  const renderPreview = () => {
    if (!previewData) return null
    const periodoTexto = getPeriodoTexto()
    if (previewData.tipo === 'financeiro') return <RelatorioDashboardExecutivo data={previewData.data} periodo={periodoTexto} />
    switch (previewData.tipo) {
      case 'faturamento': return <RelatorioFaturamentoDetalhado data={previewData.data} periodo={periodoTexto} />
      case 'glosas': return <RelatorioGlosasDetalhado data={previewData.data} periodo={periodoTexto} />
      case 'recursos': return <RelatorioRecursosDetalhado data={previewData.data} periodo={periodoTexto} />
      case 'conciliacao': return <RelatorioConciliacaoDetalhado data={previewData.data} periodo={periodoTexto} />
      case 'producao': return <RelatorioProducaoDetalhado data={previewData.data} periodo={periodoTexto} />
      case 'pagamentos': return <RelatorioPagamentosDetalhado data={previewData.data} periodo={periodoTexto} />
      case 'pagamentos_por_data': return <RelatorioPagamentosPorData data={previewData.data} periodo={periodoTexto} />
      case 'atendimentos_beneficiario': return <RelatorioAtendimentosBeneficiario data={previewData.data} />
      case 'guias_aberto': return <RelatorioGuiasEmAberto data={previewData.data} periodo={periodoTexto} />
      case 'guias_pagas': return <RelatorioGuiasPagas data={previewData.data} periodo={periodoTexto} />
      case 'inadimplencia': return <RelatorioInadimplenciaDetalhado data={previewData.data} periodo={periodoTexto} />
      case 'desempenho_convenio': return <RelatorioDesempenhoConvenio data={previewData.data} periodo={periodoTexto} />
      default: return <div className="text-center py-8 text-gray-500">Relatório em desenvolvimento</div>
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="sticky top-0 z-10 border-b border-gray-100 bg-white px-4 py-3 shadow-sm sm:px-6 sm:py-4">
        <div>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="flex items-center gap-2 bg-gradient-to-r from-blue-700 to-indigo-700 bg-clip-text text-xl font-bold text-transparent sm:text-2xl">
                <div className="p-2 bg-gradient-to-r from-blue-500 to-indigo-500 rounded-xl shadow-md"><BarChart3 className="w-5 h-5 text-white" /></div>
                Relatórios
              </h1>
              <p className="mt-1 text-xs text-gray-500 sm:text-sm">Gere relatórios detalhados do sistema com seleção de colunas</p>
            </div>
          </div>
        </div>
      </div>
      <div className="px-3 py-4 sm:px-6 sm:py-6">
        <div className="mx-auto w-full max-w-[1920px]">
          <div data-manual-id="relatorios-filtros">
          <FilterBar
            periodo={periodo} setPeriodo={setPeriodo}
            dataInicio={dataInicio} setDataInicio={setDataInicio}
            dataFim={dataFim} setDataFim={setDataFim}
            dataRecebimentoInicio={dataRecebimentoInicio} setDataRecebimentoInicio={setDataRecebimentoInicio}
            dataRecebimentoFim={dataRecebimentoFim} setDataRecebimentoFim={setDataRecebimentoFim}
            notaFiscalFiltro={notaFiscalFiltro} setNotaFiscalFiltro={setNotaFiscalFiltro}
            unidadesSelecionadas={unidadesSelecionadas} setUnidadesSelecionadas={setUnidadesSelecionadas}
            unidades={unidades}
            conveniosSelecionados={conveniosSelecionados} setConveniosSelecionados={setConveniosSelecionados}
            convenios={convenios}
          />
          </div>
          <div data-manual-id="relatorios-central" className="mb-6 rounded-2xl border border-gray-100 bg-white p-3 shadow-sm sm:p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-gray-900">Central de relatórios</h2>
                <p className="text-xs text-gray-500">Escolha um relatório; a visualização abre abaixo em área ampliada.</p>
              </div>
              <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">{relatorios.length} relatórios</span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
            {relatorios.map((relatorio) => (
              <div key={relatorio.id} data-manual-id={`relatorio-${relatorio.id}`} className="relative cursor-pointer rounded-xl border border-gray-100 bg-gray-50/60 p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-white hover:shadow-md group" onClick={() => gerarRelatorio(relatorio.id)}>
                {relatorio.badge && <div className="absolute -top-2 -right-2"><span className="px-2 py-0.5 text-xs font-medium rounded-full bg-gradient-to-r from-green-500 to-emerald-500 text-white shadow-sm">{relatorio.badge}</span></div>}
                <div className="flex items-start gap-3">
                  <div className={`p-3 rounded-xl bg-gradient-to-br ${relatorio.color === 'green' ? 'from-green-100 to-emerald-100' : relatorio.color === 'red' ? 'from-red-100 to-rose-100' : relatorio.color === 'purple' ? 'from-purple-100 to-indigo-100' : relatorio.color === 'orange' ? 'from-orange-100 to-amber-100' : 'from-blue-100 to-indigo-100'} shadow-sm group-hover:scale-110 transition-transform`}>
                    <relatorio.icon className={`w-6 h-6 ${relatorio.color === 'green' ? 'text-green-600' : relatorio.color === 'red' ? 'text-red-600' : relatorio.color === 'purple' ? 'text-purple-600' : relatorio.color === 'orange' ? 'text-orange-600' : 'text-blue-600'}`} />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900 mb-1">{relatorio.title}</h3>
                    <p className="text-sm text-gray-500 line-clamp-2">{relatorio.description}</p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-300 group-hover:text-gray-500 transition" />
                </div>
              </div>
            ))}
            </div>
          </div>
          {loading && (
            <div className="flex items-center justify-center py-12">
              <Loader className="w-8 h-8 animate-spin text-blue-600" />
              <span className="ml-3 text-gray-600">Gerando relatório...</span>
            </div>
          )}
          {showPreview && previewData && (
            <div data-manual-id="relatorios-preview" className="mt-4 animate-fadeIn">
              <div className="sticky top-0 z-10 mb-3 flex flex-col gap-2 rounded-lg border border-gray-100 bg-white p-2.5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-3">
                <h2 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900">
                  <Eye className="w-4 h-4 text-blue-600" />
                  {relatorios.find(r => r.id === previewData.tipo)?.title || 'Dashboard Financeiro'}
                </h2>
                <div className="flex w-full items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none sm:w-auto sm:overflow-visible sm:pb-0">
                  <CustomTooltip content="Exportar CSV"><button data-manual-id="relatorios-exportar" onClick={exportarCSV} className="flex items-center gap-1 px-2.5 py-1.5 text-xs border border-gray-200 rounded-lg hover:bg-gray-50 transition"><FileSpreadsheet className="w-4 h-4 text-green-600" /> CSV</button></CustomTooltip>
                  <CustomTooltip content="Exportar Excel"><button onClick={exportarExcel} className="flex items-center gap-1 px-2.5 py-1.5 text-xs border border-gray-200 rounded-lg hover:bg-gray-50 transition"><FileSpreadsheet className="w-4 h-4 text-emerald-600" /> Excel</button></CustomTooltip>
                  <CustomTooltip content="Exportar JSON"><button onClick={exportarJSON} className="flex items-center gap-1 px-2.5 py-1.5 text-xs border border-gray-200 rounded-lg hover:bg-gray-50 transition"><Download className="w-4 h-4 text-blue-600" /> JSON</button></CustomTooltip>
                  <CustomTooltip content="Imprimir"><button onClick={imprimirRelatorio} className="flex items-center gap-1 px-2.5 py-1.5 text-xs border border-gray-200 rounded-lg hover:bg-gray-50 transition"><Printer className="w-4 h-4 text-gray-600" /> Imprimir</button></CustomTooltip>
                  <CustomTooltip content="Exportar PDF"><button onClick={exportarPDF} className="flex items-center gap-1 px-2.5 py-1.5 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-lg hover:from-red-600 hover:to-red-700 text-xs transition shadow-sm"><FileText className="w-4 h-4" /> PDF</button></CustomTooltip>
                  <CustomTooltip content="Fechar pré-visualização"><button onClick={() => setShowPreview(false)} className="p-1.5 hover:bg-gray-100 rounded-lg transition"><X className="w-4 h-4 text-gray-500" /></button></CustomTooltip>
                </div>
              </div>
              <div data-manual-id="relatorios-conteudo" ref={previewRef} className="rounded-xl border border-gray-100 bg-white p-2.5 shadow-sm sm:p-4">
                {renderPreview()}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
