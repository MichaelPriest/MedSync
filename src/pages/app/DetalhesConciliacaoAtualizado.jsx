import { useEffect, useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Calendar, CreditCard, Edit, FileText, Receipt, ShieldCheck, Wallet } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import DetalhesConciliacao from './DetalhesConciliacao'

const TAXES = ['irrf', 'iss', 'inss', 'pis', 'cofins', 'csll']
const TAX_LABELS = { irrf: 'IRRF', iss: 'ISS', inss: 'INSS', pis: 'PIS', cofins: 'COFINS', csll: 'CSLL' }

const money = (value) => Number(value || 0)
const fmtMoney = (value) => money(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const fmtDate = (value) => {
  if (!value) return 'Não registrado'
  const raw = String(value).split('T')[0]
  const [y, m, d] = raw.split('-')
  return y && m && d ? `${d}/${m}/${y}` : String(value)
}

const Card = ({ label, value, note, icon: Icon }) => (
  <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</p>
        <p className="mt-1 text-xl font-semibold text-gray-900">{value}</p>
        {note && <p className="mt-1 text-xs text-gray-500">{note}</p>}
      </div>
      {Icon && <div className="rounded-xl bg-gray-50 p-2 text-gray-500"><Icon className="h-5 w-5" /></div>}
    </div>
  </div>
)

export default function DetalhesConciliacaoAtualizado() {
  const { id } = useParams()
  const { tenantAtual } = useTenant()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('operadora')

  useEffect(() => {
    if (!tenantAtual?.id || !id) return
    ;(async () => {
      setLoading(true)
      const { data: row } = await supabase
        .from('conciliacoes')
        .select('id,numero_lote,protocolo,codigo_prestador_operadora,status,data_competencia,data_protocolo,data_pagamento,data_pagamento_realizada,valor_cobrado,valor_pago,valor_pago_sem_recurso,valor_glosa,valor_glosa_original,valor_glosa_aceito,valor_recurso,valor_recurso_deferido,valor_recurso_indeferido,valor_recurso_em_aberto,valor_tributos,valor_irrf,valor_iss,valor_inss,valor_pis,valor_cofins,valor_csll,historico_pagamentos,metadata,unidades(nome),convenios(nome)')
        .eq('tenant_id', tenantAtual.id)
        .eq('id', id)
        .single()
      setData(row || null)
      setLoading(false)
    })()
  }, [tenantAtual?.id, id])

  const tributosOperadora = useMemo(() => {
    const meta = data?.metadata?.tributos_operadora || data?.metadata?.tributos_por_natureza || {}
    return Object.fromEntries(TAXES.map((tax) => [tax, money(data?.[`valor_${tax}`] ?? meta?.[tax])]))
  }, [data])

  const tributosNF = useMemo(() => {
    const nf = data?.metadata?.nota_fiscal?.tributos || {}
    return Object.fromEntries(TAXES.map((tax) => [tax, money(nf?.[tax])]))
  }, [data])

  const totalOperadora = TAXES.reduce((sum, tax) => sum + money(tributosOperadora[tax]), 0)
  const totalNF = TAXES.reduce((sum, tax) => sum + money(tributosNF[tax]), 0)
  const pagoBruto = money(data?.valor_pago)
  const liquidoOperadora = Math.max(0, pagoBruto - money(data?.valor_tributos || totalOperadora))

  return (
    <div>
      <div className="mx-auto max-w-7xl px-4 pt-4 md:px-6 md:pt-6">
        <section className="rounded-2xl border border-sky-100 bg-gradient-to-br from-white to-sky-50 p-5 shadow-sm">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
                <span>{data?.unidades?.nome || 'Unidade'}</span><span>•</span><span>{data?.convenios?.nome || 'Convênio'}</span><span>•</span><span>Lote {data?.numero_lote || 'N/A'}</span>
              </div>
              <h2 className="mt-1 text-xl font-bold text-gray-900">Resumo financeiro da conciliação</h2>
              <p className="mt-1 text-sm text-gray-600">Visão consolidada de pagamento, glosa, recurso, datas e tributos separados por origem.</p>
            </div>
            <Link to={`/conciliacao/editar/${id}`} className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-sky-700">
              <Edit className="h-4 w-4" /> Editar conciliação
            </Link>
          </div>

          {loading ? (
            <div className="mt-5 rounded-xl bg-white p-5 text-sm text-gray-500">Carregando resumo financeiro...</div>
          ) : data ? (
            <>
              <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Card label="Valor cobrado" value={fmtMoney(data.valor_cobrado)} icon={FileText} />
                <Card label="Pagamento bruto" value={fmtMoney(data.valor_pago)} note={`Pago sem recurso: ${fmtMoney(data.valor_pago_sem_recurso)}`} icon={CreditCard} />
                <Card label="Tributos da operadora" value={fmtMoney(data.valor_tributos || totalOperadora)} note={`Líquido após tributos: ${fmtMoney(liquidoOperadora)}`} icon={Receipt} />
                <Card label="Glosa atual" value={fmtMoney(data.valor_glosa)} note={`Original: ${fmtMoney(data.valor_glosa_original)} · Aceita: ${fmtMoney(data.valor_glosa_aceito)}`} icon={ShieldCheck} />
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Card label="Recurso solicitado" value={fmtMoney(data.valor_recurso)} icon={Wallet} />
                <Card label="Recurso deferido" value={fmtMoney(data.valor_recurso_deferido)} />
                <Card label="Recurso indeferido" value={fmtMoney(data.valor_recurso_indeferido)} />
                <Card label="Recurso em aberto" value={fmtMoney(data.valor_recurso_em_aberto)} />
              </div>

              <div className="mt-5 grid gap-3 md:grid-cols-3">
                <Card label="Previsão de pagamento" value={fmtDate(data.data_pagamento)} note="Previsão; não é evidência de recebimento." icon={Calendar} />
                <Card label="Pagamento real" value={fmtDate(data.data_pagamento_realizada)} note="Data efetiva registrada." icon={Calendar} />
                <Card label="Data do protocolo" value={fmtDate(data.data_protocolo)} note={`Protocolo: ${data.protocolo || 'N/A'}`} icon={Calendar} />
              </div>

              <div className="mt-5 rounded-2xl border border-gray-100 bg-white p-4">
                <div className="flex flex-wrap gap-2 border-b border-gray-100 pb-3">
                  <button type="button" onClick={() => setTab('operadora')} className={`rounded-xl px-3 py-2 text-sm font-medium ${tab === 'operadora' ? 'bg-sky-600 text-white' : 'bg-gray-100 text-gray-600'}`}>Operadora · Demonstrativo TISS</button>
                  <button type="button" onClick={() => setTab('nf')} className={`rounded-xl px-3 py-2 text-sm font-medium ${tab === 'nf' ? 'bg-sky-600 text-white' : 'bg-gray-100 text-gray-600'}`}>Nota Fiscal</button>
                </div>

                {tab === 'operadora' ? (
                  <div className="pt-4">
                    <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                      <div><h3 className="font-semibold text-gray-900">Tributos retidos pela operadora</h3><p className="text-xs text-gray-500">Valores do Demonstrativo de Pagamento TISS ou ajuste manual auditável.</p></div>
                      <div className="text-sm font-semibold text-sky-700">Total: {fmtMoney(data.valor_tributos || totalOperadora)}</div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                      {TAXES.map((tax) => <Card key={tax} label={TAX_LABELS[tax]} value={fmtMoney(tributosOperadora[tax])} />)}
                    </div>
                  </div>
                ) : (
                  <div className="pt-4">
                    <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                      <div><h3 className="font-semibold text-gray-900">Tributos da Nota Fiscal</h3><p className="text-xs text-gray-500">Informações fiscais da NF; não compõem `valor_tributos` da operadora.</p></div>
                      <div className="text-sm font-semibold text-violet-700">Total: {fmtMoney(totalNF)}</div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                      {TAXES.map((tax) => <Card key={tax} label={TAX_LABELS[tax]} value={fmtMoney(tributosNF[tax])} />)}
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="mt-5 rounded-xl bg-white p-5 text-sm text-rose-600">Não foi possível carregar o resumo financeiro desta conciliação.</div>
          )}
        </section>
      </div>

      <DetalhesConciliacao />
    </div>
  )
}
