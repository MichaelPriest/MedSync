const onlyDigits = (value = '') => String(value ?? '').replace(/\D/g, '')

const normalizeAddress = (raw, source) => ({
  cep: onlyDigits(raw?.cep).slice(0, 8),
  logradouro: String(raw?.logradouro || raw?.street || '').trim(),
  bairro: String(raw?.bairro || raw?.neighborhood || '').trim(),
  cidade: String(raw?.localidade || raw?.city || '').trim(),
  uf: String(raw?.uf || raw?.state || '').trim().toUpperCase().slice(0, 2),
  complemento: String(raw?.complemento || '').trim(),
  ibge: String(raw?.ibge || '').trim() || null,
  source,
})

async function fetchJson(url, signal) {
  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  })
  if (!response.ok) throw new Error(`Consulta de CEP indisponível (HTTP ${response.status}).`)
  return response.json()
}

export async function buscarEnderecoPorCep(cep) {
  const digits = onlyDigits(cep)
  if (digits.length !== 8) throw new Error('Informe um CEP com 8 dígitos.')

  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 7000)

  try {
    try {
      const viaCep = await fetchJson(`https://viacep.com.br/ws/${digits}/json/`, controller.signal)
      if (!viaCep?.erro) return normalizeAddress(viaCep, 'ViaCEP')
    } catch (error) {
      if (error?.name === 'AbortError') throw error
    }

    const brasilApi = await fetchJson(`https://brasilapi.com.br/api/cep/v1/${digits}`, controller.signal)
    if (brasilApi?.cep) return normalizeAddress(brasilApi, 'BrasilAPI')

    throw new Error('CEP não encontrado.')
  } catch (error) {
    if (error?.name === 'AbortError') throw new Error('A consulta de CEP demorou mais que o esperado.')
    throw error
  } finally {
    window.clearTimeout(timeout)
  }
}
