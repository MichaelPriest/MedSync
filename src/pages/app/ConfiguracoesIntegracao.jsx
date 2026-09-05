import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  FileKey2,
  KeyRound,
  Loader2,
  LockKeyhole,
  RefreshCw,
  Save,
  Server,
  ShieldCheck,
  Wifi,
} from 'lucide-react'
import OrizonProviderPanel from '../../components/integracoes/OrizonProviderPanel'
import { TISS_VERSOES_SUPORTADAS, TISS_VERSAO_PREFERENCIAL_ATUAL } from '../../utils/tissVersionRegistry'

const ORIZON_VERSOES = ['4.02.00', '4.03.00']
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
  url_base: '',
  url_lote_guias: '',
  url_status_protocolo: '',
  url_status_autorizacao: '',
  url_verifica_elegibilidade: '',
  url_recurso_glosa: '',
  url_solicitacao_demonstrativo: '',
  url_status_recurso_glosa: '',
  auth_type: 'BASIC',
  login: '',
  login_configurado: false,
  senha: '',
  api_key: '',
  api_key_header: 'X-API-Key',
  senha_configurada: false,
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
  login: '',
  senha: '',
  api_key: '',
  certificado_base64: '',
  certificado_senha: '',
  oauth_client_secret: '',
})

const invokeIntegracao = async (payload) => {
  const { data, error } = await supabase.functions.invoke('integracao-tiss', { body: payload })
  if (error) throw error
  if (!data?.success) throw new Error(data?.error || 'Falha na integração TISS.')
  return data.data
}

const Campo = ({ label, children, hint }) => (
  <label className="block space-y-1.5">
    <span className="text-sm font-medium text-gray-700">{label}</span>
    {children}
    {hint && <span className="block text-xs text-gray-500">{hint}</span>}
  </label>
)

const inputClass = 'w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100'

const fileToBase64 = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(String(reader.result || '').split(',').pop() || '')
  reader.onerror = () => reject(new Error('Não foi possível ler o certificado.'))
  reader.readAsDataURL(file)
})

