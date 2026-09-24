import { useCallback, useEffect, useState } from 'react'
import { FileText, Loader2, Plus, Stethoscope } from 'lucide-react'
import ClinicaTissNav from '../../../components/clinica/ClinicaTissNav'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { listarAtendimentosClinica, listarEvolucoesClinica, registrarEvolucaoClinica } from '../../../services/clinicaTissRuntimeService'

export default function ProntuarioClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [atendimentos, setAtendimentos] = useState([])
  const [atendimentoId, setAtendimentoId] = useState('')
  const [evolucoes, setEvolucoes] = useState([])
  const [conteudo, setConteudo] = useState('')
  const [tipo, setTipo] = useState('evolucao')
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)

  const carregarAtendimentos = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      setAtendimentos(await listarAtendimentosClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }))
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar atendimentos.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id])

  useEffect(() => { void carregarAtendimentos() }, [carregarAtendimentos])

  const abrirProntuario = async (id) => {
    setAtendimentoId(id)
    try {
      setEvolucoes(await listarEvolucoesClinica({ tenantId: tenantAtual.id, atendimentoId: id }))
    } catch (error) {
      notify.error(error.message || 'Falha ao abrir prontuário.')
    }
  }

  const registrar = async (event) => {
    event.preventDefault()
    if (!atendimentoId) return notify.error('Selecione um atendimento.')
    const atendimento = atendimentos.find((a) => a.id === atendimentoId)
    setSalvando(true)
    try {
      await registrarEvolucaoClinica({
        tenantId: tenantAtual.id,
        atendimentoId,
        profissionalId: atendimento?.profissional_id || null,
        tipo,
        conteudo,
      })
      setConteudo('')
      notify.success('Registro clínico incluído no prontuário.')
      setEvolucoes(await listarEvolucoesClinica({ tenantId: tenantAtual.id, atendimentoId }))
    } catch (error) {
      notify.error(error.message || 'Falha ao registrar evolução.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="min-h-full bg-slate-50 p-4 md:p-6"><div className="mx-auto max-w-7xl space-y-5">
      <ClinicaTissNav />
      <div className="rounded-2xl border bg-white p-5 shadow-sm">
        <h1 className="flex items-center gap-2 text-xl font-bold"><FileText className="h-5 w-5 text-sky-600" />Prontuário / Evoluções</h1>
        <p className="mt-1 text-sm text-slate-500">Conteúdo clínico interno do atendimento. Ele permanece separado dos campos transmitidos nas mensagens TISS.</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
        <section className="rounded-2xl border bg-white p-4 shadow-sm">
          <h2 className="mb-3 font-semibold">Atendimentos</h2>
          {loading ? <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin" /></div> : <div className="space-y-2">
            {atendimentos.map((a) => <button key={a.id} onClick={() => abrirProntuario(a.id)} className={`w-full rounded-xl border p-3 text-left ${atendimentoId === a.id ? 'border-sky-400 bg-sky-50' : 'hover:bg-slate-50'}`}><p className="font-medium">{a.clinica_pacientes?.nome}</p><p className="text-xs text-slate-500">{a.codigo_atendimento} · {a.clinica_profissionais?.nome || 'Sem profissional'}</p></button>)}
          </div>}
        </section>

        <section className="rounded-2xl border bg-white p-5 shadow-sm">
          {!atendimentoId ? <p className="py-16 text-center text-sm text-slate-500">Selecione um atendimento.</p> : <>
            <form onSubmit={registrar} className="space-y-3">
              <div className="flex items-center gap-2"><Stethoscope className="h-4 w-4 text-sky-600" /><h2 className="font-semibold">Novo registro</h2></div>
              <select className="rounded-xl border px-3 py-2" value={tipo} onChange={(e) => setTipo(e.target.value)}><option value="evolucao">Evolução</option><option value="anamnese">Anamnese</option><option value="observacao">Observação</option><option value="conduta">Conduta</option></select>
              <textarea required rows={5} className="w-full rounded-xl border px-3 py-2" placeholder="Descrição clínica" value={conteudo} onChange={(e) => setConteudo(e.target.value)} />
              <button disabled={salvando} className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">{salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}Registrar</button>
            </form>
            <div className="mt-6 space-y-3">
              {evolucoes.map((e) => <div key={e.id} className="rounded-xl border p-4"><div className="flex justify-between gap-3"><p className="text-xs font-semibold uppercase tracking-wide text-sky-700">{e.tipo}</p><p className="text-xs text-slate-400">{new Date(e.created_at).toLocaleString('pt-BR')}</p></div><p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{e.conteudo}</p><p className="mt-2 text-xs text-slate-500">{e.clinica_profissionais?.nome || 'Equipe clínica'}</p></div>)}
              {!evolucoes.length && <p className="py-6 text-center text-sm text-slate-500">Nenhuma evolução registrada.</p>}
            </div>
          </>}
        </section>
      </div>
    </div></div>
  )
}
