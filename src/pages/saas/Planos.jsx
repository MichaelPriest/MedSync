import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Check, Edit, Plus, RefreshCw, Save, X } from 'lucide-react'
import { PlanosIcon as Crown, FuncionalidadesIcon as Layers3, PlanosIcon } from '../../components/layout/MedSyncCoreIcons'
import { supabase } from '../../lib/supabase/client'
import { loadPlansCompat, loadProductsCompat } from '../../services/saasProductCompatibilityService'

const blank = {
  produto_key: 'conciliacao', nome: '', slug: '', descricao: '', preco_mensal: '', preco_anual: '', moeda: 'BRL',
  pricing_status: 'draft', public_visible: false, checkout_enabled: false, trial_days: 0,
  max_unidades: 1, max_usuarios: 1, max_guias_por_mes: 100, ordem: 0, ativo: true,
}

const money = (value) => value === null || value === undefined || value === ''
  ? 'Não definido'
  : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(value || 0))

export default function AdminPlanosConfig() {
  const [plans, setPlans] = useState([])
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(blank)
  const [saving, setSaving] = useState(false)
  const [multiProductReady, setMultiProductReady] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const [plansResult, productsResult] = await Promise.all([
        loadPlansCompat(),
        loadProductsCompat()
      ])
      setPlans(plansResult.plans || [])
      setProducts(productsResult.products || [])
      setMultiProductReady(plansResult.multiProductReady && productsResult.multiProductReady)
    } catch (error) {
      console.error(error)
      toast.error('Não foi possível carregar o catálogo de planos.')
    } finally { setLoading(false) }
  }

  useEffect(() => { void load() }, [])

  const open = (plan = null) => {
    setEditing(plan)
    setForm(plan ? {
      produto_key: plan.produto_key || 'conciliacao',
      nome: plan.nome || '', slug: plan.slug || '', descricao: plan.descricao || '',
      preco_mensal: plan.preco_mensal ?? '', preco_anual: plan.preco_anual ?? '', moeda: plan.moeda || 'BRL',
      pricing_status: plan.pricing_status || 'draft', public_visible: plan.public_visible === true,
      checkout_enabled: plan.checkout_enabled === true, trial_days: plan.trial_days || 0,
      max_unidades: plan.max_unidades ?? 1, max_usuarios: plan.max_usuarios ?? 1,
      max_guias_por_mes: plan.max_guias_por_mes ?? 100, ordem: plan.ordem || 0, ativo: plan.ativo !== false,
    } : { ...blank, ordem: plans.length + 1 })
    setModal(true)
  }

  const save = async () => {
    if (!form.nome.trim() || !form.slug.trim()) return toast.error('Nome e slug são obrigatórios.')
    const monthly = form.preco_mensal === '' ? null : Number(form.preco_mensal)
    const yearly = form.preco_anual === '' ? null : Number(form.preco_anual)
    if (form.checkout_enabled && form.pricing_status !== 'published') return toast.error('Para habilitar checkout, publique o preço primeiro.')
    if (form.checkout_enabled && !(monthly > 0 || yearly > 0)) return toast.error('Checkout exige ao menos um preço maior que zero.')

    const payload = {
      ...(multiProductReady ? { produto_key: form.produto_key || 'conciliacao' } : {}),
      nome: form.nome.trim(), slug: form.slug.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-'), descricao: form.descricao.trim() || null,
      preco_mensal: monthly, preco_anual: yearly, moeda: form.moeda || 'BRL', pricing_status: form.pricing_status,
      public_visible: form.public_visible === true, checkout_enabled: form.checkout_enabled === true,
      trial_days: Math.max(0, Number(form.trial_days || 0)), max_unidades: Number(form.max_unidades || 0),
      max_usuarios: Number(form.max_usuarios || 0), max_guias_por_mes: Number(form.max_guias_por_mes || 0),
      ordem: Number(form.ordem || 0), ativo: form.ativo === true, updated_at: new Date().toISOString(),
    }

    setSaving(true)
    try {
      const result = editing
        ? await supabase.from('planos_config').update(payload).eq('id', editing.id)
        : await supabase.from('planos_config').insert(payload)
      if (result.error) throw result.error
      toast.success(editing ? 'Plano atualizado.' : 'Plano criado.')
      setModal(false)
      await load()
    } catch (error) {
      console.error(error)
      toast.error(error.message || 'Falha ao salvar plano.')
    } finally { setSaving(false) }
  }

  if (loading) return <div className="p-8 text-sm text-gray-500">Carregando planos...</div>

  return (
    <div className="p-4 md:p-8 space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-violet-600 to-purple-700 p-6 text-white shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div><div className="mb-2 flex items-center gap-2 text-sm text-violet-100"><Crown className="h-5 w-5" /> Oferta comercial multi-produto</div><h1 className="text-2xl font-bold md:text-3xl flex items-center gap-2"><PlanosIcon className="h-7 w-7 shrink-0"/>Produtos e planos</h1><p className="mt-1 text-sm text-violet-100">Clínica e Conciliação usam o mesmo SaaS, mas podem ser contratados e precificados separadamente.</p></div>
          <div className="flex flex-wrap gap-2"><button onClick={load} className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2 text-sm"><RefreshCw className="h-4 w-4" /> Atualizar</button><Link to="/saas/funcionalidades" className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2 text-sm"><Layers3 className="h-4 w-4" /> Funcionalidades</Link><button onClick={() => open()} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-violet-700"><Plus className="h-4 w-4" /> Novo plano</button></div>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {plans.map((plan) => <article key={plan.id} className={`rounded-2xl border bg-white p-5 shadow-sm ${!plan.ativo ? 'opacity-60' : ''}`}>
          <div className="flex items-start justify-between gap-3"><div><div className="mb-2"><span className={`rounded-full px-2 py-1 text-[11px] font-semibold ${plan.produto_key === 'clinica' ? 'bg-sky-100 text-sky-700' : 'bg-violet-100 text-violet-700'}`}>{products.find((product) => product.product_key === plan.produto_key)?.nome || plan.produto_key || 'Conciliação'}</span></div><div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-bold text-gray-900">{plan.nome}</h2>{plan.pricing_status === 'published' ? <span className="rounded-full bg-emerald-100 px-2 py-1 text-[11px] font-medium text-emerald-700">Publicado</span> : <span className="rounded-full bg-amber-100 px-2 py-1 text-[11px] font-medium text-amber-700">Draft</span>}</div><p className="mt-1 text-xs text-gray-400">{plan.slug}</p></div><button onClick={() => open(plan)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"><Edit className="h-4 w-4" /></button></div>
          <p className="mt-4 min-h-10 text-sm text-gray-600">{plan.descricao || 'Sem descrição comercial.'}</p>
          <div className="mt-5 space-y-2"><p className="text-2xl font-bold">{money(plan.preco_mensal)}<span className="text-xs font-normal text-gray-400"> / mês</span></p><p className="text-sm text-gray-500">Anual: {money(plan.preco_anual)}</p></div>
          <div className="mt-5 grid grid-cols-3 gap-2 text-center text-xs"><div className="rounded-xl bg-gray-50 p-2"><strong className="block text-base">{plan.max_unidades ?? '—'}</strong>unidades</div><div className="rounded-xl bg-gray-50 p-2"><strong className="block text-base">{plan.max_usuarios ?? '—'}</strong>usuários</div><div className="rounded-xl bg-gray-50 p-2"><strong className="block text-base">{plan.max_guias_por_mes ?? '—'}</strong>guias/mês</div></div>
          <div className="mt-5 flex flex-wrap gap-2 text-[11px]"><span className={`rounded-full px-2 py-1 ${plan.public_visible ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500'}`}>{plan.public_visible ? 'Visível publicamente' : 'Oculto'}</span><span className={`rounded-full px-2 py-1 ${plan.checkout_enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>{plan.checkout_enabled ? 'Checkout ligado' : 'Checkout desligado'}</span></div>
        </article>)}
      </div>

      {!plans.length && <div className="rounded-2xl border border-dashed bg-white p-10 text-center text-sm text-gray-500">Nenhum plano configurado. Não será criado catálogo fictício no frontend.</div>}

      {modal && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"><div className="max-h-[calc(100dvh-2rem)] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between"><div><h2 className="text-xl font-bold">{editing ? 'Editar plano' : 'Novo plano'}</h2><p className="text-sm text-gray-500">Valores permanecem draft até publicação explícita.</p></div><button onClick={() => setModal(false)} className="rounded-lg p-2 text-gray-500"><X className="h-5 w-5" /></button></div>
        <div className="grid gap-4 sm:grid-cols-2">
          {multiProductReady ? <label className="text-sm text-gray-600">Produto<select value={form.produto_key} onChange={(event) => setForm((current) => ({ ...current, produto_key: event.target.value }))} className="mt-1 w-full rounded-xl border px-3 py-2">{products.map((product) => <option key={product.product_key} value={product.product_key}>{product.nome}</option>)}</select></label> : <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"><strong>Modo compatibilidade:</strong> o banco atual ainda usa o catálogo SaaS legado. Os planos continuam funcionando como MedSync Conciliação.</div>}
          {[['nome','Nome','text'],['slug','Slug','text'],['preco_mensal','Preço mensal','number'],['preco_anual','Preço anual','number'],['trial_days','Dias de trial','number'],['ordem','Ordem','number'],['max_unidades','Máx. unidades','number'],['max_usuarios','Máx. usuários','number'],['max_guias_por_mes','Máx. guias/mês','number']].map(([key,label,type]) => <label key={key} className="text-sm text-gray-600">{label}<input type={type} value={form[key]} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))} className="mt-1 w-full rounded-xl border px-3 py-2 outline-none focus:border-violet-500" /></label>)}
          <label className="text-sm text-gray-600">Status de preço<select value={form.pricing_status} onChange={(event) => setForm((current) => ({ ...current, pricing_status: event.target.value, checkout_enabled: event.target.value === 'published' ? current.checkout_enabled : false }))} className="mt-1 w-full rounded-xl border px-3 py-2"><option value="draft">Draft</option><option value="published">Publicado</option><option value="archived">Arquivado</option></select></label>
          <label className="sm:col-span-2 text-sm text-gray-600">Descrição<textarea rows={3} value={form.descricao} onChange={(event) => setForm((current) => ({ ...current, descricao: event.target.value }))} className="mt-1 w-full rounded-xl border px-3 py-2 outline-none focus:border-violet-500" /></label>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {[['ativo','Plano ativo'],['public_visible','Visível na landing'],['checkout_enabled','Checkout habilitado']].map(([key,label]) => <label key={key} className="flex items-center gap-2 rounded-xl border p-3 text-sm"><input type="checkbox" checked={form[key]} disabled={key === 'checkout_enabled' && form.pricing_status !== 'published'} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.checked }))} />{form[key] ? <Check className="h-4 w-4 text-emerald-600" /> : null}{label}</label>)}
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button onClick={() => setModal(false)} className="rounded-xl border px-4 py-2 text-sm">Cancelar</button><button disabled={saving} onClick={save} className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"><Save className="h-4 w-4" /> {saving ? 'Salvando...' : 'Salvar plano'}</button></div>
      </div></div>}
    </div>
  )
}
