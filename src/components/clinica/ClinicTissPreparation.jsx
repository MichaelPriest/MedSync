import { useEffect, useState } from 'react'
import { ClinicDrawer } from './ClinicOverlay'
import { clinicFieldClass, clinicPrimaryButtonClass } from './ClinicUI'
import { listarGuiasAutorizacaoClinica } from '../../services/clinicaTissRuntimeService'
import { integracaoTissService } from '../../services/integracaoTissService'

const types = [
  ['01','Comprovante de elegibilidade'], ['02','Laudo do profissional'], ['03','Pedido do profissional'],
  ['04','Relatório do profissional'], ['05','Prescrição'], ['06','Comprovante de comparecimento'],
  ['07','Embalagem/rótulo'], ['08','Comprovante de entrega de medicamentos'], ['09','Nota fiscal'],
  ['10','Boletim anestésico'], ['11','Selos hemoterápicos'], ['12','Exames de imagem'],
  ['13','Exames de análises clínicas'], ['14','Termo de consentimento'], ['15','Guia de cobrança de taxa'],
  ['16','Autorização prévia'], ['17','Relatório de auditoria'],
]
const formats = { '01': 'JPEG', '02': 'PDF', '03': 'PNG', '04': 'TIFF' }

export default function ClinicTissPreparation({ tenantId, unidadeId, attachment = null, initialGuide = null, onClose }) {
  const documentMode = Boolean(attachment)
  const [guides,setGuides] = useState(initialGuide ? [initialGuide] : [])
  const [guideId,setGuideId] = useState(initialGuide?.id || '')
  const [nature,setNature] = useState(documentMode ? '2' : '1')
  const [type,setType] = useState('')
  const [codes,setCodes] = useState([])
  const [code,setCode] = useState('')
  const [loading,setLoading] = useState(!initialGuide)
  const [loadingConfig,setLoadingConfig] = useState(false)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [result,setResult] = useState(null)
  const guide = guides.find(item => item.id === guideId)
  useEffect(() => {
    if (initialGuide || !attachment?.paciente_id || !tenantId) return
    let active = true
    listarGuiasAutorizacaoClinica({ tenantId, unidadeId: unidadeId || null, pacienteId: attachment.paciente_id })
      .then(data => { if(active) setGuides(data.filter(item => item.numero_guia_prestador)) })
      .catch(err => { if(active) setError(err.message) })
      .finally(() => { if(active) setLoading(false) })
    return () => { active = false }
  },[initialGuide,attachment?.paciente_id,tenantId,unidadeId])
  useEffect(() => {
    if (!guide?.convenio_id) return
    let active = true
    setLoadingConfig(true)
    setCodes([])
    setCode('')
    setResult(null)
    setError('')
    integracaoTissService.obterParametros(guide.convenio_id,guide.unidade_id || null)
      .then(data => { if(active) { const next = data?.prestador_codigos || []; setCodes(next); if(next.length === 1) setCode(next[0].codigo) } })
      .catch(err => { if(active) setError(err.message) })
      .finally(() => { if(active) setLoadingConfig(false) })
    return () => { active = false }
  },[guide?.id,guide?.convenio_id,guide?.unidade_id])
  const prepare = async () => {
    setBusy(true); setError(''); setResult(null)
    try {
      const data = documentMode
        ? await integracaoTissService.prepararDocumentoClinica({ guia: guide, anexoId: attachment.id, naturezaGuia: nature, tipoDocumento: type, codigoPrestador: code })
        : await integracaoTissService.prepararCancelamentoClinica({ guia: guide, naturezaGuia: nature, codigoPrestador: code })
      setResult(data)
    } catch (err) { setError(err.message || 'Falha ao preparar XML.') }
    finally { setBusy(false) }
  }
  return <ClinicDrawer open onOpenChange={open => { if(!open && !busy) onClose() }} title={documentMode ? 'Preparar documento TISS' : 'Preparar cancelamento TISS'} description="Validação com os vínculos reais do cadastro. Nenhum envio ou alteração de saldo será executado." width="max-w-lg">
    <div className="space-y-4">
      {attachment && <p className="text-sm font-semibold">{attachment.nome_arquivo}</p>}
      <label className="block text-xs font-semibold">Guia clínica
        <select className={clinicFieldClass+' mt-1 w-full'} value={guideId} disabled={loading || busy || Boolean(initialGuide)} onChange={e=>{setGuideId(e.target.value);setResult(null)}}>
          <option value="">{loading ? 'Carregando...' : 'Selecione uma guia'}</option>
          {guides.map(item=><option key={item.id} value={item.id}>{item.numero_guia_prestador} · {item.convenios?.nome || item.tipo_guia}</option>)}
        </select>
      </label>
      {codes.length > 0 && <label className="block text-xs font-semibold">Código do prestador
        <select className={clinicFieldClass+' mt-1 w-full'} disabled={busy || loadingConfig} value={code} onChange={e=>{setCode(e.target.value);setResult(null)}}>
          <option value="">Selecione o código</option>
          {codes.map(item=><option key={item.codigo} value={item.codigo}>{item.codigo} · {item.escopo || item.descricao || 'Padrão'}</option>)}
        </select>
      </label>}
      <label className="block text-xs font-semibold">Natureza TISS da guia
        <select className={clinicFieldClass+' mt-1 w-full'} value={nature} disabled={busy} onChange={e=>{setNature(e.target.value);setResult(null)}}><option value="1">1 — Solicitação</option><option value="2">2 — Faturamento</option>{documentMode && <option value="3">3 — Recurso de glosa</option>}</select>
      </label>
      {documentMode && <label className="block text-xs font-semibold">Tipo de documento
        <select className={clinicFieldClass+' mt-1 w-full'} value={type} disabled={busy} onChange={e=>{setType(e.target.value);setResult(null)}}><option value="">Selecione o tipo</option>{types.map(([id,label])=><option key={id} value={id}>{id} — {label}</option>)}</select>
      </label>}
      <button type="button" className={clinicPrimaryButtonClass+' w-full'} disabled={loading || loadingConfig || busy || !guide || (codes.length > 1 && !code) || (documentMode && !type)} onClick={()=>void prepare()}>{busy ? 'Validando XML...' : 'Preparar e validar XML'}</button>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {result?.validado_xsd && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
        <strong>XML validado · não transmitido</strong><p className="mt-1">TISS {result.versao_tiss} · Guia {result.numero_guia_prestador}</p>
        {result.numero_documento && <p>Documento {result.numero_documento} · {formats[result.formato_documento]} · {result.tamanho_bytes} bytes</p>}
        <p className="mt-2 break-all text-xs">SHA-256: {result.hash_sha256}</p>
      </div>}
    </div>
  </ClinicDrawer>
}
