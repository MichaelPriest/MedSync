import test from 'node:test'
import assert from 'node:assert/strict'
import { extractNotaFiscalFields } from '../src/lib/notaFiscalOcr.js'

test('extrai campos principais da NFS-e paulistana sem confundir identificador nacional com protocolo', () => {
  const text = `PREFEITURA DO MUNICÍPIO DE SÃO PAULO
NOTA FISCAL ELETRÔNICA DE SERVIÇOS - NFS-e
Número da Nota
00000229
Data e Hora de Emissão
04/09/2026 18:04:58
Código de Verificação
7J5M-D7XC
Identificador Nacional 35503081220384928000124000000000022926090400000000
PRESTADOR DE SERVIÇOS
CPF / CNPJ: 20.384.928/0001-24
Inscrição Municipal: 1.545.646-3
Nome / Razão Social: BLOOMY LTDA
Endereço: R ANTONIO DE BARROS 2080
TOMADOR DE SERVIÇOS
CPF / CNPJ: 04.540.010/0001-70
Nome / Razão Social: PORTO SEGURO-SEGURO SAUDE S/A
DISCRIMINAÇÃO DE SERVIÇOS
Prestacao de servicos em psicologia referente a competencia de Setembro/26. Unidade Santana.
Lote 143 / Protocolo 20442909 - R$ 2.797,00
Lote 144 / Protocolo 20442939 - R$ 16.020,00
Lote 146 / Protocolo 20443196 - R$ 4.050,00
Vencimento 15/10/2026.
VALOR TOTAL DO SERVIÇO = R$ 22.867,00`
  const nf = extractNotaFiscalFields(text)
  assert.equal(nf.nota_fiscal, '229')
  assert.equal(nf.codigo_verificacao, '7J5M-D7XC')
  assert.equal(nf.data_emissao, '2026-09-04')
  assert.equal(nf.hora_emissao, '18:04')
  assert.equal(nf.valor_total, '22867')
  assert.equal(nf.cnpj_emitente, '20.384.928/0001-24')
  assert.equal(nf.nome_emitente, 'BLOOMY LTDA')
  assert.equal(nf.cnpj_intermediario, '04.540.010/0001-70')
  assert.equal(nf.nome_intermediario, 'PORTO SEGURO-SEGURO SAUDE S/A')
  assert.equal(nf.vencimento, '2026-10-15')
  assert.equal(nf.protocolo, undefined)
  assert.equal(nf.lote, undefined)
})

test('só preenche lote/protocolo automaticamente quando existe um único par explícito', () => {
  const nf = extractNotaFiscalFields('Lote 106 / Protocolo 20442909')
  assert.equal(nf.lote, '106')
  assert.equal(nf.protocolo, '20442909')
})
