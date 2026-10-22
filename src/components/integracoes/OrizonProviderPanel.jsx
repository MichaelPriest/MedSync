import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, FlaskConical, Loader2, Network, Plus, RefreshCw, Save, Server, ShieldCheck, Trash2, Wifi } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { swalClose, swalConfirm, swalError, swalLoading, swalSuccess } from '../../lib/swal'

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
  const [testing, setTesting] = useState(false)
  const [provider, setProvider] = useState(null)
  const [mode, setMode] = useState('DIRECT')
  const [version, setVersion] = useState('4.03.00')
  const [environment, setEnvironment] = useState('HOMOLOG')
  const [documentsEnabled, setDocumentsEnabled] = useState(false)
  const [providerCodes, setProviderCodes] = useState([])
  const [testProtocol, setTestProtocol] = useState('')
  const [testProviderCode, setTestProviderCode] = useState('')
  const [testReference, setTestReference] = useState(null)
  const [lastTest, setLastTest] = useState(null)
  const [feedback, setFeedback] = useState(null)

  const publishProvider = useCallback((data) => {
    const isOrizon = data?.integration_provider === 'ORIZON'
    setProvider(isOrizon ? data : null)
    setMode(isOrizon ? 'ORIZON' : 'DIRECT')
    setProviderCodes(isOrizon && Array.isArray(data?.prestador_codigos) ? data.prestador_codigos : [])
    onProviderChange?.(isOrizon ? data : null)
  }, [onProviderChange])

  const loadTestReference = useCallback(async (providerData) => {
    setTestProtocol('')
    setTestProviderCode('')
    setTestReference(null)
    setLastTest(null)
    if (!convenioId || providerData?.integration_provider !== 'ORIZON') return

    const { data } = await supabase
      .from('conciliacoes')
      .select('id, protocolo, numero_lote, codigo_prestador_operadora, updated_at')
      .eq('convenio_id', convenioId)
      .not('protocolo', 'is', null)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (!data?.protocolo) return
    const codes = Array.isArray(providerData?.prestador_codigos) ? providerData.prestador_codigos : []
    const rowCode = String(data.codigo_prestador_operadora || '').trim()
    const fallbackCode = codes.length === 1 ? String(codes[0]?.codigo || '').trim() : ''
    setTestProtocol(String(data.protocolo).trim())
    setTestProviderCode(rowCode || fallbackCode)
    setTestReference({ id: data.id, lote: data.numero_lote || '', updated_at: data.updated_at || null })
  }, [convenioId])

  const load = useCallback(async () => {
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
      await loadTestReference(data)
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
  }, [convenioId, loadTestReference, publishProvider])

  useEffect(() => { void load() }, [load])

  const apply = async () => {
    if (!convenioId) return
    const confirmed = await swalConfirm({
      title: 'Aplicar preset Orizon?',
      text: `Os endpoints serão configurados para TISS ${version} em ${environment === 'HOMOLOG' ? 'homologação' : 'produção'}. A sincronização automática não será ligada por esta ação.`,
      confirmText: 'Aplicar preset',
      icon: 'info',
    })
    if (!confirmed) return

    setApplying(true)
    setFeedback(null)
    void swalLoading('Aplicando preset Orizon', 'Configurando endpoints e capacidades sem expor credenciais.')
    try {
      const data = await invokeOrizon({
        acao: 'aplicar_preset',
        convenio_id: convenioId,
        versao_padrao: version,
        ambiente: environment,
        documentos_enabled: documentsEnabled,
      })
      publishProvider(data)
      await loadTestReference(data)
      setFeedback({ type: 'success', message: `Preset Orizon ${version} aplicado em ${environment === 'HOMOLOG' ? 'homologação' : 'produção'}.` })
      swalClose()
      await swalSuccess('Preset Orizon aplicado', 'Revise credenciais e execute o teste de status antes de ativar a sincronização automática.')
      await onApplied?.()
    } catch (error) {
      swalClose()
      await swalError('Falha ao aplicar preset Orizon', error?.message || 'Não foi possível aplicar o preset.')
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
    const confirmed = await swalConfirm({
      title: 'Trocar para integração direta?',
      text: 'Os endpoints do preset Orizon serão removidos para impedir envio ao canal errado. Credenciais e identidades permanecem protegidas.',
      confirmText: 'Usar integração direta',
      icon: 'warning',
    })
    if (!confirmed) return

    setSwitching(true)
    setFeedback(null)
    try {
      await invokeOrizon({ acao: 'usar_integracao_direta', convenio_id: convenioId })
      publishProvider(null)
      setDocumentsEnabled(false)
      setTestReference(null)
      setLastTest(null)
      setFeedback({ type: 'success', message: 'Integração direta selecionada. Preencha os endpoints próprios da operadora e salve a configuração TISS.' })
      await swalSuccess('Integração direta selecionada', 'O preset Orizon foi retirado deste convênio.')
      await onApplied?.()
    } catch (error) {
      await swalError('Falha ao trocar o canal', error?.message || 'Não foi possível retornar para a integração direta.')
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
      await loadTestReference(data)
      setFeedback({ type: 'success', message: 'Códigos do prestador atualizados. O MedSync prioriza identidade determinística.' })
      await swalSuccess('Códigos atualizados', 'A identidade da guia/conciliação continua tendo prioridade; ambiguidades serão bloqueadas.')
      await onApplied?.()
    } catch (error) {
      await swalError('Falha ao salvar códigos', error?.message || 'Não foi possível salvar os códigos do prestador.')
    } finally {
      setSavingCodes(false)
    }
  }

  const testOrizon = async () => {
    if (!testReady) return
    const confirmed = await swalConfirm({
      title: 'Testar WebService Orizon?',
      text: `Será consultado somente o status do protocolo ${testProtocol}. Esta operação não solicita pagamento, não cria conciliação e não altera valores.`,
      confirmText: 'Executar teste',
      icon: 'info',
    })
    if (!confirmed) return

    setTesting(true)
    setLastTest(null)
    void swalLoading('Consultando Orizon', `TISS ${provider?.versao_padrao || version} · ${provider?.integration_environment === 'PRODUCTION' ? 'produção' : 'homologação'}`)
    try {
      const result = await invokeOrizon({
        acao: 'consultar_status_protocolo',
        convenio_id: convenioId,
        numero_protocolo: testProtocol.trim(),
        ...(testProviderCode.trim() ? { codigo_prestador_operadora: testProviderCode.trim() } : {}),
      })
      setLastTest({ ok: true, ...result, tested_at: new Date().toISOString() })
      swalClose()
      await swalSuccess(
        'WebService Orizon respondeu',
        `HTTP ${result?.http_status ?? 'N/A'} · situação ${result?.situacao_label || result?.situacao || 'TISS recebida'} · protocolo ${testProtocol}.`,
      )
    } catch (error) {
      const message = error?.message || 'O WebService Orizon não retornou uma resposta válida.'
      setLastTest({ ok: false, error: message, tested_at: new Date().toISOString() })
      swalClose()
      await swalError('Teste Orizon falhou', message)
    } finally {
      setTesting(false)
    }
  }

  const capabilities = useMemo(() => provider?.capabilities || {}, [provider])
  const active = provider?.integration_provider === 'ORIZON'
  const authType = String(provider?.auth_type || 'BASIC').toUpperCase()
  const credentialsReady = authType === 'CERTIFICATE'
    ? Boolean(provider?.certificado_configurado)
    : Boolean(provider?.login_configurado && provider?.chave_transmissao_configurada)
  const credentialModeLabel = authType === 'CERTIFICATE' ? 'Certificado digital' : 'Login + Chave MD5'
  const multipleCodes = providerCodes.length > 1
  const testReady = Boolean(active && credentialsReady && testProtocol.trim() && (!multipleCodes || testProviderCode.trim()))
  const busy = loading || applying || switching || savingCodes || testing

  return (
    <section className={`rounded-2xl border p-5 shadow-sm ${active ? 'border-blue-200 bg-blue-50/40' : 'border-gray-200 bg-white'}`}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          <div className={`rounded-xl p-2.5 ${active ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600'}`}><Network className="h-5 w-5" /></div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold text-gray-900">Canal de integração TISS</h2>
              <span className={`rounded-full px-2 py-1 text-[11px] font-semibold ${active ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-700'}`}>{active ? 'ORIZON / FATURE' : 'DIRETA'}</span>
              {active && <span className={`rounded-full px-2 py-1 text-[11px] font-semibold ${credentialsReady ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>{credentialsReady ? 'CREDENCIAL OK' : 'CREDENCIAL PENDENTE'}</span>}
            </div>
            <p className="mt-1 max-w-3xl text-sm text-gray-600">Configure o canal e valide o WebService antes de permitir sincronização automática.</p>
          </div>
        </div>
        <button type="button" onClick={load} disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-xl border bg-white px-3 py-2 text-sm font-medium text-gray-700 disabled:opacity-50">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Atualizar
        </button>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2">
        <button type="button" onClick={useDirect} disabled={busy} className={`flex items-start gap-3 rounded-xl border p-4 text-left transition disabled:opacity-50 ${mode === 'DIRECT' ? 'border-emerald-300 bg-emerald-50' : 'border-gray-200 bg-white hover:border-gray-300'}`}>
          <Server className={`mt-0.5 h-5 w-5 flex-none ${mode === 'DIRECT' ? 'text-emerald-700' : 'text-gray-500'}`} />
          <span><span className="block text-sm font-semibold text-gray-900">Integração direta</span><span className="mt-1 block text-xs text-gray-600">Endpoints e autenticação fornecidos pela própria operadora.</span></span>
        </button>
        <button type="button" onClick={() => setMode('ORIZON')} disabled={busy} className={`flex items-start gap-3 rounded-xl border p-4 text-left transition disabled:opacity-50 ${mode === 'ORIZON' ? 'border-blue-300 bg-blue-50' : 'border-gray-200 bg-white hover:border-gray-300'}`}>
          <Network className={`mt-0.5 h-5 w-5 flex-none ${mode === 'ORIZON' ? 'text-blue-700' : 'text-gray-500'}`} />
          <span><span className="block text-sm font-semibold text-gray-900">Orizon / Fature</span><span className="mt-1 block text-xs text-gray-600">Presets 4.02/4.03, gzip e autenticação por Login + Chave MD5 ou Certificado Digital, conforme homologação.</span></span>
        </button>
      </div>

      {mode === 'DIRECT' && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-gray-200 bg-gray-50 p-3 text-xs text-gray-600">
          <ShieldCheck className="mt-0.5 h-4 w-4 flex-none text-emerald-600" />
          <span>Configure os endpoints próprios no formulário abaixo. Ao sair do Orizon, os endpoints do preset são removidos; credenciais e identidades permanecem no servidor.</span>
        </div>
      )}

      {mode === 'ORIZON' && (
        <>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <label className="space-y-1.5"><span className="text-sm font-medium text-gray-700">Versão Orizon</span><select className={inputClass} value={version} onChange={(event) => setVersion(event.target.value)}><option value="4.03.00">TISS 4.03.00</option><option value="4.02.00">TISS 4.02.00</option></select></label>
            <label className="space-y-1.5"><span className="text-sm font-medium text-gray-700">Ambiente</span><select className={inputClass} value={environment} onChange={(event) => setEnvironment(event.target.value)}><option value="HOMOLOG">Homologação</option><option value="PRODUCTION">Produção</option></select></label>
            <label className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm"><input type="checkbox" checked={documentsEnabled} onChange={(event) => setDocumentsEnabled(event.target.checked)} /><span><span className="block font-medium text-gray-800">Envio de documentos</span><span className="block text-xs text-gray-500">Ative apenas quando contratado.</span></span></label>
          </div>

          <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-2 rounded-xl bg-white p-3 text-xs text-gray-600">
              <ShieldCheck className="mt-0.5 h-4 w-4 flex-none text-emerald-600" />
              <span>O manual Orizon permite Login + Chave de Transmissão (MD5 no cabeçalho TISS) ou Certificado Digital previamente homologado. O MedSync usa somente o modo selecionado na configuração.</span>
            </div>
            <button type="button" onClick={apply} disabled={busy} className="inline-flex min-w-[190px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">
              {applying ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Aplicar preset
            </button>
          </div>

          {active && (
            <div className="mt-5 rounded-2xl border border-violet-200 bg-violet-50/70 p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div className="flex items-start gap-3">
                  <div className="rounded-xl bg-violet-100 p-2 text-violet-700"><FlaskConical className="h-5 w-5" /></div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-semibold text-gray-900">Teste do WebService Orizon</h3><span className="rounded-full bg-white px-2 py-1 text-[10px] font-semibold text-violet-700">SOMENTE LEITURA</span></div>
                    <p className="mt-1 text-xs text-gray-600">Consulta apenas o status de um protocolo real. Não cria retorno financeiro nem altera conciliações.</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 text-[11px]">
                  <span className={`rounded-lg px-2 py-1 font-semibold ${credentialsReady ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>{credentialsReady ? 'Credencial pronta' : 'Credencial incompleta'}</span>
                  <span className="rounded-lg bg-white px-2 py-1 text-gray-700">{provider.integration_environment === 'PRODUCTION' ? 'Produção' : 'Homologação'}</span>
                  <span className="rounded-lg bg-white px-2 py-1 text-gray-700">TISS {provider.versao_padrao}</span>
                  <span className="rounded-lg bg-white px-2 py-1 text-gray-700">{credentialModeLabel}</span>
                </div>
              </div>

              <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_0.75fr_auto]">
                <label className="space-y-1"><span className="text-xs font-medium text-gray-600">Protocolo real</span><input className={inputClass} value={testProtocol} onChange={(event) => { setTestProtocol(event.target.value); setLastTest(null) }} placeholder="Número do protocolo" /></label>
                <label className="space-y-1"><span className="text-xs font-medium text-gray-600">Código do prestador</span>{multipleCodes ? <select className={inputClass} value={testProviderCode} onChange={(event) => { setTestProviderCode(event.target.value); setLastTest(null) }}><option value="">Selecione a identidade</option>{providerCodes.map((item) => <option key={`${item.codigo}-${item.escopo}`} value={item.codigo}>{item.codigo} · {item.escopo || 'PADRÃO'}</option>)}</select> : <input className={inputClass} value={testProviderCode} onChange={(event) => setTestProviderCode(event.target.value)} placeholder="Automático quando houver uma identidade" />}</label>
                <button type="button" onClick={testOrizon} disabled={!testReady || busy} className="mt-[21px] inline-flex h-[42px] items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-sm font-semibold text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-40">{testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wifi className="h-4 w-4" />}Testar Orizon</button>
              </div>

              {testReference && <p className="mt-2 text-[11px] text-gray-500">Referência sugerida pela última conciliação: lote {testReference.lote || '—'}.</p>}
              {!credentialsReady && <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"><AlertTriangle className="mt-0.5 h-4 w-4 flex-none" />{authType === 'CERTIFICATE' ? 'Cadastre o Certificado Digital homologado na Orizon antes de testar.' : 'Cadastre Login e Chave de Transmissão antes de testar.'}</div>}
              {multipleCodes && !testProviderCode && <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800"><AlertTriangle className="mt-0.5 h-4 w-4 flex-none" />Há mais de uma identidade de prestador. Selecione o código correto; o MedSync não adivinha.</div>}
              {lastTest && <div className={`mt-3 rounded-xl border p-3 text-xs ${lastTest.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>{lastTest.ok ? `Último teste: HTTP ${lastTest.http_status ?? 'N/A'} · ${lastTest.situacao_label || lastTest.situacao || 'resposta TISS recebida'}.` : `Último teste falhou: ${lastTest.error}`}</div>}
            </div>
          )}

          {active && <div className="mt-4 flex flex-wrap gap-2 text-xs">{Object.entries(capabilities).map(([key, enabled]) => <span key={key} className={`rounded-lg px-2 py-1 ${enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>{key.replaceAll('_', ' ')}: {enabled ? 'sim' : 'não'}</span>)}</div>}

          {active && (
            <div className="mt-5 rounded-2xl border border-blue-200 bg-white p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div><h3 className="text-sm font-semibold text-gray-900">Códigos do prestador por escopo</h3><p className="mt-1 text-xs text-gray-500">Cadastre identidades diferentes para consulta, terapia ou outros contratos.</p></div>
                <button type="button" onClick={addProviderCode} disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-medium text-blue-700 disabled:opacity-50"><Plus className="h-4 w-4" />Adicionar código</button>
              </div>
              <div className="mt-4 space-y-3">
                {providerCodes.length === 0 && <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 p-4 text-center text-xs text-gray-500">Nenhum código por escopo cadastrado.</div>}
                {providerCodes.map((item, index) => (
                  <div key={`${item.codigo}-${index}`} className="grid gap-3 rounded-xl border border-gray-200 bg-gray-50/60 p-3 md:grid-cols-[0.8fr_0.8fr_1.4fr_auto] md:items-end">
                    <label className="space-y-1"><span className="text-xs font-medium text-gray-600">Código</span><input className={inputClass} value={item.codigo || ''} onChange={(event) => updateProviderCode(index, 'codigo', event.target.value)} placeholder="Ex.: 56509" /></label>
                    <label className="space-y-1"><span className="text-xs font-medium text-gray-600">Escopo</span><input className={inputClass} value={item.escopo || ''} onChange={(event) => updateProviderCode(index, 'escopo', event.target.value)} placeholder="CONSULTA / TERAPIA" /></label>
                    <label className="space-y-1"><span className="text-xs font-medium text-gray-600">Descrição</span><input className={inputClass} value={item.descricao || ''} onChange={(event) => updateProviderCode(index, 'descricao', event.target.value)} placeholder="Ex.: Consultas" /></label>
                    <button type="button" onClick={() => removeProviderCode(index)} disabled={busy} className="inline-flex h-[42px] items-center justify-center rounded-xl border border-red-200 bg-white px-3 text-red-600 disabled:opacity-50" title="Remover código"><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs text-gray-500">Mensagens sem identidade determinística são bloqueadas como ambíguas.</p><button type="button" onClick={saveProviderCodes} disabled={busy} className="inline-flex min-w-[170px] items-center justify-center gap-2 rounded-xl bg-gray-900 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">{savingCodes ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Salvar códigos</button></div>
            </div>
          )}

          {version === '4.03.00' && documentsEnabled && <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800"><AlertTriangle className="mt-0.5 h-4 w-4 flex-none" /><span>Na versão 4.03, documentos exigem XMLDSIG/XAdES com certificado ICP-Brasil. A transmissão continua bloqueada até homologação do assinador.</span></div>}
        </>
      )}

      {feedback && <div className={`mt-4 rounded-xl border p-3 text-sm ${feedback.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>{feedback.message}</div>}
    </section>
  )
}
