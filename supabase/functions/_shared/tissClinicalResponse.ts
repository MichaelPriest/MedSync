import { XmlDocument, type XmlNode } from 'npm:libxml2-wasm@0.7.1'
import { HttpError } from './auth.ts'
import { assertTissPayloadBeforeTransport } from './tissSchemaValidation.ts'
import { clinicalAuthorizationStatus, clinicalEligibilityStatus } from './tissClinicalReturn.mjs'
import { TISS_STATUS_PROTOCOLO } from './tissDomains.ts'

const ns = {
  t: 'http://www.ans.gov.br/padroes/tiss/schemas',
  s11: 'http://schemas.xmlsoap.org/soap/envelope/',
  s12: 'http://www.w3.org/2003/05/soap-envelope',
}
const trim = (value: unknown) => String(value ?? '').trim()
const exact = (node: XmlNode, xpath: string) => {
  const matches = node.find(xpath, ns)
  return matches.length === 1 ? trim(matches[0].content) : ''
}
const leaves = (node: XmlNode, name: string) => node.find(`.//t:${name}[not(*)]`, ns).map(item => trim(item.content)).filter(Boolean)
const leaf = (node: XmlNode, name: string) => {
  const found = leaves(node, name)
  return found.length === 1 ? found[0] : ''
}
const assertEqual = (expected: unknown, actual: string, field: string) => {
  if (!trim(expected) || trim(expected) !== actual) throw new HttpError(409, `Retorno TISS não corresponde ao ${field} consultado.`)
}

// Parse the complete document, then validate exactly one correctly namespaced payload.
// SOAP headers, comments, signature extensions and unrelated elements never supply clinical values.
const readResponse = <T>(xml: string, version: string, roots: string[], read: (payload: XmlNode) => T): T => {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new HttpError(422, 'DTD e entidades XML não são permitidas.')
  if (new TextEncoder().encode(xml).byteLength > 25 * 1024 * 1024) throw new HttpError(413, 'Retorno excede 25 MB.')
  const document = XmlDocument.fromString(xml)
  try {
    const bodies = document.find('/s11:Envelope/s11:Body | /s12:Envelope/s12:Body', ns)
    const isSoap = document.find('/s11:Envelope | /s12:Envelope', ns).length === 1
    const allowed = roots.map(root => 'self::t:' + root).join(' or ')
    const payloads = isSoap
      ? (bodies.length === 1 ? bodies[0].find('./*', ns) : [])
      : document.find('/*', ns)
    if (payloads.length !== 1 || payloads[0].find(`self::*[${allowed}]`, ns).length !== 1) {
      throw new HttpError(422, 'Tipo de retorno incompatível com a operação clínica.')
    }
    const payload = payloads[0]
    const validation = assertTissPayloadBeforeTransport({ versao_padrao: version }, payload.canonicalizeToString())
    if (!validation.validated || payload.find('./t:cabecalho/t:falhaNegocio | .//t:mensagemErro', ns).length) {
      throw new HttpError(422, 'Operadora retornou erro de negócio; nenhum cadastro foi alterado.')
    }
    return read(payload)
  } finally { document.dispose() }
}

export function parseClinicalAuthorization(xml: string, version: string, expected: { guide: string; card: string; ans: string }) {
  return readResponse(xml, version, ['situacaoAutorizacaoWS', 'autorizacaoProcedimentoWS'], payload => {
    assertEqual(expected.ans, exact(payload, './t:cabecalho/t:origem/t:registroANS'), 'registro ANS')
    const data = payload.find('./t:situacaoAutorizacao/* | ./t:autorizacaoProcedimento/*', ns)
    if (data.length !== 1) throw new HttpError(422, 'Retorno de autorização ambíguo.')
    const body = data[0]
    assertEqual(expected.guide, exact(body, './t:dadosAutorizacao/t:numeroGuiaPrestador'), 'número de guia')
    assertEqual(expected.card, exact(body, './t:dadosBeneficiario/t:numeroCarteira'), 'beneficiário')
    const situation = clinicalAuthorizationStatus(exact(body, './t:statusSolicitacao'))
    if (!situation) throw new HttpError(422, 'Status de autorização ausente ou desconhecido; cadastro preservado.')
    const items = body.find('./t:servicosAutorizados/t:servicoAutorizado', ns).map(item => ({
      sequencia: exact(item, './t:sequencialItem'),
      codigo_tabela: exact(item, './t:procedimento/t:codigoTabela'),
      codigo_procedimento: exact(item, './t:procedimento/t:codigoProcedimento'),
      descricao: exact(item, './t:procedimento/t:descricaoProcedimento'),
      quantidade_solicitada: Number(exact(item, './t:quantidadeSolicitada')),
      quantidade_autorizada: Number(exact(item, './t:quantidadeAutorizada')),
      codigos_glosa: leaves(item, 'codigoGlosa'),
    }))
    return {
      numero_guia_prestador: expected.guide,
      numero_guia_operadora: exact(body, './t:dadosAutorizacao/t:numeroGuiaOperadora') || null,
      situacao: situation.codigo,
      status: situation.status,
      descricao_situacao: situation.descricao,
      senha: exact(body, './t:dadosAutorizacao/t:senha') || null,
      validade_senha: exact(body, './t:dadosAutorizacao/t:dataValidadeSenha') || null,
      data_autorizacao: exact(body, './t:dadosAutorizacao/t:dataAutorizacao') || null,
      codigo_glosa: leaves(body, 'codigoGlosa')[0] || null,
      codigos_glosa: leaves(body, 'codigoGlosa'),
      itens_autorizados: items,
      validado_xsd: true,
    }
  })
}

