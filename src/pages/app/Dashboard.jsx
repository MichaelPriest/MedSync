import { useState, useEffect, useCallback, useMemo, lazy, Suspense } from 'react'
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
  Activity, Zap, AlertTriangle, Gift, Target, Search
} from 'lucide-react'
import { PieChart as RePieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer, LineChart as ReLineChart, Line, AreaChart, Area } from 'recharts'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'

// =============================================
// COMPONENTES AUXILIARES
// =============================================

const Tooltip = ({ children, content }) => {
  const [show, setShow] = useState(false)
  return (
    <div className="relative inline-block">
      <span onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)} className="cursor-help">
        {children}
      </span>
      {show && (
        <div className="absolute z-50 px-2 py-1 text-xs text-white bg-gray-900 rounded shadow-lg -top-8 left-1/2 transform -translate-x-1/2 whitespace-nowrap">
          {content}
        </div>
      )}
    </div>
  )
}

const QuickStatCard = ({ title, value, subtitle, icon: Icon, color, onClick }) => {
  const colors = {
    yellow: 'bg-yellow-50 border-yellow-200 hover:bg-yellow-100 dark:bg-yellow-900/20 dark:border-yellow-800',
    blue: 'bg-blue-50 border-blue-200 hover:bg-blue-100 dark:bg-blue-900/20 dark:border-blue-800',
    green: 'bg-green-50 border-green-200 hover:bg-green-100 dark:bg-green-900/20 dark:border-green-800',
    red: 'bg-red-50 border-red-200 hover:bg-red-100 dark:bg-red-900/20 dark:border-red-800',
    purple: 'bg-purple-50 border-purple-200 hover:bg-purple-100 dark:bg-purple-900/20 dark:border-purple-800',
    orange: 'bg-orange-50 border-orange-200 hover:bg-orange-100 dark:bg-orange-900/20 dark:border-orange-800',
    gray: 'bg-gray-50 border-gray-200 hover:bg-gray-100 dark:bg-gray-800 dark:border-gray-700'
  }
  return (
    <div onClick={onClick} className={`${colors[color]} border rounded-xl p-5 cursor-pointer transition-all transform hover:scale-[1.02]`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium opacity-75 dark:text-gray-300">{title}</p>
          <p className="text-3xl font-bold mt-2 dark:text-white">{value}</p>
          <p className="text-xs opacity-65 mt-1 dark:text-gray-400">{subtitle}</p>
        </div>
        <div className={`p-2 rounded-lg ${colors[color]} bg-white/50 dark:bg-gray-800/50`}>
          <Icon className={`w-5 h-5 text-${color}-600 dark:text-${color}-400`} />
        </div>
      </div>
    </div>
  )
}

const EnhancedMetricCard = ({ title, value, icon: Icon, color, change, prefix = '', subtitle, tooltip, onClick }) => {
  const isPositive = change > 0
  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 hover:shadow-lg transition cursor-pointer group" onClick={onClick}>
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

const SkeletonCard = () => (
  <div className="bg-white dark:bg-gray-800 rounded-lg p-6 animate-pulse">
    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2 mb-3"></div>
    <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-3/4"></div>
  </div>
)

const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white dark:bg-gray-800 p-2 rounded shadow border">
      <p className="text-sm font-medium">{payload[0].name}</p>
      <p className="text-sm">R$ {payload[0].value?.toLocaleString('pt-BR')}</p>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function Dashboard() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { tenantAtual, unidadeAtual, unidades } = useTenant()
  
  const [loading, setLoading] = useState(true)
  const [conciliacoes, setConciliacoes] = useState([])
  const [glosas, setGlosas] = useState([])
  const [recursos, setRecursos] = useState([])
  const [faturamentoConvenio, setFaturamentoConvenio] = useState([])
  const [evolucaoMensal, setEvolucaoMensal] = useState([])
  const [stats, setStats] = useState({ total_cobrado: 0, total_conciliado: 0, total_glosas: 0, taxa_glosa: 0, eficiencia_pagamento: 0 })
  const [quickStats, setQuickStats] = useState({ glosas_abertas: 0, pagamentos_pendentes: 0, recursos_abertos: 0, notas_fiscais: 0, sem_protocolo: 0 })
  const [notificacoes, setNotificacoes] = useState([])
  const [showNotificacoes, setShowNotificacoes] = useState(false)
  const [showExportModal, setShowExportModal] = useState(false)
  const [selectedRows, setSelectedRows] = useState(new Set())
  const [searchTerm, setSearchTerm] = useState('')
  const [filters, setFilters] = useState({ unidade: '', status: '' })
  const [tempFilters, setTempFilters] = useState({ unidade: '', status: '' })

  useEffect(() => {
    if (tenantAtual?.id) {
      carregarDados()
      carregarNotificacoes()
      const interval = setInterval(carregarNotificacoes, 60000)
      return () => clearInterval(interval)
    }
  }, [tenantAtual, unidadeAtual])

  const carregarDados = async () => {
    setLoading(true)
    try {
      const tenantId = tenantAtual.id
      const unidadeId = unidadeAtual?.id
      let query = supabase.from('conciliacoes').select('*, unidades(nome), convenios(nome)').eq('tenant_id', tenantId)
      if (unidadeId) query = query.eq('unidade_id', unidadeId)
      if (tempFilters.unidade) query = query.eq('unidade_id', tempFilters.unidade)
      if (tempFilters.status) query = query.eq('status', tempFilters.status)
      const { data: concs } = await query.order('created_at', { ascending: false })
      setConciliacoes(concs || [])

      const { data: glos } = await supabase.from('glosas').select('*, unidades(nome), convenios(nome)').eq('tenant_id', tenantId).order('created_at', { ascending: false }).limit(20)
      setGlosas(glos || [])
      const { data: rec } = await supabase.from('recursos').select('*, glosas(valor, descricao), unidades(nome)').eq('tenant_id', tenantId).order('created_at', { ascending: false }).limit(20)
      setRecursos(rec || [])

      const totalCobrado = concs.reduce((s, c) => s + (c.valor_cobrado || 0), 0)
      const totalPago = concs.reduce((s, c) => s + (c.valor_pago || 0), 0)
      const totalGlosa = concs.reduce((s, c) => s + (c.valor_glosa || 0), 0)
      const qtdConc = concs.length
      setStats({
        total_cobrado: totalCobrado,
        total_conciliado: totalPago,
        total_glosas: totalGlosa,
        taxa_glosa: totalCobrado ? (totalGlosa / totalCobrado * 100).toFixed(1) : 0,
        eficiencia_pagamento: totalCobrado ? (totalPago / totalCobrado * 100).toFixed(1) : 0
      })
      setQuickStats({
        glosas_abertas: glos.filter(g => g.status === 'pendente').length,
        pagamentos_pendentes: concs.filter(c => c.status === 'pendente').length,
        recursos_abertos: rec.filter(r => r.status === 'aberto').length,
        notas_fiscais: concs.filter(c => !c.metadata?.nota_fiscal?.numero).length,
        sem_protocolo: concs.filter(c => !c.protocolo).length
      })
      // Gráficos mockados (você deve substituir por dados reais)
      setFaturamentoConvenio([
        { nome: 'Convênio A', valor: 50000 }, { nome: 'Convênio B', valor: 30000 }, { nome: 'Convênio C', valor: 20000 }
      ])
      setEvolucaoMensal([
        { mes: 'Jan', valor: 45000 }, { mes: 'Fev', valor: 52000 }, { mes: 'Mar', valor: 49000 },
        { mes: 'Abr', valor: 61000 }, { mes: 'Mai', valor: 58000 }, { mes: 'Jun', valor: 67000 }
      ])
    } catch (error) { console.error(error) } finally { setLoading(false) }
  }

  const carregarNotificacoes = async () => {
    try {
      const { data } = await supabase.from('notificacoes').select('*').eq('tenant_id', tenantAtual.id).eq('destinatario_id', profile?.id).order('created_at', { ascending: false }).limit(20)
      setNotificacoes(data || [])
    } catch (error) { console.error(error) }
  }

  const aplicarFiltros = () => {
    setFilters({ ...tempFilters })
    carregarDados()
  }

  const limparFiltros = () => {
    setTempFilters({ unidade: '', status: '' })
    setFilters({ unidade: '', status: '' })
    carregarDados()
  }

  const handleExport = async (formato, opcoes) => {
    try {
      if (formato === 'csv') {
        const headers = ['Tipo', 'ID', 'Descrição', 'Valor', 'Status', 'Data']
        const rows = []
        if (opcoes.incluirConciliações) conciliacoes.forEach(c => rows.push(['Conciliação', c.id, c.numero_lote, c.valor_cobrado, c.status, c.created_at]))
        if (opcoes.incluirGlosas) glosas.forEach(g => rows.push(['Glosa', g.id, g.descricao, g.valor, g.status, g.created_at]))
        if (opcoes.incluirRecursos) recursos.forEach(r => rows.push(['Recurso', r.id, r.justificativa, r.valor_solicitado, r.status, r.created_at]))
        const csv = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n')
        const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `dashboard_${new Date().toISOString().slice(0,10)}.csv`
        a.click()
        URL.revokeObjectURL(url)
      } else if (formato === 'excel') {
        const workbook = XLSX.utils.book_new()
        if (opcoes.incluirConciliações) XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(conciliacoes), 'Conciliações')
        if (opcoes.incluirGlosas) XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(glosas), 'Glosas')
        if (opcoes.incluirRecursos) XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(recursos), 'Recursos')
        XLSX.writeFile(workbook, `dashboard_${new Date().toISOString().slice(0,10)}.xlsx`)
      } else if (formato === 'pdf') {
        const doc = new jsPDF('landscape')
        doc.setFontSize(16); doc.text('Relatório do Dashboard', 14, 20)
        doc.setFontSize(10); doc.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, 14, 30)
        let y = 40
        if (opcoes.incluirConciliações) {
          doc.setFontSize(12); doc.text('Conciliações', 14, y); y += 5
          const body = conciliacoes.map(c => [c.id.slice(0,8), c.numero_lote, `R$ ${c.valor_cobrado.toFixed(2)}`, c.status])
          autoTable(doc, { startY: y, head: [['ID', 'Lote', 'Valor', 'Status']], body, theme: 'striped' })
          y = doc.lastAutoTable.finalY + 10
        }
        doc.save(`dashboard_${new Date().toISOString().slice(0,10)}.pdf`)
      }
      setShowExportModal(false)
    } catch (error) { console.error(error); alert('Erro na exportação') }
  }

  if (loading) return <div className="p-6"><SkeletonCard /><SkeletonCard /></div>

  return (
    <div className="p-6 lg:p-8 bg-gray-50 dark:bg-gray-900 min-h-screen">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Dashboard Financeiro</h1>
          <p className="text-gray-600 dark:text-gray-400">Visão geral e indicadores de desempenho</p>
        </div>
        <div className="flex gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input type="text" placeholder="Buscar..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-9 pr-3 py-2 border rounded-lg text-sm dark:bg-gray-800 dark:border-gray-700" />
          </div>
          <button onClick={() => setShowNotificacoes(!showNotificacoes)} className="p-2 border rounded-lg relative"><Bell className="w-4 h-4" /></button>
          <button onClick={() => setShowExportModal(true)} className="flex items-center gap-1 px-3 py-2 border rounded-lg"><Download className="w-4 h-4" /> Exportar</button>
          <button onClick={carregarDados} className="p-2 border rounded-lg"><RefreshCw className="w-4 h-4" /></button>
        </div>
      </div>

      {/* Filtros rápidos */}
      <div className="flex gap-3 mb-4 items-center">
        <select value={tempFilters.unidade} onChange={(e) => setTempFilters({ ...tempFilters, unidade: e.target.value })} className="px-3 py-1.5 border rounded-lg text-sm dark:bg-gray-800">
          <option value="">Unidade: Todas</option>
          {unidades.map(u => <option key={u.id} value={u.id}>{u.nome}</option>)}
        </select>
        <select value={tempFilters.status} onChange={(e) => setTempFilters({ ...tempFilters, status: e.target.value })} className="px-3 py-1.5 border rounded-lg text-sm dark:bg-gray-800">
          <option value="">Status: Todos</option>
          <option value="pendente">Pendente</option>
          <option value="processada">Processada</option>
          <option value="conciliada">Conciliada</option>
        </select>
        <button onClick={aplicarFiltros} className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm">Aplicar</button>
        <button onClick={limparFiltros} className="px-3 py-1.5 border rounded-lg text-sm">Limpar</button>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <QuickStatCard title="Glosas em Aberto" value={quickStats.glosas_abertas} subtitle="pendentes" icon={AlertCircle} color="yellow" onClick={() => navigate('/conciliacao')} />
        <QuickStatCard title="Pagamentos Pendentes" value={quickStats.pagamentos_pendentes} subtitle="em aberto" icon={CreditCard} color="orange" onClick={() => navigate('/conciliacao')} />
        <QuickStatCard title="Recursos em Aberto" value={quickStats.recursos_abertos} subtitle="aguardando" icon={FileWarning} color="purple" onClick={() => navigate('/conciliacao')} />
        <QuickStatCard title="Notas Fiscais" value={quickStats.notas_fiscais} subtitle="para emissão" icon={Receipt} color="blue" onClick={() => navigate('/conciliacao')} />
        <QuickStatCard title="Sem Protocolos" value={quickStats.sem_protocolo} subtitle="registros" icon={Hash} color="gray" onClick={() => navigate('/conciliacao')} />
      </div>

      {/* Métricas principais */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <EnhancedMetricCard title="Total Faturado" value={stats.total_cobrado} icon={DollarSign} color="blue" prefix="R$ " />
        <EnhancedMetricCard title="Total Conciliado" value={stats.total_conciliado} icon={CheckCircle} color="green" prefix="R$ " />
        <EnhancedMetricCard title="Total em Glosas" value={stats.total_glosas} icon={AlertCircle} color="yellow" prefix="R$ " />
        <EnhancedMetricCard title="Eficiência Pagamento" value={stats.eficiencia_pagamento} icon={TrendingUp} color="indigo" suffix="%" />
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
          <h3 className="font-semibold mb-2">Faturamento por Convênio</h3>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={faturamentoConvenio} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" tickFormatter={(v) => `R$ ${v/1000}k`} />
              <YAxis type="category" dataKey="nome" width={100} />
              <RechartsTooltip content={<CustomTooltip />} />
              <Bar dataKey="valor" fill="#3b82f6" />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
          <h3 className="font-semibold mb-2">Evolução Mensal</h3>
          <ResponsiveContainer width="100%" height={250}>
            <AreaChart data={evolucaoMensal}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="mes" />
              <YAxis tickFormatter={(v) => `R$ ${v/1000}k`} />
              <RechartsTooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="valor" stroke="#22c55e" fill="#22c55e40" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Tabelas simples */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
          <h3 className="font-semibold mb-2">Últimas Conciliações</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b"><tr><th>Lote</th><th>Valor</th><th>Status</th></tr></thead>
              <tbody>
                {conciliacoes.slice(0,5).map(c => (
                  <tr key={c.id} className="border-b hover:bg-gray-50 cursor-pointer" onClick={() => navigate(`/conciliacao/detalhes/${c.id}`)}>
                    <td className="py-2">{c.numero_lote}</td>
                    <td>R$ {(c.valor_cobrado || 0).toLocaleString('pt-BR')}</td>
                    <td><span className="px-2 py-0.5 rounded-full text-xs bg-yellow-100 text-yellow-700">{c.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
          <h3 className="font-semibold mb-2">Glosas Pendentes</h3>
          <div className="space-y-2 max-h-64 overflow-auto">
            {glosas.filter(g => g.status === 'pendente').slice(0,5).map(g => (
              <div key={g.id} className="flex justify-between items-center p-2 border rounded-lg">
                <div><p className="font-medium">{g.descricao?.slice(0,40)}</p><p className="text-xs text-gray-500">{g.unidades?.nome}</p></div>
                <p className="font-bold text-red-600">R$ {g.valor.toLocaleString('pt-BR')}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Modal exportação (simplificado) */}
      {showExportModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-xl p-6 max-w-md w-full">
            <h3 className="text-lg font-bold mb-4">Exportar Dados</h3>
            <div className="space-y-3">
              <label className="flex items-center gap-2"><input type="checkbox" defaultChecked className="rounded" /> Conciliações</label>
              <label className="flex items-center gap-2"><input type="checkbox" defaultChecked className="rounded" /> Glosas</label>
              <label className="flex items-center gap-2"><input type="checkbox" defaultChecked className="rounded" /> Recursos</label>
              <div className="flex gap-2 pt-2">
                <button onClick={() => handleExport('csv', { incluirConciliações: true, incluirGlosas: true, incluirRecursos: true })} className="px-3 py-1 bg-blue-600 text-white rounded">CSV</button>
                <button onClick={() => handleExport('excel', { incluirConciliações: true, incluirGlosas: true, incluirRecursos: true })} className="px-3 py-1 bg-green-600 text-white rounded">Excel</button>
                <button onClick={() => handleExport('pdf', { incluirConciliações: true })} className="px-3 py-1 bg-red-600 text-white rounded">PDF</button>
                <button onClick={() => setShowExportModal(false)} className="px-3 py-1 border rounded">Cancelar</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Notificações */}
      {showNotificacoes && (
        <div className="fixed right-4 top-20 w-96 bg-white dark:bg-gray-800 rounded-xl shadow-2xl border max-h-96 overflow-auto z-50">
          <div className="p-3 border-b sticky top-0 bg-white dark:bg-gray-800 flex justify-between">
            <span className="font-bold">Notificações</span>
            <button onClick={() => setShowNotificacoes(false)}><X className="w-4 h-4" /></button>
          </div>
          <div className="p-2 space-y-2">
            {notificacoes.length === 0 && <p className="text-center py-4 text-gray-500">Nenhuma notificação</p>}
            {notificacoes.map(n => (
              <div key={n.id} className="p-2 border rounded-lg text-sm">
                <p className="font-medium">{n.titulo}</p>
                <p className="text-gray-500 text-xs">{n.mensagem}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
