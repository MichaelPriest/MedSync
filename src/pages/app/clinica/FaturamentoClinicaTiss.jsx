import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle, CheckCircle2, CircleDollarSign, FileText, Layers3,
  Loader2, Plus, Save
} from 'lucide-react'
import {
  ClinicEmptyState,
  ClinicLoading,
  ClinicMetricCard,
  ClinicPage,
  ClinicPageHeader,
  ClinicPanel,
  ClinicStatusBadge,
  clinicFieldClass,
  clinicPrimaryButtonClass,
  clinicSecondaryButtonClass,
  clinicSuccessButtonClass,
} from '../../../components/clinica/ClinicUI'
import { ClinicModal, ClinicTabs } from '../../../components/clinica/ClinicOverlay'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { clinicConfirm, clinicSuccess, clinicWarning } from '../../../lib/clinicFeedback'
import {
  adicionarItemGuiaClinica,
  atualizarGuiaClinica,
  avaliarPendenciasGuia,
  listarGuiasClinica,
  listarItensGuiaClinica,
  listarLotesClinica,
  listarProfissionaisClinica
} from '../../../services/clinicaTissRuntimeService'

const money = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const lotTone = {
  rascunho: 'slate',
  pronto_envio: 'emerald',
  enviado: 'sky',
  protocolado: 'violet',
  processado: 'emerald',
  rejeitado: 'rose',
}

