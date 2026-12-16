import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { classifyIncomingTissResponse } from '../supabase/functions/_shared/tissQueue.ts'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('fila TISS classifica retorno técnico sem ação financeira', () => {
  const source = read('supabase/functions/_shared/tissQueue.ts')
  assert.match(source, /TECNICO_INFORMATIVO:\s*'tecnico_informativo'/)
  assert.match(source, /SEM_DADOS:\s*'sem_dados'/)
  assert.match(source, /ERRO_OPERADORA:\s*'erro_operadora'/)
  assert.match(source, /REVISAO:\s*'revisao'/)
  assert.match(source, /status_processamento:\s*classification\.queueStatus/)
  assert.match(source, /requer_acao_humana:\s*classification\.actionRequired/)
})

test('HTTP 4xx/5xx da operadora exige revisão e não é financeiro', () => {
  for (const httpStatus of [400, 403, 500, 503]) {
    const result = classifyIncomingTissResponse({
      xml: '<mensagemErro><codigoErro>123</codigoErro></mensagemErro>',
      httpStatus, messageType: 'DEMONSTRATIVO_PAGAMENTO', responseProtocol: '123',
    })
    assert.equal(result.code, 'erro_operadora')
    assert.equal(result.queueStatus, 'pendente')
    assert.equal(result.actionRequired, true)
  }
})

test('demonstrativo sem conteúdo de negócio é classificado como sem dados', () => {
  const source = read('supabase/functions/_shared/tissQueue.ts')
  assert.match(source, /EXPECTED_DEMONSTRATIVE_TYPES\.has\(normalizedType\) && !hasBusinessPayload/)
  assert.match(source, /SEM_DADOS[\s\S]*queueStatus:\s*'ignorado'/)
})

test('ambiguidade com conteúdo financeiro continua exigindo revisão humana', () => {
  const source = read('supabase/functions/_shared/tissQueue.ts')
  assert.match(source, /autoReview && \(hasBusinessPayload/)
  assert.match(source, /REVISAO[\s\S]*queueStatus:\s*'pendente'[\s\S]*actionRequired:\s*true/)
})

test('modo de teste seguro nasce ignorado e nunca exige ação humana', () => {
  const queue = read('supabase/functions/_shared/tissQueue.ts')
  const integration = read('supabase/functions/integracao-tiss/index.ts')
  const service = read('src/services/integracaoTissService.js')
  assert.match(queue, /TESTE_IGNORADO:\s*'teste_ignorado'/)
  assert.match(queue, /metadataExtra\?\.registro_teste === true/)
  assert.match(queue, /TESTE_IGNORADO[\s\S]*queueStatus:\s*'ignorado'[\s\S]*actionRequired:\s*false/)
  assert.match(integration, /const testMode = body\?\.modo_teste === true/)
  assert.match(integration, /registro_teste:\s*true/)
  assert.match(integration, /origem_teste:\s*'consulta_manual_segura'/)
  assert.match(service, /modo_teste:\s*Boolean\(modoTeste\)/)
})

test('laboratório seguro fica em Configurações > Integração e fora da Caixa de Retornos', () => {
  const page = read('src/pages/app/ConfiguracoesIntegracao.jsx')
  const inbox = read('src/pages/app/RetornosTiss.jsx')
  const panel = read('src/components/tiss/ConsultaProtocolosPendentesTiss.jsx')
  const pendingService = read('src/services/tissProtocolosPendentesService.js')
  assert.match(page, /ConsultaProtocolosPendentesTiss/)
  assert.match(page, /tenantId=\{tenantAtual\?\.id\}/)
  assert.doesNotMatch(inbox, /ConsultaProtocolosPendentesTiss/)
  assert.match(pendingService, /\.eq\('status', 'pendente'\)/)
  assert.match(pendingService, /numero\(item\.valor_pago\) === 0/)
  assert.match(pendingService, /!texto\(item\.data_pagamento_realizada\)/)
  assert.doesNotMatch(pendingService, /!texto\(item\.data_pagamento\)/)
  assert.match(pendingService, /\.from\('demonstrativos_importados'\)/)
  assert.match(pendingService, /comDemonstrativo\.has\(item\.id\)/)
  assert.match(panel, /solicitarDemonstrativoAnaliseConta[\s\S]*\{ modoTeste: true \}/)
  assert.match(panel, /solicitarDemonstrativoPagamento[\s\S]*modoTeste: true/)
  assert.match(panel, /Registros de teste não aparecem na Caixa de Retorno/)
})

test('serviço da caixa abre em modo operacional por padrão', () => {
  const source = read('src/services/tissMensagensService.js')
  assert.match(source, /modo = 'acao'/)
  assert.match(source, /modo === 'auditoria' \? rows : rows\.filter\(exigeAcaoHumana\)/)
  assert.match(source, /return comPaginacao \? \{ registros, temProxima: \(data \|\| \[\]\)\.length === tamanho \} : registros/)
})

test('registros explicitamente marcados como teste não aparecem nem na ação nem na auditoria', () => {
  const source = read('src/services/tissMensagensService.js')
  assert.match(source, /const ehRegistroTesteIgnorado/)
  assert.match(source, /metadata\.registro_teste === true/)
  assert.match(source, /classificacao_retorno \|\| ''\) === 'teste_ignorado'/)
  assert.match(source, /\(data \|\| \[\]\)\.filter\(\(item\) => !ehRegistroTesteIgnorado\(item\)\)/)
})

