import {
  classificarTipoPagamentoTiss,
  decomporLoteTiss,
  extrairCodigosPrestador,
  normalizarCodigoPrestadorTiss,
  normalizarIdentificadorTiss,
} from './tissPagamentoBase.js'

const adicionarMapa = (mapa, chave, conciliacao, normalizador = normalizarIdentificadorTiss) => {
  const normalizada = normalizador(chave)
  if (!normalizada || !conciliacao) return
  const atual = mapa.get(normalizada) || []
  if (!atual.some(item => String(item.id) === String(conciliacao.id))) atual.push(conciliacao)
  mapa.set(normalizada, atual)
}

const adicionarMapaComposto = (mapa, partes, conciliacao) => {
  if (partes.some(parte => !String(parte ?? '').trim()) || !conciliacao) return
  const chave = partes.join('|')
  const atual = mapa.get(chave) || []
  if (!atual.some(item => String(item.id) === String(conciliacao.id))) atual.push(conciliacao)
  mapa.set(chave, atual)
}

const obterIdentidadesLoteConciliacao = (conciliacao = {}) => [
  conciliacao?.numero_lote,
  conciliacao?.metadata?.numero_lote,
  conciliacao?.metadata?.lote,
  conciliacao?.metadata?.xml_processado?.numero_lote,
  conciliacao?.metadata?.pre_nota,
  conciliacao?.metadata?.preNota,
].map(decomporLoteTiss).filter(item => item.referencia)

const obterProtocolosConciliacao = (conciliacao = {}) => {
  const protocolosMetadata = Array.isArray(conciliacao?.metadata?.protocolos)
    ? conciliacao.metadata.protocolos.map(item => item?.numero)
    : []
  return [
    conciliacao?.protocolo,
    conciliacao?.numero_protocolo,
    conciliacao?.metadata?.protocolo,
    conciliacao?.metadata?.numero_protocolo,
    conciliacao?.metadata?.xml_processado?.numero_protocolo,
    ...protocolosMetadata,
  ].map(normalizarIdentificadorTiss).filter(Boolean)
}

export const criarIndicesPagamentoTiss = (conciliacoes = [], guias = [], associacoesPrestador = []) => {
  const porId = new Map((conciliacoes || []).map(c => [String(c.id), c]))
  const porProtocolo = new Map()
  const porLote = new Map()
  const porLoteConvenio = new Map()
  const porLoteReferencia = new Map()
  const porLoteReferenciaConvenio = new Map()
  const porGuiaPrestador = new Map()
  const porGuiaOperadora = new Map()
  const porCarteira = new Map()
  const codigosPrestadorPorConvenioUnidade = new Map()

  for (const associacao of associacoesPrestador || []) {
    const chave = `${associacao?.convenio_id || ''}|${associacao?.unidade_id || ''}`
    if (chave === '|') continue
    const codigos = extrairCodigosPrestador(associacao?.codigo_prestador)
    if (!codigos.length) continue
    const atual = codigosPrestadorPorConvenioUnidade.get(chave) || new Set()
    codigos.forEach(codigo => atual.add(codigo))
    codigosPrestadorPorConvenioUnidade.set(chave, atual)
  }

  for (const conciliacao of conciliacoes || []) {
    for (const protocolo of obterProtocolosConciliacao(conciliacao)) {
      adicionarMapa(porProtocolo, protocolo, conciliacao)
    }
    for (const identidade of obterIdentidadesLoteConciliacao(conciliacao)) {
      adicionarMapa(porLote, identidade.canonical, conciliacao, value => String(value || '').trim())
      adicionarMapa(porLoteReferencia, identidade.referencia, conciliacao, normalizarIdentificadorTiss)
      if (conciliacao?.convenio_id) {
        adicionarMapaComposto(porLoteConvenio, [String(conciliacao.convenio_id), identidade.canonical], conciliacao)
        adicionarMapaComposto(porLoteReferenciaConvenio, [String(conciliacao.convenio_id), identidade.referencia], conciliacao)
      }
    }
  }

  for (const guia of guias || []) {
    const conciliacao = porId.get(String(guia?.conciliacao_id))
    if (!conciliacao) continue
    adicionarMapa(porGuiaPrestador, guia?.numero_guia_prestador, conciliacao)
    adicionarMapa(porGuiaOperadora, guia?.numero_guia_operadora, conciliacao)
    adicionarMapa(porCarteira, guia?.numero_carteira, conciliacao)
  }

  return {
    porId,
    porProtocolo,
    porLote,
    porLoteConvenio,
    porLoteReferencia,
    porLoteReferenciaConvenio,
    porGuiaPrestador,
    porGuiaOperadora,
    porCarteira,
    codigosPrestadorPorConvenioUnidade,
  }
}

