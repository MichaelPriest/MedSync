import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Save } from 'lucide-react'
import { AgendaClinicaIcon as Calendar, ConciliacaoIcon } from '../../components/layout/MedSyncCoreIcons'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import { buildConciliationLot, parseConciliationReference } from '../../utils/conciliacaoIdentity'
import { recalcularRecursosConciliacao } from '../../services/conciliacaoFinanceiroService'

const TAXES = ['irrf', 'iss', 'inss', 'pis', 'cofins', 'csll']
const TAX_LABELS = { irrf: 'IRRF', iss: 'ISS', inss: 'INSS', pis: 'PIS', cofins: 'COFINS', csll: 'CSLL' }

const money = (value) => {
  if (value === '' || value === null || value === undefined) return 0
  const raw = String(value).trim().replace(/R\$/g, '').replace(/\s/g, '')
  const normalized = raw.includes(',') ? raw.replace(/\./g, '').replace(',', '.') : raw
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : 0
}
const dateOnly = (value) => value ? String(value).slice(0, 10) : ''

const Input = ({ label, value, onChange, type = 'text', readOnly = false, placeholder = '' }) => (
  <label className="block">
    <span className="mb-1 block text-sm font-medium text-gray-700">{label}</span>
    <input type={type} value={value ?? ''} onChange={(e) => onChange?.(e.target.value)} readOnly={readOnly} placeholder={placeholder}
      className={`w-full rounded-xl border px-3 py-2.5 text-sm outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-200 ${readOnly ? 'border-gray-200 bg-gray-100 text-gray-500' : 'border-gray-200 bg-white'}`} />
  </label>
)
const Select = ({ label, value, onChange, children }) => (
  <label className="block"><span className="mb-1 block text-sm font-medium text-gray-700">{label}</span>
    <select value={value ?? ''} onChange={(e) => onChange(e.target.value)} className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-200">{children}</select>
  </label>
)
const Section = ({ title, children }) => (
  <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
    <div className="border-b border-gray-100 bg-gray-50 px-5 py-3"><h2 className="font-semibold text-gray-900">{title}</h2></div>
    <div className="p-5">{children}</div>
  </section>
)

