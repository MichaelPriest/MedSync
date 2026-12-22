import assert from 'node:assert/strict'
import { test } from 'node:test'
import { persistIncomingXml } from '../supabase/functions/_shared/tissQueue.ts'
import { canonicalScheduledObservation } from '../supabase/functions/_shared/tissObservationRetention.ts'

const xml = '<mensagemTISS><cabecalho><Padrao>4.02.00</Padrao></cabecalho><demonstrativoPagamento><numeroDemonstrativo>TESTE-1</numeroDemonstrativo><valorInformado>100.00</valorInformado></demonstrativoPagamento></mensagemTISS>'

function mockAdmin() {
  const messages = []
  const attachments = []
  const uploads = []
  const stored = new Map()
  const allowed = ['upload', 'webservice', 'reprocessamento']
  const admin = {
    storage: { from(bucket) {
      assert.equal(bucket, 'anexos')
      return {
        async upload(path, blob) {
          uploads.push(path)
          if (stored.has(path)) return { error: new Error('Resource already exists') }
          stored.set(path, blob)
          return { error: null }
        },
        async download(path) { return { data: stored.get(path) || null, error: stored.has(path) ? null : new Error('Not found') } },
        async remove() { return { error: null } },
      }
    } },
    from(table) {
      const records = table === 'anexos' ? attachments : messages
      return {
        select() {
          const filters = {}
          const minValues = {}
          let latestFirst = false
          const query = {
            eq(key, value) { filters[key] = value; return query },
            limit(count) { assert.equal(count, 1); return query },
            order() { latestFirst = true; return query },
            gte(key, value) { minValues[key] = value; return query },
            async maybeSingle() {
              const ordered = latestFirst ? [...records].reverse() : records
              return { data: ordered.find(row => Object.entries(filters).every(([key, value]) => key.startsWith('metadata->>') ? row.metadata?.[key.slice(11)] === value : row[key] === value) && Object.entries(minValues).every(([key,value]) => row[key] >= value)) || null, error: null }
            },
          }
          return query
        },
        insert(row) {
          return { select() { return { async single() {
            if (table === 'tiss_mensagens_recebidas' && !allowed.includes(row.origem)) {
              return { data: null, error: new Error('tiss_mensagens_recebidas_origem_check') }
            }
            const data = { recebido_em: new Date().toISOString(), ...row, id: String(records.length + 1) }
            records.push(data)
            return { data, error: null }
          } } } }
        },
        delete() { return { async eq() { return { error: null } } } },
      }
    },
  }
  return { admin, messages, attachments, uploads }
}

const input = { tenantId: 'tenant-teste', convenioId: 'convenio-teste', requestedVersion: '4.02.00', httpStatus: 200, xml }

for (const [origem, canonical, folder] of [
  ['upload_manual', 'upload', 'tiss-manual'],
  ['portal_xml', 'upload', 'tiss-manual'],
  ['upload', 'upload', 'tiss-manual'],
  ['webservice', 'webservice', 'tiss-auto'],
  ['reprocessamento', 'reprocessamento', 'tiss-auto'],
]) {
  test(`origem ${origem} registra XML com origem canônica ${canonical} e mantém idempotência`, async () => {
    const { admin, messages, attachments, uploads } = mockAdmin()
    const first = await persistIncomingXml({ ...input, admin, origem })
    assert.equal(first.duplicate, false)
    assert.equal(first.origem, canonical)
    assert.equal(first.metadata.origem_recebimento, origem)
    assert.equal(first.versao_tiss, '4.02.00')
    assert.equal(first.tipo_mensagem, 'DEMONSTRATIVO_PAGAMENTO')
    assert.equal(first.status_processamento, 'pendente')
    assert.equal(first.metadata.classificacao_retorno, 'financeiro_valido')
    assert.ok(uploads[0].startsWith(`tenant-teste/${folder}/`))
    if (canonical === 'upload') assert.match(attachments[0].descricao, /importado manualmente/)
    const second = await persistIncomingXml({ ...input, admin, origem })
    assert.equal(second.duplicate, true)
    assert.equal(second.id, first.id)
    assert.equal(second.hash_sha256, first.hash_sha256)
    assert.equal(messages.length, 1)
    assert.equal(attachments.length, 1)
    assert.equal(uploads.length, 1)
  })
}

