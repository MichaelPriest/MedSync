import { HttpError } from './auth.ts'
import { assertTissPayloadBeforeTransport } from './tissSchemaValidation.ts'
import { clinicalAuthorizationStatus, clinicalEligibilityStatus, clinicalXmlLeaf, clinicalXmlLeaves } from './tissClinicalReturn.mjs'

const trim = (value: unknown) => String(value ?? '').trim()
const verify = (xml: string, version: string, roots: string[]) => {
  const validated = assertTissPayloadBeforeTransport({ versao_padrao: version }, xml)
  if (!roots.includes(String(validated.root || '').split(':').pop() || '')) throw new HttpError(422, 'Tipo de retorno incompatível com a operação clínica.')
  if (/<(?:[\w.-]+:)?(?:mensagemErro|Fault)\b/.test(xml)) throw new HttpError(422, 'Operadora retornou erro de negócio; nenhum cadastro foi alterado.')
  return validated
}
const assertEqual = (expected: unknown, actual: string, field: string) => {
  if (!trim(expected) || trim(expected) !== actual) throw new HttpError(409, `Retorno TISS não corresponde ao ${field} consultado.`)
}

export function parseClinicalAuthorization(xml: string, version: string, expected: { guide: string; card: string }) {
  verify(xml, version, ['situacaoAutorizacaoWS', 'autorizacaoProcedimentoWS'])
  assertEqual(expected.guide, clinicalXmlLeaf(xml, 'numeroGuiaPrestador'), 'número de guia')
  assertEqual(expected.card, clinicalXmlLeaf(xml, 'numeroCarteira'), 'beneficiário')
  const situation = clinicalAuthorizationStatus(clinicalXmlLeaf(xml, 'statusSolicitacao'))
  if (!situation) throw new HttpError(422, 'Status de autorização ausente ou desconhecido; cadastro preservado.')
  return {
    numero_guia_prestador: expected.guide,
    numero_guia_operadora: clinicalXmlLeaf(xml, 'numeroGuiaOperadora') || null,
    situacao: situation.codigo,
    status: situation.status,
    descricao_situacao: situation.descricao,
    senha: clinicalXmlLeaf(xml, 'senha') || null,
    validade_senha: clinicalXmlLeaf(xml, 'dataValidadeSenha') || null,
    data_autorizacao: clinicalXmlLeaf(xml, 'dataAutorizacao') || null,
    codigo_glosa: clinicalXmlLeaves(xml, 'codigoGlosa')[0] || null,
    codigos_glosa: clinicalXmlLeaves(xml, 'codigoGlosa'),
    validado_xsd: true,
  }
}

export function parseClinicalEligibility(xml: string, version: string, expected: { card: string; ans: string }) {
  verify(xml, version, ['respostaElegibilidadeWS'])
  assertEqual(expected.card, clinicalXmlLeaf(xml, 'numeroCarteira'), 'beneficiário')
  assertEqual(expected.ans, clinicalXmlLeaf(xml, 'registroANS'), 'registro ANS')
  const resposta = clinicalXmlLeaf(xml, 'respostaSolicitacao')
  const elegivel = clinicalEligibilityStatus(resposta)
  if (elegivel === null) throw new HttpError(422, 'Retorno de elegibilidade sem resposta conclusiva. Cadastro preservado.')
  return { numero_carteira: expected.card, resposta, elegivel, motivo_negativa: clinicalXmlLeaves(xml, 'descricaoGlosa')[0] || null, codigo_glosa: clinicalXmlLeaves(xml, 'codigoGlosa')[0] || null, validade_carteira: clinicalXmlLeaf(xml, 'validadeCarteira') || null, validado_xsd: true }
}