export function parseClinicalEligibility(xml: string, version: string, expected: { card: string; ans: string }) {
  return readResponse(xml, version, ['respostaElegibilidadeWS'], payload => {
    assertEqual(expected.ans, exact(payload, './t:cabecalho/t:origem/t:registroANS'), 'registro ANS do cabeçalho')
    const receipts = payload.find('./t:respostaElegibilidade/t:reciboElegibilidade', ns)
    if (receipts.length !== 1) throw new HttpError(422, 'Retorno de elegibilidade sem recibo conclusivo. Cadastro preservado.')
    const body = receipts[0]
    assertEqual(expected.card, leaf(body, 'numeroCarteira'), 'beneficiário')
    assertEqual(expected.ans, leaf(body, 'registroANS'), 'registro ANS')
    const resposta = leaf(body, 'respostaSolicitacao')
    const elegivel = clinicalEligibilityStatus(resposta)
    if (elegivel === null) throw new HttpError(422, 'Retorno de elegibilidade sem resposta conclusiva. Cadastro preservado.')
    return { numero_carteira: expected.card, resposta, elegivel, motivo_negativa: leaves(body, 'descricaoGlosa')[0] || null, codigo_glosa: leaves(body, 'codigoGlosa')[0] || null, validade_carteira: leaf(body, 'validadeCarteira') || null, validado_xsd: true }
  })
}

const only = (node: XmlNode, xpath: string, message: string) => {
  const found = node.find(xpath, ns)
  if (found.length !== 1) throw new HttpError(422, message)
  return found[0]
}
const assertOperator = (payload: XmlNode, ans: string) =>
  assertEqual(ans, exact(payload, './t:cabecalho/t:origem/t:registroANS'), 'registro ANS')
const checkOptional = (expected: string | undefined, actual: string, name: string) => {
  if (expected && actual && expected !== actual) throw new HttpError(409, 'Identificador divergente no recibo: ' + name)
}

export function parseClinicalProtocol(xml: string, version: string, expected: { protocol: string; lot: string; ans: string }) {
  return readResponse(xml, version, ['situacaoProtocoloWS'], payload => {
    assertOperator(payload, expected.ans)
    const scope = only(payload, './t:situacaoProtocolo/t:situacaoDoProtocolo', 'Retorno sem situação de protocolo de faturamento.')
    assertEqual(expected.ans, exact(scope, './t:identificacaoOperadora'), 'operadora')
    const detail = only(scope, './t:lote/t:detalheLote', 'Retorno sem detalhe do lote consultado.')
    assertEqual(expected.protocol, exact(detail, './t:numeroProtocolo'), 'protocolo')
    assertEqual(expected.lot, exact(detail, './t:numeroLote'), 'lote')
    const code = exact(detail, './t:statusProtocolo')
    const status = Object.hasOwn(TISS_STATUS_PROTOCOLO, code) ? TISS_STATUS_PROTOCOLO[code as keyof typeof TISS_STATUS_PROTOCOLO] : null
    if (!status) throw new HttpError(422, 'Situação de protocolo desconhecida.')
    return {
      situacao: code, situacao_label: status.label, terminal: status.terminal,
      numero_lote: expected.lot, protocolo: expected.protocol,
      valor_processado: exact(detail, './t:valorTotalLote/t:valorProcessado') || null,
      valor_glosa: exact(detail, './t:valorTotalLote/t:valorGlosa') || null,
      valor_liberado: exact(detail, './t:valorTotalLote/t:valorLiberado') || null,
      quantidade_guias: detail.find('./t:guiasTISS/t:guiasMedicas/t:guias | ./t:guiasTISS/t:guiasOdonto/t:guias', ns).length,
      alteracao_financeira: false, validado_xsd: true,
    }
  })
}

export function parseClinicalCancellationReceipt(xml: string, version: string, expected: { guide: string; nature: string; ans: string; operatorGuide?: string; protocol?: string }) {
  return readResponse(xml, version, ['reciboCancelaGuiaWS'], payload => {
    assertOperator(payload, expected.ans)
    const receipt = only(payload, './t:reciboCancelaGuia/t:reciboCancelaGuia', 'Recibo de cancelamento ausente.')
    assertEqual(expected.ans, exact(receipt, './t:registroANS'), 'operadora')
    const guide = only(receipt, './t:retornoStatus/t:guiasCanceladas/t:dadosGuia', 'Recibo não corresponde a uma única guia.')
    assertEqual(expected.guide, exact(guide, './t:numeroGuiaPrestador'), 'guia')
    assertEqual(expected.nature, exact(guide, './t:tipoGuia'), 'natureza da guia')
    checkOptional(expected.operatorGuide, exact(guide, './t:numeroGuiaOperadora'), 'guia operadora')
    checkOptional(expected.protocol, exact(guide, './t:numeroProtocolo'), 'protocolo')
    const code = exact(guide, './t:statusCancelamento')
    const labels: Record<string,string> = { '1':'Cancelado com sucesso', '2':'Não cancelado', '3':'Guia inexistente', '4':'Em processamento', '5':'Lote inexistente', '6':'Protocolo inexistente' }
    if (!Object.hasOwn(labels,code)) throw new HttpError(422,'Status de cancelamento desconhecido.')
    return { codigo: code, descricao: labels[code], cancelamento_confirmado: code === '1', pendente: code === '4', validado_xsd: true, alteracao_financeira: false }
  })
}

