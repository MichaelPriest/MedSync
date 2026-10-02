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
import { ClinicModal, ClinicTabs } from '../../../components/clinica/ClinicOverlay'
import ClinicDataTable from '../../../components/clinica/ClinicDataTable'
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
        meta={<ClinicStatusBadge tone="sky">{unidadeAtual?.nome || 'Todas as unidades'}</ClinicStatusBadge>}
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

          <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_10px_30px_rgba(15,23,42,0.05)]">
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
        return (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <ClinicDataTable
              data={rows}
              emptyTitle={tab === 'receber' ? 'Sem contas a receber' : 'Sem contas a pagar'}
              emptyDescription="Novos lançamentos e integrações aparecerão aqui."
              emptyIcon={WalletCards}
              minWidth="980px"
              pageSize={15}
              initialSort={{ key:'vencimento_em', direction:'asc' }}
              columns={[
                { key:'descricao', header:'Descrição', cell:(item)=><div><p className="text-xs font-bold text-slate-900">{item.descricao}</p><p className="mt-0.5 text-[10px] text-slate-400">{item.numero_documento || item.natureza?.replaceAll('_',' ')}</p></div> },
                { key:'vencimento_em', header:'Vencimento', className:'text-xs text-slate-600', cell:(item)=>item.vencimento_em || '—' },
                { key:'valor_liquido', header:'Líquido', className:'text-xs font-semibold text-slate-800', cell:(item)=>dinheiro(item.valor_liquido) },
                { key:'valor_baixado', header:'Baixado', className:'text-xs font-semibold text-emerald-700', cell:(item)=>dinheiro(item.valor_baixado) },
                { key:'saldo', header:'Saldo', className:'text-xs font-semibold text-amber-700', cell:(item)=>dinheiro(item.saldo) },
                { key:'valor_tributos', header:'Tributos', className:'text-xs text-slate-600', cell:(item)=>dinheiro(item.valor_tributos) },
                { key:'status', header:'Status', cell:(item)=><ClinicStatusBadge tone={statusTone[item.status] || 'slate'}>{item.status}</ClinicStatusBadge> },
                { key:'acao', header:'Ação', sortable:false, cell:(item)=>!['pago','cancelado'].includes(item.status) && Number(item.saldo || 0)>0 ? <button type="button" onClick={()=>abrirBaixa(item)} className="inline-flex items-center gap-1 rounded-lg bg-[#0757f2] px-2.5 py-1.5 text-[10px] font-semibold text-white"><Banknote className="h-3.5 w-3.5"/>Registrar baixa</button> : <span className="text-[10px] text-slate-400">—</span> },
              ]}
            />
          </section>
        )
      })()}

      {tab === 'repasses' && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <ClinicDataTable
            data={repasses}
            emptyTitle="Nenhum repasse calculado"
            emptyDescription="Os repasses aparecerão quando as regras dos contratos profissionais forem aplicadas aos atendimentos faturados."
            emptyIcon={BadgeDollarSign}
            minWidth="860px"
            pageSize={15}
            initialSort={{ key:'competencia', direction:'desc' }}
            columns={[
              { key:'profissional', header:'Profissional', sortValue:(item)=>item.clinica_profissionais?.nome || '', className:'text-xs font-semibold text-slate-900', cell:(item)=>item.clinica_profissionais?.nome || 'Profissional' },
              { key:'competencia', header:'Competência', className:'text-xs text-slate-600' },
              { key:'atendimento', header:'Atendimento', sortValue:(item)=>item.clinica_atendimentos?.codigo_atendimento || '', className:'text-xs text-slate-600', cell:(item)=>item.clinica_atendimentos?.codigo_atendimento || '—' },
              { key:'base_calculo', header:'Base', className:'text-xs text-slate-600', cell:(item)=>dinheiro(item.base_calculo) },
              { key:'percentual', header:'Percentual', className:'text-xs text-slate-600', cell:(item)=>item.percentual != null ? `${Number(item.percentual).toFixed(2)}%` : '—' },
              { key:'valor_repasse', header:'Repasse', className:'text-xs font-bold text-slate-900', cell:(item)=>dinheiro(item.valor_repasse) },
              { key:'status', header:'Status', cell:(item)=><ClinicStatusBadge tone={item.status==='pago'?'emerald':item.status==='liberado'?'sky':'amber'}>{item.status}</ClinicStatusBadge> },
            ]}
          />
        </section>
      )}

      {tab === 'convenios' && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <ClinicDataTable
            data={conciliacoes}
            emptyTitle="Sem conciliações vinculadas"
            emptyDescription="Quando os lotes TISS da Clínica tiverem retorno financeiro, os dados aparecerão aqui."
            emptyIcon={CircleDollarSign}
            minWidth="900px"
            pageSize={15}
            initialSort={{ key:'created_at', direction:'desc' }}
            columns={[
              { key:'convenio', header:'Convênio', sortValue:(item)=>item.convenios?.nome || '', className:'text-xs font-semibold text-slate-900', cell:(item)=>item.convenios?.nome || 'Convênio' },
              { key:'numero_lote', header:'Lote', className:'text-xs text-slate-600', cell:(item)=>item.numero_lote || '—' },
              { key:'protocolo', header:'Protocolo', className:'text-xs text-slate-600', cell:(item)=>item.protocolo || '—' },
              { key:'valor_cobrado', header:'Cobrado', className:'text-xs font-semibold text-slate-800', cell:(item)=>dinheiro(item.valor_cobrado) },
              { key:'valor_pago', header:'Pago evidenciado', sortValue:(item)=>item.data_pagamento_realizada ? Number(item.valor_pago || 0) : 0, className:'text-xs font-semibold text-emerald-700', cell:(item)=>dinheiro(item.data_pagamento_realizada ? item.valor_pago : 0) },
              { key:'valor_glosa', header:'Glosa', className:'text-xs font-semibold text-rose-700', cell:(item)=>dinheiro(item.valor_glosa) },
              { key:'evidencia', header:'Evidência', sortValue:(item)=>item.data_pagamento_realizada ? 1 : 0, cell:(item)=><ClinicStatusBadge tone={item.data_pagamento_realizada?'emerald':'amber'}>{item.data_pagamento_realizada?'Recebimento evidenciado':'Aguardando evidência'}</ClinicStatusBadge> },
            ]}
          />
        </section>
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
        <form id="finance-title-form" onSubmit={salvarTitulo} className="space-y-4">
          <ClinicFormHint>
            Valores líquidos são calculados a partir do original, descontos, acréscimos e tributos. Use a competência para organizar o resultado mensal.
          </ClinicFormHint>
          <ClinicFormSection title="Identificação do título" description="Defina a natureza financeira antes dos valores." icon={WalletCards} tone="blue">
            <ClinicFormGrid>
              <ClinicFormField label="Tipo">
                <select className={clinicFieldClass} value={tituloForm.tipo} onChange={(e) => setTituloForm({ ...tituloForm, tipo: e.target.value })}>
                  <option value="receber">Conta a receber</option>
                  <option value="pagar">Conta a pagar</option>
                </select>
              </ClinicFormField>
              <ClinicFormField label="Natureza">
                <select className={clinicFieldClass} value={tituloForm.natureza} onChange={(e) => setTituloForm({ ...tituloForm, natureza: e.target.value })}>
                  {NATUREZAS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </ClinicFormField>
              <ClinicFormField label="Descrição" required className="md:col-span-2">
                <input required autoFocus className={clinicFieldClass} placeholder="Descrição do título" value={tituloForm.descricao} onChange={(e) => setTituloForm({ ...tituloForm, descricao: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Número do documento">
                <input className={clinicFieldClass} placeholder="NF, recibo, documento..." value={tituloForm.numeroDocumento} onChange={(e) => setTituloForm({ ...tituloForm, numeroDocumento: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Valor original" required>
                <input required type="number" min="0.01" step="0.01" inputMode="decimal" className={clinicFieldClass} placeholder="0,00" value={tituloForm.valorOriginal} onChange={(e) => setTituloForm({ ...tituloForm, valorOriginal: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Competência">
                <input type="date" className={clinicFieldClass} value={tituloForm.competencia} onChange={(e) => setTituloForm({ ...tituloForm, competencia: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Vencimento">
                <input type="date" className={clinicFieldClass} value={tituloForm.vencimentoEm} onChange={(e) => setTituloForm({ ...tituloForm, vencimentoEm: e.target.value })} />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>

          <ClinicFormSection title="Ajustes financeiros" description="Informe somente valores que realmente incidam sobre o título." icon={CircleDollarSign}>
            <ClinicFormGrid columns={3}>
              <ClinicFormField label="Desconto">
                <input type="number" min="0" step="0.01" inputMode="decimal" className={clinicFieldClass} placeholder="0,00" value={tituloForm.valorDesconto} onChange={(e) => setTituloForm({ ...tituloForm, valorDesconto: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Acréscimo">
                <input type="number" min="0" step="0.01" inputMode="decimal" className={clinicFieldClass} placeholder="0,00" value={tituloForm.valorAcrescimo} onChange={(e) => setTituloForm({ ...tituloForm, valorAcrescimo: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Tributos">
                <input type="number" min="0" step="0.01" inputMode="decimal" className={clinicFieldClass} placeholder="0,00" value={tituloForm.valorTributos} onChange={(e) => setTituloForm({ ...tituloForm, valorTributos: e.target.value })} />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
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
        <form id="finance-payment-form" onSubmit={salvarBaixa} className="space-y-4">
          <ClinicFormHint tone="success">
            Saldo atual: <strong>{dinheiro(baixaTitulo?.saldo)}</strong>. A baixa não poderá ultrapassar esse valor.
          </ClinicFormHint>
          <ClinicFormSection title="Registrar baixa" description="Informe valor, data e referência do pagamento ou recebimento." icon={Banknote} tone="emerald">
            <ClinicFormGrid>
              <ClinicFormField label="Valor da baixa" required>
                <input required autoFocus type="number" min="0.01" step="0.01" inputMode="decimal" max={baixaTitulo?.saldo || undefined} className={clinicFieldClass} placeholder="0,00" value={baixaForm.valor} onChange={(e) => setBaixaForm({ ...baixaForm, valor: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Data e hora">
                <input type="datetime-local" className={clinicFieldClass} value={baixaForm.realizadoEm} onChange={(e) => setBaixaForm({ ...baixaForm, realizadoEm: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Forma de pagamento">
                <input className={clinicFieldClass} placeholder="PIX, transferência, boleto..." value={baixaForm.formaPagamento} onChange={(e) => setBaixaForm({ ...baixaForm, formaPagamento: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Conta / caixa">
                <input className={clinicFieldClass} placeholder="Conta ou caixa utilizado" value={baixaForm.conta} onChange={(e) => setBaixaForm({ ...baixaForm, conta: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Referência / comprovante" className="md:col-span-2">
                <input className={clinicFieldClass} placeholder="Número, protocolo ou identificação do comprovante" value={baixaForm.referencia} onChange={(e) => setBaixaForm({ ...baixaForm, referencia: e.target.value })} />
              </ClinicFormField>
              <ClinicFormField label="Observações" className="md:col-span-2">
                <textarea rows={3} className={clinicFieldClass + ' min-h-24'} placeholder="Observações da baixa" value={baixaForm.observacoes} onChange={(e) => setBaixaForm({ ...baixaForm, observacoes: e.target.value })} />
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
        </form>
      </ClinicModal>
    </ClinicPage>
  )
}
