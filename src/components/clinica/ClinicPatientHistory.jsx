import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, FileText, RefreshCw, Stethoscope, ExternalLink } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { useEntitlements } from '../../contexts/EntitlementsContext'
import { supabase } from '../../lib/supabase/client'
import { carregarProntuarioLongitudinalClinica } from '../../services/clinicaProntuarioService'
import { listarItensGuiaClinica, obterProfissionalLogadoClinica } from '../../services/clinicaTissRuntimeService'
import ClinicDataTable from './ClinicDataTable'
import { ClinicEmptyState, ClinicLoading, ClinicStatusBadge, clinicFieldClass, clinicSecondaryButtonClass } from './ClinicUI'

const sections = {
  prontuario: { feature: 'clinica_prontuario', label: 'Prontuário longitudinal', route: '/clinica/prontuario', icon: BookOpen },
  atendimentos: { feature: 'clinica_atendimentos', label: 'Histórico de atendimentos', route: '/clinica/atendimentos', icon: Stethoscope },
  guias: { feature: 'clinica_faturamento_tiss', label: 'Guias TISS', route: '/clinica/faturamento-tiss', icon: FileText },
}
const labels = {
  aberto: 'Aberto', em_atendimento: 'Em atendimento', aguardando_autorizacao: 'Aguardando autorização',
  pronto_faturar: 'Pronto para faturar', encerrado: 'Encerrado', cancelado: 'Cancelado',
  rascunho: 'Rascunho', pendencia: 'Pendente', pronta_envio: 'Liberada', em_lote: 'Em lote',
  enviada: 'Enviada', protocolada: 'Protocolada', processada: 'Processada', cancelada: 'Cancelada',
}
const tones = {
  aberto: 'sky', em_atendimento: 'sky', aguardando_autorizacao: 'amber', pronto_faturar: 'emerald',
  encerrado: 'emerald', cancelado: 'rose', rascunho: 'slate', pendencia: 'amber', pronta_envio: 'emerald',
  em_lote: 'violet', enviada: 'sky', protocolada: 'emerald', processada: 'emerald', cancelada: 'rose',
}
const date = (value) => value && !Number.isNaN(new Date(value).getTime()) ? new Date(value).toLocaleString('pt-BR') : '—'
const money = (value) => value == null ? '—' : Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const normalize = (value) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const statusBadge = (row) => <ClinicStatusBadge tone={tones[row.status] || 'slate'}>{labels[row.status] || row.status || '—'}</ClinicStatusBadge>

function GuideItems({ tenantId, guide }) {
  const [result, setResult] = useState({ loading: true, items: [], error: '' })
  useEffect(() => {
    let active = true
    setResult({ loading: true, items: [], error: '' })
    listarItensGuiaClinica({ tenantId, guiaId: guide.id })
      .then((items) => { if (active) setResult({ loading: false, items, error: '' }) })
      .catch((error) => { if (active) setResult({ loading: false, items: [], error: error.message || 'Falha ao carregar itens.' }) })
    return () => { active = false }
  }, [tenantId, guide.id])

  return (
    <section className="rounded-xl border border-blue-200 bg-blue-50/30 p-4">
      <h4 className="text-sm font-bold text-slate-900">Itens da guia {guide.numero_guia_prestador || '—'}</h4>
      <p className="mt-1 text-xs text-slate-600">Lote: {guide.numero_lote || '—'} · Protocolo: {guide.protocolo || '—'} · Total: {money(guide.valor_total)}</p>
      {result.error ? <p role="alert" className="mt-3 text-sm text-rose-700">{result.error}</p> : (
        <div className="mt-3">
          <ClinicDataTable data={result.items} loading={result.loading} minWidth="570px" pageSize={10}
            emptyTitle="Nenhum item cadastrado" emptyDescription="A guia não possui itens disponíveis para consulta."
            columns={[
              { key: 'codigo_tabela', header: 'Tabela', cell: (item) => String(item.codigo_tabela ?? '').padStart(2, '0') },
              { key: 'codigo_procedimento', header: 'Código' },
              { key: 'descricao', header: 'Descrição' },
              { key: 'quantidade', header: 'Qtd.' },
              { key: 'valor_unitario', header: 'Valor unitário', cell: (item) => money(item.valor_unitario) },
            ]} />
        </div>
      )}
    </section>
  )
}

