import { useEffect, useState } from 'react'
import { ArrowRight, RefreshCw } from 'lucide-react'
import { UnidadeClinicaIcon as Building2, AssinaturasIcon as CreditCard, NotaFiscalIcon as FileText, FuncionalidadesIcon as Layers, AjudaIcon as MessageSquare, AdministradoresIcon as Users, FinanceiroClinicoIcon as Wallet, DashboardGeralIcon } from '../../components/layout/MedSyncCoreIcons'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import { useAuth } from '../../contexts/AuthContext'


const card = 'rounded-2xl border border-gray-100 bg-white shadow-sm'
const money = row => row.valor == null ? '—' : Number(row.valor).toLocaleString('pt-BR', { style: 'currency', currency: /^[A-Z]{3}$/.test(row.moeda) ? row.moeda : 'BRL' })
const date = value => value ? value.slice(0,10).split('-').reverse().join('/') : '—'




const productName = value => ({clinica:'Clínica',conciliacao:'Conciliação'})[value] || value || 'Produto'
const sections = [
  { key:'subscriptions', title:'Assinaturas', description:'Planos e ciclos de cobrança', path:'/assinante/assinaturas', icon:CreditCard },
  { key:'invoices', title:'Faturas', description:'Últimas faturas registradas', path:'/assinante/faturas', icon:FileText },
  { key:'payments', title:'Pagamentos', description:'Últimos pagamentos registrados', path:'/assinante/pagamentos', icon:Wallet }
]
function Status({ value }) {
  const normalized = String(value || '').toLowerCase()
  const tone = ['ativa','ativo','active','paga','pago','paid','received','confirmed','recebido','concluída'].includes(normalized) ? 'bg-emerald-50 text-emerald-800 ring-emerald-200' :
    ['pendente','pending','past_due','vencendo','vencida','vencido','overdue','aberta','trial','trialing'].includes(normalized) ? 'bg-amber-50 text-amber-800 ring-amber-200' :
    ['cancelada','cancelado','canceled','recusada','inativo'].includes(normalized) ? 'bg-rose-50 text-rose-800 ring-rose-200' : 'bg-gray-100 text-gray-700 ring-gray-200'
  return <span className={'inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset capitalize ' + tone}>{value?.replaceAll('_',' ') || '—'}</span>
}
function Records({ item, result, index, overview }) {
  const Icon = item.icon
  const rows = result.data || []
  return <section className={card}>
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-5">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-700"><Icon className="h-5 w-5" aria-hidden="true" /></span>
        <div><h2 className="font-semibold text-gray-900">{overview && index > 0 ? item.title + " recentes" : item.title}</h2><p className="text-xs text-gray-500">{item.description}</p></div>
      </div>
      {overview && <Link className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 hover:underline" to={item.path}>Ver todos <ArrowRight className="h-4 w-4" /></Link>}
    </div>
    {result.error ? <p className="p-6 text-sm text-rose-700" role="alert">Consulta indisponível. Atualize os dados para tentar novamente.</p> :
      !rows.length ? <div className="flex flex-col items-center gap-2 px-5 py-10 text-center"><Icon className="h-7 w-7 text-gray-300" /><p className="text-sm font-medium text-gray-700">Nenhum registro encontrado</p><p className="text-xs text-gray-500">Os dados aparecem aqui quando estiverem disponíveis.</p></div> :
      <div className="overflow-x-auto">
        <table className="w-full min-w-[490px] text-left text-sm">
          <thead className="bg-gray-50 text-xs font-semibold text-gray-500"><tr>
            <th scope="col" className="px-5 py-3">{index === 0 ? 'Produto / Plano' : index === 1 ? 'Descrição' : 'Forma de pagamento'}</th>
            <th scope="col" className="px-4 py-3">{index === 0 ? 'Próximo ciclo' : index === 1 ? 'Vencimento' : 'Pagamento'}</th>
            <th scope="col" className="px-4 py-3">Situação</th><th scope="col" className="px-5 py-3 text-right">Valor</th>
          </tr></thead>
          <tbody className="divide-y divide-gray-100">{(overview ? rows.slice(0,4) : rows).map(row => <tr key={row.id} className="hover:bg-gray-50/70">
            <td className="px-5 py-4"><p className="font-medium text-gray-900">{index===0 ? [row.produto_key && productName(row.produto_key),row.plano].filter(Boolean).join(' · ') || 'Assinatura' : index===1 ? row.descricao || 'Fatura' : row.metodo_pagamento || 'Pagamento'}</p>
              {index===0 && row.ciclo && <p className="mt-1 text-xs text-gray-500 capitalize">{row.ciclo}</p>}
              {index===1 && row.data_pagamento && <p className="mt-1 text-xs text-gray-500">Pagamento {date(row.data_pagamento)}</p>}
            </td>
            <td className="whitespace-nowrap px-4 py-4 text-gray-600">{date(index===0 ? row.proximo_ciclo || row.current_period_end : index===1 ? row.data_vencimento : row.data_pagamento)}</td>
            <td className="px-4 py-4"><Status value={row.status} /></td>
            <td className="whitespace-nowrap px-5 py-4 text-right font-semibold tabular-nums">{money(row)}</td>
          </tr>)}</tbody>
        </table>
      </div>}
    {!overview && rows.length > 0 && <p className="border-t border-gray-100 px-5 py-3 text-xs text-gray-500">{rows.length} registro{rows.length === 1 ? '' : 's'}{index !== 0 ? ' · até 50 recentes' : ''}</p>}
  </section>
}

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
  const overview = section === 'overview'
  const title = overview ? 'Visão geral' : sections.find(item=>item.key===section)?.title || 'Visão geral'
  const metrics = results ? [
    {label:'Produtos vinculados', value:results[3].error ? '—' : (results[3].data || []).length, icon:Layers, tone:'bg-sky-100 text-sky-700', detail:results[3].error ? 'Indisponível' : 'Produtos da empresa'},
    {label:'Assinaturas registradas', value:results[0].error ? '—' : (results[0].data || []).length, icon:CreditCard, tone:'bg-indigo-100 text-indigo-700', detail:results[0].error ? 'Indisponível' : 'Planos e contratos'},
    {label:'Usuários ativos', value:results[4].error ? '—' : results[4].count ?? '—', icon:Users, tone:'bg-emerald-100 text-emerald-700', detail:results[4].error ? 'Indisponível' : 'Acessos cadastrados'},
    {label:'Unidades', value:results[5].error ? '—' : results[5].count ?? '—', icon:Building2, tone:'bg-amber-100 text-amber-700', detail:results[5].error ? 'Indisponível' : 'Unidades cadastradas'}
  ] : []
  const PageIcon = overview ? DashboardGeralIcon : sections.find(item=>item.key===section)?.icon || DashboardGeralIcon
  return <div className="space-y-6 p-4 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-700 p-6 text-white shadow-sm">
      <div className="flex items-center gap-4"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/15"><PageIcon className="h-7 w-7" /></span><div><h1 className="text-2xl font-bold">{title}</h1>
        <p className="mt-1 text-sm text-blue-100">{overview ? 'Acompanhe os produtos e a situação financeira da sua empresa.' : sections.find(item=>item.key===section)?.description}</p></div></div>
      <button type="button" onClick={()=>refresh(x=>x+1)} disabled={!results} className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20 disabled:opacity-50"><RefreshCw className={'h-4 w-4 '+(!results?'animate-spin':'')} /> Atualizar dados</button>
    </div>
    {!results ? <div role="status" className={card+' p-8 text-center text-sm text-gray-600'}>Consultando assinatura…</div> : <>
      {overview && <>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(({label,value,detail,tone,icon:Icon})=><div key={label} className={card+' p-4 sm:p-5'}>
          <span className={'mb-4 grid h-10 w-10 place-items-center rounded-xl ' + tone}><Icon className="h-5 w-5" /></span>
          <p className="text-xs font-medium text-gray-600 sm:text-sm">{label}</p><p className="my-1 text-3xl font-bold tabular-nums tracking-tight text-gray-900">{value}</p><p className="text-xs text-gray-500">{detail}</p>
        </div>)}</div>
        <div className="grid gap-4 lg:grid-cols-3">
          <section className={card+' p-5 lg:col-span-2'}>
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Produtos da empresa</h2><Link className="text-sm font-semibold text-blue-700 hover:underline" to="/assinante/assinaturas">Consultar assinaturas</Link></div>
            {results[3].error ? <p className="mt-4 text-sm text-rose-700">Produtos indisponíveis.</p> : !(results[3].data || []).length ? <p className="mt-4 text-sm text-gray-500">Nenhum produto registrado.</p> :
              <div className="mt-4 grid gap-3 sm:grid-cols-2">{results[3].data.map((product,i)=><div key={product.product_key || i} className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 bg-gray-50 p-3"><span className="font-semibold text-gray-800">{productName(product.product_key)}</span><Status value={product.status} /></div>)}</div>}
          </section>
          <section className="rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 p-5 text-white shadow-sm">
            <MessageSquare className="mb-3 h-6 w-6 text-sky-200" /><h2 className="font-semibold">Precisa de ajuda?</h2>
            <p className="my-2 text-sm text-sky-100">Acompanhe o atendimento da sua empresa ou envie uma solicitação.</p>
            <Link className="mt-2 inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-blue-800 hover:bg-sky-100" to="/assinante/solicitacoes">Acessar atendimento <ArrowRight className="h-4 w-4" /></Link>
          </section>
        </div>
      </>}
      {sections.map((item,i)=>(overview || item.key===section) && <Records key={item.key} item={item} result={results[i]} index={i} overview={overview} />)}
    </>}
  </div>
}
