import { useCallback, useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { Building2, Mail, Lock, Eye, EyeOff, Loader, Sparkles, AlertCircle } from 'lucide-react'
import toast from 'react-hot-toast'

export default function Login() {
  const navigate = useNavigate()
  const {
    login,
    logout,
    user,
    profile,
    profileError,
    loading: authLoading,
    isPlatformAdmin,
    platformAccessLoading
  } = useAuth()
  const {
    tenantAtual,
    tenantError,
    loading: tenantLoading,
    refreshTenant
  } = useTenant()

  const [loading, setLoading] = useState(false)
  const [magicLinkLoading, setMagicLinkLoading] = useState(false)
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [magicLinkSent, setMagicLinkSent] = useState(false)
  const [formData, setFormData] = useState({ email: '', senha: '' })

  const redirecionarPorTipoUsuario = useCallback(() => {
    if (!profile || !tenantAtual || platformAccessLoading) return
    navigate(isPlatformAdmin ? '/dashboard-saas' : '/dashboard', { replace: true })
  }, [navigate, profile, tenantAtual, isPlatformAdmin, platformAccessLoading])

  useEffect(() => {
    if (authLoading || platformAccessLoading || tenantLoading || tenantError) return
    if (user && profile && tenantAtual) redirecionarPorTipoUsuario()
  }, [
    user,
    profile,
    tenantAtual,
    authLoading,
    platformAccessLoading,
    tenantLoading,
    tenantError,
    redirecionarPorTipoUsuario
  ])

  useEffect(() => {
    if (!authLoading && user && !profile && profileError) {
      setError(profileError)
    }
  }, [authLoading, user, profile, profileError])

  useEffect(() => {
    const handleMagicLink = async () => {
      const params = new URLSearchParams(window.location.search)
      const tokenHash = params.get('token_hash')
      const type = params.get('type')

      if (!tokenHash || type !== 'magiclink') return

      setLoading(true)
      try {
        const { error: verifyError } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: 'magiclink'
        })

        if (verifyError) throw verifyError
        toast.success('Login realizado com sucesso!')
      } catch (err) {
        console.error('Erro no magic link:', err)
        setError('Link inválido ou expirado. Solicite um novo link.')
        toast.error('Link inválido ou expirado')
      } finally {
        setLoading(false)
        window.history.replaceState({}, document.title, '/login')
      }
    }

    void handleMagicLink()
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const { error: signInError } = await login(formData.email, formData.senha)
      if (signInError) throw signInError
      // O AuthContext carrega profile + privilégio de platform admin fora do
      // callback do Supabase. O redirecionamento ocorre quando tudo fecha.
    } catch (err) {
      console.error('Erro no login:', err)
      setError(err?.message || 'Email ou senha inválidos')
    } finally {
      setLoading(false)
    }
  }

  const handleMagicLink = async (e) => {
    e.preventDefault()
    if (!formData.email) {
      setError('Digite seu email para receber o link mágico')
      return
    }

    setMagicLinkLoading(true)
    setError('')

    try {
      const { error: magicError } = await supabase.auth.signInWithOtp({
        email: formData.email,
        options: {
          emailRedirectTo: `${window.location.origin}/login`
        }
      })

      if (magicError) throw magicError

      setMagicLinkSent(true)
      toast.success(`Link mágico enviado para ${formData.email}!`)
    } catch (err) {
      console.error('Erro no magic link:', err)
      setError(err?.message || 'Erro ao enviar link mágico')
      toast.error('Erro ao enviar link mágico')
    } finally {
      setMagicLinkLoading(false)
    }
  }

  if (!authLoading && user && !profile && profileError) {
    return (
      <div className="flex items-center justify-center min-h-screen p-4 bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md text-center">
          <AlertCircle className="w-12 h-12 text-amber-500 mx-auto mb-4" />
          <h1 className="text-xl font-bold text-gray-900">Acesso não configurado</h1>
          <p className="text-sm text-gray-600 mt-2">{profileError}</p>
          <button
            type="button"
            onClick={() => void logout()}
            className="mt-6 w-full bg-gray-900 text-white py-2.5 rounded-lg hover:bg-gray-800"
          >
            Sair e usar outra conta
          </button>
        </div>
      </div>
    )
  }

  if (!authLoading && user && profile && tenantError) {
    return (
      <div className="flex items-center justify-center min-h-screen p-4 bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md text-center">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h1 className="text-xl font-bold text-gray-900">Não foi possível carregar a organização</h1>
          <p className="text-sm text-gray-600 mt-2">{tenantError}</p>
          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={() => void refreshTenant()}
              className="flex-1 bg-blue-600 text-white py-2.5 rounded-lg hover:bg-blue-700"
            >
              Tentar novamente
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="flex-1 border border-gray-300 py-2.5 rounded-lg hover:bg-gray-50"
            >
              Sair
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (user && (authLoading || platformAccessLoading || !profile || tenantLoading || !tenantAtual)) {
    const etapa = authLoading || !profile
      ? 'Validando seu perfil de acesso...'
      : platformAccessLoading
        ? 'Validando permissões administrativas...'
        : 'Carregando sua organização...'

    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">{etapa}</p>
        </div>
      </div>
    )
  }

  if (!authLoading && !platformAccessLoading && user && profile && tenantAtual && !tenantLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Redirecionando...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex items-center justify-center min-h-screen p-4 bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl mb-4 shadow-lg">
            <Building2 className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Bem-vindo de volta</h1>
          <p className="text-gray-600 mt-1">Entre com suas credenciais</p>
        </div>

        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-lg mb-4 text-sm border border-red-200">
            {error}
          </div>
        )}

        {magicLinkSent && (
          <div className="bg-green-50 text-green-700 p-3 rounded-lg mb-4 text-sm border border-green-200">
            <p className="font-medium">✨ Link mágico enviado!</p>
            <p className="text-xs mt-1">
              Enviamos um link de acesso para <strong>{formData.email}</strong>. Verifique sua caixa de entrada e spam.
            </p>
          </div>
        )}

        <div className="flex border-b mb-6">
          <button className="flex-1 py-2 text-center font-medium text-blue-600 border-b-2 border-blue-600">
            Senha
          </button>
          <button
            type="button"
            onClick={() => setMagicLinkSent(false)}
            className="flex-1 py-2 text-center font-medium text-gray-500 hover:text-gray-700"
          >
            Link Mágico
          </button>
        </div>

        <div className="bg-blue-50 p-3 rounded-lg mb-4 text-sm border border-blue-200">
          <p className="text-blue-800 font-medium mb-1">🔐 Acessos disponíveis:</p>
          <ul className="text-xs text-blue-700 space-y-1">
            <li>• <strong>Cliente:</strong> Acesso ao sistema de conciliação</li>
            <li>• <strong>Gestor SaaS:</strong> Acesso global exclusivo da equipe MedSync</li>
          </ul>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="email"
                className="w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="seu@email.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
                autoComplete="email"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Senha</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                className="w-full pl-10 pr-10 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="••••••••"
                value={formData.senha}
                onChange={(e) => setFormData({ ...formData, senha: e.target.value })}
                required
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="absolute right-3 top-1/2 -translate-y-1/2"
              >
                {showPassword
                  ? <EyeOff className="w-5 h-5 text-gray-400" />
                  : <Eye className="w-5 h-5 text-gray-400" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <label className="flex items-center">
              <input type="checkbox" className="w-4 h-4 text-blue-600 rounded border-gray-300" />
              <span className="ml-2 text-sm text-gray-600">Lembrar-me</span>
            </label>
            <Link to="/esqueci-senha" className="text-sm text-blue-600 hover:underline">
              Esqueceu a senha?
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white py-2.5 rounded-lg hover:from-blue-700 hover:to-blue-800 transition disabled:opacity-50 disabled:cursor-not-allowed font-medium shadow-md"
          >
            {loading ? (
              <span className="flex items-center justify-center">
                <Loader className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" />
                Entrando...
              </span>
            ) : 'Entrar com senha'}
          </button>
        </form>

        <div className="mt-4">
          <button
            type="button"
            onClick={handleMagicLink}
            disabled={magicLinkLoading || !formData.email}
            className="w-full border border-gray-300 text-gray-700 py-2.5 rounded-lg hover:bg-gray-50 transition disabled:opacity-50 disabled:cursor-not-allowed font-medium flex items-center justify-center gap-2"
          >
            {magicLinkLoading
              ? <Loader className="animate-spin h-4 w-4" />
              : <Sparkles className="w-4 h-4" />}
            Enviar Link Mágico
          </button>
          <p className="text-xs text-gray-500 text-center mt-2">Receba um link no email para acessar sem senha</p>
        </div>

        <p className="mt-6 text-center text-sm text-gray-600">
          Não tem uma conta?{' '}
          <Link to="/registro" className="text-blue-600 hover:underline font-medium">
            Criar conta grátis
          </Link>
        </p>

        <p className="mt-4 text-center text-xs text-gray-400">
          MedSync v2.0.0 • Sistema de Conciliação Hospitalar
        </p>
      </div>
    </div>
  )
}