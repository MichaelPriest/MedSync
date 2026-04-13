import { createContext, useContext, useState, useEffect } from 'react'
import { supabase } from '../lib/supabase/client'

const AuthContext = createContext({})

export const useAuth = () => useContext(AuthContext)

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    checkUser()
    
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      console.log('🔄 Auth state changed:', _event, session?.user?.email)
      setUser(session?.user ?? null)
      if (session?.user) {
        loadProfile(session.user.id)
      } else {
        setProfile(null)
      }
    })

    return () => listener?.subscription.unsubscribe()
  }, [])

  const checkUser = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      console.log('🔍 Verificando sessão:', session?.user?.email || 'Nenhuma')
      
      if (session?.user) {
        setUser(session.user)
        await loadProfile(session.user.id)
      } else {
        setUser(null)
        setProfile(null)
      }
    } catch (error) {
      console.error('❌ Erro ao verificar usuário:', error)
    } finally {
      setLoading(false)
    }
  }

  const loadProfile = async (userId) => {
    try {
      console.log('👤 Carregando perfil para:', userId)
      
      // Buscar profile com TODOS os campos
      const { data, error } = await supabase
        .from('profiles')
        .select(`
          id,
          tenant_id,
          nome_completo,
          email,
          cargo,
          role,
          unidade_id,
          is_tenant_admin,
          avatar_url,
          configuracoes,
          created_at,
          updated_at,
          bio,
          telefone,
          status,
          ultimo_login,
          preferencias,
          tenants (
            id,
            nome,
            cnpj,
            email_administrativo,
            telefone,
            plano,
            status,
            data_criacao,
            data_expiracao_trial,
            configuracoes
          )
        `)
        .eq('id', userId)
        .single()
      
      if (error) {
        console.error('❌ Erro ao carregar perfil:', error)
        throw error
      }
      
      console.log('✅ Perfil carregado:', data)
      
      // Adicionar campos derivados para facilitar o uso
      const enrichedProfile = {
        ...data,
        avatar_url: data.avatar_url || null,
        cargo: data.cargo || '',
        bio: data.bio || '',
        telefone: data.telefone || '',
        status: data.status || 'ativo',
        preferencias: data.preferencias || {},
        configuracoes: data.configuracoes || {}
      }
      
      setProfile(enrichedProfile)
      
      // Salvar no localStorage para persistência
      localStorage.setItem('user_profile', JSON.stringify(enrichedProfile))
      
      // Atualizar ultimo_login
      await supabase
        .from('profiles')
        .update({ ultimo_login: new Date().toISOString() })
        .eq('id', userId)
        
    } catch (error) {
      console.error('❌ Erro ao carregar perfil:', error)
    }
  }

  const login = async (email, password) => {
    console.log('🔐 Tentando login:', email)
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    })
    
    if (error) {
      console.error('❌ Erro no login:', error.message)
      return { data, error }
    }
    
    console.log('✅ Login realizado:', data.user?.email)
    await loadProfile(data.user.id)
    
    return { data, error }
  }

  const logout = async () => {
    console.log('🚪 Fazendo logout...')
    await supabase.auth.signOut()
    setUser(null)
    setProfile(null)
    localStorage.removeItem('user_profile')
    localStorage.removeItem('unidadeAtual')
    localStorage.removeItem('tenant-storage')
  }

  const refreshProfile = async () => {
    if (user?.id) {
      await loadProfile(user.id)
    }
  }

  const updateProfile = async (updates) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', user.id)
        .select()
        .single()
      
      if (error) throw error
      
      setProfile(prev => ({ ...prev, ...data }))
      localStorage.setItem('user_profile', JSON.stringify({ ...profile, ...data }))
      
      return { data, error: null }
    } catch (error) {
      console.error('❌ Erro ao atualizar perfil:', error)
      return { data: null, error }
    }
  }

  const value = {
    user,
    profile,
    loading,
    login,
    logout,
    refreshProfile,
    updateProfile
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}