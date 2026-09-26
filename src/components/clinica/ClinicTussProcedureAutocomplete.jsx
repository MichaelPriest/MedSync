import { useEffect, useState } from 'react'
import { CheckCircle2, Loader2, Search, X } from 'lucide-react'
import { clinicFieldClass } from './ClinicUI'
import { buscarProcedimentosTuss } from '../../services/clinicaTissRuntimeService'

export default function ClinicTussProcedureAutocomplete({
  codigo = '',
  descricao = '',
  onSelect,
  disabled = false,
  label = 'Procedimento / exame TUSS 22',
  placeholder = 'Digite código ou descrição...',
}) {
  const [busca, setBusca] = useState('')
  const [resultados, setResultados] = useState([])
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState('')
  const [fonte, setFonte] = useState('ANS/OCL')

  const selecionado = Boolean(codigo && descricao)
  const selectedLabel = selecionado ? `${codigo} · ${descricao}` : ''

  useEffect(() => {
    setBusca(selectedLabel)
    if (selecionado) {
      setResultados([])
      setErro('')
    }
  }, [codigo, descricao, selectedLabel, selecionado])

  useEffect(() => {
    if (disabled || selecionado) return undefined
    const termo = busca.trim()
    if (termo.length < 2) {
      setResultados([])
      setErro('')
      setLoading(false)
      return undefined
    }

    let active = true
    const timer = window.setTimeout(async () => {
      setLoading(true)
      setErro('')
      try {
        const result = await buscarProcedimentosTuss({ busca: termo, pagina: 1 })
        if (!active) return
        setResultados((result.itens || []).slice(0, 20))
        setFonte(result.fonte || 'ANS/OCL')
      } catch (error) {
        if (!active) return
        setResultados([])
        setErro(error.message || 'Falha ao consultar o catálogo TUSS.')
      } finally {
        if (active) setLoading(false)
      }
    }, 350)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [busca, disabled, selecionado])

  const escolher = (item) => {
    const value = {
      codigo: String(item?.codigo || '').trim(),
      descricao: String(item?.descricao || item?.display || '').trim(),
      fonte: item?.fonte || fonte,
    }
    if (!value.codigo || !value.descricao) return
    setBusca(`${value.codigo} · ${value.descricao}`)
    setResultados([])
    setErro('')
    onSelect?.(value)
  }

  const limpar = () => {
    setBusca('')
    setResultados([])
    setErro('')
    onSelect?.({ codigo: '', descricao: '', fonte: null })
  }

  return (
    <div className="relative">
      <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          className={`${clinicFieldClass} pl-9 pr-10`}
          value={busca}
          disabled={disabled}
          autoComplete="off"
          placeholder={placeholder}
          onChange={(event) => {
            if (selecionado) return
            setBusca(event.target.value)
          }}
        />
        {loading ? (
          <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[#0757f2]" />
        ) : selecionado ? (
          <button
            type="button"
            aria-label="Trocar procedimento TUSS"
            disabled={disabled}
            onClick={limpar}
            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {!selecionado && resultados.length > 0 && (
        <div className="absolute z-50 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
          {resultados.map((item) => (
            <button
              key={`${item.codigo}-${item.descricao || item.display}`}
              type="button"
              onClick={() => escolher(item)}
              className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-blue-50"
            >
              <span className="mt-0.5 shrink-0 rounded-md bg-blue-50 px-2 py-1 text-[10px] font-extrabold text-[#0757f2]">
                {item.codigo}
              </span>
              <span className="min-w-0 text-xs leading-5 text-slate-700">{item.descricao || item.display}</span>
            </button>
          ))}
        </div>
      )}

      {erro ? (
        <p className="mt-1.5 text-[10px] font-medium text-rose-600">{erro}</p>
      ) : selecionado ? (
        <div className="mt-2 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <div className="min-w-0">
            <p className="text-[9px] font-bold uppercase tracking-wider text-emerald-700">TUSS selecionado</p>
            <p className="mt-0.5 text-xs font-semibold leading-5 text-emerald-900">{codigo} · {descricao}</p>
          </div>
        </div>
      ) : (
        <p className="mt-1.5 text-[10px] text-slate-400">Digite ao menos 2 caracteres. Fonte: {fonte} · Tabela 22 — Procedimentos em saúde.</p>
      )}
    </div>
  )
}
