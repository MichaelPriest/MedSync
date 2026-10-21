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

const normalizarPasso = (passo) => {
  if (typeof passo === 'string') return { texto: passo, alvo: null }
  if (!passo || typeof passo !== 'object') return { texto: '', alvo: null }
  return {
    ...passo,
    texto: String(passo.texto || passo.label || ''),
    alvo: passo.alvo && typeof passo.alvo === 'object' ? passo.alvo : null,
  }
}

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

const elementoVisivel = (element) => {
  if (!element) return false
  const rect = element.getBoundingClientRect()
  const style = element.ownerDocument?.defaultView?.getComputedStyle(element)
  return rect.width >= 4
    && rect.height >= 4
    && style?.display !== 'none'
    && style?.visibility !== 'hidden'
}

const primeiroSeletorValido = (doc, selectors = []) => {
  for (const selector of selectors) {
    try {
      const element = doc.querySelector(selector)
      if (elementoVisivel(element)) return element
    } catch {
      // seletor inválido é ignorado; o próximo fallback ainda pode funcionar
    }
  }
  return null
}

const encontrarAlvoPorTexto = (doc, texto) => {
  const words = palavrasChave(texto)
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
    '[data-manual-id]',
  ]

  const elements = Array.from(doc.querySelectorAll(selectors.join(','))).slice(0, 1200)
  let best = null
  let bestScore = 0

  for (const element of elements) {
    if (!elementoVisivel(element)) continue
    const text = textoElemento(element)
    if (!text) continue

    let score = 0
    for (const word of words) {
      if (text.includes(word)) score += word.length >= 7 ? 3 : 1.5
    }

    const tag = element.tagName?.toLowerCase()
    if (['button', 'a', 'input', 'select', 'textarea'].includes(tag)) score += 1
    if (element.getAttribute?.('role') === 'button') score += 1
    if (element.hasAttribute?.('data-manual-id')) score += 2

    if (score > bestScore) {
      best = element
      bestScore = score
    }
  }

  return bestScore >= 3 ? best : null
}

const encontrarAlvo = (doc, passo) => {
  const config = normalizarPasso(passo)
  const alvo = config.alvo

  if (alvo) {
    if (alvo.apontar === false) return { element: null, explicit: true, disabled: true }

    const selectors = [
      ...(alvo.manualId ? [`[data-manual-id="${CSS.escape(String(alvo.manualId))}"]`] : []),
      ...(Array.isArray(alvo.selectors) ? alvo.selectors : []),
      ...(alvo.selector ? [alvo.selector] : []),
    ]

    const explicit = primeiroSeletorValido(doc, selectors)
    if (explicit) return { element: explicit, explicit: true }

    // Alvo explícito configurado: não inventar outro lugar.
    if (selectors.length > 0 && alvo.fallbackTexto !== true) {
      return { element: null, explicit: true }
    }
  }

  if (config.fallbackTexto === true) {
    return {
      element: encontrarAlvoPorTexto(doc, config.texto),
      explicit: false,
    }
  }

  // Todos os passos atuais são estruturados. Sem alvo explícito, não apontar.
  return { element: null, explicit: true, disabled: true }
}

const encontrarScrollParent = (element) => {
  let parent = element?.parentElement
  while (parent && parent !== element.ownerDocument.body) {
    const style = element.ownerDocument.defaultView?.getComputedStyle(parent)
    const overflow = `${style?.overflow || ''} ${style?.overflowY || ''} ${style?.overflowX || ''}`
    if (/(auto|scroll)/i.test(overflow) && (parent.scrollHeight > parent.clientHeight || parent.scrollWidth > parent.clientWidth)) {
      return parent
    }
    parent = parent.parentElement
  }
  return null
}

const rolarParaAlvo = (element, block = 'center') => {
  const scrollParent = encontrarScrollParent(element)
  if (scrollParent) {
    const parentRect = scrollParent.getBoundingClientRect()
    const rect = element.getBoundingClientRect()
    const targetTop = scrollParent.scrollTop + rect.top - parentRect.top - (scrollParent.clientHeight / 2) + (rect.height / 2)
    scrollParent.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' })
  }
  element.scrollIntoView({ behavior: 'smooth', block, inline: 'center' })
}

