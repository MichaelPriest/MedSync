import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../src/pages/app/Conciliacao.jsx', import.meta.url), 'utf8')
const icons = readFileSync(new URL('../src/components/ui/MedSyncIcon.jsx', import.meta.url), 'utf8')

test('ações por conciliação possuem o novo padrão visual, acessibilidade e rotas preservadas', () => {
  const actions = [
    ['Detalhes', 'detalhes', '/conciliacao/detalhes/'],
    ['Consultar recebimento', 'recebimento', '/conciliacao/recebimento/'],
    ['Glosas', 'glosas', '/conciliacao/glosas/'],
    ['Recursos', 'recursos', '/conciliacao/recursos/'],
    ['Pagamento de recurso', 'pagamento_recurso', '/conciliacao/recebimento-recurso/'],
    ['nota fiscal', 'nota_fiscal', '/conciliacao/upload-nota-fiscal/'],
    ['protocolo', 'protocolo', '/conciliacao/upload-protocolo/'],
    ['XML', 'xml', '/conciliacao/upload-xml/'],
    ['Conciliações associadas', 'conciliacoes_associadas', '/conciliacao/listar/'],
    ['Resumo estatístico', 'resumo_estatistico', '/conciliacao/resumo/'],
    ['Finalizar', 'finalizar', null],
    ['Editar', 'editar', '/conciliacao/editar/'],
    ['Excluir', 'excluir', null],
  ]
  for (const [label, key, route] of actions) {
    assert.ok(source.includes("'" + key + "'"), 'Ícone ausente: ' + key)
    if (route) assert.ok(source.includes(route), 'Destino ausente: ' + route)
    assert.ok(icons.includes(key + ':'), 'Biblioteca sem ação: ' + label)
  }
  assert.ok(source.includes('aria-label={content}'))
  assert.ok(source.includes('data-manual-id={manualId || undefined}'))
  assert.ok(source.includes('role="group" aria-label="Ações da conciliação"'))
  assert.ok(source.includes('aria-expanded={showQuickView}'))
  assert.ok(source.includes('className={buttonBase}'))
  assert.ok(source.includes('disabled={busy || disabled}'))
})

test('mantém permissões e bloqueios financeiros originais', () => {
  assert.ok(source.includes("['admin_grupo', 'financeiro'].includes(profile?.role)"))
  assert.ok(source.includes('isAdmin && action('))
  assert.ok(source.includes('!recebido && !hasGlosa'))
  assert.ok(source.includes('!hasGlosa && !hasRecurso'))
  assert.ok(source.includes('!hasRecurso'))
  assert.ok(source.includes('finalizada || recebido'))
  assert.ok(source.includes('if (relacionados.glosas.length || relacionados.recursos.length)'))
  assert.ok(source.includes('verificarPodeFinalizar()'))
  assert.ok(source.includes('swalConfirmText('))
  assert.ok(source.includes('handleFinalizar'))
  assert.ok(source.includes('handleDelete'))
})

test('ações globais e seleção em lote usam a biblioteca MedSync', () => {
  for(const key of ['atualizar','sem_xml','novo','avancados','salvar_filtro','filtrar',
    'limpar','exportacoes','processar','cancelar','observacao','excluir']) {
    assert.ok(source.includes('name="' + key + '"'), 'Faltou ícone ' + key)
  }
  for(const method of ['massProcess','massCancel','massDelete','batchObservation',
    'exportCsv(selected', 'setSelectedRows(new Set())']) {
    assert.ok(source.includes(method), 'Ação em lote ausente: '+method)
  }
})
