import ClinicProfilePhotoEditor, { ClinicProfileAvatar } from '../../../components/clinica/ClinicProfilePhoto'
import { compactarFotoClinica, salvarFotoClinica } from '../../../services/clinicaFotoPerfilService'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, BadgeCheck, Briefcase, Clock3, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import { AgendaClinicaIcon as CalendarDays, DocumentoClinicoIcon as FileText, AtendimentoClinicoIcon as Stethoscope, ProfissionalClinicoIcon as UserCog } from '../../../components/layout/MedSyncCoreIcons'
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
  ClinicSearch,
  ClinicStatusBadge,
  clinicFieldClass,
  clinicPrimaryButtonClass,
  clinicSecondaryButtonClass,
} from '../../../components/clinica/ClinicUI'
import { ClinicDrawer, ClinicModal } from '../../../components/clinica/ClinicOverlay'
import ClinicCepInput from '../../../components/clinica/ClinicCepInput'
import ClinicDataTable from '../../../components/clinica/ClinicDataTable'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { clinicSuccess } from '../../../lib/clinicFeedback'
import { clinicMask } from '../../../utils/clinicMasks'
import { listarDominioTussClinica } from '../../../services/clinicaCadastrosService'
import {
  atualizarProfissionalClinica,
  criarProfissionalClinica,
  excluirExcecaoAgendaProfissionalClinica,
  listarProfissionaisClinica,
  listarUsuariosClinica,
  salvarContratoProfissionalClinica,
  salvarDocumentoProfissionalClinica,
  salvarExcecaoAgendaProfissionalClinica,
  salvarHorariosProfissionalClinica,
} from '../../../services/clinicaTissRuntimeService'

const vazio = {
  unidadeId: null, nome: '', cpf: '', rg: '', orgaoEmissorRg: '', dataNascimento: '',
  telefone: '', celular: '', email: '', cep: '', logradouro: '', numero: '',
  complemento: '', bairro: '', cidade: '', uf: '', chavePix: '', banco: '',
  agencia: '', conta: '', tipoConta: '', conselho: '', codigoConselhoAns: '',
  numeroConselho: '', ufConselho: '', cbo: '', especialidade: '', especialidadesAdicionais: [],
  codigoPrestador: '', usuarioId: '', supervisorId: '', habilitadoTiss: false, ativo: true,
}

const contratoVazio = {
  id: '', unidadeId: null, convenioId: '', numeroContrato: '', tipoVinculo: 'prestacao_servico', formaRemuneracao: 'salario',
  vigenciaInicio: '', vigenciaFim: '', valorSalario: '', percentualRepasse: '',
  valorHora: '', valorFixoProcedimento: '', cargaHorariaMensal: '',
  diaPagamento: '', status: 'ativo', observacoes: '',
}

const documentoVazio = {
  id: '', tipo: '', numero: '', orgaoEmissor: '', emitidoEm: '', validadeAte: '',
  status: 'valido', observacoes: '',
}

const horarioVazio = { diaSemana: 1, horaInicio: '08:00', horaFim: '12:00', intervaloMinutos: 30, ativo: true }
const excecaoVazia = { id: '', tipo: 'bloqueio', inicio: '', fim: '', motivo: '', ativo: true }

const DIAS_SEMANA = {
  1: 'Segunda-feira',
  2: 'Terça-feira',
  3: 'Quarta-feira',
  4: 'Quinta-feira',
  5: 'Sexta-feira',
  6: 'Sábado',
  7: 'Domingo',
}

const toLocalDateTimeInput = (value) => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (part) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const CONSELHO_SIGLA = {
  '01':'CRESS','02':'COREN','03':'CRF','04':'CREFONO','05':'CREFITO',
  '06':'CRM','07':'CRN','08':'CRO','09':'CRP','10':'OUTROS','11':'CRBIO',
  '12':'CRBM','13':'CREF','14':'CRMV','15':'CRTR',
}

const UFS = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO']

