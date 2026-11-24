import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import { UnidadeClinicaIcon as Building2, DocumentoClinicoIcon as FileText, ConfiguracaoClinicaIcon as Settings, PacienteIcon as UsersRound } from '../../../components/layout/MedSyncCoreIcons'
import { ConvenioCardIcon as CreditCard, ConvenioCardIcon as ShieldCheck } from '../../../components/layout/MedSyncTissIcons'
import {
  ClinicCombobox, ClinicEmptyState, ClinicFormField, ClinicFormGrid, ClinicFormHint, ClinicFormSection,
  ClinicLoading, ClinicMetricCard, ClinicPage, ClinicPageHeader, ClinicSearch, ClinicStatusBadge,
  clinicFieldClass, clinicPrimaryButtonClass, clinicSecondaryButtonClass
} from '../../../components/clinica/ClinicUI'
import { ClinicDrawer, ClinicModal, ClinicTabs } from '../../../components/clinica/ClinicOverlay'
import ClinicCepInput from '../../../components/clinica/ClinicCepInput'
import ClinicDataTable from '../../../components/clinica/ClinicDataTable'
import ClinicTussProcedureAutocomplete from '../../../components/clinica/ClinicTussProcedureAutocomplete'
import ClinicConvenioCboBillingSection from '../../../components/clinica/ClinicConvenioCboBillingSection'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { clinicSuccess } from '../../../lib/clinicFeedback'
import {
  desativarCodigoCobrancaConvenioClinica, listarConveniosClinica, listarUnidadesClinica,
  salvarCodigoCobrancaConvenioClinica, salvarConfiguracaoOperacionalConvenioClinica,
  salvarContatoConvenioClinica, salvarConvenioClinica, salvarPlanoConvenioClinica,
  salvarVigenciaTissConvenioClinica, vincularConvenioUnidadeClinica
} from '../../../services/clinicaCadastrosService'
import { integracaoTissService } from '../../../services/integracaoTissService'
import { TISS_VERSOES_SUPORTADAS, obterDefinicaoVersaoTiss } from '../../../utils/tissVersionRegistry'
import { clinicMask } from '../../../utils/clinicMasks'

const emptyForm = {
  id: '', nome: '', codigoAns: '', registroAns: '', cnpj: '', tipo: 'operadora',
  status: 'ativo', telefone: '', email: '', site: '', logoUrl: '',
}

const emptyConfig = {
  razaoSocial: '', nomeFantasia: '', inscricaoEstadual: '', inscricaoMunicipal: '',
  cep: '', logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '',
  telefoneGeral: '', emailGeral: '', portalCorporativoUrl: '', portalTissUrl: '',
  portalAutorizacaoUrl: '', portalRecursoGlosaUrl: '', portalFaturamentoUrl: '',
  coordenadorTissNome: '', coordenadorTissEmail: '', coordenadorTissTelefone: '',
  suplenteTissNome: '', suplenteTissEmail: '', suplenteTissTelefone: '',
  exigeElegibilidadePrevia: true, exigeAutorizacaoConsulta: false,
  exigeAutorizacaoSadt: true, exigeAutorizacaoTerapias: true,
  exigeAutorizacaoMateriaisOpme: true, permiteAutorizacaoManual: true,
  exigeSenhaAutorizacao: false, prazoValidadeAutorizacaoDias: '',
  prazoFaturamentoDias: '', prazoRecursoGlosaDias: '', prazoPagamentoDias: '',
  diaFechamento: '', exigeGuiaAssinada: false, aceitaAssinaturaDigital: true,
  exigeAnexos: false, exigeLaudoSadt: false, loteMaxGuias: '', loteMaxItens: '',
  observacoesOperacionais: '',
  tissModoEnvio: 'webservice', tissImportarRetornoXml: true, tissExigirValidacaoXml: true,
}

const emptyContact = {
  setor: 'autorizacao', nome: '', cargo: '', telefone: '', whatsapp: '', email: '',
  horarioAtendimento: '', observacoes: '', principal: false, ativo: true,
}

const emptyPlan = {
  codigo: '', nome: '', registroAnsProduto: '', rede: '', abrangencia: '',
  segmentacaoAssistencial: '', coparticipacao: false, coparticipacaoPercentual: '',
  vigenciaInicio: '', vigenciaFim: '', observacoes: '', ativo: true,
}


const TIPOS_COBRANCA = [
  ['consulta', 'Consulta'],
  ['retorno', 'Retorno'],
  ['terapia', 'Terapia'],
  ['exame', 'Exame'],
  ['procedimento', 'Procedimento'],
]

const emptyBillingCode = {
  tipoCobranca: 'consulta',
  unidadeId: '',
  codigoCobranca: '',
  codigoTabelaTuss: '22',
  codigoTuss: '',
  descricao: '',
  prioridade: 100,
  observacoes: '',
}

const UFS = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO']
const SETORES = [
  ['geral','Geral'],['autorizacao','Autorizações'],['elegibilidade','Elegibilidade'],
  ['faturamento','Faturamento'],['financeiro','Financeiro'],['recurso_glosa','Recurso de glosa'],
  ['credenciamento','Credenciamento / rede'],['tiss','TISS'],['suporte_tecnico','Suporte técnico'],
  ['relacionamento','Relacionamento'],['outro','Outro'],
]

const fromConfig = (row) => ({
  ...emptyConfig,
  razaoSocial: row?.razao_social || '',
  nomeFantasia: row?.nome_fantasia || '',
  inscricaoEstadual: row?.inscricao_estadual || '',
  inscricaoMunicipal: row?.inscricao_municipal || '',
  cep: row?.cep || '',
  logradouro: row?.logradouro || '',
  numero: row?.numero || '',
  complemento: row?.complemento || '',
  bairro: row?.bairro || '',
  cidade: row?.cidade || '',
  uf: row?.uf || '',
  telefoneGeral: row?.telefone_geral || '',
  emailGeral: row?.email_geral || '',
  portalCorporativoUrl: row?.portal_corporativo_url || '',
  portalTissUrl: row?.portal_tiss_url || '',
  portalAutorizacaoUrl: row?.portal_autorizacao_url || '',
  portalRecursoGlosaUrl: row?.portal_recurso_glosa_url || '',
  portalFaturamentoUrl: row?.portal_faturamento_url || '',
  coordenadorTissNome: row?.coordenador_tiss_nome || '',
  coordenadorTissEmail: row?.coordenador_tiss_email || '',
  coordenadorTissTelefone: row?.coordenador_tiss_telefone || '',
  suplenteTissNome: row?.suplente_tiss_nome || '',
  suplenteTissEmail: row?.suplente_tiss_email || '',
  suplenteTissTelefone: row?.suplente_tiss_telefone || '',
  exigeElegibilidadePrevia: row?.exige_elegibilidade_previa ?? true,
  exigeAutorizacaoConsulta: row?.exige_autorizacao_consulta ?? false,
  exigeAutorizacaoSadt: row?.exige_autorizacao_sadt ?? true,
  exigeAutorizacaoTerapias: row?.exige_autorizacao_terapias ?? true,
  exigeAutorizacaoMateriaisOpme: row?.exige_autorizacao_materiais_opme ?? true,
  permiteAutorizacaoManual: row?.permite_autorizacao_manual ?? true,
  exigeSenhaAutorizacao: row?.exige_senha_autorizacao ?? false,
  prazoValidadeAutorizacaoDias: row?.prazo_validade_autorizacao_dias ?? '',
  prazoFaturamentoDias: row?.prazo_faturamento_dias ?? '',
  prazoRecursoGlosaDias: row?.prazo_recurso_glosa_dias ?? '',
  prazoPagamentoDias: row?.prazo_pagamento_dias ?? '',
  diaFechamento: row?.dia_fechamento ?? '',
  exigeGuiaAssinada: row?.exige_guia_assinada ?? false,
  aceitaAssinaturaDigital: row?.aceita_assinatura_digital ?? true,
  exigeAnexos: row?.exige_anexos ?? false,
  exigeLaudoSadt: row?.exige_laudo_sadt ?? false,
  loteMaxGuias: row?.lote_max_guias ?? '',
  loteMaxItens: row?.lote_max_itens ?? '',
  observacoesOperacionais: row?.observacoes_operacionais || '',
  tissModoEnvio: row?.tiss_modo_envio || 'webservice',
  tissImportarRetornoXml: row?.tiss_importar_retorno_xml ?? true,
  tissExigirValidacaoXml: row?.tiss_exigir_validacao_xml ?? true,
})

