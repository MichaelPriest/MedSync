import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  FileText,
  FlaskConical,
  HeartPulse,
  History,
  Loader2,
  LockKeyhole,
  Plus,
  ShieldCheck,
  Stethoscope,
  UsersRound,
} from 'lucide-react'
import {
  ClinicEmptyState,
  ClinicLoading,
  ClinicPanel,
  ClinicStatusBadge,
  clinicFieldClass,
  clinicPrimaryButtonClass,
  clinicSecondaryButtonClass,
} from './ClinicUI'
import { ClinicModal } from './ClinicOverlay'
import { notify } from '../../lib/notify'
import { clinicSuccess } from '../../lib/clinicFeedback'
import {
  assinarAnamneseClinica,
  assinarDocumentoClinicoClinica,
  carregarComplementoProntuarioClinica,
  criarAvaliacaoInterprofissionalClinica,
  criarDocumentoClinicoClinica,
  registrarAnamneseClinica,
  registrarLaudoExameClinica,
  registrarTriagemClinica,
  responderAvaliacaoInterprofissionalClinica,
} from '../../services/clinicaWorkspaceService'

const emptyTriagem = { queixaPrincipal: '', prioridadeAssistencial: 'rotina', observacoes: '' }
const emptyAnamnese = {
  queixaPrincipal: '',
  historiaDoencaAtual: '',
  antecedentesPessoais: '',
  antecedentesFamiliares: '',
  habitosVida: '',
  medicacoesUso: '',
  revisaoSistemas: '',
  exameFisicoGeral: '',
  hipoteseDiagnostica: '',
  condutaInicial: '',
}
const emptyAvaliacao = { profissionalResponsavelId: '', especialidade: '', motivo: '', prioridade: 'rotina' }
const emptyParecer = { avaliacaoId: '', profissionalResponsavelId: '', parecer: '' }
const emptyDocumento = { tipoDocumento: 'orientacao', titulo: '', conteudo: '', prescricaoId: '' }
const emptyLaudo = { exameId: '', resultadoResumo: '', laudoTexto: '', assinar: true }

const fmt = (value) => {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('pt-BR')
}

const priorityTone = {
  rotina: 'sky',
  atencao: 'amber',
  prioritaria: 'rose',
}

