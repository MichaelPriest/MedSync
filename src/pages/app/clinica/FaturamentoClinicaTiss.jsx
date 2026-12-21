import { abaFaturamentoClinica } from '../../../lib/clinica/dashboardClinica.js'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import ClinicPatientLinks from '../../../components/clinica/ClinicPatientLinks'
import { AlertTriangle, CheckCircle2, Clock3, FilterX, Loader2, MoreVertical, Paperclip, Plus, Printer, Save, Search, SlidersHorizontal, XCircle, Pencil, Copy, ArrowLeft } from 'lucide-react'
import { AgendaClinicaIcon as CalendarDays, ConferenciaIcon as FileCheck2, HistoricoGuiasIcon as History, EnvioTissIcon as Send, ConfiguracaoClinicaIcon as Settings2 } from '../../../components/layout/MedSyncCoreIcons'
import { GuiaFaturamentoIcon as FileText, LoteGuiasIcon as Layers3, GuiaAutorizadaIcon as ShieldCheck } from '../../../components/layout/MedSyncTissIcons'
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
  clinicSuccessButtonClass,
} from '../../../components/clinica/ClinicUI'
import { supabase } from '../../../lib/supabase/client'
import { ClinicDrawer, ClinicModal, ClinicTabs } from '../../../components/clinica/ClinicOverlay'
import ClinicDataTable from '../../../components/clinica/ClinicDataTable'
import CentralAuditoriaPreFaturamento from '../../../components/clinica/CentralAuditoriaPreFaturamento'
import CentralFechamentoClinica from '../../../components/clinica/CentralFechamentoClinica'
import { TISS_OUTRAS_DESPESAS_CATEGORIAS, TISS_UNIDADES_MEDIDA } from '../../../data/clinicaTissCatalogs'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { clinicConfirm, clinicSuccess, clinicWarning } from '../../../lib/clinicFeedback'
import {
  adicionarItemGuiaClinica,
  atualizarDadosTissAtendimentoClinica,
  atualizarGuiaClinica,
  buscarOutrasDespesasTuss,
  buscarProcedimentosTuss,
  avaliarPendenciasGuia,
  consolidarGuiasSadtClinica,
  listarAnexosGuiaClinica,
  criarUrlAssinadaAnexoClinica,
  listarGuiasClinica,
  listarHistoricoGuiaClinica,
  listarItensGuiaClinica,
  liberarGuiasParaLoteClinica,
  listarLotesClinica,
  listarProfissionaisClinica,
  precificarLancamentoClinica
} from '../../../services/clinicaTissRuntimeService'
import { gerarGuiaTissPdfClinica } from '../../../services/clinicaTissPrintService'
import { buscarDadosDespesaClinica, dadosDespesaVazios } from '../../../utils/clinicaDadosDespesa'

const money = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const statusTone = {
  rascunho: 'slate',
  pendencia: 'amber',
  pronta_envio: 'emerald',
  enviada: 'sky',
  enviada_lote: 'sky',
  cancelada: 'rose',
}

const lotTone = {
  rascunho: 'sky',
  pronto_envio: 'emerald',
  enviado: 'emerald',
  protocolado: 'violet',
  processado: 'emerald',
  rejeitado: 'rose',
}

const statusLabel = (status) => ({
  rascunho: 'Não liberada',
  pendencia: 'Pendente',
  pronta_envio: 'Liberada',
  enviada: 'Enviada',
  enviada_lote: 'Enviada',
  cancelada: 'Cancelada',
}[status] || status || 'Pendente')

const localDateTimeInput = (value = new Date()) => {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
  return local.toISOString().slice(0, 16)
}

const criarItemLancamento = ({ tipo = 'procedimento', categoria = 'taxa_aluguel' } = {}) => {
  const config = TISS_OUTRAS_DESPESAS_CATEGORIAS.find((entry) => entry.value === categoria)
  const outraDespesa = tipo === 'outra_despesa'
  return {
    codigoTabela: outraDespesa ? String(config?.tabelaTuss || 18) : '22',
    codigoProcedimento: '',
    codigoDespesa: outraDespesa ? (config?.codigoDespesa || '') : '',
    descricao: '',
    quantidade: '1',
    unidadeMedida: '',
    profissionalId: '',
    cbo: '',
    dataExecucao: localDateTimeInput(),
    horaFinal: '',
    viaAcesso: '',
    tecnicaUtilizada: '',
    reducaoAcrescimo: '1',
    grauParticipacao: '',
    registroAnvisa: '',
    referenciaFabricante: '',
    autorizacaoFuncionamento: '',
  }
}

