import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { 
  Save, Hash, ArrowLeft, Upload, FileText, CheckCircle, 
  X, Calendar, Building2, CreditCard, FileCode,
  Loader, Eye, Scan, Image, File, Check, ChevronRight,
  AlertCircle, ClipboardList, DollarSign, Phone, Mail,
  MapPin, Briefcase, Users, Star, Award, Zap, Sparkles,
  Fingerprint, Key, Lock, Unlock, Shield, TrendingUp
} from 'lucide-react'

export default function UploadProtocolo() {
  const ocrApiKey = import.meta.env.VITE_OCR_SPACE_API_KEY

  const { id } = useParams()
  const navigate = useNavigate()
  const fileInputRef = useRef(null)
  
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [conciliacao, setConciliacao] = useState(null)
  const [protocolo, setProtocolo] = useState('')
  const [dataProtocolo, setDataProtocolo] = useState(new Date().toISOString().split('T')[0])
  const [observacao, setObservacao] = useState('')
  const [arquivo, setArquivo] = useState(null)
  const [tipoProtocolo, setTipoProtocolo] = useState('manual')
  const [xmlPreview, setXmlPreview] = useState(null)
  const [showPreview, setShowPreview] = useState(false)
  const [ocrResult, setOcrResult] = useState(null)
  const [editando, setEditando] = useState(false)
  const [camposPersonalizados, setCamposPersonalizados] = useState({})

  // Interface para seleção de campos extraídos
  const [modoSelecao, setModoSelecao] = useState(false)
  const [extractedData, setExtractedData] = useState({
    protocolos: [],
    lotes: [],
    datas: [],
    valores: [],
    valoresGlosa: [],
    codigosGlosa: [],
    registrosANS: [],
    operadoras: []
  })
  const [selectedFields, setSelectedFields] = useState({
    protocolo: '',
    lote: '',
    data: '',
    valor: '',
    valorGlosa: '',
    codigoGlosa: '',
    registroANS: '',
    operadora: ''
  })

  const gerarProtocoloAutomatico = () => {
    const data = new Date()
    const ano = data.getFullYear()
    const mes = String(data.getMonth() + 1).padStart(2, '0')
    const dia = String(data.getDate()).padStart(2, '0')
    const random = String(Math.floor(Math.random() * 10000)).padStart(4, '0')
    return `PROT-${ano}${mes}${dia}-${random}`
  }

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
      const protocolos = data?.metadata?.protocolos || []
      const ultimoProtocolo = protocolos.length > 0 ? protocolos[protocolos.length - 1] : null
      if (data?.protocolo || ultimoProtocolo) {
        setProtocolo(data?.protocolo || ultimoProtocolo?.numero || '')
        setDataProtocolo(ultimoProtocolo?.data_registro || new Date().toISOString().split('T')[0])
        setObservacao(ultimoProtocolo?.observacao || '')
        setTipoProtocolo(ultimoProtocolo?.tipo || 'manual')
      } else {
        setProtocolo(gerarProtocoloAutomatico())
      }
    } catch (error) {
      console.error('Erro ao carregar:', error)
    } finally {
      setLoading(false)
    }
  }

  // Extrair todos os dados possíveis do texto OCR
  const extrairTodosDados = (texto) => {
    const dados = {
      protocolos: [],
      lotes: [],
      datas: [],
      valores: [],
      valoresGlosa: [],
      codigosGlosa: [],
      registrosANS: [],
      operadoras: []
    }
    
    console.log('📄 Analisando texto para extrair dados...')
    console.log('Texto completo:', texto)
    
    // Dividir em linhas
    const linhas = texto.split('\n').map(l => l.trim()).filter(l => l.length > 0)
    
    // ===== 1. EXTRAIR PROTOCOLOS =====
    const protocoloCandidates = new Set()
    
    // Padrões para protocolos
    const protocolPatterns = [
      /(\d{8,15})/g,  // Números de 8 a 15 dígitos
      /PROTOCOLO[:\s]*(\d{8,15})/i,
      /N[º°][:\s]*(\d{8,15})/i,
      /PROT[:\s]*(\d{8,15})/i,
      /PROCESSO[:\s]*(\d{8,15})/i,
      /PROTOCOL[:\s]*(\d{8,15})/i,
      /(?:PROTOCOLO|PROT|N[º°])\s*[:\s]*(\d{8,15})/i
    ]
    
    for (const pattern of protocolPatterns) {
      const matches = texto.matchAll(pattern)
      for (const match of matches) {
        const num = match[1] || match[0]
        if (num && num.length >= 8 && num.length <= 15) {
          protocoloCandidates.add(num)
        }
      }
    }
    
    // Procurar por números isolados grandes
    const numerosGrandes = texto.match(/\b(\d{10,15})\b/g)
    if (numerosGrandes) {
      numerosGrandes.forEach(num => protocoloCandidates.add(num))
    }
    
    dados.protocolos = Array.from(protocoloCandidates)
    console.log('🔢 Protocolos encontrados:', dados.protocolos)
    
    // ===== 2. EXTRAIR LOTES/DEMONSTRATIVOS =====
    const loteCandidates = new Set()
    const lotePatterns = [
      /LOTE[:\s]*(\d{10,15})/i,
      /DEMONSTRATIVO[:\s]*(\d{10,15})/i,
      /N[º°][:\s]*DO\s*DEMONSTRATIVO[:\s]*(\d{10,15})/i,
      /xmlFat[_-](\d+)/i,
      /(\d{12,15})\s+(?:xmlFat|DEMONSTRATIVO)/i,
      /DEMONSTRATIVO\s+N[º°]\s*(\d+)/i,
      /LOTE\s+N[º°]\s*(\d+)/i
    ]
    
    for (const pattern of lotePatterns) {
      const matches = texto.matchAll(pattern)
      for (const match of matches) {
        if (match[1]) loteCandidates.add(match[1])
      }
    }
    
    dados.lotes = Array.from(loteCandidates)
    console.log('📦 Lotes encontrados:', dados.lotes)
    
    // ===== 3. EXTRAIR DATAS =====
    const dataCandidates = new Set()
    const dataPatterns = [
      /(\d{2}\/\d{2}\/\d{4})/g,
      /(\d{4}-\d{2}-\d{2})/g,
      /(\d{2}\/\d{2}\/\d{2})/g,
      /DATA[:\s]*(\d{2}\/\d{2}\/\d{4})/i,
      /EMISS[ÃA]O[:\s]*(\d{2}\/\d{2}\/\d{4})/i,
      /EMISS[ÃA]O[:\s]*(\d{2}\/\d{2}\/\d{2})/i,
      /DATA\s+DO\s+PROTOCOLO[:\s]*(\d{2}\/\d{2}\/\d{4})/i
    ]
    
    for (const pattern of dataPatterns) {
      const matches = texto.matchAll(pattern)
      for (const match of matches) {
        if (match[1]) {
          let data = match[1]
          if (data.includes('/')) {
            const partes = data.split('/')
            if (partes[2].length === 2) {
              data = `20${partes[2]}-${partes[1]}-${partes[0]}`
            } else {
              data = `${partes[2]}-${partes[1]}-${partes[0]}`
            }
          }
          dataCandidates.add(data)
        }
      }
    }
    
    dados.datas = Array.from(dataCandidates)
    console.log('📅 Datas encontradas:', dados.datas)
    
    // ===== 4. EXTRAIR VALORES =====
    const valorCandidates = new Set()
    const valorPatterns = [
      /R?\$\s*([\d.,]+)/g,
      /VALOR[:\s]*R?\$\s*([\d.,]+)/i,
      /TOTAL[:\s]*R?\$\s*([\d.,]+)/i,
      /VLR\s+(?:DO\s+)?PROTOCOLO[:\s]*R?\$\s*([\d.,]+)/i,
      /VALOR\s+TOTAL\s*R?\$\s*([\d.,]+)/i,
      /TOTAL\s+GERAL\s*R?\$\s*([\d.,]+)/i
    ]
    
    for (const pattern of valorPatterns) {
      const matches = texto.matchAll(pattern)
      for (const match of matches) {
        if (match[1]) {
          let valor = match[1].replace(/\./g, '').replace(',', '.')
          if (!isNaN(parseFloat(valor))) {
            valorCandidates.add(parseFloat(valor).toFixed(2))
          }
        }
      }
    }
    
    dados.valores = Array.from(valorCandidates)
    console.log('💰 Valores encontrados:', dados.valores)
    
    // ===== 5. EXTRAIR VALORES GLOSA =====
    const glosaCandidates = new Set()
    const glosaPatterns = [
      /GLOSA[:\s]*R?\$\s*([\d.,]+)/i,
      /VLR\s+GLOSA[:\s]*R?\$\s*([\d.,]+)/i,
      /VALOR\s+GLOSADO[:\s]*R?\$\s*([\d.,]+)/i,
      /GLOSA\s+TOTAL\s*R?\$\s*([\d.,]+)/i,
      /VALOR\s+DA\s+GLOSA\s*R?\$\s*([\d.,]+)/i
    ]
    
    for (const pattern of glosaPatterns) {
      const matches = texto.matchAll(pattern)
      for (const match of matches) {
        if (match[1]) {
          let valor = match[1].replace(/\./g, '').replace(',', '.')
          if (!isNaN(parseFloat(valor))) {
            glosaCandidates.add(parseFloat(valor).toFixed(2))
          }
        }
      }
    }
    
    dados.valoresGlosa = Array.from(glosaCandidates)
    console.log('⚠️ Valores de Glosa encontrados:', dados.valoresGlosa)
    
    // ===== 6. EXTRAIR CÓDIGOS GLOSA =====
    const codigoGlosaCandidates = new Set()
    const codigoGlosaPatterns = [
      /C[ÓO]DIGO\s+GLOSA[:\s]*(\d{3,4})/i,
      /COD\.?\s*GLOSA[:\s]*(\d{3,4})/i,
      /C[ÓO]DIGO[:\s]*(\d{3,4})\s+GLOSA/i,
      /GLOSA\s+(\d{3,4})/i,
      /C[ÓO]DIGO\s+DE\s+GLOSA\s*[:\s]*(\d{3,4})/i
    ]
    
    for (const pattern of codigoGlosaPatterns) {
      const matches = texto.matchAll(pattern)
      for (const match of matches) {
        if (match[1]) codigoGlosaCandidates.add(match[1])
      }
    }
    
    dados.codigosGlosa = Array.from(codigoGlosaCandidates)
    console.log('🔢 Códigos Glosa encontrados:', dados.codigosGlosa)
    
    // ===== 7. EXTRAIR REGISTROS ANS =====
    const ansCandidates = new Set()
    const ansPatterns = [
      /REGISTRO\s+ANS[:\s]*(\d{6})/i,
      /ANS[:\s]*(\d{6})/i,
      /OPERADORA[:\s]*\w+\s*(\d{6})/i,
      /REG\s+ANS[:\s]*(\d{6})/i,
      /N[º°]\s+ANS[:\s]*(\d{6})/i
    ]
    
    for (const pattern of ansPatterns) {
      const matches = texto.matchAll(pattern)
      for (const match of matches) {
        if (match[1]) ansCandidates.add(match[1])
      }
    }
    
    dados.registrosANS = Array.from(ansCandidates)
    console.log('🏢 Registros ANS encontrados:', dados.registrosANS)
    
    // ===== 8. EXTRAIR OPERADORAS =====
    const operadoraCandidates = new Set()
    const operadoraPatterns = [
      /([A-Z][A-Z\s]{3,50}(?:OPERADORA|SAÚDE|SEGUROS|MEDICINA|UNIMED|BRADESCO|SUL AMERICA|PORTO SEGURO|ALICE))/i,
      /OPERADORA[:\s]*([A-Z][A-Z\s]{3,50})/i,
      /OPERADORA\s*:\s*([^\n]+)/i,
      /CONTRATANTE\s*:\s*([^\n]+)/i
    ]
    
    for (const pattern of operadoraPatterns) {
      const matches = texto.matchAll(pattern)
      for (const match of matches) {
        if (match[1] && match[1].length > 5) {
          operadoraCandidates.add(match[1].trim())
        }
      }
    }
    
    dados.operadoras = Array.from(operadoraCandidates)
    console.log('🏥 Operadoras encontradas:', dados.operadoras)
    
    console.log('📊 Resumo dos dados extraídos:', {
      protocolos: dados.protocolos.length,
      lotes: dados.lotes.length,
      datas: dados.datas.length,
      valores: dados.valores.length,
      valoresGlosa: dados.valoresGlosa.length,
      codigosGlosa: dados.codigosGlosa.length,
      registrosANS: dados.registrosANS.length,
      operadoras: dados.operadoras.length
    })
    
    return dados
  }

  const extrairProtocoloComOCR = async (file) => {
    setProcessing(true)
    try {
      const reader = new FileReader()
      return new Promise((resolve) => {
        reader.onload = async () => {
          try {
            const base64 = reader.result.split(',')[1]
            
            console.log('🔍 Enviando para OCR.space...')
            console.log('API Key configurada:', !!ocrApiKey)
            
            if (!ocrApiKey) {
              console.error('❌ VITE_OCR_SPACE_API_KEY não configurada')
              alert('API do OCR não configurada. Configure a variável VITE_OCR_SPACE_API_KEY')
              resolve({})
              setProcessing(false)
              return
            }

            const formData = new FormData()
            formData.append('base64Image', `data:${file.type};base64,${base64}`)
            formData.append('language', 'por')
            formData.append('isOverlayRequired', 'false')
            formData.append('detectOrientation', 'true')
            formData.append('scale', 'true')
            formData.append('isTable', 'true')
            formData.append('OCREngine', '2')
            formData.append('filetype', file.type.includes('pdf') ? 'PDF' : 'PNG')

            const response = await fetch('https://api.ocr.space/parse/image', {
              method: 'POST',
              headers: {
                'apikey': ocrApiKey
              },
              body: formData
            })
            
            const result = await response.json()
            console.log('📡 Resposta OCR:', result)
            
            if (result.IsErroredOnProcessing) {
              console.error('❌ Erro no OCR:', result.ErrorMessage)
              alert(`Erro no OCR: ${result.ErrorMessage}`)
              resolve({})
              setProcessing(false)
              return
            }
            
            if (result.ParsedResults && result.ParsedResults.length > 0) {
              const texto = result.ParsedResults[0].ParsedText
              console.log('📄 Texto extraído completo (primeiros 500 caracteres):', texto.substring(0, 500))
              
              if (!texto || texto.trim().length === 0) {
                console.warn('⚠️ Nenhum texto foi extraído pelo OCR')
                alert('Não foi possível extrair texto da imagem. Tente uma imagem mais nítida.')
                resolve({})
                setProcessing(false)
                return
              }
              
              const todosDados = extrairTodosDados(texto)
              setExtractedData(todosDados)
              
              // Verificar se algum dado foi encontrado
              const temDados = Object.values(todosDados).some(arr => arr.length > 0)
              
              if (!temDados) {
                console.warn('⚠️ Nenhum dado relevante foi encontrado no texto')
                alert('Nenhum dado relevante (protocolo, lote, etc.) foi encontrado na imagem. Verifique se a imagem está legível.')
                resolve({})
                setProcessing(false)
                return
              }
              
              // Pré-selecionar o primeiro de cada tipo como sugestão
              const preSelected = {
                protocolo: todosDados.protocolos[0] || '',
                lote: todosDados.lotes[0] || '',
                data: todosDados.datas[0] || '',
                valor: todosDados.valores[0] || '',
                valorGlosa: todosDados.valoresGlosa[0] || '',
                codigoGlosa: todosDados.codigosGlosa[0] || '',
                registroANS: todosDados.registrosANS[0] || '',
                operadora: todosDados.operadoras[0] || ''
              }
              setSelectedFields(preSelected)
              
              // IMPORTANTE: Ativar o modal de seleção
              setModoSelecao(true)
              
              resolve({
                ...preSelected,
                dadosCompletos: todosDados
              })
            } else {
              console.warn('⚠️ OCR não retornou resultados')
              alert('Não foi possível processar a imagem. Tente novamente.')
              resolve({})
            }
          } catch (error) {
            console.error('❌ Erro no OCR:', error)
            alert(`Erro ao processar OCR: ${error.message}`)
            resolve({})
          } finally {
            setProcessing(false)
          }
        }
        reader.readAsDataURL(file)
      })
    } catch (error) {
      console.error('❌ Erro no OCR:', error)
      setProcessing(false)
      return {}
    }
  }

  const handleFileChange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    
    const ext = file.name.toLowerCase().substring(file.name.lastIndexOf('.'))
    if (!['.pdf', '.xml', '.jpg', '.jpeg', '.png'].includes(ext)) {
      alert('Por favor, selecione um arquivo PDF, XML ou imagem')
      return
    }
    
    setArquivo(file)
    setTipoProtocolo('arquivo')
    
    if (ext === '.xml') {
      try {
        const text = await file.text()
        const dados = parseXMLProtocolo(text)
        setXmlPreview({...dados, tipo: 'XML'})
        setShowPreview(true)
        if (dados.numeroProtocolo) {
          setProtocolo(dados.numeroProtocolo)
          if (dados.dataEnvio) setDataProtocolo(dados.dataEnvio)
          setObservacao(`Protocolo importado via XML. Lote: ${dados.numeroLote}.`)
        }
      } catch (error) {
        console.error('Erro ao ler XML:', error)
        alert('Erro ao processar arquivo XML')
      }
    } else {
      // Processar imagem/PDF com OCR
      await extrairProtocoloComOCR(file)
    }
  }

  const aplicarCamposSelecionados = () => {
    if (selectedFields.protocolo) setProtocolo(selectedFields.protocolo)
    if (selectedFields.data) setDataProtocolo(selectedFields.data)
    
    let obs = 'Protocolo extraído via OCR.'
    if (selectedFields.lote) obs += ` Lote: ${selectedFields.lote}.`
    if (selectedFields.valor) obs += ` Valor: R$ ${parseFloat(selectedFields.valor).toFixed(2)}.`
    if (selectedFields.valorGlosa) obs += ` Glosa: R$ ${parseFloat(selectedFields.valorGlosa).toFixed(2)}.`
    if (selectedFields.codigoGlosa) obs += ` Código Glosa: ${selectedFields.codigoGlosa}.`
    if (selectedFields.registroANS) obs += ` Registro ANS: ${selectedFields.registroANS}.`
    if (selectedFields.operadora) obs += ` Operadora: ${selectedFields.operadora}.`
    setObservacao(obs)
    
    setXmlPreview({
      tipo: 'OCR_EXTRAIDO',
      numeroProtocolo: selectedFields.protocolo,
      numeroLote: selectedFields.lote,
      dataEnvio: selectedFields.data,
      valorTotal: parseFloat(selectedFields.valor) || 0,
      valorGlosa: selectedFields.valorGlosa,
      codigoGlosa: selectedFields.codigoGlosa,
      registroANS: selectedFields.registroANS,
      operadora: selectedFields.operadora,
      guias: []
    })
    
    setModoSelecao(false)
    setShowPreview(true)
  }

  const parseXMLProtocolo = (xmlText) => {
    const parser = new DOMParser()
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml')
    const tipoTransacao = xmlDoc.querySelector('tipoTransacao')?.textContent || ''
    
    const dados = {
      tipo: tipoTransacao,
      numeroProtocolo: '',
      numeroLote: '',
      dataEnvio: '',
      valorTotal: 0,
      guias: []
    }
    
    if (tipoTransacao === 'PROTOCOLO_RECEBIMENTO') {
      const protocolo = xmlDoc.querySelector('protocoloRecebimento')
      dados.numeroLote = protocolo?.querySelector('numeroLote')?.textContent || ''
      dados.numeroProtocolo = protocolo?.querySelector('numeroProtocolo')?.textContent || ''
      dados.dataEnvio = protocolo?.querySelector('dataEnvioLote')?.textContent || ''
      dados.valorTotal = parseFloat(protocolo?.querySelector('valorTotalProtocolo')?.textContent || '0')
    }
    
    return dados
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!protocolo.trim()) {
      alert('Informe o número do protocolo')
      return
    }
    
    setSaving(true)
    try {
      let arquivoUrl = null
      if (arquivo) {
        const fileName = `${conciliacao.tenant_id}/protocolos/${Date.now()}_${arquivo.name}`
        const { error: uploadError } = await supabase.storage
          .from('anexos')
          .upload(fileName, arquivo, { cacheControl: '3600', upsert: false })
        
        if (!uploadError) {
          const { data: { publicUrl } } = supabase.storage.from('anexos').getPublicUrl(fileName)
          arquivoUrl = publicUrl
          await supabase.from('anexos').insert({
            tenant_id: conciliacao.tenant_id,
            conciliacao_id: id,
            categoria: 'protocolo',
            nome: arquivo.name,
            descricao: `Protocolo: ${protocolo}`,
            url: publicUrl,
            tipo: arquivo.type,
            tamanho: arquivo.size
          })
        }
      }
      
      const metadata = conciliacao.metadata || {}
      if (!metadata.protocolos) metadata.protocolos = []
      
      metadata.protocolos.push({
        numero: protocolo,
        data_registro: dataProtocolo,
        tipo: tipoProtocolo,
        observacao: observacao || null,
        url_arquivo: arquivoUrl,
        data_cadastro: new Date().toISOString(),
        lote: xmlPreview?.numeroLote || null,
        valor_protocolo: xmlPreview?.valorTotal || null,
        valor_glosa: xmlPreview?.valorGlosa || null,
        codigo_glosa: xmlPreview?.codigoGlosa || null,
        registro_ans: xmlPreview?.registroANS || null,
        operadora: xmlPreview?.operadora || null
      })
      
      metadata.protocolo = protocolo
      
      await supabase
        .from('conciliacoes')
        .update({ protocolo, metadata, updated_at: new Date() })
        .eq('id', id)
      
      alert(`Protocolo ${protocolo} adicionado com sucesso!`)
      navigate('/conciliacao')
    } catch (error) {
      console.error('Erro ao salvar:', error)
      alert('Erro ao adicionar protocolo')
    } finally {
      setSaving(false)
    }
  }

  const handleUsarDadosPreview = () => {
    if (xmlPreview) {
      setProtocolo(xmlPreview.numeroProtocolo)
      if (xmlPreview.dataEnvio) setDataProtocolo(xmlPreview.dataEnvio)
      let obs = 'Protocolo extraído via OCR.'
      if (xmlPreview.numeroLote) obs += ` Lote: ${xmlPreview.numeroLote}.`
      if (xmlPreview.valorTotal) obs += ` Valor: R$ ${parseFloat(xmlPreview.valorTotal).toFixed(2)}.`
      if (xmlPreview.valorGlosa) obs += ` Glosa: R$ ${parseFloat(xmlPreview.valorGlosa).toFixed(2)}.`
      setObservacao(obs)
      setShowPreview(false)
    }
  }

  const protocoloJaExiste = !!conciliacao?.protocolo
  const somenteVisualizacao = protocoloJaExiste && !editando

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b px-4 py-3 sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <Link to="/conciliacao" className="p-1.5 hover:bg-gray-100 rounded-lg">
            <ArrowLeft className="w-5 h-5 text-gray-600" />
          </Link>
          <div>
            <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <Hash className="w-5 h-5 text-blue-600" />
              Adicionar Protocolo
            </h1>
            <p className="text-sm text-gray-600">Conciliação: {conciliacao?.numero_lote}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-0">
        <div className="lg:col-span-2 border-r">
          <div className="p-4">
            {/* Informações da Conciliação */}
            <div className="bg-white rounded-xl border p-4 mb-4 shadow-sm">
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-gray-400" />
                  <div>
                    <p className="text-xs text-gray-500">Unidade</p>
                    <p className="font-medium text-sm">{conciliacao?.unidades?.nome}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-gray-400" />
                  <div>
                    <p className="text-xs text-gray-500">Convênio</p>
                    <p className="font-medium text-sm">{conciliacao?.convenios?.nome}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Upload com OCR */}
            <div className="bg-white rounded-xl border p-4 mb-4 shadow-sm">
              <h3 className="font-medium text-sm mb-3 flex items-center gap-2">
                <Scan className="w-4 h-4 text-blue-600" />
                Anexar Comprovante (com OCR)
              </h3>
              
              <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center">
                {processing ? (
                  <div className="py-4">
                    <Loader className="w-10 h-10 text-blue-600 animate-spin mx-auto mb-3" />
                    <p className="text-sm text-gray-600">Processando OCR...</p>
                    <p className="text-xs text-gray-400 mt-1">Isso pode levar alguns segundos</p>
                  </div>
                ) : arquivo ? (
                  <div>
                    <div className="flex items-center justify-center gap-2 mb-3">
                      {arquivo.type?.includes('pdf') ? (
                        <File className="w-10 h-10 text-red-500" />
                      ) : arquivo.type?.includes('xml') ? (
                        <FileCode className="w-10 h-10 text-purple-500" />
                      ) : (
                        <Image className="w-10 h-10 text-green-500" />
                      )}
                      <div className="text-left">
                        <p className="font-medium text-sm">{arquivo.name}</p>
                        <p className="text-xs text-gray-500">{(arquivo.size / 1024).toFixed(1)} KB</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => { setArquivo(null); setXmlPreview(null); setOcrResult(null); setModoSelecao(false) }}
                        disabled={somenteVisualizacao}
                        className="px-3 py-1.5 border rounded-lg text-sm hover:bg-gray-50 disabled:opacity-50"
                      >
                        Remover
                      </button>
                      {xmlPreview && (
                        <button
                          type="button"
                          onClick={() => setShowPreview(true)}
                          className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700"
                        >
                          <Eye className="w-4 h-4 inline mr-1" /> Ver Dados
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <>
                    <Upload className="w-10 h-10 text-gray-400 mx-auto mb-3" />
                    <p className="text-sm text-gray-600 mb-2">Clique para selecionar ou arraste um arquivo</p>
                    <p className="text-xs text-gray-400 mb-4">PDF, XML ou imagem - OCR extrai protocolo automaticamente</p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.xml,.jpg,.jpeg,.png"
                      onChange={handleFileChange}
                      className="hidden"
                      id="file-upload"
                    />
                    <label
                      htmlFor="file-upload"
                      className={`inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl text-sm ${somenteVisualizacao ? 'opacity-50 pointer-events-none' : 'cursor-pointer hover:from-blue-700 hover:to-indigo-700 transition shadow-md'}`}
                    >
                      <Scan className="w-4 h-4" />
                      Selecionar e Extrair Dados
                    </label>
                  </>
                )}
              </div>
            </div>

            {/* Formulário de Dados do Protocolo */}
            <form onSubmit={handleSubmit} className="bg-white rounded-xl border p-4 shadow-sm">
              <h3 className="font-medium text-sm mb-4 flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-600" />
                Dados do Protocolo
              </h3>
              
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium mb-1">Número do Protocolo *</label>
                    <div className="relative">
                      <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        disabled={somenteVisualizacao}
                        type="text"
                        value={protocolo}
                        onChange={(e) => setProtocolo(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-xl text-sm disabled:bg-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="Ex: 2405770114"
                        required
                      />
                    </div>
                  </div>
                  
                  <div>
                    <label className="block text-xs font-medium mb-1">Data do Protocolo</label>
                    <div className="relative">
                      <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        disabled={somenteVisualizacao}
                        type="date"
                        value={dataProtocolo}
                        onChange={(e) => setDataProtocolo(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-xl text-sm disabled:bg-gray-100 focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                </div>
                
                <div>
                  <label className="block text-xs font-medium mb-1">Tipo de Protocolo</label>
                  <select
                    disabled={somenteVisualizacao}
                    value={tipoProtocolo}
                    onChange={(e) => setTipoProtocolo(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm disabled:bg-gray-100 focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="manual">Manual</option>
                    <option value="arquivo">Importado de Arquivo</option>
                    <option value="ocr">Extraído por OCR</option>
                    <option value="xml">XML TISS</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-xs font-medium mb-1">Observação</label>
                  <textarea
                    disabled={somenteVisualizacao}
                    rows={3}
                    value={observacao}
                    onChange={(e) => setObservacao(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none disabled:bg-gray-100 focus:ring-2 focus:ring-blue-500"
                    placeholder="Observações sobre o protocolo..."
                  />
                </div>
                
                <button
                  type="button"
                  onClick={() => setProtocolo(gerarProtocoloAutomatico())}
                  disabled={somenteVisualizacao}
                  className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1 disabled:opacity-50"
                >
                  <Hash className="w-3 h-3" />
                  Gerar novo protocolo automático
                </button>
              </div>

              <div className="flex justify-end gap-3 mt-6 pt-4 border-t">
                <Link to="/conciliacao" className="px-4 py-2 border border-gray-200 rounded-xl hover:bg-gray-50 text-sm transition font-medium">
                  Cancelar
                </Link>
                {somenteVisualizacao ? (
                  <button
                    type="button"
                    onClick={() => setEditando(true)}
                    className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 text-sm transition shadow-md font-medium"
                  >
                    Editar
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl hover:from-emerald-700 hover:to-teal-700 disabled:opacity-50 text-sm flex items-center gap-2 transition shadow-md font-medium"
                  >
                    <Save className="w-4 h-4" />
                    {saving ? 'Salvando...' : 'Salvar Protocolo'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>

        {/* Sidebar com informações */}
        <div className="lg:col-span-1 bg-gray-50">
          <div className="p-4">
            {xmlPreview ? (
              <div className="bg-white rounded-xl border p-4 shadow-sm">
                <h3 className="font-medium text-sm mb-3 flex items-center gap-2 text-blue-700">
                  <Eye className="w-4 h-4" />
                  Dados Extraídos
                </h3>
                
                <div className="space-y-2">
                  {xmlPreview.numeroProtocolo && (
                    <div className="bg-green-50 p-3 rounded-xl border border-green-200">
                      <p className="text-xs text-gray-500">Protocolo</p>
                      <p className="font-medium text-green-700 text-lg">{xmlPreview.numeroProtocolo}</p>
                    </div>
                  )}
                  
                  {xmlPreview.numeroLote && (
                    <div className="bg-gray-50 p-3 rounded-xl">
                      <p className="text-xs text-gray-500">Lote / Demonstrativo</p>
                      <p className="font-medium">{xmlPreview.numeroLote}</p>
                    </div>
                  )}
                  
                  {xmlPreview.dataEnvio && (
                    <div className="bg-gray-50 p-3 rounded-xl">
                      <p className="text-xs text-gray-500">Data</p>
                      <p className="font-medium">{xmlPreview.dataEnvio}</p>
                    </div>
                  )}
                  
                  {xmlPreview.valorTotal > 0 && (
                    <div className="bg-blue-50 p-3 rounded-xl border border-blue-200">
                      <p className="text-xs text-gray-500">Valor Protocolo</p>
                      <p className="font-bold text-blue-600 text-lg">R$ {parseFloat(xmlPreview.valorTotal).toLocaleString('pt-BR')}</p>
                    </div>
                  )}
                  
                  {xmlPreview.valorGlosa && (
                    <div className="bg-red-50 p-3 rounded-xl border border-red-200">
                      <p className="text-xs text-gray-500">Valor Glosa</p>
                      <p className="font-bold text-red-600">R$ {parseFloat(xmlPreview.valorGlosa).toLocaleString('pt-BR')}</p>
                    </div>
                  )}
                  
                  {xmlPreview.codigoGlosa && (
                    <div className="bg-yellow-50 p-3 rounded-xl">
                      <p className="text-xs text-gray-500">Código Glosa</p>
                      <p className="font-medium">{xmlPreview.codigoGlosa}</p>
                    </div>
                  )}
                </div>
                
                <button
                  onClick={handleUsarDadosPreview}
                  className="mt-4 w-full px-3 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 text-sm transition shadow-md font-medium"
                >
                  Usar Dados Extraídos
                </button>
              </div>
            ) : (
              <div className="bg-white rounded-xl border p-8 text-center shadow-sm">
                <Scan className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-sm text-gray-500">
                  Faça upload de um arquivo<br />para extrair os dados
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal de Seleção de Campos Extraídos */}
      {modoSelecao && extractedData && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50" style={{ animation: 'fadeIn 0.2s ease-out' }}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[85vh] overflow-hidden mx-4" style={{ animation: 'scaleIn 0.2s ease-out' }}>
            <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-purple-600 to-indigo-600">
              <div>
                <h3 className="font-bold text-xl text-white flex items-center gap-2">
                  <Sparkles className="w-5 h-5" />
                  Escolha os Dados Extraídos
                </h3>
                <p className="text-white/80 text-sm mt-1">Selecione quais informações deseja utilizar</p>
              </div>
              <button onClick={() => setModoSelecao(false)} className="p-1.5 hover:bg-white/20 rounded-xl transition">
                <X className="w-5 h-5 text-white" />
              </button>
            </div>
            
            <div className="p-5 overflow-y-auto max-h-[calc(85vh-120px)] space-y-5">
              {/* Protocolo */}
              {extractedData.protocolos.length > 0 && (
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-4 border border-blue-200">
                  <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                    <Hash className="w-4 h-4 text-blue-600" />
                    Número do Protocolo
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {extractedData.protocolos.map((prot, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedFields({...selectedFields, protocolo: prot})}
                        className={`p-2 rounded-lg text-center transition ${
                          selectedFields.protocolo === prot
                            ? 'bg-blue-600 text-white shadow-md'
                            : 'bg-white border border-gray-200 hover:bg-blue-50'
                        }`}
                      >
                        <p className="font-mono text-sm">{prot}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Lote/Demonstrativo */}
              {extractedData.lotes.length > 0 && (
                <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                  <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                    <ClipboardList className="w-4 h-4 text-purple-600" />
                    Número do Lote / Demonstrativo
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {extractedData.lotes.map((lote, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedFields({...selectedFields, lote})}
                        className={`p-2 rounded-lg text-center transition ${
                          selectedFields.lote === lote
                            ? 'bg-purple-600 text-white shadow-md'
                            : 'bg-white border border-gray-200 hover:bg-purple-50'
                        }`}
                      >
                        <p className="font-mono text-sm">{lote}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Data */}
              {extractedData.datas.length > 0 && (
                <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                  <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-green-600" />
                    Data de Emissão
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {extractedData.datas.map((data, idx) => {
                      const dataFormatada = data.split('-').reverse().join('/')
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedFields({...selectedFields, data})}
                          className={`p-2 rounded-lg text-center transition ${
                            selectedFields.data === data
                              ? 'bg-green-600 text-white shadow-md'
                              : 'bg-white border border-gray-200 hover:bg-green-50'
                          }`}
                        >
                          <p className="text-sm">{dataFormatada}</p>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
              
              {/* Valor do Protocolo */}
              {extractedData.valores.length > 0 && (
                <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                  <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-emerald-600" />
                    Valor do Protocolo
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {extractedData.valores.map((valor, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedFields({...selectedFields, valor})}
                        className={`p-2 rounded-lg text-center transition ${
                          selectedFields.valor === valor
                            ? 'bg-emerald-600 text-white shadow-md'
                            : 'bg-white border border-gray-200 hover:bg-emerald-50'
                        }`}
                      >
                        <p className="font-medium">R$ {parseFloat(valor).toLocaleString('pt-BR')}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Valor Glosa */}
              {extractedData.valoresGlosa.length > 0 && (
                <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                  <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-600" />
                    Valor da Glosa
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {extractedData.valoresGlosa.map((valor, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedFields({...selectedFields, valorGlosa: valor})}
                        className={`p-2 rounded-lg text-center transition ${
                          selectedFields.valorGlosa === valor
                            ? 'bg-red-600 text-white shadow-md'
                            : 'bg-white border border-gray-200 hover:bg-red-50'
                        }`}
                      >
                        <p className="font-medium">R$ {parseFloat(valor).toLocaleString('pt-BR')}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Código Glosa */}
              {extractedData.codigosGlosa.length > 0 && (
                <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                  <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                    <Fingerprint className="w-4 h-4 text-amber-600" />
                    Código da Glosa (ANS)
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {extractedData.codigosGlosa.map((codigo, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedFields({...selectedFields, codigoGlosa: codigo})}
                        className={`p-2 rounded-lg text-center transition ${
                          selectedFields.codigoGlosa === codigo
                            ? 'bg-amber-600 text-white shadow-md'
                            : 'bg-white border border-gray-200 hover:bg-amber-50'
                        }`}
                      >
                        <p className="font-mono">{codigo}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Registro ANS */}
              {extractedData.registrosANS.length > 0 && (
                <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                  <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-cyan-600" />
                    Registro ANS
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {extractedData.registrosANS.map((registro, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedFields({...selectedFields, registroANS: registro})}
                        className={`p-2 rounded-lg text-center transition ${
                          selectedFields.registroANS === registro
                            ? 'bg-cyan-600 text-white shadow-md'
                            : 'bg-white border border-gray-200 hover:bg-cyan-50'
                        }`}
                      >
                        <p className="font-mono">{registro}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Operadora */}
              {extractedData.operadoras.length > 0 && (
                <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                  <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-indigo-600" />
                    Operadora
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {extractedData.operadoras.map((operadora, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedFields({...selectedFields, operadora})}
                        className={`p-2 rounded-lg text-left transition ${
                          selectedFields.operadora === operadora
                            ? 'bg-indigo-600 text-white shadow-md'
                            : 'bg-white border border-gray-200 hover:bg-indigo-50'
                        }`}
                      >
                        <p className="text-sm line-clamp-1">{operadora}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Mensagem quando nenhum dado é encontrado */}
              {Object.values(extractedData).every(arr => arr.length === 0) && (
                <div className="text-center py-8">
                  <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                  <p className="text-gray-600">Nenhum dado foi encontrado na imagem.</p>
                  <p className="text-sm text-gray-500 mt-1">Tente uma imagem mais nítida ou outro arquivo.</p>
                </div>
              )}
            </div>
            
            <div className="p-5 border-t bg-gray-50 flex justify-end gap-3 rounded-b-2xl">
              <button onClick={() => setModoSelecao(false)} className="px-4 py-2 border border-gray-200 rounded-xl hover:bg-white text-gray-700 text-sm transition font-medium">
                Cancelar
              </button>
              <button
                onClick={aplicarCamposSelecionados}
                disabled={!selectedFields.protocolo}
                className="px-5 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-xl hover:from-purple-700 hover:to-indigo-700 text-sm flex items-center gap-2 transition shadow-md font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Check className="w-4 h-4" />
                Aplicar Selecionados
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Preview */}
      {showPreview && xmlPreview && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50" style={{ animation: 'fadeIn 0.2s ease-out' }}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full max-h-[80vh] overflow-hidden mx-4" style={{ animation: 'scaleIn 0.2s ease-out' }}>
            <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50">
              <h3 className="font-bold text-gray-900">Dados Extraídos</h3>
              <button onClick={() => setShowPreview(false)} className="p-1.5 hover:bg-white/50 rounded">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-4 overflow-y-auto space-y-3">
              {xmlPreview.numeroProtocolo && (
                <div className="bg-green-50 p-3 rounded-xl border border-green-200">
                  <p className="text-xs text-gray-500">Nº do Protocolo</p>
                  <p className="font-bold text-green-700 text-lg">{xmlPreview.numeroProtocolo}</p>
                </div>
              )}
              
              {xmlPreview.numeroLote && (
                <div className="bg-gray-50 p-3 rounded-xl">
                  <p className="text-xs text-gray-500">Nº do Demonstrativo / Lote</p>
                  <p className="font-medium">{xmlPreview.numeroLote}</p>
                </div>
              )}
              
              {xmlPreview.dataEnvio && (
                <div className="bg-gray-50 p-3 rounded-xl">
                  <p className="text-xs text-gray-500">Data de Emissão</p>
                  <p className="font-medium">{xmlPreview.dataEnvio}</p>
                </div>
              )}
              
              {xmlPreview.valorTotal > 0 && (
                <div className="bg-blue-50 p-3 rounded-xl border border-blue-200">
                  <p className="text-xs text-gray-500">Valor do Protocolo</p>
                  <p className="font-bold text-blue-600">R$ {parseFloat(xmlPreview.valorTotal).toLocaleString('pt-BR')}</p>
                </div>
              )}
              
              {xmlPreview.valorGlosa && (
                <div className="bg-red-50 p-3 rounded-xl border border-red-200">
                  <p className="text-xs text-gray-500">Valor Glosa</p>
                  <p className="font-bold text-red-600">R$ {parseFloat(xmlPreview.valorGlosa).toLocaleString('pt-BR')}</p>
                </div>
              )}
            </div>
            
            <div className="p-4 border-t bg-gray-50 flex justify-end gap-2 rounded-b-2xl">
              <button onClick={() => setShowPreview(false)} className="px-4 py-2 border border-gray-200 rounded-xl hover:bg-white text-sm transition font-medium">
                Fechar
              </button>
              <button onClick={handleUsarDadosPreview} className="px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 text-sm transition shadow-md font-medium">
                Usar Dados
              </button>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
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
