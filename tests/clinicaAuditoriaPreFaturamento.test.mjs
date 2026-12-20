import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { montarAuditoriaGuia, resumirAuditoria, compararPrecoAuditoria, avaliarAutorizacaoAuditoria, marcarDuplicidadesEntreGuias, conferirCboAuditoria, conferirRegrasDocumentaisAuditoria, indexarDuplicidadesAuditoria, acumularDuplicidadesHistoricas, aplicarDuplicidadesHistoricas, periodoExecucaoAuditoria, consolidarAuditoria, resumirPrecosAuditoria, conferirItensAutorizacaoAuditoria, resumirCategoriasAuditoria, montarExportacaoAuditoria, montarWorkbookAuditoria, prioridadeAuditoria, ordenarPrioridadeAuditoria } from '../src/lib/clinica/auditoriaPreFaturamento.js'

import { normalizarExigenciaAnexo, conferirChecklistDocumental, CATEGORIAS_ANEXOS_AUDITORIA } from '../src/lib/clinica/auditoriaDocumentos.js'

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

test('histórico aponta coincidências de guias enviadas e em lote, sem contar itens repetidos duas vezes',()=>{
  const r=registro('a')
  const historico = new Map([
    ['h1',{...escopo,id:'h1',status:'enviada',numero_guia_prestador:'101',numero_lote:'L1',protocolo:'P1'}],
    ['h2',{...escopo,id:'h2',status:'enviada_lote',numero_guia_prestador:'102'}],
  ])
  const indice=indexarDuplicidadesAuditoria([r],new Map([['a',escopo]]))
  const coincidencias=new Map()
  acumularDuplicidadesHistoricas(indice,historico,[{...procedimento,guia_id:'h1'},{...procedimento,guia_id:'h1'},{...procedimento,guia_id:'h2',data_execucao:'2026-12-19T12:00:00-03:00'}],coincidencias)
  const [resultado]=aplicarDuplicidadesHistoricas([r],coincidencias)
  assert.equal(resultado.historicoDuplicidades.total,2)
  assert.equal(resultado.historicoDuplicidades.guias[0].protocolo,'P1')
  assert.equal(resultado.situacao,'revisao')
  assert.equal(r.situacao,'sem_alerta')
})
test('histórico exclui canceladas, rascunhos, a própria guia e identidades fora de escopo',()=>{
  const r=registro('a')
  const h=new Map()
  for(const campo of Object.keys({...escopo,status:'enviada'})) {
    h.set(campo,{...escopo,status:'enviada',id:campo,[campo]:campo==='status'?'cancelada':'outra'})
  }
  h.set('a',{...escopo,id:'a',status:'enviada'})
  h.set('rascunho',{...escopo,id:'rascunho',status:'rascunho'})
  h.set('diferente',{...escopo,id:'diferente',status:'enviada'})
  const itens=[...h.keys()].map(guia_id=>({...procedimento,guia_id,...(guia_id==='diferente'?{data_execucao:'2026-12-19T16:00:00Z'}:{})}))
  const coincidencias=new Map()
  acumularDuplicidadesHistoricas(indexarDuplicidadesAuditoria([r],new Map([['a',escopo]])),h,itens,coincidencias)
  assert.equal(coincidencias.size,0)
  assert.deepEqual(aplicarDuplicidadesHistoricas([r],coincidencias),[r])
})
test('histórico preserva pendências existentes e limita lista, não a contagem',()=>{
  const r=registro('a',procedimento,{valor_total:50})
  const evidencias=new Map(Array.from({length:25},(_,i)=>['h'+i,{id:'h'+i}]))
  const [resultado]=aplicarDuplicidadesHistoricas([r],new Map([['a',evidencias]]))
  assert.equal(resultado.situacao,'pendencia')
  assert.equal(resultado.historicoDuplicidades.total,25)
  assert.equal(resultado.historicoDuplicidades.guias.length,20)
})
test('consolidado não duplica guia com vários meses; separa unidades, lotes e preserva centavos',()=>{
  const a={...registro('a',procedimento,{numero_lote:'L1'}),itens:[procedimento,{...procedimento,data_execucao:'2027-01-01T15:00:00Z'}]}
  const b=registro('b',procedimento,{numero_lote:'L1',unidade_id:'u2'})
  const c=registro('c',procedimento,{numero_lote:'L2',valor_total:0.12})
  const grupos=consolidarAuditoria([a,b,c])
  assert.equal(grupos.length,3)
  assert.equal(grupos[0].periodo,'2026-12 / 2027-01')
  assert.equal(grupos.reduce((n,g)=>n+g.total,0),3)
  assert.equal(Math.round(grupos.reduce((n,g)=>n+g.valorTotal,0)*100),554)
  assert.equal(periodoExecucaoAuditoria([{data_execucao:'2027-01-01'}]),'2027-01')
  assert.equal(periodoExecucaoAuditoria([{data_execucao:'2027-01-01T01:00:00Z'}]),'2026-12')
  assert.equal(periodoExecucaoAuditoria([]),'Sem data')
})
test('preços acima e abaixo são separados sem compensação, ignorando inconclusivos',()=>{
  const dados=[{situacao:'divergente',esperado:2.71,cobrado:2.10},{situacao:'divergente',esperado:2.5,cobrado:3.12},{situacao:'igual',esperado:1,cobrado:1},{situacao:'inconclusivo'},{situacao:'divergente',cobrado:0,esperado:null}]
  assert.deepEqual(resumirPrecosAuditoria(dados),{comparados:3,inconclusivos:2,abaixo:0.61,acima:0.62})
})
test('consulta histórica é opcional, paginada e limitada ao tenant, beneficiários e datas',()=>{
  const svc=readFileSync(new URL('../src/services/clinicaAuditoriaService.js',import.meta.url),'utf8')
  const ui=readFileSync(new URL('../src/components/clinica/CentralAuditoriaPreFaturamento.jsx',import.meta.url),'utf8')
  assert.match(svc,/incluirHistorico = false/)
  assert.match(svc,/if \(!incluirHistorico\) return registros/)
  assert.match(svc,/\.eq\('tenant_id',tenantId\)\.in\('status',STATUS_HISTORICO_AUDITORIA\)\.in\('beneficiario_id',lote\)/)
  assert.match(svc,/\.in\('data_execucao',datas\)/)
  assert.match(svc,/h\+=100/)
  assert.match(ui,/aria-label="Período de execução"/)
  assert.match(ui,/consolidarAuditoria\(filtrados\)/)
  assert.match(ui,/historicoDuplicidades\.guias/)
})

