import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { mapaDuplicidadesCatalogo, prepararVinculoCatalogo, registrarVinculoCatalogo, valorVinculoCatalogo, calcularPrecoCatalogo, permiteVinculoValorDireto, ajustePercentualNegociado, prepararImportacaoPrecosCatalogo, dataCivilPrecificacaoClinica, dataHoraInputLocalClinica } from '../src/utils/clinicaVinculoCatalogo.js'

const novalgina = { id: 'catalogo-1', nome: 'Novalgina', tipo_item: 'medicamento', tabela_tuss: '20', codigo_tuss: '90196031', codigo_interno: '90196031', unidade_cobranca: 'AMP', ativo: true, valor_venda: '1.0000', valor_referencia: '1.6000' }
const vazios = () => mapaDuplicidadesCatalogo([], [])
test('medicamento reaproveita o código, categoria e unidade do catálogo', () => {
  assert.deepEqual(prepararVinculoCatalogo(novalgina, vazios()), { origem: '90196031', codigo: '90196031', tabela: 20, categoria: 'medicamento', unidade: '001' })
})
test('bloqueia item inativo, tipo incompatível e ausência de código', () => {
  for (const item of [{ ...novalgina, ativo: false }, { ...novalgina, bloqueado_cobranca: true }, { ...novalgina, tipo_item: 'material' }, { ...novalgina, codigo_tuss: '' }]) assert.ok(prepararVinculoCatalogo(item, vazios()).erro)
})
test('vinculação de despesas exige unidade TUSS inequívoca, procedimentos preservam unidade interna', () => {
  assert.ok(prepararVinculoCatalogo({...novalgina, unidade_cobranca:'DIA'}, vazios()).erro)
  assert.ok(prepararVinculoCatalogo({...novalgina, unidade_cobranca:'M'}, vazios()).erro)
  assert.equal(prepararVinculoCatalogo({...novalgina, unidade_cobranca:'FR'}, vazios()).unidade,'013')
  assert.equal(prepararVinculoCatalogo({...novalgina, tipo_item:'procedimento', tabela_tuss:'22', unidade_cobranca:'sessao'}, vazios()).unidade,'SESSAO')
})
test('detecta vínculo, código de origem e TUSS repetidos inclusive em itens antigos', () => {
  for (const m of [
    mapaDuplicidadesCatalogo([{ catalogo_item_id: novalgina.id }], []),
    mapaDuplicidadesCatalogo([{ codigo_origem: novalgina.codigo_interno }], []),
    mapaDuplicidadesCatalogo([], [{ tabela_tuss: 20, codigo_tuss: novalgina.codigo_tuss }]),
  ]) assert.equal(prepararVinculoCatalogo(novalgina, m).duplicado, true)
  const m = vazios()
  registrarVinculoCatalogo(m, novalgina, prepararVinculoCatalogo(novalgina, m))
  assert.equal(prepararVinculoCatalogo({ ...novalgina, id: 'outra', codigo_interno: 'outro' }, m).duplicado, true)
})
test('preços exigem valor positivo, até quatro casas; ajuste é explícito', () => {
  assert.equal(valorVinculoCatalogo('1,2345'), 1.2345)
  for (const v of ['', '0', '-1', '1.12345', 'Infinity', '1e5', 'abc']) assert.equal(valorVinculoCatalogo(v), null)
  assert.equal(calcularPrecoCatalogo(novalgina, 'venda', 20), 1.2)
  assert.equal(calcularPrecoCatalogo(novalgina, 'referencia', -10), 1.44)
  assert.equal(calcularPrecoCatalogo({ ...novalgina, valor_referencia: null }, 'referencia'), null)
  assert.equal(calcularPrecoCatalogo(novalgina, 'fixo', 0, '3.50'), 3.5)
  assert.equal(calcularPrecoCatalogo(novalgina, 'venda', -100), null)
  assert.equal(permiteVinculoValorDireto({ metodo_calculo: 'cbhpm' }), false)
  assert.equal(permiteVinculoValorDireto({ metodo_calculo: 'referencial' }), true)
})

