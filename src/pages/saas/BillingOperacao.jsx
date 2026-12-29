import AsaasSandbox from './AsaasSandbox'
import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { AlertTriangle, CheckCircle2, RefreshCw, Webhook } from 'lucide-react'
import { AssinaturasIcon as CreditCard, BillingIcon as ServerCog, AdministradoresIcon as ShieldCheck, BillingIcon } from '../../components/layout/MedSyncCoreIcons'
import { saasAdminService } from '../../services/saasAdminService'

const currency = (value) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(value || 0))
const dateTime = (value) => value ? new Date(value).toLocaleString('pt-BR') : '—'

export default function BillingOperacaoSaaS() {
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState({ provider: {}, subscriptions: [], invoices: [], payments: [], events: [] })
  const [tab, setTab] = useState('faturas')

  const load = async () => {
    setLoading(true)
    try {
      setData(await saasAdminService.loadBillingOperation())
    } catch (error) {
      console.error(error)
      toast.error('Não foi possível carregar a operação de billing.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  const metrics = useMemo(() => ({
    mrr: data.subscriptions.filter((item) => ['ativa', 'active', 'trialing', 'past_due'].includes(item.status)).reduce((sum, item) => sum + Number(item.valor || 0), 0),
    openInvoices: data.invoices.filter((item) => !['paid', 'pago', 'received', 'confirmed'].includes(String(item.status || '').toLowerCase())).length,
    paid: data.payments.filter((item) => ['paid', 'pago', 'received', 'confirmed'].includes(String(item.status || '').toLowerCase())).reduce((sum, item) => sum + Number(item.valor || 0), 0),
    failedEvents: data.events.filter((item) => ['failed', 'error'].includes(String(item.status || '').toLowerCase())).length,
  }), [data])

  if (loading) return <div className="p-8 text-sm text-gray-500">Carregando operação de billing...</div>

  return (
    <div className="p-4 md:p-8 space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 p-6 text-white shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div><div className="mb-2 flex items-center gap-2 text-sm text-emerald-100"><ServerCog className="h-5 w-5" /> Operação financeira</div><h1 className="text-2xl font-bold md:text-3xl flex items-center gap-2"><BillingIcon className="h-7 w-7 shrink-0"/>Billing & Cobrança</h1><p className="mt-1 text-sm text-emerald-100">Monitoramento do gateway, assinaturas, faturas, pagamentos e webhooks reais.</p></div>
          <button type="button" onClick={load} className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/15 px-4 py-2 text-sm font-medium hover:bg-white/20"><RefreshCw className="h-4 w-4" /> Atualizar</button>
        </div>
      </div>

      <AsaasSandbox />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <div className="rounded-2xl border bg-white p-5"><div className="mb-3 flex items-center justify-between"><CreditCard className="h-6 w-6 text-emerald-600" /><span className={`rounded-full px-2 py-1 text-xs ${data.provider?.configured ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{data.provider?.configured ? 'Configurado' : 'Pendente'}</span></div><p className="font-semibold text-gray-900">{String(data.provider?.provider || 'Asaas').toUpperCase()}</p><p className="text-xs text-gray-500">Ambiente: {data.provider?.environment || 'não configurado'}</p></div>
        <div className="rounded-2xl border bg-white p-5"><p className="text-2xl font-bold">{currency(metrics.mrr)}</p><p className="text-sm text-gray-500">MRR cadastrado</p></div>
        <div className="rounded-2xl border bg-white p-5"><p className="text-2xl font-bold">{metrics.openInvoices}</p><p className="text-sm text-gray-500">Faturas não liquidadas</p></div>
        <div className="rounded-2xl border bg-white p-5"><p className="text-2xl font-bold">{currency(metrics.paid)}</p><p className="text-sm text-gray-500">Pagamentos registrados</p></div>
        <div className={`rounded-2xl border bg-white p-5 ${metrics.failedEvents ? 'border-red-200' : ''}`}><p className={`text-2xl font-bold ${metrics.failedEvents ? 'text-red-600' : ''}`}>{metrics.failedEvents}</p><p className="text-sm text-gray-500">Webhooks com erro</p></div>
      </div>

      <div className={`rounded-2xl border p-4 ${data.provider?.configured ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}>
        <div className="flex items-start gap-3">{data.provider?.configured ? <ShieldCheck className="mt-0.5 h-5 w-5 text-emerald-600" /> : <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-600" />}<div><p className="font-medium text-gray-900">Gateway {data.provider?.configured ? 'pronto tecnicamente' : 'ainda sem credenciais'}</p><p className="mt-1 text-sm text-gray-600">Checkout: {data.provider?.checkout_mode || 'hosted'}. Os planos continuam condicionados a <code>pricing_status=published</code> e <code>checkout_enabled=true</code>; esta tela não ativa cobrança automaticamente.</p></div></div>
      </div>

      <div className="rounded-2xl border bg-white shadow-sm">
        <div className="flex gap-2 overflow-x-auto border-b p-3">
          {[['faturas', `Faturas (${data.invoices.length})`], ['pagamentos', `Pagamentos (${data.payments.length})`], ['assinaturas', `Assinaturas (${data.subscriptions.length})`], ['eventos', `Webhooks (${data.events.length})`]].map(([key, label]) => <button key={key} onClick={() => setTab(key)} className={`whitespace-nowrap rounded-xl px-3 py-2 text-sm font-medium ${tab === key ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>{label}</button>)}
        </div>
        <div className="overflow-x-auto">
          {tab === 'faturas' && <table className="min-w-[900px] w-full text-sm"><thead className="bg-gray-50 text-left text-xs uppercase text-gray-500"><tr><th className="px-4 py-3">Cliente</th><th>Status</th><th>Valor</th><th>Vencimento</th><th>Provider</th></tr></thead><tbody className="divide-y">{data.invoices.map((item) => <tr key={item.id}><td className="px-4 py-3 font-medium">{item.tenant_nome || item.tenant_id}</td><td>{item.status || '—'}</td><td>{currency(item.valor)}</td><td>{item.data_vencimento || '—'}</td><td>{item.provider || '—'} / {item.provider_status || '—'}</td></tr>)}</tbody></table>}
          {tab === 'pagamentos' && <table className="min-w-[900px] w-full text-sm"><thead className="bg-gray-50 text-left text-xs uppercase text-gray-500"><tr><th className="px-4 py-3">Cliente</th><th>Status</th><th>Valor</th><th>Data</th><th>Método</th></tr></thead><tbody className="divide-y">{data.payments.map((item) => <tr key={item.id}><td className="px-4 py-3 font-medium">{item.tenant_nome || item.tenant_id}</td><td>{item.status || '—'}</td><td>{currency(item.valor)}</td><td>{dateTime(item.data_pagamento)}</td><td>{item.metodo_pagamento || item.provider || '—'}</td></tr>)}</tbody></table>}
          {tab === 'assinaturas' && <table className="min-w-[900px] w-full text-sm"><thead className="bg-gray-50 text-left text-xs uppercase text-gray-500"><tr><th className="px-4 py-3">Cliente</th><th>Produto</th><th>Plano</th><th>Status</th><th>Valor</th><th>Provider</th></tr></thead><tbody className="divide-y">{data.subscriptions.map((item) => <tr key={item.id}><td className="px-4 py-3 font-medium">{item.tenant_nome || item.tenant_id}</td><td><span className={`rounded-full px-2 py-1 text-xs ${item.produto_key === 'clinica' ? 'bg-sky-100 text-sky-700' : 'bg-violet-100 text-violet-700'}`}>{item.produto_key === 'clinica' ? 'Clínica' : 'Conciliação'}</span></td><td>{item.plano || '—'}</td><td>{item.status || '—'}</td><td>{currency(item.valor)}</td><td>{item.provider || '—'} / {item.provider_status || '—'}</td></tr>)}</tbody></table>}
          {tab === 'eventos' && <table className="min-w-[1000px] w-full text-sm"><thead className="bg-gray-50 text-left text-xs uppercase text-gray-500"><tr><th className="px-4 py-3">Evento</th><th>Provider</th><th>Status</th><th>Tentativas</th><th>Recebido</th><th>Erro</th></tr></thead><tbody className="divide-y">{data.events.map((item) => <tr key={item.id}><td className="px-4 py-3 font-medium"><div className="flex items-center gap-2"><Webhook className="h-4 w-4 text-gray-400" />{item.event_type || item.external_event_id}</div></td><td>{item.provider}</td><td><span className={`rounded-full px-2 py-1 text-xs ${['processed','success'].includes(String(item.status).toLowerCase()) ? 'bg-emerald-100 text-emerald-700' : ['failed','error'].includes(String(item.status).toLowerCase()) ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-600'}`}>{item.status}</span></td><td>{item.attempts || 0}</td><td>{dateTime(item.created_at)}</td><td className="max-w-[320px] truncate text-red-600">{item.last_error || '—'}</td></tr>)}</tbody></table>}
        </div>
        {((tab === 'faturas' && !data.invoices.length) || (tab === 'pagamentos' && !data.payments.length) || (tab === 'assinaturas' && !data.subscriptions.length) || (tab === 'eventos' && !data.events.length)) && <div className="p-10 text-center text-sm text-gray-500"><CheckCircle2 className="mx-auto mb-2 h-7 w-7 text-gray-300" />Nenhum registro nesta seção.</div>}
      </div>
    </div>
  )
}
