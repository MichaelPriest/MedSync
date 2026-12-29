import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import { useAuth } from '../../contexts/AuthContext'

const input = 'w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900'
const btn = 'rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50'
const card = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm'
const money = row => row.valor == null ? '—' : Number(row.valor).toLocaleString('pt-BR', { style: 'currency', currency: /^[A-Z]{3}$/.test(row.moeda) ? row.moeda : 'BRL' })
const date = value => value ? value.slice(0,10).split('-').reverse().join('/') : '—'
const types = ['Plano','Cancelamento','Cobrança','Acessos','Suporte']
const states = ['Aberta','Em análise','Concluída','Recusada']

export function Requests({ manager = false }) {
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
    <section className={manager ? 'mx-auto max-w-5xl space-y-5 p-5' : 'space-y-4'}>
      <h2 className="text-2xl font-bold">{manager ? 'Atendimento às empresas' : 'Solicitações da empresa'}</h2>
      {!manager && <form className={card + ' space-y-3'} onSubmit={e => submit(e)}>
        <label className="block">Assunto<select className={input} name="tipo">{types.map(t => <option key={t}>{t}</option>)}</select></label>
        <label className="block">Descrição<textarea name="texto" required minLength={8} maxLength={1500} className={input} placeholder="Informe o produto e a alteração desejada. Não inclua dados de pacientes ou senhas." /></label>
        <p className="text-sm text-slate-600">O envio abre um atendimento. Alterações de plano e cancelamentos dependem da análise da equipe.</p>
        <button className={btn} disabled={busy}>Registrar solicitação</button>
      </form>}
      {manager && <div className="flex flex-wrap gap-4 text-sm font-semibold text-blue-700">{[['/assinaturas','Gerenciar assinaturas'],['/saas/vinculos','Vínculos'],['/saas/uso','Consumo'],['/faturamento','Faturamento']].map(([url,label])=><Link key={url} to={url}>{label}</Link>)}</div>}
      <div className="flex gap-3">
        <select aria-label="Filtrar solicitações" className={input} value={filter} onChange={e=>{setFilter(e.target.value);setPage(0)}}>
          {['Todas','Pendentes',...states].map(t => <option key={t}>{t}</option>)}
        </select>
        <button className={btn} disabled={loading || busy} onClick={()=>setReload(n=>n+1)}>Atualizar</button>
      </div>
      <p role="status">{notice}</p>
      {loading ? <p>Carregando…</p> : failure ? <p role="alert">{failure}</p> : !rows.length ? <p>Nenhuma solicitação neste filtro.</p> :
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
      <div className="flex justify-between"><button disabled={!page || loading} className="disabled:opacity-40" onClick={()=>setPage(p=>p-1)}>Anterior</button><span>{page+1}</span><button disabled={rows.length<=10 || loading} className="disabled:opacity-40" onClick={()=>setPage(p=>p+1)}>Próxima</button></div>
    </section>
  )
}

export default function SubscriberPortal() {
  const { tenantAtual } = useTenant()
  const { profile } = useAuth()
  const [info,setInfo] = useState(null)
  const [revision,refresh] = useState(0)
  const id = tenantAtual?.id
  const authorized = profile?.role === 'admin_grupo'
  useEffect(()=>{
    if (!id || !authorized) return
    let live = true
    setInfo(null)
    Promise.all([
      supabase.from('assinaturas').select('id,plano,produto_key,valor,moeda,ciclo,status,proximo_ciclo,current_period_end').eq('tenant_id',id).order('created_at',{ascending:false}),
      supabase.from('faturas').select('id,descricao,status,valor,moeda,data_vencimento,data_pagamento').eq('tenant_id',id).order('created_at',{ascending:false}).limit(50),
      supabase.from('pagamentos').select('id,status,valor,moeda,data_pagamento,metodo_pagamento').eq('tenant_id',id).order('created_at',{ascending:false}).limit(50),
      supabase.from('tenant_produtos').select('product_key,status').eq('tenant_id',id),
      supabase.from('profiles').select('id',{count:'exact',head:true}).eq('tenant_id',id).eq('status','ativo'),
      supabase.from('unidades').select('id',{count:'exact',head:true}).eq('tenant_id',id)
    ]).then(results=>{if(live)setInfo({id,results})})
    return ()=>{live=false}
  },[id,authorized,revision])
  if(!authorized) return <p className="p-6">A gestão da assinatura está disponível para o administrador da empresa.</p>
  const results = info?.id === id ? info.results : null
  return <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-7">
    <div className="rounded-2xl bg-slate-900 p-6 text-white">
      <p className="text-sm text-cyan-200">Portal do assinante</p>
      <h1 className="my-2 text-2xl font-bold">{tenantAtual?.nome}</h1>
      <button className="text-sm underline" onClick={()=>refresh(x=>x+1)}>Atualizar dados</button>
    </div>
    {!results ? <p>Consultando assinatura…</p> : <>
      <div className="grid gap-3 sm:grid-cols-3">{['Produtos','Usuários ativos','Unidades'].map((name,i)=><div className={card} key={name}>
        <p className="text-sm text-slate-600">{name}</p>
        <strong>{results[i+3].error ? 'Indisponível' : i ? results[i+3].count : results[3].data.map(p=>p.product_key+' · '+p.status).join(', ') || 'Sem registros'}</strong>
      </div>)}</div>
      {['Assinaturas','Faturas recentes','Pagamentos recentes'].map((title,i)=><section className={card} key={title}>
        <h2 className="mb-3 text-lg font-bold">{title}</h2>
        {results[i].error ? <p role="alert">Consulta indisponível.</p> : !results[i].data.length ? <p>Sem registros.</p> :
          <div className="max-h-80 overflow-auto">{results[i].data.map(row=><div key={row.id} className="flex flex-wrap items-center justify-between gap-3 border-t py-3 text-sm">
            <div><strong>{i===0 ? [row.produto_key,row.plano,row.ciclo].filter(Boolean).join(' · ') : i===1 ? row.descricao || 'Fatura' : row.metodo_pagamento || 'Pagamento'}</strong>
              <p className="text-slate-600">{i===0 ? 'Próximo ciclo ' + date(row.proximo_ciclo || row.current_period_end) : i===1 ? 'Vencimento ' + date(row.data_vencimento) : 'Pagamento ' + date(row.data_pagamento)}</p></div>
            <span>{row.status}</span><strong>{money(row)}</strong>
          </div>)}</div>}
      </section>)}
    </>}
    <Requests key={id} />
  </div>
}
