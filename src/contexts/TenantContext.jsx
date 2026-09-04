import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from './AuthContext'
import { supabase } from '../lib/supabase/client'

const TenantContext = createContext({})
const TENANT_TIMEOUT_MS = 12000

export function useTenant() {
  return useContext(TenantContext)
}

const withTimeout = (promise, ms, message) => {
  let timeoutId
  const timeout = new Promise((_, reject) => {
    timeoutId = window.setTimeout(() => reject(new Error(message)), ms)
  })

  return Promise.race([promise, timeout]).finally(() => window.clearTimeout(timeoutId))
}

export function TenantProvider({ children }) {
  const { profile, loading: authLoading } = useAuth()
  const [tenantAtual, setTenantAtual] = useState(null)
  const [unidades, setUnidades] = useState([])
  const [unidadeAtual, setUnidadeAtualState] = useState(null)
  const [loading, setLoading] = useState(true)
  const [tenantError, setTenantError] = useState(null)
  const [loadedTenantId, setLoadedTenantId] = useState(null)
  const requestRef = useRef(0)

  const clearTenantState = useCallback(() => {
    requestRef.current += 1
    setTenantAtual(null)
    setUnidades([])
    setUnidadeAtualState(null)
    setLoadedTenantId(null)
    setTenantError(null)
    localStorage.removeItem('unidadeAtual')
  }, [])

  const carregarTenant = useCallback(async (tenantId) => {
    if (!tenantId) {
      clearTenantState()
      setLoading(false)
      return
    }

    const requestId = ++requestRef.current
    setLoading(true)
    setTenantError(null)

    try {
      const tenantQuery = supabase.from('tenants').select('*').eq('id', tenantId).single()
      const unidadesQuery = supabase
        .from('unidades')
        .select('*')
        .eq('tenant_id', tenantId)
        .eq('status', 'ativo')
        .order('nome')

      const [tenantResult, unidadesResult] = await withTimeout(
        Promise.all([tenantQuery, unidadesQuery]),
        TENANT_TIMEOUT_MS,
        'Tempo excedido ao carregar a organização.'
      )

      if (requestId !== requestRef.current) return

      const { data: tenant, error: tenantErrorResult } = tenantResult
      const { data: unidadesList, error: unidadesError } = unidadesResult

      if (tenantErrorResult) throw tenantErrorResult
      if (unidadesError) throw unidadesError
      if (!tenant) throw new Error('Organização não encontrada para este usuário.')

      setTenantAtual(tenant)
      setUnidades(unidadesList || [])

      const savedUnidadeId = localStorage.getItem('unidadeAtual')
      const unidadeSalva = savedUnidadeId
        ? (unidadesList || []).find((unidade) => String(unidade.id) === String(savedUnidadeId))
        : null

      setUnidadeAtualState(unidadeSalva || null)
      if (!unidadeSalva) localStorage.removeItem('unidadeAtual')
      setLoadedTenantId(tenantId)
      setTenantError(null)
    } catch (error) {
      if (requestId !== requestRef.current) return
      console.error('Erro ao carregar tenant:', error)
      setTenantAtual(null)
      setUnidades([])
      setUnidadeAtualState(null)
      setLoadedTenantId(null)
      setTenantError(error?.message || 'Não foi possível carregar sua organização.')
    } finally {
      if (requestId === requestRef.current) setLoading(false)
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

    if (loadedTenantId !== tenantId && !loading) {
      void carregarTenant(tenantId)
      return
    }

    if (loadedTenantId !== tenantId && tenantAtual === null && !tenantError) {
      void carregarTenant(tenantId)
    }
  }, [profile?.tenant_id, authLoading, loadedTenantId, loading, tenantAtual, tenantError, carregarTenant, clearTenantState])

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
    tenantError,
    setUnidadeAtual,
    refreshTenant
  }), [tenantAtual, unidades, unidadeAtual, loading, tenantError, setUnidadeAtual, refreshTenant])

  return (
    <TenantContext.Provider value={value}>
      {children}
    </TenantContext.Provider>
  )
}
