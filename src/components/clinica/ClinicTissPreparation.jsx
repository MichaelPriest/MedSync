import { useEffect, useState } from 'react'
import { ClinicDrawer } from './ClinicOverlay'
import { clinicFieldClass, clinicPrimaryButtonClass } from './ClinicUI'
import { listarGuiasAutorizacaoClinica } from '../../services/clinicaTissRuntimeService'
import { clinicConfirm } from '../../lib/clinicFeedback'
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
  const [settings,setSettings] = useState(null)
  const [history,setHistory] = useState([])
  const service = documentMode ? 'envio_documentos' : 'cancelamento_guia'
  const enabled = settings?.servicos?.some(item=>item.servico===service && item.habilitado===true)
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
    setSettings(null)
    setHistory([])
    setCodes([])
    setCode('')
    setResult(null)
    setError('')
    integracaoTissService.listarOperacoesClinica(guide).then(data=>{if(active)setHistory(data||[])}).catch(err=>{if(active)setError(err.message)})
    Promise.all([integracaoTissService.obterParametros(guide.convenio_id,guide.unidade_id || null),integracaoTissService.obterServicosClinica(guide)])
      .then(([data,operational]) => { if(active) { setSettings(operational); const next = data?.prestador_codigos || []; setCodes(next); if(next.length === 1) setCode(next[0].codigo) } })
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
  const toggle = async () => {
    if (!guide || !settings || !await clinicConfirm({title:enabled?'Desabilitar serviço?':'Liberar serviço eletrônico?',text:'Unidade e convênio selecionados · Ambiente '+settings.ambiente+'. A liberação não realiza nenhum envio. Somente habilite após homologação do endpoint.',confirmText:enabled?'Desabilitar':'Liberar serviço',danger:!enabled})) return
    setBusy(true);setError('');setResult(null)
    try { setSettings(await integracaoTissService.configurarServicoClinica(guide,service,settings.ambiente,!enabled)) }
    catch(err){setError(err.message)}finally{setBusy(false)}
  }
  const send = async () => {
    if(!result?.confirmacao || !enabled || !await clinicConfirm({title:documentMode?'Transmitir documento à operadora?':'Solicitar cancelamento à operadora?',text:'Ambiente '+settings.ambiente+'. Esta operação externa é real e não pode ser repetida automaticamente. O cancelamento não altera o saldo local sem revisão.',confirmText:'Confirmar transmissão',danger:true})) return
    setBusy(true);setError('')
    try { setResult(await integracaoTissService.enviarServicoClinica({guia:guide,anexoId:attachment?.id,naturezaGuia:nature,tipoDocumento:type,codigoPrestador:code,confirmacao:result.confirmacao})) }
    catch(err){setError(err.message);setResult(null)}
    finally{try{setHistory(await integracaoTissService.listarOperacoesClinica(guide))}catch{/* preserve previous state */}setBusy(false)}
  }
  const recover = async (op,event) => {
    const file=event.target.files?.[0]
    event.target.value=''
    if(!file || !guide) return
    if(file.size>25*1024*1024){setError('Recibo excede 25 MB.');return}
    if(!await clinicConfirm({title:'Recuperar recibo eletrônico?',text:'Confirme que o XML foi obtido da operadora no ambiente original '+op.ambiente+'. Nenhum novo envio será realizado.',confirmText:'Validar recibo'}))return
    setBusy(true);setError('');setResult(null)
    try{
      const bytes=await file.arrayBuffer()
      let xml
      try{xml=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{xml=new TextDecoder('windows-1252').decode(bytes)}
      await integracaoTissService.recuperarOperacaoClinica(guide,op,xml)
      setHistory(await integracaoTissService.listarOperacoesClinica(guide))
    }catch(err){setError(err.message||'Falha ao recuperar recibo.')}finally{setBusy(false)}
  }
  return <ClinicDrawer open onOpenChange={open => { if(!open && !busy) onClose() }} title={documentMode ? 'Documento TISS' : 'Cancelamento eletrônico TISS'} description="Prepare e valide o XML. A transmissão é uma ação separada e exige liberação e confirmação explícita." width="max-w-lg">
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
      {settings && <div className="rounded-lg border p-3 text-xs space-y-2"><p><strong>Ambiente {settings.ambiente}</strong> · {enabled?'Serviço liberado':'Serviço desabilitado'}</p><button type="button" className="underline font-semibold" disabled={busy} onClick={()=>void toggle()}>{enabled?'Desabilitar nesta unidade':'Liberar nesta unidade'}</button></div>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {result?.validado_xsd && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
        <strong>{result.transmitido ? 'Recibo validado · '+result.estado : 'XML validado · não transmitido'}</strong><p className="mt-1">TISS {result.versao_tiss} · Guia {result.numero_guia_prestador}</p>
        {result.numero_documento && <p>Documento {result.numero_documento} · {formats[result.formato_documento]} · {result.tamanho_bytes} bytes</p>}
        {result.hash_sha256 && <p className="mt-2 break-all text-xs">SHA-256: {result.hash_sha256}</p>}
        {result.recibo?.protocolo_documento && <p>Protocolo documental: {result.recibo.protocolo_documento}</p>}
        {result.recibo?.descricao && <p>{result.recibo.descricao}. Revise os vínculos locais antes de alterar a autorização ou guia.</p>}
        {!result.transmitido && enabled && nature !== '3' && <button type="button" disabled={busy} className={clinicPrimaryButtonClass+' mt-3 w-full'} onClick={()=>void send()}>Transmitir à operadora</button>}
      </div>}
      {history.length > 0 && <div className="space-y-2"><h3 className="font-semibold text-sm">Histórico eletrônico da guia</h3>{history.filter(op=>op.servico===service).map(op=><div key={op.id} className="rounded-lg border p-2 text-xs"><strong>{op.estado.replaceAll('_',' ')} · {op.ambiente}</strong><p>{new Date(op.iniciado_em).toLocaleString('pt-BR')}</p>{op.recibo?.protocolo_documento && <p>Protocolo: {op.recibo.protocolo_documento}</p>}{op.recibo?.descricao && <p>{op.recibo.descricao}</p>}{op.recibos?.length > 0 && <details className="mt-1"><summary>Recibos registrados ({op.recibos.length})</summary>{op.recibos.map(r=><p key={r.id}>{new Date(r.registrado_em).toLocaleString('pt-BR')} · {r.estado} · {r.origem}</p>)}</details>}{['resultado_incerto','pendente'].includes(op.estado) && <div className="space-y-1"><p className="text-amber-700">Não reenvie. Confira o resultado na operadora.</p><label className="block cursor-pointer font-semibold underline">Recuperar recibo XML<input type="file" accept=".xml,application/xml,text/xml" className="hidden" disabled={busy} onChange={event=>void recover(op,event)}/></label></div>}</div>)}</div>}
    </div>
  </ClinicDrawer>
}
