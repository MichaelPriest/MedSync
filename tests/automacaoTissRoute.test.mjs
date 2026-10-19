import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const app = fs.readFileSync('src/App.jsx', 'utf8')

test('painel de automação TISS está protegido e roteado', () => {
  assert.match(app, /import AutomacaoTiss from '\.\/pages\/app\/AutomacaoTiss'/)
  assert.match(app, /path="\/integracoes\/tiss\/automacao"/)
  assert.match(app, /feature="tiss_retornos"/)
})
