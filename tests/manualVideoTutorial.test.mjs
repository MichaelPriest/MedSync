import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('manual oferece tutorial em vídeo usando a rota real do MedSync', () => {
  const source = read('src/components/manual/ManualVideoTutorial.jsx')
  assert.match(source, /html2canvas/)
  assert.match(source, /SpeechSynthesisUtterance/)
  assert.match(source, /Reproduzir/)
  assert.match(source, /Pausar/)
  assert.match(source, /manual_video=1/)
  assert.doesNotMatch(source, /https?:\/\//)
})

test('Central de Ajuda integra o tutorial em vídeo por capítulo', () => {
  const source = read('src/pages/app/CentralAjuda.jsx')
  assert.match(source, /ManualVideoTutorial/)
  assert.match(source, /passos=\{capitulo\.passos\}/)
})