const candidatosUnicosPorGuias = (guias = [], indices) => {
  const candidatos = new Map()
  for (const guia of guias || []) {
    const chaves = [
      [indices.porGuiaPrestador, guia?.numeroGuiaPrestador ?? guia?.numero_guia_prestador],
      [indices.porGuiaOperadora, guia?.numeroGuiaOperadora ?? guia?.numero_guia_operadora],
    ]
    for (const [mapa, chave] of chaves) {
      const normalizada = normalizarIdentificadorTiss(chave)
      if (!normalizada) continue
      for (const conciliacao of mapa.get(normalizada) || []) candidatos.set(String(conciliacao.id), conciliacao)
    }
  }
  return [...candidatos.values()]
}

const unico = (lista = []) => lista.length === 1 ? lista[0] : null

const intersectarCandidatos = (a = [], b = []) => {
  const idsB = new Set(b.map(item => String(item.id)))
  return a.filter(item => idsB.has(String(item.id)))
}

const filtrarConvenio = (lista = [], convenioId) => convenioId
  ? lista.filter(item => String(item?.convenio_id) === String(convenioId))
  : lista

const filtrarPorCodigoPrestador = (candidatos = [], codigoPrestador, indices) => {
  const codigo = normalizarCodigoPrestadorTiss(codigoPrestador)
  if (!codigo) return { compativeis: [], comCadastro: [], codigo: '' }
  const compativeis = []
  const comCadastro = []
  for (const conciliacao of candidatos) {
    const chave = `${conciliacao?.convenio_id || ''}|${conciliacao?.unidade_id || ''}`
    const codigos = indices.codigosPrestadorPorConvenioUnidade.get(chave) || new Set()
    if (codigos.size > 0) comCadastro.push(conciliacao)
    if (codigos.has(codigo)) compativeis.push(conciliacao)
  }
  return { compativeis, comCadastro, codigo }
}

const candidatosPorLote = (identidade, convenioId, indices) => {
  if (!identidade.referencia) return { candidatos: [], ambiguo: false }
  if (identidade.tipo) {
    const candidatos = convenioId
      ? (indices.porLoteConvenio.get(`${String(convenioId)}|${identidade.canonical}`) || [])
      : (indices.porLote.get(identidade.canonical) || [])
    return { candidatos, ambiguo: false }
  }

  const candidatos = convenioId
    ? (indices.porLoteReferenciaConvenio.get(`${String(convenioId)}|${identidade.referencia}`) || [])
    : (indices.porLoteReferencia.get(identidade.referencia) || [])
  return { candidatos, ambiguo: candidatos.length > 1 }
}

const resultadoSemVinculo = (criterio, tipo, dados = {}) => ({
  conciliacao: null,
  criterio,
  tipo,
  ...dados,
})

const resultadoComAlertaPrestador = (conciliacao, criterio, tipo, prestadorDivergente) => ({
  conciliacao,
  criterio,
  tipo,
  ...(prestadorDivergente ? { alerta: 'codigo_prestador_divergente' } : {}),
})

