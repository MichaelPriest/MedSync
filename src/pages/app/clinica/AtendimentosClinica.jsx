import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import ClinicPatientLinks from '../../../components/clinica/ClinicPatientLinks'
import ClinicPatientPIC from '../../../components/clinica/ClinicPatientPIC'
import { useEntitlements } from '../../../contexts/EntitlementsContext'
import { CheckCircle2, ChevronDown, ExternalLink, FilePlus2, HeartPulse, ListChecks, Loader2, Paperclip, PlayCircle, Plus, Search, Sparkles, Upload } from 'lucide-react'
import { AtendimentoClinicoIcon as Activity, PlanoPicIcon as ClipboardCheck, DocumentoClinicoIcon as FileText, AtendimentoClinicoIcon as Stethoscope, PacienteIcon as UserRound } from '../../../components/layout/MedSyncCoreIcons'
import { GuiaAutorizadaIcon as ShieldCheck } from '../../../components/layout/MedSyncTissIcons'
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
  ClinicStatusBadge,
  clinicFieldClass,
  clinicPrimaryButtonClass,
  clinicSecondaryButtonClass,
} from '../../../components/clinica/ClinicUI'
import { ClinicModal, ClinicTabs } from '../../../components/clinica/ClinicOverlay'
import ClinicDataTable from '../../../components/clinica/ClinicDataTable'
import ClinicTussProcedureAutocomplete from '../../../components/clinica/ClinicTussProcedureAutocomplete'
import ProntuarioComplementarClinica from '../../../components/clinica/ProntuarioComplementarClinica'
import { useTenant } from '../../../contexts/TenantContext'
import { useAuth } from '../../../contexts/AuthContext'
import { notify } from '../../../lib/notify'
import { clinicConfirm, clinicSuccess } from '../../../lib/clinicFeedback'
import {
  abrirAtendimentoClinica,
  assinarPrescricaoClinica,
  atualizarDadosTissAtendimentoClinica,
  atualizarStatusAtendimentoClinica,
  gerarGuiaRascunhoClinica,
  listarAtendimentosClinica,
  criarExameClinica,
  criarPrescricaoClinica,
  listarBeneficiariosClinica,
  listarPacientesClinica,
  listarProfissionaisClinica,
  obterProfissionalLogadoClinica,
  registrarSinaisVitaisClinica,
  uploadAnexoClinica,
  criarUrlAssinadaAnexoClinica
} from '../../../services/clinicaTissRuntimeService'
import {
  encerrarAtendimentoAmbulatorialClinica,
  obterProntidaoEncerramentoClinica,
  carregarProntuarioAmbulatorial,
  registrarEvolucaoEstruturadaClinica,
  atualizarEvolucaoRascunhoClinica,
  assinarEvolucaoClinica,
} from '../../../services/clinicaProntuarioService'
import {
  TISS_ATENDIMENTO_RN,
  TISS_CARATER_ATENDIMENTO,
  TISS_COBERTURA_ESPECIAL,
  TISS_INDICADOR_ACIDENTE,
  TISS_MOTIVO_ENCERRAMENTO,
  TISS_REGIME_ATENDIMENTO,
  TISS_SAUDE_OCUPACIONAL,
  TISS_TIPO_ATENDIMENTO,
  TISS_TIPO_CONSULTA,
  TISS_TIPO_GUIA_CLINICA,
} from '../../../constants/clinicaTissAtendimento'

const evolucaoVazia = { titulo: '', subjetivo: '', objetivo: '', avaliacao: '', plano: '' }
const vitalVazio = { pressaoSistolica: '', pressaoDiastolica: '', frequenciaCardiaca: '', frequenciaRespiratoria: '', temperatura: '', spo2: '', pesoKg: '', alturaCm: '', glicemiaMgDl: '', escalaDor: '', observacao: '' }
const prescricaoVazia = { tipo: 'medicamento', titulo: '', observacoes: '', descricao: '', dose: '', unidade: '', via: '', frequencia: '', duracao: '', instrucoes: '' }
const exameVazio = { codigoTuss: '', descricao: '', justificativa: '' }
const prontidaoVazia = {
    temRegistroAssinado: false,
    evolucaoAssinada: false,
    anamneseAssinada: false,
    prescricoesRascunho: 0,
    documentosRascunho: 0,
    bloqueios: ['registro_assinado'],
    podeEncerrar: false,
  }

const statusTone = {
  aberto: 'sky',
  em_atendimento: 'emerald',
  pronto_faturar: 'emerald',
  aguardando_autorizacao: 'amber',
  encerrado: 'slate',
  cancelado: 'rose',
}

const statusLabel = {
  aberto: 'Aberto',
  em_atendimento: 'Em atendimento',
  aguardando_autorizacao: 'Aguardando autorização',
  pronto_faturar: 'Pronto para faturar',
  encerrado: 'Encerrado',
  cancelado: 'Cancelado',
}
const dataLocalFila = (value) => {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }).split('/').reverse().join('-')
}
const lerPreferenciasFila = (key) => {
  try { return JSON.parse(sessionStorage.getItem(key) || '{}') || {} } catch { return {} }
}

const patientInitials = (name) => {
  const parts = String(name || 'Paciente').trim().split(/\s+/).filter(Boolean)
  return (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : parts[0]?.slice(0, 2) || 'P').toUpperCase()
}

const ENCERRAMENTO_AMBULATORIAL_OPTIONS = [
  { value: 'conclusao', label: 'Conclusão do atendimento' },
  { value: 'retorno_programado', label: 'Retorno programado' },
  { value: 'encaminhamento_externo', label: 'Encaminhamento externo' },
]

const tissLabel = (options, value) => (
  options.find((option) => String(option.value) === String(value))?.label || '—'
)

const emptyForm = {
  pacienteId: '',
  beneficiarioId: '',
  profissionalId: '',
  tipoAtendimento: 'ambulatorial',
  tipoCobranca: 'consulta',
  tipoGuiaTiss: 'SP_SADT',
  caraterAtendimento: 'ELETIVO',
  indicacaoClinica: '',
  tissTipoAtendimento: '',
  tissIndicadorAcidente: '',
  tissTipoConsulta: '',
  tissMotivoEncerramento: '',
  tissCoberturaEspecial: '',
  tissRegimeAtendimento: '',
  tissSaudeOcupacional: '',
  atendimentoRn: '',
}

