import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  CircleDollarSign,
  ChevronRight,
  FileCheck2,
  FileText,
  GitBranch,
  Inbox,
  LockKeyhole,
  Menu,
  Network,
  RefreshCw,
  Scale,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  X,
  Zap
} from 'lucide-react'

const recursos = [
  {
    icon: FileText,
    titulo: 'Conciliação pós-faturamento',
    descricao: 'Centralize lote, protocolo, competência, recebimentos, tributos, glosas e recursos sem substituir o sistema que executa o faturamento.'
  },
  {
    icon: Scale,
    titulo: 'Conferência e Fechamento',
    descricao: 'Confere recebimentos, trata diferenças, respeita recursos pendentes e registra a decisão final com trilha de responsabilidade.'
  },
  {
    icon: Network,
    titulo: 'Webservice TISS',
    descricao: 'Integre operadoras por TISS para consultar protocolos, receber demonstrativos e reduzir lançamentos manuais quando a integração permitir.'
  },
  {
    icon: GitBranch,
    titulo: 'Glosas e Recursos',
    descricao: 'Conecte glosas ao pagamento e acompanhe recurso, deferimento, indeferimento e recuperação financeira no mesmo ciclo.'
  },
  {
    icon: Inbox,
    titulo: 'Auditoria de retornos',
    descricao: 'Mantenha a caixa técnica de mensagens TISS para rastreabilidade, exceções e reprocessamento sem transformar a operação em uma fila técnica.'
  },
  {
    icon: BarChart3,
    titulo: 'Visão financeira',
    descricao: 'Acompanhe valores apresentados, pagos, glosados, recursados e recuperados por unidade, convênio e competência.'
  }
]

const fluxo = [
  { numero: '01', titulo: 'Faturamento externo', texto: 'A conta é faturada e apresentada no sistema/processo já utilizado pela instituição.' },
  { numero: '02', titulo: 'Lote e protocolo', texto: 'O MedSync recebe os identificadores, valores e evidências do ciclo apresentado.' },
  { numero: '03', titulo: 'Pagamento e análise', texto: 'O recebimento pode ser lançado manualmente ou atualizado por demonstrativos TISS.' },
  { numero: '04', titulo: 'Conferência e fechamento', texto: 'Após o recebimento, diferenças são tratadas e o fechamento só ocorre sem pendência financeira ou recurso em aberto.' },
  { numero: '05', titulo: 'Glosa e recurso', texto: 'Glosas seguem para aceite ou recurso, com retorno e recuperação vinculados à conciliação.' },
  { numero: '06', titulo: 'Conciliação final', texto: 'O histórico financeiro e operacional permanece rastreável em uma única visão.' }
]

const beneficios = [
  'Fluxo manual preservado para qualquer operadora',
  'Automação TISS ativável por convênio quando homologada',
  'Vínculo determinístico: ambiguidades não são conciliadas por aproximação',
  'Pagamentos parciais e múltiplos recebimentos no histórico',
  'XMLs e anexos operacionais mantidos em armazenamento privado',
  'Trilha de auditoria para conferência, fechamento, glosa e recurso'
]

