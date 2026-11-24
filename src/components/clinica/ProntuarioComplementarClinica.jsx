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
  Pencil,
  Plus,
  Save,
  ShieldCheck,
  Stethoscope,
  UsersRound,
} from 'lucide-react'
import {
  ClinicCombobox,
  ClinicEmptyState,
  ClinicFormField,
  ClinicFormGrid,
  ClinicFormHint,
  ClinicFormSection,
  ClinicLoading,
  ClinicPanel,
  ClinicStatusBadge,
  clinicFieldClass,
  clinicPrimaryButtonClass,
  clinicSecondaryButtonClass,
} from './ClinicUI'
import { ClinicModal } from './ClinicOverlay'
import ClinicTussProcedureAutocomplete from './ClinicTussProcedureAutocomplete'
import { notify } from '../../lib/notify'
import { clinicConfirm, clinicSuccess } from '../../lib/clinicFeedback'
import {
  assinarAdendoRegistroClinicoClinica,
  assinarAnamneseClinica,
  assinarDocumentoClinicoClinica,
  atualizarAdendoRegistroClinicoClinica,
  atualizarAnamneseRascunhoClinica,
  carregarComplementoProntuarioClinica,
  criarAdendoRegistroClinicoClinica,
  criarAvaliacaoInterprofissionalClinica,
  cancelarProcedimentoExecutadoClinica,
  criarDocumentoClinicoClinica,
  listarVersoesAnamneseClinica,
  registrarAnamneseClinica,
  registrarLaudoExameClinica,
  registrarProcedimentoExecutadoClinica,
  registrarTriagemClinica,
  responderAvaliacaoInterprofissionalClinica,
} from '../../services/clinicaWorkspaceService'
import {
  carregarRascunhoProntuarioClinica,
  excluirRascunhoProntuarioClinica,
  listarTemplatesProntuarioClinica,
  listarVersoesRascunhoProntuarioClinica,
  salvarRascunhoProntuarioClinica,
  salvarTemplateProntuarioClinica,
} from '../../services/clinicaProntuarioService'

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
const emptyAdendo = { id: '', tipoRegistro: '', registroOrigemId: '', titulo: '', conteudo: '', assinar: true }
const emptyDocumento = { tipoDocumento: 'orientacao', titulo: '', conteudo: '', prescricaoId: '' }
const emptyLaudo = { exameId: '', resultadoResumo: '', laudoTexto: '', assinar: true }

