import { useMemo, useState } from 'react'
import { Banknote, CheckCircle2, FileUp, RefreshCw, Search, ShieldAlert, Undo2 } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import { sugerirVinculosBancarios } from '../../lib/operacao/conciliacaoBancaria'
import { detectarFormatoExtrato, parseCnabBancario, parseOfxBancario } from '../../lib/operacao/extratoBancario'

const dinheiro = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const parseValor = (value) => {
  const texto = String(value ?? '').trim().replace(/R\$/gi, '').replace(/\s/g, '')
  if (!texto) return 0
  if (texto.includes(',') && texto.includes('.')) return Number(texto.replace(/\./g, '').replace(',', '.')) || 0
  if (texto.includes(',')) return Number(texto.replace(',', '.')) || 0
  return Number(texto) || 0
}

const splitCsvLine = (line, separator) => {
  const values = []
  let current = ''
  let quoted = false
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i]
    if (char === '"') {
      if (quoted && line[i + 1] === '"') { current += '"'; i += 1 }
      else quoted = !quoted
    } else if (char === separator && !quoted) {
      values.push(current.trim())
      current = ''
    } else current += char
  }
  values.push(current.trim())
  return values.map((item) => item.replace(/^"|"$/g, ''))
}

export const parseCsvBancario = (text) => {
  const lines = String(text || '').split(/\r?\n/).filter((line) => line.trim())
  if (lines.length < 2) return []
  const separator = lines[0].includes(';') ? ';' : ','
  const header = splitCsvLine(lines[0], separator).map((item) => item.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim())
  const indexOf = (...names) => header.findIndex((item) => names.includes(item))
  const iData = indexOf('data', 'data movimento', 'data_movimento')
  const iValor = indexOf('valor', 'credito', 'valor credito', 'valor_credito')
  const iDesc = indexOf('descricao', 'historico', 'lancamento', 'descricao movimento')
  const iDoc = indexOf('documento', 'doc', 'numero documento')
  if (iData < 0 || iValor < 0) return []

  return lines.slice(1).map((line, index) => {
    const cols = splitCsvLine(line, separator)
    return {
      id: `csv-${index + 1}`,
      data: cols[iData] || '',
      valor: parseValor(cols[iValor]),
      descricao: iDesc >= 0 ? cols[iDesc] : '',
      documento: iDoc >= 0 ? cols[iDoc] : '',
      origem: 'CSV',
    }
  }).filter((item) => item.data && item.valor > 0)
}

