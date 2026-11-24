import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import * as pdfjsLib from 'pdfjs-dist'
import * as Tesseract from 'tesseract.js'
import { AlertCircle, ArrowLeft, Check, Edit3, File, Hash, Image, Info, Loader, RotateCcw, Save, Scan } from 'lucide-react'
import { UnidadeClinicaIcon as Building2, AgendaClinicaIcon as Calendar, ConferenciaIcon as FileCheck2, DocumentoClinicoIcon as FileText, HistoricoGuiasIcon as History, ImportarDemonstrativoIcon as Upload } from '../../components/layout/MedSyncCoreIcons'
import { ConvenioCardIcon as CreditCard, GuiaFaturamentoIcon as FileCode, GuiaAutorizadaIcon as ShieldCheck } from '../../components/layout/MedSyncTissIcons'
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

  return {
    protocolos,
    lotes,
    datas: [...datas],
    melhor,
    requerConfirmacao: !melhor || melhor.score < 70 || ambiguo,
  }
}

const formatarData = (valor) => {
  const normalizada = normalizarData(valor)
  if (!normalizada) return 'Não registrada'
  const [ano, mes, dia] = normalizada.split('-')
  return `${dia}/${mes}/${ano}`
}

export default function UploadProtocolo() {
  const { id } = useParams()
  const fileInputRef = useRef(null)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [ocrProgress, setOcrProgress] = useState(0)
  const [ocrStatus, setOcrStatus] = useState('')
  const [conciliacao, setConciliacao] = useState(null)
  const [registroAtual, setRegistroAtual] = useState(null)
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

  const aplicarRegistro = (data) => {
    const protocolos = Array.isArray(data?.metadata?.protocolos) ? data.metadata.protocolos : []
    const ultimo = protocolos.at(-1) || null
    const numeroExistente = data?.protocolo || ultimo?.numero || ''

    setRegistroAtual(ultimo)
    setProtocolo(numeroExistente)
    setDataProtocolo(normalizarData(ultimo?.data_registro) || hoje())
    setObservacao(ultimo?.observacao || '')
    setTipoProtocolo(ultimo?.tipo || 'manual')
    setLoteSelecionado(ultimo?.lote || '')
  }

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
        aplicarRegistro(data)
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

  const protocoloJaExiste = Boolean(conciliacao?.protocolo || registroAtual?.numero)
  const somenteVisualizacao = protocoloJaExiste && !editando
  const possuiComprovanteExistente = Boolean(registroAtual?.anexo_id || registroAtual?.storage_path)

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
        setOcrProgress(Math.round((((pagina - 1) + parcial) / totalPaginas) * 100))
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
      paginas.push({ pagina: numero, texto: await reconhecerImagem(canvas, numero, pdf.numPages) })
      canvas.width = 0
      canvas.height = 0
    }
    return paginas
  }

  const processarImagem = async (file) => [{ pagina: 1, texto: await reconhecerImagem(file, 1, 1) }]

  const aplicarAnalise = (resultado) => {
    setAnalise(resultado)
    setLoteSelecionado(resultado.lotes?.[0]?.value || registroAtual?.lote || '')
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
        setLoteSelecionado(dados.numeroLote || registroAtual?.lote || '')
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
    setConfirmadoPeloUsuario(false)
    setLoteSelecionado(registroAtual?.lote || '')
    if (registroAtual?.numero || conciliacao?.protocolo) setProtocolo(conciliacao?.protocolo || registroAtual?.numero || '')
    else setProtocolo('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const cancelarEdicao = () => {
    aplicarRegistro(conciliacao)
    setEditando(false)
    setArquivo(null)
    setAnalise(null)
    setCandidatoSelecionado(null)
    setConfirmadoPeloUsuario(false)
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
      } : registroAtual?.origem_ocr || null

      const agora = new Date().toISOString()
      const novoRegistro = {
        ...(registroAtual || {}),
        numero,
        data_registro: dataProtocolo || null,
        tipo: tipoProtocolo,
        observacao: observacao || null,
        anexo_id: anexo?.id || registroAtual?.anexo_id || null,
        storage_path: anexo?.storage_path || registroAtual?.storage_path || null,
        lote: loteSelecionado || registroAtual?.lote || null,
        origem_ocr: origemOcr,
        data_cadastro: registroAtual?.data_cadastro || agora,
        ...(protocoloJaExiste ? { data_edicao: agora } : {}),
      }

      if (protocoloJaExiste && historico.length > 0) historico[historico.length - 1] = novoRegistro
      else historico.push(novoRegistro)

      const metadata = {
        ...metadataAtual,
        protocolo: numero,
        protocolos: historico,
      }

      const { error } = await supabase
        .from('conciliacoes')
        .update({ protocolo: numero, metadata, updated_at: agora })
        .eq('id', id)
      if (error) throw error

      const conciliacaoAtualizada = { ...conciliacao, protocolo: numero, metadata, updated_at: agora }
      setConciliacao(conciliacaoAtualizada)
      setRegistroAtual(novoRegistro)
      setEditando(false)
      setArquivo(null)
      setAnalise(null)
      setCandidatoSelecionado(null)
      setConfirmadoPeloUsuario(false)
      if (fileInputRef.current) fileInputRef.current.value = ''

      void swalInfo('Protocolo salvo', protocoloJaExiste ? `Protocolo ${numero} atualizado com sucesso.` : `Protocolo ${numero} registrado com sucesso.`)
    } catch (error) {
      console.error('Erro ao salvar protocolo:', error)
      void swalInfo('Aviso', `Erro ao salvar protocolo: ${error.message}`)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="flex h-screen items-center justify-center bg-gray-50"><Loader className="h-8 w-8 animate-spin text-sky-600" /></div>
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="sticky top-0 z-10 border-b border-gray-200 bg-white px-4 py-3 shadow-sm sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link to="/conciliacao" className="rounded-xl p-2 transition hover:bg-gray-100"><ArrowLeft className="h-5 w-5 text-gray-600" /></Link>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="flex items-center gap-2 text-lg font-bold text-gray-900"><Hash className="h-5 w-5 text-sky-600" />Protocolo da Conciliação</h1>
                <span className={`rounded-full border px-2.5 py-1 text-xs font-medium ${editando ? 'border-amber-200 bg-amber-50 text-amber-700' : protocoloJaExiste ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-sky-200 bg-sky-50 text-sky-700'}`}>
                  {editando ? 'Modo edição' : protocoloJaExiste ? 'Registrado' : 'Novo protocolo'}
                </span>
              </div>
              <p className="text-sm text-gray-500">Conciliação {conciliacao?.numero_lote || '—'}</p>
            </div>
          </div>
          {protocoloJaExiste && !editando && (
            <button type="button" onClick={() => setEditando(true)} className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-sky-700">
              <Edit3 className="h-4 w-4" /> Editar protocolo
            </button>
          )}
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-5 p-4 sm:p-6 lg:grid-cols-3">
        <main className="space-y-5 lg:col-span-2">
          <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="flex items-center gap-3"><div className="rounded-xl bg-sky-50 p-2"><Building2 className="h-4 w-4 text-sky-600" /></div><div><p className="text-xs text-gray-500">Unidade</p><p className="text-sm font-semibold text-gray-900">{conciliacao?.unidades?.nome || '—'}</p></div></div>
              <div className="flex items-center gap-3"><div className="rounded-xl bg-indigo-50 p-2"><CreditCard className="h-4 w-4 text-indigo-600" /></div><div><p className="text-xs text-gray-500">Convênio</p><p className="text-sm font-semibold text-gray-900">{conciliacao?.convenios?.nome || '—'}</p></div></div>
              <div className="flex items-center gap-3"><div className="rounded-xl bg-emerald-50 p-2"><ShieldCheck className="h-4 w-4 text-emerald-600" /></div><div><p className="text-xs text-gray-500">Protocolo atual</p><p className="font-mono text-sm font-semibold text-gray-900">{conciliacao?.protocolo || registroAtual?.numero || 'Não registrado'}</p></div></div>
            </div>
          </section>

          <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div><h2 className="flex items-center gap-2 text-sm font-semibold text-gray-900"><Scan className="h-4 w-4 text-sky-600" />Comprovante da operadora</h2><p className="mt-1 text-xs text-gray-500">Use PDF, XML ou imagem. O número sempre deve vir da operadora.</p></div>
              {possuiComprovanteExistente && !arquivo && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700"><FileCheck2 className="h-3.5 w-3.5" />Comprovante vinculado</span>}
            </div>

            <div className={`rounded-2xl border-2 border-dashed p-6 text-center transition ${somenteVisualizacao ? 'border-gray-200 bg-gray-50' : 'border-sky-200 bg-sky-50/30 hover:border-sky-300'}`}>
              {processing ? (
                <div className="py-3"><Loader className="mx-auto mb-3 h-9 w-9 animate-spin text-sky-600" /><p className="text-sm font-medium text-gray-700">{ocrStatus || 'Processando...'}</p>{ocrProgress > 0 && <div className="mx-auto mt-3 max-w-md"><div className="h-2 rounded-full bg-gray-200"><div className="h-2 rounded-full bg-sky-600 transition-all" style={{ width: `${ocrProgress}%` }} /></div><p className="mt-1 text-xs text-gray-500">{ocrProgress}%</p></div>}</div>
              ) : arquivo ? (
                <div><div className="mb-3 flex items-center justify-center gap-3">{arquivo.name.toLowerCase().endsWith('.pdf') ? <File className="h-9 w-9 text-rose-500" /> : arquivo.name.toLowerCase().endsWith('.xml') ? <FileCode className="h-9 w-9 text-purple-500" /> : <Image className="h-9 w-9 text-emerald-500" />}<div className="text-left"><p className="text-sm font-semibold text-gray-900">{arquivo.name}</p><p className="text-xs text-gray-500">{(arquivo.size / 1024).toFixed(1)} KB · será usado como novo comprovante</p></div></div><button type="button" onClick={limparArquivo} className="rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-sm hover:bg-gray-50">Remover arquivo</button></div>
              ) : somenteVisualizacao ? (
                <div className="py-4"><FileCheck2 className="mx-auto mb-3 h-10 w-10 text-emerald-500" /><p className="text-sm font-medium text-gray-700">{possuiComprovanteExistente ? 'Comprovante já vinculado ao protocolo.' : 'Nenhum novo arquivo selecionado.'}</p><p className="mt-1 text-xs text-gray-500">Clique em “Editar protocolo” para substituir ou adicionar um comprovante.</p></div>
              ) : (
                <><Upload className="mx-auto mb-3 h-10 w-10 text-sky-500" /><p className="mb-1 text-sm font-medium text-gray-700">Selecione o comprovante do protocolo</p><p className="mb-4 text-xs text-gray-500">PDFs são lidos página por página; o MedSync não gera protocolo sintético.</p><input ref={fileInputRef} id="protocol-file" type="file" accept=".pdf,.xml,.jpg,.jpeg,.png,.bmp,.tif,.tiff,.gif" onChange={handleFileChange} className="hidden" /><label htmlFor="protocol-file" className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-sky-700"><Scan className="h-4 w-4" />Selecionar arquivo</label></>
              )}
            </div>
          </section>

          <form onSubmit={handleSubmit} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="flex items-center gap-2 text-sm font-semibold text-gray-900"><FileText className="h-4 w-4 text-sky-600" />Dados do protocolo</h2><p className="mt-1 text-xs text-gray-500">Edite apenas os dados efetivamente informados pela operadora.</p></div>{registroAtual?.data_edicao && <span className="inline-flex items-center gap-1 text-xs text-gray-500"><History className="h-3.5 w-3.5" />Já editado</span>}</div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div><label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-gray-700"><Hash className="h-3.5 w-3.5 text-gray-400" />Número do Protocolo *</label><input disabled={somenteVisualizacao} value={protocolo} onChange={(e) => { setProtocolo(e.target.value); setCandidatoSelecionado(null); setConfirmadoPeloUsuario(true); setTipoProtocolo('manual') }} placeholder="Informe o protocolo da operadora" className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-100 disabled:bg-gray-100 disabled:text-gray-600" required /></div>
              <div><label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-gray-700"><Calendar className="h-3.5 w-3.5 text-gray-400" />Data do Protocolo</label><input disabled={somenteVisualizacao} type="date" value={dataProtocolo} onChange={(e) => setDataProtocolo(e.target.value)} className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-100 disabled:bg-gray-100 disabled:text-gray-600" /></div>
              <div><label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-gray-700"><FileCode className="h-3.5 w-3.5 text-gray-400" />Lote / pré-nota</label><input disabled={somenteVisualizacao} value={loteSelecionado} onChange={(e) => setLoteSelecionado(e.target.value)} placeholder="Lote identificado no comprovante" className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-100 disabled:bg-gray-100 disabled:text-gray-600" /></div>
              <div><label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-gray-700"><Info className="h-3.5 w-3.5 text-gray-400" />Origem</label><input disabled value={tipoProtocolo === 'xml' ? 'XML TISS' : tipoProtocolo === 'ocr' ? 'OCR confirmado' : tipoProtocolo === 'arquivo' ? 'Arquivo' : 'Manual'} className="w-full rounded-xl border border-gray-200 bg-gray-100 px-3 py-2.5 text-sm text-gray-600" /></div>
            </div>

            <div className="mt-4"><label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-gray-700"><FileText className="h-3.5 w-3.5 text-gray-400" />Observação</label><textarea disabled={somenteVisualizacao} rows={3} value={observacao} onChange={(e) => setObservacao(e.target.value)} className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-100 disabled:bg-gray-100 disabled:text-gray-600" placeholder="Observações sobre o protocolo..." /></div>

            <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-gray-100 pt-4">
              {editando && <button type="button" onClick={cancelarEdicao} className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"><RotateCcw className="h-4 w-4" />Cancelar edição</button>}
              <Link to="/conciliacao" className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Voltar</Link>
              {!somenteVisualizacao && <button type="submit" disabled={saving || processing} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-medium text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"><Save className="h-4 w-4" />{saving ? 'Salvando...' : protocoloJaExiste ? 'Salvar alterações' : 'Salvar protocolo'}</button>}
            </div>
          </form>
        </main>

        <aside className="space-y-5">
          <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-gray-900"><Scan className="h-4 w-4 text-purple-600" />Leitura do documento</h2>
            {!arquivo && <div className="rounded-xl bg-gray-50 p-4"><p className="text-sm text-gray-600">{somenteVisualizacao ? 'Entre no modo edição para analisar outro comprovante.' : 'Anexe um comprovante para analisar protocolo, lote e datas.'}</p></div>}
            {arquivo && !processing && analise && (
              <div className="space-y-4">
                {analise.requerConfirmacao && <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800"><AlertCircle className="mr-1 inline h-4 w-4" />Confirme manualmente o protocolo correto. O OCR não possui confiança suficiente para decidir sozinho.</div>}
                {candidatosVisiveis.length > 0 && <div><p className="mb-2 text-xs font-semibold text-gray-600">Candidatos a protocolo</p><div className="space-y-2">{candidatosVisiveis.map((candidate, index) => <button key={`${candidate.value}-${candidate.pagina}-${index}`} type="button" onClick={() => selecionarProtocolo(candidate)} className={`w-full rounded-xl border p-3 text-left transition ${protocolo === candidate.value && candidatoSelecionado?.value === candidate.value ? 'border-sky-500 bg-sky-50 ring-2 ring-sky-100' : 'border-gray-200 hover:bg-gray-50'}`}><div className="flex items-center justify-between gap-2"><span className="font-mono text-sm font-semibold">{candidate.value}</span>{protocolo === candidate.value && candidatoSelecionado?.value === candidate.value && <Check className="h-4 w-4 text-sky-600" />}</div><p className="mt-1 text-xs text-gray-500">Página {candidate.pagina || '—'} · confiança {candidate.score}</p>{candidate.context && <p className="mt-1 line-clamp-2 text-xs text-gray-400">{candidate.context}</p>}</button>)}</div></div>}
                {lotesVisiveis.length > 0 && <div><p className="mb-2 text-xs font-semibold text-gray-600">Lote / pré-nota</p><div className="flex flex-wrap gap-2">{lotesVisiveis.map((item) => <button key={`${item.value}-${item.pagina}`} type="button" onClick={() => setLoteSelecionado(item.value)} className={`rounded-xl border px-3 py-2 text-xs transition ${loteSelecionado === item.value ? 'border-indigo-500 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-100' : 'border-gray-200 hover:bg-gray-50'}`}>{item.value}{item.pagina ? ` · pág. ${item.pagina}` : ''}</button>)}</div></div>}
                {analise.datas?.length > 0 && <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">Datas encontradas: {analise.datas.map(formatarData).join(', ')}</p></div>}
                {candidatosVisiveis.length === 0 && <div className="rounded-xl bg-gray-50 p-3 text-sm text-gray-600">Nenhum protocolo confiável foi encontrado. Digite manualmente o número informado pela operadora.</div>}
              </div>
            )}
          </section>

          {protocoloJaExiste && (
            <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-gray-900"><History className="h-4 w-4 text-gray-500" />Registro atual</h2>
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-3"><span className="text-gray-500">Protocolo</span><span className="font-mono font-semibold text-gray-900">{conciliacao?.protocolo || registroAtual?.numero || '—'}</span></div>
                <div className="flex items-center justify-between gap-3"><span className="text-gray-500">Data</span><span className="font-medium text-gray-700">{formatarData(registroAtual?.data_registro)}</span></div>
                <div className="flex items-center justify-between gap-3"><span className="text-gray-500">Lote</span><span className="font-medium text-gray-700">{registroAtual?.lote || '—'}</span></div>
                <div className="flex items-center justify-between gap-3"><span className="text-gray-500">Comprovante</span><span className={`font-medium ${possuiComprovanteExistente ? 'text-emerald-600' : 'text-gray-500'}`}>{possuiComprovanteExistente ? 'Vinculado' : 'Não vinculado'}</span></div>
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  )
}
