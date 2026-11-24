import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { Check, RefreshCw, Save, X } from 'lucide-react'
import { LimitesIcon as Gauge, FuncionalidadesIcon as Layers3, AdministradoresIcon as ShieldCheck, FuncionalidadesIcon } from '../../components/layout/MedSyncCoreIcons'
import { saasAdminService } from '../../services/saasAdminService'

const keyOf = (planId, featureKey) => `${planId}:${featureKey}`

export default function FuncionalidadesSaaS() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(null)
  const [features, setFeatures] = useState([])
  const [plans, setPlans] = useState([])
  const [products, setProducts] = useState([])
  const [productFeatures, setProductFeatures] = useState([])
  const [productKey, setProductKey] = useState('conciliacao')
  const [matrix, setMatrix] = useState({})

  const load = async () => {
    setLoading(true)
    try {
      const data = await saasAdminService.loadFeatureMatrix()
      setFeatures(data.features)
      setPlans(data.plans)
      setProducts(data.products || [])
      setProductFeatures(data.productFeatures || [])
      if (data.products?.length && !data.products.some((item) => item.product_key === productKey)) {
        setProductKey(data.products[0].product_key)
      }
      setMatrix(Object.fromEntries(data.entitlements.map((item) => [keyOf(item.plan_id, item.feature_key), {
        enabled: item.enabled === true,
        limit: item.limit_value ?? '',
        config: item.config || {},
      }])))
    } catch (error) {
      console.error(error)
      toast.error('Não foi possível carregar a matriz de funcionalidades.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  const productPlanos = useMemo(
    () => plans.filter((plan) => (plan.produto_key || 'conciliacao') === productKey),
    [plans, productKey]
  )

  const productFeatureKeys = useMemo(
    () => new Set(productFeatures.filter((item) => item.product_key === productKey).map((item) => item.feature_key)),
    [productFeatures, productKey]
  )

  const visibleFeatures = useMemo(
    () => productFeatureKeys.size
      ? features.filter((feature) => productFeatureKeys.has(feature.feature_key))
      : features,
    [features, productFeatureKeys]
  )

  const categories = useMemo(() => [...new Set(visibleFeatures.map((item) => item.categoria || 'Geral'))], [visibleFeatures])

  const saveCell = async (plan, feature, next) => {
    const key = keyOf(plan.id, feature.feature_key)
    setMatrix((current) => ({ ...current, [key]: next }))
    setSaving(key)
    try {
      await saasAdminService.saveEntitlement({
        planId: plan.id,
        featureKey: feature.feature_key,
        enabled: next.enabled,
        limitValue: next.limit === '' ? null : Number(next.limit),
        config: next.config || {},
      })
      toast.success(`${feature.nome}: ${plan.nome} atualizado.`)
    } catch (error) {
      console.error(error)
      toast.error('Falha ao salvar entitlement.')
      await load()
    } finally {
      setSaving(null)
    }
  }

  if (loading) return <div className="p-8 text-sm text-gray-500">Carregando matriz de funcionalidades...</div>

  return (
    <div className="p-4 md:p-8 space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 p-6 text-white shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm text-indigo-100"><Layers3 className="h-5 w-5" /> Catálogo e entitlements</div>
            <h1 className="text-2xl font-bold md:text-3xl flex items-center gap-2"><FuncionalidadesIcon className="h-7 w-7 shrink-0"/>Funcionalidades por produto e plano</h1>
            <p className="mt-1 text-sm text-indigo-100">Clínica e Conciliação compartilham o SaaS, mas cada produto mantém sua própria matriz de recursos e limites.</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <select value={productKey} onChange={(event) => setProductKey(event.target.value)} className="rounded-xl border border-white/20 bg-white/15 px-3 py-2 text-sm text-white outline-none">
              {products.map((product) => <option key={product.product_key} value={product.product_key} className="text-gray-900">{product.nome}</option>)}
            </select>
          <button type="button" onClick={load} className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/15 px-4 py-2 text-sm font-medium hover:bg-white/20">
            <RefreshCw className="h-4 w-4" /> Atualizar
          </button>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border bg-white p-5"><ShieldCheck className="mb-3 h-6 w-6 text-indigo-600" /><p className="text-2xl font-bold">{visibleFeatures.length}</p><p className="text-sm text-gray-500">Funcionalidades catalogadas</p></div>
        <div className="rounded-2xl border bg-white p-5"><Gauge className="mb-3 h-6 w-6 text-emerald-600" /><p className="text-2xl font-bold">{productPlanos.length}</p><p className="text-sm text-gray-500">Planos configurados</p></div>
        <div className="rounded-2xl border bg-white p-5"><Save className="mb-3 h-6 w-6 text-amber-600" /><p className="text-2xl font-bold">{categories.length}</p><p className="text-sm text-gray-500">Categorias de recursos</p></div>
      </div>

      <div className="overflow-hidden rounded-2xl border bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-[1000px] w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
              <tr>
                <th className="sticky left-0 z-10 min-w-[260px] bg-gray-50 px-4 py-3">Funcionalidade</th>
                {productPlanos.map((plan) => <th key={plan.id} className="min-w-[180px] px-4 py-3 text-center">{plan.nome}<div className="mt-1 font-normal normal-case text-gray-400">{plan.pricing_status || 'draft'}</div></th>)}
              </tr>
            </thead>
            <tbody className="divide-y">
              {visibleFeatures.map((feature) => (
                <tr key={feature.feature_key} className="align-top">
                  <td className="sticky left-0 z-10 bg-white px-4 py-4">
                    <p className="font-semibold text-gray-900">{feature.nome}</p>
                    <p className="mt-1 text-xs text-gray-500">{feature.descricao || feature.feature_key}</p>
                    <span className="mt-2 inline-flex rounded-full bg-gray-100 px-2 py-1 text-[11px] text-gray-600">{feature.categoria || 'Geral'} · {feature.tipo || 'boolean'}</span>
                  </td>
                  {productPlanos.map((plan) => {
                    const key = keyOf(plan.id, feature.feature_key)
                    const value = matrix[key] || { enabled: false, limit: '', config: {} }
                    return (
                      <td key={key} className="px-4 py-4">
                        <div className="flex flex-col items-center gap-3">
                          <button
                            type="button"
                            disabled={saving === key}
                            onClick={() => saveCell(plan, feature, { ...value, enabled: !value.enabled })}
                            className={`inline-flex h-9 w-24 items-center justify-center gap-2 rounded-full text-xs font-semibold transition ${value.enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}
                          >
                            {value.enabled ? <><Check className="h-4 w-4" /> Liberado</> : <><X className="h-4 w-4" /> Bloqueado</>}
                          </button>
                          {(feature.tipo === 'limit' || feature.tipo === 'quantitative' || value.limit !== '') && (
                            <label className="w-full text-center text-[11px] text-gray-500">Limite
                              <input
                                type="number"
                                value={value.limit}
                                onChange={(event) => setMatrix((current) => ({ ...current, [key]: { ...value, limit: event.target.value } }))}
                                onBlur={() => saveCell(plan, feature, matrix[key] || value)}
                                className="mt-1 w-full rounded-lg border px-2 py-1.5 text-center text-sm text-gray-800 outline-none focus:border-indigo-500"
                                placeholder="Sem limite"
                              />
                            </label>
                          )}
                        </div>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