const ai={id:'ai',autorizacao_id:'au',codigo_tabela:'22',codigo_procedimento:procedimento.codigo_procedimento,status:'autorizado',quantidade_autorizada:2,quantidade_utilizada:2,validade_ate:'2026-12-19'}
const au={id:'au',status:'autorizada',temSenha:true,itens:[ai]}
const vinculado={...procedimento,metadata:{autorizacao_id:'au',autorizacao_item_id:'ai',autorizacao_status:'autorizado'}}
test('autorização explícita: consumo já registrado não é descontado novamente nem tratado como glosa',()=>{
  const r=conferirItensAutorizacaoAuditoria(au,[vinculado,{...vinculado,id:'outro'}])
  assert.equal(r.linhas[0].vinculo,'explícito')
  assert.deepEqual(r.linhas[0].avisos,[])
  assert.equal(r.consumos[0].quantidadeGuia,2)
  assert.deepEqual(r.consumos[0].avisos,[])
})
test('detecta consumo acima dos limites, código divergente, validade e status do item',()=>{
  const r=conferirItensAutorizacaoAuditoria({...au,itens:[{...ai,quantidade_autorizada:1,quantidade_utilizada:1}]},[{...vinculado,quantidade:2}])
  assert.equal(r.consumos[0].avisos.length,2)
  const status=conferirItensAutorizacaoAuditoria({...au,itens:[{...ai,status:'negado'}]},[{...vinculado,data_execucao:'2026-12-20T15:00:00Z',codigo_tabela:'00'}])
  assert.equal(status.linhas[0].avisos.length,3)
  assert.equal(status.consumos.length,0)
  const data=conferirItensAutorizacaoAuditoria(au,[{...vinculado,data_execucao:'2026-12-20'}])
  assert.ok(data.linhas[0].avisos.some(a=>a.includes('validade')))
})
test('não deduz consumo por código, vínculo legado, autorização compartilhada de outra origem ou despesas',()=>{
  const r=conferirItensAutorizacaoAuditoria(au,[procedimento,{...vinculado,metadata:{...vinculado.metadata,autorizacao_id:'outra'}},item])
  assert.equal(r.linhas.length,2)
  assert.equal(r.linhas[0].vinculo,'não confirmado')
  assert.equal(r.linhas[1].vinculo,'outra autorização')
  assert.equal(r.consumos.length,0)
  const legado=conferirItensAutorizacaoAuditoria({...au,itens:[{...ai,guia_item_id:procedimento.id}]},[procedimento])
  assert.equal(legado.linhas[0].vinculo,'legado')
  assert.equal(legado.consumos.length,0)
  const ausente=conferirItensAutorizacaoAuditoria(au,[{...vinculado,metadata:{autorizacao_item_id:'errado'}}])
  assert.ok(ausente.linhas[0].avisos[0].includes('não localizado'))
})
test('autorizações parciais e atendimento compartilhado são tratados como conferência, não bloqueio automático',()=>{
  const r=conferirItensAutorizacaoAuditoria({...au,itens:[{...ai,status:'parcial'}]},[vinculado])
  assert.deepEqual(r.linhas[0].avisos,[])
  assert.ok(avaliarAutorizacaoAuditoria({...au,atendimentoDivergente:true},[vinculado]).some(a=>a.includes('compartilhada')))
})
test('categorias contam uma guia uma vez por categoria sem somar duplicatas de alertas',()=>{
  const r={...registro('a'),alertas:[{categoria:'Financeiro'},{categoria:'Financeiro'},{categoria:'TISS'}]}
  const c=resumirCategoriasAuditoria([r,{...registro('b'),alertas:[{categoria:'Financeiro'}]}])
  assert.deepEqual(c,[{categoria:'Financeiro',guias:2,valor:5.42},{categoria:'TISS',guias:1,valor:2.71}])
})
test('exportação mantém filtros, identificadores textuais e valores numéricos, omite dados pessoais e senhas',()=>{
  const r=registro('a',vinculado,{numero_guia_prestador:'000123',paciente_nome:'PACIENTE_TESTE',numero_carteira:'CARTEIRA_TESTE',senha_autorizacao:'SENHA_TESTE'})
  r.guia.nome_arquivo='ANEXO_TESTE'
  r.alertas=[{categoria:'Autorização',nivel:'revisao',mensagem:'Conferir autorização'}]
  const abas=montarExportacaoAuditoria([r],{incluirHistorico:false,geradoEm:'20/12/2026'})
  assert.deepEqual(Object.keys(abas),['Guias','Críticas','Consolidado','Categorias','Notas'])
  assert.equal(abas.Guias[1][0],'000123')
  assert.equal(abas.Guias[1][6],2.71)
  assert.equal(abas.Guias[1][8],'Não consultado')
  assert.equal(abas.Críticas.length,2)
  assert.equal(abas.Consolidado[1][8],2.71)
  assert.doesNotMatch(JSON.stringify(abas),/PACIENTE_TESTE|CARTEIRA_TESTE|SENHA_TESTE|ANEXO_TESTE|autorizacao_item_id/)
  assert.equal(montarExportacaoAuditoria([r],{incluirHistorico:true}).Guias[1][8],0)
})
test('interface usa exportação local e fonte autorizativa paginada sem expor senha',()=>{
  const ui=readFileSync(new URL('../src/components/clinica/CentralAuditoriaPreFaturamento.jsx',import.meta.url),'utf8')
  const svc=readFileSync(new URL('../src/services/clinicaAuditoriaService.js',import.meta.url),'utf8')
  assert.match(ui,/montarExportacaoAuditoria\(filtrados/)
  assert.match(ui,/await import\('xlsx'\)/)
  assert.match(ui,/XLSX\.writeFile/)
  assert.match(svc,/guia_item_id,codigo_tabela,codigo_procedimento/)
  assert.match(svc,/const \{ senha_autorizacao, atendimento_id, \.\.\.dados \}/)
  assert.match(svc,/temSenha: Boolean\(senha_autorizacao\)/)
})

test('XLSX real: round-trip preserva número com zeros, texto de fórmula literal e valores numéricos',async t=>{
  let XLSX
  try { XLSX=await import('xlsx') } catch(error) {
    if(error.code==='ERR_MODULE_NOT_FOUND'){t.skip('Dependências npm não instaladas neste workspace; executado no CI.');return}
    throw error
  }
  const r=registro('a',procedimento,{numero_guia_prestador:'000123',convenio_nome:'=1+1'})
  const abas=montarExportacaoAuditoria([r])
  const livro=montarWorkbookAuditoria(XLSX,abas)
  const arquivo=XLSX.write(livro,{type:'buffer',bookType:'xlsx'})
  const lido=XLSX.read(arquivo,{type:'buffer'})
  assert.deepEqual(lido.SheetNames,['Guias','Críticas','Consolidado','Categorias','Notas'])
  assert.equal(lido.Sheets.Guias.A2.v,'000123')
  assert.equal(lido.Sheets.Guias.C2.v,'=1+1')
  assert.equal(lido.Sheets.Guias.C2.f,undefined)
  assert.equal(lido.Sheets.Guias.G2.v,2.71)
  assert.equal(lido.Sheets.Guias.G2.t,'n')
})

const exigencia={categoria:'laudo',escopo:'atendimento',tipo_guia:'SP_SADT',quantidade_minima:2}
const regraDoc={codigo:'DOC_LAUDO',titulo:'Laudos',regra:'Exigir dois laudos',auditoria_anexo:exigencia}
const contratoDoc={...escopo,id:'ct',nome:'Contrato',status:'ativo',vigencia_inicio:'2026-12-01',vigencia_fim:'2026-12-31',metadata:{regras_contratuais:[regraDoc]}}
test('configuração documental aceita apenas categorias existentes, tipos de guia e limites válidos',()=>{
  assert.equal(Object.keys(CATEGORIAS_ANEXOS_AUDITORIA).length,8)
  assert.deepEqual(normalizarExigenciaAnexo({...exigencia,quantidade_minima:'2'}),exigencia)
  assert.equal(normalizarExigenciaAnexo(null),null)
  for(const invalido of [{...exigencia,categoria:'senha'},{...exigencia,categoria:'__proto__'},{...exigencia,escopo:'outro'},{...exigencia,tipo_guia:'ERRADO'},{...exigencia,quantidade_minima:0},{...exigencia,quantidade_minima:1.5},{...exigencia,quantidade_minima:101}])
    assert.throws(()=>normalizarExigenciaAnexo(invalido))
})
test('checklist respeita origem, categoria e quantidade de anexos únicos',()=>{
  const g=aberta('a')
  const contratos=conferirRegrasDocumentaisAuditoria(g,[procedimento],[contratoDoc])
  const a={id:'1',categoria:'laudo',atendimento_id:'at'}
  const anexos=[a,a,{id:'2',categoria:'laudo',atendimento_id:null},{id:'3',categoria:'documento',atendimento_id:'at'},{id:'4',categoria:'laudo'}]
  const [r]=conferirChecklistDocumental(g,contratos,anexos)
  assert.equal(r.encontrados,1)
  assert.equal(r.situacao,'revisar_ausencia')
  assert.equal(conferirChecklistDocumental(g,contratos,[...anexos,{...a,id:'5'}])[0].situacao,'localizado')
  assert.equal(conferirChecklistDocumental(g,contratos,null)[0].situacao,'inconclusivo')
  assert.deepEqual(conferirChecklistDocumental({...g,tipo_guia:'CONSULTA'},contratos,anexos),[])
})
test('não infere obrigações textuais e exclui regras inativas e contratos fora da vigência ou escopo',()=>{
  const g=aberta('a')
  const contratos=conferirRegrasDocumentaisAuditoria(g,[procedimento],[
    {...contratoDoc,metadata:{regras_contratuais:[regraDoc,{...regraDoc,codigo:'inativa',ativo:false},{codigo:'texto',regra:'Laudo obrigatório'}]}},
    {...contratoDoc,id:'outra',tenant_id:'t2'},
    {...contratoDoc,id:'fora',vigencia_inicio:'2027-01-01'}
  ])
  assert.equal(contratos.length,1)
  assert.equal(conferirChecklistDocumental(g,contratos,[]).length,1)
  const invalidos=[{...contratos[0],regras:[{...regraDoc,auditoria_anexo:{...exigencia,categoria:'não existe'}}]}]
  assert.equal(conferirChecklistDocumental(g,invalidos,[])[0].situacao,'configuracao_invalida')
})
test('origem paciente e qualquer exigem origem confirmada',()=>{
  const g=aberta('a')
  const anexos=[{id:'a',categoria:'laudo',atendimento_id:null},{id:'b',categoria:'laudo',atendimento_id:'at'},{id:'c',categoria:'laudo'}]
  for(const [escopo,esperado] of [['paciente',1],['qualquer',2]]){
    const contratos=[{id:'ct',nome:'Contrato',regras:[{...regraDoc,auditoria_anexo:{...exigencia,escopo}}]}]
    assert.equal(conferirChecklistDocumental(g,contratos,anexos)[0].encontrados,esperado)
  }
})
test('prioridade operacional ordena pendências e histórico antes das revisões sem mutar resultados',()=>{
  const sem=registro('sem'),rev={...registro('rev'),alertas:[{categoria:'Contrato',nivel:'revisao'}]}
  const hist={...registro('hist'),alertas:[{categoria:'Histórico de cobrança',nivel:'revisao'}]}
  const pend=registro('pend',{...procedimento,quantidade:0})
  const entrada=[sem,rev,hist,pend]
  assert.deepEqual(ordenarPrioridadeAuditoria(entrada).map(r=>r.guia.id),['hist','pend','rev','sem'])
  assert.deepEqual(entrada.map(r=>prioridadeAuditoria(r)),['sem_alerta','revisao','alta','alta'])
  assert.equal(montarExportacaoAuditoria([hist]).Guias[1][9],'Prioritária')
})
test('checklist integrado ao contrato e fonte completa de anexos com escopo paciente e tenant',()=>{
  const pagina=readFileSync(new URL('../src/pages/app/clinica/ContratosTabelasClinica.jsx',import.meta.url),'utf8')
  const svc=readFileSync(new URL('../src/services/clinicaAuditoriaService.js',import.meta.url),'utf8')
  const runtime=readFileSync(new URL('../src/services/clinicaTissRuntimeService.js',import.meta.url),'utf8')
  assert.match(pagina,/auditoria_anexo:normalizarExigenciaAnexo/)
  assert.match(pagina,/eq\('updated_at',documentalContexto.updatedAt\)/)
  assert.match(svc,/auditoriaCompleta:true, atendimentosOrigem/)
  assert.match(runtime,/if \(auditoriaCompleta\) \{/)
  assert.match(runtime,/listarPorIdClinica\(\(\)=>supabase.from\('clinica_anexos'\).*eq\('tenant_id',tenantId\).eq\('paciente_id',pacienteId\)/)
  assert.match(runtime,/Não foi possível confirmar todos os atendimentos de origem do paciente/)
})

test('tratamento não consultado é distinto de pendente e de revisão, sem ocultar críticas',async()=>{
  const {validarTratamentoAuditoria,situacaoTratamentoAuditoria,rotuloTratamentoAuditoria}=await import('../src/lib/clinica/auditoriaTratamento.js')
  assert.equal(situacaoTratamentoAuditoria(registro('a')),'indisponivel')
  assert.equal(situacaoTratamentoAuditoria({...registro('a'),tratamentoConsultado:true}),'pendente')
  const r={...registro('a',{...procedimento,quantidade:0}),tratamentoConsultado:true,tratamento:{situacao:'revisado',responsavel_nome:'Responsável teste'}}
  assert.equal(rotuloTratamentoAuditoria(r),'Revisado')
  assert.equal(r.situacao,'pendencia')
  assert.equal(prioridadeAuditoria(r),'alta')
  const row=montarExportacaoAuditoria([r]).Guias[1]
  assert.equal(row[10],'Revisado')
  assert.equal(row[11],'Responsável teste')
  assert.deepEqual(validarTratamentoAuditoria({situacao:'em_tratamento',responsavelId:'id',justificativa:'  Conferir  '}),{situacao:'em_tratamento',responsavelId:'id',justificativa:'Conferir'})
  assert.throws(()=>validarTratamentoAuditoria({situacao:'revisado',justificativa:'teste'}))
  assert.throws(()=>validarTratamentoAuditoria({situacao:'liberada',justificativa:'teste'}))
  assert.throws(()=>validarTratamentoAuditoria({situacao:'pendente',justificativa:' '}))
})
test('tratamento usa trilha append-only, verificação de versão e escopo; não atualiza guia',()=>{
  const sql=readFileSync(new URL('../supabase/migrations/20261220210000_clinica_auditoria_tratamentos.sql',import.meta.url),'utf8')
  const svc=readFileSync(new URL('../src/services/clinicaAuditoriaTratamentoService.js',import.meta.url),'utf8')
  const ui=readFileSync(new URL('../src/components/clinica/TratamentoAuditoriaGuia.jsx',import.meta.url),'utf8')
  assert.match(sql,/p_evento_esperado is distinct from v_ultimo.id/)
  assert.match(sql,/for update/)
  assert.match(sql,/p.tenant_id=p_tenant_id/)
  assert.match(sql,/insert into public.clinica_guia_eventos/)
  assert.doesNotMatch(sql,/update public.clinica_guias_tiss|update public.clinica_guia_eventos|delete from public.clinica_guia_eventos/i)
  assert.match(svc,/i\+=100/)
  assert.match(svc,/clinica_registrar_tratamento_auditoria/)
  assert.match(ui,/não resolve críticas, não libera a guia/)
})
