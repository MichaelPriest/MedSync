import { normalizeTissDemonstrativeType, normalizeTissProtocolStatus } from './tissDomains.ts'

export const TISS_RETURN_VERSIONS = Object.freeze([
  '3.05.00',
  '4.00.00',
  '4.00.01',
  '4.01.00',
  '4.02.00',
  '4.03.00',
])

export const TISS_RETURN_TYPES = Object.freeze({
  ANALISE_CONTA: 'DEMONSTRATIVO_ANALISE_CONTA',
  PAGAMENTO: 'DEMONSTRATIVO_PAGAMENTO',
  PAGAMENTO_ODONTOLOGICO: 'DEMONSTRATIVO_PAGAMENTO_ODONTOLOGICO',
  SITUACAO_DEMONSTRATIVO_RETORNO: 'SITUACAO_DEMONSTRATIVO_RETORNO',
  STATUS_PROTOCOLO: 'STATUS_PROTOCOLO',
  RETORNO_RECURSO_GLOSA: 'RETORNO_RECURSO_GLOSA',
  STATUS_RECURSO_GLOSA: 'STATUS_RECURSO_GLOSA',
  RETORNO_TECNICO_INFORMATIVO: 'RETORNO_TECNICO_INFORMATIVO',
  ERRO_NEGOCIO: 'ERRO_NEGOCIO',
})

const XML_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

const decodeXml = (value = '') => String(value)
  .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
  .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16)))
  .replace(/&(amp|lt|gt|quot|apos);/g, (match, name) => XML_ENTITIES[name] || match)
  .trim()

const canonicalVersion = (value = '') => {
  const raw = String(value).trim()
  if (!raw) return null
  const parts = raw.match(/\b(\d{1,2})[._-](\d{1,2})[._-](\d{1,2})\b/)
  if (parts) return `${Number(parts[1])}.${parts[2].padStart(2, '0')}.${parts[3].padStart(2, '0')}`
  const digits = raw.replace(/\D/g, '')
  if (digits.length === 6) return `${Number(digits.slice(0, 2))}.${digits.slice(2, 4)}.${digits.slice(4, 6)}`
  return raw.replace(/^0(?=\d\.)/, '')
}

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const tagRegex = (tag, global = false) => new RegExp(
  `<(?:[A-Za-z_][\\w.-]*:)?${escapeRegex(tag)}(?=[\\s>])[^>]*>([\\s\\S]*?)<\\/(?:[A-Za-z_][\\w.-]*:)?${escapeRegex(tag)}\\s*>`,
  global ? 'gi' : 'i',
)
const first = (xml, tags = []) => {
  for (const tag of tags) {
    const match = String(xml || '').match(tagRegex(tag))
    if (match?.[1] !== undefined) return decodeXml(match[1].replace(/<[^>]+>/g, ''))
  }
  return ''
}
const blocks = (xml, tags = []) => {
  const result = []
  for (const tag of tags) {
    const regex = tagRegex(tag, true)
    let match
    while ((match = regex.exec(String(xml || ''))) !== null) {
      result.push(match[1])
      if (match.index === regex.lastIndex) regex.lastIndex += 1
    }
  }
  return result
}
const money = (value) => {
  const raw = String(value ?? '').trim()
  if (!raw) return 0
  const normalized = raw.includes(',') && raw.includes('.') ? raw.replace(/\./g, '').replace(',', '.') : raw.replace(',', '.')
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : 0
}
const firstMoney = (xml, tags) => money(first(xml, tags))
const sumMoney = (items, field) => items.reduce((sum, item) => sum + money(item?.[field]), 0)

export const detectTissReturnVersion = (xml) => {
  const explicit = canonicalVersion(first(xml, ['Padrao', 'padrao', 'versaoPadrao', 'versaoTISS']))
  if (TISS_RETURN_VERSIONS.includes(explicit)) return explicit
  const source = String(xml || '')
  for (const version of TISS_RETURN_VERSIONS) {
    const [major, minor, patch] = version.split('.')
    const schemaToken = `${major}[_-]${minor}[_-]${patch}`
    if (new RegExp(`(?:tissV?|versao)[_-]?0?${schemaToken}`, 'i').test(source)) return version
    if (source.includes(`${major}${minor}${patch}`) || source.includes(`0${major}${minor}${patch}`)) return version
  }
  return explicit
}

