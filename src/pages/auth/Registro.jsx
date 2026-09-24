import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { 
  Building2, Mail, Lock, User, Phone, Eye, EyeOff, 
  CheckCircle, AlertCircle, ArrowRight, Loader
} from 'lucide-react'

export default function Registro() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [aceiteTermos, setAceiteTermos] = useState(false)
  
  const [formData, setFormData] = useState({
    nome: '',
    empresa: '',
    email: '',
    telefone: '',
    senha: '',
    confirmarSenha: '',
    produtos: ['conciliacao']
  })

  const [errors, setErrors] = useState({})

  // Validações em tempo real
  const validateField = (name, value) => {
    const newErrors = { ...errors }
    
    switch(name) {
      case 'nome':
        if (!value.trim()) newErrors.nome = 'Nome é obrigatório'
        else if (value.length < 3) newErrors.nome = 'Nome deve ter pelo menos 3 caracteres'
        else delete newErrors.nome
        break
      case 'empresa':
        if (!value.trim()) newErrors.empresa = 'Nome da empresa é obrigatório'
        else delete newErrors.empresa
        break
      case 'email':
        if (!value) newErrors.email = 'Email é obrigatório'
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) newErrors.email = 'Email inválido'
        else delete newErrors.email
        break
      case 'senha':
        if (!value) newErrors.senha = 'Senha é obrigatória'
        else if (value.length < 6) newErrors.senha = 'Senha deve ter pelo menos 6 caracteres'
        else delete newErrors.senha
        break
      case 'confirmarSenha':
        if (value !== formData.senha) newErrors.confirmarSenha = 'As senhas não coincidem'
        else delete newErrors.confirmarSenha
        break
    }
    
    setErrors(newErrors)
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
    validateField(name, value)
  }

  const getPasswordStrength = (password) => {
    if (!password) return { strength: 0, label: '', color: '' }
    
    let strength = 0
    if (password.length >= 6) strength++
    if (password.match(/[a-z]+/)) strength++
    if (password.match(/[A-Z]+/)) strength++
    if (password.match(/[0-9]+/)) strength++
    if (password.match(/[!@#$%^&*(),.?":{}|<>]+/)) strength++
    
    const levels = [
      { label: 'Muito fraca', color: 'bg-red-500' },
      { label: 'Fraca', color: 'bg-orange-500' },
      { label: 'Média', color: 'bg-yellow-500' },
      { label: 'Forte', color: 'bg-green-500' },
      { label: 'Muito forte', color: 'bg-green-600' }
    ]
    
    return { 
      strength, 
      label: levels[Math.min(strength - 1, 4)]?.label || 'Muito fraca',
      color: levels[Math.min(strength - 1, 4)]?.color || 'bg-red-500'
    }
  }

  const passwordStrength = getPasswordStrength(formData.senha)

  const handleSubmit = async (e) => {
    e.preventDefault()
    
    // Validar todos os campos
    const fields = ['nome', 'empresa', 'email', 'senha', 'confirmarSenha']
    fields.forEach(field => validateField(field, formData[field]))
    
    if (Object.keys(errors).length > 0) {
      setError('Por favor, corrija os erros no formulário')
      return
    }
    
    if (!formData.produtos?.length) {
      setError('Selecione ao menos um produto MedSync.')
      return
    }

    if (!aceiteTermos) {
      setError('Você deve aceitar os termos de uso')
      return
    }
    
    setLoading(true)
    setError('')

    try {
      // 1. Criar usuário no Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.senha,
        options: {
          data: {
            nome: formData.nome,
            empresa: formData.empresa,
            telefone: formData.telefone,
            produtos_interesse: formData.produtos
          },
          emailRedirectTo: `${window.location.origin}/login`
        }
      })

      if (authError) {
        if (authError.message.includes('already registered')) {
          throw new Error('Este email já está cadastrado')
        }
        throw authError
      }

      // 2. O trigger handle_new_user() já cria tenant e profile automaticamente
      // Mas vamos atualizar com dados adicionais
      if (authData.user) {
        // Atualizar profile com telefone
        await supabase
          .from('profiles')
          .update({ 
            telefone: formData.telefone,
            nome_completo: formData.nome
          })
          .eq('id', authData.user.id)
      }

      setSuccess(true)
      
      // Redirecionar após 3 segundos
      setTimeout(() => {
        navigate('/login', { 
          state: { 
            message: 'Conta criada com sucesso! Faça login para continuar.',
            email: formData.email 
          }
        })
      }, 3000)

    } catch (err) {
      console.error('Erro no registro:', err)
      setError(err.message || 'Erro ao criar conta. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md text-center">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="w-10 h-10 text-green-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Conta Criada!</h2>
          <p className="text-gray-600 mb-6">
            Enviamos um email de confirmação para <strong>{formData.email}</strong>.
            Verifique sua caixa de entrada para ativar sua conta.
          </p>
          <p className="text-sm text-gray-500 mb-6">
            Você será redirecionado para o login em instantes...
          </p>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-700"
          >
            Ir para o Login
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-8 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-6">
          <Link to="/" className="inline-flex items-center justify-center w-12 h-12 bg-blue-600 rounded-xl mb-4">
            <Building2 className="w-6 h-6 text-white" />
          </Link>
          <h1 className="text-2xl lg:text-3xl font-bold text-gray-900">Crie sua conta</h1>
          <p className="text-gray-600 mt-1">
            Uma conta MedSync, produtos contratados separadamente
          </p>
        </div>

        {/* Card do Formulário */}
        <div className="bg-white rounded-2xl shadow-xl p-6 lg:p-8">
          {/* Seleção de produtos */}
          <div className="rounded-xl border border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50 p-4 mb-6">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                <CheckCircle className="w-5 h-5 text-blue-600" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-blue-900">Quais produtos você quer usar?</h3>
                <p className="text-sm text-blue-700 mt-0.5">
                  Você pode contratar um produto ou usar os dois integrados no mesmo ambiente.
                </p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {[
                    ['conciliacao', 'MedSync Conciliação', 'Recebimentos, glosas, recursos e fechamento financeiro.'],
                    ['clinica', 'MedSync Clínica', 'Agenda, atendimento, prontuário, autorizações e faturamento TISS.'],
                  ].map(([key, label, description]) => {
                    const checked = formData.produtos.includes(key)
                    return (
                      <label key={key} className={`cursor-pointer rounded-xl border p-3 transition ${checked ? 'border-blue-400 bg-white shadow-sm' : 'border-blue-100 bg-white/50'}`}>
                        <div className="flex items-start gap-2">
                          <input
                            type="checkbox"
                            className="mt-1"
                            checked={checked}
                            onChange={(event) => setFormData((current) => ({
                              ...current,
                              produtos: event.target.checked
                                ? [...new Set([...current.produtos, key])]
                                : current.produtos.filter((item) => item !== key)
                            }))}
                          />
                          <span>
                            <span className="block text-sm font-semibold text-blue-950">{label}</span>
                            <span className="mt-0.5 block text-xs leading-5 text-blue-700">{description}</span>
                          </span>
                        </div>
                      </label>
                    )
                  })}
                </div>
                <p className="mt-3 text-xs text-blue-700">
                  Condições de trial, limites e preços seguem o plano publicado para cada produto.
                </p>
              </div>
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Nome Completo */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Nome Completo *
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  name="nome"
                  value={formData.nome}
                  onChange={handleChange}
                  className={`w-full pl-10 pr-3 py-2.5 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    errors.nome ? 'border-red-300' : 'border-gray-300'
                  }`}
                  placeholder="Dr. João Silva"
                />
              </div>
              {errors.nome && (
                <p className="text-xs text-red-600 mt-1">{errors.nome}</p>
              )}
            </div>

            {/* Nome da Empresa */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Nome da Empresa/Grupo *
              </label>
              <div className="relative">
                <Building2 className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  name="empresa"
                  value={formData.empresa}
                  onChange={handleChange}
                  className={`w-full pl-10 pr-3 py-2.5 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    errors.empresa ? 'border-red-300' : 'border-gray-300'
                  }`}
                  placeholder="Hospital Santa Casa"
                />
              </div>
              {errors.empresa && (
                <p className="text-xs text-red-600 mt-1">{errors.empresa}</p>
              )}
            </div>

            {/* Email e Telefone */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Email *
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    className={`w-full pl-10 pr-3 py-2.5 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                      errors.email ? 'border-red-300' : 'border-gray-300'
                    }`}
                    placeholder="contato@hospital.com"
                  />
                </div>
                {errors.email && (
                  <p className="text-xs text-red-600 mt-1">{errors.email}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Telefone
                </label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="tel"
                    name="telefone"
                    value={formData.telefone}
                    onChange={handleChange}
                    className="w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="(11) 99999-9999"
                  />
                </div>
              </div>
            </div>

            {/* Senha */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Senha *
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  name="senha"
                  value={formData.senha}
                  onChange={handleChange}
                  className={`w-full pl-10 pr-10 py-2.5 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    errors.senha ? 'border-red-300' : 'border-gray-300'
                  }`}
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2"
                >
                  {showPassword ? (
                    <EyeOff className="w-5 h-5 text-gray-400" />
                  ) : (
                    <Eye className="w-5 h-5 text-gray-400" />
                  )}
                </button>
              </div>
              
              {/* Indicador de força da senha */}
              {formData.senha && (
                <div className="mt-2">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 bg-gray-200 rounded-full">
                      <div 
                        className={`h-1.5 rounded-full transition-all ${passwordStrength.color}`}
                        style={{ width: `${(passwordStrength.strength / 5) * 100}%` }}
                      />
                    </div>
                    <span className="text-xs text-gray-600">{passwordStrength.label}</span>
                  </div>
                </div>
              )}
              
              {errors.senha && (
                <p className="text-xs text-red-600 mt-1">{errors.senha}</p>
              )}
            </div>

            {/* Confirmar Senha */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Confirmar Senha *
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  name="confirmarSenha"
                  value={formData.confirmarSenha}
                  onChange={handleChange}
                  className={`w-full pl-10 pr-10 py-2.5 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    errors.confirmarSenha ? 'border-red-300' : 'border-gray-300'
                  }`}
                  placeholder="••••••••"
                />
              </div>
              {errors.confirmarSenha && (
                <p className="text-xs text-red-600 mt-1">{errors.confirmarSenha}</p>
              )}
            </div>

            {/* Aceite dos Termos */}
            <div className="pt-2">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={aceiteTermos}
                  onChange={(e) => setAceiteTermos(e.target.checked)}
                  className="w-4 h-4 mt-0.5 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                />
                <span className="text-sm text-gray-600">
                  Eu li e aceito os{' '}
                  <Link to="/termos" className="text-blue-600 hover:underline">Termos de Uso</Link>
                  {' '}e a{' '}
                  <Link to="/privacidade" className="text-blue-600 hover:underline">Política de Privacidade</Link>
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed font-medium flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader className="w-4 h-4 animate-spin" />
                  Criando conta...
                </>
              ) : (
                <>
                  Começar Teste Grátis
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-gray-600">
            Já tem uma conta?{' '}
            <Link to="/login" className="text-blue-600 hover:underline font-medium">
              Fazer login
            </Link>
          </p>

          <div className="mt-4 text-center">
            <Link to="/" className="text-sm text-gray-500 hover:text-gray-700">
              ← Voltar para página inicial
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}