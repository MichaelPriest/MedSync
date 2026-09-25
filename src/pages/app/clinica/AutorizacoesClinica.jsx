import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle, CheckCircle2, KeyRound, Loader2, Search, ShieldCheck, XCircle
} from 'lucide-react'
import {
  ClinicEmptyState,
  ClinicLoading,
  ClinicMetricCard,
  ClinicPage,
  ClinicPageHeader,
  ClinicStatusBadge,
  clinicPrimaryButtonClass,
} from '../../../components/clinica/ClinicUI'
import { ClinicDrawer, ClinicTabs } from '../../../components/clinica/ClinicOverlay'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { clinicSuccess, clinicWarning } from '../../../lib/clinicFeedback'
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

const statusLabel = (status) => ({
  autorizada: 'Autorizada',
  parcial: 'Parcial',
  negada: 'Negada',
  cancelada: 'Cancelada',
  solicitada: 'Solicitada',
  nao_solicitada: 'Não solicitada',
}[status] || status)

export default function AutorizacoesClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [guias, setGuias] = useState([])
  const [loading, setLoading] = useState(true)
  const [consultando, setConsultando] = useState(null)
  const [busca, setBusca] = useState('')
  const [tab, setTab] = useState('todas')
  const [selecionada, setSelecionada] = useState(null)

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

  const filtradas = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return guias.filter((g) => {
      const status = g.ultima_autorizacao?.status || 'nao_solicitada'
      if (tab === 'autorizadas' && status !== 'autorizada') return false
      if (tab === 'pendentes' && !['nao_solicitada', 'solicitada', 'parcial'].includes(status)) return false
      if (tab === 'negadas' && status !== 'negada') return false
      if (!termo) return true
      return [
        g.clinica_pacientes?.nome,
        g.convenios?.nome,
        g.numero_guia_prestador,
        g.numero_guia_operadora,
        g.clinica_beneficiarios?.numero_carteira,
      ].filter(Boolean).join(' ').toLowerCase().includes(termo)
    })
  }, [guias, busca, tab])

  const consultar = async (guia) => {
    setConsultando(guia.id)
    try {
      const registro = await consultarAutorizacaoClinica({ tenantId: tenantAtual.id, guia })
      await carregar()
      setSelecionada((current) => current?.id === guia.id ? { ...guia, ultima_autorizacao: registro } : current)
      if (registro.status === 'autorizada') {
        await clinicSuccess('Autorização confirmada!', 'A operadora confirmou a autorização desta guia.')
      } else {
        await clinicWarning('Retorno da operadora', registro.resposta?.situacao || statusLabel(registro.status))
      }
    } catch (error) {
      notify.error(error.message || 'Falha ao consultar autorização TISS.')
    } finally {
      setConsultando(null)
    }
  }

  return (
    <ClinicPage>
      <ClinicPageHeader
        title="Autorizações TISS"
        description="Acompanhe solicitações, senhas, validade e retornos das operadoras em uma central única."
        icon={ShieldCheck}
        eyebrow="Autorizações › Central TISS"
      />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ClinicMetricCard label="Guias" value={stats.total} hint="disponíveis para autorização" icon={ShieldCheck} tone="sky" />
        <ClinicMetricCard label="Autorizadas" value={stats.autorizadas} hint="confirmadas pela operadora" icon={CheckCircle2} tone="emerald" />
        <ClinicMetricCard label="Pendentes" value={stats.pendentes} hint="aguardando retorno" icon={AlertCircle} tone="amber" />
        <ClinicMetricCard label="Negadas" value={stats.negadas} hint="retorno negativo" icon={XCircle} tone="rose" />
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_3px_16px_rgba(15,23,42,0.035)]">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
          <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border border-slate-200 px-3">
            <Search className="h-4 w-4 text-slate-400" />
            <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar paciente, guia, operadora ou carteirinha..." className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-slate-400" />
          </label>
          <ClinicTabs
            value={tab}
            onChange={setTab}
            items={[
              { value:'todas', label:'Todas', count:stats.total },
              { value:'autorizadas', label:'Autorizadas', count:stats.autorizadas },
              { value:'pendentes', label:'Pendentes', count:stats.pendentes },
              { value:'negadas', label:'Negadas', count:stats.negadas },
            ]}
          />
        </div>

        {loading ? <ClinicLoading label="Carregando autorizações..." /> : filtradas.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-left">
              <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3">Paciente</th>
                  <th className="px-3 py-3">Operadora</th>
                  <th className="px-3 py-3">Guia prestador</th>
                  <th className="px-3 py-3">Guia operadora</th>
                  <th className="px-3 py-3">Senha</th>
                  <th className="px-3 py-3">Validade</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtradas.map((g) => {
                  const a = g.ultima_autorizacao
                  const status = a?.status || 'nao_solicitada'
                  return (
                    <tr key={g.id} onClick={() => setSelecionada(g)} className="cursor-pointer bg-white transition hover:bg-blue-50/40">
                      <td className="px-4 py-3">
                        <p className="text-xs font-semibold text-slate-900">{g.clinica_pacientes?.nome || 'Paciente'}</p>
                        <p className="mt-0.5 text-[10px] text-slate-400">{g.tipo_guia} · Carteira {g.clinica_beneficiarios?.numero_carteira || '—'}</p>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-600">{g.convenios?.nome || '—'}</td>
                      <td className="px-3 py-3 text-xs text-slate-600">{g.numero_guia_prestador || 'Pendente'}</td>
                      <td className="px-3 py-3 text-xs text-slate-600">{a?.numero_guia_operadora || g.numero_guia_operadora || '—'}</td>
                      <td className="px-3 py-3 text-xs font-semibold text-violet-700">{a?.senha_autorizacao || '—'}</td>
                      <td className="px-3 py-3 text-xs text-slate-600">{a?.validade_senha ? new Date(a.validade_senha + 'T00:00:00').toLocaleDateString('pt-BR') : '—'}</td>
                      <td className="px-3 py-3"><ClinicStatusBadge tone={statusTone[status] || 'slate'}>{statusLabel(status)}</ClinicStatusBadge></td>
                      <td className="px-3 py-3 text-right">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); void consultar(g) }}
                          disabled={consultando === g.id || !g.numero_guia_prestador}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 text-[10px] font-semibold text-[#0757f2] disabled:opacity-40"
                        >
                          {consultando === g.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                          Consultar
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <ClinicEmptyState title="Nenhuma guia disponível" description="As guias clínicas aparecerão aqui quando estiverem aptas à consulta de autorização." icon={ShieldCheck} />
        )}
      </section>

      <ClinicDrawer
        open={Boolean(selecionada)}
        onOpenChange={(open) => !open && setSelecionada(null)}
        title="Detalhes da autorização"
        description={selecionada ? `${selecionada.clinica_pacientes?.nome || 'Paciente'} · ${selecionada.convenios?.nome || 'Operadora'}` : ''}
        width="max-w-lg"
        footer={selecionada && (
          <button
            type="button"
            onClick={() => consultar(selecionada)}
            disabled={consultando === selecionada.id || !selecionada.numero_guia_prestador}
            className={`${clinicPrimaryButtonClass} w-full`}
          >
            {consultando === selecionada.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
            Consultar operadora
          </button>
        )}
      >
        {selecionada && (() => {
          const a = selecionada.ultima_autorizacao
          const status = a?.status || 'nao_solicitada'
          return (
            <div className="space-y-4">
              <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#0757f2]">Situação atual</p>
                    <p className="mt-2 text-lg font-extrabold text-slate-950">{statusLabel(status)}</p>
                  </div>
                  <ClinicStatusBadge tone={statusTone[status] || 'slate'}>{statusLabel(status)}</ClinicStatusBadge>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ['Guia prestador', selecionada.numero_guia_prestador || 'Pendente'],
                  ['Guia operadora', a?.numero_guia_operadora || selecionada.numero_guia_operadora || '—'],
                  ['Senha autorização', a?.senha_autorizacao || '—'],
                  ['Validade senha', a?.validade_senha ? new Date(a.validade_senha + 'T00:00:00').toLocaleDateString('pt-BR') : '—'],
                  ['Carteirinha', selecionada.clinica_beneficiarios?.numero_carteira || '—'],
                  ['Tipo de guia', selecionada.tipo_guia || '—'],
                ].map(([label,value]) => (
                  <div key={label} className="rounded-lg border border-slate-200 p-3">
                    <p className="text-[10px] text-slate-400">{label}</p>
                    <p className="mt-1 text-xs font-semibold text-slate-800">{value}</p>
                  </div>
                ))}
              </div>

              {a?.senha_autorizacao && (
                <div className="flex items-center gap-3 rounded-xl border border-violet-100 bg-violet-50 p-4 text-violet-800">
                  <KeyRound className="h-5 w-5 shrink-0" />
                  <div><p className="text-xs font-bold">Senha da autorização</p><p className="mt-1 text-sm font-extrabold">{a.senha_autorizacao}</p></div>
                </div>
              )}
            </div>
          )
        })()}
      </ClinicDrawer>
    </ClinicPage>
  )
}