export const detectTissReturnType = (xml) => {
  const source = String(xml || '')
  if (/(?:<|:)demonstrativoAnaliseConta\b/i.test(source)) return TISS_RETURN_TYPES.ANALISE_CONTA
  if (/(?:<|:)demonstrativoPagamentoOdonto\b/i.test(source)) return TISS_RETURN_TYPES.PAGAMENTO_ODONTOLOGICO
  if (/(?:<|:)demonstrativoPagamento\b/i.test(source)) return TISS_RETURN_TYPES.PAGAMENTO
  if (/(?:<|:)situacaoDemonstrativoRetorno\b/i.test(source)) return TISS_RETURN_TYPES.SITUACAO_DEMONSTRATIVO_RETORNO
  if (/(?:<|:)(?:situacaoProtocoloWS|situacaoDoProtocolo|detalheLote)\b/i.test(source)) return TISS_RETURN_TYPES.STATUS_PROTOCOLO
  if (/(?:<|:)reciboGlosaStatus\b/i.test(source)) return TISS_RETURN_TYPES.STATUS_RECURSO_GLOSA
  if (/(?:<|:)respostaRecursoGlosa\b/i.test(source) && /(?:<|:)mensagemErro\b/i.test(source) && !/(?:<|:)(?:reciboGlosa|reciboGlosaOdonto)\b/i.test(source)) return TISS_RETURN_TYPES.ERRO_NEGOCIO
  if (/(?:<|:)(?:respostaRecursoGlosa|glosaRecibo|glosaReciboOdonto|reciboGlosa|reciboGlosaOdonto)\b/i.test(source)) return TISS_RETURN_TYPES.RETORNO_RECURSO_GLOSA
  if (/(?:<|:)(?:situacaoProtocoloRecurso|situacaoRecursoGlosa|statusRecursoGlosa)\b/i.test(source)) return TISS_RETURN_TYPES.STATUS_RECURSO_GLOSA
  if (/(?:<|:)(?:mensagemErro|Fault)\b/i.test(source) || /(?:<|:)(?:codigoErro|codigoFalha)\b/i.test(source)) return TISS_RETURN_TYPES.ERRO_NEGOCIO
  if (/(?:<|:)(?:recebimentoLote|recebimentoAnexo|recebimentoRecursoGlosa|protocoloRecebimento|protocoloRecebimentoAnexo|reciboCancelaGuia|reciboComunicacao|recebimentoDocumentos|recebimentoDocumento|reciboDocumentos|reciboDocumento|respostaElegibilidade|reciboElegibilidade|autorizacaoServicos|autorizacaoServico|autorizacaoProcedimento|situacaoAutorizacao|situacaoProtocoloAnexo)\b/i.test(source)) return TISS_RETURN_TYPES.RETORNO_TECNICO_INFORMATIVO
  if (/(?:<|:)operadoraParaPrestador\b/i.test(source)) return TISS_RETURN_TYPES.RETORNO_TECNICO_INFORMATIVO
  return null
}

const firstPresentMoney = (xml, tags) => {
  const raw = first(xml, tags)
  return raw === '' ? null : money(raw)
}

const normalizeGuide = (xml) => {
  const motivosGlosa = blocks(xml, ['motivoGlosaGuia']).map((item) => ({
    codigo_glosa: first(item, ['codigoGlosa']),
    descricao_glosa: first(item, ['descricaoGlosa']),
  })).filter((item) => item.codigo_glosa || item.descricao_glosa)
  return {
    numero_guia_prestador: first(xml, ['numeroGuiaPrestador', 'numeroGuiaOrigem']),
    numero_guia_operadora: first(xml, ['numeroGuiaOperadora']),
    numero_carteira: first(xml, ['numeroCarteira', 'carteiraBeneficiario']),
    nome_beneficiario: first(xml, ['nomeBeneficiario']),
    situacao_guia: first(xml, ['situacaoGuia']),
    codigo_glosa: motivosGlosa.length === 1 ? motivosGlosa[0].codigo_glosa : first(xml, ['codigoGlosaGuia', 'codigoGlosa']),
    descricao_glosa: motivosGlosa.length === 1 ? motivosGlosa[0].descricao_glosa : first(xml, ['descricaoGlosaGuia', 'descricaoGlosa']),
    motivos_glosa: motivosGlosa,
    valor_informado: firstMoney(xml, ['valorInformadoGuia', 'valorTotalInformadoGuia', 'valorInformado']),
    valor_processado: firstMoney(xml, ['valorProcessadoGuia', 'valorTotalProcessadoGuia', 'valorProcessado']),
    valor_liberado: firstMoney(xml, ['valorLiberadoGuia', 'valorTotalLiberadoGuia', 'valorLiberado']),
    valor_glosa: firstMoney(xml, ['valorGlosaGuia', 'valorTotalGlosaGuia', 'valorGlosa', 'valorGlosaEstorno']),
    valor_glosa_explicito: first(xml, ['valorGlosaGuia', 'valorTotalGlosaGuia', 'valorGlosa', 'valorGlosaEstorno']) !== '',
  }
}

