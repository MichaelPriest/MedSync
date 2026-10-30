import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AlertTriangle, RefreshCcw, Save, ShieldCheck } from 'lucide-react'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'

const field = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm'
const btn = 'rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50'
const inicial = { convenio_id: '', unidade_id: '', instancia: '2', prazo_dias: '', canal: 'portal', permitido: false, observacoes: '' }

export default function RegrasRecursoInstancias() {
  const { tenantAtual } = useTenant()
  const { pathname } = useLocation()
  const clinica = pathname.startsWith('/clinica/')
  const [form, setForm] = useState(inicial)
  const [regras, setRegras] = useState([])
  const [convenios, setConvenios] = useState([])
  const [unidades, setUnidades] = useState([])
  const [loading, setLoading] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    setErro('')
    try {
      const [r, c, u] = await Promise.all([
        supabase.from('recurso_instancia_regras').select('*').eq('tenant_id', tenantAtual.id)
          .order('created_at', { ascending: false }).limit(2000),
        supabase.from('convenios').select('id,nome').eq('tenant_id', tenantAtual.id).order('nome').limit(2000),
        supabase.from('unidades').select('id,nome').eq('tenant_id', tenantAtual.id).order('nome').limit(2000),
      ])
      for (const result of [r, c, u]) if (result.error) throw result.error
      setRegras(r.data || [])
      setConvenios(c.data || [])
      setUnidades(u.data || [])
    } catch (e) { setErro(e.message || 'Falha ao carregar regras.') }
    finally { setLoading(false) }
  }, [tenantAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  const chave = (row) => [
    String(row.convenio_id),
    String(row.unidade_id || ''),
    String(row.instancia),
  ].join('|')

  const regraExistente = useMemo(
    () => regras.find((row) => chave(row) === chave(form)),
    [regras, form],
  )

  const salvar = async (event) => {
    event.preventDefault()
    if (salvando) return
    const prazo = Number(form.prazo_dias)
    if (!Number.isInteger(prazo) || prazo < 0 || prazo > 3650) {
      notify.error('Informe prazo válido entre 0 e 3650 dias corridos.')
      return
    }
    if (!form.convenio_id) {
      notify.error('Selecione um convênio.')
      return
    }
    setSalvando(true)
    try {
      const payload = {
        tenant_id: tenantAtual.id,
        convenio_id: form.convenio_id,
        unidade_id: form.unidade_id || null,
        instancia: Number(form.instancia),
        permitido: form.permitido,
        prazo_dias: prazo,
        canal: form.canal,
        observacoes: form.observacoes.trim() || null,
      }
      const consulta = regraExistente
        ? supabase.from('recurso_instancia_regras').update(payload)
          .eq('id', regraExistente.id).eq('tenant_id', tenantAtual.id).select('id')
        : supabase.from('recurso_instancia_regras').insert(payload).select('id')
      const { data, error } = await consulta
      if (error) throw error
      if (!data?.length) throw new Error('A regra não foi salva. Atualize a listagem.')
      notify.success('Regra de contestação gravada.')
      await carregar()
    } catch (e) { notify.error(e.message || 'Falha ao salvar regra.') }
    finally { setSalvando(false) }
  }

  const editar = (row) => {
    setForm({
      convenio_id: row.convenio_id, unidade_id: row.unidade_id || '',
      instancia: String(row.instancia), prazo_dias: String(row.prazo_dias),
      permitido: Boolean(row.permitido), canal: row.canal || 'portal',
      observacoes: row.observacoes || '',
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return <div className="mx-auto max-w-6xl space-y-5 p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Regras de réplica e tréplica</h1>
        <p className="text-sm text-slate-500">Configuração administrativa por convênio, unidade e instância.</p>
      </div>
      <div className="flex gap-2">
        <Link className={btn} to={clinica ? '/clinica/recursos/instancias' : '/conciliacao/recursos/instancias'}>Voltar às contestações</Link>
        <button type="button" className={btn} onClick={carregar} disabled={loading}><RefreshCcw className="mr-1 inline h-4 w-4"/>Atualizar</button>
      </div>
    </div>
    <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0"/>
      As regras são inicialmente desabilitadas. Ative somente após validar contrato, canal, prazo e marco inicial de ciência com a operadora. O prazo usa dias corridos, sem feriados nem dias úteis. O sistema não transmite XML desta instância.
    </div>
    {erro && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{erro}</p>}
    <form onSubmit={salvar} className="space-y-4 rounded-xl border bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold">Cadastrar ou atualizar regra</h2>
      <div className="grid gap-3 md:grid-cols-2">
        <label className="text-sm font-semibold">Convênio *
          <select required className={field} value={form.convenio_id} onChange={(e) => setForm({...form, convenio_id:e.target.value})}>
            <option value="">Selecione...</option>
            {convenios.map((v) => <option key={v.id} value={v.id}>{v.nome}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold">Unidade (opcional)
          <select className={field} value={form.unidade_id} onChange={(e) => setForm({...form, unidade_id:e.target.value})}>
            <option value="">Todas as unidades (regra geral)</option>
            {unidades.map((v) => <option key={v.id} value={v.id}>{v.nome}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold">Instância
          <select className={field} value={form.instancia} onChange={(e) => setForm({...form, instancia:e.target.value})}>
            <option value="2">2ª — Réplica</option>
            <option value="3">3ª — Tréplica</option>
          </select>
        </label>
        <label className="text-sm font-semibold">Prazo em dias corridos *
          <input type="number" required min={0} max={3650} step={1} className={field} value={form.prazo_dias}
            onChange={(e) => setForm({...form, prazo_dias:e.target.value})}/>
        </label>
        <label className="text-sm font-semibold">Canal permitido
          <select className={field} value={form.canal} onChange={(e) => setForm({...form, canal:e.target.value})}>
            <option value="portal">Portal da operadora</option>
            <option value="manual">Protocolo administrativo/manual</option>
          </select>
        </label>
        <label className="flex items-center gap-2 self-end rounded-lg border px-3 py-2 text-sm">
          <input type="checkbox" checked={form.permitido} onChange={(e) => setForm({...form, permitido:e.target.checked})}/>
          Operadora autoriza esta instância
        </label>
      </div>
      <label className="block text-sm font-semibold">Fundamentação contratual e observações
        <textarea className={field} rows={3} value={form.observacoes}
          onChange={(e) => setForm({...form, observacoes:e.target.value})}
          placeholder="Registrar cláusula, canal, documento e referência do contrato..."/>
      </label>
      <div className="flex justify-end gap-2">
        <button type="button" className={btn} onClick={() => setForm(inicial)}>Limpar</button>
        <button type="submit" disabled={salvando || loading} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"><Save className="mr-2 inline h-4 w-4"/>{salvando?'Salvando...':regraExistente?'Atualizar regra':'Criar regra'}</button>
      </div>
    </form>
    <section className="overflow-x-auto rounded-xl border bg-white">
      <div className="border-b p-4"><h2 className="font-semibold">Regras cadastradas ({regras.length})</h2></div>
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="bg-slate-50 text-slate-600"><tr>
          <th className="p-3">Convênio / unidade</th><th className="p-3">Instância</th><th className="p-3">Prazo</th><th className="p-3">Canal</th><th className="p-3">Situação</th><th className="p-3">Ações</th>
        </tr></thead>
        <tbody>
          {regras.map((r) => <tr className="border-t" key={r.id}>
            <td className="p-3">{convenios.find((c)=>c.id===r.convenio_id)?.nome || 'Convênio'}<p className="text-xs text-slate-500">{unidades.find((u)=>u.id===r.unidade_id)?.nome || 'Regra geral'}</p></td>
            <td className="p-3">{r.instancia}ª</td><td className="p-3">{r.prazo_dias} dias corridos</td><td className="p-3">{r.canal}</td>
            <td className="p-3">{r.permitido ? <span className="inline-flex items-center gap-1 text-emerald-700"><ShieldCheck className="h-4 w-4"/>Autorizada</span> : 'Bloqueada'}</td>
            <td className="p-3"><button type="button" className={btn} onClick={() => editar(r)}>Editar</button></td>
          </tr>)}
        </tbody>
      </table>
      {!regras.length && <p className="p-4 text-sm text-slate-500">Nenhuma regra registrada. Sem autorização configurada, novas contestações não podem ser protocoladas.</p>}
    </section>
  </div>
}
