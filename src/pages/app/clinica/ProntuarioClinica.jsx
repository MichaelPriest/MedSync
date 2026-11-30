import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import ClinicPatientLinks from '../../../components/clinica/ClinicPatientLinks'
import ClinicPatientPIC from '../../../components/clinica/ClinicPatientPIC'
import { AlertTriangle, CheckCircle2, ExternalLink, FlaskConical, HeartPulse, Loader2, LockKeyhole, Pencil, Save, Paperclip, Pill, Plus, Printer, Trash2, ShieldAlert, Upload } from 'lucide-react'
import { AtendimentoClinicoIcon as Activity, ProntuarioClinicoIcon as BookOpen, PlanoPicIcon as ClipboardCheck, DocumentoClinicoIcon as FileText, HistoricoGuiasIcon as History, AtendimentoClinicoIcon as Stethoscope, PacienteIcon as UserRound } from '../../../components/layout/MedSyncCoreIcons'
import {
  ClinicCombobox,
  ClinicEmptyState,
  ClinicFormField,
  ClinicFormGrid,
  ClinicFormHint,
  ClinicFormSection,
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
import ProntuarioComplementarClinica from '../../../components/clinica/ProntuarioComplementarClinica'
import ClinicDataTable from '../../../components/clinica/ClinicDataTable'
import ClinicTussProcedureAutocomplete from '../../../components/clinica/ClinicTussProcedureAutocomplete'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { clinicSuccess } from '../../../lib/clinicFeedback'
import {
  assinarPrescricaoClinica,
  criarExameClinica,
  criarPrescricaoClinica,
  criarUrlAssinadaAnexoClinica,
  listarAtendimentosClinica,
  registrarSinaisVitaisClinica,
  uploadAnexoClinica,
} from '../../../services/clinicaTissRuntimeService'
import {
  assinarEvolucaoClinica,
  atualizarEvolucaoRascunhoClinica,
  carregarProntuarioAmbulatorial,
  carregarProntuarioLongitudinalClinica,
  carregarRascunhoProntuarioClinica,
  criarAdendoEvolucaoClinica,
  criarAlertaPacienteClinica,
  criarDiagnosticoClinica,
  encerrarAtendimentoAmbulatorialClinica,
  excluirRascunhoProntuarioClinica,
  listarTemplatesProntuarioClinica,
  listarVersoesEvolucaoClinica,
  listarVersoesRascunhoProntuarioClinica,
  registrarEvolucaoEstruturadaClinica,
  salvarRascunhoProntuarioClinica,
  salvarTemplateProntuarioClinica,
} from '../../../services/clinicaProntuarioService'
import { gerarPrescricaoPdfClinica } from '../../../services/clinicaPrescriptionPrintService'

const emptyWorkspace = {
  evolucoes: [],
  sinaisVitais: [],
  prescricoes: [],
  exames: [],
  anexos: [],
  alertas: [],
  diagnosticos: [],
  encerramento: null,
}

const emptyLongitudinal = {
  paciente: null,
  atendimentos: [],
  timeline: [],
  alertas: [],
  alertasAtivos: [],
}

const emptyEvolucao = {
  tipo: 'evolucao',
  titulo: '',
  formato: 'soap',
  conteudo: '',
  subjetivo: '',
  objetivo: '',
  avaliacao: '',
  plano: '',
}

const emptyVital = {
  pressaoSistolica: '',
  pressaoDiastolica: '',
  frequenciaCardiaca: '',
  frequenciaRespiratoria: '',
  temperatura: '',
  spo2: '',
  pesoKg: '',
  alturaCm: '',
  glicemiaMgDl: '',
  escalaDor: '',
  observacao: '',
}

const emptyPrescricaoItem = {
  descricao: '',
  dose: '',
  unidade: '',
  via: '',
  frequencia: '',
  duracao: '',
  quantidade: '',
  instrucoes: '',
}

const criarPrescricaoVazia = () => ({
  tipo: 'medicamento',
  titulo: '',
  validadeAte: '',
  observacoes: '',
  itens: [{ ...emptyPrescricaoItem }],
})

const emptyExame = { codigoTuss: '', descricao: '', justificativa: '' }
const emptyDiagnostico = { sistemaCodigo: 'CID10', codigo: '', descricao: '', tipo: 'principal', status: 'suspeito' }
const emptyAlerta = { tipo: 'alergia', severidade: 'alta', descricao: '' }
const emptyEncerramento = { desfecho: 'conclusao', orientacoes: '', retornoEm: '', destinoEncaminhamento: '' }

const alertTone = {
  baixa: 'sky',
  media: 'amber',
  alta: 'rose',
  critica: 'rose',
}

const statusTone = {
  aberto: 'sky',
  em_atendimento: 'violet',
  aguardando_autorizacao: 'amber',
  pronto_faturar: 'emerald',
  encerrado: 'slate',
  cancelado: 'rose',
}

const formatDate = (value, withTime = true) => {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return withTime ? date.toLocaleString('pt-BR') : date.toLocaleDateString('pt-BR')
}

export default function ProntuarioClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [searchParams, setSearchParams] = useSearchParams()
  const pacienteQuery = searchParams.get('paciente')
  const atendimentoQuery = searchParams.get('atendimento')
  const [atendimentos, setAtendimentos] = useState([])
  const [atendimentoId, setAtendimentoId] = useState('')
  const [workspaceResult, setWorkspace] = useState({ chave: '', dados: emptyWorkspace })
  const [longitudinalResult, setLongitudinal] = useState({ chave: '', dados: emptyLongitudinal })
  const workspaceRequest = useRef(0)
  const longitudinalRequest = useRef(0)
  const [loading, setLoading] = useState(true)
  const [loadingWorkspace, setLoadingWorkspace] = useState(false)
  const [loadingLongitudinal, setLoadingLongitudinal] = useState(false)
  const [saving, setSaving] = useState(false)
  const [anexoLoading, setAnexoLoading] = useState(false)
  const anexoInputRef = useRef(null)
  const [tab, setTab] = useState('resumo')
  const [buscaProntuario, setBuscaProntuario] = useState('')
  const [modal, setModal] = useState(null)

  const [evolucaoForm, setEvolucaoForm] = useState(emptyEvolucao)
  const [evolucaoEditandoId, setEvolucaoEditandoId] = useState(null)
  const [evolucaoOrigemId, setEvolucaoOrigemId] = useState(null)
  const [evolucaoTemplates, setEvolucaoTemplates] = useState([])
  const [templateEvolucaoNome, setTemplateEvolucaoNome] = useState('')
  const [autosaveEvolucao, setAutosaveEvolucao] = useState('idle')
  const [versoesEvolucao, setVersoesEvolucao] = useState([])
  const [evolucaoHistorico, setEvolucaoHistorico] = useState(null)
  const [versoesRascunhoEvolucao, setVersoesRascunhoEvolucao] = useState([])
  const [vitalForm, setVitalForm] = useState(emptyVital)
  const [prescricaoForm, setPrescricaoForm] = useState(() => criarPrescricaoVazia())
  const [exameForm, setExameForm] = useState(emptyExame)
  const [diagnosticoForm, setDiagnosticoForm] = useState(emptyDiagnostico)
  const [alertaForm, setAlertaForm] = useState(emptyAlerta)
  const [encerramentoForm, setEncerramentoForm] = useState(emptyEncerramento)

  const atendimentoSelecionado = useMemo(
    () => atendimentos.find((item) => item.id === atendimentoId && (!pacienteQuery||item.paciente_id===pacienteQuery) && (!atendimentoQuery || item.id === atendimentoQuery)) || null,
    [atendimentos, atendimentoId,pacienteQuery,atendimentoQuery]
  )

  const chaveWorkspace = tenantAtual?.id && atendimentoSelecionado?.id ? tenantAtual.id + ':' + atendimentoSelecionado.id : ''
  const chaveLongitudinal = tenantAtual?.id && atendimentoSelecionado?.paciente_id ? tenantAtual.id + ':' + atendimentoSelecionado.paciente_id : ''
  const workspace = workspaceResult.chave === chaveWorkspace ? workspaceResult.dados : emptyWorkspace
  const longitudinal = longitudinalResult.chave === chaveLongitudinal ? longitudinalResult.dados : emptyLongitudinal

  const prontuarios = useMemo(() => {
    const map = new Map()
    for (const item of atendimentos) {
      if (!item.paciente_id || (pacienteQuery&&item.paciente_id!==pacienteQuery)) continue
      if (!map.has(item.paciente_id)) {
        map.set(item.paciente_id, {
          pacienteId: item.paciente_id,
          paciente: item.clinica_pacientes || null,
          episodios: [],
        })
      }
      map.get(item.paciente_id).episodios.push(item)
    }
    return Array.from(map.values())
  }, [atendimentos,pacienteQuery])

  const prontuariosFiltrados = useMemo(() => {
    const termo = buscaProntuario.trim().toLocaleLowerCase('pt-BR')
    return termo ? prontuarios.filter(p => [p.paciente?.nome, p.paciente?.numero_prontuario, ...p.episodios.map(e => e.codigo_atendimento)].filter(Boolean).join(' ').toLocaleLowerCase('pt-BR').includes(termo)) : prontuarios
  }, [prontuarios, buscaProntuario])

  const prontuarioSelecionado = useMemo(
    () => prontuarios.find((item) => item.pacienteId === atendimentoSelecionado?.paciente_id) || null,
    [prontuarios, atendimentoSelecionado?.paciente_id],
  )

  const carregarWorkspace = useCallback(async (atendimento) => {
    const request = ++workspaceRequest.current
    if (!tenantAtual?.id || !atendimento?.id) {
      setWorkspace({ chave: '', dados: emptyWorkspace })
      setLoadingWorkspace(false)
      return
    }

    setLoadingWorkspace(true)
    try {
      const dados = await carregarProntuarioAmbulatorial({
        tenantId: tenantAtual.id,
        atendimentoId: atendimento.id,
        pacienteId: atendimento.paciente_id,
      })
      if (request === workspaceRequest.current) setWorkspace({ chave: tenantAtual.id + ':' + atendimento.id, dados })
    } catch (error) {
      if (request === workspaceRequest.current) notify.error(error.message || 'Falha ao carregar o prontuário ambulatorial.')
    } finally {
      if (request === workspaceRequest.current) setLoadingWorkspace(false)
    }
  }, [tenantAtual?.id])

  const carregarLongitudinal = useCallback(async (pacienteIdAlvo) => {
    const request = ++longitudinalRequest.current
    if (!tenantAtual?.id || !pacienteIdAlvo) {
      setLongitudinal({ chave: '', dados: emptyLongitudinal })
      setLoadingLongitudinal(false)
      return
    }

    setLoadingLongitudinal(true)
    try {
      const dados = await carregarProntuarioLongitudinalClinica({
        tenantId: tenantAtual.id,
        pacienteId: pacienteIdAlvo,
      })
      if (request === longitudinalRequest.current) setLongitudinal({ chave: tenantAtual.id + ':' + pacienteIdAlvo, dados })
    } catch (error) {
      if (request === longitudinalRequest.current) notify.error(error.message || 'Falha ao carregar a linha do tempo longitudinal.')
    } finally {
      if (request === longitudinalRequest.current) setLoadingLongitudinal(false)
    }
  }, [tenantAtual?.id])

  const recarregarWorkspace = useCallback(async () => {
    await Promise.all([
      carregarWorkspace(atendimentoSelecionado),
      carregarLongitudinal(atendimentoSelecionado?.paciente_id),
    ])
  }, [carregarWorkspace, carregarLongitudinal, atendimentoSelecionado])

  const carregarAtendimentos = useCallback(async () => {
    if (!tenantAtual?.id) {
      setAtendimentos([])
      setAtendimentoId('')
      setWorkspace({ chave: '', dados: emptyWorkspace })
      setLoading(false)
      return
    }

    setLoading(true)
    try {
      const rows = await listarAtendimentosClinica({
        tenantId: tenantAtual.id,
        unidadeId: null,
      })
      setAtendimentos(rows)
      setAtendimentoId((current) => {
        if (atendimentoQuery) return rows.find(item => item.id === atendimentoQuery && (!pacienteQuery || item.paciente_id === pacienteQuery))?.id || ''
        if (pacienteQuery) {
          if(current&&rows.some(item=>item.id===current&&item.paciente_id===pacienteQuery))return current
          return rows.find(item=>item.paciente_id===pacienteQuery)?.id||''
        }
        return rows.some((item) => item.id === current)
          ? current
          : rows[0]?.id || ''
      })

      if (!rows.length) {
        setWorkspace({ chave: '', dados: emptyWorkspace })
        setLoadingWorkspace(false)
      }
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar atendimentos.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, pacienteQuery, atendimentoQuery])

  useEffect(() => {
    void carregarAtendimentos()
  }, [carregarAtendimentos])

  useEffect(() => {
    if (!atendimentoSelecionado?.id) {
      setWorkspace({ chave: '', dados: emptyWorkspace })
      setLoadingWorkspace(false)
      return
    }
    void carregarWorkspace(atendimentoSelecionado)
  }, [atendimentoSelecionado, carregarWorkspace])

  useEffect(() => {
    const pacienteIdAlvo = atendimentoSelecionado?.paciente_id
    if (!pacienteIdAlvo) {
      setLongitudinal({ chave: '', dados: emptyLongitudinal })
      setLoadingLongitudinal(false)
      return
    }
    void carregarLongitudinal(pacienteIdAlvo)
  }, [atendimentoSelecionado?.paciente_id, carregarLongitudinal])

  const abrirProntuario = (id) => {
    if (atendimentoQuery && id !== atendimentoQuery) { const params = new URLSearchParams(searchParams); params.set('atendimento', id); setSearchParams(params) }
    setModal(null)
    setAtendimentoId(id)
    setTab('resumo')
  }

  const profissionalId = atendimentoSelecionado?.profissional_id || null
  const pacienteId = atendimentoSelecionado?.paciente_id || null
  const somenteLeitura = true
  const episodioFinalizado = Boolean(workspace.encerramento) || ['pronto_faturar', 'encerrado', 'cancelado'].includes(atendimentoSelecionado?.status)
  const fechado = somenteLeitura || episodioFinalizado
  const ultimaEvolucao = workspace.evolucoes[0]

  const latestVital = workspace.sinaisVitais[0]
  const signedCount = workspace.evolucoes.filter((item) => item.assinado_em).length

  const timeline = useMemo(() => {
    if (longitudinal.timeline.length) return longitudinal.timeline.slice(0, 12)

    const eventos = [
      ...workspace.evolucoes.map((item) => ({
        id: `evolucao-${item.id}`,
        date: item.created_at,
        kind: 'Registro clínico',
        title: item.titulo || item.tipo || 'Evolução',
        detail: item.conteudo,
        tone: item.assinado_em ? 'emerald' : 'sky',
      })),
      ...workspace.sinaisVitais.map((item) => ({
        id: `vital-${item.id}`,
        date: item.aferido_em,
        kind: 'Sinais vitais',
        title: 'Aferição clínica',
        detail: [
          item.pressao_sistolica && item.pressao_diastolica ? `PA ${item.pressao_sistolica}/${item.pressao_diastolica}` : null,
          item.frequencia_cardiaca ? `FC ${item.frequencia_cardiaca}` : null,
          item.spo2 ? `SpO₂ ${item.spo2}%` : null,
          item.temperatura ? `${item.temperatura} °C` : null,
        ].filter(Boolean).join(' · '),
        tone: 'violet',
      })),
      ...workspace.exames.map((item) => ({
        id: `exame-${item.id}`,
        date: item.solicitado_em,
        kind: 'Exame',
        title: item.descricao,
        detail: item.codigo_tuss ? `TUSS ${item.codigo_tuss} · ${item.status}` : item.status,
        tone: 'amber',
      })),
      ...workspace.prescricoes.map((item) => ({
        id: `prescricao-${item.id}`,
        date: item.prescrita_em,
        kind: 'Prescrição',
        title: item.titulo || item.tipo,
        detail: item.clinica_prescricao_itens?.[0]?.descricao || item.observacoes || 'Prescrição clínica',
        tone: 'sky',
      })),
    ]

    return eventos.sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 12)
  }, [workspace, longitudinal.timeline])

  const executar = async (action, successTitle, successText) => {
    setSaving(true)
    try {
      await action()
      setModal(null)
      await recarregarWorkspace()
      if (successTitle) await clinicSuccess(successTitle, successText)
    } catch (error) {
      notify.error(error.message || 'Não foi possível concluir a ação.')
    } finally {
      setSaving(false)
    }
  }

  const anexarArquivo = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !atendimentoSelecionado || !tenantAtual?.id || fechado) return

    setAnexoLoading(true)
    try {
      await uploadAnexoClinica({
        tenantId: tenantAtual.id,
        atendimentoId,
        pacienteId,
        file,
        categoria: 'prontuario',
      })
      await recarregarWorkspace()
      notify.success('Anexo incluído no prontuário.')
    } catch (error) {
      notify.error(error.message || 'Falha ao enviar anexo.')
    } finally {
      setAnexoLoading(false)
    }
  }

  const abrirAnexo = async (item) => {
    if (!item?.storage_path) {
      notify.error('O arquivo físico deste anexo não foi localizado.')
      return
    }

    try {
      const url = await criarUrlAssinadaAnexoClinica({
        storagePath: item.storage_path,
        expiresIn: 180,
      })
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch (error) {
      notify.error(error.message || 'Falha ao abrir anexo.')
    }
  }

  const chaveRascunhoEvolucao = evolucaoEditandoId
    ? `editar:${evolucaoEditandoId}`
    : evolucaoOrigemId
      ? `adendo:${evolucaoOrigemId}`
      : 'novo'

  const carregarTemplatesEvolucao = useCallback(async () => {
    if (!tenantAtual?.id) return
    try {
      setEvolucaoTemplates(await listarTemplatesProntuarioClinica({
        tenantId: tenantAtual.id,
        tipoRegistro: 'evolucao',
        especialidade: atendimentoSelecionado?.clinica_profissionais?.especialidade || null,
        tipoAtendimento: atendimentoSelecionado?.tipo_atendimento || null,
      }))
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar modelos de evolução.')
    }
  }, [
    tenantAtual?.id,
    atendimentoSelecionado?.clinica_profissionais?.especialidade,
    atendimentoSelecionado?.tipo_atendimento,
  ])

  useEffect(() => {
    void carregarTemplatesEvolucao()
  }, [carregarTemplatesEvolucao])

  const abrirNovaEvolucao = async () => {
    if (!tenantAtual?.id || !atendimentoId) return
    setEvolucaoEditandoId(null)
    setEvolucaoOrigemId(null)
    setTemplateEvolucaoNome('')
    setAutosaveEvolucao('idle')
    setEvolucaoForm(emptyEvolucao)
    setModal('evolucao')
    try {
      const draft = await carregarRascunhoProntuarioClinica({
        tenantId: tenantAtual.id,
        atendimentoId,
        tipoRegistro: 'evolucao',
        chave: 'novo',
      })
      if (draft?.payload) {
        setEvolucaoForm({ ...emptyEvolucao, ...draft.payload })
        setAutosaveEvolucao('restored')
      }
    } catch (error) {
      notify.error(error.message || 'Não foi possível recuperar o rascunho automático.')
    }
  }

  const editarEvolucao = async (item) => {
    const ehAdendo = item?.natureza === 'adendo' || item?.tipo === 'adendo'
    if (!item?.id || item.assinado_em || (fechado && !ehAdendo)) return
    const formato = item.subjetivo || item.objetivo || item.avaliacao || item.plano ? 'soap' : 'livre'
    const base = {
      tipo: item.tipo || 'evolucao',
      titulo: item.titulo || '',
      formato,
      conteudo: formato === 'livre' ? (item.conteudo || '') : '',
      subjetivo: item.subjetivo || '',
      objetivo: item.objetivo || '',
      avaliacao: item.avaliacao || '',
      plano: item.plano || '',
    }
    setEvolucaoEditandoId(item.id)
    setEvolucaoOrigemId(null)
    setTemplateEvolucaoNome('')
    setAutosaveEvolucao('idle')
    setEvolucaoForm(base)
    setModal('evolucao')
    try {
      const draft = await carregarRascunhoProntuarioClinica({
        tenantId: tenantAtual.id,
        atendimentoId,
        tipoRegistro: 'evolucao',
        chave: `editar:${item.id}`,
      })
      if (draft?.payload) {
        setEvolucaoForm({ ...base, ...draft.payload })
        setAutosaveEvolucao('restored')
      }
    } catch (error) {
      notify.error(error.message || 'Não foi possível recuperar a edição automática.')
    }
  }

  const abrirAdendoEvolucao = async (item) => {
    if (!item?.id || !item.assinado_em || !tenantAtual?.id || !atendimentoId) return
    const base = {
      ...emptyEvolucao,
      tipo: 'adendo',
      formato: 'livre',
      titulo: `Adendo — ${item.titulo || 'registro clínico'}`,
      conteudo: '',
    }
    setEvolucaoEditandoId(null)
    setEvolucaoOrigemId(item.id)
    setTemplateEvolucaoNome('')
    setAutosaveEvolucao('idle')
    setEvolucaoForm(base)
    setModal('evolucao')
    try {
      const draft = await carregarRascunhoProntuarioClinica({
        tenantId: tenantAtual.id,
        atendimentoId,
        tipoRegistro: 'evolucao',
        chave: `adendo:${item.id}`,
      })
      if (draft?.payload) {
        setEvolucaoForm({ ...base, ...draft.payload, tipo: 'adendo', formato: 'livre' })
        setAutosaveEvolucao('restored')
      }
    } catch (error) {
      notify.error(error.message || 'Não foi possível recuperar o rascunho do adendo.')
    }
  }

  useEffect(() => {
    if (modal !== 'evolucao' || !tenantAtual?.id || !atendimentoId || (fechado && !evolucaoOrigemId)) return undefined
    const hasContent = [
      evolucaoForm.titulo,
      evolucaoForm.conteudo,
      evolucaoForm.subjetivo,
      evolucaoForm.objetivo,
      evolucaoForm.avaliacao,
      evolucaoForm.plano,
    ].some((value) => String(value || '').trim())
    if (!hasContent) return undefined

    setAutosaveEvolucao('pending')
    const timer = window.setTimeout(async () => {
      try {
        await salvarRascunhoProntuarioClinica({
          tenantId: tenantAtual.id,
          atendimentoId,
          pacienteId,
          profissionalId,
          tipoRegistro: 'evolucao',
          chave: chaveRascunhoEvolucao,
          formato: evolucaoForm.formato,
          payload: evolucaoForm,
        })
        setAutosaveEvolucao('saved')
      } catch (error) {
        setAutosaveEvolucao('error')
      }
    }, 1200)

    return () => window.clearTimeout(timer)
  }, [
    modal,
    tenantAtual?.id,
    atendimentoId,
    pacienteId,
    profissionalId,
    fechado,
    evolucaoOrigemId,
    chaveRascunhoEvolucao,
    evolucaoForm,
  ])

  const aplicarTemplateEvolucao = (templateId) => {
    const template = evolucaoTemplates.find((item) => item.id === templateId)
    if (!template) return
    setEvolucaoForm((current) => ({
      ...current,
      ...template.payload,
      formato: template.formato || template.payload?.formato || current.formato,
    }))
  }

  const salvarModeloEvolucao = async () => {
    if (!templateEvolucaoNome.trim()) {
      notify.error('Informe um nome para o modelo.')
      return
    }
    try {
      await salvarTemplateProntuarioClinica({
        tenantId: tenantAtual.id,
        tipoRegistro: 'evolucao',
        nome: templateEvolucaoNome,
        formato: evolucaoForm.formato,
        escopo: 'pessoal',
        especialidade: atendimentoSelecionado?.clinica_profissionais?.especialidade || null,
        tipoAtendimento: atendimentoSelecionado?.tipo_atendimento || null,
        payload: evolucaoForm,
      })
      setTemplateEvolucaoNome('')
      await carregarTemplatesEvolucao()
      notify.success('Modelo de evolução salvo.')
    } catch (error) {
      notify.error(error.message || 'Falha ao salvar modelo.')
    }
  }

  const abrirHistoricoEvolucao = async (item) => {
    setEvolucaoHistorico(item)
    setVersoesEvolucao([])
    setModal('historico-evolucao')
    try {
      setVersoesEvolucao(await listarVersoesEvolucaoClinica({
        tenantId: tenantAtual.id,
        evolucaoId: item.id,
      }))
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar versões do registro.')
    }
  }

  const abrirHistoricoRascunhoEvolucao = async () => {
    if (!tenantAtual?.id || !atendimentoId) return
    setVersoesRascunhoEvolucao([])
    setModal('historico-rascunho-evolucao')
    try {
      const versoes = await listarVersoesRascunhoProntuarioClinica({
        tenantId: tenantAtual.id,
        atendimentoId,
        tipoRegistro: 'evolucao',
        chave: chaveRascunhoEvolucao,
      })
      setVersoesRascunhoEvolucao(versoes)
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar versões do rascunho.')
    }
  }

  const restaurarVersaoRascunhoEvolucao = async (version) => {
    if (!tenantAtual?.id || !atendimentoId || !version?.payload) return
    setSaving(true)
    try {
      const payload = {
        ...emptyEvolucao,
        ...version.payload,
        ...(evolucaoOrigemId ? { tipo: 'adendo', formato: 'livre' } : {}),
      }
      await salvarRascunhoProntuarioClinica({
        tenantId: tenantAtual.id,
        atendimentoId,
        pacienteId,
        profissionalId,
        tipoRegistro: 'evolucao',
        chave: chaveRascunhoEvolucao,
        formato: payload.formato,
        payload,
      })
      setEvolucaoForm(payload)
      setAutosaveEvolucao('restored')
      setVersoesRascunhoEvolucao([])
      setModal('evolucao')
      notify.success(`Versão ${version.versao || 1} restaurada como novo estado do rascunho.`)
    } catch (error) {
      notify.error(error.message || 'Falha ao restaurar a versão do rascunho.')
    } finally {
      setSaving(false)
    }
  }

  const salvarEvolucao = async (event) => {
    event.preventDefault()
    await executar(async () => {
      const common = {
        tenantId: tenantAtual.id,
        tipo: evolucaoForm.tipo,
        titulo: evolucaoForm.titulo,
        formato: evolucaoForm.formato,
        conteudo: evolucaoForm.formato === 'livre' ? evolucaoForm.conteudo : null,
        subjetivo: evolucaoForm.formato === 'soap' ? evolucaoForm.subjetivo : null,
        objetivo: evolucaoForm.formato === 'soap' ? evolucaoForm.objetivo : null,
        avaliacao: evolucaoForm.formato === 'soap' ? evolucaoForm.avaliacao : null,
        plano: evolucaoForm.formato === 'soap' ? evolucaoForm.plano : null,
      }
      if (evolucaoOrigemId) {
        const conteudoAdendo = evolucaoForm.formato === 'livre'
          ? evolucaoForm.conteudo
          : [
              evolucaoForm.subjetivo && `S: ${evolucaoForm.subjetivo}`,
              evolucaoForm.objetivo && `O: ${evolucaoForm.objetivo}`,
              evolucaoForm.avaliacao && `A: ${evolucaoForm.avaliacao}`,
              evolucaoForm.plano && `P: ${evolucaoForm.plano}`,
            ].filter(Boolean).join('\n\n')
        await criarAdendoEvolucaoClinica({
          tenantId: tenantAtual.id,
          registroOrigemId: evolucaoOrigemId,
          atendimentoId,
          profissionalId,
          titulo: evolucaoForm.titulo,
          conteudo: conteudoAdendo,
        })
      } else if (evolucaoEditandoId) {
        await atualizarEvolucaoRascunhoClinica({
          ...common,
          evolucaoId: evolucaoEditandoId,
        })
      } else {
        await registrarEvolucaoEstruturadaClinica({
          ...common,
          atendimentoId,
          profissionalId,
        })
      }
      await excluirRascunhoProntuarioClinica({
        tenantId: tenantAtual.id,
        atendimentoId,
        tipoRegistro: 'evolucao',
        chave: chaveRascunhoEvolucao,
      })
      setEvolucaoEditandoId(null)
      setEvolucaoOrigemId(null)
      setAutosaveEvolucao('idle')
      setEvolucaoForm(emptyEvolucao)
    }, evolucaoOrigemId ? 'Adendo salvo!' : 'Registro salvo!', evolucaoOrigemId
      ? 'O registro original foi preservado. Confira e assine o adendo para torná-lo imutável.'
      : 'A evolução foi adicionada ao prontuário e pode ser assinada após conferência.')
  }

  const assinar = async (evolucao) => {
    setSaving(true)
    try {
      await assinarEvolucaoClinica({ tenantId: tenantAtual.id, evolucaoId: evolucao.id })
      await recarregarWorkspace()
      await clinicSuccess('Registro assinado!', 'O conteúdo clínico foi fechado e agora é imutável.')
    } catch (error) {
      notify.error(error.message || 'Falha ao assinar o registro.')
    } finally {
      setSaving(false)
    }
  }

  const salvarVital = async (event) => {
    event.preventDefault()
    await executar(async () => {
      await registrarSinaisVitaisClinica({
        tenantId: tenantAtual.id,
        atendimentoId,
        profissionalId,
        sinais: vitalForm,
      })
      setVitalForm(emptyVital)
    }, 'Sinais vitais registrados!', 'A aferição foi adicionada ao episódio ambulatorial.')
  }

  const abrirNovaPrescricao = () => {
    setPrescricaoForm(criarPrescricaoVazia())
    setModal('prescricao')
  }

  const adicionarItemPrescricao = () => {
    setPrescricaoForm((current) => ({
      ...current,
      itens: [...current.itens, { ...emptyPrescricaoItem }],
    }))
  }

  const atualizarItemPrescricao = (index, patch) => {
    setPrescricaoForm((current) => ({
      ...current,
      itens: current.itens.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item),
    }))
  }

  const removerItemPrescricao = (index) => {
    setPrescricaoForm((current) => ({
      ...current,
      itens: current.itens.length === 1
        ? [{ ...emptyPrescricaoItem }]
        : current.itens.filter((_, itemIndex) => itemIndex !== index),
    }))
  }

  const salvarPrescricao = async (event) => {
    event.preventDefault()
    await executar(async () => {
      await criarPrescricaoClinica({
        tenantId: tenantAtual.id,
        atendimentoId,
        profissionalId,
        tipo: prescricaoForm.tipo,
        titulo: prescricaoForm.titulo,
        validadeAte: prescricaoForm.validadeAte || null,
        observacoes: prescricaoForm.observacoes,
        itens: prescricaoForm.itens,
      })
      setPrescricaoForm(criarPrescricaoVazia())
    }, 'Prescrição criada!', 'Todos os itens foram registrados atomicamente e já podem ser conferidos e assinados.')
  }

  const assinarPrescricao = async (prescricao) => {
    setSaving(true)
    try {
      await assinarPrescricaoClinica({
        tenantId: tenantAtual.id,
        prescricaoId: prescricao.id,
      })
      await recarregarWorkspace()
      await clinicSuccess('Prescrição assinada!', 'Cabeçalho e itens foram congelados com assinatura SHA-256.')
    } catch (error) {
      notify.error(error.message || 'Falha ao assinar a prescrição.')
    } finally {
      setSaving(false)
    }
  }

  const imprimirPrescricao = async (prescricao) => {
    const janela = window.open('', '_blank')
    if (janela) {
      janela.document.write('<title>Preparando prescrição...</title><p style="font-family:Arial,sans-serif;padding:24px">Preparando prescrição para impressão...</p>')
    }

    try {
      const resultado = await gerarPrescricaoPdfClinica({
        tenantId: tenantAtual.id,
        prescricaoId: prescricao.id,
        modo: 'imprimir',
        janela,
      })
      if (resultado?.popupBloqueado) {
        notify.success('O navegador bloqueou a janela. O PDF foi baixado automaticamente.')
      }
    } catch (error) {
      if (janela && !janela.closed) janela.close()
      notify.error(error.message || 'Não foi possível gerar a prescrição para impressão.')
    }
  }

  const salvarExame = async (event) => {
    event.preventDefault()
    if (!exameForm.codigoTuss || !exameForm.descricao) {
      notify.error('Selecione o exame no catálogo TUSS 22 antes de solicitar.')
      return
    }
    await executar(async () => {
      await criarExameClinica({
        tenantId: tenantAtual.id,
        atendimentoId,
        profissionalId,
        codigoTuss: exameForm.codigoTuss,
        descricao: exameForm.descricao,
        justificativa: exameForm.justificativa,
      })
      setExameForm(emptyExame)
    }, 'Exame solicitado!', 'A solicitação foi incluída no prontuário.')
  }

  const salvarDiagnostico = async (event) => {
    event.preventDefault()
    await executar(async () => {
      await criarDiagnosticoClinica({
        tenantId: tenantAtual.id,
        pacienteId,
        atendimentoId,
        profissionalId,
        ...diagnosticoForm,
      })
      setDiagnosticoForm(emptyDiagnostico)
    }, 'Diagnóstico registrado!', 'A hipótese/diagnóstico foi vinculado ao episódio.')
  }

  const salvarAlerta = async (event) => {
    event.preventDefault()
    await executar(async () => {
      await criarAlertaPacienteClinica({
        tenantId: tenantAtual.id,
        pacienteId,
        atendimentoId,
        profissionalId,
        ...alertaForm,
      })
      setAlertaForm(emptyAlerta)
    }, 'Alerta assistencial criado!', 'O alerta ficará visível nos próximos atendimentos do paciente.')
  }

  const encerrar = async (event) => {
    event.preventDefault()
    await executar(async () => {
      await encerrarAtendimentoAmbulatorialClinica({
        tenantId: tenantAtual.id,
        atendimentoId,
        ...encerramentoForm,
      })
      setEncerramentoForm(emptyEncerramento)
      await carregarAtendimentos()
    }, 'Atendimento encerrado!', 'O episódio foi encaminhado para a fila de faturamento.')
  }

  const modalFooter = (formId, label) => (
    <div className="flex justify-end gap-2">
      <button type="button" onClick={() => setModal(null)} className={clinicSecondaryButtonClass}>Cancelar</button>
      <button type="submit" form={formId} disabled={saving} className={clinicPrimaryButtonClass}>
        {saving && <Loader2 className="h-4 w-4 animate-spin" />}
        {label}
      </button>
    </div>
  )

  return (
    <ClinicPage>
      <ClinicPageHeader
        title="Prontuário ambulatorial"
        description="Workspace clínico longitudinal com SOAP, sinais vitais, prescrições, exames, diagnósticos, anexos e fechamento do episódio."
        icon={BookOpen}
        eyebrow="Clínica › Prontuário"
        meta={<div className="flex flex-wrap gap-2"><ClinicStatusBadge tone="violet">Assistencial</ClinicStatusBadge><ClinicStatusBadge tone="sky">{unidadeAtual?.nome || 'Todas as unidades'}</ClinicStatusBadge></div>}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to={pacienteId ? '/clinica/anexos?paciente=' + encodeURIComponent(pacienteId) : '/clinica/anexos'} className={clinicSecondaryButtonClass}>
              <FileText className="h-4 w-4" />Central de anexos
            </Link>
            <button type="button" disabled={!pacienteId} onClick={() => setModal('alerta')} className={clinicSecondaryButtonClass}>
              <ShieldAlert className="h-4 w-4" />Novo alerta
            </button>
            <button type="button" disabled={!atendimentoId || fechado} onClick={() => void abrirNovaEvolucao()} className={clinicPrimaryButtonClass}>
              <Plus className="h-4 w-4" />Novo registro
            </button>
          </div>
        }
      />

      {pacienteQuery&&<div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs font-semibold text-blue-800">Prontuário do paciente selecionado <Link to="/clinica/prontuario" className={clinicSecondaryButtonClass}>Ver todos</Link></div>}
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ClinicMetricCard label="Prontuários" value={prontuarios.length} hint="um por paciente nesta visão" icon={BookOpen} tone="sky" />
        <ClinicMetricCard label="Episódios do paciente" value={longitudinal.atendimentos.length} hint="histórico longitudinal no tenant" icon={Stethoscope} tone="emerald" />
        <ClinicMetricCard label="Alertas ativos" value={longitudinal.alertasAtivos.length} hint="camada permanente do paciente" icon={AlertTriangle} tone="rose" />
        <ClinicMetricCard label="Eventos na timeline" value={longitudinal.timeline.length} hint="todos os atendimentos e registros" icon={Activity} tone="violet" />
      </section>

      <div className="grid gap-5 xl:grid-cols-[280px_minmax(0,1fr)]">
        <ClinicPanel
          className="xl:sticky xl:top-[88px] xl:self-start"
          title="Prontuários"
          description="Um prontuário longitudinal por paciente; os atendimentos aparecem como episódios."
          icon={BookOpen}
          contentClassName="p-3 sm:p-3"
        >
          <label className="mb-3 block text-xs font-semibold text-slate-600">Buscar prontuário
            <input value={buscaProntuario} onChange={e => setBuscaProntuario(e.target.value)} placeholder="Paciente ou número..." className={clinicFieldClass + ' mt-1 w-full'} />
          </label>
          {loading ? <ClinicLoading label="Carregando prontuários..." /> : prontuariosFiltrados.length ? (
            <div className="max-h-[760px] space-y-2 overflow-y-auto pr-1">
              {prontuariosFiltrados.map((prontuario) => {
                const active = pacienteId === prontuario.pacienteId
                const episodioMaisRecente = prontuario.episodios[0]
                return (
                  <div key={prontuario.pacienteId} className={`rounded-2xl border transition-all ${active ? 'border-blue-300 bg-gradient-to-r from-blue-50 to-indigo-50 shadow-sm ring-2 ring-blue-100' : 'border-slate-200 bg-white'}`}>
                    <button type="button" onClick={() => episodioMaisRecente && abrirProntuario(episodioMaisRecente.id)} aria-pressed={active} className="w-full p-3 text-left">
                      <div className="flex items-start gap-3">
                        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${active ? 'bg-gradient-to-br from-blue-500 to-indigo-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                          <UserRound className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-slate-950">{prontuario.paciente?.nome}</p>
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            Prontuário #{prontuario.paciente?.numero_prontuario || '—'} · {prontuario.episodios.length} episódio(s)
                          </p>
                        </div>
                      </div>
                    </button>
                    {active && (
                      <div className="border-t border-sky-100 px-3 pb-3 pt-2">
                        <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Episódios</p>
                        <div className="space-y-1.5">
                          {prontuario.episodios.map((episodio) => (
                            <button
                              key={episodio.id}
                              type="button"
                              onClick={() => abrirProntuario(episodio.id)}
                              className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left text-xs transition ${atendimentoId === episodio.id ? 'border-indigo-200 bg-white text-indigo-700 shadow-sm' : 'border-transparent bg-white/60 text-slate-600 hover:border-slate-200'}`}
                            >
                              <span className="min-w-0 truncate">{episodio.codigo_atendimento || `Atendimento ${episodio.numero_atendimento || ''}`}</span>
                              <ClinicStatusBadge tone={statusTone[episodio.status] || 'slate'}>{episodio.status}</ClinicStatusBadge>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          ) : (
            <ClinicEmptyState title="Nenhum prontuário encontrado" description="Ajuste a busca ou abra um atendimento ambulatorial." icon={BookOpen} />
          )}
        </ClinicPanel>

        <div className="min-w-0 space-y-4">
          {!atendimentoSelecionado ? (
            <ClinicPanel title="Prontuário" description="Selecione um paciente e um episódio." icon={BookOpen}>
              <ClinicEmptyState title="Selecione um prontuário" description="O histórico longitudinal e os episódios do paciente aparecerão aqui." icon={BookOpen} />
            </ClinicPanel>
          ) : (
            <>
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="grid gap-4 bg-gradient-to-r from-white via-sky-50/50 to-indigo-50/50 p-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
                  <div className="flex min-w-0 items-center gap-4">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-sm">
                      <UserRound className="h-6 w-6" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate text-xl font-extrabold text-slate-950">{atendimentoSelecionado.clinica_pacientes?.nome}</h2>
                        <ClinicStatusBadge tone={statusTone[atendimentoSelecionado.status] || 'slate'}>{atendimentoSelecionado.status}</ClinicStatusBadge>
                      </div>
                      <p className="mt-1 text-sm text-slate-500">
                        Prontuário #{longitudinal.paciente?.numero_prontuario || atendimentoSelecionado.clinica_pacientes?.numero_prontuario || '—'}
                        {' · '}{longitudinal.atendimentos.length || prontuarioSelecionado?.episodios.length || 1} episódio(s)
                        {' · '}episódio atual {atendimentoSelecionado.codigo_atendimento}
                        {' · '}{atendimentoSelecionado.convenios?.nome || 'Sem convênio'}
                        {' · '}{atendimentoSelecionado.clinica_profissionais?.nome || 'Equipe clínica'}
                      </p>
                    </div>
                  </div>
                  <div className="max-w-xl"><ClinicPatientLinks pacienteId={atendimentoSelecionado.paciente_id} exclude={['prontuario']} compact/></div>
                </div>

                {loadingLongitudinal && <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">Carregando informações longitudinais e alertas...</div>}
                {longitudinal.alertasAtivos.length > 0 && (
                  <div className="border-t border-rose-100 bg-rose-50/60 px-5 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <ShieldAlert className="h-4 w-4 text-rose-600" />
                      <span className="text-xs font-bold uppercase tracking-wider text-rose-700">Alertas ativos</span>
                      {longitudinal.alertasAtivos.map((alerta) => (
                        <ClinicStatusBadge key={alerta.id} tone={alertTone[alerta.severidade] || 'rose'}>
                          {alerta.tipo}: {alerta.descricao}
                        </ClinicStatusBadge>
                      ))}
                    </div>
                  </div>
                )}

                <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="mr-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Episódios do prontuário</span>
                    {(longitudinal.atendimentos.length ? longitudinal.atendimentos : prontuarioSelecionado?.episodios || []).map((episodio) => (
                      <button
                        key={episodio.id}
                        type="button"
                        onClick={() => abrirProntuario(episodio.id)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${atendimentoId === episodio.id ? 'border-indigo-300 bg-indigo-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:text-indigo-700'}`}
                      >
                        {episodio.codigo_atendimento || episodio.numero_atendimento || 'Episódio'}
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              {somenteLeitura && <ClinicFormHint>Prontuário em modo de consulta. Para registrar informações assistenciais, acesse os <Link to={'/clinica/atendimentos?paciente=' + encodeURIComponent(pacienteId) + '&atendimento=' + encodeURIComponent(atendimentoSelecionado.id)} className="font-bold underline">atendimento deste episódio</Link>.</ClinicFormHint>}
              <ClinicTabs
                value={tab}
                onChange={setTab}
                items={[
                  { value: 'resumo', label: 'Resumo' },
                  { value: 'alertas', label: 'Alertas', count: workspace.alertas.length },

                  { value: 'evolucoes', label: 'Evoluções', count: workspace.evolucoes.length },
                  {value:'pic',label:'PIC e metas'},
                  {value:'pic_performance',label:'Performance PIC'},
                  { value: 'vitais', label: 'Sinais vitais', count: workspace.sinaisVitais.length },
                  { value: 'prescricoes', label: 'Prescrições', count: workspace.prescricoes.length },
                  { value: 'exames', label: 'Exames', count: workspace.exames.length },
                  { value: 'diagnosticos', label: 'Diagnósticos', count: workspace.diagnosticos.length },
                  { value: 'anexos', label: 'Anexos', count: workspace.anexos.length },
                  { value: 'timeline', label: 'Linha do tempo', count: longitudinal.timeline.length },
                  { value: 'historico', label: 'Histórico do episódio' },
                ]}
              />

              {loadingWorkspace ? <ClinicLoading label="Montando workspace clínico..." /> : (
                <>
                  {['pic','pic_performance'].includes(tab)&&<ClinicPatientPIC key={tenantAtual.id+':'+atendimentoSelecionado.id+':'+tab} tab={tab==='pic'?'pic':'performance'} tenantId={tenantAtual.id} pacienteId={atendimentoSelecionado.paciente_id} unidadeId={atendimentoSelecionado.unidade_id}/>}
                  {tab === 'resumo' && (
                    <div className="grid gap-4 2xl:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.8fr)]">
                      <div className="min-w-0 space-y-4">
                      <ClinicPanel title="Resumo clínico" description="Diagnósticos e último registro do episódio selecionado." icon={FileText} action={<button type="button" onClick={() => setTab('evolucoes')} className={clinicSecondaryButtonClass}>Ver evoluções</button>}>
                        <div className="space-y-3">
                          <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                            <p className="mb-2 text-xs font-bold text-slate-700">Diagnósticos registrados</p>
                            {workspace.diagnosticos.length ? workspace.diagnosticos.slice(0, 4).map(item => <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-1 text-xs"><span className="font-medium text-slate-800">{item.codigo ? item.codigo + ' · ' : ''}{item.descricao}</span><ClinicStatusBadge tone="slate">{item.status}</ClinicStatusBadge></div>) : <p className="text-xs text-slate-500">Nenhum diagnóstico registrado neste episódio.</p>}
                          </div>
                          {ultimaEvolucao ? <div className="rounded-xl border border-slate-200 p-3">
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-bold text-slate-800">{ultimaEvolucao.titulo || 'Último registro clínico'}</p><ClinicStatusBadge tone={ultimaEvolucao.assinado_em ? 'emerald' : 'amber'}>{ultimaEvolucao.assinado_em ? 'Assinado' : 'Rascunho'}</ClinicStatusBadge></div>
                            {ultimaEvolucao.subjetivo || ultimaEvolucao.objetivo || ultimaEvolucao.avaliacao || ultimaEvolucao.plano ? <div className="space-y-2">{[['S','Subjetivo',ultimaEvolucao.subjetivo],['O','Objetivo',ultimaEvolucao.objetivo],['A','Avaliação',ultimaEvolucao.avaliacao],['P','Plano',ultimaEvolucao.plano]].map(([sigla,label,valor]) => <div key={sigla} className="flex gap-2 rounded-lg bg-slate-50 p-2"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-blue-100 text-xs font-bold text-blue-700">{sigla}</span><div className="min-w-0"><p className="text-xs font-bold text-slate-700">{label}</p><p className="line-clamp-3 whitespace-pre-wrap break-words text-sm text-slate-600">{valor || 'Não registrado'}</p></div></div>)}</div> : <p className="line-clamp-5 whitespace-pre-wrap break-words text-sm text-slate-600">{ultimaEvolucao.conteudo || 'Sem conteúdo registrado'}</p>}
                          </div> : <p className="text-xs text-slate-500">Nenhuma evolução neste episódio.</p>}
                        </div>
                      </ClinicPanel>
                      <ClinicPanel title="Linha do tempo assistencial" description="Eventos mais recentes de todo o prontuário longitudinal." icon={Activity} action={<button type="button" onClick={() => setTab('timeline')} className={clinicSecondaryButtonClass}>Histórico completo</button>}>
                        {timeline.length ? (
                          <div className="relative space-y-3 before:absolute before:left-[19px] before:top-3 before:h-[calc(100%-24px)] before:w-px before:bg-slate-200">
                            {timeline.slice(0, 8).map((item) => (
                              <article key={item.id} className="relative pl-11">
                                <span className="absolute left-3 top-4 h-3 w-3 rounded-full border-2 border-white bg-sky-500 shadow ring-2 ring-blue-100" />
                                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                      <ClinicStatusBadge tone={item.tone}>{item.kind}</ClinicStatusBadge>
                                      <p className="font-semibold text-slate-900">{item.title}</p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      {item.episodioCodigo && <span className="text-[10px] font-semibold text-indigo-500">{item.episodioCodigo}</span>}
                                      <span className="text-[11px] text-slate-400">{formatDate(item.date)}</span>
                                    </div>
                                  </div>
                                  {item.detail && <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-slate-600">{item.detail}</p>}
                                </div>
                              </article>
                            ))}
                          </div>
                        ) : <ClinicEmptyState title="Sem eventos clínicos" description="Adicione uma evolução, aferição, prescrição ou exame." icon={Activity} />}
                      </ClinicPanel>
                      </div>

                      <div className="space-y-4">
                        <ClinicPanel title="Ações rápidas" description="Registros e documentos do episódio selecionado." icon={ClipboardCheck}>
                          <div className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-1">
                            <button type="button" onClick={() => setTab('evolucoes')} className={clinicPrimaryButtonClass}><FileText className="h-4 w-4" />Consultar evoluções</button>
                            <button type="button" onClick={() => setTab('prescricoes')} className={clinicSecondaryButtonClass}><Pill className="h-4 w-4" />Consultar prescrições</button>
                            <button type="button" onClick={() => setTab('exames')} className={clinicSecondaryButtonClass}><FlaskConical className="h-4 w-4" />Consultar exames</button>
                            <button type="button" onClick={() => setTab('vitais')} className={clinicSecondaryButtonClass}><HeartPulse className="h-4 w-4" />Consultar sinais vitais</button>
                            <button type="button" onClick={() => setTab('anexos')} className={clinicSecondaryButtonClass}><Paperclip className="h-4 w-4" />Documentos e anexos</button>
                            <button type="button" onClick={() => setTab('diagnosticos')} className={clinicSecondaryButtonClass}><Stethoscope className="h-4 w-4" />Diagnósticos</button>
                          </div>
                        </ClinicPanel>
                        <ClinicPanel title="Última aferição" description={latestVital ? `Aferição: ${formatDate(latestVital.aferido_em)}` : "Sem aferição registrada neste episódio."} icon={HeartPulse}>
                          {latestVital ? (
                            <div className="grid grid-cols-2 gap-3">
                              {[
                                ['PA', latestVital.pressao_sistolica && latestVital.pressao_diastolica ? `${latestVital.pressao_sistolica}/${latestVital.pressao_diastolica}` : '—'],
                                ['FC', latestVital.frequencia_cardiaca ? `${latestVital.frequencia_cardiaca} bpm` : '—'],
                                ['SpO₂', latestVital.spo2 != null ? `${latestVital.spo2}%` : '—'],
                                ['Temp.', latestVital.temperatura != null ? `${latestVital.temperatura} °C` : '—'],
                              ].map(([label, value]) => (
                                <div key={label} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                                  <p className="text-[10px] font-bold uppercase text-slate-400">{label}</p>
                                  <p className="mt-1 text-lg font-extrabold tabular-nums text-slate-900">{value}</p>
                                </div>
                              ))}
                            </div>
                          ) : <ClinicEmptyState title="Sem aferição" description="Registre os sinais vitais do atendimento." icon={HeartPulse} />}
                        </ClinicPanel>

                        <ClinicPanel title="Prescrições, exames e documentos" description="Registros do episódio atual." icon={FileText}>
                          <div className="grid gap-2">
                            {[
                              ['prescricoes', 'Prescrições', workspace.prescricoes.length, Pill],
                              ['exames', 'Exames', workspace.exames.length, FlaskConical],
                              ['anexos', 'Anexos', workspace.anexos.length, Paperclip],
                            ].map(([target, label, count, Icon]) => (
                              <button key={target} type="button" onClick={() => setTab(target)} className="flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-left hover:border-blue-200 hover:bg-blue-50">
                                <Icon className="h-4 w-4 text-blue-600" /><span className="flex-1 text-xs font-semibold text-slate-700">{label}</span><ClinicStatusBadge tone="sky">{count}</ClinicStatusBadge>
                              </button>
                            ))}
                          </div>
                        </ClinicPanel>
                        <ClinicPanel title="Segurança clínica" description="Diagnósticos e pendências do episódio." icon={ShieldAlert}>
                          <div className="space-y-2">
                            <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3">
                              <span className="text-xs font-semibold text-slate-600">Diagnósticos</span>
                              <ClinicStatusBadge tone="violet">{workspace.diagnosticos.length}</ClinicStatusBadge>
                            </div>
                            <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3">
                              <span className="text-xs font-semibold text-slate-600">Registros sem assinatura</span>
                              <ClinicStatusBadge tone={workspace.evolucoes.length - signedCount ? 'amber' : 'emerald'}>{workspace.evolucoes.length - signedCount}</ClinicStatusBadge>
                            </div>
                            <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3">
                              <span className="text-xs font-semibold text-slate-600">Handoff faturamento</span>
                              <ClinicStatusBadge tone={atendimentoSelecionado.status === 'pronto_faturar' ? 'emerald' : 'slate'}>{atendimentoSelecionado.status === 'pronto_faturar' ? 'Pronto para faturar' : atendimentoSelecionado.status?.replaceAll('_', ' ') || '—'}</ClinicStatusBadge>
                            </div>
                          </div>
                        </ClinicPanel>
                      </div>
                    </div>
                  )}

                  {tab === 'timeline' && (
                    <ClinicPanel
                      title="Linha do tempo longitudinal"
                      description="Histórico único do paciente, reunindo todos os episódios, registros clínicos, exames, prescrições, diagnósticos, anexos, autorizações e guias TISS."
                      icon={History}
                    >
                      {loadingLongitudinal ? <ClinicLoading label="Montando histórico longitudinal..." /> : longitudinal.timeline.length ? (
                        <div className="relative space-y-3 before:absolute before:left-[19px] before:top-3 before:h-[calc(100%-24px)] before:w-px before:bg-slate-200">
                          {longitudinal.timeline.map((item) => (
                            <article key={item.id} className="relative pl-11">
                              <span className="absolute left-3 top-4 h-3 w-3 rounded-full border-2 border-white bg-indigo-500 shadow ring-2 ring-indigo-100" />
                              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <ClinicStatusBadge tone={item.tone || 'slate'}>{item.kind}</ClinicStatusBadge>
                                      {item.episodioCodigo && <ClinicStatusBadge tone="slate">{item.episodioCodigo}</ClinicStatusBadge>}
                                      {item.longitudinal && <ClinicStatusBadge tone="violet">Longitudinal</ClinicStatusBadge>}
                                    </div>
                                    <p className="mt-2 font-semibold text-slate-900">{item.title}</p>
                                    {item.detail && <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-600">{item.detail}</p>}
                                  </div>
                                  <span className="shrink-0 text-[11px] text-slate-400">{formatDate(item.date)}</span>
                                </div>
                              </div>
                            </article>
                          ))}
                        </div>
                      ) : <ClinicEmptyState title="Sem histórico longitudinal" description="Os eventos dos atendimentos aparecerão aqui em ordem cronológica." icon={History} />}
                    </ClinicPanel>
                  )}

                  {tab === 'evolucoes' && (
                    <ClinicPanel
                      title="Evoluções e registros"
                      description="Anamnese, evolução, conduta e SOAP com assinatura e imutabilidade."
                      icon={FileText}
                      action={!fechado && <button type="button" onClick={() => void abrirNovaEvolucao()} className={clinicPrimaryButtonClass}><Plus className="h-4 w-4" />Novo registro</button>}
                    >
                      {workspace.evolucoes.length ? (
                        <div className="space-y-3">
                          {workspace.evolucoes.map((item) => (
                            <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <ClinicStatusBadge tone={item.assinado_em ? 'emerald' : 'amber'}>{item.assinado_em ? 'Assinado' : 'Rascunho clínico'}</ClinicStatusBadge>
                                    <ClinicStatusBadge tone="violet">{item.tipo}</ClinicStatusBadge>
                                    <ClinicStatusBadge tone="slate">v{item.versao || 1}</ClinicStatusBadge>
                                  </div>
                                  <h3 className="mt-2 font-bold text-slate-950">{item.titulo || 'Registro clínico'}</h3>
                                  <p className="mt-1 text-xs text-slate-400">{formatDate(item.updated_at || item.created_at)} · {item.clinica_profissionais?.nome || 'Equipe clínica'}</p>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  {(item.versao || 1) > 1 && (
                                    <button type="button" onClick={() => void abrirHistoricoEvolucao(item)} className={clinicSecondaryButtonClass}>
                                      <History className="h-4 w-4" />Versões
                                    </button>
                                  )}
                                  {item.assinado_em && (
                                    <button type="button" onClick={() => void abrirAdendoEvolucao(item)} className={clinicSecondaryButtonClass}>
                                      <Plus className="h-4 w-4" />Adendo
                                    </button>
                                  )}
                                  {!item.assinado_em && (!fechado || item.natureza === 'adendo' || item.tipo === 'adendo') && (
                                    <>
                                      <button type="button" onClick={() => void editarEvolucao(item)} className={clinicSecondaryButtonClass}>
                                        <Pencil className="h-4 w-4" />Editar
                                      </button>
                                      <button type="button" disabled={saving} onClick={() => assinar(item)} className={clinicSecondaryButtonClass}>
                                        <LockKeyhole className="h-4 w-4" />Assinar
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>

                              {(item.subjetivo || item.objetivo || item.avaliacao || item.plano) ? (
                                <div className="mt-4 grid gap-3 md:grid-cols-2">
                                  {[
                                    ['S · Subjetivo', item.subjetivo],
                                    ['O · Objetivo', item.objetivo],
                                    ['A · Avaliação', item.avaliacao],
                                    ['P · Plano', item.plano],
                                  ].filter(([, value]) => value).map(([label, value]) => (
                                    <div key={label} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
                                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{value}</p>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-700">{item.conteudo}</p>
                              )}
                            </article>
                          ))}
                        </div>
                      ) : <ClinicEmptyState title="Nenhum registro" description="Registre anamnese, evolução ou conduta para compor o prontuário." icon={FileText} />}
                    </ClinicPanel>
                  )}

                  {tab === 'vitais' && (
                    <ClinicPanel title="Sinais vitais" description="Aferições seriadas do atendimento ambulatorial." icon={HeartPulse} action={!fechado && <button type="button" onClick={() => setModal('vital')} className={clinicPrimaryButtonClass}><Plus className="h-4 w-4" />Nova aferição</button>}>
                      <ClinicDataTable
                        data={workspace.sinaisVitais}
                        emptyTitle="Sem sinais vitais"
                        emptyDescription="Registre a primeira aferição do episódio."
                        emptyIcon={HeartPulse}
                        minWidth="820px"
                        pageSize={10}
                        initialSort={{ key:'aferido_em', direction:'desc' }}
                        columns={[
                          { key:'aferido_em', header:'Data', className:'text-xs text-slate-600', cell:(item)=>formatDate(item.aferido_em) },
                          { key:'pa', header:'PA', sortValue:(item)=>item.pressao_sistolica || 0, className:'text-xs font-semibold text-slate-800', cell:(item)=>item.pressao_sistolica&&item.pressao_diastolica?`${item.pressao_sistolica}/${item.pressao_diastolica}`:'—' },
                          { key:'frequencia_cardiaca', header:'FC', className:'text-xs text-slate-600', cell:(item)=>item.frequencia_cardiaca||'—' },
                          { key:'frequencia_respiratoria', header:'FR', className:'text-xs text-slate-600', cell:(item)=>item.frequencia_respiratoria||'—' },
                          { key:'spo2', header:'SpO₂', className:'text-xs text-slate-600', cell:(item)=>item.spo2?`${item.spo2}%`:'—' },
                          { key:'temperatura', header:'Temp.', className:'text-xs text-slate-600', cell:(item)=>item.temperatura?`${item.temperatura} °C`:'—' },
                          { key:'escala_dor', header:'Dor', className:'text-xs text-slate-600', cell:(item)=>item.escala_dor ?? '—' },
                          { key:'profissional', header:'Profissional', sortValue:(item)=>item.clinica_profissionais?.nome || '', className:'text-xs text-slate-600', cell:(item)=>item.clinica_profissionais?.nome || 'Equipe clínica' },
                        ]}
                      />
                    </ClinicPanel>
                  )}

                  {tab === 'prescricoes' && (
                    <ClinicPanel title="Prescrições" description="Medicamentos, orientações, terapias e demais prescrições ambulatoriais." icon={Pill} action={!fechado && <button type="button" onClick={abrirNovaPrescricao} className={clinicPrimaryButtonClass}><Plus className="h-4 w-4" />Nova prescrição</button>}>
                      {workspace.prescricoes.length ? (
                        <div className="grid gap-3 lg:grid-cols-2">
                          {workspace.prescricoes.map((item) => (
                            <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap gap-2">
                                  <ClinicStatusBadge tone={item.status === 'ativa' ? 'emerald' : 'slate'}>{item.status}</ClinicStatusBadge>
                                  <ClinicStatusBadge tone={item.assinado_em ? 'emerald' : 'amber'}>{item.assinado_em ? 'Assinada' : 'Não assinada'}</ClinicStatusBadge>
                                </div>
                                <span className="text-[11px] text-slate-400">{formatDate(item.prescrita_em)}</span>
                              </div>
                              <h3 className="mt-3 font-bold text-slate-950">{item.titulo || item.tipo}</h3>
                              {item.validade_ate && <p className="mt-1 text-[11px] text-slate-500">Válida até {formatDate(item.validade_ate, false)}</p>}
                              <div className="mt-3 space-y-2">
                                {(item.clinica_prescricao_itens || []).map((rx, index) => (
                                  <div key={rx.id} className="rounded-xl bg-slate-50 p-3">
                                    <p className="text-sm font-semibold text-slate-800">{index + 1}. {rx.descricao}</p>
                                    <p className="mt-1 text-xs text-slate-500">{[rx.dose, rx.unidade, rx.via, rx.frequencia, rx.duracao, rx.quantidade ? `Qtde. ${rx.quantidade}` : null].filter(Boolean).join(' · ') || 'Sem posologia estruturada'}</p>
                                    {rx.instrucoes && <p className="mt-1 text-xs text-slate-600">{rx.instrucoes}</p>}
                                  </div>
                                ))}
                              </div>
                              {item.observacoes && <p className="mt-3 rounded-xl border border-slate-100 p-3 text-xs leading-5 text-slate-600">{item.observacoes}</p>}
                              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                                <button type="button" onClick={() => void imprimirPrescricao(item)} className={clinicSecondaryButtonClass}>
                                  <Printer className="h-4 w-4" />Imprimir
                                </button>
                                {!item.assinado_em && !fechado && (
                                  <button type="button" disabled={saving} onClick={() => void assinarPrescricao(item)} className={clinicPrimaryButtonClass}>
                                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <LockKeyhole className="h-4 w-4" />}Assinar
                                  </button>
                                )}
                              </div>
                              {item.assinado_em && item.assinatura_hash && (
                                <p className="mt-2 break-all text-[9px] text-slate-400">SHA-256 {item.assinatura_hash}</p>
                              )}
                            </article>
                          ))}
                        </div>
                      ) : <ClinicEmptyState title="Sem prescrições" description="Crie uma prescrição ou orientação para o paciente." icon={Pill} />}
                    </ClinicPanel>
                  )}

                  {tab === 'exames' && (
                    <ClinicPanel title="Exames" description="Solicitações, situação e resultados vinculados ao atendimento." icon={FlaskConical} action={!fechado && <button type="button" onClick={() => setModal('exame')} className={clinicPrimaryButtonClass}><Plus className="h-4 w-4" />Solicitar exame</button>}>
                      {workspace.exames.length ? (
                        <div className="space-y-3">
                          {workspace.exames.map((item) => (
                            <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                  <p className="font-bold text-slate-950">{item.descricao}</p>
                                  <p className="mt-1 text-xs text-slate-500">{item.codigo_tuss ? `TUSS ${item.codigo_tuss} · ` : ''}{formatDate(item.solicitado_em)}</p>
                                </div>
                                <ClinicStatusBadge tone={item.status === 'laudado' ? 'emerald' : item.status === 'cancelado' ? 'rose' : 'sky'}>{item.status}</ClinicStatusBadge>
                              </div>
                              {item.justificativa && <p className="mt-3 text-sm text-slate-600">{item.justificativa}</p>}
                              {item.laudo_texto && <div className="mt-3 rounded-xl border border-emerald-100 bg-emerald-50/60 p-3 text-sm text-emerald-900">{item.laudo_texto}</div>}
                            </article>
                          ))}
                        </div>
                      ) : <ClinicEmptyState title="Sem exames" description="Solicite exames com código TUSS quando aplicável." icon={FlaskConical} />}
                    </ClinicPanel>
                  )}

                  {tab === 'diagnosticos' && (
                    <ClinicPanel title="Diagnósticos e hipóteses" description="Problemas ativos do episódio e códigos clínicos quando aplicáveis." icon={ClipboardCheck} action={!fechado && <button type="button" onClick={() => setModal('diagnostico')} className={clinicPrimaryButtonClass}><Plus className="h-4 w-4" />Adicionar diagnóstico</button>}>
                      {workspace.diagnosticos.length ? (
                        <div className="grid gap-3 md:grid-cols-2">
                          {workspace.diagnosticos.map((item) => (
                            <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                              <div className="flex items-center justify-between gap-2">
                                <ClinicStatusBadge tone={item.tipo === 'principal' ? 'violet' : 'slate'}>{item.tipo}</ClinicStatusBadge>
                                <ClinicStatusBadge tone={item.status === 'confirmado' ? 'emerald' : item.status === 'descartado' ? 'rose' : 'amber'}>{item.status}</ClinicStatusBadge>
                              </div>
                              <p className="mt-3 font-bold text-slate-950">{item.descricao}</p>
                              <p className="mt-1 text-xs text-slate-500">{item.codigo ? `${item.sistema_codigo} ${item.codigo}` : item.sistema_codigo}</p>
                            </article>
                          ))}
                        </div>
                      ) : <ClinicEmptyState title="Sem diagnósticos" description="Registre hipótese, diagnóstico principal ou secundário." icon={ClipboardCheck} />}
                    </ClinicPanel>
                  )}

                  {tab === 'anexos' && (
                    <ClinicPanel
                      title="Documentos e anexos"
                      description="Arquivos privados associados ao paciente e ao atendimento."
                      icon={Paperclip}
                      action={!fechado && (
                        <>
                          <input ref={anexoInputRef} type="file" className="hidden" onChange={anexarArquivo} />
                          <button
                            type="button"
                            disabled={anexoLoading}
                            onClick={() => anexoInputRef.current?.click()}
                            className={clinicPrimaryButtonClass}
                          >
                            {anexoLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                            {anexoLoading ? 'Enviando...' : 'Anexar arquivo'}
                          </button>
                        </>
                      )}
                    >
                      {workspace.anexos.length ? (
                        <div className="grid gap-3 md:grid-cols-2">
                          {workspace.anexos.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => void abrirAnexo(item)}
                              className="group rounded-2xl border border-slate-200 bg-white p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50/30 hover:shadow-md"
                            >
                              <div className="flex items-start gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500 transition group-hover:bg-blue-100 group-hover:text-blue-600"><Paperclip className="h-4 w-4" /></div>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate font-semibold text-slate-900">{item.nome_arquivo}</p>
                                  <p className="mt-1 text-xs text-slate-500">{item.categoria || 'documento'} · {formatDate(item.created_at)}</p>
                                  {item.descricao && <p className="mt-2 text-sm text-slate-600">{item.descricao}</p>}
                                </div>
                                <ExternalLink className="mt-1 h-4 w-4 shrink-0 text-slate-300 transition group-hover:text-blue-600" />
                              </div>
                            </button>
                          ))}
                        </div>
                      ) : <ClinicEmptyState title="Sem anexos" description={fechado ? 'Este atendimento foi encerrado sem anexos.' : 'Envie laudos, imagens, termos e documentos para compor o prontuário.'} icon={Paperclip} />}
                    </ClinicPanel>
                  )}

                  {['alertas', 'triagem', 'anamnese', 'procedimentos', 'avaliacoes', 'laudos', 'documentos', 'historico', 'encerramento'].includes(tab) && (
                    <ProntuarioComplementarClinica
                      key={tenantAtual.id + ':' + atendimentoSelecionado.id}
                      tab={tab}
                      tenantId={tenantAtual.id}
                      atendimento={atendimentoSelecionado}
                      fechado={fechado}
                      sinaisVitais={workspace.sinaisVitais}
                      exames={workspace.exames}
                      prescricoes={workspace.prescricoes}
                      alertas={workspace.alertas}
                      encerramento={workspace.encerramento}
                      onChanged={recarregarWorkspace}
                      onEncerrar={() => setModal('encerrar')}
                    />
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>

      <ClinicModal
        presentation="drawer"
        open={modal === 'evolucao'}
        onOpenChange={(open) => !open && setModal(null)}
        title={evolucaoOrigemId ? 'Novo adendo' : evolucaoEditandoId ? 'Editar registro clínico' : 'Novo registro clínico'}
        description={atendimentoSelecionado ? `${atendimentoSelecionado.clinica_pacientes?.nome} · prontuário #${longitudinal.paciente?.numero_prontuario || atendimentoSelecionado.clinica_pacientes?.numero_prontuario || '—'} · episódio ${atendimentoSelecionado.codigo_atendimento}` : 'Prontuário'}
        size="xl"
        footer={modalFooter('clinic-evolution-form', evolucaoOrigemId ? 'Salvar adendo' : evolucaoEditandoId ? 'Salvar nova versão' : 'Salvar registro')}
      >
        <form id="clinic-evolution-form" onSubmit={salvarEvolucao} className="space-y-4">
          <ClinicFormSection title="Modelo e identificação do registro" description="Use um modelo quando ajudar, sem substituir a revisão clínica." icon={BookOpen} tone="blue">
            <ClinicFormGrid>
              <ClinicFormField label="Aplicar modelo">
                <ClinicCombobox
                  value=""
                  onChange={(value) => aplicarTemplateEvolucao(value)}
                  placeholder="Selecione um modelo..."
                  searchPlaceholder="Digite o nome do modelo..."
                  options={evolucaoTemplates.map((template) => ({
                    value: template.id,
                    label: template.nome,
                  }))}
                />
              </ClinicFormField>
              <ClinicFormField label="Salvar conteúdo atual como modelo" hint="Informe um nome e use o botão ao lado.">
                <div className="flex min-w-0 gap-2">
                  <input className={clinicFieldClass} placeholder="Nome do modelo" value={templateEvolucaoNome} onChange={(e) => setTemplateEvolucaoNome(e.target.value)} />
                  <button type="button" onClick={() => void salvarModeloEvolucao()} className={clinicSecondaryButtonClass}><Save className="h-4 w-4" />Modelo</button>
                </div>
              </ClinicFormField>
              <ClinicFormField label="Tipo do registro">
                <select disabled={Boolean(evolucaoOrigemId)} className={clinicFieldClass} value={evolucaoForm.tipo} onChange={(e) => setEvolucaoForm({ ...evolucaoForm, tipo: e.target.value })}>
                  <option value="evolucao">Evolução</option>
                  <option value="conduta">Conduta</option>
                  <option value="observacao">Observação</option>
                  <option value="adendo">Adendo</option>
                </select>
              </ClinicFormField>
              <ClinicFormField label="Título">
                <input className={clinicFieldClass} placeholder="Título do registro" value={evolucaoForm.titulo} onChange={(e) => setEvolucaoForm({ ...evolucaoForm, titulo: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Formato" className="md:col-span-2">
                <select disabled={Boolean(evolucaoOrigemId)} className={clinicFieldClass} value={evolucaoForm.formato} onChange={(e) => setEvolucaoForm({ ...evolucaoForm, formato: e.target.value })}>
                  <option value="soap">SOAP estruturado</option>
                  <option value="livre">Texto livre</option>
                </select>
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>

          <ClinicFormSection title={evolucaoForm.formato === 'soap' ? 'Evolução SOAP' : 'Registro clínico'} description={evolucaoForm.formato === 'soap' ? 'Organize subjetivo, objetivo, avaliação e plano.' : 'Redija o registro clínico em texto livre.'} icon={FileText}>
            {evolucaoForm.formato === 'soap' ? (
              <ClinicFormGrid>
                <ClinicFormField label="S · Subjetivo" hint="Relato do paciente e sintomas."><textarea rows={7} className={clinicFieldClass + ' min-h-44 resize-y'} placeholder="Queixa, sintomas e percepção do paciente..." value={evolucaoForm.subjetivo} onChange={(e) => setEvolucaoForm({ ...evolucaoForm, subjetivo: e.target.value })} /></ClinicFormField>
                <ClinicFormField label="O · Objetivo" hint="Achados observados e aferições."><textarea rows={7} className={clinicFieldClass + ' min-h-44 resize-y'} placeholder="Exame, sinais e achados..." value={evolucaoForm.objetivo} onChange={(e) => setEvolucaoForm({ ...evolucaoForm, objetivo: e.target.value })} /></ClinicFormField>
                <ClinicFormField label="A · Avaliação" hint="Interpretação clínica e hipóteses."><textarea rows={7} className={clinicFieldClass + ' min-h-44 resize-y'} placeholder="Hipótese, diagnóstico e interpretação..." value={evolucaoForm.avaliacao} onChange={(e) => setEvolucaoForm({ ...evolucaoForm, avaliacao: e.target.value })} /></ClinicFormField>
                <ClinicFormField label="P · Plano" hint="Condutas, orientações e acompanhamento."><textarea rows={7} className={clinicFieldClass + ' min-h-44 resize-y'} placeholder="Conduta, orientação, retorno e solicitações..." value={evolucaoForm.plano} onChange={(e) => setEvolucaoForm({ ...evolucaoForm, plano: e.target.value })} /></ClinicFormField>
              </ClinicFormGrid>
            ) : (
              <ClinicFormField label="Conteúdo" required>
                <textarea required rows={12} className={clinicFieldClass + ' min-h-64'} placeholder="Descreva o registro clínico..." value={evolucaoForm.conteudo} onChange={(e) => setEvolucaoForm({ ...evolucaoForm, conteudo: e.target.value })} />
              </ClinicFormField>
            )}
          </ClinicFormSection>

          <ClinicFormHint tone={evolucaoOrigemId ? 'warning' : 'info'}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>{evolucaoOrigemId ? 'O adendo preserva o registro assinado original e cria uma nova entrada auditável.' : 'O registro fica editável e versionado até a assinatura. Após assinar, torna-se imutável.'}</span>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">
                  {autosaveEvolucao === 'pending' && 'Salvando rascunho...'}
                  {autosaveEvolucao === 'saved' && 'Rascunho salvo automaticamente'}
                  {autosaveEvolucao === 'restored' && 'Rascunho automático recuperado'}
                  {autosaveEvolucao === 'error' && 'Falha no autosave'}
                </span>
                {['saved', 'restored'].includes(autosaveEvolucao) && (
                  <button type="button" onClick={() => void abrirHistoricoRascunhoEvolucao()} className={clinicSecondaryButtonClass}>
                    <History className="h-4 w-4" />Versões do rascunho
                  </button>
                )}
              </div>
            </div>
          </ClinicFormHint>
        </form>
      </ClinicModal>

      <ClinicModal
        open={modal === 'historico-rascunho-evolucao'}
        onOpenChange={(open) => {
          if (!open) {
            setVersoesRascunhoEvolucao([])
            setModal('evolucao')
          }
        }}
        title="Versões do rascunho"
        description="Snapshots privados do autosave. Restaurar uma versão cria um novo estado e mantém as versões anteriores para auditoria."
        size="lg"
      >
        <div className="space-y-3">
          {versoesRascunhoEvolucao.length ? versoesRascunhoEvolucao.map((version) => (
            <article key={version.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ClinicStatusBadge tone={version.atual ? 'sky' : 'slate'}>Versão {version.versao || 1}</ClinicStatusBadge>
                  {version.atual && <ClinicStatusBadge tone="emerald">Atual</ClinicStatusBadge>}
                </div>
                <span className="text-[10px] text-slate-400">{formatDate(version.dataVersao || version.snapshot_em || version.updated_at)}</span>
              </div>
              <p className="mt-3 text-xs font-bold text-slate-800">{version.payload?.titulo || version.payload?.tipo || 'Rascunho clínico'}</p>
              {version.payload?.subjetivo || version.payload?.objetivo || version.payload?.avaliacao || version.payload?.plano ? (
                <div className="mt-3 grid gap-2 text-xs text-slate-600 sm:grid-cols-2">
                  {version.payload?.subjetivo && <p><strong>S:</strong> {version.payload.subjetivo}</p>}
                  {version.payload?.objetivo && <p><strong>O:</strong> {version.payload.objetivo}</p>}
                  {version.payload?.avaliacao && <p><strong>A:</strong> {version.payload.avaliacao}</p>}
                  {version.payload?.plano && <p><strong>P:</strong> {version.payload.plano}</p>}
                </div>
              ) : (
                <p className="mt-3 whitespace-pre-wrap text-xs leading-5 text-slate-600">{version.payload?.conteudo || 'Sem conteúdo.'}</p>
              )}
              {!version.atual && (
                <div className="mt-4 flex justify-end">
                  <button type="button" disabled={saving} onClick={() => void restaurarVersaoRascunhoEvolucao(version)} className={clinicSecondaryButtonClass}>
                    <History className="h-4 w-4" />Restaurar esta versão
                  </button>
                </div>
              )}
            </article>
          )) : (
            <ClinicEmptyState title="Sem versões anteriores" description="Continue editando: cada alteração salva pelo autosave preservará a versão anterior." icon={History} />
          )}
        </div>
      </ClinicModal>

      <ClinicModal
        open={modal === 'historico-evolucao'}
        onOpenChange={(open) => { if (!open) { setModal(null); setEvolucaoHistorico(null); setVersoesEvolucao([]) } }}
        title="Histórico de versões"
        description={evolucaoHistorico ? `${evolucaoHistorico.titulo || 'Registro clínico'} · versão atual ${evolucaoHistorico.versao || 1}` : 'Registro clínico'}
        size="lg"
      >
        <div className="space-y-3">
          {versoesEvolucao.length ? versoesEvolucao.map((version) => (
            <article key={version.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <ClinicStatusBadge tone="slate">Versão {version.versao}</ClinicStatusBadge>
                <span className="text-[10px] text-slate-400">{formatDate(version.created_at)}</span>
              </div>
              <p className="mt-3 text-xs font-bold text-slate-800">{version.snapshot?.titulo || version.snapshot?.tipo || 'Registro clínico'}</p>
              {version.snapshot?.subjetivo || version.snapshot?.objetivo || version.snapshot?.avaliacao || version.snapshot?.plano ? (
                <div className="mt-3 space-y-2 text-xs text-slate-600">
                  {version.snapshot?.subjetivo && <p><strong>S:</strong> {version.snapshot.subjetivo}</p>}
                  {version.snapshot?.objetivo && <p><strong>O:</strong> {version.snapshot.objetivo}</p>}
                  {version.snapshot?.avaliacao && <p><strong>A:</strong> {version.snapshot.avaliacao}</p>}
                  {version.snapshot?.plano && <p><strong>P:</strong> {version.snapshot.plano}</p>}
                </div>
              ) : <p className="mt-3 whitespace-pre-wrap text-xs leading-5 text-slate-600">{version.snapshot?.conteudo || 'Sem conteúdo.'}</p>}
            </article>
          )) : <ClinicEmptyState title="Sem versões anteriores" description="Este registro ainda não possui revisão anterior." icon={History} />}
        </div>
      </ClinicModal>

      <ClinicModal open={modal === 'vital'} onOpenChange={(open) => !open && setModal(null)} title="Registrar sinais vitais" description={atendimentoSelecionado?.clinica_pacientes?.nome || 'Atendimento'} size="lg" footer={modalFooter('clinic-vitals-form', 'Salvar aferição')}>
        <form id="clinic-vitals-form" onSubmit={salvarVital} className="space-y-4">
          <ClinicFormHint>
            Registre somente valores aferidos. Campos vazios não serão interpretados como valores normais.
          </ClinicFormHint>
          <ClinicFormSection title="Sinais vitais" description="Aferição do episódio atual." icon={HeartPulse} tone="blue">
            <ClinicFormGrid columns={3}>
              <ClinicFormField label="PA sistólica" hint="mmHg">
                <input type="number" min="0" inputMode="numeric" className={clinicFieldClass} placeholder="120" value={vitalForm.pressaoSistolica} onChange={(e) => setVitalForm({ ...vitalForm, pressaoSistolica: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="PA diastólica" hint="mmHg">
                <input type="number" min="0" inputMode="numeric" className={clinicFieldClass} placeholder="80" value={vitalForm.pressaoDiastolica} onChange={(e) => setVitalForm({ ...vitalForm, pressaoDiastolica: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Frequência cardíaca" hint="bpm">
                <input type="number" min="0" inputMode="numeric" className={clinicFieldClass} placeholder="72" value={vitalForm.frequenciaCardiaca} onChange={(e) => setVitalForm({ ...vitalForm, frequenciaCardiaca: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Frequência respiratória" hint="irpm">
                <input type="number" min="0" inputMode="numeric" className={clinicFieldClass} placeholder="16" value={vitalForm.frequenciaRespiratoria} onChange={(e) => setVitalForm({ ...vitalForm, frequenciaRespiratoria: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Temperatura" hint="°C">
                <input type="number" min="25" max="45" step="0.1" inputMode="decimal" className={clinicFieldClass} placeholder="36,5" value={vitalForm.temperatura} onChange={(e) => setVitalForm({ ...vitalForm, temperatura: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="SpO₂" hint="%">
                <input type="number" min="0" max="100" step="0.1" inputMode="decimal" className={clinicFieldClass} placeholder="98" value={vitalForm.spo2} onChange={(e) => setVitalForm({ ...vitalForm, spo2: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Peso" hint="kg">
                <input type="number" min="0" step="0.01" inputMode="decimal" className={clinicFieldClass} placeholder="70,00" value={vitalForm.pesoKg} onChange={(e) => setVitalForm({ ...vitalForm, pesoKg: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Altura" hint="cm">
                <input type="number" min="0" step="0.1" inputMode="decimal" className={clinicFieldClass} placeholder="170" value={vitalForm.alturaCm} onChange={(e) => setVitalForm({ ...vitalForm, alturaCm: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Glicemia" hint="mg/dL">
                <input type="number" min="0" inputMode="numeric" className={clinicFieldClass} placeholder="90" value={vitalForm.glicemiaMgDl} onChange={(e) => setVitalForm({ ...vitalForm, glicemiaMgDl: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Escala de dor" hint="0 a 10">
                <input type="number" min="0" max="10" inputMode="numeric" className={clinicFieldClass} placeholder="0" value={vitalForm.escalaDor} onChange={(e) => setVitalForm({ ...vitalForm, escalaDor: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Observação" className="md:col-span-2 xl:col-span-3">
                <textarea className={clinicFieldClass + ' min-h-24'} rows={3} placeholder="Contexto da aferição, posição do paciente, intercorrências..." value={vitalForm.observacao} onChange={(e) => setVitalForm({ ...vitalForm, observacao: e.target.value })} />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
        </form>
      </ClinicModal>

      <ClinicModal
        presentation="drawer"
        open={modal === 'prescricao'}
        onOpenChange={(open) => { if (!open) { setModal(null); setPrescricaoForm(criarPrescricaoVazia()) } }}
        title="Nova prescrição"
        description={atendimentoSelecionado?.clinica_pacientes?.nome || 'Atendimento'}
        size="xl"
        footer={modalFooter('clinic-prescription-form', 'Salvar prescrição')}
      >
        <form id="clinic-prescription-form" onSubmit={salvarPrescricao} className="space-y-4">
          <ClinicFormSection title="Dados da prescrição" description="Tipo, título e validade do documento." icon={Pill} tone="blue">
            <ClinicFormGrid columns={3}>
              <ClinicFormField label="Tipo">
                <select className={clinicFieldClass} value={prescricaoForm.tipo} onChange={(e) => setPrescricaoForm({ ...prescricaoForm, tipo: e.target.value })}>
                  <option value="medicamento">Medicamento</option><option value="orientacao">Orientação</option><option value="terapia">Terapia</option><option value="dieta">Dieta</option><option value="outro">Outro</option>
                </select>
              </ClinicFormField>
              <ClinicFormField label="Título">
                <input className={clinicFieldClass} placeholder="Ex.: Prescrição de alta" value={prescricaoForm.titulo} onChange={(e) => setPrescricaoForm({ ...prescricaoForm, titulo: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Validade">
                <input type="date" className={clinicFieldClass} value={prescricaoForm.validadeAte} onChange={(e) => setPrescricaoForm({ ...prescricaoForm, validadeAte: e.target.value })} />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>

          <ClinicFormSection title="Itens prescritos" description="Adicione todos os medicamentos, terapias ou orientações desta prescrição." icon={ClipboardCheck}>
            <div className="mb-3 flex items-center justify-end">
              <button type="button" onClick={adicionarItemPrescricao} className={clinicSecondaryButtonClass}><Plus className="h-4 w-4" />Adicionar item</button>
            </div>
            <div className="space-y-3">
              {prescricaoForm.itens.map((item, index) => (
                <div key={index} className="rounded-xl border border-slate-200 bg-slate-50/40 p-3">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-700">Item {index + 1}</p>
                    <button type="button" aria-label="Remover item" onClick={() => removerItemPrescricao(index)} className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                  <ClinicFormGrid columns={4}>
                    <ClinicFormField label="Medicamento / item prescrito" required className="xl:col-span-4">
                      <input required className={clinicFieldClass} placeholder="Nome do item prescrito" value={item.descricao} onChange={(e) => atualizarItemPrescricao(index, { descricao: e.target.value })} />
                    </ClinicFormField>
                    <ClinicFormField label="Dose"><input className={clinicFieldClass} placeholder="Dose" value={item.dose} onChange={(e) => atualizarItemPrescricao(index, { dose: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="Unidade"><input className={clinicFieldClass} placeholder="mg, mL..." value={item.unidade} onChange={(e) => atualizarItemPrescricao(index, { unidade: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="Via"><input className={clinicFieldClass} placeholder="Oral, tópica..." value={item.via} onChange={(e) => atualizarItemPrescricao(index, { via: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="Frequência"><input className={clinicFieldClass} placeholder="8/8h, 1x/dia..." value={item.frequencia} onChange={(e) => atualizarItemPrescricao(index, { frequencia: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="Duração"><input className={clinicFieldClass} placeholder="7 dias..." value={item.duracao} onChange={(e) => atualizarItemPrescricao(index, { duracao: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="Quantidade"><input type="number" min="0.001" step="0.001" inputMode="decimal" className={clinicFieldClass} placeholder="Quantidade" value={item.quantidade} onChange={(e) => atualizarItemPrescricao(index, { quantidade: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="Instruções" className="md:col-span-2">
                      <textarea className={clinicFieldClass + ' min-h-20'} rows={2} placeholder="Instruções específicas do item" value={item.instrucoes} onChange={(e) => atualizarItemPrescricao(index, { instrucoes: e.target.value })} />
                    </ClinicFormField>
                  </ClinicFormGrid>
                </div>
              ))}
            </div>
            <ClinicFormField label="Observações gerais" className="mt-4">
              <textarea className={clinicFieldClass + ' min-h-24'} rows={4} placeholder="Orientações gerais ao paciente" value={prescricaoForm.observacoes} onChange={(e) => setPrescricaoForm({ ...prescricaoForm, observacoes: e.target.value })} />
            </ClinicFormField>
          </ClinicFormSection>
        </form>
      </ClinicModal>

      <ClinicModal open={modal === 'exame'} onOpenChange={(open) => !open && setModal(null)} title="Solicitar exame" description={atendimentoSelecionado?.clinica_pacientes?.nome || 'Atendimento'} size="lg" footer={modalFooter('clinic-exam-form', 'Solicitar exame')}>
        <form id="clinic-exam-form" onSubmit={salvarExame} className="space-y-4">
          <ClinicFormSection title="Exame / procedimento" description="Selecione no catálogo oficial para manter código e descrição consistentes." icon={FlaskConical} tone="blue">
            <ClinicTussProcedureAutocomplete
              codigo={exameForm.codigoTuss}
              descricao={exameForm.descricao}
              label="Buscar exame/procedimento na TUSS 22"
              placeholder="Digite código TUSS ou nome do exame..."
              onSelect={(item) => setExameForm((current) => ({
                ...current,
                codigoTuss: item.codigo,
                descricao: item.descricao,
              }))}
            />
            {!exameForm.codigoTuss && (
              <ClinicFormHint tone="warning" className="mt-3">
                Selecione o exame no catálogo TUSS para preencher código e descrição oficial juntos.
              </ClinicFormHint>
            )}
            <ClinicFormField label="Justificativa clínica" className="mt-4">
              <textarea className={clinicFieldClass + ' min-h-28'} rows={5} placeholder="Motivo da solicitação e contexto clínico relevante" value={exameForm.justificativa} onChange={(e) => setExameForm({ ...exameForm, justificativa: e.target.value })} />
            </ClinicFormField>
          </ClinicFormSection>
        </form>
      </ClinicModal>

      <ClinicModal open={modal === 'diagnostico'} onOpenChange={(open) => !open && setModal(null)} title="Adicionar diagnóstico" description="Registre hipótese ou diagnóstico do episódio ambulatorial." size="lg" footer={modalFooter('clinic-diagnosis-form', 'Salvar diagnóstico')}>
        <form id="clinic-diagnosis-form" onSubmit={salvarDiagnostico} className="space-y-4">
          <ClinicFormSection title="Diagnóstico" description="Registre o sistema de codificação e o status clínico." icon={Stethoscope} tone="blue">
            <ClinicFormGrid>
              <ClinicFormField label="Sistema de codificação">
                <select className={clinicFieldClass} value={diagnosticoForm.sistemaCodigo} onChange={(e) => setDiagnosticoForm({ ...diagnosticoForm, sistemaCodigo: e.target.value })}><option value="CID10">CID-10</option><option value="CID11">CID-11</option><option value="CIAP2">CIAP-2</option></select>
              </ClinicFormField>
              <ClinicFormField label="Código">
                <input className={clinicFieldClass} placeholder="Código do diagnóstico" value={diagnosticoForm.codigo} onChange={(e) => setDiagnosticoForm({ ...diagnosticoForm, codigo: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Descrição" required className="md:col-span-2">
                <input required className={clinicFieldClass} placeholder="Descrição do diagnóstico" value={diagnosticoForm.descricao} onChange={(e) => setDiagnosticoForm({ ...diagnosticoForm, descricao: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Tipo">
                <select className={clinicFieldClass} value={diagnosticoForm.tipo} onChange={(e) => setDiagnosticoForm({ ...diagnosticoForm, tipo: e.target.value })}><option value="principal">Principal</option><option value="secundario">Secundário</option></select>
              </ClinicFormField>
              <ClinicFormField label="Status">
                <select className={clinicFieldClass} value={diagnosticoForm.status} onChange={(e) => setDiagnosticoForm({ ...diagnosticoForm, status: e.target.value })}><option value="suspeito">Suspeito</option><option value="confirmado">Confirmado</option><option value="resolvido">Resolvido</option><option value="descartado">Descartado</option></select>
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
        </form>
      </ClinicModal>

      <ClinicModal open={modal === 'alerta'} onOpenChange={(open) => !open && setModal(null)} title="Informação longitudinal do paciente" description="Alergias, comorbidades, medicações contínuas, antecedentes e alertas permanecem no prontuário único." size="lg" footer={modalFooter('clinic-alert-form', 'Salvar informação')}>
        <form id="clinic-alert-form" onSubmit={salvarAlerta} className="space-y-4">
          <ClinicFormSection title="Alerta longitudinal" description="O alerta seguirá o paciente nos próximos atendimentos." icon={ShieldAlert} tone="violet">
            <ClinicFormGrid>
              <ClinicFormField label="Tipo">
                <select className={clinicFieldClass} value={alertaForm.tipo} onChange={(e) => setAlertaForm({ ...alertaForm, tipo: e.target.value })}><option value="alergia">Alergia</option><option value="comorbidade">Comorbidade</option><option value="medicacao_continua">Medicação contínua</option><option value="antecedente">Antecedente</option><option value="informacao_permanente">Informação permanente</option><option value="gestacao">Gestação</option><option value="assistencial">Assistencial</option><option value="operacional">Operacional</option></select>
              </ClinicFormField>
              <ClinicFormField label="Severidade">
                <select className={clinicFieldClass} value={alertaForm.severidade} onChange={(e) => setAlertaForm({ ...alertaForm, severidade: e.target.value })}><option value="baixa">Baixa</option><option value="media">Média</option><option value="alta">Alta</option><option value="critica">Crítica</option></select>
              </ClinicFormField>
              <ClinicFormField label="Descrição" required className="md:col-span-2">
                <textarea required className={clinicFieldClass + ' min-h-28'} rows={5} placeholder="Descreva o alerta de forma objetiva" value={alertaForm.descricao} onChange={(e) => setAlertaForm({ ...alertaForm, descricao: e.target.value })} />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
        </form>
      </ClinicModal>

      <ClinicModal open={modal === 'encerrar'} onOpenChange={(open) => !open && setModal(null)} title="Encerrar atendimento ambulatorial" description="Exige ao menos um registro clínico assinado e encaminha o episódio para faturamento." size="lg" footer={modalFooter('clinic-close-form', 'Encerrar e enviar ao faturamento')}>
        <form id="clinic-close-form" onSubmit={encerrar} className="space-y-4">
          <ClinicFormSection title="Encerramento do episódio" description="Defina o desfecho e registre orientações claras ao paciente." icon={CheckCircle2} tone="emerald">
            <ClinicFormGrid>
              <ClinicFormField label="Desfecho" className="md:col-span-2">
                <select className={clinicFieldClass} value={encerramentoForm.desfecho} onChange={(e) => setEncerramentoForm({ ...encerramentoForm, desfecho: e.target.value })}>
                  <option value="conclusao">Conclusão do atendimento</option>
                  <option value="retorno_programado">Retorno programado</option>
                  <option value="encaminhamento_externo">Encaminhamento externo</option>
                </select>
              </ClinicFormField>
              {encerramentoForm.desfecho === 'retorno_programado' && (
                <ClinicFormField label="Data do retorno" required className="md:col-span-2">
                  <input required type="date" className={clinicFieldClass} value={encerramentoForm.retornoEm} onChange={(e) => setEncerramentoForm({ ...encerramentoForm, retornoEm: e.target.value })} />
                </ClinicFormField>
              )}
              {encerramentoForm.desfecho === 'encaminhamento_externo' && (
                <ClinicFormField label="Destino do encaminhamento" required className="md:col-span-2">
                  <input required className={clinicFieldClass} placeholder="Serviço, especialidade ou instituição" value={encerramentoForm.destinoEncaminhamento} onChange={(e) => setEncerramentoForm({ ...encerramentoForm, destinoEncaminhamento: e.target.value })} />
                </ClinicFormField>
              )}
              <ClinicFormField label="Orientações ao paciente" required className="md:col-span-2">
                <textarea required rows={7} className={clinicFieldClass + ' min-h-36'} placeholder="Cuidados, sinais de alerta, retorno e orientações pós-atendimento" value={encerramentoForm.orientacoes} onChange={(e) => setEncerramentoForm({ ...encerramentoForm, orientacoes: e.target.value })} />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
          {signedCount === 0 && (
            <ClinicFormHint tone="warning">
              Assine ao menos uma evolução antes de encerrar o atendimento.
            </ClinicFormHint>
          )}
        </form>
      </ClinicModal>
    </ClinicPage>
  )
}