export default function ManualVideoTutorial({ rota, titulo, passos = [] }) {
  const iframeRef = useRef(null)
  const loadTimerRef = useRef(null)
  const focusTimerRef = useRef(null)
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
  const [alvoEncontrado, setAlvoEncontrado] = useState(true)

  const total = Math.max(passos.length, 1)
  const passoConfig = useMemo(
    () => normalizarPasso(passos[passoAtual] || 'Explore a tela e confira as informações apresentadas.'),
    [passos, passoAtual]
  )
  const passoTexto = passoConfig.texto || 'Explore a tela e confira as informações apresentadas.'
  const duracao = Math.round(STEP_MS / velocidade)

  const progresso = useMemo(() => {
    if (!passos.length) return 100
    return ((passoAtual + 1) / passos.length) * 100
  }, [passoAtual, passos.length])

  const limparTimers = () => {
    if (loadTimerRef.current) window.clearTimeout(loadTimerRef.current)
    if (focusTimerRef.current) window.clearTimeout(focusTimerRef.current)
    if (autoplayRef.current) window.clearTimeout(autoplayRef.current)
    loadTimerRef.current = null
    focusTimerRef.current = null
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
    setCursor((current) => ({ ...current, visible: false }))
    setZoom({ scale: 1, originX: 50, originY: 50 })
  }, [])

  const focarPasso = useCallback((rawPasso) => {
    const frame = iframeRef.current
    const doc = frame?.contentDocument
    const win = frame?.contentWindow
    if (!frame || !doc || !win) return

    limparDestaques()
    const config = normalizarPasso(rawPasso)
    const resultado = encontrarAlvo(doc, config)
    const alvo = resultado.element

    if (!alvo) {
      setAlvoEncontrado(resultado.disabled ? true : !resultado.explicit)
      if (!resultado.explicit) win.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }

    setAlvoEncontrado(true)
    const target = config.alvo || {}
    rolarParaAlvo(alvo, target.scrollBlock || 'center')

    focusTimerRef.current = window.setTimeout(() => {
      if (!alvo.isConnected) return

      const rect = alvo.getBoundingClientRect()
      const frameWidth = Math.max(frame.clientWidth, 1)
      const frameHeight = Math.max(frame.clientHeight, 1)
      const padding = Number(target.highlightPadding ?? 6)
      const anchor = target.cursorAnchor || { x: 0.5, y: 0.5 }
      const anchorX = Math.min(1, Math.max(0, Number(anchor.x ?? 0.5)))
      const anchorY = Math.min(1, Math.max(0, Number(anchor.y ?? 0.5)))
      const offsetX = Number(target.offsetX || 0)
      const offsetY = Number(target.offsetY || 0)
      const requestedZoom = Number(target.zoom ?? 1.08)
      const scale = Math.min(1.24, Math.max(1, requestedZoom))

      alvo.dataset.medsyncManualFocus = '1'
      alvo.dataset.manualPreviousOutline = alvo.style.outline || ''
      alvo.dataset.manualPreviousOutlineOffset = alvo.style.outlineOffset || ''
      alvo.dataset.manualPreviousBoxShadow = alvo.style.boxShadow || ''
      alvo.style.outline = '4px solid #818cf8'
      alvo.style.outlineOffset = '5px'
      alvo.style.boxShadow = '0 0 0 10px rgba(99, 102, 241, .18)'

      const x = rect.left + (rect.width * anchorX) + offsetX
      const y = rect.top + (rect.height * anchorY) + offsetY
      const centerX = rect.left + (rect.width / 2)
      const centerY = rect.top + (rect.height / 2)

      setCursor({ visible: true, x, y })
      setHighlight({
        left: rect.left - padding,
        top: rect.top - padding,
        width: rect.width + (padding * 2),
        height: rect.height + (padding * 2),
      })
      setZoom({
        scale,
        originX: Math.min(100, Math.max(0, (centerX / frameWidth) * 100)),
        originY: Math.min(100, Math.max(0, (centerY / frameHeight) * 100)),
      })
    }, Number(target.focusDelayMs ?? 700))
  }, [limparDestaques])

  useEffect(() => {
    setStatus('carregando')
    setErro('')
    setPassoAtual(0)
    setTocando(false)
    setAlvoEncontrado(true)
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
    focarPasso(passos[passoAtual] || passoConfig)
  }, [status, passoAtual, passos, passoConfig, focarPasso])

  useEffect(() => {
    if (!tocando || !passos.length || status !== 'pronto') return

    falar(`Passo ${passoAtual + 1} de ${passos.length}. ${passoTexto}`)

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
  }, [tocando, passoAtual, passos, passoTexto, duracao, falar, status])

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
        <div
          className="absolute inset-0 transition-transform duration-700 ease-in-out"
          style={{ transform: `scale(${zoom.scale})`, transformOrigin: `${zoom.originX}% ${zoom.originY}%` }}
        >
          {status !== 'erro' && (
            <iframe
              key={revisao}
              ref={iframeRef}
              title={`Tutorial real: ${titulo}`}
              src={src}
              onLoad={handleLoad}
              tabIndex={-1}
              className="pointer-events-none absolute inset-0 h-full w-full border-0 bg-white"
            />
          )}

          {status === 'pronto' && (
            <>
              <div className="pointer-events-none absolute inset-0 z-10 ring-1 ring-inset ring-white/10" />

              {highlight && (
                <div
                  className="pointer-events-none absolute z-20 rounded-lg border-2 border-indigo-300 bg-indigo-300/10 shadow-[0_0_0_9999px_rgba(2,6,23,0.18)] transition-all duration-500"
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
            </>
          )}
        </div>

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
                <p className="mt-1 max-w-4xl text-sm leading-6 text-slate-100 lg:text-base">{passoTexto}</p>
                {!alvoEncontrado && (
                  <p className="mt-1 text-xs font-medium text-amber-300">O controle deste passo não está visível nesta tela/perfil; o tutorial não apontará para outro elemento por aproximação.</p>
                )}
              </div>
            </div>
          </div>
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

        <p className="text-xs text-slate-400">Modo demonstração: usa alvos exatos quando mapeados e nunca executa cliques nem altera dados.</p>
      </div>
    </section>
  )
}
