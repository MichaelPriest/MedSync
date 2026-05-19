import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import * as pdfjsLib from 'pdfjs-dist'
import { 
  Save, Upload, X, FileText, Loader, CheckCircle, AlertCircle,
  Eye, File, Image, Scan, Calendar, DollarSign,
  Building2, CreditCard, Hash, ArrowLeft, Receipt, Clock
} from 'lucide-react'

// Configurar worker do PDF.js - USAR VERSÃO LOCAL
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString()

console.log('📚 PDF.js versão:', pdfjsLib.version)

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
  const [conciliacao, setConciliacao] = useState(null)
  const [previewData, setPreviewData] = useState(null)
  const [showPreview, setShowPreview] = useState(false)
  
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
    arquivo: null
  })

  useEffect(() => {
    carregarConciliacao()
  }, [id])

  const carregarConciliacao = async () => {
    try {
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

  // =============================================
  // EXTRAIR DADOS DA NFS-e
  // =============================================
  const extrairDadosNFS_e = (texto) => {
    console.log('📄 Processando texto:', texto?.substring(0, 500))
    
    if (!texto || texto.length < 50) return {}
    
    const dados = {}
    
    // Número da Nota Fiscal
    const nfMatch = texto.match(/N[uú]mero da Nota[^\d]*(\d{6,15})/i) ||
                    texto.match(/NFS-e[^\d]*(\d{6,15})/i) ||
                    texto.match(/^0*(\d{6,10})/m)
    if (nfMatch) dados.nota_fiscal = nfMatch[1].replace(/^0+/, '')
    
    // Código de Verificação
    const cvMatch = texto.match(/C[oó]digo de Verifica[cç][aã]o[:\s]*([A-Z0-9]{4}-[A-Z0-9]{4})/i)
    if (cvMatch) dados.codigo_verificacao = cvMatch[1]
    
    // Data e Hora
    const dataMatch = texto.match(/(\d{2}\/\d{2}\/\d{4})\s+(\d{2}:\d{2}:\d{2})/)
    if (dataMatch) {
      const partes = dataMatch[1].split('/')
      dados.data_emissao = `${partes[2]}-${partes[1]}-${partes[0]}`
      dados.hora_emissao = dataMatch[2]
    }
    
    // Valor Total
    const valorMatch = texto.match(/VALOR TOTAL[^\d]*R?\$\s*([\d.,]+)/i) ||
                       texto.match(/R?\$\s*(\d{1,3}(?:\.\d{3})*,\d{2})/)
    if (valorMatch) {
      dados.valor_total = valorMatch[1].replace(/\./g, '').replace(',', '.')
    }
    
    // CNPJ do Prestador
    const cnpjPrestadorMatch = texto.match(/PRESTADOR DE SERVI[ÇC]OS[\s\S]*?(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})/i)
    if (cnpjPrestadorMatch) dados.cnpj_emitente = cnpjPrestadorMatch[1]
    
    // CNPJ do Intermediário
    const cnpjInterMatch = texto.match(/INTERMEDI[ÁA]RIO[\s\S]*?(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})/i) ||
                           texto.match(/ADQUIRENTE[\s\S]*?(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})/i)
    if (cnpjInterMatch) dados.cnpj_intermediario = cnpjInterMatch[1]
    
    // Nome do Prestador
    const nomePrestadorMatch = texto.match(/PRESTADOR DE SERVI[ÇC]OS[\s\S]*?Nome\/Raz[aã]o Social[:\s]*([^\n]+)/i)
    if (nomePrestadorMatch) dados.nome_emitente = nomePrestadorMatch[1].trim()
    
    // Inscrição Municipal
    const inscMatch = texto.match(/Inscri[cç][aã]o Municipal[:\s]*([\d.-]+)/i)
    if (inscMatch) dados.inscricao_municipal_emitente = inscMatch[1]
    
    // Protocolo
    const protMatch = texto.match(/PROTOCOLO\s*\(S\)\s*:?\s*(\d{10,15})/i) ||
                      texto.match(/protocolo\s*:?\s*(\d{10,15})/i)
    if (protMatch) dados.protocolo = protMatch[1]
    
    // Lote
    const loteMatch = texto.match(/LOTE\s*\(S\)\s*:?\s*(\d+)/i)
    if (loteMatch) dados.lote = loteMatch[1]
    
    // Vencimento
    const vencMatch = texto.match(/VENCIMENTO\s*:?\s*(\d{2}\/\d{2}\/\d{4})/i)
    if (vencMatch) {
      const partes = vencMatch[1].split('/')
      dados.vencimento = `${partes[2]}-${partes[1]}-${partes[0]}`
    }
    
    // Tributos
    const issMatch = texto.match(/Valor do ISS\s*\(R\$\)\s*([\d.,]+)/i)
    if (issMatch) dados.iss_valor = issMatch[1].replace(',', '.')
    
    const inssMatch = texto.match(/INSS\s*\(R\$\)\s*([\d.,]+)/i)
    if (inssMatch) dados.inss_valor = inssMatch[1].replace(',', '.')
    
    const irrfMatch = texto.match(/IRRF\s*\(R\$\)\s*([\d.,]+)/i)
    if (irrfMatch) dados.irrf_valor = irrfMatch[1].replace(',', '.')
    
    const csllMatch = texto.match(/CSLL\s*\(R\$\)\s*([\d.,]+)/i)
    if (csllMatch) dados.csll_valor = csllMatch[1].replace(',', '.')
    
    const cofinsMatch = texto.match(/COFINS\s*\(R\$\)\s*([\d.,]+)/i)
    if (cofinsMatch) dados.cofins_valor = cofinsMatch[1].replace(',', '.')
    
    const pisMatch = texto.match(/PIS\/PASEP\s*\(R\$\)\s*([\d.,]+)/i)
    if (pisMatch) dados.pis_valor = pisMatch[1].replace(',', '.')
    
    // Discriminação
    const discrimMatch = texto.match(/DISCRIMINA[ÇC][ÃA]O DE SERVI[ÇC]OS([\s\S]*?)(?=VALOR TOTAL|VALOR:|$)/i)
    if (discrimMatch) dados.discriminacao = discrimMatch[1].trim().substring(0, 500)
    
    console.log('✅ Dados extraídos:', dados)
    return dados
  }

  // =============================================
  // CHAMAR API OCR
  // =============================================
  const chamarOCR = async (base64) => {
    try {
      const response = await fetch('https://api.ocr.space/parse/image', {
        method: 'POST',
        headers: {
          'apikey': 'K86742198888957',
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: new URLSearchParams({
          base64Image: `data:image/png;base64,${base64}`,
          language: 'por',
          isOverlayRequired: 'false',
          OCREngine: '2',
          scale: 'true',
          detectOrientation: 'true'
        })
      })
      
      const result = await response.json()
      
      if (result.ParsedResults && result.ParsedResults.length > 0) {
        return result.ParsedResults[0].ParsedText
      }
      return ''
    } catch (error) {
      console.error('Erro OCR:', error)
      return ''
    }
  }

  // =============================================
  // PROCESSAR PDF
  // =============================================
  const processarPDF = async (file) => {
    return new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = async (e) => {
        try {
          const pdfData = new Uint8Array(e.target.result)
          const pdf = await pdfjsLib.getDocument({ data: pdfData }).promise
          const page = await pdf.getPage(1)
          
          const viewport = page.getViewport({ scale: 2.0 })
          const canvas = document.createElement('canvas')
          const context = canvas.getContext('2d')
          canvas.height = viewport.height
          canvas.width = viewport.width
          
          await page.render({ canvasContext: context, viewport: viewport }).promise
          
          const base64 = canvas.toDataURL('image/png').split(',')[1]
          const textoExtraido = await chamarOCR(base64)
          const dadosExtraidos = extrairDadosNFS_e(textoExtraido)
          resolve(dadosExtraidos)
        } catch (error) {
          console.error('Erro no PDF:', error)
          resolve(extrairDadosFallback(file))
        }
      }
      reader.readAsArrayBuffer(file)
    })
  }

  // =============================================
  // PROCESSAR IMAGEM
  // =============================================
  const processarImagem = async (file) => {
    return new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = async () => {
        const base64 = reader.result.split(',')[1]
        const textoExtraido = await chamarOCR(base64)
        const dadosExtraidos = extrairDadosNFS_e(textoExtraido)
        resolve(dadosExtraidos)
      }
      reader.readAsDataURL(file)
    })
  }

  // =============================================
  // FALLBACK
  // =============================================
  const extrairDadosFallback = (file) => {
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
    
    try {
      let dadosExtraidos
      if (file.type === 'application/pdf') {
        dadosExtraidos = await processarPDF(file)
      } else {
        dadosExtraidos = await processarImagem(file)
      }
      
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
      
      if (dadosExtraidos.nota_fiscal || dadosExtraidos.valor_total) {
        setShowPreview(true)
      }
    } catch (error) {
      console.error('Erro:', error)
    } finally {
      setProcessing(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    
    if (!formData.nota_fiscal) {
      alert('Informe o número da nota fiscal')
      return
    }
    
    setSaving(true)
    
    try {
      let arquivoUrl = null
      
      // SALVAR O ARQUIVO NO STORAGE (PDF ou Imagem)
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
        
        // Obter URL pública
        const { data: { publicUrl } } = supabase.storage
          .from('anexos')
          .getPublicUrl(fileName)
        
        arquivoUrl = publicUrl
        console.log('🔗 URL pública:', arquivoUrl)
        
        // Registrar na tabela de anexos
        await supabase.from('anexos').insert({
          tenant_id: conciliacao.tenant_id,
          conciliacao_id: id,
          categoria: 'nota_fiscal',
          nome: formData.arquivo.name,
          descricao: `Nota Fiscal: ${formData.nota_fiscal}`,
          url: publicUrl,
          tipo: formData.arquivo.type,
          tamanho: formData.arquivo.size
        })
        
        console.log('✅ Anexo registrado no banco')
      }
      
      // Atualizar metadata com todos os dados da nota fiscal
      const metadata = conciliacao.metadata || {}
      metadata.nota_fiscal = {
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
        data_upload: new Date().toISOString()
      }
      
      console.log('💾 Salvando metadata:', metadata.nota_fiscal)
      
      const { error } = await supabase
        .from('conciliacoes')
        .update({ 
          metadata,
          updated_at: new Date()
        })
        .eq('id', id)
      
      if (error) throw error
      
      alert(`Nota fiscal ${formData.nota_fiscal} salva com sucesso!\n${formData.arquivo ? 'PDF/Imagem anexado.' : ''}`)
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
      <div className="bg-white border-b px-4 py-3 flex items-center gap-3">
        <Link to="/conciliacao" className="p-1.5 hover:bg-gray-100 rounded-lg">
          <ArrowLeft className="w-5 h-5 text-gray-600" />
        </Link>
        <div>
          <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <Receipt className="w-5 h-5 text-blue-600" />
            Adicionar Nota Fiscal
          </h1>
          <p className="text-sm text-gray-600">Conciliação: {conciliacao?.numero_lote}</p>
        </div>
      </div>

      <div className="p-4 max-w-3xl mx-auto">
        {/* Upload */}
        <div className="bg-white rounded-lg border p-4 mb-4">
          <h3 className="font-medium text-sm mb-3 flex items-center gap-2">
            <Scan className="w-4 h-4 text-blue-600" />
            Upload da NFS-e (com OCR)
          </h3>
          
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
            {processing ? (
              <div className="py-4">
                <Loader className="w-10 h-10 text-blue-600 animate-spin mx-auto mb-3" />
                <p className="text-sm text-gray-600">Processando OCR...</p>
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
                <button
                  type="button"
                  onClick={() => { setFormData({...formData, arquivo: null}); setPreviewData(null) }}
                  className="px-3 py-1.5 border rounded-lg text-sm hover:bg-gray-50"
                >
                  Remover
                </button>
                {previewData && (
                  <button
                    type="button"
                    onClick={() => setShowPreview(true)}
                    className="ml-2 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700"
                  >
                    Ver dados extraídos
                  </button>
                )}
              </div>
            ) : (
              <>
                <Upload className="w-10 h-10 text-gray-400 mx-auto mb-3" />
                <p className="text-sm text-gray-600 mb-2">Clique para selecionar PDF ou imagem</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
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

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="bg-white rounded-lg border p-4">
          <h3 className="font-medium text-sm mb-4">Dados da Nota Fiscal</h3>
          
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Número NF *</label>
              <input type="text" value={formData.nota_fiscal} onChange={(e) => setFormData({...formData, nota_fiscal: e.target.value})} className="w-full px-3 py-2 border rounded-lg text-sm" required />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Cód. Verificação</label>
              <input type="text" value={formData.codigo_verificacao} onChange={(e) => setFormData({...formData, codigo_verificacao: e.target.value})} className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Data Emissão</label>
              <input type="date" value={formData.data_emissao} onChange={(e) => setFormData({...formData, data_emissao: e.target.value})} className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Valor Total (R$)</label>
              <input type="number" step="0.01" value={formData.valor_total} onChange={(e) => setFormData({...formData, valor_total: e.target.value})} className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">CNPJ Emitente</label>
              <input type="text" value={formData.cnpj_emitente} onChange={(e) => setFormData({...formData, cnpj_emitente: e.target.value})} className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">CNPJ Intermediário</label>
              <input type="text" value={formData.cnpj_intermediario} onChange={(e) => setFormData({...formData, cnpj_intermediario: e.target.value})} className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Protocolo</label>
              <input type="text" value={formData.protocolo} onChange={(e) => setFormData({...formData, protocolo: e.target.value})} className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Lote</label>
              <input type="text" value={formData.lote} onChange={(e) => setFormData({...formData, lote: e.target.value})} className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
          </div>

          <div className="flex justify-end gap-2 mt-6 pt-4 border-t">
            <Link to="/conciliacao" className="px-4 py-2 border rounded-lg hover:bg-gray-50 text-sm">Cancelar</Link>
            <button type="submit" disabled={saving} className="px-5 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm flex items-center gap-2">
              <Save className="w-4 h-4" /> {saving ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </form>
      </div>

      {/* Modal Preview */}
      {showPreview && previewData && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4 p-6">
            <h3 className="font-bold text-gray-900 mb-4">Dados Extraídos</h3>
            <div className="space-y-2 text-sm">
              {previewData.nota_fiscal && <p><strong>NF:</strong> {previewData.nota_fiscal}</p>}
              {previewData.data_emissao && <p><strong>Data:</strong> {previewData.data_emissao}</p>}
              {previewData.valor_total && <p><strong>Valor:</strong> R$ {parseFloat(previewData.valor_total).toLocaleString('pt-BR')}</p>}
              {previewData.cnpj_emitente && <p><strong>CNPJ:</strong> {previewData.cnpj_emitente}</p>}
              {previewData.protocolo && <p><strong>Protocolo:</strong> {previewData.protocolo}</p>}
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <button onClick={() => setShowPreview(false)} className="px-4 py-2 border rounded-lg">Fechar</button>
              <button onClick={() => setShowPreview(false)} className="px-4 py-2 bg-blue-600 text-white rounded-lg">Usar Dados</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