export default function ConciliacaoBancaria() {
  const { tenantAtual } = useTenant()
  const [movimentos, setMovimentos] = useState([])
  const [conciliacoes, setConciliacoes] = useState([])
  const [loading, setLoading] = useState(false)
  const [busca, setBusca] = useState('')
  const [arquivoInfo, setArquivoInfo] = useState(null)
  const [revisoes, setRevisoes] = useState({})
  const [auditoriaLocal, setAuditoriaLocal] = useState([])

  const carregarConciliacoes = async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    const { data, error } = await supabase.from('conciliacoes')
      .select('id,numero_lote,protocolo,valor_cobrado,valor_pago,valor_glosa,valor_tributos,data_pagamento,data_pagamento_realizada,updated_at,convenios(nome)')
      .eq('tenant_id', tenantAtual.id)
      .order('updated_at', { ascending: false })
      .limit(1000)
    if (error) console.error('Erro ao carregar conciliações para comparação bancária:', error)
    setConciliacoes(data || [])
    setLoading(false)
  }

  const handleArquivo = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    const text = await file.text()
    const formato = detectarFormatoExtrato(file.name, text)
    const parsed = formato === 'OFX' ? parseOfxBancario(text) : formato === 'CNAB' ? parseCnabBancario(text) : parseCsvBancario(text)
    setMovimentos(parsed)
    setArquivoInfo({ nome: file.name, formato, quantidade: parsed.length })
    setRevisoes({})
    setAuditoriaLocal([])
    if (!conciliacoes.length) await carregarConciliacoes()
  }

  const resultados = useMemo(() => sugerirVinculosBancarios({ movimentos, conciliacoes }), [movimentos, conciliacoes])
  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    if (!termo) return resultados
    return resultados.filter((item) => [item.movimento?.descricao, item.movimento?.documento, item.movimento?.valor, item.status].some((value) => String(value || '').toLowerCase().includes(termo)))
  }, [resultados, busca])

  const revisarLocalmente = (movimento, conciliacaoId, acao) => {
    const anterior = revisoes[movimento.id] || null
    const proximo = acao === 'desfazer' ? null : { conciliacaoId, acao, data: new Date().toISOString() }
    setRevisoes((prev) => {
      const next = { ...prev }
      if (!proximo) delete next[movimento.id]
      else next[movimento.id] = proximo
      return next
    })
    setAuditoriaLocal((prev) => [...prev, {
      id: `${movimento.id}-${Date.now()}`,
      movimentoId: movimento.id,
      valor: movimento.valor,
      acao,
      conciliacaoId: conciliacaoId || anterior?.conciliacaoId || null,
      data: new Date().toISOString(),
      persistido: false,
    }])
  }

  const fortes = resultados.filter((item) => item.status === 'sugestao_forte').length
  const revisao = resultados.filter((item) => item.status === 'revisao_manual').length
  const semMatch = resultados.filter((item) => item.status === 'sem_correspondencia').length

  return <div className="min-h-screen bg-gray-50 p-4 md:p-6">
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Conciliação Bancária</h1>
          <p className="mt-1 text-sm text-gray-500">Importe créditos bancários e compare com conciliações. Nesta etapa o MedSync apenas sugere e revisa localmente; nenhum pagamento é alterado.</p>
        </div>
        <button type="button" onClick={carregarConciliacoes} className="inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Atualizar base</button>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4"><p className="text-xs font-medium uppercase tracking-wide text-emerald-600">Sugestões fortes</p><p className="mt-1 text-3xl font-bold text-emerald-700">{fortes}</p></div>
        <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4"><p className="text-xs font-medium uppercase tracking-wide text-amber-600">Revisão manual</p><p className="mt-1 text-3xl font-bold text-amber-700">{revisao}</p></div>
        <div className="rounded-2xl border border-gray-200 bg-white p-4"><p className="text-xs font-medium uppercase tracking-wide text-gray-500">Sem correspondência</p><p className="mt-1 text-3xl font-bold text-gray-800">{semMatch}</p></div>
        <div className="rounded-2xl border border-sky-100 bg-sky-50 p-4"><p className="text-xs font-medium uppercase tracking-wide text-sky-600">Revisados nesta sessão</p><p className="mt-1 text-3xl font-bold text-sky-700">{Object.keys(revisoes).length}</p></div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
        <div className="space-y-4">
          <div className="rounded-2xl border bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2"><FileUp className="h-5 w-5 text-sky-600" /><h2 className="font-semibold text-gray-900">Importar extrato</h2></div>
            <p className="mt-2 text-xs text-gray-500">Formatos aceitos nesta versão de desenvolvimento: CSV, OFX, CNAB 240 e CNAB 400.</p>
            <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-300 p-6 text-center hover:border-sky-400">
              <Banknote className="h-8 w-8 text-gray-400" />
              <span className="mt-2 text-sm font-medium text-gray-700">Selecionar extrato bancário</span>
              <input type="file" accept=".csv,.ofx,.ret,.cnab,text/csv,application/x-ofx" onChange={handleArquivo} className="hidden" />
            </label>
            {arquivoInfo && <div className="mt-3 rounded-xl bg-gray-50 p-3 text-xs text-gray-600"><strong>{arquivoInfo.nome}</strong><br />Formato: {arquivoInfo.formato} · {arquivoInfo.quantidade} crédito(s) válido(s)</div>}
            <div className="mt-4 rounded-xl bg-sky-50 p-3 text-xs text-sky-700"><ShieldAlert className="mr-1 inline h-4 w-4" />As confirmações desta tela são apenas de revisão local. Persistência e alteração financeira permanecem desabilitadas.</div>
          </div>

          <div className="rounded-2xl border bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-gray-900">Auditoria da sessão</h2>
            <p className="mt-1 text-xs text-gray-500">Registro temporário das decisões feitas nesta tela, sem gravação no banco.</p>
            <div className="mt-3 max-h-56 space-y-2 overflow-y-auto">
              {auditoriaLocal.slice().reverse().map((item) => <div key={item.id} className="rounded-lg bg-gray-50 p-2 text-xs text-gray-600"><strong>{item.acao === 'confirmar' ? 'Vínculo confirmado para revisão' : item.acao === 'rejeitar' ? 'Sugestão rejeitada' : 'Revisão desfeita'}</strong><br />{dinheiro(item.valor)} · {new Date(item.data).toLocaleString('pt-BR')}</div>)}
              {!auditoriaLocal.length && <p className="text-xs text-gray-400">Nenhuma decisão nesta sessão.</p>}
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar movimento" className="w-full rounded-xl border bg-white py-2.5 pl-9 pr-3 text-sm shadow-sm outline-none focus:border-sky-500" /></div>
          {filtrados.map((item) => {
            const forte = item.status === 'sugestao_forte'
            const sugestao = item.melhor_sugestao || item.sugestoes?.[0]
            const conc = sugestao ? conciliacoes.find((row) => row.id === sugestao.conciliacao_id) : null
            const decisao = revisoes[item.movimento.id]
            return <div key={item.movimento.id} className="rounded-2xl border bg-white p-4 shadow-sm">
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2"><p className="font-semibold text-gray-900">{dinheiro(item.movimento.valor)}</p><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${forte ? 'bg-emerald-100 text-emerald-700' : item.status === 'revisao_manual' ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 text-gray-600'}`}>{forte ? 'Sugestão forte' : item.status === 'revisao_manual' ? 'Revisar' : 'Sem correspondência'}</span><span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs text-sky-700">{item.movimento.origem || 'CSV'}</span></div>
                    <p className="mt-1 text-sm text-gray-600">{item.movimento.descricao || 'Sem descrição'} · {item.movimento.data}</p>
                    {conc && <p className="mt-2 text-xs text-gray-500">Possível vínculo: {conc.convenios?.nome || 'Convênio'} · Lote {conc.numero_lote || '—'} · Protocolo {conc.protocolo || '—'} · score {sugestao.score}</p>}
                  </div>
                  {forte && !decisao && <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-500" />}
                </div>
                {conc && !decisao && <div className="flex flex-wrap gap-2 border-t pt-3"><button type="button" onClick={() => revisarLocalmente(item.movimento, conc.id, 'confirmar')} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700">Confirmar para revisão</button><button type="button" onClick={() => revisarLocalmente(item.movimento, conc.id, 'rejeitar')} className="rounded-lg border px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">Rejeitar sugestão</button></div>}
                {decisao && <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl p-3 text-xs ${decisao.acao === 'confirmar' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}><span>{decisao.acao === 'confirmar' ? 'Vínculo marcado como confirmado para revisão. Nenhum pagamento foi alterado.' : 'Sugestão rejeitada nesta sessão.'}</span><button type="button" onClick={() => revisarLocalmente(item.movimento, decisao.conciliacaoId, 'desfazer')} className="inline-flex items-center gap-1 font-medium"><Undo2 className="h-3.5 w-3.5" />Desfazer</button></div>}
              </div>
            </div>
          })}
          {!movimentos.length && <div className="rounded-2xl border bg-white p-10 text-center text-sm text-gray-500">Importe CSV, OFX ou CNAB para iniciar a comparação bancária.</div>}
        </div>
      </div>
    </div>
  </div>
}