const normalizeGlosaItems = (xml, guide = {}) => {
  const result = []
  const details = blocks(xml, ['detalhesGuia'])
  for (const detail of details) {
    const procedure = blocks(detail, ['procedimento'])[0] || detail
    const relations = blocks(detail, ['relacaoGlosa'])
    for (const relation of relations) {
      const codigoGlosa = first(relation, ['tipoGlosa'])
      const valorGlosa = firstMoney(relation, ['valorGlosa'])
      if (!codigoGlosa && valorGlosa <= 0) continue
      result.push({
        sequencial_item: first(detail, ['sequencialItem']),
        data_realizacao: first(detail, ['dataRealizacao']) || null,
        quantidade_executada: firstPresentMoney(detail, ['qtdExecutada']),
        valores_demonstrativo_confirmados: first(detail, ['valorInformado']) !== '' && first(detail, ['valorLiberado']) !== '',
        codigo_tabela: first(procedure, ['codigoTabela']),
        codigo_procedimento: first(procedure, ['codigoProcedimento']),
        descricao_procedimento: first(procedure, ['descricaoProcedimento']),
        codigo_glosa: codigoGlosa,
        descricao_glosa: '',
        valor_glosa: valorGlosa,
        valor_informado: firstMoney(detail, ['valorInformado']),
        valor_processado: firstMoney(detail, ['valorProcessado']),
        valor_liberado: firstMoney(detail, ['valorLiberado']),
        numero_guia_prestador: first(xml, ['numeroGuiaPrestador', 'numeroGuiaOrigem']),
        numero_guia_operadora: first(xml, ['numeroGuiaOperadora']),
      })
    }
  }

  if (!details.length) {
    const legacyItems = blocks(xml, ['procedimentosRealizados', 'procedimento', 'itemGuia', 'itensGuia', 'procedimentoExecutado'])
    for (let index = 0; index < legacyItems.length; index += 1) {
      const item = legacyItems[index]
      const codigoGlosa = first(item, ['codigoGlosa', 'codGlosa', 'tipoGlosa', 'codigosGlosa'])
      const valorGlosa = firstMoney(item, ['valorGlosa', 'valorGlosaProcedimento', 'valorGlosaEstorno'])
      if (!codigoGlosa && valorGlosa <= 0) continue
      result.push({
        sequencial_item: first(item, ['sequencialItem']) || String(index + 1),
        data_realizacao: first(item, ['dataRealizacao']) || null,
        quantidade_executada: firstPresentMoney(item, ['qtdExecutada', 'quantidadeExecutada']),
        valores_demonstrativo_confirmados: first(item, ['valorInformado', 'valorInformadoProcedimento']) !== '' && first(item, ['valorLiberado', 'valorLiberadoProcedimento']) !== '',
        codigo_tabela: first(item, ['codigoTabela']),
        codigo_procedimento: first(item, ['codigoProcedimento']),
        descricao_procedimento: first(item, ['descricaoProcedimento']),
        codigo_glosa: codigoGlosa,
        descricao_glosa: first(item, ['descricaoGlosa']),
        valor_glosa: valorGlosa,
        valor_informado: firstMoney(item, ['valorInformado', 'valorInformadoProcedimento']),
        valor_processado: firstMoney(item, ['valorProcessado', 'valorProcessadoProcedimento']),
        valor_liberado: firstMoney(item, ['valorLiberado', 'valorLiberadoProcedimento']),
        numero_guia_prestador: first(xml, ['numeroGuiaPrestador', 'numeroGuiaOrigem']),
        numero_guia_operadora: first(xml, ['numeroGuiaOperadora']),
      })
    }
  }

  const guideReasons = blocks(xml, ['motivoGlosaGuia'])
  if (!result.length && guideReasons.length === 1 && money(guide.valor_glosa) > 0) {
    result.push({
      sequencial_item: 'GUIA',
      codigo_glosa: first(guideReasons[0], ['codigoGlosa']),
      descricao_glosa: first(guideReasons[0], ['descricaoGlosa']),
      valor_glosa: money(guide.valor_glosa),
      valor_informado: money(guide.valor_informado),
      valor_processado: money(guide.valor_processado),
      valor_liberado: money(guide.valor_liberado),
      numero_guia_prestador: guide.numero_guia_prestador || '',
      numero_guia_operadora: guide.numero_guia_operadora || '',
    })
  }
  return result
}

const guideBlocksInside = (xml) => {
  const relation = blocks(xml, ['relacaoGuias'])
  if (relation.length) return relation
  const direct = blocks(xml, ['dadosGuia', 'guiasTISS'])
  return direct.length ? direct : blocks(xml, ['guia'])
}

// Rótulo inequívoco de situação recebido em demonstrativo de análise.
// O XSD de entrada continua exigindo revalidação da projeção e o original fica intacto.
const analysisProtocolStatus = (value: string) =>
  value.trim().toLowerCase() === 'pagamento efetuado' ? '6' : value

const normalizeAnalysisGroup = (xml) => {
  const protocolScope = blocks(xml, ['dadosProtocolo'])[0] || xml
  const guideBlocks = guideBlocksInside(protocolScope).length ? guideBlocksInside(protocolScope) : guideBlocksInside(xml)
  const guias = []
  const glosas = []
  for (const guideBlock of guideBlocks) {
    const guide = normalizeGuide(guideBlock)
    if (guide.numero_guia_prestador || guide.numero_guia_operadora || guide.valor_informado || guide.valor_glosa) guias.push(guide)
    glosas.push(...normalizeGlosaItems(guideBlock, guide).map((item) => ({
      ...item,
      numero_guia_prestador: item.numero_guia_prestador || guide.numero_guia_prestador,
      numero_guia_operadora: item.numero_guia_operadora || guide.numero_guia_operadora,
    })))
  }
  if (!glosas.length) glosas.push(...normalizeGlosaItems(protocolScope))
  const valorInformado = firstPresentMoney(protocolScope, ['valorInformadoProtocolo', 'valorTotalInformado', 'valorInformado']) ?? sumMoney(guias, 'valor_informado')
  const valorProcessado = firstPresentMoney(protocolScope, ['valorProcessadoProtocolo', 'valorTotalProcessado', 'valorProcessado']) ?? sumMoney(guias, 'valor_processado')
  const valorLiberado = firstPresentMoney(protocolScope, ['valorLiberadoProtocolo', 'valorTotalLiberado', 'valorLiberado']) ?? sumMoney(guias, 'valor_liberado')
  const protocoloGlosaExplicita = firstPresentMoney(protocolScope, ['valorGlosaProtocolo', 'valorTotalGlosa', 'valorGlosa'])
  const glosaGuias = sumMoney(guias, 'valor_glosa')
  const glosaItens = sumMoney(glosas, 'valor_glosa')
  const valorGlosa = protocoloGlosaExplicita ?? (glosaGuias > 0 ? glosaGuias : glosaItens)
  const protocolReason = blocks(protocolScope, ['GlosaProtocolo'])[0]
  if (!glosas.length && valorGlosa > 0 && protocolReason) {
    glosas.push({
      sequencial_item: 'PROTOCOLO',
      codigo_glosa: first(protocolReason, ['codigoGlosa']),
      descricao_glosa: first(protocolReason, ['descricaoGlosa']),
      valor_glosa: valorGlosa,
      numero_guia_prestador: '',
      numero_guia_operadora: '',
    })
  }
  const guideGlosaDivergente = guideBlocks.some((guideBlock) => {
    const guide = normalizeGuide(guideBlock)
    if (!guide.valor_glosa_explicito) return false
    const related = glosas.filter((item) =>
      (guide.numero_guia_prestador && item.numero_guia_prestador === guide.numero_guia_prestador) ||
      (guide.numero_guia_operadora && item.numero_guia_operadora === guide.numero_guia_operadora)
    )
    return related.length > 0 && Math.abs(sumMoney(related, 'valor_glosa') - guide.valor_glosa) > 0.01
  })
  const protocoloGlosaDivergente = protocoloGlosaExplicita !== null && glosas.length > 0 &&
    Math.abs(sumMoney(glosas, 'valor_glosa') - protocoloGlosaExplicita) > 0.01
  const protocoloGuiaGlosaDivergente = protocoloGlosaExplicita !== null &&
    guias.some((guide) => guide.valor_glosa_explicito) &&
    Math.abs(glosaGuias - protocoloGlosaExplicita) > 0.01
  const glosaDivergente = guideGlosaDivergente || protocoloGlosaDivergente || protocoloGuiaGlosaDivergente
  return {
    numero_protocolo: first(protocolScope, ['numeroProtocolo', 'numeroProtocoloPrestador']),
    numero_lote: first(protocolScope, ['numeroLotePrestador', 'numeroLote']),
    data_protocolo: first(protocolScope, ['dataProtocolo']),
    situacao_protocolo: analysisProtocolStatus(first(protocolScope, ['situacaoProtocolo'])),
    totais: {
      valor_informado: valorInformado,
      valor_processado: valorProcessado,
      valor_liberado: valorLiberado,
      valor_glosa: valorGlosa,
    },
    guias,
    glosas,
    glosa_divergente: glosaDivergente,
    glosa_sem_detalhamento: valorGlosa > 0 && glosas.length === 0,
  }
}

