import { createContext, useContext, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase, leaveCompany, validateCompanySession } from '../lib/supabase/client'
import { isTransientAuthNetworkError, PROFILE_NETWORK_RETRY_DELAYS_MS } from '../utils/authNetworkResilience.js'

const AuthContext = createContext({})
const PROFILE_CACHE_KEY = 'user_profile'
const AUTH_TIMEOUT_MS = 12000
const PROFILE_RETRY_DELAY_MS = 250

export function useAuth() {
  return useContext(AuthContext)
}

const getCachedProfile = (userId) => {
  try {
    const cached = localStorage.getItem(PROFILE_CACHE_KEY)
    if (!cached) return null
    const parsed = JSON.parse(cached)
    return parsed?.id === userId ? parsed : null
  } catch {
    localStorage.removeItem(PROFILE_CACHE_KEY)
    return null
  }
}

const withTimeout = (promise, ms, message) => {
  let timeoutId
  const timeout = new Promise((_, reject) => {
    timeoutId = window.setTimeout(() => reject(new Error(message)), ms)
  })

  return Promise.race([promise, timeout]).finally(() => window.clearTimeout(timeoutId))
}

const delay = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms))

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [profileError, setProfileError] = useState(null)
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false)
  const [platformAccessLoading, setPlatformAccessLoading] = useState(false)
  const profileRequestRef = useRef(0)
  const activeUserIdRef = useRef(null)
  const profileReadyUserIdRef = useRef(null)

  const clearAuthState = useCallback(() => {
    profileRequestRef.current += 1
    activeUserIdRef.current = null
    profileReadyUserIdRef.current = null
    setUser(null)
    setProfile(null)
    setProfileError(null)
    setIsPlatformAdmin(false)
    setPlatformAccessLoading(false)
    setLoading(false)
    localStorage.removeItem(PROFILE_CACHE_KEY)
  }, [])

  const loadPlatformAccess = useCallback(async () => {
    setPlatformAccessLoading(true)
    try {
      const { data, error } = await withTimeout(
        supabase
          .from('current_platform_access')
          .select('is_platform_admin')
          .maybeSingle(),
        AUTH_TIMEOUT_MS,
        'Tempo excedido ao validar o acesso administrativo da plataforma.'
      )

      if (error) throw error
      const allowed = data?.is_platform_admin === true
      setIsPlatformAdmin(allowed)
      return allowed
    } catch (error) {
      console.warn('Não foi possível validar o acesso de platform admin:', error)
      setIsPlatformAdmin(false)
      return false
    } finally {
      setPlatformAccessLoading(false)
    }
  }, [])

  const loadProfile = useCallback(async (userId, { useCache = true, retryIfMissing = true } = {}) => {
    if (!userId) {
      setProfile(null)
      setProfileError(null)
      setIsPlatformAdmin(false)
      setPlatformAccessLoading(false)
      setLoading(false)
      return null
    }

    const requestId = ++profileRequestRef.current
    let cachedProfile = null
    setLoading(true)
    setProfileError(null)
    setPlatformAccessLoading(true)

    if (useCache) {
      cachedProfile = getCachedProfile(userId)
      if (cachedProfile) {
        profileReadyUserIdRef.current = userId
        setProfile(cachedProfile)
      }
    }

    const fetchProfile = async () => {
      try {
        const query = supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle()

        return await withTimeout(
          query,
          AUTH_TIMEOUT_MS,
          'Tempo excedido ao validar o perfil de acesso.'
        )
      } catch (error) {
        return { data: null, error }
      }
    }

    const fetchProfileWithNetworkRetry = async () => {
      let result = await fetchProfile()

      for (let attempt = 0; result?.error && isTransientAuthNetworkError(result.error) && attempt < PROFILE_NETWORK_RETRY_DELAYS_MS.length; attempt += 1) {
        await delay(PROFILE_NETWORK_RETRY_DELAYS_MS[attempt])
        if (requestId !== profileRequestRef.current) return { cancelled: true }
        result = await fetchProfile()
      }

      return result
    }

    try {
      let result = await fetchProfileWithNetworkRetry()
      if (result?.cancelled) return null
      let { data, error } = result || {}

      if (!error && !data && retryIfMissing) {
        await delay(PROFILE_RETRY_DELAY_MS)
        if (requestId !== profileRequestRef.current) return null
        result = await fetchProfileWithNetworkRetry()
        if (result?.cancelled) return null
        ;({ data, error } = result || {})
      }

      if (requestId !== profileRequestRef.current) return null
      if (error) throw error

      if (!data) {
        localStorage.removeItem(PROFILE_CACHE_KEY)
        profileReadyUserIdRef.current = null
        setProfile(null)
        setProfileError('Seu usuário ainda não possui um perfil de acesso configurado.')
        setIsPlatformAdmin(false)
        setPlatformAccessLoading(false)
        return null
      }

      profileReadyUserIdRef.current = userId
      setProfile(data)
      setProfileError(null)
      localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(data))
      await loadPlatformAccess()
      return data
    } catch (error) {
      if (requestId !== profileRequestRef.current) return null

      if (cachedProfile && isTransientAuthNetworkError(error)) {
        console.warn('Falha temporária ao revalidar perfil; mantendo o último perfil validado:', error)
        profileReadyUserIdRef.current = userId
        setProfile(cachedProfile)
        setProfileError('Conexão temporariamente instável. O MedSync manteve o último perfil de acesso validado.')
        setIsPlatformAdmin(false)
        setPlatformAccessLoading(false)
        return cachedProfile
      }

      console.error('Erro ao carregar perfil:', error)
      setProfile(null)
      setProfileError(error?.message || 'Não foi possível validar seu perfil de acesso.')
      setIsPlatformAdmin(false)
      setPlatformAccessLoading(false)
      return null
    } finally {
      if (requestId === profileRequestRef.current) setLoading(false)
    }
  }, [loadPlatformAccess])

  useEffect(() => {
    let isMounted = true

    const scheduleProfileLoad = (sessionUser, useCache) => {
      window.setTimeout(() => {
        if (!isMounted || !sessionUser?.id) return
        void loadProfile(sessionUser.id, { useCache, retryIfMissing: true })
      }, 0)
    }

    const initializeAuth = async () => {
      try {
        const sessionPromise = supabase.auth.getSession()
        const { data: { session }, error } = await withTimeout(
          sessionPromise,
          AUTH_TIMEOUT_MS,
          'Tempo excedido ao restaurar a sessão.'
        )

        if (error) throw error
        if (!isMounted) return

        if (session?.user) {
          activeUserIdRef.current = session.user.id
          setUser(session.user)
          await loadProfile(session.user.id, { retryIfMissing: true })
        } else {
          clearAuthState()
        }
      } catch (error) {
        console.error('Erro ao inicializar autenticação:', error)
        if (isMounted) {
          setUser(null)
          setProfile(null)
          setProfileError(error?.message || 'Não foi possível restaurar sua sessão.')
          setIsPlatformAdmin(false)
          setPlatformAccessLoading(false)
          setLoading(false)
        }
      }
    }

    void initializeAuth()

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!isMounted) return

      if (event === 'SIGNED_OUT' || !session?.user) {
        clearAuthState()
        return
      }

      const nextUserId = session.user.id
      const sameUser = activeUserIdRef.current === nextUserId
      activeUserIdRef.current = nextUserId
      setUser(session.user)

      if (event === 'TOKEN_REFRESHED') return
      if (['SIGNED_IN', 'INITIAL_SESSION'].includes(event) && sameUser && profileReadyUserIdRef.current === nextUserId) {
        return
      }

      if (['SIGNED_IN', 'USER_UPDATED', 'INITIAL_SESSION'].includes(event)) {
        setLoading(true)
        scheduleProfileLoad(session.user, event === 'SIGNED_IN')
      }
    })

    return () => {
      isMounted = false
      profileRequestRef.current += 1
      listener?.subscription?.unsubscribe()
    }
  }, [clearAuthState, loadProfile])

  const login = useCallback(async (email, password) => {
    setProfileError(null)

    const result = await withTimeout(
      supabase.auth.signInWithPassword({ email, password }),
      AUTH_TIMEOUT_MS,
      'Tempo excedido ao autenticar. Tente novamente.'
    )

    if (!result?.error && result?.data?.user) {
      const signedUser = result.data.user
      activeUserIdRef.current = signedUser.id
      setUser(signedUser)
      await loadProfile(signedUser.id, { useCache: false, retryIfMissing: true })
    }

    return result
  }, [loadProfile])

  const logout = useCallback(async () => {
    try {
      await withTimeout(supabase.auth.signOut(), AUTH_TIMEOUT_MS, 'Tempo excedido ao sair da conta.')
    } catch (error) {
      console.warn('Falha ao encerrar sessão remotamente:', error)
    } finally {
      await leaveCompany().catch(() => {})
      clearAuthState()

      const keysToRemove = [
        PROFILE_CACHE_KEY,
        'unidadeAtual',
        'tenant_selecionado',
        'tenant_logo',
        'theme',
        'fontSize',
        'sidebar_collapsed',
        'saas_sidebar_collapsed'
      ]

      keysToRemove.forEach((key) => localStorage.removeItem(key))
    }
  }, [clearAuthState])

  useEffect(() => {
    if (!user?.app_metadata?.medsync_owner) return
    let live = true
    const verify = async () => {
      const valid = await validateCompanySession(user).catch(() => false)
      if (live && !valid) void logout()
    }
    void verify()
    const timer = setInterval(verify, 60000)
    window.addEventListener('focus', verify)
    return () => {
      live = false
      clearInterval(timer)
      window.removeEventListener('focus', verify)
    }
  }, [user, logout])

  const refreshProfile = useCallback(async () => {
    if (!user?.id) return null
    return loadProfile(user.id, { useCache: false, retryIfMissing: true })
  }, [loadProfile, user?.id])

  const refreshPlatformAccess = useCallback(async () => {
    if (!user?.id) {
      setIsPlatformAdmin(false)
      return false
    }
    return loadPlatformAccess()
  }, [loadPlatformAccess, user?.id])

  const value = useMemo(() => ({
    user,
    profile,
    loading,
    profileError,
    isPlatformAdmin,
    platformAccessLoading,
    login,
    logout,
    signOut: logout,
    refreshProfile,
    refreshPlatformAccess
  }), [
    user,
    profile,
    loading,
    profileError,
    isPlatformAdmin,
    platformAccessLoading,
    login,
    logout,
    refreshProfile,
    refreshPlatformAccess
  ])

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}