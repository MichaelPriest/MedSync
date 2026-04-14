import { Link } from 'react-router-dom'
import { Shield, CheckCircle, AlertCircle, FileText, Clock, Users, Database, Lock, Globe, Mail, Phone, CreditCard, X } from 'lucide-react'

export default function Termos() {
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b">
        <div className="max-w-4xl mx-auto px-4 py-8">
          <Link to="/" className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-700 mb-4">
            ← Voltar para o início
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-xl flex items-center justify-center">
              <Shield className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Termos de Uso</h1>
              <p className="text-gray-600">Última atualização: {new Date().toLocaleDateString('pt-BR')}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="bg-white rounded-2xl shadow-sm border p-8 space-y-8">
          {/* Introdução */}
          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <FileText className="w-6 h-6 text-blue-600" />
              1. Introdução
            </h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              Bem-vindo ao MedSync. Ao acessar ou utilizar nossa plataforma de conciliação hospitalar, 
              você concorda com estes Termos de Uso. Leia atentamente antes de utilizar nossos serviços.
            </p>
            <p className="text-gray-700 leading-relaxed">
              O MedSync é uma plataforma SaaS (Software as a Service) que oferece soluções de conciliação 
              hospitalar, gestão de glosas, recursos e faturamento para instituições de saúde.
            </p>
          </section>

          {/* Aceitação dos Termos */}
          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <CheckCircle className="w-6 h-6 text-green-600" />
              2. Aceitação dos Termos
            </h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              Ao se cadastrar e utilizar o MedSync, você declara que leu, compreendeu e concorda com 
              todos os termos e condições estabelecidos neste documento.
            </p>
            <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
              <li>Você deve ter capacidade legal para contratar nossos serviços</li>
              <li>As informações fornecidas durante o cadastro devem ser verdadeiras e atualizadas</li>
              <li>Você é responsável por manter a confidencialidade de suas credenciais de acesso</li>
              <li>O uso do sistema é de sua exclusiva responsabilidade</li>
            </ul>
          </section>

          {/* Serviços Oferecidos */}
          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Database className="w-6 h-6 text-blue-600" />
              3. Serviços Oferecidos
            </h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              O MedSync oferece as seguintes funcionalidades:
            </p>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
              <li className="flex items-center gap-2"><CheckCircle className="w-5 h-5 text-green-500" /> Conciliação de guias TISS</li>
              <li className="flex items-center gap-2"><CheckCircle className="w-5 h-5 text-green-500" /> Gestão de glosas e recursos</li>
              <li className="flex items-center gap-2"><CheckCircle className="w-5 h-5 text-green-500" /> Importação de XML TISS</li>
              <li className="flex items-center gap-2"><CheckCircle className="w-5 h-5 text-green-500" /> Relatórios gerenciais</li>
              <li className="flex items-center gap-2"><CheckCircle className="w-5 h-5 text-green-500" /> Gestão multi-unidades</li>
              <li className="flex items-center gap-2"><CheckCircle className="w-5 h-5 text-green-500" /> Integração com operadoras</li>
            </ul>
          </section>

          {/* Planos e Pagamentos */}
          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <CreditCard className="w-6 h-6 text-blue-600" />
              4. Planos e Pagamentos
            </h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              Oferecemos diferentes planos de assinatura para atender às necessidades da sua instituição:
            </p>
            <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4 mb-4">
              <li><strong>Trial:</strong> Período de teste gratuito de 14 dias</li>
              <li><strong>Basic:</strong> Plano inicial para pequenas clínicas</li>
              <li><strong>Pro:</strong> Plano completo para hospitais e grupos</li>
              <li><strong>Enterprise:</strong> Solução personalizada para grandes redes</li>
            </ul>
            <p className="text-gray-700 leading-relaxed">
              Os pagamentos são processados mensal ou anualmente, conforme escolhido no momento da assinatura. 
              O valor é cobrado antecipadamente e não reembolsável, exceto conforme previsto em lei.
            </p>
          </section>

          {/* Obrigações do Usuário */}
          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Users className="w-6 h-6 text-blue-600" />
              5. Obrigações do Usuário
            </h2>
            <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
              <li>Manter a confidencialidade de sua senha e credenciais de acesso</li>
              <li>Não compartilhar o acesso com pessoas não autorizadas</li>
              <li>Utilizar o sistema apenas para fins legítimos e de acordo com a legislação</li>
              <li>Não tentar acessar dados de outros usuários ou sistemas</li>
              <li>Não realizar atividades que possam comprometer a segurança do sistema</li>
              <li>Informar imediatamente qualquer uso não autorizado de sua conta</li>
            </ul>
          </section>

          {/* Propriedade Intelectual */}
          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Lock className="w-6 h-6 text-blue-600" />
              6. Propriedade Intelectual
            </h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              Todo o conteúdo, código, design, marcas e tecnologias utilizadas no MedSync são de propriedade 
              exclusiva da empresa ou de seus licenciadores.
            </p>
            <p className="text-gray-700 leading-relaxed">
              É expressamente proibido copiar, modificar, distribuir, reproduzir ou criar obras derivadas 
              do software sem autorização prévia por escrito.
            </p>
          </section>

          {/* Limitação de Responsabilidade */}
          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <AlertCircle className="w-6 h-6 text-yellow-600" />
              7. Limitação de Responsabilidade
            </h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              O MedSync não se responsabiliza por:
            </p>
            <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
              <li>Erros ou imprecisões nos dados inseridos pelos usuários</li>
              <li>Interrupções temporárias do serviço por motivos técnicos ou manutenção</li>
              <li>Perdas ou danos indiretos decorrentes do uso do sistema</li>
              <li>Problemas de conexão com servidores de operadoras terceiras</li>
            </ul>
          </section>

          {/* Cancelamento e Rescisão */}
          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <X className="w-6 h-6 text-red-600" />
              8. Cancelamento e Rescisão
            </h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              O usuário pode cancelar sua assinatura a qualquer momento. O cancelamento entra em vigor 
              no final do ciclo de faturamento corrente.
            </p>
            <p className="text-gray-700 leading-relaxed">
              O MedSync reserva-se o direito de suspender ou encerrar a conta do usuário em caso de violação 
              destes termos, sem aviso prévio.
            </p>
          </section>

          {/* Alterações nos Termos */}
          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Clock className="w-6 h-6 text-blue-600" />
              9. Alterações nos Termos
            </h2>
            <p className="text-gray-700 leading-relaxed">
              Podemos atualizar estes Termos de Uso periodicamente. Notificaremos os usuários sobre 
              mudanças significativas por email ou através do próprio sistema. O uso continuado do serviço 
              após as alterações constitui aceitação dos novos termos.
            </p>
          </section>

          {/* Contato */}
          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Mail className="w-6 h-6 text-blue-600" />
              10. Contato
            </h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              Em caso de dúvidas sobre estes Termos de Uso, entre em contato conosco:
            </p>
            <div className="bg-gray-50 rounded-lg p-4 space-y-2">
              <p className="flex items-center gap-2"><Mail className="w-4 h-4 text-blue-600" /> legal@medsync.com.br</p>
              <p className="flex items-center gap-2"><Phone className="w-4 h-4 text-blue-600" /> (11) 3000-0000</p>
              <p className="flex items-center gap-2"><Globe className="w-4 h-4 text-blue-600" /> www.medsync.com.br</p>
            </div>
          </section>

          {/* Data de Vigência */}
          <div className="border-t pt-6 text-center text-gray-500 text-sm">
            <p>Estes Termos de Uso entram em vigor a partir de {new Date().toLocaleDateString('pt-BR')}.</p>
            <p className="mt-2">MedSync - Tecnologia em Saúde © {new Date().getFullYear()}</p>
          </div>
        </div>
      </div>
    </div>
  )
}