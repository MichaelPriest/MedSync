import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import * as pdfjsLib from 'pdfjs-dist'
import * as Tesseract from 'tesseract.js'
import { 
  Save, Upload, X, FileText, Loader, CheckCircle, AlertCircle,
  Eye, File, Image, Scan, Calendar, DollarSign,
  Building2, CreditCard, Hash, ArrowLeft, Receipt, Clock,
  Sparkles, Fingerprint, ClipboardList, List, CheckSquare,
  Square, Layers, ChevronRight, Edit
} from 'lucide-react'

// Configurar worker do PDF.js
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString()

console.log('📚 PDF.js versão:', pdfjsLib.version)
console.log('🔍 Tesseract.js versão:', Tesseract.version)

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function UploadNotaFiscal() {
  const { id } = useParams()
  const navigate = useNavigate()
  const fileInputRef = useRef(null)
  
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [ocrProgress, setOcrProgress] = useState(0)
  const [ocrStatus, setOcrStatus] = useState('')
  const [conciliacao, setConciliacao] = useState(null)
  const [previewData, setPreviewData] = useState(null)
  const [showPreview, setShowPreview] = useState(false)
  const [modoSelecao, setModoSelecao] = useState(false)
  const [extractedFields, setExtractedFields] = useState({})
  
  // Estado para seleção de conciliações
  const [modoSelecaoConciliacoes, setModoSelecaoConciliacoes] = useState(false)
  const [conciliacoesDisponiveis, setConciliacoesDisponiveis] = useState([])
  const [conciliacoesSelecionadas, setConciliacoesSelecionadas] = useState([])
  const [loadingConciliacoes, setLoadingConciliacoes] = useState(false)
  const [totalValorSelecionado, setTotalValorSelecionado] = useState(0)
  const [carregouConciliacoes, setCarregouConciliacoes] = useState(false)
  
  const [formData, setFormData] = useState({
    nota_fiscal: '',
    codigo_verificacao: '',
    data_emissao: '',
    hora_emissao: '',
    valor_total: '',
    cnpj_emitente: '',
    nome_emitente: '',
    inscricao_municipal_emitente: '',
    cnpj_intermediario: '',
    nome_intermediario: '',
    iss_valor: '',
    inss_valor: '',
    irrf_valor: '',
    csll_valor: '',
    cofins_valor: '',
    pis_valor: '',
    protocolo: '',
    lote: '',
    vencimento: '',
    discriminacao: '',
    arquivo: null,
    conciliacoes_ids: []
  })

  // Carregar conciliação inicial
  useEffect(() => {
    carregarConciliacao()
  }, [id])

  // Carregar conciliações disponíveis APENAS quando conciliacao estiver carregado e ainda não carregou
  useEffect(() => {
    if (conciliacao?.tenant_id && !carregouConciliacoes) {
      carregarConciliacoesDisponiveis()
    }
  }, [conciliacao, carregouConciliacoes])

  const carregarConciliacao = async () => {
    try {
      setLoading(true)
      const { data: conc, error: concError } = await supabase
        .from('conciliacoes')
        .select('*')
        .eq('id', id)
        .single()
      
      if (concError) throw concError
      
      let unidade = { nome: '', cnpj: '', cidade: '', uf: '' }
      if (conc.unidade_id) {
        const { data: uni } = await supabase
          .from('unidades')
          .select('id, nome, cnpj, cidade, uf')
          .eq('id', conc.unidade_id)
          .single()
        if (uni) unidade = uni
      }
      
      let convenio = { nome: '', cnpj: '' }
      if (conc.convenio_id) {
        const { data: conv } = await supabase
          .from('convenios')
          .select('id, nome, cnpj')
          .eq('id', conc.convenio_id)
          .single()
        if (conv) convenio = conv
      }
      
      setConciliacao({ ...conc, unidades: unidade, convenios: convenio })
      
      const hoje = new Date().toISOString().split('T')[0]
      setFormData(prev => ({
        ...prev,
        data_emissao: hoje,
        nome_intermediario: convenio?.nome || '',
        cnpj_intermediario: convenio?.cnpj || ''
      }))
      
    } catch (error) {
      console.error('Erro ao carregar:', error)
    } finally {
      setLoading(false)
    }
  }

  // Carregar conciliações disponíveis do MESMO CONVÊNIO
  const carregarConciliacoesDisponiveis = async () => {
    if (!conciliacao?.tenant_id || !conciliacao?.convenio_id) {
      console.log('Aguardando conciliacao carregar ou convênio não identificado...')
      return
    }
    
    setLoadingConciliacoes(true)
    try {
      console.log('Buscando conciliações do mesmo convênio:', conciliacao.convenio_id)
      
      const { data, error } = await supabase
        .from('conciliacoes')
        .select(`
          id,
          numero_lote,
          valor_cobrado,
          data_competencia,
          status,
          metadata,
          unidades (id, nome),
          convenios (id, nome)
        `)
        .eq('tenant_id', conciliacao.tenant_id)
        .eq('convenio_id', conciliacao.convenio_id) // Filtrar pelo mesmo convênio
        .neq('id', id)
        .in('status', ['processada', 'conciliada', 'pendente'])
        .order('data_competencia', { ascending: false })
      
      if (error) throw error
      
      console.log(`Total de conciliações do mesmo convênio: ${data?.length || 0}`)
      
      // Filtrar conciliações que NÃO têm nota fiscal associada
      const semNota = (data || []).filter(conc => {
        const notaFiscal = conc.metadata?.nota_fiscal
        if (!notaFiscal) return true
        
        const temNumero = notaFiscal.numero && 
                         notaFiscal.numero.toString().trim() !== '' &&
                         notaFiscal.numero !== '0'
        
        const temUrl = notaFiscal.url_arquivo && 
                      notaFiscal.url_arquivo.toString().trim() !== ''
        
        const temNota = temNumero || temUrl
        
        if (temNota) {
          console.log(`Conciliação ${conc.numero_lote} já tem nota: ${notaFiscal.numero}`)
        }
        
        return !temNota
      })
      
      console.log(`Conciliações sem nota fiscal do mesmo convênio: ${semNota.length}`)
      setConciliacoesDisponiveis(semNota)
      setCarregouConciliacoes(true)
      
    } catch (error) {
      console.error('Erro ao carregar conciliações:', error)
    } finally {
      setLoadingConciliacoes(false)
    }
  }

  const abrirSelecaoConciliacoes = () => {
    setModoSelecaoConciliacoes(true)
  }

  const toggleConciliacao = (conc) => {
    const isSelected = conciliacoesSelecionadas.some(c => c.id === conc.id)
    
    if (isSelected) {
      const novasSelecionadas = conciliacoesSelecionadas.filter(c => c.id !== conc.id)
      setConciliacoesSelecionadas(novasSelecionadas)
      const novoTotal = novasSelecionadas.reduce((sum, c) => sum + (c.valor_cobrado || 0), 0)
      setTotalValorSelecionado(novoTotal)
    } else {
      const novasSelecionadas = [...conciliacoesSelecionadas, conc]
      setConciliacoesSelecionadas(novasSelecionadas)
      const novoTotal = novasSelecionadas.reduce((sum, c) => sum + (c.valor_cobrado || 0), 0)
      setTotalValorSelecionado(novoTotal)
    }
  }

  const confirmarSelecaoConciliacoes = () => {
    const conciliacoesIds = conciliacoesSelecionadas.map(c => c.id)
    setFormData(prev => ({
      ...prev,
      conciliacoes_ids: conciliacoesIds
    }))
    
    const total = conciliacoesSelecionadas.reduce((sum, c) => sum + (c.valor_cobrado || 0), 0)
    if (total > 0 && !formData.valor_total) {
      setFormData(prev => ({ ...prev, valor_total: total.toString() }))
    }
    
    setModoSelecaoConciliacoes(false)
  }

  // =============================================
  // EXTRAIR DADOS DA NFS-e COM TESSERACT.JS
  // =============================================
  const extrairDadosNFS_e = (texto) => {
    console.log('📄 Processando texto OCR...')
    console.log('Texto (primeiros 1000 chars):', texto?.substring(0, 1000))
    
    if (!texto || texto.length < 50) {
      console.warn('Texto muito curto ou vazio')
      return {}
    }
    
    const dados = {}
    
    // Número da Nota Fiscal
    const nfPatterns = [
      /N[uú]mero da Nota[^\d]*(\d{6,15})/i,
      /NFS-e[^\d]*(\d{6,15})/i,
      /Nota Fiscal[^\d]*(\d{6,15})/i,
      /N[º°][.\s]*(\d{6,15})/i,
      /(\d{6,10})(?=\s+(?:R\$|Valor|Data))/i
    ]
    
    for (const pattern of nfPatterns) {
      const match = texto.match(pattern)
      if (match) {
        dados.nota_fiscal = match[1].replace(/^0+/, '')
        break
      }
    }
    
    // Código de Verificação
    const cvPatterns = [
      /C[oó]digo de Verifica[cç][aã]o[:\s]*([A-Z0-9]{4}[-]?[A-Z0-9]{4})/i,
      /C[oó]digo Verifica[cç][aã]o[:\s]*([A-Z0-9]{4}[-]?[A-Z0-9]{4})/i,
      /Verifica[cç][aã]o[:\s]*([A-Z0-9]{4}[-]?[A-Z0-9]{4})/i,
      /C[oó]digo\s+de\s+Autentica[cç][aã]o[:\s]*([A-Z0-9]{4}[-]?[A-Z0-9]{4})/i,
      /Autentica[cç][aã]o[:\s]*([A-Z0-9]{4}[-]?[A-Z0-9]{4})/i,
      /([A-Z0-9]{4})-([A-Z0-9]{4})(?=\s+(?:R\$|Valor|Data|Emissão))/i
    ]
    
    for (const pattern of cvPatterns) {
      const match = texto.match(pattern)
      if (match) {
        let codigo = match[1]
        if (match[2]) {
          codigo = `${match[1]}-${match[2]}`
        }
        dados.codigo_verificacao = codigo.toUpperCase()
        break
      }
    }
    
    // Data e Hora
    const dataHoraMatch = texto.match(/(\d{2}\/\d{2}\/\d{4})\s+(\d{2}:\d{2}:\d{2})/)
    if (dataHoraMatch) {
      const partes = dataHoraMatch[1].split('/')
      dados.data_emissao = `${partes[2]}-${partes[1]}-${partes[0]}`
      dados.hora_emissao = dataHoraMatch[2]
    } else {
      const dataMatch = texto.match(/(\d{2}\/\d{2}\/\d{4})/)
      if (dataMatch) {
        const partes = dataMatch[1].split('/')
        dados.data_emissao = `${partes[2]}-${partes[1]}-${partes[0]}`
      }
    }
    
    // Valor Total
    const valorPatterns = [
      /VALOR TOTAL[^\d]*R?\$\s*([\d.,]+)/i,
      /VALOR\s+DA\s+NOTA[^\d]*R?\$\s*([\d.,]+)/i,
      /R?\$\s*(\d{1,3}(?:\.\d{3})*,\d{2})/,
      /Total[^\d]*R?\$\s*([\d.,]+)/i,
      /Total\s+da\s+Nota[^\d]*R?\$\s*([\d.,]+)/i
    ]
    
    for (const pattern of valorPatterns) {
      const match = texto.match(pattern)
      if (match) {
        let valor = match[1].replace(/\./g, '').replace(',', '.')
        if (!isNaN(parseFloat(valor))) {
          dados.valor_total = parseFloat(valor).toFixed(2)
          break
        }
      }
    }
    
    // CNPJ do Prestador/Emitente
    const cnpjPatterns = [
      /PRESTADOR DE SERVI[ÇC]OS[\s\S]*?(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})/i,
      /PRESTADOR[\s\S]*?CNPJ[:\s]*(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})/i,
      /Emitente[\s\S]*?(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})/i,
      /CNPJ do Prestador[:\s]*(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})/i
    ]
    
    for (const pattern of cnpjPatterns) {
      const match = texto.match(pattern)
      if (match) {
        dados.cnpj_emitente = match[1]
        break
      }
    }
    
    // Nome do Prestador/Emitente
    const nomePatterns = [
      /PRESTADOR DE SERVI[ÇC]OS[\s\S]*?Nome\/Raz[aã]o Social[:\s]*([^\n]{5,100})/i,
      /PRESTADOR[\s\S]*?Nome[:\s]*([^\n]{5,100})/i,
      /Emitente[:\s]*([^\n]{5,100})/i,
      /Raz[aã]o Social[:\s]*([^\n]{5,100})/i
    ]
    
    for (const pattern of nomePatterns) {
      const match = texto.match(pattern)
      if (match) {
        dados.nome_emitente = match[1].trim()
        break
      }
    }
    
    // CNPJ do Intermediário/Tomador
    const cnpjInterPatterns = [
      /INTERMEDI[ÁA]RIO[\s\S]*?(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})/i,
      /TOMADOR[\s\S]*?(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})/i,
      /TOMADOR\s+DO\s+SERVI[ÇC]O[\s\S]*?(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})/i,
      /ADQUIRENTE[\s\S]*?(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})/i,
      /CNPJ do Tomador[:\s]*(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})/i,
      /CNPJ\s+do\s+Intermedi[áa]rio[:\s]*(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})/i,
      /CNPJ[:\s]*(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})(?=\s+(?:Nome|Razão|Tomador))/i
    ]
    
    for (const pattern of cnpjInterPatterns) {
      const match = texto.match(pattern)
      if (match) {
        dados.cnpj_intermediario = match[1]
        break
      }
    }
    
    // Nome do Intermediário/Tomador
    const nomeInterPatterns = [
      /INTERMEDI[ÁA]RIO[\s\S]*?Nome\/Raz[aã]o Social[:\s]*([^\n]{5,100})/i,
      /TOMADOR[\s\S]*?Nome\/Raz[aã]o Social[:\s]*([^\n]{5,100})/i,
      /TOMADOR[\s\S]*?Nome[:\s]*([^\n]{5,100})/i,
      /Nome\s+do\s+Tomador[:\s]*([^\n]{5,100})/i
    ]
    
    for (const pattern of nomeInterPatterns) {
      const match = texto.match(pattern)
      if (match) {
        dados.nome_intermediario = match[1].trim()
        break
      }
    }
    
    // Inscrição Municipal
    const inscMatch = texto.match(/Inscri[cç][aã]o Municipal[:\s]*([\d.-]+)/i)
    if (inscMatch) dados.inscricao_municipal_emitente = inscMatch[1]
    
    // Protocolo
    const protPatterns = [
      /PROTOCOLO\s*(?:DE\s+AUTORIZA[ÇC][ÃA]O)?[:\s]*(\d{10,15})/i,
      /PROTOCOLO[:\s]*(\d{10,15})/i,
      /N[º°]\s+PROTOCOLO[:\s]*(\d{10,15})/i,
      /Protocolo[:\s]*(\d{10,15})/i
    ]
    
    for (const pattern of protPatterns) {
      const match = texto.match(pattern)
      if (match) {
        dados.protocolo = match[1]
        break
      }
    }
    
    // Lote
    const loteMatch = texto.match(/LOTE\s*(?:DE\s+PROCESSAMENTO)?[:\s]*(\d+)/i)
    if (loteMatch) dados.lote = loteMatch[1]
    
    // Vencimento
    const vencMatch = texto.match(/VENCIMENTO[:\s]*(\d{2}\/\d{2}\/\d{4})/i)
    if (vencMatch) {
      const partes = vencMatch[1].split('/')
      dados.vencimento = `${partes[2]}-${partes[1]}-${partes[0]}`
    }
    
    // Tributos
    const issMatch = texto.match(/ISS\s*(?:QN)?\s*\(R\$\)\s*([\d.,]+)/i)
    if (issMatch) dados.iss_valor = issMatch[1].replace(/\./g, '').replace(',', '.')
    
    const inssMatch = texto.match(/INSS\s*\(R\$\)\s*([\d.,]+)/i)
    if (inssMatch) dados.inss_valor = inssMatch[1].replace(/\./g, '').replace(',', '.')
    
    const irrfMatch = texto.match(/IRRF\s*\(R\$\)\s*([\d.,]+)/i)
    if (irrfMatch) dados.irrf_valor = irrfMatch[1].replace(/\./g, '').replace(',', '.')
    
    const csllMatch = texto.match(/CSLL\s*\(R\$\)\s*([\d.,]+)/i)
    if (csllMatch) dados.csll_valor = csllMatch[1].replace(/\./g, '').replace(',', '.')
    
    const cofinsMatch = texto.match(/COFINS\s*\(R\$\)\s*([\d.,]+)/i)
    if (cofinsMatch) dados.cofins_valor = cofinsMatch[1].replace(/\./g, '').replace(',', '.')
    
    const pisMatch = texto.match(/PIS\/PASEP\s*\(R\$\)\s*([\d.,]+)/i)
    if (pisMatch) dados.pis_valor = pisMatch[1].replace(/\./g, '').replace(',', '.')
    
    // Discriminação dos Serviços
    const discrimMatch = texto.match(/DISCRIMINA[ÇC][ÃA]O DE SERVI[ÇC]OS([\s\S]*?)(?=VALOR TOTAL|VALOR:|TOTAL|$)/i)
    if (discrimMatch) {
      dados.discriminacao = discrimMatch[1].trim().substring(0, 500)
    }
    
    console.log('✅ Dados extraídos da NFS-e:', dados)
    return dados
  }

  // =============================================
  // PROCESSAR PDF COM PDF.JS + TESSERACT
  // =============================================
  const processarPDF = async (file) => {
    return new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = async (e) => {
        try {
          console.log('📄 Processando PDF...')
          const pdfData = new Uint8Array(e.target.result)
          const pdf = await pdfjsLib.getDocument({ data: pdfData }).promise
          
          let textoCompleto = ''
          const paginasParaProcessar = Math.min(pdf.numPages, 3)
          
          for (let i = 1; i <= paginasParaProcessar; i++) {
            console.log(`📄 Processando página ${i}/${paginasParaProcessar}`)
            const page = await pdf.getPage(i)
            const viewport = page.getViewport({ scale: 2.0 })
            const canvas = document.createElement('canvas')
            const context = canvas.getContext('2d')
            canvas.height = viewport.height
            canvas.width = viewport.width
            
            await page.render({ canvasContext: context, viewport: viewport }).promise
            
            const base64 = canvas.toDataURL('image/png').split(',')[1]
            const imagemBlob = await fetch(`data:image/png;base64,${base64}`).then(res => res.blob())
            
            const result = await Tesseract.recognize(
              imagemBlob,
              'por',
              {
                logger: (m) => {
                  if (m.status === 'recognizing text') {
                    const progress = Math.round((m.progress + (i-1)) / paginasParaProcessar * 100)
                    setOcrProgress(progress)
                    setOcrStatus(`Processando página ${i}/${paginasParaProcessar}: ${progress}%`)
                  }
                }
              }
            )
            
            textoCompleto += result.data.text + '\n'
          }
          
          const dadosExtraidos = extrairDadosNFS_e(textoCompleto)
          resolve(dadosExtraidos)
        } catch (error) {
          console.error('Erro no processamento do PDF:', error)
          resolve(extrairDadosFallback(file))
        }
      }
      reader.readAsArrayBuffer(file)
    })
  }

  // =============================================
  // PROCESSAR IMAGEM COM TESSERACT.JS
  // =============================================
  const processarImagem = async (file) => {
    return new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = async () => {
        try {
          console.log('🖼️ Processando imagem com Tesseract.js...')
          
          const result = await Tesseract.recognize(
            file,
            'por',
            {
              logger: (m) => {
                if (m.status === 'recognizing text') {
                  const progress = Math.round(m.progress * 100)
                  setOcrProgress(progress)
                  setOcrStatus(`Reconhecendo texto: ${progress}%`)
                } else if (m.status === 'loading language') {
                  setOcrStatus('Carregando dicionário português...')
                }
              },
              tessedit_pageseg_mode: 6,
              tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,/-$R '
            }
          )
          
          const textoExtraido = result.data.text
          console.log('📄 Texto OCR extraído:', textoExtraido.substring(0, 500))
          
          const dadosExtraidos = extrairDadosNFS_e(textoExtraido)
          resolve(dadosExtraidos)
        } catch (error) {
          console.error('Erro no OCR da imagem:', error)
          resolve(extrairDadosFallback(file))
        }
      }
      reader.readAsDataURL(file)
    })
  }

  // =============================================
  // FALLBACK QUANDO OCR FALHA
  // =============================================
  const extrairDadosFallback = (file) => {
    console.log('⚠️ Usando fallback para extração')
    const nomeSemExtensao = file.name.replace(/\.(pdf|jpg|jpeg|png)$/i, '')
    const dados = {
      nota_fiscal: '',
      data_emissao: new Date().toISOString().split('T')[0]
    }
    
    const nfNoNome = nomeSemExtensao.match(/(\d{6,10})/)
    if (nfNoNome) dados.nota_fiscal = nfNoNome[1]
    
    return dados
  }

  // =============================================
  // HANDLE FILE CHANGE
  // =============================================
  const handleFileChange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    
    setFormData({...formData, arquivo: file})
    setProcessing(true)
    setOcrProgress(0)
    setOcrStatus('Inicializando OCR...')
    
    try {
      let dadosExtraidos
      
      if (file.type === 'application/pdf') {
        dadosExtraidos = await processarPDF(file)
      } else {
        dadosExtraidos = await processarImagem(file)
      }
      
      setExtractedFields(dadosExtraidos)
      
      const temDados = Object.keys(dadosExtraidos).length > 0 && 
                      (dadosExtraidos.nota_fiscal || dadosExtraidos.valor_total)
      
      if (temDados) {
        setFormData(prev => ({
          ...prev,
          nota_fiscal: dadosExtraidos.nota_fiscal || prev.nota_fiscal,
          codigo_verificacao: dadosExtraidos.codigo_verificacao || prev.codigo_verificacao,
          data_emissao: dadosExtraidos.data_emissao || prev.data_emissao,
          hora_emissao: dadosExtraidos.hora_emissao || prev.hora_emissao,
          valor_total: dadosExtraidos.valor_total || prev.valor_total,
          cnpj_emitente: dadosExtraidos.cnpj_emitente || prev.cnpj_emitente,
          nome_emitente: dadosExtraidos.nome_emitente || prev.nome_emitente,
          inscricao_municipal_emitente: dadosExtraidos.inscricao_municipal_emitente || prev.inscricao_municipal_emitente,
          cnpj_intermediario: dadosExtraidos.cnpj_intermediario || prev.cnpj_intermediario,
          nome_intermediario: dadosExtraidos.nome_intermediario || prev.nome_intermediario,
          iss_valor: dadosExtraidos.iss_valor || prev.iss_valor,
          inss_valor: dadosExtraidos.inss_valor || prev.inss_valor,
          irrf_valor: dadosExtraidos.irrf_valor || prev.irrf_valor,
          csll_valor: dadosExtraidos.csll_valor || prev.csll_valor,
          cofins_valor: dadosExtraidos.cofins_valor || prev.cofins_valor,
          pis_valor: dadosExtraidos.pis_valor || prev.pis_valor,
          protocolo: dadosExtraidos.protocolo || prev.protocolo,
          lote: dadosExtraidos.lote || prev.lote,
          vencimento: dadosExtraidos.vencimento || prev.vencimento,
          discriminacao: dadosExtraidos.discriminacao || prev.discriminacao
        }))
        
        setPreviewData(dadosExtraidos)
        
        const camposEncontrados = Object.keys(dadosExtraidos).filter(k => dadosExtraidos[k] && k !== 'discriminacao').length
        if (camposEncontrados > 1) {
          setModoSelecao(true)
        } else {
          setShowPreview(true)
        }
      } else {
        alert('Nenhum dado relevante foi encontrado no arquivo. Verifique se a imagem está legível.')
      }
    } catch (error) {
      console.error('Erro no processamento:', error)
      alert('Erro ao processar o arquivo: ' + error.message)
    } finally {
      setProcessing(false)
      setOcrProgress(0)
      setTimeout(() => setOcrStatus(''), 2000)
    }
  }

  const aplicarCamposSelecionados = (selecao) => {
    setFormData(prev => ({
      ...prev,
      ...selecao
    }))
    setModoSelecao(false)
    setShowPreview(true)
  }

  // =============================================
  // HANDLE SUBMIT - ATUALIZAR TODAS AS CONCILIAÇÕES SELECIONADAS
  // =============================================
  const handleSubmit = async (e) => {
    e.preventDefault()
    
    if (!formData.nota_fiscal) {
      alert('Informe o número da nota fiscal')
      return
    }
    
    setSaving(true)
    
    try {
      let arquivoUrl = null
      let anexoId = null
      
      // Upload do arquivo (apenas uma vez)
      if (formData.arquivo) {
        console.log('📤 Enviando arquivo para storage...')
        
        const fileExt = formData.arquivo.name.split('.').pop()
        const fileName = `${conciliacao.tenant_id}/notas_fiscais/${Date.now()}_${formData.nota_fiscal}.${fileExt}`
        
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('anexos')
          .upload(fileName, formData.arquivo, {
            cacheControl: '3600',
            upsert: false
          })
        
        if (uploadError) {
          console.error('Erro no upload:', uploadError)
          throw uploadError
        }
        
        console.log('✅ Upload concluído:', uploadData)
        
        const { data: { publicUrl } } = supabase.storage
          .from('anexos')
          .getPublicUrl(fileName)
        
        arquivoUrl = publicUrl
        
        // Registrar anexo (apenas uma vez)
        const { data: anexoData, error: anexoError } = await supabase
          .from('anexos')
          .insert({
            tenant_id: conciliacao.tenant_id,
            conciliacao_id: id,
            categoria: 'nota_fiscal',
            nome: formData.arquivo.name,
            descricao: `Nota Fiscal: ${formData.nota_fiscal}`,
            url: publicUrl,
            tipo: formData.arquivo.type,
            tamanho: formData.arquivo.size
          })
          .select()
          .single()
        
        if (anexoError) throw anexoError
        anexoId = anexoData.id
      }
      
      const notaFiscalData = {
        numero: formData.nota_fiscal,
        codigo_verificacao: formData.codigo_verificacao || null,
        data_emissao: formData.data_emissao || null,
        hora_emissao: formData.hora_emissao || null,
        valor_total: formData.valor_total ? parseFloat(formData.valor_total) : null,
        emitente: {
          cnpj: formData.cnpj_emitente || null,
          nome: formData.nome_emitente || null,
          inscricao_municipal: formData.inscricao_municipal_emitente || null
        },
        intermediario: {
          cnpj: formData.cnpj_intermediario || null,
          nome: formData.nome_intermediario || null
        },
        tributos: {
          iss: formData.iss_valor ? parseFloat(formData.iss_valor) : null,
          inss: formData.inss_valor ? parseFloat(formData.inss_valor) : null,
          irrf: formData.irrf_valor ? parseFloat(formData.irrf_valor) : null,
          csll: formData.csll_valor ? parseFloat(formData.csll_valor) : null,
          cofins: formData.cofins_valor ? parseFloat(formData.cofins_valor) : null,
          pis: formData.pis_valor ? parseFloat(formData.pis_valor) : null
        },
        protocolo: formData.protocolo || null,
        lote: formData.lote || null,
        vencimento: formData.vencimento || null,
        discriminacao: formData.discriminacao || null,
        url_arquivo: arquivoUrl,
        anexo_id: anexoId,
        data_upload: new Date().toISOString()
      }
      
      let conciliacoesAtualizadas = 0
      const todasConciliacoesIds = [id, ...formData.conciliacoes_ids]
      
      for (const concId of todasConciliacoesIds) {
        // Buscar metadata atual da conciliação
        const { data: concData, error: fetchError } = await supabase
          .from('conciliacoes')
          .select('metadata')
          .eq('id', concId)
          .single()
        
        if (fetchError) {
          console.error(`Erro ao buscar conciliação ${concId}:`, fetchError)
          continue
        }
        
        const metadata = concData?.metadata || {}
        metadata.nota_fiscal = notaFiscalData
        
        const { error: updateError } = await supabase
          .from('conciliacoes')
          .update({ 
            metadata: metadata,
            updated_at: new Date()
          })
          .eq('id', concId)
        
        if (updateError) {
          console.error(`Erro ao atualizar conciliação ${concId}:`, updateError)
        } else {
          conciliacoesAtualizadas++
          
          // Se tiver anexo, associar à conciliação
          if (anexoId) {
            await supabase
              .from('anexos')
              .update({ conciliacao_id: concId })
              .eq('id', anexoId)
          }
        }
      }
      
      alert(`Nota fiscal ${formData.nota_fiscal} salva com sucesso!\n${conciliacoesAtualizadas} conciliação(ões) atualizada(s).`)
      navigate('/conciliacao')
      
    } catch (error) {
      console.error('❌ Erro ao salvar:', error)
      alert('Erro ao salvar nota fiscal: ' + error.message)
    } finally {
      setSaving(false)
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
      <div className="bg-white border-b px-4 py-3 flex items-center gap-3 sticky top-0 z-10">
        <Link to="/conciliacao" className="p-1.5 hover:bg-gray-100 rounded-lg">
          <ArrowLeft className="w-5 h-5 text-gray-600" />
        </Link>
        <div>
          <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <Receipt className="w-5 h-5 text-blue-600" />
            Adicionar Nota Fiscal
          </h1>
          <p className="text-sm text-gray-600">Conciliação: {conciliacao?.numero_lote}</p>
          <p className="text-xs text-gray-500">Convênio: {conciliacao?.convenios?.nome}</p>
        </div>
      </div>

      <div className="p-4 max-w-3xl mx-auto">
        {/* Upload com OCR Gratuito */}
        <div className="bg-white rounded-lg border p-4 mb-4">
          <h3 className="font-medium text-sm mb-3 flex items-center gap-2">
            <Scan className="w-4 h-4 text-blue-600" />
            Upload da NFS-e (OCR Gratuito com Tesseract.js)
          </h3>
          
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
            {processing ? (
              <div className="py-4">
                <Loader className="w-10 h-10 text-blue-600 animate-spin mx-auto mb-3" />
                <p className="text-sm text-gray-600 font-medium">{ocrStatus || 'Processando OCR...'}</p>
                {ocrProgress > 0 && (
                  <div className="mt-3">
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div 
                        className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${ocrProgress}%` }}
                      ></div>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">{ocrProgress}% concluído</p>
                  </div>
                )}
              </div>
            ) : formData.arquivo ? (
              <div>
                <div className="flex items-center justify-center gap-2 mb-3">
                  {formData.arquivo.type?.includes('pdf') ? (
                    <File className="w-10 h-10 text-red-500" />
                  ) : (
                    <Image className="w-10 h-10 text-green-500" />
                  )}
                  <div className="text-left">
                    <p className="font-medium text-sm">{formData.arquivo.name}</p>
                    <p className="text-xs text-gray-500">{(formData.arquivo.size / 1024).toFixed(1)} KB</p>
                  </div>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => { setFormData({...formData, arquivo: null}); setPreviewData(null); setExtractedFields({}) }}
                    className="px-3 py-1.5 border rounded-lg text-sm hover:bg-gray-50"
                  >
                    Remover
                  </button>
                  {previewData && (
                    <button
                      type="button"
                      onClick={() => setShowPreview(true)}
                      className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700"
                    >
                      <Eye className="w-4 h-4 inline mr-1" /> Ver dados extraídos
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                <Upload className="w-10 h-10 text-gray-400 mx-auto mb-3" />
                <p className="text-sm text-gray-600 mb-2">Clique para selecionar PDF ou imagem</p>
                <p className="text-xs text-gray-400 mb-4">
                  <span className="font-medium text-green-600">✓ Gratuito</span> - OCR com Tesseract.js<br />
                  Formatos: PDF, JPG, PNG, BMP, TIFF, GIF
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.bmp,.tiff,.gif"
                  onChange={handleFileChange}
                  className="hidden"
                  id="file-upload"
                />
                <label htmlFor="file-upload" className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg cursor-pointer hover:bg-blue-700 text-sm">
                  <Scan className="w-4 h-4" /> Selecionar e Extrair Dados
                </label>
              </>
            )}
          </div>
        </div>

        {/* Seleção de Conciliações do Mesmo Convênio */}
        <div className="bg-white rounded-lg border p-4 mb-4">
          <h3 className="font-medium text-sm mb-3 flex items-center gap-2">
            <Layers className="w-4 h-4 text-purple-600" />
            Conciliações do Mesmo Convênio que Compõem a Nota Fiscal
          </h3>
          
          <div className="bg-gray-50 rounded-lg p-4">
            {conciliacoesSelecionadas.length === 0 ? (
              <div className="text-center py-4">
                <p className="text-sm text-gray-500 mb-2">Nenhuma conciliação selecionada</p>
                <p className="text-xs text-gray-400 mb-2">Mostrando apenas conciliações do convênio: <strong>{conciliacao?.convenios?.nome}</strong></p>
                <button
                  type="button"
                  onClick={abrirSelecaoConciliacoes}
                  className="text-sm bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 transition flex items-center gap-2 mx-auto"
                >
                  <List className="w-4 h-4" />
                  Selecionar Conciliações
                </button>
              </div>
            ) : (
              <div>
                <div className="space-y-2 mb-3 max-h-60 overflow-y-auto">
                  {conciliacoesSelecionadas.map((conc) => (
                    <div key={conc.id} className="flex items-center justify-between p-3 bg-white rounded-lg border border-gray-200">
                      <div>
                        <p className="font-medium text-gray-900">{conc.unidades?.nome || 'N/A'}</p>
                        <p className="text-xs text-gray-500">{conc.convenios?.nome || 'N/A'}</p>
                        <p className="text-xs text-gray-400">Lote: {conc.numero_lote || 'N/A'}</p>
                        <p className="text-xs text-gray-400">Competência: {conc.data_competencia ? new Date(conc.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-green-600">
                          R$ {(conc.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </p>
                        <button
                          type="button"
                          onClick={() => toggleConciliacao(conc)}
                          className="text-xs text-red-500 hover:text-red-700 mt-1"
                        >
                          Remover
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                
                <div className="flex items-center justify-between pt-3 border-t border-gray-200">
                  <div>
                    <p className="text-sm font-medium text-gray-700">Total Selecionado</p>
                    <p className="text-xl font-bold text-green-600">
                      R$ {totalValorSelecionado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={abrirSelecaoConciliacoes}
                    className="text-sm bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 transition flex items-center gap-2"
                  >
                    <Edit className="w-4 h-4" />
                    Editar Seleção
                  </button>
                </div>
              </div>
            )}
          </div>
          <p className="text-xs text-gray-400 mt-2">
            A nota fiscal será vinculada a TODAS as conciliações selecionadas (incluindo a atual).
          </p>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="bg-white rounded-lg border p-4">
          <h3 className="font-medium text-sm mb-4">Dados da Nota Fiscal</h3>
          
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-medium mb-1">Número da Nota Fiscal *</label>
              <input 
                type="text" 
                value={formData.nota_fiscal} 
                onChange={(e) => setFormData({...formData, nota_fiscal: e.target.value})} 
                className="w-full px-3 py-2 border rounded-lg text-sm" 
                placeholder="Ex: 123456"
                required 
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Código de Verificação</label>
              <input 
                type="text" 
                value={formData.codigo_verificacao} 
                onChange={(e) => setFormData({...formData, codigo_verificacao: e.target.value})} 
                className="w-full px-3 py-2 border rounded-lg text-sm" 
                placeholder="XXXX-XXXX"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Valor Total (R$)</label>
              <input 
                type="number" 
                step="0.01" 
                value={formData.valor_total} 
                onChange={(e) => setFormData({...formData, valor_total: e.target.value})} 
                className="w-full px-3 py-2 border rounded-lg text-sm" 
                placeholder="0,00"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Data Emissão</label>
              <input 
                type="date" 
                value={formData.data_emissao} 
                onChange={(e) => setFormData({...formData, data_emissao: e.target.value})} 
                className="w-full px-3 py-2 border rounded-lg text-sm" 
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Hora Emissão</label>
              <input 
                type="time" 
                value={formData.hora_emissao} 
                onChange={(e) => setFormData({...formData, hora_emissao: e.target.value})} 
                className="w-full px-3 py-2 border rounded-lg text-sm" 
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">CNPJ Emitente</label>
              <input 
                type="text" 
                value={formData.cnpj_emitente} 
                onChange={(e) => setFormData({...formData, cnpj_emitente: e.target.value})} 
                className="w-full px-3 py-2 border rounded-lg text-sm" 
                placeholder="00.000.000/0000-00"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Nome Emitente</label>
              <input 
                type="text" 
                value={formData.nome_emitente} 
                onChange={(e) => setFormData({...formData, nome_emitente: e.target.value})} 
                className="w-full px-3 py-2 border rounded-lg text-sm" 
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">CNPJ Intermediário/Tomador</label>
              <input 
                type="text" 
                value={formData.cnpj_intermediario} 
                onChange={(e) => setFormData({...formData, cnpj_intermediario: e.target.value})} 
                className="w-full px-3 py-2 border rounded-lg text-sm" 
                placeholder="00.000.000/0000-00"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Nome Intermediário/Tomador</label>
              <input 
                type="text" 
                value={formData.nome_intermediario} 
                onChange={(e) => setFormData({...formData, nome_intermediario: e.target.value})} 
                className="w-full px-3 py-2 border rounded-lg text-sm" 
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Protocolo</label>
              <input 
                type="text" 
                value={formData.protocolo} 
                onChange={(e) => setFormData({...formData, protocolo: e.target.value})} 
                className="w-full px-3 py-2 border rounded-lg text-sm" 
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Lote</label>
              <input 
                type="text" 
                value={formData.lote} 
                onChange={(e) => setFormData({...formData, lote: e.target.value})} 
                className="w-full px-3 py-2 border rounded-lg text-sm" 
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Vencimento</label>
              <input 
                type="date" 
                value={formData.vencimento} 
                onChange={(e) => setFormData({...formData, vencimento: e.target.value})} 
                className="w-full px-3 py-2 border rounded-lg text-sm" 
              />
            </div>
          </div>

          <div className="mt-4">
            <label className="block text-xs font-medium mb-1">Discriminação dos Serviços</label>
            <textarea 
              rows={3} 
              value={formData.discriminacao} 
              onChange={(e) => setFormData({...formData, discriminacao: e.target.value})} 
              className="w-full px-3 py-2 border rounded-lg text-sm resize-none" 
              placeholder="Descrição dos serviços prestados..."
            />
          </div>

          <div className="flex justify-end gap-2 mt-6 pt-4 border-t">
            <Link to="/conciliacao" className="px-4 py-2 border rounded-lg hover:bg-gray-50 text-sm">Cancelar</Link>
            <button 
              type="submit" 
              disabled={saving} 
              className="px-5 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm flex items-center gap-2 disabled:opacity-50"
            >
              <Save className="w-4 h-4" /> {saving ? 'Salvando...' : 'Salvar Nota Fiscal'}
            </button>
          </div>
        </form>
      </div>

      {/* Modal de Seleção de Conciliações */}
      {modoSelecaoConciliacoes && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] mx-4 flex flex-col">
            <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-purple-600 to-indigo-600 rounded-t-2xl flex-shrink-0">
              <div>
                <h3 className="font-bold text-xl text-white flex items-center gap-2">
                  <CheckSquare className="w-5 h-5" />
                  Selecionar Conciliações do Mesmo Convênio
                </h3>
                <p className="text-white/80 text-sm mt-1">Convênio: {conciliacao?.convenios?.nome}</p>
              </div>
              <button onClick={() => setModoSelecaoConciliacoes(false)} className="p-1.5 hover:bg-white/20 rounded-xl transition">
                <X className="w-5 h-5 text-white" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-5">
              {loadingConciliacoes ? (
                <div className="flex justify-center py-8">
                  <Loader className="w-8 h-8 animate-spin text-purple-600" />
                </div>
              ) : conciliacoesDisponiveis.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-gray-500">Nenhuma conciliação disponível</p>
                  <p className="text-xs text-gray-400 mt-1">Todas as conciliações deste convênio já possuem nota fiscal associada</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {conciliacoesDisponiveis.map((conc) => {
                    const isSelected = conciliacoesSelecionadas.some(c => c.id === conc.id)
                    return (
                      <div 
                        key={conc.id}
                        className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition ${
                          isSelected ? 'bg-purple-50 border-purple-300' : 'bg-white border-gray-200 hover:bg-gray-50'
                        }`}
                        onClick={() => toggleConciliacao(conc)}
                      >
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            {isSelected ? (
                              <CheckSquare className="w-5 h-5 text-purple-600" />
                            ) : (
                              <Square className="w-5 h-5 text-gray-400" />
                            )}
                            <div>
                              <p className="font-medium text-gray-900">{conc.unidades?.nome || 'N/A'}</p>
                              <p className="text-xs text-gray-500">{conc.convenios?.nome || 'N/A'}</p>
                            </div>
                          </div>
                          <div className="ml-7 mt-1">
                            <p className="text-xs text-gray-400">Lote: {conc.numero_lote || 'N/A'}</p>
                            <p className="text-xs text-gray-400">Competência: {conc.data_competencia ? new Date(conc.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-green-600">
                            R$ {(conc.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </p>
                          <p className="text-xs text-gray-400">Status: {conc.status}</p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
            
            <div className="p-5 border-t bg-gray-50 flex justify-between items-center rounded-b-2xl flex-shrink-0">
              <div>
                <p className="text-sm text-gray-600">Selecionadas: <strong>{conciliacoesSelecionadas.length}</strong></p>
                <p className="text-sm font-semibold text-green-600">
                  Total: R$ {totalValorSelecionado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
              </div>
              <div className="flex gap-3">
                <button 
                  onClick={() => setModoSelecaoConciliacoes(false)} 
                  className="px-4 py-2 border border-gray-200 rounded-lg hover:bg-white text-gray-700 text-sm transition"
                >
                  Cancelar
                </button>
                <button
                  onClick={confirmarSelecaoConciliacoes}
                  className="px-5 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-lg hover:from-purple-700 hover:to-indigo-700 text-sm flex items-center gap-2 transition shadow-md"
                >
                  <CheckCircle className="w-4 h-4" />
                  Confirmar ({conciliacoesSelecionadas.length})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Seleção de Campos OCR */}
      {modoSelecao && extractedFields && Object.keys(extractedFields).length > 0 && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] mx-4 flex flex-col">
            <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-purple-600 to-indigo-600 rounded-t-2xl flex-shrink-0">
              <div>
                <h3 className="font-bold text-xl text-white flex items-center gap-2">
                  <Sparkles className="w-5 h-5" />
                  Dados Extraídos da NFS-e
                </h3>
                <p className="text-white/80 text-sm mt-1">Confirme os dados extraídos automaticamente</p>
              </div>
              <button onClick={() => setModoSelecao(false)} className="p-1.5 hover:bg-white/20 rounded-xl transition">
                <X className="w-5 h-5 text-white" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {extractedFields.nota_fiscal && (
                <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
                  <label className="block text-xs font-medium text-blue-700 mb-1">Número da Nota Fiscal</label>
                  <p className="text-lg font-bold text-blue-800">{extractedFields.nota_fiscal}</p>
                </div>
              )}
              
              {extractedFields.codigo_verificacao && (
                <div className="bg-green-50 rounded-lg p-3 border border-green-200">
                  <label className="block text-xs font-medium text-green-700 mb-1">Código de Verificação</label>
                  <p className="text-lg font-bold text-green-800">{extractedFields.codigo_verificacao}</p>
                </div>
              )}
              
              {extractedFields.valor_total && (
                <div className="bg-emerald-50 rounded-lg p-3 border border-emerald-200">
                  <label className="block text-xs font-medium text-emerald-700 mb-1">Valor Total</label>
                  <p className="text-lg font-bold text-emerald-800">R$ {parseFloat(extractedFields.valor_total).toLocaleString('pt-BR')}</p>
                </div>
              )}
              
              <div className="grid grid-cols-2 gap-3">
                {extractedFields.data_emissao && (
                  <div className="bg-gray-50 rounded-lg p-3">
                    <label className="block text-xs font-medium text-gray-600 mb-1">Data Emissão</label>
                    <p className="font-medium">{extractedFields.data_emissao}</p>
                  </div>
                )}
                
                {extractedFields.protocolo && (
                  <div className="bg-gray-50 rounded-lg p-3">
                    <label className="block text-xs font-medium text-gray-600 mb-1">Protocolo</label>
                    <p className="font-mono text-sm">{extractedFields.protocolo}</p>
                  </div>
                )}
                
                {extractedFields.lote && (
                  <div className="bg-gray-50 rounded-lg p-3">
                    <label className="block text-xs font-medium text-gray-600 mb-1">Lote</label>
                    <p className="font-medium">{extractedFields.lote}</p>
                  </div>
                )}
                
                {extractedFields.cnpj_emitente && (
                  <div className="bg-gray-50 rounded-lg p-3">
                    <label className="block text-xs font-medium text-gray-600 mb-1">CNPJ Emitente</label>
                    <p className="font-mono text-sm">{extractedFields.cnpj_emitente}</p>
                  </div>
                )}
                
                {extractedFields.cnpj_intermediario && (
                  <div className="bg-gray-50 rounded-lg p-3">
                    <label className="block text-xs font-medium text-gray-600 mb-1">CNPJ Intermediário/Tomador</label>
                    <p className="font-mono text-sm">{extractedFields.cnpj_intermediario}</p>
                  </div>
                )}
                
                {extractedFields.nome_intermediario && (
                  <div className="bg-gray-50 rounded-lg p-3">
                    <label className="block text-xs font-medium text-gray-600 mb-1">Nome Intermediário/Tomador</label>
                    <p className="font-medium">{extractedFields.nome_intermediario}</p>
                  </div>
                )}
              </div>
              
              {extractedFields.discriminacao && (
                <div className="bg-gray-50 rounded-lg p-3">
                  <label className="block text-xs font-medium text-gray-600 mb-1">Discriminação</label>
                  <p className="text-sm">{extractedFields.discriminacao.substring(0, 200)}...</p>
                </div>
              )}
            </div>
            
            <div className="p-5 border-t bg-gray-50 flex justify-end gap-3 rounded-b-2xl flex-shrink-0">
              <button 
                onClick={() => setModoSelecao(false)} 
                className="px-4 py-2 border border-gray-200 rounded-lg hover:bg-white text-gray-700 text-sm transition"
              >
                Cancelar
              </button>
              <button
                onClick={() => aplicarCamposSelecionados(extractedFields)}
                className="px-5 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-lg hover:from-purple-700 hover:to-indigo-700 text-sm flex items-center gap-2 transition shadow-md"
              >
                <CheckCircle className="w-4 h-4" />
                Aplicar Dados
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Preview Simplificado */}
      {showPreview && previewData && !modoSelecao && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4 p-6">
            <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-green-600" />
              Dados Extraídos com Sucesso!
            </h3>
            <div className="space-y-2 text-sm">
              {previewData.nota_fiscal && (
                <p><strong className="text-gray-700">NFS-e:</strong> {previewData.nota_fiscal}</p>
              )}
              {previewData.codigo_verificacao && (
                <p><strong className="text-gray-700">Código Verificação:</strong> {previewData.codigo_verificacao}</p>
              )}
              {previewData.data_emissao && (
                <p><strong className="text-gray-700">Data:</strong> {previewData.data_emissao}</p>
              )}
              {previewData.valor_total && (
                <p><strong className="text-gray-700">Valor:</strong> R$ {parseFloat(previewData.valor_total).toLocaleString('pt-BR')}</p>
              )}
              {previewData.protocolo && (
                <p><strong className="text-gray-700">Protocolo:</strong> {previewData.protocolo}</p>
              )}
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <button onClick={() => setShowPreview(false)} className="px-4 py-2 border rounded-lg hover:bg-gray-50 text-sm">
                Fechar
              </button>
              <button onClick={() => setShowPreview(false)} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm">
                OK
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
