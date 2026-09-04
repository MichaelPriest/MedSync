import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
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
  const [unidadeAtual, setUnidadeAtualState] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadedTenantId, setLoadedTenantId] = useState(null)

  const clearTenantState = useCallback(() => {
    setTenantAtual(null)
    setUnidades([])
    setUnidadeAtualState(null)
    setLoadedTenantId(null)
    localStorage.removeItem('unidadeAtual')
  }, [])

  const carregarTenant = useCallback(async (tenantId) => {
    if (!tenantId) {
      clearTenantState()
      setLoading(false)
      return
    }

    setLoading(true)

    try {
      const [{ data: tenant, error: tenantError }, { data: unidadesList, error: unidadesError }] = await Promise.all([
        supabase.from('tenants').select('*').eq('id', tenantId).single(),
        supabase
          .from('unidades')
          .select('*')
          .eq('tenant_id', tenantId)
          .eq('status', 'ativo')
          .order('nome')
      ])

      if (tenantError) throw tenantError
      if (unidadesError) throw unidadesError

      setTenantAtual(tenant || null)
      setUnidades(unidadesList || [])

      const savedUnidadeId = localStorage.getItem('unidadeAtual')
      const unidadeSalva = savedUnidadeId
        ? (unidadesList || []).find((unidade) => String(unidade.id) === String(savedUnidadeId))
        : null

      setUnidadeAtualState(unidadeSalva || null)
      if (!unidadeSalva) localStorage.removeItem('unidadeAtual')
      setLoadedTenantId(tenantId)
    } catch (error) {
      console.error('Erro ao carregar tenant:', error)
      setTenantAtual(null)
      setUnidades([])
      setUnidadeAtualState(null)
      setLoadedTenantId(null)
    } finally {
      setLoading(false)
    }
  }, [clearTenantState])

  useEffect(() => {
    if (authLoading) return

    const tenantId = profile?.tenant_id || null

    if (!tenantId) {
      clearTenantState()
      setLoading(false)
      return
    }

    if (loadedTenantId !== tenantId) {
      carregarTenant(tenantId)
    }
  }, [profile?.tenant_id, authLoading, loadedTenantId, carregarTenant, clearTenantState])

  const setUnidadeAtual = useCallback((unidadeId) => {
    if (unidadeId === null || unidadeId === undefined || unidadeId === '') {
      setUnidadeAtualState(null)
      localStorage.removeItem('unidadeAtual')
      return
    }

    const unidade = unidades.find((item) => String(item.id) === String(unidadeId))
    if (!unidade) return

    setUnidadeAtualState(unidade)
    localStorage.setItem('unidadeAtual', String(unidade.id))
  }, [unidades])

  const refreshTenant = useCallback(async () => {
    if (!profile?.tenant_id) return
    await carregarTenant(profile.tenant_id)
  }, [profile?.tenant_id, carregarTenant])

  const value = useMemo(() => ({
    tenantAtual,
    unidades,
    unidadeAtual,
    loading,
    setUnidadeAtual,
    refreshTenant
  }), [tenantAtual, unidades, unidadeAtual, loading, setUnidadeAtual, refreshTenant])

  return (
    <TenantContext.Provider value={value}>
      {children}
    </TenantContext.Provider>
  )
}
