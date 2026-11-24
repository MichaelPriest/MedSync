import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowRight, CheckCircle2, FileSearch, Filter, Loader2, RefreshCw, RotateCcw, Search } from 'lucide-react'
import { AdministradoresIcon as ShieldCheck, ConferenciaIcon } from '../../components/layout/MedSyncCoreIcons'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import { classificarFilaConferencia } from '../../utils/conferenciaFinanceira.js'

const dinheiro = (value) => Number(value || 0).toLocaleString('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

const normalizar = (value) => String(value ?? '').trim().toLowerCase()

const filaConfig = {
  glosas: {
    titulo: 'Glosas para decisão',
    descricao: 'Escolha quais glosas serão acatadas e quais seguirão para recurso.',
    icon: AlertTriangle,
    classes: 'border-rose-200 bg-rose-50 text-rose-800',
  },
  recursos: {
    titulo: 'Recursos em andamento',
    descricao: 'Acompanhe os recursos já abertos no módulo de Recurso de Glosas.',
    icon: RotateCcw,
    classes: 'border-sky-200 bg-sky-50 text-sky-800',
  },
  diferencas: {
    titulo: 'Outras diferenças',
    descricao: 'Recebimentos com diferença que não dependem de uma decisão de glosa.',
    icon: FileSearch,
    classes: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  resolvidas: {
    titulo: 'Resolvidas',
    descricao: 'Conciliações que já terminaram sem pendência financeira ou recurso aberto.',
    icon: ShieldCheck,
    classes: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
}

const getOrigin = (conciliacao) => {
  const origem = conciliacao?.metadata?.origem_criacao
  if (origem === 'webservice_tiss' || conciliacao?.metadata?.coleta_automatica) return 'tiss'
  return 'manual'
}

const numeroGuiaGlosa = (glosa) => glosa?.metadata?.numero_guia
  || glosa?.metadata?.numero_guia_prestador
  || glosa?.numero_guia_prestador
  || ''

const descricaoGlosa = (glosa) => glosa?.descricao
  || glosa?.metadata?.descricao_glosa
  || 'Glosa sem descrição informada'

const statusRecursoLabel = (status) => {
  const valor = normalizar(status)
  const labels = {
    aberto: 'Aberto',
    enviado: 'Enviado',
    em_analise: 'Em análise',
    deferido: 'Deferido',
    indeferido: 'Indeferido',
    parcialmente_deferido: 'Parcialmente deferido',
    finalizado: 'Finalizado',
    encerrado: 'Encerrado',
    cancelado: 'Cancelado',
  }
  return labels[valor] || status || 'Sem status'
}

function GlosasParaDecisao({ item }) {
  const glosas = item._fila.resumoGlosas.disponiveis
  const valor = item._fila.resumoGlosas.valorDisponivel

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-100 bg-rose-50 p-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-rose-700">Aguardando sua decisão</p>
          <p className="mt-1 text-sm text-rose-900">{glosas.length} glosa(s) · {dinheiro(valor)}</p>
        </div>
        <Link
          to={`/conciliacao/recursos/${item.id}`}
          className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700"
        >
          Acatar / recorrer <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200">
        <div className="grid grid-cols-[minmax(120px,0.8fr)_minmax(180px,1.6fr)_minmax(90px,0.6fr)] gap-3 bg-gray-50 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
          <span>Guia / código</span>
          <span>Glosa</span>
          <span className="text-right">Valor</span>
        </div>
        {glosas.map((glosa) => (
          <div key={glosa.id} className="grid grid-cols-[minmax(120px,0.8fr)_minmax(180px,1.6fr)_minmax(90px,0.6fr)] gap-3 border-t px-3 py-3 text-sm">
            <div>
              <p className="font-medium text-gray-800">{numeroGuiaGlosa(glosa) || 'Guia não informada'}</p>
              <p className="mt-0.5 text-xs text-gray-500">Código {glosa.codigo_glosa || '—'}</p>
            </div>
            <div>
              <p className="text-gray-800">{descricaoGlosa(glosa)}</p>
              <p className="mt-1 text-xs font-medium text-rose-600">Pendente: decidir se acata ou recorre</p>
            </div>
            <p className="text-right font-semibold text-rose-700">{dinheiro(glosa.valor)}</p>
          </div>
        ))}
      </div>

      <p className="text-xs leading-relaxed text-gray-500">
        A decisão é executada no módulo de <strong>Recurso de Glosas</strong>. Esta tela apenas mostra o que precisa de atenção e abre o fluxo oficial, sem criar uma segunda regra de aceite ou recurso.
      </p>
    </div>
  )
}

function RecursosEmAndamento({ item }) {
  return (
    <div className="space-y-2">
      {item._fila.recursosAbertos.map((recurso) => (
        <div key={recurso.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-100 bg-sky-50 p-3">
          <div>
            <p className="text-sm font-semibold text-sky-900">{statusRecursoLabel(recurso.status)}</p>
            <p className="mt-1 text-xs text-sky-700">
              Protocolo: {recurso.numero_protocolo || 'aguardando protocolo real da operadora'}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-sky-600">Valor solicitado</p>
            <p className="font-semibold text-sky-900">{dinheiro(recurso.valor_solicitado)}</p>
          </div>
        </div>
      ))}
      <div className="flex justify-end">
        <Link to={`/conciliacao/recursos/${item.id}`} className="rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-700">
          Acompanhar no módulo de recursos
        </Link>
      </div>
    </div>
  )
}

function OutrasDiferencas({ item }) {
  const financeiro = item._fila.etapaFechamento.financeiro
  return (
    <div className="grid gap-3 md:grid-cols-4">
      <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">Apresentado</p><p className="mt-1 font-semibold">{dinheiro(financeiro.cobrado)}</p></div>
      <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">Recebido</p><p className="mt-1 font-semibold text-emerald-700">{dinheiro(financeiro.pago)}</p></div>
      <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">Glosa / retenções</p><p className="mt-1 font-semibold">{dinheiro(financeiro.glosa + financeiro.tributos)}</p></div>
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3"><p className="text-xs text-amber-700">Diferença</p><p className="mt-1 font-bold text-amber-900">{dinheiro(financeiro.diferenca)}</p></div>
      <div className="md:col-span-4 flex flex-wrap justify-end gap-2">
        <Link to={`/conciliacao/detalhes/${item.id}`} className="rounded-lg border px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50">Ver detalhes</Link>
        <Link to={`/conciliacao/recebimento/${item.id}`} className="rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700">Corrigir recebimento</Link>
      </div>
    </div>
  )
}

export default function ConferenciaFinanceira() {
  const { tenantAtual } = useTenant()
  const [loading, setLoading] = useState(true)
  const [conciliacoes, setConciliacoes] = useState([])
  const [search, setSearch] = useState('')
  const [origin, setOrigin] = useState('todos')
  const [tab, setTab] = useState('glosas')

  const carregar = async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const [concResponse, glosasResponse, recursosResponse] = await Promise.all([
        supabase
          .from('conciliacoes')
          .select('*')
          .eq('tenant_id', tenantAtual.id)
          .order('updated_at', { ascending: false })
          .limit(5000),
        supabase
          .from('glosas')
          .select('*')
          .eq('tenant_id', tenantAtual.id)
          .order('created_at', { ascending: false })
          .limit(5000),
        supabase
          .from('recursos')
          .select('*')
          .eq('tenant_id', tenantAtual.id)
          .order('created_at', { ascending: false })
          .limit(5000),
      ])

      if (concResponse.error) throw concResponse.error
      if (glosasResponse.error) throw glosasResponse.error
      if (recursosResponse.error) throw recursosResponse.error

      const rows = concResponse.data || []
      const convenioIds = [...new Set(rows.map((row) => row.convenio_id).filter(Boolean))]
      const unidadeIds = [...new Set(rows.map((row) => row.unidade_id).filter(Boolean))]

      const [conveniosResponse, unidadesResponse] = await Promise.all([
        convenioIds.length
          ? supabase.from('convenios').select('id,nome,registro_ans').in('id', convenioIds)
          : Promise.resolve({ data: [], error: null }),
        unidadeIds.length
          ? supabase.from('unidades').select('id,nome').in('id', unidadeIds)
          : Promise.resolve({ data: [], error: null }),
      ])
      if (conveniosResponse.error) throw conveniosResponse.error
      if (unidadesResponse.error) throw unidadesResponse.error

      const convenioMap = Object.fromEntries((conveniosResponse.data || []).map((row) => [row.id, row]))
      const unidadeMap = Object.fromEntries((unidadesResponse.data || []).map((row) => [row.id, row]))
      const glosasMap = {}
      const recursosMap = {}

      for (const glosa of glosasResponse.data || []) {
        glosasMap[glosa.conciliacao_id] = [...(glosasMap[glosa.conciliacao_id] || []), glosa]
      }
      for (const recurso of recursosResponse.data || []) {
        recursosMap[recurso.conciliacao_id] = [...(recursosMap[recurso.conciliacao_id] || []), recurso]
      }

      setConciliacoes(rows.map((row) => {
        const glosas = glosasMap[row.id] || []
        const recursos = recursosMap[row.id] || []
        return {
          ...row,
          convenios: convenioMap[row.convenio_id] || null,
          unidades: unidadeMap[row.unidade_id] || null,
          _glosas: glosas,
          _recursos: recursos,
          _fila: classificarFilaConferencia(row, glosas, recursos),
        }
      }))
    } catch (error) {
      console.error(error)
      notify.error('Não foi possível carregar a Conferência Financeira.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { carregar() }, [tenantAtual?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const metrics = useMemo(() => conciliacoes.reduce((acc, item) => {
    if (item._fila?.fila && acc[item._fila.fila] !== undefined) acc[item._fila.fila] += 1
    return acc
  }, { glosas: 0, recursos: 0, diferencas: 0, resolvidas: 0 }), [conciliacoes])

  const rows = useMemo(() => {
    const termo = search.trim().toLowerCase()
    return conciliacoes.filter((item) => {
      if (item._fila?.fila !== tab) return false
      if (origin !== 'todos' && getOrigin(item) !== origin) return false
      if (!termo) return true
      const glosaTexto = (item._glosas || []).map((g) => `${g.codigo_glosa || ''} ${g.descricao || ''} ${numeroGuiaGlosa(g)}`).join(' ')
      const recursoTexto = (item._recursos || []).map((r) => `${r.numero_protocolo || ''} ${r.status || ''}`).join(' ')
      return `${item.numero_lote || ''} ${item.protocolo || ''} ${item.convenios?.nome || ''} ${item.unidades?.nome || ''} ${glosaTexto} ${recursoTexto}`
        .toLowerCase()
        .includes(termo)
    })
  }, [conciliacoes, tab, origin, search])

  const tabs = Object.entries(filaConfig).map(([id, config]) => ({ id, ...config, count: metrics[id] }))

  return (
    <div className="space-y-6 p-4 lg:p-6">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 p-6 text-white lg:p-8">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium">
                <CheckCircle2 className="h-4 w-4" /> Fila de exceções do financeiro
              </div>
              <h1 className="text-2xl font-bold lg:text-3xl flex items-center gap-2"><ConferenciaIcon className="h-7 w-7 shrink-0 text-blue-600 dark:text-blue-300"/>Conferência Financeira</h1>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-200 lg:text-base">
                Aqui aparecem somente situações que precisam de decisão humana. Recebimentos sem pendência seguem o fluxo automático do MedSync. Quando houver glosa, você visualiza o que está disponível para decisão e abre o próprio módulo de Recurso de Glosas para acatar ou recorrer.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/conciliacao" className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-medium hover:bg-white/20">Conciliações</Link>
              <Link to="/conciliacao/glosas-recursos" className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-medium hover:bg-white/20">Central de Glosas</Link>
              <button data-manual-id="conferencia-atualizar" type="button" onClick={carregar} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-medium text-slate-900 hover:bg-slate-100"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Atualizar</button>
            </div>
          </div>
        </div>

        <div className="grid gap-0 border-t bg-slate-50 md:grid-cols-4">
          {[
            ['1', 'Glosa encontrada', 'O MedSync separa as glosas que ainda não têm decisão nem recurso.'],
            ['2', 'Você decide', 'Abra o módulo oficial e escolha acatar ou recorrer de cada glosa.'],
            ['3', 'Recurso acompanhado', 'Se recorrer, a conciliação permanece pendente enquanto o recurso estiver aberto.'],
            ['4', 'Finalização automática', 'Sem diferença financeira nem recurso aberto, o ciclo pode ser encerrado pelo fluxo automático.'],
          ].map(([numero, titulo, descricao]) => (
            <div key={numero} className="border-b border-slate-200 p-4 md:border-b-0 md:border-r last:border-r-0">
              <div className="flex items-center gap-2"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">{numero}</span><p className="text-sm font-semibold text-slate-900">{titulo}</p></div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{descricao}</p>
            </div>
          ))}
        </div>
      </section>

      <section data-manual-id="conferencia-filas" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tabs.map((item) => {
          const Icon = item.icon
          const active = tab === item.id
          return (
            <button key={item.id} type="button" onClick={() => setTab(item.id)} className={`rounded-2xl border p-4 text-left transition ${active ? `${item.classes} ring-2 ring-offset-1` : 'border-gray-200 bg-white hover:border-gray-300'}`}>
              <div className="flex items-center justify-between"><Icon className="h-5 w-5" /><span className="text-2xl font-bold">{item.count}</span></div>
              <p className="mt-3 text-sm font-semibold">{item.titulo}</p>
              <p className="mt-1 text-xs opacity-80">{item.descricao}</p>
            </button>
          )
        })}
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-xl">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input data-manual-id="conferencia-busca" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar lote, protocolo, convênio, guia ou código de glosa..." className="w-full rounded-xl border border-gray-200 py-2.5 pl-10 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" />
          </div>
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-gray-400" />
            <select data-manual-id="conferencia-origem" value={origin} onChange={(e) => setOrigin(e.target.value)} className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm">
              <option value="todos">Todas as origens</option>
              <option value="manual">Manual</option>
              <option value="tiss">TISS / Webservice</option>
            </select>
          </div>
        </div>
      </section>

      <section data-manual-id="conferencia-casos" className="space-y-4">
        {loading ? (
          <div className="flex min-h-72 items-center justify-center gap-3 rounded-2xl border bg-white text-gray-500"><Loader2 className="h-5 w-5 animate-spin" />Carregando conferência...</div>
        ) : rows.length === 0 ? (
          <div className="flex min-h-72 flex-col items-center justify-center rounded-2xl border bg-white p-8 text-center">
            <CheckCircle2 className="h-12 w-12 text-emerald-400" />
            <h2 className="mt-4 font-semibold text-gray-900">Nenhum item precisa de atenção nesta fila</h2>
            <p className="mt-1 max-w-lg text-sm text-gray-500">Com os filtros atuais, não existem conciliações nessa situação.</p>
          </div>
        ) : rows.map((item) => {
          const config = filaConfig[item._fila.fila]
          return (
            <article key={item.id} className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
              <div className="flex flex-col gap-4 border-b bg-gray-50/70 p-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={`/conciliacao/detalhes/${item.id}`} className="font-bold text-indigo-700 hover:underline">Lote {item.numero_lote || 'não informado'}</Link>
                    <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${config.classes}`}>{config.titulo}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600">{getOrigin(item) === 'tiss' ? 'TISS / Webservice' : 'Manual'}</span>
                  </div>
                  <p className="mt-1 text-sm text-gray-700">{item.convenios?.nome || 'Convênio não identificado'} · {item.unidades?.nome || 'Unidade não identificada'}</p>
                  <p className="mt-1 text-xs text-gray-500">Protocolo: {item.protocolo || 'não informado'}</p>
                </div>
                <div className="flex flex-wrap gap-4 text-sm lg:text-right">
                  <div><p className="text-xs text-gray-400">Apresentado</p><p className="font-semibold">{dinheiro(item.valor_cobrado)}</p></div>
                  <div><p className="text-xs text-gray-400">Recebido</p><p className="font-semibold text-emerald-700">{dinheiro(item.valor_pago)}</p></div>
                  <div><p className="text-xs text-gray-400">Glosa</p><p className="font-semibold text-rose-700">{dinheiro(item.valor_glosa)}</p></div>
                </div>
              </div>

              <div className="p-4">
                {item._fila.fila === 'glosas' && <GlosasParaDecisao item={item} />}
                {item._fila.fila === 'recursos' && <RecursosEmAndamento item={item} />}
                {item._fila.fila === 'diferencas' && <OutrasDiferencas item={item} />}
                {item._fila.fila === 'resolvidas' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-100 bg-emerald-50 p-4">
                    <div><p className="font-semibold text-emerald-900">Conciliação resolvida</p><p className="mt-1 text-xs text-emerald-700">Sem diferença financeira pendente e sem recurso em aberto.</p></div>
                    <Link to={`/conciliacao/detalhes/${item.id}`} className="rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-100">Ver histórico</Link>
                  </div>
                )}
              </div>
            </article>
          )
        })}
      </section>

      <section className="rounded-2xl border border-indigo-100 bg-indigo-50 p-5">
        <h3 className="font-semibold text-indigo-950">Regra importante</h3>
        <p className="mt-2 text-sm leading-relaxed text-indigo-900">
          Esta página <strong>não acata glosa nem cria recurso por conta própria</strong>. Ela identifica o que precisa de decisão e leva você ao módulo de Recurso de Glosas, que continua sendo a fonte oficial das regras, seleção de itens, justificativas, envio TISS e protocolo real da operadora.
        </p>
      </section>
    </div>
  )
}
