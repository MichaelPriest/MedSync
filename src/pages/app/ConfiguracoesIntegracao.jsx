import { useSearchParams } from 'react-router-dom'
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import { AlertCircle, CheckCircle2, Clock3, Eye, EyeOff, FileKey2, KeyRound, Loader2, LockKeyhole, RefreshCw, RotateCcw, Save, Server, Settings2, Wifi, Zap } from 'lucide-react'
import { LimitesIcon as Activity, EmpresasIcon as Building2, AdministradoresIcon as ShieldCheck, IntegracoesIcon } from '../../components/layout/MedSyncCoreIcons'
import OrizonProviderPanel from '../../components/integracoes/OrizonProviderPanel'
import ConsultaProtocolosPendentesTiss from '../../components/tiss/ConsultaProtocolosPendentesTiss'
import { TISS_VERSOES_SUPORTADAS, TISS_VERSAO_PREFERENCIAL_ATUAL } from '../../utils/tissVersionRegistry'
import { swalClose, swalConfirm, swalError, swalInfo, swalLoading, swalSuccess } from '../../lib/swal'

const ORIZON_VERSOES = ['4.02.00', '4.03.00']
const SULAMERICA_VERSOES = ['4.03.00']
const CAREPLUS_VERSOES = ['4.03.00']
const TISS_STATUS_PROTOCOLO = {
  '1': 'Recebido',
  '2': 'Em análise',
  '3': 'Liberado para pagamento',
  '4': 'Encerrado sem pagamento',
  '5': 'Analisado e aguardando liberação para o pagamento',
  '6': 'Pagamento efetuado',
  '7': 'Não localizado',
  '8': 'Aguardando informação complementar',
  '9': 'Cancelado',
}

const formatarSituacaoProtocolo = (value, explicitLabel = '') => {
  const code = String(value || '').trim()
  const label = String(explicitLabel || TISS_STATUS_PROTOCOLO[code] || '').trim()
  if (!code) return label || 'resposta TISS/SOAP recebida'
  return label && label !== code ? `${code} — ${label}` : code
}

const CONFIG_VAZIA = {
  unidade_id: null,
  unidade_nome: null,
  config_scope: 'DEFAULT',
  configuracao_especifica: false,
  herdada_do_padrao: false,
  integration_provider: 'DIRECT',
  integration_environment: null,
  url_base: '',
  url_lote_guias: '',
  url_lote_anexo: '',
  url_cancelamento: '',
  url_status_protocolo: '',
  url_status_autorizacao: '',
  url_verifica_elegibilidade: '',
  url_recurso_glosa: '',
  url_solicitacao_demonstrativo: '',
  url_status_recurso_glosa: '',
  auth_type: 'BASIC',
  basic_auth_mode: 'HTTP_BASIC',
  login: '',
  login_configurado: false,
  senha: '',
  senha_configurada: false,
  api_key: '',
  api_key_header: 'X-API-Key',
  api_key_configurada: false,
  certificado_base64: '',
  certificado_senha: '',
  certificado_configurado: false,
  oauth_token_url: '',
  oauth_client_id: '',
  oauth_client_secret: '',
  oauth_client_secret_configurado: false,
  oauth_scope: '',
  oauth_audience: '',
  oauth_client_auth_method: 'BASIC',
  cnpj_prestador: '',
  nome_prestador: '',
  codigo_prestador_operadora: '',
  versao_padrao: TISS_VERSAO_PREFERENCIAL_ATUAL,
  versoes_aceitas: TISS_VERSOES_SUPORTADAS,
  timeout_segundos: 60,
  ativo: true,
  sincronizacao_automatica: false,
  intervalo_sincronizacao_minutos: 60,
  tipos_demonstrativos: ['ANALISE_CONTA', 'PAGAMENTO', 'RETORNO_RECURSO_GLOSA'],
  tipo_demonstrativo_pagamento_auto: '',
  ultima_sincronizacao_em: null,
  ultima_sincronizacao_status: null,
  ultima_sincronizacao_detalhes: null,
}

const normalizarConfig = (data) => ({
  ...CONFIG_VAZIA,
  ...(data || {}),
  login: data?.login || '', senha: '', api_key: '', certificado_base64: '', certificado_senha: '', oauth_client_secret: '',
})

const invokeIntegracao = async (payload) => {
  const { data, error } = await supabase.functions.invoke('integracao-tiss', { body: payload })
  if (error) throw error
  if (!data?.success) throw new Error(data?.error || 'Falha na integração TISS.')
  return data.data
}

const inputClass = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100 disabled:bg-slate-50 disabled:text-slate-400'
const cardClass = 'rounded-2xl border border-slate-200 bg-white shadow-sm'

const Campo = ({ label, children, hint, required = false }) => (
  <label className="block space-y-1.5">
    <span className="text-sm font-semibold text-slate-700">{label}{required && <span className="ml-1 text-rose-500">*</span>}</span>
    {children}
    {hint && <span className="block text-xs leading-5 text-slate-500">{hint}</span>}
  </label>
)

const SectionTitle = ({ icon: Icon, title, description }) => (
  <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-4">
    <div className="rounded-xl bg-blue-50 p-2 text-blue-700"><Icon className="h-5 w-5" /></div>
    <div>
      <h2 className="font-semibold text-slate-900">{title}</h2>
      {description && <p className="mt-0.5 text-xs leading-5 text-slate-500">{description}</p>}
    </div>
  </div>
)

