import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import * as pdfjsLib from 'pdfjs-dist'
import * as Tesseract from 'tesseract.js'
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  CreditCard,
  File,
  FileCode,
  FileText,
  Hash,
  Image,
  Loader,
  Scan,
  Save,
  Upload,
  X,
} from 'lucide-react'
import { swalInfo } from '../../lib/swal'
import { supabase } from '../../lib/supabase/client'
import { extractOcrDocumentData } from '../../lib/protocolOcr'
import { uploadAnexoPrivado } from '../../services/anexosService'

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString()

const hoje = () => new Date().toISOString().slice(0, 10)

const normalizarData = (valor = '') => {
  const texto = String(valor || '').trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) return texto
  const match = texto.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/)
  return match ? `${match[3]}-${match[2]}-${match[1]}` : ''
}

const extrairDatas = (texto = '') => {
  const datas = new Set()
  for (const match of String(texto).matchAll(/\b(\d{2}[/-]\d{2}[/-]\d{4}|\d{4}-\d{2}-\d{2})\b/g)) {
    const data = normalizarData(match[1])
    if (data) datas.add(data)
  }
  return [...datas]
}

const parseXmlProtocolo = (xmlText) => {
  const parser = new DOMParser()
  const xmlDoc = parser.parseFromString(xmlText, 'text/xml')
  if (xmlDoc.querySelector('parsererror')) throw new Error('XML inválido.')

  const texto = (seletores) => {
    for (const seletor of seletores) {
      const valor = xmlDoc.querySelector(seletor)?.textContent?.trim()
      if (valor) return valor
    }
    return ''
  }

  return {
    numeroProtocolo: texto(['protocoloRecebimento numeroProtocolo', 'numeroProtocolo']),
    numeroLote: texto(['protocoloRecebimento numeroLote', 'numeroLote']),
    dataEnvio: normalizarData(texto(['protocoloRecebimento dataEnvioLote', 'dataEnvioLote', 'dataRegistro'])),
    origem: 'xml_tiss',
    pagina: null,
    score: 100,
    contexto: 'XML TISS',
    requerConfirmacao: false,
  }
}

const analisarPaginas = (paginas) => {
  const protocolos = []
  const lotes = []
  const datas = new Set()

  paginas.forEach(({ pagina, texto }) => {
    const dados = extractOcrDocumentData(texto)
    dados.protocolos.forEach((candidate) => protocolos.push({ ...candidate, pagina }))
    dados.lotes.forEach((lote) => lotes.push({ value: lote, pagina }))
    extrairDatas(texto).forEach((data) => datas.add(data))
  })

  protocolos.sort((a, b) => b.score - a.score)
  const melhor = protocolos[0] || null
  const segundo = protocolos[1] || null
  const ambiguo = Boolean(melhor && segundo && Math.abs(melhor.score - segundo.score) < 20)
  const requerConfirmacao = !melhor || melhor.score < 70 || ambiguo

  return {
    protocolos,
    lotes,
    datas: [...datas],
    melhor,
    requerConfirmacao,
  }
}

