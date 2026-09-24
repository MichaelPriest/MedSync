import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useTenant } from './TenantContext'
import { useAuth } from './AuthContext'
import { entitlementLimit, hasEntitlement, planosService } from '../services/planosService'

const EntitlementsContext = createContext({})

export function useEntitlements() {
  return useContext(EntitlementsContext)
}

export function EntitlementsProvider({ children }) {
  const { tenantAtual, loading: tenantLoading } = useTenant()
  const { user } = useAuth()
  const [access, setAccess] = useState({
    plan: null,
    subscription: null,
    planSlug: null,
    entitlements: {},
    products: {},
    activeProducts: [],
    enforcementEnabled: false,
    source: 'initial'
  })
  const [resolvedTenantId, setResolvedTenantId] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const refreshEntitlements = useCallback(async () => {
    if (!tenantAtual?.id) {
      setAccess({
        plan: null,
        subscription: null,
        planSlug: null,
        entitlements: {},
        products: {},
        activeProducts: [],
        enforcementEnabled: false,
        source: 'initial'
      })
      setResolvedTenantId(null)
      setError(null)
      setLoading(false)
      return
    }

    const targetTenantId = tenantAtual.id
    setLoading(true)
    setError(null)
    try {
      const resolved = await planosService.resolveTenantAccess(tenantAtual, { userEmail: user?.email || null })
      setAccess(resolved)
      setResolvedTenantId(targetTenantId)
      if (resolved.error) setError(resolved.error)
    } catch (err) {
      console.error('Erro ao carregar entitlements:', err)
      setError(err)
      setResolvedTenantId(targetTenantId)
    } finally {
      setLoading(false)
    }
  }, [tenantAtual, user?.email])

  useEffect(() => {
    if (tenantLoading) return
    void refreshEntitlements()
  }, [tenantLoading, refreshEntitlements])

  const staleTenant = Boolean(tenantAtual?.id && resolvedTenantId !== tenantAtual.id)

  const can = useCallback((featureKey) => (
    hasEntitlement(access.entitlements, featureKey)
  ), [access.entitlements])

  const limit = useCallback((featureKey) => (
    entitlementLimit(access.entitlements, featureKey)
  ), [access.entitlements])

  const hasProduct = useCallback((productKey) => (
    Boolean(productKey && access.products?.[productKey] && access.activeProducts?.includes(productKey))
  ), [access.products, access.activeProducts])

  const value = useMemo(() => ({
    ...access,
    loading: loading || tenantLoading || staleTenant,
    error,
    can,
    hasFeature: can,
    hasProduct,
    limit,
    getLimit: limit,
    refreshEntitlements
  }), [access, loading, tenantLoading, staleTenant, error, can, hasProduct, limit, refreshEntitlements])

  return (
    <EntitlementsContext.Provider value={value}>
      {children}
    </EntitlementsContext.Provider>
  )
}
