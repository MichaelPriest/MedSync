import { useEffect, useRef, useState } from 'react'
import { Camera, ImagePlus, Trash2 } from 'lucide-react'
import { carregarFotoClinica, validarArquivoFoto } from '../../services/clinicaFotoPerfilService'
import { clinicSecondaryButtonClass } from './ClinicUI'
import { useTenant } from '../../contexts/TenantContext'

export function ClinicProfileAvatar({ tipo, pessoa, className = 'h-10 w-10 text-sm', file = null, remover = false }) {
  const { tenantAtual } = useTenant()
  const tenantId = tenantAtual?.id
  const id = pessoa?.id
  const version = pessoa?.foto_atualizada_em
  const key = tenantId + ':' + tipo + ':' + id + ':' + version
  const [preview, setPreview] = useState(null)
  const [remote, setRemote] = useState(null)
  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setPreview({ file, url })
    return () => URL.revokeObjectURL(url)
  }, [file])
  useEffect(() => {
    if (!tenantId || !id || !version || file || remover) return
    let active = true, url
    carregarFotoClinica({tenantId,tipo,id}).then(blob => {
      if (!active) return
      url = URL.createObjectURL(blob)
      setRemote({key,url})
    }).catch(() => { if (active) setRemote(null) })
    return () => { active = false; if (url) URL.revokeObjectURL(url) }
  }, [tenantId,tipo,id,version,key,file,remover])
  const src = file ? (preview?.file === file ? preview.url : null) : !remover && version && remote?.key === key ? remote.url : null
  const initials = String(pessoa?.nome || '').trim().split(/\s+/).slice(0,2).map(s => s[0]?.toUpperCase()).join('') || '?'
  return <span className={'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-blue-100 bg-blue-50 font-bold text-blue-700 ' + className}>
    {initials}
    {src && <img key={src} src={src} alt="" className="absolute inset-0 h-full w-full object-cover" onError={e => { e.currentTarget.hidden = true }}/>}
  </span>
}

export default function ClinicProfilePhotoEditor({ tipo, pessoa, change, onChange, disabled = false }) {
  const input = useRef(null)
  const camera = useRef(null)
  const [error, setError] = useState('')
  const escolher = e => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try { validarArquivoFoto(file); setError(''); onChange({file,remover:false}) }
    catch (err) { setError(err.message) }
  }
  return <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
    <ClinicProfileAvatar tipo={tipo} pessoa={pessoa} file={change?.file} remover={change?.remover} className="h-20 w-20 text-xl"/>
    <div className="min-w-0 flex-1 space-y-2">
      <p className="text-sm font-bold text-slate-900">Foto de perfil <span className="font-normal text-slate-500">(opcional)</span></p>
      <p className="text-xs text-slate-500">JPG, PNG ou WebP até 12 MB. Recorte central quadrado e compressão automática para WebP de até 32 KB. A imagem original não é enviada.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={disabled} onClick={() => input.current?.click()} className={clinicSecondaryButtonClass}><ImagePlus className="h-4 w-4"/>Escolher foto</button>
        <button type="button" disabled={disabled} onClick={() => camera.current?.click()} className={clinicSecondaryButtonClass}><Camera className="h-4 w-4"/>Tirar foto</button>
        {(change?.file || (pessoa?.foto_atualizada_em && !change?.remover)) && <button type="button" disabled={disabled} onClick={() => {setError('');onChange({file:null,remover:Boolean(pessoa?.foto_atualizada_em)})}} className={clinicSecondaryButtonClass}><Trash2 className="h-4 w-4"/>Remover</button>}
        {change?.remover && <button type="button" disabled={disabled} onClick={() => onChange({file:null,remover:false})} className={clinicSecondaryButtonClass}>Desfazer remoção</button>}
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={escolher} disabled={disabled}/>
      <input ref={camera} type="file" accept="image/jpeg,image/png,image/webp" capture="user" className="hidden" onChange={escolher} disabled={disabled}/>
      {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
      {(change?.file || change?.remover) && <p className="text-xs font-semibold text-blue-700">A alteração será aplicada ao salvar o cadastro.</p>}
    </div>
  </div>
}
