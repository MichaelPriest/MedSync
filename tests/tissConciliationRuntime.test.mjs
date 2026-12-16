import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { normalizeTissReturnXml } from '../supabase/functions/_shared/tiss-return.ts'
import { guideLookupKeys, semanticAnalysisKey } from '../supabase/functions/_shared/tissAnalysisApplication.ts'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('demonstrativo de análise preserva identidade da guia nas glosas', () => {
  const xml = `<mensagemTISS xmlns="http://www.ans.gov.br/padroes/tiss/schemas/tissV4_03_00.xsd">
    <cabecalho><Padrao>4.03.00</Padrao></cabecalho>
    <demonstrativoAnaliseConta>
      <numeroDemonstrativoAnaliseConta>6422</numeroDemonstrativoAnaliseConta>
      <numeroProtocolo>1148441958</numeroProtocolo>
      <valorInformadoProtocolo>275.00</valorInformadoProtocolo>
      <valorProcessadoProtocolo>250.00</valorProcessadoProtocolo>
      <valorLiberadoProtocolo>250.00</valorLiberadoProtocolo>
      <valorGlosaProtocolo>25.00</valorGlosaProtocolo>
      <dadosGuia>
        <numeroGuiaPrestador>GUIA-001</numeroGuiaPrestador>
        <numeroGuiaOperadora>OP-991</numeroGuiaOperadora>
        <nomeBeneficiario>Paciente Teste</nomeBeneficiario>
        <valorInformadoGuia>275.00</valorInformadoGuia>
        <valorProcessadoGuia>250.00</valorProcessadoGuia>
        <valorLiberadoGuia>250.00</valorLiberadoGuia>
        <valorGlosaGuia>25.00</valorGlosaGuia>
        <procedimentosRealizados>
          <sequencialItem>1</sequencialItem>
          <codigoProcedimento>10101012</codigoProcedimento>
          <codigoGlosa>1701</codigoGlosa>
          <valorGlosa>25.00</valorGlosa>
        </procedimentosRealizados>
      </dadosGuia>
    </demonstrativoAnaliseConta>
  </mensagemTISS>`

  const result = normalizeTissReturnXml(xml)
  assert.equal(result.payload.guias.length, 1)
  assert.equal(result.payload.guias[0].numero_guia_prestador, 'GUIA-001')
  assert.equal(result.payload.guias[0].nome_beneficiario, 'Paciente Teste')
  assert.equal(result.payload.glosas.length, 1)
  assert.equal(result.payload.glosas[0].numero_guia_prestador, 'GUIA-001')
  assert.equal(result.payload.glosas[0].numero_guia_operadora, 'OP-991')
})

test('chave semântica de análise ignora reemissão técnica do mesmo movimento', () => {
  const base = {
    numero_protocolo: '1148441958',
    valor_informado: 275,
    valor_processado: 275,
    valor_liberado: 275,
    valor_glosa: 0,
  }
  assert.equal(
    semanticAnalysisKey({ ...base, tiss_mensagem_id: 'A', numero_demonstrativo: '6421' }),
    semanticAnalysisKey({ ...base, tiss_mensagem_id: 'B', numero_demonstrativo: '6422' }),
  )
  assert.deepEqual(guideLookupKeys({ numero_guia_prestador: '000123', numero_guia_operadora: 'ABC-9' }), ['P:123', 'O:ABC-9'])
})

test('processador materializa guias sem transformar análise ou status de protocolo em pagamento', () => {
  const processor = read('supabase/functions/processar-tiss-retorno/index.ts')
  assert.match(processor, /materializeAnalysisGuides/)
  assert.match(processor, /guias_inseridas/)
  assert.match(processor, /guia_tiss_id:\s*guideIdForGlosa/)
  assert.match(processor, /async function applyPaymentReturn/)
  assert.match(processor, /valor_pago:\s*nextPaid/)
  const analysisBlock = processor.split('async function applyAnalysisReturn')[1].split('async function applyPaymentGuides')[0]
  assert.match(analysisBlock, /const currentPaid = Math\.max\(0, asNumber\(conciliation\.valor_pago\)\)/)
  assert.match(analysisBlock, /valor_pago: currentPaid/)
  assert.match(analysisBlock, /valor_pago_alterado: false/)
  assert.doesNotMatch(analysisBlock, /paymentConfirmedByStatus|statusFallback/)
  const statusBlock = processor.split('else if (normalized.tipo_mensagem === TISS_RETURN_TYPES.STATUS_PROTOCOLO)')[1].split('else if (')[0]
  assert.match(statusBlock, /alteracao_financeira: false/)
  assert.match(statusBlock, /conciliacoes: \[\]/)
  assert.doesNotMatch(statusBlock, /applyAnalysisReturn|applyPaymentReturn|\.update\(/)
})

test('worker busca competência de pagamento a partir das conciliações pendentes', () => {
  const worker = read('supabase/functions/tiss-sync-worker/index.ts')
  assert.match(worker, /async function paymentTargets/)
  assert.match(worker, /data_pagamento_realizada/)
  assert.match(worker, /historico_pagamentos/)
  assert.match(worker, /metadata/)
  assert.match(worker, /valor_cobrado/)
  assert.match(worker, /valor_pago/)
  assert.match(worker, /valor_glosa/)
  assert.match(worker, /paymentEvidence\(row\)/)
  assert.match(worker, /competenceFromDate\(row\.data_pagamento\)/)
  assert.match(worker, /competencia_solicitada/)
  assert.doesNotMatch(worker, /const competence = new Date\(\)\.toISOString\(\)\.slice\(0, 7\)/)
})

test('rota protegida aguarda restauração do tenant antes de avaliar entitlement', () => {
  const app = read('src/App.jsx')
  assert.match(app, /const tenantRestoring = Boolean/)
  assert.match(app, /tenantLoading \|\| tenantAtual\?\.id !== profile\.tenant_id/)
  assert.match(app, /if \(\s*loading \|\|\s*tenantRestoring/)
})

test('configuração de WebService usa SweetAlert nas ações principais', () => {
  const page = read('src/pages/app/ConfiguracoesIntegracao.jsx')
  assert.match(page, /swalConfirm/)
  assert.match(page, /swalLoading/)
  assert.match(page, /swalSuccess/)
  assert.match(page, /swalError/)
  assert.match(page, /Salvar configuração do WebService\?/)
  assert.match(page, /Salvar para unidade|Salvar padrão/)
  assert.match(page, /Diagnóstico do WebService/)
})
