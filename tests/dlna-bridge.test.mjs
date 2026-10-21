import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

test('DLNA bridge health, token gate and temporary media serving', async (t) => {
  const port = 48761
  const token = 'integration-test-token'
  const child = spawn(process.execPath, ['tools/dlna-bridge/server.mjs'], {
    env: { ...process.env, MEDSYNC_DLNA_PORT: String(port), MEDSYNC_DLNA_TOKEN: token },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let logs = ''
  child.stdout.on('data', (chunk) => { logs += chunk.toString() })
  child.stderr.on('data', (chunk) => { logs += chunk.toString() })
  t.after(() => { child.kill('SIGTERM') })

  const base = `http://127.0.0.1:${port}`
  let ready = false
  for (let i = 0; i < 50; i += 1) {
    if (child.exitCode !== null) throw new Error(`DLNA bridge exited early: ${logs}`)
    try {
      const response = await fetch(base + '/health')
      if (response.ok) { ready = true; break }
    } catch {
      // O processo ainda pode estar inicializando; a próxima tentativa verifica novamente.
    }
    await delay(100)
  }
  assert.equal(ready, true, `DLNA bridge did not start: ${logs}`)

  const health = await fetch(base + '/health')
  assert.deepEqual(await health.json(), { ok: true, service: 'medsync-dlna-bridge', version: 1 })

  const denied = await fetch(base + '/devices')
  assert.equal(denied.status, 401)

  const unknownDevice = await fetch(base + '/cast', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-medsync-token': token },
    body: JSON.stringify({ deviceId: 'not-discovered', mediaId: 'missing.mp4' }),
  })
  assert.equal(unknownDevice.status, 404)

  const bytes = Buffer.from('medsync-dlna-integration-test')
  const uploadedResponse = await fetch(base + '/media', {
    method: 'POST',
    headers: { 'content-type': 'audio/mpeg', 'x-file-name': encodeURIComponent('sample.mp3'), 'x-medsync-token': token },
    body: bytes,
  })
  assert.equal(uploadedResponse.status, 201)
  const uploaded = await uploadedResponse.json()
  const storedPath = path.join(os.tmpdir(), 'medsync-dlna-media', uploaded.id)
  let assertionError
  try {
    assert.equal(uploaded.contentType, 'audio/mpeg')
    const mediaResponse = await fetch(base + '/media/' + encodeURIComponent(uploaded.id))
    assert.equal(mediaResponse.status, 200)
    assert.equal(mediaResponse.headers.get('content-type'), 'audio/mpeg')
    assert.deepEqual(Buffer.from(await mediaResponse.arrayBuffer()), bytes)
  } catch (error) {
    assertionError = error
  }
  try {
    fs.unlinkSync(storedPath)
  } catch (cleanupError) {
    if (cleanupError.code !== 'ENOENT' && !assertionError) throw cleanupError
  }
  if (assertionError) throw assertionError
})
