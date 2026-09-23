import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MousePointer2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react'

const STEP_MS = 8500

const STOP_WORDS = new Set([
  'a','ao','aos','as','com','da','das','de','do','dos','e','em','esta','este','essa','esse',
  'informe','informar','na','nas','no','nos','o','os','ou','para','pela','pelo','por','quando',
  'que','se','um','uma','use','utilize','antes','depois','confira','revise','abra','acesse',
  'clique','selecione','salve','registre','mantenha','apenas','disponivel','disponíveis'
])

const normalizar = (value = '') => String(value)
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9\s]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()

const palavrasChave = (texto) => normalizar(texto)
  .split(' ')
  .filter((word) => word.length >= 3 && !STOP_WORDS.has(word))
  .slice(0, 10)

const textoElemento = (element) => normalizar([
  element.innerText,
  element.textContent,
  element.getAttribute?.('aria-label'),
  element.getAttribute?.('title'),
  element.getAttribute?.('placeholder'),
  element.getAttribute?.('name'),
].filter(Boolean).join(' '))

const encontrarAlvo = (doc, passo) => {
  const words = palavrasChave(passo)
  if (!words.length) return null

  const selectors = [
    'button',
    'a',
    'label',
    'input',
    'select',
    'textarea',
    '[role="button"]',
    '[role="tab"]',
    'summary',
    'h1',
    'h2',
    'h3',
    'h4',
    'th',
    '[data-testid]',
  ]

  const elements = Array.from(doc.querySelectorAll(selectors.join(','))).slice(0, 1000)
  let best = null
  let bestScore = 0

  for (const element of elements) {
    const rect = element.getBoundingClientRect()
    if (rect.width < 4 || rect.height < 4) continue

    const text = textoElemento(element)
    if (!text) continue

    let score = 0
    for (const word of words) {
      if (text.includes(word)) score += word.length >= 7 ? 3 : 1.5
    }

    const tag = element.tagName?.toLowerCase()
    if (['button', 'a', 'input', 'select', 'textarea'].includes(tag)) score += 1
    if (element.getAttribute?.('role') === 'button') score += 1

    if (score > bestScore) {
      best = element
      bestScore = score
    }
  }

  return bestScore >= 2.5 ? best : null
}

