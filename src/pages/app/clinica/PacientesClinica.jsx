import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CreditCard, IdCard, Loader2, Plus, ShieldCheck, UserRound, UsersRound
} from 'lucide-react'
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
import { supabase } from '../../../lib/supabase/client'
import { integracaoTissService } from '../../../services/integracaoTissService'
import { criarPacienteClinica, listarPacientesClinica } from '../../../services/clinicaTissRuntimeService'

const vazio = {
  nome: '', cpf: '', cns: '', dataNascimento: '', sexo: '', telefone: '', email: '',
  convenioId: '', numeroCarteira: '', plano: '', validadeCarteira: '',
}

export default function PacientesClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [pacientes, setPacientes] = useState([])
  const [convenios, setConvenios] = useState([])
  const [busca, setBusca] = useState('')
  const [form, setForm] = useState(vazio)
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [checando, setChecando] = useState(null)

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const [lista, conv] = await Promise.all([
        listarPacientesClinica({ tenantId: tenantAtual.id }),
        supabase.from('convenios').select('id,nome,registro_ans,codigo_ans').eq('tenant_id', tenantAtual.id).eq('status', 'ativo').order('nome'),
      ])
      setPacientes(lista)
      if (conv.error) throw conv.error
      setConvenios(conv.data || [])
    } catch (error) {
      notify.error(error.message || 'Não foi possível carregar os pacientes.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    if (!termo) return pacientes
    return pacientes.filter((p) => [p.nome, p.nome_social, p.cpf, p.cns].filter(Boolean).join(' ').toLowerCase().includes(termo))
  }, [pacientes, busca])

  const totalBeneficiarios = useMemo(
    () => pacientes.reduce((total, paciente) => total + (paciente.clinica_beneficiarios?.length || 0), 0),
    [pacientes]
  )

  const salvar = async (event) => {
    event.preventDefault()
    setSalvando(true)
    try {
      const convenio = convenios.find((item) => item.id === form.convenioId)
      await criarPacienteClinica({
        tenantId: tenantAtual.id,
        unidadeId: unidadeAtual?.id || null,
        paciente: form,
        beneficiario: form.convenioId && form.numeroCarteira ? {
          convenioId: form.convenioId,
          numeroCarteira: form.numeroCarteira,
          plano: form.plano,
          validadeCarteira: form.validadeCarteira,
          registroAns: convenio?.registro_ans || convenio?.codigo_ans || null,
        } : null,
      })
      notify.success('Paciente cadastrado.')
      setForm(vazio)
      await carregar()
    } catch (error) {
      notify.error(error.message || 'Falha ao cadastrar paciente.')
    } finally {
      setSalvando(false)
    }
  }

  const verificarElegibilidade = async (paciente, beneficio) => {
    setChecando(beneficio.id)
    try {
      const resposta = await integracaoTissService.verificarElegibilidade(
        beneficio.convenio_id,
        beneficio.numero_carteira,
        {
          unidade_id: unidadeAtual?.id || undefined,
          nome_beneficiario: paciente.nome,
        },
      )
      if (resposta?.elegivel) notify.success('Beneficiário elegível na operadora.')
      else notify.error(resposta?.motivo_negativa || resposta?.resposta || 'Operadora não confirmou elegibilidade.')
    } catch (error) {
      notify.error(error.message || 'Falha ao verificar elegibilidade TISS.')
    } finally {
      setChecando(null)
    }
  }

  return (
    <ClinicPage>
      <ClinicaTissNav />

      <ClinicPageHeader
        title="Pacientes e beneficiários"
        description="Cadastro clínico centralizado com CPF, CNS, contatos, convênio, carteirinha e elegibilidade TISS."
        icon={UsersRound}
        meta={<ClinicStatusBadge tone="sky">Cadastro assistencial</ClinicStatusBadge>}
      />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <ClinicMetricCard label="Pacientes cadastrados" value={pacientes.length} hint="ativos no tenant atual" icon={UserRound} tone="sky" />
        <ClinicMetricCard label="Vínculos de convênio" value={totalBeneficiarios} hint="carteirinhas associadas" icon={CreditCard} tone="violet" />
        <ClinicMetricCard label="Convênios disponíveis" value={convenios.length} hint="aptos para cadastro" icon={ShieldCheck} tone="emerald" />
      </section>

      <ClinicPanel
        title="Novo paciente"
        description="Os dados assistenciais ficam separados da conciliação financeira, mas o vínculo com convênio alimenta o fluxo TISS."
        icon={Plus}
      >
        <form onSubmit={salvar} className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <input required className={clinicFieldClass} placeholder="Nome completo *" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
          <input className={clinicFieldClass} placeholder="CPF" value={form.cpf} onChange={(e) => setForm({ ...form, cpf: e.target.value })} />
          <input className={clinicFieldClass} placeholder="CNS" value={form.cns} onChange={(e) => setForm({ ...form, cns: e.target.value })} />
          <input type="date" className={clinicFieldClass} value={form.dataNascimento} onChange={(e) => setForm({ ...form, dataNascimento: e.target.value })} />
          <select className={clinicFieldClass} value={form.sexo} onChange={(e) => setForm({ ...form, sexo: e.target.value })}>
            <option value="">Sexo</option><option value="F">Feminino</option><option value="M">Masculino</option><option value="I">Ignorado/outro</option>
          </select>
          <input className={clinicFieldClass} placeholder="Telefone" value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} />
          <input type="email" className={clinicFieldClass} placeholder="E-mail" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <select className={clinicFieldClass} value={form.convenioId} onChange={(e) => setForm({ ...form, convenioId: e.target.value })}>
            <option value="">Convênio</option>{convenios.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
          <input className={clinicFieldClass} placeholder="Nº carteirinha" value={form.numeroCarteira} onChange={(e) => setForm({ ...form, numeroCarteira: e.target.value })} />
          <input className={clinicFieldClass} placeholder="Plano" value={form.plano} onChange={(e) => setForm({ ...form, plano: e.target.value })} />
          <input type="date" className={clinicFieldClass} value={form.validadeCarteira} onChange={(e) => setForm({ ...form, validadeCarteira: e.target.value })} />
          <button disabled={salvando} className={clinicPrimaryButtonClass}>
            {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Cadastrar paciente
          </button>
        </form>
      </ClinicPanel>

      <ClinicPanel
        title="Base de pacientes"
        description="Busca rápida por nome, CPF ou CNS, com os vínculos de beneficiário exibidos no mesmo card."
        icon={IdCard}
      >
        <ClinicSearch value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome, CPF ou CNS" />

        <div className="mt-4">
          {loading ? <ClinicLoading label="Carregando pacientes..." /> : filtrados.length ? (
            <div className="grid gap-3 xl:grid-cols-2">
              {filtrados.map((p) => (
                <article key={p.id} className="group overflow-hidden rounded-2xl border border-slate-200 bg-white transition-all hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-md">
                  <div className="flex flex-col justify-between gap-3 bg-gradient-to-r from-white to-slate-50/70 p-4 sm:flex-row sm:items-start">
                    <div className="flex min-w-0 gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 font-bold text-white shadow-sm">
                        {(p.nome || '?').slice(0, 1).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-950">{p.nome}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{p.cpf || 'CPF não informado'} · {p.cns ? `CNS ${p.cns}` : 'CNS não informado'}</p>
                      </div>
                    </div>
                    <ClinicStatusBadge tone="emerald">{p.status || 'ativo'}</ClinicStatusBadge>
                  </div>

                  <div className="space-y-2 border-t border-slate-100 p-4">
                    {(p.clinica_beneficiarios || []).map((b) => (
                      <div key={b.id} className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-3 sm:flex-row sm:items-center">
                        <div className="flex items-start gap-2">
                          <div className="rounded-xl bg-violet-50 p-2 text-violet-600 ring-1 ring-violet-100"><CreditCard className="h-4 w-4" /></div>
                          <div>
                            <p className="text-sm font-semibold text-slate-800">{b.convenios?.nome || 'Convênio'}</p>
                            <p className="mt-0.5 text-xs text-slate-500">Carteira {b.numero_carteira}{b.plano ? ` · ${b.plano}` : ''}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={checando === b.id}
                          onClick={() => verificarElegibilidade(p, b)}
                          className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold text-emerald-700 shadow-sm transition hover:bg-emerald-50 disabled:opacity-50"
                        >
                          {checando === b.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                          Verificar elegibilidade
                        </button>
                      </div>
                    ))}
                    {!p.clinica_beneficiarios?.length && (
                      <div className="rounded-xl border border-dashed border-slate-200 px-3 py-3 text-xs text-slate-400">Nenhum convênio vinculado.</div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <ClinicEmptyState title="Nenhum paciente encontrado" description="Cadastre um novo paciente ou ajuste o termo de busca." icon={UsersRound} />
          )}
        </div>
      </ClinicPanel>
    </ClinicPage>
  )
}
