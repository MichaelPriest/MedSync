import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AjudaIcon, DocumentoClinicoIcon } from '../layout/MedSyncCoreIcons'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import { useAuth } from '../../contexts/AuthContext'

const managerInput = 'w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900'
const managerBtn = 'rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50'
const managerCard = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm'
const date = value => value ? value.slice(0,10).split('-').reverse().join('/') : '—'
const types = ['Plano','Cancelamento','Cobrança','Acessos','Suporte']
const states = ['Aberta','Em análise','Concluída','Recusada']

export function Requests({ manager = false }) {
  const input = manager ? managerInput : "w-full rounded-xl border border-gray-200 bg-white p-3 text-sm text-gray-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-100"
  const btn = manager ? managerBtn : "rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:from-sky-700 hover:to-indigo-700 disabled:opacity-50"
  const card = manager ? managerCard : "rounded-2xl border border-gray-100 bg-white p-5 shadow-sm"
  const { tenantAtual } = useTenant()
  const { profile, isPlatformAdmin } = useAuth()
  const [filter, setFilter] = useState(manager ? 'Pendentes' : 'Todas')
  const [page, setPage] = useState(0)
  const [rows, setRows] = useState([])
  const [reload, setReload] = useState(0)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')
  const [failure, setFailure] = useState('')
  const allowed = manager ? isPlatformAdmin : profile?.role === 'admin_grupo'
  const tenant = tenantAtual?.id
  useEffect(() => {
    if (!allowed || !tenant) return
    let live = true
    setLoading(true)
    setFailure('')
    let query = supabase.from('saas_solicitacoes').select(manager ? '*, tenants(nome)' : '*')
    if (!manager) query = query.eq('tenant_id', tenant)
    if (filter === 'Pendentes') query = query.in('status', states.slice(0,2))
    else if (filter !== 'Todas') query = query.eq('status', filter)
    query.order('criado_em', {ascending:false}).range(page*10,page*10+10).then(({data,error}) => {
      if (!live) return
      if (error) setFailure('Não foi possível carregar as solicitações.')
      setRows(data || [])
      setLoading(false)
    })
    return () => { live = false }
  }, [tenant, allowed, manager, filter, reload, page])

  async function submit(event,row) {
    event.preventDefault()
    const form = event.currentTarget
    const values = Object.fromEntries(new FormData(form))
    setBusy(true)
    setNotice('')
    try {
      const result = manager
        ? await supabase.rpc('saas_responder_solicitacao', {p_id:row.id,p_estado:values.estado,p_resposta:values.texto.trim(),p_versao:row.atualizado_em})
        : await supabase.from('saas_solicitacoes').insert({tipo:values.tipo,descricao:values.texto.trim()})
      if (result.error) throw result.error
      form.reset()
      setNotice(manager ? 'Resposta registrada.' : 'Solicitação registrada. Acompanhe a resposta abaixo.')
      if (!manager) setFilter('Todas')
      setPage(0)
      setReload(x => x+1)
    } catch { setNotice('Não foi possível salvar. Confira o texto e atualize a lista antes de tentar novamente.') }
    finally { setBusy(false) }
  }

  if (!allowed) return null
  return (
    <section className={manager ? 'mx-auto max-w-5xl space-y-5 p-5' : 'space-y-6 py-2'}>
      {manager ? <h2 className="text-2xl font-bold">Atendimento às empresas</h2> : <div className="flex items-center gap-4 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-700 p-6 text-white shadow-sm">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/15"><AjudaIcon className="h-7 w-7" /></span>
        <div><h1 className="text-2xl font-bold">Atendimento</h1>
        <p className="mt-1 text-sm text-blue-100">Registre e acompanhe as solicitações da sua empresa.</p></div>
      </div>}
      {!manager && <form className={card + ' space-y-4 sm:p-6'} onSubmit={e => submit(e)}>
        <div className="flex items-center gap-3 border-b border-gray-100 pb-4"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-700"><DocumentoClinicoIcon className="h-5 w-5" /></span><div><h2 className="font-semibold text-gray-900">Nova solicitação</h2><p className="mt-1 text-sm text-gray-500">Escolha o assunto e descreva o que precisa.</p></div></div>
        <label className="block text-sm font-medium text-slate-700">Assunto<select className={input + " mt-2"} name="tipo">{types.map(t => <option key={t}>{t}</option>)}</select></label>
        <label className="block text-sm font-medium text-slate-700">Descrição<textarea name="texto" required minLength={8} maxLength={1500} rows={4} className={input + " mt-2 resize-y"} placeholder="Informe o produto e a alteração desejada. Não inclua dados de pacientes ou senhas." /></label>
        <p className="text-sm text-slate-600">O envio abre um atendimento. Alterações de plano e cancelamentos dependem da análise da equipe.</p>
        <div className="flex justify-end"><button className={btn} disabled={busy}>Registrar solicitação</button></div>
      </form>}
      {manager && <div className="flex flex-wrap gap-4 text-sm font-semibold text-blue-700">{[['/assinaturas','Gerenciar assinaturas'],['/saas/vinculos','Vínculos'],['/saas/uso','Consumo'],['/faturamento','Faturamento']].map(([url,label])=><Link key={url} to={url}>{label}</Link>)}</div>}
      {!manager && <h2 className="text-lg font-semibold text-slate-900">Histórico de solicitações</h2>}
      <div className={manager ? "flex gap-3" : card + " flex flex-wrap items-center gap-3"}>
        <select aria-label="Filtrar solicitações" className={manager ? input : input + " sm:max-w-xs"} value={filter} onChange={e=>{setFilter(e.target.value);setPage(0)}}>
          {['Todas','Pendentes',...states].map(t => <option key={t}>{t}</option>)}
        </select>
        <button className={btn} disabled={loading || busy} onClick={()=>setReload(n=>n+1)}>Atualizar</button>
      </div>
      <p role="status" className={notice && !manager ? 'rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900' : ''}>{notice}</p>
      {loading ? <p>Carregando…</p> : failure ? <p role="alert">{failure}</p> : !rows.length ? <p className={manager ? '' : card + ' py-10 text-center text-sm text-slate-500'}>Nenhuma solicitação neste filtro.</p> :
        rows.slice(0,10).map(row=><article key={row.id + row.atualizado_em} className={card + ' space-y-3'}>
          <div className="flex flex-wrap justify-between gap-2"><strong>{manager && (row.tenants?.nome || row.tenant_id) + ' · '}{row.tipo}</strong><span className="rounded-lg bg-sky-50 px-3 py-1 text-sm text-sky-900">{row.status}</span></div>
          <p className="text-xs text-slate-500">{date(row.criado_em)} · Protocolo {row.id.slice(0,8)}</p>
          <p className="whitespace-pre-wrap break-words">{row.descricao}</p>
          {row.resposta && <p className="whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-3"><strong>Resposta em {date(row.atualizado_em)} </strong>{row.resposta}</p>}
          {manager && states.slice(0,2).includes(row.status) && <form className="space-y-3" onSubmit={e=>submit(e,row)}>
            <select name="estado" aria-label="Nova situação" className={input}>{states.slice(1).map(t=><option key={t}>{t}</option>)}</select>
            <textarea name="texto" aria-label="Resposta à empresa" required minLength={3} maxLength={1500} className={input} placeholder="Resposta visível para a empresa" />
            <p className="text-xs text-slate-600">Registre a decisão após executar a alteração no módulo correspondente. A resposta atual substitui a anterior.</p>
            <button className={btn} disabled={busy}>Salvar resposta</button>
          </form>}
        </article>)}
      <div className={manager ? 'flex justify-between' : card + ' flex items-center justify-between text-sm font-medium text-slate-700'}><button disabled={!page || loading} className="disabled:opacity-40" onClick={()=>setPage(p=>p-1)}>Anterior</button><span>{page+1}</span><button disabled={rows.length<=10 || loading} className="disabled:opacity-40" onClick={()=>setPage(p=>p+1)}>Próxima</button></div>
    </section>
  )
}

