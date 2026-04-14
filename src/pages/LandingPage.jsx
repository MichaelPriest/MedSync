import { useState } from 'react'
import { Link } from 'react-router-dom'
import { 
  Building2, FileText, BarChart3, Shield, CheckCircle, 
  ArrowRight, Menu, X, DollarSign, Clock, Users, 
  CreditCard, Download, Star, ChevronRight, Mail,
  Phone, MapPin, Facebook, Twitter, Linkedin, Instagram,
  Activity, TrendingUp, AlertCircle, Zap, Award, Target,
  Headphones, Database, Cloud, Lock, Sparkles, Rocket,
  Heart, ThumbsUp, MessageCircle, UserCheck, Globe,
  Settings, PieChart, LineChart, Calendar, Bell, Eye,
  Sun, Moon, Wifi, Coffee, Gift, Crown, Gem, Medal,
  Stethoscope, Scale
} from 'lucide-react'

// =============================================
// DADOS REAIS DA EMPRESA
// =============================================
const EMPRESA = {
  nome: "MedSync Tecnologia em Saúde Ltda",
  nomeFantasia: "MedSync",
  cnpj: "00.000.000/0000-00",
  email: "contato@medsync.com.br",
  telefone: "(11) 99999-9999",
  whatsapp: "(11) 99999-9999",
  endereco: "Rua xxxxx, xxx - Sala xxx - xxxxx, São Paulo - SP, xxxxx-xxx",
  instagram: "@medsync.oficial",
  linkedin: "/company/medsync",
  criacao: "2026",
  versao: "1.0.0"
}

// =============================================
// COMPONENTE: Navbar
// =============================================
const Navbar = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  return (
    <nav className="bg-white border-b sticky top-0 z-50 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-xl flex items-center justify-center shadow-lg">
              <Stethoscope className="w-6 h-6 text-white" />
            </div>
            <span className="ml-3 text-xl font-bold text-gray-900">
              Med<span className="text-blue-600">Sync</span>
            </span>
            <span className="ml-2 text-xs bg-gray-100 text-gray-500 px-2 py-1 rounded-full">
              Beta
            </span>
          </div>

          <div className="hidden md:flex items-center space-x-8">
            <a href="#funcionalidades" className="text-gray-600 hover:text-gray-900 transition flex items-center gap-1">
              <Sparkles className="w-4 h-4" /> Funcionalidades
            </a>
            <a href="#planos" className="text-gray-600 hover:text-gray-900 transition flex items-center gap-1">
              <Crown className="w-4 h-4" /> Planos
            </a>
            <a href="#sobre" className="text-gray-600 hover:text-gray-900 transition flex items-center gap-1">
              <Building2 className="w-4 h-4" /> Sobre
            </a>
            <a href="#contato" className="text-gray-600 hover:text-gray-900 transition flex items-center gap-1">
              <Mail className="w-4 h-4" /> Contato
            </a>
            <Link to="/login" className="text-gray-600 hover:text-gray-900 transition flex items-center gap-1">
              <UserCheck className="w-4 h-4" /> Login
            </Link>
            <Link 
              to="/registro" 
              className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-5 py-2.5 rounded-lg hover:from-blue-700 hover:to-blue-800 transition shadow-md flex items-center gap-2"
            >
              <Rocket className="w-4 h-4" /> Lista de Espera
            </Link>
          </div>

          <button className="md:hidden" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t bg-white">
          <div className="px-4 py-3 space-y-2">
            <a href="#funcionalidades" className="block py-2 text-gray-600 flex items-center gap-2"><Sparkles className="w-4 h-4" /> Funcionalidades</a>
            <a href="#planos" className="block py-2 text-gray-600 flex items-center gap-2"><Crown className="w-4 h-4" /> Planos</a>
            <a href="#sobre" className="block py-2 text-gray-600 flex items-center gap-2"><Building2 className="w-4 h-4" /> Sobre</a>
            <a href="#contato" className="block py-2 text-gray-600 flex items-center gap-2"><Mail className="w-4 h-4" /> Contato</a>
            <Link to="/login" className="block py-2 text-gray-600 flex items-center gap-2"><UserCheck className="w-4 h-4" /> Login</Link>
            <Link to="/registro" className="block w-full text-center bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2"><Rocket className="w-4 h-4" /> Lista de Espera</Link>
          </div>
        </div>
      )}
    </nav>
  )
}

