import { useCallback, useEffect, useMemo, useState } from 'react'
import { CheckCircle2, Clock3, Loader2, LogIn, LogOut, PenLine } from 'lucide-react'
import { RecepcaoIcon as Tablet, PacienteIcon as UserRound } from '../../../components/layout/MedSyncCoreIcons'
import {
  ClinicEmptyState,
  ClinicFormField,
  ClinicFormGrid,
  ClinicFormHint,
  ClinicFormSection,
  ClinicLoading,
  ClinicMetricCard,
  ClinicPage,
  ClinicPageHeader,
  ClinicStatusBadge,
  clinicFieldClass,
  clinicPrimaryButtonClass,
  clinicSecondaryButtonClass,
} from '../../../components/clinica/ClinicUI'
import { ClinicModal } from '../../../components/clinica/ClinicOverlay'
import ClinicSignaturePad from '../../../components/clinica/ClinicSignaturePad'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { clinicSuccess, clinicWarning } from '../../../lib/clinicFeedback'
import {
  atualizarStatusAgendaClinica,
  checkinAgendaClinica,
  listarAgendaClinica,
  listarAtendimentosClinica,
} from '../../../services/clinicaTissRuntimeService'
import { salvarAssinaturaDigitalClinica } from '../../../services/clinicaAssinaturasService'

const statusTone = {
  agendado: 'slate',
  confirmado: 'sky',
  presente: 'amber',
  atendido: 'emerald',
  cancelado: 'rose',
  faltou: 'rose',
}

