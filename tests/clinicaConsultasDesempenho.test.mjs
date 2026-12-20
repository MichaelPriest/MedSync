import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import {
  listarPorIdClinica, criarCacheConsultaClinica, mapearComLimiteClinica, janelaDashboardClinica, diaClinica,
} from '../src/lib/clinica/consultasClinica.js'

const ids = size => Array.from({ length: size }, (_, i) => String(i + 1).padStart(6, '0'))
const rows = size => ids(size).map(id => ({ id }))
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

// Supabase simulado com teto menor que o solicitado, inclusive para tabelas filhas.
function cliente(tabelas, { teto = 113, falharTabela = null, falharApos = 0 } = {}) {
  const chamadas = []
  return {
    chamadas,
    from(table) {
      let filtro = () => true
      let limite = Infinity
      let cursor = null
      let ordem = false
      const add = fn => { const anterior = filtro; filtro = row => anterior(row) && fn(row); return q }
      const q = {
        select: () => q,
        eq: (k, v) => add(row => row[k] === v),
        not: (k, op, v) => { assert.equal(op, 'is'); return add(row => row[k] !== v) },
        in: (k, vs) => { const set = new Set(vs); return add(row => set.has(row[k])) },
        order: (k, opts) => { assert.equal(k, 'id'); assert.equal(opts.ascending, true); ordem = true; return q },
        limit: n => { limite = n; return q },
        gt: (k, v) => { assert.equal(k, 'id'); cursor = v; return add(row => row[k] > v) },
        then(resolve, reject) {
          chamadas.push({ table, cursor })
          const total = chamadas.filter(x => x.table === table).length
          if (table === falharTabela && total > falharApos) return Promise.resolve({ data: null, error: new Error('statement timeout') }).then(resolve, reject)
          assert.ok(ordem)
          const data = (tabelas[table] || []).filter(filtro).sort((a, b) => a.id.localeCompare(b.id)).slice(0, Math.min(limite, teto))
          return Promise.resolve({ data, error: null }).then(resolve, reject)
        },
      }
      return q
    },
  }
}

test('paginação por ID recupera mais de 5000 linhas com teto inferior ao tamanho da página', async () => {
  const base = rows(5201)
  const db = cliente({ guias: base })
  const result = await listarPorIdClinica(() => db.from('guias').select('id'))
  assert.deepEqual(result, base)
  assert.equal(new Set(result.map(r => r.id)).size, 5201)
  assert.ok(db.chamadas.length > 10)
})

test('falha em página intermediária impede resultado parcial', async () => {
  const db = cliente({ guias: rows(350) }, { falharTabela: 'guias', falharApos: 1 })
  await assert.rejects(listarPorIdClinica(() => db.from('guias')), /statement timeout/)
})

test('cache reutiliza consulta em andamento e resultado, renova após TTL e separa escopos', async () => {
  let now = 100, chamadas = 0
  const cache = criarCacheConsultaClinica({ ttl: 60, agora: () => now })
  const consulta = async () => ++chamadas
  const a = cache.carregar('org1:u1', consulta)
  assert.strictEqual(a, cache.carregar('org1:u1', consulta))
  assert.equal(await a, 1)
  assert.equal(await cache.carregar('org1:u1', consulta), 1)
  now += 61
  assert.equal(await cache.carregar('org1:u1', consulta), 2)
  assert.equal(await cache.carregar('org1:u2', consulta), 3)
  assert.equal(await cache.carregar('org2:u1', consulta), 4)
  cache.limpar()
  assert.equal(await cache.carregar('org2:u1', consulta), 5)
})

test('erro não permanece no cache e respostas antigas não substituem outro escopo', async () => {
  const cache = criarCacheConsultaClinica()
  let resolver
  const antiga = cache.carregar('A', () => new Promise(r => { resolver = r }))
  await Promise.resolve()
  assert.equal(await cache.carregar('B', () => 'B'), 'B')
  resolver('A')
  assert.equal(await antiga, 'A')
  assert.equal(await cache.carregar('B', () => 'incorreto'), 'B')
  await assert.rejects(cache.carregar('C', () => { throw new Error('falha') }), /falha/)
  assert.equal(await cache.carregar('C', () => 'recuperado'), 'recuperado')
})

test('baixa limita concorrência a três grupos e preserva ordem', async () => {
  let ativos = 0, max = 0
  const result = await mapearComLimiteClinica(ids(18), 3, async id => {
    ativos++
    max = Math.max(max, ativos)
    await sleep(Number(id) % 3)
    ativos--
    return id
  })
  assert.equal(max, 3)
  assert.deepEqual(result, ids(18))
})