export default function EditarConciliacaoV3() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { tenantAtual, unidades } = useTenant()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [convenios, setConvenios] = useState([])
  const [original, setOriginal] = useState(null)
  const [form, setForm] = useState(null)
  const [taxTab, setTaxTab] = useState('operadora')

  useEffect(() => {
    if (!tenantAtual?.id || !id) return
    ;(async () => {
      setLoading(true)
      try {
        const [{ data, error }, { data: convData }] = await Promise.all([
          supabase.from('conciliacoes').select('*').eq('tenant_id', tenantAtual.id).eq('id', id).single(),
          supabase.from('convenios').select('id,nome,codigo_ans').eq('tenant_id', tenantAtual.id).eq('status', 'ativo').order('nome'),
        ])
        if (error) throw error
        setConvenios(convData || [])
        setOriginal(data)
        const ref = parseConciliationReference(data.numero_lote)
        const metadata = data.metadata || {}
        const nf = metadata.nota_fiscal || {}
        const opMeta = metadata.tributos_operadora || metadata.tributos_por_natureza || {}
        const nfTaxes = nf.tributos || {}
        const base = {
          pre_nota_tipo: ref.type || metadata.tipo_pre_nota || '', pre_nota_numero: ref.reference || '', unidade_id: data.unidade_id || '', convenio_id: data.convenio_id || '', protocolo: data.protocolo || '', codigo_prestador_operadora: data.codigo_prestador_operadora || '',
          data_competencia: dateOnly(data.data_competencia), data_processamento: dateOnly(data.data_processamento), data_protocolo: dateOnly(data.data_protocolo), data_previsao_pagamento: dateOnly(data.data_pagamento), data_pagamento_realizada: dateOnly(data.data_pagamento_realizada),
          valor_cobrado: data.valor_cobrado ?? '', valor_pago: data.valor_pago ?? '', valor_pago_sem_recurso: data.valor_pago_sem_recurso ?? '', valor_glosa: data.valor_glosa ?? '', valor_glosa_original: data.valor_glosa_original ?? '', valor_glosa_aceito: data.valor_glosa_aceito ?? '', valor_recurso: data.valor_recurso ?? '', valor_recurso_deferido: data.valor_recurso_deferido ?? '', valor_recurso_indeferido: data.valor_recurso_indeferido ?? '', valor_recurso_em_aberto: data.valor_recurso_em_aberto ?? '',
          status: data.status || 'pendente', observacoes: data.observacoes || '', divergencia_status: data.divergencia_status || '', divergencia_tipo: data.divergencia_tipo || '', divergencia_observacao: data.divergencia_observacao || '', liberacao_status: data.liberacao_status || '', liberacao_observacao: data.liberacao_observacao || '',
          tipo_atendimento: metadata.tipo_atendimento || '', qtd_contas: metadata.qtd_contas ?? '', ano: metadata.ano ?? '', nota_fiscal: nf.numero || '', nota_fiscal_data: dateOnly(nf.data_emissao), nota_fiscal_valor: nf.valor_total ?? '', nota_fiscal_url: nf.url_arquivo || '', arquivo_xml_url: data.arquivo_xml_url || '', metadata,
        }
        for (const tax of TAXES) {
          base[`op_${tax}`] = data[`valor_${tax}`] ?? opMeta[tax] ?? ''
          base[`nf_${tax}`] = nfTaxes[tax] ?? ''
        }
        setForm(base)
      } catch (e) { notify.error(`Erro ao carregar conciliação: ${e.message}`) }
      finally { setLoading(false) }
    })()
  }, [tenantAtual?.id, id])

  const set = (field, value) => setForm((prev) => ({ ...prev, [field]: value }))
  const totalOperadora = useMemo(() => TAXES.reduce((sum, tax) => sum + money(form?.[`op_${tax}`]), 0), [form])
  const totalNF = useMemo(() => TAXES.reduce((sum, tax) => sum + money(form?.[`nf_${tax}`]), 0), [form])
  const changedPayment = useMemo(() => original && form && (dateOnly(original.data_pagamento_realizada) !== form.data_pagamento_realizada || money(original.valor_pago) !== money(form.valor_pago)), [original, form])

  const save = async (e) => {
    e.preventDefault()
    if (!form?.pre_nota_tipo || !form?.pre_nota_numero || !form?.convenio_id || !form?.unidade_id) return notify.error('Preencha pré-nota, convênio e unidade.')
    setSaving(true)
    try {
      const numeroLote = buildConciliationLot(form.pre_nota_tipo, form.pre_nota_numero)
      const now = new Date().toISOString()
      const previousMetadata = form.metadata || {}
      const opTaxes = Object.fromEntries(TAXES.map((tax) => [tax, money(form[`op_${tax}`])]))
      const nfTaxes = Object.fromEntries(TAXES.map((tax) => [tax, money(form[`nf_${tax}`])]))
      const metadata = {
        ...previousMetadata,
        tipo_atendimento: form.tipo_atendimento,
        tipo_pre_nota: form.pre_nota_tipo,
        qtd_contas: Number(form.qtd_contas) || 0,
        ano: form.ano || previousMetadata.ano || null,
        tributos_operadora: { ...opTaxes, total: totalOperadora, origem: 'editor_conciliacao', fonte: previousMetadata.tributos_operadora?.fonte || 'ajuste_manual', atualizado_em: now },
        nota_fiscal: { ...(previousMetadata.nota_fiscal || {}), numero: form.nota_fiscal || null, data_emissao: form.nota_fiscal_data || null, valor_total: money(form.nota_fiscal_valor), url_arquivo: form.nota_fiscal_url || null, tributos: { ...(previousMetadata.nota_fiscal?.tributos || {}), ...nfTaxes, total: totalNF } },
        ...(changedPayment ? { ultimo_ajuste_manual_pagamento: { origem: 'editor_conciliacao', atualizado_em: now, data_anterior: dateOnly(original.data_pagamento_realizada) || null, data_nova: form.data_pagamento_realizada || null, valor_anterior: money(original.valor_pago), valor_novo: money(form.valor_pago) } } : {}),
      }
      let historico = Array.isArray(original.historico_pagamentos) ? [...original.historico_pagamentos] : []
      if (changedPayment && (form.data_pagamento_realizada || money(form.valor_pago) > 0)) {
        historico.push({ origem: 'ajuste_manual', data_pagamento: form.data_pagamento_realizada || null, valor_pago: money(form.valor_pago), valor_tributos: totalOperadora, tributos_operadora: opTaxes, numero_protocolo: form.protocolo || null, numero_lote: numeroLote, registrado_em: now })
      }
      const payload = {
        unidade_id: form.unidade_id, convenio_id: form.convenio_id, numero_lote: numeroLote, protocolo: form.protocolo || null, codigo_prestador_operadora: form.codigo_prestador_operadora || null,
        data_competencia: form.data_competencia || null, data_processamento: form.data_processamento || null, data_protocolo: form.data_protocolo || null, data_pagamento: form.data_previsao_pagamento || null, data_pagamento_realizada: form.data_pagamento_realizada || null,
        valor_cobrado: money(form.valor_cobrado), valor_pago: money(form.valor_pago), valor_pago_sem_recurso: money(form.valor_pago_sem_recurso), valor_glosa: money(form.valor_glosa), valor_glosa_original: money(form.valor_glosa_original), valor_glosa_aceito: money(form.valor_glosa_aceito),
        valor_tributos: totalOperadora, valor_irrf: opTaxes.irrf, valor_iss: opTaxes.iss, valor_inss: opTaxes.inss, valor_pis: opTaxes.pis, valor_cofins: opTaxes.cofins, valor_csll: opTaxes.csll,
        status: form.status, observacoes: form.observacoes || null, divergencia_status: form.divergencia_status || null, divergencia_tipo: form.divergencia_tipo || null, divergencia_observacao: form.divergencia_observacao || null, liberacao_status: form.liberacao_status || null, liberacao_observacao: form.liberacao_observacao || null,
        arquivo_xml_url: form.arquivo_xml_url || null, historico_pagamentos: historico, metadata, updated_at: now,
      }
      const { error } = await supabase.from('conciliacoes').update(payload).eq('tenant_id', tenantAtual.id).eq('id', id)
      if (error) throw error
      await recalcularRecursosConciliacao(supabase, id)
      notify.success('Conciliação atualizada com tributos separados por origem.')
      navigate('/conciliacao')
    } catch (e) { notify.error(`Erro ao atualizar conciliação: ${e.message}`) }
    finally { setSaving(false) }
  }

  if (loading || !form) return <div className="flex min-h-[60vh] items-center justify-center text-gray-500">Carregando conciliação...</div>
  const financialFields = [['valor_cobrado','Valor cobrado'],['valor_pago','Valor pago'],['valor_pago_sem_recurso','Pago sem recurso'],['valor_glosa','Glosa atual'],['valor_glosa_original','Glosa original'],['valor_glosa_aceito','Glosa aceita'],['valor_recurso','Valor recurso'],['valor_recurso_deferido','Recurso deferido'],['valor_recurso_indeferido','Recurso indeferido'],['valor_recurso_em_aberto','Recurso em aberto']]

  return <div className="min-h-screen bg-gray-50 p-4 md:p-6"><div className="mx-auto max-w-7xl space-y-5">
    <div className="flex items-center gap-3"><Link to="/conciliacao" className="rounded-xl border bg-white p-2"><ArrowLeft className="h-5 w-5" /></Link><div><h1 className="text-2xl font-bold flex items-center gap-2"><ConciliacaoIcon className="h-7 w-7 shrink-0 text-blue-700 dark:text-blue-300"/>Editar Conciliação</h1><p className="text-sm text-gray-500">Pagamento real, tributos da operadora e tributos da nota fiscal permanecem separados.</p></div></div>
    <form onSubmit={save} className="space-y-5">
      <Section title="Identificação e TISS"><div className="grid gap-4 md:grid-cols-3 lg:grid-cols-4">
        <Select label="Tipo pré-nota" value={form.pre_nota_tipo} onChange={(v)=>set('pre_nota_tipo',v)}><option value="">Selecione</option><option>PS</option><option>INT</option><option>AMB</option><option>EXA</option><option value="LIMINAR">LIMINAR</option></Select><Input label="Número pré-nota / lote" value={form.pre_nota_numero} onChange={(v)=>set('pre_nota_numero',v)} />
        <Select label="Convênio" value={form.convenio_id} onChange={(v)=>set('convenio_id',v)}><option value="">Selecione</option>{convenios.map(c=><option key={c.id} value={c.id}>{c.nome}</option>)}</Select><Select label="Unidade" value={form.unidade_id} onChange={(v)=>set('unidade_id',v)}><option value="">Selecione</option>{unidades.map(u=><option key={u.id} value={u.id}>{u.nome}</option>)}</Select>
        <Input label="Protocolo da operadora" value={form.protocolo} onChange={(v)=>set('protocolo',v)} /><Input label="Código prestador na operadora" value={form.codigo_prestador_operadora} onChange={(v)=>set('codigo_prestador_operadora',v)} /><Input label="Tipo de atendimento" value={form.tipo_atendimento} onChange={(v)=>set('tipo_atendimento',v)} /><Input label="Quantidade de contas" type="number" value={form.qtd_contas} onChange={(v)=>set('qtd_contas',v)} />
      </div></Section>
      <Section title="Datas"><div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5"><Input label="Competência" type="date" value={form.data_competencia} onChange={(v)=>set('data_competencia',v)} /><Input label="Apresentação" type="date" value={form.data_processamento} onChange={(v)=>set('data_processamento',v)} /><Input label="Data do protocolo" type="date" value={form.data_protocolo} onChange={(v)=>set('data_protocolo',v)} /><Input label="Previsão de pagamento" type="date" value={form.data_previsao_pagamento} onChange={(v)=>set('data_previsao_pagamento',v)} /><Input label="Pagamento real" type="date" value={form.data_pagamento_realizada} onChange={(v)=>set('data_pagamento_realizada',v)} /></div><p className="mt-3 flex items-center gap-2 text-xs text-gray-500"><Calendar className="h-4 w-4" />Previsão e pagamento real são independentes.</p></Section>
      <Section title="Valores financeiros"><div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">{financialFields.map(([f,l])=><Input key={f} label={l} value={form[f]} onChange={(v)=>set(f,v)} placeholder="0,00" />)}</div></Section>
      <Section title="Tributos e retenções"><div className="mb-5 flex gap-2 border-b border-gray-200"><button type="button" onClick={()=>setTaxTab('operadora')} className={`px-4 py-2 text-sm font-semibold ${taxTab==='operadora'?'border-b-2 border-sky-600 text-sky-700':'text-gray-500'}`}>Operadora · Demonstrativo TISS</button><button type="button" onClick={()=>setTaxTab('nf')} className={`px-4 py-2 text-sm font-semibold ${taxTab==='nf'?'border-b-2 border-sky-600 text-sky-700':'text-gray-500'}`}>Nota Fiscal</button></div>
        {taxTab==='operadora' ? <><div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">{TAXES.map(t=><Input key={t} label={`${TAX_LABELS[t]} · Operadora`} value={form[`op_${t}`]} onChange={(v)=>set(`op_${t}`,v)} placeholder="0,00" />)}<Input label="Total tributos da operadora" value={totalOperadora.toFixed(2)} readOnly /></div><p className="mt-3 text-xs text-gray-500">Valores do Demonstrativo de Pagamento TISS/debitosCréditos. Este total alimenta <code>valor_tributos</code> e o relatório de pagamentos da operadora.</p></> : <><div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">{TAXES.map(t=><Input key={t} label={`${TAX_LABELS[t]} · NF`} value={form[`nf_${t}`]} onChange={(v)=>set(`nf_${t}`,v)} placeholder="0,00" />)}<Input label="Total tributos da NF" value={totalNF.toFixed(2)} readOnly /></div><p className="mt-3 text-xs text-gray-500">Valores fiscais da Nota Fiscal. São mantidos em <code>metadata.nota_fiscal.tributos</code> e não alteram o total de tributos da operadora.</p></>}
      </Section>
      <Section title="Status, divergência e liberação"><div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4"><Select label="Status" value={form.status} onChange={(v)=>set('status',v)}><option value="pendente">Pendente</option><option value="processada">Processada</option><option value="conciliada">Conciliada</option><option value="conciliada_com_glosa">Conciliada com glosa</option><option value="cancelada">Cancelada</option></Select><Input label="Status divergência" value={form.divergencia_status} onChange={(v)=>set('divergencia_status',v)} /><Input label="Tipo divergência" value={form.divergencia_tipo} onChange={(v)=>set('divergencia_tipo',v)} /><Input label="Status liberação" value={form.liberacao_status} onChange={(v)=>set('liberacao_status',v)} /></div><div className="mt-4 grid gap-4 md:grid-cols-2"><textarea rows={3} value={form.divergencia_observacao} onChange={(e)=>set('divergencia_observacao',e.target.value)} className="rounded-xl border p-3 text-sm" placeholder="Observação da divergência"/><textarea rows={3} value={form.liberacao_observacao} onChange={(e)=>set('liberacao_observacao',e.target.value)} className="rounded-xl border p-3 text-sm" placeholder="Observação da liberação"/></div></Section>
      <Section title="Nota fiscal e documentos"><div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4"><Input label="Número NF" value={form.nota_fiscal} onChange={(v)=>set('nota_fiscal',v)} /><Input label="Data emissão NF" type="date" value={form.nota_fiscal_data} onChange={(v)=>set('nota_fiscal_data',v)} /><Input label="Valor NF" value={form.nota_fiscal_valor} onChange={(v)=>set('nota_fiscal_valor',v)} /><Input label="Ano referência" value={form.ano} onChange={(v)=>set('ano',v)} /><Input label="URL da NF" value={form.nota_fiscal_url} onChange={(v)=>set('nota_fiscal_url',v)} /><Input label="URL XML" value={form.arquivo_xml_url} onChange={(v)=>set('arquivo_xml_url',v)} /></div></Section>
      <Section title="Observações"><textarea rows={4} value={form.observacoes} onChange={(e)=>set('observacoes',e.target.value)} className="w-full rounded-xl border p-3 text-sm" /></Section>
      <div className="flex justify-end gap-3 pb-8"><Link to="/conciliacao" className="rounded-xl border bg-white px-5 py-2.5 font-medium">Cancelar</Link><button disabled={saving} className="flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 font-medium text-white disabled:opacity-50"><Save className="h-4 w-4" />{saving?'Salvando...':'Salvar alterações'}</button></div>
    </form>
  </div></div>
}
