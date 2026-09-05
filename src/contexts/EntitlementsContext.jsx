import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useTenant } from './TenantContext'
import { entitlementLimit, hasEntitlement, planosService } from '../services/planosService'

const EntitlementsContext = createContext({})

export function useEntitlements() {
  return useContext(EntitlementsContext)
}

export function EntitlementsProvider({ children }) {
  const { tenantAtual, loading: tenantLoading } = useTenant()
  const [access, setAccess] = useState({
    plan: null,
    subscription: null,
    planSlug: 'trial',
    entitlements: {},
    enforcementEnabled: false,
    source: 'initial'
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const refreshEntitlements = useCallback(async () => {
    if (!tenantAtual?.id) {
      setAccess({
        plan: null,
        subscription: null,
        planSlug: 'trial',
        entitlements: {},
        enforcementEnabled: false,
        source: 'initial'
      })
      setError(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)
    try {
      const resolved = await planosService.resolveTenantAccess(tenantAtual)
      setAccess(resolved)
      if (resolved.error) setError(resolved.error)
    } catch (err) {
      console.error('Erro ao carregar entitlements:', err)
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [tenantAtual])

  useEffect(() => {
    if (tenantLoading) return
    void refreshEntitlements()
  }, [tenantLoading, refreshEntitlements])

  const can = useCallback((featureKey) => (
    hasEntitlement(access.entitlements, featureKey)
  ), [access.entitlements])

  const limit = useCallback((featureKey) => (
    entitlementLimit(access.entitlements, featureKey)
  ), [access.entitlements])

  const value = useMemo(() => ({
    ...access,
    loading: loading || tenantLoading,
    error,
    can,
    hasFeature: can,
    limit,
    getLimit: limit,
    refreshEntitlements
  }), [access, loading, tenantLoading, error, can, limit, refreshEntitlements])

  return (
    <EntitlementsContext.Provider value={value}>
      {children}
    </EntitlementsContext.Provider>
  )
}
