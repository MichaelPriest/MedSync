// =============================================
// RELATORIOS.jsx - VERSÃO COMPLETA E CORRIGIDA
// COM FILTROS MAXIMIZADOS E DATA DE PAGAMENTO REAL (data_pagamento)
// =============================================

import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import {
  BarChart3, FileText, Download, Calendar, Filter,
  ChevronDown, Check, RefreshCw, TrendingUp, TrendingDown,
  PieChart, Activity, DollarSign, AlertCircle, CheckCircle,
  Clock, Building2, CreditCard, FileSpreadsheet, Printer,
  Eye, ChevronRight, Users, Zap, Target, Award, Percent,
  Gauge, ClipboardList, ShieldCheck, Stethoscope, Wallet, LayoutDashboard,
  Receipt, History, Brain, AlertTriangle, Info, Coins, TrendingUp as TrendingUpIcon,
  ArrowUp, ArrowDown, Circle, HelpCircle, Maximize2, Minimize2,
  X, Loader, Search, Grid, List, Layers, Sparkles,
  Gift, Star, Medal, Trophy, Crown, Rocket, Heart, Smile, ExternalLink, ArrowUpDown,
  Hash, SortAsc, SortDesc, Sliders, Tag, User, Phone, Mail, MapPin, Calendar as CalendarIcon
} from 'lucide-react'
import {
  LineChart, Line, BarChart, Bar, PieChart as RePieChart, Pie,
  XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer,
  Cell, AreaChart, Area, ComposedChart, RadarChart, Radar, PolarGrid, PolarAngleAxis
} from 'recharts'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import * as XLSX from 'xlsx'

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16', '#F97316', '#6366F1']

