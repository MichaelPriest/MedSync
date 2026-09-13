import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const source = fs.readFileSync(new URL('../src/pages/app/UploadProtocolo.jsx', import.meta.url), 'utf8')

test('upload de protocolo não gera identificador sintético', () => {
  assert.doesNotMatch(source, /gerarProtocoloAutomatico/)
  assert.doesNotMatch(source, /PROT-\$\{/)
  assert.doesNotMatch(source, /Math\.random\s*\(/)
  assert.match(source, /Informe o número real do protocolo fornecido pela operadora/)
})

test('OCR usa extrator seguro e exige confirmação quando necessário', () => {
  assert.match(source, /extractOcrDocumentData/)
  assert.match(source, /requerConfirmacao/)
  assert.match(source, /confirmadoPeloUsuario/)
  assert.match(source, /Confirme manualmente o protocolo correto/)
})

test('PDF é renderizado página por página antes do OCR', () => {
  assert.match(source, /pdfjs-dist/)
  assert.match(source, /for \(let numero = 1; numero <= pdf\.numPages; numero \+= 1\)/)
  assert.match(source, /pagina\.render/)
  assert.match(source, /reconhecerImagem\(canvas, numero, pdf\.numPages\)/)
})

test('comprovante usa storage privado padronizado', () => {
  assert.match(source, /uploadAnexoPrivado/)
  assert.doesNotMatch(source, /getPublicUrl\(/)
})

test('edição atualiza o registro vigente sem duplicar o histórico', () => {
  assert.match(source, /if \(protocoloJaExiste && historico\.length > 0\) historico\[historico\.length - 1\] = novoRegistro/)
  assert.match(source, /else historico\.push\(novoRegistro\)/)
  assert.match(source, /data_edicao: agora/)
})

test('edição preserva comprovante atual quando nenhum novo arquivo é enviado', () => {
  assert.match(source, /anexo_id: anexo\?\.id \|\| registroAtual\?\.anexo_id \|\| null/)
  assert.match(source, /storage_path: anexo\?\.storage_path \|\| registroAtual\?\.storage_path \|\| null/)
  assert.match(source, /Comprovante vinculado/)
})

test('cancelar edição restaura os dados persistidos', () => {
  assert.match(source, /const cancelarEdicao = \(\) =>/)
  assert.match(source, /aplicarRegistro\(conciliacao\)/)
  assert.match(source, /setEditando\(false\)/)
})

test('interface mantém padrão visual do sistema com ícones e estados claros', () => {
  for (const icon of ['Edit3', 'FileCheck2', 'History', 'ShieldCheck', 'RotateCcw']) assert.match(source, new RegExp(icon))
  assert.match(source, /Protocolo da Conciliação/)
  assert.match(source, /Modo edição/)
  assert.match(source, /Salvar alterações/)
  assert.match(source, /bg-gradient-to-br from-gray-50 to-gray-100/)
})
