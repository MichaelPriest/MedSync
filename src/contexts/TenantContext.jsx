import { createContext, useContext, useState, useEffect } from 'react'
import { useAuth } from './AuthContext'
import { supabase } from '../lib/supabase/client'

const TenantContext = createContext({})

export function useTenant() {
  return useContext(TenantContext)
}

export function TenantProvider({ children }) {
  const { profile, loading: authLoading } = useAuth()
  const [tenantAtual, setTenantAtual] = useState(null)
  const [unidades, setUnidades] = useState([])
  const [unidadeAtual, setUnidadeAtual] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    // Se já carregou ou auth está carregando, não faz nada
    if (loaded || authLoading || !profile?.tenant_id) return

    const loadData = async () => {
      setLoading(true)
      try {
        // Carregar tenant
        const { data: tenant } = await supabase
          .from('tenants')
          .select('*')
          .eq('id', profile.tenant_id)
          .single()

        if (tenant) {
          setTenantAtual(tenant)
        }

        // Carregar unidades
        const { data: unidadesList } = await supabase
          .from('unidades')
          .select('*')
          .eq('tenant_id', profile.tenant_id)
          .eq('status', 'ativo')
          .order('nome')

        setUnidades(unidadesList || [])

        // Recuperar unidade salva
        const savedUnidadeId = localStorage.getItem('unidadeAtual')
        if (savedUnidadeId && unidadesList?.length > 0) {
          const saved = unidadesList.find(u => u.id === savedUnidadeId)
          if (saved) setUnidadeAtual(saved)
        }

        setLoaded(true)
      } catch (error) {
        console.error('Erro ao carregar tenant:', error)
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [profile, authLoading, loaded])

  const setUnidadeAtualHandler = (unidadeId) => {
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

  return (
    <TenantContext.Provider value={{ tenantAtual, unidades, unidadeAtual, loading, setUnidadeAtual: setUnidadeAtualHandler }}>
      {children}
    </TenantContext.Provider>
  )
}
