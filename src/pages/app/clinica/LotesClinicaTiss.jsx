import { abrirAnexoPrivado } from '../../../services/anexosService'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useEntitlements } from '../../../contexts/EntitlementsContext'
import { carregarNotasLotes } from '../../../services/clinicaNotasFiscaisService'
import { lotePendenteNF, notaNumero, STATUS_LOTE_NF } from '../../../lib/clinica/notasFiscais.js'
import { CheckCircle2, Download, ExternalLink, Loader2, PackagePlus, Plus, Printer, RefreshCw, Upload, Search, X } from 'lucide-react'
import { NotaFiscalIcon as Receipt, AgendaClinicaIcon as CalendarDays, FinanceiroClinicoIcon as CircleDollarSign, ConferenciaIcon as FileCheck2, EnvioTissIcon as Send } from '../../../components/layout/MedSyncCoreIcons'
import { LoteGuiasIcon as Layers3 } from '../../../components/layout/MedSyncTissIcons'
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
import { ClinicModal, ClinicStepper, ClinicTabs } from '../../../components/clinica/ClinicOverlay'
import ClinicDataTable from '../../../components/clinica/ClinicDataTable'
import { useTenant } from '../../../contexts/TenantContext'
import { useAuth } from '../../../contexts/AuthContext'
import { notify } from '../../../lib/notify'
import { clinicConfirm, clinicSuccess, clinicWarning } from '../../../lib/clinicFeedback'
import {
  cancelarLoteClinica,
  atualizarGuiasLoteClinica,
  criarLotesClinica,
  consultarStatusProtocoloLoteClinica,
  enviarLoteWebserviceClinica,
  recuperarTransmissaoClinica,
  gerarXmlLoteClinica,
  importarRetornoPortalClinica,
  listarGuiasClinica,
  listarGuiasVinculadasLoteClinica,
  listarEventosLoteClinica,
  listarArquivosHistoricoLoteClinica,
  listarLotesClinica,
  registrarEnvioPortalLoteClinica
} from '../../../services/clinicaTissRuntimeService'
import { conferirSelecaoLoteClinica } from '../../../services/clinicaConferenciaLoteService'
import { chaveComposicaoConferencia, exigeNovaConferencia } from '../../../lib/clinica/conferenciaLoteAuditoria'
import { planejarLotesTiss } from '../../../lib/clinica/tissLotePlanner'
import { gerarGuiasLoteTissPdfClinica, gerarRelacaoContasLoteTissPdfClinica } from '../../../services/clinicaTissPrintService'

const money = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const loteEmSimulacao = (lote) => lote?.metadata?.simulacao_teste === true || lote?.metadata?.nao_enviar_a_operadora === true

const encodeIso88591Xml = (xml) => {
  const safeXml = String(xml || '').replace(/[\u0100-\u{10FFFF}]/gu, (char) => {
    const codePoint = char.codePointAt(0)
    return `&#x${codePoint.toString(16).toUpperCase()};`
  })
  return Uint8Array.from(safeXml, (char) => char.charCodeAt(0))
}

const competenciaAtual = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

const competenciaLabel = (value) => {
  const match = /^([0-9]{4})-(0[1-9]|1[0-2])$/.exec(String(value || ''))
  if (!match) return value || '—'
  const date = new Date(Number(match[1]), Number(match[2]) - 1, 1, 12, 0, 0)
  return date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
}

const statusTone = {
  rascunho: 'sky',
  pronto_envio: 'emerald',
  enviado: 'emerald',
  protocolado: 'violet',
  processado: 'emerald',
  rejeitado: 'rose',
  cancelado: 'slate',
}

const conciliacaoTone = {
  pendente: 'slate',
  aguardando_processamento: 'violet',
  com_glosa: 'amber',
  conciliada_com_glosa: 'amber',
  conciliada: 'emerald',
  processada: 'sky',
}

const dateBr = (value) => {
  if (!value) return '—'
  const raw = String(value).slice(0, 10)
  const [ano, mes, dia] = raw.split('-')
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : String(value)
}

const steps = [
  { id: 'dados', label: 'Dados do lote', description: 'Convênio e competência' },
  { id: 'selecao', label: 'Seleção', description: 'Escolha das guias' },
  { id: 'revisao', label: 'Revisão', description: 'Conferência final' },
  { id: 'confirmacao', label: 'Confirmação', description: 'Criação do lote' },
]