const localDateKey = (value = new Date()) => {
  const date = value instanceof Date ? value : new Date(value)
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const map = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${map.year}-${map.month}-${map.day}`
}

const timeLabel = (value) => value
  ? new Date(value).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  : '—'

export default function RecepcaoTabletClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [agenda, setAgenda] = useState([])
  const [atendimentos, setAtendimentos] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [assinaturaOpen, setAssinaturaOpen] = useState(false)
  const [assinaturaContext, setAssinaturaContext] = useState(null)
  const [assinatura, setAssinatura] = useState(null)
  const [assinando, setAssinando] = useState(false)
  const [assinante, setAssinante] = useState({ nome: '', documento: '', papel: 'paciente' })

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const [a, t] = await Promise.all([
        listarAgendaClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
        listarAtendimentosClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
      ])
      setAgenda(a)
      setAtendimentos(t)
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar a recepção.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  const hoje = localDateKey()
  const agendaHoje = useMemo(
    () => agenda
      .filter((item) => localDateKey(item.inicio) === hoje)
      .sort((a, b) => new Date(a.inicio) - new Date(b.inicio)),
    [agenda, hoje],
  )

  const atendimentoPorAgenda = useMemo(
    () => new Map(atendimentos.filter((item) => item.agenda_id).map((item) => [item.agenda_id, item])),
    [atendimentos],
  )

  const stats = useMemo(() => ({
    total: agendaHoje.length,
    aguardando: agendaHoje.filter((item) => ['agendado', 'confirmado'].includes(item.status)).length,
    presentes: agendaHoje.filter((item) => item.status === 'presente').length,
    concluidos: agendaHoje.filter((item) => item.status === 'atendido').length,
  }), [agendaHoje])

  const abrirAssinatura = ({ item, atendimentoId = null, tipoDocumento, title }) => {
    setAssinaturaContext({ item, atendimentoId, tipoDocumento, title })
    setAssinante({
      nome: item.clinica_pacientes?.nome || '',
      documento: item.clinica_pacientes?.cpf || '',
      papel: 'paciente',
    })
    setAssinatura(null)
    setAssinaturaOpen(true)
  }

  const checkin = async (item) => {
    setBusyId(item.id)
    try {
      const result = await checkinAgendaClinica({ tenantId: tenantAtual.id, agendaId: item.id })
      await carregar()
      await clinicSuccess(
        'Check-in realizado!',
        result?.ja_existente
          ? 'O atendimento já existia e foi mantido.'
          : `Atendimento ${result?.codigo_atendimento || ''} aberto automaticamente.`,
      )
      abrirAssinatura({
        item,
        atendimentoId: result?.atendimento_id || null,
        tipoDocumento: 'checkin_presenca',
        title: 'Assinatura de presença / check-in',
      })
    } catch (error) {
      notify.error(error.message || 'Falha ao realizar check-in.')
    } finally {
      setBusyId(null)
    }
  }

  const checkout = async (item) => {
    const atendimento = atendimentoPorAgenda.get(item.id)
    const liberado = atendimento && ['pronto_faturar', 'encerrado'].includes(atendimento.status)
    if (!liberado) {
      await clinicWarning(
        'Check-out ainda bloqueado',
        'O atendimento clínico precisa estar encerrado ou pronto para faturar antes do check-out administrativo.',
      )
      return
    }

    setBusyId(item.id)
    try {
      await atualizarStatusAgendaClinica({ tenantId: tenantAtual.id, id: item.id, status: 'atendido' })
      await carregar()
      await clinicSuccess('Check-out realizado!', 'O atendimento foi concluído na recepção e segue para o fluxo de faturamento.')
      abrirAssinatura({
        item,
        atendimentoId: atendimento.id,
        tipoDocumento: 'checkout_ciencia',
        title: 'Assinatura de ciência / check-out',
      })
    } catch (error) {
      notify.error(error.message || 'Falha ao realizar check-out.')
    } finally {
      setBusyId(null)
    }
  }

  const salvarAssinatura = async (event) => {
    event.preventDefault()
    if (!assinaturaContext?.item) return
    if (!assinatura) {
      notify.error('Capture a assinatura antes de salvar.')
      return
    }

    setAssinando(true)
    try {
      await salvarAssinaturaDigitalClinica({
        tenantId: tenantAtual.id,
        assinatura,
        atendimentoId: assinaturaContext.atendimentoId,
        pacienteId: assinaturaContext.item.paciente_id,
        tipoDocumento: assinaturaContext.tipoDocumento,
        referenciaId: assinaturaContext.item.id,
        papelAssinante: assinante.papel,
        nomeAssinante: assinante.nome,
        documentoAssinante: assinante.documento,
        metadata: {
          origem: 'recepcao_tablet',
          agenda_id: assinaturaContext.item.id,
          unidade_id: assinaturaContext.item.unidade_id || unidadeAtual?.id || null,
        },
      })
      setAssinaturaOpen(false)
      setAssinatura(null)
      await clinicSuccess('Assinatura salva!', 'A assinatura foi arquivada no Storage privado com hash de integridade.')
    } catch (error) {
      notify.error(error.message || 'Falha ao salvar assinatura.')
    } finally {
      setAssinando(false)
    }
  }

  return (
    <ClinicPage className="md:p-4">
      <ClinicPageHeader
        title="Recepção Tablet"
        description="Check-in, assinatura e check-out em uma tela touch-first para recepção, balcão e autoatendimento assistido."
        icon={Tablet}
        eyebrow="Clínica › Operação digital"
        meta={<div className="flex flex-wrap gap-2"><ClinicStatusBadge tone="sky">Tablet-first</ClinicStatusBadge><ClinicStatusBadge tone="emerald">{unidadeAtual?.nome || 'Todas as unidades'}</ClinicStatusBadge></div>}
      />

      <section className="grid gap-3 grid-cols-2 xl:grid-cols-4">
        <ClinicMetricCard label="Agenda de hoje" value={stats.total} hint="agendamentos" icon={Clock3} tone="sky" />
        <ClinicMetricCard label="Aguardando" value={stats.aguardando} hint="check-in pendente" icon={UserRound} tone="amber" />
        <ClinicMetricCard label="Presentes" value={stats.presentes} hint="em atendimento" icon={LogIn} tone="violet" />
        <ClinicMetricCard label="Concluídos" value={stats.concluidos} hint="check-out realizado" icon={CheckCircle2} tone="emerald" />
      </section>

      {loading ? <ClinicLoading label="Carregando agenda do dia..." /> : agendaHoje.length ? (
        <section className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {agendaHoje.map((item) => {
            const atendimento = atendimentoPorAgenda.get(item.id)
            const busy = busyId === item.id
            const podeCheckin = ['agendado', 'confirmado'].includes(item.status)
            const podeCheckout = item.status === 'presente'
            const checkoutLiberado = atendimento && ['pronto_faturar', 'encerrado'].includes(atendimento.status)

            return (
              <article key={item.id} className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.06)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_36px_rgba(15,23,42,0.09)]">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="mb-2 inline-flex items-center gap-2 rounded-xl bg-blue-50 px-3 py-2 text-blue-700 ring-1 ring-blue-100"><Clock3 className="h-4 w-4" /><p className="text-2xl font-extrabold tracking-tight">{timeLabel(item.inicio)}</p></div>
                    <p className="mt-1 truncate text-base font-bold text-slate-900">{item.clinica_pacientes?.nome || 'Paciente'}</p>
                    <p className="mt-1 text-sm text-slate-500">
                      {item.clinica_profissionais?.nome || 'Profissional não definido'}
                    </p>
                  </div>
                  <ClinicStatusBadge tone={statusTone[item.status] || 'slate'}>{item.status}</ClinicStatusBadge>
                </div>

                <div className="mt-4 grid gap-2 text-sm text-slate-600">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Convênio</span>
                    <p className="mt-1 font-semibold text-slate-700">{item.convenios?.nome || 'Particular / não informado'}</p>
                  </div>
                  {atendimento && (
                    <div className="rounded-xl bg-blue-50/60 p-3">
                      <span className="text-xs font-semibold uppercase tracking-wide text-blue-500">Atendimento</span>
                      <p className="mt-1 font-semibold text-slate-700">
                        {atendimento.codigo_atendimento} · {atendimento.status}
                      </p>
                    </div>
                  )}
                </div>

                <div className="mt-5 grid gap-2 sm:grid-cols-2 [&_button]:min-h-12">
                  {podeCheckin && (
                    <button type="button" disabled={busy} onClick={() => checkin(item)} className={clinicPrimaryButtonClass}>
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
                      Check-in
                    </button>
                  )}

                  {item.status === 'presente' && (
                    <button
                      type="button"
                      onClick={() => abrirAssinatura({
                        item,
                        atendimentoId: atendimento?.id || null,
                        tipoDocumento: 'presenca_atendimento',
                        title: 'Assinatura de presença',
                      })}
                      className={clinicSecondaryButtonClass}
                    >
                      <PenLine className="h-4 w-4" />Assinar
                    </button>
                  )}

                  {podeCheckout && (
                    <button
                      type="button"
                      disabled={busy || !checkoutLiberado}
                      onClick={() => checkout(item)}
                      className={checkoutLiberado ? clinicPrimaryButtonClass : clinicSecondaryButtonClass}
                    >
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
                      Check-out
                    </button>
                  )}

                  {item.status === 'atendido' && (
                    <button
                      type="button"
                      onClick={() => abrirAssinatura({
                        item,
                        atendimentoId: atendimento?.id || null,
                        tipoDocumento: 'checkout_ciencia',
                        title: 'Assinatura de ciência / check-out',
                      })}
                      className={clinicSecondaryButtonClass}
                    >
                      <PenLine className="h-4 w-4" />Assinatura final
                    </button>
                  )}
                </div>

                {podeCheckout && !checkoutLiberado && (
                  <p className="mt-3 text-xs leading-5 text-amber-700">
                    Check-out será liberado quando o profissional encerrar o atendimento clínico.
                  </p>
                )}
              </article>
            )
          })}
        </section>
      ) : (
        <ClinicEmptyState
          title="Nenhum atendimento na agenda de hoje"
          description="Os agendamentos do dia aparecerão aqui em cards grandes para operação no tablet."
          icon={Tablet}
        />
      )}

      <ClinicModal
        open={assinaturaOpen}
        onOpenChange={setAssinaturaOpen}
        title={assinaturaContext?.title || 'Assinatura digital'}
        description={assinaturaContext?.item?.clinica_pacientes?.nome || ''}
        size="xl"
        footer={
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setAssinaturaOpen(false)} className={clinicSecondaryButtonClass}>Cancelar</button>
            <button type="submit" form="tablet-signature-form" disabled={assinando || !assinatura} className={clinicPrimaryButtonClass}>
              {assinando && <Loader2 className="h-4 w-4 animate-spin" />}Salvar assinatura
            </button>
          </div>
        }
      >
        <form id="tablet-signature-form" onSubmit={salvarAssinatura} className="space-y-4">
          <ClinicFormHint>
            Confirme a identidade do assinante antes da coleta. A assinatura é vinculada ao atendimento selecionado e permanece auditável.
          </ClinicFormHint>
          <ClinicFormSection title="Identificação do assinante" description="Dados de quem está assinando no tablet." icon={PenLine} tone="blue">
            <ClinicFormGrid columns={3}>
              <ClinicFormField label="Nome do assinante" required className="md:col-span-2">
                <input required autoFocus autoComplete="name" className={clinicFieldClass} value={assinante.nome} onChange={(e) => setAssinante({ ...assinante, nome: e.target.value })} placeholder="Nome completo" />
              </ClinicFormField>
              <ClinicFormField label="Papel">
                <select className={clinicFieldClass} value={assinante.papel} onChange={(e) => setAssinante({ ...assinante, papel: e.target.value })}>
                  <option value="paciente">Paciente</option>
                  <option value="responsavel">Responsável</option>
                  <option value="testemunha">Testemunha</option>
                  <option value="outro">Outro</option>
                </select>
              </ClinicFormField>
              <ClinicFormField label="Documento do assinante" className="md:col-span-3" hint="CPF ou outro documento usado para identificação.">
                <input className={clinicFieldClass} value={assinante.documento} onChange={(e) => setAssinante({ ...assinante, documento: e.target.value })} inputMode="numeric" placeholder="Documento" />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>

          <ClinicFormSection title="Assinatura" description="Peça ao paciente ou responsável para assinar dentro da área abaixo." icon={Tablet}>
            <ClinicSignaturePad value={assinatura} onChange={setAssinatura} />
          </ClinicFormSection>
        </form>
      </ClinicModal>
    </ClinicPage>
  )
}
