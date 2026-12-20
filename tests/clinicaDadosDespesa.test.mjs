import test from 'node:test'
import assert from 'node:assert/strict'
import { buscarDadosDespesaClinica, codigoUnidadeTiss60, exigeUnidadeTiss60, normalizarUnidadeClinica, opcoesUnidadeClinica, rotuloUnidadeClinica, dadosDespesaVazios, localizarCatalogoDespesa, montarDadosDespesa } from '../src/utils/clinicaDadosDespesa.js'

const contexto = { tenantId: 'tenant', unidadeId: 'unidade', itemPrecoId: 'preco', categoria: 'medicamento', codigoTuss: '90196031', tabelaTuss: '20', data: '2026-12-19' }
const catalogo = { id: 'cat', tenant_id: 'tenant', unidade_id: 'unidade', tipo_item: 'medicamento', codigo_tuss: '90196031', tabela_tuss: '20', ativo: true, bloqueado_cobranca: false, unidade_cobranca: 'AMP', unidade_medida: 'ML', registro_anvisa: 'REG-TESTE', modelo_referencia: 'REF-TESTE', metadata: { autorizacao_funcionamento: 'AFE-TESTE' } }
const comercial = { id: 'preco', tenant_id: 'tenant', catalogo_item_id: 'cat', unidade_cobranca: 'AMP' }

test('TUSS 60 converte as unidades cadastradas sem adivinhar valores', () => {
  for (const [origem, esperado] of [['AMP','001'],['ampola','001'],['CX','005'],['CP','008'],['FR','013'],['MG','022'],['ML','023'],['UN','036'],['UI','037'],['KIT','040'],['PAR','048'],['001','001'],['23','023'],['Cápsula','006']]) assert.equal(codigoUnidadeTiss60(origem), esperado)
  for (const origem of ['','H','DIA','SESSAO','EXAME','999','Metro','M','XPTO']) assert.equal(codigoUnidadeTiss60(origem), '')
})

test('lista oficial com 61 códigos e siglas distingue unidade interna de unidade TISS', () => {
  const lista = opcoesUnidadeClinica()
  assert.equal(lista.length,61)
  assert.equal(new Set(lista.map(([codigo])=>codigo)).size,61)
  for (const [codigo] of lista) assert.equal(codigoUnidadeTiss60(codigo),codigo)
  for (const [sigla,codigo] of [['BG','003'],['BUI','002'],['COM','008'],['FA','014'],['GTS','017'],['PC','043'],['PÇ','044'],['MÇ','041'],['MG/M²','057'],['UI/ML','060']]) assert.equal(codigoUnidadeTiss60(sigla),codigo)
  assert.match(rotuloUnidadeClinica('AMP'),/001.*AMP.*Ampola/)
  assert.equal(normalizarUnidadeClinica('AMP'), '001')
  assert.equal(normalizarUnidadeClinica('procedimento'), 'PROCEDIMENTO')
  assert.equal(normalizarUnidadeClinica('DIA',true), '')
  assert.ok(opcoesUnidadeClinica({exigirTiss:false}).some(([v])=>v==='DIA'))
  assert.ok(!opcoesUnidadeClinica({exigirTiss:true}).some(([v])=>v==='DIA'))
  assert.equal(exigeUnidadeTiss60('medicamento','00'),true)
  assert.equal(exigeUnidadeTiss60('outro','18'),true)
  assert.equal(exigeUnidadeTiss60('sadt','22'),false)
})
test('Novalgina usa ampola e copia a identificação sem alterar dados', () => {
  assert.deepEqual(montarDadosDespesa(comercial, catalogo, 'medicamento').dados, {
    unidadeMedida: '001', registroAnvisa: 'REG-TESTE', referenciaFabricante: 'REF-TESTE', autorizacaoFuncionamento: 'AFE-TESTE',
  })
  const ausente = montarDadosDespesa(comercial, {...catalogo, registro_anvisa:null, modelo_referencia:null, metadata:{}}, 'medicamento')
  assert.deepEqual(ausente.dados, {...dadosDespesaVazios(), unidadeMedida:'001'})
  assert.match(ausente.aviso, /não cadastrada/)
})