async function carregarServico(mock) {
  const src = await readFile(new URL('../src/services/clinicaContratosService.js', import.meta.url), 'utf8')
  const id = '__mockVinculoCatalogo_' + Math.random().toString(36).slice(2)
  globalThis[id] = mock
  try {
    const substituido = src.replace("import { supabase } from '../lib/supabase/client'", 'const supabase = globalThis[' + JSON.stringify(id) + ']')
      .replace("'../utils/clinicaVinculoCatalogo'", JSON.stringify(new URL('../src/utils/clinicaVinculoCatalogo.js', import.meta.url).href))
    return await import('data:text/javascript;base64,' + Buffer.from(substituido).toString('base64'))
  } finally { delete globalThis[id] }
}
function banco({ catalogo = [novalgina], itens = [], deparas = [], falharDepara = false, extras = {} } = {}) {
  const state = { clinica_itens_catalogo: catalogo.map(i => ({ tenant_id: 't', ...i })), clinica_tabelas_precificacao: [{ id: 'tab', tenant_id: 't', metodo_calculo: 'valor_direto', vigencia_inicio: '2026-01-01', vigencia_fim: null }], clinica_tabela_itens_precificacao: [...itens], clinica_tabela_depara_tuss: [...deparas], ...extras }
  let sequencia = 0
  return { state, from(table) {
    let op = 'select', payload = null, start = 0, end = Infinity, single = false
    const filters = []
    const campo = (r,k) => k.split('.').reduce((v,key) => v?.[key],r)
    const q = {
      select() { return q }, eq(k, v) { filters.push(r => campo(r,k) === v); return q },
      lte(k,v) { filters.push(r => campo(r,k) <= v); return q },
      or(expr) { const dia=expr.split('gte.')[1]; filters.push(r=>!r.vigencia_fim || r.vigencia_fim>=dia); return q },
      ilike(k,v) { const term=v.replaceAll('%','').toLowerCase(); filters.push(r=>String(campo(r,k)||'').toLowerCase().includes(term)); return q },
      limit(n) { end=n-1; return q },
      order() { return q }, range(a, b) { start = a; end = b; return q },
      single() { single = true; return q }, maybeSingle() { single = true; return q }, in(k, values) { filters.push(r => values.includes(r[k])); return q },
      insert(rows) { op = 'insert'; payload = rows; return q },
      delete() { op = 'delete'; return q },
      then(resolve, reject) {
        let rows = state[table].filter(r => filters.every(f => f(r)))
        if (op === 'insert') {
          if (table === 'clinica_tabela_depara_tuss' && falharDepara) return Promise.resolve({ data: null, error: { message: 'falha teste' } }).then(resolve, reject)
          rows = (Array.isArray(payload) ? payload : [payload]).map(p => ({ id: 'id-' + (++sequencia), ...p }))
          state[table].push(...rows)
        } else if (op === 'delete') state[table] = state[table].filter(r => !rows.includes(r))
        else rows = rows.slice(start, end + 1)
        return Promise.resolve({ data: single ? rows[0] : rows, error: null }).then(resolve, reject)
      },
    }
    return q
  } }
}
const params = { tenantId: 't', tabelaId: 'tab', selecionados: [{ id: novalgina.id, preco: '1.25' }], vigenciaInicio: '2026-12-19', vigenciaFim: null }

