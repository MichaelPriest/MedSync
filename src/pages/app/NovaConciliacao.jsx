import { useState, useEffect, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { 
  Save, 
  X, 
  FileText, 
  Building2, 
  CreditCard, 
  Calendar,
  DollarSign,
  Hash,
  Clock,
  AlertCircle,
  CheckCircle,
  Info,
  ChevronDown,
  Upload,
  HelpCircle,
  ExternalLink,
  Database
} from 'lucide-react'

// =============================================
// CONSTANTES E CONFIGURAÇÕES
// =============================================

// Cache para operadoras (carregado uma única vez)
let operadorasCache = null
let carregandoOperadoras = false
let promessaCarregamento = null

// =============================================
// FUNÇÕES DE LEITURA DO CSV LOCAL
// =============================================

/**
 * Carrega o arquivo CSV de operadoras da ANS
 * Utiliza cache para evitar múltiplas leituras
 */
const carregarOperadorasANS = async () => {
  // Se já temos cache, retorna imediatamente
  if (operadorasCache) {
    console.log('✅ Usando cache de operadoras ANS', operadorasCache.length, 'operadoras')
    return operadorasCache
  }
  
  // Se já está carregando, aguarda a mesma promise
  if (carregandoOperadoras && promessaCarregamento) {
    console.log('⏳ Aguardando carregamento em andamento...')
    return promessaCarregamento
  }
  
  carregandoOperadoras = true
  
  promessaCarregamento = (async () => {
    try {
      console.log('📥 Carregando arquivo CSV de operadoras ANS...')
      
      // Caminho relativo para o arquivo CSV
      // Como o arquivo está em src/data/, no build ele vai para a pasta raiz
      const response = await fetch('/data/operadoras_ans.csv')
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }
      
      const csvText = await response.text()
      console.log('📄 CSV carregado, tamanho:', csvText.length, 'bytes')
      
      // Parse do CSV
      const linhas = csvText.split('\n').filter(linha => linha.trim())
      if (linhas.length === 0) {
        throw new Error('Arquivo CSV vazio')
      }
      
      // Cabeçalho
      const cabecalho = linhas[0].split(';').map(h => 
        h.replace(/^"|"$/g, '').trim().toLowerCase()
      )
      
      console.log('📋 Cabeçalho encontrado:', cabecalho)
      
      // Encontrar índices das colunas importantes
      const idxRegistro = cabecalho.findIndex(c => 
        c.includes('registro_ans') || c === 'registro_ans' || c === 'registro'
      )
      const idxRazaoSocial = cabecalho.findIndex(c => 
        c.includes('razao_social') || c === 'razao_social' || c === 'razaosocial'
      )
      const idxNomeFantasia = cabecalho.findIndex(c => 
        c.includes('nome_fantasia') || c === 'nome_fantasia' || c === 'fantasia'
      )
      const idxCNPJ = cabecalho.findIndex(c => 
        c.includes('cnpj')
      )
      const idxModalidade = cabecalho.findIndex(c => 
        c.includes('modalidade')
      )
      const idxUF = cabecalho.findIndex(c => 
        c === 'uf'
      )
      const idxSituacao = cabecalho.findIndex(c => 
        c.includes('situacao') || c === 'situacao'
      )
      
      const operadoras = []
      
      for (let i = 1; i < linhas.length; i++) {
        const linha = linhas[i]
        if (!linha.trim()) continue
        
        // Parse CSV respeitando aspas
        const colunas = []
        let dentroAspas = false
        let valorAtual = ''
        
        for (let j = 0; j < linha.length; j++) {
          const char = linha[j]
          
          if (char === '"') {
            dentroAspas = !dentroAspas
          } else if (char === ';' && !dentroAspas) {
            colunas.push(valorAtual)
            valorAtual = ''
          } else {
            valorAtual += char
          }
        }
        colunas.push(valorAtual)
        
        // Limpar aspas extras
        const colunasLimpas = colunas.map(c => c.replace(/^"|"$/g, '').trim())
        
        const registroANS = colunasLimpas[idxRegistro] || ''
        const razaoSocial = colunasLimpas[idxRazaoSocial] || ''
        const nomeFantasia = colunasLimpas[idxNomeFantasia] || ''
        const cnpj = colunasLimpas[idxCNPJ] || ''
        const modalidade = colunasLimpas[idxModalidade] || ''
        const uf = colunasLimpas[idxUF] || ''
        const situacao = colunasLimpas[idxSituacao] || ''
        
        // Apenas operadoras ativas e com registro ANS
        if (situacao && situacao.toUpperCase() === 'ATIVA' && registroANS) {
          operadoras.push({
            registro_ans: registroANS,
            razao_social: razaoSocial,
            nome_fantasia: nomeFantasia || razaoSocial,
            cnpj: cnpj.replace(/[^0-9]/g, ''),
            modalidade,
            uf,
            situacao
          })
        }
      }
      
      console.log(`✅ ${operadoras.length} operadoras ativas carregadas`)
      
      operadorasCache = operadoras
      carregandoOperadoras = false
      
      return operadoras
    } catch (error) {
      console.error('❌ Erro ao carregar operadoras ANS:', error)
      carregandoOperadoras = false
      throw new Error(`Não foi possível carregar a base de operadoras: ${error.message}`)
    }
  })()
  
  return promessaCarregamento
}