export default function UploadProtocolo() {
  const { id } = useParams()
  const navigate = useNavigate()
  const fileInputRef = useRef(null)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [ocrProgress, setOcrProgress] = useState(0)
  const [ocrStatus, setOcrStatus] = useState('')
  const [conciliacao, setConciliacao] = useState(null)
  const [protocolo, setProtocolo] = useState('')
  const [dataProtocolo, setDataProtocolo] = useState(hoje())
  const [observacao, setObservacao] = useState('')
  const [arquivo, setArquivo] = useState(null)
  const [tipoProtocolo, setTipoProtocolo] = useState('manual')
  const [editando, setEditando] = useState(false)
  const [analise, setAnalise] = useState(null)
  const [candidatoSelecionado, setCandidatoSelecionado] = useState(null)
  const [loteSelecionado, setLoteSelecionado] = useState('')
  const [confirmadoPeloUsuario, setConfirmadoPeloUsuario] = useState(false)

  useEffect(() => {
    let ativo = true
    const carregar = async () => {
      try {
        const { data, error } = await supabase
          .from('conciliacoes')
          .select('*, unidades(nome), convenios(nome)')
          .eq('id', id)
          .single()
        if (error) throw error
        if (!ativo) return

        setConciliacao(data)
        const protocolos = Array.isArray(data?.metadata?.protocolos) ? data.metadata.protocolos : []
        const ultimo = protocolos.at(-1)
        const numeroExistente = data?.protocolo || ultimo?.numero || ''
        setProtocolo(numeroExistente)
        if (ultimo?.data_registro) setDataProtocolo(normalizarData(ultimo.data_registro) || hoje())
        setObservacao(ultimo?.observacao || '')
        setTipoProtocolo(ultimo?.tipo || 'manual')
      } catch (error) {
        console.error('Erro ao carregar conciliação:', error)
        void swalInfo('Aviso', 'Não foi possível carregar a conciliação.')
      } finally {
        if (ativo) setLoading(false)
      }
    }
    carregar()
    return () => { ativo = false }
  }, [id])

  const protocoloJaExiste = Boolean(conciliacao?.protocolo)
  const somenteVisualizacao = protocoloJaExiste && !editando

  const candidatosVisiveis = useMemo(() => analise?.protocolos?.slice(0, 8) || [], [analise])
  const lotesVisiveis = useMemo(() => {
    const mapa = new Map()
    ;(analise?.lotes || []).forEach((item) => {
      if (!mapa.has(item.value)) mapa.set(item.value, item)
    })
    return [...mapa.values()].slice(0, 8)
  }, [analise])

  const reconhecerImagem = async (imagem, pagina, totalPaginas) => {
    const result = await Tesseract.recognize(imagem, 'por', {
      logger: (m) => {
        if (m.status !== 'recognizing text') return
        const parcial = Number(m.progress || 0)
        const progresso = Math.round((((pagina - 1) + parcial) / totalPaginas) * 100)
        setOcrProgress(progresso)
        setOcrStatus(`Lendo página ${pagina} de ${totalPaginas}: ${Math.round(parcial * 100)}%`)
      },
    })
    return result?.data?.text || ''
  }

  const processarPdf = async (file) => {
    const bytes = new Uint8Array(await file.arrayBuffer())
    const pdf = await pdfjsLib.getDocument({ data: bytes }).promise
    const paginas = []

    for (let numero = 1; numero <= pdf.numPages; numero += 1) {
      setOcrStatus(`Renderizando página ${numero} de ${pdf.numPages}...`)
      const pagina = await pdf.getPage(numero)
      const viewport = pagina.getViewport({ scale: 2 })
      const canvas = document.createElement('canvas')
      const context = canvas.getContext('2d', { willReadFrequently: true })
      canvas.width = Math.ceil(viewport.width)
      canvas.height = Math.ceil(viewport.height)
      await pagina.render({ canvasContext: context, viewport }).promise
      const texto = await reconhecerImagem(canvas, numero, pdf.numPages)
      paginas.push({ pagina: numero, texto })
      canvas.width = 0
      canvas.height = 0
    }

    return paginas
  }

  const processarImagem = async (file) => [{ pagina: 1, texto: await reconhecerImagem(file, 1, 1) }]

  const aplicarAnalise = (resultado) => {
    setAnalise(resultado)
    setLoteSelecionado(resultado.lotes?.[0]?.value || '')
    setConfirmadoPeloUsuario(false)

    if (resultado.melhor && !resultado.requerConfirmacao) {
      setCandidatoSelecionado(resultado.melhor)
      setProtocolo(resultado.melhor.value)
      setTipoProtocolo('ocr')
    } else {
      setCandidatoSelecionado(null)
      setProtocolo('')
    }

    if (resultado.datas?.length === 1) setDataProtocolo(resultado.datas[0])
  }

  const processarArquivo = async (file) => {
    const nome = file.name.toLowerCase()
    setProcessing(true)
    setOcrProgress(0)
    setAnalise(null)
    setCandidatoSelecionado(null)
    setConfirmadoPeloUsuario(false)

    try {
      if (nome.endsWith('.xml')) {
        setOcrStatus('Lendo XML TISS...')
        const dados = parseXmlProtocolo(await file.text())
        if (!dados.numeroProtocolo) {
          setProtocolo('')
          void swalInfo('Aviso', 'O XML não contém um número de protocolo identificável. Informe o protocolo da operadora manualmente.')
          return
        }
        setProtocolo(dados.numeroProtocolo)
        setLoteSelecionado(dados.numeroLote || '')
        if (dados.dataEnvio) setDataProtocolo(dados.dataEnvio)
        setTipoProtocolo('xml')
        setCandidatoSelecionado({ value: dados.numeroProtocolo, score: 100, pagina: null, context: 'XML TISS' })
        setConfirmadoPeloUsuario(true)
        setAnalise({ protocolos: [], lotes: dados.numeroLote ? [{ value: dados.numeroLote, pagina: null }] : [], datas: dados.dataEnvio ? [dados.dataEnvio] : [], melhor: null, requerConfirmacao: false })
        return
      }

      const paginas = nome.endsWith('.pdf') ? await processarPdf(file) : await processarImagem(file)
      const resultado = analisarPaginas(paginas)
      aplicarAnalise(resultado)

      if (!resultado.melhor) {
        void swalInfo('Aviso', 'O OCR não encontrou um protocolo confiável. Informe manualmente o protocolo fornecido pela operadora.')
      } else if (resultado.requerConfirmacao) {
        void swalInfo('Confirmação necessária', 'O OCR encontrou candidatos, mas não há confiança suficiente para escolher sozinho. Selecione e confirme o protocolo correto da operadora.')
      }
    } catch (error) {
      console.error('Erro no OCR:', error)
      setProtocolo('')
      void swalInfo('Aviso', `Não foi possível processar o arquivo: ${error.message}`)
    } finally {
      setProcessing(false)
      setOcrProgress(0)
      setOcrStatus('')
    }
  }

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    const nome = file.name.toLowerCase()
    if (!/\.(pdf|xml|jpe?g|png|bmp|tiff?|gif)$/.test(nome)) {
      void swalInfo('Aviso', 'Formato não suportado. Use PDF, XML ou imagem.')
      event.target.value = ''
      return
    }
    setArquivo(file)
    setTipoProtocolo(nome.endsWith('.xml') ? 'xml' : 'arquivo')
    await processarArquivo(file)
  }

  const selecionarProtocolo = (candidate) => {
    setCandidatoSelecionado(candidate)
    setProtocolo(candidate.value)
    setTipoProtocolo('ocr')
    setConfirmadoPeloUsuario(true)
  }

  const limparArquivo = () => {
    setArquivo(null)
    setAnalise(null)
    setCandidatoSelecionado(null)
    setLoteSelecionado('')
    setConfirmadoPeloUsuario(false)
    if (!conciliacao?.protocolo) setProtocolo('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const numero = protocolo.trim()
    if (!numero) {
      void swalInfo('Aviso', 'Informe o número real do protocolo fornecido pela operadora.')
      return
    }

    if (analise?.requerConfirmacao && candidatoSelecionado && !confirmadoPeloUsuario) {
      void swalInfo('Aviso', 'Confirme manualmente o protocolo reconhecido pelo OCR antes de salvar.')
      return
    }

    setSaving(true)
    try {
      let anexo = null
      if (arquivo) {
        anexo = await uploadAnexoPrivado({
          tenantId: conciliacao.tenant_id,
          conciliacaoId: id,
          categoria: 'protocolo',
          file: arquivo,
          descricao: `Comprovante do protocolo ${numero}`,
          metadata: { origem: 'upload_protocolo' },
        })
      }

      const metadataAtual = conciliacao?.metadata && typeof conciliacao.metadata === 'object' ? conciliacao.metadata : {}
      const historico = Array.isArray(metadataAtual.protocolos) ? [...metadataAtual.protocolos] : []
      const origemOcr = candidatoSelecionado ? {
        pagina: candidatoSelecionado.pagina || null,
        score: candidatoSelecionado.score ?? null,
        trecho: candidatoSelecionado.context || null,
        confirmado_manualmente: Boolean(confirmadoPeloUsuario),
      } : null

      historico.push({
        numero,
        data_registro: dataProtocolo || null,
        tipo: tipoProtocolo,
        observacao: observacao || null,
        anexo_id: anexo?.id || null,
        storage_path: anexo?.storage_path || null,
        lote: loteSelecionado || null,
        origem_ocr: origemOcr,
        data_cadastro: new Date().toISOString(),
      })

      const metadata = {
        ...metadataAtual,
        protocolo: numero,
        protocolos: historico,
      }

      const { error } = await supabase
        .from('conciliacoes')
        .update({ protocolo: numero, metadata, updated_at: new Date().toISOString() })
        .eq('id', id)
      if (error) throw error

      void swalInfo('Protocolo salvo', `Protocolo ${numero} registrado com sucesso.`)
      navigate('/conciliacao')
    } catch (error) {
      console.error('Erro ao salvar protocolo:', error)
      void swalInfo('Aviso', `Erro ao salvar protocolo: ${error.message}`)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="flex h-screen items-center justify-center bg-gray-50"><Loader className="h-8 w-8 animate-spin text-blue-600" /></div>
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="sticky top-0 z-10 border-b bg-white px-4 py-3">
        <div className="flex items-center gap-3">
          <Link to="/conciliacao" className="rounded-lg p-1.5 hover:bg-gray-100"><ArrowLeft className="h-5 w-5 text-gray-600" /></Link>
          <div>
            <h1 className="flex items-center gap-2 text-lg font-bold text-gray-900"><Hash className="h-5 w-5 text-blue-600" />Adicionar Protocolo</h1>
            <p className="text-sm text-gray-600">Conciliação: {conciliacao?.numero_lote || '—'}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3">
        <main className="border-r p-4 lg:col-span-2">
          <div className="mb-4 rounded-xl border bg-white p-4 shadow-sm">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex items-center gap-2"><Building2 className="h-4 w-4 text-gray-400" /><div><p className="text-xs text-gray-500">Unidade</p><p className="text-sm font-medium">{conciliacao?.unidades?.nome || '—'}</p></div></div>
              <div className="flex items-center gap-2"><CreditCard className="h-4 w-4 text-gray-400" /><div><p className="text-xs text-gray-500">Convênio</p><p className="text-sm font-medium">{conciliacao?.convenios?.nome || '—'}</p></div></div>
            </div>
          </div>

          <div className="mb-4 rounded-xl border bg-white p-4 shadow-sm">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-medium"><Scan className="h-4 w-4 text-blue-600" />Comprovante da operadora</h2>
            <div className="rounded-xl border-2 border-dashed border-gray-300 p-6 text-center">
              {processing ? (
                <div className="py-3"><Loader className="mx-auto mb-3 h-9 w-9 animate-spin text-blue-600" /><p className="text-sm font-medium text-gray-700">{ocrStatus || 'Processando...'}</p>{ocrProgress > 0 && <div className="mx-auto mt-3 max-w-md"><div className="h-2 rounded-full bg-gray-200"><div className="h-2 rounded-full bg-blue-600 transition-all" style={{ width: `${ocrProgress}%` }} /></div><p className="mt-1 text-xs text-gray-500">{ocrProgress}%</p></div>}</div>
              ) : arquivo ? (
                <div><div className="mb-3 flex items-center justify-center gap-3">{arquivo.name.toLowerCase().endsWith('.pdf') ? <File className="h-9 w-9 text-red-500" /> : arquivo.name.toLowerCase().endsWith('.xml') ? <FileCode className="h-9 w-9 text-purple-500" /> : <Image className="h-9 w-9 text-green-500" />}<div className="text-left"><p className="text-sm font-medium">{arquivo.name}</p><p className="text-xs text-gray-500">{(arquivo.size / 1024).toFixed(1)} KB</p></div></div><button type="button" disabled={somenteVisualizacao} onClick={limparArquivo} className="rounded-lg border px-3 py-1.5 text-sm hover:bg-gray-50 disabled:opacity-50">Remover</button></div>
              ) : (
                <><Upload className="mx-auto mb-3 h-10 w-10 text-gray-400" /><p className="mb-1 text-sm text-gray-700">PDF, XML ou imagem do protocolo da operadora</p><p className="mb-4 text-xs text-gray-500">PDFs são lidos página por página. O MedSync não gera números de protocolo.</p><input ref={fileInputRef} id="protocol-file" type="file" accept=".pdf,.xml,.jpg,.jpeg,.png,.bmp,.tif,.tiff,.gif" onChange={handleFileChange} className="hidden" /><label htmlFor="protocol-file" className={`inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm text-white ${somenteVisualizacao ? 'pointer-events-none opacity-50' : 'cursor-pointer hover:bg-blue-700'}`}><Scan className="h-4 w-4" />Selecionar arquivo</label></>
              )}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="rounded-xl border bg-white p-4 shadow-sm">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-medium"><FileText className="h-4 w-4 text-blue-600" />Dados do protocolo</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div><label className="mb-1 block text-xs font-medium">Número do Protocolo *</label><div className="relative"><Hash className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><input disabled={somenteVisualizacao} value={protocolo} onChange={(e) => { setProtocolo(e.target.value); setCandidatoSelecionado(null); setConfirmadoPeloUsuario(true) }} placeholder="Informe o protocolo da operadora" className="w-full rounded-xl border border-gray-200 py-2 pl-9 pr-3 text-sm disabled:bg-gray-100" required /></div></div>
              <div><label className="mb-1 block text-xs font-medium">Data do Protocolo</label><div className="relative"><Calendar className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><input disabled={somenteVisualizacao} type="date" value={dataProtocolo} onChange={(e) => setDataProtocolo(e.target.value)} className="w-full rounded-xl border border-gray-200 py-2 pl-9 pr-3 text-sm disabled:bg-gray-100" /></div></div>
            </div>
            <div className="mt-4"><label className="mb-1 block text-xs font-medium">Observação</label><textarea disabled={somenteVisualizacao} rows={3} value={observacao} onChange={(e) => setObservacao(e.target.value)} className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm disabled:bg-gray-100" placeholder="Observações sobre o protocolo..." /></div>

            <div className="mt-6 flex justify-end gap-3 border-t pt-4"><Link to="/conciliacao" className="rounded-xl border px-4 py-2 text-sm hover:bg-gray-50">Cancelar</Link>{somenteVisualizacao ? <button type="button" onClick={() => setEditando(true)} className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700">Editar</button> : <button type="submit" disabled={saving} className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"><Save className="h-4 w-4" />{saving ? 'Salvando...' : 'Salvar Protocolo'}</button>}</div>
          </form>
        </main>

        <aside className="p-4">
          <div className="rounded-xl border bg-white p-4 shadow-sm">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-medium"><Scan className="h-4 w-4 text-purple-600" />Leitura do documento</h2>
            {!arquivo && <p className="text-sm text-gray-500">Anexe um comprovante para analisar protocolo e lote.</p>}
            {arquivo && !processing && analise && (
              <div className="space-y-4">
                {analise.requerConfirmacao && <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800"><AlertCircle className="mr-1 inline h-4 w-4" />Confirme manualmente o protocolo correto. O OCR não possui confiança suficiente para decidir sozinho.</div>}

                {candidatosVisiveis.length > 0 && <div><p className="mb-2 text-xs font-medium text-gray-600">Candidatos a protocolo</p><div className="space-y-2">{candidatosVisiveis.map((candidate, index) => <button key={`${candidate.value}-${candidate.pagina}-${index}`} type="button" onClick={() => selecionarProtocolo(candidate)} className={`w-full rounded-lg border p-3 text-left ${protocolo === candidate.value && candidatoSelecionado?.value === candidate.value ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:bg-gray-50'}`}><div className="flex items-center justify-between gap-2"><span className="font-mono text-sm font-semibold">{candidate.value}</span>{protocolo === candidate.value && candidatoSelecionado?.value === candidate.value && <Check className="h-4 w-4 text-blue-600" />}</div><p className="mt-1 text-xs text-gray-500">Página {candidate.pagina || '—'} · confiança {candidate.score}</p>{candidate.context && <p className="mt-1 line-clamp-2 text-xs text-gray-400">{candidate.context}</p>}</button>)}</div></div>}

                {lotesVisiveis.length > 0 && <div><p className="mb-2 text-xs font-medium text-gray-600">Lote / pré-nota</p><div className="flex flex-wrap gap-2">{lotesVisiveis.map((item) => <button key={`${item.value}-${item.pagina}`} type="button" onClick={() => setLoteSelecionado(item.value)} className={`rounded-lg border px-3 py-2 text-xs ${loteSelecionado === item.value ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-gray-200'}`}>{item.value}{item.pagina ? ` · pág. ${item.pagina}` : ''}</button>)}</div></div>}

                {analise.datas?.length > 0 && <div><p className="text-xs text-gray-500">Datas encontradas: {analise.datas.join(', ')}</p></div>}
                {candidatosVisiveis.length === 0 && <div className="rounded-lg bg-gray-50 p-3 text-sm text-gray-600">Nenhum protocolo confiável foi encontrado. Digite manualmente o número informado pela operadora.</div>}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}
