import { HttpError } from './auth.ts'
import {
  buildTissHeader,
  buildTissWebServiceEnvelope,
  escapeXml,
  providerContractXml,
  md5,
} from './tiss.ts'
import {
  assertTissWebServiceCapability,
  TISS_WEBSERVICE_CAPABILITIES,
} from './tissCapabilities.ts'
import { groupResourceItems } from './tissResourceEvidence.mjs'

const trim = (value: unknown) => String(value ?? '').trim()
const money = (value: unknown) => {
  const number = Number(value)
  return Number.isFinite(number) ? Math.max(0, number) : 0
}
const isoDate = (value: unknown) => {
  const text = trim(value)
  if (!text) return ''
  const match = text.match(/^(\d{4}-\d{2}-\d{2})/)
  return match?.[1] || ''
}

export type TissResourceAppealItem = {
  numeroGuiaOrigem: string
  numeroGuiaOperadora: string
  senha?: string
  sequencialItem: string
  dataInicio: string
  dataFim?: string
  codigoTabela: string
  codigoProcedimento: string
  descricaoProcedimento?: string
  grauParticipacao?: string
  codigoGlosa: string
  valorRecursado: number
  justificativa: string
  loteCobrancaOrigem: string
  escopoRecurso?: 'guia' | 'item'
  codigosGlosaGuia?: string[]
  valorGlosaGuia?: number
  sourceKey?: string
}

export type TissResourceAppealInput = {
  nomeOperadora: string
  numeroProtocoloGlosa: string
  numeroLoteRecurso?: string
  numeroGuiaRecGlosaPrestador?: string
  numeroGuiaRecGlosaOperadora?: string
  dataRecurso?: string
  itens: TissResourceAppealItem[]
}

const normalizeItem = (item: any, index: number): TissResourceAppealItem => {
  const normalized = {
    numeroGuiaOrigem: trim(item?.numeroGuiaOrigem || item?.numero_guia_origem),
    numeroGuiaOperadora: trim(item?.numeroGuiaOperadora || item?.numero_guia_operadora),
    senha: trim(item?.senha),
    sequencialItem: trim(item?.sequencialItem || item?.sequencial_item),
    dataInicio: isoDate(item?.dataInicio || item?.data_inicio || item?.data_realizacao),
    dataFim: isoDate(item?.dataFim || item?.data_fim),
    codigoTabela: trim(item?.codigoTabela || item?.codigo_tabela),
    codigoProcedimento: trim(item?.codigoProcedimento || item?.codigo_procedimento),
    descricaoProcedimento: trim(item?.descricaoProcedimento || item?.descricao_procedimento),
    grauParticipacao: trim(item?.grauParticipacao || item?.grau_participacao),
    codigoGlosa: trim(item?.codigoGlosa || item?.codigo_glosa || item?.cod_glosa),
    valorRecursado: money(item?.valorRecursado ?? item?.valor_recursado ?? item?.valor_solicitado),
    justificativa: trim(item?.justificativa || item?.justificativaItem),
    loteCobrancaOrigem: trim(item?.loteCobrancaOrigem || item?.lote_cobranca_origem),
    escopoRecurso: (item?.escopoRecurso === 'guia' ? 'guia' : 'item') as 'guia' | 'item',
    codigosGlosaGuia: Array.isArray(item?.codigosGlosaGuia) ? item.codigosGlosaGuia.map(trim) : [],
    valorGlosaGuia: item?.valorGlosaGuia,
    sourceKey: trim(item?.sourceKey),
  }

  if (!normalized.numeroGuiaOrigem) throw new HttpError(400, `Item ${index + 1}: número da guia de origem não informado.`)
  if (!normalized.numeroGuiaOperadora) throw new HttpError(400, `Item ${index + 1}: número da guia da operadora não informado.`)
  if (normalized.escopoRecurso === 'item') {
    if (!/^\d{1,4}$/.test(normalized.sequencialItem) || Number(normalized.sequencialItem) <= 0) throw new HttpError(400, `Item ${index + 1}: sequencial original inválido.`)
    if (!normalized.dataInicio || normalized.dataInicio <= '1900-01-01') throw new HttpError(400, `Item ${index + 1}: data de realização/início não informada.`)
    if (!normalized.codigoProcedimento || !normalized.codigoTabela) throw new HttpError(400, `Item ${index + 1}: código ou tabela do procedimento não informado.`)
  }
  if (!normalized.codigoGlosa) throw new HttpError(400, `Item ${index + 1}: código de glosa não informado.`)
  if (normalized.valorRecursado <= 0) throw new HttpError(400, `Item ${index + 1}: valor recursado deve ser maior que zero.`)
  if (!normalized.justificativa) throw new HttpError(400, `Item ${index + 1}: justificativa do recurso não informada.`)
  if (!normalized.loteCobrancaOrigem) throw new HttpError(400, `Item ${index + 1}: lote de cobrança original não identificado.`)
  return normalized
}

