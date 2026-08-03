import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase/client'
import { 
  Crown, Zap, CreditCard, Plus, Edit, Trash2, Save, X,
  Check, AlertCircle, DollarSign, Users, Building2, 
  Database, Settings, FileText, Mail, Headphones,
  TrendingUp, BarChart3, Shield, Award, Sparkles,
  RefreshCw, Eye, EyeOff, Copy
} from 'lucide-react'

export default function AdminPlanosConfig() {
  const [planos, setPlanos] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [selectedPlano, setSelectedPlano] = useState(null)
  const [formData, setFormData] = useState({
    nome: '',
    descricao: '',
    preco_mensal: 0,
    preco_anual: 0,
    features: [],
    limites: {
      unidades: 0,
      usuarios: 0,
      processamento_mensal: 0,
      armazenamento_gb: 0,
      api_acessos: 0
    },
    suporte: 'email',
    popular: false,
    ativo: true,
    ordem: 0
  })
  const [novoFeature, setNovoFeature] = useState('')
  const [planoAtual, setPlanoAtual] = useState(null)

  useEffect(() => {
    carregarPlanos()
    carregarPlanoAtual()
  }, [])

  const carregarPlanos = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('planos_config')
        .select('*')
        .order('ordem', { ascending: true })

      if (error) throw error
      
      if (data && data.length > 0) {
        // Garantir que features seja sempre um array
        const planosProcessados = data.map(plano => ({
          ...plano,
          features: Array.isArray(plano.features) ? plano.features : 
                   typeof plano.features === 'string' ? JSON.parse(plano.features) : [],
          limites: plano.limites || {
            unidades: 0,
            usuarios: 0,
            processamento_mensal: 0,
            armazenamento_gb: 0,
            api_acessos: 0
          }
        }))
        setPlanos(planosProcessados)
      } else {
        carregarPlanosPadrao()
      }
    } catch (error) {
      console.error('Erro ao carregar planos:', error)
      carregarPlanosPadrao()
    } finally {
      setLoading(false)
    }
  }

  const carregarPlanosPadrao = () => {
    const planosPadrao = [
      {
        id: 'trial',
        nome: 'Trial',
        descricao: 'Perfeito para testar o sistema',
        preco_mensal: 0,
        preco_anual: 0,
        features: [
          '1 unidade (hospital/clínica)',
          'Processamento de XML TISS',
          'Conciliação básica',
          '1 usuário',
          'Suporte por email',
          '7 dias de histórico'
        ],
        limites: {
          unidades: 1,
          usuarios: 1,
          processamento_mensal: 100,
          armazenamento_gb: 1,
          api_acessos: 0
        },
        suporte: 'email',
        popular: false,
        ativo: true,
        ordem: 1
      },
      {
        id: 'basic',
        nome: 'Basic',
        descricao: 'Para clínicas em crescimento',
        preco_mensal: 297,
        preco_anual: 2970,
        features: [
          'Até 3 unidades',
          'Processamento ilimitado de XML',
          'Conciliação avançada',
          '5 usuários',
          'Relatórios personalizados',
          'Suporte prioritário',
          '90 dias de histórico'
        ],
        limites: {
          unidades: 3,
          usuarios: 5,
          processamento_mensal: -1,
          armazenamento_gb: 10,
          api_acessos: 1000
        },
        suporte: 'prioritario',
        popular: false,
        ativo: true,
        ordem: 2
      },
      {
        id: 'pro',
        nome: 'Pro',
        descricao: 'Para grupos hospitalares',
        preco_mensal: 597,
        preco_anual: 5970,
        features: [
          'Até 10 unidades',
          'Processamento ilimitado de XML',
          'Conciliação com IA',
          'Usuários ilimitados',
          'Dashboard multi-unidade',
          'API de integração',
          'Suporte 24/7',
          'Histórico ilimitado'
        ],
        limites: {
          unidades: 10,
          usuarios: -1,
          processamento_mensal: -1,
          armazenamento_gb: 50,
          api_acessos: 10000
        },
        suporte: '24h',
        popular: true,
        ativo: true,
        ordem: 3
      },
      {
        id: 'enterprise',
        nome: 'Enterprise',
        descricao: 'Para grandes redes',
        preco_mensal: null,
        preco_anual: null,
        features: [
          'Unidades ilimitadas',
          'SLA garantido',
          'Integrações personalizadas',
          'Treinamento dedicado',
          'Gerente de conta exclusivo',
          'Segurança avançada',
          'On-premise opcional'
        ],
        limites: {
          unidades: -1,
          usuarios: -1,
          processamento_mensal: -1,
          armazenamento_gb: -1,
          api_acessos: -1
        },
        suporte: 'dedicado',
        popular: false,
        ativo: true,
        ordem: 4
      }
    ]
    setPlanos(planosPadrao)
  }

  // FUNÇÃO CORRIGIDA - Sem depender da tabela users
  const carregarPlanoAtual = async () => {
    try {
      // Tenta buscar diretamente do tenant atual
      const { data: { session } } = await supabase.auth.getSession()
      
      if (!session) {
        setPlanoAtual('trial')
        return
      }

      // Tenta buscar da tabela tenants com filtro mais simples
      const { data, error } = await supabase
        .from('tenants')
        .select('plano')
        .limit(1)
        .maybeSingle()
      
      if (!error && data?.plano) {
        setPlanoAtual(data.plano)
      } else {
        // Se não conseguir, usa o plano trial como padrão
        console.log('Usando plano padrão (trial)')
        setPlanoAtual('trial')
      }
    } catch (error) {
      console.error('Erro ao carregar plano atual:', error)
      setPlanoAtual('trial')
    }
  }

  const handleSalvar = async () => {
    setSaving(true)
    try {
      // Garantir que features seja um array e limites seja um objeto
      const dadosParaSalvar = {
        nome: formData.nome,
        descricao: formData.descricao,
        preco_mensal: formData.preco_mensal === 0 ? 0 : formData.preco_mensal,
        preco_anual: formData.preco_anual === 0 ? 0 : formData.preco_anual,
        features: Array.isArray(formData.features) ? formData.features : [],
        limites: formData.limites || {
          unidades: 0,
          usuarios: 0,
          processamento_mensal: 0,
          armazenamento_gb: 0,
          api_acessos: 0
        },
        suporte: formData.suporte,
        popular: formData.popular,
        ativo: formData.ativo,
        ordem: formData.ordem,
        updated_at: new Date().toISOString()
      }

      let result
      if (selectedPlano) {
        result = await supabase
          .from('planos_config')
          .update(dadosParaSalvar)
          .eq('id', selectedPlano.id)
      } else {
        dadosParaSalvar.created_at = new Date().toISOString()
        result = await supabase
          .from('planos_config')
          .insert([dadosParaSalvar])
      }

      if (result.error) throw result.error

      setShowModal(false)
      setSelectedPlano(null)
      resetForm()
      carregarPlanos()
      alert(selectedPlano ? 'Plano atualizado com sucesso!' : 'Plano criado com sucesso!')
    } catch (error) {
      console.error('Erro ao salvar plano:', error)
      alert('Erro ao salvar plano. Tente novamente.')
    } finally {
      setSaving(false)
    }
  }

  const resetForm = () => {
    setFormData({
      nome: '',
      descricao: '',
      preco_mensal: 0,
      preco_anual: 0,
      features: [],
      limites: {
        unidades: 0,
        usuarios: 0,
        processamento_mensal: 0,
        armazenamento_gb: 0,
        api_acessos: 0
      },
      suporte: 'email',
      popular: false,
      ativo: true,
      ordem: planos.length + 1
    })
    setNovoFeature('')
  }

  const editarPlano = (plano) => {
    setSelectedPlano(plano)
    setFormData({
      nome: plano.nome || '',
      descricao: plano.descricao || '',
      preco_mensal: plano.preco_mensal || 0,
      preco_anual: plano.preco_anual || 0,
      features: Array.isArray(plano.features) ? plano.features : 
                typeof plano.features === 'string' ? JSON.parse(plano.features) : [],
      limites: plano.limites || {
        unidades: 0,
        usuarios: 0,
        processamento_mensal: 0,
        armazenamento_gb: 0,
        api_acessos: 0
      },
      suporte: plano.suporte || 'email',
      popular: plano.popular || false,
      ativo: plano.ativo !== false,
      ordem: plano.ordem || 0
    })
    setShowModal(true)
  }

  const adicionarFeature = () => {
    if (novoFeature.trim()) {
      const featuresAtuais = Array.isArray(formData.features) ? formData.features : []
      setFormData({
        ...formData,
        features: [...featuresAtuais, novoFeature.trim()]
      })
      setNovoFeature('')
    }
  }

  const removerFeature = (index) => {
    const featuresAtuais = Array.isArray(formData.features) ? formData.features : []
    setFormData({
      ...formData,
      features: featuresAtuais.filter((_, i) => i !== index)
    })
  }

  const getIconePlano = (nome) => {
    if (!nome) return <Award className="w-6 h-6" />
    switch(nome.toLowerCase()) {
      case 'trial': return <Sparkles className="w-6 h-6" />
      case 'basic': return <CreditCard className="w-6 h-6" />
      case 'pro': return <Zap className="w-6 h-6" />
      case 'enterprise': return <Crown className="w-6 h-6" />
      default: return <Award className="w-6 h-6" />
    }
  }

  const getCorPlano = (nome) => {
    if (!nome) return 'from-indigo-500 to-indigo-600'
    switch(nome.toLowerCase()) {
      case 'trial': return 'from-gray-500 to-gray-600'
      case 'basic': return 'from-blue-500 to-blue-600'
      case 'pro': return 'from-purple-500 to-purple-600'
      case 'enterprise': return 'from-amber-500 to-amber-600'
      default: return 'from-indigo-500 to-indigo-600'
    }
  }

  const formatPreco = (valor) => {
    if (valor === undefined || valor === null) return 'Sob consulta'
    if (valor === 0) return 'Grátis'
    return `R$ ${Number(valor).toLocaleString()}`
  }

  const formatLimite = (valor) => {
    if (valor === undefined || valor === null) return 'Não disponível'
    if (valor === -1) return 'Ilimitado'
    if (valor === 0) return 'Não disponível'
    return String(valor)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Carregando configurações de planos...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="bg-gradient-to-r from-purple-600 to-indigo-600 rounded-2xl p-6 text-white">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Crown className="w-6 h-6" />
              <span className="text-sm font-medium text-purple-200">Configuração do Sistema</span>
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold">Configuração de Planos</h1>
            <p className="text-purple-100 mt-1">Gerencie os preços, funcionalidades e limites de cada plano</p>
          </div>
          <button
            onClick={() => {
              setSelectedPlano(null)
              resetForm()
              setShowModal(true)
            }}
            className="flex items-center gap-2 px-4 py-2 bg-white text-purple-600 rounded-xl hover:bg-purple-50 transition font-medium shadow-lg"
          >
            <Plus className="w-4 h-4" />
            Novo Plano
          </button>
        </div>
      </div>

      {/* Cards dos Planos */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {planos && planos.length > 0 ? (
          planos.map((plano) => (
            <div
              key={plano.id}
              className={`bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 ${
                !plano.ativo ? 'opacity-60' : ''
              }`}
            >
              <div className={`bg-gradient-to-r ${getCorPlano(plano.nome)} p-5 text-white relative`}>
                {plano.popular && (
                  <div className="absolute top-0 right-0 bg-amber-500 text-white px-3 py-1 text-xs font-medium rounded-bl-xl rounded-tr-xl">
                    Mais Popular
                  </div>
                )}
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                    {getIconePlano(plano.nome)}
                  </div>
                  <div>
                    <h3 className="text-xl font-bold">{plano.nome}</h3>
                    <p className="text-xs opacity-90">{plano.descricao}</p>
                  </div>
                </div>
                <div className="mt-4">
                  <span className="text-3xl font-bold">{formatPreco(plano.preco_mensal)}</span>
                  {plano.preco_mensal > 0 && <span className="text-sm opacity-90">/mês</span>}
                </div>
              </div>
              
              <div className="p-5">
                <div className="space-y-2 mb-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500 flex items-center gap-1">
                      <Building2 className="w-3 h-3" /> Unidades
                    </span>
                    <span className="font-semibold">{formatLimite(plano.limites?.unidades)}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500 flex items-center gap-1">
                      <Users className="w-3 h-3" /> Usuários
                    </span>
                    <span className="font-semibold">{formatLimite(plano.limites?.usuarios)}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500 flex items-center gap-1">
                      <FileText className="w-3 h-3" /> Processamento
                    </span>
                    <span className="font-semibold">{formatLimite(plano.limites?.processamento_mensal)}/mês</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500 flex items-center gap-1">
                      <Headphones className="w-3 h-3" /> Suporte
                    </span>
                    <span className="font-semibold capitalize">{plano.suporte || 'email'}</span>
                  </div>
                </div>
                
                <div className="flex gap-2">
                  <button
                    onClick={() => editarPlano(plano)}
                    className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200 transition text-sm"
                  >
                    <Edit className="w-3 h-3" />
                    Editar
                  </button>
                  <button
                    onClick={async () => {
                      const { error } = await supabase
                        .from('planos_config')
                        .update({ ativo: !plano.ativo })
                        .eq('id', plano.id)
                      if (!error) carregarPlanos()
                    }}
                    className={`px-3 py-2 rounded-xl transition text-sm ${
                      plano.ativo 
                        ? 'bg-green-100 text-green-700 hover:bg-green-200' 
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {plano.ativo ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                  </button>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="col-span-full text-center py-12 bg-white rounded-2xl border border-gray-100">
            <p className="text-gray-500">Nenhum plano configurado</p>
          </div>
        )}
      </div>

      {/* Tabela de Comparação de Planos */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-6 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900">Comparação Detalhada de Planos</h2>
          <p className="text-sm text-gray-500 mt-0.5">Funcionalidades e limites por plano</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left py-4 px-6 text-sm font-semibold text-gray-600">Funcionalidade</th>
                {planos.filter(p => p.ativo).map((plano) => (
                  <th key={plano.id} className="text-center py-4 px-6 text-sm font-semibold text-gray-600">
                    {plano.nome}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              <tr className="hover:bg-gray-50">
                <td className="py-3 px-6 text-sm font-medium text-gray-900">Preço Mensal</td>
                {planos.filter(p => p.ativo).map((plano) => (
                  <td key={plano.id} className="py-3 px-6 text-center text-sm text-gray-600">
                    {formatPreco(plano.preco_mensal)}
                  </td>
                ))}
              </tr>
              <tr className="hover:bg-gray-50">
                <td className="py-3 px-6 text-sm font-medium text-gray-900">Preço Anual</td>
                {planos.filter(p => p.ativo).map((plano) => (
                  <td key={plano.id} className="py-3 px-6 text-center text-sm text-gray-600">
                    {formatPreco(plano.preco_anual)}
                  </td>
                ))}
              </tr>
              <tr className="hover:bg-gray-50">
                <td className="py-3 px-6 text-sm font-medium text-gray-900">Unidades</td>
                {planos.filter(p => p.ativo).map((plano) => (
                  <td key={plano.id} className="py-3 px-6 text-center text-sm text-gray-600">
                    {formatLimite(plano.limites?.unidades)}
                  </td>
                ))}
              </tr>
              <tr className="hover:bg-gray-50">
                <td className="py-3 px-6 text-sm font-medium text-gray-900">Usuários</td>
                {planos.filter(p => p.ativo).map((plano) => (
                  <td key={plano.id} className="py-3 px-6 text-center text-sm text-gray-600">
                    {formatLimite(plano.limites?.usuarios)}
                  </td>
                ))}
              </tr>
              <tr className="hover:bg-gray-50">
                <td className="py-3 px-6 text-sm font-medium text-gray-900">Processamento Mensal</td>
                {planos.filter(p => p.ativo).map((plano) => (
                  <td key={plano.id} className="py-3 px-6 text-center text-sm text-gray-600">
                    {formatLimite(plano.limites?.processamento_mensal)}
                  </td>
                ))}
              </tr>
              <tr className="hover:bg-gray-50">
                <td className="py-3 px-6 text-sm font-medium text-gray-900">Armazenamento</td>
                {planos.filter(p => p.ativo).map((plano) => (
                  <td key={plano.id} className="py-3 px-6 text-center text-sm text-gray-600">
                    {formatLimite(plano.limites?.armazenamento_gb)} GB
                  </td>
                ))}
              </tr>
              <tr className="hover:bg-gray-50">
                <td className="py-3 px-6 text-sm font-medium text-gray-900">API Acessos/mês</td>
                {planos.filter(p => p.ativo).map((plano) => (
                  <td key={plano.id} className="py-3 px-6 text-center text-sm text-gray-600">
                    {formatLimite(plano.limites?.api_acessos)}
                  </td>
                ))}
              </tr>
              <tr className="hover:bg-gray-50">
                <td className="py-3 px-6 text-sm font-medium text-gray-900">Suporte</td>
                {planos.filter(p => p.ativo).map((plano) => (
                  <td key={plano.id} className="py-3 px-6 text-center text-sm text-gray-600 capitalize">
                    {plano.suporte || 'email'}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de Edição/Criação de Plano */}
      {showModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4 pt-20 pb-20">
            <div className="fixed inset-0 bg-gray-900/75 backdrop-blur-sm" onClick={() => setShowModal(false)}></div>
            <div className="relative bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-6 sticky top-0 bg-white pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center">
                    <Crown className="w-5 h-5 text-white" />
                  </div>
                  <h3 className="text-xl font-bold text-gray-900">
                    {selectedPlano ? 'Editar Plano' : 'Novo Plano'}
                  </h3>
                </div>
                <button onClick={() => setShowModal(false)} className="p-2 hover:bg-gray-100 rounded-xl transition">
                  <X className="w-5 h-5 text-gray-500" />
                </button>
              </div>

              <div className="space-y-6">
                {/* Informações Básicas */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Nome do Plano</label>
                    <input
                      type="text"
                      value={formData.nome}
                      onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500"
                      placeholder="Ex: Professional"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Descrição</label>
                    <input
                      type="text"
                      value={formData.descricao}
                      onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500"
                      placeholder="Breve descrição do plano"
                    />
                  </div>
                </div>

                {/* Preços */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Preço Mensal (R$)</label>
                    <input
                      type="number"
                      value={formData.preco_mensal === 0 ? '' : formData.preco_mensal}
                      onChange={(e) => setFormData({ ...formData, preco_mensal: e.target.value === '' ? 0 : Number(e.target.value) })}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500"
                      placeholder="0 para grátis"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Preço Anual (R$)</label>
                    <input
                      type="number"
                      value={formData.preco_anual === 0 ? '' : formData.preco_anual}
                      onChange={(e) => setFormData({ ...formData, preco_anual: e.target.value === '' ? 0 : Number(e.target.value) })}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500"
                      placeholder="Com desconto anual"
                    />
                  </div>
                </div>

                {/* Limites */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-3">Limites do Plano</label>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">Unidades</label>
                      <input
                        type="number"
                        value={formData.limites.unidades}
                        onChange={(e) => setFormData({
                          ...formData,
                          limites: { ...formData.limites, unidades: e.target.value === '' ? 0 : Number(e.target.value) }
                        })}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                        placeholder="-1 = Ilimitado"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">Usuários</label>
                      <input
                        type="number"
                        value={formData.limites.usuarios}
                        onChange={(e) => setFormData({
                          ...formData,
                          limites: { ...formData.limites, usuarios: e.target.value === '' ? 0 : Number(e.target.value) }
                        })}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                        placeholder="-1 = Ilimitado"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">Processamento/mês</label>
                      <input
                        type="number"
                        value={formData.limites.processamento_mensal}
                        onChange={(e) => setFormData({
                          ...formData,
                          limites: { ...formData.limites, processamento_mensal: e.target.value === '' ? 0 : Number(e.target.value) }
                        })}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                        placeholder="-1 = Ilimitado"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">Armazenamento (GB)</label>
                      <input
                        type="number"
                        value={formData.limites.armazenamento_gb}
                        onChange={(e) => setFormData({
                          ...formData,
                          limites: { ...formData.limites, armazenamento_gb: e.target.value === '' ? 0 : Number(e.target.value) }
                        })}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">API Acessos/mês</label>
                      <input
                        type="number"
                        value={formData.limites.api_acessos}
                        onChange={(e) => setFormData({
                          ...formData,
                          limites: { ...formData.limites, api_acessos: e.target.value === '' ? 0 : Number(e.target.value) }
                        })}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                        placeholder="-1 = Ilimitado"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">Tipo de Suporte</label>
                      <select
                        value={formData.suporte}
                        onChange={(e) => setFormData({ ...formData, suporte: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      >
                        <option value="email">Email</option>
                        <option value="prioritario">Prioritário</option>
                        <option value="24h">24/7</option>
                        <option value="dedicado">Dedicado</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Features - CORRIGIDO */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Funcionalidades</label>
                  <div className="flex gap-2 mb-3">
                    <input
                      type="text"
                      value={novoFeature}
                      onChange={(e) => setNovoFeature(e.target.value)}
                      placeholder="Nova funcionalidade"
                      className="flex-1 px-3 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500"
                      onKeyPress={(e) => e.key === 'Enter' && adicionarFeature()}
                    />
                    <button
                      onClick={adicionarFeature}
                      className="px-4 py-2 bg-purple-600 text-white rounded-xl hover:bg-purple-700 transition"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {Array.isArray(formData.features) && formData.features.map((feature, index) => (
                      <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
                        <span className="text-sm text-gray-700 flex items-center gap-2">
                          <Check className="w-4 h-4 text-green-500" />
                          {feature}
                        </span>
                        <button
                          onClick={() => removerFeature(index)}
                          className="text-red-500 hover:text-red-700"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Configurações Adicionais */}
                <div className="flex items-center gap-6">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.popular}
                      onChange={(e) => setFormData({ ...formData, popular: e.target.checked })}
                      className="w-4 h-4 text-purple-600 rounded focus:ring-purple-500"
                    />
                    <span className="text-sm text-gray-700">Marcar como Popular</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.ativo}
                      onChange={(e) => setFormData({ ...formData, ativo: e.target.checked })}
                      className="w-4 h-4 text-green-600 rounded focus:ring-green-500"
                    />
                    <span className="text-sm text-gray-700">Plano Ativo</span>
                  </label>
                  <div>
                    <label className="text-sm text-gray-700 mr-2">Ordem:</label>
                    <input
                      type="number"
                      value={formData.ordem}
                      onChange={(e) => setFormData({ ...formData, ordem: Number(e.target.value) })}
                      className="w-20 px-2 py-1 border border-gray-200 rounded-lg text-center"
                    />
                  </div>
                </div>
              </div>

              <div className="flex gap-3 mt-8 pt-4 border-t border-gray-100">
                <button
                  onClick={handleSalvar}
                  disabled={saving}
                  className="flex-1 bg-gradient-to-r from-purple-600 to-indigo-600 text-white py-2.5 rounded-xl hover:from-purple-700 hover:to-indigo-700 transition font-medium disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {selectedPlano ? 'Atualizar Plano' : 'Criar Plano'}
                </button>
                <button
                  onClick={() => setShowModal(false)}
                  className="flex-1 border border-gray-200 py-2.5 rounded-xl hover:bg-gray-50 transition font-medium"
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
