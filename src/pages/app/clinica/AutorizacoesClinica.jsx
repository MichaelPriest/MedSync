import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle, CheckCircle2, KeyRound, Loader2, ShieldCheck, ShieldQuestion, XCircle
} from 'lucide-react'
import ClinicaTissNav from '../../../components/clinica/ClinicaTissNav'
import {
  ClinicEmptyState,
  ClinicLoading,
  ClinicMetricCard,
  ClinicPage,
  ClinicPageHeader,
  ClinicPanel,
  ClinicStatusBadge,
  clinicSecondaryButtonClass,
} from '../../../components/clinica/ClinicUI'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import {
  consultarAutorizacaoClinica,
  listarGuiasAutorizacaoClinica
} from '../../../services/clinicaTissRuntimeService'

const statusTone = {
  autorizada: 'emerald',
  parcial: 'amber',
  negada: 'rose',
  cancelada: 'slate',
  solicitada: 'sky',
  nao_solicitada: 'slate',
}

export default function AutorizacoesClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [guias, setGuias] = useState([])
  const [loading, setLoading] = useState(true)
  const [consultando, setConsultando] = useState(null)

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      setGuias(await listarGuiasAutorizacaoClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }))
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar autorizações.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  const stats = useMemo(() => {
    const statuses = guias.map((g) => g.ultima_autorizacao?.status || 'nao_solicitada')
    return {
      total: guias.length,
      autorizadas: statuses.filter((s) => s === 'autorizada').length,
      pendentes: statuses.filter((s) => ['nao_solicitada', 'solicitada', 'parcial'].includes(s)).length,
      negadas: statuses.filter((s) => s === 'negada').length,
    }
  }, [guias])

  const consultar = async (guia) => {
    setConsultando(guia.id)
    try {
      const registro = await consultarAutorizacaoClinica({ tenantId: tenantAtual.id, guia })
      if (registro.status === 'autorizada') notify.success('Autorização confirmada pela operadora.')
      else notify.info(`Retorno da operadora: ${registro.resposta?.situacao || registro.status}.`)
      await carregar()
    } catch (error) {
      notify.error(error.message || 'Falha ao consultar autorização TISS.')
    } finally {
      setConsultando(null)
    }
  }

  return (
    <ClinicPage>
      <ClinicaTissNav />

      <ClinicPageHeader
        title="Autorizações TISS"
        description="Consulte a situação da guia no webservice da operadora e acompanhe senha, validade e histórico de retorno."
        icon={ShieldCheck}
        meta={<ClinicStatusBadge tone="emerald">Integração operadora</ClinicStatusBadge>}
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ClinicMetricCard label="Guias" value={stats.total} hint="disponíveis para autorização" icon={ShieldQuestion} tone="sky" />
        <ClinicMetricCard label="Autorizadas" value={stats.autorizadas} hint="confirmadas pela operadora" icon={CheckCircle2} tone="emerald" />
        <ClinicMetricCard label="Pendentes" value={stats.pendentes} hint="aguardando ou parcial" icon={AlertCircle} tone="amber" />
        <ClinicMetricCard label="Negadas" value={stats.negadas} hint="retorno negativo" icon={XCircle} tone="rose" />
      </section>

      <ClinicPanel
        title="Central de autorizações"
        description="Cada consulta utiliza a configuração TISS da operadora/unidade e preserva o último retorno."
        icon={ShieldCheck}
      >
        {loading ? <ClinicLoading label="Carregando autorizações..." /> : guias.length ? (
          <div className="grid gap-3 xl:grid-cols-2">
            {guias.map((g) => {
              const a = g.ultima_autorizacao
              const status = a?.status || 'nao_solicitada'
              return (
                <article key={g.id} className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-md">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-slate-950">{g.clinica_pacientes?.nome}</p>
                        <ClinicStatusBadge tone={statusTone[status] || 'slate'}>{status.replaceAll('_', ' ')}</ClinicStatusBadge>
                      </div>
                      <p className="mt-2 text-sm text-slate-600">
                        {g.convenios?.nome} · {g.tipo_guia} · Guia prestador {g.numero_guia_prestador || 'pendente'}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-emerald-50 p-2.5 text-emerald-600 ring-1 ring-emerald-100">
                      <ShieldCheck className="h-5 w-5" />
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {a?.senha_autorizacao && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700 ring-1 ring-violet-100">
                        <KeyRound className="h-3.5 w-3.5" />Senha {a.senha_autorizacao}
                      </span>
                    )}
                    {a?.validade_senha && (
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
                        Validade {new Date(a.validade_senha + 'T00:00:00').toLocaleDateString('pt-BR')}
                      </span>
                    )}
                  </div>

                  <div className="mt-4 border-t border-slate-100 pt-3">
                    <button
                      disabled={consultando === g.id || !g.numero_guia_prestador}
                      onClick={() => consultar(g)}
                      className={clinicSecondaryButtonClass}
                    >
                      {consultando === g.id
                        ? <Loader2 className="h-4 w-4 animate-spin" />
                        : status === 'autorizada'
                          ? <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          : <AlertCircle className="h-4 w-4 text-amber-600" />}
                      Consultar operadora
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        ) : (
          <ClinicEmptyState title="Nenhuma guia disponível" description="As guias clínicas aparecerão aqui quando estiverem prontas para consulta de autorização." icon={ShieldCheck} />
        )}
      </ClinicPanel>
    </ClinicPage>
  )
}
