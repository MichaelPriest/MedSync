import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { montarAuditoriaGuia, resumirAuditoria, compararPrecoAuditoria, avaliarAutorizacaoAuditoria } from '../src/lib/clinica/auditoriaPreFaturamento.js'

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
