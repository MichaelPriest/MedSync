import { swalConfirmText } from '../../lib/swal'
import { useEffect, useMemo, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { RefreshCw, Search, ShieldOff, UserPlus } from 'lucide-react'
import { AdministradoresIcon as ShieldCheck, PacienteIcon as Users, AdministradoresIcon } from '../../components/layout/MedSyncCoreIcons'
import { useAuth } from '../../contexts/AuthContext'
import { saasAdminService } from '../../services/saasAdminService'

export default function AdministradoresSaaS() {
  const { user } = useAuth()
  const [admins, setAdmins] = useState([])
  const [candidates, setCandidates] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selectedUserId, setSelectedUserId] = useState('')
  const [saving, setSaving] = useState(false)
  const [erro, setErro] = useState('')
  const busyRef = useRef(false)

  const load = async () => {
    setLoading(true)
    setErro('')
    try {
      const [adminRows, candidateRows] = await Promise.all([
        saasAdminService.listPlatformAdmins(),
        saasAdminService.listPlatformAdminCandidates(),
      ])
      setAdmins(adminRows)
      setCandidates(candidateRows)
    } catch (error) {
      console.error(error)
      setAdmins([]); setCandidates([]); setErro(error.message || 'Não foi possível carregar os administradores da plataforma.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  const available = useMemo(() => candidates.filter((candidate) => !candidate.is_platform_admin && `${candidate.nome_completo} ${candidate.email} ${candidate.tenant_nome}`.toLowerCase().includes(search.toLowerCase())), [candidates, search])

  const addAdmin = async () => {
    if (busyRef.current || loading || erro) return
    const candidato = available.find(c => c.user_id === selectedUserId)
    if (!candidato) return toast.error('Selecione um usuário elegível.')
    busyRef.current = true
    setSaving(true)
    try {
      if (!await swalConfirmText(`Conceder acesso administrativo global a ${candidato.nome_completo || candidato.email}? Esse acesso não se limita à organização do usuário.`)) return
      await saasAdminService.setPlatformAdmin(candidato.user_id, true, 'Promovido pelo painel SaaS')
      toast.success('Administrador da plataforma adicionado.')
      setSelectedUserId('')
      await load()
    } catch (error) {
      console.error(error)
      toast.error(error.message || 'Falha ao adicionar administrador.')
    } finally {
      busyRef.current = false
      setSaving(false)
    }
  }

  const toggleAdmin = async (admin, active) => {
    if (busyRef.current || loading || erro) return
    if (admin.user_id === user?.id && !active) return toast.error('Você não pode remover o próprio acesso global.')
    busyRef.current = true
    setSaving(true)
    try {
      if (!await swalConfirmText(`${active ? 'Reativar' : 'Desativar'} o acesso global de ${admin.nome_completo || admin.email}?`)) return
      await saasAdminService.setPlatformAdmin(admin.user_id, active, admin.notes || null)
      toast.success(active ? 'Acesso reativado.' : 'Acesso global desativado.')
      await load()
    } catch (error) {
      console.error(error)
      toast.error(error.message || 'Falha ao atualizar administrador.')
    } finally { busyRef.current = false; setSaving(false) }
  }

  if (erro && !loading) return <div className="p-6"><div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">Não foi possível verificar os administradores: {erro}. <button type="button" onClick={load} className="font-semibold underline">Tentar novamente</button></div></div>
  if (loading) return <div className="p-8 text-sm text-gray-500">Carregando administradores...</div>

  return (
    <div className="p-4 md:p-8 space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-slate-800 to-slate-950 p-6 text-white shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div><div className="mb-2 flex items-center gap-2 text-sm text-slate-300"><ShieldCheck className="h-5 w-5" /> Segurança da plataforma</div><h1 className="text-2xl font-bold md:text-3xl flex items-center gap-2"><AdministradoresIcon className="h-7 w-7 shrink-0 text-blue-600 dark:text-blue-300"/>Administradores Globais</h1><p className="mt-1 text-sm text-slate-300">Acesso separado do papel <code>admin_grupo</code> dos clientes.</p></div>
          <button disabled={saving} onClick={load} className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-sm font-medium hover:bg-white/15"><RefreshCw className="h-4 w-4" /> Atualizar</button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border bg-white p-5"><ShieldCheck className="mb-3 h-6 w-6 text-emerald-600" /><p className="text-2xl font-bold">{admins.filter((item) => item.active).length}</p><p className="text-sm text-gray-500">Administradores ativos</p></div>
        <div className="rounded-2xl border bg-white p-5"><ShieldOff className="mb-3 h-6 w-6 text-gray-500" /><p className="text-2xl font-bold">{admins.filter((item) => !item.active).length}</p><p className="text-sm text-gray-500">Acessos desativados</p></div>
        <div className="rounded-2xl border bg-white p-5"><Users className="mb-3 h-6 w-6 text-blue-600" /><p className="text-2xl font-bold">{candidates.length}</p><p className="text-sm text-gray-500">Perfis ativos elegíveis</p></div>
      </div>

      <section className="rounded-2xl border bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2"><UserPlus className="h-5 w-5 text-blue-600" /><div><h2 className="font-semibold">Adicionar administrador</h2><p className="text-xs text-gray-500">Escolha um perfil ativo. A promoção é registrada na tabela privada de platform admins.</p></div></div>
        <div className="grid gap-3 md:grid-cols-[1fr_1.5fr_auto]">
          <div className="relative"><Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Filtrar candidatos..." className="w-full rounded-xl border py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500" /></div>
          <select value={selectedUserId} onChange={(event) => setSelectedUserId(event.target.value)} className="rounded-xl border px-3 py-2 text-sm"><option value="">Selecione um usuário</option>{available.map((candidate) => <option key={candidate.user_id} value={candidate.user_id}>{candidate.nome_completo || candidate.email} — {candidate.tenant_nome}</option>)}</select>
          <button disabled={!available.some(c => c.user_id === selectedUserId) || saving} onClick={addAdmin} className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Salvando...' : 'Adicionar'}</button>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border bg-white shadow-sm">
        <div className="border-b px-5 py-4"><h2 className="font-semibold">Acessos globais</h2></div>
        <div className="overflow-x-auto"><table className="min-w-[900px] w-full text-sm"><thead className="bg-gray-50 text-left text-xs uppercase text-gray-500"><tr><th className="px-4 py-3">Usuário</th><th>Tenant</th><th>Status</th><th>Criado em</th><th>Observação</th><th className="text-right pr-4">Ação</th></tr></thead><tbody className="divide-y">{admins.map((admin) => <tr key={admin.user_id}><td className="px-4 py-3"><p className="font-medium text-gray-900">{admin.nome_completo || 'Perfil não encontrado'}</p><p className="text-xs text-gray-500">{admin.email || admin.user_id}</p></td><td>{admin.tenant_nome || '—'}</td><td><span className={`rounded-full px-2 py-1 text-xs font-medium ${admin.active ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-600'}`}>{admin.active ? 'Ativo' : 'Inativo'}</span></td><td>{admin.created_at ? new Date(admin.created_at).toLocaleString('pt-BR') : '—'}</td><td className="max-w-[260px] truncate">{admin.notes || '—'}</td><td className="pr-4 text-right"><button disabled={saving || (admin.user_id === user?.id && admin.active)} onClick={() => toggleAdmin(admin, !admin.active)} className={`rounded-lg px-3 py-1.5 text-xs font-medium ${admin.active ? 'bg-red-50 text-red-700 hover:bg-red-100' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'}`}>{admin.active ? 'Desativar' : 'Reativar'}</button></td></tr>)}</tbody></table></div>
        {!admins.length && <div className="p-10 text-center text-sm text-gray-500">Nenhum administrador global cadastrado.</div>}
      </section>
    </div>
  )
}
