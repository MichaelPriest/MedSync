import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, BadgeCheck, Loader2, MoreHorizontal, Plus, ShieldCheck, Stethoscope, UserCog } from 'lucide-react'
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
import { listarDominioTussClinica } from '../../../services/clinicaCadastrosService'
import { criarProfissionalClinica, listarProfissionaisClinica } from '../../../services/clinicaTissRuntimeService'

const vazio = {
  nome: '', cpf: '', conselho: '', codigoConselhoAns: '', numeroConselho: '',
  ufConselho: '', cbo: '', especialidade: '', codigoPrestador: '', habilitadoTiss: false,
}

const CONSELHO_SIGLA = {
  '01':'CRESS','02':'COREN','03':'CRF','04':'CREFONO','05':'CREFITO',
  '06':'CRM','07':'CRN','08':'CRO','09':'CRP','10':'OUTROS','11':'CRBIO',
  '12':'CRBM','13':'CREF','14':'CRMV','15':'CRTR',
}

const UFS = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO']

export default function ProfissionaisClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [lista, setLista] = useState([])
  const [cbos, setCbos] = useState([])
  const [conselhos, setConselhos] = useState([])
  const [form, setForm] = useState(vazio)
  const [busca, setBusca] = useState('')
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const [profissionais, tuss24, tuss26] = await Promise.all([
        listarProfissionaisClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
        listarDominioTussClinica(24),
        listarDominioTussClinica(26),
      ])
      setLista(profissionais)
      setCbos(tuss24)
      setConselhos(tuss26)
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar profissionais.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  const selecionarCbo = (codigo) => {
    const option = cbos.find((row) => row.codigo === codigo)
    setForm((current) => ({
      ...current,
      cbo: codigo,
      especialidade: option?.display || current.especialidade,
    }))
  }

  const selecionarConselho = (codigo) => {
    setForm((current) => ({
      ...current,
      codigoConselhoAns: codigo,
      conselho: CONSELHO_SIGLA[codigo] || '',
    }))
  }

  const salvar = async (event) => {
    event.preventDefault()
    setSalvando(true)
    try {
      await criarProfissionalClinica({
        tenantId: tenantAtual.id,
        unidadeId: unidadeAtual?.id || null,
        profissional: form,
      })
      setModalOpen(false)
      setForm(vazio)
      await carregar()
      await clinicSuccess(
        'Profissional cadastrado!',
        form.habilitadoTiss
          ? 'O cadastro passou pela validação regulatória TISS de CBO, conselho e UF.'
          : 'O profissional foi cadastrado sem habilitação TISS; ela pode ser configurada quando houver dados regulatórios completos.',
      )
    } catch (error) {
      notify.error(error.message || 'Falha ao cadastrar profissional.')
    } finally {
      setSalvando(false)
    }
  }

  const filtrados = useMemo(
    () => lista.filter((p) =>
      [p.nome, p.cbo, p.especialidade, p.numero_conselho, p.conselho]
        .filter(Boolean).join(' ').toLowerCase().includes(busca.toLowerCase())
    ),
    [lista, busca]
  )

  const habilitados = useMemo(() => lista.filter((p) => p.habilitado_tiss).length, [lista])
  const pendentesTiss = useMemo(() => lista.filter((p) => !p.habilitado_tiss).length, [lista])

  return (
    <ClinicPage>
      <ClinicPageHeader
        title="Profissionais"
        description="Equipe clínica com CBO TUSS 24, conselho TUSS 26 e habilitação regulatória separada do cadastro administrativo."
        icon={Stethoscope}
        eyebrow="Profissionais › Lista"
        actions={
          <button type="button" onClick={() => { setForm(vazio); setModalOpen(true) }} className={clinicPrimaryButtonClass}>
            <Plus className="h-4 w-4" />Novo profissional
          </button>
        }
      />

      <section className="grid gap-3 sm:grid-cols-3">
        <ClinicMetricCard label="Profissionais cadastrados" value={lista.length} hint="equipe da unidade" icon={UserCog} tone="sky" />
        <ClinicMetricCard label="Habilitados para TISS" value={habilitados} hint="cadastro regulatório completo" icon={BadgeCheck} tone="emerald" />
        <ClinicMetricCard label="Pendentes para TISS" value={pendentesTiss} hint="não impede uso administrativo" icon={AlertTriangle} tone="amber" />
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_3px_16px_rgba(15,23,42,0.035)]">
        <div className="border-b border-slate-100 p-4">
          <ClinicSearch value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar profissional, CBO, especialidade ou conselho..." />
        </div>

        {loading ? <ClinicLoading label="Carregando profissionais..." /> : filtrados.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left">
              <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3">Profissional</th>
                  <th className="px-3 py-3">Especialidade / ocupação</th>
                  <th className="px-3 py-3">CBO TUSS 24</th>
                  <th className="px-3 py-3">Conselho TUSS 26</th>
                  <th className="px-3 py-3">Código prestador</th>
                  <th className="px-3 py-3">Status TISS</th>
                  <th className="w-12 px-3 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtrados.map((p) => (
                  <tr key={p.id} className="bg-white transition hover:bg-blue-50/40">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-50 text-[#0757f2]"><Stethoscope className="h-4 w-4" /></div>
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{p.nome}</p>
                          <p className="text-[10px] text-slate-400">{p.cpf || 'CPF não informado'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-600">{p.especialidade || '—'}</td>
                    <td className="px-3 py-3 text-xs font-semibold text-slate-800">{p.cbo || '—'}</td>
                    <td className="px-3 py-3 text-xs text-slate-600">
                      {p.codigo_conselho_ans ? `${p.codigo_conselho_ans} · ${p.conselho || 'Conselho'}` : (p.conselho || '—')}
                      {p.numero_conselho ? <span className="block text-[10px] text-slate-400">{p.numero_conselho}{p.uf_conselho ? `/${p.uf_conselho}` : ''}</span> : null}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-600">{p.codigo_prestador || '—'}</td>
                    <td className="px-3 py-3">
                      <ClinicStatusBadge tone={p.habilitado_tiss ? 'emerald' : 'amber'}>
                        {p.habilitado_tiss ? 'Pronto TISS' : 'Não habilitado'}
                      </ClinicStatusBadge>
                    </td>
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
        description="Dados administrativos e habilitação TISS ficam separados para não inventar informação regulatória."
        size="xl"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className={clinicSecondaryButtonClass}>Cancelar</button>
            <button type="submit" form="clinic-new-professional" disabled={salvando} className={clinicPrimaryButtonClass}>
              {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}Cadastrar profissional
            </button>
          </div>
        }
      >
        <form id="clinic-new-professional" onSubmit={salvar} className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            <input required className={`${clinicFieldClass} md:col-span-2`} placeholder="Nome completo *" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
            <input className={clinicFieldClass} placeholder="CPF" value={form.cpf} onChange={(e) => setForm({ ...form, cpf: e.target.value })} />
            <input className={clinicFieldClass} placeholder="Código do prestador na operadora" value={form.codigoPrestador} onChange={(e) => setForm({ ...form, codigoPrestador: e.target.value })} />
          </div>

          <label className={`flex cursor-pointer items-start justify-between gap-4 rounded-xl border p-4 ${form.habilitadoTiss ? 'border-emerald-200 bg-emerald-50/50' : 'border-slate-200 bg-slate-50/50'}`}>
            <div className="flex gap-3">
              <ShieldCheck className={`mt-0.5 h-5 w-5 ${form.habilitadoTiss ? 'text-emerald-600' : 'text-slate-400'}`} />
              <div>
                <p className="text-sm font-bold text-slate-900">Habilitado para uso profissional no TISS</p>
                <p className="mt-1 text-xs leading-5 text-slate-500">Ative somente quando CBO, conselho, número e UF forem dados reais e completos.</p>
              </div>
            </div>
            <input type="checkbox" checked={form.habilitadoTiss} onChange={(e) => setForm({ ...form, habilitadoTiss: e.target.checked })} className="mt-1 h-5 w-5 rounded border-slate-300 text-emerald-600" />
          </label>

          <div className="grid gap-3 md:grid-cols-2">
            <label className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-600">CBO — TUSS 24{form.habilitadoTiss ? ' *' : ''}</span>
              <select required={form.habilitadoTiss} className={clinicFieldClass} value={form.cbo} onChange={(e) => selecionarCbo(e.target.value)}>
                <option value="">Selecione o CBO oficial</option>
                {cbos.filter((row) => row.codigo !== '999999').map((row) => <option key={row.conceito_id} value={row.codigo}>{row.codigo} · {row.display}</option>)}
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-600">Especialidade / ocupação vinculada</span>
              <input readOnly className={`${clinicFieldClass} bg-slate-50`} value={form.especialidade} placeholder="Preenchida pelo CBO" />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-600">Conselho — TUSS 26{form.habilitadoTiss ? ' *' : ''}</span>
              <select required={form.habilitadoTiss} className={clinicFieldClass} value={form.codigoConselhoAns} onChange={(e) => selecionarConselho(e.target.value)}>
                <option value="">Selecione o conselho oficial</option>
                {conselhos.map((row) => <option key={row.conceito_id} value={row.codigo}>{row.codigo} · {row.display}</option>)}
              </select>
            </label>

            <input required={form.habilitadoTiss} className={clinicFieldClass} placeholder="Número do conselho" value={form.numeroConselho} onChange={(e) => setForm({ ...form, numeroConselho: e.target.value })} />

            <select required={form.habilitadoTiss} className={clinicFieldClass} value={form.ufConselho} onChange={(e) => setForm({ ...form, ufConselho: e.target.value })}>
              <option value="">UF do conselho</option>
              {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
            </select>
          </div>
        </form>
      </ClinicModal>
    </ClinicPage>
  )
}