export function parseClinicalDocumentReceipt(xml: string, version: string, expected: { document: string; ans: string; guide?: string; operatorGuide?: string; protocol?: string; lot?: string }) {
  return readResponse(xml, version, ['reciboDocumentosWS'], payload => {
    assertOperator(payload, expected.ans)
    const receipt = only(payload, './t:recebimentoDocumento/t:reciboDocumentos', 'Recibo de documento ausente.')
    assertEqual(expected.document, exact(receipt, './t:numeroDocumento'), 'documento')
    checkOptional(expected.guide, exact(receipt, './t:numeroGuiaPrestador'), 'guia')
    checkOptional(expected.operatorGuide, exact(receipt, './t:numeroGuiaOperadora'), 'guia operadora')
    checkOptional(expected.protocol, exact(receipt, './t:numeroProtocolo'), 'protocolo')
    checkOptional(expected.lot, exact(receipt, './t:numeroLote'), 'lote')
    const protocol = exact(receipt, './t:protocoloDoc')
    if (!protocol) throw new HttpError(422,'Recibo de documento sem protocolo.')
    return { numero_documento: expected.document, protocolo_documento: protocol, recebido: true, validado_xsd: true, alteracao_financeira: false }
  })
}

export function parseClinicalLotReceipt(xml: string, version: string, expected: { lot: string; ans: string; guides: string[] }) {
  return readResponse(xml, version, ['protocoloRecebimentoWS'], payload => {
    assertOperator(payload, expected.ans)
    const receipt = only(payload, './t:recebimentoLote/t:protocoloRecebimento', 'Protocolo de recebimento ausente.')
    assertEqual(expected.ans, exact(receipt, './t:registroANS'), 'operadora')
    assertEqual(expected.lot, exact(receipt, './t:numeroLote'), 'lote')
    const detail = only(receipt,'./t:detalheProtocolo','Detalhe do protocolo ausente.')
    const protocolo = exact(detail,'./t:numeroProtocolo')
    if (!protocolo) throw new HttpError(422,'Recebimento sem número de protocolo.')
    const guides = detail.find('./t:dadosGuiasProtocolo/t:dadosGuias | ./t:dadosGuiasProtocolo/t:dadosGuiasOdonto',ns).map(item => exact(item,'./t:numeroGuiaPrestador'))
    const expectedSet = new Set(expected.guides)
    if (!expectedSet.size || expectedSet.size !== expected.guides.length || guides.length !== expectedSet.size || new Set(guides).size !== guides.length || guides.some(guide=>!expectedSet.has(guide))) {
      throw new HttpError(409,'Recibo contém guias divergentes ou incompletas; necessário conferir antes de vincular o protocolo.')
    }
    return { protocolo, numero_lote: expected.lot, quantidade_guias: guides.length, validado_xsd: true, alteracao_financeira: false }
  })
}

export function assertClinicalLotRequest(xml: string, version: string, expected: { lot: string; ans: string; guides: string[] }, channel = 'webservice') {
  const root = channel === 'webservice' ? 'loteGuiasWS' : 'mensagemTISS'
  return readResponse(xml, version, [root], payload => {
    assertEqual(expected.ans, exact(payload, './t:cabecalho/t:destino/t:registroANS'), 'registro ANS de destino')
    assertEqual('ENVIO_LOTE_GUIAS', exact(payload, './t:cabecalho/t:identificacaoTransacao/t:tipoTransacao'), 'tipo de transação')
    const body = only(payload, channel === 'webservice' ? './t:loteGuias' : './t:prestadorParaOperadora/t:loteGuias', 'Mensagem não contém lote de guias.')
    assertEqual(expected.lot, exact(body, './t:numeroLote'), 'lote')
    const guides = body.find('./t:guiasTISS/*',ns).map(item => exact(item,'./t:cabecalhoConsulta/t:numeroGuiaPrestador | ./t:cabecalhoGuia/t:numeroGuiaPrestador'))
    const expectedSet = new Set(expected.guides)
    if (!expectedSet.size || expectedSet.size !== expected.guides.length || guides.length !== expectedSet.size || new Set(guides).size !== guides.length || guides.some(guide=>!expectedSet.has(guide))) {
      throw new HttpError(409,'O XML não contém exatamente as guias vinculadas ao lote.')
    }
    return { validado_xsd: true, quantidade_guias: guides.length }
  })
}
