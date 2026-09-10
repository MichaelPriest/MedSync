import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  Building2,
  CheckCircle2,
  CreditCard,
  FileText,
  HelpCircle,
  Inbox,
  LayoutDashboard,
  Network,
  Scale,
  Search,
  Settings,
  ShieldCheck,
  Sparkles
} from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'

const TISS_ANS_URL = 'https://www.gov.br/ans/pt-br/assuntos/prestadores/padrao-para-troca-de-informacao-de-saude-suplementar-2013-tiss'

const trilhas = [
  {
    id: 'manual',
    titulo: 'Conciliação Manual',
    descricao: 'Fluxo operacional para contas já faturadas/apresentadas fora do MedSync.',
    passos: [
      { titulo: '1. Criar ou localizar a conciliação', descricao: 'Registre lote, protocolo, competência, convênio, unidade e valor apresentado/cobrado.', rota: '/conciliacao' },
      { titulo: '2. Anexar evidências', descricao: 'Inclua protocolo, nota fiscal, XML e demais documentos recebidos do faturamento ou da operadora.', rota: '/conciliacao' },
      { titulo: '3. Registrar o recebimento', descricao: 'Informe pagamento, data efetiva e tributos/retenções. Pagamentos parciais podem ser mantidos no histórico.', rota: '/conciliacao' },
      { titulo: '4. Conferir os valores', descricao: 'Compare cobrado, tributos, pago e glosa registrada. Diferença não classificada segue para revisão.', rota: '/conciliacao/revisao' },
      { titulo: '5. Tratar a divergência', descricao: 'Classifique e documente a causa: glosa, retenção, pagamento parcial, ajuste contratual, crédito/débito, erro de cadastro ou outro motivo.', rota: '/conciliacao/revisao' },
      { titulo: '6. Acompanhar glosa e recurso', descricao: 'Se houver glosa com recurso em andamento, acompanhe o resultado antes do fechamento final.', rota: '/conciliacao/revisao' },
      { titulo: '7. Concluir ou enviar para aprovação', descricao: 'Com os valores reconciliados e sem recurso pendente, conclua diretamente ou envie para aprovação conforme o perfil.', rota: '/conciliacao/revisao' },
      { titulo: '8. Aprovar ou devolver', descricao: 'O aprovador confirma o fechamento ou devolve com motivo para correção. A baixa só ocorre após essa etapa quando houver segregação de função.', rota: '/conciliacao/revisao' }
    ]
  },
  {
    id: 'tiss',
    titulo: 'Conciliação Automática TISS',
    descricao: 'Automação por webservice que alimenta o mesmo domínio financeiro da conciliação.',
    passos: [
      { titulo: '1. Configurar o convênio', descricao: 'Defina canal, versão TISS, identidade do prestador, endpoints e autenticação da operadora.', rota: '/configuracoes/integracao' },
      { titulo: '2. Acompanhar protocolo', descricao: 'O MedSync consulta a situação do protocolo quando a integração da operadora disponibiliza esse serviço.', rota: '/integracoes/tiss/retornos' },
      { titulo: '3. Solicitar demonstrativos', descricao: 'Use o processo TISS de solicitação de demonstrativo de retorno para obter análise de conta, pagamento ou pagamento odontológico, conforme o caso.', rota: '/integracoes/tiss/retornos' },
      { titulo: '4. Processar o retorno', descricao: 'Demonstrativos recebidos atualizam valores, pagamentos e glosas quando o vínculo com a conciliação é determinístico.', rota: '/conciliacao' },
      { titulo: '5. Revisar exceções técnicas', descricao: 'Ambiguidade de lote, protocolo, unidade ou XML sem vínculo permanece na Caixa de Retornos TISS; o sistema nunca escolhe por aproximação.', rota: '/integracoes/tiss/retornos' },
      { titulo: '6. Recurso de glosa', descricao: 'O recurso questiona uma glosa aplicada pela operadora e permanece vinculado à conciliação e ao histórico financeiro.', rota: '/conciliacao' }
    ]
  }
]