export default function ProfissionaisClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [lista, setLista] = useState([])
  const [cbos, setCbos] = useState([])
  const [conselhos, setConselhos] = useState([])
  const [usuarios, setUsuarios] = useState([])
  const [form, setForm] = useState(vazio)
  const [fotoChange, setFotoChange] = useState({file:null,remover:false})
  const fotoSavingRef = useRef(false)
  const [contratoForm, setContratoForm] = useState(contratoVazio)
  const [documentoForm, setDocumentoForm] = useState(documentoVazio)
  const [busca, setBusca] = useState('')
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editandoId, setEditandoId] = useState(null)
  const [gestaoProfissional, setGestaoProfissional] = useState(null)
  const [contratoModalOpen, setContratoModalOpen] = useState(false)
  const [documentoModalOpen, setDocumentoModalOpen] = useState(false)
  const [excecaoModalOpen, setExcecaoModalOpen] = useState(false)
  const [horariosForm, setHorariosForm] = useState([])
  const [excecaoForm, setExcecaoForm] = useState(excecaoVazia)
  const [salvandoDetalhe, setSalvandoDetalhe] = useState(false)

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const [profissionais, tuss24, tuss26, usuariosTenant] = await Promise.all([
        listarProfissionaisClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
        listarDominioTussClinica(24),
        listarDominioTussClinica(26),
        listarUsuariosClinica({ tenantId: tenantAtual.id }),
      ])
      setLista(profissionais)
      setCbos(tuss24)
      setConselhos(tuss26)
      setUsuarios(usuariosTenant)
      return profissionais
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar profissionais.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  const selecionarCbo = (codigo) => {
    const option = cbos.find((row) => row.codigo === codigo)
    setForm((current) => {
      const supervisor = lista.find((item) => item.id === current.supervisorId)
      const supervisorCompativel = !current.supervisorId || supervisor?.cbo === codigo
        || (supervisor?.especialidades_adicionais || []).some((item) => item.cbo === codigo && item.codigo_conselho_ans && item.numero_conselho && item.uf_conselho)
      return {
        ...current,
        cbo: codigo,
        especialidade: option?.display || current.especialidade,
        especialidadesAdicionais: current.especialidadesAdicionais.filter((item) => item.cbo !== codigo),
        supervisorId: supervisorCompativel ? current.supervisorId : '',
      }
    })
  }

  const selecionarConselho = (codigo) => {
    setForm((current) => ({
      ...current,
      codigoConselhoAns: codigo,
      conselho: CONSELHO_SIGLA[codigo] || '',
    }))
  }

  const abrirNovo = () => {
    setFotoChange({file:null,remover:false})
    setEditandoId(null)
    setForm(vazio)
    setContratoForm(contratoVazio)
    setDocumentoForm(documentoVazio)
    setModalOpen(true)
  }

  const abrirEdicao = (profissional) => {
    setFotoChange({file:null,remover:false})
    const contrato = (profissional.clinica_profissional_contratos || []).find((item) => item.status === 'ativo')
      || profissional.clinica_profissional_contratos?.[0]
      || null
    const documento = profissional.clinica_profissional_documentos?.[0] || null

    setEditandoId(profissional.id)
    setForm({
      unidadeId: profissional.unidade_id ?? null,
      nome: profissional.nome || '',
      cpf: profissional.cpf || '',
      rg: profissional.rg || '',
      orgaoEmissorRg: profissional.orgao_emissor_rg || '',
      dataNascimento: profissional.data_nascimento || '',
      telefone: profissional.telefone || '',
      celular: profissional.celular || '',
      email: profissional.email || '',
      cep: profissional.cep || '',
      logradouro: profissional.logradouro || '',
      numero: profissional.numero || '',
      complemento: profissional.complemento || '',
      bairro: profissional.bairro || '',
      cidade: profissional.cidade || '',
      uf: profissional.uf || '',
      chavePix: profissional.chave_pix || '',
      banco: profissional.banco || '',
      agencia: profissional.agencia || '',
      conta: profissional.conta || '',
      tipoConta: profissional.tipo_conta || '',
      conselho: profissional.conselho || '',
      codigoConselhoAns: profissional.codigo_conselho_ans || '',
      numeroConselho: profissional.numero_conselho || '',
      ufConselho: profissional.uf_conselho || '',
      cbo: profissional.cbo || '',
      especialidade: profissional.especialidade || '',
      especialidadesAdicionais: Array.isArray(profissional.especialidades_adicionais) ? profissional.especialidades_adicionais : [],
      codigoPrestador: profissional.codigo_prestador || '',
      usuarioId: profissional.auth_user_id || '',
      supervisorId: profissional.supervisor_id || '',
      habilitadoTiss: profissional.habilitado_tiss === true,
      ativo: profissional.ativo !== false,
    })
    setContratoForm(contrato ? {
      id: contrato.id,
      unidadeId: contrato.unidade_id ?? null,
      convenioId: contrato.convenio_id || '',
      numeroContrato: contrato.numero_contrato || '',
      tipoVinculo: contrato.tipo_vinculo || 'prestacao_servico',
      formaRemuneracao: contrato.forma_remuneracao || 'salario',
      vigenciaInicio: contrato.vigencia_inicio || '',
      vigenciaFim: contrato.vigencia_fim || '',
      valorSalario: contrato.valor_salario ?? '',
      percentualRepasse: contrato.percentual_repasse ?? '',
      valorHora: contrato.valor_hora ?? '',
      valorFixoProcedimento: contrato.valor_fixo_procedimento ?? '',
      cargaHorariaMensal: contrato.carga_horaria_mensal ?? '',
      diaPagamento: contrato.dia_pagamento ?? '',
      status: contrato.status || 'ativo',
      observacoes: contrato.observacoes || '',
    } : contratoVazio)
    setDocumentoForm(documento ? {
      id: documento.id,
      tipo: documento.tipo || '',
      numero: documento.numero || '',
      orgaoEmissor: documento.orgao_emissor || '',
      emitidoEm: documento.emitido_em || '',
      validadeAte: documento.validade_ate || '',
      status: documento.status || 'valido',
      observacoes: documento.observacoes || '',
    } : documentoVazio)
    setModalOpen(true)
  }

  const abrirGestaoProfissional = (profissional) => {
    const unidadeEscalaId = unidadeAtual?.id || profissional.unidade_id || null
    const horarios = (profissional.clinica_profissional_horarios || [])
      .filter((item) => (item.unidade_id || null) === unidadeEscalaId)
      .sort((a, b) => Number(a.dia_semana) - Number(b.dia_semana) || String(a.hora_inicio).localeCompare(String(b.hora_inicio)))
      .map((item) => ({
        id: item.id,
        diaSemana: Number(item.dia_semana),
        horaInicio: String(item.hora_inicio || '').slice(0, 5),
        horaFim: String(item.hora_fim || '').slice(0, 5),
        intervaloMinutos: Number(item.intervalo_minutos || 30),
        ativo: item.ativo !== false,
      }))
    setHorariosForm(horarios)
    setExcecaoForm(excecaoVazia)
    setGestaoProfissional(profissional)
  }

  const adicionarHorarioProfissional = () => {
    setHorariosForm((current) => [...current, { ...horarioVazio }])
  }

  const atualizarHorarioProfissional = (index, patch) => {
    setHorariosForm((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item))
  }

  const removerHorarioProfissional = (index) => {
    setHorariosForm((current) => current.filter((_, itemIndex) => itemIndex !== index))
  }

  const salvarEscalaProfissional = async () => {
    if (!gestaoProfissional?.id) return
    setSalvandoDetalhe(true)
    try {
      const unidadeEscalaId = unidadeAtual?.id || gestaoProfissional.unidade_id || null
      await salvarHorariosProfissionalClinica({
        tenantId: tenantAtual.id,
        profissionalId: gestaoProfissional.id,
        unidadeId: unidadeEscalaId,
        horarios: horariosForm,
      })
      const profissionalId = gestaoProfissional.id
      const profissionais = await carregar()
      const atualizado = profissionais?.find((item) => item.id === profissionalId)
      if (atualizado) abrirGestaoProfissional(atualizado)
      await clinicSuccess('Escala salva!', 'A agenda já passou a validar esses horários no servidor.')
    } catch (error) {
      notify.error(error.message || 'Falha ao salvar a escala do profissional.')
    } finally {
      setSalvandoDetalhe(false)
    }
  }

  const abrirExcecaoProfissional = (excecao = null) => {
    setExcecaoForm(excecao ? {
      id: excecao.id || '',
      tipo: excecao.tipo || 'bloqueio',
      inicio: toLocalDateTimeInput(excecao.inicio),
      fim: toLocalDateTimeInput(excecao.fim),
      motivo: excecao.motivo || '',
      ativo: excecao.ativo !== false,
    } : excecaoVazia)
    setExcecaoModalOpen(true)
  }

  const salvarExcecaoProfissional = async (event) => {
    event.preventDefault()
    if (!gestaoProfissional?.id) return
    setSalvandoDetalhe(true)
    try {
      const unidadeEscalaId = unidadeAtual?.id || gestaoProfissional.unidade_id || null
      await salvarExcecaoAgendaProfissionalClinica({
        tenantId: tenantAtual.id,
        profissionalId: gestaoProfissional.id,
        unidadeId: unidadeEscalaId,
        excecao: excecaoForm,
      })
      const profissionalId = gestaoProfissional.id
      setExcecaoModalOpen(false)
      setExcecaoForm(excecaoVazia)
      const profissionais = await carregar()
      const atualizado = profissionais?.find((item) => item.id === profissionalId)
      if (atualizado) abrirGestaoProfissional(atualizado)
      await clinicSuccess('Exceção salva!', 'O período já será respeitado nos próximos agendamentos.')
    } catch (error) {
      notify.error(error.message || 'Falha ao salvar exceção da agenda.')
    } finally {
      setSalvandoDetalhe(false)
    }
  }

  const excluirExcecaoProfissional = async (excecaoId) => {
    if (!gestaoProfissional?.id || !excecaoId) return
    setSalvandoDetalhe(true)
    try {
      await excluirExcecaoAgendaProfissionalClinica({
        tenantId: tenantAtual.id,
        profissionalId: gestaoProfissional.id,
        excecaoId,
      })
      const profissionalId = gestaoProfissional.id
      const profissionais = await carregar()
      const atualizado = profissionais?.find((item) => item.id === profissionalId)
      if (atualizado) abrirGestaoProfissional(atualizado)
    } catch (error) {
      notify.error(error.message || 'Falha ao excluir exceção da agenda.')
    } finally {
      setSalvandoDetalhe(false)
    }
  }

  const abrirContratoProfissional = (contrato = null) => {
    setContratoForm(contrato ? {
      id: contrato.id || '',
      unidadeId: contrato.unidade_id ?? null,
      convenioId: contrato.convenio_id || '',
      numeroContrato: contrato.numero_contrato || '',
      tipoVinculo: contrato.tipo_vinculo || 'prestacao_servico',
      formaRemuneracao: contrato.forma_remuneracao || 'salario',
      vigenciaInicio: contrato.vigencia_inicio || '',
      vigenciaFim: contrato.vigencia_fim || '',
      valorSalario: contrato.valor_salario ?? '',
      percentualRepasse: contrato.percentual_repasse ?? '',
      valorHora: contrato.valor_hora ?? '',
      valorFixoProcedimento: contrato.valor_fixo_procedimento ?? '',
      cargaHorariaMensal: contrato.carga_horaria_mensal ?? '',
      diaPagamento: contrato.dia_pagamento ?? '',
      status: contrato.status || 'ativo',
      observacoes: contrato.observacoes || '',
    } : { ...contratoVazio, unidadeId: gestaoProfissional?.unidade_id ?? unidadeAtual?.id ?? null })
    setContratoModalOpen(true)
  }

  const salvarContratoDetalhe = async (event) => {
    event.preventDefault()
    if (!gestaoProfissional?.id) return
    setSalvandoDetalhe(true)
    try {
      await salvarContratoProfissionalClinica({
        tenantId: tenantAtual.id,
        profissionalId: gestaoProfissional.id,
        unidadeId: unidadeAtual?.id || null,
        contrato: contratoForm,
      })
      const profissionalId = gestaoProfissional.id
      setContratoModalOpen(false)
      setContratoForm(contratoVazio)
      const profissionais = await carregar()
      const atualizado = profissionais?.find((item) => item.id === profissionalId)
      if (atualizado) setGestaoProfissional(atualizado)
      await clinicSuccess('Contrato salvo!', 'A vigência e a remuneração foram registradas sem substituir os demais contratos.')
    } catch (error) {
      notify.error(error.message || 'Falha ao salvar contrato do profissional.')
    } finally {
      setSalvandoDetalhe(false)
    }
  }

  const abrirDocumentoProfissional = (documento = null) => {
    setDocumentoForm(documento ? {
      id: documento.id || '',
      tipo: documento.tipo || '',
      numero: documento.numero || '',
      orgaoEmissor: documento.orgao_emissor || '',
      emitidoEm: documento.emitido_em || '',
      validadeAte: documento.validade_ate || '',
      status: documento.status || 'valido',
      observacoes: documento.observacoes || '',
    } : documentoVazio)
    setDocumentoModalOpen(true)
  }

  const salvarDocumentoDetalhe = async (event) => {
    event.preventDefault()
    if (!gestaoProfissional?.id) return
    setSalvandoDetalhe(true)
    try {
      await salvarDocumentoProfissionalClinica({
        tenantId: tenantAtual.id,
        profissionalId: gestaoProfissional.id,
        documento: documentoForm,
      })
      const profissionalId = gestaoProfissional.id
      setDocumentoModalOpen(false)
      setDocumentoForm(documentoVazio)
      const profissionais = await carregar()
      const atualizado = profissionais?.find((item) => item.id === profissionalId)
      if (atualizado) setGestaoProfissional(atualizado)
      await clinicSuccess('Documento salvo!', 'O histórico documental do profissional foi atualizado.')
    } catch (error) {
      notify.error(error.message || 'Falha ao salvar documento do profissional.')
    } finally {
      setSalvandoDetalhe(false)
    }
  }
  const salvar = async (event) => {
    event.preventDefault()
    if (!tenantAtual?.id || salvando || fotoSavingRef.current) return
    fotoSavingRef.current = true
    setSalvando(true)
    try {
      const fotoBlob = fotoChange.file ? await compactarFotoClinica(fotoChange.file) : null
      const payload = {
        tenantId: tenantAtual.id,
        unidadeId: unidadeAtual?.id || null,
        profissional: form,
        contrato: contratoForm.vigenciaInicio ? contratoForm : null,
        documento: documentoForm.tipo || documentoForm.numero ? documentoForm : null,
      }
      const cadastro = editandoId
        ? await atualizarProfissionalClinica({ ...payload, profissionalId: editandoId })
        : await criarProfissionalClinica(payload)
      let erroFoto = null
      if (fotoBlob || fotoChange.remover) {
        try { await salvarFotoClinica({tenantId:payload.tenantId,tipo:'profissionais',id:cadastro.id,blob:fotoBlob,remover:fotoChange.remover}) }
        catch (error) { erroFoto = error }
      }
      setFotoChange({file:null,remover:false})
      setModalOpen(false)
      setEditandoId(null)
      setForm(vazio)
      setContratoForm(contratoVazio)
      setDocumentoForm(documentoVazio)
      await carregar()
      if (erroFoto) { notify.error('Cadastro salvo, mas a foto não foi atualizada. Abra a edição e tente novamente: ' + erroFoto.message); return }
      await clinicSuccess(
        editandoId ? 'Profissional atualizado!' : 'Profissional cadastrado!',
        form.supervisorId
          ? 'Estagiário vinculado ao supervisor. A identidade do supervisor será utilizada nos campos profissionais do XML TISS; o executor permanece identificado no prontuário e na agenda.'
          : form.habilitadoTiss
            ? 'O cadastro passou pela validação regulatória TISS de CBO, conselho e UF.'
            : 'O profissional foi cadastrado sem habilitação TISS; ela pode ser configurada quando houver dados regulatórios completos.',
      )
    } catch (error) {
      notify.error(error.message || (editandoId ? 'Falha ao atualizar profissional.' : 'Falha ao cadastrar profissional.'))
    } finally {
      fotoSavingRef.current = false
      setSalvando(false)
    }
  }

  const filtrados = useMemo(
    () => lista.filter((p) =>
      [p.nome, p.cbo, p.especialidade, p.numero_conselho, p.conselho, lista.find((sup) => sup.id === p.supervisor_id)?.nome, ...(p.especialidades_adicionais || []).flatMap((item) => [item.cbo, item.especialidade])]
        .filter(Boolean).join(' ').toLowerCase().includes(busca.toLowerCase())
    ),
    [lista, busca]
  )

  const supervisoresDisponiveis = useMemo(() => lista.filter((p) => p.id !== editandoId && p.ativo !== false && !p.supervisor_id && p.habilitado_tiss === true && p.codigo_conselho_ans && p.numero_conselho && p.uf_conselho && (p.codigo_prestador || String(p.cpf || '').replace(/\D/g, '').length === 11) && (!form.cbo || p.cbo === form.cbo || (p.especialidades_adicionais || []).some((item) => item.cbo === form.cbo && item.codigo_conselho_ans && item.numero_conselho && item.uf_conselho))), [lista, editandoId, form.cbo])
  const habilitados = useMemo(() => lista.filter((p) => p.habilitado_tiss || p.supervisor_id).length, [lista])
  const pendentesTiss = useMemo(() => lista.filter((p) => !p.habilitado_tiss && !p.supervisor_id).length, [lista])
  const vinculadosUsuario = useMemo(() => lista.filter((p) => Boolean(p.auth_user_id)).length, [lista])
  const usuariosDisponiveis = useMemo(
    () => usuarios.filter((usuario) => !lista.some((profissional) => (
      profissional.id !== editandoId && profissional.auth_user_id === usuario.id
    ))),
    [usuarios, lista, editandoId],
  )

  return (
    <ClinicPage>
      <ClinicPageHeader
        title="Profissionais"
        description="Equipe clínica com CBO TUSS 24, conselho TUSS 26 e habilitação regulatória separada do cadastro administrativo."
        icon={Stethoscope}
        eyebrow="Profissionais › Lista"
        actions={
          <button type="button" onClick={abrirNovo} className={clinicPrimaryButtonClass}>
            <Plus className="h-4 w-4" />Novo profissional
          </button>
        }
      />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ClinicMetricCard label="Profissionais cadastrados" value={lista.length} hint="equipe da unidade" icon={UserCog} tone="sky" />
        <ClinicMetricCard label="Com acesso vinculado" value={vinculadosUsuario} hint="veem apenas os próprios atendimentos" icon={ShieldCheck} tone="violet" />
        <ClinicMetricCard label="Habilitados para TISS" value={habilitados} hint="cadastro regulatório completo" icon={BadgeCheck} tone="emerald" />
        <ClinicMetricCard label="Pendentes para TISS" value={pendentesTiss} hint="não impede uso administrativo" icon={AlertTriangle} tone="amber" />
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.05)]">
        <div className="border-b border-slate-100 p-4">
          <ClinicSearch value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar profissional, CBO, especialidade ou conselho..." />
        </div>

        <ClinicDataTable
          data={filtrados}
          loading={loading}
          loadingLabel="Carregando profissionais..."
          emptyTitle="Nenhum profissional encontrado"
          emptyDescription="Cadastre um profissional ou ajuste a busca."
          emptyIcon={Stethoscope}
          minWidth="920px"
          pageSize={12}
          initialSort={{ key:'nome', direction:'asc' }}
          columns={[
            { key:'nome', header:'Profissional', cell:(p)=><div className="flex items-center gap-3"><ClinicProfileAvatar tipo="profissionais" pessoa={p} className="h-9 w-9 text-xs"/><div><p className="text-sm font-semibold text-slate-900">{p.nome}</p><p className="text-[10px] text-slate-400">{p.supervisor_id ? `Estagiário · supervisionado por ${lista.find((sup) => sup.id === p.supervisor_id)?.nome || 'supervisor não localizado'}` : `${p.cpf || 'CPF não informado'} · ${p.ativo===false?'Inativo':'Ativo'}`}</p></div></div> },
            { key:'especialidade', header:'Especialidade / ocupação', className:'text-xs text-slate-600', cell:(p)=>[p.especialidade, ...(p.especialidades_adicionais || []).map((item) => item.especialidade)].filter(Boolean).join(' · ') || '—' },
            { key:'cbo', header:'CBO TUSS 24', className:'text-xs font-semibold text-slate-800', cell:(p)=>p.cbo||'—' },
            { key:'conselho', header:'Conselho TUSS 26', sortValue:(p)=>p.codigo_conselho_ans || p.conselho || '', cell:(p)=>{const supervisor=lista.find((item)=>item.id===p.supervisor_id);return p.supervisor_id?<div className="text-xs text-violet-700">Via supervisor<span className="block text-[10px] text-slate-400">{supervisor?.nome||'Supervisor não localizado'}</span></div>:<div className="text-xs text-slate-600">{p.codigo_conselho_ans?`${p.codigo_conselho_ans} · ${p.conselho || 'Conselho'}`:(p.conselho||'—')}{p.numero_conselho?<span className="block text-[10px] text-slate-400">{p.numero_conselho}{p.uf_conselho?`/${p.uf_conselho}`:''}</span>:null}</div>} },
            { key:'contrato', header:'Contrato / remuneração', sortValue:(p)=>{const contrato=(p.clinica_profissional_contratos||[]).find((item)=>item.status==='ativo')||p.clinica_profissional_contratos?.[0];return contrato?.valor_salario ?? contrato?.percentual_repasse ?? 0}, cell:(p)=>{const contrato=(p.clinica_profissional_contratos||[]).find((item)=>item.status==='ativo')||p.clinica_profissional_contratos?.[0];if(!contrato)return '—';const valor=contrato.forma_remuneracao==='salario'&&contrato.valor_salario!=null?Number(contrato.valor_salario).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):contrato.forma_remuneracao==='repasse_percentual'&&contrato.percentual_repasse!=null?`${Number(contrato.percentual_repasse)}%`:contrato.forma_remuneracao;return <div className="text-xs text-slate-600"><span className="font-semibold text-slate-800">{valor}</span><span className="block text-[10px] text-slate-400">{contrato.vigencia_inicio} a {contrato.vigencia_fim||'vigente'}</span></div>} },
            { key:'codigo_prestador', header:'Código prestador', className:'text-xs text-slate-600', cell:(p)=>p.codigo_prestador||'—' },
            { key:'usuario', header:'Acesso MedSync', sortValue:(p)=>p.auth_user_id?1:0, cell:(p)=><ClinicStatusBadge tone={p.auth_user_id?'violet':'slate'}>{p.auth_user_id?'Usuário vinculado':'Sem vínculo'}</ClinicStatusBadge> },
            { key:'habilitado_tiss', header:'Status TISS', sortValue:(p)=>(p.habilitado_tiss||p.supervisor_id)?1:0, cell:(p)=><ClinicStatusBadge tone={p.supervisor_id?'violet':p.habilitado_tiss?'emerald':'amber'}>{p.supervisor_id?'Via supervisor':p.habilitado_tiss?'Pronto TISS':'Não habilitado'}</ClinicStatusBadge> },
            { key:'acoes', header:'Ações', sortable:false, headerClassName:'text-center', className:'text-center', cell:(p)=><div className="flex items-center justify-center gap-1"><button type="button" onClick={()=>abrirEdicao(p)} className="flex min-h-11 min-w-11 touch-manipulation items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-blue-200 hover:bg-blue-50 hover:text-[#0757f2]" title="Editar profissional"><Pencil className="h-4 w-4"/></button><button type="button" onClick={()=>abrirGestaoProfissional(p)} className="flex min-h-11 min-w-11 touch-manipulation items-center justify-center rounded-lg border border-violet-200 bg-violet-50 text-violet-600 transition hover:bg-violet-100" title="Contratos, documentos e agenda"><Briefcase className="h-4 w-4"/></button></div> },
          ]}
        />
      </section>

      <ClinicModal
        open={modalOpen}
        onOpenChange={(open) => { if (salvando || fotoSavingRef.current) return; setModalOpen(open); if (!open) { setFotoChange({file:null,remover:false}); setEditandoId(null); setForm(vazio); setContratoForm(contratoVazio); setDocumentoForm(documentoVazio) } }}
        title={editandoId ? "Editar profissional" : "Cadastrar profissional"}
        description="Dados administrativos e habilitação TISS ficam separados para não inventar informação regulatória."
        size="xl"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" disabled={salvando} onClick={() => setModalOpen(false)} className={clinicSecondaryButtonClass}>Cancelar</button>
            <button type="submit" form="clinic-new-professional" disabled={salvando} className={clinicPrimaryButtonClass}>
              {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}{editandoId ? 'Salvar alterações' : 'Cadastrar profissional'}
            </button>
          </div>
        }
      >
        <form id="clinic-new-professional" onSubmit={salvar} className="space-y-4">
          <ClinicFormHint>
            Cadastre primeiro a identidade profissional e o acesso. Informe o CBO da especialidade. Os códigos de cobrança são configurados uma vez por convênio, CBO e tipo de sessão em Clínica › Convênios.
          </ClinicFormHint>

          <ClinicProfilePhotoEditor tipo="profissionais" pessoa={{id:editandoId,nome:form.nome,foto_atualizada_em:lista.find(p=>p.id===editandoId)?.foto_atualizada_em}} change={fotoChange} onChange={setFotoChange} disabled={salvando}/>
          <ClinicFormSection title="Identificação profissional" description="Dados básicos usados na agenda, no atendimento e na identificação do prestador." icon={Stethoscope} tone="blue">
            <ClinicFormGrid>
              <ClinicFormField label="Nome completo" required className="md:col-span-2">
                <input required autoFocus autoComplete="name" className={clinicFieldClass} placeholder="Nome completo do profissional" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="CPF">
                <input inputMode="numeric" className={clinicFieldClass} placeholder="000.000.000-00" value={form.cpf} onChange={(e) => setForm({ ...form, cpf: clinicMask.cpf(e.target.value) })} />
              </ClinicFormField>
              <ClinicFormField label="Código do prestador na operadora" hint="Pode variar conforme o convênio.">
                <input className={clinicFieldClass} placeholder="Código do prestador" value={form.codigoPrestador} onChange={(e) => setForm({ ...form, codigoPrestador: e.target.value })} />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>

          <ClinicFormSection title="Identificação e contato" description="Dados pessoais e canais de comunicação do profissional.">
            <ClinicFormGrid columns={3}>
              <ClinicFormField label="RG">
                <input className={clinicFieldClass} placeholder="Número do RG" value={form.rg} onChange={(e) => setForm({ ...form, rg: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Órgão emissor">
                <input className={clinicFieldClass} placeholder="Ex.: SSP" value={form.orgaoEmissorRg} onChange={(e) => setForm({ ...form, orgaoEmissorRg: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Data de nascimento">
                <input type="date" className={clinicFieldClass} value={form.dataNascimento} onChange={(e) => setForm({ ...form, dataNascimento: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Telefone">
                <input type="tel" autoComplete="tel" className={clinicFieldClass} placeholder="(11) 0000-0000" value={form.telefone} onChange={(e) => setForm({ ...form, telefone: clinicMask.phone(e.target.value) })} />
              </ClinicFormField>
              <ClinicFormField label="Celular / WhatsApp">
                <input type="tel" className={clinicFieldClass} placeholder="(11) 99999-9999" value={form.celular} onChange={(e) => setForm({ ...form, celular: clinicMask.phone(e.target.value) })} />
              </ClinicFormField>
              <ClinicFormField label="E-mail">
                <input type="email" autoComplete="email" className={clinicFieldClass} placeholder="profissional@clinica.com.br" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>

          <ClinicFormSection title="Acesso do especialista ao MedSync" description="Vincule o cadastro profissional a uma conta de usuário para aplicar a fila individual de atendimentos." icon={ShieldCheck} tone="violet">
            <ClinicFormField label="Usuário do MedSync" hint="Usuários vinculados e não administradores verão somente os próprios atendimentos.">
              <ClinicCombobox
                value={form.usuarioId}
                onChange={(value) => setForm({ ...form, usuarioId: value })}
                placeholder="Sem usuário vinculado"
                searchPlaceholder="Digite nome ou e-mail do usuário..."
                options={usuariosDisponiveis.map((usuario) => ({
                  value: usuario.id,
                  label: usuario.nome_completo || usuario.email || 'Usuário',
                  description: usuario.email || '',
                }))}
              />
            </ClinicFormField>
          </ClinicFormSection>

          <ClinicFormSection title="Vínculo de estágio e supervisão" description="O estagiário permanece como executor nos registros internos; o supervisor habilitado fornece a identificação profissional exigida no TISS." icon={ShieldCheck} tone="violet">
            <ClinicFormField label="Supervisor responsável" hint="Deixe vazio para um profissional regular. Ao selecionar um supervisor, este cadastro será tratado como estagiário e não exigirá conselho próprio para o XML.">
              <ClinicCombobox value={form.supervisorId} onChange={(value) => setForm((current) => ({ ...current, supervisorId: value, habilitadoTiss: value ? false : current.habilitadoTiss }))} placeholder="Sem supervisor (profissional regular)" searchPlaceholder="Buscar supervisor habilitado..." options={supervisoresDisponiveis.map((p) => ({ value: p.id, label: p.nome, description: `${p.cbo || 'CBO não informado'} · ${p.conselho || 'Conselho'} ${p.numero_conselho || ''}/${p.uf_conselho || ''}` }))} />
            </ClinicFormField>
            {form.supervisorId ? <p className="rounded-lg border border-violet-200 bg-violet-50 p-3 text-xs leading-5 text-violet-900">Cadastro configurado como estagiário. O nome do estagiário continuará na agenda e no prontuário; o XML utilizará o supervisor e o registro profissional correspondente à CBO do atendimento.</p> : null}
          </ClinicFormSection>

          <ClinicFormSection title="Habilitação profissional TISS" description="Ative apenas quando os dados de conselho e CBO forem reais e completos." icon={ShieldCheck}>
            <label className={`mb-4 flex cursor-pointer items-start justify-between gap-4 rounded-xl border p-4 ${form.habilitadoTiss ? 'border-emerald-200 bg-emerald-50/50' : 'border-slate-200 bg-slate-50/50'}`}>
              <div className="flex gap-3">
                <ShieldCheck className={`mt-0.5 h-5 w-5 ${form.habilitadoTiss ? 'text-emerald-600' : 'text-slate-400'}`} />
                <div>
                  <p className="text-sm font-bold text-slate-900">Habilitado para uso profissional no TISS</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">Ao ativar, CBO, conselho, número e UF passam a ser obrigatórios.</p>
                </div>
              </div>
              <input type="checkbox" disabled={Boolean(form.supervisorId)} checked={form.habilitadoTiss} onChange={(e) => setForm({ ...form, habilitadoTiss: e.target.checked })} className="mt-1 h-5 w-5 rounded border-slate-300 text-emerald-600" />
            </label>
            <ClinicFormGrid>
              <ClinicFormField label="CBO principal — TUSS 24" required={form.habilitadoTiss}>
                <ClinicCombobox
                  required={form.habilitadoTiss}
                  value={form.cbo}
                  onChange={(value) => selecionarCbo(value)}
                  placeholder="Selecione o CBO oficial"
                  searchPlaceholder="Digite código ou descrição do CBO..."
                  options={cbos.filter((row) => row.codigo !== '999999').map((row) => ({
                    value: row.codigo,
                    label: row.codigo + ' · ' + row.display,
                    description: row.display,
                  }))}
                />
              </ClinicFormField>
              <ClinicFormField label="Especialidade / ocupação">
                <input readOnly className={`${clinicFieldClass} bg-slate-50`} value={form.especialidade} placeholder="Preenchida pelo CBO" />
              </ClinicFormField>
              <div className="md:col-span-2 rounded-xl border border-blue-200 bg-blue-50/30 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div><p className="text-sm font-bold text-slate-900">Especialidades adicionais</p><p className="text-xs text-slate-500">Cadastre somente ocupações habilitadas, com o registro profissional correspondente.</p></div>
                  <button type="button" className={clinicSecondaryButtonClass} onClick={() => setForm((current) => ({ ...current, especialidadesAdicionais: [...current.especialidadesAdicionais, { cbo: '', especialidade: '', codigo_conselho_ans: '', conselho: '', numero_conselho: '', uf_conselho: '' }] }))} disabled={form.especialidadesAdicionais.length >= 30}>Adicionar especialidade</button>
                </div>
                {form.especialidadesAdicionais.map((item, index) => {
                  const alterar = (patch) => setForm((current) => ({ ...current, especialidadesAdicionais: current.especialidadesAdicionais.map((row, i) => i === index ? { ...row, ...patch } : row) }))
                  return <div key={index} className="mt-3 rounded-lg border border-slate-200 bg-white p-3">
                    <div className="mb-2 flex items-center justify-between"><span className="text-xs font-bold">Especialidade {index + 1}</span><button type="button" className="text-xs font-semibold text-rose-600" onClick={() => setForm((current) => ({ ...current, especialidadesAdicionais: current.especialidadesAdicionais.filter((_, i) => i !== index) }))}>Remover</button></div>
                    <ClinicFormGrid>
                      <ClinicFormField label="CBO adicional" required>
                        <ClinicCombobox required value={item.cbo} onChange={(value) => alterar({ cbo: value, especialidade: cbos.find((row) => row.codigo === value)?.display || '' })} placeholder="Selecione o CBO" searchPlaceholder="Pesquisar CBO" options={cbos.filter((row) => row.codigo !== '999999' && row.codigo !== form.cbo && !form.especialidadesAdicionais.some((other, i) => i !== index && other.cbo === row.codigo)).map((row) => ({ value: row.codigo, label: row.codigo + ' · ' + row.display }))}/>
                      </ClinicFormField>
                      <ClinicFormField label="Conselho da especialidade" required>
                        <ClinicCombobox required value={item.codigo_conselho_ans} onChange={(value) => alterar({ codigo_conselho_ans: value, conselho: CONSELHO_SIGLA[value] || value })} placeholder="Selecione o conselho" options={conselhos.map((row) => ({ value: row.codigo, label: row.codigo + ' · ' + row.display }))}/>
                      </ClinicFormField>
                      <ClinicFormField label="Número do conselho" required><input required className={clinicFieldClass} value={item.numero_conselho} onChange={(event) => alterar({ numero_conselho: event.target.value.replace(/\D/g, '') })}/></ClinicFormField>
                      <ClinicFormField label="UF do conselho" required><select required className={clinicFieldClass} value={item.uf_conselho} onChange={(event) => alterar({ uf_conselho: event.target.value })}><option value="">Selecione</option>{'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ').map((uf) => <option key={uf}>{uf}</option>)}</select></ClinicFormField>
                    </ClinicFormGrid>
                  </div>
                })}
              </div>
              <ClinicFormField label="Conselho — TUSS 26" required={form.habilitadoTiss}>
                <ClinicCombobox
                  required={form.habilitadoTiss}
                  value={form.codigoConselhoAns}
                  onChange={(value) => selecionarConselho(value)}
                  placeholder="Selecione o conselho oficial"
                  searchPlaceholder="Digite conselho ou código TISS..."
                  options={conselhos.map((row) => ({
                    value: row.codigo,
                    label: row.codigo + ' · ' + row.display,
                    description: row.display,
                  }))}
                />
              </ClinicFormField>
              <ClinicFormField label="Número do conselho" required={form.habilitadoTiss}>
                <input required={form.habilitadoTiss} className={clinicFieldClass} placeholder="Número do registro" value={form.numeroConselho} onChange={(e) => setForm({ ...form, numeroConselho: clinicMask.crm(e.target.value) })} />
              </ClinicFormField>
              <ClinicFormField label="UF do conselho" required={form.habilitadoTiss}>
                <select required={form.habilitadoTiss} className={clinicFieldClass} value={form.ufConselho} onChange={(e) => setForm({ ...form, ufConselho: clinicMask.uf(e.target.value) })}>
                  <option value="">Selecione</option>
                  {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
                </select>
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>

          <ClinicFormSection title="Endereço" description="Use o CEP para preencher automaticamente os dados disponíveis.">
            <ClinicFormGrid columns={4}>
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
                <input className={clinicFieldClass} placeholder="Sala, conjunto..." value={form.complemento} onChange={(e) => setForm({ ...form, complemento: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Bairro">
                <input className={clinicFieldClass} placeholder="Bairro" value={form.bairro} onChange={(e) => setForm({ ...form, bairro: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Cidade">
                <input className={clinicFieldClass} placeholder="Cidade" value={form.cidade} onChange={(e) => setForm({ ...form, cidade: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="UF">
                <select className={clinicFieldClass} value={form.uf} onChange={(e) => setForm({ ...form, uf: clinicMask.uf(e.target.value) })}><option value="">Selecione</option>{UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}</select>
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>

          <ClinicFormSection title="Contrato e remuneração" description="Registre a vigência e a regra financeira realmente acordada." icon={Briefcase} tone="violet">
            <ClinicFormGrid columns={3}>
              <ClinicFormField label="Número do contrato">
                <input className={clinicFieldClass} placeholder="Número ou referência" value={contratoForm.numeroContrato} onChange={(e) => setContratoForm({ ...contratoForm, numeroContrato: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Tipo de vínculo">
                <select className={clinicFieldClass} value={contratoForm.tipoVinculo} onChange={(e) => setContratoForm({ ...contratoForm, tipoVinculo: e.target.value })}>
                  <option value="clt">CLT</option><option value="pj">PJ</option><option value="autonomo">Autônomo</option><option value="prestacao_servico">Prestação de serviço</option><option value="cooperado">Cooperado</option><option value="outro">Outro</option>
                </select>
              </ClinicFormField>
              <ClinicFormField label="Forma de remuneração">
                <select className={clinicFieldClass} value={contratoForm.formaRemuneracao} onChange={(e) => setContratoForm({ ...contratoForm, formaRemuneracao: e.target.value })}>
                  <option value="salario">Salário</option><option value="repasse_percentual">Repasse percentual</option><option value="valor_procedimento">Valor por procedimento</option><option value="hora">Valor/hora</option><option value="misto">Misto</option>
                </select>
              </ClinicFormField>
              <ClinicFormField label="Vigência inicial">
                <input type="date" className={clinicFieldClass} value={contratoForm.vigenciaInicio} onChange={(e) => setContratoForm({ ...contratoForm, vigenciaInicio: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Vigência final">
                <input type="date" className={clinicFieldClass} value={contratoForm.vigenciaFim} onChange={(e) => setContratoForm({ ...contratoForm, vigenciaFim: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Salário acordado">
                <input type="number" min="0" step="0.01" className={clinicFieldClass} placeholder="R$" value={contratoForm.valorSalario} onChange={(e) => setContratoForm({ ...contratoForm, valorSalario: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Repasse percentual">
                <input type="number" min="0" max="100" step="0.01" className={clinicFieldClass} placeholder="%" value={contratoForm.percentualRepasse} onChange={(e) => setContratoForm({ ...contratoForm, percentualRepasse: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Valor por hora">
                <input type="number" min="0" step="0.01" className={clinicFieldClass} placeholder="R$" value={contratoForm.valorHora} onChange={(e) => setContratoForm({ ...contratoForm, valorHora: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Valor fixo por procedimento">
                <input type="number" min="0" step="0.01" className={clinicFieldClass} placeholder="R$" value={contratoForm.valorFixoProcedimento} onChange={(e) => setContratoForm({ ...contratoForm, valorFixoProcedimento: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Carga horária mensal">
                <input type="number" min="0" step="0.01" className={clinicFieldClass} placeholder="Horas" value={contratoForm.cargaHorariaMensal} onChange={(e) => setContratoForm({ ...contratoForm, cargaHorariaMensal: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Dia de pagamento">
                <input type="number" min="1" max="31" className={clinicFieldClass} placeholder="1 a 31" value={contratoForm.diaPagamento} onChange={(e) => setContratoForm({ ...contratoForm, diaPagamento: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Observações do contrato" className="xl:col-span-3">
                <textarea rows={3} className={clinicFieldClass + ' min-h-24'} placeholder="Regras específicas, observações ou condições" value={contratoForm.observacoes} onChange={(e) => setContratoForm({ ...contratoForm, observacoes: e.target.value })} />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>

          <ClinicFormSection title="Documentação" description="Documento principal; outros documentos podem ser adicionados depois." icon={FileText}>
            <ClinicFormGrid columns={3}>
              <ClinicFormField label="Tipo do documento">
                <input className={clinicFieldClass} placeholder="CRM, diploma, certidão..." value={documentoForm.tipo} onChange={(e) => setDocumentoForm({ ...documentoForm, tipo: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Número">
                <input className={clinicFieldClass} placeholder="Número do documento" value={documentoForm.numero} onChange={(e) => setDocumentoForm({ ...documentoForm, numero: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Órgão emissor">
                <input className={clinicFieldClass} placeholder="Órgão emissor" value={documentoForm.orgaoEmissor} onChange={(e) => setDocumentoForm({ ...documentoForm, orgaoEmissor: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Emissão">
                <input type="date" className={clinicFieldClass} value={documentoForm.emitidoEm} onChange={(e) => setDocumentoForm({ ...documentoForm, emitidoEm: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Validade">
                <input type="date" className={clinicFieldClass} value={documentoForm.validadeAte} onChange={(e) => setDocumentoForm({ ...documentoForm, validadeAte: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Status">
                <select className={clinicFieldClass} value={documentoForm.status} onChange={(e) => setDocumentoForm({ ...documentoForm, status: e.target.value })}><option value="valido">Válido</option><option value="pendente">Pendente</option><option value="vencido">Vencido</option></select>
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>

          <ClinicFormSection title="Dados bancários" description="Informações administrativas para pagamento e repasse.">
            <ClinicFormGrid columns={3}>
              <ClinicFormField label="Chave PIX">
                <input className={clinicFieldClass} placeholder="CPF, e-mail, telefone ou chave aleatória" value={form.chavePix} onChange={(e) => setForm({ ...form, chavePix: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Banco">
                <input className={clinicFieldClass} placeholder="Banco" value={form.banco} onChange={(e) => setForm({ ...form, banco: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Agência">
                <input className={clinicFieldClass} placeholder="Agência" value={form.agencia} onChange={(e) => setForm({ ...form, agencia: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Conta">
                <input className={clinicFieldClass} placeholder="Conta" value={form.conta} onChange={(e) => setForm({ ...form, conta: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Tipo da conta">
                <input className={clinicFieldClass} placeholder="Corrente, poupança..." value={form.tipoConta} onChange={(e) => setForm({ ...form, tipoConta: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Status cadastral">
                <select className={clinicFieldClass} value={form.ativo ? 'ativo' : 'inativo'} onChange={(e) => setForm({ ...form, ativo: e.target.value === 'ativo' })}>
                  <option value="ativo">Ativo</option>
                  <option value="inativo">Inativo</option>
                </select>
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
        </form>
      </ClinicModal>

      <ClinicDrawer
        open={Boolean(gestaoProfissional)}
        onOpenChange={(open) => {
          if (!open) {
            setGestaoProfissional(null)
            setContratoForm(contratoVazio)
            setDocumentoForm(documentoVazio)
            setHorariosForm([])
            setExcecaoForm(excecaoVazia)
            setExcecaoModalOpen(false)
          }
        }}
        title="Gestão do profissional"
        description="Especialidade CBO, contratos, documentos e escala semanal. Códigos de cobrança são configurados por convênio."
        width="max-w-[640px]"
      >
        {gestaoProfissional && (
          <div className="space-y-5">
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <div className="flex items-center gap-3">
                <ClinicProfileAvatar tipo="profissionais" pessoa={gestaoProfissional} className="h-11 w-11 text-sm"/>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-900">{gestaoProfissional.nome}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{gestaoProfissional.especialidade || 'Especialidade não informada'}{gestaoProfissional.numero_conselho ? ' · ' + (gestaoProfissional.conselho || '') + ' ' + gestaoProfissional.numero_conselho : ''}</p>
                </div>
                <ClinicStatusBadge tone={gestaoProfissional.ativo === false ? 'slate' : 'emerald'}>{gestaoProfissional.ativo === false ? 'Inativo' : 'Ativo'}</ClinicStatusBadge>
              </div>
            </div>


            <section className="rounded-xl border border-indigo-200 bg-indigo-50/30 p-4">
              <p className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <FileText className="h-4 w-4 text-indigo-600" />Cobrança por convênio e CBO
              </p>
              <p className="mt-2 text-xs text-slate-700">
                CBO do profissional: <strong>{gestaoProfissional.cbo || 'não informado'}</strong>.
                A agenda combina esse CBO com o convênio do paciente e o tipo da sessão para selecionar automaticamente o procedimento TUSS.
                Não é necessário configurar códigos individualmente por profissional.
              </p>
              {!gestaoProfissional.cbo && <p className="mt-2 text-xs font-semibold text-amber-800">Informe primeiro o CBO no cadastro do profissional para permitir a cobrança automática.</p>}
              <Link to="/clinica/convenios" className="mt-3 inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-800 hover:bg-indigo-50">
                Configurar códigos por convênio e CBO
              </Link>
            </section>

            <section className="rounded-xl border border-sky-200 bg-sky-50/20 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="flex items-center gap-2 text-sm font-bold text-slate-900"><Clock3 className="h-4 w-4 text-sky-600" />Escala semanal</p>
                  <p className="mt-1 text-[10px] text-slate-500">Horários da unidade atual. Quando houver escala cadastrada, a Agenda bloqueia automaticamente horários fora dela.</p>
                </div>
                <button type="button" onClick={adicionarHorarioProfissional} className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-sky-200 bg-white px-3 text-xs font-semibold text-sky-700">
                  <Plus className="h-3.5 w-3.5" />Período
                </button>
              </div>

              <div className="mt-3 space-y-2">
                {horariosForm.length ? horariosForm.map((horario, index) => (
                  <div key={horario.id || `${horario.diaSemana}-${index}`} className="grid grid-cols-[minmax(120px,1.2fr)_92px_92px_76px_34px] items-end gap-2 rounded-lg border border-sky-100 bg-white p-2.5">
                    <label className="space-y-1">
                      <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">Dia</span>
                      <select className={clinicFieldClass} value={horario.diaSemana} onChange={(e) => atualizarHorarioProfissional(index, { diaSemana: Number(e.target.value) })}>
                        {Object.entries(DIAS_SEMANA).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">Início</span>
                      <input type="time" className={clinicFieldClass} value={horario.horaInicio} onChange={(e) => atualizarHorarioProfissional(index, { horaInicio: e.target.value })} />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">Fim</span>
                      <input type="time" className={clinicFieldClass} value={horario.horaFim} onChange={(e) => atualizarHorarioProfissional(index, { horaFim: e.target.value })} />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">Slot</span>
                      <select className={clinicFieldClass} value={horario.intervaloMinutos} onChange={(e) => atualizarHorarioProfissional(index, { intervaloMinutos: Number(e.target.value) })}>
                        <option value={15}>15 min</option><option value={20}>20 min</option><option value={30}>30 min</option><option value={40}>40 min</option><option value={45}>45 min</option><option value={60}>60 min</option>
                      </select>
                    </label>
                    <button type="button" aria-label="Remover período" onClick={() => removerHorarioProfissional(index)} className="mb-0.5 flex h-9 w-9 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )) : (
                  <div className="rounded-lg border border-dashed border-sky-200 bg-white/60 px-3 py-4 text-center text-xs text-slate-500">
                    Sem escala restritiva. A agenda continua livre até você cadastrar ao menos um período.
                  </div>
                )}
              </div>

              <button type="button" disabled={salvandoDetalhe} onClick={salvarEscalaProfissional} className={`${clinicPrimaryButtonClass} mt-3 w-full`}>
                {salvandoDetalhe ? <Loader2 className="h-4 w-4 animate-spin" /> : <Clock3 className="h-4 w-4" />}Salvar escala
              </button>
            </section>

            <section className="rounded-xl border border-rose-200 bg-rose-50/20 p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="flex items-center gap-2 text-sm font-bold text-slate-900"><CalendarDays className="h-4 w-4 text-rose-600" />Exceções da agenda</p>
                  <p className="mt-1 text-[10px] text-slate-500">Bloqueios, férias, folgas, reuniões ou disponibilidade extraordinária.</p>
                </div>
                <button type="button" onClick={() => abrirExcecaoProfissional()} className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-700">
                  <Plus className="h-3.5 w-3.5" />Exceção
                </button>
              </div>
              <div className="mt-3 space-y-2">
                {(gestaoProfissional.clinica_profissional_excecoes_agenda || []).length ? (
                  (gestaoProfissional.clinica_profissional_excecoes_agenda || [])
                    .filter((item) => !unidadeAtual?.id || item.unidade_id === unidadeAtual.id || item.unidade_id == null)
                    .sort((a, b) => new Date(a.inicio) - new Date(b.inicio))
                    .map((excecao) => (
                      <div key={excecao.id} className="flex items-center justify-between gap-3 rounded-lg border border-rose-100 bg-white px-3 py-2.5">
                        <button type="button" onClick={() => abrirExcecaoProfissional(excecao)} className="min-w-0 flex-1 text-left">
                          <span className="block text-xs font-bold text-slate-800">{excecao.tipo === 'disponivel' ? 'Disponibilidade extraordinária' : excecao.tipo}</span>
                          <span className="mt-0.5 block text-[10px] text-slate-500">
                            {new Date(excecao.inicio).toLocaleString('pt-BR')} até {new Date(excecao.fim).toLocaleString('pt-BR')}
                          </span>
                          {excecao.motivo && <span className="mt-0.5 block truncate text-[10px] text-slate-400">{excecao.motivo}</span>}
                        </button>
                        <button type="button" aria-label="Excluir exceção" disabled={salvandoDetalhe} onClick={() => excluirExcecaoProfissional(excecao.id)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 disabled:opacity-50">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))
                ) : <p className="py-3 text-xs text-slate-500">Nenhuma exceção cadastrada.</p>}
              </div>
            </section>

            <section className="rounded-xl border border-violet-200 bg-violet-50/20 p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="flex items-center gap-2 text-sm font-bold text-slate-900"><Briefcase className="h-4 w-4 text-violet-600" />Contratos e remuneração</p>
                  <p className="mt-1 text-[10px] text-slate-500">Cada vigência permanece separada para preservar o histórico.</p>
                </div>
                <button type="button" onClick={() => abrirContratoProfissional()} className="inline-flex min-h-10 touch-manipulation items-center gap-1 rounded-lg border border-violet-200 bg-white px-3 text-xs font-semibold text-violet-700">
                  <Plus className="h-3.5 w-3.5" />Novo
                </button>
              </div>
              <div className="mt-3 space-y-2">
                {(gestaoProfissional.clinica_profissional_contratos || []).length ? (
                  (gestaoProfissional.clinica_profissional_contratos || []).map((contrato) => (
                    <button key={contrato.id} type="button" onClick={() => abrirContratoProfissional(contrato)} className="flex w-full min-h-14 touch-manipulation items-center justify-between gap-3 rounded-lg border border-violet-100 bg-white px-3 py-2.5 text-left">
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-bold text-slate-800">{contrato.numero_contrato || 'Contrato sem número'} · {contrato.tipo_vinculo || 'vínculo'}</span>
                        <span className="mt-0.5 block text-[10px] text-slate-500">
                          {contrato.forma_remuneracao === 'salario' && contrato.valor_salario != null
                            ? Number(contrato.valor_salario).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
                            : contrato.forma_remuneracao === 'repasse_percentual' && contrato.percentual_repasse != null
                              ? Number(contrato.percentual_repasse) + '%'
                              : contrato.forma_remuneracao || 'Remuneração não informada'}
                          {' · '}{contrato.vigencia_inicio || 'sem início'} até {contrato.vigencia_fim || 'vigente'}
                        </span>
                      </span>
                      <ClinicStatusBadge tone={contrato.status === 'ativo' ? 'emerald' : contrato.status === 'suspenso' ? 'amber' : 'slate'}>{contrato.status}</ClinicStatusBadge>
                    </button>
                  ))
                ) : <p className="py-3 text-xs text-slate-500">Nenhum contrato cadastrado.</p>}
              </div>
            </section>

            <section className="rounded-xl border border-amber-200 bg-amber-50/20 p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="flex items-center gap-2 text-sm font-bold text-slate-900"><FileText className="h-4 w-4 text-amber-600" />Documentos profissionais</p>
                  <p className="mt-1 text-[10px] text-slate-500">Conselho, diploma, certificados, contratos assinados e demais documentos.</p>
                </div>
                <button type="button" onClick={() => abrirDocumentoProfissional()} className="inline-flex min-h-10 touch-manipulation items-center gap-1 rounded-lg border border-amber-200 bg-white px-3 text-xs font-semibold text-amber-700">
                  <Plus className="h-3.5 w-3.5" />Novo
                </button>
              </div>
              <div className="mt-3 space-y-2">
                {(gestaoProfissional.clinica_profissional_documentos || []).length ? (
                  (gestaoProfissional.clinica_profissional_documentos || []).map((documento) => (
                    <button key={documento.id} type="button" onClick={() => abrirDocumentoProfissional(documento)} className="flex w-full min-h-14 touch-manipulation items-center justify-between gap-3 rounded-lg border border-amber-100 bg-white px-3 py-2.5 text-left">
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-bold text-slate-800">{documento.tipo || 'Documento'}</span>
                        <span className="mt-0.5 block truncate text-[10px] text-slate-500">{documento.numero || 'Sem número'}{documento.validade_ate ? ' · validade ' + documento.validade_ate : ''}</span>
                      </span>
                      <ClinicStatusBadge tone={documento.status === 'valido' ? 'emerald' : documento.status === 'vencido' ? 'rose' : 'amber'}>{documento.status}</ClinicStatusBadge>
                    </button>
                  ))
                ) : <p className="py-3 text-xs text-slate-500">Nenhum documento profissional cadastrado.</p>}
              </div>
            </section>
          </div>
        )}
      </ClinicDrawer>

      <ClinicModal
        open={excecaoModalOpen}
        onOpenChange={(open) => { setExcecaoModalOpen(open); if (!open) setExcecaoForm(excecaoVazia) }}
        title={excecaoForm.id ? 'Editar exceção de agenda' : 'Nova exceção de agenda'}
        description="O período será validado pelo servidor antes de qualquer novo agendamento."
        size="md"
        footer={<div className="flex justify-end gap-2"><button type="button" onClick={() => setExcecaoModalOpen(false)} className={clinicSecondaryButtonClass}>Cancelar</button><button type="submit" form="clinic-professional-exception-form" disabled={salvandoDetalhe} className={clinicPrimaryButtonClass}>{salvandoDetalhe ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarDays className="h-4 w-4" />}Salvar exceção</button></div>}
      >
        <form id="clinic-professional-exception-form" onSubmit={salvarExcecaoProfissional} className="space-y-4">
          <ClinicFormHint>
            Exceções substituem a escala normal apenas no período informado. Use “Disponibilidade extraordinária” para abrir um horário fora da rotina.
          </ClinicFormHint>
          <ClinicFormSection title="Exceção de agenda" description="Bloqueio, férias, folga, reunião ou disponibilidade excepcional." icon={CalendarDays} tone="blue">
            <ClinicFormGrid>
              <ClinicFormField label="Tipo" className="md:col-span-2">
                <select className={clinicFieldClass} value={excecaoForm.tipo} onChange={(e) => setExcecaoForm({ ...excecaoForm, tipo: e.target.value })}>
                  <option value="bloqueio">Bloqueio</option>
                  <option value="ferias">Férias</option>
                  <option value="folga">Folga</option>
                  <option value="reuniao">Reunião</option>
                  <option value="disponivel">Disponibilidade extraordinária</option>
                  <option value="outro">Outro</option>
                </select>
              </ClinicFormField>
              <ClinicFormField label="Início" required>
                <input required type="datetime-local" className={clinicFieldClass} value={excecaoForm.inicio} onChange={(e) => setExcecaoForm({ ...excecaoForm, inicio: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Fim" required>
                <input required type="datetime-local" className={clinicFieldClass} value={excecaoForm.fim} onChange={(e) => setExcecaoForm({ ...excecaoForm, fim: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Motivo / observação" className="md:col-span-2">
                <textarea rows={3} className={clinicFieldClass + ' min-h-24'} value={excecaoForm.motivo} onChange={(e) => setExcecaoForm({ ...excecaoForm, motivo: e.target.value })} placeholder="Ex.: férias, congresso, reunião interna..." />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
        </form>
      </ClinicModal>

      <ClinicModal
        open={contratoModalOpen}
        onOpenChange={(open) => { setContratoModalOpen(open); if (!open) setContratoForm(contratoVazio) }}
        title={contratoForm.id ? "Editar contrato" : "Novo contrato"}
        description="Vigência e condição de remuneração do profissional."
        size="lg"
        footer={<div className="flex justify-end gap-2"><button type="button" onClick={() => setContratoModalOpen(false)} className={clinicSecondaryButtonClass}>Cancelar</button><button type="submit" form="clinic-professional-contract-form" disabled={salvandoDetalhe} className={clinicPrimaryButtonClass}>{salvandoDetalhe ? <Loader2 className="h-4 w-4 animate-spin" /> : <Briefcase className="h-4 w-4" />}Salvar contrato</button></div>}
      >
        <form id="clinic-professional-contract-form" onSubmit={salvarContratoDetalhe} className="space-y-4">
          <ClinicFormSection title="Contrato e remuneração" description="Vínculo, vigência, status e valores acordados com o profissional." icon={Briefcase} tone="blue">
            <ClinicFormGrid columns={3}>
              <ClinicFormField label="Número do contrato"><input className={clinicFieldClass} placeholder="Número / referência" value={contratoForm.numeroContrato} onChange={(e) => setContratoForm({ ...contratoForm, numeroContrato: e.target.value })} /></ClinicFormField>
              <ClinicFormField label="Tipo de vínculo">
                <select className={clinicFieldClass} value={contratoForm.tipoVinculo} onChange={(e) => setContratoForm({ ...contratoForm, tipoVinculo: e.target.value })}>
                  <option value="clt">CLT</option><option value="pj">PJ</option><option value="autonomo">Autônomo</option><option value="prestacao_servico">Prestação de serviço</option><option value="cooperado">Cooperado</option><option value="outro">Outro</option>
                </select>
              </ClinicFormField>
              <ClinicFormField label="Forma de remuneração">
                <select className={clinicFieldClass} value={contratoForm.formaRemuneracao} onChange={(e) => setContratoForm({ ...contratoForm, formaRemuneracao: e.target.value })}>
                  <option value="salario">Salário</option><option value="repasse_percentual">Repasse percentual</option><option value="valor_procedimento">Valor por procedimento</option><option value="hora">Valor/hora</option><option value="misto">Misto</option>
                </select>
              </ClinicFormField>
              <ClinicFormField label="Início da vigência" required><input required type="date" className={clinicFieldClass} value={contratoForm.vigenciaInicio} onChange={(e) => setContratoForm({ ...contratoForm, vigenciaInicio: e.target.value })} /></ClinicFormField>
              <ClinicFormField label="Fim da vigência"><input type="date" className={clinicFieldClass} value={contratoForm.vigenciaFim} onChange={(e) => setContratoForm({ ...contratoForm, vigenciaFim: e.target.value })} /></ClinicFormField>
              <ClinicFormField label="Status">
                <select className={clinicFieldClass} value={contratoForm.status} onChange={(e) => setContratoForm({ ...contratoForm, status: e.target.value })}>
                  <option value="rascunho">Rascunho</option><option value="ativo">Ativo</option><option value="suspenso">Suspenso</option><option value="encerrado">Encerrado</option>
                </select>
              </ClinicFormField>
              <ClinicFormField label="Salário"><input type="number" min="0" step="0.01" inputMode="decimal" className={clinicFieldClass} placeholder="R$" value={contratoForm.valorSalario} onChange={(e) => setContratoForm({ ...contratoForm, valorSalario: e.target.value })} /></ClinicFormField>
              <ClinicFormField label="Repasse" hint="%"><input type="number" min="0" max="100" step="0.01" inputMode="decimal" className={clinicFieldClass} placeholder="%" value={contratoForm.percentualRepasse} onChange={(e) => setContratoForm({ ...contratoForm, percentualRepasse: e.target.value })} /></ClinicFormField>
              <ClinicFormField label="Valor por hora"><input type="number" min="0" step="0.01" inputMode="decimal" className={clinicFieldClass} placeholder="R$" value={contratoForm.valorHora} onChange={(e) => setContratoForm({ ...contratoForm, valorHora: e.target.value })} /></ClinicFormField>
              <ClinicFormField label="Valor por procedimento"><input type="number" min="0" step="0.01" inputMode="decimal" className={clinicFieldClass} placeholder="R$" value={contratoForm.valorFixoProcedimento} onChange={(e) => setContratoForm({ ...contratoForm, valorFixoProcedimento: e.target.value })} /></ClinicFormField>
              <ClinicFormField label="Carga horária mensal"><input type="number" min="0" step="0.01" inputMode="decimal" className={clinicFieldClass} placeholder="Horas" value={contratoForm.cargaHorariaMensal} onChange={(e) => setContratoForm({ ...contratoForm, cargaHorariaMensal: e.target.value })} /></ClinicFormField>
              <ClinicFormField label="Dia de pagamento"><input type="number" min="1" max="31" inputMode="numeric" className={clinicFieldClass} placeholder="1 a 31" value={contratoForm.diaPagamento} onChange={(e) => setContratoForm({ ...contratoForm, diaPagamento: e.target.value })} /></ClinicFormField>
              <ClinicFormField label="Observações do contrato" className="xl:col-span-3"><textarea rows={3} className={clinicFieldClass + ' min-h-24'} placeholder="Condições e observações" value={contratoForm.observacoes} onChange={(e) => setContratoForm({ ...contratoForm, observacoes: e.target.value })} /></ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
        </form>
      </ClinicModal>

      <ClinicModal
        open={documentoModalOpen}
        onOpenChange={(open) => { setDocumentoModalOpen(open); if (!open) setDocumentoForm(documentoVazio) }}
        title={documentoForm.id ? "Editar documento profissional" : "Novo documento profissional"}
        description="Documento cadastral ou regulatório do profissional."
        size="md"
        footer={<div className="flex justify-end gap-2"><button type="button" onClick={() => setDocumentoModalOpen(false)} className={clinicSecondaryButtonClass}>Cancelar</button><button type="submit" form="clinic-professional-document-form" disabled={salvandoDetalhe} className={clinicPrimaryButtonClass}>{salvandoDetalhe ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}Salvar documento</button></div>}
      >
        <form id="clinic-professional-document-form" onSubmit={salvarDocumentoDetalhe} className="space-y-4">
          <ClinicFormSection title="Documento profissional" description="Documento versionado com emissão, validade e status." icon={FileText} tone="blue">
            <ClinicFormGrid>
              <ClinicFormField label="Tipo do documento" required><input required className={clinicFieldClass} placeholder="CRM, diploma, certidão..." value={documentoForm.tipo} onChange={(e) => setDocumentoForm({ ...documentoForm, tipo: e.target.value })} /></ClinicFormField>
              <ClinicFormField label="Número"><input className={clinicFieldClass} placeholder="Número do documento" value={documentoForm.numero} onChange={(e) => setDocumentoForm({ ...documentoForm, numero: e.target.value })} /></ClinicFormField>
              <ClinicFormField label="Órgão emissor"><input className={clinicFieldClass} placeholder="Órgão emissor" value={documentoForm.orgaoEmissor} onChange={(e) => setDocumentoForm({ ...documentoForm, orgaoEmissor: e.target.value })} /></ClinicFormField>
              <ClinicFormField label="Status">
                <select className={clinicFieldClass} value={documentoForm.status} onChange={(e) => setDocumentoForm({ ...documentoForm, status: e.target.value })}>
                  <option value="valido">Válido</option><option value="pendente">Pendente</option><option value="vencido">Vencido</option><option value="substituido">Substituído</option>
                </select>
              </ClinicFormField>
              <ClinicFormField label="Emissão"><input type="date" className={clinicFieldClass} value={documentoForm.emitidoEm} onChange={(e) => setDocumentoForm({ ...documentoForm, emitidoEm: e.target.value })} /></ClinicFormField>
              <ClinicFormField label="Validade"><input type="date" className={clinicFieldClass} value={documentoForm.validadeAte} onChange={(e) => setDocumentoForm({ ...documentoForm, validadeAte: e.target.value })} /></ClinicFormField>
              <ClinicFormField label="Observações" className="md:col-span-2"><textarea rows={3} className={clinicFieldClass + ' min-h-24'} placeholder="Observações" value={documentoForm.observacoes} onChange={(e) => setDocumentoForm({ ...documentoForm, observacoes: e.target.value })} /></ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
        </form>
      </ClinicModal>
    </ClinicPage>
  )
}
