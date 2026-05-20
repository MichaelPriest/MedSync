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
  ExternalLink, List, Printer, Sparkles, Shield, Zap,
  ChevronDown, HelpCircle, Info, Award, Star, Users,
  Settings, LogOut, Menu, Home, Search, Bell, Mail,
  Phone, MapPin, Globe, Link2, Unlink, Copy, Share2,
  Archive, Trash2, Plus, Save, Loader, ImageIcon,
  QrCode, Fingerprint, Key, Lock, Unlock, Check,
  Circle, AlertTriangle, ThumbsUp, ThumbsDown,
  Layers, FileSpreadsheet, ClipboardList
} from 'lucide-react'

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

// =============================================
// COMPONENTE: PeriodoFilter
// =============================================
const PeriodoFilter = ({ mesSelecionado, anoSelecionado, setMesSelecionado, setAnoSelecionado, onFilter, anosDisponiveis, loadingAnos }) => {
  return (
    <div className="flex flex-wrap items-center gap-3 bg-white p-2 rounded-xl border border-gray-200 shadow-sm">
      <div className="flex items-center gap-2 px-3">
        <Calendar className="w-4 h-4 text-sky-500" />
        <span className="text-sm font-medium text-gray-700">Período:</span>
      </div>
      
      <select
        value={mesSelecionado}
        onChange={(e) => setMesSelecionado(parseInt(e.target.value))}
        className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-sky-500"
      >
        {meses.map(mes => (
          <option key={mes.value} value={mes.value}>{mes.label}</option>
        ))}
      </select>
      
      <select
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
      
      <button
        onClick={onFilter}
        className="px-4 py-1.5 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-lg text-sm hover:from-sky-600 hover:to-indigo-600 flex items-center gap-2 transition shadow-sm"
      >
        <Filter className="w-3 h-3" />
        Filtrar
      </button>
    </div>
  )
}

