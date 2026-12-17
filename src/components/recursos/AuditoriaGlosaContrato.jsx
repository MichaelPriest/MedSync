import AssistenteRecursoGlosa from './AssistenteRecursoGlosa'
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase/client'
import { inputAuditoriaGlosa, referenciaContratual } from '../../utils/auditoriaGlosaContrato'

const moeda = n => n === undefined || n === null ? '—' : Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const unique = values => [...new Set(values.filter(Boolean))]
const SELECT_ITEM = 'id,tabela_id,codigo_origem,categoria,ativo,valor_base,multiplicador_padrao,clinica_tabela_depara_tuss(tabela_tuss,codigo_tuss,vigencia_inicio,vigencia_fim,ativo)'

async function carregarReferencias(tenantId, convenioId, inputs) {
  const { data: contracts, error } = await supabase.from('clinica_contratos_precificacao')
    .select('id,nome,convenio_id,unidade_id,status,vigencia_inicio,vigencia_fim,clinica_regras_precificacao(ativo),clinica_contrato_tabelas_precificacao(tabela_id,escopo_categoria,ajuste_percentual,vigencia_inicio,vigencia_fim,clinica_tabelas_precificacao(id,nome,tipo,metodo_calculo,status,vigencia_inicio,vigencia_fim,clinica_regras_precificacao(ativo)))')
    .eq('tenant_id', tenantId).eq('convenio_id', convenioId).eq('status','ativo')
  if (error) throw error
  const tabelaIds = unique((contracts || []).flatMap(c => (c.clinica_contrato_tabelas_precificacao || []).map(t => t.tabela_id)))
  const codes = unique(inputs.flatMap(({ codigo }) => codigo ? [codigo, codigo.replace(/^0+(?=\d)/, ''), codigo.padStart(10, '0')] : []))
  if (!tabelaIds.length || !codes.length) return { contracts: contracts || [], items: [] }
  const items = new Map()
  for (let i = 0; i < codes.length; i += 50) {
    const group = codes.slice(i, i + 50)
    const [origins, mapping] = await Promise.all([
      supabase.from('clinica_tabela_itens_precificacao').select(SELECT_ITEM)
        .eq('tenant_id', tenantId).in('tabela_id', tabelaIds).in('codigo_origem', group).eq('ativo', true),
      supabase.from('clinica_tabela_depara_tuss').select('item_id').eq('tenant_id', tenantId)
        .in('tabela_id', tabelaIds).in('codigo_tuss', group).eq('ativo', true)
    ])
    if (origins.error || mapping.error) throw origins.error || mapping.error
    if (origins.data?.length >= 1000 || mapping.data?.length >= 1000) throw new Error('Consulta de tarifas excedeu o limite; refine o lote.')
    for (const item of origins.data || []) items.set(item.id, item)
    const ids = unique((mapping.data || []).map(row => row.item_id)).filter(id => !items.has(id))
    for (let j = 0; j < ids.length; j += 50) {
      const response = await supabase.from('clinica_tabela_itens_precificacao').select(SELECT_ITEM)
        .eq('tenant_id', tenantId).in('tabela_id', tabelaIds).in('id', ids.slice(j, j + 50)).eq('ativo',true)
      if (response.error) throw response.error
      for (const item of response.data || []) items.set(item.id, item)
    }
  }
  return { contracts: contracts || [], items: [...items.values()] }
}

export default function AuditoriaGlosaContrato({ conciliacao, glosas, onAplicarSugestao }) {
  const { tenant_id: tenantId, convenio_id: convenioId, unidade_id: unidadeId, data_competencia: competencia } = conciliacao || {}
  const inputs = useMemo(() => glosas.filter(g => !g.data_aceite && g.status !== 'aceita' && g.possui_recurso !== true)
    .map(g => inputAuditoriaGlosa(g, competencia)), [glosas, competencia])
  const [state, setState] = useState({ loading: false, rows: [], error: '' })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let current = true
    if (!tenantId || !convenioId || !inputs.length) return
    setState({ loading: true, rows: [], error: '' })
    carregarReferencias(tenantId, convenioId, inputs).then(({ contracts, items }) => {
      if (!current) return
      const rows = inputs.map(input => referenciaContratual(input, { convenio_id: convenioId, unidade_id: unidadeId }, contracts, items))
      setState({ loading: false, rows, error: '' })
    }).catch(e => {
      if (current) setState({ loading: false, rows: [], error: e.message || 'Não foi possível consultar os contratos.' })
    })
    return () => { current = false }
  }, [tenantId, convenioId, unidadeId, inputs, attempt])
  if (!inputs.length || !tenantId || !convenioId) return null
  const rowsById = new Map(state.rows.map(row => [row.id, row]))
  const assistantRows = inputs.map(input => !state.loading && !state.error && rowsById.has(input.id) ? rowsById.get(input.id) : input)
  const compared = state.rows.filter(r => r.status === 'comparado').length
  return (
    <details className="mb-4 rounded-lg border border-sky-200 bg-white" open>
      <summary className="cursor-pointer px-3 py-3 font-medium text-sm text-sky-900">
        Auditoria contratual de glosas {state.loading ? '· Consultando…' : `· ${compared}/${inputs.length} comparados`}
      </summary>
      <div className="border-t p-3 space-y-3">
        <p className="text-xs text-gray-600">Comparação consultiva por convênio, unidade, vigência e procedimento. Não aceita glosas nem gera recursos automaticamente. Tarifa indicativa não confirma direito ao recebimento.</p>
        {state.error && <p role="alert" className="text-xs text-red-700">{state.error} <button type="button" className="underline" onClick={() => setAttempt(n => n + 1)}>Tentar novamente</button></p>}
        {state.loading && <p role="status" className="text-xs text-gray-500">Verificando contratos e tarifas…</p>}
        {!state.loading && <AssistenteRecursoGlosa rows={assistantRows} glosas={glosas} onAplicar={onAplicarSugestao} />}
        {!state.loading && !state.error && state.rows.length > 0 && <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-sky-50 text-gray-700"><tr>
              <th className="p-2">Procedimento / glosa</th><th className="p-2">Informado</th><th className="p-2">Liberado</th><th className="p-2">Glosado</th><th className="p-2">Tarifa unitária</th><th className="p-2">Total contrato</th><th className="p-2">Análise</th>
            </tr></thead>
            <tbody>{state.rows.map(row => <tr key={row.id} className="border-t align-top">
              <td className="p-2 min-w-[140px]"><div className="font-medium">{row.codigo || 'Sem código'}</div><div>{row.descricao}</div><div className="text-red-700">Glosa {row.codigoGlosa || '—'}</div><div className="text-gray-500 break-all">Guia {row.guia || '—'}</div></td>
              <td className="p-2 whitespace-nowrap">{moeda(row.informado)}</td><td className="p-2 whitespace-nowrap">{moeda(row.liberado)}</td><td className="p-2 whitespace-nowrap">{moeda(row.glosa)}</td>
              <td className="p-2 whitespace-nowrap">{moeda(row.valorUnitario)}</td><td className="p-2 whitespace-nowrap">{moeda(row.valorContratado)}</td>
              <td className="p-2 min-w-[180px]"><div className={row.status === 'comparado' ? 'text-sky-700 font-medium' : 'text-amber-700 font-medium'}>{row.status === 'comparado' ? 'Comparado' : row.status === 'referencia' ? 'Referência indicativa' : 'Pendente'}</div><div>{row.motivo}</div>{row.contrato && <div className="mt-1 text-gray-500">{row.contrato}</div>}</td>
            </tr>)}</tbody>
          </table>
        </div>}
      </div>
    </details>
  )
}