export const localizarConciliacaoPagamentoTiss = ({
  tipoPagamento,
  numeroProtocolo,
  numeroLote,
  convenioId,
  codigoPrestador,
  guias = [],
  indices,
} = {}) => {
  if (!indices) return { conciliacao: null, criterio: 'sem_indices' }

  const tipo = classificarTipoPagamentoTiss(tipoPagamento)
  const protocolo = normalizarIdentificadorTiss(numeroProtocolo)
  const identidadeLote = decomporLoteTiss(numeroLote)
  const loteResult = candidatosPorLote(identidadeLote, convenioId, indices)
  const porLoteConvenio = loteResult.candidatos
  const porGuia = filtrarConvenio(candidatosUnicosPorGuias(guias, indices), convenioId)
  const porProtocolo = filtrarConvenio(protocolo ? (indices.porProtocolo.get(protocolo) || []) : [], convenioId)
  const prestador = filtrarPorCodigoPrestador(porLoteConvenio, codigoPrestador, indices)
  const prestadorDivergente = Boolean(
    prestador.codigo
      && prestador.comCadastro.length > 0
      && prestador.compativeis.length === 0
  )
  const candidatos = { porGuia, porLote: porLoteConvenio, porLoteConvenio, porProtocolo, prestador: prestador.compativeis }

  if (loteResult.ambiguo) {
    return resultadoSemVinculo('lote_sem_prefixo_ambiguo', tipo, { candidatos })
  }

  // Recurso de glosa permanece estrito: divergência do código do prestador bloqueia o vínculo.
  if (tipo.ehRecurso && prestadorDivergente) {
    return resultadoSemVinculo('codigo_prestador_divergente', tipo, {
      candidatos,
      alerta: 'codigo_prestador_divergente',
    })
  }

  if (tipo.ehRecurso) {
    const porLotePrestador = unico(prestador.compativeis)
    if (porLotePrestador) {
      if (porGuia.length) {
        const confirmados = intersectarCandidatos(prestador.compativeis, porGuia)
        if (confirmados.length === 1) return { conciliacao: confirmados[0], criterio: 'lote_convenio_prestador_guia', tipo }
        if (confirmados.length === 0) return resultadoSemVinculo('lote_prestador_guia_conflitantes', tipo, { candidatos })
      }
      return { conciliacao: porLotePrestador, criterio: 'lote_convenio_prestador', tipo }
    }

    if (porLoteConvenio.length && porGuia.length) {
      const confirmados = intersectarCandidatos(porLoteConvenio, porGuia)
      const confirmado = unico(confirmados)
      if (confirmado) return { conciliacao: confirmado, criterio: 'lote_convenio_guia', tipo }
      if (confirmados.length === 0) return resultadoSemVinculo('lote_guia_conflitantes', tipo, { candidatos })
    }

    return resultadoSemVinculo('recurso_nao_localizado', tipo, { candidatos })
  }

  // Produção Médica: lote + protocolo são a identidade forte do movimento.
  // O número do XML (ex.: 450) já é indexado contra o lote cadastrado (ex.: AMB/450).
  // Divergência do código do prestador vira alerta quando duas evidências independentes confirmam o lote.
  if (porLoteConvenio.length && porProtocolo.length) {
    const confirmados = intersectarCandidatos(porLoteConvenio, porProtocolo)
    const confirmado = unico(confirmados)
    if (confirmado) {
      return resultadoComAlertaPrestador(confirmado, 'protocolo_lote_producao', tipo, prestadorDivergente)
    }
    if (confirmados.length === 0) return resultadoSemVinculo('protocolo_lote_conflitantes', tipo, { candidatos })
  }

  if (porLoteConvenio.length && porGuia.length) {
    const confirmados = intersectarCandidatos(porLoteConvenio, porGuia)
    const confirmado = unico(confirmados)
    if (confirmado) {
      return resultadoComAlertaPrestador(confirmado, 'lote_guia_producao', tipo, prestadorDivergente)
    }
    if (confirmados.length === 0) return resultadoSemVinculo('lote_guia_conflitantes', tipo, { candidatos })
  }

  if (porGuia.length && porProtocolo.length) {
    const confirmados = intersectarCandidatos(porGuia, porProtocolo)
    const confirmado = unico(confirmados)
    if (confirmado) {
      return resultadoComAlertaPrestador(confirmado, 'protocolo_guia_producao', tipo, prestadorDivergente)
    }
    if (confirmados.length === 0) return resultadoSemVinculo('protocolo_guia_conflitantes', tipo, { candidatos })
  }

  if (prestadorDivergente) {
    return resultadoSemVinculo('codigo_prestador_divergente', tipo, {
      candidatos,
      alerta: 'codigo_prestador_divergente',
    })
  }

  const porLotePrestador = unico(prestador.compativeis)
  if (porLotePrestador) return { conciliacao: porLotePrestador, criterio: 'lote_convenio_prestador_producao', tipo }

  return resultadoSemVinculo('producao_nao_localizada', tipo, { candidatos })
}
