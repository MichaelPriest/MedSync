import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import { AlertCircle, Building2, CheckCircle2, Eye, EyeOff, KeyRound, Loader2, LockKeyhole, RefreshCw, Save, Server, ShieldCheck, Wifi } from 'lucide-react'
import { TISS_VERSOES_SUPORTADAS, TISS_VERSAO_PREFERENCIAL_ATUAL } from '../../utils/tissVersionRegistry'

const CONFIG_VAZIA = {
  url_base: '', url_lote_guias: '', url_status_protocolo: '', url_status_autorizacao: '',
  url_verifica_elegibilidade: '', url_recurso_glosa: '', url_solicitacao_demonstrativo: '', url_status_recurso_glosa: '',
  auth_type: 'BASIC', login: '', senha: '', api_key: '', senha_configurada: false, api_key_configurada: false,
  cnpj_prestador: '', nome_prestador: '', registro_ans_prestador: '', codigo_prestador_operadora: '',
  versao_padrao: TISS_VERSAO_PREFERENCIAL_ATUAL, versoes_aceitas: TISS_VERSOES_SUPORTADAS, timeout_segundos: 60, ativo: true,
  sincronizacao_automatica: false, intervalo_sincronizacao_minutos: 60, tipos_demonstrativos: ['ANALISE_CONTA', 'PAGAMENTO', 'RETORNO_RECURSO_GLOSA']
}

const normalizarConfig = (data) => ({ ...CONFIG_VAZIA, ...(data || {}), senha: '', api_key: '' })