export default function ConveniosClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [rows, setRows] = useState([])
  const [unidades, setUnidades] = useState([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState('')
  const [modal, setModal] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [selecionado, setSelecionado] = useState(null)
  const [drawerTab, setDrawerTab] = useState('cadastro')
  const [configForm, setConfigForm] = useState(emptyConfig)
  const [contatoForm, setContatoForm] = useState(emptyContact)
  const [planoForm, setPlanoForm] = useState(emptyPlan)
  const [codigoCobrancaForm, setCodigoCobrancaForm] = useState(emptyBillingCode)
  const [parametros, setParametros] = useState(null)
  const [paramLoading, setParamLoading] = useState(false)
  const [vinculo, setVinculo] = useState({ unidadeId: '', codigoPrestador: '' })
  const [tissForm, setTissForm] = useState({
    versaoTiss: '4.03.00',
    vigenciaInicio: new Date().toISOString().slice(0, 10),
    vigenciaFim: '',
    observacoes: '',
  })

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return []
    setLoading(true)
    try {
      const [c, u] = await Promise.all([
        listarConveniosClinica({ tenantId: tenantAtual.id }),
        listarUnidadesClinica({ tenantId: tenantAtual.id }),
      ])
      setRows(c)
      setUnidades(u)
      return c
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar convênios.')
      return []
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  const filtrados = useMemo(() => {
    const t = busca.trim().toLowerCase()
    return rows.filter((r) => !t || [
      r.nome, r.codigo_ans, r.registro_ans, r.cnpj,
      r.clinica_configuracao?.razao_social, r.clinica_configuracao?.nome_fantasia,
    ].filter(Boolean).join(' ').toLowerCase().includes(t))
  }, [rows, busca])

  const abrirDetalhe = async (convenio) => {
    setSelecionado(convenio)
    setConfigForm(fromConfig(convenio.clinica_configuracao))
    setContatoForm(emptyContact)
    setPlanoForm(emptyPlan)
    setCodigoCobrancaForm(emptyBillingCode)
    const hoje = new Date().toISOString().slice(0, 10)
    const vigencias = convenio.clinica_tiss_vigencias || []
    const vigente = vigencias.find((item) =>
      item.vigencia_inicio <= hoje && (!item.vigencia_fim || item.vigencia_fim >= hoje)
    ) || vigencias[0]
    setTissForm({
      versaoTiss: vigente?.versao_tiss || '4.03.00',
      vigenciaInicio: vigente?.vigencia_inicio || hoje,
      vigenciaFim: vigente?.vigencia_fim || '',
      observacoes: vigente?.observacoes || '',
    })
    setDrawerTab('cadastro')
    setParametros(null)
    setParamLoading(true)
    try {
      const data = await integracaoTissService.obterParametros(convenio.id, unidadeAtual?.id || null)
      setParametros(data || null)
    } catch {
      setParametros(null)
    } finally {
      setParamLoading(false)
    }
  }

  const refreshSelected = async () => {
    const list = await carregar()
    if (!selecionado?.id) return
    const row = list.find((item) => item.id === selecionado.id)
    if (row) {
      setSelecionado(row)
      setConfigForm(fromConfig(row.clinica_configuracao))
    }
  }

  const salvar = async (event) => {
    event.preventDefault()
    setSalvando(true)
    try {
      const row = await salvarConvenioClinica({ tenantId: tenantAtual.id, convenio: form })
      setModal(false)
      setForm(emptyForm)
      const list = await carregar()
      const atualizado = list.find((item) => item.id === row.id)
      if (atualizado) await abrirDetalhe(atualizado)
      await clinicSuccess('Convênio salvo!', 'O cadastro pode ser complementado com regras operacionais, contatos, planos e integração TISS.')
    } catch (error) {
      notify.error(error.message || 'Falha ao salvar convênio.')
    } finally {
      setSalvando(false)
    }
  }

  const editarCadastroBase = () => {
    if (!selecionado) return
    setForm({
      id: selecionado.id,
      nome: selecionado.nome || '',
      codigoAns: selecionado.codigo_ans || '',
      registroAns: selecionado.registro_ans || '',
      cnpj: selecionado.cnpj || '',
      tipo: selecionado.tipo || 'operadora',
      status: selecionado.status || 'ativo',
      telefone: selecionado.telefone || '',
      email: selecionado.email || '',
      site: selecionado.site || '',
      logoUrl: selecionado.logo_url || '',
    })
    setModal(true)
  }

  const salvarConfig = async (event) => {
    event.preventDefault()
    if (!selecionado) return
    setSalvando(true)
    try {
      await salvarConfiguracaoOperacionalConvenioClinica({
        tenantId: tenantAtual.id,
        convenioId: selecionado.id,
        configuracao: configForm,
      })
      await refreshSelected()
      await clinicSuccess('Configuração salva!', 'As regras operacionais do convênio já estão disponíveis para os fluxos da Clínica.')
    } catch (error) {
      notify.error(error.message || 'Falha ao salvar configuração do convênio.')
    } finally {
      setSalvando(false)
    }
  }

  const salvarContato = async (event) => {
    event.preventDefault()
    if (!selecionado) return
    setSalvando(true)
    try {
      await salvarContatoConvenioClinica({
        tenantId: tenantAtual.id,
        convenioId: selecionado.id,
        contato: contatoForm,
      })
      setContatoForm(emptyContact)
      await refreshSelected()
      notify.success('Contato salvo.')
    } catch (error) {
      notify.error(error.message || 'Falha ao salvar contato.')
    } finally {
      setSalvando(false)
    }
  }

  const salvarPlano = async (event) => {
    event.preventDefault()
    if (!selecionado) return
    setSalvando(true)
    try {
      await salvarPlanoConvenioClinica({
        tenantId: tenantAtual.id,
        convenioId: selecionado.id,
        plano: planoForm,
      })
      setPlanoForm(emptyPlan)
      await refreshSelected()
      notify.success('Plano/produto salvo.')
    } catch (error) {
      notify.error(error.message || 'Falha ao salvar plano.')
    } finally {
      setSalvando(false)
    }
  }

  const salvarTiss = async (event) => {
    event.preventDefault()
    if (!selecionado) return
    setSalvando(true)
    try {
      await salvarVigenciaTissConvenioClinica({
        tenantId: tenantAtual.id,
        convenioId: selecionado.id,
        versaoTiss: tissForm.versaoTiss,
        vigenciaInicio: tissForm.vigenciaInicio,
        vigenciaFim: tissForm.vigenciaFim || null,
        observacoes: tissForm.observacoes,
      })
      await salvarConfiguracaoOperacionalConvenioClinica({
        tenantId: tenantAtual.id,
        convenioId: selecionado.id,
        configuracao: configForm,
      })
      await refreshSelected()
      await clinicSuccess(
        'Configuração TISS salva!',
        'A versão passa a valer pela vigência do convênio e o canal de transmissão foi atualizado.',
      )
    } catch (error) {
      notify.error(error.message || 'Falha ao salvar configuração TISS do convênio.')
    } finally {
      setSalvando(false)
    }
  }


  const salvarCodigoCobranca = async (event) => {
    event.preventDefault()
    if (!selecionado) return
    setSalvando(true)
    try {
      await salvarCodigoCobrancaConvenioClinica({
        tenantId: tenantAtual.id,
        convenioId: selecionado.id,
        codigo: codigoCobrancaForm,
      })
      setCodigoCobrancaForm(emptyBillingCode)
      await refreshSelected()
      await clinicSuccess('Código de cobrança salvo!', 'O tipo operacional do atendimento passa a carregar a regra deste convênio.')
    } catch (error) {
      notify.error(error.message || 'Falha ao salvar código de cobrança.')
    } finally {
      setSalvando(false)
    }
  }

  const desativarCodigoCobranca = async (codigoId) => {
    try {
      await desativarCodigoCobrancaConvenioClinica({ tenantId: tenantAtual.id, codigoId })
      await refreshSelected()
      notify.success('Código de cobrança desativado.')
    } catch (error) {
      notify.error(error.message || 'Falha ao desativar código de cobrança.')
    }
  }

  const salvarVinculo = async () => {
    if (!selecionado || !vinculo.unidadeId) return
    try {
      await vincularConvenioUnidadeClinica({
        tenantId: tenantAtual.id,
        convenioId: selecionado.id,
        unidadeId: vinculo.unidadeId,
        codigoPrestador: vinculo.codigoPrestador,
      })
      setVinculo({ unidadeId: '', codigoPrestador: '' })
      await refreshSelected()
      notify.success('Convênio vinculado à unidade.')
    } catch (error) {
      notify.error(error.message || 'Falha ao vincular unidade.')
    }
  }

  const prontos = rows.filter((r) => /^\d{6}$/.test(r.registro_ans || '') && r.clinica_configuracao).length
  const totalPlanos = rows.reduce((n, r) => n + (r.clinica_planos?.length || 0), 0)
  const totalContatos = rows.reduce((n, r) => n + (r.clinica_contatos?.length || 0), 0)

  return (
    <ClinicPage>
      <ClinicPageHeader
        title="Convênios da Clínica"
        description="Cadastro regulatório e operacional completo da operadora: ANS, portais, TISS, autorizações, elegibilidade, faturamento, contatos, planos, unidades e contratos."
        icon={ShieldCheck}
        eyebrow="Clínica › Convênios"
        actions={
          <button type="button" onClick={() => { setForm(emptyForm); setModal(true) }} className={clinicPrimaryButtonClass}>
            <Plus className="h-4 w-4" />Novo convênio
          </button>
        }
      />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ClinicMetricCard label="Convênios" value={rows.length} hint="operadoras cadastradas" icon={ShieldCheck} tone="sky" />
        <ClinicMetricCard label="Cadastro completo" value={prontos} hint="ANS + configuração operacional" icon={Building2} tone="emerald" />
        <ClinicMetricCard label="Planos/produtos" value={totalPlanos} hint="vinculados às operadoras" icon={CreditCard} tone="violet" />
        <ClinicMetricCard label="Contatos operacionais" value={totalContatos} hint="autorização, faturamento e outros" icon={UsersRound} tone="amber" />
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.05)]">
        <div className="border-b border-slate-100 p-4">
          <ClinicSearch
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar operadora, razão social, ANS ou CNPJ..."
          />
        </div>

        <ClinicDataTable
          data={filtrados}
          loading={loading}
          loadingLabel="Carregando convênios..."
          emptyTitle="Nenhum convênio"
          emptyDescription="Cadastre a primeira operadora para o fluxo TISS."
          emptyIcon={ShieldCheck}
          minWidth="1080px"
          pageSize={10}
          initialSort={{ key:'nome', direction:'asc' }}
          onRowClick={(c)=>void abrirDetalhe(c)}
          columns={[
            { key:'nome', header:'Operadora', cell:(c)=><div><p className="text-xs font-bold text-slate-900">{c.nome}</p><p className="text-[10px] text-slate-400">{c.clinica_configuracao?.razao_social || c.tipo || 'operadora'}</p></div> },
            { key:'registro_ans', header:'Registro ANS', className:'text-xs text-slate-600', cell:(c)=>c.registro_ans || c.codigo_ans || '—' },
            { key:'cnpj', header:'CNPJ', className:'text-xs text-slate-600', cell:(c)=>c.cnpj || '—' },
            { key:'planos', header:'Planos', sortValue:(c)=>c.clinica_planos?.length || 0, className:'text-xs font-semibold text-slate-700', cell:(c)=>c.clinica_planos?.length || 0 },
            { key:'contatos', header:'Contatos', sortValue:(c)=>c.clinica_contatos?.length || 0, className:'text-xs font-semibold text-slate-700', cell:(c)=>c.clinica_contatos?.length || 0 },
            { key:'unidades', header:'Unidades', sortValue:(c)=>c.unidades_vinculadas?.length || 0, className:'text-xs font-semibold text-slate-700', cell:(c)=>c.unidades_vinculadas?.length || 0 },
            { key:'prontidao', header:'Prontidão', sortValue:(c)=>(/^\d{6}$/.test(c.registro_ans || '') && Boolean(c.clinica_configuracao))?2:/^\d{6}$/.test(c.registro_ans || '')?1:0, cell:(c)=>{ const ansOk=/^\d{6}$/.test(c.registro_ans || ''); const configOk=Boolean(c.clinica_configuracao); return <ClinicStatusBadge tone={ansOk&&configOk?'emerald':'amber'}>{ansOk&&configOk?'Cadastro completo':!ansOk?'ANS pendente':'Operação pendente'}</ClinicStatusBadge> } },
            { key:'status', header:'Status', cell:(c)=><ClinicStatusBadge tone={c.status==='inativo'?'slate':'emerald'}>{c.status || 'ativo'}</ClinicStatusBadge> },
          ]}
        />
      </section>

      <ClinicDrawer
        open={Boolean(selecionado)}
        onOpenChange={(open) => !open && setSelecionado(null)}
        title="Convênio completo"
        description={selecionado?.nome || ''}
        width="max-w-4xl"
      >
        {selecionado && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={editarCadastroBase} className={clinicSecondaryButtonClass}>
                <FileText className="h-4 w-4" />Editar cadastro
              </button>
              <Link to="/clinica/contratos" className={clinicSecondaryButtonClass}>
                <CreditCard className="h-4 w-4" />Contratos e tabelas
              </Link>
            </div>

            <ClinicTabs
              value={drawerTab}
              onChange={setDrawerTab}
              items={[
                { value: 'cadastro', label: 'Cadastro' },
                { value: 'operacao', label: 'Operação' },
                { value: 'contatos', label: 'Contatos' },
                { value: 'planos', label: 'Planos' },
                { value: 'unidades', label: 'Unidades' },
                { value: 'cobranca', label: 'Cobrança por CBO' },
                { value: 'integracao', label: 'TISS / Integração' },
              ]}
            />

            {drawerTab === 'cadastro' && (
              <form onSubmit={salvarConfig} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3"><p className="text-[10px] text-slate-400">Registro ANS</p><p className="mt-1 text-xs font-bold text-slate-800">{selecionado.registro_ans || selecionado.codigo_ans || '—'}</p></div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3"><p className="text-[10px] text-slate-400">CNPJ</p><p className="mt-1 text-xs font-bold text-slate-800">{selecionado.cnpj || '—'}</p></div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3"><p className="text-[10px] text-slate-400">Status</p><p className="mt-1 text-xs font-bold text-slate-800">{selecionado.status || 'ativo'}</p></div>
                </div>

                <ClinicFormSection title="Identificação jurídica" description="Dados cadastrais utilizados em documentos e integração." icon={Building2} tone="blue">
                  <ClinicFormGrid>
                    <ClinicFormField label="Razão social"><input className={clinicFieldClass} placeholder="Razão social" value={configForm.razaoSocial} onChange={(e) => setConfigForm({ ...configForm, razaoSocial: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="Nome fantasia"><input className={clinicFieldClass} placeholder="Nome fantasia" value={configForm.nomeFantasia} onChange={(e) => setConfigForm({ ...configForm, nomeFantasia: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="Inscrição estadual"><input className={clinicFieldClass} placeholder="Inscrição estadual" value={configForm.inscricaoEstadual} onChange={(e) => setConfigForm({ ...configForm, inscricaoEstadual: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="Inscrição municipal"><input className={clinicFieldClass} placeholder="Inscrição municipal" value={configForm.inscricaoMunicipal} onChange={(e) => setConfigForm({ ...configForm, inscricaoMunicipal: e.target.value })} /></ClinicFormField>
                  </ClinicFormGrid>
                </ClinicFormSection>

                <ClinicFormSection title="Endereço e contato geral" description="O CEP pode completar automaticamente parte do endereço.">
                  <ClinicFormGrid columns={4}>
                    <ClinicFormField label="CEP"><ClinicCepInput value={configForm.cep} onChange={(cep) => setConfigForm((current) => ({ ...current, cep }))} onAddress={(address) => setConfigForm((current) => ({ ...current, cep: clinicMask.cep(address.cep), logradouro: address.logradouro || current.logradouro, bairro: address.bairro || current.bairro, cidade: address.cidade || current.cidade, uf: address.uf || current.uf }))} /></ClinicFormField>
                    <ClinicFormField label="Logradouro" className="xl:col-span-2"><input className={clinicFieldClass} placeholder="Rua, avenida..." value={configForm.logradouro} onChange={(e) => setConfigForm({ ...configForm, logradouro: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="Número"><input className={clinicFieldClass} placeholder="Número" value={configForm.numero} onChange={(e) => setConfigForm({ ...configForm, numero: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="Complemento"><input className={clinicFieldClass} placeholder="Complemento" value={configForm.complemento} onChange={(e) => setConfigForm({ ...configForm, complemento: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="Bairro"><input className={clinicFieldClass} placeholder="Bairro" value={configForm.bairro} onChange={(e) => setConfigForm({ ...configForm, bairro: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="Cidade"><input className={clinicFieldClass} placeholder="Cidade" value={configForm.cidade} onChange={(e) => setConfigForm({ ...configForm, cidade: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="UF"><select className={clinicFieldClass} value={configForm.uf} onChange={(e) => setConfigForm({ ...configForm, uf: clinicMask.uf(e.target.value) })}><option value="">Selecione</option>{UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}</select></ClinicFormField>
                    <ClinicFormField label="Telefone geral"><input type="tel" className={clinicFieldClass} placeholder="(11) 0000-0000" value={configForm.telefoneGeral} onChange={(e) => setConfigForm({ ...configForm, telefoneGeral: clinicMask.phone(e.target.value) })} /></ClinicFormField>
                    <ClinicFormField label="E-mail geral"><input type="email" className={clinicFieldClass} placeholder="contato@operadora.com.br" value={configForm.emailGeral} onChange={(e) => setConfigForm({ ...configForm, emailGeral: e.target.value })} /></ClinicFormField>
                  </ClinicFormGrid>
                </ClinicFormSection>

                <ClinicFormSection title="Portais da operadora" description="Links operacionais para reduzir procura manual durante o atendimento e faturamento." icon={Settings}>
                  <ClinicFormGrid>
                    <ClinicFormField label="Portal corporativo"><input type="url" className={clinicFieldClass} placeholder="https://..." value={configForm.portalCorporativoUrl} onChange={(e) => setConfigForm({ ...configForm, portalCorporativoUrl: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="Portal TISS"><input type="url" className={clinicFieldClass} placeholder="https://..." value={configForm.portalTissUrl} onChange={(e) => setConfigForm({ ...configForm, portalTissUrl: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="Portal de autorizações"><input type="url" className={clinicFieldClass} placeholder="https://..." value={configForm.portalAutorizacaoUrl} onChange={(e) => setConfigForm({ ...configForm, portalAutorizacaoUrl: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="Portal de faturamento"><input type="url" className={clinicFieldClass} placeholder="https://..." value={configForm.portalFaturamentoUrl} onChange={(e) => setConfigForm({ ...configForm, portalFaturamentoUrl: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="Portal de recurso de glosa" className="md:col-span-2"><input type="url" className={clinicFieldClass} placeholder="https://..." value={configForm.portalRecursoGlosaUrl} onChange={(e) => setConfigForm({ ...configForm, portalRecursoGlosaUrl: e.target.value })} /></ClinicFormField>
                  </ClinicFormGrid>
                </ClinicFormSection>

                <ClinicFormSection title="Coordenação TISS" description="Contatos responsáveis por dúvidas, retorno e contingência." icon={UsersRound} tone="violet">
                  <ClinicFormGrid columns={3}>
                    <ClinicFormField label="Coordenador TISS"><input className={clinicFieldClass} placeholder="Nome" value={configForm.coordenadorTissNome} onChange={(e) => setConfigForm({ ...configForm, coordenadorTissNome: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="E-mail do coordenador"><input type="email" className={clinicFieldClass} placeholder="E-mail" value={configForm.coordenadorTissEmail} onChange={(e) => setConfigForm({ ...configForm, coordenadorTissEmail: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="Telefone do coordenador"><input type="tel" className={clinicFieldClass} placeholder="Telefone" value={configForm.coordenadorTissTelefone} onChange={(e) => setConfigForm({ ...configForm, coordenadorTissTelefone: clinicMask.phone(e.target.value) })} /></ClinicFormField>
                    <ClinicFormField label="Suplente TISS"><input className={clinicFieldClass} placeholder="Nome" value={configForm.suplenteTissNome} onChange={(e) => setConfigForm({ ...configForm, suplenteTissNome: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="E-mail do suplente"><input type="email" className={clinicFieldClass} placeholder="E-mail" value={configForm.suplenteTissEmail} onChange={(e) => setConfigForm({ ...configForm, suplenteTissEmail: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="Telefone do suplente"><input type="tel" className={clinicFieldClass} placeholder="Telefone" value={configForm.suplenteTissTelefone} onChange={(e) => setConfigForm({ ...configForm, suplenteTissTelefone: clinicMask.phone(e.target.value) })} /></ClinicFormField>
                  </ClinicFormGrid>
                </ClinicFormSection>

                <button disabled={salvando} className={clinicPrimaryButtonClass} type="submit">{salvando && <Loader2 className="h-4 w-4 animate-spin" />}Salvar cadastro completo</button>
              </form>
            )}

            {drawerTab === 'operacao' && (
              <form onSubmit={salvarConfig} className="space-y-4">
                <ClinicFormSection title="Regras de autorização e faturamento" description="Ative somente exigências previstas no contrato ou manual vigente." icon={ShieldCheck} tone="blue">
                  <div className="grid gap-2 md:grid-cols-2">
                    {[
                      ['exigeElegibilidadePrevia','Exigir elegibilidade antes do atendimento'],
                      ['exigeAutorizacaoConsulta','Consulta exige autorização'],
                      ['exigeAutorizacaoSadt','SADT / exames exigem autorização'],
                      ['exigeAutorizacaoTerapias','Terapias exigem autorização'],
                      ['exigeAutorizacaoMateriaisOpme','Materiais / OPME exigem autorização'],
                      ['permiteAutorizacaoManual','Permitir lançamento manual de autorização'],
                      ['exigeSenhaAutorizacao','Exigir senha da autorização'],
                      ['exigeGuiaAssinada','Exigir guia assinada'],
                      ['aceitaAssinaturaDigital','Aceitar assinatura digital'],
                      ['exigeAnexos','Exigir anexos no faturamento'],
                      ['exigeLaudoSadt','Exigir laudo para SADT'],
                    ].map(([key,label]) => (
                      <label key={key} className="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50/50">
                        {label}
                        <input type="checkbox" checked={Boolean(configForm[key])} onChange={(e) => setConfigForm({ ...configForm, [key]: e.target.checked })} />
                      </label>
                    ))}
                  </div>
                </ClinicFormSection>

                <ClinicFormSection title="Prazos e limites" description="Parâmetros operacionais usados nos fluxos de autorização, lote e cobrança.">
                  <ClinicFormGrid columns={3}>
                    <ClinicFormField label="Validade padrão da autorização" hint="dias"><input type="number" min="0" className={clinicFieldClass} placeholder="0" value={configForm.prazoValidadeAutorizacaoDias} onChange={(e) => setConfigForm({ ...configForm, prazoValidadeAutorizacaoDias: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="Prazo de faturamento" hint="dias"><input type="number" min="0" className={clinicFieldClass} placeholder="0" value={configForm.prazoFaturamentoDias} onChange={(e) => setConfigForm({ ...configForm, prazoFaturamentoDias: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="Prazo de recurso de glosa" hint="dias"><input type="number" min="0" className={clinicFieldClass} placeholder="0" value={configForm.prazoRecursoGlosaDias} onChange={(e) => setConfigForm({ ...configForm, prazoRecursoGlosaDias: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="Prazo de pagamento" hint="dias"><input type="number" min="0" className={clinicFieldClass} placeholder="0" value={configForm.prazoPagamentoDias} onChange={(e) => setConfigForm({ ...configForm, prazoPagamentoDias: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="Dia de fechamento"><input type="number" min="1" max="31" className={clinicFieldClass} placeholder="1 a 31" value={configForm.diaFechamento} onChange={(e) => setConfigForm({ ...configForm, diaFechamento: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="Máximo de guias por lote"><input type="number" min="1" className={clinicFieldClass} placeholder="Quantidade" value={configForm.loteMaxGuias} onChange={(e) => setConfigForm({ ...configForm, loteMaxGuias: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="Máximo de itens por lote"><input type="number" min="1" className={clinicFieldClass} placeholder="Quantidade" value={configForm.loteMaxItens} onChange={(e) => setConfigForm({ ...configForm, loteMaxItens: e.target.value })} /></ClinicFormField>
                    <ClinicFormField label="Observações operacionais" className="xl:col-span-3"><textarea rows={4} className={clinicFieldClass + ' min-h-28'} placeholder="Regras especiais, canais de contingência..." value={configForm.observacoesOperacionais} onChange={(e) => setConfigForm({ ...configForm, observacoesOperacionais: e.target.value })} /></ClinicFormField>
                  </ClinicFormGrid>
                </ClinicFormSection>
                <button disabled={salvando} className={clinicPrimaryButtonClass} type="submit">{salvando && <Loader2 className="h-4 w-4 animate-spin" />}Salvar regras operacionais</button>
              </form>
            )}

            {drawerTab === 'contatos' && (
              <div className="space-y-4">
                <form onSubmit={salvarContato} className="space-y-4 rounded-2xl border border-slate-200 p-4">
                  <ClinicFormSection title="Adicionar contato" description="Cadastre o contato certo para cada setor da operadora.">
                    <ClinicFormGrid columns={3}>
                      <ClinicFormField label="Setor"><select className={clinicFieldClass} value={contatoForm.setor} onChange={(e) => setContatoForm({ ...contatoForm, setor: e.target.value })}>{SETORES.map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></ClinicFormField>
                      <ClinicFormField label="Nome"><input className={clinicFieldClass} placeholder="Nome" value={contatoForm.nome} onChange={(e) => setContatoForm({ ...contatoForm, nome: e.target.value })} /></ClinicFormField>
                      <ClinicFormField label="Cargo"><input className={clinicFieldClass} placeholder="Cargo / função" value={contatoForm.cargo} onChange={(e) => setContatoForm({ ...contatoForm, cargo: e.target.value })} /></ClinicFormField>
                      <ClinicFormField label="Telefone"><input type="tel" className={clinicFieldClass} placeholder="Telefone" value={contatoForm.telefone} onChange={(e) => setContatoForm({ ...contatoForm, telefone: clinicMask.phone(e.target.value) })} /></ClinicFormField>
                      <ClinicFormField label="WhatsApp"><input type="tel" className={clinicFieldClass} placeholder="WhatsApp" value={contatoForm.whatsapp} onChange={(e) => setContatoForm({ ...contatoForm, whatsapp: e.target.value })} /></ClinicFormField>
                      <ClinicFormField label="E-mail"><input type="email" className={clinicFieldClass} placeholder="E-mail" value={contatoForm.email} onChange={(e) => setContatoForm({ ...contatoForm, email: e.target.value })} /></ClinicFormField>
                      <ClinicFormField label="Horário de atendimento" className="xl:col-span-2"><input className={clinicFieldClass} placeholder="Ex.: seg–sex, 8h às 18h" value={contatoForm.horarioAtendimento} onChange={(e) => setContatoForm({ ...contatoForm, horarioAtendimento: e.target.value })} /></ClinicFormField>
                      <label className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600"><input type="checkbox" checked={contatoForm.principal} onChange={(e) => setContatoForm({ ...contatoForm, principal: e.target.checked })} />Contato principal do setor</label>
                      <ClinicFormField label="Observações" className="xl:col-span-3"><textarea rows={3} className={clinicFieldClass + ' min-h-24'} placeholder="Observações" value={contatoForm.observacoes} onChange={(e) => setContatoForm({ ...contatoForm, observacoes: e.target.value })} /></ClinicFormField>
                    </ClinicFormGrid>
                  </ClinicFormSection>
                  <button disabled={salvando} className={clinicPrimaryButtonClass} type="submit"><Plus className="h-4 w-4" />Salvar contato</button>
                </form>

                <div className="grid gap-3 md:grid-cols-2">
                  {(selecionado.clinica_contatos || []).map((contato) => (
                    <div key={contato.id} className="rounded-xl border border-slate-200 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-slate-900">{contato.nome || contato.setor}</p>
                          <p className="mt-1 text-[10px] uppercase text-slate-400">{contato.setor.replaceAll('_',' ')}</p>
                        </div>
                        {contato.principal && <ClinicStatusBadge tone="emerald">Principal</ClinicStatusBadge>}
                      </div>
                      <p className="mt-3 text-xs text-slate-600">{contato.cargo || '—'}</p>
                      <p className="mt-1 text-xs text-slate-500">{contato.telefone || contato.whatsapp || 'Sem telefone'}</p>
                      <p className="mt-1 text-xs text-slate-500">{contato.email || 'Sem e-mail'}</p>
                      {contato.horario_atendimento && <p className="mt-1 text-[10px] text-slate-400">{contato.horario_atendimento}</p>}
                    </div>
                  ))}
                </div>
                {!selecionado.clinica_contatos?.length && <ClinicEmptyState title="Sem contatos" description="Cadastre contatos separados para autorização, faturamento, glosa e demais setores." icon={UsersRound} />}
              </div>
            )}

            {drawerTab === 'planos' && (
              <div className="space-y-4">
                <form onSubmit={salvarPlano} className="space-y-4 rounded-2xl border border-slate-200 p-4">
                  <ClinicFormSection title="Adicionar plano / produto" description="Dados comerciais do produto vinculados à operadora.">
                    <ClinicFormGrid columns={3}>
                      <ClinicFormField label="Código do plano"><input className={clinicFieldClass} placeholder="Código" value={planoForm.codigo} onChange={(e) => setPlanoForm({ ...planoForm, codigo: e.target.value })} /></ClinicFormField>
                      <ClinicFormField label="Nome do plano" required className="xl:col-span-2"><input required className={clinicFieldClass} placeholder="Nome do plano" value={planoForm.nome} onChange={(e) => setPlanoForm({ ...planoForm, nome: e.target.value })} /></ClinicFormField>
                      <ClinicFormField label="Registro ANS do produto"><input className={clinicFieldClass} placeholder="Registro ANS" value={planoForm.registroAnsProduto} onChange={(e) => setPlanoForm({ ...planoForm, registroAnsProduto: clinicMask.ans(e.target.value) })} /></ClinicFormField>
                      <ClinicFormField label="Rede"><input className={clinicFieldClass} placeholder="Rede" value={planoForm.rede} onChange={(e) => setPlanoForm({ ...planoForm, rede: e.target.value })} /></ClinicFormField>
                      <ClinicFormField label="Abrangência"><input className={clinicFieldClass} placeholder="Municipal, estadual, nacional..." value={planoForm.abrangencia} onChange={(e) => setPlanoForm({ ...planoForm, abrangencia: e.target.value })} /></ClinicFormField>
                      <ClinicFormField label="Segmentação assistencial" className="xl:col-span-2"><input className={clinicFieldClass} placeholder="Ambulatorial, referência..." value={planoForm.segmentacaoAssistencial} onChange={(e) => setPlanoForm({ ...planoForm, segmentacaoAssistencial: e.target.value })} /></ClinicFormField>
                      <label className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600"><input type="checkbox" checked={planoForm.coparticipacao} onChange={(e) => setPlanoForm({ ...planoForm, coparticipacao: e.target.checked })} />Tem coparticipação</label>
                      <ClinicFormField label="Coparticipação" hint="%"><input type="number" min="0" max="100" step="0.01" className={clinicFieldClass} placeholder="0" value={planoForm.coparticipacaoPercentual} onChange={(e) => setPlanoForm({ ...planoForm, coparticipacaoPercentual: e.target.value })} /></ClinicFormField>
                      <ClinicFormField label="Vigência inicial"><input type="date" className={clinicFieldClass} value={planoForm.vigenciaInicio} onChange={(e) => setPlanoForm({ ...planoForm, vigenciaInicio: e.target.value })} /></ClinicFormField>
                      <ClinicFormField label="Vigência final"><input type="date" className={clinicFieldClass} value={planoForm.vigenciaFim} onChange={(e) => setPlanoForm({ ...planoForm, vigenciaFim: e.target.value })} /></ClinicFormField>
                      <ClinicFormField label="Observações" className="xl:col-span-3"><textarea rows={3} className={clinicFieldClass + ' min-h-24'} placeholder="Observações do plano" value={planoForm.observacoes} onChange={(e) => setPlanoForm({ ...planoForm, observacoes: e.target.value })} /></ClinicFormField>
                    </ClinicFormGrid>
                  </ClinicFormSection>
                  <button disabled={salvando} className={clinicPrimaryButtonClass} type="submit"><Plus className="h-4 w-4" />Salvar plano</button>
                </form>

                <div className="space-y-2">
                  {(selecionado.clinica_planos || []).map((plano) => (
                    <div key={plano.id} className="rounded-xl border border-slate-200 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-slate-900">{plano.nome}</p>
                          <p className="mt-1 text-[10px] text-slate-400">{plano.codigo || 'Sem código'} · {plano.registro_ans_produto || 'Registro do produto não informado'}</p>
                        </div>
                        <ClinicStatusBadge tone={plano.coparticipacao ? 'amber' : 'sky'}>{plano.coparticipacao ? 'Coparticipação' : 'Sem coparticipação'}</ClinicStatusBadge>
                      </div>
                      <p className="mt-2 text-xs text-slate-500">{[plano.rede, plano.abrangencia, plano.segmentacao_assistencial].filter(Boolean).join(' · ') || 'Sem detalhes adicionais'}</p>
                    </div>
                  ))}
                </div>
                {!selecionado.clinica_planos?.length && <ClinicEmptyState title="Sem planos" description="Cadastre os produtos para padronizar carteirinha, elegibilidade e atendimento." icon={CreditCard} />}
              </div>
            )}

            {drawerTab === 'unidades' && (
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-sm font-bold text-slate-900">Vincular unidade / código do prestador</p>
                  <p className="mt-1 text-xs text-slate-500">O código do prestador pode variar por unidade e operadora.</p>
                  <div className="mt-3 space-y-2">
                    <ClinicCombobox
                      value={vinculo.unidadeId}
                      onChange={(value) => setVinculo({ ...vinculo, unidadeId: value })}
                      placeholder="Selecione a unidade"
                      searchPlaceholder="Digite o nome da unidade..."
                      options={unidades.map((u) => ({ value: u.id, label: u.nome }))}
                    />
                    <input className={clinicFieldClass} placeholder="Código do prestador na operadora" value={vinculo.codigoPrestador} onChange={(e) => setVinculo({ ...vinculo, codigoPrestador: e.target.value })} />
                    <button type="button" onClick={salvarVinculo} className={clinicPrimaryButtonClass}>Salvar vínculo</button>
                  </div>
                </div>
                <div className="space-y-2">
                  {(selecionado.unidades_vinculadas || []).map((item) => (
                    <div key={item.id} className="rounded-xl border border-slate-200 p-3">
                      <p className="text-xs font-semibold text-slate-800">{unidades.find((u) => u.id === item.unidade_id)?.nome || item.unidade_id}</p>
                      <p className="mt-1 text-[10px] text-slate-500">Código prestador: {item.codigo_prestador || 'não informado'}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}


            {drawerTab === 'cobranca' && (
              <div className="space-y-4">
                <ClinicConvenioCboBillingSection
                  key={selecionado.id}
                  tenantId={tenantAtual?.id}
                  convenioId={selecionado.id}
                  codigos={selecionado.clinica_codigos_cbo || []}
                  unidades={unidades.filter((u) => (selecionado.unidades_vinculadas || []).some((v) => v.unidade_id === u.id))}
                  onChanged={refreshSelected}
                />
                <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-xs text-slate-600">
                  <strong className="text-slate-800">Códigos operacionais legados.</strong>
                  As regras abaixo continuam disponíveis para fluxos administrativos já existentes.
                  Para o lançamento automático de uma sessão na Agenda, use a tabela de convênio e CBO acima.
                </div>
                <form onSubmit={salvarCodigoCobranca} className="space-y-4 rounded-2xl border border-slate-200 p-4">
                  <ClinicFormHint>
                    Associe o código usado pela operadora a cada tipo operacional do atendimento. O código da operadora é independente do Tipo de Atendimento TISS; o TUSS 22 pode ser vinculado quando existir correspondência contratual.
                  </ClinicFormHint>
                  <ClinicFormSection title="Código operacional por tipo de atendimento (legado)" description="Ex.: consulta 56509, terapia 975249. Você pode criar uma regra geral ou específica por unidade." icon={CreditCard} tone="violet">
                    <ClinicFormGrid columns={3}>
                      <ClinicFormField label="Tipo operacional / cobrança" required>
                        <select required className={clinicFieldClass} value={codigoCobrancaForm.tipoCobranca} onChange={(e) => setCodigoCobrancaForm({ ...codigoCobrancaForm, tipoCobranca: e.target.value })}>
                          {TIPOS_COBRANCA.map(([value,label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                      </ClinicFormField>
                      <ClinicFormField label="Unidade">
                        <ClinicCombobox
                          value={codigoCobrancaForm.unidadeId || 'todas'}
                          onChange={(value) => setCodigoCobrancaForm({ ...codigoCobrancaForm, unidadeId: value === 'todas' ? '' : value })}
                          placeholder="Todas as unidades"
                          searchPlaceholder="Digite o nome da unidade..."
                          options={[{ value:'todas', label:'Todas as unidades' }, ...unidades.map((u) => ({ value:u.id, label:u.nome }))]}
                        />
                      </ClinicFormField>
                      <ClinicFormField label="Código de cobrança da operadora" required>
                        <input required className={clinicFieldClass} placeholder="Ex.: 56509" value={codigoCobrancaForm.codigoCobranca} onChange={(e) => setCodigoCobrancaForm({ ...codigoCobrancaForm, codigoCobranca: e.target.value })} />
                      </ClinicFormField>
                    </ClinicFormGrid>
                    <div className="mt-4">
                      <ClinicTussProcedureAutocomplete
                        codigo={codigoCobrancaForm.codigoTuss}
                        descricao={codigoCobrancaForm.descricao}
                        label="TUSS 22 correspondente (opcional)"
                        onSelect={(item) => setCodigoCobrancaForm((current) => ({ ...current, codigoTuss: item.codigo, descricao: item.descricao, codigoTabelaTuss: '22' }))}
                      />
                    </div>
                    <ClinicFormGrid columns={3} className="mt-4">
                      <ClinicFormField label="Prioridade" hint="menor = mais específica">
                        <input type="number" min="0" className={clinicFieldClass} value={codigoCobrancaForm.prioridade} onChange={(e) => setCodigoCobrancaForm({ ...codigoCobrancaForm, prioridade: e.target.value })} />
                      </ClinicFormField>
                      <ClinicFormField label="Observações" className="xl:col-span-2">
                        <input className={clinicFieldClass} placeholder="Regra contratual, exceção ou observação..." value={codigoCobrancaForm.observacoes} onChange={(e) => setCodigoCobrancaForm({ ...codigoCobrancaForm, observacoes: e.target.value })} />
                      </ClinicFormField>
                    </ClinicFormGrid>
                  </ClinicFormSection>
                  <button disabled={salvando} className={clinicPrimaryButtonClass} type="submit">
                    {salvando && <Loader2 className="h-4 w-4 animate-spin" />}Salvar código de cobrança
                  </button>
                </form>

                <div className="space-y-2">
                  {(selecionado.clinica_codigos_cobranca || []).map((codigo) => {
                    const tipoLabel = TIPOS_COBRANCA.find(([value]) => value === codigo.tipo_cobranca)?.[1] || codigo.tipo_cobranca
                    const unidadeNome = unidades.find((u) => u.id === codigo.unidade_id)?.nome || 'Todas as unidades'
                    return (
                      <div key={codigo.id} className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <ClinicStatusBadge tone="violet">{tipoLabel}</ClinicStatusBadge>
                            <ClinicStatusBadge tone={codigo.unidade_id ? 'sky' : 'slate'}>{unidadeNome}</ClinicStatusBadge>
                          </div>
                          <p className="mt-2 text-sm font-extrabold text-slate-900">Código operadora: {codigo.codigo_cobranca}</p>
                          <p className="mt-1 text-xs text-slate-500">{codigo.codigo_tuss ? `TUSS ${codigo.codigo_tuss} · ${codigo.descricao || 'sem descrição'}` : 'Sem TUSS vinculado — código operacional somente'}</p>
                          {codigo.observacoes && <p className="mt-1 text-[10px] text-slate-400">{codigo.observacoes}</p>}
                        </div>
                        <button type="button" onClick={() => void desativarCodigoCobranca(codigo.id)} className="inline-flex h-9 items-center gap-2 rounded-lg border border-rose-200 px-3 text-xs font-semibold text-rose-700 transition hover:bg-rose-50">
                          <Trash2 className="h-3.5 w-3.5" />Desativar
                        </button>
                      </div>
                    )
                  })}
                </div>
                {!selecionado.clinica_codigos_cobranca?.length && <ClinicEmptyState title="Sem códigos de cobrança" description="Cadastre a regra de consulta, retorno, terapia, exame ou procedimento deste convênio." icon={CreditCard} />}
              </div>
            )}

            {drawerTab === 'integracao' && (
              <div className="space-y-4">
                <form onSubmit={salvarTiss} className="space-y-4">
                  <ClinicFormHint>
                    A versão pertence ao convênio e é resolvida por vigência. Atendimento, guia, autorização, elegibilidade, lote e faturamento usam essa configuração automaticamente.
                  </ClinicFormHint>

                  <ClinicFormSection title="Versão TISS e canal de transmissão" description="Defina a versão vigente, período e modo de envio." icon={Settings} tone="violet">
                    <div className="mb-3 flex justify-end">
                      <ClinicStatusBadge tone={configForm.tissModoEnvio === 'portal_xml' ? 'amber' : 'sky'}>
                        {configForm.tissModoEnvio === 'portal_xml' ? 'Portal / XML' : 'WebService'}
                      </ClinicStatusBadge>
                    </div>
                    <ClinicFormGrid>
                      <ClinicFormField label="Versão TISS vigente">
                        <select className={clinicFieldClass} value={tissForm.versaoTiss} onChange={(e) => setTissForm({ ...tissForm, versaoTiss: e.target.value })}>
                          {TISS_VERSOES_SUPORTADAS.map((versao) => <option key={versao} value={versao}>{versao}</option>)}
                        </select>
                      </ClinicFormField>
                      <ClinicFormField label="Modo de envio">
                        <select className={clinicFieldClass} value={configForm.tissModoEnvio} onChange={(e) => setConfigForm({ ...configForm, tissModoEnvio: e.target.value })}>
                          <option value="webservice">WebService TISS</option>
                          <option value="portal_xml">Portal da operadora via XML</option>
                        </select>
                      </ClinicFormField>
                      <ClinicFormField label="Início da vigência" required>
                        <input required type="date" className={clinicFieldClass} value={tissForm.vigenciaInicio} onChange={(e) => setTissForm({ ...tissForm, vigenciaInicio: e.target.value })} />
                      </ClinicFormField>
                      <ClinicFormField label="Fim da vigência">
                        <input type="date" className={clinicFieldClass} value={tissForm.vigenciaFim} onChange={(e) => setTissForm({ ...tissForm, vigenciaFim: e.target.value })} />
                      </ClinicFormField>
                    </ClinicFormGrid>

                    <div className="mt-4 grid gap-2 md:grid-cols-2">
                      <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50">
                        <input type="checkbox" checked={configForm.tissExigirValidacaoXml} onChange={(e) => setConfigForm({ ...configForm, tissExigirValidacaoXml: e.target.checked })} />
                        Validar XML antes do envio/arquivo
                      </label>
                      <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50">
                        <input type="checkbox" checked={configForm.tissImportarRetornoXml} onChange={(e) => setConfigForm({ ...configForm, tissImportarRetornoXml: e.target.checked })} />
                        Permitir importar XML de retorno do portal
                      </label>
                    </div>

                    <ClinicFormField label="Observações da vigência" className="mt-4">
                      <textarea
                        rows={3}
                        className={clinicFieldClass + ' min-h-24'}
                        placeholder="Observações desta vigência TISS..."
                        value={tissForm.observacoes}
                        onChange={(e) => setTissForm({ ...tissForm, observacoes: e.target.value })}
                      />
                    </ClinicFormField>
                  </ClinicFormSection>

                  {configForm.tissModoEnvio === 'portal_xml' && !configForm.portalTissUrl && (
                    <ClinicFormHint tone="warning">
                      Cadastre o Portal TISS da operadora na aba Cadastro para facilitar o fluxo manual de envio do XML.
                    </ClinicFormHint>
                  )}

                  <button disabled={salvando} className={clinicPrimaryButtonClass} type="submit">
                    {salvando && <Loader2 className="h-4 w-4 animate-spin" />}Salvar TISS do convênio
                  </button>

                  {(selecionado.clinica_tiss_vigencias || []).length > 0 && (
                    <ClinicFormSection title="Histórico de vigências" description="Versões já registradas para este convênio.">
                      <div className="space-y-2">
                        {(selecionado.clinica_tiss_vigencias || []).map((item) => (
                          <div key={item.id} className="flex flex-col gap-2 rounded-xl border border-violet-100 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <p className="text-xs font-bold text-slate-900">TISS {item.versao_tiss}</p>
                              <p className="mt-0.5 text-[11px] text-slate-500">
                                {item.vigencia_inicio} → {item.vigencia_fim || 'sem data final'} · {item.origem || 'manual'}
                              </p>
                            </div>
                            <ClinicStatusBadge tone="violet">Vigência</ClinicStatusBadge>
                          </div>
                        ))}
                      </div>
                    </ClinicFormSection>
                  )}
                </form>

                <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4">
                  <div className="flex items-start gap-3">
                    <Settings className="mt-0.5 h-5 w-5 text-blue-600" />
                    <div>
                      <p className="text-sm font-bold text-slate-900">Motor WebService compartilhado</p>
                      <p className="mt-1 text-xs leading-5 text-slate-500">Quando o canal do convênio for WebService, a Clínica reutiliza o mesmo motor seguro da Conciliação. Credenciais, certificados e segredos não são expostos nesta tela.</p>
                    </div>
                  </div>
                  {paramLoading ? (
                    <div className="mt-3 flex items-center gap-2 text-xs text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />Consultando configuração segura...</div>
                  ) : parametros ? (() => {
                    const d = obterDefinicaoVersaoTiss(parametros.versao_padrao)
                    return (
                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        <div className="rounded-lg bg-white p-3"><p className="text-[10px] text-slate-400">Versão técnica cadastrada no WebService</p><p className="mt-1 text-xs font-bold text-slate-800">{parametros.versao_padrao || '—'}</p></div>
                        <div className="rounded-lg bg-white p-3"><p className="text-[10px] text-slate-400">Schema efetivo</p><p className="mt-1 text-xs font-bold text-slate-800">{d?.schemaVersion || '—'}</p></div>
                        <div className="rounded-lg bg-white p-3"><p className="text-[10px] text-slate-400">Ambiente</p><p className="mt-1 text-xs font-bold text-slate-800">{parametros.integration_environment || parametros.ambiente || '—'}</p></div>
                        <div className="rounded-lg bg-white p-3"><p className="text-[10px] text-slate-400">Provider</p><p className="mt-1 text-xs font-bold text-slate-800">{parametros.integration_provider || parametros.provider || '—'}</p></div>
                      </div>
                    )
                  })() : (
                    <p className="mt-3 text-xs leading-5 text-slate-500">Ainda não há parâmetros TISS seguros disponíveis para esta combinação de operadora/unidade. O fluxo manual de autorização continua disponível.</p>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-sm font-bold text-slate-900">Portais cadastrados</p>
                  <div className="mt-3 grid gap-2 text-xs text-slate-600">
                    <p><strong>Corporativo:</strong> {configForm.portalCorporativoUrl || '—'}</p>
                    <p><strong>TISS:</strong> {configForm.portalTissUrl || '—'}</p>
                    <p><strong>Autorizações:</strong> {configForm.portalAutorizacaoUrl || '—'}</p>
                    <p><strong>Faturamento:</strong> {configForm.portalFaturamentoUrl || '—'}</p>
                    <p><strong>Recurso de glosa:</strong> {configForm.portalRecursoGlosaUrl || '—'}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </ClinicDrawer>

      <ClinicModal
        open={modal}
        onOpenChange={setModal}
        title={form.id ? 'Editar convênio' : 'Novo convênio'}
        description="Cadastro corporativo compartilhado. As regras operacionais da Clínica ficam disponíveis no drawer após salvar."
        size="xl"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModal(false)} className={clinicSecondaryButtonClass}>Cancelar</button>
            <button type="submit" form="clinic-convenio-form" disabled={salvando} className={clinicPrimaryButtonClass}>
              {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}Salvar convênio
            </button>
          </div>
        }
      >
        <form id="clinic-convenio-form" onSubmit={salvar} className="space-y-4">
          <ClinicFormHint>
            Cadastre a identificação da operadora primeiro. Configuração TISS, contatos, planos, unidades e integração ficam disponíveis no detalhe do convênio.
          </ClinicFormHint>
          <ClinicFormSection title="Identificação da operadora" description="Dados regulatórios e cadastrais usados em elegibilidade, autorização e faturamento." icon={ShieldCheck} tone="blue">
            <ClinicFormGrid>
              <ClinicFormField label="Nome da operadora" required className="md:col-span-2">
                <input required autoFocus className={clinicFieldClass} placeholder="Nome da operadora" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Registro ANS" hint={form.registroAns && form.registroAns.length !== 6 ? 'O registro ANS deve conter 6 dígitos.' : 'Registro oficial da operadora na ANS.'}>
                <input inputMode="numeric" maxLength={6} pattern="[0-9]{6}" className={clinicFieldClass} placeholder="6 dígitos" value={form.registroAns} onChange={(e) => setForm({ ...form, registroAns: clinicMask.ans(e.target.value) })} />
              </ClinicFormField>
              <ClinicFormField label="Código interno / legado">
                <input className={clinicFieldClass} placeholder="Código interno, quando houver" value={form.codigoAns} onChange={(e) => setForm({ ...form, codigoAns: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="CNPJ">
                <input inputMode="numeric" className={clinicFieldClass} placeholder="00.000.000/0000-00" value={form.cnpj} onChange={(e) => setForm({ ...form, cnpj: clinicMask.cnpj(e.target.value) })} />
              </ClinicFormField>
              <ClinicFormField label="Tipo">
                <select className={clinicFieldClass} value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
                  <option value="operadora">Operadora</option>
                  <option value="seguradora">Seguradora</option>
                  <option value="autogestao">Autogestão</option>
                  <option value="cooperativa">Cooperativa</option>
                  <option value="administradora">Administradora</option>
                  <option value="outro">Outro</option>
                </select>
              </ClinicFormField>
              <ClinicFormField label="Status">
                <select className={clinicFieldClass} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="ativo">Ativo</option><option value="inativo">Inativo</option>
                </select>
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
          <ClinicFormSection title="Contato e identidade visual" description="Canais gerais usados pela equipe administrativa." icon={Building2}>
            <ClinicFormGrid>
              <ClinicFormField label="Telefone principal">
                <input type="tel" autoComplete="tel" className={clinicFieldClass} placeholder="(11) 0000-0000" value={form.telefone} onChange={(e) => setForm({ ...form, telefone: clinicMask.phone(e.target.value) })} />
              </ClinicFormField>
              <ClinicFormField label="E-mail principal">
                <input type="email" autoComplete="email" className={clinicFieldClass} placeholder="contato@operadora.com.br" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Site">
                <input type="url" className={clinicFieldClass} placeholder="https://..." value={form.site} onChange={(e) => setForm({ ...form, site: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="URL do logotipo">
                <input type="url" className={clinicFieldClass} placeholder="https://.../logo.png" value={form.logoUrl} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
        </form>
      </ClinicModal>
    </ClinicPage>
  )
}
