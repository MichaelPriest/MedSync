import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BookOpen,
  LifeBuoy,
  LayoutDashboard,
  FileText,
  ShieldCheck,
  Bell,
  Settings,
  BarChart3,
  Building2,
  CreditCard,
  ArrowRight,
  CheckCircle2,
  Search,
  Wrench,
  MessageSquare,
  Send
} from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'

const fluxoAjuda = [
  { etapa: '1. Identificar', detalhe: 'Busque o tópico na base de conhecimento ou FAQ.' },
  { etapa: '2. Executar', detalhe: 'Siga a trilha guiada e aplique os passos sugeridos.' },
  { etapa: '3. Validar', detalhe: 'Confirme no módulo de origem se o problema foi resolvido.' },
  { etapa: '4. Escalar', detalhe: 'Se necessário, abra chamado para suporte com contexto.' }
]

const trilhas = [
  {
    id: 'conciliacao',
    titulo: 'Fluxo de Conciliação Completo',
    passos: [
      { titulo: 'Criar conciliação', descricao: 'Importe XML ou preencha manualmente e salve.', rota: '/conciliacao/nova' },
      { titulo: 'Registrar recebimento', descricao: 'Informe valor e data de pagamento.', rota: '/conciliacao' },
      { titulo: 'Tratar glosas e recursos', descricao: 'Registre glosa e recurso (individual/lote).', rota: '/conciliacao' },
      { titulo: 'Anexar evidências', descricao: 'Inclua XML, nota fiscal e protocolo.', rota: '/conciliacao' }
    ]
  },
  {
    id: 'cadastros',
    titulo: 'Fluxo de Cadastros Base',
    passos: [
      { titulo: 'Cadastrar unidades', descricao: 'Configure unidades de atendimento.', rota: '/unidades' },
      { titulo: 'Cadastrar convênios', descricao: 'Registre operadoras e parâmetros.', rota: '/convenios' },
      { titulo: 'Revisar configurações', descricao: 'Ajuste aparência, integrações e preferências.', rota: '/configuracoes/sistema' }
    ]
  }
]

const modulos = [
  { titulo: 'Dashboard', descricao: 'Visão geral de volume, valores e status.', icone: LayoutDashboard, rota: '/dashboard' },
  { titulo: 'Conciliações', descricao: 'Fluxo completo: recebimento, glosa, recurso e baixa.', icone: FileText, rota: '/conciliacao' },
  { titulo: 'Unidades', descricao: 'Cadastro e gestão de unidades de atendimento.', icone: Building2, rota: '/unidades' },
  { titulo: 'Convênios', descricao: 'Cadastro de operadoras/convênios e parâmetros.', icone: CreditCard, rota: '/convenios' },
  { titulo: 'Relatórios', descricao: 'Análises de desempenho financeiro e operacional.', icone: BarChart3, rota: '/relatorios' },
  { titulo: 'Notificações', descricao: 'Alertas de pendências e atualizações importantes.', icone: Bell, rota: '/notificacoes' }
]

const faqs = [
  {
    pergunta: 'Por que alguns botões ficam apagados na Conciliação?',
    resposta: 'Eles indicam etapas já registradas. Você ainda pode clicar para visualizar, mas o sistema destaca que já existe registro.'
  },
  {
    pergunta: 'Como usar temas e personalização?',
    resposta: 'Em Configurações, selecione tema, tamanho da fonte e animações. As preferências são persistidas no navegador.'
  },
  {
    pergunta: 'Como funciona recurso em lote?',
    resposta: 'No módulo de Recursos, selecione glosas, ajuste justificativas/valores e gere XML TISS para baixar ou registrar em lote.'
  },
  {
    pergunta: 'Quando devo abrir chamado para suporte?',
    resposta: 'Quando o fluxo guiado não resolver ou ocorrer erro persistente em salvamento, upload, integração ou acesso.'
  }
]

const problemasComuns = [
  {
    id: 'conciliacao',
    titulo: 'Não consigo avançar na conciliação',
    acoes: [
      'Verifique se o recebimento foi registrado.',
      'Confira se a glosa foi criada antes do recurso.',
      'Revise notificações de pendências.'
    ],
    rota: '/conciliacao'
  },
  {
    id: 'xml',
    titulo: 'Erro em XML / protocolo',
    acoes: [
      'Confirme se o arquivo está completo e válido.',
      'Verifique se o protocolo já existe (modo visualização).',
      'Tente reenviar após ajustar dados do lote.'
    ],
    rota: '/conciliacao'
  },
  {
    id: 'acesso',
    titulo: 'Problemas de acesso/permissão',
    acoes: [
      'Valide perfil e plano ativo da conta.',
      'Revise permissões em Configurações.',
      'Faça logout/login para recarregar contexto.'
    ],
    rota: '/configuracoes/sistema'
  }
]

