import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { 
  Check, X, FileText, 
  CreditCard, Loader, ArrowLeft,
  CheckCircle, AlertCircle
} from 'lucide-react'

export default function Planos() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { tenantAtual } = useTenant()
  const [loading, setLoading] = useState(false)
  const [selectedPlan, setSelectedPlan] = useState(null)
  const [billingCycle, setBillingCycle] = useState('monthly')
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [success, setSuccess] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState('credit')

  const planoAtual = tenantAtual?.plano || 'trial'

  const planos = [
    {
      nome: 'Trial',
      precoMensal: 0,
      precoAnual: 0,
      descricao: 'Perfeito para testar o sistema',
      features: [
        '1 unidade (hospital/clínica)',
        'Processamento de XML TISS',
        'Conciliação básica',
        '1 usuário',
        'Suporte por email'
      ],
      limitacoes: [
        'Sem relatórios avançados',
        'Sem API de integração'
      ],
      popular: false,
    },
    {
      nome: 'Basic',
      precoMensal: 297,
      precoAnual: 2970,
      descricao: 'Para clínicas em crescimento',
      features: [
        'Até 3 unidades',
        'Processamento ilimitado de XML',
        'Conciliação avançada',
        '5 usuários',
        'Relatórios personalizados',
        'Suporte prioritário'
      ],
      popular: false,
    },
    {
      nome: 'Pro',
      precoMensal: 597,
      precoAnual: 5970,
      descricao: 'Para grupos hospitalares',
      features: [
        'Até 10 unidades',
        'Processamento ilimitado de XML',
        'Conciliação com IA',
        'Usuários ilimitados',
        'Dashboard multi-unidade',
        'API de integração',
        'Suporte 24/7'
      ],
      popular: true,
    },
    {
      nome: 'Enterprise',
      precoMensal: null,
      precoAnual: null,
      descricao: 'Para grandes redes',
      features: [
        'Unidades ilimitadas',
        'SLA garantido',
        'Integrações personalizadas',
        'Treinamento dedicado',
        'Gerente de conta exclusivo',
        'Segurança avançada'
      ],
      popular: false,
    }
  ]

  const featuresComparison = [
    { name: 'Unidades', trial: '1', basic: '3', pro: '10', enterprise: 'Ilimitado' },
    { name: 'Usuários', trial: '1', basic: '5', pro: 'Ilimitado', enterprise: 'Ilimitado' },
    { name: 'Processamento XML', trial: '100/mês', basic: 'Ilimitado', pro: 'Ilimitado', enterprise: 'Ilimitado' },
    { name: 'Relatórios Avançados', trial: false, basic: true, pro: true, enterprise: true },
    { name: 'API de Integração', trial: false, basic: false, pro: true, enterprise: true },
    { name: 'Conciliação com IA', trial: false, basic: false, pro: true, enterprise: true },
    { name: 'Suporte', trial: 'Email', basic: 'Prioritário', pro: '24/7', enterprise: 'Dedicado' },
  ]

  const handleSelectPlan = (plano) => {
    if (plano.nome === 'Enterprise') {
      window.location.href = 'mailto:comercial@conciliasaas.com.br?subject=Plano Enterprise'
      return
    }
    if (plano.nome === 'Trial') {
      return
    }
    if (plano.nome.toLowerCase() === planoAtual) {
      return
    }
    setSelectedPlan(plano)
    setShowPaymentModal(true)
  }

  const handleConfirmPayment = async () => {
    setLoading(true)
    try {
      await new Promise(resolve => setTimeout(resolve, 2000))
      
      const { error } = await supabase
        .from('tenants')
        .update({ 
          plano: selectedPlan.nome.toLowerCase(),
          updated_at: new Date()
        })
        .eq('id', tenantAtual.id)
      
      if (error) throw error
      
      setSuccess(true)
      setShowPaymentModal(false)
      
      setTimeout(() => {
        navigate('/dashboard')
      }, 3000)
    } catch (error) {
      console.error('Erro ao processar pagamento:', error)
      alert('Erro ao processar pagamento. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  const getPreco = (plano) => {
    if (plano.precoMensal === null) return 'Personalizado'
    const preco = billingCycle === 'monthly' ? plano.precoMensal : plano.precoAnual / 12
    return `R$ ${preco.toFixed(0)}`
  }

  const getPrecoTotal = () => {
    if (!selectedPlan) return 0
    if (billingCycle === 'monthly') return selectedPlan.precoMensal
    return selectedPlan.precoAnual
  }

  if (success) {
    return (
      <div className="flex items-center justify-center p-4 min-h-[calc(100vh-200px)]">
        <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md text-center">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="w-10 h-10 text-green-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Assinatura Confirmada!</h2>
          <p className="text-gray-600 mb-6">
            Seu plano <strong>{selectedPlan?.nome}</strong> foi ativado com sucesso.
          </p>
          <p className="text-sm text-gray-500 mb-6">
            Você será redirecionado para o dashboard...
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <button
          onClick={() => navigate('/dashboard')}
          className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4"
        >
          <ArrowLeft className="w-5 h-5" />
          Voltar
        </button>
        <h1 className="text-2xl font-bold text-gray-900">Planos e Preços</h1>
        <p className="text-gray-600">Escolha o plano ideal para sua instituição</p>
      </div>

      {/* Plano Atual */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-2xl p-6 mb-8 text-white">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-blue-100 text-sm mb-1">Plano Atual</p>
            <p className="text-3xl font-bold">{planoAtual.toUpperCase()}</p>
          </div>
          <div className="text-right">
            <p className="text-blue-100 text-sm">Próxima cobrança</p>
            <p className="font-medium">15/05/2024</p>
          </div>
        </div>
      </div>

      {/* Billing Toggle */}
      <div className="flex justify-center mb-8">
        <div className="inline-flex items-center gap-3 bg-white rounded-full p-1 shadow-sm border">
          <button
            onClick={() => setBillingCycle('monthly')}
            className={`px-6 py-2 rounded-full text-sm font-medium transition ${
              billingCycle === 'monthly' 
                ? 'bg-blue-600 text-white' 
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            Mensal
          </button>
          <button
            onClick={() => setBillingCycle('yearly')}
            className={`px-6 py-2 rounded-full text-sm font-medium transition flex items-center gap-2 ${
              billingCycle === 'yearly' 
                ? 'bg-blue-600 text-white' 
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            Anual
            <span className="bg-green-500 text-white text-xs px-2 py-0.5 rounded-full">
              -20%
            </span>
          </button>
        </div>
      </div>

      {/* Cards de Planos */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
        {planos.map((plano) => (
          <div
            key={plano.nome}
            className={`bg-white rounded-2xl shadow-lg overflow-hidden relative ${
              plano.popular ? 'ring-2 ring-purple-500' : ''
            }`}
          >
            {plano.popular && (
              <div className="absolute top-0 right-0 bg-purple-500 text-white px-4 py-1 text-sm font-medium rounded-bl-lg">
                Mais Popular
              </div>
            )}
            
            <div className="p-6">
              <h3 className="text-xl font-bold text-gray-900 mb-2">{plano.nome}</h3>
              <p className="text-gray-600 text-sm mb-4">{plano.descricao}</p>
              
              <div className="mb-6">
                <span className="text-3xl font-bold text-gray-900">
                  {getPreco(plano)}
                </span>
                {plano.precoMensal !== null && (
                  <span className="text-gray-600">/mês</span>
                )}
              </div>
              
              <button
                onClick={() => handleSelectPlan(plano)}
                disabled={planoAtual === plano.nome.toLowerCase() || plano.nome === 'Trial'}
                className={`w-full py-2.5 rounded-lg font-medium transition ${
                  planoAtual === plano.nome.toLowerCase()
                    ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                    : plano.nome === 'Trial'
                      ? 'bg-gray-100 text-gray-500 cursor-not-allowed'
                      : plano.popular
                        ? 'bg-gradient-to-r from-purple-600 to-purple-700 text-white hover:from-purple-700 hover:to-purple-800'
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                }`}
              >
                {planoAtual === plano.nome.toLowerCase() ? 'Plano Atual' : 
                 plano.nome === 'Enterprise' ? 'Falar com Vendas' : 
                 plano.nome === 'Trial' ? 'Plano Trial' : 'Fazer Upgrade'}
              </button>
            </div>
            
            <div className="border-t p-6 bg-gray-50">
              <ul className="space-y-3">
                {plano.features.map((feature, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-sm">
                    <Check className="w-5 h-5 text-green-500 flex-shrink-0" />
                    <span className="text-gray-700">{feature}</span>
                  </li>
                ))}
                {plano.limitacoes?.map((limitacao, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-sm text-gray-400">
                    <X className="w-5 h-5 text-gray-400 flex-shrink-0" />
                    <span>{limitacao}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>

      {/* Tabela Comparativa */}
      <div className="bg-white rounded-2xl shadow-lg overflow-hidden">
        <div className="p-6 border-b">
          <h2 className="text-xl font-bold text-gray-900">Comparativo de Funcionalidades</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left py-4 px-6 text-sm font-medium text-gray-500">Funcionalidade</th>
                <th className="text-center py-4 px-6 text-sm font-medium text-gray-500">Trial</th>
                <th className="text-center py-4 px-6 text-sm font-medium text-gray-500">Basic</th>
                <th className="text-center py-4 px-6 text-sm font-medium text-gray-500">Pro</th>
                <th className="text-center py-4 px-6 text-sm font-medium text-gray-500">Enterprise</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {featuresComparison.map((feature, idx) => (
                <tr key={idx}>
                  <td className="py-4 px-6 text-sm font-medium text-gray-900">{feature.name}</td>
                  <td className="py-4 px-6 text-center text-sm text-gray-600">
                    {typeof feature.trial === 'boolean' 
                      ? (feature.trial ? <Check className="w-5 h-5 text-green-500 mx-auto" /> : <X className="w-5 h-5 text-gray-400 mx-auto" />)
                      : feature.trial}
                  </td>
                  <td className="py-4 px-6 text-center text-sm text-gray-600">
                    {typeof feature.basic === 'boolean'
                      ? (feature.basic ? <Check className="w-5 h-5 text-green-500 mx-auto" /> : <X className="w-5 h-5 text-gray-400 mx-auto" />)
                      : feature.basic}
                  </td>
                  <td className="py-4 px-6 text-center text-sm text-gray-600">
                    {typeof feature.pro === 'boolean'
                      ? (feature.pro ? <Check className="w-5 h-5 text-green-500 mx-auto" /> : <X className="w-5 h-5 text-gray-400 mx-auto" />)
                      : feature.pro}
                  </td>
                  <td className="py-4 px-6 text-center text-sm text-gray-600">
                    {typeof feature.enterprise === 'boolean'
                      ? (feature.enterprise ? <Check className="w-5 h-5 text-green-500 mx-auto" /> : <X className="w-5 h-5 text-gray-400 mx-auto" />)
                      : feature.enterprise}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de Pagamento */}
      {showPaymentModal && selectedPlan && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4">
            <div className="fixed inset-0 bg-gray-500 opacity-75" onClick={() => setShowPaymentModal(false)}></div>
            <div className="relative bg-white rounded-2xl max-w-lg w-full p-6">
              <h3 className="text-xl font-bold text-gray-900 mb-4">Finalizar Assinatura</h3>
              
              <div className="bg-gray-50 rounded-lg p-4 mb-4">
                <div className="flex justify-between mb-2">
                  <span className="font-medium">Plano:</span>
                  <span className="font-bold text-blue-600">{selectedPlan.nome}</span>
                </div>
                <div className="flex justify-between mb-2">
                  <span>Ciclo:</span>
                  <span>{billingCycle === 'monthly' ? 'Mensal' : 'Anual (20% off)'}</span>
                </div>
                <div className="border-t pt-3 mt-2">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-lg">Total:</span>
                    <span className="text-2xl font-bold text-green-600">
                      R$ {getPrecoTotal()},00
                    </span>
                  </div>
                </div>
              </div>

              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Método de Pagamento
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setPaymentMethod('credit')}
                    className={`p-3 border rounded-lg text-center transition ${
                      paymentMethod === 'credit'
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    <CreditCard className={`w-5 h-5 mx-auto mb-1 ${
                      paymentMethod === 'credit' ? 'text-blue-600' : 'text-gray-400'
                    }`} />
                    <span className="text-sm">Cartão de Crédito</span>
                  </button>
                  <button
                    onClick={() => setPaymentMethod('boleto')}
                    className={`p-3 border rounded-lg text-center transition ${
                      paymentMethod === 'boleto'
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    <FileText className={`w-5 h-5 mx-auto mb-1 ${
                      paymentMethod === 'boleto' ? 'text-blue-600' : 'text-gray-400'
                    }`} />
                    <span className="text-sm">Boleto Bancário</span>
                  </button>
                </div>
              </div>

              {paymentMethod === 'credit' && (
                <div className="space-y-3 mb-4">
                  <input
                    type="text"
                    placeholder="Número do Cartão"
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      placeholder="Validade (MM/AA)"
                      className="px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                    <input
                      type="text"
                      placeholder="CVV"
                      className="px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              )}

              {paymentMethod === 'boleto' && (
                <div className="bg-blue-50 rounded-lg p-3 mb-4">
                  <p className="text-sm text-blue-800">
                    Após confirmar, você receberá o boleto por email para pagamento.
                  </p>
                </div>
              )}

              <div className="flex gap-3">
                <button
                  onClick={handleConfirmPayment}
                  disabled={loading}
                  className="flex-1 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  {loading ? <Loader className="animate-spin w-5 h-5 mx-auto" /> : 'Confirmar Pagamento'}
                </button>
                <button
                  onClick={() => setShowPaymentModal(false)}
                  className="flex-1 border py-2 rounded-lg hover:bg-gray-50"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}