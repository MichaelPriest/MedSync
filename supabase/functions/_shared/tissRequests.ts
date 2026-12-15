import {
  assertTissVersion,
  buildTissHeader,
  buildTissWebServiceEnvelope,
  escapeXml,
  providerContractXml,
  providerIdentityXml,
  providerWebServiceContractXml,
} from './tiss.ts'
import { HttpError } from './auth.ts'
import { tissDemonstrativeCodeForKind } from './tissDomains.ts'
import {
  assertTissWebServiceCapability,
  TISS_WEBSERVICE_CAPABILITIES,
} from './tissCapabilities.ts'

const trim = (value: unknown) => String(value ?? '').trim()
const digits = (value: unknown) => String(value || '').replace(/\D/g, '')

const normalizePaymentCompetence = (value: unknown) => {
  const raw = trim(value)
  if (!raw) return ''
  const match = raw.match(/^(\d{4})[-/]?(\d{2})$/)
  if (!match) throw new HttpError(400, 'Competência inválida. Informe no formato AAAA-MM ou AAAAMM.')
  const month = Number(match[2])
  if (month < 1 || month > 12) throw new HttpError(400, 'Competência inválida. O mês deve estar entre 01 e 12.')
  return `${match[1]}${match[2]}`
}

export const requestStatusProtocol = (config: any, operatorAns: string, protocol: string) => {
  const provider = providerWebServiceContractXml(config)
  const header = buildTissHeader(config, operatorAns, 'SOLIC_STATUS_PROTOCOLO')
  return buildTissWebServiceEnvelope({
    wrapper: 'solicitacaoStatusProtocoloWS',
    bodyElement: 'solicitacaoStatusProtocolo',
    bodyXml: `${provider.xml}<tiss:numeroProtocolo>${escapeXml(protocol)}</tiss:numeroProtocolo>`,
    bodyValues: [...provider.values, protocol],
    header,
  })
}

export const requestStatusResource = (config: any, operatorAns: string, protocol: string) => {
  assertTissWebServiceCapability(config?.versao_padrao, TISS_WEBSERVICE_CAPABILITIES.STATUS_RECURSO_GLOSA)
  const provider = providerWebServiceContractXml(config)
  const header = buildTissHeader(config, operatorAns, 'SOLIC_STATUS_RECURSO_GLOSA')
  return buildTissWebServiceEnvelope({
    wrapper: 'solicitacaoStatusRecursoGlosaWS',
    bodyElement: 'solicitacaoStatusProtocoloRecurso',
    bodyXml: `${provider.xml}<tiss:numeroProtocolo>${escapeXml(protocol)}</tiss:numeroProtocolo>`,
    bodyValues: [...provider.values, protocol],
    header,
  })
}

export const requestStatusAuthorization = (config: any, operatorAns: string, input: any) => {
  const guide = trim(input?.numero_guia_prestador)
  const card = trim(input?.numero_carteira)
  const newborn = trim(input?.atendimento_rn || 'N') || 'N'
  const beneficiary = assertTissVersion(config?.versao_padrao || '4.03.00').startsWith('3.') ? trim(input?.nome_beneficiario) : ''
  if (!guide) throw new HttpError(400, 'Número da guia do prestador não informado.')
  if (!card) throw new HttpError(400, 'Número da carteira do beneficiário não encontrado para consulta da autorização.')
  const provider = providerContractXml(config)
  const header = buildTissHeader(config, operatorAns, 'SOLICITA_STATUS_AUTORIZACAO')
  const beneficiaryXml = `<tiss:dadosBeneficiario><tiss:numeroCarteira>${escapeXml(card)}</tiss:numeroCarteira><tiss:atendimentoRN>${escapeXml(newborn)}</tiss:atendimentoRN>${beneficiary ? `<tiss:nomeBeneficiario>${escapeXml(beneficiary)}</tiss:nomeBeneficiario>` : ''}</tiss:dadosBeneficiario>`
  const bodyValues = [operatorAns, guide, card, newborn, ...(beneficiary ? [beneficiary] : []), ...provider.values]
  return buildTissWebServiceEnvelope({
    wrapper: 'solicitacaoStatusAutorizacaoWS',
    bodyElement: 'solicitacaoStatusAutorizacao',
    bodyXml: `<tiss:identificacaoSolicitacao><tiss:registroANS>${escapeXml(digits(operatorAns))}</tiss:registroANS><tiss:numeroGuiaPrestador>${escapeXml(guide)}</tiss:numeroGuiaPrestador></tiss:identificacaoSolicitacao>${beneficiaryXml}<tiss:dadosContratado>${provider.xml.replace(/^<tiss:dadosPrestador>|<\/tiss:dadosPrestador>$/g, '')}</tiss:dadosContratado>`,
    bodyValues,
    header,
  })
}

export const requestEligibility = (config: any, operatorAns: string, input: any) => {
  const card = trim(input?.numero_carteira)
  const beneficiary = assertTissVersion(config?.versao_padrao || '4.03.00').startsWith('3.') ? trim(input?.nome_beneficiario) : ''
  const validity = trim(input?.validade_carteira)
  if (!card) throw new HttpError(400, 'Número da carteira é obrigatório para elegibilidade.')
  const provider = providerContractXml(config)
  const header = buildTissHeader(config, operatorAns, 'VERIFICA_ELEGIBILIDADE')
  return buildTissWebServiceEnvelope({
    wrapper: 'pedidoElegibilidadeWS',
    bodyElement: 'pedidoElegibilidade',
    bodyXml: `${provider.xml}<tiss:numeroCarteira>${escapeXml(card)}</tiss:numeroCarteira>${beneficiary ? `<tiss:nomeBeneficiario>${escapeXml(beneficiary)}</tiss:nomeBeneficiario>` : ''}${validity ? `<tiss:validadeCarteira>${escapeXml(validity)}</tiss:validadeCarteira>` : ''}`,
    bodyValues: [...provider.values, card, ...(beneficiary ? [beneficiary] : []), ...(validity ? [validity] : [])],
    header,
  })
}

