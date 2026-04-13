import { createContext, useContext, useState, useEffect } from 'react'
import { useAuth } from './AuthContext'
import { supabase } from '../lib/supabase/client'

const TenantContext = createContext({})

export const useTenant = () => useContext(TenantContext)

export const TenantProvider = ({ children }) => {
  const { profile } = useAuth()
  const [tenantAtual, setTenantAtual] = useState(null)
  const [unidades, setUnidades] = useState([])
  const [unidadeAtual, setUnidadeAtual] = useState(null)

  useEffect(() => {
    if (profile?.tenant_id) {
      carregarTenant(profile.tenant_id)
      carregarUnidades(profile.tenant_id)
    }
  }, [profile])

  // Carregar unidade salva no localStorage
  useEffect(() => {
    const unidadeSalva = localStorage.getItem('unidadeAtual')
    if (unidadeSalva && unidades.length > 0) {
      const unidade = unidades.find(u => u.id === unidadeSalva)
      if (unidade) {
        setUnidadeAtual(unidade)
      }
    }
  }, [unidades])

  const carregarTenant = async (tenantId) => {
    try {
      console.log('🏢 Carregando tenant:', tenantId)
      
      // Seu tenant_id é: 37cbd439-8dc6-4442-a965-d1f860b991e8
      
      const { data, error } = await supabase
        .from('tenants')
        .select(`
          id,
          nome,
          cnpj,
          email_administrativo,
          telefone,
          plano,
          status,
          data_criacao,
          data_expiracao_trial,
          configuracoes
        `)
        .eq('id', tenantId)
        .single()
      
      if (error) throw error
      
      console.log('✅ Tenant carregado:', data)
      setTenantAtual(data)
    } catch (error) {
      console.error('❌ Erro ao carregar tenant:', error)
    }
  }

  const carregarUnidades = async (tenantId) => {
    const { data } = await supabase
      .from('unidades')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('status', 'ativo')
      .order('nome')
    
    setUnidades(data || [])
  }

  // Função para selecionar unidade (recebe ID ou null)
  const handleSetUnidadeAtual = (unidadeId) => {
    if (unidadeId === null) {
      setUnidadeAtual(null)
      localStorage.removeItem('unidadeAtual')
    } else {
      const unidade = unidades.find(u => u.id === unidadeId)
      if (unidade) {
        setUnidadeAtual(unidade)
        localStorage.setItem('unidadeAtual', unidade.id)
      }
    }
  }

  const value = {
    tenantAtual,
    unidades,
    unidadeAtual,
    setUnidadeAtual: handleSetUnidadeAtual,
    carregarUnidades
  }

  return (
    <TenantContext.Provider value={value}>
      {children}
    </TenantContext.Provider>
  )
}