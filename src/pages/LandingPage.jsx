import { useState } from 'react'
import { Link } from 'react-router-dom'
import { 
  Building2, FileText, BarChart3, Shield, CheckCircle, 
  ArrowRight, Menu, X, DollarSign, Clock, Users, 
  CreditCard, Download, Star, ChevronRight, Mail,
  Phone, MapPin, Facebook, Twitter, Linkedin, Instagram,
  Activity, TrendingUp, AlertCircle, Zap
} from 'lucide-react'

// =============================================
// COMPONENTE: Navbar
// =============================================
const Navbar = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  return (
    <nav className="bg-white border-b sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <div className="flex items-center">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-xl flex items-center justify-center">
              <Activity className="w-6 h-6 text-white" />
            </div>
            <span className="ml-3 text-xl font-bold text-gray-900">
              Concilia<span className="text-blue-600">SaaS</span>
            </span>
          </div>

          {/* Desktop Menu */}
          <div className="hidden md:flex items-center space-x-8">
            <a href="#funcionalidades" className="text-gray-600 hover:text-gray-900">Funcionalidades</a>
            <a href="#planos" className="text-gray-600 hover:text-gray-900">Planos</a>
            <a href="#depoimentos" className="text-gray-600 hover:text-gray-900">Depoimentos</a>
            <a href="#contato" className="text-gray-600 hover:text-gray-900">Contato</a>
            <Link to="/login" className="text-gray-600 hover:text-gray-900">Login</Link>
            <Link 
              to="/registro" 
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition"
            >
              Começar Grátis
            </Link>
          </div>

          {/* Mobile Menu Button */}
          <button 
            className="md:hidden"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t bg-white">
          <div className="px-4 py-3 space-y-2">
            <a href="#funcionalidades" className="block py-2 text-gray-600">Funcionalidades</a>
            <a href="#planos" className="block py-2 text-gray-600">Planos</a>
            <a href="#depoimentos" className="block py-2 text-gray-600">Depoimentos</a>
            <a href="#contato" className="block py-2 text-gray-600">Contato</a>
            <Link to="/login" className="block py-2 text-gray-600">Login</Link>
            <Link 
              to="/registro" 
              className="block w-full text-center bg-blue-600 text-white px-4 py-2 rounded-lg"
            >
              Começar Grátis
            </Link>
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
            Economize tempo e aumente sua receita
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
            <Link 
              to="/registro" 
              className="bg-blue-600 text-white px-8 py-4 rounded-lg text-lg font-medium hover:bg-blue-700 transition flex items-center justify-center gap-2"
            >
              Começar Teste Grátis
              <ArrowRight className="w-5 h-5" />
            </Link>
            <a 
              href="#funcionalidades" 
              className="border border-gray-300 text-gray-700 px-8 py-4 rounded-lg text-lg font-medium hover:bg-gray-50 transition flex items-center justify-center"
            >
              Saiba Mais
            </a>
          </div>
          
          <div className="flex items-center gap-8 text-sm text-gray-500">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-green-500" />
              14 dias grátis
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-green-500" />
              Sem cartão de crédito
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-green-500" />
              Cancele quando quiser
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
            <img 
              src="/dashboard-preview.png" 
              alt="Dashboard Preview" 
              className="rounded-lg w-full"
              onError={(e) => {
                e.target.style.display = 'none'
                e.target.nextSibling.style.display = 'block'
              }}
            />
            <div className="hidden bg-gradient-to-br from-blue-50 to-indigo-50 rounded-lg p-8 text-center">
              <BarChart3 className="w-16 h-16 text-blue-600 mx-auto mb-4" />
              <p className="text-lg font-medium text-gray-900">Dashboard Preview</p>
              <p className="text-gray-600">Visualize seus dados em tempo real</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
)

