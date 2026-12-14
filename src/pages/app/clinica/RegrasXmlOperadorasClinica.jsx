import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertCircle, CheckCircle2, ClipboardList, Edit3, FileCode2, Plus, RefreshCw, Save, Search, ShieldCheck, ToggleLeft, Trash2, X } from 'lucide-react'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { listarConveniosClinica, listarUnidadesClinica } from '../../../services/clinicaCadastrosService'
import { desativarRegraPrestadorTiss, listarRegrasPrestadorTiss, salvarRegraPrestadorTiss } from '../../../services/clinicaTissRulesService'

const emptyForm = {
  id: null, convenio_id: '', unidade_id: '', codigo_procedimento: '',
  papel: 'ORIGEM', codigo_prestador: '', escopo: 'TERAPIA',
  vigencia_inicio: '', vigencia_fim: '', evidencia: '',
}
const fieldClass = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'
const labelClass = 'mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400'
const buttonPrimary = 'inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50'
const buttonSecondary = 'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'

export default function RegrasXmlOperadorasClinica() {
  const { tenantAtual } = useTenant()
  const [convenios, setConvenios] = useState([])
  const [unidades, setUnidades] = useState([])
  const [regras, setRegras] = useState([])
  const [convenioFiltro, setConvenioFiltro] = useState('')
  const [unidadeFiltro, setUnidadeFiltro] = useState('')
  const [busca, setBusca] = useState('')
  const [form, setForm] = useState(emptyForm)
  const [modal, setModal] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const [convenioRows, unidadeRows, ruleRows] = await Promise.all([
        listarConveniosClinica({ tenantId: tenantAtual.id }),
        listarUnidadesClinica({ tenantId: tenantAtual.id }),
        listarRegrasPrestadorTiss({ convenioId: convenioFiltro || null, unidadeId: unidadeFiltro || null }),
      ])
      setConvenios(convenioRows || [])
      setUnidades(unidadeRows || [])
      setRegras(ruleRows)
    } catch (error) {
      notify.error(error.message || 'Não foi possível carregar as regras de XML.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, convenioFiltro, unidadeFiltro])

  useEffect(() => { void carregar() }, [carregar])

  const conveniosOrdenados = useMemo(() => [...convenios].sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'pt-BR')), [convenios])
  const filtered = useMemo(() => {
    const term = busca.trim().toLowerCase()
    return regras.filter((row) => !term || [
      row.convenio_nome, row.unidade_nome, row.codigo_procedimento, row.codigo_prestador, row.papel, row.escopo, row.evidencia,
    ].some((value) => String(value || '').toLowerCase().includes(term)))
  }, [regras, busca])

  const openNew = () => {
    setForm({ ...emptyForm, convenio_id: convenioFiltro || conveniosOrdenados[0]?.id || '', unidade_id: unidadeFiltro || '' })
    setModal(true)
  }
  const openEdit = (row) => {
    setForm({
      id: row.id, convenio_id: row.convenio_id, unidade_id: row.unidade_id || '',
      codigo_procedimento: row.codigo_procedimento, papel: row.papel,
      codigo_prestador: row.codigo_prestador, escopo: row.escopo || '',
      vigencia_inicio: row.vigencia_inicio || '', vigencia_fim: row.vigencia_fim || '',
      evidencia: row.evidencia || '',
    })
    setModal(true)
  }
  const setField = (name, value) => setForm((current) => ({ ...current, [name]: value }))

  const salvar = async (event) => {
    event.preventDefault()
    if (!form.convenio_id || !form.codigo_procedimento || !form.codigo_prestador) {
      notify.error('Informe operadora, código TUSS e código do prestador.')
      return
    }
    setSaving(true)
    try {
      await salvarRegraPrestadorTiss(form)
      notify.success(form.id ? 'Regra atualizada.' : 'Regra cadastrada.')
      setModal(false)
      setForm(emptyForm)
      await carregar()
    } catch (error) {
      notify.error(error.message || 'Não foi possível salvar a regra.')
    } finally {
      setSaving(false)
    }
  }

  const desativar = async (row) => {
    if (!window.confirm('Desativar esta regra? Ela deixará de ser considerada na montagem dos próximos XMLs.')) return
    try {
      await desativarRegraPrestadorTiss(row.id)
      notify.success('Regra desativada. O histórico foi preservado.')
      await carregar()
    } catch (error) {
      notify.error(error.message || 'Não foi possível desativar a regra.')
    }
  }

  const formatDate = (value) => value ? new Date(`${value}T12:00:00`).toLocaleDateString('pt-BR') : 'Sem limite'
  const activeCount = regras.filter((row) => row.ativo).length

  return (
    <main className="min-h-screen space-y-6 bg-slate-50 p-4 text-slate-900 dark:bg-slate-950 dark:text-slate-100 md:p-7">
      <header className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-blue-600"><FileCode2 className="h-4 w-4" /> Clínica · TISS</div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Regras de montagem do XML</h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-500 dark:text-slate-400">Centralize as particularidades de cada operadora. As regras são aplicadas por procedimento TUSS, papel no XML, unidade e vigência contratual.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={buttonSecondary} onClick={() => void carregar()}><RefreshCw className="h-4 w-4" /> Atualizar</button>
          <button type="button" className={buttonPrimary} onClick={openNew}><Plus className="h-4 w-4" /> Nova regra</button>
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><div className="text-xs font-medium text-slate-500">Regras cadastradas</div><div className="mt-1 text-2xl font-bold tabular-nums">{regras.length}</div></div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30"><div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">Regras ativas</div><div className="mt-1 text-2xl font-bold tabular-nums text-emerald-800 dark:text-emerald-300">{activeCount}</div></div>
        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950/30"><div className="text-xs font-medium text-blue-700 dark:text-blue-400">Operadoras vinculadas</div><div className="mt-1 text-2xl font-bold tabular-nums text-blue-800 dark:text-blue-300">{new Set(regras.map((row) => row.convenio_id)).size}</div></div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-col gap-3 lg:flex-row">
          <label className="min-w-0 flex-1"><span className={labelClass}>Operadora / convênio</span><select className={fieldClass} value={convenioFiltro} onChange={(e) => setConvenioFiltro(e.target.value)}><option value="">Todas as operadoras</option>{conveniosOrdenados.map((row) => <option key={row.id} value={row.id}>{row.nome}</option>)}</select></label>
          <label className="min-w-0 flex-1"><span className={labelClass}>Unidade</span><select className={fieldClass} value={unidadeFiltro} onChange={(e) => setUnidadeFiltro(e.target.value)}><option value="">Todas as unidades</option>{unidades.map((row) => <option key={row.id} value={row.id}>{row.nome}</option>)}</select></label>
          <label className="min-w-0 flex-1"><span className={labelClass}>Pesquisar regra</span><div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" /><input className={fieldClass + ' pl-9'} value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="TUSS, prestador, operadora..." /></div></label>
        </div>

        <div className="mb-4 flex items-center gap-2 rounded-xl border border-blue-100 bg-blue-50 px-3 py-3 text-xs leading-relaxed text-blue-900 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-200">
          <ShieldCheck className="h-5 w-5 shrink-0" />
          <span><strong>Regra aplicada no XML:</strong> o TUSS define o escopo; o papel define o código do prestador enviado como origem, solicitante ou executante. A regra específica da unidade e a vigência prevalecem sobre a regra padrão do convênio.</span>
        </div>

        {loading ? <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500"><RefreshCw className="h-4 w-4 animate-spin" /> Carregando regras...</div> : filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 py-14 text-center dark:border-slate-700"><ClipboardList className="mx-auto h-8 w-8 text-slate-400" /><p className="mt-3 text-sm font-semibold">Nenhuma regra encontrada</p><p className="mt-1 text-xs text-slate-500">Cadastre a primeira regra para definir como a operadora recebe os dados do prestador.</p></div>
        ) : (
          <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm">
            <thead><tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500 dark:border-slate-800"><th className="px-3 py-3">Operadora / unidade</th><th className="px-3 py-3">Procedimento TUSS</th><th className="px-3 py-3">Papel XML</th><th className="px-3 py-3">Código prestador</th><th className="px-3 py-3">Escopo</th><th className="px-3 py-3">Vigência</th><th className="px-3 py-3">Status</th><th className="px-3 py-3 text-right">Ações</th></tr></thead>
            <tbody>{filtered.map((row) => <tr key={row.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800">
              <td className="px-3 py-3"><div className="font-semibold">{row.convenio_nome}</div><div className="text-xs text-slate-500">{row.unidade_nome || 'Todas as unidades (padrão)'}</div></td>
              <td className="px-3 py-3 font-mono font-semibold">{row.codigo_procedimento}</td>
              <td className="px-3 py-3">{row.papel}</td><td className="px-3 py-3 font-mono">{row.codigo_prestador}</td>
              <td className="px-3 py-3"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold dark:bg-slate-800">{row.escopo || 'Padrão'}</span></td>
              <td className="px-3 py-3 text-xs">{formatDate(row.vigencia_inicio)} – {formatDate(row.vigencia_fim)}</td>
              <td className="px-3 py-3"><span className={row.ativo ? 'rounded-full bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' : 'rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-500'}>{row.ativo ? 'Ativa' : 'Inativa'}</span></td>
              <td className="px-3 py-3"><div className="flex justify-end gap-1"><button type="button" title="Editar regra" className="rounded-lg p-2 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950" onClick={() => openEdit(row)}><Edit3 className="h-4 w-4" /></button>{row.ativo && <button type="button" title="Desativar regra" className="rounded-lg p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950" onClick={() => void desativar(row)}><ToggleLeft className="h-4 w-4" /></button>}</div></td>
            </tr>)}</tbody>
          </table></div>
        )}
      </section>

      <section className="grid gap-3 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><h2 className="flex items-center gap-2 text-sm font-bold"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> Regras independentes por operadora</h2><p className="mt-2 text-xs leading-relaxed text-slate-500">Cada convênio mantém seus próprios códigos, classificações e evidências. Operadoras diferentes não compartilham regras automaticamente, mesmo quando usam o mesmo padrão TISS.</p></div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/20"><h2 className="flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-200"><AlertCircle className="h-4 w-4" /> Segurança de alteração</h2><p className="mt-2 text-xs leading-relaxed text-amber-800 dark:text-amber-300">As alterações são restritas ao administrador da organização e registradas em histórico. Desativar uma regra preserva os dados para auditoria.</p></div>
      </section>

      {modal && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget) setModal(false) }}>
        <form onSubmit={salvar} className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl dark:bg-slate-900 md:p-6">
          <div className="mb-5 flex items-start justify-between"><div><h2 className="text-xl font-bold">{form.id ? 'Editar regra XML' : 'Nova regra XML'}</h2><p className="mt-1 text-xs text-slate-500">Identificação do prestador por procedimento e operadora.</p></div><button type="button" className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => setModal(false)}><X className="h-5 w-5" /></button></div>
          <div className="grid gap-4 md:grid-cols-2">
            <label><span className={labelClass}>Operadora / convênio *</span><select required className={fieldClass} value={form.convenio_id} onChange={(e) => setField('convenio_id', e.target.value)}><option value="">Selecione</option>{conveniosOrdenados.map((row) => <option key={row.id} value={row.id}>{row.nome}</option>)}</select></label>
            <label><span className={labelClass}>Unidade</span><select className={fieldClass} value={form.unidade_id} onChange={(e) => setField('unidade_id', e.target.value)}><option value="">Todas as unidades (padrão)</option>{unidades.map((row) => <option key={row.id} value={row.id}>{row.nome}</option>)}</select></label>
            <label><span className={labelClass}>Código do procedimento TUSS *</span><input required inputMode="numeric" pattern="[0-9]{1,40}" className={fieldClass} value={form.codigo_procedimento} onChange={(e) => setField('codigo_procedimento', e.target.value.replace(/\D/g, ''))} placeholder="Ex.: 84250895" /></label>
            <label><span className={labelClass}>Papel no XML *</span><select className={fieldClass} value={form.papel} onChange={(e) => setField('papel', e.target.value)}><option value="ORIGEM">Origem / contratado</option><option value="SOLICITANTE">Solicitante</option><option value="EXECUTANTE">Executante</option></select></label>
            <label><span className={labelClass}>Código do prestador na operadora *</span><input required className={fieldClass} value={form.codigo_prestador} onChange={(e) => setField('codigo_prestador', e.target.value)} placeholder="Ex.: 56509" /></label>
            <label><span className={labelClass}>Classificação do procedimento</span><select className={fieldClass} value={form.escopo} onChange={(e) => setField('escopo', e.target.value)}><option value="">Não definir</option><option value="CONSULTA">Consulta</option><option value="TERAPIA">Terapia</option><option value="SP_SADT">SP/SADT</option><option value="INTERNACAO">Internação</option></select></label>
            <label><span className={labelClass}>Início da vigência</span><input type="date" className={fieldClass} value={form.vigencia_inicio} onChange={(e) => setField('vigencia_inicio', e.target.value)} /></label>
            <label><span className={labelClass}>Fim da vigência</span><input type="date" className={fieldClass} value={form.vigencia_fim} onChange={(e) => setField('vigencia_fim', e.target.value)} /></label>
            <label className="md:col-span-2"><span className={labelClass}>Evidência / observação</span><textarea rows={3} className={fieldClass} value={form.evidencia} onChange={(e) => setField('evidencia', e.target.value)} placeholder="Documento, orientação da operadora, XML de referência ou justificativa..." /></label>
          </div>
          <div className="mt-6 flex flex-col-reverse justify-end gap-2 sm:flex-row"><button type="button" className={buttonSecondary} onClick={() => setModal(false)}>Cancelar</button><button type="submit" disabled={saving} className={buttonPrimary}><Save className="h-4 w-4" />{saving ? 'Salvando...' : 'Salvar regra'}</button></div>
        </form>
      </div>}
    </main>
  )
}