const normalizeAnalysis = (xml) => {
  const scope = blocks(xml, ['demonstrativoAnaliseConta'])[0] || xml
  const accountBlocks = blocks(scope, ['dadosConta'])
  const protocolBlocks = accountBlocks.flatMap((account) => {
    const nested = blocks(account, ['dadosProtocolo'])
    return nested.length > 1 ? nested : [account]
  })
  let analises = protocolBlocks.map(normalizeAnalysisGroup).filter((item) => item.numero_protocolo || item.numero_lote || item.guias.length)
  if (!analises.length) {
    const directProtocols = blocks(scope, ['dadosProtocolo'])
    analises = (directProtocols.length ? directProtocols : [scope]).map(normalizeAnalysisGroup).filter((item) => item.numero_protocolo || item.numero_lote || item.guias.length)
  }

  const guias = analises.flatMap((item) => item.guias)
  const glosas = analises.flatMap((item) => item.glosas)
  const valorInformadoSomado = analises.reduce((sum, item) => sum + money(item.totais.valor_informado), 0)
  const valorProcessadoSomado = analises.reduce((sum, item) => sum + money(item.totais.valor_processado), 0)
  const valorLiberadoSomado = analises.reduce((sum, item) => sum + money(item.totais.valor_liberado), 0)
  const valorGlosaSomado = analises.reduce((sum, item) => sum + money(item.totais.valor_glosa), 0)
  const valorInformado = firstPresentMoney(scope, ['valorInformadoGeral']) ?? valorInformadoSomado
  const valorProcessado = firstPresentMoney(scope, ['valorProcessadoGeral']) ?? valorProcessadoSomado
  const valorLiberado = firstPresentMoney(scope, ['valorLiberadoGeral']) ?? valorLiberadoSomado
  const valorGlosaGeralExplicita = firstPresentMoney(scope, ['valorGlosaGeral'])
  const valorGlosa = valorGlosaGeralExplicita ?? valorGlosaSomado
  const glosaGeralDivergente = valorGlosaGeralExplicita !== null && Math.abs(valorGlosaGeralExplicita - valorGlosaSomado) > 0.01
  const firstGroup = analises[0] || {}

  return {
    tipo_demonstrativo_ans: '2',
    numero_protocolo: firstGroup.numero_protocolo || first(scope, ['numeroProtocolo', 'numeroProtocoloPrestador']),
    situacao_protocolo: firstGroup.situacao_protocolo || analysisProtocolStatus(first(scope, ['situacaoProtocolo'])),
    numero_demonstrativo: first(scope, ['numeroDemonstrativoAnaliseConta', 'numeroDemonstrativo']),
    numero_lote: firstGroup.numero_lote || first(scope, ['numeroLote', 'numeroLotePrestador']),
    data_emissao: first(scope, ['dataEmissao', 'dataEmissaoDemonstrativo']),
    observacao: first(scope, ['observacao']),
    totais: {
      valor_informado: valorInformado,
      valor_processado: valorProcessado,
      valor_liberado: valorLiberado,
      valor_glosa: valorGlosa,
    },
    analises,
    guias,
    glosas,
    glosa_divergente: glosaGeralDivergente || analises.some((item) => item.glosa_divergente),
  }
}

