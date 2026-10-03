export const MAX_GUIAS_LOTE_TISS = 100

const text = (value) => String(value ?? '').trim()

const ordemGuia = (a, b) => {
  const numeroA = text(a?.numero_guia_prestador)
  const numeroB = text(b?.numero_guia_prestador)
  if (numeroA !== numeroB) return numeroA.localeCompare(numeroB, 'pt-BR', { numeric: true })
  return text(a?.id).localeCompare(text(b?.id))
}

export function chaveAgrupamentoLoteTiss(guia = {}) {
  return [
    text(guia.convenio_id),
    text(guia.unidade_id),
    text(guia.versao_tiss),
    text(guia.tipo_guia),
  ].join('|')
}

export function planejarLotesTiss(guias = [], maxGuias = MAX_GUIAS_LOTE_TISS) {
  const limite = Number(maxGuias)
  if (!Number.isInteger(limite) || limite <= 0 || limite > MAX_GUIAS_LOTE_TISS) {
    throw new Error(`O limite por lote deve estar entre 1 e ${MAX_GUIAS_LOTE_TISS} guias.`)
  }

  const unicas = new Map()
  for (const guia of guias || []) {
    if (!guia?.id) continue
    if (!unicas.has(guia.id)) unicas.set(guia.id, guia)
  }

  const grupos = new Map()
  for (const guia of unicas.values()) {
    const camposObrigatorios = [
      ['convênio', guia.convenio_id],
      ['versão TISS', guia.versao_tiss],
      ['tipo de guia', guia.tipo_guia],
    ]
    const faltante = camposObrigatorios.find(([, value]) => !text(value))
    if (faltante) {
      throw new Error(`A guia ${guia.numero_guia_prestador || guia.id} está sem ${faltante[0]} e não pode ser agrupada automaticamente.`)
    }

    const key = chaveAgrupamentoLoteTiss(guia)
    if (!grupos.has(key)) grupos.set(key, [])
    grupos.get(key).push(guia)
  }

  const planos = []
  for (const [grupo, rows] of grupos) {
    const ordenadas = [...rows].sort(ordemGuia)
    for (let inicio = 0; inicio < ordenadas.length; inicio += limite) {
      const chunk = ordenadas.slice(inicio, inicio + limite)
      const primeira = chunk[0]
      planos.push({
        grupo,
        convenioId: primeira.convenio_id,
        convenioNome: primeira.convenio_nome || '',
        unidadeId: primeira.unidade_id || null,
        unidadeNome: primeira.unidade_nome || '',
        versaoTiss: primeira.versao_tiss,
        tipoGuia: primeira.tipo_guia,
        guiaIds: chunk.map((item) => item.id),
        quantidadeGuias: chunk.length,
        valorTotal: chunk.reduce((sum, item) => sum + Number(item.valor_total || 0), 0),
      })
    }
  }

  return planos
}
