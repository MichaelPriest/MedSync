import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  BarChart3,
  CalendarDays,
  CircleDollarSign,
  Download,
  FileText,
  Layers3,
  Search,
  Stethoscope,
  WalletCards,
} from 'lucide-react'
import {
  ClinicMetricCard,
  ClinicPage,
  ClinicPageHeader,
  ClinicSearchableSelect,
  ClinicStatusBadge,
  clinicFieldClass,
  clinicSecondaryButtonClass,
} from '../../../components/clinica/ClinicUI'
import ClinicDataTable from '../../../components/clinica/ClinicDataTable'
import { ClinicModal, ClinicTabs } from '../../../components/clinica/ClinicOverlay'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import {
  carregarRelatoriosClinica,
  opcoesConveniosRelatorios,
} from '../../../services/clinicaRelatoriosService'

const money = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const date = (value) => value ? new Date(value).toLocaleDateString('pt-BR') : '—'
const dateTime = (value) => value ? new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—'
const startOfMonth = () => {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10)
}
const today = () => new Date().toISOString().slice(0, 10)
const nextDayIso = (value) => {
  if (!value) return null
  const d = new Date(value + 'T00:00:00')
  d.setDate(d.getDate() + 1)
  return d.toISOString()
}
const csvCell = (value) => '"' + String(value ?? '').replaceAll('"', '""') + '"'

const statusTone = (status) => {
  const value = String(status || '').toLowerCase()
  if (['pago','conciliada','processado','atendido','confirmado'].includes(value)) return 'emerald'
  if (['cancelado','com_glosa','conciliada_com_glosa'].includes(value)) return 'rose'
  if (['protocolado','enviado','presente'].includes(value)) return 'sky'
  return 'amber'
}