const normalizePayment = (xml) => {
  const scope = blocks(xml, ['demonstrativoPagamento'])[0] || xml
  const movimentos = []
  const guias = []
  const paymentGroups = blocks(scope, ['pagamentosPorData'])

  for (const group of paymentGroups) {
    const paymentData = blocks(group, ['dadosPagamento'])[0] || group
    const dataPagamento = first(paymentData, ['dataPagamento'])
    const protocolBlocks = blocks(group, ['relacaoProtocolos'])
    for (const protocol of protocolBlocks) {
      const numeroLote = first(protocol, ['numeroLote', 'numeroLotePrestador'])
      const numeroProtocolo = first(protocol, ['numeroProtocolo'])
      const guideBlocks = blocks(protocol, ['guiasDoLote'])
      const movementGuides = guideBlocks.map((guideXml) => {
        const normalizedGuide = normalizeGuide(guideXml)
        return {
          ...normalizedGuide,
          numero_lote: numeroLote,
          numero_protocolo: numeroProtocolo,
          data_pagamento: dataPagamento,
          tipo_pagamento_tiss: first(guideXml, ['tipoPagamento']),
        }
      }).filter((guide) => guide.numero_guia_prestador || guide.numero_guia_operadora || guide.valor_liberado)
      guias.push(...movementGuides)
      movimentos.push({
        numero_lote: numeroLote,
        numero_protocolo: numeroProtocolo,
        tipo_pagamento_tiss: first(protocol, ['tipoPagamento']) || movementGuides[0]?.tipo_pagamento_tiss || first(group, ['tipoPagamento']),
        data_pagamento: dataPagamento,
        valor_informado: firstMoney(protocol, ['valorInformado', 'valorInformadoLote']),
        valor_processado: firstMoney(protocol, ['valorProcessado', 'valorProcessadoLote']),
        valor_liberado: firstMoney(protocol, ['valorLiberado', 'valorLiberadoLote', 'valorPagamento']),
        valor_glosa: firstMoney(protocol, ['valorGlosa', 'valorGlosaLote']),
        guias: movementGuides,
      })
    }
  }

  if (!movimentos.length) {
    movimentos.push(...blocks(scope, ['dadosPagamento', 'pagamento', 'dadosLote', 'loteGuias']).map((item) => ({
      numero_lote: first(item, ['numeroLote', 'numeroLotePrestador']),
      numero_protocolo: first(item, ['numeroProtocolo']),
      tipo_pagamento_tiss: first(item, ['tipoPagamento']),
      data_pagamento: first(item, ['dataPagamento']),
      valor_informado: firstMoney(item, ['valorInformado', 'valorInformadoLote']),
      valor_processado: firstMoney(item, ['valorProcessado', 'valorProcessadoLote']),
      valor_liberado: firstMoney(item, ['valorLiberado', 'valorLiberadoLote', 'valorPagamento']),
      valor_glosa: firstMoney(item, ['valorGlosa', 'valorGlosaLote']),
      guias: [],
    })).filter((item) => item.numero_lote || item.numero_protocolo || item.valor_liberado))
  }

  const totalsScope = blocks(scope, ['totaisDemonstrativo'])[0] || scope
  const liquidTotalsScope = blocks(totalsScope, ['totaisLiquidosDemonstrativo'])[0] || totalsScope
  const valorInformadoMovimentos = movimentos.reduce((sum, item) => sum + money(item.valor_informado), 0)
  const valorProcessadoMovimentos = movimentos.reduce((sum, item) => sum + money(item.valor_processado), 0)
  const valorLiberadoMovimentos = movimentos.reduce((sum, item) => sum + money(item.valor_liberado), 0)
  const valorGlosaMovimentos = movimentos.reduce((sum, item) => sum + money(item.valor_glosa), 0)
  const normalizeDebitCredit = (item, paymentDate = '') => ({
    indicador: first(item, ['indicador']),
    tipo: first(item, ['tipoDebitoCredito']),
    tipo_debito_credito: first(item, ['tipoDebitoCredito']),
    codigo: first(item, ['codigoDbCr', 'codigoDebitoCredito', 'codigoTributo', 'codigo']),
    descricao: first(item, ['descricaoDbCr', 'descricaoDebitoCredito', 'descricao']),
    valor: firstMoney(item, ['valorDbCr', 'valorDebitoCredito', 'valor']),
    data: first(item, ['dataPagamento', 'data']) || paymentDate,
  })
  // Prefer per-date itemization to the repeated aggregate disclosure.
  const datedDebitCredits = paymentGroups.flatMap(group => {
    const date = first(blocks(group, ['dadosPagamento'])[0] || group, ['dataPagamento'])
    return blocks(group, ['debitosCreditosPorData']).flatMap(block => blocks(block, ['debitosCreditos', 'debitosCreditosContratado', 'debitosCreditosDemonstrativo']).map(item => normalizeDebitCredit(item, date)))
  })
  const debitos_creditos = datedDebitCredits.length ? datedDebitCredits : blocks(scope, ['debitosCreditos', 'debitosCreditosContratado', 'debitosCreditosDemonstrativo']).map(item => normalizeDebitCredit(item))
  const valorTributos = debitos_creditos
    .filter((item) => ['D', '1', 'DEBITO', 'DÉBITO'].includes(String(item.indicador || '').trim().toUpperCase()) &&
      ['01', '02', '03', '04', '05', '06'].includes(String(item.tipo_debito_credito || '').trim()))
    .reduce((sum, item) => sum + money(item.valor), 0)
  const firstMovement = movimentos[0] || {}

  return {
    tipo_demonstrativo_ans: '1',
    numero_protocolo: firstMovement.numero_protocolo || first(scope, ['numeroProtocolo']),
    numero_demonstrativo: first(scope, ['numeroDemonstrativoPagamento', 'numeroDemonstrativo']),
    data_emissao: first(scope, ['dataEmissao', 'dataEmissaoDemonstrativo']),
    data_pagamento: firstMovement.data_pagamento || first(scope, ['dataPagamento']),
    tipo_pagamento_tiss: firstMovement.tipo_pagamento_tiss || first(scope, ['tipoPagamento']),
    totais: {
      valor_informado: firstMoney(totalsScope, ['valorInformadoBruto', 'valorTotalInformado', 'valorInformadoGeral']) || valorInformadoMovimentos,
      valor_processado: firstMoney(totalsScope, ['valorProcessadoBruto', 'valorTotalProcessado', 'valorProcessadoGeral']) || valorProcessadoMovimentos,
      valor_liberado: firstMoney(totalsScope, ['valorLiberadoBruto', 'valorLiberadoDemonstrativo', 'valorTotalLiberado', 'valorLiberadoGeral']) || valorLiberadoMovimentos,
      valor_glosa: firstMoney(totalsScope, ['valorGlosaBruto', 'valorTotalGlosa', 'valorGlosaGeral']) || valorGlosaMovimentos,
      valor_debitos: firstMoney(liquidTotalsScope, ['totalDebitosDemonstrativo']),
      valor_tributos: Number(valorTributos.toFixed(2)),
      valor_creditos: firstMoney(liquidTotalsScope, ['totalCreditosdemonstrativo', 'totalCreditosDemonstrativo']),
      valor_liquido: firstMoney(liquidTotalsScope, ['valorLiberadoDemonstrativo', 'valorLiquidoDemonstrativo', 'valorRecebidoDemonstrativo']),
    },
    // Operational reporting uses protocol-level values, without changing the declared financial totals.
    totais_operacionais: paymentGroups.some(group => blocks(group, ['relacaoProtocolos']).length > 0) ? {
      valor_informado: Number(valorInformadoMovimentos.toFixed(2)),
      valor_processado: Number(valorProcessadoMovimentos.toFixed(2)),
      valor_liberado: Number(valorLiberadoMovimentos.toFixed(2)),
      valor_glosa: Number(valorGlosaMovimentos.toFixed(2)),
    } : null,
    movimentos,
    guias,
    debitos_creditos,
  }
}

