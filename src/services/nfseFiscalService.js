import { supabase } from '../lib/supabase/client'

export async function consultarNfseFiscal({ chaveAcesso, identificadorNacional, municipioIbge, numero, codigoVerificacao, cnpjPrestador }) {
  const payload = { chaveAcesso, identificadorNacional, municipioIbge, numero, codigoVerificacao, cnpjPrestador }
  const { data, error } = await supabase.functions.invoke('consulta-nfse-fiscal', { body: payload })
  if (error) throw error
  return data
}

export function deveUsarFallbackDocumento(resultado) {
  return !resultado || resultado.status !== 'found'
}
