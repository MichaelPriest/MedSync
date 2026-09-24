import { useCallback, useEffect, useState } from 'react'
import { BadgeCheck, Loader2, Plus, Search, Stethoscope } from 'lucide-react'
import ClinicaTissNav from '../../../components/clinica/ClinicaTissNav'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { criarProfissionalClinica, listarProfissionaisClinica } from '../../../services/clinicaTissRuntimeService'

const vazio = { nome: '', cpf: '', conselho: '', numeroConselho: '', ufConselho: '', cbo: '', especialidade: '', codigoPrestador: '' }

export default function ProfissionaisClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [lista, setLista] = useState([])
  const [form, setForm] = useState(vazio)
  const [busca, setBusca] = useState('')
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      setLista(await listarProfissionaisClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }))
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar profissionais.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  const salvar = async (event) => {
    event.preventDefault()
    setSalvando(true)
    try {
      await criarProfissionalClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null, profissional: form })
      notify.success('Profissional cadastrado.')
      setForm(vazio)
      await carregar()
    } catch (error) {
      notify.error(error.message || 'Falha ao cadastrar profissional.')
    } finally {
      setSalvando(false)
    }
  }

  const filtrados = lista.filter((p) => [p.nome, p.cbo, p.especialidade, p.numero_conselho].filter(Boolean).join(' ').toLowerCase().includes(busca.toLowerCase()))

  return (
    <div className="min-h-full bg-slate-50 p-4 md:p-6"><div className="mx-auto max-w-7xl space-y-5">
      <ClinicaTissNav />
      <div className="rounded-2xl border bg-white p-5 shadow-sm">
        <h1 className="flex items-center gap-2 text-xl font-bold"><Stethoscope className="h-5 w-5 text-sky-600" />Profissionais e CBO</h1>
        <p className="mt-1 text-sm text-slate-500">Cadastro usado como solicitante/executante das guias TISS.</p>
        <form onSubmit={salvar} className="mt-4 grid gap-3 md:grid-cols-4">
          <input required className="rounded-xl border px-3 py-2" placeholder="Nome *" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
          <input className="rounded-xl border px-3 py-2" placeholder="CPF" value={form.cpf} onChange={(e) => setForm({ ...form, cpf: e.target.value })} />
          <input className="rounded-xl border px-3 py-2" placeholder="Conselho (CRM/CREFONO...)" value={form.conselho} onChange={(e) => setForm({ ...form, conselho: e.target.value })} />
          <input className="rounded-xl border px-3 py-2" placeholder="Número conselho" value={form.numeroConselho} onChange={(e) => setForm({ ...form, numeroConselho: e.target.value })} />
          <input maxLength={2} className="rounded-xl border px-3 py-2 uppercase" placeholder="UF" value={form.ufConselho} onChange={(e) => setForm({ ...form, ufConselho: e.target.value })} />
          <input className="rounded-xl border px-3 py-2" placeholder="CBO *" value={form.cbo} onChange={(e) => setForm({ ...form, cbo: e.target.value })} />
          <input className="rounded-xl border px-3 py-2" placeholder="Especialidade" value={form.especialidade} onChange={(e) => setForm({ ...form, especialidade: e.target.value })} />
          <input className="rounded-xl border px-3 py-2" placeholder="Código prestador operadora" value={form.codigoPrestador} onChange={(e) => setForm({ ...form, codigoPrestador: e.target.value })} />
          <button disabled={salvando} className="md:col-span-4 inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2 font-medium text-white disabled:opacity-60">{salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}Cadastrar profissional</button>
        </form>
      </div>

      <div className="rounded-2xl border bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2 rounded-xl border bg-slate-50 px-3"><Search className="h-4 w-4 text-slate-400" /><input className="w-full bg-transparent py-2 outline-none" placeholder="Buscar profissional, CBO ou conselho" value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
        {loading ? <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin" /></div> : <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtrados.map((p) => <div key={p.id} className="rounded-xl border p-4"><div className="flex gap-3"><BadgeCheck className="mt-0.5 h-5 w-5 text-emerald-600" /><div><p className="font-semibold">{p.nome}</p><p className="text-sm text-slate-500">{p.especialidade || 'Especialidade não informada'}</p><p className="mt-2 text-xs text-slate-500">CBO: <strong>{p.cbo || 'pendente'}</strong></p><p className="text-xs text-slate-500">{p.conselho || 'Conselho'} {p.numero_conselho || ''} {p.uf_conselho || ''}</p></div></div></div>)}
          {!filtrados.length && <p className="text-sm text-slate-500">Nenhum profissional cadastrado.</p>}
        </div>}
      </div>
    </div></div>
  )
}
