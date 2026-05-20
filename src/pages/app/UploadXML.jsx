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
// FUNÇÃO PARA EXTRAIR TEXTO DE ELEMENTOS XML (COM NAMESPACE)
// =============================================
const getElementText = (element, selector) => {
  if (!element) return ''
  
  // Tenta com querySelector normal
  let el = element.querySelector(selector)
  if (el) return el.textContent || ''
  
  // Tenta com namespace (ans:)
  el = element.querySelector(`ans\\:${selector}`)
  if (el) return el.textContent || ''
  
  // Tenta com namespace genérico
  el = element.querySelector(`*|${selector}`)
  if (el) return el.textContent || ''
  
  return ''
}

// =============================================
// FUNÇÃO PARA EXTRAIR GLOSAS DOS DETALHES DA GUIA
// =============================================
const extrairGlosasDeDetalhes = (detalhesGuia, conciliacaoId, guiaTissId) => {
  const glosas = []
  
  // Buscar relacaoGlosa dentro de detalhesGuia
  let relacaoGlosa = null
  for (let i = 0; i < detalhesGuia.children.length; i++) {
    const child = detalhesGuia.children[i]
    if (child.localName === 'relacaoGlosa' || child.tagName === 'relacaoGlosa' || 
        child.localName === 'ans:relacaoGlosa' || child.tagName === 'ans:relacaoGlosa') {
      relacaoGlosa = child
      break
    }
  }
  
  if (relacaoGlosa) {
    const valorGlosa = parseFloat(getElementText(relacaoGlosa, 'valorGlosa') || '0')
    const tipoGlosa = getElementText(relacaoGlosa, 'tipoGlosa') || getElementText(relacaoGlosa, 'codigoGlosa')
    const descricaoGlosa = getElementText(relacaoGlosa, 'descricaoGlosa') || ''
    
    if (valorGlosa > 0) {
      glosas.push({
        valor: valorGlosa,
        codigo_glosa: tipoGlosa,
        descricao: descricaoGlosa,
        motivo: descricaoGlosa,
        status: 'pendente',
        conciliacao_id: conciliacaoId,
        guia_tiss_id: guiaTissId
      })
    }
  }
  
  return glosas
}

