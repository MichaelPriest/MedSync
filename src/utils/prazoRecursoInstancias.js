const iso = (valor) => /^\d{4}-\d{2}-\d{2}$/.test(String(valor || ''))
const parseISO = (valor) => {
  if (!iso(valor)) return null
  const date = new Date(valor + 'T00:00:00.000Z')
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== valor ? null : date
}
export const somarDiasCorridos = (data, dias) => {
  const dt = parseISO(data)
  const total = Number(dias)
  if (!dt || !Number.isInteger(total) || total < 0 || total > 3650) return null
  dt.setUTCDate(dt.getUTCDate() + total)
  return dt.toISOString().slice(0, 10)
}

// A regra específica da unidade tem prioridade inclusive quando estiver bloqueada.
// Sem regra ou autorização expressa não há protocolo habilitado.
export function resolverRegraReanalise({ regras = [], convenioId, unidadeId, instancia }) {
  const candidatas = regras.filter((r) =>
    r.convenio_id === convenioId &&
    Number(r.instancia) === Number(instancia) &&
    (!r.unidade_id || String(r.unidade_id) === String(unidadeId || '')))
  return candidatas.find((r) => r.unidade_id && String(r.unidade_id) === String(unidadeId)) ||
    candidatas.find((r) => !r.unidade_id) || null
}

export function verificarPrazoReanalise({ regra, ciencia, protocolo, retornoAnterior }) {
  if (!regra) return { valido: false, motivo: 'Operadora sem regra contratual configurada.', limite: null }
  if (!regra.permitido) return { valido: false, motivo: 'Operadora não autorizou esta instância.', limite: null }
  const dataCiencia = parseISO(ciencia)
  const dataProtocolo = parseISO(protocolo)
  if (!dataCiencia || !dataProtocolo) {
    return { valido: false, motivo: 'Informe datas de ciência e protocolo válidas.', limite: null }
  }
  if (retornoAnterior && parseISO(retornoAnterior) && ciencia < retornoAnterior) {
    return { valido: false, motivo: 'Ciência anterior à decisão da instância precedente.', limite: null }
  }
  if (protocolo < ciencia) return { valido: false, motivo: 'Protocolo anterior à ciência.', limite: null }
  const limite = somarDiasCorridos(ciencia, regra.prazo_dias)
  if (!limite) return { valido: false, motivo: 'Prazo não configurado em dias corridos.', limite: null }
  if (protocolo > limite) return { valido: false, motivo: 'Prazo contratual expirado.', limite }
  return { valido: true, motivo: 'Prazo válido segundo regra configurada (dias corridos).', limite }
}
