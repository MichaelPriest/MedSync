import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Loader2, Network, RefreshCw, ShieldCheck } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'

const inputClass = 'w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100'

const invokeOrizon = async (payload) => {
  const { data, error } = await supabase.functions.invoke('integracao-orizon', { body: payload })
  if (error) throw error
  if (!data?.success) throw new Error(data?.error || 'Falha na configuração Orizon.')
  return data.data
}

export default function OrizonProviderPanel({ convenioId, onApplied, onProviderChange }) {
  const [loading, setLoading] = useState(false)
  const [applying, setApplying] = useState(false)
  const [provider, setProvider] = useState(null)
  const [version, setVersion] = useState('4.03.00')
  const [environment, setEnvironment] = useState('HOMOLOG')
  const [documentsEnabled, setDocumentsEnabled] = useState(false)
  const [feedback, setFeedback] = useState(null)

  const publishProvider = (data) => {
    setProvider(data)
    onProviderChange?.(data?.integration_provider === 'ORIZON' ? data : null)
  }

  const load = async () => {
    if (!convenioId) return
    setLoading(true)
    setFeedback(null)
    try {
      const data = await invokeOrizon({ acao: 'obter_provider', convenio_id: convenioId })
      publishProvider(data)
      setVersion(data?.versao_padrao === '4.02.00' ? '4.02.00' : '4.03.00')
      setEnvironment(data?.integration_environment === 'PRODUCTION' ? 'PRODUCTION' : 'HOMOLOG')
      setDocumentsEnabled(Boolean(data?.orizon_documentos_enabled))
    } catch (error) {
      const message = String(error?.message || '')
      if (/não está configurado|não configurada|404|409/i.test(message)) {
        publishProvider(null)
      } else {
        setFeedback({ type: 'error', message: message || 'Não foi possível identificar o provider deste convênio.' })
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [convenioId])

  const apply = async () => {
    if (!convenioId) return
    setApplying(true)
    setFeedback(null)
    try {
      const data = await invokeOrizon({
        acao: 'aplicar_preset',
        convenio_id: convenioId,
        versao_padrao: version,
        ambiente: environment,
        documentos_enabled: documentsEnabled,
      })
      publishProvider(data)
      setFeedback({ type: 'success', message: `Preset Orizon ${version} aplicado em ${environment === 'HOMOLOG' ? 'homologação' : 'produção'}.` })
      await onApplied?.()
    } catch (error) {
      setFeedback({ type: 'error', message: error?.message || 'Não foi possível aplicar o preset Orizon.' })
    } finally {
      setApplying(false)
    }
  }

  const capabilities = useMemo(() => provider?.capabilities || {}, [provider])
  const active = provider?.integration_provider === 'ORIZON'

  return (
    <section className={`rounded-2xl border p-5 shadow-sm ${active ? 'border-blue-200 bg-blue-50/40' : 'border-gray-200 bg-white'}`}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          <div className={`rounded-xl p-2.5 ${active ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600'}`}><Network className="h-5 w-5" /></div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold text-gray-900">Canal de integração Orizon / Fature</h2>
              {active && <span className="rounded-full bg-blue-100 px-2 py-1 text-[11px] font-semibold text-blue-700">ATIVO</span>}
            </div>
            <p className="mt-1 max-w-3xl text-sm text-gray-600">Use este provider quando a operadora transmitir TISS pelo Fature/Orizon. Os endpoints 4.02 e 4.03 são preenchidos automaticamente para evitar mistura de versões.</p>
          </div>
        </div>
        <button type="button" onClick={load} disabled={loading || applying} className="inline-flex items-center justify-center gap-2 rounded-xl border bg-white px-3 py-2 text-sm font-medium text-gray-700 disabled:opacity-50">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Atualizar
        </button>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-3">
        <label className="space-y-1.5"><span className="text-sm font-medium text-gray-700">Versão Orizon</span><select className={inputClass} value={version} onChange={(event) => setVersion(event.target.value)}><option value="4.03.00">TISS 4.03.00</option><option value="4.02.00">TISS 4.02.00</option></select></label>
        <label className="space-y-1.5"><span className="text-sm font-medium text-gray-700">Ambiente</span><select className={inputClass} value={environment} onChange={(event) => setEnvironment(event.target.value)}><option value="HOMOLOG">Homologação</option><option value="PRODUCTION">Produção</option></select></label>
        <label className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm"><input type="checkbox" checked={documentsEnabled} onChange={(event) => setDocumentsEnabled(event.target.checked)} /><span><span className="block font-medium text-gray-800">Envio de documentos</span><span className="block text-xs text-gray-500">Marque somente se a operadora disponibiliza este serviço via Orizon.</span></span></label>
      </div>

      <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-2 rounded-xl bg-white p-3 text-xs text-gray-600">
          <ShieldCheck className="mt-0.5 h-4 w-4 flex-none text-emerald-600" />
          <span>Login e Chave de Transmissão são enviados no cabeçalho TISS; a chave é convertida para MD5 no servidor. Certificado digital permanece disponível como alternativa.</span>
        </div>
        <button type="button" onClick={apply} disabled={applying || loading} className="inline-flex min-w-[190px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">
          {applying ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Aplicar preset Orizon
        </button>
      </div>

      {active && <div className="mt-4 flex flex-wrap gap-2 text-xs">{Object.entries(capabilities).map(([key, enabled]) => <span key={key} className={`rounded-lg px-2 py-1 ${enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>{key.replaceAll('_', ' ')}: {enabled ? 'sim' : 'não'}</span>)}</div>}

      {version === '4.03.00' && documentsEnabled && <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800"><AlertTriangle className="mt-0.5 h-4 w-4 flex-none" /><span>Na versão 4.03, o envio de documentos exige XMLDSIG/XAdES com certificado ICP-Brasil. O MedSync mantém a transmissão bloqueada até o assinador ser validado em homologação.</span></div>}
      {feedback && <div className={`mt-4 rounded-xl border p-3 text-sm ${feedback.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>{feedback.message}</div>}
    </section>
  )
}