/**
 * Busca operadora pelo registro ANS
 */
const buscarOperadoraPorRegistroANS = async (registroANS) => {
  if (!registroANS) return null
  
  try {
    const operadoras = await carregarOperadorasANS()
    return operadoras.find(op => op.registro_ans === registroANS) || null
  } catch (error) {
    console.error('Erro ao buscar operadora por registro:', error)
    throw error
  }
}

/**
 * Busca operadora pelo CNPJ
 */
const buscarOperadoraPorCNPJ = async (cnpj) => {
  if (!cnpj) return null
  
  const cnpjLimpo = cnpj.replace(/[^0-9]/g, '')
  
  try {
    const operadoras = await carregarOperadorasANS()
    return operadoras.find(op => op.cnpj === cnpjLimpo) || null
  } catch (error) {
    console.error('Erro ao buscar operadora por CNPJ:', error)
    throw error
  }
}

// =============================================
// FUNÇÕES DE AUXÍLIO PARA EXTRAIR DADOS DO XML
// =============================================

/**
 * Extrai o valor de um elemento XML
 */
const getElementValue = (parent, tagName) => {
  if (!parent) return ''
  
  let element = parent.getElementsByTagName?.(`ans:${tagName}`)?.[0]
  if (!element) element = parent.getElementsByTagName?.(tagName)?.[0]
  
  return element?.textContent || ''
}

/**
 * Extrai dados do cabeçalho da mensagem TISS
 */
const extrairCabecalho = (xmlDoc) => {
  const cabecalho = xmlDoc.getElementsByTagName('ans:cabecalho')[0] || 
                    xmlDoc.getElementsByTagName('cabecalho')[0]
  
  if (!cabecalho) return {}

  const identificacaoTransacao = cabecalho.getElementsByTagName('ans:identificacaoTransacao')[0] ||
                                  cabecalho.getElementsByTagName('identificacaoTransacao')[0]
  
  const origem = cabecalho.getElementsByTagName('ans:origem')[0] ||
                 cabecalho.getElementsByTagName('origem')[0]
  
  const destino = cabecalho.getElementsByTagName('ans:destino')[0] ||
                  cabecalho.getElementsByTagName('destino')[0]
  
  const identificacaoPrestador = origem?.getElementsByTagName('ans:identificacaoPrestador')[0] ||
                                  origem?.getElementsByTagName('identificacaoPrestador')[0]

  return {
    tipoTransacao: identificacaoTransacao ? getElementValue(identificacaoTransacao, 'tipoTransacao') : '',
    sequencialTransacao: identificacaoTransacao ? getElementValue(identificacaoTransacao, 'sequencialTransacao') : '',
    dataRegistroTransacao: identificacaoTransacao ? getElementValue(identificacaoTransacao, 'dataRegistroTransacao') : '',
    horaRegistroTransacao: identificacaoTransacao ? getElementValue(identificacaoTransacao, 'horaRegistroTransacao') : '',
    codigoPrestador: identificacaoPrestador ? getElementValue(identificacaoPrestador, 'codigoPrestadorNaOperadora') : '',
    registroANS: destino ? getElementValue(destino, 'registroANS') : '',
    numeroLote: (() => {
      const loteGuias = xmlDoc.getElementsByTagName('ans:loteGuias')[0] || 
                        xmlDoc.getElementsByTagName('loteGuias')[0]
      return loteGuias ? getElementValue(loteGuias, 'numeroLote') : ''
    })()
  }
}

/**
 * Extrai dados da guia
 */
const extrairDadosDaGuia = (guia, tipoGuia) => {
  const cabecalhoGuia = guia.getElementsByTagName('ans:cabecalhoGuia')[0] ||
                         guia.getElementsByTagName('cabecalhoGuia')[0]
  
  const dadosAutorizacao = guia.getElementsByTagName('ans:dadosAutorizacao')[0] ||
                           guia.getElementsByTagName('dadosAutorizacao')[0]
  
  const valorTotal = guia.getElementsByTagName('ans:valorTotal')[0] ||
                     guia.getElementsByTagName('valorTotal')[0]
  
  const valorTotalGeral = valorTotal ? getElementValue(valorTotal, 'valorTotalGeral') : '0'
  
  return {
    tipoGuia: tipoGuia,
    numeroGuiaPrestador: cabecalhoGuia ? getElementValue(cabecalhoGuia, 'numeroGuiaPrestador') : '',
    numeroGuiaOperadora: dadosAutorizacao ? getElementValue(dadosAutorizacao, 'numeroGuiaOperadora') : '',
    dataAutorizacao: dadosAutorizacao ? getElementValue(dadosAutorizacao, 'dataAutorizacao') : '',
    valorTotalGeral: parseFloat(valorTotalGeral) || 0
  }
}

/**
 * Função principal para extrair dados do XML TISS
 */
