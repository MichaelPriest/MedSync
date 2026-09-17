import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const source = fs.readFileSync('src/pages/app/ImportarDemonstrativo.jsx', 'utf8')

test('importador mantém usuário na página quando houver alertas e usa SweetAlert2', () => {
  assert.match(source, /import \{ swalError, swalWarning \} from '\.\.\/\.\.\/lib\/swal'/)
  assert.match(source, /const alertasOperacao = \[\]/)
  assert.match(source, /const possuiAlertas = alertasUnicos\.length > 0 \|\| arquivosComErro > 0/)
  assert.match(source, /await swalWarning\(\s*'Processamento concluído com alertas'/)
  assert.match(source, /Você permanecerá nesta página para revisar os alertas e os logs\./)
  assert.doesNotMatch(source, /toast\.warning\(/)

  const alertaStart = source.indexOf('if (possuiAlertas)')
  const alertElse = source.indexOf('} else {', alertaStart)
  const navigateIndex = source.indexOf("navigate('/conciliacao')", alertaStart)

  assert.ok(alertaStart >= 0, 'ramo de alertas deve existir')
  assert.ok(alertElse > alertaStart, 'ramo sem alertas deve existir')
  assert.ok(navigateIndex > alertElse, 'redirecionamento automático deve existir apenas no ramo sem alertas')
})

test('erros de entrada e processamento usam SweetAlert compartilhado', () => {
  assert.match(source, /swalWarning\('Arquivo inválido', 'Selecione apenas arquivos XML\.'\)/)
  assert.match(source, /swalWarning\('Arquivo inválido', 'Arraste apenas arquivos XML\.'\)/)
  assert.match(source, /await swalWarning\('Nenhum arquivo selecionado'/)
  assert.match(source, /await swalError\('Erro ao processar arquivos', error\.message\)/)
})