test('tela oferece alternância explícita entre ação e auditoria', () => {
  const source = read('src/pages/app/RetornosTiss.jsx')
  assert.match(source, /useState\('acao'\)/)
  assert.match(source, />Ação necessária</)
  assert.match(source, />Auditoria técnica</)
  assert.match(source, /listarMensagensTiss\(\{ tenantId: tenantAtual\.id, modo: modoAtual, pagina: paginaAtual, comPaginacao: true \}\)/)
})

test('fachada de pagamento usa identidade tipada e localizador modular', () => {
  const facade = read('src/utils/tissPagamento.js')
  const base = read('src/utils/tissPagamentoBase.js')
  const locator = read('src/utils/tissPagamentoLocator.js')
  assert.match(facade, /tissPagamentoLocator\.js/)
  assert.match(base, /canonical:\s*`\$\{tipo\}:\$\{referencia\}`/)
  assert.match(base, /canonical:\s*referencia \? `REF:\$\{referencia\}`/)
  assert.match(locator, /lote_sem_prefixo_ambiguo/)
  assert.match(locator, /codigo_prestador_divergente/)
  assert.doesNotMatch(locator, /criterio:\s*'protocolo_producao'/)
  assert.doesNotMatch(locator, /criterio:\s*'protocolo_recurso_fallback'/)
})

test('retorno de recurso pode reaproveitar protocolo persistido da solicitação sem enfraquecer unicidade', () => {
  const processor = read('supabase/functions/processar-tiss-retorno/index.ts')
  const application = read('supabase/functions/_shared/tissResourceApplication.ts')
  assert.match(processor, /PROCESSOR_VERSION = '2026-\d{2}-\d{2}\.\d+'/)
  assert.match(processor, /applyResourceReturnGroups\(\{ admin, queue, normalized, xml \}\)/)
  assert.match(application, /group\.numero_protocolo \|\| normalized\?\.numero_protocolo \|\| queue\?\.numero_protocolo/)
  assert.match(application, /normalizeIdentifier\(row\.numero_protocolo\) === protocol/)
  assert.match(application, /resourceMatchesItem\(row, item, guidesById\)/)
  assert.match(application, /if \(matches\.length !== 1\)/)
  assert.match(application, /Retorno de recurso ambíguo para a guia/)
  assert.match(application, /não trouxe detalhamento suficiente para distribuir os valores com segurança/)
})

test('situação de demonstrativo e retornos operacionais nunca entram como financeiro', () => {
  for (const messageType of ['SITUACAO_DEMONSTRATIVO_RETORNO', 'STATUS_PROTOCOLO', 'STATUS_RECURSO_GLOSA', 'RETORNO_TECNICO_INFORMATIVO']) {
    const result = classifyIncomingTissResponse({
      xml: '<retorno><numeroProtocolo>123</numeroProtocolo><valorPago>500</valorPago></retorno>',
      httpStatus: 200, messageType, expectedType: 'DEMONSTRATIVO_PAGAMENTO', responseProtocol: '123',
    })
    assert.equal(result.code, 'tecnico_informativo', messageType)
    assert.equal(result.queueStatus, 'pendente')
    assert.equal(result.actionRequired, false)
  }
})
test('tipo ausente ou não suportado exige revisão mesmo com valor e protocolo', () => {
  for (const messageType of [undefined, '', 'AUTORIZACAO_SERVICOS', 'ENVIO_ANEXO_LOTEGUIAS']) {
    const result = classifyIncomingTissResponse({
      xml: '<retorno><valorPago>500</valorPago></retorno>',
      httpStatus: 200, messageType, expectedType: 'DEMONSTRATIVO_PAGAMENTO', responseProtocol: '123',
    })
    assert.equal(result.code, 'revisao', String(messageType))
    assert.equal(result.actionRequired, true)
  }
})
test('demonstrativo identificado e com dados mantém classificação financeira', () => {
  const result = classifyIncomingTissResponse({
    xml: '<demonstrativoPagamento><valorPago>500</valorPago></demonstrativoPagamento>',
    httpStatus: 200, messageType: 'DEMONSTRATIVO_PAGAMENTO', responseProtocol: '123',
  })
  assert.equal(result.code, 'financeiro_valido')
  assert.equal(result.queueStatus, 'pendente')
})

test('retorno financeiro manual pendente permanece na visão de ação', () => {
  const source = read('src/services/tissMensagensService.js')
  assert.match(source, /status_processamento === 'pendente' && classificacao === 'financeiro_valido'/)
})

test('retorno órfão sem protocolo demonstrativo ou vínculo fica fora da ação e preservado na auditoria', () => {
  const source = read('src/services/tissMensagensService.js')
  assert.match(source, /const ehRetornoOrfaoSemReferencia/)
  assert.match(source, /!texto\(item\.numero_protocolo\)/)
  assert.match(source, /!texto\(item\.numero_demonstrativo\)/)
  assert.match(source, /!texto\(item\.conciliacao_id\)/)
  assert.match(source, /if \(ehRetornoOrfaoSemReferencia\(item\)\) return false/)
  assert.match(source, /const registros = modo === 'auditoria' \? rows : rows\.filter\(exigeAcaoHumana\)/)
})

test('pagina seguinte depende do lote bruto, não da quantidade após o filtro local', () => {
  const service = read('src/services/tissMensagensService.js')
  const page = read('src/pages/app/RetornosTiss.jsx')
  assert.match(service, /temProxima: \(data \|\| \[\]\)\.length === tamanho/)
  assert.match(page, /comPaginacao: true/)
  assert.match(page, /setTemProxima\(dados\.temProxima\)/)
  assert.doesNotMatch(page, /setTemProxima\(dados\.length === 100\)/)
})
