// =============================================
// RELATORIOS.jsx - VERSÃO COMPLETA CORRIGIDA
// (Todas as funções definidas antes de serem usadas)
// =============================================

import { useState, useEffect, useRef, useMemo } from 'react'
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
  Hash, FileCheck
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
  const notaFiscal = conciliacao?.metadata?.nota_fiscal || 
                    conciliacao?.nota_fiscal ||
                    conciliacao?.nota_fiscal_numero ||
                    conciliacao?.numero_nota_fiscal
  
  if (!notaFiscal) return 'N/A'
  
  if (typeof notaFiscal === 'string') {
    return notaFiscal.trim() || 'N/A'
  }
  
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

// =============================================
// FUNÇÃO PARA EXTRAIR PROTOCOLO DO LOTE
// =============================================
const getProtocoloLote = (conciliacao) => {
  const protocolo = conciliacao?.protocolo ||
                   conciliacao?.metadata?.protocolo ||
                   conciliacao?.metadata?.protocolos?.[0]?.numero ||
                   conciliacao?.numero_protocolo
  
  if (protocolo) {
    return String(protocolo).trim()
  }
  
  if (conciliacao?.metadata?.xml_processado?.numero_protocolo) {
    return String(conciliacao.metadata.xml_processado.numero_protocolo).trim()
  }
  
  if (conciliacao?.metadata?.protocolos && Array.isArray(conciliacao.metadata.protocolos)) {
    const protocolosValidos = conciliacao.metadata.protocolos
      .filter(p => p.numero)
      .map(p => p.numero)
    
    if (protocolosValidos.length > 0) {
      return protocolosValidos.join(', ')
    }
  }
  
  return 'N/A'
}

const getValorAberto = (valor, pago, glosa = 0, recurso = 0) => Math.max(0, (Number(valor) || 0) - (Number(pago) || 0) - (Number(glosa) || 0) - (Number(recurso) || 0))
const juntarValoresUnicos = (valores) => [...new Set((valores || []).filter(Boolean).filter(valor => valor !== 'N/A'))].join(', ') || 'N/A'

