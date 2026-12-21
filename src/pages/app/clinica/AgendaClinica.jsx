import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { clinicPatientLink } from '../../../components/clinica/ClinicPatientLinks'
import { CheckCircle2, Clock3, Plus } from 'lucide-react'
import { AgendaClinicaIcon as CalendarDays, PacienteIcon as UserRound, BaixaSequencialIcon, VinculoAutorizacaoIcon } from '../../../components/layout/MedSyncCoreIcons'
import { especialidadesProfissional, cboSelecionado } from '../../../lib/clinica/profissionalEspecialidades'
import ClinicCustomSessionsEditor from '../../../components/clinica/ClinicCustomSessionsEditor'
import { construirSessoesPersonalizadas } from '../../../lib/clinica/agendaMultipleDates'
import {
  TISS_INDICADOR_ACIDENTE,
  TISS_REGIME_ATENDIMENTO,
  TISS_TIPO_ATENDIMENTO,
  TISS_TIPO_CONSULTA,
} from '../../../constants/clinicaTissAtendimento'
import {
  ClinicCombobox,
  ClinicFormField,
  ClinicFormGrid,
  ClinicFormHint,
  ClinicFormSection,
  ClinicMetricCard,
  ClinicPage,
  ClinicPageHeader,
  ClinicStatusBadge,
  clinicFieldClass,
  clinicPrimaryButtonClass,
  clinicSecondaryButtonClass,
} from '../../../components/clinica/ClinicUI'
import ClinicAgendaBoard from '../../../components/clinica/ClinicAgendaBoard'
import {
  agruparSessoesBaixaClinica,
  agruparPacientesBaixaClinica,
  motivoBloqueioBaixa,
  listarSessoesBaixaClinica,
  listarAutorizacoesBaixaClinica,
  sessaoElegivelBaixa,
  processarBaixaPacienteClinica,
  vincularAutorizacoesBaixaClinica,
} from '../../../services/clinicaBaixaSequencialService'
import { criarCacheConsultaClinica, mapearComLimiteClinica } from '../../../lib/clinica/consultasClinica.js'
import { ClinicModal, ClinicStepper } from '../../../components/clinica/ClinicOverlay'
import { useTenant } from '../../../contexts/TenantContext'
import { useAuth } from '../../../contexts/AuthContext'
import { notify } from '../../../lib/notify'
import { clinicConfirm, clinicSuccess } from '../../../lib/clinicFeedback'
import {
  addMinutesToLocalInput,
  agendaRangeIso,
  buildAgendaSlots,
  durationForType,
  formatDateKey,
  parseDateKey,
  resolveAgendaConfigRows,
} from '../../../lib/clinica/agendaSlots'
import {
  listarConfiguracoesClinica,
  listarCodigosCboConvenioClinica,
} from '../../../services/clinicaCadastrosService'
import {
  atualizarStatusAgendaClinica,
  checkinAgendaClinica,
  criarAgendamentoClinica,
  definirEspecialidadeAgendaClinica,
  listarAgendaClinica,
  listarBeneficiariosClinica,
  listarPacientesClinica,
  listarProfissionaisClinica,
  listarSalasClinica,
} from '../../../services/clinicaTissRuntimeService'

const steps = [
  { id: 'paciente', label: 'Paciente', description: 'Identificação e unidade' },
  { id: 'agenda', label: 'Agenda', description: 'Profissional e horário' },
  { id: 'confirmar', label: 'Confirmação', description: 'Revisar agendamento' },
]

const emptyForm = {
  pacienteId: '',
  beneficiarioId: '',
  profissionalId: '',
  unidadeId: '',
  salaId: '',
  inicio: '',
  fim: '',
  tipo: 'consulta',
  regraCboId: '',
  cboAtendimento: '',
  // Padrões operacionais da Clínica: eletivo, sem acidente e ambulatorial.
  // O usuário pode corrigir o indicador se o caso exigir.
  tissIndicadorAcidente: '9',
  tissRegimeAtendimento: '01',
  tissTipoAtendimento: '',
  tissTipoConsulta: '',
  observacao: '',
  recorrencia: 'nenhuma',
  modoAgendamento: 'padrao',
  sessoesPersonalizadas: [{ id: 'sessao-inicial', data: '', horario: '', profissionalId: '', tipo: 'terapia', salaId: '', observacao: '' }],
  repeticoes: '1',
  datasMes: [],
  encaixe: false,
  motivoEncaixe: '',
}

const appointmentTypes = {
  consulta: 'Consulta',
  retorno: 'Retorno',
  terapia: 'Terapia',
  exame: 'Exame',
  procedimento: 'Procedimento',
}

const isoWeekday = (dateKey) => {
  const day = parseDateKey(dateKey).getDay()
  return day === 0 ? 7 : day
}

const hhmm = (dateLike) => new Date(dateLike).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

const sameLocalDate = (dateLike, dateKey) => formatDateKey(new Date(dateLike)) === dateKey