function Navbar() {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <a href="#inicio" className="flex items-center gap-3" onClick={close}>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 shadow-lg shadow-indigo-500/20">
            <ShieldCheck className="h-5 w-5 text-white" />
          </div>
          <div><span className="text-xl font-bold tracking-tight text-slate-950">Med<span className="text-indigo-600">Sync</span></span><p className="text-[10px] font-medium uppercase tracking-[0.18em] text-slate-400">Plataforma de gestão em saúde</p></div>
        </a>

        <nav className="hidden items-center gap-7 md:flex">
          <a href="#produtos" className="text-sm font-medium text-slate-600 hover:text-slate-950">Produtos</a>
          <a href="#como-funciona" className="text-sm font-medium text-slate-600 hover:text-slate-950">Como funciona</a>
          <a href="#recursos" className="text-sm font-medium text-slate-600 hover:text-slate-950">Recursos</a>
          <a href="#tiss" className="text-sm font-medium text-slate-600 hover:text-slate-950">TISS</a>
          <a href="#seguranca" className="text-sm font-medium text-slate-600 hover:text-slate-950">Segurança</a>
          <Link to="/login" className="text-sm font-semibold text-slate-700 hover:text-indigo-700">Entrar</Link>
          <Link to="/registro" className="rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700">Criar conta</Link>
        </nav>

        <button type="button" className="rounded-lg p-2 text-slate-700 md:hidden" onClick={() => setOpen((prev) => !prev)} aria-label="Abrir menu">
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <nav className="border-t bg-white px-4 py-4 md:hidden">
          <div className="mx-auto flex max-w-7xl flex-col gap-2">
            {[['#produtos', 'Produtos'], ['#como-funciona', 'Como funciona'], ['#recursos', 'Recursos'], ['#tiss', 'TISS'], ['#seguranca', 'Segurança']].map(([href, label]) => <a key={href} href={href} onClick={close} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">{label}</a>)}
            <div className="mt-2 grid grid-cols-2 gap-2 border-t pt-4"><Link to="/login" onClick={close} className="rounded-xl border border-slate-200 px-4 py-2.5 text-center text-sm font-semibold text-slate-700">Entrar</Link><Link to="/registro" onClick={close} className="rounded-xl bg-slate-950 px-4 py-2.5 text-center text-sm font-semibold text-white">Criar conta</Link></div>
          </div>
        </nav>
      )}
    </header>
  )
}

