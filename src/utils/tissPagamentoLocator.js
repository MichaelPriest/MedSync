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
  const protocolosDemonstrativos = Array.isArray(conciliacao?.metadata?.demonstrativos_pagamento)
    ? conciliacao.metadata.demonstrativos_pagamento.map(item => item?.numero_protocolo ?? item?.numeroProtocolo)
    : []
  return [
    conciliacao?.protocolo,
    conciliacao?.numero_protocolo,
    conciliacao?.metadata?.protocolo,
    conciliacao?.metadata?.numero_protocolo,
    conciliacao?.metadata?.xml_processado?.numero_protocolo,
    ...protocolosMetadata,
    ...protocolosDemonstrativos,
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

const divergenciaPrestador = (conciliacao, codigoPrestador, indices) => {
  const resultado = filtrarPorCodigoPrestador([conciliacao], codigoPrestador, indices)
  return Boolean(resultado.codigo && resultado.comCadastro.length > 0 && resultado.compativeis.length === 0)
}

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
  const loteGlobalResult = candidatosPorLote(identidadeLote, null, indices)
  const porLoteConvenio = loteResult.candidatos
  const porLoteGlobal = loteGlobalResult.candidatos
  const porGuiaGlobal = candidatosUnicosPorGuias(guias, indices)
  const porGuia = filtrarConvenio(porGuiaGlobal, convenioId)
  const porProtocoloGlobal = protocolo ? (indices.porProtocolo.get(protocolo) || []) : []
  const porProtocolo = filtrarConvenio(porProtocoloGlobal, convenioId)
  const prestador = filtrarPorCodigoPrestador(porLoteConvenio, codigoPrestador, indices)
  const prestadorGlobal = filtrarPorCodigoPrestador(porLoteGlobal, codigoPrestador, indices)
  const candidatos = {
    porGuia,
    porGuiaGlobal,
    porLote: porLoteConvenio,
    porLoteConvenio,
    porLoteGlobal,
    porProtocolo,
    porProtocoloGlobal,
    prestador: prestador.compativeis,
  }

  // Recurso: alguns XMLs Bradesco usam ANS/CNPJ diferente da conciliação original.
  // Fora do convênio só aceitamos o vínculo quando lote + protocolo histórico + guia
  // convergem globalmente para uma única conciliação. Isso evita vínculo por lote isolado.
  if (tipo.ehRecurso && protocolo && porLoteGlobal.length && porProtocoloGlobal.length && porGuiaGlobal.length) {
    const porLoteEProtocolo = intersectarCandidatos(porLoteGlobal, porProtocoloGlobal)
    const confirmadosGlobais = intersectarCandidatos(porLoteEProtocolo, porGuiaGlobal)
    const confirmadoGlobal = unico(confirmadosGlobais)
    if (confirmadoGlobal) {
      const alertas = []
      if (convenioId && String(confirmadoGlobal?.convenio_id || '') !== String(convenioId)) alertas.push('convenio_divergente')
      if (divergenciaPrestador(confirmadoGlobal, codigoPrestador, indices)) alertas.push('codigo_prestador_divergente')
      return {
        conciliacao: confirmadoGlobal,
        criterio: 'recurso_protocolo_lote_guia_global',
        tipo,
        ...(alertas.length ? { alerta: alertas[0], alertas } : {}),
      }
    }
    if (confirmadosGlobais.length > 1) {
      return resultadoSemVinculo('recurso_protocolo_lote_guia_global_ambiguo', tipo, { candidatos })
    }
  }

  // Recurso: o ANS/código do demonstrativo pode representar apenas uma das operadoras,
  // embora o arquivo contenha lotes dos dois cadastros Bradesco. Quando o lote identifica
  // uma única conciliação globalmente, use-a sem exigir igualdade do convenioId do arquivo.
  // Se as guias identificarem outra conciliação, bloqueie o vínculo; nunca escolha por suposição.
  if (tipo.ehRecurso && porLoteGlobal.length && porLoteConvenio.length === 0) {
    const candidatoGlobalPorLote = unico(porLoteGlobal)
    // Se o protocolo do recurso coincide com a identidade histórica de outra conciliação,
    // não cruze convênio por lote + protocolo sem uma guia que confirme a mesma conciliação.
    if (candidatoGlobalPorLote && porProtocoloGlobal.some(item => String(item.id) === String(candidatoGlobalPorLote.id)) && porGuiaGlobal.length === 0) {
      return resultadoSemVinculo('recurso_protocolo_lote_sem_guia_confirmatoria', tipo, { candidatos })
    }
    if (candidatoGlobalPorLote) {
      if (porGuiaGlobal.length && !porGuiaGlobal.some(item => String(item.id) === String(candidatoGlobalPorLote.id))) {
        return resultadoSemVinculo('lote_guia_conflitantes', tipo, { candidatos })
      }
      const alertas = []
      if (convenioId && String(candidatoGlobalPorLote?.convenio_id || '') !== String(convenioId)) alertas.push('convenio_divergente')
      if (divergenciaPrestador(candidatoGlobalPorLote, codigoPrestador, indices)) alertas.push('codigo_prestador_divergente')
      return {
        conciliacao: candidatoGlobalPorLote,
        criterio: 'recurso_lote_global_unico',
        tipo,
        ...(alertas.length ? { alerta: alertas[0], alertas } : {}),
      }
    }

    // Se o mesmo lote existir em mais de uma conciliação, só as guias podem desambiguar.
    const confirmadosPorGuiaGlobal = intersectarCandidatos(porLoteGlobal, porGuiaGlobal)
    const confirmadoPorGuiaGlobal = unico(confirmadosPorGuiaGlobal)
    if (confirmadoPorGuiaGlobal) {
      const alertas = []
      if (convenioId && String(confirmadoPorGuiaGlobal?.convenio_id || '') !== String(convenioId)) alertas.push('convenio_divergente')
      if (divergenciaPrestador(confirmadoPorGuiaGlobal, codigoPrestador, indices)) alertas.push('codigo_prestador_divergente')
      return {
        conciliacao: confirmadoPorGuiaGlobal,
        criterio: 'recurso_lote_guia_global',
        tipo,
        ...(alertas.length ? { alerta: alertas[0], alertas } : {}),
      }
    }
    if (porLoteGlobal.length > 1) {
      return resultadoSemVinculo('recurso_lote_global_ambiguo', tipo, { candidatos })
    }
  }

  if (loteResult.ambiguo) {
    return resultadoSemVinculo('lote_sem_prefixo_ambiguo', tipo, { candidatos })
  }

  // Produção: lote + protocolo são a identidade financeira mais forte disponível.
  // Se ambos apontam para uma única conciliação, uma divergência cadastral do código
  // do prestador não deve impedir a importação; o vínculo é mantido com alerta.
  if (!tipo.ehRecurso && porLoteConvenio.length && porProtocolo.length) {
    const confirmados = intersectarCandidatos(porLoteConvenio, porProtocolo)
    const confirmado = unico(confirmados)
    if (confirmado) {
      const prestadorDivergente = divergenciaPrestador(confirmado, codigoPrestador, indices)
      return {
        conciliacao: confirmado,
        criterio: 'protocolo_lote_producao',
        tipo,
        ...(prestadorDivergente ? { alerta: 'codigo_prestador_divergente' } : {}),
      }
    }
    if (confirmados.length === 0) return resultadoSemVinculo('protocolo_lote_conflitantes', tipo, { candidatos })
  }

  // Alguns retornos Bradesco são emitidos por um registro ANS diferente daquele usado
  // na conciliação original. Só fazemos fallback fora do convênio quando lote + protocolo
  // coincidem globalmente em exatamente uma conciliação. Lote isolado nunca é suficiente.
  if (!tipo.ehRecurso && convenioId && protocolo && porLoteGlobal.length && porProtocoloGlobal.length) {
    const confirmadosGlobais = intersectarCandidatos(porLoteGlobal, porProtocoloGlobal)
    const confirmadoGlobal = unico(confirmadosGlobais)
    if (confirmadoGlobal && String(confirmadoGlobal?.convenio_id || '') !== String(convenioId)) {
      const alertas = ['convenio_divergente']
      if (divergenciaPrestador(confirmadoGlobal, codigoPrestador, indices)) alertas.push('codigo_prestador_divergente')
      return {
        conciliacao: confirmadoGlobal,
        criterio: 'protocolo_lote_global_operadora_divergente',
        tipo,
        alerta: alertas[0],
        alertas,
      }
    }
    if (confirmadosGlobais.length > 1) {
      const confirmadosPrestador = intersectarCandidatos(confirmadosGlobais, prestadorGlobal.compativeis)
      const confirmadoPrestador = unico(confirmadosPrestador)
      if (confirmadoPrestador) {
        const alertas = []
        if (convenioId && String(confirmadoPrestador?.convenio_id || '') !== String(convenioId)) {
          alertas.push('convenio_divergente')
        }
        return {
          conciliacao: confirmadoPrestador,
          criterio: 'protocolo_lote_prestador_global_operadora_divergente',
          tipo,
          ...(alertas.length ? { alerta: alertas[0], alertas } : {}),
        }
      }

      return resultadoSemVinculo('protocolo_lote_global_ambiguo', tipo, {
        candidatos: {
          ...candidatos,
          prestadorGlobal: prestadorGlobal.compativeis,
        },
      })
    }
  }

  // Recurso Bradesco: o protocolo do XML é o protocolo do recurso, não necessariamente
  // o protocolo do faturamento. Ainda assim, lote isolado não pode resolver lotes globais
  // duplicados nem sobrepor divergência explícita de prestador.
  if (tipo.ehRecurso && porLoteConvenio.length) {
    if (porLoteConvenio.length > 1) {
      return resultadoSemVinculo('recurso_lote_convenio_ambiguo', tipo, { candidatos })
    }

    if (porLoteGlobal.length > 1) {
      const confirmadosPorGuiaGlobal = intersectarCandidatos(porLoteGlobal, porGuiaGlobal)
      const confirmadoPorGuiaGlobal = unico(confirmadosPorGuiaGlobal)
      if (confirmadoPorGuiaGlobal) {
        const alertas = []
        if (convenioId && String(confirmadoPorGuiaGlobal?.convenio_id || '') !== String(convenioId)) alertas.push('convenio_divergente')
        if (divergenciaPrestador(confirmadoPorGuiaGlobal, codigoPrestador, indices)) alertas.push('codigo_prestador_divergente')
        return {
          conciliacao: confirmadoPorGuiaGlobal,
          criterio: 'lote_guia_global',
          tipo,
          ...(alertas.length ? { alerta: alertas[0], alertas } : {}),
        }
      }

      const confirmadosPorPrestadorGlobal = intersectarCandidatos(porLoteGlobal, prestadorGlobal.compativeis)
      const confirmadoPorPrestadorGlobal = unico(confirmadosPorPrestadorGlobal)
      if (confirmadoPorPrestadorGlobal) {
        const alertas = []
        if (convenioId && String(confirmadoPorPrestadorGlobal?.convenio_id || '') !== String(convenioId)) alertas.push('convenio_divergente')
        return {
          conciliacao: confirmadoPorPrestadorGlobal,
          criterio: 'lote_global_prestador',
          tipo,
          ...(alertas.length ? { alerta: alertas[0], alertas } : {}),
        }
      }
      return resultadoSemVinculo('recurso_lote_global_ambiguo', tipo, { candidatos })
    }

    const candidatoLoteConvenio = porLoteConvenio[0]
    if (porGuia.length) {
      if (!porGuia.some(item => String(item.id) === String(candidatoLoteConvenio.id))) {
        // Alguns retornos de recurso reutilizam numeroGuiaPrestador em lotes/unidades
        // diferentes. A guia da operadora distingue as contas reais. Só descartamos
        // esse conflito fraco quando lote único + protocolo histórico coincidem e
        // nenhuma guia da operadora aponta para outra conciliação.
        const protocoloDoMesmoLote = porProtocolo.some(
          item => String(item.id) === String(candidatoLoteConvenio.id)
        )
        const todasGuiasComIdentificadorOperadora = guias.length > 0 && guias.every(
          guia => normalizarIdentificadorTiss(guia.numeroGuiaOperadora ?? guia.numero_guia_operadora)
        )
        const conflitoGuiaOperadora = guias.some(guia => {
          const numeroOperadora = normalizarIdentificadorTiss(guia.numeroGuiaOperadora ?? guia.numero_guia_operadora)
          const encontrados = indices.porGuiaOperadora.get(numeroOperadora) || []
          return encontrados.some(item => String(item.id) !== String(candidatoLoteConvenio.id))
        })
        if (
          protocoloDoMesmoLote
          && todasGuiasComIdentificadorOperadora
          && !conflitoGuiaOperadora
          && !divergenciaPrestador(candidatoLoteConvenio, codigoPrestador, indices)
        ) {
          return {
            conciliacao: candidatoLoteConvenio,
            criterio: 'recurso_lote_protocolo_guia_prestador_reutilizado',
            tipo,
            alerta: 'numero_guia_prestador_reutilizado',
          }
        }
        return resultadoSemVinculo('lote_guia_conflitantes', tipo, { candidatos })
      }
      return { conciliacao: candidatoLoteConvenio, criterio: 'lote_convenio_guia', tipo }
    }

    if (prestador.codigo && prestador.comCadastro.length > 0 && prestador.compativeis.length === 0) {
      return resultadoSemVinculo('codigo_prestador_divergente', tipo, {
        candidatos,
        alerta: 'codigo_prestador_divergente',
      })
    }

    if (prestador.compativeis.some(item => String(item.id) === String(candidatoLoteConvenio.id))) {
      return { conciliacao: candidatoLoteConvenio, criterio: 'lote_convenio_prestador', tipo }
    }

    if (porProtocolo.some(item => String(item.id) === String(candidatoLoteConvenio.id))) {
      return { conciliacao: candidatoLoteConvenio, criterio: 'recurso_protocolo_lote_convenio', tipo }
    }

    return {
      conciliacao: candidatoLoteConvenio,
      criterio: 'recurso_lote_convenio',
      tipo,
    }
  }

  if (prestador.codigo && prestador.comCadastro.length > 0 && prestador.compativeis.length === 0) {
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

    // Protocolo + lote no mesmo convênio são suficientes quando o demonstrativo
    // de recurso não traz números de guia que já estejam indexados na conciliação.
    // Não aplica esse fallback entre convênios nem quando há mais de um candidato.
    if (porLoteConvenio.length && porProtocolo.length) {
      const confirmadosPorProtocoloLote = intersectarCandidatos(porLoteConvenio, porProtocolo)
      const confirmadoPorProtocoloLote = unico(confirmadosPorProtocoloLote)
      if (confirmadoPorProtocoloLote) {
        return {
          conciliacao: confirmadoPorProtocoloLote,
          criterio: 'recurso_protocolo_lote_convenio',
          tipo,
        }
      }
      if (confirmadosPorProtocoloLote.length > 1) {
        return resultadoSemVinculo('recurso_protocolo_lote_ambiguo', tipo, { candidatos })
      }
    }

    if (porLoteConvenio.length && porGuia.length) {
      const confirmados = intersectarCandidatos(porLoteConvenio, porGuia)
      const confirmado = unico(confirmados)
      if (confirmado) return { conciliacao: confirmado, criterio: 'lote_convenio_guia', tipo }
      if (confirmados.length === 0) return resultadoSemVinculo('lote_guia_conflitantes', tipo, { candidatos })
    }

    return resultadoSemVinculo('recurso_nao_localizado', tipo, { candidatos })
  }

  if (porGuia.length && porProtocolo.length) {
    const confirmados = intersectarCandidatos(porGuia, porProtocolo)
    const confirmado = unico(confirmados)
    if (confirmado) return { conciliacao: confirmado, criterio: 'protocolo_guia_producao', tipo }
    if (confirmados.length === 0) return resultadoSemVinculo('protocolo_guia_conflitantes', tipo, { candidatos })
  }

  const porLotePrestador = unico(prestador.compativeis)
  if (porLotePrestador) return { conciliacao: porLotePrestador, criterio: 'lote_convenio_prestador_producao', tipo }

  if (porLoteConvenio.length && porGuia.length) {
    const confirmados = intersectarCandidatos(porLoteConvenio, porGuia)
    const confirmado = unico(confirmados)
    if (confirmado) return { conciliacao: confirmado, criterio: 'lote_guia_producao', tipo }
    if (confirmados.length === 0) return resultadoSemVinculo('lote_guia_conflitantes', tipo, { candidatos })
  }

  return resultadoSemVinculo('producao_nao_localizada', tipo, { candidatos })
}
