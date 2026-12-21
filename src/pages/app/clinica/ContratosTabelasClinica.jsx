import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Calculator, Link2, Loader2, Plus, Table2, FolderOpen, LayoutDashboard, Pencil, RefreshCw } from 'lucide-react'
import { ConfiguracaoClinicaIcon as Settings2, AtendimentoClinicoIcon as Stethoscope, AgendaClinicaIcon as CalendarDays, HistoricoGuiasIcon as History } from '../../../components/layout/MedSyncCoreIcons'
import { TabelaTissIcon as FileSpreadsheet, ContratoConvenioIcon as FileText, GuiaAutorizadaIcon as ShieldCheck } from '../../../components/layout/MedSyncTissIcons'
import {
  ClinicCombobox, ClinicEmptyState, ClinicFormField, ClinicFormGrid, ClinicFormHint,
  ClinicFormSection, ClinicLoading, ClinicMetricCard, ClinicPage, ClinicPageHeader,
  ClinicPanel, ClinicSearch, ClinicStatusBadge, clinicFieldClass,
  clinicPrimaryButtonClass, clinicSecondaryButtonClass
} from '../../../components/clinica/ClinicUI'
import { ClinicModal, ClinicTabs } from '../../../components/clinica/ClinicOverlay'
import ClinicDataTable from '../../../components/clinica/ClinicDataTable'
import VincularCatalogoTabela from '../../../components/clinica/VincularCatalogoTabela'
import { permiteVinculoValorDireto, tabelaReferencialCatalogo, ajustePercentualNegociado, dataCivilPrecificacaoClinica, dataHoraInputLocalClinica } from '../../../utils/clinicaVinculoCatalogo'
import { CATEGORIAS_ANEXOS_AUDITORIA, ESCOPOS_ANEXOS_AUDITORIA, TIPOS_GUIA_ANEXOS_AUDITORIA, normalizarExigenciaAnexo } from '../../../lib/clinica/auditoriaDocumentos.js'
import { useTenant } from '../../../contexts/TenantContext'
import { exigeUnidadeTiss60, opcoesUnidadeClinica, rotuloUnidadeClinica } from '../../../utils/clinicaDadosDespesa'
import { supabase } from '../../../lib/supabase/client'
import { notify } from '../../../lib/notify'
import { clinicSuccess } from '../../../lib/clinicFeedback'
import { listarConveniosClinica, listarUnidadesClinica } from '../../../services/clinicaCadastrosService'
import {
  METODO_POR_TIPO_TABELA,
  ativarEdicaoReferencialClinica,
  encerrarVigenciaEdicaoReferencialClinica,
  calcularValorProcedimentoClinica,
  listarContratosPrecificacaoClinica,
  listarItensTabelaPrecificacaoClinica,
  listarInstrucoesTabelaClinica,
  listarRegrasPrecificacaoClinica,
  listarTabelasPrecificacaoClinica,
  salvarContratoPrecificacaoClinica,
  salvarItemTabelaPrecificacaoClinica,
  salvarReferenciaContratoClinica,
  salvarRegraPrecificacaoClinica,
  salvarTabelaPrecificacaoClinica,
  vincularTabelaContratoClinica,
} from '../../../services/clinicaContratosService'

const hoje = dataCivilPrecificacaoClinica

const tabelaVazia = {
  nome: '', tipo: 'AMB90', edicao: '', metodoCalculo: 'ch_sadt_filme',
  vigenciaInicio: hoje(), vigenciaFim: '', fonte: 'manual',
  documentoReferencia: '', licencaReferencia: '', status: 'ativo', periodicidade: '',
}

const itemVazio = {
  codigoOrigem: '', descricao: '', categoria: 'consulta', unidadeCobranca: '',
  quantidadeHm: '', quantidadeCh: '', quantidadeSadt: '', quantidadeFilmeM2: '', quantidadeFilme: '', porte: '',
  porteAnestesico: '', quantidadeUco: '', valorBase: '', multiplicadorPadrao: '1',
  tussTabela: '22', tussCodigo: '', vigenciaInicio: hoje(), vigenciaFim: '',
  origemDepara: 'manual',
}

const regraVazia = {
  nome: '', descricao: '', origem: 'manual', documentoReferencia: '',
  paginaReferencia: '', prioridade: '100', tipoRegra: 'acrescimo_percentual',
  percentual: '', multiplicador: '', valorFixo: '', componentes: ['total'],
  categoria: '', horaInicio: '', horaFim: '', urgencia: '', bilateral: '', feriado: '',
  viaAcesso: '', idadeMin: '', idadeMax: '', ordemNoAtoMin: '', ordemNoAtoMax: '',
  vigenciaInicio: hoje(), vigenciaFim: '',
}

const contratoVazio = {
  convenioId: '', unidadeId: '', nome: '', numeroContrato: '',
  vigenciaInicio: hoje(), vigenciaFim: '', status: 'ativo', observacoes: '',
}

const vinculoVazio = {
  tabelaId: '', escopoCategoria: 'todos', prioridade: '100',
  ajustePercentual: '0', modoPercentual: 'ajuste', vigenciaInicio: hoje(), vigenciaFim: '',
}

const referenciaVazia = {
  componente: 'HM', codigo: '', valor: '', vigenciaInicio: hoje(), vigenciaFim: '',
}

const simuladorVazio = {
  convenioId: '', tabelaTuss: '22', codigoTuss: '', quantidade: '1',
  dataHora: dataHoraInputLocalClinica(), urgencia: false,
  bilateral: false, viaAcesso: '', ordemNoAto: '', incluirAnestesia: false,
}

const TIPOS_TABELA = [
  ['AMB90', 'AMB 90 — CH + SADT + filme'],
  ['AMB92', 'AMB 92 — CH + SADT + filme'],
  ['AMB96', 'AMB 96 — valores em reais'],
  ['AMB99', 'AMB 99 — valores em reais'],
  ['CBHPM', 'CBHPM — porte + UCO + componentes'],
  ['PROPRIA', 'Tabela própria'],
  ['SIMPRO', 'SIMPRO — referencial licenciado'],
  ['BRASINDICE', 'BRASÍNDICE — referencial licenciado'],
]

const CATEGORIAS = [
  'consulta','honorario','cirurgia','sadt','terapia','anestesia','taxa',
  'material','medicamento','opme','filme','hemoterapia','pacote','outro'
]

const PERIODICIDADES = { diaria: 'Diária', semanal: 'Semanal', quinzenal: 'Quinzenal', mensal: 'Mensal', bimestral: 'Bimestral', trimestral: 'Trimestral', semestral: 'Semestral', anual: 'Anual', avulsa: 'Personalizada / por edição' }

const COMPONENTES = ['total','honorario','sadt','filme','uco','anestesia','outros']

const money = (value) => Number(value || 0).toLocaleString('pt-BR', {
  style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 4
})

const regraTipos = { operacional: 'Operacional', excecao: 'Exceção', diretriz: 'Diretriz terapêutica' }
const normalizarBusca = (value) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const regrasContrato = (contrato) => Array.isArray(contrato?.metadata?.regras_contratuais) ? contrato.metadata.regras_contratuais : []
const dataBR = (value) => value ? String(value).slice(0,10).split('-').reverse().join('/') : '—'
const regraDocumentalVazia = { titulo: '', tipo: 'operacional', regra: '', clausula: '', pagina: '', ativo: true, auditoria_anexo: null }

function CobrancaContrato({ tenantId, contrato, unidades }) {
  const [estado, setEstado] = useState({ loading: true, rows: [], error: '' })
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState('ativas')
  const [refresh, setRefresh] = useState(0)
  useEffect(() => {
    let current = true
    setEstado({ loading: true, rows: [], error: '' })
    const carregar = async () => {
      let query = supabase.from('clinica_convenio_cbo_codigos').select('id,cbo,codigo_tabela,codigo_tuss,descricao,tipo_agendamento,unidade_id,ativo').eq('tenant_id', tenantId).eq('convenio_id', contrato.convenio_id).order('cbo').order('codigo_tuss')
      if (contrato.unidade_id) query = query.or('unidade_id.is.null,unidade_id.eq.' + contrato.unidade_id)
      const { data, error } = await query
      if (error) throw error
      return data || []
    }
    carregar().then((rows) => { if (current) setEstado({ loading: false, rows, error: '' }) }).catch((error) => { if (current) setEstado({ loading: false, rows: [], error: error.message || 'Falha na consulta.' }) })
    return () => { current = false }
  }, [tenantId, contrato.convenio_id, contrato.unidade_id, refresh])
  const rows = estado.rows.filter((r) => (filtro === 'todos' || Boolean(r.ativo) === (filtro === 'ativas')) && normalizarBusca([r.cbo,r.codigo_tuss,r.descricao,r.tipo_agendamento].join(' ')).includes(normalizarBusca(busca)))
  return <ClinicPanel title="Cobrança por CBO" description="Consulta dos vínculos da operadora e da unidade contratada. As regras gerais da operadora também são exibidas; nenhuma configuração de cobrança é alterada aqui." icon={Stethoscope} action={<button type="button" className={clinicSecondaryButtonClass} onClick={() => setRefresh((v) => v+1)}><RefreshCw className="h-4 w-4"/>Atualizar</button>}>
    <div className="mb-4 grid gap-3 sm:grid-cols-2">
      <ClinicMetricCard label="Vínculos ativos" value={estado.rows.filter((r)=>r.ativo).length} icon={ShieldCheck} tone="emerald"/>
      <ClinicMetricCard label="Vínculos inativos" value={estado.rows.filter((r)=>!r.ativo).length} icon={Table2} tone="sky"/>
    </div>
    <div className="mb-3 grid gap-2 sm:grid-cols-[1fr_180px]"><ClinicSearch value={busca} onChange={(e)=>setBusca(e.target.value)} placeholder="Buscar CBO ou procedimento..."/><select className={clinicFieldClass} value={filtro} onChange={(e)=>setFiltro(e.target.value)}><option value="ativas">Ativas</option><option value="inativas">Inativas</option><option value="todos">Todas</option></select></div>
    {estado.error ? <p role="alert" className="text-sm text-rose-700">{estado.error}</p> : <ClinicDataTable data={rows} loading={estado.loading} minWidth="680px" pageSize={15} emptyTitle="Nenhum vínculo encontrado" columns={[
      {key:'cbo',header:'CBO'}, {key:'codigo_tuss',header:'TUSS',cell:(r)=>String(r.codigo_tabela).padStart(2,'0')+' · '+r.codigo_tuss}, {key:'descricao',header:'Procedimento'}, {key:'tipo_agendamento',header:'Tipo'}, {key:'unidade_id',header:'Unidade',cell:(r)=>r.unidade_id ? unidades.find((u)=>u.id===r.unidade_id)?.nome || 'Unidade vinculada' : 'Geral'}, {key:'ativo',header:'Status',cell:(r)=><ClinicStatusBadge tone={r.ativo?'emerald':'slate'}>{r.ativo?'Ativo':'Inativo'}</ClinicStatusBadge>}
    ]}/>}
  </ClinicPanel>
}

