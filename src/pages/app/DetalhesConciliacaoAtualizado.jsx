import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle, ArrowLeft, Calendar, CheckCircle2, ChevronRight, CreditCard,
  Edit, ExternalLink, FileCode2, FileText, FolderOpen, Hash, Landmark,
  ListChecks, Paperclip, Receipt, RefreshCw, ShieldCheck, Upload, Wallet
} from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import { abrirAnexoPrivado } from '../../services/anexosService'
import { notify } from '../../lib/notify'

const TAXES = ['irrf', 'iss', 'inss', 'pis', 'cofins', 'csll']
const TAX_LABELS = { irrf: 'IRRF', iss: 'ISS', inss: 'INSS', pis: 'PIS', cofins: 'COFINS', csll: 'CSLL' }
const TABS = [
  { id: 'resumo', label: 'Resumo' },
  { id: 'pagamento', label: 'Pagamento e tributos' },
  { id: 'guias', label: 'Guias TISS' },
  { id: 'glosas', label: 'Glosas e recursos' },
  { id: 'documentos', label: 'Documentos' }
]

const money = (value) => Number(value || 0)
const fmtMoney = (value) => money(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const fmtDate = (value) => {
  if (!value) return 'Não registrado'
  const raw = String(value).split('T')[0]
  const [y, m, d] = raw.split('-')
  return y && m && d ? `${d}/${m}/${y}` : String(value)
}
const fmtCompetencia = (value) => {
  if (!value) return 'Não registrada'
  const raw = String(value).slice(0, 7)
  const [y, m] = raw.split('-')
  const nomes = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
  return y && m ? `${nomes[Number(m) - 1] || m}/${y}` : String(value)
}

const statusClasses = {
  conciliada: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  conciliada_com_glosa: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  pendente: 'bg-amber-50 text-amber-700 border-amber-200',
  parcial: 'bg-orange-50 text-orange-700 border-orange-200',
  com_glosa: 'bg-rose-50 text-rose-700 border-rose-200',
  processada: 'bg-sky-50 text-sky-700 border-sky-200'
}

const Card = ({ label, value, note, icon: Icon, tone = 'default' }) => {
  const toneClasses = {
    default: 'border-gray-200 bg-white',
    success: 'border-emerald-100 bg-emerald-50/50',
    warning: 'border-amber-100 bg-amber-50/50',
    danger: 'border-rose-100 bg-rose-50/50',
    info: 'border-sky-100 bg-sky-50/50'
  }
  return (
    <div className={`rounded-2xl border p-4 ${toneClasses[tone] || toneClasses.default}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{label}</p>
          <p className="mt-1 break-words text-lg font-semibold text-gray-900">{value}</p>
          {note && <p className="mt-1 text-xs text-gray-500">{note}</p>}
        </div>
        {Icon && <div className="rounded-xl bg-white/80 p-2 text-gray-500 shadow-sm"><Icon className="h-4 w-4" /></div>}
      </div>
    </div>
  )
}

const Empty = ({ children }) => (
  <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50 px-5 py-10 text-center text-sm text-gray-500">{children}</div>
)

export default function DetalhesConciliacaoAtualizado() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { tenantAtual } = useTenant()
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('resumo')
  const [conciliacao, setConciliacao] = useState(null)
  const [guias, setGuias] = useState([])
  const [glosas, setGlosas] = useState([])
  const [recursos, setRecursos] = useState([])
  const [anexos, setAnexos] = useState([])

  const carregarDados = async () => {
    if (!tenantAtual?.id || !id) return
    setLoading(true)
    try {
      const [concRes, guiasRes, glosasRes, recursosRes, anexosRes] = await Promise.all([
        supabase
          .from('conciliacoes')
          .select('*, unidades(id,nome,cidade,uf,cnpj), convenios(id,nome,codigo_ans,cnpj)')
          .eq('tenant_id', tenantAtual.id)
          .eq('id', id)
          .single(),
        supabase.from('guias_tiss').select('*').eq('conciliacao_id', id).order('created_at', { ascending: false }),
        supabase.from('glosas').select('*').eq('conciliacao_id', id).order('created_at', { ascending: false }),
        supabase.from('recursos').select('*, glosas(descricao, valor)').eq('conciliacao_id', id).order('created_at', { ascending: false }),
        supabase.from('anexos').select('*').eq('conciliacao_id', id).order('created_at', { ascending: false })
      ])
      if (concRes.error) throw concRes.error
      setConciliacao(concRes.data)
      setGuias(guiasRes.data || [])
      setGlosas(glosasRes.data || [])
      setRecursos(recursosRes.data || [])
      setAnexos(anexosRes.data || [])
    } catch (error) {
      console.error('Erro ao carregar detalhes da conciliação:', error)
      notify.error('Não foi possível carregar os detalhes da conciliação')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { carregarDados() }, [tenantAtual?.id, id])

  const tributosOperadora = useMemo(() => {
    const meta = conciliacao?.metadata?.tributos_operadora || conciliacao?.metadata?.tributos_por_natureza || {}
    return Object.fromEntries(TAXES.map((tax) => [tax, money(conciliacao?.[`valor_${tax}`] ?? meta?.[tax])]))
  }, [conciliacao])

  const tributosNF = useMemo(() => {
    const nf = conciliacao?.metadata?.nota_fiscal?.tributos || {}
    return Object.fromEntries(TAXES.map((tax) => [tax, money(nf?.[tax])]))
  }, [conciliacao])

  const totalTributosOperadora = TAXES.reduce((sum, tax) => sum + money(tributosOperadora[tax]), 0)
  const totalTributosNF = TAXES.reduce((sum, tax) => sum + money(tributosNF[tax]), 0)
  const totalTributos = money(conciliacao?.valor_tributos || totalTributosOperadora)
  const valorPago = money(conciliacao?.valor_pago)
  const valorLiquido = Math.max(0, valorPago - totalTributos)
  const totalGlosas = glosas.reduce((sum, item) => sum + money(item.valor), 0)
  const totalRecursos = recursos.reduce((sum, item) => sum + money(item.valor_solicitado), 0)
  const nf = conciliacao?.metadata?.nota_fiscal || null
  const demonstrativosPagamento = conciliacao?.metadata?.demonstrativos_pagamento || []

  if (loading) {
    return <div className="mx-auto max-w-7xl p-6"><div className="rounded-2xl border bg-white p-8 text-sm text-gray-500">Carregando conciliação...</div></div>
  }

  if (!conciliacao) {
    return <div className="mx-auto max-w-7xl p-6"><Empty>Conciliação não encontrada.</Empty></div>
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-5 md:px-6">
      <header className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <button type="button" onClick={() => navigate('/conciliacao')} className="mb-3 inline-flex items-center gap-2 text-sm text-gray-500 hover:text-gray-800">
              <ArrowLeft className="h-4 w-4" /> Voltar para conciliações
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-gray-900">Conciliação {conciliacao.numero_lote || 'sem lote'}</h1>
              <span className={`rounded-full border px-2.5 py-1 text-xs font-medium ${statusClasses[conciliacao.status] || 'border-gray-200 bg-gray-50 text-gray-600'}`}>
                {String(conciliacao.status || 'sem status').replaceAll('_', ' ')}
              </span>
            </div>
            <p className="mt-2 text-sm text-gray-500">
              {conciliacao.unidades?.nome || 'Unidade não informada'} · {conciliacao.convenios?.nome || 'Convênio não informado'} · competência {fmtCompetencia(conciliacao.data_competencia)}
            </p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-gray-500">
              <span className="inline-flex items-center gap-1.5"><Hash className="h-3.5 w-3.5" /> Protocolo: {conciliacao.protocolo || 'não registrado'}</span>
              <span className="inline-flex items-center gap-1.5"><Landmark className="h-3.5 w-3.5" /> Prestador: {conciliacao.codigo_prestador_operadora || 'não registrado'}</span>
              <span className="inline-flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" /> Protocolo em: {fmtDate(conciliacao.data_protocolo)}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={carregarDados} className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50">
              <RefreshCw className="h-4 w-4" /> Atualizar
            </button>
            <Link to={`/conciliacao/editar/${id}`} className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-3.5 py-2.5 text-sm font-medium text-white hover:bg-sky-700">
              <Edit className="h-4 w-4" /> Editar
            </Link>
          </div>
        </div>
      </header>

      <nav className="overflow-x-auto rounded-2xl border border-gray-200 bg-white p-1.5 shadow-sm">
        <div className="flex min-w-max gap-1">
          {TABS.map((tab) => (
            <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)} className={`rounded-xl px-4 py-2.5 text-sm font-medium transition ${activeTab === tab.id ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>
              {tab.label}
              {tab.id === 'guias' && <span className="ml-2 rounded-full bg-white/20 px-1.5 text-xs">{guias.length}</span>}
              {tab.id === 'glosas' && <span className="ml-2 rounded-full bg-white/20 px-1.5 text-xs">{glosas.length}</span>}
              {tab.id === 'documentos' && <span className="ml-2 rounded-full bg-white/20 px-1.5 text-xs">{anexos.length}</span>}
            </button>
          ))}
        </div>
      </nav>

      {activeTab === 'resumo' && (
        <div className="space-y-5">
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Card label="Valor cobrado" value={fmtMoney(conciliacao.valor_cobrado)} icon={FileText} />
            <Card label="Pagamento bruto" value={fmtMoney(conciliacao.valor_pago)} note={`Sem recurso: ${fmtMoney(conciliacao.valor_pago_sem_recurso)}`} icon={CreditCard} tone="success" />
            <Card label="Tributos operadora" value={fmtMoney(totalTributos)} note={`Líquido: ${fmtMoney(valorLiquido)}`} icon={Receipt} tone="info" />
            <Card label="Glosa" value={fmtMoney(conciliacao.valor_glosa || totalGlosas)} note={`Original: ${fmtMoney(conciliacao.valor_glosa_original)} · Aceita: ${fmtMoney(conciliacao.valor_glosa_aceito)}`} icon={ShieldCheck} tone="danger" />
          </section>

          <section className="grid gap-3 md:grid-cols-3">
            <Card label="Previsão de pagamento" value={fmtDate(conciliacao.data_pagamento)} note="Previsão; não comprova recebimento." icon={Calendar} tone="warning" />
            <Card label="Pagamento real" value={fmtDate(conciliacao.data_pagamento_realizada)} note="Data efetiva registrada." icon={CheckCircle2} tone="success" />
            <Card label="Competência" value={fmtCompetencia(conciliacao.data_competencia)} note={`Apresentação: ${fmtDate(conciliacao.data_processamento)}`} icon={Calendar} />
          </section>

          <section className="rounded-2xl border border-gray-200 bg-white p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div><h2 className="font-semibold text-gray-900">Recursos e pendências</h2><p className="text-sm text-gray-500">Situação financeira complementar desta conciliação.</p></div>
              <Link to={`/conciliacao/recursos/${id}`} className="text-sm font-medium text-sky-700 hover:text-sky-800">Abrir recursos</Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Card label="Recurso solicitado" value={fmtMoney(conciliacao.valor_recurso || totalRecursos)} icon={Wallet} />
              <Card label="Deferido" value={fmtMoney(conciliacao.valor_recurso_deferido)} tone="success" />
              <Card label="Indeferido" value={fmtMoney(conciliacao.valor_recurso_indeferido)} tone="danger" />
              <Card label="Em aberto" value={fmtMoney(conciliacao.valor_recurso_em_aberto)} tone="warning" />
            </div>
          </section>

          <section className="rounded-2xl border border-gray-200 bg-white p-5">
            <h2 className="font-semibold text-gray-900">Ações da conciliação</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ['/conciliacao/upload-protocolo/', 'Protocolo', Upload],
                ['/conciliacao/upload-xml/', 'Retorno XML', FileCode2],
                ['/conciliacao/upload-nota-fiscal/', 'Nota Fiscal', Receipt],
                ['/conciliacao/guias/', 'Guias TISS', ListChecks]
              ].map(([path, label, Icon]) => (
                <Link key={label} to={`${path}${id}`} className="group flex items-center justify-between rounded-2xl border border-gray-200 p-4 hover:border-sky-200 hover:bg-sky-50/40">
                  <span className="inline-flex items-center gap-2 text-sm font-medium text-gray-700"><Icon className="h-4 w-4 text-gray-500" /> {label}</span>
                  <ChevronRight className="h-4 w-4 text-gray-400 group-hover:text-sky-600" />
                </Link>
              ))}
            </div>
          </section>
        </div>
      )}

      {activeTab === 'pagamento' && (
        <div className="space-y-5">
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Card label="Pagamento bruto" value={fmtMoney(valorPago)} icon={CreditCard} tone="success" />
            <Card label="Tributos operadora" value={fmtMoney(totalTributos)} icon={Receipt} tone="info" />
            <Card label="Valor líquido" value={fmtMoney(valorLiquido)} icon={Wallet} tone="success" />
            <Card label="Pagamento real" value={fmtDate(conciliacao.data_pagamento_realizada)} icon={Calendar} />
          </section>

          <section className="rounded-2xl border border-sky-100 bg-white p-5">
            <div className="mb-4"><h2 className="font-semibold text-gray-900">Tributos da operadora · Demonstrativo TISS</h2><p className="text-sm text-gray-500">Retenções do demonstrativo de pagamento ou ajuste manual auditável.</p></div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              {TAXES.map((tax) => <Card key={tax} label={TAX_LABELS[tax]} value={fmtMoney(tributosOperadora[tax])} />)}
            </div>
          </section>

          <section className="rounded-2xl border border-violet-100 bg-white p-5">
            <div className="mb-4"><h2 className="font-semibold text-gray-900">Tributos da Nota Fiscal</h2><p className="text-sm text-gray-500">Separados dos tributos da operadora e sem compor `valor_tributos` TISS.</p></div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              {TAXES.map((tax) => <Card key={tax} label={TAX_LABELS[tax]} value={fmtMoney(tributosNF[tax])} />)}
            </div>
            <div className="mt-3 text-right text-sm font-semibold text-violet-700">Total NF: {fmtMoney(totalTributosNF)}</div>
          </section>

          <section className="rounded-2xl border border-gray-200 bg-white p-5">
            <h2 className="font-semibold text-gray-900">Histórico / demonstrativos de pagamento</h2>
            <div className="mt-4 space-y-2">
              {(conciliacao.historico_pagamentos || []).length === 0 && demonstrativosPagamento.length === 0 ? <Empty>Nenhum histórico ou demonstrativo de pagamento registrado.</Empty> : null}
              {(conciliacao.historico_pagamentos || []).map((item, index) => (
                <div key={`hist-${index}`} className="grid gap-2 rounded-xl border border-gray-100 p-3 text-sm sm:grid-cols-4">
                  <span><strong>Data:</strong> {fmtDate(item.data_pagamento || item.data)}</span>
                  <span><strong>Valor:</strong> {fmtMoney(item.valor_pago || item.valor)}</span>
                  <span><strong>Origem:</strong> {item.origem || item.source || 'não informada'}</span>
                  <span><strong>Tributos:</strong> {fmtMoney(item.valor_tributos || item.tributos)}</span>
                </div>
              ))}
              {demonstrativosPagamento.map((item, index) => (
                <div key={`dem-${index}`} className="grid gap-2 rounded-xl border border-sky-100 bg-sky-50/30 p-3 text-sm sm:grid-cols-4">
                  <span><strong>Demonstrativo:</strong> {item.numero_demonstrativo || item.numero || 'N/A'}</span>
                  <span><strong>Data documental:</strong> {fmtDate(item.data_pagamento)}</span>
                  <span><strong>Valor:</strong> {fmtMoney(item.valor_pagamento || item.valor_pago || item.valor_liberado)}</span>
                  <span><strong>Origem:</strong> TISS</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {activeTab === 'guias' && (
        <section className="rounded-2xl border border-gray-200 bg-white p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="font-semibold text-gray-900">Guias TISS</h2><p className="text-sm text-gray-500">{guias.length} guia(s) associada(s) à conciliação.</p></div>
            <Link to={`/conciliacao/guias/${id}`} className="rounded-xl border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Abrir visão completa</Link>
          </div>
          {guias.length === 0 ? <Empty>Nenhuma guia TISS registrada.</Empty> : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead><tr className="border-b text-left text-xs uppercase tracking-wide text-gray-500"><th className="px-3 py-3">Guia</th><th className="px-3 py-3">Informado</th><th className="px-3 py-3">Pago/Liberado</th><th className="px-3 py-3">Glosa</th><th className="px-3 py-3">Status</th><th className="px-3 py-3"></th></tr></thead>
                <tbody>{guias.map((guia) => (
                  <tr key={guia.id} className="border-b border-gray-100 last:border-0">
                    <td className="px-3 py-3 font-medium text-gray-800">{guia.numero_guia_prestador || guia.numero_guia_operadora || 'N/A'}</td>
                    <td className="px-3 py-3">{fmtMoney(guia.valor_informado_guia || guia.valor_informado)}</td>
                    <td className="px-3 py-3">{fmtMoney(guia.valor_pago_guia || guia.valor_liberado_guia || guia.valor_liberado)}</td>
                    <td className="px-3 py-3 text-rose-700">{fmtMoney(guia.valor_glosa_guia || guia.valor_glosa)}</td>
                    <td className="px-3 py-3">{guia.status_conciliacao || guia.situacao_guia || 'N/A'}</td>
                    <td className="px-3 py-3 text-right"><Link to={`/conciliacao/guia/${guia.id}`} className="text-sky-700 hover:underline">Detalhes</Link></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {activeTab === 'glosas' && (
        <div className="grid gap-5 xl:grid-cols-2">
          <section className="rounded-2xl border border-gray-200 bg-white p-5">
            <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="font-semibold text-gray-900">Glosas</h2><p className="text-sm text-gray-500">Total: {fmtMoney(totalGlosas)}</p></div><Link to={`/conciliacao/glosas/${id}`} className="text-sm font-medium text-sky-700">Gerenciar</Link></div>
            {glosas.length === 0 ? <Empty>Nenhuma glosa registrada.</Empty> : <div className="space-y-2">{glosas.map((item) => <div key={item.id} className="rounded-xl border border-gray-100 p-3"><div className="flex justify-between gap-3"><div><p className="font-medium text-gray-800">{item.codigo_glosa || 'Glosa'} · {item.descricao || item.motivo || 'Sem descrição'}</p><p className="mt-1 text-xs text-gray-500">Guia: {item.numero_guia_prestador || 'N/A'} · Status: {item.status || 'N/A'}</p></div><span className="font-semibold text-rose-700">{fmtMoney(item.valor)}</span></div></div>)}</div>}
          </section>
          <section className="rounded-2xl border border-gray-200 bg-white p-5">
            <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="font-semibold text-gray-900">Recursos</h2><p className="text-sm text-gray-500">Solicitado: {fmtMoney(totalRecursos)}</p></div><Link to={`/conciliacao/recursos/${id}`} className="text-sm font-medium text-sky-700">Gerenciar</Link></div>
            {recursos.length === 0 ? <Empty>Nenhum recurso registrado.</Empty> : <div className="space-y-2">{recursos.map((item) => <div key={item.id} className="rounded-xl border border-gray-100 p-3"><div className="flex justify-between gap-3"><div><p className="font-medium text-gray-800">Protocolo {item.numero_protocolo || 'N/A'}</p><p className="mt-1 text-xs text-gray-500">Status: {item.status || 'N/A'} · Deferido: {fmtMoney(item.valor_deferido)}</p></div><span className="font-semibold text-gray-800">{fmtMoney(item.valor_solicitado)}</span></div></div>)}</div>}
          </section>
        </div>
      )}

      {activeTab === 'documentos' && (
        <div className="space-y-5">
          <section className="rounded-2xl border border-gray-200 bg-white p-5">
            <div className="mb-4"><h2 className="font-semibold text-gray-900">Nota Fiscal</h2><p className="text-sm text-gray-500">Dados fiscais vinculados à conciliação.</p></div>
            {!nf ? <Empty>Nenhuma nota fiscal vinculada.</Empty> : <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Card label="Número" value={typeof nf === 'string' ? nf : (nf.numero || 'N/A')} icon={Receipt} /><Card label="Emissão" value={fmtDate(typeof nf === 'object' ? nf.data_emissao : null)} icon={Calendar} /><Card label="Valor" value={fmtMoney(typeof nf === 'object' ? nf.valor_total : 0)} /><Card label="Tributos NF" value={fmtMoney(totalTributosNF)} /></div>}
          </section>

          <section className="rounded-2xl border border-gray-200 bg-white p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-gray-900">Anexos</h2><p className="text-sm text-gray-500">Arquivos privados vinculados à conciliação.</p></div><div className="flex gap-2"><Link to={`/conciliacao/upload-protocolo/${id}`} className="rounded-xl border border-gray-200 px-3 py-2 text-sm">Protocolo</Link><Link to={`/conciliacao/upload-xml/${id}`} className="rounded-xl border border-gray-200 px-3 py-2 text-sm">XML</Link><Link to={`/conciliacao/upload-nota-fiscal/${id}`} className="rounded-xl border border-gray-200 px-3 py-2 text-sm">Nota Fiscal</Link></div></div>
            {anexos.length === 0 ? <Empty>Nenhum anexo registrado.</Empty> : <div className="divide-y divide-gray-100 rounded-xl border border-gray-100">{anexos.map((anexo) => <button key={anexo.id} type="button" onClick={() => abrirAnexoPrivado(anexo).catch(() => notify.error('Não foi possível abrir o anexo'))} className="flex w-full items-center justify-between gap-3 p-3 text-left hover:bg-gray-50"><div className="flex min-w-0 items-center gap-3"><div className="rounded-lg bg-gray-100 p-2"><Paperclip className="h-4 w-4 text-gray-500" /></div><div className="min-w-0"><p className="truncate text-sm font-medium text-gray-800">{anexo.nome || 'Anexo'}</p><p className="text-xs text-gray-500">{anexo.categoria || 'geral'} · {fmtDate(anexo.created_at)}</p></div></div><ExternalLink className="h-4 w-4 shrink-0 text-gray-400" /></button>)}</div>}
          </section>
        </div>
      )}
    </div>
  )
}