export default function ProntuarioComplementarClinica({
  tab,
  tenantId,
  atendimento,
  fechado = false,
  sinaisVitais = [],
  exames = [],
  prescricoes = [],
  alertas = [],
  encerramento = null,
  onChanged,
  onEncerrar,
}) {
  const [data, setData] = useState({
    triagens: [],
    anamneses: [],
    avaliacoes: [],
    documentos: [],
    profissionais: [],
    historico: [],
    prontidao: null,
  })
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [modal, setModal] = useState(null)
  const [triagemForm, setTriagemForm] = useState(emptyTriagem)
  const [anamneseForm, setAnamneseForm] = useState(emptyAnamnese)
  const [avaliacaoForm, setAvaliacaoForm] = useState(emptyAvaliacao)
  const [parecerForm, setParecerForm] = useState(emptyParecer)
  const [documentoForm, setDocumentoForm] = useState(emptyDocumento)
  const [laudoForm, setLaudoForm] = useState(emptyLaudo)

  const pacienteId = atendimento?.paciente_id || null
  const profissionalId = atendimento?.profissional_id || null

  const carregar = useCallback(async () => {
    if (!tenantId || !atendimento?.id) return
    setLoading(true)
    try {
      const result = await carregarComplementoProntuarioClinica({
        tenantId,
        atendimentoId: atendimento.id,
        pacienteId,
      })
      setData(result)
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar o workspace clínico complementar.')
    } finally {
      setLoading(false)
    }
  }, [tenantId, atendimento?.id, pacienteId])

  useEffect(() => { void carregar() }, [carregar])

  const profissionalMap = useMemo(
    () => new Map((data.profissionais || []).map((item) => [item.id, item])),
    [data.profissionais],
  )

  const latestVital = sinaisVitais?.[0] || null
  const latestTriagem = data.triagens?.[0] || null

  const run = async (action, title, description) => {
    setSaving(true)
    try {
      await action()
      setModal(null)
      await carregar()
      await onChanged?.()
      if (title) await clinicSuccess(title, description)
    } catch (error) {
      notify.error(error.message || 'Não foi possível concluir a ação.')
    } finally {
      setSaving(false)
    }
  }

  const footer = (formId, label) => (
    <div className="flex justify-end gap-2">
      <button type="button" onClick={() => setModal(null)} className={clinicSecondaryButtonClass}>Cancelar</button>
      <button type="submit" form={formId} disabled={saving} className={clinicPrimaryButtonClass}>
        {saving && <Loader2 className="h-4 w-4 animate-spin" />}
        {label}
      </button>
    </div>
  )

  const salvarTriagem = async (event) => {
    event.preventDefault()
    await run(async () => {
      await registrarTriagemClinica({
        tenantId,
        atendimentoId: atendimento.id,
        pacienteId,
        profissionalId,
        ...triagemForm,
      })
      setTriagemForm(emptyTriagem)
    }, 'Triagem registrada!', 'A triagem ambulatorial foi vinculada ao atendimento.')
  }

  const salvarAnamnese = async (event) => {
    event.preventDefault()
    await run(async () => {
      await registrarAnamneseClinica({
        tenantId,
        atendimentoId: atendimento.id,
        pacienteId,
        profissionalId,
        form: anamneseForm,
      })
      setAnamneseForm(emptyAnamnese)
    }, 'Anamnese salva!', 'O registro pode ser revisado antes da assinatura.')
  }

  const assinarAnamnese = async (item) => {
    await run(
      () => assinarAnamneseClinica({ tenantId, anamneseId: item.id }),
      'Anamnese assinada!',
      'O conteúdo foi fechado e agora é imutável.',
    )
  }

  const salvarAvaliacao = async (event) => {
    event.preventDefault()
    await run(async () => {
      const responsavel = profissionalMap.get(avaliacaoForm.profissionalResponsavelId)
      await criarAvaliacaoInterprofissionalClinica({
        tenantId,
        atendimentoId: atendimento.id,
        pacienteId,
        solicitanteProfissionalId: profissionalId,
        profissionalResponsavelId: avaliacaoForm.profissionalResponsavelId || null,
        especialidade: avaliacaoForm.especialidade || responsavel?.especialidade || null,
        motivo: avaliacaoForm.motivo,
        prioridade: avaliacaoForm.prioridade,
      })
      setAvaliacaoForm(emptyAvaliacao)
    }, 'Avaliação solicitada!', 'A solicitação foi vinculada ao mesmo episódio ambulatorial.')
  }

  const abrirParecer = (item) => {
    setParecerForm({
      avaliacaoId: item.id,
      profissionalResponsavelId: item.profissional_responsavel_id || profissionalId || '',
      parecer: item.parecer || '',
    })
    setModal('parecer')
  }

  const salvarParecer = async (event) => {
    event.preventDefault()
    await run(async () => {
      await responderAvaliacaoInterprofissionalClinica({
        tenantId,
        avaliacaoId: parecerForm.avaliacaoId,
        profissionalResponsavelId: parecerForm.profissionalResponsavelId || profissionalId,
        parecer: parecerForm.parecer,
      })
      setParecerForm(emptyParecer)
    }, 'Parecer concluído!', 'A avaliação foi finalizada dentro do atendimento atual.')
  }

  const salvarDocumento = async (event) => {
    event.preventDefault()
    await run(async () => {
      await criarDocumentoClinicoClinica({
        tenantId,
        atendimentoId: atendimento.id,
        pacienteId,
        profissionalId,
        prescricaoId: documentoForm.prescricaoId || null,
        tipoDocumento: documentoForm.tipoDocumento,
        titulo: documentoForm.titulo,
        conteudo: documentoForm.conteudo,
      })
      setDocumentoForm(emptyDocumento)
    }, 'Documento criado!', 'O documento foi salvo como rascunho para conferência.')
  }

  const assinarDocumento = async (item) => {
    await run(
      () => assinarDocumentoClinicoClinica({ tenantId, documentoId: item.id }),
      'Documento assinado!',
      'O documento foi fechado e agora é imutável.',
    )
  }

  const abrirLaudo = (exame) => {
    setLaudoForm({
      exameId: exame.id,
      resultadoResumo: exame.resultado_resumo || '',
      laudoTexto: exame.laudo_texto || '',
      assinar: true,
    })
    setModal('laudo')
  }

  const salvarLaudo = async (event) => {
    event.preventDefault()
    await run(async () => {
      await registrarLaudoExameClinica({
        tenantId,
        exameId: laudoForm.exameId,
        profissionalId,
        resultadoResumo: laudoForm.resultadoResumo,
        laudoTexto: laudoForm.laudoTexto,
        assinar: laudoForm.assinar,
      })
      setLaudoForm(emptyLaudo)
    }, 'Laudo registrado!', laudoForm.assinar ? 'O laudo foi registrado e assinado.' : 'O laudo foi salvo para conferência.')
  }

  if (loading) return <ClinicLoading label="Carregando workspace clínico..." />

  return (
    <>
      {tab === 'alertas' && (
        <ClinicPanel title="Alertas clínicos" description="Alergias, comorbidades e alertas longitudinais do paciente." icon={AlertTriangle}>
          {alertas.length ? (
            <div className="grid gap-3 md:grid-cols-2">
              {alertas.map((item) => (
                <article key={item.id} className="rounded-2xl border border-rose-100 bg-rose-50/40 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <ClinicStatusBadge tone={item.severidade === 'baixa' ? 'sky' : item.severidade === 'media' ? 'amber' : 'rose'}>{item.tipo}</ClinicStatusBadge>
                    <ClinicStatusBadge tone={item.severidade === 'critica' ? 'rose' : 'slate'}>{item.severidade}</ClinicStatusBadge>
                  </div>
                  <p className="mt-3 text-sm font-semibold text-slate-900">{item.descricao}</p>
                  <p className="mt-2 text-xs text-slate-500">{fmt(item.created_at)} · {item.clinica_profissionais?.nome || 'Equipe clínica'}</p>
                </article>
              ))}
            </div>
          ) : <ClinicEmptyState title="Sem alertas ativos" description="Não há alergias, comorbidades ou alertas assistenciais ativos." icon={AlertTriangle} />}
        </ClinicPanel>
      )}

      {tab === 'triagem' && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
          <ClinicPanel
            title="Triagem ambulatorial"
            description="Queixa principal, prioridade assistencial e observações do acolhimento."
            icon={ClipboardList}
            action={!fechado && <button type="button" onClick={() => setModal('triagem')} className={clinicPrimaryButtonClass}><Plus className="h-4 w-4" />Registrar triagem</button>}
          >
            {latestTriagem ? (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <ClinicStatusBadge tone={priorityTone[latestTriagem.prioridade_assistencial] || 'sky'}>{latestTriagem.prioridade_assistencial}</ClinicStatusBadge>
                  <ClinicStatusBadge tone="slate">{fmt(latestTriagem.concluida_em)}</ClinicStatusBadge>
                </div>
                <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Queixa principal</p>
                  <p className="mt-2 text-sm leading-6 text-slate-800">{latestTriagem.queixa_principal || 'Não informada'}</p>
                </div>
                {latestTriagem.observacoes && <p className="rounded-2xl border border-slate-100 p-4 text-sm leading-6 text-slate-600">{latestTriagem.observacoes}</p>}
              </div>
            ) : <ClinicEmptyState title="Triagem ainda não registrada" description="Registre a avaliação inicial ambulatorial deste episódio." icon={ClipboardList} />}
          </ClinicPanel>

          <ClinicPanel title="Sinais vitais da triagem" description="Última aferição vinculada ao atendimento." icon={HeartPulse}>
            {latestVital ? (
              <div className="grid grid-cols-2 gap-3">
                {[
                  ['PA', latestVital.pressao_sistolica && latestVital.pressao_diastolica ? String(latestVital.pressao_sistolica) + '/' + String(latestVital.pressao_diastolica) : '—'],
                  ['FC', latestVital.frequencia_cardiaca ? String(latestVital.frequencia_cardiaca) + ' bpm' : '—'],
                  ['SpO₂', latestVital.spo2 ? String(latestVital.spo2) + '%' : '—'],
                  ['Dor', latestVital.escala_dor ?? '—'],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                    <p className="text-[10px] font-bold uppercase text-slate-400">{label}</p>
                    <p className="mt-1 text-sm font-extrabold text-slate-900">{value}</p>
                  </div>
                ))}
              </div>
            ) : <ClinicEmptyState title="Sem aferição" description="Use a aba Sinais vitais para registrar a primeira aferição." icon={HeartPulse} />}
          </ClinicPanel>
        </div>
      )}

      {tab === 'anamnese' && (
        <ClinicPanel
          title="Anamnese estruturada"
          description="História clínica, antecedentes, hábitos, exame físico, hipótese e conduta inicial."
          icon={BookOpenCheck}
          action={!fechado && <button type="button" onClick={() => setModal('anamnese')} className={clinicPrimaryButtonClass}><Plus className="h-4 w-4" />Nova anamnese</button>}
        >
          {data.anamneses.length ? (
            <div className="space-y-3">
              {data.anamneses.map((item) => (
                <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex gap-2">
                        <ClinicStatusBadge tone={item.assinado_em ? 'emerald' : 'amber'}>{item.assinado_em ? 'Assinada' : 'Rascunho'}</ClinicStatusBadge>
                        <ClinicStatusBadge tone="violet">{item.clinica_profissionais?.especialidade || 'Avaliação clínica'}</ClinicStatusBadge>
                      </div>
                      <p className="mt-2 font-bold text-slate-950">{item.queixa_principal || 'Anamnese clínica'}</p>
                      <p className="mt-1 text-xs text-slate-500">{fmt(item.created_at)} · {item.clinica_profissionais?.nome || 'Equipe clínica'}</p>
                    </div>
                    {!item.assinado_em && !fechado && (
                      <button type="button" onClick={() => assinarAnamnese(item)} disabled={saving} className={clinicSecondaryButtonClass}>
                        <LockKeyhole className="h-4 w-4" />Assinar
                      </button>
                    )}
                  </div>
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    {[
                      ['História da doença atual', item.historia_doenca_atual],
                      ['Antecedentes pessoais', item.antecedentes_pessoais],
                      ['Antecedentes familiares', item.antecedentes_familiares],
                      ['Hábitos de vida', item.habitos_vida],
                      ['Medicações em uso', item.medicacoes_uso],
                      ['Revisão de sistemas', item.revisao_sistemas],
                      ['Exame físico geral', item.exame_fisico_geral],
                      ['Hipótese diagnóstica', item.hipotese_diagnostica],
                      ['Conduta inicial', item.conduta_inicial],
                    ].filter(([, value]) => value).map(([label, value]) => (
                      <div key={label} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
                        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{value}</p>
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          ) : <ClinicEmptyState title="Sem anamnese" description="Crie o primeiro registro estruturado deste atendimento." icon={BookOpenCheck} />}
        </ClinicPanel>
      )}

      {tab === 'avaliacoes' && (
        <ClinicPanel
          title="Avaliações e interconsultas"
          description="Múltiplos profissionais podem avaliar o mesmo atendimento sem criar outro episódio."
          icon={UsersRound}
          action={!fechado && <button type="button" onClick={() => setModal('avaliacao')} className={clinicPrimaryButtonClass}><Plus className="h-4 w-4" />Solicitar avaliação</button>}
        >
          {data.avaliacoes.length ? (
            <div className="space-y-3">
              {data.avaliacoes.map((item) => {
                const solicitante = profissionalMap.get(item.solicitante_profissional_id)
                const responsavel = profissionalMap.get(item.profissional_responsavel_id)
                return (
                  <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex gap-2">
                          <ClinicStatusBadge tone={item.status === 'concluida' ? 'emerald' : 'amber'}>{item.status}</ClinicStatusBadge>
                          <ClinicStatusBadge tone={item.prioridade === 'prioritaria' ? 'rose' : 'sky'}>{item.prioridade}</ClinicStatusBadge>
                        </div>
                        <p className="mt-2 font-bold text-slate-950">{item.especialidade || responsavel?.especialidade || 'Avaliação interprofissional'}</p>
                        <p className="mt-1 text-xs text-slate-500">Solicitante: {solicitante?.nome || 'Equipe clínica'} · {fmt(item.solicitada_em)}</p>
                      </div>
                      {item.status !== 'concluida' && !fechado && (
                        <button type="button" onClick={() => abrirParecer(item)} className={clinicSecondaryButtonClass}>
                          <FileCheck2 className="h-4 w-4" />Responder
                        </button>
                      )}
                    </div>
                    <p className="mt-3 text-sm leading-6 text-slate-700">{item.motivo}</p>
                    {item.parecer && (
                      <div className="mt-3 rounded-xl border border-emerald-100 bg-emerald-50/60 p-3">
                        <p className="text-[10px] font-bold uppercase text-emerald-700">Parecer · {responsavel?.nome || 'Profissional'}</p>
                        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-emerald-950">{item.parecer}</p>
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          ) : <ClinicEmptyState title="Sem avaliações solicitadas" description="Solicite uma avaliação de outra especialidade quando necessário." icon={UsersRound} />}
        </ClinicPanel>
      )}

      {tab === 'laudos' && (
        <ClinicPanel title="Laudos e resultados" description="Resultados e laudos dos exames solicitados neste atendimento." icon={FlaskConical}>
          {exames.length ? (
            <div className="space-y-3">
              {exames.map((item) => (
                <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-950">{item.descricao}</p>
                      <p className="mt-1 text-xs text-slate-500">{item.codigo_tuss ? 'TUSS ' + item.codigo_tuss + ' · ' : ''}{fmt(item.solicitado_em)}</p>
                    </div>
                    <div className="flex gap-2">
                      <ClinicStatusBadge tone={item.laudo_assinado_em ? 'emerald' : item.laudo_texto ? 'amber' : 'sky'}>
                        {item.laudo_assinado_em ? 'Laudo assinado' : item.laudo_texto ? 'Laudo em revisão' : item.status}
                      </ClinicStatusBadge>
                      {!item.laudo_assinado_em && !fechado && (
                        <button type="button" onClick={() => abrirLaudo(item)} className={clinicSecondaryButtonClass}>Laudar</button>
                      )}
                    </div>
                  </div>
                  {item.resultado_resumo && <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{item.resultado_resumo}</p>}
                  {item.laudo_texto && <p className="mt-3 whitespace-pre-wrap rounded-xl border border-emerald-100 bg-emerald-50/60 p-3 text-sm leading-6 text-emerald-950">{item.laudo_texto}</p>}
                </article>
              ))}
            </div>
          ) : <ClinicEmptyState title="Sem exames para laudar" description="Solicitações de exames aparecerão aqui." icon={FlaskConical} />}
        </ClinicPanel>
      )}

      {tab === 'documentos' && (
        <ClinicPanel
          title="Documentos clínicos"
          description="Receituários, orientações, atestados, declarações e relatórios do atendimento."
          icon={FileText}
          action={!fechado && <button type="button" onClick={() => setModal('documento')} className={clinicPrimaryButtonClass}><Plus className="h-4 w-4" />Novo documento</button>}
        >
          {data.documentos.length ? (
            <div className="grid gap-3 lg:grid-cols-2">
              {data.documentos.map((item) => (
                <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <ClinicStatusBadge tone={item.status === 'assinado' ? 'emerald' : 'amber'}>{item.status}</ClinicStatusBadge>
                      <p className="mt-2 font-bold text-slate-950">{item.titulo || item.tipo_documento}</p>
                      <p className="mt-1 text-xs text-slate-500">{fmt(item.emitido_em)} · {item.clinica_profissionais?.nome || 'Equipe clínica'}</p>
                    </div>
                    {item.status !== 'assinado' && !fechado && (
                      <button type="button" onClick={() => assinarDocumento(item)} className={clinicSecondaryButtonClass}><LockKeyhole className="h-4 w-4" />Assinar</button>
                    )}
                  </div>
                  <p className="mt-3 line-clamp-6 whitespace-pre-wrap text-sm leading-6 text-slate-700">{item.conteudo}</p>
                </article>
              ))}
            </div>
          ) : <ClinicEmptyState title="Sem documentos clínicos" description="Emita orientações, receituários e documentos do atendimento." icon={FileText} />}
        </ClinicPanel>
      )}

      {tab === 'historico' && (
        <ClinicPanel title="Histórico longitudinal" description="Eventos clínicos do paciente em diferentes atendimentos ambulatoriais." icon={History}>
          {data.historico.length ? (
            <div className="relative space-y-3 before:absolute before:left-[19px] before:top-3 before:h-[calc(100%-24px)] before:w-px before:bg-slate-200">
              {data.historico.slice(0, 100).map((item) => (
                <article key={item.id} className="relative pl-11">
                  <span className="absolute left-3 top-4 h-3 w-3 rounded-full border-2 border-white bg-indigo-500 shadow ring-2 ring-indigo-100" />
                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <ClinicStatusBadge tone="violet">{item.tipo}</ClinicStatusBadge>
                        <p className="font-semibold text-slate-900">{item.titulo}</p>
                      </div>
                      <span className="text-[11px] text-slate-400">{fmt(item.data)}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{item.atendimento?.codigo_atendimento || 'Atendimento ambulatorial'}</p>
                    {item.detalhe && <p className="mt-2 line-clamp-4 whitespace-pre-wrap text-sm leading-6 text-slate-600">{item.detalhe}</p>}
                  </div>
                </article>
              ))}
            </div>
          ) : <ClinicEmptyState title="Histórico ainda vazio" description="Os registros dos diferentes atendimentos aparecerão aqui." icon={History} />}
        </ClinicPanel>
      )}

      {tab === 'encerramento' && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
          <ClinicPanel title="Prontidão antiglosa" description="Valida dados clínicos e cadastrais antes do faturamento TISS." icon={ShieldCheck}>
            {data.prontidao ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-4">
                  <div>
                    <p className="text-sm font-bold text-slate-900">Situação para faturamento</p>
                    <p className="mt-1 text-xs text-slate-500">Snapshot TISS/TUSS do episódio atual</p>
                  </div>
                  <ClinicStatusBadge tone={data.prontidao.pronto_tiss ? 'emerald' : 'amber'}>
                    {data.prontidao.pronto_tiss ? 'Sem pendências' : String(data.prontidao.pendencias?.length || 0) + ' pendência(s)'}
                  </ClinicStatusBadge>
                </div>
                {(data.prontidao.pendencias || []).map((item, index) => (
                  <div key={(item.codigo || 'pendencia') + '-' + String(index)} className="rounded-2xl border border-amber-100 bg-amber-50/60 p-4">
                    <div className="flex flex-wrap gap-2">
                      <ClinicStatusBadge tone="amber">{item.grupo || 'Validação'}</ClinicStatusBadge>
                      <span className="text-[11px] font-mono text-amber-700">{item.codigo}</span>
                    </div>
                    <p className="mt-2 text-sm text-amber-950">{item.mensagem}</p>
                  </div>
                ))}
                {data.prontidao.pronto_tiss && (
                  <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-900">
                    Cadastro do prestador, beneficiário, guia e registros clínicos passaram pelas validações atuais de prontidão.
                  </div>
                )}
              </div>
            ) : <ClinicEmptyState title="Prontidão não calculada" description="Atualize o atendimento para executar as validações antiglosa." icon={ShieldCheck} />}
          </ClinicPanel>

          <ClinicPanel title="Encerramento ambulatorial" description="Conclui o episódio e prepara o handoff para faturamento." icon={Stethoscope}>
            {encerramento ? (
              <div className="space-y-3">
                <ClinicStatusBadge tone="emerald">Atendimento concluído</ClinicStatusBadge>
                <p className="text-sm font-bold text-slate-900">{encerramento.desfecho}</p>
                <p className="text-sm leading-6 text-slate-600">{encerramento.orientacoes}</p>
                {encerramento.retorno_em && <p className="text-xs text-slate-500">Retorno: {new Date(encerramento.retorno_em).toLocaleDateString('pt-BR')}</p>}
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm leading-6 text-slate-600">
                  O encerramento é exclusivamente ambulatorial. Ele valida pendências clínicas, registra orientações e encaminha o atendimento ao faturamento.
                </p>
                <button type="button" disabled={fechado} onClick={onEncerrar} className={clinicPrimaryButtonClass + ' w-full'}>
                  <CheckCircle2 className="h-4 w-4" />Encerrar atendimento
                </button>
              </div>
            )}
          </ClinicPanel>
        </div>
      )}

      <ClinicModal open={modal === 'triagem'} onOpenChange={(open) => !open && setModal(null)} title="Triagem ambulatorial" description={atendimento?.clinica_pacientes?.nome || 'Paciente'} size="lg" footer={footer('clinic-triage-form', 'Salvar triagem')}>
        <form id="clinic-triage-form" onSubmit={salvarTriagem} className="space-y-3">
          <textarea rows={4} className={clinicFieldClass} placeholder="Queixa principal" value={triagemForm.queixaPrincipal} onChange={(e) => setTriagemForm({ ...triagemForm, queixaPrincipal: e.target.value })} />
          <select className={clinicFieldClass} value={triagemForm.prioridadeAssistencial} onChange={(e) => setTriagemForm({ ...triagemForm, prioridadeAssistencial: e.target.value })}>
            <option value="rotina">Rotina</option><option value="atencao">Atenção</option><option value="prioritaria">Prioritária</option>
          </select>
          <textarea rows={5} className={clinicFieldClass} placeholder="Observações da triagem" value={triagemForm.observacoes} onChange={(e) => setTriagemForm({ ...triagemForm, observacoes: e.target.value })} />
        </form>
      </ClinicModal>

      <ClinicModal open={modal === 'anamnese'} onOpenChange={(open) => !open && setModal(null)} title="Nova anamnese" description="Registro clínico estruturado do episódio ambulatorial." size="xl" footer={footer('clinic-anamnesis-form', 'Salvar anamnese')}>
        <form id="clinic-anamnesis-form" onSubmit={salvarAnamnese} className="grid gap-3 md:grid-cols-2">
          <textarea rows={4} className={clinicFieldClass + ' md:col-span-2'} placeholder="Queixa principal" value={anamneseForm.queixaPrincipal} onChange={(e) => setAnamneseForm({ ...anamneseForm, queixaPrincipal: e.target.value })} />
          <textarea rows={5} className={clinicFieldClass} placeholder="História da doença atual" value={anamneseForm.historiaDoencaAtual} onChange={(e) => setAnamneseForm({ ...anamneseForm, historiaDoencaAtual: e.target.value })} />
          <textarea rows={5} className={clinicFieldClass} placeholder="Antecedentes pessoais" value={anamneseForm.antecedentesPessoais} onChange={(e) => setAnamneseForm({ ...anamneseForm, antecedentesPessoais: e.target.value })} />
          <textarea rows={5} className={clinicFieldClass} placeholder="Antecedentes familiares" value={anamneseForm.antecedentesFamiliares} onChange={(e) => setAnamneseForm({ ...anamneseForm, antecedentesFamiliares: e.target.value })} />
          <textarea rows={5} className={clinicFieldClass} placeholder="Hábitos de vida" value={anamneseForm.habitosVida} onChange={(e) => setAnamneseForm({ ...anamneseForm, habitosVida: e.target.value })} />
          <textarea rows={5} className={clinicFieldClass} placeholder="Medicações em uso" value={anamneseForm.medicacoesUso} onChange={(e) => setAnamneseForm({ ...anamneseForm, medicacoesUso: e.target.value })} />
          <textarea rows={5} className={clinicFieldClass} placeholder="Revisão de sistemas" value={anamneseForm.revisaoSistemas} onChange={(e) => setAnamneseForm({ ...anamneseForm, revisaoSistemas: e.target.value })} />
          <textarea rows={5} className={clinicFieldClass} placeholder="Exame físico geral" value={anamneseForm.exameFisicoGeral} onChange={(e) => setAnamneseForm({ ...anamneseForm, exameFisicoGeral: e.target.value })} />
          <textarea rows={5} className={clinicFieldClass} placeholder="Hipótese diagnóstica" value={anamneseForm.hipoteseDiagnostica} onChange={(e) => setAnamneseForm({ ...anamneseForm, hipoteseDiagnostica: e.target.value })} />
          <textarea rows={5} className={clinicFieldClass} placeholder="Conduta inicial" value={anamneseForm.condutaInicial} onChange={(e) => setAnamneseForm({ ...anamneseForm, condutaInicial: e.target.value })} />
        </form>
      </ClinicModal>

      <ClinicModal open={modal === 'avaliacao'} onOpenChange={(open) => !open && setModal(null)} title="Solicitar avaliação" description="Interconsulta/parecer dentro do mesmo atendimento ambulatorial." size="lg" footer={footer('clinic-evaluation-form', 'Solicitar avaliação')}>
        <form id="clinic-evaluation-form" onSubmit={salvarAvaliacao} className="space-y-3">
          <select className={clinicFieldClass} value={avaliacaoForm.profissionalResponsavelId} onChange={(e) => {
            const profissional = profissionalMap.get(e.target.value)
            setAvaliacaoForm({ ...avaliacaoForm, profissionalResponsavelId: e.target.value, especialidade: profissional?.especialidade || avaliacaoForm.especialidade })
          }}>
            <option value="">Profissional responsável (opcional)</option>
            {data.profissionais.map((item) => <option key={item.id} value={item.id}>{item.nome} · {item.especialidade || item.cbo || 'Equipe clínica'}</option>)}
          </select>
          <input className={clinicFieldClass} placeholder="Especialidade" value={avaliacaoForm.especialidade} onChange={(e) => setAvaliacaoForm({ ...avaliacaoForm, especialidade: e.target.value })} />
          <select className={clinicFieldClass} value={avaliacaoForm.prioridade} onChange={(e) => setAvaliacaoForm({ ...avaliacaoForm, prioridade: e.target.value })}>
            <option value="rotina">Rotina</option><option value="prioritaria">Prioritária</option>
          </select>
          <textarea required rows={6} className={clinicFieldClass} placeholder="Motivo da avaliação *" value={avaliacaoForm.motivo} onChange={(e) => setAvaliacaoForm({ ...avaliacaoForm, motivo: e.target.value })} />
        </form>
      </ClinicModal>

      <ClinicModal open={modal === 'parecer'} onOpenChange={(open) => !open && setModal(null)} title="Registrar parecer" description="Conclusão da avaliação interprofissional." size="lg" footer={footer('clinic-opinion-form', 'Concluir parecer')}>
        <form id="clinic-opinion-form" onSubmit={salvarParecer} className="space-y-3">
          <select className={clinicFieldClass} value={parecerForm.profissionalResponsavelId} onChange={(e) => setParecerForm({ ...parecerForm, profissionalResponsavelId: e.target.value })}>
            <option value="">Profissional responsável</option>
            {data.profissionais.map((item) => <option key={item.id} value={item.id}>{item.nome} · {item.especialidade || item.cbo || 'Equipe clínica'}</option>)}
          </select>
          <textarea required rows={9} className={clinicFieldClass} placeholder="Parecer clínico *" value={parecerForm.parecer} onChange={(e) => setParecerForm({ ...parecerForm, parecer: e.target.value })} />
        </form>
      </ClinicModal>

      <ClinicModal open={modal === 'documento'} onOpenChange={(open) => !open && setModal(null)} title="Novo documento clínico" description="Receituário, orientação, atestado, declaração ou relatório." size="lg" footer={footer('clinic-document-form', 'Salvar documento')}>
        <form id="clinic-document-form" onSubmit={salvarDocumento} className="space-y-3">
          <select className={clinicFieldClass} value={documentoForm.tipoDocumento} onChange={(e) => setDocumentoForm({ ...documentoForm, tipoDocumento: e.target.value })}>
            <option value="receituario">Receituário</option><option value="orientacao">Orientação</option><option value="atestado">Atestado</option><option value="declaracao">Declaração</option><option value="relatorio">Relatório</option><option value="outro">Outro</option>
          </select>
          <input className={clinicFieldClass} placeholder="Título" value={documentoForm.titulo} onChange={(e) => setDocumentoForm({ ...documentoForm, titulo: e.target.value })} />
          <select className={clinicFieldClass} value={documentoForm.prescricaoId} onChange={(e) => setDocumentoForm({ ...documentoForm, prescricaoId: e.target.value })}>
            <option value="">Sem vínculo direto com prescrição</option>
            {prescricoes.map((item) => <option key={item.id} value={item.id}>{item.titulo || item.tipo} · {fmt(item.prescrita_em)}</option>)}
          </select>
          <textarea required rows={10} className={clinicFieldClass} placeholder="Conteúdo do documento *" value={documentoForm.conteudo} onChange={(e) => setDocumentoForm({ ...documentoForm, conteudo: e.target.value })} />
        </form>
      </ClinicModal>

      <ClinicModal open={modal === 'laudo'} onOpenChange={(open) => !open && setModal(null)} title="Registrar laudo" description={exames.find((item) => item.id === laudoForm.exameId)?.descricao || 'Exame'} size="lg" footer={footer('clinic-report-form', laudoForm.assinar ? 'Salvar e assinar' : 'Salvar laudo')}>
        <form id="clinic-report-form" onSubmit={salvarLaudo} className="space-y-3">
          <textarea rows={4} className={clinicFieldClass} placeholder="Resumo do resultado" value={laudoForm.resultadoResumo} onChange={(e) => setLaudoForm({ ...laudoForm, resultadoResumo: e.target.value })} />
          <textarea required rows={10} className={clinicFieldClass} placeholder="Texto do laudo *" value={laudoForm.laudoTexto} onChange={(e) => setLaudoForm({ ...laudoForm, laudoTexto: e.target.value })} />
          <label className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-700">
            <input type="checkbox" checked={laudoForm.assinar} onChange={(e) => setLaudoForm({ ...laudoForm, assinar: e.target.checked })} />
            Assinar e tornar o laudo imutável
          </label>
        </form>
      </ClinicModal>
    </>
  )
}
