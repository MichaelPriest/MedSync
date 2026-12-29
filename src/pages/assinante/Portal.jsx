import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import { useAuth } from '../../contexts/AuthContext'


const btn = 'rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50'
const card = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm'
const money = row => row.valor == null ? '—' : Number(row.valor).toLocaleString('pt-BR', { style: 'currency', currency: /^[A-Z]{3}$/.test(row.moeda) ? row.moeda : 'BRL' })
const date = value => value ? value.slice(0,10).split('-').reverse().join('/') : '—'



export default function SubscriberPortal({ section = "overview" }) {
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
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 p-6 text-white">
      <div><p className="text-sm text-cyan-200">{tenantAtual?.nome}</p>
      <h1 className="mt-2 text-2xl font-bold">{{overview:'Visão geral',subscriptions:'Assinaturas',invoices:'Faturas',payments:'Pagamentos'}[section]}</h1></div>
      <button className="text-sm underline" onClick={()=>refresh(x=>x+1)}>Atualizar dados</button>
    </div>
    {!results ? <p>Consultando assinatura…</p> : <>
      {section === 'overview' && <div className="grid gap-3 sm:grid-cols-3">{['Produtos','Usuários ativos','Unidades'].map((name,i)=><div className={card} key={name}>
        <p className="text-sm text-slate-600">{name}</p>
        <strong>{results[i+3].error ? 'Indisponível' : i ? results[i+3].count : results[3].data.map(p=>p.product_key+' · '+p.status).join(', ') || 'Sem registros'}</strong>
      </div>)}</div>}
      {['Assinaturas','Faturas recentes','Pagamentos recentes'].map((title,i)=>(section === 'overview' || ['subscriptions','invoices','payments'][i] === section) && <section className={card} key={title}>
        <h2 className="mb-3 text-lg font-bold">{title}</h2>
        {results[i].error ? <p role="alert">Consulta indisponível.</p> : !results[i].data.length ? <p>Sem registros.</p> :
          <div className="max-h-80 overflow-auto">{results[i].data.map(row=><div key={row.id} className="flex flex-wrap items-center justify-between gap-3 border-t py-3 text-sm">
            <div><strong>{i===0 ? [row.produto_key,row.plano,row.ciclo].filter(Boolean).join(' · ') : i===1 ? row.descricao || 'Fatura' : row.metodo_pagamento || 'Pagamento'}</strong>
              <p className="text-slate-600">{i===0 ? 'Próximo ciclo ' + date(row.proximo_ciclo || row.current_period_end) : i===1 ? 'Vencimento ' + date(row.data_vencimento) : 'Pagamento ' + date(row.data_pagamento)}</p></div>
            <span>{row.status}</span><strong>{money(row)}</strong>
          </div>)}</div>}
      </section>)}
    </>}
    {section === 'overview' && <div className={card}>
      <h2 className="font-bold">Atendimento da sua empresa</h2>
      <p className="my-2 text-sm text-slate-600">Solicite alterações no plano, tire dúvidas sobre cobrança ou acompanhe uma solicitação.</p>
      <Link className={btn + ' inline-flex'} to="/assinante/solicitacoes">Acessar atendimento</Link>
    </div>}
  </div>
}
