import { swalConfirmText, swalInfo } from '../../lib/swal'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase/client'
import { loadProductsCompat, loadTenantProductsCompat } from '../../services/saasProductCompatibilityService'
import { Search, Filter, Plus, Edit, Trash2, Eye, RefreshCw, Download, X, CheckCircle, AlertCircle, Clock, MoreVertical, Mail, Phone, MapPin, UserPlus, Zap, DollarSign, Target, Award, Sparkles, Shield, LayoutGrid } from 'lucide-react'
import { EmpresasIcon as Building2, PacienteIcon as Users, AssinaturasIcon as CreditCard, AgendaClinicaIcon as Calendar, PlanosIcon as Crown, ReceitaSaasIcon as TrendingUp, EmpresasIcon } from '../../components/layout/MedSyncCoreIcons'

export default function AdminTenants() {
  const [tenants, setTenants] = useState([])
  const [products, setProducts] = useState([])
  const [tenantProducts, setTenantProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [multiProductReady, setMultiProductReady] = useState(false)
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
    data_expiracao_trial: '',
    produtos: ['conciliacao']
  })

  useEffect(() => {
    carregarTenants()
  }, [])

  const carregarTenants = async () => {
    setLoading(true)
    try {
      const tenantsResult = await supabase.from('tenants').select('*').order('created_at', { ascending: false })
      if (tenantsResult.error) throw tenantsResult.error

      const tenantRows = tenantsResult.data || []
      const [productsResult, tenantProductsResult] = await Promise.all([
        loadProductsCompat(),
        loadTenantProductsCompat(tenantRows)
      ])

      setTenants(tenantRows)
      setProducts(productsResult.products || [])
      setTenantProducts(tenantProductsResult.tenantProducts || [])
      setMultiProductReady(productsResult.multiProductReady && tenantProductsResult.multiProductReady)
    } catch (error) {
      console.error('Erro ao carregar tenants:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSalvar = async () => {
    try {
      let tenantId = selectedTenant?.id || null

      if (selectedTenant) {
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
            updated_at: new Date().toISOString()
          })
          .eq('id', selectedTenant.id)

        if (error) throw error
      } else {
        const { data, error } = await supabase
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
          .select('id')
          .single()

        if (error) throw error
        tenantId = data?.id || null
      }

      if (!tenantId) throw new Error('Tenant salvo sem identificador.')

      if (multiProductReady) {
      const selecionados = new Set(formData.produtos || [])
      const existentes = tenantProducts.filter((item) => item.tenant_id === tenantId)

      for (const produto of products) {
        const existente = existentes.find((item) => item.product_key === produto.product_key)

        // Produtos vinculados ao gateway são controlados por assinatura/webhook.
        if (existente?.source === 'billing') continue

        if (selecionados.has(produto.product_key)) {
          const { error } = await supabase.from('tenant_produtos').upsert({
            tenant_id: tenantId,
            product_key: produto.product_key,
            status: 'ativo',
            source: 'manual',
            plan_id: existente?.plan_id || null,
            assinatura_id: existente?.assinatura_id || null,
            starts_at: existente?.starts_at || new Date().toISOString(),
            ends_at: null,
            config: existente?.config || {},
            updated_at: new Date().toISOString(),
          }, { onConflict: 'tenant_id,product_key' })
          if (error) throw error
        } else if (existente && ['ativo', 'trial'].includes(existente.status)) {
          const { error } = await supabase
            .from('tenant_produtos')
            .update({
              status: 'cancelado',
              ends_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            })
            .eq('tenant_id', tenantId)
            .eq('product_key', produto.product_key)
          if (error) throw error
        }
      }
      }

      setShowModal(false)
      setSelectedTenant(null)
      resetForm()
      await carregarTenants()
    } catch (error) {
      console.error('Erro ao salvar tenant:', error)
      void swalInfo('Aviso', error.message || 'Erro ao salvar empresa. Verifique os dados e tente novamente.')
    }
  }

  const handleDelete = async (tenant) => {
    if (await swalConfirmText(`Deseja realmente excluir a empresa "${tenant.nome}"?`)) {
      try {
        const { error } = await supabase
          .from('tenants')
          .delete()
          .eq('id', tenant.id)

        if (error) throw error
        carregarTenants()
      } catch (error) {
        console.error('Erro ao excluir tenant:', error)
        void swalInfo('Aviso', 'Erro ao excluir empresa')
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
      data_expiracao_trial: '',
      produtos: ['conciliacao']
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
      data_expiracao_trial: tenant.data_expiracao_trial || '',
      produtos: tenantProducts
        .filter((item) => item.tenant_id === tenant.id && ['ativo', 'trial'].includes(item.status))
        .map((item) => item.product_key)
    })
    setShowModal(true)
  }

  const getStatusColor = (status) => {
    switch(status) {
      case 'ativo': return 'bg-green-100 text-green-700 border-green-200'
      case 'inativo': return 'bg-red-100 text-red-700 border-red-200'
      case 'pendente': return 'bg-yellow-100 text-yellow-700 border-yellow-200'
      default: return 'bg-gray-100 text-gray-700 border-gray-200'
    }
  }

  const getPlanoColor = (plano) => {
    switch(plano) {
      case 'pro': return 'bg-purple-100 text-purple-700 border-purple-200'
      case 'enterprise': return 'bg-indigo-100 text-indigo-700 border-indigo-200'
      case 'basic': return 'bg-blue-100 text-blue-700 border-blue-200'
      default: return 'bg-gray-100 text-gray-700 border-gray-200'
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

  const getPlanoPreco = () => 'Plano legado da Conciliação'

  const tenantsFiltrados = tenants.filter(tenant => {
    const matchSearch = searchTerm === '' || 
      tenant.nome?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tenant.cnpj?.includes(searchTerm) ||
      tenant.email_administrativo?.toLowerCase().includes(searchTerm.toLowerCase())
    
    const matchPlano = filterPlano === 'todos' || tenant.plano === filterPlano
    const matchStatus = filterStatus === 'todos' || tenant.status === filterStatus
    
    return matchSearch && matchPlano && matchStatus
  })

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

  const formatDate = (date) => {
    if (!date) return '-'
    return new Date(date).toLocaleDateString('pt-BR')
  }

  return (
    <div className="space-y-8">
      {/* Header com gradiente */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl p-6 text-white">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <LayoutGrid className="w-6 h-6" />
              <span className="text-sm font-medium text-blue-200">Gestão de Clientes</span>
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold flex items-center gap-2"><EmpresasIcon className="h-7 w-7 shrink-0"/>Empresas (Tenants)</h1>
            <p className="text-blue-100 mt-1">Gerencie todas as empresas clientes da plataforma</p>
          </div>
          <div className="flex items-center gap-3">
            <button 
              onClick={carregarTenants}
              className="flex items-center gap-2 px-4 py-2 bg-white/10 backdrop-blur-sm rounded-xl hover:bg-white/20 transition"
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
              className="flex items-center gap-2 px-4 py-2 bg-white text-blue-600 rounded-xl hover:bg-blue-50 transition font-medium"
            >
              <Plus className="w-4 h-4" />
              Nova Empresa
            </button>
          </div>
        </div>
      </div>

      {/* Cards de Estatísticas Aprimorados */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="group bg-white rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/20 group-hover:scale-110 transition-transform">
              <Building2 className="w-6 h-6 text-white" />
            </div>
            <TrendingUp className="w-5 h-5 text-green-500" />
          </div>
          <p className="text-3xl font-bold text-gray-900">{stats.total}</p>
          <p className="text-gray-600 text-sm mt-1">Total de Empresas</p>
          <div className="mt-4 pt-4 border-t border-gray-100">
            <div className="flex justify-between text-xs">
              <span className="text-gray-500">Ativas: {stats.ativos}</span>
              <span className="text-gray-500">Inativas: {stats.inativos}</span>
            </div>
          </div>
        </div>

        <div className="group bg-white rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-green-600 rounded-xl flex items-center justify-center shadow-lg shadow-green-500/20 group-hover:scale-110 transition-transform">
              <CheckCircle className="w-6 h-6 text-white" />
            </div>
            <Target className="w-5 h-5 text-gray-400" />
          </div>
          <p className="text-3xl font-bold text-green-600">{stats.ativos}</p>
          <p className="text-gray-600 text-sm mt-1">Empresas Ativas</p>
          <div className="mt-4 flex items-center gap-2">
            <div className="flex-1 bg-gray-200 rounded-full h-1.5">
              <div 
                className="bg-green-500 h-1.5 rounded-full transition-all duration-500"
                style={{ width: `${(stats.ativos / stats.total) * 100}%` }}
              />
            </div>
            <span className="text-xs font-medium text-gray-600">
              {Math.round((stats.ativos / stats.total) * 100)}%
            </span>
          </div>
        </div>

        <div className="group bg-white rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-amber-500 to-amber-600 rounded-xl flex items-center justify-center shadow-lg shadow-amber-500/20 group-hover:scale-110 transition-transform">
              <Clock className="w-6 h-6 text-white" />
            </div>
            <Award className="w-5 h-5 text-gray-400" />
          </div>
          <p className="text-3xl font-bold text-amber-600">{stats.trial}</p>
          <p className="text-gray-600 text-sm mt-1">Em Período Trial</p>
          <p className="text-xs text-gray-500 mt-2">{stats.basic + stats.pro + stats.enterprise} planos pagos</p>
        </div>

        <div className="group bg-white rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg shadow-purple-500/20 group-hover:scale-110 transition-transform">
              <DollarSign className="w-6 h-6 text-white" />
            </div>
            <Sparkles className="w-5 h-5 text-amber-400" />
          </div>
          <p className="text-3xl font-bold text-purple-600">{stats.pro + stats.enterprise}</p>
          <p className="text-gray-600 text-sm mt-1">Planos Pro/Enterprise</p>
          <p className="text-xs text-gray-500 mt-2">Maior receita recorrente</p>
        </div>
      </div>

      {/* Filtros Aprimorados */}
      <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar por nome, CNPJ ou email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
            />
          </div>
          <select
            value={filterPlano}
            onChange={(e) => setFilterPlano(e.target.value)}
            className="px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="todos">Todos os planos</option>
            <option value="trial">Trial</option>
            <option value="basic">Basic - R$ 297</option>
            <option value="pro">Pro - R$ 597</option>
            <option value="enterprise">Enterprise</option>
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="todos">Todos os status</option>
            <option value="ativo">Ativo</option>
            <option value="inativo">Inativo</option>
            <option value="pendente">Pendente</option>
          </select>
          <button 
            onClick={() => {
              setSearchTerm('')
              setFilterPlano('todos')
              setFilterStatus('todos')
            }}
            className="px-4 py-2.5 text-gray-600 hover:text-gray-900 border border-gray-200 rounded-xl hover:bg-gray-50 transition"
          >
            Limpar filtros
          </button>
        </div>
      </div>

      {/* Tabela de Empresas Aprimorada */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left py-4 px-6 text-sm font-semibold text-gray-600">Empresa</th>
                <th className="text-left py-4 px-6 text-sm font-semibold text-gray-600">CNPJ</th>
                <th className="text-left py-4 px-6 text-sm font-semibold text-gray-600">Contato</th>
                <th className="text-left py-4 px-6 text-sm font-semibold text-gray-600">Produtos</th>
                <th className="text-left py-4 px-6 text-sm font-semibold text-gray-600">Plano legado</th>
                <th className="text-left py-4 px-6 text-sm font-semibold text-gray-600">Status</th>
                <th className="text-left py-4 px-6 text-sm font-semibold text-gray-600">Cadastro</th>
                <th className="text-left py-4 px-6 text-sm font-semibold text-gray-600">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan="8" className="py-16 text-center text-gray-500">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 mx-auto mb-3"></div>
                    Carregando empresas...
                  </td>
                </tr>
              ) : tenantsFiltrados.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-16 text-center">
                    <Building2 className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                    <p className="text-gray-500">Nenhuma empresa encontrada</p>
                    <p className="text-sm text-gray-400 mt-1">Tente ajustar os filtros ou cadastrar uma nova empresa</p>
                  </td>
                </tr>
              ) : (
                tenantsFiltrados.map((tenant) => (
                  <tr key={tenant.id} className="hover:bg-gray-50 transition-all duration-200">
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-blue-100 to-blue-200 rounded-xl flex items-center justify-center">
                          <Building2 className="w-5 h-5 text-blue-600" />
                        </div>
                        <div>
                          <p className="font-semibold text-gray-900">{tenant.nome}</p>
                          {tenant.data_expiracao_trial && (
                            <p className="text-xs text-gray-500 mt-0.5">
                              Trial até {formatDate(tenant.data_expiracao_trial)}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <span className="text-sm font-mono text-gray-600">
                        {tenant.cnpj || '-'}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <div>
                        <p className="text-sm text-gray-900 flex items-center gap-1">
                          <Mail className="w-3 h-3 text-gray-400" />
                          {tenant.email_administrativo || '-'}
                        </p>
                        <p className="text-xs text-gray-500 flex items-center gap-1 mt-1">
                          <Phone className="w-3 h-3 text-gray-400" />
                          {tenant.telefone || '-'}
                        </p>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex flex-wrap gap-1.5">
                        {tenantProducts
                          .filter((item) => item.tenant_id === tenant.id && ['ativo', 'trial'].includes(item.status))
                          .map((item) => {
                            const product = products.find((entry) => entry.product_key === item.product_key)
                            return <span key={item.product_key} className={`rounded-full px-2 py-1 text-xs font-semibold ${item.product_key === 'clinica' ? 'bg-sky-100 text-sky-700' : 'bg-violet-100 text-violet-700'}`}>{product?.nome || item.product_key}</span>
                          })}
                        {!tenantProducts.some((item) => item.tenant_id === tenant.id && ['ativo', 'trial'].includes(item.status)) && <span className="text-xs text-gray-400">Nenhum produto ativo</span>}
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex flex-col gap-1">
                        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium border ${getPlanoColor(tenant.plano)}`}>
                          {getPlanoIcon(tenant.plano)}
                          {tenant.plano?.toUpperCase() || 'TRIAL'}
                        </span>
                        <span className="text-xs text-gray-500">{getPlanoPreco(tenant.plano)}</span>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium border ${getStatusColor(tenant.status)}`}>
                        {tenant.status === 'ativo' && <CheckCircle className="w-3 h-3" />}
                        {tenant.status === 'inativo' && <AlertCircle className="w-3 h-3" />}
                        {tenant.status === 'pendente' && <Clock className="w-3 h-3" />}
                        {tenant.status || 'pendente'}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-1 text-sm text-gray-600">
                        <Calendar className="w-3 h-3 text-gray-400" />
                        {formatDate(tenant.created_at)}
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => editarTenant(tenant)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                          title="Editar"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(tenant)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-all"
                          title="Excluir"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        
        {/* Footer da tabela */}
        {tenantsFiltrados.length > 0 && (
          <div className="px-6 py-4 border-t border-gray-100 bg-gray-50">
            <p className="text-sm text-gray-600">
              Mostrando {tenantsFiltrados.length} de {tenants.length} empresas
            </p>
          </div>
        )}
      </div>

      {/* Modal de Nova/Editar Empresa Aprimorado */}
      {showModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4 pt-20 pb-20">
            <div className="fixed inset-0 bg-gray-900/75 backdrop-blur-sm" onClick={() => setShowModal(false)}></div>
            <div className="relative bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in fade-in zoom-in duration-200">
              <div className="flex justify-between items-center mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center">
                    {selectedTenant ? <Edit className="w-5 h-5 text-white" /> : <UserPlus className="w-5 h-5 text-white" />}
                  </div>
                  <h3 className="text-xl font-bold text-gray-900">
                    {selectedTenant ? 'Editar Empresa' : 'Nova Empresa'}
                  </h3>
                </div>
                <button onClick={() => setShowModal(false)} className="p-2 hover:bg-gray-100 rounded-xl transition">
                  <X className="w-5 h-5 text-gray-500" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Nome da Empresa *</label>
                  <input
                    type="text"
                    value={formData.nome}
                    onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    placeholder="Digite o nome da empresa"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">CNPJ</label>
                  <input
                    type="text"
                    value={formData.cnpj}
                    onChange={(e) => setFormData({ ...formData, cnpj: e.target.value })}
                    placeholder="00.000.000/0001-00"
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Email Administrativo</label>
                  <input
                    type="email"
                    value={formData.email_administrativo}
                    onChange={(e) => setFormData({ ...formData, email_administrativo: e.target.value })}
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="contato@empresa.com"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Telefone</label>
                  <input
                    type="tel"
                    value={formData.telefone}
                    onChange={(e) => setFormData({ ...formData, telefone: e.target.value })}
                    placeholder="(00) 00000-0000"
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Produtos contratados</label>
                  {!multiProductReady && <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">Banco atual em modo legado: a gestão multi-produto fica somente no ambiente de desenvolvimento. A Conciliação continua ativa normalmente.</div>}
                  <div className="grid gap-2 sm:grid-cols-2">
                    {products.map((product) => {
                      const existing = selectedTenant
                        ? tenantProducts.find((item) => item.tenant_id === selectedTenant.id && item.product_key === product.product_key)
                        : null
                      const billingManaged = existing?.source === 'billing'
                      const checked = formData.produtos.includes(product.product_key)
                      return (
                        <label key={product.product_key} className={`flex items-start gap-3 rounded-xl border p-3 ${billingManaged ? 'bg-slate-50 opacity-75' : 'cursor-pointer hover:border-blue-300'}`}>
                          <input
                            type="checkbox"
                            className="mt-1"
                            checked={checked}
                            disabled={billingManaged || !multiProductReady}
                            onChange={(event) => setFormData((current) => ({
                              ...current,
                              produtos: event.target.checked
                                ? [...new Set([...current.produtos, product.product_key])]
                                : current.produtos.filter((key) => key !== product.product_key)
                            }))}
                          />
                          <span>
                            <span className="block text-sm font-semibold text-gray-900">{product.nome}</span>
                            <span className="block text-xs text-gray-500">{billingManaged ? 'Gerenciado pela assinatura/billing' : product.descricao}</span>
                          </span>
                        </label>
                      )
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Plano legado (Conciliação)</label>
                    <select
                      value={formData.plano}
                      onChange={(e) => setFormData({ ...formData, plano: e.target.value })}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    >
                      <option value="trial">Trial</option>
                      <option value="basic">Basic</option>
                      <option value="pro">Pro</option>
                      <option value="enterprise">Enterprise</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    >
                      <option value="ativo">Ativo</option>
                      <option value="inativo">Inativo</option>
                      <option value="pendente">Pendente</option>
                    </select>
                  </div>
                </div>

                {formData.plano === 'trial' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Data Expiração Trial</label>
                    <input
                      type="date"
                      value={formData.data_expiracao_trial}
                      onChange={(e) => setFormData({ ...formData, data_expiracao_trial: e.target.value })}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <p className="text-xs text-gray-500 mt-1">Campo legado de transição; os novos trials são definidos nos planos por produto</p>
                  </div>
                )}
              </div>

              <div className="flex gap-3 mt-6 pt-4 border-t border-gray-100">
                <button
                  onClick={handleSalvar}
                  className="flex-1 bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-2.5 rounded-xl hover:from-blue-700 hover:to-indigo-700 transition font-medium"
                >
                  {selectedTenant ? 'Atualizar Empresa' : 'Criar Empresa'}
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
