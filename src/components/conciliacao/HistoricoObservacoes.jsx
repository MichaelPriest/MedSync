import { useMemo, useState } from 'react'
import {
  AlertCircle, ChevronDown, ChevronRight, Clock, CreditCard,
  FileCode, History, Search, Scale, ShieldCheck
} from 'lucide-react'
import { extrairEventosObservacoes, filtrarEventosObservacoes } from '../../utils/observacoesConciliacao'

const configTipo = {
  demonstrativo: { label: 'Demonstrativo', icon: FileCode, classes: 'bg-sky-50 text-sky-700 border-sky-200' },
  recurso: { label: 'Recurso', icon: Scale, classes: 'bg-purple-50 text-purple-700 border-purple-200' },
  glosa: { label: 'Glosa', icon: AlertCircle, classes: 'bg-rose-50 text-rose-700 border-rose-200' },
  pagamento: { label: 'Pagamento', icon: CreditCard, classes: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  protocolo: { label: 'Protocolo', icon: ShieldCheck, classes: 'bg-amber-50 text-amber-700 border-amber-200' },
  sistema: { label: 'Sistema', icon: History, classes: 'bg-gray-50 text-gray-700 border-gray-200' },
}

const dataHora = (valor) => {
  if (!valor) return 'Data não identificada'
  const date = new Date(valor)
  if (Number.isNaN(date.getTime())) return valor
  return date.toLocaleString('pt-BR')
}

const moedaTexto = (valor) => {
  if (!valor) return null
  const raw = String(valor).trim().replace(/[^0-9,.-]/g, '')
  if (!raw) return null

  const ultimaVirgula = raw.lastIndexOf(',')
  const ultimoPonto = raw.lastIndexOf('.')
  let normalized = raw

  if (ultimaVirgula >= 0 && ultimoPonto >= 0) {
    normalized = ultimaVirgula > ultimoPonto
      ? raw.replace(/\./g, '').replace(',', '.')
      : raw.replace(/,/g, '')
  } else if (ultimaVirgula >= 0) {
    normalized = raw.replace(/\./g, '').replace(',', '.')
  } else {
    // XML/logs do TISS persistem valores como 300.00; ponto isolado é decimal.
    normalized = raw.replace(/,/g, '')
  }

  const number = Number(normalized)
  if (!Number.isFinite(number)) return `R$ ${valor}`
  return `R$ ${number.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export default function HistoricoObservacoes({ observacoes = '', compacto = false, onAbrirCompleto }) {
  const { resumo, eventos } = useMemo(() => extrairEventosObservacoes(observacoes), [observacoes])
  const [busca, setBusca] = useState('')
  const [tipo, setTipo] = useState('todos')
  const [abertos, setAbertos] = useState({})
  const [mostrarOriginal, setMostrarOriginal] = useState(false)

  const ordenados = useMemo(() => [...eventos].reverse(), [eventos])
  const filtrados = useMemo(
    () => filtrarEventosObservacoes(ordenados, { busca, tipo }),
    [ordenados, busca, tipo]
  )

  if (!observacoes) return null

  if (compacto) {
    return (
      <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-gray-900">
              <History className="h-4 w-4 text-sky-600" />
              Histórico e logs
            </p>
            <p className="mt-1 text-xs text-gray-500">
              {eventos.length > 0 ? `${eventos.length} evento(s) estruturado(s)` : 'Observação registrada'}
            </p>
          </div>
          {onAbrirCompleto && (
            <button
              type="button"
              onClick={onAbrirCompleto}
              className="rounded-lg border border-sky-200 bg-white px-3 py-2 text-xs font-medium text-sky-700 hover:bg-sky-50"
            >
              Abrir histórico
            </button>
          )}
        </div>
        {resumo && <p className="mt-3 line-clamp-3 whitespace-pre-wrap text-xs text-gray-600">{resumo}</p>}
      </div>
    )
  }

  const todosAbertos = filtrados.length > 0 && filtrados.every((evento) => abertos[evento.id])

  const alternarTodos = () => {
    if (todosAbertos) {
      setAbertos({})
      return
    }
    setAbertos(Object.fromEntries(filtrados.map((evento) => [evento.id, true])))
  }

  return (
    <div className="space-y-4">
      {resumo && (
        <div className="rounded-xl border border-sky-100 bg-sky-50/70 p-4">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-sky-700">Resumo original</p>
          <p className="whitespace-pre-wrap text-sm text-gray-700">{resumo}</p>
        </div>
      )}

      {eventos.length > 0 ? (
        <>
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                value={busca}
                onChange={(event) => setBusca(event.target.value)}
                placeholder="Buscar demonstrativo, valor, status, data ou texto..."
                className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                value={tipo}
                onChange={(event) => setTipo(event.target.value)}
                className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700"
              >
                <option value="todos">Todos os tipos</option>
                <option value="demonstrativo">Demonstrativos</option>
                <option value="pagamento">Pagamentos</option>
                <option value="glosa">Glosas</option>
                <option value="recurso">Recursos</option>
                <option value="protocolo">Protocolos</option>
                <option value="sistema">Sistema</option>
              </select>
              <button
                type="button"
                onClick={alternarTodos}
                className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                {todosAbertos ? 'Fechar todos' : 'Abrir todos'}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-gray-500">
            <span>{filtrados.length} de {eventos.length} evento(s)</span>
            <span>Mais recentes primeiro</span>
          </div>

          <div className="space-y-2">
            {filtrados.length === 0 ? (
              <div className="rounded-xl border border-dashed border-gray-200 p-8 text-center text-sm text-gray-500">
                Nenhum evento corresponde aos filtros.
              </div>
            ) : filtrados.map((evento) => {
              const cfg = configTipo[evento.tipo] || configTipo.sistema
              const Icon = cfg.icon
              const aberto = Boolean(abertos[evento.id])
              return (
                <div key={evento.id} className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                  <button
                    type="button"
                    onClick={() => setAbertos((prev) => ({ ...prev, [evento.id]: !prev[evento.id] }))}
                    className="flex w-full items-start gap-3 p-4 text-left hover:bg-gray-50"
                  >
                    <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${cfg.classes}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                        <p className="truncate text-sm font-semibold text-gray-900">{evento.titulo}</p>
                        <span className="flex shrink-0 items-center gap-1 text-xs text-gray-400">
                          <Clock className="h-3.5 w-3.5" /> {dataHora(evento.data)}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${cfg.classes}`}>{cfg.label}</span>
                        {evento.numeroDemonstrativo && <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] text-gray-600">Demo {evento.numeroDemonstrativo}</span>}
                        {evento.guias && <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] text-gray-600">{evento.guias} guia(s)</span>}
                        {evento.pagamento && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] text-emerald-700">Pago {moedaTexto(evento.pagamento)}</span>}
                        {evento.glosa && <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] text-rose-700">Glosa {moedaTexto(evento.glosa)}</span>}
                        {evento.tributos && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] text-amber-700">Tributos {moedaTexto(evento.tributos)}</span>}
                      </div>
                    </div>
                    {aberto ? <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-gray-400" /> : <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-gray-400" />}
                  </button>

                  {aberto && (
                    <div className="border-t border-gray-100 bg-gray-50/60 p-4">
                      <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                        {evento.dataPagamento && <div className="rounded-lg bg-white p-2"><p className="text-[10px] uppercase text-gray-400">Pagamento real</p><p className="text-xs font-medium text-gray-700">{evento.dataPagamento}</p></div>}
                        {evento.status && <div className="rounded-lg bg-white p-2"><p className="text-[10px] uppercase text-gray-400">Status</p><p className="text-xs font-medium text-gray-700">{evento.status}</p></div>}
                        {evento.numeroDemonstrativo && <div className="rounded-lg bg-white p-2"><p className="text-[10px] uppercase text-gray-400">Demonstrativo</p><p className="text-xs font-medium text-gray-700">{evento.numeroDemonstrativo}</p></div>}
                        {evento.guias && <div className="rounded-lg bg-white p-2"><p className="text-[10px] uppercase text-gray-400">Guias processadas</p><p className="text-xs font-medium text-gray-700">{evento.guias}</p></div>}
                      </div>
                      <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-white p-3 font-mono text-[11px] leading-5 text-gray-600">{evento.corpo || evento.bruto}</pre>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </>
      ) : (
        <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-600">
          Esta observação não possui eventos estruturados; o conteúdo original está disponível abaixo.
        </div>
      )}

      <div className="border-t border-gray-100 pt-3">
        <button
          type="button"
          onClick={() => setMostrarOriginal((prev) => !prev)}
          className="text-xs font-medium text-gray-500 hover:text-gray-800"
        >
          {mostrarOriginal ? 'Ocultar texto original' : 'Ver texto original completo'}
        </button>
        {mostrarOriginal && (
          <pre className="mt-3 max-h-[520px] overflow-auto whitespace-pre-wrap break-words rounded-xl bg-gray-950 p-4 font-mono text-[11px] leading-5 text-gray-200">
            {observacoes}
          </pre>
        )}
      </div>
    </div>
  )
}
