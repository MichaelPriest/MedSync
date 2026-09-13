import test from 'node:test'
import assert from 'node:assert/strict'
import { extractNotaFiscalFields, extractLotesProtocolos } from '../src/lib/notaFiscalOcr.js'

test('extrai campos principais da NFS-e paulistana sem confundir identificador nacional com protocolo', () => {
  const text = `PREFEITURA DO MUNICÍPIO DE SÃO PAULO
NOTA FISCAL ELETRÔNICA DE SERVIÇOS - NFS-e
Número da Nota
00000229
Data e Hora de Emissão
04/09/2026 18:04:58
Código de Verificação
7J5M-D7XC
Identificador Nacional 35503081220384928000124000000000022926099554666145
PRESTADOR DE SERVIÇOS
CPF/CNPJ: 20.384.928/0001-24 Inscrição Municipal: 1.545.646-3
Nome/Razão Social: BLOOMY LTDA
Endereço: R ANTONIO DE BARROS 2080
TOMADOR DE SERVIÇOS
Nome/Razão Social: PORTO SEGURO-SEGURO SAUDE S/A
CPF/CNPJ: 04.540.010/0001-70 Inscrição Municipal: 3.039.071-0
DISCRIMINAÇÃO DE SERVIÇOS
Prestacao de servicos em psicologia referente a competencia de Setembro/26.
Lote Itau nivel 1 (lote 143 / protocolo 20442909) - R$ 2.797,00
Lote Itau nivel 2 (lote 144 / protocolo 20442939) - R$ 10.680,00
Lote Itau nivel 3 (lote 146 / protocolo 20443196) - R$ 9.390,00
Referencia: Itau.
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
  assert.deepEqual(extractLotesProtocolos(text), [
    { lote: '143', protocolo: '20442909' },
    { lote: '144', protocolo: '20442939' },
    { lote: '146', protocolo: '20443196' },
  ])
})

test('aceita a ordem linear de texto extraída do PDF paulistano real', () => {
  const text = `PREFEITURA DO MUNICÍPIO DE SÃO PAULO
SECRETARIA MUNICIPAL DA FAZENDA
NOTA FISCAL ELETRÔNICA DE SERVIÇOS - NFS-e
Número da Nota
Data e Hora de Emissão
Código de Verificação
20260904u20384928000124
RPS Nº 2 Série SID01, emitido em 04/09/2026
00000229
04/09/2026 18:04:58
7J5M-D7XC
Identificador Nacional: 35503081220384928000124000000000022926099554666145
PRESTADOR DE SERVIÇOS
CPF/CNPJ: Inscrição Municipal:
Nome/Razão Social:
Endereço:
20.384.928/0001-24 1.545.646-3
BLOOMY LTDA
R ANTONIO DE BARROS 2080 - VILA CARRAO - CEP: 03401-001
Município: São Paulo UF: SP
TOMADOR DE SERVIÇOS
Nome/Razão Social:
CPF/CNPJ: Inscrição Municipal:
Endereço:
Município: UF: E-mail:
PORTO SEGURO-SEGURO SAUDE S/A
04.540.010/0001-70 3.039.071-0
R GUAIANASES 01238, 8 ANDAR - CAMPOS ELISEOS - CEP: 01204-001
São Paulo SP ----
INTERMEDIÁRIO DE SERVIÇOS
CPF/CNPJ: ---- Nome/Razão Social: ----
DISCRIMINAÇÃO DE SERVIÇOS
05118
4.16 - Psicologia.
Prestacao de servicos em psicologia referente a competencia de Setembro/26.
Lote Itau nivel 1 (lote 143 / protocolo 20442909) - R$ 2.797,00
Lote Itau nivel 2 (lote 144 / protocolo 20442939) - R$ 10.680,00
Lote Itau nivel 3 (lote 146 / protocolo 20443196) - R$ 9.390,00
Referencia: Itau.
Vencimento 15/10/2026.
VALOR TOTAL DO SERVIÇO = R$ 22.867,00
Contribuição Previdenciária - Retida (R$) IRRF (R$) COFINS (R$) PIS/PASEP (R$) IPI (R$)
0,00 343,01 686,01 148,64 0,00
Contribuições Sociais - Retidas (R$) Descrição Contribuições Sociais - Retidas
228,67 -
Valor Total das Deduções (R$) Base de Cálculo (R$) Alíquota (%) Valor do ISS (R$) Crédito Programa da NFP (R$)
0,00 22.867,00 2,00% 457,34 0,00`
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
  assert.equal(nf.inss_valor, '0')
  assert.equal(nf.irrf_valor, '343.01')
  assert.equal(nf.cofins_valor, '686.01')
  assert.equal(nf.pis_valor, '148.64')
  assert.equal(nf.csll_valor, '228.67')
  assert.equal(nf.iss_valor, '457.34')
  assert.equal(nf.protocolo, undefined)
  assert.equal(nf.lote, undefined)
})

test('só preenche lote/protocolo automaticamente quando existe um único par explícito', () => {
  const nf = extractNotaFiscalFields('Lote 106 / Protocolo 20442909')
  assert.equal(nf.lote, '106')
  assert.equal(nf.protocolo, '20442909')
})
