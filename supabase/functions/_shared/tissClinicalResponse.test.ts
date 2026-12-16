import { parseClinicalAuthorization, parseClinicalEligibility, parseClinicalProtocol, parseClinicalLotReceipt, parseClinicalCancellationReceipt, parseClinicalDocumentReceipt } from './tissClinicalResponse.ts'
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

const provider = '<t:dadosPrestador><t:codigoPrestadorNaOperadora>123456</t:codigoPrestadorNaOperadora></t:dadosPrestador>'
const guideBody = '<t:numeroGuiaPrestador>TESTE001</t:numeroGuiaPrestador><t:dadosBeneficiario><t:numeroCarteira>TESTE123</t:numeroCarteira><t:atendimentoRN>N</t:atendimentoRN></t:dadosBeneficiario>'
for (const version of TISS_PACKAGED_XSD_VERSIONS) {
  Deno.test(`${version}: status de protocolo é informativo e confere lote/protocolo`, () => {
    const xml = wrap('situacaoProtocoloWS',version,'SITUACAO_PROTOCOLO',`<t:situacaoProtocolo><t:situacaoDoProtocolo><t:identificacaoOperadora>${ans}</t:identificacaoOperadora>${provider}<t:lote><t:detalheLote><t:statusProtocolo>6</t:statusProtocolo><t:numeroProtocolo>PROTO001</t:numeroProtocolo><t:numeroLote>LOTE001</t:numeroLote><t:dataEnvioLote>2026-12-15</t:dataEnvioLote><t:valorTotalLote><t:valorProcessado>100.00</t:valorProcessado><t:valorGlosa>20.00</t:valorGlosa><t:valorLiberado>80.00</t:valorLiberado></t:valorTotalLote><t:guiasTISS><t:guiasMedicas><t:guias>${guideBody}</t:guias></t:guiasMedicas></t:guiasTISS></t:detalheLote></t:lote></t:situacaoDoProtocolo></t:situacaoProtocolo>`)
    const expected = { protocol:'PROTO001',lot:'LOTE001',ans }
    const result = parseClinicalProtocol(xml,version,expected)
    if (result.situacao !== '6' || !result.terminal || result.alteracao_financeira !== false) throw new Error('Status deve ser informativo.')
    rejects(()=>parseClinicalProtocol(xml,version,{...expected,lot:'OUTRO'}))
  })
  Deno.test(`${version}: recibo do lote exige todas as guias e vínculo exato`,()=>{
    const xml=wrap('protocoloRecebimentoWS',version,'PROTOCOLO_RECEBIMENTO',`<t:recebimentoLote><t:protocoloRecebimento><t:registroANS>${ans}</t:registroANS>${provider}<t:numeroLote>LOTE001</t:numeroLote><t:dataEnvioLote>2026-12-15</t:dataEnvioLote><t:detalheProtocolo><t:numeroProtocolo>PROTO001</t:numeroProtocolo><t:valorTotalProtocolo>100.00</t:valorTotalProtocolo><t:dadosGuiasProtocolo><t:dadosGuias>${guideBody}</t:dadosGuias></t:dadosGuiasProtocolo></t:detalheProtocolo></t:protocoloRecebimento></t:recebimentoLote>`)
    const expected={lot:'LOTE001',ans,guides:['TESTE001']}
    if(parseClinicalLotReceipt(xml,version,expected).protocolo!=='PROTO001')throw new Error('Protocolo inválido.')
    rejects(()=>parseClinicalLotReceipt(xml,version,{...expected,guides:['TESTE001','TESTE002']}))
    rejects(()=>parseClinicalLotReceipt(xml,version,{...expected,lot:'OUTRO'}))
  })
  Deno.test(`${version}: cancelamento em processamento nunca vira cancelado`,()=>{
    const xml=wrap('reciboCancelaGuiaWS',version,'CANCELAMENTO_GUIA_RECIBO',`<t:reciboCancelaGuia><t:reciboCancelaGuia><t:registroANS>${ans}</t:registroANS>${provider}<t:retornoStatus><t:guiasCanceladas><t:dadosGuia><t:tipoGuia>2</t:tipoGuia><t:numeroGuiaPrestador>TESTE001</t:numeroGuiaPrestador><t:statusCancelamento>4</t:statusCancelamento></t:dadosGuia></t:guiasCanceladas></t:retornoStatus></t:reciboCancelaGuia></t:reciboCancelaGuia>`)
    const result=parseClinicalCancellationReceipt(xml,version,{guide:'TESTE001',nature:'2',ans})
    if(!result.pendente||result.cancelamento_confirmado)throw new Error('Cancelamento não confirmado.')
    rejects(()=>parseClinicalCancellationReceipt(xml,version,{guide:'OUTRO',nature:'2',ans}))
  })
  Deno.test(`${version}: documento exige protocolo próprio e identificação correspondente`,()=>{
    const xml=wrap('reciboDocumentosWS',version,'RECEBIMENTO_DOCUMENTO','<t:recebimentoDocumento><t:reciboDocumentos><t:numeroGuiaPrestador>TESTE001</t:numeroGuiaPrestador><t:numeroDocumento>DOC001</t:numeroDocumento><t:protocoloDoc>DOC-PROTO</t:protocoloDoc></t:reciboDocumentos></t:recebimentoDocumento>')
    const expected={document:'DOC001',guide:'TESTE001',ans}
    if(parseClinicalDocumentReceipt(xml,version,expected).protocolo_documento!=='DOC-PROTO')throw new Error('Recibo incorreto.')
    rejects(()=>parseClinicalDocumentReceipt(xml,version,{...expected,document:'DOC002'}))
  })
}