const modulos = [
  { titulo: 'Dashboard', descricao: 'Indicadores financeiros e operacionais do ciclo pós-faturamento.', rota: '/dashboard', icon: LayoutDashboard },
  { titulo: 'Conciliações', descricao: 'Cadastro, recebimentos, glosas, recursos e baixa das contas apresentadas.', rota: '/conciliacao', icon: FileText },
  { titulo: 'Conferência e Fechamento', descricao: 'Confere recebimentos, diferenças, recursos pendentes e a aprovação final da conciliação.', rota: '/conciliacao/revisao', icon: Scale },
  { titulo: 'Retornos TISS', descricao: 'Auditoria técnica dos XMLs recebidos, processamento, reprocessamento e exceções.', rota: '/integracoes/tiss/retornos', icon: Inbox },
  { titulo: 'Integração TISS', descricao: 'Configuração de webservice, versão, identidade do prestador e sincronização por convênio.', rota: '/configuracoes/integracao', icon: Network },
  { titulo: 'Unidades', descricao: 'Cadastro das unidades usadas no vínculo e escopo das conciliações.', rota: '/unidades', icon: Building2 },
  { titulo: 'Convênios', descricao: 'Operadoras, registro ANS e parâmetros do ciclo de conciliação.', rota: '/convenios', icon: CreditCard },
  { titulo: 'Relatórios', descricao: 'Análise dos resultados de conciliação, glosas, recursos e recebimentos.', rota: '/relatorios', icon: BarChart3 }
]

const faqs = [
  {
    pergunta: 'O MedSync faz o faturamento da conta médica?',
    resposta: 'Não. O MedSync atua depois que o faturamento já gerou/apresentou a conta, lote ou protocolo. A partir daí acompanha análise, pagamento, divergências, glosas, recursos e conciliação final.'
  },
  {
    pergunta: 'Conferência e Fechamento é uma mensagem do padrão TISS?',
    resposta: 'Não. É um controle interno do MedSync para conferir o recebimento e encerrar a conciliação. Mensagens TISS e exceções técnicas continuam separadas na Caixa de Retornos TISS.'
  },
  {
    pergunta: 'Quando uma conciliação vira diferença para ajuste?',
    resposta: 'Somente depois que existe recebimento registrado. O MedSync compara valor apresentado, pagamento, retenções e glosa e considera os dois padrões históricos de valor pago — líquido ou bruto — para não criar divergências artificiais.'
  },
  {
    pergunta: 'Uma conciliação com pagamento parcial pode ser fechada?',
    resposta: 'Não enquanto existir diferença financeira sem tratamento. O complemento precisa ser recebido, ou a diferença deve ser absorvida por glosa/ajuste válido. Recurso em aberto também bloqueia o fechamento final.'
  },
  {
    pergunta: 'A automação TISS substitui o processo manual?',
    resposta: 'Não. Os dois fluxos convivem. A automação reduz digitação e atualiza a mesma conciliação; o manual continua disponível para todos os casos e também recebe exceções do automático.'
  },
  {
    pergunta: 'O que acontece quando um retorno TISS é ambíguo?',
    resposta: 'O MedSync não vincula por aproximação. O caso permanece para revisão até que convênio, unidade, lote/protocolo e demais chaves permitam um vínculo seguro.'
  },
  {
    pergunta: 'Quais demonstrativos TISS entram no ciclo financeiro?',
    resposta: 'O MedSync trata Demonstrativo de Análise da Conta, Demonstrativo de Pagamento e Demonstrativo de Pagamento Odontológico, além da situação do demonstrativo e dos fluxos de recurso de glosa.'
  },
  {
    pergunta: 'Quais versões de comunicação TISS o MedSync considera?',
    resposta: 'A arquitetura suporta 3.05.00 para integrações/históricos legados e as versões 4.00.00, 4.00.01, 4.01.00, 4.02.00 e 4.03.00. A versão efetivamente utilizada depende do contrato e da disponibilidade da operadora.'
  }
]

