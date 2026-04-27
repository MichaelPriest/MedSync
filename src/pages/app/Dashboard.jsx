import { useState, useEffect, useCallback, useMemo } from 'react'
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
  ExternalLink, List, Printer, Copy, Trash2, Archive,
  Bell, Settings, Maximize2, Minimize2, HelpCircle,
  Menu, Grid, Table, LayoutGrid, Thermometer,
  Activity, Zap, AlertTriangle, Gift, Target, Search,
  CheckSquare, Square, Loader
} from 'lucide-react'
import { 
  PieChart as RePieChart, Pie, Cell, BarChart, Bar, 
  XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, 
  Legend, ResponsiveContainer, AreaChart, Area, LineChart, Line 
} from 'recharts'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'

// =============================================
// CONSTANTES E AUXILIARES
// =============================================
const COLORS = {
  primary: '#3b82f6',
  success: '#22c55e',
  warning: '#eab308',
  danger: '#ef4444',
  info: '#8b5cf6',
  orange: '#f97316',
  gray: '#6b7280'
}

const formatCurrency = (value) => `R$ ${(value || 0).toLocaleString('pt-BR')}`
const formatDate = (date) => date ? new Date(date).toLocaleDateString('pt-BR') : 'N/A'

// =============================================
// COMPONENTES REUTILIZÁVEIS
// =============================================

// Skeleton Loading
const SkeletonCard = () => (
  <div className="bg-white dark:bg-gray-800 rounded-lg p-6 animate-pulse">
    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2 mb-3"></div>
    <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-3/4"></div>
  </div>
)

// QuickStatCard (cards de atalho)
const QuickStatCard = ({ title, value, subtitle, icon: Icon, color, onClick }) => {
  const bgColors = {
    yellow: 'bg-yellow-50 border-yellow-200 hover:bg-yellow-100 dark:bg-yellow-900/20 dark:border-yellow-800',
    blue: 'bg-blue-50 border-blue-200 hover:bg-blue-100 dark:bg-blue-900/20 dark:border-blue-800',
    green: 'bg-green-50 border-green-200 hover:bg-green-100 dark:bg-green-900/20 dark:border-green-800',
    red: 'bg-red-50 border-red-200 hover:bg-red-100 dark:bg-red-900/20 dark:border-red-800',
    purple: 'bg-purple-50 border-purple-200 hover:bg-purple-100 dark:bg-purple-900/20 dark:border-purple-800',
    orange: 'bg-orange-50 border-orange-200 hover:bg-orange-100 dark:bg-orange-900/20 dark:border-orange-800',
    gray: 'bg-gray-50 border-gray-200 hover:bg-gray-100 dark:bg-gray-800 dark:border-gray-700'
  }
  return (
    <div onClick={onClick} className={`${bgColors[color]} border rounded-xl p-5 cursor-pointer transition transform hover:scale-[1.02]`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium opacity-75 dark:text-gray-300">{title}</p>
          <p className="text-3xl font-bold mt-2 dark:text-white">{value}</p>
          <p className="text-xs opacity-65 mt-1 dark:text-gray-400">{subtitle}</p>
        </div>
        <div className="p-2 rounded-lg bg-white/50 dark:bg-gray-800/50">
          <Icon className={`w-5 h-5 text-${color}-600 dark:text-${color}-400`} />
        </div>
      </div>
    </div>
  )
}

// EnhancedMetricCard (cards de métrica principal)
const EnhancedMetricCard = ({ title, value, icon: Icon, color, change, prefix = '', subtitle, onClick }) => {
  const isPositive = change > 0
  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 hover:shadow-lg transition cursor-pointer" onClick={onClick}>
      <div className="flex items-center justify-between mb-4">
        <div className={`p-3 rounded-lg bg-${color}-50 dark:bg-${color}-900/20 text-${color}-600 dark:text-${color}-400`}>
          <Icon className="w-6 h-6" />
        </div>
        {change !== undefined && (
          <span className={`text-xs font-medium flex items-center gap-1 ${isPositive ? 'text-green-600' : 'text-red-600'}`}>
            {isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
            {change > 0 ? '+' : ''}{change}%
          </span>
        )}
      </div>
      <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400">{title}</h3>
      <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{prefix}{typeof value === 'number' ? value.toLocaleString('pt-BR') : value}</p>
      {subtitle && <p className="text-xs text-gray-400 mt-1">{subtitle}</p>}
    </div>
  )
}

// Tooltip customizado
const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white dark:bg-gray-800 p-2 rounded shadow-lg border dark:border-gray-700">
      <p className="text-sm font-medium">{payload[0].name}</p>
      <p className="text-sm">{formatCurrency(payload[0].value)}</p>
    </div>
  )
}