export default function CentralAjuda() {
  const { profile } = useAuth()
  const isGestor = profile?.role === 'admin_sistema'

  const [trilhaSelecionada, setTrilhaSelecionada] = useState('conciliacao')
  const [problemaSelecionado, setProblemaSelecionado] = useState('conciliacao')
  const [busca, setBusca] = useState('')

  const trilhaAtual = trilhas.find((t) => t.id === trilhaSelecionada) || trilhas[0]
  const problemaAtual = problemasComuns.find((p) => p.id === problemaSelecionado) || problemasComuns[0]

  const baseFiltrada = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    if (!termo) return { modulos, faqs }
    return {
      modulos: modulos.filter((m) => `${m.titulo} ${m.descricao}`.toLowerCase().includes(termo)),
      faqs: faqs.filter((f) => `${f.pergunta} ${f.resposta}`.toLowerCase().includes(termo))
    }
  }, [busca])

  return (
    <div className="p-4 lg:p-6 space-y-6">
      <section className="bg-white rounded-xl border p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <LifeBuoy className="w-6 h-6 text-blue-600" />
              Central de Ajuda
            </h1>
            <p className="text-gray-600 mt-2">
              Fluxo completo de suporte: localizar, executar, validar e escalar quando necessário.
            </p>
          </div>
          <div className="flex gap-2">
            <Link to="/configuracoes/sistema" className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm">
              <Settings className="w-4 h-4" />
              Configurações
            </Link>
            <a href="mailto:suporte@medsync.com.br?subject=Suporte%20MedSync" className="inline-flex items-center gap-2 px-4 py-2 border rounded-lg hover:bg-gray-50 text-sm">
              <Send className="w-4 h-4" />
              Abrir chamado
            </a>
          </div>
        </div>
      </section>

      <section className="bg-white rounded-xl border p-6">
        <h2 className="font-semibold text-gray-900 mb-4">Fluxo de Atendimento</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {fluxoAjuda.map((item) => (
            <div key={item.etapa} className="p-4 rounded-lg border bg-gray-50">
              <p className="font-medium text-gray-900">{item.etapa}</p>
              <p className="text-sm text-gray-600 mt-1">{item.detalhe}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border p-6">
          <h2 className="font-semibold text-gray-900 flex items-center gap-2 mb-4">
            <BookOpen className="w-5 h-5 text-blue-600" />
            Trilhas Guiadas
          </h2>
          <div className="flex gap-2 mb-4 flex-wrap">
            {trilhas.map((trilha) => (
              <button
                key={trilha.id}
                type="button"
                onClick={() => setTrilhaSelecionada(trilha.id)}
                className={`px-3 py-1.5 rounded-lg text-sm border ${trilhaSelecionada === trilha.id ? 'bg-blue-50 text-blue-700 border-blue-200' : 'hover:bg-gray-50'}`}
              >
                {trilha.titulo}
              </button>
            ))}
          </div>
          <div className="space-y-3">
            {trilhaAtual.passos.map((passo, index) => (
              <Link key={passo.titulo} to={passo.rota} className="block p-3 rounded-lg border hover:bg-gray-50">
                <p className="font-medium text-gray-900">{index + 1}. {passo.titulo}</p>
                <p className="text-sm text-gray-600">{passo.descricao}</p>
              </Link>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border p-6">
          <h2 className="font-semibold text-gray-900 flex items-center gap-2 mb-4">
            <Wrench className="w-5 h-5 text-amber-600" />
            Assistente de Solução Rápida
          </h2>
          <div className="space-y-2 mb-4">
            {problemasComuns.map((problema) => (
              <button
                key={problema.id}
                type="button"
                onClick={() => setProblemaSelecionado(problema.id)}
                className={`w-full text-left px-3 py-2 rounded-lg border text-sm ${problemaSelecionado === problema.id ? 'bg-amber-50 border-amber-200 text-amber-800' : 'hover:bg-gray-50'}`}
              >
                {problema.titulo}
              </button>
            ))}
          </div>
          <ul className="space-y-2 text-sm text-gray-700 mb-4">
            {problemaAtual.acoes.map((acao) => (
              <li key={acao} className="flex gap-2">
                <CheckCircle2 className="w-4 h-4 mt-0.5 text-green-600" />
                {acao}
              </li>
            ))}
          </ul>
          <Link to={problemaAtual.rota} className="inline-flex items-center gap-2 px-4 py-2 border rounded-lg hover:bg-gray-50 text-sm">
            Ir para módulo relacionado
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      <section className="bg-white rounded-xl border p-6">
        <div className="flex items-center gap-2 mb-4">
          <Search className="w-5 h-5 text-gray-500" />
          <h2 className="font-semibold text-gray-900">Base de Conhecimento</h2>
        </div>
        <input
          type="text"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar por módulo, tema ou problema..."
          className="w-full px-3 py-2 border rounded-lg mb-4"
        />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <h3 className="font-medium text-gray-900 mb-2">Módulos</h3>
            <div className="space-y-2">
              {baseFiltrada.modulos.map((modulo) => {
                const Icone = modulo.icone
                return (
                  <Link key={modulo.titulo} to={modulo.rota} className="block p-3 border rounded-lg hover:bg-gray-50">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <Icone className="w-4 h-4 text-blue-600" />
                        <p className="font-medium text-gray-900">{modulo.titulo}</p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-gray-400" />
                    </div>
                    <p className="text-sm text-gray-600">{modulo.descricao}</p>
                  </Link>
                )
              })}
            </div>
          </div>

          <div>
            <h3 className="font-medium text-gray-900 mb-2">FAQ</h3>
            <div className="space-y-2">
              {baseFiltrada.faqs.map((faq) => (
                <div key={faq.pergunta} className="border rounded-lg p-3">
                  <p className="font-medium text-gray-900">{faq.pergunta}</p>
                  <p className="text-sm text-gray-600 mt-1">{faq.resposta}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white rounded-xl border p-6">
        <h2 className="font-semibold text-gray-900 flex items-center gap-2 mb-3">
          <MessageSquare className="w-5 h-5 text-blue-600" />
          Escalonamento e Contato
        </h2>
        <p className="text-sm text-gray-600 mb-4">
          Se o fluxo guiado não resolver, abra chamado com: tela afetada, ação executada, mensagem de erro e horário do incidente.
        </p>
        <div className="flex flex-wrap gap-2">
          <a href="mailto:suporte@medsync.com.br?subject=Suporte%20MedSync%20-%20Incidente" className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">Enviar e-mail ao suporte</a>
          <Link to="/notificacoes" className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">Revisar notificações</Link>
          <Link to="/configuracoes/sistema" className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">Revisar configurações</Link>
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
