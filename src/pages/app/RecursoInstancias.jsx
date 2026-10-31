import MedSyncIcon from '../../components/ui/MedSyncIcon'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, FileText, RefreshCw, ShieldCheck } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { notify } from '../../lib/notify'
import { carregarCicloFinanceiroClinica } from '../../services/clinicaCicloFinanceiroService'
import RecursoInstanciaDocumentos from '../../components/recursos/RecursoInstanciaDocumentos'
import { baixarDossiePdf } from '../../utils/recursoInstanciaDossie'
import { conferirDadosTissReanalise } from '../../utils/recursoInstanciaTissPreflight'
import { calcularElegibilidadeReanalise, consolidarInstancias, nomeInstancia } from '../../utils/recursoInstancias'
import { resolverRegraReanalise, verificarPrazoReanalise } from '../../utils/prazoRecursoInstancias'

const moeda = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const hoje = () => { const date = new Date(); return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10) }
const resultado = (s) => ({ rascunho: 'Rascunho', protocolado: 'Protocolado', deferido: 'Deferido', parcialmente_deferido: 'Parcialmente deferido', indeferido: 'Indeferido' })[s] || s
const botao = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50'
const campo = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900'

export default function RecursoInstancias() {
  const { tenantAtual } = useTenant()
  const { profile } = useAuth()
  const { pathname } = useLocation()
  const clinica = pathname.startsWith('/clinica/')
  const admin = ['admin_grupo', 'admin'].includes(profile?.role)
  const [recursos, setRecursos] = useState([])
  const [instancias, setInstancias] = useState([])
  const [regras, setRegras] = useState([])
  const [glosas, setGlosas] = useState({})
  const [eventos, setEventos] = useState([])
  const [carregando, setCarregando] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [gerandoDossie, setGerandoDossie] = useState('')
  const [erro, setErro] = useState('')
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState('todos')
  const [form, setForm] = useState(null)

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setCarregando(true)
    setErro('')
    try {
      const [base, etapas, regrasDb] = await Promise.all([
        clinica
          ? carregarCicloFinanceiroClinica({ tenantId: tenantAtual.id }).then((ciclo) => {
            const guiasClinica = new Set((ciclo.guiasConciliacao || []).map((guia) => guia.id))
            const glosasClinica = new Set((ciclo.glosas || [])
              .filter((glosa) => guiasClinica.has(glosa.guia_tiss_id)).map((glosa) => glosa.id))
            return {
              data: (ciclo.recursos || []).filter((recurso) =>
                guiasClinica.has(recurso.guia_tiss_id) || glosasClinica.has(recurso.glosa_id))
                .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))).slice(0, 500),
              error: null,
            }
          })
          : supabase.from('recursos')
            .select('id,glosa_id,conciliacao_id,guia_tiss_id,numero_protocolo,numero_protocolo_origem,data_resposta,status,valor_solicitado,valor_deferido,valor_indeferido,metadata,created_at')
            .eq('tenant_id', tenantAtual.id)
            .order('created_at', { ascending: false }).limit(500),
        supabase.from('recurso_instancias').select('*')
          .eq('tenant_id', tenantAtual.id).order('created_at', { ascending: false }).limit(1000),
        supabase.from('recurso_instancia_regras').select('id,convenio_id,unidade_id,instancia,permitido,prazo_dias,canal')
          .eq('tenant_id', tenantAtual.id).limit(2000),
      ])
      if (base.error) throw base.error
      if (etapas.error) throw etapas.error
      if (regrasDb.error) throw regrasDb.error
      const rows = base.data || []
      const ids = [...new Set(rows.map((r) => r.glosa_id).filter(Boolean))]
      let map = {}
      // Consultas em blocos para não exceder limites de parâmetros/URL da API.
      for (let i = 0; i < ids.length; i += 100) {
        const resp = await supabase.from('glosas')
          .select('id,codigo_glosa,descricao,valor,status,data_aceite,convenio_id,unidade_id,guia_tiss_id,metadata').eq('tenant_id', tenantAtual.id)
          .in('id', ids.slice(i, i + 100))
        if (resp.error) throw resp.error
        for (const row of resp.data || []) map[row.id] = row
      }
      setRecursos(rows)
      const idsRecursosVisiveis = new Set(rows.map((item) => item.id))
      setInstancias((etapas.data || []).filter((item) => idsRecursosVisiveis.has(item.recurso_original_id)))
      setGlosas(map)
      setRegras(regrasDb.data || [])
    } catch (e) {
      setErro(e.message || 'Erro ao carregar as contestações.')
    } finally {
      setCarregando(false)
    }
  }, [tenantAtual?.id, clinica])

  useEffect(() => { carregar() }, [carregar])

  const porRecurso = useMemo(() => {
    const mapa = new Map()
    for (const item of instancias) {
      const lista = mapa.get(item.recurso_original_id) || []
      lista.push(item)
      mapa.set(item.recurso_original_id, lista.sort((a, b) => a.instancia - b.instancia))
    }
    return mapa
  }, [instancias])

  const listagem = useMemo(() => recursos
    .filter((recurso) => {
      const lista = porRecurso.get(recurso.id) || []
      if (!lista.length && !['indeferido', 'parcialmente_deferido'].includes(recurso.status)) return false
      if (filtro === 'pendentes' && !calcularElegibilidadeReanalise({ recurso, glosa: glosas[recurso.glosa_id], instancias: lista }).proxima) return false
      if (filtro === 'replica' && !lista.some((r) => r.instancia === 2)) return false
      if (filtro === 'treplica' && !lista.some((r) => r.instancia === 3)) return false
      const termo = busca.trim().toLowerCase()
      if (!termo) return true
      const g = glosas[recurso.glosa_id] || {}
      return [recurso.numero_protocolo, recurso.id, g.codigo_glosa, g.descricao, recurso.metadata?.numero_guia_origem]
        .some((valor) => String(valor || '').toLowerCase().includes(termo))
    }), [recursos, porRecurso, filtro, busca, glosas])

  const abrirRascunho = (recurso) => {
    const el = calcularElegibilidadeReanalise({ recurso, glosa: glosas[recurso.glosa_id], instancias: porRecurso.get(recurso.id) || [] })
    if (!el.proxima) return
    const glosa = glosas[recurso.glosa_id] || {}
    const regra = resolverRegraReanalise({
      regras, convenioId: glosa.convenio_id, unidadeId: glosa.unidade_id, instancia: el.proxima,
    })
    setForm({
      tipo: 'rascunho', recursoId: recurso.id, instancia: el.proxima,
      instanciaAnteriorId: el.instanciaAnteriorId,
      saldo: el.saldo, valor: el.saldo.toFixed(2), canal: regra?.canal || 'portal', justificativa: '',
      regra,
    })
    setEventos([])
  }

  const abrirEtapa = async (item, tipo) => {
    setForm({
      tipo, instanciaId: item.id, recursoId: item.recurso_original_id,
      nome: nomeInstancia(item.instancia), protocolo: item.numero_protocolo || '',
      dataProtocolo: hoje(), dataCiencia: '', dataResposta: hoje(), deferido: '',
      indeferido: item.valor_contestado.toFixed(2), parecer: '',
      valor: item.valor_contestado,
      regra: resolverRegraReanalise({
        regras, convenioId: item.convenio_id, unidadeId: item.unidade_id, instancia: item.instancia,
      }),
      retornoAnterior: item.instancia === 3
        ? instancias.find((r) => r.id === item.instancia_anterior_id)?.data_resposta
        : recursos.find((r) => r.id === item.recurso_original_id)?.data_resposta,
    })
    const res = await supabase.from('recurso_instancia_eventos')
      .select('id,tipo,dados,created_at').eq('tenant_id', tenantAtual.id)
      .eq('instancia_id', item.id).order('created_at', { ascending: false }).limit(30)
    setEventos(res.data || [])
  }

  const verificarTiss = async (recurso, etapa) => {
    try {
      let guia = {}
      const guideId = recurso.guia_tiss_id || glosas[recurso.glosa_id]?.guia_tiss_id
      if (guideId) {
        const { data, error } = await supabase.from('guias_tiss')
          .select('id,numero_guia_prestador,numero_guia_operadora,numero_lote,numero_lote_prestador,data_inicio_fat,numero_protocolo')
          .eq('tenant_id', tenantAtual.id).eq('id', guideId).maybeSingle()
        if (error) throw error
        guia = data || {}
      }
      const resultado = conferirDadosTissReanalise({
        recurso, instancia: etapa, glosa: glosas[recurso.glosa_id] || {}, guia,
      })
      setForm({ tipo: 'tiss', nome: nomeInstancia(etapa.instancia), resultado })
      setEventos([])
    } catch (error) {
      notify.error(error.message || 'Falha ao conferir os dados TISS.')
    }
  }

  const exportarDossie = async (recurso, etapas) => {
    if (!etapas.length || !tenantAtual?.id || gerandoDossie) return
    setGerandoDossie(recurso.id)
    try {
      const evidencias = {}
      for (const etapa of etapas) {
        const { data, error } = await supabase.storage.from('recurso-instancias')
          .list(`${tenantAtual.id}/${etapa.id}`, {
            limit: 100, sortBy: { column: 'created_at', order: 'desc' },
          })
        if (error) throw error
        evidencias[etapa.id] = (data || []).filter((item) => item.id)
      }
      await baixarDossiePdf({
        recurso, glosa: glosas[recurso.glosa_id] || {}, instancias: etapas, evidencias,
      })
      notify.success('Dossiê administrativo gerado. Anexos privados devem ser apresentados separadamente.')
    } catch (e) {
      notify.error(e.message || 'Não foi possível gerar o dossiê.')
    } finally {
      setGerandoDossie('')
    }
  }

  const salvar = async (evento) => {
    evento.preventDefault()
    if (!form || salvando) return
    setSalvando(true)
    try {
      if (form.tipo === 'rascunho') {
        if (form.justificativa.trim().length < 20) throw new Error('Justificativa deve ter no mínimo 20 caracteres.')
        const valor = Number(form.valor)
        if (!Number.isFinite(valor) || valor <= 0 || valor > form.saldo) throw new Error('Valor deve ser positivo e limitado ao indeferimento.')
        const { error } = await supabase.from('recurso_instancias').insert({
          tenant_id: tenantAtual.id, recurso_original_id: form.recursoId,
          instancia: form.instancia, instancia_anterior_id: form.instanciaAnteriorId || null,
          valor_contestado: valor, canal: form.canal, justificativa: form.justificativa.trim(),
        })
        if (error) throw error
        notify.success('Rascunho criado. Confira o prazo e o canal da operadora antes do protocolo.')
      } else if (form.tipo === 'protocolo') {
        if (!form.protocolo.trim() || !form.dataProtocolo || !form.dataCiencia) {
          throw new Error('Protocolo, ciência da resposta anterior e data são obrigatórios.')
        }
        const prazo = verificarPrazoReanalise({
          regra: form.regra, ciencia: form.dataCiencia, protocolo: form.dataProtocolo,
          retornoAnterior: form.retornoAnterior,
        })
        if (!prazo.valido) throw new Error(prazo.motivo)
        const atual = instancias.find((r) => r.id === form.instanciaId)
        if (form.regra.canal !== atual?.canal) {
          throw new Error('O canal do rascunho não corresponde ao autorizado na regra da operadora.')
        }
        if (!form.confirmacao) throw new Error('Confirme que o protocolo foi efetivamente registrado junto à operadora.')
        const { data, error } = await supabase.from('recurso_instancias').update({
          status: 'protocolado', numero_protocolo: form.protocolo.trim(),
          data_protocolo: form.dataProtocolo, data_ciencia: form.dataCiencia,
        }).eq('tenant_id', tenantAtual.id).eq('id', form.instanciaId).eq('status', 'rascunho').select('id')
        if (error) throw error
        if (!data?.length) throw new Error('A contestação foi alterada por outro usuário. Atualize a listagem.')
        notify.success('Protocolo externo registrado com histórico de auditoria.')
      } else if (form.tipo === 'decisao') {
        const deferido = Number(form.deferido)
        const indeferido = Number(form.indeferido)
        if (!Number.isFinite(deferido) || !Number.isFinite(indeferido) || deferido < 0 || indeferido < 0 ||
          Math.round((deferido + indeferido) * 100) !== Math.round(form.valor * 100)) {
          throw new Error('A soma do deferido e indeferido deve corresponder ao valor contestado.')
        }
        if (!form.dataResposta || !form.parecer.trim()) throw new Error('Informe a data e o parecer da operadora.')
        const status = deferido === 0 ? 'indeferido' : indeferido === 0 ? 'deferido' : 'parcialmente_deferido'
        const { data, error } = await supabase.from('recurso_instancias').update({
          status, valor_deferido: deferido, valor_indeferido: indeferido,
          parecer_operadora: form.parecer.trim(), data_resposta: form.dataResposta,
        }).eq('tenant_id', tenantAtual.id).eq('id', form.instanciaId).eq('status', 'protocolado').select('id')
        if (error) throw error
        if (!data?.length) throw new Error('A contestação foi alterada por outro usuário. Atualize a listagem.')
        notify.success('Decisão registrada. Valores originais do faturamento foram preservados.')
      }
      setForm(null)
      setEventos([])
      await carregar()
    } catch (e) {
      notify.error(e.message || 'Não foi possível salvar.')
    } finally {
      setSalvando(false)
    }
  }

  return <div className="mx-auto max-w-7xl space-y-5 px-4 py-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Réplica e Tréplica de Glosas</h1>
        <p className="mt-1 text-sm text-slate-500">Recurso TISS original preservado. Nova contestação administrativa vinculada ao indeferimento.</p>
      </div>
      <div className="flex gap-2">
        <Link to={clinica ? "/clinica/glosas-recursos" : "/conciliacao/glosas-recursos"} className={botao}>Central de Glosas</Link>
        {admin && <Link to={clinica ? "/clinica/recursos/regras" : "/conciliacao/recursos/regras"} className={botao}>Regras por operadora</Link>}
        <button type="button" onClick={carregar} className={botao} disabled={carregando}><MedSyncIcon name="atualizar" size="sm" className="mr-1" />Atualizar</button>
      </div>
    </div>
    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0"/>
      <span><strong>Canal externo:</strong> a primeira versão permite apenas administradores criar e registrar as contestações; não envia XML de réplica/tréplica nem concede automaticamente uma nova instância. Confirme autorização contratual, prazo e protocolo na operadora antes de registrar o envio. Deferimento não comprova pagamento.</span>
    </div>
    <div className="flex flex-wrap gap-3">
      <input className={campo + ' max-w-sm'} placeholder="Buscar glosa, protocolo, guia ou recurso" value={busca} onChange={(e) => setBusca(e.target.value)}/>
      <select className={campo + ' max-w-xs'} value={filtro} onChange={(e) => setFiltro(e.target.value)}>
        <option value="pendentes">Com nova instância elegível</option>
        <option value="todos">Todos os indeferimentos</option>
        <option value="replica">Com réplica</option>
        <option value="treplica">Com tréplica</option>
      </select>
      <span className="self-center text-sm text-slate-500">{listagem.length} casos nesta consulta</span>
    </div>
    {erro && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{erro}<p className="mt-1">Verifique se a migration de instâncias foi aplicada e se o usuário possui acesso à organização.</p></div>}
    {carregando && <p className="text-sm text-slate-500">Carregando recursos...</p>}
    {!carregando && !erro && listagem.length === 0 && <div className="rounded-xl border bg-white p-8 text-center text-sm text-slate-500">Nenhum recurso corresponde aos filtros. A lista inicial inclui os 500 recursos mais recentes.</div>}
    {listagem.map((recurso) => {
      const etapas = porRecurso.get(recurso.id) || []
      const glosa = glosas[recurso.glosa_id] || {}
      const elegivel = calcularElegibilidadeReanalise({ recurso, glosa, instancias: etapas })
      const saldo = consolidarInstancias(recurso, etapas)
      return <section key={recurso.id} className="space-y-3 rounded-xl border bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="font-semibold text-slate-900">Glosa {glosa.codigo_glosa || '—'} · {glosa.descricao || 'Recurso de glosa'}</p>
            <p className="mt-1 text-xs text-slate-500">Protocolo original: {recurso.numero_protocolo || 'Não informado'} · Guia {recurso.metadata?.numero_guia_origem || recurso.metadata?.numero_guia || '—'}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {etapas.length > 0 && <button type="button" className={botao} disabled={Boolean(gerandoDossie)}
              onClick={() => void exportarDossie(recurso, etapas)}>
              {gerandoDossie === recurso.id ? 'Gerando PDF...' : 'Exportar dossiê PDF'}
            </button>}
            {admin && elegivel.proxima && <button type="button" className="rounded-lg bg-indigo-700 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-800" onClick={() => abrirRascunho(recurso)}>
              Criar {elegivel.proxima === 2 ? 'réplica' : 'tréplica'}
            </button>}
          </div>
        </div>
        <div className="grid gap-2 text-sm sm:grid-cols-3">
          <div className="rounded-lg bg-slate-50 p-3">Valor original<p className="font-semibold">{moeda(saldo.valor_original)}</p></div>
          <div className="rounded-lg bg-emerald-50 p-3">Deferimento acumulado administrativo<p className="font-semibold text-emerald-800">{moeda(saldo.deferido_acumulado)}</p></div>
          <div className="rounded-lg bg-amber-50 p-3">Saldo indeferido residual<p className="font-semibold text-amber-800">{moeda(saldo.indeferido_residual)}</p></div>
        </div>
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500"><FileText className="h-4 w-4"/>Histórico de instâncias</div>
          <div className="rounded-lg border p-3 text-sm">
            <div className="flex flex-wrap justify-between gap-2"><strong>1ª — Recurso inicial</strong><span>{resultado(recurso.status)}</span></div>
            <p className="text-xs text-slate-600">Contestado: {moeda(recurso.valor_solicitado)} · Deferido: {moeda(recurso.valor_deferido)} · Indeferido: {moeda(saldo.indeferido_original)}</p>
          </div>
          {etapas.map((item) => <div key={item.id} className="rounded-lg border border-indigo-100 bg-indigo-50/30 p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong>{item.instancia}ª — {nomeInstancia(item.instancia)}</strong>
              <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                {['deferido','indeferido','parcialmente_deferido'].includes(item.status) ? <CheckCircle2 className="h-4 w-4"/> : <ShieldCheck className="h-4 w-4"/>}
                {resultado(item.status)}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600">Contestado: {moeda(item.valor_contestado)} · Deferido: {moeda(item.valor_deferido)} · Indeferido: {moeda(item.valor_indeferido)}</p>
            <p className="mt-1 text-xs text-slate-600">Protocolo anterior: {item.protocolo_anterior || 'Não informado'} · Novo protocolo: {item.numero_protocolo || 'Pendente'}</p>
            <p className="mt-1 text-xs text-slate-600">Ciência: {item.data_ciencia || 'Pendente'} · Prazo contratual: {item.prazo_limite || 'A conferir'}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {admin && item.status === 'rascunho' && <button type="button" className={botao} onClick={() => abrirEtapa(item,'protocolo')}>Registrar protocolo externo</button>}
              {admin && item.status === 'protocolado' && <button type="button" className={botao} onClick={() => abrirEtapa(item,'decisao')}>Registrar resposta</button>}
              <button type="button" className={botao} onClick={() => void verificarTiss(recurso, item)}>Pré-checagem TISS</button>
              <button type="button" className={botao} onClick={() => abrirEtapa(item,'historico')}>Ver auditoria</button>
            </div>
            <RecursoInstanciaDocumentos instancia={item} tenantId={tenantAtual.id} podeAnexar={admin}/>
          </div>)}
        </div>
        {!elegivel.proxima && <p className="text-xs text-slate-500">{elegivel.motivo}</p>}
      </section>
    })}

    {form && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4" role="presentation">
      <div role="dialog" aria-modal="true" aria-label="Contestação de glosa" className="w-full max-w-xl space-y-4 rounded-2xl bg-white p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            {form.tipo === 'rascunho' ? 'Criar ' + nomeInstancia(form.instancia) : form.tipo === 'protocolo' ? 'Protocolo · ' + form.nome : form.tipo === 'decisao' ? 'Resposta · ' + form.nome : form.tipo === 'tiss' ? 'Pré-checagem TISS · ' + form.nome : 'Auditoria · ' + form.nome}
          </h2>
          <button type="button" className={botao} onClick={() => { setForm(null); setEventos([]) }}>Fechar</button>
        </div>
        {form.tipo === 'tiss' ? <div className="max-h-[70vh] space-y-3 overflow-y-auto">
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            Conferência documental preliminar, sem validação XSD, envio XML ou confirmação de reapresentação pela operadora.
          </p>
          <p className={form.resultado.completo ? 'text-sm font-semibold text-emerald-700' : 'text-sm font-semibold text-rose-700'}>
            {form.resultado.completo
              ? 'Campos básicos presentes: aguarda validação XSD e homologação da operadora.'
              : `${form.resultado.faltantes.length} campo(s) obrigatório(s) não identificado(s).`}
          </p>
          <div className="space-y-1">
            {form.resultado.campos.map((campo) => <div key={campo.id} className="flex flex-wrap items-start gap-2 rounded-lg border p-2 text-xs">
              <span className={campo.preenchido ? 'font-semibold text-emerald-700' : 'font-semibold text-rose-700'}>
                {campo.preenchido ? 'Identificado' : 'Ausente'}
              </span>
              <div className="min-w-0 flex-1"><p className="font-medium">{campo.nome}</p>
                <p className="break-all text-slate-500">{campo.valor || 'Exige conferência no cadastro/origem'}</p>
              </div>
            </div>)}
          </div>
          {form.resultado.observacoes.map((v) => <p key={v} className="text-xs text-slate-600">{v}</p>)}
        </div> : form.tipo === 'historico' ? <div className="max-h-80 space-y-2 overflow-y-auto">
          {eventos.length === 0 && <p className="text-sm text-slate-500">Sem eventos registrados ou sem permissão de leitura.</p>}
          {eventos.map((ev) => <div key={ev.id} className="rounded-lg border p-3 text-sm">
            <strong>{ev.tipo.replaceAll('_',' ')}</strong>
            <p className="text-xs text-slate-500">{new Date(ev.created_at).toLocaleString('pt-BR')} · {ev.dados?.status_anterior || 'Início'} → {ev.dados?.status_atual || '—'}</p>
          </div>)}
        </div> : <form onSubmit={salvar} className="space-y-3">
          {form.tipo === 'rascunho' && <>
            <p className="text-sm text-slate-600">Saldo indeferido elegível: <strong>{moeda(form.saldo)}</strong>. Preparação do rascunho não significa autorização de envio.</p>
            <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
              {form.regra
                ? form.regra.permitido
                  ? `Operadora configurada: ${form.regra.prazo_dias} dias corridos, canal ${form.regra.canal}. A ciência e a data serão validadas no protocolo.`
                  : 'A operadora possui regra que bloqueia esta instância. O rascunho não poderá ser protocolado.'
                : 'Sem regra da operadora: o rascunho poderá ser criado, mas não protocolado.'}
            </p>
            <label className="block text-sm font-semibold">Valor a contestar (R$)<input required type="number" min="0.01" max={form.saldo} step="0.01" className={campo} value={form.valor} onChange={(e) => setForm({ ...form, valor: e.target.value })}/></label>
            <label className="block text-sm font-semibold">Canal contratual a conferir<select className={campo} value={form.canal} onChange={(e) => setForm({ ...form, canal: e.target.value })}><option value="portal">Portal da operadora</option><option value="manual">Protocolo administrativo/manual</option></select></label>
            <label className="block text-sm font-semibold">Justificativa complementar<textarea required minLength={20} className={campo} rows={5} value={form.justificativa} onChange={(e) => setForm({ ...form, justificativa: e.target.value })} placeholder="Fundamente a nova contestação e cite os documentos..."/></label>
          </>}
          {form.tipo === 'protocolo' && <>
            <p className="text-sm text-amber-800">Confirme previamente com a operadora a aceitação desta instância e o cumprimento do prazo.</p>
            <label className="block text-sm font-semibold">Protocolo fornecido pela operadora<input required className={campo} value={form.protocolo} onChange={(e) => setForm({ ...form, protocolo: e.target.value })}/></label>
            <label className="block text-sm font-semibold">Data de ciência do indeferimento anterior<input required type="date" className={campo} value={form.dataCiencia} onChange={(e) => setForm({ ...form, dataCiencia: e.target.value })}/></label>
            <label className="block text-sm font-semibold">Data do protocolo<input required type="date" className={campo} value={form.dataProtocolo} onChange={(e) => setForm({ ...form, dataProtocolo: e.target.value })}/></label>
            <div className="rounded-lg bg-indigo-50 p-3 text-xs text-indigo-900">
              {(() => {
                const r = verificarPrazoReanalise({
                  regra: form.regra, ciencia: form.dataCiencia, protocolo: form.dataProtocolo,
                  retornoAnterior: form.retornoAnterior,
                })
                return <p><strong>{r.valido ? 'Prazo verificado' : 'Protocolo bloqueado'}:</strong> {r.motivo}
                  {r.limite ? ` Vencimento: ${r.limite}.` : ''}
                  {form.regra ? ` Canal autorizado: ${form.regra.canal}.` : ''}
                </p>
              })()}
            </div>
            <label className="flex items-start gap-2 text-xs text-slate-700">
              <input type="checkbox" required checked={Boolean(form.confirmacao)}
                onChange={(e) => setForm({ ...form, confirmacao: e.target.checked })}/>
              Confirmo que a operadora recebeu a contestação no canal contratado e informou este protocolo.
            </label>
          </>}
          {form.tipo === 'decisao' && <>
            <p className="text-sm text-slate-600">Resposta da operadora sobre {moeda(form.valor)}. Não altera o pagamento efetivo.</p>
            <label className="block text-sm font-semibold">Valor deferido (R$)<input required type="number" min="0" max={form.valor} step="0.01" className={campo} value={form.deferido} onChange={(e) => setForm({ ...form, deferido: e.target.value })}/></label>
            <label className="block text-sm font-semibold">Valor indeferido (R$)<input required type="number" min="0" max={form.valor} step="0.01" className={campo} value={form.indeferido} onChange={(e) => setForm({ ...form, indeferido: e.target.value })}/></label>
            <label className="block text-sm font-semibold">Data da resposta<input required type="date" className={campo} value={form.dataResposta} onChange={(e) => setForm({ ...form, dataResposta: e.target.value })}/></label>
            <label className="block text-sm font-semibold">Parecer e referência documental da operadora<textarea required className={campo} rows={4} value={form.parecer} onChange={(e) => setForm({ ...form, parecer: e.target.value })}/></label>
          </>}
          <div className="flex justify-end gap-2">
            <button type="button" className={botao} onClick={() => setForm(null)}>Cancelar</button>
            <button type="submit" disabled={salvando} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-50"><MedSyncIcon name="salvar" size="sm" className="mr-2" />{salvando ? 'Salvando...' : 'Salvar com auditoria'}</button>
          </div>
        </form>}
      </div>
    </div>}
  </div>
}
