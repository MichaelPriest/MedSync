import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, Archive, CheckCircle2, Database, HardDrive, RefreshCw, ServerCog, ShieldCheck } from 'lucide-react'
import toast from 'react-hot-toast'
import { maintenanceCenterService } from '../../services/maintenanceCenterService'
import { maintenanceBatchTotals, maintenanceBytes, maintenanceLevel } from '../../services/maintenanceCenterMetrics'

const number = value => Number(value || 0).toLocaleString('pt-BR')
const dateTime = value => value ? new Date(value).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '—'
const batchState = {
  complete: ['Concluído', 'bg-emerald-100 text-emerald-700'],
  queued: ['Na fila', 'bg-gray-100 text-gray-600'],
  copying: ['Copiando', 'bg-blue-100 text-blue-700'],
  moving: ['Movimentando', 'bg-blue-100 text-blue-700'],
  blocked: ['Interrompido', 'bg-red-100 text-red-700'],
}
const failureLabel = {
  move_not_complete: 'Movimentação não concluída',
  http_failed: 'Falha de comunicação',
  response_timeout: 'Tempo limite da resposta',
  copy_manifest_mismatch: 'Manifesto divergente',
  copy_index_mismatch: 'Índice de arquivo divergente',
  move_integrity_mismatch: 'Verificação de integridade pendente',
  pending_archive_cleanup: 'Finalização pendente',
  pending_or_indexed: 'Arquivo pendente ou já indexado',
  deadline: 'Janela de manutenção encerrada',
  tick_failed: 'Manutenção interrompida por segurança',
  project_unverified: 'Projeto não confirmado',
}
const signal = {
  red: ['bg-red-100 text-red-700', 'bg-red-500'],
  amber: ['bg-amber-100 text-amber-700', 'bg-amber-500'],
  green: ['bg-emerald-100 text-emerald-700', 'bg-emerald-500'],
  neutral: ['bg-gray-100 text-gray-600', 'bg-gray-400'],
}
function Metric({ icon: Icon, label, value, detail }) {
  return <article className="rounded-2xl border bg-white p-5 shadow-sm">
    <div className="mb-3 flex items-center justify-between gap-2 text-sm text-gray-500"><span>{label}</span><Icon className="h-5 w-5 text-blue-600" /></div>
    <p className="text-2xl font-bold text-gray-900">{value}</p>
    <p className="mt-1 text-xs text-gray-500">{detail}</p>
  </article>
}

