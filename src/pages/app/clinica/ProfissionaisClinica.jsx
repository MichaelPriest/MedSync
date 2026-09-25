import { useCallback, useEffect, useMemo, useState } from 'react'
import { BadgeCheck, Loader2, MoreHorizontal, Plus, Stethoscope, UserCog } from 'lucide-react'
import {
  ClinicEmptyState,
  ClinicLoading,
  ClinicMetricCard,
  ClinicPage,
  ClinicPageHeader,
  ClinicSearch,
  ClinicStatusBadge,
  clinicFieldClass,
  clinicPrimaryButtonClass,
  clinicSecondaryButtonClass,
} from '../../../components/clinica/ClinicUI'
import { ClinicModal } from '../../../components/clinica/ClinicOverlay'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { clinicSuccess } from '../../../lib/clinicFeedback'
import { criarProfissionalClinica, listarProfissionaisClinica } from '../../../services/clinicaTissRuntimeService'

const vazio = { nome: '', cpf: '', conselho: '', numeroConselho: '', ufConselho: '', cbo: '', especialidade: '', codigoPrestador: '' }

export default function ProfissionaisClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [lista, setLista] = useState([])
  const [form, setForm] = useState(vazio)
  const [busca, setBusca] = useState('')
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)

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
      setModalOpen(false)
      setForm(vazio)
      await carregar()
      await clinicSuccess('Profissional cadastrado!', 'O profissional já está disponível para agenda, atendimento e composição TISS.')
    } catch (error) {
      notify.error(error.message || 'Falha ao cadastrar profissional.')
    } finally {
      setSalvando(false)
    }
  }

  const filtrados = useMemo(
    () => lista.filter((p) => [p.nome, p.cbo, p.especialidade, p.numero_conselho].filter(Boolean).join(' ').toLowerCase().includes(busca.toLowerCase())),
    [lista, busca]
  )
  const comCbo = useMemo(() => lista.filter((p) => p.cbo).length, [lista])
  const especialidades = useMemo(() => new Set(lista.map((p) => p.especialidade).filter(Boolean)).size, [lista])

  return (
    <ClinicPage>
      <ClinicPageHeader
        title="Profissionais"
        description="Gerencie a equipe clínica, especialidades, conselhos e CBO usados no atendimento e nas guias TISS."
        icon={Stethoscope}
        eyebrow="Profissionais › Lista"
        actions={<button type="button" onClick={() => { setForm(vazio); setModalOpen(true) }} className={clinicPrimaryButtonClass}><Plus className="h-4 w-4" />Novo profissional</button>}
      />

      <section className="grid gap-3 sm:grid-cols-3">
        <ClinicMetricCard label="Profissionais cadastrados" value={lista.length} hint="equipe da unidade" icon={UserCog} tone="sky" />
        <ClinicMetricCard label="Com CBO válido" value={comCbo} hint="aptos para composição TISS" icon={BadgeCheck} tone="emerald" />
        <ClinicMetricCard label="Especialidades" value={especialidades} hint="áreas distintas" icon={Stethoscope} tone="violet" />
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_3px_16px_rgba(15,23,42,0.035)]">
        <div className="border-b border-slate-100 p-4">
          <ClinicSearch value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar profissional, CBO, especialidade ou conselho..." />
        </div>

        {loading ? <ClinicLoading label="Carregando profissionais..." /> : filtrados.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] border-collapse text-left">
              <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <tr><th className="px-4 py-3">Profissional</th><th className="px-3 py-3">Especialidade</th><th className="px-3 py-3">CBO</th><th className="px-3 py-3">Conselho</th><th className="px-3 py-3">Código prestador</th><th className="px-3 py-3">Status TISS</th><th className="w-12 px-3 py-3"></th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtrados.map((p) => (
                  <tr key={p.id} className="bg-white transition hover:bg-blue-50/40">
                    <td className="px-4 py-3"><div className="flex items-center gap-3"><div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-50 text-[#0757f2]"><Stethoscope className="h-4 w-4" /></div><div><p className="text-sm font-semibold text-slate-900">{p.nome}</p><p className="text-[10px] text-slate-400">{p.cpf || 'CPF não informado'}</p></div></div></td>
                    <td className="px-3 py-3 text-xs text-slate-600">{p.especialidade || '—'}</td>
                    <td className="px-3 py-3 text-xs font-semibold text-slate-800">{p.cbo || 'Pendente'}</td>
                    <td className="px-3 py-3 text-xs text-slate-600">{p.conselho || '—'} {p.numero_conselho || ''}{p.uf_conselho ? `/${p.uf_conselho}` : ''}</td>
                    <td className="px-3 py-3 text-xs text-slate-600">{p.codigo_prestador_operadora || '—'}</td>
                    <td className="px-3 py-3"><ClinicStatusBadge tone={p.cbo ? 'emerald' : 'amber'}>{p.cbo ? 'CBO OK' : 'CBO pendente'}</ClinicStatusBadge></td>
                    <td className="px-3 py-3"><button type="button" className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-400"><MoreHorizontal className="h-4 w-4" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <ClinicEmptyState title="Nenhum profissional encontrado" description="Cadastre um profissional ou ajuste a busca." icon={Stethoscope} />}
      </section>

      <ClinicModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Cadastrar profissional"
        description="Mantenha conselho, especialidade e CBO consistentes para o fluxo TISS."
        size="xl"
        footer={<div className="flex justify-end gap-2"><button type="button" onClick={() => setModalOpen(false)} className={clinicSecondaryButtonClass}>Cancelar</button><button type="submit" form="clinic-new-professional" disabled={salvando} className={clinicPrimaryButtonClass}>{salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}Cadastrar profissional</button></div>}
      >
        <form id="clinic-new-professional" onSubmit={salvar} className="grid gap-3 md:grid-cols-2">
          <input required className={`${clinicFieldClass} md:col-span-2`} placeholder="Nome completo *" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
          <input className={clinicFieldClass} placeholder="CPF" value={form.cpf} onChange={(e) => setForm({ ...form, cpf: e.target.value })} />
          <input className={clinicFieldClass} placeholder="Especialidade" value={form.especialidade} onChange={(e) => setForm({ ...form, especialidade: e.target.value })} />
          <input className={clinicFieldClass} placeholder="Conselho (CRM, CREFONO...)" value={form.conselho} onChange={(e) => setForm({ ...form, conselho: e.target.value })} />
          <input className={clinicFieldClass} placeholder="Número do conselho" value={form.numeroConselho} onChange={(e) => setForm({ ...form, numeroConselho: e.target.value })} />
          <input maxLength={2} className={clinicFieldClass} placeholder="UF do conselho" value={form.ufConselho} onChange={(e) => setForm({ ...form, ufConselho: e.target.value.toUpperCase() })} />
          <input required className={clinicFieldClass} placeholder="CBO *" value={form.cbo} onChange={(e) => setForm({ ...form, cbo: e.target.value })} />
          <input className={`${clinicFieldClass} md:col-span-2`} placeholder="Código do prestador na operadora" value={form.codigoPrestador} onChange={(e) => setForm({ ...form, codigoPrestador: e.target.value })} />
        </form>
      </ClinicModal>
    </ClinicPage>
  )
}
