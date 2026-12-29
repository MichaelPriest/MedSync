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
  { numero: '01', titulo: 'Faturamento', texto: 'Prepare o lote no MedSync Clínica ou use o faturamento do seu sistema atual.' },
  { numero: '02', titulo: 'Lote e protocolo', texto: 'O MedSync recebe os identificadores, valores e evidências do ciclo apresentado.' },
  { numero: '03', titulo: 'Pagamento e análise', texto: 'O recebimento pode ser lançado manualmente ou atualizado por demonstrativos TISS.' },
  { numero: '04', titulo: 'Conferência dos valores', texto: 'Compare o valor apresentado com pagamentos, tributos e glosas para identificar diferenças.' },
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

        <nav className="hidden items-center gap-6 lg:flex">
          <a href="#produtos" className="text-sm font-medium text-slate-600 hover:text-slate-950">Produtos</a>
          <a href="#como-funciona" className="text-sm font-medium text-slate-600 hover:text-slate-950">Como funciona</a>
          <a href="#recursos" className="text-sm font-medium text-slate-600 hover:text-slate-950">Recursos</a>
          <a href="#tiss" className="text-sm font-medium text-slate-600 hover:text-slate-950">TISS</a>
          <a href="#seguranca" className="text-sm font-medium text-slate-600 hover:text-slate-950">Segurança</a>
          <Link to="/login" className="text-sm font-semibold text-slate-700 hover:text-indigo-700">Entrar</Link>
          <Link to="/registro" className="rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700">Criar conta</Link>
        </nav>

        <button type="button" className="rounded-lg p-2 text-slate-700 lg:hidden" onClick={() => setOpen((prev) => !prev)} aria-expanded={open} aria-label={open ? 'Fechar menu' : 'Abrir menu'}>
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <nav className="border-t bg-white px-4 py-4 lg:hidden">
          <div className="mx-auto flex max-w-7xl flex-col gap-2">
            {[['#produtos', 'Produtos'], ['#como-funciona', 'Como funciona'], ['#recursos', 'Recursos'], ['#tiss', 'TISS'], ['#seguranca', 'Segurança']].map(([href, label]) => <a key={href} href={href} onClick={close} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">{label}</a>)}
            <div className="mt-2 grid grid-cols-2 gap-2 border-t pt-4"><Link to="/login" onClick={close} className="rounded-xl border border-slate-200 px-4 py-2.5 text-center text-sm font-semibold text-slate-700">Entrar</Link><Link to="/registro" onClick={close} className="rounded-xl bg-slate-950 px-4 py-2.5 text-center text-sm font-semibold text-white">Criar conta</Link></div>
          </div>
        </nav>
      )}
    </header>
  )
}

const previews = [
  {
    name: 'Clínica', icon: CalendarDays, title: 'Agenda de hoje',
    total: '24 sessões', summary: '18 concluídas · 6 previstas', percent: 75,
    rows: [['14h00', 'Psicologia', 'Concluída'], ['15h00', 'Fonoaudiologia', 'Confirmada'], ['16h00', 'Fisioterapia', 'Agendada']]
  },
  {
    name: 'Conciliação', icon: CircleDollarSign, title: 'Lote 2048',
    total: 'R$ 12.000', summary: '90% recebidos · 10% em recurso', percent: 90,
    rows: [['01', 'Valor faturado', 'R$ 12.000'], ['02', 'Pagamento recebido', 'R$ 10.800'], ['03', 'Glosa em recurso', 'R$ 1.200']]
  }
]

