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
  Send,
  Bot,
  Inbox,
  Network,
  AlertTriangle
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
    titulo: 'Conciliação Manual',
    passos: [
      { titulo: 'Criar conciliação', descricao: 'Importe XML ou preencha manualmente os dados recebidos do faturamento externo.', rota: '/conciliacao/nova' },
      { titulo: 'Registrar recebimento', descricao: 'Informe valor e data de pagamento quando o recebimento for tratado manualmente.', rota: '/conciliacao' },
      { titulo: 'Tratar glosas e recursos', descricao: 'Registre glosa e recurso individual ou em lote sem depender do webservice.', rota: '/conciliacao' },
      { titulo: 'Anexar evidências', descricao: 'Inclua XML, nota fiscal, protocolo e demais documentos do ciclo pós-faturamento.', rota: '/conciliacao' }
    ]
  },
  {
    id: 'tiss-auto',
    titulo: 'Conciliação Automática TISS',
    passos: [
      { titulo: 'Configurar o convênio', descricao: 'Cadastre o canal TISS, versão, identidade do prestador e endpoints da operadora.', rota: '/configuracoes/integracao' },
      { titulo: 'Coletar retornos da operadora', descricao: 'O MedSync consulta demonstrativos e retornos disponibilizados pelo webservice conforme a configuração do convênio.', rota: '/retornos-tiss' },
      { titulo: 'Criar conciliações descobertas', descricao: 'Quando o retorno identifica lote/protocolo, competência e unidade de forma segura, a conciliação pode ser criada automaticamente.', rota: '/conciliacao' },
      { titulo: 'Conciliar e tratar divergências', descricao: 'Pagamentos, glosas e recursos seguem para o mesmo fluxo operacional já usado nas conciliações manuais.', rota: '/conciliacao' },
      { titulo: 'Revisar exceções', descricao: 'Ambiguidades e dados insuficientes permanecem para revisão; o sistema não escolhe vínculos por aproximação.', rota: '/retornos-tiss' }
    ]
  },
  {
    id: 'cadastros',
    titulo: 'Cadastros Base',
    passos: [
      { titulo: 'Cadastrar unidades', descricao: 'Configure as unidades que receberão as conciliações.', rota: '/unidades' },
      { titulo: 'Cadastrar convênios', descricao: 'Registre operadoras/convênios e seus parâmetros.', rota: '/convenios' },
      { titulo: 'Vincular convênio e unidade', descricao: 'Mantenha o código do prestador por unidade quando a operadora utilizar identidades diferentes.', rota: '/convenios' },
      { titulo: 'Revisar configurações', descricao: 'Ajuste integrações e preferências operacionais.', rota: '/configuracoes/sistema' }
    ]
  }
]

const modulos = [
  { titulo: 'Dashboard', descricao: 'Visão geral de volume, valores e status do ciclo pós-faturamento.', icone: LayoutDashboard, rota: '/dashboard' },
  { titulo: 'Conciliações', descricao: 'Recebimento, divergências, glosas, recursos e baixa, com fluxo manual e automação TISS convivendo lado a lado.', icone: FileText, rota: '/conciliacao' },
  { titulo: 'Retornos TISS', descricao: 'Caixa de retornos do webservice para auditoria, processamento, reprocessamento e exceções.', icone: Inbox, rota: '/retornos-tiss' },
  { titulo: 'Integração TISS', descricao: 'Configuração do webservice por convênio, versão TISS, provider, endpoints e sincronização.', icone: Network, rota: '/configuracoes/integracao' },
  { titulo: 'Unidades', descricao: 'Cadastro e gestão das unidades usadas no vínculo das conciliações.', icone: Building2, rota: '/unidades' },
  { titulo: 'Convênios', descricao: 'Cadastro de operadoras/convênios e parâmetros necessários ao ciclo de conciliação.', icone: CreditCard, rota: '/convenios' },
  { titulo: 'Relatórios', descricao: 'Análises de desempenho financeiro e operacional a partir do faturamento já apresentado.', icone: BarChart3, rota: '/relatorios' },
  { titulo: 'Notificações', descricao: 'Alertas de pendências, pagamentos, glosas, recursos e integrações.', icone: Bell, rota: '/notificacoes' }
]

