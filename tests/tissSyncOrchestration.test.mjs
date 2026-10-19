import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { TISS_SYNC_STAGE_ORDER, summarizeTissSync } from '../supabase/functions/_shared/tissSyncOrchestration.ts'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('ordem do worker é análise, pagamento e recurso', () => {
  assert.deepEqual([...TISS_SYNC_STAGE_ORDER], ['analise_conta', 'pagamento', 'recurso_glosa'])
})

test('sincronização limpa termina como sucesso', () => {
  const result = summarizeTissSync({
    analise_conta: { processadas_automaticamente: 2, erros_processamento_automatico: 0 },
    pagamento: { processadas_automaticamente: 1, mensagens_aguardando_revisao: 0 },
  })
  assert.equal(result.status, 'sucesso')
  assert.equal(result.requer_atencao, false)
  assert.deepEqual(result.etapas_executadas, ['analise_conta', 'pagamento'])
})

test('revisão humana ou erro interno não é mascarado como sucesso', () => {
  const result = summarizeTissSync({
    analise_conta: { mensagens_aguardando_revisao: 1, itens_revisao_auto_conciliacao: 2 },
    pagamento: { erros_processamento_automatico: 1 },
    recurso_glosa: { ignorados_sem_codigo: 1 },
  })
  assert.equal(result.status, 'atencao')
  assert.equal(result.requer_atencao, true)
  assert.equal(result.erros_processamento_automatico, 1)
  assert.equal(result.itens_aguardando_revisao, 3)
  assert.equal(result.itens_sem_identidade_prestador, 1)
})

test('worker executa as etapas sequencialmente e persiste o resumo', () => {
  const source = read('supabase/functions/tiss-sync-worker/index.ts')
  assert.match(source, /TISS_SYNC_STAGE_ORDER/)
  assert.match(source, /for \(const stage of stages\)/)
  assert.match(source, /details\[stage\.key\] = await stage\.run\(\)/)
  assert.match(source, /summarizeTissSync\(details\)/)
  assert.match(source, /ultima_sincronizacao_status: summary\.status/)
  assert.match(source, /resumo_sincronizacao: summary/)
})

test('revisão de análise não fabrica pagamento nem impede demonstrativo válido posterior', () => {
  const source = read('supabase/functions/tiss-sync-worker/index.ts')
  const runConfig = source.split('async function runConfig')[1].split('Deno.serve')[0]
  assert.match(runConfig, /key: 'analise_conta'/)
  assert.match(runConfig, /key: 'pagamento'/)
  assert.doesNotMatch(runConfig, /if \(summary\.requer_atencao\).*break/)
  assert.doesNotMatch(runConfig, /valor_pago\s*:/)
})
