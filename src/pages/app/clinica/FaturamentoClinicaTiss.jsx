import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle, CalendarDays, CheckCircle2, Clock3, FileCheck2, FileText, FilterX,
  History, Layers3, Loader2, MoreVertical, Paperclip, Plus, Printer, Save, Search, Send,
  Settings2, SlidersHorizontal, XCircle
} from 'lucide-react'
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
import { ClinicModal, ClinicTabs } from '../../../components/clinica/ClinicOverlay'
import ClinicDataTable from '../../../components/clinica/ClinicDataTable'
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
  listarAnexosClinica,
  listarGuiasClinica,
  listarHistoricoGuiaClinica,
  listarItensGuiaClinica,
  liberarGuiasParaLoteClinica,
  listarLotesClinica,
  listarProfissionaisClinica,
  precificarLancamentoClinica
} from '../../../services/clinicaTissRuntimeService'
import { gerarGuiaTissPdfClinica } from '../../../services/clinicaTissPrintService'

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
  const [searchParams] = useSearchParams()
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
  const [loteSelecionadoId, setLoteSelecionadoId] = useState(null)
  const [itens, setItens] = useState([])
  const [anexos, setAnexos] = useState([])
  const [historicoGuia, setHistoricoGuia] = useState([])
  const [detalheLoading, setDetalheLoading] = useState(false)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('guias')
  const [editorTab, setEditorTab] = useState('cabecalho')
  const [lotTab, setLotTab] = useState('elaboracao')
  const [itemModal, setItemModal] = useState(false)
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
  }, [itemModal, tussBusca, tussSelecionado, lancamentoTipo, despesaCategoria, tenantAtual?.id, selecionada?.convenio_id, selecionada?.unidade_id])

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
        setPrecificacao(calculo)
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

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const [g, p, l] = await Promise.all([
        listarGuiasClinica({
          tenantId: tenantAtual.id,
          unidadeId: unidadeAtual?.id || null,
          somenteFaturamentoAberto: true,
        }),
        listarProfissionaisClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
        listarLotesClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
      ])
      setGuias(g)
      setProfissionais(p)
      setLotes(l)
      setSelecionada((prev) => {
        if (pacienteQuery) {
          const match = g.find((row) => row.paciente_id === pacienteQuery)
          if (match) return match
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
    setDetalheLoading(true)
    void Promise.all([
      listarItensGuiaClinica({ tenantId: tenantAtual?.id, guiaId: selecionada.id }),
      listarAnexosClinica({ tenantId: tenantAtual?.id, atendimentoId: selecionada.atendimento_id }),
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

  const operadoras = useMemo(
    () => [...new Set(guias.map((g) => g.convenio_nome).filter(Boolean))].sort(),
    [guias]
  )

  const filtradas = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return guias.filter((g) => {
      const matchesSearch = !termo || [
        g.paciente_nome, g.numero_guia_prestador, g.convenio_nome,
        g.profissional_nome, g.codigo_atendimento
      ].filter(Boolean).join(' ').toLowerCase().includes(termo)
      if (!matchesSearch) return false
      if (operadora && g.convenio_nome !== operadora) return false
      if (status && g.status !== status) return false
      return true
    })
  }, [guias, busca, operadora, status])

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

  const loteSelecionado = useMemo(
    () => lotes.find((l) => l.id === loteSelecionadoId) || null,
    [lotes, loteSelecionadoId]
  )

  const lotesFiltrados = useMemo(() => lotes.filter((lote) => {
    if (lotTab === 'enviados') return ['enviado', 'protocolado', 'processado'].includes(lote.status)
    if (lotTab === 'rejeitados') return lote.status === 'rejeitado'
    return ['rascunho', 'pronto_envio'].includes(lote.status)
  }), [lotes, lotTab])

  const salvarCabecalho = async () => {
    if (!selecionada) return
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
    if (!selecionada) return

    if (lancamentoTipo === 'outra_despesa' && selecionada.tipo_guia !== 'SP_SADT') {
      await clinicWarning(
        'Outra despesa exige SP/SADT',
        'O Anexo de Outras Despesas é vinculado à guia SP/SADT no produto ambulatorial.'
      )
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
    }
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
    if (!selecionada) return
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
          { value:'lotes', label:'Lotes TISS', icon:Layers3, count:lotes.length },
          { value:'historico', label:'Histórico de envios', icon:History },
          { value:'rejeicoes', label:'Rejeições e glosas', icon:XCircle },
          { value:'config', label:'Configurações', icon:Settings2 },
        ]}
      />

      {tab !== 'guias' ? (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_3px_16px_rgba(15,23,42,0.035)]">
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

          <div className="grid gap-3 2xl:grid-cols-[minmax(470px,1.1fr)_minmax(470px,1fr)_330px]">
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
                onRowClick={(g)=>{ setSelecionada(g); setEditorTab('cabecalho') }}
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
                  { key:'menu', header:'', sortable:false, className:'w-9', cell:()=> <MoreVertical className="h-4 w-4 text-slate-400"/> },
                ]}
              />
            </section>

            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_3px_16px_rgba(15,23,42,0.035)]">
              {!selecionada ? <ClinicEmptyState title="Selecione uma guia" description="A revisão da guia aparecerá aqui." icon={FileText} /> : (
                <>
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <h2 className="text-sm font-bold text-slate-900">Revisão da guia TISS</h2>
                    <ClinicStatusBadge tone={pendenciasSelecionada.length ? 'amber' : 'emerald'}>{pendenciasSelecionada.length ? 'Com pendências' : selecionada.status === 'pronta_envio' ? 'Liberada para lote' : 'Pronta para revisão'}</ClinicStatusBadge>
                  </div>
                  <div className="px-3 pt-3">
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
                          <button type="button" onClick={salvarCabecalho} className="inline-flex items-center gap-1 rounded-lg border border-blue-200 px-2 py-1.5 text-[10px] font-semibold text-[#0757f2]"><Save className="h-3 w-3" />Editar</button>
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
                      <div>
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-slate-900">Lançamentos da conta</p>
                            <p className="mt-0.5 text-[10px] text-slate-400">Valores sempre calculados pela tabela/contrato vigente do convênio.</p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button type="button" onClick={() => { setLancamentosTab('procedimento'); setLancamentoTipo('procedimento'); setItem(criarItemLancamento({ tipo:'procedimento' })); setTussSelecionado(null); setTussBusca(''); setPrecificacao(null); setPrecificacaoErro(''); setItemModal(true) }} className="inline-flex items-center gap-1 rounded-lg border border-blue-200 px-2 py-1.5 text-[10px] font-semibold text-[#0757f2]"><Plus className="h-3 w-3" />Procedimento</button>
                            <button type="button" disabled={selecionada.tipo_guia !== 'SP_SADT'} title={selecionada.tipo_guia !== 'SP_SADT' ? 'Outras despesas são vinculadas à guia SP/SADT.' : 'Adicionar gases, medicamentos, materiais, diárias, taxas/aluguéis ou OPME'} onClick={() => { setLancamentosTab('outra_despesa'); setLancamentoTipo('outra_despesa'); setDespesaCategoria('taxa_aluguel'); setItem(criarItemLancamento({ tipo:'outra_despesa', categoria:'taxa_aluguel' })); setTussSelecionado(null); setTussBusca(''); setPrecificacao(null); setPrecificacaoErro(''); setItemModal(true) }} className="inline-flex items-center gap-1 rounded-lg border border-violet-200 px-2 py-1.5 text-[10px] font-semibold text-violet-700 transition hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-40"><FileText className="h-3 w-3" />Outras despesas</button>
                          </div>
                        </div>
                        <div className="mb-3">
                          <ClinicTabs
                            value={lancamentosTab}
                            onChange={setLancamentosTab}
                            items={[
                              { value:'procedimento', label:`Procedimentos (${itens.filter((i) => i.tipo_lancamento !== 'outra_despesa').length})`, icon: FileCheck2 },
                              { value:'outra_despesa', label:`Outras despesas (${itens.filter((i) => i.tipo_lancamento === 'outra_despesa').length})`, icon: FileText },
                            ]}
                          />
                        </div>
                        {itensLancamentoFiltrados.length ? (
                          <div className="overflow-hidden rounded-lg border border-slate-200">
                            <div className="grid grid-cols-[90px_86px_minmax(120px,1fr)_50px_90px] gap-2 bg-slate-50 px-3 py-2 text-[9px] font-bold uppercase text-slate-400"><span>Código</span><span>Tipo</span><span>Descrição</span><span>Qtde.</span><span className="text-right">Valor</span></div>
                            {itensLancamentoFiltrados.map((i) => <div key={i.id} className="grid grid-cols-[90px_86px_minmax(120px,1fr)_50px_90px] gap-2 border-t border-slate-100 px-3 py-2 text-[10px]"><strong>{i.codigo_procedimento}</strong><span className={`font-semibold ${i.tipo_lancamento === 'outra_despesa' ? 'text-violet-700' : 'text-blue-700'}`}>{i.tipo_lancamento === 'outra_despesa' ? (i.tipo_despesa || 'Despesa') : 'Procedimento'}</span><span className="truncate text-slate-600">{i.descricao || 'Sem descrição'}</span><span>{Number(i.quantidade)}</span><strong className="text-right">{money(i.valor_total)}</strong></div>)}
                            <div className="grid gap-2 border-t border-slate-100 bg-slate-50/60 px-3 py-3 text-xs sm:grid-cols-3">
                              <div><p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Procedimentos</p><p className="mt-1 font-bold text-blue-700">{money(totaisLancamentos.procedimentos)}</p></div>
                              <div><p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Outras despesas</p><p className="mt-1 font-bold text-violet-700">{money(totaisLancamentos.outrasDespesas)}</p></div>
                              <div className="sm:text-right"><p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Total da guia</p><p className="mt-1 text-sm font-extrabold text-slate-950">{money(selecionada.valor_total)}</p></div>
                            </div>
                          </div>
                        ) : <ClinicEmptyState
                          title={lancamentosTab === 'outra_despesa' ? 'Nenhuma outra despesa' : 'Nenhum procedimento'}
                          description={lancamentosTab === 'outra_despesa'
                            ? 'Adicione despesas TISS 18/19/20 somente quando houver preço no contrato vigente.'
                            : 'Adicione procedimentos TUSS 22 somente quando houver preço no contrato vigente.'}
                          icon={lancamentosTab === 'outra_despesa' ? FileText : FileCheck2}
                        />}
                      </div>
                    )}

                    {editorTab === 'anexos' && (
                      detalheLoading ? <ClinicLoading label="Carregando anexos..." /> : anexos.length ? (
                        <div className="space-y-2">
                          {anexos.map((anexo) => <div key={anexo.id} className="flex items-start gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-blue-200 hover:bg-blue-50/30"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600"><Paperclip className="h-4 w-4" /></div><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold text-slate-900">{anexo.nome_arquivo}</p><p className="mt-1 text-[10px] text-slate-500">{anexo.categoria || 'Documento'} · {formatBytes(anexo.tamanho_bytes)} · {anexo.created_at ? new Date(anexo.created_at).toLocaleString('pt-BR') : 'sem data'}</p>{anexo.descricao && <p className="mt-1 text-[10px] text-slate-600">{anexo.descricao}</p>}</div></div>)}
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
                      <button type="button" onClick={marcarPronta} disabled={selecionada.status === 'pronta_envio'} className={clinicSuccessButtonClass}>
                        <CheckCircle2 className="h-4 w-4" />{selecionada.status === 'pronta_envio' ? 'Liberada para lote' : 'Liberar para lote'}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </section>

            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_3px_16px_rgba(15,23,42,0.035)]">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <h2 className="text-sm font-bold text-slate-900">Lotes TISS</h2>
                <Link to="/clinica/lotes-tiss" className="inline-flex items-center gap-1 rounded-lg bg-[#0757f2] px-3 py-2 text-[10px] font-semibold text-white"><Plus className="h-3 w-3" />Novo lote</Link>
              </div>
              <div className="grid grid-cols-3 gap-1 border-b border-slate-100 bg-slate-50 p-2">
                {[
                  ['elaboracao','Em elaboração'],
                  ['enviados','Enviados'],
                  ['rejeitados','Rejeitados'],
                ].map(([value,label]) => <button key={value} onClick={() => setLotTab(value)} className={`rounded-lg px-2 py-2 text-[10px] font-semibold ${lotTab===value ? 'bg-white text-[#0757f2] shadow-sm' : 'text-slate-500'}`}>{label}</button>)}
              </div>
              <div className="max-h-[470px] space-y-2 overflow-y-auto p-3">
                {lotesFiltrados.length ? lotesFiltrados.map((lote) => (
                  <button key={lote.id} type="button" onClick={() => setLoteSelecionadoId(lote.id)} className={`w-full rounded-lg border p-3 text-left ${lote.id===loteSelecionadoId ? 'border-blue-200 bg-blue-50/60' : 'border-slate-200 bg-white'}`}>
                    <div className="flex items-start justify-between gap-2"><p className="text-xs font-bold text-slate-900">Lote #{lote.numero_lote}</p><ClinicStatusBadge tone={lotTone[lote.status] || 'slate'}>{lote.status}</ClinicStatusBadge></div>
                    <p className="mt-1 text-[10px] text-slate-500">{lote.convenios?.nome || 'Operadora'} · TISS {lote.versao_tiss}</p>
                    <p className="mt-2 text-[10px] text-slate-500">{lote.quantidade_guias || lote.clinica_lote_guias?.length || 0} guias <span className="px-2">•</span> <strong className="text-slate-800">{money(lote.valor_total)}</strong></p>
                  </button>
                )) : <div className="py-8 text-center text-xs text-slate-500">Nenhum lote nesta categoria.</div>}
              </div>
              {loteSelecionado && (
                <div className="border-t border-slate-100 bg-slate-50/60 p-4">
                  <p className="text-xs font-bold text-slate-900">Resumo do lote selecionado</p>
                  <p className="mt-1 text-[10px] text-slate-500">{loteSelecionado.quantidade_guias || loteSelecionado.clinica_lote_guias?.length || 0} guias</p>
                  <div className="mt-3 flex items-end justify-between"><div><p className="text-[9px] text-slate-400">Valor total</p><p className="text-lg font-extrabold text-slate-950">{money(loteSelecionado.valor_total)}</p></div><ClinicStatusBadge tone={lotTone[loteSelecionado.status] || 'slate'}>{loteSelecionado.status}</ClinicStatusBadge></div>
                  <Link to="/clinica/lotes-tiss" className={`${clinicPrimaryButtonClass} mt-3 w-full`}><Send className="h-4 w-4" />Abrir lote</Link>
                </div>
              )}
            </section>
          </div>
        </>
      )}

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
        footer={<div className="flex justify-end gap-2"><button type="button" onClick={() => setItemModal(false)} className={clinicSecondaryButtonClass}>Cancelar</button><button type="submit" form="clinic-add-tuss-item" disabled={precificacaoLoading || !precificacao || Boolean(precificacaoErro) || (lancamentoTipo === 'outra_despesa' && !item.unidadeMedida)} className={clinicPrimaryButtonClass}>{precificacaoLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}{lancamentoTipo === 'outra_despesa' ? 'Adicionar despesa' : 'Adicionar procedimento'}</button></div>}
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
                      setTussSelecionado(null)
                      setTussBusca(event.target.value)
                    }}
                    autoComplete="off"
                  />
                  {tussLoading && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[#0757f2]" />}

                  {tussResultados.length > 0 && (
                    <div className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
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

          <ClinicFormSection title="Execução e quantidade" description="Dados de quantidade, data/hora e fator de redução ou acréscimo." icon={CalendarDays}>
            <ClinicFormGrid>
              <ClinicFormField label="Quantidade" required>
                <input type="number" min="0.0001" step="0.0001" inputMode="decimal" required className={clinicFieldClass} value={item.quantidade} onChange={(e) => setItem({ ...item, quantidade: e.target.value })} />
              </ClinicFormField>
              {lancamentoTipo === 'outra_despesa' && (
                <ClinicFormField label="Unidade de medida TISS 60" required>
                  <select required className={clinicFieldClass} value={item.unidadeMedida} onChange={(e) => setItem({ ...item, unidadeMedida: e.target.value })}>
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
            <ClinicFormSection title="Identificação regulatória" description="Preencha somente quando aplicável ao material, medicamento ou OPME." icon={FileText} tone="violet">
              <ClinicFormGrid columns={3}>
                <ClinicFormField label="Registro ANVISA">
                  <input className={clinicFieldClass} value={item.registroAnvisa} onChange={(e) => setItem({ ...item, registroAnvisa: e.target.value })} />
                </ClinicFormField>
                <ClinicFormField label="Referência no fabricante">
                  <input className={clinicFieldClass} value={item.referenciaFabricante} onChange={(e) => setItem({ ...item, referenciaFabricante: e.target.value })} />
                </ClinicFormField>
                <ClinicFormField label="Autorização de funcionamento">
                  <input className={clinicFieldClass} value={item.autorizacaoFuncionamento} onChange={(e) => setItem({ ...item, autorizacaoFuncionamento: e.target.value })} />
                </ClinicFormField>
              </ClinicFormGrid>
            </ClinicFormSection>
          )}
        </form>
      </ClinicModal>
    </ClinicPage>
  )
}
