import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  BookOpen, FileText, Loader2, Plus, Stethoscope, UserRound
} from 'lucide-react'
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
  clinicSecondaryButtonClass,
} from '../../../components/clinica/ClinicUI'
import { ClinicModal, ClinicTabs } from '../../../components/clinica/ClinicOverlay'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { clinicSuccess } from '../../../lib/clinicFeedback'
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
  const [modalOpen, setModalOpen] = useState(false)
  const [tab, setTab] = useState('timeline')

  const carregarAtendimentos = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const rows = await listarAtendimentosClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null })
      setAtendimentos(rows)
      if (!atendimentoId && rows?.[0]?.id) {
        setAtendimentoId(rows[0].id)
        setEvolucoes(await listarEvolucoesClinica({ tenantId: tenantAtual.id, atendimentoId: rows[0].id }))
      }
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar atendimentos.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id, atendimentoId])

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
      setModalOpen(false)
      setEvolucoes(await listarEvolucoesClinica({ tenantId: tenantAtual.id, atendimentoId }))
      await clinicSuccess('Registro salvo no prontuário!', 'A evolução foi adicionada à linha do tempo clínica.')
    } catch (error) {
      notify.error(error.message || 'Falha ao registrar evolução.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <ClinicPage>
      <ClinicPageHeader
        title="Prontuário clínico"
        description="Linha do tempo assistencial completa, com evoluções organizadas por atendimento e profissional."
        icon={BookOpen}
        meta={<ClinicStatusBadge tone="violet">Registro assistencial</ClinicStatusBadge>}
        actions={
          <button type="button" disabled={!atendimentoId} onClick={() => setModalOpen(true)} className={clinicPrimaryButtonClass}>
            <Plus className="h-4 w-4" />Nova evolução
          </button>
        }
      />

      <section className="grid gap-4 sm:grid-cols-3">
        <ClinicMetricCard label="Atendimentos" value={atendimentos.length} hint="disponíveis para prontuário" icon={Stethoscope} tone="sky" />
        <ClinicMetricCard label="Registros" value={evolucoes.length} hint="no atendimento selecionado" icon={FileText} tone="violet" />
        <ClinicMetricCard label="Paciente atual" value={atendimentoSelecionado?.clinica_pacientes?.nome || '—'} hint={atendimentoSelecionado?.codigo_atendimento || 'selecione um atendimento'} icon={UserRound} tone="emerald" />
      </section>

      <div className="grid gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
        <ClinicPanel
          title="Atendimentos"
          description="Selecione um atendimento para abrir o prontuário."
          icon={Stethoscope}
          contentClassName="p-3 sm:p-3"
        >
          {loading ? <ClinicLoading label="Carregando prontuários..." /> : atendimentos.length ? (
            <div className="max-h-[760px] space-y-2 overflow-y-auto pr-1">
              {atendimentos.map((a) => {
                const active = atendimentoId === a.id
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => abrirProntuario(a.id)}
                    className={`w-full rounded-2xl border p-3 text-left transition-all ${active
                      ? 'border-sky-300 bg-gradient-to-r from-sky-50 to-indigo-50 shadow-sm ring-2 ring-sky-100'
                      : 'border-slate-200 bg-white hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-sm'}`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${active ? 'bg-gradient-to-br from-sky-500 to-indigo-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                        <UserRound className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-slate-950">{a.clinica_pacientes?.nome}</p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">{a.codigo_atendimento}</p>
                        <p className="mt-1 truncate text-xs text-slate-400">{a.clinica_profissionais?.nome || 'Sem profissional'}</p>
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
          title={atendimentoSelecionado ? atendimentoSelecionado.clinica_pacientes?.nome : 'Prontuário'}
          description={atendimentoSelecionado
            ? `${atendimentoSelecionado.codigo_atendimento} · ${atendimentoSelecionado.clinica_profissionais?.nome || 'Equipe clínica'}`
            : 'Selecione um atendimento para consultar a linha clínica.'}
          icon={BookOpen}
          action={atendimentoSelecionado && <ClinicStatusBadge tone="sky">{atendimentoSelecionado.status}</ClinicStatusBadge>}
        >
          {!atendimentoId ? (
            <ClinicEmptyState title="Selecione um atendimento" description="A linha do tempo e as evoluções aparecerão aqui." icon={BookOpen} />
          ) : (
            <div className="space-y-5">
              <ClinicTabs
                value={tab}
                onChange={setTab}
                items={[
                  { value: 'timeline', label: 'Linha do tempo', count: evolucoes.length },
                  { value: 'resumo', label: 'Resumo do atendimento' },
                ]}
              />

              {tab === 'resumo' && atendimentoSelecionado && (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Paciente</p>
                    <p className="mt-2 text-lg font-bold text-slate-950">{atendimentoSelecionado.clinica_pacientes?.nome}</p>
                    <p className="mt-1 text-sm text-slate-600">{atendimentoSelecionado.convenios?.nome || 'Sem convênio'}</p>
                  </div>
                  <div className="rounded-2xl border border-sky-100 bg-gradient-to-br from-sky-50 to-indigo-50 p-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-sky-600">Equipe clínica</p>
                    <p className="mt-2 text-lg font-bold text-slate-950">{atendimentoSelecionado.clinica_profissionais?.nome || 'Sem profissional'}</p>
                    <p className="mt-1 text-sm text-slate-600">CBO {atendimentoSelecionado.clinica_profissionais?.cbo || 'pendente'}</p>
                  </div>
                </div>
              )}

              {tab === 'timeline' && (
                <>
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold text-slate-900">Linha do tempo clínica</h3>
                      <p className="mt-0.5 text-xs text-slate-500">Histórico organizado por data e tipo de registro.</p>
                    </div>
                    <button type="button" onClick={() => setModalOpen(true)} className={clinicSecondaryButtonClass}>
                      <Plus className="h-4 w-4" />Nova evolução
                    </button>
                  </div>

                  {evolucoes.length ? (
                    <div className="relative space-y-3 before:absolute before:left-[19px] before:top-3 before:h-[calc(100%-24px)] before:w-px before:bg-slate-200">
                      {evolucoes.map((e) => (
                        <article key={e.id} className="relative pl-11">
                          <span className="absolute left-3 top-4 h-3 w-3 rounded-full border-2 border-white bg-sky-500 shadow ring-2 ring-sky-100" />
                          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-sky-200 hover:shadow-md">
                            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                              <ClinicStatusBadge tone={e.tipo === 'conduta' ? 'emerald' : e.tipo === 'anamnese' ? 'violet' : 'sky'}>{e.tipo}</ClinicStatusBadge>
                              <p className="text-xs text-slate-400">{new Date(e.created_at).toLocaleString('pt-BR')}</p>
                            </div>
                            <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">{e.conteudo}</p>
                            <p className="mt-3 text-xs font-medium text-slate-500">{e.clinica_profissionais?.nome || 'Equipe clínica'}</p>
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <ClinicEmptyState title="Nenhuma evolução registrada" description="Use Nova evolução para iniciar a linha clínica deste atendimento." icon={FileText} />
                  )}
                </>
              )}
            </div>
          )}
        </ClinicPanel>
      </div>

      <ClinicModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Nova evolução clínica"
        description={atendimentoSelecionado ? `${atendimentoSelecionado.clinica_pacientes?.nome} · ${atendimentoSelecionado.codigo_atendimento}` : 'Registro clínico'}
        size="lg"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className={clinicSecondaryButtonClass}>Cancelar</button>
            <button type="submit" form="clinic-new-evolution" disabled={salvando} className={clinicPrimaryButtonClass}>
              {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Salvar evolução
            </button>
          </div>
        }
      >
        <form id="clinic-new-evolution" onSubmit={registrar} className="space-y-3">
          <select className={clinicFieldClass} value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="evolucao">Evolução clínica</option>
            <option value="anamnese">Anamnese</option>
            <option value="observacao">Observação</option>
            <option value="conduta">Conduta</option>
          </select>
          <textarea required rows={9} className={clinicFieldClass} placeholder="Descreva o registro clínico..." value={conteudo} onChange={(e) => setConteudo(e.target.value)} />
        </form>
      </ClinicModal>
    </ClinicPage>
  )
}
