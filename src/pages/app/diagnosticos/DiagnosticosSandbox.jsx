import { useState } from 'react'
import { validateResults } from '../../../lib/diagnosticos/domain.js'
import { createRequest, advanceRequestItem, quoteRequest, recordLabAction } from '../../../lib/diagnosticos/reception.js'
import { DEMO_EXAMS, DEMO_PAYERS } from '../../../lib/diagnosticos/demo.js'
import { initializeCatalog, getReceptionCatalog } from '../../../lib/diagnosticos/catalog.js'
import CatalogEditor from './CatalogEditor.jsx'
import ResultFields from './ResultFields.jsx'
import LaboratoryPanel from './LaboratoryPanel.jsx'
import { currentSpecimen } from '../../../lib/diagnosticos/laboratory.js'

const LABELS = { requested: 'Pedido', scheduled: 'Agendado', received: 'Recepção / triagem', executed: 'Executado', drafted: 'Rascunho', reviewed: 'Revisão simulada' }
const NEXT = { requested: 'scheduled', scheduled: 'received', received: 'executed', executed: 'drafted', drafted: 'reviewed' }
const ROLES = { scheduled:'RECEPCAO', received:'TRIAGEM', executed:'TECNICO', drafted:'TECNICO', reviewed:'REVISOR' }
const fieldClass = 'w-full rounded border border-gray-300 bg-white p-2 text-gray-900'
const buttonClass = 'rounded bg-blue-700 px-4 py-2 font-medium text-white disabled:opacity-40'
const scope = { tenantId: 'sandbox-tenant', unitId: 'sandbox-unit' }
const context = role => ({ tenantId:scope.tenantId, unitIds:[scope.unitId], actor:'sandbox-'+role, roles:[role], simulated:true, active:true, enabled:true })
const money = cents => new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(cents/100)
export default function DiagnosticosSandbox() {
  const [catalogState,setCatalogState]=useState(()=>initializeCatalog(scope))
  const [tab,setTab]=useState('recepcao')
  const {catalog,mappings}=getReceptionCatalog(catalogState,context('RECEPCAO'))
  const [examId, setExamId] = useState(DEMO_EXAMS[0].id)
  const [payer, setPayer] = useState('PARTICULAR')
  const [cart, setCart] = useState([])
  const [request, setRequest] = useState(null)
  const [selectedId, setSelectedId] = useState('')
  const [results, setResults] = useState({})
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState('')
  const order = request?.items.find(i=>i.id===selectedId)
  const quote = request ? quoteRequest(request,context('FATURAMENTO')) : null
  function add() {
    if (cart.some(i=>i.examId===examId)) { setError('Exame já incluído neste pedido.'); return }
    setCart([...cart,{id:'item-'+examId,examId,payer:DEMO_PAYERS[payer]}]); setError('')
  }
  function start() {
    try {
      const r=createRequest({...scope,id:'sandbox-'+crypto.randomUUID(),patientRef:'sandbox-patient',requesterRef:'sandbox-requester',serviceDate:'2026-12-21',at:new Date().toISOString(),items:cart},context('RECEPCAO'),catalog,mappings)
      setRequest(r); setSelectedId(r.items[0].id); setResults({}); setError(''); setConfirmed(false)
    } catch(e) { setError(e.message) }
  }
  function select(id) { setSelectedId(id); setResults({}); setConfirmed(false); setError('') }
  function advance() {
    if(!order) return
    const next=NEXT[order.status], at=new Date().toISOString()
    const index=request.items.findIndex(i=>i.id===order.id)
    const startsAt=new Date(Date.parse(request.createdAt)+index*3600000).toISOString()
    const endsAt=new Date(Date.parse(startsAt)+1800000).toISOString()
    const evidence=next==='scheduled'?{resource:'recurso-simulado',startsAt,endsAt}
      :next==='received'?{}
      :next==='executed'?{qualityPassed:confirmed,executionRef:'execucao-simulada'}
      :next==='reviewed'?{reviewRef:'revisao-simulada',criticalPending:!confirmed}:{}
    try {
      setRequest(advanceRequestItem(request,{itemId:order.id,next,expectedRevision:request.revision,at,evidence,results},context(ROLES[next])))
      setConfirmed(false); setError('')
    } catch(e) { setError(e.message) }
  }
  function labAction(action,role,evidence) {
    try {
      setRequest(recordLabAction(request,{itemId:order.id,action,evidence,at:new Date().toISOString(),expectedRevision:request.revision},context(role)))
      setError('')
    } catch(e){setError(e.message)}
  }
  const isSample=order?.exam.workflow==='sample'
  const specimen=isSample?currentSpecimen(order):null
  const labBlocked=isSample&&((order.status==='scheduled'&&specimen?.state!=='accepted')||(order.status==='received'&&specimen?.quality.at(-1)?.passed!==true))
  const needsConfirm=order&&(order.status==='drafted'||(!isSample&&order.status==='received'))
  const fieldValue=(id,v)=>setResults(old=>({...old,[id]:v}))
  return <div className="mx-auto max-w-6xl space-y-5 p-6">
    <header><p className="text-sm font-semibold text-blue-700">Ambiente de desenvolvimento · dados sintéticos</p><h1 className="text-3xl font-bold">MedSync Diagnósticos</h1><p className="mt-2 text-sm">Monte um pedido com exames e pagadores distintos e simule o fluxo individual até revisão. Sem dados reais, persistência ou emissão de laudo.</p></header>
    <nav className="flex gap-2" aria-label="Áreas do sandbox"><button className={buttonClass} aria-pressed={tab==='recepcao'} onClick={()=>setTab('recepcao')}>Recepção e resultados</button><button className={buttonClass} aria-pressed={tab==='catalogo'} onClick={()=>setTab('catalogo')}>Catálogo e modelos</button></nav>
    {tab==='catalogo'?<CatalogEditor state={catalogState} onChange={setCatalogState} context={context}/>:<>
    <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-5 text-gray-900">
      <h2 className="text-lg font-semibold">Recepção e catálogo</h2>
      <div className="grid gap-3 md:grid-cols-2">
        <label>Exame<select className={fieldClass} value={examId} onChange={e=>setExamId(e.target.value)}>{catalog.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
        <label>Modalidade<select className={fieldClass} value={payer} onChange={e=>setPayer(e.target.value)}>{Object.keys(DEMO_PAYERS).map(p=><option key={p}>{p}</option>)}</select></label>
      </div>
      <button className={buttonClass} onClick={add}>Adicionar exame</button>
      {cart.length>0 && <ul className="divide-y">{cart.map(i=><li key={i.id} className="flex justify-between gap-3 py-2 text-sm"><span>{catalog.find(e=>e.id===i.examId)?.name} · {i.payer.type}</span><button type="button" className="text-red-700" onClick={()=>setCart(cart.filter(x=>x.id!==i.id))}>Remover</button></li>)}</ul>}
      <button className={buttonClass} disabled={!cart.length} onClick={start}>Criar pedido simulado ({cart.length})</button>
    </section>
    {error && <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-red-900">{error}</p>}
    {request && <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-5 text-gray-900">
      <h2 className="text-lg font-semibold">Resumo do pedido · revisão {request.revision}</h2>
      <div className="grid gap-2 md:grid-cols-3">{Object.keys(DEMO_PAYERS).map(p=><div key={p} className="rounded border p-3"><p className="text-xs text-gray-600">{p} · {quote[p].quantity} exame(s)</p><p className="text-lg font-semibold">{money(quote[p].estimatedCents)}</p></div>)}</div>
      <p className="text-sm text-gray-600">Valores fictícios, estimados e não recebidos. Não constituem cobrança real.</p>
      <div className="grid gap-2 md:grid-cols-2">{request.items.map(i=><button type="button" aria-pressed={i.id===selectedId} key={i.id} className={'rounded border p-3 text-left '+(i.id===selectedId?'border-blue-500 bg-blue-50':'border-gray-200')} onClick={()=>select(i.id)}><span className="block font-medium">{i.exam.name}</span><span className="text-sm">{i.payer.type} · {LABELS[i.status]}</span></button>)}</div>
    </section>}
    {order && <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-5 text-gray-900">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">{order.exam.name}</h2><span className="rounded bg-blue-100 px-3 py-1 text-blue-900">{LABELS[order.status]}</span></div>
      <p className="text-sm">{order.payer.type} · {order.exam.specialty} · Modelo v{order.exam.template.version}</p>
      <ol className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">{Object.entries(LABELS).map(([k,label],i)=><li className={'rounded border p-2 text-sm '+(i<=order.events.length?'border-blue-300 bg-blue-50':'border-gray-200')} key={k}>{label}</li>)}</ol>
      {isSample&&order.status!=='requested'&&<LaboratoryPanel key={request.id+order.id} item={order} onAction={labAction}/>}
      {order.status==='executed' && <div className="space-y-3"><h3 className="font-semibold">Formulário dinâmico demonstrativo</h3><ResultFields fields={order.exam.template.fields} values={results} onChange={fieldValue}/><p className="text-sm">{validateResults(order.exam.template,results).length} campo(s) pendente(s) ou inválido(s)</p></div>}
      {needsConfirm && <label className="flex items-center gap-2"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>{order.status==='received'?'Controle simulado aprovado':'Revisão simulada sem pendência crítica'}</label>}
      {NEXT[order.status] ? <button className={buttonClass} onClick={advance} disabled={Boolean(labBlocked||(needsConfirm&&!confirmed))}>Avançar para {LABELS[NEXT[order.status]]} · {ROLES[NEXT[order.status]]}</button> : <p className="rounded bg-amber-50 p-3 font-medium text-amber-900">Fim da simulação. Assinatura, liberação clínica, faturamento real e transmissão bloqueados.</p>}
      <h3 className="font-semibold">Rastreabilidade</h3><ul className="space-y-1 text-sm">{order.events.map((e,i)=><li className="border-b py-2" key={i}>{LABELS[e.from]} → {LABELS[e.to]} · {e.actor} · {e.at}</li>)}</ul>
    </section>}</>}
  </div>
}