const invokeIntegracao = async (payload) => {
  const { data, error } = await supabase.functions.invoke('integracao-convenio', { body: payload })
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

  const convenioSelecionado = useMemo(
    () => convenios.find((item) => String(item.id) === String(convenioId)) || null,
    [convenios, convenioId]
  )

  useEffect(() => {
    let ativo = true
    const carregar = async () => {
      if (!tenantAtual?.id) { setConvenios([]); setConvenioId(''); setLoading(false); return }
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
    carregar()
    return () => { ativo = false }
  }, [tenantAtual?.id])

  useEffect(() => {
    let ativo = true
    const carregarConfig = async () => {
      if (!convenioId) { setConfig(CONFIG_VAZIA); return }
      setLoading(true)
      setFeedback(null)
      try {
        const data = await invokeIntegracao({ acao: 'obter_configuracao', convenio_id: convenioId })
        if (ativo) setConfig(normalizarConfig(data))
      } catch (error) {
        if (ativo) {
          const mensagem = String(error?.message || '')
          setConfig(CONFIG_VAZIA)
          if (!/não configurada|não encontrado|404/i.test(mensagem)) setFeedback({ type: 'error', message: mensagem || 'Erro ao carregar integração.' })
        }
      } finally {
        if (ativo) setLoading(false)
      }
    }
    carregarConfig()
    return () => { ativo = false }
  }, [convenioId])

  const setField = (key, value) => setConfig((atual) => ({ ...atual, [key]: value }))

  const salvar = async () => {
    if (!convenioId) return
    setSaving(true)
    setFeedback(null)
    try {
      const payload = { ...config, timeout_segundos: Number(config.timeout_segundos || 60) }
      if (!payload.senha) delete payload.senha
      if (!payload.api_key) delete payload.api_key
      const data = await invokeIntegracao({ acao: 'salvar_configuracao', convenio_id: convenioId, config: payload })
      setConfig(normalizarConfig(data))
      setFeedback({ type: 'success', message: 'Configuração salva com segurança.' })
    } catch (error) {
      setFeedback({ type: 'error', message: error?.message || 'Erro ao salvar configuração.' })
    } finally { setSaving(false) }
  }

  const testar = async () => {
    if (!convenioId) return
    setTesting(true)
    setFeedback(null)
    try {
      const result = await invokeIntegracao({ acao: 'testar_conexao', convenio_id: convenioId })
      if (!result?.ok) throw new Error(`Web service respondeu HTTP ${result?.http_status ?? 'N/A'}.`)
      setFeedback({ type: 'success', message: `Conexão TISS validada (HTTP ${result.http_status}).` })
    } catch (error) {
      setFeedback({ type: 'error', message: error?.message || 'Falha no teste de conexão.' })
    } finally { setTesting(false) }
  }

  if (loading && convenios.length === 0) {
    return <div className="flex min-h-[420px] items-center justify-center"><div className="flex items-center gap-3 text-gray-600"><Loader2 className="h-5 w-5 animate-spin text-blue-600" />Carregando integrações...</div></div>
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-50 p-2.5 text-blue-700"><ShieldCheck className="h-6 w-6" /></div>
          <div><h1 className="text-2xl font-bold text-gray-900">Integrações TISS</h1><p className="mt-1 text-sm text-gray-500">Credenciais são armazenadas e utilizadas somente no servidor.</p></div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <div className="flex items-center gap-2 font-medium"><LockKeyhole className="h-4 w-4" />Modo seguro ativo</div>
          <p className="mt-1 text-xs text-emerald-700">Senha e API Key gravadas nunca são retornadas ao navegador.</p>
        </div>
      </div>

      {feedback && <div className={`flex items-start gap-3 rounded-xl border p-4 ${feedback.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>{feedback.type === 'success' ? <CheckCircle2 className="mt-0.5 h-5 w-5 flex-none" /> : <AlertCircle className="mt-0.5 h-5 w-5 flex-none" />}<span className="text-sm">{feedback.message}</span></div>}

      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <Campo label="Convênio / Operadora"><select value={convenioId} onChange={(e) => setConvenioId(e.target.value)} className={inputClass}>{convenios.length === 0 && <option value="">Nenhum convênio cadastrado</option>}{convenios.map((c) => <option key={c.id} value={c.id}>{c.nome}{c.registro_ans ? ` — ANS ${c.registro_ans}` : ''}</option>)}</select></Campo>
        {convenioSelecionado && <div className="mt-3 flex flex-wrap gap-2 text-xs text-gray-500"><span className="rounded-lg bg-gray-100 px-2 py-1">{convenioSelecionado.nome}</span><span className="rounded-lg bg-gray-100 px-2 py-1">Status: {convenioSelecionado.status || 'N/A'}</span></div>}
      </div>

      {convenioId && <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="mb-5 flex items-center gap-2"><Server className="h-5 w-5 text-blue-600" /><h2 className="font-semibold text-gray-900">Endpoints</h2></div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2"><Campo label="URL base *" hint="Obrigatoriamente HTTPS."><input className={inputClass} value={config.url_base} onChange={(e) => setField('url_base', e.target.value)} placeholder="https://wstiss.operadora.com.br/tiss/" /></Campo></div>
              <Campo label="Envio de lote"><input className={inputClass} value={config.url_lote_guias} onChange={(e) => setField('url_lote_guias', e.target.value)} /></Campo>
              <Campo label="Status do protocolo"><input className={inputClass} value={config.url_status_protocolo} onChange={(e) => setField('url_status_protocolo', e.target.value)} /></Campo>
              <Campo label="Status da autorização"><input className={inputClass} value={config.url_status_autorizacao} onChange={(e) => setField('url_status_autorizacao', e.target.value)} /></Campo>
              <Campo label="Elegibilidade"><input className={inputClass} value={config.url_verifica_elegibilidade} onChange={(e) => setField('url_verifica_elegibilidade', e.target.value)} /></Campo>
              <Campo label="Recurso de glosa"><input className={inputClass} value={config.url_recurso_glosa} onChange={(e) => setField('url_recurso_glosa', e.target.value)} placeholder="Endpoint tissRecursoGlosa" /></Campo>
              <Campo label="Status do recurso de glosa"><input className={inputClass} value={config.url_status_recurso_glosa} onChange={(e) => setField('url_status_recurso_glosa', e.target.value)} placeholder="Endpoint tissSolicitacaoStatusRecursoGlosa" /></Campo>
              <div className="md:col-span-2"><Campo label="Solicitação de demonstrativos de retorno" hint="Usado para receber demonstrativos de análise de conta/glosas e de pagamento."><input className={inputClass} value={config.url_solicitacao_demonstrativo} onChange={(e) => setField('url_solicitacao_demonstrativo', e.target.value)} placeholder="Endpoint tissSolicitacaoDemonstrativoRetorno" /></Campo></div>
            </div>
          </section>

          <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="mb-5 flex items-center gap-2"><Building2 className="h-5 w-5 text-blue-600" /><h2 className="font-semibold text-gray-900">Identificação do prestador</h2></div>
            <div className="grid gap-4 md:grid-cols-2">
              <Campo label="CNPJ do prestador"><input className={inputClass} value={config.cnpj_prestador} onChange={(e) => setField('cnpj_prestador', e.target.value)} /></Campo>
              <Campo label="Nome / razão social do prestador"><input className={inputClass} value={config.nome_prestador} onChange={(e) => setField('nome_prestador', e.target.value)} /></Campo>
              <div className="md:col-span-2"><Campo label="Código do prestador na operadora"><input className={inputClass} value={config.codigo_prestador_operadora} onChange={(e) => setField('codigo_prestador_operadora', e.target.value)} /></Campo></div>
              <div className="md:col-span-2"><p className="text-xs text-gray-500">O registro ANS da operadora é obtido do cadastro do convênio; não precisa ser duplicado nesta integração.</p></div>
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="mb-5 flex items-center gap-2"><KeyRound className="h-5 w-5 text-blue-600" /><h2 className="font-semibold text-gray-900">Autenticação</h2></div>
            <div className="space-y-4">
              <Campo label="Tipo"><select className={inputClass} value={config.auth_type} onChange={(e) => setField('auth_type', e.target.value)}><option value="BASIC">Basic Authentication</option><option value="API_KEY">API Key</option><option value="CERTIFICATE">Certificado Digital</option><option value="OAUTH2">OAuth 2.0</option></select></Campo>
              {config.auth_type === 'BASIC' && <><Campo label="Login"><input className={inputClass} autoComplete="off" value={config.login} onChange={(e) => setField('login', e.target.value)} /></Campo><Campo label="Nova senha" hint={config.senha_configurada ? 'Já existe uma senha salva. Deixe em branco para mantê-la.' : 'Nenhuma senha salva.'}><div className="relative"><input type={showPassword ? 'text' : 'password'} autoComplete="new-password" className={`${inputClass} pr-10`} value={config.senha} onChange={(e) => setField('senha', e.target.value)} placeholder={config.senha_configurada ? '••••••••••••' : 'Informe a senha'} /><button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></Campo></>}
              {config.auth_type === 'API_KEY' && <Campo label="Nova API Key" hint={config.api_key_configurada ? 'Já existe uma API Key salva. Deixe em branco para mantê-la.' : 'Nenhuma API Key salva.'}><input type="password" autoComplete="new-password" className={inputClass} value={config.api_key} onChange={(e) => setField('api_key', e.target.value)} placeholder={config.api_key_configurada ? '••••••••••••' : 'Informe a API Key'} /></Campo>}
            </div>
          </section>

          <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <h2 className="mb-5 font-semibold text-gray-900">Padrão e execução</h2>
            <div className="space-y-4">
              <Campo label="Versão TISS preferencial" hint={`Compatibilidade histórica: ${TISS_VERSOES_SUPORTADAS.join(' · ')}`}><select className={inputClass} value={config.versao_padrao} onChange={(e) => setField('versao_padrao', e.target.value)}>{TISS_VERSOES_SUPORTADAS.map((versao) => <option key={versao} value={versao}>{versao}</option>)}</select></Campo>
              <Campo label="Timeout (segundos)"><input type="number" min="5" max="180" className={inputClass} value={config.timeout_segundos} onChange={(e) => setField('timeout_segundos', e.target.value)} /></Campo>
              <label className="flex items-center gap-3 rounded-xl border border-gray-200 p-3 text-sm text-gray-700"><input type="checkbox" checked={config.ativo} onChange={(e) => setField('ativo', e.target.checked)} className="h-4 w-4 rounded border-gray-300 text-blue-600" />Integração ativa</label>
              <label className="flex items-start gap-3 rounded-xl border border-gray-200 p-3 text-sm text-gray-700"><input type="checkbox" checked={Boolean(config.sincronizacao_automatica)} onChange={(e) => setField('sincronizacao_automatica', e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600" /><span><span className="block font-medium">Receber demonstrativos automaticamente</span><span className="mt-0.5 block text-xs text-gray-500">Análise de conta/glosas, pagamento e retorno de recurso serão armazenados primeiro na fila TISS privada.</span></span></label>
              {config.sincronizacao_automatica && <Campo label="Intervalo de sincronização (minutos)" hint="Mínimo de 15 minutos."><input type="number" min="15" max="1440" className={inputClass} value={config.intervalo_sincronizacao_minutos} onChange={(e) => setField('intervalo_sincronizacao_minutos', Number(e.target.value || 60))} /></Campo>}
            </div>
          </section>

          <div className="flex flex-col gap-3 sm:flex-row">
            <button type="button" onClick={testar} disabled={testing || saving || !config.url_base} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50">{testing ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Wifi className="h-4 w-4" />}Testar conexão</button>
            <button type="button" onClick={salvar} disabled={saving || testing || !config.url_base} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Salvar</button>
          </div>
        </div>
      </div>}
    </div>
  )
}
