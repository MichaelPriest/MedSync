export const PROFILE_NETWORK_RETRY_DELAYS_MS = [300, 900]

const TRANSIENT_HTTP_STATUS = new Set([408, 425, 429, 500, 502, 503, 504, 520, 522, 524])
const TRANSIENT_POSTGREST_CODES = new Set(['PGRST000', 'PGRST001', 'PGRST002', 'PGRST003'])
const TRANSIENT_MESSAGE_PARTS = [
  'failed to fetch',
  'fetch failed',
  'networkerror',
  'network error',
  'network request failed',
  'load failed',
  'connection reset',
  'connection closed',
  'tempo excedido',
  'timeout',
  'cors',
]

export const isTransientAuthNetworkError = (error) => {
  if (!error) return false

  const status = Number(error?.status ?? error?.statusCode ?? 0)
  if (TRANSIENT_HTTP_STATUS.has(status)) return true

  const code = String(error?.code || '').toUpperCase()
  if (TRANSIENT_POSTGREST_CODES.has(code)) return true

  const message = [error?.message, error?.details, error?.hint]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()

  return TRANSIENT_MESSAGE_PARTS.some((part) => message.includes(part))
}
