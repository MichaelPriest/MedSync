import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { 
  Upload, FileCode, X, CheckCircle, ArrowLeft,
  Loader, FileUp, AlertCircle, Building2, CreditCard,
  Eye, FileText, Hash, Calendar, Clock,
  Database, Save, List, Receipt, DollarSign,
  BarChart3, Activity, Check, RefreshCw, Info
} from 'lucide-react'

// =============================================
// FUNÇÃO PARA EXTRAIR TEXTO DE ELEMENTOS XML (FLEXÍVEL)
// =============================================
const getElementText = (element, selector) => {
  if (!element) return ''
  
  // Tenta com querySelector normal
  let el = element.querySelector(selector)
  if (el) return el.textContent || ''
  
  // Tenta com namespace
  el = element.querySelector(`*|${selector}`)
  if (el) return el.textContent || ''
  
  // Busca recursivamente em todos os elementos
  const allElements = element.getElementsByTagName('*')
  for (let i = 0; i < allElements.length; i++) {
    const tagName = allElements[i].tagName.toLowerCase()
    const localName = allElements[i].localName?.toLowerCase()
    if (localName === selector.toLowerCase() || tagName === selector.toLowerCase() || 
        tagName.endsWith(`:${selector}`) || localName?.endsWith(selector)) {
      return allElements[i].textContent || ''
    }
  }
  
  return ''
}