// Filtros avançados
const AdvancedFilters = ({ filters, onFilterChange, onApply, onReset, unidades, convenios }) => {
  const [localFilters, setLocalFilters] = useState(filters)
  useEffect(() => setLocalFilters(filters), [filters])
  const handleChange = (key, value) => setLocalFilters(prev => ({ ...prev, [key]: value }))
  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg border dark:border-gray-700 p-4 mb-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold flex items-center gap-2"><Filter className="w-4 h-4" /> Filtros Avançados</h3>
        <div className="flex gap-2">
          <button onClick={() => { onReset(); setLocalFilters(filters) }} className="text-sm text-gray-500">Limpar</button>
          <button onClick={() => onApply(localFilters)} className="px-3 py-1 bg-blue-600 text-white rounded text-sm">Aplicar</button>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-medium mb-1">Unidade</label>
          <select value={localFilters.unidade} onChange={(e) => handleChange('unidade', e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm dark:bg-gray-700 dark:border-gray-600">
            <option value="">Todas</option>
            {unidades.map(u => <option key={u.id} value={u.id}>{u.nome}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Convênio</label>
          <select value={localFilters.convenio} onChange={(e) => handleChange('convenio', e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm dark:bg-gray-700">
            <option value="">Todos</option>
            {convenios.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Status</label>
          <select value={localFilters.status} onChange={(e) => handleChange('status', e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm">
            <option value="">Todos</option>
            <option value="pendente">Pendente</option><option value="processada">Processada</option>
            <option value="conciliada">Conciliada</option><option value="cancelada">Cancelada</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Período (competência)</label>
          <div className="flex gap-2">
            <input type="month" value={localFilters.dataInicio} onChange={(e) => handleChange('dataInicio', e.target.value)} className="w-full px-2 py-2 border rounded-lg text-sm" placeholder="Início" />
            <span className="text-gray-500">-</span>
            <input type="month" value={localFilters.dataFim} onChange={(e) => handleChange('dataFim', e.target.value)} className="w-full px-2 py-2 border rounded-lg text-sm" placeholder="Fim" />
          </div>
        </div>
      </div>
    </div>
  )
}

// Modal de exportação
const ExportModal = ({ isOpen, onClose, onExport }) => {
  const [formato, setFormato] = useState('csv')
  const [opcoes, setOpcoes] = useState({ conciliacoes: true, glosas: true, recursos: true })
  if (!isOpen) return null
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-md w-full p-6">
        <h3 className="text-lg font-bold mb-4">Exportar Dados</h3>
        <div className="space-y-4">
          <div className="flex gap-3">
            {['csv', 'excel', 'pdf'].map(f => (
              <button key={f} onClick={() => setFormato(f)} className={`px-3 py-1.5 border rounded-lg ${formato === f ? 'bg-blue-600 text-white' : ''}`}>{f.toUpperCase()}</button>
            ))}
          </div>
          <div className="space-y-2">
            <label className="flex items-center gap-2"><input type="checkbox" checked={opcoes.conciliacoes} onChange={(e) => setOpcoes({...opcoes, conciliacoes: e.target.checked})} /> Conciliações</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={opcoes.glosas} onChange={(e) => setOpcoes({...opcoes, glosas: e.target.checked})} /> Glosas</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={opcoes.recursos} onChange={(e) => setOpcoes({...opcoes, recursos: e.target.checked})} /> Recursos</label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={onClose} className="px-4 py-2 border rounded-lg">Cancelar</button>
            <button onClick={() => onExport(formato, opcoes)} className="px-4 py-2 bg-blue-600 text-white rounded-lg">Exportar</button>
          </div>
        </div>
      </div>
    </div>
  )
}

// Painel de notificações
const NotificationsPanel = ({ notificacoes, onMarkRead, onMarkAllRead, onClose }) => {
  const unreadCount = notificacoes.filter(n => !n.lida).length
  return (
    <div className="fixed right-4 top-20 w-96 bg-white dark:bg-gray-800 rounded-xl shadow-2xl border dark:border-gray-700 z-50 max-h-[80vh] overflow-hidden flex flex-col">
      <div className="flex items-center justify-between p-4 border-b dark:border-gray-700 sticky top-0 bg-white dark:bg-gray-800">
        <div className="flex items-center gap-2"><Bell className="w-5 h-5 text-blue-600" /><h3 className="font-bold">Notificações</h3>{unreadCount > 0 && <span className="px-2 py-0.5 bg-red-500 text-white text-xs rounded-full">{unreadCount}</span>}</div>
        <div className="flex gap-2"><button onClick={onMarkAllRead} className="text-xs text-blue-600">Marcar todas</button><button onClick={onClose}><X className="w-4 h-4" /></button></div>
      </div>
      <div className="overflow-y-auto flex-1 p-2">
        {notificacoes.length === 0 && <div className="text-center py-8 text-gray-500">Nenhuma notificação</div>}
        {notificacoes.map(n => (
          <div key={n.id} onClick={() => onMarkRead(n.id)} className={`p-3 rounded-lg mb-2 cursor-pointer ${n.lida ? 'bg-gray-50 dark:bg-gray-700/50' : 'bg-blue-50 dark:bg-blue-900/20'}`}>
            <p className="text-sm font-medium">{n.titulo}</p>
            <p className="text-xs text-gray-500 mt-0.5">{n.mensagem}</p>
            <p className="text-xs text-gray-400 mt-1">{formatDate(n.created_at)}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

// Barra de ações em lote
const MassActionsBar = ({ selectedCount, onExport, onDelete, onArchive, onClear, onProcess }) => (
  <div className="fixed bottom-4 left-1/2 transform -translate-x-1/2 bg-gradient-to-r from-blue-600 to-indigo-700 text-white rounded-xl shadow-2xl p-4 flex items-center gap-4 z-50 animate-slide-up">
    <div className="flex items-center gap-2"><CheckCircle className="w-5 h-5" /><span className="font-medium">{selectedCount} selecionada(s)</span></div>
    <div className="w-px h-6 bg-white/30"></div>
    <button onClick={onExport} className="flex items-center gap-1.5 px-3 py-1.5 bg-white text-blue-700 rounded-lg text-sm"><Download className="w-4 h-4" /> Exportar</button>
    <button onClick={onProcess} className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 rounded-lg text-sm"><CheckCircle className="w-4 h-4" /> Processar</button>
    <button onClick={onArchive} className="flex items-center gap-1.5 px-3 py-1.5 bg-yellow-600 rounded-lg text-sm"><Archive className="w-4 h-4" /> Arquivar</button>
    <button onClick={onDelete} className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 rounded-lg text-sm"><Trash2 className="w-4 h-4" /> Excluir</button>
    <button onClick={onClear} className="p-1.5 hover:bg-white/20 rounded"><X className="w-4 h-4" /></button>
  </div>
)

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function Dashboard() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { tenantAtual, unidadeAtual, unidades } = useTenant()
  
  // Estados
  const [loading, setLoading] = useState(true)
  const [conciliacoes, setConciliacoes] = useState([])
  const [glosas, setGlosas] = useState([])
  const [recursos, setRecursos] = useState([])
  const [convenios, setConvenios] = useState([])
  const [stats, setStats] = useState({})
  const [quickStats, setQuickStats] = useState({})
  const [selectedRows, setSelectedRows] = useState(new Set())
  const [notificacoes, setNotificacoes] = useState([])
  const [showNotificacoes, setShowNotificacoes] = useState(false)
  const [showExportModal, setShowExportModal] = useState(false)
  const [faturamentoConvenio, setFaturamentoConvenio] = useState([])
  const [evolucaoMensal, setEvolucaoMensal] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [filters, setFilters] = useState({ unidade: '', convenio: '', status: '', dataInicio: '', dataFim: '' })
  const [tempFilters, setTempFilters] = useState({ unidade: '', convenio: '', status: '', dataInicio: '', dataFim: '' })
  
  // Debounce para busca
  const [debouncedSearch, setDebouncedSearch] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchTerm), 400)
    return () => clearTimeout(timer)
  }, [searchTerm])

  // Carregar dados iniciais
  useEffect(() => {
    if (tenantAtual?.id) {
      carregarDados()
      carregarNotificacoes()
      const interval = setInterval(carregarNotificacoes, 60000) // a cada minuto
      return () => clearInterval(interval)
    }
  }, [tenantAtual, unidadeAtual])

  const carregarNotificacoes = async () => {
    try {
      const { data } = await supabase.from('notificacoes').select('*').eq('tenant_id', tenantAtual.id).eq('destinatario_id', profile?.id).order('created_at', { ascending: false }).limit(30)
      setNotificacoes(data || [])
    } catch (error) { console.error(error) }
  }

  const marcarNotificacao = async (id) => {
    await supabase.from('notificacoes').update({ lida: true }).eq('id', id)
    setNotificacoes(prev => prev.map(n => n.id === id ? { ...n, lida: true } : n))
  }

  const marcarTodasNotificacoes = async () => {
    const ids = notificacoes.filter(n => !n.lida).map(n => n.id)
    if (ids.length) await supabase.from('notificacoes').update({ lida: true }).in('id', ids)
    setNotificacoes(prev => prev.map(n => ({ ...n, lida: true })))
  }

  const carregarDados = async () => {
    setLoading(true)
    try {
      const tenantId = tenantAtual.id
      const unidadeId = unidadeAtual?.id

      // Buscar convênios para filtro
      const { data: convData } = await supabase.from('convenios').select('id, nome').eq('tenant_id', tenantId).eq('status', 'ativo')
      setConvenios(convData || [])

      // Montar query de conciliações
      let query = supabase.from('conciliacoes').select('*, unidades(nome), convenios(nome)').eq('tenant_id', tenantId)
      if (unidadeId) query = query.eq('unidade_id', unidadeId)
      if (tempFilters.unidade) query = query.eq('unidade_id', tempFilters.unidade)
      if (tempFilters.convenio) query = query.eq('convenio_id', tempFilters.convenio)
      if (tempFilters.status) query = query.eq('status', tempFilters.status)
      if (tempFilters.dataInicio) query = query.gte('data_competencia', `${tempFilters.dataInicio}-01`)
      if (tempFilters.dataFim) query = query.lte('data_competencia', `${tempFilters.dataFim}-31`)
      const { data: concs } = await query.order('created_at', { ascending: false })
      setConciliacoes(concs || [])

      // Glosas (para estatísticas e tabela recente)
      let glosaQuery = supabase.from('glosas').select('*, unidades(nome), convenios(nome)').eq('tenant_id', tenantId)
      if (unidadeId) glosaQuery = glosaQuery.eq('unidade_id', unidadeId)
      const { data: glos } = await glosaQuery.order('created_at', { ascending: false }).limit(20)
      setGlosas(glos || [])

      // Recursos
      let recursoQuery = supabase.from('recursos').select('*, glosas(valor, descricao), unidades(nome)').eq('tenant_id', tenantId)
      if (unidadeId) recursoQuery = recursoQuery.eq('unidade_id', unidadeId)
      const { data: recs } = await recursoQuery.order('created_at', { ascending: false }).limit(20)
      setRecursos(recs || [])

      // Estatísticas
      const totalCobrado = concs.reduce((s, c) => s + (c.valor_cobrado || 0), 0)
      const totalPago = concs.reduce((s, c) => s + (c.valor_pago || 0), 0)
      const totalGlosa = concs.reduce((s, c) => s + (c.valor_glosa || 0), 0)
      const qtdConc = concs.length
      const eficienciaPagamento = totalCobrado ? (totalPago / totalCobrado) * 100 : 0
      const taxaGlosa = totalCobrado ? (totalGlosa / totalCobrado) * 100 : 0
      setStats({
        total_cobrado: totalCobrado,
        total_conciliado: totalPago,
        total_glosas: totalGlosa,
        taxa_glosa: taxaGlosa.toFixed(1),
        eficiencia_pagamento: eficienciaPagamento.toFixed(1),
        qtd_conciliacoes: qtdConc,
        qtd_conciliacoes_pendentes: concs.filter(c => c.status === 'pendente').length,
        qtd_conciliacoes_concluidas: concs.filter(c => c.status === 'conciliada').length
      })

      // QuickStats (pendências)
      setQuickStats({
        glosas_abertas: glos.filter(g => g.status === 'pendente').length,
        pagamentos_pendentes: concs.filter(c => c.status === 'pendente').length,
        recursos_abertos: recs.filter(r => r.status === 'aberto').length,
        notas_fiscais: concs.filter(c => !c.metadata?.nota_fiscal?.numero).length,
        sem_protocolo: concs.filter(c => !c.protocolo).length
      })

      // Gráfico: faturamento por convênio (dados reais agregados)
      const fatConvMap = new Map()
      concs.forEach(c => {
        const nome = c.convenios?.nome || 'Outros'
        const valor = c.valor_cobrado || 0
        fatConvMap.set(nome, (fatConvMap.get(nome) || 0) + valor)
      })
      setFaturamentoConvenio(Array.from(fatConvMap.entries()).map(([nome, valor]) => ({ nome, valor })).sort((a,b) => b.valor - a.valor).slice(0,5))

      // Evolução mensal (últimos 6 meses)
      const mesesMap = new Map()
      const mesesNomes = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
      concs.forEach(c => {
        if (c.data_competencia) {
          const date = new Date(c.data_competencia)
          const key = `${date.getFullYear()}-${date.getMonth()}`
          const label = `${mesesNomes[date.getMonth()]}/${date.getFullYear().toString().slice(-2)}`
          const valor = c.valor_cobrado || 0
          if (!mesesMap.has(key)) mesesMap.set(key, { mes: label, valor: 0, ordem: date.getTime() })
          mesesMap.get(key).valor += valor
        }
      })
      const evol = Array.from(mesesMap.values()).sort((a,b) => a.ordem - b.ordem).slice(-6)
      setEvolucaoMensal(evol)

    } catch (error) { console.error(error) } finally { setLoading(false) }
  }

  const aplicarFiltros = (novosFiltros) => {
    setTempFilters(novosFiltros)
    setFilters(novosFiltros)
    carregarDados()
  }

  const resetarFiltros = () => {
    const defaultFilters = { unidade: '', convenio: '', status: '', dataInicio: '', dataFim: '' }
    setTempFilters(defaultFilters)
    setFilters(defaultFilters)
    carregarDados()
  }

  const handleExport = async (formato, opcoes) => {
    try {
      const dadosConc = opcoes.conciliacoes ? conciliacoes.map(c => ({
        ID: c.id, Lote: c.numero_lote, Unidade: c.unidades?.nome, Convênio: c.convenios?.nome,
        'Valor Cobrado': c.valor_cobrado, 'Valor Pago': c.valor_pago, Glosa: c.valor_glosa,
        Status: c.status, 'Data Competência': c.data_competencia, 'Data Processamento': c.data_processamento
      })) : []
      const dadosGlosas = opcoes.glosas ? glosas.map(g => ({
        ID: g.id, Descrição: g.descricao, Código: g.codigo_glosa, Valor: g.valor,
        Status: g.status, Unidade: g.unidades?.nome, Convênio: g.convenios?.nome, Data: g.created_at
      })) : []
      const dadosRecursos = opcoes.recursos ? recursos.map(r => ({
        ID: r.id, Protocolo: r.numero_protocolo, 'Valor Solicitado': r.valor_solicitado,
        'Valor Deferido': r.valor_deferido, Status: r.status, Justificativa: r.justificativa,
        Unidade: r.unidades?.nome, 'Data Abertura': r.data_abertura
      })) : []
      if (formato === 'csv') {
        const todasLinhas = [...dadosConc, ...dadosGlosas, ...dadosRecursos]
        if (todasLinhas.length === 0) { alert('Nenhum dado para exportar'); return }
        const headers = Object.keys(todasLinhas[0])
        const csvRows = [headers, ...todasLinhas.map(row => headers.map(h => JSON.stringify(row[h] || '')).join(','))]
        const blob = new Blob(['\ufeff' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a'); a.href = url; a.download = `dashboard_${new Date().toISOString().slice(0,10)}.csv`; a.click()
        URL.revokeObjectURL(url)
      } else if (formato === 'excel') {
        const wb = XLSX.utils.book_new()
        if (dadosConc.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dadosConc), 'Conciliações')
        if (dadosGlosas.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dadosGlosas), 'Glosas')
        if (dadosRecursos.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dadosRecursos), 'Recursos')
        XLSX.writeFile(wb, `dashboard_${new Date().toISOString().slice(0,10)}.xlsx`)
      } else if (formato === 'pdf') {
        const doc = new jsPDF('landscape')
        doc.setFontSize(16); doc.text('Relatório do Dashboard', 14, 20)
        doc.setFontSize(10); doc.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, 14, 30)
        let y = 40
        if (dadosConc.length) {
          doc.setFontSize(12); doc.text('Conciliações', 14, y); y += 5
          const head = [['Lote', 'Unidade', 'Convênio', 'Valor', 'Status']]
          const body = dadosConc.map(c => [c.Lote, c.Unidade, c['Convênio'], `R$ ${c['Valor Cobrado'].toFixed(2)}`, c.Status])
          autoTable(doc, { startY: y, head, body, theme: 'striped', headStyles: { fillColor: [41,128,185] } })
          y = doc.lastAutoTable.finalY + 10
        }
        doc.save(`dashboard_${new Date().toISOString().slice(0,10)}.pdf`)
      }
      setShowExportModal(false)
    } catch (error) { console.error(error); alert('Erro na exportação') }
  }

  const handleSelectRow = (id) => {
    const newSet = new Set(selectedRows)
    if (newSet.has(id)) {
      newSet.delete(id)
    } else {
      newSet.add(id)
    }
    setSelectedRows(newSet)
  }

  const handleSelectAll = () => {
    if (selectedRows.size === conciliacoes.length) setSelectedRows(new Set())
    else setSelectedRows(new Set(conciliacoes.map(c => c.id)))
  }

  const massDelete = async () => {
    if (!confirm(`Excluir permanentemente ${selectedRows.size} conciliação(ões)?`)) return
    for (const id of selectedRows) await supabase.from('conciliacoes').delete().eq('id', id)
    setSelectedRows(new Set())
    carregarDados()
  }
  const massArchive = async () => {
    for (const id of selectedRows) await supabase.from('conciliacoes').update({ status: 'cancelada' }).eq('id', id)
    setSelectedRows(new Set())
    carregarDados()
  }
  const massProcess = async () => {
    for (const id of selectedRows) await supabase.from('conciliacoes').update({ status: 'processada' }).eq('id', id)
    setSelectedRows(new Set())
    carregarDados()
  }

  const filteredConciliacoes = useMemo(() => {
    if (!debouncedSearch) return conciliacoes
    return conciliacoes.filter(c => 
      c.numero_lote?.toLowerCase().includes(debouncedSearch) ||
      c.unidades?.nome?.toLowerCase().includes(debouncedSearch) ||
      c.convenios?.nome?.toLowerCase().includes(debouncedSearch)
    )
  }, [conciliacoes, debouncedSearch])

  if (loading) return <div className="p-6 space-y-4"><SkeletonCard /><SkeletonCard /></div>

  return (
    <div className="p-6 lg:p-8 bg-gray-50 dark:bg-gray-900 min-h-screen">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
        <div><h1 className="text-2xl font-bold dark:text-white">Dashboard Financeiro</h1><p className="text-gray-600 dark:text-gray-400">Visão geral e indicadores</p></div>
        <div className="flex gap-2">
          <div className="relative"><Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" /><input type="text" placeholder="Buscar conciliação..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-9 pr-3 py-2 border rounded-lg text-sm dark:bg-gray-800" /></div>
          <button onClick={() => setShowNotificacoes(!showNotificacoes)} className="p-2 border rounded-lg relative"><Bell className="w-4 h-4" /></button>
          <button onClick={() => setShowExportModal(true)} className="flex gap-1 items-center px-3 py-2 border rounded-lg"><Download className="w-4 h-4" /> Exportar</button>
          <button onClick={carregarDados} className="p-2 border rounded-lg"><RefreshCw className="w-4 h-4" /></button>
        </div>
      </div>

      {/* Filtros Avançados */}
      <AdvancedFilters filters={tempFilters} onFilterChange={(k,v) => setTempFilters(prev => ({...prev, [k]:v}))} onApply={aplicarFiltros} onReset={resetarFiltros} unidades={unidades} convenios={convenios} />

      {/* Quick Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <QuickStatCard title="Glosas em Aberto" value={quickStats.glosas_abertas} subtitle="pendentes" icon={AlertCircle} color="yellow" onClick={() => navigate('/conciliacao')} />
        <QuickStatCard title="Pagamentos Pendentes" value={quickStats.pagamentos_pendentes} subtitle="em aberto" icon={CreditCard} color="orange" onClick={() => navigate('/conciliacao')} />
        <QuickStatCard title="Recursos em Aberto" value={quickStats.recursos_abertos} subtitle="aguardando" icon={FileWarning} color="purple" />
        <QuickStatCard title="Notas Fiscais" value={quickStats.notas_fiscais} subtitle="para emissão" icon={Receipt} color="blue" />
        <QuickStatCard title="Sem Protocolos" value={quickStats.sem_protocolo} subtitle="registros" icon={Hash} color="gray" />
      </div>

      {/* Métricas principais */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <EnhancedMetricCard title="Total Faturado" value={stats.total_cobrado || 0} icon={DollarSign} color="blue" prefix="R$ " />
        <EnhancedMetricCard title="Total Conciliado" value={stats.total_conciliado || 0} icon={CheckCircle} color="green" prefix="R$ " />
        <EnhancedMetricCard title="Total Glosas" value={stats.total_glosas || 0} icon={AlertCircle} color="yellow" prefix="R$ " subtitle={`Taxa: ${stats.taxa_glosa}%`} />
        <EnhancedMetricCard title="Eficiência Pagamento" value={stats.eficiencia_pagamento || 0} icon={TrendingUp} color="indigo" suffix="%" />
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
          <h3 className="font-semibold mb-2">Faturamento por Convênio</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={faturamentoConvenio} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" tickFormatter={(v) => `R$ ${v/1000}k`} />
              <YAxis type="category" dataKey="nome" width={120} />
              <RechartsTooltip content={<CustomTooltip />} />
              <Bar dataKey="valor" fill={COLORS.primary} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
          <h3 className="font-semibold mb-2">Evolução Mensal</h3>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={evolucaoMensal}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="mes" />
              <YAxis tickFormatter={(v) => `R$ ${v/1000}k`} />
              <RechartsTooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="valor" stroke={COLORS.success} fill={`${COLORS.success}40`} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Tabela de conciliações com seleção */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4 mb-6">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-semibold">Conciliações Recentes</h3>
          <button onClick={() => navigate('/conciliacao')} className="text-sm text-blue-600">Ver todas</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b dark:border-gray-700">
              <tr>
                <th className="py-2 w-8"><input type="checkbox" onChange={handleSelectAll} checked={selectedRows.size === conciliacoes.length && conciliacoes.length > 0} className="rounded" /></th>
                <th className="text-left py-2">Lote</th><th className="text-left py-2">Unidade</th><th className="text-left py-2">Convênio</th>
                <th className="text-right py-2">Valor</th><th className="text-center py-2">Status</th><th className="text-center py-2">Ações</th>
              </tr>
            </thead>
            <tbody>
              {filteredConciliacoes.slice(0,10).map(c => (
                <tr key={c.id} className="border-b hover:bg-gray-50 dark:hover:bg-gray-700">
                  <td className="py-2"><input type="checkbox" checked={selectedRows.has(c.id)} onChange={() => handleSelectRow(c.id)} className="rounded" /></td>
                  <td className="py-2 font-medium">{c.numero_lote}</td>
                  <td className="py-2">{c.unidades?.nome}</td>
                  <td className="py-2">{c.convenios?.nome}</td>
                  <td className="py-2 text-right">{formatCurrency(c.valor_cobrado)}</td>
                  <td className="py-2 text-center"><span className={`px-2 py-0.5 rounded-full text-xs ${c.status === 'conciliada' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>{c.status}</span></td>
                  <td className="py-2 text-center"><button onClick={() => navigate(`/conciliacao/detalhes/${c.id}`)} className="text-blue-600"><Eye className="w-4 h-4" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Outras tabelas (glosas e recursos) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
          <h3 className="font-semibold mb-2">Glosas Pendentes</h3>
          <div className="space-y-2 max-h-80 overflow-auto">
            {glosas.filter(g => g.status === 'pendente').slice(0,5).map(g => (
              <div key={g.id} className="flex justify-between items-center p-2 border rounded-lg cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700" onClick={() => g.conciliacao_id && navigate(`/conciliacao/glosas/${g.conciliacao_id}`)}>
                <div><p className="font-medium text-sm">{g.descricao?.slice(0,45)}</p><p className="text-xs text-gray-500">{g.unidades?.nome}</p></div>
                <p className="font-bold text-red-600">{formatCurrency(g.valor)}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
          <h3 className="font-semibold mb-2">Recursos em Aberto</h3>
          <div className="space-y-2 max-h-80 overflow-auto">
            {recursos.filter(r => r.status === 'aberto').slice(0,5).map(r => (
              <div key={r.id} className="border rounded-lg p-2 cursor-pointer hover:bg-gray-50" onClick={() => navigate(`/conciliacao/recursos/${r.conciliacao_id}`)}>
                <div className="flex justify-between"><span className="font-medium">Protocolo: {r.numero_protocolo || 'N/A'}</span><span className="text-purple-600">{formatCurrency(r.valor_solicitado)}</span></div>
                <p className="text-xs text-gray-500 mt-1">{r.justificativa?.slice(0,60)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Modais e barras */}
      {selectedRows.size > 0 && <MassActionsBar selectedCount={selectedRows.size} onExport={() => handleExport('csv', { conciliacoes: true, glosas: true, recursos: true })} onDelete={massDelete} onArchive={massArchive} onClear={() => setSelectedRows(new Set())} onProcess={massProcess} />}
      {showExportModal && <ExportModal isOpen={showExportModal} onClose={() => setShowExportModal(false)} onExport={handleExport} />}
      {showNotificacoes && <NotificationsPanel notificacoes={notificacoes} onMarkRead={marcarNotificacao} onMarkAllRead={marcarTodasNotificacoes} onClose={() => setShowNotificacoes(false)} />}
    </div>
  )
}
