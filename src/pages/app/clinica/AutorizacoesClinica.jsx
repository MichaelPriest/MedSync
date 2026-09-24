import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, CheckCircle2, KeyRound, Loader2, ShieldCheck } from 'lucide-react'
import ClinicaTissNav from '../../../components/clinica/ClinicaTissNav'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { consultarAutorizacaoClinica, listarGuiasAutorizacaoClinica } from '../../../services/clinicaTissRuntimeService'

const statusClass = {
  autorizada: 'bg-emerald-50 text-emerald-700',
  parcial: 'bg-amber-50 text-amber-700',
  negada: 'bg-rose-50 text-rose-700',
  cancelada: 'bg-slate-100 text-slate-600',
  solicitada: 'bg-sky-50 text-sky-700',
  nao_solicitada: 'bg-slate-100 text-slate-600',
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
    <div className="min-h-full bg-slate-50 p-4 md:p-6"><div className="mx-auto max-w-7xl space-y-5">
      <ClinicaTissNav />
      <div className="rounded-2xl border bg-white p-5 shadow-sm">
        <h1 className="flex items-center gap-2 text-xl font-bold"><ShieldCheck className="h-5 w-5 text-emerald-600" />Autorizações TISS</h1>
        <p className="mt-1 text-sm text-slate-500">Consulta o status da guia diretamente no webservice configurado para a operadora/unidade e preserva o histórico do retorno.</p>
      </div>

      <div className="rounded-2xl border bg-white p-5 shadow-sm">
        {loading ? <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div> : <div className="space-y-3">
          {guias.map((g) => {
            const a = g.ultima_autorizacao
            const status = a?.status || 'nao_solicitada'
            return <div key={g.id} className="flex flex-col justify-between gap-4 rounded-xl border p-4 lg:flex-row lg:items-center">
              <div className="min-w-0">
                <p className="font-semibold">{g.clinica_pacientes?.nome}</p>
                <p className="text-sm text-slate-500">{g.convenios?.nome} · {g.tipo_guia} · Guia prestador {g.numero_guia_prestador || 'pendente'}</p>
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  <span className={`rounded-full px-2 py-1 ${statusClass[status] || statusClass.solicitada}`}>{status}</span>
                  {a?.senha_autorizacao && <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2 py-1 text-violet-700"><KeyRound className="h-3 w-3" />Senha {a.senha_autorizacao}</span>}
                  {a?.validade_senha && <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-600">Validade {new Date(a.validade_senha + 'T00:00:00').toLocaleDateString('pt-BR')}</span>}
                </div>
              </div>
              <button disabled={consultando === g.id || !g.numero_guia_prestador} onClick={() => consultar(g)} className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-700 disabled:opacity-50">
                {consultando === g.id ? <Loader2 className="h-4 w-4 animate-spin" /> : status === 'autorizada' ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}Consultar operadora
              </button>
            </div>
          })}
          {!guias.length && <p className="py-10 text-center text-sm text-slate-500">Nenhuma guia clínica disponível.</p>}
        </div>}
      </div>
    </div></div>
  )
}