function Hero() {
  const [selected, setSelected] = useState(0)
  const preview = previews[selected]
  return (
    <section id="inicio" className="scroll-mt-16 relative overflow-hidden bg-slate-950 text-white">
      <div aria-hidden="true" className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at 85% 25%, #164e63, transparent 48%), radial-gradient(ellipse at 40% 115%, #312e81, transparent 55%)' }} />
      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8 lg:py-24">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold text-cyan-300"><Stethoscope className="h-5 w-5" /> MedSync para clínicas e hospitais</p>
          <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">Do agendamento ao <span className="text-cyan-300">pagamento do convênio.</span></h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-slate-300">Organize atendimentos, confira guias TISS e acompanhe o que foi pago, glosado ou ainda está em recurso.</p>
          <div className="mt-8 flex flex-wrap items-center gap-5">
            <Link to="/registro" className="inline-flex items-center gap-2 rounded-xl bg-cyan-300 px-5 py-3 font-semibold text-slate-950 hover:bg-cyan-200">Criar conta <ArrowRight className="h-4 w-4" /></Link>
            <a href="#produtos" className="inline-flex items-center gap-1 font-semibold hover:text-cyan-200">Ver produtos <ChevronRight className="h-4 w-4" /></a>
          </div>
        </div>
        <div className="min-w-0 rounded-3xl border border-white/20 bg-white/10 p-2 shadow-2xl sm:p-4">
          <div role="group" aria-label="Escolha a prévia" className="mb-3 grid grid-cols-2 gap-1">
            {previews.map(({ name, icon: Icon }, i) => (
              <button key={name} type="button" aria-pressed={selected === i} onClick={() => setSelected(i)}
                className={`flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold ${selected === i ? 'bg-white text-slate-950' : 'text-white hover:bg-white/10'}`}>
                <Icon className="h-4 w-4" />{name}
              </button>
            ))}
          </div>
          <div aria-live="polite" className="rounded-2xl bg-white p-4 text-slate-900 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">{preview.title}</h2>
              <span className="text-xs text-slate-500">Dados fictícios</span>
            </div>
            <p className="mt-5 text-3xl font-bold tracking-tight">{preview.total}</p>
            <div className="my-3 h-2 overflow-hidden rounded-full bg-slate-100"><div style={{ width: preview.percent + '%' }} className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-cyan-500" /></div>
            <p className="mb-5 text-sm text-slate-600">{preview.summary}</p>
            {preview.rows.map(([ref, label, value]) => (
              <div key={ref} className="flex items-center gap-2 border-t border-slate-100 py-3 text-xs sm:gap-4 sm:text-sm">
                <span className="tabular-nums text-slate-500">{ref}</span>
                <span className="font-medium">{label}</span>
                <span className="ml-auto whitespace-nowrap rounded-lg bg-sky-50 px-2 py-1 font-semibold text-sky-800">{value}</span>
              </div>
            ))}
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
      itens: ['Agenda e atendimentos', 'Prontuário e evoluções', 'Autorizações e auditoria pré-faturamento', 'Faturamento e lotes TISS'],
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
    <section id="produtos" className="scroll-mt-16 bg-white py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-indigo-600">Produtos MedSync</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Escolha a Clínica, a Conciliação ou as duas.</h2>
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

function ComoFunciona() {
  return (
    <section id="como-funciona" className="scroll-mt-16 bg-white py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl"><p className="text-sm font-bold uppercase tracking-[0.18em] text-indigo-600">Do protocolo à baixa</p><h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Como acompanhar uma conta até o fechamento</h2><p className="mt-4 text-lg text-slate-600">Automação e operação humana atualizam a mesma conciliação. Quando não houver segurança para automatizar, o caso fica explícito para revisão.</p></div>
        <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {fluxo.map((item) => <div key={item.numero} className="rounded-2xl border border-slate-200 bg-white p-6 transition hover:-translate-y-1 hover:shadow-lg"><div className="text-sm font-bold text-indigo-600">{item.numero}</div><h3 className="mt-4 text-lg font-bold text-slate-950">{item.titulo}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{item.texto}</p></div>)}
        </div>
      </div>
    </section>
  )
}

function Recursos() {
  return (
    <section id="recursos" className="scroll-mt-16 bg-slate-50 py-20">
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
    <section id="tiss" className="scroll-mt-16 bg-white py-20">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-violet-50 px-3 py-1.5 text-sm font-semibold text-violet-700"><Network className="h-4 w-4" /> Integração TISS</div>
          <h2 className="mt-5 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Consulte protocolos e receba demonstrativos pelo TISS.</h2>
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
    <section id="seguranca" className="scroll-mt-16 border-y border-slate-200 bg-slate-50 py-20">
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
          <h2 className="mt-5 text-3xl font-bold sm:text-4xl">Comece pelo módulo que sua equipe precisa usar hoje.</h2>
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
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm"><Link to="/termos" className="hover:text-white">Termos</Link><Link to="/privacidade" className="hover:text-white">Privacidade</Link><Link to="/lgpd" className="hover:text-white">LGPD</Link><Link to="/login" className="hover:text-white">Entrar</Link><Link to="/login?acesso=assinante" className="hover:text-white">Portal do assinante</Link></div>
        </div>
        <div className="mt-8 border-t border-slate-800 pt-6 text-xs">© 2026 MedSync. Produtos de operação clínica e conciliação TISS na mesma plataforma.</div>
      </div>
    </footer>
  )
}

export default function LandingPage() {
  return <div className="min-h-screen bg-white"><Navbar /><main><Hero /><Produtos /><ComoFunciona /><Recursos /><TissSection /><Segurança /><CTA /></main><Footer /></div>
}
