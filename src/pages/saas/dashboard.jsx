import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { RefreshCw } from 'lucide-react'
import { LimitesIcon as Activity, EmpresasIcon as Building2, AssinaturasIcon as CreditCard, LimitesIcon as Gauge, BillingIcon as ServerCog, ReceitaSaasIcon as TrendingUp, PerfilIcon as UserRound, FinanceiroClinicoIcon as Wallet, DashboardSaasIcon } from '../../components/layout/MedSyncCoreIcons'
import { supabase } from '../../lib/supabase/client'

const money = (value) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(value || 0))
const activeSubscription = (status) => ['ativa', 'active', 'trial', 'trialing', 'vencendo', 'past_due'].includes(String(status || '').toLowerCase())
const paidStatus = (status) => ['pago', 'paid', 'received', 'confirmed', 'recebido'].includes(String(status || '').toLowerCase())

export default function DashboardSaaS() {
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState({ tenants: [], subscriptions: [], invoices: [], payments: [], plans: [], leads: [] })

  const load = async () => {
    setLoading(true)
    try {
      const [tenants, subscriptions, invoices, payments, plans, leads] = await Promise.all([
        supabase.from('tenants').select('id,nome,status,plano,billing_enforcement_enabled,created_at').order('created_at', { ascending: false }),
        supabase.from('assinaturas').select('id,tenant_id,plan_id,plano,valor,status,provider,provider_status,created_at').order('created_at', { ascending: false }),
        supabase.from('faturas').select('id,tenant_id,valor,status,data_vencimento,data_pagamento,created_at'),
        supabase.from('pagamentos').select('id,tenant_id,valor,status,data_pagamento,provider'),
        supabase.from('planos_config').select('id,slug,nome,preco_mensal,preco_anual,pricing_status,checkout_enabled,ativo').order('ordem'),
        supabase.from('saas_leads').select('id,status,created_at').order('created_at', { ascending: false }).limit(200),
      ])
      for (const result of [tenants, subscriptions, invoices, payments, plans, leads]) if (result.error) throw result.error
      setData({
        tenants: tenants.data || [], subscriptions: subscriptions.data || [], invoices: invoices.data || [],
        payments: payments.data || [], plans: plans.data || [], leads: leads.data || [],
      })
    } catch (error) {
      console.error(error)
      toast.error('Não foi possível carregar o dashboard SaaS.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  const metrics = useMemo(() => {
    const activeTenants = data.tenants.filter((item) => String(item.status || 'ativo').toLowerCase() === 'ativo')
    const activeSubs = data.subscriptions.filter((item) => activeSubscription(item.status))
    const mrr = activeSubs.reduce((sum, item) => sum + Number(item.valor || 0), 0)
    const received = data.payments.filter((item) => paidStatus(item.status)).reduce((sum, item) => sum + Number(item.valor || 0), 0)
    const openInvoices = data.invoices.filter((item) => !paidStatus(item.status)).reduce((sum, item) => sum + Number(item.valor || 0), 0)
    return {
      tenants: data.tenants.length,
      activeTenants: activeTenants.length,
      subscriptions: activeSubs.length,
      mrr,
      received,
      openInvoices,
      leads: data.leads.length,
      qualifiedLeads: data.leads.filter((item) => ['qualificado', 'proposta'].includes(item.status)).length,
      publishedPlans: data.plans.filter((item) => item.pricing_status === 'published').length,
      checkoutPlans: data.plans.filter((item) => item.checkout_enabled).length,
    }
  }, [data])

  const planCounts = useMemo(() => {
    const counts = new Map()
    data.tenants.forEach((tenant) => counts.set(String(tenant.plano || 'trial').toLowerCase(), (counts.get(String(tenant.plano || 'trial').toLowerCase()) || 0) + 1))
    return data.plans.map((plan) => ({ ...plan, count: counts.get(String(plan.slug || '').toLowerCase()) || 0 }))
  }, [data.tenants, data.plans])

  if (loading) return <div className="p-8 text-sm text-gray-500">Carregando dashboard SaaS...</div>

  const cards = [
    { label: 'Clientes', value: metrics.tenants, detail: `${metrics.activeTenants} ativos`, icon: Building2, tone: 'text-blue-600 bg-blue-50' },
    { label: 'Assinaturas efetivas', value: metrics.subscriptions, detail: 'status ativo/trial/past due', icon: CreditCard, tone: 'text-violet-600 bg-violet-50' },
    { label: 'MRR cadastrado', value: money(metrics.mrr), detail: 'valor real das assinaturas', icon: TrendingUp, tone: 'text-emerald-600 bg-emerald-50' },
    { label: 'Recebimentos', value: money(metrics.received), detail: 'pagamentos registrados', icon: Wallet, tone: 'text-teal-600 bg-teal-50' },
    { label: 'Faturas em aberto', value: money(metrics.openInvoices), detail: 'sem status de liquidação', icon: Activity, tone: 'text-amber-600 bg-amber-50' },
    { label: 'Leads', value: metrics.leads, detail: `${metrics.qualifiedLeads} qualificados/proposta`, icon: UserRound, tone: 'text-fuchsia-600 bg-fuchsia-50' },
  ]

  return (
    <div className="p-4 md:p-8 space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-700 p-6 text-white shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div><div className="mb-2 flex items-center gap-2 text-sm text-blue-100"><Gauge className="h-5 w-5" /> Operação SaaS</div><h1 className="text-2xl font-bold md:text-3xl flex items-center gap-2"><DashboardSaasIcon className="h-7 w-7 shrink-0"/>Dashboard da Plataforma</h1><p className="mt-1 text-sm text-blue-100">Somente dados reais do Supabase; sem projeções ou clientes simulados.</p></div>
          <button onClick={load} className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/15 px-4 py-2 text-sm font-medium hover:bg-white/20"><RefreshCw className="h-4 w-4" /> Atualizar</button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(({ label, value, detail, icon: Icon, tone }) => <div key={label} className="rounded-2xl border bg-white p-5 shadow-sm"><div className={`mb-4 inline-flex rounded-xl p-2.5 ${tone}`}><Icon className="h-5 w-5" /></div><p className="text-2xl font-bold text-gray-900">{value}</p><p className="text-sm font-medium text-gray-700">{label}</p><p className="mt-1 text-xs text-gray-400">{detail}</p></div>)}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <section className="rounded-2xl border bg-white shadow-sm">
          <div className="border-b px-5 py-4"><h2 className="font-semibold">Distribuição atual de clientes</h2><p className="text-xs text-gray-500">O plano legado continua sendo exibido enquanto billing enforcement estiver em transição.</p></div>
          <div className="divide-y">
            {planCounts.map((plan) => <div key={plan.id} className="flex items-center justify-between gap-4 px-5 py-4"><div><p className="font-medium text-gray-900">{plan.nome}</p><p className="text-xs text-gray-500">{plan.pricing_status || 'draft'} · checkout {plan.checkout_enabled ? 'habilitado' : 'desligado'}</p></div><div className="text-right"><p className="text-xl font-bold">{plan.count}</p><p className="text-xs text-gray-400">clientes</p></div></div>)}
            {!planCounts.length && <div className="p-8 text-center text-sm text-gray-500">Nenhum plano configurado.</div>}
          </div>
        </section>

        <section className="rounded-2xl border bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-gray-900">Prontidão comercial</h2>
          <div className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between rounded-xl bg-gray-50 p-3"><span>Planos publicados</span><strong>{metrics.publishedPlans}</strong></div>
            <div className="flex justify-between rounded-xl bg-gray-50 p-3"><span>Checkout habilitado</span><strong>{metrics.checkoutPlans}</strong></div>
            <div className="flex justify-between rounded-xl bg-gray-50 p-3"><span>Leads qualificados/proposta</span><strong>{metrics.qualifiedLeads}</strong></div>
          </div>
          <div className="mt-5 grid gap-2">
            <Link to="/saas/funcionalidades" className="rounded-xl bg-gray-900 px-4 py-2.5 text-center text-sm font-medium text-white">Revisar funcionalidades</Link>
            <Link to="/saas/billing" className="rounded-xl border px-4 py-2.5 text-center text-sm font-medium text-gray-700">Abrir operação de billing</Link>
            <Link to="/saas/leads" className="rounded-xl border px-4 py-2.5 text-center text-sm font-medium text-gray-700">Abrir funil comercial</Link>
          </div>
          <div className="mt-5 flex items-start gap-2 rounded-xl bg-blue-50 p-3 text-xs text-blue-700"><ServerCog className="mt-0.5 h-4 w-4 shrink-0" /> Publicar plano e habilitar checkout são ações separadas. A infraestrutura não gera cobrança apenas por esta tela existir.</div>
        </section>
      </div>
    </div>
  )
}