export default function ClinicPatientHistory({ tab, tenantId, pacienteId, unidadeId }) {
  const { hasFeature } = useEntitlements()
  const { user, profile } = useAuth()
  const section = sections[tab]
  const allowed = Boolean(section && hasFeature(section.feature))
  const admin = profile?.role === 'admin_grupo' || profile?.is_tenant_admin === true
  const [result, setResult] = useState({ loading: true, rows: [], error: '' })
  const [refresh, setRefresh] = useState(0)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [selected, setSelected] = useState(null)

  useEffect(() => {
    let active = true
    if (!allowed || !tenantId || !pacienteId) return undefined
    setResult({ loading: true, rows: [], error: '' })
    setSelected(null)
    const load = async () => {
      if (tab === 'prontuario') {
        const data = await carregarProntuarioLongitudinalClinica({ tenantId, pacienteId })
        return data.timeline || []
      }
      if (tab === 'atendimentos') {
        const profissional = admin ? null : await obterProfissionalLogadoClinica({ tenantId, userId: user?.id || null })
        let query = supabase.from('clinica_atendimentos')
          .select('id,numero_atendimento,codigo_atendimento,data_entrada,data_saida,status,tipo_atendimento,tipo_cobranca,clinica_profissionais(nome,especialidade),convenios(nome),unidades(nome)')
          .eq('tenant_id', tenantId).eq('paciente_id', pacienteId)
          .order('data_entrada', { ascending: false })
        if (unidadeId) query = query.eq('unidade_id', unidadeId)
        if (profissional?.id) query = query.eq('profissional_id', profissional.id)
        const { data, error } = await query
        if (error) throw error
        return data || []
      }
      let query = supabase.from('clinica_guias_tiss')
        .select('id,numero_guia_prestador,numero_guia_operadora,numero_lote,protocolo,tipo_guia,versao_tiss,status,valor_total,created_at,convenios(nome),unidades(nome)')
        .eq('tenant_id', tenantId).eq('paciente_id', pacienteId)
        .order('created_at', { ascending: false })
      if (unidadeId) query = query.eq('unidade_id', unidadeId)
      const { data, error } = await query
      if (error) throw error
      return data || []
    }
    load()
      .then((rows) => { if (active) setResult({ loading: false, rows, error: '' }) })
      .catch((error) => { if (active) setResult({ loading: false, rows: [], error: error.message || 'Falha ao carregar registros.' }) })
    return () => { active = false }
  }, [allowed, tenantId, pacienteId, unidadeId, tab, refresh, admin, user?.id])

  const options = useMemo(() => [...new Set(result.rows.map((row) => tab === 'prontuario' ? row.kind : row.status).filter(Boolean))], [result.rows, tab])
  const rows = useMemo(() => {
    const term = normalize(search.trim())
    return result.rows.filter((row) => {
      if (status && (tab === 'prontuario' ? row.kind : row.status) !== status) return false
      const fields = tab === 'prontuario'
        ? [row.kind, row.title, row.detail, row.episodioCodigo, row.profissionalNome]
        : [row.numero_atendimento, row.codigo_atendimento, row.numero_guia_prestador, row.numero_guia_operadora,
          row.numero_lote, row.protocolo, row.tipo_guia, row.tipo_cobranca, labels[row.status], row.convenios?.nome, row.clinica_profissionais?.nome]
      return !term || fields.some((value) => normalize(value).includes(term))
    })
  }, [result.rows, search, status, tab])

  if (!allowed) return null
  const Icon = section.icon
  const columns = tab === 'atendimentos' ? [
    { key: 'numero_atendimento', header: 'Atendimento', cell: (row) => row.numero_atendimento || row.codigo_atendimento || '—' },
    { key: 'data_entrada', header: 'Entrada', cell: (row) => date(row.data_entrada) },
    { key: 'profissional', header: 'Profissional', sortValue: (row) => row.clinica_profissionais?.nome, cell: (row) => row.clinica_profissionais?.nome || '—' },
    { key: 'tipo_cobranca', header: 'Tipo', cell: (row) => row.tipo_cobranca || row.tipo_atendimento || '—' },
    { key: 'convenio', header: 'Convênio', sortValue: (row) => row.convenios?.nome, cell: (row) => row.convenios?.nome || '—' },
    { key: 'status', header: 'Status', cell: statusBadge },
    { key: 'data_saida', header: 'Encerramento', cell: (row) => date(row.data_saida) },
  ] : [
    { key: 'numero_guia_prestador', header: 'Guia prestador' },
    { key: 'tipo_guia', header: 'Tipo' },
    { key: 'convenio', header: 'Convênio', sortValue: (row) => row.convenios?.nome, cell: (row) => row.convenios?.nome || '—' },
    { key: 'numero_lote', header: 'Lote', cell: (row) => row.numero_lote || '—' },
    { key: 'status', header: 'Status', cell: statusBadge },
    { key: 'valor_total', header: 'Valor', cell: (row) => money(row.valor_total) },
    { key: 'acoes', header: 'Detalhes', sortable: false, cell: (row) => <button type="button" className="font-semibold text-blue-700 hover:underline" onClick={() => setSelected(row)}>Ver itens</button> },
  ]

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-base font-bold text-slate-900"><Icon className="h-5 w-5 text-blue-600" />{section.label}</h3>
          <p className="mt-1 text-xs text-slate-500">Consulta do paciente selecionado{tab !== 'prontuario' && unidadeId ? ' na unidade atual' : ''}. {result.loading ? 'Carregando...' : rows.length + ' registro(s) visível(is)'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={clinicSecondaryButtonClass} disabled={result.loading} onClick={() => setRefresh((value) => value + 1)}><RefreshCw className="h-4 w-4" />Atualizar</button>
          <Link className={clinicSecondaryButtonClass} to={section.route + '?paciente=' + encodeURIComponent(pacienteId)}><ExternalLink className="h-4 w-4" />Abrir módulo completo</Link>
        </div>
      </div>
      {result.error ? <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">Não foi possível consultar os registros: {result.error}</div> : result.loading ? <ClinicLoading label="Carregando informações do paciente..." /> : (
        <>
          <div className="grid gap-2 sm:grid-cols-[1fr_230px]">
            <input aria-label="Buscar registros do paciente" className={clinicFieldClass} placeholder="Buscar por código, descrição, profissional..." value={search} onChange={(event) => setSearch(event.target.value)} />
            <select aria-label="Filtrar registros do paciente" className={clinicFieldClass} value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">Todos os {tab === 'prontuario' ? 'tipos' : 'status'}</option>
              {options.map((value) => <option key={value} value={value}>{labels[value] || value}</option>)}
            </select>
          </div>
          {tab === 'prontuario' ? (
            rows.length ? <div className="space-y-2">{rows.map((row) => (
              <details key={row.id} className="rounded-xl border border-slate-200 bg-white p-3">
                <summary className="cursor-pointer">
                  <span className="font-semibold text-sm text-slate-900">{row.title || row.kind}</span>
                  <span className="ml-2 text-xs text-slate-500">{date(row.date)}</span>
                  <span className="ml-2"><ClinicStatusBadge tone={row.tone || 'slate'}>{row.kind}</ClinicStatusBadge></span>
                </summary>
                <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                  <p className="text-xs text-slate-500">{[row.episodioCodigo, row.profissionalNome, row.convenioNome].filter(Boolean).join(' · ')}</p>
                  {row.signed !== undefined && <ClinicStatusBadge tone={row.signed ? 'emerald' : 'amber'}>{row.signed ? 'Assinado' : 'Não assinado'}</ClinicStatusBadge>}
                  <p className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{row.detail || 'Sem detalhes adicionais.'}</p>
                </div>
              </details>
            ))}</div> : <ClinicEmptyState title="Nenhum registro clínico encontrado" description="Não há registros disponíveis para os filtros atuais." icon={BookOpen} />
          ) : <ClinicDataTable data={rows} columns={columns} minWidth="720px" pageSize={10} caption={section.label} emptyTitle="Nenhum registro encontrado" emptyDescription="Não há registros disponíveis para os filtros atuais." />}
          {tab === 'guias' && selected && <GuideItems key={selected.id} tenantId={tenantId} guide={selected} />}
        </>
      )}
    </section>
  )
}