test('origem não suportada falha antes de produzir arquivos ou registros', async () => {
  const { admin, messages, attachments, uploads } = mockAdmin()
  await assert.rejects(persistIncomingXml({ ...input, admin, origem: 'invalida' }), /Origem do retorno TISS inválida/)
  assert.equal(messages.length, 0)
  assert.equal(attachments.length, 0)
  assert.equal(uploads.length, 0)
})

test('reimportação reutiliza XML e anexo existentes após remoção da fila', async () => {
  const { admin, messages, attachments, uploads } = mockAdmin()
  const first = await persistIncomingXml({ ...input, admin, origem: 'upload_manual' })
  messages.splice(0)
  const second = await persistIncomingXml({ ...input, admin, origem: 'upload_manual' })
  assert.equal(second.duplicate, false)
  assert.equal(second.metadata.anexo_id, first.metadata.anexo_id)
  assert.equal(second.hash_sha256, first.hash_sha256)
  assert.equal(messages.length, 1)
  assert.equal(attachments.length, 1)
  assert.equal(uploads.length, 2)
})

const envelope = (payload, seq, { provider = 'PRESTADOR-TESTE', checksum = String(seq).padStart(32, '0'), date = '2026-12-01', time = '12:00:00' } = {}) =>
  `<ans:mensagemTISS xmlns:ans="http://www.ans.gov.br/padroes/tiss/schemas"><ans:cabecalho><ans:identificacaoTransacao><ans:tipoTransacao>STATUS_PROTOCOLO</ans:tipoTransacao><ans:sequencialTransacao>${seq}</ans:sequencialTransacao><ans:dataRegistroTransacao>${date}</ans:dataRegistroTransacao><ans:horaRegistroTransacao>${time}</ans:horaRegistroTransacao></ans:identificacaoTransacao><ans:origem>${provider}</ans:origem><ans:Padrao>4.02.00</ans:Padrao></ans:cabecalho>${payload}<ans:epilogo><ans:hash>${checksum}</ans:hash></ans:epilogo></ans:mensagemTISS>`
const statusXml = (seq, status = '3', amount = '100.00', opts = {}) =>
  envelope(`<ans:situacaoDoProtocolo><ans:numeroProtocolo>PROTOCOLO-TESTE</ans:numeroProtocolo><ans:statusProtocolo>${status}</ans:statusProtocolo><ans:valorInformado>${amount}</ans:valorInformado></ans:situacaoDoProtocolo>`, seq, opts)
const observation = { ...input, endpoint: 'https://example.invalid/tiss', expectedType: 'STATUS_PROTOCOLO', requestProtocol: 'PROTOCOLO-TESTE', observationScope: ['unit-a', 'provider-a', 'status_protocolo', 'PROTOCOLO-TESTE'] }

test('apenas os campos voláteis do cabeçalho e checksum são normalizados', () => {
  const first = canonicalScheduledObservation(statusXml(1))
  assert.ok(first)
  assert.equal(first, canonicalScheduledObservation(statusXml(2, '3', '100.00', {date: '2026-12-02', time: '13:10:00'})))
  assert.notEqual(first, canonicalScheduledObservation(statusXml(3, '6')))
  assert.notEqual(first, canonicalScheduledObservation(statusXml(4, '3', '101.00')))
  assert.notEqual(first, canonicalScheduledObservation(statusXml(5, '3', '100.00', {provider: 'OUTRO'})))
  assert.equal(canonicalScheduledObservation(statusXml(1).replace('12:00:00', 'inválido')), null)
  assert.equal(canonicalScheduledObservation(statusXml(1).replace('</ans:mensagemTISS>', '<!-- comment --></ans:mensagemTISS>')), null)
  assert.equal(canonicalScheduledObservation(statusXml(1).replace('</ans:epilogo>', '</ans:epilogo><data>nova</data>')), null)
})

