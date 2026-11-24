import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, RefreshCw } from 'lucide-react'
import { RelatorioClinicoIcon as BarChart3, AgendaClinicaIcon as CalendarDays, FinanceiroClinicoIcon as CircleDollarSign, AtendimentoClinicoIcon as Stethoscope } from '../../../components/layout/MedSyncCoreIcons'
import { GlosaGuiaIcon as FileWarning, LoteGuiasIcon as Layers3, GuiaAutorizadaIcon as ShieldCheck } from '../../../components/layout/MedSyncTissIcons'
import {
  ClinicCombobox, ClinicLoading, ClinicMetricCard, ClinicPage, ClinicPageHeader,
  ClinicStatusBadge, clinicSecondaryButtonClass
} from '../../../components/clinica/ClinicUI'
import ClinicDataTable from '../../../components/clinica/ClinicDataTable'
import { ClinicTabs } from '../../../components/clinica/ClinicOverlay'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import {
  carregarRelatoriosClinica,
  montarContasLotesClinica,
} from '../../../services/clinicaRelatoriosService'

const money = (value) => Number(value || 0).toLocaleString('pt-BR', { style:'currency', currency:'BRL' })
const date = (value) => value ? new Date(String(value).length === 10 ? value + 'T12:00:00' : value).toLocaleDateString('pt-BR') : '—'

const csvCell = (value) => '"' + String(value ?? '').replaceAll('"', '""') + '"'
const monthStart = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
}
const tomorrow = () => {
  const date = new Date()
  date.setDate(date.getDate() + 1)
  return date.toISOString().slice(0, 10)
}