// =============================================
// FUNÇÃO PARA PROCESSAR DEMONSTRATIVO_ANALISE_CONTA
// =============================================
const processarDemonstrativoAnaliseConta = async (xmlDoc, conciliacaoId, tenantId, unidadeId, convenioId) => {
  const guiasSalvas = []
  const todasGlosas = []
  let totalInformado = 0
  let totalProcessado = 0
  let totalLiberado = 0
  let totalGlosa = 0
  let numeroProtocolo = ''
  let numeroLote = ''
  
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
  
  // Buscar todas as guias (relacaoGuias)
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
    let numeroGuiaPrestador = getElementText(guiaElement, 'numeroGuiaPrestador')
    let numeroGuiaOperadora = getElementText(guiaElement, 'numeroGuiaOperadora')
    let senha = getElementText(guiaElement, 'senha')
    let nomeBeneficiario = getElementText(guiaElement, 'nomeBeneficiario')
    let numeroCarteira = getElementText(guiaElement, 'numeroCarteira')
    let situacaoGuia = getElementText(guiaElement, 'situacaoGuia')
    let valorInformadoGuia = parseFloat(getElementText(guiaElement, 'valorInformadoGuia') || '0')
    let valorProcessadoGuia = parseFloat(getElementText(guiaElement, 'valorProcessadoGuia') || '0')
    let valorLiberadoGuia = parseFloat(getElementText(guiaElement, 'valorLiberadoGuia') || '0')
    let valorGlosaGuia = parseFloat(getElementText(guiaElement, 'valorGlosaGuia') || '0')
    
    // Se não tiver valorGlosaGuia, calcular
    if (valorGlosaGuia === 0 && valorInformadoGuia > valorLiberadoGuia) {
      valorGlosaGuia = valorInformadoGuia - valorLiberadoGuia
    }
    
    // Extrair motivo da glosa da guia
    let codigoGlosa = ''
    let descricaoGlosa = ''
    
    // Buscar motivoGlosaGuia
    let motivoGlosaGuia = null
    for (let i = 0; i < guiaElement.children.length; i++) {
      const child = guiaElement.children[i]
      if (child.localName === 'motivoGlosaGuia' || child.tagName === 'motivoGlosaGuia' ||
          child.localName === 'ans:motivoGlosaGuia' || child.tagName === 'ans:motivoGlosaGuia') {
        motivoGlosaGuia = child
        break
      }
    }
    
    if (motivoGlosaGuia) {
      codigoGlosa = getElementText(motivoGlosaGuia, 'codigoGlosa')
      descricaoGlosa = getElementText(motivoGlosaGuia, 'descricaoGlosa')
    }
    
    // Buscar detalhesGuia (itens glosados)
    const detalhesGuias = []
    for (let i = 0; i < guiaElement.children.length; i++) {
      const child = guiaElement.children[i]
      if (child.localName === 'detalhesGuia' || child.tagName === 'detalhesGuia' ||
          child.localName === 'ans:detalhesGuia' || child.tagName === 'ans:detalhesGuia') {
        detalhesGuias.push(child)
      }
    }
    
    // Inserir ou atualizar a guia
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
      status_conciliacao: valorGlosaGuia > 0 ? 'com_glosa' : 'pendente',
      protocolo: numeroProtocolo,
      numero_lote: numeroLote,
      updated_at: new Date().toISOString()
    }
    
    let guiaTissId = null
    
    // Verificar se a guia já existe
    const { data: existingGuia } = await supabase
      .from('guias_tiss')
      .select('id')
      .eq('numero_guia_prestador', numeroGuiaPrestador)
      .eq('conciliacao_id', conciliacaoId)
      .maybeSingle()
    
    if (existingGuia) {
      const { error } = await supabase
        .from('guias_tiss')
        .update(guiaData)
        .eq('id', existingGuia.id)
      
      if (!error) {
        guiaTissId = existingGuia.id
        guiasSalvas.push({ ...guiaData, id: existingGuia.id, atualizado: true })
      }
    } else {
      const { data: newGuia, error } = await supabase
        .from('guias_tiss')
        .insert([{ ...guiaData, created_at: new Date().toISOString() }])
        .select()
        .single()
      
      if (!error && newGuia) {
        guiaTissId = newGuia.id
        guiasSalvas.push({ ...newGuia, novo: true })
      }
    }
    
    // Processar glosas dos detalhes da guia
    if (guiaTissId) {
      for (const detalheGuia of detalhesGuias) {
        const glosas = extrairGlosasDeDetalhes(detalheGuia, conciliacaoId, guiaTissId)
        
        for (const glosa of glosas) {
          // Verificar se a glosa já existe
          const { data: existingGlosa } = await supabase
            .from('glosas')
            .select('id')
            .eq('conciliacao_id', conciliacaoId)
            .eq('guia_tiss_id', guiaTissId)
            .eq('codigo_glosa', glosa.codigo_glosa)
            .maybeSingle()
          
          if (existingGlosa) {
            await supabase
              .from('glosas')
              .update({ ...glosa, updated_at: new Date().toISOString() })
              .eq('id', existingGlosa.id)
          } else {
            await supabase
              .from('glosas')
              .insert([{ ...glosa, created_at: new Date().toISOString(), tenant_id: tenantId }])
          }
          
          todasGlosas.push(glosa)
        }
      }
      
      // Se a guia tem glosa no nível da guia (valorGlosaGuia > 0) e não tem detalhes, criar glosa genérica
      if (valorGlosaGuia > 0 && detalhesGuias.length === 0 && codigoGlosa) {
        const { data: existingGlosa } = await supabase
          .from('glosas')
          .select('id')
          .eq('conciliacao_id', conciliacaoId)
          .eq('guia_tiss_id', guiaTissId)
          .maybeSingle()
        
        const glosaData = {
          tenant_id: tenantId,
          conciliacao_id: conciliacaoId,
          guia_tiss_id: guiaTissId,
          valor: valorGlosaGuia,
          codigo_glosa: codigoGlosa,
          descricao: descricaoGlosa,
          motivo: descricaoGlosa,
          status: 'pendente',
          updated_at: new Date().toISOString()
        }
        
        if (existingGlosa) {
          await supabase
            .from('glosas')
            .update(glosaData)
            .eq('id', existingGlosa.id)
        } else {
          await supabase
            .from('glosas')
            .insert([{ ...glosaData, created_at: new Date().toISOString() }])
        }
        
        todasGlosas.push(glosaData)
      }
    }
    
    totalInformado += valorInformadoGuia
    totalProcessado += valorProcessadoGuia
    totalLiberado += valorLiberadoGuia
    totalGlosa += valorGlosaGuia
  }
  
  return {
    guias: guiasSalvas,
    glosas: todasGlosas,
    totalGuias: guiasSalvas.length,
    totalGlosas: todasGlosas.length,
    valorTotalInformado: totalInformado,
    valorTotalProcessado: totalProcessado,
    valorTotalLiberado: totalLiberado,
    valorTotalGlosa: totalGlosa,
    numeroProtocolo,
    numeroLote
  }
}

