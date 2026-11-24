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
  const { user, profile, loading: authLoading } = useAuth()
  const [tenantAtual, setTenantAtual] = useState(null)
  const [unidades, setUnidades] = useState([])
  const [unidadeAtual, setUnidadeAtualState] = useState(null)
  const [loading, setLoading] = useState(false)
  const [tenantError, setTenantError] = useState(null)
  const [loadedTenantId, setLoadedTenantId] = useState(null)
  const [loadedUserId, setLoadedUserId] = useState(null)
  const requestRef = useRef(0)

  const clearTenantState = useCallback(() => {
    requestRef.current += 1
    setTenantAtual(null)
    setUnidades([])
    setUnidadeAtualState(null)
    setLoadedTenantId(null)
    setLoadedUserId(null)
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
    const userId = user?.id || null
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
      setLoadedUserId(userId)
      setTenantError(null)
    } catch (error) {
      if (requestId !== requestRef.current) return
      console.error('Erro ao carregar tenant:', error)
      setTenantAtual(null)
      setUnidades([])
      setUnidadeAtualState(null)
      setLoadedTenantId(null)
      setLoadedUserId(null)
      setTenantError(error?.message || 'Não foi possível carregar sua organização.')
    } finally {
      if (requestId === requestRef.current) setLoading(false)
    }
  }, [clearTenantState, user?.id])

  useEffect(() => {
    if (authLoading) return
    const tenantId = user?.id ? profile?.tenant_id || null : null
    if (!tenantId) {
      clearTenantState()
      setLoading(false)
      return
    }
    void carregarTenant(tenantId)
    return () => { requestRef.current += 1 }
  }, [profile?.tenant_id, user?.id, authLoading, carregarTenant, clearTenantState])

  const tenantScopeValid = Boolean(user?.id && profile?.tenant_id && loadedTenantId === profile.tenant_id && loadedUserId === user.id)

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
    setTenantError(null)
    await carregarTenant(profile.tenant_id)
  }, [profile?.tenant_id, carregarTenant])

  const value = useMemo(() => ({
    tenantAtual: tenantScopeValid ? tenantAtual : null,
    unidades: tenantScopeValid ? unidades : [],
    unidadeAtual: tenantScopeValid ? unidadeAtual : null,
    loading: loading || authLoading || Boolean(user?.id && profile?.tenant_id && !tenantScopeValid && !tenantError),
    tenantError,
    setUnidadeAtual,
    refreshTenant
  }), [tenantAtual, unidades, unidadeAtual, loading, authLoading, user?.id, profile?.tenant_id, tenantScopeValid, tenantError, setUnidadeAtual, refreshTenant])

  return (
    <TenantContext.Provider value={value}>
      {children}
    </TenantContext.Provider>
  )
}