const exportCsv = (name, headers, rows) => {
  const csv = [headers.map(csvCell).join(';'), ...rows.map((row) => row.map(csvCell).join(';'))].join('\n')
  const blob = new Blob(['\uFEFF' + csv], { type:'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

export default function RelatoriosClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [dados, setDados] = useState(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('visao')
  const [convenio, setConvenio] = useState('todos')
  const [status, setStatus] = useState('todos')
  const [inicio, setInicio] = useState(monthStart)
  const [fim, setFim] = useState(tomorrow)

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      setDados(await carregarRelatoriosClinica({
        tenantId: tenantAtual.id,
        unidadeId: unidadeAtual?.id || null,
        inicio: inicio ? inicio + 'T00:00:00' : null,
        fim: fim ? fim + 'T00:00:00' : null,
      }))
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar relatórios da Clínica.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id, inicio, fim])

  useEffect(() => { void carregar() }, [carregar])

  const contas = useMemo(() => montarContasLotesClinica(dados || {}), [dados])
  const convenios = useMemo(() => {
    const map = new Map()
    for (const item of contas) if (item.convenio) map.set(item.convenio, item.convenio)
    return [...map.keys()].sort((a,b)=>a.localeCompare(b,'pt-BR'))
  }, [contas])

  const contasFiltradas = useMemo(() => contas.filter((item) => {
    if (convenio !== 'todos' && item.convenio !== convenio) return false
    if (status !== 'todos' && item.statusConciliacao !== status && item.statusLote !== status) return false
    return true
  }), [contas, convenio, status])

  const agenda = dados?.agenda || []
  const glosas = dados?.glosas || []
  const recursos = dados?.recursos || []

  const totalFaturado = contasFiltradas.reduce((sum,item)=>sum+item.valorCobrado,0)
  const totalPago = contasFiltradas.reduce((sum,item)=>sum+item.valorPago,0)
  const totalGlosa = contasFiltradas.reduce((sum,item)=>sum+item.valorGlosa,0)
  const totalRecurso = contasFiltradas.reduce((sum,item)=>sum+item.valorRecursoDeferido,0)

  const exportarContas = () => exportCsv(
    'relatorio_contas_lotes_clinica_' + new Date().toISOString().slice(0,10) + '.csv',
    ['Lote','Competência','Convênio','Unidade','Guias','Faturado','Pago','Glosa','Recurso deferido','Tributos','Previsão pagamento','Pagamento realizado','Protocolo','Status lote','Status conciliação'],
    contasFiltradas.map((item) => [
      item.numeroLote,item.competencia,item.convenio,item.unidade,item.quantidadeGuias,
      item.valorCobrado,item.valorPago,item.valorGlosa,item.valorRecursoDeferido,item.valorTributos,
      item.previsaoPagamento || '',item.pagamentoRealizado || '',item.protocolo,item.statusLote,item.statusConciliacao,
    ]),
  )

  if (loading && !dados) return <ClinicPage><ClinicLoading label="Carregando relatórios da Clínica..." /></ClinicPage>

  return (
    <ClinicPage>
      <ClinicPageHeader
        title="Relatórios da Clínica"
        description="Agenda, produção assistencial, contas dos lotes TISS, glosas e recursos em uma página própria da Clínica."
        icon={BarChart3}
        eyebrow="Clínica › Relatórios"
        meta={<ClinicStatusBadge tone="sky">{unidadeAtual?.nome || 'Todas as unidades'}</ClinicStatusBadge>}
        actions={<button type="button" onClick={() => void carregar()} className={clinicSecondaryButtonClass}><RefreshCw className={'h-4 w-4 ' + (loading ? 'animate-spin' : '')} />Atualizar</button>}
      />

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <ClinicMetricCard label="Faturado em lotes" value={money(totalFaturado)} hint={contasFiltradas.length + ' lote(s)'} icon={CircleDollarSign} tone="sky" />
        <ClinicMetricCard label="Pago com evidência" value={money(totalPago)} hint="somente pagamentos confirmados" icon={ShieldCheck} tone="emerald" />
        <ClinicMetricCard label="Glosas" value={money(totalGlosa)} hint={glosas.length + ' registro(s) oficiais'} icon={FileWarning} tone="rose" />
        <ClinicMetricCard label="Recursos deferidos" value={money(totalRecurso)} hint={recursos.length + ' recurso(s) oficiais'} icon={Stethoscope} tone="violet" />
      </section>

      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-2 xl:grid-cols-[170px_170px_1fr_1fr_auto]">
        <label className="space-y-1">
          <span className="text-[10px] font-bold uppercase text-slate-400">De</span>
          <input type="date" value={inicio} onChange={(e)=>setInicio(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 outline-none focus:border-blue-300" />
        </label>
        <label className="space-y-1">
          <span className="text-[10px] font-bold uppercase text-slate-400">Até</span>
          <input type="date" value={fim} onChange={(e)=>setFim(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 outline-none focus:border-blue-300" />
        </label>
        <ClinicCombobox
          value={convenio}
          onChange={setConvenio}
          placeholder="Convênio"
          searchPlaceholder="Buscar convênio..."
          options={[{value:'todos',label:'Todos os convênios'}, ...convenios.map((nome)=>({value:nome,label:nome}))]}
        />
        <ClinicCombobox
          value={status}
          onChange={setStatus}
          placeholder="Status"
          searchPlaceholder="Buscar status..."
          options={[
            {value:'todos',label:'Todos os status'},
            ...[...new Set(contas.flatMap((item)=>[item.statusLote,item.statusConciliacao]).filter(Boolean))].map((value)=>({value,label:value}))
          ]}
        />
        <button type="button" onClick={exportarContas} className={clinicSecondaryButtonClass}><Download className="h-4 w-4" />Exportar contas</button>
      </div>

      <ClinicTabs
        value={tab}
        onChange={setTab}
        items={[
          {value:'visao',label:'Visão geral',icon:BarChart3},
          {value:'agenda',label:'Agenda',icon:CalendarDays,count:agenda.length},
          {value:'lotes',label:'Contas dos lotes',icon:Layers3,count:contasFiltradas.length},
          {value:'glosas',label:'Glosas e recursos',icon:FileWarning,count:glosas.length},
        ]}
      />

      {tab === 'visao' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="font-bold text-slate-900">Agenda no período carregado</p>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                ['Total', agenda.length],
                ['Atendidos', agenda.filter((i)=>i.status==='atendido').length],
                ['Confirmados', agenda.filter((i)=>i.status==='confirmado').length],
                ['Cancelados', agenda.filter((i)=>i.status==='cancelado').length],
                ['Faltas', agenda.filter((i)=>i.status==='faltou').length],
                ['Encaixes', agenda.filter((i)=>i.encaixe).length],
              ].map(([label,value])=><div key={label} className="rounded-xl bg-slate-50 p-3"><p className="text-[10px] font-bold uppercase text-slate-400">{label}</p><p className="mt-1 text-xl font-extrabold text-slate-900">{value}</p></div>)}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="font-bold text-slate-900">Ciclo dos lotes</p>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between"><span className="text-slate-500">Faturado</span><strong>{money(totalFaturado)}</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">Pago com evidência</span><strong className="text-emerald-700">{money(totalPago)}</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">Glosado</span><strong className="text-rose-700">{money(totalGlosa)}</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">Recurso deferido</span><strong className="text-violet-700">{money(totalRecurso)}</strong></div>
            </div>
          </div>
        </div>
      )}

      {tab === 'agenda' && (
        <ClinicDataTable
          data={agenda}
          minWidth="1100px"
          pageSize={20}
          emptyTitle="Sem agendamentos"
          columns={[
            {key:'inicio',header:'Data/hora',cell:(item)=>new Date(item.inicio).toLocaleString('pt-BR')},
            {key:'paciente',header:'Paciente',cell:(item)=>item.clinica_pacientes?.nome || '—'},
            {key:'profissional',header:'Profissional',cell:(item)=>item.clinica_profissionais?.nome || '—'},
            {key:'tipo',header:'Tipo',cell:(item)=>item.tipo || '—'},
            {key:'unidade',header:'Unidade',cell:(item)=>item.unidades?.nome || '—'},
            {key:'status',header:'Status',cell:(item)=><ClinicStatusBadge tone={item.status==='cancelado'?'rose':item.status==='atendido'?'emerald':'sky'}>{item.status}</ClinicStatusBadge>},
            {key:'encaixe',header:'Encaixe',cell:(item)=>item.encaixe ? <ClinicStatusBadge tone="amber">Sim</ClinicStatusBadge> : 'Não'},
          ]}
        />
      )}

      {tab === 'lotes' && (
        <ClinicDataTable
          data={contasFiltradas}
          minWidth="1500px"
          pageSize={20}
          emptyTitle="Sem lotes no período"
          columns={[
            {key:'numeroLote',header:'Lote'},
            {key:'competencia',header:'Competência'},
            {key:'convenio',header:'Convênio'},
            {key:'quantidadeGuias',header:'Guias'},
            {key:'valorCobrado',header:'Faturado',cell:(item)=>money(item.valorCobrado)},
            {key:'valorPago',header:'Pago',cell:(item)=>money(item.valorPago)},
            {key:'valorGlosa',header:'Glosa',cell:(item)=>money(item.valorGlosa)},
            {key:'valorRecursoDeferido',header:'Recurso deferido',cell:(item)=>money(item.valorRecursoDeferido)},
            {key:'valorTributos',header:'Tributos',cell:(item)=>money(item.valorTributos)},
            {key:'previsaoPagamento',header:'Previsão',cell:(item)=>date(item.previsaoPagamento)},
            {key:'pagamentoRealizado',header:'Pagamento',cell:(item)=>date(item.pagamentoRealizado)},
            {key:'protocolo',header:'Protocolo'},
            {key:'statusConciliacao',header:'Status',cell:(item)=><ClinicStatusBadge tone={item.statusConciliacao?.includes('glosa')?'rose':'sky'}>{item.statusConciliacao}</ClinicStatusBadge>},
            {key:'acao',header:'Ação',sortable:false,cell:(item)=>item.conciliacaoId ? <Link to={'/conciliacao/detalhes/' + item.conciliacaoId} className="text-xs font-bold text-blue-600">Abrir conciliação</Link> : <Link to="/clinica/lotes-tiss" className="text-xs font-bold text-violet-600">Abrir lote</Link>},
          ]}
        />
      )}

      {tab === 'glosas' && (
        <div className="grid gap-4 xl:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <ClinicDataTable
              data={glosas}
              pageSize={15}
              emptyTitle="Sem glosas"
              columns={[
                {key:'codigo_glosa',header:'Código'},
                {key:'descricao',header:'Descrição',cell:(item)=>item.descricao || item.motivo || '—'},
                {key:'valor',header:'Valor',cell:(item)=>money(item.valor)},
                {key:'status',header:'Status'},
              ]}
            />
          </div>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <ClinicDataTable
              data={recursos}
              pageSize={15}
              emptyTitle="Sem recursos"
              columns={[
                {key:'numero_protocolo',header:'Protocolo'},
                {key:'valor_solicitado',header:'Solicitado',cell:(item)=>money(item.valor_solicitado)},
                {key:'valor_deferido',header:'Deferido',cell:(item)=>money(item.valor_deferido)},
                {key:'status',header:'Status'},
              ]}
            />
          </div>
        </div>
      )}
    </ClinicPage>
  )
}