// =============================================
// FUNÇÃO PARA PARSEAR XML (PREVIEW)
// =============================================
const parseXML = (xmlText) => {
  const parser = new DOMParser()
  const xmlDoc = parser.parseFromString(xmlText, 'text/xml')
  
  const parseError = xmlDoc.querySelector('parsererror')
  if (parseError) {
    throw new Error('Erro ao parsear XML: ' + parseError.textContent)
  }
  
  // Buscar o tipo de transação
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
    dataEmissao: '',
    valorInformadoGeral: 0,
    guias: [],
    registroANS: '',
    nomeOperadora: '',
    numeroDemonstrativo: ''
  }
  
  if (tipoTransacao === 'DEMONSTRATIVO_ANALISE_CONTA') {
    // Buscar dados para preview
    for (let i = 0; i < allElements.length; i++) {
      const el = allElements[i]
      const localName = el.localName || el.tagName
      const value = el.textContent || ''
      
      if (localName === 'numeroLotePrestador') dados.numeroLote = value
      if (localName === 'numeroProtocolo') dados.numeroProtocolo = value
      if (localName === 'dataEmissao') dados.dataEmissao = value
      if (localName === 'registroANS') dados.registroANS = value
      if (localName === 'nomeOperadora') dados.nomeOperadora = value
      if (localName === 'numeroDemonstrativo') dados.numeroDemonstrativo = value
      if (localName === 'valorInformadoGeral') dados.valorInformadoGeral = parseFloat(value) || 0
      if (localName === 'relacaoGuias') {
        const guiaNumero = getElementText(el, 'numeroGuiaPrestador')
        if (guiaNumero) {
          dados.guias.push({ numeroGuiaPrestador: guiaNumero })
        }
      }
    }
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
  const [processStats, setProcessStats] = useState({
    totalGuias: 0,
    totalGlosas: 0,
    valorTotalInformado: 0,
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
          glosas: [],
          totalGuias: 0,
          totalGlosas: 0,
          valorTotalInformado: dados.valorInformadoGeral,
          valorTotalGlosa: 0,
          numeroProtocolo: dados.numeroProtocolo,
          numeroLote: dados.numeroLote
        }
      }
      
      setUploadProgress(100)
      setGuiasSalvas(resultado.guias || [])
      setGlosasSalvas(resultado.glosas || [])
      setProcessStats({
        totalGuias: resultado.totalGuias,
        totalGlosas: resultado.totalGlosas,
        valorTotalInformado: resultado.valorTotalInformado,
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
        total_glosas: resultado.totalGlosas,
        valor_informado: resultado.valorTotalInformado,
        valor_glosa: resultado.valorTotalGlosa,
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
        descricao: `${tipoTransacao} - ${resultado.totalGuias} guia(s), ${resultado.totalGlosas} glosa(s)`,
        url: publicUrl,
        tipo: arquivo.type,
        tamanho: arquivo.size
      })
      
      setUploaded(true)
      
      const mensagem = `XML processado com sucesso!\n\n` +
        `Tipo: ${tipoTransacao}\n` +
        `Total de guias: ${resultado.totalGuias}\n` +
        `Total de glosas: ${resultado.totalGlosas}\n` +
        `Valor Informado: R$ ${(resultado.valorTotalInformado || 0).toFixed(2)}\n` +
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
                      <p className="text-sm mt-1">{guiasSalvas.length} guias e {glosasSalvas.length} glosas salvas</p>
                      <p className="text-sm mt-1">Redirecionando...</p>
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
                    <span>Processando...</span>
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

              <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="flex items-start gap-3">
                  <Database className="w-5 h-5 text-blue-600 mt-0.5" />
                  <div>
                    <p className="font-medium text-blue-800">Processamento Automático</p>
                    <p className="text-sm text-blue-700">
                      O sistema irá processar guias e glosas automaticamente
                    </p>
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
                      Processar e Salvar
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
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                <div className="bg-blue-50 p-3 rounded-lg text-center">
                  <FileText className="w-5 h-5 text-blue-600 mx-auto mb-1" />
                  <p className="text-2xl font-bold text-blue-700">{processStats.totalGuias}</p>
                  <p className="text-xs text-gray-600">Guias</p>
                </div>
                <div className="bg-yellow-50 p-3 rounded-lg text-center">
                  <AlertCircle className="w-5 h-5 text-yellow-600 mx-auto mb-1" />
                  <p className="text-2xl font-bold text-yellow-700">{processStats.totalGlosas}</p>
                  <p className="text-xs text-gray-600">Glosas</p>
                </div>
                <div className="bg-green-50 p-3 rounded-lg text-center">
                  <DollarSign className="w-5 h-5 text-green-600 mx-auto mb-1" />
                  <p className="text-xl font-bold text-green-700">R$ {processStats.valorTotalInformado.toFixed(2)}</p>
                  <p className="text-xs text-gray-600">Valor Informado</p>
                </div>
                <div className="bg-red-50 p-3 rounded-lg text-center">
                  <AlertCircle className="w-5 h-5 text-red-600 mx-auto mb-1" />
                  <p className="text-xl font-bold text-red-700">R$ {processStats.valorTotalGlosa.toFixed(2)}</p>
                  <p className="text-xs text-gray-600">Valor Glosa</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal de Preview do XML */}
      {showPreview && xmlPreview && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-hidden mx-4">
            <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50">
              <div>
                <h3 className="font-bold text-gray-900">Preview do XML</h3>
                <p className="text-sm text-gray-600">Tipo: {xmlPreview.tipo || 'Não identificado'}</p>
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
                    <p className="text-xs text-gray-500">Protocolo</p>
                    <p className="font-medium text-green-600">{xmlPreview.numeroProtocolo}</p>
                  </div>
                )}
                {xmlPreview.numeroDemonstrativo && (
                  <div className="bg-gray-50 p-3 rounded">
                    <p className="text-xs text-gray-500">Nº Demonstrativo</p>
                    <p className="font-medium">{xmlPreview.numeroDemonstrativo}</p>
                  </div>
                )}
                {xmlPreview.nomeOperadora && (
                  <div className="bg-gray-50 p-3 rounded col-span-2">
                    <p className="text-xs text-gray-500">Operadora</p>
                    <p className="font-medium">{xmlPreview.nomeOperadora}</p>
                  </div>
                )}
              </div>
              
              {xmlPreview.guias.length > 0 && (
                <>
                  <h4 className="font-medium text-sm mb-2">Guias ({xmlPreview.guias.length})</h4>
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {xmlPreview.guias.map((guia, idx) => (
                      <div key={idx} className="text-sm text-gray-600">
                        • {guia.numeroGuiaPrestador}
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