export default function RelatoriosClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [tab, setTab] = useState('lotes')
  const [dados, setDados] = useState({ contasLotes: [], agenda: [], atendimentos: [] })
  const [loading, setLoading] = useState(true)
  const [inicio, setInicio] = useState(startOfMonth)
  const [fim, setFim] = useState(today)
  const [convenioId, setConvenioId] = useState('')
  const [status, setStatus] = useState('')
  const [busca, setBusca] = useState('')
  const [loteDetalhe, setLoteDetalhe] = useState(null)

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      setDados(await carregarRelatoriosClinica({
        tenantId: tenantAtual.id,
        unidadeId: unidadeAtual?.id || null,
        inicio: inicio ? new Date(inicio + 'T00:00:00').toISOString() : null,
        fim: fim ? nextDayIso(fim) : null,
      }))
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar relatórios da Clínica.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id, inicio, fim])

  useEffect(() => { void carregar() }, [carregar])

  const convenios = useMemo(() => opcoesConveniosRelatorios(dados), [dados])
  const normalizedSearch = busca.trim().toLocaleLowerCase('pt-BR')

  const contasLotes = useMemo(() => dados.contasLotes.filter((item) => {
    if (convenioId && String(item.convenio_id) !== convenioId) return false
    if (status && String(item.status_financeiro || '') !== status) return false
    if (!normalizedSearch) return true
    return [
      item.numero_lote,
      item.protocolo,
      item.convenios?.nome,
      item.unidades?.nome,
      item.competencia,
    ].filter(Boolean).join(' ').toLocaleLowerCase('pt-BR').includes(normalizedSearch)
  }), [dados.contasLotes, convenioId, status, normalizedSearch])

  const agenda = useMemo(() => dados.agenda.filter((item) => {
    if (convenioId && String(item.convenio_id || '') !== convenioId) return false
    if (status && String(item.status || '') !== status) return false
    if (!normalizedSearch) return true
    return [item.clinica_pacientes?.nome,item.clinica_profissionais?.nome,item.convenios?.nome,item.tipo,item.status]
      .filter(Boolean).join(' ').toLocaleLowerCase('pt-BR').includes(normalizedSearch)
  }), [dados.agenda, convenioId, status, normalizedSearch])

  const atendimentos = useMemo(() => dados.atendimentos.filter((item) => {
    if (convenioId && String(item.convenio_id || '') !== convenioId) return false
    if (status && String(item.status || '') !== status) return false
    if (!normalizedSearch) return true
    return [item.codigo_atendimento,item.clinica_pacientes?.nome,item.clinica_profissionais?.nome,item.convenios?.nome,item.tipo_cobranca,item.status]
      .filter(Boolean).join(' ').toLocaleLowerCase('pt-BR').includes(normalizedSearch)
  }), [dados.atendimentos, convenioId, status, normalizedSearch])

  const resumoLotes = useMemo(() => contasLotes.reduce((acc, item) => ({
    apresentado: acc.apresentado + Number(item.valor_apresentado || 0),
    pago: acc.pago + Number(item.valor_pago || 0),
    glosa: acc.glosa + Number(item.valor_glosa || 0),
    recurso: acc.recurso + Number(item.valor_recurso || 0),
    tributos: acc.tributos + Number(item.valor_tributos || 0),
    saldo: acc.saldo + Number(item.saldo || 0),
  }), { apresentado:0,pago:0,glosa:0,recurso:0,tributos:0,saldo:0 }), [contasLotes])

  const exportarCsv = () => {
    let rows=[]
    if (tab === 'lotes') {
      rows = [
        ['Lote','Convênio','Competência','Guias','Apresentado','Pago','Glosa','Recurso deferido','Tributos','Saldo','Status','Protocolo'],
        ...contasLotes.map((item) => [
          item.numero_lote,item.convenios?.nome,item.competencia,item.quantidade_guias,item.valor_apresentado,item.valor_pago,
          item.valor_glosa,item.valor_recurso,item.valor_tributos,item.saldo,item.status_financeiro,item.protocolo,
        ]),
      ]
    } else if (tab === 'agenda') {
      rows = [
        ['Data/Hora','Paciente','Profissional','Tipo','Status','Encaixe','Convênio','Unidade'],
        ...agenda.map((item) => [dateTime(item.inicio),item.clinica_pacientes?.nome,item.clinica_profissionais?.nome,item.tipo,item.status,item.encaixe?'Sim':'Não',item.convenios?.nome,item.unidades?.nome]),
      ]
    } else {
      rows = [
        ['Atendimento','Entrada','Paciente','Profissional','Tipo cobrança','Status','Convênio','Unidade'],
        ...atendimentos.map((item) => [item.codigo_atendimento,dateTime(item.data_entrada),item.clinica_pacientes?.nome,item.clinica_profissionais?.nome,item.tipo_cobranca,item.status,item.convenios?.nome,item.unidades?.nome]),
      ]
    }
    const csv='\uFEFF'+rows.map((row)=>row.map(csvCell).join(';')).join('\n')
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}))
    const link=document.createElement('a')
    link.href=url
    link.download=`relatorio-clinica-${tab}-${inicio}-${fim}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const dataAtual = tab === 'lotes' ? contasLotes : tab === 'agenda' ? agenda : atendimentos

  return (
    <ClinicPage>
      <ClinicPageHeader
        title="Relatórios da Clínica"
        description="Acompanhe agenda, produção assistencial e contas dos lotes TISS usando as mesmas tabelas oficiais da Clínica e da Conciliação."
        icon={BarChart3}
        eyebrow="Clínica › Relatórios"
        meta={<ClinicStatusBadge tone="sky">{unidadeAtual?.nome || 'Todas as unidades'}</ClinicStatusBadge>}
        actions={
          <button type="button" onClick={exportarCsv} disabled={!dataAtual.length} className={clinicSecondaryButtonClass}>
            <Download className="h-4 w-4" />Exportar CSV
          </button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
        <ClinicMetricCard label="Apresentado" value={money(resumoLotes.apresentado)} hint="valor das contas/lotes" icon={CircleDollarSign} tone="sky" />
        <ClinicMetricCard label="Pago" value={money(resumoLotes.pago)} hint="retorno da Conciliação" icon={WalletCards} tone="emerald" />
        <ClinicMetricCard label="Glosa" value={money(resumoLotes.glosa)} hint="valor glosado" icon={FileText} tone="rose" />
        <ClinicMetricCard label="Recurso deferido" value={money(resumoLotes.recurso)} hint="recuperado em recurso" icon={CircleDollarSign} tone="violet" />
        <ClinicMetricCard label="Tributos" value={money(resumoLotes.tributos)} hint="tributos da conciliação" icon={FileText} tone="amber" />
        <ClinicMetricCard label="Saldo" value={money(resumoLotes.saldo)} hint="apresentado menos pago" icon={Layers3} tone={resumoLotes.saldo > 0 ? 'amber' : 'emerald'} />
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
          <label>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Início</span>
            <input type="date" value={inicio} onChange={(e)=>setInicio(e.target.value)} className={clinicFieldClass+' mt-1'} />
          </label>
          <label>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Fim</span>
            <input type="date" value={fim} onChange={(e)=>setFim(e.target.value)} className={clinicFieldClass+' mt-1'} />
          </label>
          <label>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Convênio</span>
            <ClinicSearchableSelect value={convenioId} onChange={(e)=>setConvenioId(e.target.value)} className="mt-1">
              <option value="">Todos os convênios</option>
              {convenios.map((item)=><option key={item.id} value={item.id}>{item.nome}</option>)}
            </ClinicSearchableSelect>
          </label>
          <label>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Status</span>
            <ClinicSearchableSelect value={status} onChange={(e)=>setStatus(e.target.value)} className="mt-1">
              <option value="">Todos os status</option>
              {[...new Set(dataAtual.map((item)=>item.status_financeiro || item.status).filter(Boolean))].sort().map((item)=><option key={item} value={item}>{item}</option>)}
            </ClinicSearchableSelect>
          </label>
          <label className="relative md:col-span-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Busca</span>
            <Search className="pointer-events-none absolute bottom-3 left-3 h-4 w-4 text-slate-400" />
            <input value={busca} onChange={(e)=>setBusca(e.target.value)} placeholder="Lote, protocolo, paciente, profissional..." className={clinicFieldClass+' mt-1 pl-9'} />
          </label>
        </div>
      </section>

      <ClinicTabs
        value={tab}
        onChange={(value)=>{setTab(value);setStatus('')}}
        items={[
          { value:'lotes', label:'Contas dos lotes', icon:Layers3, count:contasLotes.length },
          { value:'agenda', label:'Agenda', icon:CalendarDays, count:agenda.length },
          { value:'atendimentos', label:'Atendimentos', icon:Stethoscope, count:atendimentos.length },
        ]}
      />

      {tab === 'lotes' && (
        <ClinicDataTable
          data={contasLotes}
          loading={loading}
          loadingLabel="Carregando contas dos lotes..."
          emptyTitle="Nenhum lote no período"
          emptyDescription="Ajuste o período ou os filtros."
          emptyIcon={Layers3}
          pageSize={20}
          minWidth="1320px"
          initialSort={{ key:'created_at', direction:'desc' }}
          onRowClick={setLoteDetalhe}
          rowClassName="cursor-pointer"
          columns={[
            { key:'numero_lote', header:'Lote', className:'font-bold text-slate-900' },
            { key:'convenio', header:'Convênio', sortValue:(item)=>item.convenios?.nome || '', cell:(item)=>item.convenios?.nome || '—' },
            { key:'competencia', header:'Competência' },
            { key:'quantidade_guias', header:'Guias' },
            { key:'valor_apresentado', header:'Apresentado', cell:(item)=>money(item.valor_apresentado) },
            { key:'valor_pago', header:'Pago', cell:(item)=><span className="font-semibold text-emerald-700">{money(item.valor_pago)}</span> },
            { key:'valor_glosa', header:'Glosa', cell:(item)=><span className="font-semibold text-rose-700">{money(item.valor_glosa)}</span> },
            { key:'valor_recurso', header:'Recurso', cell:(item)=>money(item.valor_recurso) },
            { key:'valor_tributos', header:'Tributos', cell:(item)=>money(item.valor_tributos) },
            { key:'saldo', header:'Saldo', cell:(item)=><span className="font-bold text-amber-700">{money(item.saldo)}</span> },
            { key:'status_financeiro', header:'Status', cell:(item)=><ClinicStatusBadge tone={statusTone(item.status_financeiro)}>{item.status_financeiro}</ClinicStatusBadge> },
            { key:'protocolo', header:'Protocolo', cell:(item)=>item.protocolo || item.conciliacao?.protocolo || '—' },
          ]}
        />
      )}

      {tab === 'agenda' && (
        <ClinicDataTable
          data={agenda}
          loading={loading}
          emptyTitle="Nenhum agendamento no período"
          emptyIcon={CalendarDays}
          pageSize={20}
          minWidth="1050px"
          initialSort={{ key:'inicio', direction:'desc' }}
          columns={[
            { key:'inicio', header:'Data/Hora', cell:(item)=>dateTime(item.inicio) },
            { key:'paciente', header:'Paciente', sortValue:(item)=>item.clinica_pacientes?.nome || '', cell:(item)=>item.clinica_pacientes?.nome || '—' },
            { key:'profissional', header:'Profissional', sortValue:(item)=>item.clinica_profissionais?.nome || '', cell:(item)=>item.clinica_profissionais?.nome || '—' },
            { key:'tipo', header:'Tipo' },
            { key:'encaixe', header:'Encaixe', cell:(item)=>item.encaixe ? <ClinicStatusBadge tone="amber">Encaixe</ClinicStatusBadge> : 'Normal' },
            { key:'status', header:'Status', cell:(item)=><ClinicStatusBadge tone={statusTone(item.status)}>{item.status}</ClinicStatusBadge> },
            { key:'convenio', header:'Convênio', cell:(item)=>item.convenios?.nome || 'Particular' },
            { key:'unidade', header:'Unidade', cell:(item)=>item.unidades?.nome || '—' },
          ]}
        />
      )}

      {tab === 'atendimentos' && (
        <ClinicDataTable
          data={atendimentos}
          loading={loading}
          emptyTitle="Nenhum atendimento no período"
          emptyIcon={Stethoscope}
          pageSize={20}
          minWidth="1050px"
          initialSort={{ key:'data_entrada', direction:'desc' }}
          columns={[
            { key:'codigo_atendimento', header:'Atendimento', className:'font-bold text-slate-900' },
            { key:'data_entrada', header:'Entrada', cell:(item)=>dateTime(item.data_entrada) },
            { key:'paciente', header:'Paciente', cell:(item)=>item.clinica_pacientes?.nome || '—' },
            { key:'profissional', header:'Profissional', cell:(item)=>item.clinica_profissionais?.nome || '—' },
            { key:'tipo_cobranca', header:'Tipo cobrança' },
            { key:'tipo_guia_tiss', header:'Guia TISS' },
            { key:'status', header:'Status', cell:(item)=><ClinicStatusBadge tone={statusTone(item.status)}>{item.status}</ClinicStatusBadge> },
            { key:'convenio', header:'Convênio', cell:(item)=>item.convenios?.nome || '—' },
          ]}
        />
      )}

      <ClinicModal
        open={Boolean(loteDetalhe)}
        onOpenChange={(open)=>!open&&setLoteDetalhe(null)}
        title={loteDetalhe ? `Conta do lote ${loteDetalhe.numero_lote}` : 'Conta do lote'}
        description={loteDetalhe ? `${loteDetalhe.convenios?.nome || 'Convênio'} · competência ${loteDetalhe.competencia}` : ''}
        size="xl"
      >
        {loteDetalhe && (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ['Apresentado',money(loteDetalhe.valor_apresentado)],
                ['Pago',money(loteDetalhe.valor_pago)],
                ['Glosa',money(loteDetalhe.valor_glosa)],
                ['Recurso deferido',money(loteDetalhe.valor_recurso)],
                ['Tributos',money(loteDetalhe.valor_tributos)],
                ['Líquido recebido',money(loteDetalhe.valor_liquido_recebido)],
                ['Saldo',money(loteDetalhe.saldo)],
                ['Pagamento',date(loteDetalhe.data_pagamento)],
              ].map(([label,value])=>(
                <div key={label} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
                  <p className="mt-1 text-sm font-extrabold text-slate-900">{value}</p>
                </div>
              ))}
            </div>
            <div>
              <h3 className="mb-2 text-sm font-extrabold text-slate-900">Guias da conta</h3>
              <ClinicDataTable
                data={loteDetalhe.guias || []}
                hidePagination
                compact
                minWidth="820px"
                emptyTitle="Nenhuma guia vinculada"
                emptyIcon={FileText}
                columns={[
                  { key:'guia', header:'Guia', cell:(item)=>item.clinica_guias_tiss?.numero_guia_prestador || item.guia_id },
                  { key:'paciente', header:'Paciente', cell:(item)=>item.clinica_guias_tiss?.clinica_pacientes?.nome || '—' },
                  { key:'tipo_guia', header:'Tipo' },
                  { key:'versao_tiss', header:'TISS' },
                  { key:'valor_guia', header:'Valor', cell:(item)=>money(item.valor_guia) },
                  { key:'status', header:'Status', cell:(item)=>item.clinica_guias_tiss?.status || '—' },
                  { key:'protocolo', header:'Protocolo', cell:(item)=>item.clinica_guias_tiss?.protocolo || '—' },
                ]}
              />
            </div>
          </div>
        )}
      </ClinicModal>
    </ClinicPage>
  )
}