// =============================================
// FUNÇÃO PARA PARSEAR XML (MANTENDO O PREVIEW ORIGINAL)
// =============================================
const parseXML = (xmlText) => {
  const parser = new DOMParser()
  const xmlDoc = parser.parseFromString(xmlText, 'text/xml')
  
  const parseError = xmlDoc.querySelector('parsererror')
  if (parseError) {
    throw new Error('Erro ao parsear XML: ' + parseError.textContent)
  }
  
  // Buscar o tipo de transação (ignorando namespace)
  let tipoTransacao = ''
  const allElements = xmlDoc.getElementsByTagName('*')
  for (let i = 0; i < allElements.length; i++) {
    if (allElements[i].localName === 'tipoTransacao' || allElements[i].tagName === 'tipoTransacao') {
      tipoTransacao = allElements[i].textContent
      break
    }
  }
  
  console.log('📄 Tipo de transação encontrado:', tipoTransacao)
  
  let dados = {
    tipo: tipoTransacao,
    numeroLote: '',
    numeroProtocolo: '',
    dataEmissao: '',
    valorInformadoGeral: 0,
    valorProcessadoGeral: 0,
    valorLiberadoGeral: 0,
    guias: [],
    registroANS: '',
    nomeOperadora: '',
    cnpjOperadora: '',
    numeroDemonstrativo: ''
  }
  
  // DEMONSTRATIVO_ANALISE_CONTA
  if (tipoTransacao === 'DEMONSTRATIVO_ANALISE_CONTA') {
    console.log('🔄 Processando DEMONSTRATIVO_ANALISE_CONTA...')
    
    // Buscar o elemento demonstrativoAnaliseConta
    let demonstrativo = null
    for (let i = 0; i < allElements.length; i++) {
      if (allElements[i].localName === 'demonstrativoAnaliseConta' || 
          allElements[i].tagName === 'demonstrativoAnaliseConta') {
        demonstrativo = allElements[i]
        break
      }
    }
    
    if (demonstrativo) {
      // Cabeçalho do demonstrativo
      let cabecalho = null
      for (let i = 0; i < demonstrativo.children.length; i++) {
        const child = demonstrativo.children[i]
        if (child.localName === 'cabecalhoDemonstrativo' || child.tagName === 'cabecalhoDemonstrativo') {
          cabecalho = child
          break
        }
      }
      
      if (cabecalho) {
        dados.registroANS = getElementText(cabecalho, 'registroANS')
        dados.numeroDemonstrativo = getElementText(cabecalho, 'numeroDemonstrativo')
        dados.nomeOperadora = getElementText(cabecalho, 'nomeOperadora')
        dados.cnpjOperadora = getElementText(cabecalho, 'numeroCNPJ')
        dados.dataEmissao = getElementText(cabecalho, 'dataEmissao')
      }
      
      // Dados do protocolo - buscar em qualquer lugar dentro do demonstrativo
      let dadosProtocolo = null
      for (let i = 0; i < demonstrativo.children.length; i++) {
        const child = demonstrativo.children[i]
        if (child.localName === 'dadosProtocolo' || child.tagName === 'dadosProtocolo') {
          dadosProtocolo = child
          break
        }
      }
      
      // Se não encontrou dadosProtocolo, tentar buscar dadosConta
      if (!dadosProtocolo) {
        for (let i = 0; i < demonstrativo.children.length; i++) {
          const child = demonstrativo.children[i]
          if (child.localName === 'dadosConta' || child.tagName === 'dadosConta') {
            for (let j = 0; j < child.children.length; j++) {
              if (child.children[j].localName === 'dadosProtocolo' || child.children[j].tagName === 'dadosProtocolo') {
                dadosProtocolo = child.children[j]
                break
              }
            }
          }
        }
      }
      
      if (dadosProtocolo) {
        dados.numeroLote = getElementText(dadosProtocolo, 'numeroLotePrestador')
        dados.numeroProtocolo = getElementText(dadosProtocolo, 'numeroProtocolo')
        
        // Valores do protocolo
        const valorInformadoProtocolo = parseFloat(getElementText(dadosProtocolo, 'valorInformadoProtocolo') || '0')
        const valorProcessadoProtocolo = parseFloat(getElementText(dadosProtocolo, 'valorProcessadoProtocolo') || '0')
        const valorLiberadoProtocolo = parseFloat(getElementText(dadosProtocolo, 'valorLiberadoProtocolo') || '0')
        
        dados.valorInformadoGeral = valorInformadoProtocolo
        dados.valorProcessadoGeral = valorProcessadoProtocolo
        dados.valorLiberadoGeral = valorLiberadoProtocolo
        
        // Extrair guias
        const relacaoGuias = []
        for (let i = 0; i < dadosProtocolo.children.length; i++) {
          const child = dadosProtocolo.children[i]
          if (child.localName === 'relacaoGuias' || child.tagName === 'relacaoGuias') {
            relacaoGuias.push(child)
          }
        }
        
        for (const guiaElement of relacaoGuias) {
          const numeroGuiaPrestador = getElementText(guiaElement, 'numeroGuiaPrestador')
          const numeroGuiaOperadora = getElementText(guiaElement, 'numeroGuiaOperadora')
          const senha = getElementText(guiaElement, 'senha')
          const nomeBeneficiario = getElementText(guiaElement, 'nomeBeneficiario')
          const numeroCarteira = getElementText(guiaElement, 'numeroCarteira')
          const situacaoGuia = getElementText(guiaElement, 'situacaoGuia')
          const valorInformadoGuia = parseFloat(getElementText(guiaElement, 'valorInformadoGuia') || '0')
          const valorProcessadoGuia = parseFloat(getElementText(guiaElement, 'valorProcessadoGuia') || '0')
          const valorLiberadoGuia = parseFloat(getElementText(guiaElement, 'valorLiberadoGuia') || '0')
          
          dados.guias.push({
            numeroGuiaPrestador,
            numeroGuiaOperadora,
            senha,
            nomeBeneficiario,
            numeroCarteira,
            situacaoGuia,
            valorInformadoGuia,
            valorProcessadoGuia,
            valorLiberadoGuia,
            valorGlosaGuia: valorInformadoGuia - valorLiberadoGuia
          })
        }
      }
      
      // Valores gerais
      const valorInformadoGeral = parseFloat(getElementText(demonstrativo, 'valorInformadoGeral') || '0')
      const valorProcessadoGeral = parseFloat(getElementText(demonstrativo, 'valorProcessadoGeral') || '0')
      const valorLiberadoGeral = parseFloat(getElementText(demonstrativo, 'valorLiberadoGeral') || '0')
      
      if (valorInformadoGeral > 0) dados.valorInformadoGeral = valorInformadoGeral
      if (valorProcessadoGeral > 0) dados.valorProcessadoGeral = valorProcessadoGeral
      if (valorLiberadoGeral > 0) dados.valorLiberadoGeral = valorLiberadoGeral
    }
    
  } else if (tipoTransacao === 'ENVIO_LOTE_GUIAS') {
    // ENVIO_LOTE_GUIAS - manter o mesmo
    dados.numeroLote = getElementText(xmlDoc, 'numeroLote')
    dados.dataEmissao = getElementText(xmlDoc, 'dataRegistroTransacao')
    dados.registroANS = getElementText(xmlDoc, 'registroANS')
    
    const guias = xmlDoc.querySelectorAll('guiaResumoInternacao, guiaConsulta, guiaSP-SADT')
    guias.forEach((guia, index) => {
      const numeroGuiaPrestador = getElementText(guia, 'numeroGuiaPrestador') || `GUIA-${index}`
      const valorInformadoGuia = parseFloat(getElementText(guia, 'valorTotalGeral') || '0')
      dados.guias.push({
        numeroGuiaPrestador,
        valorInformadoGuia,
        senha: getElementText(guia, 'senha'),
        numeroCarteira: getElementText(guia, 'numeroCarteira')
      })
      dados.valorInformadoGeral += valorInformadoGuia
    })
    
  } else if (tipoTransacao === 'PROTOCOLO_RECEBIMENTO') {
    // PROTOCOLO_RECEBIMENTO - manter o mesmo
    const protocolo = xmlDoc.querySelector('protocoloRecebimento')
    if (protocolo) {
      dados.numeroLote = getElementText(protocolo, 'numeroLote')
      dados.numeroProtocolo = getElementText(protocolo, 'numeroProtocolo')
      dados.dataEmissao = getElementText(protocolo, 'dataEnvioLote')
      dados.valorInformadoGeral = parseFloat(getElementText(protocolo, 'valorTotalProtocolo') || '0')
      dados.registroANS = getElementText(protocolo, 'registroANS')
    }
    
    const guias = xmlDoc.querySelectorAll('dadosGuias')
    guias.forEach((guia) => {
      dados.guias.push({
        numeroGuiaPrestador: getElementText(guia, 'numeroGuiaPrestador'),
        numeroGuiaOperadora: getElementText(guia, 'numeroGuiaOperadora'),
        carteira: getElementText(guia, 'numeroCarteira'),
        situacao: getElementText(guia, 'situacaoGuia')
      })
    })
  }
  
  console.log('📊 Dados extraídos:', { totalGuias: dados.guias.length, valorTotal: dados.valorInformadoGeral })
  return dados
}

