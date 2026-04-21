import { Link } from 'react-router-dom'
import {
  BookOpen,
  LifeBuoy,
  LayoutDashboard,
  FileText,
  AlertTriangle,
  ShieldCheck,
  Bell,
  Settings,
  BarChart3,
  Building2,
  CreditCard,
  ArrowRight,
  CheckCircle2
} from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'

const trilhasCliente = [
  {
    titulo: '1) Registrar Conciliação',
    descricao: 'Importe XML ou preencha manualmente, confirme valores e salve a conciliação.',
    rota: '/conciliacao/nova'
  },
  {
    titulo: '2) Registrar Recebimento',
    descricao: 'Na conciliação, clique em recebimento e informe valor/data do pagamento.',
    rota: '/conciliacao'
  },
  {
    titulo: '3) Tratar Glosa e Recurso',
    descricao: 'Se houver glosa, registre motivo e faça recurso individual ou em lote.',
    rota: '/conciliacao'
  },
  {
    titulo: '4) Anexar Evidências',
    descricao: 'Anexe XML, nota fiscal e protocolo para manter rastreabilidade do processo.',
    rota: '/conciliacao'
  }
]

const modulos = [
  { titulo: 'Dashboard', descricao: 'Visão geral de volume, valores e status.', icone: LayoutDashboard, rota: '/dashboard' },
  { titulo: 'Conciliações', descricao: 'Fluxo operacional completo: recebimento, glosa, recurso e baixa.', icone: FileText, rota: '/conciliacao' },
  { titulo: 'Unidades', descricao: 'Cadastro e gestão de unidades de atendimento.', icone: Building2, rota: '/unidades' },
  { titulo: 'Convênios', descricao: 'Cadastro de operadoras/convênios e dados de integração.', icone: CreditCard, rota: '/convenios' },
  { titulo: 'Relatórios', descricao: 'Análises de desempenho financeiro e operacional.', icone: BarChart3, rota: '/relatorios' },
  { titulo: 'Notificações', descricao: 'Alertas de pendências e atualizações importantes.', icone: Bell, rota: '/notificacoes' }
]

const faqs = [
  {
    pergunta: 'Por que alguns botões ficam apagados na Conciliação?',
    resposta: 'Eles indicam etapas já registradas/concluídas. Você ainda pode clicar para visualizar, mas o estado mostra que já existe registro.'
  },
  {
    pergunta: 'Como usar os temas e personalização?',
    resposta: 'Acesse Configurações e escolha tema, tamanho de fonte e se deseja animações. As preferências são salvas automaticamente no navegador.'
  },
  {
    pergunta: 'Como funciona recurso em lote?',
    resposta: 'No módulo de Recursos, selecione várias glosas, preencha justificativa/valores e gere XML TISS para download ou registro em lote.'
  },
  {
    pergunta: 'Como evitar perda de dados?',
    resposta: 'Sempre finalize cada etapa com salvar, anexe documentos (XML/nota/protocolo) e acompanhe as notificações de pendências.'
  }
]

export default function CentralAjuda() {
  const { profile } = useAuth()
  const isGestor = profile?.role === 'admin_sistema'

  return (
    <div className="p-4 lg:p-6 space-y-6">
      <section className="bg-white rounded-xl border p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <LifeBuoy className="w-6 h-6 text-blue-600" />
              Central de Ajuda
            </h1>
            <p className="text-gray-600 mt-2">
              Guia rápido do MedSync com base nos principais fluxos do sistema.
            </p>
          </div>
          <Link to="/configuracoes/sistema" className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm">
            <Settings className="w-4 h-4" />
            Ir para Configurações
          </Link>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border p-6">
          <h2 className="font-semibold text-gray-900 flex items-center gap-2 mb-4">
            <BookOpen className="w-5 h-5 text-blue-600" />
            Trilha Recomendada (Operação)
          </h2>
          <div className="space-y-3">
            {trilhasCliente.map((item) => (
              <Link key={item.titulo} to={item.rota} className="block p-3 rounded-lg border hover:bg-gray-50">
                <p className="font-medium text-gray-900">{item.titulo}</p>
                <p className="text-sm text-gray-600">{item.descricao}</p>
              </Link>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border p-6">
          <h2 className="font-semibold text-gray-900 flex items-center gap-2 mb-4">
            <AlertTriangle className="w-5 h-5 text-amber-600" />
            Boas Práticas
          </h2>
          <ul className="space-y-3 text-sm text-gray-700">
            <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 mt-0.5 text-green-600" />Registre recebimento antes de glosa/recurso para habilitar o fluxo completo.</li>
            <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 mt-0.5 text-green-600" />Use anexos (XML, nota e protocolo) para manter auditoria e rastreabilidade.</li>
            <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 mt-0.5 text-green-600" />No recurso em lote, valide valores e justificativas antes de salvar.</li>
            <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 mt-0.5 text-green-600" />Acompanhe notificações para identificar pendências rapidamente.</li>
          </ul>
        </div>
      </section>

      <section className="bg-white rounded-xl border p-6">
        <h2 className="font-semibold text-gray-900 mb-4">Mapa do Sistema</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {modulos.map((modulo) => {
            const Icone = modulo.icone
            return (
              <Link key={modulo.titulo} to={modulo.rota} className="p-4 border rounded-lg hover:bg-gray-50 transition">
                <div className="flex items-center justify-between mb-2">
                  <Icone className="w-5 h-5 text-blue-600" />
                  <ArrowRight className="w-4 h-4 text-gray-400" />
                </div>
                <p className="font-medium text-gray-900">{modulo.titulo}</p>
                <p className="text-sm text-gray-600">{modulo.descricao}</p>
              </Link>
            )
          })}
        </div>
      </section>

      <section className="bg-white rounded-xl border p-6">
        <h2 className="font-semibold text-gray-900 mb-4">Perguntas Frequentes</h2>
        <div className="space-y-3">
          {faqs.map((faq) => (
            <div key={faq.pergunta} className="border rounded-lg p-4">
              <p className="font-medium text-gray-900">{faq.pergunta}</p>
              <p className="text-sm text-gray-600 mt-1">{faq.resposta}</p>
            </div>
          ))}
        </div>
      </section>

      {isGestor && (
        <section className="bg-white rounded-xl border p-6">
          <h2 className="font-semibold text-gray-900 flex items-center gap-2 mb-3">
            <ShieldCheck className="w-5 h-5 text-purple-600" />
            Área do Gestor SaaS
          </h2>
          <p className="text-sm text-gray-600 mb-4">
            Para gestão da plataforma, acompanhe empresas, planos e faturamento no painel SaaS.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link to="/dashboard-saas" className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">Dashboard SaaS</Link>
            <Link to="/tenants" className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">Empresas</Link>
            <Link to="/planos" className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">Planos</Link>
            <Link to="/faturamento" className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">Faturamento</Link>
          </div>
        </section>
      )}
    </div>
  )
}