export const requestDemonstrative = (config: any, operatorAns: string, input: any) => {
  assertTissWebServiceCapability(config?.versao_padrao, TISS_WEBSERVICE_CAPABILITIES.SOLICITACAO_DEMONSTRATIVO_RETORNO)
  const type = String(input?.tipo || '').toUpperCase()
  const provider = providerWebServiceContractXml(config)
  const requestDate = new Date().toISOString().slice(0, 10)
  const header = buildTissHeader(config, operatorAns, 'SOLIC_DEMONSTRATIVO_RETORNO')

  if (type === 'ANALISE_CONTA') {
    const protocols = (Array.isArray(input?.protocolos) ? input.protocolos : [input?.numero_protocolo]).map(trim).filter(Boolean).slice(0, 30)
    if (!protocols.length) throw new HttpError(400, 'Informe ao menos um protocolo para solicitar o demonstrativo de análise de conta.')
    const protocolXml = protocols.map((protocol: string) => `<tiss:numeroProtocolo>${escapeXml(protocol)}</tiss:numeroProtocolo>`).join('')
    return {
      expectedType: 'DEMONSTRATIVO_ANALISE_CONTA',
      requestProtocol: protocols.length === 1 ? protocols[0] : '',
      tipoDemonstrativoAns: tissDemonstrativeCodeForKind(type),
      xml: buildTissWebServiceEnvelope({
        wrapper: 'solicitacaoDemonstrativoRetornoWS',
        bodyElement: 'solicitacaoDemonstrativoRetorno',
        bodyXml: `<tiss:demonstrativoAnalise>${provider.xml}<tiss:dataSolicitacao>${requestDate}</tiss:dataSolicitacao><tiss:protocolos>${protocolXml}</tiss:protocolos></tiss:demonstrativoAnalise>`,
        bodyValues: [...provider.values, requestDate, ...protocols],
        header,
      }),
    }
  }

  if (type === 'PAGAMENTO' || type === 'PAGAMENTO_ODONTOLOGICO') {
    const standardType = tissDemonstrativeCodeForKind(type)
    const requestedType = trim(input?.tipo_demonstrativo)
    const paymentType = requestedType || standardType
    if (!['1', '3'].includes(paymentType)) throw new HttpError(400, 'Tipo de demonstrativo de pagamento inválido. A Tabela 53 ANS aceita 1 (pagamento) ou 3 (pagamento odontológico).')
    if (type === 'PAGAMENTO' && paymentType !== '1') throw new HttpError(400, 'PAGAMENTO deve usar o código 1 da Tabela 53 ANS.')
    if (type === 'PAGAMENTO_ODONTOLOGICO' && paymentType !== '3') throw new HttpError(400, 'PAGAMENTO_ODONTOLOGICO deve usar o código 3 da Tabela 53 ANS.')

    const paymentDate = trim(input?.data_pagamento)
    const competenceInput = trim(input?.competencia)
    if (!paymentDate && !competenceInput) throw new HttpError(400, 'Informe data_pagamento ou competencia para solicitar demonstrativo de pagamento.')
    if (paymentDate && competenceInput) throw new HttpError(400, 'Informe apenas data_pagamento ou competencia, não ambos.')
    const competence = competenceInput ? normalizePaymentCompetence(competenceInput) : ''
    const periodXml = paymentDate ? `<tiss:dataPagamento>${escapeXml(paymentDate)}</tiss:dataPagamento>` : `<tiss:competencia>${escapeXml(competence)}</tiss:competencia>`
    const periodValue = paymentDate || competence
    return {
      expectedType: type === 'PAGAMENTO_ODONTOLOGICO' ? 'DEMONSTRATIVO_PAGAMENTO_ODONTOLOGICO' : 'DEMONSTRATIVO_PAGAMENTO',
      requestProtocol: '',
      tipoDemonstrativoAns: paymentType,
      xml: buildTissWebServiceEnvelope({
        wrapper: 'solicitacaoDemonstrativoRetornoWS',
        bodyElement: 'solicitacaoDemonstrativoRetorno',
        bodyXml: `<tiss:demonstrativoPagamento>${provider.xml}<tiss:dataSolicitacao>${requestDate}</tiss:dataSolicitacao><tiss:tipoDemonstrativo>${escapeXml(paymentType)}</tiss:tipoDemonstrativo><tiss:periodo>${periodXml}</tiss:periodo></tiss:demonstrativoPagamento>`,
        bodyValues: [...provider.values, requestDate, paymentType, periodValue],
        header,
      }),
    }
  }

  throw new HttpError(400, 'Tipo de demonstrativo inválido. Use ANALISE_CONTA, PAGAMENTO ou PAGAMENTO_ODONTOLOGICO.')
}

export const providerForResource = (config: any) => {
  assertTissWebServiceCapability(config?.versao_padrao, TISS_WEBSERVICE_CAPABILITIES.RECURSO_GLOSA)
  return providerIdentityXml(config)
}
