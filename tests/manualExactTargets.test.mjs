import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

const mappings = {
  'src/pages/app/Dashboard.jsx': [
    'dashboard-mes',
    'dashboard-ano',
    'dashboard-filtrar',
    'dashboard-indicadores',
    'dashboard-exportar',
  ],
  'src/pages/app/Conciliacao.jsx': [
    'conciliacao-nova',
    'conciliacao-busca',
    'conciliacao-filtros',
    'conciliacao-visualizacoes',
    'conciliacao-tabela',
  ],
  'src/pages/app/NovaConciliacao.jsx': [
    'nova-conciliacao-convenio',
    'nova-conciliacao-unidade',
    'nova-conciliacao-lote',
    'nova-conciliacao-protocolo',
    'nova-conciliacao-competencia-mes',
    'nova-conciliacao-competencia-ano',
    'nova-conciliacao-valor',
    'nova-conciliacao-salvar',
  ],
  'src/pages/app/CentralGlosasRecursos.jsx': [
    'glosas-recursos-filtros',
    'glosas-recursos-busca',
    'glosas-recursos-status',
    'glosas-recursos-tabela',
  ],
  'src/pages/app/Relatorios.jsx': [
    'relatorios-filtros',
    'relatorios-central',
    'relatorios-preview',
    'relatorios-exportar',
    'relatorios-conteudo',
  ],
  'src/pages/app/ConfiguracoesIntegracao.jsx': [
    'tiss-config-convenio',
    'tiss-config-unidade',
    'tiss-config-url-base',
    'tiss-config-auth',
    'tiss-config-codigo-prestador',
    'tiss-config-versao',
    'tiss-config-sincronizacao',
    'tiss-config-testar',
    'tiss-config-salvar',
  ],
}

test('telas principais mantêm os alvos estáveis do tutorial', () => {
  for (const [path, ids] of Object.entries(mappings)) {
    const source = read(path)
    for (const id of ids) {
      assert.match(source, new RegExp(`data-manual-id=["'{\\`][^\\n]*${id.replace(/[.*+?^$\\{\\}()|[\\]\\\\]/g, '\\\\$&')}`), `${path} deve expor ${id}`)
    }
  }
})

test('catálogo do manual referencia alvos explícitos dos fluxos principais', () => {
  const manual = read('src/data/manualUsuario.js')
  const requiredIds = [
    'dashboard-mes',
    'dashboard-filtrar',
    'dashboard-indicadores',
    'dashboard-exportar',
    'conciliacao-busca',
    'conciliacao-visualizacoes',
    'conciliacao-tabela',
    'nova-conciliacao-convenio',
    'nova-conciliacao-lote',
    'nova-conciliacao-protocolo',
    'nova-conciliacao-valor',
    'nova-conciliacao-salvar',
    'glosas-recursos-busca',
    'glosas-recursos-tabela',
    'relatorios-central',
    'relatorios-filtros',
    'tiss-config-convenio',
    'tiss-config-url-base',
    'tiss-config-auth',
    'tiss-config-codigo-prestador',
    'tiss-config-versao',
    'tiss-config-testar',
    'tiss-config-salvar',
  ]

  for (const id of requiredIds) assert.match(manual, new RegExp(`['"]${id}['"]`))
})

test('tutorial prioriza alvo explícito e não chuta outro elemento quando ele falta', () => {
  const source = read('src/components/manual/ManualVideoTutorial.jsx')
  assert.match(source, /alvo\.manualId/)
  assert.match(source, /fallbackTexto/)
  assert.match(source, /selectors\.length > 0 && alvo\.fallbackTexto !== true/)
  assert.match(source, /alvo\.apontar === false/)
  assert.match(source, /cursorAnchor/)
  assert.match(source, /encontrarScrollParent/)
})