test('serviço grava catálogo e de-para juntos, não altera catálogo e não repete vínculo', async () => {
  const db = banco()
  const svc = await carregarServico(db)
  const resultado = await svc.vincularItensCatalogoTabelaClinica(params)
  assert.deepEqual(resultado.concluidos, [novalgina.id])
  assert.equal(db.state.clinica_tabela_itens_precificacao[0].catalogo_item_id, novalgina.id)
  assert.equal(db.state.clinica_tabela_itens_precificacao[0].valor_base, 1.25)
  assert.equal(db.state.clinica_tabela_itens_precificacao[0].unidade_cobranca, '001')
  assert.equal(db.state.clinica_itens_catalogo[0].unidade_cobranca, 'AMP')
  assert.equal(db.state.clinica_tabela_depara_tuss[0].tabela_tuss, 20)
  assert.equal(db.state.clinica_tabela_depara_tuss[0].codigo_tuss, novalgina.codigo_tuss)
  assert.equal(db.state.clinica_itens_catalogo[0].valor_venda, novalgina.valor_venda)
  const repetido = await svc.vincularItensCatalogoTabelaClinica(params)
  assert.equal(repetido.falhas.length, 1)
  assert.equal(db.state.clinica_tabela_itens_precificacao.length, 1)
})
test('item comercial manual grava código TUSS e recusa unidade interna para MAT/MED', async () => {
  const db = banco()
  const svc = await carregarServico(db)
  const item = {codigoOrigem:'MED',descricao:'Medicamento de exemplo',categoria:'medicamento',tussTabela:'20',tussCodigo:'90196031',vigenciaInicio:'2026-12-19',valorBase:'2',unidadeCobranca:'AMP'}
  await assert.rejects(svc.salvarItemTabelaPrecificacaoClinica({tenantId:'t',tabelaId:'tab',item:{...item,unidadeCobranca:'DIA'}}),/unidade de cobrança TUSS 60/)
  assert.equal(db.state.clinica_tabela_itens_precificacao.length,0)
  await svc.salvarItemTabelaPrecificacaoClinica({tenantId:'t',tabelaId:'tab',item})
  assert.equal(db.state.clinica_tabela_itens_precificacao[0].unidade_cobranca,'001')
})
test('falha ao inserir de-para reverte apenas novos itens e reporta erro', async () => {
  const antigo = { id: 'antigo', tenant_id: 't', tabela_id: 'tab', codigo_origem: 'A' }
  const db = banco({ itens: [antigo], falharDepara: true })
  const svc = await carregarServico(db)
  const resultado = await svc.vincularItensCatalogoTabelaClinica(params)
  assert.equal(resultado.concluidos.length, 0)
  assert.equal(resultado.falhas.length, 1)
  assert.deepEqual(db.state.clinica_tabela_itens_precificacao, [antigo])
})
test('catálogo paginado além de 500 linhas e de-para existente impedem duplicidade', async () => {
  const catalogo = Array.from({ length: 501 }, (_, i) => ({ ...novalgina, id: 'c' + i, codigo_interno: String(i), codigo_tuss: String(i) }))
  const db = banco({ catalogo, deparas: [{ id: 'd', tenant_id: 't', tabela_id: 'tab', tabela_tuss: '20', codigo_tuss: '500' }] })
  const svc = await carregarServico(db)
  const resultado = await svc.listarCatalogoParaTabelaClinica({ tenantId: 't', tabelaId: 'tab' })
  assert.equal(resultado.catalogo.length, 501)
  assert.equal(prepararVinculoCatalogo(catalogo[500], resultado.existentes).duplicado, true)
})
test('vigência e preço inválidos não gravam itens', async () => {
  const db = banco()
  const svc = await carregarServico(db)
  await assert.rejects(svc.vincularItensCatalogoTabelaClinica({ ...params, vigenciaInicio: '2025-01-01' }), /vigência/i)
  const resultado = await svc.vincularItensCatalogoTabelaClinica({ ...params, selecionados: [{ id: novalgina.id, preco: '0' }] })
  assert.equal(resultado.falhas.length, 1)
  assert.equal(db.state.clinica_tabela_itens_precificacao.length, 0)
})


