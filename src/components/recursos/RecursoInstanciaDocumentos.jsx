import { useCallback, useEffect, useState } from 'react'
import { FileText, Paperclip, UploadCloud } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'

const BUCKET = 'recurso-instancias'
const MIMES = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' }
const LIMITE = 10 * 1024 * 1024

// Não incluir nome do paciente/guia no caminho do Storage; URLs assinadas expiram.
export default function RecursoInstanciaDocumentos({ instancia, tenantId, podeAnexar }) {
  const [arquivos, setArquivos] = useState([])
  const [carregando, setCarregando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [preview, setPreview] = useState(null)
  const prefixo = `${tenantId}/${instancia.id}`

  const carregar = useCallback(async () => {
    if (!tenantId || !instancia?.id) return
    setCarregando(true)
    const { data, error } = await supabase.storage.from(BUCKET).list(prefixo, {
      limit: 100, sortBy: { column: 'created_at', order: 'desc' },
    })
    if (error) notify.error(error.message || 'Não foi possível consultar os documentos.')
    else setArquivos((data || []).filter((arq) => arq.id))
    setCarregando(false)
  }, [instancia?.id, tenantId, prefixo])

  useEffect(() => { void carregar() }, [carregar])

  const upload = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const ext = MIMES[file.type]
    if (!ext || file.size <= 0 || file.size > LIMITE) {
      notify.error('Envie um PDF, JPG ou PNG válido de até 10 MB.')
      return
    }
    if (!podeAnexar || instancia.status !== 'rascunho') return
    setEnviando(true)
    try {
      const name = `${crypto.randomUUID()}.${ext}`
      const { error } = await supabase.storage.from(BUCKET).upload(`${prefixo}/${name}`, file, {
        upsert: false,
        contentType: file.type,
        cacheControl: '3600',
      })
      if (error) throw error
      notify.success('Comprovante anexado ao rascunho, em armazenamento privado.')
      await carregar()
    } catch (e) { notify.error(e.message || 'Não foi possível anexar o documento.') }
    finally { setEnviando(false) }
  }

  const assinar = async (filename) => {
    setPreview(null)
    const { data, error } = await supabase.storage.from(BUCKET)
      .createSignedUrl(`${prefixo}/${filename}`, 180)
    if (error) { notify.error(error.message || 'Não foi possível abrir o documento.'); return }
    setPreview({ nome: filename, url: data.signedUrl })
  }

  return <div className="mt-3 rounded-lg border border-slate-200 bg-white/80 p-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
        <Paperclip className="h-4 w-4"/>Comprovantes ({arquivos.length})
      </div>
      {podeAnexar && instancia.status === 'rascunho' && <label className="cursor-pointer rounded-lg border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100">
        <UploadCloud className="mr-1 inline h-4 w-4"/>{enviando ? 'Enviando...' : 'Anexar PDF/imagem'}
        <input type="file" className="sr-only" onChange={upload}
          disabled={enviando} accept="application/pdf,image/jpeg,image/png"/>
      </label>}
    </div>
    {carregando && <p className="mt-2 text-xs text-slate-500">Consultando documentos privados...</p>}
    <div className="mt-2 flex flex-wrap gap-2">
      {arquivos.map((arq, index) => <button type="button" key={arq.id} onClick={() => assinar(arq.name)}
        className="rounded-lg border px-2 py-1 text-xs text-indigo-700 hover:bg-indigo-50">
        <FileText className="mr-1 inline h-3 w-3"/>Comprovante {index+1}
      </button>)}
      {!arquivos.length && !carregando && <span className="text-xs text-slate-500">Nenhum arquivo anexado.</span>}
    </div>
    {preview && <p className="mt-2 text-xs">
      <a href={preview.url} target="_blank" rel="noreferrer" className="font-medium text-indigo-700 underline">
        Abrir arquivo com acesso temporário
      </a>
      <span className="ml-2 text-slate-500">(link expira em até 3 minutos)</span>
    </p>}
  </div>
}