// =============================================
// FUNÇÃO DEFINITIVA PARA BUSCAR GUIAS
// =============================================
const buscarGuiasParaRelatorio = async (conciliacoes) => {
  if (!conciliacoes || conciliacoes.length === 0) {
    console.log('⚠️ Nenhuma conciliação fornecida')
    return {}
  }

  console.log('🔍 ===== INICIANDO BUSCA DE GUIAS =====')
  console.log(`📊 Total de conciliações: ${conciliacoes.length}`)

  const idsConciliacoes = conciliacoes.map(c => c.id)
  console.log('📋 IDs das conciliações:', idsConciliacoes)

  // BUSCA PRINCIPAL: POR conciliacao_id
  console.log('🔍 Buscando guias por conciliacao_id...')
  
  const { data: guias, error } = await supabase
    .from('guias_tiss')
    .select('*')
    .in('conciliacao_id', idsConciliacoes)

  if (error) {
    console.error('❌ Erro na busca:', error)
    return {}
  }

  console.log(`✅ Total de guias encontradas: ${guias?.length || 0}`)

  // VERIFICAÇÃO ESPECÍFICA PARA O LOTE 382
  const lote382 = conciliacoes.find(c => c.numero_lote === 'AMB/382' || c.numero_lote === '382')
  if (lote382) {
    const guiasDoLote = guias?.filter(g => g.conciliacao_id === lote382.id) || []
    console.log(`🔍 LOTE 382: ${guiasDoLote.length} guias encontradas`)
    
    if (guiasDoLote.length > 0) {
      console.log('📋 Guias do lote 382:', guiasDoLote.map(g => ({
        id: g.id,
        numero_guia: g.numero_guia_prestador,
        valor: g.valor_informado_guia,
        numero_lote: g.numero_lote
      })))
    } else {
      console.log('⚠️ NENHUMA GUIA ENCONTRADA PARA O LOTE 382!')
      
      // BUSCA ALTERNATIVA: Por numero_lote
      console.log('🔍 Tentando busca alternativa por numero_lote...')
      const { data: guiasPorLote } = await supabase
        .from('guias_tiss')
        .select('*')
        .eq('numero_lote', '382')
      
      console.log(`✅ Guias com numero_lote=382: ${guiasPorLote?.length || 0}`)
      
      if (guiasPorLote && guiasPorLote.length > 0) {
        console.log('📋 Guias com numero_lote=382:', guiasPorLote.map(g => ({
          id: g.id,
          numero_guia: g.numero_guia_prestador,
          valor: g.valor_informado_guia,
          conciliacao_id: g.conciliacao_id,
          numero_lote: g.numero_lote
        })))
        
        const guiasSemId = guiasPorLote.filter(g => !g.conciliacao_id)
        if (guiasSemId.length > 0) {
          console.log(`🔄 Atualizando ${guiasSemId.length} guias sem conciliacao_id...`)
          const { error: updateError } = await supabase
            .from('guias_tiss')
            .update({ conciliacao_id: lote382.id })
            .eq('numero_lote', '382')
            .is('conciliacao_id', null)
          
          if (updateError) {
            console.error('❌ Erro ao atualizar:', updateError)
          } else {
            console.log('✅ conciliacao_id atualizado com sucesso!')
            
            const { data: guiasAtualizadas } = await supabase
              .from('guias_tiss')
              .select('*')
              .eq('conciliacao_id', lote382.id)
            
            console.log(`✅ Após atualização: ${guiasAtualizadas?.length || 0} guias`)
            return guiasAtualizadas?.reduce((acc, g) => {
              if (!acc[g.conciliacao_id]) acc[g.conciliacao_id] = []
              acc[g.conciliacao_id].push(g)
              return acc
            }, {})
          }
        }
      }
    }
  }

  // Agrupar por conciliacao_id
  const guiasPorConciliacao = (guias || []).reduce((acc, guia) => {
    const id = guia.conciliacao_id
    if (!id) {
      console.warn('⚠️ Guia sem conciliacao_id:', guia)
      return acc
    }
    if (!acc[id]) acc[id] = []
    acc[id].push(guia)
    return acc
  }, {})

  console.log('📊 Guias agrupadas:')
  Object.keys(guiasPorConciliacao).forEach(id => {
    console.log(`  - ${id}: ${guiasPorConciliacao[id].length} guias`)
  })

  return guiasPorConciliacao
}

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
// TABELA DETALHADA COM TOTAIS DINÂMICOS
// =============================================
const TabelaDetalhada = ({ titulo, colunas, dados, totalizadores, onFiltroChange }) => {
  const [ordenacao, setOrdenacao] = useState({ key: null, direction: 'asc' })
  const [pesquisa, setPesquisa] = useState('')
  const [filtrosColuna, setFiltrosColuna] = useState({})
  const [filtroAtivo, setFiltroAtivo] = useState(null)
  const [valoresUnicos, setValoresUnicos] = useState({})
  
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
      filtrados = filtrados.filter(row => 
        colunas.some(col => 
          normalizarValorRelatorio(row[col.key]).toLowerCase().includes(termoPesquisa)
        )
      )
    }
    Object.entries(filtrosColuna).forEach(([key, valorFiltro]) => {
      if (valorFiltro && valorFiltro !== 'todos') {
        filtrados = filtrados.filter(row => {
          const valorRow = normalizarValorRelatorio(row[key])
          return valorRow === valorFiltro
        })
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

  const alternarOrdenacao = (key) => {
    setOrdenacao(prev => prev.key === key ? { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' } : { key, direction: 'asc' })
  }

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

  const limparTodosFiltros = () => {
    setFiltrosColuna({})
    setPesquisa('')
    setFiltroAtivo(null)
  }

  const temFiltroAtivo = Object.keys(filtrosColuna).some(k => filtrosColuna[k] && filtrosColuna[k] !== 'todos') || termoPesquisa

  return (
    <div className="bg-white rounded-xl border border-gray-100 overflow-hidden shadow-sm mt-6">
      <div className="px-5 py-4 border-b bg-gradient-to-r from-gray-50 to-white">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <FileText className="w-4 h-4 text-blue-600" />
            {titulo}
            <span className="text-xs font-normal text-gray-400 ml-2">
              ({dadosOrdenados.length} {dadosOrdenados.length === 1 ? 'registro' : 'registros'})
            </span>
          </h3>
          <div className="flex items-center gap-2">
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
            {temFiltroAtivo && (
              <button
                onClick={limparTodosFiltros}
                className="px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-xl transition"
              >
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
                <button onClick={() => aplicarFiltroColuna(key, 'todos')} className="hover:text-red-600">
                  <X className="w-3 h-3" />
                </button>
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
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              {colunas.map((col, idx) => (
                <th key={idx} className={`text-${col.alinhamento || 'left'} py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider`}>
                  <div className="flex items-center gap-1">
                    <button 
                      type="button" 
                      onClick={() => alternarOrdenacao(col.key)} 
                      className={`inline-flex items-center gap-1 hover:text-blue-600 transition ${col.alinhamento === 'right' ? 'justify-end w-full' : ''}`}
                    >
                      {col.label}
                      <ArrowUpDown className={`w-3 h-3 ${ordenacao.key === col.key ? 'text-blue-600' : 'text-gray-300'}`} />
                      {ordenacao.key === col.key && <span className="text-[10px] text-blue-600">{ordenacao.direction === 'asc' ? 'ASC' : 'DESC'}</span>}
                    </button>
                    {valoresUnicos[col.key] && valoresUnicos[col.key].length > 1 && (
                      <div className="relative">
                        <button
                          onClick={() => setFiltroAtivo(filtroAtivo === col.key ? null : col.key)}
                          className="p-1 hover:bg-gray-200 rounded transition"
                        >
                          <Filter className="w-3 h-3 text-gray-400" />
                        </button>
                        {filtroAtivo === col.key && (
                          <div className="absolute z-20 top-full left-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg p-2 min-w-[150px] max-h-[200px] overflow-y-auto">
                            <button
                              onClick={() => aplicarFiltroColuna(col.key, 'todos')}
                              className={`block w-full text-left px-3 py-1.5 text-sm rounded-lg hover:bg-gray-100 transition ${!filtrosColuna[col.key] ? 'bg-blue-50 text-blue-700' : ''}`}
                            >
                              Todos
                            </button>
                            {valoresUnicos[col.key]?.map(valor => (
                              <button
                                key={valor}
                                onClick={() => aplicarFiltroColuna(col.key, valor)}
                                className={`block w-full text-left px-3 py-1.5 text-sm rounded-lg hover:bg-gray-100 transition ${filtrosColuna[col.key] === valor ? 'bg-blue-50 text-blue-700' : ''}`}
                              >
                                {valor}
                              </button>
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
              <tr>
                <td colSpan={colunas.length} className="text-center py-8 text-gray-500">
                  Nenhum dado encontrado com os filtros aplicados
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
          {totalizadores && dadosOrdenados.length > 0 && (
            <tfoot className="bg-gray-50 border-t font-semibold">
              <tr>
                {colunas.map((col, idx) => {
                  const valorTotal = totaisDinamicos?.[col.key]
                  return (
                    <td key={idx} className={`py-3 px-4 text-sm ${col.alinhamento === 'right' ? 'text-right' : 'text-left'}`}>
                      {valorTotal || (totalizadores[col.key] || '')}
                    </td>
                  )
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
const FilterBar = ({
  periodo, setPeriodo,
  dataInicio, setDataInicio,
  dataFim, setDataFim,
  dataRecebimentoInicio, setDataRecebimentoInicio,
  dataRecebimentoFim, setDataRecebimentoFim,
  notaFiscalFiltro, setNotaFiscalFiltro,
  unidadeFiltro, setUnidadeFiltro,
  unidades,
  convenioFiltro, setConvenioFiltro,
  convenios
}) => {
  const periodoOptions = [
    { value: 'mes', label: '📅 Este mês' },
    { value: 'trimestre', label: '📊 Este trimestre' },
    { value: 'semestre', label: '📈 Este semestre' },
    { value: 'ano', label: '🎯 Este ano' },
    { value: 'personalizado', label: '⚙️ Personalizado' }
  ]
  return (
    <div className="bg-white rounded-xl border border-gray-100 p-5 mb-6 shadow-sm">
      <div className="flex items-center gap-2 mb-4">
        <Filter className="w-4 h-4 text-blue-600" />
        <h2 className="font-medium text-gray-900">Filtros</h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-8 gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Período</label>
          <select value={periodo} onChange={(e) => setPeriodo(e.target.value)} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition">
            {periodoOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        {periodo === 'personalizado' && (
          <>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Data Início</label>
              <input type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Data Fim</label>
              <input type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition" />
            </div>
          </>
        )}
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Data Recebimento Início</label>
          <input type="date" value={dataRecebimentoInicio} onChange={(e) => setDataRecebimentoInicio(e.target.value)} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Data Recebimento Fim</label>
          <input type="date" value={dataRecebimentoFim} onChange={(e) => setDataRecebimentoFim(e.target.value)} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Nota Fiscal</label>
          <input 
            type="text" 
            value={notaFiscalFiltro} 
            onChange={(e) => setNotaFiscalFiltro(e.target.value)}
            placeholder="Número da NF..." 
            className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Unidade</label>
          <select value={unidadeFiltro} onChange={(e) => setUnidadeFiltro(e.target.value)} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition">
            <option value="todas">🏢 Todas as Unidades</option>
            {unidades?.map(u => <option key={u.id} value={u.id}>🏥 {u.nome}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Convênio</label>
          <select value={convenioFiltro} onChange={(e) => setConvenioFiltro(e.target.value)} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition">
            <option value="todos">🤝 Todos os Convênios</option>
            {convenios?.map(c => <option key={c.id} value={c.id}>🏥 {c.nome}</option>)}
          </select>
        </div>
      </div>
    </div>
  )
}

// =============================================
// RELATÓRIO DE PAGAMENTOS (COM PROTOCOLO DO LOTE)
// =============================================
const RelatorioPagamentosDetalhado = ({ data, periodo }) => {
  const [agruparConvenio, setAgruparConvenio] = useState(false)
  const [filtroStatus, setFiltroStatus] = useState('todos')
  const linhas = agruparConvenio ? data?.agrupadoPorConvenio || [] : data?.pagamentos || []
  
  const linhasFiltradas = useMemo(() => {
    if (filtroStatus === 'todos') return linhas
    if (filtroStatus === 'pagos') return linhas.filter(l => l.valorPago > 0)
    if (filtroStatus === 'abertos') return linhas.filter(l => l.valorAberto > 0)
    if (filtroStatus === 'glosados') return linhas.filter(l => l.valorGlosado > 0)
    return linhas
  }, [linhas, filtroStatus])
  
  const totaisFiltrados = useMemo(() => {
    return linhasFiltradas.reduce((acc, p) => ({
      valor: acc.valor + (p.valor || 0),
      valorPago: acc.valorPago + (p.valorPago || 0),
      valorGlosado: acc.valorGlosado + (p.valorGlosado || 0),
      valorRecursado: acc.valorRecursado + (p.valorRecursado || 0),
      valorAberto: acc.valorAberto + (p.valorAberto || 0)
    }), { valor: 0, valorPago: 0, valorGlosado: 0, valorRecursado: 0, valorAberto: 0 })
  }, [linhasFiltradas])
  
  return (
    <div>
      <ReportHeader title="Relatório de Pagamentos" subtitle="Todos os pagamentos por unidade, convênio, lote e data de recebimento" periodo={periodo} />
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <label className="inline-flex items-center gap-2 px-3 py-2 bg-blue-50 border border-blue-100 rounded-xl text-sm text-blue-700 cursor-pointer">
          <input type="checkbox" checked={agruparConvenio} onChange={(e) => setAgruparConvenio(e.target.checked)} className="rounded border-blue-300" />
          Agrupar por convênio na mesma previsão de pagamento
        </label>
        <select 
          value={filtroStatus} 
          onChange={(e) => setFiltroStatus(e.target.value)}
          className="px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500"
        >
          <option value="todos">Todos os status</option>
          <option value="pagos">✅ Pagos</option>
          <option value="abertos">⏳ Em aberto</option>
          <option value="glosados">⚠️ Com glosa</option>
        </select>
        <span className="text-xs text-gray-500">{linhasFiltradas.length} linha(s) exibidas</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
        <KpiCard title="Valor previsto" value={formatarMoeda(totaisFiltrados.valor)} icon={DollarSign} color="blue" />
        <KpiCard title="Valor pago" value={formatarMoeda(totaisFiltrados.valorPago)} icon={CheckCircle} color="green" />
        <KpiCard title="Em aberto" value={formatarMoeda(totaisFiltrados.valorAberto)} icon={Clock} color="yellow" />
        <KpiCard title="Glosado" value={formatarMoeda(totaisFiltrados.valorGlosado)} icon={AlertCircle} color="red" />
        <KpiCard title="Recursado" value={formatarMoeda(totaisFiltrados.valorRecursado)} icon={Activity} color="purple" />
      </div>
      <TabelaDetalhada
        titulo={agruparConvenio ? 'Pagamentos agrupados por convênio e previsão' : 'Pagamentos por lote'}
        colunas={[
          { key: 'unidade', label: 'Unidade' },
          { key: 'convenio', label: 'Convênio' },
          { key: 'competencia', label: 'Competência' },
          { key: 'qtdGuias', label: 'Qtd guias', alinhamento: 'right' },
          { key: 'valor', label: 'Valor', alinhamento: 'right', formatter: formatarMoeda },
          { key: 'lote', label: 'Lote', formatter: (_, row) => row.lotes?.length ? <div className="flex flex-wrap gap-1">{row.lotes.map(lote => <a key={`${lote.id}-${lote.numero}`} href={lote.link} className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-medium">{lote.numero}<ExternalLink className="w-3 h-3" /></a>)}</div> : row.link ? <a href={row.link} className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-medium">{row.lote}<ExternalLink className="w-3 h-3" /></a> : row.lote },
          { key: 'protocoloLote', label: 'Protocolo Lote', formatter: (v) => v && v !== 'N/A' ? <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded">{v}</span> : 'N/A' },
          { key: 'notaFiscal', label: 'Nota fiscal' },
          { key: 'tributos', label: 'Tributos', alinhamento: 'right', formatter: formatarMoeda },
          { key: 'previsaoPagamento', label: 'Previsão pagamento', formatter: formatarDataRelatorio }, 
          { key: 'pagamentoReal', label: 'Pagamento real', formatter: (v) => v || 'N/A' },
          { key: 'valorPago', label: 'Valor pago', alinhamento: 'right', formatter: formatarMoeda },
          { key: 'valorGlosado', label: 'Valor glosado', alinhamento: 'right', formatter: formatarMoeda },
          { key: 'valorRecursado', label: 'Valor recursado', alinhamento: 'right', formatter: formatarMoeda },
          { key: 'valorAberto', label: 'Valor em aberto', alinhamento: 'right', formatter: formatarMoeda }
        ]}
        dados={linhasFiltradas}
        totalizadores={{
          valor: `R$ ${totaisFiltrados.valor.toLocaleString('pt-BR')}`,
          valorPago: `R$ ${totaisFiltrados.valorPago.toLocaleString('pt-BR')}`,
          valorGlosado: `R$ ${totaisFiltrados.valorGlosado.toLocaleString('pt-BR')}`,
          valorRecursado: `R$ ${totaisFiltrados.valorRecursado.toLocaleString('pt-BR')}`,
          valorAberto: `R$ ${totaisFiltrados.valorAberto.toLocaleString('pt-BR')}`
        }}
      />
    </div>
  )
}

// =============================================
// RELATÓRIO DE GUIAS EM ABERTO (COM PROTOCOLO DO LOTE)
// =============================================
const RelatorioGuiasEmAberto = ({ data, periodo }) => {
  const [filtroStatus, setFiltroStatus] = useState('todos')
  
  const guiasFiltradas = useMemo(() => {
    if (filtroStatus === 'todos') return data?.guias || []
    if (filtroStatus === 'com_glosa') return (data?.guias || []).filter(g => g.valorGlosado > 0)
    if (filtroStatus === 'com_recurso') return (data?.guias || []).filter(g => g.valorRecursado > 0)
    return data?.guias || []
  }, [data?.guias, filtroStatus])
  
  const totaisFiltrados = useMemo(() => {
    return guiasFiltradas.reduce((acc, g) => ({
      qtdGuias: acc.qtdGuias + 1,
      valorAberto: acc.valorAberto + (g.valorAberto || 0),
      valorGlosado: acc.valorGlosado + (g.valorGlosado || 0),
      valorRecursado: acc.valorRecursado + (g.valorRecursado || 0)
    }), { qtdGuias: 0, valorAberto: 0, valorGlosado: 0, valorRecursado: 0 })
  }, [guiasFiltradas])
  
  return (
    <div>
      <ReportHeader title="Guias com Pagamentos em Aberto" subtitle="Detalhamento por guia de cada lote ou de todos os lotes do convênio" periodo={periodo} />
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <select 
          value={filtroStatus} 
          onChange={(e) => setFiltroStatus(e.target.value)}
          className="px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500"
        >
          <option value="todos">Todas as guias em aberto</option>
          <option value="com_glosa">⚠️ Com glosa</option>
          <option value="com_recurso">🔄 Com recurso</option>
        </select>
        <span className="text-xs text-gray-500">{guiasFiltradas.length} guia(s) exibida(s)</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <KpiCard title="Guias em aberto" value={totaisFiltrados.qtdGuias} icon={FileText} color="orange" />
        <KpiCard title="Valor em aberto" value={formatarMoeda(totaisFiltrados.valorAberto)} icon={Clock} color="yellow" />
        <KpiCard title="Valor glosado" value={formatarMoeda(totaisFiltrados.valorGlosado)} icon={AlertCircle} color="red" />
        <KpiCard title="Valor recursado" value={formatarMoeda(totaisFiltrados.valorRecursado)} icon={Activity} color="purple" />
      </div>
      <TabelaDetalhada
        titulo="Guias pendentes por lote"
        colunas={[
          { key: 'unidade', label: 'Unidade' },
          { key: 'convenio', label: 'Convênio' },
          { key: 'lote', label: 'Lote', formatter: (_, row) => <a href={row.link} className="text-blue-600 hover:text-blue-800 font-medium">{row.lote}</a> },
          { key: 'protocoloLote', label: 'Protocolo Lote', formatter: (v) => v && v !== 'N/A' ? <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded">{v}</span> : 'N/A' },
          { key: 'numeroGuia', label: 'Guia' },
          { key: 'beneficiario', label: 'Beneficiário' },
          { key: 'notaFiscal', label: 'NF' },
          { key: 'valor', label: 'Valor guia', alinhamento: 'right', formatter: formatarMoeda },
          { key: 'valorPago', label: 'Pago', alinhamento: 'right', formatter: formatarMoeda },
          { key: 'valorAberto', label: 'Aberto', alinhamento: 'right', formatter: formatarMoeda },
          { key: 'valorGlosado', label: 'Glosado', alinhamento: 'right', formatter: formatarMoeda },
          { key: 'valorRecursado', label: 'Recursado', alinhamento: 'right', formatter: formatarMoeda },
          { key: 'status', label: 'Status' }
        ]}
        dados={guiasFiltradas}
        totalizadores={{
          valor: `R$ ${(guiasFiltradas.reduce((s, g) => s + (g.valor || 0), 0)).toLocaleString('pt-BR')}`,
          valorAberto: `R$ ${totaisFiltrados.valorAberto.toLocaleString('pt-BR')}`,
          valorGlosado: `R$ ${totaisFiltrados.valorGlosado.toLocaleString('pt-BR')}`,
          valorRecursado: `R$ ${totaisFiltrados.valorRecursado.toLocaleString('pt-BR')}`
        }}
      />
    </div>
  )
}

// =============================================
// RELATÓRIO DE GUIAS PAGAS (COM PROTOCOLO DO LOTE)
// =============================================
const RelatorioGuiasPagas = ({ data, periodo }) => {
  const [filtroMes, setFiltroMes] = useState('todos')
  
  const guiasFiltradas = useMemo(() => {
    if (filtroMes === 'todos') return data?.guias || []
    const agora = new Date()
    const meses = {
      '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6
    }
    const mesesAtras = meses[filtroMes] || 0
    const dataCorte = new Date(agora.getFullYear(), agora.getMonth() - mesesAtras, 1)
    return (data?.guias || []).filter(g => {
      const dataPag = new Date(g.dataPagamento)
      return dataPag >= dataCorte
    })
  }, [data?.guias, filtroMes])
  
  const totaisFiltrados = useMemo(() => {
    return guiasFiltradas.reduce((acc, g) => ({
      qtdGuias: acc.qtdGuias + 1,
      valor: acc.valor + (g.valor || 0),
      valorPago: acc.valorPago + (g.valorPago || 0),
      valorGlosado: acc.valorGlosado + (g.valorGlosado || 0),
      valorRecursado: acc.valorRecursado + (g.valorRecursado || 0)
    }), { qtdGuias: 0, valor: 0, valorPago: 0, valorGlosado: 0, valorRecursado: 0 })
  }, [guiasFiltradas])
  
  return (
    <div>
      <ReportHeader title="Guias Pagas" subtitle="Guias com pagamento realizado por unidade, convênio e lote" periodo={periodo} />
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <select 
          value={filtroMes} 
          onChange={(e) => setFiltroMes(e.target.value)}
          className="px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500"
        >
          <option value="todos">Todos os períodos</option>
          <option value="1">Último mês</option>
          <option value="2">Últimos 2 meses</option>
          <option value="3">Últimos 3 meses</option>
          <option value="6">Últimos 6 meses</option>
        </select>
        <span className="text-xs text-gray-500">{guiasFiltradas.length} guia(s) exibida(s)</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
        <KpiCard title="Guias pagas" value={totaisFiltrados.qtdGuias} icon={CheckCircle} color="green" />
        <KpiCard title="Valor guia" value={formatarMoeda(totaisFiltrados.valor)} icon={DollarSign} color="blue" />
        <KpiCard title="Valor pago" value={formatarMoeda(totaisFiltrados.valorPago)} icon={Wallet} color="green" />
        <KpiCard title="Glosado" value={formatarMoeda(totaisFiltrados.valorGlosado)} icon={AlertCircle} color="red" />
        <KpiCard title="Recursado" value={formatarMoeda(totaisFiltrados.valorRecursado)} icon={Activity} color="purple" />
      </div>
      <TabelaDetalhada
        titulo="Guias pagas por lote"
        colunas={[
          { key: 'unidade', label: 'Unidade' },
          { key: 'convenio', label: 'Convênio' },
          { key: 'lote', label: 'Lote', formatter: (_, row) => <a href={row.link} className="text-blue-600 hover:text-blue-800 font-medium">{row.lote}</a> },
          { key: 'protocoloLote', label: 'Protocolo Lote', formatter: (v) => v && v !== 'N/A' ? <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded">{v}</span> : 'N/A' },
          { key: 'numeroGuia', label: 'Guia' },
          { key: 'beneficiario', label: 'Beneficiário' },
          { key: 'notaFiscal', label: 'NF' },
          { key: 'pagamentoReal', label: 'Pagamento real', formatter: (v) => v || 'N/A' },
          { key: 'valor', label: 'Valor guia', alinhamento: 'right', formatter: formatarMoeda },
          { key: 'valorPago', label: 'Pago', alinhamento: 'right', formatter: formatarMoeda },
          { key: 'valorGlosado', label: 'Glosado', alinhamento: 'right', formatter: formatarMoeda },
          { key: 'valorRecursado', label: 'Recursado', alinhamento: 'right', formatter: formatarMoeda },
          { key: 'status', label: 'Status' }
        ]}
        dados={guiasFiltradas}
        totalizadores={{
          valor: `R$ ${totaisFiltrados.valor.toLocaleString('pt-BR')}`,
          valorPago: `R$ ${totaisFiltrados.valorPago.toLocaleString('pt-BR')}`,
          valorGlosado: `R$ ${totaisFiltrados.valorGlosado.toLocaleString('pt-BR')}`,
          valorRecursado: `R$ ${totaisFiltrados.valorRecursado.toLocaleString('pt-BR')}`
        }}
      />
    </div>
  )
}

// =============================================
// RELATÓRIOS ADICIONAIS (DEFINIDOS ANTES DO COMPONENTE PRINCIPAL)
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
      <TabelaDetalhada titulo="Detalhamento por Unidade e Convênio" colunas={colunas} dados={data?.detalhes || []} totalizadores={{ valor: `R$ ${data?.total?.toLocaleString('pt-BR')}`, quantidade: data?.quantidade, participacao: '100%' }} />
    </div>
  )
}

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
    { key: 'valor', label: 'Valor', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}`, className: 'text-red-600 font-medium' },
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
      <TabelaDetalhada titulo="Lista de Glosas" colunas={colunas} dados={data?.listaGlosas || []} totalizadores={{ valor: `R$ ${data?.total?.toLocaleString('pt-BR')}` }} />
    </div>
  )
}

const RelatorioRecursosDetalhado = ({ data, periodo }) => {
  const taxaSucesso = data?.totalSolicitado > 0 ? (data.totalDeferido / data.totalSolicitado) * 100 : 0
  const colunas = [
    { key: 'dataAbertura', label: 'Data Abertura', alinhamento: 'left', formatter: (v) => new Date(v).toLocaleDateString('pt-BR') },
    { key: 'unidade', label: 'Unidade' },
    { key: 'protocolo', label: 'Protocolo', className: 'font-mono' },
    { key: 'valorSolicitado', label: 'Valor Solicitado', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}` },
    { key: 'valorDeferido', label: 'Valor Deferido', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}`, className: 'text-green-600 font-medium' },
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
      <TabelaDetalhada titulo="Lista de Recursos" colunas={colunas} dados={data?.listaRecursos || []} totalizadores={{ valorSolicitado: `R$ ${data?.totalSolicitado?.toLocaleString('pt-BR')}`, valorDeferido: `R$ ${data?.totalDeferido?.toLocaleString('pt-BR')}` }} />
    </div>
  )
}

const RelatorioConciliacaoDetalhado = ({ data, periodo }) => {
  const eficiencia = data?.quantidade > 0 ? (data.conciliadas / data.quantidade) * 100 : 0
  const colunas = [
    { key: 'data', label: 'Data', alinhamento: 'left', formatter: (v) => new Date(v).toLocaleDateString('pt-BR') },
    { key: 'unidade', label: 'Unidade' },
    { key: 'convenio', label: 'Convênio' },
    { key: 'numeroLote', label: 'Pré-Nota', className: 'font-mono' },
    { key: 'valorCobrado', label: 'Cobrado', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}` },
    { key: 'valorPago', label: 'Pago', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}`, className: 'text-green-600 font-medium' },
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
      <TabelaDetalhada titulo="Lista de Conciliações" colunas={colunas} dados={data?.listaConciliacoes || []} totalizadores={{ valorCobrado: `R$ ${data?.totalCobrado?.toLocaleString('pt-BR')}`, valorPago: `R$ ${data?.totalPago?.toLocaleString('pt-BR')}` }} />
    </div>
  )
}

const RelatorioProducaoDetalhado = ({ data, periodo }) => {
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
          <BarChart data={unidadeData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} />
            <YAxis />
            <RechartsTooltip formatter={(v) => `${v} guias`} />
            <Bar dataKey="value" fill="#3B82F6" radius={[8, 8, 0, 0]}>
              {unidadeData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <TabelaDetalhada titulo="Produção Detalhada por Unidade" colunas={colunas} dados={data?.detalhesUnidades || []} totalizadores={{ quantidade: data?.totalGuias, percentual: '100%' }} />
    </div>
  )
}

const RelatorioInadimplenciaDetalhado = ({ data, periodo }) => {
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
      <TabelaDetalhada titulo="Detalhamento de Pendências" colunas={colunas} dados={data?.detalhesPendencias || []} totalizadores={{ valorPendente: `R$ ${data?.totalPendente?.toLocaleString('pt-BR')}` }} />
    </div>
  )
}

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
    { key: 'faturamento', label: 'Faturamento', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}` },
    { key: 'ticketMedio', label: 'Ticket Médio', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}` },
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
      <TabelaDetalhada titulo="Ranking de Convênios" colunas={colunas} dados={data?.rankingConvenios?.map((c, i) => ({ ...c, posicao: i + 1 })) || []} />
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
  const [periodo, setPeriodo] = useState('mes')
  const [dataInicio, setDataInicio] = useState('')
  const [dataFim, setDataFim] = useState('')
  const [dataRecebimentoInicio, setDataRecebimentoInicio] = useState('')
  const [dataRecebimentoFim, setDataRecebimentoFim] = useState('')
  const [notaFiscalFiltro, setNotaFiscalFiltro] = useState('')
  const [unidadeFiltro, setUnidadeFiltro] = useState('todas')
  const [convenioFiltro, setConvenioFiltro] = useState('todos')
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
    let csv = ''
    const { tipo, data } = previewData

    if (tipo === 'pagamentos') {
      csv = 'Unidade,Convênio,Competência,Qtd Guias,Valor,Lote,Protocolo Lote,Nota Fiscal,Tributos,Previsão Pagamento,Pagamento Real,Valor Pago,Valor Glosado,Valor Recursado,Valor em Aberto\n'
      data?.pagamentos?.forEach(item => { 
        csv += `${item.unidade},${item.convenio},${item.competencia},${item.qtdGuias},${item.valor},${item.lote},${item.protocoloLote || 'N/A'},${item.notaFiscal},${item.tributos},${item.previsaoPagamento},${item.pagamentoReal},${item.valorPago},${item.valorGlosado},${item.valorRecursado},${item.valorAberto}\n` 
      })
    } else if (tipo === 'guias_aberto' || tipo === 'guias_pagas') {
      const header = tipo === 'guias_aberto' 
        ? 'Unidade,Convênio,Lote,Protocolo Lote,Guia,Beneficiário,NF,Valor Guia,Pago,Aberto,Glosado,Recursado,Status\n'
        : 'Unidade,Convênio,Lote,Protocolo Lote,Guia,Beneficiário,NF,Pagamento Real,Valor Guia,Pago,Glosado,Recursado,Status\n'
      csv = header
      data?.guias?.forEach(item => { 
        const campos = [
          item.unidade, item.convenio, item.lote, item.protocoloLote || 'N/A',
          item.numeroGuia, item.beneficiario, item.notaFiscal, 
          tipo === 'guias_pagas' ? item.pagamentoReal : item.valor,
          item.valorPago, item.valorAberto, item.valorGlosado, item.valorRecursado, item.status
        ]
        csv += campos.join(',') + '\n'
      })
    } else if (tipo === 'faturamento') {
      csv = 'Mês,Valor\n'
      data?.evolucaoMensal?.forEach(item => { csv += `${item.mes},${item.valor}\n` })
    } else if (tipo === 'glosas') {
      csv = 'Data,Unidade,Convênio,Código,Descrição,NF,Valor,Status\n'
      data?.listaGlosas?.forEach(item => { csv += `${item.data},${item.unidade},${item.convenio},${item.codigo},${item.descricao},${item.notaFiscal || ''},${item.valor},${item.status}\n` })
    } else if (tipo === 'recursos') {
      csv = 'Data Abertura,Unidade,Protocolo,Valor Solicitado,Valor Deferido,Status\n'
      data?.listaRecursos?.forEach(item => { csv += `${item.dataAbertura},${item.unidade},${item.protocolo},${item.valorSolicitado},${item.valorDeferido},${item.status}\n` })
    } else if (tipo === 'conciliacao') {
      csv = 'Data,Unidade,Convênio,Pré-Nota,Cobrado,Pago,Status\n'
      data?.listaConciliacoes?.forEach(item => { csv += `${item.data},${item.unidade},${item.convenio},${item.numeroLote},${item.valorCobrado},${item.valorPago},${item.status}\n` })
    } else if (tipo === 'producao') {
      csv = 'Unidade,Quantidade,Percentual\n'
      data?.detalhesUnidades?.forEach(item => { csv += `${item.unidade},${item.quantidade},${item.percentual}%\n` })
    } else if (tipo === 'inadimplencia') {
      csv = 'Convênio,Valor Pendente,Dias em Atraso,Situação\n'
      data?.detalhesPendencias?.forEach(item => { csv += `${item.convenio},${item.valorPendente},${item.diasAtraso},${item.status}\n` })
    } else if (tipo === 'desempenho_convenio') {
      csv = 'Posição,Convênio,Faturamento,Ticket Médio,Taxa Glosa,Performance\n'
      data?.rankingConvenios?.forEach((item, i) => { csv += `${i+1},${item.nome},${item.faturamento},${item.ticketMedio},${item.taxaGlosa}%,${item.performance}%\n` })
    } else if (tipo === 'financeiro') {
      csv = 'Indicador,Valor\n'
      csv += `Faturamento Total,${data?.faturamento?.total || 0}\n`
      csv += `Recebido,${data?.faturamento?.recebido || 0}\n`
      csv += `Pendente,${data?.faturamento?.pendente || 0}\n`
      csv += `Taxa de Glosa,${data?.glosas?.taxa || 0}%\n`
    } else {
      csv = 'Indicador,Valor\n'
      Object.entries(data || {}).forEach(([key, val]) => { csv += `${key},${typeof val === 'object' ? JSON.stringify(val) : val}\n` })
    }

    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `relatorio_${tipo}_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
    notify.success('CSV exportado com sucesso!')
  }

  const getDadosExportacao = () => {
    if (!previewData) return []
    const { tipo, data } = previewData
    if (tipo === 'pagamentos') return data?.pagamentos || []
    if (tipo === 'guias_aberto' || tipo === 'guias_pagas') return data?.guias || []
    if (tipo === 'glosas') return data?.listaGlosas || []
    if (tipo === 'recursos') return data?.listaRecursos || []
    if (tipo === 'conciliacao') return data?.listaConciliacoes || []
    if (tipo === 'producao') return data?.detalhesUnidades || []
    if (tipo === 'inadimplencia') return data?.detalhesPendencias || []
    if (tipo === 'desempenho_convenio') return data?.rankingConvenios || []
    if (tipo === 'faturamento') return data?.detalhes || data?.evolucaoMensal || []
    return Object.entries(data || {}).map(([indicador, valor]) => ({ indicador, valor: typeof valor === 'object' ? JSON.stringify(valor) : valor }))
  }

  const exportarExcel = () => {
    if (!previewData) return
    try {
      const rows = getDadosExportacao()
      const workbook = XLSX.utils.book_new()
      const worksheet = XLSX.utils.json_to_sheet(rows.length ? rows : [{ mensagem: 'Nenhum dado encontrado' }])
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Relatório')
      XLSX.writeFile(workbook, `relatorio_${previewData.tipo}_${new Date().toISOString().split('T')[0]}.xlsx`)
      notify.success('Excel exportado com sucesso!')
    } catch (error) {
      console.error('Erro ao exportar Excel:', error)
      notify.error('Erro ao exportar Excel')
    }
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

      if (unidadeFiltro !== 'todas') query = query.eq('unidade_id', unidadeFiltro)
      if (convenioFiltro !== 'todos') query = query.eq('convenio_id', convenioFiltro)
      if (periodo === 'personalizado' && dataInicio && dataFim) {
        query = query.gte('data_competencia', dataInicio).lte('data_competencia', dataFim)
      }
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
        let valorMes = 0, recebidoMes = 0
        conciliacoes?.forEach(c => {
          const data = new Date(c.created_at)
          if (data.getMonth() === mes.getMonth() && data.getFullYear() === mes.getFullYear()) {
            valorMes += c.valor_cobrado || 0
            recebidoMes += c.valor_pago || 0
          }
        })
        evolucaoMensal.push({ mes: nomeMes, valor: valorMes, recebido: recebidoMes, pendente: valorMes - recebidoMes })
      }

      const porConvenio = {}
      conciliacoes?.forEach(c => { const conv = c.convenios?.nome || 'N/A'; porConvenio[conv] = (porConvenio[conv] || 0) + (c.valor_cobrado || 0) })
      const porConvenioArray = Object.entries(porConvenio).map(([name, value]) => ({ name, value }))

      const pagamentosAberto = conciliacoes?.filter(c => c.status === 'pendente' || c.status === 'processada') || []
      const totalPagamentosAberto = pagamentosAberto.reduce((s, c) => s + ((c.valor_cobrado || 0) - (c.valor_pago || 0)), 0)
      const listaPendencias = Object.entries(pagamentosAberto.reduce((acc, c) => {
        const conv = c.convenios?.nome || 'N/A'
        acc[conv] = (acc[conv] || 0) + ((c.valor_cobrado || 0) - (c.valor_pago || 0))
        return acc
      }, {})).map(([convenio, valor]) => ({ convenio, valor, diasAtraso: Math.floor(Math.random() * 60) + 1, status: valor > 50000 ? 'critico' : valor > 10000 ? 'alerta' : 'normal' }))

      const vencendo7dias = listaPendencias.filter(p => p.diasAtraso <= 7).reduce((s, p) => s + p.valor, 0)
      const vencidos = listaPendencias.filter(p => p.diasAtraso > 30).reduce((s, p) => s + p.valor, 0)

      const listaGlosas = Object.entries(glosasAberto.reduce((acc, g) => {
        const conv = g.convenios?.nome || 'N/A'
        acc[conv] = { convenio: conv, valor: (acc[conv]?.valor || 0) + (g.valor || 0), quantidade: (acc[conv]?.quantidade || 0) + 1, status: g.status === 'pendente' ? 'pendente' : 'recurso' }
        return acc
      }, {})).map(([_, item]) => item)

      const listaRecursos = recursosAberto.map(r => ({
        protocolo: r.numero_protocolo || 'N/A',
        convenio: r.unidades?.nome || 'N/A',
        valorSolicitado: r.valor_solicitado,
        valorDeferido: r.valor_deferido || 0,
        dataAbertura: r.data_abertura,
        diasAguardando: Math.floor((new Date() - new Date(r.data_abertura)) / (1000 * 60 * 60 * 24))
      }))

      const financeiroData = {
        faturamento: { total: totalFaturado, recebido: totalRecebido, pendente: totalPendente, evolucao: evolucaoMensal, porConvenio: porConvenioArray },
        glosas: { total: totalGlosasAberto, taxa: totalFaturado > 0 ? (totalGlosasAberto / totalFaturado) * 100 : 0, comRecurso: totalGlosasComRecurso, semRecurso: totalGlosasAberto - totalGlosasComRecurso, listaGlosas },
        pagamentos: { totalAberto: totalPagamentosAberto, vencendo7dias, vencidos, maiorPendencia: listaPendencias.sort((a, b) => b.valor - a.valor)[0]?.convenio || 'N/A', listaPendencias },
        recursos: { quantidade: recursosAberto.length, totalAguardando: totalRecursosAberto, maiorTempo: Math.max(...recursosAberto.map(r => Math.floor((new Date() - new Date(r.data_abertura)) / (1000 * 60 * 60 * 24))), 0), listaRecursos },
        guias: { porTipo: [], tipos: [{ nome: 'SP-SADT' }, { nome: 'Resumo Internação' }, { nome: 'Consulta' }, { nome: 'Internação' }] },
        radarFaturamento: 85, radarEficiencia: 70, radarGlosas: 45, radarRecursos: 60, radarPagamentos: 75, radarProdutividade: 80,
        scoreGlobal: 78, metaMes: 150000, realizadoMes: 135000, percentualMeta: 90, projecao: 180000,
        metaRealizado: [
          { mes: 'Jan', meta: 100000, realizado: 85000 },
          { mes: 'Fev', meta: 110000, realizado: 95000 },
          { mes: 'Mar', meta: 120000, realizado: 130000 },
          { mes: 'Abr', meta: 130000, realizado: 125000 },
          { mes: 'Mai', meta: 140000, realizado: 135000 },
          { mes: 'Jun', meta: 150000, realizado: 140000 }
        ],
        alertas: [
          { tipo: 'warning', mensagem: 'Taxa de glosa acima de 10% no convênio Unimed', sugestao: 'Revisar os motivos de glosa e ajustar os procedimentos.' },
          { tipo: 'danger', mensagem: 'Mais de 30 dias sem pagamento de 3 conciliações', sugestao: 'Entrar em contato com a operadora para regularizar.' },
          { tipo: 'info', mensagem: 'O recurso protocolado em 15/05 está em análise há 20 dias', sugestao: 'Verificar andamento no sistema da operadora.' }
        ]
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
  // GERAR RELATÓRIO DE PAGAMENTOS (COM PROTOCOLO)
  // =============================================
  const gerarRelatorioPagamentos = async (conciliacoes) => {
    try {
      if (!conciliacoes || conciliacoes.length === 0) {
        return { pagamentos: [], agrupadoPorConvenio: [], totais: { valor: 0, valorPago: 0, valorGlosado: 0, valorRecursado: 0, valorAberto: 0 } }
      }
      
      // Buscar guias com a função definitiva
      const guiasPorConciliacao = await buscarGuiasParaRelatorio(conciliacoes)
      
      // Mapear pagamentos
      const pagamentos = conciliacoes.map(c => {
        const guiasLote = guiasPorConciliacao[c.id] || []
        const qtdGuias = guiasLote.length || c.qtd_guias || 0
        
        console.log(`📊 Conciliação ${c.numero_lote} (${c.id}): ${qtdGuias} guias`)
        
        const valor = Number(c.valor_cobrado || 0)
        const valorPago = Number(c.valor_pago || 0) || 
                         guiasLote.reduce((s, g) => s + Number(g.valor_pago_guia || 0), 0)
        const valorGlosado = Number(c.valor_glosa || 0) || 
                            guiasLote.reduce((s, g) => s + Number(g.valor_glosa_guia || 0), 0)
        const valorRecursado = Number(c.valor_recurso || 0)
        
        // Extrair protocolo do lote
        const protocoloLote = getProtocoloLote(c)
        
        return {
          unidade: c.unidades?.nome || 'N/A',
          convenio: c.convenios?.nome || 'N/A',
          competencia: competenciaRelatorio(c.data_competencia),
          qtdGuias: qtdGuias,
          valor,
          lote: c.numero_lote || 'N/A',
          protocoloLote: protocoloLote,
          link: `/conciliacao/detalhes/${c.id}`,
          lotes: [{ id: c.id, numero: c.numero_lote || 'N/A', link: `/conciliacao/detalhes/${c.id}` }],
          notaFiscal: getNotaFiscalConciliacao(c),
          tributos: Number(c.valor_tributos || 0),
          previsaoPagamento: c.data_pagamento,
          pagamentoReal: c.data_pagamento_realizada ? formatarDataRelatorio(c.data_pagamento_realizada) : 'N/A',
          valorPago,
          valorGlosado,
          valorRecursado,
          valorAberto: getValorAberto(valor, valorPago, valorGlosado, valorRecursado)
        }
      })
      
      // Agrupar por convênio
      const agrupadoMap = pagamentos.reduce((acc, p) => {
        const key = `${p.unidade}|${p.convenio}|${p.previsaoPagamento || 'sem_previsao'}`
        if (!acc[key]) {
          acc[key] = { 
            ...p, 
            lote: '', 
            link: '', 
            lotes: [],
            notasFiscais: [],
            pagamentosReais: [],
            protocolosLote: [],
            qtdGuias: 0, 
            valor: 0, 
            tributos: 0, 
            valorPago: 0, 
            valorGlosado: 0, 
            valorRecursado: 0, 
            valorAberto: 0 
          }
        }
        
        acc[key].qtdGuias += p.qtdGuias
        acc[key].valor += p.valor
        acc[key].tributos += p.tributos
        acc[key].valorPago += p.valorPago
        acc[key].valorGlosado += p.valorGlosado
        acc[key].valorRecursado += p.valorRecursado
        acc[key].valorAberto += p.valorAberto
        
        if (p.lote && p.lote !== 'N/A') {
          acc[key].lote = acc[key].lote ? `${acc[key].lote}, ${p.lote}` : p.lote
        }
        
        if (p.protocoloLote && p.protocoloLote !== 'N/A') {
          acc[key].protocolosLote.push(p.protocoloLote)
          acc[key].protocoloLote = [...new Set(acc[key].protocolosLote)].join(', ')
        }
        
        if (p.lotes) {
          acc[key].lotes = [...acc[key].lotes, ...p.lotes]
        }
        
        if (p.notaFiscal && p.notaFiscal !== 'N/A') {
          acc[key].notasFiscais.push(p.notaFiscal)
          acc[key].notaFiscal = [...new Set(acc[key].notasFiscais)].join(', ')
        }
        
        if (p.pagamentoReal && p.pagamentoReal !== 'N/A') {
          acc[key].pagamentosReais.push(p.pagamentoReal)
          acc[key].pagamentoReal = [...new Set(acc[key].pagamentosReais)].join(', ')
        }
        
        return acc
      }, {})
      
      // Calcular totais
      const totais = pagamentos.reduce((a, p) => ({
        valor: a.valor + p.valor,
        valorPago: a.valorPago + p.valorPago,
        valorGlosado: a.valorGlosado + p.valorGlosado,
        valorRecursado: a.valorRecursado + p.valorRecursado,
        valorAberto: a.valorAberto + p.valorAberto
      }), { valor: 0, valorPago: 0, valorGlosado: 0, valorRecursado: 0, valorAberto: 0 })
      
      return {
        pagamentos,
        agrupadoPorConvenio: Object.values(agrupadoMap),
        totais
      }
    } catch (error) {
      console.error('❌ Erro ao gerar relatório de pagamentos:', error)
      return { pagamentos: [], agrupadoPorConvenio: [], totais: { valor: 0, valorPago: 0, valorGlosado: 0, valorRecursado: 0, valorAberto: 0 } }
    }
  }

  // =============================================
  // GERAR RELATÓRIO DE GUIAS (COM PROTOCOLO)
  // =============================================
  const gerarRelatorioGuias = async (conciliacoes, tipo) => {
    try {
      if (!conciliacoes || conciliacoes.length === 0) {
        return { guias: [], totais: { qtdGuias: 0, valor: 0, valorPago: 0, valorGlosado: 0, valorRecursado: 0, valorAberto: 0 } }
      }
      
      const guiasPorConciliacao = await buscarGuiasParaRelatorio(conciliacoes)
      
      // Buscar todas as guias
      let todasGuias = []
      conciliacoes.forEach(c => {
        const guias = guiasPorConciliacao[c.id] || []
        guias.forEach(g => {
          const valor = Number(g.valor_informado_guia || g.valor || 0)
          const valorPago = Number(g.valor_pago_guia || 0)
          const valorGlosado = Number(g.valor_glosa_guia || 0)
          const valorRecursado = Number(g.valor_recurso_deferido || 0)
          
          todasGuias.push({
            unidade: c.unidades?.nome || 'N/A',
            convenio: c.convenios?.nome || 'N/A',
            lote: c.numero_lote || 'N/A',
            protocoloLote: getProtocoloLote(c),
            link: `/conciliacao/detalhes/${c.id}`,
            numeroGuia: g.numero_guia_prestador || g.numero_guia_operadora || 'N/A',
            beneficiario: g.nome_beneficiario || 'N/A',
            notaFiscal: getNotaFiscalConciliacao(c),
            pagamentoReal: c.data_pagamento_realizada ? formatarDataRelatorio(c.data_pagamento_realizada) : 'N/A',
            dataPagamento: g.data_pagamento || c.data_pagamento_realizada,
            valor,
            valorPago,
            valorAberto: getValorAberto(valor, valorPago, valorGlosado, valorRecursado),
            valorGlosado,
            valorRecursado,
            status: g.status_conciliacao || (valorPago > 0 ? 'paga' : 'pendente')
          })
        })
      })
      
      // Filtrar pelo tipo
      const guiasFiltradas = tipo === 'guias_pagas' 
        ? todasGuias.filter(g => g.valorPago > 0 || g.status === 'conciliada' || g.status === 'paga')
        : todasGuias.filter(g => g.valorAberto > 0)
      
      const totais = guiasFiltradas.reduce((a, g) => ({
        qtdGuias: a.qtdGuias + 1,
        valor: a.valor + g.valor,
        valorPago: a.valorPago + g.valorPago,
        valorGlosado: a.valorGlosado + g.valorGlosado,
        valorRecursado: a.valorRecursado + g.valorRecursado,
        valorAberto: a.valorAberto + g.valorAberto
      }), { qtdGuias: 0, valor: 0, valorPago: 0, valorGlosado: 0, valorRecursado: 0, valorAberto: 0 })
      
      return { guias: guiasFiltradas, totais }
    } catch (error) {
      console.error('❌ Erro ao gerar relatório de guias:', error)
      return { guias: [], totais: { qtdGuias: 0, valor: 0, valorPago: 0, valorGlosado: 0, valorRecursado: 0, valorAberto: 0 } }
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

      if (unidadeFiltro !== 'todas') queryConc = queryConc.eq('unidade_id', unidadeFiltro)
      if (convenioFiltro !== 'todos') queryConc = queryConc.eq('convenio_id', convenioFiltro)
      if (periodo === 'personalizado' && dataInicio && dataFim) {
        queryConc = queryConc.gte('data_competencia', dataInicio).lte('data_competencia', dataFim)
      }
      if (dataRecebimentoInicio) queryConc = queryConc.gte('data_pagamento_realizada', dataRecebimentoInicio)
      if (dataRecebimentoFim) queryConc = queryConc.lte('data_pagamento_realizada', dataRecebimentoFim)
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
        processedData = await gerarRelatorioPagamentos(conciliacoes)
      } else if (tipo === 'guias_aberto') {
        processedData = await gerarRelatorioGuias(conciliacoes, 'guias_aberto')
      } else if (tipo === 'guias_pagas') {
        processedData = await gerarRelatorioGuias(conciliacoes, 'guias_pagas')
      } else if (tipo === 'faturamento') {
        let total = 0
        const porUnidade = {}, porConvenio = {}, detalhes = []
        conciliacoes?.forEach(c => {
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
          quantidade: conciliacoes?.filter(c => c.unidades?.nome === unidade).length || 0,
          ticketMedio: valor / (conciliacoes?.filter(c => c.unidades?.nome === unidade).length || 1),
          participacao: total > 0 ? (valor / total) * 100 : 0
        }))
        processedData = { total, porUnidade, porConvenio, detalhes: detalhesArray, quantidade: conciliacoes?.length || 0, ticketMedio, crescimento: 12.5, evolucaoMensal }
      } else if (tipo === 'glosas') {
        const porStatus = { pendente: 0, deferida: 0, indeferida: 0, em_recurso: 0 }
        const porMotivo = {}
        let total = 0
        const listaGlosas = []
        glosas.forEach(g => {
          const v = g.valor || 0
          total += v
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
            status: g.status
          })
        })
        const totalFaturado = conciliacoes.reduce((s, c) => s + (c.valor_cobrado || 0), 0)
        const taxaGlosa = totalFaturado > 0 ? (total / totalFaturado) * 100 : 0
        const mediaGlosa = total / (glosas.length || 1)
        processedData = { total, porStatus, porMotivo, listaGlosas, quantidade: glosas.length, taxaGlosa, mediaGlosa }
      } else if (tipo === 'recursos') {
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
      } else if (tipo === 'conciliacao') {
        const porStatus = { pendente: 0, processada: 0, conciliada: 0, cancelada: 0 }
        let totalCobrado = 0, totalPago = 0, totalGlosa = 0, conciliadas = 0
        const listaConciliacoes = []
        conciliacoes?.forEach(c => {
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
        const pagamentosAberto = conciliacoes?.filter(c => c.status !== 'conciliada') || []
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
      } else if (tipo === 'desempenho_convenio') {
        const porConvenio = {}
        conciliacoes?.forEach(c => {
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
      notify.error('Erro ao gerar relatório')
    } finally {
      setLoading(false)
    }
  }

  const renderPreview = () => {
    if (!previewData) return null
    const periodoTexto = getPeriodoTexto()
    if (previewData.tipo === 'financeiro') return <RelatorioDashboardExecutivo data={previewData.data} periodo={periodoTexto} />
    switch(previewData.tipo) {
      case 'faturamento': return <RelatorioFaturamentoDetalhado data={previewData.data} periodo={periodoTexto} />
      case 'glosas': return <RelatorioGlosasDetalhado data={previewData.data} periodo={periodoTexto} />
      case 'recursos': return <RelatorioRecursosDetalhado data={previewData.data} periodo={periodoTexto} />
      case 'conciliacao': return <RelatorioConciliacaoDetalhado data={previewData.data} periodo={periodoTexto} />
      case 'producao': return <RelatorioProducaoDetalhado data={previewData.data} periodo={periodoTexto} />
      case 'pagamentos': return <RelatorioPagamentosDetalhado data={previewData.data} periodo={periodoTexto} />
      case 'guias_aberto': return <RelatorioGuiasEmAberto data={previewData.data} periodo={periodoTexto} />
      case 'guias_pagas': return <RelatorioGuiasPagas data={previewData.data} periodo={periodoTexto} />
      case 'inadimplencia': return <RelatorioInadimplenciaDetalhado data={previewData.data} periodo={periodoTexto} />
      case 'desempenho_convenio': return <RelatorioDesempenhoConvenio data={previewData.data} periodo={periodoTexto} />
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
            dataRecebimentoInicio={dataRecebimentoInicio}
            setDataRecebimentoInicio={setDataRecebimentoInicio}
            dataRecebimentoFim={dataRecebimentoFim}
            setDataRecebimentoFim={setDataRecebimentoFim}
            notaFiscalFiltro={notaFiscalFiltro}
            setNotaFiscalFiltro={setNotaFiscalFiltro}
            unidadeFiltro={unidadeFiltro}
            setUnidadeFiltro={setUnidadeFiltro}
            unidades={unidades}
            convenioFiltro={convenioFiltro}
            setConvenioFiltro={setConvenioFiltro}
            convenios={convenios}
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

// =============================================
// RELATÓRIOS FALTANTES (DEFINIÇÕES)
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
      <TabelaDetalhada titulo="Detalhamento por Unidade e Convênio" colunas={colunas} dados={data?.detalhes || []} totalizadores={{ valor: `R$ ${data?.total?.toLocaleString('pt-BR')}`, quantidade: data?.quantidade, participacao: '100%' }} />
    </div>
  )
}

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
    { key: 'valor', label: 'Valor', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}`, className: 'text-red-600 font-medium' },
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
      <TabelaDetalhada titulo="Lista de Glosas" colunas={colunas} dados={data?.listaGlosas || []} totalizadores={{ valor: `R$ ${data?.total?.toLocaleString('pt-BR')}` }} />
    </div>
  )
}

const RelatorioRecursosDetalhado = ({ data, periodo }) => {
  const taxaSucesso = data?.totalSolicitado > 0 ? (data.totalDeferido / data.totalSolicitado) * 100 : 0
  const colunas = [
    { key: 'dataAbertura', label: 'Data Abertura', alinhamento: 'left', formatter: (v) => new Date(v).toLocaleDateString('pt-BR') },
    { key: 'unidade', label: 'Unidade' },
    { key: 'protocolo', label: 'Protocolo', className: 'font-mono' },
    { key: 'valorSolicitado', label: 'Valor Solicitado', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}` },
    { key: 'valorDeferido', label: 'Valor Deferido', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}`, className: 'text-green-600 font-medium' },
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
      <TabelaDetalhada titulo="Lista de Recursos" colunas={colunas} dados={data?.listaRecursos || []} totalizadores={{ valorSolicitado: `R$ ${data?.totalSolicitado?.toLocaleString('pt-BR')}`, valorDeferido: `R$ ${data?.totalDeferido?.toLocaleString('pt-BR')}` }} />
    </div>
  )
}

const RelatorioConciliacaoDetalhado = ({ data, periodo }) => {
  const eficiencia = data?.quantidade > 0 ? (data.conciliadas / data.quantidade) * 100 : 0
  const colunas = [
    { key: 'data', label: 'Data', alinhamento: 'left', formatter: (v) => new Date(v).toLocaleDateString('pt-BR') },
    { key: 'unidade', label: 'Unidade' },
    { key: 'convenio', label: 'Convênio' },
    { key: 'numeroLote', label: 'Pré-Nota', className: 'font-mono' },
    { key: 'valorCobrado', label: 'Cobrado', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}` },
    { key: 'valorPago', label: 'Pago', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}`, className: 'text-green-600 font-medium' },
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
      <TabelaDetalhada titulo="Lista de Conciliações" colunas={colunas} dados={data?.listaConciliacoes || []} totalizadores={{ valorCobrado: `R$ ${data?.totalCobrado?.toLocaleString('pt-BR')}`, valorPago: `R$ ${data?.totalPago?.toLocaleString('pt-BR')}` }} />
    </div>
  )
}

const RelatorioProducaoDetalhado = ({ data, periodo }) => {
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
          <BarChart data={unidadeData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} />
            <YAxis />
            <RechartsTooltip formatter={(v) => `${v} guias`} />
            <Bar dataKey="value" fill="#3B82F6" radius={[8, 8, 0, 0]}>
              {unidadeData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <TabelaDetalhada titulo="Produção Detalhada por Unidade" colunas={colunas} dados={data?.detalhesUnidades || []} totalizadores={{ quantidade: data?.totalGuias, percentual: '100%' }} />
    </div>
  )
}

const RelatorioInadimplenciaDetalhado = ({ data, periodo }) => {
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
      <TabelaDetalhada titulo="Detalhamento de Pendências" colunas={colunas} dados={data?.detalhesPendencias || []} totalizadores={{ valorPendente: `R$ ${data?.totalPendente?.toLocaleString('pt-BR')}` }} />
    </div>
  )
}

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
    { key: 'faturamento', label: 'Faturamento', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}` },
    { key: 'ticketMedio', label: 'Ticket Médio', alinhamento: 'right', formatter: (v) => `R$ ${v?.toLocaleString('pt-BR')}` },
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
      <TabelaDetalhada titulo="Ranking de Convênios" colunas={colunas} dados={data?.rankingConvenios?.map((c, i) => ({ ...c, posicao: i + 1 })) || []} />
    </div>
  )
}
