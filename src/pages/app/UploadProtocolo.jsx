import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { 
  Save, Hash, ArrowLeft, Upload, FileText, CheckCircle, 
  X, Calendar, Building2, CreditCard, FileCode,
  Loader, Eye, Scan, Image, File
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

  // Extrair dados de protocolo do texto OCR - OTIMIZADO PARA TABELAS
  const extrairDadosProtocolo = (texto) => {
    const dados = {
      protocolo: '',
      data: '',
      lote: '',
      valor: '',
      valorGlosa: '',
      codigoGlosa: '',
      registroANS: '',
      operadora: '',
      possiveisProtocolos: []
    }
    
    console.log('📄 Analisando texto para extrair protocolo (tamanho:', texto.length, 'caracteres)')
    
    // Mostrar amostra do texto para debug
    console.log('📝 Amostra do texto:', texto.substring(0, 500))
    
    // ===== ESTRATÉGIA 1: Procurar por cabeçalhos e seus valores =====
    
    // Dividir em linhas para análise
    const linhas = texto.split('\n').map(l => l.trim()).filter(l => l.length > 0)
    
    // Procurar por linha que contém "Nº do Protocolo" ou similar
    for (let i = 0; i < linhas.length; i++) {
      const linha = linhas[i].toLowerCase()
      
      // Verificar se a linha contém indicador de protocolo
      if (linha.includes('protocolo') || linha.includes('nº') || linha.includes('n°') || linha.includes('numero')) {
        console.log('🔍 Linha com protocolo:', linhas[i])
        
        // Procurar números nesta linha
        const numeros = linhas[i].match(/\d{8,15}/g)
        if (numeros) {
          // O protocolo geralmente é o número mais longo
          numeros.sort((a, b) => b.length - a.length)
          dados.protocolo = numeros[0]
          console.log('✅ Protocolo encontrado na linha:', dados.protocolo)
          break
        }
        
        // Se não encontrou na mesma linha, verificar próxima linha
        if (i + 1 < linhas.length) {
          const proximaLinha = linhas[i + 1]
          const numerosProxima = proximaLinha.match(/\d{8,15}/g)
          if (numerosProxima) {
            numerosProxima.sort((a, b) => b.length - a.length)
            dados.protocolo = numerosProxima[0]
            console.log('✅ Protocolo encontrado na próxima linha:', dados.protocolo)
            break
          }
        }
      }
    }
    
    // ===== ESTRATÉGIA 2: Procurar pelo padrão específico do Demonstrativo =====
    if (!dados.protocolo) {
      // No Demonstrativo, o protocolo geralmente aparece como um número de 10-12 dígitos
      // antes de um valor monetário ou no final de uma linha com "Vlr"
      const padraoDemonstrativo = [
        /(\d{10,12})\s+[\d.,]+\s*$/m,  // Número longo seguido de valor no fim da linha
        /(\d{10,12})\s*\n\s*Vlr/m,     // Número longo antes de "Vlr" na próxima linha
        /(\d{10,12})\s+-\s+[\d.,]+/m,  // Número longo, traço, valor
        /Protocolo\s*\n\s*(\d{10,12})/i, // "Protocolo" na linha, número na próxima
        /(\d{10,12})\s+\d{1,2}\/\d{1,2}\/\d{4}/  // Número longo antes de data
      ]
      
      for (const pattern of padraoDemonstrativo) {
        const match = texto.match(pattern)
        if (match) {
          dados.protocolo = match[1]
          console.log('✅ Protocolo encontrado (padrão demonstrativo):', dados.protocolo)
          break
        }
      }
    }
    
    // ===== ESTRATÉGIA 3: Análise de colunas =====
    if (!dados.protocolo) {
      // Tentar identificar estrutura de colunas
      // Procurar por números que aparecem alinhados verticalmente
      
      // Extrair todos os números de 10-12 dígitos com seu contexto
      const matches = [...texto.matchAll(/(\d{10,12})/g)]
      
      if (matches.length > 0) {
        console.log(`🔢 Encontrados ${matches.length} números longos:`, matches.map(m => m[1]))
        
        // Filtrar números que parecem ser protocolo (não são datas, não são valores)
        const candidatos = matches.filter(m => {
          const num = m[1]
          const contexto = texto.substring(Math.max(0, m.index - 30), m.index + 30)
          
          // Verificar se está próximo de palavras-chave de protocolo
          const temPalavraChave = /protocolo|nº|n°|numero|recebimento/i.test(contexto)
          
          // Verificar se NÃO é uma data (não começa com ano ou tem formato de data)
          const naoEhData = !num.startsWith('20') || num.length > 8
          
          // Verificar se NÃO é um valor monetário (não está perto de R$ ou tem formato de valor)
          const naoEhValor = !/R\$|valor|vlr/i.test(contexto) && !contexto.match(/\d+,\d{2}/)
          
          return temPalavraChave || (naoEhData && naoEhValor)
        })
        
        if (candidatos.length > 0) {
          dados.protocolo = candidatos[0][1]
          console.log('✅ Protocolo encontrado (análise de contexto):', dados.protocolo)
        }
      }
    }
    
    // ===== ESTRATÉGIA 4: Busca por padrão de layout (número isolado) =====
    if (!dados.protocolo) {
      // Procurar por um número que está sozinho em uma linha ou com pouco texto
      for (const linha of linhas) {
        // Linha que contém apenas um número (ou número com pouco texto)
        const match = linha.match(/^\s*(\d{10,12})\s*$/)
        if (match) {
          dados.protocolo = match[1]
          console.log('✅ Protocolo encontrado (linha isolada):', dados.protocolo)
          break
        }
        
        // Linha que começa com número longo
        const matchInicio = linha.match(/^(\d{10,12})\s+/)
        if (matchInicio) {
          dados.protocolo = matchInicio[1]
          console.log('✅ Protocolo encontrado (início da linha):', dados.protocolo)
          break
        }
      }
    }
    
    // ===== EXTRAIR LOTE/DEMONSTRATIVO =====
    const lotePatterns = [
      /xmlFat_(\d+)/i,
      /Demonstrativo\s*:?\s*(\d+)/i,
      /N[º°]\s*(?:do|de)?\s*Demonstrativo\s*:?\s*(\d+)/i,
      /(\d{12,15})\s+xmlFat/i,
      /(\d{12,15})\s+\d{1,2}\/\d{1,2}\/\d{4}/,
      /Lote\s*:?\s*(\d+)/i
    ]
    
    for (const pattern of lotePatterns) {
      const match = texto.match(pattern)
      if (match) {
        dados.lote = match[1]
        console.log('✅ Lote encontrado:', dados.lote)
        break
      }
    }
    
    // Se não encontrou lote, procurar número de 12-15 dígitos
    if (!dados.lote) {
      const numerosLongos = texto.match(/\b(\d{12,15})\b/g)
      if (numerosLongos) {
        dados.lote = numerosLongos[0]
        console.log('✅ Lote encontrado (fallback):', dados.lote)
      }
    }
    
    // ===== EXTRAIR DATA =====
    const dataPatterns = [
      /(\d{2}\/\d{2}\/\d{4})\s+(?:xmlFat|Demonstrativo)/i,
      /Data\s+de\s+Emissão\s*:?\s*(\d{2}\/\d{2}\/\d{4})/i,
      /(\d{2}\/\d{2}\/\d{4})/
    ]
    
    for (const pattern of dataPatterns) {
      const match = texto.match(pattern)
      if (match) {
        const partes = match[1].split('/')
        dados.data = `${partes[2]}-${partes[1]}-${partes[0]}`
        console.log('✅ Data encontrada:', dados.data)
        break
      }
    }
    
    // ===== EXTRAIR VALOR DO PROTOCOLO =====
    // Procurar por valor próximo a "Vlr do Protocolo"
    const valorPatterns = [
      /Vlr\s+(?:do|de)?\s*Protocolo\s*:?\s*R?\$\s*([\d.,]+)/i,
      /Valor\s+(?:do|de)?\s*Protocolo\s*:?\s*R?\$\s*([\d.,]+)/i,
      /(\d{1,3}(?:\.\d{3})*,\d{2})\s+(?:Vlr|Valor)\s+(?:Glosa|do)/i,
      /(\d{1,3}(?:\.\d{3})*,\d{2})\s*\n\s*Vlr\s+Glosa/i
    ]
    
    for (const pattern of valorPatterns) {
      const match = texto.match(pattern)
      if (match) {
        dados.valor = match[1].replace(/\./g, '').replace(',', '.')
        console.log('✅ Valor protocolo encontrado:', dados.valor)
        break
      }
    }
    
    // ===== EXTRAIR VALOR GLOSA =====
    const glosaPatterns = [
      /Vlr\s+Glosa\s+(?:do|de)?\s*Protocolo\s*:?\s*R?\$\s*([\d.,-]+)/i,
      /Glosa\s+Protocolo\s*:?\s*R?\$\s*([\d.,-]+)/i,
      /Cod\.?\s*Glosa\s+Protocolo\s+[\d.,-]+\s+([\d.,-]+)/
    ]
    
    for (const pattern of glosaPatterns) {
      const match = texto.match(pattern)
      if (match && match[1] !== '-') {
        dados.valorGlosa = match[1].replace(/\./g, '').replace(',', '.')
        console.log('✅ Valor glosa encontrado:', dados.valorGlosa)
        break
      }
    }
    
    // ===== EXTRAIR CÓDIGO GLOSA =====
    const codGlosaMatch = texto.match(/Cod\.?\s*Glosa\s*Protocolo\s*:?\s*([A-Z0-9.-]+)/i)
    if (codGlosaMatch && codGlosaMatch[1] !== '-') {
      dados.codigoGlosa = codGlosaMatch[1]
      console.log('✅ Código glosa encontrado:', dados.codigoGlosa)
    }
    
    // ===== EXTRAIR REGISTRO ANS =====
    const ansMatch = texto.match(/Registro\s*ANS\s*:?\s*(\d{6})/i) ||
                    texto.match(/^(\d{6})\s+UNIMED/m)
    if (ansMatch) {
      dados.registroANS = ansMatch[1]
      console.log('✅ Registro ANS:', dados.registroANS)
    }
    
    // ===== EXTRAIR OPERADORA =====
    const operadoraMatch = texto.match(/UNIMED[^\n]*/i) ||
                          texto.match(/([A-Z\s]+COOPERATIVA[^\n]*)/i)
    if (operadoraMatch) {
      dados.operadora = operadoraMatch[0].trim()
      console.log('✅ Operadora:', dados.operadora)
    }
    
    // Se ainda não encontrou protocolo, mostrar aviso com os números encontrados
    if (!dados.protocolo) {
      const todosNumeros = texto.match(/\b\d{8,15}\b/g) || []
      console.warn('⚠️ Nenhum protocolo identificado. Números encontrados:', todosNumeros)
      
      if (todosNumeros.length > 0) {
        dados.possiveisProtocolos = todosNumeros.map(n => ({
          numero: n,
          linha: '',
          fonte: 'numero_grande'
        }))
      }
    }
    
    console.log('📊 Resultado final:', dados)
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
            
            console.log('🔍 Enviando para OCR...')
            
            if (!ocrApiKey) {
              console.error('❌ VITE_OCR_SPACE_API_KEY não configurada')
              resolve({})
              return
            }

            // Tentar com configurações otimizadas para tabelas
            const response = await fetch('https://api.ocr.space/parse/image', {
              method: 'POST',
              headers: {
                'apikey': ocrApiKey,
                'Content-Type': 'application/x-www-form-urlencoded'
              },
              body: new URLSearchParams({
                base64Image: `data:image/png;base64,${base64}`,
                language: 'por',
                isOverlayRequired: 'true',  // Mudado para true para melhor detecção de texto
                detectOrientation: 'true',
                scale: 'true',
                isTable: 'true',  // Importante para PDFs com tabelas!
                OCREngine: '2'
              })
            })
            
            const result = await response.json()
            console.log('📡 Resposta OCR:', result)
            
            if (result.ParsedResults && result.ParsedResults.length > 0) {
              const texto = result.ParsedResults[0].ParsedText
              console.log('📄 Texto extraído completo:', texto)
              
              const dados = extrairDadosProtocolo(texto)
              resolve(dados)
            } else {
              console.warn('⚠️ OCR não retornou resultados')
              resolve({})
            }
          } catch (error) {
            console.error('❌ Erro no OCR:', error)
            resolve({})
          }
        }
        reader.readAsDataURL(file)
      })
    } finally {
      setProcessing(false)
    }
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
      }
    } else {
      setProcessing(true)
      try {
        const dadosOCR = await extrairProtocoloComOCR(file)
        setOcrResult(dadosOCR)
        
        if (dadosOCR.protocolo) {
          setProtocolo(dadosOCR.protocolo)
          if (dadosOCR.data) setDataProtocolo(dadosOCR.data)
          let obs = 'Protocolo extraído via OCR.'
          if (dadosOCR.lote) obs += ` Lote: ${dadosOCR.lote}.`
          if (dadosOCR.valor) obs += ` Valor: R$ ${parseFloat(dadosOCR.valor).toFixed(2)}.`
          setObservacao(obs)
          
          setXmlPreview({
            tipo: 'OCR_EXTRAIDO',
            numeroProtocolo: dadosOCR.protocolo,
            numeroLote: dadosOCR.lote,
            dataEnvio: dadosOCR.data,
            valorTotal: parseFloat(dadosOCR.valor) || 0,
            valorGlosa: dadosOCR.valorGlosa,
            codigoGlosa: dadosOCR.codigoGlosa,
            registroANS: dadosOCR.registroANS,
            operadora: dadosOCR.operadora,
            guias: []
          })
          setShowPreview(true)
        } else {
          alert('Nenhum protocolo identificado. Preencha manualmente.')
        }
      } catch (error) {
        console.error('Erro no OCR:', error)
      } finally {
        setProcessing(false)
      }
    }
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
        codigo_glosa: xmlPreview?.codigoGlosa || null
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
      <div className="bg-white border-b px-4 py-3">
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
            <div className="bg-white rounded-lg border p-4 mb-4">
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

            <div className="bg-white rounded-lg border p-4 mb-4">
              <h3 className="font-medium text-sm mb-3 flex items-center gap-2">
                <Scan className="w-4 h-4 text-blue-600" />
                Anexar Comprovante (com OCR)
              </h3>
              
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                {processing ? (
                  <div className="py-4">
                    <Loader className="w-10 h-10 text-blue-600 animate-spin mx-auto mb-3" />
                    <p className="text-sm text-gray-600">Processando OCR...</p>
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
                        onClick={() => { setArquivo(null); setXmlPreview(null); setOcrResult(null) }}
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
                      className={`inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm ${somenteVisualizacao ? 'opacity-50 pointer-events-none' : 'cursor-pointer hover:bg-blue-700'}`}
                    >
                      <Scan className="w-4 h-4" />
                      Selecionar e Extrair Protocolo
                    </label>
                  </>
                )}
              </div>
            </div>

            <form onSubmit={handleSubmit} className="bg-white rounded-lg border p-4">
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
                        className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm disabled:bg-gray-100"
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
                        className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm disabled:bg-gray-100"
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
                    className="w-full px-3 py-2 border rounded-lg text-sm disabled:bg-gray-100"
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
                    rows={2}
                    value={observacao}
                    onChange={(e) => setObservacao(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-sm resize-none disabled:bg-gray-100"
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
                <Link to="/conciliacao" className="px-4 py-2 border rounded-lg hover:bg-gray-50 text-sm">
                  Cancelar
                </Link>
                {somenteVisualizacao ? (
                  <button
                    type="button"
                    onClick={() => setEditando(true)}
                    className="px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm"
                  >
                    Editar
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 text-sm flex items-center gap-2"
                  >
                    <Save className="w-4 h-4" />
                    {saving ? 'Salvando...' : 'Salvar Protocolo'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>

        <div className="lg:col-span-1 bg-gray-50">
          <div className="p-4">
            {xmlPreview ? (
              <div className="bg-white rounded-lg border p-4">
                <h3 className="font-medium text-sm mb-3 flex items-center gap-2 text-blue-700">
                  <Eye className="w-4 h-4" />
                  Dados Extraídos
                </h3>
                
                <div className="space-y-2">
                  {xmlPreview.numeroProtocolo && (
                    <div className="bg-green-50 p-3 rounded-lg">
                      <p className="text-xs text-gray-500">Protocolo</p>
                      <p className="font-medium text-green-700">{xmlPreview.numeroProtocolo}</p>
                    </div>
                  )}
                  
                  {xmlPreview.numeroLote && (
                    <div className="bg-gray-50 p-3 rounded-lg">
                      <p className="text-xs text-gray-500">Lote / Demonstrativo</p>
                      <p className="font-medium">{xmlPreview.numeroLote}</p>
                    </div>
                  )}
                  
                  {xmlPreview.dataEnvio && (
                    <div className="bg-gray-50 p-3 rounded-lg">
                      <p className="text-xs text-gray-500">Data</p>
                      <p className="font-medium">{xmlPreview.dataEnvio}</p>
                    </div>
                  )}
                  
                  {xmlPreview.valorTotal > 0 && (
                    <div className="bg-gray-50 p-3 rounded-lg">
                      <p className="text-xs text-gray-500">Valor Protocolo</p>
                      <p className="font-bold text-blue-600">R$ {parseFloat(xmlPreview.valorTotal).toLocaleString('pt-BR')}</p>
                    </div>
                  )}
                  
                  {xmlPreview.valorGlosa && (
                    <div className="bg-red-50 p-3 rounded-lg">
                      <p className="text-xs text-gray-500">Valor Glosa</p>
                      <p className="font-bold text-red-600">R$ {parseFloat(xmlPreview.valorGlosa).toLocaleString('pt-BR')}</p>
                    </div>
                  )}
                </div>
                
                <button
                  onClick={handleUsarDadosPreview}
                  className="mt-4 w-full px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm"
                >
                  Usar Dados Extraídos
                </button>
              </div>
            ) : (
              <div className="bg-white rounded-lg border p-6 text-center">
                <Scan className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                <p className="text-sm text-gray-500">
                  Faça upload de um arquivo para extrair o protocolo
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal de Preview */}
      {showPreview && xmlPreview && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full max-h-[80vh] overflow-hidden mx-4">
            <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50">
              <h3 className="font-bold text-gray-900">
                {xmlPreview.possiveisProtocolos?.length > 0 ? 'Selecione o Protocolo' : 'Dados Extraídos'}
              </h3>
              <button onClick={() => setShowPreview(false)} className="p-1.5 hover:bg-white/50 rounded">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-4 overflow-y-auto">
              {xmlPreview.possiveisProtocolos?.length > 0 ? (
                <div className="space-y-3">
                  <p className="text-sm text-gray-600 mb-2">
                    Foram encontrados os seguintes números. Selecione o protocolo correto:
                  </p>
                  {xmlPreview.possiveisProtocolos.map((prot, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        setProtocolo(prot.numero)
                        setShowPreview(false)
                      }}
                      className="w-full p-3 border rounded-lg text-left hover:bg-blue-50 transition"
                    >
                      <p className="font-medium text-lg text-blue-700">{prot.numero}</p>
                      <p className="text-xs text-gray-500">Clique para usar este número</p>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Campos extraídos normais */}
                  {xmlPreview.numeroProtocolo && (
                    <div className="bg-green-50 p-3 rounded-lg">
                      <p className="text-xs text-gray-500">Nº do Protocolo</p>
                      <p className="font-bold text-green-700 text-lg">{xmlPreview.numeroProtocolo}</p>
                    </div>
                  )}
                  
                  {xmlPreview.numeroLote && (
                    <div className="bg-gray-50 p-3 rounded-lg">
                      <p className="text-xs text-gray-500">Nº do Demonstrativo / Lote</p>
                      <p className="font-medium">{xmlPreview.numeroLote}</p>
                    </div>
                  )}
                  
                  {xmlPreview.dataEnvio && (
                    <div className="bg-gray-50 p-3 rounded-lg">
                      <p className="text-xs text-gray-500">Data de Emissão</p>
                      <p className="font-medium">{xmlPreview.dataEnvio}</p>
                    </div>
                  )}
                  
                  {xmlPreview.valorTotal > 0 && (
                    <div className="bg-blue-50 p-3 rounded-lg">
                      <p className="text-xs text-gray-500">Valor do Protocolo</p>
                      <p className="font-bold text-blue-600">R$ {parseFloat(xmlPreview.valorTotal).toLocaleString('pt-BR')}</p>
                    </div>
                  )}
                  
                  {xmlPreview.valorGlosa && (
                    <div className="bg-red-50 p-3 rounded-lg">
                      <p className="text-xs text-gray-500">Valor Glosa</p>
                      <p className="font-bold text-red-600">R$ {parseFloat(xmlPreview.valorGlosa).toLocaleString('pt-BR')}</p>
                    </div>
                  )}
                  
                  {xmlPreview.codigoGlosa && (
                    <div className="bg-yellow-50 p-3 rounded-lg">
                      <p className="text-xs text-gray-500">Código Glosa</p>
                      <p className="font-medium">{xmlPreview.codigoGlosa}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
            
            <div className="p-4 border-t bg-gray-50 flex justify-end gap-2">
              <button onClick={() => setShowPreview(false)} className="px-4 py-2 border rounded-lg hover:bg-white text-sm">
                Fechar
              </button>
              {xmlPreview.possiveisProtocolos?.length === 0 && xmlPreview.numeroProtocolo && (
                <button onClick={handleUsarDadosPreview} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm">
                  Usar Dados
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