// =============================================
// FUNÇÃO PARA PROCESSAR DEMONSTRATIVO_ANALISE_CONTA
// =============================================
const processarDemonstrativoAnaliseConta = async (xmlDoc, conciliacaoId, tenantId, unidadeId, convenioId) => {
  const guiasSalvas = []
  let totalInformado = 0
  let totalProcessado = 0
  let totalLiberado = 0
  let totalGlosa = 0
  let numeroProtocolo = ''
  let numeroLote = ''
  
  // Buscar dados do protocolo
  const allElements = xmlDoc.getElementsByTagName('*')
  
  // Buscar número do protocolo e lote
  for (let i = 0; i < allElements.length; i++) {
    const el = allElements[i]
    const localName = el.localName || el.tagName
    if (localName === 'numeroProtocolo') {
      numeroProtocolo = el.textContent
    }
    if (localName === 'numeroLotePrestador') {
      numeroLote = el.textContent
    }
  }
  
  // Buscar todas as guias
  const relacaoGuiasElements = []
  for (let i = 0; i < allElements.length; i++) {
    const el = allElements[i]
    const localName = el.localName || el.tagName
    if (localName === 'relacaoGuias') {
      relacaoGuiasElements.push(el)
    }
  }
  
  console.log(`📄 Total de guias encontradas: ${relacaoGuiasElements.length}`)
  
  for (const guiaElement of relacaoGuiasElements) {
    // Extrair dados da guia
    let numeroGuiaPrestador = ''
    let numeroGuiaOperadora = ''
    let senha = ''
    let nomeBeneficiario = ''
    let numeroCarteira = ''
    let situacaoGuia = ''
    let valorInformadoGuia = 0
    let valorProcessadoGuia = 0
    let valorLiberadoGuia = 0
    
    // Percorrer os filhos do elemento guia
    for (let j = 0; j < guiaElement.children.length; j++) {
      const field = guiaElement.children[j]
      const fieldName = field.localName || field.tagName
      const value = field.textContent || ''
      
      switch (fieldName) {
        case 'numeroGuiaPrestador': numeroGuiaPrestador = value; break
        case 'numeroGuiaOperadora': numeroGuiaOperadora = value; break
        case 'senha': senha = value; break
        case 'nomeBeneficiario': nomeBeneficiario = value; break
        case 'numeroCarteira': numeroCarteira = value; break
        case 'situacaoGuia': situacaoGuia = value; break
        case 'valorInformadoGuia': valorInformadoGuia = parseFloat(value) || 0; break
        case 'valorProcessadoGuia': valorProcessadoGuia = parseFloat(value) || 0; break
        case 'valorLiberadoGuia': valorLiberadoGuia = parseFloat(value) || 0; break
      }
    }
    
    const valorGlosaGuia = valorInformadoGuia - valorLiberadoGuia
    const statusConciliacao = valorGlosaGuia > 0 ? 'com_glosa' : 'pendente'
    
    console.log(`  Guia: ${numeroGuiaPrestador} | Valor: ${valorInformadoGuia} | Glosa: ${valorGlosaGuia}`)
    
    totalInformado += valorInformadoGuia
    totalProcessado += valorProcessadoGuia
    totalLiberado += valorLiberadoGuia
    totalGlosa += valorGlosaGuia
    
    // Verificar se a guia já existe
    const { data: existingGuia } = await supabase
      .from('guias_tiss')
      .select('id')
      .eq('numero_guia_prestador', numeroGuiaPrestador)
      .eq('conciliacao_id', conciliacaoId)
      .maybeSingle()
    
    const guiaData = {
      tenant_id: tenantId,
      conciliacao_id: conciliacaoId,
      unidade_id: unidadeId,
      convenio_id: convenioId,
      numero_guia_prestador: numeroGuiaPrestador,
      numero_guia_operadora: numeroGuiaOperadora,
      senha: senha,
      nome_beneficiario: nomeBeneficiario,
      numero_carteira: numeroCarteira,
      situacao_guia: situacaoGuia,
      valor_informado_guia: valorInformadoGuia,
      valor_processado_guia: valorProcessadoGuia,
      valor_liberado_guia: valorLiberadoGuia,
      valor_glosa_guia: valorGlosaGuia,
      status_conciliacao: statusConciliacao,
      protocolo: numeroProtocolo,
      numero_lote: numeroLote,
      updated_at: new Date().toISOString()
    }
    
    if (existingGuia) {
      const { error } = await supabase
        .from('guias_tiss')
        .update(guiaData)
        .eq('id', existingGuia.id)
      
      if (!error) {
        guiasSalvas.push({ ...guiaData, id: existingGuia.id, atualizado: true })
      }
    } else {
      const { data: newGuia, error } = await supabase
        .from('guias_tiss')
        .insert([{ ...guiaData, created_at: new Date().toISOString() }])
        .select()
        .single()
      
      if (!error && newGuia) {
        guiasSalvas.push({ ...newGuia, novo: true })
      }
    }
  }
  
  return {
    guias: guiasSalvas,
    totalGuias: guiasSalvas.length,
    valorTotalInformado: totalInformado,
    valorTotalProcessado: totalProcessado,
    valorTotalLiberado: totalLiberado,
    valorTotalGlosa: totalGlosa,
    numeroProtocolo,
    numeroLote
  }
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
  const [processStats, setProcessStats] = useState({
    totalGuias: 0,
    valorTotalInformado: 0,
    valorTotalProcessado: 0,
    valorTotalLiberado: 0,
    valorTotalGlosa: 0,
    protocolo: '',
    lote: ''
  })
  const [processingError, setProcessingError] = useState(null)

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
      alert('Por favor, selecione um arquivo XML válido')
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
      alert('Selecione um arquivo XML')
      return
    }

    setSaving(true)
    setUploadProgress(0)
    setProcessingError(null)
    
    try {
      const xmlText = await arquivo.text()
      const parser = new DOMParser()
      const xmlDoc = parser.parseFromString(xmlText, 'text/xml')
      
      const parseError = xmlDoc.querySelector('parsererror')
      if (parseError) {
        throw new Error('Erro ao parsear XML: ' + parseError.textContent)
      }
      
      // Identificar tipo de transação
      let tipoTransacao = ''
      const allElements = xmlDoc.getElementsByTagName('*')
      for (let i = 0; i < allElements.length; i++) {
        if (allElements[i].localName === 'tipoTransacao' || allElements[i].tagName === 'tipoTransacao') {
          tipoTransacao = allElements[i].textContent
          break
        }
      }
      
      console.log('📄 Processando tipo:', tipoTransacao)
      
      let resultado
      
      if (tipoTransacao === 'DEMONSTRATIVO_ANALISE_CONTA') {
        resultado = await processarDemonstrativoAnaliseConta(
          xmlDoc,
          id,
          conciliacao.tenant_id,
          conciliacao.unidade_id,
          conciliacao.convenio_id
        )
      } else {
        // Para outros tipos, usar o parse padrão
        const dados = parseXML(xmlText)
        resultado = {
          guias: [],
          totalGuias: 0,
          valorTotalInformado: dados.valorInformadoGeral,
          valorTotalProcessado: dados.valorProcessadoGeral,
          valorTotalLiberado: dados.valorLiberadoGeral,
          valorTotalGlosa: 0,
          numeroProtocolo: dados.numeroProtocolo,
          numeroLote: dados.numeroLote
        }
      }
      
      setUploadProgress(100)
      setGuiasSalvas(resultado.guias || [])
      setProcessStats({
        totalGuias: resultado.totalGuias,
        valorTotalInformado: resultado.valorTotalInformado,
        valorTotalProcessado: resultado.valorTotalProcessado,
        valorTotalLiberado: resultado.valorTotalLiberado,
        valorTotalGlosa: resultado.valorTotalGlosa,
        protocolo: resultado.numeroProtocolo,
        lote: resultado.numeroLote
      })
      
      // Atualizar conciliação
      const metadata = conciliacao.metadata || {}
      metadata.xml_processado = {
        tipo: tipoTransacao,
        numero_lote: resultado.numeroLote,
        numero_protocolo: resultado.numeroProtocolo,
        total_guias: resultado.totalGuias,
        valor_informado: resultado.valorTotalInformado,
        valor_processado: resultado.valorTotalProcessado,
        valor_liberado: resultado.valorTotalLiberado,
        data_processamento: new Date().toISOString(),
        status: 'processado'
      }
      
      // Nome do arquivo para storage
      const fileName = `${conciliacao.tenant_id}/xmls/${Date.now()}_${arquivo.name}`
      
      const { error: uploadError } = await supabase.storage
        .from('anexos')
        .upload(fileName, arquivo, { cacheControl: '3600', upsert: false })
      
      if (uploadError) throw uploadError
      
      const { data: { publicUrl } } = supabase.storage
        .from('anexos')
        .getPublicUrl(fileName)
      
      // Atualizar conciliação
      await supabase
        .from('conciliacoes')
        .update({ 
          arquivo_xml_url: publicUrl,
          metadata,
          valor_cobrado: resultado.valorTotalInformado || conciliacao.valor_cobrado,
          valor_glosa: resultado.valorTotalGlosa || conciliacao.valor_glosa,
          protocolo: resultado.numeroProtocolo || conciliacao.protocolo,
          status: resultado.totalGuias > 0 ? 'processada' : conciliacao.status,
          updated_at: new Date().toISOString()
        })
        .eq('id', id)
      
      // Registrar anexo
      await supabase.from('anexos').insert({
        tenant_id: conciliacao.tenant_id,
        conciliacao_id: id,
        categoria: 'xml',
        nome: arquivo.name,
        descricao: `${tipoTransacao} - ${resultado.totalGuias} guia(s) processada(s)`,
        url: publicUrl,
        tipo: arquivo.type,
        tamanho: arquivo.size
      })
      
      setUploaded(true)
      
      const mensagem = `XML processado com sucesso!\n\n` +
        `Tipo: ${tipoTransacao}\n` +
        `Total de guias: ${resultado.totalGuias || 0}\n` +
        `Valor Informado: R$ ${(resultado.valorTotalInformado || 0).toFixed(2)}\n` +
        `Valor Liberado: R$ ${(resultado.valorTotalLiberado || 0).toFixed(2)}\n` +
        `Valor Glosa: R$ ${(resultado.valorTotalGlosa || 0).toFixed(2)}`
      
      alert(mensagem)
      
      setTimeout(() => {
        navigate(`/conciliacao/guias/${id}`)
      }, 2000)
      
    } catch (error) {
      console.error('❌ Erro ao processar:', error)
      setProcessingError(error.message)
      alert('Erro ao processar arquivo XML: ' + error.message)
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
      alert('Por favor, selecione um arquivo XML válido')
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b px-4 py-3 flex items-center gap-3">
        <Link to="/conciliacao" className="p-1.5 hover:bg-gray-100 rounded-lg">
          <ArrowLeft className="w-5 h-5 text-gray-600" />
        </Link>
        <div>
          <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <FileUp className="w-5 h-5 text-blue-600" />
            Upload de XML TISS
          </h1>
          <p className="text-sm text-gray-600">Conciliação: {conciliacao?.numero_lote}</p>
        </div>
      </div>

      <div className="p-4">
        <div className="max-w-3xl mx-auto">
          {/* Informações da Conciliação */}
          <div className="bg-white rounded-lg border p-4 mb-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-gray-400" />
                <div>
                  <p className="text-xs text-gray-500">Unidade</p>
                  <p className="font-medium">{conciliacao?.unidades?.nome}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-gray-400" />
                <div>
                  <p className="text-xs text-gray-500">Convênio</p>
                  <p className="font-medium">{conciliacao?.convenios?.nome}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Área de Upload */}
          <div className="bg-white rounded-lg border p-4">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Arquivo XML *</label>
                <div 
                  className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center transition-all hover:border-blue-400"
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                >
                  {uploaded ? (
                    <div className="text-green-600">
                      <CheckCircle className="w-12 h-12 mx-auto mb-2" />
                      <p className="font-medium">Arquivo processado com sucesso!</p>
                      <p className="text-sm mt-1">{guiasSalvas.length} guias salvas no banco de dados</p>
                      <p className="text-sm mt-1">Redirecionando para lista de guias...</p>
                    </div>
                  ) : (
                    <>
                      <FileCode className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                      <p className="text-gray-600 mb-2">
                        {arquivo ? arquivo.name : 'Clique para selecionar ou arraste um arquivo XML'}
                      </p>
                      <p className="text-xs text-gray-400 mb-4">
                        Formatos aceitos: DEMONSTRATIVO_ANALISE_CONTA, ENVIO_LOTE_GUIAS, PROTOCOLO_RECEBIMENTO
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
                        className="inline-block px-4 py-2 bg-blue-600 text-white rounded-lg cursor-pointer hover:bg-blue-700 transition"
                      >
                        Selecionar Arquivo
                      </label>
                      {arquivo && (
                        <>
                          <button
                            type="button"
                            onClick={() => { setArquivo(null); setXmlPreview(null); setShowPreview(false); setProcessingError(null) }}
                            className="ml-2 px-4 py-2 border rounded-lg hover:bg-gray-50 transition"
                          >
                            Remover
                          </button>
                          {xmlPreview && (
                            <button
                              type="button"
                              onClick={() => setShowPreview(true)}
                              className="ml-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition"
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
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span>Processando guias...</span>
                    <span>{Math.round(uploadProgress)}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-blue-600 h-2 rounded-full transition-all"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {processingError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <span>{processingError}</span>
                </div>
              )}

              {/* Informação sobre salvamento automático */}
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="flex items-start gap-3">
                  <Database className="w-5 h-5 text-blue-600 mt-0.5" />
                  <div>
                    <p className="font-medium text-blue-800">Processamento Automático</p>
                    <p className="text-sm text-blue-700">
                      Ao enviar o XML, o sistema irá automaticamente:
                    </p>
                    <ul className="text-sm text-blue-700 mt-2 space-y-1">
                      <li>✓ • Extrair todas as guias do XML (suporte a DEMONSTRATIVO_ANALISE_CONTA)</li>
                      <li>✓ • Salvar cada guia na tabela <strong>guias_tiss</strong></li>
                      <li>✓ • Extrair protocolos e números de lote</li>
                      <li>✓ • Calcular valores totais e glosas automaticamente</li>
                      <li>✓ • Atualizar a conciliação com os valores processados</li>
                    </ul>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t">
                <Link to="/conciliacao" className="px-4 py-2 border rounded-lg hover:bg-gray-50 transition">
                  Cancelar
                </Link>
                <button
                  type="submit"
                  disabled={saving || !arquivo || uploaded}
                  className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2 transition"
                >
                  {saving ? (
                    <>
                      <Loader className="w-4 h-4 animate-spin" />
                      Processando...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      Processar e Salvar Guias
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Estatísticas após processamento */}
          {guiasSalvas.length > 0 && (
            <div className="bg-white rounded-lg border p-4 mt-4">
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-green-600" />
                Resumo do Processamento
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
                <div className="bg-blue-50 p-3 rounded-lg text-center">
                  <FileText className="w-5 h-5 text-blue-600 mx-auto mb-1" />
                  <p className="text-2xl font-bold text-blue-700">{processStats.totalGuias}</p>
                  <p className="text-xs text-gray-600">Guias</p>
                </div>
                <div className="bg-green-50 p-3 rounded-lg text-center">
                  <DollarSign className="w-5 h-5 text-green-600 mx-auto mb-1" />
                  <p className="text-xl font-bold text-green-700">R$ {processStats.valorTotalInformado.toFixed(2)}</p>
                  <p className="text-xs text-gray-600">Valor Informado</p>
                </div>
                <div className="bg-emerald-50 p-3 rounded-lg text-center">
                  <CheckCircle className="w-5 h-5 text-emerald-600 mx-auto mb-1" />
                  <p className="text-xl font-bold text-emerald-700">R$ {processStats.valorTotalLiberado.toFixed(2)}</p>
                  <p className="text-xs text-gray-600">Valor Liberado</p>
                </div>
                <div className="bg-red-50 p-3 rounded-lg text-center">
                  <AlertCircle className="w-5 h-5 text-red-600 mx-auto mb-1" />
                  <p className="text-xl font-bold text-red-700">R$ {processStats.valorTotalGlosa.toFixed(2)}</p>
                  <p className="text-xs text-gray-600">Valor Glosa</p>
                </div>
                <div className="bg-purple-50 p-3 rounded-lg text-center">
                  <Hash className="w-5 h-5 text-purple-600 mx-auto mb-1" />
                  <p className="text-lg font-bold text-purple-700">{processStats.protocolo?.slice(-8) || 'N/A'}</p>
                  <p className="text-xs text-gray-600">Protocolo</p>
                </div>
              </div>
              
              <details className="mt-2">
                <summary className="text-sm text-blue-600 cursor-pointer hover:text-blue-700">
                  Ver detalhes das guias ({guiasSalvas.length})
                </summary>
                <div className="mt-3 space-y-2 max-h-60 overflow-y-auto">
                  {guiasSalvas.slice(0, 10).map((guia, idx) => (
                    <div key={idx} className="flex justify-between items-center p-2 bg-gray-50 rounded text-sm">
                      <div>
                        <p className="font-medium">{guia.numero_guia_prestador}</p>
                        <p className="text-xs text-gray-500">{guia.nome_beneficiario || 'Beneficiário não informado'}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium">R$ {(guia.valor_informado_guia || 0).toFixed(2)}</p>
                        <span className={`text-xs px-2 py-0.5 rounded-full ${guia.valor_glosa_guia > 0 ? 'bg-yellow-100 text-yellow-700' : 'bg-green-100 text-green-700'}`}>
                          {guia.valor_glosa_guia > 0 ? `Glosa: R$ ${guia.valor_glosa_guia.toFixed(2)}` : 'Sem glosa'}
                        </span>
                      </div>
                    </div>
                  ))}
                  {guiasSalvas.length > 10 && (
                    <div className="text-center text-sm text-gray-500 pt-2">
                      + {guiasSalvas.length - 10} outras guias
                    </div>
                  )}
                </div>
              </details>
            </div>
          )}
        </div>
      </div>

      {/* Modal de Preview do XML (MANTIDO ORIGINAL) */}
      {showPreview && xmlPreview && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-hidden mx-4">
            <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50">
              <div>
                <h3 className="font-bold text-gray-900">Preview do XML</h3>
                <p className="text-sm text-gray-600">Tipo: {xmlPreview.tipo}</p>
              </div>
              <button onClick={() => setShowPreview(false)} className="p-1.5 hover:bg-white/50 rounded">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-4 overflow-y-auto max-h-[calc(80vh-120px)]">
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-xs text-gray-500">Número do Lote</p>
                  <p className="font-medium">{xmlPreview.numeroLote || 'N/A'}</p>
                </div>
                {xmlPreview.numeroProtocolo && (
                  <div className="bg-gray-50 p-3 rounded">
                    <p className="text-xs text-gray-500">Número do Protocolo</p>
                    <p className="font-medium text-green-600">{xmlPreview.numeroProtocolo}</p>
                  </div>
                )}
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-xs text-gray-500">Data de Emissão</p>
                  <p className="font-medium">{xmlPreview.dataEmissao || 'N/A'}</p>
                </div>
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-xs text-gray-500">Registro ANS</p>
                  <p className="font-medium">{xmlPreview.registroANS || 'N/A'}</p>
                </div>
                {xmlPreview.nomeOperadora && (
                  <div className="bg-gray-50 p-3 rounded col-span-2">
                    <p className="text-xs text-gray-500">Operadora</p>
                    <p className="font-medium">{xmlPreview.nomeOperadora}</p>
                  </div>
                )}
                {xmlPreview.numeroDemonstrativo && (
                  <div className="bg-gray-50 p-3 rounded">
                    <p className="text-xs text-gray-500">Nº Demonstrativo</p>
                    <p className="font-medium">{xmlPreview.numeroDemonstrativo}</p>
                  </div>
                )}
                {xmlPreview.valorInformadoGeral > 0 && (
                  <div className="bg-gray-50 p-3 rounded col-span-2">
                    <p className="text-xs text-gray-500">Valor Total</p>
                    <p className="font-bold text-blue-600">R$ {xmlPreview.valorInformadoGeral.toFixed(2)}</p>
                  </div>
                )}
              </div>
              
              {xmlPreview.guias.length > 0 && (
                <>
                  <h4 className="font-medium text-sm mb-2 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-blue-600" />
                    Guias ({xmlPreview.guias.length})
                  </h4>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {xmlPreview.guias.map((guia, idx) => (
                      <div key={idx} className="border rounded p-3 bg-gray-50">
                        <p className="font-medium text-sm">{guia.numeroGuiaPrestador || guia.numeroGuia}</p>
                        {guia.numeroGuiaOperadora && (
                          <p className="text-xs text-gray-500">Guia Operadora: {guia.numeroGuiaOperadora}</p>
                        )}
                        {guia.nomeBeneficiario && (
                          <p className="text-xs text-gray-500">Beneficiário: {guia.nomeBeneficiario}</p>
                        )}
                        {guia.senha && (
                          <p className="text-xs text-gray-500">Senha: {guia.senha}</p>
                        )}
                        {guia.numeroCarteira && (
                          <p className="text-xs text-gray-500">Carteira: {guia.numeroCarteira}</p>
                        )}
                        {guia.valorInformadoGuia > 0 && (
                          <p className="text-sm font-medium text-green-600 mt-1">
                            R$ {guia.valorInformadoGuia.toFixed(2)}
                            {guia.valorGlosaGuia > 0 && (
                              <span className="text-red-500 ml-2">
                                (Glosa: R$ {guia.valorGlosaGuia.toFixed(2)})
                              </span>
                            )}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
            
            <div className="p-4 border-t bg-gray-50 flex justify-end">
              <button onClick={() => setShowPreview(false)} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