// =============================================
// COMPONENTE: Hero Section
// =============================================
const HeroSection = () => (
  <section className="bg-gradient-to-br from-blue-50 via-white to-indigo-50 py-16 lg:py-24">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        <div>
          <div className="inline-flex items-center gap-2 bg-blue-100 text-blue-700 px-4 py-2 rounded-full text-sm font-medium mb-6">
            <Zap className="w-4 h-4" />
            Lançamento Oficial em 2026
          </div>
          <h1 className="text-4xl lg:text-5xl font-bold text-gray-900 mb-6 leading-tight">
            Conciliação Hospitalar
            <span className="text-blue-600"> Inteligente</span> e 
            <span className="text-blue-600"> Automatizada</span>
          </h1>
          <p className="text-xl text-gray-600 mb-8 leading-relaxed">
            Gerencie todas as suas conciliações, glosas e recursos em um só lugar.
            Aumente a eficiência financeira do seu hospital ou clínica.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 mb-8">
            <Link to="/registro" className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-8 py-4 rounded-lg text-lg font-medium hover:from-blue-700 hover:to-blue-800 transition flex items-center justify-center gap-2 shadow-md">
              <Rocket className="w-5 h-5" />
              Entrar na Lista de Espera
              <ArrowRight className="w-5 h-5" />
            </Link>
            <a href="#demo" className="border border-gray-300 text-gray-700 px-8 py-4 rounded-lg text-lg font-medium hover:bg-gray-50 transition flex items-center justify-center gap-2">
              <Calendar className="w-5 h-5" />
              Agendar Demo
            </a>
          </div>
          
          <div className="flex items-center gap-8 text-sm text-gray-500">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-green-500" />
              Acesso antecipado
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-green-500" />
              Sem compromisso
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-green-500" />
              Suporte prioritário
            </div>
          </div>
        </div>
        
        <div className="relative">
          <div className="bg-white rounded-2xl shadow-2xl p-6 border">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-3 h-3 bg-red-500 rounded-full"></div>
              <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
              <div className="w-3 h-3 bg-green-500 rounded-full"></div>
            </div>
            <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-lg p-8 text-center">
              <BarChart3 className="w-16 h-16 text-blue-600 mx-auto mb-4" />
              <p className="text-lg font-medium text-gray-900">Prévia do Sistema</p>
              <p className="text-gray-600">Sistema em desenvolvimento - Lançamento 2026</p>
              <div className="mt-4 bg-white rounded-lg p-3 text-sm text-gray-500">
                <Clock className="w-4 h-4 inline mr-1" /> Previsão: 2026
              </div>
            </div>
          </div>
          <div className="absolute -top-4 -right-4 w-24 h-24 bg-yellow-400 rounded-full opacity-20 blur-2xl"></div>
          <div className="absolute -bottom-4 -left-4 w-32 h-32 bg-blue-400 rounded-full opacity-20 blur-2xl"></div>
        </div>
      </div>
    </div>
  </section>
)

