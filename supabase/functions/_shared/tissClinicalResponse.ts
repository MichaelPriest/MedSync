import { XmlDocument, type XmlNode } from 'npm:libxml2-wasm@0.7.1'
import { HttpError } from './auth.ts'
import { assertTissPayloadBeforeTransport } from './tissSchemaValidation.ts'
import { clinicalAuthorizationStatus, clinicalEligibilityStatus } from './tissClinicalReturn.mjs'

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
