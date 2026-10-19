import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Loader2, SearchCheck, ShieldCheck } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { explainTissWebserviceError, formatTissTechnicalDetail } from '../../lib/tissWebserviceErrors'

const dinheiro = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const extrairErroInvoke = async (error) => {
  let technical = String(error?.message || 'Não foi possível consultar o WebService desta operadora.').trim()
  let status = Number(error?.status || error?.context?.status || 0) || null
  const context = error?.context

  if (context && typeof context.clone === 'function') {
    try {
      const response = context.clone()
      status = Number(response.status || status || 0) || null
      const body = await response.json()
      const backendMessage = String(body?.error || body?.message || '').trim()
      if (backendMessage) technical = backendMessage
    } catch {
      // O catálogo abaixo ainda traduz a mensagem técnica original do SDK.
    }
  }

  return explainTissWebserviceError(technical, status)
}

export default function ConciliacaoWebserviceAssist({
  convenioId,
  unidadeId,
  preNota,
  protocolo,
  onApply,
}) {
  const [loading, setLoading] = useState(false)
  const [applying, setApplying] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [applyFeedback, setApplyFeedback] = useState(null)

  const ready = useMemo(() => Boolean(
    String(convenioId || '').trim() &&
    String(unidadeId || '').trim() &&
    String(preNota || '').trim() &&
    String(protocolo || '').trim()
  ), [convenioId, unidadeId, preNota, protocolo])

  useEffect(() => {
    setResult(null)
    setError(null)
    setApplyFeedback(null)
  }, [convenioId, unidadeId, preNota, protocolo])

  const consultar = async () => {
    if (!ready || loading) return
    setLoading(true)
    setResult(null)
    setError(null)
    setApplyFeedback(null)
    try {
      const { data, error: invokeError } = await supabase.functions.invoke('tiss-conciliation-prefill', {
        body: {
          convenio_id: convenioId,
          unidade_id: unidadeId,
          numero_lote: preNota,
          numero_protocolo: protocolo,
        },
      })
      if (invokeError) throw invokeError
      if (data?.success === false) throw new Error(data.error || 'A operadora recusou a consulta.')
      const payload = data?.data ?? data
      setResult(payload)
    } catch (requestError) {
      const details = await extrairErroInvoke(requestError)
      setError({
        title: details.title,
        message: details.message,
        technical: formatTissTechnicalDetail(details),
      })
    } finally {
      setLoading(false)
    }
  }

  const loteConfere = result?.correspondencia?.lote
  const protocoloConfere = result?.correspondencia?.protocolo
  const guias = Array.isArray(result?.guias) ? result.guias : []
  const analise = result?.analise_conta
  const canApply = Boolean(
    result?.encontrado &&
    protocoloConfere === true &&
    loteConfere === true
  )
  const retornoIncompleto = Boolean(result && !canApply && loteConfere !== false && protocoloConfere !== false)

  const aplicarResultado = async () => {
    if (!canApply || applying || !result) return
    setApplying(true)
    setApplyFeedback(null)

    try {
      if (guias.length > 0) {
        const { data: stagedData, error: stagedError } = await supabase.rpc('stage_tiss_prefill_guides', {
          p_convenio_id: convenioId,
          p_unidade_id: unidadeId,
          p_numero_lote: result.numero_lote || preNota,
          p_protocolo: result.protocolo || protocolo,
          p_guias: guias,
          p_numero_demonstrativo: analise?.numero_demonstrativo || null,
          p_registro_ans: result.registro_ans || null,
          p_codigo_prestador_operadora: result.codigo_prestador_operadora || null,
        })
        if (stagedError) throw stagedError

        const stageInfo = Array.isArray(stagedData) ? stagedData[0] : stagedData
        const imported = Number(stageInfo?.imported || 0)
        const staged = Number(stageInfo?.staged || guias.length)
        setApplyFeedback({
          type: 'success',
          message: imported > 0
            ? `${imported} guia(s) foram importadas na conciliação já existente. Nenhum pagamento ou glosa foi materializado.`
            : `${staged} guia(s) ficaram preparadas para serem vinculadas automaticamente quando a conciliação for salva.`,
        })
      } else if (Number(result.quantidade_guias || 0) > 0) {
        setApplyFeedback({
          type: 'warning',
          message: `A operadora informou ${Number(result.quantidade_guias || 0)} conta(s), mas não devolveu identificadores individuais de guia. Nenhuma guia será inventada pelo MedSync.`,
        })
      }

      onApply?.(result)
    } catch (applyError) {
      setApplyFeedback({
        type: 'error',
        message: `Os dados foram consultados, mas as guias não puderam ser preparadas para importação: ${String(applyError?.message || 'erro desconhecido')}`,
      })
    } finally {
      setApplying(false)
    }
  }

  return (
    <section className="rounded-2xl border border-sky-200 bg-sky-50/50 p-4 sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-sky-100 p-2.5 text-sky-700"><SearchCheck className="h-5 w-5" /></div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-semibold text-gray-900">Conferir no WebService antes de cadastrar</h3>
              <span className="rounded-full bg-emerald-100 px-2 py-1 text-[11px] font-semibold text-emerald-700">SOMENTE LEITURA</span>
            </div>
            <p className="mt-1 max-w-3xl text-sm text-gray-600">
              O MedSync consulta primeiro o status do protocolo e, quando disponível, solicita também o demonstrativo de análise de conta para trazer lote, guias e valores informados sem cadastrar ou alterar dados financeiros.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={consultar}
          disabled={!ready || loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <SearchCheck className="h-4 w-4" />}
          {loading ? 'Consultando...' : 'Consultar WebService'}
        </button>
      </div>

      {!ready && (
        <div className="mt-4 rounded-xl border border-gray-200 bg-white p-3 text-sm text-gray-600">
          Preencha <strong>unidade, convênio, pré-nota e protocolo</strong> para habilitar a consulta.
        </div>
      )}

      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-none" />
          <div>
            <p><strong>{error.title}:</strong> {error.message} Você ainda pode seguir com o cadastro manual.</p>
            {error.technical && (
              <p className="mt-1 text-xs text-amber-800"><strong>Detalhe técnico:</strong> {error.technical}</p>
            )}
          </div>
        </div>
      )}

      {result && (
        <div className="mt-4 space-y-3">
          <div className="grid gap-3 rounded-xl border border-sky-200 bg-white p-4 text-sm sm:grid-cols-2 xl:grid-cols-4">
            <div><p className="text-xs uppercase tracking-wide text-gray-500">Protocolo retornado</p><p className="mt-1 font-semibold text-gray-900">{result.protocolo || '—'}</p></div>
            <div><p className="text-xs uppercase tracking-wide text-gray-500">Lote / pré-nota retornado</p><p className="mt-1 font-semibold text-gray-900">{result.numero_lote || '—'}</p></div>
            <div><p className="text-xs uppercase tracking-wide text-gray-500">Situação TISS</p><p className="mt-1 font-semibold text-gray-900">{result.status_label || '—'}{result.status_protocolo ? ` (${result.status_protocolo})` : ''}</p></div>
            <div><p className="text-xs uppercase tracking-wide text-gray-500">Canal técnico</p><p className="mt-1 font-semibold text-gray-900">{result.provider_tecnico || 'DIRECT'}</p></div>
            <div><p className="text-xs uppercase tracking-wide text-gray-500">Código do prestador</p><p className="mt-1 font-semibold text-gray-900">{result.codigo_prestador_operadora || '—'}</p></div>
            <div><p className="text-xs uppercase tracking-wide text-gray-500">Data do protocolo</p><p className="mt-1 font-medium text-gray-900">{result.data_protocolo || '—'}</p></div>
            <div><p className="text-xs uppercase tracking-wide text-gray-500">Guias encontradas</p><p className="mt-1 font-medium text-gray-900">{Number(result.quantidade_guias || 0)}</p></div>
            <div><p className="text-xs uppercase tracking-wide text-gray-500">Valor informado/apresentado</p><p className="mt-1 font-medium text-gray-900">{result.valor_apresentado ? dinheiro(result.valor_apresentado) : '—'}</p></div>
            <div><p className="text-xs uppercase tracking-wide text-gray-500">TISS / HTTP status</p><p className="mt-1 font-medium text-gray-900">{result.versao_tiss || '—'} · HTTP {result.http_status ?? '—'}</p></div>
            <div><p className="text-xs uppercase tracking-wide text-gray-500">Origem dos detalhes</p><p className="mt-1 font-medium text-gray-900">{analise?.disponivel ? 'Demonstrativo de análise' : 'Status do protocolo'}</p></div>
          </div>

          {analise?.disponivel && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-indigo-950">Demonstrativo de análise de conta</p>
                  <p className="text-xs text-indigo-800">Valores de análise; não representam pagamento recebido.</p>
                </div>
                {analise.numero_demonstrativo && <span className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-indigo-800">Nº {analise.numero_demonstrativo}</span>}
              </div>
              <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <div><p className="text-xs uppercase tracking-wide text-indigo-700">Informado</p><p className="mt-1 font-semibold text-gray-900">{analise.valor_informado ? dinheiro(analise.valor_informado) : '—'}</p></div>
                <div><p className="text-xs uppercase tracking-wide text-indigo-700">Processado</p><p className="mt-1 font-semibold text-gray-900">{analise.valor_processado ? dinheiro(analise.valor_processado) : '—'}</p></div>
                <div><p className="text-xs uppercase tracking-wide text-indigo-700">Liberado na análise</p><p className="mt-1 font-semibold text-gray-900">{analise.valor_liberado ? dinheiro(analise.valor_liberado) : '—'}</p></div>
                <div><p className="text-xs uppercase tracking-wide text-indigo-700">Glosa na análise</p><p className="mt-1 font-semibold text-gray-900">{analise.valor_glosa ? dinheiro(analise.valor_glosa) : '—'}</p></div>
              </div>
            </div>
          )}

          {analise?.consultada && !analise?.disponivel && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 flex-none" />
              <div>
                <p><strong>Status encontrado, mas os detalhes de análise não vieram nesta chamada.</strong></p>
                {(analise.situacao || analise.erro) && <p className="mt-1 text-xs">{analise.situacao || analise.erro}</p>}
              </div>
            </div>
          )}

          {guias.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
              <div className="border-b border-gray-100 px-4 py-3">
                <p className="text-sm font-semibold text-gray-900">Guias retornadas ({guias.length})</p>
                <p className="text-xs text-gray-500">Dados sanitizados do demonstrativo de análise.</p>
              </div>
              <div className="divide-y divide-gray-100">
                {guias.slice(0, 20).map((guia, index) => (
                  <div key={`${guia.numero_guia_prestador || guia.numero_guia_operadora || 'guia'}-${index}`} className="grid gap-2 px-4 py-3 text-sm sm:grid-cols-2 lg:grid-cols-5">
                    <div><p className="text-xs text-gray-500">Guia prestador</p><p className="font-medium text-gray-900">{guia.numero_guia_prestador || '—'}</p></div>
                    <div><p className="text-xs text-gray-500">Guia operadora</p><p className="font-medium text-gray-900">{guia.numero_guia_operadora || '—'}</p></div>
                    <div><p className="text-xs text-gray-500">Informado</p><p className="font-medium text-gray-900">{guia.valor_informado ? dinheiro(guia.valor_informado) : '—'}</p></div>
                    <div><p className="text-xs text-gray-500">Processado</p><p className="font-medium text-gray-900">{guia.valor_processado ? dinheiro(guia.valor_processado) : '—'}</p></div>
                    <div><p className="text-xs text-gray-500">Glosa análise</p><p className="font-medium text-gray-900">{guia.valor_glosa ? dinheiro(guia.valor_glosa) : '—'}</p></div>
                  </div>
                ))}
              </div>
              {guias.length > 20 && <p className="border-t border-gray-100 px-4 py-2 text-xs text-gray-500">Exibindo as primeiras 20 de {guias.length} guias.</p>}
            </div>
          )}

          {(loteConfere === false || protocoloConfere === false) && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 flex-none" />
              <span>O retorno não corresponde integralmente ao protocolo/pré-nota informados. O preenchimento automático foi bloqueado para evitar vincular outro lote.</span>
            </div>
          )}

          {retornoIncompleto && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 flex-none" />
              <span>A operadora respondeu, mas não devolveu protocolo e lote suficientes para confirmar a identidade da cobrança. O retorno pode ser consultado, porém o preenchimento automático permanece bloqueado.</span>
            </div>
          )}

          {applyFeedback && (
            <div className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${
              applyFeedback.type === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-900'
                : applyFeedback.type === 'warning'
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-950'
            }`}>
              {applyFeedback.type === 'success'
                ? <CheckCircle2 className="mt-0.5 h-4 w-4 flex-none" />
                : <AlertTriangle className="mt-0.5 h-4 w-4 flex-none" />}
              <span>{applyFeedback.message}</span>
            </div>
          )}

          <div className="flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2 text-sm text-emerald-950">
              <ShieldCheck className="mt-0.5 h-4 w-4 flex-none" />
              <span><strong>Proteção financeira:</strong> status e demonstrativo de análise não comprovam pagamento. A consulta não altera valor pago ou glosa; ao usar os dados, somente as identidades das guias e o valor informado podem ser preparados para a conciliação.</span>
            </div>
            <button
              type="button"
              onClick={aplicarResultado}
              disabled={!canApply || applying}
              className="inline-flex flex-none items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {applying ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              {applying ? 'Preparando guias...' : 'Usar dados do WebService'}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
