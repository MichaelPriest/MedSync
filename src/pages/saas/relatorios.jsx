import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase/client'
import { 
  TrendingUp, TrendingDown, DollarSign, Users, Building2, 
  CreditCard, Calendar, Download, Filter, RefreshCw,
  BarChart3, PieChart as PieChartIcon, LineChart as LineChartIcon,
  Activity, Target, Award, Clock, AlertCircle, CheckCircle,
  ArrowUp, ArrowDown, Zap, Crown, Sparkles, FileText,
  LayoutGrid, Wallet, BadgeCheck, HandCoins
} from 'lucide-react'
import { 
  AreaChart, Area, BarChart, Bar,
  PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, 
  Tooltip, ResponsiveContainer, Legend, ComposedChart
} from 'recharts'

const COLORS = ['#3B82F6', '#8B5CF6', '#10B981', '#F59E0B', '#EF4444', '#EC4899', '#06B6D4', '#6366F1']

export default function RelatoriosSaaS() {
  const [loading, setLoading] = useState(true)
  const [hasData, setHasData] = useState(true)
  const [periodo, setPeriodo] = useState('6months')
  const [dados, setDados] = useState({
    crescimentoMensal: [],
    distribuicaoPlanos: [],
    receitaMensal: [],
    churnRate: [],
    topClientes: [],
    previsao: [],
    renovacoes: []
  })
  const [stats, setStats] = useState({
    totalClientes: 0,
    clientesAtivos: 0,
    clientesNovos: 0,
    clientesCancelados: 0,
    receitaTotal: 0,
    receitaRecorrente: 0,
    ticketMedio: 0,
    crescimento: 0,
    churnRate: 0,
    ltv: 0,
    cac: 850,
    roic: 0,
    conversaoTrial: 0,
    projecaoCrescimento: 0
  })

  useEffect(() => {
    carregarDadosReais()
  }, [periodo])

  const carregarDadosReais = async () => {
    setLoading(true)
    try {
      // Buscar todos os tenants (clientes do SaaS)
      const { data: tenants, error: tenantsError } = await supabase
        .from('tenants')
        .select('*')
        .order('created_at', { ascending: true })

      if (tenantsError) throw tenantsError

      // Buscar todas as assinaturas
      const { data: assinaturas, error: assinaturasError } = await supabase
        .from('assinaturas')
        .select('*, tenants(id, nome, email_administrativo, created_at, status)')

      if (assinaturasError) throw assinaturasError

      const temDadosReais = (tenants && tenants.length > 0) || (assinaturas && assinaturas.length > 0)
      setHasData(temDadosReais)

      if (!temDadosReais) {
        setLoading(false)
        return
      }

      processarDadosReais(tenants || [], assinaturas || [])
      
    } catch (error) {
      console.error('Erro ao carregar dados:', error)
      setHasData(false)
    } finally {
      setLoading(false)
    }
  }

  const processarDadosReais = (tenants, assinaturas) => {
    // Filtrar assinaturas ativas
    const assinaturasAtivas = assinaturas.filter(a => a.status === 'ativa')
    const assinaturasCanceladas = assinaturas.filter(a => a.status === 'cancelada')
    
    // Calcular receita total
    const receitaTotal = assinaturasAtivas.reduce((sum, a) => sum + (a.valor || 0), 0)
    
    // Contar clientes ativos
    const tenantIdsAtivos = new Set(assinaturasAtivas.map(a => a.tenant_id))
    const clientesAtivos = tenantIdsAtivos.size
    
    // Ticket médio
    const ticketMedio = clientesAtivos > 0 ? receitaTotal / clientesAtivos : 0
    
    // Calcular churn rate (últimos 3 meses)
    const tresMesesAtras = new Date()
    tresMesesAtras.setMonth(tresMesesAtras.getMonth() - 3)
    const canceladosRecentes = assinaturasCanceladas.filter(a => {
      const dataCancelamento = a.updated_at || a.created_at
      return dataCancelamento && new Date(dataCancelamento) >= tresMesesAtras
    }).length
    const totalClientesPeriodo = clientesAtivos + canceladosRecentes
    const churnRate = totalClientesPeriodo > 0 ? (canceladosRecentes / totalClientesPeriodo) * 100 : 0

    // Calcular LTV
    const ticketMedioAnual = ticketMedio * 12
    const ltv = churnRate > 0 ? ticketMedioAnual / (churnRate / 100) : ticketMedioAnual * 12
    const roic = ltv > 0 && stats.cac > 0 ? (ltv / stats.cac) : 0

    // Calcular crescimento de clientes por mês
    const mesesMap = new Map()
    const hoje = new Date()
    const mesesCount = periodo === '12months' ? 12 : 6
    
    for (let i = mesesCount - 1; i >= 0; i--) {
      const data = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1)
      const nomeMes = data.toLocaleString('pt-BR', { month: 'short' })
      const inicioMes = new Date(data.getFullYear(), data.getMonth(), 1)
      const fimMes = new Date(data.getFullYear(), data.getMonth() + 1, 0)
      
      // Novos tenants no mês
      const novos = tenants.filter(t => 
        t.created_at && new Date(t.created_at) >= inicioMes && new Date(t.created_at) <= fimMes
      ).length
      
      // Total de tenants ativos até o fim do mês
      const ativosAteMes = tenants.filter(t => {
        const createdAt = t.created_at ? new Date(t.created_at) : null
        return createdAt && createdAt <= fimMes
      }).length
      
      // Receita no mês (soma das assinaturas ativas naquele período)
      const receitaNoMes = assinaturas
        .filter(a => {
          const dataInicio = a.data_inicio ? new Date(a.data_inicio) : null
          const dataFim = a.data_fim ? new Date(a.data_fim) : null
          return dataInicio && dataInicio <= fimMes && 
            (a.status === 'ativa' || (dataFim && dataFim >= inicioMes))
        })
        .reduce((sum, a) => sum + (a.valor || 0), 0)
      
      mesesMap.set(nomeMes, {
        mes: nomeMes,
        clientes: ativosAteMes,
        novosTenants: novos,
        receita: receitaNoMes,
        cancelados: 0
      })
    }
    
    const crescimentoMensal = Array.from(mesesMap.values())
    
    // Calcular crescimento percentual
    const ultimosMeses = crescimentoMensal.slice(-3).filter(m => m.clientes > 0)
    const mesesAnteriores = crescimentoMensal.slice(0, 3).filter(m => m.clientes > 0)
    const somaUltimos = ultimosMeses.reduce((sum, m) => sum + m.clientes, 0)
    const somaAnteriores = mesesAnteriores.reduce((sum, m) => sum + m.clientes, 0)
    const crescimento = somaAnteriores > 0 ? ((somaUltimos - somaAnteriores) / somaAnteriores) * 100 : 0

    // Distribuição por plano
    const planosDist = {
      trial: 0,
      basic: 0,
      pro: 0,
      enterprise: 0
    }
    
    const valoresPlanos = { basic: 297, pro: 597, enterprise: 1997, trial: 0 }
    
    assinaturasAtivas.forEach(assinatura => {
      const plano = (assinatura.plano || 'trial').toLowerCase()
      if (planosDist[plano] !== undefined) {
        planosDist[plano]++
      }
    })
    
    const distribuicaoPlanos = Object.entries(planosDist)
      .filter(([_, value]) => value > 0)
      .map(([plano, value]) => ({
        name: plano === 'trial' ? 'Trial' : plano.charAt(0).toUpperCase() + plano.slice(1),
        value: value,
        valor: valoresPlanos[plano],
        receitaTotal: value * valoresPlanos[plano]
      }))

    // Receita por plano por mês
    const receitaMensal = crescimentoMensal.map(item => {
      const receitaPorPlano = { mes: item.mes, basic: 0, pro: 0, enterprise: 0, trial: 0, total: item.receita }
      
      if (distribuicaoPlanos.length > 0 && item.receita > 0) {
        const totalProporcao = distribuicaoPlanos.reduce((sum, p) => sum + (p.valor * p.value), 0)
        distribuicaoPlanos.forEach(plano => {
          const proporcao = (plano.valor * plano.value) / totalProporcao
          const planoKey = plano.name.toLowerCase()
          if (planoKey !== 'trial') {
            receitaPorPlano[planoKey] = item.receita * proporcao
          }
        })
      }
      
      return receitaPorPlano
    })

    // Top clientes (por valor de assinatura)
    const topClientes = assinaturasAtivas
      .filter(a => a.valor && a.valor > 0 && a.tenants)
      .sort((a, b) => (b.valor || 0) - (a.valor || 0))
      .slice(0, 5)
      .map(a => ({
        id: a.id,
        nome: a.tenants?.nome || `Cliente ${a.tenant_id?.slice(0, 8)}`,
        email: a.tenants?.email_administrativo || 'Sem email',
        plano: a.plano || 'trial',
        valor: a.valor || 0,
        assinante_desde: a.data_inicio,
        status: a.status,
        tenant_status: a.tenants?.status
      }))

    // Previsão para próximos 3 meses
    const mediaNovosClientes = crescimentoMensal.slice(-3).reduce((sum, m) => sum + m.novosTenants, 0) / 3
    const mediaCrescimento = isNaN(mediaNovosClientes) ? 0 : mediaNovosClientes
    const previsao = []
    const ultimoMes = crescimentoMensal[crescimentoMensal.length - 1]
    const ultimoTotalClientes = ultimoMes?.clientes || clientesAtivos
    
    for (let i = 1; i <= 3; i++) {
      const data = new Date()
      data.setMonth(data.getMonth() + i)
      const nomeMes = data.toLocaleString('pt-BR', { month: 'long' })
      const novosClientes = Math.round(mediaCrescimento)
      const totalClientes = ultimoTotalClientes + (novosClientes * i)
      const receitaEstimada = totalClientes * ticketMedio
      
      previsao.push({
        mes: nomeMes,
        clientes: totalClientes,
        receita: receitaEstimada,
        crescimento: crescimento > 0 ? Math.round(crescimento * i) : Math.round(5 * i)
      })
    }

    // Renovações previstas
    const hojeDate = new Date()
    const tresMesesFrente = new Date()
    tresMesesFrente.setMonth(tresMesesFrente.getMonth() + 3)
    
    const renovacoesPorMes = new Map()
    assinaturasAtivas.forEach(a => {
      if (a.data_fim) {
        const dataFim = new Date(a.data_fim)
        if (dataFim >= hojeDate && dataFim <= tresMesesFrente) {
          const mesNome = dataFim.toLocaleString('pt-BR', { month: 'long' })
          const existing = renovacoesPorMes.get(mesNome) || { quantidade: 0, valorTotal: 0, taxa: 85 }
          existing.quantidade++
          existing.valorTotal += a.valor || 0
          renovacoesPorMes.set(mesNome, existing)
        }
      }
    })
    
    const renovacoes = Array.from(renovacoesPorMes.entries()).map(([mes, dados]) => ({
      mes,
      quantidade: dados.quantidade,
      valorTotal: dados.valorTotal,
      taxa: dados.taxa
    }))

    // Churn rate mensal
    const churnRateMensal = crescimentoMensal.map(m => ({
      mes: m.mes,
      taxa: churnRate,
      cancelamentos: Math.max(0, Math.round(m.clientes * (churnRate / 100)))
    }))

    // Métricas adicionais
    const clientesNovos = tenants.filter(t => 
      t.created_at && new Date(t.created_at) > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    ).length
    
    const clientesCanceladosTotal = assinaturasCanceladas.length
    
    const conversaoTrial = tenants.length > 0 
      ? Math.round((clientesAtivos / tenants.length) * 100) 
      : 0
    
    const projecaoCrescimento = crescimento > 0 ? Math.min(Math.round(crescimento * 1.2), 45) : 5

    setStats({
      totalClientes: tenants.length,
      clientesAtivos,
      clientesNovos,
      clientesCancelados: clientesCanceladosTotal,
      receitaTotal,
      receitaRecorrente: receitaTotal,
      ticketMedio: Math.round(ticketMedio),
      crescimento: Math.round(Math.abs(crescimento)),
      churnRate: Math.round(churnRate * 10) / 10,
      ltv: Math.round(ltv),
      cac: 850,
      roic: Math.round(roic * 10) / 10,
      conversaoTrial,
      projecaoCrescimento
    })

    setDados({
      crescimentoMensal,
      distribuicaoPlanos,
      receitaMensal,
      churnRate: churnRateMensal,
      topClientes,
      previsao,
      renovacoes
    })
  }

  const formatCurrency = (value) => {
    if (!value && value !== 0) return 'R$ 0,00'
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value)
  }

  const formatNumber = (value) => {
    if (!value && value !== 0) return '0'
    return new Intl.NumberFormat('pt-BR').format(value)
  }

  const handleExportar = () => {
    const dadosExportacao = {
      estatisticas: stats,
      crescimento: dados.crescimentoMensal,
      planos: dados.distribuicaoPlanos,
      clientes: dados.topClientes,
      dataExportacao: new Date().toISOString()
    }
    const blob = new Blob([JSON.stringify(dadosExportacao, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `relatorio-saas-${new Date().toISOString().split('T')[0]}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Carregando relatórios...</p>
        </div>
      </div>
    )
  }

  if (!hasData) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <BarChart3 className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-700 mb-2">Nenhum dado disponível</h3>
          <p className="text-gray-500 mb-6">Não há dados de tenants ou assinaturas para gerar relatórios.</p>
          <button 
            onClick={carregarDadosReais}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
          >
            <RefreshCw className="w-4 h-4 inline mr-2" />
            Tentar novamente
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl p-6 text-white">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <BarChart3 className="w-6 h-6" />
              <span className="text-sm font-medium text-blue-200">Análise SaaS</span>
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold">Relatórios SaaS</h1>
            <p className="text-blue-100 mt-1">Métricas de assinaturas e clientes</p>
          </div>
          <div className="flex items-center gap-3">
            <select
              value={periodo}
              onChange={(e) => setPeriodo(e.target.value)}
              className="px-4 py-2 bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl text-white text-sm focus:outline-none focus:ring-2 focus:ring-white/50"
            >
              <option value="6months" className="text-gray-900">Últimos 6 meses</option>
              <option value="12months" className="text-gray-900">Últimos 12 meses</option>
            </select>
            <button 
              onClick={carregarDadosReais}
              className="flex items-center gap-2 px-4 py-2 bg-white/10 backdrop-blur-sm rounded-xl hover:bg-white/20 transition"
            >
              <RefreshCw className="w-4 h-4" />
              Atualizar
            </button>
            <button 
              onClick={handleExportar}
              className="flex items-center gap-2 px-4 py-2 bg-white text-blue-600 rounded-xl hover:bg-blue-50 transition font-medium shadow-lg"
            >
              <Download className="w-4 h-4" />
              Exportar
            </button>
          </div>
        </div>
      </div>

      {/* Cards de KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="group bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl p-6 text-white shadow-lg hover:shadow-xl transition-all">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
              <DollarSign className="w-6 h-6" />
            </div>
            <span className="text-xs bg-white/20 px-2 py-1 rounded-full">MRR</span>
          </div>
          <p className="text-3xl font-bold">{formatCurrency(stats.receitaRecorrente)}</p>
          <p className="text-sm opacity-90 mt-1">Receita Recorrente Mensal</p>
          {stats.crescimento > 0 && (
            <div className="mt-4 flex items-center gap-2 text-sm">
              <ArrowUp className="w-4 h-4" />
              <span>+{stats.crescimento}% vs período anterior</span>
            </div>
          )}
        </div>

        <div className="group bg-white rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-green-600 rounded-xl flex items-center justify-center shadow-lg shadow-green-500/20 group-hover:scale-110 transition-transform">
              <Users className="w-6 h-6 text-white" />
            </div>
            <Award className="w-5 h-5 text-amber-400" />
          </div>
          <p className="text-3xl font-bold text-gray-900">{stats.clientesAtivos}</p>
          <p className="text-gray-600 text-sm mt-1">Clientes Ativos</p>
          {stats.clientesNovos > 0 && (
            <div className="mt-3 text-xs text-green-600">
              +{stats.clientesNovos} novos este mês
            </div>
          )}
        </div>

        <div className="group bg-white rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg shadow-purple-500/20 group-hover:scale-110 transition-transform">
              <Target className="w-6 h-6 text-white" />
            </div>
            <Activity className="w-5 h-5 text-gray-400" />
          </div>
          <p className="text-3xl font-bold text-purple-600">{stats.churnRate}%</p>
          <p className="text-gray-600 text-sm mt-1">Churn Rate</p>
          <div className="mt-3 text-xs text-green-600">
            {stats.churnRate < 5 ? 'Meta: < 5% ✓' : 'Meta: < 5%'}
          </div>
        </div>

        <div className="group bg-white rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-amber-500 to-amber-600 rounded-xl flex items-center justify-center shadow-lg shadow-amber-500/20 group-hover:scale-110 transition-transform">
              <TrendingUp className="w-6 h-6 text-white" />
            </div>
            <Sparkles className="w-5 h-5 text-gray-400" />
          </div>
          <p className="text-3xl font-bold text-amber-600">{formatCurrency(stats.ltv)}</p>
          <p className="text-gray-600 text-sm mt-1">LTV (Lifetime Value)</p>
          <p className="text-xs text-gray-500 mt-2">LTV/CAC: {(stats.ltv / stats.cac).toFixed(1)}x</p>
        </div>
      </div>

      {/* Segunda linha de KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-gray-50 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">Ticket Médio</span>
            <DollarSign className="w-4 h-4 text-gray-400" />
          </div>
          <p className="text-xl font-bold text-gray-900 mt-2">{formatCurrency(stats.ticketMedio)}</p>
        </div>
        <div className="bg-gray-50 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">Conversão Trial</span>
            <Target className="w-4 h-4 text-gray-400" />
          </div>
          <p className="text-xl font-bold text-green-600 mt-2">{stats.conversaoTrial}%</p>
        </div>
        <div className="bg-gray-50 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">CAC</span>
            <Users className="w-4 h-4 text-gray-400" />
          </div>
          <p className="text-xl font-bold text-gray-900 mt-2">{formatCurrency(stats.cac)}</p>
        </div>
        <div className="bg-gray-50 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">ROIC</span>
            <TrendingUp className="w-4 h-4 text-gray-400" />
          </div>
          <p className="text-xl font-bold text-green-600 mt-2">{stats.roic}x</p>
        </div>
        <div className="bg-gray-50 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">ARR</span>
            <Calendar className="w-4 h-4 text-gray-400" />
          </div>
          <p className="text-xl font-bold text-gray-900 mt-2">{formatCurrency(stats.receitaRecorrente * 12)}</p>
        </div>
      </div>

      {/* Gráficos Principais */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Evolução de Clientes e Receita */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Crescimento de Clientes</h3>
              <p className="text-sm text-gray-500 mt-0.5">Evolução mensal de clientes e receita</p>
            </div>
            <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
              <LineChartIcon className="w-5 h-5 text-blue-600" />
            </div>
          </div>
          {dados.crescimentoMensal.length > 0 ? (
            <ResponsiveContainer width="100%" height={320}>
              <ComposedChart data={dados.crescimentoMensal}>
                <defs>
                  <linearGradient id="colorClientes" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#3B82F6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="mes" stroke="#9CA3AF" />
                <YAxis yAxisId="left" tickFormatter={(value) => value} />
                <YAxis yAxisId="right" orientation="right" tickFormatter={(value) => `R$ ${(value / 1000).toFixed(0)}k`} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#fff', borderRadius: '12px', border: '1px solid #E5E7EB' }}
                  formatter={(value, name) => {
                    if (name === 'receita') return [formatCurrency(value), 'Receita']
                    return [value, name === 'clientes' ? 'Clientes' : name]
                  }}
                />
                <Legend />
                <Area yAxisId="left" type="monotone" dataKey="clientes" stroke="#3B82F6" fill="url(#colorClientes)" name="Clientes" strokeWidth={2} />
                <Line yAxisId="right" type="monotone" dataKey="receita" stroke="#10B981" name="Receita" strokeWidth={2} dot={{ r: 4 }} />
              </ComposedChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-80 text-gray-500">Sem dados suficientes</div>
          )}
        </div>

        {/* Distribuição por Plano */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Distribuição por Plano</h3>
              <p className="text-sm text-gray-500 mt-0.5">Segmentação de clientes</p>
            </div>
            <div className="w-10 h-10 bg-purple-50 rounded-xl flex items-center justify-center">
              <PieChartIcon className="w-5 h-5 text-purple-600" />
            </div>
          </div>
          {dados.distribuicaoPlanos.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={dados.distribuicaoPlanos}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                    outerRadius={80}
                    dataKey="value"
                  >
                    {dados.distribuicaoPlanos.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} strokeWidth={2} stroke="#fff" />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value, name, props) => [`${value} clientes`, props.payload.name]} />
                </PieChart>
              </ResponsiveContainer>
              <div className="grid grid-cols-2 gap-3 mt-6 pt-4 border-t border-gray-100">
                {dados.distribuicaoPlanos.map((plano, index) => (
                  <div key={plano.name} className="flex justify-between items-center p-3 bg-gray-50 rounded-xl">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                      <span className="text-sm font-medium">{plano.name}</span>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-gray-900">{plano.value}</span>
                      <p className="text-xs text-gray-500">{formatCurrency(plano.valor)}/mês</p>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center h-80 text-gray-500">Nenhum plano ativo</div>
          )}
        </div>
      </div>

      {/* Receita por Plano */}
      {dados.receitaMensal.length > 0 && dados.receitaMensal.some(r => r.total > 0) && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Receita por Plano</h3>
              <p className="text-sm text-gray-500 mt-0.5">Distribuição da receita mensal</p>
            </div>
            <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center">
              <BarChart3 className="w-5 h-5 text-emerald-600" />
            </div>
          </div>
          <ResponsiveContainer width="100%" height={350}>
            <BarChart data={dados.receitaMensal}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
              <XAxis dataKey="mes" stroke="#9CA3AF" />
              <YAxis tickFormatter={(value) => `R$ ${(value / 1000).toFixed(0)}k`} />
              <Tooltip formatter={(value) => formatCurrency(value)} />
              <Legend />
              <Bar dataKey="basic" stackId="a" fill="#3B82F6" name="Basic" radius={[4, 4, 0, 0]} />
              <Bar dataKey="pro" stackId="a" fill="#8B5CF6" name="Pro" radius={[4, 4, 0, 0]} />
              <Bar dataKey="enterprise" stackId="a" fill="#F59E0B" name="Enterprise" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Previsão e Renovações */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl p-6 border border-blue-100">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Previsão de Crescimento</h3>
              <p className="text-sm text-gray-600">Projeção para os próximos meses</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            {dados.previsao.map((item, index) => (
              <div key={index} className="bg-white rounded-xl p-4 shadow-sm">
                <p className="font-semibold text-gray-900 mb-2">{item.mes}</p>
                <div className="space-y-2">
                  <div>
                    <p className="text-xs text-gray-500">Clientes</p>
                    <p className="text-lg font-bold">{formatNumber(item.clientes)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Receita</p>
                    <p className="text-lg font-bold text-green-600">{formatCurrency(item.receita)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Crescimento</p>
                    <p className="text-sm text-blue-600">+{item.crescimento}%</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-gradient-to-br from-emerald-50 to-teal-50 rounded-2xl p-6 border border-emerald-100">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <Calendar className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Renovações Previstas</h3>
              <p className="text-sm text-gray-600">Próximas renovações de contratos</p>
            </div>
          </div>
          <div className="space-y-3">
            {dados.renovacoes.length > 0 ? (
              dados.renovacoes.map((item, index) => (
                <div key={index} className="bg-white rounded-xl p-4 flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-gray-900">{item.mes}</p>
                    <p className="text-sm text-gray-500">{item.quantidade} contratos</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-emerald-600">{formatCurrency(item.valorTotal)}</p>
                    <p className="text-sm text-gray-500">Taxa: {item.taxa}%</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="bg-white rounded-xl p-8 text-center text-gray-500">
                <Calendar className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                <p>Nenhuma renovação prevista para os próximos meses</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Top Clientes */}
      {dados.topClientes.length > 0 && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-6 border-b border-gray-100">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Top Clientes</h3>
                <p className="text-sm text-gray-500 mt-0.5">Clientes com maior ticket mensal</p>
              </div>
              <Crown className="w-5 h-5 text-amber-400" />
            </div>
          </div>
          <div className="divide-y divide-gray-100">
            {dados.topClientes.map((cliente, index) => (
              <div key={cliente.id || index} className="p-5 hover:bg-gray-50 transition-all">
                <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-gradient-to-br from-amber-100 to-amber-200 rounded-xl flex items-center justify-center">
                      <Building2 className="w-6 h-6 text-amber-600" />
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900">{cliente.nome}</p>
                      <div className="flex items-center gap-3 mt-1">
                        <span className={`px-2 py-0.5 rounded-lg text-xs font-medium ${
                          cliente.plano === 'enterprise' ? 'bg-amber-100 text-amber-700' :
                          cliente.plano === 'pro' ? 'bg-purple-100 text-purple-700' :
                          cliente.plano === 'basic' ? 'bg-blue-100 text-blue-700' :
                          'bg-gray-100 text-gray-700'
                        }`}>
                          {cliente.plano?.toUpperCase() || 'TRIAL'}
                        </span>
                        {cliente.assinante_desde && (
                          <span className="text-xs text-gray-500 flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            Desde {new Date(cliente.assinante_desde).getFullYear()}
                          </span>
                        )}
                        {cliente.tenant_status && (
                          <span className={`text-xs flex items-center gap-1 ${
                            cliente.tenant_status === 'ativo' ? 'text-green-600' : 'text-red-600'
                          }`}>
                            <BadgeCheck className="w-3 h-3" />
                            {cliente.tenant_status === 'ativo' ? 'Ativo' : 'Inativo'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-gray-900">{formatCurrency(cliente.valor)}</p>
                    <p className="text-xs text-gray-500">/mês</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="px-6 py-3 bg-gray-50 border-t border-gray-100 text-sm text-gray-500">
            Total de {dados.topClientes.length} clientes no ranking
          </div>
        </div>
      )}
    </div>
  )
}
