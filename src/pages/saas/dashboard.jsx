import { useState, useEffect } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import {
  Building2, Users, CreditCard, TrendingUp, DollarSign,
  Activity, AlertCircle, CheckCircle, Clock, FileText,
  ArrowUp, ArrowDown, Calendar, Download, Filter, Zap,
  UserPlus, UserCheck, UserX, Wallet, RefreshCw,
  ChevronRight, Crown, Star, Target, Award, BarChart3,
  Sparkles, Shield, LayoutGrid, PieChart as PieChartIcon,
  LineChart as LineChartIcon
} from 'lucide-react'
import { 
  LineChart, Line, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts'

const COLORS = ['#3B82F6', '#8B5CF6', '#10B981', '#F59E0B', '#EF4444']

export default function DashboardSaaS() {
  const { profile } = useAuth()
  const { tenantAtual } = useTenant()
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [selectedPeriod, setSelectedPeriod] = useState('6months')
  
  const [stats, setStats] = useState({
    totalTenants: 0,
    tenantsAtivos: 0,
    tenantsInativos: 0,
    tenantsTrial: 0,
    totalAssinaturas: 0,
    assinaturasAtivas: 0,
    faturamentoPotencial: 0,
    crescimentoPercentual: 0
  })
  
  const [crescimentoMensal, setCrescimentoMensal] = useState([])
  const [distribuicaoPlanos, setDistribuicaoPlanos] = useState([])
  const [planosStats, setPlanosStats] = useState({
    trial: 0,
    basic: 0,
    pro: 0,
    enterprise: 0
  })
  const [ultimosTenants, setUltimosTenants] = useState([])
  const [projecaoMensal, setProjecaoMensal] = useState([])

  useEffect(() => {
    carregarDadosDashboard()
  }, [selectedPeriod])

  const carregarDadosDashboard = async () => {
    setLoading(true)
    try {
      const { data: tenants, error: tenantsError } = await supabase
        .from('tenants')
        .select('*')
        .order('created_at', { ascending: false })

      if (tenantsError) throw tenantsError

      const { data: assinaturas, error: assinaturasError } = await supabase
        .from('assinaturas')
        .select('*')

      if (assinaturasError) console.error('Erro ao buscar assinaturas:', assinaturasError)

      const tenantsAtivos = tenants?.filter(t => t.status === 'ativo') || []
      const tenantsInativos = tenants?.filter(t => t.status === 'inativo') || []
      const tenantsTrial = tenants?.filter(t => t.plano === 'trial' || !t.plano) || []
      const assinaturasAtivas = assinaturas?.filter(a => a.status === 'ativa') || []

      const planosDist = { trial: 0, basic: 0, pro: 0, enterprise: 0 }
      tenants?.forEach(tenant => {
        const plano = (tenant.plano || 'trial').toLowerCase()
        if (planosDist[plano] !== undefined) planosDist[plano]++
      })
      setPlanosStats(planosDist)

      const planosChartData = Object.keys(planosDist)
        .filter(plano => planosDist[plano] > 0)
        .map(plano => ({
          name: plano === 'trial' ? 'Trial' : plano.charAt(0).toUpperCase() + plano.slice(1),
          value: planosDist[plano]
        }))
      setDistribuicaoPlanos(planosChartData)

      const valoresPlanos = { basic: 297, pro: 597, enterprise: 1997, trial: 0 }
      const faturamentoPotencial = tenantsAtivos.reduce((total, tenant) => {
        const plano = (tenant.plano || 'trial').toLowerCase()
        return total + (valoresPlanos[plano] || 0)
      }, 0)

      const meses = []
      const hoje = new Date()
      const mesesCount = selectedPeriod === '12months' ? 12 : 6
      
      for (let i = mesesCount - 1; i >= 0; i--) {
        const data = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1)
        const nomeMes = data.toLocaleString('pt-BR', { month: 'short' })
        
        const inicioMes = new Date(data.getFullYear(), data.getMonth(), 1)
        const fimMes = new Date(data.getFullYear(), data.getMonth() + 1, 0)
        
        const { count: novosTenants } = await supabase
          .from('tenants')
          .select('*', { count: 'exact', head: true })
          .gte('created_at', inicioMes.toISOString())
          .lte('created_at', fimMes.toISOString())
        
        const acumulado = (meses[meses.length - 1]?.acumulado || 0) + (novosTenants || 0)
        
        meses.push({ 
          mes: nomeMes, 
          novosTenants: novosTenants || 0,
          acumulado: acumulado
        })
      }
      setCrescimentoMensal(meses)

      const ultimosMeses = meses.slice(-3)
      const somaUltimos = ultimosMeses.reduce((sum, m) => sum + m.novosTenants, 0)
      const mesesAnteriores = meses.slice(0, 3)
      const somaAnteriores = mesesAnteriores.reduce((sum, m) => sum + m.novosTenants, 0)
      const crescimentoPercentual = somaAnteriores > 0 
        ? ((somaUltimos - somaAnteriores) / somaAnteriores) * 100 
        : 0

      const projecao = []
      const mediaMensal = meses.slice(-3).reduce((sum, m) => sum + m.novosTenants, 0) / 3
      const totalAtual = tenants?.length || 0
      const ticketMedio = tenantsAtivos.length > 0 ? faturamentoPotencial / tenantsAtivos.length : 0
      
      for (let i = 1; i <= 3; i++) {
        const data = new Date()
        data.setMonth(data.getMonth() + i)
        const nomeMes = data.toLocaleString('pt-BR', { month: 'long' })
        const clientesProjetados = Math.round(totalAtual + (mediaMensal * i))
        const receitaProjetada = clientesProjetados * ticketMedio
        
        projecao.push({
          mes: nomeMes,
          clientes: clientesProjetados,
          receita: receitaProjetada
        })
      }
      setProjecaoMensal(projecao)

      setStats({
        totalTenants: tenants?.length || 0,
        tenantsAtivos: tenantsAtivos.length,
        tenantsInativos: tenantsInativos.length,
        tenantsTrial: tenantsTrial.length,
        totalAssinaturas: assinaturas?.length || 0,
        assinaturasAtivas: assinaturasAtivas.length,
        faturamentoPotencial,
        crescimentoPercentual: Math.round(crescimentoPercentual)
      })

      setUltimosTenants(tenants?.slice(0, 5) || [])

    } catch (error) {
      console.error('Erro ao carregar dashboard:', error)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const handleRefresh = async () => {
    setRefreshing(true)
    await carregarDadosDashboard()
  }

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value)
  }

  const formatNumber = (value) => {
    return new Intl.NumberFormat('pt-BR').format(value)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Carregando dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Header com gradiente */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl p-6 text-white">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <LayoutGrid className="w-6 h-6" />
              <span className="text-sm font-medium text-blue-200">Visão Geral</span>
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold">Dashboard SaaS</h1>
            <p className="text-blue-100 mt-1">Métricas de crescimento e gestão de clientes</p>
          </div>
          <div className="flex items-center gap-3">
            <select
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              className="px-4 py-2 bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl text-white text-sm focus:outline-none focus:ring-2 focus:ring-white/50"
            >
              <option value="6months" className="text-gray-900">Últimos 6 meses</option>
              <option value="12months" className="text-gray-900">Últimos 12 meses</option>
            </select>
            <button 
              onClick={handleRefresh}
              disabled={refreshing}
              className="flex items-center gap-2 px-4 py-2 bg-white/10 backdrop-blur-sm rounded-xl hover:bg-white/20 transition disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              Atualizar
            </button>
          </div>
        </div>
      </div>

      {/* Cards Principais */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Total Clientes */}
        <div className="group bg-white rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/20 group-hover:scale-110 transition-transform">
              <Building2 className="w-6 h-6 text-white" />
            </div>
            <div className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
              stats.crescimentoPercentual >= 0 
                ? 'bg-green-100 text-green-700' 
                : 'bg-red-100 text-red-700'
            }`}>
              {stats.crescimentoPercentual >= 0 ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
              {Math.abs(stats.crescimentoPercentual)}%
            </div>
          </div>
          <p className="text-3xl font-bold text-gray-900">{formatNumber(stats.totalTenants)}</p>
          <p className="text-gray-600 text-sm mt-1">Total de Clientes</p>
          <div className="mt-4 pt-4 border-t border-gray-100">
            <div className="flex justify-between text-xs">
              <span className="text-gray-500">vs período anterior</span>
              <span className={stats.crescimentoPercentual >= 0 ? 'text-green-600' : 'text-red-600'}>
                {stats.crescimentoPercentual >= 0 ? '+' : ''}{stats.crescimentoPercentual}%
              </span>
            </div>
          </div>
        </div>

        {/* Clientes Ativos */}
        <div className="group bg-white rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-green-600 rounded-xl flex items-center justify-center shadow-lg shadow-green-500/20 group-hover:scale-110 transition-transform">
              <Users className="w-6 h-6 text-white" />
            </div>
            <span className="text-xs text-gray-400">Ativos</span>
          </div>
          <p className="text-3xl font-bold text-gray-900">{formatNumber(stats.tenantsAtivos)}</p>
          <p className="text-gray-600 text-sm mt-1">Clientes Ativos</p>
          <div className="mt-4 flex items-center gap-2">
            <div className="flex-1 bg-gray-200 rounded-full h-1.5">
              <div 
                className="bg-green-500 h-1.5 rounded-full transition-all duration-500"
                style={{ width: `${(stats.tenantsAtivos / stats.totalTenants) * 100}%` }}
              />
            </div>
            <span className="text-xs font-medium text-gray-600">
              {Math.round((stats.tenantsAtivos / stats.totalTenants) * 100)}%
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-2">{stats.tenantsTrial} em período de trial</p>
        </div>

        {/* Receita Potencial */}
        <div className="group bg-white rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg shadow-purple-500/20 group-hover:scale-110 transition-transform">
              <DollarSign className="w-6 h-6 text-white" />
            </div>
            <Crown className="w-5 h-5 text-amber-400" />
          </div>
          <p className="text-3xl font-bold text-gray-900">{formatCurrency(stats.faturamentoPotencial)}</p>
          <p className="text-gray-600 text-sm mt-1">Receita Potencial Mensal</p>
          <div className="mt-4 flex items-center gap-2 text-xs">
            <span className="text-purple-600 bg-purple-50 px-2 py-1 rounded-full">
              {stats.assinaturasAtivas} assinaturas ativas
            </span>
          </div>
        </div>

        {/* Taxa de Conversão */}
        <div className="group bg-white rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-amber-500 to-amber-600 rounded-xl flex items-center justify-center shadow-lg shadow-amber-500/20 group-hover:scale-110 transition-transform">
              <Target className="w-6 h-6 text-white" />
            </div>
            <Award className="w-5 h-5 text-gray-400" />
          </div>
          <p className="text-3xl font-bold text-gray-900">
            {Math.round((stats.tenantsAtivos / stats.totalTenants) * 100)}%
          </p>
          <p className="text-gray-600 text-sm mt-1">Taxa de Conversão</p>
          <div className="mt-4 text-xs text-green-600">
            {stats.tenantsAtivos} de {stats.totalTenants} clientes ativos
          </div>
        </div>
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Crescimento de Clientes */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Crescimento de Clientes</h3>
              <p className="text-sm text-gray-500 mt-0.5">Novos clientes por período</p>
            </div>
            <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
              <LineChartIcon className="w-5 h-5 text-blue-600" />
            </div>
          </div>
          {crescimentoMensal.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={crescimentoMensal}>
                <defs>
                  <linearGradient id="colorNewClients" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#3B82F6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="mes" stroke="#9CA3AF" />
                <YAxis stroke="#9CA3AF" />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#fff', borderRadius: '12px', border: '1px solid #E5E7EB' }}
                  formatter={(value) => [`${value} clientes`, 'Novos']}
                />
                <Area 
                  type="monotone" 
                  dataKey="novosTenants" 
                  stroke="#3B82F6" 
                  fill="url(#colorNewClients)" 
                  name="Novos Clientes"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-72 text-gray-500">Sem dados suficientes</div>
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
          {distribuicaoPlanos.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={distribuicaoPlanos}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                    outerRadius={80}
                    dataKey="value"
                  >
                    {distribuicaoPlanos.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} strokeWidth={2} stroke="#fff" />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#fff', borderRadius: '12px', border: '1px solid #E5E7EB' }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="grid grid-cols-2 gap-3 mt-6 pt-4 border-t border-gray-100">
                {Object.entries(planosStats).map(([plano, count]) => (
                  count > 0 && (
                    <div key={plano} className="flex justify-between items-center p-3 bg-gray-50 rounded-xl">
                      <span className="text-sm font-medium capitalize">{plano}</span>
                      <span className="font-bold text-gray-900">{count}</span>
                    </div>
                  )
                ))}
              </div>
            </>
          ) : (
            <div className="text-center py-12 text-gray-500">Nenhum plano cadastrado</div>
          )}
        </div>
      </div>

      {/* Projeção de Crescimento */}
      <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl p-6 border border-blue-100">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/20">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Projeção para Próximos Meses</h3>
            <p className="text-sm text-gray-600">Estimativa baseada no crescimento atual</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {projecaoMensal.map((item, index) => (
            <div key={index} className="bg-white rounded-xl p-5 shadow-sm hover:shadow-md transition-all">
              <div className="flex justify-between items-center mb-4">
                <span className="font-semibold text-gray-900 capitalize">{item.mes}</span>
                <TrendingUp className="w-4 h-4 text-blue-500" />
              </div>
              <div className="space-y-3">
                <div className="flex justify-between items-center pb-2 border-b border-gray-100">
                  <span className="text-sm text-gray-600">Clientes:</span>
                  <span className="font-bold text-gray-900">{formatNumber(item.clientes)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Receita:</span>
                  <span className="font-bold text-green-600">{formatCurrency(item.receita)}</span>
                </div>
                <div className="mt-3 pt-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-gray-500">Crescimento projetado:</span>
                    <span className="text-green-600 font-medium">
                      +{Math.round((item.clientes / stats.totalTenants - 1) * 100)}%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Últimos Clientes Cadastrados */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-6 border-b border-gray-100">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Últimos Clientes Cadastrados</h3>
              <p className="text-sm text-gray-500 mt-0.5">Clientes mais recentes na plataforma</p>
            </div>
            <UserPlus className="w-5 h-5 text-gray-400" />
          </div>
        </div>
        <div className="divide-y divide-gray-100">
          {ultimosTenants.length > 0 ? (
            ultimosTenants.map((tenant) => (
              <div key={tenant.id} className="p-5 hover:bg-gray-50 transition-all">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 flex-wrap mb-2">
                      <p className="font-semibold text-gray-900">{tenant.nome}</p>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        tenant.status === 'ativo' ? 'bg-green-100 text-green-700' :
                        tenant.status === 'inativo' ? 'bg-red-100 text-red-700' :
                        'bg-yellow-100 text-yellow-700'
                      }`}>
                        {tenant.status || 'pendente'}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        tenant.plano === 'pro' ? 'bg-purple-100 text-purple-700' :
                        tenant.plano === 'enterprise' ? 'bg-indigo-100 text-indigo-700' :
                        tenant.plano === 'basic' ? 'bg-blue-100 text-blue-700' :
                        'bg-gray-100 text-gray-700'
                      }`}>
                        {tenant.plano || 'trial'}
                      </span>
                    </div>
                    <p className="text-sm text-gray-500">{tenant.email_administrativo || 'Sem email cadastrado'}</p>
                    {tenant.cnpj && (
                      <p className="text-xs text-gray-400 mt-1">CNPJ: {tenant.cnpj}</p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-gray-500 flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {new Date(tenant.created_at || tenant.data_criacao).toLocaleDateString('pt-BR')}
                    </p>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="p-12 text-center text-gray-500">
              <Building2 className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p>Nenhum cliente cadastrado ainda</p>
              <p className="text-sm mt-1">Os clientes aparecerão aqui após o cadastro</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
