import { createContext, useContext, useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase/client'

const AuthContext = createContext({})
const PROFILE_CACHE_KEY = 'user_profile'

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

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [profileError, setProfileError] = useState(null)

  const loadProfile = useCallback(async (userId, { useCache = true } = {}) => {
    if (!userId) {
      setProfile(null)
      setProfileError(null)
      setLoading(false)
      return null
    }

    if (useCache) {
      const cached = getCachedProfile(userId)
      if (cached) setProfile(cached)
    }

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle()

      if (error) throw error

      // A associação usuário/tenant/role é uma decisão de segurança e deve ser
      // criada no servidor (trigger/RPC/Edge Function), nunca pelo navegador.
      if (!data) {
        localStorage.removeItem(PROFILE_CACHE_KEY)
        setProfile(null)
        setProfileError('Seu usuário ainda não possui um perfil de acesso configurado.')
        return null
      }

      setProfile(data)
      setProfileError(null)
      localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(data))
      return data
    } catch (error) {
      console.error('Erro ao carregar perfil:', error)
      setProfileError('Não foi possível validar seu perfil de acesso.')
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let isMounted = true

    const initializeAuth = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession()
        if (error) throw error
        if (!isMounted) return

        if (session?.user) {
          setUser(session.user)
          await loadProfile(session.user.id)
        } else {
          setUser(null)
          setProfile(null)
          setLoading(false)
        }
      } catch (error) {
        console.error('Erro ao inicializar autenticação:', error)
        if (isMounted) {
          setUser(null)
          setProfile(null)
          setLoading(false)
        }
      }
    }

    initializeAuth()

    const { data: listener } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!isMounted) return

      if (event === 'SIGNED_OUT' || !session?.user) {
        setUser(null)
        setProfile(null)
        setProfileError(null)
        setLoading(false)
        localStorage.removeItem(PROFILE_CACHE_KEY)
        return
      }

      if (['SIGNED_IN', 'TOKEN_REFRESHED', 'USER_UPDATED', 'INITIAL_SESSION'].includes(event)) {
        setUser(session.user)
        await loadProfile(session.user.id, { useCache: event === 'SIGNED_IN' })
      }
    })

    return () => {
      isMounted = false
      listener?.subscription?.unsubscribe()
    }
  }, [loadProfile])

  const login = async (email, password) => {
    setProfileError(null)
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    return { data, error }
  }

  const logout = useCallback(async () => {
    try {
      await supabase.auth.signOut()
    } finally {
      setUser(null)
      setProfile(null)
      setProfileError(null)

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
  }, [])

  const refreshProfile = useCallback(async () => {
    if (!user?.id) return null
    return loadProfile(user.id, { useCache: false })
  }, [loadProfile, user?.id])

  const value = useMemo(() => ({
    user,
    profile,
    loading,
    profileError,
    login,
    logout,
    // Compatibilidade com componentes antigos que ainda usam signOut.
    signOut: logout,
    refreshProfile
  }), [user, profile, loading, profileError, logout, refreshProfile])

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}
