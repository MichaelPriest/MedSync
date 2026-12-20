import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { montarAuditoriaGuia, resumirAuditoria, compararPrecoAuditoria, avaliarAutorizacaoAuditoria, marcarDuplicidadesEntreGuias, conferirCboAuditoria, conferirRegrasDocumentaisAuditoria } from '../src/lib/clinica/auditoriaPreFaturamento.js'

const guia = { id:'g1', tipo_guia:'SP_SADT', valor_total: 2.71 }
const item = { id:'i1', sequencia:1, codigo_procedimento:'90196031', codigo_tabela:'20', codigo_despesa:'02', tipo_lancamento:'outra_despesa', data_execucao:'2026-12-19T15:00:00Z', quantidade:1, unidade_medida:'001', valor_total:2.71, reducao_acrescimo:1 }
const validar = g => g.tem_itens ? [] : ['Procedimento/TUSS']

test('reutiliza o validador existente com a quantidade real de itens, não a flag da fila', () => {
  const result = montarAuditoriaGuia({...guia,tem_itens:true}, [], validar)
  assert.ok(result.alertas.some(a=>a.mensagem==='Procedimento/TUSS'))
  assert.equal(result.situacao,'pendencia')
})

test('medicamento SP/SADT com unidade TUSS válida não gera alerta inicial', () => {
  const r = montarAuditoriaGuia(guia,[item],validar)
  assert.equal(r.situacao,'sem_alerta')
  assert.deepEqual(r.alertas,[])
})

test('outra despesa em consulta e unidade inválida geram críticas; não alteram item', () => {
  const original = {...item,unidade_medida:'M'}
  const r = montarAuditoriaGuia({...guia,tipo_guia:'CONSULTA'},[original],validar)
  assert.ok(r.alertas.some(a=>a.mensagem.includes('SP/SADT')))
  assert.ok(r.alertas.some(a=>a.mensagem.includes('TUSS 60')))
  assert.equal(original.unidade_medida,'M')
})

test('legado inequívoco é revisão, não pendência', () => {
  const r = montarAuditoriaGuia(guia,[{...item,unidade_medida:'AMP'}],validar)
  assert.equal(r.situacao,'revisao')
})

test('autorização negada e divergência de total são apontadas', () => {
  const r = montarAuditoriaGuia({...guia,valor_total:4},[{...item,metadata:{autorizacao_status:'negado'}}],validar)
  assert.ok(r.alertas.some(a=>a.categoria==='Autorização'))
  assert.ok(r.alertas.some(a=>a.categoria==='Financeiro'))
  assert.equal(r.situacao,'pendencia')
})

test('duplicidade exata é sugestão, não bloqueio; horários distintos não são duplicados', () => {
  const g = {...guia,valor_total:5.42}
  const r = montarAuditoriaGuia(g,[item,{...item,id:'i2'}],validar)
  assert.equal(r.situacao,'revisao')
  assert.ok(r.alertas.some(a=>a.mensagem.includes('Possível duplicidade')))
  assert.equal(montarAuditoriaGuia(g,[item,{...item,id:'i2',data_execucao:'2026-12-19T16:00:00Z'}],validar).situacao,'sem_alerta')
})

test('totais somam uma vez por guia e preservam centavos', () => {
  const a = montarAuditoriaGuia({...guia,valor_total:2.71},[{...item,quantidade:0}],validar)
  const b = montarAuditoriaGuia({...guia,id:'g2',valor_total:0.12},[{...item,valor_total:0.12,quantidade:0}],validar)
  assert.equal(resumirAuditoria([a,b]).valorPendencias,2.83)
})

test('preço considera fator de redução/acréscimo e não transforma ausência em zero', () => {
  assert.equal(compararPrecoAuditoria({...item,reducao_acrescimo:1.355},{valor_total:2}).situacao,'igual')
  assert.equal(compararPrecoAuditoria(item,{valor_total:3}).situacao,'divergente')
  assert.equal(compararPrecoAuditoria(item,null).situacao,'inconclusivo')
  assert.equal(compararPrecoAuditoria(item,{valor_total:null}).situacao,'inconclusivo')
})