const faqs = [
  {
    pergunta: 'O MedSync faz o faturamento das contas médicas?',
    resposta: 'Não. O MedSync começa a atuar a partir dos dados já gerados/apresentados pelo faturamento: lote, protocolo, guias, valores, demonstrativos, pagamentos, glosas e recursos.'
  },
  {
    pergunta: 'A automação TISS substitui a criação manual de conciliações?',
    resposta: 'Não. O fluxo manual continua disponível e com o mesmo objetivo. A automação é uma segunda porta de entrada para reduzir digitação e conciliar retornos recebidos diretamente da operadora.'
  },
  {
    pergunta: 'Como uma conciliação pode ser criada automaticamente?',
    resposta: 'Quando um demonstrativo ou retorno do webservice fornece protocolo/lote, data suficiente para definir a competência e uma unidade que possa ser identificada de forma única, o MedSync cria a conciliação e registra que a origem foi webservice TISS.'
  },
  {
    pergunta: 'O que acontece se o webservice retornar um lote que pode pertencer a mais de uma unidade?',
    resposta: 'O MedSync não escolhe por aproximação. O retorno permanece para revisão até existir um vínculo determinístico por código de prestador ou uma única unidade válida para o convênio.'
  },
  {
    pergunta: 'Como a competência de uma conciliação automática é definida?',
    resposta: 'Quando o retorno não informa uma competência explícita, o MedSync pode inferir o mês a partir da data segura do demonstrativo/pagamento e marca esse dado como inferido para rastreabilidade e eventual revisão.'
  },
  {
    pergunta: 'Por que alguns botões ficam apagados na Conciliação?',
    resposta: 'Eles indicam etapas já registradas. Você ainda pode clicar para visualizar, mas o sistema destaca que já existe registro.'
  },
  {
    pergunta: 'Como funciona recurso em lote?',
    resposta: 'No módulo de Recursos, selecione glosas, ajuste justificativas/valores e gere ou envie o XML TISS conforme a integração disponível.'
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
    id: 'auto-tiss',
    titulo: 'Retorno TISS não criou a conciliação automaticamente',
    acoes: [
      'Confirme se o retorno contém protocolo ou lote identificável.',
      'Verifique se o convênio está vinculado à unidade correta e se o código do prestador está cadastrado.',
      'Confira a Caixa de Retornos TISS para identificar mensagens direcionadas à revisão.',
      'Se houver mais de uma unidade possível, ajuste o cadastro antes de reprocessar.'
    ],
    rota: '/retornos-tiss'
  },
  {
    id: 'xml',
    titulo: 'Erro em XML / protocolo',
    acoes: [
      'Confirme se o arquivo está completo e válido.',
      'Verifique se o protocolo já existe (modo visualização).',
      'Tente reenviar após ajustar os dados de origem.'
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
              Manual de uso do MedSync para o ciclo operacional e financeiro após o faturamento.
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

      <section className="rounded-xl border border-sky-200 bg-sky-50 p-6">
        <div className="flex items-start gap-3">
          <Bot className="mt-0.5 h-6 w-6 shrink-0 text-sky-700" />
          <div>
            <h2 className="font-semibold text-sky-950">Onde o MedSync começa no processo</h2>
            <p className="mt-1 text-sm text-sky-900">
              O faturamento é realizado fora do MedSync. O sistema recebe e acompanha o que acontece depois da apresentação: lote/protocolo, análise da conta, demonstrativos, pagamentos, divergências, glosas, recursos e retorno dos recursos.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-medium text-sky-900">
              <span className="rounded-full border border-sky-200 bg-white px-3 py-1">Faturamento externo</span>
              <ArrowRight className="h-4 w-4" />
              <span className="rounded-full border border-sky-200 bg-white px-3 py-1">Lote / Protocolo</span>
              <ArrowRight className="h-4 w-4" />
              <span className="rounded-full border border-sky-200 bg-white px-3 py-1">MedSync</span>
              <ArrowRight className="h-4 w-4" />
              <span className="rounded-full border border-sky-200 bg-white px-3 py-1">Conciliação / Glosa / Recurso</span>
            </div>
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

      <section className="rounded-xl border border-amber-200 bg-amber-50 p-6">
        <h2 className="flex items-center gap-2 font-semibold text-amber-950">
          <AlertTriangle className="h-5 w-5" />
          Regra de segurança da automação
        </h2>
        <p className="mt-2 text-sm text-amber-900">
          A automação não altera nem bloqueia o fluxo manual. Quando o retorno TISS não permitir identificar com segurança a unidade, o protocolo/lote ou a competência, o MedSync não cria uma associação por aproximação: a mensagem permanece disponível para revisão e reprocessamento.
        </p>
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
            Esta área é de gestão comercial da plataforma MedSync e não representa faturamento de contas médicas.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link to="/dashboard-saas" className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">Dashboard SaaS</Link>
            <Link to="/tenants" className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">Empresas</Link>
            <Link to="/planos" className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">Planos</Link>
            <Link to="/faturamento" className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">Faturamento SaaS</Link>
          </div>
        </section>
      )}
    </div>
  )
}
