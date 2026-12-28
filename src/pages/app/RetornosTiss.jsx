import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Clock3, Eye, Filter, Loader2, RefreshCw, Search } from 'lucide-react'
import { BillingIcon as ServerCog } from '../../components/layout/MedSyncCoreIcons'
import { RetornoTissIcon as Inbox, GuiaAutorizadaIcon as ShieldCheck, RetornoTissIcon } from '../../components/layout/MedSyncTissIcons'
import { useTenant } from '../../contexts/TenantContext'
import { notify } from '../../lib/notify'
import {
  listarMensagensTiss,
  consultarResumoArquivoTiss,
  TISS_CLASSIFICACAO_LABELS,
  TISS_STATUS_LABELS,
  TISS_TIPO_LABELS,
} from '../../services/tissMensagensService'
import { obterLeituraHumanaTiss, TISS_STATUS_HUMAN_LABELS } from '../../utils/tissRetornoHumano'
import DataTable from '../../components/ui/DataTable'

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
  const [pagina, setPagina] = useState(0)
  const [temProxima, setTemProxima] = useState(false)
  const [erroConsulta, setErroConsulta] = useState('')
  const requestRef = useRef(0)

  const carregar = async ({ silencioso = false, modoAtual = modo, paginaAtual = pagina } = {}) => {
    const request = ++requestRef.current
    if (!tenantAtual?.id) {
      setMensagens([])
      setTemProxima(false)
      setErroConsulta('Selecione uma organização para visualizar retornos TISS.')
      setLoading(false)
      return
    }

    if (silencioso) setRefreshing(true)
    else { setLoading(true); setMensagens([]); setTemProxima(false); setErroConsulta('') }

    try {
      const dados = await listarMensagensTiss({ tenantId: tenantAtual.id, modo: modoAtual, pagina: paginaAtual, comPaginacao: true })
      if (request !== requestRef.current) return
      setMensagens(dados.registros)
      setTemProxima(dados.temProxima)
      setErroConsulta('')
    } catch (error) {
      if (request !== requestRef.current) return
      console.error('Erro ao carregar retornos TISS:', error)
      setMensagens([])
      setTemProxima(false)
      setErroConsulta(error?.message || 'Não foi possível carregar os retornos TISS.')
      if (silencioso) notify.error('Falha ao atualizar a caixa de retornos TISS.')
    } finally {
      if (request === requestRef.current) { setLoading(false); setRefreshing(false) }
    }
  }

  useEffect(() => {
    carregar({ modoAtual: modo, paginaAtual: pagina })
    return () => { requestRef.current += 1 }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantAtual?.id, modo, pagina])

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

  const columns = useMemo(() => [
    {
      accessorKey: 'recebido_em',
      header: 'Recebido',
      cell: ({ getValue }) => <span className="whitespace-nowrap text-gray-600">{formatDateTime(getValue())}</span>,
    },
    {
      id: 'operadora',
      accessorFn: (item) => item.convenios?.nome || '',
      header: 'Operadora',
      cell: ({ row }) => <div><p className="font-medium text-gray-900">{row.original.convenios?.nome || '—'}</p></div>,
    },
    {
      id: 'mensagem',
      accessorFn: (item) => {
        const leitura = obterLeituraHumanaTiss(item)
        return `${leitura.title} ${leitura.summary} ${TISS_CLASSIFICACAO_LABELS[classificacao(item)] || classificacao(item)}`
      },
      header: 'O que aconteceu',
      cell: ({ row }) => {
        const item = row.original
        const leitura = obterLeituraHumanaTiss(item)
        const classe = classificacao(item)
        return <div className="max-w-[380px]"><p className="font-semibold text-gray-900">{leitura.title}</p><p className="mt-1 text-xs leading-5 text-gray-600">{leitura.summary}</p>{classe && <p className="mt-1 text-[11px] font-medium text-indigo-600">{TISS_CLASSIFICACAO_LABELS[classe] || classe}</p>}<p className="mt-1 text-xs text-gray-600">{TISS_TIPO_LABELS[item.tipo_mensagem] || 'Resposta da operadora'}</p></div>
      },
    },
    {
      id: 'protocolo',
      accessorFn: (item) => `${item.numero_protocolo || ''} ${item.numero_demonstrativo || ''}`,
      header: 'Protocolo / demonstrativo',
      cell: ({ row }) => <div><p className="text-gray-800">{row.original.numero_protocolo || '—'}</p><p className="mt-0.5 text-xs text-gray-500">{row.original.numero_demonstrativo ? `Demo ${row.original.numero_demonstrativo}` : 'Sem nº de demonstrativo'}</p></div>,
    },
    {
      accessorKey: 'status_processamento',
      header: 'Status',
      cell: ({ row }) => <div><StatusBadge value={row.original.status_processamento} />{row.original.tentativas > 0 && <p className="mt-1 text-[11px] text-gray-400">{row.original.tentativas} tentativa(s)</p>}</div>,
    },
    {
      id: 'conciliacao',
      accessorFn: (item) => `${item.conciliacoes?.numero_lote || ''} ${item.conciliacoes?.status || ''}`,
      header: 'Resultado no financeiro',
      cell: ({ row }) => {
        const leitura = obterLeituraHumanaTiss(row.original)
        return <div><p className="text-gray-800">{row.original.conciliacoes?.numero_lote || 'Não vinculada'}</p>{row.original.conciliacoes?.status && <p className="mt-0.5 text-xs text-gray-500">{row.original.conciliacoes.status}</p>}<p className="mt-1 text-xs font-medium text-indigo-600">{leitura.effect}</p></div>
      },
    },
    {
      id: 'acao',
      header: 'Ação',
      enableSorting: false,
      meta: { align: 'right' },
      cell: ({ row }) => <Link to={`/integracoes/tiss/retornos/${row.original.id}${row.original.arquivo_historico ? '?arquivo=1' : ''}`} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"><Eye className="h-3.5 w-3.5" />Ver resultado</Link>,
    },
    { id: 'orientacao', header: 'O que fazer agora', enableSorting: false, cell: ({ row }) => <p className="max-w-xs text-sm text-gray-700">{obterLeituraHumanaTiss(row.original).nextAction}</p> },
  ], [])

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
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2"><RetornoTissIcon className="h-7 w-7 shrink-0 text-blue-700 dark:text-blue-300"/>Caixa de Retornos TISS</h1>
            <p className="mt-1 max-w-3xl text-sm text-gray-500">
              {modo === 'acao'
                ? 'Pendências que realmente exigem intervenção humana. Retornos técnicos e sem dados ficam preservados na auditoria.'
                : modo === 'arquivo' ? 'Cópias compactadas, verificadas e disponíveis para conferência e download do XML original.' : 'Auditoria completa de todos os XMLs e respostas recebidos das operadoras, inclusive retornos técnicos, vazios e erros remotos.'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/configuracoes/integracao" className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50">
            <ServerCog className="h-4 w-4" />Configurar webservice
          </Link>
          <button data-manual-id="retornos-atualizar" type="button" onClick={() => carregar({ silencioso: true, modoAtual: modo })} disabled={refreshing} className="inline-flex items-center gap-2 rounded-xl bg-gray-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50">
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />Atualizar
          </button>
        </div>
      </header>

      <section className="rounded-2xl border border-gray-200 bg-white p-2 shadow-sm">
        <div className="grid gap-2 sm:grid-cols-3">
          <button data-manual-id="retornos-modo-acao" type="button" onClick={() => { setPagina(0); setModo('acao') }} className={`rounded-xl px-4 py-3 text-left transition ${modo === 'acao' ? 'bg-indigo-600 text-white shadow-sm' : 'text-gray-700 hover:bg-gray-50'}`}>
            <div className="flex items-center gap-2 text-sm font-semibold"><AlertTriangle className="h-4 w-4" />Ação necessária</div>
            <p className={`mt-1 text-xs ${modo === 'acao' ? 'text-indigo-100' : 'text-gray-500'}`}>Veja os retornos que precisam da sua atenção.</p>
          </button>
          <button data-manual-id="retornos-modo-auditoria" type="button" onClick={() => { setPagina(0); setModo('auditoria') }} className={`rounded-xl px-4 py-3 text-left transition ${modo === 'auditoria' ? 'bg-slate-800 text-white shadow-sm' : 'text-gray-700 hover:bg-gray-50'}`}>
            <div className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="h-4 w-4" />Todos os retornos</div>
            <p className={`mt-1 text-xs ${modo === 'auditoria' ? 'text-slate-200' : 'text-gray-500'}`}>Consulte respostas concluídas, pendentes, arquivadas e com problemas.</p>
          </button>
          <button data-manual-id="retornos-modo-arquivo" type="button" onClick={() => { setPagina(0); setModo('arquivo') }} className={`rounded-xl px-4 py-3 text-left transition ${modo === 'arquivo' ? 'bg-slate-800 text-white shadow-sm' : 'text-gray-700 hover:bg-gray-50'}`}>
            <div className="flex items-center gap-2 text-sm font-semibold"><Inbox className="h-4 w-4" />Arquivo histórico</div>
            <p className={`mt-1 text-xs ${modo === 'arquivo' ? 'text-slate-200' : 'text-gray-500'}`}>Consulte cópias verificadas, sem reprocessamento.</p>
          </button>
        </div>
      </section>

      {modo === "arquivo" && tenantAtual?.id && <ResumoArquivo key={tenantAtual.id} tenantId={tenantAtual.id} />}

      <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 flex-none text-blue-700" />
          <div><span className="font-semibold">Auditoria preservada.</span> O documento original fica guardado para conferência e suporte.</div>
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
            <input data-manual-id="retornos-busca" value={search} onChange={(event) => setSearch(event.target.value)} className="w-full rounded-xl border border-gray-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" placeholder="Buscar operadora, lote, protocolo ou demonstrativo..." />
          </div>
          <select data-manual-id="retornos-status" value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500">
            <option value="todos">Todos os status</option>
            {Object.entries(TISS_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{TISS_STATUS_HUMAN_LABELS[value] || label}</option>)}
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
          <div className="flex items-center text-xs text-gray-500 xl:col-span-3">Exibindo {filtradas.length} de {mensagens.length} mensagem(ns) carregadas da página {pagina + 1} (até 100 por página). Busca e filtros aplicam-se à página atual.</div>
        </div>
      </section>

      {erroConsulta && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
        Falha ao consultar retornos TISS: {erroConsulta}
        <button type="button" className="ml-3 font-semibold underline" onClick={() => carregar({ modoAtual: modo, paginaAtual: pagina })}>Tentar novamente</button>
      </div>}

      {!erroConsulta && <div data-manual-id="retornos-tabela">
      <DataTable
        data={filtradas}
        columns={columns}
        searchable={false}
        pageSize={25}
        pageSizeOptions={[10, 25, 50, 100]}
        loading={loading}
        emptyMessage={temProxima ? 'Nenhum retorno visível nesta página. Consulte a próxima página.' : modo === 'acao' ? 'Não há pendências TISS nesta página com os filtros atuais.' : 'Nenhum retorno encontrado nesta página com os filtros atuais.'}
        getRowId={(row) => row.id}
      />
      </div>}
      {!erroConsulta && <nav aria-label="Navegar retornos TISS" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-3">
        <span className="text-xs text-slate-600">Página {pagina + 1} · {mensagens.length} retorno(s) nesta página.</span>
        <div className="flex items-center gap-2">
          <button type="button" disabled={pagina === 0 || refreshing || loading} onClick={() => setPagina((atual) => Math.max(0, atual - 1))} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-40">Anterior</button>
          <button type="button" disabled={!temProxima || refreshing || loading} onClick={() => setPagina((atual) => atual + 1)} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-40">Próxima</button>
        </div>
      </nav>}
    </div>
  )
}