export default function AtendimentosClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const { user, profile } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const pacienteQuery = searchParams.get('paciente')
  const atendimentoQuery = searchParams.get('atendimento')
  const {hasFeature}=useEntitlements()
  const [pacientes, setPacientes] = useState([])
  const [beneficiarios, setBeneficiarios] = useState([])
  const [profissionais, setProfissionais] = useState([])
  const [profissionalLogado, setProfissionalLogado] = useState(null)
  const [atendimentos, setAtendimentos] = useState([])
  const [assistencialResult, setAssistencialResult] = useState(null)
  const [assistencialErro, setAssistencialErro] = useState('')
  const [evolucaoOpen, setEvolucaoOpen] = useState(false)
  const [evolucaoForm, setEvolucaoForm] = useState(evolucaoVazia)
  const [evolucaoEditando, setEvolucaoEditando] = useState(null)
  const [assinando, setAssinando] = useState(null)
  const escritaEmCurso = useRef(false)
  const assistencialRequest = useRef(0)
  const [anexoLoading, setAnexoLoading] = useState(false)
  const anexoInputRef = useRef(null)
  const [loading, setLoading] = useState(true)
  const [gerando, setGerando] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [novoOpen, setNovoOpen] = useState(false)
  const [selecionadoId, setSelecionadoId] = useState(null)
  const [tab, setTab] = useState('episodio')
  const [busca, setBusca] = useState('')
  const chaveFila = tenantAtual?.id && user?.id ? 'medsync:fila:v2:' + tenantAtual.id + ':' + (unidadeAtual?.id || 'todas') + ':' + user.id : ''
  const [preferenciasFila, setPreferenciasFila] = useState({ chave: '', valores: {} })
  const contextoFila = chaveFila + ':' + (pacienteQuery || '')
  const prefs = preferenciasFila.chave === contextoFila ? preferenciasFila.valores : pacienteQuery ? {} : chaveFila ? lerPreferenciasFila(chaveFila) : {}
  const filtro = prefs.filtro || (pacienteQuery ? 'todos' : 'andamento')
  const dataFila = prefs.data || ''
  const profissionalFila = prefs.profissional || ''
  const ordemFila = prefs.ordem || 'status'
  const atualizarFila = (patch) => {
    setPreferenciasFila(current => {
      const anterior = current.chave === contextoFila ? current.valores : pacienteQuery ? {} : chaveFila ? lerPreferenciasFila(chaveFila) : {}
      const valores = { ...anterior, ...patch }
      if (chaveFila && !pacienteQuery) {
        try { sessionStorage.setItem(chaveFila, JSON.stringify(valores)) } catch { /* armazenamento indisponível */ }
      }
      return { chave: contextoFila, valores }
    })
  }
  const setFiltro = value => atualizarFila({ filtro: value })
  const setDataFila = value => atualizarFila({ data: value })
  const setProfissionalFila = value => atualizarFila({ profissional: value })
  const profissionaisFila = useMemo(() => Array.from(new Map(atendimentos.filter(a => a.profissional_id && a.clinica_profissionais?.nome).map(a => [a.profissional_id, { id: a.profissional_id, nome: a.clinica_profissionais.nome }])).values()).sort((a,b) => a.nome.localeCompare(b.nome,'pt-BR')), [atendimentos])
  const [vitalOpen, setVitalOpen] = useState(false)
  const [prescricaoOpen, setPrescricaoOpen] = useState(false)
  const [exameOpen, setExameOpen] = useState(false)
  const [encerrarOpen, setEncerrarOpen] = useState(false)
  const [acoesOpen, setAcoesOpen] = useState(false)
  const [encerrando, setEncerrando] = useState(false)

  const [encerramentoForm, setEncerramentoForm] = useState({
    desfecho: 'conclusao',
    tissMotivoEncerramento: '',
    tissTipoAtendimento: '',
    tissIndicadorAcidente: '',
    tissTipoConsulta: '',
    tissRegimeAtendimento: '',
    atendimentoRn: 'N',
    orientacoes: '',
    retornoEm: '',
    destinoEncaminhamento: '',
  })
  const [salvandoAssistencial, setSalvandoAssistencial] = useState(false)
  const [vitalForm, setVitalForm] = useState({
    pressaoSistolica: '', pressaoDiastolica: '', frequenciaCardiaca: '',
    frequenciaRespiratoria: '', temperatura: '', spo2: '', pesoKg: '',
    alturaCm: '', glicemiaMgDl: '', escalaDor: '', observacao: ''
  })
  const [prescricaoForm, setPrescricaoForm] = useState({
    tipo: 'medicamento', titulo: '', observacoes: '', descricao: '',
    dose: '', unidade: '', via: '', frequencia: '', duracao: '', instrucoes: ''
  })
  const [exameForm, setExameForm] = useState({ codigoTuss: '', descricao: '', justificativa: '' })

  const isTenantAdmin = profile?.role === 'admin_grupo' || profile?.is_tenant_admin === true
  const isEspecialistaRestrito = Boolean(profissionalLogado?.id) && !isTenantAdmin

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const profissionalAtual = await obterProfissionalLogadoClinica({
        tenantId: tenantAtual.id,
        userId: user?.id || null,
      })
      const restringirAoProfissional = Boolean(profissionalAtual?.id) && !isTenantAdmin
      const profissionalId = restringirAoProfissional ? profissionalAtual.id : null

      const [p, b, pr, a] = await Promise.all([
        listarPacientesClinica({ tenantId: tenantAtual.id }),
        listarBeneficiariosClinica({ tenantId: tenantAtual.id }),
        listarProfissionaisClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
        listarAtendimentosClinica({
          tenantId: tenantAtual.id,
          unidadeId: unidadeAtual?.id || null,
          profissionalId,
        }),
      ])

      setProfissionalLogado(profissionalAtual)
      setPacientes(p)
      setBeneficiarios(b)
      setProfissionais(restringirAoProfissional ? pr.filter((item) => item.id === profissionalAtual.id) : pr)
      setAtendimentos(a)
      if (restringirAoProfissional) {
        setForm((current) => ({ ...current, profissionalId: profissionalAtual.id }))
      }
      setSelecionadoId((current) => {
        if (atendimentoQuery) return a.find(item => item.id === atendimentoQuery && (!pacienteQuery || item.paciente_id === pacienteQuery))?.id || null
        if (pacienteQuery) {
          if(current&&a.some(item=>item.id===current&&item.paciente_id===pacienteQuery))return current
          return a.find(item=>item.paciente_id===pacienteQuery)?.id||null
        }
        if (current && a.some((item) => item.id === current)) return current
        return a?.[0]?.id || null
      })
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar atendimentos.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id, pacienteQuery, atendimentoQuery, user?.id, isTenantAdmin])

  useEffect(() => { void carregar() }, [carregar])

  const selecionado = useMemo(
    () => atendimentos.find((item) => item.id === selecionadoId && (!pacienteQuery||item.paciente_id===pacienteQuery) && (!atendimentoQuery || item.id === atendimentoQuery)) || null,
    [atendimentos, selecionadoId,pacienteQuery,atendimentoQuery]
  )

  const chaveAssistencial = tenantAtual?.id && selecionado?.id ? tenantAtual.id + ':' + selecionado.id : ''
  const assistencial = assistencialResult?.chave === chaveAssistencial ? assistencialResult : null
  const evolucoes = assistencial?.evolucoes || []
  const sinais = assistencial?.sinais || []
  const prescricoes = assistencial?.prescricoes || []
  const exames = assistencial?.exames || []
  const anexos = assistencial?.anexos || []
  const prontidaoEncerramento = assistencial?.prontidao || prontidaoVazia
  const alertas = assistencial?.alertas || []
  const fechado = !selecionado || ['pronto_faturar','encerrado','cancelado'].includes(selecionado.status) || Boolean(assistencial?.encerramento)
  const podeRegistrarEvolucao = !fechado && Boolean(assistencial) && hasFeature('clinica_prontuario') && Boolean(profissionalLogado?.id && profissionalLogado.id === selecionado?.profissional_id)
  const podeAssinarRegistro = !fechado && Boolean(assistencial) && Boolean(profissionalLogado?.id && profissionalLogado.id === selecionado?.profissional_id)
  const ocupado = salvandoAssistencial || encerrando || anexoLoading || Boolean(assinando) || Boolean(gerando)
  const carregarAssistencial = useCallback(async () => {
    const request = ++assistencialRequest.current
    const id = selecionado?.id
    setAssistencialErro('')
    if (!id || !tenantAtual?.id) {
      setAssistencialResult(null)
      return
    }
    try {
      const [dados, prontidao] = await Promise.all([
        carregarProntuarioAmbulatorial({ tenantId: tenantAtual.id, atendimentoId: id, pacienteId: selecionado.paciente_id }),
        obterProntidaoEncerramentoClinica({ tenantId: tenantAtual.id, atendimentoId: id }),
      ])
      if (request === assistencialRequest.current) setAssistencialResult({ chave: tenantAtual.id + ':' + id, evolucoes: dados.evolucoes, sinais: dados.sinaisVitais, prescricoes: dados.prescricoes, exames: dados.exames, anexos: dados.anexos, alertas: dados.alertas, encerramento: dados.encerramento, prontidao })
    } catch (error) {
      if (request === assistencialRequest.current) { setAssistencialResult(null); setAssistencialErro(error.message || 'Falha ao carregar dados assistenciais.'); notify.error(error.message || 'Falha ao carregar dados assistenciais.') }
    }
  }, [selecionado?.id, selecionado?.paciente_id, tenantAtual?.id])

  useEffect(() => { void carregarAssistencial() }, [carregarAssistencial])

  useEffect(() => {
    setVitalOpen(false); setPrescricaoOpen(false); setExameOpen(false); setEncerrarOpen(false); setEvolucaoOpen(false); setAcoesOpen(false)
    setVitalForm(vitalVazio); setPrescricaoForm(prescricaoVazia); setExameForm(exameVazio); setEvolucaoForm(evolucaoVazia); setEvolucaoEditando(null)
  }, [chaveAssistencial])

  const selecionarEpisodio = (id) => {
    if (ocupado || escritaEmCurso.current) return
    if (atendimentoQuery && id !== atendimentoQuery) { const params = new URLSearchParams(searchParams); params.set('atendimento', id); setSearchParams(params) }
    setSelecionadoId(id)
    setTab('episodio')
    setVitalOpen(false); setPrescricaoOpen(false); setExameOpen(false); setEncerrarOpen(false); setAcoesOpen(false)
  }

  const abrirEvolucao = (item = null) => {
    if (!podeRegistrarEvolucao || ocupado) return
    if (item && (item.assinado_em || item.profissional_id !== profissionalLogado.id || !evolucoes.some(e => e.id === item.id))) return
    setEvolucaoEditando(item?.id || null)
    setEvolucaoForm(item ? { titulo: item.titulo || '', subjetivo: item.subjetivo || '', objetivo: item.objetivo || '', avaliacao: item.avaliacao || '', plano: item.plano || '' } : evolucaoVazia)
    setEvolucaoOpen(true)
  }

  const salvarEvolucao = async event => {
    event.preventDefault()
    if (!podeRegistrarEvolucao || escritaEmCurso.current || ocupado) return
    if (![evolucaoForm.subjetivo, evolucaoForm.objetivo, evolucaoForm.avaliacao, evolucaoForm.plano].some(v => v.trim())) { notify.error('Preencha ao menos um campo SOAP.'); return }
    if (evolucaoEditando && !evolucoes.some(item => item.id === evolucaoEditando && !item.assinado_em && item.profissional_id === profissionalLogado.id)) return
    escritaEmCurso.current = true
    setSalvandoAssistencial(true)
    try {
      const dados = { tenantId: tenantAtual.id, tipo: 'evolucao', ...evolucaoForm }
      if (evolucaoEditando) await atualizarEvolucaoRascunhoClinica({ ...dados, evolucaoId: evolucaoEditando, formato: 'soap' })
      else await registrarEvolucaoEstruturadaClinica({ ...dados, atendimentoId: selecionado.id, profissionalId: profissionalLogado.id })
      setEvolucaoOpen(false); setEvolucaoForm(evolucaoVazia); setEvolucaoEditando(null)
      await carregarAssistencial()
      notify.success('Evolução salva como rascunho. Confira antes de assinar.')
    } catch (error) { notify.error(error.message || 'Falha ao salvar evolução.') }
    finally { escritaEmCurso.current = false; setSalvandoAssistencial(false) }
  }

  const assinarRegistro = async (tipo, item) => {
    if (!podeAssinarRegistro || ocupado || escritaEmCurso.current || item?.assinado_em || item?.profissional_id !== profissionalLogado.id) return
    const lista = tipo === 'evolucao' ? evolucoes : prescricoes
    if (!lista.some(registro => registro.id === item.id)) return
    escritaEmCurso.current = true
    setAssinando(item.id)
    try {
      const confirmed = await clinicConfirm({ title: tipo === 'evolucao' ? 'Assinar evolução?' : 'Assinar prescrição?', text: 'Confira o conteúdo. Após a assinatura, o registro ficará imutável.', confirmText: 'Assinar', cancelText: 'Voltar' })
      if (!confirmed) return
      if (tipo === 'evolucao') await assinarEvolucaoClinica({ tenantId: tenantAtual.id, evolucaoId: item.id })
      else await assinarPrescricaoClinica({ tenantId: tenantAtual.id, prescricaoId: item.id })
      await carregarAssistencial()
      notify.success('Registro assinado.')
    } catch (error) { notify.error(error.message || 'Falha ao assinar registro.') }
    finally { escritaEmCurso.current = false; setAssinando(null) }
  }

  const beneficiosPaciente = useMemo(
    () => beneficiarios.filter((b) => b.paciente_id === form.pacienteId),
    [beneficiarios, form.pacienteId]
  )

  const baseFila = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    const prioridade = { em_atendimento: 0, aguardando_autorizacao: 1, aberto: 2, pronto_faturar: 3, encerrado: 4, cancelado: 5 }
    return atendimentos.filter((a) => {
      if(pacienteQuery&&a.paciente_id!==pacienteQuery)return false
      if (dataFila && dataLocalFila(a.data_entrada) !== dataFila) return false
      if (profissionalFila && !isEspecialistaRestrito && a.profissional_id !== profissionalFila) return false
      if (termo && ![a.numero_atendimento, a.clinica_pacientes?.nome, a.clinica_pacientes?.numero_prontuario, a.codigo_atendimento, a.clinica_profissionais?.nome, a.convenios?.nome]
        .filter(Boolean).join(' ').toLowerCase().includes(termo)) return false
      return true
    }).sort((a, b) => ordemFila === 'horario'
      ? new Date(a.data_entrada) - new Date(b.data_entrada)
      : (prioridade[a.status] ?? 9) - (prioridade[b.status] ?? 9) || new Date(b.data_entrada) - new Date(a.data_entrada))
  }, [atendimentos, busca, pacienteQuery, dataFila, profissionalFila, isEspecialistaRestrito, ordemFila])
  const filtrados = useMemo(() => baseFila.filter(a => filtro === 'andamento'
    ? ['aberto', 'em_atendimento', 'aguardando_autorizacao'].includes(a.status)
    : filtro === 'finalizados' ? ['encerrado', 'pronto_faturar'].includes(a.status) : true), [baseFila, filtro])

  const abrirNovoAtendimento = () => {
    setForm({
      ...emptyForm,
      pacienteId:pacientes.some(p=>p.id===pacienteQuery)?pacienteQuery:'',
      profissionalId: isEspecialistaRestrito ? profissionalLogado.id : '',
    })
    setNovoOpen(true)
  }

  const mudarStatusAtendimento = async (status) => {
    if (!selecionado?.id) return
    try {
      await atualizarStatusAtendimentoClinica({
        tenantId: tenantAtual.id,
        atendimentoId: selecionado.id,
        status,
      })
      await carregar()
      notify.success(status === 'em_atendimento' ? 'Atendimento iniciado.' : 'Status do atendimento atualizado.')
    } catch (error) {
      notify.error(error.message || 'Falha ao atualizar o atendimento.')
    }
  }

  const abrir = async (event) => {
    event.preventDefault()
    try {
      const novo = await abrirAtendimentoClinica({
        tenantId: tenantAtual.id,
        unidadeId: unidadeAtual?.id || null,
        payload: {
          ...form,
          profissionalId: isEspecialistaRestrito ? profissionalLogado.id : form.profissionalId,
        }
      })
      setNovoOpen(false)
      setForm({
        ...emptyForm,
        profissionalId: isEspecialistaRestrito ? profissionalLogado.id : '',
      })
      await carregar()
      if (novo?.id) selecionarEpisodio(novo.id)
      await clinicSuccess('Atendimento aberto!', 'O atendimento foi iniciado e já está disponível no workspace clínico.')
    } catch (error) {
      notify.error(error.message || 'Falha ao abrir atendimento.')
    }
  }

  const gerarGuia = async () => {
    if (!selecionado) return
    setGerando(selecionado.id)
    try {
      const guia = await gerarGuiaRascunhoClinica({ tenantId: tenantAtual.id, atendimentoId: selecionado.id })
      await carregar()
      await clinicSuccess('Guia TISS criada!', `Guia ${guia.tipo_guia} preparada na versão TISS ${guia.versao_tiss}.`)
    } catch (error) {
      notify.error(error.message || 'Falha ao gerar guia TISS.')
    } finally {
      setGerando(null)
    }
  }


  const abrirEncerramento = () => {
    if (fechado || !assistencial || ocupado) return
    setAcoesOpen(false)
    setEncerramentoForm({
      desfecho: 'conclusao',
      tissMotivoEncerramento: selecionado.tiss_motivo_encerramento || '',
      tissTipoAtendimento: selecionado.tiss_tipo_atendimento || '',
      tissIndicadorAcidente: selecionado.tiss_indicador_acidente || '',
      tissTipoConsulta: selecionado.tiss_tipo_consulta || '',
      tissRegimeAtendimento: selecionado.tiss_regime_atendimento || '',
      atendimentoRn: selecionado.atendimento_rn ? 'S' : 'N',
      orientacoes: '',
      retornoEm: '',
      destinoEncaminhamento: '',
    })
    setEncerrarOpen(true)
  }

  const encerrar = async (event) => {
    event.preventDefault()
    if (fechado || ocupado || !assistencial) return

    if (!prontidaoEncerramento.podeEncerrar) {
      notify.error('Resolva as pendências clínicas exibidas antes de encerrar o atendimento.')
      return
    }

    const faltantesTiss = []
    if (['CONSULTA', 'SP_SADT'].includes(selecionado.tipo_guia_tiss) && !encerramentoForm.tissIndicadorAcidente) faltantesTiss.push('Indicação de acidente')
    if (selecionado.tipo_guia_tiss === 'CONSULTA' && !encerramentoForm.tissTipoConsulta) faltantesTiss.push('Tipo de consulta')
    if (selecionado.tipo_guia_tiss === 'SP_SADT' && !encerramentoForm.tissTipoAtendimento) faltantesTiss.push('Tipo de atendimento')
    if (!encerramentoForm.tissRegimeAtendimento) faltantesTiss.push('Regime de atendimento')
    if (!encerramentoForm.atendimentoRn) faltantesTiss.push('Atendimento a RN')
    if (faltantesTiss.length) {
      notify.error(`Complete os dados TISS antes de encerrar: ${faltantesTiss.join(' · ')}.`)
      return
    }

    setEncerrando(true)
    try {
      await atualizarDadosTissAtendimentoClinica({
        tenantId: tenantAtual.id,
        atendimentoId: selecionado.id,
        dados: {
          tissTipoAtendimento: encerramentoForm.tissTipoAtendimento || selecionado.tiss_tipo_atendimento || null,
          tissIndicadorAcidente: encerramentoForm.tissIndicadorAcidente || selecionado.tiss_indicador_acidente || null,
          tissTipoConsulta: encerramentoForm.tissTipoConsulta || selecionado.tiss_tipo_consulta || null,
          tissMotivoEncerramento: encerramentoForm.tissMotivoEncerramento || selecionado.tiss_motivo_encerramento || null,
          tissCoberturaEspecial: selecionado.tiss_cobertura_especial,
          tissRegimeAtendimento: encerramentoForm.tissRegimeAtendimento || selecionado.tiss_regime_atendimento || null,
          tissSaudeOcupacional: selecionado.tiss_saude_ocupacional,
          atendimentoRn: encerramentoForm.atendimentoRn || (selecionado.atendimento_rn ? 'S' : 'N'),
        },
      })

      // Sincroniza uma guia já existente com os dados TISS preenchidos no fechamento.
      await gerarGuiaRascunhoClinica({ tenantId: tenantAtual.id, atendimentoId: selecionado.id })

      const resultadoEncerramento = await encerrarAtendimentoAmbulatorialClinica({
        tenantId: tenantAtual.id,
        atendimentoId: selecionado.id,
        desfecho: encerramentoForm.desfecho,
        orientacoes: encerramentoForm.orientacoes,
        retornoEm: encerramentoForm.retornoEm || null,
        destinoEncaminhamento: encerramentoForm.destinoEncaminhamento || null,
      })
      setEncerrarOpen(false)
      setEncerramentoForm({
        desfecho: 'conclusao',
        tissMotivoEncerramento: '',
        tissTipoAtendimento: '',
        tissIndicadorAcidente: '',
        tissTipoConsulta: '',
        tissRegimeAtendimento: '',
        atendimentoRn: 'N',
        orientacoes: '',
        retornoEm: '',
        destinoEncaminhamento: '',
      })
      await carregar()
      await carregarAssistencial()
      const pendenciasFaturamento = Array.isArray(resultadoEncerramento?.pendencias_faturamento)
        ? resultadoEncerramento.pendencias_faturamento
        : []
      await clinicSuccess(
        'Atendimento encerrado!',
        pendenciasFaturamento.length
          ? `O episódio foi concluído e a guia foi criada com ${pendenciasFaturamento.length} pendência(s) para revisão no faturamento.`
          : 'O episódio ambulatorial foi concluído e a guia está pronta para o fluxo de faturamento.'
      )
    } catch (error) {
      notify.error(error.message || 'Falha ao encerrar atendimento.')
    } finally {
      setEncerrando(false)
    }
  }

  const salvarSinais = async (event) => {
    event.preventDefault()
    if (fechado || ocupado || !assistencial) return
    setSalvandoAssistencial(true)
    try {
      await registrarSinaisVitaisClinica({
        tenantId: tenantAtual.id,
        atendimentoId: selecionado.id,
        profissionalId: selecionado.profissional_id || null,
        sinais: vitalForm,
      })
      setVitalOpen(false)
      setVitalForm({
        pressaoSistolica: '', pressaoDiastolica: '', frequenciaCardiaca: '',
        frequenciaRespiratoria: '', temperatura: '', spo2: '', pesoKg: '',
        alturaCm: '', glicemiaMgDl: '', escalaDor: '', observacao: ''
      })
      await carregarAssistencial()
      notify.success('Sinais vitais registrados.')
    } catch (error) {
      notify.error(error.message || 'Falha ao registrar sinais vitais.')
    } finally {
      setSalvandoAssistencial(false)
    }
  }

  const salvarPrescricao = async (event) => {
    event.preventDefault()
    if (fechado || ocupado || !assistencial) return
    setSalvandoAssistencial(true)
    try {
      await criarPrescricaoClinica({
        tenantId: tenantAtual.id,
        atendimentoId: selecionado.id,
        profissionalId: selecionado.profissional_id || null,
        tipo: prescricaoForm.tipo,
        titulo: prescricaoForm.titulo,
        observacoes: prescricaoForm.observacoes,
        itens: prescricaoForm.descricao ? [{
          descricao: prescricaoForm.descricao,
          dose: prescricaoForm.dose,
          unidade: prescricaoForm.unidade,
          via: prescricaoForm.via,
          frequencia: prescricaoForm.frequencia,
          duracao: prescricaoForm.duracao,
          instrucoes: prescricaoForm.instrucoes,
        }] : [],
      })
      setPrescricaoOpen(false)
      setPrescricaoForm({
        tipo: 'medicamento', titulo: '', observacoes: '', descricao: '',
        dose: '', unidade: '', via: '', frequencia: '', duracao: '', instrucoes: ''
      })
      await carregarAssistencial()
      notify.success('Prescrição registrada.')
    } catch (error) {
      notify.error(error.message || 'Falha ao registrar prescrição.')
    } finally {
      setSalvandoAssistencial(false)
    }
  }

  const salvarExame = async (event) => {
    event.preventDefault()
    if (fechado || ocupado || !assistencial) return
    if (!exameForm.codigoTuss || !exameForm.descricao) {
      notify.error('Selecione o exame no catálogo TUSS 22 antes de solicitar.')
      return
    }
    setSalvandoAssistencial(true)
    try {
      await criarExameClinica({
        tenantId: tenantAtual.id,
        atendimentoId: selecionado.id,
        profissionalId: selecionado.profissional_id || null,
        codigoTuss: exameForm.codigoTuss,
        descricao: exameForm.descricao,
        justificativa: exameForm.justificativa,
      })
      setExameOpen(false)
      setExameForm({ codigoTuss: '', descricao: '', justificativa: '' })
      await carregarAssistencial()
      notify.success('Exame solicitado.')
    } catch (error) {
      notify.error(error.message || 'Falha ao solicitar exame.')
    } finally {
      setSalvandoAssistencial(false)
    }
  }

  const anexarArquivo = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || fechado || ocupado || !assistencial || !tenantAtual?.id) return

    setAnexoLoading(true)
    try {
      await uploadAnexoClinica({
        tenantId: tenantAtual.id,
        atendimentoId: selecionado.id,
        pacienteId: selecionado.paciente_id,
        file,
        categoria: 'atendimento',
      })
      await carregarAssistencial()
      notify.success('Anexo enviado para o armazenamento privado.')
    } catch (error) {
      notify.error(error.message || 'Falha ao enviar anexo.')
    } finally {
      setAnexoLoading(false)
    }
  }

  const abrirAnexo = async (anexo) => {
    if (!anexo?.storage_path) return
    try {
      const url = await criarUrlAssinadaAnexoClinica({ storagePath: anexo.storage_path })
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch (error) {
      notify.error(error.message || 'Falha ao abrir anexo.')
    }
  }

  const ultimoSinal = sinais[0] || null
  const temRegistroAssinado = prontidaoEncerramento.temRegistroAssinado
  const podeEncerrar = prontidaoEncerramento.podeEncerrar
  const bloqueiosEncerramento = useMemo(() => {
    const itens = []
    if (!prontidaoEncerramento.temRegistroAssinado) {
      itens.push({ id: 'registro', label: 'Assine uma anamnese ou evolução clínica', tab: evolucoes.length ? 'evolucoes' : 'anamnese' })
    }
    if (prontidaoEncerramento.prescricoesRascunho > 0) {
      itens.push({ id: 'prescricoes', label: `${prontidaoEncerramento.prescricoesRascunho} prescrição(ões) em rascunho`, tab: 'prescricoes' })
    }
    if (prontidaoEncerramento.documentosRascunho > 0) {
      itens.push({ id: 'documentos', label: `${prontidaoEncerramento.documentosRascunho} documento(s) clínico(s) em rascunho`, tab: 'documentos' })
    }
    return itens
  }, [prontidaoEncerramento, evolucoes.length])

  const latestByType = useMemo(() => {
    const map = new Map()
    for (const item of evolucoes) if (!map.has(item.tipo)) map.set(item.tipo, item)
    return map
  }, [evolucoes])

  const pendenciasAtendimento = useMemo(() => {
    if (!selecionado) return []
    const itens = [
      { id: 'profissional', label: 'Profissional responsável', ok: Boolean(selecionado.profissional_id) },
      { id: 'sinais', label: 'Sinais vitais registrados', ok: Boolean(ultimoSinal) },
      { id: 'evolucao', label: 'Evolução clínica registrada', ok: evolucoes.length > 0 },
      { id: 'acidente', label: 'Indicação de acidente TISS', ok: Boolean(selecionado.tiss_indicador_acidente) },
      { id: 'regime', label: 'Regime de atendimento TISS', ok: Boolean(selecionado.tiss_regime_atendimento) },
    ]
    if (selecionado.tipo_guia_tiss === 'CONSULTA') {
      itens.push({ id: 'consulta', label: 'Tipo de consulta TISS', ok: Boolean(selecionado.tiss_tipo_consulta) })
    }
    if (selecionado.tipo_guia_tiss === 'SP_SADT') {
      itens.push({ id: 'tipo', label: 'Tipo de atendimento TISS', ok: Boolean(selecionado.tiss_tipo_atendimento) })
    }
    return itens
  }, [selecionado, ultimoSinal, evolucoes])

  const progressoAtendimento = useMemo(() => {
    if (!pendenciasAtendimento.length) return 0
    return Math.round((pendenciasAtendimento.filter((item) => item.ok).length / pendenciasAtendimento.length) * 100)
  }, [pendenciasAtendimento])

  const resumoAssistido = useMemo(() => {
    if (!selecionado) return ''
    const partes = [
      'Paciente: ' + (selecionado.clinica_pacientes?.nome || 'Paciente'),
      'Atendimento: ' + (selecionado.numero_atendimento || selecionado.codigo_atendimento || '—'),
      'Profissional: ' + (selecionado.clinica_profissionais?.nome || '—'),
      'Especialidade: ' + (selecionado.clinica_profissionais?.especialidade || '—'),
      'Status: ' + String(selecionado.status || '—').replaceAll('_', ' '),
    ]
    if (ultimoSinal) {
      partes.push(
        'Últimos sinais: PA ' +
        (ultimoSinal.pressao_sistolica && ultimoSinal.pressao_diastolica ? ultimoSinal.pressao_sistolica + '/' + ultimoSinal.pressao_diastolica : '—') +
        ', FC ' + (ultimoSinal.frequencia_cardiaca ?? '—') +
        ', SpO₂ ' + (ultimoSinal.spo2 != null ? ultimoSinal.spo2 + '%' : '—') +
        ', Temp. ' + (ultimoSinal.temperatura != null ? ultimoSinal.temperatura + '°C' : '—')
      )
    }
    const ultimaEvolucao = evolucoes[0]
    if (ultimaEvolucao?.conteudo) partes.push('Último registro: ' + String(ultimaEvolucao.conteudo).slice(0, 500))
    partes.push('Prescrições: ' + prescricoes.length + ' · Exames: ' + exames.length + ' · Anexos: ' + anexos.length)
    return partes.join('\n')
  }, [selecionado, ultimoSinal, evolucoes, prescricoes.length, exames.length, anexos.length])

  const copiarResumoAssistido = async () => {
    if (!resumoAssistido) return
    try {
      await navigator.clipboard.writeText(resumoAssistido)
      notify.success('Resumo do episódio copiado.')
    } catch {
      notify.error('Não foi possível copiar o resumo automaticamente.')
    }
  }

  return (
    <ClinicPage className="md:p-4">
      <ClinicPageHeader
        title={isEspecialistaRestrito ? 'Meu atendimento' : 'Atendimentos'}
        description={isEspecialistaRestrito
          ? 'Sua fila assistencial, prontuário e ações clínicas em um workspace único.'
          : 'Acompanhe a fila assistencial, inicie episódios e conclua atendimentos com contexto TISS.'}
        icon={Stethoscope}
        eyebrow="Clínica › Atendimento"
        meta={<ClinicStatusBadge tone={isEspecialistaRestrito ? 'violet' : 'sky'}>{isEspecialistaRestrito ? 'Visão do especialista' : (unidadeAtual?.nome || 'Todas as unidades')}</ClinicStatusBadge>}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to="/clinica/fila-chamadas" className={clinicSecondaryButtonClass}>Fila e chamadas</Link>
            <Link to="/clinica/painel-chamadas" target="_blank" rel="noreferrer" className={clinicSecondaryButtonClass}>Painel de chamada</Link>
            <button type="button" onClick={abrirNovoAtendimento} className={clinicPrimaryButtonClass}>
              <Plus className="h-4 w-4" />Novo atendimento
            </button>
          </div>
        }
      />

      {pacienteQuery&&<div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs font-semibold text-blue-800">Atendimentos do paciente selecionado <Link to="/clinica/atendimentos" className={clinicSecondaryButtonClass}>Ver todos</Link></div>}
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ClinicMetricCard label="Na fila" value={baseFila.filter((item) => ['aberto','em_atendimento','aguardando_autorizacao'].includes(item.status)).length} hint="episódios que exigem ação" icon={Activity} tone="sky" />
        <ClinicMetricCard label="Em atendimento" value={baseFila.filter((item) => item.status === 'em_atendimento').length} hint="episódios iniciados" icon={PlayCircle} tone="emerald" />
        <ClinicMetricCard label="Aguardando autorização" value={baseFila.filter((item) => item.status === 'aguardando_autorizacao').length} hint="pendência regulatória" icon={ShieldCheck} tone="amber" />
        <ClinicMetricCard label="Prontos para faturar" value={baseFila.filter((item) => item.status === 'pronto_faturar').length} hint="episódios encerrados" icon={CheckCircle2} tone="violet" />
      </section>

      <div className="grid min-h-[calc(100vh-260px)] gap-4 xl:grid-cols-[300px_minmax(0,1fr)]">
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.05)] xl:sticky xl:top-[88px] xl:self-start">
          <div className="border-b border-slate-100 p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h1 className="text-[22px] font-extrabold text-slate-950">{isEspecialistaRestrito ? 'Minha fila' : 'Atendimentos'}</h1>
                <p className="mt-0.5 text-[10px] font-medium text-slate-400">
                  {isEspecialistaRestrito ? 'Somente seus pacientes e episódios.' : 'Fila assistencial da unidade selecionada.'}
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-500">{filtrados.length} item(ns)</span>
            </div>
            {isEspecialistaRestrito && (
              <div className="mt-3 rounded-xl border border-indigo-100 bg-gradient-to-r from-indigo-50 to-sky-50 p-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-indigo-600 shadow-sm">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-900">{profissionalLogado?.nome}</p>
                    <p className="truncate text-[10px] text-slate-500">{profissionalLogado?.especialidade || 'Especialista'} · acesso restrito ao próprio atendimento</p>
                  </div>
                </div>
              </div>
            )}
            <label className="mt-3 flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3">
              <Search className="h-4 w-4 text-slate-400" />
              <input value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar atendimentos" placeholder="Paciente, prontuário, convênio..." className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-slate-400" />
            </label>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {[
                ['todos', 'Todos', baseFila.length],
                ['andamento', 'Em aberto', baseFila.filter((a) => ['aberto','em_atendimento','aguardando_autorizacao'].includes(a.status)).length],
                ['finalizados', 'Finalizados', baseFila.filter((a) => ['encerrado','pronto_faturar'].includes(a.status)).length],
              ].map(([value,label,count]) => (
                <button key={value} type="button" onClick={() => setFiltro(value)} className={`rounded-lg border px-2 py-2 text-[10px] font-semibold ${filtro === value ? 'border-blue-200 bg-blue-50 text-[#0757f2]' : 'border-slate-200 bg-white text-slate-500'}`}>
                  {label} {count ? <span className="ml-1 rounded-full bg-current/10 px-1.5 py-0.5">{count}</span> : null}
                </button>
              ))}
            </div>
            <div className="mt-3 grid gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
              <div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold text-slate-700">Filtros da fila</span><button type="button" onClick={() => { atualizarFila({ data: '', profissional: '', ordem: 'status', filtro: 'todos' }); setBusca('') }} className="text-xs font-semibold text-[#0757f2]">Limpar</button></div>
              <label className="text-xs text-slate-600">Data de entrada<input type="date" value={dataFila} onChange={e => setDataFila(e.target.value)} className={clinicFieldClass + ' mt-1 w-full'} /></label>
              {!isEspecialistaRestrito && <label className="text-xs text-slate-600">Profissional<select value={profissionalFila} onChange={e => setProfissionalFila(e.target.value)} className={clinicFieldClass + ' mt-1 w-full'}><option value="">Todos os profissionais</option>{profissionaisFila.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>}
              <label className="text-xs text-slate-600">Ordenação<select className={clinicFieldClass + ' mt-1 w-full'} value={ordemFila} onChange={e => atualizarFila({ ordem: e.target.value })}><option value="status">Status e entrada recente</option><option value="horario">Horário de entrada</option></select></label>
              <div className="flex flex-wrap gap-2"><button type="button" onClick={() => setDataFila(dataLocalFila(new Date()))} className={clinicSecondaryButtonClass}>Hoje</button>{hasFeature('clinica_agenda') && <Link to={'/clinica/agenda?data=' + encodeURIComponent(dataFila || dataLocalFila(new Date())) + (pacienteQuery ? '&paciente=' + encodeURIComponent(pacienteQuery) : '')} className={clinicSecondaryButtonClass}>Ver agenda</Link>}</div>
              <p className="text-xs text-slate-500">{unidadeAtual?.nome || 'Todas as unidades'} · {dataFila ? 'Data selecionada' : 'Todas as datas'}</p>
            </div>
          </div>

          {loading ? <ClinicLoading label="Carregando atendimentos..." /> : filtrados.length ? (
            <div className="max-h-[55vh] overflow-y-auto p-2">
              {filtrados.map((a) => {
                const active = a.id === selecionadoId
                return (
                  <button key={a.id} type="button" onClick={() => selecionarEpisodio(a.id)} disabled={ocupado} aria-pressed={active} className={`mb-1.5 flex w-full gap-3 rounded-lg border p-3 text-left transition ${active ? 'border-blue-200 bg-blue-50/70 ring-1 ring-blue-100' : 'border-transparent hover:bg-slate-50'}`}>
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[11px] font-extrabold ${active ? 'bg-blue-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600'}`}>
                      {patientInitials(a.clinica_pacientes?.nome)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 flex-1 truncate text-xs font-bold text-slate-900">{a.clinica_pacientes?.nome || 'Paciente'}</p>
                        <ClinicStatusBadge tone={statusTone[a.status] || 'slate'}>{statusLabel[a.status] || a.status}</ClinicStatusBadge>
                      </div>
                      <p className="mt-1 truncate text-[10px] font-semibold text-[#0757f2]">#{a.numero_atendimento || a.codigo_atendimento}</p>
                      <p className="mt-1 truncate text-[11px] text-slate-600">{new Date(a.data_entrada).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})} · {a.tipo_atendimento}</p>
                       <p className="mt-1 truncate text-xs text-slate-500">{a.convenios?.nome || 'Sem convênio'} · Pront. {a.clinica_pacientes?.numero_prontuario || '—'}</p>
                      {!isEspecialistaRestrito && <p className="mt-0.5 truncate text-[10px] text-slate-400">{a.clinica_profissionais?.nome || 'Sem profissional'}</p>}
                    </div>
                  </button>
                )
              })}
            </div>
          ) : <ClinicEmptyState title="Nenhum atendimento encontrado" description="Ajuste os filtros ou abra um novo atendimento." icon={Stethoscope} />}
        </section>

        <main className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <div className="text-xs text-slate-500">Atendimentos <span className="px-2 text-slate-300">›</span> <strong className="text-slate-700">{selecionado ? `#${selecionado.numero_atendimento || selecionado.codigo_atendimento}` : 'Selecione um atendimento'}</strong></div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              {selecionado?.status === 'aberto' && (
                <button type="button" onClick={() => void mudarStatusAtendimento('em_atendimento')} className="inline-flex h-10 items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100">
                  <PlayCircle className="h-4 w-4" />Iniciar atendimento
                </button>
              )}
              <div className="relative">
                <button type="button" disabled={!selecionado} onClick={() => setAcoesOpen((value) => !value)} className={clinicSecondaryButtonClass}>Mais ações <ChevronDown className="h-4 w-4" /></button>
                {acoesOpen && selecionado && (
                  <div className="absolute right-0 top-11 z-40 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                    <button type="button" disabled={gerando === selecionado.id} onClick={() => { setAcoesOpen(false); void gerarGuia() }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 transition hover:bg-blue-50 disabled:opacity-50"><FilePlus2 className="h-4 w-4 text-[#0757f2]" />Gerar/atualizar guia TISS</button>
                    <button type="button" onClick={() => { setTab('anexos'); setAcoesOpen(false) }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 transition hover:bg-blue-50"><Paperclip className="h-4 w-4 text-[#0757f2]" />Abrir anexos</button>
                    <button type="button" onClick={() => { setTab('historico'); setAcoesOpen(false) }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 transition hover:bg-blue-50"><Activity className="h-4 w-4 text-[#0757f2]" />Histórico completo</button>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={abrirEncerramento}
                disabled={fechado || ocupado || !assistencial}
                className={clinicPrimaryButtonClass}
              >
                Encerrar atendimento <ChevronDown className="h-4 w-4" />
              </button>

            </div>
          </div>

          {!selecionado ? (
            <section className="rounded-xl border border-slate-200 bg-white"><ClinicEmptyState title={atendimentoQuery && !loading ? "Episódio indisponível" : "Selecione um atendimento"} description={atendimentoQuery && !loading ? "O episódio solicitado não está disponível nesta unidade ou no seu perfil de acesso. Selecione um atendimento disponível na fila." : "O workspace clínico aparecerá aqui."} icon={Activity} /></section>
          ) : (
            <>
              <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.05)]">
                <div className="grid gap-4 border-b border-slate-100 p-4 xl:grid-cols-[1.1fr_1fr]">
                  <div className="flex items-center gap-4">
                    <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-lg font-extrabold text-white shadow-lg shadow-blue-200/60 ring-4 ring-white">
                      {patientInitials(selecionado.clinica_pacientes?.nome)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-xl font-extrabold text-slate-950">{selecionado.clinica_pacientes?.nome || 'Paciente'}</h2>
                        <ClinicStatusBadge tone="emerald">Paciente ativo</ClinicStatusBadge>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">Prontuário: {selecionado.clinica_pacientes?.numero_prontuario || '—'} · Convênio: {selecionado.convenios?.nome || '—'}</p>
                      <div className="mt-2 flex flex-wrap gap-2"><ClinicPatientLinks pacienteId={selecionado.paciente_id} exclude={['atendimentos','prontuario']} compact/>{hasFeature('clinica_prontuario') && <Link to={'/clinica/prontuario?paciente=' + encodeURIComponent(selecionado.paciente_id) + '&atendimento=' + encodeURIComponent(selecionado.id)} className={clinicSecondaryButtonClass}><FileText className="h-4 w-4"/>Abrir prontuário</Link>}</div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-sm font-bold text-slate-900">Atendimento / Guia #{selecionado.numero_atendimento || selecionado.codigo_atendimento}</p>
                      <ClinicStatusBadge tone={statusTone[selecionado.status] || 'slate'}>{selecionado.status}</ClinicStatusBadge>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-[10px] sm:grid-cols-4">
                      <div><p className="text-slate-400">Profissional</p><p className="mt-1 truncate font-semibold text-slate-800">{selecionado.clinica_profissionais?.nome || '—'}</p></div>
                      <div><p className="text-slate-400">CBO</p><p className="mt-1 font-semibold text-slate-800">{selecionado.clinica_profissionais?.cbo || '—'}</p></div>
                      <div><p className="text-slate-400">Convênio</p><p className="mt-1 truncate font-semibold text-slate-800">{selecionado.convenios?.nome || '—'}</p></div>
                      <div><p className="text-slate-400">Início</p><p className="mt-1 font-semibold text-slate-800">{new Date(selecionado.data_entrada).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</p></div>
                    </div>
                  </div>
                </div>

                <div className="border-b border-slate-100 px-4 py-3">
                  {!assistencial ? <ClinicFormHint tone={assistencialErro ? 'warning' : 'info'}>{assistencialErro ? 'Não foi possível carregar os registros clínicos. ' : 'Carregando registros e alertas do paciente... '}{assistencialErro && <button type="button" onClick={() => void carregarAssistencial()} className="font-bold underline">Tentar novamente</button>}</ClinicFormHint> : alertas.length ? <div className="rounded-xl border border-rose-200 bg-rose-50 p-3"><p className="mb-2 text-xs font-bold text-rose-800">Alertas longitudinais ativos · {alertas.length}</p><div className="flex flex-wrap gap-2">{alertas.map(a => <ClinicStatusBadge key={a.id} tone={['alta','critica'].includes(a.severidade) || a.tipo === 'alergia' ? 'rose' : 'amber'}>{a.tipo?.replaceAll('_',' ')}: {a.descricao}</ClinicStatusBadge>)}</div></div> : <p className="text-xs text-slate-500">Nenhum alerta ativo registrado para este paciente.</p>}
                  {fechado && <p className="mt-2 text-xs font-semibold text-slate-600">Episódio finalizado ou cancelado · consulta dos registros.</p>}
                </div>
                <div className="border-b border-slate-100 bg-white px-4 py-3">
                  <div className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-5">
                    <button type="button" disabled={fechado || ocupado || !assistencial} onClick={() => setVitalOpen(true)} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-left transition hover:border-rose-200 hover:bg-rose-50">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-100 text-rose-600"><HeartPulse className="h-4 w-4" /></span>
                      <span><span className="block text-[11px] font-bold text-slate-800">Sinais vitais</span><span className="text-[9px] text-slate-400">Registrar aferição</span></span>
                    </button>
                    <button type="button" onClick={() => setTab('evolucoes')} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-left transition hover:border-blue-200 hover:bg-blue-50"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-blue-600"><FileText className="h-4 w-4"/></span><span><span className="block text-[11px] font-bold text-slate-800">Evoluções</span><span className="text-[9px] text-slate-400">SOAP e registros</span></span></button>
                    <button type="button" onClick={() => setTab('anamnese')} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-left transition hover:border-blue-200 hover:bg-blue-50">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-blue-600"><FileText className="h-4 w-4" /></span>
                      <span><span className="block text-[11px] font-bold text-slate-800">Anamnese</span><span className="text-[9px] text-slate-400">Registrar no episódio atual</span></span>
                    </button>
                    <button type="button" disabled={fechado || ocupado || !assistencial} onClick={() => setPrescricaoOpen(true)} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-left transition hover:border-violet-200 hover:bg-violet-50">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-100 text-violet-600"><ClipboardCheck className="h-4 w-4" /></span>
                      <span><span className="block text-[11px] font-bold text-slate-800">Prescrever</span><span className="text-[9px] text-slate-400">Medicamentos e condutas</span></span>
                    </button>
                    <button type="button" disabled={fechado || ocupado || !assistencial} onClick={() => setExameOpen(true)} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-left transition hover:border-cyan-200 hover:bg-cyan-50">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-100 text-cyan-700"><Stethoscope className="h-4 w-4" /></span>
                      <span><span className="block text-[11px] font-bold text-slate-800">Solicitar exame</span><span className="text-[9px] text-slate-400">Catálogo TUSS 22</span></span>
                    </button>
                    <button type="button" disabled={fechado || ocupado || !assistencial} onClick={() => anexoInputRef.current?.click()} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-left transition hover:border-amber-200 hover:bg-amber-50 disabled:opacity-50">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-100 text-amber-700"><Paperclip className="h-4 w-4" /></span>
                      <span><span className="block text-[11px] font-bold text-slate-800">Anexar</span><span className="text-[9px] text-slate-400">Documentos e imagens</span></span>
                    </button>
                  </div>
                </div>

                <div className="border-b border-slate-100 bg-slate-50/40 px-4 py-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-slate-600">Dados do Atendimento</p>
                      <p className="mt-0.5 text-[10px] text-slate-400">Contexto regulatório TISS do episódio.</p>
                    </div>
                    <ClinicStatusBadge tone="violet">TISS</ClinicStatusBadge>
                  </div>
                  <div className="grid gap-x-4 gap-y-2 text-[10px] sm:grid-cols-2 lg:grid-cols-4">
                    <div><p className="text-slate-400">Tipo operacional / cobrança</p><p className="mt-0.5 font-semibold capitalize text-slate-700">{selecionado.tipo_cobranca?.replaceAll('_',' ') || '—'}</p></div>
                    <div><p className="text-slate-400">Tipo de atendimento TISS</p><p className="mt-0.5 font-semibold text-slate-700">{tissLabel(TISS_TIPO_ATENDIMENTO, selecionado.tiss_tipo_atendimento)}</p></div>
                    <div><p className="text-slate-400">Indicação de acidente</p><p className="mt-0.5 font-semibold text-slate-700">{tissLabel(TISS_INDICADOR_ACIDENTE, selecionado.tiss_indicador_acidente)}</p></div>
                    <div><p className="text-slate-400">Tipo de consulta</p><p className="mt-0.5 font-semibold text-slate-700">{tissLabel(TISS_TIPO_CONSULTA, selecionado.tiss_tipo_consulta)}</p></div>
                    <div><p className="text-slate-400">Regime</p><p className="mt-0.5 font-semibold text-slate-700">{tissLabel(TISS_REGIME_ATENDIMENTO, selecionado.tiss_regime_atendimento)}</p></div>
                    <div><p className="text-slate-400">Cobertura especial</p><p className="mt-0.5 font-semibold text-slate-700">{tissLabel(TISS_COBERTURA_ESPECIAL, selecionado.tiss_cobertura_especial)}</p></div>
                    <div><p className="text-slate-400">Saúde ocupacional</p><p className="mt-0.5 font-semibold text-slate-700">{tissLabel(TISS_SAUDE_OCUPACIONAL, selecionado.tiss_saude_ocupacional)}</p></div>
                    <div><p className="text-slate-400">Atendimento a RN</p><p className="mt-0.5 font-semibold text-slate-700">{tissLabel(TISS_ATENDIMENTO_RN, selecionado.atendimento_rn ? 'S' : 'N')}</p></div>
                    <div><p className="text-slate-400">Motivo de encerramento</p><p className="mt-0.5 font-semibold text-slate-700">{tissLabel(TISS_MOTIVO_ENCERRAMENTO, selecionado.tiss_motivo_encerramento)}</p></div>
                  </div>
                </div>

                <div className="px-3 pt-3">
                  <ClinicTabs
                    value={tab}
                    onChange={setTab}
                    items={[
                      { value:'episodio', label:'Resumo do episódio' },
                      { value:'triagem', label:'Triagem' },
                      { value:'anamnese', label:'Anamnese' },
                      { value:'evolucoes', label:'Evoluções', count:evolucoes.length },
                      { value:'procedimentos', label:'Procedimentos' },
                      { value:'avaliacoes', label:'Avaliações' },
                      ...(hasFeature('clinica_prontuario')?[{value:'pic_execucoes',label:'Execução PIC'},{value:'pic_performance',label:'Performance PIC'}]:[]),
                      { value:'sinais', label:'Sinais vitais' },
                      { value:'prescricoes', label:'Prescrições e exames' },
                      { value:'laudos', label:'Laudos' },
                      { value:'documentos', label:'Documentos' },
                      { value:'anexos', label:'Anexos' },
                      { value:'guias', label:'Guias TISS' },
                      { value:'historico', label:'Histórico' },
                    ]}
                  />
                </div>

                <div className="grid gap-3 p-3 2xl:grid-cols-[minmax(0,1fr)_270px]">
                  <section className="min-w-0">
                    {['episodio','historico'].includes(tab) && (
                      <>
                        <div className="mb-3 flex items-center justify-between">
                          <div>
                            <h3 className="text-sm font-bold text-slate-900">{tab === 'historico' ? 'Histórico completo' : 'Linha do tempo clínica'}</h3>
                            <p className="mt-0.5 text-[10px] text-slate-500">Abertura do episódio e registros clínicos em ordem cronológica.</p>
                          </div>
                          <span className="rounded-lg border border-slate-200 px-2 py-1 text-[10px] text-slate-500">{evolucoes.length + 1} registro(s)</span>
                        </div>
                        <div className="relative space-y-2 pl-10 before:absolute before:left-[28px] before:top-2 before:h-[calc(100%-16px)] before:w-px before:bg-slate-200 sm:pl-16 sm:before:left-[52px]">
                          <div className="relative rounded-xl border border-blue-100 bg-blue-50/60 p-3">
                            <span className="absolute -left-[18px] top-5 hidden h-3 w-3 sm:block rounded-full bg-[#0757f2] ring-4 ring-white" />
                            <span className="absolute -left-10 top-4 text-[9px] font-bold text-slate-600 sm:-left-16 sm:text-[10px]">{new Date(selecionado.data_entrada).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</span>
                            <p className="text-xs font-bold text-slate-900">Abertura de atendimento</p>
                            <p className="mt-1 text-[10px] text-slate-500">{selecionado.clinica_profissionais?.nome || 'Equipe clínica'}</p>
                          </div>
                          {evolucoes.map((e) => (
                            <div key={e.id} className="relative rounded-xl border border-slate-200 bg-white p-3">
                              <span className="absolute -left-[18px] top-5 hidden h-3 w-3 sm:block rounded-full bg-emerald-500 ring-4 ring-white" />
                              <span className="absolute -left-10 top-4 text-[9px] font-bold text-slate-600 sm:-left-16 sm:text-[10px]">{new Date(e.created_at).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</span>
                              <div className="flex items-start justify-between gap-2"><p className="text-xs font-bold capitalize text-slate-900">{e.tipo?.replaceAll('_',' ') || 'Evolução clínica'}</p><span className="text-[10px] text-slate-400">{e.clinica_profissionais?.nome || 'Equipe clínica'}</span></div>
                              <p className={`mt-1 text-[11px] leading-5 text-slate-600 ${tab === 'historico' ? 'whitespace-pre-wrap' : 'line-clamp-3'}`}>{e.conteudo}</p>
                            </div>
                          ))}
                          {!evolucoes.length && <div className="relative rounded-xl border border-dashed border-slate-200 bg-white p-4 text-center text-[11px] text-slate-500">Nenhuma evolução registrada neste atendimento.</div>}
                        </div>
                      </>
                    )}


                    {tab === 'evolucoes' && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-bold text-slate-900">Evoluções do episódio</h3><p className="text-xs text-slate-500">Registro SOAP, revisão e assinatura.</p></div>{podeRegistrarEvolucao && <button type="button" disabled={ocupado} onClick={() => abrirEvolucao()} className={clinicPrimaryButtonClass}><Plus className="h-4 w-4"/>Nova evolução</button>}</div>
                        {!podeRegistrarEvolucao && !fechado && <ClinicFormHint>Registro disponível ao profissional responsável autenticado, com acesso ao módulo de prontuário.</ClinicFormHint>}
                        {evolucoes.length ? evolucoes.map(item => <article key={item.id} className="rounded-xl border border-slate-200 p-4">
                          <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-semibold text-slate-900">{item.titulo || item.tipo || 'Evolução clínica'}</p><p className="text-xs text-slate-500">{item.clinica_profissionais?.nome || 'Equipe clínica'} · {new Date(item.created_at).toLocaleString('pt-BR')}</p></div><ClinicStatusBadge tone={item.assinado_em ? 'emerald' : 'amber'}>{item.assinado_em ? 'Assinado' : 'Não assinado'}</ClinicStatusBadge></div>
                          <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{item.conteudo || 'Sem conteúdo registrado'}</p>
                          {podeAssinarRegistro && !item.assinado_em && item.profissional_id === profissionalLogado?.id && <div className="mt-3 flex flex-wrap gap-2">{podeRegistrarEvolucao && item.tipo === 'evolucao' && [item.subjetivo,item.objetivo,item.avaliacao,item.plano].some(Boolean) && <button type="button" disabled={ocupado} onClick={() => abrirEvolucao(item)} className={clinicSecondaryButtonClass}>Editar SOAP</button>}<button type="button" disabled={ocupado} onClick={() => void assinarRegistro('evolucao', item)} className={clinicPrimaryButtonClass}>Assinar registro</button></div>}
                        </article>) : <ClinicEmptyState title="Sem evoluções" description="Os registros clínicos do episódio aparecerão aqui." icon={FileText}/>}
                      </div>
                    )}

                    {['triagem','anamnese','procedimentos','avaliacoes','laudos','documentos'].includes(tab) && assistencial && (
                      <ProntuarioComplementarClinica
                        key={tenantAtual.id + ':' + selecionado.id}
                        tab={tab}
                        tenantId={tenantAtual.id}
                        atendimento={selecionado}
                        fechado={fechado}
                        sinaisVitais={sinais}
                        exames={exames}
                        prescricoes={prescricoes}
                        alertas={alertas}
                        encerramento={assistencial?.encerramento || null}
                        onChanged={() => { void carregarAssistencial(); void carregar() }}
                        onEncerrar={abrirEncerramento}
                      />
                    )}

                    {hasFeature('clinica_prontuario')&&['pic_execucoes','pic_performance'].includes(tab)&&<ClinicPatientPIC key={tenantAtual.id+':'+selecionado.id+':'+tab} tab={tab==='pic_execucoes'?'execucoes':'performance'} tenantId={tenantAtual.id} pacienteId={selecionado.paciente_id} unidadeId={selecionado.unidade_id} atendimentoId={tab==='pic_execucoes'?selecionado.id:null}/>}
                    {tab === 'sinais' && (
                      <div>
                        <div className="mb-3 flex items-center justify-between gap-3"><div><h3 className="text-sm font-bold text-slate-900">Sinais vitais</h3><p className="mt-0.5 text-[10px] text-slate-500">Aferições seriadas do episódio ambulatorial.</p></div><button type="button" disabled={fechado || ocupado || !assistencial} onClick={() => setVitalOpen(true)} className={clinicPrimaryButtonClass}><Plus className="h-4 w-4"/>Registrar</button></div>
                        <ClinicDataTable
                          data={sinais}
                          emptyTitle="Sem sinais vitais"
                          emptyDescription="Registre a primeira aferição deste atendimento."
                          emptyIcon={HeartPulse}
                          minWidth="760px"
                          pageSize={10}
                          initialSort={{ key:'aferido_em', direction:'desc' }}
                          columns={[
                            { key:'aferido_em', header:'Data', cell:(item)=>new Date(item.aferido_em).toLocaleString('pt-BR') },
                            { key:'pa', header:'PA', sortValue:(item)=>item.pressao_sistolica||0, cell:(item)=>item.pressao_sistolica&&item.pressao_diastolica?`${item.pressao_sistolica}/${item.pressao_diastolica}`:'—' },
                            { key:'frequencia_cardiaca', header:'FC', cell:(item)=>item.frequencia_cardiaca||'—' },
                            { key:'frequencia_respiratoria', header:'FR', cell:(item)=>item.frequencia_respiratoria||'—' },
                            { key:'spo2', header:'SpO₂', cell:(item)=>item.spo2?`${item.spo2}%`:'—' },
                            { key:'temperatura', header:'Temp.', cell:(item)=>item.temperatura?`${item.temperatura}°C`:'—' },
                            { key:'escala_dor', header:'Dor', cell:(item)=>item.escala_dor ?? '—' },
                          ]}
                        />
                      </div>
                    )}

                    {tab === 'prescricoes' && (
                      <div className="grid gap-3 lg:grid-cols-2">
                        <div className="rounded-xl border border-slate-200 p-3">
                          <div className="mb-3 flex items-center justify-between"><div><h3 className="text-sm font-bold text-slate-900">Prescrições</h3><p className="text-[10px] text-slate-500">{prescricoes.length} registro(s)</p></div><button type="button" disabled={fechado || ocupado || !assistencial} onClick={() => setPrescricaoOpen(true)} className="text-[10px] font-semibold text-[#0757f2]">Nova</button></div>
                          {prescricoes.length ? <div className="space-y-2">{prescricoes.map(p => <article key={p.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3"><div className="flex flex-wrap justify-between gap-2"><p className="text-xs font-bold text-slate-900">{p.titulo || p.tipo}</p><ClinicStatusBadge tone={p.assinado_em ? 'emerald' : 'amber'}>{p.assinado_em ? 'Assinada' : p.status || 'Sem assinatura'}</ClinicStatusBadge></div><p className="mt-1 text-xs text-slate-500">{new Date(p.prescrita_em).toLocaleString('pt-BR')}</p>{(p.clinica_prescricao_itens || []).map(item => <div key={item.id} className="mt-2 rounded-md bg-white p-2"><p className="text-xs font-semibold text-slate-800">{item.descricao}</p><p className="text-xs text-slate-500">{[item.dose,item.unidade,item.via,item.frequencia,item.duracao].filter(Boolean).join(' · ')}</p>{item.instrucoes && <p className="text-xs text-slate-600">{item.instrucoes}</p>}</div>)}{p.observacoes && <p className="mt-2 whitespace-pre-wrap text-xs text-slate-600">{p.observacoes}</p>}{podeAssinarRegistro && p.status === 'rascunho' && !p.assinado_em && p.profissional_id === profissionalLogado?.id && <button type="button" disabled={ocupado} onClick={() => void assinarRegistro('prescricao',p)} className={clinicSecondaryButtonClass + ' mt-2'}>Assinar prescrição</button>}</article>)}</div> : <p className="py-6 text-center text-xs text-slate-400">Nenhuma prescrição.</p>}
                        </div>
                        <div className="rounded-xl border border-slate-200 p-3">
                          <div className="mb-3 flex items-center justify-between"><div><h3 className="text-sm font-bold text-slate-900">Exames</h3><p className="text-[10px] text-slate-500">{exames.length} solicitação(ões)</p></div><button type="button" disabled={fechado || ocupado || !assistencial} onClick={() => setExameOpen(true)} className="text-[10px] font-semibold text-[#0757f2]">Solicitar</button></div>
                          {exames.length ? <div className="space-y-2">{exames.map((e)=><div key={e.id} className="rounded-lg bg-slate-50 p-3"><div className="flex items-start justify-between gap-2"><p className="text-xs font-bold text-slate-900">{e.descricao}</p><ClinicStatusBadge tone={e.status==='laudado'||e.status==='realizado'?'emerald':'sky'}>{e.status}</ClinicStatusBadge></div><p className="mt-1 text-[10px] text-slate-500">{e.codigo_tuss ? `TUSS ${e.codigo_tuss} · ` : ''}{new Date(e.solicitado_em).toLocaleDateString('pt-BR')}</p></div>)}</div> : <p className="py-6 text-center text-[10px] text-slate-400">Nenhum exame solicitado.</p>}
                        </div>
                      </div>
                    )}

                    {tab === 'anexos' && (
                      <div>
                        <div className="mb-3 flex items-center justify-between gap-3"><div><h3 className="text-sm font-bold text-slate-900">Anexos privados</h3><p className="mt-0.5 text-[10px] text-slate-500">{anexos.length} arquivo(s) vinculados ao atendimento.</p></div><button type="button" disabled={fechado || ocupado || !assistencial} onClick={() => anexoInputRef.current?.click()} className={clinicPrimaryButtonClass}>{anexoLoading?<Loader2 className="h-4 w-4 animate-spin"/>:<Upload className="h-4 w-4"/>}Anexar</button></div>
                        {anexos.length ? <div className="space-y-2">{anexos.map((anexo)=><button key={anexo.id} type="button" onClick={() => abrirAnexo(anexo)} className="group flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition hover:border-blue-200 hover:bg-blue-50"><Paperclip className="h-4 w-4 text-slate-400"/><div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold text-slate-800">{anexo.nome_arquivo}</p><p className="mt-1 text-[10px] text-slate-500">{anexo.categoria || 'documento'}{anexo.tamanho_bytes?` · ${(Number(anexo.tamanho_bytes)/1024).toFixed(1)} KB`:''}</p></div><ExternalLink className="h-4 w-4 text-slate-300 group-hover:text-blue-600"/></button>)}</div> : <ClinicEmptyState title="Nenhum anexo" description="Envie documentos, imagens ou arquivos do atendimento." icon={Paperclip}/>}
                      </div>
                    )}

                    {tab === 'guias' && (
                      <div className="rounded-xl border border-violet-100 bg-violet-50/50 p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div><p className="text-sm font-bold text-slate-900">Guia TISS do atendimento</p><p className="mt-1 text-[11px] text-slate-500">{selecionado.tipo_guia_tiss} · {selecionado.carater_atendimento}</p></div>
                          <button type="button" onClick={gerarGuia} disabled={gerando === selecionado.id} className={clinicPrimaryButtonClass}>{gerando === selecionado.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <FilePlus2 className="h-4 w-4" />}Gerar/atualizar guia</button>
                        </div>
                      </div>
                    )}
                  </section>

                  <aside className="space-y-3">
                    <div className="rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-sky-50 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700">
                            <Sparkles className="h-4 w-4" />
                          </span>
                          <div>
                            <p className="text-sm font-bold text-slate-900">Pendências do atendimento</p>
                            <p className="text-[9px] text-slate-400">Resumo local · sem envio externo</p>
                          </div>
                        </div>
                        <span className="rounded-full bg-white px-2 py-1 text-[10px] font-extrabold text-indigo-700 shadow-sm">{assistencial ? progressoAtendimento + '%' : '—'}</span>
                      </div>
                      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-indigo-100">
                        <div className="h-full rounded-full bg-indigo-500 transition-all" style={{ width: progressoAtendimento + '%' }} />
                      </div>
                      <div className="mt-3 space-y-1.5">
                        {assistencial && bloqueiosEncerramento.map(item => <button key={item.id} type="button" onClick={() => setTab(item.tab)} className="w-full rounded-lg border border-amber-200 bg-amber-50 px-2 py-2 text-left text-xs font-semibold text-amber-900">{item.label} ›</button>)}
                        {pendenciasAtendimento.map((item) => (
                          <div key={item.id} className="flex items-center gap-2 text-[10px]">
                            {item.ok
                              ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                              : <ListChecks className="h-3.5 w-3.5 shrink-0 text-amber-500" />}
                            <span className={item.ok ? 'text-slate-500' : 'font-semibold text-slate-700'}>{item.label}</span>
                          </div>
                        ))}
                      </div>
                      <button type="button" disabled={!assistencial} onClick={copiarResumoAssistido} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-indigo-200 bg-white px-3 py-2 text-[10px] font-bold text-indigo-700 transition hover:bg-indigo-50">
                        <ClipboardCheck className="h-3.5 w-3.5" />Copiar resumo do episódio
                      </button>
                    </div>

                    <div className="rounded-xl border border-slate-200 p-3">
                      <div className="mb-3 flex items-center justify-between">
                        <div>
                          <p className="text-sm font-bold text-slate-900">Sinais vitais</p>
                          <p className="text-[10px] text-slate-400">{ultimoSinal ? new Date(ultimoSinal.aferido_em).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}) : 'Sem aferição'}</p>
                        </div>
                        <button type="button" disabled={fechado || ocupado || !assistencial} onClick={() => setVitalOpen(true)} className="inline-flex items-center gap-1 rounded-lg border border-blue-200 px-2 py-1.5 text-[10px] font-semibold text-[#0757f2]"><Plus className="h-3 w-3" />Registrar</button>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          ['PA', ultimoSinal?.pressao_sistolica && ultimoSinal?.pressao_diastolica ? `${ultimoSinal.pressao_sistolica}/${ultimoSinal.pressao_diastolica}` : '—'],
                          ['FC', ultimoSinal?.frequencia_cardiaca ?? '—'],
                          ['FR', ultimoSinal?.frequencia_respiratoria ?? '—'],
                          ['Temp.', ultimoSinal?.temperatura ? `${ultimoSinal.temperatura}°` : '—'],
                          ['SpO₂', ultimoSinal?.spo2 ? `${ultimoSinal.spo2}%` : '—'],
                        ].map(([label,value]) => (
                          <div key={label} className="rounded-lg bg-slate-50 p-2 text-center">
                            <p className="text-[9px] text-slate-400">{label}</p>
                            <p className="mt-1 text-xs font-bold text-slate-800">{value}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 p-3">
                      <div className="mb-2 flex items-center justify-between"><p className="text-sm font-bold text-slate-900">Conduta</p><Link to={'/clinica/prontuario?paciente=' + encodeURIComponent(selecionado.paciente_id) + '&atendimento=' + encodeURIComponent(selecionado.id)} className="text-[10px] font-semibold text-[#0757f2]">Consultar</Link></div>
                      <p className="text-[11px] leading-5 text-slate-600">{latestByType.get('conduta')?.conteudo || 'Nenhuma conduta registrada.'}</p>
                    </div>

                    <div className="rounded-xl border border-slate-200 p-3">
                      <input ref={anexoInputRef} type="file" className="hidden" onChange={anexarArquivo} />
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <div><p className="text-sm font-bold text-slate-900">Anexos</p><p className="text-[10px] text-slate-400">{anexos.length} arquivo(s) · armazenamento privado</p></div>
                        <button type="button" disabled={fechado || ocupado || !assistencial} onClick={() => anexoInputRef.current?.click()} className="inline-flex items-center gap-1 rounded-lg border border-blue-200 px-2 py-1.5 text-[10px] font-semibold text-[#0757f2] transition hover:bg-blue-50 disabled:opacity-50">
                          {anexoLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}{anexoLoading ? 'Enviando...' : 'Anexar'}
                        </button>
                      </div>
                      {anexos.length ? (
                        <div className="space-y-2">
                          {anexos.slice(0,5).map((anexo) => (
                            <button key={anexo.id} type="button" onClick={() => abrirAnexo(anexo)} className="group flex w-full items-center gap-2 rounded-lg bg-slate-50 p-2 text-left transition hover:bg-blue-50">
                              <Paperclip className="h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover:text-blue-600" />
                              <div className="min-w-0 flex-1"><p className="truncate text-[10px] font-semibold text-slate-700">{anexo.nome_arquivo}</p><p className="text-[9px] text-slate-400">{anexo.categoria || 'documento'}{anexo.tamanho_bytes ? ` · ${(Number(anexo.tamanho_bytes) / 1024).toFixed(1)} KB` : ''}</p></div>
                              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-300 transition group-hover:text-blue-600" />
                            </button>
                          ))}
                        </div>
                      ) : <p className="py-3 text-center text-[10px] text-slate-400">Nenhum anexo neste atendimento.</p>}
                    </div>
                  </aside>
                </div>
              </section>
            </>
          )}
        </main>

      </div>

      <ClinicModal
        open={novoOpen}
        onOpenChange={setNovoOpen}
        title="Novo atendimento"
        description={isEspecialistaRestrito ? 'Abra um novo episódio para um paciente da sua fila. O profissional é definido automaticamente pelo seu login.' : 'Abra um atendimento vinculado ao paciente, beneficiário e profissional.'}
        size="xl"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setNovoOpen(false)} className={clinicSecondaryButtonClass}>Cancelar</button>
            <button type="submit" form="clinic-open-attendance" className={clinicPrimaryButtonClass}><Plus className="h-4 w-4" />Abrir atendimento</button>
          </div>
        }
      >
        <form id="clinic-open-attendance" onSubmit={abrir} className="space-y-4">
          <ClinicFormHint>
            Selecione paciente, carteira e profissional. Os campos TISS abaixo serão preservados no snapshot do atendimento para reduzir divergências no faturamento.
          </ClinicFormHint>

          <ClinicFormSection title="Identificação do atendimento" description="Paciente, convênio, profissional e contexto geral." icon={UserRound} tone="blue">
            <ClinicFormGrid columns={3}>
              <ClinicFormField label="Paciente" required>
                <ClinicCombobox
                  required
                  value={form.pacienteId}
                  onChange={(value) => setForm({ ...form, pacienteId: value, beneficiarioId: '' })}
                  options={pacientes.map((item) => ({ value: item.id, label: item.nome }))}
                  placeholder="Selecione o paciente"
                  searchPlaceholder="Digite nome do paciente..."
                />
              </ClinicFormField>

              <ClinicFormField label="Convênio / carteira" required>
                <ClinicCombobox
                  required
                  value={form.beneficiarioId}
                  onChange={(value) => setForm({ ...form, beneficiarioId: value })}
                  options={beneficiosPaciente.map((item) => ({
                    value: item.id,
                    label: `${item.convenios?.nome || 'Convênio'} · ${item.numero_carteira}`,
                    description: item.plano || undefined,
                  }))}
                  placeholder="Selecione a carteirinha"
                  searchPlaceholder="Digite convênio ou carteirinha..."
                />
              </ClinicFormField>

              <ClinicFormField label="Profissional" required>
                {isEspecialistaRestrito ? (
                  <div className="flex min-h-12 items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50/60 px-3">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-indigo-600" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-800">{profissionalLogado?.nome}</p>
                      <p className="truncate text-[9px] text-slate-500">{profissionalLogado?.especialidade || 'Especialista'} · definido pelo login</p>
                    </div>
                  </div>
                ) : (
                  <ClinicCombobox
                    required
                    value={form.profissionalId}
                    onChange={(value) => setForm({ ...form, profissionalId: value })}
                    options={profissionais.map((item) => ({
                      value: item.id,
                      label: item.nome,
                      description: `CBO ${item.cbo || 'pendente'}`,
                    }))}
                    placeholder="Selecione o profissional"
                    searchPlaceholder="Digite nome, especialidade ou CBO..."
                  />
                )}
              </ClinicFormField>

              <ClinicFormField label="Tipo operacional / cobrança" required>
                <select required className={clinicFieldClass} value={form.tipoCobranca} onChange={(e) => setForm({ ...form, tipoCobranca: e.target.value })}>
                  <option value="consulta">Consulta</option>
                  <option value="retorno">Retorno</option>
                  <option value="terapia">Terapia</option>
                  <option value="exame">Exame</option>
                  <option value="procedimento">Procedimento</option>
                </select>
              </ClinicFormField>

              <ClinicFormField label="Tipo de guia TISS" required>
                <ClinicCombobox
                  required
                  value={form.tipoGuiaTiss}
                  onChange={(value) => setForm({ ...form, tipoGuiaTiss: value })}
                  options={TISS_TIPO_GUIA_CLINICA}
                  placeholder="Selecione a guia"
                  searchPlaceholder="Digite para buscar..."
                />
              </ClinicFormField>

              <ClinicFormField label="Caráter do atendimento" required>
                <ClinicCombobox
                  required
                  value={form.caraterAtendimento}
                  onChange={(value) => setForm({ ...form, caraterAtendimento: value })}
                  options={TISS_CARATER_ATENDIMENTO}
                  placeholder="Selecione o caráter"
                  searchPlaceholder="Digite para buscar..."
                />
              </ClinicFormField>

              <ClinicFormField label="Produto">
                <div className={`${clinicFieldClass} flex items-center bg-slate-50 text-slate-600`}>
                  Clínica ambulatorial
                </div>
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>

          <ClinicFormSection title="Dados regulatórios TISS" description="Campos usados na guia e no snapshot antiglosa." icon={ShieldCheck} tone="violet">
            <div className="mb-3 flex justify-end">
              <ClinicStatusBadge tone="violet">TISS</ClinicStatusBadge>
            </div>
            <ClinicFormGrid columns={3}>
              <ClinicFormField label="Tipo de atendimento" required>
                <ClinicCombobox
                  required
                  value={form.tissTipoAtendimento}
                  onChange={(value) => setForm({ ...form, tissTipoAtendimento: value })}
                  options={TISS_TIPO_ATENDIMENTO}
                  placeholder="Selecione"
                  searchPlaceholder="Digite tipo ou código..."
                />
              </ClinicFormField>

              <ClinicFormField label="Indicação de acidente" required>
                <ClinicCombobox
                  required
                  value={form.tissIndicadorAcidente}
                  onChange={(value) => setForm({ ...form, tissIndicadorAcidente: value })}
                  options={TISS_INDICADOR_ACIDENTE}
                  placeholder="Selecione"
                  searchPlaceholder="Digite para buscar..."
                />
              </ClinicFormField>

              <ClinicFormField label="Tipo de consulta" required>
                <ClinicCombobox
                  required
                  value={form.tissTipoConsulta}
                  onChange={(value) => setForm({ ...form, tissTipoConsulta: value })}
                  options={TISS_TIPO_CONSULTA}
                  placeholder="Selecione"
                  searchPlaceholder="Digite para buscar..."
                />
              </ClinicFormField>

              <ClinicFormField label="Motivo de encerramento">
                <ClinicCombobox
                  value={form.tissMotivoEncerramento}
                  onChange={(value) => setForm({ ...form, tissMotivoEncerramento: value })}
                  options={TISS_MOTIVO_ENCERRAMENTO}
                  placeholder="Selecione quando aplicável"
                  searchPlaceholder="Digite motivo ou código..."
                />
              </ClinicFormField>

              <ClinicFormField label="Cobertura especial">
                <ClinicCombobox
                  value={form.tissCoberturaEspecial}
                  onChange={(value) => setForm({ ...form, tissCoberturaEspecial: value })}
                  options={TISS_COBERTURA_ESPECIAL}
                  placeholder="Selecione quando aplicável"
                  searchPlaceholder="Digite para buscar..."
                />
              </ClinicFormField>

              <ClinicFormField label="Regime de atendimento" required>
                <ClinicCombobox
                  required
                  value={form.tissRegimeAtendimento}
                  onChange={(value) => setForm({ ...form, tissRegimeAtendimento: value })}
                  options={TISS_REGIME_ATENDIMENTO}
                  placeholder="Selecione"
                  searchPlaceholder="Digite regime ou código..."
                />
              </ClinicFormField>

              <ClinicFormField label="Saúde ocupacional">
                <ClinicCombobox
                  value={form.tissSaudeOcupacional}
                  onChange={(value) => setForm({ ...form, tissSaudeOcupacional: value })}
                  options={TISS_SAUDE_OCUPACIONAL}
                  placeholder="Selecione quando aplicável"
                  searchPlaceholder="Digite para buscar..."
                />
              </ClinicFormField>

              <ClinicFormField label="Atendimento a RN" required>
                <ClinicCombobox
                  required
                  value={form.atendimentoRn}
                  onChange={(value) => setForm({ ...form, atendimentoRn: value })}
                  options={TISS_ATENDIMENTO_RN}
                  placeholder="Selecione"
                  searchPlaceholder="Digite Sim ou Não..."
                />
              </ClinicFormField>

              <ClinicFormField label="Indicação clínica" className="md:col-span-2 xl:col-span-3">
                <input
                  className={clinicFieldClass}
                  placeholder="Indicação clínica"
                  value={form.indicacaoClinica}
                  onChange={(e) => setForm({ ...form, indicacaoClinica: e.target.value })}
                />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
        </form>
      </ClinicModal>

      <ClinicModal
        open={encerrarOpen}
        onOpenChange={setEncerrarOpen}
        title="Encerrar atendimento ambulatorial"
        description={selecionado ? `${selecionado.clinica_pacientes?.nome || 'Paciente'} · ${selecionado.codigo_atendimento}` : 'Atendimento'}
        size="lg"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEncerrarOpen(false)} className={clinicSecondaryButtonClass}>Cancelar</button>
            <button
              type="submit"
              form="clinic-close-attendance"
              disabled={encerrando || !podeEncerrar}
              className={clinicPrimaryButtonClass}
            >
              {encerrando && <Loader2 className="h-4 w-4 animate-spin" />}
              Encerrar e enviar ao faturamento
            </button>
          </div>
        }
      >
        <form id="clinic-close-attendance" onSubmit={encerrar} className="space-y-4">

          <ClinicFormSection title="Dados TISS do fechamento" description="Complete eventuais campos legados antes de materializar a guia de faturamento." icon={ShieldCheck} tone="violet">
            <ClinicFormGrid columns={3}>
              {selecionado?.tipo_guia_tiss === 'SP_SADT' && (
                <ClinicFormField label="Tipo de atendimento TISS" required>
                  <ClinicCombobox
                    required
                    value={encerramentoForm.tissTipoAtendimento}
                    onChange={(value) => setEncerramentoForm({ ...encerramentoForm, tissTipoAtendimento: value })}
                    options={TISS_TIPO_ATENDIMENTO}
                    placeholder="Selecione"
                    searchPlaceholder="Digite tipo ou código..."
                  />
                </ClinicFormField>
              )}
              {['CONSULTA', 'SP_SADT'].includes(selecionado?.tipo_guia_tiss) && (
                <ClinicFormField label="Indicação de acidente" required>
                  <ClinicCombobox
                    required
                    value={encerramentoForm.tissIndicadorAcidente}
                    onChange={(value) => setEncerramentoForm({ ...encerramentoForm, tissIndicadorAcidente: value })}
                    options={TISS_INDICADOR_ACIDENTE}
                    placeholder="Selecione"
                    searchPlaceholder="Digite para buscar..."
                  />
                </ClinicFormField>
              )}
              {selecionado?.tipo_guia_tiss === 'CONSULTA' && (
                <ClinicFormField label="Tipo de consulta" required>
                  <ClinicCombobox
                    required
                    value={encerramentoForm.tissTipoConsulta}
                    onChange={(value) => setEncerramentoForm({ ...encerramentoForm, tissTipoConsulta: value })}
                    options={TISS_TIPO_CONSULTA}
                    placeholder="Selecione"
                    searchPlaceholder="Digite tipo ou código..."
                  />
                </ClinicFormField>
              )}
              <ClinicFormField label="Regime de atendimento" required>
                <ClinicCombobox
                  required
                  value={encerramentoForm.tissRegimeAtendimento}
                  onChange={(value) => setEncerramentoForm({ ...encerramentoForm, tissRegimeAtendimento: value })}
                  options={TISS_REGIME_ATENDIMENTO}
                  placeholder="Selecione"
                  searchPlaceholder="Digite regime ou código..."
                />
              </ClinicFormField>
              <ClinicFormField label="Atendimento a RN" required>
                <ClinicCombobox
                  required
                  value={encerramentoForm.atendimentoRn}
                  onChange={(value) => setEncerramentoForm({ ...encerramentoForm, atendimentoRn: value })}
                  options={TISS_ATENDIMENTO_RN}
                  placeholder="Selecione"
                  searchPlaceholder="Digite Sim ou Não..."
                />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>

          <ClinicFormSection title="Encerramento ambulatorial" description="Defina o desfecho assistencial e os dados necessários para concluir o episódio." icon={CheckCircle2} tone="emerald">
            <ClinicFormGrid>
              <ClinicFormField label="Desfecho" required className="md:col-span-2">
                <ClinicCombobox
                  required
                  value={encerramentoForm.desfecho}
                  onChange={(value) => setEncerramentoForm({ ...encerramentoForm, desfecho: value })}
                  options={ENCERRAMENTO_AMBULATORIAL_OPTIONS}
                  placeholder="Selecione o desfecho"
                  searchPlaceholder="Digite para buscar..."
                />
              </ClinicFormField>
              <ClinicFormField label="Motivo de encerramento TISS" className="md:col-span-2">
                <ClinicCombobox
                  value={encerramentoForm.tissMotivoEncerramento}
                  onChange={(value) => setEncerramentoForm({ ...encerramentoForm, tissMotivoEncerramento: value })}
                  options={TISS_MOTIVO_ENCERRAMENTO}
                  placeholder="Selecione quando aplicável"
                  searchPlaceholder="Digite motivo ou código..."
                />
              </ClinicFormField>
              {encerramentoForm.desfecho === 'retorno_programado' && (
                <ClinicFormField label="Data do retorno" required>
                  <input required type="date" className={clinicFieldClass} value={encerramentoForm.retornoEm} onChange={(e) => setEncerramentoForm({ ...encerramentoForm, retornoEm: e.target.value })} />
                </ClinicFormField>
              )}
              {encerramentoForm.desfecho === 'encaminhamento_externo' && (
                <ClinicFormField label="Destino do encaminhamento" required className="md:col-span-2">
                  <input required className={clinicFieldClass} placeholder="Serviço, especialista ou instituição" value={encerramentoForm.destinoEncaminhamento} onChange={(e) => setEncerramentoForm({ ...encerramentoForm, destinoEncaminhamento: e.target.value })} />
                </ClinicFormField>
              )}
              <ClinicFormField label="Orientações ao paciente" required className="md:col-span-2">
                <textarea required rows={6} className={clinicFieldClass + ' min-h-32'} placeholder="Cuidados, retorno, sinais de alerta e orientações pós-atendimento" value={encerramentoForm.orientacoes} onChange={(e) => setEncerramentoForm({ ...encerramentoForm, orientacoes: e.target.value })} />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
          {!podeEncerrar && (
            <ClinicFormHint tone="warning">
              <div className="space-y-2">
                <p className="font-bold">Resolva estas pendências clínicas antes de encerrar:</p>
                <div className="flex flex-wrap gap-2">
                  {bloqueiosEncerramento.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => { setEncerrarOpen(false); setTab(item.tab) }}
                      className="rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-[10px] font-bold text-amber-800"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </ClinicFormHint>
          )}
          {temRegistroAssinado && (
            <ClinicFormHint tone="success">
              Registro clínico assinado: {prontidaoEncerramento.anamneseAssinada ? 'anamnese' : 'evolução clínica'}. O encerramento seguirá as mesmas validações da RPC.
            </ClinicFormHint>
          )}
        </form>
      </ClinicModal>

      <ClinicModal presentation="drawer" open={evolucaoOpen && podeRegistrarEvolucao} onOpenChange={open => { if (!ocupado) setEvolucaoOpen(open) }} title={evolucaoEditando ? 'Editar evolução SOAP' : 'Nova evolução SOAP'} description={selecionado ? (selecionado.clinica_pacientes?.nome || 'Paciente') + ' · Episódio ' + (selecionado.codigo_atendimento || selecionado.numero_atendimento || '—') : 'Atendimento'} size="xl" footer={<div className="flex justify-end gap-2"><button type="button" disabled={ocupado} onClick={() => setEvolucaoOpen(false)} className={clinicSecondaryButtonClass}>Cancelar</button><button type="submit" form="clinic-attendance-soap" disabled={ocupado} className={clinicPrimaryButtonClass}>{salvandoAssistencial && <Loader2 className="h-4 w-4 animate-spin"/>}Salvar rascunho</button></div>}>
        <form id="clinic-attendance-soap" onSubmit={salvarEvolucao} className="space-y-4">
          <ClinicFormHint>O registro será atribuído ao profissional autenticado e ao episódio identificado acima. Revise o conteúdo antes de assinar.</ClinicFormHint>
          <ClinicFormSection title="Identificação do registro" icon={FileText} tone="blue"><ClinicFormField label="Título"><input className={clinicFieldClass} value={evolucaoForm.titulo} onChange={e => setEvolucaoForm(v => ({ ...v, titulo: e.target.value }))}/></ClinicFormField></ClinicFormSection>
          <ClinicFormSection title="Evolução SOAP" description="Preencha ao menos um campo; não registre informações não aferidas." icon={ClipboardCheck}>
            <ClinicFormGrid>{[['subjetivo','S · Subjetivo','Relato e sintomas'],['objetivo','O · Objetivo','Achados e aferições'],['avaliacao','A · Avaliação','Interpretação clínica'],['plano','P · Plano','Condutas e acompanhamento']].map(([key,label,hint]) => <ClinicFormField key={key} label={label} hint={hint}><textarea rows={8} className={clinicFieldClass + ' min-h-44 resize-y'} value={evolucaoForm[key]} onChange={e => setEvolucaoForm(v => ({ ...v, [key]:e.target.value }))}/></ClinicFormField>)}</ClinicFormGrid>
          </ClinicFormSection>
        </form>
      </ClinicModal>
      <ClinicModal
        presentation="drawer"
        open={vitalOpen && !fechado}
        onOpenChange={setVitalOpen}
        title="Registrar sinais vitais"
        description={selecionado?.clinica_pacientes?.nome || 'Atendimento clínico'}
        size="lg"
        footer={<div className="flex justify-end gap-2"><button type="button" onClick={() => setVitalOpen(false)} className={clinicSecondaryButtonClass}>Cancelar</button><button type="submit" form="clinic-vitals" disabled={salvandoAssistencial} className={clinicPrimaryButtonClass}>{salvandoAssistencial && <Loader2 className="h-4 w-4 animate-spin" />}Salvar aferição</button></div>}
      >
        <form id="clinic-vitals" onSubmit={salvarSinais} className="space-y-4">
          <ClinicFormHint>Registre somente valores aferidos. Campos não medidos podem permanecer em branco.</ClinicFormHint>
          <ClinicFormSection title="Sinais vitais" description="Aferições do episódio atual." icon={HeartPulse} tone="blue">
            <ClinicFormGrid columns={3}>
              <ClinicFormField label="PA sistólica" hint="mmHg"><input type="number" min="0" inputMode="numeric" className={clinicFieldClass} placeholder="120" value={vitalForm.pressaoSistolica} onChange={(e)=>setVitalForm({...vitalForm,pressaoSistolica:e.target.value})} /></ClinicFormField>
              <ClinicFormField label="PA diastólica" hint="mmHg"><input type="number" min="0" inputMode="numeric" className={clinicFieldClass} placeholder="80" value={vitalForm.pressaoDiastolica} onChange={(e)=>setVitalForm({...vitalForm,pressaoDiastolica:e.target.value})} /></ClinicFormField>
              <ClinicFormField label="Frequência cardíaca" hint="bpm"><input type="number" min="0" inputMode="numeric" className={clinicFieldClass} placeholder="72" value={vitalForm.frequenciaCardiaca} onChange={(e)=>setVitalForm({...vitalForm,frequenciaCardiaca:e.target.value})} /></ClinicFormField>
              <ClinicFormField label="Frequência respiratória" hint="irpm"><input type="number" min="0" inputMode="numeric" className={clinicFieldClass} placeholder="16" value={vitalForm.frequenciaRespiratoria} onChange={(e)=>setVitalForm({...vitalForm,frequenciaRespiratoria:e.target.value})} /></ClinicFormField>
              <ClinicFormField label="Temperatura" hint="°C"><input type="number" min="25" max="45" step="0.1" inputMode="decimal" className={clinicFieldClass} placeholder="36,5" value={vitalForm.temperatura} onChange={(e)=>setVitalForm({...vitalForm,temperatura:e.target.value})} /></ClinicFormField>
              <ClinicFormField label="SpO₂" hint="%"><input type="number" min="0" max="100" step="0.1" inputMode="decimal" className={clinicFieldClass} placeholder="98" value={vitalForm.spo2} onChange={(e)=>setVitalForm({...vitalForm,spo2:e.target.value})} /></ClinicFormField>
              <ClinicFormField label="Peso" hint="kg"><input type="number" min="0" step="0.01" inputMode="decimal" className={clinicFieldClass} placeholder="70" value={vitalForm.pesoKg} onChange={(e)=>setVitalForm({...vitalForm,pesoKg:e.target.value})} /></ClinicFormField>
              <ClinicFormField label="Altura" hint="cm"><input type="number" min="0" step="0.1" inputMode="decimal" className={clinicFieldClass} placeholder="170" value={vitalForm.alturaCm} onChange={(e)=>setVitalForm({...vitalForm,alturaCm:e.target.value})} /></ClinicFormField>
              <ClinicFormField label="Glicemia" hint="mg/dL"><input type="number" min="0" inputMode="numeric" className={clinicFieldClass} placeholder="90" value={vitalForm.glicemiaMgDl} onChange={(e)=>setVitalForm({...vitalForm,glicemiaMgDl:e.target.value})} /></ClinicFormField>
              <ClinicFormField label="Escala de dor" hint="0 a 10"><input type="number" min="0" max="10" inputMode="numeric" className={clinicFieldClass} placeholder="0" value={vitalForm.escalaDor} onChange={(e)=>setVitalForm({...vitalForm,escalaDor:e.target.value})} /></ClinicFormField>
              <ClinicFormField label="Observação" className="md:col-span-2 xl:col-span-3"><textarea className={clinicFieldClass + ' min-h-24'} rows={3} placeholder="Contexto da aferição" value={vitalForm.observacao} onChange={(e)=>setVitalForm({...vitalForm,observacao:e.target.value})} /></ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
        </form>
      </ClinicModal>

      <ClinicModal
        presentation="drawer"
        open={prescricaoOpen && !fechado}
        onOpenChange={setPrescricaoOpen}
        title="Nova prescrição"
        description={selecionado?.clinica_pacientes?.nome || 'Atendimento clínico'}
        size="lg"
        footer={<div className="flex justify-end gap-2"><button type="button" onClick={() => setPrescricaoOpen(false)} className={clinicSecondaryButtonClass}>Cancelar</button><button type="submit" form="clinic-prescription" disabled={salvandoAssistencial} className={clinicPrimaryButtonClass}>{salvandoAssistencial && <Loader2 className="h-4 w-4 animate-spin" />}Salvar prescrição</button></div>}
      >
        <form id="clinic-prescription" onSubmit={salvarPrescricao} className="space-y-4">
          <ClinicFormSection title="Identificação da prescrição" description="Tipo, título e item prescrito." icon={ClipboardCheck} tone="blue">
            <ClinicFormGrid>
              <ClinicFormField label="Tipo">
                <select className={clinicFieldClass} value={prescricaoForm.tipo} onChange={(e)=>setPrescricaoForm({...prescricaoForm,tipo:e.target.value})}><option value="medicamento">Medicamento</option><option value="orientacao">Orientação</option><option value="terapia">Terapia</option><option value="dieta">Dieta</option><option value="outro">Outro</option></select>
              </ClinicFormField>
              <ClinicFormField label="Título">
                <input className={clinicFieldClass} placeholder="Ex.: Prescrição de uso contínuo" value={prescricaoForm.titulo} onChange={(e)=>setPrescricaoForm({...prescricaoForm,titulo:e.target.value})} />
              </ClinicFormField>
              <ClinicFormField label="Item prescrito" required className="md:col-span-2">
                <input required autoFocus className={clinicFieldClass} placeholder="Medicamento, terapia ou orientação" value={prescricaoForm.descricao} onChange={(e)=>setPrescricaoForm({...prescricaoForm,descricao:e.target.value})} />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
          <ClinicFormSection title="Posologia e orientações" description="Registre dose, unidade, via, frequência e duração quando aplicável." icon={FileText}>
            <ClinicFormGrid>
              <ClinicFormField label="Dose"><input className={clinicFieldClass} placeholder="Ex.: 500" value={prescricaoForm.dose} onChange={(e)=>setPrescricaoForm({...prescricaoForm,dose:e.target.value})} /></ClinicFormField>
              <ClinicFormField label="Unidade"><input className={clinicFieldClass} placeholder="mg, mL, comprimido..." value={prescricaoForm.unidade} onChange={(e)=>setPrescricaoForm({...prescricaoForm,unidade:e.target.value})} /></ClinicFormField>
              <ClinicFormField label="Via"><input className={clinicFieldClass} placeholder="Oral, tópica..." value={prescricaoForm.via} onChange={(e)=>setPrescricaoForm({...prescricaoForm,via:e.target.value})} /></ClinicFormField>
              <ClinicFormField label="Frequência"><input className={clinicFieldClass} placeholder="Ex.: 8/8 h" value={prescricaoForm.frequencia} onChange={(e)=>setPrescricaoForm({...prescricaoForm,frequencia:e.target.value})} /></ClinicFormField>
              <ClinicFormField label="Duração"><input className={clinicFieldClass} placeholder="Ex.: 7 dias" value={prescricaoForm.duracao} onChange={(e)=>setPrescricaoForm({...prescricaoForm,duracao:e.target.value})} /></ClinicFormField>
              <ClinicFormField label="Instruções" className="md:col-span-2"><textarea className={clinicFieldClass + ' min-h-24'} rows={3} placeholder="Como usar, cuidados e observações do item" value={prescricaoForm.instrucoes} onChange={(e)=>setPrescricaoForm({...prescricaoForm,instrucoes:e.target.value})} /></ClinicFormField>
              <ClinicFormField label="Observações gerais" className="md:col-span-2"><textarea className={clinicFieldClass + ' min-h-24'} rows={3} placeholder="Orientações complementares" value={prescricaoForm.observacoes} onChange={(e)=>setPrescricaoForm({...prescricaoForm,observacoes:e.target.value})} /></ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
        </form>
      </ClinicModal>

      <ClinicModal
        presentation="drawer"
        open={exameOpen && !fechado}
        onOpenChange={setExameOpen}
        title="Solicitar exame"
        description={selecionado?.clinica_pacientes?.nome || 'Atendimento clínico'}
        size="lg"
        footer={<div className="flex justify-end gap-2"><button type="button" onClick={() => setExameOpen(false)} className={clinicSecondaryButtonClass}>Cancelar</button><button type="submit" form="clinic-exam" disabled={salvandoAssistencial} className={clinicPrimaryButtonClass}>{salvandoAssistencial && <Loader2 className="h-4 w-4 animate-spin" />}Solicitar exame</button></div>}
      >
        <form id="clinic-exam" onSubmit={salvarExame} className="space-y-4">
          <ClinicFormSection title="Solicitação de exame" description="Selecione o procedimento na TUSS 22 para manter código e descrição oficiais." icon={Stethoscope} tone="blue">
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
              <textarea className={clinicFieldClass + ' min-h-28'} rows={4} placeholder="Indicação, hipótese e contexto clínico relevante" value={exameForm.justificativa} onChange={(e)=>setExameForm({...exameForm,justificativa:e.target.value})} />
            </ClinicFormField>
          </ClinicFormSection>
        </form>
      </ClinicModal>
    </ClinicPage>
  )
}
