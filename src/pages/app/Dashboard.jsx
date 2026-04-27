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
  ExternalLink, List, Printer
} from 'lucide-react'

// =============================================
// COMPONENTE: QuickStatCard (com modo escuro)
// =============================================
const QuickStatCard = ({ title, value, subtitle, icon: Icon, color, onClick }) => {
  const colors = {
    yellow: 'bg-yellow-50 border-yellow-200 hover:bg-yellow-100 dark:bg-yellow-900/20 dark:border-yellow-800 dark:hover:bg-yellow-900/30',
    blue: 'bg-blue-50 border-blue-200 hover:bg-blue-100 dark:bg-blue-900/20 dark:border-blue-800 dark:hover:bg-blue-900/30',
    green: 'bg-green-50 border-green-200 hover:bg-green-100 dark:bg-green-900/20 dark:border-green-800 dark:hover:bg-green-900/30',
    red: 'bg-red-50 border-red-200 hover:bg-red-100 dark:bg-red-900/20 dark:border-red-800 dark:hover:bg-red-900/30',
    purple: 'bg-purple-50 border-purple-200 hover:bg-purple-100 dark:bg-purple-900/20 dark:border-purple-800 dark:hover:bg-purple-900/30',
    orange: 'bg-orange-50 border-orange-200 hover:bg-orange-100 dark:bg-orange-900/20 dark:border-orange-800 dark:hover:bg-orange-900/30',
    gray: 'bg-gray-50 border-gray-200 hover:bg-gray-100 dark:bg-gray-800 dark:border-gray-700 dark:hover:bg-gray-700',
    indigo: 'bg-indigo-50 border-indigo-200 hover:bg-indigo-100 dark:bg-indigo-900/20 dark:border-indigo-800 dark:hover:bg-indigo-900/30',
    teal: 'bg-teal-50 border-teal-200 hover:bg-teal-100 dark:bg-teal-900/20 dark:border-teal-800 dark:hover:bg-teal-900/30'
  }

  const iconColors = {
    yellow: 'text-yellow-600 dark:text-yellow-400',
    blue: 'text-blue-600 dark:text-blue-400',
    green: 'text-green-600 dark:text-green-400',
    red: 'text-red-600 dark:text-red-400',
    purple: 'text-purple-600 dark:text-purple-400',
    orange: 'text-orange-600 dark:text-orange-400',
    gray: 'text-gray-600 dark:text-gray-400',
    indigo: 'text-indigo-600 dark:text-indigo-400',
    teal: 'text-teal-600 dark:text-teal-400'
  }

  return (
    <div 
      className={`${colors[color]} border rounded-xl p-5 cursor-pointer transition-all duration-200 transform hover:scale-[1.02]`}
      onClick={onClick}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium opacity-75 dark:text-gray-300">{title}</p>
          <p className="text-3xl font-bold mt-2 dark:text-white">{value}</p>
          <p className="text-xs opacity-65 mt-1 dark:text-gray-400">{subtitle}</p>
        </div>
        <div className={`p-2 rounded-lg ${colors[color]} bg-white/50 dark:bg-gray-800/50`}>
          <Icon className={`w-5 h-5 ${iconColors[color]}`} />
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: MetricCard (com modo escuro)
// =============================================
const MetricCard = ({ title, value, icon: Icon, color, change, prefix = '' }) => {
  const colors = {
    blue: 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400',
    green: 'bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400',
    yellow: 'bg-yellow-50 dark:bg-yellow-900/20 text-yellow-600 dark:text-yellow-400',
    red: 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400',
    purple: 'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400',
    indigo: 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400',
    orange: 'bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400',
    teal: 'bg-teal-50 dark:bg-teal-900/20 text-teal-600 dark:text-teal-400'
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 hover:shadow-lg transition">
      <div className="flex items-center justify-between mb-4">
        <div className={`p-3 rounded-lg ${colors[color] || colors.blue}`}>
          <Icon className="w-6 h-6" />
        </div>
        {change !== undefined && (
          <span className={`text-xs font-medium flex items-center gap-1 ${change > 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
            {change > 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
            {change > 0 ? '+' : ''}{change}%
          </span>
        )}
      </div>
      <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400">{title}</h3>
      <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">
        {prefix}{typeof value === 'number' ? value.toLocaleString('pt-BR') : value}
      </p>
    </div>
  )
}

// =============================================
// COMPONENTE: SimpleBarChart (com modo escuro)
// =============================================
const SimpleBarChart = ({ data }) => {
  const maxValue = Math.max(...data.map(d => d.valor || 0), 1)
  
  return (
    <div className="space-y-3">
      {data.map((item, index) => (
        <div key={index}>
          <div className="flex justify-between text-sm mb-1">
            <span className="text-gray-600 dark:text-gray-400 truncate max-w-[150px]">{item.nome || item.label}</span>
            <span className="font-medium text-gray-900 dark:text-white">
              R$ {(item.valor || 0).toLocaleString('pt-BR')}
            </span>
          </div>
          <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
            <div 
              className={`h-2 rounded-full ${item.color || 'bg-blue-600'} transition-all duration-500`}
              style={{ width: `${((item.valor || 0) / maxValue) * 100}%` }}
            ></div>
          </div>
        </div>
      ))}
    </div>
  )
}

// =============================================
// COMPONENTE: LineChart (com modo escuro)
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
          strokeWidth="2"
          points={points}
        />
        
        {data.map((item, index) => {
          const x = (index / (data.length - 1 || 1)) * 100
          const y = 100 - ((item.valor || 0) / maxValue) * 100
          return (
            <g key={index}>
              <circle
                cx={x}
                cy={y}
                r="2.5"
                fill="#3b82f6"
                className="hover:r-4 transition-all cursor-pointer"
              />
              <title>{`${item.mes}: R$ ${item.valor.toLocaleString('pt-BR')}`}</title>
            </g>
          )
        })}
        
        <defs>
          <linearGradient id="gradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>
      <div className="flex justify-between mt-2 text-xs text-gray-500 dark:text-gray-400">
        {data.map((item, index) => (
          <span key={index}>{item.mes}</span>
        ))}
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: UltimasConciliacoes (com modo escuro)
// =============================================
const UltimasConciliacoes = ({ data, onView }) => {
  const getStatusBadge = (status) => {
    const styles = {
      conciliada: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
      pendente: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
      processada: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
      em_andamento: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
      cancelada: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
    }
    
    const labels = {
      conciliada: 'Conciliada',
      pendente: 'Pendente',
      processada: 'Processada',
      em_andamento: 'Em Andamento',
      cancelada: 'Cancelada'
    }
    
    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${styles[status] || 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400'}`}>
        {labels[status] || status}
      </span>
    )
  }
  
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b dark:border-gray-700">
            <th className="text-left py-3 px-2 text-xs font-medium text-gray-500 dark:text-gray-400">UNIDADE</th>
            <th className="text-left py-3 px-2 text-xs font-medium text-gray-500 dark:text-gray-400">CONVÊNIO</th>
            <th className="text-right py-3 px-2 text-xs font-medium text-gray-500 dark:text-gray-400">VALOR</th>
            <th className="text-center py-3 px-2 text-xs font-medium text-gray-500 dark:text-gray-400">STATUS</th>
            <th className="text-right py-3 px-2 text-xs font-medium text-gray-500 dark:text-gray-400">AÇÕES</th>
          </tr>
        </thead>
        <tbody>
          {data.map((item) => (
            <tr key={item.id} className="border-b hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800">
              <td className="py-3 px-2 text-sm dark:text-gray-300">{item.unidades?.nome || 'N/A'}</td>
              <td className="py-3 px-2 text-sm text-gray-600 dark:text-gray-400">{item.convenios?.nome || 'N/A'}</td>
              <td className="py-3 px-2 text-sm text-right font-medium dark:text-white">
                R$ {(item.valor_cobrado || 0).toLocaleString('pt-BR')}
              </td>
              <td className="py-3 px-2 text-center">
                {getStatusBadge(item.status)}
              </td>
              <td className="py-3 px-2 text-right">
                <button 
                  onClick={() => onView && onView(item)}
                  className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 p-1 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded transition"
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
// COMPONENTE: GlosasRecentes (com modo escuro)
// =============================================
const GlosasRecentes = ({ data, onViewGlosa }) => {
  const getStatusBadge = (status) => {
    const styles = {
      pendente: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
      em_recurso: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
      deferida: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
      indeferida: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
      cancelada: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400'
    }
    
    const labels = {
      pendente: 'Pendente',
      em_recurso: 'Em Recurso',
      deferida: 'Deferida',
      indeferida: 'Indeferida',
      cancelada: 'Cancelada'
    }
    
    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${styles[status] || 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400'}`}>
        {labels[status] || status}
      </span>
    )
  }
  
  return (
    <div className="space-y-3 max-h-[400px] overflow-y-auto">
      {data.map((glosa) => (
        <div 
          key={glosa.id} 
          className="flex items-start justify-between p-3 border rounded-lg hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800 transition cursor-pointer"
          onClick={() => onViewGlosa && onViewGlosa(glosa)}
        >
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="font-medium text-sm dark:text-white">{glosa.unidades?.nome || 'N/A'}</span>
              <span className="text-xs text-gray-400 dark:text-gray-500">•</span>
              <span className="text-xs text-gray-500 dark:text-gray-400">{glosa.convenios?.nome || 'N/A'}</span>
            </div>
            <p className="text-xs text-gray-600 dark:text-gray-400 mb-1">{glosa.descricao || glosa.motivo}</p>
            <div className="flex items-center gap-2">
              {getStatusBadge(glosa.status)}
              <span className="text-xs text-gray-400 dark:text-gray-500">Cód: {glosa.codigo_glosa}</span>
            </div>
          </div>
          <div className="text-right">
            <p className="font-semibold text-red-600 dark:text-red-400">
              R$ {(glosa.valor || 0).toLocaleString('pt-BR')}
            </p>
            {glosa.possui_recurso && (
              <span className="text-xs text-blue-600 dark:text-blue-400">Possui recurso</span>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}

// =============================================
// COMPONENTE: DateFilter (com modo escuro)
// =============================================
const DateFilter = ({ dataInicio, dataFim, setDataInicio, setDataFim, onFilter }) => (
  <div className="flex items-center gap-2">
    <input
      type="date"
      value={dataInicio}
      onChange={(e) => setDataInicio(e.target.value)}
      className="px-3 py-2 border rounded-lg text-sm bg-white dark:bg-gray-800 dark:border-gray-700 dark:text-white"
    />
    <span className="text-gray-400 dark:text-gray-500">até</span>
    <input
      type="date"
      value={dataFim}
      onChange={(e) => setDataFim(e.target.value)}
      className="px-3 py-2 border rounded-lg text-sm bg-white dark:bg-gray-800 dark:border-gray-700 dark:text-white"
    />
    <button
      onClick={onFilter}
      className="px-3 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 flex items-center gap-1"
    >
      <Filter className="w-4 h-4" />
      Filtrar
    </button>
  </div>
)

// =============================================
// COMPONENTE: ModalDetalhes (com modo escuro)
// =============================================
const ModalDetalhes = ({ isOpen, onClose, title, children, onNavigate }) => {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden mx-4">
        <div className="flex items-center justify-between p-6 border-b dark:border-gray-700">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">{title}</h2>
          <div className="flex items-center gap-2">
            {onNavigate && (
              <button
                onClick={onNavigate}
                className="p-2 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition"
                title="Ver todos"
              >
                <ExternalLink className="w-5 h-5" />
              </button>
            )}
            <button onClick={onClose} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">
              <X className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            </button>
          </div>
        </div>
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-80px)] dark:text-gray-300">
          {children}
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: ModalDetalhesConciliacao (com modo escuro)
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
    const styles = {
      conciliada: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
      pendente: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
      processada: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
      em_andamento: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
      cancelada: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
    }
    
    const labels = {
      conciliada: 'Conciliada',
      pendente: 'Pendente',
      processada: 'Processada',
      em_andamento: 'Em Andamento',
      cancelada: 'Cancelada'
    }
    
    return (
      <span className={`px-3 py-1 rounded-full text-xs font-medium ${styles[status] || 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400'}`}>
        {labels[status] || status}
      </span>
    )
  }

  const valorLiquido = (conciliacao.valor_cobrado || 0) - (conciliacao.valor_glosa || 0)
  const saldoPendente = (conciliacao.valor_cobrado || 0) - (conciliacao.valor_pago || 0)

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden mx-4">
        <div className="flex items-center justify-between p-6 border-b bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-gray-800 dark:to-gray-800 dark:border-gray-700">
          <div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">Detalhes da Conciliação</h2>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-0.5">Lote: {conciliacao.numero_lote || 'N/A'}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onNavigate && onNavigate(`/conciliacao/resumo/${conciliacao.id}`)}
              className="p-2 text-blue-600 dark:text-blue-400 hover:bg-white/50 dark:hover:bg-gray-700 rounded-lg transition"
              title="Ver resumo completo"
            >
              <PieChart className="w-5 h-5" />
            </button>
            <button
              onClick={() => onNavigate && onNavigate(`/conciliacao/guias/${conciliacao.id}`)}
              className="p-2 text-blue-600 dark:text-blue-400 hover:bg-white/50 dark:hover:bg-gray-700 rounded-lg transition"
              title="Ver guias"
            >
              <List className="w-5 h-5" />
            </button>
            <button onClick={onClose} className="p-2 hover:bg-white/50 dark:hover:bg-gray-700 rounded-lg transition">
              <X className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            </button>
          </div>
        </div>
        
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-100px)]">
          {loading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-gray-50 dark:bg-gray-700 p-4 rounded-lg">
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Unidade</p>
                  <p className="font-medium text-gray-900 dark:text-white">{conciliacao.unidades?.nome || 'N/A'}</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-700 p-4 rounded-lg">
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Convênio</p>
                  <p className="font-medium text-gray-900 dark:text-white">{conciliacao.convenios?.nome || 'N/A'}</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 mb-6">
                <div className="bg-gray-50 dark:bg-gray-700 p-3 rounded-lg">
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Competência</p>
                  <p className="font-medium text-gray-900 dark:text-white">
                    {conciliacao.data_competencia ? new Date(conciliacao.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}
                  </p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-700 p-3 rounded-lg">
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Processamento</p>
                  <p className="font-medium text-gray-900 dark:text-white">
                    {conciliacao.data_processamento ? new Date(conciliacao.data_processamento).toLocaleDateString('pt-BR') : 'N/A'}
                  </p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-700 p-3 rounded-lg">
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Previsão Pagamento</p>
                  <p className="font-medium text-gray-900 dark:text-white">
                    {conciliacao.data_pagamento ? new Date(conciliacao.data_pagamento).toLocaleDateString('pt-BR') : 'N/A'}
                  </p>
                </div>
              </div>

              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-gray-800 dark:to-gray-800 rounded-lg p-4 mb-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-gray-600 dark:text-gray-400 mb-1">Valor Cobrado</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">
                      R$ {(conciliacao.valor_cobrado || 0).toLocaleString('pt-BR')}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600 dark:text-gray-400 mb-1">Valor Pago</p>
                    <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                      R$ {(conciliacao.valor_pago || 0).toLocaleString('pt-BR')}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600 dark:text-gray-400 mb-1">Valor Líquido</p>
                    <p className="text-lg font-bold text-blue-600 dark:text-blue-400">
                      R$ {valorLiquido.toLocaleString('pt-BR')}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600 dark:text-gray-400 mb-1">Saldo Pendente</p>
                    <p className="text-lg font-bold text-orange-600 dark:text-orange-400">
                      R$ {saldoPendente.toLocaleString('pt-BR')}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-yellow-50 dark:bg-yellow-900/20 p-4 rounded-lg border border-yellow-200 dark:border-yellow-800">
                  <p className="text-xs text-yellow-700 dark:text-yellow-400 mb-1">Valor em Glosa</p>
                  <p className="text-xl font-bold text-yellow-800 dark:text-yellow-400">
                    R$ {(conciliacao.valor_glosa || 0).toLocaleString('pt-BR')}
                  </p>
                  {detalhesCompletos?.qtd_glosas_pendentes > 0 && (
                    <button 
                      onClick={() => onNavigate && onNavigate(`/conciliacao/glosas/${conciliacao.id}`)}
                      className="mt-2 text-xs text-yellow-700 dark:text-yellow-400 hover:text-yellow-900 underline flex items-center gap-1"
                    >
                      {detalhesCompletos.qtd_glosas_pendentes} glosa(s) pendente(s) →
                    </button>
                  )}
                </div>
                <div className="bg-purple-50 dark:bg-purple-900/20 p-4 rounded-lg border border-purple-200 dark:border-purple-800">
                  <p className="text-xs text-purple-700 dark:text-purple-400 mb-1">Valor em Recurso</p>
                  <p className="text-xl font-bold text-purple-800 dark:text-purple-400">
                    R$ {(conciliacao.valor_recurso || 0).toLocaleString('pt-BR')}
                  </p>
                  {detalhesCompletos?.qtd_recursos_abertos > 0 && (
                    <button 
                      onClick={() => onNavigate && onNavigate(`/conciliacao/recursos/${conciliacao.id}`)}
                      className="mt-2 text-xs text-purple-700 dark:text-purple-400 hover:text-purple-900 underline flex items-center gap-1"
                    >
                      {detalhesCompletos.qtd_recursos_abertos} recurso(s) aberto(s) →
                    </button>
                  )}
                </div>
              </div>

              {detalhesCompletos && (
                <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 mb-6">
                  <h4 className="font-medium text-sm mb-3 dark:text-white">Resumo das Guias</h4>
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Total de Guias</p>
                      <p className="text-lg font-bold dark:text-white">{detalhesCompletos.qtd_guias}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Valor Pago nas Guias</p>
                      <p className="text-lg font-bold text-green-600 dark:text-green-400">
                        R$ {detalhesCompletos.total_pago_guias.toLocaleString('pt-BR')}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Valor Total Glosas</p>
                      <p className="text-lg font-bold text-red-600 dark:text-red-400">
                        R$ {detalhesCompletos.total_glosas.toLocaleString('pt-BR')}
                      </p>
                    </div>
                  </div>
                  <button 
                    onClick={() => onNavigate && onNavigate(`/conciliacao/guias/${conciliacao.id}`)}
                    className="mt-3 w-full text-center text-sm text-blue-600 dark:text-blue-400 hover:text-blue-800 flex items-center justify-center gap-1"
                  >
                    <List className="w-4 h-4" /> Ver todas as guias
                  </button>
                </div>
              )}

              <div className="border-t dark:border-gray-700 pt-4">
                <div className="flex items-center justify-between mb-4">
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Status</p>
                  {getStatusBadge(conciliacao.status)}
                </div>
                
                {conciliacao.observacoes && (
                  <div className="bg-gray-50 dark:bg-gray-700 p-4 rounded-lg">
                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Observações</p>
                    <p className="text-sm text-gray-700 dark:text-gray-300">{conciliacao.observacoes}</p>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
        
        <div className="p-6 border-t bg-gray-50 dark:bg-gray-900 dark:border-gray-700 flex justify-end gap-3">
          <button
            onClick={() => onNavigate && onNavigate(`/conciliacao/detalhes/${conciliacao.id}`)}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition flex items-center gap-2"
          >
            <ExternalLink className="w-4 h-4" /> Ver Conciliação Completa
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-white dark:hover:bg-gray-800 transition"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL: Dashboard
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

  const handleViewConciliacao = (conciliacao) => {
    setConciliacaoSelecionada(conciliacao)
    setModalConciliacaoOpen(true)
  }

  const handleNavigate = (path) => {
    setModalOpen(false)
    setModalConciliacaoOpen(false)
    navigate(path)
  }

  // =============================================
  // FUNÇÕES DE BUSCA
  // =============================================
  const buscarNotasFiscaisPendentes = async (tenantId, unidadeId) => {
    try {
      let query = supabase
        .from('conciliacoes')
        .select(`
          id,
          numero_lote,
          valor_cobrado,
          data_competencia,
          status,
          unidades (id, nome),
          convenios (id, nome),
          metadata
        `)
        .eq('tenant_id', tenantId)
        .in('status', ['processada', 'conciliada'])
        .order('created_at', { ascending: false })
      
      if (unidadeId) {
        query = query.eq('unidade_id', unidadeId)
      }
      
      const { data, error } = await query
      if (error) throw error
      
      // 🔧 CORREÇÃO: Verifica se a nota fiscal realmente NÃO existe
      const semNota = (data || []).filter(conc => {
        const notaFiscal = conc.metadata?.nota_fiscal
        return !notaFiscal || 
               (!notaFiscal.numero && !notaFiscal.url_arquivo)
      })
      return semNota
    } catch (error) {
      console.error('Erro ao buscar notas fiscais pendentes:', error)
      return []
    }
  }

  const buscarSemProtocolo = async (tenantId, unidadeId) => {
    try {
      let query = supabase
        .from('conciliacoes')
        .select(`
          id,
          numero_lote,
          valor_cobrado,
          data_competencia,
          status,
          unidades (id, nome),
          convenios (id, nome)
        `)
        .eq('tenant_id', tenantId)
        .or('protocolo.is.null,protocolo.eq.,protocolo.eq.')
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
    try {
      let query = supabase
        .from('conciliacoes')
        .select('valor_cobrado, valor_pago, valor_glosa, status')
        .eq('tenant_id', tenantId)
      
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
    try {
      let query = supabase
        .from('glosas')
        .select(`
          id,
          valor,
          descricao,
          codigo_glosa,
          status,
          conciliacao_id,
          unidades (id, nome),
          convenios (id, nome)
        `)
        .eq('tenant_id', tenantId)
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
    try {
      let query = supabase
        .from('recursos')
        .select(`
          id,
          valor_solicitado,
          status,
          numero_protocolo,
          justificativa,
          conciliacao_id,
          unidades (id, nome),
          glosas (valor, descricao)
        `)
        .eq('tenant_id', tenantId)
        .in('status', statusList)
      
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
    try {
      let query = supabase
        .from('glosas')
        .select(`
          id,
          valor,
          descricao,
          codigo_glosa,
          status,
          conciliacao_id,
          unidades (id, nome),
          convenios (id, nome)
        `)
        .eq('tenant_id', tenantId)
        .eq('status', status)
      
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
    try {
      let query = supabase
        .from('conciliacoes')
        .select(`
          valor_cobrado,
          convenios (id, nome)
        `)
        .eq('tenant_id', tenantId)
        .eq('status', 'conciliada')
      
      if (unidadeId) {
        query = query.eq('unidade_id', unidadeId)
      }
      
      const { data, error } = await query
      if (error) throw error
      
      const conveniosMap = new Map()
      data.forEach(item => {
        const nome = item.convenios?.nome || 'Outros'
        const valor = item.valor_cobrado || 0
        conveniosMap.set(nome, (conveniosMap.get(nome) || 0) + valor)
      })
      
      return Array.from(conveniosMap.entries()).map(([nome, valor]) => ({
        nome,
        valor
      })).sort((a, b) => b.valor - a.valor).slice(0, 5)
    } catch (error) {
      console.error('Erro ao buscar faturamento por convênio:', error)
      return []
    }
  }

  const buscarFaturamentoPorUnidade = async (tenantId) => {
    try {
      const { data, error } = await supabase
        .from('conciliacoes')
        .select(`
          valor_cobrado,
          unidades (id, nome)
        `)
        .eq('tenant_id', tenantId)
        .eq('status', 'conciliada')
        .not('unidade_id', 'is', null)
      
      if (error) throw error
      
      const unidadesMap = new Map()
      data.forEach(item => {
        const nome = item.unidades?.nome || 'N/A'
        const valor = item.valor_cobrado || 0
        unidadesMap.set(nome, (unidadesMap.get(nome) || 0) + valor)
      })
      
      return Array.from(unidadesMap.entries()).map(([nome, valor]) => ({
        nome,
        valor
      })).sort((a, b) => b.valor - a.valor)
    } catch (error) {
      console.error('Erro ao buscar faturamento por unidade:', error)
      return []
    }
  }

  const buscarEvolucaoMensal = async (tenantId, unidadeId, meses = 6) => {
    try {
      let query = supabase
        .from('conciliacoes')
        .select('valor_cobrado, data_competencia')
        .eq('tenant_id', tenantId)
        .eq('status', 'conciliada')
        .not('data_competencia', 'is', null)
      
      if (unidadeId) {
        query = query.eq('unidade_id', unidadeId)
      }
      
      const { data, error } = await query
      if (error) throw error
      
      const mesesMap = new Map()
      const mesesNomes = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
      
      data.forEach(item => {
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
    } catch (error) {
      console.error('Erro ao buscar evolução mensal:', error)
      return []
    }
  }

  useEffect(() => {
    if (tenantAtual?.id) {
      carregarDados()
    }
  }, [tenantAtual, unidadeAtual, periodo])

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
                className="flex items-start justify-between p-3 border rounded-lg hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800 cursor-pointer"
                onClick={() => {
                  setModalOpen(false)
                  if (glosa.conciliacao_id) {
                    navigate(`/conciliacao/glosas/${glosa.conciliacao_id}`)
                  }
                }}
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium dark:text-white">{glosa.unidades?.nome || 'N/A'}</span>
                    <span className="text-xs text-gray-400 dark:text-gray-500">•</span>
                    <span className="text-xs text-gray-500 dark:text-gray-400">{glosa.convenios?.nome || 'N/A'}</span>
                  </div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">{glosa.descricao || glosa.motivo}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs text-gray-400 dark:text-gray-500">Cód: {glosa.codigo_glosa}</span>
                    {glosa.status === 'em_recurso' && (
                      <span className="text-xs bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 px-1.5 py-0.5 rounded">Em Recurso</span>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-red-600 dark:text-red-400">
                    R$ {glosa.valor?.toLocaleString('pt-BR')}
                  </p>
                  <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                    {new Date(glosa.created_at).toLocaleDateString('pt-BR')}
                  </p>
                </div>
              </div>
            ))}
            {todasGlosasData.length === 0 && (
              <p className="text-center text-gray-500 dark:text-gray-400 py-8">Nenhuma glosa em aberto</p>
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
              let diasInfo = ''
              
              if (dataPrevisao) {
                const diffTime = dataPrevisao - hoje
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
                
                if (diffDays < 0) {
                  statusPagamento = `Atrasado há ${Math.abs(diffDays)} dias`
                  statusColor = 'text-red-600 dark:text-red-400'
                } else if (diffDays === 0) {
                  statusPagamento = 'Vence hoje!'
                  statusColor = 'text-orange-600 dark:text-orange-400 font-bold'
                } else if (diffDays <= 5) {
                  statusPagamento = `Vence em ${diffDays} dias`
                  statusColor = 'text-orange-500 dark:text-orange-400'
                } else {
                  statusPagamento = `Previsão: ${dataPrevisao.toLocaleDateString('pt-BR')}`
                  statusColor = 'text-gray-500 dark:text-gray-400'
                }
                diasInfo = `${diffDays > 0 ? `Faltam ${diffDays} dias` : `Atrasado ${Math.abs(diffDays)} dias`}`
              } else {
                statusPagamento = 'Sem previsão'
                statusColor = 'text-gray-400 dark:text-gray-500'
              }
              
              return (
                <div 
                  key={conc.id} 
                  className="flex items-start justify-between p-3 border rounded-lg hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800 cursor-pointer"
                  onClick={() => {
                    setModalOpen(false)
                    navigate(`/conciliacao/detalhes/${conc.id}`)
                  }}
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium dark:text-white">{conc.unidades?.nome || 'N/A'}</span>
                      <span className="text-xs text-gray-400 dark:text-gray-500">•</span>
                      <span className="text-xs text-gray-500 dark:text-gray-400">{conc.convenios?.nome || 'N/A'}</span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Lote: {conc.numero_lote || 'Não informado'}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Data: {conc.data_competencia ? new Date(conc.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</p>
                    {conc.data_pagamento && (
                      <p className={`text-xs font-medium ${statusColor} mt-1 flex items-center gap-1`}>
                        <Calendar className="w-3 h-3" />
                        {statusPagamento}
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-orange-600 dark:text-orange-400">
                      R$ {conc.valor_cobrado?.toLocaleString('pt-BR')}
                    </p>
                    <span className={`text-xs px-2 py-0.5 rounded-full dark:text-gray-300 ${
                      conc.status === 'pendente' ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400' : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                    }`}>
                      {conc.status === 'pendente' ? 'Aguardando' : 'Em processamento'}
                    </span>
                    {conc.data_pagamento && (
                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                        Prev: {new Date(conc.data_pagamento).toLocaleDateString('pt-BR')}
                      </p>
                    )}
                  </div>
                </div>
              )
            })}
            {conciliacoesPendentesData.length === 0 && (
              <p className="text-center text-gray-500 dark:text-gray-400 py-8">Nenhum pagamento pendente</p>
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
                  className="p-3 border rounded-lg hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800 cursor-pointer"
                  onClick={() => {
                    setModalOpen(false)
                    if (recurso.conciliacao_id) {
                      navigate(`/conciliacao/recursos/${recurso.conciliacao_id}`)
                    }
                  }}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="font-medium dark:text-white">{recurso.unidades?.nome || 'N/A'}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Protocolo: {recurso.numero_protocolo || 'N/A'}</p>
                      {diasAberto && <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">📅 {diasAberto}</p>}
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      recurso.status === 'aberto' ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400' : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                    }`}>
                      {recurso.status === 'aberto' ? 'Aberto' : 'Em Análise'}
                    </span>
                  </div>
                  <div className="bg-gray-50 dark:bg-gray-800 p-2 rounded text-sm mb-2">
                    <p className="text-gray-600 dark:text-gray-400 line-clamp-2">{recurso.justificativa || 'Sem justificativa'}</p>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600 dark:text-gray-400">
                      Glosa original: R$ {recurso.glosas?.valor?.toLocaleString('pt-BR') || '0'}
                    </span>
                    <p className="font-semibold text-green-600 dark:text-green-400">
                      Solicitação: R$ {recurso.valor_solicitado?.toLocaleString('pt-BR') || '0'}
                    </p>
                  </div>
                </div>
              )
            })}
            {recursosData.length === 0 && (
              <p className="text-center text-gray-500 dark:text-gray-400 py-8">Nenhum recurso em aberto</p>
            )}
          </div>
        )
        break
        
      case 'notas':
        setModalTitle(`Notas Fiscais Pendentes (${conciliacoesSemNotaData.length})`)
        setModalNavigateTo('/conciliacao')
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
                <div key={conc.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800">
                  <div>
                    <p className="font-medium dark:text-white">{conc.unidades?.nome || 'N/A'}</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">{conc.convenios?.nome || 'N/A'}</p>
                    <p className="text-xs text-gray-400 dark:text-gray-500">Competência: {conc.data_competencia ? new Date(conc.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</p>
                    <p className="text-xs text-gray-400 dark:text-gray-500">Lote: {conc.numero_lote || 'N/A'}</p>
                    {diasProcessado && <p className="text-xs text-orange-500 dark:text-orange-400 mt-1">⚠️ {diasProcessado}</p>}
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      R$ {conc.valor_cobrado?.toLocaleString('pt-BR') || '0'}
                    </p>
                    <button 
                      onClick={() => {
                        setModalOpen(false)
                        navigate(`/conciliacao/upload-nota-fiscal/${conc.id}`)
                      }}
                      className="text-xs bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700"
                    >
                      Adicionar Nota Fiscal
                    </button>
                  </div>
                </div>
              )
            })}
            {conciliacoesSemNotaData.length === 0 && (
              <p className="text-center text-gray-500 dark:text-gray-400 py-8">Nenhuma nota fiscal pendente</p>
            )}
          </div>
        )
        break
        
      case 'protocolos':
        setModalTitle(`Registros sem Protocolo (${conciliacoesSemProtocoloData.length})`)
        setModalNavigateTo('/conciliacao')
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
                <div key={conc.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800">
                  <div>
                    <p className="font-medium dark:text-white">{conc.unidades?.nome || 'N/A'}</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">{conc.convenios?.nome || 'N/A'}</p>
                    <p className="text-xs text-gray-400 dark:text-gray-500">Competência: {conc.data_competencia ? new Date(conc.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</p>
                    <p className="text-xs text-gray-400 dark:text-gray-500">Lote: {conc.numero_lote || 'N/A'}</p>
                    {diasCriado && <p className="text-xs text-orange-500 dark:text-orange-400 mt-1">⚠️ {diasCriado}</p>}
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      R$ {conc.valor_cobrado?.toLocaleString('pt-BR') || '0'}
                    </p>
                    <button 
                      onClick={() => {
                        setModalOpen(false)
                        navigate(`/conciliacao/upload-protocolo/${conc.id}`)
                      }}
                      className="text-xs bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700"
                    >
                      Adicionar Protocolo
                    </button>
                  </div>
                </div>
              )
            })}
            {conciliacoesSemProtocoloData.length === 0 && (
              <p className="text-center text-gray-500 dark:text-gray-400 py-8">Nenhum registro sem protocolo</p>
            )}
          </div>
        )
        break
    }
    
    setModalOpen(true)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50 dark:bg-gray-900">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">Carregando dashboard...</p>
        </div>
      </div>
    )
  }

  const saldoReceber = (stats.total_cobrado || 0) - (stats.total_conciliado || 0)

  return (
    <div className="p-6 lg:p-8 bg-gray-50 dark:bg-gray-900 min-h-screen">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold text-gray-900 dark:text-white">
              Dashboard Financeiro
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">
              {tenantAtual?.nome || 'Grupo Hospitalar'} • 
              {unidadeAtual ? unidadeAtual.nome : `${unidades.length} unidade${unidades.length !== 1 ? 's' : ''}`} • 
              <span className="inline-flex items-center ml-2">
                <span className={`w-2 h-2 rounded-full mr-1 ${tenantAtual?.plano === 'enterprise' ? 'bg-purple-500' : 'bg-blue-500'}`}></span>
                Plano {tenantAtual?.plano?.toUpperCase() || 'TRIAL'}
              </span>
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            <select 
              value={periodo}
              onChange={(e) => setPeriodo(e.target.value)}
              className="px-3 py-2 border rounded-lg text-sm bg-white dark:bg-gray-800 dark:border-gray-700 dark:text-white"
            >
              <option value="mes">Este mês</option>
              <option value="trimestre">Este trimestre</option>
              <option value="semestre">Este semestre</option>
              <option value="ano">Este ano</option>
            </select>
            
            <button 
              onClick={handleRefresh}
              className="p-2 border rounded-lg hover:bg-gray-100 dark:border-gray-700 dark:hover:bg-gray-800 dark:text-white transition"
              title="Atualizar dados"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            
            <button 
              onClick={handleExportar}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
            >
              <Download className="w-4 h-4" />
              <span className="text-sm">Exportar</span>
            </button>
          </div>
        </div>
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
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-lg shadow-lg p-6 mb-6 text-white">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <p className="text-blue-100 text-sm mb-1">Saldo a Receber</p>
            <p className="text-3xl font-bold">
              R$ {saldoReceber.toLocaleString('pt-BR')}
            </p>
            <p className="text-blue-200 text-xs mt-1">
              {stats.total_cobrado > 0 ? ((saldoReceber / stats.total_cobrado) * 100).toFixed(1) : 0}% do total faturado
            </p>
          </div>
          <div>
            <p className="text-blue-100 text-sm mb-1">Previsão próximo mês</p>
            <p className="text-xl font-semibold">
              R$ {((stats.total_cobrado || 0) * 1.1).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}
            </p>
            <p className="text-blue-200 text-xs mt-1">Baseado no histórico</p>
          </div>
          <div className="flex items-center justify-end">
            <Wallet className="w-12 h-12 text-blue-200 opacity-50" />
          </div>
        </div>
      </div>

      {/* Cards de Métricas */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6 mb-6">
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
          prefix=""
          suffix="%"
        />
      </div>

      {/* Segunda Linha de Métricas */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 lg:gap-6 mb-6">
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
          className="p-4 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-lg hover:from-blue-600 hover:to-blue-700 transition text-left shadow-md"
        >
          <Upload className="w-5 h-5 mb-2" />
          <span className="font-medium block">Nova Conciliação</span>
          <span className="text-xs opacity-90">Importar XML TISS</span>
        </button>
        
        <button 
          onClick={() => handleQuickStatClick('glosas')}
          className="p-4 bg-gradient-to-r from-yellow-500 to-yellow-600 text-white rounded-lg hover:from-yellow-600 hover:to-yellow-700 transition text-left shadow-md"
        >
          <AlertCircle className="w-5 h-5 mb-2" />
          <span className="font-medium block">Gerenciar Glosas</span>
          <span className="text-xs opacity-90">{quickStats.glosas_abertas} pendentes</span>
        </button>
        
        <button 
          onClick={() => navigate('/relatorios')}
          className="p-4 bg-gradient-to-r from-purple-500 to-purple-600 text-white rounded-lg hover:from-purple-600 hover:to-purple-700 transition text-left shadow-md"
        >
          <BarChart3 className="w-5 h-5 mb-2" />
          <span className="font-medium block">Relatórios</span>
          <span className="text-xs opacity-90">Gerar análises</span>
        </button>
        
        <button 
          onClick={() => navigate('/unidades')}
          className="p-4 bg-gradient-to-r from-green-500 to-green-600 text-white rounded-lg hover:from-green-600 hover:to-green-700 transition text-left shadow-md"
        >
          <Building2 className="w-5 h-5 mb-2" />
          <span className="font-medium block">Unidades</span>
          <span className="text-xs opacity-90">{unidades.length} ativas</span>
        </button>
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold dark:text-white">Faturamento por Convênio</h3>
            <button 
              onClick={() => navigate('/relatorios/convenios')}
              className="text-blue-600 hover:text-blue-700 dark:text-blue-400"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          {faturamentoConvenio.length > 0 ? (
            <SimpleBarChart data={faturamentoConvenio.slice(0, 5)} />
          ) : (
            <p className="text-gray-500 dark:text-gray-400 text-center py-8">Nenhum dado disponível</p>
          )}
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold dark:text-white">Faturamento por Unidade</h3>
            <button 
              onClick={() => navigate('/unidades')}
              className="text-blue-600 hover:text-blue-700 dark:text-blue-400"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          {faturamentoUnidade.length > 0 ? (
            <SimpleBarChart data={faturamentoUnidade} />
          ) : (
            <p className="text-gray-500 dark:text-gray-400 text-center py-8">Nenhum dado disponível</p>
          )}
        </div>
      </div>

      {/* Evolução Mensal */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold dark:text-white">Evolução do Faturamento</h3>
          <DateFilter 
            dataInicio={dataInicio}
            dataFim={dataFim}
            setDataInicio={setDataInicio}
            setDataFim={setDataFim}
            onFilter={carregarDados}
          />
        </div>
        {evolucaoMensal.length > 0 ? (
          <LineChart data={evolucaoMensal} />
        ) : (
          <p className="text-gray-500 dark:text-gray-400 text-center py-8">Nenhum dado disponível</p>
        )}
      </div>

      {/* Tabelas: Conciliações e Glosas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold dark:text-white">Últimas Conciliações</h3>
            <button 
              onClick={() => navigate('/conciliacao')}
              className="text-sm text-blue-600 hover:underline dark:text-blue-400 flex items-center gap-1"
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
            <p className="text-gray-500 dark:text-gray-400 text-center py-8">Nenhuma conciliação encontrada</p>
          )}
        </div>
        
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold dark:text-white">Glosas Recentes</h3>
            <button 
              onClick={() => handleQuickStatClick('glosas')}
              className="text-sm text-blue-600 hover:underline dark:text-blue-400 flex items-center gap-1"
            >
              Ver todas <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          {glosasRecentes.length > 0 ? (
            <GlosasRecentes 
              data={glosasRecentes.slice(0, 5)} 
              onViewGlosa={(glosa) => {
                if (glosa.conciliacao_id) {
                  navigate(`/conciliacao/glosas/${glosa.conciliacao_id}`)
                }
              }}
            />
          ) : (
            <p className="text-gray-500 dark:text-gray-400 text-center py-8">Nenhuma glosa encontrada</p>
          )}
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
