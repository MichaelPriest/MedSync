import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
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
  const [resolvedUserId, setResolvedUserId] = useState(null)
  const requestRef = useRef(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const refreshEntitlements = useCallback(async () => {
    const request = ++requestRef.current
    if (!tenantAtual?.id || !user?.id) {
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
      setResolvedUserId(null)
      setError(null)
      setLoading(false)
      return
    }

    const targetTenantId = tenantAtual.id
    setLoading(true)
    setError(null)
    try {
      const resolved = await planosService.resolveTenantAccess(tenantAtual, { userEmail: user?.email || null })
      if (request !== requestRef.current) return
      setAccess(resolved)
      setResolvedTenantId(targetTenantId)
      setResolvedUserId(user.id)
      if (resolved.error) setError(resolved.error)
    } catch (err) {
      if (request !== requestRef.current) return
      console.error('Erro ao carregar entitlements:', err)
      setAccess({ plan: null, subscription: null, planSlug: null, entitlements: {}, products: {}, activeProducts: [], enforcementEnabled: true, source: 'error' })
      setError(err)
      setResolvedTenantId(targetTenantId)
      setResolvedUserId(user.id)
    } finally {
      if (request === requestRef.current) setLoading(false)
    }
  }, [tenantAtual, user?.id, user?.email])

  useEffect(() => {
    if (tenantLoading) return
    void refreshEntitlements()
    return () => { requestRef.current += 1 }
  }, [tenantLoading, refreshEntitlements])

  const staleTenant = Boolean(tenantAtual?.id && (resolvedTenantId !== tenantAtual.id || resolvedUserId !== user?.id))
  const ready = Boolean(user?.id && tenantAtual?.id && !staleTenant && !tenantLoading && !error)

  const can = useCallback((featureKey) => (
    ready && hasEntitlement(access.entitlements, featureKey)
  ), [access.entitlements, ready])

  const limit = useCallback((featureKey) => (
    ready ? entitlementLimit(access.entitlements, featureKey) : 0
  ), [access.entitlements, ready])

  const hasProduct = useCallback((productKey) => (
    Boolean(ready && productKey && access.products?.[productKey] && access.activeProducts?.includes(productKey))
  ), [access.products, access.activeProducts, ready])

  const value = useMemo(() => ({
    ...access,
    ...(!ready ? { plan: null, subscription: null, planSlug: null, entitlements: {}, products: {}, activeProducts: [] } : {}),
    loading: loading || tenantLoading || staleTenant,
    error,
    can,
    hasFeature: can,
    hasProduct,
    limit,
    getLimit: limit,
    refreshEntitlements
  }), [access, loading, tenantLoading, staleTenant, ready, error, can, hasProduct, limit, refreshEntitlements])

  return (
    <EntitlementsContext.Provider value={value}>
      {children}
    </EntitlementsContext.Provider>
  )
}