const StatusCard = ({ icon: Icon, label, value, tone = 'slate' }) => {
  const tones = {
    slate: 'border-slate-200 bg-white text-slate-700',
    green: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    blue: 'border-blue-200 bg-blue-50 text-blue-800',
    amber: 'border-amber-200 bg-amber-50 text-amber-800',
  }
  return (
    <div className={`rounded-2xl border p-4 ${tones[tone] || tones.slate}`}>
      <div className="flex items-center gap-2 text-xs font-medium opacity-80"><Icon className="h-4 w-4" />{label}</div>
      <div className="mt-2 truncate text-sm font-semibold" title={String(value || '')}>{value}</div>
    </div>
  )
}

const fileToBase64 = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(String(reader.result || '').split(',').pop() || '')
  reader.onerror = () => reject(new Error('Não foi possível ler o certificado.'))
  reader.readAsDataURL(file)
})

export default function ConfiguracoesIntegracao() {
  const { tenantAtual } = useTenant()
  const [searchParams] = useSearchParams()
  const convenioInicial = searchParams.get('convenio') || ''
  const unidadeInicial = searchParams.get('unidade') || ''
  const [convenios, setConvenios] = useState([])
  const [unidades, setUnidades] = useState([])
  const [convenioId, setConvenioId] = useState('')
  const [unidadeId, setUnidadeId] = useState('')
  const [config, setConfig] = useState(CONFIG_VAZIA)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [reloadRevision, setReloadRevision] = useState(0)
  const [orizonProvider, setOrizonProvider] = useState(null)
  const [testProtocol, setTestProtocol] = useState('')
  const [testProviderCode, setTestProviderCode] = useState('')
  const [testReference, setTestReference] = useState(null)
  const [testResult, setTestResult] = useState(null)
  const [loadedScopeKey, setLoadedScopeKey] = useState('')
  const [dirty, setDirty] = useState(false)

  const convenioSelecionado = useMemo(() => convenios.find((item) => String(item.id) === String(convenioId)) || null, [convenios, convenioId])
  const unidadeSelecionada = useMemo(() => unidades.find((item) => String(item.id) === String(unidadeId)) || null, [unidades, unidadeId])
  const isOrizon = String(config.integration_provider || orizonProvider?.integration_provider || '').toUpperCase() === 'ORIZON'
  const isSulAmerica = String(config.integration_provider || '').toUpperCase() === 'SULAMERICA'
  const isCarePlus = String(config.integration_provider || '').toUpperCase() === 'CAREPLUS'
  const orizonEnvironment = config.integration_environment || orizonProvider?.integration_environment || 'HOMOLOG'
  const sulAmericaEnvironment = config.integration_environment || 'HOMOLOG'
  const versoesDisponiveis = isOrizon ? ORIZON_VERSOES : (isSulAmerica ? SULAMERICA_VERSOES : (isCarePlus ? CAREPLUS_VERSOES : TISS_VERSOES_SUPORTADAS))
  const currentScopeKey = convenioId ? `${convenioId}:${unidadeId || 'DEFAULT'}` : ''
  const canTest = Boolean(config.url_status_protocolo || config.url_base) && loadedScopeKey === currentScopeKey && !loading
  const unitPayload = unidadeId ? { unidade_id: unidadeId } : {}
  const scopeLabel = unidadeId
    ? (config.configuracao_especifica ? `Configuração própria · ${unidadeSelecionada?.nome || 'Unidade'}` : `Usando padrão · ${unidadeSelecionada?.nome || 'Unidade'}`)
    : 'Configuração padrão da operadora'

  useEffect(() => {
    let active = true
    const load = async () => {
      if (!tenantAtual?.id) {
        setConvenios([]); setUnidades([]); setConvenioId(''); setUnidadeId(''); setLoading(false); return
      }
      setLoading(true)
      const [conveniosResult, unidadesResult] = await Promise.all([
        supabase.from('convenios').select('id, nome, registro_ans, codigo_ans, status').eq('tenant_id', tenantAtual.id).order('nome'),
        supabase.from('unidades').select('id, nome, cnpj, status').eq('tenant_id', tenantAtual.id).order('nome'),
      ])
      if (!active) return
      if (conveniosResult.error || unidadesResult.error) {
        setConvenios([]); setUnidades([]); setLoading(false)
        await swalError('Falha ao carregar configurações', conveniosResult.error?.message || unidadesResult.error?.message || 'Não foi possível carregar operadoras e unidades.')
        return
      }
      const convenioList = conveniosResult.data || []
      setConvenios(convenioList)
      setUnidades(unidadesResult.data || [])
      setConvenioId(current => convenioList.some(c => String(c.id) === convenioInicial) ? convenioInicial : convenioList.some(c => String(c.id) === current) ? current : String(convenioList[0]?.id || ''))
      setUnidadeId((unidadesResult.data || []).some(u => String(u.id) === unidadeInicial) ? unidadeInicial : '')
      setLoading(false)
    }
    void load()
    return () => { active = false }
  }, [tenantAtual?.id, convenioInicial, unidadeInicial])

  useEffect(() => {
    let active = true
    const loadConfig = async () => {
      if (!convenioId) { setConfig(CONFIG_VAZIA); setOrizonProvider(null); return }
      const requestedScopeKey = `${convenioId}:${unidadeId || 'DEFAULT'}`
      setLoading(true)
      setLoadedScopeKey('')
      setTestResult(null)
      try {
        const data = await invokeIntegracao({ acao: 'obter_configuracao', convenio_id: convenioId, ...unitPayload })
        if (active) { setConfig(normalizarConfig(data)); setLoadedScopeKey(requestedScopeKey); setDirty(false) }
      } catch (error) {
        if (!active) return
        const message = String(error?.message || '')
        setConfig({ ...CONFIG_VAZIA, unidade_id: unidadeId || null })
        setDirty(false)
        if (!/não configurada|não encontrado|404/i.test(message)) await swalError('Falha ao carregar configuração', message || 'Não foi possível carregar a integração.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void loadConfig()
    return () => { active = false }
  }, [convenioId, unidadeId, reloadRevision])

  useEffect(() => {
    let active = true
    const loadReference = async () => {
      setTestProtocol(''); setTestProviderCode(''); setTestReference(null); setTestResult(null)
      if (!tenantAtual?.id || !convenioId) return
      let query = supabase.from('conciliacoes')
        .select('id, unidade_id, protocolo, numero_lote, codigo_prestador_operadora, updated_at')
        .eq('tenant_id', tenantAtual.id).eq('convenio_id', convenioId).not('protocolo', 'is', null)
        .order('updated_at', { ascending: false }).limit(1)
      if (unidadeId) query = query.eq('unidade_id', unidadeId)
      const { data } = await query.maybeSingle()
      if (!active || !data) return
      setTestProtocol(String(data.protocolo || '').trim())
      setTestProviderCode(String(data.codigo_prestador_operadora || '').trim())
      setTestReference({ conciliacao_id: data.id, unidade_id: data.unidade_id || null, numero_lote: data.numero_lote || '', updated_at: data.updated_at || null })
    }
    void loadReference()
    return () => { active = false }
  }, [tenantAtual?.id, convenioId, unidadeId])

  useEffect(() => {
    if (isOrizon && !ORIZON_VERSOES.includes(config.versao_padrao)) {
      setConfig((current) => ({ ...current, versao_padrao: orizonProvider?.versao_padrao || '4.03.00' }))
    }
  }, [isOrizon, orizonProvider?.versao_padrao, config.versao_padrao])

  const setField = (key, value) => { setConfig((current) => ({ ...current, [key]: value })); setDirty(true) }
  const toggleDemo = (type) => {
    setConfig((current) => ({ ...current, tipos_demonstrativos: current.tipos_demonstrativos.includes(type) ? current.tipos_demonstrativos.filter((item) => item !== type) : [...current.tipos_demonstrativos, type] }))
    setDirty(true)
  }

  const alterarEscopo = async (nextConvenioId, nextUnidadeId) => {
    if (dirty) {
      const confirmed = await swalConfirm({
        title: 'Descartar alterações não salvas?',
        text: 'Ao trocar de operadora ou unidade, as alterações atuais serão descartadas.',
        confirmText: 'Descartar e trocar',
        icon: 'warning',
      })
      if (!confirmed) return
    }
    const mudouConvenio = String(nextConvenioId) !== String(convenioId)
    setLoadedScopeKey('')
    setTestProtocol('')
    setTestProviderCode('')
    setTestReference(null)
    setTestResult(null)
    setConvenioId(nextConvenioId)
    setUnidadeId(nextUnidadeId)
    if (mudouConvenio) setOrizonProvider(null)
    setDirty(false)
  }

  const onCertificate = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      const base64 = await fileToBase64(file)
      setConfig((current) => ({ ...current, certificado_base64: base64 }))
      setDirty(true)
      await swalSuccess('Certificado carregado', `${file.name} está pronto para ser enviado com segurança quando você salvar.`)
    } catch (error) {
      await swalError('Falha ao ler certificado', error?.message || 'Não foi possível ler o arquivo.')
    }
  }

  const salvar = async () => {
    if (!convenioId || saving) return
    const alvo = unidadeId ? `a unidade ${unidadeSelecionada?.nome || 'selecionada'}` : 'o padrão da operadora'
    const confirmed = await swalConfirm({
      title: 'Salvar configuração do WebService?',
      text: `As alterações serão salvas para ${alvo}. ${config.sincronizacao_automatica ? 'A sincronização automática continuará ativa com estes parâmetros.' : 'A sincronização automática permanecerá desligada.'}`,
      confirmText: unidadeId ? 'Salvar para esta unidade' : 'Salvar configuração padrão',
      icon: config.sincronizacao_automatica ? 'warning' : 'question',
    })
    if (!confirmed) return

    setSaving(true)
    void swalLoading('Salvando WebService', 'Validando endpoints, autenticação, unidade e parâmetros TISS...')
    try {
      const payload = {
        ...config,
        timeout_segundos: Number(config.timeout_segundos || 60),
        intervalo_sincronizacao_minutos: Number(config.intervalo_sincronizacao_minutos || 60),
        versoes_aceitas: isOrizon ? ORIZON_VERSOES : (isSulAmerica ? SULAMERICA_VERSOES : (isCarePlus ? CAREPLUS_VERSOES : config.versoes_aceitas)),
        ...(isSulAmerica && !unidadeId ? {
          integration_provider: 'SULAMERICA',
          integration_environment: sulAmericaEnvironment,
          auth_type: 'BASIC',
          basic_auth_mode: 'TISS_HEADER',
          sincronizacao_automatica: false,
          tipos_demonstrativos: [],
        } : {}),
      }
      for (const key of ['login_configurado', 'senha_configurada', 'api_key_configurada', 'certificado_configurado', 'oauth_client_secret_configurado', 'config_scope', 'configuracao_especifica', 'herdada_do_padrao', 'unidade_nome']) delete payload[key]
      if (!isSulAmerica || unidadeId) {
        delete payload.integration_provider
        delete payload.integration_environment
      }
      for (const key of ['login', 'senha', 'api_key', 'certificado_base64', 'certificado_senha', 'oauth_client_secret']) if (!payload[key]) delete payload[key]
      const data = await invokeIntegracao({ acao: 'salvar_configuracao', convenio_id: convenioId, ...unitPayload, config: payload })
      setConfig(normalizarConfig(data))
      setDirty(false)
      swalClose()
      await swalSuccess('Configuração salva', unidadeId ? `A unidade ${unidadeSelecionada?.nome || ''} agora possui configuração WebService própria.` : 'A configuração padrão da operadora foi salva com sucesso.')
    } catch (error) {
      swalClose()
      await swalError('Não foi possível salvar', error?.message || 'Revise os campos e tente novamente.')
    } finally {
      setSaving(false)
    }
  }

  const voltarAoPadrao = async () => {
    if (!convenioId || !unidadeId || !config.configuracao_especifica || saving) return
    const confirmed = await swalConfirm({
      title: 'Usar configuração padrão da operadora?',
      text: `A configuração específica da unidade ${unidadeSelecionada?.nome || ''} será removida. A unidade voltará a herdar endpoints e credenciais do padrão da operadora.`,
      confirmText: 'Usar padrão da operadora',
      icon: 'warning',
    })
    if (!confirmed) return
    setSaving(true)
    void swalLoading('Removendo configuração específica', 'A configuração padrão da operadora será preservada.')
    try {
      const data = await invokeIntegracao({ acao: 'remover_configuracao_unidade', convenio_id: convenioId, unidade_id: unidadeId })
      setConfig(normalizarConfig(data))
      setDirty(false)
      swalClose()
      await swalSuccess('Unidade usando o padrão', 'Nenhuma credencial das outras unidades ou da configuração padrão foi alterada.')
    } catch (error) {
      swalClose()
      await swalError('Não foi possível voltar ao padrão', error?.message || 'Tente novamente.')
    } finally {
      setSaving(false)
    }
  }

  const testar = async () => {
    if (!convenioId || testing) return
    if (dirty) {
      await swalInfo('Existem alterações não salvas', 'Salve a configuração antes do teste para garantir que o backend use exatamente os dados exibidos na tela.')
      return
    }
    if (!canTest) {
      await swalError('Teste indisponível', 'Configure e salve a URL base ou o endpoint de status do protocolo antes de testar.')
      return
    }

    setTesting(true)
    setTestResult(null)
    void swalLoading(testProtocol.trim() ? 'Consultando protocolo real' : 'Testando transporte TISS', 'Aguardando a resposta SOAP/TISS da operadora...')
    try {
      if (testProtocol.trim()) {
        const result = await invokeIntegracao({
          acao: 'consultar_status_protocolo', convenio_id: convenioId, ...unitPayload, numero_protocolo: testProtocol.trim(),
          ...(testProviderCode.trim() ? { codigo_prestador_operadora: testProviderCode.trim() } : {}),
        })
        const situacao = formatarSituacaoProtocolo(result?.situacao, result?.situacao_label)
        setTestResult({ mode: 'protocol', ...result, situacao_formatada: situacao, codigo_prestador_operadora: testProviderCode.trim() || null })
        swalClose()
        const paid = String(result?.situacao || '').trim() === '6'
        await swalSuccess(
          paid ? 'Pagamento identificado no protocolo' : 'WebService respondeu',
          `HTTP ${result?.http_status ?? 'N/A'} — ${situacao}.${paid ? ' O financeiro é atualizado pelo demonstrativo de pagamento; a sincronização automática buscará a competência pendente da conciliação.' : ''}`,
        )
        return
      }

      const result = await invokeIntegracao({ acao: 'testar_conexao', convenio_id: convenioId, ...unitPayload })
      const resultados = Array.isArray(result?.resultados) ? result.resultados : []
      if (!result?.ok) throw new Error('O WebService não retornou uma resposta TISS/SOAP reconhecível.')
      setTestResult({ mode: 'transport', ...result })
      const resumo = resultados.length ? resultados.map((item) => `${item.codigo_prestador_operadora || 'prestador'}: HTTP ${item.http_status ?? 'N/A'}`).join(' · ') : 'resposta recebida'
      swalClose()
      await swalSuccess('Transporte TISS validado', resumo)
    } catch (error) {
      setTestResult({ mode: 'error', error: error?.message || 'Falha no teste de conexão.' })
      swalClose()
      await swalError('Falha no teste do WebService', error?.message || 'A operadora não respondeu como esperado.')
    } finally {
      setTesting(false)
    }
  }

  if (loading && convenios.length === 0) {
    return <div className="flex min-h-[420px] items-center justify-center"><div className="flex items-center gap-3 text-slate-600"><Loader2 className="h-5 w-5 animate-spin text-blue-600" />Carregando integrações...</div></div>
  }

  const lastSync = config.ultima_sincronizacao_em ? new Date(config.ultima_sincronizacao_em).toLocaleString('pt-BR') : 'Nunca executada'

  return (
    <div className="space-y-5 bg-slate-50/70 p-4 sm:p-6">
      <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
        <div>
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-blue-600 p-3 text-white shadow-sm"><Settings2 className="h-6 w-6" /></div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-950 flex items-center gap-2"><IntegracoesIcon className="h-7 w-7 shrink-0 text-blue-600 dark:text-blue-300"/>Configuração do WebService TISS</h1>
              <p className="mt-1 text-sm text-slate-500">Configuração padrão da operadora e credenciais específicas por unidade.</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <LockKeyhole className="h-4 w-4" />
          <span><strong>Segredos protegidos.</strong> Senhas e certificados salvos nunca retornam ao navegador.</span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatusCard icon={Activity} label="Integração" value={config.ativo ? 'Ativa' : 'Desativada'} tone={config.ativo ? 'green' : 'amber'} />
        <StatusCard icon={Building2} label="Escopo" value={scopeLabel} tone={unidadeId ? (config.configuracao_especifica ? 'blue' : 'amber') : 'slate'} />
        <StatusCard icon={Zap} label="Sincronização" value={config.sincronizacao_automatica ? `Automática · ${config.intervalo_sincronizacao_minutos} min` : 'Manual'} tone={config.sincronizacao_automatica ? 'blue' : 'slate'} />
        <StatusCard icon={Clock3} label="Última sincronização" value={lastSync} tone={config.ultima_sincronizacao_status === 'erro' ? 'amber' : 'slate'} />
      </div>

      <section className={cardClass}>
        <SectionTitle icon={Building2} title="Operadora e unidade" description="Escolha a operadora e, se necessário, uma unidade com credenciais próprias. Sem unidade selecionada você edita o padrão da operadora." />
        <div className="grid gap-4 p-5 md:grid-cols-2">
          <Campo label="Convênio / Operadora" required>
            <select data-manual-id="tiss-config-convenio" value={convenioId} onChange={(event) => void alterarEscopo(event.target.value, '')} className={inputClass}>
              {convenios.length === 0 && <option value="">Nenhum convênio cadastrado</option>}
              {convenios.map((convenio) => <option key={convenio.id} value={convenio.id}>{convenio.nome}{convenio.registro_ans ? ` — ANS ${convenio.registro_ans}` : ''}</option>)}
            </select>
          </Campo>
          <Campo label="Unidade" hint="Padrão da operadora é usado por unidades sem configuração específica.">
            <select data-manual-id="tiss-config-unidade" value={unidadeId} onChange={(event) => void alterarEscopo(convenioId, event.target.value)} className={inputClass} disabled={!convenioId}>
              <option value="">Padrão da operadora</option>
              {unidades.map((unidade) => <option key={unidade.id} value={unidade.id}>{unidade.nome}{unidade.cnpj ? ` — ${unidade.cnpj}` : ''}</option>)}
            </select>
          </Campo>
          <div className="md:col-span-2 flex flex-wrap items-center gap-2 text-xs">
            {convenioSelecionado && <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-600">{convenioSelecionado.nome}</span>}
            {unidadeSelecionada && <span className="rounded-full bg-blue-50 px-3 py-1 font-semibold text-blue-700">Unidade: {unidadeSelecionada.nome}</span>}
            {unidadeId && config.configuracao_especifica && <span className="rounded-full bg-emerald-100 px-3 py-1 font-semibold text-emerald-800">Credencial própria</span>}
            {unidadeId && !config.configuracao_especifica && <span className="rounded-full bg-amber-100 px-3 py-1 font-semibold text-amber-800">Herdando padrão da operadora</span>}
            {isOrizon && <span className="rounded-full bg-blue-100 px-3 py-1 font-semibold text-blue-700">Orizon/Fature · {orizonEnvironment}</span>}
            {isSulAmerica && <span className="rounded-full bg-orange-100 px-3 py-1 font-semibold text-orange-800">SulAmérica TISS 4.03.00 · {sulAmericaEnvironment}</span>}
            {isCarePlus && <span className="rounded-full bg-sky-100 px-3 py-1 font-semibold text-sky-800">Care Plus · TISS 4.03.00 · Produção</span>}
            {dirty && <span className="rounded-full bg-amber-100 px-3 py-1 font-semibold text-amber-800">Alterações não salvas</span>}
          </div>
          {unidadeId && !config.configuracao_especifica && (
            <div className="md:col-span-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">
              Esta unidade está usando a configuração padrão de <strong>{convenioSelecionado?.nome}</strong>. Altere os campos e salve para criar uma configuração exclusiva para <strong>{unidadeSelecionada?.nome}</strong>.
            </div>
          )}
          {unidadeId && config.configuracao_especifica && (
            <div className="md:col-span-2 flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900 sm:flex-row sm:items-center sm:justify-between">
              <span>Esta unidade possui configuração WebService própria. As outras unidades não são afetadas.</span>
              <button type="button" onClick={voltarAoPadrao} disabled={saving || testing} className="inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs font-semibold text-emerald-800 disabled:opacity-50"><RotateCcw className="h-4 w-4" />Usar padrão da operadora</button>
            </div>
          )}
        </div>
      </section>

      {convenioId && !unidadeId && <OrizonProviderPanel convenioId={convenioId} onProviderChange={setOrizonProvider} onApplied={() => setReloadRevision((value) => value + 1)} />}
      {convenioId && !unidadeId && isSulAmerica && (
        <section className="rounded-2xl border border-orange-200 bg-orange-50/60 p-4 text-sm text-orange-950">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-bold">SulAmérica · Faturamento TISS 4.03.00</p>
              <p className="mt-1 text-xs leading-5 text-orange-800">
                Provider preparado para envio de lote e consulta de status de protocolo. Login e senha são enviados no nó loginSenhaPrestador do cabeçalho TISS. Demonstrativos e recurso de glosa não são ativados porque não constam na documentação fornecida.
              </p>
            </div>
            <Campo label="Ambiente">
              <select
                className={inputClass}
                value={sulAmericaEnvironment}
                onChange={(e) => {
                  const environment = e.target.value
                  const production = environment === 'PRODUCTION'
                  setConfig((current) => ({
                    ...current,
                    integration_environment: environment,
                    url_base: production
                      ? 'https://faturamento-tiss.paas.sulamerica.com.br/tissws/'
                      : 'https://faturamento-tiss-develop.executivoslab.com.br/tissws/',
                    url_lote_guias: production
                      ? 'https://faturamento-tiss.paas.sulamerica.com.br/tissws/tissLoteGuiasV4_03_00'
                      : 'https://faturamento-tiss-develop.executivoslab.com.br/tissws/tissLoteGuiasV4_03_00',
                    url_status_protocolo: production
                      ? 'https://faturamento-tiss.paas.sulamerica.com.br/tissws/tissSolicitacaoStatusProtocoloV4_03_00'
                      : 'https://faturamento-tiss-develop.executivoslab.com.br/tissws/tissSolicitacaoStatusProtocoloV4_03_00',
                  }))
                  setDirty(true)
                }}
              >
                <option value="HOMOLOG">Homologação</option>
                <option value="PRODUCTION">Produção</option>
              </select>
            </Campo>
          </div>
        </section>
      )}
      {convenioId && isCarePlus && (
        <section className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950">
          <p className="font-bold">Care Plus · WebService TISS 4.03.00</p>
          <p className="mt-1 text-xs leading-5">
            Foram informados sete endpoints de produção. Não foi fornecido ambiente de homologação.
            O código de senha criptografada não substitui o login do prestador e deve ser
            conferido com a operadora antes de usar na autenticação TISS.
            O envio fica desativado até que as credenciais sejam cadastradas e o teste autorizado.
            A sincronização automática permanece desligada.
          </p>
        </section>
      )}
      {convenioId && unidadeId && isOrizon && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800">O canal Orizon/Direto é definido no padrão da operadora. Nesta unidade você altera credenciais, identidade do prestador e parâmetros específicos.</div>
      )}

      {convenioId && (
        <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
          <div className="space-y-5">
            <section className={cardClass}>
              <SectionTitle icon={Server} title="Endpoints" description="Informe a URL base e os serviços disponibilizados pela operadora. Somente HTTPS é aceito." />
              <div className="grid gap-4 p-5 md:grid-cols-2">
                <div className="md:col-span-2"><Campo label="URL base" required><input data-manual-id="tiss-config-url-base" className={inputClass} value={config.url_base} onChange={(e) => setField('url_base', e.target.value)} placeholder="https://wstiss.operadora.com.br/tiss/" /></Campo></div>
                <Campo label="Envio de lote"><input className={inputClass} value={config.url_lote_guias} onChange={(e) => setField('url_lote_guias', e.target.value)} /></Campo>
                {isCarePlus && <Campo label="Lote de anexos" hint={unidadeId ? 'Endpoint definido no padrão da operadora.' : ''}><input disabled={Boolean(unidadeId)} className={inputClass} value={config.url_lote_anexo || ''} onChange={(e) => setField('url_lote_anexo', e.target.value)} /></Campo>}
                <Campo label="Status do protocolo"><input className={inputClass} value={config.url_status_protocolo} onChange={(e) => setField('url_status_protocolo', e.target.value)} /></Campo>
                {isCarePlus && <Campo label="Cancelamento de guia" hint={unidadeId ? 'Endpoint definido no padrão da operadora.' : ''}><input disabled={Boolean(unidadeId)} className={inputClass} value={config.url_cancelamento || ''} onChange={(e) => setField('url_cancelamento', e.target.value)} /></Campo>}
                <Campo label="Status da autorização"><input className={inputClass} value={config.url_status_autorizacao} onChange={(e) => setField('url_status_autorizacao', e.target.value)} /></Campo>
                <Campo label="Elegibilidade"><input className={inputClass} value={config.url_verifica_elegibilidade} onChange={(e) => setField('url_verifica_elegibilidade', e.target.value)} /></Campo>
                <Campo label="Recurso de glosa"><input className={inputClass} value={config.url_recurso_glosa} onChange={(e) => setField('url_recurso_glosa', e.target.value)} /></Campo>
                <Campo label="Status do recurso"><input className={inputClass} value={config.url_status_recurso_glosa} onChange={(e) => setField('url_status_recurso_glosa', e.target.value)} /></Campo>
                <div className="md:col-span-2"><Campo label="Demonstrativos de retorno"><input className={inputClass} value={config.url_solicitacao_demonstrativo} onChange={(e) => setField('url_solicitacao_demonstrativo', e.target.value)} /></Campo></div>
              </div>
            </section>

            <section className={cardClass}>
              <SectionTitle icon={Building2} title="Identificação do prestador" description="Pode variar por unidade: CNPJ, código do prestador e identidade usada no contrato TISS." />
              <div className="grid gap-4 p-5 md:grid-cols-2">
                <Campo label="CNPJ do prestador"><input data-manual-id="tiss-config-cnpj" className={inputClass} value={config.cnpj_prestador} onChange={(e) => setField('cnpj_prestador', e.target.value)} /></Campo>
                <Campo label="Nome / razão social"><input className={inputClass} value={config.nome_prestador} onChange={(e) => setField('nome_prestador', e.target.value)} /></Campo>
                <div className="md:col-span-2"><Campo label="Código do prestador na operadora" hint="Este código também pode ser diferente entre unidades."><input data-manual-id="tiss-config-codigo-prestador" className={inputClass} value={config.codigo_prestador_operadora} onChange={(e) => setField('codigo_prestador_operadora', e.target.value)} /></Campo></div>
              </div>
            </section>
          </div>

          <div className="space-y-5">
            <section className={cardClass}>
              <SectionTitle icon={KeyRound} title="Autenticação" description="As credenciais desta unidade podem ser diferentes. Campos de segredo vazios preservam a credencial já configurada ou herdada." />
              <div className="space-y-4 p-5">
                <Campo label="Tipo de autenticação">
                  <select data-manual-id="tiss-config-auth" className={inputClass} value={config.auth_type} onChange={(e) => setField('auth_type', e.target.value)}>
                    {isOrizon ? <><option value="BASIC">Login + Chave de Transmissão</option><option value="CERTIFICATE">Certificado digital</option></> : isSulAmerica ? <option value="BASIC">Login + senha no cabeçalho TISS</option> : <><option value="NONE">Sem autenticação adicional</option><option value="BASIC">Basic / cabeçalho TISS</option><option value="API_KEY">API Key</option><option value="CERTIFICATE">Certificado digital (mTLS)</option><option value="OAUTH2">OAuth 2.0 Client Credentials</option></>}
                  </select>
                </Campo>
                {!isOrizon && !isSulAmerica && config.auth_type === 'BASIC' && <Campo label="Modo Basic"><select className={inputClass} value={config.basic_auth_mode || 'HTTP_BASIC'} onChange={(e) => setField('basic_auth_mode', e.target.value)}><option value="HTTP_BASIC">HTTP Basic</option><option value="TISS_HEADER">Somente loginSenhaPrestador TISS</option><option value="BOTH">HTTP Basic + cabeçalho TISS</option></select></Campo>}
                {isSulAmerica && <div className="rounded-xl border border-orange-200 bg-orange-50 p-3 text-xs text-orange-900">A SulAmérica usa <strong>loginPrestador</strong> e <strong>senhaPrestador</strong> dentro do cabeçalho TISS; HTTP Basic não é adicionado por este provider.</div>}
                {config.auth_type === 'BASIC' && <><Campo label={isOrizon ? 'Login Web Services Orizon' : 'Login'} hint={config.login_configurado ? 'Já existe login efetivo para este escopo. Preencha somente para substituir.' : 'Nenhum login salvo.'}><input className={inputClass} autoComplete="off" value={config.login} onChange={(e) => setField('login', e.target.value)} placeholder={config.login_configurado ? 'Configurado — deixe vazio para manter' : ''} /></Campo><Campo label={isOrizon ? 'Nova Chave de Transmissão' : 'Nova senha'} hint={config.senha_configurada ? 'Já existe credencial efetiva. Deixe vazio para manter.' : 'Nenhuma senha/chave salva.'}><div className="relative"><input type={showPassword ? 'text' : 'password'} className={`${inputClass} pr-11`} value={config.senha} onChange={(e) => setField('senha', e.target.value)} autoComplete="new-password" placeholder={config.senha_configurada ? '•••••••••••• — senha cadastrada' : ''} /><button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></Campo></>}
                {!isOrizon && config.auth_type === 'API_KEY' && <><Campo label="Header da API Key"><input className={inputClass} value={config.api_key_header} onChange={(e) => setField('api_key_header', e.target.value)} /></Campo><Campo label="Nova API Key" hint={config.api_key_configurada ? 'Já configurada. Deixe vazio para manter.' : ''}><input type="password" className={inputClass} value={config.api_key} onChange={(e) => setField('api_key', e.target.value)} /></Campo></>}
                {config.auth_type === 'CERTIFICATE' && <><Campo label="Certificado PFX/P12 ou PEM" hint={config.certificado_configurado ? 'Certificado efetivo já configurado; selecione outro somente para substituir.' : 'O arquivo é enviado ao servidor e não retorna ao navegador.'}><input type="file" accept=".pfx,.p12,.pem,application/x-pkcs12" className={inputClass} onChange={onCertificate} /></Campo><Campo label="Senha do certificado"><input type="password" className={inputClass} value={config.certificado_senha} onChange={(e) => setField('certificado_senha', e.target.value)} /></Campo><div className="flex gap-2 rounded-xl bg-blue-50 p-3 text-xs text-blue-700"><FileKey2 className="h-4 w-4 flex-none" />Certificado cliente usado somente no transporte seguro.</div></>}
                {!isOrizon && config.auth_type === 'OAUTH2' && <><Campo label="Token endpoint"><input className={inputClass} value={config.oauth_token_url} onChange={(e) => setField('oauth_token_url', e.target.value)} /></Campo><Campo label="Client ID"><input className={inputClass} value={config.oauth_client_id} onChange={(e) => setField('oauth_client_id', e.target.value)} /></Campo><Campo label="Novo Client Secret"><input type="password" className={inputClass} value={config.oauth_client_secret} onChange={(e) => setField('oauth_client_secret', e.target.value)} /></Campo><Campo label="Autenticação do client"><select className={inputClass} value={config.oauth_client_auth_method} onChange={(e) => setField('oauth_client_auth_method', e.target.value)}><option value="BASIC">HTTP Basic</option><option value="POST">client_secret_post</option></select></Campo></>}
              </div>
            </section>

            <section className={cardClass}>
              <SectionTitle icon={Zap} title="Padrão e sincronização" description="Defina o padrão TISS e quais retornos devem atualizar a conciliação automaticamente neste escopo." />
              <div className="space-y-4 p-5">
                <Campo label="Versão TISS preferencial"><select data-manual-id="tiss-config-versao" className={inputClass} value={config.versao_padrao} onChange={(e) => setField('versao_padrao', e.target.value)}>{versoesDisponiveis.map((version) => <option key={version} value={version}>{version}</option>)}</select></Campo>
                <Campo label="Timeout (segundos)"><input type="number" min="5" max="180" className={inputClass} value={config.timeout_segundos} onChange={(e) => setField('timeout_segundos', Number(e.target.value || 60))} /></Campo>
                <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-sm"><span><strong className="block text-slate-800">Integração ativa</strong><span className="text-xs text-slate-500">Permite chamadas TISS para este escopo.</span></span><input type="checkbox" checked={config.ativo} onChange={(e) => setField('ativo', e.target.checked)} className="h-4 w-4" /></label>
                {isSulAmerica ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-5 text-slate-600">
                    A documentação recebida permite acompanhar o lote pela <strong>consulta de status do protocolo</strong>. Demonstrativos de pagamento/análise e recurso permanecem desativados até recebermos documentação específica desses serviços.
                  </div>
                ) : (
                  <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-sm"><span><strong className="block text-slate-800">Sincronização automática</strong><span className="text-xs text-slate-500">Busca análise, pagamento e recursos da unidade correspondente.</span></span><input data-manual-id="tiss-config-sincronizacao" type="checkbox" checked={Boolean(config.sincronizacao_automatica)} onChange={(e) => setField('sincronizacao_automatica', e.target.checked)} className="h-4 w-4" /></label>
                )}
                {!isSulAmerica && config.sincronizacao_automatica && <><Campo label="Intervalo (minutos)"><input type="number" min="15" max="1440" className={inputClass} value={config.intervalo_sincronizacao_minutos} onChange={(e) => setField('intervalo_sincronizacao_minutos', Number(e.target.value || 60))} /></Campo><div className="space-y-2"><span className="text-sm font-semibold text-slate-700">Retornos automáticos</span>{[['ANALISE_CONTA', 'Análise de conta, guias e glosas'], ['PAGAMENTO', 'Pagamento / valor recebido'], ['RETORNO_RECURSO_GLOSA', 'Status e retorno de recurso']].map(([value, label]) => <label key={value} className="flex items-center gap-2 rounded-lg px-1 py-1.5 text-sm text-slate-700"><input type="checkbox" checked={config.tipos_demonstrativos.includes(value)} onChange={() => toggleDemo(value)} />{label}</label>)}</div>{config.tipos_demonstrativos.includes('PAGAMENTO') && <Campo label="Tipo TISS do demonstrativo de pagamento" hint="1 = pagamento médico; 3 = pagamento odontológico."><select className={inputClass} value={config.tipo_demonstrativo_pagamento_auto} onChange={(e) => setField('tipo_demonstrativo_pagamento_auto', e.target.value)}><option value="">Selecione</option><option value="1">1 — Pagamento</option><option value="3">3 — Pagamento odontológico</option></select></Campo>}</>}
              </div>
            </section>
          </div>
        </div>
      )}

      {convenioId && (
        <section className={`${cardClass} overflow-hidden`}>
          <SectionTitle icon={Wifi} title="Diagnóstico do WebService" description="O teste usa exatamente a credencial do escopo selecionado. Protocolo conhecido também valida a unidade da conciliação." />
          <div className="grid gap-5 p-5 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
            <Campo label="Protocolo para teste" hint={testReference?.numero_lote ? `Pré-carregado da conciliação/lote ${testReference.numero_lote}.` : 'Vazio = teste somente de transporte.'}><input className={inputClass} value={testProtocol} onChange={(e) => { setTestProtocol(e.target.value); setTestResult(null) }} /></Campo>
            <Campo label="Código do prestador" hint="Opcional quando o vínculo da conciliação já determina a identidade."><input className={inputClass} value={testProviderCode} onChange={(e) => { setTestProviderCode(e.target.value); setTestResult(null) }} /></Campo>
            <button data-manual-id="tiss-config-testar" type="button" onClick={testar} disabled={testing || saving || !canTest} className="inline-flex h-[42px] items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-5 text-sm font-semibold text-blue-700 transition hover:bg-blue-100 disabled:opacity-50">{testing ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Wifi className="h-4 w-4" />}{testProtocol.trim() ? 'Consultar protocolo' : 'Testar transporte'}</button>
          </div>
          {testResult && testResult.mode !== 'error' && <div className="mx-5 mb-5 grid gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900 sm:grid-cols-4"><div><span className="block text-emerald-600">HTTP</span><strong>{testResult.http_status ?? testResult.resultados?.[0]?.http_status ?? 'N/A'}</strong></div><div><span className="block text-emerald-600">Protocolo</span><strong>{testResult.protocolo || testProtocol || 'transporte'}</strong></div><div><span className="block text-emerald-600">Situação</span><strong>{testResult.situacao_formatada || formatarSituacaoProtocolo(testResult.situacao, testResult.situacao_label)}</strong></div><div><span className="block text-emerald-600">Unidade</span><strong>{unidadeSelecionada?.nome || (testResult.unidade_id ? 'Vinculada ao protocolo' : 'Padrão')}</strong></div></div>}
          {!canTest && <div className="mx-5 mb-5 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800"><AlertCircle className="h-4 w-4 flex-none" />Configure e salve um endpoint de status antes do teste.</div>}
        </section>
      )}

      <ConsultaProtocolosPendentesTiss tenantId={tenantAtual?.id} />

      {convenioId && (
        <div className="sticky bottom-4 z-20 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 px-2 text-xs text-slate-500">{dirty ? <><AlertCircle className="h-4 w-4 text-amber-500" /><span>Há alterações não salvas em {unidadeSelecionada?.nome || 'configuração padrão'}.</span></> : <><CheckCircle2 className="h-4 w-4 text-emerald-500" /><span>{scopeLabel} sincronizada com o servidor.</span></>}</div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setReloadRevision((value) => value + 1)} disabled={saving || testing} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"><RefreshCw className="h-4 w-4" />Recarregar</button>
            <button data-manual-id="tiss-config-salvar" type="button" onClick={salvar} disabled={saving || testing || !config.url_base || !dirty} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{unidadeId ? 'Salvar para unidade' : 'Salvar padrão'}</button>
          </div>
        </div>
      )}
    </div>
  )
}
