import { swalInfo } from '../../lib/swal'
import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { processarMensagemTiss } from '../../services/tissMensagensService'
import { X, CheckCircle, ArrowLeft, Loader, AlertCircle, Eye, Hash, Clock, Database, Save, List, Activity, Check, RefreshCw, Info, Sparkles, Shield, Zap, Layers } from 'lucide-react'
import { ImportarDemonstrativoIcon as Upload, ImportarDemonstrativoIcon as FileUp, UnidadeClinicaIcon as Building2, DocumentoClinicoIcon as FileText, AgendaClinicaIcon as Calendar, NotaFiscalIcon as Receipt, FinanceiroClinicoIcon as DollarSign, RelatorioClinicoIcon as BarChart3 } from '../../components/layout/MedSyncCoreIcons'
import { GuiaFaturamentoIcon as FileCode, ConvenioCardIcon as CreditCard } from '../../components/layout/MedSyncTissIcons'

// =============================================
// FUNÇÃO PARA EXTRAIR TEXTO DE ELEMENTOS XML
// =============================================
const getElementText = (element, selector) => {
  if (!element) return ''
  
  let el = element.querySelector(selector)
  if (el) return el.textContent || ''
  
  el = element.querySelector(`ans\\:${selector}`)
  if (el) return el.textContent || ''
  
  el = element.querySelector(`*|${selector}`)
  if (el) return el.textContent || ''
  
  return ''
}

// =============================================
// FUNÇÃO PARA EXTRAIR TODOS OS ELEMENTOS POR NOME
// =============================================
const getElementsByLocalName = (element, name) => {
  const result = []
  if (!element) return result
  
  const search = (node) => {
    for (let i = 0; i < node.children.length; i++) {
      const child = node.children[i]
      const localName = child.localName || child.tagName
      if (localName === name || localName === `ans:${name}`) {
        result.push(child)
      }
      if (child.children && child.children.length > 0) {
        search(child)
      }
    }
  }
  
  search(element)
  return result
}

// =============================================
// FUNÇÃO PARA EXTRAIR DADOS DO PRESTADOR
// =============================================
const extractPrestadorData = (xmlDoc) => {
  let codigoPrestador = ''
  
  // Tentar buscar de várias formas possíveis no XML
  const allElements = xmlDoc.getElementsByTagName('*')
  
  for (let i = 0; i < allElements.length; i++) {
    const el = allElements[i]
    const localName = el.localName || el.tagName
    
    // Buscar em dadosPrestador
    if (localName === 'dadosPrestador' || localName === 'ans:dadosPrestador') {
      codigoPrestador = getElementText(el, 'codigoPrestador') || 
                       getElementText(el, 'codigoPrestadorNaOperadora') ||
                       getElementText(el, 'numeroRegistroAns') ||
                       ''
      if (codigoPrestador) break
    }
    
    // Buscar em dadosComplementaresPrestador
    if (localName === 'dadosComplementaresPrestador' || localName === 'ans:dadosComplementaresPrestador') {
      codigoPrestador = getElementText(el, 'codigoPrestador') || ''
      if (codigoPrestador) break
    }
    
    // Buscar em prestadorParaOperadora
    if (localName === 'prestadorParaOperadora' || localName === 'ans:prestadorParaOperadora') {
      const dadosPrestador = el.querySelector('*|dadosPrestador, ans\\:dadosPrestador, dadosPrestador')
      if (dadosPrestador) {
        codigoPrestador = getElementText(dadosPrestador, 'codigoPrestador') || 
                         getElementText(dadosPrestador, 'codigoPrestadorNaOperadora') || ''
        if (codigoPrestador) break
      }
    }
    
    // Buscar em operadoraParaPrestador
    if (localName === 'operadoraParaPrestador' || localName === 'ans:operadoraParaPrestador') {
      const dadosPrestador = el.querySelector('*|dadosPrestador, ans\\:dadosPrestador, dadosPrestador')
      if (dadosPrestador) {
        codigoPrestador = getElementText(dadosPrestador, 'codigoPrestador') || 
                         getElementText(dadosPrestador, 'codigoPrestadorNaOperadora') || ''
        if (codigoPrestador) break
      }
    }
    
    // Buscar diretamente como elemento filho
    if (localName === 'codigoPrestador' || localName === 'codigoPrestadorNaOperadora') {
      codigoPrestador = el.textContent || ''
      if (codigoPrestador) break
    }
  }
  
  return codigoPrestador
}

// =============================================
// FUNÇÃO PARA EXTRAIR CODIGO_PRESTADOR DO ELEMENTO GUIA
// =============================================
const extractCodigoPrestadorFromGuia = (guiaElement) => {
  // Tentar extrair diretamente do elemento guia
  let codigo = getElementText(guiaElement, 'codigoPrestador') ||
               getElementText(guiaElement, 'codigoPrestadorNaOperadora')
  
  // Se não encontrou, buscar nos pais
  if (!codigo) {
    let parent = guiaElement.parentElement
    let attempts = 0
    while (parent && attempts < 5) {
      const localName = parent.localName || parent.tagName
      if (localName === 'dadosPrestador' || localName === 'ans:dadosPrestador') {
        codigo = getElementText(parent, 'codigoPrestador') ||
                 getElementText(parent, 'codigoPrestadorNaOperadora')
        if (codigo) break
      }
      parent = parent.parentElement
      attempts++
    }
  }
  
  return codigo || ''
}

const parseMoney = (value) => parseFloat(String(value || '0').replace(',', '.')) || 0