export default function ManualVideoTutorial({ rota, titulo, passos = [] }) {
  const iframeRef = useRef(null)
  const loadTimerRef = useRef(null)
  const autoplayRef = useRef(null)
  const [status, setStatus] = useState('carregando')
  const [erro, setErro] = useState('')
  const [passoAtual, setPassoAtual] = useState(0)
  const [tocando, setTocando] = useState(false)
  const [narracao, setNarracao] = useState(false)
  const [velocidade, setVelocidade] = useState(1)
  const [revisao, setRevisao] = useState(0)
  const [cursor, setCursor] = useState({ visible: false, x: 50, y: 50 })
  const [highlight, setHighlight] = useState(null)
  const [zoom, setZoom] = useState({ scale: 1, originX: 50, originY: 50 })

  const total = Math.max(passos.length, 1)
  const passo = passos[passoAtual] || 'Explore a tela e confira as informações apresentadas.'
  const duracao = Math.round(STEP_MS / velocidade)

  const progresso = useMemo(() => {
    if (!passos.length) return 100
    return ((passoAtual + 1) / passos.length) * 100
  }, [passoAtual, passos.length])

  const limparTimers = () => {
    if (loadTimerRef.current) window.clearTimeout(loadTimerRef.current)
    if (autoplayRef.current) window.clearTimeout(autoplayRef.current)
    loadTimerRef.current = null
    autoplayRef.current = null
  }

  const pararNarracao = () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }

  const falar = useCallback((texto) => {
    if (!narracao || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(texto)
    utterance.lang = 'pt-BR'
    utterance.rate = 0.95 * velocidade
    window.speechSynthesis.speak(utterance)
  }, [narracao, velocidade])

  const limparDestaques = useCallback(() => {
    const doc = iframeRef.current?.contentDocument
    doc?.querySelectorAll('[data-medsync-manual-focus="1"]').forEach((element) => {
      element.style.outline = element.dataset.manualPreviousOutline || ''
      element.style.outlineOffset = element.dataset.manualPreviousOutlineOffset || ''
      element.style.boxShadow = element.dataset.manualPreviousBoxShadow || ''
      delete element.dataset.medsyncManualFocus
      delete element.dataset.manualPreviousOutline
      delete element.dataset.manualPreviousOutlineOffset
      delete element.dataset.manualPreviousBoxShadow
    })
    setHighlight(null)
    setZoom({ scale: 1, originX: 50, originY: 50 })
  }, [])

  const focarPasso = useCallback((texto) => {
    const frame = iframeRef.current
    const doc = frame?.contentDocument
    const win = frame?.contentWindow
    if (!frame || !doc || !win) return

    limparDestaques()
    const alvo = encontrarAlvo(doc, texto)

    if (!alvo) {
      win.scrollTo({ top: 0, behavior: 'smooth' })
      setCursor({ visible: true, x: 50, y: 42 })
      setZoom({ scale: 1, originX: 50, originY: 50 })
      return
    }

    alvo.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' })

    window.setTimeout(() => {
      const rect = alvo.getBoundingClientRect()
      const frameRect = frame.getBoundingClientRect()
      const containerRect = frame.parentElement?.getBoundingClientRect() || frameRect

      alvo.dataset.medsyncManualFocus = '1'
      alvo.dataset.manualPreviousOutline = alvo.style.outline || ''
      alvo.dataset.manualPreviousOutlineOffset = alvo.style.outlineOffset || ''
      alvo.dataset.manualPreviousBoxShadow = alvo.style.boxShadow || ''
      alvo.style.outline = '4px solid #818cf8'
      alvo.style.outlineOffset = '5px'
      alvo.style.boxShadow = '0 0 0 10px rgba(99, 102, 241, .18)'

      const x = frameRect.left - containerRect.left + rect.left + Math.min(rect.width * 0.72, rect.width - 8)
      const y = frameRect.top - containerRect.top + rect.top + Math.min(rect.height * 0.72, rect.height - 8)

      const originX = ((rect.left + rect.width / 2) / Math.max(frameRect.width, 1)) * 100
      const originY = ((rect.top + rect.height / 2) / Math.max(frameRect.height, 1)) * 100

      setZoom({ scale: 1.08, originX, originY })
      setCursor({ visible: true, x, y })
      setHighlight({
        left: frameRect.left - containerRect.left + rect.left,
        top: frameRect.top - containerRect.top + rect.top,
        width: rect.width,
        height: rect.height,
      })
    }, 650)
  }, [limparDestaques])

  useEffect(() => {
    setStatus('carregando')
    setErro('')
    setPassoAtual(0)
    setTocando(false)
    setCursor({ visible: false, x: 50, y: 50 })
    limparDestaques()
    pararNarracao()
    return () => {
      limparTimers()
      pararNarracao()
      limparDestaques()
    }
  }, [rota, revisao, limparDestaques])

  useEffect(() => {
    if (status !== 'pronto') return
    focarPasso(passo)
  }, [status, passoAtual, passo, focarPasso])

  useEffect(() => {
    if (!tocando || !passos.length || status !== 'pronto') return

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
  }, [tocando, passoAtual, passos, passo, duracao, falar, status])

  const irPara = (index) => {
    setPassoAtual(Math.min(Math.max(index, 0), total - 1))
    pararNarracao()
  }

  const reiniciar = () => {
    pararNarracao()
    setPassoAtual(0)
    setTocando(true)
  }

  const handleLoad = () => {
    if (loadTimerRef.current) window.clearTimeout(loadTimerRef.current)
    setStatus('carregando')
    loadTimerRef.current = window.setTimeout(() => {
      try {
        const frame = iframeRef.current
        const doc = frame?.contentDocument
        const win = frame?.contentWindow
        if (!frame || !doc?.body || !win) throw new Error('A tela real do MedSync não ficou acessível para o tutorial.')
        setErro('')
        setStatus('pronto')
      } catch (error) {
        setStatus('erro')
        setErro(error?.message || 'Não foi possível abrir a tela real do MedSync.')
      }
    }, 1200)
  }

  const separador = rota.includes('?') ? '&' : '?'
  const src = `${rota}${separador}manual_video=1&manual_video_revision=${revisao}`

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-lg">
      <div className="flex flex-col gap-3 border-b border-white/10 px-4 py-3 text-white sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Play className="h-4 w-4 text-indigo-300" />
            Tutorial guiado · {titulo}
          </div>
          <p className="mt-0.5 text-xs text-slate-400">A própria tela do MedSync se movimenta enquanto o tutorial explica cada etapa.</p>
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
            Recarregar tela
          </button>
        </div>
      </div>

      <div className="relative aspect-[16/9] min-h-[360px] overflow-hidden bg-black">
        {status !== 'erro' && (
          <iframe
            key={revisao}
            ref={iframeRef}
            title={`Tutorial real: ${titulo}`}
            src={src}
            onLoad={handleLoad}
            tabIndex={-1}
            className="pointer-events-none absolute inset-0 h-full w-full border-0 bg-white transition-transform duration-700 ease-in-out"
            style={{ transform: `scale(${zoom.scale})`, transformOrigin: `${zoom.originX}% ${zoom.originY}%` }}
          />
        )}

        {status === 'carregando' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/85 text-slate-200">
            <div className="text-center">
              <Loader2 className="mx-auto h-7 w-7 animate-spin text-indigo-400" />
              <p className="mt-3 text-sm">Carregando a tela real do MedSync...</p>
            </div>
          </div>
        )}

        {status === 'erro' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center p-6 text-center">
            <div className="max-w-lg rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-amber-100">
              <AlertTriangle className="mx-auto h-5 w-5" />
              <p className="mt-2 text-sm font-semibold">Não foi possível preparar o tutorial.</p>
              <p className="mt-1 text-xs leading-5">{erro}</p>
            </div>
          </div>
        )}

        {status === 'pronto' && (
          <>
            <div className="pointer-events-none absolute inset-0 z-10 ring-1 ring-inset ring-white/10" />

            {highlight && (
              <div
                className="pointer-events-none absolute z-20 rounded-lg border-2 border-indigo-300 bg-indigo-300/10 shadow-[0_0_0_9999px_rgba(2,6,23,0.18)] transition-all duration-700"
                style={{
                  left: highlight.left,
                  top: highlight.top,
                  width: highlight.width,
                  height: highlight.height,
                }}
              />
            )}

            <div
              className={`pointer-events-none absolute z-30 transition-all duration-700 ease-in-out ${cursor.visible ? 'opacity-100' : 'opacity-0'}`}
              style={{ left: cursor.x, top: cursor.y, transform: 'translate(-4px, -3px)' }}
            >
              <MousePointer2 className="h-8 w-8 fill-white text-slate-950 drop-shadow-lg" />
              <span className="absolute left-5 top-5 h-4 w-4 animate-ping rounded-full bg-indigo-400/80" />
            </div>

            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-40 bg-gradient-to-t from-black via-black/85 to-transparent px-5 pb-5 pt-24 text-white lg:px-8 lg:pb-7">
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
        )}
      </div>

      <div className="flex flex-col gap-3 border-t border-white/10 bg-slate-950 p-4 text-white sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => irPara(passoAtual - 1)} disabled={passoAtual === 0} className="rounded-lg border border-white/15 p-2 disabled:opacity-30 hover:bg-white/10" aria-label="Passo anterior">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => setTocando((value) => !value)} disabled={status !== 'pronto'} className="inline-flex min-w-28 items-center justify-center gap-2 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold hover:bg-indigo-400 disabled:opacity-40">
            {tocando ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {tocando ? 'Pausar' : 'Reproduzir'}
          </button>
          <button type="button" onClick={() => irPara(passoAtual + 1)} disabled={passoAtual >= total - 1} className="rounded-lg border border-white/15 p-2 disabled:opacity-30 hover:bg-white/10" aria-label="Próximo passo">
            <ChevronRight className="h-4 w-4" />
          </button>
          <button type="button" onClick={reiniciar} disabled={status !== 'pronto'} className="rounded-lg border border-white/15 p-2 disabled:opacity-30 hover:bg-white/10" aria-label="Reiniciar tutorial">
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-slate-400">Modo demonstração: a tela rola e aproxima a área explicada; o cursor aponta sem clicar nem alterar dados.</p>
      </div>
    </section>
  )
}
