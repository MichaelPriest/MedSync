import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2, CircleDollarSign, FileCheck2, Layers3, Loader2, PackagePlus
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
  clinicPrimaryButtonClass,
} from '../../../components/clinica/ClinicUI'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import {
  criarLoteClinica,
  listarGuiasClinica,
  listarLotesClinica
} from '../../../services/clinicaTissRuntimeService'

const money = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export default function LotesClinicaTiss() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [guias, setGuias] = useState([])
  const [lotes, setLotes] = useState([])
  const [selecionadas, setSelecionadas] = useState([])
  const [loading, setLoading] = useState(true)
  const [criando, setCriando] = useState(false)

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const [g, l] = await Promise.all([
        listarGuiasClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
        listarLotesClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
      ])
      setGuias(g.filter((item) => item.status === 'pronta_envio'))
      setLotes(l)
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar lotes TISS.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  const referencia = useMemo(() => {
    const primeira = guias.find((g) => selecionadas.includes(g.id))
    return primeira ? { convenio: primeira.convenio_id, unidade: primeira.unidade_id || '', versao: primeira.versao_tiss } : null
  }, [guias, selecionadas])

  const podeSelecionar = (guia) => {
    if (!referencia) return true
    return guia.convenio_id === referencia.convenio
      && (guia.unidade_id || '') === referencia.unidade
      && guia.versao_tiss === referencia.versao
  }

  const alternar = (guia) => {
    setSelecionadas((atual) => atual.includes(guia.id)
      ? atual.filter((id) => id !== guia.id)
      : [...atual, guia.id])
  }

  const valorSelecionado = useMemo(
    () => guias.filter((g) => selecionadas.includes(g.id)).reduce((sum, g) => sum + Number(g.valor_total || 0), 0),
    [guias, selecionadas]
  )

  const valorLotes = useMemo(
    () => lotes.reduce((sum, l) => sum + Number(l.valor_total || 0), 0),
    [lotes]
  )

  const criar = async () => {
    setCriando(true)
    try {
      const lote = await criarLoteClinica({ guiaIds: selecionadas })
      notify.success(`Lote ${lote.numero_lote} criado com ${lote.quantidade_guias} guia(s).`)
      setSelecionadas([])
      await carregar()
    } catch (error) {
      notify.error(error.message || 'Falha ao criar lote TISS.')
    } finally {
      setCriando(false)
    }
  }

  return (
    <ClinicPage>
      <ClinicaTissNav />

      <ClinicPageHeader
        title="Lotes TISS clínicos"
        description="Agrupe guias da mesma operadora, unidade e versão TISS para formar lotes consistentes antes do envio."
        icon={Layers3}
        meta={<ClinicStatusBadge tone="violet">Fechamento TISS</ClinicStatusBadge>}
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ClinicMetricCard label="Guias prontas" value={guias.length} hint="disponíveis para seleção" icon={FileCheck2} tone="emerald" />
        <ClinicMetricCard label="Selecionadas" value={selecionadas.length} hint="para o próximo lote" icon={CheckCircle2} tone="sky" />
        <ClinicMetricCard label="Valor selecionado" value={money(valorSelecionado)} hint="somatório atual" icon={CircleDollarSign} tone="violet" />
        <ClinicMetricCard label="Lotes formados" value={lotes.length} hint={money(valorLotes)} icon={Layers3} tone="amber" />
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <ClinicPanel
          title="Guias prontas"
          description="Ao selecionar a primeira guia, o sistema restringe as demais ao mesmo convênio, unidade e versão TISS."
          icon={FileCheck2}
          action={
            <button
              disabled={!selecionadas.length || criando}
              onClick={criar}
              className={clinicPrimaryButtonClass}
            >
              {criando ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackagePlus className="h-4 w-4" />}
              Criar lote
            </button>
          }
        >
          {loading ? <ClinicLoading label="Carregando guias prontas..." /> : guias.length ? (
            <div className="space-y-2">
              {guias.map((g) => {
                const habilitada = podeSelecionar(g) || selecionadas.includes(g.id)
                const checked = selecionadas.includes(g.id)
                return (
                  <label
                    key={g.id}
                    className={`group flex items-start gap-3 rounded-2xl border p-4 transition-all ${habilitada
                      ? 'cursor-pointer border-slate-200 bg-white hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-sm'
                      : 'cursor-not-allowed border-slate-100 bg-slate-50 opacity-45'} ${checked ? 'border-sky-300 bg-gradient-to-r from-sky-50 to-indigo-50 ring-2 ring-sky-100' : ''}`}
                  >
                    <input
                      type="checkbox"
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                      disabled={!habilitada}
                      checked={checked}
                      onChange={() => alternar(g)}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="truncate font-semibold text-slate-950">{g.paciente_nome}</p>
                        <ClinicStatusBadge tone="emerald">{money(g.valor_total)}</ClinicStatusBadge>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">{g.convenio_nome} · {g.tipo_guia} · TISS {g.versao_tiss}</p>
                      <p className="mt-1 text-xs text-slate-500">Guia {g.numero_guia_prestador || 'pendente'}</p>
                    </div>
                  </label>
                )
              })}
            </div>
          ) : (
            <ClinicEmptyState title="Nenhuma guia liberada" description="As guias prontas para lote aparecerão aqui após a validação do faturamento." icon={FileCheck2} />
          )}
        </ClinicPanel>

        <ClinicPanel
          title="Lotes formados"
          description="Histórico dos agrupamentos clínicos já montados."
          icon={Layers3}
        >
          {lotes.length ? (
            <div className="space-y-3">
              {lotes.map((l) => (
                <article key={l.id} className="rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-slate-50/60 p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-md">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-950">Lote {l.numero_lote}</p>
                      <p className="mt-1 text-sm text-slate-600">{l.convenios?.nome} · TISS {l.versao_tiss}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">{l.quantidade_guias} guia(s)</span>
                        <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700 ring-1 ring-violet-100">{money(l.valor_total)}</span>
                      </div>
                    </div>
                    <ClinicStatusBadge tone="emerald">{l.status}</ClinicStatusBadge>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <ClinicEmptyState title="Nenhum lote clínico criado" description="Selecione guias prontas e crie o primeiro lote TISS." icon={Layers3} />
          )}
        </ClinicPanel>
      </div>
    </ClinicPage>
  )
}