const normalizeXmlText = (xmlText) => {
  const text = String(xmlText || '').trim()
  const firstRoot = text.search(/<mensagemTISS\b/)
  if (firstRoot === -1) return text

  const closeTag = '</mensagemTISS>'
  const firstClose = text.indexOf(closeTag, firstRoot)
  if (firstClose === -1) return text

  return text.slice(0, firstClose + closeTag.length)
}

const extractDebitosCreditos = (parent) => getElementsByLocalName(parent, 'debitosCreditos').map((item) => ({
  indicador: getElementText(item, 'indicador'),
  tipo_debito_credito: getElementText(item, 'tipoDebitoCredito'),
  descricao: getElementText(item, 'descricaoDbCr'),
  valor: parseMoney(getElementText(item, 'valorDbCr'))
}))

const extrairDadosGlosaGuia = (guia) => {
  const motivos = [
    ...getElementsByLocalName(guia, 'motivoGlosaGuia'),
    ...getElementsByLocalName(guia, 'relacaoGlosa')
  ]

  const codigos = []
  const descricoes = []

  motivos.forEach((motivo) => {
    const codigo = getElementText(motivo, 'codigoGlosa') || getElementText(motivo, 'tipoGlosa')
    const descricao = getElementText(motivo, 'descricaoGlosa') || getElementText(motivo, 'motivoGlosa')
    if (codigo) codigos.push(codigo)
    if (descricao) descricoes.push(descricao)
  })

  return {
    codigo: [...new Set(codigos)].join(', ') || 'N/A',
    descricao: [...new Set(descricoes)].join('; ')
  }
}

const calcularTributos = ({ valorLiberadoBruto, valorLiberadoLiquido, totalDebitos, debitosCreditos }) => {
  const debitosCreditosTotal = debitosCreditos.reduce((sum, item) => sum + (item.valor || 0), 0)
  const valorTributos = Math.max(0, parseMoney(totalDebitos) - debitosCreditosTotal)
  const valorRetido = valorTributos || Math.max(0, parseMoney(valorLiberadoBruto) - parseMoney(valorLiberadoLiquido) - debitosCreditosTotal)

  return {
    valor_total_tributos: Number(valorRetido.toFixed(2)),
    total_debitos: parseMoney(totalDebitos),
    total_debitos_creditos: Number(debitosCreditosTotal.toFixed(2)),
    observacao: valorRetido > 0
      ? 'Tributos/retencoes calculados pela diferenca entre total de debitos e debitos/creditos discriminados no demonstrativo.'
      : ''
  }
}