export default function AgendaClinica() {
  const { tenantAtual, unidadeAtual, unidades } = useTenant()
  const {profile}=useAuth()
  const podeBaixa=profile?.tenant_id===tenantAtual?.id&&(profile?.role==='admin_grupo'||profile?.is_tenant_admin===true)
  const [pacientes, setPacientes] = useState([])
  const [beneficiarios, setBeneficiarios] = useState([])
  const [profissionais, setProfissionais] = useState([])
  const [codigosCobranca, setCodigosCobranca] = useState([])
  const [novaDataMes, setNovaDataMes] = useState('')
  const [salas, setSalas] = useState([])
  const [agenda, setAgenda] = useState([])
  const [configRows, setConfigRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(emptyForm)
  const [salvandoAgendamento, setSalvandoAgendamento] = useState(false)
  const [baixaAberta, setBaixaAberta] = useState(false)
  const [baixaCompetencia, setBaixaCompetencia] = useState(()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'}).slice(0,7))
  const [baixaRegistros, setBaixaRegistros] = useState([])
  const [baixaGrupoId, setBaixaGrupoId] = useState('')
  const [baixaSelecionadas, setBaixaSelecionadas] = useState([])
  const [baixaAuthOptions,setBaixaAuthOptions]=useState([])
  const [baixaAuthId,setBaixaAuthId]=useState({})
  const [baixaAuthKey,setBaixaAuthKey]=useState('')
  const [baixaFiltro,setBaixaFiltro]=useState('todos')
  const [baixaAuthLoading,setBaixaAuthLoading]=useState(false)
  const [baixaAuthError,setBaixaAuthError]=useState('')
  const [baixaRevisao,setBaixaRevisao]=useState(0)
  const [baixaDeclaracao, setBaixaDeclaracao] = useState(false)
  const [baixaCarregando, setBaixaCarregando] = useState(false)
  const [baixaProcessando, setBaixaProcessando] = useState(false)
  const [baixaProgresso, setBaixaProgresso] = useState(null)
  const [baixaResultado, setBaixaResultado] = useState(null)
  const [novoOpen, setNovoOpen] = useState(false)
  const [step, setStep] = useState(0)
  const [searchParams,setSearchParams]=useSearchParams()
  const pacienteQuery=searchParams.get('paciente')||''
  const dataQuery=searchParams.get('data')||''
  const novoQuery=searchParams.get('novo')==='1'
  const routeOpen=useRef('')
  const [viewMode, setViewMode] = useState(dataQuery?'day':'week')
  const [anchorDate, setAnchorDate] = useState(() => /^\d{4}-\d{2}-\d{2}$/.test(dataQuery)&&formatDateKey(parseDateKey(dataQuery))===dataQuery?dataQuery:formatDateKey(new Date()))
  useEffect(()=>{if(/^\d{4}-\d{2}-\d{2}$/.test(dataQuery)&&formatDateKey(parseDateKey(dataQuery))===dataQuery){setAnchorDate(dataQuery);setViewMode('day')}},[dataQuery])
  const agendaConfig = useMemo(
    () => resolveAgendaConfigRows(configRows, unidadeAtual?.id || null),
    [configRows, unidadeAtual?.id],
  )
  const _slots = useMemo(
    () => buildAgendaSlots(
      agendaConfig.agendaHoraInicio,
      agendaConfig.agendaHoraFim,
      agendaConfig.agendaIntervaloMinutos,
      agendaConfig.agendaIntervaloMinutos,
    ),
    [agendaConfig],
  )

  const agendaRequest=useRef(0)
  const cadastrosCache = useRef(null)
  if (!cadastrosCache.current) cadastrosCache.current = criarCacheConsultaClinica()
  const cadastroScope = [profile?.id, tenantAtual?.id, unidadeAtual?.id || ''].join(':')
  const loadedCadastroScope = useRef('')
  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    const request=++agendaRequest.current
    setLoading(true)
    try {
      const range = agendaRangeIso(anchorDate, viewMode)
      // Limpa valores do escopo anterior; a resposta em andamento é descartada pelo token.
      if (loadedCadastroScope.current !== cadastroScope) {
        setPacientes([]); setBeneficiarios([]); setProfissionais([]); setConfigRows([]); setCodigosCobranca([]); setAgenda([])
        loadedCadastroScope.current = cadastroScope
      }
      const [cadastros, a] = await Promise.all([
        cadastrosCache.current.carregar(cadastroScope, () => Promise.all([
          listarPacientesClinica({ tenantId: tenantAtual.id }),
          listarBeneficiariosClinica({ tenantId: tenantAtual.id }),
          listarProfissionaisClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
          listarConfiguracoesClinica({ tenantId: tenantAtual.id }),
          listarCodigosCboConvenioClinica({ tenantId: tenantAtual.id }),
        ])),
        listarAgendaClinica({
          tenantId: tenantAtual.id,
          unidadeId: unidadeAtual?.id || null,
          inicio: range.inicio,
          fim: range.fim,
        }),
      ])
      const [p, b, pr, configs, cobrancas] = cadastros
      if(request!==agendaRequest.current)return
      setPacientes(p)
      setBeneficiarios(b)
      setProfissionais(pr)
      setCodigosCobranca(cobrancas)
      setAgenda(a)
      setConfigRows(configs)
    } catch (error) {
      if(request===agendaRequest.current){setAgenda([]);notify.error(error.message || 'Falha ao carregar agenda.')}
    } finally {
      if(request===agendaRequest.current)setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id, anchorDate, viewMode, cadastroScope])

  useEffect(() => { void carregar();return ()=>{agendaRequest.current++} }, [carregar])
  useEffect(() => {
    const cache = cadastrosCache.current
    return () => cache.limpar()
  }, [])

  useEffect(() => {
    let ativo = true
    if (!tenantAtual?.id || !form.unidadeId) {
      setSalas([])
      return () => { ativo = false }
    }
    listarSalasClinica({ tenantId: tenantAtual.id, unidadeId: form.unidadeId })
      .then((items) => {
        if (!ativo) return
        setSalas(items)
        setForm((current) => current.salaId && !items.some((sala) => sala.id === current.salaId)
          ? { ...current, salaId: '' }
          : current)
      })
      .catch((error) => {
        if (ativo) notify.error(error.message || 'Falha ao carregar salas da unidade.')
      })
    return () => { ativo = false }
  }, [tenantAtual?.id, form.unidadeId])


  const gruposBaixa=useMemo(()=>agruparPacientesBaixaClinica(baixaRegistros),[baixaRegistros])
  const grupoBaixaAtual=gruposBaixa.find(g=>g.id===baixaGrupoId)||null
  const sessoesPaciente=grupoBaixaAtual?.sessoes||[]
  const sessoesVisiveis=sessoesPaciente.filter(s=>baixaFiltro==='todos'||(baixaFiltro==='elegiveis'?sessaoElegivelBaixa(s):baixaFiltro==='autorizadas'?s.baixa_autorizada:baixaFiltro==='vinculadas'?Boolean(s.autorizacao_guia_compartilhada_id):!s.baixa_autorizada&&!s.autorizacao_guia_compartilhada_id))
  const baixaSelecionadasAtuais=sessoesPaciente.filter(s=>baixaSelecionadas.includes(s.id)&&sessaoElegivelBaixa(s))
  const baixaElegiveis=sessoesVisiveis.filter(sessaoElegivelBaixa)
  const todasBaixaSelecionadas=baixaElegiveis.length>0&&baixaElegiveis.every(s=>baixaSelecionadas.includes(s.id))
  const baixaSelecaoKey=baixaSelecionadasAtuais.map(s=>s.id).sort().join(',')
  const baixaLotes=agruparSessoesBaixaClinica(baixaSelecionadasAtuais).flatMap(g=>g.sessoes.map(sessao=>({...g,id:g.id+':'+sessao.id,sessoes:[sessao],sessao})))
  const baixaPlano=baixaLotes.map(g=>({...g,opcoes:baixaAuthOptions.find(o=>o.id===g.id)?.opcoes||[],escolha:baixaAuthId[g.id]||''})).map(g=>({...g,autorizacao:g.opcoes.find(a=>a.opcao_id===g.escolha),podePendente:!g.sessoes.some(s=>s.autorizacao_guia_compartilhada_id)}))
  const baixaPodeProcessar=baixaPlano.length>0&&baixaAuthKey===baixaSelecaoKey&&baixaPlano.every(g=>g.autorizacao||g.escolha==='pendente'&&g.podePendente)
  const baixaPodeVincular=baixaPodeProcessar&&baixaPlano.every(g=>g.autorizacao?.guia_id&&g.autorizacao?.item_id&&g.sessoes.every(s=>['agendado','confirmado'].includes(s.status)&&!s.checkin_em))
  useEffect(()=>{
    setBaixaAuthOptions([]);setBaixaAuthId({});setBaixaAuthError('');setBaixaAuthKey('');setBaixaDeclaracao(false)
    if(!baixaAberta||!tenantAtual?.id||!baixaSelecaoKey){setBaixaAuthLoading(false);return}
    let alive=true;setBaixaAuthLoading(true)
    mapearComLimiteClinica(baixaLotes, 3, async g=>({id:g.id,opcoes:await listarAutorizacoesBaixaClinica({tenantId:tenantAtual.id,sessoes:g.sessoes})}), ()=>alive).then(rows=>{if(alive){setBaixaAuthOptions(rows);setBaixaAuthKey(baixaSelecaoKey);setBaixaAuthId(Object.fromEntries(rows.filter(r=>r.opcoes.length===1).map(r=>[r.id,r.opcoes[0].opcao_id])))}}).catch(e=>{if(alive)setBaixaAuthError(e.message||'Falha ao consultar autorizações.')}).finally(()=>{if(alive)setBaixaAuthLoading(false)})
    return()=>{alive=false}
  },[baixaAberta,tenantAtual?.id,baixaSelecaoKey,baixaRevisao])

  useEffect(()=>{
    if(!baixaAberta||!tenantAtual?.id||!baixaCompetencia)return
    let ativo=true
    setBaixaCarregando(true);setBaixaRegistros([]);setBaixaSelecionadas([]);setBaixaResultado(null);setBaixaFiltro('todos')
    listarSessoesBaixaClinica({tenantId:tenantAtual.id,competencia:baixaCompetencia,unidadeId:unidadeAtual?.id||null}).then(registros=>{
      if(!ativo)return
      const contextual=pacienteQuery?registros.filter(s=>s.paciente_id===pacienteQuery):registros
      const grupos=agruparPacientesBaixaClinica(contextual)
      setBaixaRegistros(contextual);setBaixaGrupoId(old=>grupos.some(g=>g.id===old)?old:grupos.length===1?grupos[0].id:'')
    }).catch(e=>{if(ativo)notify.error(e.message||'Falha ao carregar sessões.')}).finally(()=>{if(ativo)setBaixaCarregando(false)})
    return()=>{ativo=false}
  },[tenantAtual?.id,unidadeAtual?.id,pacienteQuery,baixaCompetencia,baixaAberta,baixaRevisao])

  const atualizarGridBaixa=async()=>{
    const registros=await listarSessoesBaixaClinica({tenantId:tenantAtual.id,competencia:baixaCompetencia,unidadeId:unidadeAtual?.id||null})
    setBaixaRegistros(pacienteQuery?registros.filter(s=>s.paciente_id===pacienteQuery):registros)
  }
  const vincularBaixa=async()=>{
    if(!podeBaixa||baixaProcessando||baixaAuthLoading||baixaAuthError||!baixaPodeVincular)return
    try{
      const ok=await clinicConfirm({title:'Vincular autorizações aos atendimentos selecionados?',text:'Reserva o saldo das autorizações TISS existentes, sem concluir as sessões nem gerar cobranças.',confirmText:'Vincular autorizações'})
      if(!ok)return
      setBaixaProcessando(true);setBaixaProgresso({atual:0,total:1,etapa:'Vinculando autorizações e reservando saldos'})
      await vincularAutorizacoesBaixaClinica({tenantId:tenantAtual.id,grupos:baixaPlano})
      setBaixaProgresso({atual:1,total:1,etapa:'Vínculos concluídos · atualizando agenda'})
      setBaixaSelecionadas([]);setBaixaDeclaracao(false);await atualizarGridBaixa();await carregar()
      notify.success('Autorizações vinculadas. Saldo reservado.')
    }catch(e){notify.error(e.message||'Falha ao vincular. Atualize a grade.')}finally{setBaixaProcessando(false);setBaixaProgresso(null)}
  }
  const executarBaixaSequencial=async()=>{
    if(!podeBaixa){notify.error('Seu perfil não possui permissão para concluir a baixa.');return}
    if(baixaProcessando)return
    if(baixaCarregando){notify.warning('Aguarde o carregamento das sessões.');return}
    if(!baixaSelecionadasAtuais.length){notify.warning('Selecione ao menos uma sessão elegível para a baixa.');return}
    if(!baixaDeclaracao){notify.warning('Marque a confirmação de que as sessões foram efetivamente realizadas.');return}
    if(baixaAuthLoading){notify.warning('Aguarde a consulta das autorizações.');return}
    if(baixaAuthError){notify.error(baixaAuthError);return}
    if(!baixaPodeProcessar){notify.warning('Escolha uma autorização válida para cada grupo selecionado ou a opção de conferência de cobertura, quando disponível.');return}
    const total=baixaSelecionadasAtuais.length
    setBaixaResultado(null)
    try{
      const ok=await clinicConfirm({title:'Concluir '+total+' sessão(ões)?',text:'Os atendimentos serão processados por grupos compatíveis de série, plano e procedimento. Cada grupo é atômico; se um falhar, os grupos anteriores concluídos serão preservados e os seguintes não serão iniciados. Nenhuma transmissão à operadora.',confirmText:'Concluir baixa',icon:'warning'})
      if(!ok)return
      setBaixaProcessando(true)
      setBaixaProgresso({atual:0,total,etapa:'Preparando os grupos de processamento'})
      const resultado=await processarBaixaPacienteClinica({tenantId:tenantAtual.id,grupos:baixaPlano,confirmouRealizacao:true,onProgress:setBaixaProgresso})
      setBaixaResultado(resultado);setBaixaDeclaracao(false);setBaixaSelecionadas([])
      try{await atualizarGridBaixa();await carregar()}catch(e){notify.error('Operação finalizada. Atualize a lista para conferir o resultado.')}
      if(resultado.falhas.length)notify.error(resultado.processadas+' sessão(ões) concluída(s); '+resultado.falhas.length+' pendente(s). Confira o resultado antes de repetir.')
      else await clinicSuccess('Baixa concluída',resultado.processadas+' sessão(ões) lançada(s); '+resultado.pendentesCobertura+' para conferência de cobertura. Nenhum envio realizado.')
    }catch(e){notify.error(e.message||'Falha na baixa. Atualize a grade antes de repetir.')}finally{setBaixaProcessando(false);setBaixaProgresso(null)}
  }

  const beneficiosPaciente = useMemo(
    () => beneficiarios.filter((item) => item.paciente_id === form.pacienteId),
    [beneficiarios, form.pacienteId],
  )
  const convenioTissSelecionado = Boolean(
    beneficiosPaciente.find((item) => item.id === form.beneficiarioId)?.convenio_id,
  )
  const tipoAgendaAtual = form.modoAgendamento === 'personalizado' ? null : form.tipo
  const tipoTissVisivel = form.tissTipoAtendimento
    || (tipoAgendaAtual === 'terapia' ? '03' : tipoAgendaAtual === 'exame' ? '23' : '')


  const profissionaisDisponiveis = useMemo(() => {
    if (!form.unidadeId) return profissionais
    return profissionais.filter((profissional) => {
      if (!profissional.unidade_id || String(profissional.unidade_id) === String(form.unidadeId)) return true
      return (profissional.clinica_profissional_horarios || []).some((horario) => (
        !horario.unidade_id || String(horario.unidade_id) === String(form.unidadeId)
      ))
    })
  }, [profissionais, form.unidadeId])

  const configForm = useMemo(
    () => resolveAgendaConfigRows(configRows, form.unidadeId || unidadeAtual?.id || null),
    [configRows, form.unidadeId, unidadeAtual?.id],
  )

  const aplicarDuracao = useCallback((inicio, tipo, unidadeId) => {
    if (!inicio) return ''
    const config = resolveAgendaConfigRows(configRows, unidadeId || unidadeAtual?.id || null)
    return addMinutesToLocalInput(inicio, durationForType(config, tipo))
  }, [configRows, unidadeAtual?.id])

  const abrirNovo = useCallback((prefill = {}) => {
    const unidadeId = unidadeAtual?.id || (unidades.length === 1 ? unidades[0].id : '')
    const tipo = prefill.tipo || 'consulta'
    const inicio = prefill.inicio || ''
    setForm({
      ...emptyForm,
      pacienteId: prefill.pacienteId||'',
      unidadeId,
      modoAgendamento: prefill.modoAgendamento || 'padrao',
      sessoesPersonalizadas: [{
        ...emptyForm.sessoesPersonalizadas[0],
        data: inicio.slice(0, 10),
        horario: inicio.slice(11, 16),
        profissionalId: prefill.profissionalId || '',
        tipo,
        salaId: prefill.salaId || '',
      }],
      salaId: prefill.salaId || '',
      profissionalId: prefill.profissionalId || '',
      tipo,
      inicio,
      fim: inicio ? aplicarDuracao(inicio, tipo, unidadeId) : '',
    })
    setStep(0)
    setNovaDataMes('')
    setNovoOpen(true)
  }, [unidadeAtual?.id, unidades, aplicarDuracao])


  useEffect(()=>{
    if(loading||!novoQuery||!pacienteQuery||!tenantAtual?.id||!pacientes.some(p=>p.id===pacienteQuery&&p.tenant_id===tenantAtual.id))return
    const key=tenantAtual.id+':'+pacienteQuery
    if(routeOpen.current===key)return
    routeOpen.current=key
    abrirNovo({pacienteId:pacienteQuery})
    setSearchParams(current=>{const next=new URLSearchParams(current);next.delete('novo');return next},{replace:true})
  },[loading,novoQuery,pacienteQuery,tenantAtual?.id,pacientes,abrirNovo,setSearchParams])
  const dataInicialMes = String(form.inicio || '').slice(0, 10)
  const mesSelecionado = dataInicialMes.slice(0, 7)
  const ultimoDiaMes = mesSelecionado
    ? new Date(Number(mesSelecionado.slice(0, 4)), Number(mesSelecionado.slice(5, 7)), 0).getDate()
    : 0
  const dataFinalMes = mesSelecionado ? mesSelecionado + '-' + String(ultimoDiaMes).padStart(2, '0') : ''
  const datasSessao = [...new Set([dataInicialMes, ...(form.datasMes || [])].filter(Boolean))].sort()

  const profissionalAgendamento = profissionais.find((item) => item.id === form.profissionalId)
  const opcoesEspecialidade = especialidadesProfissional(profissionalAgendamento)
  const cboAtendimento = cboSelecionado(profissionalAgendamento, form.cboAtendimento)
  const regrasCobrancaDisponiveis = useMemo(() => {
    const cbo = cboAtendimento
    const convenioId = beneficiosPaciente.find((item) => item.id === form.beneficiarioId)?.convenio_id || null
    if (!cbo || !convenioId) return []
    return codigosCobranca.filter((item) => (
      item.convenio_id === convenioId
      && item.cbo === cbo
      && item.tipo_agendamento === form.tipo
      && (!item.unidade_id || item.unidade_id === form.unidadeId)
    ))
  }, [codigosCobranca, cboAtendimento, form.tipo, form.beneficiarioId, form.unidadeId, beneficiosPaciente])

  const codigoCobrancaPrevisto = useMemo(() => (
    regrasCobrancaDisponiveis.find((item) => item.id === form.regraCboId)
      || (regrasCobrancaDisponiveis.length === 1 ? regrasCobrancaDisponiveis[0] : null)
  ), [regrasCobrancaDisponiveis, form.regraCboId])

  const adicionarDataMes = () => {
    if (!novaDataMes || !mesSelecionado || novaDataMes.slice(0, 7) !== mesSelecionado) {
      notify.error('Escolha uma data do mesmo mês do primeiro agendamento.')
      return
    }
    if (datasSessao.includes(novaDataMes)) {
      notify.error('Essa data já está selecionada.')
      return
    }
    setForm((current) => ({
      ...current,
      datasMes: [...new Set([...(current.datasMes || []), novaDataMes])].sort(),
    }))
    setNovaDataMes('')
  }

  const prepararSessoes = () => form.sessoesPersonalizadas.map((sessao) => ({
    ...sessao,
    cboAtendimento: cboSelecionado(profissionais.find((item) => item.id === sessao.profissionalId), sessao.cboAtendimento),
    regraCboId: codigosCobranca.find((item) => item.id === sessao.regraCboId && item.cbo === cboSelecionado(profissionais.find((p) => p.id === sessao.profissionalId), sessao.cboAtendimento) && item.convenio_id === beneficiosPaciente.find((b) => b.id === form.beneficiarioId)?.convenio_id && item.tipo_agendamento === sessao.tipo && (!item.unidade_id || item.unidade_id === form.unidadeId))?.id || '',
    duracaoMinutos: durationForType(configForm, sessao.tipo),
  }))

  const criar = async (event) => {
    event?.preventDefault()
    if (salvandoAgendamento) return
    if (step >= 1 && form.modoAgendamento !== 'personalizado' && opcoesEspecialidade.length > 1 && !cboAtendimento) {
      notify.error('Selecione a especialidade em que o profissional realizará este atendimento.')
      return
    }
    if (step >= 1 && form.modoAgendamento !== 'personalizado'
      && regrasCobrancaDisponiveis.length > 1 && !codigoCobrancaPrevisto) {
      notify.error('Selecione o procedimento contratado para este convênio e CBO.')
      return
    }
    if (step >= 1 && form.modoAgendamento === 'personalizado') {
      const convenioId = beneficiosPaciente.find((item) => item.id === form.beneficiarioId)?.convenio_id
      const pendente = form.sessoesPersonalizadas.findIndex((sessao) => {
        const profissional = profissionais.find((item) => item.id === sessao.profissionalId)
        const cbo = cboSelecionado(profissional, sessao.cboAtendimento)
        if (especialidadesProfissional(profissional).length > 1 && !cbo) return true
        const regras = codigosCobranca.filter((item) => (
          item.convenio_id === convenioId && item.cbo === cbo
          && item.tipo_agendamento === sessao.tipo
          && (!item.unidade_id || item.unidade_id === form.unidadeId)
        ))
        return regras.length > 1 && !regras.some((item) => item.id === sessao.regraCboId)
      })
      if (pendente >= 0) {
        notify.error('Escolha a especialidade e, se necessário, o procedimento contratado da sessão ' + (pendente + 1) + '.')
        return
      }
    }
    if (step < 2) {
      if (step === 0 && (!form.unidadeId || !form.pacienteId)) {
        notify.error('Selecione a unidade e o paciente antes de continuar.')
        return
      }
      if (step === 1 && convenioTissSelecionado) {
        if (!form.tissIndicadorAcidente || !form.tissRegimeAtendimento) {
          notify.error('Preencha o indicador de acidente e o regime de atendimento TISS na agenda.')
          return
        }
        if (form.modoAgendamento !== 'personalizado') {
          if (['consulta','retorno'].includes(form.tipo) && !form.tissTipoConsulta) {
            notify.error('Selecione o tipo de consulta TISS.')
            return
          }
          if (!['consulta','retorno'].includes(form.tipo) && !tipoTissVisivel) {
            notify.error('Selecione o tipo de atendimento TISS.')
            return
          }
        } else {
          const pendente = form.sessoesPersonalizadas.findIndex((sessao) => {
            if (['consulta','retorno'].includes(sessao.tipo)) return !sessao.tissTipoConsulta
            return !(sessao.tissTipoAtendimento || (sessao.tipo === 'terapia' ? '03' : sessao.tipo === 'exame' ? '23' : ''))
          })
          if (pendente >= 0) {
            notify.error('Complete o tipo TISS da sessão ' + (pendente + 1) + '.')
            return
          }
        }
      }
      if (step === 1 && form.modoAgendamento === 'personalizado') {
        try {
          construirSessoesPersonalizadas(prepararSessoes())
        } catch (error) {
          notify.error(error.message || 'Revise as sessões selecionadas.')
          return
        }
      } else if (step === 1 && form.recorrencia === 'datas_mes' && datasSessao.length < 2) {
        notify.error('Selecione pelo menos mais uma data do mesmo mês.')
        return
      }
      setStep((current) => Math.min(2, current + 1))
      return
    }
    if (!form.unidadeId) {
      notify.error('Selecione a unidade do atendimento.')
      return
    }
    setSalvandoAgendamento(true)
    try {
      const beneficio = beneficiarios.find((item) => item.id === form.beneficiarioId)
      const resultado = await criarAgendamentoClinica({
        tenantId: tenantAtual.id,
        unidadeId: form.unidadeId,
        payload: {
          ...form,
          cboAtendimento,
          regraCboId: codigoCobrancaPrevisto?.id || '',
          convenioId: beneficio?.convenio_id || null,
          sessoesPersonalizadas: form.modoAgendamento === 'personalizado' ? prepararSessoes() : [],
        },
      })
      setNovoOpen(false)
      setForm(emptyForm)
      setStep(0)
      await carregar()
      const quantidade = Number(resultado?.quantidade || 1)
      await clinicSuccess(
        quantidade > 1 ? 'Sessões agendadas!' : 'Agendamento realizado!',
        quantidade > 1
          ? String(quantidade) + ' sessões foram incluídas na mesma série, com horários e especialistas definidos.'
          : 'O compromisso foi incluído na agenda clínica com sucesso.',
      )
    } catch (error) {
      notify.error(error.message || 'Falha ao agendar.')
    } finally {
      setSalvandoAgendamento(false)
    }
  }

  const mudarStatus = async (id, status, motivoCancelamento = null) => {
    try {
      const resultado = await atualizarStatusAgendaClinica({
        tenantId: tenantAtual.id, id, status, motivoCancelamento,
      })
      await carregar()
      if (status === 'atendido') {
        if (resultado?.faturamentoErro) {
          notify.error(resultado.faturamentoErro)
        } else if (resultado?.guiaId) {
          await clinicSuccess(
            'Sessão concluída e guia gerada!',
            'A guia TISS foi encaminhada ao Faturamento como rascunho para conferência.',
          )
        }
      }
      return true
    } catch (error) {
      notify.error(error.message || 'Falha ao atualizar agenda.')
      return false
    }
  }

  const fazerCheckin = async (id) => {
    try {
      const resultado = await checkinAgendaClinica({ tenantId: tenantAtual.id, agendaId: id })
      await carregar()
      await clinicSuccess(
        resultado?.ja_existente ? 'Atendimento já aberto' : 'Check-in realizado!',
        resultado?.codigo_atendimento
          ? 'Atendimento ' + resultado.codigo_atendimento + ' disponível no workspace clínico.'
          : 'O paciente foi marcado como presente e o atendimento está disponível.',
      )
      return true
    } catch (error) {
      notify.error(error.message || 'Falha ao realizar check-in.')
      return false
    }
  }

  const availableSlots = useMemo(() => {
    const dayKey = form.inicio ? form.inicio.slice(0, 10) : ''
    if (!form.profissionalId || !dayKey || !form.unidadeId) return []

    const profissional = profissionais.find((item) => String(item.id) === String(form.profissionalId))
    if (!profissional) return []

    const duration = durationForType(configForm, form.tipo)
    const weekday = isoWeekday(dayKey)
    const allActivePeriods = (profissional.clinica_profissional_horarios || [])
      .filter((item) => item.ativo !== false)
    const periods = allActivePeriods
      .filter((item) => Number(item.dia_semana) === weekday)
      .filter((item) => !item.unidade_id || String(item.unidade_id) === String(form.unidadeId))
      .map((item) => ({
        start: String(item.hora_inicio || '').slice(0, 5),
        end: String(item.hora_fim || '').slice(0, 5),
        step: Number(item.intervalo_minutos || configForm.agendaIntervaloMinutos),
      }))

    const activeExceptions = (profissional.clinica_profissional_excecoes_agenda || [])
      .filter((item) => item.ativo !== false)
      .filter((item) => !item.unidade_id || String(item.unidade_id) === String(form.unidadeId))

    const availableExceptionPeriods = activeExceptions
      .filter((item) => item.tipo === 'disponivel')
      .filter((item) => sameLocalDate(item.inicio, dayKey) && sameLocalDate(item.fim, dayKey))
      .map((item) => ({
        start: hhmm(item.inicio),
        end: hhmm(item.fim),
        step: configForm.agendaIntervaloMinutos,
      }))

    const effectivePeriods = [
      ...(allActivePeriods.length ? periods : [{
        start: configForm.agendaHoraInicio,
        end: configForm.agendaHoraFim,
        step: configForm.agendaIntervaloMinutos,
      }]),
      ...availableExceptionPeriods,
    ]

    const candidates = [...new Set(effectivePeriods.flatMap((period) => (
      buildAgendaSlots(period.start, period.end, period.step, duration)
    )))].sort()

    const blockedExceptions = activeExceptions.filter((item) => item.tipo !== 'disponivel')

    return candidates.filter((slot) => {
      const startValue = dayKey + 'T' + slot
      const endValue = addMinutesToLocalInput(startValue, duration)
      const start = new Date(startValue)
      const end = new Date(endValue)

      if (blockedExceptions.some((item) => new Date(item.inicio) < end && new Date(item.fim) > start)) return false

      return !agenda.some((item) => {
        if (['cancelado', 'faltou'].includes(item.status)) return false
        const sobrepoe = new Date(item.inicio) < end && new Date(item.fim || item.inicio) > start
        const conflitoProfissional = !form.encaixe
          && String(item.profissional_id || '') === String(form.profissionalId)
          && sobrepoe
        const conflitoSala = Boolean(form.salaId)
          && String(item.sala_id || '') === String(form.salaId)
          && sobrepoe
        return conflitoProfissional || conflitoSala
      })
    })
  }, [form.inicio, form.profissionalId, form.unidadeId, form.tipo, form.encaixe, form.salaId, profissionais, configForm, agenda])

  const onStartChange = (value) => {
    setForm((current) => ({
      ...current,
      inicio: value,
      fim: aplicarDuracao(value, current.tipo, current.unidadeId),
      datasMes: (current.datasMes || []).filter((day) => day.slice(0, 7) === value.slice(0, 7) && day !== value.slice(0, 10)),
    }))
  }

  const onTypeChange = (tipo) => {
    setForm((current) => ({
      ...current,
      tipo,
      regraCboId: '',
      tissTipoAtendimento: tipo === 'terapia' ? '03' : tipo === 'exame' ? '23' : '',
      tissTipoConsulta: '',
      fim: current.inicio ? aplicarDuracao(current.inicio, tipo, current.unidadeId) : '',
    }))
  }

  const onUnitChange = (unidadeId) => {
    setForm((current) => ({
      ...current,
      unidadeId,
      salaId: '',
      profissionalId: '',
      cboAtendimento: '',
      regraCboId: '',
      sessoesPersonalizadas: current.sessoesPersonalizadas.map((sessao) => ({ ...sessao, profissionalId: '', cboAtendimento: '', regraCboId: '', salaId: '' })),
      fim: current.inicio ? aplicarDuracao(current.inicio, current.tipo, unidadeId) : '',
    }))
  }

  return (
    <ClinicPage>
      <ClinicPageHeader
        title="Agenda clínica"
        description="Organize consultas, retornos, terapias, exames e procedimentos com duração configurável e disponibilidade real do profissional."
        icon={CalendarDays}
        eyebrow="Clínica › Agenda"
        meta={<ClinicStatusBadge tone="emerald">{unidadeAtual?.nome || 'Todas as unidades'}</ClinicStatusBadge>}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={loading} onClick={() => { cadastrosCache.current.limpar(); void carregar() }} className={clinicSecondaryButtonClass}>Atualizar agenda</button>
            {podeBaixa&&<button type="button" onClick={() => {setBaixaCompetencia(anchorDate.slice(0,7));setBaixaAberta(true)}}
              className={clinicSecondaryButtonClass}>
              <BaixaSequencialIcon className="h-5 w-5" /> Baixa sequencial para faturamento
            </button>}
            <button type="button" onClick={() => abrirNovo({ modoAgendamento: 'personalizado' })} className={clinicPrimaryButtonClass}>
              <Plus className="h-4 w-4" /> Agendar várias sessões
            </button>
          </div>
        }
      />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ClinicMetricCard
          label="Agendamentos no período"
          value={agenda.length}
          hint="considerando os filtros da unidade"
          icon={CalendarDays}
          tone="sky"
        />
        <ClinicMetricCard
          label="Confirmados"
          value={agenda.filter((item) => item.status === 'confirmado').length}
          hint="aguardando chegada/check-in"
          icon={CheckCircle2}
          tone="emerald"
        />
        <ClinicMetricCard
          label="Em fluxo hoje"
          value={agenda.filter((item) => formatDateKey(new Date(item.inicio))===formatDateKey(new Date()) && ['presente','atendido'].includes(item.status)).length}
          hint="check-in ou concluído hoje"
          icon={Clock3}
          tone="violet"
        />
        <ClinicMetricCard
          label="Profissionais visíveis"
          value={profissionais.length}
          hint="compatíveis com a unidade atual"
          icon={UserRound}
          tone="amber"
        />
      </section>

      <ClinicAgendaBoard
        tenantId={tenantAtual?.id}
        patientContext={pacienteQuery}
        onClearPatientContext={()=>setSearchParams(current=>{const next=new URLSearchParams(current);next.delete('paciente');next.delete('novo');return next})}
        onAutorizacaoAlterada={carregar}
        agenda={agenda}
        pacientes={pacientes}
        profissionais={profissionais}
        unidadeAtual={unidadeAtual}
        agendaConfig={agendaConfig}
        loading={loading}
        anchorDate={anchorDate}
        setAnchorDate={setAnchorDate}
        viewMode={viewMode}
        setViewMode={setViewMode}
        onCreate={(pacienteId)=>abrirNovo({pacienteId:pacientes.some(p=>p.id===pacienteId&&p.tenant_id===tenantAtual?.id)?pacienteId:''})}
        onCreateAt={(dayKey, slot, profissionalId,pacienteId) => abrirNovo({
          inicio: dayKey + 'T' + slot,
          profissionalId,
          pacienteId:pacientes.some(p=>p.id===pacienteId&&p.tenant_id===tenantAtual?.id)?pacienteId:'',
        })}
        onStatus={mudarStatus}
        onCheckin={fazerCheckin}
        codigosCobranca={codigosCobranca}
        onEspecialidade={async (agendaId, cbo, regraCboId) => {
          try {
            const atualizado = await definirEspecialidadeAgendaClinica({ tenantId: tenantAtual.id, agendaId, cbo, regraCboId })
            await carregar()
            notify.success('Especialidade do atendimento atualizada.')
            return atualizado
          } catch (error) {
            notify.error(error.message || 'Não foi possível atualizar a especialidade.')
            return null
          }
        }}
      />

      <ClinicModal
        open={baixaAberta}
        onOpenChange={(aberta) => { if (!baixaProcessando) setBaixaAberta(aberta) }}
        title="Baixa sequencial de sessões para o Faturamento TISS"
        description="Todos os agendamentos do paciente na competência. Selecione os atendimentos e vincule ou utilize suas autorizações."
        fullscreen
        footer={
          <div className="flex w-full flex-wrap items-center justify-end gap-2">
            <button type="button" disabled={baixaProcessando}
              onClick={() => setBaixaAberta(false)} className={clinicSecondaryButtonClass}>
              Fechar
            </button>
            <button type="button" onClick={vincularBaixa} disabled={baixaProcessando||baixaAuthLoading||Boolean(baixaAuthError)||!baixaPodeVincular} className={clinicSecondaryButtonClass}><VinculoAutorizacaoIcon className="h-5 w-5"/>Vincular autorizações (sem baixa)</button>
            <button type="button"
              onClick={executarBaixaSequencial}
              disabled={baixaProcessando || baixaCarregando}
              className={clinicPrimaryButtonClass}>
              {baixaProcessando
                ? `Processando ${baixaProgresso?.atual || 0}/${baixaProgresso?.total || 0} — ${baixaProgresso?.etapa || ''}`
                : `Concluir ${baixaSelecionadasAtuais.length} sessão(ões)`}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs leading-5 text-sky-900">
            A baixa registra a operação agora, preservando as datas originais das sessões.
            Não cria lote nem transmite arquivos à operadora. Cada grupo deve ter saldo compatível ou ser encaminhado expressamente para conferência.
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <ClinicFormField label="Competência do atendimento" required>
              <input type="month" value={baixaCompetencia} disabled={baixaProcessando}
                onChange={(evento) => setBaixaCompetencia(evento.target.value)}
                className={clinicFieldClass} />
            </ClinicFormField>
            <ClinicFormField label="Paciente" required>
              <ClinicCombobox value={baixaGrupoId} disabled={baixaProcessando||baixaCarregando} placeholder="Buscar paciente" options={gruposBaixa.map(g=>({value:g.id,label:g.paciente,description:g.sessoes.length+' agendamento(s)'}))} onChange={id=>{setBaixaGrupoId(id);setBaixaSelecionadas([]);setBaixaResultado(null);setBaixaFiltro('todos')}}/>
            </ClinicFormField>
          </div>
          <section className="rounded-xl border border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-slate-50 p-3">
              <label className="flex items-center gap-2 text-xs font-bold"><input type="checkbox" checked={todasBaixaSelecionadas} disabled={baixaProcessando||!baixaElegiveis.length} onChange={e=>setBaixaSelecionadas(old=>e.target.checked?[...new Set([...old,...baixaElegiveis.map(s=>s.id)])]:old.filter(id=>!baixaElegiveis.some(s=>s.id===id)))}/>Selecionar elegíveis visíveis</label>
              <span className="text-xs font-semibold">{baixaSelecionadasAtuais.length} selecionadas · {sessoesPaciente.length} agendamentos</span>
              <select className={clinicFieldClass+' max-w-[220px]'} value={baixaFiltro} onChange={e=>setBaixaFiltro(e.target.value)} disabled={baixaProcessando}><option value="todos">Todos os agendamentos</option><option value="elegiveis">Elegíveis para baixa</option><option value="autorizadas">Já lançadas e autorizadas</option><option value="vinculadas">Com vínculo</option><option value="sem_vinculo">Sem vínculo/pendentes</option></select>
            </div>
            {baixaCarregando?<p className="p-4 text-sm">Carregando sessões...</p>:!grupoBaixaAtual?<p className="p-4 text-sm text-slate-500">Selecione o paciente para ver todos os agendamentos.</p>:<div className="max-h-[42vh] overflow-auto"><table className="w-full min-w-[1050px] text-left text-xs"><thead className="sticky top-0 bg-slate-100"><tr>{['','Data / horário','Profissional','Especialidade / procedimento','Convênio / unidade','Status','Autorização / baixa'].map((l,i)=><th key={i} className="p-3">{l}</th>)}</tr></thead><tbody className="divide-y">{sessoesVisiveis.map(sessao=><tr key={sessao.id} className={baixaSelecionadas.includes(sessao.id)?'bg-blue-50':'hover:bg-slate-50'}>
              <td className="p-3"><input type="checkbox" aria-label={'Selecionar sessão '+sessao.inicio} disabled={baixaProcessando||!sessaoElegivelBaixa(sessao)} checked={baixaSelecionadas.includes(sessao.id)} onChange={e=>setBaixaSelecionadas(old=>e.target.checked?[...new Set([...old,sessao.id])]:old.filter(id=>id!==sessao.id))}/></td>
              <td className="whitespace-nowrap p-3 font-semibold">{new Date(sessao.inicio).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'})}</td>
              <td className="p-3"><div>{sessao.clinica_profissionais?.nome||'—'}</div>{sessao.clinica_profissionais?.supervisor?.nome&&<div className="text-[10px] text-violet-700">Supervisão: {sessao.clinica_profissionais.supervisor.nome}</div>}</td>
              <td className="p-3"><div className="font-semibold">{sessao.especialidade_atendimento||appointmentTypes[sessao.tipo]||sessao.tipo}</div><div className="text-slate-500">{[sessao.codigo_tabela_previsto,sessao.codigo_tuss_previsto,sessao.descricao_procedimento_previsto].filter(Boolean).join(' · ')||'Sem procedimento previsto'}</div></td>
              <td className="p-3">{sessao.convenios?.nome||'—'}<div className="text-slate-500">{sessao.unidades?.nome||'—'}</div></td>
              <td className="p-3">{sessao.status}</td>
              <td className="p-3"><span className={sessao.baixa_autorizada?'text-emerald-700':sessao.autorizacao_guia_compartilhada_id?'text-blue-700':'text-slate-600'}>{motivoBloqueioBaixa(sessao)||(sessao.autorizacao_guia_compartilhada_id?'Vinculada · saldo reservado':sessao.baixa_materializada?'Lançada · conferir cobertura':'Sem vínculo')}</span>{sessao.baixa_erro&&<p className="text-rose-700">{sessao.baixa_erro}</p>}</td>
            </tr>)}</tbody></table>{!sessoesVisiveis.length&&<p className="p-4 text-xs text-slate-500">Nenhum agendamento neste filtro.</p>}</div>}
          </section>
          <section className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/40 p-3">
            <div className="flex flex-wrap justify-between gap-2"><h3 className="flex items-center gap-2 text-sm font-bold"><VinculoAutorizacaoIcon className="h-5 w-5 text-teal-700"/>Autorizações por sessão selecionada</h3>{grupoBaixaAtual&&<Link className={clinicSecondaryButtonClass} to={clinicPatientLink('/clinica/pacientes',grupoBaixaAtual.id,{secao:'autorizacoes'})}>Consultar autorizações do paciente</Link>}</div>
            {baixaAuthLoading?<p className="text-xs">Consultando datas, procedimentos e saldo...</p>:baixaAuthError?<p role="alert" className="text-xs text-rose-700">{baixaAuthError}</p>:!baixaPlano.length?<p className="text-xs text-slate-500">Cada sessão é conferida separadamente. Assim, sessões do mesmo procedimento podem usar guias diferentes, conforme a data, o saldo e a cobertura.</p>:baixaPlano.map(g=><div key={g.id} className="space-y-2 rounded-xl border bg-white p-3"><div className="flex flex-wrap justify-between gap-2"><div><p className="font-bold text-sm">Sessão {new Date(g.sessao.inicio).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'})} · {g.tabela}/{g.codigo} · {g.descricao||'Procedimento'}</p><p className="text-xs text-slate-500">{g.convenio} · {g.unidade} · {g.sessao.clinica_profissionais?.nome||'Profissional não informado'}{g.sessao.clinica_profissionais?.supervisor?.nome?` · Supervisão: ${g.sessao.clinica_profissionais.supervisor.nome}`:''} · {hhmm(g.sessao.inicio)}</p></div></div>
              <div className="overflow-hidden rounded-lg border border-slate-300 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 bg-slate-100 px-3 py-2">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-700">Planilha de autorizações · selecione uma linha</p>
                  <span className="text-[11px] text-slate-500">{g.opcoes.length} opção(ões) compatível(is)</span>
                </div>
                <div className="max-w-full overflow-x-auto">
                  <table className="w-full min-w-[980px] border-collapse text-left text-[11px] tabular-nums">
                    <thead className="sticky top-0 bg-slate-200 text-slate-700">
                      <tr>{['Selecionar','Origem / guia','Autorizadas','Utilizadas','Reservadas','Saldo livre','Validade','Início cobertura','Fim cobertura'].map((col,i)=><th key={col} className={`border border-slate-300 px-2.5 py-2 font-bold ${i===0?'w-20 text-center':''}`}>{col}</th>)}</tr>
                    </thead>
                    <tbody>
                      {g.opcoes.map((a,index)=><tr key={a.opcao_id} className={`transition-colors ${g.escolha===a.opcao_id?'bg-blue-100 ring-1 ring-inset ring-blue-400':index%2?'bg-slate-50':'bg-white'} hover:bg-blue-50`}>
                        <td className="border border-slate-200 px-2 py-2 text-center"><input type="radio" name={`autorizacao-${g.id}`} aria-label={`Selecionar autorização ${a.numero_guia_operadora}`} checked={g.escolha===a.opcao_id} disabled={baixaProcessando} onChange={()=>{setBaixaAuthId(old=>({...old,[g.id]:a.opcao_id}));setBaixaDeclaracao(false)}} className="h-4 w-4 accent-blue-700"/></td>
                        <td className="border border-slate-200 px-2.5 py-2"><div className="font-bold text-slate-900">{a.numero_guia_operadora||'Guia sem número'}</div><div className="mt-0.5 text-[10px] text-slate-500">{a.previa_id?'Antecipada':'TISS'}</div></td>
                        {[a.autorizadas,a.utilizadas,a.reservadas,a.saldo].map((v,i)=><td key={i} className={`border border-slate-200 px-2.5 py-2 text-right ${i===3?'font-extrabold text-emerald-700':'font-semibold text-slate-700'}`}>{v??'—'}</td>)}
                        <td className="whitespace-nowrap border border-slate-200 px-2.5 py-2">{a.validade_ate||'—'}</td>
                        <td className="whitespace-nowrap border border-slate-200 px-2.5 py-2">{a.cobertura_inicio||'—'}</td>
                        <td className="whitespace-nowrap border border-slate-200 px-2.5 py-2">{a.cobertura_fim||'—'}</td>
                      </tr>)}
                      {g.podePendente&&<tr className={g.escolha==='pendente'?'bg-amber-100':'bg-amber-50/60'}>
                        <td className="border border-slate-200 px-2 py-2 text-center"><input type="radio" name={`autorizacao-${g.id}`} aria-label="Encaminhar para conferência de cobertura" checked={g.escolha==='pendente'} disabled={baixaProcessando} onChange={()=>{setBaixaAuthId(old=>({...old,[g.id]:'pendente'}));setBaixaDeclaracao(false)}} className="h-4 w-4 accent-amber-600"/></td>
                        <td colSpan={8} className="border border-slate-200 px-2.5 py-2 font-semibold text-amber-900">Sem vínculo — encaminhar para conferência da cobertura no faturamento</td>
                      </tr>}
                      {!g.opcoes.length&&!g.podePendente&&<tr><td colSpan={9} className="border border-slate-200 px-3 py-4 text-center text-slate-500">Nenhuma autorização compatível com esta sessão.</td></tr>}
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-300 bg-slate-50 px-3 py-2 text-[10px] text-slate-600">
                  <span>Seleção atual: <strong className="text-slate-900">{g.autorizacao?.numero_guia_operadora|| (g.escolha==='pendente'?'Conferência de cobertura':'Nenhuma')}</strong></span>
                  <span>Saldo livre = autorizadas − utilizadas − reservadas</span>
                </div>
              </div>
              {g.autorizacao?.previa_id&&<p className="text-xs text-blue-800">Autorização antecipada: o vínculo operacional será ativado na baixa da primeira sessão real. Não cria atendimento fictício.</p>}{!g.opcoes.length&&<p className="text-xs text-amber-800">Nenhuma autorização compatível com esta sessão. Confira o período de cobertura, validade e saldo, ou reduza a seleção.</p>}
            </div>)}
            <p className="text-xs text-slate-500">A autorização é escolhida individualmente por sessão. É permitido combinar guias diferentes no mesmo paciente e procedimento; cada baixa revalida no servidor a cobertura, a validade e o saldo. Vincular sem baixa exige autorização TISS existente e sessões sem check-in.</p>
          </section>
          <label className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <input type="checkbox" checked={baixaDeclaracao} disabled={baixaProcessando}
              onChange={(evento) => setBaixaDeclaracao(evento.target.checked)}
              className="mt-0.5 h-4 w-4" />
            Confirmo que todas as sessões selecionadas foram efetivamente realizadas e conferi a autorização ou a necessidade de regularização.
          </label>
          {baixaProgresso && baixaProcessando && (
            <p className="rounded-lg bg-blue-50 p-3 text-xs text-blue-800" aria-live="polite">
              {baixaProgresso.atual}/{baixaProgresso.total} · {baixaProgresso.etapa}
            </p>
          )}
          {baixaResultado && (
            <div className="rounded-xl border border-slate-200 p-3 text-sm">
              <p className="font-bold text-slate-900">
                {baixaResultado.processadas} processada(s) · {baixaResultado.falhas.length} falha(s)
                {' · '}{baixaResultado.pendentesCobertura} para conferência da cobertura
                {baixaResultado.guiaPrincipal&&` · Autorização ativada na guia ${baixaResultado.guiaPrincipal}`}{baixaResultado.consolidacao && ` · 1 guia SP/SADT consolidada com ${baixaResultado.consolidacao.itens_total} itens`}
                {baixaResultado.consolidacaoErro && ' · Consolidação pendente'}
              </p>
              <p className="mt-1 text-xs text-slate-600">Lançamentos no Faturamento TISS, aguardando validação e montagem do lote.</p><button type="button" className={clinicSecondaryButtonClass} disabled={baixaProcessando} onClick={()=>setBaixaRevisao(v=>v+1)}>Atualizar sessões e autorizações</button>
              {baixaResultado.falhas.length > 0 && (
                <ul className="mt-2 max-h-36 list-disc space-y-1 overflow-y-auto pl-5 text-xs text-rose-700">
                  {baixaResultado.falhas.map((erro) => (
                    <li key={erro.id}>{erro.data} · {erro.motivo}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </ClinicModal>

      {baixaProcessando&&(()=>{
        const total=Math.max(1,Number(baixaProgresso?.total)||1)
        const atual=Math.max(0,Math.min(total,Number(baixaProgresso?.atual)||0))
        const percentual=Math.round((atual/total)*100)
        return <div role="dialog" aria-modal="true" aria-labelledby="baixa-progress-title" aria-describedby="baixa-progress-description" className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md overflow-hidden rounded-3xl border border-white/70 bg-white shadow-[0_30px_100px_rgba(2,6,23,.38)] animate-in fade-in zoom-in-95 duration-200">
            <div className="h-1.5 w-full overflow-hidden bg-slate-100"><div className="h-full bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 transition-all duration-500" style={{width:percentual+'%'}}/></div>
            <div className="px-7 py-8 text-center">
              <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-blue-50 ring-8 ring-blue-50/60">
                <div className="h-12 w-12 animate-spin rounded-full border-[5px] border-blue-100 border-t-blue-600"/>
              </div>
              <p className="text-[11px] font-extrabold uppercase tracking-[.18em] text-blue-700">MedSync · Faturamento TISS</p>
              <h2 id="baixa-progress-title" className="mt-2 text-xl font-extrabold tracking-tight text-slate-950">Processamento em andamento</h2>
              <p id="baixa-progress-description" className="mt-2 min-h-10 text-sm leading-5 text-slate-500">{baixaProgresso?.etapa||'Preparando processamento seguro...'}</p>
              <div className="mt-6 flex items-end justify-between text-sm"><span className="font-semibold text-slate-600">Progresso</span><strong className="text-2xl tabular-nums text-blue-700">{percentual}%</strong></div>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-100 shadow-inner"><div className="h-full rounded-full bg-gradient-to-r from-sky-500 to-indigo-600 transition-all duration-500 ease-out" style={{width:percentual+'%'}}/></div>
              <p className="mt-3 text-xs font-semibold tabular-nums text-slate-500">{atual} de {total} sessões/grupos processados</p>
              <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-left text-xs leading-5 text-amber-900"><strong>Não feche esta janela.</strong> Aguarde a conclusão para evitar repetir operações já lançadas.</div>
            </div>
          </div>
        </div>
      })()}
      <ClinicModal
        open={novoOpen}
        onOpenChange={setNovoOpen}
        title="Novo agendamento"
        description="Escolha um horário individual ou monte várias sessões com data, hora e especialista próprios."
        size="xl"
        footer={
          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={() => step > 0 ? setStep(step - 1) : setNovoOpen(false)} className={clinicSecondaryButtonClass}>
              {step > 0 ? 'Voltar' : 'Cancelar'}
            </button>
            <button type="submit" form="clinic-new-appointment" disabled={salvandoAgendamento} className={clinicPrimaryButtonClass}>
              {salvandoAgendamento ? 'Salvando...' : step < 2 ? 'Continuar' : form.modoAgendamento === 'personalizado' ? 'Salvar todas as sessões' : 'Salvar agendamento'}
            </button>
          </div>
        }
      >
        <div className="space-y-6">
          <ClinicStepper steps={steps} current={step} onChange={(index) => index < step && setStep(index)} />
          <form id="clinic-new-appointment" onSubmit={criar}>
            {step === 0 && (
              <div className="space-y-4">
                <ClinicFormHint>
                  Escolha a unidade e o paciente. O convênio é opcional e pode ser deixado como particular.
                </ClinicFormHint>
                <ClinicFormSection title="Paciente e unidade" description="Identificação de onde e para quem o atendimento será agendado." tone="blue">
                  <ClinicFormGrid>
                    <ClinicFormField label="Unidade" required>
                      <ClinicCombobox
                        required
                        disabled={Boolean(unidadeAtual?.id)}
                        value={form.unidadeId}
                        onChange={(value) => onUnitChange(value)}
                        placeholder="Selecione a unidade"
                        searchPlaceholder="Digite o nome da unidade..."
                        options={unidades.filter((item) => item.status !== 'inativo').map((item) => ({
                          value: item.id,
                          label: item.nome,
                          description: [item.cidade, item.uf].filter(Boolean).join(' · '),
                        }))}
                      />
                    </ClinicFormField>
                    <ClinicFormField label="Paciente" required>
                      <ClinicCombobox
                        required
                        value={form.pacienteId}
                        onChange={(value) => setForm({ ...form, pacienteId: value, beneficiarioId: '', regraCboId: '', sessoesPersonalizadas: form.sessoesPersonalizadas.map((sessao) => ({ ...sessao, regraCboId: '' })) })}
                        placeholder="Selecione o paciente"
                        searchPlaceholder="Digite nome, CPF ou prontuário..."
                        emptyText="Nenhum paciente encontrado."
                        options={pacientes.map((item) => ({
                          value: item.id,
                          label: item.nome,
                          description: [item.cpf ? 'CPF ' + item.cpf : '', item.numero_prontuario ? 'Prontuário ' + item.numero_prontuario : ''].filter(Boolean).join(' · '),
                        }))}
                      />
                    </ClinicFormField>
                    <ClinicFormField label="Convênio / carteira" className="md:col-span-2">
                      <ClinicCombobox
                        value={form.beneficiarioId}
                        onChange={(value) => setForm({ ...form, beneficiarioId: value, regraCboId: '', sessoesPersonalizadas: form.sessoesPersonalizadas.map((sessao) => ({ ...sessao, regraCboId: '' })) })}
                        placeholder="Particular / sem carteira selecionada"
                        searchPlaceholder="Digite convênio, plano ou carteirinha..."
                        options={beneficiosPaciente.map((item) => ({
                          value: item.id,
                          label: item.convenios?.nome || 'Convênio',
                          description: [item.plano, item.numero_carteira].filter(Boolean).join(' · '),
                        }))}
                      />
                    </ClinicFormField>
                  </ClinicFormGrid>
                </ClinicFormSection>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <div className="grid gap-2 rounded-xl border border-indigo-100 bg-indigo-50/50 p-3 sm:grid-cols-2">
                  <button type="button"
                    onClick={() => setForm((current) => ({ ...current, modoAgendamento: 'padrao' }))}
                    className={'rounded-lg border px-3 py-3 text-left text-xs font-bold ' + (form.modoAgendamento === 'padrao' ? 'border-indigo-500 bg-white text-indigo-800 shadow-sm' : 'border-slate-200 text-slate-600 hover:bg-white')}>
                    Agendamento simples / recorrente
                    <span className="mt-1 block text-[11px] font-normal">Mesmo especialista e horário, com opção semanal ou quinzenal.</span>
                  </button>
                  <button type="button"
                    onClick={() => setForm((current) => ({
                      ...current,
                      modoAgendamento: 'personalizado',
                      sessoesPersonalizadas: current.sessoesPersonalizadas.length
                        ? current.sessoesPersonalizadas.map((sessao, index) => index === 0 && !sessao.data && current.inicio
                          ? { ...sessao, data: current.inicio.slice(0, 10), horario: current.inicio.slice(11, 16), profissionalId: current.profissionalId || '', tipo: current.tipo, salaId: current.salaId }
                          : sessao)
                        : [{ id: 'sessao-inicial', data: current.inicio.slice(0, 10), horario: current.inicio.slice(11, 16), profissionalId: current.profissionalId || '', tipo: current.tipo, salaId: current.salaId, observacao: '' }],
                    }))}
                    className={'rounded-lg border px-3 py-3 text-left text-xs font-bold ' + (form.modoAgendamento === 'personalizado' ? 'border-indigo-500 bg-white text-indigo-800 shadow-sm' : 'border-slate-200 text-slate-600 hover:bg-white')}>
                    Vários agendamentos personalizados
                    <span className="mt-1 block text-[11px] font-normal">Escolha a data, o horário e o especialista de cada sessão do paciente.</span>
                  </button>
                </div>
                {form.modoAgendamento === 'personalizado' ? (
                  <ClinicCustomSessionsEditor
                    sessoes={form.sessoesPersonalizadas}
                    onChange={(novasSessoes) => setForm((current) => ({ ...current, sessoesPersonalizadas: novasSessoes }))}
                    profissionais={profissionaisDisponiveis}
                    salas={salas}
                    codigosCobranca={codigosCobranca}
                    convenioId={beneficiosPaciente.find((item) => item.id === form.beneficiarioId)?.convenio_id || null}
                    unidadeId={form.unidadeId}
                    config={configForm}
                  />
                ) : (
                  <>
                <ClinicFormSection title="Profissional e horário" description="A duração e os horários livres respeitam a configuração da unidade e a escala do profissional." tone="blue">
                <ClinicFormGrid columns={3}>
                  <ClinicFormField label="Profissional" required>
                    <ClinicCombobox
                      required
                      value={form.profissionalId}
                      onChange={(value) => setForm({ ...form, profissionalId: value, cboAtendimento: '', regraCboId: '' })}
                      placeholder="Selecione o profissional"
                      searchPlaceholder="Digite nome, especialidade, conselho ou CBO..."
                      options={profissionaisDisponiveis.map((item) => ({
                        value: item.id,
                        label: item.nome,
                        description: [item.especialidade, item.cbo ? 'CBO ' + item.cbo : '', item.conselho ? item.conselho + ' ' + (item.numero_conselho || '') : ''].filter(Boolean).join(' · '),
                      }))}
                    />
                  </ClinicFormField>

                  {opcoesEspecialidade.length > 0 && (
                    <ClinicFormField label="Especialidade do atendimento" required={opcoesEspecialidade.length > 1}>
                      <select className={clinicFieldClass} required={opcoesEspecialidade.length > 1} value={cboAtendimento || ''} onChange={(event) => setForm((current) => ({ ...current, cboAtendimento: event.target.value, regraCboId: '' }))}>
                        <option value="">Selecione a especialidade</option>
                        {opcoesEspecialidade.map((item) => <option key={item.cbo} value={item.cbo}>{item.especialidade || item.cbo} · CBO {item.cbo}</option>)}
                      </select>
                    </ClinicFormField>
                  )}
                  <ClinicFormField label="Sala / consultório">
                    <ClinicCombobox
                      value={form.salaId}
                      onChange={(value) => setForm({ ...form, salaId: value })}
                      disabled={!salas.length}
                      placeholder={salas.length ? 'Sem sala específica' : 'Cadastre salas nesta unidade'}
                      searchPlaceholder="Buscar sala, consultório ou código..."
                      options={salas.map((sala) => ({
                        value: sala.id,
                        label: sala.codigo + ' · ' + sala.nome,
                        description: [sala.tipo, 'Capacidade ' + sala.capacidade, sala.acessivel ? 'Acessível' : ''].filter(Boolean).join(' · '),
                      }))}
                    />
                  </ClinicFormField>

                  <ClinicFormField label="Tipo de atendimento">
                    <ClinicCombobox
                      value={form.tipo}
                      onChange={(value) => onTypeChange(value)}
                      searchPlaceholder="Digite o tipo de atendimento..."
                      options={Object.entries(appointmentTypes).map(([value, label]) => ({ value, label }))}
                    />
                  </ClinicFormField>

                  <ClinicFormField label="Duração configurada">
                    <div className="flex h-[42px] items-center rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700">
                      {durationForType(configForm, form.tipo)} minutos
                    </div>
                  </ClinicFormField>

                  <ClinicFormField label="Início" required className="md:col-span-2">
                    <input required type="datetime-local" className={clinicFieldClass} value={form.inicio} onChange={(event) => onStartChange(event.target.value)} />
                  </ClinicFormField>

                  <ClinicFormField label="Término automático">
                    <input readOnly type="datetime-local" className={clinicFieldClass + ' bg-slate-50'} value={form.fim} />
                  </ClinicFormField>

                  <ClinicFormField label="Recorrência">
                    <ClinicCombobox
                      disabled={form.encaixe}
                      value={form.recorrencia}
                      onChange={(value) => setForm({
                        ...form,
                        recorrencia: value,
                        repeticoes: ['nenhuma','datas_mes'].includes(value) ? '1' : (form.repeticoes === '1' ? '4' : form.repeticoes),
                        datasMes: value === 'datas_mes' ? form.datasMes : [],
                      })}
                      options={[
                        { value: 'nenhuma', label: 'Sem recorrência' },
                        { value: 'semanal', label: 'Semanal' },
                        { value: 'quinzenal', label: 'Quinzenal' },
                        { value: 'datas_mes', label: 'Várias datas no mesmo mês' },
                      ]}
                    />
                  </ClinicFormField>

                  <ClinicFormField label="Ocorrências">
                    <input
                      type="number"
                      min="1"
                      max="52"
                      disabled={form.recorrencia === 'nenhuma' || form.recorrencia === 'datas_mes'}
                      className={clinicFieldClass}
                      value={form.repeticoes}
                      onChange={(event) => setForm({ ...form, repeticoes: event.target.value })}
                    />
                  </ClinicFormField>


                  {form.recorrencia === 'datas_mes' && (
                    <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 md:col-span-2 xl:col-span-3">
                      <p className="text-xs font-bold text-indigo-900">Sessões múltiplas no mesmo mês</p>
                      <p className="mt-1 text-[11px] text-indigo-800">
                        O primeiro horário é repetido nas datas escolhidas. Cada sessão será validada para paciente, profissional, sala e escala; se existir conflito, nenhuma será criada.
                      </p>
                      {form.inicio ? (
                        <>
                          <div className="mt-3 flex flex-wrap items-end gap-2">
                            <label className="min-w-[175px] flex-1 space-y-1 text-[11px] font-semibold text-indigo-900">
                              Outra data em {mesSelecionado}
                              <input type="date" className={clinicFieldClass} min={mesSelecionado + '-01'} max={dataFinalMes} value={novaDataMes}
                                onChange={(event) => setNovaDataMes(event.target.value)}/>
                            </label>
                            <button type="button" onClick={adicionarDataMes} className={clinicSecondaryButtonClass}>Adicionar data</button>
                          </div>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {datasSessao.map((data) => (
                              <span key={data} className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-indigo-800">
                                {data.split('-').reverse().join('/')} {data === dataInicialMes ? '(inicial)' : ''}
                                {data !== dataInicialMes && (
                                  <button type="button" aria-label={'Remover ' + data} className="text-rose-600" onClick={() => setForm((current) => ({
                                    ...current, datasMes: current.datasMes.filter((day) => day !== data),
                                  }))}>×</button>
                                )}
                              </span>
                            ))}
                          </div>
                          <p className="mt-2 text-xs font-bold text-indigo-700">{datasSessao.length} sessões selecionadas</p>
                        </>
                      ) : <p className="mt-2 text-xs text-amber-700">Defina primeiro a data e o horário inicial.</p>}
                    </div>
                  )}

                  {form.profissionalId && (
                    <div className="md:col-span-2 xl:col-span-3 space-y-2">
                      {regrasCobrancaDisponiveis.length > 1 && (
                        <ClinicFormField label="Procedimento de cobrança (operadora e CBO)" required>
                          <select required className={clinicFieldClass} value={form.regraCboId}
                            onChange={(event) => setForm((current) => ({ ...current, regraCboId: event.target.value }))}>
                            <option value="">Selecione o serviço contratado</option>
                            {regrasCobrancaDisponiveis.map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.codigo_tabela} · {item.codigo_tuss} — {item.descricao}
                              </option>
                            ))}
                          </select>
                        </ClinicFormField>
                      )}
                      {codigoCobrancaPrevisto ? (
                        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                          Procedimento previsto: <strong>{codigoCobrancaPrevisto.codigo_tabela} · {codigoCobrancaPrevisto.codigo_tuss} · {codigoCobrancaPrevisto.descricao}</strong>.
                          Regra do convênio e CBO; será lançado após o check-in e a conclusão da sessão, com preço contratual.
                        </p>
                      ) : (
                        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                          {regrasCobrancaDisponiveis.length > 1 ? 'Selecione o procedimento específico para este CBO.' : 'Não existe código de cobrança parametrizado para o convênio, CBO e tipo desta agenda.'}
                          Configure em Clínica › Convênios › Códigos de cobrança › CBO. O agendamento será permitido, mas não gerará lançamento automático sem o vínculo.
                        </p>
                      )}
                    </div>
                  )}

                  <ClinicFormField label="Encaixe">
                    <label className="flex h-[42px] items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={form.encaixe}
                        onChange={(event) => setForm({
                          ...form,
                          encaixe: event.target.checked,
                          motivoEncaixe: event.target.checked ? form.motivoEncaixe : '',
                          recorrencia: 'nenhuma',
                          repeticoes: '1',
                          datasMes: [],
                        })}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600"
                      />
                      Permitir encaixe no horário do profissional
                    </label>
                  </ClinicFormField>

                  {form.encaixe && (
                    <ClinicFormField label="Motivo do encaixe" required className="md:col-span-2">
                      <input
                        required
                        className={clinicFieldClass}
                        placeholder="Ex.: retorno prioritário, orientação do profissional..."
                        value={form.motivoEncaixe}
                        onChange={(event) => setForm({ ...form, motivoEncaixe: event.target.value })}
                      />
                    </ClinicFormField>
                  )}

                  <ClinicFormField label="Observação" className="md:col-span-2 xl:col-span-3">
                    <input className={clinicFieldClass} placeholder="Observação do agendamento" value={form.observacao} onChange={(event) => setForm({ ...form, observacao: event.target.value })} />
                  </ClinicFormField>
                </ClinicFormGrid>
                </ClinicFormSection>

                {form.profissionalId && form.inicio && (
                  <div className="rounded-xl border border-sky-100 bg-sky-50/50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-900">Horários disponíveis</p>
                        <p className="mt-0.5 text-[10px] text-slate-500">{form.encaixe ? 'Encaixe permite selecionar horários já ocupados do profissional, mantendo escala e indisponibilidades.' : 'Gerados pela escala do profissional, unidade e duração do atendimento.'}</p>
                      </div>
                      <ClinicStatusBadge tone={availableSlots.length ? 'emerald' : 'amber'}>{availableSlots.length} horários</ClinicStatusBadge>
                    </div>
                    <div className="mt-3 flex max-h-36 flex-wrap gap-2 overflow-auto">
                      {availableSlots.map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => onStartChange(form.inicio.slice(0, 10) + 'T' + slot)}
                          className={'rounded-lg border px-3 py-2 text-xs font-bold transition ' + (form.inicio.slice(11, 16) === slot ? 'border-blue-500 bg-[#0757f2] text-white' : 'border-sky-200 bg-white text-sky-700 hover:border-blue-400')}
                        >
                          {slot}
                        </button>
                      ))}
                      {!availableSlots.length && <p className="text-xs text-amber-700">{form.encaixe ? 'Nenhum horário compatível com a escala do profissional nessa data.' : 'Nenhum horário livre encontrado nessa data. Ative Encaixe se houver autorização para sobreposição.'}</p>}
                    </div>
                  </div>
                )}
                  </>
                )}
                {convenioTissSelecionado && (
                  <ClinicFormSection
                    title="Cabeçalho TISS do agendamento"
                    description="Preencha agora os campos obrigatórios. Eles serão herdados pelo atendimento após o check-in e pela guia de faturamento."
                    tone="blue"
                  >
                    <ClinicFormGrid columns={3}>
                      <ClinicFormField label="Indicador de acidente" required>
                        <ClinicCombobox
                          required
                          value={form.tissIndicadorAcidente}
                          onChange={(value) => setForm((current) => ({ ...current, tissIndicadorAcidente: value }))}
                          placeholder="Selecione o indicador"
                          options={TISS_INDICADOR_ACIDENTE.map((opcao) => ({ value: opcao.value, label: opcao.label }))}
                        />
                      </ClinicFormField>
                      <ClinicFormField label="Regime de atendimento" required>
                        <ClinicCombobox
                          required
                          value={form.tissRegimeAtendimento}
                          onChange={(value) => setForm((current) => ({ ...current, tissRegimeAtendimento: value }))}
                          placeholder="Selecione o regime"
                          options={TISS_REGIME_ATENDIMENTO.filter((opcao) => !opcao.disabled).map((opcao) => ({ value: opcao.value, label: opcao.label }))}
                        />
                      </ClinicFormField>
                      {form.modoAgendamento !== 'personalizado' && (
                        ['consulta','retorno'].includes(form.tipo) ? (
                          <ClinicFormField label="Tipo de consulta TISS" required>
                            <ClinicCombobox
                              required
                              value={form.tissTipoConsulta}
                              onChange={(value) => setForm((current) => ({ ...current, tissTipoConsulta: value }))}
                              placeholder="Selecione o tipo de consulta"
                              options={TISS_TIPO_CONSULTA.map((opcao) => ({ value: opcao.value, label: opcao.label }))}
                            />
                          </ClinicFormField>
                        ) : (
                          <ClinicFormField label="Tipo de atendimento TISS" required>
                            <ClinicCombobox
                              required
                              value={tipoTissVisivel}
                              onChange={(value) => setForm((current) => ({ ...current, tissTipoAtendimento: value }))}
                              placeholder="Selecione o tipo TISS"
                              options={TISS_TIPO_ATENDIMENTO.map((opcao) => ({ value: opcao.value, label: opcao.label }))}
                            />
                          </ClinicFormField>
                        )
                      )}
                    </ClinicFormGrid>
                    <ClinicFormHint>
                      Para sessões de terapia, o tipo SP/SADT sugerido é 03 · Outras Terapias; para exames, 23 · Exame.
                      Em agendamentos personalizados, o tipo TISS é definido individualmente em cada sessão.
                      O indicador inicia em 9 · Não acidente e o regime em 01 · Ambulatorial. Se houver acidente, altere o indicador para a opção correta.
                    </ClinicFormHint>
                  </ClinicFormSection>
                )}
              </div>
            )}

            {step === 2 && (
              <div className="grid gap-4 lg:grid-cols-2">
                {convenioTissSelecionado && (
                  <div className="lg:col-span-2 rounded-xl border border-blue-200 bg-blue-50/60 p-3 text-xs text-blue-900">
                    <strong>Cabeçalho TISS definido na agenda:</strong>{' '}
                    {TISS_INDICADOR_ACIDENTE.find((o) => o.value === form.tissIndicadorAcidente)?.label}
                    {' · '}
                    {TISS_REGIME_ATENDIMENTO.find((o) => o.value === form.tissRegimeAtendimento)?.label}
                    {form.modoAgendamento === 'personalizado'
                      ? ' · Tipo de atendimento informado em cada sessão'
                      : ' · ' + (
                        ['consulta','retorno'].includes(form.tipo)
                          ? TISS_TIPO_CONSULTA.find((o) => o.value === form.tissTipoConsulta)?.label
                          : TISS_TIPO_ATENDIMENTO.find((o) => o.value === tipoTissVisivel)?.label
                      )}
                  </div>
                )}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Paciente e unidade</p>
                  <p className="mt-2 text-lg font-bold text-slate-950">{pacientes.find((item) => item.id === form.pacienteId)?.nome || 'Paciente não selecionado'}</p>
                  <p className="mt-1 text-sm text-slate-500">{unidades.find((item) => String(item.id) === String(form.unidadeId))?.nome || 'Unidade não selecionada'}</p>
                  <p className="mt-1 text-xs text-slate-400">{beneficiosPaciente.find((item) => item.id === form.beneficiarioId)?.convenios?.nome || 'Particular / sem convênio selecionado'}</p>
                </div>
                {form.modoAgendamento === 'personalizado' ? (
                  <div className="rounded-2xl border border-sky-100 bg-gradient-to-br from-sky-50 to-indigo-50 p-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-sky-600">
                      Sessões personalizadas
                    </p>
                    <p className="mt-2 text-sm font-bold text-indigo-900">
                      {form.sessoesPersonalizadas.length} sessões do mesmo paciente
                    </p>
                    <div className="mt-3 max-h-72 space-y-2 overflow-y-auto">
                      {[...form.sessoesPersonalizadas].sort((a,b) => (a.data + a.horario).localeCompare(b.data + b.horario)).map((sessao) => {
                        const profissional = profissionais.find((p) => p.id === sessao.profissionalId)
                        const convenioId = beneficiosPaciente.find((b) => b.id === form.beneficiarioId)?.convenio_id
                        const regra = codigosCobranca.find((c) => (
                          c.convenio_id === convenioId && c.cbo === cboSelecionado(profissional, sessao.cboAtendimento) && c.tipo_agendamento === sessao.tipo && (!c.unidade_id || c.unidade_id === form.unidadeId) && (!sessao.regraCboId || sessao.regraCboId === c.id)
                        ))
                        return (
                          <div key={sessao.id} className="rounded-lg border border-indigo-100 bg-white px-3 py-2">
                            <p className="text-xs font-bold text-slate-900">
                              {sessao.data.split('-').reverse().join('/')} às {sessao.horario}
                            </p>
                            <p className="text-xs text-slate-700">
                              {profissional?.nome || 'Especialista não informado'}{profissional?.supervisor_id ? ` · Estagiário supervisionado por ${profissionais.find((item) => item.id === profissional.supervisor_id)?.nome || 'supervisor não localizado'}` : ''} · {especialidadesProfissional(profissional).find((item) => item.cbo === cboSelecionado(profissional, sessao.cboAtendimento))?.especialidade || 'Especialidade não informada'} · {appointmentTypes[sessao.tipo]}
                            </p>
                            <p className="mt-1 text-[11px] text-slate-500">
                              {durationForType(configForm, sessao.tipo)} min · {regra ? 'TUSS ' + regra.codigo_tuss : 'Cobrança pendente por convênio/CBO'}
                            </p>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ) : (
                <div className="rounded-2xl border border-sky-100 bg-gradient-to-br from-sky-50 to-indigo-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-sky-600">Agendamento</p>
                  <p className="mt-2 text-lg font-bold text-slate-950">{form.inicio ? new Date(form.inicio).toLocaleString('pt-BR') : 'Data não informada'}</p>
                  <p className="mt-1 text-sm text-slate-500">{profissionais.find((item) => item.id === form.profissionalId)?.nome || 'Profissional não selecionado'}{profissionais.find((item) => item.id === form.profissionalId)?.supervisor_id ? ` · Supervisão: ${profissionais.find((item) => item.id === profissionais.find((p) => p.id === form.profissionalId)?.supervisor_id)?.nome || 'não definida'}` : ''} · {appointmentTypes[form.tipo] || form.tipo}</p>
                  <p className="mt-1 text-xs font-semibold text-slate-700">Especialidade: {opcoesEspecialidade.find((item) => item.cbo === cboAtendimento)?.especialidade || 'Não informada'}</p>
                  <p className="mt-1 text-xs text-slate-500">Sala: {salas.find((sala) => sala.id === form.salaId)?.nome || 'Sem sala específica'}</p>
                  <p className="mt-2 text-xs font-semibold text-[#0757f2]">{durationForType(configForm, form.tipo)} minutos · término {form.fim ? hhmm(form.fim) : 'automático'}</p>
                  {form.encaixe && (
                    <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-700">
                      Encaixe · {form.motivoEncaixe || 'motivo não informado'}
                    </p>
                  )}
                  {form.recorrencia !== 'nenhuma' && (
                    <p className="mt-2 text-xs font-semibold text-[#0757f2]">
                      {form.recorrencia === 'datas_mes'
                        ? datasSessao.length + ' sessões em ' + mesSelecionado
                        : form.repeticoes + ' ocorrências · ' + (form.recorrencia === 'quinzenal' ? 'a cada 14 dias' : 'a cada 7 dias')}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-slate-600">
                    {codigoCobrancaPrevisto
                      ? 'Cobrança prevista: ' + codigoCobrancaPrevisto.codigo_tabela + ' · ' + codigoCobrancaPrevisto.codigo_tuss + ' · ' + codigoCobrancaPrevisto.descricao
                      : 'Procedimento de cobrança não configurado para o convênio e CBO desta sessão.'}
                  </p>
                </div>
                )}
              </div>
            )}
          </form>
        </div>
      </ClinicModal>
    </ClinicPage>
  )
}
