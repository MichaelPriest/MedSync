import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import * as pdfjsLib from 'pdfjs-dist'
import * as Tesseract from 'tesseract.js'
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  CheckCircle,
  Clock,
  CreditCard,
  DollarSign,
  Edit,
  File,
  FileText,
  Hash,
  Image,
  Layers,
  Loader,
  Receipt,
  Save,
  Scan,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
  Wallet,
  X,
} from 'lucide-react'
import { swalInfo } from '../../lib/swal'
import { supabase } from '../../lib/supabase/client'
import { uploadAnexoPrivado } from '../../services/anexosService'

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString()

const TAX_KEYS = ['iss', 'inss', 'irrf', 'csll', 'cofins', 'pis']
const vazio = {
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
}

const moeda = (value) => Number(value || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const parseMoney = (value) => {
  if (value === '' || value === null || value === undefined) return null
  const normalized = String(value).replace(/\./g, '').replace(',', '.')
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : null
}

const fromNota = (nota, convenio) => {
  const n = nota && typeof nota === 'object' && !Array.isArray(nota) ? nota : {}
  const trib = n.tributos && typeof n.tributos === 'object' ? n.tributos : {}
  return {
    ...vazio,
    nota_fiscal: typeof nota === 'string' ? nota : (n.numero || ''),
    codigo_verificacao: n.codigo_verificacao || '',
    data_emissao: n.data_emissao || n.dataEmissao || '',
    hora_emissao: n.hora_emissao || '',
    valor_total: n.valor_total ?? '',
    cnpj_emitente: n.emitente?.cnpj || '',
    nome_emitente: n.emitente?.nome || '',
    inscricao_municipal_emitente: n.emitente?.inscricao_municipal || '',
    cnpj_intermediario: n.intermediario?.cnpj || convenio?.cnpj || '',
    nome_intermediario: n.intermediario?.nome || convenio?.nome || '',
    iss_valor: trib.iss ?? '',
    inss_valor: trib.inss ?? '',
    irrf_valor: trib.irrf ?? '',
    csll_valor: trib.csll ?? '',
    cofins_valor: trib.cofins ?? '',
    pis_valor: trib.pis ?? '',
    protocolo: n.protocolo || '',
    lote: n.lote || '',
    vencimento: n.vencimento || '',
    discriminacao: n.discriminacao || '',
    arquivo: null,
  }
}

const normalizarData = (value) => {
  if (!value) return ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const m = String(value).match(/(\d{2})\/(\d{2})\/(\d{4})/)
  return m ? `${m[3]}-${m[2]}-${m[1]}` : ''
}

const extractNf = (texto) => {
  const t = String(texto || '')
  const result = {}
  const numero = t.match(/(?:N[uú]mero da Nota|NFS-e|Nota Fiscal|N[º°])[^\d]{0,20}(\d{3,15})/i)
  if (numero) result.nota_fiscal = numero[1].replace(/^0+/, '') || numero[1]
  const codigo = t.match(/C[oó]digo (?:de )?Verifica[cç][aã]o[:\s]*([A-Z0-9-]{4,30})/i)
  if (codigo) result.codigo_verificacao = codigo[1].trim().toUpperCase()
  const data = t.match(/(?:Data(?: e Hora)? de Emiss[aã]o|Emiss[aã]o)[:\s]*(\d{2}\/\d{2}\/\d{4})/i)
  if (data) result.data_emissao = normalizarData(data[1])
  const hora = t.match(/(?:Data e Hora de Emiss[aã]o)[^\n]*(\d{2}:\d{2}(?::\d{2})?)/i)
  if (hora) result.hora_emissao = hora[1].slice(0, 5)
  const valor = t.match(/(?:VALOR TOTAL(?: DO SERVI[ÇC]O| COBRADO)?|Valor Total)[^\d]{0,20}([\d.]+,\d{2})/i)
  if (valor) result.valor_total = String(parseMoney(valor[1]) ?? '')
  const protocolo = t.match(/(?:PROTOCOLO|Identificador Nacional)[:\s]*(\d{6,20})/i)
  if (protocolo) result.protocolo = protocolo[1]
  const lote = t.match(/LOTE(?: DE PROCESSAMENTO)?[:\s]*(\d+)/i)
  if (lote) result.lote = lote[1]
  const venc = t.match(/Vencimento[^\d]*(\d{2}\/\d{2}\/\d{4})/i)
  if (venc) result.vencimento = normalizarData(venc[1])

  const prestador = t.match(/PRESTADOR DE SERVI[ÇC]OS([\s\S]*?)(?=TOMADOR DE SERVI[ÇC]OS|INTERMEDI[ÁA]RIO|$)/i)?.[1] || ''
  const tomador = t.match(/TOMADOR DE SERVI[ÇC]OS([\s\S]*?)(?=INTERMEDI[ÁA]RIO|DISCRIMINA[ÇC][ÃA]O|$)/i)?.[1] || ''
  const cnpjPrestador = prestador.match(/(?:CPF\/CNPJ|CNPJ)[:\s]*([\d./-]{14,20})/i)
  if (cnpjPrestador) result.cnpj_emitente = cnpjPrestador[1].trim()
  const nomePrestador = prestador.match(/Nome\/Raz[aã]o Social[:\s]*([^\n]{3,100})/i)
  if (nomePrestador) result.nome_emitente = nomePrestador[1].trim()
  const im = prestador.match(/Inscri[cç][aã]o Municipal[:\s]*([\d.-]+)/i)
  if (im) result.inscricao_municipal_emitente = im[1].trim()
  const cnpjTomador = tomador.match(/(?:CPF\/CNPJ|CNPJ)[:\s]*([\d./-]{14,20})/i)
  if (cnpjTomador) result.cnpj_intermediario = cnpjTomador[1].trim()
  const nomeTomador = tomador.match(/Nome\/Raz[aã]o Social[:\s]*([^\n]{3,100})/i)
  if (nomeTomador) result.nome_intermediario = nomeTomador[1].trim()

  const map = {
    iss_valor: /Valor do ISS[^\d]*([\d.]+,\d{2})/i,
    inss_valor: /(?:INSS|Contribui[cç][aã]o Previdenci[áa]ria)[^\d]*([\d.]+,\d{2})/i,
    irrf_valor: /IRRF[^\d]*([\d.]+,\d{2})/i,
    csll_valor: /CSLL[^\d]*([\d.]+,\d{2})/i,
    cofins_valor: /COFINS[^\d]*([\d.]+,\d{2})/i,
    pis_valor: /PIS(?:\/PASEP)?[^\d]*([\d.]+,\d{2})/i,
  }
  Object.entries(map).forEach(([key, regex]) => {
    const m = t.match(regex)
    if (m) result[key] = String(parseMoney(m[1]) ?? '')
  })
  const discr = t.match(/DISCRIMINA[ÇC][ÃA]O DE SERVI[ÇC]OS([\s\S]*?)(?=VALOR TOTAL|OUTRAS INFORMA|$)/i)
  if (discr) result.discriminacao = discr[1].replace(/\s+/g, ' ').trim().slice(0, 1000)
  return result
}

export default function UploadNotaFiscalV2() {
  const { id } = useParams()
  const navigate = useNavigate()
  const fileInputRef = useRef(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [ocrProgress, setOcrProgress] = useState(0)
  const [conciliacao, setConciliacao] = useState(null)
  const [formData, setFormData] = useState(vazio)
  const [snapshot, setSnapshot] = useState(vazio)
  const [editando, setEditando] = useState(false)
  const [tab, setTab] = useState('dados')
  const [ocrData, setOcrData] = useState(null)
  const [showOcr, setShowOcr] = useState(false)
  const [selecionaveis, setSelecionaveis] = useState([])
  const [selecionadas, setSelecionadas] = useState([])
  const [search, setSearch] = useState('')
  const [showLinks, setShowLinks] = useState(false)

  const notaExistente = conciliacao?.metadata?.nota_fiscal
  const temNota = Boolean(typeof notaExistente === 'string' ? notaExistente : notaExistente?.numero)
  const somenteVisualizacao = temNota && !editando
  const selectedIds = useMemo(() => new Set(selecionadas.map((c) => c.id)), [selecionadas])
  const filtradas = useMemo(() => selecionaveis.filter((c) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return [c.numero_lote, c.unidades?.nome, c.data_competencia].some((v) => String(v || '').toLowerCase().includes(q))
  }), [selecionaveis, search])

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        setLoading(true)
        const { data, error } = await supabase
          .from('conciliacoes')
          .select('*, unidades(id,nome,cnpj,cidade,uf), convenios(id,nome,cnpj)')
          .eq('id', id)
          .single()
        if (error) throw error
        if (!alive) return
        setConciliacao(data)
        const base = fromNota(data?.metadata?.nota_fiscal, data?.convenios)
        if (!base.data_emissao) base.data_emissao = new Date().toISOString().slice(0, 10)
        setFormData(base)
        setSnapshot(base)

        if (data?.tenant_id && data?.convenio_id) {
          const { data: outras } = await supabase
            .from('conciliacoes')
            .select('id, numero_lote, valor_cobrado, data_competencia, metadata, unidades(id,nome), convenios(id,nome)')
            .eq('tenant_id', data.tenant_id)
            .eq('convenio_id', data.convenio_id)
            .neq('id', id)
            .order('data_competencia', { ascending: false })
          setSelecionaveis((outras || []).filter((c) => !c.metadata?.nota_fiscal))
        }
      } catch (error) {
        console.error('Erro ao carregar nota fiscal:', error)
        void swalInfo('Aviso', 'Não foi possível carregar os dados da nota fiscal.')
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => { alive = false }
  }, [id])

  const setField = (key, value) => setFormData((prev) => ({ ...prev, [key]: value }))

  const cancelarEdicao = () => {
    setFormData({ ...snapshot, arquivo: null })
    setOcrData(null)
    setSelecionadas([])
    setEditando(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const reconhecer = async (image, prefix = '') => {
    const result = await Tesseract.recognize(image, 'por', {
      logger: (m) => {
        if (m.status === 'recognizing text') setOcrProgress(Math.round((m.progress || 0) * 100))
      },
    })
    return `${prefix}${result?.data?.text || ''}`
  }

  const processarArquivo = async (file) => {
    setProcessing(true)
    setOcrProgress(0)
    try {
      let texto = ''
      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        const bytes = new Uint8Array(await file.arrayBuffer())
        const pdf = await pdfjsLib.getDocument({ data: bytes }).promise
        const pages = Math.min(pdf.numPages, 3)
        for (let i = 1; i <= pages; i += 1) {
          const page = await pdf.getPage(i)
          const viewport = page.getViewport({ scale: 2.2 })
          const canvas = document.createElement('canvas')
          canvas.width = Math.ceil(viewport.width)
          canvas.height = Math.ceil(viewport.height)
          await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise
          texto += await reconhecer(canvas, `\n--- página ${i} ---\n`)
          canvas.width = 0
          canvas.height = 0
        }
      } else {
        texto = await reconhecer(file)
      }
      const extracted = extractNf(texto)
      setOcrData(extracted)
      if (!Object.keys(extracted).length) {
        void swalInfo('Aviso', 'Não foi possível identificar dados úteis na nota. Você pode preencher manualmente.')
      } else {
        setShowOcr(true)
      }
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

  const aplicarOcr = () => {
    if (!ocrData) return
    setFormData((prev) => ({ ...prev, ...Object.fromEntries(Object.entries(ocrData).filter(([, v]) => v !== '' && v !== null && v !== undefined)) }))
    setShowOcr(false)
  }

  const carregarAnexoPersistido = async (nota) => {
    if (!nota || typeof nota !== 'object') return null

    if (nota.anexo_id) {
      const { data, error } = await supabase.from('anexos').select('*').eq('id', nota.anexo_id).maybeSingle()
      if (error) throw error
      if (data) return data
    }

    if (nota.storage_path) {
      const { data, error } = await supabase.from('anexos').select('*').eq('storage_path', nota.storage_path).limit(1)
      if (error) throw error
      if (data?.[0]) return data[0]
    }

    if (nota.url_arquivo) {
      const { data, error } = await supabase.from('anexos').select('*').eq('url', nota.url_arquivo).limit(1)
      if (error) throw error
      if (data?.[0]) return data[0]
    }

    return null
  }

  const clonarAnexoParaConciliacoes = async (anexo, ids) => {
    if (!anexo || !ids.length) return

    let existentesQuery = supabase.from('anexos').select('conciliacao_id').in('conciliacao_id', ids)
    if (anexo.storage_path) existentesQuery = existentesQuery.eq('storage_path', anexo.storage_path)
    else if (anexo.url) existentesQuery = existentesQuery.eq('url', anexo.url)
    else return

    const { data: existentes, error: existentesError } = await existentesQuery
    if (existentesError) throw existentesError
    const idsExistentes = new Set((existentes || []).map((item) => item.conciliacao_id))
    const idsPendentes = ids.filter((conciliacaoId) => !idsExistentes.has(conciliacaoId))
    if (!idsPendentes.length) return

    const clones = idsPendentes.map((conciliacaoId) => ({
      tenant_id: anexo.tenant_id,
      conciliacao_id: conciliacaoId,
      categoria: anexo.categoria,
      nome: anexo.nome,
      descricao: anexo.descricao,
      url: anexo.url,
      storage_path: anexo.storage_path,
      tipo: anexo.tipo,
      tamanho: anexo.tamanho,
      metadata: { ...(anexo.metadata || {}), origem: 'nota_fiscal_compartilhada', anexo_origem_id: anexo.id },
    }))
    const { error } = await supabase.from('anexos').insert(clones)
    if (error) throw error
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!String(formData.nota_fiscal || '').trim()) {
      void swalInfo('Aviso', 'Informe o número da nota fiscal.')
      return
    }
    setSaving(true)
    try {
      const metadataAtual = conciliacao?.metadata && typeof conciliacao.metadata === 'object' ? conciliacao.metadata : {}
      const anterior = metadataAtual.nota_fiscal && typeof metadataAtual.nota_fiscal === 'object' ? metadataAtual.nota_fiscal : {}
      let anexo = null
      if (formData.arquivo) {
        anexo = await uploadAnexoPrivado({
          tenantId: conciliacao.tenant_id,
          conciliacaoId: id,
          categoria: 'nota_fiscal',
          file: formData.arquivo,
          descricao: `Nota Fiscal ${formData.nota_fiscal}`,
          metadata: { origem: 'upload_nota_fiscal' },
        })
      }

      const notaFiscal = {
        ...anterior,
        numero: String(formData.nota_fiscal).trim(),
        codigo_verificacao: formData.codigo_verificacao || null,
        data_emissao: formData.data_emissao || null,
        hora_emissao: formData.hora_emissao || null,
        valor_total: parseMoney(formData.valor_total),
        emitente: {
          ...(anterior.emitente || {}),
          cnpj: formData.cnpj_emitente || null,
          nome: formData.nome_emitente || null,
          inscricao_municipal: formData.inscricao_municipal_emitente || null,
        },
        intermediario: {
          ...(anterior.intermediario || {}),
          cnpj: formData.cnpj_intermediario || null,
          nome: formData.nome_intermediario || null,
        },
        tributos: TAX_KEYS.reduce((acc, key) => ({ ...acc, [key]: parseMoney(formData[`${key}_valor`]) }), {}),
        protocolo: formData.protocolo || null,
        lote: formData.lote || null,
        vencimento: formData.vencimento || null,
        discriminacao: formData.discriminacao || null,
        anexo_id: anexo?.id || anterior.anexo_id || null,
        storage_path: anexo?.storage_path || anterior.storage_path || null,
        url_arquivo: anexo?.url || anterior.url_arquivo || null,
        data_upload: anexo ? new Date().toISOString() : (anterior.data_upload || null),
        atualizado_em: new Date().toISOString(),
      }

      const idsExtras = selecionadas.map((c) => c.id)
      const ids = [id, ...idsExtras]
      for (const concId of ids) {
        const { data: row, error: fetchError } = await supabase.from('conciliacoes').select('metadata, tenant_id').eq('id', concId).single()
        if (fetchError) throw fetchError
        const metadata = row?.metadata && typeof row.metadata === 'object' ? row.metadata : {}
        const { error: updateError } = await supabase
          .from('conciliacoes')
          .update({ metadata: { ...metadata, nota_fiscal: notaFiscal }, updated_at: new Date().toISOString() })
          .eq('id', concId)
        if (updateError) throw updateError
      }

      if (idsExtras.length) {
        const anexoCompartilhavel = anexo || await carregarAnexoPersistido(anterior)
        if (anexoCompartilhavel) await clonarAnexoParaConciliacoes(anexoCompartilhavel, idsExtras)
      }

      void swalInfo('Nota fiscal salva', `NFS-e ${notaFiscal.numero} atualizada em ${ids.length} conciliação(ões).`)
      navigate('/conciliacao')
    } catch (error) {
      console.error('Erro ao salvar NF:', error)
      void swalInfo('Aviso', `Erro ao salvar nota fiscal: ${error.message}`)
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="flex h-screen items-center justify-center bg-gray-50"><Loader className="h-8 w-8 animate-spin text-sky-600" /></div>

  const totalSelecionado = selecionadas.reduce((sum, c) => sum + Number(c.valor_cobrado || 0), 0)
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="sticky top-0 z-20 border-b bg-white px-4 py-3 shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link to="/conciliacao" className="rounded-xl p-2 hover:bg-gray-100"><ArrowLeft className="h-5 w-5 text-gray-600" /></Link>
            <div>
              <h1 className="flex items-center gap-2 text-lg font-bold text-gray-900"><Receipt className="h-5 w-5 text-sky-600" />{temNota ? 'Nota Fiscal' : 'Adicionar Nota Fiscal'}</h1>
              <p className="text-sm text-gray-500">Conciliação {conciliacao?.numero_lote || '—'} · {conciliacao?.convenios?.nome || 'Convênio não identificado'}</p>
            </div>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${somenteVisualizacao ? 'bg-emerald-50 text-emerald-700' : editando ? 'bg-amber-50 text-amber-700' : 'bg-sky-50 text-sky-700'}`}>{somenteVisualizacao ? 'Registrada' : editando ? 'Modo edição' : 'Nova nota'}</span>
        </div>
      </div>

      <div className="mx-auto max-w-6xl p-4">
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border bg-white p-4 shadow-sm"><div className="flex items-center gap-2 text-xs text-gray-500"><Building2 className="h-4 w-4 text-sky-500" />Unidade</div><p className="mt-1 font-semibold text-gray-900">{conciliacao?.unidades?.nome || '—'}</p></div>
          <div className="rounded-xl border bg-white p-4 shadow-sm"><div className="flex items-center gap-2 text-xs text-gray-500"><CreditCard className="h-4 w-4 text-indigo-500" />Convênio</div><p className="mt-1 font-semibold text-gray-900">{conciliacao?.convenios?.nome || '—'}</p></div>
          <div className="rounded-xl border bg-white p-4 shadow-sm"><div className="flex items-center gap-2 text-xs text-gray-500"><Hash className="h-4 w-4 text-purple-500" />Lote / pré-nota</div><p className="mt-1 font-semibold text-gray-900">{conciliacao?.numero_lote || '—'}</p></div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <main className="space-y-4">
            <section className="rounded-xl border bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 text-sm font-semibold text-gray-800"><Scan className="h-4 w-4 text-sky-600" />Documento da NFS-e</h2><span className="flex items-center gap-1 text-xs text-gray-400"><ShieldCheck className="h-3.5 w-3.5" />Anexo privado</span></div>
              <div className="rounded-xl border-2 border-dashed border-gray-200 bg-gray-50/60 p-6 text-center">
                {processing ? <><Loader className="mx-auto h-9 w-9 animate-spin text-sky-600" /><p className="mt-2 text-sm font-medium text-gray-700">Lendo documento...</p><div className="mx-auto mt-3 h-2 max-w-md overflow-hidden rounded-full bg-gray-200"><div className="h-full bg-sky-600 transition-all" style={{ width: `${ocrProgress}%` }} /></div></> : formData.arquivo ? <div><div className="flex items-center justify-center gap-3">{formData.arquivo.type.includes('pdf') ? <File className="h-9 w-9 text-rose-500" /> : <Image className="h-9 w-9 text-emerald-500" />}<div className="text-left"><p className="text-sm font-semibold">{formData.arquivo.name}</p><p className="text-xs text-gray-500">{(formData.arquivo.size / 1024).toFixed(1)} KB</p></div></div><button type="button" disabled={somenteVisualizacao} onClick={() => setField('arquivo', null)} className="mt-3 rounded-lg border px-3 py-1.5 text-sm hover:bg-white disabled:opacity-50"><X className="mr-1 inline h-4 w-4" />Remover</button></div> : <><Upload className="mx-auto h-10 w-10 text-gray-400" /><p className="mt-2 text-sm font-medium text-gray-700">PDF ou imagem da nota fiscal</p><p className="mt-1 text-xs text-gray-500">O OCR sugere os campos e você confirma antes de salvar.</p><input ref={fileInputRef} id="nf-file" type="file" accept=".pdf,.jpg,.jpeg,.png,.bmp,.tif,.tiff,.gif" className="hidden" onChange={handleFile} /><label htmlFor="nf-file" className={`mt-4 inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-medium text-white ${somenteVisualizacao ? 'pointer-events-none opacity-50' : 'cursor-pointer hover:bg-sky-700'}`}><Scan className="h-4 w-4" />Selecionar e ler</label></>}
              </div>
            </section>

            <form onSubmit={handleSubmit} className="rounded-xl border bg-white shadow-sm">
              <div className="flex gap-2 overflow-x-auto border-b px-4 pt-3">
                {[['dados','Dados da NF',FileText],['tributos','Tributos da NF',Wallet],['vinculos','Vínculos',Layers]].map(([key,label,Icon]) => <button key={key} type="button" onClick={() => setTab(key)} className={`flex shrink-0 items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium ${tab === key ? 'border-sky-600 text-sky-700' : 'border-transparent text-gray-500 hover:text-gray-800'}`}><Icon className="h-4 w-4" />{label}</button>)}
              </div>

              <div className="p-4">
                {tab === 'dados' && <div className="grid gap-4 sm:grid-cols-2">
                  <Field icon={Hash} label="Número da Nota Fiscal *" disabled={somenteVisualizacao} value={formData.nota_fiscal} onChange={(v) => setField('nota_fiscal', v)} />
                  <Field icon={CheckCircle} label="Código de Verificação" disabled={somenteVisualizacao} value={formData.codigo_verificacao} onChange={(v) => setField('codigo_verificacao', v)} />
                  <Field icon={Calendar} type="date" label="Data de Emissão" disabled={somenteVisualizacao} value={formData.data_emissao} onChange={(v) => setField('data_emissao', v)} />
                  <Field icon={Clock} type="time" label="Hora de Emissão" disabled={somenteVisualizacao} value={formData.hora_emissao} onChange={(v) => setField('hora_emissao', v)} />
                  <Field icon={DollarSign} type="number" step="0.01" label="Valor Total (R$)" disabled={somenteVisualizacao} value={formData.valor_total} onChange={(v) => setField('valor_total', v)} />
                  <Field icon={Calendar} type="date" label="Vencimento" disabled={somenteVisualizacao} value={formData.vencimento} onChange={(v) => setField('vencimento', v)} />
                  <Field icon={Building2} label="CNPJ Emitente" disabled={somenteVisualizacao} value={formData.cnpj_emitente} onChange={(v) => setField('cnpj_emitente', v)} />
                  <Field icon={Building2} label="Nome Emitente" disabled={somenteVisualizacao} value={formData.nome_emitente} onChange={(v) => setField('nome_emitente', v)} />
                  <Field icon={Hash} label="Inscrição Municipal" disabled={somenteVisualizacao} value={formData.inscricao_municipal_emitente} onChange={(v) => setField('inscricao_municipal_emitente', v)} />
                  <Field icon={CreditCard} label="CNPJ Tomador / Intermediário" disabled={somenteVisualizacao} value={formData.cnpj_intermediario} onChange={(v) => setField('cnpj_intermediario', v)} />
                  <Field icon={CreditCard} label="Nome Tomador / Intermediário" disabled={somenteVisualizacao} value={formData.nome_intermediario} onChange={(v) => setField('nome_intermediario', v)} />
                  <Field icon={Hash} label="Protocolo" disabled={somenteVisualizacao} value={formData.protocolo} onChange={(v) => setField('protocolo', v)} />
                  <Field icon={Layers} label="Lote" disabled={somenteVisualizacao} value={formData.lote} onChange={(v) => setField('lote', v)} />
                  <div className="sm:col-span-2"><label className="mb-1 block text-xs font-medium text-gray-600">Discriminação dos serviços</label><textarea rows={4} disabled={somenteVisualizacao} value={formData.discriminacao} onChange={(e) => setField('discriminacao', e.target.value)} className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-sky-500 focus:ring-2 focus:ring-sky-100 disabled:bg-gray-50" /></div>
                </div>}

                {tab === 'tributos' && <div><div className="mb-4 rounded-xl border border-sky-100 bg-sky-50 p-3 text-sm text-sky-800"><Wallet className="mr-2 inline h-4 w-4" />Estes valores pertencem à <strong>Nota Fiscal</strong> e permanecem separados dos tributos retidos pela operadora no demonstrativo TISS.</div><div className="grid gap-4 sm:grid-cols-3">{TAX_KEYS.map((key) => <Field key={key} icon={DollarSign} type="number" step="0.01" label={`${key.toUpperCase()} (R$)`} disabled={somenteVisualizacao} value={formData[`${key}_valor`]} onChange={(v) => setField(`${key}_valor`, v)} />)}</div></div>}

                {tab === 'vinculos' && <div><div className="rounded-xl border bg-gray-50 p-4"><div className="flex items-start justify-between gap-3"><div><h3 className="flex items-center gap-2 text-sm font-semibold"><Layers className="h-4 w-4 text-purple-600" />Conciliações que compõem a mesma NF</h3><p className="mt-1 text-xs text-gray-500">A conciliação atual já está incluída. Selecione outras do mesmo convênio sem nota fiscal registrada.</p></div><button type="button" disabled={somenteVisualizacao} onClick={() => setShowLinks(true)} className="rounded-xl bg-purple-600 px-3 py-2 text-xs font-medium text-white hover:bg-purple-700 disabled:opacity-50">Selecionar</button></div>{selecionadas.length > 0 && <div className="mt-4 space-y-2">{selecionadas.map((c) => <div key={c.id} className="flex items-center justify-between rounded-lg border bg-white p-3"><div><p className="text-sm font-medium">{c.unidades?.nome || 'Unidade'}</p><p className="text-xs text-gray-500">Lote {c.numero_lote || '—'}</p></div><p className="text-sm font-semibold text-emerald-600">R$ {moeda(c.valor_cobrado)}</p></div>)}<div className="flex justify-between border-t pt-3 text-sm"><span>Total adicional</span><strong className="text-emerald-700">R$ {moeda(totalSelecionado)}</strong></div></div>}</div></div>}
              </div>

              <div className="flex flex-wrap justify-end gap-2 border-t bg-gray-50 p-4">
                <Link to="/conciliacao" className="rounded-xl border bg-white px-4 py-2 text-sm hover:bg-gray-100">Voltar</Link>
                {somenteVisualizacao ? <button type="button" onClick={() => setEditando(true)} className="flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2 text-sm font-medium text-white hover:bg-sky-700"><Edit className="h-4 w-4" />Editar NF</button> : <><>{temNota && <button type="button" onClick={cancelarEdicao} className="rounded-xl border bg-white px-4 py-2 text-sm hover:bg-gray-100">Cancelar edição</button>}</><button type="submit" disabled={saving} className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"><Save className="h-4 w-4" />{saving ? 'Salvando...' : temNota ? 'Salvar alterações' : 'Salvar Nota Fiscal'}</button></>}
              </div>
            </form>
          </main>

          <aside className="space-y-4">
            <div className="rounded-xl border bg-white p-4 shadow-sm"><h3 className="flex items-center gap-2 text-sm font-semibold"><Sparkles className="h-4 w-4 text-amber-500" />Resumo</h3><div className="mt-3 space-y-3 text-sm"><Summary label="NFS-e" value={formData.nota_fiscal || '—'} /><Summary label="Valor" value={formData.valor_total !== '' ? `R$ ${moeda(parseMoney(formData.valor_total))}` : '—'} /><Summary label="Emissão" value={formData.data_emissao || '—'} /><Summary label="Código" value={formData.codigo_verificacao || '—'} /></div></div>
            <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4"><div className="flex gap-2"><ShieldCheck className="mt-0.5 h-5 w-5 text-emerald-600" /><div><p className="text-sm font-semibold text-emerald-800">Documento protegido</p><p className="mt-1 text-xs leading-relaxed text-emerald-700">O comprovante é armazenado no bucket privado. A tela não gera URL pública para a nota fiscal.</p></div></div></div>
          </aside>
        </div>
      </div>

      {showOcr && ocrData && <Modal title="Dados reconhecidos" icon={Sparkles} onClose={() => setShowOcr(false)}><div className="space-y-2">{Object.entries(ocrData).map(([key,value]) => <div key={key} className="flex items-start justify-between gap-4 rounded-lg bg-gray-50 px-3 py-2 text-sm"><span className="text-gray-500">{key.replaceAll('_',' ')}</span><strong className="max-w-[60%] text-right break-words">{String(value)}</strong></div>)}</div><div className="mt-4 flex justify-end gap-2"><button onClick={() => setShowOcr(false)} className="rounded-xl border px-4 py-2 text-sm">Ignorar</button><button onClick={aplicarOcr} className="flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-medium text-white"><Check className="h-4 w-4" />Aplicar dados</button></div></Modal>}

      {showLinks && <Modal title="Vincular conciliações" icon={Layers} onClose={() => setShowLinks(false)} wide><div className="mb-3 flex items-center gap-2 rounded-xl border px-3"><Search className="h-4 w-4 text-gray-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por lote, unidade ou competência" className="w-full py-2 text-sm outline-none" /></div><div className="max-h-[55vh] space-y-2 overflow-y-auto">{filtradas.map((c) => { const selected = selectedIds.has(c.id); return <button key={c.id} type="button" onClick={() => setSelecionadas((prev) => selected ? prev.filter((x) => x.id !== c.id) : [...prev, c])} className={`flex w-full items-center justify-between rounded-xl border p-3 text-left ${selected ? 'border-purple-300 bg-purple-50' : 'border-gray-200 hover:bg-gray-50'}`}><div className="flex items-center gap-3"><span className={`flex h-5 w-5 items-center justify-center rounded border ${selected ? 'border-purple-600 bg-purple-600 text-white' : 'border-gray-300'}`}>{selected && <Check className="h-3.5 w-3.5" />}</span><div><p className="text-sm font-medium">{c.unidades?.nome || 'Unidade'}</p><p className="text-xs text-gray-500">Lote {c.numero_lote || '—'} · {c.data_competencia || 'sem competência'}</p></div></div><strong className="text-sm text-emerald-600">R$ {moeda(c.valor_cobrado)}</strong></button>})}{filtradas.length === 0 && <div className="py-8 text-center text-sm text-gray-500">Nenhuma conciliação disponível.</div>}</div><div className="mt-4 flex items-center justify-between border-t pt-4"><span className="text-sm text-gray-500">{selecionadas.length} selecionada(s)</span><button onClick={() => setShowLinks(false)} className="rounded-xl bg-purple-600 px-4 py-2 text-sm font-medium text-white">Confirmar</button></div></Modal>}
    </div>
  )
}

function Field({ label, icon: Icon, value, onChange, disabled, type = 'text', step }) {
  return <div><label className="mb-1 block text-xs font-medium text-gray-600">{label}</label><div className="relative"><Icon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><input type={type} step={step} disabled={disabled} value={value ?? ''} onChange={(e) => onChange(e.target.value)} className="w-full rounded-xl border border-gray-200 py-2 pl-9 pr-3 text-sm focus:border-sky-500 focus:ring-2 focus:ring-sky-100 disabled:bg-gray-50 disabled:text-gray-600" /></div></div>
}

function Summary({ label, value }) {
  return <div className="flex items-start justify-between gap-4"><span className="text-gray-500">{label}</span><strong className="text-right text-gray-900">{value}</strong></div>
}

function Modal({ title, icon: Icon, children, onClose, wide = false }) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3"><div className={`max-h-[92vh] w-full overflow-hidden rounded-2xl bg-white shadow-2xl ${wide ? 'max-w-3xl' : 'max-w-lg'}`}><div className="flex items-center justify-between border-b px-5 py-4"><h3 className="flex items-center gap-2 font-bold text-gray-900"><Icon className="h-5 w-5 text-sky-600" />{title}</h3><button onClick={onClose} className="rounded-lg p-1.5 hover:bg-gray-100"><X className="h-5 w-5" /></button></div><div className="max-h-[calc(92vh-68px)] overflow-y-auto p-5">{children}</div></div></div>
}
