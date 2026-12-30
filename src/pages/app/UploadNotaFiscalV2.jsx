import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useLocation } from 'react-router-dom'
import * as pdfjsLib from 'pdfjs-dist'
import * as Tesseract from 'tesseract.js'
import { ArrowLeft, Check, CheckCircle, CheckSquare, Clock, Edit, File, Filter, Hash, Image, Loader, RefreshCw, Save, Scan, Sparkles, Square, X } from 'lucide-react'
import { UnidadeClinicaIcon as Building2, AgendaClinicaIcon as Calendar, FinanceiroClinicoIcon as DollarSign, DocumentoClinicoIcon as FileText, NotaFiscalIcon as Receipt, ImportarDemonstrativoIcon as Upload, FinanceiroClinicoIcon as Wallet } from '../../components/layout/MedSyncCoreIcons'
import { ConvenioCardIcon as CreditCard, LoteGuiasIcon as Layers, GuiaAutorizadaIcon as ShieldCheck } from '../../components/layout/MedSyncTissIcons'
import { swalConfirmText, swalInfo } from '../../lib/swal'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import { confirmarAcessoUnidadeNF } from '../../services/clinicaNotasFiscaisService'
import { notasDaConciliacao, mesmoEscopoFiscal, normalizarNumeroNF, notaNumero, STATUS_LOTE_NF } from '../../lib/clinica/notasFiscais.js'
import { abrirAnexoPrivado, uploadAnexoPrivado } from '../../services/anexosService'
import { extractNotaFiscalFields, notaFiscalConfidence, pdfItemsToLayoutText } from '../../lib/notaFiscalOcr'
import { consultarNfseFiscal, deveUsarFallbackDocumento } from '../../services/nfseFiscalService'

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString()

const TAX_KEYS = ['iss', 'inss', 'irrf', 'csll', 'cofins', 'pis']
const vazio = {
  nota_fiscal: '', codigo_verificacao: '', data_emissao: '', hora_emissao: '', valor_total: '',
  cnpj_emitente: '', nome_emitente: '', inscricao_municipal_emitente: '', cnpj_intermediario: '',
  nome_intermediario: '', iss_valor: '', inss_valor: '', irrf_valor: '', csll_valor: '',
  cofins_valor: '', pis_valor: '', protocolo: '', lote: '', vencimento: '', discriminacao: '', arquivo: null,
}