const extrairDadosDoXML = (xmlDoc) => {
  const cabecalho = extrairCabecalho(xmlDoc)
  
  const guias = []
  let valorTotalGeral = 0
  
  // Guias de internação
  const guiasInternacao = xmlDoc.getElementsByTagName('ans:guiaResumoInternacao') ||
                          xmlDoc.getElementsByTagName('guiaResumoInternacao')
  
  for (let i = 0; i < guiasInternacao.length; i++) {
    const guiaData = extrairDadosDaGuia(guiasInternacao[i], 'guiaResumoInternacao')
    guias.push(guiaData)
    valorTotalGeral += guiaData.valorTotalGeral
  }
  
  // Guias SP-SADT
  const guiasSP = xmlDoc.getElementsByTagName('ans:guiaSP-SADT') ||
                  xmlDoc.getElementsByTagName('guiaSP-SADT')
  
  for (let i = 0; i < guiasSP.length; i++) {
    const guiaData = extrairDadosDaGuia(guiasSP[i], 'guiaSP-SADT')
    guias.push(guiaData)
    valorTotalGeral += guiaData.valorTotalGeral
  }

  const qtdContas = guias.length

  let tipoAtendimento = ''
  if (guias.length > 0) {
    const primeiraGuiaTipo = guias[0].tipoGuia
    if (primeiraGuiaTipo === 'guiaResumoInternacao') {
      tipoAtendimento = 'Internação'
    } else {
      tipoAtendimento = 'Pronto Socorro'
    }
  }

  const numeroPreNota = cabecalho.numeroLote || 
                        (guias[0]?.numeroGuiaPrestador || '').substring(0, 10)

  return {
    pre_nota_numero: numeroPreNota,
    pre_nota_tipo: tipoAtendimento === 'Internação' ? 'INT' : 'PS',
    qtd_contas: qtdContas.toString(),
    valor_apresentado: valorTotalGeral.toFixed(2),
    tipo_atendimento: tipoAtendimento,
    data_apresentacao: cabecalho.dataRegistroTransacao || new Date().toISOString().split('T')[0],
    ano: cabecalho.dataRegistroTransacao ? cabecalho.dataRegistroTransacao.split('-')[0] : '',
    competencia_mes: cabecalho.dataRegistroTransacao ? cabecalho.dataRegistroTransacao.split('-')[1] : '',
    competencia_ano: cabecalho.dataRegistroTransacao ? cabecalho.dataRegistroTransacao.split('-')[0] : '',
    registroANS: cabecalho.registroANS,
    codigoPrestador: cabecalho.codigoPrestador,
    cabecalho,
    guias,
    valorTotalGeral
  }
}

// =============================================
// COMPONENTES DE UI
// =============================================

const Tooltip = ({ children, content }) => {
  const [show, setShow] = useState(false)
  
  return (
    <div className="relative inline-block">
      <span
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        className="cursor-help"
      >
        {children}
      </span>
      {show && (
        <div className="absolute z-50 w-64 px-3 py-2 text-xs text-white bg-gray-900 rounded-lg shadow-lg -top-2 left-full ml-2">
          {content}
          <div className="absolute w-2 h-2 bg-gray-900 transform rotate-45 -left-1 top-3"></div>
        </div>
      )}
    </div>
  )
}

