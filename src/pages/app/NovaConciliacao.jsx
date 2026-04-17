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
  
  // Buscar CNPJ do prestador (contratado)
  let cnpjPrestador = ''
  const identificacaoPrestador = origem?.getElementsByTagName('ans:identificacaoPrestador')[0] ||
                                  origem?.getElementsByTagName('identificacaoPrestador')[0]
  
  if (identificacaoPrestador) {
    const cnpjElement = identificacaoPrestador.getElementsByTagName('ans:CNPJ')[0] ||
                        identificacaoPrestador.getElementsByTagName('CNPJ')[0]
    cnpjPrestador = cnpjElement?.textContent || ''
  }
  
  // Buscar código do prestador na operadora
  let codigoPrestador = ''
  if (identificacaoPrestador) {
    const codigoElement = identificacaoPrestador.getElementsByTagName('ans:codigoPrestadorNaOperadora')[0] ||
                          identificacaoPrestador.getElementsByTagName('codigoPrestadorNaOperadora')[0]
    codigoPrestador = codigoElement?.textContent || ''
  }

  return {
    tipoTransacao: identificacaoTransacao ? getElementValue(identificacaoTransacao, 'tipoTransacao') : '',
    sequencialTransacao: identificacaoTransacao ? getElementValue(identificacaoTransacao, 'sequencialTransacao') : '',
    dataRegistroTransacao: identificacaoTransacao ? getElementValue(identificacaoTransacao, 'dataRegistroTransacao') : '',
    horaRegistroTransacao: identificacaoTransacao ? getElementValue(identificacaoTransacao, 'horaRegistroTransacao') : '',
    codigoPrestador: codigoPrestador,
    cnpjPrestador: cnpjPrestador,
    registroANS: destino ? getElementValue(destino, 'registroANS') : '',
    numeroLote: (() => {
      const loteGuias = xmlDoc.getElementsByTagName('ans:loteGuias')[0] || 
                        xmlDoc.getElementsByTagName('loteGuias')[0]
      return loteGuias ? getElementValue(loteGuias, 'numeroLote') : ''
    })()
  }
}

/**
 * Função principal para extrair dados do XML TISS (ENVIO_LOTE_GUIAS)
 */
