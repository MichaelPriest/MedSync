import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { RefreshCw, Search } from 'lucide-react'
import { LimitesIcon as Activity, EmpresasIcon as Building2, LimitesIcon as Gauge, PacienteIcon as Users, LimitesIcon } from '../../components/layout/MedSyncCoreIcons'
import { saasAdminService } from '../../services/saasAdminService'

const percent = (used, limit) => {
  const numericLimit = Number(limit)
  if (!Number.isFinite(numericLimit) || numericLimit <= 0) return null
  return Math.min(999, Math.round((Number(used || 0) / numericLimit) * 100))
}

const Meter = ({ used, limit, label }) => {
  const usage = percent(used, limit)
  const unlimited = usage === null
  const tone = usage >= 100 ? 'bg-red-500' : usage >= 80 ? 'bg-amber-500' : 'bg-emerald-500'
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-3 text-xs">
        <span className="text-gray-500">{label}</span>
        <span className="font-medium text-gray-700">{used || 0} / {unlimited ? '∞' : Number(limit)}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-gray-100">
        <div className={`h-full rounded-full ${unlimited ? 'bg-blue-400' : tone}`} style={{ width: unlimited ? '20%' : `${Math.min(100, usage)}%` }} />
      </div>
    </div>
  )
}

export default function UsoLimitesSaaS() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      setRows(await saasAdminService.listUsage())
    } catch (error) {
      console.error(error)
      toast.error('Não foi possível carregar o consumo dos clientes.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  const filtered = useMemo(() => rows.filter((row) => {
    const haystack = `${row.tenant_nome} ${row.plan_nome} ${row.plan_slug}`.toLowerCase()
    return haystack.includes(search.toLowerCase())
  }), [rows, search])

  const alerts = rows.filter((row) => [
    percent(row.usuarios_count, row.limite_usuarios),
    percent(row.unidades_count, row.limite_unidades),
    percent(row.guias_mes_count, row.limite_guias_mes),
  ].some((value) => value !== null && value >= 80)).length

  if (loading) return <div className="p-8 text-sm text-gray-500">Carregando uso e limites...</div>

  return (
    <div className="p-4 md:p-8 space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-cyan-600 to-blue-600 p-6 text-white shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div><div className="mb-2 flex items-center gap-2 text-sm text-cyan-100"><Gauge className="h-5 w-5" /> Capacidade contratada</div><h1 className="text-2xl font-bold md:text-3xl flex items-center gap-2"><LimitesIcon className="h-7 w-7 shrink-0"/>Uso & Limites</h1><p className="mt-1 text-sm text-cyan-100">Acompanhe usuários, unidades e guias processadas sem abrir dados sensíveis dos tenants.</p></div>
          <button type="button" onClick={load} className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/15 px-4 py-2 text-sm font-medium hover:bg-white/20"><RefreshCw className="h-4 w-4" /> Atualizar</button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border bg-white p-5"><Building2 className="mb-3 h-6 w-6 text-blue-600" /><p className="text-2xl font-bold">{rows.length}</p><p className="text-sm text-gray-500">Empresas monitoradas</p></div>
        <div className="rounded-2xl border bg-white p-5"><Activity className="mb-3 h-6 w-6 text-amber-600" /><p className="text-2xl font-bold">{alerts}</p><p className="text-sm text-gray-500">Com consumo ≥ 80%</p></div>
        <div className="rounded-2xl border bg-white p-5"><Users className="mb-3 h-6 w-6 text-emerald-600" /><p className="text-2xl font-bold">{rows.reduce((sum, row) => sum + Number(row.usuarios_count || 0), 0)}</p><p className="text-sm text-gray-500">Usuários ativos na plataforma</p></div>
      </div>

      <div className="rounded-2xl border bg-white p-4 shadow-sm">
        <div className="relative max-w-xl"><Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar empresa ou plano..." className="w-full rounded-xl border py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500" /></div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {filtered.map((row) => {
          const over = [percent(row.usuarios_count, row.limite_usuarios), percent(row.unidades_count, row.limite_unidades), percent(row.guias_mes_count, row.limite_guias_mes)].some((value) => value !== null && value >= 100)
          return (
            <article key={row.tenant_id} className={`rounded-2xl border bg-white p-5 shadow-sm ${over ? 'border-red-200' : ''}`}>
              <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div><h2 className="font-semibold text-gray-900">{row.tenant_nome}</h2><p className="mt-1 text-xs text-gray-500">Plano {row.plan_nome || row.plan_slug || 'não definido'} · {row.subscription_status || 'sem assinatura efetiva'}</p></div>
                <div className="flex flex-wrap gap-2"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${row.billing_enforcement_enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{row.billing_enforcement_enabled ? 'Enforcement ativo' : 'Modo transição'}</span><span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-600">{row.tenant_status || 'ativo'}</span></div>
              </div>
              <div className="space-y-4">
                <Meter label="Usuários" used={row.usuarios_count} limit={row.limite_usuarios} />
                <Meter label="Unidades" used={row.unidades_count} limit={row.limite_unidades} />
                <Meter label="Guias no mês" used={row.guias_mes_count} limit={row.limite_guias_mes} />
              </div>
            </article>
          )
        })}
      </div>

      {filtered.length === 0 && <div className="rounded-2xl border border-dashed bg-white p-10 text-center text-sm text-gray-500">Nenhuma empresa encontrada.</div>}
    </div>
  )
}
