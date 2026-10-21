import { useState, useEffect, useCallback } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { 
  Building2, ChevronRight, Plus, Users, Calendar, 
  CreditCard, Loader, ArrowLeft, CheckCircle, Store
} from 'lucide-react'

export default function SelecionarTenant() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { setTenant } = useTenant()
  const [loading, setLoading] = useState(true)
  const [tenants, setTenants] = useState([])
  const [selecionando, setSelecionando] = useState(null)

  const carregarTenants = useCallback(async () => {
    try {
      // Buscar tenant do usuário atual
      const { data: userTenants, error } = await supabase
        .from('profiles')
        .select(`
          tenant_id,
          tenants:tenant_id (
            id,
            nome,
            plano,
            status,
            data_criacao,
            data_expiracao_trial
          )
        `)
        .eq('id', profile?.id)

      if (error) throw error

      // Extrair tenants únicos
      const tenantsUnicos = userTenants
        ?.map(p => p.tenants)
        .filter(Boolean)
        .filter((t, index, self) => self.findIndex(s => s.id === t.id) === index) || []

      setTenants(tenantsUnicos)
    } catch (error) {
      console.error('Erro ao carregar tenants:', error)
    } finally {
      setLoading(false)
    }
  }, [profile?.id])

  useEffect(() => {
    void carregarTenants()
  }, [carregarTenants])

  const handleSelectTenant = async (tenant) => {
    setSelecionando(tenant.id)
    
    // Salvar no contexto
    setTenant(tenant.id, tenant.nome, tenant.plano)
    
    // Salvar no localStorage
    localStorage.setItem('tenant_selecionado', JSON.stringify({
      id: tenant.id,
      nome: tenant.nome,
      plano: tenant.plano
    }))
    
    // Pequeno delay para feedback visual
    setTimeout(() => {
      navigate('/dashboard')
    }, 500)
  }

  const handleNovoTenant = () => {
    navigate('/registro?novo=true')
  }

  const getStatusBadge = (tenant) => {
    if (tenant.status !== 'ativo') {
      return { label: 'Inativo', color: 'bg-gray-100 text-gray-700' }
    }
    
    if (tenant.plano === 'trial') {
      const expiracao = new Date(tenant.data_expiracao_trial)
      const agora = new Date()
      const diasRestantes = Math.ceil((expiracao - agora) / (1000 * 60 * 60 * 24))
      
      if (diasRestantes <= 0) {
        return { label: 'Trial Expirado', color: 'bg-red-100 text-red-700' }
      }
      if (diasRestantes <= 3) {
        return { label: `Expira em ${diasRestantes}d`, color: 'bg-yellow-100 text-yellow-700' }
      }
      return { label: `${diasRestantes}d restantes`, color: 'bg-blue-100 text-blue-700' }
    }
    
    return { label: 'Ativo', color: 'bg-green-100 text-green-700' }
  }

  const getPlanoBadge = (plano) => {
    const badges = {
      trial: 'bg-gray-100 text-gray-700',
      basic: 'bg-blue-100 text-blue-700',
      pro: 'bg-purple-100 text-purple-700',
      enterprise: 'bg-indigo-100 text-indigo-700'
    }
    return badges[plano] || 'bg-gray-100 text-gray-700'
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-3" />
          <p className="text-gray-600">Carregando empresas...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b px-4 py-4">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/login')}
              className="p-2 hover:bg-gray-100 rounded-lg transition"
            >
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </button>
            <div>
              <h1 className="text-xl font-bold text-gray-900">Selecione uma Empresa</h1>
              <p className="text-sm text-gray-600">Escolha qual empresa você deseja acessar</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8">
        {tenants.length === 0 ? (
          <div className="bg-white rounded-xl border-2 border-dashed border-gray-300 p-12 text-center">
            <div className="w-20 h-20 bg-blue-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Store className="w-10 h-10 text-blue-600" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">
              Nenhuma empresa encontrada
            </h2>
            <p className="text-gray-600 mb-6 max-w-md mx-auto">
              Você ainda não está vinculado a nenhuma empresa. Crie sua primeira empresa para começar.
            </p>
            <button
              onClick={handleNovoTenant}
              className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
            >
              <Plus className="w-5 h-5" />
              Criar Nova Empresa
            </button>
            <p className="text-sm text-gray-500 mt-4">
              Ou peça para um administrador te convidar para uma empresa existente.
            </p>
          </div>
        ) : (
          <>
            {/* Perfil do Usuário */}
            <div className="bg-white rounded-xl border p-4 mb-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center text-white font-bold text-lg">
                  {profile?.nome_completo?.charAt(0) || 'U'}
                </div>
                <div>
                  <p className="font-medium text-gray-900">{profile?.nome_completo}</p>
                  <p className="text-sm text-gray-500">{profile?.email}</p>
                </div>
              </div>
            </div>

            {/* Grid de Empresas */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {tenants.map((tenant) => {
                const statusBadge = getStatusBadge(tenant)
                const isSelecionando = selecionando === tenant.id
                const isAtivo = tenant.status === 'ativo'
                
                return (
                  <div
                    key={tenant.id}
                    className={`bg-white rounded-xl border-2 p-6 transition-all ${
                      isAtivo 
                        ? 'cursor-pointer hover:shadow-lg hover:border-blue-300' 
                        : 'opacity-75'
                    } ${isSelecionando ? 'border-blue-500 shadow-lg' : 'border-gray-200'}`}
                    onClick={() => isAtivo && handleSelectTenant(tenant)}
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center">
                          <Building2 className="w-6 h-6 text-white" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-lg text-gray-900">{tenant.nome}</h3>
                          <div className="flex items-center gap-2 mt-1">
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getPlanoBadge(tenant.plano)}`}>
                              {tenant.plano?.toUpperCase()}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusBadge.color}`}>
                              {statusBadge.label}
                            </span>
                          </div>
                        </div>
                      </div>
                      
                      {isAtivo && (
                        <ChevronRight className={`w-5 h-5 text-gray-400 transition-transform ${
                          isSelecionando ? 'translate-x-1' : ''
                        }`} />
                      )}
                    </div>
                    
                    <div className="space-y-2 text-sm text-gray-600">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4" />
                        <span>Criado em {new Date(tenant.data_criacao).toLocaleDateString('pt-BR')}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CreditCard className="w-4 h-4" />
                        <span>Plano {tenant.plano === 'trial' ? 'Trial' : tenant.plano?.toUpperCase()}</span>
                      </div>
                    </div>
                    
                    {isSelecionando && (
                      <div className="mt-4 flex items-center justify-center">
                        <Loader className="w-5 h-5 animate-spin text-blue-600" />
                        <span className="ml-2 text-sm text-blue-600">Acessando...</span>
                      </div>
                    )}
                    
                    {!isAtivo && (
                      <div className="mt-4 p-3 bg-yellow-50 rounded-lg border border-yellow-200">
                        <p className="text-sm text-yellow-800">
                          Esta empresa está inativa. Entre em contato com o administrador.
                        </p>
                      </div>
                    )}
                  </div>
                )
              })}
              
              {/* Card para adicionar nova empresa */}
              <div
                onClick={handleNovoTenant}
                className="bg-white rounded-xl border-2 border-dashed border-gray-300 p-6 cursor-pointer hover:border-blue-300 hover:bg-blue-50/30 transition-all flex flex-col items-center justify-center min-h-[200px]"
              >
                <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mb-3">
                  <Plus className="w-6 h-6 text-gray-500" />
                </div>
                <p className="font-medium text-gray-700">Nova Empresa</p>
                <p className="text-sm text-gray-500 text-center mt-1">
                  Criar outro grupo
                </p>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}