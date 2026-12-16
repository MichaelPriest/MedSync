import assert from 'node:assert/strict'
import { test } from 'node:test'
import { persistIncomingXml } from '../supabase/functions/_shared/tissQueue.ts'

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
          const query = {
            eq(key, value) { filters[key] = value; return query },
            limit(count) { assert.equal(count, 1); return query },
            async maybeSingle() {
              return { data: records.find(row => Object.entries(filters).every(([key, value]) => row[key] === value)) || null, error: null }
            },
          }
          return query
        },
        insert(row) {
          return { select() { return { async single() {
            if (table === 'tiss_mensagens_recebidas' && !allowed.includes(row.origem)) {
              return { data: null, error: new Error('tiss_mensagens_recebidas_origem_check') }
            }
            const data = { ...row, id: String(records.length + 1) }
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
