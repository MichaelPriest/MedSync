import { useCallback, useEffect, useMemo, useState } from 'react'
import { BadgeCheck, BriefcaseMedical, Loader2, Plus, Stethoscope, UserRoundCheck } from 'lucide-react'
import ClinicaTissNav from '../../../components/clinica/ClinicaTissNav'
import {
  ClinicEmptyState,
  ClinicLoading,
  ClinicMetricCard,
  ClinicPage,
  ClinicPageHeader,
  ClinicPanel,
  ClinicSearch,
  ClinicStatusBadge,
  clinicFieldClass,
  clinicPrimaryButtonClass,
} from '../../../components/clinica/ClinicUI'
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

  const filtrados = useMemo(
    () => lista.filter((p) => [p.nome, p.cbo, p.especialidade, p.numero_conselho].filter(Boolean).join(' ').toLowerCase().includes(busca.toLowerCase())),
    [lista, busca]
  )
  const comCbo = useMemo(() => lista.filter((p) => p.cbo).length, [lista])
  const especialidades = useMemo(() => new Set(lista.map((p) => p.especialidade).filter(Boolean)).size, [lista])

  return (
    <ClinicPage>
      <ClinicaTissNav />

      <ClinicPageHeader
        title="Profissionais e CBO"
        description="Equipe clínica usada como solicitante e executante nas guias TISS, com conselho, especialidade, CBO e código do prestador."
        icon={Stethoscope}
        meta={<ClinicStatusBadge tone="violet">Equipe assistencial</ClinicStatusBadge>}
      />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <ClinicMetricCard label="Profissionais" value={lista.length} hint="cadastrados na unidade" icon={UserRoundCheck} tone="sky" />
        <ClinicMetricCard label="Com CBO" value={comCbo} hint="aptos para composição TISS" icon={BadgeCheck} tone="emerald" />
        <ClinicMetricCard label="Especialidades" value={especialidades} hint="áreas distintas cadastradas" icon={BriefcaseMedical} tone="violet" />
      </section>

      <ClinicPanel
        title="Cadastrar profissional"
        description="Mantenha CBO, conselho e código do prestador consistentes para evitar rejeições em guias TISS."
        icon={Plus}
      >
        <form onSubmit={salvar} className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <input required className={clinicFieldClass} placeholder="Nome *" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
          <input className={clinicFieldClass} placeholder="CPF" value={form.cpf} onChange={(e) => setForm({ ...form, cpf: e.target.value })} />
          <input className={clinicFieldClass} placeholder="Conselho (CRM/CREFONO...)" value={form.conselho} onChange={(e) => setForm({ ...form, conselho: e.target.value })} />
          <input className={clinicFieldClass} placeholder="Número do conselho" value={form.numeroConselho} onChange={(e) => setForm({ ...form, numeroConselho: e.target.value })} />
          <input maxLength={2} className={clinicFieldClass} placeholder="UF" value={form.ufConselho} onChange={(e) => setForm({ ...form, ufConselho: e.target.value.toUpperCase() })} />
          <input className={clinicFieldClass} placeholder="CBO *" value={form.cbo} onChange={(e) => setForm({ ...form, cbo: e.target.value })} />
          <input className={clinicFieldClass} placeholder="Especialidade" value={form.especialidade} onChange={(e) => setForm({ ...form, especialidade: e.target.value })} />
          <input className={clinicFieldClass} placeholder="Código prestador operadora" value={form.codigoPrestador} onChange={(e) => setForm({ ...form, codigoPrestador: e.target.value })} />
          <button disabled={salvando} className={`${clinicPrimaryButtonClass} xl:col-span-4`}>
            {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Cadastrar profissional
          </button>
        </form>
      </ClinicPanel>

      <ClinicPanel
        title="Equipe cadastrada"
        description="Visualização compacta com foco em especialidade, CBO e conselho profissional."
        icon={Stethoscope}
      >
        <ClinicSearch value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar profissional, CBO, especialidade ou conselho" />

        <div className="mt-4">
          {loading ? <ClinicLoading label="Carregando profissionais..." /> : filtrados.length ? (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {filtrados.map((p) => (
                <article key={p.id} className="group rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-slate-50/60 p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-md">
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm">
                      <Stethoscope className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-slate-950">{p.nome}</p>
                      <p className="mt-0.5 truncate text-sm text-slate-500">{p.especialidade || 'Especialidade não informada'}</p>
                    </div>
                    <ClinicStatusBadge tone={p.cbo ? 'emerald' : 'amber'}>{p.cbo ? 'CBO OK' : 'CBO pendente'}</ClinicStatusBadge>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">CBO</p>
                      <p className="mt-1 text-sm font-semibold text-slate-800">{p.cbo || 'Pendente'}</p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Conselho</p>
                      <p className="mt-1 truncate text-sm font-semibold text-slate-800">{p.conselho || '—'} {p.numero_conselho || ''}</p>
                    </div>
                  </div>
                  {p.codigo_prestador_operadora && (
                    <p className="mt-3 text-xs text-slate-500">Código prestador: <strong className="text-slate-700">{p.codigo_prestador_operadora}</strong></p>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <ClinicEmptyState title="Nenhum profissional encontrado" description="Cadastre um profissional ou ajuste o termo de busca." icon={Stethoscope} />
          )}
        </div>
      </ClinicPanel>
    </ClinicPage>
  )
}