export const buildResourceGlosaRequest = (config: any, operatorAns: string, input: TissResourceAppealInput, format: 'webservice' | 'portal' = 'webservice') => {
  const capability = assertTissWebServiceCapability(config?.versao_padrao, TISS_WEBSERVICE_CAPABILITIES.RECURSO_GLOSA)
  const name = trim(input?.nomeOperadora)
  const protocol = trim(input?.numeroProtocoloGlosa)
  if (!name) throw new HttpError(400, 'Nome da operadora não informado para o recurso de glosa.')
  if (!protocol) throw new HttpError(400, 'Protocolo da glosa não informado para o recurso.')

  const rawItems = Array.isArray(input?.itens) ? input.itens : []
  if (!rawItems.length) throw new HttpError(400, 'Nenhum item informado para o recurso de glosa.')
  if (rawItems.length > 100) throw new HttpError(400, 'O lote de recurso de glosa aceita no máximo 100 itens. Divida o envio em mais de um lote.')
  const items = rawItems.map(normalizeItem)

  // A ANS/operadoras exigem que todas as contas recursadas no mesmo arquivo
  // tenham origem no mesmo lote de cobrança. O numeroLote abaixo, entretanto,
  // é um NOVO identificador do lote de recurso, atribuído pelo prestador.
  const billingLots = [...new Set(items.map((item) => item.loteCobrancaOrigem))]
  if (billingLots.length !== 1) {
    throw new HttpError(400, `O recurso mistura ${billingLots.length} lotes de cobrança originais. Gere um lote de recurso separado para cada lote de cobrança.`)
  }

  const header = buildTissHeader(config, operatorAns, 'RECURSO_GLOSA')
  const provider = providerContractXml(config)
  const providerBody = provider.xml.replace(/^<tiss:dadosPrestador>/, '').replace(/<\/tiss:dadosPrestador>$/, '')
  const resourceLot = trim(input?.numeroLoteRecurso) || header.sequence
  const resourceGuide = trim(input?.numeroGuiaRecGlosaPrestador) || header.sequence
  const resourceGuideOperator = trim(input?.numeroGuiaRecGlosaOperadora)
  const date = isoDate(input?.dataRecurso) || header.date
  const groups = groupResourceItems(items) as { numeroGuiaOrigem: string; numeroGuiaOperadora: string; senha: string; mode: string; reasons: string[]; justification?: string; items: TissResourceAppealItem[] }[]

  const bodyValues: unknown[] = [
    operatorAns,
    resourceGuide,
    name,
    '2',
    ...(resourceGuideOperator ? [resourceGuideOperator] : []),
    ...provider.values,
    resourceLot,
    protocol,
  ]

  const guidesXml = groups.map((group) => {
    bodyValues.push(group.numeroGuiaOrigem, group.numeroGuiaOperadora)
    if (group.senha) bodyValues.push(group.senha)

    const itemsXml = group.mode === 'guia' ? group.reasons.map((code: string) => {
      bodyValues.push(code, group.justification)
      return `<tiss:recursoGuiaCompleta><tiss:codGlosaGuia>${escapeXml(code)}</tiss:codGlosaGuia><tiss:justificativaGuia>${escapeXml(group.justification)}</tiss:justificativaGuia></tiss:recursoGuiaCompleta>`
    }).join('') : group.items.map((item: TissResourceAppealItem) => {
      bodyValues.push(
        item.sequencialItem,
        item.dataInicio,
        ...(item.dataFim ? [item.dataFim] : []),
        item.codigoTabela,
        item.codigoProcedimento,
        ...(item.descricaoProcedimento ? [item.descricaoProcedimento] : []),
        ...(item.grauParticipacao ? [item.grauParticipacao] : []),
        item.codigoGlosa,
        item.valorRecursado.toFixed(2),
        item.justificativa,
      )
      return `<tiss:itensGuia>` +
        `<tiss:sequencialItem>${escapeXml(item.sequencialItem)}</tiss:sequencialItem>` +
        `<tiss:dataInicio>${escapeXml(item.dataInicio)}</tiss:dataInicio>` +
        `${item.dataFim ? `<tiss:dataFim>${escapeXml(item.dataFim)}</tiss:dataFim>` : ''}` +
        `<tiss:procRecurso>` +
          `<tiss:codigoTabela>${escapeXml(item.codigoTabela)}</tiss:codigoTabela>` +
          `<tiss:codigoProcedimento>${escapeXml(item.codigoProcedimento)}</tiss:codigoProcedimento>` +
          `${item.descricaoProcedimento ? `<tiss:descricaoProcedimento>${escapeXml(item.descricaoProcedimento)}</tiss:descricaoProcedimento>` : ''}` +
        `</tiss:procRecurso>` +
        `${item.grauParticipacao ? `<tiss:grauParticipacao>${escapeXml(item.grauParticipacao)}</tiss:grauParticipacao>` : ''}` +
        `<tiss:codGlosaItem>${escapeXml(item.codigoGlosa)}</tiss:codGlosaItem>` +
        `<tiss:valorRecursado>${item.valorRecursado.toFixed(2)}</tiss:valorRecursado>` +
        `<tiss:justificativaItem>${escapeXml(item.justificativa)}</tiss:justificativaItem>` +
      `</tiss:itensGuia>`
    }).join('')

    return `<tiss:recursoGuia>` +
      `<tiss:numeroGuiaOrigem>${escapeXml(group.numeroGuiaOrigem)}</tiss:numeroGuiaOrigem>` +
      `<tiss:numeroGuiaOperadora>${escapeXml(group.numeroGuiaOperadora)}</tiss:numeroGuiaOperadora>` +
      `${group.senha ? `<tiss:senha>${escapeXml(group.senha)}</tiss:senha>` : ''}` +
      `<tiss:opcaoRecursoGuia>${itemsXml}</tiss:opcaoRecursoGuia>` +
    `</tiss:recursoGuia>`
  }).join('')

  const total = items.reduce((sum, item) => sum + item.valorRecursado, 0).toFixed(2)
  bodyValues.push(total, date)

  const bodyXml = `<tiss:guiaRecursoGlosa>` +
    `<tiss:registroANS>${escapeXml(operatorAns)}</tiss:registroANS>` +
    `<tiss:numeroGuiaRecGlosaPrestador>${escapeXml(resourceGuide)}</tiss:numeroGuiaRecGlosaPrestador>` +
    `<tiss:nomeOperadora>${escapeXml(name)}</tiss:nomeOperadora>` +
    `<tiss:objetoRecurso>2</tiss:objetoRecurso>` +
    `${resourceGuideOperator ? `<tiss:numeroGuiaRecGlosaOperadora>${escapeXml(resourceGuideOperator)}</tiss:numeroGuiaRecGlosaOperadora>` : ''}` +
    `<tiss:dadosContratado>${providerBody}</tiss:dadosContratado>` +
    `<tiss:numeroLote>${escapeXml(resourceLot)}</tiss:numeroLote>` +
    `<tiss:numeroProtocolo>${escapeXml(protocol)}</tiss:numeroProtocolo>` +
    `<tiss:opcaoRecurso>${guidesXml}</tiss:opcaoRecurso>` +
    `<tiss:valorTotalRecursado>${total}</tiss:valorTotalRecursado>` +
    `<tiss:dataRecurso>${escapeXml(date)}</tiss:dataRecurso>` +
  `</tiss:guiaRecursoGlosa>`

  return {
    versao_tiss: capability.version,
    wsdl: capability.wsdl,
    numero_lote_recurso: resourceLot,
    numero_lote_cobranca_origem: billingLots[0],
    numero_guia_recurso_prestador: resourceGuide,
    numero_protocolo_glosa: protocol,
    quantidade_itens: items.length,
    quantidade_guias: groups.length,
    valor_total_recursado: Number(total),
    quantidade_guias_completas: groups.filter(group => group.mode === 'guia').length,
    xml: format === 'portal'
      ? `<?xml version="1.0" encoding="ISO-8859-1"?><tiss:mensagemTISS xmlns:tiss="http://www.ans.gov.br/padroes/tiss/schemas">${header.xml}<tiss:prestadorParaOperadora><tiss:recursoGlosa>${bodyXml}</tiss:recursoGlosa></tiss:prestadorParaOperadora><tiss:epilogo><tiss:hash>${md5([...header.values, ...bodyValues].map(value => String(value ?? '')).join(''))}</tiss:hash></tiss:epilogo></tiss:mensagemTISS>`.replace(/(<\/?)(tiss:)/g, '$1ans:').replace('xmlns:tiss=', 'xmlns:ans=')
      : buildTissWebServiceEnvelope({
      wrapper: 'loteRecursoGlosaWS',
      bodyElement: 'loteRecurso',
      bodyXml,
      bodyValues,
      header,
    }),
  }
}