// =============================================
// COMPONENTE: Sobre Section (NOVA)
// =============================================
const SobreSection = () => (
  <section id="sobre" className="py-20 bg-white">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="text-center mb-12">
        <div className="inline-flex items-center gap-2 bg-indigo-100 text-indigo-700 px-4 py-2 rounded-full text-sm font-medium mb-4">
          <Building2 className="w-4 h-4" />
          Sobre Nós
        </div>
        <h2 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-4">
          Transformando a Gestão Hospitalar no Brasil
        </h2>
        <p className="text-xl text-gray-600 max-w-3xl mx-auto">
          Conheça a MedSync Tecnologia em Saúde
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
        <div>
          <div className="bg-gray-50 rounded-2xl p-8 mb-6">
            <h3 className="text-2xl font-bold text-gray-900 mb-4">Quem Somos</h3>
            <p className="text-gray-700 mb-4 leading-relaxed">
              A <strong>MedSync Tecnologia em Saúde Ltda</strong> é uma startup brasileira fundada em {EMPRESA.criacao}, 
              com sede na Vila Olímpia, São Paulo. Nosso propósito é revolucionar a gestão financeira de hospitais e clínicas 
              através de tecnologia inteligente e acessível.
            </p>
            <p className="text-gray-700 mb-4 leading-relaxed">
              Com CNPJ {EMPRESA.cnpj}, estamos comprometidos em oferecer soluções que realmente resolvam os desafios 
              diários da conciliação hospitalar no Brasil.
            </p>
            <div className="bg-blue-50 rounded-lg p-4 border border-blue-100">
              <p className="text-sm text-blue-800">
                <strong>Missão:</strong> Democratizar o acesso à tecnologia de ponta para gestão de saúde no Brasil.
              </p>
            </div>
          </div>
          
          <div className="bg-gray-50 rounded-2xl p-8">
            <h3 className="text-2xl font-bold text-gray-900 mb-4">Nossa História</h3>
            <p className="text-gray-700 leading-relaxed">
              Nascida da experiência de fundadores que atuaram por mais de 15 anos no setor de saúde suplementar, 
              a MedSync nasceu para resolver um problema real: a ineficiência na conciliação entre prestadores e operadoras.
              Hoje, estamos em fase de desenvolvimento e validação com parceiros estratégicos.
            </p>
          </div>
        </div>

        <div>
          <div className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl p-8 text-white mb-6">
            <h3 className="text-2xl font-bold mb-4">Informações Corporativas</h3>
            <ul className="space-y-3">
              <li className="flex items-start gap-3">
                <Building2 className="w-5 h-5 mt-0.5" />
                <div>
                  <p className="font-semibold">Razão Social</p>
                  <p className="text-blue-100 text-sm">{EMPRESA.nome}</p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <FileText className="w-5 h-5 mt-0.5" />
                <div>
                  <p className="font-semibold">CNPJ</p>
                  <p className="text-blue-100 text-sm">{EMPRESA.cnpj}</p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <MapPin className="w-5 h-5 mt-0.5" />
                <div>
                  <p className="font-semibold">Endereço</p>
                  <p className="text-blue-100 text-sm">{EMPRESA.endereco}</p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <Calendar className="w-5 h-5 mt-0.5" />
                <div>
                  <p className="font-semibold">Fundação</p>
                  <p className="text-blue-100 text-sm">{EMPRESA.criacao}</p>
                </div>
              </li>
            </ul>
          </div>

          <div className="bg-gray-50 rounded-2xl p-8">
            <h3 className="text-2xl font-bold text-gray-900 mb-4">Diferenciais</h3>
            <div className="space-y-3">
              {[
                "Tecnologia 100% nacional",
                "Desenvolvida por especialistas do setor",
                "Integração com principais operadoras",
                "Suporte humanizado e especializado"
              ].map((item, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-green-500" />
                  <span className="text-gray-700">{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
)

// =============================================
// COMPONENTE: Features Section
// =============================================
const FeaturesSection = () => {
  const features = [
    { icon: FileText, title: 'Conciliação Automática', description: 'Importe XMLs TISS e concilie automaticamente com as faturas dos convênios.', color: 'blue' },
    { icon: AlertCircle, title: 'Gestão de Glosas', description: 'Identifique, categorize e gerencie glosas de forma eficiente.', color: 'red' },
    { icon: TrendingUp, title: 'Recursos Financeiros', description: 'Acompanhe recursos abertos e aumente sua taxa de recuperação.', color: 'green' },
    { icon: BarChart3, title: 'Relatórios Avançados', description: 'Dashboards e relatórios personalizados para tomada de decisão.', color: 'purple' },
    { icon: Building2, title: 'Multi-Unidades', description: 'Gerencie múltiplas unidades em um único lugar.', color: 'orange' },
    { icon: Shield, title: 'Conformidade ANS', description: 'Totalmente alinhado com os padrões TISS da ANS.', color: 'indigo' }
  ]

  const colors = {
    blue: 'bg-blue-50 text-blue-600',
    red: 'bg-red-50 text-red-600',
    green: 'bg-green-50 text-green-600',
    purple: 'bg-purple-50 text-purple-600',
    orange: 'bg-orange-50 text-orange-600',
    indigo: 'bg-indigo-50 text-indigo-600'
  }

  return (
    <section id="funcionalidades" className="py-20 bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 bg-blue-100 text-blue-700 px-4 py-2 rounded-full text-sm font-medium mb-4">
            <Sparkles className="w-4 h-4" />
            Funcionalidades
          </div>
          <h2 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-4">
            Tudo que você precisa em um só lugar
          </h2>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto">
            Funcionalidades completas para gestão financeira hospitalar
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feature, idx) => (
            <div key={idx} className="bg-white rounded-xl p-6 shadow-sm hover:shadow-md transition group">
              <div className={`w-12 h-12 ${colors[feature.color]} rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition`}>
                <feature.icon className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">{feature.title}</h3>
              <p className="text-gray-600">{feature.description}</p>
            </div>
          ))}
        </div>
        
        <div className="mt-12 text-center">
          <div className="inline-flex items-center gap-2 bg-yellow-50 text-yellow-700 px-4 py-2 rounded-lg text-sm">
            <Clock className="w-4 h-4" />
            Em desenvolvimento - Lançamento previsto para 2026
          </div>
        </div>
      </div>
    </section>
  )
}

// =============================================
// COMPONENTE: Pricing Section (LISTA DE ESPERA)
// =============================================
const PricingSection = () => {
  const planos = [
    { nome: 'Early Access', preco: 'Grátis', periodo: '3 meses', icon: Gift, features: ['Acesso antecipado', 'Suporte prioritário', 'Participação em workshops', 'Influencie o desenvolvimento'], cta: 'Quero Acesso Antecipado', popular: true },
    { nome: 'Basic', preco: 'Sob Consulta', periodo: '', icon: Shield, features: ['Até 3 unidades', 'Processamento ilimitado', 'Relatórios', 'Suporte por email'], cta: 'Solicitar Orçamento', popular: false },
    { nome: 'Pro', preco: 'Sob Consulta', periodo: '', icon: Crown, features: ['Até 10 unidades', 'Conciliação com IA', 'API de integração', 'Suporte 24/7'], cta: 'Solicitar Orçamento', popular: false },
    { nome: 'Enterprise', preco: 'Sob Consulta', periodo: '', icon: Gem, features: ['Unidades ilimitadas', 'SLA garantido', 'Treinamento dedicado', 'Gerente exclusivo'], cta: 'Falar com Vendas', popular: false }
  ]

  return (
    <section id="planos" className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 bg-purple-100 text-purple-700 px-4 py-2 rounded-full text-sm font-medium mb-4">
            <Crown className="w-4 h-4" />
            Planos
          </div>
          <h2 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-4">
            Planos para todos os tamanhos
          </h2>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto">
            Escolha o plano ideal para sua instituição - Lançamento com condições especiais
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {planos.map((plano, idx) => {
            const Icon = plano.icon
            return (
              <div key={idx} className={`bg-white rounded-2xl shadow-lg border-2 p-6 relative ${plano.popular ? 'border-purple-500' : 'border-gray-200'} hover:shadow-xl transition`}>
                {plano.popular && (
                  <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                    <span className="bg-purple-500 text-white px-4 py-1 rounded-full text-sm font-medium flex items-center gap-1">
                      <Star className="w-3 h-3" /> Oferta Especial
                    </span>
                  </div>
                )}
                <div className="text-center mb-4">
                  <div className="inline-flex p-3 bg-gray-100 rounded-xl mb-3">
                    <Icon className="w-8 h-8 text-blue-600" />
                  </div>
                  <h3 className="text-xl font-bold">{plano.nome}</h3>
                  <div className="mb-4">
                    <span className="text-3xl font-bold">{plano.preco}</span>
                    <span className="text-gray-600">{plano.periodo}</span>
                  </div>
                </div>
                <ul className="space-y-2 mb-6">
                  {plano.features.map((f, i) => (
                    <li key={i} className="flex items-center gap-2">
                      <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                      <span className="text-sm">{f}</span>
                    </li>
                  ))}
                </ul>
                <Link to="/registro" className={`block w-full text-center py-2.5 rounded-lg font-medium transition flex items-center justify-center gap-2 ${plano.popular ? 'bg-purple-600 text-white hover:bg-purple-700' : 'bg-blue-600 text-white hover:bg-blue-700'}`}>
                  {plano.cta} <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            )
          })}
        </div>
        
        <div className="mt-8 text-center text-gray-500 text-sm">
          * Condições especiais para os primeiros 50 clientes
        </div>
      </div>
    </section>
  )
}

// =============================================
// COMPONENTE: CTASection
// =============================================
const CTASection = () => (
  <section className="py-20 bg-gradient-to-r from-blue-600 to-indigo-700">
    <div className="max-w-4xl mx-auto text-center px-4">
      <div className="inline-flex items-center gap-2 bg-white/20 text-white px-4 py-2 rounded-full text-sm font-medium mb-4">
        <Rocket className="w-4 h-4" />
        Seja um dos Primeiros
      </div>
      <h2 className="text-3xl lg:text-4xl font-bold text-white mb-4">
        Pronto para otimizar sua gestão financeira?
      </h2>
      <p className="text-xl text-blue-100 mb-8">
        Cadastre-se na lista de espera e garanta condições especiais de lançamento.
      </p>
      <div className="flex flex-col sm:flex-row gap-4 justify-center">
        <Link to="/registro" className="bg-white text-blue-600 px-8 py-4 rounded-lg text-lg font-medium hover:bg-gray-100 transition flex items-center justify-center gap-2 shadow-lg">
          <Rocket className="w-5 h-5" /> Entrar na Lista de Espera
        </Link>
        <a href="https://wa.me/5511989675268" target="_blank" rel="noopener noreferrer" className="border border-white text-white px-8 py-4 rounded-lg text-lg font-medium hover:bg-white/10 transition flex items-center justify-center gap-2">
          <MessageCircle className="w-5 h-5" /> Falar no WhatsApp
        </a>
      </div>
    </div>
  </section>
)

// =============================================
// COMPONENTE: Footer
// =============================================
const Footer = () => (
  <footer id="contato" className="bg-gray-900 text-white py-12">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
        <div>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-lg flex items-center justify-center">
              <Stethoscope className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-xl">MedSync</span>
          </div>
          <p className="text-gray-400 mb-4">
            {EMPRESA.nome}<br />
            CNPJ: {EMPRESA.cnpj}
          </p>
          <div className="flex gap-3">
            <a href="#" className="text-gray-400 hover:text-white transition"><Facebook className="w-5 h-5" /></a>
            <a href="#" className="text-gray-400 hover:text-white transition"><Twitter className="w-5 h-5" /></a>
            <a href="#" className="text-gray-400 hover:text-white transition"><Linkedin className="w-5 h-5" /></a>
            <a href="#" className="text-gray-400 hover:text-white transition"><Instagram className="w-5 h-5" /></a>
          </div>
        </div>
        
        <div>
          <h4 className="font-semibold text-lg mb-4">Produto</h4>
          <ul className="space-y-2 text-gray-400">
            <li><a href="#funcionalidades" className="hover:text-white transition flex items-center gap-2"><Sparkles className="w-4 h-4" /> Funcionalidades</a></li>
            <li><a href="#planos" className="hover:text-white transition flex items-center gap-2"><Crown className="w-4 h-4" /> Planos</a></li>
            <li><a href="#sobre" className="hover:text-white transition flex items-center gap-2"><Building2 className="w-4 h-4" /> Sobre</a></li>
            <li><Link to="/login" className="hover:text-white transition flex items-center gap-2"><UserCheck className="w-4 h-4" /> Login</Link></li>
          </ul>
        </div>
        
        <div>
          <h4 className="font-semibold text-lg mb-4">Contato</h4>
          <ul className="space-y-2 text-gray-400">
            <li className="flex items-center gap-2"><Mail className="w-4 h-4" /> {EMPRESA.email}</li>
            <li className="flex items-center gap-2"><Phone className="w-4 h-4" /> {EMPRESA.telefone}</li>
            <li className="flex items-center gap-2"><MessageCircle className="w-4 h-4" /> WhatsApp: {EMPRESA.whatsapp}</li>
            <li className="flex items-start gap-2"><MapPin className="w-4 h-4 mt-1" /> {EMPRESA.endereco}</li>
          </ul>
        </div>
        
        <div>
          <h4 className="font-semibold text-lg mb-4">Legal</h4>
          <ul className="space-y-2 text-gray-400">
            <li><Link to="/termos" className="hover:text-white transition flex items-center gap-2"><FileText className="w-4 h-4" /> Termos de Uso</Link></li>
            <li><Link to="/privacidade" className="hover:text-white transition flex items-center gap-2"><Lock className="w-4 h-4" /> Política de Privacidade</Link></li>
            <li><Link to="/lgpd" className="hover:text-white transition flex items-center gap-2"><Scale className="w-4 h-4" /> LGPD</Link></li>
          </ul>
        </div>
      </div>
      
      <div className="border-t border-gray-800 pt-8 text-center text-gray-400">
        <p>&copy; {new Date().getFullYear()} {EMPRESA.nome}. Todos os direitos reservados.</p>
        <p className="text-sm mt-2">Versão {EMPRESA.versao} | Em desenvolvimento</p>
      </div>
    </div>
  </footer>
)

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <HeroSection />
      <SobreSection />
      <StatsSection />
      <FeaturesSection />
      <PricingSection />
      <CTASection />
      <Footer />
    </div>
  )
}

// Mantenho o StatsSection igual (sem alterações)
const StatsSection = () => {
  const stats = [
    { value: 'Em Breve', label: 'Lançamento Oficial', icon: Building2, color: 'blue' },
    { value: '50+', label: 'Interessados', icon: Users, color: 'green' },
    { value: '100%', label: 'Foco no Cliente', icon: Heart, color: 'yellow' },
    { value: '24/7', label: 'Suporte', icon: Headphones, color: 'purple' }
  ]

  const colors = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    yellow: 'bg-yellow-50 text-yellow-600',
    purple: 'bg-purple-50 text-purple-600'
  }

  return (
    <section className="py-16 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
          {stats.map((stat, idx) => (
            <div key={idx} className="text-center group">
              <div className={`inline-flex p-4 ${colors[stat.color]} rounded-2xl mb-4 group-hover:scale-110 transition`}>
                <stat.icon className="w-8 h-8" />
              </div>
              <p className="text-3xl font-bold text-gray-900">{stat.value}</p>
              <p className="text-gray-600">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}