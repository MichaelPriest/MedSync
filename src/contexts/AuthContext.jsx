import { createContext, useContext, useState, useEffect } from 'react'
import { supabase } from '../lib/supabase/client'

const AuthContext = createContext({})

export function useAuth() {
  return useContext(AuthContext)
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let isMounted = true

    const initializeAuth = async () => {
      try {
        // Verificar sessão
        const { data: { session } } = await supabase.auth.getSession()
        
        if (!isMounted) return
        
        if (session?.user) {
          setUser(session.user)
          await loadProfile(session.user.id)
        } else {
          setLoading(false)
        }
      } catch (error) {
        console.error('Erro:', error)
        if (isMounted) setLoading(false)
      }
    }

    initializeAuth()

    const { data: listener } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!isMounted) return
      
      if (event === 'SIGNED_IN' && session?.user) {
        setUser(session.user)
        await loadProfile(session.user.id)
      } else if (event === 'SIGNED_OUT') {
        setUser(null)
        setProfile(null)
        setLoading(false)
        localStorage.removeItem('user_profile')
      }
    })

    return () => {
      isMounted = false
      listener?.subscription.unsubscribe()
    }
  }, [])

  const loadProfile = async (userId) => {
    try {
      // Tentar cache primeiro
      const cached = localStorage.getItem('user_profile')
      if (cached) {
        const parsed = JSON.parse(cached)
        if (parsed.id === userId) {
          setProfile(parsed)
          setLoading(false)
          return
        }
      }

      // Buscar do banco
      let { data: profile, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single()

      if (error && error.code === 'PGRST116') {
        // Perfil não existe, criar
        const { data: tenant } = await supabase
          .from('tenants')
          .select('id')
          .limit(1)
          .single()

        const { data: newProfile } = await supabase
          .from('profiles')
          .insert({
            id: userId,
            email: user?.email,
            nome_completo: user?.email?.split('@')[0],
            role: 'admin_grupo',
            tenant_id: tenant?.id,
            status: 'ativo'
          })
          .select()
          .single()

        profile = newProfile
      }

      if (profile) {
        setProfile(profile)
        localStorage.setItem('user_profile', JSON.stringify(profile))
      }
    } catch (error) {
      console.error('Erro ao carregar perfil:', error)
    } finally {
      setLoading(false)
    }
  }

  const login = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    return { data, error }
  }

  const logout = async () => {
    await supabase.auth.signOut()
    setUser(null)
    setProfile(null)

    const keysToRemove = [
      'user_profile',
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

  return (
    <AuthContext.Provider value={{ user, profile, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}
