import { useMemo, useState } from 'react'
import { CalendarClock, ChevronDown, ChevronRight, CircleDollarSign, FileCheck2, FileText, History, Receipt, RefreshCw, ShieldCheck } from 'lucide-react'
import { montarTimelineConciliacao } from '../../lib/operacao/timelineConciliacao'

const config = {
  criacao: { icon: History, className: 'bg-gray-100 text-gray-600' },
  protocolo: { icon: ShieldCheck, className: 'bg-sky-100 text-sky-700' },
  demonstrativo: { icon: FileCheck2, className: 'bg-indigo-100 text-indigo-700' },
  glosa: { icon: FileText, className: 'bg-rose-100 text-rose-700' },
  recurso: { icon: RefreshCw, className: 'bg-purple-100 text-purple-700' },
  nota_fiscal: { icon: Receipt, className: 'bg-amber-100 text-amber-700' },
  pagamento: { icon: CircleDollarSign, className: 'bg-emerald-100 text-emerald-700' },
}

const formatarDataHora = (value) => {
  if (!value) return 'Data não informada'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Data não informada'
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(date)
}

export default function TimelineConciliacao({ conciliacao }) {
  const [expanded, setExpanded] = useState(true)
  const eventos = useMemo(() => montarTimelineConciliacao(conciliacao || {}), [conciliacao])

  if (!eventos.length) return null

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
      <button type="button" onClick={() => setExpanded((value) => !value)} className="w-full px-5 py-4 border-b bg-gradient-to-r from-gray-50 to-white rounded-t-2xl flex items-center justify-between gap-3 text-left">
        <div>
          <h2 className="font-semibold text-gray-900 flex items-center gap-2"><CalendarClock className="w-4 h-4 text-indigo-600" />Linha do Tempo</h2>
          <p className="mt-1 text-xs text-gray-500">Histórico montado a partir dos registros já existentes; não altera dados financeiros.</p>
        </div>
        {expanded ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronRight className="w-4 h-4 text-gray-400" />}
      </button>

      {expanded && <div className="p-5">
        <div className="relative space-y-4 before:absolute before:left-[19px] before:top-2 before:bottom-2 before:w-px before:bg-gray-200">
          {eventos.map((evento, index) => {
            const item = config[evento.tipo] || config.criacao
            const Icon = item.icon
            return <div key={`${evento.tipo}-${evento.data}-${index}`} className="relative flex gap-3">
              <div className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.className}`}><Icon className="h-4 w-4" /></div>
              <div className="min-w-0 flex-1 rounded-xl border border-gray-100 bg-gray-50/60 px-3 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-gray-900">{evento.titulo}</p>
                  <span className="text-xs text-gray-400">{formatarDataHora(evento.data)}</span>
                </div>
                <p className="mt-1 text-xs text-gray-600">{evento.descricao}</p>
                <p className="mt-1 text-[11px] uppercase tracking-wide text-gray-400">Origem: {evento.origem || 'sistema'}</p>
              </div>
            </div>
          })}
        </div>
      </div>}
    </div>
  )
}
