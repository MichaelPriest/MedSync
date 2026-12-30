import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Eye, RefreshCw, X } from 'lucide-react'
import { GlosaGuiaIcon as FileWarning, GuiaAutorizadaIcon as ShieldCheck } from '../../../components/layout/MedSyncTissIcons'
import {
  ClinicLoading,
  ClinicMetricCard,
  ClinicPage,
  ClinicPageHeader,
  ClinicSearch,
  ClinicStatusBadge,
  clinicFieldClass,
  clinicSecondaryButtonClass,
} from '../../../components/clinica/ClinicUI'
import { ClinicDrawer } from '../../../components/clinica/ClinicOverlay'
import ClinicDataTable from '../../../components/clinica/ClinicDataTable'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { montarCentralGlosas } from '../../../lib/operacao/centralGlosas'
import { carregarCentralGlosas } from '../../../services/centralGlosasService'
import { filtrarOrigemCentral, origemClinica } from '../../../lib/operacao/escopoCentralGlosas.js'
import { agruparCentralGlosasPorLote, filtrarLotesCentralGlosas, totaisCentralPorLote } from '../../../lib/operacao/lotesCentralGlosas.js'

const dinheiro = (value) => Number(value || 0).toLocaleString('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

const dinheiroOpcional = value => value == null || value === '' ? '—' : dinheiro(value)

function DetalhesLote({ lote, onClose }) {
  const c = lote.conciliacao
  const recursos = [...new Map(lote.itens.flatMap(i => i.recursos.map(r => [r.id, { ...r, glosa: i.glosa }]))).values()]
  const guia = g => g.numero_guia_prestador || g.numero_guia || g.numero_guia_operadora || '—'
  return <ClinicDrawer open onOpenChange={open => { if (!open) onClose() }} title={`Detalhes do lote ${c.numero_lote || '—'}`} description={`${c.convenios?.nome || '—'} · ${c.unidades?.nome || '—'} · Consulta somente leitura`} wide width="max-w-[1200px]" footer={<button type="button" onClick={onClose} className={clinicSecondaryButtonClass}><X className="h-4 w-4" aria-hidden="true" />Fechar</button>}>
    <div className="space-y-5">
      <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-3">
        {[
          ['Protocolo de faturamento', c.protocolo || '—'],
          ['Protocolos de recurso', lote.protocolos_recurso.join(', ') || '—'],
          ['Faturado', dinheiro(c.valor_cobrado)],
          ['Glosado', dinheiro(lote.valor_glosa)],
          ['Glosa aceita', dinheiroOpcional(lote.valor_glosa_aceito)],
          ['Recursado', dinheiro(lote.valor_solicitado)],
          ['Deferido', dinheiro(lote.valor_deferido)],
          ['Indeferido', dinheiro(lote.valor_indeferido)],
          ['Saldo administrativo', dinheiro(lote.saldo_glosa_administrativo)],
        ].map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-xs text-slate-500">{label}</dt><dd className="break-words font-semibold text-slate-900">{value}</dd></div>)}
      </dl>
      <section className="rounded-xl border border-slate-200 overflow-hidden">
        <h3 className="p-3 font-semibold">Glosas ({lote.quantidade_glosas})</h3>
        <ClinicDataTable data={lote.itens} getRowId={i => i.glosa.id} pageSize={10} minWidth="850px" columns={[
          { key:'guia', header:'Guia', cell:i=>guia(i.glosa) },
          { key:'codigo', header:'Código', cell:i=>i.glosa.codigo_glosa || '—' },
          { key:'descricao', header:'Motivo', cell:i=>i.glosa.descricao || '—' },
          { key:'status', header:'Status', cell:i=>i.glosa.status || '—' },
          { key:'valor_glosa', header:'Glosado', cell:i=>dinheiro(i.valor_glosa) },
          { key:'valor_solicitado', header:'Recursado', cell:i=>dinheiro(i.valor_solicitado) },
          { key:'valor_deferido', header:'Deferido', cell:i=>dinheiro(i.valor_deferido) },
        ]}/>
      </section>
      <section className="rounded-xl border border-slate-200 overflow-hidden">
        <h3 className="p-3 font-semibold">Recursos ({lote.quantidade_recursos})</h3>
        <ClinicDataTable data={recursos} getRowId={r=>r.id} pageSize={10} minWidth="850px" emptyTitle="Nenhum recurso neste lote" columns={[
          { key:'guia', header:'Guia', cell:r=>guia(r.glosa) },
          { key:'numero_protocolo', header:'Protocolo de recurso', cell:r=>r.numero_protocolo || '—' },
          { key:'status', header:'Status', cell:r=>r.status || '—' },
          { key:'valor_solicitado', header:'Solicitado', cell:r=>dinheiro(r.valor_solicitado) },
          { key:'valor_deferido', header:'Deferido', cell:r=>dinheiro(r.valor_deferido) },
          { key:'valor_indeferido', header:'Indeferido', cell:r=>dinheiro(r.valor_indeferido) },
        ]}/>
      </section>
    </div>
  </ClinicDrawer>
}

const ROTULOS = {
  glosa_sem_recurso: 'Sem recurso',
  recurso_em_andamento: 'Recurso em andamento',
  parcialmente_deferido: 'Parcialmente deferido',
  deferido: 'Deferido',
  indeferido: 'Indeferido',
  recurso_concluido: 'Recurso concluído',
  misto: 'Situações mistas',
}

const toneFor = (etapa) => {
  if (etapa === 'glosa_sem_recurso') return 'rose'
  if (etapa === 'recurso_em_andamento') return 'amber'
  if (['deferido', 'recurso_concluido'].includes(etapa)) return 'emerald'
  if (['indeferido', 'parcialmente_deferido'].includes(etapa)) return 'violet'
  return 'slate'
}

export default function GlosasRecursosClinica() {
  const { tenantAtual, unidadeAtual, unidades } = useTenant()
  const unidadesKey = (unidades || []).map(u => u.id).sort().join(',')
  const [dados, setDados] = useState({
    conciliacoes: [],
    glosas: [],
    recursos: [],
  })
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState('todos')
  const [origem, setOrigem] = useState('todos')
  const [competencia, setCompetencia] = useState('')
  const [convenio, setConvenio] = useState('')

  const [detalheId, setDetalheId] = useState(null)
  const requestRef = useRef(0)
  const scope = (tenantAtual?.id || '') + ':' + (unidadeAtual?.id || '') + ':' + unidadesKey
  const [loadedScope, setLoadedScope] = useState('')
  const [loadError, setLoadError] = useState('')

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    const request = ++requestRef.current
    setLoading(true)
    setDetalheId(null)
    setLoadError('')
    setLoadedScope('')
    try {
      const resultado = await carregarCentralGlosas({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null, unidades: unidadesKey.split(',').filter(Boolean), conferirUnidade: true, ativo: () => request === requestRef.current })
      if (request !== requestRef.current) return
      setDados(resultado)
    } catch (error) {
      if (request !== requestRef.current) return
      const message = error.message || 'Falha ao carregar glosas da Clínica.'
      setLoadError(message)
      notify.error(message)
    } finally {
      if (request === requestRef.current) {
        setLoadedScope(scope)
        setLoading(false)
      }
    }
  }, [tenantAtual?.id, unidadeAtual?.id, unidadesKey, scope])

  useEffect(() => {
    void carregar()
    return () => { requestRef.current++ }
  }, [carregar])

  const itens = useMemo(
    () => montarCentralGlosas({
      glosas: dados.glosas,
      recursos: dados.recursos,
      conciliacoes: dados.conciliacoes,
    }),
    [dados],
  )

  const itensOrigem = useMemo(() => filtrarOrigemCentral(itens, origem), [itens, origem])
  const convenios = useMemo(() => [...new Set(itensOrigem.map(i => i.conciliacao?.convenios?.nome).filter(Boolean))].sort(), [itensOrigem])

  const lotes = useMemo(() => agruparCentralGlosasPorLote(itensOrigem), [itensOrigem])
  const filtrados = useMemo(() => filtrarLotesCentralGlosas(lotes, { busca, filtro, competencia, convenio }), [lotes, busca, filtro, competencia, convenio])
  const totais = useMemo(() => totaisCentralPorLote(filtrados), [filtrados])

  const loteDetalhe = filtrados.find(lote => lote.id === detalheId)

  if (loading || loadedScope !== scope) {
    return <ClinicPage><ClinicLoading label="Carregando dados financeiros..." /></ClinicPage>
  }
  if (loadError) {
    return <ClinicPage>
      <section role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
        <p className="font-semibold">Dados financeiros indisponíveis</p>
        <p className="mt-1">{loadError} Os totais não foram calculados para evitar exibir valores incompletos.</p>
        <button type="button" onClick={() => void carregar()} className={clinicSecondaryButtonClass + ' mt-3'}>Tentar novamente</button>
      </section>
    </ClinicPage>
  }

  return (
    <ClinicPage>
      <ClinicPageHeader
        title="Glosas e Recursos"
        description="Glosas e recursos consolidados por lote da Conciliação, nas unidades autorizadas. Deferimento não comprova pagamento."
        meta={<ClinicStatusBadge tone="sky">{unidadeAtual?.nome || 'Todas as unidades'}</ClinicStatusBadge>}
        icon={FileWarning}
        eyebrow="Clínica › Pós-faturamento"
        actions={
          <button type="button" onClick={() => void carregar()} className={clinicSecondaryButtonClass}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Atualizar
          </button>
        }
      />

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-6">
        <ClinicMetricCard label="Total glosado" value={dinheiro(totais.total_glosado)} hint={totais.quantidade_lotes + " lote(s) nos filtros"} icon={AlertTriangle} tone="rose" />
        <ClinicMetricCard label="Total recursado" value={dinheiro(totais.total_recursado)} hint="valor contestado" icon={ShieldCheck} tone="sky" />
        <ClinicMetricCard label="Deferido" value={dinheiro(totais.total_deferido)} hint="resultado administrativo" icon={CheckCircle2} tone="emerald" />
        <ClinicMetricCard label="Lotes em recurso" value={totais.em_recurso} hint="com pelo menos um recurso aberto" icon={ShieldCheck} tone="sky" />
        <ClinicMetricCard label="Saldo administrativo" value={dinheiro(totais.saldo_glosa_administrativo)} hint="não representa caixa" icon={AlertTriangle} tone="rose" />
        <ClinicMetricCard label="Lotes com glosas sem recurso" value={totais.sem_recurso} hint="com pelo menos uma glosa sem recurso" icon={FileWarning} tone="amber" />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <ClinicSearch
            value={busca}
            onChange={(event) => setBusca(event.target.value)}
            placeholder="Buscar guia, convênio, lote, protocolo ou código de glosa..."
          />
          <select aria-label="Origem" value={origem} onChange={e => { setOrigem(e.target.value); setConvenio('') }} className={clinicFieldClass}><option value="todos">Todas as conciliações</option><option value="clinica">Originadas na Clínica</option><option value="demais">Demais conciliações</option></select>
          <input aria-label="Competência" type="month" value={competencia} onChange={e => setCompetencia(e.target.value)} className={clinicFieldClass} />
          <select aria-label="Convênio" value={convenio} onChange={e => setConvenio(e.target.value)} className={clinicFieldClass}><option value="">Todos os convênios</option>{convenios.map(nome => <option key={nome} value={nome}>{nome}</option>)}</select>
          <select aria-label="Situação" value={filtro} onChange={(event) => setFiltro(event.target.value)} className={clinicFieldClass}>
            <option value="todos">Todas as situações</option>
            {Object.entries(ROTULOS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="px-4 py-3 text-xs font-medium text-slate-600">{totais.quantidade_lotes} lote(s) encontrados. Os filtros de guia, glosa e situação mostram o lote completo, preservando seus totais.</div>
        <ClinicDataTable
          data={filtrados}
          loading={loading}
          loadingLabel="Carregando glosas e recursos..."
          emptyTitle="Nenhum lote encontrado"
          emptyDescription="As glosas e recursos da Conciliação aparecem nas unidades autorizadas. Confira os filtros."
          emptyIcon={CheckCircle2}
          minWidth="1850px"
          getRowId={item => item.id}
          pageSize={15}
          initialSort={{ key:'valor_glosa', direction:'desc' }}
          columns={[
            { key:'convenio', header:'Convênio', sortValue:(item)=>item.conciliacao?.convenios?.nome || '', className:'text-xs font-semibold text-slate-900', cell:(item)=>item.conciliacao?.convenios?.nome || 'Convênio' },
            { key:'lote', header:'Lote', sortValue:item=>item.conciliacao?.numero_lote || '', cell:item=>item.conciliacao?.numero_lote || '—' },
            { key:'protocolo_faturamento', header:'Protocolo de faturamento', sortValue:item=>item.conciliacao?.protocolo || '', cell:item=>item.conciliacao?.protocolo || '—' },
            { key:'protocolos_recurso', header:'Protocolo(s) de recurso', sortValue:item=>item.protocolos_recurso.join(', '), cell:item=><div className="space-y-1">{item.protocolos_recurso.length ? item.protocolos_recurso.map(p=><p key={p}>{p}</p>) : '—'}</div> },
            { key:'unidade', header:'Unidade', sortValue:item=>item.conciliacao?.unidades?.nome || '', cell:item=>item.conciliacao?.unidades?.nome || '—' },
            { key:'origem', header:'Origem', sortValue:item=>origemClinica(item)?'Clínica':'Conciliação', cell:item=><ClinicStatusBadge tone={origemClinica(item)?'sky':'slate'}>{origemClinica(item)?'Clínica':'Conciliação'}</ClinicStatusBadge> },
            { key:'competencia', header:'Competência', sortValue:item=>item.conciliacao?.data_competencia || '', cell:item=>{const valor=String(item.conciliacao?.data_competencia || '').slice(0,7);return valor ? valor.split('-').reverse().join('/') : '—'} },
            { key:'valor_cobrado', header:'Faturado', sortValue:item=>Number(item.conciliacao?.valor_cobrado || 0), className:'text-xs font-semibold text-slate-700', cell:item=>dinheiro(item.conciliacao?.valor_cobrado) },
            { key:'quantidade_glosas', header:'Glosas', className:'text-xs font-semibold text-slate-700', cell:item=>item.quantidade_glosas },
            { key:'quantidade_recursos', header:'Recursos', className:'text-xs font-semibold text-slate-700', cell:item=>item.quantidade_recursos },
            { key:'valor_glosa', header:'Glosado', className:'text-xs font-bold text-rose-700', cell:(item)=>dinheiro(item.valor_glosa) },
            { key:'valor_glosa_aceito', header:'Glosa aceita', sortValue:item=>Number(item.valor_glosa_aceito ?? -1), className:'text-xs font-semibold text-slate-700', cell:item=>dinheiroOpcional(item.valor_glosa_aceito) },
            { key:'valor_solicitado', header:'Recursado', className:'text-xs font-semibold text-blue-700', cell:(item)=>dinheiro(item.valor_solicitado) },
            { key:'valor_deferido', header:'Deferido', className:'text-xs font-semibold text-emerald-700', cell:(item)=>dinheiro(item.valor_deferido) },
            { key:'valor_indeferido', header:'Indeferido', className:'text-xs font-semibold text-rose-700', cell:item=>dinheiro(item.valor_indeferido) },
            { key:'saldo_glosa_administrativo', header:'Saldo', className:'text-xs font-semibold text-amber-700', cell:(item)=>dinheiro(item.saldo_glosa_administrativo) },
            { key:'etapa', header:'Situação', cell:(item)=><ClinicStatusBadge tone={toneFor(item.etapa)}>{ROTULOS[item.etapa] || item.etapa}</ClinicStatusBadge> },
            { key:'acoes', header:'Ações', sortable:false, cell:(item)=>{const id=item.conciliacao?.id; return id ? <div className="flex gap-1.5"><button type="button" onClick={()=>setDetalheId(item.id)} className="inline-flex items-center gap-1 rounded-lg border border-blue-200 px-2.5 py-1.5 text-[10px] font-semibold text-blue-700"><Eye className="h-3.5 w-3.5" aria-hidden="true" />Detalhes</button><Link to={`/clinica/conciliacao/${id}/glosas`} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] font-semibold text-slate-700"><FileWarning className="h-3.5 w-3.5" aria-hidden="true" />Glosas</Link><Link to={`/clinica/conciliacao/${id}/recursos`} className="inline-flex items-center gap-1 rounded-lg bg-[#0757f2] px-2.5 py-1.5 text-[10px] font-semibold text-white"><ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />Recurso</Link></div> : '—'} },
          ]}
        />
      </section>
      {loteDetalhe && <DetalhesLote lote={loteDetalhe} onClose={()=>setDetalheId(null)} />}
    </ClinicPage>
  )
}


