const normalizar = (valor) => String(valor ?? '').trim()

const chaveProtocolo = (numeroProtocolo, numeroLote) => `${normalizar(numeroProtocolo)}::${normalizar(numeroLote)}`
const chaveGuia = (numeroGuiaPrestador, numeroGuiaOperadora) => `${normalizar(numeroGuiaPrestador)}::${normalizar(numeroGuiaOperadora)}`

const adicionarUnico = (mapa, chave, valor) => {
  if (!chave || chave === '::') return
  const atual = mapa.get(chave)
  if (!atual) {
    mapa.set(chave, valor)
    return
  }
  if (atual !== valor) mapa.set(chave, null)
}

export const criarIndicePersistenciaTributos = (persistencia = {}) => {
  const protocolos = Array.isArray(persistencia?.protocolos) ? persistencia.protocolos : []
  const porProtocoloELote = new Map()
  const porProtocolo = new Map()
  const guiasPorProtocolo = new Map()

  protocolos.forEach((protocolo) => {
    const numeroProtocolo = normalizar(protocolo?.numero_protocolo)
    const numeroLote = normalizar(protocolo?.numero_lote)

    adicionarUnico(porProtocoloELote, chaveProtocolo(numeroProtocolo, numeroLote), protocolo)
    if (numeroProtocolo) adicionarUnico(porProtocolo, numeroProtocolo, protocolo)

    const guiasPrestador = new Map()
    const guiasOperadora = new Map()
    const guiasCompostas = new Map()

    for (const guia of Array.isArray(protocolo?.guias) ? protocolo.guias : []) {
      const prestador = normalizar(guia?.numero_guia_prestador)
      const operadora = normalizar(guia?.numero_guia_operadora)
      if (prestador) adicionarUnico(guiasPrestador, prestador, guia)
      if (operadora) adicionarUnico(guiasOperadora, operadora, guia)
      adicionarUnico(guiasCompostas, chaveGuia(prestador, operadora), guia)
    }

    guiasPorProtocolo.set(protocolo, { guiasPrestador, guiasOperadora, guiasCompostas })
  })

  return { porProtocoloELote, porProtocolo, guiasPorProtocolo }
}

export const localizarTributosProtocolo = (indice, { numeroProtocolo, numeroLote } = {}) => {
  const protocolo = normalizar(numeroProtocolo)
  const lote = normalizar(numeroLote)

  if (protocolo && lote) {
    const exato = indice?.porProtocoloELote?.get(chaveProtocolo(protocolo, lote))
    if (exato) return exato
  }

  if (protocolo) return indice?.porProtocolo?.get(protocolo) || null
  return null
}

export const localizarTributosGuia = (indice, protocolo, { numeroGuiaPrestador, numeroGuiaOperadora } = {}) => {
  if (!protocolo) return null
  const mapas = indice?.guiasPorProtocolo?.get(protocolo)
  if (!mapas) return null

  const prestador = normalizar(numeroGuiaPrestador)
  const operadora = normalizar(numeroGuiaOperadora)

  if (prestador && operadora) {
    const exata = mapas.guiasCompostas.get(chaveGuia(prestador, operadora))
    if (exata) return exata
  }

  if (prestador) {
    const porPrestador = mapas.guiasPrestador.get(prestador)
    if (porPrestador) return porPrestador
  }

  if (operadora) return mapas.guiasOperadora.get(operadora) || null
  return null
}