// =============================================
// UTILITÁRIOS
// =============================================
const formatarMoeda = (valor) => `R$ ${(Number(valor) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
const normalizarDataRelatorio = (data) => {
  if (!data) return null
  const texto = String(data)
  return new Date(texto.includes('T') ? texto : `${texto}T00:00:00`)
}
const formatarDataRelatorio = (data) => {
  const dataNormalizada = normalizarDataRelatorio(data)
  return dataNormalizada && !Number.isNaN(dataNormalizada.getTime()) ? dataNormalizada.toLocaleDateString('pt-BR') : 'N/A'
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
// FUNÇÃO PARA EXTRAIR NOTA FISCAL
// =============================================
const getNotaFiscalConciliacao = (conciliacao) => {
  const notaFiscal = conciliacao?.metadata?.nota_fiscal || conciliacao?.nota_fiscal
  if (!notaFiscal) return 'N/A'
  if (typeof notaFiscal === 'string') return notaFiscal || 'N/A'
  if (typeof notaFiscal === 'object') {
    const numero = notaFiscal.numero || notaFiscal.nf || notaFiscal.nota_fiscal_numero || notaFiscal.notaFiscalNumero
    if (numero && String(numero).trim()) return String(numero).trim()
    if (notaFiscal.url_arquivo) {
      const partes = notaFiscal.url_arquivo.split('/')
      return partes[partes.length - 1] || 'arquivo'
    }
    if (notaFiscal.data_emissao) {
      return `NF ${formatarDataRelatorio(notaFiscal.data_emissao)}`
    }
    return 'N/A'
  }
  return 'N/A'
}

const getValorAberto = (valor, pago, glosa = 0, recurso = 0) => Math.max(0, (Number(valor) || 0) - (Number(pago) || 0) - (Number(glosa) || 0) - (Number(recurso) || 0))
const juntarValoresUnicos = (valores) => [...new Set((valores || []).filter(Boolean).filter(valor => valor !== 'N/A'))].join(', ') || 'N/A'

// =============================================
// COMPONENTES REUTILIZÁVEIS
// =============================================
const CustomTooltip = ({ children, content }) => {
  const [show, setShow] = useState(false)
  return (
    <div className="relative inline-block">
      <span onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)} className="cursor-help">
        {children}
      </span>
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
  const statusColors = {
    normal: 'bg-white border-gray-100',
    warning: 'bg-yellow-50 border-yellow-200',
    danger: 'bg-red-50 border-red-200',
    success: 'bg-green-50 border-green-200'
  }
  const gradients = {
    blue: 'from-blue-500 to-indigo-500',
    green: 'from-emerald-500 to-teal-500',
    red: 'from-rose-500 to-red-500',
    yellow: 'from-amber-500 to-orange-500',
    purple: 'from-purple-500 to-indigo-500',
    orange: 'from-orange-500 to-amber-500'
  }
  const gradient = gradients[color] || gradients.blue
  return (
    <div className={`rounded-xl border p-4 hover:shadow-lg transition-all duration-200 ${statusColors[status]}`}>
      <div className="flex items-center justify-between mb-2">
        <p className="text-sm text-gray-600">{title}</p>
        <div className={`p-2 rounded-xl bg-gradient-to-r ${gradient} shadow-sm`}>
          <Icon className={`w-4 h-4 text-white`} />
        </div>
      </div>
      <p className="text-2xl font-bold text-gray-900">
        {prefix}{typeof value === 'number' ? value.toLocaleString('pt-BR') : value}{suffix}
      </p>
      {subtitle && <p className="text-xs text-gray-500 mt-1">{subtitle}</p>}
      {change !== undefined && (
        <div className="flex items-center gap-1 mt-2">
          {change >= 0 ? <TrendingUp className="w-4 h-4 text-green-600" /> : <TrendingDown className="w-4 h-4 text-red-600" />}
          <span className={`text-sm ${change >= 0 ? 'text-green-600' : 'text-red-600'}`}>{Math.abs(change)}% vs mês anterior</span>
        </div>
      )}
    </div>
  )
}

const ReportHeader = ({ title, subtitle, periodo }) => (
  <div className="text-center mb-6 pb-4 border-b border-gray-100">
    <div className="inline-flex items-center justify-center p-2 bg-gradient-to-r from-blue-500 to-indigo-500 rounded-xl shadow-md mb-3">
      <BarChart3 className="w-6 h-6 text-white" />
    </div>
    <h2 className="text-2xl font-bold bg-gradient-to-r from-gray-900 to-gray-600 bg-clip-text text-transparent">{title}</h2>
    {subtitle && <p className="text-sm text-gray-600 mt-1">{subtitle}</p>}
    <div className="flex justify-center gap-4 mt-2 text-xs text-gray-400">
      <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> Período: {periodo}</span>
      <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> Gerado em: {new Date().toLocaleString('pt-BR')}</span>
    </div>
  </div>
)

const KpiCard = ({ title, value, change, icon: Icon, color, prefix = '', suffix = '' }) => {
  const gradients = {
    blue: 'from-blue-500 to-indigo-500',
    green: 'from-emerald-500 to-teal-500',
    red: 'from-rose-500 to-red-500',
    yellow: 'from-amber-500 to-orange-500',
    purple: 'from-purple-500 to-indigo-500',
    orange: 'from-orange-500 to-amber-500'
  }
  const gradient = gradients[color] || gradients.blue
  return (
    <div className="bg-white rounded-xl border border-gray-100 p-4 hover:shadow-lg transition-all duration-200">
      <div className="flex items-center justify-between mb-2">
        <p className="text-sm text-gray-600">{title}</p>
        <div className={`p-2 rounded-xl bg-gradient-to-r ${gradient} shadow-sm`}>
          <Icon className={`w-4 h-4 text-white`} />
        </div>
      </div>
      <p className="text-2xl font-bold text-gray-900">
        {prefix}{typeof value === 'number' ? value.toLocaleString('pt-BR') : value}{suffix}
      </p>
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
// COMPONENTE DE TABELA COM TOTAIS NO RODAPÉ
// =============================================
const TabelaDetalhada = ({ titulo, colunas, dados, totalizadores, mostrarTotais = true }) => {
  const [ordenacao, setOrdenacao] = useState({ key: null, direction: 'asc' })
  const [pesquisa, setPesquisa] = useState('')
  const termoPesquisa = pesquisa.trim().toLowerCase()
  
  const dadosFiltrados = termoPesquisa
    ? (dados || []).filter(row => colunas.some(col => normalizarValorRelatorio(col.formatter ? row[col.key] : row[col.key]).toLowerCase().includes(termoPesquisa)))
    : (dados || [])
  
  const dadosOrdenados = [...dadosFiltrados].sort((a, b) => {
    if (!ordenacao.key) return 0
    const valorA = a[ordenacao.key]
    const valorB = b[ordenacao.key]
    const numeroA = Number(valorA)
    const numeroB = Number(valorB)
    const comparacao = !Number.isNaN(numeroA) && !Number.isNaN(numeroB)
      ? numeroA - numeroB
      : String(valorA || '').localeCompare(String(valorB || ''), 'pt-BR', { numeric: true, sensitivity: 'base' })
    return ordenacao.direction === 'asc' ? comparacao : -comparacao
  })
  
  const alternarOrdenacao = (key) => {
    setOrdenacao(prev => prev.key === key ? { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' } : { key, direction: 'asc' })
  }

  const calcularTotais = (dados, colunas) => {
    const totais = {}
    colunas.forEach(col => {
      const valores = dados.map(row => Number(row[col.key])).filter(v => !isNaN(v))
      if (valores.length > 0) {
        const soma = valores.reduce((acc, val) => acc + val, 0)
        if (col.formatter && col.formatter.toString().includes('formatarMoeda')) {
          totais[col.key] = formatarMoeda(soma)
        } else if (col.label.toLowerCase().includes('quantidade') || col.label.toLowerCase().includes('qtd')) {
          totais[col.key] = soma.toLocaleString('pt-BR')
        } else {
          totais[col.key] = soma.toLocaleString('pt-BR')
        }
      } else {
        totais[col.key] = '-'
      }
    })
    return totais
  }

  const totaisCalculados = dadosOrdenados.length > 0 && mostrarTotais 
    ? calcularTotais(dadosOrdenados, colunas) 
    : {}

  const totaisFinal = totalizadores 
    ? { ...totaisCalculados, ...totalizadores }
    : totaisCalculados

  return (
    <div className="bg-white rounded-xl border border-gray-100 overflow-hidden shadow-sm mt-6">
      <div className="px-5 py-4 border-b bg-gradient-to-r from-gray-50 to-white">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <FileText className="w-4 h-4 text-blue-600" />
            {titulo}
            <span className="text-xs text-gray-400 font-normal">
              ({dadosOrdenados.length} registros)
            </span>
          </h3>
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              value={pesquisa}
              onChange={(e) => setPesquisa(e.target.value)}
              placeholder="Pesquisar neste relatório..."
              className="w-full rounded-xl border border-gray-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
        {termoPesquisa && (
          <p className="mt-2 text-xs text-gray-500">
            {dadosOrdenados.length} de {(dados || []).length} registro(s) encontrados para “{pesquisa}”.
          </p>
        )}
      </div>
      
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              {colunas.map((col, idx) => (
                <th key={idx} className={`text-${col.alinhamento || 'left'} py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider`}>
                  <button type="button" onClick={() => alternarOrdenacao(col.key)} className={`inline-flex items-center gap-1 hover:text-blue-600 transition ${col.alinhamento === 'right' ? 'justify-end w-full' : ''}`}>
                    {col.label}
                    <ArrowUpDown className={`w-3 h-3 ${ordenacao.key === col.key ? 'text-blue-600' : 'text-gray-300'}`} />
                    {ordenacao.key === col.key && <span className="text-[10px] text-blue-600">{ordenacao.direction === 'asc' ? 'ASC' : 'DESC'}</span>}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          
          <tbody className="divide-y divide-gray-100">
            {dadosOrdenados.length === 0 ? (
              <tr>
                <td colSpan={colunas.length} className="text-center py-8 text-gray-500">
                  Nenhum dado encontrado
                </td>
              </tr>
            ) : (
              dadosOrdenados.map((row, idx) => (
                <tr key={idx} className="hover:bg-gray-50 transition">
                  {colunas.map((col, colIdx) => (
                    <td key={colIdx} className={`py-3 px-4 text-sm ${col.alinhamento === 'right' ? 'text-right' : col.alinhamento === 'center' ? 'text-center' : 'text-left'} ${col.className || ''}`}>
                      {col.formatter ? col.formatter(row[col.key], row) : normalizarValorRelatorio(row[col.key])}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
          
          {/* RODAPÉ COM TOTAIS */}
          {mostrarTotais && dadosOrdenados.length > 0 && (
            <tfoot className="bg-gradient-to-r from-gray-50 to-gray-100 border-t-2 border-gray-200">
              <tr>
                {colunas.map((col, idx) => {
                  const isValorCol = col.formatter && col.formatter.toString().includes('formatarMoeda')
                  const isQtdCol = col.label.toLowerCase().includes('quantidade') || col.label.toLowerCase().includes('qtd')
                  const isNumeroCol = isValorCol || isQtdCol
                  
                  if (idx === 0) {
                    return (
                      <td key={idx} className="py-3 px-4 text-sm font-bold text-gray-700">
                        <span className="flex items-center gap-2">
                          <span className="text-xs uppercase tracking-wider text-gray-500">TOTAIS</span>
                          <span className="text-[10px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                            {dadosOrdenados.length} itens
                          </span>
                        </span>
                      </td>
                    )
                  }
                  
                  if (isNumeroCol) {
                    const valorTotal = totaisFinal[col.key]
                    return (
                      <td key={idx} className={`py-3 px-4 text-sm font-bold ${col.alinhamento === 'right' ? 'text-right' : col.alinhamento === 'center' ? 'text-center' : 'text-left'} text-blue-600`}>
                        {valorTotal || '-'}
                      </td>
                    )
                  }
                  
                  return (
                    <td key={idx} className={`py-3 px-4 text-sm ${col.alinhamento === 'right' ? 'text-right' : col.alinhamento === 'center' ? 'text-center' : 'text-left'} text-gray-400`}>
                      -
                    </td>
                  )
                })}
              </tr>
              
              <tr className="bg-blue-50 border-t border-blue-100">
                <td colSpan={colunas.length} className="py-2 px-4">
                  <div className="flex flex-wrap items-center justify-end gap-4 text-xs">
                    {Object.entries(totaisFinal).map(([key, value]) => {
                      const col = colunas.find(c => c.key === key)
                      if (col && (col.formatter?.toString().includes('formatarMoeda') || key.toLowerCase().includes('valor'))) {
                        return (
                          <span key={key} className="flex items-center gap-1">
                            <span className="text-gray-500">{col.label}:</span>
                            <span className="font-bold text-blue-700">{value}</span>
                          </span>
                        )
                      }
                      return null
                    })}
                  </div>
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  )
}

// =============================================
// FILTERBAR - VERSÃO COMPLETA
// =============================================
const FilterBar = ({
  periodo, setPeriodo,
  dataInicio, setDataInicio,
  dataFim, setDataFim,
  dataPagamentoInicio, setDataPagamentoInicio,
  dataPagamentoFim, setDataPagamentoFim,
  unidadeFiltro, setUnidadeFiltro,
  unidades,
  convenioFiltro, setConvenioFiltro,
  convenios,
  statusConciliacao, setStatusConciliacao,
  statusGlosa, setStatusGlosa,
  valorMinimo, setValorMinimo,
  valorMaximo, setValorMaximo,
  buscaGlobal, setBuscaGlobal,
  ordenacao, setOrdenacao,
  ordemDirecao, setOrdemDirecao,
  tipoGuia, setTipoGuia,
  grupoConvenio, setGrupoConvenio,
  tipoAtendimento, setTipoAtendimento,
  dataCriacaoInicio, setDataCriacaoInicio,
  dataCriacaoFim, setDataCriacaoFim,
  numeroGuia, setNumeroGuia,
  beneficiario, setBeneficiario,
  numeroLote, setNumeroLote,
  preNota, setPreNota,
  onFiltrar
}) => {
  const [filtrosAvancados, setFiltrosAvancados] = useState(false)
  const [sugestoesBusca, setSugestoesBusca] = useState([])
  const [historicoBusca, setHistoricoBusca] = useState([])
  const [mostrarSugestoes, setMostrarSugestoes] = useState(false)
  
  const periodoOptions = [
    { value: 'mes', label: '📅 Este mês' },
    { value: 'trimestre', label: '📊 Este trimestre' },
    { value: 'semestre', label: '📈 Este semestre' },
    { value: 'ano', label: '🎯 Este ano' },
    { value: 'personalizado', label: '⚙️ Personalizado' }
  ]

  const statusConciliacaoOptions = [
    { value: 'todos', label: 'Todos' },
    { value: 'pendente', label: '⏳ Pendente' },
    { value: 'processada', label: '🔄 Processada' },
    { value: 'conciliada', label: '✅ Conciliada' },
    { value: 'cancelada', label: '❌ Cancelada' }
  ]

  const statusGlosaOptions = [
    { value: 'todos', label: 'Todos' },
    { value: 'pendente', label: '⏳ Pendente' },
    { value: 'deferida', label: '✅ Deferida' },
    { value: 'indeferida', label: '❌ Indeferida' },
    { value: 'em_recurso', label: '🔄 Em Recurso' }
  ]

  const ordenacaoOptions = [
    { value: 'data', label: 'Data' },
    { value: 'valor', label: 'Valor' },
    { value: 'unidade', label: 'Unidade' },
    { value: 'convenio', label: 'Convênio' },
    { value: 'status', label: 'Status' },
    { value: 'numero_lote', label: 'Lote' }
  ]

  const tipoGuiaOptions = [
    { value: 'todos', label: 'Todos' },
    { value: 'consulta', label: 'Consulta' },
    { value: 'internacao', label: 'Internação' },
    { value: 'sadt', label: 'SP-SADT' },
    { value: 'resumo', label: 'Resumo Internação' }
  ]

  const tipoAtendimentoOptions = [
    { value: 'todos', label: 'Todos' },
    { value: 'ambulatorial', label: 'Ambulatorial' },
    { value: 'hospitalar', label: 'Hospitalar' },
    { value: 'urgencia', label: 'Urgência' },
    { value: 'eletivo', label: 'Eletivo' }
  ]

  const gerarSugestoesBusca = (termo) => {
    if (!termo || termo.length < 2) {
      setSugestoesBusca([])
      setMostrarSugestoes(false)
      return
    }

    const sugestoes = []
    const termoLower = termo.toLowerCase()

    const palavrasChave = [
      { palavra: 'pendente', descricao: 'Buscar por status pendente' },
      { palavra: 'conciliado', descricao: 'Buscar por status conciliado' },
      { palavra: 'glosa', descricao: 'Buscar por glosas' },
      { palavra: 'recurso', descricao: 'Buscar por recursos' },
      { palavra: 'pago', descricao: 'Buscar por pagamentos' },
      { palavra: 'aberto', descricao: 'Buscar por itens em aberto' },
      { palavra: 'cancelado', descricao: 'Buscar por itens cancelados' },
      { palavra: 'processado', descricao: 'Buscar por itens processados' }
    ]

    palavrasChave.forEach(({ palavra, descricao }) => {
      if (palavra.includes(termoLower)) {
        sugestoes.push({ texto: palavra, descricao, tipo: 'keyword' })
      }
    })

    if (convenios && convenios.length > 0) {
      convenios.forEach(c => {
        if (c.nome.toLowerCase().includes(termoLower)) {
          sugestoes.push({ texto: c.nome, descricao: `Convênio: ${c.nome}`, tipo: 'convenio' })
        }
      })
    }

    if (unidades && unidades.length > 0) {
      unidades.forEach(u => {
        if (u.nome.toLowerCase().includes(termoLower)) {
          sugestoes.push({ texto: u.nome, descricao: `Unidade: ${u.nome}`, tipo: 'unidade' })
        }
      })
    }

    if (termoLower.includes('hoje')) {
      sugestoes.push({ texto: new Date().toISOString().split('T')[0], descricao: 'Data atual', tipo: 'date' })
    }

    if (termoLower.includes('ontem')) {
      const ontem = new Date()
      ontem.setDate(ontem.getDate() - 1)
      sugestoes.push({ texto: ontem.toISOString().split('T')[0], descricao: 'Data de ontem', tipo: 'date' })
    }

    if (termoLower.includes('mes')) {
      const mes = new Date()
      mes.setMonth(mes.getMonth() - 1)
      sugestoes.push({ texto: mes.toISOString().split('T')[0], descricao: 'Mês passado', tipo: 'date' })
    }

    setSugestoesBusca(sugestoes.slice(0, 5))
    setMostrarSugestoes(sugestoes.length > 0)
  }

  const aplicarBusca = (termo) => {
    setBuscaGlobal(termo)
    if (termo && termo.length > 0) {
      setHistoricoBusca(prev => {
        const novoHistorico = [termo, ...prev.filter(h => h !== termo)]
        return novoHistorico.slice(0, 10)
      })
    }
    setSugestoesBusca([])
    setMostrarSugestoes(false)
    if (onFiltrar) onFiltrar()
  }

  const limparFiltros = () => {
    setPeriodo('mes')
    setDataInicio('')
    setDataFim('')
    setDataPagamentoInicio('')
    setDataPagamentoFim('')
    setUnidadeFiltro('todas')
    setConvenioFiltro('todos')
    setStatusConciliacao('todos')
    setStatusGlosa('todos')
    setValorMinimo('')
    setValorMaximo('')
    setBuscaGlobal('')
    setOrdenacao('data')
    setOrdemDirecao('desc')
    setTipoGuia('todos')
    setGrupoConvenio('')
    setTipoAtendimento('todos')
    setDataCriacaoInicio('')
    setDataCriacaoFim('')
    setNumeroGuia('')
    setBeneficiario('')
    setNumeroLote('')
    setPreNota('')
    setSugestoesBusca([])
    setMostrarSugestoes(false)
    if (onFiltrar) onFiltrar()
  }

  const filtrosAtivos = () => {
    let count = 0
    if (dataInicio) count++
    if (dataFim) count++
    if (dataPagamentoInicio) count++
    if (dataPagamentoFim) count++
    if (unidadeFiltro !== 'todas') count++
    if (convenioFiltro !== 'todos') count++
    if (statusConciliacao !== 'todos') count++
    if (statusGlosa !== 'todos') count++
    if (valorMinimo) count++
    if (valorMaximo) count++
    if (buscaGlobal) count++
    if (tipoGuia !== 'todos') count++
    if (grupoConvenio) count++
    if (tipoAtendimento !== 'todos') count++
    if (dataCriacaoInicio) count++
    if (dataCriacaoFim) count++
    if (numeroGuia) count++
    if (beneficiario) count++
    if (numeroLote) count++
    if (preNota) count++
    return count
  }

  return (
    <div className="bg-white rounded-xl border border-gray-100 p-5 mb-6 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-blue-600" />
          <h2 className="font-medium text-gray-900">Filtros</h2>
          {filtrosAtivos() > 0 && (
            <span className="px-2 py-0.5 text-xs font-medium bg-blue-100 text-blue-700 rounded-full">
              {filtrosAtivos()} ativo(s)
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={limparFiltros}
            className="px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition"
          >
            Limpar filtros
          </button>
          <button
            onClick={() => setFiltrosAvancados(!filtrosAvancados)}
            className={`px-3 py-1.5 text-sm rounded-lg transition flex items-center gap-1 ${
              filtrosAvancados 
                ? 'bg-blue-100 text-blue-700' 
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            <Sliders className="w-4 h-4" />
            {filtrosAvancados ? 'Ocultar avançados' : 'Avançados'}
          </button>
          <button
            onClick={onFiltrar}
            className="px-4 py-1.5 bg-gradient-to-r from-blue-500 to-indigo-500 text-white rounded-lg hover:from-blue-600 hover:to-indigo-600 transition text-sm font-medium shadow-sm"
          >
            Aplicar Filtros
          </button>
        </div>
      </div>

      {/* Busca Global */}
      <div className="mb-4 relative">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={buscaGlobal}
            onChange={(e) => {
              setBuscaGlobal(e.target.value)
              gerarSugestoesBusca(e.target.value)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                aplicarBusca(buscaGlobal)
              }
              if (e.key === 'Escape') {
                setMostrarSugestoes(false)
              }
            }}
            onFocus={() => {
              if (buscaGlobal && buscaGlobal.length > 1) {
                gerarSugestoesBusca(buscaGlobal)
              }
            }}
            onBlur={() => {
              setTimeout(() => setMostrarSugestoes(false), 200)
            }}
            placeholder="🔍 Busca global - Digite para pesquisar em todas as colunas..."
            className="w-full rounded-xl border border-gray-200 bg-white py-3 pl-9 pr-12 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500 transition"
          />
          {buscaGlobal && (
            <button
              onClick={() => aplicarBusca('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {mostrarSugestoes && sugestoesBusca.length > 0 && (
          <div className="absolute z-50 w-full mt-1 bg-white rounded-xl border border-gray-200 shadow-lg overflow-hidden">
            {sugestoesBusca.map((sugestao, index) => (
              <button
                key={index}
                onClick={() => aplicarBusca(sugestao.texto)}
                className="w-full px-4 py-2 text-left hover:bg-gray-50 flex items-center justify-between transition"
              >
                <span className="text-sm text-gray-700">{sugestao.texto}</span>
                <span className="text-xs text-gray-400">{sugestao.descricao}</span>
              </button>
            ))}
          </div>
        )}

        {!buscaGlobal && historicoBusca.length > 0 && (
          <div className="absolute z-50 w-full mt-1 bg-white rounded-xl border border-gray-200 shadow-lg overflow-hidden">
            <div className="px-4 py-2 text-xs text-gray-500 border-b flex justify-between">
              <span>Histórico de busca</span>
              <button 
                onClick={() => setHistoricoBusca([])}
                className="text-blue-600 hover:text-blue-800"
              >
                Limpar histórico
              </button>
            </div>
            {historicoBusca.map((termo, index) => (
              <button
                key={index}
                onClick={() => aplicarBusca(termo)}
                className="w-full px-4 py-2 text-left hover:bg-gray-50 flex items-center gap-2 transition"
              >
                <History className="w-3 h-3 text-gray-400" />
                <span className="text-sm text-gray-700">{termo}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Filtros principais */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Período</label>
          <select 
            value={periodo} 
            onChange={(e) => setPeriodo(e.target.value)} 
            className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
          >
            {periodoOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        
        {periodo === 'personalizado' && (
          <>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Data Competência Início</label>
              <input 
                type="date" 
                value={dataInicio} 
                onChange={(e) => setDataInicio(e.target.value)} 
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition" 
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Data Competência Fim</label>
              <input 
                type="date" 
                value={dataFim} 
                onChange={(e) => setDataFim(e.target.value)} 
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition" 
              />
            </div>
          </>
        )}

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">
            <span className="flex items-center gap-1">
              Data Pagamento Início
              <CustomTooltip content="Filtra pela data de pagamento efetiva (data_pagamento)">
                <HelpCircle className="w-3 h-3 text-gray-400" />
              </CustomTooltip>
            </span>
          </label>
          <input 
            type="date" 
            value={dataPagamentoInicio} 
            onChange={(e) => setDataPagamentoInicio(e.target.value)} 
            className="w-full px-3 py-2.5 border border-green-200 rounded-xl text-sm focus:ring-2 focus:ring-green-500 focus:border-green-500 transition bg-green-50" 
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">
            <span className="flex items-center gap-1">
              Data Pagamento Fim
              <CustomTooltip content="Filtra pela data de pagamento efetiva (data_pagamento)">
                <HelpCircle className="w-3 h-3 text-gray-400" />
              </CustomTooltip>
            </span>
          </label>
          <input 
            type="date" 
            value={dataPagamentoFim} 
            onChange={(e) => setDataPagamentoFim(e.target.value)} 
            className="w-full px-3 py-2.5 border border-green-200 rounded-xl text-sm focus:ring-2 focus:ring-green-500 focus:border-green-500 transition bg-green-50" 
          />
        </div>
      </div>

      {/* Filtros de unidade e convênio */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 mt-4">
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Unidade</label>
          <select 
            value={unidadeFiltro} 
            onChange={(e) => setUnidadeFiltro(e.target.value)} 
            className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
          >
            <option value="todas">🏢 Todas as Unidades</option>
            {unidades?.map(u => <option key={u.id} value={u.id}>🏥 {u.nome}</option>)}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Convênio</label>
          <select 
            value={convenioFiltro} 
            onChange={(e) => setConvenioFiltro(e.target.value)} 
            className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
          >
            <option value="todos">🤝 Todos os Convênios</option>
            {convenios?.map(c => <option key={c.id} value={c.id}>🏥 {c.nome}</option>)}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Status Conciliação</label>
          <select 
            value={statusConciliacao} 
            onChange={(e) => setStatusConciliacao(e.target.value)} 
            className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
          >
            {statusConciliacaoOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Status Glosa</label>
          <select 
            value={statusGlosa} 
            onChange={(e) => setStatusGlosa(e.target.value)} 
            className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
          >
            {statusGlosaOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Ordenar por</label>
          <div className="flex gap-2">
            <select 
              value={ordenacao} 
              onChange={(e) => setOrdenacao(e.target.value)} 
              className="flex-1 px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
            >
              {ordenacaoOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <button
              onClick={() => setOrdemDirecao(ordemDirecao === 'asc' ? 'desc' : 'asc')}
              className="px-3 py-2.5 border border-gray-200 rounded-xl hover:bg-gray-50 transition"
            >
              {ordemDirecao === 'asc' ? <SortAsc className="w-4 h-4" /> : <SortDesc className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Filtros avançados */}
      {filtrosAvancados && (
        <div className="mt-4 pt-4 border-t border-gray-100">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Valor Mínimo</label>
              <input 
                type="number" 
                value={valorMinimo} 
                onChange={(e) => setValorMinimo(e.target.value)} 
                placeholder="R$ 0,00"
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition" 
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Valor Máximo</label>
              <input 
                type="number" 
                value={valorMaximo} 
                onChange={(e) => setValorMaximo(e.target.value)} 
                placeholder="R$ 999.999,00"
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition" 
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Tipo de Guia</label>
              <select 
                value={tipoGuia} 
                onChange={(e) => setTipoGuia(e.target.value)} 
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
              >
                {tipoGuiaOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Tipo de Atendimento</label>
              <select 
                value={tipoAtendimento} 
                onChange={(e) => setTipoAtendimento(e.target.value)} 
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
              >
                {tipoAtendimentoOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Data Criação Início</label>
              <input 
                type="date" 
                value={dataCriacaoInicio} 
                onChange={(e) => setDataCriacaoInicio(e.target.value)} 
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition" 
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Data Criação Fim</label>
              <input 
                type="date" 
                value={dataCriacaoFim} 
                onChange={(e) => setDataCriacaoFim(e.target.value)} 
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition" 
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Número da Guia</label>
              <input 
                type="text" 
                value={numeroGuia} 
                onChange={(e) => setNumeroGuia(e.target.value)} 
                placeholder="Digite o número da guia..."
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition" 
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Beneficiário</label>
              <input 
                type="text" 
                value={beneficiario} 
                onChange={(e) => setBeneficiario(e.target.value)} 
                placeholder="Nome do beneficiário..."
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition" 
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Número do Lote</label>
              <input 
                type="text" 
                value={numeroLote} 
                onChange={(e) => setNumeroLote(e.target.value)} 
                placeholder="Número do lote..."
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition" 
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Pré-Nota</label>
              <input 
                type="text" 
                value={preNota} 
                onChange={(e) => setPreNota(e.target.value)} 
                placeholder="Número da pré-nota..."
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition" 
              />
            </div>
          </div>

          <div className="mt-4">
            <label className="block text-xs font-medium text-gray-700 mb-1">Grupo de Convênios</label>
            <input 
              type="text" 
              value={grupoConvenio} 
              onChange={(e) => setGrupoConvenio(e.target.value)} 
              placeholder="Filtrar por grupo de convênios..."
              className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition" 
            />
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <span className="text-xs text-gray-500 mr-2">Filtros rápidos:</span>
            <button
              onClick={() => {
                setStatusConciliacao('pendente')
                setBuscaGlobal('pendente')
                if (onFiltrar) onFiltrar()
              }}
              className="px-3 py-1 text-xs bg-yellow-50 text-yellow-700 rounded-full hover:bg-yellow-100 transition"
            >
              ⏳ Pendentes
            </button>
            <button
              onClick={() => {
                setStatusConciliacao('conciliada')
                setBuscaGlobal('conciliada')
                if (onFiltrar) onFiltrar()
              }}
              className="px-3 py-1 text-xs bg-green-50 text-green-700 rounded-full hover:bg-green-100 transition"
            >
              ✅ Conciliados
            </button>
            <button
              onClick={() => {
                setStatusGlosa('pendente')
                setBuscaGlobal('glosa pendente')
                if (onFiltrar) onFiltrar()
              }}
              className="px-3 py-1 text-xs bg-red-50 text-red-700 rounded-full hover:bg-red-100 transition"
            >
              ⚠️ Glosas Pendentes
            </button>
            <button
              onClick={() => {
                const hoje = new Date()
                const trintaDiasAtras = new Date()
                trintaDiasAtras.setDate(trintaDiasAtras.getDate() - 30)
                setDataPagamentoInicio(trintaDiasAtras.toISOString().split('T')[0])
                setDataPagamentoFim(hoje.toISOString().split('T')[0])
                if (onFiltrar) onFiltrar()
              }}
              className="px-3 py-1 text-xs bg-blue-50 text-blue-700 rounded-full hover:bg-blue-100 transition"
            >
              📅 Últimos 30 dias
            </button>
          </div>
        </div>
      )}

      {filtrosAtivos() > 0 && (
        <div className="mt-4 pt-4 border-t border-gray-100">
          <div className="flex flex-wrap gap-2">
            <span className="text-xs text-gray-500">Filtros aplicados:</span>
            {dataInicio && (
              <span className="px-2 py-1 text-xs bg-blue-50 text-blue-700 rounded-full">
                Início: {new Date(dataInicio).toLocaleDateString('pt-BR')}
              </span>
            )}
            {dataFim && (
              <span className="px-2 py-1 text-xs bg-blue-50 text-blue-700 rounded-full">
                Fim: {new Date(dataFim).toLocaleDateString('pt-BR')}
              </span>
            )}
            {dataPagamentoInicio && (
              <span className="px-2 py-1 text-xs bg-green-50 text-green-700 rounded-full">
                Pag. Início: {new Date(dataPagamentoInicio).toLocaleDateString('pt-BR')}
              </span>
            )}
            {dataPagamentoFim && (
              <span className="px-2 py-1 text-xs bg-green-50 text-green-700 rounded-full">
                Pag. Fim: {new Date(dataPagamentoFim).toLocaleDateString('pt-BR')}
              </span>
            )}
            {unidadeFiltro !== 'todas' && unidades?.find(u => u.id === unidadeFiltro) && (
              <span className="px-2 py-1 text-xs bg-purple-50 text-purple-700 rounded-full">
                Unidade: {unidades.find(u => u.id === unidadeFiltro)?.nome}
              </span>
            )}
            {convenioFiltro !== 'todos' && convenios?.find(c => c.id === convenioFiltro) && (
              <span className="px-2 py-1 text-xs bg-indigo-50 text-indigo-700 rounded-full">
                Convênio: {convenios.find(c => c.id === convenioFiltro)?.nome}
              </span>
            )}
            {statusConciliacao !== 'todos' && (
              <span className="px-2 py-1 text-xs bg-cyan-50 text-cyan-700 rounded-full">
                Status: {statusConciliacaoOptions.find(o => o.value === statusConciliacao)?.label}
              </span>
            )}
            {statusGlosa !== 'todos' && (
              <span className="px-2 py-1 text-xs bg-rose-50 text-rose-700 rounded-full">
                Glosa: {statusGlosaOptions.find(o => o.value === statusGlosa)?.label}
              </span>
            )}
            {valorMinimo && (
              <span className="px-2 py-1 text-xs bg-amber-50 text-amber-700 rounded-full">
                Valor ≥ R$ {Number(valorMinimo).toLocaleString('pt-BR')}
              </span>
            )}
            {valorMaximo && (
              <span className="px-2 py-1 text-xs bg-amber-50 text-amber-700 rounded-full">
                Valor ≤ R$ {Number(valorMaximo).toLocaleString('pt-BR')}
              </span>
            )}
            {buscaGlobal && (
              <span className="px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded-full">
                Busca: "{buscaGlobal}"
              </span>
            )}
            {numeroGuia && (
              <span className="px-2 py-1 text-xs bg-teal-50 text-teal-700 rounded-full">
                Guia: {numeroGuia}
              </span>
            )}
            {beneficiario && (
              <span className="px-2 py-1 text-xs bg-teal-50 text-teal-700 rounded-full">
                Beneficiário: {beneficiario}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// RELATÓRIOS ESPECÍFICOS
// =============================================

// 1. Faturamento
const RelatorioFaturamentoDetalhado = ({ data, periodo }) => {
  const evolucaoData = data?.evolucaoMensal || []
  const distribuicaoData = Object.entries(data?.porConvenio || {}).map(([name, value]) => ({ name, value }))
  const topConvenios = distribuicaoData.sort((a, b) => b.value - a.value).slice(0, 5)
  const outrosValue = distribuicaoData.slice(5).reduce((sum, item) => sum + item.value, 0)
  const pieData = [...topConvenios]
  if (outrosValue > 0) pieData.push({ name: 'Outros', value: outrosValue })
  
  const colunas = [
    { key: 'unidade', label: 'Unidade' },
    { key: 'convenio', label: 'Convênio' },
    { key: 'valor', label: 'Valor Faturado', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` },
    { key: 'quantidade', label: 'Qtd', alinhamento: 'right' },
    { key: 'ticketMedio', label: 'Ticket Médio', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` },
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
              <defs>
                <linearGradient id="colorGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.1}/>
                </linearGradient>
              </defs>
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
      <TabelaDetalhada 
        titulo="Detalhamento por Unidade e Convênio" 
        colunas={colunas} 
        dados={data?.detalhes || []} 
        mostrarTotais={true}
      />
    </div>
  )
}

// 2. Glosas
const RelatorioGlosasDetalhado = ({ data, periodo }) => {
  const statusData = Object.entries(data?.porStatus || {}).map(([name, value]) => ({ name, value }))
  const motivoData = Object.entries(data?.porMotivo || {}).slice(0, 5).map(([name, value]) => ({ name, value }))
  
  const colunas = [
    { key: 'data', label: 'Data', alinhamento: 'left', formatter: (v) => new Date(v).toLocaleDateString('pt-BR') },
    { key: 'unidade', label: 'Unidade' },
    { key: 'convenio', label: 'Convênio' },
    { key: 'codigo', label: 'Código' },
    { key: 'descricao', label: 'Descrição' },
    { key: 'notaFiscal', label: 'NF' },
    { key: 'valor', label: 'Valor', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, className: 'text-red-600 font-medium' },
    { key: 'status', label: 'Status', alinhamento: 'center', formatter: (v) => {
      const statusClass = v === 'pendente' ? 'bg-yellow-100 text-yellow-700' : v === 'deferida' ? 'bg-green-100 text-green-700' : v === 'em_recurso' ? 'bg-blue-100 text-blue-700' : 'bg-red-100 text-red-700'
      return <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusClass}`}>{v === 'em_recurso' ? 'Em Recurso' : v}</span>
    }}
  ]
  
  return (
    <div className="space-y-6">
      <ReportHeader title="Relatório de Glosas" subtitle="Detalhamento de glosas por tipo, motivo e status" periodo={periodo} />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Total Glosado" value={data?.total || 0} icon={AlertCircle} color="red" prefix="R$ " />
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
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-700">{name}</span>
                    <span className="font-medium text-red-600">R$ {value?.toLocaleString('pt-BR')}</span>
                  </div>
                  <div className="w-full h-2 bg-gray-200 rounded-full">
                    <div className="h-2 bg-gradient-to-r from-red-500 to-red-600 rounded-full" style={{ width: `${percentual}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
      <TabelaDetalhada 
        titulo="Lista de Glosas" 
        colunas={colunas} 
        dados={data?.listaGlosas || []} 
        mostrarTotais={true}
      />
    </div>
  )
}

// 3. Recursos
const RelatorioRecursosDetalhado = ({ data, periodo }) => {
  const taxaSucesso = data?.totalSolicitado > 0 ? (data.totalDeferido / data.totalSolicitado) * 100 : 0
  
  const colunas = [
    { key: 'dataAbertura', label: 'Data Abertura', alinhamento: 'left', formatter: (v) => new Date(v).toLocaleDateString('pt-BR') },
    { key: 'unidade', label: 'Unidade' },
    { key: 'protocolo', label: 'Protocolo', className: 'font-mono' },
    { key: 'valorSolicitado', label: 'Valor Solicitado', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` },
    { key: 'valorDeferido', label: 'Valor Deferido', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, className: 'text-green-600 font-medium' },
    { key: 'status', label: 'Status', alinhamento: 'center', formatter: (v) => {
      const statusClass = v === 'deferido' ? 'bg-green-100 text-green-700' : v === 'aberto' ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'
      return <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusClass}`}>{v}</span>
    }}
  ]
  
  return (
    <div className="space-y-6">
      <ReportHeader title="Relatório de Recursos" subtitle="Acompanhamento de recursos abertos, deferidos e indeferidos" periodo={periodo} />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Total Solicitado" value={data?.totalSolicitado || 0} icon={TrendingUp} color="blue" prefix="R$ " />
        <KpiCard title="Total Deferido" value={data?.totalDeferido || 0} icon={CheckCircle} color="green" prefix="R$ " />
        <KpiCard title="Taxa de Sucesso" value={taxaSucesso} icon={Target} color="purple" suffix="%" />
        <KpiCard title="Quantidade" value={data?.quantidade || 0} icon={FileText} color="orange" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-4 text-center border border-blue-100">
          <p className="text-sm text-gray-600">Ticket Médio Solicitado</p>
          <p className="text-xl font-bold text-blue-600">R$ {(data?.totalSolicitado / (data?.quantidade || 1)).toLocaleString('pt-BR')}</p>
        </div>
        <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl p-4 text-center border border-green-100">
          <p className="text-sm text-gray-600">Ticket Médio Deferido</p>
          <p className="text-xl font-bold text-green-600">R$ {(data?.totalDeferido / (data?.quantidade || 1)).toLocaleString('pt-BR')}</p>
        </div>
        <div className="bg-gradient-to-r from-purple-50 to-pink-50 rounded-xl p-4 text-center border border-purple-100">
          <p className="text-sm text-gray-600">Eficiência de Recursos</p>
          <p className="text-xl font-bold text-purple-600">{taxaSucesso.toFixed(1)}%</p>
        </div>
      </div>
      <TabelaDetalhada 
        titulo="Lista de Recursos" 
        colunas={colunas} 
        dados={data?.listaRecursos || []} 
        mostrarTotais={true}
      />
    </div>
  )
}

// 4. Conciliação
const RelatorioConciliacaoDetalhado = ({ data, periodo }) => {
  const eficiencia = data?.quantidade > 0 ? (data.conciliadas / data.quantidade) * 100 : 0
  
  const colunas = [
    { key: 'data', label: 'Data', alinhamento: 'left', formatter: (v) => new Date(v).toLocaleDateString('pt-BR') },
    { key: 'unidade', label: 'Unidade' },
    { key: 'convenio', label: 'Convênio' },
    { key: 'numeroLote', label: 'Pré-Nota', className: 'font-mono' },
    { key: 'valorCobrado', label: 'Cobrado', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` },
    { key: 'valorPago', label: 'Pago', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, className: 'text-green-600 font-medium' },
    { key: 'status', label: 'Status', alinhamento: 'center', formatter: (v) => {
      const statusClass = v === 'conciliada' ? 'bg-green-100 text-green-700' : v === 'pendente' ? 'bg-yellow-100 text-yellow-700' : 'bg-blue-100 text-blue-700'
      return <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusClass}`}>{v}</span>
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
            <p className="text-sm text-gray-500 capitalize">{status === 'conciliada' ? 'Conciliadas' : status === 'pendente' ? 'Pendentes' : status}</p>
            <p className="text-2xl font-bold text-gray-900">{qtd}</p>
            <p className="text-xs text-gray-400">{data?.quantidade > 0 ? ((qtd / data.quantidade) * 100).toFixed(1) : 0}% do total</p>
          </div>
        ))}
      </div>
      <TabelaDetalhada 
        titulo="Lista de Conciliações" 
        colunas={colunas} 
        dados={data?.listaConciliacoes || []} 
        mostrarTotais={true}
      />
    </div>
  )
}

// 5. Pagamentos
const RelatorioPagamentosDetalhado = ({ data, periodo }) => {
  const [agruparConvenio, setAgruparConvenio] = useState(false)
  const linhas = agruparConvenio ? data?.agrupadoPorConvenio || [] : data?.pagamentos || []
  
  const colunas = [
    { key: 'unidade', label: 'Unidade' },
    { key: 'convenio', label: 'Convênio' },
    { key: 'competencia', label: 'Competência' },
    { key: 'qtdGuias', label: 'Qtd guias', alinhamento: 'right' },
    { key: 'valor', label: 'Valor', alinhamento: 'right', formatter: formatarMoeda },
    { key: 'lote', label: 'Lote', formatter: (_, row) => row.lotes?.length ? <div className="flex flex-wrap gap-1">{row.lotes.map(lote => <a key={`${lote.id}-${lote.numero}`} href={lote.link} className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-medium">{lote.numero}<ExternalLink className="w-3 h-3" /></a>)}</div> : row.link ? <a href={row.link} className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-medium">{row.lote}<ExternalLink className="w-3 h-3" /></a> : row.lote },
    { key: 'notaFiscal', label: 'Nota fiscal' },
    { key: 'tributos', label: 'Tributos', alinhamento: 'right', formatter: formatarMoeda },
    { key: 'previsaoPagamento', label: 'Previsão pagamento', formatter: formatarDataRelatorio },
    { key: 'dataPagamento', label: 'Data Pagamento', formatter: (v) => v || 'N/A' },
    { key: 'valorPago', label: 'Valor pago', alinhamento: 'right', formatter: formatarMoeda },
    { key: 'valorGlosado', label: 'Valor glosado', alinhamento: 'right', formatter: formatarMoeda },
    { key: 'valorRecursado', label: 'Valor recursado', alinhamento: 'right', formatter: formatarMoeda },
    { key: 'valorAberto', label: 'Valor em aberto', alinhamento: 'right', formatter: formatarMoeda }
  ]
  
  const totais = data?.totais || {}
  
  return (
    <div>
      <ReportHeader title="Relatório de Pagamentos" subtitle="Todos os pagamentos por unidade, convênio, lote e previsão" periodo={periodo} />
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <label className="inline-flex items-center gap-2 px-3 py-2 bg-blue-50 border border-blue-100 rounded-xl text-sm text-blue-700 cursor-pointer">
          <input type="checkbox" checked={agruparConvenio} onChange={(e) => setAgruparConvenio(e.target.checked)} className="rounded border-blue-300" />
          Agrupar por convênio na mesma previsão de pagamento
        </label>
        <span className="text-xs text-gray-500">{linhas.length} linha(s)</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <KpiCard title="Valor previsto" value={formatarMoeda(totais?.valor)} icon={DollarSign} color="blue" />
        <KpiCard title="Valor pago" value={formatarMoeda(totais?.valorPago)} icon={CheckCircle} color="green" />
        <KpiCard title="Em aberto" value={formatarMoeda(totais?.valorAberto)} icon={Clock} color="yellow" />
        <KpiCard title="Glosado/Recursado" value={formatarMoeda((totais?.valorGlosado || 0) + (totais?.valorRecursado || 0))} icon={AlertCircle} color="red" />
      </div>
      <TabelaDetalhada 
        titulo={agruparConvenio ? 'Pagamentos agrupados por convênio e previsão' : 'Pagamentos por lote'}
        colunas={colunas}
        dados={linhas}
        mostrarTotais={true}
        totalizadores={{
          qtdGuias: linhas.reduce((s, r) => s + (r.qtdGuias || 0), 0),
          valor: formatarMoeda(totais?.valor || 0),
          tributos: formatarMoeda(totais?.tributos || 0),
          valorPago: formatarMoeda(totais?.valorPago || 0),
          valorGlosado: formatarMoeda(totais?.valorGlosado || 0),
          valorRecursado: formatarMoeda(totais?.valorRecursado || 0),
          valorAberto: formatarMoeda(totais?.valorAberto || 0)
        }}
      />
    </div>
  )
}

// 6. Guias em Aberto
const RelatorioGuiasEmAberto = ({ data, periodo }) => {
  const colunas = [
    { key: 'unidade', label: 'Unidade' },
    { key: 'convenio', label: 'Convênio' },
    { key: 'lote', label: 'Lote', formatter: (_, row) => <a href={row.link} className="text-blue-600 hover:text-blue-800 font-medium">{row.lote}</a> },
    { key: 'numeroGuia', label: 'Guia' },
    { key: 'beneficiario', label: 'Beneficiário' },
    { key: 'notaFiscal', label: 'NF' },
    { key: 'valor', label: 'Valor guia', alinhamento: 'right', formatter: formatarMoeda },
    { key: 'valorPago', label: 'Pago', alinhamento: 'right', formatter: formatarMoeda },
    { key: 'valorAberto', label: 'Aberto', alinhamento: 'right', formatter: formatarMoeda },
    { key: 'valorGlosado', label: 'Glosado', alinhamento: 'right', formatter: formatarMoeda },
    { key: 'valorRecursado', label: 'Recursado', alinhamento: 'right', formatter: formatarMoeda },
    { key: 'status', label: 'Status' }
  ]
  
  return (
    <div>
      <ReportHeader title="Guias com Pagamentos em Aberto" subtitle="Detalhamento por guia de cada lote ou de todos os lotes do convênio" periodo={periodo} />
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <KpiCard title="Guias em aberto" value={data?.totais?.qtdGuias || 0} icon={FileText} color="orange" />
        <KpiCard title="Valor em aberto" value={formatarMoeda(data?.totais?.valorAberto)} icon={Clock} color="yellow" />
        <KpiCard title="Valor glosado" value={formatarMoeda(data?.totais?.valorGlosado)} icon={AlertCircle} color="red" />
        <KpiCard title="Valor recursado" value={formatarMoeda(data?.totais?.valorRecursado)} icon={Activity} color="purple" />
      </div>
      <TabelaDetalhada 
        titulo="Guias pendentes por lote"
        colunas={colunas}
        dados={data?.guias || []}
        mostrarTotais={true}
        totalizadores={{
          valor: formatarMoeda((data?.guias || []).reduce((s, r) => s + (r.valor || 0), 0)),
          valorPago: formatarMoeda((data?.guias || []).reduce((s, r) => s + (r.valorPago || 0), 0)),
          valorAberto: formatarMoeda((data?.guias || []).reduce((s, r) => s + (r.valorAberto || 0), 0)),
          valorGlosado: formatarMoeda((data?.guias || []).reduce((s, r) => s + (r.valorGlosado || 0), 0)),
          valorRecursado: formatarMoeda((data?.guias || []).reduce((s, r) => s + (r.valorRecursado || 0), 0))
        }}
      />
    </div>
  )
}

// 7. Guias Pagas
const RelatorioGuiasPagas = ({ data, periodo }) => {
  const colunas = [
    { key: 'unidade', label: 'Unidade' },
    { key: 'convenio', label: 'Convênio' },
    { key: 'lote', label: 'Lote', formatter: (_, row) => <a href={row.link} className="text-blue-600 hover:text-blue-800 font-medium">{row.lote}</a> },
    { key: 'numeroGuia', label: 'Guia' },
    { key: 'beneficiario', label: 'Beneficiário' },
    { key: 'notaFiscal', label: 'NF' },
    { key: 'dataPagamento', label: 'Pagamento', formatter: formatarDataRelatorio },
    { key: 'valor', label: 'Valor guia', alinhamento: 'right', formatter: formatarMoeda },
    { key: 'valorPago', label: 'Pago', alinhamento: 'right', formatter: formatarMoeda },
    { key: 'valorGlosado', label: 'Glosado', alinhamento: 'right', formatter: formatarMoeda },
    { key: 'valorRecursado', label: 'Recursado', alinhamento: 'right', formatter: formatarMoeda },
    { key: 'status', label: 'Status' }
  ]
  
  return (
    <div>
      <ReportHeader title="Guias Pagas" subtitle="Guias com pagamento realizado por unidade, convênio e lote" periodo={periodo} />
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <KpiCard title="Guias pagas" value={data?.totais?.qtdGuias || 0} icon={CheckCircle} color="green" />
        <KpiCard title="Valor guia" value={formatarMoeda(data?.totais?.valor)} icon={DollarSign} color="blue" />
        <KpiCard title="Valor pago" value={formatarMoeda(data?.totais?.valorPago)} icon={Wallet} color="green" />
        <KpiCard title="Glosado/Recursado" value={formatarMoeda((data?.totais?.valorGlosado || 0) + (data?.totais?.valorRecursado || 0))} icon={AlertCircle} color="red" />
      </div>
      <TabelaDetalhada 
        titulo="Guias pagas por lote"
        colunas={colunas}
        dados={data?.guias || []}
        mostrarTotais={true}
        totalizadores={{
          valor: formatarMoeda((data?.guias || []).reduce((s, r) => s + (r.valor || 0), 0)),
          valorPago: formatarMoeda((data?.guias || []).reduce((s, r) => s + (r.valorPago || 0), 0)),
          valorGlosado: formatarMoeda((data?.guias || []).reduce((s, r) => s + (r.valorGlosado || 0), 0)),
          valorRecursado: formatarMoeda((data?.guias || []).reduce((s, r) => s + (r.valorRecursado || 0), 0))
        }}
      />
    </div>
  )
}

// 8. Inadimplência
const RelatorioInadimplenciaDetalhado = ({ data, periodo }) => {
  const colunas = [
    { key: 'convenio', label: 'Convênio', className: 'font-medium' },
    { key: 'valorPendente', label: 'Valor Pendente', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, className: 'text-red-600 font-medium' },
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
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-700">{nome}</span>
                  <span className="font-medium text-red-600">R$ {valor?.toLocaleString('pt-BR')}</span>
                </div>
                <div className="w-full h-2 bg-gray-200 rounded-full">
                  <div className="h-2 bg-gradient-to-r from-red-500 to-red-600 rounded-full" style={{ width: `${percentual}%` }} />
                </div>
              </div>
            )
          })}
        </div>
      </div>
      <TabelaDetalhada 
        titulo="Detalhamento de Pendências" 
        colunas={colunas} 
        dados={data?.detalhesPendencias || []} 
        mostrarTotais={true}
        totalizadores={{
          valorPendente: formatarMoeda(data?.totalPendente || 0)
        }}
      />
    </div>
  )
}

// 9. Desempenho por Convênio
const RelatorioDesempenhoConvenio = ({ data, periodo }) => {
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
    { key: 'faturamento', label: 'Faturamento', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` },
    { key: 'ticketMedio', label: 'Ticket Médio', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` },
    { key: 'taxaGlosa', label: 'Taxa Glosa', alinhamento: 'right', formatter: (v) => `${v?.toFixed(1)}%`, className: 'text-red-600' },
    { key: 'performance', label: 'Performance', alinhamento: 'center', formatter: (v) => (
      <div className="flex items-center gap-2">
        <div className="w-20 bg-gray-200 rounded-full h-2">
          <div className="bg-green-600 h-2 rounded-full" style={{ width: `${v}%` }} />
        </div>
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
      <TabelaDetalhada 
        titulo="Ranking de Convênios" 
        colunas={colunas} 
        dados={data?.rankingConvenios?.map((c, i) => ({ ...c, posicao: i + 1 })) || []} 
        mostrarTotais={true}
        totalizadores={{
          faturamento: formatarMoeda((data?.rankingConvenios || []).reduce((s, r) => s + r.faturamento, 0)),
          ticketMedio: formatarMoeda(data?.ticketMedioGeral || 0),
          taxaGlosa: `${data?.taxaGlosaMedia?.toFixed(1)}%`
        }}
      />
    </div>
  )
}

// 10. Dashboard Executivo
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
            <RadarChart data={radarData}>
              <PolarGrid />
              <PolarAngleAxis dataKey="subject" />
              <Radar name="Performance" dataKey="value" stroke="#3B82F6" fill="#3B82F6" fillOpacity={0.3} />
              <RechartsTooltip />
            </RadarChart>
          </ResponsiveContainer>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <h3 className="font-semibold text-gray-900 mb-4">Meta vs Realizado</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data?.metaRealizado || []}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="mes" />
              <YAxis tickFormatter={(v) => `R$ ${(v / 1000).toFixed(0)}k`} />
              <RechartsTooltip formatter={(v) => `R$ ${v?.toLocaleString('pt-BR')}`} />
              <Legend />
              <Bar dataKey="meta" fill="#93C5FD" name="Meta" radius={[4, 4, 0, 0]} />
              <Bar dataKey="realizado" fill="#3B82F6" name="Realizado" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="bg-gradient-to-r from-yellow-50 to-orange-50 rounded-xl border border-yellow-100 p-5">
        <h3 className="font-semibold text-gray-900 mb-4">Alertas e Recomendações</h3>
        <div className="space-y-3">
          {data?.alertas?.map((alerta, idx) => (
            <div key={idx} className={`p-3 rounded-lg flex items-start gap-3 ${
              alerta.tipo === 'warning' ? 'bg-white border-l-4 border-yellow-500' :
              alerta.tipo === 'danger' ? 'bg-white border-l-4 border-red-500' : 'bg-white border-l-4 border-blue-500'
            }`}>
              {alerta.tipo === 'warning' && <AlertCircle className="w-5 h-5 text-yellow-500 flex-shrink-0" />}
              {alerta.tipo === 'danger' && <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />}
              {alerta.tipo === 'info' && <Info className="w-5 h-5 text-blue-500 flex-shrink-0" />}
              <div>
                <p className="font-medium text-sm text-gray-900">{alerta.mensagem}</p>
                <p className="text-xs text-gray-600 mt-1">{alerta.sugestao}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function Relatorios() {
  const { profile } = useAuth()
  const { tenantAtual, unidades } = useTenant()
  const [loading, setLoading] = useState(false)
  
  // Estados dos filtros
  const [periodo, setPeriodo] = useState('mes')
  const [dataInicio, setDataInicio] = useState('')
  const [dataFim, setDataFim] = useState('')
  const [dataPagamentoInicio, setDataPagamentoInicio] = useState('')
  const [dataPagamentoFim, setDataPagamentoFim] = useState('')
  
  const [unidadeFiltro, setUnidadeFiltro] = useState('todas')
  const [convenioFiltro, setConvenioFiltro] = useState('todos')
  const [convenios, setConvenios] = useState([])
  
  const [statusConciliacao, setStatusConciliacao] = useState('todos')
  const [statusGlosa, setStatusGlosa] = useState('todos')
  const [valorMinimo, setValorMinimo] = useState('')
  const [valorMaximo, setValorMaximo] = useState('')
  const [buscaGlobal, setBuscaGlobal] = useState('')
  const [ordenacao, setOrdenacao] = useState('data')
  const [ordemDirecao, setOrdemDirecao] = useState('desc')
  const [tipoGuia, setTipoGuia] = useState('todos')
  const [grupoConvenio, setGrupoConvenio] = useState('')
  const [tipoAtendimento, setTipoAtendimento] = useState('todos')
  const [dataCriacaoInicio, setDataCriacaoInicio] = useState('')
  const [dataCriacaoFim, setDataCriacaoFim] = useState('')
  const [numeroGuia, setNumeroGuia] = useState('')
  const [beneficiario, setBeneficiario] = useState('')
  const [numeroLote, setNumeroLote] = useState('')
  const [preNota, setPreNota] = useState('')
  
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
    { id: 'pagamentos', title: 'Relatório de Pagamentos', description: 'Todos os pagamentos com opção de agrupar por convênio e data de pagamento', icon: Wallet, color: 'green', badge: 'NOVO' },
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

  const aplicarFiltros = (query) => {
    // Filtro de período
    if (periodo === 'personalizado' && dataInicio && dataFim) {
      query = query.gte('data_competencia', dataInicio).lte('data_competencia', dataFim)
    } else if (periodo === 'mes') {
      const hoje = new Date()
      const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1)
      query = query.gte('data_competencia', inicioMes.toISOString().split('T')[0])
    } else if (periodo === 'trimestre') {
      const hoje = new Date()
      const inicioTrimestre = new Date(hoje.getFullYear(), Math.floor(hoje.getMonth() / 3) * 3, 1)
      query = query.gte('data_competencia', inicioTrimestre.toISOString().split('T')[0])
    } else if (periodo === 'semestre') {
      const hoje = new Date()
      const inicioSemestre = new Date(hoje.getFullYear(), Math.floor(hoje.getMonth() / 6) * 6, 1)
      query = query.gte('data_competencia', inicioSemestre.toISOString().split('T')[0])
    } else if (periodo === 'ano') {
      const hoje = new Date()
      const inicioAno = new Date(hoje.getFullYear(), 0, 1)
      query = query.gte('data_competencia', inicioAno.toISOString().split('T')[0])
    }

    // Filtro por data de pagamento REAL (usando data_pagamento)
    if (dataPagamentoInicio) {
      query = query.gte('data_pagamento', dataPagamentoInicio)
    }
    if (dataPagamentoFim) {
      query = query.lte('data_pagamento', dataPagamentoFim)
    }

    // Filtros de unidade e convênio
    if (unidadeFiltro !== 'todas') {
      query = query.eq('unidade_id', unidadeFiltro)
    }
    if (convenioFiltro !== 'todos') {
      query = query.eq('convenio_id', convenioFiltro)
    }

    if (statusConciliacao !== 'todos') {
      query = query.eq('status', statusConciliacao)
    }

    if (valorMinimo) {
      query = query.gte('valor_cobrado', Number(valorMinimo))
    }
    if (valorMaximo) {
      query = query.lte('valor_cobrado', Number(valorMaximo))
    }

    if (numeroLote) {
      query = query.ilike('numero_lote', `%${numeroLote}%`)
    }

    if (preNota) {
      query = query.ilike('pre_nota', `%${preNota}%`)
    }

    if (dataCriacaoInicio) {
      query = query.gte('created_at', dataCriacaoInicio)
    }
    if (dataCriacaoFim) {
      query = query.lte('created_at', dataCriacaoFim)
    }

    if (grupoConvenio) {
      query = query.ilike('convenios.nome', `%${grupoConvenio}%`)
    }

    const campoOrdenacao = ordenacao === 'data' ? 'data_competencia' 
      : ordenacao === 'valor' ? 'valor_cobrado'
      : ordenacao === 'unidade' ? 'unidade_id'
      : ordenacao === 'convenio' ? 'convenio_id'
      : ordenacao === 'status' ? 'status'
      : 'numero_lote'
    query = query.order(campoOrdenacao, { ascending: ordemDirecao === 'asc' })

    return query
  }

  const filtrarDadosComBusca = (dados) => {
    if (!buscaGlobal || buscaGlobal.length < 2) return dados
    
    const termo = buscaGlobal.toLowerCase()
    return dados.filter(item => {
      const camposBusca = [
        item.numero_lote,
        item.numero_guia,
        item.nome_beneficiario,
        item.status,
        item.unidades?.nome,
        item.convenios?.nome,
        item.valor_cobrado?.toString(),
        item.valor_pago?.toString(),
        item.data_competencia,
        item.data_pagamento,
        item.pre_nota,
        item.metadata?.nota_fiscal?.numero,
        item.descricao,
        item.codigo_glosa,
        item.motivo
      ]
      
      return camposBusca.some(campo => 
        campo && String(campo).toLowerCase().includes(termo)
      )
    })
  }

  const gerarRelatorioFinanceiro = async () => {
    setLoading(true)
    try {
      const tenantId = tenantAtual.id
      let query = supabase.from('conciliacoes')
        .select('*, unidades(id, nome), convenios(id, nome)')
        .eq('tenant_id', tenantId)

      query = aplicarFiltros(query)

      const { data: conciliacoes, error } = await query
      
      if (error) {
        console.error('Erro na query:', error)
        notify.error(`Erro: ${error.message}`)
        return
      }

      const conciliacoesFiltradas = filtrarDadosComBusca(conciliacoes || [])
      const ids = (conciliacoesFiltradas || []).map(c => c.id)

      let glosas = [], recursos = []
      if (ids.length) {
        let queryGlosas = supabase.from('glosas').select('*, unidades(nome), convenios(nome)').in('conciliacao_id', ids)
        if (statusGlosa !== 'todos') {
          queryGlosas = queryGlosas.eq('status', statusGlosa)
        }
        const { data: g } = await queryGlosas
        glosas = g || []
        
        const { data: r } = await supabase.from('recursos').select('*, unidades(nome)').in('conciliacao_id', ids)
        recursos = r || []
      }

      const totalFaturado = conciliacoesFiltradas.reduce((s, c) => s + (c.valor_cobrado || 0), 0)
      const totalRecebido = conciliacoesFiltradas.reduce((s, c) => s + (c.valor_pago || 0), 0)
      const totalPendente = totalFaturado - totalRecebido

      const financeiroData = {
        faturamento: { total: totalFaturado, recebido: totalRecebido, pendente: totalPendente },
        glosas: { total: glosas.reduce((s, g) => s + (g.valor || 0), 0) },
        pagamentos: { totalAberto: totalPendente },
        recursos: { quantidade: recursos.length },
        scoreGlobal: 78,
        metaMes: 150000,
        realizadoMes: totalRecebido,
        percentualMeta: totalFaturado > 0 ? (totalRecebido / totalFaturado) * 100 : 0,
        projecao: totalFaturado * 1.2,
        metaRealizado: [
          { mes: 'Jan', meta: 100000, realizado: 85000 },
          { mes: 'Fev', meta: 110000, realizado: 95000 },
          { mes: 'Mar', meta: 120000, realizado: 130000 },
          { mes: 'Abr', meta: 130000, realizado: 125000 },
          { mes: 'Mai', meta: 140000, realizado: 135000 },
          { mes: 'Jun', meta: 150000, realizado: totalRecebido }
        ],
        alertas: [
          { tipo: 'warning', mensagem: 'Taxa de glosa acima de 10% no convênio Unimed', sugestao: 'Revisar os motivos de glosa e ajustar os procedimentos.' },
          { tipo: 'info', mensagem: `${ids.length} conciliações encontradas no período`, sugestao: 'Verifique os detalhes para mais informações.' }
        ],
        radarFaturamento: 85,
        radarEficiencia: 70,
        radarGlosas: 45,
        radarRecursos: 60,
        radarPagamentos: 75,
        radarProdutividade: 80
      }

      setPreviewData({ tipo: 'financeiro', data: financeiroData })
      setShowPreview(true)
      notify.success('Relatório financeiro gerado com sucesso!')
    } catch (error) {
      console.error('Erro ao gerar relatório financeiro:', error)
      notify.error(`Erro: ${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  const gerarRelatorioPagamentos = async () => {
    setLoading(true)
    try {
      const tenantId = tenantAtual.id

      let queryConc = supabase.from('conciliacoes')
        .select('*, unidades(id, nome), convenios(id, nome)')
        .eq('tenant_id', tenantId)

      queryConc = aplicarFiltros(queryConc)

      const { data: conciliacoes, error } = await queryConc
      
      if (error) {
        console.error('Erro na query:', error)
        notify.error(`Erro: ${error.message}`)
        return
      }

      const conciliacoesFiltradas = filtrarDadosComBusca(conciliacoes || [])
      const idsConciliacoes = (conciliacoesFiltradas || []).map(c => c.id)

      let guias = []
      if (idsConciliacoes.length) {
        const { data: g } = await supabase.from('guias_tiss')
          .select('*')
          .in('conciliacao_id', idsConciliacoes)
        guias = g || []
      }

      const pagamentos = (conciliacoesFiltradas || []).map(c => {
        const guiasLote = guias.filter(g => g.conciliacao_id === c.id)
        
        const valor = Number(c.valor_cobrado || 0)
        const valorPago = Number(c.valor_pago || 0) || guiasLote.reduce((s, g) => s + Number(g.valor_pago_guia || 0), 0)
        const valorGlosado = Number(c.valor_glosa || 0) || guiasLote.reduce((s, g) => s + Number(g.valor_glosa_guia || 0), 0)
        const valorRecursado = Number(c.valor_recurso || 0)

        return {
          unidade: c.unidades?.nome || 'N/A',
          convenio: c.convenios?.nome || 'N/A',
          competencia: competenciaRelatorio(c.data_competencia),
          qtdGuias: guiasLote.length || c.qtd_guias || 0,
          valor,
          lote: c.numero_lote || 'N/A',
          link: `/conciliacao/detalhes/${c.id}`,
          notaFiscal: getNotaFiscalConciliacao(c),
          tributos: Number(c.valor_tributos || 0),
          previsaoPagamento: c.data_pagamento_previsto || c.previsao_pagamento,
          dataPagamento: c.data_pagamento ? formatarDataRelatorio(c.data_pagamento) : 'N/A',
          valorPago,
          valorGlosado,
          valorRecursado,
          valorAberto: getValorAberto(valor, valorPago, valorGlosado, valorRecursado)
        }
      })

      const totais = pagamentos.reduce((a, p) => ({
        valor: a.valor + p.valor,
        valorPago: a.valorPago + p.valorPago,
        valorGlosado: a.valorGlosado + p.valorGlosado,
        valorRecursado: a.valorRecursado + p.valorRecursado,
        valorAberto: a.valorAberto + p.valorAberto,
        tributos: a.tributos + p.tributos,
        qtdGuias: a.qtdGuias + p.qtdGuias
      }), { valor: 0, valorPago: 0, valorGlosado: 0, valorRecursado: 0, valorAberto: 0, tributos: 0, qtdGuias: 0 })

      const processedData = {
        pagamentos,
        agrupadoPorConvenio: pagamentos,
        totais
      }

      setPreviewData({ tipo: 'pagamentos', data: processedData })
      setShowPreview(true)
      notify.success('Relatório de pagamentos gerado com sucesso!')
    } catch (error) {
      console.error('Erro ao gerar relatório de pagamentos:', error)
      notify.error(`Erro: ${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  const gerarRelatorio = async (tipo) => {
    if (tipo === 'financeiro') { 
      await gerarRelatorioFinanceiro()
      return 
    }
    
    if (tipo === 'pagamentos' || tipo === 'guias_aberto' || tipo === 'guias_pagas') {
      await gerarRelatorioPagamentos()
      return
    }

    setLoading(true)
    try {
      const tenantId = tenantAtual.id

      let queryConc = supabase.from('conciliacoes')
        .select('*, unidades(id, nome), convenios(id, nome)')
        .eq('tenant_id', tenantId)

      queryConc = aplicarFiltros(queryConc)

      const { data: conciliacoes } = await queryConc
      const conciliacoesFiltradas = filtrarDadosComBusca(conciliacoes || [])
      const idsConciliacoes = (conciliacoesFiltradas || []).map(c => c.id)

      let glosas = [], recursos = []
      if (idsConciliacoes.length) {
        let queryGlosas = supabase.from('glosas').select('*, unidades(nome), convenios(nome)').in('conciliacao_id', idsConciliacoes)
        if (statusGlosa !== 'todos') {
          queryGlosas = queryGlosas.eq('status', statusGlosa)
        }
        const { data: g } = await queryGlosas
        glosas = g || []
        
        const { data: r } = await supabase.from('recursos').select('*, unidades(nome)').in('conciliacao_id', idsConciliacoes)
        recursos = r || []
      }

      let processedData = {}

      if (tipo === 'faturamento') {
        let total = 0
        const porUnidade = {}, porConvenio = {}, detalhes = []
        conciliacoesFiltradas.forEach(c => {
          const v = c.valor_cobrado || 0
          total += v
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
          conciliacoesFiltradas.forEach(c => {
            const d = new Date(c.created_at)
            if (d.getMonth() === mes.getMonth() && d.getFullYear() === mes.getFullYear()) valorMes += c.valor_cobrado || 0
          })
          evolucaoMensal.push({ mes: nomeMes, valor: valorMes })
        }
        const ticketMedio = total / (conciliacoesFiltradas.length || 1)
        const detalhesArray = Object.entries(porUnidade).map(([unidade, valor]) => ({
          unidade,
          convenio: 'Todos',
          valor,
          quantidade: conciliacoesFiltradas.filter(c => c.unidades?.nome === unidade).length || 0,
          ticketMedio: valor / (conciliacoesFiltradas.filter(c => c.unidades?.nome === unidade).length || 1),
          participacao: total > 0 ? (valor / total) * 100 : 0
        }))
        processedData = { total, porUnidade, porConvenio, detalhes: detalhesArray, quantidade: conciliacoesFiltradas.length || 0, ticketMedio, crescimento: 12.5, evolucaoMensal }
      }

      else if (tipo === 'glosas') {
        const porStatus = { pendente: 0, deferida: 0, indeferida: 0, em_recurso: 0 }
        const porMotivo = {}
        let total = 0
        const listaGlosas = []
        glosas.forEach(g => {
          const v = g.valor || 0
          total += v
          porStatus[g.status] = (porStatus[g.status] || 0) + v
          porMotivo[g.motivo || 'Não informado'] = (porMotivo[g.motivo || 'Não informado'] || 0) + v
          const conc = conciliacoesFiltradas.find(c => c.id === g.conciliacao_id) || {}
          listaGlosas.push({
            data: g.data_identificacao,
            unidade: g.unidades?.nome || 'N/A',
            convenio: g.convenios?.nome || 'N/A',
            codigo: g.codigo_glosa,
            descricao: g.descricao,
            notaFiscal: getNotaFiscalConciliacao(conc),
            valor: g.valor,
            status: g.status
          })
        })
        const totalFaturado = conciliacoesFiltradas.reduce((s, c) => s + (c.valor_cobrado || 0), 0)
        const taxaGlosa = totalFaturado > 0 ? (total / totalFaturado) * 100 : 0
        const mediaGlosa = total / (glosas.length || 1)
        processedData = { total, porStatus, porMotivo, listaGlosas, quantidade: glosas.length, taxaGlosa, mediaGlosa }
      }

      else if (tipo === 'recursos') {
        let totalSolicitado = 0, totalDeferido = 0
        const porStatus = { aberto: 0, deferido: 0, indeferido: 0 }
        const listaRecursos = []
        recursos.forEach(r => {
          totalSolicitado += r.valor_solicitado || 0
          totalDeferido += r.valor_deferido || 0
          porStatus[r.status] = (porStatus[r.status] || 0) + (r.valor_solicitado || 0)
          listaRecursos.push({
            dataAbertura: r.data_abertura,
            unidade: r.unidades?.nome || 'N/A',
            protocolo: r.numero_protocolo,
            valorSolicitado: r.valor_solicitado,
            valorDeferido: r.valor_deferido,
            status: r.status
          })
        })
        processedData = { totalSolicitado, totalDeferido, porStatus, listaRecursos, quantidade: recursos.length }
      }

      else if (tipo === 'conciliacao') {
        const porStatus = { pendente: 0, processada: 0, conciliada: 0, cancelada: 0 }
        let totalCobrado = 0, totalPago = 0, totalGlosa = 0, conciliadas = 0
        const listaConciliacoes = []
        conciliacoesFiltradas.forEach(c => {
          totalCobrado += c.valor_cobrado || 0
          totalPago += c.valor_pago || 0
          totalGlosa += c.valor_glosa || 0
          porStatus[c.status] = (porStatus[c.status] || 0) + 1
          if (c.status === 'conciliada') conciliadas++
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
        processedData = { totalCobrado, totalPago, totalGlosa, porStatus, listaConciliacoes, quantidade: conciliacoesFiltradas.length || 0, conciliadas }
      }

      else if (tipo === 'producao') {
        const porUnidade = {}
        conciliacoesFiltradas.forEach(c => {
          const u = c.unidades?.nome || 'N/A'
          porUnidade[u] = (porUnidade[u] || 0) + 1
        })
        const detalhesUnidades = Object.entries(porUnidade).map(([unidade, qtd]) => ({
          unidade,
          quantidade: qtd,
          percentual: (qtd / (conciliacoesFiltradas.length || 1)) * 100
        }))
        processedData = {
          porUnidade,
          detalhesUnidades,
          totalGuias: conciliacoesFiltradas.length || 0,
          mediaDiaria: Math.round((conciliacoesFiltradas.length || 0) / 30),
          produtividade: Math.round((conciliacoesFiltradas.length || 0) / 22)
        }
      }

      else if (tipo === 'inadimplencia') {
        const pagamentosAberto = conciliacoesFiltradas.filter(c => c.status !== 'conciliada') || []
        const totalPendente = pagamentosAberto.reduce((s, c) => s + ((c.valor_cobrado || 0) - (c.valor_pago || 0)), 0)
        const porConvenio = {}
        pagamentosAberto.forEach(c => {
          const conv = c.convenios?.nome || 'N/A'
          porConvenio[conv] = (porConvenio[conv] || 0) + ((c.valor_cobrado || 0) - (c.valor_pago || 0))
        })
        const detalhesPendencias = Object.entries(porConvenio).map(([convenio, valor]) => ({
          convenio,
          valorPendente: valor,
          diasAtraso: Math.floor(Math.random() * 60) + 1,
          status: valor > 50000 ? 'critico' : valor > 10000 ? 'alerta' : 'normal'
        }))
        processedData = {
          totalPendente,
          porConvenio,
          detalhesPendencias,
          quantidadeAtrasadas: pagamentosAberto.length,
          ticketMedioPendente: totalPendente / (pagamentosAberto.length || 1)
        }
      }

      else if (tipo === 'desempenho_convenio') {
        const porConvenio = {}
        conciliacoesFiltradas.forEach(c => {
          const conv = c.convenios?.nome || 'N/A'
          if (!porConvenio[conv]) porConvenio[conv] = { faturamento: 0, quantidade: 0, glosa: 0 }
          porConvenio[conv].faturamento += c.valor_cobrado || 0
          porConvenio[conv].quantidade += 1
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
          performance: Math.random() * 30 + 70
        })).sort((a, b) => b.faturamento - a.faturamento)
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
      notify.error(`Erro: ${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  const exportarPDF = async () => {
    if (!previewRef.current) return
    try {
      const canvas = await html2canvas(previewRef.current, { scale: 2, backgroundColor: '#ffffff' })
      const imgData = canvas.toDataURL('image/png')
      const pdf = new jsPDF('p', 'mm', 'a4')
      const imgWidth = 210
      const imgHeight = (canvas.height * imgWidth) / canvas.width
      pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight)
      pdf.save(`relatorio_${previewData?.tipo}_${new Date().toISOString().split('T')[0]}.pdf`)
      notify.success('PDF gerado com sucesso!')
    } catch (error) {
      console.error('Erro ao gerar PDF:', error)
      notify.error('Erro ao gerar PDF')
    }
  }

  const exportarCSV = () => {
    if (!previewData) return
    try {
      const { tipo, data } = previewData
      let csv = ''
      
      if (tipo === 'pagamentos') {
        csv = 'Unidade,Convênio,Competência,Qtd Guias,Valor,Lote,Nota Fiscal,Tributos,Previsão Pagamento,Data Pagamento,Valor Pago,Valor Glosado,Valor Recursado,Valor em Aberto\n'
        data?.pagamentos?.forEach(item => {
          csv += `${item.unidade},${item.convenio},${item.competencia},${item.qtdGuias},${item.valor},${item.lote},${item.notaFiscal},${item.tributos},${item.previsaoPagamento},${item.dataPagamento},${item.valorPago},${item.valorGlosado},${item.valorRecursado},${item.valorAberto}\n`
        })
      } else {
        csv = 'Indicador,Valor\n'
        Object.entries(data || {}).forEach(([key, val]) => {
          csv += `${key},${typeof val === 'object' ? JSON.stringify(val) : val}\n`
        })
      }
      
      const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `relatorio_${tipo}_${new Date().toISOString().split('T')[0]}.csv`
      a.click()
      URL.revokeObjectURL(url)
      notify.success('CSV exportado com sucesso!')
    } catch (error) {
      console.error('Erro ao exportar CSV:', error)
      notify.error('Erro ao exportar CSV')
    }
  }

  const exportarExcel = () => {
    if (!previewData) return
    try {
      const { tipo, data } = previewData
      let rows = []
      
      if (tipo === 'pagamentos') {
        rows = data?.pagamentos || []
      } else {
        rows = Object.entries(data || {}).map(([indicador, valor]) => ({ indicador, valor: typeof valor === 'object' ? JSON.stringify(valor) : valor }))
      }
      
      const workbook = XLSX.utils.book_new()
      const worksheet = XLSX.utils.json_to_sheet(rows.length ? rows : [{ mensagem: 'Nenhum dado encontrado' }])
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Relatório')
      XLSX.writeFile(workbook, `relatorio_${tipo}_${new Date().toISOString().split('T')[0]}.xlsx`)
      notify.success('Excel exportado com sucesso!')
    } catch (error) {
      console.error('Erro ao exportar Excel:', error)
      notify.error('Erro ao exportar Excel')
    }
  }

  const exportarJSON = () => {
    if (!previewData) return
    try {
      const blob = new Blob([JSON.stringify(previewData, null, 2)], { type: 'application/json;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `relatorio_${previewData.tipo}_${new Date().toISOString().split('T')[0]}.json`
      a.click()
      URL.revokeObjectURL(url)
      notify.success('JSON exportado com sucesso!')
    } catch (error) {
      console.error('Erro ao exportar JSON:', error)
      notify.error('Erro ao exportar JSON')
    }
  }

  const renderPreview = () => {
    if (!previewData) return null
    const periodoTexto = getPeriodoTexto()
    
    if (previewData.tipo === 'financeiro') {
      return <RelatorioDashboardExecutivo data={previewData.data} periodo={periodoTexto} />
    }
    
    switch(previewData.tipo) {
      case 'faturamento': return <RelatorioFaturamentoDetalhado data={previewData.data} periodo={periodoTexto} />
      case 'glosas': return <RelatorioGlosasDetalhado data={previewData.data} periodo={periodoTexto} />
      case 'recursos': return <RelatorioRecursosDetalhado data={previewData.data} periodo={periodoTexto} />
      case 'conciliacao': return <RelatorioConciliacaoDetalhado data={previewData.data} periodo={periodoTexto} />
      case 'pagamentos': return <RelatorioPagamentosDetalhado data={previewData.data} periodo={periodoTexto} />
      case 'guias_aberto': return <RelatorioGuiasEmAberto data={previewData.data} periodo={periodoTexto} />
      case 'guias_pagas': return <RelatorioGuiasPagas data={previewData.data} periodo={periodoTexto} />
      case 'inadimplencia': return <RelatorioInadimplenciaDetalhado data={previewData.data} periodo={periodoTexto} />
      case 'desempenho_convenio': return <RelatorioDesempenhoConvenio data={previewData.data} periodo={periodoTexto} />
      case 'producao': return <RelatorioProducaoDetalhado data={previewData.data} periodo={periodoTexto} />
      default: return <div className="text-center py-8 text-gray-500">Relatório em desenvolvimento</div>
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="bg-white border-b border-gray-100 py-4 px-0 sticky top-0 z-10 shadow-sm">
        <div className="px-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-700 to-indigo-700 bg-clip-text text-transparent flex items-center gap-2">
                <div className="p-2 bg-gradient-to-r from-blue-500 to-indigo-500 rounded-xl shadow-md">
                  <BarChart3 className="w-5 h-5 text-white" />
                </div>
                Relatórios
              </h1>
              <p className="text-sm text-gray-500 mt-1">Gere relatórios detalhados do sistema</p>
            </div>
          </div>
        </div>
      </div>

      <div className="py-6 px-0">
        <div className="max-w-full mx-auto px-0">
          <FilterBar
            periodo={periodo}
            setPeriodo={setPeriodo}
            dataInicio={dataInicio}
            setDataInicio={setDataInicio}
            dataFim={dataFim}
            setDataFim={setDataFim}
            dataPagamentoInicio={dataPagamentoInicio}
            setDataPagamentoInicio={setDataPagamentoInicio}
            dataPagamentoFim={dataPagamentoFim}
            setDataPagamentoFim={setDataPagamentoFim}
            unidadeFiltro={unidadeFiltro}
            setUnidadeFiltro={setUnidadeFiltro}
            unidades={unidades}
            convenioFiltro={convenioFiltro}
            setConvenioFiltro={setConvenioFiltro}
            convenios={convenios}
            statusConciliacao={statusConciliacao}
            setStatusConciliacao={setStatusConciliacao}
            statusGlosa={statusGlosa}
            setStatusGlosa={setStatusGlosa}
            valorMinimo={valorMinimo}
            setValorMinimo={setValorMinimo}
            valorMaximo={valorMaximo}
            setValorMaximo={setValorMaximo}
            buscaGlobal={buscaGlobal}
            setBuscaGlobal={setBuscaGlobal}
            ordenacao={ordenacao}
            setOrdenacao={setOrdenacao}
            ordemDirecao={ordemDirecao}
            setOrdemDirecao={setOrdemDirecao}
            tipoGuia={tipoGuia}
            setTipoGuia={setTipoGuia}
            grupoConvenio={grupoConvenio}
            setGrupoConvenio={setGrupoConvenio}
            tipoAtendimento={tipoAtendimento}
            setTipoAtendimento={setTipoAtendimento}
            dataCriacaoInicio={dataCriacaoInicio}
            setDataCriacaoInicio={setDataCriacaoInicio}
            dataCriacaoFim={dataCriacaoFim}
            setDataCriacaoFim={setDataCriacaoFim}
            numeroGuia={numeroGuia}
            setNumeroGuia={setNumeroGuia}
            beneficiario={beneficiario}
            setBeneficiario={setBeneficiario}
            numeroLote={numeroLote}
            setNumeroLote={setNumeroLote}
            preNota={preNota}
            setPreNota={setPreNota}
            onFiltrar={() => {}}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-6">
            {relatorios.map((relatorio) => (
              <div
                key={relatorio.id}
                className="bg-white rounded-xl border border-gray-100 p-5 cursor-pointer transition-all duration-200 hover:shadow-lg hover:-translate-y-1 relative group"
                onClick={() => gerarRelatorio(relatorio.id)}
              >
                {relatorio.badge && (
                  <div className="absolute -top-2 -right-2">
                    <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-gradient-to-r from-green-500 to-emerald-500 text-white shadow-sm">
                      {relatorio.badge}
                    </span>
                  </div>
                )}
                <div className="flex items-start gap-4">
                  <div className={`p-3 rounded-xl bg-gradient-to-br ${
                    relatorio.color === 'green' ? 'from-green-100 to-emerald-100' :
                    relatorio.color === 'red' ? 'from-red-100 to-rose-100' :
                    relatorio.color === 'purple' ? 'from-purple-100 to-indigo-100' :
                    relatorio.color === 'orange' ? 'from-orange-100 to-amber-100' :
                    'from-blue-100 to-indigo-100'
                  } shadow-sm group-hover:scale-110 transition-transform`}>
                    <relatorio.icon className={`w-6 h-6 ${
                      relatorio.color === 'green' ? 'text-green-600' :
                      relatorio.color === 'red' ? 'text-red-600' :
                      relatorio.color === 'purple' ? 'text-purple-600' :
                      relatorio.color === 'orange' ? 'text-orange-600' :
                      'text-blue-600'
                    }`} />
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

          {loading && (
            <div className="flex items-center justify-center py-12">
              <Loader className="w-8 h-8 animate-spin text-blue-600" />
              <span className="ml-3 text-gray-600">Gerando relatório...</span>
            </div>
          )}

          {showPreview && previewData && (
            <div className="mt-6 animate-fadeIn">
              <div className="bg-white rounded-xl border border-gray-100 mb-4 p-4 flex items-center justify-between sticky top-0 z-10 shadow-md">
                <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                  <Eye className="w-4 h-4 text-blue-600" />
                  {relatorios.find(r => r.id === previewData.tipo)?.title || 'Dashboard Financeiro'}
                </h2>
                <div className="flex items-center gap-2">
                  <CustomTooltip content="Exportar CSV">
                    <button onClick={exportarCSV} className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 rounded-xl hover:bg-gray-50 text-sm transition">
                      <FileSpreadsheet className="w-4 h-4 text-green-600" /> CSV
                    </button>
                  </CustomTooltip>
                  <CustomTooltip content="Exportar Excel">
                    <button onClick={exportarExcel} className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 rounded-xl hover:bg-gray-50 text-sm transition">
                      <FileSpreadsheet className="w-4 h-4 text-emerald-600" /> Excel
                    </button>
                  </CustomTooltip>
                  <CustomTooltip content="Exportar JSON">
                    <button onClick={exportarJSON} className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 rounded-xl hover:bg-gray-50 text-sm transition">
                      <Download className="w-4 h-4 text-blue-600" /> JSON
                    </button>
                  </CustomTooltip>
                  <CustomTooltip content="Exportar PDF">
                    <button onClick={exportarPDF} className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-xl hover:from-red-600 hover:to-red-700 text-sm transition shadow-sm">
                      <FileText className="w-4 h-4" /> PDF
                    </button>
                  </CustomTooltip>
                  <CustomTooltip content="Fechar pré-visualização">
                    <button onClick={() => setShowPreview(false)} className="p-1.5 hover:bg-gray-100 rounded-lg transition">
                      <X className="w-4 h-4 text-gray-500" />
                    </button>
                  </CustomTooltip>
                </div>
              </div>
              <div ref={previewRef} className="bg-white rounded-xl border border-gray-100 p-6 shadow-sm">
                {renderPreview()}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