const normalizeDentalPayment = (xml) => {
  const scope = blocks(xml, ['demonstrativoPagamentoOdonto'])[0] || xml
  const paymentGroups = blocks(scope, ['dadosPagamentoPorData'])
  const movimentos = []
  const guias = []
  const glosas = []

  for (const group of paymentGroups) {
    const dataPagamento = first(group, ['dataPagamento'])
    for (const protocol of blocks(group, ['protocolos'])) {
      const numeroLote = first(protocol, ['numeroLote'])
      const numeroProtocolo = first(protocol, ['numeroProtocolo'])
      const protocolTotals = blocks(protocol, ['totaisPorProtocolo'])[0] || protocol
      const movementGuides = []
      for (const guide of blocks(protocol, ['dadosPagamentoGuia'])) {
        const normalizedGuide = normalizeGuide(guide)
        const enrichedGuide = { ...normalizedGuide, numero_lote: numeroLote, numero_protocolo: numeroProtocolo, data_pagamento: dataPagamento }
        guias.push(enrichedGuide)
        movementGuides.push(enrichedGuide)
        glosas.push(...normalizeGlosaItems(guide).map((item) => ({ ...item, numero_guia_prestador: normalizedGuide.numero_guia_prestador, numero_guia_operadora: normalizedGuide.numero_guia_operadora })))
      }
      movimentos.push({
        numero_lote: numeroLote,
        numero_protocolo: numeroProtocolo,
        tipo_pagamento_tiss: '3',
        data_pagamento: dataPagamento,
        valor_informado: firstMoney(protocolTotals, ['valorTotalInformadoPorProtocolo']),
        valor_processado: firstMoney(protocolTotals, ['valorTotalProcessadoPorProtocolo']),
        valor_liberado: firstMoney(protocolTotals, ['valorTotalLiberadoPorProtocolo']),
        valor_glosa: firstMoney(protocolTotals, ['valorTotalGlosaPorProtocolo']),
        guias: movementGuides,
      })
    }
  }

  return {
    tipo_demonstrativo_ans: '3',
    numero_protocolo: movimentos[0]?.numero_protocolo || first(scope, ['numeroProtocolo']),
    numero_demonstrativo: first(scope, ['numeroDemonstrativo']),
    data_emissao: first(scope, ['dataEmissao', 'datafim']),
    data_pagamento: movimentos[0]?.data_pagamento || first(scope, ['dataPagamento']),
    tipo_pagamento_tiss: '3',
    totais: {
      valor_informado: firstMoney(scope, ['valorInformadoPorDemonstrativoData']),
      valor_processado: firstMoney(scope, ['valorlProcessadoPorDemonstrativo']),
      valor_liberado: firstMoney(scope, ['valorLiberadoPorDemonstrativo', 'valorRecebidoDemonstrativo']),
      valor_glosa: firstMoney(scope, ['valorlGlosaPorDemonstrativo']),
      valor_franquia: firstMoney(scope, ['valoFranquiaPorDemonstrativo']),
      valor_debitos: firstMoney(scope, ['totalDebitosDemonstativo']),
      valor_creditos: firstMoney(scope, ['totalCreditosDemonstrativo']),
      valor_recebido: firstMoney(scope, ['valorRecebidoDemonstrativo']),
    },
    movimentos,
    guias,
    glosas,
    observacao: first(scope, ['observacao']),
  }
}

