import { calcularPrevisaoPagamentoConvenio } from '../../lib/operacao/prazosConvenio'
// =============================================
// ARQUIVO: Dashboard.jsx (COMPLETO E CORRIGIDO - EVOLUÇÃO DO FATURAMENTO)
// =============================================
import { useState, useEffect, useRef as _useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth as _useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { DollarSign, AlertCircle, PieChart, Clock, TrendingUp, Download, Eye, ChevronRight, CheckCircle, Filter, RefreshCw, TrendingDown, Hash, X, Edit, ExternalLink, List, Printer, Sparkles, Shield, Zap, Layers, ClipboardList, Loader, ArrowUp, ArrowDown, Minus, Users, Activity, Target, Award, Gift, Star, Trophy, Medal, Percent, Calculator, Briefcase, PieChart as PieChartIcon } from 'lucide-react'
import { DocumentoClinicoIcon as FileText, AgendaClinicaIcon as Calendar, UnidadeClinicaIcon as Building2, RelatorioClinicoIcon as BarChart3, ImportarDemonstrativoIcon as Upload, FinanceiroClinicoIcon as Wallet, NotaFiscalIcon as Receipt, DashboardGeralIcon } from '../../components/layout/MedSyncCoreIcons'
import { ConvenioCardIcon as CreditCard, GlosaGuiaIcon as FileWarning, TabelaTissIcon as FileSpreadsheet } from '../../components/layout/MedSyncTissIcons'
import { PrintPDFButton } from '../../components/PrintPDFButton'
import { notify } from '../../lib/notify'
import { calcularTempoMedioPagamentoRealizado, gerarCsvDashboard, nomeArquivoDashboard } from '../../utils/dashboardFinance'

// =============================================
// CONSTANTES
// =============================================
const meses = [
  { value: 0, label: 'Janeiro' },
  { value: 1, label: 'Fevereiro' },
  { value: 2, label: 'Março' },
  { value: 3, label: 'Abril' },
  { value: 4, label: 'Maio' },
  { value: 5, label: 'Junho' },
  { value: 6, label: 'Julho' },
  { value: 7, label: 'Agosto' },
  { value: 8, label: 'Setembro' },
  { value: 9, label: 'Outubro' },
  { value: 10, label: 'Novembro' },
  { value: 11, label: 'Dezembro' }
]

const mesesAbreviados = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']

const normalizarNumeroDashboard = (valor) => {
  if (valor === null || valor === undefined || valor === '') return 0
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : 0
  if (typeof valor === 'string') {
    const bruto = valor.trim().replace(/R\$\s?/g, '')
    const limpo = bruto.includes(',') ? bruto.replace(/\./g, '').replace(',', '.') : bruto
    const numero = Number(limpo)
    return Number.isFinite(numero) ? numero : 0
  }
  const numero = Number(valor)
  return Number.isFinite(numero) ? numero : 0
}

// =============================================
// COMPONENTE: MonthYearFilter
// =============================================
const MonthYearFilter = ({
  mesSelecionado,
  anoSelecionado,
  setMesSelecionado,
  setAnoSelecionado,
  convenioSelecionado,
  setConvenioSelecionado,
  conveniosDisponiveis,
  onFilter,
  anosDisponiveis,
  loadingAnos,
  loadingConvenios
}) => {
  return (
    <div className="grid w-full grid-cols-1 gap-2 rounded-xl border border-gray-200 bg-white p-3 shadow-sm sm:flex sm:flex-wrap sm:items-center sm:gap-3 sm:p-2">
      <div className="flex items-center gap-2 px-1 sm:px-3">
        <Calendar className="w-4 h-4 text-sky-500" />
        <span className="text-sm font-medium text-gray-700">Período:</span>
      </div>
      
      <select
        data-manual-id="dashboard-mes"
        value={mesSelecionado}
        onChange={(e) => setMesSelecionado(parseInt(e.target.value))}
        className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-sky-500"
      >
        {meses.map(mes => (
          <option key={mes.value} value={mes.value}>{mes.label}</option>
        ))}
      </select>
      
      <select
        data-manual-id="dashboard-ano"
        value={anoSelecionado}
        onChange={(e) => setAnoSelecionado(parseInt(e.target.value))}
        className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-sky-500"
        disabled={loadingAnos}
      >
        {loadingAnos ? (
          <option value="">Carregando...</option>
        ) : (
          anosDisponiveis.map(ano => (
            <option key={ano} value={ano}>{ano}</option>
          ))
        )}
      </select>

      <select
        data-manual-id="dashboard-convenio"
        value={convenioSelecionado}
        onChange={(e) => setConvenioSelecionado(e.target.value)}
        className="min-w-[210px] px-3 py-1.5 border border-gray-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-sky-500"
        disabled={loadingConvenios}
        title="Filtrar Dashboard por convênio"
      >
        <option value="">Todos os convênios</option>
        {(conveniosDisponiveis || []).map((convenio) => (
          <option key={convenio.id} value={convenio.id}>{convenio.nome}</option>
        ))}
      </select>
      
      <button
        data-manual-id="dashboard-filtrar"
        onClick={onFilter}
        className="flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-sky-500 to-indigo-500 px-4 py-2 text-sm text-white shadow-sm transition hover:from-sky-600 hover:to-indigo-600 sm:py-1.5"
      >
        <Filter className="w-3 h-3" />
        Filtrar
      </button>
    </div>
  )
}

// =============================================
// COMPONENTE: BarChart (GRÁFICO DE BARRAS BONITO E PROPORCIONAL)
// =============================================
const BarChart = ({ data, title, onDataPointClick, anosDisponiveis, anoSelecionado, setAnoSelecionado }) => {
  const [hoveredIndex, setHoveredIndex] = useState(null)

  if (!data || data.length === 0) {
    return (
      <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-sky-500" />
            {title || 'Evolução do Faturamento'}
          </h3>
          {anosDisponiveis && anosDisponiveis.length > 0 && (
            <select
              value={anoSelecionado}
              onChange={(e) => setAnoSelecionado && setAnoSelecionado(parseInt(e.target.value))}
              className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-sky-500"
            >
              {anosDisponiveis.map(ano => (
                <option key={ano} value={ano}>{ano}</option>
              ))}
            </select>
          )}
        </div>
        <div className="text-center py-8">
          <p className="text-gray-500 text-sm">Nenhum dado disponível</p>
        </div>
      </div>
    )
  }

  const dadosParaGrafico = data.filter(d => {
    if (!d.mes) return false
    const partes = d.mes.split('/')
    if (partes.length !== 2) return false
    const ano = parseInt(partes[1])
    return ano === anoSelecionado
  })

  if (dadosParaGrafico.length === 0) {
    return (
      <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-sky-500" />
            {title || 'Evolução do Faturamento'}
          </h3>
          {anosDisponiveis && anosDisponiveis.length > 0 && (
            <select
              value={anoSelecionado}
              onChange={(e) => setAnoSelecionado && setAnoSelecionado(parseInt(e.target.value))}
              className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-sky-500"
            >
              {anosDisponiveis.map(ano => (
                <option key={ano} value={ano}>{ano}</option>
              ))}
            </select>
          )}
        </div>
        <div className="text-center py-8">
          <p className="text-gray-500 text-sm">Nenhum dado disponível para {anoSelecionado}</p>
        </div>
      </div>
    )
  }

  const dadosCompletos = mesesAbreviados.map((mes, index) => {
    const mesNum = index + 1
    const encontrado = dadosParaGrafico.find(d => {
      const partes = d.mes.split('/')
      return parseInt(partes[0]) === mesNum
    })
    return {
      mes: `${mes}/${anoSelecionado}`,
      mesAbreviado: mes,
      valor: encontrado ? normalizarNumeroDashboard(encontrado.valor) : 0,
      mesNum: mesNum,
      existe: !!encontrado
    }
  })

  const maxValue = Math.max(...dadosCompletos.map(d => d.valor || 0), 1)
  const total = dadosCompletos.reduce((sum, d) => sum + (d.valor || 0), 0)
  const media = total / 12
  const max = Math.max(...dadosCompletos.map(d => d.valor || 0))
  const min = Math.min(...dadosCompletos.map(d => d.valor || 0))
  const maxIndex = dadosCompletos.findIndex(d => d.valor === max)
  const minIndex = dadosCompletos.findIndex(d => d.valor === min && d.valor > 0)

  const formatValue = (value) => `R$ ${normalizarNumeroDashboard(value).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

  const getBarGradient = (index, valor) => {
    if (valor === 0) return 'from-gray-200 to-gray-300'
    if (index === maxIndex) return 'from-emerald-400 to-emerald-600'
    if (index === minIndex) return 'from-rose-400 to-rose-600'
    return 'from-sky-400 to-indigo-600'
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-all">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-center justify-between mb-4 gap-3">
        <div>
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-sky-500" />
            {title || 'Evolução do Faturamento'}
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">Análise mensal do faturamento no ano de {anoSelecionado}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {anosDisponiveis && anosDisponiveis.length > 0 && (
            <select
              value={anoSelecionado}
              onChange={(e) => setAnoSelecionado && setAnoSelecionado(parseInt(e.target.value))}
              className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-sky-500"
            >
              {anosDisponiveis.map(ano => (
                <option key={ano} value={ano}>{ano}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Resumo rápido em cards */}
      <div className="grid grid-cols-4 gap-3 mb-4">
        <div className="bg-gray-50 rounded-lg p-2.5 text-center">
          <p className="text-[10px] text-gray-400 uppercase tracking-wider">Total</p>
          <p className="text-sm font-bold text-gray-900">{formatValue(total)}</p>
        </div>
        <div className="bg-gray-50 rounded-lg p-2.5 text-center">
          <p className="text-[10px] text-gray-400 uppercase tracking-wider">Média</p>
          <p className="text-sm font-bold text-gray-900">{formatValue(media)}</p>
        </div>
        <div className="bg-emerald-50 rounded-lg p-2.5 text-center">
          <p className="text-[10px] text-emerald-500 uppercase tracking-wider">Maior</p>
          <p className="text-sm font-bold text-emerald-600">{formatValue(max)}</p>
          <p className="text-[9px] text-emerald-400">{dadosCompletos[maxIndex]?.mesAbreviado}</p>
        </div>
        <div className="bg-rose-50 rounded-lg p-2.5 text-center">
          <p className="text-[10px] text-rose-400 uppercase tracking-wider">Menor</p>
          <p className="text-sm font-bold text-rose-600">{formatValue(min)}</p>
          <p className="text-[9px] text-rose-400">{dadosCompletos[minIndex]?.mesAbreviado}</p>
        </div>
      </div>

      {/* Gráfico simples */}
      <div className="space-y-3">
        {dadosCompletos.map((item, index) => {
          const percentual = maxValue > 0 ? Math.max((item.valor / maxValue) * 100, item.valor > 0 ? 4 : 0) : 0
          const isHovered = hoveredIndex === index
          const hasValue = item.valor > 0

          return (
            <div
              key={item.mes}
              className={`grid grid-cols-[44px_1fr_120px] items-center gap-3 rounded-xl px-2 py-1.5 transition ${isHovered ? 'bg-sky-50' : 'hover:bg-gray-50'}`}
              onMouseEnter={() => setHoveredIndex(index)}
              onMouseLeave={() => setHoveredIndex(null)}
              onClick={() => onDataPointClick && onDataPointClick(item)}
            >
              <span className={`text-xs font-semibold ${hasValue ? 'text-gray-700' : 'text-gray-400'}`}>{item.mesAbreviado}</span>
              <div className="h-5 rounded-full bg-gray-100 overflow-hidden">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${getBarGradient(index, item.valor)} transition-all duration-300`}
                  style={{ width: `${percentual}%` }}
                />
              </div>
              <span className={`text-right text-xs font-semibold ${hasValue ? 'text-gray-900' : 'text-gray-400'}`}>
                {formatValue(item.valor)}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: DonutChart
// =============================================
const DonutChart = ({ data, title, colors = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#ec4899'] }) => {
  if (!data || data.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500 text-sm">Nenhum dado disponível</p>
      </div>
    )
  }

  const dadosFiltrados = data.filter(d => d.valor > 0)
  
  if (dadosFiltrados.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500 text-sm">Nenhum dado com valor positivo</p>
      </div>
    )
  }

  const total = dadosFiltrados.reduce((sum, d) => sum + d.valor, 0)
  
  if (total === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500 text-sm">Total zerado</p>
      </div>
    )
  }

  let startAngle = 0
  const segments = dadosFiltrados.map((item, index) => {
    const percentage = (item.valor / total) * 100
    const angle = (item.valor / total) * 360
    const endAngle = startAngle + angle
    const startRad = (startAngle - 90) * Math.PI / 180
    const endRad = (endAngle - 90) * Math.PI / 180
    const largeArc = angle > 180 ? 1 : 0
    
    const x1 = 50 + 40 * Math.cos(startRad)
    const y1 = 50 + 40 * Math.sin(startRad)
    const x2 = 50 + 40 * Math.cos(endRad)
    const y2 = 50 + 40 * Math.sin(endRad)
    
    const d = `M 50 50 L ${x1} ${y1} A 40 40 0 ${largeArc} 1 ${x2} ${y2} Z`
    
    const segment = { d, color: colors[index % colors.length], percentage, label: item.nome, valor: item.valor }
    startAngle = endAngle
    return segment
  })

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-all">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">{title}</h3>
      <div className="flex flex-col md:flex-row items-center gap-6">
        <div className="relative w-48 h-48">
          <svg viewBox="0 0 100 100" className="w-full h-full">
            {segments.map((seg, idx) => (
              <path key={idx} d={seg.d} fill={seg.color} stroke="white" strokeWidth="1.5" />
            ))}
            <circle cx="50" cy="50" r="25" fill="white" />
            <text x="50" y="48" textAnchor="middle" fontSize="12" fill="#1f2937" fontWeight="bold">
              {total > 0 ? `R$ ${total.toLocaleString('pt-BR', { minimumFractionDigits: 0 })}` : '0'}
            </text>
            <text x="50" y="60" textAnchor="middle" fontSize="7" fill="#6b7280">Total</text>
          </svg>
        </div>
        <div className="flex-1 space-y-2">
          {segments.map((seg, idx) => (
            <div key={idx} className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: seg.color }} />
                <span className="text-gray-700 truncate max-w-[120px]">{seg.label}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-gray-500 text-xs">{seg.percentage.toFixed(1)}%</span>
                <span className="font-medium text-gray-900">R$ {seg.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: MetricCardAvancado
// =============================================
const MetricCardAvancado = ({ title, value, subtitle, icon: Icon, color, change, changeLabel, onClick }) => {
  const gradients = {
    blue: 'from-sky-100 to-indigo-100',
    green: 'from-emerald-100 to-teal-100',
    red: 'from-rose-100 to-red-100',
    yellow: 'from-amber-100 to-orange-100',
    purple: 'from-purple-100 to-indigo-100',
    orange: 'from-orange-100 to-amber-100',
    teal: 'from-teal-100 to-emerald-100'
  }
  
  const iconColors = {
    blue: 'text-sky-600',
    green: 'text-emerald-600',
    red: 'text-rose-600',
    yellow: 'text-amber-600',
    purple: 'text-purple-600',
    orange: 'text-orange-600',
    teal: 'text-teal-600'
  }
  
  const gradient = gradients[color] || gradients.blue
  const iconColor = iconColors[color] || iconColors.blue
  
  return (
    <div 
      className={`bg-gradient-to-r ${gradient} border rounded-xl p-4 hover:shadow-md transition-all cursor-pointer`}
      onClick={onClick}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-gray-600 uppercase tracking-wide">{title}</p>
          <p className="text-2xl font-bold text-gray-900 mt-1 truncate">{value}</p>
          {subtitle && <p className="text-xs text-gray-500 mt-1">{subtitle}</p>}
          {change !== undefined && (
            <div className={`flex items-center gap-1 mt-1 text-xs font-medium ${change >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
              {change >= 0 ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
              {change >= 0 ? '+' : ''}{change.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}{changeLabel?.startsWith('p.p.') ? '' : '%'}
              {changeLabel && <span className="text-gray-400 font-normal">{changeLabel}</span>}
            </div>
          )}
        </div>
        <div className={`p-2.5 rounded-xl bg-white/60 backdrop-blur-sm`}>
          <Icon className={`w-5 h-5 ${iconColor}`} />
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: QuickStatCard
// =============================================
const QuickStatCard = ({ title, value, subtitle, icon: Icon, color, onClick, loading }) => {
  const gradients = {
    yellow: 'from-amber-500 to-orange-500',
    blue: 'from-sky-500 to-indigo-500',
    green: 'from-emerald-500 to-teal-500',
    red: 'from-rose-500 to-red-500',
    purple: 'from-purple-500 to-indigo-500',
    orange: 'from-orange-500 to-amber-500',
    gray: 'from-gray-500 to-gray-600',
    indigo: 'from-indigo-500 to-purple-500',
    teal: 'from-teal-500 to-emerald-500'
  }
  
  const bgColors = {
    yellow: 'bg-amber-50',
    blue: 'bg-sky-50',
    green: 'bg-emerald-50',
    red: 'bg-rose-50',
    purple: 'bg-purple-50',
    orange: 'bg-orange-50',
    gray: 'bg-gray-50',
    indigo: 'bg-indigo-50',
    teal: 'bg-teal-50'
  }
  
  const gradient = gradients[color] || gradients.blue
  const bgColor = bgColors[color] || bgColors.blue

  if (loading) {
    return (
      <div className={`${bgColor} border border-${color}-200 rounded-xl p-3 animate-pulse sm:p-5`}>
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="h-4 bg-gray-200 rounded w-24 mb-2"></div>
            <div className="h-8 bg-gray-200 rounded w-16 mb-2"></div>
            <div className="h-3 bg-gray-200 rounded w-20"></div>
          </div>
          <div className="p-3 rounded-xl bg-gray-200 w-11 h-11"></div>
        </div>
      </div>
    )
  }

  return (
    <div 
      className={`${bgColor} border border-${color}-200 rounded-xl p-3 cursor-pointer transition-all duration-200 transform hover:scale-[1.02] hover:shadow-lg sm:p-5`}
      onClick={onClick}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="mt-2 text-2xl font-bold text-gray-900 sm:text-3xl">{value}</p>
          <p className="text-xs text-gray-500 mt-1">{subtitle}</p>
        </div>
        <div className={`rounded-xl bg-gradient-to-r ${gradient} p-2 shadow-md sm:p-3`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: MetricCard
// =============================================
const MetricCard = ({ title, value, icon: Icon, color, change, prefix = '', suffix = '' }) => {
  const gradients = {
    blue: 'from-sky-500 to-indigo-500',
    green: 'from-emerald-500 to-teal-500',
    yellow: 'from-amber-500 to-orange-500',
    red: 'from-rose-500 to-red-500',
    purple: 'from-purple-500 to-indigo-500',
    indigo: 'from-indigo-500 to-purple-500',
    orange: 'from-orange-500 to-amber-500',
    teal: 'from-teal-500 to-emerald-500'
  }
  
  const gradient = gradients[color] || gradients.blue

  return (
    <div className="rounded-xl border border-gray-100 bg-white p-3 shadow-sm transition-all hover:shadow-md sm:p-5">
      <div className="flex items-center justify-between mb-4">
        <div className={`p-3 rounded-xl bg-gradient-to-r ${gradient} shadow-md`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
        {change !== undefined && (
          <span className={`text-xs font-medium flex items-center gap-1 ${change > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
            {change > 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
            {change > 0 ? '+' : ''}{change}%
          </span>
        )}
      </div>
      <h3 className="text-sm font-medium text-gray-500">{title}</h3>
      <p className="mt-1 break-words text-lg font-bold text-gray-900 sm:text-2xl">
        {prefix}{typeof value === 'number' ? value.toLocaleString('pt-BR', prefix === 'R$ ' ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : {}) : value}{suffix}
      </p>
    </div>
  )
}

// =============================================
// COMPONENTE: SimpleBarChart
// =============================================
const SimpleBarChart = ({ data, color = 'from-sky-500 to-indigo-500' }) => {
  const maxValue = Math.max(...data.map(d => d.valor || 0), 1)
  
  if (data.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500">Nenhum dado disponível para o período selecionado</p>
      </div>
    )
  }
  
  return (
    <div className="space-y-3">
      {data.map((item, index) => (
        <div key={index}>
          <div className="flex justify-between text-sm mb-1">
            <span className="text-gray-600 truncate max-w-[150px]">{item.nome || item.label}</span>
            <span className="font-semibold text-gray-900">
              R$ {(item.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
          <div className="w-full bg-gray-100 rounded-full h-2.5">
            <div 
              className={`h-2.5 rounded-full bg-gradient-to-r ${color} transition-all duration-500`}
              style={{ width: `${((item.valor || 0) / maxValue) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

// =============================================
// COMPONENTE: HorizontalBarChart
// =============================================
const HorizontalBarChart = ({ data, color = 'from-sky-500 to-indigo-500' }) => {
  if (!data || data.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500 text-sm">Nenhum dado disponível</p>
      </div>
    )
  }

  const maxValue = Math.max(...data.map(d => d.valor || 0), 1)

  return (
    <div className="space-y-3">
      {data.map((item, index) => (
        <div key={index}>
          <div className="flex justify-between text-sm mb-1">
            <span className="text-gray-700 truncate max-w-[150px]">{item.nome}</span>
            <span className="font-semibold text-gray-900">
              R$ {item.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
          <div className="w-full bg-gray-100 rounded-full h-2.5">
            <div 
              className={`h-2.5 rounded-full bg-gradient-to-r ${color} transition-all duration-500`}
              style={{ width: `${((item.valor || 0) / maxValue) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

// =============================================
// COMPONENTE: UltimasConciliacoes
// =============================================
const UltimasConciliacoes = ({ data, onView }) => {
  const getStatusBadge = (status) => {
    const config = {
      conciliada: { bg: 'bg-emerald-100', text: 'text-emerald-700', border: 'border-emerald-200' },
      pendente: { bg: 'bg-amber-100', text: 'text-amber-700', border: 'border-amber-200' },
      processada: { bg: 'bg-sky-100', text: 'text-sky-700', border: 'border-sky-200' },
      em_andamento: { bg: 'bg-sky-100', text: 'text-sky-700', border: 'border-sky-200' },
      cancelada: { bg: 'bg-rose-100', text: 'text-rose-700', border: 'border-rose-200' }
    }
    
    const labels = {
      conciliada: 'Conciliada',
      pendente: 'Pendente',
      processada: 'Processada',
      em_andamento: 'Em Andamento',
      cancelada: 'Cancelada'
    }
    
    const style = config[status] || { bg: 'bg-gray-100', text: 'text-gray-700', border: 'border-gray-200' }
    
    return (
      <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${style.bg} ${style.text} border ${style.border}`}>
        {labels[status] || status}
      </span>
    )
  }
  
  if (data.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500">Nenhuma conciliação encontrada</p>
      </div>
    )
  }
  
  return (
    <div className="overflow-x-auto overscroll-x-contain">
      <table className="w-full min-w-[680px]">
        <thead>
          <tr className="border-b border-gray-100">
            <th className="text-left py-3 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">UNIDADE</th>
            <th className="text-left py-3 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">CONVÊNIO</th>
            <th className="text-right py-3 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">VALOR</th>
            <th className="text-center py-3 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">STATUS</th>
            <th className="text-right py-3 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">AÇÕES</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {data.map((item) => (
            <tr key={item.id} className="hover:bg-gray-50 transition-colors">
              <td className="py-3 px-3 text-sm font-medium text-gray-900">{item.unidades?.nome || 'N/A'}</td>
              <td className="py-3 px-3 text-sm text-gray-600">{item.convenios?.nome || 'N/A'}</td>
              <td className="py-3 px-3 text-sm text-right font-semibold text-gray-900">
                R$ {(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </td>
              <td className="py-3 px-3 text-center">
                {getStatusBadge(item.status)}
              </td>
              <td className="py-3 px-3 text-right">
                <button 
                  onClick={() => onView && onView(item)}
                  className="p-1.5 text-sky-600 hover:text-sky-800 hover:bg-sky-50 rounded-lg transition"
                  title="Ver detalhes"
                >
                  <Eye className="w-4 h-4" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// =============================================
// COMPONENTE: GlosasRecentes
// =============================================
const GlosasRecentes = ({ data, onViewGlosa }) => {
  const grupos = agruparGlosasPorLoteConvenio(data || [])
  if (grupos.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500">Nenhuma glosa encontrada</p>
      </div>
    )
  }

  const getStatusBadge = (status) => {
    const config = {
      pendente: { bg: 'bg-amber-100', text: 'text-amber-700' },
      em_recurso: { bg: 'bg-sky-100', text: 'text-sky-700' },
      deferida: { bg: 'bg-emerald-100', text: 'text-emerald-700' },
      indeferida: { bg: 'bg-rose-100', text: 'text-rose-700' },
      cancelada: { bg: 'bg-gray-100', text: 'text-gray-700' }
    }
    const labels = {
      pendente: 'Pendente',
      em_recurso: 'Em Recurso',
      deferida: 'Deferida',
      indeferida: 'Indeferida',
      cancelada: 'Cancelada'
    }
    const style = config[status] || { bg: 'bg-gray-100', text: 'text-gray-700' }
    return <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${style.bg} ${style.text}`}>{labels[status] || status}</span>
  }

  return (
    <div className="space-y-3 max-h-[400px] overflow-y-auto">
      {grupos.slice(0, 10).map((grupo) => (
        <div
          key={grupo.id}
          className="flex items-start justify-between p-3 border border-gray-100 rounded-xl hover:bg-gray-50 cursor-pointer transition"
          onClick={() => onViewGlosa && onViewGlosa(grupo.glosaPrincipal)}
        >
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-medium text-gray-900 text-sm">{grupo.unidades?.nome || 'N/A'}</span>
              <span className="text-xs text-gray-400">•</span>
              <span className="text-xs text-gray-500">{grupo.convenios?.nome || 'N/A'}</span>
            </div>
            <p className="text-xs text-gray-700 mt-1 font-medium">Lote: {grupo.numero_lote || 'N/A'}</p>
            <p className="text-xs text-gray-500 mt-1">{grupo.quantidade_glosas} glosa(s) em aberto reunidas neste lote</p>
          </div>
          <div className="text-right ml-3 flex-shrink-0">
            <p className="font-semibold text-rose-600 text-sm">
              R$ {(grupo.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            {getStatusBadge(grupo.status)}
          </div>
        </div>
      ))}
      {grupos.length > 10 && (
        <div className="text-center text-xs text-gray-400 pt-2">+ {grupos.length - 10} lote(s) a mais</div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: ModalDetalhes
// =============================================
const ModalDetalhes = ({ isOpen, onClose, title, children, onNavigate, printButton }) => {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 backdrop-blur-sm animate-fadeIn sm:p-4">
      <div className="mx-3 w-full max-w-4xl max-h-[calc(100dvh-2rem)] overflow-hidden rounded-2xl bg-white shadow-2xl animate-scaleIn sm:mx-4">
        <div className="flex items-start justify-between gap-2 border-b bg-gradient-to-r from-sky-500 to-indigo-500 p-4 sm:items-center sm:p-5">
          <h2 className="text-lg font-bold text-white sm:text-xl">{title}</h2>
          <div className="flex items-center gap-2">
            {printButton && printButton}
            {onNavigate && (
              <button
                onClick={onNavigate}
                className="p-2 text-white hover:bg-white/20 rounded-lg transition"
                title="Ver todos"
              >
                <ExternalLink className="w-5 h-5" />
              </button>
            )}
            <button onClick={onClose} className="p-2 text-white hover:bg-white/20 rounded-lg transition">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className="max-h-[calc(100dvh-7rem)] overflow-y-auto p-4 sm:p-6">
          {children}
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: ModalDetalhesConciliacao
// =============================================
const ModalDetalhesConciliacao = ({ isOpen, onClose, conciliacao, onNavigate, tenantAtual, unidadeAtual }) => {
  const [detalhesCompletos, setDetalhesCompletos] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (isOpen && conciliacao) {
      carregarDetalhesCompletos()
    }
  }, [isOpen, conciliacao])

  const carregarDetalhesCompletos = async () => {
    setLoading(true)
    try {
      const { data: glosas } = await supabase
        .from('glosas')
        .select('*')
        .eq('conciliacao_id', conciliacao.id)
      const glosasComLotes = (glosas || []).map(glosa => ({
        ...glosa,
        numero_lote: glosa.numero_lote || conciliacao.numero_lote,
        protocolo: glosa.protocolo || conciliacao.protocolo,
        metadata: glosa.metadata || conciliacao.metadata,
        valor_cobrado: glosa.valor_cobrado || conciliacao.valor_cobrado,
        data_competencia: glosa.data_competencia || conciliacao.data_competencia,
        data_pagamento: glosa.data_pagamento || conciliacao.data_pagamento,
        conciliacoes: conciliacao
      }))
      
      const { data: recursos } = await supabase
        .from('recursos')
        .select('*')
        .eq('conciliacao_id', conciliacao.id)
      
      const { data: guias } = await supabase
        .from('guias_tiss')
        .select('*')
        .eq('conciliacao_id', conciliacao.id)
      
      setDetalhesCompletos({
        glosas: glosasComLotes || [],
        recursos: recursos || [],
        guias: guias || [],
        total_glosas: (glosas || []).reduce((sum, g) => sum + (g.valor || 0), 0),
        total_recursos: (recursos || []).reduce((sum, r) => sum + (r.valor_solicitado || 0), 0),
        total_pago_guias: (guias || []).reduce((sum, g) => sum + (g.valor_pago_guia || 0), 0),
        qtd_guias: guias?.length || 0,
        qtd_glosas_pendentes: (glosas || []).filter(g => g.status === 'pendente').length,
        qtd_recursos_abertos: (recursos || []).filter(r => r.status === 'aberto').length
      })
    } catch (error) {
      console.error('Erro ao carregar detalhes:', error)
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen || !conciliacao) return null

  const getStatusBadge = (status) => {
    const config = {
      conciliada: { bg: 'bg-emerald-100', text: 'text-emerald-700' },
      pendente: { bg: 'bg-amber-100', text: 'text-amber-700' },
      processada: { bg: 'bg-sky-100', text: 'text-sky-700' },
      em_andamento: { bg: 'bg-sky-100', text: 'text-sky-700' },
      cancelada: { bg: 'bg-rose-100', text: 'text-rose-700' }
    }
    
    const labels = {
      conciliada: 'Conciliada',
      pendente: 'Pendente',
      processada: 'Processada',
      em_andamento: 'Em Andamento',
      cancelada: 'Cancelada'
    }
    
    const style = config[status] || { bg: 'bg-gray-100', text: 'text-gray-700' }
    
    return (
      <span className={`px-3 py-1 rounded-full text-xs font-medium ${style.bg} ${style.text}`}>
        {labels[status] || status}
      </span>
    )
  }

  const valorLiquido = (conciliacao.valor_cobrado || 0) - (conciliacao.valor_glosa || 0)
  const saldoPendente = (conciliacao.valor_cobrado || 0) - (conciliacao.valor_pago || 0)

  const periodo = {
    inicio: new Date().toISOString().split('T')[0],
    fim: new Date().toISOString().split('T')[0]
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 backdrop-blur-sm animate-fadeIn sm:p-4">
      <div className="mx-3 w-full max-w-2xl max-h-[calc(100dvh-2rem)] overflow-hidden rounded-2xl bg-white shadow-2xl animate-scaleIn sm:mx-4">
        <div className="flex items-start justify-between gap-2 border-b bg-gradient-to-r from-sky-500 to-indigo-500 p-4 sm:items-center sm:p-5">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-white sm:text-xl">Detalhes da Conciliação</h2>
            <p className="text-sm text-white/80 mt-0.5">Lote: {conciliacao.numero_lote || 'N/A'}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <PrintPDFButton
              template="pagamentos"
              data={[conciliacao]}
              periodo={periodo}
              tenant={tenantAtual}
              unidade={unidadeAtual}
              title="Relatório da Conciliação"
            />
            <button
              onClick={() => onNavigate && onNavigate(`/conciliacao/resumo/${conciliacao.id}`)}
              className="p-2 text-white hover:bg-white/20 rounded-lg transition"
              title="Ver resumo completo"
            >
              <PieChart className="w-5 h-5" />
            </button>
            <button
              onClick={() => onNavigate && onNavigate(`/conciliacao/guias/${conciliacao.id}`)}
              className="p-2 text-white hover:bg-white/20 rounded-lg transition"
              title="Ver guias"
            >
              <List className="w-5 h-5" />
            </button>
            <button onClick={onClose} className="p-2 text-white hover:bg-white/20 rounded-lg transition">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        
        <div className="max-h-[calc(100dvh-10rem)] overflow-y-auto p-4 sm:p-6">
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader className="w-8 h-8 animate-spin text-sky-600" />
            </div>
          ) : (
            <>
              <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                <div className="bg-gray-50 p-4 rounded-xl">
                  <p className="text-xs text-gray-500 mb-1">Unidade</p>
                  <p className="font-medium text-gray-900">{conciliacao.unidades?.nome || 'N/A'}</p>
                </div>
                <div className="bg-gray-50 p-4 rounded-xl">
                  <p className="text-xs text-gray-500 mb-1">Convênio</p>
                  <p className="font-medium text-gray-900">{conciliacao.convenios?.nome || 'N/A'}</p>
                </div>
              </div>

              <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
                <div className="bg-gray-50 p-3 rounded-xl">
                  <p className="text-xs text-gray-500 mb-1">Competência</p>
                  <p className="font-medium text-gray-900">
                    {conciliacao.data_competencia ? new Date(conciliacao.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}
                  </p>
                </div>
                <div className="bg-gray-50 p-3 rounded-xl">
                  <p className="text-xs text-gray-500 mb-1">Processamento</p>
                  <p className="font-medium text-gray-900">
                    {conciliacao.data_processamento ? new Date(conciliacao.data_processamento).toLocaleDateString('pt-BR') : 'N/A'}
                  </p>
                </div>
                <div className="bg-gray-50 p-3 rounded-xl">
                  <p className="text-xs text-gray-500 mb-1">Previsão Pagamento</p>
                  <p className="font-medium text-gray-900">
                    {conciliacao.data_pagamento ? new Date(conciliacao.data_pagamento).toLocaleDateString('pt-BR') : 'N/A'}
                  </p>
                </div>
              </div>

              <div className="bg-gradient-to-r from-sky-50 to-indigo-50 rounded-xl p-5 mb-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Valor Cobrado</p>
                    <p className="text-2xl font-bold text-gray-900">
                      R$ {(conciliacao.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Valor Pago</p>
                    <p className="text-2xl font-bold text-emerald-600">
                      R$ {(conciliacao.valor_pago || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Valor Líquido</p>
                    <p className="text-lg font-bold text-sky-600">
                      R$ {valorLiquido.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Saldo Pendente</p>
                    <p className="text-lg font-bold text-amber-600">
                      R$ {saldoPendente.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-amber-50 p-4 rounded-xl border border-amber-200">
                  <p className="text-xs text-amber-700 mb-1">Valor em Glosa</p>
                  <p className="text-xl font-bold text-amber-800">
                    R$ {(conciliacao.valor_glosa || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                  {detalhesCompletos?.qtd_glosas_pendentes > 0 && (
                    <button 
                      onClick={() => onNavigate && onNavigate(`/conciliacao/glosas/${conciliacao.id}`)}
                      className="mt-2 text-xs text-amber-700 hover:text-amber-900 underline flex items-center gap-1"
                    >
                      {detalhesCompletos.qtd_glosas_pendentes} glosa(s) pendente(s) →
                    </button>
                  )}
                </div>
                <div className="bg-purple-50 p-4 rounded-xl border border-purple-200">
                  <p className="text-xs text-purple-700 mb-1">Valor em Recurso</p>
                  <p className="text-xl font-bold text-purple-800">
                    R$ {(conciliacao.valor_recurso || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                  {detalhesCompletos?.qtd_recursos_abertos > 0 && (
                    <button 
                      onClick={() => onNavigate && onNavigate(`/conciliacao/recursos/${conciliacao.id}`)}
                      className="mt-2 text-xs text-purple-700 hover:text-purple-900 underline flex items-center gap-1"
                    >
                      {detalhesCompletos.qtd_recursos_abertos} recurso(s) aberto(s) →
                    </button>
                  )}
                </div>
              </div>

              {detalhesCompletos && (
                <div className="bg-gray-50 rounded-xl p-4 mb-6">
                  <h4 className="font-medium text-sm mb-3 text-gray-900">Resumo das Guias</h4>
                  <div className="grid grid-cols-1 gap-3 text-center sm:grid-cols-3">
                    <div>
                      <p className="text-xs text-gray-500">Total de Guias</p>
                      <p className="text-lg font-bold text-gray-900">{detalhesCompletos.qtd_guias}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Valor Pago nas Guias</p>
                      <p className="text-lg font-bold text-emerald-600">
                        R$ {detalhesCompletos.total_pago_guias.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Valor Total Glosas</p>
                      <p className="text-lg font-bold text-rose-600">
                        R$ {detalhesCompletos.total_glosas.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                    </div>
                  </div>
                  <button 
                    onClick={() => onNavigate && onNavigate(`/conciliacao/guias/${conciliacao.id}`)}
                    className="mt-3 w-full text-center text-sm text-sky-600 hover:text-sky-800 flex items-center justify-center gap-1"
                  >
                    <List className="w-4 h-4" /> Ver todas as guias
                  </button>
                </div>
              )}

              <div className="border-t border-gray-100 pt-4">
                <div className="flex items-center justify-between mb-4">
                  <p className="text-sm font-medium text-gray-700">Status</p>
                  {getStatusBadge(conciliacao.status)}
                </div>
                
                {conciliacao.observacoes && (
                  <div className="bg-gray-50 p-4 rounded-xl">
                    <p className="text-xs text-gray-500 mb-1">Observações</p>
                    <p className="text-sm text-gray-700">{conciliacao.observacoes}</p>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
        
        <div className="flex flex-col-reverse gap-2 rounded-b-2xl border-t bg-gray-50 p-4 sm:flex-row sm:justify-end sm:gap-3 sm:p-5">
          <button
            onClick={() => onNavigate && onNavigate(`/conciliacao/detalhes/${conciliacao.id}`)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 px-4 py-2 text-white shadow-sm transition hover:from-sky-600 hover:to-indigo-600 sm:w-auto"
          >
            <ExternalLink className="w-4 h-4" /> Ver Conciliação Completa
          </button>
          <button
            onClick={onClose}
            className="w-full rounded-xl border border-gray-200 px-4 py-2 text-gray-700 transition hover:bg-white sm:w-auto"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: ModalDetalhesGlosa
// =============================================
const ModalDetalhesGlosa = ({ isOpen, onClose, glosa, navigate, tenantAtual, unidadeAtual }) => {
  const [guiaInfo, setGuiaInfo] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (isOpen && glosa?.guia_tiss_id) {
      carregarInfoGuia()
    }
  }, [isOpen, glosa])

  const carregarInfoGuia = async () => {
    setLoading(true)
    try {
      const { data: guia, error } = await supabase
        .from('guias_tiss')
        .select(`
          id,
          numero_guia,
          numero_guia_prestador,
          valor_total_guia,
          valor_pago_guia,
          valor_glosa_guia,
          status,
          data_realizacao,
          procedimentos,
          itens
        `)
        .eq('id', glosa.guia_tiss_id)
        .single()

      if (error) throw error
      setGuiaInfo(guia)
    } catch (error) {
      console.error('Erro ao carregar informações da guia:', error)
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen || !glosa) return null

  const itensGlosados = []
  
  if (glosa.metadata?.itens && Array.isArray(glosa.metadata.itens)) {
    itensGlosados.push(...glosa.metadata.itens)
  }
  
  if (guiaInfo?.itens && Array.isArray(guiaInfo.itens)) {
    const itensComGlosa = guiaInfo.itens.filter(item => item.valor_glosa > 0)
    itensGlosados.push(...itensComGlosa)
  }
  
  if (guiaInfo?.procedimentos && Array.isArray(guiaInfo.procedimentos)) {
    const procedimentosComGlosa = guiaInfo.procedimentos.filter(proc => proc.valor_glosa > 0)
    itensGlosados.push(...procedimentosComGlosa)
  }

  const itensUnicos = itensGlosados.reduce((acc, item) => {
    const key = item.sequencial_item || item.codigo_procedimento
    if (!acc.find(i => (i.sequencial_item || i.codigo_procedimento) === key)) {
      acc.push(item)
    }
    return acc
  }, [])

  const periodo = {
    inicio: new Date().toISOString().split('T')[0],
    fim: new Date().toISOString().split('T')[0]
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 backdrop-blur-sm animate-fadeIn sm:p-4">
      <div className="flex max-h-[calc(100dvh-1rem)] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl animate-scaleIn sm:max-h-[90vh] sm:max-w-4xl">
        <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-amber-500 to-orange-500">
          <div>
            <h3 className="font-bold text-xl text-white flex items-center gap-2">
              <AlertCircle className="w-5 h-5" />
              Detalhes da Glosa
            </h3>
            <p className="text-white/80 text-sm mt-0.5">
              {glosa.unidades?.nome || 'N/A'} • {glosa.convenios?.nome || 'N/A'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <PrintPDFButton
              template="glosas"
              data={[glosa]}
              periodo={periodo}
              tenant={tenantAtual}
              unidade={unidadeAtual}
              title="Relatório de Glosa"
            />
            <button onClick={onClose} className="p-1.5 hover:bg-white/20 rounded-xl transition">
              <X className="w-5 h-5 text-white" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto max-h-[calc(90vh-100px)]">
          <div className="p-5 bg-gradient-to-r from-amber-50 to-orange-50 border-b">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="text-center">
                <p className="text-xs text-gray-500">Valor da Glosa</p>
                <p className="text-2xl font-bold text-rose-600">
                  R$ {(glosa.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
              <div className="text-center">
                <p className="text-xs text-gray-500">Código da Glosa</p>
                <p className="text-lg font-bold text-gray-900">{glosa.codigo_glosa || 'N/A'}</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-gray-500">Data de Cadastro</p>
                <p className="text-lg font-bold text-gray-900">
                  {glosa.created_at ? new Date(glosa.created_at).toLocaleDateString('pt-BR') : 'N/A'}
                </p>
              </div>
              <div className="text-center">
                <p className="text-xs text-gray-500">Número da Guia</p>
                <p className="text-lg font-bold text-gray-900">
                  {guiaInfo?.numero_guia || glosa.metadata?.numero_guia || 'N/A'}
                </p>
              </div>
            </div>
          </div>

          <div className="p-5 border-b">
            <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
              <FileText className="w-4 h-4 text-amber-600" />
              Descrição
            </h4>
            <p className="text-gray-700 bg-gray-50 p-3 rounded-lg">
              {glosa.descricao || glosa.motivo || 'Sem descrição'}
            </p>
          </div>

          <div className="p-5">
            <h4 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Layers className="w-5 h-5 text-amber-600" />
              Itens Glosados
              <span className="px-2 py-0.5 bg-amber-100 text-amber-700 rounded-full text-xs">
                {itensUnicos.length} itens
              </span>
            </h4>

            {loading ? (
              <div className="flex justify-center py-8">
                <Loader className="w-8 h-8 animate-spin text-amber-600" />
              </div>
            ) : itensUnicos.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-gray-500">Nenhum item glosado encontrado</p>
              </div>
            ) : (
              <div className="space-y-3">
                {itensUnicos.map((item, idx) => (
                  <div key={idx} className="border border-gray-200 rounded-xl overflow-hidden hover:bg-gray-50 transition">
                    <div className="bg-gray-50 p-3 flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <FileSpreadsheet className="w-4 h-4 text-gray-500" />
                        <span className="font-mono text-sm font-medium text-gray-900">
                          {item.codigo_procedimento || 'N/A'}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-gray-500">
                          {item.descricao_procedimento || item.descricao || 'Procedimento'}
                        </span>
                      </div>
                    </div>
                    
                    <div className="p-3">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                        <div>
                          <p className="text-xs text-gray-500">Data</p>
                          <p className="font-medium">
                            {item.data_realizacao ? new Date(item.data_realizacao).toLocaleDateString('pt-BR') : 'N/A'}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Quantidade</p>
                          <p className="font-medium">{item.quantidade || 1}</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Valor Informado</p>
                          <p className="font-medium">
                            R$ {(item.valor_informado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Valor Glosado</p>
                          <p className="font-medium text-rose-600">
                            R$ {(item.valor_glosa || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </p>
                        </div>
                      </div>
                      {item.codigo_glosa && (
                        <div className="mt-2 text-xs text-gray-500">
                          Código da Glosa: {item.codigo_glosa}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="p-5 border-t bg-gray-50 flex justify-end gap-3 rounded-b-2xl">
          <button
            onClick={() => {
              onClose()
              if (glosa?.conciliacao_id) {
                navigate(`/conciliacao/glosas/${glosa.conciliacao_id}`)
              }
            }}
            className="px-4 py-2 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-xl hover:from-amber-600 hover:to-orange-600 transition flex items-center gap-2 shadow-sm"
          >
            <ExternalLink className="w-4 h-4" /> Ver Todas as Glosas
          </button>
          <button onClick={onClose} className="px-4 py-2 border border-gray-200 text-gray-700 rounded-xl hover:bg-white transition">
            Fechar
          </button>
        </div>
      </div>
    </div>
  )
}


// No dashboard, as glosas são apresentadas por lote + convênio, não por guia/item.
const agruparGlosasPorLoteConvenio = (glosas = []) => {
  const grupos = new Map()
  for (const glosa of glosas || []) {
    const numeroLote = String(glosa.numero_lote || glosa.conciliacoes?.numero_lote || '').trim()
    const convenioId = String(glosa.convenio_id || glosa.convenios?.id || '')
    // Sem lote identificado, manter registros separados para não unir dados diferentes por engano.
    const chave = numeroLote ? JSON.stringify([numeroLote.toLocaleUpperCase('pt-BR'), convenioId]) : `sem-lote:${glosa.id}`
    if (!grupos.has(chave)) {
      grupos.set(chave, {
        ...glosa,
        id: `lote-convenio:${chave}`,
        numero_lote: numeroLote || 'Lote não identificado',
        valor: 0,
        quantidade_glosas: 0,
        glosas: [],
        glosaPrincipal: glosa
      })
    }
    const grupo = grupos.get(chave)
    grupo.valor += normalizarNumeroDashboard(glosa.valor)
    grupo.quantidade_glosas += 1
    grupo.glosas.push(glosa)
    // Mantém a unidade e o convênio disponíveis no resumo, sem dividir o grupo por guia.
    if (!grupo.unidades && glosa.unidades) grupo.unidades = glosa.unidades
    if (!grupo.convenios && glosa.convenios) grupo.convenios = glosa.convenios
  }
  return [...grupos.values()].sort((a, b) => b.valor - a.valor)
}

const enriquecerGlosasComConciliacoes = async (glosas = []) => {
  const conciliacaoIds = [...new Set((glosas || []).map(g => g.conciliacao_id).filter(Boolean))]
  if (conciliacaoIds.length === 0) return glosas || []

  const { data: conciliacoes, error } = await supabase
    .from('conciliacoes')
    .select('id, numero_lote, protocolo, metadata, valor_cobrado, data_competencia, data_pagamento')
    .in('id', conciliacaoIds)

  if (error) {
    console.error('Erro ao buscar lotes das glosas:', error)
    return glosas || []
  }

  const conciliacoesPorId = new Map((conciliacoes || []).map(conciliacao => [conciliacao.id, conciliacao]))
  return (glosas || []).map(glosa => {
    const conciliacao = conciliacoesPorId.get(glosa.conciliacao_id)
    if (!conciliacao) return glosa

    return {
      ...glosa,
      numero_lote: glosa.numero_lote || conciliacao.numero_lote,
      protocolo: glosa.protocolo || conciliacao.protocolo,
      metadata: glosa.metadata || conciliacao.metadata,
      valor_cobrado: glosa.valor_cobrado || conciliacao.valor_cobrado,
      data_competencia: glosa.data_competencia || conciliacao.data_competencia,
      data_pagamento: glosa.data_pagamento || conciliacao.data_pagamento,
      conciliacoes: conciliacao
    }
  })
}

// =============================================
// FUNÇÃO: buscar dados SEM filtro de período para os modais
// =============================================
const paginarDashboard = async query => {
    const rows = []
    const ordered = query.order('id')
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await ordered.range(offset, offset + 499)
      if (error) throw error
      rows.push(...(data || []))
      if ((data || []).length < 500) return rows
    }
  }

const buscarDadosSemPeriodo = async (tenantId, unidadeId, convenioId) => {
  const erros = {}
  const seguro = async (chave, fn) => { try { return await fn() } catch (error) { console.error('Erro no atalho '+chave, error); erros[chave] = true; return [] } }
  try {
    // Buscar TODAS as glosas pendentes (sem filtro de data)
    let queryGlosas = supabase
      .from('glosas')
      .select(`
        id,
        valor,
        descricao,
        motivo,
        codigo_glosa,
        status,
        created_at,
        conciliacao_id,
        unidades (id, nome),
        convenios (id, nome)
      `)
      .eq('tenant_id', tenantId)
      .eq('status', 'pendente')
      .order('created_at', { ascending: false })
    
    if (unidadeId) {
      queryGlosas = queryGlosas.eq('unidade_id', unidadeId)
    }
    if (convenioId) {
      queryGlosas = queryGlosas.eq('convenio_id', convenioId)
    }
    
    const glosasComLotes = await seguro('glosas', async () => enriquecerGlosasComConciliacoes(await paginarDashboard(queryGlosas)))
    
    // Buscar TODAS as conciliações pendentes (sem filtro de data)
    let queryConciliacoes = supabase
      .from('conciliacoes')
      .select(`
        id,
        numero_lote,
        valor_cobrado,
        valor_pago,
        data_competencia,
        data_processamento,
        data_pagamento,
        data_pagamento_realizada,
        status,
        protocolo,
        metadata,
        unidades (id, nome),
        convenios (id, nome)
      `)
      .eq('tenant_id', tenantId)
      .in('status', ['pendente', 'processada'])
      .order('created_at', { ascending: false })
    
    if (unidadeId) {
      queryConciliacoes = queryConciliacoes.eq('unidade_id', unidadeId)
    }
    if (convenioId) {
      queryConciliacoes = queryConciliacoes.eq('convenio_id', convenioId)
    }
    
    const conciliacoes = await seguro('pagamentos', () => paginarDashboard(queryConciliacoes))
    
    // Buscar TODOS os recursos em aberto (sem filtro de data)
    let queryRecursos = supabase
      .from('recursos')
      .select(`
        id,
        valor_solicitado,
        status,
        numero_protocolo,
        data_envio,
        data_protocolo,
        justificativa,
        created_at,
        conciliacao_id,
        unidades (id, nome),
        glosas (valor, descricao, codigo_glosa, guia_tiss_id, metadata),
        conciliacoes!inner(convenio_id, numero_lote, protocolo, data_competencia, valor_cobrado, valor_glosa_original, valor_glosa_aceito, valor_recurso, valor_recurso_deferido, valor_recurso_indeferido, valor_recurso_em_aberto, convenios(*))
      `)
      .eq('tenant_id', tenantId)
      .in('status', ['aberto', 'em_analise', 'protocolado'])
      .order('created_at', { ascending: false })
    
    if (unidadeId) {
      queryRecursos = queryRecursos.eq('unidade_id', unidadeId)
    }
    if (convenioId) {
      queryRecursos = queryRecursos.eq('conciliacoes.convenio_id', convenioId)
    }
    
    const recursos = await seguro('recursos', () => paginarDashboard(queryRecursos))
    // Enriquecimento opcional: falha na consulta de guias não impede a carteira.
    const idsGuias = [...new Set(recursos.map(r=>r.glosas?.guia_tiss_id).filter(Boolean))]
    const guiasMap = new Map()
    try {
      for(let i=0;i<idsGuias.length;i+=100){
        const {data,error}=await supabase.from('guias_tiss').select('id, numero_guia_prestador, numero_guia_operadora, nome_beneficiario').eq('tenant_id',tenantId).in('id',idsGuias.slice(i,i+100))
        if(error) throw error
        for(const g of data || []) guiasMap.set(g.id,g)
      }
    } catch(error){console.warn('Detalhamento de guias indisponível',error)}
    for(const r of recursos) if(r.glosas) r.glosas={...r.glosas,guias_tiss:guiasMap.get(r.glosas.guia_tiss_id)}
    
    // Buscar conciliações SEM nota fiscal (sem filtro de data)
    let queryNotas = supabase
      .from('conciliacoes')
      .select(`
        id,
        numero_lote,
        valor_cobrado,
        data_competencia,
        data_processamento,
        status,
        metadata,
        unidades (id, nome),
        convenios (id, nome)
      `)
      .eq('tenant_id', tenantId)
      .in('status', ['processada', 'conciliada', 'pendente'])
    
    if (unidadeId) {
      queryNotas = queryNotas.eq('unidade_id', unidadeId)
    }
    if (convenioId) {
      queryNotas = queryNotas.eq('convenio_id', convenioId)
    }
    
    const concNotas = await seguro('notas', () => paginarDashboard(queryNotas))
    
    const semNota = (concNotas || []).filter(conc => {
      let metadata = conc.metadata || {}
      if (typeof metadata === 'string') { try { metadata = JSON.parse(metadata) } catch { erros.notas = true; return false } }
      const notaFiscal = metadata?.nota_fiscal
      if (!notaFiscal) return true
      const temNumero = notaFiscal.numero && notaFiscal.numero.toString().trim() !== ''
      const temUrl = notaFiscal.url_arquivo && notaFiscal.url_arquivo.toString().trim() !== ''
      return !(temNumero || temUrl)
    })
    
    // Buscar conciliações SEM protocolo (sem filtro de data)
    const semProtocolo = (conciliacoes || []).filter(conc => !conc.protocolo || String(conc.protocolo).trim() === '')
    
    if (erros.pagamentos) erros.protocolos = true
    return {
      erros,
      glosas: glosasComLotes || [],
      conciliacoesPendentes: conciliacoes || [],
      recursos: recursos || [],
      semNota: semNota || [],
      semProtocolo: semProtocolo || []
    }
  } catch (error) {
    console.error('Erro ao buscar dados sem período:', error)
    return {
      glosas: [],
      conciliacoesPendentes: [],
      recursos: [],
      semNota: [],
      semProtocolo: []
    }
  }
}

// =============================================
// COMPONENTE PRINCIPAL: Dashboard
// =============================================
export default function Dashboard() {
  const navigate = useNavigate()
  const { tenantAtual, unidadeAtual, unidades } = useTenant()
  
  const [loading, setLoading] = useState(true)
  const [erroDashboard, setErroDashboard] = useState('')
  const requestDashboard = _useRef(0)
  const [loadingAnos, setLoadingAnos] = useState(true)
  const [anosDisponiveis, setAnosDisponiveis] = useState([])
  const [mesSelecionado, setMesSelecionado] = useState(new Date().getMonth())
  const [anoSelecionado, setAnoSelecionado] = useState(new Date().getFullYear())
  const [anoGraficoSelecionado, setAnoGraficoSelecionado] = useState(new Date().getFullYear())
  const [convenioSelecionado, setConvenioSelecionado] = useState('')
  const [conveniosDisponiveis, setConveniosDisponiveis] = useState([])
  const [loadingConvenios, setLoadingConvenios] = useState(true)
  
  const [_conciliacoesPendentesData, setConciliacoesPendentesData] = useState([])
  const [_conciliacoesSemProtocoloData, setConciliacoesSemProtocoloData] = useState([])
  const [_conciliacoesSemNotaData, setConciliacoesSemNotaData] = useState([])
  const [_todasGlosasData, setTodasGlosasData] = useState([])
  const [_recursosData, setRecursosData] = useState([])
  
  // Dados para os modais (SEM PERÍODO)
  const [dadosModais, setDadosModais] = useState({
    glosas: [],
    conciliacoesPendentes: [],
    recursos: [],
    semNota: [],
    semProtocolo: []
  })
  
  const [totaisGerais, setTotaisGerais] = useState({
    total_glosas: 0,
    total_pagamentos_pendentes: 0,
    total_recursos: 0,
    total_notas_fiscais: 0,
    total_sem_protocolo: 0,
    valor_total_glosas: 0
  })
  
  const [stats, setStats] = useState({
    total_conciliado: 0,
    total_cobrado: 0,
    total_glosas: 0,
    total_recursos: 0,
    qtd_conciliacoes: 0,
    qtd_conciliacoes_pendentes: 0,
    qtd_conciliacoes_concluidas: 0,
    taxa_glosa: 0
  })
  
  const [_quickStats, setQuickStats] = useState({
    glosas_abertas: 0,
    pagamentos_pendentes: 0,
    recursos_abertos: 0,
    notas_fiscais: 0,
    sem_protocolo: 0
  })
  
  const [metricasAvancadas, setMetricasAvancadas] = useState({
    ticketMedioGeral: 0,
    ticketMedioPorConvenio: [],
    ticketMedioPorUnidade: [],
    taxaAprovacaoRecursos: 0,
    eficienciaConciliacao: 0,
    tempoMedioPagamento: 0,
    glosasPorConvenio: [],
    performanceConvenios: []
  })
  
  const [conciliacoesRecentes, setConciliacoesRecentes] = useState([])
  const [glosasRecentes, setGlosasRecentes] = useState([])
  const [faturamentoConvenio, setFaturamentoConvenio] = useState([])
  const [faturamentoUnidade, setFaturamentoUnidade] = useState([])
  const [evolucaoMensal, setEvolucaoMensal] = useState([])
  const [modalConciliacaoOpen, setModalConciliacaoOpen] = useState(false)
  const [conciliacaoSelecionada, setConciliacaoSelecionada] = useState(null)
  
  const [modalOpen, setModalOpen] = useState(false)
  const [modalTitle, setModalTitle] = useState('')
  const [modalContent, setModalContent] = useState(null)
  const [modalNavigateTo, setModalNavigateTo] = useState(null)
  const [modalPrintButton, setModalPrintButton] = useState(null)
  const [modalGlosaOpen, setModalGlosaOpen] = useState(false)
  const [glosaSelecionada, setGlosaSelecionada] = useState(null)

  // =============================================
  // FUNÇÕES DE BUSCA
  // =============================================
  
  const getPeriodo = (ano = anoSelecionado, mes = mesSelecionado) => {
    const inicio = new Date(Date.UTC(ano, mes, 1))
    const fim = new Date(Date.UTC(ano, mes + 1, 0))
    return { inicio: inicio.toISOString().slice(0,10), fim: fim.toISOString().slice(0,10) }
  }

  const buscarConveniosDisponiveis = async () => {
    if (!tenantAtual?.id) {
      setConveniosDisponiveis([])
      return []
    }

    setLoadingConvenios(true)
    try {
      const { data, error } = await supabase
        .from('convenios')
        .select('id, nome')
        .eq('tenant_id', tenantAtual.id)
        .order('nome', { ascending: true })

      if (error) throw error
      const lista = data || []
      setConveniosDisponiveis(lista)

      if (convenioSelecionado && !lista.some((item) => item.id === convenioSelecionado)) {
        setConvenioSelecionado('')
      }

      return lista
    } catch (error) {
      console.error('Erro ao buscar convênios:', error)
      setConveniosDisponiveis([])
      return []
    } finally {
      setLoadingConvenios(false)
    }
  }

  const buscarAnosDisponiveis = async () => {
    if (!tenantAtual?.id) return []
    
    setLoadingAnos(true)
    try {
      let query = supabase
        .from('conciliacoes')
        .select('data_competencia')
        .eq('tenant_id', tenantAtual.id)
        .not('data_competencia', 'is', null)
      
      if (unidadeAtual?.id) {
        query = query.eq('unidade_id', unidadeAtual.id)
      }
      if (convenioSelecionado) {
        query = query.eq('convenio_id', convenioSelecionado)
      }
      
      const { data, error } = await query
      if (error) throw error
      
      const anos = new Set()
      data?.forEach(item => {
        if (item.data_competencia) {
          const ano = new Date(item.data_competencia).getFullYear()
          anos.add(ano)
        }
      })
      
      const anosArray = Array.from(anos).sort((a, b) => b - a)
      if (anosArray.length === 0) anosArray.push(new Date().getFullYear())
      
      setAnosDisponiveis(anosArray)
      if (!anosArray.includes(anoSelecionado) && anosArray.length > 0) {
        setAnoSelecionado(anosArray[0])
      }
      if (!anosArray.includes(anoGraficoSelecionado) && anosArray.length > 0) {
        setAnoGraficoSelecionado(anosArray[0])
      }
      return anosArray
    } catch (error) {
      console.error('Erro ao buscar anos:', error)
      return [new Date().getFullYear()]
    } finally {
      setLoadingAnos(false)
    }
  }

  const carregarDadosModais = async (request) => {
    try {
      const tenantId = tenantAtual.id
      const unidadeId = unidadeAtual?.id
      const dados = await buscarDadosSemPeriodo(tenantId, unidadeId, convenioSelecionado)
      if (request === requestDashboard.current) setDadosModais(dados)
    } catch (error) {
      console.error('Erro ao carregar dados dos modais:', error)
    }
  }

  // =============================================
  // FUNÇÕES DE BUSCA COM PERÍODO
  // =============================================
  
  const buscarConciliacoesPorPeriodo = async (tenantId, unidadeId, periodo = getPeriodo()) => {
    const { inicio, fim } = periodo
    
    let query = supabase
      .from('conciliacoes')
      .select(`
        id,
        numero_lote,
        valor_cobrado,
        valor_pago,
        valor_glosa,
        valor_recurso,
        data_competencia,
        data_processamento,
        data_pagamento,
        data_pagamento_realizada,
        status,
        observacoes,
        protocolo,
        metadata,
        created_at,
        unidades (id, nome),
        convenios (id, nome)
      `)
      .eq('tenant_id', tenantId)
      .gte('data_competencia', inicio)
      .lte('data_competencia', fim)
    
    if (unidadeId) {
      query = query.eq('unidade_id', unidadeId)
    }
    if (convenioSelecionado) {
      query = query.eq('convenio_id', convenioSelecionado)
    }
    
    const rows = []
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await query.order('id').range(offset, offset + 499)
      if (error) throw error
      rows.push(...(data || []))
      if ((data || []).length < 500) return rows
    }
  }

  const buscarNotasFiscaisPendentes = async (tenantId, unidadeId) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    
    const semNota = conciliacoesPeriodo.filter(conc => {
      if (!['processada', 'conciliada', 'pendente'].includes(conc.status)) return false
      
      let metadata = conc.metadata
      if (typeof metadata === 'string') {
        try {
          metadata = JSON.parse(metadata)
        } catch (e) {
          metadata = {}
        }
      }
      
      const notaFiscal = metadata?.nota_fiscal
      
      if (!notaFiscal) return true
      
      const temNumero = notaFiscal.numero && notaFiscal.numero.toString().trim() !== ''
      const temUrl = notaFiscal.url_arquivo && notaFiscal.url_arquivo.toString().trim() !== ''
      const temDataEmissao = notaFiscal.data_emissao && notaFiscal.data_emissao.toString().trim() !== ''
      const temNotaFiscal = temNumero || temUrl || temDataEmissao
      
      return !temNotaFiscal
    })
    
    return semNota
  }

  const buscarSemProtocolo = async (tenantId, unidadeId) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    return conciliacoesPeriodo.filter(conc => !conc.protocolo || conc.protocolo.trim() === '')
  }

  const buscarStats = async (tenantId, unidadeId) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    
    const total_cobrado = conciliacoesPeriodo.reduce((sum, c) => sum + normalizarNumeroDashboard(c.valor_cobrado), 0)
    const total_conciliado = conciliacoesPeriodo.reduce((sum, c) => sum + normalizarNumeroDashboard(c.valor_pago), 0)
    const total_glosas = conciliacoesPeriodo.reduce((sum, c) => sum + normalizarNumeroDashboard(c.valor_glosa), 0)
    const qtd_conciliacoes = conciliacoesPeriodo.length
    const qtd_conciliacoes_pendentes = conciliacoesPeriodo.filter(c => c.status === 'pendente').length
    const qtd_conciliacoes_concluidas = conciliacoesPeriodo.filter(c => c.status === 'conciliada').length
    const taxa_glosa = total_cobrado > 0 ? (total_glosas / total_cobrado) * 100 : 0
    
    return {
      total_conciliado,
      total_cobrado,
      total_glosas,
      total_recursos: conciliacoesPeriodo.reduce((sum,c) => sum + normalizarNumeroDashboard(c.valor_recurso),0),
      qtd_conciliacoes,
      qtd_conciliacoes_pendentes,
      qtd_conciliacoes_concluidas,
      taxa_glosa: taxa_glosa.toFixed(1)
    }
  }

  const buscarConciliacoesRecentes = async (tenantId, unidadeId, limit = 5) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    return [...conciliacoesPeriodo].sort((a,b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))).slice(0, limit)
  }

  const buscarGlosasRecentes = async (tenantId, unidadeId, limit = 10) => {
    const { inicio, fim } = getPeriodo()
    
    let query = supabase
      .from('glosas')
      .select(`
        id,
        valor,
        descricao,
        motivo,
        codigo_glosa,
        status,
        created_at,
        conciliacao_id,
        unidades (id, nome),
        convenios (id, nome)
      `)
      .eq('tenant_id', tenantId)
      .gte('created_at', inicio)
      .lte('created_at', fim)
      .order('created_at', { ascending: false })
      .limit(limit)
    
    if (unidadeId) {
      query = query.eq('unidade_id', unidadeId)
    }
    if (convenioSelecionado) {
      query = query.eq('convenio_id', convenioSelecionado)
    }
    
    const { data, error } = await query
    if (error) throw error
    return await enriquecerGlosasComConciliacoes(data || [])
  }

  const buscarRecursos = async (tenantId, unidadeId, statusList) => {
    const { inicio, fim } = getPeriodo()
    
    let query = supabase
      .from('recursos')
      .select(`
        id,
        valor_solicitado,
        status,
        numero_protocolo,
        data_envio,
        data_protocolo,
        justificativa,
        created_at,
        conciliacao_id,
        unidades (id, nome),
        glosas (valor, descricao),
        conciliacoes!inner(convenio_id, numero_lote, protocolo, data_competencia, valor_cobrado, valor_glosa_original, valor_glosa_aceito, valor_recurso, valor_recurso_deferido, valor_recurso_indeferido, valor_recurso_em_aberto, convenios(*))
      `)
      .eq('tenant_id', tenantId)
      .in('status', statusList)
      .gte('created_at', inicio)
      .lte('created_at', fim)
    
    if (unidadeId) {
      query = query.eq('unidade_id', unidadeId)
    }
    if (convenioSelecionado) {
      query = query.eq('conciliacoes.convenio_id', convenioSelecionado)
    }
    
    const { data, error } = await query
    if (error) throw error
    return data || []
  }

  const buscarConciliacoesPendentes = async (tenantId, unidadeId, statusList) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    return conciliacoesPeriodo.filter(c => statusList.includes(c.status))
  }

  const buscarTodasGlosas = async (tenantId, unidadeId, status) => {
    const { inicio, fim } = getPeriodo()
    
    let query = supabase
      .from('glosas')
      .select(`
        id,
        valor,
        descricao,
        codigo_glosa,
        status,
        created_at,
        conciliacao_id,
        unidades (id, nome),
        convenios (id, nome)
      `)
      .eq('tenant_id', tenantId)
      .eq('status', status)
      .gte('created_at', inicio)
      .lte('created_at', fim)
    
    if (unidadeId) {
      query = query.eq('unidade_id', unidadeId)
    }
    if (convenioSelecionado) {
      query = query.eq('convenio_id', convenioSelecionado)
    }
    
    const { data, error } = await query
    if (error) throw error
    return await enriquecerGlosasComConciliacoes(data || [])
  }

  const buscarFaturamentoPorConvenio = async (tenantId, unidadeId) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    
    const conveniosMap = new Map()
    conciliacoesPeriodo.forEach(item => {
      const nome = item.convenios?.nome || 'Outros'
      const valor = item.valor_cobrado || 0
      conveniosMap.set(nome, (conveniosMap.get(nome) || 0) + valor)
    })
    
    return Array.from(conveniosMap.entries())
      .map(([nome, valor]) => ({ nome, valor }))
      .sort((a, b) => b.valor - a.valor)
      .slice(0, 5)
  }

  const buscarFaturamentoPorUnidade = async (tenantId) => {
    const { inicio, fim } = getPeriodo()
    
    let query = supabase
      .from('conciliacoes')
      .select(`
        valor_cobrado,
        unidade_id,
        unidades!inner (
          id,
          nome,
          cidade,
          uf
        )
      `)
      .eq('tenant_id', tenantId)
      .gte('data_competencia', inicio)
      .lte('data_competencia', fim)
    
    if (convenioSelecionado) {
      query = query.eq('convenio_id', convenioSelecionado)
    }

    const { data, error } = await query
    
    if (error) {
      console.error('Erro ao buscar faturamento por unidade:', error)
      return []
    }
    
    const unidadesMap = new Map()
    
    data?.forEach(item => {
      if (item.unidades && item.unidades.nome) {
        const unidadeNome = item.unidades.nome
        const valor = item.valor_cobrado || 0
        
        if (!unidadesMap.has(unidadeNome)) {
          unidadesMap.set(unidadeNome, {
            nome: unidadeNome,
            valor: 0,
            cidade: item.unidades.cidade,
            uf: item.unidades.uf,
            id: item.unidade_id
          })
        }
        unidadesMap.get(unidadeNome).valor += valor
      }
    })
    
    return Array.from(unidadesMap.values())
      .sort((a, b) => b.valor - a.valor)
  }

  const buscarEvolucaoMensal = async (tenantId, unidadeId) => {
    const anos = []
    
    // Buscar anos disponíveis nos dados
    let queryAnos = supabase
      .from('conciliacoes')
      .select('data_competencia')
      .eq('tenant_id', tenantId)
      .not('data_competencia', 'is', null)
    
    if (unidadeId) {
      queryAnos = queryAnos.eq('unidade_id', unidadeId)
    }
    if (convenioSelecionado) {
      queryAnos = queryAnos.eq('convenio_id', convenioSelecionado)
    }
    
    const { data: anosData } = await queryAnos
    
    if (anosData) {
      const anosSet = new Set()
      anosData.forEach(item => {
        if (item.data_competencia) {
          const ano = new Date(item.data_competencia).getFullYear()
          anosSet.add(ano)
        }
      })
      anos.push(...Array.from(anosSet).sort((a, b) => b - a))
    }
    
    if (anos.length === 0) {
      anos.push(new Date().getFullYear())
    }
    
    // Usar o ano mais recente ou o selecionado
    const anoParaBuscar = anoGraficoSelecionado || anos[0]
    
    const _mesesNomes = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
    const resultado = []
    
    for (let i = 0; i < 12; i++) {
      const mes = i + 1
      const mesStr = String(mes).padStart(2, '0')
      const inicio = `${anoParaBuscar}-${mesStr}-01`
      const fim = `${anoParaBuscar}-${mesStr}-${new Date(anoParaBuscar, mes, 0).getDate()}`
      
      let query = supabase
        .from('conciliacoes')
        .select('valor_cobrado')
        .eq('tenant_id', tenantId)
        .gte('data_competencia', inicio)
        .lte('data_competencia', fim)
      
      if (unidadeId) {
        query = query.eq('unidade_id', unidadeId)
      }
      if (convenioSelecionado) {
        query = query.eq('convenio_id', convenioSelecionado)
      }
      
      const { data: conciliacoesMes } = await query
      const total = (conciliacoesMes || []).reduce((sum, c) => sum + normalizarNumeroDashboard(c.valor_cobrado), 0)
      
      resultado.push({
        mes: `${mes}/${anoParaBuscar}`,
        valor: total || 0
      })
    }
    
    return resultado
  }


  const buscarTotaisGerais = async (tenantId, unidadeId) => {
      let queryGlosas = supabase
        .from('glosas')
        .select('id, valor, convenio_id, conciliacao_id', { count: 'exact' })
        .eq('tenant_id', tenantId)
        .eq('status', 'pendente')
      
      if (unidadeId) {
        queryGlosas = queryGlosas.eq('unidade_id', unidadeId)
      }
      if (convenioSelecionado) {
        queryGlosas = queryGlosas.eq('convenio_id', convenioSelecionado)
      }
      
      const glosas = await paginarDashboard(queryGlosas)
      const glosasComLotes = await enriquecerGlosasComConciliacoes(glosas || [])
      const totalGlosas = agruparGlosasPorLoteConvenio(glosasComLotes).length
      const valorTotalGlosas = (glosas || []).reduce((sum, g) => sum + normalizarNumeroDashboard(g.valor), 0)
      
      let queryPagamentos = supabase
        .from('conciliacoes')
        .select('id, status', { count: 'exact' })
        .eq('tenant_id', tenantId)
        .eq('status', 'pendente')
      
      if (unidadeId) {
        queryPagamentos = queryPagamentos.eq('unidade_id', unidadeId)
      }
      if (convenioSelecionado) {
        queryPagamentos = queryPagamentos.eq('convenio_id', convenioSelecionado)
      }
      
      const pagamentos = await paginarDashboard(queryPagamentos)
      
      const totalPagamentos = pagamentos?.length || 0
      
      let queryRecursos = supabase
        .from('recursos')
        .select('id, conciliacao_id, conciliacoes!inner(convenio_id)', { count: 'exact' })
        .eq('tenant_id', tenantId)
        .in('status', ['aberto', 'em_analise', 'protocolado'])
      
      if (unidadeId) {
        queryRecursos = queryRecursos.eq('unidade_id', unidadeId)
      }
      if (convenioSelecionado) {
        queryRecursos = queryRecursos.eq('conciliacoes.convenio_id', convenioSelecionado)
      }
      
      const recursos = await paginarDashboard(queryRecursos)
      
      const totalRecursos = new Set((recursos || []).map(r => r.conciliacao_id || r.id)).size
      
      let queryNotas = supabase
        .from('conciliacoes')
        .select('id, metadata, protocolo', { count: 'exact' })
        .eq('tenant_id', tenantId)
        .in('status', ['processada', 'conciliada', 'pendente'])
      
      if (unidadeId) {
        queryNotas = queryNotas.eq('unidade_id', unidadeId)
      }
      if (convenioSelecionado) {
        queryNotas = queryNotas.eq('convenio_id', convenioSelecionado)
      }
      
      const conciliacoes = await paginarDashboard(queryNotas)
      
      const semNota = conciliacoes?.filter(conc => {
        const metadata = typeof conc.metadata === 'string' ? JSON.parse(conc.metadata || '{}') : conc.metadata || {}
        const notaFiscal = metadata?.nota_fiscal
        if (!notaFiscal) return true
        const temNumero = notaFiscal.numero && notaFiscal.numero.toString().trim() !== ''
        const temUrl = notaFiscal.url_arquivo && notaFiscal.url_arquivo.toString().trim() !== ''
        return !(temNumero || temUrl)
      }) || []
      
      const totalNotas = semNota.length
      const semProtocolo = conciliacoes?.filter(conc => !conc.protocolo || conc.protocolo.trim() === '') || []
      const totalSemProtocolo = semProtocolo.length
      
      return {
        total_glosas: totalGlosas,
        total_pagamentos_pendentes: totalPagamentos,
        total_recursos: totalRecursos,
        total_notas_fiscais: totalNotas,
        total_sem_protocolo: totalSemProtocolo,
        valor_total_glosas: valorTotalGlosas
      }
  }

  const buscarMetricasAvancadas = async (tenantId, unidadeId) => {
      const { inicio } = getPeriodo()
      
      const conciliacoes = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
      const anteriores = await buscarConciliacoesPorPeriodo(tenantId, unidadeId, getPeriodo(anoSelecionado, mesSelecionado - 1))
      const anteriorCobrado = anteriores.reduce((sum,c) => sum + normalizarNumeroDashboard(c.valor_cobrado), 0)
      const anteriorPago = anteriores.reduce((sum,c) => sum + normalizarNumeroDashboard(c.valor_pago), 0)
      const eficienciaAnterior = anteriorCobrado > 0 ? anteriorPago / anteriorCobrado * 100 : null

      let queryRecursos = supabase
        .from('recursos')
        .select('id, valor_solicitado, valor_deferido, status, conciliacao_id, conciliacoes!inner(convenio_id)')
        .eq('tenant_id', tenantId)
        .gte('created_at', inicio)
        .lt('created_at', new Date(Date.UTC(anoSelecionado, mesSelecionado + 1, 1)).toISOString().slice(0,10))
      
      if (unidadeId) {
        queryRecursos = queryRecursos.eq('unidade_id', unidadeId)
      }
      if (convenioSelecionado) {
        queryRecursos = queryRecursos.eq('conciliacoes.convenio_id', convenioSelecionado)
      }
      
      const recursos = []
      for (let offset = 0; ; offset += 500) {
        const { data, error } = await queryRecursos.order('id').range(offset, offset + 499)
        if (error) throw error
        recursos.push(...(data || []))
        if ((data || []).length < 500) break
      }
      
      const totalCobrado = conciliacoes?.reduce((sum, c) => sum + normalizarNumeroDashboard(c.valor_cobrado), 0) || 0
      const totalConciliações = conciliacoes?.length || 0
      const ticketMedioGeral = totalConciliações > 0 ? totalCobrado / totalConciliações : 0
      
      const conveniosMap = new Map()
      conciliacoes?.forEach(c => {
        const nome = c.convenios?.nome || 'Outros'
        if (!conveniosMap.has(nome)) {
          conveniosMap.set(nome, { total: 0, qtd: 0 })
        }
        conveniosMap.get(nome).total += normalizarNumeroDashboard(c.valor_cobrado)
        conveniosMap.get(nome).qtd += 1
      })
      
      const ticketMedioPorConvenio = Array.from(conveniosMap.entries())
        .map(([nome, data]) => ({
          nome,
          valor: data.qtd > 0 ? data.total / data.qtd : 0,
          qtd: data.qtd,
          total: data.total
        }))
        .sort((a, b) => b.valor - a.valor)
        .slice(0, 5)
      
      const unidadesMap = new Map()
      conciliacoes?.forEach(c => {
        const nome = c.unidades?.nome || 'Outras'
        if (!unidadesMap.has(nome)) {
          unidadesMap.set(nome, { total: 0, qtd: 0 })
        }
        unidadesMap.get(nome).total += normalizarNumeroDashboard(c.valor_cobrado)
        unidadesMap.get(nome).qtd += 1
      })
      
      const ticketMedioPorUnidade = Array.from(unidadesMap.entries())
        .map(([nome, data]) => ({
          nome,
          valor: data.qtd > 0 ? data.total / data.qtd : 0,
          qtd: data.qtd,
          total: data.total
        }))
        .sort((a, b) => b.valor - a.valor)
        .slice(0, 5)
      
      const totalRecursos = recursos?.length || 0
      const recursosDeferidos = recursos?.filter(r => r.status === 'deferido' || r.status === 'parcialmente_deferido') || []
      const taxaAprovacaoRecursos = totalRecursos > 0 ? (recursosDeferidos.length / totalRecursos) * 100 : 0
      
      const totalPago = conciliacoes?.reduce((sum, c) => sum + normalizarNumeroDashboard(c.valor_pago), 0) || 0
      const eficienciaConciliacao = totalCobrado > 0 ? (totalPago / totalCobrado) * 100 : 0
      
      const tempoMedioPagamento = calcularTempoMedioPagamentoRealizado(conciliacoes || [])
      
      const glosasPorConvenioMap = new Map()
      conciliacoes?.forEach(c => {
        const nome = c.convenios?.nome || 'Outros'
        if (!glosasPorConvenioMap.has(nome)) {
          glosasPorConvenioMap.set(nome, { valor: 0, qtd: 0 })
        }
        glosasPorConvenioMap.get(nome).valor += normalizarNumeroDashboard(c.valor_glosa)
        glosasPorConvenioMap.get(nome).qtd += 1
      })
      
      const glosasPorConvenio = Array.from(glosasPorConvenioMap.entries())
        .map(([nome, data]) => ({
          nome,
          valor: data.valor,
          qtd: data.qtd,
          media: data.qtd > 0 ? data.valor / data.qtd : 0
        }))
        .sort((a, b) => b.valor - a.valor)
        .slice(0, 5)
      
      const performanceConvenios = Array.from(conveniosMap.entries()).map(([nome, data]) => {
        const glosaData = glosasPorConvenioMap.get(nome) || { valor: 0 }
        const taxaGlosa = data.total > 0 ? (glosaData.valor / data.total) * 100 : 0
        return {
          nome,
          total: data.total,
          glosa: glosaData.valor,
          taxaGlosa,
          qtd: data.qtd,
          ticketMedio: data.qtd > 0 ? data.total / data.qtd : 0
        }
      }).sort((a, b) => a.taxaGlosa - b.taxaGlosa).slice(0, 5)
      
      return {
        ticketMedioGeral,
        ticketMedioPorConvenio,
        ticketMedioPorUnidade,
        taxaAprovacaoRecursos,
        eficienciaConciliacao,
        variacaoEficiencia: eficienciaAnterior === null || totalCobrado <= 0 ? null : Math.round((eficienciaConciliacao - eficienciaAnterior)*10)/10,
        tempoMedioPagamento,
        glosasPorConvenio,
        performanceConvenios
      }
  }

  // =============================================
  // CARREGAR DADOS
  // =============================================
  const carregarDados = async () => {
    const request = ++requestDashboard.current
    if (!tenantAtual?.id) return
    setLoading(true)
    setErroDashboard('')
    try {
      const tenantId = tenantAtual.id
      const unidadeId = unidadeAtual?.id

      const [
        statsData,
        conciliacoes,
        glosas,
        recursos,
        fatConv,
        fatUnid,
        evolucao,
        conciliacoesPendentes,
        notasFiscaisPendentes,
        semProtocolo,
        todasGlosas,
        totaisGerais,
        metricas
      ] = await Promise.all([
        buscarStats(tenantId, unidadeId),
        buscarConciliacoesRecentes(tenantId, unidadeId, 5),
        buscarGlosasRecentes(tenantId, unidadeId, 10),
        buscarRecursos(tenantId, unidadeId, ['aberto', 'em_analise', 'protocolado']),
        buscarFaturamentoPorConvenio(tenantId, unidadeId),
        buscarFaturamentoPorUnidade(tenantId),
        buscarEvolucaoMensal(tenantId, unidadeId),
        buscarConciliacoesPendentes(tenantId, unidadeId, ['pendente', 'processada']),
        buscarNotasFiscaisPendentes(tenantId, unidadeId),
        buscarSemProtocolo(tenantId, unidadeId),
        buscarTodasGlosas(tenantId, unidadeId, 'pendente'),
        buscarTotaisGerais(tenantId, unidadeId),
        buscarMetricasAvancadas(tenantId, unidadeId)
      ])

      if (request !== requestDashboard.current) return
      if (statsData) setStats(statsData)
      if (totaisGerais) setTotaisGerais(totaisGerais)
      if (metricas) setMetricasAvancadas(metricas)
      
      const quickStatsCalculated = {
        glosas_abertas: (todasGlosas || []).length,
        pagamentos_pendentes: (conciliacoesPendentes || []).filter(c => c.status === 'pendente').length,
        recursos_abertos: (recursos || []).filter(r => r.status === 'aberto').length,
        notas_fiscais: (notasFiscaisPendentes || []).length,
        sem_protocolo: (semProtocolo || []).length
      }
      
      setQuickStats(quickStatsCalculated)
      
      setConciliacoesRecentes(conciliacoes || [])
      setGlosasRecentes(glosas || [])
      setFaturamentoConvenio(fatConv || [])
      setFaturamentoUnidade(fatUnid || [])
      setEvolucaoMensal(evolucao || [])
      
      setConciliacoesPendentesData(conciliacoesPendentes || [])
      setConciliacoesSemProtocoloData(semProtocolo || [])
      setConciliacoesSemNotaData(notasFiscaisPendentes || [])
      setTodasGlosasData(todasGlosas || [])
      setRecursosData(recursos || [])

      // Carregar dados para os modais (SEM PERÍODO)
      await carregarDadosModais(request)

    } catch (error) {
      if (request === requestDashboard.current) setErroDashboard(error.message || 'Falha ao carregar dados financeiros.')
    } finally {
      if (request === requestDashboard.current) setLoading(false)
    }
  }

  const handleRefresh = () => {
    carregarDados()
  }

  const handleExportar = async () => {
    try {
      if (!tenantAtual?.id) {
        notify.error('Organização não identificada para exportação.')
        return
      }

      const conciliacoes = await buscarConciliacoesPorPeriodo(tenantAtual.id, unidadeAtual?.id)
      if (!conciliacoes.length) {
        notify.info('Não há conciliações no período selecionado para exportar.')
        return
      }

      const csv = '\uFEFF' + gerarCsvDashboard(conciliacoes)
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = nomeArquivoDashboard({
        ano: anoSelecionado,
        mes: mesSelecionado,
        unidadeNome: unidadeAtual?.nome,
      })
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      notify.success('Relatório CSV exportado com sucesso.')
    } catch (error) {
      console.error('Erro ao exportar Dashboard:', error)
      notify.error(error?.message || 'Não foi possível exportar o relatório.')
    }
  }

  const handleViewConciliacao = (conciliacao) => {
    setConciliacaoSelecionada(conciliacao)
    setModalConciliacaoOpen(true)
  }

  const handleViewGlosa = (glosa) => {
    setGlosaSelecionada(glosa)
    setModalGlosaOpen(true)
  }

  const handleNavigate = (path) => {
    setModalOpen(false)
    setModalConciliacaoOpen(false)
    setModalGlosaOpen(false)
    navigate(path)
  }

  const handleQuickStatClick = (type) => {
    if (dadosModais.erros?.[type]) {
      setModalTitle('Falha ao carregar detalhes')
      setModalNavigateTo(null)
      setModalPrintButton(null)
      setModalContent(<p className="p-4 text-red-700">Não foi possível consultar todos os registros deste atalho. Atualize a dashboard e tente novamente.</p>)
      setModalOpen(true)
      return
    }
    const periodo = getPeriodo()
    
    switch(type) {
      case 'glosas': {
        const glosasAgrupadas = agruparGlosasPorLoteConvenio(dadosModais.glosas)
        const printButton = (
          <PrintPDFButton
            template="glosas"
            data={glosasAgrupadas}
            periodo={periodo}
            tenant={tenantAtual}
            unidade={unidadeAtual}
            title="Relatório de Glosas em Aberto"
          />
        )
        
        setModalTitle(`Glosas em Aberto por Lote e Convênio (${glosasAgrupadas.length})`)
        setModalNavigateTo('/conciliacao')
        setModalPrintButton(printButton)
        setModalContent(
          <GlosasRecentes 
            data={dadosModais.glosas} 
            onViewGlosa={(item) => {
              setModalOpen(false)
              handleViewGlosa(item)
            }}
          />
        )
        break
      }
        
      case 'pagamentos': {
        const printButton = (
          <PrintPDFButton
            template="pagamentos"
            data={dadosModais.conciliacoesPendentes}
            periodo={periodo}
            tenant={tenantAtual}
            unidade={unidadeAtual}
            title="Relatório de Pagamentos Pendentes"
          />
        )
        
        const pendentes = dadosModais.conciliacoesPendentes.filter(c => c.status === 'pendente')
        
        setModalTitle(`Pagamentos Pendentes (${pendentes.length})`)
        setModalNavigateTo('/conciliacao')
        setModalPrintButton(printButton)
        setModalContent(
          <div className="space-y-3">
            {pendentes.map((conc) => {
              const dataPrevisao = conc.data_pagamento ? new Date(conc.data_pagamento) : null
              const hoje = new Date()
              let statusPagamento = ''
              let statusColor = ''
              
              if (dataPrevisao) {
                const diffTime = dataPrevisao - hoje
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
                
                if (diffDays < 0) {
                  statusPagamento = `Atrasado há ${Math.abs(diffDays)} dias`
                  statusColor = 'text-rose-600'
                } else if (diffDays === 0) {
                  statusPagamento = 'Vence hoje!'
                  statusColor = 'text-amber-600 font-bold'
                } else if (diffDays <= 5) {
                  statusPagamento = `Vence em ${diffDays} dias`
                  statusColor = 'text-amber-500'
                } else {
                  statusPagamento = `Previsão: ${dataPrevisao.toLocaleDateString('pt-BR')}`
                  statusColor = 'text-gray-500'
                }
              } else {
                statusPagamento = 'Sem previsão'
                statusColor = 'text-gray-400'
              }
              
              return (
                <div 
                  key={conc.id} 
                  className="flex items-start justify-between p-3 border border-gray-100 rounded-xl hover:bg-gray-50 cursor-pointer transition"
                  onClick={() => {
                    setModalOpen(false)
                    navigate(`/conciliacao/detalhes/${conc.id}`)
                  }}
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium text-gray-900">{conc.unidades?.nome || 'N/A'}</span>
                      <span className="text-xs text-gray-400">•</span>
                      <span className="text-xs text-gray-500">{conc.convenios?.nome || 'N/A'}</span>
                    </div>
                    <p className="text-xs text-gray-500">Lote: {conc.numero_lote || 'Não informado'}</p>
                    <p className="text-xs text-gray-500">Competência: {conc.data_competencia ? new Date(conc.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</p>
                    {conc.data_pagamento && (
                      <p className={`text-xs font-medium ${statusColor} mt-1 flex items-center gap-1`}>
                        <Calendar className="w-3 h-3" />
                        {statusPagamento}
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-amber-600">
                      R$ {conc.valor_cobrado?.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      conc.status === 'pendente' ? 'bg-amber-100 text-amber-700' : 'bg-sky-100 text-sky-700'
                    }`}>
                      {conc.status === 'pendente' ? 'Aguardando' : 'Em processamento'}
                    </span>
                  </div>
                </div>
              )
            })}
            {pendentes.length === 0 && (
              <p className="text-center text-gray-500 py-8">Nenhum pagamento pendente</p>
            )}
          </div>
        )
        break
      }
        
      case 'recursos': {
        setModalTitle('Central de Recursos em Aberto')
        setModalNavigateTo('/conciliacao')
        setModalPrintButton(null)
        setModalContent(<RecursosAbertosPreview data={dadosModais.recursos} periodo={periodo} tenant={tenantAtual} unidade={unidadeAtual} />)
        break
      }

      case 'notas': {
        const printButton = (
          <PrintPDFButton
            template="notas"
            data={dadosModais.semNota}
            periodo={periodo}
            tenant={tenantAtual}
            unidade={unidadeAtual}
            title="Relatório de Notas Fiscais Pendentes"
          />
        )
        
        setModalTitle(`Notas Fiscais Pendentes (${dadosModais.semNota.length})`)
        setModalNavigateTo('/conciliacao')
        setModalPrintButton(printButton)
        setModalContent(
          <div className="space-y-3">
            {dadosModais.semNota.map((conc) => {
              return (
                <div key={conc.id} className="flex items-center justify-between p-3 border border-gray-100 rounded-xl hover:bg-gray-50 transition">
                  <div>
                    <p className="font-medium text-gray-900">{conc.unidades?.nome || 'N/A'}</p>
                    <p className="text-sm text-gray-500">{conc.convenios?.nome || 'N/A'}</p>
                    <p className="text-xs text-gray-400">Competência: {conc.data_competencia ? new Date(conc.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</p>
                    <p className="text-xs text-gray-400">Lote: {conc.numero_lote || 'N/A'}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-gray-700 mb-2">
                      R$ {(conc.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                    <button 
                      onClick={() => {
                        setModalOpen(false)
                        navigate(`/conciliacao/upload-nota-fiscal/${conc.id}`)
                      }}
                      className="text-xs bg-gradient-to-r from-sky-500 to-indigo-500 text-white px-3 py-1.5 rounded-lg hover:from-sky-600 hover:to-indigo-600 transition shadow-sm"
                    >
                      Adicionar Nota Fiscal
                    </button>
                  </div>
                </div>
              )
            })}
            {dadosModais.semNota.length === 0 && (
              <p className="text-center text-gray-500 py-8">Nenhuma nota fiscal pendente</p>
            )}
          </div>
        )
        break
      }
        
      case 'protocolos': {
        const printButton = (
          <PrintPDFButton
            template="protocolos"
            data={dadosModais.semProtocolo}
            periodo={periodo}
            tenant={tenantAtual}
            unidade={unidadeAtual}
            title="Relatório de Protocolos Pendentes"
          />
        )
        
        setModalTitle(`Registros sem Protocolo (${dadosModais.semProtocolo.length})`)
        setModalNavigateTo('/conciliacao')
        setModalPrintButton(printButton)
        setModalContent(
          <div className="space-y-3">
            {dadosModais.semProtocolo.map((conc) => {
              return (
                <div key={conc.id} className="flex items-center justify-between p-3 border border-gray-100 rounded-xl hover:bg-gray-50 transition">
                  <div>
                    <p className="font-medium text-gray-900">{conc.unidades?.nome || 'N/A'}</p>
                    <p className="text-sm text-gray-500">{conc.convenios?.nome || 'N/A'}</p>
                    <p className="text-xs text-gray-400">Competência: {conc.data_competencia ? new Date(conc.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</p>
                    <p className="text-xs text-gray-400">Lote: {conc.numero_lote || 'N/A'}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-gray-700 mb-2">
                      R$ {(conc.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                    <button 
                      onClick={() => {
                        setModalOpen(false)
                        navigate(`/conciliacao/upload-protocolo/${conc.id}`)
                      }}
                      className="text-xs bg-gradient-to-r from-sky-500 to-indigo-500 text-white px-3 py-1.5 rounded-lg hover:from-sky-600 hover:to-indigo-600 transition shadow-sm"
                    >
                      Adicionar Protocolo
                    </button>
                  </div>
                </div>
              )
            })}
            {dadosModais.semProtocolo.length === 0 && (
              <p className="text-center text-gray-500 py-8">Nenhum registro sem protocolo</p>
            )}
          </div>
        )
        break
      }
    }
    
    setModalOpen(true)
  }

  // =============================================
  // INICIALIZAÇÃO
  // =============================================
  useEffect(() => {
    if (tenantAtual?.id) {
      const init = async () => {
        await Promise.all([buscarConveniosDisponiveis(), buscarAnosDisponiveis()])
        await carregarDados()
      }
      init()
    }
  }, [tenantAtual, unidadeAtual])

  useEffect(() => {
    if (tenantAtual?.id && !loadingAnos) {
      carregarDados()
    }
  }, [mesSelecionado, anoSelecionado, convenioSelecionado])

  useEffect(() => {
    if (tenantAtual?.id && !loadingAnos) {
      carregarDados()
    }
  }, [anoGraficoSelecionado])

  const saldoReceber = (stats.total_cobrado || 0) - (stats.total_conciliado || 0)
  const mesAtual = meses.find(m => m.value === mesSelecionado)?.label || ''

  if (erroDashboard && !loading) {
    return <div className="p-6"><div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-rose-800"><h2 className="font-bold">Não foi possível carregar o dashboard</h2><p className="mt-2 text-sm">{erroDashboard}. Os totais não serão exibidos como zero.</p><button type="button" onClick={handleRefresh} className="mt-3 rounded-lg bg-white px-3 py-2 text-sm font-semibold">Tentar novamente</button></div></div>
  }
  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gradient-to-br from-gray-50 to-gray-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-sky-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Carregando dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-3 sm:p-6 lg:p-8">
      {/* Header */}
      <div className="mb-6 sm:mb-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="flex items-center gap-2 bg-gradient-to-r from-sky-700 to-indigo-700 bg-clip-text text-2xl font-bold text-transparent sm:text-3xl lg:text-4xl">
              <DashboardGeralIcon className="h-8 w-8 shrink-0 text-blue-700"/>Dashboard Financeiro
              <Sparkles className="w-6 h-6 text-amber-500" />
            </h1>
            <p className="text-gray-600 mt-1 flex items-center gap-2 flex-wrap">
              <Shield className="w-4 h-4 text-sky-500" />
              {tenantAtual?.nome || 'Grupo Hospitalar'} • 
              {unidadeAtual ? unidadeAtual.nome : `${unidades.length} unidade${unidades.length !== 1 ? 's' : ''}`}
            </p>
          </div>
          
          <div className="flex w-full items-center gap-2 sm:w-auto sm:gap-3">
            <button 
              onClick={handleRefresh}
              className="p-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition shadow-sm"
              title="Atualizar dados"
            >
              <RefreshCw className="w-4 h-4 text-gray-600" />
            </button>
            
            <button 
              data-manual-id="dashboard-exportar"
              onClick={handleExportar}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 px-4 py-2 font-medium text-white shadow-md transition hover:from-sky-600 hover:to-indigo-600 sm:flex-none"
            >
              <Download className="w-4 h-4" />
              <span className="text-sm">Exportar</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filtro de Mês/Ano */}
      <div className="mb-6">
        <MonthYearFilter 
          mesSelecionado={mesSelecionado}
          anoSelecionado={anoSelecionado}
          setMesSelecionado={setMesSelecionado}
          setAnoSelecionado={setAnoSelecionado}
          convenioSelecionado={convenioSelecionado}
          setConvenioSelecionado={setConvenioSelecionado}
          conveniosDisponiveis={conveniosDisponiveis}
          onFilter={carregarDados}
          anosDisponiveis={anosDisponiveis}
          loadingAnos={loadingAnos}
          loadingConvenios={loadingConvenios}
        />
      </div>

      {/* Quick Stats Cards - SEM PERÍODO */}
      <p className="mb-2 text-xs font-semibold text-slate-500">Pendências gerais · todas as competências (unidade e convênio selecionados)</p>
      <div data-manual-id="dashboard-indicadores" className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5 lg:gap-4">
        <QuickStatCard
          title="Lotes com Glosas em Aberto"
          value={totaisGerais.total_glosas}
          subtitle={`R$ ${(totaisGerais.valor_total_glosas || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} em glosas`}
          icon={AlertCircle}
          color="yellow"
          onClick={() => handleQuickStatClick('glosas')}
          loading={loading}
        />
        <QuickStatCard
          title="Pagamentos Pendentes"
          value={totaisGerais.total_pagamentos_pendentes}
          subtitle="em aberto"
          icon={CreditCard}
          color="orange"
          onClick={() => handleQuickStatClick('pagamentos')}
          loading={loading}
        />
        <QuickStatCard
          title="Recursos em Aberto"
          value={totaisGerais.total_recursos}
          subtitle="aguardando"
          icon={FileWarning}
          color="purple"
          onClick={() => handleQuickStatClick('recursos')}
          loading={loading}
        />
        <QuickStatCard
          title="Notas Fiscais"
          value={totaisGerais.total_notas_fiscais}
          subtitle="para emissão"
          icon={Receipt}
          color="blue"
          onClick={() => handleQuickStatClick('notas')}
          loading={loading}
        />
        <QuickStatCard
          title="Sem Protocolos"
          value={totaisGerais.total_sem_protocolo}
          subtitle="registros"
          icon={Hash}
          color="gray"
          onClick={() => handleQuickStatClick('protocolos')}
          loading={loading}
        />
      </div>

      {/* Resumo Financeiro */}
      <p className="mb-2 text-xs font-semibold text-slate-500">Indicadores da competência · {mesAtual}/{anoSelecionado}</p>
      <div className="mb-6 rounded-2xl bg-gradient-to-r from-sky-600 to-indigo-700 p-4 text-white shadow-lg sm:p-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-6">
          <div>
            <p className="text-sky-100 text-sm mb-1">Saldo a Receber</p>
            <p className="text-3xl font-bold">
              R$ {saldoReceber.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <p className="text-sky-200 text-xs mt-1">
              {stats.total_cobrado > 0 ? ((saldoReceber / stats.total_cobrado) * 100).toFixed(1) : 0}% do total faturado
            </p>
          </div>
          <div>
            <p className="text-sky-100 text-sm mb-1">Total Faturado</p>
            <p className="text-2xl font-semibold">
              R$ {(stats.total_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <p className="text-sky-200 text-xs mt-1">
              {mesAtual}/{anoSelecionado}
            </p>
          </div>
          <div className="flex items-center justify-start md:justify-end">
            <div className="text-left md:text-right">
              <p className="text-sky-100 text-sm mb-1">Taxa de Glosa</p>
              <p className="text-2xl font-bold">{stats.taxa_glosa}%</p>
              <p className="text-sky-200 text-xs mt-1">R$ {(stats.total_glosas || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} em glosas</p>
            </div>
          </div>
        </div>
      </div>

      {/* Cards de Métricas */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        <MetricCard 
          title="Total Faturado"
          value={stats.total_cobrado || 0}
          icon={DollarSign}
          color="blue"
          prefix="R$ "
        />
        <MetricCard 
          title="Total Conciliado"
          value={stats.total_conciliado || 0}
          icon={CheckCircle}
          color="green"
          prefix="R$ "
        />
        <MetricCard 
          title="Total em Glosas"
          value={stats.total_glosas || 0}
          icon={AlertCircle}
          color="yellow"
          prefix="R$ "
        />
        <MetricCard 
          title="Conciliações"
          value={stats.qtd_conciliacoes || 0}
          icon={FileText}
          color="purple"
        />
      </div>

      {/* Métricas Avançadas */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <MetricCardAvancado
          title="Ticket Médio"
          value={`R$ ${metricasAvancadas.ticketMedioGeral.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={Calculator}
          color="blue"
          subtitle="por conciliação"
        />
        <MetricCardAvancado
          title="Eficiência Conciliação"
          value={`${metricasAvancadas.eficienciaConciliacao.toFixed(1)}%`}
          icon={Target}
          color="green"
          subtitle="percentual pago"
          change={metricasAvancadas.variacaoEficiencia ?? undefined}
          changeLabel="p.p. vs mês anterior"
        />
        <MetricCardAvancado
          title="Taxa Aprovação Recursos"
          value={`${metricasAvancadas.taxaAprovacaoRecursos.toFixed(1)}%`}
          icon={Award}
          color="purple"
          subtitle="recursos deferidos"
        />
        <MetricCardAvancado
          title="Tempo Médio Pagamento"
          value={`${metricasAvancadas.tempoMedioPagamento.toFixed(0)} dias`}
          icon={Clock}
          color="orange"
          subtitle="pagamento efetivo após processamento"
        />
      </div>

      {/* Ticket Médio por Convênio e Unidade */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-purple-600" />
              Ticket Médio por Convênio
            </h3>
            <span className="text-xs text-gray-500">{mesAtual}/{anoSelecionado}</span>
          </div>
          {metricasAvancadas.ticketMedioPorConvenio.length > 0 ? (
            <HorizontalBarChart 
              data={metricasAvancadas.ticketMedioPorConvenio} 
              color="from-purple-500 to-indigo-500"
            />
          ) : (
            <p className="text-gray-500 text-center py-8">Nenhum dado disponível</p>
          )}
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Building2 className="w-5 h-5 text-emerald-600" />
              Ticket Médio por Unidade
            </h3>
            <span className="text-xs text-gray-500">{mesAtual}/{anoSelecionado}</span>
          </div>
          {metricasAvancadas.ticketMedioPorUnidade.length > 0 ? (
            <HorizontalBarChart 
              data={metricasAvancadas.ticketMedioPorUnidade} 
              color="from-emerald-500 to-teal-500"
            />
          ) : (
            <p className="text-gray-500 text-center py-8">Nenhum dado disponível</p>
          )}
        </div>
      </div>

      {/* Performance dos Convênios e Glosas por Convênio */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-emerald-600" />
              Performance dos Convênios
            </h3>
            <span className="text-xs text-gray-500">{mesAtual}/{anoSelecionado}</span>
          </div>
          {metricasAvancadas.performanceConvenios.length > 0 ? (
            <div className="space-y-4">
              {metricasAvancadas.performanceConvenios.map((conv, idx) => (
                <div key={idx} className="border-b border-gray-100 pb-3 last:border-0">
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-medium text-gray-900">{conv.nome}</span>
                    <span className={`text-sm font-bold ${conv.taxaGlosa < 5 ? 'text-emerald-600' : conv.taxaGlosa < 10 ? 'text-amber-600' : 'text-rose-600'}`}>
                      {conv.taxaGlosa.toFixed(1)}% glosa
                    </span>
                  </div>
                  <div className="flex flex-wrap justify-between gap-1 text-xs text-gray-500">
                    <span>Ticket: R$ {conv.ticketMedio.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    <span>{conv.qtd} lote(s)</span>
                    <span>Total: R$ {conv.total.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-1.5 mt-1">
                    <div 
                      className={`h-1.5 rounded-full ${conv.taxaGlosa < 5 ? 'bg-emerald-500' : conv.taxaGlosa < 10 ? 'bg-amber-500' : 'bg-rose-500'}`}
                      style={{ width: `${Math.min(conv.taxaGlosa * 10, 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-8">Nenhum dado disponível</p>
          )}
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-rose-600" />
              Glosas por Convênio
            </h3>
            <span className="text-xs text-gray-500">{mesAtual}/{anoSelecionado}</span>
          </div>
          {metricasAvancadas.glosasPorConvenio.length > 0 ? (
            <DonutChart 
              data={metricasAvancadas.glosasPorConvenio} 
              title="Distribuição de Glosas por Convênio"
            />
          ) : (
            <p className="text-gray-500 text-center py-8">Nenhum dado disponível</p>
          )}
        </div>
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Faturamento por Convênio</h3>
            <span className="text-xs text-gray-500">{mesAtual}/{anoSelecionado}</span>
          </div>
          {faturamentoConvenio.length > 0 ? (
            <SimpleBarChart data={faturamentoConvenio} />
          ) : (
            <p className="text-gray-500 text-center py-8">Nenhum dado disponível</p>
          )}
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Faturamento por Unidade</h3>
            <span className="text-xs text-gray-500">{mesAtual}/{anoSelecionado}</span>
          </div>
          {faturamentoUnidade.length > 0 ? (
            <SimpleBarChart data={faturamentoUnidade} color="from-emerald-500 to-teal-500" />
          ) : (
            <p className="text-gray-500 text-center py-8">Nenhum dado disponível</p>
          )}
        </div>
      </div>

      {/* Evolução Mensal - GRÁFICO DE BARRAS BONITO E PROPORCIONAL */}
      <div className="mb-6">
        <BarChart 
          data={evolucaoMensal} 
          title="Evolução do Faturamento"
          onDataPointClick={(item) => {
            console.log('Mês selecionado:', item)
          }}
          height={220}
          anosDisponiveis={anosDisponiveis}
          anoSelecionado={anoGraficoSelecionado}
          setAnoSelecionado={setAnoGraficoSelecionado}
        />
      </div>

      {/* Tabelas: Conciliações e Glosas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Últimas Conciliações</h3>
            <button 
              onClick={() => navigate('/conciliacao')}
              className="text-sm text-sky-600 hover:text-sky-700 flex items-center gap-1 font-medium"
            >
              Ver todas <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          {conciliacoesRecentes.length > 0 ? (
            <UltimasConciliacoes 
              data={conciliacoesRecentes} 
              onView={handleViewConciliacao}
            />
          ) : (
            <p className="text-gray-500 text-center py-8">Nenhuma conciliação encontrada</p>
          )}
        </div>
        
        <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Glosas Recentes</h3>
            <button 
              onClick={() => handleQuickStatClick('glosas')}
              className="text-sm text-sky-600 hover:text-sky-700 flex items-center gap-1 font-medium"
            >
              Ver todas <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <GlosasRecentes 
            data={glosasRecentes} 
            onViewGlosa={handleViewGlosa}
          />
        </div>
      </div>

      {/* Modais */}
      <ModalDetalhesConciliacao 
        isOpen={modalConciliacaoOpen}
        onClose={() => setModalConciliacaoOpen(false)}
        conciliacao={conciliacaoSelecionada}
        onNavigate={handleNavigate}
        tenantAtual={tenantAtual}
        unidadeAtual={unidadeAtual}
      />

      <ModalDetalhes 
        isOpen={modalOpen} 
        onClose={() => setModalOpen(false)} 
        title={modalTitle}
        onNavigate={modalNavigateTo ? () => handleNavigate(modalNavigateTo) : null}
        printButton={modalPrintButton}
      >
        {modalContent}
      </ModalDetalhes>

      {/* Modal de Detalhes da Glosa */}
      <ModalDetalhesGlosa 
        isOpen={modalGlosaOpen} 
        onClose={() => setModalGlosaOpen(false)} 
        glosa={glosaSelecionada} 
        navigate={navigate}
        tenantAtual={tenantAtual}
        unidadeAtual={unidadeAtual}
      />
    </div>
  )
}


function RecursosAbertosPreview({ data, periodo, tenant, unidade }) {
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState('todos')
  const [faixa, setFaixa] = useState('todos')
  const [operadora, setOperadora] = useState('')
  const [unidadeFiltro, setUnidadeFiltro] = useState('')
  const [competencia, setCompetencia] = useState('')
  const opcoes = fn => [...new Set((data || []).map(fn).filter(Boolean))].sort()
  const moeda = v => Number(v || 0).toLocaleString('pt-BR', {style:'currency',currency:'BRL'})
  const valor = r => Number(r.valor_solicitado || 0)
  const protocolo = r => String(r.numero_protocolo || '').trim()
  const previsao = r => protocolo(r) ? calcularPrevisaoPagamentoConvenio({prazo_pagamento_dias:r.conciliacoes?.convenios?.prazo_pagamento_recurso_dias}, String(r.data_protocolo || r.data_envio || '').slice(0,10)) : ''
  const hoje = new Date().toLocaleDateString('sv-SE', {timeZone:'America/Sao_Paulo'})
  const dataBR = d => d ? d.split('-').reverse().join('/') : 'Sem previsão'
  const dias = r => { const d = Date.parse(r.created_at); return Number.isFinite(d) ? Math.max(0,Math.floor((Date.now()-d)/86400000)) : null }
  const aging = r => { const d = dias(r); return d === null ? 'Sem data' : d <= 30 ? '0–30' : d <= 60 ? '31–60' : d <= 90 ? '61–90' : d <= 120 ? '91–120' : '120+' }
  const faixas = ['0–30','31–60','61–90','91–120','120+','Sem data']
  const loteKey = r => JSON.stringify([r.unidades?.id, r.conciliacoes?.convenio_id, r.conciliacao_id || r.id])
  const base = (data || []).filter(r => {
    const p = protocolo(r)
    const texto = [p,r.conciliacoes?.protocolo,r.unidades?.nome,r.conciliacoes?.convenios?.nome,r.conciliacoes?.numero_lote].join(' ').toLowerCase()
    return (!operadora || r.conciliacoes?.convenios?.nome === operadora) && (!unidadeFiltro || r.unidades?.nome === unidadeFiltro) && (!competencia || String(r.conciliacoes?.data_competencia || '').slice(0,7) === competencia) && texto.includes(busca.toLowerCase())
  })
  const baseGrupos = new Map()
  for (const r of base) { const k=loteKey(r); if (!baseGrupos.has(k)) baseGrupos.set(k,[]); baseGrupos.get(k).push(r) }
  const statusLote = rs => rs.every(r=>protocolo(r)) ? 'com' : rs.some(r=>protocolo(r)) ? 'parcial' : 'sem'
  const faixaLote = rs => { const validos=rs.filter(r=>dias(r)!==null); return validos.length ? aging(validos.reduce((a,b)=>dias(a)>=dias(b)?a:b)) : 'Sem data' }
  const gruposFiltrados = [...baseGrupos.values()].filter(rs=>filtro==='todos'||statusLote(rs)===filtro)
  const rows = gruposFiltrados.filter(rs=>faixa==='todos'||faixaLote(rs)===faixa).flat()
  const contarLotes = rs => new Set(rs.map(loteKey)).size
  const total = rows.reduce((s,r)=>s+valor(r),0)
  const vencido = rows.filter(r=>previsao(r) && previsao(r)<hoje).reduce((s,r)=>s+valor(r),0)
  const aVencer = rows.filter(r=>previsao(r) && previsao(r)>=hoje).reduce((s,r)=>s+valor(r),0)
  const semPrevisao = rows.filter(r=>!previsao(r)).reduce((s,r)=>s+valor(r),0)
  const grupos = new Map()
  for (const r of rows) {
    const p = protocolo(r)
    const key = loteKey(r)
    if (!grupos.has(key)) grupos.set(key,[])
    grupos.get(key).push(r)
  }
  const prazoFaixa = r => { const p=previsao(r); if (!p) return 'Sem previsão'; const d=Math.round((Date.parse(p)-Date.parse(hoje))/86400000); return d<0?'Vencidos':d<=7?'Até 7 dias':d<=15?'8–15 dias':d<=30?'16–30 dias':'Acima de 30 dias' }
  const guiaInfo = r => { const g=Array.isArray(r.glosas?.guias_tiss)?r.glosas.guias_tiss[0]:r.glosas?.guias_tiss; return {id:g?.id || r.glosas?.guia_tiss_id, prestador:g?.numero_guia_prestador || r.glosas?.metadata?.numero_guia_prestador || r.glosas?.metadata?.numero_guia, operadora:g?.numero_guia_operadora || r.glosas?.metadata?.numero_guia_operadora, beneficiario:g?.nome_beneficiario} }
  const agruparGuias = rs => {const m=new Map(); for(const r of rs){const g=guiaInfo(r);const k=g.id || g.prestador || g.operadora || r.id;if(!m.has(k))m.set(k,{...g,rs:[]});m.get(k).rs.push(r)}return [...m.values()]}
  const exportar = () => {
    const cell = v => '"' + String(v ?? '').replace(/^[=+@-]/,"'$&").replace(/"/g,'""') + '"'
    const csv = [['Unidade','Convenio','Lote','Protocolo faturamento','Protocolo recurso','Valor solicitado','Status','Data cadastro','Dias em aberto','Previsão de pagamento'],...rows.map(r=>[r.unidades?.nome,r.conciliacoes?.convenios?.nome,r.conciliacoes?.numero_lote,r.conciliacoes?.protocolo,protocolo(r),valor(r).toFixed(2).replace('.',','),r.status,r.created_at,dias(r),previsao(r)])].map(r=>r.map(cell).join(';')).join('\r\n')
    const url = URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}))
    const a = document.createElement('a'); a.href=url; a.download='recursos-abertos.csv'; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  return <div className="space-y-4">
    <p className="text-sm text-gray-500">Carteira atual • Contagem por lote vinculado. Cada lote ocupa uma única faixa de aging, pela data de cadastro mais antiga, e uma única situação de protocolo. Previsão estimada pelo prazo de pagamento de recurso do convênio e data de protocolo ou envio.</p>
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {[['Valor solicitado',moeda(total)],['Lotes em recurso',contarLotes(rows)],['Lotes com protocolo',[...grupos.values()].filter(rs=>statusLote(rs)==='com').length],['Lotes sem protocolo',[...grupos.values()].filter(rs=>statusLote(rs)==='sem').length],['Lotes parcialmente protocolados',[...grupos.values()].filter(rs=>statusLote(rs)==='parcial').length]].map(([label,v])=><div key={label} className="border rounded-xl p-3"><p className="text-xs text-gray-500">{label}</p><p className="font-bold text-lg">{v}</p></div>)}
    </div>
    <div className="grid grid-cols-3 gap-2">{[['Vencido estimado',vencido],['A vencer',aVencer],['Sem previsão',semPrevisao]].map(([label,v])=><div key={label} className="border rounded-xl p-3"><p className="text-xs text-gray-500">{label}</p><strong>{moeda(v)}</strong></div>)}</div>
    <div className="border rounded-xl p-3"><h3 className="font-semibold mb-2">Cronograma estimado de recebimentos</h3><div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{['Vencidos','Até 7 dias','8–15 dias','16–30 dias','Acima de 30 dias','Sem previsão'].map(f=><div key={f} className="bg-gray-50 rounded-lg p-2"><p className="text-xs">{f}</p><strong>{moeda(rows.filter(r=>prazoFaixa(r)===f).reduce((s,r)=>s+valor(r),0))}</strong></div>)}</div></div>
    <div className="flex flex-wrap gap-2">
      {[['Operadora',operadora,setOperadora,opcoes(r=>r.conciliacoes?.convenios?.nome)],['Unidade',unidadeFiltro,setUnidadeFiltro,opcoes(r=>r.unidades?.nome)],['Competência',competencia,setCompetencia,opcoes(r=>String(r.conciliacoes?.data_competencia || '').slice(0,7))]].map(([label,v,set,opts])=><select key={label} aria-label={label} className="border rounded-lg p-2" value={v} onChange={e=>set(e.target.value)}><option value="">{label}: todas</option>{opts.map(o=><option key={o} value={o}>{o}</option>)}</select>)}
      <input aria-label="Buscar recursos" className="border rounded-lg p-2 flex-1" placeholder="Buscar protocolo, lote, convênio..." value={busca} onChange={e=>setBusca(e.target.value)}/>
      <select aria-label="Protocolo" className="border rounded-lg p-2" value={filtro} onChange={e=>setFiltro(e.target.value)}><option value="todos">Todos</option><option value="com">Com protocolo</option><option value="sem">Sem protocolo</option><option value="parcial">Parcialmente protocolado</option></select>
      <button className="border rounded-lg p-2" onClick={exportar}>Exportar CSV</button>
      <PrintPDFButton template="recursos" data={rows.map(r=>({...r,data_previsao_pagamento:previsao(r),data_apresentacao:r.data_protocolo || r.data_envio}))} periodo={periodo} tenant={tenant} unidade={unidade}/>
    </div>
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{faixas.map(f=>{const rs=gruposFiltrados.filter(g=>faixaLote(g)===f).flat();return <button key={f} onClick={()=>setFaixa(faixa===f?'todos':f)} className={'border rounded-lg p-2 text-left '+(faixa===f?'border-indigo-500 bg-indigo-50':'')}><div className="text-xs">{f} dias · {contarLotes(rs)} lote(s)</div><strong>{moeda(rs.reduce((s,r)=>s+valor(r),0))}</strong></button>})}</div>
    {Array.from(grupos.entries()).map(([key,rs])=><details key={key} className="border rounded-xl p-3"><summary className="cursor-pointer"><strong>{rs[0].conciliacoes?.numero_lote || 'Lote não informado'}</strong> · {rs[0].unidades?.nome || 'Sem unidade'} · {rs[0].conciliacoes?.convenios?.nome || 'Convênio não informado'} <span className="float-right font-semibold">{moeda(rs.reduce((s,r)=>s+valor(r),0))}</span><div className="text-xs text-gray-500">{agruparGuias(rs).filter(g=>g.id || g.prestador || g.operadora).length} guia(s) identificada(s) · {rs.length} item(ns) · Abrir detalhamento · Protocolo faturamento: {rs[0].conciliacoes?.protocolo || 'Não informado'} · Protocolos de recurso: {[...new Set(rs.map(protocolo).filter(Boolean))].join(', ') || 'Sem protocolo'}</div></summary><div className="mt-3 space-y-2">{agruparGuias(rs).map(g=><details key={g.rs[0].id} className="border rounded-lg p-2"><summary className="cursor-pointer text-sm"><strong>Guia prestador: {g.prestador || 'Não identificada'}</strong> · Guia operadora: {g.operadora || '—'} · {g.beneficiario || 'Beneficiário não informado'} <span className="float-right font-semibold">{moeda(g.rs.reduce((s,r)=>s+valor(r),0))}</span><div className="text-xs text-gray-500">{g.rs.length} item(ns) recursado(s)</div></summary><div className="overflow-x-auto mt-2"><table className="w-full text-xs text-left"><thead><tr>{['Código glosa','Motivo','Protocolo','Valor recursado','Previsão'].map(h=><th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>{g.rs.map(r=><tr key={r.id} className="border-t"><td className="p-2">{r.glosas?.codigo_glosa || '—'}</td><td className="p-2">{r.glosas?.descricao || '—'}</td><td className="p-2">{protocolo(r) || '—'}</td><td className="p-2">{moeda(valor(r))}</td><td className="p-2">{dataBR(previsao(r))}</td></tr>)}</tbody></table></div></details>)}</div></details>)}
    {!rows.length && <p className="text-center text-gray-500">Nenhum recurso encontrado.</p>}
  </div>
}
