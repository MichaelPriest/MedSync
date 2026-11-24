import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowRight, Camera, CheckCircle2, ChevronRight, ExternalLink, Info, Printer, Search, Sparkles } from 'lucide-react'
import { ProntuarioClinicoIcon as BookOpen, AjudaIcon as HelpCircle, AdministradoresIcon as ShieldCheck, AjudaIcon } from '../../components/layout/MedSyncCoreIcons'
import { useAuth } from '../../contexts/AuthContext'
import ManualLiveScreenshot from '../../components/manual/ManualLiveScreenshot'
import ManualVideoTutorial from '../../components/manual/ManualVideoTutorial'
import { manualCapitulos, manualGrupos } from '../../data/manualUsuario'

const TISS_ANS_URL = 'https://www.gov.br/ans/pt-br/assuntos/prestadores/padrao-para-troca-de-informacao-de-saude-suplementar-2013-tiss'

const faqs = [
  {
    pergunta: 'O MedSync faz o faturamento da conta médica?',
    resposta: 'Não. O MedSync atua depois que a conta, lote ou protocolo já foi faturado/apresentado. A partir daí acompanha análise, recebimentos, divergências, glosas, recursos, conferência e fechamento.'
  },
  {
    pergunta: 'Previsão de pagamento é a mesma coisa que recebimento?',
    resposta: 'Não. A data prevista serve para acompanhamento. O recebimento real deve possuir evidência financeira e data efetiva quando disponível.'
  },
  {
    pergunta: 'Uma conciliação com pagamento parcial pode ser encerrada?',
    resposta: 'Somente depois que a diferença financeira estiver tratada. O complemento pode ser recebido posteriormente ou a diferença precisa ser explicada por glosa, retenção ou ajuste válido. Recurso aberto também pode bloquear o fechamento.'
  },
  {
    pergunta: 'Preciso importar a glosa de novo para abrir recurso?',
    resposta: 'Não quando a glosa já estiver registrada no MedSync por pagamento, análise de contas ou importação anterior. O fluxo deve reutilizar a glosa existente.'
  },
  {
    pergunta: 'O que entra no saldo a receber?',
    resposta: 'O saldo representa o que ainda falta receber no ciclo financeiro, considerando os eventos registrados e também valores de recurso ainda sem retorno quando aplicável.'
  },
  {
    pergunta: 'O MedSync vincula automaticamente um retorno TISS parecido com uma conciliação?',
    resposta: 'Não. O vínculo automático precisa ser determinístico. Ambiguidades de unidade, convênio, lote, protocolo ou identidade do prestador seguem para revisão.'
  },
  {
    pergunta: 'Conferência e Fechamento é uma mensagem TISS?',
    resposta: 'Não. É um controle interno do MedSync. Mensagens TISS ficam no domínio de protocolo, demonstrativos, situação e recurso/retorno de glosa.'
  },
  {
    pergunta: 'As imagens deste manual são ilustrações?',
    resposta: 'Não. Quando o capítulo é aberto, o manual carrega a própria rota do MedSync na sessão atual e gera uma captura da tela real. Se o usuário não tiver acesso à rota, o manual informa o redirecionamento.'
  }
]

const fluxoMacro = [
  'Conta faturada fora do MedSync',
  'Lote / protocolo',
  'Análise / demonstrativo',
  'Recebimento',
  'Glosa / recurso',
  'Conferência',
  'Fechamento'
]