const parseXML = (xmlText) => {
  const parser = new DOMParser()
  const xmlDoc = parser.parseFromString(normalizeXmlText(xmlText), 'text/xml')
  
  const parseError = xmlDoc.querySelector('parsererror')
  if (parseError) {
    throw new Error('Erro ao parsear XML: ' + parseError.textContent)
  }
  
  // Extrair código do prestador
  const codigoPrestador = extractPrestadorData(xmlDoc)
  
  let tipoTransacao = ''
  const allElements = xmlDoc.getElementsByTagName('*')
  for (let i = 0; i < allElements.length; i++) {
    if (allElements[i].localName === 'tipoTransacao' || allElements[i].tagName === 'tipoTransacao') {
      tipoTransacao = allElements[i].textContent
      break
    }
  }
  
  let dados = {
    tipo: tipoTransacao,
    numeroLote: '',
    numeroProtocolo: '',
    dataEnvio: '',
    valorTotal: 0,
    valorTotalGlosa: 0,
    guias: [],
    demonstrativos: [],
    codigoPrestador: codigoPrestador || '' // ADICIONADO
  }
  
  if (tipoTransacao === 'DEMONSTRATIVO_ANALISE_CONTA') {
    // Buscar todos os demonstrativos
    const demonstrativos = []
    for (let i = 0; i < allElements.length; i++) {
      const el = allElements[i]
      const localName = el.localName || el.tagName
      if (localName === 'demonstrativoAnaliseConta' || localName === 'ans:demonstrativoAnaliseConta') {
        demonstrativos.push(el)
      }
    }
    
    if (demonstrativos.length === 0) {
      const demonstrativosRetorno = xmlDoc.querySelector('*|demonstrativosRetorno, ans\\:demonstrativosRetorno')
      if (demonstrativosRetorno) {
        for (let i = 0; i < demonstrativosRetorno.children.length; i++) {
          const child = demonstrativosRetorno.children[i]
          if (child.localName === 'demonstrativoAnaliseConta' || child.localName === 'ans:demonstrativoAnaliseConta') {
            demonstrativos.push(child)
          }
        }
      }
    }
    
    let totalGeralInformado = 0
    let totalGeralGlosa = 0
    
    for (let idx = 0; idx < demonstrativos.length; idx++) {
      const demo = demonstrativos[idx]
      
      let registroANS = ''
      let nomeOperadora = ''
      let numeroDemonstrativo = ''
      let dataEmissao = ''
      
      const cabecalho = demo.querySelector('*|cabecalhoDemonstrativo, ans\\:cabecalhoDemonstrativo')
      if (cabecalho) {
        registroANS = getElementText(cabecalho, 'registroANS')
        nomeOperadora = getElementText(cabecalho, 'nomeOperadora')
        numeroDemonstrativo = getElementText(cabecalho, 'numeroDemonstrativo')
        dataEmissao = getElementText(cabecalho, 'dataEmissao')
      }
      
      let valorInformadoGeral = parseFloat(getElementText(demo, 'valorInformadoGeral') || '0')
      let valorGlosaGeral = parseFloat(getElementText(demo, 'valorGlosaGeral') || '0')
      
      const guiasDoDemo = []
      const relacaoGuiasNodes = getElementsByLocalName(demo, 'relacaoGuias')
      
      for (const guiaEl of relacaoGuiasNodes) {
        const guiaNumero = getElementText(guiaEl, 'numeroGuiaPrestador')
        const guiaValor = parseFloat(getElementText(guiaEl, 'valorInformadoGuia') || '0')
        const guiaGlosa = parseFloat(getElementText(guiaEl, 'valorGlosaGuia') || '0')
        
        if (guiaNumero) {
          guiasDoDemo.push({
            numeroGuia: guiaNumero,
            valorTotal: guiaValor,
            valorGlosa: guiaGlosa,
            beneficiario: getElementText(guiaEl, 'nomeBeneficiario'),
            carteira: getElementText(guiaEl, 'numeroCarteira'),
            senha: getElementText(guiaEl, 'senha'),
            codigoPrestador: codigoPrestador || ''
          })
          totalGeralInformado += guiaValor
          totalGeralGlosa += guiaGlosa
        }
      }
      
      dados.demonstrativos.push({
        registroANS,
        nomeOperadora,
        numeroDemonstrativo,
        dataEmissao,
        valorInformado: valorInformadoGeral,
        valorGlosa: valorGlosaGeral,
        totalGuias: guiasDoDemo.length,
        guias: guiasDoDemo,
        codigoPrestador: codigoPrestador || ''
      })
      
      if (idx === 0) {
        dados.registroANS = registroANS
        dados.nomeOperadora = nomeOperadora
        dados.numeroDemonstrativo = numeroDemonstrativo
        dados.dataEnvio = dataEmissao
        dados.guias = guiasDoDemo
      }
    }
    
    dados.valorTotal = totalGeralInformado
    dados.valorTotalGlosa = totalGeralGlosa
    
    const primeiroDemonstrativo = demonstrativos[0]
    if (primeiroDemonstrativo) {
      const dadosConta = primeiroDemonstrativo.querySelector('*|dadosConta, ans\\:dadosConta')
      if (dadosConta) {
        const dadosProtocolo = dadosConta.querySelector('*|dadosProtocolo, ans\\:dadosProtocolo')
        if (dadosProtocolo) {
          dados.numeroLote = getElementText(dadosProtocolo, 'numeroLotePrestador')
          dados.numeroProtocolo = getElementText(dadosProtocolo, 'numeroProtocolo')
        }
      }
    }
  } else if (tipoTransacao === 'DEMONSTRATIVO_PAGAMENTO') {
    const demonstrativos = getElementsByLocalName(xmlDoc, 'demonstrativoPagamento')
    let totalGuias = 0
    let totalInformado = 0
    let totalGlosa = 0
    let totalTributos = 0

    for (const demo of demonstrativos) {
      const cabecalho = demo.querySelector('*|cabecalhoDemonstrativo, ans\\:cabecalhoDemonstrativo')
      const totaisBrutos = demo.querySelector('*|totaisBrutosDemonstrativo, ans\\:totaisBrutosDemonstrativo')
      const totaisLiquidos = demo.querySelector('*|totaisLiquidosDemonstrativo, ans\\:totaisLiquidosDemonstrativo')
      const debitosDemo = extractDebitosCreditos(demo.querySelector('*|totaisDemonstrativo, ans\\:totaisDemonstrativo') || demo)
      const tributos = calcularTributos({
        valorLiberadoBruto: parseMoney(getElementText(totaisBrutos, 'valorLiberadoBruto')),
        valorLiberadoLiquido: parseMoney(getElementText(totaisLiquidos, 'valorLiberadoDemonstrativo')),
        totalDebitos: parseMoney(getElementText(totaisLiquidos, 'totalDebitosDemonstrativo')),
        debitosCreditos: debitosDemo
      })
      totalTributos += tributos.valor_total_tributos
      totalInformado += parseMoney(getElementText(totaisBrutos, 'valorInformadoBruto'))
      const guiasDoDemo = getElementsByLocalName(demo, 'guiasDoLote').map((guiaEl) => ({
        numeroGuia: getElementText(guiaEl, 'numeroGuiaPrestador').trim(),
        valorTotal: parseMoney(getElementText(guiaEl, 'valorProcessadoGuia')),
        valorGlosa: parseMoney(getElementText(guiaEl, 'valorGlosaGuia')),
        senha: getElementText(guiaEl, 'senha'),
        codigoPrestador: codigoPrestador || ''
      }))
      totalGuias += guiasDoDemo.length
      const valorGlosaGuiasDemo = guiasDoDemo.reduce((sum, guia) => sum + guia.valorGlosa, 0)
      totalGlosa += guiasDoDemo.length > 0 ? valorGlosaGuiasDemo : parseMoney(getElementText(totaisBrutos, 'valorGlosaBruto'))

      dados.demonstrativos.push({
        registroANS: getElementText(cabecalho, 'registroANS'),
        nomeOperadora: getElementText(cabecalho, 'nomeOperadora'),
        numeroDemonstrativo: getElementText(cabecalho, 'numeroDemonstrativo'),
        dataEmissao: getElementText(cabecalho, 'dataEmissao'),
        valorInformado: parseMoney(getElementText(totaisBrutos, 'valorInformadoBruto')),
        valorGlosa: guiasDoDemo.length > 0 ? valorGlosaGuiasDemo : parseMoney(getElementText(totaisBrutos, 'valorGlosaBruto')),
        valorTributos: tributos.valor_total_tributos,
        totalGuias: guiasDoDemo.length,
        guias: guiasDoDemo,
        codigoPrestador: codigoPrestador || ''
      })

      if (dados.guias.length === 0) dados.guias = guiasDoDemo
    }

    const primeiroProtocolo = getElementsByLocalName(xmlDoc, 'relacaoProtocolos')[0]
    dados.numeroProtocolo = getElementText(primeiroProtocolo, 'numeroProtocolo')
    dados.numeroLote = getElementText(primeiroProtocolo, 'numeroLote')
    dados.valorTotal = totalInformado
    dados.valorTotalGlosa = totalGlosa
    dados.valorTotalTributos = Number(totalTributos.toFixed(2))
    dados.totalGuias = totalGuias
  }
  
  return dados
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function UploadXML() {
  const { id } = useParams()
  const navigate = useNavigate()
  const fileInputRef = useRef(null)
  
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [conciliacao, setConciliacao] = useState(null)
  const [arquivo, setArquivo] = useState(null)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploaded, setUploaded] = useState(false)
  const [xmlPreview, setXmlPreview] = useState(null)
  const [showPreview, setShowPreview] = useState(false)
  const [guiasSalvas, setGuiasSalvas] = useState([])
  const [glosasSalvas, setGlosasSalvas] = useState([])
  const [_demonstrativosSalvos, setDemonstrativosSalvos] = useState([])
  const [processStats, setProcessStats] = useState({
    totalDemonstrativos: 0,
    totalGuias: 0,
    totalGlosas: 0,
    valorTotalInformado: 0,
    valorTotalGlosa: 0,
    protocolo: '',
    lote: '',
    codigoPrestador: ''
  })
  const [processingError, setProcessingError] = useState(null)
  const [processLogs, setProcessLogs] = useState([])

  useEffect(() => {
    carregarConciliacao()
  }, [id])

  const carregarConciliacao = async () => {
    try {
      const { data } = await supabase
        .from('conciliacoes')
        .select('*, unidades(nome), convenios(nome)')
        .eq('id', id)
        .single()
      setConciliacao(data)
    } catch (error) {
      console.error('Erro ao carregar:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleFileChange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    
    if (!file.name.toLowerCase().endsWith('.xml')) {
      void swalInfo('Aviso', 'Por favor, selecione um arquivo XML válido')
      return
    }
    
    setArquivo(file)
    setProcessingError(null)
    
    try {
      const text = await file.text()
      const dados = parseXML(text)
      setXmlPreview(dados)
      setShowPreview(true)
    } catch (error) {
      console.error('Erro ao ler XML:', error)
      setProcessingError('Erro ao ler arquivo XML: ' + error.message)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!arquivo) {
      void swalInfo('Aviso', 'Selecione um arquivo XML')
      return
    }
    if (!conciliacao?.id || !conciliacao?.convenio_id) {
      void swalInfo('Aviso', 'A conciliação/convênio não foi carregada. Recarregue a tela antes de importar.')
      return
    }

    setSaving(true)
    setUploadProgress(0)
    setProcessingError(null)
    setProcessLogs([])

    const addLog = (message, type = 'info') => {
      console.log(message)
      setProcessLogs((prev) => [...prev, { message, type, timestamp: new Date().toLocaleTimeString() }])
    }

    try {
      addLog('Lendo XML original...')
      const xmlText = await arquivo.text()
      if (!xmlText.trim()) throw new Error('O arquivo XML está vazio.')
      setUploadProgress(15)

      addLog('Registrando o XML na Caixa de Retornos TISS...')
      const { data: queueResponse, error: queueError } = await supabase.functions.invoke('integracao-tiss', {
        body: {
          acao: 'registrar_retorno_tiss_manual',
          convenio_id: conciliacao.convenio_id,
          conciliacao_id: id,
          xml: xmlText,
          file_name: arquivo.name,
        },
      })
      if (queueError) throw queueError
      if (!queueResponse?.success || !queueResponse?.data?.id) {
        throw new Error(queueResponse?.error || 'Não foi possível registrar o XML na Caixa de Retornos TISS.')
      }

      const queuedMessage = queueResponse.data
      const alreadyProcessed = Boolean(queueResponse.duplicate) && queuedMessage.status_processamento === 'processado'
      let processedMessage = queuedMessage
      if (!alreadyProcessed) {
        if (queuedMessage.status_processamento === 'ignorado') {
          throw new Error('Este XML já foi marcado como ignorado. Reative a mensagem na Caixa de Retornos TISS antes de processar.')
        }
        if (queuedMessage.status_processamento === 'processando') {
          throw new Error('Este XML já está sendo processado. Atualize a Caixa de Retornos TISS para consultar o resultado.')
        }
        setUploadProgress(45)
        addLog('Aplicando as regras centrais de validação XSD e processamento TISS...')
        processedMessage = await processarMensagemTiss({ mensagemId: queuedMessage.id })
      } else {
        addLog('Este XML já havia sido processado. Reutilizando o resultado registrado, sem duplicar lançamentos.', 'warning')
      }

      const resumo = processedMessage?.metadata?.resumo_normalizado || {}
      const aplicacao = processedMessage?.metadata?.aplicacao || {}
      const totais = resumo.totais || {}
      const totaisInformados = resumo.totais_informados_operadora || {}
      const tipoTransacao = processedMessage?.tipo_mensagem || resumo.tipo_mensagem || 'DESCONHECIDO'
      const valorGlosaInformado = Number(totais.valor_glosa_informado_operadora ?? aplicacao.valor_glosa_informado ?? totaisInformados.valor_glosa ?? totais.valor_glosa ?? 0)
      const valorGlosaAplicavel = Number(totais.valor_glosa_aplicavel ?? totais.valor_glosa ?? aplicacao.valor_glosa ?? 0)
      const totalGuias = Number(resumo.quantidade_guias ?? aplicacao.guias_encontradas ?? aplicacao.guias_atualizadas ?? 0)
      const totalGlosas = Number(resumo.quantidade_glosas ?? aplicacao.glosas_inseridas ?? 0)
      const valorTotalInformado = Number(totais.valor_informado ?? 0)
      const valorTotalTributos = Number(totais.valor_debitos ?? totais.valor_tributos ?? 0)
      const numeroProtocolo = resumo.numero_protocolo || processedMessage.numero_protocolo || ''
      const numeroLote = resumo.numero_lote || ''

      setUploadProgress(100)
      setGuiasSalvas([])
      setGlosasSalvas([])
      setDemonstrativosSalvos(aplicacao.demonstrativo_importado_id ? [aplicacao.demonstrativo_importado_id] : [])
      setProcessStats({
        totalDemonstrativos: resumo.numero_demonstrativo ? 1 : 0,
        totalGuias,
        totalGlosas,
        valorTotalInformado,
        valorTotalGlosa: valorGlosaAplicavel,
        protocolo: numeroProtocolo,
        lote: numeroLote,
        codigoPrestador: conciliacao.codigo_prestador_operadora || '',
      })

      if (resumo.validacao_xsd_ans?.validado) {
        addLog(`XSD oficial ANS validado: TISS ${resumo.validacao_xsd_ans.versao}.`)
      } else if (resumo.validacao_xsd_ans?.motivo) {
        addLog(resumo.validacao_xsd_ans.motivo, 'warning')
      }

      if (aplicacao.analise_pendente) {
        addLog(
          `Situação do protocolo ainda não finalizada. Glosa informada pela operadora: R$ ${valorGlosaInformado.toFixed(2)}; glosa financeira aplicada: R$ 0,00.`,
          'warning',
        )
      } else if (aplicacao.glosa_divergente) {
        addLog('Os totais de glosa do protocolo, guias e itens não conferem. A aplicação financeira foi bloqueada para revisão.', 'warning')
      } else if (aplicacao.alteracao_financeira === false || aplicacao.somente_informativo) {
        addLog('Retorno operacional/informativo registrado sem alteração financeira.')
      }

      addLog(`Retorno ${tipoTransacao} registrado. Status da mensagem: ${processedMessage.status_processamento}.`)
      setUploaded(true)

      const mensagem = aplicacao.analise_pendente
        ? `Retorno TISS recebido e validado. A operadora ainda não concluiu a análise. Glosa informada: R$ ${valorGlosaInformado.toFixed(2)}. Glosa aplicada no financeiro: R$ 0,00.`
        : aplicacao.glosa_divergente
          ? 'Retorno TISS recebido, mas os totais de glosa estão divergentes. Nenhuma glosa nova foi aplicada até a revisão.'
          : `Retorno TISS processado com segurança. Guias identificadas: ${totalGuias}. Glosa financeira aplicada: R$ ${valorGlosaAplicavel.toFixed(2)}.`

      void swalInfo('Retorno TISS processado', mensagem)
      setTimeout(() => navigate(`/conciliacao/guias/${id}`), 2000)
    } catch (error) {
      console.error('Erro ao processar XML TISS pelo fluxo central:', error)
      setProcessingError(error.message || 'Falha ao processar o XML TISS.')
      addLog(`ERRO: ${error.message || 'Falha inesperada'}`, 'error')
      void swalInfo('Aviso', 'Erro ao processar arquivo XML: ' + (error.message || 'Falha inesperada'))
    } finally {
      setSaving(false)
    }
  }

  const handleDragOver = (e) => {
    e.preventDefault()
  }

  const handleDrop = (e) => {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file && file.name.endsWith('.xml')) {
      setArquivo(file)
      const reader = new FileReader()
      reader.onload = (event) => {
        const dados = parseXML(event.target.result)
        setXmlPreview(dados)
        setShowPreview(true)
      }
      reader.readAsText(file)
    } else {
      void swalInfo('Aviso', 'Por favor, selecione um arquivo XML válido')
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gradient-to-br from-gray-50 to-gray-100">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-sky-600"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <div className="bg-white border-b border-gray-100 px-6 py-4 sticky top-0 z-10 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/conciliacao" className="p-1.5 hover:bg-gray-100 rounded-lg transition">
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-sky-700 to-indigo-700 bg-clip-text text-transparent flex items-center gap-2">
                <div className="p-2 bg-gradient-to-r from-sky-500 to-indigo-500 rounded-xl shadow-md">
                  <FileUp className="w-5 h-5 text-white" />
                </div>
                Upload de XML TISS
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                Conciliação: {conciliacao?.numero_lote} • {conciliacao?.unidades?.nome}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button 
              onClick={carregarConciliacao}
              className="p-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition shadow-sm"
              title="Recarregar"
            >
              <RefreshCw className="w-4 h-4 text-gray-600" />
            </button>
          </div>
        </div>
      </div>

      <div className="p-6">
        <div className="max-w-4xl mx-auto">
          {/* Cards de Informações */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-sky-100 rounded-xl">
                  <Building2 className="w-5 h-5 text-sky-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500">Unidade</p>
                  <p className="font-semibold text-gray-900">{conciliacao?.unidades?.nome || 'N/A'}</p>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-100 rounded-xl">
                  <CreditCard className="w-5 h-5 text-purple-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500">Convênio</p>
                  <p className="font-semibold text-gray-900">{conciliacao?.convenios?.nome || 'N/A'}</p>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-emerald-100 rounded-xl">
                  <Hash className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500">Pré-Nota</p>
                  <p className="font-semibold text-gray-900">{conciliacao?.numero_lote || 'N/A'}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Área de Upload */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white">
              <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                <Upload className="w-5 h-5 text-sky-600" />
                Envio de Arquivo XML
              </h2>
              <p className="text-sm text-gray-500 mt-1">Selecione um arquivo XML no padrão TISS para processamento</p>
            </div>
            
            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              <div>
                <div 
                  className={`border-2 border-dashed rounded-xl p-10 text-center transition-all ${
                    arquivo ? 'border-emerald-300 bg-emerald-50/30' : 'border-gray-200 hover:border-sky-300 bg-gray-50/30 hover:bg-gray-50'
                  }`}
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                >
                  {uploaded ? (
                    <div className="text-emerald-600">
                      <CheckCircle className="w-16 h-16 mx-auto mb-3 text-emerald-500" />
                      <p className="font-semibold text-lg">Arquivo processado com sucesso!</p>
                      <p className="text-sm mt-1">{processStats.totalDemonstrativos} demonstrativos, {guiasSalvas.length} guias e {glosasSalvas.length} glosas salvas</p>
                      {processStats.codigoPrestador && (
                        <p className="text-sm text-sky-600 mt-1 font-mono">Código Prestador: {processStats.codigoPrestador}</p>
                      )}
                      <p className="text-sm text-gray-500 mt-2">Redirecionando para lista de guias...</p>
                    </div>
                  ) : (
                    <>
                      <FileCode className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-600 mb-2 font-medium">
                        {arquivo ? arquivo.name : 'Clique para selecionar ou arraste um arquivo XML'}
                      </p>
                      <p className="text-xs text-gray-400 mb-4">
                        Formatos aceitos: DEMONSTRATIVO_ANALISE_CONTA, DEMONSTRATIVO_PAGAMENTO, ENVIO_LOTE_GUIAS, PROTOCOLO_RECEBIMENTO
                      </p>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".xml,text/xml,application/xml"
                        onChange={handleFileChange}
                        className="hidden"
                        id="xml-upload"
                      />
                      <label 
                        htmlFor="xml-upload" 
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl cursor-pointer hover:from-sky-600 hover:to-indigo-600 transition shadow-md font-medium"
                      >
                        <FileCode className="w-4 h-4" />
                        Selecionar Arquivo
                      </label>
                      {arquivo && (
                        <>
                          <button
                            type="button"
                            onClick={() => { setArquivo(null); setXmlPreview(null); setShowPreview(false); setProcessingError(null) }}
                            className="ml-3 px-5 py-2.5 border border-gray-200 rounded-xl hover:bg-gray-50 transition font-medium"
                          >
                            Remover
                          </button>
                          {xmlPreview && (
                            <button
                              type="button"
                              onClick={() => setShowPreview(true)}
                              className="ml-3 px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl hover:from-emerald-600 hover:to-teal-600 transition shadow-md font-medium"
                            >
                              <Eye className="w-4 h-4 inline mr-1" /> Preview
                            </button>
                          )}
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>

              {uploadProgress > 0 && uploadProgress < 100 && (
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Processando arquivo...</span>
                    <span className="font-medium text-sky-600">{Math.round(uploadProgress)}%</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <div 
                      className="bg-gradient-to-r from-sky-500 to-indigo-500 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Logs de Processamento */}
              {processLogs.length > 0 && (
                <div className="bg-gray-900 rounded-xl p-4 font-mono text-xs overflow-auto max-h-64">
                  {processLogs.map((log, idx) => (
                    <div key={idx} className={`${log.type === 'error' ? 'text-red-400' : 'text-green-400'} mb-1`}>
                      <span className="text-gray-500">[{log.timestamp}]</span> {log.message}
                    </div>
                  ))}
                </div>
              )}

              {processingError && (
                <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-sm flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
                  <span>{processingError}</span>
                </div>
              )}

              {/* Informação sobre processamento */}
              <div className="p-5 bg-gradient-to-r from-sky-50 to-indigo-50 rounded-xl border border-sky-100">
                <div className="flex items-start gap-4">
                  <div className="p-2 bg-white rounded-xl shadow-sm">
                    <Sparkles className="w-5 h-5 text-sky-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900">Processamento Automático Completo</p>
                    <p className="text-sm text-gray-600 mt-1">
                      O sistema irá processar o XML e extrair automaticamente:
                    </p>
                    <ul className="text-sm text-gray-600 mt-3 space-y-1.5">
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-500" />
                        Múltiplos demonstrativos (quando houver)
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-500" />
                        Todas as guias TISS com seus valores
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-500" />
                        Valores totais (Informado, Processado, Liberado, Glosa)
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-500" />
                        Glosas individuais por procedimento
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-500" />
                        Código do Prestador (extraído automaticamente do XML)
                      </li>
                    </ul>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <Link 
                  to="/conciliacao" 
                  className="px-5 py-2.5 border border-gray-200 rounded-xl hover:bg-gray-50 text-gray-700 transition font-medium"
                >
                  Cancelar
                </Link>
                <button
                  type="submit"
                  disabled={saving || !arquivo || uploaded}
                  className="px-6 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl hover:from-emerald-600 hover:to-teal-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition shadow-md font-medium"
                >
                  {saving ? (
                    <>
                      <Loader className="w-4 h-4 animate-spin" />
                      Processando...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      Processar e Salvar
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Estatísticas após processamento */}
          {guiasSalvas.length > 0 && (
            <div className="mt-6 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white">
                <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-emerald-600" />
                  Resumo do Processamento
                </h3>
              </div>
              <div className="p-6">
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                  <div className="bg-sky-50 rounded-xl p-4 text-center border border-sky-100">
                    <Layers className="w-6 h-6 text-sky-600 mx-auto mb-2" />
                    <p className="text-2xl font-bold text-sky-700">{processStats.totalDemonstrativos}</p>
                    <p className="text-xs text-gray-600">Demonstrativos</p>
                  </div>
                  <div className="bg-indigo-50 rounded-xl p-4 text-center border border-indigo-100">
                    <FileText className="w-6 h-6 text-indigo-600 mx-auto mb-2" />
                    <p className="text-2xl font-bold text-indigo-700">{processStats.totalGuias}</p>
                    <p className="text-xs text-gray-600">Guias Processadas</p>
                  </div>
                  <div className="bg-amber-50 rounded-xl p-4 text-center border border-amber-100">
                    <AlertCircle className="w-6 h-6 text-amber-600 mx-auto mb-2" />
                    <p className="text-2xl font-bold text-amber-700">{processStats.totalGlosas}</p>
                    <p className="text-xs text-gray-600">Glosas Identificadas</p>
                  </div>
                  <div className="bg-rose-50 rounded-xl p-4 text-center border border-rose-100">
                    <DollarSign className="w-6 h-6 text-rose-600 mx-auto mb-2" />
                    <p className="text-xl font-bold text-rose-700">R$ {processStats.valorTotalGlosa.toFixed(2)}</p>
                    <p className="text-xs text-gray-600">Valor Total Glosa</p>
                  </div>
                  <div className="bg-purple-50 rounded-xl p-4 text-center border border-purple-100">
                    <Shield className="w-6 h-6 text-purple-600 mx-auto mb-2" />
                    <p className="text-sm font-bold text-purple-700 truncate max-w-[120px]">{processStats.codigoPrestador || 'N/A'}</p>
                    <p className="text-xs text-gray-600">Código Prestador</p>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                  <div className="bg-emerald-50 rounded-xl p-3 text-center border border-emerald-100">
                    <p className="text-xs text-gray-500">Valor Informado</p>
                    <p className="text-lg font-bold text-emerald-700">R$ {processStats.valorTotalInformado.toFixed(2)}</p>
                  </div>
                  <div className="bg-teal-50 rounded-xl p-3 text-center border border-teal-100">
                    <p className="text-xs text-gray-500">Protocolo/Lote</p>
                    <p className="text-sm font-mono font-medium text-gray-700">{processStats.protocolo || processStats.lote || 'N/A'}</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal de Preview do XML */}
      {showPreview && xmlPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 backdrop-blur-sm animate-fadeIn sm:p-4">
          <div className="flex max-h-[calc(100dvh-1rem)] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl animate-scaleIn sm:max-h-[85vh] sm:max-w-4xl">
            <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-sky-500 to-indigo-500">
              <div>
                <h3 className="font-bold text-xl text-white flex items-center gap-2">
                  <FileCode className="w-5 h-5" />
                  Preview do XML
                </h3>
                <p className="text-white/80 text-sm mt-1">Tipo: {xmlPreview.tipo || 'Não identificado'}</p>
              </div>
              <button onClick={() => setShowPreview(false)} className="p-1.5 hover:bg-white/20 rounded-xl transition">
                <X className="w-5 h-5 text-white" />
              </button>
            </div>
            
            <div className="overflow-y-auto max-h-[calc(85vh-100px)]">
              <div className="p-5 bg-gradient-to-r from-gray-50 to-white border-b">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {xmlPreview.numeroLote && (
                    <div className="bg-white p-3 rounded-xl border border-gray-100 shadow-sm">
                      <p className="text-xs text-gray-500">Número do Lote</p>
                      <p className="font-mono font-medium text-gray-900 text-sm">{xmlPreview.numeroLote}</p>
                    </div>
                  )}
                  {xmlPreview.numeroProtocolo && (
                    <div className="bg-white p-3 rounded-xl border border-gray-100 shadow-sm">
                      <p className="text-xs text-gray-500">Protocolo</p>
                      <p className="font-mono font-medium text-emerald-600 text-sm">{xmlPreview.numeroProtocolo}</p>
                    </div>
                  )}
                  {xmlPreview.codigoPrestador && (
                    <div className="bg-white p-3 rounded-xl border border-purple-100 shadow-sm">
                      <p className="text-xs text-gray-500">Código do Prestador</p>
                      <p className="font-mono font-medium text-purple-600 text-sm">{xmlPreview.codigoPrestador}</p>
                    </div>
                  )}
                </div>
                
                {xmlPreview.nomeOperadora && (
                  <div className="mt-4 p-3 bg-sky-50 rounded-xl border border-sky-100">
                    <p className="text-xs text-gray-500">Operadora</p>
                    <p className="font-medium text-gray-900">{xmlPreview.nomeOperadora}</p>
                  </div>
                )}
                
                {xmlPreview.valorTotal > 0 && (
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <div className="bg-emerald-50 rounded-xl p-3 text-center">
                      <p className="text-xs text-gray-500">Valor Total Informado</p>
                      <p className="text-xl font-bold text-emerald-700">R$ {xmlPreview.valorTotal.toFixed(2)}</p>
                    </div>
                    {xmlPreview.valorTotalGlosa > 0 && (
                      <div className="bg-rose-50 rounded-xl p-3 text-center">
                        <p className="text-xs text-gray-500">Valor Total Glosa</p>
                        <p className="text-xl font-bold text-rose-700">R$ {xmlPreview.valorTotalGlosa.toFixed(2)}</p>
                      </div>
                    )}
                    {xmlPreview.valorTotalTributos > 0 && (
                      <div className="bg-amber-50 rounded-xl p-3 text-center">
                        <p className="text-xs text-gray-500">Tributos/Retenções</p>
                        <p className="text-xl font-bold text-amber-700">R$ {xmlPreview.valorTotalTributos.toFixed(2)}</p>
                      </div>
                    )}
                  </div>
                )}
                
                {/* Demonstrativos */}
                {xmlPreview.demonstrativos && xmlPreview.demonstrativos.length > 0 && (
                  <div className="mt-4">
                    <p className="text-sm font-semibold text-gray-700 mb-2">📋 Demonstrativos ({xmlPreview.demonstrativos.length})</p>
                    <div className="space-y-2">
                      {xmlPreview.demonstrativos.map((demo, idx) => (
                        <div key={idx} className="bg-gray-50 rounded-lg p-3 text-sm border border-gray-100">
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-medium text-gray-800">{demo.nomeOperadora}</p>
                              <p className="text-xs text-gray-500">Nº {demo.numeroDemonstrativo}</p>
                              {demo.codigoPrestador && (
                                <p className="text-xs text-purple-600 font-mono">Prestador: {demo.codigoPrestador}</p>
                              )}
                            </div>
                            <div className="text-right">
                              <p className="text-sm font-semibold text-emerald-600">R$ {demo.valorInformado?.toFixed(2)}</p>
                              {demo.valorGlosa > 0 && (
                                <p className="text-xs text-rose-600">Glosa: R$ {demo.valorGlosa.toFixed(2)}</p>
                              )}
                              {demo.valorTributos > 0 && (
                                <p className="text-xs text-amber-600">Tributos: R$ {demo.valorTributos.toFixed(2)}</p>
                              )}
                            </div>
                          </div>
                          <p className="text-xs text-gray-400 mt-1">{demo.totalGuias} guias</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              
              {/* Lista de Guias */}
              {xmlPreview.guias && xmlPreview.guias.length > 0 && (
                <div className="p-5">
                  <h4 className="font-semibold text-gray-900 flex items-center gap-2 mb-4">
                    <List className="w-5 h-5 text-sky-600" />
                    Guias ({xmlPreview.guias.length})
                  </h4>
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {xmlPreview.guias.slice(0, 10).map((guia, idx) => (
                      <div key={idx} className="border border-gray-100 rounded-xl p-4 hover:bg-gray-50 transition">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-medium text-gray-900">{guia.numeroGuia}</p>
                            {guia.beneficiario && (
                              <p className="text-sm text-gray-600 mt-1">Beneficiário: {guia.beneficiario}</p>
                            )}
                            {guia.codigoPrestador && (
                              <p className="text-xs text-purple-600 font-mono">Prestador: {guia.codigoPrestador}</p>
                            )}
                          </div>
                          <div className="text-right">
                            <p className="text-lg font-bold text-emerald-600">R$ {guia.valorTotal.toFixed(2)}</p>
                            {guia.valorGlosa > 0 && (
                              <p className="text-xs text-rose-600">Glosa: R$ {guia.valorGlosa.toFixed(2)}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                    {xmlPreview.guias.length > 10 && (
                      <p className="text-center text-sm text-gray-400 py-2">+ {xmlPreview.guias.length - 10} guias adicionais</p>
                    )}
                  </div>
                </div>
              )}
            </div>
            
            <div className="p-5 border-t bg-gray-50 flex justify-end gap-3 rounded-b-2xl">
              <button onClick={() => setShowPreview(false)} className="px-5 py-2.5 border border-gray-200 rounded-xl hover:bg-white text-gray-700 transition font-medium">
                Fechar
              </button>
              <button 
                onClick={() => {
                  setShowPreview(false)
                  if (arquivo && !uploaded) {
                    const form = document.querySelector('form')
                    if (form) {
                      const submitEvent = new Event('submit', { bubbles: true, cancelable: true })
                      form.dispatchEvent(submitEvent)
                    }
                  }
                }}
                className="px-6 py-2.5 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl hover:from-sky-600 hover:to-indigo-600 transition shadow-md font-medium"
              >
                <CheckCircle className="w-4 h-4 inline mr-2" />
                Processar Agora
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        
        @keyframes scaleIn {
          from { 
            opacity: 0;
            transform: scale(0.95);
          }
          to { 
            opacity: 1;
            transform: scale(1);
          }
        }
        
        .animate-fadeIn {
          animation: fadeIn 0.2s ease-out;
        }
        
        .animate-scaleIn {
          animation: scaleIn 0.2s ease-out;
        }
      `}</style>
    </div>
  )
}
