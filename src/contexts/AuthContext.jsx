import { createContext, useContext, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase/client'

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
    setLoading(false)
    localStorage.removeItem(PROFILE_CACHE_KEY)
  }, [])

  const loadProfile = useCallback(async (userId, { useCache = true, retryIfMissing = true } = {}) => {
    if (!userId) {
      setProfile(null)
      setProfileError(null)
      setLoading(false)
      return null
    }

    const requestId = ++profileRequestRef.current
    setLoading(true)
    setProfileError(null)

    if (useCache) {
      const cached = getCachedProfile(userId)
      if (cached) {
        profileReadyUserIdRef.current = userId
        setProfile(cached)
      }
    }

    const fetchProfile = async () => {
      const query = supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle()

      return withTimeout(
        query,
        AUTH_TIMEOUT_MS,
        'Tempo excedido ao validar o perfil de acesso.'
      )
    }

    try {
      let { data, error } = await fetchProfile()

      // Após signInWithPassword o evento SIGNED_IN pode chegar antes de o cliente
      // começar a enviar o novo access token nas consultas PostgREST. Nesse caso a
      // primeira leitura pode retornar 200 sem linha por RLS. Repetimos uma vez,
      // já com a sessão persistida, antes de bloquear o acesso.
      if (!error && !data && retryIfMissing) {
        await delay(PROFILE_RETRY_DELAY_MS)
        if (requestId !== profileRequestRef.current) return null
        ;({ data, error } = await fetchProfile())
      }

      if (requestId !== profileRequestRef.current) return null
      if (error) throw error

      // A associação usuário/tenant/role é uma decisão de segurança e deve ser
      // criada no servidor (trigger/RPC/Edge Function), nunca pelo navegador.
      if (!data) {
        localStorage.removeItem(PROFILE_CACHE_KEY)
        profileReadyUserIdRef.current = null
        setProfile(null)
        setProfileError('Seu usuário ainda não possui um perfil de acesso configurado.')
        return null
      }

      profileReadyUserIdRef.current = userId
      setProfile(data)
      setProfileError(null)
      localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(data))
      return data
    } catch (error) {
      if (requestId !== profileRequestRef.current) return null
      console.error('Erro ao carregar perfil:', error)
      setProfile(null)
      setProfileError(error?.message || 'Não foi possível validar seu perfil de acesso.')
      return null
    } finally {
      if (requestId === profileRequestRef.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    let isMounted = true

    const scheduleProfileLoad = (sessionUser, useCache) => {
      // Não executa queries do Supabase dentro do callback síncrono de
      // onAuthStateChange. Isso evita deadlock da fila interna do Auth.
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

      // TOKEN_REFRESHED e SIGNED_IN da mesma sessão não devem desmontar a rota.
      // O Supabase pode confirmar novamente uma sessão já autenticada quando a aba
      // volta ao foco; nesse caso preservamos a página e todo o estado local.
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
      // Não depender apenas da ordem de entrega do onAuthStateChange para liberar
      // a rota. A própria conclusão do sign-in confirma que já existe sessão.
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

  const refreshProfile = useCallback(async () => {
    if (!user?.id) return null
    return loadProfile(user.id, { useCache: false, retryIfMissing: true })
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
  }), [user, profile, loading, profileError, login, logout, refreshProfile])

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}
