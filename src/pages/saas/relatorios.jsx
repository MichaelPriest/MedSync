import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { RefreshCw } from 'lucide-react'
import { RelatoriosSaasIcon as BarChart3, EmpresasIcon as Building2, AssinaturasIcon as CreditCard, ReceitaSaasIcon as TrendingUp, PerfilIcon as UserRound, FinanceiroClinicoIcon as Wallet, RelatoriosSaasIcon } from '../../components/layout/MedSyncCoreIcons'
import { supabase } from '../../lib/supabase/client'

const money = (value) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(value || 0))
const paid = (status) => ['pago', 'paid', 'received', 'confirmed', 'recebido'].includes(String(status || '').toLowerCase())
const monthKey = (value) => {
  const date = value ? new Date(value) : null
  if (!date || Number.isNaN(date.getTime())) return null
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export default function RelatoriosSaaS() {
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState({ tenants: [], subscriptions: [], invoices: [], payments: [], leads: [], plans: [] })

  const load = async () => {
    setLoading(true)
    try {
      const results = await Promise.all([
        supabase.from('tenants').select('id,nome,status,plano,created_at'),
        supabase.from('assinaturas').select('id,tenant_id,plan_id,plano,valor,status,ciclo,created_at'),
        supabase.from('faturas').select('id,tenant_id,valor,status,data_vencimento,created_at'),
        supabase.from('pagamentos').select('id,tenant_id,valor,status,data_pagamento'),
        supabase.from('saas_leads').select('id,status,origem,plano_interesse,created_at'),
        supabase.from('planos_config').select('id,slug,nome,pricing_status').order('ordem'),
      ])
      results.forEach((result) => { if (result.error) throw result.error })
      setData({ tenants: results[0].data || [], subscriptions: results[1].data || [], invoices: results[2].data || [], payments: results[3].data || [], leads: results[4].data || [], plans: results[5].data || [] })
    } catch (error) {
      console.error(error)
      toast.error('Não foi possível carregar os relatórios SaaS.')
    } finally { setLoading(false) }
  }

  useEffect(() => { void load() }, [])

  const report = useMemo(() => {
    const tenantMap = new Map(data.tenants.map((item) => [item.id, item]))
    const planName = new Map(data.plans.map((item) => [item.slug, item.nome]))
    const planDistribution = new Map()
    data.tenants.forEach((tenant) => {
      const slug = String(tenant.plano || 'trial').toLowerCase()
      planDistribution.set(slug, (planDistribution.get(slug) || 0) + 1)
    })

    const months = new Map()
    const touch = (key) => {
      if (!months.has(key)) months.set(key, { key, newTenants: 0, leads: 0, invoiced: 0, received: 0 })
      return months.get(key)
    }
    data.tenants.forEach((item) => { const key = monthKey(item.created_at); if (key) touch(key).newTenants += 1 })
    data.leads.forEach((item) => { const key = monthKey(item.created_at); if (key) touch(key).leads += 1 })
    data.invoices.forEach((item) => { const key = monthKey(item.created_at || item.data_vencimento); if (key) touch(key).invoiced += Number(item.valor || 0) })
    data.payments.filter((item) => paid(item.status)).forEach((item) => { const key = monthKey(item.data_pagamento); if (key) touch(key).received += Number(item.valor || 0) })

    const received = data.payments.filter((item) => paid(item.status)).reduce((sum, item) => sum + Number(item.valor || 0), 0)
    const invoiced = data.invoices.reduce((sum, item) => sum + Number(item.valor || 0), 0)
    const activeSubs = data.subscriptions.filter((item) => ['ativa','active','trial','trialing','vencendo','past_due'].includes(String(item.status || '').toLowerCase()))
    const mrr = activeSubs.reduce((sum, item) => sum + Number(item.valor || 0), 0)
    const converted = data.leads.filter((item) => item.status === 'convertido').length

    return {
      tenantMap, planName, distribution: [...planDistribution.entries()].map(([slug, count]) => ({ slug, name: planName.get(slug) || slug, count })),
      months: [...months.values()].sort((a, b) => b.key.localeCompare(a.key)).slice(0, 12),
      totals: { tenants: data.tenants.length, activeSubs: activeSubs.length, leads: data.leads.length, converted, invoiced, received, mrr },
    }
  }, [data])

  if (loading) return <div className="p-8 text-sm text-gray-500">Carregando relatórios SaaS...</div>

  const conversion = report.totals.leads ? Math.round((report.totals.converted / report.totals.leads) * 100) : 0

  return (
    <div className="p-4 md:p-8 space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-sky-600 to-blue-700 p-6 text-white shadow-sm"><div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between"><div><div className="mb-2 flex items-center gap-2 text-sm text-sky-100"><BarChart3 className="h-5 w-5" /> Indicadores consolidados</div><h1 className="text-2xl font-bold md:text-3xl flex items-center gap-2"><RelatoriosSaasIcon className="h-7 w-7 shrink-0 text-blue-600 dark:text-blue-300"/>Relatórios SaaS</h1><p className="mt-1 text-sm text-sky-100">Indicadores calculados exclusivamente a partir de clientes, billing e leads persistidos.</p></div><button onClick={load} className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/15 px-4 py-2 text-sm"><RefreshCw className="h-4 w-4" /> Atualizar</button></div></div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <div className="rounded-2xl border bg-white p-5"><Building2 className="mb-3 h-5 w-5 text-blue-600" /><p className="text-2xl font-bold">{report.totals.tenants}</p><p className="text-xs text-gray-500">Clientes</p></div>
        <div className="rounded-2xl border bg-white p-5"><CreditCard className="mb-3 h-5 w-5 text-violet-600" /><p className="text-2xl font-bold">{report.totals.activeSubs}</p><p className="text-xs text-gray-500">Assinaturas efetivas</p></div>
        <div className="rounded-2xl border bg-white p-5"><TrendingUp className="mb-3 h-5 w-5 text-emerald-600" /><p className="text-2xl font-bold">{money(report.totals.mrr)}</p><p className="text-xs text-gray-500">Recorrência cadastrada</p></div>
        <div className="rounded-2xl border bg-white p-5"><Wallet className="mb-3 h-5 w-5 text-teal-600" /><p className="text-2xl font-bold">{money(report.totals.received)}</p><p className="text-xs text-gray-500">Recebido</p></div>
        <div className="rounded-2xl border bg-white p-5"><UserRound className="mb-3 h-5 w-5 text-fuchsia-600" /><p className="text-2xl font-bold">{report.totals.leads}</p><p className="text-xs text-gray-500">Leads</p></div>
        <div className="rounded-2xl border bg-white p-5"><p className="text-2xl font-bold">{conversion}%</p><p className="text-xs text-gray-500">Conversão lead → cliente</p></div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr]">
        <section className="overflow-hidden rounded-2xl border bg-white shadow-sm"><div className="border-b px-5 py-4"><h2 className="font-semibold">Histórico por mês</h2></div><div className="overflow-x-auto"><table className="min-w-[820px] w-full text-sm"><thead className="bg-gray-50 text-left text-xs uppercase text-gray-500"><tr><th className="px-4 py-3">Mês</th><th>Novos clientes</th><th>Leads</th><th>Faturado</th><th>Recebido</th></tr></thead><tbody className="divide-y">{report.months.map((item) => <tr key={item.key}><td className="px-4 py-3 font-medium">{item.key}</td><td>{item.newTenants}</td><td>{item.leads}</td><td>{money(item.invoiced)}</td><td>{money(item.received)}</td></tr>)}</tbody></table></div>{!report.months.length && <div className="p-8 text-center text-sm text-gray-500">Sem histórico suficiente.</div>}</section>

        <section className="rounded-2xl border bg-white shadow-sm"><div className="border-b px-5 py-4"><h2 className="font-semibold">Clientes por plano legado</h2><p className="text-xs text-gray-500">Até o enforcement ser ativado por tenant.</p></div><div className="divide-y">{report.distribution.map((item) => <div key={item.slug} className="flex items-center justify-between px-5 py-4"><div><p className="font-medium">{item.name}</p><p className="text-xs text-gray-400">{item.slug}</p></div><strong className="text-xl">{item.count}</strong></div>)}</div></section>
      </div>

      <div className="rounded-2xl border bg-gray-50 p-4 text-sm text-gray-600">Relatórios preditivos (CAC, LTV, churn projetado e crescimento futuro) não são exibidos enquanto não houver uma base histórica suficiente e metodologia definida. O painel evita estimativas fictícias.</div>
    </div>
  )
}
