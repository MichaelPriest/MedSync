// A Conciliação é a fonte única; nunca inferir vínculo pelo número do lote.
export const STATUS_LOTE_NF = ['enviado', 'protocolado', 'processado']

export function notasDaConciliacao(metadata) {
  const notas = Array.isArray(metadata?.notas_fiscais) && metadata.notas_fiscais.length
    ? metadata.notas_fiscais : [metadata?.nota_fiscal]
  return notas.filter(n => typeof n === 'string' ? n.trim() && n.trim() !== '0'
    : n && ((String(n.numero || '').trim() && String(n.numero).trim() !== '0') || n.storage_path || n.url_arquivo))
}

export function mesmoEscopoFiscal(a, b) {
  return Boolean(a?.tenant_id && a?.unidade_id && a?.convenio_id &&
    a.tenant_id === b?.tenant_id && a.unidade_id === b?.unidade_id && a.convenio_id === b?.convenio_id)
}

export function conciliarNotasDosLotes(lotes, conciliacoes) {
  const resultado = {}
  for (const lote of lotes) {
    const candidatas = conciliacoes.filter(c => c.metadata?.clinica_lote_id === lote.id && mesmoEscopoFiscal(lote,c))
    if (candidatas.length === 1 && STATUS_LOTE_NF.includes(lote.status)) {
      const c = candidatas[0]
      resultado[lote.id] = { id:c.id, notas:notasDaConciliacao(c.metadata) }
    }
  }
  return resultado
}

export const notaNumero = nota => typeof nota === 'string' ? nota : String(nota?.numero || '')
export const normalizarNumeroNF = numero => String(numero || '').trim().replace(/^0+(?=\d)/,'')
export const lotePendenteNF = (lote, mapa) => STATUS_LOTE_NF.includes(lote.status) && !mapa[lote.id]?.notas?.length
