import { swalConfirmText } from '../../lib/swal'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, Ban, Clipboard, Clock3, Download, ExternalLink, Hash, Link2, Loader2, PlayCircle, RefreshCw, Server } from 'lucide-react'
import { HistoricoGuiasIcon as History } from '../../components/layout/MedSyncCoreIcons'
import { RetornoTissIcon as FileCode2, GuiaAutorizadaIcon as ShieldCheck, RetornoTissIcon } from '../../components/layout/MedSyncTissIcons'
import { useTenant } from '../../contexts/TenantContext'
import { notify } from '../../lib/notify'
import {
  abrirXmlMensagemTiss,
  baixarXmlMensagemTiss,
  ignorarMensagemTiss,
  obterMensagemTiss,
  processarMensagemTiss,
  reativarEProcessarMensagemTiss,
  TISS_STATUS_LABELS,
  TISS_TIPO_LABELS,
} from '../../services/tissMensagensService'
import { obterLeituraHumanaTiss, TISS_STATUS_HUMAN_LABELS, formatCurrencyTiss } from '../../utils/tissRetornoHumano'

const STATUS_STYLES = {
  pendente: 'border-amber-200 bg-amber-50 text-amber-800',
  processando: 'border-blue-200 bg-blue-50 text-blue-800',
  processado: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  ignorado: 'border-gray-200 bg-gray-100 text-gray-700',
  erro: 'border-red-200 bg-red-50 text-red-800',
}

const READING_STYLES = {
  success: 'border-emerald-200 bg-emerald-50 text-emerald-950',
  danger: 'border-red-200 bg-red-50 text-red-950',
  warning: 'border-amber-200 bg-amber-50 text-amber-950',
  info: 'border-blue-200 bg-blue-50 text-blue-950',
  neutral: 'border-gray-200 bg-gray-50 text-gray-900',
}

const formatDateTime = (value) => {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('pt-BR', { dateStyle: 'medium', timeStyle: 'medium' })
}

const Info = ({ label, value, mono = false, children }) => (
  <div>
    <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</dt>
    <dd className={`mt-1 break-words text-sm text-gray-900 ${mono ? 'font-mono text-xs' : ''}`}>{children || value || '—'}</dd>
  </div>
)

const Section = ({ title, icon: Icon, children, action }) => (
  <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
    <div className="mb-5 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2"><Icon className="h-5 w-5 text-blue-600" /><h2 className="font-semibold text-gray-900">{title}</h2></div>
      {action}
    </div>
    {children}
  </section>
)

