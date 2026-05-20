import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { 
  DollarSign, FileText, AlertCircle, PieChart,
  Clock, TrendingUp, Calendar, Download, Eye,
  ChevronRight, Building2, CheckCircle, BarChart3,
  Upload, Filter, RefreshCw, TrendingDown, Wallet,
  CreditCard, FileWarning, Receipt, Hash, X, Edit,
  ExternalLink, List, Printer, Sparkles, Shield, Zap
} from 'lucide-react'

// =============================================
// COMPONENTE: QuickStatCard Moderno
// =============================================
const QuickStatCard = ({ title, value, subtitle, icon: Icon, color, onClick }) => {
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

  return (
    <div 
      className={`${bgColor} border border-${color}-200 rounded-xl p-5 cursor-pointer transition-all duration-200 transform hover:scale-[1.02] hover:shadow-lg`}
      onClick={onClick}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="text-3xl font-bold text-gray-900 mt-2">{value}</p>
          <p className="text-xs text-gray-500 mt-1">{subtitle}</p>
        </div>
        <div className={`p-3 rounded-xl bg-gradient-to-r ${gradient} shadow-md`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: MetricCard Moderno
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
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-all">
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
      <p className="text-2xl font-bold text-gray-900 mt-1">
        {prefix}{typeof value === 'number' ? value.toLocaleString('pt-BR') : value}{suffix}
      </p>
    </div>
  )
}

// =============================================
// COMPONENTE: SimpleBarChart Moderno
// =============================================
const SimpleBarChart = ({ data }) => {
  const maxValue = Math.max(...data.map(d => d.valor || 0), 1)
  
  return (
    <div className="space-y-3">
      {data.map((item, index) => (
        <div key={index}>
          <div className="flex justify-between text-sm mb-1">
            <span className="text-gray-600 truncate max-w-[150px]">{item.nome || item.label}</span>
            <span className="font-semibold text-gray-900">
              R$ {(item.valor || 0).toLocaleString('pt-BR')}
            </span>
          </div>
          <div className="w-full bg-gray-100 rounded-full h-2.5">
            <div 
              className={`h-2.5 rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 transition-all duration-500`}
              style={{ width: `${((item.valor || 0) / maxValue) * 100}%` }}
            ></div>
          </div>
        </div>
      ))}
    </div>
  )
}

// =============================================
// COMPONENTE: LineChart Moderno
// =============================================
const LineChart = ({ data }) => {
  const maxValue = Math.max(...data.map(d => d.valor || 0), 1)
  const points = data.map((item, index) => {
    const x = (index / (data.length - 1 || 1)) * 100
    const y = 100 - ((item.valor || 0) / maxValue) * 100
    return `${x},${y}`
  }).join(' ')
  
  return (
    <div className="relative h-48">
      <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
        <line x1="0" y1="0" x2="100" y2="0" stroke="#e5e7eb" strokeWidth="0.5" />
        <line x1="0" y1="25" x2="100" y2="25" stroke="#e5e7eb" strokeWidth="0.5" />
        <line x1="0" y1="50" x2="100" y2="50" stroke="#e5e7eb" strokeWidth="0.5" />
        <line x1="0" y1="75" x2="100" y2="75" stroke="#e5e7eb" strokeWidth="0.5" />
        <line x1="0" y1="100" x2="100" y2="100" stroke="#e5e7eb" strokeWidth="0.5" />
        
        <polygon
          fill="url(#gradient)"
          points={`0,100 ${points} 100,100`}
          opacity="0.3"
        />
        
        <polyline
          fill="none"
          stroke="#3b82f6"
          strokeWidth="2.5"
          points={points}
          className="stroke-sky-500"
        />
        
        {data.map((item, index) => {
          const x = (index / (data.length - 1 || 1)) * 100
          const y = 100 - ((item.valor || 0) / maxValue) * 100
          return (
            <g key={index}>
              <circle
                cx={x}
                cy={y}
                r="3"
                fill="#3b82f6"
                className="fill-sky-500 hover:r-5 transition-all cursor-pointer"
              />
              <title>{`${item.mes}: R$ ${item.valor.toLocaleString('pt-BR')}`}</title>
            </g>
          )
        })}
        
        <defs>
          <linearGradient id="gradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>
      <div className="flex justify-between mt-3 text-xs text-gray-500">
        {data.map((item, index) => (
          <span key={index} className="font-medium">{item.mes}</span>
        ))}
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: UltimasConciliacoes Moderno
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
  
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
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
                R$ {(item.valor_cobrado || 0).toLocaleString('pt-BR')}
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
// COMPONENTE: GlosasRecentes Moderno
// =============================================
const GlosasRecentes = ({ data, onViewGlosa }) => {
  const glosasPorLote = data.reduce((acc, glosa) => {
    const loteId = glosa.conciliacao_id
    if (!acc[loteId]) {
      acc[loteId] = {
        conciliacao_id: loteId,
        unidade: glosa.unidades?.nome || 'N/A',
        convenio: glosa.convenios?.nome || 'N/A',
        total_valor: 0,
        quantidade: 0,
        glosas: [],
        status: glosa.status,
        data_primeira_glosa: glosa.created_at
      }
    }
    acc[loteId].total_valor += (glosa.valor || 0)
    acc[loteId].quantidade += 1
    acc[loteId].glosas.push(glosa)
    return acc
  }, {})

  const lotesComGlosas = Object.values(glosasPorLote).sort((a, b) => 
    new Date(b.data_primeira_glosa) - new Date(a.data_primeira_glosa)
  )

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
    
    return (
      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${style.bg} ${style.text}`}>
        {labels[status] || status}
      </span>
    )
  }

  if (lotesComGlosas.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500">Nenhuma glosa encontrada</p>
      </div>
    )
  }

  return (
    <div className="space-y-4 max-h-[500px] overflow-y-auto">
      {lotesComGlosas.map((lote) => (
        <div 
          key={lote.conciliacao_id}
          className="border border-gray-100 rounded-xl overflow-hidden hover:shadow-md transition-all cursor-pointer bg-white"
          onClick={() => onViewGlosa && onViewGlosa({ conciliacao_id: lote.conciliacao_id })}
        >
          <div className="bg-gradient-to-r from-gray-50 to-white p-4 border-b border-gray-100">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-gray-900">
                    {lote.unidade}
                  </span>
                  <span className="text-xs text-gray-400">•</span>
                  <span className="text-sm text-gray-600">
                    {lote.convenio}
                  </span>
                  <span className="text-xs bg-sky-100 text-sky-700 px-2 py-0.5 rounded-full">
                    {lote.quantidade} glosa{lote.quantidade !== 1 ? 's' : ''}
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  Lote #{lote.conciliacao_id?.slice(-8) || 'N/A'}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xl font-bold text-rose-600">
                  R$ {lote.total_valor.toLocaleString('pt-BR')}
                </p>
                {getStatusBadge(lote.status)}
              </div>
            </div>
          </div>

          <div className="bg-white p-3 space-y-2 max-h-[200px] overflow-y-auto">
            {lote.glosas.slice(0, 3).map((glosa, idx) => (
              <div key={glosa.id} className="flex items-start justify-between text-sm border-l-2 border-amber-400 pl-3 py-1 hover:bg-gray-50 rounded-r">
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs text-gray-500">
                      Cód: {glosa.codigo_glosa}
                    </span>
                    <span className="text-xs text-gray-400">•</span>
                    <span className="text-xs text-gray-600 line-clamp-1">
                      {glosa.descricao || glosa.motivo || 'Sem descrição'}
                    </span>
                  </div>
                </div>
                <div className="text-right ml-3">
                  <p className="font-semibold text-rose-600 text-sm">
                    R$ {(glosa.valor || 0).toLocaleString('pt-BR')}
                  </p>
                  {glosa.possui_recurso && (
                    <span className="text-xs text-sky-600">Em recurso</span>
                  )}
                </div>
              </div>
            ))}
            
            {lote.glosas.length > 3 && (
              <div className="text-center pt-1">
                <span className="text-xs text-sky-600 hover:text-sky-800 cursor-pointer">
                  + {lote.glosas.length - 3} outra{lote.glosas.length - 3 !== 1 ? 's' : ''} glosa(s)
                </span>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}

// =============================================
// COMPONENTE: PeriodoFilter Moderno
// =============================================
const PeriodoFilter = ({ periodo, setPeriodo, dataInicio, setDataInicio, dataFim, setDataFim, onFilter }) => {
  const [mostrarCustom, setMostrarCustom] = useState(false)
  
  const periodos = [
    { value: 'mes', label: 'Este Mês' },
    { value: 'trimestre', label: 'Este Trimestre' },
    { value: 'semestre', label: 'Este Semestre' },
    { value: 'ano', label: 'Este Ano' },
    { value: 'custom', label: 'Personalizado' }
  ]
  
  const handlePeriodoChange = (value) => {
    setPeriodo(value)
    setMostrarCustom(value === 'custom')
    if (value !== 'custom') {
      onFilter()
    }
  }
  
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
        {periodos.map((p) => (
          <button
            key={p.value}
            onClick={() => handlePeriodoChange(p.value)}
            className={`px-4 py-2 text-sm transition-all ${
              periodo === p.value 
                ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white' 
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
      
      {mostrarCustom && (
        <div className="flex items-center gap-2 bg-white p-1.5 rounded-xl border border-gray-200">
          <input
            type="date"
            value={dataInicio}
            onChange={(e) => setDataInicio(e.target.value)}
            className="px-3 py-1.5 border-0 rounded-lg text-sm bg-transparent focus:ring-2 focus:ring-sky-500"
          />
          <span className="text-gray-400">até</span>
          <input
            type="date"
            value={dataFim}
            onChange={(e) => setDataFim(e.target.value)}
            className="px-3 py-1.5 border-0 rounded-lg text-sm bg-transparent focus:ring-2 focus:ring-sky-500"
          />
          <button
            onClick={onFilter}
            className="px-3 py-1.5 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-lg text-sm hover:from-sky-600 hover:to-indigo-600 flex items-center gap-1 transition shadow-sm"
          >
            <Filter className="w-3 h-3" />
            Filtrar
          </button>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: ModalDetalhes Moderno
// =============================================
const ModalDetalhes = ({ isOpen, onClose, title, children, onNavigate }) => {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden mx-4 animate-scaleIn">
        <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-sky-500 to-indigo-500">
          <h2 className="text-xl font-bold text-white">{title}</h2>
          <div className="flex items-center gap-2">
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
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-80px)]">
          {children}
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: ModalDetalhesConciliacao Moderno
// =============================================
const ModalDetalhesConciliacao = ({ isOpen, onClose, conciliacao, onNavigate }) => {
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
      
      const { data: recursos } = await supabase
        .from('recursos')
        .select('*')
        .eq('conciliacao_id', conciliacao.id)
      
      const { data: guias } = await supabase
        .from('guias_tiss')
        .select('*')
        .eq('conciliacao_id', conciliacao.id)
      
      setDetalhesCompletos({
        glosas: glosas || [],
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

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden mx-4 animate-scaleIn">
        <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-sky-500 to-indigo-500">
          <div>
            <h2 className="text-xl font-bold text-white">Detalhes da Conciliação</h2>
            <p className="text-sm text-white/80 mt-0.5">Lote: {conciliacao.numero_lote || 'N/A'}</p>
          </div>
          <div className="flex items-center gap-2">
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
        
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-100px)]">
          {loading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-sky-600"></div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-gray-50 p-4 rounded-xl">
                  <p className="text-xs text-gray-500 mb-1">Unidade</p>
                  <p className="font-medium text-gray-900">{conciliacao.unidades?.nome || 'N/A'}</p>
                </div>
                <div className="bg-gray-50 p-4 rounded-xl">
                  <p className="text-xs text-gray-500 mb-1">Convênio</p>
                  <p className="font-medium text-gray-900">{conciliacao.convenios?.nome || 'N/A'}</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 mb-6">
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
                      R$ {(conciliacao.valor_cobrado || 0).toLocaleString('pt-BR')}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Valor Pago</p>
                    <p className="text-2xl font-bold text-emerald-600">
                      R$ {(conciliacao.valor_pago || 0).toLocaleString('pt-BR')}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Valor Líquido</p>
                    <p className="text-lg font-bold text-sky-600">
                      R$ {valorLiquido.toLocaleString('pt-BR')}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Saldo Pendente</p>
                    <p className="text-lg font-bold text-amber-600">
                      R$ {saldoPendente.toLocaleString('pt-BR')}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-amber-50 p-4 rounded-xl border border-amber-200">
                  <p className="text-xs text-amber-700 mb-1">Valor em Glosa</p>
                  <p className="text-xl font-bold text-amber-800">
                    R$ {(conciliacao.valor_glosa || 0).toLocaleString('pt-BR')}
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
                    R$ {(conciliacao.valor_recurso || 0).toLocaleString('pt-BR')}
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
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div>
                      <p className="text-xs text-gray-500">Total de Guias</p>
                      <p className="text-lg font-bold text-gray-900">{detalhesCompletos.qtd_guias}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Valor Pago nas Guias</p>
                      <p className="text-lg font-bold text-emerald-600">
                        R$ {detalhesCompletos.total_pago_guias.toLocaleString('pt-BR')}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Valor Total Glosas</p>
                      <p className="text-lg font-bold text-rose-600">
                        R$ {detalhesCompletos.total_glosas.toLocaleString('pt-BR')}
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
        
        <div className="p-5 border-t bg-gray-50 flex justify-end gap-3 rounded-b-2xl">
          <button
            onClick={() => onNavigate && onNavigate(`/conciliacao/detalhes/${conciliacao.id}`)}
            className="px-4 py-2 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl hover:from-sky-600 hover:to-indigo-600 transition flex items-center gap-2 shadow-sm"
          >
            <ExternalLink className="w-4 h-4" /> Ver Conciliação Completa
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 border border-gray-200 text-gray-700 rounded-xl hover:bg-white transition"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL: Dashboard Moderno
// =============================================
export default function Dashboard() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { tenantAtual, unidadeAtual, unidades } = useTenant()
  
  const [loading, setLoading] = useState(true)
  const [periodo, setPeriodo] = useState('mes')
  const [dataInicio, setDataInicio] = useState('')
  const [dataFim, setDataFim] = useState('')
  
  const [conciliacoesPendentesData, setConciliacoesPendentesData] = useState([])
  const [conciliacoesSemProtocoloData, setConciliacoesSemProtocoloData] = useState([])
  const [conciliacoesSemNotaData, setConciliacoesSemNotaData] = useState([])
  const [todasGlosasData, setTodasGlosasData] = useState([])
  const [recursosData, setRecursosData] = useState([])
  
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
  
  const [quickStats, setQuickStats] = useState({
    glosas_abertas: 0,
    pagamentos_pendentes: 0,
    recursos_abertos: 0,
    notas_fiscais: 0,
    sem_protocolo: 0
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

  // =============================================
  // FUNÇÕES DE PERÍODO
  // =============================================
  const getPeriodoData = () => {
    const hoje = new Date()
    const ano = hoje.getFullYear()
    const mes = hoje.getMonth()
    
    let inicio = new Date()
    let fim = new Date()
    
    switch (periodo) {
      case 'mes':
        inicio = new Date(ano, mes, 1)
        fim = new Date(ano, mes + 1, 0)
        break
      case 'trimestre':
        const trimestre = Math.floor(mes / 3)
        inicio = new Date(ano, trimestre * 3, 1)
        fim = new Date(ano, trimestre * 3 + 3, 0)
        break
      case 'semestre':
        const semestre = Math.floor(mes / 6)
        inicio = new Date(ano, semestre * 6, 1)
        fim = new Date(ano, semestre * 6 + 6, 0)
        break
      case 'ano':
        inicio = new Date(ano, 0, 1)
        fim = new Date(ano, 11, 31)
        break
      case 'custom':
        if (dataInicio && dataFim) {
          inicio = new Date(dataInicio)
          fim = new Date(dataFim)
        }
        break
    }
    
    return {
      inicio: inicio.toISOString().split('T')[0],
      fim: fim.toISOString().split('T')[0]
    }
  }

  // =============================================
  // FUNÇÕES DE BUSCA COM FILTRO POR DATA_COMPETENCIA
  // =============================================
  const buscarConciliacoesPorPeriodo = async (tenantId, unidadeId) => {
    const { inicio, fim } = getPeriodoData()
    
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
        status,
        observacoes,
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
    
    const { data, error } = await query
    if (error) throw error
    return data || []
  }

  const buscarNotasFiscaisPendentes = async (tenantId, unidadeId) => {
    const { inicio, fim } = getPeriodoData()
    
    try {
      let query = supabase
        .from('conciliacoes')
        .select(`
          id,
          numero_lote,
          valor_cobrado,
          data_competencia,
          status,
          data_processamento,
          unidades (id, nome),
          convenios (id, nome),
          metadata
        `)
        .eq('tenant_id', tenantId)
        .in('status', ['processada', 'conciliada'])
        .gte('data_competencia', inicio)
        .lte('data_competencia', fim)
        .order('created_at', { ascending: false })
      
      if (unidadeId) {
        query = query.eq('unidade_id', unidadeId)
      }
      
      const { data, error } = await query
      if (error) throw error
      
      const semNota = (data || []).filter(conc => {
        const notaFiscal = conc.metadata?.nota_fiscal
        if (!notaFiscal) return true
        
        const temNumero = notaFiscal.numero && 
                         typeof notaFiscal.numero === 'string' && 
                         notaFiscal.numero.trim() !== ''
        
        const temUrl = notaFiscal.url_arquivo && 
                      typeof notaFiscal.url_arquivo === 'string' && 
                      notaFiscal.url_arquivo.trim() !== ''
        
        const temDataEmissao = notaFiscal.data_emissao && 
                               notaFiscal.data_emissao !== ''
        
        const temNotaFiscal = temNumero || temUrl || temDataEmissao
        return !temNotaFiscal
      })
      
      return semNota
    } catch (error) {
      console.error('Erro ao buscar notas fiscais pendentes:', error)
      return []
    }
  }

  const buscarSemProtocolo = async (tenantId, unidadeId) => {
    const { inicio, fim } = getPeriodoData()
    
    try {
      let query = supabase
        .from('conciliacoes')
        .select(`
          id,
          numero_lote,
          valor_cobrado,
          data_competencia,
          status,
          created_at,
          unidades (id, nome),
          convenios (id, nome)
        `)
        .eq('tenant_id', tenantId)
        .or('protocolo.is.null,protocolo.eq.,protocolo.eq.')
        .gte('data_competencia', inicio)
        .lte('data_competencia', fim)
        .order('created_at', { ascending: false })
      
      if (unidadeId) {
        query = query.eq('unidade_id', unidadeId)
      }
      
      const { data, error } = await query
      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erro ao buscar registros sem protocolo:', error)
      return []
    }
  }

  const buscarStats = async (tenantId, unidadeId) => {
    const { inicio, fim } = getPeriodoData()
    
    try {
      let query = supabase
        .from('conciliacoes')
        .select('valor_cobrado, valor_pago, valor_glosa, status')
        .eq('tenant_id', tenantId)
        .gte('data_competencia', inicio)
        .lte('data_competencia', fim)
      
      if (unidadeId) {
        query = query.eq('unidade_id', unidadeId)
      }
      
      const { data, error } = await query
      if (error) throw error
      
      const total_cobrado = data.reduce((sum, c) => sum + (c.valor_cobrado || 0), 0)
      const total_conciliado = data.reduce((sum, c) => sum + (c.valor_pago || 0), 0)
      const total_glosas = data.reduce((sum, c) => sum + (c.valor_glosa || 0), 0)
      const qtd_conciliacoes = data.length
      const qtd_conciliacoes_pendentes = data.filter(c => c.status === 'pendente').length
      const qtd_conciliacoes_concluidas = data.filter(c => c.status === 'conciliada').length
      const taxa_glosa = total_cobrado > 0 ? (total_glosas / total_cobrado) * 100 : 0
      
      return {
        total_conciliado,
        total_cobrado,
        total_glosas,
        total_recursos: 0,
        qtd_conciliacoes,
        qtd_conciliacoes_pendentes,
        qtd_conciliacoes_concluidas,
        taxa_glosa: taxa_glosa.toFixed(1)
      }
    } catch (error) {
      console.error('Erro ao buscar stats:', error)
      return null
    }
  }

  const buscarConciliacoesRecentes = async (tenantId, unidadeId, limit = 5) => {
    const { inicio, fim } = getPeriodoData()
    
    try {
      let query = supabase
        .from('conciliacoes')
        .select(`
          id,
          numero_lote,
          valor_cobrado,
          status,
          data_competencia,
          unidades (id, nome),
          convenios (id, nome)
        `)
        .eq('tenant_id', tenantId)
        .gte('data_competencia', inicio)
        .lte('data_competencia', fim)
        .order('created_at', { ascending: false })
        .limit(limit)
      
      if (unidadeId) {
        query = query.eq('unidade_id', unidadeId)
      }
      
      const { data, error } = await query
      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erro ao buscar conciliações recentes:', error)
      return []
    }
  }

  const buscarGlosasRecentes = async (tenantId, unidadeId, limit = 10) => {
    const { inicio, fim } = getPeriodoData()
    
    try {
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
        .gte('created_at', inicio)
        .lte('created_at', fim)
        .order('created_at', { ascending: false })
        .limit(limit)
      
      if (unidadeId) {
        query = query.eq('unidade_id', unidadeId)
      }
      
      const { data, error } = await query
      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erro ao buscar glosas recentes:', error)
      return []
    }
  }

  const buscarRecursos = async (tenantId, unidadeId, statusList) => {
    const { inicio, fim } = getPeriodoData()
    
    try {
      let query = supabase
        .from('recursos')
        .select(`
          id,
          valor_solicitado,
          status,
          numero_protocolo,
          justificativa,
          created_at,
          conciliacao_id,
          unidades (id, nome),
          glosas (valor, descricao)
        `)
        .eq('tenant_id', tenantId)
        .in('status', statusList)
        .gte('created_at', inicio)
        .lte('created_at', fim)
      
      if (unidadeId) {
        query = query.eq('unidade_id', unidadeId)
      }
      
      const { data, error } = await query
      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erro ao buscar recursos:', error)
      return []
    }
  }

  const buscarConciliacoesPendentes = async (tenantId, unidadeId, statusList) => {
    const { inicio, fim } = getPeriodoData()
    
    try {
      let query = supabase
        .from('conciliacoes')
        .select(`
          id,
          numero_lote,
          valor_cobrado,
          data_competencia,
          status,
          data_pagamento,
          unidades (id, nome),
          convenios (id, nome)
        `)
        .eq('tenant_id', tenantId)
        .in('status', statusList)
        .gte('data_competencia', inicio)
        .lte('data_competencia', fim)
        .order('created_at', { ascending: false })
      
      if (unidadeId) {
        query = query.eq('unidade_id', unidadeId)
      }
      
      const { data, error } = await query
      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erro ao buscar conciliações pendentes:', error)
      return []
    }
  }

  const buscarTodasGlosas = async (tenantId, unidadeId, status) => {
    const { inicio, fim } = getPeriodoData()
    
    try {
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
      
      const { data, error } = await query
      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erro ao buscar todas glosas:', error)
      return []
    }
  }

  const buscarFaturamentoPorConvenio = async (tenantId, unidadeId) => {
    const conciliacoes = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    
    const conveniosMap = new Map()
    conciliacoes.forEach(item => {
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
    const conciliacoes = await buscarConciliacoesPorPeriodo(tenantId, null)
    
    const unidadesMap = new Map()
    conciliacoes.forEach(item => {
      if (item.unidade_id) {
        const nome = item.unidades?.nome || 'N/A'
        const valor = item.valor_cobrado || 0
        unidadesMap.set(nome, (unidadesMap.get(nome) || 0) + valor)
      }
    })
    
    return Array.from(unidadesMap.entries())
      .map(([nome, valor]) => ({ nome, valor }))
      .sort((a, b) => b.valor - a.valor)
  }

  const buscarEvolucaoMensal = async (tenantId, unidadeId, meses = 6) => {
    const conciliacoes = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    
    const mesesMap = new Map()
    const mesesNomes = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
    
    conciliacoes.forEach(item => {
      if (item.data_competencia) {
        const date = new Date(item.data_competencia)
        const key = `${date.getFullYear()}-${date.getMonth()}`
        const label = `${mesesNomes[date.getMonth()]}/${date.getFullYear().toString().slice(-2)}`
        const valor = item.valor_cobrado || 0
        
        if (!mesesMap.has(key)) {
          mesesMap.set(key, { mes: label, valor: 0, ordem: date.getTime() })
        }
        mesesMap.get(key).valor += valor
      }
    })
    
    return Array.from(mesesMap.values())
      .sort((a, b) => a.ordem - b.ordem)
      .slice(-meses)
  }

  useEffect(() => {
    if (tenantAtual?.id) {
      carregarDados()
    }
  }, [tenantAtual, unidadeAtual, periodo, dataInicio, dataFim])

  const carregarDados = async () => {
    setLoading(true)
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
        todasGlosas
      ] = await Promise.all([
        buscarStats(tenantId, unidadeId),
        buscarConciliacoesRecentes(tenantId, unidadeId, 5),
        buscarGlosasRecentes(tenantId, unidadeId, 10),
        buscarRecursos(tenantId, unidadeId, ['aberto', 'em_analise']),
        buscarFaturamentoPorConvenio(tenantId, unidadeId),
        buscarFaturamentoPorUnidade(tenantId),
        buscarEvolucaoMensal(tenantId, unidadeId, 6),
        buscarConciliacoesPendentes(tenantId, unidadeId, ['pendente', 'processada']),
        buscarNotasFiscaisPendentes(tenantId, unidadeId),
        buscarSemProtocolo(tenantId, unidadeId),
        buscarTodasGlosas(tenantId, unidadeId, 'pendente')
      ])

      if (statsData) setStats(statsData)
      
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

    } catch (error) {
      console.error('Erro ao carregar dados:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleRefresh = () => {
    carregarDados()
  }

  const handleExportar = () => {
    console.log('Exportando relatório...')
    alert('Relatório exportado com sucesso!')
  }

  const handleQuickStatClick = (type) => {
    switch(type) {
      case 'glosas':
        setModalTitle(`Glosas em Aberto (${todasGlosasData.length})`)
        setModalNavigateTo('/conciliacao')
        setModalContent(
          <div className="space-y-3">
            {todasGlosasData.map((glosa) => (
              <div 
                key={glosa.id} 
                className="flex items-start justify-between p-3 border border-gray-100 rounded-xl hover:bg-gray-50 cursor-pointer transition"
                onClick={() => {
                  setModalOpen(false)
                  if (glosa.conciliacao_id) {
                    navigate(`/conciliacao/glosas/${glosa.conciliacao_id}`)
                  }
                }}
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium text-gray-900">{glosa.unidades?.nome || 'N/A'}</span>
                    <span className="text-xs text-gray-400">•</span>
                    <span className="text-xs text-gray-500">{glosa.convenios?.nome || 'N/A'}</span>
                  </div>
                  <p className="text-sm text-gray-600">{glosa.descricao || glosa.motivo}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs text-gray-400">Cód: {glosa.codigo_glosa}</span>
                    {glosa.status === 'em_recurso' && (
                      <span className="text-xs bg-sky-100 text-sky-700 px-1.5 py-0.5 rounded">Em Recurso</span>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-rose-600">
                    R$ {glosa.valor?.toLocaleString('pt-BR')}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    {new Date(glosa.created_at).toLocaleDateString('pt-BR')}
                  </p>
                </div>
              </div>
            ))}
            {todasGlosasData.length === 0 && (
              <p className="text-center text-gray-500 py-8">Nenhuma glosa em aberto</p>
            )}
          </div>
        )
        break
        
      case 'pagamentos':
        setModalTitle(`Pagamentos Pendentes (${conciliacoesPendentesData.length})`)
        setModalNavigateTo('/conciliacao')
        setModalContent(
          <div className="space-y-3">
            {conciliacoesPendentesData.map((conc) => {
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
                      R$ {conc.valor_cobrado?.toLocaleString('pt-BR')}
                    </p>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      conc.status === 'pendente' ? 'bg-amber-100 text-amber-700' : 'bg-sky-100 text-sky-700'
                    }`}>
                      {conc.status === 'pendente' ? 'Aguardando' : 'Em processamento'}
                    </span>
                    {conc.data_pagamento && (
                      <p className="text-xs text-gray-400 mt-1">
                        Prev: {new Date(conc.data_pagamento).toLocaleDateString('pt-BR')}
                      </p>
                    )}
                  </div>
                </div>
              )
            })}
            {conciliacoesPendentesData.length === 0 && (
              <p className="text-center text-gray-500 py-8">Nenhum pagamento pendente</p>
            )}
          </div>
        )
        break
        
      case 'recursos':
        setModalTitle(`Recursos em Aberto (${recursosData.length})`)
        setModalNavigateTo('/conciliacao')
        setModalContent(
          <div className="space-y-3">
            {recursosData.map((recurso) => {
              const dataAbertura = recurso.created_at ? new Date(recurso.created_at) : null
              let diasAberto = ''
              if (dataAbertura) {
                const diffTime = new Date() - dataAbertura
                const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))
                diasAberto = `Aberto há ${diffDays} dias`
              }
              
              return (
                <div 
                  key={recurso.id} 
                  className="p-3 border border-gray-100 rounded-xl hover:bg-gray-50 cursor-pointer transition"
                  onClick={() => {
                    setModalOpen(false)
                    if (recurso.conciliacao_id) {
                      navigate(`/conciliacao/recursos/${recurso.conciliacao_id}`)
                    }
                  }}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="font-medium text-gray-900">{recurso.unidades?.nome || 'N/A'}</p>
                      <p className="text-xs text-gray-500">Protocolo: {recurso.numero_protocolo || 'N/A'}</p>
                      {diasAberto && <p className="text-xs text-gray-400 mt-1">📅 {diasAberto}</p>}
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      recurso.status === 'aberto' ? 'bg-amber-100 text-amber-700' : 'bg-sky-100 text-sky-700'
                    }`}>
                      {recurso.status === 'aberto' ? 'Aberto' : 'Em Análise'}
                    </span>
                  </div>
                  <div className="bg-gray-50 p-2 rounded-lg text-sm mb-2">
                    <p className="text-gray-600 line-clamp-2">{recurso.justificativa || 'Sem justificativa'}</p>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">
                      Glosa original: R$ {recurso.glosas?.valor?.toLocaleString('pt-BR') || '0'}
                    </span>
                    <p className="font-semibold text-emerald-600">
                      Solicitação: R$ {recurso.valor_solicitado?.toLocaleString('pt-BR') || '0'}
                    </p>
                  </div>
                </div>
              )
            })}
            {recursosData.length === 0 && (
              <p className="text-center text-gray-500 py-8">Nenhum recurso em aberto</p>
            )}
          </div>
        )
        break
        
      case 'notas':
        setModalTitle(`Notas Fiscais Pendentes (${conciliacoesSemNotaData.length})`)
        setModalNavigateTo('/conciliacao/upload-nota-fiscal')
        setModalContent(
          <div className="space-y-3">
            {conciliacoesSemNotaData.map((conc) => {
              const dataProcessamento = conc.data_processamento ? new Date(conc.data_processamento) : null
              let diasProcessado = ''
              if (dataProcessamento) {
                const diffTime = new Date() - dataProcessamento
                const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))
                diasProcessado = `Processado há ${diffDays} dias`
              }
              
              return (
                <div key={conc.id} className="flex items-center justify-between p-3 border border-gray-100 rounded-xl hover:bg-gray-50 transition">
                  <div>
                    <p className="font-medium text-gray-900">{conc.unidades?.nome || 'N/A'}</p>
                    <p className="text-sm text-gray-500">{conc.convenios?.nome || 'N/A'}</p>
                    <p className="text-xs text-gray-400">Competência: {conc.data_competencia ? new Date(conc.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</p>
                    <p className="text-xs text-gray-400">Lote: {conc.numero_lote || 'N/A'}</p>
                    {diasProcessado && <p className="text-xs text-amber-500 mt-1">⚠️ {diasProcessado}</p>}
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-gray-700 mb-2">
                      R$ {conc.valor_cobrado?.toLocaleString('pt-BR') || '0'}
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
            {conciliacoesSemNotaData.length === 0 && (
              <p className="text-center text-gray-500 py-8">Nenhuma nota fiscal pendente</p>
            )}
          </div>
        )
        break
        
      case 'protocolos':
        setModalTitle(`Registros sem Protocolo (${conciliacoesSemProtocoloData.length})`)
        setModalNavigateTo('/conciliacao/upload-protocolo')
        setModalContent(
          <div className="space-y-3">
            {conciliacoesSemProtocoloData.map((conc) => {
              const dataCriacao = conc.created_at ? new Date(conc.created_at) : null
              let diasCriado = ''
              if (dataCriacao) {
                const diffTime = new Date() - dataCriacao
                const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))
                diasCriado = `Criado há ${diffDays} dias`
              }
              
              return (
                <div key={conc.id} className="flex items-center justify-between p-3 border border-gray-100 rounded-xl hover:bg-gray-50 transition">
                  <div>
                    <p className="font-medium text-gray-900">{conc.unidades?.nome || 'N/A'}</p>
                    <p className="text-sm text-gray-500">{conc.convenios?.nome || 'N/A'}</p>
                    <p className="text-xs text-gray-400">Competência: {conc.data_competencia ? new Date(conc.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</p>
                    <p className="text-xs text-gray-400">Lote: {conc.numero_lote || 'N/A'}</p>
                    {diasCriado && <p className="text-xs text-amber-500 mt-1">⚠️ {diasCriado}</p>}
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-gray-700 mb-2">
                      R$ {conc.valor_cobrado?.toLocaleString('pt-BR') || '0'}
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
            {conciliacoesSemProtocoloData.length === 0 && (
              <p className="text-center text-gray-500 py-8">Nenhum registro sem protocolo</p>
            )}
          </div>
        )
        break
    }
    
    setModalOpen(true)
  }

  const handleViewConciliacao = (conciliacao) => {
    setConciliacaoSelecionada(conciliacao)
    setModalConciliacaoOpen(true)
  }

  const handleNavigate = (path) => {
    setModalOpen(false)
    setModalConciliacaoOpen(false)
    navigate(path)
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

  const saldoReceber = (stats.total_cobrado || 0) - (stats.total_conciliado || 0)

  return (
    <div className="p-6 lg:p-8 bg-gradient-to-br from-gray-50 to-gray-100 min-h-screen">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-3xl lg:text-4xl font-bold bg-gradient-to-r from-sky-700 to-indigo-700 bg-clip-text text-transparent flex items-center gap-2">
              Dashboard Financeiro
              <Sparkles className="w-6 h-6 text-amber-500" />
            </h1>
            <p className="text-gray-600 mt-1 flex items-center gap-2 flex-wrap">
              <Shield className="w-4 h-4 text-sky-500" />
              {tenantAtual?.nome || 'Grupo Hospitalar'} • 
              {unidadeAtual ? unidadeAtual.nome : `${unidades.length} unidade${unidades.length !== 1 ? 's' : ''}`} • 
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                tenantAtual?.plano === 'enterprise' ? 'bg-purple-100 text-purple-700' : 'bg-sky-100 text-sky-700'
              }`}>
                {tenantAtual?.plano?.toUpperCase() || 'TRIAL'}
              </span>
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            <button 
              onClick={handleRefresh}
              className="p-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition shadow-sm"
              title="Atualizar dados"
            >
              <RefreshCw className="w-4 h-4 text-gray-600" />
            </button>
            
            <button 
              onClick={handleExportar}
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl hover:from-sky-600 hover:to-indigo-600 transition shadow-md font-medium"
            >
              <Download className="w-4 h-4" />
              <span className="text-sm">Exportar</span>
            </button>
          </div>
        </div>
      </div>

      {/* Periodo Filter */}
      <div className="mb-6">
        <PeriodoFilter 
          periodo={periodo}
          setPeriodo={setPeriodo}
          dataInicio={dataInicio}
          setDataInicio={setDataInicio}
          dataFim={dataFim}
          setDataFim={setDataFim}
          onFilter={carregarDados}
        />
      </div>

      {/* Quick Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <QuickStatCard
          title="Glosas em Aberto"
          value={quickStats.glosas_abertas}
          subtitle="pendentes"
          icon={AlertCircle}
          color="yellow"
          onClick={() => handleQuickStatClick('glosas')}
        />
        <QuickStatCard
          title="Pagamentos Pendentes"
          value={quickStats.pagamentos_pendentes}
          subtitle="em aberto"
          icon={CreditCard}
          color="orange"
          onClick={() => handleQuickStatClick('pagamentos')}
        />
        <QuickStatCard
          title="Recursos em Aberto"
          value={quickStats.recursos_abertos}
          subtitle="aguardando"
          icon={FileWarning}
          color="purple"
          onClick={() => handleQuickStatClick('recursos')}
        />
        <QuickStatCard
          title="Notas Fiscais"
          value={quickStats.notas_fiscais}
          subtitle="para emissão"
          icon={Receipt}
          color="blue"
          onClick={() => handleQuickStatClick('notas')}
        />
        <QuickStatCard
          title="Sem Protocolos"
          value={quickStats.sem_protocolo}
          subtitle="registros"
          icon={Hash}
          color="gray"
          onClick={() => handleQuickStatClick('protocolos')}
        />
      </div>

      {/* Resumo Financeiro */}
      <div className="bg-gradient-to-r from-sky-600 to-indigo-700 rounded-2xl shadow-lg p-6 mb-6 text-white">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <p className="text-sky-100 text-sm mb-1">Saldo a Receber</p>
            <p className="text-3xl font-bold">
              R$ {saldoReceber.toLocaleString('pt-BR')}
            </p>
            <p className="text-sky-200 text-xs mt-1">
              {stats.total_cobrado > 0 ? ((saldoReceber / stats.total_cobrado) * 100).toFixed(1) : 0}% do total faturado
            </p>
          </div>
          <div>
            <p className="text-sky-100 text-sm mb-1">Previsão próximo mês</p>
            <p className="text-xl font-semibold">
              R$ {((stats.total_cobrado || 0) * 1.1).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}
            </p>
            <p className="text-sky-200 text-xs mt-1">Baseado no histórico</p>
          </div>
          <div className="flex items-center justify-end">
            <Wallet className="w-12 h-12 text-sky-200 opacity-50" />
          </div>
        </div>
      </div>

      {/* Cards de Métricas */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-6">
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
          title="Taxa de Glosa"
          value={stats.taxa_glosa || 0}
          icon={PieChart}
          color="purple"
          suffix="%"
        />
      </div>

      {/* Segunda Linha de Métricas */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-5 mb-6">
        <MetricCard 
          title="Recursos em Aberto"
          value={stats.total_recursos || 0}
          icon={Clock}
          color="indigo"
          prefix="R$ "
        />
        <MetricCard 
          title="Conciliações Total"
          value={stats.qtd_conciliacoes || 0}
          icon={FileText}
          color="teal"
        />
        <MetricCard 
          title="Pendentes"
          value={stats.qtd_conciliacoes_pendentes || 0}
          icon={AlertCircle}
          color="orange"
        />
        <MetricCard 
          title="Concluídas"
          value={stats.qtd_conciliacoes_concluidas || 0}
          icon={CheckCircle}
          color="green"
        />
      </div>

      {/* Ações Rápidas */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <button 
          onClick={() => navigate('/conciliacao/nova')}
          className="p-4 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl hover:from-sky-600 hover:to-indigo-600 transition text-left shadow-md group"
        >
          <Upload className="w-5 h-5 mb-2 group-hover:scale-110 transition" />
          <span className="font-medium block">Nova Conciliação</span>
          <span className="text-xs opacity-90">Importar XML TISS</span>
        </button>
        
        <button 
          onClick={() => handleQuickStatClick('glosas')}
          className="p-4 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-xl hover:from-amber-600 hover:to-orange-600 transition text-left shadow-md group"
        >
          <AlertCircle className="w-5 h-5 mb-2 group-hover:scale-110 transition" />
          <span className="font-medium block">Gerenciar Glosas</span>
          <span className="text-xs opacity-90">{quickStats.glosas_abertas} pendentes</span>
        </button>
        
        <button 
          onClick={() => navigate('/relatorios')}
          className="p-4 bg-gradient-to-r from-purple-500 to-indigo-500 text-white rounded-xl hover:from-purple-600 hover:to-indigo-600 transition text-left shadow-md group"
        >
          <BarChart3 className="w-5 h-5 mb-2 group-hover:scale-110 transition" />
          <span className="font-medium block">Relatórios</span>
          <span className="text-xs opacity-90">Gerar análises</span>
        </button>
        
        <button 
          onClick={() => navigate('/unidades')}
          className="p-4 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl hover:from-emerald-600 hover:to-teal-600 transition text-left shadow-md group"
        >
          <Building2 className="w-5 h-5 mb-2 group-hover:scale-110 transition" />
          <span className="font-medium block">Unidades</span>
          <span className="text-xs opacity-90">{unidades.length} ativas</span>
        </button>
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Faturamento por Convênio</h3>
            <button 
              onClick={() => navigate('/relatorios/convenios')}
              className="text-sky-600 hover:text-sky-700 transition"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          {faturamentoConvenio.length > 0 ? (
            <SimpleBarChart data={faturamentoConvenio.slice(0, 5)} />
          ) : (
            <p className="text-gray-500 text-center py-8">Nenhum dado disponível para o período</p>
          )}
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Faturamento por Unidade</h3>
            <button 
              onClick={() => navigate('/unidades')}
              className="text-sky-600 hover:text-sky-700 transition"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          {faturamentoUnidade.length > 0 ? (
            <SimpleBarChart data={faturamentoUnidade} />
          ) : (
            <p className="text-gray-500 text-center py-8">Nenhum dado disponível para o período</p>
          )}
        </div>
      </div>

      {/* Evolução Mensal */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-4">
          <h3 className="text-lg font-semibold text-gray-900">Evolução do Faturamento</h3>
        </div>
        {evolucaoMensal.length > 0 ? (
          <LineChart data={evolucaoMensal} />
        ) : (
          <p className="text-gray-500 text-center py-8">Nenhum dado disponível para o período</p>
        )}
      </div>

      {/* Tabelas: Conciliações e Glosas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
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
        
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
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
            onViewGlosa={(item) => {
              if (item.conciliacao_id) {
                navigate(`/conciliacao/glosas/${item.conciliacao_id}`)
              }
            }}
          />
        </div>
      </div>

      {/* Modal de Detalhes da Conciliação */}
      <ModalDetalhesConciliacao 
        isOpen={modalConciliacaoOpen}
        onClose={() => setModalConciliacaoOpen(false)}
        conciliacao={conciliacaoSelecionada}
        onNavigate={handleNavigate}
      />

      {/* Modal de Detalhes (Quick Stats) */}
      <ModalDetalhes 
        isOpen={modalOpen} 
        onClose={() => setModalOpen(false)} 
        title={modalTitle}
        onNavigate={modalNavigateTo ? () => handleNavigate(modalNavigateTo) : null}
      >
        {modalContent}
      </ModalDetalhes>
    </div>
  )
}
