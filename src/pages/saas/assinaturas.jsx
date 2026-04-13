import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase/client'
import { 
  CreditCard, Calendar, DollarSign, AlertCircle, CheckCircle, Clock, 
  Search, Filter, Plus, Edit, Trash2, MoreVertical, Eye,
  RefreshCw, Download, X, Check, Ban, Zap, Crown, Building2
} from 'lucide-react'

export default function AdminAssinaturas() {
  const [assinaturas, setAssinaturas] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterPlano, setFilterPlano] = useState('todos')
  const [filterStatus, setFilterStatus] = useState('todos')
  const [showModal, setShowModal] = useState(false)
  const [selectedAssinatura, setSelectedAssinatura] = useState(null)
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
    try {
      const { data, error } = await supabase
        .from('assinaturas')
        .select(`
          *,
          tenants!inner(id, nome, email_administrativo, status, plano)
        `)
        .order('data_fim', { ascending: true })

      if (error) {
        console.error('Erro detalhado:', error)
        // Tentar sem o join se houver erro
        const { data: assinaturasOnly } = await supabase
          .from('assinaturas')
          .select('*')
          .order('data_fim', { ascending: true })
        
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
        console.error('Erro ao carregar tenants:', error)
        // Tentar buscar sem o filtro de status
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
      case 'ativa': return 'bg-green-100 text-green-700'
      case 'vencendo': return 'bg-yellow-100 text-yellow-700'
      case 'vencida': return 'bg-red-100 text-red-700'
      case 'cancelada': return 'bg-gray-100 text-gray-700'
      default: return 'bg-gray-100 text-gray-700'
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
    try {
      if (selectedAssinatura) {
        await supabase
          .from('assinaturas')
          .update({
            plano: formData.plano,
            valor: formData.valor,
            status: formData.status,
            data_inicio: formData.data_inicio,
            data_fim: formData.data_fim,
            updated_at: new Date()
          })
          .eq('id', selectedAssinatura.id)
      } else {
        await supabase
          .from('assinaturas')
          .insert([{
            tenant_id: formData.tenant_id,
            plano: formData.plano,
            valor: formData.valor,
            status: formData.status,
            data_inicio: formData.data_inicio,
            data_fim: formData.data_fim
          }])
      }
      
      setShowModal(false)
      setSelectedAssinatura(null)
      resetForm()
      carregarAssinaturas()
    } catch (error) {
      console.error('Erro ao salvar assinatura:', error)
      alert('Erro ao salvar assinatura. Verifique os dados e tente novamente.')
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
        updated_at: new Date()
      })
      .eq('id', assinatura.id)
    
    if (!error) {
      carregarAssinaturas()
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
          updated_at: new Date()
        })
        .eq('id', assinatura.id)
      
      if (!error) {
        carregarAssinaturas()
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
    setSelectedAssinatura(assinatura)
    setFormData({
      tenant_id: assinatura.tenant_id,
      plano: assinatura.plano,
      valor: assinatura.valor,
      status: assinatura.status,
      data_inicio: assinatura.data_inicio,
      data_fim: assinatura.data_fim
    })
    setShowModal(true)
  }

  // Filtrar assinaturas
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

  // Estatísticas
  const stats = {
    total: assinaturas.length,
    ativas: assinaturas.filter(a => getStatusAssinatura(a.data_fim, a.status) === 'ativa').length,
    vencendo: assinaturas.filter(a => getStatusAssinatura(a.data_fim, a.status) === 'vencendo').length,
    vencidas: assinaturas.filter(a => getStatusAssinatura(a.data_fim, a.status) === 'vencida').length,
    receitaMensal: assinaturas
      .filter(a => getStatusAssinatura(a.data_fim, a.status) === 'ativa')
      .reduce((sum, a) => sum + (a.valor || 0), 0)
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Assinaturas</h1>
          <p className="text-gray-600 mt-1">Gerencie todas as assinaturas dos clientes</p>
        </div>
        <button
          onClick={() => {
            setSelectedAssinatura(null)
            resetForm()
            setShowModal(true)
          }}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
        >
          <Plus className="w-4 h-4" />
          Nova Assinatura
        </button>
      </div>

      {/* Cards de Estatísticas */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-xl p-4 shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm">Total</p>
              <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
            </div>
            <CreditCard className="w-8 h-8 text-blue-500" />
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm">Ativas</p>
              <p className="text-2xl font-bold text-green-600">{stats.ativas}</p>
            </div>
            <CheckCircle className="w-8 h-8 text-green-500" />
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm">Vencendo</p>
              <p className="text-2xl font-bold text-yellow-600">{stats.vencendo}</p>
            </div>
            <Clock className="w-8 h-8 text-yellow-500" />
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm">Vencidas</p>
              <p className="text-2xl font-bold text-red-600">{stats.vencidas}</p>
            </div>
            <AlertCircle className="w-8 h-8 text-red-500" />
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm">Receita Mensal</p>
              <p className="text-2xl font-bold text-purple-600">
                R$ {stats.receitaMensal.toLocaleString()}
              </p>
            </div>
            <DollarSign className="w-8 h-8 text-purple-500" />
          </div>
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-white rounded-xl p-4 shadow-sm border">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar por cliente ou email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <select
            value={filterPlano}
            onChange={(e) => setFilterPlano(e.target.value)}
            className="px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="todos">Todos os planos</option>
            <option value="basic">Basic</option>
            <option value="pro">Pro</option>
            <option value="enterprise">Enterprise</option>
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="todos">Todos os status</option>
            <option value="ativa">Ativa</option>
            <option value="vencendo">Vencendo</option>
            <option value="vencida">Vencida</option>
            <option value="cancelada">Cancelada</option>
          </select>
          <button
            onClick={carregarAssinaturas}
            className="flex items-center gap-2 px-4 py-2 border rounded-lg hover:bg-gray-50 transition"
          >
            <RefreshCw className="w-4 h-4" />
            Atualizar
          </button>
        </div>
      </div>

      {/* Tabela de Assinaturas */}
      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left py-4 px-6 text-sm font-medium text-gray-500">Cliente</th>
                <th className="text-left py-4 px-6 text-sm font-medium text-gray-500">Plano</th>
                <th className="text-left py-4 px-6 text-sm font-medium text-gray-500">Valor</th>
                <th className="text-left py-4 px-6 text-sm font-medium text-gray-500">Início</th>
                <th className="text-left py-4 px-6 text-sm font-medium text-gray-500">Fim</th>
                <th className="text-left py-4 px-6 text-sm font-medium text-gray-500">Status</th>
                <th className="text-left py-4 px-6 text-sm font-medium text-gray-500">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-gray-500">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
                    Carregando assinaturas...
                  </td>
                </tr>
              ) : assinaturasFiltradas.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-gray-500">
                    Nenhuma assinatura encontrada
                  </td>
                </tr>
              ) : (
                assinaturasFiltradas.map((assinatura) => {
                  const statusAssinatura = getStatusAssinatura(assinatura.data_fim, assinatura.status)
                  return (
                    <tr key={assinatura.id} className="hover:bg-gray-50 transition">
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-gray-400" />
                          <div>
                            <p className="font-medium text-gray-900">
                              {assinatura.tenants?.nome || 'Cliente não encontrado'}
                            </p>
                            <p className="text-sm text-gray-500">
                              {assinatura.tenants?.email_administrativo || 'Sem email'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          assinatura.plano === 'pro' ? 'bg-purple-100 text-purple-700' :
                          assinatura.plano === 'enterprise' ? 'bg-indigo-100 text-indigo-700' :
                          'bg-blue-100 text-blue-700'
                        }`}>
                          {assinatura.plano === 'pro' && <Zap className="w-3 h-3 inline mr-1" />}
                          {assinatura.plano === 'enterprise' && <Crown className="w-3 h-3 inline mr-1" />}
                          {assinatura.plano === 'basic' && <CreditCard className="w-3 h-3 inline mr-1" />}
                          {assinatura.plano?.toUpperCase() || 'BASIC'}
                        </span>
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-1">
                          <DollarSign className="w-4 h-4 text-gray-400" />
                          <span className="font-medium text-gray-900">R$ {assinatura.valor}</span>
                        </div>
                      </td>
                      <td className="py-4 px-6 text-sm text-gray-600">
                        {assinatura.data_inicio ? new Date(assinatura.data_inicio).toLocaleDateString() : '-'}
                      </td>
                      <td className="py-4 px-6 text-sm text-gray-600">
                        {assinatura.data_fim ? new Date(assinatura.data_fim).toLocaleDateString() : '-'}
                      </td>
                      <td className="py-4 px-6">
                        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(statusAssinatura)}`}>
                          {getStatusIcon(statusAssinatura)}
                          {statusAssinatura}
                        </span>
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-2">
                          {statusAssinatura !== 'cancelada' && statusAssinatura !== 'vencida' && (
                            <button
                              onClick={() => handleRenovar(assinatura)}
                              className="text-green-600 hover:text-green-700 text-sm flex items-center gap-1"
                            >
                              <RefreshCw className="w-3 h-3" />
                              Renovar
                            </button>
                          )}
                          <button
                            onClick={() => editarAssinatura(assinatura)}
                            className="text-blue-600 hover:text-blue-700 text-sm flex items-center gap-1"
                          >
                            <Edit className="w-3 h-3" />
                            Editar
                          </button>
                          {statusAssinatura !== 'cancelada' && statusAssinatura !== 'vencida' && (
                            <button
                              onClick={() => handleCancelar(assinatura)}
                              className="text-red-600 hover:text-red-700 text-sm flex items-center gap-1"
                            >
                              <Ban className="w-3 h-3" />
                              Cancelar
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
      </div>

      {/* Modal de Nova/Editar Assinatura */}
      {showModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4">
            <div className="fixed inset-0 bg-gray-500 opacity-75" onClick={() => setShowModal(false)}></div>
            <div className="relative bg-white rounded-2xl max-w-md w-full p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-bold text-gray-900">
                  {selectedAssinatura ? 'Editar Assinatura' : 'Nova Assinatura'}
                </h3>
                <button onClick={() => setShowModal(false)} className="p-1 hover:bg-gray-100 rounded">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                {!selectedAssinatura && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Cliente</label>
                    <select
                      value={formData.tenant_id}
                      onChange={(e) => setFormData({ ...formData, tenant_id: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                  <label className="block text-sm font-medium text-gray-700 mb-1">Plano</label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => handlePlanoChange('basic')}
                      className={`p-3 border rounded-lg text-center transition ${
                        formData.plano === 'basic' ? 'border-blue-500 bg-blue-50' : 'hover:bg-gray-50'
                      }`}
                    >
                      <CreditCard className="w-5 h-5 mx-auto mb-1" />
                      <span className="text-sm font-medium">Basic</span>
                      <p className="text-xs text-gray-500">R$ 297</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePlanoChange('pro')}
                      className={`p-3 border rounded-lg text-center transition ${
                        formData.plano === 'pro' ? 'border-purple-500 bg-purple-50' : 'hover:bg-gray-50'
                      }`}
                    >
                      <Zap className="w-5 h-5 mx-auto mb-1" />
                      <span className="text-sm font-medium">Pro</span>
                      <p className="text-xs text-gray-500">R$ 597</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePlanoChange('enterprise')}
                      className={`p-3 border rounded-lg text-center transition ${
                        formData.plano === 'enterprise' ? 'border-indigo-500 bg-indigo-50' : 'hover:bg-gray-50'
                      }`}
                    >
                      <Crown className="w-5 h-5 mx-auto mb-1" />
                      <span className="text-sm font-medium">Enterprise</span>
                      <p className="text-xs text-gray-500">Sob consulta</p>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="ativa">Ativa</option>
                    <option value="cancelada">Cancelada</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Data Início</label>
                    <input
                      type="date"
                      value={formData.data_inicio}
                      onChange={(e) => setFormData({ ...formData, data_inicio: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Data Fim</label>
                    <input
                      type="date"
                      value={formData.data_fim}
                      onChange={(e) => setFormData({ ...formData, data_fim: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={handleSalvar}
                  className="flex-1 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition"
                >
                  {selectedAssinatura ? 'Atualizar' : 'Criar Assinatura'}
                </button>
                <button
                  onClick={() => setShowModal(false)}
                  className="flex-1 border py-2 rounded-lg hover:bg-gray-50 transition"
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