test('consulta automática igual reutiliza snapshot após processamento e mudanças são preservadas', async () => {
  const { admin, messages, uploads } = mockAdmin()
  const first = await persistIncomingXml({ ...observation, admin, xml: statusXml(1) })
  messages[0].status_processamento = 'processado'
  const repeated = await persistIncomingXml({ ...observation, admin, xml: statusXml(2) })
  assert.equal(repeated.duplicate_semantic, true)
  assert.equal(repeated.id, first.id)
  assert.equal(repeated.hash_sha256, first.hash_sha256)
  assert.notEqual(repeated.observed_hash_sha256, first.hash_sha256)
  assert.equal(uploads.length, 1)
  const changed = await persistIncomingXml({ ...observation, admin, xml: statusXml(3, '6') })
  messages[1].status_processamento = 'processado'
  assert.equal(changed.duplicate, false)
  const back = await persistIncomingXml({ ...observation, admin, xml: statusXml(4, '3') })
  assert.equal(back.duplicate, false)
  assert.equal(uploads.length, 3)
})

test('não reutiliza pendência, erro, consulta manual, teste, nem outro prestador/unidade', async () => {
  const { admin, messages, uploads } = mockAdmin()
  await persistIncomingXml({ ...observation, admin, xml: statusXml(10) })
  await persistIncomingXml({ ...observation, admin, xml: statusXml(11) })
  messages[1].status_processamento = 'erro'
  await persistIncomingXml({ ...observation, admin, xml: statusXml(12) })
  messages[2].status_processamento = 'processado'
  await persistIncomingXml({ ...observation, admin, observationScope: null, xml: statusXml(13) })
  await persistIncomingXml({ ...observation, admin, metadataExtra: { registro_teste: true }, xml: statusXml(14) })
  await persistIncomingXml({ ...observation, admin, observationScope: ['unit-b', 'provider-a', 'status_protocolo', 'PROTOCOLO-TESTE'], xml: statusXml(15) })
  await persistIncomingXml({ ...observation, admin, observationScope: ['unit-a', 'provider-b', 'status_protocolo', 'PROTOCOLO-TESTE'], xml: statusXml(16) })
  await persistIncomingXml({ ...observation, admin, httpStatus: 502, xml: statusXml(17) })
  assert.equal(uploads.length, 8)
})

test('somente demonstrativos vazios da rotina agendada são reutilizados; financeiros sempre persistem', async () => {
  const { admin, uploads } = mockAdmin()
  const empty = seq => envelope('<ans:demonstrativoPagamento/>', seq)
  const scheduled = { ...observation, admin, requestProtocol: '', expectedType: 'DEMONSTRATIVO_PAGAMENTO', observationScope: ['unit-a','provider-a','pagamento','202612'] }
  const first = await persistIncomingXml({ ...scheduled, xml: empty(20) })
  const next = await persistIncomingXml({ ...scheduled, xml: empty(21) })
  assert.equal(first.status_processamento, 'ignorado')
  assert.equal(next.duplicate_semantic, true)
  const financial = seq => envelope('<ans:demonstrativoPagamento><ans:valorInformado>100.00</ans:valorInformado></ans:demonstrativoPagamento>', seq)
  await persistIncomingXml({ ...scheduled, xml: financial(22) })
  await persistIncomingXml({ ...scheduled, xml: financial(23) })
  assert.equal(uploads.length, 3)
})

test('snapshot processado marcado para revisão ainda preserva novo XML', async () => {
  const { admin, messages, uploads } = mockAdmin()
  await persistIncomingXml({ ...observation, admin, xml: statusXml(31) })
  messages[0].status_processamento = 'processado'
  messages[0].metadata.requer_acao_humana = true
  await persistIncomingXml({ ...observation, admin, xml: statusXml(32) })
  messages[1].status_processamento = 'processado'
  messages[1].metadata.aplicacao = { requer_revisao: true }
  await persistIncomingXml({ ...observation, admin, xml: statusXml(33) })
  assert.equal(uploads.length, 3)
})

test('a janela de 24h preserva uma nova fotografia de auditoria diária', async () => {
  const { admin, messages, uploads } = mockAdmin()
  await persistIncomingXml({ ...observation, admin, xml: statusXml(41) })
  messages[0].status_processamento = 'processado'
  messages[0].recebido_em = new Date(Date.now() - 25 * 60 * 60_000).toISOString()
  const next = await persistIncomingXml({ ...observation, admin, xml: statusXml(42) })
  assert.equal(next.duplicate, false)
  assert.equal(uploads.length, 2)
})
