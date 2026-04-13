import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import {
  Building2, Key, Globe, Shield, CheckCircle,
  AlertCircle, Save, RefreshCw, Plus, Trash2, Edit,
  Eye, EyeOff, Database, Cloud, Wifi, WifiOff,
  Server, Lock, User, Mail, Phone, MapPin, Calendar,
  DollarSign, CreditCard, FileText, Upload, Download,
  Link as LinkIcon, X, Check, AlertTriangle, Settings,
  Zap, Crown, Users, Bell, HelpCircle
} from 'lucide-react'

export default function ConfiguracoesIntegracao() {
  const { tenantAtual } = useTenant()
  const [convenios, setConvenios] = useState([])
  const [selectedConvenio, setSelectedConvenio] = useState(null)
  const [config, setConfig] = useState({
    url_base: '',
    url_lote_guias: '',
    url_status_protocolo: '',
    url_status_autorizacao: '',
    url_verifica_elegibilidade: '',
    url_recurso_glosa: '',
    auth_type: 'BASIC',
    login: '',
    senha: '',
    api_key: '',
    cnpj_prestador: '',
    registro_ans_prestador: '',
    codigo_prestador_operadora: '',
    versao_padrao: '4.02.00',
    timeout_segundos: 60,
    ativo: true
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState(null)
  const [showPassword, setShowPassword] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    carregarConvenios()
  }, [])

  const carregarConvenios = async () => {
    setLoading(true)
    try {
      // Buscar convênios do tenant
      const { data: conveniosData, error: conveniosError } = await supabase
        .from('convenios')
        .select('*')
        .eq('tenant_id', tenantAtual?.id)
        .order('nome')

      if (conveniosError) throw conveniosError

      // Buscar configurações de integração
      const { data: integracoesData, error: integracoesError } = await supabase
        .from('convenios_integracao')
        .select('*')
        .in('convenio_id', conveniosData?.map(c => c.id) || [])

      if (integracoesError) throw integracoesError

      // Juntar os dados
      const conveniosComIntegracao = conveniosData.map(conv => ({
        ...conv,
        integracao: integracoesData?.find(i => i.convenio_id === conv.id)
      }))

      setConvenios(conveniosComIntegracao)
      
      if (conveniosComIntegracao.length > 0) {
        setSelectedConvenio(conveniosComIntegracao[0])
        if (conveniosComIntegracao[0].integracao) {
          carregarConfig(conveniosComIntegracao[0].integracao)
        }
      }
    } catch (error) {
      console.error('Erro ao carregar convênios:', error)
      setErrorMessage('Erro ao carregar dados')
    } finally {
      setLoading(false)
    }
  }

  const carregarConfig = (integracao) => {
    setConfig({
      url_base: integracao.url_base || '',
      url_lote_guias: integracao.url_lote_guias || '',
      url_status_protocolo: integracao.url_status_protocolo || '',
      url_status_autorizacao: integracao.url_status_autorizacao || '',
      url_verifica_elegibilidade: integracao.url_verifica_elegibilidade || '',
      url_recurso_glosa: integracao.url_recurso_glosa || '',
      auth_type: integracao.auth_type || 'BASIC',
      login: integracao.login || '',
      senha: integracao.senha || '',
      api_key: integracao.api_key || '',
      cnpj_prestador: integracao.cnpj_prestador || '',
      registro_ans_prestador: integracao.registro_ans_prestador || '',
      codigo_prestador_operadora: integracao.codigo_prestador_operadora || '',
      versao_padrao: integracao.versao_padrao || '4.02.00',
      timeout_segundos: integracao.timeout_segundos || 60,
      ativo: integracao.ativo !== false
    })
  }

  const handleSave = async () => {
    setSaving(true)
    setErrorMessage('')
    setSuccessMessage('')
    
    try {
      const configData = {
        convenio_id: selectedConvenio.id,
        url_base: config.url_base,
        url_lote_guias: config.url_lote_guias,
        url_status_protocolo: config.url_status_protocolo,
        url_status_autorizacao: config.url_status_autorizacao,
        url_verifica_elegibilidade: config.url_verifica_elegibilidade,
        url_recurso_glosa: config.url_recurso_glosa,
        auth_type: config.auth_type,
        login: config.login,
        senha: config.senha,
        api_key: config.api_key,
        cnpj_prestador: config.cnpj_prestador,
        registro_ans_prestador: config.registro_ans_prestador,
        codigo_prestador_operadora: config.codigo_prestador_operadora,
        versao_padrao: config.versao_padrao,
        timeout_segundos: config.timeout_segundos,
        ativo: config.ativo
      }

      if (selectedConvenio.integracao) {
        // Atualizar
        const { error } = await supabase
          .from('convenios_integracao')
          .update(configData)
          .eq('convenio_id', selectedConvenio.id)
        
        if (error) throw error
      } else {
        // Inserir
        const { error } = await supabase
          .from('convenios_integracao')
          .insert([configData])
        
        if (error) throw error
      }

      setSuccessMessage('Configurações salvas com sucesso!')
      carregarConvenios()
      
      setTimeout(() => setSuccessMessage(''), 3000)
    } catch (error) {
      console.error('Erro ao salvar:', error)
      setErrorMessage(error.message)
    } finally {
      setSaving(false)
    }
  }

    const handleTestConnection = async () => {
    setTesting(true)
    setTestResult(null)
    
    try {
        // Construir URL completa
        let url = config.url_base
        if (config.url_lote_guias) {
        url = url.replace(/\/$/, '') + config.url_lote_guias
        }
        
        // Criar envelope SOAP mínimo para teste
        const soapEnvelope = `<?xml version="1.0" encoding="utf-8"?>
    <soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"
                xmlns:tiss="http://www.ans.gov.br/padroes/tiss/schemas">
    <soap:Header/>
    <soap:Body>
        <tiss:solicitacaoStatusProtocoloWS>
        <tiss:cabecalho>
            <tiss:identificacaoTransacao>
            <tiss:tipoTransacao>SOLIC_STATUS_PROTOCOLO</tiss:tipoTransacao>
            <tiss:sequencialTransacao>${Date.now()}</tiss:sequencialTransacao>
            <tiss:dataRegistroTransacao>${new Date().toISOString().split('T')[0]}</tiss:dataRegistroTransacao>
            <tiss:horaRegistroTransacao>${new Date().toTimeString().slice(0,8)}</tiss:horaRegistroTransacao>
            </tiss:identificacaoTransacao>
            <tiss:origem>
            <tiss:identificacaoPrestador>
                <tiss:CNPJ>${config.cnpj_prestador || '00000000000000'}</tiss:CNPJ>
            </tiss:identificacaoPrestador>
            </tiss:origem>
            <tiss:destino>
            <tiss:registroANS>${config.registro_ans_prestador || '000000'}</tiss:registroANS>
            </tiss:destino>
            <tiss:Padrao>${config.versao_padrao}</tiss:Padrao>
        </tiss:cabecalho>
        <tiss:solicitacaoStatusProtocolo>
            <tiss:numeroProtocolo>TESTE_${Date.now()}</tiss:numeroProtocolo>
        </tiss:solicitacaoStatusProtocolo>
        </tiss:solicitacaoStatusProtocoloWS>
    </soap:Body>
    </soap:Envelope>`

        // Configurar headers de autenticação
        const headers = {
        'Content-Type': 'text/xml; charset=utf-8',
        'SOAPAction': ''
        }
        
        if (config.auth_type === 'BASIC' && config.login && config.senha) {
        const credentials = btoa(`${config.login}:${config.senha}`)
        headers['Authorization'] = `Basic ${credentials}`
        } else if (config.auth_type === 'API_KEY' && config.api_key) {
        headers['X-API-Key'] = config.api_key
        }
        
        // Fazer requisição real
        const controller = new AbortController()
        const timeoutId = setTimeout(() => controller.abort(), (config.timeout_segundos || 60) * 1000)
        
        const response = await fetch(url, {
        method: 'POST',
        headers,
        body: soapEnvelope,
        signal: controller.signal
        })
        
        clearTimeout(timeoutId)
        
        const responseText = await response.text()
        
        // Verificar se a resposta contém elementos esperados
        const hasProtocolo = responseText.includes('numeroProtocolo') || 
                            responseText.includes('protocoloRecebimento') ||
                            responseText.includes('situacaoProtocolo')
        
        if (response.ok || hasProtocolo) {
        setTestResult({
            success: true,
            message: 'Conexão estabelecida com sucesso! O web service respondeu corretamente.',
            details: 'O servidor respondeu com uma mensagem SOAP válida.'
        })
        } else {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
        }
        
    } catch (error) {
        console.error('Erro no teste:', error)
        
        let errorMessage = ''
        let suggestion = ''
        
        if (error.name === 'AbortError') {
        errorMessage = 'Timeout - O servidor não respondeu dentro do tempo limite.'
        suggestion = 'Verifique se a URL está correta e se o servidor está acessível.'
        } else if (error.message.includes('Failed to fetch')) {
        errorMessage = 'Não foi possível conectar ao servidor.'
        suggestion = 'Verifique sua conexão com a internet e se a URL está correta.'
        } else if (error.message.includes('401') || error.message.includes('403')) {
        errorMessage = 'Erro de autenticação. Credenciais inválidas ou sem permissão.'
        suggestion = 'Verifique o login, senha e se o usuário tem acesso ao web service.'
        } else {
        errorMessage = error.message
        suggestion = 'Verifique as configurações e tente novamente.'
        }
        
        setTestResult({
        success: false,
        message: errorMessage,
        suggestion: suggestion
        })
    } finally {
        setTesting(false)
    }
    }

  const authTypes = [
    { value: 'BASIC', label: 'Basic Authentication', icon: Lock },
    { value: 'API_KEY', label: 'API Key', icon: Key },
    { value: 'CERTIFICATE', label: 'Certificado Digital', icon: Shield },
    { value: 'OAUTH', label: 'OAuth 2.0', icon: Cloud }
  ]

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Carregando configurações...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Settings className="w-6 h-6 text-blue-600" />
          Configurações de Integração
        </h1>
        <p className="text-gray-600 mt-1">Configure a integração TISS com as operadoras</p>
      </div>

      {/* Mensagens */}
      {successMessage && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-center gap-3">
          <CheckCircle className="w-5 h-5 text-green-600" />
          <span className="text-green-800">{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-red-600" />
          <span className="text-red-800">{errorMessage}</span>
        </div>
      )}

      {/* Seletor de Convênio */}
      <div className="bg-white rounded-lg border p-4">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Convênio / Operadora
        </label>
        <div className="flex gap-4">
          <select
            value={selectedConvenio?.id || ''}
            onChange={(e) => {
              const conv = convenios.find(c => c.id === e.target.value)
              setSelectedConvenio(conv)
              if (conv?.integracao) {
                carregarConfig(conv.integracao)
              } else {
                setConfig({
                  url_base: '',
                  url_lote_guias: '',
                  url_status_protocolo: '',
                  url_status_autorizacao: '',
                  url_verifica_elegibilidade: '',
                  url_recurso_glosa: '',
                  auth_type: 'BASIC',
                  login: '',
                  senha: '',
                  api_key: '',
                  cnpj_prestador: '',
                  registro_ans_prestador: '',
                  codigo_prestador_operadora: '',
                  versao_padrao: '4.02.00',
                  timeout_segundos: 60,
                  ativo: true
                })
              }
            }}
            className="flex-1 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
          >
            {convenios.map(conv => (
              <option key={conv.id} value={conv.id}>
                {conv.nome} {conv.integracao?.ativo ? '✓' : '⚠️'}
              </option>
            ))}
          </select>
          <button
            onClick={handleTestConnection}
            disabled={testing || !config.url_base}
            className="px-4 py-2 border rounded-lg hover:bg-gray-50 disabled:opacity-50 flex items-center gap-2"
          >
            {testing ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Wifi className="w-4 h-4" />
            )}
            Testar Conexão
          </button>
        </div>
        
        {testResult && (
          <div className={`mt-3 p-3 rounded-lg ${testResult.success ? 'bg-green-50' : 'bg-red-50'}`}>
            <div className="flex items-center gap-2">
              {testResult.success ? (
                <CheckCircle className="w-4 h-4 text-green-600" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-600" />
              )}
              <span className={testResult.success ? 'text-green-700' : 'text-red-700'}>
                {testResult.message}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Formulário de Configuração */}
      {selectedConvenio && (
        <div className="bg-white rounded-lg border">
          <div className="p-6 border-b">
            <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Building2 className="w-5 h-5 text-blue-600" />
              {selectedConvenio.nome}
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              Registro ANS: {selectedConvenio.registro_ans || 'Não informado'}
            </p>
          </div>

          <div className="p-6 space-y-6">
            {/* URLs */}
            <div>
              <h3 className="text-md font-medium text-gray-900 mb-4 flex items-center gap-2">
                <Globe className="w-4 h-4 text-gray-500" />
                Endpoints dos Web Services
              </h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    URL Base *
                  </label>
                  <input
                    type="text"
                    value={config.url_base}
                    onChange={(e) => setConfig({...config, url_base: e.target.value})}
                    placeholder="https://wstiss.operadora.com.br/tiss/"
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    URL base do web service TISS da operadora
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Envio de Lote
                    </label>
                    <input
                      type="text"
                      value={config.url_lote_guias}
                      onChange={(e) => setConfig({...config, url_lote_guias: e.target.value})}
                      placeholder="/tissLoteGuias.asmx"
                      className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Status do Protocolo
                    </label>
                    <input
                      type="text"
                      value={config.url_status_protocolo}
                      onChange={(e) => setConfig({...config, url_status_protocolo: e.target.value})}
                      placeholder="/tissSolicitacaoStatusProtocolo.asmx"
                      className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Status da Autorização
                    </label>
                    <input
                      type="text"
                      value={config.url_status_autorizacao}
                      onChange={(e) => setConfig({...config, url_status_autorizacao: e.target.value})}
                      placeholder="/tissSolicitacaoStatusAutorizacao.asmx"
                      className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Verificação de Elegibilidade
                    </label>
                    <input
                      type="text"
                      value={config.url_verifica_elegibilidade}
                      onChange={(e) => setConfig({...config, url_verifica_elegibilidade: e.target.value})}
                      placeholder="/tissVerificaElegibilidade.asmx"
                      className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Recurso de Glosa
                    </label>
                    <input
                      type="text"
                      value={config.url_recurso_glosa}
                      onChange={(e) => setConfig({...config, url_recurso_glosa: e.target.value})}
                      placeholder="/tissRecursoGlosa.asmx"
                      className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Autenticação */}
            <div className="border-t pt-6">
              <h3 className="text-md font-medium text-gray-900 mb-4 flex items-center gap-2">
                <Key className="w-4 h-4 text-gray-500" />
                Autenticação
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tipo de Autenticação
                  </label>
                  <select
                    value={config.auth_type}
                    onChange={(e) => setConfig({...config, auth_type: e.target.value})}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    {authTypes.map(type => (
                      <option key={type.value} value={type.value}>{type.label}</option>
                    ))}
                  </select>
                </div>

                {config.auth_type === 'BASIC' && (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Login
                      </label>
                      <input
                        type="text"
                        value={config.login}
                        onChange={(e) => setConfig({...config, login: e.target.value})}
                        className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Senha
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? "text" : "password"}
                          value={config.senha}
                          onChange={(e) => setConfig({...config, senha: e.target.value})}
                          className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 top-1/2 transform -translate-y-1/2"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4 text-gray-400" /> : <Eye className="w-4 h-4 text-gray-400" />}
                        </button>
                      </div>
                    </div>
                  </>
                )}

                {config.auth_type === 'API_KEY' && (
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      API Key
                    </label>
                    <input
                      type="text"
                      value={config.api_key}
                      onChange={(e) => setConfig({...config, api_key: e.target.value})}
                      className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Dados do Prestador */}
            <div className="border-t pt-6">
              <h3 className="text-md font-medium text-gray-900 mb-4 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-gray-500" />
                Dados do Prestador
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    CNPJ do Prestador
                  </label>
                  <input
                    type="text"
                    value={config.cnpj_prestador}
                    onChange={(e) => setConfig({...config, cnpj_prestador: e.target.value})}
                    placeholder="00.000.000/0000-00"
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Registro ANS do Prestador
                  </label>
                  <input
                    type="text"
                    value={config.registro_ans_prestador}
                    onChange={(e) => setConfig({...config, registro_ans_prestador: e.target.value})}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Código do Prestador na Operadora
                  </label>
                  <input
                    type="text"
                    value={config.codigo_prestador_operadora}
                    onChange={(e) => setConfig({...config, codigo_prestador_operadora: e.target.value})}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* Configurações Avançadas */}
            <div className="border-t pt-6">
              <h3 className="text-md font-medium text-gray-900 mb-4 flex items-center gap-2">
                <Settings className="w-4 h-4 text-gray-500" />
                Configurações Avançadas
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Versão do Padrão TISS
                  </label>
                  <select
                    value={config.versao_padrao}
                    onChange={(e) => setConfig({...config, versao_padrao: e.target.value})}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="4.00.00">4.00.00</option>
                    <option value="4.01.00">4.01.00</option>
                    <option value="4.02.00">4.02.00</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Timeout (segundos)
                  </label>
                  <input
                    type="number"
                    value={config.timeout_segundos}
                    onChange={(e) => setConfig({...config, timeout_segundos: parseInt(e.target.value)})}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* Botões */}
            <div className="flex justify-end gap-3 pt-6 border-t">
              <button
                type="button"
                onClick={carregarConvenios}
                className="px-4 py-2 border rounded-lg hover:bg-gray-50 flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                Cancelar
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
              >
                {saving ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                Salvar Configurações
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

{/* Informações sobre o teste */}
<div className="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
  <h4 className="font-medium text-blue-900 mb-2 flex items-center gap-2">
    <HelpCircle className="w-4 h-4" />
    Sobre o teste de conexão
  </h4>
  <ul className="text-sm text-blue-800 space-y-1">
    <li>• O teste envia uma requisição SOAP real ao web service</li>
    <li>• É necessário ter as credenciais corretas (login/senha ou API Key)</li>
    <li>• O teste verifica se o servidor responde com uma mensagem SOAP válida</li>
    <li>• Um erro 403/401 indica problemas de autenticação</li>
    <li>• Timeout indica que o servidor não está acessível</li>
  </ul>
</div>