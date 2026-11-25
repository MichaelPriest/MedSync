import ClinicProfilePhotoEditor, { ClinicProfileAvatar } from '../../../components/clinica/ClinicProfilePhoto'
import { compactarFotoClinica, salvarFotoClinica } from '../../../services/clinicaFotoPerfilService'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import ClinicPatientLinks, { clinicPatientLink } from '../../../components/clinica/ClinicPatientLinks'
import { Filter, Loader2, Mail, MoreHorizontal, Pencil, Phone, Plus, Upload } from 'lucide-react'
import { ProntuarioClinicoIcon as BookOpen, AgendaClinicaIcon as CalendarDays, DocumentoClinicoIcon as FileText, AtendimentoClinicoIcon as Stethoscope, PacienteIcon as UserRound, PacienteIcon as UsersRound } from '../../../components/layout/MedSyncCoreIcons'
import { ConvenioCardIcon as CreditCard, GuiaAutorizadaIcon as ShieldCheck } from '../../../components/layout/MedSyncTissIcons'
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
  ClinicSearch,
  ClinicStatusBadge,
  clinicFieldClass,
  clinicPrimaryButtonClass,
  clinicSecondaryButtonClass,
} from '../../../components/clinica/ClinicUI'
import { ClinicDrawer, ClinicModal, ClinicTabs } from '../../../components/clinica/ClinicOverlay'
import ClinicPatientHistory from '../../../components/clinica/ClinicPatientHistory'
import ClinicPatientSections, { PatientSectionNav, PatientSectionIcon, patientGroups } from '../../../components/clinica/ClinicPatientSections'
import { useEntitlements } from '../../../contexts/EntitlementsContext'
import ClinicCepInput from '../../../components/clinica/ClinicCepInput'
import ClinicDataTable from '../../../components/clinica/ClinicDataTable'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { clinicSuccess, clinicWarning } from '../../../lib/clinicFeedback'
import { supabase } from '../../../lib/supabase/client'
import { clinicMask } from '../../../utils/clinicMasks'
import {
  listarHistoricoElegibilidadeClinica,
  verificarElegibilidadeBeneficiarioClinica,
} from '../../../services/clinicaElegibilidadeService'
import {
  atualizarPacienteClinica,
  criarPacienteClinica,
  listarAgendaClinica,
  listarConsentimentosPacienteClinica,
  listarDocumentosPacienteClinica,
  listarPacientesClinica,
  registrarConsentimentoPacienteClinica,
  revogarConsentimentoPacienteClinica,
  salvarBeneficiarioClinica,
  salvarDocumentoPacienteClinica
} from '../../../services/clinicaTissRuntimeService'

const vazio = {
  nome: '', nomeSocial: '', cpf: '', rg: '', orgaoEmissorRg: '', ufRg: '',
  dataEmissaoRg: '', cns: '', dataNascimento: '', sexo: '', nomeMae: '', nomePai: '',
  estadoCivil: '', nacionalidade: 'Brasileira', naturalidade: '', profissao: '',
  telefone: '', telefoneSecundario: '', email: '', cep: '', logradouro: '', numero: '',
  complemento: '', bairro: '', cidade: '', uf: '', contatoEmergenciaNome: '',
  contatoEmergenciaParentesco: '', contatoEmergenciaTelefone: '', responsavelNome: '',
  responsavelCpf: '', responsavelParentesco: '', responsavelTelefone: '',
  observacoesCadastrais: '', status: 'ativo', beneficiarioId: '', beneficiarioUnidadeId: null, convenioId: '', numeroCarteira: '', plano: '', validadeCarteira: '',
}

const beneficiarioVazio = {
  id: '', unidadeId: null, convenioId: '', numeroCarteira: '', plano: '',
  validadeCarteira: '', ativo: true,
}

const documentoPacienteVazio = {
  id: '', tipo: '', numero: '', orgaoEmissor: '', emitidoEm: '', validadeAte: '',
  status: 'valido', observacoes: '',
}

const localDateTimeInput = (value = new Date()) => {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (part) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const consentimentoVazio = {
  tipo: 'tratamento_dados_pessoais',
  versaoTermo: '1.0',
  titulo: 'Consentimento para tratamento de dados pessoais',
  canal: 'presencial',
  concedidoEm: localDateTimeInput(),
  representanteNome: '',
  representanteDocumento: '',
  evidenciaTipo: '',
  evidenciaReferencia: '',
  evidenciaHashSha256: '',
  observacoes: '',
}

const steps = [
  { label: 'Dados pessoais', hint: 'Informações básicas' },
  { label: 'Contato e endereço', hint: 'Telefone e e-mail' },
  { label: 'Convênio e plano', hint: 'Beneficiário TISS' },
  { label: 'Informações adicionais', hint: 'Revisão do cadastro' },
]

const ageFromDate = (value) => {
  if (!value) return null
  const birth = new Date(value + (String(value).length === 10 ? 'T00:00:00' : ''))
  if (Number.isNaN(birth.getTime())) return null
  const now = new Date()
  let age = now.getFullYear() - birth.getFullYear()
  const beforeBirthday = now.getMonth() < birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate())
  if (beforeBirthday) age -= 1
  return age
}

const localDateKey = (value) => {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}

const parseCsvLine = (line, delimiter) => {
  const cells = []
  let current = ''
  let quoted = false
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]
    if (char === '"') {
      if (quoted && line[index + 1] === '"') {
        current += '"'
        index += 1
      } else quoted = !quoted
    } else if (char === delimiter && !quoted) {
      cells.push(current.trim())
      current = ''
    } else current += char
  }
  cells.push(current.trim())
  return cells
}

