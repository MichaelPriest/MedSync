import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase/client'
import { 
  CreditCard, Calendar, DollarSign, AlertCircle, CheckCircle, Clock, 
  Search, Filter, Plus, Edit, Trash2, MoreVertical, Eye,
  RefreshCw, Download, X, Check, Ban, Zap, Crown, Building2,
  TrendingUp, Target, Award, Sparkles, Shield, LayoutGrid,
  ArrowUp, ArrowDown, Wallet, Save
} from 'lucide-react'

export default function AdminAssinaturas() {
  const [assinaturas, setAssinaturas] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterPlano, setFilterPlano] = useState('todos')
  const [filterStatus, setFilterStatus] = useState('todos')
  const [showModal, setShowModal] = useState(false)
  const [selectedAssinatura, setSelectedAssinatura] = useState(null)
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState({
    tenant_id: '',
    plano: 'basic',
    valor: 297,
    status: 'ativa',
    data_inicio: new Date().toISOString().split('T')[0],
    data_fim: new Date(new Date().setMonth(new Date().getMonth() + 1)).toISOString().split('T')[0]
  })
  const [tenants, setTenants] = useState([])

  useEffect(() => {
    carregarAssinaturas()
    carregarTenants()
  }, [])

  const carregarAssinaturas = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('assinaturas')
        .select(`
          *,
          tenants!inner(id, nome, email_administrativo, status, plano)
        `)
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Erro detalhado:', error)
        const { data: assinaturasOnly } = await supabase
          .from('assinaturas')
          .select('*')
          .order('created_at', { ascending: false })
        
        setAssinaturas(assinaturasOnly || [])
      } else {
        setAssinaturas(data || [])
      }
    } catch (error) {
      console.error('Erro ao carregar assinaturas:', error)
    } finally {
      setLoading(false)
    }
  }

  const carregarTenants = async () => {
    try {
      const { data, error } = await supabase
        .from('tenants')
        .select('id, nome, email_administrativo, status, plano')
        .eq('status', 'ativo')
        .order('nome', { ascending: true })

      if (error) {
        const { data: allTenants } = await supabase
          .from('tenants')
          .select('id, nome, email_administrativo, status, plano')
          .order('nome', { ascending: true })
        
        setTenants(allTenants || [])
      } else {
        setTenants(data || [])
      }
    } catch (error) {
      console.error('Erro ao carregar tenants:', error)
    }
  }

  const getStatusAssinatura = (dataFim, status) => {
    if (status !== 'ativa') return status
    if (!dataFim) return 'ativa'
    
    const hoje = new Date()
    const fim = new Date(dataFim)
    const diasRestantes = Math.ceil((fim - hoje) / (1000 * 60 * 60 * 24))
    
    if (diasRestantes < 0) return 'vencida'
    if (diasRestantes < 7) return 'vencendo'
    return 'ativa'
  }

  const getStatusColor = (status) => {
    switch(status) {
      case 'ativa': return 'bg-green-100 text-green-700 border-green-200'
      case 'vencendo': return 'bg-yellow-100 text-yellow-700 border-yellow-200'
      case 'vencida': return 'bg-red-100 text-red-700 border-red-200'
      case 'cancelada': return 'bg-gray-100 text-gray-700 border-gray-200'
      default: return 'bg-gray-100 text-gray-700 border-gray-200'
    }
  }

  const getStatusIcon = (status) => {
    switch(status) {
      case 'ativa': return <CheckCircle className="w-3 h-3" />
      case 'vencendo': return <Clock className="w-3 h-3" />
      case 'vencida': return <AlertCircle className="w-3 h-3" />
      case 'cancelada': return <X className="w-3 h-3" />
      default: return <AlertCircle className="w-3 h-3" />
    }
  }

  const handleSalvar = async () => {
    setSaving(true)
    try {
      if (!formData.tenant_id && !selectedAssinatura) {
        alert('Selecione um cliente')
        setSaving(false)
        return
      }

      if (!formData.plano) {
        alert('Selecione um plano')
        setSaving(false)
        return
      }

      const dadosParaSalvar = {
        plano: formData.plano,
        valor: formData.valor,
        status: formData.status,
        data_inicio: formData.data_inicio,
        data_fim: formData.data_fim,
        updated_at: new Date().toISOString()
      }

      if (!selectedAssinatura) {
        dadosParaSalvar.tenant_id = formData.tenant_id
        dadosParaSalvar.created_at = new Date().toISOString()
      }

      let result
      if (selectedAssinatura) {
        result = await supabase
          .from('assinaturas')
          .update(dadosParaSalvar)
          .eq('id', selectedAssinatura.id)
      } else {
        result = await supabase
          .from('assinaturas')
          .insert([dadosParaSalvar])
      }

      if (result.error) {
        console.error('Erro do Supabase:', result.error)
        alert(`Erro ao salvar: ${result.error.message}`)
      } else {
        setShowModal(false)
        setSelectedAssinatura(null)
        resetForm()
        carregarAssinaturas()
        alert(selectedAssinatura ? 'Assinatura atualizada com sucesso!' : 'Assinatura criada com sucesso!')
      }
    } catch (error) {
      console.error('Erro ao salvar assinatura:', error)
      alert('Erro ao salvar assinatura. Verifique os dados e tente novamente.')
    } finally {
      setSaving(false)
    }
  }

  const handleRenovar = async (assinatura) => {
    const novaDataFim = new Date(assinatura.data_fim)
    novaDataFim.setMonth(novaDataFim.getMonth() + 1)
    
    const { error } = await supabase
      .from('assinaturas')
      .update({
        data_fim: novaDataFim.toISOString().split('T')[0],
        status: 'ativa',
        updated_at: new Date().toISOString()
      })
      .eq('id', assinatura.id)
    
    if (!error) {
      carregarAssinaturas()
      alert('Assinatura renovada com sucesso!')
    } else {
      alert('Erro ao renovar assinatura')
    }
  }

  const handleCancelar = async (assinatura) => {
    if (confirm(`Deseja cancelar a assinatura de ${assinatura.tenants?.nome || assinatura.tenant_id}?`)) {
      const { error } = await supabase
        .from('assinaturas')
        .update({
          status: 'cancelada',
          updated_at: new Date().toISOString()
        })
        .eq('id', assinatura.id)
      
      if (!error) {
        carregarAssinaturas()
        alert('Assinatura cancelada com sucesso!')
      } else {
        alert('Erro ao cancelar assinatura')
      }
    }
  }

  const resetForm = () => {
    setFormData({
      tenant_id: '',
      plano: 'basic',
      valor: 297,
      status: 'ativa',
      data_inicio: new Date().toISOString().split('T')[0],
      data_fim: new Date(new Date().setMonth(new Date().getMonth() + 1)).toISOString().split('T')[0]
    })
  }

  const editarAssinatura = (assinatura) => {
    console.log('Editando assinatura:', assinatura)
    setSelectedAssinatura(assinatura)
    setFormData({
      tenant_id: assinatura.tenant_id,
      plano: assinatura.plano || 'basic',
      valor: assinatura.valor || valoresPlanos[assinatura.plano] || 297,
      status: assinatura.status || 'ativa',
      data_inicio: assinatura.data_inicio || new Date().toISOString().split('T')[0],
      data_fim: assinatura.data_fim || new Date(new Date().setMonth(new Date().getMonth() + 1)).toISOString().split('T')[0]
    })
    setShowModal(true)
  }

  const valoresPlanos = {
    basic: 297,
    pro: 597,
    enterprise: 1997
  }

  const handlePlanoChange = (plano) => {
    setFormData({
      ...formData,
      plano: plano,
      valor: valoresPlanos[plano]
    })
  }

  const assinaturasFiltradas = assinaturas.filter(assinatura => {
    const tenantNome = assinatura.tenants?.nome || ''
    const tenantEmail = assinatura.tenants?.email_administrativo || ''
    
    const matchSearch = searchTerm === '' || 
      tenantNome.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tenantEmail.toLowerCase().includes(searchTerm.toLowerCase())
    
    const matchPlano = filterPlano === 'todos' || assinatura.plano === filterPlano
    const matchStatus = filterStatus === 'todos' || getStatusAssinatura(assinatura.data_fim, assinatura.status) === filterStatus
    
    return matchSearch && matchPlano && matchStatus
  })

  const stats = {
    total: assinaturas.length,
    ativas: assinaturas.filter(a => getStatusAssinatura(a.data_fim, a.status) === 'ativa').length,
    vencendo: assinaturas.filter(a => getStatusAssinatura(a.data_fim, a.status) === 'vencendo').length,
    vencidas: assinaturas.filter(a => getStatusAssinatura(a.data_fim, a.status) === 'vencida').length,
    canceladas: assinaturas.filter(a => a.status === 'cancelada').length,
    receitaMensal: assinaturas
      .filter(a => getStatusAssinatura(a.data_fim, a.status) === 'ativa')
      .reduce((sum, a) => sum + (a.valor || 0), 0)
  }

  return (
    <div className="space-y-8">
      {/* Header com gradiente */}
      <div className="bg-gradient-to-r from-purple-600 to-indigo-600 rounded-2xl p-6 text-white">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <LayoutGrid className="w-6 h-6" />
              <span className="text-sm font-medium text-purple-200">Gestão de Assinaturas</span>
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold">Assinaturas</h1>
            <p className="text-purple-100 mt-1">Gerencie todas as assinaturas dos clientes</p>
          </div>
          <button
            onClick={() => {
              setSelectedAssinatura(null)
              resetForm()
              setShowModal(true)
            }}
            className="flex items-center gap-2 px-4 py-2 bg-white text-purple-600 rounded-xl hover:bg-purple-50 transition font-medium shadow-lg"
          >
            <Plus className="w-4 h-4" />
            Nova Assinatura
          </button>
        </div>
      </div>

      {/* Cards de Estatísticas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
        <div className="group bg-white rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg shadow-purple-500/20 group-hover:scale-110 transition-transform">
              <CreditCard className="w-6 h-6 text-white" />
            </div>
            <TrendingUp className="w-5 h-5 text-gray-400" />
          </div>
          <p className="text-3xl font-bold text-gray-900">{stats.total}</p>
          <p className="text-gray-600 text-sm mt-1">Total de Assinaturas</p>
        </div>

        <div className="group bg-white rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-green-600 rounded-xl flex items-center justify-center shadow-lg shadow-green-500/20 group-hover:scale-110 transition-transform">
              <CheckCircle className="w-6 h-6 text-white" />
            </div>
          </div>
          <p className="text-3xl font-bold text-green-600">{stats.ativas}</p>
          <p className="text-gray-600 text-sm mt-1">Ativas</p>
          <div className="mt-2 flex items-center gap-2">
            <div className="flex-1 bg-gray-200 rounded-full h-1.5">
              <div className="bg-green-500 h-1.5 rounded-full" style={{ width: `${(stats.ativas / stats.total) * 100}%` }} />
            </div>
            <span className="text-xs font-medium text-gray-600">
              {Math.round((stats.ativas / stats.total) * 100)}%
            </span>
          </div>
        </div>

        <div className="group bg-white rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-yellow-500 to-yellow-600 rounded-xl flex items-center justify-center shadow-lg shadow-yellow-500/20 group-hover:scale-110 transition-transform">
              <Clock className="w-6 h-6 text-white" />
            </div>
          </div>
          <p className="text-3xl font-bold text-yellow-600">{stats.vencendo}</p>
          <p className="text-gray-600 text-sm mt-1">Vencendo (7 dias)</p>
        </div>

        <div className="group bg-white rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-red-500 to-red-600 rounded-xl flex items-center justify-center shadow-lg shadow-red-500/20 group-hover:scale-110 transition-transform">
              <AlertCircle className="w-6 h-6 text-white" />
            </div>
          </div>
          <p className="text-3xl font-bold text-red-600">{stats.vencidas}</p>
          <p className="text-gray-600 text-sm mt-1">Vencidas</p>
        </div>

        <div className="group bg-white rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-500/20 group-hover:scale-110 transition-transform">
              <DollarSign className="w-6 h-6 text-white" />
            </div>
            <Wallet className="w-5 h-5 text-amber-400" />
          </div>
          <p className="text-2xl font-bold text-emerald-600">
            R$ {stats.receitaMensal.toLocaleString()}
          </p>
          <p className="text-gray-600 text-sm mt-1">Receita Mensal</p>
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar por cliente ou email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
            />
          </div>
          <select
            value={filterPlano}
            onChange={(e) => setFilterPlano(e.target.value)}
            className="px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white"
          >
            <option value="todos">Todos os planos</option>
            <option value="basic">Basic - R$ 297</option>
            <option value="pro">Pro - R$ 597</option>
            <option value="enterprise">Enterprise</option>
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white"
          >
            <option value="todos">Todos os status</option>
            <option value="ativa">Ativa</option>
            <option value="vencendo">Vencendo</option>
            <option value="vencida">Vencida</option>
            <option value="cancelada">Cancelada</option>
          </select>
          <button
            onClick={carregarAssinaturas}
            className="flex items-center gap-2 px-4 py-2.5 bg-purple-600 text-white rounded-xl hover:bg-purple-700 transition font-medium"
          >
            <RefreshCw className="w-4 h-4" />
            Atualizar
          </button>
        </div>
      </div>

      {/* Tabela de Assinaturas */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left py-4 px-6 text-sm font-semibold text-gray-600">Cliente</th>
                <th className="text-left py-4 px-6 text-sm font-semibold text-gray-600">Plano</th>
                <th className="text-left py-4 px-6 text-sm font-semibold text-gray-600">Valor</th>
                <th className="text-left py-4 px-6 text-sm font-semibold text-gray-600">Período</th>
                <th className="text-left py-4 px-6 text-sm font-semibold text-gray-600">Status</th>
                <th className="text-left py-4 px-6 text-sm font-semibold text-gray-600">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan="6" className="py-16 text-center text-gray-500">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-purple-600 mx-auto mb-3"></div>
                    Carregando assinaturas...
                  </td>
                </tr>
              ) : assinaturasFiltradas.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-16 text-center">
                    <CreditCard className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                    <p className="text-gray-500">Nenhuma assinatura encontrada</p>
                    <p className="text-sm text-gray-400 mt-1">Tente ajustar os filtros ou criar uma nova assinatura</p>
                  </td>
                </tr>
              ) : (
                assinaturasFiltradas.map((assinatura) => {
                  const statusAssinatura = getStatusAssinatura(assinatura.data_fim, assinatura.status)
                  const diasRestantes = Math.ceil((new Date(assinatura.data_fim) - new Date()) / (1000 * 60 * 60 * 24))
                  
                  return (
                    <tr key={assinatura.id} className="hover:bg-gray-50 transition-all duration-200">
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-gradient-to-br from-purple-100 to-purple-200 rounded-xl flex items-center justify-center">
                            <Building2 className="w-5 h-5 text-purple-600" />
                          </div>
                          <div>
                            <p className="font-semibold text-gray-900">
                              {assinatura.tenants?.nome || `Cliente ${assinatura.tenant_id?.slice(0, 8)}`}
                            </p>
                            <p className="text-xs text-gray-500">
                              {assinatura.tenants?.email_administrativo || 'Sem email'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium border ${
                          assinatura.plano === 'pro' ? 'bg-purple-100 text-purple-700 border-purple-200' :
                          assinatura.plano === 'enterprise' ? 'bg-amber-100 text-amber-700 border-amber-200' :
                          'bg-blue-100 text-blue-700 border-blue-200'
                        }`}>
                          {assinatura.plano === 'pro' && <Zap className="w-3 h-3" />}
                          {assinatura.plano === 'enterprise' && <Crown className="w-3 h-3" />}
                          {assinatura.plano === 'basic' && <CreditCard className="w-3 h-3" />}
                          {assinatura.plano?.toUpperCase() || 'BASIC'}
                        </span>
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-1">
                          <DollarSign className="w-4 h-4 text-gray-400" />
                          <span className="font-bold text-gray-900">R$ {assinatura.valor}</span>
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5">/mês</p>
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-1 text-xs text-gray-600">
                            <Calendar className="w-3 h-3 text-gray-400" />
                            Início: {new Date(assinatura.data_inicio).toLocaleDateString()}
                          </div>
                          <div className="flex items-center gap-1 text-xs text-gray-600">
                            <Calendar className="w-3 h-3 text-gray-400" />
                            Fim: {new Date(assinatura.data_fim).toLocaleDateString()}
                          </div>
                          {statusAssinatura === 'vencendo' && (
                            <div className="flex items-center gap-1 text-xs text-yellow-600 mt-1">
                              <Clock className="w-3 h-3" />
                              {diasRestantes} dias restantes
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium border ${getStatusColor(statusAssinatura)}`}>
                          {getStatusIcon(statusAssinatura)}
                          {statusAssinatura}
                        </span>
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-2">
                          {statusAssinatura !== 'cancelada' && statusAssinatura !== 'vencida' && (
                            <button
                              onClick={() => handleRenovar(assinatura)}
                              className="flex items-center gap-1 px-3 py-1.5 text-green-700 bg-green-50 hover:bg-green-100 rounded-lg transition text-sm font-medium"
                            >
                              <RefreshCw className="w-3 h-3" />
                              Renovar
                            </button>
                          )}
                          <button
                            onClick={() => editarAssinatura(assinatura)}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition"
                            title="Editar"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          {statusAssinatura !== 'cancelada' && statusAssinatura !== 'vencida' && (
                            <button
                              onClick={() => handleCancelar(assinatura)}
                              className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
                              title="Cancelar"
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
        
        {assinaturasFiltradas.length > 0 && (
          <div className="px-6 py-4 border-t border-gray-100 bg-gray-50">
            <p className="text-sm text-gray-600">
              Mostrando {assinaturasFiltradas.length} de {assinaturas.length} assinaturas
            </p>
          </div>
        )}
      </div>

      {/* Modal de Nova/Editar Assinatura */}
      {showModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4 pt-20 pb-20">
            <div className="fixed inset-0 bg-gray-900/75 backdrop-blur-sm" onClick={() => setShowModal(false)}></div>
            <div className="relative bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in fade-in zoom-in duration-200">
              <div className="flex justify-between items-center mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center">
                    <CreditCard className="w-5 h-5 text-white" />
                  </div>
                  <h3 className="text-xl font-bold text-gray-900">
                    {selectedAssinatura ? 'Editar Assinatura' : 'Nova Assinatura'}
                  </h3>
                </div>
                <button onClick={() => setShowModal(false)} className="p-2 hover:bg-gray-100 rounded-xl transition">
                  <X className="w-5 h-5 text-gray-500" />
                </button>
              </div>

              <div className="space-y-4">
                {!selectedAssinatura && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Cliente *</label>
                    <select
                      value={formData.tenant_id}
                      onChange={(e) => setFormData({ ...formData, tenant_id: e.target.value })}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white"
                      required
                    >
                      <option value="">Selecione um cliente</option>
                      {tenants.map(tenant => (
                        <option key={tenant.id} value={tenant.id}>
                          {tenant.nome} - {tenant.email_administrativo}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Plano</label>
                  <div className="grid grid-cols-3 gap-3">
                    <button
                      type="button"
                      onClick={() => handlePlanoChange('basic')}
                      className={`p-3 rounded-xl text-center transition-all duration-200 ${
                        formData.plano === 'basic' 
                          ? 'bg-blue-50 border-2 border-blue-500 shadow-md' 
                          : 'bg-gray-50 border border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      <CreditCard className={`w-6 h-6 mx-auto mb-1 ${formData.plano === 'basic' ? 'text-blue-600' : 'text-gray-500'}`} />
                      <span className={`text-sm font-medium ${formData.plano === 'basic' ? 'text-blue-700' : 'text-gray-700'}`}>Basic</span>
                      <p className="text-xs text-gray-500">R$ 297</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePlanoChange('pro')}
                      className={`p-3 rounded-xl text-center transition-all duration-200 ${
                        formData.plano === 'pro' 
                          ? 'bg-purple-50 border-2 border-purple-500 shadow-md' 
                          : 'bg-gray-50 border border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      <Zap className={`w-6 h-6 mx-auto mb-1 ${formData.plano === 'pro' ? 'text-purple-600' : 'text-gray-500'}`} />
                      <span className={`text-sm font-medium ${formData.plano === 'pro' ? 'text-purple-700' : 'text-gray-700'}`}>Pro</span>
                      <p className="text-xs text-gray-500">R$ 597</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePlanoChange('enterprise')}
                      className={`p-3 rounded-xl text-center transition-all duration-200 ${
                        formData.plano === 'enterprise' 
                          ? 'bg-amber-50 border-2 border-amber-500 shadow-md' 
                          : 'bg-gray-50 border border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      <Crown className={`w-6 h-6 mx-auto mb-1 ${formData.plano === 'enterprise' ? 'text-amber-600' : 'text-gray-500'}`} />
                      <span className={`text-sm font-medium ${formData.plano === 'enterprise' ? 'text-amber-700' : 'text-gray-700'}`}>Enterprise</span>
                      <p className="text-xs text-gray-500">Sob consulta</p>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white"
                  >
                    <option value="ativa">Ativa</option>
                    <option value="cancelada">Cancelada</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Data Início</label>
                    <input
                      type="date"
                      value={formData.data_inicio}
                      onChange={(e) => setFormData({ ...formData, data_inicio: e.target.value })}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Data Fim</label>
                    <input
                      type="date"
                      value={formData.data_fim}
                      onChange={(e) => setFormData({ ...formData, data_fim: e.target.value })}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                </div>

                {formData.plano === 'enterprise' && (
                  <div className="p-3 bg-amber-50 rounded-xl border border-amber-200">
                    <p className="text-xs text-amber-700 flex items-center gap-1">
                      <Crown className="w-3 h-3" />
                      Plano Enterprise: valor sob consulta
                    </p>
                  </div>
                )}
              </div>

              <div className="flex gap-3 mt-6 pt-4 border-t border-gray-100">
                <button
                  onClick={handleSalvar}
                  disabled={saving}
                  className="flex-1 bg-gradient-to-r from-purple-600 to-indigo-600 text-white py-2.5 rounded-xl hover:from-purple-700 hover:to-indigo-700 transition font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {saving ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Salvando...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      {selectedAssinatura ? 'Atualizar Assinatura' : 'Criar Assinatura'}
                    </>
                  )}
                </button>
                <button
                  onClick={() => setShowModal(false)}
                  className="flex-1 border border-gray-200 py-2.5 rounded-xl hover:bg-gray-50 transition font-medium"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
