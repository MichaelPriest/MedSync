import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileWarning,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react'
import {
  ClinicEmptyState,
  ClinicLoading,
  ClinicMetricCard,
  ClinicPage,
  ClinicPageHeader,
  ClinicStatusBadge,
  clinicFieldClass,
  clinicPrimaryButtonClass,
  clinicSecondaryButtonClass,
} from '../../../components/clinica/ClinicUI'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { montarCentralGlosas, totaisCentralGlosas } from '../../../lib/operacao/centralGlosas'
import {
  carregarCicloFinanceiroClinica,
  mapearGuiasClinicaPorConciliacao,
} from '../../../services/clinicaCicloFinanceiroService'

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
}

const toneFor = (etapa) => {
  if (etapa === 'glosa_sem_recurso') return 'rose'
  if (etapa === 'recurso_em_andamento') return 'amber'
  if (['deferido', 'recurso_concluido'].includes(etapa)) return 'emerald'
  if (['indeferido', 'parcialmente_deferido'].includes(etapa)) return 'violet'
  return 'slate'
}

export default function GlosasRecursosClinica() {
  const { tenantAtual } = useTenant()
  const [dados, setDados] = useState({
    guiasClinica: [],
    guiasConciliacao: [],
    conciliacoes: [],
    glosas: [],
    recursos: [],
  })
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState('todos')

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      setDados(await carregarCicloFinanceiroClinica({ tenantId: tenantAtual.id }))
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar glosas da Clínica.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  const guiasPorConciliacao = useMemo(
    () => mapearGuiasClinicaPorConciliacao(dados),
    [dados],
  )

  const itens = useMemo(
    () => montarCentralGlosas({
      glosas: dados.glosas,
      recursos: dados.recursos,
      conciliacoes: dados.conciliacoes,
    }),
    [dados],
  )

  const totais = useMemo(() => totaisCentralGlosas(itens), [itens])

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase('pt-BR')
    return itens.filter((item) => {
      if (filtro !== 'todos' && item.etapa !== filtro) return false
      if (!termo) return true
      const c = item.conciliacao || {}
      return [
        item.glosa?.codigo_glosa,
        item.glosa?.descricao,
        c.numero_lote,
        c.protocolo,
        c.convenios?.nome,
        ...(guiasPorConciliacao.get(c.id) || []).flatMap(({ clinica }) => [
          clinica.numero_guia_prestador,
          clinica.numero_guia_operadora,
        ]),
      ].some((value) => String(value || '').toLocaleLowerCase('pt-BR').includes(termo))
    })
  }, [itens, filtro, busca, guiasPorConciliacao])

  return (
    <ClinicPage>
      <ClinicPageHeader
        title="Glosas e Recursos"
        description="Glosas vinculadas às guias originadas na Clínica. O motor financeiro e de recurso é o mesmo da Conciliação, sem duplicar valores ou retornos TISS."
        icon={FileWarning}
        eyebrow="Clínica › Pós-faturamento"
        actions={
          <button type="button" onClick={() => void carregar()} className={clinicSecondaryButtonClass}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Atualizar
          </button>
        }
      />

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <ClinicMetricCard label="Total glosado" value={dinheiro(totais.total_glosado)} hint="nas guias da Clínica" icon={AlertTriangle} tone="rose" />
        <ClinicMetricCard label="Total recursado" value={dinheiro(totais.total_recursado)} hint="valor contestado" icon={ShieldCheck} tone="sky" />
        <ClinicMetricCard label="Deferido" value={dinheiro(totais.total_deferido)} hint="resultado administrativo" icon={CheckCircle2} tone="emerald" />
        <ClinicMetricCard label="Glosas sem recurso" value={totais.sem_recurso} hint="pendências para análise" icon={FileWarning} tone="amber" />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-[1fr_260px]">
          <label className="flex min-h-12 items-center gap-2 rounded-xl border border-slate-200 px-3 focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-50">
            <Search className="h-4 w-4 text-slate-400" />
            <input
              value={busca}
              onChange={(event) => setBusca(event.target.value)}
              placeholder="Buscar guia, convênio, lote, protocolo ou código de glosa..."
              className="min-w-0 flex-1 bg-transparent text-base outline-none sm:text-sm"
            />
          </label>
          <select value={filtro} onChange={(event) => setFiltro(event.target.value)} className={clinicFieldClass}>
            <option value="todos">Todas as situações</option>
            {Object.entries(ROTULOS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
      </section>

      {loading ? <ClinicLoading label="Carregando glosas e recursos..." /> : filtrados.length ? (
        <section className="grid gap-3 lg:grid-cols-2">
          {filtrados.map((item) => {
            const c = item.conciliacao || {}
            const guias = guiasPorConciliacao.get(c.id) || []
            const guia = guias[0]?.clinica
            return (
              <article key={item.glosa?.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-950">{c.convenios?.nome || 'Convênio'}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Guia {guia?.numero_guia_prestador || '—'} · Lote {c.numero_lote || guia?.numero_lote || '—'}
                    </p>
                  </div>
                  <ClinicStatusBadge tone={toneFor(item.etapa)}>{ROTULOS[item.etapa] || item.etapa}</ClinicStatusBadge>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-rose-50 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-rose-500">Valor glosado</p>
                    <p className="mt-1 text-base font-extrabold text-rose-700">{dinheiro(item.valor_glosa)}</p>
                  </div>
                  <div className="rounded-xl bg-blue-50 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-blue-500">Recursado</p>
                    <p className="mt-1 text-base font-extrabold text-blue-700">{dinheiro(item.valor_solicitado)}</p>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-500">Deferido</p>
                    <p className="mt-1 text-base font-extrabold text-emerald-700">{dinheiro(item.valor_deferido)}</p>
                  </div>
                  <div className="rounded-xl bg-amber-50 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-amber-500">Saldo administrativo</p>
                    <p className="mt-1 text-base font-extrabold text-amber-700">{dinheiro(item.saldo_glosa_administrativo)}</p>
                  </div>
                </div>

                <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs text-slate-600">
                  <p><strong>Glosa:</strong> {item.glosa?.codigo_glosa || '—'} · {item.glosa?.descricao || 'Sem descrição'}</p>
                  <p className="mt-1"><strong>Protocolo:</strong> {c.protocolo || '—'}</p>
                  {guias.length > 1 && <p className="mt-1 text-slate-400">{guias.length} guias clínicas vinculadas à mesma conciliação.</p>}
                </div>

                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  <Link to={`/clinica/conciliacao/${c.id}/glosas`} className={clinicSecondaryButtonClass}>
                    <FileWarning className="h-4 w-4" />Detalhar glosa
                  </Link>
                  <Link to={`/clinica/conciliacao/${c.id}/recursos`} className={clinicPrimaryButtonClass}>
                    <ShieldCheck className="h-4 w-4" />Gerenciar recurso <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </article>
            )
          })}
        </section>
      ) : (
        <ClinicEmptyState
          title="Nenhuma glosa vinculada à Clínica"
          description="Quando demonstrativos TISS gerarem glosas para guias originadas na Clínica, elas aparecerão aqui automaticamente."
          icon={CheckCircle2}
        />
      )}
    </ClinicPage>
  )
}
