import { useEffect, useMemo, useState } from 'react'
import { CreditCard, FlaskConical, Loader2, RefreshCw, SearchCheck, ShieldCheck } from 'lucide-react'
import { notify } from '../../lib/notify'
import { integracaoTissService } from '../../services/integracaoTissService'
import {
  competenciaTissDaConciliacao,
  listarProtocolosPendentesTiss,
} from '../../services/tissProtocolosPendentesService'

const dinheiro = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const operadoraDo = (item) => Array.isArray(item?.convenios) ? item.convenios[0] : item?.convenios

export default function ConsultaProtocolosPendentesTiss({ tenantId, onConsultaConcluida }) {
  const [itens, setItens] = useState([])
  const [selecionadoId, setSelecionadoId] = useState('')
  const [loading, setLoading] = useState(true)
  const [consultando, setConsultando] = useState('')
  const [resultado, setResultado] = useState(null)

  const carregar = async () => {
    if (!tenantId) {
      setItens([])
      setSelecionadoId('')
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const rows = await listarProtocolosPendentesTiss({ tenantId })
      setItens(rows)
      setSelecionadoId((atual) => rows.some((item) => item.id === atual) ? atual : (rows[0]?.id || ''))
    } catch (error) {
      console.error('Erro ao listar protocolos pendentes TISS:', error)
      notify.error(error?.message || 'Não foi possível listar os protocolos pendentes.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId])

  const selecionado = useMemo(
    () => itens.find((item) => item.id === selecionadoId) || null,
    [itens, selecionadoId],
  )

  const executar = async (tipo) => {
    if (!selecionado) return
    const competencia = competenciaTissDaConciliacao(selecionado)
    setConsultando(tipo)
    setResultado(null)
    try {
      const data = tipo === 'analise'
        ? await integracaoTissService.solicitarDemonstrativoAnaliseConta(
          selecionado.convenio_id,
          selecionado.protocolo,
          selecionado.id,
          { modoTeste: true },
        )
        : await integracaoTissService.solicitarDemonstrativoPagamento(
          selecionado.convenio_id,
          { competencia, conciliacaoId: selecionado.id, modoTeste: true },
        )

      setResultado({ tipo, data, protocolo: selecionado.protocolo, lote: selecionado.numero_lote, competencia })
      notify.success(`Consulta TISS de teste concluída${data?.http_status ? ` — HTTP ${data.http_status}` : ''}. Nenhum valor financeiro foi aplicado.`)
      onConsultaConcluida?.()
    } catch (error) {
      console.error('Erro na consulta TISS segura:', error)
      notify.error(error?.message || 'A consulta TISS de teste falhou.')
    } finally {
      setConsultando('')
    }
  }

  return (
    <section className="rounded-2xl border border-violet-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-violet-50 p-2.5 text-violet-700"><FlaskConical className="h-5 w-5" /></div>
          <div>
            <h2 className="font-semibold text-gray-900">Consultar protocolo pendente — modo de teste seguro</h2>
            <p className="mt-1 max-w-3xl text-sm text-gray-500">
              Consulta a operadora com dados reais, preserva XML/hash para diagnóstico e impede processamento financeiro automático. Registros de teste não aparecem na Caixa de Retorno.
            </p>
          </div>
        </div>
        <button type="button" onClick={carregar} disabled={loading || Boolean(consultando)} className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Atualizar pendentes
        </button>
      </div>

      {loading ? (
        <div className="mt-5 flex items-center gap-2 text-sm text-gray-500"><Loader2 className="h-4 w-4 animate-spin" />Carregando protocolos pendentes...</div>
      ) : itens.length === 0 ? (
        <div className="mt-5 rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-600">Nenhuma conciliação pendente com protocolo e pagamento zerado foi encontrada.</div>
      ) : (
        <div className="mt-5 space-y-4">
          <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_auto_auto]">
            <select value={selecionadoId} onChange={(event) => { setSelecionadoId(event.target.value); setResultado(null) }} className="min-w-0 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-violet-500">
              {itens.map((item) => {
                const operadora = operadoraDo(item)
                return <option key={item.id} value={item.id}>{operadora?.nome || 'Operadora'} · {item.numero_lote || 'Sem lote'} · protocolo {item.protocolo}</option>
              })}
            </select>
            <button type="button" onClick={() => executar('analise')} disabled={!selecionado || Boolean(consultando)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-50">
              {consultando === 'analise' ? <Loader2 className="h-4 w-4 animate-spin" /> : <SearchCheck className="h-4 w-4" />}Testar análise de conta
            </button>
            <button type="button" onClick={() => executar('pagamento')} disabled={!selecionado || Boolean(consultando) || !competenciaTissDaConciliacao(selecionado)} className="inline-flex items-center justify-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-4 py-2.5 text-sm font-semibold text-violet-800 hover:bg-violet-100 disabled:opacity-50">
              {consultando === 'pagamento' ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}Testar pagamento
            </button>
          </div>

          {selecionado && (
            <div className="grid gap-3 rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm sm:grid-cols-2 xl:grid-cols-5">
              <div><p className="text-xs uppercase tracking-wide text-gray-500">Operadora</p><p className="mt-1 font-medium text-gray-900">{operadoraDo(selecionado)?.nome || '—'}</p></div>
              <div><p className="text-xs uppercase tracking-wide text-gray-500">Lote</p><p className="mt-1 font-medium text-gray-900">{selecionado.numero_lote || '—'}</p></div>
              <div><p className="text-xs uppercase tracking-wide text-gray-500">Protocolo</p><p className="mt-1 font-medium text-gray-900">{selecionado.protocolo}</p></div>
              <div><p className="text-xs uppercase tracking-wide text-gray-500">Competência</p><p className="mt-1 font-medium text-gray-900">{competenciaTissDaConciliacao(selecionado) || '—'}</p></div>
              <div><p className="text-xs uppercase tracking-wide text-gray-500">Valor apresentado</p><p className="mt-1 font-medium text-gray-900">{dinheiro(selecionado.valor_cobrado)}</p></div>
            </div>
          )}

          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
            <ShieldCheck className="mt-0.5 h-4 w-4 flex-none" />
            <span><strong>Proteção ativa:</strong> o retorno do teste é gravado como <code>teste_ignorado</code>, não entra no worker financeiro e não aparece na Caixa operacional ou na auditoria técnica.</span>
          </div>

          {resultado && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950">
              <p className="font-semibold">Teste {resultado.tipo === 'analise' ? 'de análise de conta' : 'de pagamento'} concluído</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                <span>HTTP: <strong>{resultado.data?.http_status ?? '—'}</strong></span>
                <span>Protocolo: <strong>{resultado.protocolo}</strong></span>
                <span>Lote: <strong>{resultado.lote || '—'}</strong></span>
                <span>Mensagem: <strong>{resultado.data?.mensagem_recebida?.id ? String(resultado.data.mensagem_recebida.id).slice(0, 8) : (resultado.data?.mensagem_recebida?.duplicate ? 'duplicada' : 'registrada')}</strong></span>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
