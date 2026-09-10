import { HttpError } from './auth.ts'
import {
  buildTissHeader,
  buildTissWebServiceEnvelope,
  escapeXml,
  providerContractXml,
} from './tiss.ts'
import {
  assertTissWebServiceCapability,
  TISS_WEBSERVICE_CAPABILITIES,
} from './tissCapabilities.ts'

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
    sequencialItem: trim(item?.sequencialItem || item?.sequencial_item || String(index + 1)),
    dataInicio: isoDate(item?.dataInicio || item?.data_inicio || item?.data_realizacao),
    dataFim: isoDate(item?.dataFim || item?.data_fim),
    codigoTabela: trim(item?.codigoTabela || item?.codigo_tabela || '00'),
    codigoProcedimento: trim(item?.codigoProcedimento || item?.codigo_procedimento),
    descricaoProcedimento: trim(item?.descricaoProcedimento || item?.descricao_procedimento),
    grauParticipacao: trim(item?.grauParticipacao || item?.grau_participacao),
    codigoGlosa: trim(item?.codigoGlosa || item?.codigo_glosa || item?.cod_glosa),
    valorRecursado: money(item?.valorRecursado ?? item?.valor_recursado ?? item?.valor_solicitado),
    justificativa: trim(item?.justificativa || item?.justificativaItem),
    loteCobrancaOrigem: trim(item?.loteCobrancaOrigem || item?.lote_cobranca_origem),
  }

  if (!normalized.numeroGuiaOrigem) throw new HttpError(400, `Item ${index + 1}: número da guia de origem não informado.`)
  if (!normalized.numeroGuiaOperadora) throw new HttpError(400, `Item ${index + 1}: número da guia da operadora não informado.`)
  if (!normalized.dataInicio) throw new HttpError(400, `Item ${index + 1}: data de realização/início não informada.`)
  if (!normalized.codigoProcedimento) throw new HttpError(400, `Item ${index + 1}: código do procedimento não informado.`)
  if (!normalized.codigoGlosa) throw new HttpError(400, `Item ${index + 1}: código de glosa não informado.`)
  if (normalized.valorRecursado <= 0) throw new HttpError(400, `Item ${index + 1}: valor recursado deve ser maior que zero.`)
  if (!normalized.justificativa) throw new HttpError(400, `Item ${index + 1}: justificativa do recurso não informada.`)
  if (!normalized.loteCobrancaOrigem) throw new HttpError(400, `Item ${index + 1}: lote de cobrança original não identificado.`)
  return normalized
}

const groupByGuide = (items: TissResourceAppealItem[]) => {
  const groups = new Map<string, { numeroGuiaOrigem: string; numeroGuiaOperadora: string; senha: string; items: TissResourceAppealItem[] }>()
  for (const item of items) {
    const key = `${item.numeroGuiaOrigem}|${item.numeroGuiaOperadora}|${item.senha || ''}`
    const current = groups.get(key) || {
      numeroGuiaOrigem: item.numeroGuiaOrigem,
      numeroGuiaOperadora: item.numeroGuiaOperadora,
      senha: item.senha || '',
      items: [],
    }
    current.items.push(item)
    groups.set(key, current)
  }
  return [...groups.values()]
}

export const buildResourceGlosaRequest = (config: any, operatorAns: string, input: TissResourceAppealInput) => {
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
  const groups = groupByGuide(items)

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

    const itemsXml = group.items.map((item) => {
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
    xml: buildTissWebServiceEnvelope({
      wrapper: 'loteRecursoGlosaWS',
      bodyElement: 'loteRecurso',
      bodyXml,
      bodyValues,
      header,
    }),
  }
}
