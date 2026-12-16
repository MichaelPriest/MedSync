// FunctionsHttpError traz a causa real na resposta JSON da Edge Function.
export async function tissFunctionError(error, fallback = 'Falha na integração TISS.') {
  const response = error?.context
  let message = error?.message || fallback
  if (response && typeof response.json === 'function') {
    try {
      const payload = await response.json()
      if (typeof payload?.error === 'string' && payload.error.trim()) message = payload.error
      else if (typeof payload?.message === 'string' && payload.message.trim()) message = payload.message
    } catch {
      // Erro de rede ou resposta sem JSON: usar mensagem original.
    }
    if (response.status) message = `HTTP ${response.status}: ${message}`
  }
  return new Error(message)
}