export default function LotesClinicaTiss() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const { profile } = useAuth()
  const [guias, setGuias] = useState([])
  const [lotes, setLotes] = useState([])
  const [selecionadas, setSelecionadas] = useState([])
  const [loading, setLoading] = useState(true)
  const [criando, setCriando] = useState(false)
  const [conferencia, setConferencia] = useState(null)
  const [cienteConferencia, setCienteConferencia] = useState(false)
  const escopoConferencia = useRef(null)
  const conferindoRef = useRef(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [step, setStep] = useState(0)
  const { hasFeature, loading: permissaoCarregando, error: permissaoErro } = useEntitlements()
  const acessoNF = !permissaoCarregando && !permissaoErro && hasFeature('conciliacoes')
  const [params] = useSearchParams()
  const [tab, setTab] = useState(() => params.get('nf') ? 'enviados' : 'elaboracao')
  const [filtroNF, setFiltroNF] = useState(() => params.get('nf') === 'pendente' ? 'pendente' : '')
  const [estadoNF, setEstadoNF] = useState(null)
  const escopoNF = [tenantAtual?.id, unidadeAtual?.id, acessoNF].join(':')
  const atualNF = acessoNF && estadoNF?.lotes === lotes && estadoNF?.escopo === escopoNF ? estadoNF : null
  const mapaNF = atualNF?.mapa
  const autorizadosNF = useMemo(() => new Set(atualNF?.autorizados || []), [atualNF])
  useEffect(() => {
    let ativo = true
    setEstadoNF(null)
    if (!acessoNF || !tenantAtual?.id) return () => { ativo = false }
    carregarNotasLotes({tenantId:tenantAtual.id,unidadeId:unidadeAtual?.id,lotes,ativo:()=>ativo})
      .then(dados=>{if(ativo)setEstadoNF({...dados,lotes,escopo:escopoNF})})
      .catch(()=>{if(ativo)setEstadoNF({erro:true,lotes,escopo:escopoNF})})
    return () => { ativo = false }
  },[lotes,tenantAtual?.id,unidadeAtual?.id,acessoNF,escopoNF])
  const renderNF = lote => {
    if (!STATUS_LOTE_NF.includes(lote.status)) return '—'
    if (!acessoNF) return '—'
    if (atualNF?.erro) return 'Consulta indisponível'
    if (!mapaNF) return 'Consultando…'
    if (!autorizadosNF.has(lote.id)) return '—'
    const vinculo = mapaNF[lote.id]
    if (!vinculo) return 'Sem conciliação vinculada'
    const numeros = vinculo.notas.map(notaNumero).filter(Boolean).join(', ')
    return <Link onClick={e=>e.stopPropagation()} className="inline-flex items-center gap-1 font-semibold text-blue-700" to={`/conciliacao/upload-nota-fiscal/${vinculo.id}`} title="Abrir cadastro de NF da Conciliação"><Receipt className="h-4 w-4 shrink-0" aria-hidden="true"/>{numeros || (vinculo.notas.length ? 'Ver NF' : 'Vincular NF')}</Link>
  }
  const [buscaLote, setBuscaLote] = useState('')
  const [filtroConvenioLote, setFiltroConvenioLote] = useState('')
  const [dataInicialLote, setDataInicialLote] = useState('')
  const [dataFinalLote, setDataFinalLote] = useState('')
  const [descricao, setDescricao] = useState('')
  const [competencia, setCompetencia] = useState(() => competenciaAtual())
  const [convenioId, setConvenioId] = useState('')
  const [loteSelecionado, setLoteSelecionado] = useState(null)
  const [loteEmEdicao, setLoteEmEdicao] = useState(null)
  const [loteOrigemCancelado, setLoteOrigemCancelado] = useState(null)
  const [guiasVinculadasEdicao, setGuiasVinculadasEdicao] = useState([])
  const [abrindoEdicao, setAbrindoEdicao] = useState(false)
  const [transmitindo, setTransmitindo] = useState(false)
  const [imprimindoLoteId, setImprimindoLoteId] = useState(null)
  const [, setImpressaoProgresso] = useState(null)
  const [portalModal, setPortalModal] = useState(false)
  const [eventosLote, setEventosLote] = useState([])
  const [eventosLoteLoading, setEventosLoteLoading] = useState(false)
  const [arquivosHistoricoLote, setArquivosHistoricoLote] = useState({ versoes: [], retornos: [] })
  const [portalForm, setPortalForm] = useState({
    protocolo: '',
    dataEnvio: new Date().toISOString().slice(0, 16),
  })

  useLayoutEffect(() => {
    escopoConferencia.current = {}
    setConferencia(null)
    setCienteConferencia(false)
    return () => { escopoConferencia.current = null }
  }, [tenantAtual?.id, unidadeAtual?.id, modalOpen, convenioId, loteEmEdicao?.id, selecionadas])

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const [g, l] = await Promise.allSettled([
        listarGuiasClinica({
          tenantId: tenantAtual.id,
          unidadeId: unidadeAtual?.id || null,
          somenteDisponiveisParaLote: true,
        }),
        listarLotesClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
      ])
      if (g.status === 'fulfilled') {
        setGuias(g.value.filter((item) => item.status === 'pronta_envio'))
      } else {
        setGuias([])
        notify.error(g.reason?.message || 'Falha ao carregar guias disponíveis. Atualize para tentar novamente.')
      }
      if (l.status === 'fulfilled') {
        setLotes(l.value)
        setLoteSelecionado((current) => l.value.find((x) => x.id === current?.id) || l.value[0] || null)
      } else {
        setLotes([])
        setLoteSelecionado(null)
        notify.error(l.reason?.message || 'Falha ao carregar lotes TISS.')
      }
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar lotes TISS.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  useEffect(() => {
    let ativo = true
    if (!tenantAtual?.id || !loteSelecionado?.id) {
      setEventosLote([])
      setArquivosHistoricoLote({ versoes: [], retornos: [] })
      return () => { ativo = false }
    }
    setEventosLoteLoading(true)
    Promise.all([
      listarEventosLoteClinica({ tenantId: tenantAtual.id, loteId: loteSelecionado.id }),
      listarArquivosHistoricoLoteClinica({ tenantId: tenantAtual.id, loteId: loteSelecionado.id }),
    ])
      .then(([eventos, arquivos]) => {
        if (ativo) {
          setEventosLote(eventos)
          setArquivosHistoricoLote(arquivos)
        }
      })
      .catch((error) => {
        if (ativo) {
          setEventosLote([])
          setArquivosHistoricoLote({ versoes: [], retornos: [] })
          notify.error(error.message || 'Não foi possível carregar o histórico do lote.')
        }
      })
      .finally(() => { if (ativo) setEventosLoteLoading(false) })
    return () => { ativo = false }
  }, [tenantAtual?.id, loteSelecionado?.id])

  const guiasParaEscolha = useMemo(() => {
    if (!loteEmEdicao) return guias
    // Na edicao, exibe tambem guias do proprio lote (status em_lote).
    // Nao permite misturar unidade, versao TISS ou tipo de guia.
    const idVinculado = new Set(loteEmEdicao.clinica_lote_guias?.map((x) => x.guia_id) || [])
    const originais = guiasVinculadasEdicao.filter((g) => idVinculado.has(g.id))
    const referencia = originais[0]
    if (!referencia) return []
    return [...new Map([...originais, ...guias.filter((g) =>
      g.convenio_id === loteEmEdicao.convenio_id
      && g.unidade_id === loteEmEdicao.unidade_id
      && g.versao_tiss === loteEmEdicao.versao_tiss
      && g.tipo_guia === referencia.tipo_guia,
    )].map((g) => [g.id, g])).values()]
  }, [guias, loteEmEdicao, guiasVinculadasEdicao])

  const conveniosDisponiveis = useMemo(() => {
    const map = new Map()
    for (const guia of guiasParaEscolha) {
      if (!guia?.convenio_id || map.has(guia.convenio_id)) continue
      map.set(guia.convenio_id, {
        id: guia.convenio_id,
        nome: guia.convenio_nome || 'Convênio sem nome',
      })
    }
    return [...map.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  }, [guiasParaEscolha])

  const guiasConvenio = useMemo(
    () => convenioId ? guiasParaEscolha.filter((guia) => guia.convenio_id === convenioId) : [],
    [guiasParaEscolha, convenioId]
  )

  const convenioSelecionado = useMemo(
    () => conveniosDisponiveis.find((item) => item.id === convenioId) || null,
    [conveniosDisponiveis, convenioId]
  )

  const alternar = (guia) => {
    setSelecionadas((atual) => atual.includes(guia.id)
      ? atual.filter((id) => id !== guia.id)
      : [...atual, guia.id])
  }

  const selecionarTodas = () => {
    setSelecionadas((atual) => atual.length === guiasConvenio.length ? [] : guiasConvenio.map((guia) => guia.id))
  }

  const selecionadasRows = useMemo(
    () => guiasConvenio.filter((g) => selecionadas.includes(g.id)),
    [guiasConvenio, selecionadas]
  )

  const valorSelecionado = useMemo(
    () => selecionadasRows.reduce((sum, g) => sum + Number(g.valor_total || 0), 0),
    [selecionadasRows]
  )

  const planoLotes = useMemo(
    () => planejarLotesTiss(selecionadasRows),
    [selecionadasRows]
  )

  const valorLotes = useMemo(
    () => lotes.reduce((sum, l) => sum + Number(l.valor_total || 0), 0),
    [lotes]
  )

  const retornoConciliacao = loteSelecionado?.resposta_tiss?.conciliacao || null
  const resumoGuiasConciliacao = retornoConciliacao?.guias || {}
  const resumoAnaliseConciliacao = retornoConciliacao?.resumo_analise || {}
  const eventosHistoricoLote = useMemo(() => {
    if (!loteSelecionado) return []
    const eventosDoLote = [
      { id: 'lote-criado', titulo: 'Lote criado', descricao: 'Composição inicial do lote registrada.', created_at: loteSelecionado.created_at },
      { id: 'xml-gerado', titulo: 'XML TISS gerado', descricao: 'Arquivo XML atual disponível para download.', created_at: loteSelecionado.xml_gerado_em },
      { id: 'envio', titulo: 'Envio registrado', descricao: loteSelecionado.modo_envio === 'portal_xml' ? 'Envio pelo portal informado no MedSync.' : 'Data de envio registrada pela integração.', created_at: loteSelecionado.portal_enviado_em || loteSelecionado.data_envio },
      { id: 'protocolo', titulo: 'Protocolo registrado', descricao: loteSelecionado.protocolo ? `Protocolo da operadora: ${loteSelecionado.protocolo}` : 'Protocolo registrado.', created_at: loteSelecionado.portal_protocolo_registrado_em },
      { id: 'cancelamento', titulo: 'Lote cancelado', descricao: loteSelecionado.motivo_cancelamento || 'Cancelamento registrado.', created_at: loteSelecionado.cancelado_em },
    ].filter((evento) => evento.created_at)
    const eventosDasGuias = eventosLote.map((evento) => ({
      id: evento.id,
      titulo: evento.descricao || 'Evento da guia',
      descricao: `Guia vinculada · ${evento.tipo || 'atualização'}`,
      created_at: evento.created_at,
    }))
    return [...eventosDoLote, ...eventosDasGuias]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  }, [loteSelecionado, eventosLote])

  const lotesVisiveis = useMemo(() => lotes.filter((l) => {
    if (tab === 'enviados' && !['enviado', 'protocolado', 'processado'].includes(l.status)) return false
    if (tab === 'rejeitados' && l.status !== 'rejeitado') return false
    if (tab === 'cancelados' && l.status !== 'cancelado') return false
    if (tab === 'elaboracao' && !['rascunho', 'pronto_envio'].includes(l.status)) return false
    if (acessoNF && filtroNF && mapaNF && (!autorizadosNF.has(l.id) || (filtroNF === 'pendente' ? !lotePendenteNF(l,mapaNF) : !mapaNF[l.id]?.notas.length))) return false
    if (filtroConvenioLote && l.convenio_id !== filtroConvenioLote) return false
    const termo = buscaLote.trim().toLocaleLowerCase('pt-BR')
    if (termo) {
      const alvo = [l.numero_lote, l.protocolo, l.descricao, l.convenios?.nome, ...(mapaNF?.[l.id]?.notas.map(notaNumero) || [])].filter(Boolean).join(' ').toLocaleLowerCase('pt-BR')
      if (!alvo.includes(termo)) return false
    }
    const criado = String(l.created_at || '').slice(0, 10)
    if (dataInicialLote && (!criado || criado < dataInicialLote)) return false
    if (dataFinalLote && (!criado || criado > dataFinalLote)) return false
    return true
  }), [lotes, tab, filtroConvenioLote, buscaLote, dataInicialLote, dataFinalLote, acessoNF, filtroNF, mapaNF, autorizadosNF])

  const abrirModal = () => {
    setLoteEmEdicao(null)
    setLoteOrigemCancelado(null)
    setGuiasVinculadasEdicao([])
    setSelecionadas([])
    setDescricao('')
    setCompetencia(competenciaAtual())
    setConvenioId('')
    setStep(0)
    setModalOpen(true)
  }


  const refazerLoteCancelado = async (lote) => {
    if (!tenantAtual?.id || !lote || lote.status !== 'cancelado') return
    setAbrindoEdicao(true)
    try {
      const historicas = await listarGuiasVinculadasLoteClinica({
        tenantId: tenantAtual.id,
        loteId: lote.id,
      })
      const disponiveis = new Set(guias.map((g) => g.id))
      const idsAproveitaveis = historicas
        .filter((g) => disponiveis.has(g.id) && g.status === 'pronta_envio')
        .map((g) => g.id)
      setLoteEmEdicao(null)
      setGuiasVinculadasEdicao([])
      setLoteOrigemCancelado(lote)
      setDescricao('')
      setCompetencia(lote.competencia || competenciaAtual())
      setConvenioId(lote.convenio_id)
      setSelecionadas(idsAproveitaveis)
      setStep(1)
      setModalOpen(true)
      if (idsAproveitaveis.length !== historicas.length) {
        notify.error(
          `Apenas ${idsAproveitaveis.length} de ${historicas.length} guias do lote cancelado ainda estão disponíveis. Revise a seleção antes de refazer.`,
        )
      }
    } catch (error) {
      notify.error(error.message || 'Não foi possível recuperar as guias do lote cancelado.')
    } finally {
      setAbrindoEdicao(false)
    }
  }

  const editarLoteAberto = async (lote) => {
    if (!tenantAtual?.id || !lote || !['rascunho','pronto_envio'].includes(lote.status)) return
    setAbrindoEdicao(true)
    try {
      const vinculadas = await listarGuiasVinculadasLoteClinica({
        tenantId: tenantAtual.id,
        loteId: lote.id,
      })
      if (!vinculadas.length) {
        throw new Error('Este lote não possui guias. Cancele-o e crie outro.')
      }
      setLoteOrigemCancelado(null)
      setLoteEmEdicao(lote)
      setGuiasVinculadasEdicao(vinculadas)
      setDescricao(lote.descricao || '')
      setCompetencia(lote.competencia || competenciaAtual())
      setConvenioId(lote.convenio_id)
      setSelecionadas(vinculadas.map((g) => g.id))
      setStep(1)
      setModalOpen(true)
    } catch (error) {
      notify.error(error.message || 'Não foi possível abrir o lote para edição.')
    } finally {
      setAbrindoEdicao(false)
    }
  }

  const consultarConferencia = async (ativo) => {
    const resultado = await conferirSelecaoLoteClinica({
      tenantId:tenantAtual.id, unidadeId:unidadeAtual?.id || null, convenioId,
      loteId:loteEmEdicao?.id || null, guiaIds:selecionadas, ativo,
    })
    if (!ativo() || !resultado) return null
    if (chaveComposicaoConferencia(resultado.guias) !== chaveComposicaoConferencia(selecionadasRows)) {
      throw new Error('Valores ou dados de agrupamento mudaram. Feche o assistente, atualize a lista e selecione novamente.')
    }
    return resultado
  }

  const avancar = async () => {
    if (conferindoRef.current || criando) return
    if (step === 0 && !convenioId) {
      await clinicWarning('Selecione o convênio', 'Escolha primeiro o convênio para carregar somente as guias correspondentes.')
      return
    }

    if (step === 0 && !/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(competencia)) {
      await clinicWarning('Informe a competência', 'Selecione o mês e o ano de competência deste lote.')
      return
    }

    if (step === 1 && !selecionadas.length) {
      await clinicWarning('Selecione ao menos uma guia', 'O lote precisa conter pelo menos uma guia liberada.')
      return
    }
    if (step < 2) {
      setStep((current) => current + 1)
      return
    }

    if (selecionadasRows.length !== selecionadas.length) {
      await clinicWarning('Seleção desatualizada', 'Uma ou mais guias deixaram de estar disponíveis. Atualize a página e revise a seleção.')
      return
    }
    if (loteEmEdicao && (planoLotes.length !== 1 || planoLotes[0].guiaIds.length !== selecionadas.length)) {
      await clinicWarning('Guias incompatíveis', 'Na edição, as guias devem pertencer ao mesmo convênio, unidade, tipo e versão TISS do lote original.')
      return
    }

    const token = escopoConferencia.current
    if (!token) return
    const ativo = () => escopoConferencia.current === token
    conferindoRef.current = true
    setCriando(true)
    try {
      const atual = await consultarConferencia(ativo)
      if (!ativo() || !atual) return
      if (step === 2 || exigeNovaConferencia(conferencia, atual)) {
        setConferencia(atual)
        setCienteConferencia(false)
        setStep(3)
        if (step === 3) notify.error('A conferência mudou. Revise novamente antes de criar o lote.')
        return
      }
      if ((atual.resumo.pendencia || atual.resumo.revisao) && !cienteConferencia) return
      let lotesAlterados
      if (loteEmEdicao) {
        const atualizado = await atualizarGuiasLoteClinica({
          loteId: loteEmEdicao.id,
          guiaIds: selecionadas,
          descricao,
        })
        lotesAlterados = [atualizado]
      } else {
        const descricaoRastreavel = [
          loteOrigemCancelado ? `Refação do lote cancelado #${loteOrigemCancelado.numero_lote}` : null,
          descricao.trim(),
        ].filter(Boolean).join(' · ')
        lotesAlterados = await criarLotesClinica({
          guias: atual.guias,
          guiaIds: selecionadas,
          competencia,
          descricao: descricaoRastreavel,
        })
      }

      const falhasXml = []
      let xmlGerados = 0
      for (const lote of lotesAlterados) {
        try {
          await gerarXmlLoteClinica({ lote })
          xmlGerados += 1
        } catch (xmlError) {
          falhasXml.push({
            lote: lote.numero_lote,
            erro: xmlError?.message || 'Existem dados TISS pendentes para gerar o XML.',
          })
        }
      }

      const editando = Boolean(loteEmEdicao)
      setModalOpen(false)
      setSelecionadas([])
      setLoteEmEdicao(null)
      setLoteOrigemCancelado(null)
      setGuiasVinculadasEdicao([])
      setStep(0)
      setTab('elaboracao')
      await carregar()

      if (!falhasXml.length) {
        await clinicSuccess(
          editando ? 'Guias do lote atualizadas!' : 'Lotes TISS criados e XMLs gerados!',
          `${lotesAlterados.length} lote(s) com ${selecionadasRows.length} guia(s). ${editando ? 'A composição foi atualizada e o XML anterior substituído.' : 'O lote cancelado original permanece no histórico.'} Cada XML contém apenas um tipo de guia, com limite de 100 guias.`,
        )
      } else {
        await clinicWarning(
          editando ? 'Guias salvas, mas XML pendente' : 'Lotes criados; alguns XMLs ficaram pendentes',
          `${xmlGerados} de ${lotesAlterados.length} XML(s) gerados. Refaça o XML antes de transmitir. Pendências: ${falhasXml.map((item) => `lote ${item.lote}: ${item.erro}`).join(' · ')}`,
        )
      }
    } catch (error) {
      setConferencia(null)
      setCienteConferencia(false)
      notify.error(error.message || 'Falha ao conferir ou salvar a composição do lote TISS.')
    } finally {
      conferindoRef.current = false
      setCriando(false)
    }
  }

  const configTransmissao = (lote) => {
    const raw = lote?.convenios?.clinica_convenio_configuracoes
    const config = Array.isArray(raw) ? raw[0] : raw
    return {
      modo: config?.tiss_modo_envio || lote?.modo_envio || 'webservice',
      portalUrl: config?.portal_tiss_url || '',
      importarRetornoXml: config?.tiss_importar_retorno_xml !== false,
      exigirValidacaoXml: config?.tiss_exigir_validacao_xml !== false,
    }
  }

  const imprimirGuiasDoLote = async (lote) => {
    if (!tenantAtual?.id || !lote?.id || imprimindoLoteId) return
    if (!lote.clinica_lote_guias?.length) {
      notify.error('Este lote não possui guias vinculadas para impressão.')
      return
    }

    // Abre a janela durante o clique para não ser bloqueada pelo navegador.
    const janela = window.open('', '_blank')
    if (janela) {
      janela.document.write(
        '<!doctype html><html lang="pt-BR"><head><title>Preparando impressão do lote TISS</title></head>' +
        '<body style="font:15px Arial,sans-serif;padding:24px">' +
        'Preparando todas as guias do lote TISS para impressão...</body></html>'
      )
    }

    setImprimindoLoteId(lote.id)
    setImpressaoProgresso({ etapa: 'Carregando guias', atual: 0, total: lote.clinica_lote_guias.length })
    try {
      const resultado = await gerarGuiasLoteTissPdfClinica({
        tenantId: tenantAtual.id,
        loteId: lote.id,
        numeroLote: lote.numero_lote,
        janela,
        onProgress: setImpressaoProgresso,
      })
      if (resultado?.popupBloqueado) {
        notify.success('A janela de impressão foi bloqueada. O PDF completo do lote foi baixado.')
      } else {
        notify.success(`Lote #${lote.numero_lote}: ${resultado.quantidadeGuias} guia(s) em ${resultado.paginas} página(s), prontas para impressão.`)
      }
    } catch (error) {
      if (janela && !janela.closed) janela.close()
      notify.error(error.message || 'Não foi possível imprimir as guias deste lote.')
    } finally {
      setImprimindoLoteId(null)
      setImpressaoProgresso(null)
    }
  }


  const imprimirRelacaoContas = async (lote, detalhado = false) => {
    if (!tenantAtual?.id || !lote?.id || imprimindoLoteId) return
    const janela = window.open('', '_blank')
    if (janela) janela.document.write('<!doctype html><html lang="pt-BR"><head><title>Preparando relação de contas</title></head><body style="font:15px Arial,sans-serif;padding:24px">Preparando relação de contas do lote...</body></html>')
    setImprimindoLoteId(lote.id)
    setImpressaoProgresso({ etapa: 'Carregando contas', atual: 0, total: lote.quantidade_guias || lote.clinica_lote_guias?.length || 0 })
    try {
      const resultado = await gerarRelacaoContasLoteTissPdfClinica({
        tenantId: tenantAtual.id, lote, detalhado, janela, onProgress: setImpressaoProgresso,
      })
      notify.success('Relação do lote #' + lote.numero_lote + ': ' + resultado.quantidadeGuias + ' conta(s), ' + resultado.paginas + ' página(s).')
    } catch (error) {
      if (janela && !janela.closed) janela.close()
      notify.error(error.message || 'Não foi possível gerar a relação de contas deste lote.')
    } finally {
      setImprimindoLoteId(null)
      setImpressaoProgresso(null)
    }
  }

  const gerarXml = async () => {
    if (!loteSelecionado) return
    setTransmitindo(true)
    try {
      const resposta = await gerarXmlLoteClinica({ lote: loteSelecionado })
      await carregar()
      await clinicSuccess(
        'XML TISS gerado!',
        resposta?.validacao_xsd === 'validado'
          ? 'O XML foi gerado a partir das guias do lote e validado contra o XSD disponível para esta versão.'
          : 'O XML foi gerado a partir das guias do lote e conferido com a versão TISS vigente do convênio.',
      )
    } catch (error) {
      notify.error(error.message || 'Falha ao gerar o XML TISS do lote.')
    } finally {
      setTransmitindo(false)
    }
  }

  const importarRetornoPortal = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !loteSelecionado) return

    setTransmitindo(true)
    try {
      const xml = await file.text()
      const resposta = await importarRetornoPortalClinica({ lote: loteSelecionado, xmlContent: xml })
      await carregar()
      const status = resposta?.mensagem?.status_processamento || resposta?.processamento
      await clinicSuccess(
        'Retorno TISS importado!',
        status === 'pendente'
          ? 'O XML foi preservado e entrou na fila de processamento TISS.'
          : 'O XML de retorno foi preservado para auditoria e processamento conforme a classificação recebida.',
      )
    } catch (error) {
      notify.error(error.message || 'Falha ao importar o XML de retorno do portal.')
    } finally {
      setTransmitindo(false)
    }
  }

  const baixarXml = () => {
    if (!loteSelecionado?.xml_enviado) {
      notify.error('O lote ainda não possui XML preparado.')
      return
    }
    const blob = new Blob([encodeIso88591Xml(loteSelecionado.xml_enviado)], { type: 'application/xml;charset=iso-8859-1' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    const safeName = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '')
    const generatedDate = new Date(loteSelecionado.xml_gerado_em || loteSelecionado.metadata?.xml_tiss?.gerado_em || loteSelecionado.updated_at)
    const parts = Object.fromEntries(new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(generatedDate).map(p => [p.type, p.value]))
    const fallbackName = [safeName(loteSelecionado.numero_lote), safeName(loteSelecionado.convenios?.nome || 'CONVENIO'), safeName(loteSelecionado.unidades?.nome || (unidadeAtual?.id === loteSelecionado.unidade_id ? unidadeAtual?.nome : '') || 'UNIDADE'), parts.day + parts.month + parts.year, parts.hour + parts.minute + parts.second].join('_') + '.xml'
    anchor.download = loteSelecionado.metadata?.xml_tiss?.nome_arquivo || fallbackName
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
  }

  const enviarWebservice = async () => {
    if (!loteSelecionado) return
    if (loteEmSimulacao(loteSelecionado)) {
      await clinicWarning('Lote de teste', 'O XML pode ser gerado e baixado, mas este lote de simulação não pode ser transmitido à operadora.')
      return
    }
    if (!loteSelecionado.xml_enviado) {
      await clinicWarning('XML obrigatório', 'Gere o XML TISS do lote antes de transmitir pelo WebService.')
      return
    }
    setTransmitindo(true)
    try {
      const resposta = await enviarLoteWebserviceClinica({ lote: loteSelecionado })
      await carregar()
      await clinicSuccess(
        'Lote transmitido!',
        resposta?.protocolo
          ? `Protocolo ${resposta.protocolo} recebido da operadora.`
          : 'O lote foi enviado e está aguardando protocolo.',
      )
    } catch (error) {
      await carregar()
      notify.error(error.message || 'Falha ao transmitir o lote pelo WebService. Confira a tentativa antes de reenviar.')
    } finally {
      setTransmitindo(false)
    }
  }

  const recuperarRecibo = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !loteSelecionado || profile?.role !== 'admin_grupo') return
    if (file.size > 25 * 1024 * 1024) { notify.error('Recibo excede 25 MB.'); return }
    if (!await clinicConfirm({title:'Confirmar recebimento do lote?',text:'O recibo será validado contra o lote e suas guias. Nenhuma nova transmissão será efetuada.',confirmText:'Validar e recuperar'})) return
    setTransmitindo(true)
    try {
      const bytes = await file.arrayBuffer()
      const utf8 = new TextDecoder('utf-8',{fatal:true})
      let xml
      try { xml = utf8.decode(bytes) } catch { xml = new TextDecoder('windows-1252').decode(bytes) }
      const response = await recuperarTransmissaoClinica({lote:loteSelecionado,xmlContent:xml})
      await carregar()
      await clinicSuccess('Recibo recuperado', 'Protocolo '+response.protocolo+' vinculado ao lote e às guias. Nenhum valor financeiro alterado.')
    } catch (error) {
      notify.error(error.message || 'Não foi possível recuperar o recibo.')
    } finally { setTransmitindo(false) }
  }

  const consultarStatusWebservice = async () => {
    if (!loteSelecionado?.protocolo) {
      await clinicWarning('Protocolo obrigatório', 'Transmita o lote e aguarde o protocolo da operadora antes de consultar o status.')
      return
    }
    setTransmitindo(true)
    try {
      const resposta = await consultarStatusProtocoloLoteClinica({ lote: loteSelecionado })
      await carregar()
      await clinicSuccess(
        'Status consultado',
        `Protocolo ${resposta?.protocolo || loteSelecionado.protocolo}: ${resposta?.situacao_label || resposta?.situacao || 'resposta recebida'}. Consulta operacional, sem alterar pagamento ou glosa. Os valores dependem do demonstrativo oficial.`,
      )
    } catch (error) {
      notify.error(error.message || 'Falha ao consultar o status do protocolo.')
    } finally {
      setTransmitindo(false)
    }
  }

  const cancelarLote = async () => {
    if (!loteSelecionado || !['rascunho', 'pronto_envio'].includes(loteSelecionado.status)) return
    const confirmado = await clinicConfirm({
      title: 'Cancelar este lote TISS?',
      text: 'O lote será preservado no histórico como cancelado e as guias voltarão a ficar disponíveis para um novo lote.',
      confirmText: 'Cancelar lote',
      cancelText: 'Manter lote',
      danger: true,
      icon: 'warning',
    })
    if (!confirmado) return

    setTransmitindo(true)
    try {
      await cancelarLoteClinica({
        loteId: loteSelecionado.id,
        motivo: 'Cancelado manualmente no módulo Lotes TISS.',
      })
      setTab('cancelados')
      await carregar()
      await clinicSuccess(
        'Lote cancelado',
        'As guias foram devolvidas para a fila de faturamento/lote e o lote foi preservado no histórico.',
      )
    } catch (error) {
      notify.error(error.message || 'Falha ao cancelar o lote TISS.')
    } finally {
      setTransmitindo(false)
    }
  }

  const abrirRegistroPortal = () => {
    if (loteEmSimulacao(loteSelecionado)) {
      notify.error('Lote de simulação: registre protocolos somente de envios reais. Você pode gerar e baixar o XML para teste.')
      return
    }
    setPortalForm({
      protocolo: loteSelecionado?.protocolo || '',
      dataEnvio: new Date().toISOString().slice(0, 16),
    })
    setPortalModal(true)
  }

  const registrarPortal = async (event) => {
    event.preventDefault()
    if (!loteSelecionado) return
    if (loteEmSimulacao(loteSelecionado)) {
      notify.error('Não é permitido registrar transmissão de uma guia de simulação.')
      return
    }
    setTransmitindo(true)
    try {
      await registrarEnvioPortalLoteClinica({
        tenantId: tenantAtual.id,
        loteId: loteSelecionado.id,
        protocolo: portalForm.protocolo,
        dataEnvio: portalForm.dataEnvio ? new Date(portalForm.dataEnvio).toISOString() : null,
      })
      setPortalModal(false)
      await carregar()
      await clinicSuccess('Protocolo registrado!', 'O lote e suas guias foram marcados como protocolados no portal da operadora.')
    } catch (error) {
      notify.error(error.message || 'Falha ao registrar o protocolo do portal.')
    } finally {
      setTransmitindo(false)
    }
  }

  return (
    <ClinicPage className="md:p-4">
      <ClinicPageHeader
        title="Lotes TISS"
        description="Monte, revise e acompanhe lotes de guias compatíveis por operadora e versão TISS."
        icon={Layers3}
        eyebrow="Faturamento TISS › Lotes TISS"
        actions={<button type="button" onClick={abrirModal} className={clinicPrimaryButtonClass}><PackagePlus className="h-4 w-4" />Novo lote TISS</button>}
      />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <ClinicMetricCard label="Guias prontas" value={guias.length} hint="disponíveis para lote" icon={FileCheck2} tone="emerald" />
        <ClinicMetricCard label="Em elaboração" value={lotes.filter((l) => ['rascunho','pronto_envio'].includes(l.status)).length} hint="lotes em preparação" icon={Layers3} tone="sky" />
        <ClinicMetricCard label="Enviados / protocolados" value={lotes.filter((l) => ['enviado','protocolado'].includes(l.status)).length} hint="aguardando processamento" icon={Send} tone="violet" />
        <ClinicMetricCard label="Processados" value={lotes.filter((l) => l.status === 'processado').length} hint="retorno concluído" icon={CheckCircle2} tone="emerald" />
        <ClinicMetricCard label="Rejeitados" value={lotes.filter((l) => l.status === 'rejeitado').length} hint="exigem análise" icon={FileCheck2} tone="rose" />
        <ClinicMetricCard label="Valor em lotes" value={money(valorLotes)} hint="somatório dos lotes" icon={CircleDollarSign} tone="emerald" />
      </section>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_400px] xl:items-start">
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.05)]">
          <div className="flex items-center justify-between border-b border-slate-100 p-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Lotes TISS</h2>
              <p className="mt-0.5 text-[11px] text-slate-500">Acompanhe os agrupamentos clínicos por status.</p>
            </div>
            <button type="button" onClick={abrirModal} className={clinicPrimaryButtonClass}><Plus className="h-4 w-4" />Novo lote</button>
          </div>

          <div className="px-3 pt-3">
            <ClinicTabs
              value={tab}
              onChange={setTab}
              items={[
                { value:'elaboracao', label:'Em elaboração', count:lotes.filter((l)=>['rascunho','pronto_envio'].includes(l.status)).length },
                { value:'enviados', label:'Enviados', count:lotes.filter((l)=>['enviado','protocolado','processado'].includes(l.status)).length },
                { value:'rejeitados', label:'Rejeitados', count:lotes.filter((l)=>l.status==='rejeitado').length },
                { value:'cancelados', label:'Cancelados', count:lotes.filter((l)=>l.status==='cancelado').length },
              ]}
            />
          </div>

          <div className="grid gap-2 border-b border-slate-100 p-3 md:grid-cols-2 xl:grid-cols-4">
            <label className="relative block md:col-span-2 xl:col-span-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={buscaLote} onChange={(e) => setBuscaLote(e.target.value)} placeholder="Buscar lote, protocolo, NF ou convênio..." className={`${clinicFieldClass} pl-9`} />
            </label>
            <select value={filtroConvenioLote} onChange={(e) => setFiltroConvenioLote(e.target.value)} className={clinicFieldClass}>
              <option value="">Todos os convênios</option>
              {[...new Map(lotes.map((l) => [l.convenio_id, l.convenios?.nome || 'Convênio sem nome'])).entries()].filter(([id]) => id).sort((a,b) => a[1].localeCompare(b[1], 'pt-BR')).map(([id,nome]) => <option key={id} value={id}>{nome}</option>)}
            </select>
            <label className="block"><span className="mb-1 block text-[10px] font-semibold text-slate-500">Geração a partir de</span><input type="date" value={dataInicialLote} onChange={(e) => setDataInicialLote(e.target.value)} className={clinicFieldClass} /></label>
            <div className="flex items-end gap-2">
              <label className="min-w-0 flex-1"><span className="mb-1 block text-[10px] font-semibold text-slate-500">Geração até</span><input type="date" value={dataFinalLote} onChange={(e) => setDataFinalLote(e.target.value)} className={clinicFieldClass} /></label>
              {(buscaLote || filtroConvenioLote || dataInicialLote || dataFinalLote) && <button type="button" onClick={() => { setBuscaLote(''); setFiltroConvenioLote(''); setDataInicialLote(''); setDataFinalLote('') }} title="Limpar filtros" className={clinicSecondaryButtonClass}><X className="h-4 w-4" /></button>}
            </div>
          </div>
          {acessoNF && <div className="px-3 pt-2"><select aria-label="Filtrar notas fiscais" className={clinicFieldClass} value={filtroNF} onChange={e=>setFiltroNF(e.target.value)} disabled={!mapaNF}><option value="">Todas as notas fiscais</option><option value="pendente">NF pendente</option><option value="vinculada">NF vinculada</option></select>{!mapaNF && <p className="mt-1 text-xs text-slate-500">{atualNF?.erro ? 'Não foi possível consultar as notas fiscais. Atualize a página.' : 'Consultando notas fiscais; filtro ainda não aplicado.'}</p>}</div>}
          <div className="px-4 pt-2 text-[11px] text-slate-500">{lotesVisiveis.length} lote(s) encontrado(s) nesta visualização.</div>
          <div className="p-3">
            <ClinicDataTable
              data={lotesVisiveis}
              loading={loading}
              loadingLabel="Carregando lotes TISS..."
              emptyTitle="Nenhum lote encontrado"
              emptyDescription="Crie um lote ou altere a aba de status."
              emptyIcon={Layers3}
              minWidth="680px"
              pageSize={10}
              initialSort={{ key:'created_at', direction:'desc' }}
              onRowClick={setLoteSelecionado}
              rowClassName={(lote)=>loteSelecionado?.id===lote.id?'bg-blue-50/60':''}
              columns={[
                { key:'numero_lote', header:'Lote', className:'text-xs font-bold text-slate-900', cell:(lote)=>`#${lote.numero_lote}` },
                { key:'operadora', header:'Convênio / operadora', sortValue:(lote)=>lote.convenios?.nome||'', className:'text-xs text-slate-600', cell:(lote)=>lote.convenios?.nome||'Operadora' },
                { key:'competencia', header:'Competência', sortValue:(lote)=>lote.competencia||'', className:'text-xs text-slate-600', cell:(lote)=>competenciaLabel(lote.competencia) },
                { key:'versao_tiss', header:'Versão TISS', className:'text-xs text-slate-600', cell:(lote)=>lote.versao_tiss || '—' },
                { key:'guias', header:'Guias', sortValue:(lote)=>lote.quantidade_guias||lote.clinica_lote_guias?.length||0, className:'text-xs text-slate-600', cell:(lote)=>lote.quantidade_guias||lote.clinica_lote_guias?.length||0 },
                { key:'valor_total', header:'Valor apresentado', className:'text-xs font-semibold text-slate-800', cell:(lote)=>money(lote.valor_total) },
                ...(acessoNF ? [{ key:'nf', header:'Nota fiscal', sortable:false, className:'text-xs', cell:renderNF }] : []),
                { key:'protocolo', header:'Protocolo', className:'text-xs text-slate-600', cell:(lote)=>lote.protocolo || '—' },
                { key:'created_at', header:'Criado em', sortValue:(lote)=>lote.created_at||'', className:'text-xs text-slate-600', cell:(lote)=>lote.created_at ? new Date(lote.created_at).toLocaleString('pt-BR') : '—' },
                { key:'status', header:'Status', cell:(lote)=><ClinicStatusBadge tone={statusTone[lote.status]||'slate'}>{lote.status}</ClinicStatusBadge> },
                { key:'imprimir', header:'Impressão', sortValue:() => '', cell:(lote)=>(
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" title="Imprimir relação resumida de contas" onClick={(evento) => { evento.stopPropagation(); void imprimirRelacaoContas(lote, false) }} disabled={Boolean(imprimindoLoteId) || !lote.clinica_lote_guias?.length} className={clinicSecondaryButtonClass}>
                      {imprimindoLoteId === lote.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />} Relação
                    </button>
                    <button type="button" title="Imprimir todas as guias do lote" onClick={(evento) => { evento.stopPropagation(); void imprimirGuiasDoLote(lote) }} disabled={Boolean(imprimindoLoteId) || !lote.clinica_lote_guias?.length} className={clinicSecondaryButtonClass}>
                      <Printer className="h-4 w-4" /> Guias
                    </button>
                  </div>
                ) },
              ]}
            />
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_10px_30px_rgba(15,23,42,0.05)] xl:sticky xl:top-[88px]">
          <h2 className="text-sm font-bold text-slate-900">Resumo do lote selecionado</h2>
          {loteSelecionado ? (
            <div className="mt-4 space-y-4">
              {acessoNF && <div className="rounded-lg border border-slate-200 p-3"><p className="mb-1 text-xs font-bold text-slate-700">Nota fiscal</p><div className="text-xs">{renderNF(loteSelecionado)}</div></div>}
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Lote</p>
                <div className="mt-2 flex items-center justify-between gap-2"><p className="text-lg font-extrabold text-slate-950">#{loteSelecionado.numero_lote}</p><ClinicStatusBadge tone={statusTone[loteSelecionado.status] || 'slate'}>{loteSelecionado.status}</ClinicStatusBadge></div>
              </div>
              {loteSelecionado.metadata?.envio_webservice?.estado === 'resultado_incerto' && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"><strong>Transmissão com resultado incerto</strong><p className="mt-1">Não gere, cancele ou reenvie o lote. Confira o recebimento diretamente com a operadora; a tentativa anterior permanece registrada.</p>{profile?.role === 'admin_grupo' && <label className={`${clinicSecondaryButtonClass} mt-2 cursor-pointer`}><Upload className="h-4 w-4"/>Recuperar pelo recibo XML<input type="file" accept=".xml,text/xml,application/xml" className="hidden" disabled={transmitindo} onChange={recuperarRecibo}/></label>}</div>}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-slate-200 p-3"><p className="text-[10px] text-slate-400">Operadora</p><p className="mt-1 text-xs font-bold text-slate-800">{loteSelecionado.convenios?.nome || '—'}</p></div>
                <div className="rounded-lg border border-slate-200 p-3"><p className="text-[10px] text-slate-400">Versão TISS</p><p className="mt-1 text-xs font-bold text-slate-800">{loteSelecionado.versao_tiss || '—'}</p></div>
                <div className="rounded-lg border border-slate-200 p-3"><p className="text-[10px] text-slate-400">Guias</p><p className="mt-1 text-xs font-bold text-slate-800">{loteSelecionado.quantidade_guias || loteSelecionado.clinica_lote_guias?.length || 0}</p></div>
                <div className="rounded-lg border border-slate-200 p-3"><p className="text-[10px] text-slate-400">Valor total</p><p className="mt-1 text-xs font-bold text-slate-800">{money(loteSelecionado.valor_total)}</p></div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white">
                <div className="border-b border-slate-100 px-3 py-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Rastreabilidade do lote</p>
                  <p className="mt-1 text-[11px] text-slate-500">XML, protocolo, retorno e eventos registrados no histórico das guias.</p>
                </div>
                <div className="grid gap-2 p-3 sm:grid-cols-2">
                  <div className="rounded-lg bg-slate-50 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-800">XML TISS</p>
                      <ClinicStatusBadge tone={loteSelecionado.xml_enviado ? 'emerald' : 'slate'}>{loteSelecionado.xml_enviado ? 'Gerado' : 'Pendente'}</ClinicStatusBadge>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">Versão TISS {loteSelecionado.versao_tiss || '—'}</p>
                    <p className="mt-1 text-[11px] text-slate-500">Gerado em: {loteSelecionado.xml_gerado_em ? new Date(loteSelecionado.xml_gerado_em).toLocaleString('pt-BR') : 'Data não registrada'}</p>
                    {loteSelecionado.xml_enviado && <p className="mt-1 text-[10px] text-emerald-700">Arquivo XML atual armazenado no lote.</p>}
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-800">Protocolo</p>
                      <ClinicStatusBadge tone={loteSelecionado.protocolo ? 'violet' : 'slate'}>{loteSelecionado.protocolo ? 'Registrado' : 'Pendente'}</ClinicStatusBadge>
                    </div>
                    <p className="mt-1 break-all text-[11px] font-semibold text-slate-700">{loteSelecionado.protocolo || 'Nenhum protocolo registrado'}</p>
                    {loteSelecionado.resposta_tiss?.status_protocolo?.validado_xsd && <div className="mt-2 rounded border border-blue-100 p-2 text-xs text-slate-700"><strong>{loteSelecionado.resposta_tiss.status_protocolo.situacao_label}</strong><p>Última consulta: {new Date(loteSelecionado.resposta_tiss.status_protocolo.consultado_em).toLocaleString('pt-BR')}</p><p className="mt-1 text-[10px]">Consulta informativa: não confirma pagamento ou glosa financeira. Os demonstrativos financeiros são tratados pelo motor da Conciliação.</p></div>}
                    <p className="mt-1 text-[11px] text-slate-500">Envio: {loteSelecionado.portal_enviado_em || loteSelecionado.data_envio ? new Date(loteSelecionado.portal_enviado_em || loteSelecionado.data_envio).toLocaleString('pt-BR') : 'Data não registrada'}</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3 sm:col-span-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-800">Retorno da operadora</p>
                      <ClinicStatusBadge tone={retornoConciliacao ? 'emerald' : 'slate'}>{retornoConciliacao ? 'Integrado à Conciliação' : 'Sem retorno conciliado'}</ClinicStatusBadge>
                    </div>
                    <p className="mt-1 text-[11px] leading-5 text-slate-500">{retornoConciliacao ? 'Os dados financeiros do retorno estão vinculados à Conciliação abaixo. O arquivo original de retorno não é armazenado nesta tela.' : 'Ainda não há dados de retorno conciliados vinculados a este lote.'}</p>
                  </div>
                </div>
                <details key={loteSelecionado.id} className="border-t border-slate-100 px-3 py-3">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-lg py-1 text-xs font-bold text-slate-800 outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
                    <span>Histórico completo</span>
                    <span className="text-[10px] font-medium text-slate-400">
                      {eventosHistoricoLote.length} evento(s) · {arquivosHistoricoLote.versoes.length} XML(s) · {arquivosHistoricoLote.retornos.length} retorno(s)
                    </span>
                  </summary>
                  <div className="mt-3 space-y-4">
                    <section>
                      <p className="mb-2 text-[11px] font-bold text-slate-700">Versões do XML enviado/gerado</p>
                      {arquivosHistoricoLote.versoes.length ? (
                        <ul className="space-y-2">
                          {arquivosHistoricoLote.versoes.map((arquivo) => (
                            <li key={arquivo.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-2.5">
                              <div className="min-w-0">
                                <p className="break-all text-[11px] font-semibold text-slate-800">Rev. {arquivo.numero_versao} · {arquivo.nome_arquivo}</p>
                                <p className="mt-0.5 text-[10px] text-slate-500">TISS {arquivo.versao_tiss} · {(Number(arquivo.tamanho_bytes || 0) / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} KB · {new Date(arquivo.created_at).toLocaleString('pt-BR')}</p>
                                <p className="mt-0.5 text-[10px] text-slate-400">Origem: {arquivo.origem === 'registro_manual' ? 'Registro manual' : 'Geração do lote'} · SHA-256: {String(arquivo.hash_sha256 || '').slice(0, 16)}…</p>
                              </div>
                              {arquivo.signed_url ? <a href={arquivo.signed_url} target="_blank" rel="noreferrer" className={clinicSecondaryButtonClass}><Download className="h-3.5 w-3.5" />Abrir XML</a> : <span className="text-[10px] text-slate-400">Arquivo indisponível</span>}
                            </li>
                          ))}
                        </ul>
                      ) : <p className="text-[10px] text-slate-500">Nenhuma versão arquivada ainda. O histórico começa após a implantação deste recurso.</p>}
                    </section>
                    <section>
                      <p className="mb-2 text-[11px] font-bold text-slate-700">Arquivos XML de retorno da operadora</p>
                      {arquivosHistoricoLote.retornos.length ? (
                        <ul className="space-y-2">
                          {arquivosHistoricoLote.retornos.map((arquivo) => (
                            <li key={arquivo.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-2.5">
                              <div className="min-w-0">
                                <p className="break-all text-[11px] font-semibold text-slate-800">{arquivo.tipo_mensagem || 'Retorno TISS'}</p>
                                <p className="mt-0.5 text-[10px] text-slate-500">TISS {arquivo.versao_tiss || '—'} · {arquivo.status_processamento || 'Recebido'} · {new Date(arquivo.created_at).toLocaleString('pt-BR')}</p>
                                <p className="mt-0.5 text-[10px] text-slate-400">SHA-256: {String(arquivo.hash_sha256 || '').slice(0, 16)}…</p>
                              </div>
                              {arquivo.storage_path ? <button type="button" className={clinicSecondaryButtonClass} onClick={() =>
                                abrirAnexoPrivado({ storage_path: arquivo.storage_path, tipo: 'application/xml', nome: 'Retorno TISS.xml' })
                                  .catch(error => notify.error(error.message || 'Não foi possível abrir o retorno.'))
                              }><Download className="h-3.5 w-3.5" />Abrir retorno</button> : <span className="text-[10px] text-slate-400">Arquivo indisponível</span>}
                            </li>
                          ))}
                        </ul>
                      ) : <p className="text-[10px] text-slate-500">Nenhum XML de retorno arquivado para este lote.</p>}
                    </section>
                    <section>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <p className="text-[11px] font-bold text-slate-700">Eventos de auditoria</p>
                        <span className="text-[10px] text-slate-400">{eventosHistoricoLote.length} evento(s)</span>
                      </div>
                      {eventosLoteLoading ? (
                        <p className="text-xs text-slate-500">Carregando histórico…</p>
                      ) : eventosHistoricoLote.length ? (
                        <ol className="space-y-3">
                          {eventosHistoricoLote.map((evento) => (
                            <li key={evento.id} className="flex gap-3">
                              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-500" />
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-slate-800">{evento.titulo}</p>
                                <p className="mt-0.5 text-[10px] text-slate-500">{evento.descricao}</p>
                                <p className="mt-0.5 text-[10px] text-slate-400">{new Date(evento.created_at).toLocaleString('pt-BR')}</p>
                              </div>
                            </li>
                          ))}
                        </ol>
                      ) : <p className="text-[10px] text-slate-500">Nenhum evento de auditoria encontrado para as guias deste lote.</p>}
                    </section>
                  </div>
                </details></div>

              {retornoConciliacao && (
                <div className="overflow-hidden rounded-xl border border-emerald-200 bg-emerald-50/40">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 px-3 py-2.5">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Retorno TISS integrado</p>
                      <p className="mt-0.5 text-[11px] text-slate-600">Conciliação e Clínica sincronizadas automaticamente.</p>
                    </div>
                    <ClinicStatusBadge tone={conciliacaoTone[retornoConciliacao.status] || 'slate'}>
                      {retornoConciliacao.status || 'processado'}
                    </ClinicStatusBadge>
                  </div>

                  <div className="grid grid-cols-2 gap-px bg-emerald-100 sm:grid-cols-3">
                    <div className="bg-white/90 p-3"><p className="text-[9px] uppercase tracking-wide text-slate-400">Cobrado</p><p className="mt-1 text-xs font-extrabold text-slate-800">{money(retornoConciliacao.valor_cobrado ?? loteSelecionado.valor_total)}</p></div>
                    <div className="bg-white/90 p-3"><p className="text-[9px] uppercase tracking-wide text-slate-400">Processado</p><p className="mt-1 text-xs font-extrabold text-slate-800">{money(resumoGuiasConciliacao.valor_processado ?? resumoAnaliseConciliacao.valor_processado)}</p></div>
                    <div className="bg-white/90 p-3"><p className="text-[9px] uppercase tracking-wide text-slate-400">Liberado</p><p className="mt-1 text-xs font-extrabold text-emerald-700">{money(resumoGuiasConciliacao.valor_liberado ?? resumoAnaliseConciliacao.valor_liberado)}</p></div>
                    <div className="bg-white/90 p-3"><p className="text-[9px] uppercase tracking-wide text-slate-400">Glosa</p><p className="mt-1 text-xs font-extrabold text-amber-700">{money(retornoConciliacao.valor_glosa ?? resumoGuiasConciliacao.valor_glosa)}</p></div>
                    <div className="bg-white/90 p-3"><p className="text-[9px] uppercase tracking-wide text-slate-400">Pago</p><p className="mt-1 text-xs font-extrabold text-emerald-700">{money(retornoConciliacao.valor_pago ?? resumoGuiasConciliacao.valor_pago)}</p></div>
                    <div className="bg-white/90 p-3"><p className="text-[9px] uppercase tracking-wide text-slate-400">Data pagamento</p><p className="mt-1 text-xs font-extrabold text-slate-800">{dateBr(retornoConciliacao.data_pagamento)}</p></div>
                  </div>

                  {(Number(retornoConciliacao.valor_recurso || 0) > 0
                    || Number(retornoConciliacao.valor_recurso_deferido || 0) > 0
                    || Number(retornoConciliacao.valor_recurso_indeferido || 0) > 0
                    || Number(retornoConciliacao.valor_recurso_em_aberto || 0) > 0) && (
                    <div className="grid grid-cols-2 gap-2 border-t border-emerald-100 p-3">
                      <div><p className="text-[9px] text-slate-400">Recurso em aberto</p><p className="text-xs font-bold text-slate-800">{money(retornoConciliacao.valor_recurso_em_aberto)}</p></div>
                      <div><p className="text-[9px] text-slate-400">Recurso deferido</p><p className="text-xs font-bold text-emerald-700">{money(retornoConciliacao.valor_recurso_deferido)}</p></div>
                      <div><p className="text-[9px] text-slate-400">Recurso indeferido</p><p className="text-xs font-bold text-rose-700">{money(retornoConciliacao.valor_recurso_indeferido)}</p></div>
                      <div><p className="text-[9px] text-slate-400">Total recursado</p><p className="text-xs font-bold text-slate-800">{money(retornoConciliacao.valor_recurso)}</p></div>
                    </div>
                  )}

                  {retornoConciliacao.conciliacao_id && (
                    <div className="flex flex-wrap gap-2 border-t border-emerald-100 p-3">
                      <Link
                        to={`/clinica/conciliacao/${retornoConciliacao.conciliacao_id}/glosas`}
                        className={clinicSecondaryButtonClass}
                      >
                        Ver glosas
                      </Link>
                      <Link
                        to={`/clinica/conciliacao/${retornoConciliacao.conciliacao_id}/recursos`}
                        className={clinicSecondaryButtonClass}
                      >
                        Ver recursos
                      </Link>
                    </div>
                  )}
                </div>
              )}
              {(() => {
                const canal = configTransmissao(loteSelecionado)
                const portal = canal.modo === 'portal_xml'
                return (
                  <div className="space-y-3">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Canal de envio do convênio</p>
                          <p className="mt-1 text-xs font-bold text-slate-800">{portal ? 'Portal da operadora via XML' : 'WebService TISS'}</p>
                        </div>
                        <ClinicStatusBadge tone={portal ? 'amber' : 'sky'}>{portal ? 'Portal / XML' : 'WebService'}</ClinicStatusBadge>
                      </div>
                      <p className="mt-2 text-[11px] leading-5 text-slate-500">
                        Versão usada: TISS {loteSelecionado.versao_tiss}. O lote não pode ser transmitido com uma versão diferente da vigência do convênio.
                      </p>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2">
                      <button type="button" onClick={() => void imprimirRelacaoContas(loteSelecionado, false)} disabled={Boolean(imprimindoLoteId) || !loteSelecionado.clinica_lote_guias?.length} className={`${clinicPrimaryButtonClass} w-full`}>
                        <Printer className="h-4 w-4" /> Imprimir relação
                      </button>
                      <button type="button" onClick={() => void imprimirRelacaoContas(loteSelecionado, true)} disabled={Boolean(imprimindoLoteId) || !loteSelecionado.clinica_lote_guias?.length} className={`${clinicSecondaryButtonClass} w-full`}>
                        <FileCheck2 className="h-4 w-4" /> Relação detalhada
                      </button>
                    </div>
                    <button type="button" onClick={() => void imprimirGuiasDoLote(loteSelecionado)} disabled={Boolean(imprimindoLoteId) || !loteSelecionado.clinica_lote_guias?.length} className={`${clinicSecondaryButtonClass} w-full`}>
                      <Printer className="h-4 w-4" /> Imprimir todas as guias ({loteSelecionado.clinica_lote_guias?.length || 0})
                    </button>
                    <p className="text-[11px] leading-5 text-slate-500">
                      Gera um único PDF com todas as guias deste lote e suas folhas adicionais.
                      Disponível para lotes em elaboração, enviados e históricos.
                    </p>

                    <button
                      type="button"
                      disabled={transmitindo || ['enviado','protocolado','processado','cancelado'].includes(loteSelecionado.status) || loteSelecionado.metadata?.envio_webservice?.estado === 'resultado_incerto'}
                      onClick={gerarXml}
                      className={`${clinicSecondaryButtonClass} w-full`}
                    >
                      {transmitindo ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileCheck2 className="h-4 w-4" />}
                      {loteSelecionado.xml_enviado ? 'Regenerar XML TISS' : 'Gerar XML TISS'}
                    </button>

                    {loteSelecionado.xml_enviado && (
                      <button type="button" onClick={baixarXml} className={`${clinicSecondaryButtonClass} w-full`}>
                        <Download className="h-4 w-4" />Baixar XML TISS
                      </button>
                    )}

                    {['rascunho', 'pronto_envio'].includes(loteSelecionado.status) && loteSelecionado.metadata?.envio_webservice?.estado !== 'resultado_incerto' && (
                      <button type="button" disabled={transmitindo || abrindoEdicao}
                        onClick={() => editarLoteAberto(loteSelecionado)}
                        className={`${clinicPrimaryButtonClass} w-full`}>
                        {abrindoEdicao && <Loader2 className="h-4 w-4 animate-spin" />}
                        Editar guias do lote
                      </button>
                    )}

                    {loteSelecionado.status === 'cancelado' && (
                      <div className="space-y-2">
                        <p className="text-xs leading-5 text-slate-600">
                          O lote cancelado e seu XML são preservados no histórico.
                          Reaproveite guias disponíveis, inclua outras e retire as que desejar para criar um novo lote.
                        </p>
                        <button type="button" disabled={transmitindo || abrindoEdicao}
                          onClick={() => refazerLoteCancelado(loteSelecionado)}
                          className={`${clinicPrimaryButtonClass} w-full`}>
                          {abrindoEdicao && <Loader2 className="h-4 w-4 animate-spin" />}
                          Refazer lote com edição das guias
                        </button>
                      </div>
                    )}

                    {['rascunho', 'pronto_envio'].includes(loteSelecionado.status) && loteSelecionado.metadata?.envio_webservice?.estado !== 'resultado_incerto' && (
                      <button
                        type="button"
                        disabled={transmitindo}
                        onClick={cancelarLote}
                        className="inline-flex w-full items-center justify-center rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Cancelar lote
                      </button>
                    )}

                    {loteEmSimulacao(loteSelecionado) && (
                      <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
                        Simulação TISS: você pode finalizar a guia, montar o lote, gerar e baixar o XML.
                        O envio à operadora e o registro de protocolo permanecem desabilitados.
                      </p>
                    )}

                    {portal ? (
                      <>
                        {canal.portalUrl && !loteEmSimulacao(loteSelecionado) && (
                          <a href={canal.portalUrl} target="_blank" rel="noreferrer" className={`${clinicSecondaryButtonClass} w-full`}>
                            <ExternalLink className="h-4 w-4" />Abrir portal TISS da operadora
                          </a>
                        )}
                        <button
                          type="button"
                          disabled={transmitindo || !loteSelecionado.xml_enviado || loteEmSimulacao(loteSelecionado) || loteSelecionado.status === 'cancelado'}
                          onClick={abrirRegistroPortal}
                          className={`${clinicPrimaryButtonClass} w-full`}
                        >
                          <CheckCircle2 className="h-4 w-4" />Registrar protocolo do portal
                        </button>
                        {canal.importarRetornoXml && loteSelecionado.protocolo && (
                          <label className={`${clinicSecondaryButtonClass} w-full cursor-pointer`}>
                            {transmitindo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                            Importar XML de retorno do portal
                            <input
                              disabled={transmitindo}
                              type="file"
                              accept=".xml,text/xml,application/xml"
                              onChange={importarRetornoPortal}
                              className="hidden"
                            />
                          </label>
                        )}
                      </>
                    ) : (
                      <>
                        {!loteSelecionado.protocolo && loteSelecionado.metadata?.envio_webservice?.estado !== 'resultado_incerto' && (
                          <button
                            type="button"
                            disabled={transmitindo || !loteSelecionado.xml_enviado || loteEmSimulacao(loteSelecionado) || loteSelecionado.status === 'cancelado'}
                            onClick={enviarWebservice}
                            className={`${clinicPrimaryButtonClass} w-full`}
                          >
                            {transmitindo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                            Transmitir pelo WebService
                          </button>
                        )}
                        {loteSelecionado.protocolo && (
                          <button
                            type="button"
                            disabled={transmitindo}
                            onClick={consultarStatusWebservice}
                            className={`${clinicSecondaryButtonClass} w-full`}
                          >
                            {transmitindo ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                            Consultar status na operadora
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )
              })()}
            </div>
          ) : <ClinicEmptyState title="Selecione um lote" description="Os dados do lote aparecerão neste painel." icon={Layers3} />}
        </section>
      </div>

      <ClinicModal
        open={portalModal}
        onOpenChange={setPortalModal}
        title="Registrar envio pelo portal"
        description="Depois de enviar o XML no portal da operadora, registre o protocolo para manter lote, guias e acompanhamento sincronizados."
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPortalModal(false)} className={clinicSecondaryButtonClass}>Cancelar</button>
            <button type="submit" form="portal-tiss-form" disabled={transmitindo} className={clinicPrimaryButtonClass}>
              {transmitindo && <Loader2 className="h-4 w-4 animate-spin" />}Registrar protocolo
            </button>
          </div>
        }
      >
        <form id="portal-tiss-form" onSubmit={registrarPortal} className="space-y-4">
          <ClinicFormHint>
            Use os dados devolvidos pelo portal da operadora para manter rastreabilidade entre o XML exportado e o protocolo de envio.
          </ClinicFormHint>
          <ClinicFormSection title="Envio pelo portal" description="Protocolo e data/hora informados pela operadora." icon={Send} tone="blue">
            <ClinicFormGrid>
              <ClinicFormField label="Protocolo da operadora" required className="md:col-span-2">
                <input required autoFocus className={clinicFieldClass} value={portalForm.protocolo} onChange={(e) => setPortalForm({ ...portalForm, protocolo: e.target.value })} placeholder="Número/protocolo retornado pelo portal" />
              </ClinicFormField>
              <ClinicFormField label="Data e hora do envio" className="md:col-span-2">
                <input type="datetime-local" className={clinicFieldClass} value={portalForm.dataEnvio} onChange={(e) => setPortalForm({ ...portalForm, dataEnvio: e.target.value })} />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
        </form>
      </ClinicModal>

      <ClinicModal
        open={modalOpen}
        onOpenChange={(open) => { if (!conferindoRef.current) setModalOpen(open) }}
        title={loteEmEdicao ? `Editar lote #${loteEmEdicao.numero_lote}` : loteOrigemCancelado ? `Refazer lote cancelado #${loteOrigemCancelado.numero_lote}` : 'Novo lote TISS'}
        description={loteEmEdicao ? 'Inclua ou retire guias. Ao salvar, o XML anterior será invalidado e regenerado.' : loteOrigemCancelado ? 'O lote original permanecerá cancelado no histórico; será criado um novo lote.' : 'Fluxo passo a passo para formar um lote consistente.'}
        size="xl"
        footer={
          <div className="flex items-center justify-between gap-2">
            <button type="button" disabled={criando} onClick={() => step > 0 ? setStep(step - 1) : setModalOpen(false)} className={clinicSecondaryButtonClass}>{step > 0 ? 'Voltar' : 'Cancelar'}</button>
            <button type="button" disabled={criando || (step === 3 && conferencia && Boolean(conferencia.resumo.pendencia || conferencia.resumo.revisao) && !cienteConferencia)} onClick={avancar} className={clinicPrimaryButtonClass}>
              {criando && <Loader2 className="h-4 w-4 animate-spin" />}
              {step < 2 ? 'Avançar →' : step === 2 || !conferencia ? 'Conferir seleção' : loteEmEdicao ? 'Salvar alterações e regenerar XML' : `Criar ${planoLotes.length || 1} lote(s)`}
            </button>
          </div>
        }
      >
        <div className="space-y-6">
          <ClinicStepper steps={steps} current={step} onChange={(index) => !criando && index < step && setStep(index)} />

          {step === 0 && (
            <div className="grid gap-3 md:grid-cols-2">
              <label className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-600">Convênio *</span>
                <ClinicCombobox
                  required
                  value={convenioId}
                  disabled={Boolean(loteEmEdicao || loteOrigemCancelado)}
                  onChange={(value) => {
                    if (loteEmEdicao || loteOrigemCancelado) return
                    setConvenioId(value)
                    setSelecionadas([])
                  }}
                  placeholder="Selecione o convênio"
                  searchPlaceholder="Digite o nome do convênio..."
                  options={conveniosDisponiveis.map((convenio) => ({
                    value: convenio.id,
                    label: convenio.nome,
                  }))}
                />
                <span className="block text-[10px] text-slate-400">
                  {convenioSelecionado
                    ? `${guiasConvenio.length} guia(s) pronta(s) para ${convenioSelecionado.nome}`
                    : 'Após selecionar, serão exibidas somente as guias deste convênio.'}
                </span>
              </label>
              <label className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-600">Competência *</span>
                <div className="relative">
                  <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    required
                    type="month"
                    disabled={Boolean(loteEmEdicao)}
                    value={competencia}
                    onChange={(e) => setCompetencia(e.target.value)}
                    className={`${clinicFieldClass} pl-9`}
                  />
                </div>
                <span className="block text-[10px] capitalize text-slate-400">{competenciaLabel(competencia)}</span>
              </label>
              <label className="space-y-1.5 md:col-span-2">
                <span className="text-xs font-semibold text-slate-600">Descrição</span>
                <input value={descricao} onChange={(e)=>setDescricao(e.target.value)} className={clinicFieldClass} placeholder="Ex.: Lote de consultas e exames..." />
              </label>
              <ClinicFormHint className="md:col-span-2">
                {loteEmEdicao
                  ? 'Na edição, selecione guias do mesmo convênio, unidade, tipo e versão TISS. O XML anterior será invalidado e regenerado.'
                  : loteOrigemCancelado
                    ? 'As guias disponíveis do lote cancelado foram pré-selecionadas. Desmarque ou acrescente guias; o histórico não será alterado.'
                    : 'Depois de selecionar o convênio, o MedSync mostra apenas as guias prontas dele. Na criação, a separação continua automática por unidade, versão TISS e tipo de guia, com no máximo 100 guias em cada XML.'}
              </ClinicFormHint>
            </div>
          )}

          {step === 1 && (
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-900">Selecione as guias que farão parte do lote</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">O MedSync separa automaticamente em lotes de até 100 guias e nunca mistura tipos de guia no mesmo XML.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <ClinicStatusBadge tone="sky">{selecionadas.length} selecionada(s)</ClinicStatusBadge>
                  {selecionadas.length > 0 && <ClinicStatusBadge tone="violet">{planoLotes.length} lote(s)/XML(s)</ClinicStatusBadge>}
                  {!!guiasConvenio.length && (
                    <button type="button" onClick={selecionarTodas} className={clinicSecondaryButtonClass}>
                      {selecionadas.length === guiasConvenio.length ? 'Limpar seleção' : 'Selecionar todas'}
                    </button>
                  )}
                </div>
              </div>
              {guiasConvenio.length ? (
                <div className="max-h-[390px] overflow-y-auto rounded-xl border border-slate-200">
                  {guiasConvenio.map((g) => {
                    return (
                      <label key={g.id} className="grid cursor-pointer grid-cols-[32px_minmax(0,1fr)_140px_100px] items-center gap-3 border-b border-slate-100 bg-white px-4 py-3 last:border-0 hover:bg-blue-50/30">
                        <input type="checkbox" checked={selecionadas.includes(g.id)} onChange={() => alternar(g)} className="h-4 w-4 rounded border-slate-300 text-[#0757f2]" />
                        <div><p className="text-xs font-semibold text-slate-900">{g.paciente_nome}</p><p className="mt-0.5 text-[10px] text-slate-400">Guia {g.numero_guia_prestador || 'pendente'}</p></div>
                        <p className="text-xs text-slate-600">{g.convenio_nome}</p>
                        <p className="text-right text-xs font-semibold text-slate-800">{money(g.valor_total)}</p>
                      </label>
                    )
                  })}
                </div>
              ) : <ClinicEmptyState title="Nenhuma guia liberada para este convênio" description="Libere as guias no Faturamento TISS ou volte e escolha outro convênio." icon={FileCheck2} />}
            </div>
          )}

          {step === 2 && (
            <div>
              <h3 className="text-base font-bold text-slate-950">Revisão das guias</h3>
              <p className="mt-1 text-xs text-slate-500">Confira as guias e a quebra automática dos XMLs.</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {planoLotes.map((plano, index) => (
                  <div key={`${plano.grupo}-${index}`} className="rounded-xl border border-violet-100 bg-violet-50/50 p-3">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-violet-600">XML {index + 1}</p>
                    <p className="mt-1 text-xs font-bold text-slate-900">{plano.quantidadeGuias} guia(s) · {plano.tipoGuia}</p>
                    <p className="mt-1 text-[10px] text-slate-500">{plano.convenioNome || 'Operadora'} · TISS {plano.versaoTiss}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 max-h-[330px] overflow-y-auto rounded-xl border border-slate-200">
                {selecionadasRows.map((g) => <div key={g.id} className="grid grid-cols-[minmax(0,1fr)_130px_100px] gap-3 border-b border-slate-100 px-4 py-3 text-xs last:border-0"><div><p className="font-semibold text-slate-900">{g.paciente_nome}</p><p className="text-[10px] text-slate-400">{g.numero_guia_prestador || 'Guia pendente'}</p></div><p className="text-slate-600">{g.convenio_nome}</p><p className="text-right font-semibold">{money(g.valor_total)}</p></div>)}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <section aria-label="Conferência pré-faturamento" className="rounded-xl border border-slate-200 p-4">
                <h3 className="text-sm font-bold text-slate-900">Conferência pré-faturamento da seleção</h3>
                <p className="mt-1 text-xs text-slate-500">Cabeçalho TISS, lançamentos, totais, MAT/MED e coincidências entre guias selecionadas. Não inclui cruzamento histórico, preços contratados ou documentos sob demanda.</p>
                {conferencia ? <>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <ClinicStatusBadge tone="emerald">{conferencia.resumo.sem_alerta} sem alerta inicial</ClinicStatusBadge>
                    <ClinicStatusBadge tone="rose">{conferencia.resumo.pendencia} com pendências</ClinicStatusBadge>
                    <ClinicStatusBadge tone="amber">{conferencia.resumo.revisao} a revisar</ClinicStatusBadge>
                    <span className="text-xs text-slate-600">Valor das guias com pendência: {money(conferencia.resumo.valorPendencias)}</span>
                  </div>
                  <div className="mt-3 max-h-64 overflow-y-auto space-y-2">
                    {conferencia.registros.filter(r=>r.alertas.length).map(r=>
                      <div key={r.guia.id} className="rounded-lg border border-slate-100 p-2 text-xs">
                        <p className="font-semibold text-slate-900">Guia {r.guia.numero_guia_prestador || r.guia.id} · {money(r.guia.valor_total)}</p>
                        <ul className="mt-1 list-disc pl-4 text-slate-700">{r.alertas.map((a,i)=><li key={i}>{a.nivel==='pendencia'?'Pendência':'Revisão'} · {a.categoria}: {a.mensagem}</li>)}</ul>
                      </div>)}
                  </div>
                  {(conferencia.resumo.pendencia || conferencia.resumo.revisao) ?
                    <label className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                      <input type="checkbox" checked={cienteConferencia} disabled={criando} onChange={e=>setCienteConferencia(e.target.checked)} className="mt-0.5" />
                      <span>Conferi os apontamentos e desejo prosseguir. Esta confirmação não resolve pendências nem dispensa as validações existentes.</span>
                    </label> : <p className="mt-2 text-xs text-slate-600">Nenhum alerta inicial encontrado. Isto não garante conformidade integral.</p>}
                </> : <p className="mt-2 text-xs text-amber-700">Conferência indisponível. Execute novamente antes de prosseguir.</p>}
                <p className="mt-2 text-xs text-slate-500">A seleção será reconsultada antes de salvar. Nenhuma transmissão é realizada nesta conferência.</p>
              </section>
            <div className="mx-auto max-w-xl rounded-xl border border-blue-100 bg-blue-50/50 p-5 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
              <h3 className="mt-3 text-lg font-extrabold text-slate-950">
                {loteEmEdicao ? 'Confirmar nova composição do lote?' : loteOrigemCancelado ? 'Criar novo lote a partir do cancelado?' : 'Confirmar criação dos lotes?'}
              </h3>
              <p className="mt-2 text-sm text-slate-600">{convenioSelecionado?.nome || 'Convênio'} · {selecionadas.length} guia(s) serão distribuídas em {planoLotes.length} lote(s)/XML(s) · valor total {money(valorSelecionado)}</p>
              <p className="mt-2 text-xs font-semibold text-violet-700">
                {loteEmEdicao
                  ? 'Salvar recalcula quantidade e valor e substitui o XML anterior. Lotes enviados não são editáveis.'
                  : loteOrigemCancelado
                    ? `O lote histórico #${loteOrigemCancelado.numero_lote} permanecerá cancelado. O novo lote terá numeração própria.`
                    : 'Limite automático: até 100 guias por XML e um único tipo de guia por lote.'}
              </p>
              <p className="mt-2 text-xs capitalize text-slate-500">Competência: {competenciaLabel(competencia)}</p>
              {descricao && <p className="mt-2 text-xs text-slate-500">{descricao}</p>}
            </div>
            </div>
          )}
        </div>
      </ClinicModal>
    </ClinicPage>
  )
}
