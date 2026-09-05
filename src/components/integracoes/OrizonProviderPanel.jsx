import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Loader2, Network, Plus, RefreshCw, Save, Server, ShieldCheck, Trash2 } from 'lucide-react'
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
  const [switching, setSwitching] = useState(false)
  const [savingCodes, setSavingCodes] = useState(false)
  const [provider, setProvider] = useState(null)
  const [mode, setMode] = useState('DIRECT')
  const [version, setVersion] = useState('4.03.00')
  const [environment, setEnvironment] = useState('HOMOLOG')
  const [documentsEnabled, setDocumentsEnabled] = useState(false)
  const [providerCodes, setProviderCodes] = useState([])
  const [feedback, setFeedback] = useState(null)

  const publishProvider = (data) => {
    const isOrizon = data?.integration_provider === 'ORIZON'
    setProvider(isOrizon ? data : null)
    setMode(isOrizon ? 'ORIZON' : 'DIRECT')
    setProviderCodes(isOrizon && Array.isArray(data?.prestador_codigos) ? data.prestador_codigos : [])
    onProviderChange?.(isOrizon ? data : null)
  }

  const load = async () => {
    publishProvider(null)
    setDocumentsEnabled(false)
    setFeedback(null)
    if (!convenioId) return
    setLoading(true)
    try {
      const data = await invokeOrizon({ acao: 'obter_provider', convenio_id: convenioId })
      publishProvider(data)
      setVersion(data?.versao_padrao === '4.02.00' ? '4.02.00' : '4.03.00')
      setEnvironment(data?.integration_environment === 'PRODUCTION' ? 'PRODUCTION' : 'HOMOLOG')
      setDocumentsEnabled(Boolean(data?.orizon_documentos_enabled))
    } catch (error) {
      const message = String(error?.message || '')
      const status = Number(error?.status || error?.context?.status || error?.cause?.status || 0)
      const { data: directConfig } = await supabase
        .from('convenios_integracao')
        .select('integration_provider')
        .eq('convenio_id', convenioId)
        .maybeSingle()
      const isDirect = String(directConfig?.integration_provider || '').toUpperCase() === 'DIRECT'
      if (!isDirect && status !== 409 && !/não está configurado|não configurada|404|409/i.test(message)) {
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

  const useDirect = async () => {
    if (!convenioId) return
    if (provider?.integration_provider !== 'ORIZON') {
      setMode('DIRECT')
      return
    }
    setSwitching(true)
    setFeedback(null)
    try {
      await invokeOrizon({ acao: 'usar_integracao_direta', convenio_id: convenioId })
      publishProvider(null)
      setDocumentsEnabled(false)
      setFeedback({ type: 'success', message: 'Integração direta selecionada. Preencha os endpoints próprios da operadora e salve a configuração TISS.' })
      await onApplied?.()
    } catch (error) {
      setFeedback({ type: 'error', message: error?.message || 'Não foi possível retornar para a integração direta.' })
    } finally {
      setSwitching(false)
    }
  }

  const addProviderCode = () => setProviderCodes((current) => [
    ...current,
    { codigo: '', escopo: '', descricao: '', ativo: true },
  ])

  const updateProviderCode = (index, field, value) => setProviderCodes((current) => current.map((item, itemIndex) => (
    itemIndex === index ? { ...item, [field]: field === 'escopo' ? String(value).toUpperCase() : value } : item
  )))

  const removeProviderCode = (index) => setProviderCodes((current) => current.filter((_, itemIndex) => itemIndex !== index))

  const saveProviderCodes = async () => {
    if (!convenioId || !active) return
    setSavingCodes(true)
    setFeedback(null)
    try {
      const data = await invokeOrizon({
        acao: 'salvar_prestador_codigos',
        convenio_id: convenioId,
        prestador_codigos: providerCodes,
      })
      publishProvider(data)
      setFeedback({ type: 'success', message: 'Códigos do prestador atualizados. O MedSync priorizará o código já gravado na guia/conciliação e usará o escopo como fallback.' })
      await onApplied?.()
    } catch (error) {
      setFeedback({ type: 'error', message: error?.message || 'Não foi possível salvar os códigos do prestador.' })
    } finally {
      setSavingCodes(false)
    }
  }

  const capabilities = useMemo(() => provider?.capabilities || {}, [provider])
  const active = provider?.integration_provider === 'ORIZON'
  const busy = loading || applying || switching || savingCodes

  return (
    <section className={`rounded-2xl border p-5 shadow-sm ${active ? 'border-blue-200 bg-blue-50/40' : 'border-gray-200 bg-white'}`}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          <div className={`rounded-xl p-2.5 ${active ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600'}`}><Network className="h-5 w-5" /></div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold text-gray-900">Canal de integração TISS</h2>
              <span className={`rounded-full px-2 py-1 text-[11px] font-semibold ${active ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-700'}`}>{active ? 'ORIZON / FATURE' : 'DIRETA'}</span>
            </div>
            <p className="mt-1 max-w-3xl text-sm text-gray-600">Escolha se este convênio usa o webservice próprio da operadora ou a plataforma Fature/Orizon.</p>
          </div>
        </div>
        <button type="button" onClick={load} disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-xl border bg-white px-3 py-2 text-sm font-medium text-gray-700 disabled:opacity-50">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Atualizar
        </button>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2">
        <button
          type="button"
          onClick={useDirect}
          disabled={busy}
          className={`flex items-start gap-3 rounded-xl border p-4 text-left transition disabled:opacity-50 ${mode === 'DIRECT' ? 'border-emerald-300 bg-emerald-50' : 'border-gray-200 bg-white hover:border-gray-300'}`}
        >
          <Server className={`mt-0.5 h-5 w-5 flex-none ${mode === 'DIRECT' ? 'text-emerald-700' : 'text-gray-500'}`} />
          <span><span className="block text-sm font-semibold text-gray-900">Integração direta com operadora</span><span className="mt-1 block text-xs text-gray-600">Use endpoints, autenticação e certificado fornecidos diretamente pela operadora.</span></span>
        </button>
        <button
          type="button"
          onClick={() => setMode('ORIZON')}
          disabled={busy}
          className={`flex items-start gap-3 rounded-xl border p-4 text-left transition disabled:opacity-50 ${mode === 'ORIZON' ? 'border-blue-300 bg-blue-50' : 'border-gray-200 bg-white hover:border-gray-300'}`}
        >
          <Network className={`mt-0.5 h-5 w-5 flex-none ${mode === 'ORIZON' ? 'text-blue-700' : 'text-gray-500'}`} />
          <span><span className="block text-sm font-semibold text-gray-900">Orizon / Fature</span><span className="mt-1 block text-xs text-gray-600">Aplica presets oficiais de homologação/produção e autenticação no cabeçalho TISS.</span></span>
        </button>
      </div>

      {mode === 'DIRECT' && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-gray-200 bg-gray-50 p-3 text-xs text-gray-600">
          <ShieldCheck className="mt-0.5 h-4 w-4 flex-none text-emerald-600" />
          <span>Configure os endpoints próprios da operadora no formulário abaixo. Ao sair do Orizon, os endpoints do preset são removidos para evitar envio acidental ao canal errado; credenciais, certificado e identidades de prestador permanecem protegidos no servidor.</span>
        </div>
      )}

      {mode === 'ORIZON' && (
        <>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <label className="space-y-1.5"><span className="text-sm font-medium text-gray-700">Versão Orizon</span><select className={inputClass} value={version} onChange={(event) => setVersion(event.target.value)}><option value="4.03.00">TISS 4.03.00</option><option value="4.02.00">TISS 4.02.00</option></select></label>
            <label className="space-y-1.5"><span className="text-sm font-medium text-gray-700">Ambiente</span><select className={inputClass} value={environment} onChange={(event) => setEnvironment(event.target.value)}><option value="HOMOLOG">Homologação</option><option value="PRODUCTION">Produção</option></select></label>
            <label className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm"><input type="checkbox" checked={documentsEnabled} onChange={(event) => setDocumentsEnabled(event.target.checked)} /><span><span className="block font-medium text-gray-800">Envio de documentos</span><span className="block text-xs text-gray-500">Marque somente se a operadora disponibiliza este serviço via Orizon.</span></span></label>
          </div>

          <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-2 rounded-xl bg-white p-3 text-xs text-gray-600">
              <ShieldCheck className="mt-0.5 h-4 w-4 flex-none text-emerald-600" />
              <span>Login e Chave de Transmissão são enviados no cabeçalho TISS; a chave é convertida para MD5 no servidor. As mensagens Orizon usam transporte gzip e o certificado digital permanece disponível como alternativa.</span>
            </div>
            <button type="button" onClick={apply} disabled={busy} className="inline-flex min-w-[190px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">
              {applying ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Aplicar preset Orizon
            </button>
          </div>

          {active && <div className="mt-4 flex flex-wrap gap-2 text-xs">{Object.entries(capabilities).map(([key, enabled]) => <span key={key} className={`rounded-lg px-2 py-1 ${enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>{key.replaceAll('_', ' ')}: {enabled ? 'sim' : 'não'}</span>)}</div>}

          {active && (
            <div className="mt-5 rounded-2xl border border-blue-200 bg-white p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-gray-900">Códigos do prestador por escopo</h3>
                  <p className="mt-1 text-xs text-gray-500">Use quando a operadora fornece códigos diferentes para consultas, terapias ou outros contratos. O código da própria guia/conciliação sempre tem prioridade.</p>
                </div>
                <button type="button" onClick={addProviderCode} disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-medium text-blue-700 disabled:opacity-50"><Plus className="h-4 w-4" />Adicionar código</button>
              </div>

              <div className="mt-4 space-y-3">
                {providerCodes.length === 0 && <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 p-4 text-center text-xs text-gray-500">Nenhum código por escopo cadastrado. Se houver somente um código global, o campo legado continua funcionando.</div>}
                {providerCodes.map((item, index) => (
                  <div key={`${item.codigo}-${index}`} className="grid gap-3 rounded-xl border border-gray-200 bg-gray-50/60 p-3 md:grid-cols-[0.8fr_0.8fr_1.4fr_auto] md:items-end">
                    <label className="space-y-1"><span className="text-xs font-medium text-gray-600">Código na operadora</span><input className={inputClass} value={item.codigo || ''} onChange={(event) => updateProviderCode(index, 'codigo', event.target.value)} placeholder="Ex.: 56509" /></label>
                    <label className="space-y-1"><span className="text-xs font-medium text-gray-600">Escopo</span><input className={inputClass} value={item.escopo || ''} onChange={(event) => updateProviderCode(index, 'escopo', event.target.value)} placeholder="CONSULTA / TERAPIA" /></label>
                    <label className="space-y-1"><span className="text-xs font-medium text-gray-600">Descrição</span><input className={inputClass} value={item.descricao || ''} onChange={(event) => updateProviderCode(index, 'descricao', event.target.value)} placeholder="Ex.: Consultas" /></label>
                    <button type="button" onClick={() => removeProviderCode(index)} disabled={busy} className="inline-flex h-[42px] items-center justify-center rounded-xl border border-red-200 bg-white px-3 text-red-600 disabled:opacity-50" title="Remover código"><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-gray-500">Se existirem vários códigos e uma mensagem não puder ser associada a guia, conciliação ou escopo, o envio será bloqueado como ambíguo.</p>
                <button type="button" onClick={saveProviderCodes} disabled={busy} className="inline-flex min-w-[170px] items-center justify-center gap-2 rounded-xl bg-gray-900 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">{savingCodes ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Salvar códigos</button>
              </div>
            </div>
          )}

          {version === '4.03.00' && documentsEnabled && <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800"><AlertTriangle className="mt-0.5 h-4 w-4 flex-none" /><span>Na versão 4.03, o envio de documentos exige XMLDSIG/XAdES com certificado ICP-Brasil. O MedSync mantém a transmissão bloqueada até o assinador ser validado em homologação.</span></div>}
        </>
      )}

      {feedback && <div className={`mt-4 rounded-xl border p-3 text-sm ${feedback.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>{feedback.message}</div>}
    </section>
  )
}
