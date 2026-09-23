import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('manual permite somente iframe da própria origem', () => {
  const config = JSON.parse(read('vercel.json'))
  const globalHeaders = config.headers?.find((item) => item.source === '/(.*)')?.headers || []
  const byName = new Map(globalHeaders.map((item) => [String(item.key).toLowerCase(), item.value]))

  assert.equal(byName.get('x-frame-options'), 'SAMEORIGIN')
  assert.equal(byName.get('content-security-policy'), "frame-ancestors 'self'")
  assert.notEqual(byName.get('x-frame-options'), 'DENY')
})

test('captura do manual usa somente rota relativa do MedSync', () => {
  const source = read('src/components/manual/ManualLiveScreenshot.jsx')
  assert.match(source, /const src =/)
  assert.match(source, /src=\{src\}/)
  assert.doesNotMatch(source, /https?:\/\//)
})