// =============================================
// COMPONENTE: QuickStatCard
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
      className={`${bgColor} rounded-xl p-5 cursor-pointer transition-all duration-200 transform hover:scale-[1.02] hover:shadow-lg border border-${color}-200`}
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
// COMPONENTE: SimpleBarChart
// =============================================
const SimpleBarChart = ({ data }) => {
  const maxValue = Math.max(...data.map(d => d.valor || 0), 1)
  
  if (data.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500">Nenhum dado disponível para o período selecionado</p>
      </div>
    )
  }
  
  return (
    <div className="space-y-4">
      {data.map((item, index) => (
        <div key={index}>
          <div className="flex justify-between text-sm mb-1">
            <span className="text-gray-600 truncate max-w-[200px]">{item.nome}</span>
            <span className="font-semibold text-gray-900">
              R$ {(item.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
          <div className="w-full bg-gray-100 rounded-full h-2.5">
            <div 
              className="h-2.5 rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 transition-all duration-500"
              style={{ width: `${((item.valor || 0) / maxValue) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

// =============================================
// COMPONENTE: LineChart
// =============================================
const LineChart = ({ data }) => {
  const maxValue = Math.max(...data.map(d => d.valor || 0), 1)
  const points = data.map((item, index) => {
    const x = (index / (data.length - 1 || 1)) * 100
    const y = 100 - ((item.valor || 0) / maxValue) * 100
    return `${x},${y}`
  }).join(' ')
  
  if (data.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500">Nenhum dado disponível para o período</p>
      </div>
    )
  }
  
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
// COMPONENTE: ModalDetalhesGlosa
// =============================================
const ModalDetalhesGlosa = ({ isOpen, onClose, glosas, loteInfo }) => {
  const [guiasGlosadas, setGuiasGlosadas] = useState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (isOpen && loteInfo?.conciliacao_id) {
      carregarGuiasGlosadas()
    }
  }, [isOpen, loteInfo])

  const carregarGuiasGlosadas = async () => {
    setLoading(true)
    try {
      // Buscar guias com glosas
      const { data: guias, error } = await supabase
        .from('guias_tiss')
        .select(`
          id,
          numero_guia,
          valor_total_guia,
          valor_pago_guia,
          valor_glosa_guia,
          status,
          glosas:glosas (
            id,
            valor,
            descricao,
            codigo_glosa,
            tipo_glosa,
            status
          )
        `)
        .eq('conciliacao_id', loteInfo.conciliacao_id)
        .gt('valor_glosa_guia', 0)

      if (error) throw error
      setGuiasGlosadas(guias || [])
    } catch (error) {
      console.error('Erro ao carregar guias glosadas:', error)
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen) return null

  const totalGlosas = glosas.reduce((sum, g) => sum + (g.valor || 0), 0)
  const totalGuias = guiasGlosadas.length

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden mx-4 animate-scaleIn">
        <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-amber-500 to-orange-500">
          <div>
            <h3 className="font-bold text-xl text-white flex items-center gap-2">
              <AlertCircle className="w-5 h-5" />
              Glosas em Aberto
            </h3>
            <p className="text-white/80 text-sm mt-0.5">
              {loteInfo?.unidade} • {loteInfo?.convenio} • Lote: {loteInfo?.numero_lote || 'N/A'}
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/20 rounded-xl transition">
            <X className="w-5 h-5 text-white" />
          </button>
        </div>

        <div className="overflow-y-auto max-h-[calc(90vh-100px)]">
          {/* Resumo */}
          <div className="p-5 bg-gradient-to-r from-amber-50 to-orange-50 border-b">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center">
                <p className="text-xs text-gray-500">Total de Glosas</p>
                <p className="text-2xl font-bold text-rose-600">
                  R$ {totalGlosas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
              </div>
              <div className="text-center">
                <p className="text-xs text-gray-500">Quantidade de Glosas</p>
                <p className="text-2xl font-bold text-gray-900">{glosas.length}</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-gray-500">Guias Glosadas</p>
                <p className="text-2xl font-bold text-gray-900">{totalGuias}</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-gray-500">Valor Apresentado</p>
                <p className="text-2xl font-bold text-gray-900">
                  R$ {(loteInfo?.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
              </div>
            </div>
          </div>

          {/* Guias Glosadas */}
          <div className="p-5">
            <h4 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Layers className="w-5 h-5 text-amber-600" />
              Guias com Glosa
              <span className="px-2 py-0.5 bg-amber-100 text-amber-700 rounded-full text-xs">
                {totalGuias} guias
              </span>
            </h4>

            {loading ? (
              <div className="flex justify-center py-8">
                <Loader className="w-8 h-8 animate-spin text-amber-600" />
              </div>
            ) : guiasGlosadas.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-gray-500">Nenhuma guia glosada encontrada</p>
              </div>
            ) : (
              <div className="space-y-4">
                {guiasGlosadas.map((guia) => (
                  <div key={guia.id} className="border border-gray-200 rounded-xl overflow-hidden">
                    <div className="bg-gray-50 p-3 flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <FileSpreadsheet className="w-4 h-4 text-gray-500" />
                        <span className="font-mono text-sm font-medium text-gray-900">
                          Guia: {guia.numero_guia || 'N/A'}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-gray-500">
                          Valor Apresentado: R$ {(guia.valor_total_guia || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </span>
                        <span className="text-xs font-semibold text-rose-600">
                          Glosa: R$ {(guia.valor_glosa_guia || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>
                    
                    <div className="p-3 space-y-2">
                      {guia.glosas?.map((glosa) => (
                        <div key={glosa.id} className="flex items-start justify-between text-sm border-l-2 border-amber-400 pl-3 py-1 hover:bg-gray-50 rounded-r">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-xs text-gray-500">
                                Cód: {glosa.codigo_glosa || 'N/A'}
                              </span>
                              <span className="text-xs text-gray-400">•</span>
                              <span className="text-xs text-gray-600 line-clamp-1">
                                {glosa.descricao || glosa.motivo || 'Sem descrição'}
                              </span>
                              {glosa.tipo_glosa && (
                                <span className={`text-xs px-1.5 py-0.5 rounded ${
                                  glosa.tipo_glosa === 'total' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
                                }`}>
                                  {glosa.tipo_glosa === 'total' ? 'Glosa Total' : 'Glosa Parcial'}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="text-right ml-3">
                            <p className="font-semibold text-rose-600 text-sm">
                              R$ {(glosa.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </p>
                            {glosa.status && (
                              <span className={`text-xs ${
                                glosa.status === 'pendente' ? 'text-amber-600' : 'text-green-600'
                              }`}>
                                {glosa.status === 'pendente' ? 'Pendente' : 'Resolvida'}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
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
              if (loteInfo?.conciliacao_id) {
                window.location.href = `/conciliacao/glosas/${loteInfo.conciliacao_id}`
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

// =============================================
// COMPONENTE: GlosasEmAberto
// =============================================
const GlosasEmAberto = ({ data, onViewGlosa, onVerTodas }) => {
  const [modalAberto, setModalAberto] = useState(false)
  const [loteSelecionado, setLoteSelecionado] = useState(null)
  const [glosasSelecionadas, setGlosasSelecionadas] = useState([])

  // Agrupar glosas por lote/conciliação
  const glosasPorLote = data.reduce((acc, glosa) => {
    const loteId = glosa.conciliacao_id
    if (!acc[loteId]) {
      acc[loteId] = {
        conciliacao_id: loteId,
        unidade: glosa.unidades?.nome || 'N/A',
        convenio: glosa.convenios?.nome || 'N/A',
        numero_lote: glosa.numero_lote,
        valor_cobrado: glosa.valor_cobrado || 0,
        total_glosa: 0,
        quantidade: 0,
        glosas: [],
        data_primeira_glosa: glosa.created_at
      }
    }
    acc[loteId].total_glosa += (glosa.valor || 0)
    acc[loteId].quantidade += 1
    acc[loteId].glosas.push(glosa)
    return acc
  }, {})

  const lotesComGlosas = Object.values(glosasPorLote).sort((a, b) => 
    new Date(b.data_primeira_glosa) - new Date(a.data_primeira_glosa)
  )

  const handleAbrirModal = (lote) => {
    setLoteSelecionado(lote)
    setGlosasSelecionadas(lote.glosas)
    setModalAberto(true)
  }

  if (lotesComGlosas.length === 0) {
    return (
      <div className="text-center py-8">
        <AlertCircle className="w-12 h-12 text-gray-300 mx-auto mb-3" />
        <p className="text-gray-500">Nenhuma glosa em aberto</p>
        <p className="text-xs text-gray-400 mt-1">Todas as conciliações estão sem glosas</p>
      </div>
    )
  }

  return (
    <>
      <div className="space-y-3 max-h-[500px] overflow-y-auto">
        {lotesComGlosas.map((lote) => (
          <div 
            key={lote.conciliacao_id}
            className="border border-gray-100 rounded-xl overflow-hidden hover:shadow-md transition-all cursor-pointer bg-white"
            onClick={() => handleAbrirModal(lote)}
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
                    <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">
                      {lote.quantidade} glosa{lote.quantidade !== 1 ? 's' : ''}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Lote: {lote.numero_lote || lote.conciliacao_id?.slice(-8) || 'N/A'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-gray-500 line-through">
                    R$ {lote.valor_cobrado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                  <p className="text-xl font-bold text-rose-600">
                    R$ {lote.total_glosa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white p-3 space-y-2">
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
                      R$ {(glosa.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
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

      <ModalDetalhesGlosa 
        isOpen={modalAberto}
        onClose={() => setModalAberto(false)}
        glosas={glosasSelecionadas}
        loteInfo={loteSelecionado}
      />
    </>
  )
}

// =============================================
// COMPONENTE: PagamentosPendentes
// =============================================
const PagamentosPendentes = ({ data, onVerTodas }) => {
  if (data.length === 0) {
    return (
      <div className="text-center py-8">
        <CreditCard className="w-12 h-12 text-gray-300 mx-auto mb-3" />
        <p className="text-gray-500">Nenhum pagamento pendente</p>
        <p className="text-xs text-gray-400 mt-1">Todos os pagamentos estão em dia</p>
      </div>
    )
  }

  return (
    <div className="space-y-3 max-h-[500px] overflow-y-auto">
      {data.map((conc) => {
        const dataPrevisao = conc.data_pagamento ? new Date(conc.data_pagamento) : null
        const hoje = new Date()
        let statusPagamento = ''
        let statusColor = ''
        
        if (dataPrevisao) {
          const diffTime = dataPrevisao - hoje
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
          
          if (diffDays < 0) {
            statusPagamento = `Atrasado há ${Math.abs(diffDays)} dias`
            statusColor = 'text-rose-600 bg-rose-50'
          } else if (diffDays === 0) {
            statusPagamento = 'Vence hoje!'
            statusColor = 'text-amber-600 bg-amber-50 font-bold'
          } else if (diffDays <= 5) {
            statusPagamento = `Vence em ${diffDays} dias`
            statusColor = 'text-amber-500 bg-amber-50'
          } else {
            statusPagamento = `Previsão: ${dataPrevisao.toLocaleDateString('pt-BR')}`
            statusColor = 'text-gray-500 bg-gray-50'
          }
        } else {
          statusPagamento = 'Sem previsão'
          statusColor = 'text-gray-400 bg-gray-50'
        }
        
        return (
          <div 
            key={conc.id} 
            className="flex items-center justify-between p-3 border border-gray-100 rounded-xl hover:bg-gray-50 cursor-pointer transition"
            onClick={() => onVerTodas && onVerTodas(conc.id)}
          >
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="font-medium text-gray-900">{conc.unidades?.nome || 'N/A'}</span>
                <span className="text-xs text-gray-400">•</span>
                <span className="text-xs text-gray-500">{conc.convenios?.nome || 'N/A'}</span>
              </div>
              <p className="text-xs text-gray-500">Lote: {conc.numero_lote || 'Não informado'}</p>
              <p className="text-xs text-gray-500">
                Competência: {conc.data_competencia ? new Date(conc.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}
              </p>
              {conc.data_pagamento && (
                <p className={`text-xs font-medium mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full ${statusColor}`}>
                  <Calendar className="w-3 h-3" />
                  {statusPagamento}
                </p>
              )}
            </div>
            <div className="text-right">
              <p className="font-semibold text-amber-600">
                R$ {conc.valor_cobrado?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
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
    </div>
  )
}

// =============================================
// COMPONENTE: RecursosAbertos
// =============================================
const RecursosAbertos = ({ data, onVerTodos }) => {
  if (data.length === 0) {
    return (
      <div className="text-center py-8">
        <FileWarning className="w-12 h-12 text-gray-300 mx-auto mb-3" />
        <p className="text-gray-500">Nenhum recurso em aberto</p>
        <p className="text-xs text-gray-400 mt-1">Todos os recursos foram finalizados</p>
      </div>
    )
  }

  return (
    <div className="space-y-3 max-h-[500px] overflow-y-auto">
      {data.map((recurso) => {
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
            onClick={() => onVerTodos && onVerTodos(recurso.conciliacao_id)}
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
                Glosa original: R$ {recurso.glosas?.valor?.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) || '0'}
              </span>
              <p className="font-semibold text-emerald-600">
                Solicitação: R$ {recurso.valor_solicitado?.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) || '0'}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}

// =============================================
// COMPONENTE: NotasFiscaisPendentes
// =============================================
const NotasFiscaisPendentes = ({ data, onAdicionarNota }) => {
  if (data.length === 0) {
    return (
      <div className="text-center py-8">
        <Receipt className="w-12 h-12 text-gray-300 mx-auto mb-3" />
        <p className="text-gray-500">Nenhuma nota fiscal pendente</p>
        <p className="text-xs text-gray-400 mt-1">Todas as notas fiscais estão emitidas</p>
      </div>
    )
  }

  return (
    <div className="space-y-3 max-h-[500px] overflow-y-auto">
      {data.map((conc) => (
        <div key={conc.id} className="flex items-center justify-between p-3 border border-gray-100 rounded-xl hover:bg-gray-50 transition">
          <div>
            <p className="font-medium text-gray-900">{conc.unidades?.nome || 'N/A'}</p>
            <p className="text-sm text-gray-500">{conc.convenios?.nome || 'N/A'}</p>
            <p className="text-xs text-gray-400">
              Competência: {conc.data_competencia ? new Date(conc.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}
            </p>
            <p className="text-xs text-gray-400">Lote: {conc.numero_lote || 'N/A'}</p>
          </div>
          <div className="text-right">
            <p className="font-semibold text-gray-700 mb-2">
              R$ {(conc.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </p>
            <button 
              onClick={() => onAdicionarNota && onAdicionarNota(conc.id)}
              className="text-xs bg-gradient-to-r from-sky-500 to-indigo-500 text-white px-3 py-1.5 rounded-lg hover:from-sky-600 hover:to-indigo-600 transition shadow-sm"
            >
              Adicionar Nota Fiscal
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}

// =============================================
// COMPONENTE: SemProtocolo
// =============================================
const SemProtocolo = ({ data, onAdicionarProtocolo }) => {
  if (data.length === 0) {
    return (
      <div className="text-center py-8">
        <Hash className="w-12 h-12 text-gray-300 mx-auto mb-3" />
        <p className="text-gray-500">Nenhum registro sem protocolo</p>
        <p className="text-xs text-gray-400 mt-1">Todos os registros possuem protocolo</p>
      </div>
    )
  }

  return (
    <div className="space-y-3 max-h-[500px] overflow-y-auto">
      {data.map((conc) => (
        <div key={conc.id} className="flex items-center justify-between p-3 border border-gray-100 rounded-xl hover:bg-gray-50 transition">
          <div>
            <p className="font-medium text-gray-900">{conc.unidades?.nome || 'N/A'}</p>
            <p className="text-sm text-gray-500">{conc.convenios?.nome || 'N/A'}</p>
            <p className="text-xs text-gray-400">
              Competência: {conc.data_competencia ? new Date(conc.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}
            </p>
            <p className="text-xs text-gray-400">Lote: {conc.numero_lote || 'N/A'}</p>
          </div>
          <div className="text-right">
            <p className="font-semibold text-gray-700 mb-2">
              R$ {(conc.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </p>
            <button 
              onClick={() => onAdicionarProtocolo && onAdicionarProtocolo(conc.id)}
              className="text-xs bg-gradient-to-r from-sky-500 to-indigo-500 text-white px-3 py-1.5 rounded-lg hover:from-sky-600 hover:to-indigo-600 transition shadow-sm"
            >
              Adicionar Protocolo
            </button>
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
// COMPONENTE: ModalDetalhesConciliacao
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
              onClick={() => onNavigate && onNavigate(`/conciliacao/detalhes/${conciliacao.id}`)}
              className="p-2 text-white hover:bg-white/20 rounded-lg transition"
              title="Ver resumo completo"
            >
              <ExternalLink className="w-5 h-5" />
            </button>
            <button onClick={onClose} className="p-2 text-white hover:bg-white/20 rounded-lg transition">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-100px)]">
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader className="w-8 h-8 animate-spin text-sky-600" />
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
                      R$ {(conciliacao.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Valor Pago</p>
                    <p className="text-2xl font-bold text-emerald-600">
                      R$ {(conciliacao.valor_pago || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Valor Líquido</p>
                    <p className="text-lg font-bold text-sky-600">
                      R$ {valorLiquido.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Saldo Pendente</p>
                    <p className="text-lg font-bold text-amber-600">
                      R$ {saldoPendente.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-amber-50 p-4 rounded-xl border border-amber-200">
                  <p className="text-xs text-amber-700 mb-1">Valor em Glosa</p>
                  <p className="text-xl font-bold text-amber-800">
                    R$ {(conciliacao.valor_glosa || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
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
                    R$ {(conciliacao.valor_recurso || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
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
                        R$ {detalhesCompletos.total_pago_guias.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Valor Total Glosas</p>
                      <p className="text-lg font-bold text-rose-600">
                        R$ {detalhesCompletos.total_glosas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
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
            </>
          )}
        </div>
        
        <div className="p-5 border-t bg-gray-50 flex justify-end gap-3 rounded-b-2xl">
          <button onClick={onClose} className="px-4 py-2 border border-gray-200 text-gray-700 rounded-xl hover:bg-white transition">
            Fechar
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: ModalDetalhesPadrao
// =============================================
const ModalDetalhesPadrao = ({ isOpen, onClose, title, children, onNavigate }) => {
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
// COMPONENTE PRINCIPAL: Dashboard
// =============================================
export default function Dashboard() {
  const navigate = useNavigate()
  const { tenantAtual, unidadeAtual, unidades } = useTenant()
  
  const [loading, setLoading] = useState(true)
  const [loadingAnos, setLoadingAnos] = useState(true)
  const [anosDisponiveis, setAnosDisponiveis] = useState([])
  const [mesSelecionado, setMesSelecionado] = useState(new Date().getMonth())
  const [anoSelecionado, setAnoSelecionado] = useState(new Date().getFullYear())
  
  const [conciliacoes, setConciliacoes] = useState([])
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

  // Estados para modais
  const [modalOpen, setModalOpen] = useState(false)
  const [modalTitle, setModalTitle] = useState('')
  const [modalContent, setModalContent] = useState(null)
  const [modalNavigateTo, setModalNavigateTo] = useState(null)
  const [modalDetalhesConciliacaoOpen, setModalDetalhesConciliacaoOpen] = useState(false)
  const [conciliacaoSelecionada, setConciliacaoSelecionada] = useState(null)

  // =============================================
  // FUNÇÕES DE BUSCA
  // =============================================
  
  const getPeriodoData = () => {
    const inicio = new Date(anoSelecionado, mesSelecionado, 1)
    const fim = new Date(anoSelecionado, mesSelecionado + 1, 0)
    return {
      inicio: inicio.toISOString().split('T')[0],
      fim: fim.toISOString().split('T')[0]
    }
  }

  const temNotaFiscal = (conciliacao) => {
    const notaFiscal = conciliacao.metadata?.nota_fiscal
    if (!notaFiscal) return false
    if (notaFiscal.numero && typeof notaFiscal.numero === 'string' && notaFiscal.numero.trim() !== '') return true
    if (notaFiscal.url_arquivo && typeof notaFiscal.url_arquivo === 'string' && notaFiscal.url_arquivo.trim() !== '') return true
    if (notaFiscal.data_emissao && notaFiscal.data_emissao !== '') return true
    return false
  }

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
    
    const { data, error } = await query
    if (error) throw error
    return data || []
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
      return anosArray
    } catch (error) {
      console.error('Erro ao buscar anos:', error)
      return [new Date().getFullYear()]
    } finally {
      setLoadingAnos(false)
    }
  }

  const buscarStats = async (tenantId, unidadeId) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    const total_cobrado = conciliacoesPeriodo.reduce((sum, c) => sum + (c.valor_cobrado || 0), 0)
    const total_conciliado = conciliacoesPeriodo.reduce((sum, c) => sum + (c.valor_pago || 0), 0)
    const total_glosas = conciliacoesPeriodo.reduce((sum, c) => sum + (c.valor_glosa || 0), 0)
    const qtd_conciliacoes = conciliacoesPeriodo.length
    const qtd_conciliacoes_pendentes = conciliacoesPeriodo.filter(c => c.status === 'pendente').length
    const qtd_conciliacoes_concluidas = conciliacoesPeriodo.filter(c => c.status === 'conciliada').length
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
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, null)
    const unidadesMap = new Map()
    conciliacoesPeriodo.forEach(item => {
      if (item.unidade_id && item.unidades) {
        const nome = item.unidades.nome || 'N/A'
        const valor = item.valor_cobrado || 0
        unidadesMap.set(nome, (unidadesMap.get(nome) || 0) + valor)
      }
    })
    return Array.from(unidadesMap.entries())
      .map(([nome, valor]) => ({ nome, valor }))
      .sort((a, b) => b.valor - a.valor)
  }

  const buscarEvolucaoMensal = async (tenantId, unidadeId) => {
    const mesesNomes = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
    const inicioAno = new Date(anoSelecionado, 0, 1).toISOString().split('T')[0]
    const fimAno = new Date(anoSelecionado, 11, 31).toISOString().split('T')[0]
    
    let query = supabase
      .from('conciliacoes')
      .select('valor_cobrado, data_competencia')
      .eq('tenant_id', tenantId)
      .gte('data_competencia', inicioAno)
      .lte('data_competencia', fimAno)
    
    if (unidadeId) {
      query = query.eq('unidade_id', unidadeId)
    }
    
    const { data, error } = await query
    if (error) throw error
    
    const mesesMap = new Map()
    for (let i = 0; i < 12; i++) {
      mesesMap.set(i, { mes: mesesNomes[i], valor: 0 })
    }
    
    data?.forEach(item => {
      if (item.data_competencia) {
        const date = new Date(item.data_competencia)
        const mes = date.getMonth()
        const valor = item.valor_cobrado || 0
        const existing = mesesMap.get(mes)
        if (existing) existing.valor += valor
      }
    })
    
    return Array.from(mesesMap.values())
  }

  const buscarConciliacoesPendentes = async (tenantId, unidadeId) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    return conciliacoesPeriodo.filter(c => ['pendente', 'processada'].includes(c.status))
  }

  const buscarNotasFiscaisPendentes = async (tenantId, unidadeId) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    return conciliacoesPeriodo.filter(conc => {
      if (!['processada', 'conciliada'].includes(conc.status)) return false
      return !temNotaFiscal(conc)
    })
  }

  const buscarSemProtocolo = async (tenantId, unidadeId) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    return conciliacoesPeriodo.filter(conc => !conc.protocolo || conc.protocolo.trim() === '')
  }

  const buscarGlosasRecentes = async (tenantId, unidadeId) => {
    const { inicio, fim } = getPeriodoData()
    
    // Primeiro buscar conciliações do período para ter os dados completos
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    const conciliacaoIds = conciliacoesPeriodo.map(c => c.id)
    
    if (conciliacaoIds.length === 0) return []
    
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
      .in('conciliacao_id', conciliacaoIds)
      .order('created_at', { ascending: false })
    
    const { data, error } = await query
    if (error) throw error
    
    // Adicionar dados da conciliação
    const conciliacaoMap = new Map()
    conciliacoesPeriodo.forEach(c => {
      conciliacaoMap.set(c.id, {
        numero_lote: c.numero_lote,
        valor_cobrado: c.valor_cobrado
      })
    })
    
    return (data || []).map(glosa => ({
      ...glosa,
      numero_lote: conciliacaoMap.get(glosa.conciliacao_id)?.numero_lote,
      valor_cobrado: conciliacaoMap.get(glosa.conciliacao_id)?.valor_cobrado || 0
    }))
  }

  const buscarTodasGlosas = async (tenantId, unidadeId) => {
    const glosasRecentes = await buscarGlosasRecentes(tenantId, unidadeId)
    return glosasRecentes.filter(g => g.status === 'pendente')
  }

  const buscarRecursos = async (tenantId, unidadeId) => {
    const { inicio, fim } = getPeriodoData()
    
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
      .in('status', ['aberto', 'em_analise'])
      .gte('created_at', inicio)
      .lte('created_at', fim)
    
    if (unidadeId) {
      query = query.eq('unidade_id', unidadeId)
    }
    
    const { data, error } = await query
    if (error) throw error
    return data || []
  }

  const carregarDados = async () => {
    setLoading(true)
    try {
      const tenantId = tenantAtual.id
      const unidadeId = unidadeAtual?.id

      const [
        conciliacoesData,
        statsData,
        conciliacoesPendentes,
        notasFiscaisPendentes,
        semProtocolo,
        fatConv,
        fatUnid,
        evolucao,
        glosasRecentesData,
        todasGlosas,
        recursosAbertos
      ] = await Promise.all([
        buscarConciliacoesPorPeriodo(tenantId, unidadeId),
        buscarStats(tenantId, unidadeId),
        buscarConciliacoesPendentes(tenantId, unidadeId),
        buscarNotasFiscaisPendentes(tenantId, unidadeId),
        buscarSemProtocolo(tenantId, unidadeId),
        buscarFaturamentoPorConvenio(tenantId, unidadeId),
        buscarFaturamentoPorUnidade(tenantId),
        buscarEvolucaoMensal(tenantId, unidadeId),
        buscarGlosasRecentes(tenantId, unidadeId),
        buscarTodasGlosas(tenantId, unidadeId),
        buscarRecursos(tenantId, unidadeId)
      ])

      if (statsData) setStats(statsData)
      
      const quickStatsCalculated = {
        glosas_abertas: todasGlosas.length,
        pagamentos_pendentes: conciliacoesPendentes.filter(c => c.status === 'pendente').length,
        recursos_abertos: recursosAbertos.length,
        notas_fiscais: notasFiscaisPendentes.length,
        sem_protocolo: semProtocolo.length
      }
      
      setQuickStats(quickStatsCalculated)
      
      setConciliacoes(conciliacoesData)
      setConciliacoesRecentes(conciliacoesData.slice(0, 5))
      setGlosasRecentes(glosasRecentesData)
      setFaturamentoConvenio(fatConv)
      setFaturamentoUnidade(fatUnid)
      setEvolucaoMensal(evolucao)
      
      setConciliacoesPendentesData(conciliacoesPendentes)
      setConciliacoesSemProtocoloData(semProtocolo)
      setConciliacoesSemNotaData(notasFiscaisPendentes)
      setTodasGlosasData(todasGlosas)
      setRecursosData(recursosAbertos)

    } catch (error) {
      console.error('Erro ao carregar dados:', error)
    } finally {
      setLoading(false)
    }
  }

  // =============================================
  // HANDLERS DOS CARDS
  // =============================================
  
  const handleQuickStatClick = (type) => {
    switch(type) {
      case 'glosas':
        setModalTitle(`Glosas em Aberto (${todasGlosasData.length})`)
        setModalNavigateTo('/conciliacao?tab=glosas')
        setModalContent(
          <GlosasEmAberto 
            data={todasGlosasData} 
            onVerTodas={() => navigate('/conciliacao?tab=glosas')}
          />
        )
        break
        
      case 'pagamentos':
        setModalTitle(`Pagamentos Pendentes (${quickStats.pagamentos_pendentes})`)
        setModalNavigateTo('/conciliacao?status=pendente')
        setModalContent(
          <PagamentosPendentes 
            data={conciliacoesPendentesData} 
            onVerTodas={(id) => navigate(`/conciliacao/detalhes/${id}`)}
          />
        )
        break
        
      case 'recursos':
        setModalTitle(`Recursos em Aberto (${recursosData.length})`)
        setModalNavigateTo('/conciliacao?tab=recursos')
        setModalContent(
          <RecursosAbertos 
            data={recursosData} 
            onVerTodos={(id) => navigate(`/conciliacao/recursos/${id}`)}
          />
        )
        break
        
      case 'notas':
        setModalTitle(`Notas Fiscais Pendentes (${conciliacoesSemNotaData.length})`)
        setModalNavigateTo('/conciliacao')
        setModalContent(
          <NotasFiscaisPendentes 
            data={conciliacoesSemNotaData} 
            onAdicionarNota={(id) => navigate(`/conciliacao/upload-nota-fiscal/${id}`)}
          />
        )
        break
        
      case 'protocolos':
        setModalTitle(`Registros sem Protocolo (${conciliacoesSemProtocoloData.length})`)
        setModalNavigateTo('/conciliacao')
        setModalContent(
          <SemProtocolo 
            data={conciliacoesSemProtocoloData} 
            onAdicionarProtocolo={(id) => navigate(`/conciliacao/upload-protocolo/${id}`)}
          />
        )
        break
    }
    
    setModalOpen(true)
  }

  const handleViewConciliacao = (conciliacao) => {
    setConciliacaoSelecionada(conciliacao)
    setModalDetalhesConciliacaoOpen(true)
  }

  const handleNavigate = (path) => {
    setModalOpen(false)
    setModalDetalhesConciliacaoOpen(false)
    navigate(path)
  }

  // =============================================
  // INICIALIZAÇÃO
  // =============================================
  
  useEffect(() => {
    if (tenantAtual?.id) {
      const init = async () => {
        await buscarAnosDisponiveis()
        await carregarDados()
      }
      init()
    }
  }, [tenantAtual, unidadeAtual])

  useEffect(() => {
    if (tenantAtual?.id && !loadingAnos) {
      carregarDados()
    }
  }, [mesSelecionado, anoSelecionado])

  const saldoReceber = (stats.total_cobrado || 0) - (stats.total_conciliado || 0)
  const mesAtual = meses.find(m => m.value === mesSelecionado)?.label || ''

  if (loading && loadingAnos) {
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
    <div className="p-6 lg:p-8 bg-gradient-to-br from-gray-50 to-gray-100 min-h-screen">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-3xl lg:text-4xl font-bold bg-gradient-to-r from-sky-700 to-indigo-700 bg-clip-text text-transparent flex items-center gap-2">
              Dashboard Financeiro
              <Sparkles className="w-6 h-6 text-amber-500" />
            </h1>
            <p className="text-gray-600 mt-1">
              {tenantAtual?.nome || 'Grupo Hospitalar'} • 
              {unidadeAtual ? unidadeAtual.nome : `${unidades.length} unidade${unidades.length !== 1 ? 's' : ''}`}
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            <button 
              onClick={carregarDados}
              className="p-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition shadow-sm"
              title="Atualizar dados"
            >
              <RefreshCw className="w-4 h-4 text-gray-600" />
            </button>
          </div>
        </div>
      </div>

      {/* Filtro de Período */}
      <div className="mb-6">
        <PeriodoFilter 
          mesSelecionado={mesSelecionado}
          anoSelecionado={anoSelecionado}
          setMesSelecionado={setMesSelecionado}
          setAnoSelecionado={setAnoSelecionado}
          onFilter={carregarDados}
          anosDisponiveis={anosDisponiveis}
          loadingAnos={loadingAnos}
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
              R$ {saldoReceber.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <p className="text-sky-200 text-xs mt-1">
              {stats.total_cobrado > 0 ? ((saldoReceber / stats.total_cobrado) * 100).toFixed(1) : 0}% do total faturado
            </p>
          </div>
          <div>
            <p className="text-sky-100 text-sm mb-1">Total Faturado no Período</p>
            <p className="text-2xl font-semibold">
              R$ {(stats.total_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <p className="text-sky-200 text-xs mt-1">
              {stats.qtd_conciliacoes} conciliações em {mesAtual}/{anoSelecionado}
            </p>
          </div>
          <div className="flex items-center justify-end">
            <div className="text-right">
              <p className="text-sky-100 text-sm mb-1">Taxa de Glosa</p>
              <p className="text-2xl font-bold">{stats.taxa_glosa}%</p>
              <p className="text-sky-200 text-xs mt-1">R$ {(stats.total_glosas || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} em glosas</p>
            </div>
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
          title="Conciliações"
          value={stats.qtd_conciliacoes || 0}
          icon={FileText}
          color="purple"
        />
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Faturamento por Convênio</h3>
            <span className="text-xs text-gray-500">{mesAtual}/{anoSelecionado}</span>
          </div>
          <SimpleBarChart data={faturamentoConvenio} />
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Faturamento por Unidade</h3>
            <span className="text-xs text-gray-500">{mesAtual}/{anoSelecionado}</span>
          </div>
          <SimpleBarChart data={faturamentoUnidade} />
        </div>
      </div>

      {/* Evolução Mensal */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">Evolução do Faturamento - {anoSelecionado}</h3>
        </div>
        <LineChart data={evolucaoMensal} />
      </div>

      {/* Últimas Conciliações */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">Conciliações - {mesAtual}/{anoSelecionado}</h3>
          <button 
            onClick={() => navigate('/conciliacao')}
            className="text-sm text-sky-600 hover:text-sky-700 flex items-center gap-1 font-medium"
          >
            Ver todas <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <UltimasConciliacoes 
          data={conciliacoesRecentes} 
          onView={handleViewConciliacao}
        />
      </div>

      {/* Modais */}
      <ModalDetalhesPadrao 
        isOpen={modalOpen} 
        onClose={() => setModalOpen(false)} 
        title={modalTitle}
        onNavigate={modalNavigateTo ? () => handleNavigate(modalNavigateTo) : null}
      >
        {modalContent}
      </ModalDetalhesPadrao>

      <ModalDetalhesConciliacao 
        isOpen={modalDetalhesConciliacaoOpen}
        onClose={() => setModalDetalhesConciliacaoOpen(false)}
        conciliacao={conciliacaoSelecionada}
        onNavigate={handleNavigate}
      />
    </div>
  )
}
