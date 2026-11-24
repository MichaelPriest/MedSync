import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import { FinanceiroClinicoIcon as Banknote, AgendaClinicaIcon as CalendarDays, AssinaturasIcon as CreditCard, BillingIcon as ServerCog, ReceitaSaasIcon as TrendingUp, FinanceiroClinicoIcon as Wallet, ReceitaSaasIcon } from '../../components/layout/MedSyncCoreIcons'
import { saasAdminService } from '../../services/saasAdminService'

const money = (value) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(value || 0))
const isPaid = (status) => ['pago', 'paid', 'received', 'confirmed', 'recebido'].includes(String(status || '').toLowerCase())
const monthKey = (value) => {
  const date = value ? new Date(value) : null
  if (!date || Number.isNaN(date.getTime())) return null
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export default function AdminFaturamento() {
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState({ provider: {}, subscriptions: [], invoices: [], payments: [], events: [] })

  const load = async () => {
    setLoading(true)
    try { setData(await saasAdminService.loadBillingOperation()) }
    catch (error) { console.error(error); toast.error('Não foi possível carregar o faturamento SaaS.') }
    finally { setLoading(false) }
  }

  useEffect(() => { void load() }, [])

  const metrics = useMemo(() => {
    const invoiced = data.invoices.reduce((sum, item) => sum + Number(item.valor || 0), 0)
    const received = data.payments.filter((item) => isPaid(item.status)).reduce((sum, item) => sum + Number(item.valor || 0), 0)
    const open = data.invoices.filter((item) => !isPaid(item.status)).reduce((sum, item) => sum + Number(item.valor || 0), 0)
    const overdue = data.invoices.filter((item) => !isPaid(item.status) && item.data_vencimento && new Date(`${item.data_vencimento}T23:59:59`) < new Date()).reduce((sum, item) => sum + Number(item.valor || 0), 0)
    const activeSubscriptions = data.subscriptions.filter((item) => ['ativa', 'active', 'trial', 'trialing', 'vencendo', 'past_due'].includes(String(item.status || '').toLowerCase()))
    const recurring = activeSubscriptions.reduce((sum, item) => sum + Number(item.valor || 0), 0)
    return { invoiced, received, open, overdue, recurring }
  }, [data])

  const monthly = useMemo(() => {
    const map = new Map()
    data.invoices.forEach((item) => {
      const key = monthKey(item.created_at || item.data_vencimento)
      if (!key) return
      const current = map.get(key) || { key, invoiced: 0, received: 0, invoices: 0 }
      current.invoiced += Number(item.valor || 0)
      current.invoices += 1
      map.set(key, current)
    })
    data.payments.filter((item) => isPaid(item.status)).forEach((item) => {
      const key = monthKey(item.data_pagamento)
      if (!key) return
      const current = map.get(key) || { key, invoiced: 0, received: 0, invoices: 0 }
      current.received += Number(item.valor || 0)
      map.set(key, current)
    })
    return [...map.values()].sort((a, b) => b.key.localeCompare(a.key)).slice(0, 12)
  }, [data])

  if (loading) return <div className="p-8 text-sm text-gray-500">Carregando faturamento SaaS...</div>

  return (
    <div className="p-4 md:p-8 space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-700 p-6 text-white shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div><div className="mb-2 flex items-center gap-2 text-sm text-emerald-100"><TrendingUp className="h-5 w-5" /> Receita real</div><h1 className="text-2xl font-bold md:text-3xl flex items-center gap-2"><ReceitaSaasIcon className="h-7 w-7 shrink-0"/>Faturamento SaaS</h1><p className="mt-1 text-sm text-emerald-100">Faturas e pagamentos persistidos no billing. Nenhum cliente, receita ou projeção simulada.</p></div>
          <div className="flex gap-2"><button onClick={load} className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2 text-sm font-medium"><RefreshCw className="h-4 w-4" /> Atualizar</button><Link to="/saas/billing" className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-emerald-700"><ServerCog className="h-4 w-4" /> Billing</Link></div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <div className="rounded-2xl border bg-white p-5"><CreditCard className="mb-3 h-6 w-6 text-indigo-600" /><p className="text-2xl font-bold">{money(metrics.recurring)}</p><p className="text-sm text-gray-500">Recorrência cadastrada</p></div>
        <div className="rounded-2xl border bg-white p-5"><Banknote className="mb-3 h-6 w-6 text-blue-600" /><p className="text-2xl font-bold">{money(metrics.invoiced)}</p><p className="text-sm text-gray-500">Total faturado</p></div>
        <div className="rounded-2xl border bg-white p-5"><Wallet className="mb-3 h-6 w-6 text-emerald-600" /><p className="text-2xl font-bold">{money(metrics.received)}</p><p className="text-sm text-gray-500">Total recebido</p></div>
        <div className="rounded-2xl border bg-white p-5"><CalendarDays className="mb-3 h-6 w-6 text-amber-600" /><p className="text-2xl font-bold">{money(metrics.open)}</p><p className="text-sm text-gray-500">Em aberto</p></div>
        <div className={`rounded-2xl border bg-white p-5 ${metrics.overdue > 0 ? 'border-red-200' : ''}`}><AlertTriangle className={`mb-3 h-6 w-6 ${metrics.overdue > 0 ? 'text-red-600' : 'text-gray-400'}`} /><p className="text-2xl font-bold">{money(metrics.overdue)}</p><p className="text-sm text-gray-500">Vencido</p></div>
      </div>

      <section className="overflow-hidden rounded-2xl border bg-white shadow-sm">
        <div className="border-b px-5 py-4"><h2 className="font-semibold text-gray-900">Competência de cobrança</h2><p className="text-xs text-gray-500">Agrupamento pelos registros persistidos; pagamentos podem ocorrer em mês diferente da emissão.</p></div>
        <div className="overflow-x-auto"><table className="min-w-[760px] w-full text-sm"><thead className="bg-gray-50 text-left text-xs uppercase text-gray-500"><tr><th className="px-4 py-3">Mês</th><th>Faturas</th><th>Faturado</th><th>Recebido no mês</th><th>Diferença</th></tr></thead><tbody className="divide-y">{monthly.map((item) => <tr key={item.key}><td className="px-4 py-3 font-medium">{item.key}</td><td>{item.invoices}</td><td>{money(item.invoiced)}</td><td>{money(item.received)}</td><td className={item.received - item.invoiced < 0 ? 'text-amber-700' : 'text-emerald-700'}>{money(item.received - item.invoiced)}</td></tr>)}</tbody></table></div>
        {!monthly.length && <div className="p-10 text-center text-sm text-gray-500">Ainda não há faturas ou pagamentos registrados. Isso é exibido como vazio — não como dados fictícios.</div>}
      </section>

      {!data.provider?.configured && <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" /><p>O adapter {data.provider?.provider || 'Asaas'} está publicado, porém ainda não possui credenciais ativas. A tela continuará mostrando apenas registros já persistidos no MedSync.</p></div>}
    </div>
  )
}