const normalizeDemonstrativeSituation = (xml) => {
  const scope = blocks(xml, ['situacaoDemonstrativoRetorno'])[0] || xml
  const type = normalizeTissDemonstrativeType(first(scope, ['tipoDemonstrativo']))
  const status = normalizeTissProtocolStatus(first(scope, ['situacaoDemonstrativo']))
  return {
    tipo_demonstrativo_ans: type.code,
    tipo_demonstrativo: type.key,
    tipo_demonstrativo_label: type.label,
    numero_protocolo: first(scope, ['numeroProtocolo']),
    protocolo_solicitacao_demonstrativo: first(scope, ['protocoloSolicitacaoDemonstrativo']),
    data_situacao: first(scope, ['dataSituacaoDemonstrativo']),
    status: status.code,
    status_label: status.label,
    terminal: status.terminal,
    sucesso: status.success,
  }
}

const normalizeStatusProtocol = (xml) => {
  const statusScopes = blocks(xml, ['situacaoDoProtocolo'])
  const scopes = statusScopes.length ? statusScopes : [xml]
  const analises = []

  for (const statusScope of scopes) {
    const detailBlocks = blocks(statusScope, ['detalheLote'])
    const details = detailBlocks.length ? detailBlocks : [statusScope]
    for (const detail of details) {
      const status = normalizeTissProtocolStatus(first(detail, ['statusProtocolo']))
      const guideBlocks = blocks(detail, ['guias'])
      const guias = guideBlocks.map((guideXml) => {
        const guide = normalizeGuide(guideXml)
        return {
          numero_guia_prestador: guide.numero_guia_prestador,
          numero_guia_operadora: guide.numero_guia_operadora,
          numero_carteira: guide.numero_carteira,
          nome_beneficiario: guide.nome_beneficiario,
        }
      }).filter((guide) => guide.numero_guia_prestador || guide.numero_guia_operadora)

      const numeroProtocolo = first(detail, ['numeroProtocolo'])
      const numeroLote = first(detail, ['numeroLote'])
      if (!numeroProtocolo && !numeroLote && !status.code && !guias.length) continue

      // STATUS_PROTOCOLO is operational tracking only. valorTotalLote is not
      // a payment/analysis demonstrative and must never be converted into glosa.
      analises.push({
        fonte: 'STATUS_PROTOCOLO',
        numero_protocolo: numeroProtocolo,
        numero_lote: numeroLote,
        data_protocolo: first(detail, ['dataEnvioLote']),
        situacao_protocolo: status.code,
        situacao_protocolo_label: status.label,
        terminal: status.terminal,
        sucesso: status.success,
        // In official 4.x this is a complex type, not a scalar. Keep operational totals
        // apart from the financial contract (which must remain zero for status replies).
        valor_total_lote_informativo: firstMoney(detail, ['valorTotalLote']),
        valores_operacionais: (() => {
          const scope = blocks(detail, ['valorTotalLote'])[0] || ''
          return { valor_processado: firstMoney(scope, ['valorProcessado']), valor_glosa: firstMoney(scope, ['valorGlosa']), valor_liberado: firstMoney(scope, ['valorLiberado']) }
        })(),
        totais: {
          valor_informado: 0,
          valor_processado: 0,
          valor_liberado: 0,
          valor_glosa: 0,
        },
        guias,
        glosas: [],
      })
    }
  }

  const firstGroup = analises[0] || {}
  return {
    fonte: 'STATUS_PROTOCOLO',
    numero_protocolo: firstGroup.numero_protocolo || '',
    numero_lote: firstGroup.numero_lote || '',
    status: firstGroup.situacao_protocolo || '',
    status_label: firstGroup.situacao_protocolo_label || '',
    terminal: Boolean(firstGroup.terminal),
    sucesso: Boolean(firstGroup.sucesso),
    valor_total_lote_informativo: firstGroup.valor_total_lote_informativo || 0,
    valores_operacionais: firstGroup.valores_operacionais || {},
    totais: { valor_informado: 0, valor_processado: 0, valor_liberado: 0, valor_glosa: 0 },
    analises,
    guias: analises.flatMap((item) => item.guias || []),
    glosas: [],
  }
}

const normalizeTechnicalReturn = (xml, type) => {
  const errorScope = blocks(xml, ['mensagemErro', 'Fault'])[0] || xml
  const receiptScope = blocks(xml, [
    'protocoloRecebimento', 'protocoloRecebimentoAnexo', 'reciboCancelaGuia',
    'reciboComunicacao', 'reciboDocumentos', 'reciboDocumento', 'reciboElegibilidade',
    'recebimentoLote', 'recebimentoAnexo', 'recebimentoRecursoGlosa',
    'situacaoProtocoloAnexo', 'situacaoAutorizacao', 'autorizacaoServicos',
  ])[0] || xml
  return {
    tipo: type,
    tipo_transacao: first(xml, ['tipoTransacao']),
    numero_protocolo: first(receiptScope, ['numeroProtocolo', 'nrProtocoloRecursoGlosa', 'nrProtocoloRecursado', 'numeroProtocoloRecursado']),
    numero_lote: first(receiptScope, ['numeroLote', 'numeroLotePrestador']),
    data_resposta: first(receiptScope, ['dataRecebimento', 'dataRecebimentoRecurso', 'dataRegistroTransacao', 'dataSituacao']),
    codigo_erro: first(errorScope, ['codigoGlosa', 'codigoErro', 'codigoFalha', 'faultcode', 'faultCode']),
    descricao_erro: first(errorScope, ['descricaoGlosa', 'descricaoErro', 'faultstring', 'faultString', 'mensagem']),
    status_operacional: first(receiptScope, ['statusProtocolo', 'situacaoProtocolo', 'situacaoAutorizacao']),
    somente_informativo: type === TISS_RETURN_TYPES.RETORNO_TECNICO_INFORMATIVO,
    alteracao_financeira: false,
  }
}

