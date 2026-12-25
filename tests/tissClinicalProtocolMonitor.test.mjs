import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { avaliarLoteMonitoramento, avaliarReciboMonitoramento, avaliarConfiguracaoMonitoramento, endpointStatusMonitoramento, resultadoDiagnosticoMonitoramento } from '../supabase/functions/_shared/tissClinicalProtocolMonitor.mjs'
const escopo={tenant_id:'tenant',convenio_id:'operadora',unidade_id:'unidade'}
const lote=()=>({...escopo,id:'lote',status:'protocolado',numero_lote:'10',versao_tiss:'4.03.00',protocolo:'123',metadata:{envio_webservice:{estado:'recibo_validado',recuperado_manualmente:false}},resposta_tiss:{recibo_lote:{mensagem_tiss_id:'recibo',validado_xsd:true,protocolo:'123',numero_lote:'10',alteracao_financeira:false,quantidade_guias:1}}})
const hash='a'.repeat(64)
const recibo=()=>({...escopo,id:'recibo',numero_protocolo:'123',versao_tiss:'4.03.00',tipo_mensagem:'RETORNO_TECNICO_INFORMATIVO',metadata:{contexto:'clinica',recibo_lote:true,clinica_lote_id:'lote',clinica_numero_lote:'10',unidade_id:'unidade',origem_recebimento:'webservice',ambiente:'HOMOLOG',identidade_prestador_sha256:hash}})
const endpoint='https://example.test/ws/status'
const config=()=>({ativo:true,versao_padrao:'4.03.00',versoes_aceitas:['4.03.00'],integration_environment:'HOMOLOG',url_base:'https://example.test/ws/',url_status_protocolo:'status'})
test('monitor de protocolos: lote em escopo, protocolado e com recibo local confirmado',()=>{
 assert.equal(avaliarLoteMonitoramento(lote(),escopo),null)
 for(const field of ['tenant_id','convenio_id','unidade_id'])assert.equal(avaliarLoteMonitoramento({...lote(),[field]:'outro'},escopo),'LOTE_FORA_DO_ESCOPO')
 assert.equal(avaliarLoteMonitoramento({...lote(),status:'cancelado'},escopo),'SITUACAO_INCOMPATIVEL')
 assert.equal(avaliarLoteMonitoramento({...lote(),protocolo:''},escopo),'PROTOCOLO_AUSENTE')
 assert.equal(avaliarLoteMonitoramento({...lote(),versao_tiss:'3.05.00'},escopo),'VERSAO_INDISPONIVEL')
 const incerto=lote();incerto.metadata.envio_webservice.estado='resultado_incerto'
 assert.equal(avaliarLoteMonitoramento(incerto,escopo),'RESULTADO_INCERTO')
 const recuperado=lote();recuperado.metadata.envio_webservice.recuperado_manualmente=true
 assert.equal(avaliarLoteMonitoramento(recuperado,escopo),'SEM_RECIBO')
 const divergente=lote();divergente.resposta_tiss.recibo_lote.quantidade_guias=101
 assert.equal(avaliarLoteMonitoramento(divergente,escopo),'RECIBO_DIVERGENTE')
})
test('monitor de protocolos: somente estados TISS terminais validados e de mesma identidade encerram a fila',()=>{
 for(const situacao of ['4','6','7','9','1','2','3','5','8','10']){
  const l=lote();const terminal=['4','6','7','9'].includes(situacao)
  l.resposta_tiss.status_protocolo={validado_xsd:true,protocolo:'123',numero_lote:'10',situacao,terminal}
  assert.equal(avaliarLoteMonitoramento(l,escopo),terminal?'CONSULTA_TERMINAL':null)
  l.resposta_tiss.status_protocolo.protocolo='outro'
  assert.equal(avaliarLoteMonitoramento(l,escopo),'STATUS_DIVERGENTE')
 }
})
test('monitor de protocolos: recibo histórico exige vínculo exato e ambiente/identidade de envio',()=>{
 assert.equal(avaliarReciboMonitoramento(lote(),recibo()),null)
 for(const k of ['id','tenant_id','convenio_id','numero_protocolo','versao_tiss','tipo_mensagem']){
  assert.equal(avaliarReciboMonitoramento(lote(),{...recibo(),[k]:'outro'}),'RECIBO_DIVERGENTE')
 }
 for(const k of ['contexto','recibo_lote','clinica_lote_id','clinica_numero_lote','unidade_id','origem_recebimento']){
  const r=recibo();r.metadata[k]=null
  assert.equal(avaliarReciboMonitoramento(lote(),r),'RECIBO_DIVERGENTE')
 }
 for(const k of ['ambiente','identidade_prestador_sha256']){
  const r=recibo();delete r.metadata[k]
  assert.equal(avaliarReciboMonitoramento(lote(),r),'SEM_IDENTIDADE_HISTORICA')
 }
})
test('monitor de protocolos: endpoint explícito, mesmo domínio HTTPS e operação exatamente resolvida',()=>{
 assert.equal(endpointStatusMonitoramento(config().url_base,'status',endpoint),endpoint)
 for(const candidate of ['', 'http://example.test/ws/status','https://other.test/ws/status','//other.test/ws/status','//example.test/ws/status','https://user:secret@example.test/ws/status','status?wsdl','status#hash','status\\bad']){
  assert.equal(endpointStatusMonitoramento(config().url_base,candidate,endpoint),null,candidate)
 }
 assert.equal(endpointStatusMonitoramento(config().url_base,'status','https://example.test/outro'),null)
})
test('monitor de protocolos: bloqueia canal, configuração, versão, ambiente e identidade alterados',()=>{
 const args={lote:lote(),recibo:recibo(),config:config(),canal:'webservice',identidade:hash,endpoint}
 assert.equal(avaliarConfiguracaoMonitoramento(args),null)
 for(const patch of [{ativo:false},{versao_padrao:'4.02.00'},{versoes_aceitas:['4.02.00']}]){
  assert.equal(avaliarConfiguracaoMonitoramento({...args,config:{...config(),...patch}}),'INTEGRACAO_INATIVA')
 }
 assert.equal(avaliarConfiguracaoMonitoramento({...args,canal:'portal'}),'CANAL_INCOMPATIVEL')
 assert.equal(avaliarConfiguracaoMonitoramento({...args,config:{...config(),integration_environment:'PRODUCTION'}}),'AMBIENTE_DIVERGENTE')
 assert.equal(avaliarConfiguracaoMonitoramento({...args,identidade:'b'.repeat(64)}),'PRESTADOR_DIVERGENTE')
 assert.equal(avaliarConfiguracaoMonitoramento({...args,endpoint:'https://example.test/outro'}),'ENDPOINT_INCOMPATIVEL')
})
test('monitor de protocolos: resultado não ativa monitoramento nem expõe configuração',()=>{
 const r=resultadoDiagnosticoMonitoramento()
 assert.equal(r.apto_tecnicamente,true);assert.equal(r.monitoramento_habilitado,false);assert.equal(r.transmitido,false);assert.equal(r.alteracao_financeira,false)
 assert.equal(resultadoDiagnosticoMonitoramento('SEM_RECIBO').apto_tecnicamente,false)
 assert.doesNotMatch(JSON.stringify(r),/https:|sha256|senha|carteira/)
})
test('monitor de protocolos: servidor faz diagnóstico autenticado, escopado, valida recibo arquivado, sem escrita ou transporte',()=>{
 const source=readFileSync(new URL('../supabase/functions/integracao-tiss/index.ts',import.meta.url),'utf8')
 const block=source.split("if (action === 'diagnosticar_monitoramento_lote_clinica')")[1].split("if (action === 'consultar_status_protocolo')")[0]
 assert.match(block,/requireRole\(profile, ADMIN_ROLES\)/)
 for(const check of ['tenant_id','convenio_id','unidade_id','parseClinicalLotReceipt','assertTissPayloadBeforeTransport','sha256Hex','resolveClinicalLotConciliation','updated_at'])assert.ok(block.includes(check),check)
 assert.doesNotMatch(block,/fetchTiss|persistIncomingXml|\.(insert|update|upsert|delete|rpc)\(/)
 const ui=readFileSync(new URL('../src/pages/app/clinica/LotesClinicaTiss.jsx',import.meta.url),'utf8')
 assert.match(ui,/profile\?\.role === 'admin_grupo' && <ClinicProtocolMonitoringPreflight/)
 const component=readFileSync(new URL('../src/components/clinica/ClinicProtocolMonitoringPreflight.jsx',import.meta.url),'utf8')
 assert.match(component,/diagnosticarMonitoramentoLoteClinica/)
 assert.doesNotMatch(component,/enviarLote|consultarStatusProtocolo/)
})