function PrazosContrato({ contrato }) {
  const m = contrato.metadata || {}
  const [mes, setMes] = useState(hoje().slice(0,7))
  const [feriados, setFeriados] = useState('')
  const feriadosSet = new Set(feriados.split(/[\s,;]+/).filter((v)=>/^\d{4}-\d{2}-\d{2}$/.test(v)))
  const datas = (() => {
    const [ano, mesNum] = mes.split('-').map(Number)
    if (!ano || mesNum<1 || mesNum>12 || ![m.envio_inicio_dia,m.envio_final_dia,m.pagamento_dia].every((v)=>Number.isInteger(Number(v)) && Number(v)>=1 && Number(v)<=31)) return null
    const iso = (d)=>d.toISOString().slice(0,10)
    const construir = (offset,dia)=>{const ultimo=new Date(Date.UTC(ano,mesNum-1+offset+1,0)).getUTCDate();return new Date(Date.UTC(ano,mesNum-1+offset,Math.min(Number(dia),ultimo)))}
    const ajustar = (d, passo)=>{for(let i=0;i<370 && (d.getUTCDay()===0 || d.getUTCDay()===6 || feriadosSet.has(iso(d)));i++)d.setUTCDate(d.getUTCDate()+passo);return d}
    const fim = construir(0,m.envio_final_dia), pagamento = construir(m.pagamento_mes_seguinte===true ? 1 : 0,m.pagamento_dia)
    return [iso(construir(0,m.envio_inicio_dia)),iso(m.ajuste_recebimento_final==='dia_util_anterior'?ajustar(fim,-1):fim),iso(m.ajuste_pagamento==='dia_util_posterior'?ajustar(pagamento,1):pagamento)]
  })()
  return <ClinicPanel title="Prazos e calendário" description="Consulta e simulação local dos prazos documentados. Não altera vencimentos de cobranças ou conciliações." icon={CalendarDays}>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[['Validade de pedido/autorização',m.validade_pedido_autorizacao_dias,' dias'],['Apresentação',m.prazo_apresentacao_meses,' meses'],['Recurso de glosa',m.recurso_dias,' dias'],['Segundo recurso',m.segundo_recurso_dias,' dias']].map(([label,v,unit])=><div key={label} className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-lg font-bold text-slate-900">{v==null?'Não informado':v+unit}</p></div>)}</div>
    <div className="mt-4 grid gap-3 sm:grid-cols-[180px_1fr]"><ClinicFormField label="Mês de entrega"><input type="month" className={clinicFieldClass} value={mes} onChange={(e)=>setMes(e.target.value)}/></ClinicFormField><ClinicFormField label="Feriados aplicáveis (opcional)"><input className={clinicFieldClass} value={feriados} onChange={(e)=>setFeriados(e.target.value)} placeholder="AAAA-MM-DD, AAAA-MM-DD"/></ClinicFormField></div>
    {datas ? <div className="mt-4 grid gap-3 sm:grid-cols-3">{['Início do envio','Limite de recebimento','Previsão de pagamento'].map((label,i)=><div key={label} className="rounded-xl border border-slate-200 p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-xl font-bold text-blue-700">{dataBR(datas[i])}</p></div>)}</div> : <p className="mt-4 text-sm text-slate-500">Calendário não parametrizado para este contrato.</p>}
    <p className="mt-3 text-xs text-slate-500">Feriados não são consultados automaticamente. Informe os feriados aplicáveis para a simulação; ajustes de fim de semana seguem somente as condições cadastradas.</p>
  </ClinicPanel>
}

export default function ContratosTabelasClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [tab, setTab] = useState('contratos')
  const [abaTabela, setAbaTabela] = useState('itens')
  const [abaContrato, setAbaContrato] = useState('resumo')
  const [buscaContrato, setBuscaContrato] = useState('')
  const [filtroUnidade, setFiltroUnidade] = useState('todas')
  const [buscaItens, setBuscaItens] = useState('')
  const [buscaInstrucao, setBuscaInstrucao] = useState('')
  const [buscaRegra, setBuscaRegra] = useState('')
  const [tipoRegraDoc, setTipoRegraDoc] = useState('todos')
  const [statusRegraDoc, setStatusRegraDoc] = useState('todas')
  const [modalDocumental, setModalDocumental] = useState(false)
  const [formDocumental, setFormDocumental] = useState(regraDocumentalVazia)
  const [documentalContexto, setDocumentalContexto] = useState(null)
  const [detalheLoading, setDetalheLoading] = useState(false)
  const detalheRequest = useRef(0)
  const [loading, setLoading] = useState(true)
  const [tabelas, setTabelas] = useState([])
  const [contratos, setContratos] = useState([])
  const [convenios, setConvenios] = useState([])
  const [unidades, setUnidades] = useState([])
  const [tabelaSelecionada, setTabelaSelecionada] = useState(null)
  const [contratoSelecionado, setContratoSelecionado] = useState(null)
  const [itens, setItens] = useState([])
  const [regrasTabela, setRegrasTabela] = useState([])
  const [instrucoesTabela, setInstrucoesTabela] = useState([])
  const [modalTabela, setModalTabela] = useState(false)
  const [edicaoEncerrar, setEdicaoEncerrar] = useState(null)
  const [fimEdicao, setFimEdicao] = useState('')
  const [copiarEdicao, setCopiarEdicao] = useState(null)
  const [origemNegociacao, setOrigemNegociacao] = useState('')
  const [selecionadosNegociacao, setSelecionadosNegociacao] = useState([])
  const [resultadoNegociacao, setResultadoNegociacao] = useState(null)
  const [modalItem, setModalItem] = useState(false)
  const [modalCatalogo, setModalCatalogo] = useState(false)
  const [modalRegra, setModalRegra] = useState(false)
  const [modalContrato, setModalContrato] = useState(false)
  const [modalVinculo, setModalVinculo] = useState(false)
  const [modalReferencia, setModalReferencia] = useState(false)
  const [tabelaForm, setTabelaForm] = useState(tabelaVazia)
  const [itemForm, setItemForm] = useState(itemVazio)
  const [regraForm, setRegraForm] = useState(regraVazia)
  const [contratoForm, setContratoForm] = useState(contratoVazio)
  const [vinculoForm, setVinculoForm] = useState(vinculoVazio)
  const [referenciaForm, setReferenciaForm] = useState(referenciaVazia)
  const [salvando, setSalvando] = useState(false)
  const [simulador, setSimulador] = useState(() => ({ ...simuladorVazio, dataHora: dataHoraInputLocalClinica() }))
  const [calculando, setCalculando] = useState(false)
  const [calculo, setCalculo] = useState(null)
  const [buscaTabela, setBuscaTabela] = useState('')

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const [tabelasRows, contratosRows, conveniosRows, unidadesRows] = await Promise.all([
        listarTabelasPrecificacaoClinica({ tenantId: tenantAtual.id }),
        listarContratosPrecificacaoClinica({ tenantId: tenantAtual.id }),
        listarConveniosClinica({ tenantId: tenantAtual.id }),
        listarUnidadesClinica({ tenantId: tenantAtual.id }),
      ])
      setTabelas(tabelasRows)
      setContratos(contratosRows)
      setConvenios(conveniosRows)
      setUnidades(unidadesRows)
      setTabelaSelecionada((current) => current
        ? tabelasRows.find((row) => row.id === current.id) || null
        : null)
      setContratoSelecionado((current) => current
        ? contratosRows.find((row) => row.id === current.id) || null
        : contratosRows.find((row) => row.status === 'ativo' && row.unidade_id === unidadeAtual?.id) || contratosRows.find((row) => row.status === 'ativo') || contratosRows[0] || null)
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar contratos e tabelas.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  const carregarTabelaDetalhe = useCallback(async (tabela) => {
    const request = ++detalheRequest.current
    setItens([])
    setRegrasTabela([])
    setInstrucoesTabela([])
    if (!tenantAtual?.id || !tabela?.id) { setDetalheLoading(false); return }
    setDetalheLoading(true)
    try {
      const [itensRows, regrasRows, instrucoesRows] = await Promise.all([
        listarItensTabelaPrecificacaoClinica({ tenantId: tenantAtual.id, tabelaId: tabela.id }),
        listarRegrasPrecificacaoClinica({ tenantId: tenantAtual.id, tabelaId: tabela.id }),
        listarInstrucoesTabelaClinica({ tenantId: tenantAtual.id, tabelaId: tabela.id }),
      ])
      if (request !== detalheRequest.current) return
      setItens(itensRows)
      setRegrasTabela(regrasRows)
      setInstrucoesTabela(instrucoesRows)
    } catch (error) {
      if (request === detalheRequest.current) notify.error(error.message || 'Falha ao carregar itens e regras da tabela.')
    } finally { if (request === detalheRequest.current) setDetalheLoading(false) }
  }, [tenantAtual?.id])

  useEffect(() => { void carregarTabelaDetalhe(tabelaSelecionada) }, [carregarTabelaDetalhe, tabelaSelecionada?.id])

  const tabelasFiltradas = useMemo(() => {
    const termo = buscaTabela.trim().toLowerCase()
    if (!termo) return tabelas
    return tabelas.filter((row) => [row.nome, row.tipo, row.edicao, row.metodo_calculo]
      .filter(Boolean).join(' ').toLowerCase().includes(termo))
  }, [tabelas, buscaTabela])

  const contratosFiltrados = contratos.filter((r) => (filtroUnidade === 'todas' || (filtroUnidade === 'geral' ? !r.unidade_id : r.unidade_id === filtroUnidade)) && normalizarBusca([r.nome,r.convenios?.nome,r.unidades?.nome,r.numero_contrato].join(' ')).includes(normalizarBusca(buscaContrato)))
  const itensFiltrados = itens.filter((r)=>normalizarBusca([r.codigo_origem,r.descricao,r.categoria,...(r.deparas_tuss||[]).map((d)=>d.codigo_tuss)].join(' ')).includes(normalizarBusca(buscaItens)))
  const instrucoesVisiveis = useMemo(() => {
    const associados = contratos.filter((c)=>(c.clinica_contrato_tabelas_precificacao||[]).some((v)=>v.tabela_id===tabelaSelecionada?.id))
    const rows = instrucoesTabela.filter((r)=>!r.metadata?.contrato_id || !associados.some((c)=>c.id===r.metadata.contrato_id && Array.isArray(c.metadata?.regras_contratuais)))
    for (const c of associados) for (const r of regrasContrato(c)) {
      if (r.ativo === false) continue
      const original = instrucoesTabela.find((i)=>i.metadata?.contrato_id===c.id && i.metadata?.codigo===r.codigo)
      rows.push({...original,id:original?.id || c.id+':'+r.codigo,secao:(regraTipos[r.tipo]||r.tipo)+' · '+c.nome,titulo:r.titulo||original?.titulo||String(r.codigo).replaceAll('_',' '),resumo:r.regra,pagina_referencia:r.pagina,documento_referencia:r.documento_referencia||c.metadata?.documento_referencia||'Referência contratual',aplicabilidade:original?.aplicabilidade||'informativa',metadata:{...original?.metadata,clausula:r.clausula,nota_automacao:'Referência contratual; não modifica o cálculo.'}})
    }
    return rows
  }, [contratos,instrucoesTabela,tabelaSelecionada?.id])
  const instrucoesFiltradas = instrucoesVisiveis.filter((r)=>normalizarBusca([r.secao,r.titulo,r.resumo,r.pagina_referencia,r.metadata?.clausula].join(' ')).includes(normalizarBusca(buscaInstrucao)))
  const documentais = regrasContrato(contratoSelecionado)
  const documentaisFiltradas = documentais.filter((r)=>(tipoRegraDoc==='todos'||r.tipo===tipoRegraDoc)&&(statusRegraDoc==='todas'||(r.ativo!==false)===(statusRegraDoc==='ativas'))&&normalizarBusca([r.titulo,r.codigo,r.regra,r.clausula,r.pagina].join(' ')).includes(normalizarBusca(buscaRegra)))
  const selecionarContrato = (id) => {
    setContratoSelecionado(contratos.find((r)=>r.id===id)||null)
    setAbaContrato('resumo');setBuscaRegra('');setTipoRegraDoc('todos');setStatusRegraDoc('todas')
  }
  const selecionarTabela = (id) => { setTabelaSelecionada(tabelas.find((r)=>r.id===id)||null);setAbaTabela('itens');setBuscaItens('');setBuscaInstrucao('') }
  const abrirDocumental = (r=null) => {
    if (!contratoSelecionado) return
    setDocumentalContexto({ id:contratoSelecionado.id, tenantId:tenantAtual.id, updatedAt:contratoSelecionado.updated_at, codigo:r?.codigo||null })
    setFormDocumental(r ? {...regraDocumentalVazia,...r,titulo:r.titulo||String(r.codigo).replaceAll('_',' '),ativo:r.ativo!==false} : {...regraDocumentalVazia})
    setModalDocumental(true)
  }
  const salvarDocumental = async (event) => {
    event.preventDefault()
    if (!documentalContexto || documentalContexto.tenantId!==tenantAtual.id || documentalContexto.id!==contratoSelecionado?.id || !formDocumental.titulo.trim() || !formDocumental.regra.trim()) return
    setSalvando(true)
    try {
      const c = contratoSelecionado
      const codigo = documentalContexto.codigo || 'DOC_'+crypto.randomUUID()
      const novo = {...formDocumental,auditoria_anexo:normalizarExigenciaAnexo(formDocumental.auditoria_anexo),codigo,titulo:formDocumental.titulo.trim(),regra:formDocumental.regra.trim(),ativo:formDocumental.ativo!==false}
      const regras = documentalContexto.codigo ? regrasContrato(c).map((r)=>r.codigo===codigo?{...r,...novo}:r) : [...regrasContrato(c),novo]
      if (!documentalContexto.updatedAt || c.updated_at!==documentalContexto.updatedAt) throw new Error('Contrato alterado. Atualize a página e revise antes de salvar.')
      const {data,error} = await supabase.from('clinica_contratos_precificacao').update({metadata:{...(c.metadata||{}),regras_contratuais:regras},updated_at:new Date().toISOString()}).eq('tenant_id',tenantAtual.id).eq('id',c.id).eq('updated_at',documentalContexto.updatedAt).select('id').maybeSingle()
      if(error) throw error
      if(!data) throw new Error('Contrato alterado por outro usuário ou sem permissão. Atualize a página.')
      setModalDocumental(false);await carregar();notify.success('Condição documental salva. Nenhum parâmetro de cobrança foi alterado.')
    } catch(error) {notify.error(error.message||'Falha ao salvar condição documental.')} finally {setSalvando(false)}
  }

  const origensNegociacao = copiarEdicao ? tabelas.filter(t=>t.tipo===copiarEdicao.tipo && t.id!==copiarEdicao.id && t.vigencia_inicio<copiarEdicao.vigencia_inicio) : []
  const negociacoesOrigem = copiarEdicao && origemNegociacao ? contratos.filter(c=>c.status==='ativo' && (!c.vigencia_fim || c.vigencia_fim>=copiarEdicao.vigencia_inicio)).flatMap(c=>{
    const existentes=c.clinica_contrato_tabelas_precificacao||[]
    const anteriores=existentes.filter(v=>v.tabela_id===origemNegociacao && v.vigencia_inicio<=copiarEdicao.vigencia_inicio).sort((a,b)=>String(b.vigencia_inicio).localeCompare(String(a.vigencia_inicio)))
    const vistos=new Set()
    return anteriores.filter(v=>{
      if(vistos.has(v.escopo_categoria))return false
      vistos.add(v.escopo_categoria)
      return !existentes.some(current=>current.tabela_id===copiarEdicao.id && current.escopo_categoria===v.escopo_categoria && (!current.vigencia_fim || current.vigencia_fim>=copiarEdicao.vigencia_inicio))
    }).map(v=>({contrato:c,vinculo:v}))
  }) : []
  const abrirCopiarNegociacoes = (row) => {
    setCopiarEdicao(row)
    setOrigemNegociacao(tabelas.find(t=>t.tipo===row.tipo && t.id!==row.id && t.vigencia_inicio<row.vigencia_inicio)?.id||'')
    setSelecionadosNegociacao([])
    setResultadoNegociacao(null)
  }
  const copiarNegociacoes = async (event) => {
    event.preventDefault()
    if (!copiarEdicao || !selecionadosNegociacao.length) return
    setSalvando(true)
    const falhas=[]
    let ok=0
    try {
      for (const {contrato,vinculo} of negociacoesOrigem.filter(v=>selecionadosNegociacao.includes(v.vinculo.id))) {
        const inicio=[copiarEdicao.vigencia_inicio,contrato.vigencia_inicio].sort().at(-1)
        const fim=[copiarEdicao.vigencia_fim,contrato.vigencia_fim].filter(Boolean).sort()[0]||null
        try {
          await vincularTabelaContratoClinica({tenantId:tenantAtual.id,contratoId:contrato.id,vinculo:{
            tabelaId:copiarEdicao.id,escopoCategoria:vinculo.escopo_categoria,prioridade:String(vinculo.prioridade),modoPercentual:'ajuste',
            ajustePercentual:String(vinculo.ajuste_percentual||0),vigenciaInicio:inicio,vigenciaFim:fim,
          }})
          ok++
        } catch (error) { falhas.push({nome:contrato.nome,escopo:vinculo.escopo_categoria,motivo:error.message||'Falha ao copiar vínculo.'}) }
      }
      setResultadoNegociacao({ok,falhas})
      setSelecionadosNegociacao([])
      await carregar()
    } finally { setSalvando(false) }
  }
  const abrirEdicao = (tipo) => {
    const anterior = tabelas.find(row => row.tipo === tipo)
    setTabelaForm({ ...tabelaVazia, tipo, nome: tipo === 'SIMPRO' ? 'SIMPRO - ' : 'Brasíndice - ', metodoCalculo: 'referencial',
      fonte: 'licenciada', status: 'inativo', periodicidade: anterior?.metadata?.periodicidade || 'mensal', vigenciaInicio: hoje(), licencaReferencia: anterior?.licenca_referencia || '' })
    setModalTabela(true)
  }
  const ativarEdicao = async (row) => {
    setSalvando(true)
    try {
      await ativarEdicaoReferencialClinica({ tenantId: tenantAtual.id, tabelaId: row.id })
      await carregar()
      await clinicSuccess('Edição ativada!', 'Vincule-a ao contrato com o percentual negociado e confira a vigência anterior.')
    } catch (error) { notify.error(error.message || 'Falha ao ativar edição.') }
    finally { setSalvando(false) }
  }
  const encerrarEdicao = async (event) => {
    event.preventDefault()
    setSalvando(true)
    try {
      await encerrarVigenciaEdicaoReferencialClinica({ tenantId: tenantAtual.id, tabelaId: edicaoEncerrar.id, fim: fimEdicao })
      setEdicaoEncerrar(null)
      await carregar()
      await clinicSuccess('Vigência atualizada!', 'Os valores históricos da edição foram preservados.')
    } catch (error) { notify.error(error.message || 'Falha ao encerrar a vigência.') }
    finally { setSalvando(false) }
  }

  const salvarTabela = async (event) => {
    event.preventDefault()
    setSalvando(true)
    try {
      const row = await salvarTabelaPrecificacaoClinica({ tenantId: tenantAtual.id, tabela: tabelaForm })
      setModalTabela(false)
      setTabelaForm(tabelaVazia)
      await carregar()
      setTabelaSelecionada(row)
      setTab('tabelas');setAbaTabela('itens')
      await clinicSuccess('Tabela salva!', 'A edição e a vigência já podem receber itens, de-para TUSS e regras de cobrança.')
    } catch (error) {
      notify.error(error.message || 'Falha ao salvar tabela.')
    } finally {
      setSalvando(false)
    }
  }

  const salvarItem = async (event) => {
    event.preventDefault()
    setSalvando(true)
    try {
      await salvarItemTabelaPrecificacaoClinica({
        tenantId: tenantAtual.id,
        tabelaId: tabelaSelecionada.id,
        item: itemForm,
      })
      setModalItem(false)
      setItemForm({ ...itemVazio, vigenciaInicio: tabelaSelecionada.vigencia_inicio || hoje() })
      await carregarTabelaDetalhe(tabelaSelecionada)
      await carregar()
      await clinicSuccess('Item cadastrado!', 'O item já está vinculado ao código TUSS informado.')
    } catch (error) {
      notify.error(error.message || 'Falha ao salvar item da tabela.')
    } finally {
      setSalvando(false)
    }
  }

  const salvarRegra = async (event) => {
    event.preventDefault()
    setSalvando(true)
    try {
      await salvarRegraPrecificacaoClinica({
        tenantId: tenantAtual.id,
        tabelaId: tab === 'tabelas' ? tabelaSelecionada?.id || null : null,
        contratoId: tab === 'contratos' ? contratoSelecionado?.id || null : null,
        regra: regraForm,
      })
      setModalRegra(false)
      setRegraForm(regraVazia)
      if (tab === 'tabelas' && tabelaSelecionada) await carregarTabelaDetalhe(tabelaSelecionada)
      await carregar()
      await clinicSuccess('Regra salva!', 'A regra ficará disponível ao motor durante sua vigência.')
    } catch (error) {
      notify.error(error.message || 'Falha ao salvar regra de cobrança.')
    } finally {
      setSalvando(false)
    }
  }

  const salvarContrato = async (event) => {
    event.preventDefault()
    setSalvando(true)
    try {
      const row = await salvarContratoPrecificacaoClinica({ tenantId: tenantAtual.id, contrato: contratoForm })
      setModalContrato(false)
      setContratoForm(contratoVazio)
      await carregar()
      setContratoSelecionado(row)
      setTab('contratos');setAbaContrato('resumo')
      await clinicSuccess('Contrato salvo!', 'Agora vincule as tabelas e os valores de referência negociados.')
    } catch (error) {
      notify.error(error.message || 'Falha ao salvar contrato.')
    } finally {
      setSalvando(false)
    }
  }

  const salvarVinculo = async (event) => {
    event.preventDefault()
    setSalvando(true)
    try {
      await vincularTabelaContratoClinica({
        tenantId: tenantAtual.id,
        contratoId: contratoSelecionado.id,
        vinculo: vinculoForm,
      })
      setModalVinculo(false)
      setVinculoForm(vinculoVazio)
      await carregar()
      await clinicSuccess('Tabela vinculada!', 'A prioridade e o escopo serão usados para resolver o preço.')
    } catch (error) {
      notify.error(error.message || 'Falha ao vincular tabela ao contrato.')
    } finally {
      setSalvando(false)
    }
  }

  const salvarReferencia = async (event) => {
    event.preventDefault()
    setSalvando(true)
    try {
      await salvarReferenciaContratoClinica({
        tenantId: tenantAtual.id,
        contratoId: contratoSelecionado.id,
        referencia: referenciaForm,
      })
      setModalReferencia(false)
      setReferenciaForm(referenciaVazia)
      await carregar()
      await clinicSuccess('Valor de referência salvo!', 'O componente está vigente para o cálculo contratual.')
    } catch (error) {
      notify.error(error.message || 'Falha ao salvar valor de referência.')
    } finally {
      setSalvando(false)
    }
  }

  const simular = async (event) => {
    event.preventDefault()
    setCalculando(true)
    setCalculo(null)
    try {
      const result = await calcularValorProcedimentoClinica({
        tenantId: tenantAtual.id,
        convenioId: simulador.convenioId,
        unidadeId: unidadeAtual?.id || null,
        dataHora: simulador.dataHora ? new Date(simulador.dataHora).toISOString() : new Date().toISOString(),
        tabelaTuss: simulador.tabelaTuss,
        codigoTuss: simulador.codigoTuss,
        quantidade: simulador.quantidade,
        contexto: {
          timezone: 'America/Sao_Paulo',
          urgencia: simulador.urgencia,
          bilateral: simulador.bilateral,
          feriado: simulador.feriado,
          via_acesso: simulador.viaAcesso || undefined,
          ordem_no_ato: simulador.ordemNoAto || undefined,
          incluir_anestesia: simulador.incluirAnestesia,
        },
      })
      setCalculo(result)
    } catch (error) {
      notify.error(error.message || 'Não foi possível calcular o procedimento.')
    } finally {
      setCalculando(false)
    }
  }

  if (loading) return <ClinicPage><ClinicLoading label="Carregando contratos e tabelas..." /></ClinicPage>

  return (
    <ClinicPage>
      <ClinicPageHeader
        title="Contratos e Tabelas"
        description="Motor de precificação ambulatorial por vigência, com AMB, CBHPM, tabelas próprias, referenciais licenciados, de-para TUSS e regras de cobrança auditáveis."
        icon={FileText}
        eyebrow="Clínica › Contratos e precificação"
      />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ClinicMetricCard label="Contratos ativos" value={contratos.filter((r)=>r.status==='ativo'&&r.vigencia_inicio<=hoje()&&(!r.vigencia_fim||r.vigencia_fim>=hoje())).length} hint="vigentes hoje · todas as unidades" icon={FileText} tone="emerald"/>
        <ClinicMetricCard label="Tabelas comerciais" value={tabelas.length} hint="edições cadastradas" icon={Table2} tone="sky"/>
        <ClinicMetricCard label="Itens de tabela" value={tabelas.reduce((sum,r)=>sum+Number(r.total_itens||0),0)} hint="todos os referenciais" icon={FileSpreadsheet} tone="violet"/>
        <ClinicMetricCard label="Condições documentais" value={contratos.reduce((sum,r)=>sum+regrasContrato(r).filter((v)=>v.ativo!==false).length,0)} hint="regras e diretrizes ativas" icon={ShieldCheck} tone="amber"/>
      </section>
      <section className="rounded-xl border border-slate-200 bg-white p-2">
        <ClinicTabs value={tab} onChange={setTab} items={[
          {value:'contratos',label:'Contratos',icon:FileText,count:contratos.length},
          {value:'tabelas',label:'Tabelas comerciais',icon:Table2,count:tabelas.length},
          {value:'referenciais',label:'Edições SIMPRO / Brasíndice',icon:RefreshCw},
          {value:'simulador',label:'Simulador',icon:Calculator}
        ]}/>
      </section>

      {tab === 'referenciais' && <ClinicPanel title="Edições e atualizações de MAT/MED" description="Mantenha as bases licenciadas por edição e vigência. Cadastre a nova edição, importe os valores e só então ative e vincule ao contrato." icon={RefreshCw}
        action={<div className="flex flex-wrap gap-2"><button type="button" className={clinicSecondaryButtonClass} onClick={()=>abrirEdicao('SIMPRO')}><Plus className="h-4 w-4"/>Nova edição SIMPRO</button><button type="button" className={clinicPrimaryButtonClass} onClick={()=>abrirEdicao('BRASINDICE')}><Plus className="h-4 w-4"/>Nova edição Brasíndice</button></div>}>
        <ClinicFormHint>Preserve as edições anteriores ativas para lançamentos históricos, limitando a vigência quando necessário. Os percentuais permanecem no vínculo do contrato. Nenhuma base é baixada automaticamente.</ClinicFormHint>
        <div className="mt-3 space-y-2">
          {tabelas.filter(row=>['SIMPRO','BRASINDICE'].includes(row.tipo)).map(row=><div key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
            <div><p className="text-sm font-semibold">{row.nome}</p><p className="text-xs text-slate-500">{row.tipo} · Edição {row.edicao || '—'} · {PERIODICIDADES[row.metadata?.periodicidade] || 'Periodicidade não informada'} · {dataBR(row.vigencia_inicio)} a {dataBR(row.vigencia_fim)} · {row.total_itens || 0} itens</p></div>
            <div className="flex flex-wrap items-center gap-2"><ClinicStatusBadge tone={row.status==='ativo'?'emerald':'slate'}>{row.status==='ativo'?'Ativa':'Em preparação'}</ClinicStatusBadge>
              <button type="button" className={clinicSecondaryButtonClass} onClick={()=>{selecionarTabela(row.id);setTab('tabelas')}}>Abrir valores</button><button type="button" className={clinicSecondaryButtonClass} disabled={salvando || !tabelas.some(t=>t.tipo===row.tipo&&t.vigencia_inicio<row.vigencia_inicio)} onClick={()=>abrirCopiarNegociacoes(row)}>Copiar negociações</button>
              {row.status!=='ativo' && <button type="button" className={clinicPrimaryButtonClass} disabled={salvando} onClick={()=>ativarEdicao(row)}>Ativar edição</button>}
              {row.status==='ativo' && <button type="button" className={clinicSecondaryButtonClass} disabled={salvando} onClick={()=>{setEdicaoEncerrar(row);setFimEdicao(row.vigencia_fim || '')}}>Encerrar vigência</button>}
            </div>
          </div>)}
          {!tabelas.some(row=>['SIMPRO','BRASINDICE'].includes(row.tipo)) && <p className="p-4 text-sm text-slate-500">Nenhuma edição cadastrada. Crie a primeira edição com a referência da licença.</p>}
        </div>
      </ClinicPanel>}

      {tab === 'tabelas' && (
        <div className="space-y-3">
          <ClinicPanel className="relative z-20 !overflow-visible" title="Tabelas comerciais" description="Escolha a edição para consultar e gerenciar seus itens e regras." icon={Table2} action={<button type="button" className={clinicPrimaryButtonClass} onClick={()=>{setTabelaForm({...tabelaVazia,vigenciaInicio:hoje()});setModalTabela(true)}}><Plus className="h-4 w-4"/>Nova tabela</button>}>
            <div className="grid gap-2 sm:grid-cols-[1fr_2fr]">
              <ClinicSearch value={buscaTabela} onChange={(e)=>setBuscaTabela(e.target.value)} placeholder="Buscar edição ou tabela..."/>
              <ClinicCombobox value={tabelaSelecionada?.id||''} onChange={selecionarTabela} options={tabelasFiltradas.map((r)=>({value:r.id,label:r.nome,description:r.tipo+' · '+(r.edicao||'Sem edição')+' · '+r.total_itens+' itens'}))} placeholder="Selecione uma tabela"/>
            </div>
          </ClinicPanel>
          {tabelaSelecionada ? <>
            <ClinicPanel title={tabelaSelecionada.nome} description={tabelaSelecionada.tipo+' · '+tabelaSelecionada.metodo_calculo+' · Vigência '+dataBR(tabelaSelecionada.vigencia_inicio)+' a '+(tabelaSelecionada.vigencia_fim?dataBR(tabelaSelecionada.vigencia_fim):'aberta')} icon={FileSpreadsheet} action={<ClinicStatusBadge tone={tabelaSelecionada.status==='ativo'?'emerald':'slate'}>{tabelaSelecionada.status}</ClinicStatusBadge>}>
              <ClinicTabs value={abaTabela} onChange={setAbaTabela} items={[{value:'itens',label:'Procedimentos',icon:Table2,count:itens.length},{value:'instrucoes',label:'Instruções documentais',icon:FileText,count:instrucoesVisiveis.length},{value:'financeiras',label:'Regras financeiras',icon:Settings2,count:regrasTabela.length},{value:'documentos',label:'Referências',icon:FolderOpen}]}/>
            </ClinicPanel>
            {abaTabela==='itens' && (<ClinicPanel title="Itens e de-para TUSS" description="Inclui procedimentos, cirurgias, SADT, terapias, taxas, materiais, medicamentos e demais itens faturáveis." icon={Link2}>
                <div className="mb-3 flex flex-wrap items-center gap-2"><div className="min-w-[200px] flex-1"><ClinicSearch value={buscaItens} onChange={(e)=>setBuscaItens(e.target.value)} placeholder="Buscar código, descrição ou categoria..."/></div><button type="button" className={clinicSecondaryButtonClass} onClick={()=>{setItemForm({...itemVazio,vigenciaInicio:tabelaSelecionada.vigencia_inicio||hoje()});setModalItem(true)}}><Plus className="h-4 w-4"/>Novo item</button><button type="button" className={clinicSecondaryButtonClass} disabled={!permiteVinculoValorDireto(tabelaSelecionada)} title={permiteVinculoValorDireto(tabelaSelecionada) ? undefined : "Disponível para tabelas de valor direto ou referencial"} onClick={()=>setModalCatalogo(true)}><Link2 className="h-4 w-4"/>Vincular itens cadastrados</button></div>
                <ClinicDataTable
                  data={itensFiltrados} loading={detalheLoading}
                  emptyTitle="Sem itens"
                  emptyDescription="Cadastre os itens desta edição e seus códigos TUSS correspondentes."
                  emptyIcon={Link2}
                  minWidth={tabelaSelecionada.metodo_calculo === 'valor_direto' ? "680px" : "980px"}
                  pageSize={15}
                  initialSort={{ key:'codigo_origem', direction:'asc' }}
                  columns={[
                    { key:'codigo_origem', header:'Origem', className:'text-xs font-bold text-slate-900' },
                    { key:'descricao', header:'Descrição', className:'text-xs text-slate-600' },
                    { key:'categoria', header:'Categoria', cell:(item)=><ClinicStatusBadge tone="sky">{item.categoria}</ClinicStatusBadge> },
                    { key:'tuss', header:'TUSS', sortValue:(item)=>item.deparas_tuss?.[0]?.codigo_tuss || '', className:'text-xs text-slate-600', cell:(item)=>{const depara=item.deparas_tuss?.[0];return depara?`${String(depara.tabela_tuss).padStart(2, '0')} · ${depara.codigo_tuss}`:'—'} },
                    ...(tabelaSelecionada.metodo_calculo === 'valor_direto' ? [] : [{ key:'componentes_amb', header:'CH/SADT/Filme', sortValue:(item)=>Number(item.quantidade_hm||item.quantidade_ch||0)+Number(item.quantidade_sadt||0)+Number(item.quantidade_filme_m2||item.quantidade_filme||0), className:'text-xs text-slate-600', cell:(item)=>`${Number(item.quantidade_hm || item.quantidade_ch || 0)} HM / ${Number(item.quantidade_sadt || 0)} SADT / ${Number(item.quantidade_filme_m2 || item.quantidade_filme || 0)} m²` },
                    { key:'porte_uco', header:'Porte/UCO', sortValue:(item)=>item.porte || Number(item.quantidade_uco || 0), className:'text-xs text-slate-600', cell:(item)=>`${item.porte || '—'} / ${Number(item.quantidade_uco || 0)}` },
                    ]),
                    { key:'unidade_cobranca', header:'Unidade de cobrança', className:'text-xs text-slate-600', cell:(item)=>rotuloUnidadeClinica(item.unidade_cobranca)||'—' },
                    { key:'valor_base', header:'Valor', className:'text-xs font-semibold text-slate-800', cell:(item)=>item.valor_base==null?'—':money(item.valor_base) },
                  ]}
                />
              </ClinicPanel>)}
            {abaTabela==='instrucoes' && (<ClinicPanel title="Instruções documentais da tabela" description="Regras e orientações extraídas do documento oficial da edição, com vigência, página e nível de automação." icon={FileText}>
                {detalheLoading ? <ClinicLoading label="Carregando instruções..."/> : instrucoesVisiveis.length ? (
                  <div className="space-y-3"><ClinicSearch value={buscaInstrucao} onChange={(e)=>setBuscaInstrucao(e.target.value)} placeholder="Buscar instrução, cláusula ou página..."/>
                  <ClinicDataTable
                    data={instrucoesFiltradas}
                    emptyTitle="Sem instruções documentais"
                    emptyDescription="Nenhum documento de instruções foi associado a esta edição."
                    emptyIcon={FileText}
                    minWidth="760px"
                    pageSize={10}
                    initialSort={{ key:'ordem', direction:'asc' }}
                    columns={[
                      { key:'secao', header:'Seção', className:'text-xs font-semibold text-slate-800' },
                      { key:'titulo', header:'Instrução', className:'text-xs font-bold text-slate-900' },
                      { key:'resumo', header:'Aplicação', className:'text-xs text-slate-600', cell:(item)=><div className="max-w-xl whitespace-normal break-words leading-relaxed">{item.resumo}{item.metadata?.clausula && <p className="mt-1 text-[10px] text-slate-500">Cláusula: {item.metadata.clausula}</p>}{item.metadata?.nota_automacao && <p className="mt-1 text-[10px] text-slate-500">{item.metadata.nota_automacao}</p>}</div> },
                      { key:'aplicabilidade', header:'Automação', cell:(item)=><ClinicStatusBadge tone={item.aplicabilidade === 'automatica' ? 'emerald' : item.aplicabilidade === 'assistida' ? 'amber' : item.aplicabilidade === 'fora_escopo_clinica' ? 'slate' : 'sky'}>{item.aplicabilidade.replaceAll('_',' ')}</ClinicStatusBadge> },
                      { key:'pagina_referencia', header:'Página', className:'text-xs text-slate-500', cell:(item)=>item.pagina_referencia || '—' },
                      { key:'documento_referencia', header:'Documento', className:'text-xs text-slate-500' },
                    ]}
                  />
                  </div>
                ) : <ClinicEmptyState title="Sem instruções documentais" description="Associe as instruções da edição para manter as regras auditáveis." icon={FileText} />}
              </ClinicPanel>)}
            {abaTabela==='financeiras' && (<ClinicPanel title="Regras da própria tabela" description="Regras extraídas do documento da edição e regras manuais complementares. São aplicadas antes das exceções do contrato." icon={Settings2} action={<button type="button" className={clinicSecondaryButtonClass} onClick={()=>{setRegraForm({...regraVazia,origem:'documento_tabela',vigenciaInicio:tabelaSelecionada.vigencia_inicio||hoje()});setModalRegra(true)}}><Plus className="h-4 w-4"/>Regra financeira</button>}>
                {regrasTabela.length ? (
                  <div className="space-y-2">
                    {regrasTabela.map((regra) => (
                      <div key={regra.id} className="rounded-xl border border-slate-200 p-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div><p className="text-xs font-bold text-slate-900">{regra.nome}</p><p className="mt-1 text-[10px] text-slate-500">{regra.descricao || 'Sem descrição'} · prioridade {regra.prioridade}</p></div>
                          <div className="flex gap-2"><ClinicStatusBadge tone={regra.origem === 'documento_tabela' ? 'emerald' : 'amber'}>{regra.origem}</ClinicStatusBadge><ClinicStatusBadge tone="sky">{regra.tipo_regra}</ClinicStatusBadge></div>
                        </div>
                        <p className="mt-2 text-[10px] text-slate-500">Componentes: {(regra.aplica_componentes || []).join(', ')} · Condições: {JSON.stringify(regra.condicoes || {})}</p>
                        {(regra.documento_referencia || regra.pagina_referencia) && <p className="mt-1 text-[10px] text-slate-400">Fonte: {regra.documento_referencia || 'documento'}{regra.pagina_referencia ? ` · pág. ${regra.pagina_referencia}` : ''}</p>}
                      </div>
                    ))}
                  </div>
                ) : <ClinicEmptyState title="Sem regras cadastradas" description="Cadastre as regras constantes no documento da tabela e, quando necessário, regras manuais." icon={Settings2} />}
              </ClinicPanel>)}
            {abaTabela==='documentos' && <ClinicPanel title="Referências da tabela" description="Documentos informados no cadastro; não representa anexos físicos." icon={FolderOpen}><p className="text-sm break-words">{tabelaSelecionada.documento_referencia||'Nenhum documento referenciado.'}</p>{tabelaSelecionada.licenca_referencia&&<p className="mt-2 text-xs text-slate-500">Licença: {tabelaSelecionada.licenca_referencia}</p>}</ClinicPanel>}
          </> : <ClinicPanel><ClinicEmptyState title="Selecione uma tabela" description="Escolha a edição no seletor acima." icon={Table2}/></ClinicPanel>}
        </div>
      )}

      {tab === 'contratos' && (
        <div className="space-y-3">
          <ClinicPanel className="relative z-20 !overflow-visible" title="Contratos por convênio" description="Selecione a operadora e o contrato da unidade para consultar suas condições." icon={FileText} action={<button type="button" className={clinicPrimaryButtonClass} onClick={()=>{setContratoForm({...contratoVazio,vigenciaInicio:hoje()});setModalContrato(true)}}><Plus className="h-4 w-4"/>Novo contrato</button>}>
            <div className="grid gap-2 lg:grid-cols-[1fr_200px_2fr]">
              <ClinicSearch value={buscaContrato} onChange={(e)=>setBuscaContrato(e.target.value)} placeholder="Buscar contrato ou convênio..."/>
              <select aria-label="Filtrar unidade" className={clinicFieldClass} value={filtroUnidade} onChange={(e)=>setFiltroUnidade(e.target.value)}><option value="todas">Todas as unidades</option><option value="geral">Contratos gerais</option>{unidades.map((u)=><option key={u.id} value={u.id}>{u.nome}</option>)}</select>
              <ClinicCombobox value={contratoSelecionado?.id||''} onChange={selecionarContrato} options={contratosFiltrados.map((r)=>({value:r.id,label:r.nome,description:(r.unidades?.nome||'Todas as unidades')+' · '+r.status}))} placeholder="Selecione um contrato"/>
            </div>
          </ClinicPanel>
          {contratoSelecionado ? <>
            <ClinicPanel title={contratoSelecionado.nome} description={(contratoSelecionado.convenios?.nome||'Convênio')+' · '+(contratoSelecionado.unidades?.nome||'Todas as unidades')+' · '+dataBR(contratoSelecionado.vigencia_inicio)+' a '+(contratoSelecionado.vigencia_fim?dataBR(contratoSelecionado.vigencia_fim):'aberta')} icon={FileText} action={<ClinicStatusBadge tone={contratoSelecionado.status==='ativo'?'emerald':'slate'}>{contratoSelecionado.status}</ClinicStatusBadge>}>
              <ClinicTabs value={abaContrato} onChange={setAbaContrato} items={[{value:'resumo',label:'Resumo',icon:LayoutDashboard},{value:'procedimentos',label:'Procedimentos',icon:Table2},{value:'cbo',label:'Cobrança CBO',icon:Stethoscope},{value:'regras',label:'Regras e exceções',icon:ShieldCheck,count:documentais.length},{value:'prazos',label:'Prazos',icon:CalendarDays},{value:'documentos',label:'Documentos',icon:FolderOpen},{value:'historico',label:'Histórico',icon:History}]}/>
            </ClinicPanel>
            {abaContrato==='resumo' && <ClinicPanel title="Resumo contratual" description="Indicadores do contrato selecionado." icon={LayoutDashboard}>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <ClinicMetricCard label="Tabelas vinculadas" value={contratoSelecionado.clinica_contrato_tabelas_precificacao?.length||0} icon={Table2} tone="sky"/>
                <ClinicMetricCard label="Regras operacionais" value={documentais.filter((r)=>r.tipo==='operacional'&&r.ativo!==false).length} icon={FileText} tone="emerald"/>
                <ClinicMetricCard label="Exceções documentais" value={documentais.filter((r)=>r.tipo==='excecao'&&r.ativo!==false).length} icon={ShieldCheck} tone="amber"/>
                <ClinicMetricCard label="Diretrizes" value={documentais.filter((r)=>r.tipo==='diretriz'&&r.ativo!==false).length} icon={Stethoscope} tone="violet"/>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className={clinicSecondaryButtonClass} onClick={()=>setAbaContrato('procedimentos')}>Consultar tabelas e procedimentos</button>
                <button type="button" className={clinicSecondaryButtonClass} onClick={()=>setAbaContrato('regras')}>Consultar regras</button>
                <button type="button" className={clinicSecondaryButtonClass} onClick={()=>{setSimulador({...simulador,convenioId:contratoSelecionado.convenio_id});setCalculo(null);setTab('simulador')}}>Abrir simulador</button>
              </div>
            </ClinicPanel>}
            {abaContrato==='procedimentos' && <div className="space-y-3"><ClinicPanel title="Tabelas do contrato" description="Defina prioridade, categoria e ajuste negociado." icon={Table2} action={<button type="button" className={clinicSecondaryButtonClass} onClick={()=>{setVinculoForm({...vinculoVazio,vigenciaInicio:contratoSelecionado.vigencia_inicio||hoje()});setModalVinculo(true)}}><Link2 className="h-4 w-4"/>Vincular tabela</button>}>
                <div className="space-y-2">
                  {(contratoSelecionado.clinica_contrato_tabelas_precificacao || []).map((v) => (
                    <div key={v.id} className="rounded-xl border border-slate-200 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div><p className="text-xs font-bold text-slate-900">{v.clinica_tabelas_precificacao?.nome || 'Tabela'}</p><p className="mt-1 text-[10px] text-slate-500">{v.clinica_tabelas_precificacao?.tipo} · {v.escopo_categoria} · prioridade {v.prioridade} · {dataBR(v.vigencia_inicio)} a {dataBR(v.vigencia_fim)}</p></div>
                        <div className="flex flex-wrap items-center gap-2"><button type="button" className={clinicSecondaryButtonClass} onClick={()=>{selecionarTabela(v.tabela_id);setTab('tabelas')}}>Abrir procedimentos</button><ClinicStatusBadge tone={Number(v.ajuste_percentual || 0) === 0 ? 'slate' : 'amber'}>{Number((100+Number(v.ajuste_percentual || 0)).toFixed(4))}% da base</ClinicStatusBadge><button type="button" className={clinicSecondaryButtonClass} onClick={()=>{const ref=tabelaReferencialCatalogo(v.clinica_tabelas_precificacao);setVinculoForm({id:v.id,tabelaId:v.tabela_id,escopoCategoria:v.escopo_categoria,prioridade:String(v.prioridade),modoPercentual:ref?'percentual_base':'ajuste',ajustePercentual:String(ref?Number((100+Number(v.ajuste_percentual || 0)).toFixed(4)):v.ajuste_percentual||0),vigenciaInicio:v.vigencia_inicio,vigenciaFim:v.vigencia_fim||''});setModalVinculo(true)}}>Editar condição</button></div>
                      </div>
                    </div>
                  ))}
                  {!contratoSelecionado.clinica_contrato_tabelas_precificacao?.length && <p className="text-xs text-slate-500">Nenhuma tabela vinculada.</p>}
                </div>
              </ClinicPanel><ClinicPanel title="Valores de referência" description="CH, SADT, filme, UCO e portes negociados por vigência." icon={Calculator} action={<button type="button" className={clinicSecondaryButtonClass} onClick={()=>{setReferenciaForm({...referenciaVazia,vigenciaInicio:contratoSelecionado.vigencia_inicio||hoje()});setModalReferencia(true)}}><Plus className="h-4 w-4"/>CH/UCO/Porte</button>}>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {(contratoSelecionado.clinica_contrato_referencias_precificacao || []).map((r) => (
                    <div key={r.id} className="rounded-xl border border-slate-200 p-3">
                      <p className="text-[10px] uppercase text-slate-400">{r.componente}{r.codigo ? ` · ${r.codigo}` : ''}</p>
                      <p className="mt-1 text-base font-extrabold text-slate-900">{money(r.valor)}</p>
                      <p className="mt-1 text-[10px] text-slate-500">{r.vigencia_inicio} a {r.vigencia_fim || 'aberta'}</p>
                    </div>
                  ))}
                  {!contratoSelecionado.clinica_contrato_referencias_precificacao?.length && <p className="text-xs text-slate-500">Nenhum valor de referência cadastrado.</p>}
                </div>
              </ClinicPanel></div>}
            {abaContrato==='cbo' && <CobrancaContrato key={tenantAtual.id+':'+contratoSelecionado.id} tenantId={tenantAtual.id} contrato={contratoSelecionado} unidades={unidades}/>}
            {abaContrato==='regras' && <div className="space-y-3">
              <ClinicPanel title="Regras e exceções contratuais" description="Condições documentais, separadas da precificação. Ativar ou inativar altera somente a consulta documental, não a autorização, agenda, cobrança ou parametrização de recursos." icon={ShieldCheck} action={<button type="button" className={clinicPrimaryButtonClass} onClick={()=>abrirDocumental()}><Plus className="h-4 w-4"/>Nova regra documental</button>}>
                <div className="mb-3 grid gap-2 sm:grid-cols-[1fr_180px_150px]"><ClinicSearch value={buscaRegra} onChange={(e)=>setBuscaRegra(e.target.value)} placeholder="Buscar regra, cláusula ou página..."/><select className={clinicFieldClass} value={tipoRegraDoc} onChange={(e)=>setTipoRegraDoc(e.target.value)}><option value="todos">Todas as categorias</option>{Object.entries(regraTipos).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select><select className={clinicFieldClass} value={statusRegraDoc} onChange={(e)=>setStatusRegraDoc(e.target.value)}><option value="todas">Todos os status</option><option value="ativas">Ativas</option><option value="inativas">Inativas</option></select></div>
                <ClinicDataTable data={documentaisFiltradas.map((r,i)=>({...r,id:r.codigo||String(i)}))} minWidth="760px" pageSize={10} emptyTitle="Nenhuma condição encontrada" columns={[
                  {key:'regra',header:'Regra e condição',cell:(r)=><div className="max-w-2xl whitespace-normal break-words"><p className="font-semibold text-slate-900">{r.titulo||String(r.codigo).replaceAll('_',' ')}</p><p className="mt-1 text-xs leading-relaxed text-slate-600">{r.regra}</p></div>},
                  {key:'tipo',header:'Categoria',cell:(r)=>regraTipos[r.tipo]||r.tipo},
                  {key:'clausula',header:'Referência',cell:(r)=><div className="text-xs">{r.clausula||'—'}<p className="text-slate-500">{r.pagina?'Pág. '+r.pagina:''}</p></div>},
                  {key:'ativo',header:'Status documental',cell:(r)=><ClinicStatusBadge tone={r.ativo===false?'slate':'emerald'}>{r.ativo===false?'Inativa':'Ativa'}</ClinicStatusBadge>},
                  {key:'aplicacao',header:'Aplicação',cell:(r)=>r.codigo==='GLOSA'&&contratoSelecionado.metadata?.segundo_recurso_canal?'Segundo recurso parametrizado':r.auditoria_anexo?'Checklist de anexos':'Informativa'},
                  {key:'acoes',header:'Ações',sortable:false,cell:(r)=><button type="button" className={clinicSecondaryButtonClass} onClick={()=>abrirDocumental(r)}><Pencil className="h-3.5 w-3.5"/>Editar</button>}
                ]}/>
              </ClinicPanel>
              <ClinicPanel title="Exceções de precificação" description="Regras financeiras aplicadas pelo motor de cálculo. Não confundir com condições documentais." icon={Settings2} action={<button type="button" className={clinicSecondaryButtonClass} onClick={()=>{setRegraForm({...regraVazia,origem:'contratual',vigenciaInicio:contratoSelecionado.vigencia_inicio||hoje()});setModalRegra(true)}}><Plus className="h-4 w-4"/>Exceção financeira</button>}>
                {(contratoSelecionado.clinica_regras_precificacao || []).length ? (
                  <div className="space-y-2">{contratoSelecionado.clinica_regras_precificacao.map((r) => <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3"><div><p className="text-sm font-semibold text-slate-800">{r.nome}</p><p className="text-xs text-slate-500">{String(r.tipo_regra || '').replaceAll('_',' ')} · {r.origem}</p></div><ClinicStatusBadge tone={r.ativo ? 'emerald' : 'slate'}>{r.ativo ? 'Ativa' : 'Inativa'}</ClinicStatusBadge></div>)}</div>
                ) : <p className="text-sm text-slate-500">Nenhuma exceção financeira cadastrada.</p>}
              </ClinicPanel>
            </div>}
            {abaContrato==='prazos' && <PrazosContrato key={contratoSelecionado.id} contrato={contratoSelecionado}/>}
            {abaContrato==='documentos' && <ClinicPanel title="Documentos e condições comerciais" description="Referências cadastradas; os arquivos não estão necessariamente anexados." icon={FolderOpen}><p className="text-sm font-semibold break-words">{contratoSelecionado.metadata?.documento_referencia||'Nenhum arquivo referenciado.'}</p>{contratoSelecionado.observacoes&&<details className="mt-4 rounded-xl border border-slate-200 p-3"><summary className="cursor-pointer text-sm font-semibold">Observações originais do cadastro</summary><p className="mt-2 whitespace-pre-wrap break-words text-xs leading-relaxed">{contratoSelecionado.observacoes}</p></details>}</ClinicPanel>}
            {abaContrato==='historico' && <ClinicPanel title="Datas do cadastro" description="Registro de criação e última atualização. Não é um histórico completo de auditoria." icon={History}><div className="grid gap-3 sm:grid-cols-3">{[['Criação',contratoSelecionado.created_at],['Última atualização',contratoSelecionado.updated_at],['Revisão documental',contratoSelecionado.metadata?.revisao_regras_em]].map(([label,value])=><div key={label} className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 font-semibold">{dataBR(value)}</p></div>)}</div></ClinicPanel>}
          </> : <ClinicPanel><ClinicEmptyState title="Selecione um contrato" description="Escolha um contrato no seletor acima." icon={FileText}/></ClinicPanel>}
        </div>
      )}

      {tab === 'simulador' && (
        <div className="grid gap-4 xl:grid-cols-[430px_minmax(0,1fr)]">
          <ClinicPanel title="Simular cálculo" description="Executa exatamente o mesmo motor que será usado no faturamento." icon={Calculator}>
            <form onSubmit={simular} className="space-y-4">
              <ClinicFormField label="Convênio" required>
                <ClinicCombobox
                  value={simulador.convenioId}
                  onChange={(value) => setSimulador((current) => ({ ...current, convenioId: value }))}
                  options={convenios.map((item) => ({ value: item.id, label: item.nome, description: item.registro_ans }))}
                  placeholder="Selecione o convênio"
                  required
                />
              </ClinicFormField>
              <ClinicFormGrid>
                <ClinicFormField label="Tabela TUSS">
                  <input className={clinicFieldClass} value={simulador.tabelaTuss} onChange={(e) => setSimulador({ ...simulador, tabelaTuss: e.target.value })} placeholder="22" />
                </ClinicFormField>
                <ClinicFormField label="Código TUSS" required>
                  <input required className={clinicFieldClass} value={simulador.codigoTuss} onChange={(e) => setSimulador({ ...simulador, codigoTuss: e.target.value })} placeholder="Código do procedimento" />
                </ClinicFormField>
                <ClinicFormField label="Quantidade" required>
                  <input type="number" min="0.0001" step="0.0001" required inputMode="decimal" className={clinicFieldClass} value={simulador.quantidade} onChange={(e) => setSimulador({ ...simulador, quantidade: e.target.value })} placeholder="1" />
                </ClinicFormField>
                <ClinicFormField label="Data e hora" required>
                  <input type="datetime-local" required className={clinicFieldClass} value={simulador.dataHora} onChange={(e) => setSimulador({ ...simulador, dataHora: e.target.value })} />
                </ClinicFormField>
                <ClinicFormField label="Via de acesso">
                  <input className={clinicFieldClass} value={simulador.viaAcesso} onChange={(e) => setSimulador({ ...simulador, viaAcesso: e.target.value })} placeholder="Quando aplicável" />
                </ClinicFormField>
                <ClinicFormField label="Ordem no mesmo ato">
                  <input type="number" min="1" className={clinicFieldClass} value={simulador.ordemNoAto} onChange={(e) => setSimulador({ ...simulador, ordemNoAto: e.target.value })} placeholder="1" />
                </ClinicFormField>
              </ClinicFormGrid>
              <div>
                <p className="mb-2 text-[11px] font-bold text-slate-700">Condições do cálculo</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {[
                    ['urgencia','Urgência'],
                    ['bilateral','Bilateral'],
                    ['feriado','Feriado'],
                    ['incluirAnestesia','Anestesia'],
                  ].map(([key,label]) => (
                    <label key={key} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:border-blue-200 hover:bg-blue-50">
                      <input type="checkbox" checked={Boolean(simulador[key])} onChange={(e) => setSimulador({ ...simulador, [key]: e.target.checked })} />
                      {label}
                    </label>
                  ))}
                </div>
              </div>
              <button disabled={calculando} className={clinicPrimaryButtonClass + ' w-full'} type="submit">
                {calculando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Calculator className="h-4 w-4" />}
                Calcular
              </button>
            </form>
          </ClinicPanel>

          <ClinicPanel title="Memória de cálculo" description="Mostra tabela, contrato, componentes e regras que produziram o valor." icon={ShieldCheck}>
            {calculo ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Valor total</p>
                  <p className="mt-2 text-3xl font-extrabold text-slate-950">{money(calculo.valor_total)}</p>
                  <p className="mt-1 text-xs text-slate-600">{calculo.quantidade} × {money(calculo.valor_unitario)}</p>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 p-4">
                    <p className="text-[10px] uppercase text-slate-400">Contrato</p>
                    <p className="mt-1 text-sm font-bold text-slate-900">{calculo.contrato?.nome}</p>
                    <p className="mt-1 text-xs text-slate-500">{calculo.contrato?.vigencia_inicio} a {calculo.contrato?.vigencia_fim || 'aberta'}</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-4">
                    <p className="text-[10px] uppercase text-slate-400">Tabela</p>
                    <p className="mt-1 text-sm font-bold text-slate-900">{calculo.tabela?.nome}</p>
                    <p className="mt-1 text-xs text-slate-500">{calculo.tabela?.tipo} · {calculo.tabela?.metodo_calculo}</p>
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {Object.entries(calculo.componentes_unitarios || {}).map(([key,value]) => (
                    <div key={key} className="rounded-xl bg-slate-50 p-3">
                      <p className="text-[10px] uppercase text-slate-400">{key}</p>
                      <p className="mt-1 text-sm font-bold text-slate-900">{money(value)}</p>
                    </div>
                  ))}
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900">Regras aplicadas</p>
                  <div className="mt-2 space-y-2">
                    {(calculo.regras_aplicadas || []).map((r) => (
                      <div key={r.id} className="rounded-xl border border-blue-100 bg-blue-50/50 p-3">
                        <div className="flex flex-wrap gap-2"><ClinicStatusBadge tone="sky">{r.tipo}</ClinicStatusBadge><ClinicStatusBadge tone={r.origem === 'documento_tabela' ? 'emerald' : 'amber'}>{r.origem}</ClinicStatusBadge></div>
                        <p className="mt-2 text-xs font-bold text-slate-900">{r.nome}</p>
                        <p className="mt-1 text-[10px] text-slate-500">Componentes: {(r.componentes || []).join(', ')}</p>
                      </div>
                    ))}
                    {!calculo.regras_aplicadas?.length && <p className="text-xs text-slate-500">Nenhuma regra adicional foi aplicada.</p>}
                  </div>
                </div>
              </div>
            ) : <ClinicEmptyState title="Faça uma simulação" description="O resultado mostrará a memória completa do cálculo." icon={Calculator} />}
          </ClinicPanel>
        </div>
      )}

      <ClinicModal open={modalDocumental} onOpenChange={(open)=>{if(!salvando)setModalDocumental(open)}} title={documentalContexto?.codigo?'Editar condição documental':'Nova condição documental'} description="Condição documental e checklist consultivo da auditoria; não altera valores ou bloqueia faturamento." size="lg">
        <form onSubmit={salvarDocumental} className="space-y-3">
          <ClinicFormGrid>
            <ClinicFormField label="Título" required className="md:col-span-2"><input required className={clinicFieldClass} value={formDocumental.titulo} onChange={(e)=>setFormDocumental({...formDocumental,titulo:e.target.value})}/></ClinicFormField>
            <ClinicFormField label="Categoria"><select className={clinicFieldClass} value={formDocumental.tipo} onChange={(e)=>setFormDocumental({...formDocumental,tipo:e.target.value})}>{Object.entries(regraTipos).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></ClinicFormField>
            <ClinicFormField label="Status documental"><select className={clinicFieldClass} value={formDocumental.ativo!==false?'ativa':'inativa'} onChange={(e)=>setFormDocumental({...formDocumental,ativo:e.target.value==='ativa'})}><option value="ativa">Ativa</option><option value="inativa">Inativa</option></select></ClinicFormField>
            <ClinicFormField label="Cláusula"><input className={clinicFieldClass} value={formDocumental.clausula||''} onChange={(e)=>setFormDocumental({...formDocumental,clausula:e.target.value})}/></ClinicFormField>
            <ClinicFormField label="Página"><input className={clinicFieldClass} value={formDocumental.pagina||''} onChange={(e)=>setFormDocumental({...formDocumental,pagina:e.target.value})}/></ClinicFormField>
            <ClinicFormField label="Conferência de anexos" className="md:col-span-2">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={formDocumental.auditoria_anexo!=null} onChange={e=>setFormDocumental({...formDocumental,auditoria_anexo:e.target.checked?{categoria:'documento',escopo:'atendimento',tipo_guia:'todas',quantidade_minima:1}:null})}/> Exigir presença de anexo na auditoria pré-faturamento</label>
              <p className="text-xs text-slate-500">Consulta de apoio, sem bloquear a liberação ou confirmar a validade do documento.</p>
            </ClinicFormField>
            {formDocumental.auditoria_anexo&&<>
              <ClinicFormField label="Categoria do anexo"><select required className={clinicFieldClass} value={formDocumental.auditoria_anexo.categoria} onChange={e=>setFormDocumental({...formDocumental,auditoria_anexo:{...formDocumental.auditoria_anexo,categoria:e.target.value}})}>{Object.entries(CATEGORIAS_ANEXOS_AUDITORIA).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></ClinicFormField>
              <ClinicFormField label="Origem dos anexos"><select required className={clinicFieldClass} value={formDocumental.auditoria_anexo.escopo} onChange={e=>setFormDocumental({...formDocumental,auditoria_anexo:{...formDocumental.auditoria_anexo,escopo:e.target.value}})}>{Object.entries(ESCOPOS_ANEXOS_AUDITORIA).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></ClinicFormField>
              <ClinicFormField label="Tipo de guia"><select required className={clinicFieldClass} value={formDocumental.auditoria_anexo.tipo_guia} onChange={e=>setFormDocumental({...formDocumental,auditoria_anexo:{...formDocumental.auditoria_anexo,tipo_guia:e.target.value}})}>{Object.entries(TIPOS_GUIA_ANEXOS_AUDITORIA).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></ClinicFormField>
              <ClinicFormField label="Quantidade mínima"><input type="number" min="1" max="100" step="1" required className={clinicFieldClass} value={formDocumental.auditoria_anexo.quantidade_minima} onChange={e=>setFormDocumental({...formDocumental,auditoria_anexo:{...formDocumental.auditoria_anexo,quantidade_minima:e.target.value}})}/></ClinicFormField>
            </>}
            <ClinicFormField label="Condição" required className="md:col-span-2"><textarea required rows={6} className={clinicFieldClass} value={formDocumental.regra} onChange={(e)=>setFormDocumental({...formDocumental,regra:e.target.value})}/></ClinicFormField>
          </ClinicFormGrid>
          <button type="submit" disabled={salvando} className={clinicPrimaryButtonClass+' w-full'}>{salvando?'Salvando...':'Salvar condição documental'}</button>
        </form>
      </ClinicModal>

      <ClinicModal open={modalTabela} onOpenChange={setModalTabela} title="Nova tabela comercial" description="Cadastre a edição e a vigência da tabela." size="lg">
        <form onSubmit={salvarTabela} className="space-y-4">
          <ClinicFormHint>
            Cadastre a edição e vigência exatamente como consta na fonte contratual ou licenciada. Isso evita usar valores fora do período correto.
          </ClinicFormHint>
          <ClinicFormSection title="Tabela de referência" description="Identificação, edição, vigência e origem da tabela." icon={Table2} tone="blue">
            <ClinicFormGrid>
              <ClinicFormField label="Nome da tabela" required className="md:col-span-2">
                <input required autoFocus className={clinicFieldClass} value={tabelaForm.nome} onChange={(e) => setTabelaForm({ ...tabelaForm, nome: e.target.value })} placeholder="Ex.: AMB 92 - edição 2026" />
              </ClinicFormField>
              <ClinicFormField label="Tipo">
                <select className={clinicFieldClass} value={tabelaForm.tipo} onChange={(e) => {
                  const tipo = e.target.value
                  setTabelaForm({ ...tabelaForm, tipo, metodoCalculo: METODO_POR_TIPO_TABELA[tipo], ...(['SIMPRO','BRASINDICE'].includes(tipo) ? { fonte: 'licenciada', status:'inativo', periodicidade: tabelaForm.periodicidade || 'mensal' } : { status:'ativo', periodicidade:'' }) })
                }}>{TIPOS_TABELA.map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select>
              </ClinicFormField>
              <ClinicFormField label="Edição / ano" required={tabelaReferencialCatalogo({ tipo: tabelaForm.tipo })}>
                <input required={tabelaReferencialCatalogo({ tipo: tabelaForm.tipo })} className={clinicFieldClass} value={tabelaForm.edicao} onChange={(e) => setTabelaForm({ ...tabelaForm, edicao: e.target.value })} placeholder="Ex.: 2026" />
              </ClinicFormField>
              {tabelaReferencialCatalogo({ tipo: tabelaForm.tipo }) && <ClinicFormField label="Periodicidade das atualizações"><select className={clinicFieldClass} value={tabelaForm.periodicidade || 'mensal'} onChange={e=>setTabelaForm({...tabelaForm,periodicidade:e.target.value})}>{Object.entries(PERIODICIDADES).map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></ClinicFormField>}
              <ClinicFormField label="Vigência inicial" required>
                <input type="date" required className={clinicFieldClass} value={tabelaForm.vigenciaInicio} onChange={(e) => setTabelaForm({ ...tabelaForm, vigenciaInicio: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Vigência final">
                <input type="date" className={clinicFieldClass} value={tabelaForm.vigenciaFim} onChange={(e) => setTabelaForm({ ...tabelaForm, vigenciaFim: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Fonte">
                <select className={clinicFieldClass} value={tabelaForm.fonte} onChange={(e) => setTabelaForm({ ...tabelaForm, fonte: e.target.value })}>
                  <option value="documento_tabela">Documento da tabela</option><option value="licenciada">Base licenciada</option><option value="manual">Manual</option><option value="importacao">Importação</option>
                </select>
              </ClinicFormField>
              <ClinicFormField label="Documento / referência">
                <input className={clinicFieldClass} value={tabelaForm.documentoReferencia} onChange={(e) => setTabelaForm({ ...tabelaForm, documentoReferencia: e.target.value })} placeholder="Documento, edição ou contrato de origem" />
              </ClinicFormField>
              <ClinicFormField label="Referência de licença" hint="Preencha para bases licenciadas, como SIMPRO ou BRASÍNDICE." className="md:col-span-2">
                <input required={tabelaReferencialCatalogo({ tipo: tabelaForm.tipo })} className={clinicFieldClass} value={tabelaForm.licencaReferencia} onChange={(e) => setTabelaForm({ ...tabelaForm, licencaReferencia: e.target.value })} placeholder="Licença, fornecedor ou referência" />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
          <button disabled={salvando} className={clinicPrimaryButtonClass + ' w-full'} type="submit">{salvando && <Loader2 className="h-4 w-4 animate-spin" />}Salvar tabela</button>
        </form>
      </ClinicModal>

      <ClinicModal open={Boolean(copiarEdicao)} onOpenChange={open=>{if(!open&&!salvando)setCopiarEdicao(null)}} title="Copiar negociações da edição anterior" description={copiarEdicao?.nome} size="lg">
        <form onSubmit={copiarNegociacoes} className="space-y-3">
          <ClinicFormHint>Selecione os contratos e categorias que devem continuar com o percentual e a prioridade da edição anterior. Os vínculos antigos serão preservados; a nova edição só entra no cálculo conforme sua vigência e status ativo.</ClinicFormHint>
          <ClinicFormField label="Edição de origem"><select className={clinicFieldClass} disabled={salvando} value={origemNegociacao} onChange={e=>{setOrigemNegociacao(e.target.value);setSelecionadosNegociacao([]);setResultadoNegociacao(null)}}><option value="">Selecione</option>{origensNegociacao.map(t=><option key={t.id} value={t.id}>{t.nome} · {dataBR(t.vigencia_inicio)}</option>)}</select></ClinicFormField>
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" disabled={salvando||!negociacoesOrigem.length} checked={negociacoesOrigem.length>0&&negociacoesOrigem.every(v=>selecionadosNegociacao.includes(v.vinculo.id))} onChange={e=>setSelecionadosNegociacao(e.target.checked?negociacoesOrigem.map(v=>v.vinculo.id):[])}/>Selecionar todas as condições elegíveis</label>
          <div className="space-y-2 max-h-[44vh] overflow-auto">{negociacoesOrigem.map(({contrato,vinculo})=><label key={vinculo.id} className="flex items-center gap-2 rounded-lg border border-slate-200 p-3 text-xs"><input type="checkbox" disabled={salvando} checked={selecionadosNegociacao.includes(vinculo.id)} onChange={e=>setSelecionadosNegociacao(atual=>e.target.checked?[...atual,vinculo.id]:atual.filter(id=>id!==vinculo.id))}/><span className="flex-1"><strong>{contrato.nome} · {contrato.convenios?.nome}</strong><br/>{vinculo.escopo_categoria} · {Number((100+Number(vinculo.ajuste_percentual||0)).toFixed(4))}% da base · prioridade {vinculo.prioridade}</span></label>)}
          {!negociacoesOrigem.length && <p className="text-xs text-slate-500">Não há condições elegíveis ou os contratos já estão vinculados à nova edição.</p>}</div>
          {resultadoNegociacao&&<div role="status" className="rounded-lg border p-3 text-xs"><strong>{resultadoNegociacao.ok} condição(ões) copiada(s) · {resultadoNegociacao.falhas.length} pendência(s)</strong>{resultadoNegociacao.falhas.map((f,i)=><p key={i} className="text-red-700">{f.nome} ({f.escopo}): {f.motivo}</p>)}</div>}
          <button type="submit" className={clinicPrimaryButtonClass+' w-full'} disabled={salvando||!selecionadosNegociacao.length}>{salvando?'Copiando…':'Copiar '+selecionadosNegociacao.length+' condição(ões)'}</button>
        </form>
      </ClinicModal>

      <ClinicModal open={Boolean(edicaoEncerrar)} onOpenChange={open=>{if(!open&&!salvando)setEdicaoEncerrar(null)}} title="Encerrar vigência da edição" description={edicaoEncerrar?.nome} size="sm">
        <form className="space-y-4" onSubmit={encerrarEdicao}><ClinicFormHint>Informe o último dia de validade da edição. Ela continuará disponível para lançamentos dentro do período histórico.</ClinicFormHint><ClinicFormField label="Vigência final" required><input type="date" required min={edicaoEncerrar?.vigencia_inicio} className={clinicFieldClass} value={fimEdicao} onChange={e=>setFimEdicao(e.target.value)}/></ClinicFormField><button type="submit" className={clinicPrimaryButtonClass} disabled={salvando}>Salvar vigência final</button></form>
      </ClinicModal>

      {modalCatalogo && tabelaSelecionada && <VincularCatalogoTabela
        key={tenantAtual.id + tabelaSelecionada.id}
        tenantId={tenantAtual.id}
        tabela={tabelaSelecionada}
        onClose={() => { setModalCatalogo(false); void carregar() }}
        onChanged={() => { void carregarTabelaDetalhe(tabelaSelecionada) }}
      />}

      <ClinicModal open={modalItem} onOpenChange={setModalItem} title="Item da tabela e de-para TUSS" description="Cadastre todos os componentes necessários ao método de cálculo da edição." size="xl">
        <form onSubmit={salvarItem} className="space-y-4">
          <ClinicFormSection title="Item da tabela" description="Código de origem, descrição, categoria e parâmetros de cálculo." icon={FileSpreadsheet} tone="blue">
            <ClinicFormGrid columns={3}>
              <ClinicFormField label="Código de origem" required>
                <input required autoFocus className={clinicFieldClass} value={itemForm.codigoOrigem} onChange={(e) => setItemForm({ ...itemForm, codigoOrigem: e.target.value })} placeholder="Código na tabela de origem" />
              </ClinicFormField>
              <ClinicFormField label="Descrição" required className="xl:col-span-2">
                <input required className={clinicFieldClass} value={itemForm.descricao} onChange={(e) => setItemForm({ ...itemForm, descricao: e.target.value })} placeholder="Descrição do item" />
              </ClinicFormField>
              <ClinicFormField label="Categoria">
                <select className={clinicFieldClass} value={itemForm.categoria} onChange={(e) => setItemForm({ ...itemForm, categoria: e.target.value })}>{CATEGORIAS.map((item) => <option key={item} value={item}>{item}</option>)}</select>
              </ClinicFormField>
              <ClinicFormField label="Unidade de cobrança (TUSS 60)" required={exigeUnidadeTiss60(itemForm.categoria, itemForm.tussTabela)}>
                <select className={clinicFieldClass} required={exigeUnidadeTiss60(itemForm.categoria, itemForm.tussTabela)} value={itemForm.unidadeCobranca} onChange={(e) => setItemForm({ ...itemForm, unidadeCobranca: e.target.value })}>
                  <option value="">Selecione a unidade</option>
                  {opcoesUnidadeClinica({ exigirTiss: exigeUnidadeTiss60(itemForm.categoria, itemForm.tussTabela), valorLegado: itemForm.unidadeCobranca }).map(([codigo, label]) => <option key={codigo} value={codigo}>{label}</option>)}
                </select>
              </ClinicFormField>
              <ClinicFormField label="Valor base">
                <input type="number" step="0.0001" inputMode="decimal" className={clinicFieldClass} value={itemForm.valorBase} onChange={(e) => setItemForm({ ...itemForm, valorBase: e.target.value })} placeholder="R$" />
              </ClinicFormField>
              <ClinicFormField label="Quantidade HM">
                <input type="number" step="0.0001" inputMode="decimal" className={clinicFieldClass} value={itemForm.quantidadeHm} onChange={(e) => setItemForm({ ...itemForm, quantidadeHm: e.target.value })} placeholder="0" />
              </ClinicFormField>
              <ClinicFormField label="Quantidade SADT">
                <input type="number" step="0.0001" inputMode="decimal" className={clinicFieldClass} value={itemForm.quantidadeSadt} onChange={(e) => setItemForm({ ...itemForm, quantidadeSadt: e.target.value })} placeholder="0" />
              </ClinicFormField>
              <ClinicFormField label="Filme" hint="m²">
                <input type="number" step="0.0001" inputMode="decimal" className={clinicFieldClass} value={itemForm.quantidadeFilmeM2} onChange={(e) => setItemForm({ ...itemForm, quantidadeFilmeM2: e.target.value })} placeholder="0" />
              </ClinicFormField>
              <ClinicFormField label="Porte CBHPM">
                <input className={clinicFieldClass} value={itemForm.porte} onChange={(e) => setItemForm({ ...itemForm, porte: e.target.value })} placeholder="Porte" />
              </ClinicFormField>
              <ClinicFormField label="Porte anestésico">
                <input className={clinicFieldClass} value={itemForm.porteAnestesico} onChange={(e) => setItemForm({ ...itemForm, porteAnestesico: e.target.value })} placeholder="Porte" />
              </ClinicFormField>
              <ClinicFormField label="Quantidade UCO">
                <input type="number" step="0.0001" inputMode="decimal" className={clinicFieldClass} value={itemForm.quantidadeUco} onChange={(e) => setItemForm({ ...itemForm, quantidadeUco: e.target.value })} placeholder="0" />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
          <ClinicFormSection title="De-para TUSS" description="Mapeamento para o código TUSS utilizado na cobrança." icon={Link2}>
            <ClinicFormGrid columns={3}>
              <ClinicFormField label="Tabela TUSS">
                <input required inputMode="numeric" maxLength={2} className={clinicFieldClass} value={itemForm.tussTabela} onChange={(e) => setItemForm({ ...itemForm, tussTabela: e.target.value })} placeholder="00 / 22 / 19 / 20..." />
              </ClinicFormField>
              <ClinicFormField label="Código TUSS" required>
                <input required className={clinicFieldClass} value={itemForm.tussCodigo} onChange={(e) => setItemForm({ ...itemForm, tussCodigo: e.target.value })} placeholder="Código oficial" />
              </ClinicFormField>
              <ClinicFormField label="Vigência inicial" required>
                <input type="date" required className={clinicFieldClass} value={itemForm.vigenciaInicio} onChange={(e) => setItemForm({ ...itemForm, vigenciaInicio: e.target.value })} />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
          <button disabled={salvando} className={clinicPrimaryButtonClass + ' w-full'} type="submit">{salvando && <Loader2 className="h-4 w-4 animate-spin" />}Salvar item e de-para</button>
        </form>
      </ClinicModal>

      <ClinicModal open={modalRegra} onOpenChange={setModalRegra} title={tab === 'tabelas' ? 'Regra da tabela' : 'Exceção financeira do contrato'} description="Cadastre regras do documento ou regras manuais com vigência e condições." size="xl">
        <form onSubmit={salvarRegra} className="space-y-4">
          <ClinicFormSection title="Definição da regra" description="Identificação, origem e efeito financeiro da regra." icon={Settings2} tone="blue">
            <ClinicFormGrid columns={3}>
              <ClinicFormField label="Nome da regra" required className="xl:col-span-2">
                <input required autoFocus className={clinicFieldClass} value={regraForm.nome} onChange={(e) => setRegraForm({ ...regraForm, nome: e.target.value })} placeholder="Nome da regra" />
              </ClinicFormField>
              <ClinicFormField label="Origem">
                <select className={clinicFieldClass} value={regraForm.origem} onChange={(e) => setRegraForm({ ...regraForm, origem: e.target.value })}><option value="documento_tabela">Documento da tabela</option><option value="manual">Manual</option><option value="contratual">Contratual</option><option value="importacao">Importação</option></select>
              </ClinicFormField>
              <ClinicFormField label="Descrição" className="xl:col-span-3">
                <textarea className={clinicFieldClass + ' min-h-20'} value={regraForm.descricao} onChange={(e) => setRegraForm({ ...regraForm, descricao: e.target.value })} placeholder="Descreva quando e por que a regra se aplica" rows={3} />
              </ClinicFormField>
              <ClinicFormField label="Tipo da regra">
                <select className={clinicFieldClass} value={regraForm.tipoRegra} onChange={(e) => setRegraForm({ ...regraForm, tipoRegra: e.target.value })}><option value="acrescimo_percentual">Acréscimo percentual</option><option value="redutor_percentual">Redutor percentual</option><option value="multiplicador">Multiplicador</option><option value="valor_fixo">Valor fixo</option></select>
              </ClinicFormField>
              <ClinicFormField label="Percentual / fator">
                <input type="number" step="0.0001" inputMode="decimal" className={clinicFieldClass} value={regraForm.percentual} onChange={(e) => setRegraForm({ ...regraForm, percentual: e.target.value })} placeholder="0" />
              </ClinicFormField>
              <ClinicFormField label="Prioridade">
                <input type="number" min="0" className={clinicFieldClass} value={regraForm.prioridade} onChange={(e) => setRegraForm({ ...regraForm, prioridade: e.target.value })} placeholder="0" />
              </ClinicFormField>
              <ClinicFormField label="Documento de referência">
                <input className={clinicFieldClass} value={regraForm.documentoReferencia} onChange={(e) => setRegraForm({ ...regraForm, documentoReferencia: e.target.value })} placeholder="Documento / contrato" />
              </ClinicFormField>
              <ClinicFormField label="Página / seção">
                <input className={clinicFieldClass} value={regraForm.paginaReferencia} onChange={(e) => setRegraForm({ ...regraForm, paginaReferencia: e.target.value })} placeholder="Página ou seção" />
              </ClinicFormField>
              <ClinicFormField label="Categoria">
                <select className={clinicFieldClass} value={regraForm.categoria} onChange={(e) => setRegraForm({ ...regraForm, categoria: e.target.value })}><option value="">Todas as categorias</option>{CATEGORIAS.map((item) => <option key={item} value={item}>{item}</option>)}</select>
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>

          <ClinicFormSection title="Condições de aplicação" description="Restrições de horário, contexto e posição no ato.">
            <ClinicFormGrid columns={3}>
              <ClinicFormField label="Hora inicial">
                <input type="time" className={clinicFieldClass} value={regraForm.horaInicio} onChange={(e) => setRegraForm({ ...regraForm, horaInicio: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Hora final">
                <input type="time" className={clinicFieldClass} value={regraForm.horaFim} onChange={(e) => setRegraForm({ ...regraForm, horaFim: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Via de acesso">
                <input className={clinicFieldClass} value={regraForm.viaAcesso} onChange={(e) => setRegraForm({ ...regraForm, viaAcesso: e.target.value })} placeholder="Quando aplicável" />
              </ClinicFormField>
              <ClinicFormField label="Urgência">
                <select className={clinicFieldClass} value={regraForm.urgencia} onChange={(e) => setRegraForm({ ...regraForm, urgencia: e.target.value })}>
                  <option value="">Qualquer</option><option value="sim">Somente urgência/emergência</option><option value="nao">Somente eletivo</option>
                </select>
              </ClinicFormField>
              <ClinicFormField label="Bilateralidade">
                <select className={clinicFieldClass} value={regraForm.bilateral} onChange={(e) => setRegraForm({ ...regraForm, bilateral: e.target.value })}>
                  <option value="">Qualquer</option><option value="sim">Somente bilateral</option><option value="nao">Somente unilateral</option>
                </select>
              </ClinicFormField>
              <ClinicFormField label="Feriado">
                <select className={clinicFieldClass} value={regraForm.feriado} onChange={(e) => setRegraForm({ ...regraForm, feriado: e.target.value })}>
                  <option value="">Qualquer</option><option value="sim">Somente feriado</option><option value="nao">Somente dia não feriado</option>
                </select>
              </ClinicFormField>
              <ClinicFormField label="Ordem mínima no ato">
                <input type="number" min="1" className={clinicFieldClass} value={regraForm.ordemNoAtoMin} onChange={(e) => setRegraForm({ ...regraForm, ordemNoAtoMin: e.target.value })} placeholder="1" />
              </ClinicFormField>
              <ClinicFormField label="Ordem máxima no ato">
                <input type="number" min="1" className={clinicFieldClass} value={regraForm.ordemNoAtoMax} onChange={(e) => setRegraForm({ ...regraForm, ordemNoAtoMax: e.target.value })} placeholder="Sem limite" />
              </ClinicFormField>
            </ClinicFormGrid>

            <div className="mt-4">
              <p className="mb-2 text-[11px] font-bold text-slate-700">Dias da semana</p>
              <div className="flex flex-wrap gap-2">
                {[['0','Dom'],['1','Seg'],['2','Ter'],['3','Qua'],['4','Qui'],['5','Sex'],['6','Sáb']].map(([value,label]) => (
                  <label key={value} className="flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs transition hover:border-blue-200 hover:bg-blue-50">
                    <input
                      type="checkbox"
                      checked={(regraForm.diasSemana || []).includes(value)}
                      onChange={(e) => setRegraForm((current) => ({
                        ...current,
                        diasSemana: e.target.checked
                          ? [...(current.diasSemana || []), value]
                          : (current.diasSemana || []).filter((item) => item !== value),
                      }))}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </div>

            <div className="mt-4">
              <p className="mb-2 text-[11px] font-bold text-slate-700">Componentes afetados</p>
              <div className="flex flex-wrap gap-2">{COMPONENTES.map((component) => <label key={component} className="flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs transition hover:border-blue-200 hover:bg-blue-50"><input type="checkbox" checked={regraForm.componentes.includes(component)} onChange={(e) => setRegraForm((current) => ({ ...current, componentes: e.target.checked ? [...current.componentes.filter((item) => item !== 'total' || component === 'total'), component] : current.componentes.filter((item) => item !== component) }))} />{component}</label>)}</div>
            </div>
          </ClinicFormSection>

          <ClinicFormSection title="Vigência" description="Período em que a regra pode ser aplicada.">
            <ClinicFormGrid>
              <ClinicFormField label="Vigência inicial" required>
                <input type="date" required className={clinicFieldClass} value={regraForm.vigenciaInicio} onChange={(e) => setRegraForm({ ...regraForm, vigenciaInicio: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Vigência final">
                <input type="date" className={clinicFieldClass} value={regraForm.vigenciaFim} onChange={(e) => setRegraForm({ ...regraForm, vigenciaFim: e.target.value })} />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
          <button disabled={salvando} className={clinicPrimaryButtonClass + ' w-full'} type="submit">{salvando && <Loader2 className="h-4 w-4 animate-spin" />}Salvar regra</button>
        </form>
      </ClinicModal>

      <ClinicModal open={modalContrato} onOpenChange={setModalContrato} title={contratoForm.id ? 'Editar contrato' : 'Novo contrato'} description="Cadastre vigência e convênio; depois vincule tabelas e referências." size="lg">
        <form onSubmit={salvarContrato} className="space-y-4">
          <ClinicFormSection title="Contrato com o convênio" description="Defina escopo, vigência e situação contratual." icon={FileText} tone="blue">
            <ClinicFormGrid>
              <ClinicFormField label="Convênio" required>
                <ClinicCombobox value={contratoForm.convenioId} onChange={(value) => setContratoForm({ ...contratoForm, convenioId: value })} options={convenios.map((item) => ({ value:item.id,label:item.nome,description:item.registro_ans }))} placeholder="Selecione o convênio" required />
              </ClinicFormField>
              <ClinicFormField label="Unidade">
                <ClinicCombobox value={contratoForm.unidadeId} onChange={(value) => setContratoForm({ ...contratoForm, unidadeId: value })} options={[{ value:'',label:'Todas as unidades' },...unidades.map((item) => ({ value:item.id,label:item.nome }))]} placeholder="Todas as unidades" />
              </ClinicFormField>
              <ClinicFormField label="Nome do contrato" required className="md:col-span-2">
                <input required autoFocus className={clinicFieldClass} value={contratoForm.nome} onChange={(e) => setContratoForm({ ...contratoForm, nome: e.target.value })} placeholder="Nome ou identificação do contrato" />
              </ClinicFormField>
              <ClinicFormField label="Número do contrato">
                <input className={clinicFieldClass} value={contratoForm.numeroContrato} onChange={(e) => setContratoForm({ ...contratoForm, numeroContrato: e.target.value })} placeholder="Número / referência" />
              </ClinicFormField>
              <ClinicFormField label="Status">
                <select className={clinicFieldClass} value={contratoForm.status} onChange={(e) => setContratoForm({ ...contratoForm, status: e.target.value })}><option value="rascunho">Rascunho</option><option value="ativo">Ativo</option><option value="suspenso">Suspenso</option><option value="encerrado">Encerrado</option></select>
              </ClinicFormField>
              <ClinicFormField label="Vigência inicial" required>
                <input type="date" required className={clinicFieldClass} value={contratoForm.vigenciaInicio} onChange={(e) => setContratoForm({ ...contratoForm, vigenciaInicio: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Vigência final">
                <input type="date" className={clinicFieldClass} value={contratoForm.vigenciaFim} onChange={(e) => setContratoForm({ ...contratoForm, vigenciaFim: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Observações / condições comerciais" className="md:col-span-2">
                <textarea rows={4} className={clinicFieldClass + ' min-h-28'} value={contratoForm.observacoes} onChange={(e) => setContratoForm({ ...contratoForm, observacoes: e.target.value })} placeholder="Regras contratuais, particularidades e observações" />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
          <button disabled={salvando} className={clinicPrimaryButtonClass + ' w-full'} type="submit">{salvando && <Loader2 className="h-4 w-4 animate-spin" />}Salvar contrato</button>
        </form>
      </ClinicModal>

      <ClinicModal open={modalVinculo} onOpenChange={setModalVinculo} title={vinculoForm.id?"Editar condição negociada":"Vincular tabela ao contrato"} description="Escolha a tabela, o escopo, a prioridade e o percentual." size="lg">
        <form onSubmit={salvarVinculo} className="space-y-4">{vinculoForm.id && <ClinicFormHint>Editar a condição corrige este período. Para nova negociação, encerre a vigência anterior e crie outro vínculo com nova vigência.</ClinicFormHint>}
          <ClinicFormSection title="Vincular tabela ao contrato" description="Defina qual tabela vale para o contrato e em qual período." icon={Link2} tone="blue">
            <ClinicFormGrid>
              <ClinicFormField label="Tabela" required className="md:col-span-2">
                {vinculoForm.id ? <input className={clinicFieldClass} readOnly value={tabelas.find(i=>i.id===vinculoForm.tabelaId)?.nome || 'Tabela vinculada'}/> : <ClinicCombobox value={vinculoForm.tabelaId} onChange={(value) => { const ref=tabelaReferencialCatalogo(tabelas.find(i=>i.id===value)); setVinculoForm({ ...vinculoForm, tabelaId: value, modoPercentual: ref?'percentual_base':'ajuste', ajustePercentual:ref?'100':'0' }) }} options={tabelas.map((item) => ({ value:item.id,label:item.nome,description:`${item.tipo} · ${item.edicao || ''}` }))} placeholder="Selecione a tabela" required />}
              </ClinicFormField>
              <ClinicFormField label="Escopo">
                <select disabled={Boolean(vinculoForm.id)} className={clinicFieldClass} value={vinculoForm.escopoCategoria} onChange={(e) => setVinculoForm({ ...vinculoForm, escopoCategoria: e.target.value })}><option value="todos">Todos os itens</option>{CATEGORIAS.map((item) => <option key={item} value={item}>{item}</option>)}</select>
              </ClinicFormField>
              <ClinicFormField label="Prioridade" hint="Menor número tem prioridade. Ex.: própria 10; referencial 100.">
                <input type="number" min="0" className={clinicFieldClass} value={vinculoForm.prioridade} onChange={(e) => setVinculoForm({ ...vinculoForm, prioridade: e.target.value })} placeholder="0" />
              </ClinicFormField>
              <ClinicFormField label="Forma de negociação"><select className={clinicFieldClass} value={vinculoForm.modoPercentual} onChange={e=>{const ajuste=ajustePercentualNegociado(vinculoForm.ajustePercentual,vinculoForm.modoPercentual);setVinculoForm({...vinculoForm,modoPercentual:e.target.value,ajustePercentual:String(ajuste===null?'':e.target.value==='percentual_base'?Number((100+ajuste).toFixed(4)):ajuste)})}}><option value="percentual_base">Percentual da tabela (100% = integral)</option><option value="ajuste">Acréscimo / desconto (+/-)</option></select></ClinicFormField>
              <ClinicFormField label={vinculoForm.modoPercentual==='percentual_base'?'Percentual negociado da base':'Ajuste negociado (%)'} hint={vinculoForm.modoPercentual==='percentual_base'?'Ex.: 80% equivale a 20% de desconto.':'Ex.: -20% desconta 20%. Tabela própria integral: 0%.'}>
                <input required type="number" step="0.0001" inputMode="decimal" className={clinicFieldClass} value={vinculoForm.ajustePercentual} onChange={(e) => setVinculoForm({ ...vinculoForm, ajustePercentual: e.target.value })} placeholder="%" />
              </ClinicFormField>
              <ClinicFormField label="Vigência inicial" required>
                <input type="date" required readOnly={Boolean(vinculoForm.id)} className={clinicFieldClass} value={vinculoForm.vigenciaInicio} onChange={(e) => setVinculoForm({ ...vinculoForm, vigenciaInicio: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Vigência final">
                <input type="date" className={clinicFieldClass} value={vinculoForm.vigenciaFim} onChange={(e) => setVinculoForm({ ...vinculoForm, vigenciaFim: e.target.value })} />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
          <button disabled={salvando} className={clinicPrimaryButtonClass + ' w-full'} type="submit">{salvando && <Loader2 className="h-4 w-4 animate-spin" />}{vinculoForm.id?"Salvar condição":"Vincular tabela"}</button>
        </form>
      </ClinicModal>

      <ClinicModal open={modalReferencia} onOpenChange={setModalReferencia} title="Valor de referência" description="Valores negociados usados pelos cálculos AMB e CBHPM." size="lg">
        <form onSubmit={salvarReferencia} className="space-y-4">
          <ClinicFormSection title="Referência de cálculo" description="Valor de componente usado pelas fórmulas da tabela/contrato." icon={Calculator} tone="blue">
            <ClinicFormGrid>
              <ClinicFormField label="Componente">
                <select className={clinicFieldClass} value={referenciaForm.componente} onChange={(e) => setReferenciaForm({ ...referenciaForm, componente: e.target.value })}>{[
                  ['HM','HM — honorário médico'],
                  ['SADT','SADT — coeficiente de exames/terapias'],
                  ['FILME_M2','Filme radiológico — R$/m²'],
                  ['UCO','UCO'],
                  ['PORTE','Porte CBHPM'],
                  ['PORTE_ANESTESICO','Porte anestésico'],
                  ['CH','CH legado'],
                  ['FILME','Filme legado'],
                  ['OUTRO','Outro'],
                ].map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select>
              </ClinicFormField>
              <ClinicFormField label="Código" hint="Usado principalmente para portes quando aplicável.">
                <input className={clinicFieldClass} value={referenciaForm.codigo} onChange={(e) => setReferenciaForm({ ...referenciaForm, codigo: e.target.value })} placeholder="Código / porte" />
              </ClinicFormField>
              <ClinicFormField label="Valor" required>
                <input required type="number" min="0" step="0.0001" inputMode="decimal" className={clinicFieldClass} value={referenciaForm.valor} onChange={(e) => setReferenciaForm({ ...referenciaForm, valor: e.target.value })} placeholder="R$" />
              </ClinicFormField>
              <ClinicFormField label="Vigência inicial" required>
                <input type="date" required className={clinicFieldClass} value={referenciaForm.vigenciaInicio} onChange={(e) => setReferenciaForm({ ...referenciaForm, vigenciaInicio: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Vigência final">
                <input type="date" className={clinicFieldClass} value={referenciaForm.vigenciaFim} onChange={(e) => setReferenciaForm({ ...referenciaForm, vigenciaFim: e.target.value })} />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
          <button disabled={salvando} className={clinicPrimaryButtonClass + ' w-full'} type="submit">{salvando && <Loader2 className="h-4 w-4 animate-spin" />}Salvar referência</button>
        </form>
      </ClinicModal>
    </ClinicPage>
  )
}