export default function FaturamentoClinicaTiss() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [guias, setGuias] = useState([])
  const [lotes, setLotes] = useState([])
  const [profissionais, setProfissionais] = useState([])
  const [selecionada, setSelecionada] = useState(null)
  const [itens, setItens] = useState([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('cabecalho')
  const [itemModal, setItemModal] = useState(false)
  const [cab, setCab] = useState({ numeroGuiaPrestador: '', numeroGuiaOperadora: '', numeroLote: '', protocolo: '' })
  const [item, setItem] = useState({ codigoTabela: '22', codigoProcedimento: '', descricao: '', quantidade: '1', valorUnitario: '', profissionalId: '', cbo: '' })

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const [g, p, l] = await Promise.all([
        listarGuiasClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
        listarProfissionaisClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
        listarLotesClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
      ])
      setGuias(g)
      setProfissionais(p)
      setLotes(l)
      setSelecionada((anterior) => {
        if (anterior) return g.find((x) => x.id === anterior.id) || g[0] || null
        return g[0] || null
      })
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar faturamento TISS.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  useEffect(() => {
    if (!selecionada) {
      setItens([])
      return
    }
    setCab({
      numeroGuiaPrestador: selecionada.numero_guia_prestador || '',
      numeroGuiaOperadora: selecionada.numero_guia_operadora || '',
      numeroLote: selecionada.numero_lote || '',
      protocolo: selecionada.protocolo || ''
    })
    void listarItensGuiaClinica({ tenantId: tenantAtual?.id, guiaId: selecionada.id })
      .then(setItens)
      .catch((error) => notify.error(error.message || 'Falha ao carregar itens da guia.'))
  }, [selecionada?.id, tenantAtual?.id])

  const stats = useMemo(() => {
    const prontas = guias.filter((g) => g.status === 'pronta_envio')
    const pendentes = guias.filter((g) => avaliarPendenciasGuia(g).length > 0)
    return {
      total: guias.length,
      prontas: prontas.length,
      pendentes: pendentes.length,
      valor: prontas.reduce((sum, g) => sum + Number(g.valor_total || 0), 0),
    }
  }, [guias])

  const salvarCabecalho = async () => {
    if (!selecionada) return
    try {
      await atualizarGuiaClinica({ tenantId: tenantAtual.id, guiaId: selecionada.id, patch: cab })
      notify.success('Cabeçalho da guia atualizado.')
      await carregar()
    } catch (error) {
      notify.error(error.message || 'Falha ao atualizar guia.')
    }
  }

  const adicionarItem = async (event) => {
    event.preventDefault()
    if (!selecionada) return
    try {
      const prof = profissionais.find((p) => p.id === item.profissionalId)
      await adicionarItemGuiaClinica({
        tenantId: tenantAtual.id,
        guiaId: selecionada.id,
        item: { ...item, cbo: item.cbo || prof?.cbo || '' }
      })
      setItem({ codigoTabela: '22', codigoProcedimento: '', descricao: '', quantidade: '1', valorUnitario: '', profissionalId: '', cbo: '' })
      setItens(await listarItensGuiaClinica({ tenantId: tenantAtual.id, guiaId: selecionada.id }))
      setItemModal(false)
      await carregar()
      await clinicSuccess('Procedimento incluído!', 'O item TUSS foi adicionado à guia clínica.')
    } catch (error) {
      notify.error(error.message || 'Falha ao incluir procedimento.')
    }
  }

  const marcarPronta = async () => {
    if (!selecionada) return
    const guiaAtual = guias.find((g) => g.id === selecionada.id) || selecionada
    const pendencias = avaliarPendenciasGuia({
      ...guiaAtual,
      numero_guia_prestador: cab.numeroGuiaPrestador || guiaAtual.numero_guia_prestador,
      tem_itens: itens.length > 0
    })
    if (pendencias.length) {
      await clinicWarning('Existem pendências na guia', pendencias.join(' · '))
      return
    }

    const confirmado = await clinicConfirm({
      title: 'Liberar esta guia para lote?',
      text: 'A guia ficará disponível para composição de lote TISS.',
      confirmText: 'Liberar guia',
      icon: 'question',
    })
    if (!confirmado) return

    try {
      await atualizarGuiaClinica({
        tenantId: tenantAtual.id,
        guiaId: selecionada.id,
        patch: { ...cab, status: 'pronta_envio' }
      })
      await carregar()
      await clinicSuccess('Guia liberada para lote!', 'A guia está pronta para ser incluída em um lote TISS.')
    } catch (error) {
      notify.error(error.message || 'Falha ao liberar guia.')
    }
  }

  const pendenciasSelecionada = selecionada ? avaliarPendenciasGuia({
    ...selecionada,
    numero_guia_prestador: cab.numeroGuiaPrestador || selecionada.numero_guia_prestador,
    tem_itens: itens.length > 0,
  }) : []

  return (
    <ClinicPage>
      <ClinicPageHeader
        title="Faturamento TISS"
        description="Revise guias clínicas, procedimentos TUSS, executantes e pendências antes da liberação para lote."
        icon={CircleDollarSign}
        meta={<ClinicStatusBadge tone="violet">Pré-faturamento</ClinicStatusBadge>}
        actions={
          <Link to="/clinica/lotes-tiss" className={clinicPrimaryButtonClass}>
            <Layers3 className="h-4 w-4" />Gerenciar lotes
          </Link>
        }
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ClinicMetricCard label="Guias clínicas" value={stats.total} hint="na fila de faturamento" icon={FileText} tone="sky" />
        <ClinicMetricCard label="Com pendências" value={stats.pendentes} hint="exigem revisão" icon={AlertTriangle} tone="amber" />
        <ClinicMetricCard label="Prontas" value={stats.prontas} hint="liberadas para lote" icon={CheckCircle2} tone="emerald" />
        <ClinicMetricCard label="Valor pronto" value={money(stats.valor)} hint="somatório das guias prontas" icon={CircleDollarSign} tone="violet" />
      </section>

      <div className="grid gap-4 2xl:grid-cols-[minmax(330px,0.8fr)_minmax(520px,1.35fr)_minmax(300px,0.72fr)]">
        <ClinicPanel
          title="Guias para revisão"
          description="Selecione uma guia para abrir o editor."
          icon={FileText}
          contentClassName="p-3 sm:p-3"
        >
          {loading ? <ClinicLoading label="Carregando guias..." /> : guias.length ? (
            <div className="max-h-[760px] space-y-2 overflow-y-auto pr-1">
              {guias.map((g) => {
                const pend = avaliarPendenciasGuia(g)
                const active = selecionada?.id === g.id
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => { setSelecionada(g); setTab('cabecalho') }}
                    className={`w-full rounded-2xl border p-3 text-left transition ${active
                      ? 'border-sky-300 bg-gradient-to-r from-sky-50 to-indigo-50 shadow-sm ring-2 ring-sky-100'
                      : 'border-slate-200 bg-white hover:border-sky-200 hover:shadow-sm'}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-950">{g.paciente_nome}</p>
                        <p className="mt-1 truncate text-xs text-slate-500">{g.convenio_nome} · {g.tipo_guia}</p>
                        <p className="mt-1 text-xs font-semibold text-slate-600">{money(g.valor_total)}</p>
                      </div>
                      {pend.length
                        ? <ClinicStatusBadge tone="amber">{pend.length} pend.</ClinicStatusBadge>
                        : <ClinicStatusBadge tone={g.status === 'pronta_envio' ? 'emerald' : 'sky'}>{g.status === 'pronta_envio' ? 'Pronta' : 'Completa'}</ClinicStatusBadge>}
                    </div>
                  </button>
                )
              })}
            </div>
          ) : (
            <ClinicEmptyState title="Nenhuma guia na fila" description="As guias geradas pelos atendimentos aparecerão aqui." icon={FileText} />
          )}
        </ClinicPanel>

        <ClinicPanel
          title={selecionada ? 'Guia TISS — Detalhes e edição' : 'Editor da guia'}
          description={selecionada
            ? `${selecionada.paciente_nome} · ${selecionada.convenio_nome} · TISS ${selecionada.versao_tiss}`
            : 'Selecione uma guia para revisar.'}
          icon={FileText}
          action={selecionada && (
            <ClinicStatusBadge tone={pendenciasSelecionada.length ? 'amber' : 'emerald'}>
              {pendenciasSelecionada.length ? `${pendenciasSelecionada.length} pendência(s)` : 'Sem pendências'}
            </ClinicStatusBadge>
          )}
        >
          {!selecionada ? (
            <ClinicEmptyState title="Selecione uma guia" description="Cabeçalho, procedimentos e validações aparecerão neste painel." icon={FileText} />
          ) : (
            <div className="space-y-5">
              <ClinicTabs
                value={tab}
                onChange={setTab}
                items={[
                  { value: 'cabecalho', label: 'Cabeçalho' },
                  { value: 'procedimentos', label: 'Procedimentos', count: itens.length },
                  { value: 'pendencias', label: 'Pendências', count: pendenciasSelecionada.length },
                ]}
              />

              {tab === 'cabecalho' && (
                <div className="space-y-4">
                  <div className="grid gap-3 md:grid-cols-2">
                    <label className="space-y-1.5">
                      <span className="text-xs font-semibold text-slate-500">Nº guia prestador</span>
                      <input className={clinicFieldClass} value={cab.numeroGuiaPrestador} onChange={(e) => setCab({ ...cab, numeroGuiaPrestador: e.target.value })} />
                    </label>
                    <label className="space-y-1.5">
                      <span className="text-xs font-semibold text-slate-500">Nº guia operadora</span>
                      <input className={clinicFieldClass} value={cab.numeroGuiaOperadora} onChange={(e) => setCab({ ...cab, numeroGuiaOperadora: e.target.value })} />
                    </label>
                    <label className="space-y-1.5">
                      <span className="text-xs font-semibold text-slate-500">Lote</span>
                      <input className={clinicFieldClass} value={cab.numeroLote} onChange={(e) => setCab({ ...cab, numeroLote: e.target.value })} />
                    </label>
                    <label className="space-y-1.5">
                      <span className="text-xs font-semibold text-slate-500">Protocolo</span>
                      <input className={clinicFieldClass} value={cab.protocolo} onChange={(e) => setCab({ ...cab, protocolo: e.target.value })} />
                    </label>
                  </div>
                  <div className="grid gap-3 md:grid-cols-3">
                    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Paciente</p>
                      <p className="mt-2 text-sm font-semibold text-slate-900">{selecionada.paciente_nome}</p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Convênio</p>
                      <p className="mt-2 text-sm font-semibold text-slate-900">{selecionada.convenio_nome}</p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Valor da guia</p>
                      <p className="mt-2 text-sm font-semibold text-slate-900">{money(selecionada.valor_total)}</p>
                    </div>
                  </div>
                  <button type="button" onClick={salvarCabecalho} className={clinicSecondaryButtonClass}>
                    <Save className="h-4 w-4" />Salvar cabeçalho
                  </button>
                </div>
              )}

              {tab === 'procedimentos' && (
                <div>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">Procedimentos / Itens TUSS</p>
                      <p className="mt-0.5 text-xs text-slate-500">Código, quantidade, executante, CBO e valor.</p>
                    </div>
                    <button type="button" onClick={() => setItemModal(true)} className={clinicPrimaryButtonClass}>
                      <Plus className="h-4 w-4" />Adicionar procedimento
                    </button>
                  </div>
                  {itens.length ? (
                    <div className="overflow-hidden rounded-2xl border border-slate-200">
                      <div className="hidden grid-cols-[120px_minmax(160px,1fr)_70px_120px_110px] gap-3 bg-slate-50 px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 md:grid">
                        <span>TUSS</span><span>Descrição</span><span>Qtd.</span><span>CBO</span><span className="text-right">Valor</span>
                      </div>
                      <div className="divide-y divide-slate-100">
                        {itens.map((i) => (
                          <div key={i.id} className="grid gap-2 px-4 py-3 text-sm md:grid-cols-[120px_minmax(160px,1fr)_70px_120px_110px] md:items-center">
                            <strong className="text-slate-900">{i.codigo_procedimento}</strong>
                            <span className="truncate text-slate-600">{i.descricao || 'Sem descrição'}</span>
                            <span className="text-slate-600">{Number(i.quantidade)}</span>
                            <span className="text-slate-600">{i.cbo || '—'}</span>
                            <strong className="text-right text-slate-900">{money(i.valor_total)}</strong>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <ClinicEmptyState title="Nenhum procedimento" description="Inclua ao menos um item TUSS para concluir a guia." icon={Plus} />
                  )}
                </div>
              )}

              {tab === 'pendencias' && (
                <div className="space-y-2">
                  {pendenciasSelecionada.length ? pendenciasSelecionada.map((pendencia) => (
                    <div key={pendencia} className="flex items-center gap-3 rounded-2xl border border-amber-100 bg-amber-50 p-4 text-amber-800">
                      <AlertTriangle className="h-5 w-5 shrink-0" />
                      <p className="text-sm font-semibold">{pendencia}</p>
                    </div>
                  )) : (
                    <div className="flex items-center gap-3 rounded-2xl border border-emerald-100 bg-emerald-50 p-4 text-emerald-800">
                      <CheckCircle2 className="h-5 w-5 shrink-0" />
                      <div><p className="text-sm font-semibold">Nenhuma pendência identificada</p><p className="mt-0.5 text-xs text-emerald-600">A guia pode ser liberada para lote.</p></div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
                <button type="button" onClick={salvarCabecalho} className={clinicSecondaryButtonClass}>
                  <Save className="h-4 w-4" />Salvar alterações
                </button>
                <button type="button" onClick={marcarPronta} disabled={selecionada.status === 'pronta_envio'} className={clinicSuccessButtonClass}>
                  <CheckCircle2 className="h-4 w-4" />{selecionada.status === 'pronta_envio' ? 'Guia liberada' : 'Liberar para lote'}
                </button>
              </div>
            </div>
          )}
        </ClinicPanel>

        <ClinicPanel
          title="Lotes TISS"
          description="Últimos agrupamentos da unidade."
          icon={Layers3}
          action={<Link to="/clinica/lotes-tiss" className="text-xs font-semibold text-sky-700">Ver todos →</Link>}
        >
          {lotes.length ? (
            <div className="space-y-2">
              {lotes.slice(0, 8).map((lote) => (
                <Link key={lote.id} to="/clinica/lotes-tiss" className="block rounded-2xl border border-slate-200 bg-white p-3 transition hover:border-sky-200 hover:bg-sky-50/40 hover:shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">Lote {lote.numero_lote}</p>
                      <p className="mt-1 truncate text-xs text-slate-500">{lote.convenios?.nome || 'Operadora'} · TISS {lote.versao_tiss}</p>
                    </div>
                    <ClinicStatusBadge tone={lotTone[lote.status] || 'slate'}>{lote.status}</ClinicStatusBadge>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                    <span>{lote.quantidade_guias || lote.clinica_lote_guias?.length || 0} guia(s)</span>
                    <strong className="text-slate-800">{money(lote.valor_total)}</strong>
                  </div>
                </Link>
              ))}
              <Link to="/clinica/lotes-tiss" className={`${clinicPrimaryButtonClass} mt-2 w-full`}>
                <Plus className="h-4 w-4" />Criar lote TISS
              </Link>
            </div>
          ) : (
            <ClinicEmptyState title="Nenhum lote criado" description="Libere guias e monte o primeiro lote TISS." icon={Layers3} />
          )}
        </ClinicPanel>
      </div>

      <ClinicModal
        open={itemModal}
        onOpenChange={setItemModal}
        title="Adicionar procedimento TUSS"
        description={selecionada ? `${selecionada.paciente_nome} · ${selecionada.tipo_guia}` : 'Guia TISS'}
        size="lg"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setItemModal(false)} className={clinicSecondaryButtonClass}>Cancelar</button>
            <button type="submit" form="clinic-add-tuss-item" className={clinicPrimaryButtonClass}>
              <Plus className="h-4 w-4" />Adicionar item
            </button>
          </div>
        }
      >
        <form id="clinic-add-tuss-item" onSubmit={adicionarItem} className="grid gap-3 md:grid-cols-2">
          <input required className={clinicFieldClass} placeholder="Código TUSS *" value={item.codigoProcedimento} onChange={(e) => setItem({ ...item, codigoProcedimento: e.target.value })} />
          <input className={clinicFieldClass} placeholder="Descrição" value={item.descricao} onChange={(e) => setItem({ ...item, descricao: e.target.value })} />
          <input type="number" min="0.0001" step="0.0001" className={clinicFieldClass} placeholder="Quantidade" value={item.quantidade} onChange={(e) => setItem({ ...item, quantidade: e.target.value })} />
          <input type="number" min="0" step="0.01" className={clinicFieldClass} placeholder="Valor unitário" value={item.valorUnitario} onChange={(e) => setItem({ ...item, valorUnitario: e.target.value })} />
          <select className={`${clinicFieldClass} md:col-span-2`} value={item.profissionalId} onChange={(e) => setItem({ ...item, profissionalId: e.target.value })}>
            <option value="">Executante da guia</option>{profissionais.map((p) => <option key={p.id} value={p.id}>{p.nome} · CBO {p.cbo || 'pendente'}</option>)}
          </select>
        </form>
      </ClinicModal>
    </ClinicPage>
  )
}
