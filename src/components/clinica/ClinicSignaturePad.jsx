import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, Eraser, RotateCcw } from 'lucide-react'
import {
  clinicPrimaryButtonClass,
  clinicSecondaryButtonClass,
} from './ClinicUI'

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

export default function ClinicSignaturePad({
  value = null,
  onChange,
  disabled = false,
  height = 260,
  title = 'Assinatura',
  description = 'Assine com o dedo ou caneta do tablet.',
}) {
  const canvasRef = useRef(null)
  const containerRef = useRef(null)
  const drawingRef = useRef(false)
  const currentStrokeRef = useRef(null)
  const strokesRef = useRef([])
  const [hasInk, setHasInk] = useState(Boolean(value))

  const drawStroke = useCallback((ctx, stroke, width, height) => {
    if (!stroke?.points?.length) return
    const points = stroke.points
    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#0f172a'
    ctx.beginPath()
    points.forEach((point, index) => {
      const x = point.x * width
      const y = point.y * height
      const pressure = clamp(point.pressure || 0.5, 0.15, 1)
      ctx.lineWidth = 1.8 + pressure * 2.2
      if (index === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
    ctx.stroke()
    ctx.restore()
  }, [])

  const redraw = useCallback(() => {
    const canvas = canvasRef.current
    const host = containerRef.current
    if (!canvas || !host) return

    const rect = host.getBoundingClientRect()
    const ratio = window.devicePixelRatio || 1
    const cssWidth = Math.max(280, rect.width)
    const cssHeight = height

    canvas.width = Math.round(cssWidth * ratio)
    canvas.height = Math.round(cssHeight * ratio)
    canvas.style.width = `${cssWidth}px`
    canvas.style.height = `${cssHeight}px`

    const ctx = canvas.getContext('2d')
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, cssWidth, cssHeight)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, cssWidth, cssHeight)

    strokesRef.current.forEach((stroke) => drawStroke(ctx, stroke, cssWidth, cssHeight))
  }, [drawStroke, height])

  useEffect(() => {
    redraw()
    const observer = new ResizeObserver(redraw)
    if (containerRef.current) observer.observe(containerRef.current)
    return () => observer.disconnect()
  }, [redraw])

  const pointFromEvent = (event) => {
    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    return {
      x: clamp((event.clientX - rect.left) / rect.width, 0, 1),
      y: clamp((event.clientY - rect.top) / rect.height, 0, 1),
      pressure: event.pressure > 0 ? event.pressure : 0.5,
      pointerType: event.pointerType || 'unknown',
      at: Date.now(),
    }
  }

  const emit = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas || !strokesRef.current.length) {
      onChange?.(null)
      setHasInk(false)
      return
    }
    const dataUrl = canvas.toDataURL('image/png')
    onChange?.({
      dataUrl,
      width: canvas.width,
      height: canvas.height,
      strokes: strokesRef.current,
    })
    setHasInk(true)
  }, [onChange])

  const pointerDown = (event) => {
    if (disabled) return
    event.preventDefault()
    canvasRef.current?.setPointerCapture?.(event.pointerId)
    drawingRef.current = true
    const stroke = { points: [pointFromEvent(event)] }
    currentStrokeRef.current = stroke
    strokesRef.current = [...strokesRef.current, stroke]
    redraw()
  }

  const pointerMove = (event) => {
    if (disabled || !drawingRef.current || !currentStrokeRef.current) return
    event.preventDefault()
    currentStrokeRef.current.points.push(pointFromEvent(event))
    redraw()
  }

  const pointerUp = (event) => {
    if (!drawingRef.current) return
    event.preventDefault()
    drawingRef.current = false
    currentStrokeRef.current = null
    emit()
  }

  const clear = () => {
    strokesRef.current = []
    currentStrokeRef.current = null
    drawingRef.current = false
    redraw()
    emit()
  }

  const undo = () => {
    strokesRef.current = strokesRef.current.slice(0, -1)
    redraw()
    emit()
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          <p className="mt-0.5 text-xs text-slate-500">{description}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" disabled={disabled || !strokesRef.current.length} onClick={undo} className={clinicSecondaryButtonClass}>
            <RotateCcw className="h-4 w-4" />Desfazer
          </button>
          <button type="button" disabled={disabled || !hasInk} onClick={clear} className={clinicSecondaryButtonClass}>
            <Eraser className="h-4 w-4" />Limpar
          </button>
        </div>
      </div>

      <div ref={containerRef} className="relative w-full overflow-hidden bg-white">
        <canvas
          ref={canvasRef}
          onPointerDown={pointerDown}
          onPointerMove={pointerMove}
          onPointerUp={pointerUp}
          onPointerCancel={pointerUp}
          className={`block w-full touch-none select-none ${disabled ? 'cursor-not-allowed opacity-60' : 'cursor-crosshair'}`}
          aria-label={title}
        />
        {!hasInk && (
          <div className="pointer-events-none absolute inset-x-6 bottom-8 border-b border-dashed border-slate-300 text-center">
            <span className="relative top-5 bg-white px-3 text-xs text-slate-400">assine nesta área</span>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3">
        <p className="text-[11px] text-slate-500">
          Compatível com toque, mouse e caneta. A assinatura persistida recebe hash de integridade.
        </p>
        {hasInk && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
            <Check className="h-3.5 w-3.5" />Capturada
          </span>
        )}
      </div>
    </section>
  )
}