function ResumoArquivo({ tenantId }) {
  const [resumo, setResumo] = useState(null)
  const [tentativa, setTentativa] = useState(0)
  useEffect(() => {
    let ativo = true
    setResumo(null)
    consultarResumoArquivoTiss(tenantId).then(
      dados => { if (ativo) setResumo(dados) },
      () => { if (ativo) setResumo(false) },
    )
    return () => { ativo = false }
  }, [tenantId, tentativa])

  const numero = valor => valor.toLocaleString('pt-BR')
  const tamanho = bytes => bytes < 1048576
    ? numero(Math.round(bytes / 102.4) / 10) + ' KiB'
    : numero(Math.round(bytes / 10485.76) / 100) + ' MiB'
  const taxa = resumo?.raw ? (1 - resumo.gzip / resumo.raw) * 100 : 0
  return (
    <section aria-label="Armazenamento TISS" className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-700">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold text-slate-900">Armazenamento TISS · empresa atual</h2>
        <button type="button" disabled={resumo === null} onClick={() => setTentativa(t => t + 1)}
          className="font-semibold text-indigo-700 disabled:opacity-50">Atualizar resumo</button>
      </div>
      {resumo?.xml?.planned > 0 && (
        <div className="mt-4 rounded-xl bg-indigo-50 p-4 text-indigo-950">
          <div className="flex flex-wrap justify-between gap-2 font-semibold">
            <h3>Compactação dos XMLs</h3>
            <span>{numero(resumo.xml.verified)} de {numero(resumo.xml.planned)} verificados</span>
          </div>
          <progress className="my-3 h-2 w-full accent-indigo-600" aria-label="Compactação dos XMLs" max={resumo.xml.planned} value={resumo.xml.verified} />
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div><dt className="text-xs">XMLs originais</dt><dd className="font-semibold">{tamanho(resumo.xml.source_bytes)}</dd></div>
            <div><dt className="text-xs">GZIP principal</dt><dd className="font-semibold">{tamanho(resumo.xml.gzip_bytes)}</dd></div>
            <div><dt className="text-xs">Segunda cópia</dt><dd className="font-semibold">{tamanho(resumo.xml.backup_bytes)}</dd></div>
            <div><dt className="text-xs">Total em GZIP</dt><dd className="font-semibold">{tamanho(resumo.xml.gzip_bytes + resumo.xml.backup_bytes)}</dd></div>
          </dl>
          <p className="mt-3 text-xs">{numero(resumo.xml.packed)} XMLs com duas cópias verificadas. Abra ou baixe um XML nos detalhes do retorno.</p>
          <p className="mt-1 text-xs">O histórico abaixo inclui metadados e pode conter mensagens destes pacotes. As contagens não devem ser somadas.</p>
          {resumo.xml.blocked > 0 && <p role="status" className="mt-2 text-amber-900">{numero(resumo.xml.blocked)} XMLs aguardam revisão.</p>}
        </div>
      )}
      <div aria-live="polite" className="mt-3">
        <h3 className="mb-2 font-semibold">Arquivo histórico</h3>
        {resumo === null ? 'Consultando pacotes…' : !resumo ? 'Resumo indisponível. Tente atualizar em instantes.'
          : !resumo.total ? 'Nenhum pacote verificado para esta empresa.' : (
          <>
            <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {[
                ['Mensagens no índice', numero(resumo.total)],
                ['Antes da compactação', tamanho(resumo.raw)],
                ['Pacotes GZIP', tamanho(resumo.gzip)],
                [taxa >= 0 ? 'Redução do pacote' : 'Aumento do pacote', numero(Math.round(Math.abs(taxa) * 10) / 10) + '%'],
              ].map(([nome, valor]) => (
                <div key={nome}><dt className="text-xs text-slate-500">{nome}</dt>
                  <dd className="mt-1 text-xl font-semibold tabular-nums text-slate-900">{valor}</dd></div>
              ))}
            </dl>
            <p className="mt-4">{numero(resumo.archived)} arquivadas · {numero(resumo.copied)} apenas copiadas · {numero(resumo.restored)} restauradas · {numero(resumo.pending)} em transição</p>
            <p className="mt-1 text-xs text-slate-600">{numero(resumo.batches)} pacotes. Última verificação registrada em {new Date(resumo.latest).toLocaleString('pt-BR')}.</p>
            <p className="mt-2 text-xs text-slate-600">A comparação inclui XMLs e metadados de toda a empresa, sem os filtros da lista. Cópias mantêm os originais e ocupam espaço adicional. A taxa não mede espaço liberado no banco.</p>
          </>
        )}
      </div>
    </section>
  )
}