export default function ManutencaoSaaS() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [action, setAction] = useState(false)
  const [confirmation, setConfirmation] = useState(null)
  const inFlight = useRef(false)
  const load = useCallback(async (showLoading = false) => {
    if (inFlight.current) return
    inFlight.current = true
    if (showLoading) setLoading(true)
    try {
      const next = await maintenanceCenterService.overview()
      setData(next)
      setError(false)
    } catch {
      setError(true)
    } finally {
      setLoading(false)
      inFlight.current = false
    }
  }, [])
  useEffect(() => { void load(true) }, [load])
  useEffect(() => {
    if (!data?.maintenance_active) return undefined
    const id = window.setInterval(() => { if (!document.hidden) void load() }, 60000)
    return () => window.clearInterval(id)
  }, [data?.maintenance_active, load])

  async function retry(batch, confirmed = false) {
    if (!data?.run_id || !batch.retry_allowed || action) return
    if (!confirmed) { setConfirmation({ type: 'retry', ordinal: batch.ordinal }); return }
    setConfirmation(null)
    setAction(true)
    try {
      const result = await maintenanceCenterService.retry(data.run_id, batch.ordinal)
      if (result.state === 'scheduled') toast.success('Nova tentativa agendada.')
      else toast.error('O lote não está mais elegível para nova tentativa.')
    } catch { toast.error('Não foi possível solicitar a nova tentativa.') }
    finally { setAction(false); await load() }
  }
  async function toggleAutomatic(confirmed = false) {
    if (!data || action) return
    const enabled = !data.automatic_archive
    if (enabled && !confirmed) { setConfirmation({ type: 'enable' }); return }
    setConfirmation(null)
    setAction(true)
    try {
      await maintenanceCenterService.setAutomatic(enabled)
      toast.success(enabled ? 'Arquivamento diário habilitado.' : 'Novas janelas automáticas desabilitadas.')
    } catch { toast.error('Não foi possível alterar a configuração.') }
    finally { setAction(false); await load() }
  }

  if (loading && !data) return <div className="p-8 text-sm text-gray-500" role="status">Carregando manutenção da plataforma...</div>
  if (!data) return <div className="p-8"><div className="rounded-2xl border bg-white p-6"><h1 className="text-xl font-semibold">Manutenção</h1><p className="mt-2 text-sm text-red-600" role="alert">Não foi possível consultar as métricas. Verifique sua permissão e tente novamente.</p><button type="button" onClick={() => load(true)} className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-sm text-white">Tentar novamente</button></div></div>

  const level = maintenanceLevel(data.database_bytes, data.limit_bytes)
  const [badgeClass, barClass] = signal[level.tone]
  const batches = data.batches || []
  const totals = maintenanceBatchTotals(batches)
  const progress = totals.total ? totals.complete / totals.total * 100 : 0
  const archive = data.archive || {}
  const compression = Number(archive.uncompressed_bytes) > 0 ? Math.max(0, 100 - Number(archive.compressed_bytes) / Number(archive.uncompressed_bytes) * 100) : 0
  const history = data.history || []
  const historyMax = Math.max(Number(data.limit_bytes), ...history.map(row => Number(row.database_bytes)))
  const tableMax = Math.max(1, ...(data.tables || []).map(row => Number(row.bytes)))
  const excess = Math.max(0, Number(data.database_bytes) - Number(data.limit_bytes))

  return <div className="space-y-6 p-4 md:p-8">
    <header className="rounded-2xl bg-gradient-to-r from-cyan-600 to-blue-600 p-6 text-white shadow-sm">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div><div className="mb-2 flex items-center gap-2 text-sm text-cyan-100"><ServerCog className="h-5 w-5" /> Administração da plataforma</div>
          <h1 className="text-2xl font-bold md:text-3xl">Central de manutenção</h1>
          <p className="mt-1 text-sm text-cyan-100">Armazenamento, integridade e arquivamento histórico TISS.</p></div>
        <button type="button" disabled={loading || action} onClick={() => load(true)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/15 px-4 py-2 text-sm font-medium hover:bg-white/20 disabled:opacity-50"><RefreshCw className={'h-4 w-4 ' + (loading ? 'animate-spin' : '')} /> Atualizar</button>
      </div>
    </header>
    {error && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Não foi possível atualizar. As informações abaixo são da última consulta bem-sucedida.</div>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Metric icon={Database} label="Banco PostgreSQL" value={maintenanceBytes(data.database_bytes)} detail={'Meta gratuita: ' + maintenanceBytes(data.limit_bytes)} />
      <Metric icon={Archive} label="Originais arquivados" value={number(archive.archived)} detail={number(archive.copied) + ' com cópia e original preservado'} />
      <Metric icon={HardDrive} label="Arquivos compactados" value={maintenanceBytes(archive.compressed_bytes)} detail={Math.round(compression) + '% menor que o conteúdo bruto dos pacotes'} />
      <Metric icon={ShieldCheck} label="Finalizações pendentes" value={number(archive.pending)} detail={number(archive.restored) + ' originais restaurados'} />
    </div>

    <section className="rounded-2xl border bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold text-gray-900">Capacidade do banco</h2><span className={'rounded-full px-3 py-1 text-xs font-semibold ' + badgeClass}>{level.label}</span></div>
      <div className="mt-4 flex items-end justify-between gap-2"><strong className="text-2xl text-gray-900">{level.percentage.toFixed(1).replace('.', ',')}%</strong><span className="text-sm text-gray-500">{excess > 0 ? maintenanceBytes(excess) + ' acima da meta gratuita' : maintenanceBytes(Math.max(0, Number(data.limit_bytes) - Number(data.database_bytes))) + ' disponíveis até a meta'}</span></div>
      <div role="progressbar" aria-label="Ocupação do banco" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(level.percentage))} className="mt-2 h-3 overflow-hidden rounded-full bg-gray-100"><div className={'h-full rounded-full ' + barClass} style={{ width: Math.min(100, level.percentage) + '%' }} /></div>
      <div className="mt-2 flex justify-between text-xs text-gray-500"><span>Observação 350 MB</span><span>Atenção 400 MB</span><span>Crítico 450 MB</span></div>
      <p className="mt-4 text-xs text-gray-500">Métrica física do PostgreSQL, não o medidor de faturamento do Supabase. Storage de objetos e consumo de logs têm quotas separadas. Última consulta: {dateTime(data.measured_at)}.</p>
    </section>

    <div className="grid gap-4 xl:grid-cols-2">
      <section className="rounded-2xl border bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-gray-900">Maiores tabelas</h2>
        <div className="mt-4 space-y-3">{(data.tables || []).map(row => <div key={row.schema + '.' + row.name}><div className="mb-1 flex justify-between gap-3 text-xs"><span className="break-all text-gray-700">{row.schema}.{row.name}</span><span className="shrink-0 font-semibold text-gray-700">{maintenanceBytes(row.bytes)}</span></div><div className="h-2 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-blue-500" style={{ width: Number(row.bytes) / tableMax * 100 + '%' }} /></div></div>)}</div>
      </section>
      <section className="rounded-2xl border bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-gray-900">Evolução do armazenamento</h2><p className="mt-1 text-xs text-gray-500">Coleta diária · últimos 30 dias</p>
        {history.length ? <div className="mt-4 max-h-96 space-y-3 overflow-y-auto">{history.slice().reverse().map(row => <div key={row.day}><div className="mb-1 flex justify-between text-xs"><time className="text-gray-500">{row.day.split('-').reverse().join('/')}</time><span className="font-semibold text-gray-700">{maintenanceBytes(row.database_bytes)}</span></div><div className="h-2 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-cyan-500" style={{width: Number(row.database_bytes) / historyMax * 100 + '%'}} /></div></div>)}</div> : <p className="mt-6 text-sm text-gray-500">A primeira medição diária ainda não está disponível.</p>}
      </section>
    </div>

    <section className="rounded-2xl border bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold text-gray-900">Janela de arquivamento</h2><p className="mt-1 text-xs text-gray-500">Demonstrativos vazios verificados, sem dados financeiros ou clínicos.</p></div><span className={'rounded-full px-3 py-1 text-xs font-semibold ' + (totals.blocked ? 'bg-red-100 text-red-700' : data.maintenance_active ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-emerald-700')}>{totals.blocked ? 'Interrompida' : data.maintenance_active ? 'Em execução' : 'Sem execução ativa'}</span></div>
      {totals.total ? <><div className="mt-4 flex justify-between text-sm"><span>{number(totals.complete)} de {number(totals.total)} concluídos</span><strong>{Math.round(progress)}%</strong></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: progress + '%' }} /></div>
        <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="border-b text-xs text-gray-500"><tr><th className="py-2">Lote</th><th>Registros</th><th>Situação</th><th>Última atualização</th><th>Ação</th></tr></thead><tbody className="divide-y">{batches.map(batch => { const [label, style] = batchState[batch.state] || ['Desconhecido', 'bg-gray-100 text-gray-600']; return <tr key={batch.ordinal}><td className="py-3 font-medium">{batch.ordinal}</td><td>{number(batch.count)}</td><td><span className={'rounded-full px-2 py-1 text-xs font-medium ' + style}>{label}</span>{batch.failure_code && <p className="mt-1 text-xs text-gray-500">{failureLabel[batch.failure_code] || 'Revisão técnica necessária'}</p>}</td><td className="text-xs text-gray-500">{dateTime(batch.updated_at)}</td><td>{batch.retry_allowed ? confirmation?.type === 'retry' && confirmation.ordinal === batch.ordinal ? <div className="my-2 max-w-xs rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900" role="group" aria-label="Confirmar nova tentativa"><p>Revalidar as cópias e referências e repetir este lote uma única vez?</p><div className="mt-2 flex flex-wrap gap-2"><button type="button" disabled={action || loading || error} onClick={() => retry(batch, true)} className="rounded-lg bg-blue-600 px-2 py-1.5 text-white disabled:opacity-50">Confirmar</button><button type="button" onClick={() => setConfirmation(null)} className="rounded-lg border px-2 py-1.5">Cancelar</button></div></div> : <button type="button" disabled={action || loading || error} onClick={() => retry(batch)} className="rounded-lg border px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50">Repetir uma vez</button> : batch.state === 'blocked' ? <span className="text-xs text-gray-500">Revisão técnica</span> : '—'}</td></tr> })}</tbody></table></div></> : <p className="mt-4 text-sm text-gray-500">Nenhuma janela de arquivamento registrada.</p>}
      {Number(data.blocked_runs) > 0 && <div className="mt-4 flex gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0"/>Uma janela interrompida bloqueia novos lotes automáticos. Não há repetição indefinida.</div>}
    </section>
    <section className="rounded-2xl border bg-white p-5 shadow-sm">
      <h2 className="font-semibold text-gray-900">Manutenção automática</h2>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-b pb-4"><div className="flex items-center gap-3"><CheckCircle2 className={'h-5 w-5 ' + (data.monitoring_active ? 'text-emerald-600' : 'text-gray-400')}/><div><p className="text-sm font-medium">Monitoramento diário</p><p className="text-xs text-gray-500">03h30 (São Paulo), retenção de 90 medições.</p></div></div><span className="text-xs font-semibold">{data.monitoring_active ? 'Ativo' : 'Inativo'}</span></div>
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4"><div><p className="text-sm font-medium">Novas janelas de arquivamento</p><p className="mt-1 max-w-2xl text-xs text-gray-500">Até 400 demonstrativos por dia se o banco estiver acima de 400 MB e nenhuma janela estiver pendente. Desativar não interrompe uma janela já em execução.</p></div><button type="button" disabled={action || loading || error} onClick={() => toggleAutomatic()} className={'rounded-xl px-4 py-2 text-sm font-medium disabled:opacity-50 ' + (data.automatic_archive ? 'border text-gray-700 hover:bg-gray-50' : 'bg-blue-600 text-white hover:bg-blue-700')}>{data.automatic_archive ? 'Desabilitar novas janelas' : 'Habilitar arquivamento'}</button></div>
      {confirmation?.type === 'enable' && !data.automatic_archive && <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="group" aria-label="Confirmar arquivamento automático"><p>Ativar até 400 demonstrativos automáticos vazios e antigos por dia, sem remover status processados? A execução para quando houver falha ou vínculo financeiro.</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" disabled={action || loading || error} onClick={() => toggleAutomatic(true)} className="rounded-lg bg-blue-600 px-3 py-2 font-medium text-white disabled:opacity-50">Confirmar ativação</button><button type="button" onClick={() => setConfirmation(null)} className="rounded-lg border px-3 py-2 font-medium">Cancelar</button></div></div>}
      <p className="mt-4 rounded-lg bg-gray-50 p-3 text-xs text-gray-600">Compactação física (VACUUM FULL) exige janela técnica separada. O painel não realiza exclusão irrestrita nem aciona web services de operadoras. Os XMLs arquivados permanecem disponíveis no histórico TISS.</p>
    </section>
  </div>
}
