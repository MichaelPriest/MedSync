import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import html2canvas from 'html2canvas'
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react'

const CAPTURE_WIDTH = 1440
const CAPTURE_HEIGHT = 900
const STEP_MS = 7000

export default function ManualVideoTutorial({ rota, titulo, passos = [] }) {
  const iframeRef = useRef(null)
  const timerRef = useRef(null)
  const autoplayRef = useRef(null)
  const [imagem, setImagem] = useState('')
  const [status, setStatus] = useState('carregando')
  const [erro, setErro] = useState('')
  const [passoAtual, setPassoAtual] = useState(0)
  const [tocando, setTocando] = useState(false)
  const [narracao, setNarracao] = useState(false)
  const [velocidade, setVelocidade] = useState(1)
  const [revisao, setRevisao] = useState(0)

  const total = Math.max(passos.length, 1)
  const passo = passos[passoAtual] || 'Explore a tela e confira as informações apresentadas.'
  const duracao = Math.round(STEP_MS / velocidade)

  const progresso = useMemo(() => {
    if (!passos.length) return 100
    return ((passoAtual + 1) / passos.length) * 100
  }, [passoAtual, passos.length])

  const limpar = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current)
    if (autoplayRef.current) window.clearTimeout(autoplayRef.current)
    timerRef.current = null
    autoplayRef.current = null
  }

  const pararNarracao = () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }

  const falar = useCallback((texto) => {
    if (!narracao || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const fala = new SpeechSynthesisUtterance(texto)
    fala.lang = 'pt-BR'
    fala.rate = 0.95 * velocidade
    window.speechSynthesis.speak(fala)
  }, [narracao, velocidade])

  const capturar = useCallback(async () => {
    const frame = iframeRef.current
    if (!frame) return
    try {
      setStatus('capturando')
      setErro('')
      const doc = frame.contentDocument
      const win = frame.contentWindow
      if (!doc?.body || !win) throw new Error('A tela ainda não terminou de carregar.')

      const canvas = await html2canvas(doc.body, {
        backgroundColor: '#f8fafc',
        logging: false,
        useCORS: true,
        scale: 0.8,
        width: CAPTURE_WIDTH,
        height: CAPTURE_HEIGHT,
        windowWidth: CAPTURE_WIDTH,
        windowHeight: CAPTURE_HEIGHT,
        scrollX: 0,
        scrollY: 0,
      })

      setImagem(canvas.toDataURL('image/jpeg', 0.9))
      setStatus('pronto')
    } catch (error) {
      setStatus('erro')
      setErro(error?.message || 'Não foi possível gerar a visualização do tutorial.')
    }
  }, [])

  useEffect(() => {
    setImagem('')
    setStatus('carregando')
    setErro('')
    setPassoAtual(0)
    setTocando(false)
    pararNarracao()
    return limpar
  }, [rota, revisao])

  useEffect(() => {
    if (!tocando || !passos.length) return
    falar(`Passo ${passoAtual + 1} de ${passos.length}. ${passo}`)
    autoplayRef.current = window.setTimeout(() => {
      if (passoAtual >= passos.length - 1) {
        setTocando(false)
        pararNarracao()
        return
      }
      setPassoAtual((value) => value + 1)
    }, duracao)
    return () => {
      if (autoplayRef.current) window.clearTimeout(autoplayRef.current)
      autoplayRef.current = null
    }
  }, [tocando, passoAtual, passos, passo, duracao, falar])

  useEffect(() => {
    if (!tocando && narracao) pararNarracao()
  }, [tocando, narracao])

  const irPara = (index) => {
    setPassoAtual(Math.min(Math.max(index, 0), total - 1))
    if (tocando) {
      pararNarracao()
    }
  }

  const reiniciar = () => {
    pararNarracao()
    setPassoAtual(0)
    setTocando(true)
  }

  const handleLoad = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => {
      void capturar()
    }, 1400)
  }

  const separador = rota.includes('?') ? '&' : '?'
  const src = `${rota}${separador}manual_video=1&manual_video_revision=${revisao}`

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-lg">
      <div className="flex flex-col gap-3 border-b border-white/10 px-4 py-3 text-white sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Play className="h-4 w-4 text-indigo-300" />
            Tutorial em vídeo · {titulo}
          </div>
          <p className="mt-0.5 text-xs text-slate-400">Apresentação automática usando a tela real do MedSync.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setNarracao((value) => !value)} className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold hover:bg-white/10">
            {narracao ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            {narracao ? 'Narração ligada' : 'Narração desligada'}
          </button>
          <select value={velocidade} onChange={(event) => setVelocidade(Number(event.target.value))} className="rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs font-semibold text-white">
            <option value={0.75}>0,75x</option>
            <option value={1}>1x</option>
            <option value={1.25}>1,25x</option>
            <option value={1.5}>1,5x</option>
          </select>
          <button type="button" onClick={() => setRevisao((value) => value + 1)} className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold hover:bg-white/10">
            <RefreshCw className="h-3.5 w-3.5" />
            Atualizar tela
          </button>
        </div>
      </div>

      <div className="relative aspect-[16/9] min-h-[320px] overflow-hidden bg-black">
        {imagem ? (
          <>
            <img src={imagem} alt={`Tutorial da tela real ${titulo}`} className="h-full w-full object-cover object-top" />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/80 to-transparent px-5 pb-5 pt-20 text-white lg:px-8 lg:pb-7">
              <div className="mb-2 flex items-center justify-between gap-4 text-xs font-semibold text-slate-300">
                <span>Passo {passoAtual + 1} de {total}</span>
                <span>{Math.round(progresso)}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/20">
                <div className="h-full rounded-full bg-indigo-400 transition-all duration-500" style={{ width: `${progresso}%` }} />
              </div>
              <div className="mt-4 flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-500 text-sm font-bold">{passoAtual + 1}</span>
                <div>
                  <h3 className="text-base font-semibold lg:text-lg">{titulo}</h3>
                  <p className="mt-1 max-w-4xl text-sm leading-6 text-slate-100 lg:text-base">{passo}</p>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex h-full min-h-[320px] items-center justify-center p-6 text-center text-slate-300">
            {status === 'erro' ? (
              <div className="max-w-lg rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-amber-100">
                <AlertTriangle className="mx-auto h-5 w-5" />
                <p className="mt-2 text-sm font-semibold">Não foi possível preparar o tutorial.</p>
                <p className="mt-1 text-xs leading-5">{erro}</p>
              </div>
            ) : (
              <div>
                <Loader2 className="mx-auto h-7 w-7 animate-spin text-indigo-400" />
                <p className="mt-3 text-sm">{status === 'capturando' ? 'Preparando a tela real...' : 'Carregando o tutorial...'}</p>
              </div>
            )}
          </div>
        )}

        <iframe
          key={revisao}
          ref={iframeRef}
          title={`Fonte do tutorial: ${titulo}`}
          src={src}
          onLoad={handleLoad}
          aria-hidden="true"
          tabIndex={-1}
          className="pointer-events-none fixed -left-[10000px] top-0 h-[900px] w-[1440px] border-0 opacity-0"
        />
      </div>

      <div className="flex flex-col gap-3 border-t border-white/10 bg-slate-950 p-4 text-white sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => irPara(passoAtual - 1)} disabled={passoAtual === 0} className="rounded-lg border border-white/15 p-2 disabled:opacity-30 hover:bg-white/10" aria-label="Passo anterior">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => setTocando((value) => !value)} disabled={!imagem} className="inline-flex min-w-28 items-center justify-center gap-2 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold hover:bg-indigo-400 disabled:opacity-40">
            {tocando ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {tocando ? 'Pausar' : 'Reproduzir'}
          </button>
          <button type="button" onClick={() => irPara(passoAtual + 1)} disabled={passoAtual >= total - 1} className="rounded-lg border border-white/15 p-2 disabled:opacity-30 hover:bg-white/10" aria-label="Próximo passo">
            <ChevronRight className="h-4 w-4" />
          </button>
          <button type="button" onClick={reiniciar} className="rounded-lg border border-white/15 p-2 hover:bg-white/10" aria-label="Reiniciar tutorial">
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
        <p className="text-xs text-slate-400">Cada passo permanece por cerca de {Math.round(duracao / 1000)}s antes de avançar.</p>
      </div>
    </section>
  )
}