const localDateTimeInput = (value = new Date()) => {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (part) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const criarProcedimentoVazio = () => ({
  codigoTuss: '',
  descricao: '',
  executadoEm: localDateTimeInput(),
  fimEm: '',
  quantidade: '1',
  profissionalId: '',
  viaAcesso: '',
  tecnicaUtilizada: '',
  reducaoAcrescimo: '1',
  grauParticipacao: '',
})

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
    procedimentosExecutados: [],
    adendos: [],
    profissionais: [],
    historico: [],
    prontidao: null,
  })
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [modal, setModal] = useState(null)
  const [triagemForm, setTriagemForm] = useState(emptyTriagem)
  const [anamneseForm, setAnamneseForm] = useState(emptyAnamnese)
  const [anamneseEditandoId, setAnamneseEditandoId] = useState(null)
  const [anamneseTemplates, setAnamneseTemplates] = useState([])
  const [templateAnamneseNome, setTemplateAnamneseNome] = useState('')
  const [autosaveAnamnese, setAutosaveAnamnese] = useState('idle')
  const [versoesAnamnese, setVersoesAnamnese] = useState([])
  const [anamneseHistorico, setAnamneseHistorico] = useState(null)
  const [versoesRascunhoAnamnese, setVersoesRascunhoAnamnese] = useState([])
  const [avaliacaoForm, setAvaliacaoForm] = useState(emptyAvaliacao)
  const [parecerForm, setParecerForm] = useState(emptyParecer)
  const [adendoForm, setAdendoForm] = useState(emptyAdendo)
  const [documentoForm, setDocumentoForm] = useState(emptyDocumento)
  const [laudoForm, setLaudoForm] = useState(emptyLaudo)
  const [procedimentoForm, setProcedimentoForm] = useState(() => criarProcedimentoVazio())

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

  const abrirProcedimentoExecutado = () => {
    setProcedimentoForm({
      ...criarProcedimentoVazio(),
      profissionalId: profissionalId || '',
    })
    setModal('procedimento-executado')
  }

  const salvarProcedimentoExecutado = async (event) => {
    event.preventDefault()
    await run(async () => {
      await registrarProcedimentoExecutadoClinica({
        tenantId,
        atendimentoId: atendimento.id,
        codigoTuss: procedimentoForm.codigoTuss,
        descricao: procedimentoForm.descricao,
        executadoEm: procedimentoForm.executadoEm,
        fimEm: procedimentoForm.fimEm || null,
        quantidade: procedimentoForm.quantidade,
        profissionalId: procedimentoForm.profissionalId || profissionalId || null,
        viaAcesso: procedimentoForm.viaAcesso,
        tecnicaUtilizada: procedimentoForm.tecnicaUtilizada,
        reducaoAcrescimo: procedimentoForm.reducaoAcrescimo,
        grauParticipacao: procedimentoForm.grauParticipacao,
      })
      setProcedimentoForm(criarProcedimentoVazio())
    }, 'Procedimento registrado!', 'O ato executado será materializado automaticamente na guia TISS ao gerar ou encerrar o atendimento.')
  }

  const cancelarProcedimentoExecutado = async (item) => {
    if (!item?.id || item.guia_item_id) return
    const confirmed = await clinicConfirm({
      title: 'Cancelar procedimento executado?',
      text: 'O registro ficará preservado como cancelado e não será enviado para a guia TISS.',
      confirmText: 'Cancelar procedimento',
      cancelText: 'Voltar',
      danger: true,
      icon: 'warning',
    })
    if (!confirmed) return

    setSaving(true)
    try {
      await cancelarProcedimentoExecutadoClinica({
        tenantId,
        procedimentoId: item.id,
        motivo: 'Cancelado no prontuário antes da materialização TISS.',
      })
      await carregar()
      await onChanged?.()
      await clinicSuccess('Procedimento cancelado!', 'O item não será materializado no faturamento.')
    } catch (error) {
      notify.error(error.message || 'Não foi possível cancelar o procedimento.')
    } finally {
      setSaving(false)
    }
  }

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

  const chaveRascunhoAnamnese = anamneseEditandoId ? `editar:${anamneseEditandoId}` : 'novo'

  const carregarTemplatesAnamnese = useCallback(async () => {
    if (!tenantId) return
    try {
      setAnamneseTemplates(await listarTemplatesProntuarioClinica({
        tenantId,
        tipoRegistro: 'anamnese',
      }))
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar modelos de anamnese.')
    }
  }, [tenantId])

  useEffect(() => {
    void carregarTemplatesAnamnese()
  }, [carregarTemplatesAnamnese])

  const abrirNovaAnamnese = async () => {
    if (!tenantId || !atendimento?.id) return
    setAnamneseEditandoId(null)
    setTemplateAnamneseNome('')
    setAutosaveAnamnese('idle')
    setAnamneseForm(emptyAnamnese)
    setModal('anamnese')
    try {
      const draft = await carregarRascunhoProntuarioClinica({
        tenantId,
        atendimentoId: atendimento.id,
        tipoRegistro: 'anamnese',
        chave: 'novo',
      })
      if (draft?.payload) {
        setAnamneseForm({ ...emptyAnamnese, ...draft.payload })
        setAutosaveAnamnese('restored')
      }
    } catch (error) {
      notify.error(error.message || 'Não foi possível recuperar o rascunho automático da anamnese.')
    }
  }

  const editarAnamnese = async (item) => {
    if (!item?.id || item.assinado_em || fechado) return
    const base = {
      queixaPrincipal: item.queixa_principal || '',
      historiaDoencaAtual: item.historia_doenca_atual || '',
      antecedentesPessoais: item.antecedentes_pessoais || '',
      antecedentesFamiliares: item.antecedentes_familiares || '',
      habitosVida: item.habitos_vida || '',
      medicacoesUso: item.medicacoes_uso || '',
      revisaoSistemas: item.revisao_sistemas || '',
      exameFisicoGeral: item.exame_fisico_geral || '',
      hipoteseDiagnostica: item.hipotese_diagnostica || '',
      condutaInicial: item.conduta_inicial || '',
    }

    setAnamneseEditandoId(item.id)
    setTemplateAnamneseNome('')
    setAutosaveAnamnese('idle')
    setAnamneseForm(base)
    setModal('anamnese')

    try {
      const draft = await carregarRascunhoProntuarioClinica({
        tenantId,
        atendimentoId: atendimento.id,
        tipoRegistro: 'anamnese',
        chave: `editar:${item.id}`,
      })
      if (draft?.payload) {
        setAnamneseForm({ ...base, ...draft.payload })
        setAutosaveAnamnese('restored')
      }
    } catch (error) {
      notify.error(error.message || 'Não foi possível recuperar a edição automática da anamnese.')
    }
  }

  useEffect(() => {
    if (modal !== 'anamnese' || !tenantId || !atendimento?.id || fechado) return undefined
    const hasContent = Object.values(anamneseForm).some((value) => String(value || '').trim())
    if (!hasContent) return undefined

    setAutosaveAnamnese('pending')
    const timer = window.setTimeout(async () => {
      try {
        await salvarRascunhoProntuarioClinica({
          tenantId,
          atendimentoId: atendimento.id,
          pacienteId,
          profissionalId,
          tipoRegistro: 'anamnese',
          chave: chaveRascunhoAnamnese,
          formato: 'estruturada',
          payload: anamneseForm,
        })
        setAutosaveAnamnese('saved')
      } catch {
        setAutosaveAnamnese('error')
      }
    }, 1200)

    return () => window.clearTimeout(timer)
  }, [
    modal,
    tenantId,
    atendimento?.id,
    pacienteId,
    profissionalId,
    fechado,
    chaveRascunhoAnamnese,
    anamneseForm,
  ])

  const aplicarTemplateAnamnese = (templateId) => {
    const template = anamneseTemplates.find((item) => item.id === templateId)
    if (!template) return
    setAnamneseForm((current) => ({ ...current, ...(template.payload || {}) }))
  }

  const salvarModeloAnamnese = async () => {
    if (!templateAnamneseNome.trim()) {
      notify.error('Informe um nome para o modelo.')
      return
    }
    try {
      await salvarTemplateProntuarioClinica({
        tenantId,
        tipoRegistro: 'anamnese',
        nome: templateAnamneseNome,
        formato: 'estruturada',
        escopo: 'pessoal',
        payload: anamneseForm,
      })
      setTemplateAnamneseNome('')
      await carregarTemplatesAnamnese()
      notify.success('Modelo de anamnese salvo.')
    } catch (error) {
      notify.error(error.message || 'Falha ao salvar modelo de anamnese.')
    }
  }

  const abrirHistoricoAnamnese = async (item) => {
    setAnamneseHistorico(item)
    setVersoesAnamnese([])
    setModal('historico-anamnese')
    try {
      setVersoesAnamnese(await listarVersoesAnamneseClinica({
        tenantId,
        anamneseId: item.id,
      }))
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar versões da anamnese.')
    }
  }

  const abrirHistoricoRascunhoAnamnese = async () => {
    if (!tenantId || !atendimento?.id) return
    setVersoesRascunhoAnamnese([])
    setModal('historico-rascunho-anamnese')
    try {
      const versoes = await listarVersoesRascunhoProntuarioClinica({
        tenantId,
        atendimentoId: atendimento.id,
        tipoRegistro: 'anamnese',
        chave: chaveRascunhoAnamnese,
      })
      setVersoesRascunhoAnamnese(versoes)
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar versões do rascunho da anamnese.')
    }
  }

  const restaurarVersaoRascunhoAnamnese = async (version) => {
    if (!tenantId || !atendimento?.id || !version?.payload) return
    setSaving(true)
    try {
      const payload = { ...emptyAnamnese, ...version.payload }
      await salvarRascunhoProntuarioClinica({
        tenantId,
        atendimentoId: atendimento.id,
        pacienteId,
        profissionalId,
        tipoRegistro: 'anamnese',
        chave: chaveRascunhoAnamnese,
        formato: 'estruturada',
        payload,
      })
      setAnamneseForm(payload)
      setAutosaveAnamnese('restored')
      setVersoesRascunhoAnamnese([])
      setModal('anamnese')
      notify.success(`Versão ${version.versao || 1} restaurada como novo estado do rascunho da anamnese.`)
    } catch (error) {
      notify.error(error.message || 'Falha ao restaurar a versão do rascunho da anamnese.')
    } finally {
      setSaving(false)
    }
  }

  const salvarAnamnese = async (event) => {
    event.preventDefault()
    await run(async () => {
      if (anamneseEditandoId) {
        await atualizarAnamneseRascunhoClinica({
          tenantId,
          anamneseId: anamneseEditandoId,
          form: anamneseForm,
        })
      } else {
        await registrarAnamneseClinica({
          tenantId,
          atendimentoId: atendimento.id,
          pacienteId,
          profissionalId,
          form: anamneseForm,
        })
      }
      await excluirRascunhoProntuarioClinica({
        tenantId,
        atendimentoId: atendimento.id,
        tipoRegistro: 'anamnese',
        chave: chaveRascunhoAnamnese,
      })
      setAnamneseEditandoId(null)
      setAutosaveAnamnese('idle')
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

  const abrirAdendoRegistro = ({ tipoRegistro, registroOrigemId, tituloBase }) => {
    setAdendoForm({
      ...emptyAdendo,
      tipoRegistro,
      registroOrigemId,
      titulo: `Adendo — ${tituloBase || 'registro clínico'}`,
      assinar: true,
    })
    setModal('adendo-registro')
  }

  const editarAdendoRegistro = (item) => {
    if (!item?.id || item.assinado_em) return
    setAdendoForm({
      id: item.id,
      tipoRegistro: item.tipo_registro,
      registroOrigemId: item.registro_origem_id,
      titulo: item.titulo || '',
      conteudo: item.conteudo || '',
      assinar: false,
    })
    setModal('adendo-registro')
  }

  const salvarAdendoRegistro = async (event) => {
    event.preventDefault()
    await run(async () => {
      const adendo = adendoForm.id
        ? await atualizarAdendoRegistroClinicoClinica({
            tenantId,
            adendoId: adendoForm.id,
            titulo: adendoForm.titulo,
            conteudo: adendoForm.conteudo,
          })
        : await criarAdendoRegistroClinicoClinica({
            tenantId,
            atendimentoId: atendimento.id,
            pacienteId,
            profissionalId,
            tipoRegistro: adendoForm.tipoRegistro,
            registroOrigemId: adendoForm.registroOrigemId,
            titulo: adendoForm.titulo,
            conteudo: adendoForm.conteudo,
          })

      if (adendoForm.assinar) {
        await assinarAdendoRegistroClinicoClinica({
          tenantId,
          adendoId: adendo.id,
        })
      }
      setAdendoForm(emptyAdendo)
    }, adendoForm.assinar ? 'Adendo assinado!' : 'Adendo salvo!', adendoForm.assinar
      ? 'O registro original foi preservado e o adendo agora é imutável.'
      : 'O adendo foi salvo como rascunho e pode ser revisado antes da assinatura.')
  }

  const assinarAdendoRegistro = async (item) => {
    await run(
      () => assinarAdendoRegistroClinicoClinica({ tenantId, adendoId: item.id }),
      'Adendo assinado!',
      'O adendo foi fechado, recebeu hash SHA-256 e agora é imutável.',
    )
  }

  const adendosDoRegistro = (tipoRegistro, registroOrigemId) => (
    (data.adendos || []).filter((item) => (
      item.tipo_registro === tipoRegistro && item.registro_origem_id === registroOrigemId
    ))
  )

  const renderAdendosRegistro = (tipoRegistro, registroOrigemId) => {
    const itens = adendosDoRegistro(tipoRegistro, registroOrigemId)
    if (!itens.length) return null
    return (
      <div className="mt-4 space-y-2">
        <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-500">Adendos do registro original</p>
        {itens.map((item) => (
          <div key={item.id} className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <ClinicStatusBadge tone={item.assinado_em ? 'emerald' : 'amber'}>
                    {item.assinado_em ? 'Adendo assinado' : 'Adendo em rascunho'}
                  </ClinicStatusBadge>
                  <span className="text-[10px] text-slate-400">{fmt(item.assinado_em || item.created_at)}</span>
                </div>
                <p className="mt-2 text-xs font-bold text-slate-900">{item.titulo || 'Adendo clínico'}</p>
              </div>
              {!item.assinado_em && (
                <div className="flex gap-2">
                  <button type="button" onClick={() => editarAdendoRegistro(item)} className={clinicSecondaryButtonClass}>
                    <Pencil className="h-4 w-4" />Editar
                  </button>
                  <button type="button" disabled={saving} onClick={() => void assinarAdendoRegistro(item)} className={clinicSecondaryButtonClass}>
                    <LockKeyhole className="h-4 w-4" />Assinar
                  </button>
                </div>
              )}
            </div>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{item.conteudo}</p>
            <p className="mt-2 text-[10px] text-slate-400">{item.clinica_profissionais?.nome || 'Equipe clínica'}</p>
          </div>
        ))}
      </div>
    )
  }

  const salvarDocumento = async (event) => {
    event.preventDefault()
    if (fechado || saving || !atendimento?.id || !pacienteId) return
    if (documentoForm.prescricaoId && !prescricoes.some(item => item.id === documentoForm.prescricaoId)) { notify.error('A prescrição selecionada não pertence ao atendimento atual.'); return }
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
    if (fechado || saving || !atendimento?.id) return
    if (!exames.some(item => item.id === laudoForm.exameId)) { notify.error('O exame selecionado não pertence ao atendimento atual.'); return }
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
            action={!fechado && !latestTriagem && <button type="button" onClick={() => setModal('triagem')} className={clinicPrimaryButtonClass}><Plus className="h-4 w-4" />Registrar triagem</button>}
          >
            {latestTriagem ? (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <ClinicStatusBadge tone={priorityTone[latestTriagem.prioridade_assistencial] || 'sky'}>{latestTriagem.prioridade_assistencial}</ClinicStatusBadge>
                  <ClinicStatusBadge tone="emerald">Concluída · imutável</ClinicStatusBadge>
                  <ClinicStatusBadge tone="slate">{fmt(latestTriagem.concluida_em)}</ClinicStatusBadge>
                </div>
                <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Queixa principal</p>
                  <p className="mt-2 text-sm leading-6 text-slate-800">{latestTriagem.queixa_principal || 'Não informada'}</p>
                </div>
                {latestTriagem.observacoes && <p className="rounded-2xl border border-slate-100 p-4 text-sm leading-6 text-slate-600">{latestTriagem.observacoes}</p>}
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => abrirAdendoRegistro({
                      tipoRegistro: 'triagem',
                      registroOrigemId: latestTriagem.id,
                      tituloBase: 'triagem ambulatorial',
                    })}
                    className={clinicSecondaryButtonClass}
                  >
                    <Plus className="h-4 w-4" />Adicionar adendo
                  </button>
                </div>
                {renderAdendosRegistro('triagem', latestTriagem.id)}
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

      {tab === 'procedimentos' && (
        <ClinicPanel
          title="Procedimentos executados"
          description="Fonte assistencial dos atos efetivamente realizados. O faturamento é materializado automaticamente na guia TISS usando preço contratual e saldo de autorização."
          icon={Stethoscope}
          action={!fechado && <button type="button" onClick={abrirProcedimentoExecutado} className={clinicPrimaryButtonClass}><Plus className="h-4 w-4" />Registrar procedimento</button>}
        >
          {data.procedimentosExecutados.length ? (
            <div className="space-y-3">
              {data.procedimentosExecutados.map((item) => {
                const materializado = Boolean(item.guia_item_id)
                const comErro = Boolean(item.materializacao_erro)
                const cancelado = item.status === 'cancelado'
                return (
                  <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <ClinicStatusBadge tone={cancelado ? 'rose' : materializado ? 'emerald' : comErro ? 'amber' : 'sky'}>
                            {cancelado ? 'Cancelado' : materializado ? 'Materializado na guia' : comErro ? 'Pendência de faturamento' : 'Aguardando guia'}
                          </ClinicStatusBadge>
                          <ClinicStatusBadge tone="violet">TUSS {item.codigo_tuss}</ClinicStatusBadge>
                          {Number(item.reducao_acrescimo || 1) !== 1 && <ClinicStatusBadge tone="amber">Fator {Number(item.reducao_acrescimo || 1).toFixed(2)}</ClinicStatusBadge>}
                        </div>
                        <p className="mt-2 font-bold text-slate-950">{item.descricao}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {fmt(item.executado_em)}
                          {item.fim_em ? ` até ${fmt(item.fim_em)}` : ''}
                          {' · '}Qtd. {item.quantidade}
                          {' · '}{item.clinica_profissionais?.nome || 'Executante do atendimento'}
                        </p>
                        {(item.via_acesso || item.tecnica_utilizada || item.grau_participacao) && (
                          <p className="mt-2 text-xs text-slate-500">
                            {[
                              item.via_acesso && `Via ${item.via_acesso}`,
                              item.tecnica_utilizada && `Técnica ${item.tecnica_utilizada}`,
                              item.grau_participacao && `Grau ${item.grau_participacao}`,
                            ].filter(Boolean).join(' · ')}
                          </p>
                        )}
                      </div>
                      {!fechado && !materializado && !cancelado && (
                        <button type="button" disabled={saving} onClick={() => void cancelarProcedimentoExecutado(item)} className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] font-semibold text-rose-700 disabled:opacity-50">
                          Cancelar
                        </button>
                      )}
                    </div>

                    {comErro && !cancelado && (
                      <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">Não foi possível materializar na guia</p>
                        <p className="mt-1 text-xs leading-5 text-amber-900">{item.materializacao_erro}</p>
                        <p className="mt-1 text-[10px] text-amber-700">O ato clínico permanece preservado. Corrija a precificação/autorização e gere a guia novamente.</p>
                      </div>
                    )}

                    {materializado && (
                      <div className="mt-3 rounded-xl border border-emerald-100 bg-emerald-50/70 p-3 text-xs text-emerald-900">
                        Vinculado ao item TISS {String(item.guia_item_id).slice(0, 8)}… sem duplicar o procedimento assistencial.
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          ) : <ClinicEmptyState title="Nenhum procedimento executado" description="Registre somente atos efetivamente realizados neste atendimento. Solicitações e autorizações não são tratadas como execução." icon={Stethoscope} />}
        </ClinicPanel>
      )}

      {tab === 'anamnese' && (
        <ClinicPanel
          title="Anamnese estruturada"
          description="História clínica, antecedentes, hábitos, exame físico, hipótese e conduta inicial."
          icon={BookOpenCheck}
          action={!fechado && <button type="button" onClick={() => void abrirNovaAnamnese()} className={clinicPrimaryButtonClass}><Plus className="h-4 w-4" />Nova anamnese</button>}
        >
          {data.anamneses.length ? (
            <div className="space-y-3">
              {data.anamneses.map((item) => (
                <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap gap-2">
                        <ClinicStatusBadge tone={item.assinado_em ? 'emerald' : 'amber'}>{item.assinado_em ? 'Assinada' : 'Rascunho'}</ClinicStatusBadge>
                        <ClinicStatusBadge tone="violet">{item.clinica_profissionais?.especialidade || 'Avaliação clínica'}</ClinicStatusBadge>
                        <ClinicStatusBadge tone="slate">v{item.versao || 1}</ClinicStatusBadge>
                      </div>
                      <p className="mt-2 font-bold text-slate-950">{item.queixa_principal || 'Anamnese clínica'}</p>
                      <p className="mt-1 text-xs text-slate-500">{fmt(item.updated_at || item.created_at)} · {item.clinica_profissionais?.nome || 'Equipe clínica'}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {(item.versao || 1) > 1 && (
                        <button type="button" onClick={() => void abrirHistoricoAnamnese(item)} className={clinicSecondaryButtonClass}>
                          <History className="h-4 w-4" />Versões
                        </button>
                      )}
                      {!item.assinado_em && !fechado && (
                        <>
                          <button type="button" onClick={() => void editarAnamnese(item)} className={clinicSecondaryButtonClass}>
                            <Pencil className="h-4 w-4" />Editar
                          </button>
                          <button type="button" onClick={() => assinarAnamnese(item)} disabled={saving} className={clinicSecondaryButtonClass}>
                            <LockKeyhole className="h-4 w-4" />Assinar
                          </button>
                        </>
                      )}
                    </div>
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
                      <div className="flex flex-wrap gap-2">
                        {!['concluida', 'cancelada'].includes(item.status) && !fechado && (
                          <button type="button" onClick={() => abrirParecer(item)} className={clinicSecondaryButtonClass}>
                            <FileCheck2 className="h-4 w-4" />Responder
                          </button>
                        )}
                        {['concluida', 'cancelada'].includes(item.status) && (
                          <button
                            type="button"
                            onClick={() => abrirAdendoRegistro({
                              tipoRegistro: 'avaliacao_interprofissional',
                              registroOrigemId: item.id,
                              tituloBase: item.especialidade || 'avaliação interprofissional',
                            })}
                            className={clinicSecondaryButtonClass}
                          >
                            <Plus className="h-4 w-4" />Adendo
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-slate-700">{item.motivo}</p>
                    {item.parecer && (
                      <div className="mt-3 rounded-xl border border-emerald-100 bg-emerald-50/60 p-3">
                        <p className="text-[10px] font-bold uppercase text-emerald-700">Parecer · {responsavel?.nome || 'Profissional'}</p>
                        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-emerald-950">{item.parecer}</p>
                      </div>
                    )}
                    {renderAdendosRegistro('avaliacao_interprofissional', item.id)}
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
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <ClinicStatusBadge tone="emerald">Atendimento concluído · imutável</ClinicStatusBadge>
                  <button
                    type="button"
                    onClick={() => abrirAdendoRegistro({
                      tipoRegistro: 'encerramento',
                      registroOrigemId: encerramento.id,
                      tituloBase: 'encerramento ambulatorial',
                    })}
                    className={clinicSecondaryButtonClass}
                  >
                    <Plus className="h-4 w-4" />Adicionar adendo
                  </button>
                </div>
                <p className="text-sm font-bold text-slate-900">{encerramento.desfecho}</p>
                <p className="text-sm leading-6 text-slate-600">{encerramento.orientacoes}</p>
                {encerramento.retorno_em && <p className="text-xs text-slate-500">Retorno: {new Date(encerramento.retorno_em).toLocaleDateString('pt-BR')}</p>}
                {encerramento.destino_encaminhamento && <p className="text-xs text-slate-500">Encaminhamento: {encerramento.destino_encaminhamento}</p>}
                {renderAdendosRegistro('encerramento', encerramento.id)}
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

      <ClinicModal
        open={modal === 'procedimento-executado'}
        onOpenChange={(open) => { if (!open) { setModal(null); setProcedimentoForm(criarProcedimentoVazio()) } }}
        title="Registrar procedimento executado"
        description="Registre o ato realizado. O valor não é informado aqui: será calculado pela tabela/contrato vigente no faturamento."
        size="xl"
        footer={footer('clinic-performed-procedure-form', 'Registrar procedimento')}
      >
        <form id="clinic-performed-procedure-form" onSubmit={salvarProcedimentoExecutado} className="space-y-4">
          <ClinicFormSection title="Procedimento executado" description="Selecione o procedimento oficial e registre os dados reais da execução." icon={CheckCircle2} tone="blue">
            <ClinicTussProcedureAutocomplete
              codigo={procedimentoForm.codigoTuss}
              descricao={procedimentoForm.descricao}
              onSelect={(selected) => setProcedimentoForm((current) => ({
                ...current,
                codigoTuss: selected.codigo || '',
                descricao: selected.descricao || '',
              }))}
              label="Procedimento realizado — TUSS 22"
              placeholder="Digite código ou descrição do procedimento executado..."
            />
            <ClinicFormGrid columns={4} className="mt-4">
              <ClinicFormField label="Início" required>
                <input type="datetime-local" required className={clinicFieldClass} value={procedimentoForm.executadoEm} onChange={(e) => setProcedimentoForm({ ...procedimentoForm, executadoEm: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Fim">
                <input type="datetime-local" className={clinicFieldClass} value={procedimentoForm.fimEm} onChange={(e) => setProcedimentoForm({ ...procedimentoForm, fimEm: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Quantidade" required>
                <input type="number" min="0.0001" step="0.0001" inputMode="decimal" required className={clinicFieldClass} value={procedimentoForm.quantidade} onChange={(e) => setProcedimentoForm({ ...procedimentoForm, quantidade: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Fator TISS" hint="1,00 = normal">
                <input type="number" min="0.01" step="0.01" inputMode="decimal" className={clinicFieldClass} value={procedimentoForm.reducaoAcrescimo} onChange={(e) => setProcedimentoForm({ ...procedimentoForm, reducaoAcrescimo: e.target.value })} />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>

          <ClinicFormSection title="Execução profissional" description="Executante e campos técnicos complementares." icon={Stethoscope}>
            <ClinicFormGrid columns={3}>
              <ClinicFormField label="Profissional executante" className="xl:col-span-3">
                <ClinicCombobox
                  value={procedimentoForm.profissionalId}
                  onChange={(value) => setProcedimentoForm({ ...procedimentoForm, profissionalId: value })}
                  placeholder="Executante principal do atendimento"
                  searchPlaceholder="Digite nome, especialidade ou CBO..."
                  options={data.profissionais.map((item)=>({
                    value:item.id,
                    label:item.nome,
                    description:[item.especialidade, item.cbo ? 'CBO ' + item.cbo : ''].filter(Boolean).join(' · '),
                  }))}
                />
              </ClinicFormField>
              <ClinicFormField label="Via de acesso">
                <input className={clinicFieldClass} value={procedimentoForm.viaAcesso} onChange={(e) => setProcedimentoForm({ ...procedimentoForm, viaAcesso: e.target.value })} placeholder="Código TISS, quando aplicável" />
              </ClinicFormField>
              <ClinicFormField label="Técnica utilizada">
                <input className={clinicFieldClass} value={procedimentoForm.tecnicaUtilizada} onChange={(e) => setProcedimentoForm({ ...procedimentoForm, tecnicaUtilizada: e.target.value })} placeholder="Código TISS, quando aplicável" />
              </ClinicFormField>
              <ClinicFormField label="Grau de participação">
                <input className={clinicFieldClass} value={procedimentoForm.grauParticipacao} onChange={(e) => setProcedimentoForm({ ...procedimentoForm, grauParticipacao: e.target.value })} placeholder="Código TISS, quando aplicável" />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>

          <ClinicFormHint>
            Este registro comprova a execução assistencial. Ao gerar ou encerrar o atendimento, o MedSync cria o item da guia com a precificação contratual vigente, valida saldo de autorização e preserva o vínculo sem faturar duas vezes.
          </ClinicFormHint>
        </form>
      </ClinicModal>

      <ClinicModal presentation="drawer" open={modal === 'triagem'} onOpenChange={(open) => !open && setModal(null)} title="Triagem ambulatorial" description={atendimento?.clinica_pacientes?.nome || 'Paciente'} size="lg" footer={footer('clinic-triage-form', 'Salvar triagem')}>
        <form id="clinic-triage-form" onSubmit={salvarTriagem} className="space-y-4">
          <ClinicFormHint>Registre as informações observadas e selecione a prioridade assistencial conforme avaliação do profissional. O formulário não classifica automaticamente o risco.</ClinicFormHint>
          <ClinicFormSection title="Triagem" description="Queixa principal, prioridade assistencial e observações iniciais." icon={HeartPulse} tone="blue">
            <ClinicFormGrid>
              <ClinicFormField label="Queixa principal" className="md:col-span-2">
                <textarea rows={4} className={clinicFieldClass + ' min-h-28'} placeholder="Queixa principal" value={triagemForm.queixaPrincipal} onChange={(e) => setTriagemForm({ ...triagemForm, queixaPrincipal: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Prioridade assistencial" hint="Classificação registrada pelo profissional.">
                <select className={clinicFieldClass} value={triagemForm.prioridadeAssistencial} onChange={(e) => setTriagemForm({ ...triagemForm, prioridadeAssistencial: e.target.value })}>
                  <option value="rotina">Rotina</option><option value="atencao">Atenção</option><option value="prioritaria">Prioritária</option>
                </select>
              </ClinicFormField>
              <ClinicFormField label="Observações da triagem" className="md:col-span-2">
                <textarea rows={5} className={clinicFieldClass + ' min-h-28'} placeholder="Observações da triagem" value={triagemForm.observacoes} onChange={(e) => setTriagemForm({ ...triagemForm, observacoes: e.target.value })} />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
        </form>
      </ClinicModal>

      <ClinicModal
        presentation="drawer"
        open={modal === 'anamnese'}
        onOpenChange={(open) => !open && setModal(null)}
        title={anamneseEditandoId ? 'Editar anamnese' : 'Nova anamnese'}
        description={`${atendimento?.clinica_pacientes?.nome || 'Paciente'} · Episódio ${atendimento?.codigo_atendimento || atendimento?.numero_atendimento || '—'}` }
        size="xl"
        footer={footer('clinic-anamnesis-form', anamneseEditandoId ? 'Salvar nova versão' : 'Salvar anamnese')}
      >
        <form id="clinic-anamnesis-form" onSubmit={salvarAnamnese} className="space-y-4">
          <ClinicFormSection title="Modelo de anamnese" description="Aplique um modelo ou salve o conteúdo atual como referência." icon={BookOpenCheck} tone="blue">
            <ClinicFormGrid>
              <ClinicFormField label="Aplicar modelo">
                <ClinicCombobox
                  value=""
                  onChange={(value) => aplicarTemplateAnamnese(value)}
                  placeholder="Selecione um modelo..."
                  searchPlaceholder="Digite o nome do modelo..."
                  options={anamneseTemplates.map((template)=>({ value:template.id, label:template.nome }))}
                />
              </ClinicFormField>
              <ClinicFormField label="Salvar como modelo" hint="Informe um nome e use o botão ao lado.">
                <div className="flex gap-2">
                  <input className={clinicFieldClass} placeholder="Nome do modelo" value={templateAnamneseNome} onChange={(e) => setTemplateAnamneseNome(e.target.value)} />
                  <button type="button" onClick={() => void salvarModeloAnamnese()} className={clinicSecondaryButtonClass}><Save className="h-4 w-4" />Modelo</button>
                </div>
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>

          <ClinicFormSection title="Queixa e história atual" description="Contexto da consulta e evolução dos sintomas relatados." icon={ClipboardList}>
            <ClinicFormGrid>
              <ClinicFormField label="Queixa principal" className="md:col-span-2">
                <textarea rows={4} className={clinicFieldClass + ' min-h-28'} placeholder="Queixa principal" value={anamneseForm.queixaPrincipal} onChange={(e) => setAnamneseForm({ ...anamneseForm, queixaPrincipal: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="História da doença atual" className="md:col-span-2"><textarea rows={5} className={clinicFieldClass + ' min-h-32'} placeholder="História da doença atual" value={anamneseForm.historiaDoencaAtual} onChange={(e) => setAnamneseForm({ ...anamneseForm, historiaDoencaAtual: e.target.value })} /></ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
          <ClinicFormSection title="Antecedentes e hábitos" description="Histórico pessoal, familiar, hábitos e medicações informadas." icon={BookOpenCheck} tone="blue">
            <ClinicFormGrid>
              <ClinicFormField label="Antecedentes pessoais"><textarea rows={5} className={clinicFieldClass + ' min-h-32'} placeholder="Antecedentes pessoais" value={anamneseForm.antecedentesPessoais} onChange={(e) => setAnamneseForm({ ...anamneseForm, antecedentesPessoais: e.target.value })} /></ClinicFormField>
              <ClinicFormField label="Antecedentes familiares"><textarea rows={5} className={clinicFieldClass + ' min-h-32'} placeholder="Antecedentes familiares" value={anamneseForm.antecedentesFamiliares} onChange={(e) => setAnamneseForm({ ...anamneseForm, antecedentesFamiliares: e.target.value })} /></ClinicFormField>
              <ClinicFormField label="Hábitos de vida"><textarea rows={5} className={clinicFieldClass + ' min-h-32'} placeholder="Hábitos de vida" value={anamneseForm.habitosVida} onChange={(e) => setAnamneseForm({ ...anamneseForm, habitosVida: e.target.value })} /></ClinicFormField>
              <ClinicFormField label="Medicações em uso"><textarea rows={5} className={clinicFieldClass + ' min-h-32'} placeholder="Medicações em uso" value={anamneseForm.medicacoesUso} onChange={(e) => setAnamneseForm({ ...anamneseForm, medicacoesUso: e.target.value })} /></ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
          <ClinicFormSection title="Avaliação clínica" description="Revisão de sistemas, exame físico, hipótese e conduta." icon={Stethoscope}>
            <ClinicFormGrid>
              <ClinicFormField label="Revisão de sistemas"><textarea rows={5} className={clinicFieldClass + ' min-h-32'} placeholder="Revisão de sistemas" value={anamneseForm.revisaoSistemas} onChange={(e) => setAnamneseForm({ ...anamneseForm, revisaoSistemas: e.target.value })} /></ClinicFormField>
              <ClinicFormField label="Exame físico geral"><textarea rows={5} className={clinicFieldClass + ' min-h-32'} placeholder="Exame físico geral" value={anamneseForm.exameFisicoGeral} onChange={(e) => setAnamneseForm({ ...anamneseForm, exameFisicoGeral: e.target.value })} /></ClinicFormField>
              <ClinicFormField label="Hipótese diagnóstica"><textarea rows={5} className={clinicFieldClass + ' min-h-32'} placeholder="Hipótese diagnóstica" value={anamneseForm.hipoteseDiagnostica} onChange={(e) => setAnamneseForm({ ...anamneseForm, hipoteseDiagnostica: e.target.value })} /></ClinicFormField>
              <ClinicFormField label="Conduta inicial" className="md:col-span-2"><textarea rows={5} className={clinicFieldClass + ' min-h-32'} placeholder="Conduta inicial" value={anamneseForm.condutaInicial} onChange={(e) => setAnamneseForm({ ...anamneseForm, condutaInicial: e.target.value })} /></ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>

          <ClinicFormHint tone="warning">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>A anamnese fica editável e versionada até a assinatura; depois torna-se imutável.</span>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">
                  {autosaveAnamnese === 'pending' && 'Salvando rascunho...'}
                  {autosaveAnamnese === 'saved' && 'Rascunho salvo automaticamente'}
                  {autosaveAnamnese === 'restored' && 'Rascunho automático recuperado'}
                  {autosaveAnamnese === 'error' && 'Falha no autosave'}
                </span>
                {['saved', 'restored'].includes(autosaveAnamnese) && (
                  <button type="button" onClick={() => void abrirHistoricoRascunhoAnamnese()} className={clinicSecondaryButtonClass}>
                    <History className="h-4 w-4" />Versões do rascunho
                  </button>
                )}
              </div>
            </div>
          </ClinicFormHint>
        </form>
      </ClinicModal>

      <ClinicModal
        open={modal === 'historico-rascunho-anamnese'}
        onOpenChange={(open) => {
          if (!open) {
            setVersoesRascunhoAnamnese([])
            setModal('anamnese')
          }
        }}
        title="Versões do rascunho da anamnese"
        description="Snapshots privados do autosave. A restauração cria um novo estado e preserva as versões anteriores."
        size="lg"
      >
        <div className="space-y-3">
          {versoesRascunhoAnamnese.length ? versoesRascunhoAnamnese.map((version) => (
            <article key={version.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ClinicStatusBadge tone={version.atual ? 'sky' : 'slate'}>Versão {version.versao || 1}</ClinicStatusBadge>
                  {version.atual && <ClinicStatusBadge tone="emerald">Atual</ClinicStatusBadge>}
                </div>
                <span className="text-[10px] text-slate-400">{fmt(version.dataVersao || version.snapshot_em || version.updated_at)}</span>
              </div>
              <div className="mt-3 grid gap-2 md:grid-cols-2">
                {[
                  ['Queixa principal', version.payload?.queixaPrincipal],
                  ['História da doença atual', version.payload?.historiaDoencaAtual],
                  ['Antecedentes pessoais', version.payload?.antecedentesPessoais],
                  ['Antecedentes familiares', version.payload?.antecedentesFamiliares],
                  ['Hábitos de vida', version.payload?.habitosVida],
                  ['Medicações em uso', version.payload?.medicacoesUso],
                  ['Revisão de sistemas', version.payload?.revisaoSistemas],
                  ['Exame físico geral', version.payload?.exameFisicoGeral],
                  ['Hipótese diagnóstica', version.payload?.hipoteseDiagnostica],
                  ['Conduta inicial', version.payload?.condutaInicial],
                ].filter(([, value]) => value).map(([label, value]) => (
                  <div key={label} className="rounded-lg border border-slate-100 bg-white p-3">
                    <p className="text-[9px] font-bold uppercase tracking-wide text-slate-400">{label}</p>
                    <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-600">{value}</p>
                  </div>
                ))}
              </div>
              {!version.atual && (
                <div className="mt-4 flex justify-end">
                  <button type="button" disabled={saving} onClick={() => void restaurarVersaoRascunhoAnamnese(version)} className={clinicSecondaryButtonClass}>
                    <History className="h-4 w-4" />Restaurar esta versão
                  </button>
                </div>
              )}
            </article>
          )) : (
            <ClinicEmptyState title="Sem versões anteriores" description="Continue editando: o autosave preservará o estado anterior a cada alteração." icon={History} />
          )}
        </div>
      </ClinicModal>

      <ClinicModal
        open={modal === 'historico-anamnese'}
        onOpenChange={(open) => { if (!open) { setModal(null); setAnamneseHistorico(null); setVersoesAnamnese([]) } }}
        title="Histórico da anamnese"
        description={anamneseHistorico ? `Versão atual ${anamneseHistorico.versao || 1} · ${anamneseHistorico.queixa_principal || 'Anamnese clínica'}` : 'Anamnese'}
        size="lg"
      >
        <div className="space-y-3">
          {versoesAnamnese.length ? versoesAnamnese.map((version) => (
            <article key={version.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <ClinicStatusBadge tone="slate">Versão {version.versao}</ClinicStatusBadge>
                <span className="text-[10px] text-slate-400">{fmt(version.created_at)}</span>
              </div>
              <div className="mt-3 grid gap-2 md:grid-cols-2">
                {[
                  ['Queixa principal', version.snapshot?.queixa_principal],
                  ['História da doença atual', version.snapshot?.historia_doenca_atual],
                  ['Antecedentes pessoais', version.snapshot?.antecedentes_pessoais],
                  ['Antecedentes familiares', version.snapshot?.antecedentes_familiares],
                  ['Hábitos de vida', version.snapshot?.habitos_vida],
                  ['Medicações em uso', version.snapshot?.medicacoes_uso],
                  ['Revisão de sistemas', version.snapshot?.revisao_sistemas],
                  ['Exame físico geral', version.snapshot?.exame_fisico_geral],
                  ['Hipótese diagnóstica', version.snapshot?.hipotese_diagnostica],
                  ['Conduta inicial', version.snapshot?.conduta_inicial],
                ].filter(([, value]) => value).map(([label, value]) => (
                  <div key={label} className="rounded-lg border border-slate-100 bg-white p-3">
                    <p className="text-[9px] font-bold uppercase tracking-wide text-slate-400">{label}</p>
                    <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-600">{value}</p>
                  </div>
                ))}
              </div>
            </article>
          )) : <ClinicEmptyState title="Sem versões anteriores" description="Esta anamnese ainda não possui revisão anterior." icon={History} />}
        </div>
      </ClinicModal>

      <ClinicModal presentation="drawer" open={modal === 'avaliacao'} onOpenChange={(open) => !open && setModal(null)} title="Solicitar avaliação" description="Interconsulta/parecer dentro do mesmo atendimento ambulatorial." size="lg" footer={footer('clinic-evaluation-form', 'Solicitar avaliação')}>
        <form id="clinic-evaluation-form" onSubmit={salvarAvaliacao} className="space-y-4">
          <ClinicFormSection title="Avaliação interprofissional" description="Solicite avaliação de outro profissional ou especialidade." icon={UsersRound} tone="blue">
            <ClinicFormGrid>
              <ClinicFormField label="Profissional responsável">
                <ClinicCombobox
                  value={avaliacaoForm.profissionalResponsavelId}
                  onChange={(value) => {
                    const profissional = profissionalMap.get(value)
                    setAvaliacaoForm({ ...avaliacaoForm, profissionalResponsavelId: value, especialidade: profissional?.especialidade || avaliacaoForm.especialidade })
                  }}
                  placeholder="Profissional responsável (opcional)"
                  searchPlaceholder="Digite nome ou especialidade..."
                  options={data.profissionais.map((item)=>({
                    value:item.id,
                    label:item.nome,
                    description:item.especialidade || item.cbo || 'Equipe clínica',
                  }))}
                />
              </ClinicFormField>
              <ClinicFormField label="Especialidade">
                <input className={clinicFieldClass} placeholder="Especialidade" value={avaliacaoForm.especialidade} onChange={(e) => setAvaliacaoForm({ ...avaliacaoForm, especialidade: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Prioridade">
                <select className={clinicFieldClass} value={avaliacaoForm.prioridade} onChange={(e) => setAvaliacaoForm({ ...avaliacaoForm, prioridade: e.target.value })}>
                  <option value="rotina">Rotina</option><option value="prioritaria">Prioritária</option>
                </select>
              </ClinicFormField>
              <ClinicFormField label="Motivo da avaliação" required className="md:col-span-2">
                <textarea required rows={6} className={clinicFieldClass + ' min-h-36'} placeholder="Motivo da avaliação" value={avaliacaoForm.motivo} onChange={(e) => setAvaliacaoForm({ ...avaliacaoForm, motivo: e.target.value })} />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
        </form>
      </ClinicModal>

      <ClinicModal presentation="drawer" open={modal === 'parecer'} onOpenChange={(open) => !open && setModal(null)} title="Registrar parecer" description="Conclusão da avaliação interprofissional." size="lg" footer={footer('clinic-opinion-form', 'Concluir parecer')}>
        <form id="clinic-opinion-form" onSubmit={salvarParecer} className="space-y-4">
          <ClinicFormSection title="Parecer clínico" description="Registre a resposta da avaliação interprofissional." icon={FileCheck2} tone="blue">
            <ClinicFormField label="Profissional responsável">
              <ClinicCombobox
                value={parecerForm.profissionalResponsavelId}
                onChange={(value) => setParecerForm({ ...parecerForm, profissionalResponsavelId: value })}
                placeholder="Profissional responsável"
                searchPlaceholder="Digite nome ou especialidade..."
                options={data.profissionais.map((item)=>({
                  value:item.id,
                  label:item.nome,
                  description:item.especialidade || item.cbo || 'Equipe clínica',
                }))}
              />
            </ClinicFormField>
            <ClinicFormField label="Parecer" required className="mt-4">
              <textarea required rows={9} className={clinicFieldClass + ' min-h-48'} placeholder="Parecer clínico" value={parecerForm.parecer} onChange={(e) => setParecerForm({ ...parecerForm, parecer: e.target.value })} />
            </ClinicFormField>
          </ClinicFormSection>
        </form>
      </ClinicModal>

      <ClinicModal
        presentation="drawer"
        open={modal === 'adendo-registro'}
        onOpenChange={(open) => { if (!open) { setModal(null); setAdendoForm(emptyAdendo) } }}
        title={adendoForm.id ? 'Editar adendo clínico' : 'Novo adendo clínico'}
        description="O registro original permanece intacto. O adendo vira uma nova entrada auditável do mesmo episódio."
        size="lg"
        footer={footer('clinic-addendum-form', adendoForm.assinar ? 'Salvar e assinar adendo' : 'Salvar adendo')}
      >
        <form id="clinic-addendum-form" onSubmit={salvarAdendoRegistro} className="space-y-4">
          <ClinicFormHint tone="warning">
            O adendo complementa um registro já existente sem reescrever o original.
          </ClinicFormHint>
          <ClinicFormSection title="Adendo ao registro" description="Correção, complementação ou informação posterior." icon={FileText} tone="blue">
            <ClinicFormField label="Título">
              <input className={clinicFieldClass} placeholder="Título do adendo" value={adendoForm.titulo} onChange={(e) => setAdendoForm({ ...adendoForm, titulo: e.target.value })} />
            </ClinicFormField>
            <ClinicFormField label="Conteúdo" required className="mt-4">
              <textarea required rows={10} className={clinicFieldClass + ' min-h-52'} placeholder="Descreva a correção, complementação ou informação posterior sem reescrever o registro original." value={adendoForm.conteudo} onChange={(e) => setAdendoForm({ ...adendoForm, conteudo: e.target.value })} />
            </ClinicFormField>
            <label className="mt-4 flex cursor-pointer items-center gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 text-sm font-semibold text-indigo-900">
              <input type="checkbox" checked={adendoForm.assinar} onChange={(e) => setAdendoForm({ ...adendoForm, assinar: e.target.checked })} />
              Assinar agora e tornar o adendo imutável
            </label>
          </ClinicFormSection>
        </form>
      </ClinicModal>

      <ClinicModal presentation="drawer" open={modal === 'documento'} onOpenChange={(open) => !open && setModal(null)} title="Novo documento clínico" description={`${atendimento?.clinica_pacientes?.nome || 'Paciente'} · Episódio ${atendimento?.codigo_atendimento || atendimento?.numero_atendimento || '—'}`} size="xl" footer={footer('clinic-document-form', 'Salvar documento')}>
        <form id="clinic-document-form" onSubmit={salvarDocumento} className="space-y-4">
          <ClinicFormHint>O documento será salvo como rascunho vinculado ao episódio atual. Confira o conteúdo antes de assiná-lo na lista de documentos.</ClinicFormHint>
          <ClinicFormSection title="Identificação e vínculo" description="Tipo de documento e prescrição relacionada, quando aplicável." icon={FileText} tone="blue">
            <ClinicFormGrid>
              <ClinicFormField label="Tipo de documento">
                <select className={clinicFieldClass} value={documentoForm.tipoDocumento} onChange={(e) => setDocumentoForm({ ...documentoForm, tipoDocumento: e.target.value })}>
                  <option value="receituario">Receituário</option><option value="orientacao">Orientação</option><option value="atestado">Atestado</option><option value="declaracao">Declaração</option><option value="relatorio">Relatório</option><option value="outro">Outro</option>
                </select>
              </ClinicFormField>
              <ClinicFormField label="Título">
                <input className={clinicFieldClass} placeholder="Título" value={documentoForm.titulo} onChange={(e) => setDocumentoForm({ ...documentoForm, titulo: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Prescrição vinculada" className="md:col-span-2">
                <ClinicCombobox
                  value={documentoForm.prescricaoId}
                  onChange={(value) => setDocumentoForm({ ...documentoForm, prescricaoId: value })}
                  placeholder="Sem vínculo direto com prescrição"
                  searchPlaceholder="Digite título ou tipo da prescrição..."
                  options={prescricoes.map((item)=>({
                    value:item.id,
                    label:item.titulo || item.tipo,
                    description:fmt(item.prescrita_em),
                  }))}
                />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
          <ClinicFormSection title="Redação do documento" description="Texto que compõe o documento clínico." icon={FileText}>
            <ClinicFormField label="Conteúdo do documento" required>
              <textarea required rows={14} className={clinicFieldClass + ' min-h-64 resize-y'} placeholder="Conteúdo do documento" value={documentoForm.conteudo} onChange={(e) => setDocumentoForm({ ...documentoForm, conteudo: e.target.value })} />
            </ClinicFormField>
          </ClinicFormSection>
        </form>
      </ClinicModal>

      <ClinicModal presentation="drawer" open={modal === 'laudo'} onOpenChange={(open) => !open && setModal(null)} title="Registrar laudo" description={`${atendimento?.clinica_pacientes?.nome || 'Paciente'} · ${exames.find(item => item.id === laudoForm.exameId)?.descricao || 'Exame'}`} size="xl" footer={footer('clinic-report-form', laudoForm.assinar ? 'Salvar e assinar' : 'Salvar laudo')}>
        <form id="clinic-report-form" onSubmit={salvarLaudo} className="space-y-4">
          <ClinicFormHint tone="warning">Confira o exame selecionado e o paciente antes de registrar o resultado. A assinatura torna o laudo imutável.</ClinicFormHint>
          <ClinicFormSection title="Laudo do exame" description="Resumo e texto completo do laudo." icon={FlaskConical} tone="blue">
            <ClinicFormField label="Resumo do resultado">
              <textarea rows={4} className={clinicFieldClass + ' min-h-28'} placeholder="Resumo do resultado" value={laudoForm.resultadoResumo} onChange={(e) => setLaudoForm({ ...laudoForm, resultadoResumo: e.target.value })} />
            </ClinicFormField>
            <ClinicFormField label="Texto do laudo" required className="mt-4">
              <textarea required rows={14} className={clinicFieldClass + ' min-h-64 resize-y'} placeholder="Texto do laudo" value={laudoForm.laudoTexto} onChange={(e) => setLaudoForm({ ...laudoForm, laudoTexto: e.target.value })} />
            </ClinicFormField>
            <label className="mt-4 flex cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-700">
              <input type="checkbox" checked={laudoForm.assinar} onChange={(e) => setLaudoForm({ ...laudoForm, assinar: e.target.checked })} />
              Assinar e tornar o laudo imutável
            </label>
          </ClinicFormSection>
        </form>
      </ClinicModal>
    </>
  )
}