export default function ConfiguracoesIntegracao() {
  const { tenantAtual } = useTenant()
  const [convenios, setConvenios] = useState([])
  const [convenioId, setConvenioId] = useState('')
  const [config, setConfig] = useState(CONFIG_VAZIA)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [reloadRevision, setReloadRevision] = useState(0)
  const [orizonProvider, setOrizonProvider] = useState(null)
  const [testProtocol, setTestProtocol] = useState('')
  const [testProviderCode, setTestProviderCode] = useState('')
  const [testReference, setTestReference] = useState(null)
  const [testResult, setTestResult] = useState(null)

  const convenioSelecionado = useMemo(
    () => convenios.find((item) => String(item.id) === String(convenioId)) || null,
    [convenios, convenioId],
  )
  const isOrizon = orizonProvider?.integration_provider === 'ORIZON'
  const versoesDisponiveis = isOrizon ? ORIZON_VERSOES : TISS_VERSOES_SUPORTADAS
  const canTest = Boolean(config.url_status_protocolo || config.url_base)

  useEffect(() => {
    let ativo = true
    const carregar = async () => {
      if (!tenantAtual?.id) {
        setConvenios([])
        setConvenioId('')
        setLoading(false)
        return
      }
      setLoading(true)
      const { data, error } = await supabase
        .from('convenios')
        .select('id, nome, registro_ans, codigo_ans, status')
        .eq('tenant_id', tenantAtual.id)
        .order('nome')
      if (!ativo) return
      if (error) {
        setFeedback({ type: 'error', message: `Erro ao carregar convênios: ${error.message}` })
        setConvenios([])
        setLoading(false)
        return
      }
      const lista = data || []
      setConvenios(lista)
      setConvenioId((atual) => atual || (lista[0]?.id ? String(lista[0].id) : ''))
      setLoading(false)
    }
    void carregar()
    return () => { ativo = false }
  }, [tenantAtual?.id])

  useEffect(() => {
    let ativo = true
    const carregarConfig = async () => {
      if (!convenioId) {
        setConfig(CONFIG_VAZIA)
        setOrizonProvider(null)
        return
      }
      setLoading(true)
      setFeedback(null)
      try {
        const data = await invokeIntegracao({ acao: 'obter_configuracao', convenio_id: convenioId })
        if (ativo) setConfig(normalizarConfig(data))
      } catch (error) {
        if (ativo) {
          const mensagem = String(error?.message || '')
          setConfig(CONFIG_VAZIA)
          if (!/não configurada|não encontrado|404/i.test(mensagem)) {
            setFeedback({ type: 'error', message: mensagem || 'Erro ao carregar integração.' })
          }
        }
      } finally {
        if (ativo) setLoading(false)
      }
    }
    void carregarConfig()
    return () => { ativo = false }
  }, [convenioId, reloadRevision])

  useEffect(() => {
    let ativo = true
    const carregarReferenciaTeste = async () => {
      setTestProtocol('')
      setTestProviderCode('')
      setTestReference(null)
      setTestResult(null)
      if (!tenantAtual?.id || !convenioId) return

      const { data, error } = await supabase
        .from('conciliacoes')
        .select('id, protocolo, numero_lote, codigo_prestador_operadora, updated_at')
        .eq('tenant_id', tenantAtual.id)
        .eq('convenio_id', convenioId)
        .not('protocolo', 'is', null)
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (!ativo || error || !data) return
      const protocolo = String(data.protocolo || '').trim()
      const codigo = String(data.codigo_prestador_operadora || '').trim()
      setTestProtocol(protocolo)
      setTestProviderCode(codigo)
      setTestReference({
        conciliacao_id: data.id,
        numero_lote: data.numero_lote || '',
        updated_at: data.updated_at || null,
      })
    }

    void carregarReferenciaTeste()
    return () => { ativo = false }
  }, [tenantAtual?.id, convenioId])

  useEffect(() => {
    if (isOrizon && !ORIZON_VERSOES.includes(config.versao_padrao)) {
      setConfig((current) => ({ ...current, versao_padrao: orizonProvider?.versao_padrao || '4.03.00' }))
    }
  }, [isOrizon, orizonProvider?.versao_padrao, config.versao_padrao])

  const setField = (key, value) => setConfig((atual) => ({ ...atual, [key]: value }))

  const toggleDemo = (type) => setConfig((current) => ({
    ...current,
    tipos_demonstrativos: current.tipos_demonstrativos.includes(type)
      ? current.tipos_demonstrativos.filter((item) => item !== type)
      : [...current.tipos_demonstrativos, type],
  }))

  const onCertificate = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      const base64 = await fileToBase64(file)
      setConfig((current) => ({ ...current, certificado_base64: base64 }))
      setFeedback({ type: 'success', message: `Certificado ${file.name} carregado para envio seguro ao servidor.` })
    } catch (error) {
      setFeedback({ type: 'error', message: error.message })
    }
  }

  const salvar = async () => {
    if (!convenioId) return
    setSaving(true)
    setFeedback(null)
    try {
      const payload = {
        ...config,
        timeout_segundos: Number(config.timeout_segundos || 60),
        intervalo_sincronizacao_minutos: Number(config.intervalo_sincronizacao_minutos || 60),
        versoes_aceitas: isOrizon ? ORIZON_VERSOES : config.versoes_aceitas,
      }
      delete payload.login_configurado
      for (const key of ['login', 'senha', 'api_key', 'certificado_base64', 'certificado_senha', 'oauth_client_secret']) {
        if (!payload[key]) delete payload[key]
      }
      const data = await invokeIntegracao({ acao: 'salvar_configuracao', convenio_id: convenioId, config: payload })
      setConfig(normalizarConfig(data))
      setFeedback({ type: 'success', message: isOrizon ? 'Configuração Orizon/TISS salva com segurança.' : 'Configuração TISS salva com segurança.' })
    } catch (error) {
      setFeedback({ type: 'error', message: error?.message || 'Erro ao salvar configuração.' })
    } finally {
      setSaving(false)
    }
  }

  const testar = async () => {
    if (!convenioId) {
      setFeedback({ type: 'error', message: 'Selecione um convênio antes de testar.' })
      return
    }
    if (!canTest) {
      setFeedback({ type: 'error', message: 'Configure o endpoint de status do protocolo ou a URL base antes de testar.' })
      return
    }

    setTesting(true)
    setFeedback(null)
    setTestResult(null)
    try {
      if (testProtocol.trim()) {
        const result = await invokeIntegracao({
          acao: 'consultar_status_protocolo',
          convenio_id: convenioId,
          numero_protocolo: testProtocol.trim(),
          ...(testProviderCode.trim() ? { codigo_prestador_operadora: testProviderCode.trim() } : {}),
        })
        const situacao = formatarSituacaoProtocolo(result?.situacao, result?.situacao_label)
        setTestResult({ mode: 'protocol', ...result, situacao_formatada: situacao, codigo_prestador_operadora: testProviderCode.trim() || null })
        setFeedback({
          type: 'success',
          message: `A chamada chegou ao webservice e recebeu resposta HTTP ${result?.http_status ?? 'N/A'}${result?.situacao ? ` — situação ${situacao}` : ''}.`,
        })
        return
      }

      const result = await invokeIntegracao({ acao: 'testar_conexao', convenio_id: convenioId })
      const resultados = Array.isArray(result?.resultados) ? result.resultados : []
      if (!result?.ok) throw new Error('O webservice não retornou uma resposta TISS/SOAP reconhecível.')
      setTestResult({ mode: 'transport', ...result })
      const resumo = resultados.length
        ? resultados.map((item) => `${item.codigo_prestador_operadora || 'prestador'}: HTTP ${item.http_status ?? 'N/A'}`).join(' · ')
        : 'resposta recebida'
      setFeedback({ type: 'success', message: `Transporte TISS validado via ${isOrizon ? 'Orizon/Fature' : result.auth_type || config.auth_type}: ${resumo}.` })
    } catch (error) {
      setTestResult({ mode: 'error', error: error?.message || 'Falha no teste de conexão.' })
      setFeedback({ type: 'error', message: error?.message || 'Falha no teste de conexão.' })
    } finally {
      setTesting(false)
    }
  }

  if (loading && convenios.length === 0) {
    return <div className="flex min-h-[420px] items-center justify-center"><div className="flex items-center gap-3 text-gray-600"><Loader2 className="h-5 w-5 animate-spin text-blue-600" />Carregando integrações...</div></div>
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-50 p-2.5 text-blue-700"><ShieldCheck className="h-6 w-6" /></div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Integrações TISS</h1>
            <p className="mt-1 text-sm text-gray-500">Webservice direto de operadora ou Orizon/Fature, com isolamento por convênio.</p>
          </div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <div className="flex items-center gap-2 font-medium"><LockKeyhole className="h-4 w-4" />Credenciais protegidas</div>
          <p className="mt-1 text-xs text-emerald-700">Segredos e certificado gravados nunca são devolvidos ao navegador.</p>
        </div>
      </div>

      {feedback && (
        <div className={`flex items-start gap-3 rounded-xl border p-4 ${feedback.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>
          {feedback.type === 'success' ? <CheckCircle2 className="mt-0.5 h-5 w-5 flex-none" /> : <AlertCircle className="mt-0.5 h-5 w-5 flex-none" />}
          <span className="text-sm">{feedback.message}</span>
        </div>
      )}

      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <Campo label="Convênio / Operadora">
          <select value={convenioId} onChange={(event) => { setConvenioId(event.target.value); setOrizonProvider(null); setTestResult(null) }} className={inputClass}>
            {convenios.length === 0 && <option value="">Nenhum convênio cadastrado</option>}
            {convenios.map((convenio) => <option key={convenio.id} value={convenio.id}>{convenio.nome}{convenio.registro_ans ? ` — ANS ${convenio.registro_ans}` : ''}</option>)}
          </select>
        </Campo>
        {convenioSelecionado && (
          <div className="mt-3 flex flex-wrap gap-2 text-xs text-gray-500">
            <span className="rounded-lg bg-gray-100 px-2 py-1">{convenioSelecionado.nome}</span>
            <span className="rounded-lg bg-gray-100 px-2 py-1">Status: {convenioSelecionado.status || 'N/A'}</span>
            {isOrizon && <span className="rounded-lg bg-blue-100 px-2 py-1 font-medium text-blue-700">Orizon/Fature {orizonProvider?.versao_padrao}</span>}
          </div>
        )}
      </div>

      {convenioId && (
        <OrizonProviderPanel
          convenioId={convenioId}
          onProviderChange={setOrizonProvider}
          onApplied={() => setReloadRevision((value) => value + 1)}
        />
      )}

      {convenioId && (
        <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr]">
          <div className="space-y-6">
            <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="mb-5 flex items-center gap-2"><Server className="h-5 w-5 text-blue-600" /><h2 className="font-semibold text-gray-900">Endpoints</h2></div>
              {isOrizon && <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-700">Lote, status, demonstrativos e recursos abaixo foram preenchidos pelo preset Orizon. Status de autorização e elegibilidade só devem ser preenchidos se a operadora fornecer endpoints próprios fora do manual Fature.</div>}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="md:col-span-2"><Campo label="URL base *" hint="Obrigatoriamente HTTPS."><input className={inputClass} value={config.url_base} onChange={(event) => setField('url_base', event.target.value)} placeholder="https://wstiss.operadora.com.br/tiss/" /></Campo></div>
                <Campo label="Envio de lote"><input className={inputClass} value={config.url_lote_guias} onChange={(event) => setField('url_lote_guias', event.target.value)} /></Campo>
                <Campo label="Status do protocolo"><input className={inputClass} value={config.url_status_protocolo} onChange={(event) => setField('url_status_protocolo', event.target.value)} /></Campo>
                <Campo label="Status da autorização"><input className={inputClass} value={config.url_status_autorizacao} onChange={(event) => setField('url_status_autorizacao', event.target.value)} /></Campo>
                <Campo label="Elegibilidade"><input className={inputClass} value={config.url_verifica_elegibilidade} onChange={(event) => setField('url_verifica_elegibilidade', event.target.value)} /></Campo>
                <Campo label="Recurso de glosa"><input className={inputClass} value={config.url_recurso_glosa} onChange={(event) => setField('url_recurso_glosa', event.target.value)} /></Campo>
                <Campo label="Status do recurso"><input className={inputClass} value={config.url_status_recurso_glosa} onChange={(event) => setField('url_status_recurso_glosa', event.target.value)} /></Campo>
                <div className="md:col-span-2"><Campo label="Demonstrativos de retorno"><input className={inputClass} value={config.url_solicitacao_demonstrativo} onChange={(event) => setField('url_solicitacao_demonstrativo', event.target.value)} /></Campo></div>
              </div>
            </section>

            <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="mb-5 flex items-center gap-2"><Building2 className="h-5 w-5 text-blue-600" /><h2 className="font-semibold text-gray-900">Identificação do prestador</h2></div>
              <div className="grid gap-4 md:grid-cols-2">
                <Campo label="CNPJ do prestador"><input className={inputClass} value={config.cnpj_prestador} onChange={(event) => setField('cnpj_prestador', event.target.value)} /></Campo>
                <Campo label="Nome / razão social"><input className={inputClass} value={config.nome_prestador} onChange={(event) => setField('nome_prestador', event.target.value)} /></Campo>
                <div className="md:col-span-2"><Campo label="Código do prestador na operadora"><input className={inputClass} value={config.codigo_prestador_operadora} onChange={(event) => setField('codigo_prestador_operadora', event.target.value)} /></Campo></div>
              </div>
            </section>
          </div>

          <div className="space-y-6">
            <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="mb-5 flex items-center gap-2"><KeyRound className="h-5 w-5 text-blue-600" /><h2 className="font-semibold text-gray-900">Autenticação</h2></div>
              <div className="space-y-4">
                <Campo label="Tipo">
                  <select className={inputClass} value={config.auth_type} onChange={(event) => setField('auth_type', event.target.value)}>
                    {isOrizon ? <><option value="BASIC">Login + Chave de Transmissão</option><option value="CERTIFICATE">Certificado digital</option></> : <><option value="NONE">Sem autenticação adicional</option><option value="BASIC">Basic Authentication</option><option value="API_KEY">API Key</option><option value="CERTIFICATE">Certificado digital (mTLS)</option><option value="OAUTH2">OAuth 2.0 Client Credentials</option></>}
                  </select>
                </Campo>

                {config.auth_type === 'BASIC' && (
                  <>
                    <Campo label={isOrizon ? 'Login Web Services Orizon' : 'Login'} hint={config.login_configurado ? 'Login já configurado. Digite somente para substituir.' : 'Nenhum login salvo.'}><input className={inputClass} autoComplete="off" value={config.login} onChange={(event) => setField('login', event.target.value)} placeholder={config.login_configurado ? 'Configurado — deixe em branco para manter' : ''} /></Campo>
                    <Campo label={isOrizon ? 'Nova Chave de Transmissão' : 'Nova senha'} hint={config.senha_configurada ? `Já existe ${isOrizon ? 'uma chave' : 'uma senha'} salva. Deixe em branco para manter.` : `Nenhuma ${isOrizon ? 'chave' : 'senha'} salva.`}>
                      <div className="relative"><input type={showPassword ? 'text' : 'password'} autoComplete="new-password" className={`${inputClass} pr-10`} value={config.senha} onChange={(event) => setField('senha', event.target.value)} /><button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div>
                    </Campo>
                    {isOrizon && <div className="rounded-xl bg-blue-50 p-3 text-xs text-blue-700">A Chave de Transmissão é transformada em MD5 somente no servidor antes de entrar em <code>loginSenhaPrestador</code>.</div>}
                  </>
                )}

                {!isOrizon && config.auth_type === 'API_KEY' && <><Campo label="Header da API Key"><input className={inputClass} value={config.api_key_header} onChange={(event) => setField('api_key_header', event.target.value)} /></Campo><Campo label="Nova API Key" hint={config.api_key_configurada ? 'Já existe uma chave salva. Deixe em branco para mantê-la.' : 'Nenhuma chave salva.'}><input type="password" className={inputClass} value={config.api_key} onChange={(event) => setField('api_key', event.target.value)} /></Campo></>}

                {config.auth_type === 'CERTIFICATE' && (
                  <div className="space-y-4">
                    <Campo label="Certificado PFX/P12 ou PEM" hint={config.certificado_configurado ? 'Certificado já configurado. Selecione outro apenas para substituí-lo.' : 'O arquivo é enviado ao servidor e não volta ao navegador.'}><input type="file" accept=".pfx,.p12,.pem,application/x-pkcs12" className={inputClass} onChange={onCertificate} /></Campo>
                    <Campo label="Senha do certificado"><input type="password" className={inputClass} value={config.certificado_senha} onChange={(event) => setField('certificado_senha', event.target.value)} placeholder={config.certificado_configurado ? 'Deixe em branco para manter' : ''} /></Campo>
                    <div className="flex items-start gap-2 rounded-xl bg-blue-50 p-3 text-xs text-blue-700"><FileKey2 className="mt-0.5 h-4 w-4 flex-none" />{isOrizon ? 'A Orizon permite certificado digital em substituição ao login/chave quando acordado no processo de implantação.' : 'mTLS usa o certificado cliente no transporte HTTPS para a operadora.'}</div>
                  </div>
                )}

                {!isOrizon && config.auth_type === 'OAUTH2' && (
                  <div className="space-y-4">
                    <Campo label="Token endpoint"><input className={inputClass} value={config.oauth_token_url} onChange={(event) => setField('oauth_token_url', event.target.value)} placeholder="https://operadora/oauth/token" /></Campo>
                    <Campo label="Client ID"><input className={inputClass} value={config.oauth_client_id} onChange={(event) => setField('oauth_client_id', event.target.value)} /></Campo>
                    <Campo label="Novo Client Secret" hint={config.oauth_client_secret_configurado ? 'Já existe um segredo salvo. Deixe em branco para mantê-lo.' : ''}><input type="password" className={inputClass} value={config.oauth_client_secret} onChange={(event) => setField('oauth_client_secret', event.target.value)} /></Campo>
                    <Campo label="Autenticação do client"><select className={inputClass} value={config.oauth_client_auth_method} onChange={(event) => setField('oauth_client_auth_method', event.target.value)}><option value="BASIC">HTTP Basic</option><option value="POST">client_secret_post</option></select></Campo>
                    <Campo label="Scope (opcional)"><input className={inputClass} value={config.oauth_scope} onChange={(event) => setField('oauth_scope', event.target.value)} /></Campo>
                    <Campo label="Audience (opcional)"><input className={inputClass} value={config.oauth_audience} onChange={(event) => setField('oauth_audience', event.target.value)} /></Campo>
                  </div>
                )}
              </div>
            </section>

            <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <h2 className="mb-5 font-semibold text-gray-900">Padrão e sincronização</h2>
              <div className="space-y-4">
                <Campo label="Versão TISS preferencial" hint={`Compatibilidade neste canal: ${versoesDisponiveis.join(' · ')}`}><select className={inputClass} value={config.versao_padrao} onChange={(event) => setField('versao_padrao', event.target.value)}>{versoesDisponiveis.map((versao) => <option key={versao} value={versao}>{versao}</option>)}</select></Campo>
                <Campo label="Timeout (segundos)"><input type="number" min="5" max="180" className={inputClass} value={config.timeout_segundos} onChange={(event) => setField('timeout_segundos', event.target.value)} /></Campo>
                <label className="flex items-center gap-3 rounded-xl border p-3 text-sm"><input type="checkbox" checked={config.ativo} onChange={(event) => setField('ativo', event.target.checked)} />Integração ativa</label>
                <label className="flex items-start gap-3 rounded-xl border p-3 text-sm"><input type="checkbox" checked={Boolean(config.sincronizacao_automatica)} onChange={(event) => setField('sincronizacao_automatica', event.target.checked)} /><span><span className="block font-medium">Sincronização automática</span><span className="block text-xs text-gray-500">O worker TISS consulta a operadora e guarda os retornos na fila privada.</span></span></label>
                {config.sincronizacao_automatica && (
                  <>
                    <Campo label="Intervalo (minutos)"><input type="number" min="15" max="1440" className={inputClass} value={config.intervalo_sincronizacao_minutos} onChange={(event) => setField('intervalo_sincronizacao_minutos', Number(event.target.value || 60))} /></Campo>
                    <div className="space-y-2"><span className="text-sm font-medium text-gray-700">Tipos automáticos</span>{[['ANALISE_CONTA', 'Análise de conta / glosas'], ['PAGAMENTO', 'Pagamento'], ['RETORNO_RECURSO_GLOSA', 'Status / retorno de recurso']].map(([value, label]) => <label key={value} className="flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" checked={config.tipos_demonstrativos.includes(value)} onChange={() => toggleDemo(value)} />{label}</label>)}</div>
                    {config.tipos_demonstrativos.includes('PAGAMENTO') && <Campo label="Tipo TISS do demonstrativo de pagamento" hint="Use o domínio exigido pela operadora para solicitação automática."><input className={inputClass} value={config.tipo_demonstrativo_pagamento_auto} onChange={(event) => setField('tipo_demonstrativo_pagamento_auto', event.target.value)} /></Campo>}
                  </>
                )}
                {config.ultima_sincronizacao_em && <div className={`rounded-xl p-3 text-xs ${config.ultima_sincronizacao_status === 'sucesso' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>Última sincronização: {new Date(config.ultima_sincronizacao_em).toLocaleString('pt-BR')} — {config.ultima_sincronizacao_status || 'sem status'}</div>}
              </div>
            </section>

            <section className="rounded-2xl border border-blue-200 bg-blue-50/40 p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-gray-900">Teste do webservice</h2>
                  <p className="mt-1 text-xs text-gray-600">Consulta um protocolo real quando disponível. Assim é possível confirmar que o clique chegou ao backend, qual código de prestador foi usado e qual resposta a operadora devolveu.</p>
                </div>
                <Wifi className="h-5 w-5 flex-none text-blue-600" />
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <Campo label="Protocolo para teste" hint={testReference?.numero_lote ? `Pré-carregado da conciliação/lote ${testReference.numero_lote}.` : 'Se ficar vazio, o MedSync executa apenas o teste de transporte.'}>
                  <input className={inputClass} value={testProtocol} onChange={(event) => { setTestProtocol(event.target.value); setTestResult(null) }} placeholder="Número de protocolo real" />
                </Campo>
                <Campo label="Código do prestador" hint="Opcional quando o protocolo já está vinculado a uma conciliação com identidade definida.">
                  <input className={inputClass} value={testProviderCode} onChange={(event) => { setTestProviderCode(event.target.value); setTestResult(null) }} placeholder="Ex.: 975249" />
                </Campo>
              </div>

              {Array.isArray(orizonProvider?.prestador_codigos) && orizonProvider.prestador_codigos.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {orizonProvider.prestador_codigos.map((item) => (
                    <button key={`${item.codigo}-${item.escopo}`} type="button" onClick={() => setTestProviderCode(String(item.codigo || ''))} className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${String(testProviderCode) === String(item.codigo) ? 'border-blue-300 bg-blue-100 text-blue-800' : 'border-gray-200 bg-white text-gray-600'}`}>
                      {item.escopo || 'PRESTADOR'} · {item.codigo}
                    </button>
                  ))}
                </div>
              )}

              {!canTest && (
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 flex-none" />
                  <span>Teste indisponível: configure a URL base ou o endpoint de status do protocolo e salve antes de continuar.</span>
                </div>
              )}

              {testResult && testResult.mode !== 'error' && (
                <div className="mt-4 grid gap-2 rounded-xl border border-emerald-200 bg-white p-3 text-xs text-gray-700 sm:grid-cols-2">
                  <div><span className="font-semibold">HTTP:</span> {testResult.http_status ?? testResult.resultados?.[0]?.http_status ?? 'N/A'}</div>
                  <div><span className="font-semibold">Protocolo:</span> {testResult.protocolo || testProtocol || 'teste de transporte'}</div>
                  <div><span className="font-semibold">Situação:</span> {testResult.situacao_formatada || formatarSituacaoProtocolo(testResult.situacao, testResult.situacao_label)}</div>
                  <div><span className="font-semibold">Prestador:</span> {testResult.codigo_prestador_operadora || testProviderCode || 'resolvido pelo servidor'}</div>
                </div>
              )}
            </section>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button type="button" onClick={testar} disabled={testing || saving} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border bg-white px-4 py-2.5 text-sm font-medium text-gray-700 disabled:opacity-50" title={!canTest ? 'Configure o endpoint de status ou a URL base para testar.' : ''}>{testing ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Wifi className="h-4 w-4" />}{testProtocol.trim() ? 'Consultar protocolo' : 'Testar transporte'}</button>
              <button type="button" onClick={salvar} disabled={saving || testing || !config.url_base} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Salvar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}