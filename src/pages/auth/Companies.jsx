import Swal from 'sweetalert2'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { Building2, ChevronRight } from 'lucide-react'
import { eligibleCompanies, companyDestination } from '../../utils/accessArea'
import { useAuth } from '../../contexts/AuthContext'
import { primaryClient, openCompany, supabase } from '../../lib/supabase/client'

export function CompanyPicker() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const switching = params.has('trocar')
  const subscriber = params.get('acesso') === 'assinante'
  const destination = companyDestination(subscriber)
  const [rows, setRows] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let live = true
    setRows([])
    setError('')
    primaryClient.rpc('minhas_empresas_medsync').then(({ data, error }) => {
      if (!live) return
      if (error || !data?.length) return setError('Não foi possível confirmar suas empresas. Verifique seu acesso.')
      const eligible = eligibleCompanies(data, subscriber)
      if (!eligible.length) return setError('Sua conta não administra nenhuma empresa com acesso ao portal do assinante.')
      if (!switching && eligible.length === 1 && eligible[0].perfil === user.id) {
        navigate(destination, { replace: true })
      } else setRows(eligible)
    })
    return () => { live = false }
  }, [navigate, switching, subscriber, destination, user.id])

  async function choose(row) {
    if (row.perfil === user.id) return navigate(destination, { replace: true })
    setBusy(true)
    setError('')
    try { await openCompany(row, destination) }
    catch (err) { setError(err.message); setBusy(false) }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-slate-100 p-4">
      <section className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-lg">
        <p className="font-bold text-blue-700">{subscriber ? 'MedSync · Portal do assinante' : 'MedSync'}</p>
        <h1 className="my-4 text-2xl font-bold text-slate-900">{switching ? 'Trocar empresa' : 'Escolha uma empresa'}</h1>
        {error && <p role="alert" className="my-4 text-red-700">{error} <button className="underline" onClick={() => window.location.reload()}>Tentar novamente</button></p>}
        {!error && !rows.length && <p role="status">Consultando empresas…</p>}
        {rows.map(row => (
          <button key={row.perfil} disabled={busy} onClick={() => choose(row)}
            className="mb-3 flex w-full items-center gap-3 rounded-xl border p-4 text-left hover:border-sky-500 disabled:opacity-50">
            <Building2 className="shrink-0 text-blue-600" />
            <span className="min-w-0 flex-1 break-words font-semibold">{row.nome}
              <span className="block text-sm font-normal text-slate-600">{(row.papel || 'usuario').replaceAll('_', ' ')}{row.perfil === user.id && switching ? ' · Atual' : ''}</span>
            </span>
            <ChevronRight className="shrink-0" />
          </button>
        ))}
        {busy && <p role="status">Abrindo empresa…</p>}
        {subscriber && <Link className="block mt-4 text-sm font-semibold text-blue-700" to="/escolher-empresa?trocar=1">Acessar o sistema</Link>}
        <button disabled={busy} className="mt-4 text-sm text-blue-700" onClick={() => void logout()}>Sair da conta</button>
      </section>
    </main>
  )
}

export function CompanyAdmin() {
  const [tenants, setTenants] = useState([])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    supabase.from('tenants').select('id,nome').order('nome').then(({ data, error }) => {
      if (error) setMessage('Falha ao consultar empresas.')
      else setTenants(data || [])
    })
  }, [])
  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const body = Object.fromEntries(new FormData(form))
    const nome = tenants.find(t => t.id === body.empresa)?.nome
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      const confirmation = await Swal.fire({
        title: 'Confirmar alteração de vínculo?',
        text: `${body.action === 'grant' ? 'Vincular como ' + body.role : 'Desativar acesso'} — ${body.email} em ${nome}?`,
        icon: 'warning', showCancelButton: true, confirmButtonText: 'Confirmar', cancelButtonText: 'Cancelar',
      })
      if (!confirmation.isConfirmed) return
      const { data, error } = await supabase.functions.invoke('empresas-login', { body })
      if (error || !data?.ok) throw new Error(error?.message || 'Falha ao alterar vínculo.')
      form.reset()
      setMessage('Vínculo atualizado.')
    } catch (err) { setMessage(err.message) }
    finally { setBusy(false) }
  }
  const field = 'mt-1 block w-full rounded-lg border bg-white p-3'
  return (
    <form onSubmit={submit} className="mx-auto my-8 max-w-xl space-y-5 rounded-xl bg-white p-6 shadow">
      <h1 className="text-xl font-bold">Vínculos de empresas</h1>
      <p>Use o e-mail confirmado da conta principal e escolha uma empresa adicional.</p>
      <label className="block">E-mail principal<input required type="email" name="email" className={field} /></label>
      <label className="block">Empresa adicional<select name="empresa" required className={field}>
        <option value="">Selecione</option>
        {tenants.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}
      </select></label>
      <label className="block">Perfil para novo vínculo<select name="role" className={field}>
        <option value="usuario">Usuário</option><option value="financeiro">Financeiro</option><option value="admin_grupo">Administrador da empresa</option>
      </select></label>
      <label className="block">Operação<select name="action" className={field}>
        <option value="grant">Criar vínculo</option><option value="revoke">Desativar vínculo</option>
      </select></label>
      <button disabled={busy} className="rounded-xl bg-blue-700 px-5 py-3 text-white">{busy ? 'Salvando…' : 'Confirmar'}</button>
      <p role="status">{message}</p>
    </form>
  )
}