const normalizeCsvHeader = (value) => String(value || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')

const normalizeCsvDate = (value) => {
  const text = String(value || '').trim()
  if (!text) return ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text
  const match = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  return match ? `${match[3]}-${String(match[2]).padStart(2, '0')}-${String(match[1]).padStart(2, '0')}` : ''
}

const elegibilidadeTone = {
  ativa: 'emerald',
  inativa: 'rose',
  pendente: 'amber',
  erro: 'rose',
  nao_configurada: 'slate',
}

const elegibilidadeLabel = {
  ativa: 'Elegível',
  inativa: 'Não elegível',
  pendente: 'Pendente',
  erro: 'Erro',
  nao_configurada: 'Não configurada',
}

export default function PacientesClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const { hasFeature } = useEntitlements()
  const [searchParams,setSearchParams]=useSearchParams()
  const pacienteQuery=searchParams.get('paciente')
  const secaoQuery=searchParams.get('secao')
  const openedRoute=useRef('')
  const pacientesRequest=useRef(0)
  const [loadedScope,setLoadedScope]=useState('')
  const [pacientes, setPacientes] = useState([])
  const [agenda, setAgenda] = useState([])
  const [convenios, setConvenios] = useState([])
  const [busca, setBusca] = useState('')
  const [form, setForm] = useState(vazio)
  const [fotoChange, setFotoChange] = useState({file:null,remover:false})
  const fotoSavingRef = useRef(false)
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [checando, setChecando] = useState(null)
  const [historicoElegibilidade, setHistoricoElegibilidade] = useState([])
  const [loadingHistoricoElegibilidade, setLoadingHistoricoElegibilidade] = useState(false)
  const [novoOpen, setNovoOpen] = useState(false)
  const [editandoId, setEditandoId] = useState(null)
  const [step, setStep] = useState(0)
  const [drawerPaciente, setDrawerPaciente] = useState(null)
  const patientRequests = useRef({documentos:0,consentimentos:0,elegibilidade:0})
  const [drawerTab, setDrawerTab] = useState('geral')
  const abrirDetalhesPaciente = (paciente,secao='geral') => {
    patientRequests.current.documentos++;patientRequests.current.consentimentos++;patientRequests.current.elegibilidade++
    setDocumentosPaciente([]);setConsentimentosPaciente([]);setEventosConsentimento([]);setHistoricoElegibilidade([])
    setDrawerTab(typeof secao==='string'?secao:'geral')
    setDrawerPaciente(paciente)
  }
  const [tab, setTab] = useState('todos')
  const [filterOpen, setFilterOpen] = useState(false)
  const [convenioFiltro, setConvenioFiltro] = useState('')
  const [documentosPaciente, setDocumentosPaciente] = useState([])
  const [loadingDocumentosPaciente, setLoadingDocumentosPaciente] = useState(false)
  const [beneficiarioOpen, setBeneficiarioOpen] = useState(false)
  const [beneficiarioForm, setBeneficiarioForm] = useState(beneficiarioVazio)
  const [salvandoBeneficiario, setSalvandoBeneficiario] = useState(false)
  const [documentoOpen, setDocumentoOpen] = useState(false)
  const [documentoForm, setDocumentoForm] = useState(documentoPacienteVazio)
  const [salvandoDocumento, setSalvandoDocumento] = useState(false)
  const [consentimentosPaciente, setConsentimentosPaciente] = useState([])
  const [eventosConsentimento, setEventosConsentimento] = useState([])
  const [loadingConsentimentosPaciente, setLoadingConsentimentosPaciente] = useState(false)
  const [consentimentoOpen, setConsentimentoOpen] = useState(false)
  const [consentimentoForm, setConsentimentoForm] = useState(consentimentoVazio)
  const [revogacaoOpen, setRevogacaoOpen] = useState(false)
  const [consentimentoRevogar, setConsentimentoRevogar] = useState(null)
  const [revogacaoMotivo, setRevogacaoMotivo] = useState('')
  const [salvandoConsentimento, setSalvandoConsentimento] = useState(false)
  const [importando, setImportando] = useState(false)
  const [agendaDia, setAgendaDia] = useState(() => localDateKey(new Date()))
  const importInputRef = useRef(null)

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    const request=++pacientesRequest.current
    setLoading(true)
    try {
      const [lista, agendaRows, conv] = await Promise.all([
        listarPacientesClinica({ tenantId: tenantAtual.id }),
        listarAgendaClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
        supabase.from('convenios').select('id,nome,registro_ans,codigo_ans').eq('tenant_id', tenantAtual.id).eq('status', 'ativo').order('nome'),
      ])
      if(request!==pacientesRequest.current)return
      if (conv.error) throw conv.error
      setPacientes(lista)
      setAgenda(agendaRows)
      setLoadedScope(tenantAtual.id+':'+(unidadeAtual?.id||''))
      setConvenios(conv.data || [])
      return lista
    } catch (error) {
      if(request===pacientesRequest.current){setLoadedScope('');notify.error(error.message || 'Não foi possível carregar os pacientes.')}
    } finally {
      if(request===pacientesRequest.current)setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id])

  useEffect(() => { openedRoute.current='';setDrawerPaciente(null);setLoadedScope('');void carregar();return ()=>{pacientesRequest.current++} }, [carregar])
  useEffect(()=>{
    const scope=tenantAtual?.id+':'+(unidadeAtual?.id||'')
    if(loading||loadedScope!==scope||!pacienteQuery)return
    const key=scope+':'+pacienteQuery+':'+(secaoQuery||'')
    if(openedRoute.current===key)return
    openedRoute.current=key
    const paciente=pacientes.find(p=>p.id===pacienteQuery)
    if(!paciente){notify.error('Paciente não localizado nesta organização ou sem permissão de acesso.');return}
    abrirDetalhesPaciente(paciente,secaoQuery||'geral')
  },[pacienteQuery,secaoQuery,pacientes,loadedScope,loading,tenantAtual?.id,unidadeAtual?.id])

  const carregarDocumentosPaciente = useCallback(async (pacienteId) => {
    const request=++patientRequests.current.documentos
    if (!tenantAtual?.id || !pacienteId) {
      setDocumentosPaciente([])
      return
    }
    setLoadingDocumentosPaciente(true)
    try {
      const rows=await listarDocumentosPacienteClinica({ tenantId: tenantAtual.id, pacienteId })
      if(request===patientRequests.current.documentos)setDocumentosPaciente(rows)
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar documentos do paciente.')
    } finally {
      if(request===patientRequests.current.documentos)setLoadingDocumentosPaciente(false)
    }
  }, [tenantAtual?.id])

  const carregarConsentimentosPaciente = useCallback(async (pacienteId) => {
    const request=++patientRequests.current.consentimentos
    if (!tenantAtual?.id || !pacienteId) {
      setConsentimentosPaciente([])
      setEventosConsentimento([])
      return
    }
    setLoadingConsentimentosPaciente(true)
    try {
      const resultado = await listarConsentimentosPacienteClinica({
        tenantId: tenantAtual.id,
        pacienteId,
      })
      if(request===patientRequests.current.consentimentos){setConsentimentosPaciente(resultado.consentimentos || []);setEventosConsentimento(resultado.eventos || [])}
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar consentimentos do paciente.')
    } finally {
      if(request===patientRequests.current.consentimentos)setLoadingConsentimentosPaciente(false)
    }
  }, [tenantAtual?.id])

  const carregarHistoricoElegibilidade = useCallback(async (pacienteId) => {
    const request=++patientRequests.current.elegibilidade
    if (!tenantAtual?.id || !pacienteId) {
      setHistoricoElegibilidade([])
      return
    }

    setLoadingHistoricoElegibilidade(true)
    try {
      const rows = await listarHistoricoElegibilidadeClinica({
        tenantId: tenantAtual.id,
        pacienteId,
        limit: 80,
      })
      if(request===patientRequests.current.elegibilidade)setHistoricoElegibilidade(rows)
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar o histórico de elegibilidade.')
    } finally {
      if(request===patientRequests.current.elegibilidade)setLoadingHistoricoElegibilidade(false)
    }
  }, [tenantAtual?.id])

  useEffect(() => {
    if (drawerPaciente?.id) {
      void carregarHistoricoElegibilidade(drawerPaciente.id)
      void carregarDocumentosPaciente(drawerPaciente.id)
      void carregarConsentimentosPaciente(drawerPaciente.id)
    } else {
      setHistoricoElegibilidade([])
      setDocumentosPaciente([])
      setConsentimentosPaciente([])
      setEventosConsentimento([])
    }
    return ()=>{patientRequests.current.documentos++;patientRequests.current.consentimentos++;patientRequests.current.elegibilidade++}
  }, [drawerPaciente?.id, carregarHistoricoElegibilidade, carregarDocumentosPaciente, carregarConsentimentosPaciente])

  const abrirConsentimentoPaciente = () => {
    setConsentimentoForm({
      ...consentimentoVazio,
      concedidoEm: localDateTimeInput(),
      representanteNome: drawerPaciente?.responsavel_nome || '',
      representanteDocumento: drawerPaciente?.responsavel_cpf || '',
    })
    setConsentimentoOpen(true)
  }

  const registrarConsentimento = async (event) => {
    event.preventDefault()
    if (!drawerPaciente?.id) return
    setSalvandoConsentimento(true)
    try {
      await registrarConsentimentoPacienteClinica({
        tenantId: tenantAtual.id,
        pacienteId: drawerPaciente.id,
        consentimento: consentimentoForm,
      })
      setConsentimentoOpen(false)
      setConsentimentoForm(consentimentoVazio)
      await carregarConsentimentosPaciente(drawerPaciente.id)
      await clinicSuccess('Consentimento registrado!', 'O termo e sua versão foram preservados na trilha de auditoria.')
    } catch (error) {
      notify.error(error.message || 'Falha ao registrar consentimento.')
    } finally {
      setSalvandoConsentimento(false)
    }
  }

  const abrirRevogacaoConsentimento = (consentimento) => {
    setConsentimentoRevogar(consentimento)
    setRevogacaoMotivo('')
    setRevogacaoOpen(true)
  }

  const revogarConsentimento = async (event) => {
    event.preventDefault()
    if (!drawerPaciente?.id || !consentimentoRevogar?.id) return
    setSalvandoConsentimento(true)
    try {
      await revogarConsentimentoPacienteClinica({
        tenantId: tenantAtual.id,
        consentimentoId: consentimentoRevogar.id,
        motivo: revogacaoMotivo,
      })
      setRevogacaoOpen(false)
      setConsentimentoRevogar(null)
      setRevogacaoMotivo('')
      await carregarConsentimentosPaciente(drawerPaciente.id)
      await clinicSuccess('Consentimento revogado!', 'A revogação foi registrada sem apagar a concessão original.')
    } catch (error) {
      notify.error(error.message || 'Falha ao revogar consentimento.')
    } finally {
      setSalvandoConsentimento(false)
    }
  }

  const agendaSelecionada = useMemo(
    () => agenda.filter((item) => localDateKey(item.inicio) === agendaDia).sort((a, b) => new Date(a.inicio) - new Date(b.inicio)),
    [agenda, agendaDia]
  )

  const agendaByPaciente = useMemo(() => {
    const map = new Map()
    for (const item of [...agenda].sort((a, b) => new Date(b.inicio) - new Date(a.inicio))) {
      if (!map.has(item.paciente_id)) map.set(item.paciente_id, item)
    }
    return map
  }, [agenda])

  const _totalBeneficiarios = useMemo(
    () => pacientes.reduce((total, paciente) => total + (paciente.clinica_beneficiarios?.length || 0), 0),
    [pacientes]
  )

  const now = new Date()
  const novosMes = useMemo(
    () => pacientes.filter((p) => {
      const d = new Date(p.created_at || 0)
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
    }).length,
    [pacientes, now.getFullYear(), now.getMonth()]
  )

  const ativos = useMemo(() => pacientes.filter((p) => p.status !== 'inativo').length, [pacientes])
  const comAgenda = useMemo(() => new Set(agenda.filter((a) => new Date(a.inicio) >= now && a.status !== 'cancelado').map((a) => a.paciente_id)).size, [agenda])

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return pacientes.filter((p) => {
      const beneficios = p.clinica_beneficiarios || []
      const principal = beneficios.find((item) => item.ativo !== false) || beneficios[0]
      const dadosConvenios = beneficios.flatMap((item) => [item.numero_carteira, item.plano, item.convenios?.nome])
      const matchesSearch = !termo || [p.numero_prontuario, p.nome, p.nome_social, p.cpf, p.rg, p.cns, p.telefone, p.email, principal?.numero_carteira, ...dadosConvenios]
        .filter(Boolean).join(' ').toLowerCase().includes(termo)
      if (!matchesSearch) return false
      if (convenioFiltro && !beneficios.some((item) => item.convenio_id === convenioFiltro && item.ativo !== false)) return false
      if (tab === 'ativos') return p.status !== 'inativo'
      if (tab === 'inativos') return p.status === 'inativo'
      if (tab === 'sem-atendimento') return !agendaByPaciente.has(p.id)
      return true
    })
  }, [pacientes, busca, tab, convenioFiltro, agendaByPaciente])

  const retornoEdicaoRef = useRef(null)
  const abrirNovo = () => {
    setFotoChange({file:null,remover:false})
    retornoEdicaoRef.current=null
    setEditandoId(null)
    setForm(vazio)
    setStep(0)
    setNovoOpen(true)
  }

  const abrirEdicao = (paciente) => {
    setFotoChange({file:null,remover:false})
    retornoEdicaoRef.current=drawerPaciente?.id===paciente.id?{id:paciente.id,tab:drawerTab}:null
    const principal = paciente.clinica_beneficiarios?.find((item) => item.ativo !== false)
      || paciente.clinica_beneficiarios?.[0]
      || null
    setEditandoId(paciente.id)
    setForm({
      nome: paciente.nome || '',
      nomeSocial: paciente.nome_social || '',
      cpf: paciente.cpf || '',
      rg: paciente.rg || '',
      orgaoEmissorRg: paciente.orgao_emissor_rg || '',
      ufRg: paciente.uf_rg || '',
      dataEmissaoRg: paciente.data_emissao_rg || '',
      cns: paciente.cns || '',
      dataNascimento: paciente.data_nascimento || '',
      sexo: paciente.sexo || '',
      nomeMae: paciente.nome_mae || '',
      nomePai: paciente.nome_pai || '',
      estadoCivil: paciente.estado_civil || '',
      nacionalidade: paciente.nacionalidade || 'Brasileira',
      naturalidade: paciente.naturalidade || '',
      profissao: paciente.profissao || '',
      telefone: paciente.telefone || '',
      telefoneSecundario: paciente.telefone_secundario || '',
      email: paciente.email || '',
      cep: paciente.cep || '',
      logradouro: paciente.logradouro || '',
      numero: paciente.numero || '',
      complemento: paciente.complemento || '',
      bairro: paciente.bairro || '',
      cidade: paciente.cidade || '',
      uf: paciente.uf || '',
      contatoEmergenciaNome: paciente.contato_emergencia_nome || '',
      contatoEmergenciaParentesco: paciente.contato_emergencia_parentesco || '',
      contatoEmergenciaTelefone: paciente.contato_emergencia_telefone || '',
      responsavelNome: paciente.responsavel_nome || '',
      responsavelCpf: paciente.responsavel_cpf || '',
      responsavelParentesco: paciente.responsavel_parentesco || '',
      responsavelTelefone: paciente.responsavel_telefone || '',
      observacoesCadastrais: paciente.observacoes_cadastrais || '',
      status: paciente.status || 'ativo',
      beneficiarioId: principal?.id || '',
      beneficiarioUnidadeId: principal?.unidade_id ?? null,
      convenioId: principal?.convenio_id || '',
      numeroCarteira: principal?.numero_carteira || '',
      plano: principal?.plano || '',
      validadeCarteira: principal?.validade_carteira || '',
    })
    setStep(0)
    setDrawerPaciente(null)
    setNovoOpen(true)
  }

  const salvar = async (event) => {
    event?.preventDefault()
    if (!tenantAtual?.id || salvando || fotoSavingRef.current) return
    if (step < 3) {
      setStep((current) => Math.min(3, current + 1))
      return
    }

    fotoSavingRef.current = true
    setSalvando(true)
    try {
      const fotoBlob = fotoChange.file ? await compactarFotoClinica(fotoChange.file) : null
      const convenio = convenios.find((item) => item.id === form.convenioId)
      const beneficiario = (form.beneficiarioId || (form.convenioId && form.numeroCarteira)) ? {
        id: form.beneficiarioId || null,
        unidadeId: form.beneficiarioUnidadeId,
        convenioId: form.convenioId || null,
        numeroCarteira: form.numeroCarteira,
        plano: form.plano,
        validadeCarteira: form.validadeCarteira,
        registroAns: convenio?.registro_ans || convenio?.codigo_ans || null,
      } : null
      const payload = {
        tenantId: tenantAtual.id,
        unidadeId: unidadeAtual?.id || null,
        paciente: form,
        beneficiario,
      }
      const cadastro = editandoId
        ? await atualizarPacienteClinica({ ...payload, pacienteId: editandoId })
        : await criarPacienteClinica(payload)
      let erroFoto = null
      if (fotoBlob || fotoChange.remover) {
        try { await salvarFotoClinica({tenantId:payload.tenantId,tipo:'pacientes',id:cadastro.id,blob:fotoBlob,remover:fotoChange.remover}) }
        catch (error) { erroFoto = error }
      }
      setFotoChange({file:null,remover:false})
      setNovoOpen(false)
      setEditandoId(null)
      setForm(vazio)
      setStep(0)
      const lista=await carregar()
      const retorno=retornoEdicaoRef.current
      retornoEdicaoRef.current=null
      if(retorno){const p=lista?.find(v=>v.id===retorno.id);if(p){setDrawerPaciente(p);setDrawerTab(retorno.tab)}}
      if (erroFoto) { notify.error('Cadastro salvo, mas a foto não foi atualizada. Abra a edição e tente novamente: ' + erroFoto.message); return }
      notify.success(editandoId ? 'Paciente atualizado com sucesso.' : 'Paciente cadastrado com sucesso.')
    } catch (error) {
      notify.error(error.message || (editandoId ? 'Falha ao atualizar paciente.' : 'Falha ao cadastrar paciente.'))
    } finally {
      fotoSavingRef.current = false
      setSalvando(false)
    }
  }

  const abrirBeneficiario = (beneficio = null) => {
    setBeneficiarioForm(beneficio ? {
      id: beneficio.id || '',
      unidadeId: beneficio.unidade_id ?? null,
      convenioId: beneficio.convenio_id || '',
      numeroCarteira: beneficio.numero_carteira || '',
      plano: beneficio.plano || '',
      validadeCarteira: beneficio.validade_carteira || '',
      ativo: beneficio.ativo !== false,
    } : { ...beneficiarioVazio, unidadeId: unidadeAtual?.id || null })
    setBeneficiarioOpen(true)
  }

  const salvarBeneficiario = async (event) => {
    event.preventDefault()
    if (!drawerPaciente?.id) return
    setSalvandoBeneficiario(true)
    try {
      const convenio = convenios.find((item) => item.id === beneficiarioForm.convenioId)
      await salvarBeneficiarioClinica({
        tenantId: tenantAtual.id,
        pacienteId: drawerPaciente.id,
        unidadeId: unidadeAtual?.id || null,
        beneficiario: {
          ...beneficiarioForm,
          registroAns: convenio?.registro_ans || convenio?.codigo_ans || null,
        },
      })
      setBeneficiarioOpen(false)
      setBeneficiarioForm(beneficiarioVazio)
      const lista = await carregar()
      const atualizado = lista?.find((item) => item.id === drawerPaciente.id)
      if (atualizado) setDrawerPaciente(atualizado)
      await clinicSuccess('Convênio salvo!', 'O vínculo foi atualizado sem apagar os demais convênios do paciente.')
    } catch (error) {
      notify.error(error.message || 'Falha ao salvar convênio do paciente.')
    } finally {
      setSalvandoBeneficiario(false)
    }
  }

  const abrirDocumentoPaciente = (documento = null) => {
    setDocumentoForm(documento ? {
      id: documento.id || '',
      tipo: documento.tipo || '',
      numero: documento.numero || '',
      orgaoEmissor: documento.orgao_emissor || '',
      emitidoEm: documento.emitido_em || '',
      validadeAte: documento.validade_ate || '',
      status: documento.status || 'valido',
      observacoes: documento.observacoes || '',
    } : documentoPacienteVazio)
    setDocumentoOpen(true)
  }

  const salvarDocumentoPaciente = async (event) => {
    event.preventDefault()
    if (!drawerPaciente?.id) return
    setSalvandoDocumento(true)
    try {
      await salvarDocumentoPacienteClinica({
        tenantId: tenantAtual.id,
        pacienteId: drawerPaciente.id,
        documento: documentoForm,
      })
      setDocumentoOpen(false)
      setDocumentoForm(documentoPacienteVazio)
      await carregarDocumentosPaciente(drawerPaciente.id)
      await clinicSuccess('Documento salvo!', 'O documento foi mantido no histórico cadastral do paciente.')
    } catch (error) {
      notify.error(error.message || 'Falha ao salvar documento do paciente.')
    } finally {
      setSalvandoDocumento(false)
    }
  }
  const verificarElegibilidade = async (paciente, beneficio) => {
    setChecando(beneficio.id)
    try {
      const resposta = await verificarElegibilidadeBeneficiarioClinica({
        beneficiarioId: beneficio.id,
        unidadeId: unidadeAtual?.id || null,
      })

      const novoStatus = resposta?.status_persistido || (resposta?.elegivel ? 'ativa' : 'inativa')
      const novaMensagem = resposta?.motivo_negativa || resposta?.resposta || null

      setDrawerPaciente((current) => {
        if (!current || current.id !== paciente.id) return current
        return {
          ...current,
          clinica_beneficiarios: (current.clinica_beneficiarios || []).map((item) => (
            item.id === beneficio.id
              ? {
                  ...item,
                  elegibilidade_status: novoStatus,
                  elegibilidade_verificada_em: resposta?.consultado_em || new Date().toISOString(),
                  elegibilidade_protocolo: resposta?.protocolo || null,
                  elegibilidade_mensagem: novaMensagem,
                  validade_carteira: resposta?.validade_carteira || item.validade_carteira,
                }
              : item
          )),
        }
      })

      await carregarHistoricoElegibilidade(paciente.id)
      await carregar()

      if (resposta?.elegivel) {
        await clinicSuccess(
          'Elegibilidade confirmada!',
          resposta?.protocolo
            ? `Beneficiário elegível. Protocolo ${resposta.protocolo}.`
            : 'Beneficiário elegível para atendimento na operadora.',
        )
      } else {
        await clinicWarning(
          'Elegibilidade não confirmada',
          resposta?.motivo_negativa || resposta?.resposta || 'A operadora não confirmou a elegibilidade deste beneficiário.',
        )
      }
    } catch (error) {
      notify.error(error.message || 'Falha ao verificar elegibilidade TISS.')
    } finally {
      setChecando(null)
    }
  }

  const importarPacientesCsv = async (event) => {
    const file = event.target.files?.[0]
    if (!file || !tenantAtual?.id) return
    setImportando(true)
    try {
      const text = await file.text()
      const rawLines = text.split(/\r?\n/).filter((line) => line.trim())
      if (rawLines.length < 2) throw new Error('O CSV precisa ter cabeçalho e ao menos um paciente.')

      const delimiter = (rawLines[0].match(/;/g) || []).length >= (rawLines[0].match(/,/g) || []).length ? ';' : ','
      const headers = parseCsvLine(rawLines[0], delimiter).map(normalizeCsvHeader)
      const rows = rawLines.slice(1).map((line) => {
        const values = parseCsvLine(line, delimiter)
        return Object.fromEntries(headers.map((header, index) => [header, values[index] || '']))
      })

      let importados = 0
      const erros = []
      for (let index = 0; index < rows.length; index += 1) {
        const row = rows[index]
        const nome = row.nome || row.nome_completo || row.paciente
        if (!nome) {
          erros.push(`Linha ${index + 2}: nome obrigatório.`)
          continue
        }

        const convenioTermo = String(row.convenio || row.operadora || row.registro_ans || row.ans || '').trim().toLowerCase()
        const convenio = convenioTermo
          ? convenios.find((item) => [
              item.id,
              item.nome,
              item.registro_ans,
              item.codigo_ans,
            ].filter(Boolean).some((value) => String(value).trim().toLowerCase() === convenioTermo))
          : null

        if (convenioTermo && !convenio) {
          erros.push(`Linha ${index + 2}: convênio "${row.convenio || row.operadora || row.registro_ans || row.ans}" não localizado.`)
          continue
        }

        const numeroCarteira = row.numero_carteira || row.carteirinha || row.carteira || ''
        const paciente = {
          ...vazio,
          nome,
          nomeSocial: row.nome_social || '',
          cpf: row.cpf || '',
          rg: row.rg || '',
          cns: row.cns || '',
          dataNascimento: normalizeCsvDate(row.data_nascimento || row.nascimento),
          sexo: row.sexo || '',
          nomeMae: row.nome_mae || '',
          nomePai: row.nome_pai || '',
          telefone: row.telefone || row.celular || '',
          telefoneSecundario: row.telefone_secundario || '',
          email: row.email || '',
          cep: row.cep || '',
          logradouro: row.logradouro || row.endereco || '',
          numero: row.numero || '',
          complemento: row.complemento || '',
          bairro: row.bairro || '',
          cidade: row.cidade || '',
          uf: String(row.uf || '').toUpperCase().slice(0, 2),
          status: String(row.status || 'ativo').toLowerCase() === 'inativo' ? 'inativo' : 'ativo',
        }
        const beneficiario = convenio && numeroCarteira ? {
          convenioId: convenio.id,
          numeroCarteira,
          plano: row.plano || row.produto || '',
          validadeCarteira: normalizeCsvDate(row.validade_carteira || row.validade),
          registroAns: convenio.registro_ans || convenio.codigo_ans || null,
        } : null

        try {
          await criarPacienteClinica({
            tenantId: tenantAtual.id,
            unidadeId: unidadeAtual?.id || null,
            paciente,
            beneficiario,
          })
          importados += 1
        } catch (error) {
          erros.push(`Linha ${index + 2}: ${error.message || 'falha ao cadastrar'}`)
        }
      }

      await carregar()
      if (importados) {
        await clinicSuccess('Importação concluída!', `${importados} paciente(s) importado(s)${erros.length ? ` · ${erros.length} linha(s) com erro` : ''}.`)
      }
      if (erros.length) {
        await clinicWarning('Algumas linhas não foram importadas', erros.slice(0, 8).join(' · '))
      }
      if (!importados && erros.length) throw new Error('Nenhum paciente foi importado.')
    } catch (error) {
      notify.error(error.message || 'Falha ao importar pacientes.')
    } finally {
      setImportando(false)
      if (event.target) event.target.value = ''
    }
  }

  const drawerBeneficios = drawerPaciente?.clinica_beneficiarios || []
  const drawerAgenda = drawerPaciente ? agenda.filter((item) => item.paciente_id === drawerPaciente.id).sort((a, b) => new Date(b.inicio) - new Date(a.inicio)).slice(0, 4) : []
  const drawerTabs = patientGroups.flatMap(g=>g.items).filter(([, ,feature])=>!feature||hasFeature(feature))
  const activeDrawerTab = drawerTab==='observacoes'||drawerTabs.some(([value])=>value===drawerTab) ? drawerTab : 'geral'
  const activeDrawerLabel = activeDrawerTab==='observacoes'?'Observações':drawerTabs.find(([value])=>value===activeDrawerTab)?.[1]||'Dados pessoais'

  return (
    <ClinicPage>
      <ClinicPageHeader
        title="Pacientes"
        description="Gerencie o cadastro dos seus pacientes, acompanhe atendimentos e acesse informações completas em um só lugar."
        icon={UsersRound}
        eyebrow="Pacientes › Lista"
        actions={
          <>
            <input ref={importInputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={importarPacientesCsv} />
            <button type="button" disabled={importando} onClick={() => importInputRef.current?.click()} className={clinicSecondaryButtonClass}>
              {importando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}{importando ? 'Importando...' : 'Importar pacientes'}
            </button>
            <button type="button" onClick={abrirNovo} className={clinicPrimaryButtonClass}>
              <Plus className="h-4 w-4" />Novo paciente
            </button>
          </>
        }
      />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ClinicMetricCard label="Pacientes cadastrados" value={pacientes.length} hint="base clínica total" icon={UsersRound} tone="sky" />
        <ClinicMetricCard label="Novos pacientes (mês)" value={novosMes} hint="cadastros no mês atual" icon={CalendarDays} tone="sky" />
        <ClinicMetricCard label="Pacientes ativos" value={ativos} hint={pacientes.length ? `${Math.round((ativos / pacientes.length) * 100)}% do total` : 'sem cadastros'} icon={ShieldCheck} tone="emerald" />
        <ClinicMetricCard label="Com atendimentos agendados" value={comAgenda} hint="próximos compromissos" icon={CalendarDays} tone="amber" />
      </section>

      <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_340px]">
        <ClinicPanel contentClassName="p-0">
          <div className="border-b border-slate-100 p-3">
            <ClinicTabs
              value={tab}
              onChange={setTab}
              items={[
                { value:'todos', label:'Todos', count:pacientes.length },
                { value:'ativos', label:'Ativos', count:ativos },
                { value:'inativos', label:'Inativos', count:pacientes.length - ativos },
                { value:'sem-atendimento', label:'Sem atendimento', count:pacientes.filter((p) => !agendaByPaciente.has(p.id)).length },
              ]}
            />
          </div>

          <div className="flex flex-col gap-2 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
            <ClinicSearch value={busca} onChange={(event) => setBusca(event.target.value)} placeholder="Buscar por prontuário, nome, CPF, telefone, e-mail..." />
            <button type="button" onClick={() => setFilterOpen((v) => !v)} className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border bg-white text-[#0757f2] shadow-sm transition hover:bg-blue-50 ${filterOpen ? 'border-blue-300 ring-4 ring-blue-50' : 'border-slate-200'}`}>
              <Filter className="h-4 w-4" />
            </button>
            <div className="min-w-[220px]">
              <ClinicCombobox
                value={convenioFiltro || 'todos'}
                onChange={(value) => setConvenioFiltro(value === 'todos' ? '' : value)}
                placeholder="Convênio: Todos"
                searchPlaceholder="Buscar convênio..."
                options={[
                  { value: 'todos', label: 'Convênio: Todos' },
                  ...convenios.map((c) => ({ value: c.id, label: c.nome })),
                ]}
              />
            </div>
            <button type="button" onClick={() => { setBusca(''); setConvenioFiltro(''); setTab('todos') }} className="shrink-0 px-2 text-xs font-semibold text-[#0757f2]">Limpar filtros</button>
          </div>

          {filterOpen && (
            <div className="border-b border-slate-100 bg-blue-50/40 px-4 py-3 text-xs text-slate-600">
              Filtros avançados ativos. Use as abas, o convênio e a busca para refinar a lista.
            </div>
          )}

          <ClinicDataTable
            data={filtrados}
            loading={loading}
            loadingLabel="Carregando pacientes..."
            emptyTitle="Nenhum paciente encontrado"
            emptyDescription="Cadastre um novo paciente ou ajuste os filtros."
            emptyIcon={UsersRound}
            minWidth="980px"
            pageSize={15}
            initialSort={{ key:'nome', direction:'asc' }}
            onRowClick={abrirDetalhesPaciente}
            columns={[
              { key:'numero_prontuario', header:'Prontuário', className:'font-mono text-xs font-bold text-[#0757f2]', cell:(p)=>`#${p.numero_prontuario || '—'}` },
              { key:'nome', header:'Paciente', cell:(p)=><div className="flex min-w-0 items-center gap-3"><ClinicProfileAvatar tipo="pacientes" pessoa={p} className="h-9 w-9 text-xs"/><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-900">{p.nome}</p><p className="truncate text-[11px] text-slate-400">Prontuário #{p.numero_prontuario || '—'} · CPF {p.cpf || 'não informado'}</p></div></div> },
              { key:'idade', header:'Idade', sortValue:(p)=>ageFromDate(p.data_nascimento) ?? -1, className:'text-xs text-slate-600', cell:(p)=>ageFromDate(p.data_nascimento)!==null?`${ageFromDate(p.data_nascimento)} anos`:'—' },
              { key:'contato', header:'Contato', sortValue:(p)=>p.telefone || p.email || '', cell:(p)=><div><p className="text-xs text-slate-700">{p.telefone || '—'}</p><p className="mt-0.5 max-w-[160px] truncate text-[11px] text-slate-400">{p.email || ''}</p></div> },
              { key:'convenio', header:'Convênio', sortValue:(p)=>{const b=p.clinica_beneficiarios||[];const principal=b.find((item)=>item.ativo!==false)||b[0];return principal?.convenios?.nome||''}, cell:(p)=>{const b=p.clinica_beneficiarios||[];const principal=b.find((item)=>item.ativo!==false)||b[0];return <div><p className="text-xs font-medium text-slate-700">{principal?.convenios?.nome || 'Sem convênio'}</p><p className="mt-0.5 text-[11px] text-slate-400">{principal?.plano || ''}</p></div>} },
              { key:'ultimo_atendimento', header:'Último atendimento', sortValue:(p)=>agendaByPaciente.get(p.id)?.inicio || '', cell:(p)=>{const ultima=agendaByPaciente.get(p.id);return <div><p className="text-xs text-slate-700">{ultima?new Date(ultima.inicio).toLocaleDateString('pt-BR'):'—'}</p><p className="mt-0.5 max-w-[160px] truncate text-[11px] text-slate-400">{ultima?.clinica_profissionais?.nome || ''}</p></div>} },
              { key:'status', header:'Status', cell:(p)=><ClinicStatusBadge tone={p.status==='inativo'?'slate':'emerald'}>{p.status==='inativo'?'Inativo':'Ativo'}</ClinicStatusBadge> },
              { key:'acoes', header:'Ações', sortable:false, headerClassName:'text-center', className:'text-center', cell:(p)=><button type="button" onClick={(e)=>{e.stopPropagation();abrirDetalhesPaciente(p)}} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 hover:text-[#0757f2]"><MoreHorizontal className="h-4 w-4"/></button> },
            ]}
          />
        </ClinicPanel>

        <ClinicPanel title="Agenda do dia" icon={CalendarDays} action={<button type="button" onClick={() => setAgendaDia(localDateKey(new Date()))} className="text-xs font-semibold text-[#0757f2]">Hoje</button>}>
          <div className="mb-4 grid grid-cols-7 gap-1">
            {Array.from({ length: 7 }, (_, i) => {
              const d = new Date()
              d.setDate(d.getDate() + i)
              const key = localDateKey(d)
              const active = key === agendaDia
              return (
                <button type="button" onClick={() => setAgendaDia(key)} key={key} className={`rounded-lg border px-1 py-2 text-center transition ${active ? 'border-[#0757f2] bg-[#0757f2] text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-blue-200'}`}>
                  <p className="text-[9px] font-semibold uppercase">{d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')}</p>
                  <p className="mt-0.5 text-xs font-bold">{String(d.getDate()).padStart(2, '0')}</p>
                </button>
              )
            })}
          </div>

          {agendaSelecionada.length ? (
            <div className="space-y-2">
              {agendaSelecionada.slice(0, 8).map((item) => (
                <div key={item.id} className="grid grid-cols-[44px_minmax(0,1fr)] gap-2">
                  <p className="pt-2 text-xs font-bold text-slate-500">{new Date(item.inicio).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</p>
                  <div className="rounded-lg border-l-4 border-blue-500 bg-blue-50/60 p-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900">{item.clinica_pacientes?.nome || 'Paciente'}</p>
                        <p className="mt-0.5 truncate text-[10px] text-slate-500">{item.tipo || 'Consulta'} · {item.clinica_profissionais?.nome || 'Profissional'}</p>
                      </div>
                      <ClinicStatusBadge tone={item.status === 'confirmado' ? 'emerald' : item.status === 'aguardando' ? 'amber' : 'sky'}>{item.status}</ClinicStatusBadge>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-slate-500">Nenhum agendamento para hoje.</div>
          )}

          <a href="/clinica/agenda" className="mt-4 flex h-9 items-center justify-center rounded-lg border border-blue-200 text-xs font-semibold text-[#0757f2]">Ver agenda completa →</a>
        </ClinicPanel>
      </div>

      <ClinicModal
        open={novoOpen}
        onOpenChange={(open) => { if (salvando || fotoSavingRef.current) return; setNovoOpen(open); if (!open) { setFotoChange({file:null,remover:false}); setEditandoId(null); setForm(vazio); setStep(0) } }}
        title={editandoId ? "Editar paciente" : "Cadastrar novo paciente"}
        description={editandoId ? "Atualize os dados cadastrais, contato e vínculo principal do convênio." : "Cadastro assistencial em etapas."}
        size="xl"
        footer={
          <div className="flex items-center justify-end gap-2">
            <button type="button" disabled={salvando} onClick={() => step > 0 ? setStep(step - 1) : setNovoOpen(false)} className={clinicSecondaryButtonClass}>
              {step > 0 ? 'Voltar' : 'Cancelar'}
            </button>
            <button type="submit" form="clinic-new-patient" disabled={salvando} className={clinicPrimaryButtonClass}>
              {salvando && <Loader2 className="h-4 w-4 animate-spin" />}
              {step < 3 ? 'Continuar →' : (editandoId ? 'Salvar alterações' : 'Cadastrar paciente')}
            </button>
          </div>
        }
      >
        <div className="grid gap-6 lg:grid-cols-[180px_minmax(0,1fr)]">
          <aside className="space-y-1 border-r border-slate-100 pr-4">
            {steps.map((item, index) => (
              <button key={item.label} type="button" onClick={() => index <= step && setStep(index)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left ${index === step ? 'bg-blue-50 text-[#0757f2]' : 'text-slate-500'}`}>
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${index === step ? 'bg-[#0757f2] text-white' : 'bg-slate-100 text-slate-500'}`}>{index + 1}</span>
                <span className="min-w-0">
                  <span className="block text-xs font-semibold">{item.label}</span>
                  <span className="block truncate text-[9px] opacity-70">{item.hint}</span>
                </span>
              </button>
            ))}
          </aside>

          <form id="clinic-new-patient" onSubmit={salvar}>
            {step === 0 && (
              <div className="space-y-4">
                <ClinicFormHint>
                  Comece pelos dados de identificação. Os campos obrigatórios ficam acompanhados do progresso no topo do formulário.
                </ClinicFormHint>
                <ClinicProfilePhotoEditor tipo="pacientes" pessoa={{id:editandoId,nome:form.nome,foto_atualizada_em:pacientes.find(p=>p.id===editandoId)?.foto_atualizada_em}} change={fotoChange} onChange={setFotoChange} disabled={salvando}/>
                <ClinicFormSection title="Dados pessoais" description="Identificação principal do paciente e informações usadas no prontuário." icon={UserRound} tone="blue">
                  <ClinicFormGrid>
                    <ClinicFormField label="Nome completo" required className="md:col-span-2">
                      <input required autoFocus autoComplete="name" className={clinicFieldClass} placeholder="Nome completo do paciente" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
                    </ClinicFormField>
                    <ClinicFormField label="Nome social">
                      <input autoComplete="nickname" className={clinicFieldClass} placeholder="Como prefere ser chamado" value={form.nomeSocial} onChange={(e) => setForm({ ...form, nomeSocial: e.target.value })} />
                    </ClinicFormField>
                    <ClinicFormField label="Data de nascimento">
                      <input type="date" className={clinicFieldClass} value={form.dataNascimento} onChange={(e) => setForm({ ...form, dataNascimento: e.target.value })} />
                    </ClinicFormField>
                    <ClinicFormField label="CPF">
                      <input inputMode="numeric" autoComplete="off" className={clinicFieldClass} placeholder="000.000.000-00" value={form.cpf} onChange={(e) => setForm({ ...form, cpf: clinicMask.cpf(e.target.value) })} />
                    </ClinicFormField>
                    <ClinicFormField label="CNS">
                      <input inputMode="numeric" className={clinicFieldClass} placeholder="Cartão Nacional de Saúde" value={form.cns} onChange={(e) => setForm({ ...form, cns: clinicMask.cns(e.target.value) })} />
                    </ClinicFormField>
                  </ClinicFormGrid>
                </ClinicFormSection>

                <ClinicFormSection title="Documentação e dados complementares" description="Informações complementares para identificação e faturamento.">
                  <ClinicFormGrid columns={3}>
                    <ClinicFormField label="RG">
                      <input className={clinicFieldClass} placeholder="Número do RG" value={form.rg} onChange={(e) => setForm({ ...form, rg: e.target.value })} />
                    </ClinicFormField>
                    <ClinicFormField label="Órgão emissor">
                      <input className={clinicFieldClass} placeholder="Ex.: SSP" value={form.orgaoEmissorRg} onChange={(e) => setForm({ ...form, orgaoEmissorRg: e.target.value })} />
                    </ClinicFormField>
                    <ClinicFormField label="UF do RG">
                      <select className={clinicFieldClass} value={form.ufRg} onChange={(e) => setForm({ ...form, ufRg: clinicMask.uf(e.target.value) })}>
                        <option value="">Selecione</option>{['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'].map((uf) => <option key={uf} value={uf}>{uf}</option>)}
                      </select>
                    </ClinicFormField>
                    <ClinicFormField label="Emissão do RG">
                      <input type="date" className={clinicFieldClass} value={form.dataEmissaoRg} onChange={(e) => setForm({ ...form, dataEmissaoRg: e.target.value })} />
                    </ClinicFormField>
                    <ClinicFormField label="Sexo">
                      <select className={clinicFieldClass} value={form.sexo} onChange={(e) => setForm({ ...form, sexo: e.target.value })}>
                        <option value="">Selecione</option><option value="F">Feminino</option><option value="M">Masculino</option><option value="I">Ignorado/outro</option>
                      </select>
                    </ClinicFormField>
                    <ClinicFormField label="Estado civil">
                      <input className={clinicFieldClass} placeholder="Estado civil" value={form.estadoCivil} onChange={(e) => setForm({ ...form, estadoCivil: e.target.value })} />
                    </ClinicFormField>
                    <ClinicFormField label="Nome da mãe">
                      <input className={clinicFieldClass} placeholder="Nome completo" value={form.nomeMae} onChange={(e) => setForm({ ...form, nomeMae: e.target.value })} />
                    </ClinicFormField>
                    <ClinicFormField label="Nome do pai">
                      <input className={clinicFieldClass} placeholder="Nome completo" value={form.nomePai} onChange={(e) => setForm({ ...form, nomePai: e.target.value })} />
                    </ClinicFormField>
                    <ClinicFormField label="Profissão">
                      <input className={clinicFieldClass} placeholder="Profissão / ocupação" value={form.profissao} onChange={(e) => setForm({ ...form, profissao: e.target.value })} />
                    </ClinicFormField>
                    <ClinicFormField label="Nacionalidade">
                      <input className={clinicFieldClass} placeholder="Nacionalidade" value={form.nacionalidade} onChange={(e) => setForm({ ...form, nacionalidade: e.target.value })} />
                    </ClinicFormField>
                    <ClinicFormField label="Naturalidade" className="xl:col-span-2">
                      <input className={clinicFieldClass} placeholder="Cidade/UF de nascimento" value={form.naturalidade} onChange={(e) => setForm({ ...form, naturalidade: e.target.value })} />
                    </ClinicFormField>
                  </ClinicFormGrid>
                </ClinicFormSection>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <ClinicFormSection title="Contato" description="Canais usados para confirmação, lembretes e comunicação com o paciente." icon={Phone} tone="blue">
                  <ClinicFormGrid>
                    <ClinicFormField label="Telefone principal">
                      <input type="tel" autoComplete="tel" className={clinicFieldClass} placeholder="(11) 99999-9999" value={form.telefone} onChange={(e) => setForm({ ...form, telefone: clinicMask.phone(e.target.value) })} />
                    </ClinicFormField>
                    <ClinicFormField label="Telefone secundário">
                      <input type="tel" className={clinicFieldClass} placeholder="Outro telefone" value={form.telefoneSecundario} onChange={(e) => setForm({ ...form, telefoneSecundario: clinicMask.phone(e.target.value) })} />
                    </ClinicFormField>
                    <ClinicFormField label="E-mail" className="md:col-span-2">
                      <input type="email" autoComplete="email" className={clinicFieldClass} placeholder="paciente@email.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                    </ClinicFormField>
                  </ClinicFormGrid>
                </ClinicFormSection>

                <ClinicFormSection title="Endereço" description="Digite o CEP para preencher automaticamente quando disponível.">
                  <ClinicFormGrid columns={3}>
                    <ClinicFormField label="CEP">
                      <ClinicCepInput value={form.cep} onChange={(cep) => setForm((current) => ({ ...current, cep }))} onAddress={(address) => setForm((current) => ({ ...current, cep: clinicMask.cep(address.cep), logradouro: address.logradouro || current.logradouro, bairro: address.bairro || current.bairro, cidade: address.cidade || current.cidade, uf: address.uf || current.uf }))} />
                    </ClinicFormField>
                    <ClinicFormField label="Logradouro" className="xl:col-span-2">
                      <input autoComplete="street-address" className={clinicFieldClass} placeholder="Rua, avenida..." value={form.logradouro} onChange={(e) => setForm({ ...form, logradouro: e.target.value })} />
                    </ClinicFormField>
                    <ClinicFormField label="Número">
                      <input className={clinicFieldClass} placeholder="Número" value={form.numero} onChange={(e) => setForm({ ...form, numero: e.target.value })} />
                    </ClinicFormField>
                    <ClinicFormField label="Complemento">
                      <input className={clinicFieldClass} placeholder="Apto, sala..." value={form.complemento} onChange={(e) => setForm({ ...form, complemento: e.target.value })} />
                    </ClinicFormField>
                    <ClinicFormField label="Bairro">
                      <input className={clinicFieldClass} placeholder="Bairro" value={form.bairro} onChange={(e) => setForm({ ...form, bairro: e.target.value })} />
                    </ClinicFormField>
                    <ClinicFormField label="Cidade">
                      <input className={clinicFieldClass} placeholder="Cidade" value={form.cidade} onChange={(e) => setForm({ ...form, cidade: e.target.value })} />
                    </ClinicFormField>
                    <ClinicFormField label="UF">
                      <select className={clinicFieldClass} value={form.uf} onChange={(e) => setForm({ ...form, uf: clinicMask.uf(e.target.value) })}>
                        <option value="">Selecione</option>{['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'].map((uf) => <option key={uf} value={uf}>{uf}</option>)}
                      </select>
                    </ClinicFormField>
                  </ClinicFormGrid>
                </ClinicFormSection>

                <ClinicFormSection title="Contato de emergência" description="Opcional, mas recomendado para atendimentos assistenciais.">
                  <ClinicFormGrid columns={3}>
                    <ClinicFormField label="Nome">
                      <input className={clinicFieldClass} placeholder="Nome completo" value={form.contatoEmergenciaNome} onChange={(e) => setForm({ ...form, contatoEmergenciaNome: e.target.value })} />
                    </ClinicFormField>
                    <ClinicFormField label="Parentesco">
                      <input className={clinicFieldClass} placeholder="Parentesco" value={form.contatoEmergenciaParentesco} onChange={(e) => setForm({ ...form, contatoEmergenciaParentesco: e.target.value })} />
                    </ClinicFormField>
                    <ClinicFormField label="Telefone">
                      <input type="tel" className={clinicFieldClass} placeholder="(11) 99999-9999" value={form.contatoEmergenciaTelefone} onChange={(e) => setForm({ ...form, contatoEmergenciaTelefone: clinicMask.phone(e.target.value) })} />
                    </ClinicFormField>
                  </ClinicFormGrid>
                </ClinicFormSection>

                <ClinicFormSection title="Responsável legal" description="Preencha somente quando aplicável.">
                  <ClinicFormGrid>
                    <ClinicFormField label="Nome do responsável">
                      <input className={clinicFieldClass} placeholder="Nome completo" value={form.responsavelNome} onChange={(e) => setForm({ ...form, responsavelNome: e.target.value })} />
                    </ClinicFormField>
                    <ClinicFormField label="CPF do responsável">
                      <input inputMode="numeric" className={clinicFieldClass} placeholder="000.000.000-00" value={form.responsavelCpf} onChange={(e) => setForm({ ...form, responsavelCpf: clinicMask.cpf(e.target.value) })} />
                    </ClinicFormField>
                    <ClinicFormField label="Parentesco">
                      <input className={clinicFieldClass} placeholder="Parentesco" value={form.responsavelParentesco} onChange={(e) => setForm({ ...form, responsavelParentesco: e.target.value })} />
                    </ClinicFormField>
                    <ClinicFormField label="Telefone do responsável">
                      <input type="tel" className={clinicFieldClass} placeholder="(11) 99999-9999" value={form.responsavelTelefone} onChange={(e) => setForm({ ...form, responsavelTelefone: clinicMask.phone(e.target.value) })} />
                    </ClinicFormField>
                  </ClinicFormGrid>
                </ClinicFormSection>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <ClinicFormHint>
                  O convênio é opcional no cadastro. Quando informado, a carteirinha fica pronta para elegibilidade, autorização e faturamento.
                </ClinicFormHint>
                <ClinicFormSection title="Convênio e plano" description="Vínculo assistencial do paciente com a operadora." icon={CreditCard} tone="blue">
                  <ClinicFormGrid>
                    <ClinicFormField label="Convênio">
                      <ClinicCombobox
                        value={form.convenioId}
                        onChange={(value) => setForm({ ...form, convenioId: value })}
                        placeholder="Sem convênio"
                        searchPlaceholder="Digite o nome do convênio..."
                        options={convenios.map((item) => ({ value: item.id, label: item.nome }))}
                      />
                    </ClinicFormField>
                    <ClinicFormField label="Número da carteirinha">
                      <input className={clinicFieldClass} placeholder="Número impresso na carteirinha" value={form.numeroCarteira} onChange={(e) => setForm({ ...form, numeroCarteira: e.target.value })} />
                    </ClinicFormField>
                    <ClinicFormField label="Plano / produto">
                      <input className={clinicFieldClass} placeholder="Nome do plano" value={form.plano} onChange={(e) => setForm({ ...form, plano: e.target.value })} />
                    </ClinicFormField>
                    <ClinicFormField label="Validade da carteirinha">
                      <input type="date" className={clinicFieldClass} value={form.validadeCarteira} onChange={(e) => setForm({ ...form, validadeCarteira: e.target.value })} />
                    </ClinicFormField>
                  </ClinicFormGrid>
                </ClinicFormSection>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <ClinicFormSection title="Revisão do cadastro" description="Confira as informações principais antes de concluir." icon={ShieldCheck} tone="emerald">
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Paciente</p>
                      <p className="mt-2 text-sm font-bold text-slate-900">{form.nome || 'Nome não informado'}</p>
                      <p className="mt-1 text-xs text-slate-500">{form.cpf || 'CPF não informado'} · {form.rg || 'RG não informado'} · {form.cns || 'CNS não informado'}</p>
                      <p className="mt-1 text-xs text-slate-500">{form.telefone || 'Telefone não informado'} · {form.email || 'E-mail não informado'}</p>
                    </div>
                    <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#0757f2]">Convênio</p>
                      <p className="mt-2 text-sm font-bold text-slate-900">{convenios.find((item) => item.id === form.convenioId)?.nome || 'Sem convênio'}</p>
                      <p className="mt-1 text-xs text-slate-500">{form.numeroCarteira || 'Carteirinha não informada'}{form.plano ? ` · ${form.plano}` : ''}</p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Endereço</p>
                      <p className="mt-2 text-xs text-slate-600">{[form.logradouro, form.numero, form.bairro, form.cidade, form.uf].filter(Boolean).join(', ') || 'Não informado'}</p>
                    </div>
                    <div className="rounded-xl border border-amber-100 bg-amber-50/50 p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">Emergência / responsável</p>
                      <p className="mt-2 text-xs text-slate-600">{form.contatoEmergenciaNome || form.responsavelNome || 'Não informado'}</p>
                      <p className="mt-1 text-xs text-slate-500">{form.contatoEmergenciaTelefone || form.responsavelTelefone || 'Sem telefone adicional'}</p>
                    </div>
                  </div>
                </ClinicFormSection>
                <ClinicFormSection title="Observações e status">
                  <ClinicFormGrid>
                    <ClinicFormField label="Observações cadastrais" className="md:col-span-2">
                      <textarea className={clinicFieldClass + ' min-h-24'} rows={3} placeholder="Informações administrativas relevantes" value={form.observacoesCadastrais} onChange={(e) => setForm({ ...form, observacoesCadastrais: e.target.value })} />
                    </ClinicFormField>
                    <ClinicFormField label="Status cadastral">
                      <select className={clinicFieldClass} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                        <option value="ativo">Ativo</option>
                        <option value="inativo">Inativo</option>
                      </select>
                    </ClinicFormField>
                  </ClinicFormGrid>
                </ClinicFormSection>
              </div>
            )}
          </form>
        </div>
      </ClinicModal>

      <ClinicDrawer
        open={Boolean(drawerPaciente)}
        onOpenChange={(open) => !open && setDrawerPaciente(null)}
        title="Central do paciente"
        description="Cadastro, assistência, agenda, autorizações e financeiro em um só lugar."
        wide
        width="max-w-[1800px]"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" className={clinicSecondaryButtonClass} onClick={() => setDrawerPaciente(null)}>Fechar</button>
            {hasFeature('clinica_agenda') && <button type="button" className={clinicPrimaryButtonClass} onClick={() => setDrawerTab('mapa')}><CalendarDays className="h-4 w-4" />Mapa de horas</button>}
          </div>
        }
      >
        {drawerPaciente && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
              <ClinicProfileAvatar tipo="pacientes" pessoa={drawerPaciente} className="h-16 w-16 text-xl"/>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-bold text-slate-950">{drawerPaciente.nome}</h3>
                  <ClinicStatusBadge tone={drawerPaciente.status === 'inativo' ? 'slate' : 'emerald'}>{drawerPaciente.status === 'inativo' ? 'Paciente inativo' : 'Paciente ativo'}</ClinicStatusBadge>
                </div>
                <p className="mt-1 text-xs text-slate-500">{ageFromDate(drawerPaciente.data_nascimento) !== null ? `${ageFromDate(drawerPaciente.data_nascimento)} anos` : 'Idade não informada'} · {drawerPaciente.data_nascimento || 'Data não informada'} · {drawerPaciente.sexo || '—'}</p>
                <p className="mt-1 text-xs text-slate-500">Prontuário {drawerPaciente.numero_prontuario || 'não informado'} · {unidadeAtual?.nome || 'Todas as unidades'}</p>
              </div>
              <div className="flex flex-wrap gap-2"><button type="button" className={clinicSecondaryButtonClass} onClick={()=>setDrawerTab('observacoes')}><FileText className="h-4 w-4"/>Observações</button><button type="button" className={clinicSecondaryButtonClass} onClick={()=>abrirEdicao(drawerPaciente)}><Pencil className="h-4 w-4"/>Editar cadastro</button></div>
            </div>

            <div className="sticky top-0 z-10 bg-white pb-2">
              <PatientSectionNav value={activeDrawerTab} onChange={setDrawerTab} hasFeature={hasFeature}/>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900"><PatientSectionIcon section={activeDrawerTab} className="h-6 w-6 shrink-0 text-blue-700"/>{activeDrawerLabel}</h2><ClinicPatientLinks pacienteId={drawerPaciente.id} exclude={['pacientes']} compact/>{hasFeature('clinica_agenda')&&<Link className={clinicPrimaryButtonClass} to={clinicPatientLink('/clinica/agenda',drawerPaciente.id,{novo:'1'})}><Plus className="h-4 w-4"/>Agendar paciente</Link>}</div>

            {activeDrawerTab === 'geral' && (
              <div className="grid items-start gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between"><p className="text-sm font-bold text-slate-900">Contato</p><button type="button" onClick={() => abrirEdicao(drawerPaciente)} className="min-h-10 touch-manipulation rounded-lg px-3 text-xs font-semibold text-[#0757f2] hover:bg-blue-50">Editar cadastro</button></div>
              <div className="mt-3 space-y-2 text-xs text-slate-600">
                <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-slate-400" />{drawerPaciente.telefone || 'Não informado'}</p>
                <p className="flex items-center gap-2"><Mail className="h-4 w-4 text-slate-400" />{drawerPaciente.email || 'Não informado'}</p>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between"><p className="text-sm font-bold text-slate-900">Últimos agendamentos</p>{hasFeature('clinica_atendimentos') && <button type="button" onClick={() => setDrawerTab('atendimentos')} className="text-xs font-semibold text-[#0757f2]">Ver atendimentos ›</button>}</div>
              <div className="mt-3 space-y-3">
                {drawerAgenda.length ? drawerAgenda.map((item) => (
                  <div key={item.id} className="flex items-start gap-2">
                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-slate-800">{item.tipo || 'Atendimento'}</p>
                      <p className="mt-0.5 text-[10px] text-slate-500">{new Date(item.inicio).toLocaleDateString('pt-BR')} · {item.clinica_profissionais?.nome || 'Equipe clínica'}</p>
                    </div>
                  </div>
                )) : <p className="text-xs text-slate-500">Sem agendamentos registrados.</p>}
              </div>
            </div>
                <div className="rounded-xl border border-slate-200 p-4 lg:col-span-2">
                  <p className="text-sm font-bold text-slate-900">Informações cadastrais</p>
                  <div className="mt-3 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                    {[
                      ['Nome completo', drawerPaciente.nome],
                      ['Data de nascimento', drawerPaciente.data_nascimento],
                      ['CPF', drawerPaciente.cpf],
                      ['Sexo', drawerPaciente.sexo],
                      ['Telefone secundário', drawerPaciente.telefone_secundario],
                      ['CEP', drawerPaciente.cep],
                      ['Logradouro', drawerPaciente.logradouro],
                      ['Número', drawerPaciente.numero],
                      ['Complemento', drawerPaciente.complemento],
                      ['Bairro', drawerPaciente.bairro],
                      ['Cidade', drawerPaciente.cidade],
                      ['UF', drawerPaciente.uf],
                      ['Prontuário', drawerPaciente.numero_prontuario],
                      ['Nome social', drawerPaciente.nome_social],
                      ['RG', drawerPaciente.rg],
                      ['CNS', drawerPaciente.cns],
                      ['Responsável', drawerPaciente.responsavel_nome],
                      ['Endereço', [drawerPaciente.logradouro, drawerPaciente.numero, drawerPaciente.bairro, drawerPaciente.cidade, drawerPaciente.uf].filter(Boolean).join(', ')],
                    ].map(([label, value]) => <div key={label}><p className="text-xs font-medium text-slate-500">{label}</p><p className="mt-1 break-words font-semibold text-slate-800">{value || 'Não informado'}</p></div>)}
                  </div>
                </div>
              </div>
            )}
            {activeDrawerTab === 'convenios' && (
            <div className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-slate-900">Convênios e elegibilidade</p>
                <button type="button" onClick={() => abrirBeneficiario()} className="inline-flex min-h-10 touch-manipulation items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-[#0757f2]">
                  <Plus className="h-3.5 w-3.5" />Adicionar
                </button>
              </div>
              <div className="mt-3 space-y-3">
                {drawerBeneficios.map((b) => {
                  const historico = historicoElegibilidade
                    .filter((item) => item.beneficiario_id === b.id)
                    .slice(0, 4)
                  const statusElegibilidade = b.elegibilidade_status || 'pendente'

                  return (
                    <div key={b.id} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-xs font-semibold text-slate-900">{b.convenios?.nome || 'Convênio'}</p>
                            <ClinicStatusBadge tone={elegibilidadeTone[statusElegibilidade] || 'slate'}>
                              {elegibilidadeLabel[statusElegibilidade] || statusElegibilidade}
                            </ClinicStatusBadge>
                          </div>
                          <p className="mt-1 text-[10px] text-slate-500">
                            Carteira {b.numero_carteira}{b.plano ? ` · ${b.plano}` : ''}
                          </p>
                          {b.validade_carteira && (
                            <p className="mt-0.5 text-[10px] text-slate-400">
                              Validade {new Date(`${b.validade_carteira}T00:00:00`).toLocaleDateString('pt-BR')}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <button type="button" onClick={() => abrirBeneficiario(b)} className="inline-flex min-h-10 min-w-10 touch-manipulation items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500" title="Editar convênio">
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={checando === b.id || b.ativo === false}
                            onClick={() => verificarElegibilidade(drawerPaciente, b)}
                            className="inline-flex min-h-10 touch-manipulation items-center gap-1 rounded-lg bg-emerald-50 px-2.5 text-[10px] font-semibold text-emerald-700 disabled:opacity-60"
                          >
                            {checando === b.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                            {b.ativo === false ? 'Inativo' : (checando === b.id ? 'Consultando' : 'Verificar')}
                          </button>
                        </div>
                      </div>

                      {b.elegibilidade_verificada_em && (
                        <div className="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-2">
                          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Última verificação</p>
                          <p className="mt-1 text-[10px] text-slate-600">
                            {new Date(b.elegibilidade_verificada_em).toLocaleString('pt-BR')}
                            {b.elegibilidade_protocolo ? ` · Protocolo ${b.elegibilidade_protocolo}` : ''}
                          </p>
                          {b.elegibilidade_mensagem && (
                            <p className="mt-1 text-[10px] leading-4 text-slate-500">{b.elegibilidade_mensagem}</p>
                          )}
                        </div>
                      )}

                      <div className="mt-3 border-t border-slate-200 pt-3">
                        <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Histórico de elegibilidade</p>
                        {loadingHistoricoElegibilidade ? (
                          <div className="mt-2 flex items-center gap-2 text-[10px] text-slate-400">
                            <Loader2 className="h-3 w-3 animate-spin" />Carregando histórico...
                          </div>
                        ) : historico.length ? (
                          <div className="mt-2 space-y-2">
                            {historico.map((item) => (
                              <div key={item.id} className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <ClinicStatusBadge tone={item.elegivel ? 'emerald' : item.status_resultado === 'erro' ? 'amber' : 'rose'}>
                                    {item.elegivel ? 'Elegível' : item.status_resultado === 'erro' ? 'Erro' : 'Não elegível'}
                                  </ClinicStatusBadge>
                                  <span className="text-[9px] text-slate-400">{new Date(item.consultado_em).toLocaleString('pt-BR')}</span>
                                </div>
                                {(item.motivo_negativa || item.resposta) && (
                                  <p className="mt-1.5 text-[10px] leading-4 text-slate-500">{item.motivo_negativa || item.resposta}</p>
                                )}
                                {item.dados_operacionais?.integracao_escopo && (
                                  <p className="mt-1 text-[9px] text-slate-400">
                                    Integração {item.dados_operacionais.integracao_escopo}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="mt-2 text-[10px] text-slate-400">Nenhuma consulta real registrada ainda.</p>
                        )}
                      </div>
                    </div>
                  )
                })}
                {!drawerBeneficios.length && <p className="text-xs text-slate-500">Nenhum convênio vinculado.</p>}
              </div>
            </div>
            )}
            {activeDrawerTab === 'documentos' && (
            <div className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-900">Documentos cadastrais</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">RG, CNS, termos, autorizações e outros documentos versionados.</p>
                </div>
                <button type="button" onClick={() => abrirDocumentoPaciente()} className="inline-flex min-h-10 touch-manipulation items-center gap-1 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-[#0757f2]">
                  <Plus className="h-3.5 w-3.5" />Adicionar
                </button>
              </div>
              <div className="mt-3 space-y-2">
                {loadingDocumentosPaciente ? (
                  <div className="flex items-center gap-2 py-3 text-xs text-slate-400"><Loader2 className="h-4 w-4 animate-spin" />Carregando documentos...</div>
                ) : documentosPaciente.length ? documentosPaciente.map((doc) => (
                  <button key={doc.id} type="button" onClick={() => abrirDocumentoPaciente(doc)} className="flex w-full min-h-12 touch-manipulation items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2 text-left">
                    <span className="flex min-w-0 items-center gap-2">
                      <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-semibold text-slate-800">{doc.tipo}</span>
                        <span className="block truncate text-[10px] text-slate-400">{doc.numero || 'Sem número'}{doc.validade_ate ? ' · validade ' + new Date(doc.validade_ate + 'T00:00:00').toLocaleDateString('pt-BR') : ''}</span>
                      </span>
                    </span>
                    <ClinicStatusBadge tone={doc.status === 'valido' ? 'emerald' : doc.status === 'vencido' ? 'rose' : 'amber'}>{doc.status}</ClinicStatusBadge>
                  </button>
                )) : <p className="py-2 text-xs text-slate-500">Nenhum documento cadastrado.</p>}
              </div>
            </div>
            )}
            {activeDrawerTab === 'privacidade' && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/20 p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="flex items-center gap-2 text-sm font-bold text-slate-900"><ShieldCheck className="h-4 w-4 text-emerald-600" />Consentimentos e privacidade</p>
                  <p className="mt-0.5 text-[10px] text-slate-500">Termos versionados, concessões, revogações e evidências preservadas em auditoria.</p>
                </div>
                <button type="button" onClick={abrirConsentimentoPaciente} className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-emerald-200 bg-white px-3 text-xs font-semibold text-emerald-700">
                  <Plus className="h-3.5 w-3.5" />Registrar
                </button>
              </div>

              <div className="mt-3 space-y-2">
                {loadingConsentimentosPaciente ? (
                  <div className="flex items-center gap-2 py-3 text-xs text-slate-400"><Loader2 className="h-4 w-4 animate-spin" />Carregando consentimentos...</div>
                ) : consentimentosPaciente.length ? consentimentosPaciente.map((consentimento) => (
                  <div key={consentimento.id} className="rounded-lg border border-emerald-100 bg-white p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900">{consentimento.titulo}</p>
                        <p className="mt-1 text-[10px] text-slate-500">{consentimento.tipo} · versão {consentimento.versao_termo} · {consentimento.canal}</p>
                        <p className="mt-1 text-[10px] text-slate-400">Concedido em {new Date(consentimento.concedido_em).toLocaleString('pt-BR')}</p>
                        {consentimento.representante_nome && <p className="mt-1 text-[10px] text-slate-500">Representante: {consentimento.representante_nome}</p>}
                        {consentimento.evidencia_tipo && <p className="mt-1 text-[10px] text-slate-500">Evidência: {consentimento.evidencia_tipo}{consentimento.evidencia_referencia ? ` · ${consentimento.evidencia_referencia}` : ''}</p>}
                        {consentimento.status === 'revogado' && (
                          <p className="mt-1 text-[10px] text-rose-600">Revogado em {new Date(consentimento.revogado_em).toLocaleString('pt-BR')}{consentimento.motivo_revogacao ? ` · ${consentimento.motivo_revogacao}` : ''}</p>
                        )}
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-2">
                        <ClinicStatusBadge tone={consentimento.status === 'concedido' ? 'emerald' : 'rose'}>{consentimento.status}</ClinicStatusBadge>
                        {consentimento.status === 'concedido' && (
                          <button type="button" onClick={() => abrirRevogacaoConsentimento(consentimento)} className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[10px] font-semibold text-rose-700">Revogar</button>
                        )}
                      </div>
                    </div>
                  </div>
                )) : (
                  <p className="py-2 text-xs text-slate-500">Nenhum consentimento registrado.</p>
                )}
              </div>

              {eventosConsentimento.length > 0 && (
                <div className="mt-3 border-t border-emerald-100 pt-3">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-emerald-700">Trilha de auditoria</p>
                  <div className="mt-2 space-y-1.5">
                    {eventosConsentimento.slice(0, 6).map((evento) => (
                      <div key={evento.id} className="flex items-center justify-between gap-2 text-[10px] text-slate-500">
                        <span>{evento.evento === 'concedido' ? 'Consentimento concedido' : 'Consentimento revogado'} · {evento.snapshot?.titulo || evento.snapshot?.tipo || 'termo'}</span>
                        <span className="shrink-0 text-slate-400">{new Date(evento.ocorrido_em).toLocaleString('pt-BR')}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            )}
            {!['geral','convenios','documentos','privacidade','prontuario','atendimentos','guias'].includes(activeDrawerTab) && (
              <ClinicPatientSections key={tenantAtual.id+':'+drawerPaciente.id+':'+activeDrawerTab+':'+(unidadeAtual?.id||'')} tab={activeDrawerTab} tenantId={tenantAtual.id} paciente={drawerPaciente} unidadeId={unidadeAtual?.id||null}/>
            )}
            {['prontuario', 'atendimentos', 'guias'].includes(activeDrawerTab) && (
              <ClinicPatientHistory
                key={tenantAtual.id + ':' + drawerPaciente.id + ':' + activeDrawerTab + ':' + (unidadeAtual?.id || '')}
                tab={activeDrawerTab}
                tenantId={tenantAtual.id}
                pacienteId={drawerPaciente.id}
                unidadeId={unidadeAtual?.id || null}
              />
            )}
          </div>
        )}
      </ClinicDrawer>

      <ClinicModal
        open={consentimentoOpen}
        onOpenChange={(open) => { setConsentimentoOpen(open); if (!open) setConsentimentoForm(consentimentoVazio) }}
        title="Registrar consentimento"
        description="O registro fica versionado e não poderá ser reescrito depois da concessão."
        size="lg"
        footer={<div className="flex justify-end gap-2"><button type="button" onClick={() => setConsentimentoOpen(false)} className={clinicSecondaryButtonClass}>Cancelar</button><button type="submit" form="clinic-consent-form" disabled={salvandoConsentimento} className={clinicPrimaryButtonClass}>{salvandoConsentimento ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}Registrar consentimento</button></div>}
      >
        <form id="clinic-consent-form" onSubmit={registrarConsentimento} className="space-y-4">
          <ClinicFormHint>
            O consentimento fica versionado no histórico. Registre a evidência somente quando ela existir de fato.
          </ClinicFormHint>
          <ClinicFormSection title="Termo e concessão" description="Tipo, versão, canal e data do consentimento." icon={ShieldCheck} tone="blue">
            <ClinicFormGrid>
              <ClinicFormField label="Tipo" required>
                <select className={clinicFieldClass} value={consentimentoForm.tipo} onChange={(e) => setConsentimentoForm({ ...consentimentoForm, tipo: e.target.value })}>
                  <option value="tratamento_dados_pessoais">Tratamento de dados pessoais</option>
                  <option value="comunicacao">Comunicações</option>
                  <option value="teleatendimento">Teleatendimento</option>
                  <option value="imagem_voz">Uso de imagem/voz</option>
                  <option value="pesquisa">Pesquisa</option>
                  <option value="outro">Outro</option>
                </select>
              </ClinicFormField>
              <ClinicFormField label="Versão do termo" required>
                <input required className={clinicFieldClass} value={consentimentoForm.versaoTermo} onChange={(e) => setConsentimentoForm({ ...consentimentoForm, versaoTermo: e.target.value })} placeholder="Ex.: 1.0 / 2026-09" />
              </ClinicFormField>
              <ClinicFormField label="Título do termo" required className="md:col-span-2">
                <input required className={clinicFieldClass} value={consentimentoForm.titulo} onChange={(e) => setConsentimentoForm({ ...consentimentoForm, titulo: e.target.value })} placeholder="Título exibido ao paciente" />
              </ClinicFormField>
              <ClinicFormField label="Canal">
                <select className={clinicFieldClass} value={consentimentoForm.canal} onChange={(e) => setConsentimentoForm({ ...consentimentoForm, canal: e.target.value })}>
                  <option value="presencial">Presencial</option><option value="digital">Digital</option><option value="portal">Portal</option><option value="email">E-mail</option><option value="telefone">Telefone</option><option value="outro">Outro</option>
                </select>
              </ClinicFormField>
              <ClinicFormField label="Concedido em">
                <input type="datetime-local" className={clinicFieldClass} value={consentimentoForm.concedidoEm} onChange={(e) => setConsentimentoForm({ ...consentimentoForm, concedidoEm: e.target.value })} />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
          <ClinicFormSection title="Representante e evidência" description="Preencha quando o consentimento foi dado por responsável ou há evidência vinculada.">
            <ClinicFormGrid>
              <ClinicFormField label="Representante / responsável">
                <input className={clinicFieldClass} placeholder="Nome do representante" value={consentimentoForm.representanteNome} onChange={(e) => setConsentimentoForm({ ...consentimentoForm, representanteNome: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Documento do representante">
                <input className={clinicFieldClass} placeholder="Documento" value={consentimentoForm.representanteDocumento} onChange={(e) => setConsentimentoForm({ ...consentimentoForm, representanteDocumento: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Tipo de evidência">
                <select className={clinicFieldClass} value={consentimentoForm.evidenciaTipo} onChange={(e) => setConsentimentoForm({ ...consentimentoForm, evidenciaTipo: e.target.value })}>
                  <option value="">Sem evidência vinculada</option><option value="assinatura_digital">Assinatura digital</option><option value="documento_assinado">Documento assinado</option><option value="checkbox">Aceite eletrônico</option><option value="gravacao">Gravação</option><option value="outro">Outro</option>
                </select>
              </ClinicFormField>
              <ClinicFormField label="Referência da evidência">
                <input className={clinicFieldClass} placeholder="Arquivo, protocolo ou referência" value={consentimentoForm.evidenciaReferencia} onChange={(e) => setConsentimentoForm({ ...consentimentoForm, evidenciaReferencia: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Hash SHA-256" hint="Opcional; use quando houver hash da evidência." className="md:col-span-2">
                <input className={clinicFieldClass} placeholder="Hash SHA-256 da evidência" value={consentimentoForm.evidenciaHashSha256} onChange={(e) => setConsentimentoForm({ ...consentimentoForm, evidenciaHashSha256: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Observações" className="md:col-span-2">
                <textarea rows={3} className={clinicFieldClass + ' min-h-24'} placeholder="Observações relevantes" value={consentimentoForm.observacoes} onChange={(e) => setConsentimentoForm({ ...consentimentoForm, observacoes: e.target.value })} />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
        </form>
      </ClinicModal>

      <ClinicModal
        open={revogacaoOpen}
        onOpenChange={(open) => { setRevogacaoOpen(open); if (!open) { setConsentimentoRevogar(null); setRevogacaoMotivo('') } }}
        title="Revogar consentimento"
        description={consentimentoRevogar ? `${consentimentoRevogar.titulo} · versão ${consentimentoRevogar.versao_termo}` : 'Consentimento'}
        size="sm"
        footer={<div className="flex justify-end gap-2"><button type="button" onClick={() => setRevogacaoOpen(false)} className={clinicSecondaryButtonClass}>Cancelar</button><button type="submit" form="clinic-revoke-consent-form" disabled={salvandoConsentimento} className="inline-flex items-center justify-center rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{salvandoConsentimento && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Confirmar revogação</button></div>}
      >
        <form id="clinic-revoke-consent-form" onSubmit={revogarConsentimento} className="space-y-4">
          <ClinicFormHint tone="warning">
            A concessão original continuará no histórico; será criado um evento de revogação.
          </ClinicFormHint>
          <ClinicFormSection title="Motivo da revogação" description="Opcional, mas recomendado para manter o contexto auditável." icon={ShieldCheck}>
            <ClinicFormField label="Motivo">
              <textarea rows={4} className={clinicFieldClass + ' min-h-28'} placeholder="Descreva o motivo da revogação" value={revogacaoMotivo} onChange={(e) => setRevogacaoMotivo(e.target.value)} />
            </ClinicFormField>
          </ClinicFormSection>
        </form>
      </ClinicModal>

      <ClinicModal
        open={beneficiarioOpen}
        onOpenChange={(open) => { setBeneficiarioOpen(open); if (!open) setBeneficiarioForm(beneficiarioVazio) }}
        title={beneficiarioForm.id ? "Editar convênio" : "Adicionar convênio"}
        description="Cada carteirinha é mantida separadamente para elegibilidade, autorização e faturamento TISS."
        size="md"
        footer={<div className="flex justify-end gap-2"><button type="button" onClick={() => setBeneficiarioOpen(false)} className={clinicSecondaryButtonClass}>Cancelar</button><button type="submit" form="clinic-beneficiary-form" disabled={salvandoBeneficiario} className={clinicPrimaryButtonClass}>{salvandoBeneficiario ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}Salvar convênio</button></div>}
      >
        <form id="clinic-beneficiary-form" onSubmit={salvarBeneficiario} className="space-y-4">
          <ClinicFormSection title="Convênio do paciente" description="Carteirinha usada na elegibilidade, autorização e faturamento TISS." icon={CreditCard} tone="blue">
            <ClinicFormGrid>
              <ClinicFormField label="Convênio" required>
                <ClinicCombobox
                  required
                  value={beneficiarioForm.convenioId}
                  onChange={(value) => setBeneficiarioForm({ ...beneficiarioForm, convenioId: value })}
                  placeholder="Selecione o convênio"
                  searchPlaceholder="Digite o nome do convênio..."
                  options={convenios.map((item) => ({
                    value: item.id,
                    label: item.nome,
                    description: item.registro_ans || item.codigo_ans ? 'ANS ' + (item.registro_ans || item.codigo_ans) : '',
                  }))}
                />
              </ClinicFormField>
              <ClinicFormField label="Número da carteirinha" required>
                <input required className={clinicFieldClass} placeholder="Número da carteirinha" value={beneficiarioForm.numeroCarteira} onChange={(e) => setBeneficiarioForm({ ...beneficiarioForm, numeroCarteira: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Plano / produto">
                <input className={clinicFieldClass} placeholder="Nome do plano" value={beneficiarioForm.plano} onChange={(e) => setBeneficiarioForm({ ...beneficiarioForm, plano: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Validade da carteirinha">
                <input type="date" className={clinicFieldClass} value={beneficiarioForm.validadeCarteira} onChange={(e) => setBeneficiarioForm({ ...beneficiarioForm, validadeCarteira: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Status do vínculo" className="md:col-span-2">
                <select className={clinicFieldClass} value={beneficiarioForm.ativo ? 'ativo' : 'inativo'} onChange={(e) => setBeneficiarioForm({ ...beneficiarioForm, ativo: e.target.value === 'ativo' })}>
                  <option value="ativo">Vínculo ativo</option>
                  <option value="inativo">Vínculo inativo</option>
                </select>
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
        </form>
      </ClinicModal>

      <ClinicModal
        open={documentoOpen}
        onOpenChange={(open) => { setDocumentoOpen(open); if (!open) setDocumentoForm(documentoPacienteVazio) }}
        title={documentoForm.id ? "Editar documento" : "Adicionar documento"}
        description="Cadastro documental versionado do paciente."
        size="md"
        footer={<div className="flex justify-end gap-2"><button type="button" onClick={() => setDocumentoOpen(false)} className={clinicSecondaryButtonClass}>Cancelar</button><button type="submit" form="clinic-patient-document-form" disabled={salvandoDocumento} className={clinicPrimaryButtonClass}>{salvandoDocumento ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}Salvar documento</button></div>}
      >
        <form id="clinic-patient-document-form" onSubmit={salvarDocumentoPaciente} className="space-y-4">
          <ClinicFormSection title="Documento do paciente" description="Cadastro documental versionado, com emissão, validade e status." icon={FileText} tone="blue">
            <ClinicFormGrid>
              <ClinicFormField label="Tipo do documento" required>
                <input required className={clinicFieldClass} placeholder="Ex.: RG, laudo, termo..." value={documentoForm.tipo} onChange={(e) => setDocumentoForm({ ...documentoForm, tipo: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Número">
                <input className={clinicFieldClass} placeholder="Número do documento" value={documentoForm.numero} onChange={(e) => setDocumentoForm({ ...documentoForm, numero: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Órgão emissor">
                <input className={clinicFieldClass} placeholder="Órgão emissor" value={documentoForm.orgaoEmissor} onChange={(e) => setDocumentoForm({ ...documentoForm, orgaoEmissor: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Status">
                <select className={clinicFieldClass} value={documentoForm.status} onChange={(e) => setDocumentoForm({ ...documentoForm, status: e.target.value })}>
                  <option value="valido">Válido</option>
                  <option value="pendente">Pendente</option>
                  <option value="vencido">Vencido</option>
                  <option value="substituido">Substituído</option>
                </select>
              </ClinicFormField>
              <ClinicFormField label="Emissão"><input type="date" className={clinicFieldClass} value={documentoForm.emitidoEm} onChange={(e) => setDocumentoForm({ ...documentoForm, emitidoEm: e.target.value })} /></ClinicFormField>
              <ClinicFormField label="Validade"><input type="date" className={clinicFieldClass} value={documentoForm.validadeAte} onChange={(e) => setDocumentoForm({ ...documentoForm, validadeAte: e.target.value })} /></ClinicFormField>
              <ClinicFormField label="Observações" className="md:col-span-2">
                <textarea rows={3} className={clinicFieldClass + ' min-h-24'} placeholder="Observações do documento" value={documentoForm.observacoes} onChange={(e) => setDocumentoForm({ ...documentoForm, observacoes: e.target.value })} />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
        </form>
      </ClinicModal>
    </ClinicPage>
  )
}
