import { swalConfirmText } from '../../lib/swal'
import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { Mail, MessageSquare, Plus, RefreshCw, Search, Trash2 } from 'lucide-react'
import { EmpresasIcon as Building2, PerfilIcon as UserRound, LeadsIcon } from '../../components/layout/MedSyncCoreIcons'
import { saasAdminService } from '../../services/saasAdminService'

const STATUS = [
  ['novo', 'Novo'], ['contatado', 'Contatado'], ['qualificado', 'Qualificado'],
  ['proposta', 'Proposta'], ['convertido', 'Convertido'], ['perdido', 'Perdido'],
]

const emptyForm = { nome: '', email: '', telefone: '', empresa: '', cargo: '', plano_interesse: '', mensagem: '', origem: 'manual', status: 'novo' }

export default function LeadsSaaS() {
  const [leads, setLeads] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('todos')
  const [modal, setModal] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  const load = async () => {
    setLoading(true)
    try { setLeads(await saasAdminService.listLeads()) }
    catch (error) { console.error(error); toast.error('Não foi possível carregar os leads.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [])

  const filtered = useMemo(() => leads.filter((lead) => {
    const text = `${lead.nome} ${lead.email} ${lead.empresa || ''}`.toLowerCase()
    return text.includes(search.toLowerCase()) && (status === 'todos' || lead.status === status)
  }), [leads, search, status])

  const save = async () => {
    if (!form.nome.trim() || !form.email.trim()) return toast.error('Nome e e-mail são obrigatórios.')
    setSaving(true)
    try {
      await saasAdminService.createLead({ ...form, nome: form.nome.trim(), email: form.email.trim().toLowerCase() })
      toast.success('Lead cadastrado.')
      setModal(false)
      setForm(emptyForm)
      await load()
    } catch (error) { console.error(error); toast.error('Falha ao cadastrar lead.') }
    finally { setSaving(false) }
  }

  const updateStatus = async (lead, nextStatus) => {
    try {
      await saasAdminService.updateLead(lead.id, { status: nextStatus })
      setLeads((current) => current.map((item) => item.id === lead.id ? { ...item, status: nextStatus } : item))
    } catch (error) { console.error(error); toast.error('Falha ao atualizar o lead.') }
  }

  const remove = async (lead) => {
    if (!await swalConfirmText(`Excluir o lead ${lead.nome}?`)) return
    try { await saasAdminService.deleteLead(lead.id); setLeads((current) => current.filter((item) => item.id !== lead.id)); toast.success('Lead excluído.') }
    catch (error) { console.error(error); toast.error('Falha ao excluir lead.') }
  }

  if (loading) return <div className="p-8 text-sm text-gray-500">Carregando leads...</div>

  return (
    <div className="p-4 md:p-8 space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-fuchsia-600 to-pink-600 p-6 text-white shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div><div className="mb-2 flex items-center gap-2 text-sm text-fuchsia-100"><UserRound className="h-5 w-5" /> Aquisição comercial</div><h1 className="text-2xl font-bold md:text-3xl flex items-center gap-2"><LeadsIcon className="h-7 w-7 shrink-0 text-blue-600 dark:text-blue-300"/>Leads</h1><p className="mt-1 text-sm text-fuchsia-100">Funil para receber e acompanhar oportunidades da futura landing comercial.</p></div>
          <button type="button" onClick={() => setModal(true)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-fuchsia-700"><Plus className="h-4 w-4" /> Novo lead</button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {STATUS.map(([key, label]) => <div key={key} className="rounded-2xl border bg-white p-4"><p className="text-2xl font-bold">{leads.filter((lead) => lead.status === key).length}</p><p className="text-xs text-gray-500">{label}</p></div>)}
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1"><Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por nome, empresa ou e-mail..." className="w-full rounded-xl border py-2 pl-9 pr-3 text-sm outline-none focus:border-fuchsia-500" /></div>
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-xl border px-3 py-2 text-sm"><option value="todos">Todos os status</option>{STATUS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
        <button onClick={load} className="inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm"><RefreshCw className="h-4 w-4" /> Atualizar</button>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {filtered.map((lead) => <article key={lead.id} className="rounded-2xl border bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold text-gray-900">{lead.nome}</h2><p className="mt-1 flex items-center gap-1 text-sm text-gray-500"><Mail className="h-3.5 w-3.5" /> {lead.email}</p></div><button onClick={() => remove(lead)} className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button></div>
          <div className="mt-4 grid gap-2 text-sm text-gray-600 sm:grid-cols-2"><p className="flex items-center gap-2"><Building2 className="h-4 w-4 text-gray-400" /> {lead.empresa || 'Empresa não informada'}</p><p>{lead.telefone || 'Telefone não informado'}</p></div>
          {lead.mensagem && <p className="mt-3 flex items-start gap-2 rounded-xl bg-gray-50 p-3 text-sm text-gray-600"><MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" /> {lead.mensagem}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-2"><select value={lead.status} onChange={(event) => updateStatus(lead, event.target.value)} className="rounded-lg border px-2 py-1.5 text-xs">{STATUS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>{lead.plano_interesse && <span className="rounded-full bg-fuchsia-50 px-2 py-1 text-xs text-fuchsia-700">Interesse: {lead.plano_interesse}</span>}<span className="ml-auto text-xs text-gray-400">{new Date(lead.created_at).toLocaleDateString('pt-BR')}</span></div>
        </article>)}
      </div>
      {!filtered.length && <div className="rounded-2xl border border-dashed bg-white p-10 text-center text-sm text-gray-500">Nenhum lead encontrado.</div>}

      {modal && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"><div className="max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"><div className="mb-5 flex items-center justify-between"><div><h2 className="text-xl font-bold">Novo lead</h2><p className="text-sm text-gray-500">Cadastro manual; a landing usará a mesma base depois.</p></div><button onClick={() => setModal(false)} className="text-sm text-gray-500">Fechar</button></div><div className="grid gap-4 sm:grid-cols-2">
        {[['nome','Nome *'],['email','E-mail *'],['telefone','Telefone'],['empresa','Empresa'],['cargo','Cargo'],['plano_interesse','Plano de interesse']].map(([key,label]) => <label key={key} className="text-sm text-gray-600">{label}<input value={form[key]} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))} className="mt-1 w-full rounded-xl border px-3 py-2 outline-none focus:border-fuchsia-500" /></label>)}
        <label className="sm:col-span-2 text-sm text-gray-600">Mensagem<textarea rows={4} value={form.mensagem} onChange={(event) => setForm((current) => ({ ...current, mensagem: event.target.value }))} className="mt-1 w-full rounded-xl border px-3 py-2 outline-none focus:border-fuchsia-500" /></label>
      </div><div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button onClick={() => setModal(false)} className="rounded-xl border px-4 py-2 text-sm">Cancelar</button><button disabled={saving} onClick={save} className="rounded-xl bg-fuchsia-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Salvando...' : 'Cadastrar lead'}</button></div></div></div>}
    </div>
  )
}
