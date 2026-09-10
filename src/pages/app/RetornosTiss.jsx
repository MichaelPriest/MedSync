import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Eye,
  FileCode2,
  Filter,
  Inbox,
  Loader2,
  RefreshCw,
  Search,
  ServerCog,
  ShieldCheck,
} from 'lucide-react'
import { useTenant } from '../../contexts/TenantContext'
import { notify } from '../../lib/notify'
import {
  listarMensagensTiss,
  TISS_CLASSIFICACAO_LABELS,
  TISS_STATUS_LABELS,
  TISS_TIPO_LABELS,
} from '../../services/tissMensagensService'
import ConsultaProtocolosPendentesTiss from '../../components/tiss/ConsultaProtocolosPendentesTiss'
import { obterLeituraHumanaTiss, TISS_STATUS_HUMAN_LABELS } from '../../utils/tissRetornoHumano'

const STATUS_STYLES = {
  pendente: 'border-amber-200 bg-amber-50 text-amber-800',
  processando: 'border-blue-200 bg-blue-50 text-blue-800',
  processado: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  ignorado: 'border-gray-200 bg-gray-100 text-gray-700',
  erro: 'border-red-200 bg-red-50 text-red-800',
}

const formatDateTime = (value) => {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

const shortHash = (value) => value ? `${value.slice(0, 10)}…${value.slice(-6)}` : '—'
const classificacao = (item) => String(item?.metadata?.classificacao_retorno || '')

const SummaryCard = ({ icon: Icon, label, value, helper, iconClass }) => (
  <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</p>
        <p className="mt-2 text-2xl font-bold text-gray-900">{value}</p>
        <p className="mt-1 text-xs text-gray-500">{helper}</p>
      </div>
      <div className={`rounded-xl p-2.5 ${iconClass}`}><Icon className="h-5 w-5" /></div>
    </div>
  </div>
)

const StatusBadge = ({ value }) => (
  <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[value] || STATUS_STYLES.ignorado}`}>
    {TISS_STATUS_HUMAN_LABELS[value] || TISS_STATUS_LABELS[value] || value}
  </span>
)

export default function RetornosTiss() {
  const { tenantAtual } = useTenant()
  const [mensagens, setMensagens] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [modo, setModo] = useState('acao')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('todos')
  const [tipo, setTipo] = useState('todos')
  const [versao, setVersao] = useState('todas')
  const [convenio, setConvenio] = useState('todos')

  const carregar = async ({ silencioso = false, modoAtual = modo } = {}) => {
    if (!tenantAtual?.id) {
      setMensagens([])
      setLoading(false)
      return
    }

    if (silencioso) setRefreshing(true)
    else setLoading(true)

    try {
      setMensagens(await listarMensagensTiss({ tenantId: tenantAtual.id, modo: modoAtual }))
    } catch (error) {
      console.error('Erro ao carregar retornos TISS:', error)
      notify.error(error?.message || 'Não foi possível carregar os retornos TISS.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    carregar({ modoAtual: modo })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantAtual?.id, modo])

  const convenios = useMemo(() => {
    const map = new Map()
    for (const item of mensagens) {
      if (item.convenio_id) map.set(item.convenio_id, item.convenios?.nome || 'Operadora sem nome')
    }
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'))
  }, [mensagens])

  const versoes = useMemo(
    () => [...new Set(mensagens.map((item) => item.versao_tiss).filter(Boolean))].sort(),
    [mensagens],
  )
  const tipos = useMemo(
    () => [...new Set(mensagens.map((item) => item.tipo_mensagem).filter(Boolean))].sort(),
    [mensagens],
  )

  const filtradas = useMemo(() => {
    const termo = search.trim().toLowerCase()
    return mensagens.filter((item) => {
      if (status !== 'todos' && item.status_processamento !== status) return false
      if (tipo !== 'todos' && item.tipo_mensagem !== tipo) return false
      if (versao !== 'todas' && item.versao_tiss !== versao) return false
      if (convenio !== 'todos' && item.convenio_id !== convenio) return false
      const leitura = obterLeituraHumanaTiss(item)
      if (!termo) return true

      return [
        item.numero_protocolo,
        item.numero_demonstrativo,
        item.hash_sha256,
        item.tipo_mensagem,
        TISS_TIPO_LABELS[item.tipo_mensagem],
        TISS_CLASSIFICACAO_LABELS[classificacao(item)],
        item.convenios?.nome,
        item.convenios?.registro_ans,
        item.conciliacoes?.numero_lote,
        item.erro_processamento,
        leitura.title,
        leitura.summary,
        leitura.nextAction,
      ].filter(Boolean).join(' ').toLowerCase().includes(termo)
    })
  }, [mensagens, status, tipo, versao, convenio, search])

  const resumo = useMemo(() => ({
    total: mensagens.length,
    pendentes: mensagens.filter((item) => ['pendente', 'processando'].includes(item.status_processamento)).length,
    processados: mensagens.filter((item) => item.status_processamento === 'processado').length,
    erros: mensagens.filter((item) => item.status_processamento === 'erro').length,
  }), [mensagens])

  if (loading) {
    return (
      <div className="flex min-h-[480px] items-center justify-center">
        <div className="flex items-center gap-3 text-gray-600">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
          Carregando caixa de retornos TISS...
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <header className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="flex items-start gap-3">
          <div className="rounded-2xl bg-indigo-50 p-3 text-indigo-700"><Inbox className="h-6 w-6" /></div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Caixa de Retornos TISS</h1>
            <p className="mt-1 max-w-3xl text-sm text-gray-500">
              {modo === 'acao'
                ? 'Pendências que realmente exigem intervenção humana. Retornos técnicos e sem dados ficam preservados na auditoria.'
                : 'Auditoria completa de todos os XMLs e respostas recebidos das operadoras, inclusive retornos técnicos, vazios e erros remotos.'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/configuracoes/integracao" className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50">
            <ServerCog className="h-4 w-4" />Configurar webservice
          </Link>
          <button type="button" onClick={() => carregar({ silencioso: true, modoAtual: modo })} disabled={refreshing} className="inline-flex items-center gap-2 rounded-xl bg-gray-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50">
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />Atualizar
          </button>
        </div>
      </header>

      <ConsultaProtocolosPendentesTiss
        tenantId={tenantAtual?.id}
        onConsultaConcluida={() => carregar({ silencioso: true, modoAtual: modo })}
      />

      <section className="rounded-2xl border border-gray-200 bg-white p-2 shadow-sm">
        <div className="grid gap-2 sm:grid-cols-2">
          <button type="button" onClick={() => setModo('acao')} className={`rounded-xl px-4 py-3 text-left transition ${modo === 'acao' ? 'bg-indigo-600 text-white shadow-sm' : 'text-gray-700 hover:bg-gray-50'}`}>
            <div className="flex items-center gap-2 text-sm font-semibold"><AlertTriangle className="h-4 w-4" />Ação necessária</div>
            <p className={`mt-1 text-xs ${modo === 'acao' ? 'text-indigo-100' : 'text-gray-500'}`}>Somente ambiguidades, erros locais e itens que precisam de decisão humana.</p>
          </button>
          <button type="button" onClick={() => setModo('auditoria')} className={`rounded-xl px-4 py-3 text-left transition ${modo === 'auditoria' ? 'bg-slate-800 text-white shadow-sm' : 'text-gray-700 hover:bg-gray-50'}`}>
            <div className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="h-4 w-4" />Auditoria técnica</div>
            <p className={`mt-1 text-xs ${modo === 'auditoria' ? 'text-slate-200' : 'text-gray-500'}`}>Exibe também retornos informativos, sem dados, ignorados e erros da operadora.</p>
          </button>
        </div>
      </section>

      <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 flex-none text-blue-700" />
          <div><span className="font-semibold">Auditoria preservada.</span> O XML original permanece no Storage privado e o SHA-256 impede que o mesmo conteúdo entre como uma nova mensagem.</div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard icon={Inbox} label={modo === 'acao' ? 'Exigem ação' : 'Auditados'} value={resumo.total} helper={modo === 'acao' ? 'Itens operacionais visíveis' : 'Mensagens registradas'} iconClass="bg-indigo-50 text-indigo-700" />
        <SummaryCard icon={Clock3} label="Na fila" value={resumo.pendentes} helper="Pendentes ou processando" iconClass="bg-amber-50 text-amber-700" />
        <SummaryCard icon={CheckCircle2} label="Processados" value={resumo.processados} helper="Aplicados pelo motor TISS" iconClass="bg-emerald-50 text-emerald-700" />
        <SummaryCard icon={AlertTriangle} label="Com erro" value={resumo.erros} helper="Erros no conjunto exibido" iconClass="bg-red-50 text-red-700" />
      </div>

      <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-gray-900"><Filter className="h-4 w-4 text-gray-500" />Filtros {modo === 'acao' ? 'operacionais' : 'de auditoria'}</div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <div className="relative xl:col-span-2">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} className="w-full rounded-xl border border-gray-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" placeholder="Protocolo, demonstrativo, lote, classificação, operadora ou hash..." />
          </div>
          <select value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500">
            <option value="todos">Todos os status</option>
            {Object.entries(TISS_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <select value={tipo} onChange={(event) => setTipo(event.target.value)} className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500">
            <option value="todos">Todos os tipos</option>
            {tipos.map((value) => <option key={value} value={value}>{TISS_TIPO_LABELS[value] || value}</option>)}
          </select>
          <select value={versao} onChange={(event) => setVersao(event.target.value)} className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500">
            <option value="todas">Todas as versões</option>
            {versoes.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <select value={convenio} onChange={(event) => setConvenio(event.target.value)} className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 xl:col-span-2">
            <option value="todos">Todas as operadoras</option>
            {convenios.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
          </select>
          <div className="flex items-center text-xs text-gray-500 xl:col-span-3">Exibindo {filtradas.length} de {mensagens.length} mensagem(ns) neste modo.</div>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        {filtradas.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <FileCode2 className="h-10 w-10 text-gray-300" />
            <h2 className="mt-4 font-semibold text-gray-900">Nenhum retorno encontrado</h2>
            <p className="mt-1 max-w-lg text-sm text-gray-500">{modo === 'acao' ? 'Não há pendências TISS que exijam ação com os filtros atuais.' : 'Ajuste os filtros para consultar a auditoria técnica.'}</p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto lg:block">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr className="text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                    <th className="px-5 py-3">Recebido</th><th className="px-5 py-3">Operadora</th><th className="px-5 py-3">Mensagem</th><th className="px-5 py-3">Protocolo / Demonstrativo</th><th className="px-5 py-3">Versão</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Conciliação</th><th className="px-5 py-3 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filtradas.map((item) => {
                    const leitura = obterLeituraHumanaTiss(item)
                    const classe = classificacao(item)
                    return (
                      <tr key={item.id} className="hover:bg-gray-50/80">
                        <td className="whitespace-nowrap px-5 py-4 text-sm text-gray-600">{formatDateTime(item.recebido_em)}</td>
                        <td className="px-5 py-4"><div className="text-sm font-medium text-gray-900">{item.convenios?.nome || '—'}</div><div className="mt-0.5 text-xs text-gray-500">ANS {item.convenios?.registro_ans || item.convenios?.codigo_ans || '—'}</div></td>
                        <td className="max-w-[360px] px-5 py-4"><div className="text-sm font-semibold text-gray-900">{leitura.title}</div><div className="mt-1 text-xs leading-5 text-gray-600">{leitura.summary}</div>{classe && <div className="mt-1 text-[11px] font-medium text-indigo-600">{TISS_CLASSIFICACAO_LABELS[classe] || classe}</div>}<div className="mt-1 text-[11px] text-gray-400">{TISS_TIPO_LABELS[item.tipo_mensagem] || item.tipo_mensagem} · <span className="font-mono" title={item.hash_sha256}>{shortHash(item.hash_sha256)}</span></div></td>
                        <td className="px-5 py-4"><div className="text-sm text-gray-800">{item.numero_protocolo || '—'}</div><div className="mt-0.5 text-xs text-gray-500">{item.numero_demonstrativo ? `Demo ${item.numero_demonstrativo}` : 'Sem nº de demonstrativo'}</div></td>
                        <td className="whitespace-nowrap px-5 py-4 text-sm font-medium text-gray-700">{item.versao_tiss || '—'}</td>
                        <td className="px-5 py-4"><StatusBadge value={item.status_processamento} />{item.tentativas > 0 && <div className="mt-1 text-[11px] text-gray-400">{item.tentativas} tentativa(s)</div>}</td>
                        <td className="px-5 py-4"><div className="text-sm text-gray-800">{item.conciliacoes?.numero_lote || 'Não vinculada'}</div>{item.conciliacoes?.status && <div className="mt-0.5 text-xs text-gray-500">{item.conciliacoes.status}</div>}<div className="mt-1 text-xs font-medium text-indigo-600">{leitura.effect}</div></td>
                        <td className="px-5 py-4 text-right"><Link to={`/integracoes/tiss/retornos/${item.id}`} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"><Eye className="h-3.5 w-3.5" />Detalhes</Link></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-gray-100 lg:hidden">
              {filtradas.map((item) => {
                const leitura = obterLeituraHumanaTiss(item)
                const classe = classificacao(item)
                return (
                  <article key={item.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3"><div><p className="font-medium text-gray-900">{item.convenios?.nome || 'Operadora'}</p><p className="mt-0.5 text-xs text-gray-500">{formatDateTime(item.recebido_em)}</p></div><StatusBadge value={item.status_processamento} /></div>
                    <div><p className="text-sm font-semibold text-gray-900">{leitura.title}</p><p className="mt-1 text-xs leading-5 text-gray-600">{leitura.summary}</p>{classe && <p className="mt-1 text-xs font-medium text-indigo-600">{TISS_CLASSIFICACAO_LABELS[classe] || classe}</p>}<p className="mt-1 text-xs text-gray-500">Protocolo {item.numero_protocolo || '—'} · TISS {item.versao_tiss || '—'}</p></div>
                    <div className="flex items-center justify-between gap-3"><span className="font-mono text-[11px] text-gray-400">{shortHash(item.hash_sha256)}</span><Link to={`/integracoes/tiss/retornos/${item.id}`} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700"><Eye className="h-3.5 w-3.5" />Detalhes</Link></div>
                  </article>
                )
              })}
            </div>
          </>
        )}
      </section>
    </div>
  )
}