const normalizeResource = (xml, type) => {
  const scope = blocks(xml, [
    'respostaRecursoGlosa', 'retornoRecursoGlosa', 'situacaoRecursoGlosa',
    'statusRecursoGlosa', 'reciboGlosa', 'reciboGlosaOdonto', 'reciboGlosaStatus',
  ])[0] || xml
  const itens = blocks(scope, [
    'respostaGuiaItens', 'respostaGuia', 'respostaRecursoItemOdonto',
    'respostaRecursoGuiaOdonto', 'recursoProcedimento', 'itensGuia', 'itemRecurso', 'procedimento',
  ]).map((item) => ({
    numero_guia_prestador: first(item, ['numeroGuiaPrestador']),
    numero_guia_operadora: first(item, ['numeroGuiaOperadora']),
    sequencial_item: first(item, ['sequencialItem']),
    codigo_glosa: first(item, ['codGlosaItem', 'codGlosaProc', 'codGlosaGuia', 'codGlosa', 'codigoGlosa']),
    valor_recursado: firstMoney(item, ['valorRecursado', 'valorRecurso']),
    valor_deferido: firstMoney(item, ['valorAcatadado', 'valorAcatado', 'valorDeferido']),
    valor_indeferido: firstMoney(item, ['valorIndeferido']),
    justificativa: first(item, ['justificativaOperadora', 'justificativaOPSnaoAcatadoGuia', 'justificativaItem', 'parecer']),
    status: first(item, ['recursoAcatado', 'recursoGuiaAcatado', 'recursoAcatadoGuia', 'situacao', 'statusRecurso', 'situacaoRecurso']),
  })).filter((item) => item.numero_guia_prestador || item.numero_guia_operadora || item.sequencial_item || item.codigo_glosa || item.valor_recursado || item.status)
  return {
    tipo: type,
    numero_protocolo: first(scope, ['nrProtocoloRecursoGlosa', 'nrProtocoloSituacaoRecursoGlosa', 'numeroProtocoloRecurso', 'numeroProtocolo', 'protocoloRecursoGlosa']),
    numero_protocolo_recursado: first(scope, ['nrProtocoloRecursado', 'numeroProtocoloRecursado']),
    numero_lote: first(scope, ['numeroLote', 'numeroLotePrestador']),
    data_resposta: first(scope, ['dataRecebimentoRecurso', 'dataResposta', 'dataProcessamento', 'dataProtocolo', 'dataRecurso', 'dataSituacao']),
    status: first(scope, ['situacaoRecurso', 'statusRecurso', 'situacao', 'situacaoProtocolo']),
    valor_recursado: firstMoney(scope, ['valorTotalRecursado', 'valorRecursado']),
    valor_deferido: firstMoney(scope, ['valorTotalAcatado', 'valorTotalDeferido', 'valorAcatadado', 'valorAcatado', 'valorDeferido']),
    valor_indeferido: firstMoney(scope, ['valorTotalIndeferido', 'valorIndeferido']),
    itens,
  }
}

export const normalizeTissReturnXml = (xml, options = {}) => {
  const source = String(xml || '').trim()
  if (!source) throw new Error('XML TISS vazio.')
  const version = canonicalVersion(options.version || detectTissReturnVersion(source) || '')
  if (!version || !TISS_RETURN_VERSIONS.includes(version)) throw new Error(`Versão TISS não suportada para retorno: ${version || 'não identificada'}.`)
  const detectedType = detectTissReturnType(source)
  const requestedTypeRaw = String(options.type || '').trim()
  const requestedType = Object.values(TISS_RETURN_TYPES).includes(requestedTypeRaw) ? requestedTypeRaw : ''
  if (requestedType && detectedType && requestedType !== detectedType) {
    throw new Error(`Tipo de retorno TISS divergente: fila=${requestedType}; XML=${detectedType}. A mensagem foi mantida para revisão.`)
  }
  const type = detectedType || requestedType
  if (!type || !Object.values(TISS_RETURN_TYPES).includes(type)) throw new Error('Tipo de retorno TISS não reconhecido.')

  const payload = type === TISS_RETURN_TYPES.ANALISE_CONTA
    ? normalizeAnalysis(source)
    : type === TISS_RETURN_TYPES.PAGAMENTO
      ? normalizePayment(source)
      : type === TISS_RETURN_TYPES.PAGAMENTO_ODONTOLOGICO
        ? normalizeDentalPayment(source)
        : type === TISS_RETURN_TYPES.SITUACAO_DEMONSTRATIVO_RETORNO
          ? normalizeDemonstrativeSituation(source)
          : type === TISS_RETURN_TYPES.STATUS_PROTOCOLO
            ? normalizeStatusProtocol(source)
            : [TISS_RETURN_TYPES.RETORNO_TECNICO_INFORMATIVO, TISS_RETURN_TYPES.ERRO_NEGOCIO].includes(type)
              ? normalizeTechnicalReturn(source, type)
              : normalizeResource(source, type)

  const protocolos = [...new Set([
    payload.numero_protocolo,
    ...blocks(source, ['numeroProtocolo', 'nrProtocoloRecursoGlosa', 'nrProtocoloRecursado', 'nrProtocoloSituacaoRecursoGlosa']).map((value) => decodeXml(value.replace(/<[^>]+>/g, ''))),
  ].filter(Boolean))]

  return {
    versao_tiss: version,
    tipo_mensagem: type,
    numero_protocolo: payload.numero_protocolo || protocolos[0] || '',
    numero_demonstrativo: payload.numero_demonstrativo || '',
    protocolos,
    payload,
  }
}
