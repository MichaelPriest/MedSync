import { useState, useEffect } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import {
  Building2, Users, CreditCard, TrendingUp, DollarSign,
  Activity, AlertCircle, CheckCircle, Clock, FileText,
  ArrowUp, ArrowDown, Calendar, Download, Filter, Zap,
  UserPlus, UserCheck, UserX, Wallet, RefreshCw,
  ChevronRight, Crown, Star, Target, Award, BarChart3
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
      // Buscar todos os tenants
      const { data: tenants, error: tenantsError } = await supabase
        .from('tenants')
        .select('*')
        .order('created_at', { ascending: false })

      if (tenantsError) throw tenantsError

      // Buscar assinaturas
      const { data: assinaturas, error: assinaturasError } = await supabase
        .from('assinaturas')
        .select('*')

      if (assinaturasError) console.error('Erro ao buscar assinaturas:', assinaturasError)

      // Calcular estatísticas dos tenants
      const tenantsAtivos = tenants?.filter(t => t.status === 'ativo') || []
      const tenantsInativos = tenants?.filter(t => t.status === 'inativo') || []
      const tenantsTrial = tenants?.filter(t => t.plano === 'trial' || !t.plano) || []
      const assinaturasAtivas = assinaturas?.filter(a => a.status === 'ativa') || []

      // Distribuição por plano
      const planosDist = { trial: 0, basic: 0, pro: 0, enterprise: 0 }
      tenants?.forEach(tenant => {
        const plano = (tenant.plano || 'trial').toLowerCase()
        if (planosDist[plano] !== undefined) planosDist[plano]++
      })
      setPlanosStats(planosDist)

      // Dados para gráfico de distribuição
      const planosChartData = Object.keys(planosDist)
        .filter(plano => planosDist[plano] > 0)
        .map(plano => ({
          name: plano === 'trial' ? 'Trial' : plano.charAt(0).toUpperCase() + plano.slice(1),
          value: planosDist[plano]
        }))
      setDistribuicaoPlanos(planosChartData)

      // Calcular faturamento potencial (baseado nos planos ativos)
      const valoresPlanos = { basic: 297, pro: 597, enterprise: 1997, trial: 0 }
      const faturamentoPotencial = tenantsAtivos.reduce((total, tenant) => {
        const plano = (tenant.plano || 'trial').toLowerCase()
        return total + (valoresPlanos[plano] || 0)
      }, 0)

      // Dados de crescimento mensal (últimos 6 ou 12 meses)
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

      // Calcular crescimento percentual
      const ultimosMeses = meses.slice(-3)
      const somaUltimos = ultimosMeses.reduce((sum, m) => sum + m.novosTenants, 0)
      const mesesAnteriores = meses.slice(0, 3)
      const somaAnteriores = mesesAnteriores.reduce((sum, m) => sum + m.novosTenants, 0)
      const crescimentoPercentual = somaAnteriores > 0 
        ? ((somaUltimos - somaAnteriores) / somaAnteriores) * 100 
        : 0

      // Projeção para próximos 3 meses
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

      // Atualizar stats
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

      // Últimos 5 tenants cadastrados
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
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard SaaS</h1>
          <p className="text-gray-600 mt-1">Métricas de crescimento e gestão de clientes</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={selectedPeriod}
            onChange={(e) => setSelectedPeriod(e.target.value)}
            className="px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="6months">Últimos 6 meses</option>
            <option value="12months">Últimos 12 meses</option>
          </select>
          <button 
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            Atualizar
          </button>
        </div>
      </div>

      {/* Cards Principais */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl p-6 text-white">
          <div className="flex items-center justify-between mb-3">
            <Building2 className="w-8 h-8 opacity-80" />
            <TrendingUp className={`w-5 h-5 ${stats.crescimentoPercentual >= 0 ? 'text-green-300' : 'text-red-300'}`} />
          </div>
          <p className="text-3xl font-bold">{formatNumber(stats.totalTenants)}</p>
          <p className="text-sm opacity-90 mt-1">Total de Clientes</p>
          <div className="mt-3 flex items-center gap-1 text-xs">
            <span className={stats.crescimentoPercentual >= 0 ? 'text-green-300' : 'text-red-300'}>
              {stats.crescimentoPercentual >= 0 ? '+' : ''}{stats.crescimentoPercentual}%
            </span>
            <span className="opacity-75">vs período anterior</span>
          </div>
        </div>

        <div className="bg-white rounded-xl p-6 shadow-sm border hover:shadow-md transition">
          <div className="flex items-center justify-between mb-3">
            <Users className="w-8 h-8 text-green-600" />
            <Activity className="w-5 h-5 text-gray-400" />
          </div>
          <p className="text-2xl font-bold text-gray-900">{formatNumber(stats.tenantsAtivos)}</p>
          <p className="text-gray-600 text-sm mt-1">Clientes Ativos</p>
          <div className="mt-3 flex items-center gap-2 text-xs">
            <span className="text-green-600 bg-green-50 px-2 py-1 rounded">
              {Math.round((stats.tenantsAtivos / stats.totalTenants) * 100)}% do total
            </span>
            <span className="text-gray-500">{stats.tenantsTrial} em trial</span>
          </div>
        </div>

        <div className="bg-white rounded-xl p-6 shadow-sm border hover:shadow-md transition">
          <div className="flex items-center justify-between mb-3">
            <DollarSign className="w-8 h-8 text-purple-600" />
            <Crown className="w-5 h-5 text-yellow-500" />
          </div>
          <p className="text-2xl font-bold text-gray-900">{formatCurrency(stats.faturamentoPotencial)}</p>
          <p className="text-gray-600 text-sm mt-1">Receita Potencial Mensal</p>
          <div className="mt-3 text-xs text-blue-600">
            {stats.assinaturasAtivas} assinaturas ativas
          </div>
        </div>

        <div className="bg-white rounded-xl p-6 shadow-sm border hover:shadow-md transition">
          <div className="flex items-center justify-between mb-3">
            <Target className="w-8 h-8 text-yellow-600" />
            <Award className="w-5 h-5 text-gray-400" />
          </div>
          <p className="text-2xl font-bold text-gray-900">
            {Math.round((stats.tenantsAtivos / stats.totalTenants) * 100)}%
          </p>
          <p className="text-gray-600 text-sm mt-1">Taxa de Conversão</p>
          <div className="mt-3 text-xs text-green-600">
            {stats.tenantsAtivos} de {stats.totalTenants} ativos
          </div>
        </div>
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Crescimento de Clientes */}
        <div className="bg-white rounded-xl p-6 shadow-sm border">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Crescimento de Clientes</h3>
            <BarChart3 className="w-5 h-5 text-gray-400" />
          </div>
          {crescimentoMensal.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={crescimentoMensal}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="mes" />
                <YAxis />
                <Tooltip />
                <Area 
                  type="monotone" 
                  dataKey="novosTenants" 
                  stroke="#3B82F6" 
                  fill="#93C5FD" 
                  name="Novos Clientes"
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-72 text-gray-500">Sem dados suficientes</div>
          )}
        </div>

        {/* Distribuição por Plano */}
        <div className="bg-white rounded-xl p-6 shadow-sm border">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Distribuição por Plano</h3>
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
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="grid grid-cols-2 gap-3 mt-4 pt-4 border-t">
                <div className="flex justify-between items-center p-2 bg-gray-50 rounded">
                  <span className="text-gray-600">Trial:</span>
                  <span className="font-bold text-gray-900">{planosStats.trial}</span>
                </div>
                <div className="flex justify-between items-center p-2 bg-gray-50 rounded">
                  <span className="text-gray-600">Basic:</span>
                  <span className="font-bold text-gray-900">{planosStats.basic}</span>
                </div>
                <div className="flex justify-between items-center p-2 bg-gray-50 rounded">
                  <span className="text-gray-600">Pro:</span>
                  <span className="font-bold text-gray-900">{planosStats.pro}</span>
                </div>
                <div className="flex justify-between items-center p-2 bg-gray-50 rounded">
                  <span className="text-gray-600">Enterprise:</span>
                  <span className="font-bold text-gray-900">{planosStats.enterprise}</span>
                </div>
              </div>
            </>
          ) : (
            <div className="text-center py-12 text-gray-500">Nenhum plano cadastrado</div>
          )}
        </div>
      </div>

      {/* Projeção de Crescimento */}
      <div className="bg-white rounded-xl p-6 shadow-sm border">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Projeção para Próximos Meses</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {projecaoMensal.map((item, index) => (
            <div key={index} className="p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg border border-blue-100">
              <div className="flex justify-between items-center mb-3">
                <span className="font-semibold text-gray-900">{item.mes}</span>
                <TrendingUp className="w-4 h-4 text-blue-500" />
              </div>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Clientes:</span>
                  <span className="font-bold text-gray-900">{formatNumber(item.clientes)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Receita:</span>
                  <span className="font-bold text-green-600">{formatCurrency(item.receita)}</span>
                </div>
                <div className="mt-2 pt-2 border-t border-blue-200">
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-gray-500">Crescimento:</span>
                    <span className="text-xs text-green-600">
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
      <div className="bg-white rounded-xl shadow-sm border">
        <div className="p-6 border-b">
          <h3 className="text-lg font-semibold text-gray-900">Últimos Clientes Cadastrados</h3>
        </div>
        <div className="divide-y">
          {ultimosTenants.length > 0 ? (
            ultimosTenants.map((tenant) => (
              <div key={tenant.id} className="p-4 hover:bg-gray-50 transition">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-gray-900">{tenant.nome}</p>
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
                    <p className="text-sm text-gray-500 mt-1">{tenant.email_administrativo || 'Sem email'}</p>
                    {tenant.cnpj && (
                      <p className="text-xs text-gray-400 mt-1">CNPJ: {tenant.cnpj}</p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-gray-500">
                      {new Date(tenant.created_at || tenant.data_criacao).toLocaleDateString('pt-BR')}
                    </p>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="p-8 text-center text-gray-500">Nenhum cliente cadastrado ainda</div>
          )}
        </div>
      </div>
    </div>
  )
}