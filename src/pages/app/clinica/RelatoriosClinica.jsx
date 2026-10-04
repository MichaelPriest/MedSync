import { useCallback, useEffect, useMemo, useState } from 'react'
import { BarChart3, CalendarDays, CircleDollarSign, Download, FileCheck2, FileWarning, Layers3, RefreshCw, UsersRound, WalletCards, Zap } from 'lucide-react'
import { ClinicMetricCard, ClinicPage, ClinicPageHeader, ClinicStatusBadge, clinicFieldClass, clinicPrimaryButtonClass, clinicSecondaryButtonClass } from '../../../components/clinica/ClinicUI'
import ClinicDataTable from '../../../components/clinica/ClinicDataTable'
import { ClinicModal, ClinicTabs } from '../../../components/clinica/ClinicOverlay'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { carregarRelatoriosClinica } from '../../../services/clinicaRelatoriosService'

const money = (value) => Number(value || 0).toLocaleString('pt-BR', { style:'currency', currency:'BRL' })
const dateText = (value) => value ? new Date(value).toLocaleDateString('pt-BR') : '—'
const dateTime = (value) => value ? new Date(value).toLocaleString('pt-BR') : '—'
const monthRange = () => {
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), 1)
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0)
  const iso = (date) => [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')
  return { inicio:iso(start), fim:iso(end) }
}
const statusTone = { agendado:'sky',confirmado:'violet',presente:'amber',atendido:'emerald',cancelado:'rose',faltou:'amber',rascunho:'slate',pendencia:'amber',pronta_envio:'sky',enviado:'violet',protocolado:'violet',processado:'emerald',conciliada:'emerald',conciliada_com_glosa:'rose',com_glosa:'rose',pendente:'amber' }
const csvCell = (value) => '"' + String(value ?? '').replaceAll('"','""') + '"'
const downloadCsv = (filename, headers, rows) => {
  const content = [headers,...rows].map((row)=>row.map(csvCell).join(';')).join('\n')
  const blob = new Blob(['\ufeff'+content], { type:'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href=url; link.download=filename; link.click(); URL.revokeObjectURL(url)
}

export default function RelatoriosClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const initialRange = useMemo(monthRange, [])
  const [inicio,setInicio] = useState(initialRange.inicio)
  const [fim,setFim] = useState(initialRange.fim)
  const [tab,setTab] = useState('agenda')
  const [dados,setDados] = useState({ agenda:[],guias:[],lotes:[],conciliacoes:[],glosas:[],recursos:[] })
  const [loading,setLoading] = useState(true)
  const [convenioFilter,setConvenioFilter] = useState('todos')
  const [statusFilter,setStatusFilter] = useState('todos')
  const [loteSelecionado,setLoteSelecionado] = useState(null)

  const carregar = useCallback(async()=>{
    if(!tenantAtual?.id) return
    setLoading(true)
    try {
      setDados(await carregarRelatoriosClinica({ tenantId:tenantAtual.id, unidadeId:unidadeAtual?.id||null, inicio, fim }))
    } catch(error) {
      notify.error(error.message || 'Falha ao carregar relatórios da Clínica.')
    } finally { setLoading(false) }
  },[tenantAtual?.id,unidadeAtual?.id,inicio,fim])
  useEffect(()=>{ void carregar() },[carregar])

  const convenios = useMemo(()=>{
    const map=new Map()
    for(const row of [...dados.agenda,...dados.guias,...dados.lotes]) if(row.convenio_id && row.convenios?.nome) map.set(row.convenio_id,row.convenios.nome)
    return [...map.entries()].sort((a,b)=>a[1].localeCompare(b[1],'pt-BR'))
  },[dados])

  const agenda = useMemo(()=>dados.agenda.filter((row)=>(convenioFilter==='todos'||String(row.convenio_id||'')===convenioFilter)&&(statusFilter==='todos'||row.status===statusFilter)),[dados.agenda,convenioFilter,statusFilter])
  const guias = useMemo(()=>dados.guias.filter((row)=>(convenioFilter==='todos'||String(row.convenio_id||'')===convenioFilter)&&(statusFilter==='todos'||row.status===statusFilter)),[dados.guias,convenioFilter,statusFilter])
  const conciliacaoById = useMemo(()=>new Map(dados.conciliacoes.map((row)=>[String(row.id),row])),[dados.conciliacoes])
  const contasLotes = useMemo(()=>dados.lotes.map((lote)=>{
    const conciliacao=conciliacaoById.get(String(lote.metadata?.conciliacao_id||''))||null
    const glosas=conciliacao?dados.glosas.filter((row)=>row.conciliacao_id===conciliacao.id):[]
    const recursos=conciliacao?dados.recursos.filter((row)=>row.conciliacao_id===conciliacao.id):[]
    return {...lote,conciliacao,
      valor_cobrado:Number(conciliacao?.valor_cobrado ?? lote.valor_total ?? 0),
      valor_pago:Number(conciliacao?.valor_pago||0),
      valor_glosa:Number(conciliacao?.valor_glosa||0),
      valor_recurso_deferido:Number(conciliacao?.valor_recurso_deferido||0),
      valor_tributos:Number(conciliacao?.valor_tributos||0),
      glosas_count:glosas.length,recursos_count:recursos.length,
      status_financeiro:conciliacao?.status || (lote.status==='pronto_envio'?'aguardando_apresentacao':lote.status)}
  }).filter((row)=>(convenioFilter==='todos'||String(row.convenio_id||'')===convenioFilter)&&(statusFilter==='todos'||row.status===statusFilter||row.status_financeiro===statusFilter)),[dados.lotes,dados.glosas,dados.recursos,conciliacaoById,convenioFilter,statusFilter])

  const agendaMetrics={ total:agenda.length,atendidos:agenda.filter((r)=>r.status==='atendido').length,cancelados:agenda.filter((r)=>r.status==='cancelado').length,faltas:agenda.filter((r)=>r.status==='faltou').length,encaixes:agenda.filter((r)=>r.encaixe).length }
  const faturamentoMetrics={ total:guias.length,valor:guias.reduce((s,r)=>s+Number(r.valor_total||0),0),prontas:guias.filter((r)=>r.status==='pronta_envio').length,pendentes:guias.filter((r)=>['rascunho','pendencia'].includes(r.status)).length }
  const loteMetrics={ total:contasLotes.length,cobrado:contasLotes.reduce((s,r)=>s+r.valor_cobrado,0),pago:contasLotes.reduce((s,r)=>s+r.valor_pago,0),glosa:contasLotes.reduce((s,r)=>s+r.valor_glosa,0) }

  const exportCurrent=()=>{
    if(tab==='agenda') return downloadCsv('relatorio-agenda-clinica.csv',['Data','Paciente','Profissional','Tipo','Status','Encaixe','Convênio','Unidade','Motivo cancelamento'],agenda.map((r)=>[dateTime(r.inicio),r.clinica_pacientes?.nome,r.clinica_profissionais?.nome,r.tipo,r.status,r.encaixe?'Sim':'Não',r.convenios?.nome,r.unidades?.nome,r.motivo_cancelamento||'']))
    if(tab==='faturamento') return downloadCsv('relatorio-faturamento-clinica.csv',['Guia','Paciente','Convênio','Tipo','Status','Valor','Lote','Protocolo'],guias.map((r)=>[r.numero_guia_prestador,r.clinica_pacientes?.nome,r.convenios?.nome,r.tipo_guia,r.status,Number(r.valor_total||0).toFixed(2),r.numero_lote,r.protocolo]))
    return downloadCsv('relatorio-conta-lotes-clinica.csv',['Lote','Competência','Convênio','Protocolo','Guias','Cobrado','Pago','Glosa','Recurso deferido','Tributos','Status'],contasLotes.map((r)=>[r.numero_lote,r.competencia,r.convenios?.nome,r.protocolo,r.quantidade_guias,r.valor_cobrado.toFixed(2),r.valor_pago.toFixed(2),r.valor_glosa.toFixed(2),r.valor_recurso_deferido.toFixed(2),r.valor_tributos.toFixed(2),r.status_financeiro]))
  }

  return <ClinicPage>
    <ClinicPageHeader title="Relatórios da Clínica" description="Agenda, produção TISS e conta dos lotes usando as tabelas oficiais do MedSync." icon={BarChart3} eyebrow="Clínica › Relatórios" meta={<ClinicStatusBadge tone="sky">{unidadeAtual?.nome||'Todas as unidades'}</ClinicStatusBadge>} actions={<div className="flex flex-wrap gap-2"><button type="button" onClick={()=>void carregar()} className={clinicSecondaryButtonClass}><RefreshCw className={`h-4 w-4 ${loading?'animate-spin':''}`} />Atualizar</button><button type="button" onClick={exportCurrent} className={clinicPrimaryButtonClass}><Download className="h-4 w-4" />Exportar CSV</button></div>} />

    <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-2 xl:grid-cols-4">
      <label><span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">Início</span><input type="date" className={clinicFieldClass} value={inicio} onChange={(e)=>setInicio(e.target.value)} /></label>
      <label><span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">Fim</span><input type="date" className={clinicFieldClass} value={fim} onChange={(e)=>setFim(e.target.value)} /></label>
      <label><span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">Convênio</span><select className={clinicFieldClass} value={convenioFilter} onChange={(e)=>setConvenioFilter(e.target.value)}><option value="todos">Todos os convênios</option>{convenios.map(([id,nome])=><option key={id} value={id}>{nome}</option>)}</select></label>
      <label><span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">Status</span><select className={clinicFieldClass} value={statusFilter} onChange={(e)=>setStatusFilter(e.target.value)}><option value="todos">Todos os status</option><option value="agendado">Agendado</option><option value="confirmado">Confirmado</option><option value="atendido">Atendido</option><option value="cancelado">Cancelado</option><option value="faltou">Faltou</option><option value="pronta_envio">Pronta para envio</option><option value="protocolado">Protocolado</option><option value="processado">Processado</option><option value="conciliada">Conciliado</option></select></label>
    </section>

    <ClinicTabs value={tab} onChange={setTab} items={[{value:'agenda',label:'Agenda',icon:CalendarDays,count:agenda.length},{value:'faturamento',label:'Faturamento',icon:FileCheck2,count:guias.length},{value:'lotes',label:'Conta dos lotes',icon:Layers3,count:contasLotes.length}]} />

    {tab==='agenda' && <><section className="grid grid-cols-2 gap-3 xl:grid-cols-5"><ClinicMetricCard label="Agendamentos" value={agendaMetrics.total} icon={CalendarDays} tone="sky" /><ClinicMetricCard label="Atendidos" value={agendaMetrics.atendidos} icon={UsersRound} tone="emerald" /><ClinicMetricCard label="Encaixes" value={agendaMetrics.encaixes} icon={Zap} tone="amber" /><ClinicMetricCard label="Cancelados" value={agendaMetrics.cancelados} icon={FileWarning} tone="rose" /><ClinicMetricCard label="Faltas" value={agendaMetrics.faltas} icon={FileWarning} tone="amber" /></section><ClinicDataTable data={agenda} loading={loading} minWidth="1180px" pageSize={20} emptyTitle="Sem agendamentos no período" columns={[{key:'inicio',header:'Data/hora',cell:(r)=>dateTime(r.inicio)},{key:'paciente',header:'Paciente',cell:(r)=>r.clinica_pacientes?.nome||'—'},{key:'profissional',header:'Profissional',cell:(r)=>r.clinica_profissionais?.nome||'—'},{key:'tipo',header:'Tipo',cell:(r)=>r.tipo||'—'},{key:'encaixe',header:'Agenda',cell:(r)=>r.encaixe?<ClinicStatusBadge tone="amber">Encaixe</ClinicStatusBadge>:<ClinicStatusBadge tone="slate">Regular</ClinicStatusBadge>},{key:'convenio',header:'Convênio',cell:(r)=>r.convenios?.nome||'Particular'},{key:'status',header:'Status',cell:(r)=><ClinicStatusBadge tone={statusTone[r.status]||'slate'}>{r.status}</ClinicStatusBadge>},{key:'motivo_cancelamento',header:'Cancelamento',cell:(r)=>r.motivo_cancelamento||'—'}]} /></>}

    {tab==='faturamento' && <><section className="grid grid-cols-2 gap-3 xl:grid-cols-4"><ClinicMetricCard label="Guias" value={faturamentoMetrics.total} icon={FileCheck2} tone="sky" /><ClinicMetricCard label="Valor faturado" value={money(faturamentoMetrics.valor)} icon={CircleDollarSign} tone="emerald" /><ClinicMetricCard label="Prontas" value={faturamentoMetrics.prontas} icon={FileCheck2} tone="violet" /><ClinicMetricCard label="Pendentes" value={faturamentoMetrics.pendentes} icon={FileWarning} tone="amber" /></section><ClinicDataTable data={guias} loading={loading} minWidth="1180px" pageSize={20} emptyTitle="Sem guias no período" columns={[{key:'numero_guia_prestador',header:'Guia',cell:(r)=>r.numero_guia_prestador||'—'},{key:'paciente',header:'Paciente',cell:(r)=>r.clinica_pacientes?.nome||'—'},{key:'convenio',header:'Convênio',cell:(r)=>r.convenios?.nome||'—'},{key:'tipo_guia',header:'Tipo',cell:(r)=>r.tipo_guia},{key:'numero_lote',header:'Lote',cell:(r)=>r.numero_lote||'—'},{key:'protocolo',header:'Protocolo',cell:(r)=>r.protocolo||'—'},{key:'valor_total',header:'Valor',cell:(r)=>money(r.valor_total)},{key:'status',header:'Status',cell:(r)=><ClinicStatusBadge tone={statusTone[r.status]||'slate'}>{r.status}</ClinicStatusBadge>}]} /></>}

    {tab==='lotes' && <><section className="grid grid-cols-2 gap-3 xl:grid-cols-4"><ClinicMetricCard label="Lotes" value={loteMetrics.total} icon={Layers3} tone="sky" /><ClinicMetricCard label="Cobrado" value={money(loteMetrics.cobrado)} icon={CircleDollarSign} tone="violet" /><ClinicMetricCard label="Pago" value={money(loteMetrics.pago)} icon={WalletCards} tone="emerald" /><ClinicMetricCard label="Glosa" value={money(loteMetrics.glosa)} icon={FileWarning} tone="rose" /></section><ClinicDataTable data={contasLotes} loading={loading} minWidth="1500px" pageSize={20} emptyTitle="Sem lotes no período" onRowClick={setLoteSelecionado} columns={[{key:'numero_lote',header:'Lote'},{key:'competencia',header:'Competência'},{key:'convenio',header:'Convênio',cell:(r)=>r.convenios?.nome||'—'},{key:'protocolo',header:'Protocolo',cell:(r)=>r.protocolo||'—'},{key:'quantidade_guias',header:'Guias'},{key:'valor_cobrado',header:'Cobrado',cell:(r)=>money(r.valor_cobrado)},{key:'valor_pago',header:'Pago',cell:(r)=>money(r.valor_pago)},{key:'valor_glosa',header:'Glosa',cell:(r)=>money(r.valor_glosa)},{key:'valor_recurso_deferido',header:'Recurso deferido',cell:(r)=>money(r.valor_recurso_deferido)},{key:'valor_tributos',header:'Tributos',cell:(r)=>money(r.valor_tributos)},{key:'glosas_count',header:'Glosas'},{key:'recursos_count',header:'Recursos'},{key:'status_financeiro',header:'Status',cell:(r)=><ClinicStatusBadge tone={statusTone[r.status_financeiro]||'slate'}>{r.status_financeiro}</ClinicStatusBadge>}]} /></>}

    <ClinicModal open={Boolean(loteSelecionado)} onOpenChange={(open)=>!open&&setLoteSelecionado(null)} title={loteSelecionado?'Conta do lote '+loteSelecionado.numero_lote:'Conta do lote'} description="Detalhamento financeiro usando o lote clínico e a Conciliação oficial vinculada." size="lg">
      {loteSelecionado && <div className="space-y-4"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[['Convênio',loteSelecionado.convenios?.nome||'—'],['Unidade',loteSelecionado.unidades?.nome||'—'],['Competência',loteSelecionado.competencia],['Protocolo',loteSelecionado.protocolo||'—'],['Guias',loteSelecionado.quantidade_guias||0],['Status',loteSelecionado.status_financeiro]].map(([label,value])=><div key={label} className="rounded-xl border border-slate-200 bg-slate-50 p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p><p className="mt-1 text-sm font-bold text-slate-900">{value}</p></div>)}</div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><ClinicMetricCard label="Cobrado" value={money(loteSelecionado.valor_cobrado)} icon={CircleDollarSign} tone="violet" /><ClinicMetricCard label="Pago" value={money(loteSelecionado.valor_pago)} icon={WalletCards} tone="emerald" /><ClinicMetricCard label="Glosa" value={money(loteSelecionado.valor_glosa)} icon={FileWarning} tone="rose" /><ClinicMetricCard label="Recurso deferido" value={money(loteSelecionado.valor_recurso_deferido)} icon={RefreshCw} tone="sky" /><ClinicMetricCard label="Tributos" value={money(loteSelecionado.valor_tributos)} icon={CircleDollarSign} tone="amber" /><ClinicMetricCard label="Pagamento previsto" value={dateText(loteSelecionado.conciliacao?.data_pagamento)} icon={CalendarDays} tone="slate" /></div><p className="text-xs leading-5 text-slate-500">Relatório somente leitura: Conciliação, Glosas e Recursos continuam sendo as fontes oficiais.</p></div>}
    </ClinicModal>
  </ClinicPage>
}