// =============================================
// COMPONENTE: Stats Section
// =============================================
const StatsSection = () => {
  const stats = [
    { value: '+500', label: 'Hospitais e Clínicas', icon: Building2 },
    { value: 'R$ 2B+', label: 'em Conciliações', icon: DollarSign },
    { value: '98%', label: 'de Satisfação', icon: Star },
    { value: '24/7', label: 'Suporte', icon: Clock }
  ]

  return (
    <section className="py-16 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
          {stats.map((stat, idx) => (
            <div key={idx} className="text-center">
              <div className="inline-flex p-4 bg-blue-50 rounded-2xl mb-4">
                <stat.icon className="w-8 h-8 text-blue-600" />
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

// =============================================
// COMPONENTE: Features Section
// =============================================
const FeaturesSection = () => {
  const features = [
    {
      icon: FileText,
      title: 'Conciliação Automática',
      description: 'Importe XMLs TISS e concilie automaticamente com as faturas dos convênios.',
      color: 'blue'
    },
    {
      icon: AlertCircle,
      title: 'Gestão de Glosas',
      description: 'Identifique, categorize e gerencie glosas de forma eficiente.',
      color: 'red'
    },
    {
      icon: TrendingUp,
      title: 'Recursos Financeiros',
      description: 'Acompanhe recursos abertos e aumente sua taxa de recuperação.',
      color: 'green'
    },
    {
      icon: BarChart3,
      title: 'Relatórios Avançados',
      description: 'Dashboards e relatórios personalizados para tomada de decisão.',
      color: 'purple'
    },
    {
      icon: Building2,
      title: 'Multi-Unidades',
      description: 'Gerencie múltiplas unidades em um único lugar.',
      color: 'orange'
    },
    {
      icon: Shield,
      title: 'Conformidade ANS',
      description: 'Totalmente alinhado com os padrões TISS da ANS.',
      color: 'indigo'
    }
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
          <h2 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-4">
            Tudo que você precisa em um só lugar
          </h2>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto">
            Funcionalidades completas para gestão financeira hospitalar
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feature, idx) => (
            <div key={idx} className="bg-white rounded-xl p-6 shadow-sm hover:shadow-md transition">
              <div className={`w-12 h-12 ${colors[feature.color]} rounded-xl flex items-center justify-center mb-4`}>
                <feature.icon className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">{feature.title}</h3>
              <p className="text-gray-600">{feature.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// =============================================
// COMPONENTE: Pricing Section
// =============================================
const PricingSection = () => {
  const planos = [
    {
      nome: 'Trial',
      preco: 'Grátis',
      periodo: '14 dias',
      features: ['1 unidade', 'Processamento básico', 'Suporte por email'],
      cta: 'Começar Grátis',
      popular: false
    },
    {
      nome: 'Basic',
      preco: 'R$ 297',
      periodo: '/mês',
      features: ['Até 3 unidades', 'Processamento ilimitado', 'Relatórios', 'Suporte prioritário'],
      cta: 'Assinar Basic',
      popular: false
    },
    {
      nome: 'Pro',
      preco: 'R$ 597',
      periodo: '/mês',
      features: ['Até 10 unidades', 'Conciliação com IA', 'API de integração', 'Suporte 24/7'],
      cta: 'Assinar Pro',
      popular: true
    },
    {
      nome: 'Enterprise',
      preco: 'Personalizado',
      periodo: '',
      features: ['Unidades ilimitadas', 'SLA garantido', 'Treinamento dedicado', 'Gerente exclusivo'],
      cta: 'Falar com Vendas',
      popular: false
    }
  ]

  return (
    <section id="planos" className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-4">
            Planos para todos os tamanhos
          </h2>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto">
            Escolha o plano ideal para sua instituição
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {planos.map((plano, idx) => (
            <div 
              key={idx} 
              className={`bg-white rounded-2xl shadow-lg border-2 p-6 relative ${
                plano.popular ? 'border-purple-500' : 'border-gray-200'
              }`}
            >
              {plano.popular && (
                <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                  <span className="bg-purple-500 text-white px-4 py-1 rounded-full text-sm font-medium">
                    Mais Popular
                  </span>
                </div>
              )}
              <h3 className="text-xl font-bold mb-2">{plano.nome}</h3>
              <div className="mb-4">
                <span className="text-3xl font-bold">{plano.preco}</span>
                <span className="text-gray-600">{plano.periodo}</span>
              </div>
              <ul className="space-y-2 mb-6">
                {plano.features.map((f, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <CheckCircle className="w-5 h-5 text-green-500" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <Link
                to={plano.nome === 'Enterprise' ? '/contato' : '/registro'}
                className={`block w-full text-center py-2.5 rounded-lg font-medium transition ${
                  plano.popular
                    ? 'bg-purple-600 text-white hover:bg-purple-700'
                    : 'bg-blue-600 text-white hover:bg-blue-700'
                }`}
              >
                {plano.cta}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// =============================================
// COMPONENTE: Testimonials Section
// =============================================
const TestimonialsSection = () => {
  const testimonials = [
    {
      name: 'Dra. Ana Silva',
      role: 'Diretora Financeira - Hospital Santa Casa',
      content: 'O ConciliaSaaS transformou nossa gestão financeira. Reduzimos em 40% o tempo de conciliação e aumentamos a recuperação de glosas.',
      avatar: '👩‍⚕️'
    },
    {
      name: 'Dr. Carlos Mendes',
      role: 'CEO - Grupo Vida Saúde',
      content: 'Gerimos 8 unidades com o sistema. A visão consolidada e os relatórios são excelentes para tomada de decisão.',
      avatar: '👨‍⚕️'
    },
    {
      name: 'Patricia Oliveira',
      role: 'Coordenadora de Faturamento',
      content: 'A importação de XML TISS automatizada economiza horas de trabalho da minha equipe todos os dias.',
      avatar: '👩‍💼'
    }
  ]

  return (
    <section id="depoimentos" className="py-20 bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-4">
            O que nossos clientes dizem
          </h2>
          <p className="text-xl text-gray-600">
            Profissionais de saúde confiam no ConciliaSaaS
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {testimonials.map((t, idx) => (
            <div key={idx} className="bg-white rounded-xl p-6 shadow-sm">
              <div className="flex items-center gap-1 mb-4">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-5 h-5 text-yellow-400 fill-current" />
                ))}
              </div>
              <p className="text-gray-700 mb-6">"{t.content}"</p>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center text-2xl">
                  {t.avatar}
                </div>
                <div>
                  <p className="font-semibold text-gray-900">{t.name}</p>
                  <p className="text-sm text-gray-500">{t.role}</p>
                </div>
              </div>
            </div>
          ))}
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
      <h2 className="text-3xl lg:text-4xl font-bold text-white mb-4">
        Pronto para otimizar sua gestão financeira?
      </h2>
      <p className="text-xl text-blue-100 mb-8">
        Comece seu teste grátis de 14 dias. Sem compromisso, sem cartão de crédito.
      </p>
      <div className="flex flex-col sm:flex-row gap-4 justify-center">
        <Link 
          to="/registro" 
          className="bg-white text-blue-600 px-8 py-4 rounded-lg text-lg font-medium hover:bg-gray-100 transition"
        >
          Começar Agora
        </Link>
        <a 
          href="#contato" 
          className="border border-white text-white px-8 py-4 rounded-lg text-lg font-medium hover:bg-white/10 transition"
        >
          Falar com Consultor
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
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <Activity className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-xl">ConciliaSaaS</span>
          </div>
          <p className="text-gray-400 mb-4">
            Sistema completo de conciliação hospitalar para grupos multi-unidade.
          </p>
          <div className="flex gap-3">
            <a href="#" className="text-gray-400 hover:text-white"><Facebook className="w-5 h-5" /></a>
            <a href="#" className="text-gray-400 hover:text-white"><Twitter className="w-5 h-5" /></a>
            <a href="#" className="text-gray-400 hover:text-white"><Linkedin className="w-5 h-5" /></a>
            <a href="#" className="text-gray-400 hover:text-white"><Instagram className="w-5 h-5" /></a>
          </div>
        </div>
        
        <div>
          <h4 className="font-semibold text-lg mb-4">Produto</h4>
          <ul className="space-y-2 text-gray-400">
            <li><a href="#funcionalidades" className="hover:text-white">Funcionalidades</a></li>
            <li><a href="#planos" className="hover:text-white">Planos</a></li>
            <li><Link to="/login" className="hover:text-white">Login</Link></li>
            <li><Link to="/registro" className="hover:text-white">Criar Conta</Link></li>
          </ul>
        </div>
        
        <div>
          <h4 className="font-semibold text-lg mb-4">Contato</h4>
          <ul className="space-y-2 text-gray-400">
            <li className="flex items-center gap-2">
              <Mail className="w-4 h-4" /> contato@conciliasaas.com.br
            </li>
            <li className="flex items-center gap-2">
              <Phone className="w-4 h-4" /> (11) 3000-0000
            </li>
            <li className="flex items-center gap-2">
              <MapPin className="w-4 h-4" /> São Paulo, SP
            </li>
          </ul>
        </div>
        
        <div>
          <h4 className="font-semibold text-lg mb-4">Legal</h4>
          <ul className="space-y-2 text-gray-400">
            <li><Link to="/termos" className="hover:text-white">Termos de Uso</Link></li>
            <li><Link to="/privacidade" className="hover:text-white">Privacidade</Link></li>
            <li><Link to="/lgpd" className="hover:text-white">LGPD</Link></li>
          </ul>
        </div>
      </div>
      
      <div className="border-t border-gray-800 pt-8 text-center text-gray-400">
        <p>&copy; {new Date().getFullYear()} ConciliaSaaS. Todos os direitos reservados.</p>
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
      <StatsSection />
      <FeaturesSection />
      <PricingSection />
      <TestimonialsSection />
      <CTASection />
      <Footer />
    </div>
  )
}