export default function CentralAjuda() {
  const { profile } = useAuth()
  const [busca, setBusca] = useState('')
  const [grupo, setGrupo] = useState('Todos')
  const [capituloId, setCapituloId] = useState(manualCapitulos[0]?.id || '')

  const capitulosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return manualCapitulos.filter((item) => {
      const bateGrupo = grupo === 'Todos' || item.grupo === grupo
      if (!bateGrupo) return false
      if (!termo) return true
      return [
        item.titulo,
        item.grupo,
        item.resumo,
        ...(item.passos || []).map((passo) => typeof passo === 'string' ? passo : passo?.texto || ''),
        ...(item.dicas || []),
        ...(item.alertas || [])
      ].join(' ').toLowerCase().includes(termo)
    })
  }, [busca, grupo])

  const capitulo = manualCapitulos.find((item) => item.id === capituloId)
    || capitulosFiltrados[0]
    || manualCapitulos[0]

  const selecionarCapitulo = (id) => {
    setCapituloId(id)
    window.requestAnimationFrame(() => {
      document.getElementById('manual-capitulo')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  return (
    <div className="space-y-6 p-4 lg:p-6">
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 p-6 text-white lg:p-8">
          <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
            <div className="max-w-4xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold">
                <BookOpen className="h-4 w-4" />
                Manual completo do usuário
              </div>
              <h1 className="mt-4 text-3xl font-bold tracking-tight lg:text-4xl flex items-center gap-2"><AjudaIcon className="h-7 w-7 shrink-0 text-blue-600 dark:text-blue-300"/>Manual MedSync</h1>
              <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-200 lg:text-base">
                Guia operacional do ciclo pós-faturamento com capítulos pesquisáveis, tutorial em vídeo com narração, passo a passo e imagens geradas diretamente das telas reais do próprio MedSync.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-100"
              >
                <Printer className="h-4 w-4" />
                Imprimir / salvar PDF
              </button>
              <a
                href={TISS_ANS_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/15"
              >
                Referência TISS ANS
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-sky-200 bg-sky-50 p-5">
        <div className="flex items-start gap-3">
          <Camera className="mt-0.5 h-5 w-5 shrink-0 text-sky-700" />
          <div>
            <h2 className="font-semibold text-sky-950">Imagens do próprio sistema</h2>
            <p className="mt-1 text-sm leading-6 text-sky-900">
              Cada capítulo carrega a rota real do MedSync com a sessão autenticada atual. A mesma tela alimenta a imagem estática e o tutorial automático em estilo vídeo, com reprodução por etapas e narração opcional.
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-start gap-3">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold text-slate-900">Fluxo geral da operação</h2>
            <p className="mt-1 text-sm text-slate-600">O MedSync começa depois do faturamento externo e acompanha o ciclo financeiro até o fechamento.</p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {fluxoMacro.map((item, index) => (
                <div key={item} className="contents">
                  <span className="rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-900">{item}</span>
                  {index < fluxoMacro.length - 1 && <ArrowRight className="h-4 w-4 text-slate-300" />}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
        <aside className="self-start rounded-2xl border border-slate-200 bg-white p-4 shadow-sm xl:sticky xl:top-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={busca}
              onChange={(event) => setBusca(event.target.value)}
              placeholder="Buscar no manual..."
              className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            />
          </div>

          <div className="mt-3 flex gap-2 overflow-x-auto pb-1 xl:flex-wrap">
            {['Todos', ...manualGrupos].map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setGrupo(item)}
                className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  grupo === item
                    ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="mt-4 max-h-[62vh] space-y-1 overflow-y-auto pr-1">
            {capitulosFiltrados.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => selecionarCapitulo(item.id)}
                className={`w-full rounded-xl px-3 py-3 text-left transition ${
                  capitulo?.id === item.id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className={`block text-[11px] font-semibold uppercase tracking-wide ${capitulo?.id === item.id ? 'text-slate-300' : 'text-slate-400'}`}>{item.grupo}</span>
                <span className="mt-0.5 flex items-center justify-between gap-2 text-sm font-semibold">
                  {item.titulo}
                  <ChevronRight className="h-4 w-4 shrink-0 opacity-60" />
                </span>
              </button>
            ))}
            {capitulosFiltrados.length === 0 && (
              <div className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">Nenhum capítulo encontrado.</div>
            )}
          </div>
        </aside>

        {capitulo && (
          <article id="manual-capitulo" className="min-w-0 space-y-5 scroll-mt-4">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:p-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">{capitulo.grupo}</p>
                  <h2 className="mt-1 text-2xl font-bold text-slate-950">{capitulo.titulo}</h2>
                  <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">{capitulo.resumo}</p>
                  {capitulo.permissao && (
                    <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                      <ShieldCheck className="h-4 w-4" />
                      {capitulo.permissao}
                    </div>
                  )}
                </div>
                <Link
                  to={capitulo.rota}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Abrir esta tela
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </section>

            <ManualVideoTutorial key={`video-${capitulo.id}`} rota={capitulo.rota} titulo={capitulo.titulo} passos={capitulo.passos} />

            <ManualLiveScreenshot key={`imagem-${capitulo.id}`} rota={capitulo.rota} titulo={capitulo.titulo} />

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:p-6">
              <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-950">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                Passo a passo
              </h3>
              <ol className="mt-5 space-y-3">
                {capitulo.passos.map((passo, index) => (
                  <li key={`${capitulo.id}-${index}`} className="flex gap-3 rounded-xl border border-slate-100 bg-slate-50 p-4">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">{index + 1}</span>
                    <p className="pt-0.5 text-sm leading-6 text-slate-700">{typeof passo === 'string' ? passo : passo?.texto}</p>
                  </li>
                ))}
              </ol>
            </section>

            {capitulo.dicas?.length > 0 && (
              <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                <h3 className="flex items-center gap-2 font-semibold text-emerald-950"><Info className="h-5 w-5" /> Dicas</h3>
                <div className="mt-3 space-y-2 text-sm leading-6 text-emerald-900">
                  {capitulo.dicas.map((item) => <p key={item}>• {item}</p>)}
                </div>
              </section>
            )}

            {capitulo.alertas?.length > 0 && (
              <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
                <h3 className="flex items-center gap-2 font-semibold text-amber-950"><AlertTriangle className="h-5 w-5" /> Atenção</h3>
                <div className="mt-3 space-y-2 text-sm leading-6 text-amber-900">
                  {capitulo.alertas.map((item) => <p key={item}>• {item}</p>)}
                </div>
              </section>
            )}
          </article>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:p-6">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-950">
          <HelpCircle className="h-5 w-5 text-sky-600" />
          Perguntas frequentes
        </h2>
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          {faqs.map((item) => (
            <details key={item.pergunta} className="group rounded-xl border border-slate-200 p-4 open:bg-slate-50">
              <summary className="cursor-pointer list-none font-semibold text-slate-900">{item.pergunta}</summary>
              <p className="mt-3 text-sm leading-6 text-slate-600">{item.resposta}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-violet-200 bg-violet-50 p-5">
          <h2 className="font-semibold text-violet-950">Padrão TISS</h2>
          <p className="mt-2 text-sm leading-6 text-violet-900">A versão efetiva da comunicação deve respeitar o contrato, o endpoint e a homologação da operadora. O manual operacional não substitui a documentação oficial da ANS.</p>
          <a href={TISS_ANS_URL} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-violet-700 hover:underline">
            Consultar documentação oficial
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <h2 className="font-semibold text-emerald-950">Acesso e rastreabilidade</h2>
          <p className="mt-2 text-sm leading-6 text-emerald-900">
            O manual respeita a sessão atual. Se uma tela exigir perfil ou funcionalidade não disponível para o usuário, a captura mostrará o redirecionamento real. Perfil atual: <strong>{profile?.role || 'não identificado'}</strong>.
          </p>
        </div>
      </section>
    </div>
  )
}