const Alert = ({ type, message, onClose }) => {
  const styles = {
    success: 'bg-green-50 border-green-200 text-green-800',
    error: 'bg-red-50 border-red-200 text-red-800',
    warning: 'bg-yellow-50 border-yellow-200 text-yellow-800',
    info: 'bg-blue-50 border-blue-200 text-blue-800'
  }
  
  const icons = {
    success: <CheckCircle className="w-5 h-5 text-green-600" />,
    error: <AlertCircle className="w-5 h-5 text-red-600" />,
    warning: <AlertCircle className="w-5 h-5 text-yellow-600" />,
    info: <Info className="w-5 h-5 text-blue-600" />
  }
  
  return (
    <div className={`${styles[type]} border rounded-lg p-4 mb-4 flex items-start gap-3`}>
      {icons[type]}
      <div className="flex-1 text-sm">{message}</div>
      {onClose && (
        <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  )
}

const InfoBox = ({ title, children }) => (
  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
    <h3 className="font-medium text-blue-900 mb-2 flex items-center gap-2">
      <Info className="w-4 h-4" />
      {title}
    </h3>
    <div className="text-sm text-blue-800 space-y-1">
      {children}
    </div>
  </div>
)

// =============================================
// COMPONENTE: Modal de Importação XML
// =============================================
const ModalImportarXML = ({ isOpen, onClose, onImport }) => {
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const fileInputRef = useRef(null)

  if (!isOpen) return null

  const handleFileChange = (e) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      if (!selectedFile.name.endsWith('.xml')) {
        setError('Por favor, selecione um arquivo XML válido')
        setFile(null)
        return
      }
      setFile(selectedFile)
      setError(null)
    }
  }

  const handleImport = async () => {
    if (!file) {
      setError('Selecione um arquivo XML')
      return
    }

    setLoading(true)
    setError(null)

    try {
      const text = await file.text()
      const parser = new DOMParser()
      const xmlDoc = parser.parseFromString(text, 'text/xml')

      const parserError = xmlDoc.querySelector('parsererror')
      if (parserError) {
        throw new Error('Erro ao parsear o arquivo XML: ' + parserError.textContent)
      }

      const dadosExtraidos = extrairDadosDoXML(xmlDoc)
      
      if (!dadosExtraidos || dadosExtraidos.qtd_contas === '0') {
        throw new Error('Não foi possível extrair dados do XML. Verifique se o formato está correto.')
      }

      onImport(dadosExtraidos)
      onClose()
      
      setFile(null)
      setError(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
    } catch (err) {
      console.error('Erro ao importar XML:', err)
      setError(err.message || 'Erro ao processar o arquivo XML')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="fixed inset-0 bg-black bg-opacity-25" onClick={onClose} />
      <div className="flex min-h-full items-center justify-center p-4 text-center">
        <div className="relative w-full max-w-md transform overflow-hidden rounded-2xl bg-white p-6 text-left align-middle shadow-xl transition-all">
          <h3 className="text-lg font-medium leading-6 text-gray-900 flex items-center gap-2">
            <Upload className="w-5 h-5 text-blue-600" />
            Importar XML TISS
          </h3>
          
          <div className="mt-4">
            <p className="text-sm text-gray-500 mb-4">
              Selecione um arquivo XML no formato TISS (versão 4.02.00) para importar os dados da conciliação.
            </p>
            
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Arquivo XML
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xml"
                onChange={handleFileChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
              />
            </div>
            
            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                {error}
              </div>
            )}
            
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleImport}
                disabled={loading || !file}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Processando...
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    Importar
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function NovaConciliacao() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { tenantAtual, unidadeAtual, unidades } = useTenant()
  
  const [loading, setLoading] = useState(false)
  const [convenios, setConvenios] = useState([])
  const [unidadesCompleta, setUnidadesCompleta] = useState([])
  const [alert, setAlert] = useState(null)
  const [errors, setErrors] = useState({})
  const [showModalXML, setShowModalXML] = useState(false)
  const [buscandoANS, setBuscandoANS] = useState(false)
  const [operadorasCarregadas, setOperadorasCarregadas] = useState(false)
  
  // Form Data
  const [formData, setFormData] = useState({
    pre_nota_tipo: 'PS',
    pre_nota_numero: '',
    convenio_id: '',
    unidade_id: unidadeAtual?.id || '',
    tipo_atendimento: '',
    nota_fiscal: '',
    protocolo: '',
    competencia_mes: '',
    competencia_ano: '',
    ano: new Date().getFullYear().toString(),
    qtd_contas: '',
    valor_apresentado: '',
    data_apresentacao: new Date().toISOString().split('T')[0],
    data_previsao_pagamento: '',
    observacoes: ''
  })

  const [valorFormatado, setValorFormatado] = useState('')

  // Carregar operadoras ANS ao iniciar
  useEffect(() => {
    const carregarOperadoras = async () => {
      try {
        await carregarOperadorasANS()
        setOperadorasCarregadas(true)
        console.log('✅ Base de operadoras ANS carregada com sucesso')
      } catch (error) {
        console.error('❌ Erro ao carregar operadoras ANS:', error)
        setAlert({
          type: 'warning',
          message: `Não foi possível carregar a base de operadoras ANS: ${error.message}. A importação de XML ainda funcionará, mas o convênio precisará ser selecionado manualmente.`
        })
      }
    }
    
    carregarOperadoras()
  }, [])

  useEffect(() => {
    if (tenantAtual?.id) {
      carregarConvenios()
      carregarUnidades()
    }
  }, [tenantAtual])

  useEffect(() => {
    const convenio = convenios.find(c => c.id === formData.convenio_id)
    if (convenio?.nome?.toLowerCase().includes('bradesco')) {
      setFormData(prev => ({ ...prev, nota_fiscal: 'S/N' }))
    }
  }, [formData.convenio_id, convenios])

  useEffect(() => {
    if (formData.pre_nota_tipo === 'PS') {
      setFormData(prev => ({ ...prev, tipo_atendimento: 'Pronto Socorro' }))
    } else if (formData.pre_nota_tipo === 'INT') {
      setFormData(prev => ({ ...prev, tipo_atendimento: 'Internação' }))
    } else if (formData.pre_nota_tipo === 'AMB') {
      setFormData(prev => ({ ...prev, tipo_atendimento: 'Ambulatorial' }))
    }
  }, [formData.pre_nota_tipo])

  const carregarConvenios = async () => {
    try {
      const { data, error } = await supabase
        .from('convenios')
        .select('id, nome, codigo_ans, cnpj')
        .eq('tenant_id', tenantAtual.id)
        .eq('status', 'ativo')
        .order('nome')
      
      if (error) throw error
      setConvenios(data || [])
    } catch (error) {
      console.error('Erro ao carregar convênios:', error)
    }
  }

  const carregarUnidades = async () => {
    try {
      const { data, error } = await supabase
        .from('unidades')
        .select('*')
        .eq('tenant_id', tenantAtual.id)
        .eq('status', 'ativo')
        .order('nome')
      
      if (error) throw error
      setUnidadesCompleta(data || [])
    } catch (error) {
      console.error('Erro ao carregar unidades:', error)
    }
  }

  /**
   * Busca convênio localmente pelo código ANS
   */
  const buscarConvenioLocalPorCodigoANS = (codigoANS) => {
    return convenios.find(c => c.codigo_ans === codigoANS)
  }

  /**
   * Busca convênio localmente pelo CNPJ
   */
  const buscarConvenioLocalPorCNPJ = (cnpj) => {
    const cnpjLimpo = cnpj?.replace(/[^0-9]/g, '')
    return convenios.find(c => c.cnpj === cnpjLimpo)
  }

  /**
   * Busca operadora na base local da ANS e cria/atualiza no sistema
   */
  const buscarECriarConvenioOnline = async (registroANS) => {
    setBuscandoANS(true)
    
    try {
      // Buscar operadora na base local da ANS
      const operadora = await buscarOperadoraPorRegistroANS(registroANS)
      
      if (!operadora) {
        throw new Error(`Nenhuma operadora encontrada com o registro ANS ${registroANS}`)
      }
      
      console.log('🏥 Operadora encontrada:', operadora)
      
      // Verificar se já existe no sistema
      let convenioExistente = buscarConvenioLocalPorCodigoANS(operadora.registro_ans)
      
      if (!convenioExistente && operadora.cnpj) {
        convenioExistente = buscarConvenioLocalPorCNPJ(operadora.cnpj)
      }
      
      if (convenioExistente) {
        return {
          success: true,
          convenio: convenioExistente,
          message: `Convênio encontrado no sistema: ${convenioExistente.nome}`
        }
      }
      
      // Se não existe, criar novo convênio
      const novoConvenio = {
        tenant_id: tenantAtual.id,
        nome: operadora.nome_fantasia || operadora.razao_social,
        razao_social: operadora.razao_social,
        codigo_ans: operadora.registro_ans,
        cnpj: operadora.cnpj,
        tipo: 'operadora',
        status: 'ativo',
        created_by: profile?.id
      }
      
      console.log('📝 Criando novo convênio:', novoConvenio.nome)
      
      const { data, error } = await supabase
        .from('convenios')
        .insert(novoConvenio)
        .select()
        .single()
      
      if (error) throw error
      
      // Recarregar lista de convênios
      await carregarConvenios()
      
      return {
        success: true,
        convenio: data,
        message: `Convênio criado automaticamente: ${data.nome}`
      }
      
    } catch (error) {
      console.error('Erro ao buscar/criar convênio:', error)
      return {
        success: false,
        message: error.message
      }
    } finally {
      setBuscandoANS(false)
    }
  }

  /**
   * Busca unidade pelo código do prestador
   */
  const buscarUnidadePorCodigoPrestador = async (codigoPrestador, convenioId) => {
    if (!codigoPrestador || !convenioId) return null
    
    try {
      const { data, error } = await supabase
        .from('convenio_unidade_config')
        .select('unidade_id')
        .eq('convenio_id', convenioId)
        .eq('codigo_prestador', codigoPrestador)
        .maybeSingle()
      
      if (error && error.code !== 'PGRST116') {
        console.error('Erro ao buscar unidade:', error)
      }
      
      if (data) {
        const unidade = unidadesCompleta.find(u => u.id === data.unidade_id)
        return unidade || null
      }
      
      return null
    } catch (error) {
      console.error('Erro ao buscar unidade:', error)
      return null
    }
  }

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: null }))
    }
  }

  const handleValorChange = (value) => {
    let cleanValue = value.replace(/[^\d.]/g, '')
    const parts = cleanValue.split('.')
    if (parts.length > 2) {
      cleanValue = parts[0] + '.' + parts.slice(1).join('')
    }
    
    setFormData(prev => ({ ...prev, valor_apresentado: cleanValue }))
    
    if (cleanValue) {
      const num = parseFloat(cleanValue)
      if (!isNaN(num)) {
        setValorFormatado(num.toLocaleString('pt-BR', {
          style: 'currency',
          currency: 'BRL'
        }))
      } else {
        setValorFormatado('')
      }
    } else {
      setValorFormatado('')
    }
  }

  /**
   * Processa os dados importados do XML com consulta local à ANS
   */
  const handleImportXML = async (dadosXML) => {
    let alertMessage = ''
    let alertType = 'success'
    let convenioId = ''
    let unidadeId = ''
    
    try {
      // 1. Buscar convênio pelo registroANS na base local
      if (dadosXML.registroANS) {
        const resultado = await buscarECriarConvenioOnline(dadosXML.registroANS)
        
        if (resultado.success) {
          convenioId = resultado.convenio.id
          alertMessage = resultado.message
          
          // 2. Buscar unidade pelo código do prestador
          if (dadosXML.codigoPrestador) {
            const unidadeEncontrada = await buscarUnidadePorCodigoPrestador(
              dadosXML.codigoPrestador, 
              convenioId
            )
            if (unidadeEncontrada) {
              unidadeId = unidadeEncontrada.id
              alertMessage += ` | Unidade identificada: ${unidadeEncontrada.nome}`
            } else {
              alertMessage += ` | Código prestador ${dadosXML.codigoPrestador} não configurado para este convênio`
              alertType = 'warning'
            }
          }
        } else {
          alertMessage = resultado.message
          alertType = 'warning'
        }
      } else {
        alertMessage = 'Código ANS não encontrado no XML. Por favor, selecione convênio manualmente.'
        alertType = 'warning'
      }
      
      // Atualizar formulário
      setFormData(prev => ({
        ...prev,
        pre_nota_tipo: dadosXML.pre_nota_tipo || prev.pre_nota_tipo,
        pre_nota_numero: dadosXML.pre_nota_numero || '',
        qtd_contas: dadosXML.qtd_contas || '',
        valor_apresentado: dadosXML.valor_apresentado || '',
        tipo_atendimento: dadosXML.tipo_atendimento || prev.tipo_atendimento,
        data_apresentacao: dadosXML.data_apresentacao || prev.data_apresentacao,
        ano: dadosXML.ano || prev.ano,
        competencia_mes: dadosXML.competencia_mes || '',
        competencia_ano: dadosXML.competencia_ano || '',
        convenio_id: convenioId || prev.convenio_id,
        unidade_id: unidadeId || prev.unidade_id
      }))

      // Atualizar valor formatado
      if (dadosXML.valor_apresentado) {
        const num = parseFloat(dadosXML.valor_apresentado)
        if (!isNaN(num)) {
          setValorFormatado(num.toLocaleString('pt-BR', {
            style: 'currency',
            currency: 'BRL'
          }))
        }
      }

      const qtdGuias = dadosXML.guias?.length || 0
      const observacaoExtra = `\nImportado de XML TISS - ${qtdGuias} guia(s) processada(s) - Valor total: R$ ${dadosXML.valorTotalGeral?.toFixed(2) || dadosXML.valor_apresentado}`
      
      setFormData(prev => ({
        ...prev,
        observacoes: (prev.observacoes + observacaoExtra).trim()
      }))

      setAlert({
        type: alertType,
        message: alertMessage || `XML importado com sucesso! ${dadosXML.qtd_contas} guia(s) processada(s) no valor total de ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(parseFloat(dadosXML.valor_apresentado))}`
      })

    } catch (error) {
      console.error('Erro ao processar dados do XML:', error)
      setAlert({
        type: 'error',
        message: `Erro ao processar os dados do XML: ${error.message}`
      })
    }
  }

  const validarFormulario = () => {
    const newErrors = {}
    
    if (!formData.pre_nota_numero.trim()) {
      newErrors.pre_nota_numero = 'Pré-nota é obrigatória'
    }
    
    if (!formData.convenio_id) {
      newErrors.convenio_id = 'Convênio é obrigatório'
    }
    
    if (!formData.unidade_id) {
      newErrors.unidade_id = 'Unidade é obrigatória'
    }
    
    if (!formData.tipo_atendimento) {
      newErrors.tipo_atendimento = 'Tipo de atendimento é obrigatório'
    }
    
    if (!formData.qtd_contas || parseInt(formData.qtd_contas) <= 0) {
      newErrors.qtd_contas = 'Quantidade de contas deve ser maior que zero'
    }
    
    if (!formData.valor_apresentado || parseFloat(formData.valor_apresentado) <= 0) {
      newErrors.valor_apresentado = 'Valor apresentado deve ser maior que zero'
    }
    
    if (!formData.data_apresentacao) {
      newErrors.data_apresentacao = 'Data de apresentação é obrigatória'
    }
    
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    
    if (!validarFormulario()) {
      setAlert({
        type: 'error',
        message: 'Por favor, corrija os erros no formulário.'
      })
      return
    }
    
    setLoading(true)
    setAlert(null)
    
    try {
      const preNotaCompleta = `${formData.pre_nota_tipo}/${formData.pre_nota_numero}`
      
      const conciliacaoData = {
        tenant_id: tenantAtual.id,
        unidade_id: formData.unidade_id,
        convenio_id: formData.convenio_id,
        numero_lote: preNotaCompleta,
        data_competencia: formData.competencia_mes && formData.competencia_ano 
          ? `${formData.competencia_ano}-${formData.competencia_mes.padStart(2, '0')}-01`
          : null,
        data_processamento: formData.data_apresentacao,
        data_pagamento: formData.data_previsao_pagamento || null,
        valor_cobrado: parseFloat(formData.valor_apresentado) || 0,
        valor_pago: 0,
        valor_glosa: 0,
        valor_recurso: 0,
        status: 'pendente',
        observacoes: `Qtd Contas: ${formData.qtd_contas} | Protocolo: ${formData.protocolo || 'N/A'} | Nota Fiscal: ${formData.nota_fiscal || 'N/A'}${formData.observacoes ? ' | ' + formData.observacoes : ''}`,
        metadata: {
          tipo_atendimento: formData.tipo_atendimento,
          qtd_contas: parseInt(formData.qtd_contas),
          protocolo: formData.protocolo,
          nota_fiscal: formData.nota_fiscal,
          ano: formData.ano
        },
        created_by: profile?.id
      }
      
      const { data, error } = await supabase
        .from('conciliacoes')
        .insert(conciliacaoData)
        .select()
      
      if (error) throw error
      
      setAlert({
        type: 'success',
        message: 'Conciliação criada com sucesso!'
      })
      
      setTimeout(() => {
        navigate('/conciliacao')
      }, 2000)
      
    } catch (error) {
      console.error('Erro ao criar conciliação:', error)
      setAlert({
        type: 'error',
        message: `Erro ao criar conciliação: ${error.message}`
      })
    } finally {
      setLoading(false)
    }
  }

  const meses = [
    { value: '01', label: 'Janeiro' },
    { value: '02', label: 'Fevereiro' },
    { value: '03', label: 'Março' },
    { value: '04', label: 'Abril' },
    { value: '05', label: 'Maio' },
    { value: '06', label: 'Junho' },
    { value: '07', label: 'Julho' },
    { value: '08', label: 'Agosto' },
    { value: '09', label: 'Setembro' },
    { value: '10', label: 'Outubro' },
    { value: '11', label: 'Novembro' },
    { value: '12', label: 'Dezembro' }
  ]

  const anos = Array.from({ length: 10 }, (_, i) => new Date().getFullYear() - i)

  return (
    <div className="p-6 lg:p-8 bg-gray-50 min-h-screen">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl lg:text-3xl font-bold text-gray-900">
                Criar Conciliação
              </h1>
              <p className="text-gray-600 mt-1">
                Preencha os dados para criar uma nova conciliação
              </p>
            </div>
            <Link
              to="/conciliacao"
              className="flex items-center gap-2 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
            >
              <X className="w-4 h-4" />
              Cancelar
            </Link>
          </div>
        </div>

        {/* Alertas */}
        {alert && (
          <Alert
            type={alert.type}
            message={alert.message}
            onClose={() => setAlert(null)}
          />
        )}

        {/* Info Box - Importação XML com ANS Local */}
        <InfoBox title="Importação Inteligente de XML TISS">
          <div className="flex items-start gap-2">
            <Database className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <div>
              <p>✓ O sistema utiliza uma <strong>base local de operadoras ANS</strong> (arquivo CSV)</p>
              <p>✓ Identifica automaticamente o convênio pelo <strong>registroANS</strong> </p>
              <p>✓ Se o convênio não existir no sistema, ele é <strong>criado automaticamente</strong></p>
              <p>✓ Identifica a unidade pelo <strong>códigoPrestadorNaOperadora</strong> na configuração convênio-unidade</p>
              <p>✓ O valor total é calculado pela soma do <strong>valorTotalGeral</strong> de todas as guias</p>
              <p className="text-xs mt-2 text-green-700">👉 Utilize o botão <strong>Importar XML</strong> para preencher automaticamente todos os dados</p>
              {operadorasCarregadas && (
                <p className="text-xs text-green-600 mt-1">✅ Base de operadoras ANS carregada com sucesso</p>
              )}
            </div>
          </div>
        </InfoBox>

        {/* Buscando ANS - Loading Indicator */}
        {buscandoANS && (
          <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg flex items-center gap-3">
            <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
            <span className="text-sm text-blue-800">Consultando base de operadoras ANS...</span>
          </div>
        )}

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow">
          <div className="p-6 border-b">
            <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue-600" />
              Dados da Conciliação
            </h2>
          </div>

          <div className="p-6 space-y-6">
            {/* Pré-Nota */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Pré-Nota *
                </label>
                <div className="flex gap-2">
                  <select
                    value={formData.pre_nota_tipo}
                    onChange={(e) => handleInputChange('pre_nota_tipo', e.target.value)}
                    className="w-24 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="PS">PS</option>
                    <option value="INT">INT</option>
                    <option value="AMB">AMB</option>
                    <option value="EXA">EXA</option>
                  </select>
                  <div className="flex-1">
                    <input
                      type="text"
                      value={formData.pre_nota_numero}
                      onChange={(e) => handleInputChange('pre_nota_numero', e.target.value)}
                      placeholder="Ex: 12356"
                      className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                        errors.pre_nota_numero ? 'border-red-300' : 'border-gray-300'
                      }`}
                    />
                  </div>
                </div>
                <p className="text-xs text-gray-500 mt-1">Ex: PS/12356</p>
                {errors.pre_nota_numero && (
                  <p className="text-xs text-red-600 mt-1">{errors.pre_nota_numero}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Convênio *
                </label>
                <div className="relative">
                  <CreditCard className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <select
                    value={formData.convenio_id}
                    onChange={(e) => handleInputChange('convenio_id', e.target.value)}
                    className={`w-full pl-9 pr-3 py-2 border rounded-lg appearance-none focus:ring-2 focus:ring-blue-500 ${
                      errors.convenio_id ? 'border-red-300' : 'border-gray-300'
                    }`}
                  >
                    <option value="">Selecione um convênio</option>
                    {convenios.map((c) => (
                      <option key={c.id} value={c.id}>{c.nome} {c.codigo_ans ? `(ANS: ${c.codigo_ans})` : ''}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
                {errors.convenio_id && (
                  <p className="text-xs text-red-600 mt-1">{errors.convenio_id}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Unidade *
                </label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <select
                    value={formData.unidade_id}
                    onChange={(e) => handleInputChange('unidade_id', e.target.value)}
                    className={`w-full pl-9 pr-3 py-2 border rounded-lg appearance-none focus:ring-2 focus:ring-blue-500 ${
                      errors.unidade_id ? 'border-red-300' : 'border-gray-300'
                    }`}
                  >
                    <option value="">Selecione a unidade</option>
                    {unidades.map((u) => (
                      <option key={u.id} value={u.id}>{u.nome}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
                {errors.unidade_id && (
                  <p className="text-xs text-red-600 mt-1">{errors.unidade_id}</p>
                )}
              </div>
            </div>

            {/* Tipo Atendimento */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tipo Atendimento *
                <Tooltip content="Selecionado automaticamente conforme o tipo da pré-nota">
                  <HelpCircle className="inline w-4 h-4 ml-1 text-gray-400" />
                </Tooltip>
              </label>
              <input
                type="text"
                value={formData.tipo_atendimento}
                readOnly
                className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 text-gray-700"
              />
            </div>

            {/* Nota Fiscal e Protocolo */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nota Fiscal
                </label>
                <input
                  type="text"
                  value={formData.nota_fiscal}
                  onChange={(e) => handleInputChange('nota_fiscal', e.target.value)}
                  placeholder="Número da nota"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Protocolo
                </label>
                <input
                  type="text"
                  value={formData.protocolo}
                  onChange={(e) => handleInputChange('protocolo', e.target.value)}
                  placeholder="Número do protocolo"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Competência */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Competência
                <span className="text-gray-400 text-xs ml-2">Mês/Ano da competência (opcional)</span>
              </label>
              <div className="flex gap-2">
                <select
                  value={formData.competencia_mes}
                  onChange={(e) => handleInputChange('competencia_mes', e.target.value)}
                  className="w-40 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Mês</option>
                  {meses.map((m) => (
                    <option key={m.value} value={m.value}>{m.label}</option>
                  ))}
                </select>
                <span className="text-gray-400 py-2">de</span>
                <select
                  value={formData.competencia_ano}
                  onChange={(e) => handleInputChange('competencia_ano', e.target.value)}
                  className="w-32 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Ano</option>
                  {anos.map((ano) => (
                    <option key={ano} value={ano}>{ano}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Ano */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Ano
                <span className="text-gray-400 text-xs ml-2">Ano da conciliação (opcional)</span>
              </label>
              <select
                value={formData.ano}
                onChange={(e) => handleInputChange('ano', e.target.value)}
                className="w-32 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Selecione o ano</option>
                {anos.map((ano) => (
                  <option key={ano} value={ano}>{ano}</option>
                ))}
              </select>
            </div>

            {/* Qtd Contas e Valor */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Qtd Contas *
                </label>
                <div className="relative">
                  <Hash className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="number"
                    min="1"
                    value={formData.qtd_contas}
                    onChange={(e) => handleInputChange('qtd_contas', e.target.value)}
                    placeholder="Ex: 10"
                    className={`w-full pl-9 pr-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                      errors.qtd_contas ? 'border-red-300' : 'border-gray-300'
                    }`}
                  />
                </div>
                {errors.qtd_contas && (
                  <p className="text-xs text-red-600 mt-1">{errors.qtd_contas}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Valor Apresentado *
                </label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    value={formData.valor_apresentado}
                    onChange={(e) => handleValorChange(e.target.value)}
                    placeholder="Ex: Digite 1250.00"
                    className={`w-full pl-9 pr-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                      errors.valor_apresentado ? 'border-red-300' : 'border-gray-300'
                    }`}
                  />
                </div>
                {valorFormatado && (
                  <p className="text-xs text-gray-600 mt-1">
                    → Mostrará <strong>{valorFormatado}</strong>
                  </p>
                )}
                {errors.valor_apresentado && (
                  <p className="text-xs text-red-600 mt-1">{errors.valor_apresentado}</p>
                )}
              </div>
            </div>

            {/* Datas */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Data Apresentação *
                </label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="date"
                    value={formData.data_apresentacao}
                    onChange={(e) => handleInputChange('data_apresentacao', e.target.value)}
                    className={`w-full pl-9 pr-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                      errors.data_apresentacao ? 'border-red-300' : 'border-gray-300'
                    }`}
                  />
                </div>
                {errors.data_apresentacao && (
                  <p className="text-xs text-red-600 mt-1">{errors.data_apresentacao}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Prev. Pagamento
                  <span className="text-gray-400 text-xs ml-2">Informe a data de previsão de pagamento (opcional)</span>
                </label>
                <div className="relative">
                  <Clock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="date"
                    value={formData.data_previsao_pagamento}
                    onChange={(e) => handleInputChange('data_previsao_pagamento', e.target.value)}
                    className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* Observações */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Observações
              </label>
              <textarea
                rows={3}
                value={formData.observacoes}
                onChange={(e) => handleInputChange('observacoes', e.target.value)}
                placeholder="Observações adicionais..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 resize-none"
              />
            </div>
          </div>

          {/* Footer do Formulário */}
          <div className="p-6 border-t bg-gray-50 flex items-center justify-between rounded-b-lg">
            <Link
              to="/conciliacao"
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-white"
            >
              Cancelar
            </Link>
            
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowModalXML(true)}
                className="px-4 py-2 border border-blue-300 text-blue-700 rounded-lg hover:bg-blue-50 flex items-center gap-2"
              >
                <Upload className="w-4 h-4" />
                Importar XML
              </button>
              
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                {loading ? 'Salvando...' : 'Salvar Conciliação'}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Modal de Importação XML */}
      <ModalImportarXML
        isOpen={showModalXML}
        onClose={() => setShowModalXML(false)}
        onImport={handleImportXML}
      />
    </div>
  )
}