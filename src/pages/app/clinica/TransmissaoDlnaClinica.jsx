import { useEffect, useRef, useState } from 'react'
import { Cast, CheckCircle2, AlertCircle, FileAudio, FileImage, FileVideo, MonitorUp, RefreshCw, Tv, Upload, Wifi, WifiOff } from 'lucide-react'
import { AtendimentoClinicoIcon as Activity } from '../../../components/layout/MedSyncCoreIcons'
import { ClinicPage, ClinicPageHeader, clinicPrimaryButtonClass, clinicSecondaryButtonClass } from '../../../components/clinica/ClinicUI'

const DEFAULT_BRIDGE = 'http://127.0.0.1:47831'
const formatBytes = (bytes) => bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(0)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`
const mediaIcon = (type) => type?.startsWith('video/') ? FileVideo : type?.startsWith('audio/') ? FileAudio : FileImage

export default function TransmissaoDlnaClinica() {
  const [bridgeUrl, setBridgeUrl] = useState(DEFAULT_BRIDGE)
  const [token, setToken] = useState('')
  const [bridgeStatus, setBridgeStatus] = useState('checking')
  const [devices, setDevices] = useState([])
  const [deviceId, setDeviceId] = useState('')
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [screenStream, setScreenStream] = useState(null)
  const videoRef = useRef(null)
  const mediaInputRef = useRef(null)

  const api = async (path, options = {}) => {
    const response = await fetch(`${bridgeUrl.replace(/\/$/, '')}${path}`, {
      ...options,
      headers: { ...(options.headers || {}), 'x-medsync-token': token },
    })
    const body = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(body.error || `O componente local respondeu HTTP ${response.status}.`)
    return body
  }

  const discover = async () => {
    setError('')
    setMessage('')
    setBridgeStatus('checking')
    try {
      await api('/health')
      setBridgeStatus('online')
      const result = await api('/devices')
      setDevices(result.devices || [])
      setDeviceId((current) => (result.devices || []).some((item) => item.id === current) ? current : (result.devices || [])[0]?.id || '')
      setMessage(result.devices?.length ? `${result.devices.length} receptor(es) DLNA encontrado(s).` : 'Componente conectado; nenhum receptor DLNA encontrado na mesma rede.')
    } catch (cause) {
      setBridgeStatus('offline')
      setDevices([])
      setError(cause.message || 'Não foi possível conectar ao componente DLNA local.')
    }
  }

  useEffect(() => { void discover() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (videoRef.current && screenStream) videoRef.current.srcObject = screenStream
  }, [screenStream])

  useEffect(() => () => screenStream?.getTracks().forEach((track) => track.stop()), [screenStream])

  const transmitir = async () => {
    if (!file || !deviceId) {
      setError('Selecione um arquivo de mídia e um receptor DLNA.')
      return
    }
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const uploaded = await api('/media', {
        method: 'POST',
        headers: { 'content-type': file.type || 'application/octet-stream', 'x-file-name': encodeURIComponent(file.name) },
        body: file,
      })
      const result = await api('/cast', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ deviceId, mediaId: uploaded.id, title: file.name, contentType: file.type || 'application/octet-stream' }),
      })
      setMessage(result.message || `Transmissão solicitada para ${result.deviceName || 'o receptor'}.`)
    } catch (cause) {
      setError(cause.message || 'Falha ao iniciar transmissão.')
    } finally {
      setBusy(false)
    }
  }

  const iniciarEspelhamento = async () => {
    setError('')
    setMessage('')
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setError('Este navegador não oferece captura de tela. Use uma versão atual do Chrome ou Edge.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
      setScreenStream(stream)
      stream.getVideoTracks()[0]?.addEventListener('ended', () => setScreenStream(null), { once: true })
      setMessage('Pré-visualização local iniciada. O espelhamento da tela não é enviado por DLNA; use Miracast/Windows sem fio ou um receptor de espelhamento compatível.')
    } catch (cause) {
      if (cause.name !== 'NotAllowedError') setError(cause.message || 'Não foi possível iniciar a captura de tela.')
    }
  }

  const pararEspelhamento = () => {
    screenStream?.getTracks().forEach((track) => track.stop())
    setScreenStream(null)
  }

  const FileIcon = file ? mediaIcon(file.type) : Upload

  return (
    <ClinicPage>
      <ClinicPageHeader title="Transmitir mídia (DLNA)" description="Envie áudio, fotos e vídeos para TVs e receptores compatíveis na rede local, ou abra a ferramenta de espelhamento de tela." />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-sky-50 p-3 text-sky-700"><Tv className="h-6 w-6" /></div>
            <div><h2 className="text-lg font-bold text-slate-900">Receptores na rede</h2><p className="mt-1 text-sm text-slate-500">A descoberta é feita pelo componente local, na mesma rede da TV.</p></div>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <label className="text-sm font-medium text-slate-700">Endereço do componente local
              <input value={bridgeUrl} onChange={(event) => setBridgeUrl(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" placeholder={DEFAULT_BRIDGE} />
            </label>
            <label className="text-sm font-medium text-slate-700">Chave de pareamento local
              <input value={token} onChange={(event) => setToken(event.target.value)} type="password" autoComplete="off" className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" placeholder="Chave exibida ao iniciar o componente" />
            </label>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold ${bridgeStatus === 'online' ? 'bg-emerald-50 text-emerald-700' : bridgeStatus === 'checking' ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700'}`}>
              {bridgeStatus === 'online' ? <Wifi className="h-4 w-4" /> : bridgeStatus === 'checking' ? <Activity className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
              {bridgeStatus === 'online' ? 'Componente conectado' : bridgeStatus === 'checking' ? 'Verificando conexão' : 'Componente desconectado'}
            </span>
            <button type="button" onClick={() => void discover()} disabled={bridgeStatus === 'checking'} className={clinicSecondaryButtonClass}><RefreshCw className="mr-2 h-4 w-4" />Buscar dispositivos</button>
          </div>
          {error && <div role="alert" className="mt-4 flex gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</div>}
          {message && !error && <div role="status" className="mt-4 flex gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />{message}</div>}
          <div className="mt-5">
            <label className="text-sm font-semibold text-slate-800" htmlFor="dlna-device">Dispositivo de destino</label>
            <select id="dlna-device" value={deviceId} onChange={(event) => setDeviceId(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-sm" disabled={!devices.length}>
              {!devices.length && <option value="">Nenhum receptor encontrado</option>}
              {devices.map((device) => <option key={device.id} value={device.id}>{device.name} · {device.model || 'Receptor DLNA'}</option>)}
            </select>
          </div>
          <div className="mt-5 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-5 text-center">
            <FileIcon className="mx-auto h-9 w-9 text-sky-700" />
            <p className="mt-3 font-semibold text-slate-900">{file?.name || 'Escolha áudio, foto ou vídeo'}</p>
            <p className="mt-1 text-xs text-slate-500">{file ? formatBytes(file.size) : 'O formato precisa ser compatível com a TV.'}</p>
            <input ref={mediaInputRef} type="file" accept="audio/*,image/*,video/*" className="hidden" onChange={(event) => setFile(event.target.files?.[0] || null)} />
            <button type="button" onClick={() => mediaInputRef.current?.click()} className={`${clinicSecondaryButtonClass} mt-4`}><Upload className="mr-2 h-4 w-4" />Selecionar arquivo</button>
          </div>
          <button type="button" disabled={busy || !file || !deviceId || bridgeStatus !== 'online'} onClick={() => void transmitir()} className={`${clinicPrimaryButtonClass} mt-4 w-full justify-center disabled:cursor-not-allowed disabled:opacity-50`}><Cast className="mr-2 h-4 w-4" />{busy ? 'Enviando para o receptor…' : 'Transmitir via DLNA'}</button>
          <p className="mt-3 text-xs leading-relaxed text-slate-500">Os arquivos são enviados ao componente local e servidos diretamente na rede local para o receptor. A TV e o computador precisam estar na mesma rede, e o firewall deve permitir a comunicação.</p>
        </section>

        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-start gap-3"><div className="rounded-xl bg-violet-50 p-3 text-violet-700"><MonitorUp className="h-6 w-6" /></div><div><h2 className="text-lg font-bold text-slate-900">Espelhamento de tela</h2><p className="mt-1 text-sm text-slate-500">Captura de tela do navegador com consentimento explícito.</p></div></div>
            <p className="mt-4 text-sm leading-relaxed text-slate-600">DLNA transmite mídia, mas não é um protocolo de espelhamento de desktop. Para enviar a tela inteira, use Miracast (Windows: <kbd className="rounded bg-slate-100 px-1.5 py-0.5">Win + K</kbd>) ou a solução de espelhamento própria do receptor.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {!screenStream ? <button type="button" onClick={() => void iniciarEspelhamento()} className={clinicSecondaryButtonClass}><MonitorUp className="mr-2 h-4 w-4" />Pré-visualizar captura</button> : <button type="button" onClick={pararEspelhamento} className={clinicSecondaryButtonClass}>Parar captura</button>}
            </div>
            {screenStream && <video ref={videoRef} autoPlay muted playsInline className="mt-4 max-h-64 w-full rounded-xl bg-slate-950 object-contain" />}
            {screenStream && <p className="mt-2 text-xs text-amber-700">A captura está apenas pré-visualizada neste navegador; não está sendo transmitida à TV.</p>}
          </section>
          <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <h3 className="font-bold text-slate-900">Antes de usar</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-600">
              <li>Instale e execute o componente DLNA no computador que está na mesma rede da TV.</li>
              <li>Permita o acesso à rede privada no firewall do sistema operacional.</li>
              <li>O suporte a codecs, legendas e formatos depende do receptor.</li>
              <li>Não use o painel para exibir informações de pacientes em espaços públicos.</li>
            </ul>
          </section>
        </div>
      </div>
    </ClinicPage>
  )
}
