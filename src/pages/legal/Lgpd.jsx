import { Link } from 'react-router-dom'
import { Shield, Database, Lock, UserCheck, FileText, Mail, Phone, Globe, CheckCircle, AlertCircle, Scale, Users, Clock } from 'lucide-react'

export default function Lgpd() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b">
        <div className="max-w-4xl mx-auto px-4 py-8">
          <Link to="/" className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-700 mb-4">
            ← Voltar para o início
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-xl flex items-center justify-center">
              <Scale className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">LGPD - Lei Geral de Proteção de Dados</h1>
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
              1. Conformidade com a LGPD
            </h2>
            <p className="text-gray-700 leading-relaxed">
              O MedSync está comprometido com a proteção de dados pessoais e com a conformidade com a Lei Geral 
              de Proteção de Dados (LGPD - Lei nº 13.709/2018). Esta política complementa nossa Política de 
              Privacidade e detalha como tratamos seus dados pessoais em conformidade com a legislação brasileira.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Database className="w-6 h-6 text-blue-600" />
              2. Bases Legais para Tratamento de Dados
            </h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              Tratamos seus dados pessoais com base nas seguintes hipóteses legais:
            </p>
            <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
              <li><strong>Execução de contrato:</strong> Para fornecer nossos serviços de conciliação hospitalar</li>
              <li><strong>Consentimento:</strong> Quando você autoriza explicitamente o tratamento</li>
              <li><strong>Obrigação legal:</strong> Para cumprir exigências regulatórias do setor de saúde</li>
              <li><strong>Interesse legítimo:</strong> Para melhorar nossos serviços e proteger o sistema</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <UserCheck className="w-6 h-6 text-blue-600" />
              3. Seus Direitos como Titular (LGPD)
            </h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              A LGPD garante a você, titular dos dados, os seguintes direitos:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div className="bg-blue-50 rounded-lg p-3">
                <CheckCircle className="w-5 h-5 text-blue-600 mb-2" />
                <p className="font-medium">Confirmação da existência de tratamento</p>
              </div>
              <div className="bg-blue-50 rounded-lg p-3">
                <CheckCircle className="w-5 h-5 text-blue-600 mb-2" />
                <p className="font-medium">Acesso aos dados</p>
              </div>
              <div className="bg-blue-50 rounded-lg p-3">
                <CheckCircle className="w-5 h-5 text-blue-600 mb-2" />
                <p className="font-medium">Correção de dados incompletos</p>
              </div>
              <div className="bg-blue-50 rounded-lg p-3">
                <CheckCircle className="w-5 h-5 text-blue-600 mb-2" />
                <p className="font-medium">Anonimização, bloqueio ou eliminação</p>
              </div>
              <div className="bg-blue-50 rounded-lg p-3">
                <CheckCircle className="w-5 h-5 text-blue-600 mb-2" />
                <p className="font-medium">Portabilidade dos dados</p>
              </div>
              <div className="bg-blue-50 rounded-lg p-3">
                <CheckCircle className="w-5 h-5 text-blue-600 mb-2" />
                <p className="font-medium">Revogação do consentimento</p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Lock className="w-6 h-6 text-blue-600" />
              4. Encarregado de Proteção de Dados (DPO)
            </h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              Designamos um Encarregado de Proteção de Dados (Data Protection Officer - DPO) para atuar como 
              canal de comunicação entre o MedSync, os titulares dos dados e a ANPD.
            </p>
            <div className="bg-gray-50 rounded-lg p-4">
              <p className="font-medium text-gray-900">DPO - Encarregado de Proteção de Dados</p>
              <p className="text-gray-600">Nome: Dra. Mariana Santos</p>
              <p className="text-gray-600">Email: dpo@medsync.com.br</p>
              <p className="text-gray-600">Telefone: (11) 3000-0000</p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Database className="w-6 h-6 text-blue-600" />
              5. Compartilhamento com Terceiros
            </h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              Compartilhamos dados apenas quando necessário e sempre com base legal, incluindo:
            </p>
            <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
              <li><strong>Operadoras de saúde:</strong> Para processamento de guias TISS e conciliações</li>
              <li><strong>Processadores de pagamento:</strong> Para cobrança de assinaturas</li>
              <li><strong>Autoridades reguladoras:</strong> Quando exigido por lei (ANS, Receita Federal)</li>
              <li><strong>Provedores de infraestrutura:</strong> Hospedagem e serviços de cloud</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <AlertCircle className="w-6 h-6 text-yellow-600" />
              6. Transferência Internacional de Dados
            </h2>
            <p className="text-gray-700 leading-relaxed">
              O MedSync pode transferir dados para servidores localizados no exterior (como provedores de cloud), 
              sempre garantindo o mesmo nível de proteção exigido pela LGPD. Utilizamos cláusulas contratuais 
              padrão e garantias adequadas para essas transferências.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Clock className="w-6 h-6 text-blue-600" />
              7. Prazo de Retenção de Dados
            </h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              Mantemos seus dados pelo tempo necessário para:
            </p>
            <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
              <li>Cumprir obrigações legais e regulatórias (mínimo de 5 anos para documentos fiscais)</li>
              <li>Fornecer nossos serviços durante o período de contrato</li>
              <li>Defender direitos em processos judiciais, administrativos ou arbitrais</li>
              <li>Atender a prazos prescricionais aplicáveis</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Shield className="w-6 h-6 text-blue-600" />
              8. Segurança da Informação
            </h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              Implementamos medidas técnicas e organizacionais para proteger seus dados, incluindo:
            </p>
            <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
              <li>Criptografia de dados em repouso e em trânsito</li>
              <li>Controles de acesso rigorosos e autenticação multifator</li>
              <li>Monitoramento contínuo e resposta a incidentes</li>
              <li>Backups criptografados e testes de recuperação</li>
              <li>Treinamento periódico de colaboradores</li>
              <li>Planos de resposta a incidentes de segurança</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <AlertCircle className="w-6 h-6 text-red-600" />
              9. Comunicação de Incidentes
            </h2>
            <p className="text-gray-700 leading-relaxed">
              Em caso de incidente de segurança que possa causar risco ou dano relevante aos titulares, 
              notificaremos a ANPD e os titulares em até 48 horas, conforme exigido pela LGPD, informando 
              sobre o ocorrido, os dados afetados e as medidas tomadas.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Users className="w-6 h-6 text-blue-600" />
              10. Exercício de Direitos
            </h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              Para exercer seus direitos como titular de dados, você pode:
            </p>
            <div className="bg-gray-50 rounded-lg p-4 space-y-3">
              <p className="flex items-center gap-2"><Mail className="w-4 h-4 text-blue-600" /> Enviar email para: lgpd@medsync.com.br</p>
              <p className="flex items-center gap-2"><Phone className="w-4 h-4 text-blue-600" /> Ligar para: (11) 3000-0000</p>
              <p className="flex items-center gap-2"><Globe className="w-4 h-4 text-blue-600" /> Acessar o portal do titular: https://medsync.com.br/privacidade/requisicao</p>
            </div>
            <p className="text-gray-700 leading-relaxed mt-4">
              Responderemos sua solicitação em até 15 dias, conforme previsto na LGPD.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <FileText className="w-6 h-6 text-blue-600" />
              11. Atualizações desta Política
            </h2>
            <p className="text-gray-700 leading-relaxed">
              Revisamos esta política periodicamente para garantir conformidade com a LGPD e com as melhores 
              práticas de proteção de dados. Notificaremos sobre mudanças significativas por email ou através 
              do sistema.
            </p>
          </section>

          <div className="border-t pt-6 text-center text-gray-500 text-sm">
            <p>Esta Política de LGPD entra em vigor a partir de {new Date().toLocaleDateString('pt-BR')}.</p>
            <p className="mt-2">MedSync - Tecnologia em Saúde © {new Date().getFullYear()}</p>
          </div>
        </div>
      </div>
    </div>
  )
}