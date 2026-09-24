import { useCallback, useEffect, useMemo, useState } from 'react'
import { CheckCircle2, Layers3, Loader2, PackagePlus } from 'lucide-react'
import ClinicaTissNav from '../../../components/clinica/ClinicaTissNav'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { criarLoteClinica, listarGuiasClinica, listarLotesClinica } from '../../../services/clinicaTissRuntimeService'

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
    <div className="min-h-full bg-slate-50 p-4 md:p-6"><div className="mx-auto max-w-7xl space-y-5">
      <ClinicaTissNav />
      <div className="rounded-2xl border bg-white p-5 shadow-sm">
        <h1 className="flex items-center gap-2 text-xl font-bold"><Layers3 className="h-5 w-5 text-violet-600" />Lotes TISS clínicos</h1>
        <p className="mt-1 text-sm text-slate-500">Agrupa somente guias da mesma operadora, unidade e versão de comunicação TISS.</p>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-2xl border bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div><h2 className="font-semibold">Guias prontas</h2><p className="text-xs text-slate-500">{selecionadas.length} selecionada(s)</p></div>
            <button disabled={!selecionadas.length || criando} onClick={criar} className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
              {criando ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackagePlus className="h-4 w-4" />}Criar lote
            </button>
          </div>
          {loading ? <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin" /></div> : <div className="space-y-2">
            {guias.map((g) => {
              const habilitada = podeSelecionar(g) || selecionadas.includes(g.id)
              return <label key={g.id} className={`flex items-start gap-3 rounded-xl border p-3 ${habilitada ? 'cursor-pointer' : 'cursor-not-allowed opacity-40'}`}>
                <input type="checkbox" className="mt-1" disabled={!habilitada} checked={selecionadas.includes(g.id)} onChange={() => alternar(g)} />
                <div className="min-w-0 flex-1"><p className="font-medium">{g.paciente_nome}</p><p className="text-xs text-slate-500">{g.convenio_nome} · {g.tipo_guia} · TISS {g.versao_tiss}</p><p className="text-xs text-slate-500">Guia {g.numero_guia_prestador} · R$ {Number(g.valor_total || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p></div>
              </label>
            })}
            {!guias.length && <p className="py-8 text-center text-sm text-slate-500">Nenhuma guia liberada para lote.</p>}
          </div>}
        </section>

        <section className="rounded-2xl border bg-white p-5 shadow-sm">
          <h2 className="mb-4 font-semibold">Lotes formados</h2>
          <div className="space-y-3">
            {lotes.map((l) => <div key={l.id} className="rounded-xl border p-4"><div className="flex items-start justify-between gap-3"><div><p className="font-semibold">Lote {l.numero_lote}</p><p className="text-sm text-slate-500">{l.convenios?.nome} · TISS {l.versao_tiss}</p><p className="mt-1 text-xs text-slate-500">{l.quantidade_guias} guia(s) · R$ {Number(l.valor_total || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p></div><span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-xs text-emerald-700"><CheckCircle2 className="h-3 w-3" />{l.status}</span></div></div>)}
            {!lotes.length && <p className="py-8 text-center text-sm text-slate-500">Nenhum lote clínico criado.</p>}
          </div>
        </section>
      </div>
    </div></div>
  )
}