const extrairDadosDoXML = (xmlDoc) => {
  const cabecalho = extrairCabecalho(xmlDoc)
  
  // Buscar o lote de guias
  const loteGuias = xmlDoc.getElementsByTagName('ans:loteGuias')[0] || 
                    xmlDoc.getElementsByTagName('loteGuias')[0]
  
  const numeroLote = loteGuias ? getElementValue(loteGuias, 'numeroLote') : ''
  
  // Buscar todas as guias SP-SADT
  const guias = xmlDoc.getElementsByTagName('ans:guiaSP-SADT') ||
                xmlDoc.getElementsByTagName('guiaSP-SADT')
  
  let valorTotalGeral = 0
  let qtdContas = 0
  const guiasExtraidas = []
  
  for (let i = 0; i < guias.length; i++) {
    const guia = guias[i]
    
    // Extrair valor total da guia
    const valorTotal = guia.getElementsByTagName('ans:valorTotal')[0] ||
                       guia.getElementsByTagName('valorTotal')[0]
    
    let valorTotalGuia = 0
    if (valorTotal) {
      const valorTotalGeralElem = valorTotal.getElementsByTagName('ans:valorTotalGeral')[0] ||
                                   valorTotal.getElementsByTagName('valorTotalGeral')[0]
      valorTotalGuia = parseFloat(valorTotalGeralElem?.textContent || '0')
    }
    
    // Se não encontrou no valorTotal, tentar somar os procedimentos
    if (valorTotalGuia === 0) {
      const procedimentosExecutados = guia.getElementsByTagName('ans:procedimentosExecutados')[0] ||
                                       guia.getElementsByTagName('procedimentosExecutados')[0]
      if (procedimentosExecutados) {
        const procedimentos = procedimentosExecutados.getElementsByTagName('ans:procedimentoExecutado') ||
                              procedimentosExecutados.getElementsByTagName('procedimentoExecutado')
        for (let j = 0; j < procedimentos.length; j++) {
          const valorTotalElem = procedimentos[j].getElementsByTagName('ans:valorTotal')[0] ||
                                  procedimentos[j].getElementsByTagName('valorTotal')[0]
          valorTotalGuia += parseFloat(valorTotalElem?.textContent || '0')
        }
      }
    }
    
    valorTotalGeral += valorTotalGuia
    qtdContas++
    
    guiasExtraidas.push({
      tipoGuia: 'guiaSP-SADT',
      valorTotalGeral: valorTotalGuia
    })
  }
  
  // Buscar também guias de internação se houver
  const guiasInternacao = xmlDoc.getElementsByTagName('ans:guiaResumoInternacao') ||
                          xmlDoc.getElementsByTagName('guiaResumoInternacao')
  
  for (let i = 0; i < guiasInternacao.length; i++) {
    const guia = guiasInternacao[i]
    const valorTotal = guia.getElementsByTagName('ans:valorTotal')[0] ||
                       guia.getElementsByTagName('valorTotal')[0]
    const valorTotalGuia = parseFloat(getElementValue(valorTotal, 'valorTotalGeral') || '0')
    
    valorTotalGeral += valorTotalGuia
    qtdContas++
    
    guiasExtraidas.push({
      tipoGuia: 'guiaResumoInternacao',
      valorTotalGeral: valorTotalGuia
    })
  }
  
  // Determinar tipo de atendimento baseado nas guias
  let tipoAtendimento = 'Pronto Socorro'
  if (guiasInternacao.length > 0) {
    tipoAtendimento = 'Internação'
  }
  
  const numeroPreNota = numeroLote || cabecalho.numeroLote || 
                        (guias[0]?.getElementsByTagName('ans:numeroGuiaPrestador')[0]?.textContent || '').substring(0, 10)
  
  // Buscar nome do prestador/contratado
  let nomePrestador = ''
  const prestadorParaOperadora = xmlDoc.getElementsByTagName('ans:prestadorParaOperadora')[0]
  if (prestadorParaOperadora) {
    const loteGuiasElem = prestadorParaOperadora.getElementsByTagName('ans:loteGuias')[0]
    if (loteGuiasElem) {
      const guiasTISS = loteGuiasElem.getElementsByTagName('ans:guiasTISS')[0]
      if (guiasTISS) {
        const primeiraGuia = guiasTISS.getElementsByTagName('ans:guiaSP-SADT')[0]
        if (primeiraGuia) {
          const dadosSolicitante = primeiraGuia.getElementsByTagName('ans:dadosSolicitante')[0]
          if (dadosSolicitante) {
            nomePrestador = getElementValue(dadosSolicitante, 'nomeContratadoSolicitante')
          }
        }
      }
    }
  }
  
  console.log('📊 Dados extraídos do XML:', {
    pre_nota_numero: numeroPreNota,
    pre_nota_tipo: tipoAtendimento === 'Internação' ? 'INT' : 'PS',
    qtd_contas: qtdContas,
    valor_apresentado: valorTotalGeral.toFixed(2),
    tipo_atendimento: tipoAtendimento,
    data_apresentacao: cabecalho.dataRegistroTransacao,
    registroANS: cabecalho.registroANS,
    codigoPrestador: cabecalho.codigoPrestador,
    nomePrestador: nomePrestador,
    valorTotalGeral: valorTotalGeral
  })
  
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
    cnpjPrestador: cabecalho.cnpjPrestador,
    nomeOperadora: '',
    nomePrestador: nomePrestador,
    cabecalho: cabecalho,
    guias: guiasExtraidas,
    valorTotalGeral: valorTotalGeral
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
  const [buscandoConvenio, setBuscandoConvenio] = useState(false)
  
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
        .select('id, nome, codigo_ans, registro_ans, cnpj')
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
   * Busca convênio pelo registro ANS no banco de dados
   */
  const buscarConvenioPorRegistroANS = async (registroANS) => {
    if (!registroANS || !tenantAtual?.id) return null
    
    try {
      const { data, error } = await supabase
        .from('convenios')
        .select('id, nome, codigo_ans, registro_ans, cnpj')
        .eq('tenant_id', tenantAtual.id)
        .eq('registro_ans', String(registroANS))
        .eq('status', 'ativo')
        .maybeSingle()
      
      if (error) throw error
      
      if (data) {
        console.log(`✅ Convênio encontrado: ${data.nome} (ANS: ${data.registro_ans})`)
        return data
      }
      
      console.log(`⚠️ Nenhum convênio encontrado com ANS ${registroANS}`)
      return null
    } catch (error) {
      console.error('Erro ao buscar convênio por registro ANS:', error)
      return null
    }
  }

  /**
   * Busca convênio pelo CNPJ
   */
  const buscarConvenioPorCNPJ = async (cnpj) => {
    if (!cnpj || !tenantAtual?.id) return null
    
    const cnpjLimpo = cnpj.replace(/[^0-9]/g, '')
    
    try {
      const { data, error } = await supabase
        .from('convenios')
        .select('id, nome, codigo_ans, registro_ans, cnpj')
        .eq('tenant_id', tenantAtual.id)
        .eq('cnpj', cnpjLimpo)
        .eq('status', 'ativo')
        .maybeSingle()
      
      if (error) throw error
      
      return data || null
    } catch (error) {
      console.error('Erro ao buscar convênio por CNPJ:', error)
      return null
    }
  }

  /**
   * Cria um novo convênio a partir dos dados do XML
   */
  const criarConvenioDoXML = async (registroANS, nomeOperadora) => {
    if (!tenantAtual?.id) return null
    
    try {
      const novoConvenio = {
        tenant_id: tenantAtual.id,
        nome: nomeOperadora || `Operadora ${registroANS}`,
        registro_ans: String(registroANS),
        codigo_ans: String(registroANS),
        tipo: 'operadora',
        status: 'ativo',
        created_by: profile?.id,
        created_at: new Date(),
        updated_at: new Date()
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
      
      return data
    } catch (error) {
      console.error('Erro ao criar convênio:', error)
      return null
    }
  }

  /**
   * Busca unidade pelo código do prestador na tabela convenio_unidade_config
   */
  const buscarUnidadePorCodigoPrestador = async (codigoPrestador, convenioId) => {
    if (!codigoPrestador || !convenioId) return null
    
    try {
      const { data, error } = await supabase
        .from('convenio_unidade_config')
        .select(`
          unidade_id,
          unidades (
            id,
            nome,
            cnpj,
            cidade,
            uf,
            status
          )
        `)
        .eq('convenio_id', convenioId)
        .eq('codigo_prestador', codigoPrestador)
        .maybeSingle()
      
      if (error && error.code !== 'PGRST116') {
        console.error('Erro ao buscar unidade:', error)
      }
      
      if (data?.unidades) {
        console.log(`✅ Unidade encontrada: ${data.unidades.nome} (Código: ${codigoPrestador})`)
        return data.unidades
      }
      
      console.log(`⚠️ Nenhuma unidade configurada para o código prestador ${codigoPrestador}`)
      return null
    } catch (error) {
      console.error('Erro ao buscar unidade:', error)
      return null
    }
  }

  /**
   * Busca unidade pelo nome (fallback)
   */
  const buscarUnidadePorNome = async (nomeUnidade) => {
    if (!nomeUnidade || !tenantAtual?.id) return null
    
    try {
      const { data, error } = await supabase
        .from('unidades')
        .select('id, nome')
        .eq('tenant_id', tenantAtual.id)
        .ilike('nome', `%${nomeUnidade}%`)
        .eq('status', 'ativo')
        .limit(1)
        .maybeSingle()
      
      if (error) throw error
      
      return data || null
    } catch (error) {
      console.error('Erro ao buscar unidade por nome:', error)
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
   * Processa os dados importados do XML
   */
  const handleImportXML = async (dadosXML) => {
    let alertMessage = ''
    let alertType = 'success'
    let convenioId = ''
    let unidadeId = ''
    let valorTotal = 0
    
    try {
      // Calcular valor total corretamente
      if (dadosXML.valor_apresentado) {
        valorTotal = parseFloat(dadosXML.valor_apresentado)
      } else if (dadosXML.valorTotalGeral) {
        valorTotal = parseFloat(dadosXML.valorTotalGeral)
      } else if (dadosXML.guias && dadosXML.guias.length > 0) {
        valorTotal = dadosXML.guias.reduce((sum, guia) => sum + (guia.valorTotalGeral || 0), 0)
      }
      
      console.log('💰 Valor total calculado:', valorTotal)
      
      // 1. Buscar convênio pelo registroANS no banco de dados
      if (dadosXML.registroANS) {
        setBuscandoConvenio(true)
        
        let convenio = await buscarConvenioPorRegistroANS(dadosXML.registroANS)
        
        if (!convenio && dadosXML.cnpjPrestador) {
          convenio = await buscarConvenioPorCNPJ(dadosXML.cnpjPrestador)
        }
        
        if (!convenio) {
          // Criar novo convênio
          convenio = await criarConvenioDoXML(dadosXML.registroANS, dadosXML.nomePrestador)
          if (convenio) {
            alertMessage = `Convênio criado automaticamente: ${convenio.nome}`
          } else {
            alertMessage = `Não foi possível criar o convênio para ANS ${dadosXML.registroANS}. Por favor, cadastre manualmente.`
            alertType = 'warning'
          }
        } else {
          alertMessage = `Convênio encontrado: ${convenio.nome}`
        }
        
        if (convenio) {
          convenioId = convenio.id
          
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
        }
      } else {
        alertMessage = 'Código ANS não encontrado no XML. Por favor, selecione convênio manualmente.'
        alertType = 'warning'
      }
      
      setBuscandoConvenio(false)
      
      // Processar data de competência a partir da data de apresentação
      let competenciaMes = dadosXML.competencia_mes
      let competenciaAno = dadosXML.competencia_ano
      
      if (dadosXML.data_apresentacao && !competenciaMes) {
        const dataParts = dadosXML.data_apresentacao.split('-')
        if (dataParts.length === 3) {
          competenciaMes = dataParts[1]
          competenciaAno = dataParts[0]
        }
      }
      
      // Atualizar formulário
      setFormData(prev => ({
        ...prev,
        pre_nota_tipo: dadosXML.pre_nota_tipo || prev.pre_nota_tipo,
        pre_nota_numero: dadosXML.pre_nota_numero || '',
        qtd_contas: dadosXML.qtd_contas || '1',
        valor_apresentado: valorTotal > 0 ? valorTotal.toString() : prev.valor_apresentado,
        tipo_atendimento: dadosXML.tipo_atendimento || prev.tipo_atendimento,
        data_apresentacao: dadosXML.data_apresentacao || prev.data_apresentacao,
        ano: dadosXML.ano || competenciaAno || prev.ano,
        competencia_mes: competenciaMes || '',
        competencia_ano: competenciaAno || '',
        convenio_id: convenioId || prev.convenio_id,
        unidade_id: unidadeId || prev.unidade_id
      }))

      // Atualizar valor formatado
      if (valorTotal > 0) {
        setValorFormatado(valorTotal.toLocaleString('pt-BR', {
          style: 'currency',
          currency: 'BRL'
        }))
      }

      const qtdGuias = dadosXML.guias?.length || 0
      const observacaoExtra = `\nImportado de XML TISS - ${qtdGuias} guia(s) processada(s) - Valor total: R$ ${valorTotal.toFixed(2)}`
      
      setFormData(prev => ({
        ...prev,
        observacoes: (prev.observacoes + observacaoExtra).trim()
      }))

      setAlert({
        type: alertType,
        message: alertMessage || `XML importado com sucesso! ${dadosXML.qtd_contas || qtdGuias} guia(s) processada(s) no valor total de ${valorTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`
      })

    } catch (error) {
      console.error('Erro ao processar dados do XML:', error)
      setAlert({
        type: 'error',
        message: `Erro ao processar os dados do XML: ${error.message}`
      })
      setBuscandoConvenio(false)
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

        {/* Info Box - Importação XML */}
        <InfoBox title="Importação Inteligente de XML TISS">
          <div className="flex items-start gap-2">
            <Database className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <div>
              <p>✓ O sistema busca automaticamente o convênio pelo <strong>registroANS</strong> no banco de dados</p>
              <p>✓ Se o convênio não existir, ele é <strong>criado automaticamente</strong></p>
              <p>✓ Identifica a unidade pelo <strong>códigoPrestadorNaOperadora</strong> na configuração convênio-unidade</p>
              <p>✓ O valor total é calculado pela soma do <strong>valorTotalGeral</strong> de todas as guias</p>
              <p className="text-xs mt-2 text-green-700">👉 Utilize o botão <strong>Importar XML</strong> para preencher automaticamente todos os dados</p>
            </div>
          </div>
        </InfoBox>

        {/* Buscando Convênio - Loading Indicator */}
        {buscandoConvenio && (
          <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg flex items-center gap-3">
            <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
            <span className="text-sm text-blue-800">Buscando convênio no sistema...</span>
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
                      <option key={c.id} value={c.id}>{c.nome} {c.registro_ans ? `(ANS: ${c.registro_ans})` : ''}</option>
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