export default function DetalheRetornoTiss() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const arquivo = searchParams.get('arquivo') === '1'
  const navigate = useNavigate()
  const { tenantAtual } = useTenant()
  const [mensagem, setMensagem] = useState(null)
  const [xml, setXml] = useState(null)
  const exibindoXml = xml && xml.id === id && xml.tenant === tenantAtual?.id && xml.arquivo === arquivo && xml.hash === mensagem?.hash_sha256
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState('')

  const carregar = async () => {
    if (!tenantAtual?.id || !id) return
    setXml(null)
    setLoading(true)
    try {
      setMensagem(await obterMensagemTiss(id, tenantAtual.id, { arquivo }))
    } catch (error) {
      console.error('Erro ao carregar retorno TISS:', error)
      notify.error(error?.message || 'Não foi possível carregar o retorno TISS.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantAtual?.id, id, arquivo])

  const metadata = mensagem?.metadata && typeof mensagem.metadata === 'object' ? mensagem.metadata : {}
  const leitura = useMemo(() => obterLeituraHumanaTiss(mensagem || {}), [mensagem])
  const metadataEntries = useMemo(
    () => Object.entries(metadata).filter(([, value]) => value !== null && value !== undefined && value !== ''),
    [metadata],
  )

  const copiar = async (value, label) => {
    if (!value) return
    await navigator.clipboard.writeText(String(value))
    notify.success(`${label} copiado.`)
  }

  const abrirXml = async () => {
    try {
      setActionLoading('abrir')
      const { bytes, origem } = await abrirXmlMensagemTiss(mensagem)
      setXml({ id: mensagem.id, tenant: mensagem.tenant_id, arquivo, hash: mensagem.hash_sha256,
        origem, texto: new TextDecoder().decode(bytes) })
    } catch (error) {
      notify.error(error?.message || 'Não foi possível abrir o XML.')
    } finally {
      setActionLoading('')
    }
  }

  const baixarXml = async () => {
    try {
      setActionLoading('baixar')
      await baixarXmlMensagemTiss(mensagem)
    } catch (error) {
      notify.error(error?.message || 'Não foi possível baixar o XML.')
    } finally {
      setActionLoading('')
    }
  }

  const processar = async () => {
    if (mensagem?.arquivo_historico) return
    if (!await swalConfirmText('Processar este retorno TISS agora? O motor só aplicará valores quando encontrar uma vinculação única e válida.')) return
    try {
      setActionLoading('processar')
      await processarMensagemTiss({ mensagemId: mensagem.id })
      notify.success('Solicitação finalizada. Confira a situação atual abaixo.')
      await carregar()
    } catch (error) {
      notify.error(error?.message || 'Não foi possível processar o retorno TISS.')
      await carregar()
    } finally {
      setActionLoading('')
    }
  }

  const reativarEProcessar = async () => {
    if (mensagem?.arquivo_historico) return
    if (!await swalConfirmText('Reativar esta mensagem ignorada e processá-la agora? O XML original será preservado.')) return
    try {
      setActionLoading('reativar')
      await reativarEProcessarMensagemTiss({ mensagemId: mensagem.id, convenioId: mensagem.convenio_id })
      notify.success('Mensagem reativada. Confira o resultado abaixo.')
      await carregar()
    } catch (error) {
      notify.error(error?.message || 'Não foi possível reativar e processar a mensagem.')
      await carregar()
    } finally {
      setActionLoading('')
    }
  }

  const ignorar = async () => {
    if (mensagem?.arquivo_historico) return
    if (!await swalConfirmText('Marcar esta mensagem como ignorada? O XML continuará preservado para auditoria.')) return
    try {
      setActionLoading('ignorar')
      await ignorarMensagemTiss({ mensagemId: mensagem.id, convenioId: mensagem.convenio_id })
      notify.success('Mensagem marcada como ignorada.')
      await carregar()
    } catch (error) {
      notify.error(error?.message || 'Não foi possível ignorar a mensagem.')
    } finally {
      setActionLoading('')
    }
  }

  if (loading) {
    return <div className="flex min-h-[480px] items-center justify-center"><div className="flex items-center gap-3 text-gray-600"><Loader2 className="h-5 w-5 animate-spin text-blue-600" />Carregando retorno TISS...</div></div>
  }

  if (!mensagem) {
    return (
      <div className="flex min-h-[480px] flex-col items-center justify-center p-6 text-center">
        <AlertTriangle className="h-10 w-10 text-amber-500" />
        <h1 className="mt-4 text-lg font-semibold text-gray-900">Retorno TISS não encontrado</h1>
        <button type="button" onClick={() => navigate('/integracoes/tiss/retornos')} className="mt-4 rounded-xl bg-gray-900 px-4 py-2 text-sm font-medium text-white">Voltar à caixa de retornos</button>
      </div>
    )
  }

  const statusStyle = STATUS_STYLES[mensagem.status_processamento] || STATUS_STYLES.ignorado
  const podeProcessar = !mensagem.arquivo_historico && ['pendente', 'erro'].includes(mensagem.status_processamento)

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div>
          <Link to="/integracoes/tiss/retornos" className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-gray-900"><ArrowLeft className="h-4 w-4" />Caixa de Retornos TISS</Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2"><RetornoTissIcon className="h-7 w-7 shrink-0 text-blue-700"/>{leitura.title}</h1>
            <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${statusStyle}`}>{TISS_STATUS_HUMAN_LABELS[mensagem.status_processamento] || TISS_STATUS_LABELS[mensagem.status_processamento] || mensagem.status_processamento}</span>
          </div>
          <p className="mt-2 text-sm text-gray-500">{TISS_TIPO_LABELS[mensagem.tipo_mensagem] || mensagem.tipo_mensagem} · Recebido em {formatDateTime(mensagem.recebido_em)}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {podeProcessar && <button type="button" onClick={processar} disabled={Boolean(actionLoading)} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">{actionLoading === 'processar' ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlayCircle className="h-4 w-4" />}Processar agora</button>}
          {!mensagem.arquivo_historico && mensagem.status_processamento === 'ignorado' && <button type="button" onClick={reativarEProcessar} disabled={Boolean(actionLoading)} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">{actionLoading === 'reativar' ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}Reativar e processar</button>}
          {podeProcessar && <button type="button" onClick={ignorar} disabled={Boolean(actionLoading)} className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50">{actionLoading === 'ignorar' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ban className="h-4 w-4" />}Ignorar</button>}
        </div>
      </div>

      {mensagem.arquivo_historico && <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">Arquivo histórico verificado. Consulta e download somente; nenhuma ação operacional é realizada nesta cópia. {mensagem.arquivo_estado === 'copiado' ? 'O original ainda está preservado na fila ativa.' : ''}</div>}
      <div className={`rounded-2xl border p-5 ${READING_STYLES[leitura.tone] || READING_STYLES.neutral}`}>
        <div className="flex items-start gap-3">
          {leitura.tone === 'success' ? <ShieldCheck className="mt-0.5 h-5 w-5 flex-none text-emerald-600" /> : <AlertTriangle className="mt-0.5 h-5 w-5 flex-none" />}
          <div className="min-w-0">
            <h2 className="font-semibold">{leitura.title}</h2>
            <p className="mt-1 text-sm leading-6">{leitura.summary}</p>
            <div className="mt-3 rounded-xl bg-white/70 p-3 text-sm"><strong>Próximo passo:</strong> {leitura.nextAction}</div>
            {leitura.effect && <p className="mt-2 text-xs font-semibold">Efeito financeiro: {leitura.effect}</p>}
          </div>
        </div>
      </div>

      <Section title="O que aconteceu com esta atualização?" icon={History}>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border p-4"><p className="text-sm font-semibold text-emerald-700">1. Resposta recebida</p><p className="mt-2 text-sm">{formatDateTime(mensagem.recebido_em)}</p></div>
          <div className="rounded-xl border p-4"><p className="text-sm font-semibold">2. Conferência do retorno</p><p className="mt-2 text-sm">{TISS_STATUS_HUMAN_LABELS[mensagem.status_processamento] || 'Situação não identificada'}</p></div>
          <div className="rounded-xl border p-4"><p className="text-sm font-semibold">3. Resultado na conciliação</p><p className="mt-2 text-sm">{leitura.effect || 'Sem confirmação de alteração financeira'}</p></div>
        </div>
        <p className="mt-3 text-sm text-gray-600">Receber uma resposta da operadora não significa que houve pagamento. Os valores só são atualizados quando o retorno permite confirmar a movimentação.</p>
      </Section>
      <Section title="Dados principais" icon={Link2}>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Info label="Operadora" value={mensagem.convenios?.nome || 'Não identificada'} />
          <Info label="Lote" value={mensagem.conciliacoes?.numero_lote || 'Ainda não vinculado'} />
          <Info label="Protocolo" value={mensagem.numero_protocolo || 'Não informado pela operadora'} />
          <Info label="Demonstrativo" value={mensagem.numero_demonstrativo || 'Não informado pela operadora'} />
        </dl>
        {mensagem.conciliacao_id && <Link to={`/conciliacao/detalhes/${mensagem.conciliacao_id}`} className="mt-4 inline-flex rounded-xl border px-3 py-2 text-sm text-blue-700">Conferir lote e valores</Link>}
      </Section>
      {mensagem.status_processamento === 'processado' && Array.isArray(metadata.aplicacao?.aplicacoes) && metadata.aplicacao.aplicacoes.length > 0 && (
        <Section title="Valores registrados nesta atualização" icon={History}>
          <p className="mb-4 text-sm text-gray-600">Valores informados pelo processamento deste retorno, não o saldo acumulado dos lotes. Campos não informados aparecem como indisponíveis.</p>
          <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b">{['Conciliação','Pagamento acrescentado','Glosa informada','Novos movimentos'].map(label => <th key={label} className="p-2">{label}</th>)}</tr></thead><tbody>
            {metadata.aplicacao.aplicacoes.map((item, index) => <tr key={index} className="border-b"><td className="p-2">{item.conciliacao_id ? <Link to={'/conciliacao/detalhes/' + item.conciliacao_id} className="text-blue-700 underline">{item.numero_lote || 'Conferir lote'}</Link> : item.numero_lote || 'Não informado'}</td><td className="p-2">{item.valor_pago_adicionado == null ? 'Não informado' : formatCurrencyTiss(item.valor_pago_adicionado)}</td><td className="p-2">{item.valor_glosa_retorno == null ? 'Não informado' : formatCurrencyTiss(item.valor_glosa_retorno)}</td><td className="p-2">{item.movimentos_novos ?? 'Não informado'}</td></tr>)}
          </tbody></table></div>
        </Section>
      )}
      <section className="min-w-0 rounded-2xl border border-gray-200 bg-white p-5" aria-label="XML do retorno">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-slate-900">XML do retorno</h2>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={exibindoXml ? () => setXml(null) : abrirXml}
              aria-expanded={Boolean(exibindoXml)} disabled={Boolean(actionLoading)}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
              {actionLoading === 'abrir' ? 'Verificando XML…' : exibindoXml ? 'Fechar XML' : 'Abrir XML'}
            </button>
            <button type="button" onClick={baixarXml} disabled={Boolean(actionLoading)} className="rounded-xl border px-4 py-2 text-sm">
              {actionLoading === 'baixar' ? 'Baixando…' : 'Baixar XML original'}
            </button>
          </div>
        </div>
        {exibindoXml && <>
          <p role="status" className="my-3 text-xs font-medium text-emerald-800">
            SHA-256 conferido · {xml.origem === 'original' ? 'Arquivo individual' : xml.origem === 'backup' ? 'Cópia de segurança GZIP' : 'Leitura do pacote GZIP'}
          </p>
          <pre tabIndex={0} aria-label="Conteúdo do XML" className="max-h-96 overflow-auto whitespace-pre-wrap break-all rounded-xl bg-slate-950 p-4 font-mono text-xs leading-5 text-slate-100">{xml.texto}</pre>
        </>}
      </section>
      <details className="rounded-2xl border border-gray-200 bg-white p-5">
        <summary className="cursor-pointer font-semibold text-gray-700">Informações técnicas (suporte)</summary>
        {leitura.technicalDetail && <p className="my-4 whitespace-pre-wrap break-words font-mono text-xs">{leitura.technicalDetail}</p>}
        <div className="mt-4">
      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-6">
          <Section title="Identificação da mensagem" icon={FileCode2}>
            <dl className="grid gap-5 sm:grid-cols-2">
              <Info label="Tipo" value={TISS_TIPO_LABELS[mensagem.tipo_mensagem] || mensagem.tipo_mensagem} />
              <Info label="Versão TISS" value={mensagem.versao_tiss} />
              <Info label="Número do protocolo" value={mensagem.numero_protocolo} />
              <Info label="Número do demonstrativo" value={mensagem.numero_demonstrativo} />
              <Info label="Origem" value={mensagem.origem === 'webservice' ? 'Webservice da operadora' : mensagem.origem} />
              <Info label="ID interno" value={mensagem.id} mono />
            </dl>
          </Section>

          <Section title="Operadora e conciliação" icon={Link2}>
            <dl className="grid gap-5 sm:grid-cols-2">
              <Info label="Operadora" value={mensagem.convenios?.nome} />
              <Info label="Registro ANS" value={mensagem.convenios?.registro_ans || mensagem.convenios?.codigo_ans} />
              <Info label="Lote / GRD" value={mensagem.conciliacoes?.numero_lote || 'Não vinculada'} />
              <Info label="Status da conciliação" value={mensagem.conciliacoes?.status || '—'} />
            </dl>
            {mensagem.conciliacao_id && <Link to={`/conciliacao/detalhes/${mensagem.conciliacao_id}`} className="mt-5 inline-flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"><ExternalLink className="h-4 w-4" />Abrir conciliação vinculada</Link>}
          </Section>

          <Section title="Integridade e arquivo original" icon={ShieldCheck}>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 h-5 w-5 flex-none" /><div><p className="font-semibold">XML original preservado</p><p className="mt-1 text-xs text-emerald-800">O arquivo é privado e o hash SHA-256 identifica exatamente o conteúdo recebido, impedindo que a mesma resposta seja processada como nova mensagem.</p></div></div>
            </div>
            <dl className="mt-5 space-y-5">
              <Info label="SHA-256" mono><div className="flex items-start gap-2"><span className="break-all">{mensagem.hash_sha256}</span><button type="button" onClick={() => copiar(mensagem.hash_sha256, 'Hash')} className="flex-none rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700" title="Copiar hash"><Clipboard className="h-4 w-4" /></button></div></Info>
              <Info label="Storage path" mono value={mensagem.storage_path} />
            </dl>
          </Section>
        </div>

        <div className="space-y-6">
          <Section title="Processamento" icon={History}>
            <dl className="space-y-5">
              <Info label="Status atual"><span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${statusStyle}`}>{TISS_STATUS_HUMAN_LABELS[mensagem.status_processamento] || TISS_STATUS_LABELS[mensagem.status_processamento] || mensagem.status_processamento}</span></Info>
              <Info label="Tentativas" value={String(mensagem.tentativas || 0)} />
              <Info label="Recebido em" value={formatDateTime(mensagem.recebido_em)} />
              <Info label="Processado em" value={formatDateTime(mensagem.processado_em)} />
              <Info label="Última atualização" value={formatDateTime(mensagem.updated_at)} />
            </dl>
          </Section>

          <Section title="Transporte webservice" icon={Server}>
            <dl className="space-y-5">
              <Info label="Endpoint" mono value={metadata.endpoint} />
              <Info label="HTTP recebido" value={metadata.http_status ? String(metadata.http_status) : '—'} />
              <Info label="Versão solicitada" value={metadata.versao_solicitada} />
              <Info label="Tipo esperado" value={metadata.tipo_esperado ? (TISS_TIPO_LABELS[metadata.tipo_esperado] || metadata.tipo_esperado) : '—'} />
              <Info label="ID do anexo" mono value={metadata.anexo_id} />
            </dl>
          </Section>

          {metadataEntries.length > 0 && (
            <Section title="Metadados técnicos" icon={Hash}>
              <dl className="space-y-4">
                {metadataEntries.map(([key, value]) => (
                  <Info key={key} label={key.replaceAll('_', ' ')} mono value={typeof value === 'object' ? JSON.stringify(value) : String(value)} />
                ))}
              </dl>
            </Section>
          )}

          <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-600">
            <div className="flex items-start gap-3"><Clock3 className="mt-0.5 h-5 w-5 flex-none text-gray-500" /><p>O processador só aplica pagamento, glosa ou retorno de recurso quando encontra uma vinculação única. Em caso de ambiguidade, a mensagem permanece auditável e vai para erro operacional sem alterar valores financeiros.</p></div>
          </div>
        </div>
      </div>
        </div>
      </details>
    </div>
  )
}