export default function FaturamentoClinicaTiss() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [searchParams,setSearchParams] = useSearchParams()
  const pacienteQuery = searchParams.get('paciente')
  const [guias, setGuias] = useState([])
  const [lotes, setLotes] = useState([])
  const [profissionais, setProfissionais] = useState([])
  const [selecionada, setSelecionada] = useState(null)
  const [guiasMarcadas, setGuiasMarcadas] = useState([])
  const [liberandoGuias, setLiberandoGuias] = useState(false)
  const [consolidandoGuias, setConsolidandoGuias] = useState(false)
  const [dataAutorizacaoConsolidacao, setDataAutorizacaoConsolidacao] = useState('')
  const [progressoLiberacao, setProgressoLiberacao] = useState(null)
  const [, setLoteSelecionadoId] = useState(null)
  const [itens, setItens] = useState([])
  const [anexos, setAnexos] = useState([])
  const [historicoGuia, setHistoricoGuia] = useState([])
  const [detalheLoading, setDetalheLoading] = useState(false)
  const [loading, setLoading] = useState(true)
  const tab=abaFaturamentoClinica(searchParams.get('tab'))
  const prazoQuery=tab==='auditoria'?searchParams.get('prazo'):null
  const setTab=value=>setSearchParams(prev=>{
    const next=new URLSearchParams(prev)
    const aba=abaFaturamentoClinica(value)
    if(aba==='guias')next.delete('tab');else next.set('tab',aba)
    if(aba!=='auditoria')next.delete('prazo')
    return next
  })
  const [editorTab, setEditorTab] = useState('cabecalho')
  const [itemModal, setItemModal] = useState(false)
  const [guiaAberta, setGuiaAberta] = useState(false)
  const [edicaoItem, setEdicaoItem] = useState(null)
  const [salvandoItem, setSalvandoItem] = useState(false)
  const [filtroDespesa, setFiltroDespesa] = useState('todos')
  const [buscaLancamento, setBuscaLancamento] = useState('')
  const [agruparLancamentosCodigo, setAgruparLancamentosCodigo] = useState(false)
  const [autorizacoesGuias, setAutorizacoesGuias] = useState({})
  const [agrupamentoErro, setAgrupamentoErro] = useState('')
  const [imprimindoGuia, setImprimindoGuia] = useState(false)
  const [lancamentosTab, setLancamentosTab] = useState('procedimento')
  const [tussBusca, setTussBusca] = useState('')
  const [tussResultados, setTussResultados] = useState([])
  const [tussLoading, setTussLoading] = useState(false)
  const [tussErro, setTussErro] = useState('')
  const [tussFonte, setTussFonte] = useState({ fonte: 'ANS/OCL', origemLocal: false, aviso: '' })
  const [tussSelecionado, setTussSelecionado] = useState(null)
  const [lancamentoTipo, setLancamentoTipo] = useState('procedimento')
  const [despesaCategoria, setDespesaCategoria] = useState('taxa_aluguel')
  const [precificacao, setPrecificacao] = useState(null)
  const [precificacaoLoading, setPrecificacaoLoading] = useState(false)
  const [precificacaoErro, setPrecificacaoErro] = useState('')
  const [dadosDespesaStatus, setDadosDespesaStatus] = useState({ chave: '', aviso: '' })
  const [busca, setBusca] = useState('')
  const [operadora, setOperadora] = useState('')
  const [status, setStatus] = useState('')
  const [cab, setCab] = useState({
    numeroGuiaPrestador: '',
    numeroGuiaOperadora: '',
    numeroLote: '',
    protocolo: '',
    tissTipoAtendimento: '',
    tissIndicadorAcidente: '',
    tissTipoConsulta: '',
    tissMotivoEncerramento: '',
    tissCoberturaEspecial: '',
    tissRegimeAtendimento: '',
    tissSaudeOcupacional: '',
    atendimentoRn: 'N',
  })
  const [item, setItem] = useState(() => criarItemLancamento())

  useEffect(() => {
    if (!itemModal) return undefined

    const termo = tussBusca.trim()
    const selecionadoLabel = tussSelecionado
      ? `${tussSelecionado.codigo} · ${tussSelecionado.descricao}`
      : ''

    if (termo.length < 2 || (selecionadoLabel && termo === selecionadoLabel)) {
      setTussResultados([])
      setTussErro('')
      setTussFonte({ fonte: 'ANS/OCL', origemLocal: false, aviso: '' })
      setTussLoading(false)
      return undefined
    }

    let active = true
    const timer = window.setTimeout(async () => {
      setTussLoading(true)
      setTussErro('')
      try {
        const categoria = TISS_OUTRAS_DESPESAS_CATEGORIAS.find((entry) => entry.value === despesaCategoria)
        const resultado = lancamentoTipo === 'outra_despesa'
          ? await buscarOutrasDespesasTuss({
              tenantId: tenantAtual?.id,
              convenioId: selecionada?.convenio_id,
              unidadeId: selecionada?.unidade_id || null,
              busca: termo,
              tabelaTuss: categoria?.tabelaTuss || 18,
              tipoDespesa: categoria?.value || '',
              dataExecucao: item.dataExecucao,
              limite: 30,
            })
          : await buscarProcedimentosTuss({ busca: termo, pagina: 1 })
        if (!active) return
        setTussResultados((resultado.itens || []).slice(0, 20))
        setTussFonte({
          fonte: resultado.fonte || (lancamentoTipo === 'outra_despesa' ? 'TUSS 18' : 'ANS/OCL'),
          origemLocal: resultado.origemLocal === true,
          aviso: resultado.aviso || '',
        })
      } catch (error) {
        if (!active) return
        setTussResultados([])
        setTussFonte({ fonte: lancamentoTipo === 'outra_despesa' ? 'TUSS 18' : 'ANS/OCL', origemLocal: lancamentoTipo === 'outra_despesa', aviso: '' })
        setTussErro(error.message || 'Falha ao consultar o catálogo TUSS.')
      } finally {
        if (active) setTussLoading(false)
      }
    }, 350)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [itemModal, tussBusca, tussSelecionado, lancamentoTipo, despesaCategoria, tenantAtual?.id, selecionada?.convenio_id, selecionada?.unidade_id, item.dataExecucao])

  const selecionarProcedimentoTuss = (procedimento) => {
    setTussSelecionado(procedimento)
    setTussBusca(`${procedimento.codigo} · ${procedimento.descricao}`)
    setTussResultados([])
    setTussErro('')
    setPrecificacao(null)
    setPrecificacaoErro('')
    setItem((current) => ({
      ...current,
      codigoTabela: lancamentoTipo === 'outra_despesa' ? String(TISS_OUTRAS_DESPESAS_CATEGORIAS.find((entry) => entry.value === despesaCategoria)?.tabelaTuss || 18) : '22',
      codigoDespesa: lancamentoTipo === 'outra_despesa' ? (TISS_OUTRAS_DESPESAS_CATEGORIAS.find((entry) => entry.value === despesaCategoria)?.codigoDespesa || '') : '',
      codigoProcedimento: procedimento.codigo,
      descricao: procedimento.descricao,
      ...dadosDespesaVazios(),
    }))
  }

  const limparSelecaoTuss = () => {
    setTussSelecionado(null)
    setTussBusca('')
    setTussResultados([])
    setTussErro('')
    setPrecificacao(null)
    setPrecificacaoErro('')
    setItem((current) => ({
      ...current,
      codigoTabela: lancamentoTipo === 'outra_despesa' ? String(TISS_OUTRAS_DESPESAS_CATEGORIAS.find((entry) => entry.value === despesaCategoria)?.tabelaTuss || 18) : '22',
      codigoDespesa: lancamentoTipo === 'outra_despesa' ? (TISS_OUTRAS_DESPESAS_CATEGORIAS.find((entry) => entry.value === despesaCategoria)?.codigoDespesa || '') : '',
      codigoProcedimento: '',
      descricao: '',
      ...dadosDespesaVazios(),
    }))
  }

  useEffect(() => {
    if (!itemModal || !tussSelecionado || !selecionada?.convenio_id) {
      setPrecificacao(null)
      setPrecificacaoErro('')
      setPrecificacaoLoading(false)
      return undefined
    }

    const quantidade = Number(item.quantidade || 0)
    if (!Number.isFinite(quantidade) || quantidade <= 0) {
      setPrecificacao(null)
      setPrecificacaoErro('Informe uma quantidade maior que zero.')
      return undefined
    }

    let active = true
    const timer = window.setTimeout(async () => {
      setPrecificacaoLoading(true)
      setPrecificacaoErro('')
      try {
        const calculo = await precificarLancamentoClinica({
          tenantId: tenantAtual?.id,
          convenioId: selecionada.convenio_id,
          unidadeId: selecionada.unidade_id || null,
          tabelaTuss: Number(item.codigoTabela),
          codigoTuss: item.codigoProcedimento,
          quantidade,
          dataHora: item.dataExecucao ? new Date(item.dataExecucao).toISOString() : null,
        })
        if (!active) return
        setPrecificacao(calculo ? { ...calculo, dataExecucao: item.dataExecucao } : null)
      } catch (error) {
        if (!active) return
        setPrecificacao(null)
        setPrecificacaoErro(error.message || 'Não foi possível localizar o preço contratado.')
      } finally {
        if (active) setPrecificacaoLoading(false)
      }
    }, 250)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [
    itemModal,
    tussSelecionado,
    item.codigoTabela,
    item.codigoProcedimento,
    item.quantidade,
    item.dataExecucao,
    selecionada?.convenio_id,
    selecionada?.unidade_id,
    tenantAtual?.id,
  ])

  // Usa a identidade do item efetivamente precificado, não o texto da busca.
  // A quantidade não integra a chave: ajustar a quantidade não sobrescreve
  // correções manuais nos dados regulatórios ou na unidade da despesa.
  const itemPrecoId = precificacao?.dataExecucao === item.dataExecucao
    && String(precificacao?.item?.codigo_tuss) === tussSelecionado?.codigo
    && Number(precificacao?.item?.tabela_tuss) === Number(item.codigoTabela)
    ? precificacao.item?.id : null
  const diaDespesa = item.dataExecucao.slice(0, 10)
  const chaveDadosDespesa = itemModal && lancamentoTipo === 'outra_despesa' && itemPrecoId
    ? [tenantAtual?.id, selecionada?.unidade_id, itemPrecoId, despesaCategoria, item.codigoProcedimento, item.codigoTabela, diaDespesa].join('|')
    : ''
  const dadosDespesaPendente = lancamentoTipo === 'outra_despesa' && Boolean(tussSelecionado)
    && (!chaveDadosDespesa || dadosDespesaStatus.chave !== chaveDadosDespesa)

  useEffect(() => {
    if (!chaveDadosDespesa) {
      setDadosDespesaStatus({ chave: '', aviso: '' })
      return undefined
    }
    let active = true
    buscarDadosDespesaClinica(supabase, {
      tenantId: tenantAtual?.id,
      unidadeId: selecionada?.unidade_id || null,
      itemPrecoId,
      categoria: despesaCategoria,
      codigoTuss: item.codigoProcedimento,
      tabelaTuss: item.codigoTabela,
      data: diaDespesa,
    }).then(({ dados, aviso }) => {
      if (!active) return
      setItem(current => ({ ...current, ...dados }))
      setDadosDespesaStatus({ chave: chaveDadosDespesa, aviso })
    }).catch(error => {
      if (!active) return
      setItem(current => ({ ...current, ...dadosDespesaVazios() }))
      setDadosDespesaStatus({ chave: chaveDadosDespesa, aviso: 'Não foi possível carregar os dados do cadastro. Confira a unidade e a identificação regulatória antes de lançar. ' + (error.message || '') })
    })
    return () => { active = false }
  }, [chaveDadosDespesa, tenantAtual?.id, selecionada?.unidade_id, itemPrecoId, despesaCategoria, item.codigoProcedimento, item.codigoTabela, diaDespesa])

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const [g, p, l] = await Promise.all([
        listarGuiasClinica({
          tenantId: tenantAtual.id,
          unidadeId: unidadeAtual?.id || null,
          somenteFaturamentoAberto: true,
          pacienteId:pacienteQuery||null,
        }),
        listarProfissionaisClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
        listarLotesClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
      ])
      // Identificar a autorização real, jamais agrupar apenas pelo nome.
      const autorizacoes = {}
      setAgrupamentoErro('')
      try {
        const headers = []
        for (let i=0; i<g.length; i+=100) {
          const { data,error } = await supabase.from('clinica_guias_tiss')
            .select('id,paciente_id,beneficiario_id,convenio_id,unidade_id,autorizacao_id,versao_tiss,tipo_guia,campos_tiss,numero_lote,protocolo')
            .eq('tenant_id',tenantAtual.id).in('id',g.slice(i,i+100).map((row)=>row.id))
          if(error) throw error
          headers.push(...(data||[]))
        }
        const ids=[...new Set(headers.map((row)=>row.autorizacao_id).filter(Boolean))]
        const auths=new Map()
        for(let i=0;i<ids.length;i+=100){
          const {data,error}=await supabase.from('clinica_autorizacoes_tiss').select('id,numero_guia_operadora,senha_autorizacao,status,resposta').eq('tenant_id',tenantAtual.id).in('id',ids.slice(i,i+100))
          if(error) throw error
          for(const a of data||[])auths.set(a.id,a)
        }
        for(const h of headers){
          const a=auths.get(h.autorizacao_id)
          if(a?.status==='autorizada'&&a.numero_guia_operadora&&a.senha_autorizacao&&h.beneficiario_id&&h.paciente_id&&h.convenio_id&&h.unidade_id&&h.tipo_guia==='SP_SADT'){
            const c=h.campos_tiss||{}
            const key=JSON.stringify([h.paciente_id,h.beneficiario_id,h.convenio_id,h.unidade_id,h.versao_tiss,a.numero_guia_operadora,a.senha_autorizacao,c.tipoAtendimento,c.caraterAtendimento,c.regimeAtendimento,c.indicadorAcidente,c.atendimentoRN])
            autorizacoes[h.id]={key,numero:a.numero_guia_operadora,data:a.resposta?.data_autorizacao_informada||'',consolidada:Boolean(c.consolidacaoAutorizacao),lote:h.numero_lote,protocolo:h.protocolo}
          }
        }
      } catch(error){setAgrupamentoErro(error.message||'Não foi possível consultar as autorizações.')}
      setAutorizacoesGuias(autorizacoes)
      setGuias(g)
      setProfissionais(p)
      setLotes(l)
      setSelecionada((prev) => {
        if (pacienteQuery) {
          return g.find(row=>row.id===prev?.id&&row.paciente_id===pacienteQuery)||g.find(row=>row.paciente_id===pacienteQuery)||null
        }
        return g.find((row) => row.id === prev?.id) || g[0] || null
      })
      setLoteSelecionadoId((prev) => l.some((row) => row.id === prev) ? prev : l[0]?.id || null)
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar faturamento TISS.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id, pacienteQuery])

  useEffect(() => { void carregar() }, [carregar])

  useEffect(() => {
    if (!selecionada) {
      setItens([])
      setAnexos([])
      setHistoricoGuia([])
      return
    }
    setCab({
      numeroGuiaPrestador: selecionada.numero_guia_prestador || '',
      numeroGuiaOperadora: selecionada.numero_guia_operadora || '',
      numeroLote: selecionada.numero_lote || '',
      protocolo: selecionada.protocolo || '',
      tissTipoAtendimento: selecionada.tiss_tipo_atendimento || '',
      tissIndicadorAcidente: selecionada.tiss_indicador_acidente || '',
      tissTipoConsulta: selecionada.tiss_tipo_consulta || '',
      tissMotivoEncerramento: selecionada.tiss_motivo_encerramento || '',
      tissCoberturaEspecial: selecionada.tiss_cobertura_especial || '',
      tissRegimeAtendimento: selecionada.tiss_regime_atendimento || '',
      tissSaudeOcupacional: selecionada.tiss_saude_ocupacional || '',
      atendimentoRn: selecionada.atendimento_rn ? 'S' : 'N',
    })

    let active = true
    setItens([])
    setAnexos([])
    setHistoricoGuia([])
    setEdicaoItem(null)
    setDetalheLoading(true)
    void Promise.all([
      listarItensGuiaClinica({ tenantId: tenantAtual?.id, guiaId: selecionada.id }),
      listarAnexosGuiaClinica({ tenantId: tenantAtual?.id, guia: selecionada }),
      listarHistoricoGuiaClinica({ tenantId: tenantAtual?.id, guiaId: selecionada.id }),
    ])
      .then(([guiaItens, guiaAnexos, guiaHistorico]) => {
        if (!active) return
        setItens(guiaItens)
        setAnexos(guiaAnexos)
        setHistoricoGuia(guiaHistorico)
      })
      .catch((error) => active && notify.error(error.message || 'Falha ao carregar detalhes da guia.'))
      .finally(() => active && setDetalheLoading(false))

    return () => { active = false }
  }, [selecionada?.id, selecionada?.atendimento_id, tenantAtual?.id])

  const stats = useMemo(() => {
    const prontas = guias.filter((g) => g.status === 'pronta_envio')
    const pendentes = guias.filter((g) => avaliarPendenciasGuia(g).length > 0)
    return {
      total: guias.length,
      prontas: prontas.length,
      pendentes: pendentes.length,
      naoLiberadas: guias.filter((g) => g.status !== 'pronta_envio').length,
    }
  }, [guias])

  const totaisLancamentos = useMemo(() => {
    return itens.reduce((acc, itemAtual) => {
      const valor = Number(itemAtual.valor_total || 0)
      if (itemAtual.tipo_lancamento === 'outra_despesa') acc.outrasDespesas += valor
      else acc.procedimentos += valor
      acc.total += valor
      return acc
    }, { procedimentos: 0, outrasDespesas: 0, total: 0 })
  }, [itens])

  const itensLancamentoFiltrados = useMemo(
    () => itens.filter((itemAtual) => lancamentosTab === 'outra_despesa'
      ? itemAtual.tipo_lancamento === 'outra_despesa'
      : itemAtual.tipo_lancamento !== 'outra_despesa'),
    [itens, lancamentosTab]
  )

  const gruposAutorizacao = useMemo(() => {
    const map = new Map()
    for (const g of guias) {
      if(pacienteQuery&&g.paciente_id!==pacienteQuery)continue
      const a = autorizacoesGuias[g.id]
      if (!a) continue
      if (!map.has(a.key)) map.set(a.key, { key:a.key, numero:a.numero, guias:[], datas:new Set() })
      const grupo = map.get(a.key)
      grupo.guias.push(g)
      if(a.data) grupo.datas.add(a.data)
    }
    return [...map.values()].filter(grupo => grupo.guias.length > 1)
  }, [guias, autorizacoesGuias,pacienteQuery])
  const grupoDaGuia = (id) => gruposAutorizacao.find(g=>g.guias.some(row=>row.id===id))
  const grupoElegivel = (g) => g.guias.length<=100 && g.datas.size<=1 && g.guias.every(row=>['rascunho','pendencia'].includes(row.status)&&row.tem_itens&&!autorizacoesGuias[row.id]?.consolidada&&!autorizacoesGuias[row.id]?.lote&&!autorizacoesGuias[row.id]?.protocolo)
  const prepararGrupo = (g) => {
    if (!grupoElegivel(g)) return notify.error('Grupo requer conferência: guia liberada, já consolidada, sem itens ou autorização divergente.')
    setBusca('');setOperadora('');setStatus('')
    setGuiasMarcadas(g.guias.map(row=>row.id))
    setDataAutorizacaoConsolidacao(g.datas.size===1?[...g.datas][0]:'')
    setGuiaAberta(false)
    notify.success('Sessões selecionadas. Confira a data efetiva da autorização e clique em Consolidar SP/SADT.')
  }
  const guiaEditavel = Boolean(selecionada && ['rascunho','pendencia'].includes(selecionada.status) && !selecionada.numero_lote && !selecionada.protocolo && !autorizacoesGuias[selecionada.id]?.lote && !autorizacoesGuias[selecionada.id]?.protocolo)
  const linhasLancamento = itensLancamentoFiltrados.filter(i=>
    (lancamentosTab!=='outra_despesa'||filtroDespesa==='todos'||i.tipo_despesa===filtroDespesa||i.codigo_despesa===TISS_OUTRAS_DESPESAS_CATEGORIAS.find(c=>c.value===filtroDespesa)?.codigoDespesa)
    && [i.codigo_procedimento,i.descricao,i.cbo,profissionais.find(p=>p.id===i.profissional_id)?.nome].filter(Boolean).join(' ').toLowerCase().includes(buscaLancamento.trim().toLowerCase())
  )
  const linhasLancamentoExibidas = useMemo(() => {
    if (!agruparLancamentosCodigo) return linhasLancamento
    const grupos = new Map()
    for (const lancamento of linhasLancamento) {
      const codigo = String(lancamento.codigo_procedimento || '').trim()
      const tabela = String(lancamento.codigo_tabela || '')
      const chave = codigo ? `${tabela}::${codigo}` : `sem-codigo::${lancamento.id}`
      if (!grupos.has(chave)) {
        grupos.set(chave, { ...lancamento, _agrupadoVisual: true, _itensOriginais: [lancamento], quantidade: Number(lancamento.quantidade || 0), valor_total: Number(lancamento.valor_total || 0), _valorPonderado: Number(lancamento.valor_unitario || 0) * Number(lancamento.quantidade || 0) })
      } else {
        const grupo = grupos.get(chave)
        grupo._itensOriginais.push(lancamento)
        grupo.quantidade += Number(lancamento.quantidade || 0)
        grupo.valor_total += Number(lancamento.valor_total || 0)
        grupo._valorPonderado += Number(lancamento.valor_unitario || 0) * Number(lancamento.quantidade || 0)
      }
    }
    return [...grupos.values()].map(grupo => ({
      ...grupo,
      valor_unitario: grupo.quantidade ? grupo._valorPonderado / grupo.quantidade : 0,
      _quantidadeLancamentos: grupo._itensOriginais.length,
    }))
  }, [linhasLancamento, agruparLancamentosCodigo])

  const iniciarEdicao = (i) => setEdicaoItem({id:i.id,guiaId:selecionada.id,codigo:i.codigo_procedimento,descricao:i.descricao,quantidadeAnterior:String(i.quantidade),quantidade:String(i.quantidade),valorUnitario:Number(i.valor_unitario||0),consolidado:Boolean(i.metadata?.origem_item_guia_id||i.metadata?.consolidacao_tiss),horaFinal:String(i.metadata?.hora_final||'').slice(0,5),via:i.via_acesso||'',tecnica:i.tecnica_utilizada||'',grau:i.metadata?.grau_participacao||'',unidade:i.unidade_medida||'',despesa:i.tipo_lancamento==='outra_despesa'})
  const salvarEdicao = async (event) => {
    event.preventDefault()
    if(!edicaoItem||!guiaEditavel||edicaoItem.guiaId!==selecionada.id||salvandoItem)return
    setSalvandoItem(true)
    try {
      const {data,error}=await supabase.rpc('clinica_editar_quantidade_item_faturamento',{p_tenant_id:tenantAtual.id,p_guia_id:selecionada.id,p_item_id:edicaoItem.id,p_quantidade_anterior:Number(edicaoItem.quantidadeAnterior),p_quantidade:Number(edicaoItem.quantidade),p_hora_final:edicaoItem.horaFinal||null,p_via_acesso:edicaoItem.via||null,p_tecnica_utilizada:edicaoItem.tecnica||null,p_grau_participacao:edicaoItem.grau||null,p_unidade_medida:edicaoItem.unidade||null})
      if(error)throw error
      if(!data?.id)throw new Error('A alteração não foi confirmada.')
      setItens(old=>old.map(i=>i.id===data.id?data:i));setEdicaoItem(null);await carregar();notify.success('Lançamento atualizado. Quantidade, preço contratual e saldo conferidos pelo banco.')
    }catch(error){notify.error(error.message||'Não foi possível editar o lançamento.')}finally{setSalvandoItem(false)}
  }
  const abrirLancamento = (tipo, origem=null) => {
    if(!guiaEditavel)return
    const categoria=origem ? TISS_OUTRAS_DESPESAS_CATEGORIAS.find(c=>c.codigoDespesa===origem.codigo_despesa)?.value||'taxa_aluguel' : filtroDespesa==='todos'?'taxa_aluguel':filtroDespesa
    setLancamentoTipo(tipo);setDespesaCategoria(categoria);setLancamentosTab(tipo);setTussResultados([]);setTussErro('');setPrecificacao(null);setPrecificacaoErro('')
    const base=criarItemLancamento({tipo,categoria})
    if(origem){
      const code=String(origem.codigo_procedimento), desc=origem.descricao||''
      setItem({...base,codigoTabela:String(origem.codigo_tabela).padStart(2,'0'),codigoProcedimento:code,descricao:desc,quantidade:String(origem.quantidade),profissionalId:origem.profissional_id||'',cbo:origem.cbo||'',unidadeMedida:origem.unidade_medida||'',dataExecucao:localDateTimeInput(origem.data_execucao),horaFinal:String(origem.metadata?.hora_final||'').slice(0,5),viaAcesso:origem.via_acesso||'',tecnicaUtilizada:origem.tecnica_utilizada||'',grauParticipacao:origem.metadata?.grau_participacao||'',reducaoAcrescimo:String(origem.reducao_acrescimo||1)})
      setTussSelecionado({codigo:code,descricao:desc});setTussBusca(code+' · '+desc)
    }else{setItem(base);setTussSelecionado(null);setTussBusca('')}
    setItemModal(true)
  }

  const operadoras = useMemo(
    () => [...new Set(guias.map((g) => g.convenio_nome).filter(Boolean))].sort(),
    [guias]
  )

  const filtradas = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return guias.filter((g) => {
      if(pacienteQuery&&g.paciente_id!==pacienteQuery)return false
      const matchesSearch = !termo || [
        g.paciente_nome, g.numero_guia_prestador, g.convenio_nome,
        g.profissional_nome, g.codigo_atendimento
      ].filter(Boolean).join(' ').toLowerCase().includes(termo)
      if (!matchesSearch) return false
      if (operadora && g.convenio_nome !== operadora) return false
      if (status && g.status !== status) return false
      return true
    })
  }, [guias, busca, operadora, status,pacienteQuery])

  // Selecionar todas considera todas as páginas da filtragem atual,
  // mas nunca inclui guias que já estão liberadas ou vinculadas a lote.
  const guiasLiberaveis = useMemo(
    () => filtradas.filter((guia) => ['rascunho', 'pendencia'].includes(guia.status)),
    [filtradas],
  )
  const idsLiberaveis = useMemo(() => new Set(guiasLiberaveis.map((guia) => guia.id)), [guiasLiberaveis])
  const guiasMarcadasAtuais = useMemo(
    () => guiasLiberaveis.filter((guia) => guiasMarcadas.includes(guia.id)),
    [guiasLiberaveis, guiasMarcadas],
  )
  const todasMarcadas = guiasLiberaveis.length > 0
    && guiasMarcadasAtuais.length === guiasLiberaveis.length

  // Impede que filtros trocados ou atualização de dados liberem guias ocultas.
  useEffect(() => {
    setGuiasMarcadas((anteriores) => {
      const atuais = anteriores.filter((id) => idsLiberaveis.has(id))
      return atuais.length === anteriores.length ? anteriores : atuais
    })
  }, [idsLiberaveis])

  const alternarMarcacaoGuia = (guia, marcada) => {
    if (liberandoGuias || !idsLiberaveis.has(guia.id)) return
    setGuiasMarcadas((anteriores) => marcada
      ? [...new Set([...anteriores, guia.id])]
      : anteriores.filter((id) => id !== guia.id))
  }

  const marcarTodasGuiasFiltradas = (marcar) => {
    if (liberandoGuias) return
    setGuiasMarcadas(marcar ? guiasLiberaveis.map((guia) => guia.id) : [])
  }

  const pendenciasSelecionada = selecionada ? [
    ...avaliarPendenciasGuia({
      ...selecionada,
      numero_guia_prestador: cab.numeroGuiaPrestador || selecionada.numero_guia_prestador,
      tiss_tipo_atendimento: cab.tissTipoAtendimento,
      tiss_indicador_acidente: cab.tissIndicadorAcidente,
      tiss_tipo_consulta: cab.tissTipoConsulta,
      tiss_motivo_encerramento: cab.tissMotivoEncerramento,
      tiss_cobertura_especial: cab.tissCoberturaEspecial,
      tiss_regime_atendimento: cab.tissRegimeAtendimento,
      tiss_saude_ocupacional: cab.tissSaudeOcupacional,
      atendimento_rn: cab.atendimentoRn === 'S',
      tem_itens: itens.length > 0,
    }),
    ...(itens.some((guiaItem) => ['pendente', 'negado', 'cancelado'].includes(guiaItem?.metadata?.autorizacao_status))
      ? ['Autorização de procedimento pendente']
      : []),
  ] : []

  const formatBytes = (value) => {
    const bytes = Number(value || 0)
    if (!bytes) return 'Tamanho não informado'
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  }

  const lotesHistorico = useMemo(
    () => lotes.filter((lote) => ['enviado', 'protocolado', 'processado'].includes(lote.status)),
    [lotes]
  )
  const lotesRejeitados = useMemo(
    () => lotes.filter((lote) => lote.status === 'rejeitado'),
    [lotes]
  )

  const salvarCabecalho = async () => {
    if (!selecionada || !guiaEditavel) return
    try {
      await atualizarDadosTissAtendimentoClinica({
        tenantId: tenantAtual.id,
        atendimentoId: selecionada.atendimento_id,
        dados: cab,
      })
      await atualizarGuiaClinica({
        tenantId: tenantAtual.id,
        guiaId: selecionada.id,
        patch: cab,
      })
      await carregar()
      notify.success('Dados do Atendimento e da guia TISS atualizados.')
    } catch (error) {
      notify.error(error.message || 'Falha ao atualizar guia.')
    }
  }

  const adicionarItem = async (event) => {
    event.preventDefault()
    if (!selecionada || !guiaEditavel || salvandoItem) return

    if (lancamentoTipo === 'outra_despesa' && selecionada.tipo_guia !== 'SP_SADT') {
      await clinicWarning(
        'Outra despesa exige SP/SADT',
        'O Anexo de Outras Despesas é vinculado à guia SP/SADT no produto ambulatorial.'
      )
      return
    }

    if (dadosDespesaPendente) {
      await clinicWarning('Dados da despesa em carregamento', 'Aguarde a consulta do cadastro e da tabela vigente.')
      return
    }

    if (lancamentoTipo === 'outra_despesa' && !item.unidadeMedida) {
      await clinicWarning('Unidade de medida obrigatória', 'Selecione a unidade TISS 60 utilizada nesta despesa.')
      return
    }

    if (!tussSelecionado || tussSelecionado.codigo !== item.codigoProcedimento) {
      await clinicWarning(
        lancamentoTipo === 'outra_despesa' ? 'Selecione uma despesa TUSS' : 'Selecione um procedimento TUSS',
        lancamentoTipo === 'outra_despesa'
          ? `Use a busca da TUSS ${item.codigoTabela} e selecione um item da categoria escolhida.`
          : 'Use a busca da TUSS 22 e selecione o procedimento antes de adicionar o item à guia.'
      )
      return
    }

    if (!precificacao || precificacaoErro) {
      await clinicWarning(
        'Preço contratado não disponível',
        precificacaoErro || 'Aguarde o cálculo automático pela tabela comercial vigente.'
      )
      return
    }

    setSalvandoItem(true)
    try {
      const prof = profissionais.find((p) => p.id === item.profissionalId)
      const lancado = await adicionarItemGuiaClinica({
        tenantId: tenantAtual.id,
        guiaId: selecionada.id,
        item: { ...item, cbo: item.cbo || prof?.cbo || '' }
      })
      setItem(criarItemLancamento({ tipo: lancamentoTipo, categoria: despesaCategoria }))
      setTussBusca('')
      setTussResultados([])
      setTussErro('')
      setTussSelecionado(null)
      setItens(await listarItensGuiaClinica({ tenantId: tenantAtual.id, guiaId: selecionada.id }))
      setItemModal(false)
      await carregar()

      if (lancado?.autorizacao_lancamento?.status === 'pendente') {
        await clinicWarning(
          'Procedimento incluído com pendência',
          lancado.autorizacao_lancamento.mensagem || 'A autorização do procedimento deve ser regularizada antes do faturamento.'
        )
      } else {
        const saldo = lancado?.autorizacao_lancamento?.saldo_depois
        await clinicSuccess(
          lancamentoTipo === 'outra_despesa' ? 'Outra despesa incluída!' : 'Procedimento incluído!',
          lancamentoTipo === 'outra_despesa'
            ? `Valor calculado pela tabela vigente: ${money(lancado.valor_total)}.`
            : saldo === null || saldo === undefined
              ? `O item TUSS foi adicionado pelo valor contratado de ${money(lancado.valor_total)}.`
              : `O item TUSS foi adicionado e o saldo autorizado restante é ${saldo}.`
        )
      }
    } catch (error) {
      notify.error(error.message || 'Falha ao incluir procedimento.')
    } finally {setSalvandoItem(false)}
  }

  const imprimirGuiaSelecionada = async () => {
    if (!selecionada?.id || !tenantAtual?.id) return
    const janela = window.open('', '_blank')
    if (janela) {
      janela.document.write('<title>Preparando guia TISS...</title><p style="font-family:Arial,sans-serif;padding:24px">Preparando guia TISS para impressão...</p>')
    }
    setImprimindoGuia(true)
    try {
      const resultado = await gerarGuiaTissPdfClinica({
        tenantId: tenantAtual.id,
        guiaId: selecionada.id,
        modo: 'imprimir',
        janela,
      })
      if (resultado?.popupBloqueado) {
        notify.success('O navegador bloqueou a janela de impressão. O PDF da guia foi baixado automaticamente.')
      }
    } catch (error) {
      if (janela && !janela.closed) janela.close()
      notify.error(error.message || 'Não foi possível gerar a guia TISS para impressão.')
    } finally {
      setImprimindoGuia(false)
    }
  }

  const marcarPronta = async () => {
    if (!selecionada || !guiaEditavel) return
    if (grupoDaGuia(selecionada.id)) { await clinicWarning('Sessões da mesma autorização','Reúna as sessões elegíveis desta autorização antes de liberar a guia. Confira o grupo na listagem.'); return }
    if (pendenciasSelecionada.length) {
      await clinicWarning('Existem pendências na guia', pendenciasSelecionada.join(' · '))
      return
    }
    const ok = await clinicConfirm({
      title: 'Liberar guia para lote?',
      text: 'A guia ficará disponível para composição de lote TISS.',
      confirmText: 'Liberar guia',
      icon: 'question',
    })
    if (!ok) return
    try {
      // O trigger de pronta_envio valida os dados persistidos do atendimento.
      // Salva primeiro o atendimento TISS e só depois muda o status da guia.
      await atualizarDadosTissAtendimentoClinica({
        tenantId: tenantAtual.id,
        atendimentoId: selecionada.atendimento_id,
        dados: cab,
      })
      await atualizarGuiaClinica({
        tenantId: tenantAtual.id,
        guiaId: selecionada.id,
        patch: { ...cab, status: 'pronta_envio' }
      })
      await carregar()
      await clinicSuccess('Guia liberada para lote!', 'A guia está disponível para o fechamento TISS.')
    } catch (error) {
      setEditorTab('cabecalho')
      await clinicWarning(
        'Não foi possível liberar a guia',
        error.message || 'Revise os Dados do Atendimento TISS e tente novamente.'
      )
    }
  }

  const consolidarGuiasMarcadas = async () => {
    if (!tenantAtual?.id || consolidandoGuias || liberandoGuias || guiasMarcadasAtuais.length < 2) return
    if (!dataAutorizacaoConsolidacao) {
      notify.error('Informe a data efetiva da autorização.')
      return
    }
    const total = guiasMarcadasAtuais.length
    const confirma = await clinicConfirm({
      title: `Consolidar ${total} guias em uma SP/SADT?`,
      text: 'A consolidação exige o mesmo beneficiário, convênio, unidade, versão XSD TISS, cabeçalho e autorização válida. Cada sessão manterá sua linha e profissional. As guias originais ficarão canceladas para auditoria e nenhuma cobrança será enviada.',
      confirmText: 'Consolidar SP/SADT',
      icon: 'warning',
    })
    if (!confirma) return
    setConsolidandoGuias(true)
    try {
      const resultado = await consolidarGuiasSadtClinica({
        tenantId: tenantAtual.id,
        guiaIds: guiasMarcadasAtuais.map((guia) => guia.id),
        dataAutorizacao: dataAutorizacaoConsolidacao,
      })
      setGuiasMarcadas([])
      setSelecionada(null)
      await carregar()
      await clinicSuccess(
        'Guia SP/SADT consolidada!',
        `${resultado.guias_origem} atendimentos reunidos na guia ${resultado.numero_guia_prestador}, com ${resultado.itens_total} itens, total de ${money(resultado.valor_total)}. Padrão TISS ${resultado.versao_tiss}. XML ainda precisa da validação XSD da versão antes de eventual transmissão.`,
      )
    } catch (error) {
      await clinicWarning('Não foi possível consolidar as guias', error.message || 'Verifique os critérios TISS, os dados dos profissionais e a autorização.')
    } finally {
      setConsolidandoGuias(false)
    }
  }

  const liberarGuiasMarcadas = async () => {
    if (liberandoGuias || !tenantAtual?.id || !guiasMarcadasAtuais.length) return
    if (guiasMarcadasAtuais.some(g=>grupoDaGuia(g.id))) { await clinicWarning('Sessões da mesma autorização','Consolide primeiro os grupos identificados. Nenhuma guia foi liberada.');return }
    const total = guiasMarcadasAtuais.length
    const confirmado = await clinicConfirm({
      title: `Liberar ${total} guia(s) para lote?`,
      text: 'Serão liberadas apenas as guias selecionadas e elegíveis na filtragem atual. Todas serão validadas individualmente; guias com pendência permanecerão sem liberação.',
      confirmText: `Liberar ${total} guia(s)`,
      icon: 'question',
    })
    if (!confirmado) return

    setLiberandoGuias(true)
    setProgressoLiberacao({ concluidas: 0, total })
    try {
      const resultado = await liberarGuiasParaLoteClinica({
        tenantId: tenantAtual.id,
        guias: guiasMarcadasAtuais,
        onProgress: setProgressoLiberacao,
      })
      setGuiasMarcadas([])
      await carregar()

      if (resultado.falhas.length) {
        const detalhes = resultado.falhas.slice(0, 5)
          .map((falha) => `Guia ${falha.numero}: ${falha.motivo}`)
          .join(' · ')
        await clinicWarning(
          'Liberação parcial das guias',
          `${resultado.liberadas.length} liberada(s) e ${resultado.falhas.length} com pendência. ${detalhes}${resultado.falhas.length > 5 ? ' · Confira as demais guias na lista.' : ''}`,
        )
      } else {
        await clinicSuccess(
          'Guias liberadas para lote!',
          `${resultado.liberadas.length} guia(s) ficaram disponíveis em Lotes TISS. Nenhum lote foi enviado à operadora.`,
        )
      }
    } catch (error) {
      notify.error(error.message || 'Falha na liberação das guias selecionadas.')
    } finally {
      setLiberandoGuias(false)
      setProgressoLiberacao(null)
    }
  }

  const competencia = new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })

  return (
    <ClinicPage className="md:p-4">
      <ClinicPageHeader
        title="Faturamento TISS"
        description="Revise guias, resolva pendências e prepare lotes com o contexto da competência e da unidade sempre visível."
        icon={SlidersHorizontal}
        eyebrow="Clínica › Faturamento"
        meta={<ClinicStatusBadge tone="sky">{unidadeAtual?.nome || 'Todas as unidades'}</ClinicStatusBadge>}
        actions={<Link to="/clinica/lotes-tiss" className={clinicPrimaryButtonClass}><Plus className="h-4 w-4" />Novo lote TISS</Link>}
      />

      {pacienteQuery&&<div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs font-semibold text-blue-800">Guias do paciente selecionado · lotes permanecem no escopo da unidade <Link to="/clinica/faturamento-tiss" className={clinicSecondaryButtonClass}>Ver todos</Link><ClinicPatientLinks pacienteId={pacienteQuery} exclude={['faturamento']} compact/></div>}
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <div className="rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-indigo-50 p-4 shadow-[0_7px_24px_rgba(15,23,42,0.04)]">
          <div className="flex items-center gap-2 text-blue-700">
            <CalendarDays className="h-4 w-4" />
            <p className="text-[10px] font-extrabold uppercase tracking-[0.12em]">Competência</p>
          </div>
          <p className="mt-3 truncate text-xl font-extrabold capitalize tracking-[-0.02em] text-slate-950">{competencia}</p>
          <p className="mt-1 text-[10px] text-slate-500">contexto atual de faturamento</p>
        </div>
        <ClinicMetricCard label="Guias no período" value={stats.total} icon={FileText} tone="sky" />
        <ClinicMetricCard label="Liberadas para lote" value={stats.prontas} icon={CheckCircle2} tone="emerald" />
        <ClinicMetricCard label="Com pendências" value={stats.pendentes} icon={AlertTriangle} tone="amber" />
        <ClinicMetricCard label="Não liberadas" value={stats.naoLiberadas} icon={Layers3} tone="violet" />
      </section>

      <ClinicTabs
        value={tab}
        onChange={setTab}
        items={[
          { value:'guias', label:'Guias para faturamento', icon:FileText, count:stats.total },
          { value:'auditoria', label:'Auditoria pré-faturamento', icon:ShieldCheck },
          { value:'fechamento', label:'Fechamento de competência', icon:FileCheck2 },
          { value:'lotes', label:'Lotes TISS', icon:Layers3, count:lotes.length },
          { value:'historico', label:'Histórico de envios', icon:History },
          { value:'rejeicoes', label:'Rejeições e glosas', icon:XCircle },
          { value:'config', label:'Configurações', icon:Settings2 },
        ]}
      />

      {tab !== 'guias' ? (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_3px_16px_rgba(15,23,42,0.035)]">
          {tab === 'auditoria' && <CentralAuditoriaPreFaturamento
            key={[tenantAtual?.id,unidadeAtual?.id,pacienteQuery,prazoQuery].join(':')}
            prazoInicial={prazoQuery} tenantId={tenantAtual?.id} unidadeId={unidadeAtual?.id || null} pacienteId={pacienteQuery || null}
            onAbrirGuia={(g,aba)=>{setSelecionada(g);setEditorTab(aba);setBuscaLancamento('');setFiltroDespesa('todos');setTab('guias');setGuiaAberta(true)}}
          />}
          {tab === 'fechamento' && <CentralFechamentoClinica key={[tenantAtual?.id,unidadeAtual?.id,pacienteQuery].join(':')} tenantId={tenantAtual?.id} unidadeId={unidadeAtual?.id || null} pacienteId={pacienteQuery || null}/>}
          {tab === 'lotes' && (
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 p-4">
                <div><h2 className="text-sm font-bold text-slate-900">Lotes TISS</h2><p className="mt-1 text-xs text-slate-500">Acompanhe elaboração, envio, protocolo e processamento.</p></div>
                <Link to="/clinica/lotes-tiss" className={clinicPrimaryButtonClass}><Layers3 className="h-4 w-4" />Abrir gestão de lotes</Link>
              </div>
              {lotes.length ? <div className="divide-y divide-slate-100">{lotes.slice(0,12).map((lote) => <div key={lote.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition hover:bg-slate-50"><div><p className="text-xs font-bold text-slate-900">Lote #{lote.numero_lote}</p><p className="mt-1 text-[10px] text-slate-500">{lote.convenios?.nome || 'Operadora'} · competência {lote.competencia || '—'} · TISS {lote.versao_tiss}</p></div><div className="flex items-center gap-3"><strong className="text-xs text-slate-800">{money(lote.valor_total)}</strong><ClinicStatusBadge tone={lotTone[lote.status] || 'slate'}>{lote.status}</ClinicStatusBadge></div></div>)}</div> : <ClinicEmptyState title="Nenhum lote TISS" description="As guias liberadas podem ser agrupadas em um novo lote." icon={Layers3} />}
            </div>
          )}
          {tab === 'historico' && (
            <div>
              <div className="border-b border-slate-100 p-4"><h2 className="text-sm font-bold text-slate-900">Histórico de envios</h2><p className="mt-1 text-xs text-slate-500">Lotes efetivamente enviados, protocolados ou processados.</p></div>
              {lotesHistorico.length ? <div className="divide-y divide-slate-100">{lotesHistorico.map((lote) => <div key={lote.id} className="grid gap-2 px-4 py-3 md:grid-cols-[1fr_160px_140px_auto] md:items-center"><div><p className="text-xs font-bold text-slate-900">Lote #{lote.numero_lote}</p><p className="mt-1 text-[10px] text-slate-500">{lote.convenios?.nome || 'Operadora'} · protocolo {lote.protocolo || 'aguardando retorno'}</p></div><span className="text-xs text-slate-600">{lote.data_envio ? new Date(lote.data_envio).toLocaleString('pt-BR') : 'Envio sem data registrada'}</span><strong className="text-xs text-slate-800">{money(lote.valor_total)}</strong><ClinicStatusBadge tone={lotTone[lote.status] || 'slate'}>{lote.status}</ClinicStatusBadge></div>)}</div> : <ClinicEmptyState title="Nenhum envio realizado" description="Quando um lote for transmitido ou registrado no portal, ele aparecerá aqui." icon={History} />}
            </div>
          )}
          {tab === 'rejeicoes' && (
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 p-4"><div><h2 className="text-sm font-bold text-slate-900">Rejeições e glosas</h2><p className="mt-1 text-xs text-slate-500">Lotes rejeitados e acesso à central de glosas e recursos.</p></div><Link to="/clinica/glosas-recursos" className={clinicSecondaryButtonClass}><XCircle className="h-4 w-4" />Abrir central</Link></div>
              {lotesRejeitados.length ? <div className="divide-y divide-slate-100">{lotesRejeitados.map((lote) => <div key={lote.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"><div><p className="text-xs font-bold text-slate-900">Lote #{lote.numero_lote}</p><p className="mt-1 text-[10px] text-slate-500">{lote.convenios?.nome || 'Operadora'} · protocolo {lote.protocolo || '—'}</p></div><ClinicStatusBadge tone="rose">Rejeitado</ClinicStatusBadge></div>)}</div> : <ClinicEmptyState title="Nenhum lote rejeitado" description="Não existem lotes rejeitados carregados nesta unidade." icon={FileCheck2} />}
            </div>
          )}
          {tab === 'config' && (
            <div className="grid gap-3 p-4 md:grid-cols-2">
              <Link to="/clinica/convenios" className="group rounded-xl border border-slate-200 p-4 transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"><div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Settings2 className="h-5 w-5 transition-transform group-hover:rotate-12" /></div><div><p className="text-sm font-bold text-slate-900">Configuração por convênio</p><p className="mt-1 text-xs text-slate-500">Versão TISS, modo de envio, prazos e regras da operadora.</p></div></div></Link>
              <Link to="/clinica/configuracoes" className="group rounded-xl border border-slate-200 p-4 transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"><div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600"><SlidersHorizontal className="h-5 w-5 transition-transform group-hover:rotate-12" /></div><div><p className="text-sm font-bold text-slate-900">Configurações da Clínica</p><p className="mt-1 text-xs text-slate-500">Numeração, validação, comportamento e preferências operacionais.</p></div></div></Link>
            </div>
          )}
        </section>
      ) : (
        <>
          <section className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-[0_8px_28px_rgba(15,23,42,0.045)] xl:flex-row xl:items-center">
            <div className="min-w-0 flex-1">
              <ClinicSearch value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por paciente, nº da guia, operadora ou procedimento..." />
            </div>
            <div className="min-w-[210px]">
              <ClinicCombobox
                value={operadora || 'todas'}
                onChange={(value) => setOperadora(value === 'todas' ? '' : value)}
                placeholder="Todas as operadoras"
                searchPlaceholder="Buscar operadora..."
                options={[{ value:'todas', label:'Todas as operadoras' }, ...operadoras.map((nome) => ({ value:nome, label:nome }))]}
              />
            </div>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700">
              <option value="">Todos os status</option>
              <option value="rascunho">Não liberada</option>
              <option value="pendencia">Pendente</option>
              <option value="pronta_envio">Liberada</option>
            </select>
            <div className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-3 text-xs text-slate-600">
              <CalendarDays className="h-4 w-4 text-slate-400" />Competência atual
            </div>
            <button type="button" onClick={() => { setBusca(''); setOperadora(''); setStatus('') }} disabled={!busca && !operadora && !status} className={clinicSecondaryButtonClass}><FilterX className="h-4 w-4" />Limpar filtros</button>
          </section>

          {agrupamentoErro && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Consulta de grupos indisponível: {agrupamentoErro}. Confira as autorizações manualmente.</p>}
          {gruposAutorizacao.length>0 && <section className="rounded-xl border border-blue-200 bg-white p-4 space-y-3">
            <div><h2 className="font-bold text-slate-900">Sessões da mesma autorização</h2><p className="text-xs text-slate-500">Grupos sugeridos das guias abertas carregadas. Confirme as sessões efetivamente realizadas, a data e o saldo antes de consolidar.</p></div>
            <div className="grid gap-2 lg:grid-cols-2">{gruposAutorizacao.map(g=><div key={g.key} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"><div><p className="text-sm font-semibold">{g.guias[0].paciente_nome}</p><p className="text-xs text-slate-600">{g.guias[0].convenio_nome} · Autorização {g.numero} · {g.guias.length} guias · {money(g.guias.reduce((n,row)=>n+Number(row.valor_total||0),0))}</p>{!grupoElegivel(g)&&<p className="text-xs text-amber-700">Requer conferência de guias e autorizações.</p>}</div><button type="button" className={clinicSecondaryButtonClass} disabled={!grupoElegivel(g)||loading||consolidandoGuias||liberandoGuias} onClick={()=>prepararGrupo(g)}><Layers3 className="h-4 w-4"/>Reunir sessões</button></div>)}</div>
          </section>}
          <div className="space-y-3">
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_3px_16px_rgba(15,23,42,0.035)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-3 py-3">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    aria-label="Selecionar todas as guias filtradas elegíveis"
                    checked={todasMarcadas}
                    ref={(elemento) => { if (elemento) elemento.indeterminate = guiasMarcadasAtuais.length > 0 && !todasMarcadas }}
                    disabled={liberandoGuias || guiasLiberaveis.length === 0}
                    onChange={(evento) => marcarTodasGuiasFiltradas(evento.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#0757f2] disabled:opacity-40"
                  />
                  <span>Selecionar todas</span>
                  <span className="font-normal text-slate-500">({guiasLiberaveis.length} elegíveis nos filtros)</span>
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-1 text-xs font-semibold text-slate-600">
                    Data da autorização
                    <input type="date" aria-label="Data da autorização da guia consolidada"
                      value={dataAutorizacaoConsolidacao}
                      disabled={consolidandoGuias || liberandoGuias}
                      onChange={(evento) => setDataAutorizacaoConsolidacao(evento.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs" />
                  </label>
                  <button type="button" onClick={consolidarGuiasMarcadas}
                    disabled={consolidandoGuias || liberandoGuias || guiasMarcadasAtuais.length < 2 || !dataAutorizacaoConsolidacao}
                    className={clinicPrimaryButtonClass}>
                    {consolidandoGuias ? <Loader2 className="h-4 w-4 animate-spin" /> : <Layers3 className="h-4 w-4" />}
                    Consolidar SP/SADT ({guiasMarcadasAtuais.length})
                  </button>
                </div>
                <button
                  type="button"
                  onClick={liberarGuiasMarcadas}
                  disabled={liberandoGuias || guiasMarcadasAtuais.length === 0}
                  className={clinicSuccessButtonClass}
                >
                  {liberandoGuias ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  {liberandoGuias
                    ? `Liberando ${progressoLiberacao?.concluidas || 0}/${progressoLiberacao?.total || 0}`
                    : `Liberar selecionadas para lote (${guiasMarcadasAtuais.length})`}
                </button>
                <p className="w-full text-[10px] text-slate-500">
                  A seleção inclui todas as páginas filtradas. Para consolidar: mesmo beneficiário, autorização, unidade, tipo e versão TISS. As guias originais são preservadas como canceladas.
                </p>
              </div>
              <ClinicDataTable
                data={filtradas}
                loading={loading}
                loadingLabel="Carregando guias..."
                emptyTitle="Nenhuma guia encontrada"
                emptyDescription="Não há guias com os filtros selecionados."
                emptyIcon={FileText}
                minWidth="780px"
                pageSize={10}
                initialSort={{ key:'created_at', direction:'desc' }}
                onRowClick={(g)=>{ setSelecionada(g); setEditorTab('procedimentos'); setBuscaLancamento(''); setFiltroDespesa('todos'); setGuiaAberta(true) }}
                rowClassName={(g)=>guiasMarcadas.includes(g.id)?'bg-blue-50/70':selecionada?.id===g.id?'bg-slate-50/70':''}
                columns={[
                  {
                    key:'selecionada',
                    header: (
                      <input
                        type="checkbox"
                        aria-label="Selecionar todas as guias elegíveis da listagem filtrada"
                        checked={todasMarcadas}
                        ref={(elemento) => { if (elemento) elemento.indeterminate = guiasMarcadasAtuais.length > 0 && !todasMarcadas }}
                        disabled={liberandoGuias || guiasLiberaveis.length === 0}
                        onChange={(evento) => marcarTodasGuiasFiltradas(evento.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-[#0757f2] disabled:opacity-40"
                      />
                    ),
                    sortable:false, className:'w-10',
                    cell:(guia) => (
                      <input
                        type="checkbox"
                        aria-label={`Selecionar guia ${guia.numero_guia_prestador || guia.codigo_atendimento || guia.id}`}
                        checked={guiasMarcadas.includes(guia.id)}
                        disabled={liberandoGuias || !['rascunho', 'pendencia'].includes(guia.status)}
                        onClick={(evento) => evento.stopPropagation()}
                        onKeyDown={(evento) => evento.stopPropagation()}
                        onChange={(evento) => alternarMarcacaoGuia(guia, evento.target.checked)}
                        className="h-4 w-4 cursor-pointer rounded border-slate-300 text-[#0757f2] disabled:cursor-not-allowed disabled:opacity-30"
                      />
                    ),
                  },
                  { key:'paciente_nome', header:'Paciente', cell:(g)=><div className="flex items-center gap-2"><div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[9px] font-bold text-[#0757f2]">{(g.paciente_nome||'?').slice(0,2).toUpperCase()}</div><div className="min-w-0"><p className="truncate text-xs font-semibold text-slate-900">{g.paciente_nome}</p><p className="text-[9px] text-slate-400">{g.codigo_atendimento}</p></div></div> },
                  { key:'numero_guia_prestador', header:'Nº da guia', className:'text-xs text-slate-600', cell:(g)=>g.numero_guia_prestador||'Pendente' },
                  { key:'convenio_nome', header:'Operadora', className:'text-xs text-slate-600' },
                  { key:'valor_total', header:'Valor (R$)', className:'text-xs font-semibold text-slate-800', cell:(g)=>money(g.valor_total) },
                  { key:'status', header:'Status', sortValue:(g)=>avaliarPendenciasGuia(g).length?`alerta-${g.status}`:g.status, cell:(g)=>{const pend=avaliarPendenciasGuia(g);return <ClinicStatusBadge tone={pend.length?'amber':statusTone[g.status]||'slate'}>{pend.length?'Com alerta':statusLabel(g.status)}</ClinicStatusBadge>} },
                  { key:'autorizacao', header:'Autorização', cell:(g)=>autorizacoesGuias[g.id]?.numero||g.numero_guia_operadora||'—' },
                  { key:'menu', header:'Ações', sortable:false, cell:(g)=> <button type="button" className={clinicSecondaryButtonClass} onClick={(e)=>{e.stopPropagation();setSelecionada(g);setEditorTab('procedimentos');setBuscaLancamento('');setFiltroDespesa('todos');setGuiaAberta(true)}}><Pencil className="h-4 w-4"/>Abrir guia</button> },
                ]}
              />
            </section>

            <ClinicDrawer open={guiaAberta && Boolean(selecionada) && (!pacienteQuery||selecionada.paciente_id===pacienteQuery)} onOpenChange={setGuiaAberta} title={'Guia '+(selecionada?.numero_guia_prestador||'TISS')} description={[selecionada?.paciente_nome,selecionada?.convenio_nome,selecionada?.tipo_guia].filter(Boolean).join(' · ')} wide width="max-w-[1600px]">
              {!selecionada ? <ClinicEmptyState title="Selecione uma guia" description="A revisão da guia aparecerá aqui." icon={FileText} /> : (
                <>
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <h2 className="text-sm font-bold text-slate-900">Revisão da guia TISS</h2>
                    <ClinicStatusBadge tone={pendenciasSelecionada.length ? 'amber' : 'emerald'}>{pendenciasSelecionada.length ? 'Com pendências' : selecionada.status === 'pronta_envio' ? 'Liberada para lote' : 'Pronta para revisão'}</ClinicStatusBadge>
                  </div>
                  <div className="px-3 pt-3 space-y-2">
                    <ClinicPatientLinks pacienteId={selecionada.paciente_id} exclude={['faturamento']} compact/>
                    <ClinicTabs value={editorTab} onChange={setEditorTab} items={[
                      { value:'cabecalho', label:'Cabeçalho', icon: FileText },
                      { value:'procedimentos', label:`Lançamentos (${itens.length})`, icon: FileCheck2 },
                      { value:'anexos', label:`Anexos (${anexos.length})`, icon: Paperclip },
                      { value:'historico', label:'Histórico', icon: History },
                    ]} />
                  </div>

                  <div className="p-4">
                    {editorTab === 'cabecalho' && (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-bold text-slate-900">Dados da guia <span className="ml-1 rounded-full bg-blue-50 px-2 py-1 text-[9px] text-[#0757f2]">TISS {selecionada.versao_tiss}</span></p>
                          <button type="button" onClick={salvarCabecalho} disabled={!guiaEditavel} className="inline-flex items-center gap-1 rounded-lg border border-blue-200 px-2 py-1.5 text-[10px] font-semibold text-[#0757f2]"><Save className="h-3 w-3" />Editar</button>
                        </div>
                        <div className="grid grid-cols-2 gap-x-5 gap-y-3 text-xs md:grid-cols-3">
                          <div><p className="text-[10px] text-slate-400">Nº da guia</p><input className="mt-1 w-full bg-transparent font-semibold text-slate-800 outline-none" value={cab.numeroGuiaPrestador} onChange={(e)=>setCab({...cab,numeroGuiaPrestador:e.target.value})} placeholder="Pendente" /></div>
                          <div><p className="text-[10px] text-slate-400">Tipo de guia</p><p className="mt-1 font-semibold text-slate-800">{selecionada.tipo_guia}</p></div>
                          <div><p className="text-[10px] text-slate-400">Operadora</p><p className="mt-1 font-semibold text-slate-800">{selecionada.convenio_nome}</p></div>
                          <div><p className="text-[10px] text-slate-400">Beneficiário</p><p className="mt-1 font-semibold text-slate-800">{selecionada.paciente_nome}</p><p className="text-[9px] text-slate-400">{selecionada.numero_carteira || ''}</p></div>
                          <div><p className="text-[10px] text-slate-400">Profissional solicitante</p><p className="mt-1 font-semibold text-slate-800">{selecionada.profissional_nome || '—'}</p><p className="text-[9px] text-slate-400">CBO {selecionada.cbo || '—'}</p></div>
                          <div><p className="text-[10px] text-slate-400">Caráter</p><p className="mt-1 font-semibold text-slate-800">{selecionada.carater_atendimento || '—'}</p></div>
                        </div>

                        <div className="rounded-xl border border-violet-100 bg-violet-50/40 p-3">
                          <p className="text-xs font-bold text-slate-900">Dados obrigatórios do faturamento TISS</p>
                          <p className="mt-1 text-[10px] text-slate-500">Esses campos são gravados no atendimento e usados na geração automática do XML.</p>
                          <div className="mt-3 grid gap-3 md:grid-cols-3">
                            <label className="space-y-1">
                              <span className="text-[10px] font-semibold text-slate-500">Indicador de acidente</span>
                              <select className={clinicFieldClass} value={cab.tissIndicadorAcidente} onChange={(e) => setCab({ ...cab, tissIndicadorAcidente: e.target.value })}>
                                <option value="">Selecione</option>
                                <option value="0">0 · Trabalho</option>
                                <option value="1">1 · Trânsito</option>
                                <option value="2">2 · Outros acidentes</option>
                                <option value="9">9 · Não acidente</option>
                              </select>
                            </label>
                            <label className="space-y-1">
                              <span className="text-[10px] font-semibold text-slate-500">Regime de atendimento</span>
                              <select className={clinicFieldClass} value={cab.tissRegimeAtendimento} onChange={(e) => setCab({ ...cab, tissRegimeAtendimento: e.target.value })}>
                                <option value="">Selecione</option>
                                <option value="01">01 · Ambulatorial</option>
                                <option value="02">02 · Domiciliar</option>
                                <option value="04">04 · Pronto-socorro</option>
                                <option value="05">05 · Telessaúde</option>
                              </select>
                            </label>
                            {selecionada.tipo_guia === 'CONSULTA' && (
                              <label className="space-y-1">
                                <span className="text-[10px] font-semibold text-slate-500">Tipo de consulta</span>
                                <select className={clinicFieldClass} value={cab.tissTipoConsulta} onChange={(e) => setCab({ ...cab, tissTipoConsulta: e.target.value })}>
                                  <option value="">Selecione</option>
                                  <option value="1">1 · Primeira</option>
                                  <option value="2">2 · Seguimento</option>
                                  <option value="3">3 · Pré-natal</option>
                                  <option value="4">4 · Por encaminhamento</option>
                                </select>
                              </label>
                            )}
                            {selecionada.tipo_guia === 'SP_SADT' && (
                              <label className="space-y-1">
                                <span className="text-[10px] font-semibold text-slate-500">Tipo de atendimento TISS</span>
                                <select className={clinicFieldClass} value={cab.tissTipoAtendimento} onChange={(e) => setCab({ ...cab, tissTipoAtendimento: e.target.value })}>
                                  <option value="">Selecione</option>
                                  <option value="01">01</option>
                                  <option value="02">02</option>
                                  <option value="03">03</option>
                                  <option value="04">04</option>
                                  <option value="08">08</option>
                                  <option value="09">09</option>
                                  <option value="10">10</option>
                                  <option value="13">13</option>
                                  <option value="23">23</option>
                                </select>
                              </label>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {editorTab === 'procedimentos' && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div><h3 className="font-bold text-slate-900">Lançamentos da guia</h3><p className="text-xs text-slate-500">Valores conforme contrato vigente. Guias liberadas ficam somente leitura.</p></div>
                          <button type="button" className={clinicPrimaryButtonClass} disabled={!guiaEditavel||detalheLoading} onClick={()=>abrirLancamento(lancamentosTab)}><Plus className="h-4 w-4"/>Novo lançamento</button>
                        </div>
                        <ClinicTabs value={lancamentosTab} onChange={(v)=>{setLancamentosTab(v);setFiltroDespesa('todos');setBuscaLancamento('')}} items={[
                          {value:'procedimento',label:'Procedimentos',count:itens.filter(i=>i.tipo_lancamento!=='outra_despesa').length,icon:FileCheck2},
                          {value:'outra_despesa',label:'Outras despesas',count:itens.filter(i=>i.tipo_lancamento==='outra_despesa').length,icon:FileText}
                        ]}/>
                        {lancamentosTab==='outra_despesa'&&<div className="flex flex-wrap gap-2">{[{value:'todos',label:'Todos'},...TISS_OUTRAS_DESPESAS_CATEGORIAS].map(c=><button key={c.value} type="button" onClick={()=>setFiltroDespesa(c.value)} className={'rounded-lg border px-3 py-2 text-xs font-semibold '+(filtroDespesa===c.value?'border-blue-200 bg-blue-50 text-blue-700':'border-slate-200 text-slate-600')}>{c.label}</button>)}</div>}
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                          <div><p className="text-xs font-bold text-slate-800">Visualização dos lançamentos</p><p className="text-[10px] text-slate-500">Agrupa somente para exibição; os lançamentos originais permanecem intactos.</p></div>
                          <button type="button" aria-pressed={agruparLancamentosCodigo} onClick={()=>setAgruparLancamentosCodigo(v=>!v)} className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition ${agruparLancamentosCodigo?'border-blue-300 bg-blue-50 text-blue-700':'border-slate-200 bg-white text-slate-600'}`}>
                            <Layers3 className="h-4 w-4"/>{agruparLancamentosCodigo?'Exibindo por código':'Unificar por código'}
                          </button>
                        </div>
                        <ClinicSearch value={buscaLancamento} onChange={e=>setBuscaLancamento(e.target.value)} placeholder="Buscar lançamento, código, descrição ou CBO..."/>
                        <ClinicDataTable data={linhasLancamentoExibidas} loading={detalheLoading} minWidth="1180px" pageSize={15} emptyTitle="Nenhum lançamento encontrado" columns={[
                          {key:'sequencia',header:'Seq.'},
                          {key:'data_execucao',header:'Execução',cell:i=>i.data_execucao?new Date(i.data_execucao).toLocaleDateString('pt-BR'):'—'},
                          {key:'hora_inicio',header:'Início',cell:i=>i.data_execucao?new Date(i.data_execucao).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):'—'},
                          {key:'hora_final',header:'Fim',cell:i=>i.metadata?.hora_final||'—'},
                          ...(lancamentosTab==='outra_despesa'?[{key:'tipo_despesa',header:'Classificação'},{key:'unidade_medida',header:'Unidade',cell:i=>TISS_UNIDADES_MEDIDA.find(u=>u.value===i.unidade_medida)?.label||i.unidade_medida||'—'}]:[]),
                          {key:'codigo_tabela',header:'Tabela',cell:i=>String(i.codigo_tabela||'').padStart(2,'0')},
                          {key:'codigo_procedimento',header:'Código'},
                          {key:'descricao',header:'Descrição',cell:i=><span className="block min-w-[190px] whitespace-normal">{i.descricao||'—'}</span>},
                          ...(lancamentosTab==='procedimento'?[{key:'profissional_id',header:'Executante',cell:i=>profissionais.find(p=>p.id===i.profissional_id)?.nome||'—'},{key:'cbo',header:'CBO'}]:[]),
                          {key:'quantidade',header:'Qtd.',cell:i=><span className={i._agrupadoVisual&&i._quantidadeLancamentos>1?'font-extrabold text-blue-700':''}>{Number(i.quantidade||0).toLocaleString('pt-BR')} {i._agrupadoVisual&&i._quantidadeLancamentos>1?<span className="ml-1 text-[9px] font-semibold text-slate-400">({i._quantidadeLancamentos} lançamentos)</span>:null}</span>},
                          {key:'valor_unitario',header:'Unitário',cell:i=>money(i.valor_unitario)},
                          {key:'valor_total',header:'Total',cell:i=><strong>{money(i.valor_total)}</strong>},
                          {key:'validacao',header:'Autorização',cell:i=><ClinicStatusBadge tone={i.metadata?.autorizacao_status==='autorizado'?'emerald':i.metadata?.autorizacao_status==='pendente'?'amber':'slate'}>{i.metadata?.autorizacao_status||'Não informada'}</ClinicStatusBadge>},
                          {key:'acoes',header:'Ações',sortable:false,cell:i=>i._agrupadoVisual&&i._quantidadeLancamentos>1?<button type="button" title="Ver lançamentos individuais" onClick={()=>setAgruparLancamentosCodigo(false)} className="rounded-lg border border-blue-200 bg-blue-50 px-2 py-1.5 text-[10px] font-bold text-blue-700">Ver itens ({i._quantidadeLancamentos})</button>:<div className="flex gap-1"><button type="button" title="Editar detalhes" aria-label="Editar detalhes" disabled={!guiaEditavel} className="rounded-lg border border-slate-200 p-2 text-blue-600 disabled:opacity-30" onClick={()=>iniciarEdicao(i)}><Pencil className="h-4 w-4"/></button><button type="button" title="Duplicar para novo lançamento" aria-label="Duplicar para novo lançamento" disabled={!guiaEditavel} className="rounded-lg border border-slate-200 p-2 text-slate-600 disabled:opacity-30" onClick={()=>abrirLancamento(i.tipo_lancamento==='outra_despesa'?'outra_despesa':'procedimento',i)}><Copy className="h-4 w-4"/></button></div>}
                        ]}/>
                        <div className="grid gap-3 md:grid-cols-[1fr_1fr]">
                          <div className="rounded-xl border border-slate-200 p-4"><h4 className="font-bold text-slate-900">Resumo financeiro</h4><div className="mt-3 space-y-2 text-sm"><div className="flex justify-between"><span>Procedimentos</span><strong>{money(totaisLancamentos.procedimentos)}</strong></div><div className="flex justify-between"><span>Outras despesas</span><strong>{money(totaisLancamentos.outrasDespesas)}</strong></div><div className="flex justify-between border-t pt-3 font-bold"><span>Total dos itens</span><span>{money(totaisLancamentos.total)}</span></div></div></div>
                          <div className="rounded-xl border border-slate-200 p-4"><h4 className="flex items-center gap-2 font-bold text-slate-900"><ShieldCheck className="h-4 w-4 text-blue-600"/>Conferência pré-faturamento</h4>{pendenciasSelecionada.length?<ul className="mt-2 space-y-1 text-xs text-amber-700">{pendenciasSelecionada.map((p,i)=><li key={i}>{p}</li>)}</ul>:<p className="mt-2 text-xs text-slate-600">Nenhuma pendência identificada nas validações atuais. Não substitui a validação XML.</p>}{grupoDaGuia(selecionada.id)&&<p className="mt-2 text-xs text-amber-700">Esta autorização possui outras guias abertas. Volte à lista para reunir sessões.</p>}</div>
                        </div>
                      </div>
                    )}

                    {editorTab === 'anexos' && (
                      detalheLoading ? <ClinicLoading label="Carregando anexos..." /> : anexos.length ? (
                        <div className="space-y-2">
                          {anexos.map((anexo) => <div key={anexo.id} className="flex items-start gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-blue-200 hover:bg-blue-50/30"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600"><Paperclip className="h-4 w-4" /></div><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold text-slate-900">{anexo.nome_arquivo}</p><p className="mt-1 text-[10px] text-slate-500">{anexo.categoria || 'Documento'} · {formatBytes(anexo.tamanho_bytes)} · {anexo.created_at ? new Date(anexo.created_at).toLocaleString('pt-BR') : 'sem data'}</p>{anexo.atendimento_codigo && <p className="mt-1 text-[10px] font-semibold text-indigo-600">Atendimento de origem: {anexo.atendimento_codigo}</p>}{anexo.descricao && <p className="mt-1 text-[10px] text-slate-600">{anexo.descricao}</p>}</div><button type="button" onClick={async () => { try { const tab = window.open('about:blank', '_blank'); const url = await criarUrlAssinadaAnexoClinica({ storagePath: anexo.storage_path, expiresIn: 300 }); if (tab) tab.location.href = url; else window.location.href = url } catch (error) { notify.error(error.message || 'Não foi possível abrir o anexo.') } }} className="shrink-0 rounded-lg border border-slate-200 px-3 py-2 text-[10px] font-bold text-blue-700 hover:bg-blue-50">Abrir</button></div>)}
                        </div>
                      ) : <ClinicEmptyState title="Nenhum anexo neste atendimento" description="Documentos anexados ao atendimento aparecerão automaticamente aqui." icon={Paperclip} />
                    )}
                    {editorTab === 'historico' && (
                      detalheLoading ? <ClinicLoading label="Carregando histórico..." /> : historicoGuia.length ? (
                        <div className="space-y-2">
                          {historicoGuia.map((evento) => <div key={evento.id} className="flex gap-3 rounded-xl border border-slate-200 p-3"><div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600"><Clock3 className="h-3.5 w-3.5" /></div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-bold text-slate-900">{evento.descricao || 'Atualização da guia'}</p><span className="text-[9px] text-slate-400">{evento.created_at ? new Date(evento.created_at).toLocaleString('pt-BR') : ''}</span></div>{evento.status_novo && <p className="mt-1 text-[10px] text-slate-500">Status: {evento.status_anterior || '—'} → {evento.status_novo}</p>}</div></div>)}
                        </div>
                      ) : <ClinicEmptyState title="Sem eventos registrados" description="As próximas alterações relevantes da guia serão registradas nesta linha do tempo." icon={History} />
                    )}

                    <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
                      <button type="button" onClick={imprimirGuiaSelecionada} disabled={imprimindoGuia} className={clinicSecondaryButtonClass}>
                        {imprimindoGuia ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />}
                        Imprimir guia TISS
                      </button>
                      <button type="button" onClick={marcarPronta} disabled={!guiaEditavel || detalheLoading} className={clinicSuccessButtonClass}>
                        <CheckCircle2 className="h-4 w-4" />{selecionada.status === 'pronta_envio' ? 'Liberada para lote' : 'Liberar para lote'}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </ClinicDrawer>

          </div>
        </>
      )}

      <ClinicDrawer open={Boolean(edicaoItem)} onOpenChange={v=>{if(!v&&!salvandoItem)setEdicaoItem(null)}} title="Editar lançamento" description={edicaoItem?edicaoItem.codigo+' · '+edicaoItem.descricao:''} width="max-w-2xl">
        {edicaoItem&&<form onSubmit={salvarEdicao} className="space-y-4">
          <ClinicFormHint>É possível corrigir a quantidade de lançamento manual. Itens de origem assistencial ou consolidados não admitem alteração de quantidade aqui. O banco confere a autorização e recalcula o preço contratado na data da execução; nenhuma alteração é aplicada a guias fechadas.</ClinicFormHint>
          <ClinicFormGrid>
            <ClinicFormField label="Quantidade"><input className={clinicFieldClass} type="number" min="0.0001" max="99999" step="any" required disabled={edicaoItem.consolidado} value={edicaoItem.quantidade} onChange={e=>setEdicaoItem({...edicaoItem,quantidade:e.target.value})}/></ClinicFormField>
            <ClinicFormField label="Valor unitário atual"><input className={clinicFieldClass} readOnly value={money(edicaoItem.valorUnitario)}/></ClinicFormField>
          </ClinicFormGrid>
          {Number(edicaoItem.quantidade)!==Number(edicaoItem.quantidadeAnterior)&&<p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">O valor definitivo e o saldo serão recalculados ao salvar. Se o item tiver vínculo assistencial, autorização incompatível ou saldo insuficiente, a alteração será recusada integralmente.</p>}
          <ClinicFormField label="Hora final"><input className={clinicFieldClass} type="time" value={edicaoItem.horaFinal} onChange={e=>setEdicaoItem({...edicaoItem,horaFinal:e.target.value})}/></ClinicFormField>
          {!edicaoItem.despesa&&<ClinicFormGrid>{[['via','Via de acesso'],['tecnica','Técnica utilizada'],['grau','Grau de participação']].map(([k,label])=><ClinicFormField key={k} label={label}><input className={clinicFieldClass} value={edicaoItem[k]} onChange={e=>setEdicaoItem({...edicaoItem,[k]:e.target.value})}/></ClinicFormField>)}</ClinicFormGrid>}
          <div className="flex justify-end gap-2"><button type="button" className={clinicSecondaryButtonClass} disabled={salvandoItem} onClick={()=>setEdicaoItem(null)}>Cancelar</button><button type="submit" className={clinicPrimaryButtonClass} disabled={salvandoItem||!guiaEditavel}><Save className="h-4 w-4"/>{salvandoItem?'Salvando...':'Salvar edição'}</button></div>
        </form>}
      </ClinicDrawer>
      <ClinicModal
        open={itemModal}
        onOpenChange={(open) => {
          setItemModal(open)
          if (!open) {
            setTussBusca('')
            setTussResultados([])
            setTussErro('')
            setTussSelecionado(null)
          }
        }}
        title={lancamentoTipo === 'outra_despesa' ? 'Adicionar outra despesa TISS' : 'Adicionar procedimento TUSS'}
        description={selecionada ? `${selecionada.paciente_nome} · ${selecionada.tipo_guia}` : 'Guia TISS'}
        size="lg"
        footer={<div className="flex justify-end gap-2"><button type="button" onClick={() => setItemModal(false)} className={clinicSecondaryButtonClass}>Cancelar</button><button type="submit" form="clinic-add-tuss-item" disabled={!guiaEditavel || salvandoItem || precificacaoLoading || dadosDespesaPendente || !precificacao || Boolean(precificacaoErro) || (lancamentoTipo === 'outra_despesa' && !item.unidadeMedida)} className={clinicPrimaryButtonClass}>{precificacaoLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}{lancamentoTipo === 'outra_despesa' ? 'Adicionar despesa' : 'Adicionar procedimento'}</button></div>}
      >
        <form id="clinic-add-tuss-item" onSubmit={adicionarItem} className="space-y-4">
          <ClinicFormHint>
            O valor é calculado pela tabela vigente do contrato. Selecione o código oficial antes de informar quantidade e execução.
          </ClinicFormHint>

          <ClinicFormSection title="Item TISS" description={lancamentoTipo === 'outra_despesa' ? 'Selecione a categoria e o item de outra despesa.' : 'Selecione o procedimento na TUSS 22.'} icon={FileCheck2} tone="blue">
            <div className="space-y-4">
              {lancamentoTipo === 'outra_despesa' && (
                <ClinicFormField label="Categoria da outra despesa">
                  <select
                    className={clinicFieldClass}
                    value={despesaCategoria}
                    onChange={(event) => {
                      const value = event.target.value
                      const categoria = TISS_OUTRAS_DESPESAS_CATEGORIAS.find((entry) => entry.value === value)
                      setDespesaCategoria(value)
                      setTussSelecionado(null)
                      setTussBusca('')
                      setTussResultados([])
                      setPrecificacao(null)
                      setPrecificacaoErro('')
                      setItem((current) => ({
                        ...current,
                        codigoTabela: String(categoria?.tabelaTuss || 18),
                        codigoDespesa: categoria?.codigoDespesa || '',
                        codigoProcedimento: '',
                        descricao: '',
                        ...dadosDespesaVazios(),
                      }))
                    }}
                  >
                    {TISS_OUTRAS_DESPESAS_CATEGORIAS.map((categoria) => (
                      <option key={categoria.value} value={categoria.value}>
                        {categoria.label} · TUSS {categoria.tabelaTuss}
                      </option>
                    ))}
                  </select>
                </ClinicFormField>
              )}

              <ClinicFormField
                label={lancamentoTipo === 'outra_despesa'
                  ? `Buscar ${TISS_OUTRAS_DESPESAS_CATEGORIAS.find((entry) => entry.value === despesaCategoria)?.label || 'outra despesa'} na TUSS ${item.codigoTabela}`
                  : 'Buscar procedimento na TUSS 22'}
                hint={tussErro || (lancamentoTipo === 'outra_despesa'
                  ? `${tussFonte.fonte || `TUSS ${item.codigoTabela}`}`
                  : tussFonte.origemLocal
                    ? `Resultado da tabela contratada/de-para TUSS 22 · ${tussFonte.fonte}`
                    : 'Fonte oficial ANS/OCL · Tabela 22 — Procedimentos em saúde')}
                error={tussErro || undefined}
              >
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    className={`${clinicFieldClass} pl-9 pr-10`}
                    placeholder={lancamentoTipo === 'outra_despesa' ? 'Digite código ou descrição da despesa...' : 'Digite código ou nome do procedimento...'}
                    value={tussBusca}
                    onChange={(event) => {
                      if (tussSelecionado) {
                        setTussSelecionado(null)
                        setPrecificacao(null)
                        setPrecificacaoErro('')
                        setItem(current => ({ ...current, codigoProcedimento: '', descricao: '', ...dadosDespesaVazios() }))
                      }
                      setTussBusca(event.target.value)
                    }}
                    autoComplete="off"
                  />
                  {tussLoading && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[#0757f2]" />}

                  {tussResultados.length > 0 && (
                    <div className="relative mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
                      {tussResultados.map((procedimento) => (
                        <button
                          key={`${procedimento.codigo}-${procedimento.descricao}`}
                          type="button"
                          onClick={() => selecionarProcedimentoTuss(procedimento)}
                          className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-blue-50"
                        >
                          <span className="mt-0.5 shrink-0 rounded-md bg-blue-50 px-2 py-1 text-[10px] font-extrabold text-[#0757f2]">{procedimento.codigo}</span>
                          <span className="min-w-0 text-xs leading-5 text-slate-700">{procedimento.descricao}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </ClinicFormField>

              {tussFonte.aviso && <ClinicFormHint tone="warning">{tussFonte.aviso}</ClinicFormHint>}

              {tussSelecionado && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-[9px] font-bold uppercase tracking-wider text-emerald-700">{lancamentoTipo === 'outra_despesa' ? 'Despesa TUSS selecionada' : 'Procedimento TUSS selecionado'}</p>
                    <p className="mt-0.5 truncate text-xs font-semibold text-emerald-900">{tussSelecionado.codigo} · {tussSelecionado.descricao}</p>
                  </div>
                  <button type="button" onClick={limparSelecaoTuss} className="shrink-0 text-[10px] font-bold text-emerald-700">Trocar</button>
                </div>
              )}

              <ClinicFormGrid>
                <ClinicFormField label="Código TUSS" required>
                  <input required readOnly className={`${clinicFieldClass} bg-slate-50 text-slate-700`} placeholder="Código TUSS selecionado" value={item.codigoProcedimento} />
                </ClinicFormField>
                <ClinicFormField label="Descrição oficial">
                  <input readOnly className={`${clinicFieldClass} bg-slate-50 text-slate-700`} placeholder={lancamentoTipo === 'outra_despesa' ? 'Descrição oficial da despesa' : 'Descrição oficial do procedimento'} value={item.descricao} />
                </ClinicFormField>
              </ClinicFormGrid>
            </div>
          </ClinicFormSection>

          {lancamentoTipo === 'outra_despesa' && tussSelecionado && dadosDespesaPendente && !precificacaoErro && (
            <ClinicFormHint>Consultando unidade e identificação do item na tabela vigente...</ClinicFormHint>
          )}
          {lancamentoTipo === 'outra_despesa' && !dadosDespesaPendente && dadosDespesaStatus.aviso && (
            <ClinicFormHint tone="warning">{dadosDespesaStatus.aviso}</ClinicFormHint>
          )}

          <ClinicFormSection title="Execução e quantidade" description="Dados de quantidade, data/hora e fator de redução ou acréscimo." icon={CalendarDays}>
            <ClinicFormGrid>
              <ClinicFormField label="Quantidade" required>
                <input type="number" min="0.0001" step="0.0001" inputMode="decimal" required className={clinicFieldClass} value={item.quantidade} onChange={(e) => setItem({ ...item, quantidade: e.target.value })} />
              </ClinicFormField>
              {lancamentoTipo === 'outra_despesa' && (
                <ClinicFormField label="Unidade de medida TISS 60" required hint="Preenchida pela unidade de cobrança cadastrada, quando disponível.">
                  <select required disabled={dadosDespesaPendente} className={clinicFieldClass} value={item.unidadeMedida} onChange={(e) => setItem({ ...item, unidadeMedida: e.target.value })}>
                    <option value="">Selecione</option>
                    {TISS_UNIDADES_MEDIDA.map((unidade) => <option key={unidade.value} value={unidade.value}>{unidade.label}</option>)}
                  </select>
                </ClinicFormField>
              )}
              <ClinicFormField label="Data e hora inicial" required>
                <input type="datetime-local" required className={clinicFieldClass} value={item.dataExecucao} onChange={(e) => setItem({ ...item, dataExecucao: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Hora final">
                <input type="time" className={clinicFieldClass} value={item.horaFinal} onChange={(e) => setItem({ ...item, horaFinal: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Fator redução/acréscimo TISS" hint="1,00 = normal · 0,50 = redução de 50% · 1,30 = acréscimo de 30%.">
                <input type="number" min="0.01" step="0.01" inputMode="decimal" className={clinicFieldClass} value={item.reducaoAcrescimo} onChange={(e) => setItem({ ...item, reducaoAcrescimo: e.target.value })} />
              </ClinicFormField>

              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Valor pela tabela vigente</p>
                {precificacaoLoading ? (
                  <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-blue-600"><Loader2 className="h-3.5 w-3.5 animate-spin" />Calculando...</p>
                ) : precificacaoErro ? (
                  <p className="mt-1 text-[10px] font-semibold leading-4 text-rose-600">{precificacaoErro}</p>
                ) : precificacao ? (
                  <div className="mt-1 flex items-end justify-between gap-2">
                    <div><p className="text-sm font-extrabold text-slate-900">{money(precificacao.valor_unitario)} <span className="text-[10px] font-medium text-slate-400">unitário</span></p><p className="text-[9px] text-slate-400">{precificacao.tabela?.nome || 'Tabela contratada'}</p></div>
                    <div className="text-right">
                      <strong className="text-sm text-emerald-700">{money(Number(precificacao.valor_total || 0) * Number(item.reducaoAcrescimo || 1))}</strong>
                      {Number(item.reducaoAcrescimo || 1) !== 1 && <p className="text-[9px] text-slate-400">com fator {Number(item.reducaoAcrescimo || 1).toFixed(2)}</p>}
                    </div>
                  </div>
                ) : (
                  <p className="mt-1 text-[10px] text-slate-400">Selecione um código para calcular.</p>
                )}
              </div>
            </ClinicFormGrid>
          </ClinicFormSection>

          {lancamentoTipo === 'procedimento' && (
            <ClinicFormSection title="Execução profissional" description="Identificação do executante e informações técnicas complementares." icon={Settings2}>
              <ClinicFormGrid>
                <ClinicFormField label="Profissional executante" className="md:col-span-2">
                  <ClinicCombobox
                    value={item.profissionalId}
                    onChange={(value) => setItem({ ...item, profissionalId: value })}
                    placeholder="Executante principal da guia"
                    searchPlaceholder="Digite nome, especialidade ou CBO..."
                    options={profissionais.map((p) => ({
                      value: p.id,
                      label: p.nome,
                      description: [p.especialidade, p.cbo ? 'CBO ' + p.cbo : ''].filter(Boolean).join(' · '),
                    }))}
                  />
                </ClinicFormField>
                <ClinicFormField label="Via de acesso">
                  <input className={clinicFieldClass} placeholder="Código TISS, quando aplicável" value={item.viaAcesso} onChange={(e) => setItem({ ...item, viaAcesso: e.target.value })} />
                </ClinicFormField>
                <ClinicFormField label="Técnica utilizada">
                  <input className={clinicFieldClass} placeholder="Código TISS, quando aplicável" value={item.tecnicaUtilizada} onChange={(e) => setItem({ ...item, tecnicaUtilizada: e.target.value })} />
                </ClinicFormField>
                <ClinicFormField label="Grau de participação" className="md:col-span-2">
                  <input className={clinicFieldClass} placeholder="Código TISS, quando aplicável" value={item.grauParticipacao} onChange={(e) => setItem({ ...item, grauParticipacao: e.target.value })} />
                </ClinicFormField>
              </ClinicFormGrid>
            </ClinicFormSection>
          )}

          {lancamentoTipo === 'outra_despesa' && ['medicamento','material','opme'].includes(despesaCategoria) && (
            <ClinicFormSection title="Identificação regulatória" description="Preenchimento automático pelo cadastro do item. Confira os dados e complemente somente quando aplicável." icon={FileText} tone="violet">
              <ClinicFormGrid columns={3}>
                <ClinicFormField label="Registro ANVISA">
                  <input disabled={dadosDespesaPendente} className={clinicFieldClass} value={item.registroAnvisa} onChange={(e) => setItem({ ...item, registroAnvisa: e.target.value })} />
                </ClinicFormField>
                <ClinicFormField label="Referência no fabricante">
                  <input disabled={dadosDespesaPendente} className={clinicFieldClass} value={item.referenciaFabricante} onChange={(e) => setItem({ ...item, referenciaFabricante: e.target.value })} />
                </ClinicFormField>
                <ClinicFormField label="Autorização de funcionamento">
                  <input disabled={dadosDespesaPendente} className={clinicFieldClass} value={item.autorizacaoFuncionamento} onChange={(e) => setItem({ ...item, autorizacaoFuncionamento: e.target.value })} />
                </ClinicFormField>
              </ClinicFormGrid>
            </ClinicFormSection>
          )}
        </form>
      </ClinicModal>
    </ClinicPage>
  )
}
