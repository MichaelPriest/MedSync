import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import { calcularFaturamentoMinimoSolus, compararOrigemRelatoriosSolus, dedupePdfTextItemsSolus, parseSolusReportText } from '../src/lib/conciliacao/pdfSolus.js'

const exemplo = `
ENDEREÇO : RUA ROD. JOSE NELSON SCHINCARIOL, 2.500
NOME: BLOOMY LTDA ITU TELEFONE: DT.NASC.:
CNPJ: 20.384.928/0003-96 PIS/INSS:
VENCIMENTO: 30/10/2026 LOTE S : 394392|392923|395854|396256|397103|398413|397228|396461
DT. EMISSÃO: 15/09/2026 NOTA S : 398413
ANA BEATRIZ CARVALHO
HONORARIOS / LABORAT 21009069 24171186 25/08/26 GSA ANA VITORIA TOMIELLO - HONORARIO PRINC. 50005189 1 167,10
HONORARIOS / LABORAT 21144064 24207705 04/09/26 GSPF PEC HEYTOR CONTI SILVA - GLOSA DE PROCEDIMENTO 50005189 1 167,10
TOTAL DO PRESTADOR 4.652,67
QUANTIDADE DE ATENDIMENTOS: 2171
TOTAL: 369.750,45
I.R.R.F.: 5.546,26
BASE DE CALCULO DO I.N.S.S.: 0,00
I.N.S.S PATRONAL: 0,00
I.N.S.S TRABALHADOR: 0,00
I.S.S.: 0,00
C.S.L.L.: 3.697,50
PIS: 2.403,38
COFINS: 11.092,51
CREDITOS: 372.836,58
DEBITOS: 25.825,78
LIQUIDO: 347.010,80
RECEBI EMOS EM __/__/____ DO A UNIMED SALTO / ITU - COOPERATIVA
MEDICA, EMPRESA REGISTRADA CONFORME CNPJ 58.837.188/0001-07, SITUADO A RUA ROD.
`

test('parser Solus extrai cabeçalho, lotes e operadora do relatório', () => {
  const parsed = parseSolusReportText(exemplo)
  assert.equal(parsed.cnpjPrestador, '20.384.928/0003-96')
  assert.equal(parsed.dataEmissao, '2026-09-15')
  assert.equal(parsed.vencimento, '2026-10-30')
  assert.equal(parsed.nota, '398413')
  assert.deepEqual(parsed.lotes, ['394392','392923','395854','396256','397103','398413','397228','396461'])
  assert.match(parsed.operadoraNome, /UNIMED SALTO \/ ITU/i)
  assert.equal(parsed.operadoraCnpj, '58.837.188/0001-07')
})

test('parser Solus valida os totais financeiros do PDF de referência', () => {
  const parsed = parseSolusReportText(exemplo)
  assert.equal(parsed.total, 369750.45)
  assert.equal(parsed.creditos, 372836.58)
  assert.equal(parsed.debitos, 25825.78)
  assert.equal(parsed.liquido, 347010.80)
  assert.equal(parsed.totalTributos, 22739.65)
  assert.equal(parsed.validacoes.find((item) => item.id === 'creditos_debitos')?.ok, true)
  assert.equal(parsed.validacoes.find((item) => item.id === 'total_tributos')?.ok, true)
})

test('parser Solus preserva detalhe e não interpreta vencimento como recebimento', () => {
  const parsed = parseSolusReportText(exemplo)
  assert.equal(parsed.recebimentoPreenchido, false)
  assert.equal(parsed.detalhes.length, 2)
  assert.equal(parsed.guias.length, 2)
  assert.equal(parsed.detalhes[0].plano, 'GSA')
  assert.equal(parsed.detalhes[0].beneficiario, 'ANA VITORIA TOMIELLO')
  assert.equal(parsed.detalhes[1].glosa, true)
  assert.equal(parsed.tipoPreNotaSugerido, 'AMB')
})


