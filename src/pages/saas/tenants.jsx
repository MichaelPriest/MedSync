import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase/client'
import { 
  Building2, Users, CreditCard, Calendar, Search, Filter, 
  Plus, Edit, Trash2, Eye, RefreshCw, Download, X,
  CheckCircle, AlertCircle, Clock, MoreVertical, Mail,
  Phone, MapPin, UserPlus, Crown, Zap, DollarSign
} from 'lucide-react'

export default function AdminTenants() {
  const [tenants, setTenants] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterPlano, setFilterPlano] = useState('todos')
  const [filterStatus, setFilterStatus] = useState('todos')
  const [showModal, setShowModal] = useState(false)
  const [selectedTenant, setSelectedTenant] = useState(null)
  const [formData, setFormData] = useState({
    nome: '',
    cnpj: '',
    email_administrativo: '',
    telefone: '',
    plano: 'trial',
    status: 'ativo',
    data_expiracao_trial: ''
  })

  useEffect(() => {
    carregarTenants()
  }, [])

  const carregarTenants = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('tenants')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error
      setTenants(data || [])
    } catch (error) {
      console.error('Erro ao carregar tenants:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSalvar = async () => {
    try {
      if (selectedTenant) {
        // Atualizar tenant existente
        const { error } = await supabase
          .from('tenants')
          .update({
            nome: formData.nome,
            cnpj: formData.cnpj,
            email_administrativo: formData.email_administrativo,
            telefone: formData.telefone,
            plano: formData.plano,
            status: formData.status,
            data_expiracao_trial: formData.data_expiracao_trial || null,
            updated_at: new Date()
          })
          .eq('id', selectedTenant.id)

        if (error) throw error
      } else {
        // Criar novo tenant
        const { error } = await supabase
          .from('tenants')
          .insert([{
            nome: formData.nome,
            cnpj: formData.cnpj,
            email_administrativo: formData.email_administrativo,
            telefone: formData.telefone,
            plano: formData.plano,
            status: formData.status,
            data_expiracao_trial: formData.data_expiracao_trial || null
          }])

        if (error) throw error
      }
      
      setShowModal(false)
      setSelectedTenant(null)
      resetForm()
      carregarTenants()
    } catch (error) {
      console.error('Erro ao salvar tenant:', error)
      alert('Erro ao salvar empresa. Verifique os dados e tente novamente.')
    }
  }

  const handleDelete = async (tenant) => {
    if (confirm(`Deseja realmente excluir a empresa "${tenant.nome}"?`)) {
      try {
        const { error } = await supabase
          .from('tenants')
          .delete()
          .eq('id', tenant.id)

        if (error) throw error
        carregarTenants()
      } catch (error) {
        console.error('Erro ao excluir tenant:', error)
        alert('Erro ao excluir empresa')
      }
    }
  }

  const resetForm = () => {
    setFormData({
      nome: '',
      cnpj: '',
      email_administrativo: '',
      telefone: '',
      plano: 'trial',
      status: 'ativo',
      data_expiracao_trial: ''
    })
  }

  const editarTenant = (tenant) => {
    setSelectedTenant(tenant)
    setFormData({
      nome: tenant.nome,
      cnpj: tenant.cnpj || '',
      email_administrativo: tenant.email_administrativo || '',
      telefone: tenant.telefone || '',
      plano: tenant.plano || 'trial',
      status: tenant.status || 'ativo',
      data_expiracao_trial: tenant.data_expiracao_trial || ''
    })
    setShowModal(true)
  }

  const getStatusColor = (status) => {
    switch(status) {
      case 'ativo': return 'bg-green-100 text-green-700'
      case 'inativo': return 'bg-red-100 text-red-700'
      case 'pendente': return 'bg-yellow-100 text-yellow-700'
      default: return 'bg-gray-100 text-gray-700'
    }
  }

  const getPlanoColor = (plano) => {
    switch(plano) {
      case 'pro': return 'bg-purple-100 text-purple-700'
      case 'enterprise': return 'bg-indigo-100 text-indigo-700'
      case 'basic': return 'bg-blue-100 text-blue-700'
      default: return 'bg-gray-100 text-gray-700'
    }
  }

  const getPlanoIcon = (plano) => {
    switch(plano) {
      case 'pro': return <Zap className="w-3 h-3" />
      case 'enterprise': return <Crown className="w-3 h-3" />
      case 'basic': return <CreditCard className="w-3 h-3" />
      default: return <Building2 className="w-3 h-3" />
    }
  }

  // Filtrar tenants
  const tenantsFiltrados = tenants.filter(tenant => {
    const matchSearch = searchTerm === '' || 
      tenant.nome?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tenant.cnpj?.includes(searchTerm) ||
      tenant.email_administrativo?.toLowerCase().includes(searchTerm.toLowerCase())
    
    const matchPlano = filterPlano === 'todos' || tenant.plano === filterPlano
    const matchStatus = filterStatus === 'todos' || tenant.status === filterStatus
    
    return matchSearch && matchPlano && matchStatus
  })

  // Estatísticas
  const stats = {
    total: tenants.length,
    ativos: tenants.filter(t => t.status === 'ativo').length,
    inativos: tenants.filter(t => t.status === 'inativo').length,
    pendentes: tenants.filter(t => t.status === 'pendente').length,
    trial: tenants.filter(t => t.plano === 'trial' || !t.plano).length,
    basic: tenants.filter(t => t.plano === 'basic').length,
    pro: tenants.filter(t => t.plano === 'pro').length,
    enterprise: tenants.filter(t => t.plano === 'enterprise').length
  }

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value)
  }

  const formatDate = (date) => {
    if (!date) return '-'
    return new Date(date).toLocaleDateString('pt-BR')
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Empresas (Tenants)</h1>
          <p className="text-gray-600 mt-1">Gerencie todas as empresas clientes da plataforma</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={carregarTenants}
            className="flex items-center gap-2 px-4 py-2 border rounded-lg hover:bg-gray-50 transition"
          >
            <RefreshCw className="w-4 h-4" />
            Atualizar
          </button>
          <button 
            onClick={() => {
              setSelectedTenant(null)
              resetForm()
              setShowModal(true)
            }}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
          >
            <Plus className="w-4 h-4" />
            Nova Empresa
          </button>
        </div>
      </div>

      {/* Cards de Estatísticas */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl p-4 shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm">Total de Empresas</p>
              <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
            </div>
            <Building2 className="w-8 h-8 text-blue-500" />
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm">Ativas</p>
              <p className="text-2xl font-bold text-green-600">{stats.ativos}</p>
            </div>
            <CheckCircle className="w-8 h-8 text-green-500" />
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm">Em Trial</p>
              <p className="text-2xl font-bold text-yellow-600">{stats.trial}</p>
            </div>
            <Clock className="w-8 h-8 text-yellow-500" />
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm">Planos Pagos</p>
              <p className="text-2xl font-bold text-purple-600">{stats.basic + stats.pro + stats.enterprise}</p>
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
              placeholder="Buscar por nome, CNPJ ou email..."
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
            <option value="trial">Trial</option>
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
            <option value="ativo">Ativo</option>
            <option value="inativo">Inativo</option>
            <option value="pendente">Pendente</option>
          </select>
        </div>
      </div>

      {/* Tabela de Empresas */}
      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left py-4 px-6 text-sm font-medium text-gray-500">Empresa</th>
                <th className="text-left py-4 px-6 text-sm font-medium text-gray-500">CNPJ</th>
                <th className="text-left py-4 px-6 text-sm font-medium text-gray-500">Contato</th>
                <th className="text-left py-4 px-6 text-sm font-medium text-gray-500">Plano</th>
                <th className="text-left py-4 px-6 text-sm font-medium text-gray-500">Status</th>
                <th className="text-left py-4 px-6 text-sm font-medium text-gray-500">Cadastro</th>
                <th className="text-left py-4 px-6 text-sm font-medium text-gray-500">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-gray-500">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
                    Carregando empresas...
                  </td>
                </tr>
              ) : tenantsFiltrados.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-gray-500">
                    Nenhuma empresa encontrada
                  </td>
                </tr>
              ) : (
                tenantsFiltrados.map((tenant) => (
                  <tr key={tenant.id} className="hover:bg-gray-50 transition">
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-5 h-5 text-gray-400" />
                        <div>
                          <p className="font-medium text-gray-900">{tenant.nome}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6 text-sm text-gray-600">
                      {tenant.cnpj || '-'}
                    </td>
                    <td className="py-4 px-6">
                      <div>
                        <p className="text-sm text-gray-900">{tenant.email_administrativo || '-'}</p>
                        <p className="text-xs text-gray-500">{tenant.telefone || '-'}</p>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${getPlanoColor(tenant.plano)}`}>
                        {getPlanoIcon(tenant.plano)}
                        {tenant.plano?.toUpperCase() || 'TRIAL'}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(tenant.status)}`}>
                        {tenant.status === 'ativo' && <CheckCircle className="w-3 h-3" />}
                        {tenant.status === 'inativo' && <AlertCircle className="w-3 h-3" />}
                        {tenant.status === 'pendente' && <Clock className="w-3 h-3" />}
                        {tenant.status || 'pendente'}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-sm text-gray-600">
                      {formatDate(tenant.created_at)}
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => editarTenant(tenant)}
                          className="text-blue-600 hover:text-blue-700 text-sm flex items-center gap-1"
                        >
                          <Edit className="w-3 h-3" />
                          Editar
                        </button>
                        <button
                          onClick={() => handleDelete(tenant)}
                          className="text-red-600 hover:text-red-700 text-sm flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          Excluir
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de Nova/Editar Empresa */}
      {showModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4">
            <div className="fixed inset-0 bg-gray-500 opacity-75" onClick={() => setShowModal(false)}></div>
            <div className="relative bg-white rounded-2xl max-w-md w-full p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-bold text-gray-900">
                  {selectedTenant ? 'Editar Empresa' : 'Nova Empresa'}
                </h3>
                <button onClick={() => setShowModal(false)} className="p-1 hover:bg-gray-100 rounded">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nome da Empresa *</label>
                  <input
                    type="text"
                    value={formData.nome}
                    onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">CNPJ</label>
                  <input
                    type="text"
                    value={formData.cnpj}
                    onChange={(e) => setFormData({ ...formData, cnpj: e.target.value })}
                    placeholder="00.000.000/0001-00"
                    className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email Administrativo</label>
                  <input
                    type="email"
                    value={formData.email_administrativo}
                    onChange={(e) => setFormData({ ...formData, email_administrativo: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Telefone</label>
                  <input
                    type="tel"
                    value={formData.telefone}
                    onChange={(e) => setFormData({ ...formData, telefone: e.target.value })}
                    placeholder="(00) 00000-0000"
                    className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Plano</label>
                    <select
                      value={formData.plano}
                      onChange={(e) => setFormData({ ...formData, plano: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="trial">Trial</option>
                      <option value="basic">Basic - R$ 297/mês</option>
                      <option value="pro">Pro - R$ 597/mês</option>
                      <option value="enterprise">Enterprise - Sob consulta</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="ativo">Ativo</option>
                      <option value="inativo">Inativo</option>
                      <option value="pendente">Pendente</option>
                    </select>
                  </div>
                </div>

                {formData.plano === 'trial' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Data Expiração Trial</label>
                    <input
                      type="date"
                      value={formData.data_expiracao_trial}
                      onChange={(e) => setFormData({ ...formData, data_expiracao_trial: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                )}
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={handleSalvar}
                  className="flex-1 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition"
                >
                  {selectedTenant ? 'Atualizar' : 'Criar Empresa'}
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