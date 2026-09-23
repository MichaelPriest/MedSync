import { useCallback, useEffect, useRef, useState } from 'react'
import html2canvas from 'html2canvas'
import { AlertTriangle, Camera, Loader2, RefreshCw } from 'lucide-react'

const CAPTURE_WIDTH = 1440
const CAPTURE_HEIGHT = 900

export default function ManualLiveScreenshot({ rota, titulo }) {
  const iframeRef = useRef(null)
  const timerRef = useRef(null)
  const [imagem, setImagem] = useState('')
  const [status, setStatus] = useState('carregando')
  const [erro, setErro] = useState('')
  const [rotaCapturada, setRotaCapturada] = useState('')
  const [revisao, setRevisao] = useState(0)

  const limparTimer = () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }

  const capturar = useCallback(async () => {
    limparTimer()
    const frame = iframeRef.current
    if (!frame) return

    try {
      setStatus('capturando')
      setErro('')
      const doc = frame.contentDocument
      const win = frame.contentWindow
      if (!doc?.body || !win) throw new Error('A tela ainda não terminou de carregar.')

      const pathname = win.location.pathname
      setRotaCapturada(pathname)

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
      setErro(error?.message || 'Não foi possível capturar esta tela.')
    }
  }, [])

  useEffect(() => {
    setImagem('')
    setErro('')
    setStatus('carregando')
    setRotaCapturada('')
    return limparTimer
  }, [rota, revisao])

  const handleLoad = () => {
    limparTimer()
    timerRef.current = window.setTimeout(() => {
      void capturar()
    }, 1400)
  }

  const separador = rota.includes('?') ? '&' : '?'
  const src = `${rota}${separador}manual_capture=1&manual_capture_revision=${revisao}`
  const redirecionou = rotaCapturada && rotaCapturada !== rota.split('?')[0]

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Camera className="h-4 w-4 text-indigo-600" />
            Imagem real do MedSync
          </div>
          <p className="mt-0.5 text-xs text-slate-500">Captura gerada da própria rota do sistema usando a sessão autenticada atual.</p>
        </div>
        <button
          type="button"
          onClick={() => setRevisao((value) => value + 1)}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Atualizar captura
        </button>
      </div>

      <div className="relative min-h-[260px] bg-slate-100">
        {imagem ? (
          <img
            src={imagem}
            alt={`Captura real da tela ${titulo}`}
            className="block h-auto w-full"
          />
        ) : (
          <div className="flex min-h-[360px] items-center justify-center p-6 text-center">
            {status === 'erro' ? (
              <div className="max-w-lg rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
                <AlertTriangle className="mx-auto h-5 w-5" />
                <p className="mt-2 text-sm font-semibold">A captura automática não ficou disponível.</p>
                <p className="mt-1 text-xs leading-5">{erro}</p>
                <p className="mt-2 text-xs">A rota continua sendo a tela real do MedSync; tente Atualizar captura depois que os dados terminarem de carregar.</p>
              </div>
            ) : (
              <div className="text-slate-600">
                <Loader2 className="mx-auto h-6 w-6 animate-spin text-indigo-600" />
                <p className="mt-3 text-sm font-medium">{status === 'capturando' ? 'Gerando imagem da tela real...' : 'Carregando a tela real do MedSync...'}</p>
              </div>
            )}
          </div>
        )}

        <iframe
          key={revisao}
          ref={iframeRef}
          title={`Fonte da captura: ${titulo}`}
          src={src}
          onLoad={handleLoad}
          aria-hidden="true"
          tabIndex={-1}
          className="pointer-events-none fixed -left-[10000px] top-0 h-[900px] w-[1440px] border-0 opacity-0"
        />
      </div>

      {redirecionou && (
        <div className="border-t border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          Seu perfil foi redirecionado de <strong>{rota}</strong> para <strong>{rotaCapturada}</strong>. A imagem mostra o que esse usuário realmente pode acessar.
        </div>
      )}
    </div>
  )
}
