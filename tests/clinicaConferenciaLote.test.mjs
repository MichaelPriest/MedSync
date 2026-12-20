import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chaveComposicaoConferencia, validarSelecaoConferencia, montarConferenciaLote, exigeNovaConferencia } from '../src/lib/clinica/conferenciaLoteAuditoria.js'
import { marcarDuplicidadesEntreGuias, montarAuditoriaGuia } from '../src/lib/clinica/auditoriaPreFaturamento.js'

const guia = { id:'g1', tenant_id:'t1', unidade_id:'u1', convenio_id:'c1', status:'pronta_envio', tipo_guia:'SP_SADT', versao_tiss:'4.03.00', valor_total:10 }
const item = { id:'i1', codigo_tabela:'22', codigo_procedimento:'123', quantidade:1, valor_total:10, data_execucao:'2026-12-19T15:00:00Z', profissional_id:'p1' }
const registro = (g=guia,items=[item])=>montarAuditoriaGuia(g,items,()=>[])
const args = {tenantId:'t1',unidadeId:'u1',convenioId:'c1',guiaIds:['g1'],registros:[registro()],vinculosAtivos:[]}
test('conferência exige correspondência exata, estado e escopo da seleção',()=>{
  assert.doesNotThrow(()=>validarSelecaoConferencia(args))
  for(const alteracao of [
    {guiaIds:[]},{guiaIds:['g1','g1']},{guiaIds:['g2']},{registros:[]},{tenantId:'outro'},
    {unidadeId:'outra'},{convenioId:'outro'},{registros:[registro({...guia,status:'pendencia'})]},
    {vinculosAtivos:[{guia_id:'g1',lote_id:'l2'}]},
  ]) assert.throws(()=>validarSelecaoConferencia({...args,...alteracao}))
})
test('edição aceita apenas guia em lote comprovadamente vinculado ao próprio lote',()=>{
  const edicao={...args,loteId:'l1',registros:[registro({...guia,status:'em_lote'})]}
  assert.throws(()=>validarSelecaoConferencia(edicao))
  assert.doesNotThrow(()=>validarSelecaoConferencia({...edicao,vinculosAtivos:[{guia_id:'g1',lote_id:'l1'}]}))
  assert.throws(()=>validarSelecaoConferencia({...edicao,vinculosAtivos:[{guia_id:'g1',lote_id:'l1'},{guia_id:'g1',lote_id:'l2'}]}))
})
test('comparação de composição ignora ordem, detecta alteração financeira e agrupamento',()=>{
  const g2={...guia,id:'g2'}
  assert.equal(chaveComposicaoConferencia([guia,g2]),chaveComposicaoConferencia([g2,guia]))
  assert.notEqual(chaveComposicaoConferencia([guia]),chaveComposicaoConferencia([{...guia,valor_total:11}]))
  assert.notEqual(chaveComposicaoConferencia([guia]),chaveComposicaoConferencia([{...guia,versao_tiss:'4.02.00'}]))
})
test('nova leitura exige reconferência mesmo sem nova crítica quando itens mudam',()=>{
  const anterior=montarConferenciaLote([registro()])
  assert.equal(exigeNovaConferencia(null,anterior),true)
  assert.equal(exigeNovaConferencia(anterior,montarConferenciaLote([registro()])),false)
  assert.equal(exigeNovaConferencia(anterior,montarConferenciaLote([registro(guia,[{...item,codigo_procedimento:'456'}])])),true)
  assert.equal(exigeNovaConferencia(anterior,montarConferenciaLote([registro(guia,[{...item,quantidade:0}])])),true)
  assert.equal(anterior.resumo.sem_alerta,1)
})
test('coincidências entre guias em edição usam a mesma chave, sem alterar escopo padrão',()=>{
  const g2={...guia,id:'g2',status:'em_lote'}
  const identidades=new Map([[guia.id,{...guia,beneficiario_id:'b1'}],[g2.id,{...g2,beneficiario_id:'b1'}]])
  const rows=[registro(),registro(g2)]
  assert.equal(marcarDuplicidadesEntreGuias(rows,identidades)[0].situacao,'sem_alerta')
  const conferidas=marcarDuplicidadesEntreGuias(rows,identidades,['pronta_envio','em_lote'])
  assert.equal(conferidas[0].situacao,'revisao')
  assert.equal(conferidas[1].situacao,'revisao')
})
test('fluxo usa leitura paginada restrita, reconsulta antes de criar ou editar, não transmite',()=>{
  const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
  const svc=read('src/services/clinicaConferenciaLoteService.js')
  const audit=read('src/services/clinicaAuditoriaService.js')
  const page=read('src/pages/app/clinica/LotesClinicaTiss.jsx')
  assert.match(svc,/consultarAuditoriaClinica\(\{ tenantId, unidadeId, guiaIds/)
  assert.match(svc,/listarPorIdClinica/)
  assert.match(audit,/query\.in\('id', lote\)/)
  assert.doesNotMatch(svc,/\.rpc\(|\.insert\(|\.update\(|\.delete\(|enviarLote/)
  const fluxo=page.slice(page.indexOf('const avancar ='),page.indexOf('const configTransmissao ='))
  assert.ok(fluxo.indexOf('await consultarConferencia(ativo)') < fluxo.indexOf('await atualizarGuiasLoteClinica'))
  assert.ok(fluxo.indexOf('exigeNovaConferencia(conferencia, atual)') < fluxo.indexOf('await criarLotesClinica'))
  assert.match(fluxo,/!ativo\(\) \|\| !atual/)
  assert.match(fluxo,/!cienteConferencia/)
  assert.doesNotMatch(fluxo,/enviarLoteWebserviceClinica/)
})
