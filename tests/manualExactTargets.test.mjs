import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

const mappings = {
  'src/pages/app/Dashboard.jsx': [
    'dashboard-mes', 'dashboard-ano', 'dashboard-filtrar', 'dashboard-indicadores', 'dashboard-exportar',
  ],
  'src/pages/app/Unidades.jsx': [
    'unidades-nova', 'unidades-busca', 'unidades-form-nome', 'unidades-form-cnpj', 'unidades-form-salvar',
  ],
  'src/pages/app/Convenios.jsx': [
    'convenios-novo', 'convenios-busca', 'convenios-form-nome', 'convenios-form-registro-ans', 'convenios-form-salvar',
  ],
  'src/pages/app/Conciliacao.jsx': [
    'conciliacao-nova', 'conciliacao-busca', 'conciliacao-filtros', 'conciliacao-visualizacoes', 'conciliacao-tabela',
  ],
  'src/pages/app/NovaConciliacao.jsx': [
    'nova-conciliacao-convenio', 'nova-conciliacao-unidade', 'nova-conciliacao-lote',
    'nova-conciliacao-protocolo', 'nova-conciliacao-competencia-mes',
    'nova-conciliacao-competencia-ano', 'nova-conciliacao-valor', 'nova-conciliacao-salvar',
  ],
  'src/pages/app/CentralGlosasRecursos.jsx': [
    'glosas-recursos-filtros', 'glosas-recursos-busca', 'glosas-recursos-status', 'glosas-recursos-tabela',
  ],
  'src/pages/app/ImportarDemonstrativo.jsx': [
    'demonstrativo-arquivos', 'demonstrativo-selecionar', 'demonstrativo-processar', 'demonstrativo-resumo',
  ],
  'src/pages/app/ConferenciaFinanceira.jsx': [
    'conferencia-atualizar', 'conferencia-filas', 'conferencia-busca', 'conferencia-origem', 'conferencia-casos',
  ],
  'src/pages/app/CentralPendencias.jsx': [
    'pendencias-atualizar', 'pendencias-busca', 'pendencias-prioridade', 'pendencias-tabela',
  ],
  'src/pages/app/ConciliacaoBancaria.jsx': [
    'bancaria-atualizar', 'bancaria-importar', 'bancaria-arquivo', 'bancaria-busca', 'bancaria-confirmar',
  ],
  'src/pages/app/FechamentoMensal.jsx': [
    'fechamento-atualizar', 'fechamento-tabela',
  ],
  'src/pages/app/DashboardExecutivo.jsx': [
    'executivo-atualizar', 'executivo-indicadores', 'executivo-convenios',
  ],
  'src/pages/app/Relatorios.jsx': [
    'relatorios-filtros', 'relatorios-central', 'relatorios-preview', 'relatorios-exportar', 'relatorios-conteudo',
  ],
  'src/pages/app/RetornosTiss.jsx': [
    'retornos-atualizar', 'retornos-modo-acao', 'retornos-modo-auditoria',
    'retornos-busca', 'retornos-status', 'retornos-tabela',
  ],
  'src/pages/app/AutomacaoTiss.jsx': [
    'automacao-atualizar', 'automacao-resumo', 'automacao-integracoes',
  ],
  'src/pages/app/ConfiguracoesIntegracao.jsx': [
    'tiss-config-convenio', 'tiss-config-unidade', 'tiss-config-url-base', 'tiss-config-auth',
    'tiss-config-codigo-prestador', 'tiss-config-versao', 'tiss-config-sincronizacao',
    'tiss-config-testar', 'tiss-config-salvar',
  ],
  'src/pages/Notificacoes.jsx': [
    'notificacoes-busca', 'notificacoes-tipo', 'notificacoes-prioridade',
    'notificacoes-aplicar', 'notificacoes-lista', 'notificacoes-marcar-todas',
  ],
}

test('telas principais mantêm os alvos estáveis do tutorial', () => {
  for (const [path, ids] of Object.entries(mappings)) {
    const source = read(path)
    for (const id of ids) {
      assert.ok(source.includes(`data-manual-id="${id}"`), `${path} deve expor ${id}`)
    }
  }
})

test('ações dinâmicas de conciliação e configurações preservam seus IDs do manual', () => {
  const conciliacao = read('src/pages/app/Conciliacao.jsx')
  for (const id of [
    'conciliacao-acao-recebimento',
    'conciliacao-acao-glosas',
    'conciliacao-acao-recursos',
    'conciliacao-acao-nota',
    'conciliacao-acao-protocolo',
    'conciliacao-acao-xml',
  ]) assert.ok(conciliacao.includes(`'${id}'`), `Conciliacao deve declarar ${id}`)
  assert.match(conciliacao, /data-manual-id=\{manualId \|\| undefined\}/)

  const config = read('src/pages/app/ConfiguracoesSistema.jsx')
  assert.match(config, /data-manual-id=\{\`config-tab-\$\{item\.id\}\`\}/)
  for (const tab of ['empresa', 'usuarios', 'seguranca', 'notificacoes', 'aparencia', 'integracoes']) {
    assert.ok(config.includes(`id: '${tab}'`), `Configurações deve manter a aba ${tab}`)
  }
})

test('catálogo do manual referencia alvos explícitos dos fluxos operacionais', () => {
  const manual = read('src/data/manualUsuario.js')
  const requiredIds = [
    'dashboard-mes', 'dashboard-filtrar', 'dashboard-indicadores', 'dashboard-exportar',
    'unidades-nova', 'unidades-busca',
    'convenios-novo', 'convenios-busca',
    'conciliacao-busca', 'conciliacao-visualizacoes', 'conciliacao-tabela',
    'conciliacao-acao-recebimento', 'conciliacao-acao-nota', 'conciliacao-acao-protocolo', 'conciliacao-acao-xml',
    'nova-conciliacao-convenio', 'nova-conciliacao-lote', 'nova-conciliacao-protocolo',
    'nova-conciliacao-valor', 'nova-conciliacao-salvar',
    'glosas-recursos-busca', 'glosas-recursos-tabela',
    'demonstrativo-selecionar', 'demonstrativo-processar',
    'conferencia-filas', 'conferencia-busca', 'conferencia-origem', 'conferencia-casos',
    'pendencias-busca', 'pendencias-prioridade', 'pendencias-tabela',
    'bancaria-importar', 'bancaria-busca', 'bancaria-confirmar',
    'fechamento-tabela',
    'executivo-indicadores', 'executivo-convenios',
    'relatorios-central', 'relatorios-filtros',
    'retornos-busca', 'retornos-status', 'retornos-modo-acao', 'retornos-tabela',
    'automacao-resumo', 'automacao-integracoes',
    'tiss-config-convenio', 'tiss-config-url-base', 'tiss-config-auth',
    'tiss-config-codigo-prestador', 'tiss-config-versao', 'tiss-config-testar', 'tiss-config-salvar',
    'config-tab-empresa', 'config-tab-usuarios', 'config-tab-seguranca',
    'config-tab-notificacoes', 'config-tab-aparencia', 'config-tab-integracoes',
    'notificacoes-busca', 'notificacoes-tipo', 'notificacoes-aplicar',
    'notificacoes-lista', 'notificacoes-marcar-todas',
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
