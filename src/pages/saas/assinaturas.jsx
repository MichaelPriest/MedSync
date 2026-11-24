import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { AlertCircle, RefreshCw, Search } from 'lucide-react'
import { EmpresasIcon as Building2, AssinaturasIcon as CreditCard, BillingIcon as ServerCog, AssinaturasIcon } from '../../components/layout/MedSyncCoreIcons'
import { supabase } from '../../lib/supabase/client'
import { loadPlansCompat, loadProductsCompat } from '../../services/saasProductCompatibilityService'

const money = (value, currency = 'BRL') => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: currency || 'BRL' }).format(Number(value || 0))
const date = (value) => value ? new Date(value).toLocaleDateString('pt-BR') : '—'

export default function AdminAssinaturas() {
  const [loading, setLoading] = useState(true)
  const [subscriptions, setSubscriptions] = useState([])
  const [tenants, setTenants] = useState([])
  const [plans, setPlans] = useState([])
  const [products, setProducts] = useState([])
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('todos')
  const [product, setProduct] = useState('todos')

  const load = async () => {
    setLoading(true)
    try {
      const [subsResult, tenantsResult, plansResult, productsResult] = await Promise.all([
        supabase.from('assinaturas').select('*').order('created_at', { ascending: false }),
        supabase.from('tenants').select('id,nome,status,plano,billing_enforcement_enabled'),
        loadPlansCompat(),
        loadProductsCompat(),
      ])
      for (const result of [subsResult, tenantsResult]) if (result.error) throw result.error
      setSubscriptions((subsResult.data || []).map((item) => ({ ...item, produto_key: item.produto_key || 'conciliacao' })))
      setTenants(tenantsResult.data || [])
      setPlans(plansResult.plans || [])
      setProducts(productsResult.products || [])
    } catch (error) {
      console.error(error)
      toast.error('Não foi possível carregar as assinaturas.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  const tenantMap = useMemo(() => new Map(tenants.map((item) => [item.id, item])), [tenants])
  const planMap = useMemo(() => new Map(plans.map((item) => [item.id, item])), [plans])
  const statuses = useMemo(() => [...new Set(subscriptions.map((item) => item.status).filter(Boolean))], [subscriptions])

  const filtered = useMemo(() => subscriptions.filter((item) => {
    const tenant = tenantMap.get(item.tenant_id)
    const plan = planMap.get(item.plan_id)
    const haystack = `${tenant?.nome || ''} ${plan?.nome || item.plano || ''} ${item.provider || ''} ${item.provider_status || ''}`.toLowerCase()
    const productKey = item.produto_key || plan?.produto_key || 'conciliacao'
    return haystack.includes(search.toLowerCase())
      && (status === 'todos' || item.status === status)
      && (product === 'todos' || productKey === product)
  }), [subscriptions, tenantMap, planMap, search, status, product])

  const active = subscriptions.filter((item) => ['ativa', 'active', 'trial', 'trialing', 'vencendo', 'past_due'].includes(String(item.status || '').toLowerCase()))
  const mrr = active.filter((item) => String(item.ciclo || 'monthly').toLowerCase() !== 'yearly').reduce((sum, item) => sum + Number(item.valor || 0), 0)
  const annual = active.filter((item) => String(item.ciclo || '').toLowerCase() === 'yearly').reduce((sum, item) => sum + Number(item.valor || 0), 0)

  if (loading) return <div className="p-8 text-sm text-gray-500">Carregando assinaturas...</div>

  return (
    <div className="p-4 md:p-8 space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-700 p-6 text-white shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div><div className="mb-2 flex items-center gap-2 text-sm text-violet-100"><CreditCard className="h-5 w-5" /> Contratos e recorrência multi-produto</div><h1 className="text-2xl font-bold md:text-3xl flex items-center gap-2"><AssinaturasIcon className="h-7 w-7 shrink-0"/>Assinaturas</h1><p className="mt-1 text-sm text-violet-100">Um mesmo cliente pode manter assinaturas independentes de Clínica e Conciliação dentro do mesmo SaaS.</p></div>
          <div className="flex gap-2"><button onClick={load} className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2 text-sm font-medium"><RefreshCw className="h-4 w-4" /> Atualizar</button><Link to="/saas/billing" className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-violet-700"><ServerCog className="h-4 w-4" /> Operação de billing</Link></div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border bg-white p-5"><p className="text-2xl font-bold">{subscriptions.length}</p><p className="text-sm text-gray-500">Registros de assinatura</p></div>
        <div className="rounded-2xl border bg-white p-5"><p className="text-2xl font-bold text-emerald-600">{active.length}</p><p className="text-sm text-gray-500">Ativas / trial / past due</p></div>
        <div className="rounded-2xl border bg-white p-5"><p className="text-2xl font-bold">{money(mrr)}</p><p className="text-sm text-gray-500">Valor mensal cadastrado</p></div>
        <div className="rounded-2xl border bg-white p-5"><p className="text-2xl font-bold">{money(annual)}</p><p className="text-sm text-gray-500">Valor anual cadastrado</p></div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border bg-white p-4 sm:flex-row">
        <div className="relative flex-1"><Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar cliente, plano ou provider..." className="w-full rounded-xl border py-2 pl-9 pr-3 text-sm outline-none focus:border-violet-500" /></div>
        <select value={product} onChange={(event) => setProduct(event.target.value)} className="rounded-xl border px-3 py-2 text-sm"><option value="todos">Todos os produtos</option>{products.map((item) => <option key={item.product_key} value={item.product_key}>{item.nome}</option>)}</select>
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-xl border px-3 py-2 text-sm"><option value="todos">Todos os status</option>{statuses.map((item) => <option key={item} value={item}>{item}</option>)}</select>
      </div>

      <div className="overflow-hidden rounded-2xl border bg-white shadow-sm">
        <div className="overflow-x-auto"><table className="min-w-[1200px] w-full text-sm"><thead className="bg-gray-50 text-left text-xs uppercase text-gray-500"><tr><th className="px-4 py-3">Cliente</th><th>Produto</th><th>Plano</th><th>Status local</th><th>Provider</th><th>Ciclo</th><th>Valor</th><th>Período atual</th><th>Enforcement</th></tr></thead><tbody className="divide-y">{filtered.map((item) => {
          const tenant = tenantMap.get(item.tenant_id)
          const plan = planMap.get(item.plan_id)
          const productKey = item.produto_key || plan?.produto_key || 'conciliacao'
          const productName = products.find((entry) => entry.product_key === productKey)?.nome || productKey
          return <tr key={item.id}><td className="px-4 py-3"><p className="font-medium text-gray-900">{tenant?.nome || item.tenant_id}</p><p className="text-xs text-gray-400">{item.id}</p></td><td><span className={`rounded-full px-2 py-1 text-xs font-medium ${productKey === 'clinica' ? 'bg-sky-100 text-sky-700' : 'bg-violet-100 text-violet-700'}`}>{productName}</span></td><td><p>{plan?.nome || item.plano || '—'}</p><p className="text-xs text-gray-400">{plan?.pricing_status || 'legado'}</p></td><td><span className="rounded-full bg-gray-100 px-2 py-1 text-xs">{item.status || '—'}</span></td><td><p>{item.provider || 'manual/legado'}</p><p className="text-xs text-gray-400">{item.provider_status || '—'}</p></td><td>{item.ciclo || '—'}</td><td>{money(item.valor, item.moeda)}</td><td>{date(item.current_period_end || item.data_fim)}</td><td>{tenant?.billing_enforcement_enabled ? <span className="text-emerald-700">Ativo</span> : <span className="text-amber-700">Transição</span>}</td></tr>
        })}</tbody></table></div>
        {!filtered.length && <div className="p-10 text-center text-sm text-gray-500"><AlertCircle className="mx-auto mb-2 h-6 w-6 text-gray-300" />Nenhuma assinatura encontrada.</div>}
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800"><Building2 className="mt-0.5 h-5 w-5 shrink-0" /><p>Esta tela não altera diretamente assinaturas gerenciadas por gateway. O painel de Planos define a oferta; Billing monitora o provider; webhooks mantêm o estado financeiro sincronizado.</p></div>
    </div>
  )
}