function Hero() {
  return (
    <section id="inicio" className="relative overflow-hidden bg-slate-950 text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(14,165,233,.22),transparent_38%),radial-gradient(circle_at_80%_20%,rgba(99,102,241,.22),transparent_36%)]" />
      <div className="relative mx-auto grid max-w-7xl gap-14 px-4 py-20 sm:px-6 lg:grid-cols-[1.1fr_.9fr] lg:px-8 lg:py-28">
        <div className="self-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-400/10 px-4 py-2 text-sm font-medium text-sky-200"><Sparkles className="h-4 w-4" /> Uma plataforma. Produtos que podem ser contratados separadamente.</div>
          <h1 className="max-w-4xl text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">Do atendimento à <span className="text-sky-400">conciliação TISS</span>, no mesmo MedSync.</h1>
          <p className="mt-6 max-w-3xl text-lg leading-8 text-slate-300">Use o MedSync Clínica para a operação assistencial e o faturamento TISS, o MedSync Conciliação para o ciclo financeiro pós-faturamento, ou os dois integrados no mesmo tenant.</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/login" className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-3.5 font-semibold text-slate-950 transition hover:bg-sky-50">Acessar MedSync <ArrowRight className="h-5 w-5" /></Link>
            <Link to="/registro" className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-6 py-3.5 font-semibold text-white transition hover:bg-white/10">Criar conta <ChevronRight className="h-5 w-5" /></Link>
          </div>
          <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-300">
            <span className="inline-flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-400" /> Mesmo login e tenant</span>
            <span className="inline-flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-400" /> Produtos independentes</span>
            <span className="inline-flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-400" /> Integração TISS compartilhada</span>
          </div>
        </div>

        <div className="relative self-center">
          <div className="rounded-[28px] border border-white/10 bg-white/[0.07] p-3 shadow-2xl backdrop-blur">
            <div className="rounded-2xl bg-white p-5 text-slate-950 shadow-xl sm:p-6">
              <div className="flex items-center justify-between"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Ciclo da conciliação</p><h2 className="mt-1 text-xl font-bold">Conta apresentada #340222</h2></div><span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">Em revisão</span></div>
              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Valor apresentado</p><p className="mt-1 text-lg font-bold">R$ 128.450,00</p></div>
                <div className="rounded-xl bg-emerald-50 p-4"><p className="text-xs text-emerald-700">Valor recebido</p><p className="mt-1 text-lg font-bold text-emerald-800">R$ 119.820,00</p></div>
                <div className="rounded-xl bg-rose-50 p-4"><p className="text-xs text-rose-700">Glosa</p><p className="mt-1 text-lg font-bold text-rose-800">R$ 7.930,00</p></div>
                <div className="rounded-xl bg-amber-50 p-4"><p className="text-xs text-amber-700">Residual</p><p className="mt-1 text-lg font-bold text-amber-800">R$ 700,00</p></div>
              </div>
              <div className="mt-5 space-y-3">
                {[['Recebimento registrado', true], ['Divergência em análise', true], ['Liberação', false], ['Recurso / baixa final', false]].map(([label, done], index) => <div key={label} className="flex items-center gap-3"><div className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${done ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-400'}`}>{done ? <CheckCircle2 className="h-4 w-4" /> : index + 1}</div><span className={`text-sm font-medium ${done ? 'text-slate-900' : 'text-slate-500'}`}>{label}</span>{index === 1 && <span className="ml-auto rounded-full bg-sky-100 px-2 py-1 text-[10px] font-semibold text-sky-700">Manual / TISS</span>}</div>)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function Produtos() {
  const produtos = [
    {
      icon: Stethoscope,
      nome: 'MedSync Clínica',
      destaque: 'Assistencial + faturamento TISS',
      descricao: 'Agenda, pacientes, profissionais, prontuário, autorizações, guias, TUSS e lotes TISS em um fluxo clínico único.',
      itens: ['Agenda e atendimentos', 'Prontuário e evoluções', 'Autorizações e elegibilidade', 'Faturamento e lotes TISS'],
      tone: 'sky'
    },
    {
      icon: CircleDollarSign,
      nome: 'MedSync Conciliação',
      destaque: 'Financeiro pós-faturamento',
      descricao: 'Recebimentos, demonstrativos, glosas, recursos, divergências e fechamento financeiro após a apresentação da conta.',
      itens: ['Conciliação por lote e protocolo', 'Pagamentos e tributos', 'Glosas e recursos', 'Fechamento e relatórios'],
      tone: 'violet'
    }
  ]

  return (
    <section id="produtos" className="bg-white py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-indigo-600">Produtos MedSync</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Contrate separadamente. Integre quando precisar.</h2>
          <p className="mt-4 text-lg text-slate-600">Os produtos usam a mesma conta, empresa, unidades, convênios e infraestrutura TISS. A licença e o plano de cada produto continuam independentes.</p>
        </div>
        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          {produtos.map((produto) => {
            const Icon = produto.icon
            const clinic = produto.tone === 'sky'
            return (
              <article key={produto.nome} className={`rounded-3xl border p-7 shadow-sm ${clinic ? 'border-sky-200 bg-gradient-to-br from-sky-50 to-white' : 'border-violet-200 bg-gradient-to-br from-violet-50 to-white'}`}>
                <div className="flex items-start justify-between gap-4">
                  <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${clinic ? 'bg-sky-600 text-white' : 'bg-violet-600 text-white'}`}><Icon className="h-6 w-6" /></div>
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${clinic ? 'bg-sky-100 text-sky-700' : 'bg-violet-100 text-violet-700'}`}>{produto.destaque}</span>
                </div>
                <h3 className="mt-5 text-2xl font-bold text-slate-950">{produto.nome}</h3>
                <p className="mt-3 text-sm leading-6 text-slate-600">{produto.descricao}</p>
                <div className="mt-5 grid gap-2 sm:grid-cols-2">
                  {produto.itens.map((item) => <div key={item} className="flex items-center gap-2 text-sm font-medium text-slate-700"><CheckCircle2 className={`h-4 w-4 ${clinic ? 'text-sky-600' : 'text-violet-600'}`} />{item}</div>)}
                </div>
              </article>
            )
          })}
        </div>
        <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="flex items-start gap-3">
            <Network className="mt-0.5 h-5 w-5 text-emerald-700" />
            <div>
              <p className="font-semibold text-emerald-950">Quando os dois produtos estão ativos, o fluxo é contínuo.</p>
              <p className="mt-1 text-sm text-emerald-800">A guia originada na Clínica pode ser vinculada ao retorno financeiro da Conciliação sem duplicar convênio, unidade ou identificação TISS.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function Scope() {
  return (
    <section className="border-b border-slate-200 bg-sky-50">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-sky-700" /><div><p className="font-semibold text-sky-950">Escopo claro por produto.</p><p className="mt-1 text-sm text-sky-900">O MedSync Clínica cobre o fluxo assistencial e a formação do faturamento TISS; o MedSync Conciliação começa no lote/protocolo apresentado e acompanha o ciclo financeiro posterior.</p></div></div>
          <a href="#como-funciona" className="inline-flex items-center gap-2 text-sm font-semibold text-sky-800 hover:underline">Ver o fluxo <ArrowRight className="h-4 w-4" /></a>
        </div>
      </div>
    </section>
  )
}

function ComoFunciona() {
  return (
    <section id="como-funciona" className="bg-white py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl"><p className="text-sm font-bold uppercase tracking-[0.18em] text-indigo-600">Do protocolo à baixa</p><h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Um fluxo financeiro contínuo, sem perder o processo manual.</h2><p className="mt-4 text-lg text-slate-600">Automação e operação humana atualizam a mesma conciliação. Quando não houver segurança para automatizar, o caso fica explícito para revisão.</p></div>
        <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {fluxo.map((item) => <div key={item.numero} className="rounded-2xl border border-slate-200 bg-white p-6 transition hover:-translate-y-1 hover:shadow-lg"><div className="text-sm font-bold text-indigo-600">{item.numero}</div><h3 className="mt-4 text-lg font-bold text-slate-950">{item.titulo}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{item.texto}</p></div>)}
        </div>
      </div>
    </section>
  )
}

function Recursos() {
  return (
    <section id="recursos" className="bg-slate-50 py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center"><p className="text-sm font-bold uppercase tracking-[0.18em] text-indigo-600">Operação</p><h2 className="mt-3 text-3xl font-bold text-slate-950 sm:text-4xl">O que o time precisa para conciliar de verdade</h2><p className="mx-auto mt-4 max-w-3xl text-lg text-slate-600">O foco é reduzir retrabalho sem esconder exceções financeiras.</p></div>
        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {recursos.map((item) => { const Icon = item.icon; return <article key={item.titulo} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><Icon className="h-5 w-5" /></div><h3 className="mt-4 text-lg font-bold text-slate-950">{item.titulo}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{item.descricao}</p></article> })}
        </div>
      </div>
    </section>
  )
}

function TissSection() {
  return (
    <section id="tiss" className="bg-white py-20">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-violet-50 px-3 py-1.5 text-sm font-semibold text-violet-700"><Network className="h-4 w-4" /> Integração TISS</div>
          <h2 className="mt-5 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Webservice como origem automática, não como uma tela a mais para operar.</h2>
          <p className="mt-5 text-lg leading-8 text-slate-600">Quando uma operadora disponibiliza os serviços e a integração está homologada, o MedSync pode consultar situação de protocolo, solicitar demonstrativos, processar pagamentos/glosas e acompanhar recurso. A caixa técnica fica para auditoria e exceções.</p>
          <div className="mt-7 space-y-3">
            {['Demonstrativo de análise da conta', 'Demonstrativo de pagamento', 'Demonstrativo de pagamento odontológico', 'Situação de protocolo e do demonstrativo', 'Recurso de glosa e retorno do recurso'].map((item) => <div key={item} className="flex items-center gap-3 text-sm font-medium text-slate-700"><CheckCircle2 className="h-5 w-5 text-emerald-500" />{item}</div>)}
          </div>
        </div>
        <div className="rounded-3xl bg-slate-950 p-6 text-white shadow-xl sm:p-8">
          <div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-300">Automação segura</p><h3 className="mt-2 text-2xl font-bold">Sem conciliar por aproximação</h3></div><Zap className="h-8 w-8 text-violet-300" /></div>
          <p className="mt-4 text-sm leading-6 text-slate-300">O vínculo automático exige identificação determinística. Se lote, protocolo, convênio ou unidade forem ambíguos, o sistema preserva o retorno e encaminha o caso para revisão.</p>
          <div className="mt-6 space-y-3">
            {[['Vínculo único encontrado', 'Conciliação atualizada automaticamente', true], ['Retorno duplicado', 'Idempotência evita reaplicação', true], ['Vínculo ambíguo', 'Revisão humana obrigatória', false]].map(([title, text, ok]) => <div key={title} className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 p-4"><div className={`mt-0.5 rounded-full p-1 ${ok ? 'bg-emerald-400/20 text-emerald-300' : 'bg-amber-400/20 text-amber-300'}`}>{ok ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}</div><div><p className="text-sm font-semibold">{title}</p><p className="mt-1 text-xs text-slate-400">{text}</p></div></div>)}
          </div>
        </div>
      </div>
    </section>
  )
}

function Segurança() {
  return (
    <section id="seguranca" className="border-y border-slate-200 bg-slate-50 py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[.8fr_1.2fr] lg:items-center">
          <div><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700"><LockKeyhole className="h-7 w-7" /></div><h2 className="mt-5 text-3xl font-bold text-slate-950">Rastreabilidade sem expor o documento clínico-financeiro.</h2><p className="mt-4 text-slate-600">Arquivos operacionais e XMLs TISS permanecem privados, enquanto hashes, referências e histórico de processamento permitem auditoria do ciclo.</p></div>
          <div className="grid gap-4 sm:grid-cols-2">
            {beneficios.map((item) => <div key={item} className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" /><p className="text-sm font-medium leading-6 text-slate-700">{item}</p></div>)}
          </div>
        </div>
      </div>
    </section>
  )
}

function CTA() {
  return (
    <section className="bg-white py-20">
      <div className="mx-auto max-w-5xl px-4 text-center sm:px-6">
        <div className="rounded-[32px] bg-gradient-to-br from-indigo-600 to-sky-600 px-6 py-12 text-white shadow-2xl sm:px-12">
          <FileCheck2 className="mx-auto h-10 w-10 text-sky-100" />
          <h2 className="mt-5 text-3xl font-bold sm:text-4xl">Escolha o produto que sua operação precisa hoje.</h2>
          <p className="mx-auto mt-4 max-w-2xl text-indigo-100">Clínica e Conciliação podem ser usados separadamente e passam a compartilhar o mesmo fluxo quando ambos estão contratados.</p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row"><Link to="/login" className="rounded-xl bg-white px-6 py-3.5 font-semibold text-indigo-700 hover:bg-slate-50">Entrar no sistema</Link><Link to="/registro" className="rounded-xl border border-white/30 bg-white/10 px-6 py-3.5 font-semibold text-white hover:bg-white/20">Criar conta</Link></div>
        </div>
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="border-t border-slate-800 bg-slate-950 text-slate-400">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3"><div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600"><RefreshCw className="h-4 w-4 text-white" /></div><div><p className="font-bold text-white">MedSync</p><p className="text-xs">Plataforma integrada de gestão em saúde</p></div></div>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm"><Link to="/termos" className="hover:text-white">Termos</Link><Link to="/privacidade" className="hover:text-white">Privacidade</Link><Link to="/lgpd" className="hover:text-white">LGPD</Link><Link to="/login" className="hover:text-white">Entrar</Link></div>
        </div>
        <div className="mt-8 border-t border-slate-800 pt-6 text-xs">© 2026 MedSync. Produtos de operação clínica e conciliação TISS na mesma plataforma.</div>
      </div>
    </footer>
  )
}

export default function LandingPage() {
  return <div className="min-h-screen bg-white"><Navbar /><main><Hero /><Produtos /><Scope /><ComoFunciona /><Recursos /><TissSection /><Segurança /><CTA /></main><Footer /></div>
}