test('composição financeira Solus fecha bruto, glosa, tributos e líquido', () => {
  const mini = `
CNPJ: 20.384.928/0003-96
VENCIMENTO: 30/10/2026 LOTE S : 1|2
DT. EMISSÃO: 15/09/2026 NOTA S : 99
PRESTADOR TESTE
HONORARIOS / LABORAT 100001 200001 01/09/26 GSA PACIENTE UM - HONORARIO PRINC. 50000001 1 200,00
HONORARIOS / LABORAT 100002 200002 02/09/26 GSA PACIENTE DOIS - GLOSA DE PROCEDIMENTO 50000002 1 50,00
QUANTIDADE DE ATENDIMENTOS: 2
TOTAL: 200,00
I.R.R.F.: 10,00
BASE DE CALCULO DO I.N.S.S.: 0,00
I.N.S.S PATRONAL: 0,00
I.N.S.S TRABALHADOR: 0,00
I.S.S.: 0,00
C.S.L.L.: 5,00
PIS: 2,00
COFINS: 3,00
CREDITOS: 250,00
DEBITOS: 70,00
LIQUIDO: 180,00
RECEBI EMOS EM __/__/____ DO A OPERADORA TESTE, EMPRESA REGISTRADA CONFORME CNPJ 11.111.111/0001-11
`
  const parsed = parseSolusReportText(mini)
  assert.equal(parsed.somaDetalhes, 250)
  assert.equal(parsed.glosasRelatorio, 50)
  assert.equal(parsed.totalTributos, 20)
  assert.equal(parsed.valido, true)
  for (const id of ['detalhes_creditos','glosas_total','debitos_composicao','creditos_debitos','total_tributos']) {
    assert.equal(parsed.validacoes.find((item) => item.id === id)?.ok, true)
  }
})

