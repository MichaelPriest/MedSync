import fs from 'node:fs'

const file = 'supabase/functions/tiss-sync-worker/index.ts'
let source = fs.readFileSync(file, 'utf8')

const importFrom = "import { resolveSharedIntegrationCredentials } from '../_shared/tissCredentials.ts'"
const importTo = `${importFrom}\nimport { summarizeTissSync, TISS_SYNC_STAGE_ORDER } from '../_shared/tissSyncOrchestration.ts'`
if ((source.split(importFrom).length - 1) !== 1) throw new Error('Import anchor inválido')
source = source.replace(importFrom, importTo)

const oldBlock = `async function runConfig(admin: any, config: any, runtime: ProcessorRuntime) {
  config = await resolveSharedIntegrationCredentials(admin, config)
  assertTissVersion(config.versao_padrao || TISS_DEFAULT_VERSION)
  const { data: convenio, error } = await admin.from('convenios').select('id, tenant_id, nome, registro_ans, codigo_ans').eq('id', config.convenio_id).maybeSingle()
  if (error) throw error
  if (!convenio?.tenant_id) throw new Error('Convênio/tenant não encontrado para sincronização.')
  const types = asArray(config.tipos_demonstrativos).map((item) => String(item))
  const details: Record<string, unknown> = {}
  if (types.includes('ANALISE_CONTA')) details.analise_conta = await syncAnalysis(admin, config, convenio, runtime)
  if (types.includes('PAGAMENTO') || types.includes('PAGAMENTO_ODONTOLOGICO')) details.pagamento = await syncPayments(admin, config, convenio, runtime)
  if (types.includes('RETORNO_RECURSO_GLOSA')) details.recurso_glosa = await syncResources(admin, config, convenio, runtime)
  await admin.from('convenios_integracao').update({ ultima_sincronizacao_em: nowIso(), ultima_sincronizacao_status: 'sucesso', ultima_sincronizacao_detalhes: details, updated_at: nowIso() }).eq('id', config.id)
  return { convenio_id: convenio.id, nome: convenio.nome, status: 'sucesso', detalhes: details }
}`

const newBlock = `async function runConfig(admin: any, config: any, runtime: ProcessorRuntime) {
  config = await resolveSharedIntegrationCredentials(admin, config)
  assertTissVersion(config.versao_padrao || TISS_DEFAULT_VERSION)
  const { data: convenio, error } = await admin.from('convenios').select('id, tenant_id, nome, registro_ans, codigo_ans').eq('id', config.convenio_id).maybeSingle()
  if (error) throw error
  if (!convenio?.tenant_id) throw new Error('Convênio/tenant não encontrado para sincronização.')
  const types = asArray(config.tipos_demonstrativos).map((item) => String(item))
  const details: Record<string, any> = {}
  const stages = [
    { key: 'analise_conta', enabled: types.includes('ANALISE_CONTA'), run: () => syncAnalysis(admin, config, convenio, runtime) },
    { key: 'pagamento', enabled: types.includes('PAGAMENTO') || types.includes('PAGAMENTO_ODONTOLOGICO'), run: () => syncPayments(admin, config, convenio, runtime) },
    { key: 'recurso_glosa', enabled: types.includes('RETORNO_RECURSO_GLOSA'), run: () => syncResources(admin, config, convenio, runtime) },
  ].sort((a, b) => TISS_SYNC_STAGE_ORDER.indexOf(a.key as any) - TISS_SYNC_STAGE_ORDER.indexOf(b.key as any))

  for (const stage of stages) {
    if (!stage.enabled) continue
    details[stage.key] = await stage.run()
  }

  const summary = summarizeTissSync(details)
  const persistedDetails = { ...details, resumo_sincronizacao: summary }
  await admin.from('convenios_integracao').update({ ultima_sincronizacao_em: nowIso(), ultima_sincronizacao_status: summary.status, ultima_sincronizacao_detalhes: persistedDetails, updated_at: nowIso() }).eq('id', config.id)
  return { convenio_id: convenio.id, nome: convenio.nome, status: summary.status, detalhes: persistedDetails }
}`

if ((source.split(oldBlock).length - 1) !== 1) throw new Error('runConfig anchor inválido')
source = source.replace(oldBlock, newBlock)
fs.writeFileSync(file, source)
