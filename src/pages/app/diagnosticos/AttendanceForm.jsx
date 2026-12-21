import { useState } from 'react'
import { DEMO_PATIENTS, DEMO_REQUESTERS, ORIGINS, PRIORITIES, PAYMENT_LABELS, coverageDetails } from '../../../lib/diagnosticos/attendance.js'

const field='mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100'
const btn='rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-40'
const secondary='rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50'
const card='rounded-xl border border-slate-200 bg-white p-5 shadow-sm'
const labels={LIS:'Laboratório',RIS:'Imagem',PATOLOGIA:'Anatomia patológica',CARDIOLOGIA:'Cardiologia',METODOS_GRAFICOS:'Métodos gráficos',ENDOSCOPIA:'Endoscopia',ESPECIALIZADOS:'Especializados'}
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
export default function AttendanceForm({catalog,onRegister}) {
  const [patientRef,setPatientRef]=useState('')
  const [requesterRef,setRequesterRef]=useState('')
  const [origin,setOrigin]=useState('Ambulatório')
  const [priority,setPriority]=useState('Rotina')
  const [serviceDate,setServiceDate]=useState(today)
  const [identityConfirmed,setIdentityConfirmed]=useState(false)
  const [specialty,setSpecialty]=useState('')
  const [query,setQuery]=useState('')
  const [examId,setExamId]=useState('')
  const [payerType,setPayerType]=useState('PARTICULAR')
  const [documents,setDocuments]=useState('PENDENTE')
  const [cart,setCart]=useState([])
  const [notice,setNotice]=useState('')
  const patient=DEMO_PATIENTS.find(p=>p.id===patientRef)
  const requester=DEMO_REQUESTERS.find(p=>p.id===requesterRef)
  const filtered=catalog.filter(e=>(!specialty||e.specialty===specialty)&&e.name.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR')))
  const available=filtered.filter(e=>!cart.some(i=>i.examId===e.id))
  const selectedExam=available.find(e=>e.id===examId)
  const coverage=coverageDetails(payerType,patient)
  function add(){
    if(!selectedExam)return
    setCart(old=>[...old,{id:'item-'+selectedExam.id,examId:selectedExam.id,payerType,documents}])
    setExamId('');setDocuments('PENDENTE');setNotice('')
  }
  function submit(event){
    event.preventDefault()
    if(onRegister({patientRef,requesterRef,origin,priority,serviceDate,identityConfirmed,items:cart})){
      setPatientRef('');setRequesterRef('');setIdentityConfirmed(false);setCart([]);setNotice('Atendimento registrado na fila desta sessão.')
    }
  }
  return <form onSubmit={submit} className="space-y-4">
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-4">
        <section className={card}>
          <h2 className="text-base font-semibold text-slate-900">Identificação do paciente</h2>
          <p className="mt-1 text-xs text-slate-500">Selecione um cadastro fictício. Não informe dados reais.</p>
          <label className="mt-4 block text-sm font-medium">Paciente *<select required className={field} value={patientRef} onChange={e=>{setPatientRef(e.target.value);setIdentityConfirmed(false);setDocuments('PENDENTE');setCart(old=>old.map(i=>({...i,documents:'PENDENTE'})))}}><option value="">Selecione o paciente</option>{DEMO_PATIENTS.map(p=><option key={p.id} value={p.id}>{p.name} · {p.record}</option>)}</select></label>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">{[['Prontuário',patient?.record],['Nascimento',patient?.birth],['Documento',patient?.document]].map(([label,value])=><div className="rounded-lg bg-slate-50 p-3" key={label}><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-sm font-medium">{value??'—'}</p></div>)}</div>
          <label className="mt-4 flex items-center gap-2 text-sm"><input type="checkbox" required disabled={!patient} checked={identityConfirmed} onChange={e=>{setIdentityConfirmed(e.target.checked);if(!e.target.checked){setDocuments('PENDENTE');setCart(old=>old.map(i=>({...i,documents:'PENDENTE'})))}}}/> Identificação demonstrativa conferida *</label>
        </section>
        <section className={card}>
          <h2 className="text-base font-semibold">Dados do atendimento e solicitação</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">Unidade<input readOnly className={field+' bg-slate-50'} value="Unidade demonstrativa"/></label>
            <label className="text-sm font-medium">Data do atendimento *<input type="date" required className={field} value={serviceDate} onChange={e=>{setServiceDate(e.target.value);setDocuments('PENDENTE');setCart(old=>old.map(i=>({...i,documents:'PENDENTE'})))}}/></label>
            <label className="text-sm font-medium">Origem<select className={field} value={origin} onChange={e=>setOrigin(e.target.value)}>{ORIGINS.map(o=><option key={o}>{o}</option>)}</select></label>
            <label className="text-sm font-medium">Prioridade administrativa<select className={field} value={priority} onChange={e=>setPriority(e.target.value)}>{PRIORITIES.map(p=><option key={p}>{p}</option>)}</select></label>
            <label className="text-sm font-medium">Solicitante *<select required className={field} value={requesterRef} onChange={e=>{setRequesterRef(e.target.value);setDocuments('PENDENTE');setCart(old=>old.map(i=>({...i,documents:'PENDENTE'})))}}><option value="">Selecione o solicitante</option>{DEMO_REQUESTERS.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></label>
            <label className="text-sm font-medium">Registro profissional<input readOnly className={field+' bg-slate-50'} value={requester?.register??'—'}/></label>
          </div>
        </section>
        <section className={card}>
          <h2 className="text-base font-semibold">Exames solicitados e cobertura</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium">Setor<select className={field} value={specialty} onChange={e=>{setSpecialty(e.target.value);setExamId('')}}><option value="">Todos os setores</option>{Object.entries(labels).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
            <label className="text-sm font-medium">Buscar exame<input className={field} placeholder="Filtrar catálogo" value={query} onChange={e=>{setQuery(e.target.value);setExamId('')}}/></label>
          </div>
          <label className="mt-3 block text-sm font-medium">Exame<select className={field} value={examId} onChange={e=>setExamId(e.target.value)}><option value="">Selecione um exame</option>{available.map(e=><option key={e.id} value={e.id}>{e.name} · {labels[e.specialty]}</option>)}</select></label>
          <fieldset className="mt-4"><legend className="text-sm font-medium">Fonte pagadora por exame</legend><div className="mt-2 grid grid-cols-3 gap-2">{Object.entries(PAYMENT_LABELS).map(([id,label])=><label key={id} className={'flex cursor-pointer items-center justify-center gap-2 rounded-lg border px-2 py-3 text-sm '+(payerType===id?'border-blue-600 bg-blue-50 font-semibold text-blue-800':'border-slate-200')}><input type="radio" name="payer" value={id} checked={payerType===id} onChange={()=>{setPayerType(id);setDocuments('PENDENTE')}}/>{label}</label>)}</div></fieldset>
          <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm"><p className="font-medium">{coverage.label}</p><p className="mt-1 text-slate-600">{coverage.reference}</p><p className="mt-1 text-xs text-slate-500">{payerType==='CONVENIO'?'Guia e senha: nenhuma autorização real solicitada.':payerType==='SUS'?'CNS e regulação: sem consulta oficial ou envio.':'Sem recebimento, caixa ou nota fiscal.'}</p></div>
          <label className="mt-3 block text-sm font-medium">Conferência de documentos<select className={field} value={documents} onChange={e=>setDocuments(e.target.value)}><option value="PENDENTE">Pendente</option><option value="CONFERIDO_DEMO" disabled={!identityConfirmed||!requester}>Conferido na simulação</option></select></label>
          <button type="button" className={btn+' mt-4'} disabled={!selectedExam} onClick={add}>+ Adicionar exame</button>
          {cart.length>0&&<div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b bg-slate-50 text-xs text-slate-600"><tr><th className="p-3">Exame</th><th className="p-3">Pagador</th><th className="p-3">Documentos</th><th className="p-3"><span className="sr-only">Ação</span></th></tr></thead><tbody>{cart.map(i=><tr className="border-b" key={i.id}><td className="p-3 font-medium">{catalog.find(e=>e.id===i.examId)?.name??i.examId}</td><td className="p-3">{PAYMENT_LABELS[i.payerType]}</td><td className="p-3">{i.documents==='PENDENTE'?'Pendente':'Conferido (demo)'}</td><td className="p-3"><button type="button" className="text-red-700 hover:underline" onClick={()=>setCart(old=>old.filter(x=>x.id!==i.id))}>Remover</button></td></tr>)}</tbody></table></div>}
        </section>
      </div>
      <aside className="space-y-4">
        <section className={card+' xl:sticky xl:top-4'}><h2 className="font-semibold">Resumo do atendimento</h2><dl className="mt-4 space-y-4 text-sm"><div><dt className="text-xs text-slate-500">Paciente</dt><dd className="font-medium">{patient?.name??'Não selecionado'}</dd></div><div><dt className="text-xs text-slate-500">Solicitante</dt><dd>{requester?.name??'Não selecionado'}</dd></div><div><dt className="text-xs text-slate-500">Origem e prioridade</dt><dd>{origin} · {priority}</dd></div></dl><div className="my-4 border-t border-slate-200"/><div className="flex items-center justify-between"><span className="text-sm">Exames</span><strong className="text-2xl">{cart.length}</strong></div><div className="mt-3 space-y-2">{Object.entries(PAYMENT_LABELS).map(([id,label])=><div className="flex justify-between text-sm" key={id}><span>{label}</span><span>{cart.filter(i=>i.payerType===id).length}</span></div>)}</div><p className="mt-4 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">Apenas dados sintéticos. Pendências documentais não significam autorização de cobrança ou execução clínica.</p><button type="submit" className={btn+' mt-4 w-full'} disabled={!identityConfirmed||!requester||!serviceDate||!cart.length}>Registrar atendimento</button><button type="button" className={secondary+' mt-2 w-full'} onClick={()=>{setCart([]);setPatientRef('');setRequesterRef('');setIdentityConfirmed(false);setOrigin('Ambulatório');setPriority('Rotina');setServiceDate(today());setDocuments('PENDENTE');setNotice('')}}>Limpar formulário</button>{notice&&<p role="status" className="mt-2 text-sm text-emerald-700">{notice}</p>}</section>
      </aside>
    </div>
  </form>
}
