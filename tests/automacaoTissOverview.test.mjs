import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const lib = fs.readFileSync('src/lib/operacao/automacaoTiss.js', 'utf8')
const page = fs.readFileSync('src/pages/app/AutomacaoTiss.jsx', 'utf8')

test('diagnóstico respeita mínimo de 15 minutos e status de erro/configuração', () => {
  assert.match(lib, /Math\.max\(15/)
  assert.match(lib, /aguardando_configuracao/)
  assert.match(lib, /ultimoStatus === 'erro'/)
})

test('painel de automação TISS é somente leitura', () => {
  assert.doesNotMatch(page, /\.insert\s*\(/)
  assert.doesNotMatch(page, /\.update\s*\(/)
  assert.doesNotMatch(page, /\.upsert\s*\(/)
  assert.doesNotMatch(page, /functions\.invoke/)
  assert.match(page, /não executa o worker/i)
})