const statusInternos = [
  ['Divergência não avaliada', 'A conferência financeira ainda não foi concluída.'],
  ['Em análise', 'Há diferença em investigação ou caso devolvido pelo liberador.'],
  ['Justificada', 'A causa foi documentada, mas ainda pode exigir ação operacional.'],
  ['Resolvida', 'A diferença foi tratada e a conciliação pode seguir para liberação.'],
  ['Aguardando liberação', 'O usuário encaminhou o caso para aprovação.'],
  ['Liberada', 'O gate interno foi aprovado e a conciliação foi finalizada conforme o resultado financeiro.']
]

export default function CentralAjuda() {
  const { profile } = useAuth()
  const isGestor = profile?.role === 'admin_grupo' || profile?.role === 'financeiro'
  const [trilhaSelecionada, setTrilhaSelecionada] = useState('manual')
  const [busca, setBusca] = useState('')

  const trilha = trilhas.find((item) => item.id === trilhaSelecionada) || trilhas[0]
  const resultados = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    if (!termo) return { modulos, faqs }
    return {
      modulos: modulos.filter((item) => `${item.titulo} ${item.descricao}`.toLowerCase().includes(termo)),
      faqs: faqs.filter((item) => `${item.pergunta} ${item.resposta}`.toLowerCase().includes(termo))
    }
  }, [busca])

  return (
    <div className="space-y-6 p-4 lg:p-6">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 p-6 text-white lg:p-8">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs"><BookOpen className="h-4 w-4" /> Manual operacional MedSync</div>
              <h1 className="text-2xl font-bold lg:text-3xl">Central de Ajuda</h1>
              <p className="mt-2 max-w-3xl text-slate-200">Guia do ciclo de conciliação pós-faturamento, com processo manual, conferência/fechamento e integração TISS sem misturar controles internos com os domínios da ANS.</p>
            </div>
            <Link to="/configuracoes/sistema" className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-medium text-slate-900 hover:bg-slate-100"><Settings className="h-4 w-4" /> Configurações</Link>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-sky-200 bg-sky-50 p-5 lg:p-6">
        <div className="flex items-start gap-3">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-sky-700" />
          <div>
            <h2 className="font-semibold text-sky-950">Onde o MedSync entra no processo</h2>
            <p className="mt-1 text-sm text-sky-900">O faturamento acontece fora do MedSync. A operação começa com a conta já apresentada e segue até a conciliação financeira final.</p>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-medium text-sky-950">
              {['Faturamento externo', 'Lote / protocolo', 'Recebimento', 'Conferência', 'Glosa / recurso', 'Fechamento'].map((item, index, arr) => (
                <span key={item} className="contents"><span className="rounded-full border border-sky-200 bg-white px-3 py-1.5">{item}</span>{index < arr.length - 1 && <ArrowRight className="h-4 w-4" />}</span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <h2 className="font-semibold text-amber-950">Importante: processo interno ≠ mensagem TISS</h2>
            <p className="mt-1 text-sm text-amber-900">“Conferência”, “Aprovação de fechamento” e “Devolvida para ajuste” são controles internos do MedSync. No TISS, o ciclo eletrônico utiliza mensagens como solicitação de demonstrativo, demonstrativos de retorno, situação de protocolo e recurso/retorno de glosa.</p>
          </div>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.35fr_.65fr]">
        <div className="rounded-2xl border bg-white p-5 lg:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div><h2 className="flex items-center gap-2 font-semibold text-gray-900"><BookOpen className="h-5 w-5 text-indigo-600" /> Trilhas guiadas</h2><p className="mt-1 text-sm text-gray-500">Selecione o fluxo que está executando.</p></div>
            <div className="flex gap-2">
              {trilhas.map((item) => <button key={item.id} type="button" onClick={() => setTrilhaSelecionada(item.id)} className={`rounded-xl border px-3 py-2 text-sm font-medium ${trilhaSelecionada === item.id ? 'border-indigo-200 bg-indigo-50 text-indigo-700' : 'border-gray-200 hover:bg-gray-50'}`}>{item.id === 'manual' ? 'Manual' : 'Automático TISS'}</button>)}
            </div>
          </div>
          <div className="mt-5 rounded-xl bg-gray-50 p-4"><h3 className="font-semibold text-gray-900">{trilha.titulo}</h3><p className="mt-1 text-sm text-gray-600">{trilha.descricao}</p></div>
          <div className="mt-4 space-y-3">
            {trilha.passos.map((passo) => (
              <Link key={passo.titulo} to={passo.rota} className="group flex gap-3 rounded-xl border border-gray-200 p-4 transition hover:border-indigo-200 hover:bg-indigo-50/40">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
                <div className="flex-1"><h4 className="font-medium text-gray-900">{passo.titulo}</h4><p className="mt-1 text-sm text-gray-600">{passo.descricao}</p></div>
                <ArrowRight className="h-4 w-4 text-gray-300 transition group-hover:translate-x-1 group-hover:text-indigo-500" />
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border bg-white p-5 lg:p-6">
          <h2 className="flex items-center gap-2 font-semibold text-gray-900"><Scale className="h-5 w-5 text-amber-600" /> Status do gate manual</h2>
          <div className="mt-4 space-y-3">
            {statusInternos.map(([titulo, descricao]) => <div key={titulo} className="rounded-xl border border-gray-100 bg-gray-50 p-3"><p className="text-sm font-medium text-gray-900">{titulo}</p><p className="mt-1 text-xs text-gray-600">{descricao}</p></div>)}
          </div>
          {isGestor && <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"><ShieldCheck className="mr-2 inline h-4 w-4" />Seu perfil pode executar a decisão de liberação.</div>}
        </div>
      </section>

      <section className="rounded-2xl border bg-white p-5 lg:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div><h2 className="font-semibold text-gray-900">Base de conhecimento por módulo</h2><p className="mt-1 text-sm text-gray-500">Atalhos para as áreas operacionais.</p></div>
          <div className="relative w-full lg:max-w-md"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar no manual..." className="w-full rounded-xl border border-gray-200 py-2.5 pl-10 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" /></div>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {resultados.modulos.map((item) => {
            const Icon = item.icon
            return <Link key={item.titulo} to={item.rota} className="rounded-xl border border-gray-200 p-4 transition hover:border-indigo-200 hover:bg-indigo-50/40"><Icon className="h-5 w-5 text-indigo-600" /><h3 className="mt-3 font-medium text-gray-900">{item.titulo}</h3><p className="mt-1 text-sm text-gray-600">{item.descricao}</p></Link>
          })}
        </div>
      </section>

      <section className="rounded-2xl border bg-white p-5 lg:p-6">
        <h2 className="flex items-center gap-2 font-semibold text-gray-900"><HelpCircle className="h-5 w-5 text-sky-600" /> Perguntas frequentes</h2>
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          {resultados.faqs.map((item) => <details key={item.pergunta} className="group rounded-xl border border-gray-200 p-4"><summary className="cursor-pointer list-none font-medium text-gray-900">{item.pergunta}</summary><p className="mt-3 text-sm leading-6 text-gray-600">{item.resposta}</p></details>)}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-violet-200 bg-violet-50 p-5">
          <h2 className="font-semibold text-violet-950">Padrão TISS — referência ANS</h2>
          <p className="mt-2 text-sm text-violet-900">A edição julho/2026 mantém no histórico de comunicação as versões 04.00.00, 04.00.01, 04.01.00, 04.02.00 e 04.03.00. A configuração efetiva deve respeitar o contrato da operadora.</p>
          <a href={TISS_ANS_URL} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-violet-700 hover:underline">Consultar Padrão TISS na ANS <ArrowRight className="h-4 w-4" /></a>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <h2 className="font-semibold text-emerald-950">Segurança e rastreabilidade</h2>
          <p className="mt-2 text-sm text-emerald-900">XMLs recebidos por integração são preservados em armazenamento privado. Ações de divergência e liberação mantêm responsável, data e histórico operacional na conciliação.</p>
        </div>
      </section>
    </div>
  )
}
