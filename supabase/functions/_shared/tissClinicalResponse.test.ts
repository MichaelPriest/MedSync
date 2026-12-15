import { parseClinicalAuthorization, parseClinicalEligibility } from './tissClinicalResponse.ts'
import { TISS_PACKAGED_XSD_VERSIONS } from './tissSchemaAvailability.mjs'

const ans = '000582'
const ns = 'http://www.ans.gov.br/padroes/tiss/schemas'
const header = (version: string, transaction: string) => `<t:cabecalho><t:identificacaoTransacao><t:tipoTransacao>${transaction}</t:tipoTransacao><t:sequencialTransacao>12345</t:sequencialTransacao><t:dataRegistroTransacao>2026-12-15</t:dataRegistroTransacao><t:horaRegistroTransacao>10:00:00</t:horaRegistroTransacao></t:identificacaoTransacao><t:origem><t:registroANS>${ans}</t:registroANS></t:origem><t:destino><t:identificacaoPrestador><t:codigoPrestadorNaOperadora>123456</t:codigoPrestadorNaOperadora></t:identificacaoPrestador></t:destino><t:Padrao>${version}</t:Padrao></t:cabecalho>`
const wrap = (root: string, version: string, transaction: string, body: string) => `<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" xmlns:t="${ns}"><s:Header><x:metadata xmlns:x="urn:fixture"><t:numeroCarteira>FAKE</t:numeroCarteira></x:metadata></s:Header><s:Body><t:${root}>${header(version,transaction)}${body}<t:hash>0123456789abcdef0123456789abcdef</t:hash></t:${root}></s:Body></s:Envelope>`
const eligibility = (version: string, code: string) => wrap('respostaElegibilidadeWS',version,'SITUACAO_ELEGIBILIDADE',`<t:respostaElegibilidade><t:reciboElegibilidade><t:registroANS>${ans}</t:registroANS><t:numeroCarteira>TESTE123</t:numeroCarteira><t:nomeBeneficiario>Paciente fictício</t:nomeBeneficiario><t:respostaSolicitacao>${code}</t:respostaSolicitacao></t:reciboElegibilidade></t:respostaElegibilidade>`)
const authorization = (version: string, code: string) => wrap('situacaoAutorizacaoWS',version,'STATUS_AUTORIZACAO',`<t:situacaoAutorizacao><t:autorizacaoServico><t:dadosAutorizacao><t:numeroGuiaPrestador>TESTE001</t:numeroGuiaPrestador><t:numeroGuiaOperadora>OPER001</t:numeroGuiaOperadora></t:dadosAutorizacao><t:tipoEtapaAutorizacao>1</t:tipoEtapaAutorizacao><t:dadosBeneficiario><t:numeroCarteira>TESTE123</t:numeroCarteira><t:atendimentoRN>N</t:atendimentoRN></t:dadosBeneficiario><t:nomeBeneficiario>Paciente fictício</t:nomeBeneficiario><t:statusSolicitacao>${code}</t:statusSolicitacao><t:servicosAutorizados><t:servicoAutorizado><t:sequencialItem>1</t:sequencialItem><t:procedimento><t:codigoTabela>22</t:codigoTabela><t:codigoProcedimento>10101012</t:codigoProcedimento><t:descricaoProcedimento>Teste</t:descricaoProcedimento></t:procedimento><t:quantidadeSolicitada>5</t:quantidadeSolicitada><t:quantidadeAutorizada>3</t:quantidadeAutorizada></t:servicoAutorizado></t:servicosAutorizados></t:autorizacaoServico></t:situacaoAutorizacao>`)
const expected = { guide: 'TESTE001', card: 'TESTE123', ans }
function rejects(run: () => unknown) { let rejected = false; try { run() } catch { rejected = true }; if (!rejected) throw new Error('Expected rejection') }
for (const version of TISS_PACKAGED_XSD_VERSIONS) {
  Deno.test(`${version}: recibo de elegibilidade confere ANS duplicada no cabeçalho/corpo sem confundir SOAP Header`, () => {
    if (parseClinicalEligibility(eligibility(version,'S'),version,expected).elegivel !== true) throw new Error('Invalid positive')
    if (parseClinicalEligibility(eligibility(version,'N'),version,expected).elegivel !== false) throw new Error('Invalid negative')
    rejects(() => parseClinicalEligibility(eligibility(version,'S'),version,{ ...expected, card: 'OUTRO' }))
    rejects(() => parseClinicalEligibility(eligibility(version,'X'),version,expected))
  })
  Deno.test(`${version}: autorização parcial, itens concedidos e vínculo exato`, () => {
    const result = parseClinicalAuthorization(authorization(version,'7'),version,expected)
    if (result.status !== 'parcial' || result.itens_autorizados[0]?.quantidade_autorizada !== 3) throw new Error('Invalid partial status')
    rejects(() => parseClinicalAuthorization(authorization(version,'7'),version,{ ...expected, guide: 'OUTRO' }))
    rejects(() => parseClinicalAuthorization(authorization(version,'7'),version,{ ...expected, ans: '999999' }))
  })
}