test('integração usa consultas paginadas e somente leitura; abre editor existente', () => {
  const read = p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
  const svc = read('src/services/clinicaAuditoriaService.js')
  const page = read('src/pages/app/clinica/FaturamentoClinicaTiss.jsx')
  assert.match(svc,/montarAuditoriaGuia\(guia, itensPorGuia.get\(guia.id\), avaliarPendenciasGuia\)/)
  assert.match(svc,/eq\('tenant_id', tenantId\)/)
  assert.match(svc,/eq\('unidade_id', unidadeId\)/)
  assert.match(svc,/listarPorIdClinica/)
  assert.match(svc,/precificarLancamentoClinica/)
  assert.match(svc,/listarAnexosGuiaClinica/)
  assert.doesNotMatch(svc,/\.(insert|update|upsert|delete|rpc)\(|functions\.invoke/)
  assert.match(page,/value:'auditoria'/)
  assert.match(page,/setTab\('guias'\);setGuiaAberta\(true\)/)
})

test('validade é histórica e saldo consumido não implica alerta', () => {
  const auth = { status:'autorizada', temSenha:true, validade_senha:'2026-12-20', cobertura_inicio:'2026-12-01', cobertura_fim:'2026-12-20', itens:[{quantidade_autorizada:1,quantidade_utilizada:1}] }
  assert.deepEqual(avaliarAutorizacaoAuditoria(auth,[item]),[])
  assert.ok(avaliarAutorizacaoAuditoria(auth,[{...item,data_execucao:'2026-12-21T10:00:00Z'}]).some(a=>a.includes('cobertura')))
  assert.ok(avaliarAutorizacaoAuditoria({...auth,itens:[{quantidade_autorizada:1,quantidade_utilizada:2}]},[item]).some(a=>a.includes('superior')))
})

const escopo = {tenant_id:'t1',unidade_id:'u1',convenio_id:'c1',beneficiario_id:'b1'}
const aberta = id=>({...guia,...escopo,id,status:'rascunho'})
const procedimento = {...item,tipo_lancamento:'procedimento',codigo_tabela:'22',codigo_despesa:null,profissional_id:'p1',cbo:'251510'}
const registro = (id,i=procedimento,g={})=>montarAuditoriaGuia({...aberta(id),...g},[i],validar)

test('duplicidade entre guias abertas: horários equivalentes e valores diferentes ainda geram revisão',()=>{
  const a=registro('a'), b=registro('b',{...procedimento,data_execucao:'2026-12-19T12:00:00-03:00',valor_total:3},{valor_total:3})
  const r=marcarDuplicidadesEntreGuias([a,b],new Map([['a',escopo],['b',escopo]]))
  assert.ok(r.every(x=>x.situacao==='revisao' && x.alertas.some(y=>y.categoria==='Duplicidade')))
  assert.equal(a.alertas.length,0)
})
test('duplicidades não cruzam tenant, unidade, convênio, beneficiário, executante ou horário',()=>{
  for(const campo of Object.keys(escopo)){
    const r=marcarDuplicidadesEntreGuias([registro('a'),registro('b')],new Map([['a',escopo],['b',{...escopo,[campo]:'outro'}]]))
    assert.ok(r.every(x=>!x.alertas.some(y=>y.categoria==='Duplicidade')))
  }
  for(const i of [{...procedimento,profissional_id:null},{...procedimento,profissional_id:'p2'},{...procedimento,data_execucao:'2026-12-19T16:00:00Z'},{...procedimento,data_execucao:'2026-12-19'}]){
    assert.ok(marcarDuplicidadesEntreGuias([registro('a'),registro('b',i)],new Map([['a',escopo],['b',escopo]])).every(x=>!x.alertas.some(y=>y.categoria==='Duplicidade')))
  }
})
test('duplicidade não inclui guias canceladas, não rebaixa pendências e não cruza identidade ausente',()=>{
  const ids=new Map([['a',escopo],['b',escopo]])
  assert.ok(marcarDuplicidadesEntreGuias([registro('a'),registro('b',procedimento,{status:'cancelada'})],ids).every(x=>!x.alertas.some(y=>y.categoria==='Duplicidade')))
  const r=marcarDuplicidadesEntreGuias([registro('a',procedimento,{valor_total:20}),registro('b')],ids)
  assert.equal(r[0].situacao,'pendencia')
  assert.equal(r[1].situacao,'revisao')
  assert.ok(marcarDuplicidadesEntreGuias([registro('a'),registro('b')],new Map([['a',escopo],['b',{...escopo,beneficiario_id:null}]])).every(x=>!x.alertas.some(y=>y.categoria==='Duplicidade')))
})
test('CBO compara código e tabela exatos, unidade ou geral, sem inferir falta de cobertura',()=>{
  const regra={...escopo,ativo:true,codigo_tabela:'22',codigo_tuss:procedimento.codigo_procedimento,cbo:'251510'}
  const g=aberta('a')
  assert.equal(conferirCboAuditoria(g,[procedimento],[regra])[0].situacao,'corresponde')
  assert.equal(conferirCboAuditoria(g,[{...procedimento,cbo:'123456'}],[regra])[0].situacao,'revisar')
  assert.equal(conferirCboAuditoria(g,[{...procedimento,cbo:null}],[regra])[0].situacao,'sem_cbo')
  assert.equal(conferirCboAuditoria(g,[procedimento],[{...regra,unidade_id:'outra'},{...regra,ativo:false},{...regra,codigo_tabela:'00'}])[0].situacao,'sem_referencia')
  assert.equal(conferirCboAuditoria(g,[procedimento],[{...regra,unidade_id:null}])[0].situacao,'corresponde')
  assert.deepEqual(conferirCboAuditoria(g,[item],[regra]),[])
})
test('regras documentais respeitam vigência histórica, escopo, atividade e apresentam candidatos sem escolher',()=>{
  const contrato={...escopo,id:'ct',nome:'Contrato',status:'ativo',vigencia_inicio:'2026-12-01',vigencia_fim:'2026-12-19',metadata:{regras_contratuais:[{codigo:'A',regra:'Conferir documento'},{codigo:'B',regra:'Inativa',ativo:false}]}}
  const r=conferirRegrasDocumentaisAuditoria(aberta('a'),[procedimento],[contrato,{...contrato,id:'geral',unidade_id:null},{...contrato,id:'futuro',vigencia_inicio:'2026-12-20'},{...contrato,id:'outra',tenant_id:'t2'},{...contrato,id:'inativo',status:'inativo'}])
  assert.deepEqual(r.map(c=>c.id),['ct','geral'])
  assert.deepEqual(r[0].dias,['2026-12-19'])
  assert.deepEqual(r[0].regras.map(x=>x.codigo),['A'])
  assert.deepEqual(conferirRegrasDocumentaisAuditoria(aberta('a'),[],[contrato]),[])
})