test('baixa não inicia novas consultas depois de invalidação da seleção', async () => {
  let ativo = true
  let chamadas = 0
  await mapearComLimiteClinica(ids(20), 3, async () => {
    chamadas++
    await sleep(1)
    ativo = false
  }, () => ativo)
  assert.equal(chamadas, 3)
})

test('janela de sete dias usa calendário de São Paulo e inclui a virada de ano', () => {
  const now = new Date('2027-01-01T02:30:00Z')
  const janela = janelaDashboardClinica(now)
  assert.equal(diaClinica(now), '2026-12-31')
  assert.equal(janela.inicio, '2026-12-25T03:00:00.000Z')
  assert.equal(janela.fim, '2027-01-01T03:00:00.000Z')
  assert.equal(janela.dias.length, 7)
  assert.equal(janela.dias.at(-1), '2026-12-31')
})

test('ciclo financeiro integral retorna recursos e glosas de toda a conciliação selecionada, sem duplicar lotes', async () => {
  const tenant_id = 'org1'
  const db = cliente({
    clinica_guias_tiss: [
      ...ids(5101).map(id => ({ id, tenant_id, guia_conciliacao_id: id, created_at: '2026-12-01', unidade_id: 'historica' })),
      { id: '999998', tenant_id: 'org2', guia_conciliacao_id: '999998' },
    ],
    guias_tiss: ids(5101).map(id => ({ id, tenant_id, conciliacao_id: id === '005101' ? 'lote2' : 'lote1' })),
    conciliacoes: [{ id: 'lote1', tenant_id, unidade_id: 'u1' }, { id: 'lote2', tenant_id, unidade_id: 'u2' }],
    glosas: ids(1201).map(id => ({ id, tenant_id, conciliacao_id: 'lote1', valor_glosa: 1 })).concat({ id: '999999', tenant_id, conciliacao_id: 'lote2' }),
    recursos: ids(1251).map(id => ({ id, tenant_id, conciliacao_id: 'lote1', valor_solicitado: 1 })),
  })
  // O teste carrega o próprio serviço com um cliente sem rede ou credencial.
  globalThis.__medsyncClienteTeste = db
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === '../lib/supabase/client' && context.parentURL?.endsWith('/clinicaCicloFinanceiroService.js')) {
        return { url: 'data:text/javascript,export const supabase = globalThis.__medsyncClienteTeste;', shortCircuit: true }
      }
      return nextResolve(specifier, context)
    },
  })
  try {
    const { carregarCicloFinanceiroClinica } = await import('../src/services/clinicaCicloFinanceiroService.js')
    const resultado = await carregarCicloFinanceiroClinica({ tenantId: tenant_id, unidadeId: 'u1' })
    assert.equal(resultado.guiasClinica.length, 5100)
    assert.equal(resultado.guiasConciliacao.length, 5100)
    assert.equal(resultado.conciliacoes.length, 1)
    assert.equal(resultado.glosas.length, 1201)
    assert.equal(resultado.recursos.length, 1251)
    assert.equal(resultado.conciliacoes[0].recursos.length, 1251)
    const outra = await carregarCicloFinanceiroClinica({ tenantId: tenant_id, unidadeId: 'u2' })
    assert.equal(outra.guiasClinica.length, 1)
    assert.equal(outra.glosas.length, 1)
    assert.equal(outra.recursos.length, 0)
  } finally {
    hooks.deregister()
    delete globalThis.__medsyncClienteTeste
  }
})

test('telas não exibem saldo zero em erro nem resultados de outro escopo', () => {
  for (const nome of ['FinanceiroClinica', 'GlosasRecursosClinica']) {
    const source = readFileSync(new URL('../src/pages/app/clinica/' + nome + '.jsx', import.meta.url), 'utf8')
    assert.match(source, /loading \|\| loadedScope !== scope/)
    assert.match(source, /if \(loadError\)/)
    assert.match(source, /request !== requestRef.current/)
    assert.match(source, /unidadeId: unidadeAtual\?\.id/)
  }
})

test('dashboard separa a prévia de cinco guias dos totais e restringe a série a sete dias', () => {
  const service = readFileSync(new URL('../src/services/clinicaTissRuntimeService.js', import.meta.url), 'utf8')
  const dashboard = readFileSync(new URL('../src/pages/app/clinica/DashboardClinica.jsx', import.meta.url), 'utf8')
  assert.match(service, /listarDadosDashboardClinica/)
  assert.match(service, /gte\('created_at', janela.inicio\)\.lt\('created_at', janela.fim\)/)
  assert.match(service, /listarPorIdClinica\(\(\) => unidade\(supabase.from\('clinica_guias_tiss'\).select\('id,valor_total'\)/)
  assert.match(dashboard, /resumo\?\.guiasPendentes \|\| 0\) \+ \(resumo\?\.guiasProntas \|\| 0/)
})