const moeda = (value) => Number(value || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const parseMoney = (value) => {
  if (value === '' || value === null || value === undefined) return null
  let text = String(value).trim().replace(/R\$/gi, '').replace(/\s/g, '')
  if (text.includes(',') && text.includes('.')) text = text.replace(/\./g, '').replace(',', '.')
  else if (text.includes(',')) text = text.replace(',', '.')
  const parsed = Number(text)
  return Number.isFinite(parsed) ? parsed : null
}

const normalizarData = (value) => {
  if (!value) return ''
  const text = String(value).trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text
  const m = text.match(/(\d{2})[/-](\d{2})[/-](\d{4})/)
  return m ? `${m[3]}-${m[2]}-${m[1]}` : ''
}

const limparTextoOcr = (texto) => String(texto || '')
  .replace(/\r/g, '\n')
  .replace(/[|¦]/g, ' ')
  .replace(/[ \t]+/g, ' ')
  .replace(/\n{3,}/g, '\n\n')

const firstMatch = (text, patterns) => {
  for (const pattern of patterns) {
    const match = text.match(pattern)
    if (match) return match
  }
  return null
}

const _extractNf = (texto) => {
  const t = limparTextoOcr(texto)
  const result = {}

  const numero = firstMatch(t, [
    /N[uú]mero\s+(?:da\s+)?(?:NFS[-\s]?e|Nota(?:\s+Fiscal)?)[^\d]{0,25}(\d{2,15})/i,
    /(?:NFS[-\s]?e|Nota Fiscal)[^\d]{0,25}(\d{3,15})/i,
    /N[º°o]\s*[:.-]?\s*(\d{3,15})/i,
    /(?:NF|NFS)\s*[-:]\s*(\d{3,15})/i,
  ])
  if (numero) result.nota_fiscal = numero[1].replace(/^0+/, '') || numero[1]

  const codigo = firstMatch(t, [
    /C[oó]digo\s+(?:de\s+)?Verifica[cç][aã]o\s*[:-]?\s*([A-Z0-9][A-Z0-9./-]{3,30})/i,
    /Verifica[cç][aã]o\s*[:-]?\s*([A-Z0-9][A-Z0-9./-]{3,30})/i,
  ])
  if (codigo) result.codigo_verificacao = codigo[1].replace(/[.,;]+$/, '').toUpperCase()

  const dataHora = firstMatch(t, [
    /Data\s+e\s+Hora\s+de\s+Emiss[aã]o\s*[:-]?\s*(\d{2}[/-]\d{2}[/-]\d{4})\s*(?:[àa]s?)?\s*(\d{2}:\d{2}(?::\d{2})?)/i,
    /Emiss[aã]o\s*[:-]?\s*(\d{2}[/-]\d{2}[/-]\d{4})\s*(\d{2}:\d{2}(?::\d{2})?)/i,
  ])
  if (dataHora) {
    result.data_emissao = normalizarData(dataHora[1])
    result.hora_emissao = dataHora[2].slice(0, 5)
  }
  if (!result.data_emissao) {
    const data = firstMatch(t, [
      /(?:Data\s+(?:da\s+)?Emiss[aã]o|Emitida?\s+em|Emiss[aã]o)\s*[:-]?\s*(\d{2}[/-]\d{2}[/-]\d{4})/i,
      /Data\s+de\s+Gera[cç][aã]o\s*[:-]?\s*(\d{2}[/-]\d{2}[/-]\d{4})/i,
    ])
    if (data) result.data_emissao = normalizarData(data[1])
  }

  const valor = firstMatch(t, [
    /VALOR\s+TOTAL\s+DO\s+SERVI[ÇC]O[^\dR$]{0,25}(?:R\$)?\s*([\d.]+,\d{2})/i,
    /VALOR\s+TOTAL\s+COBRADO[^\dR$]{0,25}(?:R\$)?\s*([\d.]+,\d{2})/i,
    /VALOR\s+(?:DOS|DO)\s+SERVI[ÇC]OS?[^\dR$]{0,25}(?:R\$)?\s*([\d.]+,\d{2})/i,
    /VALOR\s+(?:DA\s+)?NFS[-\s]?E[^\dR$]{0,25}(?:R\$)?\s*([\d.]+,\d{2})/i,
    /VALOR\s+TOTAL[^\dR$]{0,25}(?:R\$)?\s*([\d.]+,\d{2})/i,
  ])
  if (valor) result.valor_total = String(parseMoney(valor[1]) ?? '')

  const protocolo = firstMatch(t, [
    /Identificador\s+Nacional\s*[:-]?\s*(\d{6,20})/i,
    /PROTOCOLO\s*[:-]?\s*(\d{6,20})/i,
  ])
  if (protocolo) result.protocolo = protocolo[1]

  const lote = firstMatch(t, [
    /LOTE\s*(?:DE\s+PROCESSAMENTO)?\s*[:-]?\s*(\d{2,20})/i,
    /N[uú]mero\s+do\s+Lote\s*[:-]?\s*(\d{2,20})/i,
  ])
  if (lote) result.lote = lote[1]

  const venc = firstMatch(t, [
    /Vencimento\s*[:-]?\s*(\d{2}[/-]\d{2}[/-]\d{4})/i,
    /Data\s+de\s+Vencimento(?:\s+do\s+ISS)?[^\d]*(\d{2}[/-]\d{2}[/-]\d{4})/i,
  ])
  if (venc) result.vencimento = normalizarData(venc[1])

  const prestador = firstMatch(t, [
    /PRESTADOR\s+DE\s+SERVI[ÇC]OS([\s\S]*?)(?=TOMADOR\s+DE\s+SERVI[ÇC]OS|INTERMEDI[ÁA]RIO|DISCRIMINA[ÇC][ÃA]O|$)/i,
    /(?:DADOS\s+DO\s+)?EMITENTE([\s\S]*?)(?=TOMADOR|DESTINAT[ÁA]RIO|DISCRIMINA[ÇC][ÃA]O|$)/i,
  ])?.[1] || ''
  const tomador = firstMatch(t, [
    /TOMADOR\s+DE\s+SERVI[ÇC]OS([\s\S]*?)(?=INTERMEDI[ÁA]RIO|DISCRIMINA[ÇC][ÃA]O|SERVI[ÇC]OS|$)/i,
    /(?:DADOS\s+DO\s+)?TOMADOR([\s\S]*?)(?=DISCRIMINA[ÇC][ÃA]O|SERVI[ÇC]OS|$)/i,
  ])?.[1] || ''

  const cnpjPrestador = firstMatch(prestador, [/(?:CPF\s*\/\s*CNPJ|CNPJ)\s*[:-]?\s*([\d./-]{11,22})/i])
  if (cnpjPrestador) result.cnpj_emitente = cnpjPrestador[1].replace(/\s/g, '').trim()
  const nomePrestador = firstMatch(prestador, [/(?:Nome\s*\/\s*Raz[aã]o\s+Social|Raz[aã]o\s+Social|Nome)\s*[:-]?\s*([^\n]{3,120})/i])
  if (nomePrestador) result.nome_emitente = nomePrestador[1].trim()
  const im = firstMatch(prestador, [/Inscri[cç][aã]o\s+Municipal\s*[:-]?\s*([\d./-]+)/i])
  if (im) result.inscricao_municipal_emitente = im[1].trim()

  const cnpjTomador = firstMatch(tomador, [/(?:CPF\s*\/\s*CNPJ|CNPJ)\s*[:-]?\s*([\d./-]{11,22})/i])
  if (cnpjTomador) result.cnpj_intermediario = cnpjTomador[1].replace(/\s/g, '').trim()
  const nomeTomador = firstMatch(tomador, [/(?:Nome\s*\/\s*Raz[aã]o\s+Social|Raz[aã]o\s+Social|Nome)\s*[:-]?\s*([^\n]{3,120})/i])
  if (nomeTomador) result.nome_intermediario = nomeTomador[1].trim()

  const tributos = {
    iss_valor: [/Valor\s+do\s+ISS(?:\s*\(R\$\))?[^\d]{0,20}([\d.]+,\d{2})/i, /\bISS\b[^\d]{0,20}([\d.]+,\d{2})/i],
    inss_valor: [/Contribui[cç][aã]o\s+Previdenci[áa]ria(?:\s*-\s*Retida)?(?:\s*\(R\$\))?[^\d]{0,20}([\d.]+,\d{2})/i, /\bINSS\b[^\d]{0,20}([\d.]+,\d{2})/i],
    irrf_valor: [/\bIRRF\b(?:\s*\(R\$\))?[^\d]{0,20}([\d.]+,\d{2})/i],
    csll_valor: [/\bCSLL\b(?:\s*\(R\$\))?[^\d]{0,20}([\d.]+,\d{2})/i],
    cofins_valor: [/\bCOFINS\b(?:\s*\(R\$\))?[^\d]{0,20}([\d.]+,\d{2})/i],
    pis_valor: [/\bPIS(?:\s*\/\s*PASEP)?\b(?:\s*\(R\$\))?[^\d]{0,20}([\d.]+,\d{2})/i],
  }
  Object.entries(tributos).forEach(([key, patterns]) => {
    const match = firstMatch(t, patterns)
    if (match) result[key] = String(parseMoney(match[1]) ?? '')
  })

  const discr = firstMatch(t, [
    /DISCRIMINA[ÇC][ÃA]O\s+DE\s+SERVI[ÇC]OS([\s\S]*?)(?=VALOR\s+TOTAL|TRIBUT|OUTRAS\s+INFORMA|$)/i,
    /DESCRI[ÇC][ÃA]O\s+(?:DOS\s+)?SERVI[ÇC]OS\s*[:-]?([\s\S]*?)(?=VALOR\s+TOTAL|TRIBUT|OUTRAS\s+INFORMA|$)/i,
  ])
  if (discr) result.discriminacao = discr[1].replace(/^(?:-|\*|•|\d+\.)\s*/gm, '').replace(/\s+/g, ' ').trim().slice(0, 1000)

  return result
}

const preprocessarCanvas = (canvas) => {
  const ctx = canvas.getContext('2d')
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const data = imageData.data
  for (let i = 0; i < data.length; i += 4) {
    const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
    const enhanced = gray < 105 ? gray * 0.55 : gray > 185 ? Math.min(255, gray * 1.12) : gray * 1.03
    data[i] = enhanced
    data[i + 1] = enhanced
    data[i + 2] = enhanced
  }
  ctx.putImageData(imageData, 0, 0)
  return canvas
}

const fromNota = (nota, convenio) => {
  const n = nota && typeof nota === 'object' && !Array.isArray(nota) ? nota : {}
  const trib = n.tributos && typeof n.tributos === 'object' ? n.tributos : {}
  return {
    ...vazio,
    nota_fiscal: typeof nota === 'string' ? nota : (n.numero || ''), codigo_verificacao: n.codigo_verificacao || '',
    data_emissao: n.data_emissao || n.dataEmissao || '', hora_emissao: n.hora_emissao || '', valor_total: n.valor_total ?? '',
    cnpj_emitente: n.emitente?.cnpj || '', nome_emitente: n.emitente?.nome || '', inscricao_municipal_emitente: n.emitente?.inscricao_municipal || '',
    cnpj_intermediario: n.intermediario?.cnpj || convenio?.cnpj || '', nome_intermediario: n.intermediario?.nome || convenio?.nome || '',
    iss_valor: trib.iss ?? '', inss_valor: trib.inss ?? '', irrf_valor: trib.irrf ?? '', csll_valor: trib.csll ?? '',
    cofins_valor: trib.cofins ?? '', pis_valor: trib.pis ?? '', protocolo: n.protocolo || '', lote: n.lote || '',
    vencimento: n.vencimento || '', discriminacao: n.discriminacao || '', arquivo: null,
  }
}

export default function UploadNotaFiscalV2() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const clinica = pathname.startsWith('/clinica/')
  const { tenantAtual, unidadeAtual } = useTenant()
  const tenantId = tenantAtual?.id
  const unidadeId = unidadeAtual?.id
  const backHref = clinica ? '/clinica/lotes-tiss?nf=todas' : '/conciliacao'
  const [fontesNF, setFontesNF] = useState([])
  const [fonteNF, setFonteNF] = useState('')
  const [erroEscopo, setErroEscopo] = useState(false)
  const fileInputRef = useRef(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [ocrProgress, setOcrProgress] = useState(0)
  const [conciliacao, setConciliacao] = useState(null)
  const [formData, setFormData] = useState(vazio)
  const [notasDraft, setNotasDraft] = useState([vazio])
  const [snapshotNotas, setSnapshotNotas] = useState([vazio])
  const [notaAtiva, setNotaAtiva] = useState(0)
  const [snapshot, setSnapshot] = useState(vazio)
  const [editando, setEditando] = useState(false)
  const [tab, setTab] = useState('dados')
  const [ocrData, setOcrData] = useState(null)
  const [showOcr, setShowOcr] = useState(false)
  const [selecionaveis, setSelecionaveis] = useState([])
  const [selecionadas, setSelecionadas] = useState([])
  const [showLinks, setShowLinks] = useState(false)
  const [filtros, setFiltros] = useState({ competencia: '', lote: '', unidadeId: '' })
  const [selecionarTodos, setSelecionarTodos] = useState(false)

  const notaExistente = conciliacao?.metadata?.nota_fiscal
  const notasExistentes = Array.isArray(conciliacao?.metadata?.notas_fiscais) && conciliacao.metadata.notas_fiscais.length ? conciliacao.metadata.notas_fiscais : (notaExistente ? [notaExistente] : [])
  const temNota = notasExistentes.some((nota) => Boolean(typeof nota === 'string' ? nota.trim() : nota?.numero || nota?.url_arquivo || nota?.storage_path))
  const somenteVisualizacao = temNota && !editando
  const selectedIds = useMemo(() => new Set(selecionadas.map((c) => c.id)), [selecionadas])
  const unidadesDisponiveis = useMemo(() => {
    const map = new Map()
    selecionaveis.forEach((c) => { if (c.unidades?.id) map.set(c.unidades.id, c.unidades) })
    return [...map.values()].sort((a, b) => String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR'))
  }, [selecionaveis])
  const filtrosAtivos = Object.values(filtros).filter(Boolean).length
  const filtradas = useMemo(() => selecionaveis.filter((c) => {
    if (filtros.competencia) {
      const competencia = String(c.data_competencia || '').slice(0, 7)
      if (competencia !== filtros.competencia) return false
    }
    if (filtros.lote && !String(c.numero_lote || '').toLowerCase().includes(filtros.lote.trim().toLowerCase())) return false
    if (filtros.unidadeId && c.unidades?.id !== filtros.unidadeId) return false
    return true
  }), [selecionaveis, filtros])

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        setLoading(true)
        setErroEscopo(false); setConciliacao(null); setSelecionadas([]); setSelecionaveis([]); setFontesNF([]); setFonteNF('')
        const { data, error } = await supabase.from('conciliacoes')
          .select('*, unidades(id,nome,cnpj,cidade,uf), convenios(id,nome,cnpj)')
          .eq('id', id).single()
        if (error) throw error
        if (!alive) return
        if (clinica) {
          if (!tenantId || data.tenant_id !== tenantId || !data.unidade_id || (unidadeId && data.unidade_id !== unidadeId) || !data.metadata?.clinica_lote_id) throw new Error('Conciliação fora do escopo clínico.')
          if(!await confirmarAcessoUnidadeNF(data.unidade_id))throw new Error('Acesso à unidade não autorizado.')
          const {data:lote,error:loteError}=await supabase.from('clinica_lotes_tiss').select('id,tenant_id,unidade_id,convenio_id,status')
            .eq('id',data.metadata.clinica_lote_id).eq('tenant_id',tenantId).maybeSingle()
          if(loteError || !mesmoEscopoFiscal(data,lote) || !STATUS_LOTE_NF.includes(lote.status)) throw new Error('Lote clínico não integrado ou fora da unidade.')
          if (!alive) return
        }
        setConciliacao(data)
        const existentes = Array.isArray(data?.metadata?.notas_fiscais) && data.metadata.notas_fiscais.length ? data.metadata.notas_fiscais : (data?.metadata?.nota_fiscal ? [data.metadata.nota_fiscal] : [])
        const bases = (existentes.length ? existentes : [{}]).map((nota) => { const base = fromNota(nota, data?.convenios); if (!base.data_emissao) base.data_emissao = new Date().toISOString().slice(0, 10); return base })
        setNotasDraft(bases); setSnapshotNotas(bases); setNotaAtiva(0); setFormData(bases[0]); setSnapshot(bases[0])

        if (data?.tenant_id && data?.convenio_id) {
          let consultaOutras = supabase.from('conciliacoes')
            .select('id, tenant_id, unidade_id, convenio_id, numero_lote, valor_cobrado, data_competencia, status, metadata, unidades(id,nome), convenios(id,nome)')
            .eq('tenant_id', data.tenant_id).eq('convenio_id', data.convenio_id).neq('id', id)
             .order('data_competencia', { ascending: false })
          if(clinica) consultaOutras=consultaOutras.eq('unidade_id',data.unidade_id).neq('status','cancelada')
          else consultaOutras=consultaOutras.in('status',['processada','conciliada','pendente','paga'])
          const outras = []
          for(let offset=0;;offset+=200) {
            const {data:pagina,error:outrasError}=await consultaOutras.order('id').range(offset,offset+(clinica?199:999))
            if(outrasError) throw outrasError
            outras.push(...(pagina||[]))
            if(!clinica || (pagina||[]).length<200) break
          }
          if (!alive) return
          if(clinica) setFontesNF(outras.filter(c=>mesmoEscopoFiscal(data,c)&&notasDaConciliacao(c.metadata).length))
          setSelecionaveis((outras || []).filter((c) => {
            if (clinica) return mesmoEscopoFiscal(data,c) && Boolean(c.metadata?.clinica_lote_id) && !notasDaConciliacao(c.metadata).length
            const nf = c.metadata?.nota_fiscal
            if (!nf) return true
            if (typeof nf === 'string') return !nf.trim()
            const numero = String(nf.numero || '').trim()
            const temNumero = numero && numero !== '0'
            const temArquivo = Boolean(String(nf.storage_path || nf.url_arquivo || '').trim())
            return !(temNumero || temArquivo)
          }))
        }
      } catch (error) {
        if (!alive) return
        setErroEscopo(true); setConciliacao(null)
        console.error('Erro ao carregar nota fiscal:', error)
        void swalInfo('Aviso', 'Não foi possível carregar os dados da nota fiscal.')
      } finally { if (alive) setLoading(false) }
    })()
    return () => { alive = false }
  }, [id, clinica, tenantId, unidadeId])

  const setField = (key, value) => setFormData((prev) => { const next = { ...prev, [key]: value }; setNotasDraft((items) => items.map((item, index) => index === notaAtiva ? next : item)); return next })
  const selecionarNota = (index) => { setNotasDraft((items) => items.map((item, i) => i === notaAtiva ? { ...item, ...formData } : item)); setNotaAtiva(index); setFormData(notasDraft[index] || vazio); setOcrData(null); if (fileInputRef.current) fileInputRef.current.value = '' }
  const adicionarNota = () => { const nova = { ...vazio, data_emissao: new Date().toISOString().slice(0, 10) }; setNotasDraft((items) => [...items.map((item, index) => index === notaAtiva ? { ...item, ...formData } : item), nova]); setNotaAtiva(notasDraft.length); setFormData(nova); setEditando(true); setOcrData(null); if (fileInputRef.current) fileInputRef.current.value = '' }
  const removerNota = (index) => { if (notasDraft.length <= 1) return; const atualizadas = notasDraft.filter((_, i) => i !== index); const proximo = Math.min(index, atualizadas.length - 1); setNotasDraft(atualizadas); setNotaAtiva(proximo); setFormData(atualizadas[proximo]) }
  const cancelarEdicao = () => {
    setFormData({ ...snapshot, arquivo: null })
    setNotasDraft(snapshotNotas.map((nota) => ({ ...nota, arquivo: null })))
    setNotaAtiva(0)
    setOcrData(null)
    setSelecionadas([])
    setEditando(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const limparFiltros = () => {
    setFiltros({ competencia: '', lote: '', unidadeId: '' })
    setSelecionarTodos(false)
  }

  const toggleSelecionarTodos = () => {
    const idsFiltrados = new Set(filtradas.map((c) => c.id))
    const todosMarcados = filtradas.length > 0 && filtradas.every((c) => selectedIds.has(c.id))
    if (todosMarcados) setSelecionadas((prev) => prev.filter((c) => !idsFiltrados.has(c.id)))
    else setSelecionadas((prev) => {
      const atuais = new Set(prev.map((c) => c.id))
      return [...prev, ...filtradas.filter((c) => !atuais.has(c.id))]
    })
    setSelecionarTodos(!todosMarcados)
  }

  const confirmarVinculos = () => {
    const total = selecionadas.reduce((sum, c) => sum + Number(c.valor_cobrado || 0), 0)
    if (total > 0 && !formData.valor_total) setField('valor_total', String(total))
    setShowLinks(false)
  }

  const detectarConsultaFiscal = (texto, campos = {}) => {
    const identificador = String(texto || '').match(/Identificador\s+Nacional\s*:?\s*(\d{40,60})/i)?.[1] || ''
    const saoPaulo = /PREFEITURA DO MUNIC[IÍ]PIO DE S[ÃA]O PAULO/i.test(String(texto || ''))
    return {
      chaveAcesso: identificador.length === 50 ? identificador : '',
      identificadorNacional: identificador,
      municipioIbge: saoPaulo ? '3550308' : '',
      numero: campos.nota_fiscal || '',
      codigoVerificacao: campos.codigo_verificacao || '',
      cnpjPrestador: campos.cnpj_emitente || '',
    }
  }

  const tentarConsultaFiscal = async (texto, campos) => {
    const lookup = detectarConsultaFiscal(texto, campos)
    if (!lookup.chaveAcesso && !lookup.identificadorNacional && !lookup.numero && !lookup.codigoVerificacao) return null
    try {
      const resultado = await consultarNfseFiscal(lookup)
      if (deveUsarFallbackDocumento(resultado)) return null
      if (resultado?.fields && typeof resultado.fields === 'object') return resultado.fields
      if (typeof resultado?.raw === 'string') return extractNotaFiscalFields(resultado.raw)
      if (resultado?.raw && typeof resultado.raw === 'object') return extractNotaFiscalFields(JSON.stringify(resultado.raw))
      return null
    } catch (error) {
      console.warn('Consulta fiscal indisponível; seguindo com leitura do documento:', error)
      return null
    }
  }

  const reconhecer = async (image, progressBase = 0, progressSpan = 100) => {
    const result = await Tesseract.recognize(image, 'por', {
      logger: (m) => {
        if (m.status === 'recognizing text') setOcrProgress(Math.round(progressBase + (m.progress || 0) * progressSpan))
      },
      tessedit_pageseg_mode: 6,
      preserve_interword_spaces: 1,
    })
    return result?.data?.text || ''
  }

  const processarArquivo = async (file) => {
    setProcessing(true)
    setOcrProgress(0)
    try {
      let textoEstruturado = ''
      let textoOcr = ''
      let camposEstruturados = {}
      let camposOficiais = {}

      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        const bytes = new Uint8Array(await file.arrayBuffer())
        const pdf = await pdfjsLib.getDocument({ data: bytes }).promise
        const pages = Math.min(pdf.numPages, 3)

        for (let i = 1; i <= pages; i += 1) {
          const page = await pdf.getPage(i)
          const textContent = await page.getTextContent()
          textoEstruturado += `\n--- página ${i} texto PDF estruturado ---\n${pdfItemsToLayoutText(textContent.items)}\n`
        }

        camposEstruturados = extractNotaFiscalFields(textoEstruturado)
        camposOficiais = await tentarConsultaFiscal(textoEstruturado, camposEstruturados) || {}
        const baseConfiavel = { ...camposEstruturados, ...camposOficiais }
        const confianca = notaFiscalConfidence(baseConfiavel)
        const essenciaisOk = Boolean(baseConfiavel.nota_fiscal && baseConfiavel.valor_total && baseConfiavel.cnpj_emitente)

        if (confianca >= 7 && essenciaisOk) {
          setOcrProgress(100)
        } else {
          for (let i = 1; i <= pages; i += 1) {
            const page = await pdf.getPage(i)
            const viewport = page.getViewport({ scale: 3 })
            const canvas = document.createElement('canvas')
            canvas.width = Math.ceil(viewport.width)
            canvas.height = Math.ceil(viewport.height)
            await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise
            preprocessarCanvas(canvas)
            textoOcr += `\n--- página ${i} OCR ---\n${await reconhecer(canvas, ((i - 1) / pages) * 100, 100 / pages)}\n`
            canvas.width = 0
            canvas.height = 0
          }
        }
      } else {
        const imageUrl = URL.createObjectURL(file)
        try {
          const img = document.createElement('img')
          img.src = imageUrl
          await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject })
          const scale = 2.5
          const canvas = document.createElement('canvas')
          canvas.width = Math.ceil(img.naturalWidth * scale)
          canvas.height = Math.ceil(img.naturalHeight * scale)
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
          preprocessarCanvas(canvas)
          textoOcr = await reconhecer(canvas)
          canvas.width = 0
          canvas.height = 0
        } finally { URL.revokeObjectURL(imageUrl) }
      }

      const camposOcr = textoOcr ? extractNotaFiscalFields(textoOcr) : {}
      const extracted = { ...camposOcr, ...camposEstruturados, ...camposOficiais }
      setOcrData(extracted)
      if (!Object.keys(extracted).length) void swalInfo('Aviso', 'Não foi possível identificar dados úteis na nota. Você pode preencher manualmente.')
      else setShowOcr(true)
    } catch (error) {
      console.error('Erro OCR NF:', error)
      void swalInfo('Aviso', `Não foi possível ler a nota fiscal: ${error.message}`)
    } finally {
      setProcessing(false)
      setOcrProgress(0)
    }
  }

  const handleFile = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!/\.(pdf|jpe?g|png|bmp|tiff?|gif)$/i.test(file.name)) {
      event.target.value = ''
      void swalInfo('Aviso', 'Use PDF ou imagem para a nota fiscal.')
      return
    }
    setField('arquivo', file)
    await processarArquivo(file)
  }

  const aplicarOcr = () => { if (!ocrData) return; setFormData((prev) => { const next = { ...prev, ...Object.fromEntries(Object.entries(ocrData).filter(([, v]) => v !== '' && v !== null && v !== undefined)) }; setNotasDraft((items) => items.map((item, index) => index === notaAtiva ? next : item)); return next }); setShowOcr(false) }

  const carregarAnexoPersistido = async (nota) => {
    if (!nota || typeof nota !== 'object') return null
    if (nota.anexo_id) {
      const { data, error } = await supabase.from('anexos').select('*').eq('id', nota.anexo_id).eq('tenant_id',conciliacao.tenant_id).maybeSingle()
      if (error) throw error
      if (data) return data
    }
    if (nota.storage_path) {
      const { data, error } = await supabase.from('anexos').select('*').eq('storage_path', nota.storage_path).eq('tenant_id',conciliacao.tenant_id).limit(1)
      if (error) throw error
      if (data?.[0]) return data[0]
    }
    if (nota.url_arquivo) {
      const { data, error } = await supabase.from('anexos').select('*').eq('url', nota.url_arquivo).eq('tenant_id',conciliacao.tenant_id).limit(1)
      if (error) throw error
      if (data?.[0]) return data[0]
    }
    return null
  }

  const clonarAnexoParaConciliacoes = async (anexo, ids) => {
    if (!anexo || !ids.length) return
    if(anexo.tenant_id!==conciliacao.tenant_id)throw new Error('Anexo fora do tenant.')
    let query = supabase.from('anexos').select('conciliacao_id').eq('tenant_id',conciliacao.tenant_id).in('conciliacao_id', ids)
    if (anexo.storage_path) query = query.eq('storage_path', anexo.storage_path)
    else if (anexo.url) query = query.eq('url', anexo.url)
    else return
    const { data: existentes, error: existentesError } = await query
    if (existentesError) throw existentesError
    const idsExistentes = new Set((existentes || []).map((item) => item.conciliacao_id))
    const pendentes = ids.filter((conciliacaoId) => !idsExistentes.has(conciliacaoId))
    if (!pendentes.length) return
    const clones = pendentes.map((conciliacaoId) => ({
      tenant_id: anexo.tenant_id, conciliacao_id: conciliacaoId, categoria: anexo.categoria, nome: anexo.nome,
      descricao: anexo.descricao, url: anexo.url, storage_path: anexo.storage_path, tipo: anexo.tipo, tamanho: anexo.tamanho,
      metadata: { ...(anexo.metadata || {}), origem: 'nota_fiscal_compartilhada', anexo_origem_id: anexo.id },
    }))
    const { error } = await supabase.from('anexos').insert(clones)
    if (error) throw error
  }

  const conferirDestinoClinico = async row => {
    if(!mesmoEscopoFiscal(conciliacao,row)||!row?.metadata?.clinica_lote_id||!await confirmarAcessoUnidadeNF(row.unidade_id))throw new Error('Conciliação fora do escopo clínico.')
    const {data:lote,error}=await supabase.from('clinica_lotes_tiss').select('id,tenant_id,unidade_id,convenio_id,status').eq('id',row.metadata.clinica_lote_id).eq('tenant_id',tenantId).maybeSingle()
    if(error||!mesmoEscopoFiscal(row,lote)||!STATUS_LOTE_NF.includes(lote.status))throw error||new Error('Lote clínico não integrado ou fora do escopo.')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!conciliacao || erroEscopo || saving) return
    if (!String(formData.nota_fiscal || '').trim()) {
      void swalInfo('Aviso', 'Informe o número da nota fiscal.')
      return
    }
    setSaving(true)
    try {
      const metadataAtual = conciliacao?.metadata && typeof conciliacao.metadata === 'object' ? conciliacao.metadata : {}
      const existentes = Array.isArray(metadataAtual.notas_fiscais) && metadataAtual.notas_fiscais.length ? metadataAtual.notas_fiscais : (metadataAtual.nota_fiscal ? [metadataAtual.nota_fiscal] : [])
      const rascunhos = notasDraft.map((nota, index) => index === notaAtiva ? { ...nota, ...formData } : nota)
      const notasFiscais = []
      if (clinica) {
        await conferirDestinoClinico(conciliacao)
        const numeros = rascunhos.map(n=>normalizarNumeroNF(n.nota_fiscal))
        if(numeros.some(n=>!n||n==='0')||new Set(numeros).size!==numeros.length) throw new Error('Informe números de NF válidos e distintos.')
        const existentesOutros=fontesNF.flatMap(c=>notasDaConciliacao(c.metadata))
        if(numeros.some(n=>existentesOutros.some(nf=>normalizarNumeroNF(notaNumero(nf))===n)&&!existentes.some(nf=>normalizarNumeroNF(notaNumero(nf))===n))) throw new Error('NF já cadastrada nesta unidade e convênio. Use Associar nota existente.')
      }
      for (const rascunho of rascunhos) {
        if (!String(rascunho.nota_fiscal || '').trim()) { void swalInfo('Aviso', 'Preencha o número de todas as notas fiscais antes de salvar.'); return }
        const anterior = existentes.find((nota) => String(nota?.numero || nota || '') === String(rascunho.nota_fiscal).trim()) || {}
        let anexo = null
        if (rascunho.arquivo) anexo = await uploadAnexoPrivado({ tenantId: conciliacao.tenant_id, conciliacaoId: id, categoria: 'nota_fiscal', file: rascunho.arquivo, descricao: `Nota Fiscal ${rascunho.nota_fiscal}`, metadata: { origem: 'upload_nota_fiscal' } })
        notasFiscais.push({ ...anterior, numero: String(rascunho.nota_fiscal).trim(), codigo_verificacao: rascunho.codigo_verificacao || null, data_emissao: rascunho.data_emissao || null, hora_emissao: rascunho.hora_emissao || null, valor_total: parseMoney(rascunho.valor_total), emitente: { ...(anterior.emitente || {}), cnpj: rascunho.cnpj_emitente || null, nome: rascunho.nome_emitente || null, inscricao_municipal: rascunho.inscricao_municipal_emitente || null }, intermediario: { ...(anterior.intermediario || {}), cnpj: rascunho.cnpj_intermediario || null, nome: rascunho.nome_intermediario || null }, tributos: TAX_KEYS.reduce((acc, key) => ({ ...acc, [key]: parseMoney(rascunho[`${key}_valor`]) }), {}), protocolo: rascunho.protocolo || null, lote: rascunho.lote || null, vencimento: rascunho.vencimento || null, discriminacao: rascunho.discriminacao || null, anexo_id: anexo?.id || anterior.anexo_id || null, storage_path: anexo?.storage_path || anterior.storage_path || null, url_arquivo: anexo?.url || anterior.url_arquivo || null, data_upload: anexo ? new Date().toISOString() : (anterior.data_upload || null), atualizado_em: new Date().toISOString() })
      }
      const numeros = notasFiscais.map((nota) => nota.numero)
      if (new Set(numeros).size !== numeros.length) { void swalInfo('Aviso', 'Há números de nota fiscal repetidos. Corrija antes de salvar.'); return }
      const idsExtras = selecionadas.map((c) => c.id)
      const ids = [id, ...idsExtras]
      for (const concId of ids) {
        const { data: row, error: fetchError } = await supabase.from('conciliacoes').select('metadata,tenant_id,unidade_id,convenio_id,updated_at').eq('id', concId).single()
        if (fetchError) throw fetchError
        if(clinica){await conferirDestinoClinico(row);if(concId!==id&&notasDaConciliacao(row.metadata).length)throw new Error('Destino já possui NF; recarregue antes de continuar.')}
        const metadata = row?.metadata && typeof row.metadata === 'object' ? row.metadata : {}
        let atualizar = supabase.from('conciliacoes').update({ metadata: { ...metadata, nota_fiscal: notasFiscais[0], notas_fiscais: notasFiscais }, updated_at: new Date().toISOString() }).eq('id', concId)
        if(clinica) atualizar=atualizar.eq('tenant_id',tenantId).eq('unidade_id',conciliacao.unidade_id).eq('convenio_id',conciliacao.convenio_id).eq('updated_at',row.updated_at)
        const { data: gravado, error: updateError } = await atualizar.select('id').single()
        if (updateError || !gravado) throw updateError || new Error('Vínculo não confirmado.')
      }
      if (idsExtras.length) for (const nota of notasFiscais) { const anexo = await carregarAnexoPersistido(nota); if (anexo) await clonarAnexoParaConciliacoes(anexo, idsExtras) }
      void swalInfo('Notas fiscais salvas', `${notasFiscais.length} nota(s) fiscal(is) registrada(s) em ${ids.length} conciliação(ões).`)
      navigate(backHref)
    } catch (error) {
      console.error('Erro ao salvar NF:', error)
      void swalInfo('Aviso', `Erro ao salvar nota fiscal: ${error.message}`)
    } finally { setSaving(false) }
  }

  // Clínica: associa documentos existentes sem reenvio do PDF nem mudança dos dados fiscais.
  const associarExistente = async () => {
    if (!clinica || !conciliacao || !fonteNF || saving || temNota) return
    setSaving(true)
    try {
      const {data:fonte,error}=await supabase.from('conciliacoes').select('id,tenant_id,unidade_id,convenio_id,metadata').eq('id',fonteNF).eq('tenant_id',tenantId).single()
      if(error||!mesmoEscopoFiscal(conciliacao,fonte)) throw error||new Error('Nota fora do escopo.')
      const notas=notasDaConciliacao(fonte.metadata)
      if(!notas.length) throw new Error('A nota de origem não está mais disponível.')
      const ids=[...new Set([id,...selecionadas.map(c=>c.id)])]
      for(const destino of ids){
        const {data:row,error:e}=await supabase.from('conciliacoes').select('id,tenant_id,unidade_id,convenio_id,metadata,updated_at').eq('id',destino).eq('tenant_id',tenantId).single()
        if(e)throw e
        await conferirDestinoClinico(row)
        if(notasDaConciliacao(row.metadata).length) throw new Error('Destino já possui NF.')
        for(const nota of notas){const anexo=await carregarAnexoPersistido(nota);if(anexo)await clonarAnexoParaConciliacoes(anexo,[destino])}
        const {error:saveError}=await supabase.from('conciliacoes').update({metadata:{...row.metadata,nota_fiscal:notas[0],notas_fiscais:notas},updated_at:new Date().toISOString()}).eq('id',destino).eq('tenant_id',tenantId).eq('unidade_id',row.unidade_id).eq('convenio_id',row.convenio_id).eq('updated_at',row.updated_at).select('id').single()
        if(saveError)throw saveError
      }
      navigate(backHref)
    } catch(error){void swalInfo('Aviso','Não foi possível concluir todos os vínculos. Recarregue e confira os lotes: '+error.message)}
    finally{setSaving(false)}
  }
  const desvincularNF = async () => {
    if(!clinica||!temNota||saving||!await swalConfirmText('Desvincular todas as notas deste lote? Os dados fiscais e o PDF original serão preservados no histórico.', { title: 'Desvincular notas fiscais', confirmText: 'Desvincular', danger: true }))return
    setSaving(true)
    try{
      const {data:row,error}=await supabase.from('conciliacoes').select('id,tenant_id,unidade_id,convenio_id,metadata,updated_at').eq('id',id).eq('tenant_id',tenantId).single()
      if(error)throw error
      await conferirDestinoClinico(row)
      const {nota_fiscal,notas_fiscais,...metadata}=row.metadata
      const historico=Array.isArray(metadata.notas_fiscais_desvinculadas)?metadata.notas_fiscais_desvinculadas:[]
      const {error:e}=await supabase.from('conciliacoes').update({metadata:{...metadata,notas_fiscais_desvinculadas:[...historico,{notas:notas_fiscais?.length?notas_fiscais:[nota_fiscal],desvinculado_em:new Date().toISOString()}]},updated_at:new Date().toISOString()}).eq('id',id).eq('tenant_id',tenantId).eq('unidade_id',row.unidade_id).eq('convenio_id',row.convenio_id).eq('updated_at',row.updated_at).select('id').single()
      if(e)throw e
      navigate(backHref)
    }catch(error){void swalInfo('Aviso',error.message)}finally{setSaving(false)}
  }

  if (loading) return <div className="flex h-screen items-center justify-center bg-gray-50"><Loader className="h-8 w-8 animate-spin text-sky-600" /></div>
  if (erroEscopo || !conciliacao || (clinica && (conciliacao.id!==id || conciliacao.tenant_id!==tenantId || (unidadeId && conciliacao.unidade_id!==unidadeId)))) return <div className="p-6"><p>Nota fiscal indisponível neste escopo.</p><Link to={backHref}>Voltar</Link></div>
  const totalSelecionado = selecionadas.reduce((sum, c) => sum + Number(c.valor_cobrado || 0), 0)

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="sticky top-0 z-20 border-b bg-white px-4 py-3 shadow-sm"><div className="mx-auto flex max-w-6xl items-center justify-between gap-3"><div className="flex items-center gap-3"><Link to={backHref} className="rounded-xl p-2 hover:bg-gray-100"><ArrowLeft className="h-5 w-5 text-gray-600" /></Link><div><h1 className="flex items-center gap-2 text-lg font-bold text-gray-900"><Receipt className="h-5 w-5 text-sky-600" />{temNota ? 'Nota Fiscal' : 'Adicionar Nota Fiscal'}</h1><p className="text-sm text-gray-500">Conciliação {conciliacao?.numero_lote || '—'} · {conciliacao?.convenios?.nome || 'Convênio não identificado'}</p></div></div><span className={`rounded-full px-3 py-1 text-xs font-semibold ${somenteVisualizacao ? 'bg-emerald-50 text-emerald-700' : editando ? 'bg-amber-50 text-amber-700' : 'bg-sky-50 text-sky-700'}`}>{somenteVisualizacao ? 'Registrada' : editando ? 'Modo edição' : 'Nova nota'}</span></div></div>

      <div className="mx-auto max-w-6xl p-4">
        <div className="mb-4 grid gap-3 sm:grid-cols-3"><InfoCard icon={Building2} label="Unidade" value={conciliacao?.unidades?.nome} /><InfoCard icon={CreditCard} label="Convênio" value={conciliacao?.convenios?.nome} /><InfoCard icon={Hash} label="Lote / pré-nota" value={conciliacao?.numero_lote} /></div>
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <main className="space-y-4">
            {clinica && <section className="rounded-xl border bg-white p-4 space-y-3">
              <h2 className="font-semibold text-sm">Vinculação de nota fiscal</h2>
              {!temNota && <><label className="text-sm">Nota existente na mesma unidade e convênio<select className="mt-1 block w-full rounded-lg border p-2" value={fonteNF} onChange={e=>setFonteNF(e.target.value)}><option value="">Selecione a nota existente</option>{fontesNF.map(c=><option key={c.id} value={c.id}>NF {notasDaConciliacao(c.metadata).map(notaNumero).join(', ')} · Lote {c.numero_lote}</option>)}</select></label><button type="button" disabled={!fonteNF||saving} onClick={()=>void associarExistente()} className="rounded-lg bg-blue-600 px-4 py-2 text-white disabled:opacity-50">Associar nota existente ({1+selecionadas.length} lote(s))</button><button type="button" disabled={saving} onClick={()=>setShowLinks(true)} className="ml-2 rounded-lg border px-3 py-2">Selecionar outros lotes</button></>}
              {temNota && <><div className="flex flex-wrap gap-2">{notasExistentes.map((nota,index)=><button key={index} type="button" disabled={!nota?.anexo_id&&!nota?.storage_path&&!nota?.url_arquivo} onClick={async()=>{try{const anexo=await carregarAnexoPersistido(nota);if(!anexo)throw new Error('Anexo não encontrado.');await abrirAnexoPrivado(anexo)}catch(e){void swalInfo('Aviso',e.message)}}} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50">Abrir PDF NF {notaNumero(nota)}</button>)}</div><button type="button" onClick={()=>void desvincularNF()} disabled={saving} className="rounded-lg border border-rose-300 px-3 py-2 text-rose-700">Desvincular notas deste lote</button></>}
            </section>}
            <section className="rounded-xl border bg-white p-4 shadow-sm"><div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 text-sm font-semibold text-gray-800"><Scan className="h-4 w-4 text-sky-600" />Documento da NFS-e</h2><span className="flex items-center gap-1 text-xs text-gray-400"><ShieldCheck className="h-3.5 w-3.5" />Anexo privado</span></div><div className="rounded-xl border-2 border-dashed border-gray-200 bg-gray-50/60 p-6 text-center">{processing ? <><Loader className="mx-auto h-9 w-9 animate-spin text-sky-600" /><p className="mt-2 text-sm font-medium text-gray-700">Lendo documento...</p><div className="mx-auto mt-3 h-2 max-w-md overflow-hidden rounded-full bg-gray-200"><div className="h-full bg-sky-600 transition-all" style={{ width: `${ocrProgress}%` }} /></div></> : formData.arquivo ? <div><div className="flex items-center justify-center gap-3">{formData.arquivo.type.includes('pdf') ? <File className="h-9 w-9 text-rose-500" /> : <Image className="h-9 w-9 text-emerald-500" />}<div className="text-left"><p className="text-sm font-semibold">{formData.arquivo.name}</p><p className="text-xs text-gray-500">{(formData.arquivo.size / 1024).toFixed(1)} KB</p></div></div><button type="button" disabled={somenteVisualizacao} onClick={() => setField('arquivo', null)} className="mt-3 rounded-lg border px-3 py-1.5 text-sm hover:bg-white disabled:opacity-50"><X className="mr-1 inline h-4 w-4" />Remover</button></div> : <><Upload className="mx-auto h-10 w-10 text-gray-400" /><p className="mt-2 text-sm font-medium text-gray-700">PDF ou imagem da nota fiscal</p><p className="mt-1 text-xs text-gray-500">Consulta fiscal oficial quando disponível; depois texto estruturado do PDF e OCR como fallback.</p><input ref={fileInputRef} id="nf-file" type="file" accept=".pdf,.jpg,.jpeg,.png,.bmp,.tif,.tiff,.gif" className="hidden" onChange={handleFile} /><label htmlFor="nf-file" className={`mt-4 inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-medium text-white ${somenteVisualizacao ? 'pointer-events-none opacity-50' : 'cursor-pointer hover:bg-sky-700'}`}><Scan className="h-4 w-4" />Selecionar e ler</label></>}</div></section>

            <form onSubmit={handleSubmit} className="rounded-xl border bg-white shadow-sm">
              <div className="flex gap-2 overflow-x-auto border-b px-4 pt-3">{[['dados','Dados da NF',FileText],['tributos','Tributos da NF',Wallet],['vinculos','Vínculos',Layers]].map(([key,label,Icon]) => <button key={key} type="button" onClick={() => setTab(key)} className={`flex shrink-0 items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium ${tab === key ? 'border-sky-600 text-sky-700' : 'border-transparent text-gray-500 hover:text-gray-800'}`}><Icon className="h-4 w-4" />{label}</button>)}</div>
              <div className="p-4">
                <div className="mb-4 rounded-xl border border-sky-100 bg-sky-50/70 p-3"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-semibold text-slate-800">Notas fiscais desta conciliação</p><p className="text-xs text-slate-500">Cada nota possui seus próprios dados, tributos e anexo.</p></div><button type="button" disabled={somenteVisualizacao} onClick={adicionarNota} className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-3 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"><Receipt className="h-4 w-4" />Adicionar outra NF</button></div><div className="mt-3 flex flex-wrap gap-2">{notasDraft.map((nota, index) => <div key={`nf-${index}`} className={`flex items-center gap-1 rounded-lg border px-2 py-1 ${notaAtiva === index ? 'border-sky-500 bg-white' : 'border-slate-200 bg-white/70'}`}><button type="button" onClick={() => selecionarNota(index)} className="px-1 py-1 text-xs font-medium text-slate-700">{nota.nota_fiscal ? `NF ${nota.nota_fiscal}` : `Nova NF ${index + 1}`}</button>{!somenteVisualizacao && notasDraft.length > 1 && <button type="button" aria-label={`Remover nota fiscal ${index + 1}`} onClick={() => removerNota(index)} className="rounded p-1 text-rose-600 hover:bg-rose-50"><X className="h-3.5 w-3.5" /></button>}</div>)}</div></div>
                 {tab === 'dados' && <div className="grid gap-4 sm:grid-cols-2"><Field icon={Hash} label="Número da Nota Fiscal *" disabled={somenteVisualizacao} value={formData.nota_fiscal} onChange={(v) => setField('nota_fiscal', v)} /><Field icon={CheckCircle} label="Código de Verificação" disabled={somenteVisualizacao} value={formData.codigo_verificacao} onChange={(v) => setField('codigo_verificacao', v)} /><Field icon={Calendar} type="date" label="Data de Emissão" disabled={somenteVisualizacao} value={formData.data_emissao} onChange={(v) => setField('data_emissao', v)} /><Field icon={Clock} type="time" label="Hora de Emissão" disabled={somenteVisualizacao} value={formData.hora_emissao} onChange={(v) => setField('hora_emissao', v)} /><Field icon={DollarSign} type="number" step="0.01" label="Valor Total (R$)" disabled={somenteVisualizacao} value={formData.valor_total} onChange={(v) => setField('valor_total', v)} /><Field icon={Calendar} type="date" label="Vencimento" disabled={somenteVisualizacao} value={formData.vencimento} onChange={(v) => setField('vencimento', v)} /><Field icon={Building2} label="CNPJ Emitente" disabled={somenteVisualizacao} value={formData.cnpj_emitente} onChange={(v) => setField('cnpj_emitente', v)} /><Field icon={Building2} label="Nome Emitente" disabled={somenteVisualizacao} value={formData.nome_emitente} onChange={(v) => setField('nome_emitente', v)} /><Field icon={Hash} label="Inscrição Municipal" disabled={somenteVisualizacao} value={formData.inscricao_municipal_emitente} onChange={(v) => setField('inscricao_municipal_emitente', v)} /><Field icon={CreditCard} label="CNPJ Tomador / Intermediário" disabled={somenteVisualizacao} value={formData.cnpj_intermediario} onChange={(v) => setField('cnpj_intermediario', v)} /><Field icon={CreditCard} label="Nome Tomador / Intermediário" disabled={somenteVisualizacao} value={formData.nome_intermediario} onChange={(v) => setField('nome_intermediario', v)} /><Field icon={Hash} label="Protocolo" disabled={somenteVisualizacao} value={formData.protocolo} onChange={(v) => setField('protocolo', v)} /><Field icon={Layers} label="Lote" disabled={somenteVisualizacao} value={formData.lote} onChange={(v) => setField('lote', v)} /><div className="sm:col-span-2"><label className="mb-1 block text-xs font-medium text-gray-600">Discriminação dos serviços</label><textarea rows={4} disabled={somenteVisualizacao} value={formData.discriminacao} onChange={(e) => setField('discriminacao', e.target.value)} className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-sky-500 focus:ring-2 focus:ring-sky-100 disabled:bg-gray-50" /></div></div>}
                {tab === 'tributos' && <div><div className="mb-4 rounded-xl border border-sky-100 bg-sky-50 p-3 text-sm text-sky-800"><Wallet className="mr-2 inline h-4 w-4" />Estes valores pertencem à <strong>Nota Fiscal</strong> e permanecem separados dos tributos retidos pela operadora no demonstrativo TISS.</div><div className="grid gap-4 sm:grid-cols-3">{TAX_KEYS.map((key) => <Field key={key} icon={DollarSign} type="number" step="0.01" label={`${key.toUpperCase()} (R$)`} disabled={somenteVisualizacao} value={formData[`${key}_valor`]} onChange={(v) => setField(`${key}_valor`, v)} />)}</div></div>}
                {tab === 'vinculos' && <div className="space-y-4"><div className="rounded-xl border bg-gray-50 p-4"><div className="flex items-start justify-between gap-3"><div><h3 className="flex items-center gap-2 text-sm font-semibold"><Layers className="h-4 w-4 text-purple-600" />Conciliações que compõem a mesma NF</h3><p className="mt-1 text-xs text-gray-500">A conciliação atual já está incluída. O seletor mantém os filtros e seleção múltipla do fluxo anterior.</p></div><button type="button" disabled={somenteVisualizacao} onClick={() => { limparFiltros(); setShowLinks(true) }} className="rounded-xl bg-purple-600 px-3 py-2 text-xs font-medium text-white hover:bg-purple-700 disabled:opacity-50">Selecionar conciliações</button></div>{selecionadas.length > 0 && <div className="mt-4 space-y-2">{selecionadas.map((c) => <div key={c.id} className="flex items-center justify-between rounded-lg border bg-white p-3"><div><p className="text-sm font-medium">{c.unidades?.nome || 'Unidade'}</p><p className="text-xs text-gray-500">Lote {c.numero_lote || '—'} · {c.data_competencia ? new Date(`${String(c.data_competencia).slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR') : 'sem competência'}</p></div><p className="text-sm font-semibold text-emerald-600">R$ {moeda(c.valor_cobrado)}</p></div>)}<div className="flex justify-between border-t pt-3 text-sm"><span>Total adicional</span><strong className="text-emerald-700">R$ {moeda(totalSelecionado)}</strong></div></div>}</div></div>}
              </div>
              <div className="flex flex-wrap justify-end gap-2 border-t bg-gray-50 p-4"><Link to={backHref} className="rounded-xl border bg-white px-4 py-2 text-sm hover:bg-gray-100">Voltar</Link>{somenteVisualizacao ? <button type="button" onClick={() => setEditando(true)} className="flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2 text-sm font-medium text-white hover:bg-sky-700"><Edit className="h-4 w-4" />Editar NF</button> : <>{temNota && <button type="button" onClick={cancelarEdicao} className="rounded-xl border bg-white px-4 py-2 text-sm hover:bg-gray-100">Cancelar edição</button>}<button type="submit" disabled={saving} className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"><Save className="h-4 w-4" />{saving ? 'Salvando...' : temNota ? 'Salvar alterações' : 'Salvar Nota Fiscal'}</button></>}</div>
            </form>
          </main>
          <aside className="space-y-4"><div className="rounded-xl border bg-white p-4 shadow-sm"><h3 className="flex items-center gap-2 text-sm font-semibold"><Sparkles className="h-4 w-4 text-amber-500" />Resumo</h3><div className="mt-3 space-y-3 text-sm"><Summary label="NFS-e" value={formData.nota_fiscal || '—'} /><Summary label="Valor" value={formData.valor_total !== '' ? `R$ ${moeda(parseMoney(formData.valor_total))}` : '—'} /><Summary label="Emissão" value={formData.data_emissao || '—'} /><Summary label="Código" value={formData.codigo_verificacao || '—'} /></div></div><div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4"><div className="flex gap-2"><ShieldCheck className="mt-0.5 h-5 w-5 text-emerald-600" /><div><p className="text-sm font-semibold text-emerald-800">Documento protegido</p><p className="mt-1 text-xs leading-relaxed text-emerald-700">O comprovante é armazenado no bucket privado. A tela não gera URL pública para a nota fiscal.</p></div></div></div></aside>
        </div>
      </div>

      {showOcr && ocrData && <Modal title="Dados reconhecidos" icon={Sparkles} onClose={() => setShowOcr(false)}><div className="space-y-2">{Object.entries(ocrData).map(([key,value]) => <div key={key} className="flex items-start justify-between gap-4 rounded-lg bg-gray-50 px-3 py-2 text-sm"><span className="text-gray-500">{key.replaceAll('_',' ')}</span><strong className="max-w-[60%] break-words text-right">{String(value)}</strong></div>)}</div><div className="mt-4 flex justify-end gap-2"><button onClick={() => setShowOcr(false)} className="rounded-xl border px-4 py-2 text-sm">Ignorar</button><button onClick={aplicarOcr} className="flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-medium text-white"><Check className="h-4 w-4" />Aplicar dados</button></div></Modal>}

      {showLinks && <Modal title="Selecionar Conciliações do Mesmo Convênio" icon={CheckSquare} onClose={() => setShowLinks(false)} wide>
        <div className="mb-4 rounded-xl border bg-gray-50 p-4"><div className="mb-3 flex items-center justify-between"><div className="flex items-center gap-2"><Filter className="h-4 w-4 text-purple-600" /><span className="text-sm font-semibold text-gray-700">Filtros</span>{filtrosAtivos > 0 && <span className="rounded-full bg-purple-100 px-2 py-0.5 text-xs text-purple-700">{filtrosAtivos} ativo(s)</span>}</div>{filtrosAtivos > 0 && <button type="button" onClick={limparFiltros} className="flex items-center gap-1 text-xs text-rose-600"><RefreshCw className="h-3.5 w-3.5" />Limpar</button>}</div><div className="grid gap-3 sm:grid-cols-3"><div><label className="mb-1 block text-xs text-gray-500">Competência</label><input type="month" value={filtros.competencia} onChange={(e) => setFiltros((p) => ({ ...p, competencia: e.target.value }))} className="w-full rounded-lg border px-3 py-2 text-sm" /></div><div><label className="mb-1 block text-xs text-gray-500">Número do lote</label><input value={filtros.lote} onChange={(e) => setFiltros((p) => ({ ...p, lote: e.target.value }))} placeholder="Buscar por lote" className="w-full rounded-lg border px-3 py-2 text-sm" /></div><div><label className="mb-1 block text-xs text-gray-500">Unidade</label><select value={filtros.unidadeId} onChange={(e) => setFiltros((p) => ({ ...p, unidadeId: e.target.value }))} className="w-full rounded-lg border px-3 py-2 text-sm"><option value="">Todas as unidades</option>{unidadesDisponiveis.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}</select></div></div></div>
        <div className="mb-2 flex items-center justify-between rounded-lg bg-gray-50 p-2"><button type="button" onClick={toggleSelecionarTodos} className="flex items-center gap-2 text-sm text-gray-600">{filtradas.length > 0 && filtradas.every((c) => selectedIds.has(c.id)) ? <CheckSquare className="h-4 w-4 text-purple-600" /> : <Square className="h-4 w-4" />}{filtradas.length > 0 && filtradas.every((c) => selectedIds.has(c.id)) ? 'Desmarcar todos' : 'Selecionar todos'} <span className="text-xs text-gray-400">({filtradas.length} itens)</span></button><span className="text-xs text-gray-500">Selecionados: {selecionadas.length}</span></div>
        <div className="max-h-[45vh] space-y-2 overflow-y-auto">{filtradas.map((c) => { const selected = selectedIds.has(c.id); return <button key={c.id} type="button" onClick={() => { setSelecionadas((prev) => selected ? prev.filter((x) => x.id !== c.id) : [...prev, c]); if (selecionarTodos) setSelecionarTodos(false) }} className={`flex w-full items-center justify-between rounded-xl border p-3 text-left ${selected ? 'border-purple-300 bg-purple-50' : 'border-gray-200 hover:bg-gray-50'}`}><div className="flex items-start gap-3">{selected ? <CheckSquare className="mt-0.5 h-5 w-5 text-purple-600" /> : <Square className="mt-0.5 h-5 w-5 text-gray-400" />}<div><p className="text-sm font-medium">{c.unidades?.nome || 'Unidade'}</p><p className="text-xs text-gray-500">{c.convenios?.nome || conciliacao?.convenios?.nome || 'Convênio'}</p><div className="mt-1 flex flex-wrap gap-3 text-xs text-gray-400"><span>Lote: {c.numero_lote || 'N/A'}</span><span>Competência: {c.data_competencia ? new Date(`${String(c.data_competencia).slice(0,10)}T12:00:00`).toLocaleDateString('pt-BR') : 'N/A'}</span></div></div></div><strong className="text-sm text-emerald-600">R$ {moeda(c.valor_cobrado)}</strong></button>})}{filtradas.length === 0 && <div className="py-8 text-center text-sm text-gray-500">Nenhuma conciliação encontrada com os filtros aplicados.</div>}</div>
        <div className="mt-4 flex items-center justify-between border-t pt-4"><div><p className="text-sm text-gray-600">Selecionadas: <strong>{selecionadas.length}</strong></p><p className="text-sm font-semibold text-emerald-600">Total: R$ {moeda(totalSelecionado)}</p></div><div className="flex gap-2"><button onClick={() => setShowLinks(false)} className="rounded-xl border px-4 py-2 text-sm">Cancelar</button><button onClick={confirmarVinculos} className="flex items-center gap-2 rounded-xl bg-purple-600 px-4 py-2 text-sm font-medium text-white"><CheckCircle className="h-4 w-4" />Confirmar ({selecionadas.length})</button></div></div>
      </Modal>}
    </div>
  )
}

function InfoCard({ icon: Icon, label, value }) { return <div className="rounded-xl border bg-white p-4 shadow-sm"><div className="flex items-center gap-2 text-xs text-gray-500"><Icon className="h-4 w-4 text-sky-500" />{label}</div><p className="mt-1 font-semibold text-gray-900">{value || '—'}</p></div> }
function Field({ label, icon: Icon, value, onChange, disabled, type = 'text', step }) { return <div><label className="mb-1 block text-xs font-medium text-gray-600">{label}</label><div className="relative"><Icon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><input type={type} step={step} disabled={disabled} value={value ?? ''} onChange={(e) => onChange(e.target.value)} className="w-full rounded-xl border border-gray-200 py-2 pl-9 pr-3 text-sm focus:border-sky-500 focus:ring-2 focus:ring-sky-100 disabled:bg-gray-50 disabled:text-gray-600" /></div></div> }
function Summary({ label, value }) { return <div className="flex items-start justify-between gap-4"><span className="text-gray-500">{label}</span><strong className="text-right text-gray-900">{value}</strong></div> }
function Modal({ title, icon: Icon, children, onClose, wide = false }) { return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3"><div className={`max-h-[92vh] w-full overflow-hidden rounded-2xl bg-white shadow-2xl ${wide ? 'max-w-3xl' : 'max-w-lg'}`}><div className="flex items-center justify-between border-b px-5 py-4"><h3 className="flex items-center gap-2 font-bold text-gray-900"><Icon className="h-5 w-5 text-sky-600" />{title}</h3><button onClick={onClose} className="rounded-lg p-1.5 hover:bg-gray-100"><X className="h-5 w-5" /></button></div><div className="max-h-[calc(92vh-68px)] overflow-y-auto p-5">{children}</div></div></div> }

