import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Calculator, FileSpreadsheet, Link2, Loader2, Plus, FileText, Settings2,
  ShieldCheck, Stethoscope, Table2
} from 'lucide-react'
import {
  ClinicCombobox, ClinicEmptyState, ClinicFormField, ClinicFormGrid, ClinicFormHint,
  ClinicFormSection, ClinicLoading, ClinicMetricCard, ClinicPage, ClinicPageHeader,
  ClinicPanel, ClinicSearch, ClinicStatusBadge, clinicFieldClass,
  clinicPrimaryButtonClass, clinicSecondaryButtonClass
} from '../../../components/clinica/ClinicUI'
import { ClinicModal, ClinicTabs } from '../../../components/clinica/ClinicOverlay'
import ClinicDataTable from '../../../components/clinica/ClinicDataTable'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { clinicSuccess } from '../../../lib/clinicFeedback'
import { listarConveniosClinica, listarUnidadesClinica } from '../../../services/clinicaCadastrosService'
import {
  METODO_POR_TIPO_TABELA,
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

const hoje = () => new Date().toISOString().slice(0, 10)

const tabelaVazia = {
  nome: '', tipo: 'AMB90', edicao: '', metodoCalculo: 'ch_sadt_filme',
  vigenciaInicio: hoje(), vigenciaFim: '', fonte: 'manual',
  documentoReferencia: '', licencaReferencia: '', status: 'ativo',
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
  ajustePercentual: '0', vigenciaInicio: hoje(), vigenciaFim: '',
}

const referenciaVazia = {
  componente: 'HM', codigo: '', valor: '', vigenciaInicio: hoje(), vigenciaFim: '',
}

const simuladorVazio = {
  convenioId: '', tabelaTuss: '22', codigoTuss: '', quantidade: '1',
  dataHora: new Date().toISOString().slice(0, 16), urgencia: false,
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

const COMPONENTES = ['total','honorario','sadt','filme','uco','anestesia','outros']

const money = (value) => Number(value || 0).toLocaleString('pt-BR', {
  style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 4
})

export default function ContratosTabelasClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [tab, setTab] = useState('tabelas')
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
  const [modalItem, setModalItem] = useState(false)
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
  const [simulador, setSimulador] = useState(simuladorVazio)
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
        : null)
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar contratos e tabelas.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  const carregarTabelaDetalhe = useCallback(async (tabela) => {
    if (!tenantAtual?.id || !tabela?.id) {
      setItens([])
      setRegrasTabela([])
      setInstrucoesTabela([])
      return
    }
    try {
      const [itensRows, regrasRows, instrucoesRows] = await Promise.all([
        listarItensTabelaPrecificacaoClinica({ tenantId: tenantAtual.id, tabelaId: tabela.id }),
        listarRegrasPrecificacaoClinica({ tenantId: tenantAtual.id, tabelaId: tabela.id }),
        listarInstrucoesTabelaClinica({ tenantId: tenantAtual.id, tabelaId: tabela.id }),
      ])
      setItens(itensRows)
      setRegrasTabela(regrasRows)
      setInstrucoesTabela(instrucoesRows)
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar itens e regras da tabela.')
    }
  }, [tenantAtual?.id])

  useEffect(() => { void carregarTabelaDetalhe(tabelaSelecionada) }, [carregarTabelaDetalhe, tabelaSelecionada?.id])

  const tabelasFiltradas = useMemo(() => {
    const termo = buscaTabela.trim().toLowerCase()
    if (!termo) return tabelas
    return tabelas.filter((row) => [row.nome, row.tipo, row.edicao, row.metodo_calculo]
      .filter(Boolean).join(' ').toLowerCase().includes(termo))
  }, [tabelas, buscaTabela])

  const salvarTabela = async (event) => {
    event.preventDefault()
    setSalvando(true)
    try {
      const row = await salvarTabelaPrecificacaoClinica({ tenantId: tenantAtual.id, tabela: tabelaForm })
      setModalTabela(false)
      setTabelaForm(tabelaVazia)
      await carregar()
      setTabelaSelecionada(row)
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
        tabelaId: tabelaSelecionada?.id || null,
        contratoId: tabelaSelecionada ? null : contratoSelecionado?.id || null,
        regra: regraForm,
      })
      setModalRegra(false)
      setRegraForm(regraVazia)
      if (tabelaSelecionada) await carregarTabelaDetalhe(tabelaSelecionada)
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
        <ClinicMetricCard label="Tabelas" value={tabelas.length} hint="edições e vigências cadastradas" icon={Table2} tone="sky" />
        <ClinicMetricCard label="Contratos" value={contratos.length} hint="convênios e condições comerciais" icon={FileText} tone="violet" />
        <ClinicMetricCard label="AMB / CBHPM" value={tabelas.filter((t) => ['AMB90','AMB92','AMB96','AMB99','CBHPM'].includes(t.tipo)).length} hint="tabelas médicas estruturadas" icon={Stethoscope} tone="emerald" />
        <ClinicMetricCard label="Referenciais" value={tabelas.filter((t) => ['SIMPRO','BRASINDICE','PROPRIA'].includes(t.tipo)).length} hint="materiais, medicamentos e próprias" icon={FileSpreadsheet} tone="amber" />
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_3px_16px_rgba(15,23,42,0.035)]">
        <ClinicTabs value={tab} onChange={setTab} items={[
          { value: 'tabelas', label: 'Tabelas e regras' },
          { value: 'contratos', label: 'Contratos' },
          { value: 'simulador', label: 'Simulador' },
        ]} />
      </section>

      {tab === 'tabelas' && (
        <div className="grid gap-4 xl:grid-cols-[400px_minmax(0,1fr)]">
          <ClinicPanel
            className="xl:sticky xl:top-[88px] xl:self-start"
            title="Tabelas comerciais"
            description="Cada edição mantém sua própria vigência e regras documentais."
            icon={Table2}
            action={<button type="button" className={clinicPrimaryButtonClass} onClick={() => { setTabelaForm(tabelaVazia); setModalTabela(true) }}><Plus className="h-4 w-4" />Nova tabela</button>}
          >
            <div className="mb-3">
              <ClinicSearch value={buscaTabela} onChange={(e) => setBuscaTabela(e.target.value)} placeholder="Buscar tabela ou edição..." />
            </div>
            <div className="space-y-2">
              {tabelasFiltradas.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => setTabelaSelecionada(row)}
                  className={`w-full rounded-xl border p-3 text-left transition ${tabelaSelecionada?.id === row.id ? 'border-blue-300 bg-blue-50/70' : 'border-slate-200 hover:border-blue-200'}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">{row.nome}</p>
                      <p className="mt-1 text-[10px] text-slate-500">{row.tipo}{row.edicao ? ` · ${row.edicao}` : ''} · {row.metodo_calculo}</p>
                    </div>
                    <ClinicStatusBadge tone={row.status === 'ativo' ? 'emerald' : 'slate'}>{row.status}</ClinicStatusBadge>
                  </div>
                  <div className="mt-3 flex gap-3 text-[10px] text-slate-500">
                    <span>{row.total_itens} item(ns)</span><span>{row.total_regras} regra(s)</span>
                  </div>
                </button>
              ))}
              {!tabelasFiltradas.length && <ClinicEmptyState title="Nenhuma tabela cadastrada" description="Cadastre a edição da tabela para começar." icon={Table2} />}
            </div>
          </ClinicPanel>

          {tabelaSelecionada ? (
            <div className="space-y-4">
              <ClinicPanel
                title={tabelaSelecionada.nome}
                description={`${tabelaSelecionada.tipo}${tabelaSelecionada.edicao ? ` · ${tabelaSelecionada.edicao}` : ''} · vigência ${tabelaSelecionada.vigencia_inicio} a ${tabelaSelecionada.vigencia_fim || 'aberta'}`}
                icon={FileSpreadsheet}
                action={
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={clinicSecondaryButtonClass} onClick={() => {
                      setItemForm({ ...itemVazio, vigenciaInicio: tabelaSelecionada.vigencia_inicio || hoje() })
                      setModalItem(true)
                    }}><Plus className="h-4 w-4" />Item / de-para</button>
                    <button type="button" className={clinicSecondaryButtonClass} onClick={() => {
                      setRegraForm({ ...regraVazia, origem: 'documento_tabela', vigenciaInicio: tabelaSelecionada.vigencia_inicio || hoje() })
                      setModalRegra(true)
                    }}><Settings2 className="h-4 w-4" />Regra</button>
                  </div>
                }
              >
                <div className="grid gap-3 md:grid-cols-4">
                  <div className="rounded-xl bg-slate-50 p-3"><p className="text-[10px] uppercase text-slate-400">Método</p><p className="mt-1 text-xs font-bold text-slate-900">{tabelaSelecionada.metodo_calculo}</p></div>
                  <div className="rounded-xl bg-slate-50 p-3"><p className="text-[10px] uppercase text-slate-400">Fonte</p><p className="mt-1 text-xs font-bold text-slate-900">{tabelaSelecionada.fonte}</p></div>
                  <div className="rounded-xl bg-slate-50 p-3"><p className="text-[10px] uppercase text-slate-400">Itens</p><p className="mt-1 text-xs font-bold text-slate-900">{itens.length}</p></div>
                  <div className="rounded-xl bg-slate-50 p-3"><p className="text-[10px] uppercase text-slate-400">Instruções / regras</p><p className="mt-1 text-xs font-bold text-slate-900">{instrucoesTabela.length} / {regrasTabela.length}</p></div>
                </div>
                {tabelaSelecionada.documento_referencia && <p className="mt-3 text-xs text-slate-500">Documento: {tabelaSelecionada.documento_referencia}</p>}
              </ClinicPanel>

              <ClinicPanel title="Itens e de-para TUSS" description="Inclui procedimentos, cirurgias, SADT, terapias, taxas, materiais, medicamentos e demais itens faturáveis." icon={Link2}>
                <ClinicDataTable
                  data={itens}
                  emptyTitle="Sem itens"
                  emptyDescription="Cadastre os itens desta edição e seus códigos TUSS correspondentes."
                  emptyIcon={Link2}
                  minWidth="980px"
                  pageSize={15}
                  initialSort={{ key:'codigo_origem', direction:'asc' }}
                  columns={[
                    { key:'codigo_origem', header:'Origem', className:'text-xs font-bold text-slate-900' },
                    { key:'descricao', header:'Descrição', className:'text-xs text-slate-600' },
                    { key:'categoria', header:'Categoria', cell:(item)=><ClinicStatusBadge tone="sky">{item.categoria}</ClinicStatusBadge> },
                    { key:'tuss', header:'TUSS', sortValue:(item)=>item.deparas_tuss?.[0]?.codigo_tuss || '', className:'text-xs text-slate-600', cell:(item)=>{const depara=item.deparas_tuss?.[0];return depara?`${String(depara.tabela_tuss).padStart(2, '0')} · ${depara.codigo_tuss}`:'—'} },
                    { key:'componentes_amb', header:'CH/SADT/Filme', sortValue:(item)=>Number(item.quantidade_hm||item.quantidade_ch||0)+Number(item.quantidade_sadt||0)+Number(item.quantidade_filme_m2||item.quantidade_filme||0), className:'text-xs text-slate-600', cell:(item)=>`${Number(item.quantidade_hm || item.quantidade_ch || 0)} HM / ${Number(item.quantidade_sadt || 0)} SADT / ${Number(item.quantidade_filme_m2 || item.quantidade_filme || 0)} m²` },
                    { key:'porte_uco', header:'Porte/UCO', sortValue:(item)=>item.porte || Number(item.quantidade_uco || 0), className:'text-xs text-slate-600', cell:(item)=>`${item.porte || '—'} / ${Number(item.quantidade_uco || 0)}` },
                    { key:'valor_base', header:'Valor', className:'text-xs font-semibold text-slate-800', cell:(item)=>item.valor_base==null?'—':money(item.valor_base) },
                  ]}
                />
              </ClinicPanel>

              <ClinicPanel title="Instruções documentais da tabela" description="Regras e orientações extraídas do documento oficial da edição, com vigência, página e nível de automação." icon={FileText}>
                {instrucoesTabela.length ? (
                  <ClinicDataTable
                    data={instrucoesTabela}
                    emptyTitle="Sem instruções documentais"
                    emptyDescription="Nenhum documento de instruções foi associado a esta edição."
                    emptyIcon={FileText}
                    minWidth="1040px"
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
                ) : <ClinicEmptyState title="Sem instruções documentais" description="Associe as instruções da edição para manter as regras auditáveis." icon={FileText} />}
              </ClinicPanel>

              <ClinicPanel title="Regras da própria tabela" description="Regras extraídas do documento da edição e regras manuais complementares. São aplicadas antes das exceções do contrato." icon={Settings2}>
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
              </ClinicPanel>
            </div>
          ) : <ClinicPanel><ClinicEmptyState title="Selecione uma tabela" description="Escolha uma tabela à esquerda para gerenciar itens, TUSS e regras." icon={Table2} /></ClinicPanel>}
        </div>
      )}

      {tab === 'contratos' && (
        <div className="grid gap-4 xl:grid-cols-[400px_minmax(0,1fr)]">
          <ClinicPanel
            title="Contratos por convênio"
            description="Vigência, unidade e tabelas utilizadas para cada operadora."
            icon={FileText}
            action={<button type="button" className={clinicPrimaryButtonClass} onClick={() => { setContratoForm(contratoVazio); setModalContrato(true) }}><Plus className="h-4 w-4" />Novo contrato</button>}
          >
            <div className="space-y-2">
              {contratos.map((row) => (
                <button key={row.id} type="button" onClick={() => setContratoSelecionado(row)} className={`w-full rounded-xl border p-3 text-left transition ${contratoSelecionado?.id === row.id ? 'border-blue-300 bg-blue-50/70' : 'border-slate-200 hover:border-blue-200'}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0"><p className="truncate text-sm font-bold text-slate-900">{row.nome}</p><p className="mt-1 text-[10px] text-slate-500">{row.convenios?.nome || 'Convênio'} · {row.unidades?.nome || 'Todas as unidades'}</p></div>
                    <ClinicStatusBadge tone={row.status === 'ativo' ? 'emerald' : 'slate'}>{row.status}</ClinicStatusBadge>
                  </div>
                  <p className="mt-2 text-[10px] text-slate-500">{row.vigencia_inicio} a {row.vigencia_fim || 'vigência aberta'}</p>
                </button>
              ))}
              {!contratos.length && <ClinicEmptyState title="Nenhum contrato" description="Cadastre o contrato comercial do convênio." icon={FileText} />}
            </div>
          </ClinicPanel>

          {contratoSelecionado ? (
            <div className="space-y-4">
              <ClinicPanel
                title={contratoSelecionado.nome}
                description={`${contratoSelecionado.convenios?.nome || 'Convênio'} · ${contratoSelecionado.vigencia_inicio} a ${contratoSelecionado.vigencia_fim || 'aberta'}`}
                icon={FileText}
                action={<div className="flex flex-wrap gap-2">
                  <button type="button" className={clinicSecondaryButtonClass} onClick={() => {
                    setVinculoForm({ ...vinculoVazio, vigenciaInicio: contratoSelecionado.vigencia_inicio || hoje() })
                    setModalVinculo(true)
                  }}><Link2 className="h-4 w-4" />Vincular tabela</button>
                  <button type="button" className={clinicSecondaryButtonClass} onClick={() => {
                    setReferenciaForm({ ...referenciaVazia, vigenciaInicio: contratoSelecionado.vigencia_inicio || hoje() })
                    setModalReferencia(true)
                  }}><Plus className="h-4 w-4" />CH/UCO/Porte</button>
                  <button type="button" className={clinicSecondaryButtonClass} onClick={() => {
                    setTabelaSelecionada(null)
                    setRegraForm({ ...regraVazia, origem: 'contratual', vigenciaInicio: contratoSelecionado.vigencia_inicio || hoje() })
                    setModalRegra(true)
                  }}><Settings2 className="h-4 w-4" />Exceção financeira</button>
                </div>}
              >
                <div className="grid gap-3 md:grid-cols-3">
                  <div className="rounded-xl bg-slate-50 p-3"><p className="text-[10px] uppercase text-slate-400">Tabelas vinculadas</p><p className="mt-1 text-xl font-extrabold text-slate-900">{contratoSelecionado.clinica_contrato_tabelas_precificacao?.length || 0}</p></div>
                  <div className="rounded-xl bg-slate-50 p-3"><p className="text-[10px] uppercase text-slate-400">Referências</p><p className="mt-1 text-xl font-extrabold text-slate-900">{contratoSelecionado.clinica_contrato_referencias_precificacao?.length || 0}</p></div>
                  <div className="rounded-xl bg-slate-50 p-3"><p className="text-[10px] uppercase text-slate-400">Exceções financeiras</p><p className="mt-1 text-xl font-extrabold text-slate-900">{contratoSelecionado.clinica_regras_precificacao?.length || 0}</p></div>
                </div>
              </ClinicPanel>

              <ClinicPanel title="Regras e exceções contratuais" description="Condições operacionais e diretrizes do contrato selecionado. Não são multiplicadores de preço nem bloqueios automáticos." icon={ShieldCheck}>
                {Array.isArray(contratoSelecionado.metadata?.regras_contratuais) && contratoSelecionado.metadata.regras_contratuais.length > 0 ? (
                  <div className="space-y-3">
                    {[
                      ['operacional', 'Regras operacionais'],
                      ['excecao', 'Exceções contratuais'],
                      ['diretriz', 'Diretrizes terapêuticas'],
                    ].map(([tipo, titulo]) => {
                      const regras = contratoSelecionado.metadata.regras_contratuais.filter((r) => r.tipo === tipo)
                      return regras.length > 0 && (
                        <details key={tipo} className="rounded-xl border border-slate-200 bg-white" open={tipo === 'operacional'}>
                          <summary className="flex cursor-pointer items-center justify-between gap-2 p-4 font-semibold text-sm text-slate-800">
                            {titulo}<ClinicStatusBadge tone="sky">{regras.length} registros</ClinicStatusBadge>
                          </summary>
                          <div className="space-y-2 border-t border-slate-100 p-3">
                            {regras.map((r, index) => (
                              <div key={r.codigo || index} className="rounded-lg border border-slate-200 p-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="text-xs font-bold text-slate-900">{String(r.codigo || 'Regra').replaceAll('_', ' ')}</p>
                                  <ClinicStatusBadge tone={r.codigo === 'GLOSA' && contratoSelecionado.metadata.segundo_recurso_canal ? 'amber' : 'slate'}>{r.codigo === 'GLOSA' && contratoSelecionado.metadata.segundo_recurso_canal ? 'Segundo recurso parametrizado' : 'Referência documental'}</ClinicStatusBadge>
                                </div>
                                <p className="mt-2 text-sm leading-relaxed text-slate-700 whitespace-pre-wrap">{r.regra}</p>
                                <p className="mt-2 text-xs text-slate-500">{[r.clausula && 'Cláusula: ' + r.clausula, r.pagina && 'Pág. ' + r.pagina].filter(Boolean).join(' · ')}</p>
                              </div>
                            ))}
                          </div>
                        </details>
                      )
                    })}
                    {contratoSelecionado.metadata.documento_referencia && <p className="break-words text-xs text-slate-500">Fonte: {contratoSelecionado.metadata.documento_referencia}</p>}
                  </div>
                ) : <p className="text-sm text-slate-500">Nenhuma condição estruturada cadastrada neste contrato.</p>}
                {contratoSelecionado.observacoes && <details className="mt-3 rounded-xl border border-slate-200 p-3"><summary className="cursor-pointer text-sm font-semibold text-slate-800">Observações e condições comerciais</summary><p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-600">{contratoSelecionado.observacoes}</p></details>}
              </ClinicPanel>
              <ClinicPanel title="Exceções de precificação" description="Regras financeiras aplicadas pelo motor de cálculo. Não confundir com condições documentais." icon={Settings2}>
                {(contratoSelecionado.clinica_regras_precificacao || []).length ? (
                  <div className="space-y-2">{contratoSelecionado.clinica_regras_precificacao.map((r) => <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3"><div><p className="text-sm font-semibold text-slate-800">{r.nome}</p><p className="text-xs text-slate-500">{String(r.tipo_regra || '').replaceAll('_',' ')} · {r.origem}</p></div><ClinicStatusBadge tone={r.ativo ? 'emerald' : 'slate'}>{r.ativo ? 'Ativa' : 'Inativa'}</ClinicStatusBadge></div>)}</div>
                ) : <p className="text-sm text-slate-500">Nenhuma exceção financeira cadastrada.</p>}
              </ClinicPanel>

              <ClinicPanel title="Tabelas do contrato" description="Defina prioridade, categoria e ajuste negociado." icon={Table2}>
                <div className="space-y-2">
                  {(contratoSelecionado.clinica_contrato_tabelas_precificacao || []).map((v) => (
                    <div key={v.id} className="rounded-xl border border-slate-200 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div><p className="text-xs font-bold text-slate-900">{v.clinica_tabelas_precificacao?.nome || 'Tabela'}</p><p className="mt-1 text-[10px] text-slate-500">{v.clinica_tabelas_precificacao?.tipo} · {v.escopo_categoria} · prioridade {v.prioridade}</p></div>
                        <ClinicStatusBadge tone={Number(v.ajuste_percentual || 0) === 0 ? 'slate' : 'amber'}>{Number(v.ajuste_percentual || 0)}%</ClinicStatusBadge>
                      </div>
                    </div>
                  ))}
                  {!contratoSelecionado.clinica_contrato_tabelas_precificacao?.length && <p className="text-xs text-slate-500">Nenhuma tabela vinculada.</p>}
                </div>
              </ClinicPanel>

              <ClinicPanel title="Valores de referência" description="CH, SADT, filme, UCO e portes negociados por vigência." icon={Calculator}>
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
              </ClinicPanel>
            </div>
          ) : <ClinicPanel><ClinicEmptyState title="Selecione um contrato" description="Escolha um contrato à esquerda para parametrizar as tabelas e valores." icon={FileText} /></ClinicPanel>}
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
                  setTabelaForm({ ...tabelaForm, tipo, metodoCalculo: METODO_POR_TIPO_TABELA[tipo] })
                }}>{TIPOS_TABELA.map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select>
              </ClinicFormField>
              <ClinicFormField label="Edição / ano">
                <input className={clinicFieldClass} value={tabelaForm.edicao} onChange={(e) => setTabelaForm({ ...tabelaForm, edicao: e.target.value })} placeholder="Ex.: 2026" />
              </ClinicFormField>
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
                <input className={clinicFieldClass} value={tabelaForm.licencaReferencia} onChange={(e) => setTabelaForm({ ...tabelaForm, licencaReferencia: e.target.value })} placeholder="Licença, fornecedor ou referência" />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
          <button disabled={salvando} className={clinicPrimaryButtonClass + ' w-full'} type="submit">{salvando && <Loader2 className="h-4 w-4 animate-spin" />}Salvar tabela</button>
        </form>
      </ClinicModal>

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
              <ClinicFormField label="Unidade de cobrança">
                <input className={clinicFieldClass} value={itemForm.unidadeCobranca} onChange={(e) => setItemForm({ ...itemForm, unidadeCobranca: e.target.value })} placeholder="Unidade" />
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

      <ClinicModal open={modalRegra} onOpenChange={setModalRegra} title={tabelaSelecionada ? 'Regra da tabela' : 'Exceção contratual'} description="Cadastre regras do documento ou regras manuais com vigência e condições." size="xl">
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

      <ClinicModal open={modalContrato} onOpenChange={setModalContrato} title="Novo contrato" description="Cadastre vigência e convênio; depois vincule tabelas e referências." size="lg">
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

      <ClinicModal open={modalVinculo} onOpenChange={setModalVinculo} title="Vincular tabela ao contrato" description="Escolha a tabela, o escopo e a prioridade." size="lg">
        <form onSubmit={salvarVinculo} className="space-y-4">
          <ClinicFormSection title="Vincular tabela ao contrato" description="Defina qual tabela vale para o contrato e em qual período." icon={Link2} tone="blue">
            <ClinicFormGrid>
              <ClinicFormField label="Tabela" required className="md:col-span-2">
                <ClinicCombobox value={vinculoForm.tabelaId} onChange={(value) => setVinculoForm({ ...vinculoForm, tabelaId: value })} options={tabelas.map((item) => ({ value:item.id,label:item.nome,description:`${item.tipo} · ${item.edicao || ''}` }))} placeholder="Selecione a tabela" required />
              </ClinicFormField>
              <ClinicFormField label="Escopo">
                <select className={clinicFieldClass} value={vinculoForm.escopoCategoria} onChange={(e) => setVinculoForm({ ...vinculoForm, escopoCategoria: e.target.value })}><option value="todos">Todos os itens</option>{CATEGORIAS.map((item) => <option key={item} value={item}>{item}</option>)}</select>
              </ClinicFormField>
              <ClinicFormField label="Prioridade" hint="Maior prioridade prevalece quando houver mais de um vínculo aplicável.">
                <input type="number" min="0" className={clinicFieldClass} value={vinculoForm.prioridade} onChange={(e) => setVinculoForm({ ...vinculoForm, prioridade: e.target.value })} placeholder="0" />
              </ClinicFormField>
              <ClinicFormField label="Ajuste negociado" hint="Percentual aplicado sobre a tabela base.">
                <input type="number" step="0.0001" inputMode="decimal" className={clinicFieldClass} value={vinculoForm.ajustePercentual} onChange={(e) => setVinculoForm({ ...vinculoForm, ajustePercentual: e.target.value })} placeholder="%" />
              </ClinicFormField>
              <ClinicFormField label="Vigência inicial" required>
                <input type="date" required className={clinicFieldClass} value={vinculoForm.vigenciaInicio} onChange={(e) => setVinculoForm({ ...vinculoForm, vigenciaInicio: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Vigência final">
                <input type="date" className={clinicFieldClass} value={vinculoForm.vigenciaFim} onChange={(e) => setVinculoForm({ ...vinculoForm, vigenciaFim: e.target.value })} />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
          <button disabled={salvando} className={clinicPrimaryButtonClass + ' w-full'} type="submit">{salvando && <Loader2 className="h-4 w-4 animate-spin" />}Vincular tabela</button>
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
