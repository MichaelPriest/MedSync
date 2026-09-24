import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle, CheckCircle2, CircleDollarSign, FileText, Layers3, Loader2, Plus, Save
} from 'lucide-react'
import ClinicaTissNav from '../../../components/clinica/ClinicaTissNav'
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
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import {
  adicionarItemGuiaClinica,
  atualizarGuiaClinica,
  avaliarPendenciasGuia,
  listarGuiasClinica,
  listarItensGuiaClinica,
  listarProfissionaisClinica
} from '../../../services/clinicaTissRuntimeService'

const money = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export default function FaturamentoClinicaTiss() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [guias, setGuias] = useState([])
  const [profissionais, setProfissionais] = useState([])
  const [selecionada, setSelecionada] = useState(null)
  const [itens, setItens] = useState([])
  const [loading, setLoading] = useState(true)
  const [cab, setCab] = useState({ numeroGuiaPrestador: '', numeroGuiaOperadora: '', numeroLote: '', protocolo: '' })
  const [item, setItem] = useState({ codigoTabela: '22', codigoProcedimento: '', descricao: '', quantidade: '1', valorUnitario: '', profissionalId: '', cbo: '' })

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const [g, p] = await Promise.all([
        listarGuiasClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
        listarProfissionaisClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
      ])
      setGuias(g); setProfissionais(p)
      setSelecionada((anterior) => {
        if (!anterior) return anterior
        return g.find((x) => x.id === anterior.id) || anterior
      })
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar faturamento TISS.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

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

  const abrirGuia = async (guia) => {
    setSelecionada(guia)
    setCab({
      numeroGuiaPrestador: guia.numero_guia_prestador || '',
      numeroGuiaOperadora: guia.numero_guia_operadora || '',
      numeroLote: guia.numero_lote || '',
      protocolo: guia.protocolo || ''
    })
    try {
      setItens(await listarItensGuiaClinica({ tenantId: tenantAtual.id, guiaId: guia.id }))
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar itens da guia.')
    }
  }

  const salvarCabecalho = async () => {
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
    try {
      const prof = profissionais.find((p) => p.id === item.profissionalId)
      await adicionarItemGuiaClinica({
        tenantId: tenantAtual.id,
        guiaId: selecionada.id,
        item: { ...item, cbo: item.cbo || prof?.cbo || '' }
      })
      notify.success('Procedimento incluído na guia.')
      setItem({ codigoTabela: '22', codigoProcedimento: '', descricao: '', quantidade: '1', valorUnitario: '', profissionalId: '', cbo: '' })
      setItens(await listarItensGuiaClinica({ tenantId: tenantAtual.id, guiaId: selecionada.id }))
      await carregar()
    } catch (error) {
      notify.error(error.message || 'Falha ao incluir procedimento.')
    }
  }

  const marcarPronta = async () => {
    const guiaAtual = guias.find((g) => g.id === selecionada.id) || selecionada
    const pendencias = avaliarPendenciasGuia({
      ...guiaAtual,
      numero_guia_prestador: cab.numeroGuiaPrestador || guiaAtual.numero_guia_prestador,
      tem_itens: itens.length > 0
    })
    if (pendencias.length) {
      notify.error(`Não é possível liberar: ${pendencias.join(', ')}.`)
      return
    }
    try {
      await atualizarGuiaClinica({
        tenantId: tenantAtual.id,
        guiaId: selecionada.id,
        patch: { ...cab, status: 'pronta_envio' }
      })
      notify.success('Guia liberada para montagem/envio do lote TISS.')
      await carregar()
    } catch (error) {
      notify.error(error.message || 'Falha ao liberar guia.')
    }
  }

  return (
    <ClinicPage>
      <ClinicaTissNav />

      <ClinicPageHeader
        title="Faturamento TISS"
        description="Revise cabeçalho, TUSS, CBO, executante e valores antes de liberar cada guia para montagem do lote."
        icon={CircleDollarSign}
        meta={<ClinicStatusBadge tone="violet">Pré-faturamento</ClinicStatusBadge>}
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ClinicMetricCard label="Guias clínicas" value={stats.total} hint="na fila de faturamento" icon={FileText} tone="sky" />
        <ClinicMetricCard label="Com pendências" value={stats.pendentes} hint="exigem revisão" icon={AlertTriangle} tone="amber" />
        <ClinicMetricCard label="Prontas" value={stats.prontas} hint="liberadas para lote" icon={CheckCircle2} tone="emerald" />
        <ClinicMetricCard label="Valor pronto" value={money(stats.valor)} hint="somatório das guias prontas" icon={CircleDollarSign} tone="violet" />
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(440px,0.9fr)]">
        <ClinicPanel
          title="Fila de guias"
          description="Selecione uma guia para revisar e completar os dados."
          icon={Layers3}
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
                    onClick={() => abrirGuia(g)}
                    className={`w-full rounded-2xl border p-4 text-left transition-all ${active
                      ? 'border-sky-300 bg-gradient-to-r from-sky-50 to-indigo-50 shadow-sm ring-2 ring-sky-100'
                      : 'border-slate-200 bg-white hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-sm'}`}
                  >
                    <div className="flex justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-950">{g.paciente_nome}</p>
                        <p className="mt-1 text-sm text-slate-600">{g.convenio_nome} · {g.tipo_guia} · TISS {g.versao_tiss}</p>
                        <p className="mt-1 text-xs text-slate-500">{g.codigo_atendimento} · {money(g.valor_total)}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        {pend.length
                          ? <ClinicStatusBadge tone="amber">{pend.length} pendência(s)</ClinicStatusBadge>
                          : <ClinicStatusBadge tone="emerald">Completa</ClinicStatusBadge>}
                        <p className="mt-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">{g.status}</p>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          ) : (
            <ClinicEmptyState title="Nenhuma guia na fila" description="As guias geradas a partir dos atendimentos aparecerão aqui." icon={FileText} />
          )}
        </ClinicPanel>

        <ClinicPanel
          title={selecionada ? selecionada.paciente_nome : 'Editor da guia'}
          description={selecionada
            ? `${selecionada.convenio_nome} · ${selecionada.tipo_guia} · TISS ${selecionada.versao_tiss}`
            : 'Selecione uma guia na fila para editar.'}
          icon={FileText}
        >
          {!selecionada ? (
            <ClinicEmptyState title="Selecione uma guia" description="O cabeçalho, os procedimentos e a validação aparecerão neste painel." icon={FileText} />
          ) : (
            <div className="space-y-5">
              <div className="grid gap-2 sm:grid-cols-2">
                <input className={clinicFieldClass} placeholder="Nº guia prestador" value={cab.numeroGuiaPrestador} onChange={(e) => setCab({ ...cab, numeroGuiaPrestador: e.target.value })} />
                <input className={clinicFieldClass} placeholder="Nº guia operadora" value={cab.numeroGuiaOperadora} onChange={(e) => setCab({ ...cab, numeroGuiaOperadora: e.target.value })} />
                <input className={clinicFieldClass} placeholder="Lote" value={cab.numeroLote} onChange={(e) => setCab({ ...cab, numeroLote: e.target.value })} />
                <input className={clinicFieldClass} placeholder="Protocolo" value={cab.protocolo} onChange={(e) => setCab({ ...cab, protocolo: e.target.value })} />
                <button onClick={salvarCabecalho} className={`${clinicSecondaryButtonClass} sm:col-span-2`}>
                  <Save className="h-4 w-4" />Salvar cabeçalho
                </button>
              </div>

              <form onSubmit={adicionarItem} className="rounded-2xl border border-violet-100 bg-gradient-to-br from-violet-50/80 to-indigo-50/60 p-4">
                <div className="mb-3">
                  <p className="font-semibold text-slate-900">Adicionar procedimento / TUSS</p>
                  <p className="mt-0.5 text-xs text-slate-500">Vincule executante, CBO, quantidade e valor antes da liberação.</p>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input required className={clinicFieldClass} placeholder="Código TUSS *" value={item.codigoProcedimento} onChange={(e) => setItem({ ...item, codigoProcedimento: e.target.value })} />
                  <input className={clinicFieldClass} placeholder="Descrição" value={item.descricao} onChange={(e) => setItem({ ...item, descricao: e.target.value })} />
                  <input type="number" min="0.0001" step="0.0001" className={clinicFieldClass} placeholder="Quantidade" value={item.quantidade} onChange={(e) => setItem({ ...item, quantidade: e.target.value })} />
                  <input type="number" min="0" step="0.01" className={clinicFieldClass} placeholder="Valor unitário" value={item.valorUnitario} onChange={(e) => setItem({ ...item, valorUnitario: e.target.value })} />
                  <select className={`${clinicFieldClass} sm:col-span-2`} value={item.profissionalId} onChange={(e) => setItem({ ...item, profissionalId: e.target.value })}>
                    <option value="">Executante da guia</option>{profissionais.map((p) => <option key={p.id} value={p.id}>{p.nome} · CBO {p.cbo || 'pendente'}</option>)}
                  </select>
                  <button className={`${clinicPrimaryButtonClass} sm:col-span-2`}><Plus className="h-4 w-4" />Adicionar item</button>
                </div>
              </form>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="font-semibold text-slate-900">Itens da guia</p>
                  <ClinicStatusBadge tone="sky">{itens.length} item(ns)</ClinicStatusBadge>
                </div>
                <div className="space-y-2">
                  {itens.map((i) => (
                    <div key={i.id} className="flex justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-3 text-sm">
                      <div className="min-w-0">
                        <strong className="text-slate-900">{i.codigo_procedimento}</strong>
                        <p className="mt-0.5 truncate text-xs text-slate-500">{i.descricao || 'Sem descrição'} · qtd. {Number(i.quantidade)}</p>
                      </div>
                      <strong className="shrink-0 text-slate-900">{money(i.valor_total)}</strong>
                    </div>
                  ))}
                  {!itens.length && <ClinicEmptyState title="Nenhum procedimento" description="Inclua ao menos um item TUSS para liberar a guia." icon={Plus} />}
                </div>
              </div>

              <button onClick={marcarPronta} className={`${clinicSuccessButtonClass} w-full py-3`}>
                <CheckCircle2 className="h-4 w-4" />
                Liberar para envio TISS
              </button>
            </div>
          )}
        </ClinicPanel>
      </div>
    </ClinicPage>
  )
}
