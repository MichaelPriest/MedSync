import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('manual oferece tutorial vivo usando a rota real do MedSync', () => {
  const source = read('src/components/manual/ManualVideoTutorial.jsx')

  assert.doesNotMatch(source, /html2canvas/)
  assert.match(source, /SpeechSynthesisUtterance/)
  assert.match(source, /Reproduzir/)
  assert.match(source, /Pausar/)
  assert.match(source, /manual_video=1/)
  assert.match(source, /scrollIntoView/)
  assert.match(source, /MousePointer2/)
  assert.match(source, /data-medsync-manual-focus/)
  assert.match(source, /zoom\.scale/)
  assert.match(source, /pointer-events-none/)
  assert.match(source, /normalizarPasso/)
  assert.match(source, /alvo\.manualId/)
  assert.match(source, /cursorAnchor/)
  assert.match(source, /alvo\.apontar === false/)
  assert.match(source, /fallbackTexto !== true/)
  assert.doesNotMatch(source, /https?:\/\//)
})

test('Central de Ajuda integra o tutorial vivo por capítulo', () => {
  const source = read('src/pages/app/CentralAjuda.jsx')

  assert.match(source, /ManualVideoTutorial/)
  assert.match(source, /passos=\{capitulo\.passos\}/)
})
