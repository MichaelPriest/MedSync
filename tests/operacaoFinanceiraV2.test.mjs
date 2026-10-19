import assert from 'node:assert/strict'
import fs from 'node:fs'
import { detectarFormatoExtrato, parseCnabBancario, parseOfxBancario } from '../src/lib/operacao/extratoBancario.js'

const pendencias = fs.readFileSync(new URL('../src/pages/app/CentralPendencias.jsx', import.meta.url), 'utf8')
const timeline = fs.readFileSync(new URL('../src/lib/operacao/timelineConciliacao.js', import.meta.url), 'utf8')
const bancaria = fs.readFileSync(new URL('../src/pages/app/ConciliacaoBancaria.jsx', import.meta.url), 'utf8')

assert.match(pendencias, /SEM_PROTOCOLO/)
assert.match(pendencias, /PAGAMENTO_ATRASADO/)
assert.match(pendencias, /GLOSA_SEM_RECURSO/)
assert.match(pendencias, /NF_AUSENTE/)
// A Central de Pendências deve reutilizar o modelo canônico de evidência.
// A data real e os históricos são tratados centralmente em conciliacaoPageModel,
// evitando duplicar regras financeiras na página operacional.
assert.match(pendencias, /temEvidenciaPagamento/)
assert.match(pendencias, /valorPagoEvidenciado/)
assert.doesNotMatch(pendencias, /valor_pago\s*\|\|\s*0\)\s*>\s*0/)
assert.doesNotMatch(pendencias, /\.update\(/)
assert.doesNotMatch(pendencias, /\.insert\(/)
assert.doesNotMatch(pendencias, /\.upsert\(/)

assert.match(timeline, /montarTimelineConciliacao/)
assert.match(timeline, /demonstrativos_pagamento/)
assert.match(timeline, /historico_pagamentos/)
assert.match(timeline, /data_pagamento_realizada/)
// A previsão da conciliação (row.data_pagamento) nunca pode virar evidência de pagamento.
// Datas internas do historico_pagamentos podem usar item.data_pagamento porque já são evidência persistida.
assert.doesNotMatch(timeline, /row\.data_pagamento(?!_realizada)/)

const ofx = `<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20260914123000[-3:BRT]<TRNAMT>22867.00<FITID>ABC123<NAME>PORTO SEGURO<MEMO>PROTOCOLO 20442909</STMTTRN>
</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`
assert.equal(detectarFormatoExtrato('extrato.ofx', ofx), 'OFX')
const parsedOfx = parseOfxBancario(ofx)
assert.equal(parsedOfx.length, 1)
assert.equal(parsedOfx[0].data, '2026-09-14')
assert.equal(parsedOfx[0].valor, 22867)
assert.equal(parsedOfx[0].origem, 'OFX')

const cnabLine = (() => {
  const chars = Array(240).fill(' ')
  chars[13] = '3'; chars[14] = 'A'
  '14092026'.split('').forEach((c, i) => { chars[93 + i] = c })
  '00000002286700'.split('').forEach((c, i) => { chars[119 + i] = c })
  'PORTO SEGURO'.split('').forEach((c, i) => { chars[43 + i] = c })
  '20442909'.split('').forEach((c, i) => { chars[73 + i] = c })
  return chars.join('')
})()
assert.equal(detectarFormatoExtrato('retorno.ret', cnabLine), 'CNAB')
const parsedCnab = parseCnabBancario(cnabLine)
assert.equal(parsedCnab.length, 1)
assert.equal(parsedCnab[0].data, '2026-09-14')
assert.equal(parsedCnab[0].valor, 22867)
assert.equal(parsedCnab[0].origem, 'CNAB240')

assert.match(bancaria, /Confirmar para revisão/)
assert.match(bancaria, /Auditoria da sessão/)
assert.match(bancaria, /nenhum pagamento/i)
assert.doesNotMatch(bancaria, /\.update\(/)
assert.doesNotMatch(bancaria, /\.insert\(/)
assert.doesNotMatch(bancaria, /\.upsert\(/)

console.log('operacaoFinanceiraV2 tests passed')
