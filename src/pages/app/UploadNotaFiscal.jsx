import { swalInfo } from '../../lib/swal'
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
  Square, Layers, ChevronRight, Edit, Filter, Search,
  ChevronDown, ChevronUp, Trash2, RefreshCw, AlertTriangle,
  ExternalLink, Wallet, Info
} from 'lucide-react'

// Configurar worker do PDF.js
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString()

console.log('📚 PDF.js versão:', pdfjsLib.version)
console.log('🔍 Tesseract.js versão:', Tesseract.version)

// =============================================
// COMPONENTE DE FILTROS SIMPLIFICADO
// =============================================
function FiltrosConciliacoes({ filtros, onChange, onClear, total, unidadesDisponiveis }) {
  const [expandido, setExpandido] = useState(true)

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4 mb-4">
      <div 
        className="flex items-center justify-between cursor-pointer"
        onClick={() => setExpandido(!expandido)}
      >
        <div className="flex items-center gap-3">
          <Filter className="w-5 h-5 text-purple-600" />
          <span className="font-medium text-gray-700">Filtros</span>
          {total > 0 && (
            <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">
              {total} ativo(s)
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {total > 0 && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onClear() }}
              className="text-xs text-red-500 hover:text-red-700 flex items-center gap-1"
            >
              <Trash2 className="w-3 h-3" /> Limpar
            </button>
          )}
          {expandido ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </div>

      {expandido && (
        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Filtro por Competência */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              <Calendar className="w-3 h-3 inline mr-1" />
              Competência
            </label>
            <input
              type="month"
              value={filtros.competencia || ''}
              onChange={(e) => onChange('competencia', e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              placeholder="MM/AAAA"
            />
          </div>

          {/* Filtro por Número do Lote */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              <Hash className="w-3 h-3 inline mr-1" />
              Número do Lote
            </label>
            <input
              type="text"
              placeholder="Buscar por lote..."
              value={filtros.lote || ''}
              onChange={(e) => onChange('lote', e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            />
          </div>

          {/* Filtro por Unidade */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              <Building2 className="w-3 h-3 inline mr-1" />
              Unidade
            </label>
            <select
              value={filtros.unidadeId || ''}
              onChange={(e) => onChange('unidadeId', e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            >
              <option value="">Todas as unidades</option>
              {unidadesDisponiveis.map((unidade) => (
                <option key={unidade.id} value={unidade.id}>
                  {unidade.nome}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </div>
  )
}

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
  const [errosValidacao, setErrosValidacao] = useState([])
  
  // Estado para seleção de conciliações
  const [modoSelecaoConciliacoes, setModoSelecaoConciliacoes] = useState(false)
  const [conciliacoesDisponiveis, setConciliacoesDisponiveis] = useState([])
  const [conciliacoesFiltradas, setConciliacoesFiltradas] = useState([])
  const [conciliacoesSelecionadas, setConciliacoesSelecionadas] = useState([])
  const [loadingConciliacoes, setLoadingConciliacoes] = useState(false)
  const [totalValorSelecionado, setTotalValorSelecionado] = useState(0)
  const [carregouConciliacoes, setCarregouConciliacoes] = useState(false)
  
  // Filtros simplificados
  const [filtros, setFiltros] = useState({
    competencia: '',
    lote: '',
    unidadeId: ''
  })
  const [totalFiltrosAtivos, setTotalFiltrosAtivos] = useState(0)
  const [unidadesDisponiveis, setUnidadesDisponiveis] = useState([])
  const [selecionarTodos, setSelecionarTodos] = useState(false)
  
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

  // Carregar conciliações disponíveis
  useEffect(() => {
    if (conciliacao?.tenant_id && !carregouConciliacoes) {
      carregarConciliacoesDisponiveis()
    }
  }, [conciliacao, carregouConciliacoes])

  // Aplicar filtros
  useEffect(() => {
    if (conciliacoesDisponiveis.length > 0) {
      aplicarFiltros()
    }
  }, [conciliacoesDisponiveis, filtros])

  // Extrair unidades únicas
  useEffect(() => {
    if (conciliacoesDisponiveis.length > 0) {
      const unidadesMap = new Map()
      conciliacoesDisponiveis.forEach(conc => {
        if (conc.unidades?.id && conc.unidades?.nome) {
          unidadesMap.set(conc.unidades.id, {
            id: conc.unidades.id,
            nome: conc.unidades.nome
          })
        }
      })
      setUnidadesDisponiveis(Array.from(unidadesMap.values()))
    }
  }, [conciliacoesDisponiveis])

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
      const notaFiscalExistente = conc?.metadata?.nota_fiscal || null
      const notaFiscalObjeto = notaFiscalExistente && typeof notaFiscalExistente === 'object' && !Array.isArray(notaFiscalExistente)
        ? notaFiscalExistente
        : {}
      const numeroNotaExistente = typeof notaFiscalExistente === 'string'
        ? notaFiscalExistente
        : (notaFiscalObjeto.numero || '')
      const dataEmissaoExistente = notaFiscalObjeto.data_emissao || notaFiscalObjeto.dataEmissao ||
        conc?.metadata?.nota_fiscal_data || conc?.metadata?.data_emissao_nota_fiscal || null

      setFormData(prev => ({
        ...prev,
        nota_fiscal: numeroNotaExistente || prev.nota_fiscal,
        codigo_verificacao: notaFiscalObjeto.codigo_verificacao || prev.codigo_verificacao,
        data_emissao: dataEmissaoExistente || prev.data_emissao || hoje,
        hora_emissao: notaFiscalObjeto.hora_emissao || prev.hora_emissao,
        valor_total: notaFiscalObjeto.valor_total ?? prev.valor_total,
        vencimento: notaFiscalObjeto.vencimento || prev.vencimento,
        discriminacao: notaFiscalObjeto.discriminacao || prev.discriminacao,
        nome_intermediario: notaFiscalObjeto.intermediario?.nome || convenio?.nome || '',
        cnpj_intermediario: notaFiscalObjeto.intermediario?.cnpj || convenio?.cnpj || ''
      }))
      
    } catch (error) {
      console.error('Erro ao carregar:', error)
    } finally {
      setLoading(false)
    }
  }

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
          created_at,
          metadata,
          unidades (id, nome),
          convenios (id, nome)
        `)
        .eq('tenant_id', conciliacao.tenant_id)
        .eq('convenio_id', conciliacao.convenio_id)
        .neq('id', id)
        .in('status', ['processada', 'conciliada', 'pendente', 'paga'])
        .order('data_competencia', { ascending: false })
      
      if (error) throw error
      
      console.log(`Total de conciliações: ${data?.length || 0}`)
      
      // Filtrar conciliações sem nota fiscal
      const semNota = (data || []).filter(conc => {
        const notaFiscal = conc.metadata?.nota_fiscal
        if (!notaFiscal) return true
        
        const temNumero = notaFiscal.numero && 
                         notaFiscal.numero.toString().trim() !== '' &&
                         notaFiscal.numero !== '0'
        
        const temUrl = notaFiscal.url_arquivo && 
                      notaFiscal.url_arquivo.toString().trim() !== ''
        
        return !(temNumero || temUrl)
      })
      
      console.log(`Conciliações sem nota: ${semNota.length}`)
      setConciliacoesDisponiveis(semNota)
      setConciliacoesFiltradas(semNota)
      setCarregouConciliacoes(true)
      
    } catch (error) {
      console.error('Erro ao carregar conciliações:', error)
    } finally {
      setLoadingConciliacoes(false)
    }
  }

  // =============================================
  // FUNÇÕES DE FILTRO
  // =============================================
  const handleFiltroChange = (key, value) => {
    setFiltros(prev => ({
      ...prev,
      [key]: value
    }))
  }

  const limparFiltros = () => {
    setFiltros({
      competencia: '',
      lote: '',
      unidadeId: ''
    })
    setConciliacoesFiltradas(conciliacoesDisponiveis)
    setTotalFiltrosAtivos(0)
    setSelecionarTodos(false)
  }

  const aplicarFiltros = () => {
    let filtradas = [...conciliacoesDisponiveis]
    let ativos = 0

    if (filtros.competencia) {
      const [ano, mes] = filtros.competencia.split('-')
      filtradas = filtradas.filter(conc => {
        if (!conc.data_competencia) return false
        const data = new Date(conc.data_competencia)
        return data.getFullYear() === parseInt(ano) && 
               (data.getMonth() + 1) === parseInt(mes)
      })
      ativos++
    }

    if (filtros.lote && filtros.lote.trim() !== '') {
      const termo = filtros.lote.toLowerCase().trim()
      filtradas = filtradas.filter(conc => {
        const lote = conc.numero_lote?.toLowerCase() || ''
        return lote.includes(termo)
      })
      ativos++
    }

    if (filtros.unidadeId) {
      filtradas = filtradas.filter(conc => 
        conc.unidades?.id === filtros.unidadeId
      )
      ativos++
    }

    setConciliacoesFiltradas(filtradas)
    setTotalFiltrosAtivos(ativos)
    
    if (selecionarTodos) {
      setSelecionarTodos(false)
    }
  }

  const toggleSelecionarTodos = () => {
    const novoEstado = !selecionarTodos
    setSelecionarTodos(novoEstado)
    
    if (novoEstado) {
      const idsFiltrados = new Set(conciliacoesFiltradas.map(c => c.id))
      const idsSelecionados = new Set(conciliacoesSelecionadas.map(c => c.id))
      
      const novosParaAdicionar = conciliacoesFiltradas.filter(c => !idsSelecionados.has(c.id))
      const todasSelecionadas = [...conciliacoesSelecionadas, ...novosParaAdicionar]
      
      setConciliacoesSelecionadas(todasSelecionadas)
      const total = todasSelecionadas.reduce((sum, c) => sum + (c.valor_cobrado || 0), 0)
      setTotalValorSelecionado(total)
    } else {
      const idsFiltrados = new Set(conciliacoesFiltradas.map(c => c.id))
      const restantes = conciliacoesSelecionadas.filter(c => !idsFiltrados.has(c.id))
      
      setConciliacoesSelecionadas(restantes)
      const total = restantes.reduce((sum, c) => sum + (c.valor_cobrado || 0), 0)
      setTotalValorSelecionado(total)
    }
  }

  const abrirSelecaoConciliacoes = () => {
    setConciliacoesFiltradas(conciliacoesDisponiveis)
    setFiltros({
      competencia: '',
      lote: '',
      unidadeId: ''
    })
    setTotalFiltrosAtivos(0)
    setSelecionarTodos(false)
    setModoSelecaoConciliacoes(true)
  }

  const toggleConciliacao = (conc) => {
    const isSelected = conciliacoesSelecionadas.some(c => c.id === conc.id)
    
    if (isSelected) {
      const novasSelecionadas = conciliacoesSelecionadas.filter(c => c.id !== conc.id)
      setConciliacoesSelecionadas(novasSelecionadas)
      const novoTotal = novasSelecionadas.reduce((sum, c) => sum + (c.valor_cobrado || 0), 0)
      setTotalValorSelecionado(novoTotal)
      
      if (selecionarTodos) {
        setSelecionarTodos(false)
      }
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
  // OCR OTIMIZADO PARA NFS-e
  // =============================================
  
  const preprocessarImagem = (canvas) => {
    const ctx = canvas.getContext('2d')
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const data = imageData.data
    
    for (let i = 0; i < data.length; i += 4) {
      const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
      let enhanced = gray
      if (gray < 100) {
        enhanced = gray * 0.6
      } else if (gray > 180) {
        enhanced = Math.min(255, gray * 1.1)
      } else {
        enhanced = gray * 1.05
      }
      data[i] = enhanced
      data[i + 1] = enhanced
      data[i + 2] = enhanced
    }
    
    ctx.putImageData(imageData, 0, 0)
    return canvas
  }

  // =============================================
  // EXTRAIR DADOS DA NFS-e
  // =============================================
  const extrairDadosNFS_e = (texto) => {
    console.log('📄 Processando texto OCR...')
    console.log('Texto (primeiros 500 chars):', texto?.substring(0, 500))
    
    if (!texto || texto.length < 50) {
      console.warn('Texto muito curto ou vazio')
      return {}
    }
    
    const dados = {}
    const erros = []
    
    // NÚMERO DA NOTA FISCAL
    const nfMatch = texto.match(/N[uú]mero da Nota\s*([\d]+)/i)
    if (nfMatch) {
      dados.nota_fiscal = nfMatch[1].replace(/^0+/, '')
    }
    
    if (!dados.nota_fiscal) {
      const nfPatterns = [
        /NFS-e[^\d]*(\d{6,15})/i,
        /Nota Fiscal[^\d]*(\d{6,15})/i,
        /N[º°][.\s]*(\d{6,15})/i,
        /(?:NF|NFS)[-\s]*(\d{6,10})/i,
        /(\d{6,10})(?=\s+(?:R\$|Valor|Data|Emissão))/i
      ]
      for (const pattern of nfPatterns) {
        const match = texto.match(pattern)
        if (match) {
          dados.nota_fiscal = match[1].replace(/^0+/, '')
          break
        }
      }
    }
    
    if (!dados.nota_fiscal) {
      erros.push('Número da nota não encontrado')
    }

    // CÓDIGO DE VERIFICAÇÃO
    const cvMatch = texto.match(/C[oó]digo de Verifica[cç][aã]o\s*([A-Z0-9]{4}[-]?[A-Z0-9]{4})/i)
    if (cvMatch) {
      dados.codigo_verificacao = cvMatch[1].toUpperCase()
    }
    
    if (!dados.codigo_verificacao) {
      const cvPatterns = [
        /C[oó]digo Verifica[cç][aã]o[:\s]*([A-Z0-9]{4}[-]?[A-Z0-9]{4})/i,
        /Verifica[cç][aã]o[:\s]*([A-Z0-9]{4}[-]?[A-Z0-9]{4})/i,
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
    }

    // DATA E HORA DE EMISSÃO
    const dataHoraMatch = texto.match(/Data e Hora de Emiss[aã]o\s*(\d{2}\/\d{2}\/\d{4})\s*(\d{2}:\d{2}:\d{2})/i)
    if (dataHoraMatch) {
      const partes = dataHoraMatch[1].split('/')
      dados.data_emissao = `${partes[2]}-${partes[1]}-${partes[0]}`
      dados.hora_emissao = dataHoraMatch[2]
    }
    
    if (!dados.data_emissao) {
      const dataMatch = texto.match(/(\d{2}\/\d{2}\/\d{4})/)
      if (dataMatch) {
        const partes = dataMatch[1].split('/')
        dados.data_emissao = `${partes[2]}-${partes[1]}-${partes[0]}`
      }
    }

    // VALOR TOTAL
    const valorPatterns = [
      /VALOR TOTAL DO SERVI[ÇC]O\s*=\s*R?\$\s*([\d.,]+)/i,
      /VALOR TOTAL COBRADO\s*=\s*R?\$\s*([\d.,]+)/i,
      /VALOR TOTAL[^\d]*R?\$\s*([\d.,]+)/i,
      /Total[^\d]*R?\$\s*([\d.,]+)/i,
      /R?\$\s*(\d{1,3}(?:\.\d{3})*,\d{2})/i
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
    
    if (!dados.valor_total || parseFloat(dados.valor_total) <= 0) {
      erros.push('Valor total não encontrado ou inválido')
    }

    // CNPJ DO EMITENTE
    const emitenteSection = texto.match(/PRESTADOR DE SERVI[ÇC]OS([\s\S]*?)(?=TOMADOR DE SERVI[ÇC]OS|INTERMEDI[ÁA]RIO|$)/i)
    if (emitenteSection) {
      const sectionText = emitenteSection[1]
      
      const cnpjMatch = sectionText.match(/CPF\/CNPJ[:\s]*([\d./-]+)/i)
      if (cnpjMatch) {
        dados.cnpj_emitente = cnpjMatch[1].trim()
      }
      
      const nomeMatch = sectionText.match(/Nome\/Raz[aã]o Social[:\s]*([^\n]{5,100})/i)
      if (nomeMatch) {
        dados.nome_emitente = nomeMatch[1].trim()
      }
      
      const inscMatch = sectionText.match(/Inscri[cç][aã]o Municipal[:\s]*([\d.-]+)/i)
      if (inscMatch) {
        dados.inscricao_municipal_emitente = inscMatch[1].trim()
      }
    }

    // CNPJ DO TOMADOR
    const tomadorSection = texto.match(/TOMADOR DE SERVI[ÇC]OS([\s\S]*?)(?=INTERMEDI[ÁA]RIO|DISCRIMINA[ÇC][ÃA]O|$)/i)
    if (tomadorSection) {
      const sectionText = tomadorSection[1]
      
      const cnpjMatch = sectionText.match(/CPF\/CNPJ[:\s]*([\d./-]+)/i)
      if (cnpjMatch) {
        dados.cnpj_intermediario = cnpjMatch[1].trim()
      }
      
      const nomeMatch = sectionText.match(/Nome\/Raz[aã]o Social[:\s]*([^\n]{5,100})/i)
      if (nomeMatch) {
        dados.nome_intermediario = nomeMatch[1].trim()
      }
    }

    // TRIBUTOS
    const tributosMap = {
      iss_valor: /Valor do ISS\s*\(R\$\)\s*([\d.,]+)/i,
      inss_valor: /Contribui[cç][aã]o Previdenci[áa]ria\s*-\s*Retida\s*\(R\$\)\s*([\d.,]+)/i,
      cofins_valor: /COFINS\s*\(R\$\)\s*([\d.,]+)/i,
      pis_valor: /PIS\/PASEP\s*\(R\$\)\s*([\d.,]+)/i,
      csll_valor: /CSLL\s*\(R\$\)\s*([\d.,]+)/i,
      irrf_valor: /IRRF\s*\(R\$\)\s*([\d.,]+)/i
    }
    
    for (const [key, pattern] of Object.entries(tributosMap)) {
      const match = texto.match(pattern)
      if (match) {
        const valor = match[1].replace(/\./g, '').replace(',', '.')
        if (!isNaN(parseFloat(valor)) && parseFloat(valor) > 0) {
          dados[key] = parseFloat(valor).toFixed(2)
        } else {
          dados[key] = '0.00'
        }
      } else {
        dados[key] = '0.00'
      }
    }

    // VENCIMENTO
    const vencMatch = texto.match(/Vencimento\s*(\d{2}\/\d{2}\/\d{4})/i)
    if (vencMatch) {
      const partes = vencMatch[1].split('/')
      dados.vencimento = `${partes[2]}-${partes[1]}-${partes[0]}`
    }
    
    if (!dados.vencimento) {
      const issVencMatch = texto.match(/Data de vencimento do ISS[^\d]*(\d{2}\/\d{2}\/\d{4})/i)
      if (issVencMatch) {
        const partes = issVencMatch[1].split('/')
        dados.vencimento = `${partes[2]}-${partes[1]}-${partes[0]}`
      }
    }

    // LOTE
    const loteMatch = texto.match(/LOTE\s*(?:DE\s+PROCESSAMENTO)?[:\s]*(\d+)/i)
    if (loteMatch) {
      dados.lote = loteMatch[1]
    }

    // PROTOCOLO
    const protocoloMatch = texto.match(/Identificador Nacional[:\s]*(\d+)/i)
    if (protocoloMatch) {
      dados.protocolo = protocoloMatch[1]
    }
    
    if (!dados.protocolo) {
      const protPatterns = [
        /PROTOCOLO[:\s]*(\d{10,15})/i,
        /Protocolo[:\s]*(\d{10,15})/i
      ]
      for (const pattern of protPatterns) {
        const match = texto.match(pattern)
        if (match) {
          dados.protocolo = match[1]
          break
        }
      }
    }

    // DISCRIMINAÇÃO
    const discrimSection = texto.match(/DISCRIMINA[ÇC][ÃA]O DE SERVI[ÇC]OS([\s\S]*?)(?=VALOR TOTAL|Contribui[cç][aã]o Previdenci[áa]ria|OUTRAS INFORMAÇ[ÕO]ES|$)/i)
    if (discrimSection) {
      let descricao = discrimSection[1].trim()
      descricao = descricao.replace(/^(?:-|\*|•|\d+\.)\s*/gm, '')
      descricao = descricao.replace(/\s+/g, ' ').trim()
      if (descricao.length > 10) {
        dados.discriminacao = descricao.substring(0, 500)
      }
    }
    
    if (!dados.discriminacao) {
      const descPatterns = [
        /Descri[cç][aã]o dos Servi[çc]os[:\s]*([^\n]{5,200})/i,
        /C[oó]digo do Servi[çc]o\s*(\d+)\s*-\s*([^\n]+)/i
      ]
      for (const pattern of descPatterns) {
        const match = texto.match(pattern)
        if (match) {
          dados.discriminacao = match[1]?.trim() || match[2]?.trim()
          break
        }
      }
    }

    // COMPETÊNCIA
    const mesRefMatch = texto.match(/atendimentos realizados no m[êe]s de ([^\s]+ \d{4})/i)
    if (mesRefMatch) {
      dados.competencia = mesRefMatch[1]
    }

    // VALIDAÇÃO
    if (dados.iss_valor && dados.valor_total && parseFloat(dados.iss_valor) > 0) {
      const issPercentual = (parseFloat(dados.iss_valor) / parseFloat(dados.valor_total)) * 100
      if (issPercentual > 10) {
        erros.push(`ISS (${issPercentual.toFixed(2)}%) parece alto para o valor total`)
      }
    }

    if (dados.cnpj_emitente && !dados.cnpj_emitente.match(/\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/)) {
      erros.push('CNPJ Emitente com formato inválido')
    }

    if (dados.cnpj_intermediario && !dados.cnpj_intermediario.match(/\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/)) {
      erros.push('CNPJ Intermediário com formato inválido')
    }

    setErrosValidacao(erros)
    
    console.log('✅ Dados extraídos:', dados)
    if (erros.length > 0) {
      console.warn('⚠️ Erros de validação:', erros)
    }
    
    return dados
  }

  // =============================================
  // PROCESSAR PDF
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
            console.log(`📄 Página ${i}/${paginasParaProcessar}`)
            const page = await pdf.getPage(i)
            const viewport = page.getViewport({ scale: 3.0 })
            const canvas = document.createElement('canvas')
            const context = canvas.getContext('2d')
            canvas.height = viewport.height
            canvas.width = viewport.width
            
            await page.render({ canvasContext: context, viewport: viewport }).promise
            
            const canvasProcessado = preprocessarImagem(canvas)
            const base64 = canvasProcessado.toDataURL('image/png').split(',')[1]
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
                  } else if (m.status === 'loading language') {
                    setOcrStatus('Carregando dicionário português...')
                  } else if (m.status === 'initializing tesseract') {
                    setOcrStatus('Inicializando OCR...')
                  }
                },
                tessedit_pageseg_mode: 6,
                tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,/-$R() ',
                preserve_interword_spaces: 1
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
  // PROCESSAR IMAGEM
  // =============================================
  const processarImagem = async (file) => {
    return new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = async () => {
        try {
          console.log('🖼️ Processando imagem...')
          
          const img = new Image()
          img.src = reader.result
          await new Promise((resolve) => { img.onload = resolve })
          
          const canvas = document.createElement('canvas')
          canvas.width = img.width * 2
          canvas.height = img.height * 2
          const ctx = canvas.getContext('2d')
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
          
          const canvasProcessado = preprocessarImagem(canvas)
          const blob = await new Promise(resolve => {
            canvasProcessado.toBlob(resolve, 'image/png')
          })
          
          const result = await Tesseract.recognize(
            blob,
            'por',
            {
              logger: (m) => {
                if (m.status === 'recognizing text') {
                  const progress = Math.round(m.progress * 100)
                  setOcrProgress(progress)
                  setOcrStatus(`Reconhecendo texto: ${progress}%`)
                } else if (m.status === 'loading language') {
                  setOcrStatus('Carregando dicionário português...')
                } else if (m.status === 'initializing tesseract') {
                  setOcrStatus('Inicializando OCR...')
                }
              },
              tessedit_pageseg_mode: 6,
              tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,/-$R() ',
              preserve_interword_spaces: 1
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
  // FALLBACK
  // =============================================
  const extrairDadosFallback = (file) => {
    console.log('⚠️ Usando fallback')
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
    setErrosValidacao([])
    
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
          iss_valor: dadosExtraidos.iss_valor || '0.00',
          inss_valor: dadosExtraidos.inss_valor || '0.00',
          irrf_valor: dadosExtraidos.irrf_valor || '0.00',
          csll_valor: dadosExtraidos.csll_valor || '0.00',
          cofins_valor: dadosExtraidos.cofins_valor || '0.00',
          pis_valor: dadosExtraidos.pis_valor || '0.00',
          protocolo: dadosExtraidos.protocolo || prev.protocolo,
          lote: dadosExtraidos.lote || prev.lote,
          vencimento: dadosExtraidos.vencimento || prev.vencimento,
          discriminacao: dadosExtraidos.discriminacao || prev.discriminacao
        }))
        
        setPreviewData(dadosExtraidos)
        
        const camposEncontrados = Object.keys(dadosExtraidos).filter(k => dadosExtraidos[k] && k !== 'discriminacao' && k !== 'competencia').length
        if (camposEncontrados > 1) {
          setModoSelecao(true)
        } else {
          setShowPreview(true)
        }
      } else {
        void swalInfo('Aviso', 'Nenhum dado relevante foi encontrado no arquivo. Verifique se a imagem está legível.')
      }
    } catch (error) {
      console.error('Erro no processamento:', error)
      void swalInfo('Aviso', 'Erro ao processar o arquivo: ' + error.message)
    } finally {
      setProcessing(false)
      setOcrProgress(0)
      setTimeout(() => setOcrStatus(''), 2000)
    }
  }

  const aplicarCamposSelecionados = (selecao) => {
    setFormData(prev => ({
      ...prev,
      nota_fiscal: selecao.nota_fiscal || prev.nota_fiscal,
      codigo_verificacao: selecao.codigo_verificacao || prev.codigo_verificacao,
      data_emissao: selecao.data_emissao || prev.data_emissao,
      hora_emissao: selecao.hora_emissao || prev.hora_emissao,
      valor_total: selecao.valor_total || prev.valor_total,
      cnpj_emitente: selecao.cnpj_emitente || prev.cnpj_emitente,
      nome_emitente: selecao.nome_emitente || prev.nome_emitente,
      inscricao_municipal_emitente: selecao.inscricao_municipal_emitente || prev.inscricao_municipal_emitente,
      cnpj_intermediario: selecao.cnpj_intermediario || prev.cnpj_intermediario,
      nome_intermediario: selecao.nome_intermediario || prev.nome_intermediario,
      iss_valor: selecao.iss_valor || '0.00',
      inss_valor: selecao.inss_valor || '0.00',
      irrf_valor: selecao.irrf_valor || '0.00',
      csll_valor: selecao.csll_valor || '0.00',
      cofins_valor: selecao.cofins_valor || '0.00',
      pis_valor: selecao.pis_valor || '0.00',
      protocolo: selecao.protocolo || prev.protocolo,
      lote: selecao.lote || prev.lote,
      vencimento: selecao.vencimento || prev.vencimento,
      discriminacao: selecao.discriminacao || prev.discriminacao
    }))
    setModoSelecao(false)
    setShowPreview(true)
  }

  // =============================================
  // HANDLE SUBMIT
  // =============================================
  const handleSubmit = async (e) => {
    e.preventDefault()
    
    if (!formData.nota_fiscal) {
      void swalInfo('Aviso', 'Informe o número da nota fiscal')
      return
    }
    
    setSaving(true)
    
    try {
      let arquivoUrl = null
      let anexoId = null
      
      if (formData.arquivo) {
        console.log('📤 Enviando arquivo...')
        
        const fileExt = formData.arquivo.name.split('.').pop()
        const fileName = `${conciliacao.tenant_id}/notas_fiscais/${Date.now()}_${formData.nota_fiscal}.${fileExt}`
        
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('anexos')
          .upload(fileName, formData.arquivo, {
            cacheControl: '3600',
            upsert: false
          })
        
        if (uploadError) throw uploadError
        
        const { data: { publicUrl } } = supabase.storage
          .from('anexos')
          .getPublicUrl(fileName)
        
        arquivoUrl = publicUrl
        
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
          
          if (anexoId) {
            await supabase
              .from('anexos')
              .update({ conciliacao_id: concId })
              .eq('id', anexoId)
          }
        }
      }
      
      void swalInfo('Aviso', `Nota fiscal ${formData.nota_fiscal} salva!\n${conciliacoesAtualizadas} conciliação(ões) atualizada(s).`)
      navigate('/conciliacao')
      
    } catch (error) {
      console.error('❌ Erro ao salvar:', error)
      void swalInfo('Aviso', 'Erro ao salvar nota fiscal: ' + error.message)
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
        {/* Upload OCR */}
        <div className="bg-white rounded-lg border p-4 mb-4">
          <h3 className="font-medium text-sm mb-3 flex items-center gap-2">
            <Scan className="w-4 h-4 text-blue-600" />
            Upload da NFS-e (OCR com Pré-processamento)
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
                    onClick={() => { setFormData({...formData, arquivo: null}); setPreviewData(null); setExtractedFields({}); setErrosValidacao([]) }}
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
                {errosValidacao.length > 0 && (
                  <div className="mt-3 p-2 bg-yellow-50 border border-yellow-200 rounded-lg text-left">
                    <p className="text-xs font-medium text-yellow-700 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" />
                      Avisos de validação:
                    </p>
                    <ul className="text-xs text-yellow-600 mt-1 list-disc list-inside">
                      {errosValidacao.map((erro, idx) => (
                        <li key={idx}>{erro}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Upload className="w-10 h-10 text-gray-400 mx-auto mb-3" />
                <p className="text-sm text-gray-600 mb-2">Clique para selecionar PDF ou imagem</p>
                <p className="text-xs text-gray-400 mb-4">
                  <span className="font-medium text-green-600">✓ OCR com pré-processamento</span><br />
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

        {/* Seleção de Conciliações */}
        <div className="bg-white rounded-lg border p-4 mb-4">
          <h3 className="font-medium text-sm mb-3 flex items-center gap-2">
            <Layers className="w-4 h-4 text-purple-600" />
            Conciliações do Mesmo Convênio que Compõem a Nota Fiscal
          </h3>
          
          <div className="bg-gray-50 rounded-lg p-4">
            {conciliacoesSelecionadas.length === 0 ? (
              <div className="text-center py-4">
                <p className="text-sm text-gray-500 mb-2">Nenhuma conciliação selecionada</p>
                <p className="text-xs text-gray-400 mb-2">Convênio: <strong>{conciliacao?.convenios?.nome}</strong></p>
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
              <label className="block text-xs font-medium mb-1">Inscrição Municipal Emitente</label>
              <input 
                type="text" 
                value={formData.inscricao_municipal_emitente} 
                onChange={(e) => setFormData({...formData, inscricao_municipal_emitente: e.target.value})} 
                className="w-full px-3 py-2 border rounded-lg text-sm" 
                placeholder="Ex: 1.545.646-3"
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

          <div className="mt-4 grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">ISS (R$)</label>
              <input 
                type="number" 
                step="0.01" 
                value={formData.iss_valor} 
                onChange={(e) => setFormData({...formData, iss_valor: e.target.value})} 
                className="w-full px-3 py-2 border rounded-lg text-sm" 
                placeholder="0,00"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">INSS (R$)</label>
              <input 
                type="number" 
                step="0.01" 
                value={formData.inss_valor} 
                onChange={(e) => setFormData({...formData, inss_valor: e.target.value})} 
                className="w-full px-3 py-2 border rounded-lg text-sm" 
                placeholder="0,00"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">IRRF (R$)</label>
              <input 
                type="number" 
                step="0.01" 
                value={formData.irrf_valor} 
                onChange={(e) => setFormData({...formData, irrf_valor: e.target.value})} 
                className="w-full px-3 py-2 border rounded-lg text-sm" 
                placeholder="0,00"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">CSLL (R$)</label>
              <input 
                type="number" 
                step="0.01" 
                value={formData.csll_valor} 
                onChange={(e) => setFormData({...formData, csll_valor: e.target.value})} 
                className="w-full px-3 py-2 border rounded-lg text-sm" 
                placeholder="0,00"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">COFINS (R$)</label>
              <input 
                type="number" 
                step="0.01" 
                value={formData.cofins_valor} 
                onChange={(e) => setFormData({...formData, cofins_valor: e.target.value})} 
                className="w-full px-3 py-2 border rounded-lg text-sm" 
                placeholder="0,00"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">PIS (R$)</label>
              <input 
                type="number" 
                step="0.01" 
                value={formData.pis_valor} 
                onChange={(e) => setFormData({...formData, pis_valor: e.target.value})} 
                className="w-full px-3 py-2 border rounded-lg text-sm" 
                placeholder="0,00"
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
              <FiltrosConciliacoes 
                filtros={filtros}
                onChange={handleFiltroChange}
                onClear={limparFiltros}
                total={totalFiltrosAtivos}
                unidadesDisponiveis={unidadesDisponiveis}
              />

              {loadingConciliacoes ? (
                <div className="flex justify-center py-8">
                  <Loader className="w-8 h-8 animate-spin text-purple-600" />
                </div>
              ) : conciliacoesFiltradas.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-gray-500">Nenhuma conciliação encontrada com os filtros aplicados</p>
                  <p className="text-xs text-gray-400 mt-1">Tente ajustar os filtros</p>
                  {totalFiltrosAtivos > 0 && (
                    <button
                      onClick={limparFiltros}
                      className="mt-3 text-sm text-purple-600 hover:text-purple-800 flex items-center gap-1 mx-auto"
                    >
                      <RefreshCw className="w-3 h-3" /> Limpar filtros
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={toggleSelecionarTodos}
                        className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-800"
                      >
                        {selecionarTodos ? (
                          <CheckSquare className="w-4 h-4 text-purple-600" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                        {selecionarTodos ? 'Desmarcar todos' : 'Selecionar todos'}
                      </button>
                      <span className="text-xs text-gray-400">
                        ({conciliacoesFiltradas.length} itens)
                      </span>
                    </div>
                    <div className="text-xs text-gray-400">
                      Selecionados: {conciliacoesSelecionadas.length}
                    </div>
                  </div>

                  {conciliacoesFiltradas.map((conc) => {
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
                          <div className="ml-7 mt-1 flex flex-wrap gap-3">
                            <span className="text-xs text-gray-400">
                              <Hash className="w-3 h-3 inline mr-1" />
                              Lote: {conc.numero_lote || 'N/A'}
                            </span>
                            <span className="text-xs text-gray-400">
                              <Calendar className="w-3 h-3 inline mr-1" />
                              Competência: {conc.data_competencia ? new Date(conc.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-green-600">
                            R$ {(conc.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </p>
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
                  <p className="text-lg font-bold text-emerald-800">R$ {parseFloat(extractedFields.valor_total).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                </div>
              )}
              
              <div className="grid grid-cols-2 gap-3">
                {extractedFields.data_emissao && (
                  <div className="bg-gray-50 rounded-lg p-3">
                    <label className="block text-xs font-medium text-gray-600 mb-1">Data Emissão</label>
                    <p className="font-medium">{new Date(extractedFields.data_emissao + 'T00:00:00').toLocaleDateString('pt-BR')}</p>
                  </div>
                )}
                
                {extractedFields.hora_emissao && (
                  <div className="bg-gray-50 rounded-lg p-3">
                    <label className="block text-xs font-medium text-gray-600 mb-1">Hora Emissão</label>
                    <p className="font-medium">{extractedFields.hora_emissao}</p>
                  </div>
                )}
                
                {extractedFields.protocolo && (
                  <div className="bg-gray-50 rounded-lg p-3">
                    <label className="block text-xs font-medium text-gray-600 mb-1">Protocolo</label>
                    <p className="font-mono text-sm break-all">{extractedFields.protocolo}</p>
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
                
                {extractedFields.nome_emitente && (
                  <div className="bg-gray-50 rounded-lg p-3">
                    <label className="block text-xs font-medium text-gray-600 mb-1">Nome Emitente</label>
                    <p className="font-medium">{extractedFields.nome_emitente}</p>
                  </div>
                )}
                
                {extractedFields.inscricao_municipal_emitente && (
                  <div className="bg-gray-50 rounded-lg p-3">
                    <label className="block text-xs font-medium text-gray-600 mb-1">Inscrição Municipal</label>
                    <p className="font-medium">{extractedFields.inscricao_municipal_emitente}</p>
                  </div>
                )}
                
                {extractedFields.cnpj_intermediario && (
                  <div className="bg-gray-50 rounded-lg p-3">
                    <label className="block text-xs font-medium text-gray-600 mb-1">CNPJ Intermediário</label>
                    <p className="font-mono text-sm">{extractedFields.cnpj_intermediario}</p>
                  </div>
                )}
                
                {extractedFields.nome_intermediario && (
                  <div className="bg-gray-50 rounded-lg p-3">
                    <label className="block text-xs font-medium text-gray-600 mb-1">Nome Intermediário</label>
                    <p className="font-medium">{extractedFields.nome_intermediario}</p>
                  </div>
                )}
                
                {extractedFields.vencimento && (
                  <div className="bg-gray-50 rounded-lg p-3">
                    <label className="block text-xs font-medium text-gray-600 mb-1">Vencimento</label>
                    <p className="font-medium">{new Date(extractedFields.vencimento + 'T00:00:00').toLocaleDateString('pt-BR')}</p>
                  </div>
                )}
                
                {extractedFields.competencia && (
                  <div className="bg-gray-50 rounded-lg p-3 col-span-2">
                    <label className="block text-xs font-medium text-gray-600 mb-1">Competência</label>
                    <p className="font-medium">{extractedFields.competencia}</p>
                  </div>
                )}
              </div>
              
              {(extractedFields.iss_valor || extractedFields.inss_valor || extractedFields.irrf_valor || 
                extractedFields.csll_valor || extractedFields.cofins_valor || extractedFields.pis_valor) && (
                <div className="bg-gray-50 rounded-lg p-3">
                  <label className="block text-xs font-medium text-gray-600 mb-2">Tributos</label>
                  <div className="grid grid-cols-3 gap-2">
                    {extractedFields.iss_valor && parseFloat(extractedFields.iss_valor) > 0 && (
                      <div className="bg-white rounded p-2 text-center border border-gray-200">
                        <p className="text-xs text-gray-500">ISS</p>
                        <p className="font-semibold text-sm">R$ {parseFloat(extractedFields.iss_valor).toFixed(2)}</p>
                      </div>
                    )}
                    {extractedFields.inss_valor && parseFloat(extractedFields.inss_valor) > 0 && (
                      <div className="bg-white rounded p-2 text-center border border-gray-200">
                        <p className="text-xs text-gray-500">INSS</p>
                        <p className="font-semibold text-sm">R$ {parseFloat(extractedFields.inss_valor).toFixed(2)}</p>
                      </div>
                    )}
                    {extractedFields.irrf_valor && parseFloat(extractedFields.irrf_valor) > 0 && (
                      <div className="bg-white rounded p-2 text-center border border-gray-200">
                        <p className="text-xs text-gray-500">IRRF</p>
                        <p className="font-semibold text-sm">R$ {parseFloat(extractedFields.irrf_valor).toFixed(2)}</p>
                      </div>
                    )}
                    {extractedFields.csll_valor && parseFloat(extractedFields.csll_valor) > 0 && (
                      <div className="bg-white rounded p-2 text-center border border-gray-200">
                        <p className="text-xs text-gray-500">CSLL</p>
                        <p className="font-semibold text-sm">R$ {parseFloat(extractedFields.csll_valor).toFixed(2)}</p>
                      </div>
                    )}
                    {extractedFields.cofins_valor && parseFloat(extractedFields.cofins_valor) > 0 && (
                      <div className="bg-white rounded p-2 text-center border border-gray-200">
                        <p className="text-xs text-gray-500">COFINS</p>
                        <p className="font-semibold text-sm">R$ {parseFloat(extractedFields.cofins_valor).toFixed(2)}</p>
                      </div>
                    )}
                    {extractedFields.pis_valor && parseFloat(extractedFields.pis_valor) > 0 && (
                      <div className="bg-white rounded p-2 text-center border border-gray-200">
                        <p className="text-xs text-gray-500">PIS</p>
                        <p className="font-semibold text-sm">R$ {parseFloat(extractedFields.pis_valor).toFixed(2)}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}
              
              {extractedFields.discriminacao && (
                <div className="bg-gray-50 rounded-lg p-3">
                  <label className="block text-xs font-medium text-gray-600 mb-1">Discriminação</label>
                  <p className="text-sm whitespace-pre-wrap">{extractedFields.discriminacao}</p>
                </div>
              )}

              {errosValidacao.length > 0 && (
                <div className="bg-yellow-50 rounded-lg p-3 border border-yellow-200">
                  <p className="text-xs font-medium text-yellow-700 flex items-center gap-1 mb-1">
                    <AlertTriangle className="w-3 h-3" />
                    Avisos de validação:
                  </p>
                  <ul className="text-xs text-yellow-600 list-disc list-inside">
                    {errosValidacao.map((erro, idx) => (
                      <li key={idx}>{erro}</li>
                    ))}
                  </ul>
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

      {/* Modal Preview */}
      {showPreview && previewData && !modoSelecao && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4">
          <div className="max-h-[calc(100dvh-1rem)] w-full overflow-y-auto rounded-xl bg-white p-4 shadow-2xl sm:max-w-md sm:p-6">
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
                <p><strong className="text-gray-700">Data:</strong> {new Date(previewData.data_emissao + 'T00:00:00').toLocaleDateString('pt-BR')}</p>
              )}
              {previewData.valor_total && (
                <p><strong className="text-gray-700">Valor:</strong> R$ {parseFloat(previewData.valor_total).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
              )}
              {previewData.protocolo && (
                <p><strong className="text-gray-700">Protocolo:</strong> {previewData.protocolo}</p>
              )}
              {previewData.competencia && (
                <p><strong className="text-gray-700">Competência:</strong> {previewData.competencia}</p>
              )}
            </div>
            {errosValidacao.length > 0 && (
              <div className="mt-3 p-2 bg-yellow-50 border border-yellow-200 rounded-lg">
                <p className="text-xs text-yellow-700 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  {errosValidacao.length} aviso(s) de validação
                </p>
              </div>
            )}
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
        
        .animate-fadeIn {
          animation: fadeIn 0.2s ease-out;
        }
      `}</style>
    </div>
  )
}
