import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  BadgeDollarSign,
  Banknote,
  CheckCircle2,
  CircleDollarSign,
  Loader2,
  Plus,
  RefreshCw,
  WalletCards,
} from 'lucide-react'
import {
  ClinicEmptyState,
  ClinicLoading,
  ClinicMetricCard,
  ClinicPage,
  ClinicPageHeader,
  ClinicStatusBadge,
  clinicFieldClass,
  clinicPrimaryButtonClass,
  clinicSecondaryButtonClass,
} from '../../../components/clinica/ClinicUI'
import { ClinicModal, ClinicTabs } from '../../../components/clinica/ClinicOverlay'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { clinicSuccess } from '../../../lib/clinicFeedback'
import { montarDashboardExecutivo } from '../../../lib/operacao/dashboardExecutivo'
import {
  carregarFinanceiroClinica,
  registrarMovimentoFinanceiroClinica,
  salvarTituloFinanceiroClinica,
} from '../../../services/clinicaFinanceiroService'

const dinheiro = (value) => Number(value || 0).toLocaleString('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

const hoje = () => new Date().toISOString().slice(0, 10)

const emptyTitulo = {
  tipo: 'receber',
  natureza: 'outro',
  descricao: '',
  numeroDocumento: '',
  competencia: hoje().slice(0, 7) + '-01',
  emitidoEm: hoje(),
  vencimentoEm: '',
  valorOriginal: '',
  valorDesconto: '',
  valorAcrescimo: '',
  valorTributos: '',
}

const NATUREZAS = [
  ['faturamento_convenio', 'Faturamento de convênio'],
  ['paciente_particular', 'Paciente particular'],
  ['coparticipacao', 'Coparticipação'],
  ['repasse_profissional', 'Repasse profissional'],
  ['salario', 'Salário'],
  ['imposto', 'Imposto / tributo'],
  ['fornecedor', 'Fornecedor'],
  ['despesa_operacional', 'Despesa operacional'],
  ['reembolso', 'Reembolso'],
  ['outro', 'Outro'],
]

const statusTone = {
  previsto: 'sky',
  aberto: 'amber',
  parcial: 'violet',
  pago: 'emerald',
  vencido: 'rose',
  cancelado: 'slate',
}

export default function FinanceiroClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [dados, setDados] = useState(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('visao')
  const [tituloModal, setTituloModal] = useState(false)
  const [tituloForm, setTituloForm] = useState(emptyTitulo)
  const [baixaTitulo, setBaixaTitulo] = useState(null)
  const [baixaForm, setBaixaForm] = useState({
    valor: '',
    formaPagamento: '',
    conta: '',
    referencia: '',
    realizadoEm: new Date().toISOString().slice(0, 16),
    observacoes: '',
  })
  const [salvando, setSalvando] = useState(false)

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      setDados(await carregarFinanceiroClinica({ tenantId: tenantAtual.id }))
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar Financeiro da Clínica.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  const titulos = dados?.titulos || []
  const repasses = dados?.repasses || []
  const conciliacoes = dados?.cicloConvenios?.conciliacoes || []

  const executivo = useMemo(
    () => montarDashboardExecutivo(conciliacoes),
    [conciliacoes],
  )

  const local = useMemo(() => titulos.reduce((acc, item) => {
    const saldo = Number(item.saldo || 0)
    const baixado = Number(item.valor_baixado || 0)
    if (item.tipo === 'receber') {
      acc.receber += saldo
      acc.recebido += baixado
    } else {
      acc.pagar += saldo
      acc.pago += baixado
    }
    if (item.status === 'vencido') {
      acc.vencidos += saldo
      acc.quantidadeVencidos += 1
    }
    return acc
  }, {
    receber: 0,
    recebido: 0,
    pagar: 0,
    pago: 0,
    vencidos: 0,
    quantidadeVencidos: 0,
  }), [titulos])

  const repasseAberto = useMemo(
    () => repasses.filter((item) => !['pago', 'cancelado'].includes(item.status))
      .reduce((sum, item) => sum + Number(item.valor_repasse || 0), 0),
    [repasses],
  )

  const salvarTitulo = async (event) => {
    event.preventDefault()
    setSalvando(true)
    try {
      await salvarTituloFinanceiroClinica({
        tenantId: tenantAtual.id,
        titulo: {
          ...tituloForm,
          unidadeId: unidadeAtual?.id || null,
        },
      })
      setTituloModal(false)
      setTituloForm(emptyTitulo)
      await carregar()
      await clinicSuccess('Título financeiro criado!', 'O lançamento já faz parte do fluxo financeiro da Clínica.')
    } catch (error) {
      notify.error(error.message || 'Falha ao salvar título financeiro.')
    } finally {
      setSalvando(false)
    }
  }

  const abrirBaixa = (titulo) => {
    setBaixaTitulo(titulo)
    setBaixaForm({
      valor: String(titulo.saldo || ''),
      formaPagamento: '',
      conta: '',
      referencia: '',
      realizadoEm: new Date().toISOString().slice(0, 16),
      observacoes: '',
    })
  }

  const salvarBaixa = async (event) => {
    event.preventDefault()
    if (!baixaTitulo) return
    setSalvando(true)
    try {
      await registrarMovimentoFinanceiroClinica({
        tenantId: tenantAtual.id,
        tituloId: baixaTitulo.id,
        tipo: 'baixa',
        valor: baixaForm.valor,
        realizadoEm: baixaForm.realizadoEm ? new Date(baixaForm.realizadoEm).toISOString() : null,
        formaPagamento: baixaForm.formaPagamento,
        conta: baixaForm.conta,
        referencia: baixaForm.referencia,
        observacoes: baixaForm.observacoes,
      })
      setBaixaTitulo(null)
      await carregar()
      await clinicSuccess('Baixa registrada!', 'O saldo e o status do título foram recalculados automaticamente.')
    } catch (error) {
      notify.error(error.message || 'Falha ao registrar baixa.')
    } finally {
      setSalvando(false)
    }
  }

  if (loading && !dados) return <ClinicPage><ClinicLoading label="Carregando Financeiro..." /></ClinicPage>

  return (
    <ClinicPage>
      <ClinicPageHeader
        title="Financeiro da Clínica"
        description="Contas a receber e pagar, baixas, tributos, repasses e recebimentos de convênio integrados à evidência financeira da Conciliação."
        icon={WalletCards}
        eyebrow="Clínica › Financeiro"
        actions={
          <>
            <button type="button" onClick={() => void carregar()} className={clinicSecondaryButtonClass}>
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Atualizar
            </button>
            <button type="button" onClick={() => { setTituloForm(emptyTitulo); setTituloModal(true) }} className={clinicPrimaryButtonClass}>
              <Plus className="h-4 w-4" />Novo lançamento
            </button>
          </>
        }
      />

      <ClinicTabs
        value={tab}
        onChange={setTab}
        items={[
          { value: 'visao', label: 'Visão geral' },
          { value: 'receber', label: 'A receber', count: titulos.filter((item) => item.tipo === 'receber').length },
          { value: 'pagar', label: 'A pagar', count: titulos.filter((item) => item.tipo === 'pagar').length },
          { value: 'repasses', label: 'Repasses', count: repasses.length },
          { value: 'convenios', label: 'Convênios / Conciliação', count: conciliacoes.length },
        ]}
      />

      {tab === 'visao' && (
        <div className="space-y-4">
          <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <ClinicMetricCard label="A receber" value={dinheiro(local.receber)} hint="saldo dos títulos próprios" icon={ArrowDownCircle} tone="sky" />
            <ClinicMetricCard label="A pagar" value={dinheiro(local.pagar)} hint="obrigações em aberto" icon={ArrowUpCircle} tone="amber" />
            <ClinicMetricCard label="Vencido" value={dinheiro(local.vencidos)} hint={`${local.quantidadeVencidos} título(s)`} icon={AlertTriangle} tone="rose" />
            <ClinicMetricCard label="Repasses abertos" value={dinheiro(repasseAberto)} hint="profissionais" icon={BadgeDollarSign} tone="violet" />
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-4">
              <p className="text-sm font-bold text-slate-900">Recebimentos de convênios</p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Estes indicadores vêm da Conciliação apenas para guias que nasceram na Clínica. Previsão de pagamento não é tratada como recebimento.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <ClinicMetricCard label="Apresentado" value={dinheiro(executivo.resumo.valor_apresentado)} hint="ciclo TISS integrado" icon={CircleDollarSign} tone="sky" />
              <ClinicMetricCard label="Recebido com evidência" value={dinheiro(executivo.resumo.valor_pago_evidenciado)} hint="pagamento comprovado" icon={CheckCircle2} tone="emerald" />
              <ClinicMetricCard label="Glosas" value={dinheiro(executivo.resumo.valor_glosa)} hint="pós-faturamento" icon={AlertTriangle} tone="rose" />
              <ClinicMetricCard label="Saldo operacional" value={dinheiro(executivo.resumo.saldo_operacional)} hint="não representa baixa" icon={Banknote} tone="amber" />
            </div>
          </section>
        </div>
      )}

      {(tab === 'receber' || tab === 'pagar') && (() => {
        const rows = titulos.filter((item) => item.tipo === tab)
        return rows.length ? (
          <section className="grid gap-3 lg:grid-cols-2">
            {rows.map((item) => (
              <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-950">{item.descricao}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {item.numero_documento || item.natureza.replaceAll('_', ' ')}
                    </p>
                  </div>
                  <ClinicStatusBadge tone={statusTone[item.status] || 'slate'}>{item.status}</ClinicStatusBadge>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-[10px] uppercase text-slate-400">Líquido</p>
                    <p className="mt-1 text-sm font-bold text-slate-800">{dinheiro(item.valor_liquido)}</p>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-3">
                    <p className="text-[10px] uppercase text-emerald-500">Baixado</p>
                    <p className="mt-1 text-sm font-bold text-emerald-700">{dinheiro(item.valor_baixado)}</p>
                  </div>
                  <div className="rounded-xl bg-amber-50 p-3">
                    <p className="text-[10px] uppercase text-amber-500">Saldo</p>
                    <p className="mt-1 text-sm font-bold text-amber-700">{dinheiro(item.saldo)}</p>
                  </div>
                </div>

                <div className="mt-3 text-xs text-slate-500">
                  <p>Vencimento: <strong>{item.vencimento_em || 'não informado'}</strong></p>
                  <p className="mt-1">Tributos: <strong>{dinheiro(item.valor_tributos)}</strong></p>
                  {item.convenios?.nome && <p className="mt-1">Convênio: <strong>{item.convenios.nome}</strong></p>}
                  {item.clinica_profissionais?.nome && <p className="mt-1">Profissional: <strong>{item.clinica_profissionais.nome}</strong></p>}
                </div>

                {!['pago', 'cancelado'].includes(item.status) && Number(item.saldo || 0) > 0 && (
                  <button type="button" onClick={() => abrirBaixa(item)} className={`${clinicPrimaryButtonClass} mt-4 w-full`}>
                    <Banknote className="h-4 w-4" />Registrar baixa
                  </button>
                )}
              </article>
            ))}
          </section>
        ) : <ClinicEmptyState title={tab === 'receber' ? 'Sem contas a receber' : 'Sem contas a pagar'} description="Novos lançamentos e integrações aparecerão aqui." icon={WalletCards} />
      })()}

      {tab === 'repasses' && (
        repasses.length ? (
          <section className="grid gap-3 lg:grid-cols-2">
            {repasses.map((item) => (
              <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-slate-950">{item.clinica_profissionais?.nome || 'Profissional'}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Competência {item.competencia} · {item.clinica_atendimentos?.codigo_atendimento || 'sem atendimento'}
                    </p>
                  </div>
                  <ClinicStatusBadge tone={item.status === 'pago' ? 'emerald' : item.status === 'liberado' ? 'sky' : 'amber'}>{item.status}</ClinicStatusBadge>
                </div>
                <p className="mt-4 text-2xl font-extrabold text-slate-950">{dinheiro(item.valor_repasse)}</p>
                <p className="mt-1 text-xs text-slate-500">
                  Base {dinheiro(item.base_calculo)} {item.percentual != null ? `· ${Number(item.percentual).toFixed(2)}%` : ''}
                </p>
              </article>
            ))}
          </section>
        ) : <ClinicEmptyState title="Nenhum repasse calculado" description="Os repasses aparecerão quando as regras dos contratos profissionais forem aplicadas aos atendimentos faturados." icon={BadgeDollarSign} />
      )}

      {tab === 'convenios' && (
        conciliacoes.length ? (
          <section className="grid gap-3 lg:grid-cols-2">
            {conciliacoes.map((item) => (
              <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-slate-950">{item.convenios?.nome || 'Convênio'}</p>
                    <p className="mt-1 text-xs text-slate-500">Lote {item.numero_lote || '—'} · Protocolo {item.protocolo || '—'}</p>
                  </div>
                  <ClinicStatusBadge tone={item.data_pagamento_realizada ? 'emerald' : 'amber'}>
                    {item.data_pagamento_realizada ? 'Recebimento evidenciado' : 'Aguardando evidência'}
                  </ClinicStatusBadge>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-slate-50 p-3"><p className="text-[10px] text-slate-400">Cobrado</p><p className="mt-1 text-sm font-bold">{dinheiro(item.valor_cobrado)}</p></div>
                  <div className="rounded-xl bg-emerald-50 p-3"><p className="text-[10px] text-emerald-500">Pago</p><p className="mt-1 text-sm font-bold text-emerald-700">{dinheiro(item.data_pagamento_realizada ? item.valor_pago : 0)}</p></div>
                  <div className="rounded-xl bg-rose-50 p-3"><p className="text-[10px] text-rose-500">Glosa</p><p className="mt-1 text-sm font-bold text-rose-700">{dinheiro(item.valor_glosa)}</p></div>
                </div>
              </article>
            ))}
          </section>
        ) : <ClinicEmptyState title="Sem conciliações vinculadas" description="Quando os lotes TISS da Clínica tiverem retorno financeiro, os dados aparecerão aqui." icon={CircleDollarSign} />
      )}

      <ClinicModal
        open={tituloModal}
        onOpenChange={setTituloModal}
        title="Novo lançamento financeiro"
        description="Conta a receber ou pagar da operação clínica."
        size="xl"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTituloModal(false)} className={clinicSecondaryButtonClass}>Cancelar</button>
            <button type="submit" form="finance-title-form" disabled={salvando} className={clinicPrimaryButtonClass}>
              {salvando && <Loader2 className="h-4 w-4 animate-spin" />}Salvar lançamento
            </button>
          </div>
        }
      >
        <form id="finance-title-form" onSubmit={salvarTitulo} className="grid gap-3 md:grid-cols-2">
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-600">Tipo</span>
            <select className={clinicFieldClass} value={tituloForm.tipo} onChange={(e) => setTituloForm({ ...tituloForm, tipo: e.target.value })}>
              <option value="receber">Conta a receber</option>
              <option value="pagar">Conta a pagar</option>
            </select>
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-600">Natureza</span>
            <select className={clinicFieldClass} value={tituloForm.natureza} onChange={(e) => setTituloForm({ ...tituloForm, natureza: e.target.value })}>
              {NATUREZAS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <input required className={clinicFieldClass + ' md:col-span-2'} placeholder="Descrição *" value={tituloForm.descricao} onChange={(e) => setTituloForm({ ...tituloForm, descricao: e.target.value })} />
          <input className={clinicFieldClass} placeholder="Número do documento" value={tituloForm.numeroDocumento} onChange={(e) => setTituloForm({ ...tituloForm, numeroDocumento: e.target.value })} />
          <input required type="number" min="0.01" step="0.01" className={clinicFieldClass} placeholder="Valor original *" value={tituloForm.valorOriginal} onChange={(e) => setTituloForm({ ...tituloForm, valorOriginal: e.target.value })} />
          <label className="space-y-1.5"><span className="text-xs font-semibold text-slate-600">Competência</span><input type="date" className={clinicFieldClass} value={tituloForm.competencia} onChange={(e) => setTituloForm({ ...tituloForm, competencia: e.target.value })} /></label>
          <label className="space-y-1.5"><span className="text-xs font-semibold text-slate-600">Vencimento</span><input type="date" className={clinicFieldClass} value={tituloForm.vencimentoEm} onChange={(e) => setTituloForm({ ...tituloForm, vencimentoEm: e.target.value })} /></label>
          <input type="number" min="0" step="0.01" className={clinicFieldClass} placeholder="Desconto" value={tituloForm.valorDesconto} onChange={(e) => setTituloForm({ ...tituloForm, valorDesconto: e.target.value })} />
          <input type="number" min="0" step="0.01" className={clinicFieldClass} placeholder="Acréscimo" value={tituloForm.valorAcrescimo} onChange={(e) => setTituloForm({ ...tituloForm, valorAcrescimo: e.target.value })} />
          <input type="number" min="0" step="0.01" className={clinicFieldClass + ' md:col-span-2'} placeholder="Tributos" value={tituloForm.valorTributos} onChange={(e) => setTituloForm({ ...tituloForm, valorTributos: e.target.value })} />
        </form>
      </ClinicModal>

      <ClinicModal
        open={Boolean(baixaTitulo)}
        onOpenChange={(open) => !open && setBaixaTitulo(null)}
        title="Registrar baixa"
        description={baixaTitulo?.descricao || ''}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setBaixaTitulo(null)} className={clinicSecondaryButtonClass}>Cancelar</button>
            <button type="submit" form="finance-payment-form" disabled={salvando} className={clinicPrimaryButtonClass}>
              {salvando && <Loader2 className="h-4 w-4 animate-spin" />}Confirmar baixa
            </button>
          </div>
        }
      >
        <form id="finance-payment-form" onSubmit={salvarBaixa} className="space-y-3">
          <div className="rounded-xl bg-slate-50 p-3 text-sm">
            Saldo atual: <strong>{dinheiro(baixaTitulo?.saldo)}</strong>
          </div>
          <input required type="number" min="0.01" step="0.01" max={baixaTitulo?.saldo || undefined} className={clinicFieldClass} placeholder="Valor da baixa *" value={baixaForm.valor} onChange={(e) => setBaixaForm({ ...baixaForm, valor: e.target.value })} />
          <input type="datetime-local" className={clinicFieldClass} value={baixaForm.realizadoEm} onChange={(e) => setBaixaForm({ ...baixaForm, realizadoEm: e.target.value })} />
          <input className={clinicFieldClass} placeholder="Forma de pagamento" value={baixaForm.formaPagamento} onChange={(e) => setBaixaForm({ ...baixaForm, formaPagamento: e.target.value })} />
          <input className={clinicFieldClass} placeholder="Conta / caixa" value={baixaForm.conta} onChange={(e) => setBaixaForm({ ...baixaForm, conta: e.target.value })} />
          <input className={clinicFieldClass} placeholder="Referência / comprovante" value={baixaForm.referencia} onChange={(e) => setBaixaForm({ ...baixaForm, referencia: e.target.value })} />
          <textarea rows={3} className={clinicFieldClass} placeholder="Observações" value={baixaForm.observacoes} onChange={(e) => setBaixaForm({ ...baixaForm, observacoes: e.target.value })} />
        </form>
      </ClinicModal>
    </ClinicPage>
  )
}
