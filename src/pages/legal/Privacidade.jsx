import { Link } from 'react-router-dom'
import { Shield, Lock, Database, Eye, UserCheck, FileText, Mail, Phone, Globe, AlertCircle, CheckCircle, Clock } from 'lucide-react'

export default function Privacidade() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b">
        <div className="max-w-4xl mx-auto px-4 py-8">
          <Link to="/" className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-700 mb-4">
            ← Voltar para o início
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-xl flex items-center justify-center">
              <Lock className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Política de Privacidade</h1>
              <p className="text-gray-600">Última atualização: {new Date().toLocaleDateString('pt-BR')}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="bg-white rounded-2xl shadow-sm border p-8 space-y-8">
          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Shield className="w-6 h-6 text-blue-600" />
              1. Nosso Compromisso com sua Privacidade
            </h2>
            <p className="text-gray-700 leading-relaxed">
              No MedSync, valorizamos e respeitamos sua privacidade. Esta Política de Privacidade descreve 
              como coletamos, usamos, armazenamos e protegemos suas informações pessoais ao utilizar nossa 
              plataforma de conciliação hospitalar.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Database className="w-6 h-6 text-blue-600" />
              2. Informações que Coletamos
            </h2>
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Informações da Empresa:</h3>
                <ul className="list-disc list-inside text-gray-700 ml-4">
                  <li>Nome da instituição</li>
                  <li>CNPJ</li>
                  <li>Endereço completo</li>
                  <li>Telefone e email corporativo</li>
                </ul>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Informações dos Usuários:</h3>
                <ul className="list-disc list-inside text-gray-700 ml-4">
                  <li>Nome completo</li>
                  <li>Email profissional</li>
                  <li>Cargo e função</li>
                  <li>Telefone de contato</li>
                </ul>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Dados de Utilização:</h3>
                <ul className="list-disc list-inside text-gray-700 ml-4">
                  <li>Logs de acesso e atividades</li>
                  <li>IP e dados de navegação</li>
                  <li>Preferências de uso do sistema</li>
                  <li>Histórico de conciliações</li>
                </ul>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Eye className="w-6 h-6 text-blue-600" />
              3. Como Utilizamos suas Informações
            </h2>
            <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
              <li>Fornecer e manter nossos serviços de conciliação hospitalar</li>
              <li>Processar pagamentos e gerenciar assinaturas</li>
              <li>Melhorar e personalizar sua experiência no sistema</li>
              <li>Enviar notificações importantes sobre o serviço</li>
              <li>Atender solicitações de suporte técnico</li>
              <li>Cumprir obrigações legais e regulatórias</li>
              <li>Analisar métricas de uso e desempenho</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Lock className="w-6 h-6 text-blue-600" />
              4. Compartilhamento de Informações
            </h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              Não vendemos, alugamos ou compartilhamos suas informações pessoais com terceiros para fins de marketing. 
              Podemos compartilhar dados apenas nas seguintes situações:
            </p>
            <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
              <li>Com seu consentimento explícito</li>
              <li>Para cumprir obrigações legais ou ordens judiciais</li>
              <li>Com provedores de serviços que nos auxiliam na operação (processamento de pagamentos, hospedagem)</li>
              <li>Em caso de fusão, aquisição ou venda da empresa</li>
              <li>Para proteger direitos, propriedade ou segurança do MedSync e usuários</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Database className="w-6 h-6 text-blue-600" />
              5. Armazenamento e Segurança
            </h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              Utilizamos medidas de segurança avançadas para proteger suas informações, incluindo:
            </p>
            <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
              <li>Criptografia de dados em trânsito (SSL/TLS)</li>
              <li>Armazenamento seguro em servidores com controle de acesso</li>
              <li>Backups regulares para prevenção de perda de dados</li>
              <li>Controles de acesso baseados em função (RBAC)</li>
              <li>Monitoramento contínuo de atividades suspeitas</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <UserCheck className="w-6 h-6 text-blue-600" />
              6. Seus Direitos
            </h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              Você tem os seguintes direitos sobre suas informações pessoais:
            </p>
            <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
              <li>Acessar suas informações pessoais</li>
              <li>Corrigir dados incompletos ou incorretos</li>
              <li>Solicitar a exclusão de seus dados (quando aplicável)</li>
              <li>Revogar consentimentos previamente fornecidos</li>
              <li>Exportar seus dados em formato portável</li>
              <li>Solicitar informações sobre o tratamento de dados</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Clock className="w-6 h-6 text-blue-600" />
              7. Retenção de Dados
            </h2>
            <p className="text-gray-700 leading-relaxed">
              Mantemos suas informações enquanto sua conta estiver ativa ou conforme necessário para fornecer 
              nossos serviços. Após o cancelamento da conta, os dados podem ser mantidos por até 90 dias para 
              fins de backup e recuperação, ou conforme exigido por lei.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Globe className="w-6 h-6 text-blue-600" />
              8. Cookies e Tecnologias de Rastreamento
            </h2>
            <p className="text-gray-700 leading-relaxed">
              Utilizamos cookies e tecnologias similares para melhorar sua experiência, analisar o uso do sistema 
              e lembrar suas preferências. Você pode configurar seu navegador para recusar cookies, mas isso 
              pode afetar a funcionalidade do sistema.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <AlertCircle className="w-6 h-6 text-yellow-600" />
              9. Dados de Menores
            </h2>
            <p className="text-gray-700 leading-relaxed">
              O MedSync não é direcionado a menores de 18 anos. Não coletamos intencionalmente informações 
              pessoais de menores. Se você é responsável por um menor e descobre que ele nos forneceu dados, 
              entre em contato para que possamos removê-los.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Mail className="w-6 h-6 text-blue-600" />
              10. Contato
            </h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              Para questões relacionadas à privacidade ou para exercer seus direitos, entre em contato:
            </p>
            <div className="bg-gray-50 rounded-lg p-4 space-y-2">
              <p className="flex items-center gap-2"><Mail className="w-4 h-4 text-blue-600" /> privacidade@medsync.com.br</p>
              <p className="flex items-center gap-2"><Phone className="w-4 h-4 text-blue-600" /> (11) 3000-0000</p>
              <p className="flex items-center gap-2"><Globe className="w-4 h-4 text-blue-600" /> www.medsync.com.br/privacidade</p>
            </div>
          </section>

          <div className="border-t pt-6 text-center text-gray-500 text-sm">
            <p>Esta Política de Privacidade entra em vigor a partir de {new Date().toLocaleDateString('pt-BR')}.</p>
            <p className="mt-2">MedSync - Tecnologia em Saúde © {new Date().getFullYear()}</p>
          </div>
        </div>
      </div>
    </div>
  )
}