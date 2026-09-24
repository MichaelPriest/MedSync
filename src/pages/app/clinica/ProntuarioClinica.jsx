import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  BookOpen, FileText, Loader2, Plus, ScrollText, Stethoscope, UserRound
} from 'lucide-react'
import ClinicaTissNav from '../../../components/clinica/ClinicaTissNav'
import {
  ClinicEmptyState,
  ClinicLoading,
  ClinicMetricCard,
  ClinicPage,
  ClinicPageHeader,
  ClinicPanel,
  ClinicStatusBadge,
  clinicFieldClass,
  clinicPrimaryButtonClass,
} from '../../../components/clinica/ClinicUI'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import {
  listarAtendimentosClinica,
  listarEvolucoesClinica,
  registrarEvolucaoClinica
} from '../../../services/clinicaTissRuntimeService'

export default function ProntuarioClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [atendimentos, setAtendimentos] = useState([])
  const [atendimentoId, setAtendimentoId] = useState('')
  const [evolucoes, setEvolucoes] = useState([])
  const [conteudo, setConteudo] = useState('')
  const [tipo, setTipo] = useState('evolucao')
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)

  const carregarAtendimentos = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      setAtendimentos(await listarAtendimentosClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }))
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar atendimentos.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id])

  useEffect(() => { void carregarAtendimentos() }, [carregarAtendimentos])

  const atendimentoSelecionado = useMemo(
    () => atendimentos.find((a) => a.id === atendimentoId) || null,
    [atendimentos, atendimentoId]
  )

  const abrirProntuario = async (id) => {
    setAtendimentoId(id)
    try {
      setEvolucoes(await listarEvolucoesClinica({ tenantId: tenantAtual.id, atendimentoId: id }))
    } catch (error) {
      notify.error(error.message || 'Falha ao abrir prontuário.')
    }
  }

  const registrar = async (event) => {
    event.preventDefault()
    if (!atendimentoId) return notify.error('Selecione um atendimento.')
    const atendimento = atendimentos.find((a) => a.id === atendimentoId)
    setSalvando(true)
    try {
      await registrarEvolucaoClinica({
        tenantId: tenantAtual.id,
        atendimentoId,
        profissionalId: atendimento?.profissional_id || null,
        tipo,
        conteudo,
      })
      setConteudo('')
      notify.success('Registro clínico incluído no prontuário.')
      setEvolucoes(await listarEvolucoesClinica({ tenantId: tenantAtual.id, atendimentoId }))
    } catch (error) {
      notify.error(error.message || 'Falha ao registrar evolução.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <ClinicPage>
      <ClinicaTissNav />

      <ClinicPageHeader
        title="Prontuário e evoluções"
        description="Documentação clínica interna do atendimento, separada dos dados transmitidos nas mensagens TISS."
        icon={BookOpen}
        meta={<ClinicStatusBadge tone="violet">Registro assistencial</ClinicStatusBadge>}
      />

      <section className="grid gap-4 sm:grid-cols-3">
        <ClinicMetricCard label="Atendimentos" value={atendimentos.length} hint="disponíveis para prontuário" icon={Stethoscope} tone="sky" />
        <ClinicMetricCard label="Registros abertos" value={evolucoes.length} hint="no atendimento selecionado" icon={ScrollText} tone="violet" />
        <ClinicMetricCard label="Paciente atual" value={atendimentoSelecionado?.clinica_pacientes?.nome || '—'} hint={atendimentoSelecionado?.codigo_atendimento || 'selecione um atendimento'} icon={UserRound} tone="emerald" />
      </section>

      <div className="grid gap-5 xl:grid-cols-[390px_minmax(0,1fr)]">
        <ClinicPanel
          title="Atendimentos"
          description="Selecione um atendimento para abrir a linha clínica."
          icon={Stethoscope}
          contentClassName="p-3 sm:p-3"
        >
          {loading ? <ClinicLoading label="Carregando atendimentos..." /> : atendimentos.length ? (
            <div className="max-h-[680px] space-y-2 overflow-y-auto pr-1">
              {atendimentos.map((a) => {
                const active = atendimentoId === a.id
                return (
                  <button
                    key={a.id}
                    onClick={() => abrirProntuario(a.id)}
                    className={`w-full rounded-2xl border p-3 text-left transition-all ${active
                      ? 'border-sky-300 bg-gradient-to-r from-sky-50 to-indigo-50 shadow-sm ring-2 ring-sky-100'
                      : 'border-slate-200 bg-white hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-sm'}`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${active ? 'bg-gradient-to-br from-sky-500 to-indigo-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                        <UserRound className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-950">{a.clinica_pacientes?.nome}</p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">{a.codigo_atendimento} · {a.clinica_profissionais?.nome || 'Sem profissional'}</p>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          ) : (
            <ClinicEmptyState title="Nenhum atendimento" description="Os atendimentos clínicos aparecerão aqui para evolução." icon={Stethoscope} />
          )}
        </ClinicPanel>

        <ClinicPanel
          title={atendimentoSelecionado ? atendimentoSelecionado.clinica_pacientes?.nome : 'Linha clínica'}
          description={atendimentoSelecionado
            ? `${atendimentoSelecionado.codigo_atendimento} · ${atendimentoSelecionado.clinica_profissionais?.nome || 'Equipe clínica'}`
            : 'Selecione um atendimento para consultar e registrar evoluções.'}
          icon={FileText}
        >
          {!atendimentoId ? (
            <ClinicEmptyState title="Selecione um atendimento" description="A linha clínica e o formulário de evolução serão exibidos aqui." icon={BookOpen} />
          ) : (
            <>
              <form onSubmit={registrar} className="rounded-2xl border border-sky-100 bg-gradient-to-br from-sky-50/80 to-indigo-50/60 p-4">
                <div className="mb-3 flex items-center gap-2">
                  <div className="rounded-xl bg-white p-2 text-sky-600 shadow-sm ring-1 ring-sky-100"><Stethoscope className="h-4 w-4" /></div>
                  <div>
                    <h3 className="font-semibold text-slate-900">Novo registro clínico</h3>
                    <p className="text-xs text-slate-500">Evolução, anamnese, observação ou conduta.</p>
                  </div>
                </div>
                <div className="grid gap-3 md:grid-cols-[220px_minmax(0,1fr)]">
                  <select className={clinicFieldClass} value={tipo} onChange={(e) => setTipo(e.target.value)}>
                    <option value="evolucao">Evolução</option>
                    <option value="anamnese">Anamnese</option>
                    <option value="observacao">Observação</option>
                    <option value="conduta">Conduta</option>
                  </select>
                  <textarea required rows={5} className={clinicFieldClass} placeholder="Descrição clínica" value={conteudo} onChange={(e) => setConteudo(e.target.value)} />
                </div>
                <button disabled={salvando} className={`${clinicPrimaryButtonClass} mt-3`}>
                  {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  Registrar no prontuário
                </button>
              </form>

              <div className="mt-5">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-semibold text-slate-900">Linha do tempo clínica</h3>
                  <ClinicStatusBadge tone="sky">{evolucoes.length} registro(s)</ClinicStatusBadge>
                </div>
                {evolucoes.length ? (
                  <div className="relative space-y-3 before:absolute before:left-[19px] before:top-3 before:h-[calc(100%-24px)] before:w-px before:bg-slate-200">
                    {evolucoes.map((e) => (
                      <article key={e.id} className="relative pl-11">
                        <span className="absolute left-3 top-4 h-3 w-3 rounded-full border-2 border-white bg-sky-500 shadow ring-2 ring-sky-100" />
                        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                            <ClinicStatusBadge tone="sky">{e.tipo}</ClinicStatusBadge>
                            <p className="text-xs text-slate-400">{new Date(e.created_at).toLocaleString('pt-BR')}</p>
                          </div>
                          <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">{e.conteudo}</p>
                          <p className="mt-3 text-xs font-medium text-slate-500">{e.clinica_profissionais?.nome || 'Equipe clínica'}</p>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <ClinicEmptyState title="Nenhuma evolução registrada" description="Use o formulário acima para iniciar a linha clínica deste atendimento." icon={ScrollText} />
                )}
              </div>
            </>
          )}
        </ClinicPanel>
      </div>
    </ClinicPage>
  )
}
