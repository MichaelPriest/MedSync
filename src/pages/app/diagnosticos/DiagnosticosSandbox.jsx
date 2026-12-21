import { useState } from 'react'
import { advanceOrder, newOrder, validateResults } from '../../../lib/diagnosticos/domain.js'
import { DEMO_EXAMS, DEMO_MAPPINGS, DEMO_PAYERS } from '../../../lib/diagnosticos/demo.js'

const LABELS = { requested: 'Pedido', scheduled: 'Agendado', received: 'Recepção / triagem', executed: 'Executado', drafted: 'Rascunho', reviewed: 'Revisão simulada' }
const NEXT = { requested: 'scheduled', scheduled: 'received', received: 'executed', executed: 'drafted', drafted: 'reviewed' }
const fieldClass = 'w-full rounded border border-gray-300 bg-white p-2 text-gray-900'
const buttonClass = 'rounded bg-blue-700 px-4 py-2 font-medium text-white disabled:opacity-40'
const context = { tenantId: 'sandbox-tenant', unitId: 'sandbox-unit', actor: 'sandbox-actor' }
export default function DiagnosticosSandbox() {
  const [examId, setExamId] = useState(DEMO_EXAMS[0].id)
  const [payer, setPayer] = useState('PARTICULAR')
  const [order, setOrder] = useState(null)
  const [results, setResults] = useState({})
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState('')
  const exam = DEMO_EXAMS.find(e => e.id === examId)
  function start() {
    try {
      setOrder(newOrder({ ...context, id: 'sandbox-order', patientRef: 'sandbox-patient', exam, payer: DEMO_PAYERS[payer], serviceDate: '2026-12-21', mappings: DEMO_MAPPINGS }))
      setResults({}); setError(''); setConfirmed(false)
    } catch (e) { setError(e.message) }
  }
  function advance() {
    const next = NEXT[order.status]
    const at = new Date().toISOString()
    const evidence = next === 'scheduled' ? { resource: 'recurso-simulado', startsAt: at }
      : next === 'received' ? { sampleId: 'amostra-simulada', accepted: confirmed }
        : next === 'executed' ? { qualityPassed: confirmed, executionRef: 'execucao-simulada' }
          : next === 'reviewed' ? { reviewRef: 'revisao-simulada', criticalPending: !confirmed } : {}
    try {
      setOrder(advanceOrder(order, { ...context, next, at, evidence, results }))
      setConfirmed(false); setError('')
    } catch (e) { setError(e.message) }
  }
  const needsConfirm = order && (['received','drafted'].includes(order.status) || (order.status === 'scheduled' && order.exam.workflow === 'sample'))
  return <div className="mx-auto max-w-5xl space-y-5 p-6">
    <header><p className="text-sm font-semibold text-blue-700">Ambiente de desenvolvimento · somente dados sintéticos</p><h1 className="text-3xl font-bold">MedSync Diagnósticos</h1><p className="mt-2 text-sm">Simule um pedido completo até revisão. Não informe dados de pacientes, não existe persistência ou emissão de laudo.</p></header>
    <section className="rounded-xl border border-gray-200 bg-white p-5 text-gray-900">
      <h2 className="mb-3 text-lg font-semibold">Recepção e catálogo</h2>
      <div className="grid gap-3 md:grid-cols-2">
        <label>Exame<select className={fieldClass} value={examId} onChange={e=>setExamId(e.target.value)}>{DEMO_EXAMS.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
        <label>Modalidade<select className={fieldClass} value={payer} onChange={e=>setPayer(e.target.value)}>{Object.keys(DEMO_PAYERS).map(p=><option key={p}>{p}</option>)}</select></label>
      </div>
      <button className={buttonClass+' mt-3'} onClick={start}>Criar novo pedido simulado</button>
    </section>
    {error && <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-red-900">{error}</p>}
    {order && <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-5 text-gray-900">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">{order.exam.name}</h2><span className="rounded bg-blue-100 px-3 py-1 text-blue-900">{LABELS[order.status]}</span></div>
      <p className="text-sm">{order.payer.type} · {order.exam.specialty} · Modelo v{order.exam.template.version} · Mapeamento financeiro fictício {order.billing.version}</p>
      <ol className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">{Object.entries(LABELS).map(([k,label],i)=><li className={'rounded border p-2 text-sm '+(i<=order.events.length?'border-blue-300 bg-blue-50':'border-gray-200')} key={k}>{label}</li>)}</ol>
      {order.status==='executed' && <div className="space-y-3"><h3 className="font-semibold">Formulário dinâmico demonstrativo</h3>{order.exam.template.fields.map(f=><label className="block" key={f.id}>{f.label}<input className={fieldClass} type={f.type==='number'?'number':'text'} value={results[f.id]??''} onChange={e=>setResults(old=>({...old,[f.id]:f.type==='number'&&e.target.value!==''?Number(e.target.value):e.target.value}))}/></label>)}
        <p className="text-sm">{validateResults(order.exam.template,results).length} campo(s) pendente(s) ou inválido(s)</p></div>}
      {needsConfirm && <label className="flex items-center gap-2"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>{order.status==='scheduled'?'Amostra simulada aceita':order.status==='received'?'Controle simulado aprovado':'Revisão simulada sem pendência crítica'}</label>}
      {NEXT[order.status] ? <button className={buttonClass} onClick={advance} disabled={Boolean(needsConfirm&&!confirmed)}>Avançar para {LABELS[NEXT[order.status]]}</button> : <p className="rounded bg-amber-50 p-3 font-medium text-amber-900">Fim da simulação. Assinatura, liberação clínica, faturamento real e transmissão estão bloqueados.</p>}
      <h3 className="font-semibold">Rastreabilidade</h3>
      <ul className="space-y-1 text-sm">{order.events.map((e,i)=><li className="border-b py-2" key={i}>{LABELS[e.from]} → {LABELS[e.to]} · {e.at}</li>)}</ul>
    </section>}
  </div>
}
