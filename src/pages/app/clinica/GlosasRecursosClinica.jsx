import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react'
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

  const requestRef = useRef(0)
  const scope = (tenantAtual?.id || '') + ':' + (unidadeAtual?.id || '') + ':' + unidadesKey
  const [loadedScope, setLoadedScope] = useState('')
  const [loadError, setLoadError] = useState('')

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    const request = ++requestRef.current
    setLoading(true)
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
          minWidth="1350px"
          getRowId={item => item.id}
          pageSize={15}
          initialSort={{ key:'valor_glosa', direction:'desc' }}
          columns={[
            { key:'convenio', header:'Convênio', sortValue:(item)=>item.conciliacao?.convenios?.nome || '', className:'text-xs font-semibold text-slate-900', cell:(item)=>item.conciliacao?.convenios?.nome || 'Convênio' },
            { key:'lote', header:'Lote / protocolo', sortValue:item=>item.conciliacao?.numero_lote || '', cell:item=><div><p className="font-semibold">{item.conciliacao?.numero_lote || '—'}</p><p className="text-xs text-slate-500">{item.conciliacao?.protocolo || '—'}</p></div> },
            { key:'unidade', header:'Unidade', sortValue:item=>item.conciliacao?.unidades?.nome || '', cell:item=>item.conciliacao?.unidades?.nome || '—' },
            { key:'origem', header:'Origem', sortValue:item=>origemClinica(item)?'Clínica':'Conciliação', cell:item=><ClinicStatusBadge tone={origemClinica(item)?'sky':'slate'}>{origemClinica(item)?'Clínica':'Conciliação'}</ClinicStatusBadge> },
            { key:'competencia', header:'Competência', sortValue:item=>item.conciliacao?.data_competencia || '', cell:item=>{const valor=String(item.conciliacao?.data_competencia || '').slice(0,7);return valor ? valor.split('-').reverse().join('/') : '—'} },
            { key:'valor_cobrado', header:'Faturado', sortValue:item=>Number(item.conciliacao?.valor_cobrado || 0), className:'text-xs font-semibold text-slate-700', cell:item=>dinheiro(item.conciliacao?.valor_cobrado) },
            { key:'quantidade_glosas', header:'Glosas', className:'text-xs font-semibold text-slate-700', cell:item=>item.quantidade_glosas },
            { key:'quantidade_recursos', header:'Recursos', className:'text-xs font-semibold text-slate-700', cell:item=>item.quantidade_recursos },
            { key:'valor_glosa', header:'Glosado', className:'text-xs font-bold text-rose-700', cell:(item)=>dinheiro(item.valor_glosa) },
            { key:'valor_solicitado', header:'Recursado', className:'text-xs font-semibold text-blue-700', cell:(item)=>dinheiro(item.valor_solicitado) },
            { key:'valor_deferido', header:'Deferido', className:'text-xs font-semibold text-emerald-700', cell:(item)=>dinheiro(item.valor_deferido) },
            { key:'valor_indeferido', header:'Indeferido', className:'text-xs font-semibold text-rose-700', cell:item=>dinheiro(item.valor_indeferido) },
            { key:'saldo_glosa_administrativo', header:'Saldo', className:'text-xs font-semibold text-amber-700', cell:(item)=>dinheiro(item.saldo_glosa_administrativo) },
            { key:'etapa', header:'Situação', cell:(item)=><ClinicStatusBadge tone={toneFor(item.etapa)}>{ROTULOS[item.etapa] || item.etapa}</ClinicStatusBadge> },
            { key:'acoes', header:'Ações', sortable:false, cell:(item)=>{const id=item.conciliacao?.id; return id ? <div className="flex gap-1.5"><Link to={`/clinica/conciliacao/${id}/glosas`} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] font-semibold text-slate-700">Glosas</Link><Link to={`/clinica/conciliacao/${id}/recursos`} className="rounded-lg bg-[#0757f2] px-2.5 py-1.5 text-[10px] font-semibold text-white">Recurso</Link></div> : '—'} },
          ]}
        />
      </section>
    </ClinicPage>
  )
}