test('percentual de referência é convertido em ajuste uma única vez', () => {
  assert.equal(ajustePercentualNegociado('80', 'percentual_base'), -20)
  assert.equal(ajustePercentualNegociado('120', 'percentual_base'), 20)
  assert.equal(ajustePercentualNegociado('100', 'percentual_base'), 0)
  assert.equal(ajustePercentualNegociado('-20', 'ajuste'), -20)
  assert.equal(ajustePercentualNegociado('0', 'percentual_base'), null)
})
test('importação reconhece código de SIMPRO/Brasíndice e valores, sem aceitar ambiguidades', () => {
  const item = { ...novalgina, codigo_simpro: 'S-1', codigo_brasindice: 'B-1' }
  const tabela = { tipo: 'SIMPRO' }
  const r = prepararImportacaoPrecosCatalogo([{ codigo_simpro: 'S-1', valor_base: 'R$ 1.234,56' }, { codigo_tuss: '999', valor_base: '3,00' }], [item], vazios(), tabela)
  assert.equal(r.precos[item.id], '1234.56')
  assert.equal(r.falhas.length, 1)
  assert.equal(prepararVinculoCatalogo(item, vazios(), tabela).origem, 'S-1')
  assert.equal(prepararVinculoCatalogo(item, vazios(), {tipo:'BRASINDICE'}).origem, 'B-1')
  const duplicado = prepararImportacaoPrecosCatalogo([{ codigo_simpro:'S-1', valor_base:'10' }, { codigo_simpro:'S-1', valor_base:'20' }], [item], vazios(), tabela)
  assert.deepEqual(duplicado.precos, {})
  assert.equal(duplicado.falhas.length, 1)
})
test('busca comercial usa edição da execução, prioriza a tabela própria e exclui edição futura', async () => {
  const comum = { tenant_id:'t', status:'ativo', vigencia_fim:null }
  const db = banco({ extras: {
    clinica_contratos_precificacao: [{...comum,id:'contrato',convenio_id:'conv',unidade_id:null,vigencia_inicio:'2026-01-01',created_at:'2026-01-01'}],
    clinica_contrato_tabelas_precificacao: [
      {...comum,id:'v1',contrato_id:'contrato',tabela_id:'antiga',prioridade:100,escopo_categoria:'todos',vigencia_inicio:'2026-01-01'},
      {...comum,id:'v2',contrato_id:'contrato',tabela_id:'nova',prioridade:100,escopo_categoria:'todos',vigencia_inicio:'2026-12-01'},
      {...comum,id:'v3',contrato_id:'contrato',tabela_id:'propria',prioridade:10,escopo_categoria:'medicamento',vigencia_inicio:'2026-12-15'},
    ],
    clinica_tabelas_precificacao: [
      {...comum,id:'antiga',nome:'SIMPRO novembro',vigencia_inicio:'2026-01-01',vigencia_fim:'2026-11-30'},
      {...comum,id:'nova',nome:'SIMPRO dezembro',vigencia_inicio:'2026-12-01'},
      {...comum,id:'propria',nome:'MAT/MED própria',vigencia_inicio:'2026-12-15'},
    ],
    clinica_tabela_depara_tuss: ['antiga','nova','propria'].map((id,i)=>({ ...comum, id:'d'+i, tabela_id:id, tabela_tuss:20,codigo_tuss:novalgina.codigo_tuss, ativo:true, vigencia_inicio:['2026-01-01','2026-12-01','2026-12-15'][i],item:{descricao:novalgina.nome,categoria:'medicamento',ativo:true} })),
  } })
  const svc = await carregarServico(db)
  const args = { tenantId:'t',convenioId:'conv',tabelaTuss:20,busca:'Novalgina' }
  assert.equal((await svc.buscarItensComerciaisPorDataClinica({...args,dataExecucao:'2026-11-20'}))[0].tabela_nome,'SIMPRO novembro')
  assert.equal((await svc.buscarItensComerciaisPorDataClinica({...args,dataExecucao:'2026-12-05'}))[0].tabela_nome,'SIMPRO dezembro')
  assert.equal((await svc.buscarItensComerciaisPorDataClinica({...args,dataExecucao:'2026-12-19'}))[0].tabela_nome,'MAT/MED própria')
})
test('salva a negociação sobre a base e impede sobreposição no escopo da mesma tabela', async () => {
  const db=banco({extras:{clinica_contrato_tabelas_precificacao:[]}})
  const svc=await carregarServico(db)
  const args={tenantId:'t',contratoId:'contrato',vinculo:{tabelaId:'tab',escopoCategoria:'medicamento',prioridade:'100',ajustePercentual:'80',modoPercentual:'percentual_base',vigenciaInicio:'2026-12-01'}}
  const row=await svc.vincularTabelaContratoClinica(args)
  assert.equal(row.ajuste_percentual,-20)
  await assert.rejects(svc.vincularTabelaContratoClinica(args),/Já existe vínculo/)
})

test('vigência civil em São Paulo não antecipa a data após 21h e respeita a virada real', () => {
  assert.equal(dataCivilPrecificacaoClinica(new Date('2026-12-20T01:30:00Z')), '2026-12-19')
  assert.equal(dataCivilPrecificacaoClinica(new Date('2026-12-20T02:59:59Z')), '2026-12-19')
  assert.equal(dataCivilPrecificacaoClinica(new Date('2026-12-20T03:00:00Z')), '2026-12-20')
  assert.equal(dataCivilPrecificacaoClinica(new Date('2027-01-01T01:00:00Z')), '2026-12-31')
})
test('horário do simulador é datetime-local, não UTC sem fuso', () => {
  const data = new Date('2026-12-20T01:30:00Z')
  const p = n => String(n).padStart(2, '0')
  const esperado = `${data.getFullYear()}-${p(data.getMonth()+1)}-${p(data.getDate())}T${p(data.getHours())}:${p(data.getMinutes())}`
  assert.equal(dataHoraInputLocalClinica(data), esperado)
})
