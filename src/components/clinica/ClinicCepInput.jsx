import { useCallback, useEffect, useRef, useState } from 'react'
import { CheckCircle2, Loader2, MapPin, Search } from 'lucide-react'
import { buscarEnderecoPorCep } from '../../services/clinicAddressService'
import { clinicMask } from '../../utils/clinicMasks'
import { clinicFieldClass } from './ClinicUI'

export default function ClinicCepInput({
  value,
  onChange,
  onAddress,
  className = '',
  placeholder = 'CEP',
  autoSearch = true,
}) {
  const [loading, setLoading] = useState(false)
  const [resolved, setResolved] = useState(false)
  const [error, setError] = useState('')
  const lastLookupRef = useRef('')
  const inFlightRef = useRef(false)

  const lookup = useCallback(async (rawValue, { force = false } = {}) => {
    const digits = String(rawValue || '').replace(/\D/g, '')
    if (digits.length !== 8 || inFlightRef.current || (!force && lastLookupRef.current === digits)) return

    inFlightRef.current = true
    lastLookupRef.current = digits
    setLoading(true)
    setError('')
    setResolved(false)
    try {
      const address = await buscarEnderecoPorCep(digits)
      setResolved(true)
      onAddress?.(address)
    } catch (lookupError) {
      setError(lookupError.message || 'CEP não encontrado.')
    } finally {
      inFlightRef.current = false
      setLoading(false)
    }
  }, [onAddress])

  useEffect(() => {
    if (!autoSearch) return undefined
    const digits = String(value || '').replace(/\D/g, '')
    if (digits.length !== 8 || digits === lastLookupRef.current) return undefined
    const timer = window.setTimeout(() => void lookup(value), 450)
    return () => window.clearTimeout(timer)
  }, [value, autoSearch, lookup])

  return (
    <div className={`relative ${className}`}>
      <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        inputMode="numeric"
        autoComplete="postal-code"
        className={`${clinicFieldClass} pl-9 pr-10 ${error ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-50' : resolved ? 'border-emerald-300' : ''}`}
        placeholder={placeholder}
        value={value || ''}
        onChange={(event) => {
          const next = clinicMask.cep(event.target.value)
          if (String(next).replace(/\D/g, '') !== lastLookupRef.current) {
            lastLookupRef.current = ''
            setResolved(false)
            setError('')
          }
          onChange?.(next)
        }}
        onBlur={() => void lookup(value)}
      />
      <button
        type="button"
        title="Buscar endereço pelo CEP"
        aria-label="Buscar endereço pelo CEP"
        disabled={loading || String(value || '').replace(/\D/g, '').length !== 8}
        onClick={() => void lookup(value, { force: true })}
        className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-blue-50 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : resolved ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <Search className="h-4 w-4" />}
      </button>
      {error && <p className="absolute left-1 top-full z-10 mt-1 rounded-md bg-rose-50 px-2 py-1 text-[10px] font-medium text-rose-700 shadow-sm">{error}</p>}
    </div>
  )
}
