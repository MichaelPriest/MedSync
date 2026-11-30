import { useEffect, useMemo, useState } from 'react'
import { Download, FileText, Loader2, Paperclip, Upload } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { uploadAnexoClinica, criarUrlAssinadaAnexoClinica } from '../../services/clinicaTissRuntimeService'
import { clinicSecondaryButtonClass } from './ClinicUI'

const formatSize = value => {
  const size = Number(value || 0)
  if (!size) return '—'
  return size >= 1024 * 1024 ? (size / 1024 / 1024).toFixed(1) + ' MB' : Math.max(1, Math.round(size / 1024)) + ' KB'
}
const formatDate = value => value ? new Date(value).toLocaleDateString('pt-BR') : '—'

export default function ClinicAuthorizationAttachments({ tenantId, pacienteId, atendimentoId = null, metadata, title = 'Documento da autorização', disabled = false, compact = false }) {
  const metadataKey = useMemo(() => JSON.stringify(metadata || {}), [metadata])
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [opening, setOpening] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [file, setFile] = useState(null)

  const load = async () => {
    if (!tenantId || !metadataKey || metadataKey === '{}') { setRows([]); setLoading(false); return }
    setLoading(true)
    try {
      const { data, error: queryError } = await supabase.from('clinica_anexos')
        .select('id,nome_arquivo,mime_type,tamanho_bytes,storage_path,created_at,descricao')
        .eq('tenant_id', tenantId)
        .contains('metadata', JSON.parse(metadataKey))
        .order('created_at', { ascending: false })
      if (queryError) throw queryError
      setRows(data || [])
      setError('')
    } catch (e) { setError(e.message || 'Não foi possível consultar os anexos.') }
    finally { setLoading(false) }
  }

  useEffect(() => { void load() }, [tenantId, pacienteId, metadataKey])

  const saveFile = async () => {
    if (!file || uploading || disabled) return
    setUploading(true); setError(''); setNotice('')
    try {
      await uploadAnexoClinica({
        tenantId, pacienteId, atendimentoId, file,
        categoria: 'documento',
        descricao: title,
        metadata: JSON.parse(metadataKey),
      })
      setFile(null)
      const input = document.getElementById('auth-attachment-' + Object.values(JSON.parse(metadataKey)).join('-'))
      if (input) input.value = ''
      setNotice('Documento anexado à autorização.')
      await load()
    } catch (e) { setError(e.message || 'Falha ao anexar documento.') }
    finally { setUploading(false) }
  }

  const openFile = async row => {
    const tab = window.open('about:blank', '_blank')
    setOpening(row.id); setError('')
    try {
      const url = await criarUrlAssinadaAnexoClinica({ storagePath: row.storage_path, expiresIn: 300 })
      if (tab) tab.location.href = url
      else window.location.href = url
    } catch (e) { if (tab) tab.close(); setError(e.message || 'Não foi possível abrir o documento.') }
    finally { setOpening(null) }
  }

  return <section className={compact ? 'space-y-2' : 'space-y-3 rounded-xl border border-slate-200 bg-white p-3'}>
    <div className="flex items-center justify-between gap-2">
      <div><h4 className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Paperclip className="h-4 w-4"/> {title}</h4><p className="text-xs text-slate-500">PDF ou imagem; acesso restrito por link temporário</p></div>
      <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold">{rows.length} arquivo(s)</span>
    </div>
    {!disabled && <div className="flex flex-wrap items-center gap-2">
      <input id={'auth-attachment-' + Object.values(JSON.parse(metadataKey)).join('-')} type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/*" className="block min-w-0 flex-1 text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-semibold" onChange={e => setFile(e.target.files?.[0] || null)}/>
      <button type="button" className={clinicSecondaryButtonClass} disabled={!file || uploading} onClick={() => void saveFile()}>{uploading ? <Loader2 className="h-4 w-4 animate-spin"/> : <Upload className="h-4 w-4"/>}Anexar</button>
    </div>}
    {file && <p className="text-xs text-slate-600">Selecionado: {file.name} · {formatSize(file.size)}</p>}
    {notice && <p role="status" className="text-xs text-emerald-700">{notice}</p>}
    {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
    {loading ? <p className="text-xs text-slate-500">Carregando documentos...</p> : rows.length ? <div className="space-y-2">{rows.map(row => <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-2">
      <div className="flex min-w-0 items-center gap-2"><FileText className="h-4 w-4 shrink-0 text-blue-700"/><div className="min-w-0"><p className="truncate text-xs font-semibold text-slate-800">{row.nome_arquivo}</p><p className="text-[10px] text-slate-500">{formatDate(row.created_at)} · {formatSize(row.tamanho_bytes)}</p></div></div>
      <button type="button" className={clinicSecondaryButtonClass} disabled={opening===row.id} onClick={() => void openFile(row)}>{opening===row.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <Download className="h-4 w-4"/>}Abrir</button>
    </div>)}</div> : <p className="rounded-lg border border-dashed border-slate-200 p-3 text-xs text-slate-500">Nenhum documento anexado a esta autorização.</p>}
  </section>
}