test('unidade da tabela de cobrança prevalece e não infere a concentração', () => {
  assert.equal(montarDadosDespesa({...comercial, unidade_cobranca:'CX'}, catalogo, 'medicamento').dados.unidadeMedida, '005')
  assert.equal(montarDadosDespesa({...comercial, unidade_cobranca:''}, catalogo, 'medicamento').dados.unidadeMedida, '001')
  assert.equal(montarDadosDespesa({...comercial, unidade_cobranca:'INDEFINIDA'}, catalogo, 'medicamento').dados.unidadeMedida, '')
  assert.equal(montarDadosDespesa(comercial, catalogo, 'taxa_aluguel').dados.registroAnvisa, '')
})

test('vínculo explícito prevalece; duplicidade, outro tipo, unidade ou vigência impedem inferência', () => {
  const outro = {...catalogo, id:'outro'}
  assert.equal(localizarCatalogoDespesa([catalogo,outro],contexto,'cat').id, 'cat')
  assert.equal(localizarCatalogoDespesa([catalogo,outro],contexto), null)
  assert.equal(localizarCatalogoDespesa([catalogo,{...outro, unidade_id:null}],contexto).id, 'cat')
  for (const invalido of [{...catalogo, unidade_id:'outra'}, {...catalogo, vigencia_inicio:'2026-12-20'}, {...catalogo, vigencia_fim:'2026-12-18'}, {...catalogo, ativo:false}, {...catalogo, bloqueado_cobranca:true}, {...catalogo, tipo_item:'opme'}, {...catalogo, codigo_tuss:'90196030'}]) assert.equal(localizarCatalogoDespesa([invalido,outro],contexto,'cat'), null)
})

function mock(itens, precos) {
  const chamadas = []
  return { chamadas, from(tabela) {
    let rows = tabela === 'clinica_itens_catalogo' ? [...itens] : [...precos]
    const query = {
      select() { return query },
      eq(key,value) { chamadas.push([tabela,key,value]); rows=rows.filter(r=>r[key]===value); return query },
      or() { return query },
      order() { return query },
      range(inicio,fim) {return Promise.resolve({data:rows.slice(inicio,fim+1),error:null})},
      maybeSingle() { return Promise.resolve({data:rows[0]||null,error:null}) },
    }
    return query
  }}
}
test('consulta do item efetivamente precificado é isolada por tenant e ID', async () => {
  const db = mock([catalogo,{...catalogo,id:'outra',tenant_id:'outra'}], [comercial])
  const result=await buscarDadosDespesaClinica(db,contexto)
  assert.equal(result.dados.unidadeMedida,'001')
  assert.equal(result.dados.registroAnvisa,'REG-TESTE')
  assert.ok(db.chamadas.some(([t,k,v])=>t==='clinica_tabela_itens_precificacao'&&k==='id'&&v==='preco'))
  assert.ok(db.chamadas.some(([t,k,v])=>t==='clinica_itens_catalogo'&&k==='id'&&v==='cat'))
  for(const tabela of ['clinica_tabela_itens_precificacao','clinica_itens_catalogo']) assert.ok(db.chamadas.some(([t,k,v])=>t===tabela&&k==='tenant_id'&&v==='tenant'))
})
test('tabela própria sem vínculo usa apenas cadastro inequívoco e preserva a unidade comercial', async () => {
  const preco={...comercial,catalogo_item_id:null,unidade_cobranca:'CX'}
  const retorno=await buscarDadosDespesaClinica(mock([catalogo],[preco]),contexto)
  assert.equal(retorno.dados.unidadeMedida,'005')
  assert.equal(retorno.dados.registroAnvisa,'REG-TESTE')
  const ambigua=await buscarDadosDespesaClinica(mock([catalogo,{...catalogo,id:'outro'}],[preco]),contexto)
  assert.equal(ambigua.dados.unidadeMedida,'005')
  assert.equal(ambigua.dados.registroAnvisa,'')
  assert.match(ambigua.aviso,/não localizado/)
})