test('Nova Conciliação mantém PDF Solus como faturamento externo e pagamento pendente', () => {
  const nova = fs.readFileSync(new URL('../src/pages/app/NovaConciliacao.jsx', import.meta.url), 'utf8')
  const modal = fs.readFileSync(new URL('../src/components/conciliacao/ModalImportarPdfSolus.jsx', import.meta.url), 'utf8')
  assert.match(nova, /Importar PDF Solus/)
  assert.match(nova, /faturamento_externo_pdf_solus/)
  assert.match(nova, /pagamento_evidenciado: pdfSolusImportacao \? false/)
  assert.match(nova, /valor_pago: 0/)
  assert.match(nova, /valor_tributos:/)
  assert.match(nova, /\.from\('glosas'\)\.insert/)
  assert.match(nova, /uploadAnexoPrivado/)
  assert.match(nova, /\.contains\('metadata', \{ importacao_pdf_solus: \{ fingerprint:/)
  assert.match(modal, /pdfjs-dist/)
  assert.match(modal, /não executa OCR automaticamente/i)
})


test('classifica complemento de faturamento garantido pelo conteúdo e não pelo nome do arquivo', () => {
  const complemento = parseSolusReportText(`
CNPJ: 20.384.928/0003-96
VENCIMENTO: 30/10/2026
DT. EMISSÃO: 15/09/2026 NOTA S : 01683584
BLOOMY LTDA ITU
ACERTO DE PRODUÇÃO G VALOR DE PRODUÇÃO FATURAMENTO GARANTIDO PERIODO 20260 1 73.237,05
QUANTIDADE DE ATENDIMENTOS: 0
TOTAL: 73.237,05
I.R.R.F.: 1.098,55
BASE DE CALCULO DO I.N.S.S.: 0,00
I.N.S.S PATRONAL: 0,00
I.N.S.S TRABALHADOR: 0,00
I.S.S.: 0,00
C.S.L.L.: 732,37
PIS: 476,04
COFINS: 2.197,11
CREDITOS: 73.237,05
DEBITOS: 4.504,07
LIQUIDO: 68.732,98
RECEBI EMOS EM __/__/____ DO A UNIMED SALTO / ITU - COOPERATIVA MEDICA, EMPRESA REGISTRADA CONFORME CNPJ 58.837.188/0001-07
`)
  assert.equal(complemento.tipoRelatorio, 'complemento_faturamento_garantido')
  assert.equal(complemento.valorFaturamentoGarantido, 73237.05)
  assert.equal(complemento.valido, true)
})

test('mínimo Unimed Salto Itu exclui ATS e fecha com complemento de 73.237,05', () => {
  const producao = {
    tipoRelatorio: 'producao_atendimentos',
    total: 369750.45,
    creditos: 372836.58,
    debitos: 25825.78,
    liquido: 347010.80,
    glosasRelatorio: 3086.13,
    tributos: { irrf: 5546.26, csll: 3697.50, pis: 2403.38, cofins: 11092.51, iss: 0, inssBase: 0, inssPatronal: 0, inssTrabalhador: 0 },
    detalhes: [
      { procedimento: '99900418', valor: 6141.07 },
      { procedimento: '99900418', valor: 6141.07 },
      { procedimento: '99900418', valor: 6141.07 },
      { procedimento: '99900418', valor: 6141.07 },
      { procedimento: '99900419', valor: 9211.61 },
      { procedimento: '99900419', valor: 9211.61 },
    ],
  }
  const complemento = {
    total: 73237.05,
    creditos: 73237.05,
    debitos: 4504.07,
    liquido: 68732.98,
    glosasRelatorio: 0,
    tributos: { irrf: 1098.55, csll: 732.37, pis: 476.04, cofins: 2197.11, iss: 0, inssBase: 0, inssPatronal: 0, inssTrabalhador: 0 },
  }
  const financeiro = calcularFaturamentoMinimoSolus({
    producao,
    complemento,
    faturamentoMinimo: 400000,
    procedimentosForaMinimo: ['99900418', '99900419'],
  })
  assert.equal(financeiro.valorForaMinimo, 42987.50)
  assert.equal(financeiro.baseElegivelMinimo, 326762.95)
  assert.equal(financeiro.complementoCalculado, 73237.05)
  assert.equal(financeiro.complementoConfere, true)
  assert.equal(financeiro.valorPrevistoContratual, 442987.50)
  assert.equal(financeiro.creditosConsolidados, 446073.63)
  assert.equal(financeiro.glosasConsolidadas, 3086.13)
  assert.equal(financeiro.totalTributos, 27243.72)
  assert.equal(financeiro.liquidoConsolidado, 415743.78)
})

test('modal aceita múltiplos PDFs e identifica produção/complemento pelo conteúdo', () => {
  const modal = fs.readFileSync(new URL('../src/components/conciliacao/ModalImportarPdfSolus.jsx', import.meta.url), 'utf8')
  assert.match(modal, /multiple/)
  assert.match(modal, /tipoRelatorio === 'producao_atendimentos'/)
  assert.match(modal, /tipoRelatorio === 'complemento_faturamento_garantido'/)
  assert.match(modal, /classificação é feita pelo .*conteúdo/i)
})


test('complemento Solus continua válido quando pdfjs quebra o valor do faturamento garantido em outra linha', () => {
  const complemento = parseSolusReportText(`
CNPJ: 20.384.928/0003-96
VENCIMENTO: 30/10/2026
DT. EMISSÃO: 15/09/2026 NOTA S : 01683584
BLOOMY LTDA ITU
ACERTO DE PRODUÇÃO G VALOR DE PRODUÇÃO FATURAMENTO GARANTIDO PERIODO 20260
1 73.237,05
TOTAL DO PRESTADOR 73.237,05
QUANTIDADE DE ATENDIMENTOS: 0
TOTAL: 73.237,05
I.R.R.F.: 1.098,55
BASE DE CALCULO DO I.N.S.S.: 0,00
I.N.S.S PATRONAL: 0,00
I.N.S.S TRABALHADOR: 0,00
I.S.S.: 0,00
C.S.L.L.: 732,37
PIS: 476,04
COFINS: 2.197,11
CREDITOS: 73.237,05
DEBITOS: 4.504,07
LIQUIDO: 68.732,98
RECEBI EMOS EM __/__/____ DO A UNIMED SALTO / ITU - COOPERATIVA MEDICA, EMPRESA REGISTRADA CONFORME CNPJ 58.837.188/0001-07
`)

  assert.equal(complemento.tipoRelatorio, 'complemento_faturamento_garantido')
  assert.equal(complemento.temFaturamentoGarantido, true)
  assert.equal(complemento.valorFaturamentoGarantido, 73237.05)
  assert.equal(complemento.valido, true)
})

test('modal informa qual validação obrigatória divergiu', () => {
  const modal = fs.readFileSync(new URL('../src/components/conciliacao/ModalImportarPdfSolus.jsx', import.meta.url), 'utf8')
  assert.match(modal, /descreverFalhas/)
  assert.match(modal, /esperado:/)
  assert.match(modal, /encontrado:/)
})


test('complemento reconhece TOTAL quando pdfjs concatena o rodapé na mesma linha', () => {
  const complemento = parseSolusReportText(`
CNPJ: 20.384.928/0003-96 VENCIMENTO: 30/10/2026 DT. EMISSÃO: 15/09/2026 NOTA S : 01683584
BLOOMY LTDA ITU ACERTO DE PRODUÇÃO G VALOR DE PRODUÇÃO FATURAMENTO GARANTIDO PERIODO 20260 1 73.237,05
QUANTIDADE DE ATENDIMENTOS: 0 TOTAL: 73.237,05 I.R.R.F.: 1.098,55 BASE DE CALCULO DO I.N.S.S.: 0,00 I.N.S.S PATRONAL: 0,00 I.N.S.S TRABALHADOR: 0,00 I.S.S.: 0,00 C.S.L.L.: 732,37 PIS: 476,04 COFINS: 2.197,11 CREDITOS: 73.237,05 DEBITOS: 4.504,07 LIQUIDO: 68.732,98
RECEBI EMOS EM __/__/____ DO A UNIMED SALTO / ITU - COOPERATIVA MEDICA, EMPRESA REGISTRADA CONFORME CNPJ 58.837.188/0001-07
`)
  assert.equal(complemento.total, 73237.05)
  assert.equal(complemento.valorFaturamentoGarantido, 73237.05)
  assert.equal(complemento.valido, true)
})


test('comparação de origem aceita CNPJ da operadora ausente em um PDF quando nome, unidade e competência coincidem', () => {
  const resultado = compararOrigemRelatoriosSolus(
    {
      cnpjPrestador: '20.384.928/0003-96',
      operadoraCnpj: '58.837.188/0001-07',
      operadoraNome: 'UNIMED SALTO / ITU - COOPERATIVA MEDICA',
      dataEmissao: '2026-09-15',
      vencimento: '2026-10-30',
    },
    {
      cnpjPrestador: '20.384.928/0003-96',
      operadoraCnpj: '',
      operadoraNome: 'UNIMED SALTO / ITU - COOPERATIVA MEDICA',
      dataEmissao: '2026-09-15',
      vencimento: '2026-10-30',
    },
  )
  assert.equal(resultado.valido, true)
  assert.equal(resultado.mesmaOperadora, true)
  assert.equal(resultado.operadoraComparadaPor, 'nome')
})

test('comparação de origem continua bloqueando competência realmente diferente', () => {
  const resultado = compararOrigemRelatoriosSolus(
    {
      cnpjPrestador: '20.384.928/0003-96',
      operadoraCnpj: '58.837.188/0001-07',
      dataEmissao: '2026-09-15',
      vencimento: '2026-10-30',
    },
    {
      cnpjPrestador: '20.384.928/0003-96',
      operadoraCnpj: '58.837.188/0001-07',
      dataEmissao: '2026-08-15',
      vencimento: '2026-09-30',
    },
  )
  assert.equal(resultado.valido, false)
  assert.deepEqual(resultado.divergencias, ['data de emissão', 'vencimento'])
})


test('importação Solus usa lotes pequenos para respeitar statement_timeout do Data API', () => {
  const nova = fs.readFileSync(new URL('../src/pages/app/NovaConciliacao.jsx', import.meta.url), 'utf8')
  assert.match(nova, /const GUIAS_BATCH_SIZE = 50/)
  assert.match(nova, /const GLOSAS_BATCH_SIZE = 5/)
  assert.doesNotMatch(nova, /index \+= 400/)
  assert.match(nova, /Guias Solus \$\{inicio\}-\$\{fim\} de \$\{rows\.length\}/)
  assert.match(nova, /Glosas Solus \$\{inicio\}-\$\{fim\} de \$\{glosas\.length\}/)
  assert.match(nova, /Importação das guias\/glosas:/)
  assert.match(nova, /Anexo Solus/)
})

test('importação Solus limpa guias inseridas em lotes se uma etapa posterior falhar', () => {
  const nova = fs.readFileSync(new URL('../src/pages/app/NovaConciliacao.jsx', import.meta.url), 'utf8')
  assert.match(nova, /const CLEANUP_BATCH_SIZE = 100/)
  assert.match(nova, /const limparGuiasInseridas = async/)
  assert.match(nova, /\.in\('id', ids\.slice\(index, index \+ CLEANUP_BATCH_SIZE\)\)/)
})


test('modal possui fallback nativo do pdfjs para recuperar linha perdida por coordenadas', () => {
  const modal = fs.readFileSync(new URL('../src/components/conciliacao/ModalImportarPdfSolus.jsx', import.meta.url), 'utf8')
  assert.match(modal, /item\?\.hasEOL/)
  assert.match(modal, /pdfjs-native-eol/)
  assert.match(modal, /chooseBestExtraction/)
  assert.match(modal, /creditsGap/)
  assert.match(modal, /quantityGap/)
  assert.match(modal, /extractionMode/)
  assert.match(modal, /extractionCandidates/)
})

test('parser Solus foi versionado para a extração com fallback', () => {
  const parser = fs.readFileSync(new URL('../src/lib/conciliacao/pdfSolus.js', import.meta.url), 'utf8')
  assert.match(parser, /SOLUS_PARSER_VERSION = '2026-11-06\.2'/)
})


test('deduplica fragmentos sobrepostos da camada de texto sem remover conteúdo legítimo', () => {
  const items = [
    { str: 'HONORARIOS / LABORAT', transform: [1, 0, 0, 1, 10, 100], hasEOL: false },
    { str: 'HONORARIOS / LABORAT', transform: [1, 0, 0, 1, 10, 100], hasEOL: true },
    { str: '21017182', transform: [1, 0, 0, 1, 100, 100], hasEOL: false },
    { str: '24227798', transform: [1, 0, 0, 1, 140, 100], hasEOL: true },
  ]
  const unique = dedupePdfTextItemsSolus(items)
  assert.equal(unique.length, 3)
  assert.equal(unique[0].str, 'HONORARIOS / LABORAT')
  assert.equal(unique[0].hasEOL, true)
})

test('parser Solus foi versionado para deduplicação da camada de texto', () => {
  const parser = fs.readFileSync(new URL('../src/lib/conciliacao/pdfSolus.js', import.meta.url), 'utf8')
  assert.match(parser, /SOLUS_PARSER_VERSION = '2026-11-06\.2'/)
  const modal = fs.readFileSync(new URL('../src/components/conciliacao/ModalImportarPdfSolus.jsx', import.meta.url), 'utf8')
  assert.match(modal, /dedupePdfTextItemsSolus\(content\.items\)/)
  assert.match(modal, /duplicateTextItemsRemoved/)
})


test('complemento de garantia mínima Solus Salto aceita MININA e MINIMA sem substituir faturamento garantido', () => {
  for (const textoGarantia of ['VALOR DE GARANTIA MININA', 'VALOR DE GARANTIA MINIMA']) {
    const complemento = parseSolusReportText(
      'CNPJ: 20.384.928/0005-58\n' +
      'VENCIMENTO: 30/11/2026 ESTE PRESTADOR JA TEVE RENDIMENTO TRIBUTAVEL NESTE MES\n' +
      'DT. EMISSÃO: 15/10/2026 NOTA S : 01688031\n' +
      'BLOOMY LTDA SALTO\n' +
      'ACERTO DE PRODUÇÃO G ' + textoGarantia + ' PERIODO 202610 1 70.135,00\n' +
      'TOTAL DO PRESTADOR 70.135,00\n' +
      'QUANTIDADE DE ATENDIMENTOS: 0\n' +
      'TOTAL: 70.135,00\n' +
      'I.R.R.F.: 1.052,02\n' +
      'BASE DE CALCULO DO I.N.S.S.: 0,00\n' +
      'I.N.S.S PATRONAL: 0,00\n' +
      'I.N.S.S TRABALHADOR: 0,00\n' +
      'I.S.S.: 1.402,70\n' +
      'C.S.L.L.: 701,35\n' +
      'PIS: 455,88\n' +
      'COFINS: 2.104,05\n' +
      'CREDITOS: 70.135,00\n' +
      'DEBITOS: 5.716,00\n' +
      'LIQUIDO: 64.419,00\n' +
      'RECEBI EMOS EM __/__/____ DO A UNIMED SALTO / ITU - COOPERATIVA MEDICA, EMPRESA REGISTRADA CONFORME CNPJ 58.837.188/0001-07\n'
    )
    assert.equal(complemento.tipoRelatorio, 'complemento_faturamento_garantido', textoGarantia)
    assert.equal(complemento.valorFaturamentoGarantido, 70135, textoGarantia)
    assert.equal(complemento.total, 70135, textoGarantia)
    assert.equal(complemento.creditos, 70135, textoGarantia)
    assert.equal(complemento.debitos, 5716, textoGarantia)
    assert.equal(complemento.liquido, 64419, textoGarantia)
    assert.equal(complemento.detalhes.length, 0, textoGarantia)
    assert.equal(complemento.valido, true, textoGarantia)
    assert.equal(complemento.recebimentoPreenchido, false, textoGarantia)
  }
})

test('relatórios Solus com garantia mínima e produção preservam validação de mesma origem', () => {
  const producao = parseSolusReportText(
    'CNPJ: 20.384.928/0005-58\n' +
    'VENCIMENTO: 30/11/2026 LOTE S : 397299|400360|399180\n' +
    'DT. EMISSÃO: 15/10/2026 NOTA S : 400360\n' +
    'HONORARIOS / LABORAT 21255109 24357333 15/10/26 GSA PACIENTE EXEMPLO - HONORARIO PRINC. 50005103 1 135,00\n' +
    'RECEBI EMOS EM __/__/____ DO A UNIMED SALTO / ITU - COOPERATIVA MEDICA, EMPRESA REGISTRADA CONFORME CNPJ 58.837.188/0001-07\n'
  )
  const complemento = parseSolusReportText(
    'CNPJ: 20.384.928/0005-58\n' +
    'VENCIMENTO: 30/11/2026\n' +
    'DT. EMISSÃO: 15/10/2026 NOTA S : 01688031\n' +
    'ACERTO DE PRODUÇÃO G VALOR DE GARANTIA MININA PERIODO 202610 1 70.135,00\n' +
    'TOTAL: 70.135,00\n' +
    'I.R.R.F.: 1.052,02\n' +
    'I.S.S.: 1.402,70\n' +
    'C.S.L.L.: 701,35\n' +
    'PIS: 455,88\n' +
    'COFINS: 2.104,05\n' +
    'CREDITOS: 70.135,00\n' +
    'DEBITOS: 5.716,00\n' +
    'LIQUIDO: 64.419,00\n' +
    'RECEBI EMOS EM __/__/____ DO A UNIMED SALTO / ITU - COOPERATIVA MEDICA, EMPRESA REGISTRADA CONFORME CNPJ 58.837.188/0001-07\n'
  )
  assert.equal(producao.tipoRelatorio, 'producao_atendimentos')
  assert.equal(complemento.tipoRelatorio, 'complemento_faturamento_garantido')
  assert.equal(compararOrigemRelatoriosSolus(producao, complemento).valido, true)
})


test('complemento Solus Itu aceita GARANTOA MININA, preservando GARANTIA e FATURAMENTO GARANTIDO', () => {
  for (const textoGarantia of [
    'VALOR REFERENTE GARANTOA MININA',
    'VALOR REFERENTE GARANTOA MINIMA',
    'VALOR REFERENTE GARANTIA MININA',
    'VALOR REFERENTE GARANTIA MINIMA',
    'FATURAMENTO GARANTIDO',
  ]) {
    const complemento = parseSolusReportText(`
CNPJ: 20.384.928/0003-96
VENCIMENTO: 30/11/2026 ESTE PRESTADOR JA TEVE RENDIMENTO TRIBUTAVEL NESTE MES
DT. EMISSÃO: 15/10/2026 NOTA S : 01688030
BLOOMY LTDA ITU
ACERTO DE PRODUÇÃO G ${textoGarantia} PERIODO 202610 1 49.559,02
TOTAL DO PRESTADOR 49.559,02
QUANTIDADE DE ATENDIMENTOS: 0
TOTAL: 49.559,02
I.R.R.F.: 743,38
BASE DE CALCULO DO I.N.S.S.: 0,00
I.N.S.S PATRONAL: 0,00
I.N.S.S TRABALHADOR: 0,00
I.S.S.: 0,00
C.S.L.L.: 495,59
PIS: 322,13
COFINS: 1.486,77
CREDITOS: 49.559,02
DEBITOS: 3.047,87
LIQUIDO: 46.511,15
RECEBI EMOS EM __/__/____ DO A UNIMED SALTO / ITU - COOPERATIVA MEDICA, EMPRESA REGISTRADA CONFORME CNPJ 58.837.188/0001-07
`)
    assert.equal(complemento.tipoRelatorio, 'complemento_faturamento_garantido', textoGarantia)
    assert.equal(complemento.valorFaturamentoGarantido, 49559.02, textoGarantia)
    assert.equal(complemento.totalTributos, 3047.87, textoGarantia)
    assert.equal(complemento.valido, true, textoGarantia)
  }
})

test('produção Solus Itu preserva lançamento sem guia e fecha crédito/glosa dos atendimentos', () => {
  const producao = parseSolusReportText(`
CNPJ: 20.384.928/0003-96
VENCIMENTO: 30/11/2026 LOTE S : 398221|400355|399177|401130|397672
DT. EMISSÃO: 15/10/2026 NOTA S : 400355
BLOOMY LTDA ITU
HONORARIOS / LABORAT 21265104 24353094 14/10/26 GSA PACIENTE UM - HONORARIO PRINC. 50005189 1 167,10
HONORARIOS / LABORAT 24331235 31/08/26 SMPJA TE MARIA PIETRA DIAS GALVAO LUQUES - GLOSA DE PROCEDIMEN 50005103 1 135,00
QUANTIDADE DE ATENDIMENTOS: 2
TOTAL: 167,10
I.R.R.F.: 0,00
BASE DE CALCULO DO I.N.S.S.: 0,00
I.N.S.S PATRONAL: 0,00
I.N.S.S TRABALHADOR: 0,00
I.S.S.: 0,00
C.S.L.L.: 0,00
PIS: 0,00
COFINS: 0,00
CREDITOS: 302,10
DEBITOS: 135,00
LIQUIDO: 167,10
RECEBI EMOS EM __/__/____ DO A UNIMED SALTO / ITU - COOPERATIVA MEDICA, EMPRESA REGISTRADA CONFORME CNPJ 58.837.188/0001-07
`)
  assert.equal(producao.tipoRelatorio, 'producao_atendimentos')
  assert.equal(producao.detalhes.length, 2)
  assert.equal(producao.guias.length, 2)
  assert.equal(producao.detalhes[1].guia, '')
  assert.equal(producao.detalhes[1].conta, '24331235')
  assert.equal(producao.glosasRelatorio, 135)
  assert.equal(producao.somaDetalhes, 302.10)
  assert.equal(producao.valido, true)
})

test('par Solus Itu 01/02 é classificado como uma produção e um complemento da mesma origem', () => {
  const producao = parseSolusReportText(`
CNPJ: 20.384.928/0003-96
VENCIMENTO: 30/11/2026 LOTE S : 398221|400355|399177|401130|397672
DT. EMISSÃO: 15/10/2026 NOTA S : 400355
HONORARIOS / LABORAT 21265104 24353094 14/10/26 GSA PACIENTE UM - HONORARIO PRINC. 50005189 1 167,10
CREDITOS: 167,10
TOTAL: 167,10
DEBITOS: 0,00
LIQUIDO: 167,10
RECEBI EMOS EM __/__/____ DO A UNIMED SALTO / ITU - COOPERATIVA MEDICA, EMPRESA REGISTRADA CONFORME CNPJ 58.837.188/0001-07
`)
  const complemento = parseSolusReportText(`
CNPJ: 20.384.928/0003-96
VENCIMENTO: 30/11/2026
DT. EMISSÃO: 15/10/2026 NOTA S : 01688030
ACERTO DE PRODUÇÃO G VALOR REFERENTE GARANTOA MININA PERIODO 202610 1 49.559,02
TOTAL: 49.559,02
I.R.R.F.: 743,38
C.S.L.L.: 495,59
PIS: 322,13
COFINS: 1.486,77
CREDITOS: 49.559,02
DEBITOS: 3.047,87
LIQUIDO: 46.511,15
RECEBI EMOS EM __/__/____ DO A UNIMED SALTO / ITU - COOPERATIVA MEDICA, EMPRESA REGISTRADA CONFORME CNPJ 58.837.188/0001-07
`)
  assert.equal(producao.tipoRelatorio, 'producao_atendimentos')
  assert.equal(complemento.tipoRelatorio, 'complemento_faturamento_garantido')
  assert.equal(compararOrigemRelatoriosSolus(producao, complemento).valido, true)
})
