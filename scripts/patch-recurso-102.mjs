import fs from 'node:fs'

const replaceRequired = (source, before, after, label) => {
  if (!source.includes(before)) throw new Error(`Trecho não encontrado: ${label}`)
  return source.replace(before, after)
}

const locatorPath = 'src/utils/tissPagamentoLocator.js'
let locator = fs.readFileSync(locatorPath, 'utf8')

locator = replaceRequired(
  locator,
`const obterProtocolosConciliacao = (conciliacao = {}) => {
  const protocolosMetadata = Array.isArray(conciliacao?.metadata?.protocolos)
    ? conciliacao.metadata.protocolos.map(item => item?.numero)
    : []
  return [
    conciliacao?.protocolo,
    conciliacao?.numero_protocolo,
    conciliacao?.metadata?.protocolo,
    conciliacao?.metadata?.numero_protocolo,
    conciliacao?.metadata?.xml_processado?.numero_protocolo,
    ...protocolosMetadata,
  ].map(normalizarIdentificadorTiss).filter(Boolean)
}`,
`const obterProtocolosConciliacao = (conciliacao = {}) => {
  const protocolosMetadata = Array.isArray(conciliacao?.metadata?.protocolos)
    ? conciliacao.metadata.protocolos.map(item => item?.numero)
    : []
  const protocolosDemonstrativos = Array.isArray(conciliacao?.metadata?.demonstrativos_pagamento)
    ? conciliacao.metadata.demonstrativos_pagamento.map(item => item?.numero_protocolo ?? item?.numeroProtocolo)
    : []
  return [
    conciliacao?.protocolo,
    conciliacao?.numero_protocolo,
    conciliacao?.metadata?.protocolo,
    conciliacao?.metadata?.numero_protocolo,
    conciliacao?.metadata?.xml_processado?.numero_protocolo,
    ...protocolosMetadata,
    ...protocolosDemonstrativos,
  ].map(normalizarIdentificadorTiss).filter(Boolean)
}`,
  'protocolos de demonstrativos no índice'
)

locator = replaceRequired(
  locator,
`  if (loteResult.ambiguo) {
    return resultadoSemVinculo('lote_sem_prefixo_ambiguo', tipo, { candidatos })
  }
`,
`  // Recurso: alguns XMLs Bradesco usam ANS/CNPJ diferente da conciliação original.
  // Fora do convênio só aceitamos o vínculo quando lote + protocolo histórico + guia
  // convergem globalmente para uma única conciliação. Isso evita vínculo por lote isolado.
  if (tipo.ehRecurso && protocolo && porLoteGlobal.length && porProtocoloGlobal.length && porGuiaGlobal.length) {
    const porLoteEProtocolo = intersectarCandidatos(porLoteGlobal, porProtocoloGlobal)
    const confirmadosGlobais = intersectarCandidatos(porLoteEProtocolo, porGuiaGlobal)
    const confirmadoGlobal = unico(confirmadosGlobais)
    if (confirmadoGlobal) {
      const alertas = []
      if (convenioId && String(confirmadoGlobal?.convenio_id || '') !== String(convenioId)) alertas.push('convenio_divergente')
      if (divergenciaPrestador(confirmadoGlobal, codigoPrestador, indices)) alertas.push('codigo_prestador_divergente')
      return {
        conciliacao: confirmadoGlobal,
        criterio: 'recurso_protocolo_lote_guia_global',
        tipo,
        ...(alertas.length ? { alerta: alertas[0], alertas } : {}),
      }
    }
    if (confirmadosGlobais.length > 1) {
      return resultadoSemVinculo('recurso_protocolo_lote_guia_global_ambiguo', tipo, { candidatos })
    }
  }

  if (loteResult.ambiguo) {
    return resultadoSemVinculo('lote_sem_prefixo_ambiguo', tipo, { candidatos })
  }
`,
  'fallback global seguro de recurso'
)

fs.writeFileSync(locatorPath, locator)

const importadorPath = 'src/pages/app/ImportarDemonstrativo.jsx'
let importador = fs.readFileSync(importadorPath, 'utf8')

importador = replaceRequired(
  importador,
`    const debitosDemo = extractDebitosCreditos(demonstrativo.querySelector('*|totaisDemonstrativo, ans\\\\:totaisDemonstrativo') || demonstrativo);
    debitosCreditos.push(...debitosDemo);
`,
`    const debitosPorDataDemonstrativo = pagamentosPorDataDemo.flatMap((pagamento) => {
      const bloco = pagamento.querySelector('*|debitosCreditosPorData, ans\\\\:debitosCreditosPorData');
      return bloco ? extractDebitosCreditos(bloco) : [];
    });
    const debitosDemo = debitosPorDataDemonstrativo.length > 0
      ? debitosPorDataDemonstrativo
      : extractDebitosCreditos(demonstrativo.querySelector('*|totaisDemonstrativo, ans\\\\:totaisDemonstrativo') || demonstrativo);
    debitosCreditos.push(...debitosDemo);
`,
  'tributos do resumo por data'
)

importador = replaceRequired(
  importador,
`    const tiposPagamentoDemonstrativo = [...new Set(
      getElementsByLocalName(demonstrativo, 'tipoPagamento')
        .map(el => String(el?.textContent || '').trim())
        .filter(Boolean)
    )];
    const somentePagamentoRecurso = tiposPagamentoDemonstrativo.length > 0 && tiposPagamentoDemonstrativo.every(tipo => tipo === '2');
    const protocolosDemonstrativo = getElementsByLocalName(demonstrativo, 'relacaoProtocolos');
    const valorInformadoOperacional = somentePagamentoRecurso
      ? protocolosDemonstrativo.reduce((soma, protocolo) => soma + (
          parseMoney(getElementText(protocolo, 'valorInformado')) ||
          parseMoney(getElementText(protocolo, 'valorProcessado')) ||
          parseMoney(getElementText(protocolo, 'valorLiberado')) || 0
        ), 0)
      : valorInformadoBruto;
    const valorGlosaOperacional = somentePagamentoRecurso
      ? protocolosDemonstrativo.reduce((soma, protocolo) => soma + parseMoney(getElementText(protocolo, 'valorGlosa')), 0)
      : valorGlosaBruto;
`,
`    const protocolosDemonstrativo = getElementsByLocalName(demonstrativo, 'relacaoProtocolos');
    const possuiTotaisProtocolos = protocolosDemonstrativo.length > 0;
    const valorInformadoProtocolos = protocolosDemonstrativo.reduce((soma, protocolo) => soma + (
      parseMoney(getElementText(protocolo, 'valorInformado')) ||
      parseMoney(getElementText(protocolo, 'valorProcessado')) ||
      parseMoney(getElementText(protocolo, 'valorLiberado')) || 0
    ), 0);
    const valorGlosaProtocolos = protocolosDemonstrativo.reduce(
      (soma, protocolo) => soma + parseMoney(getElementText(protocolo, 'valorGlosa')),
      0
    );
    const valorInformadoOperacional = possuiTotaisProtocolos ? valorInformadoProtocolos : valorInformadoBruto;
    const valorGlosaOperacional = possuiTotaisProtocolos ? valorGlosaProtocolos : valorGlosaBruto;

    if (possuiTotaisProtocolos && (
      Math.abs(valorInformadoBruto - valorInformadoProtocolos) > 0.01 ||
      Math.abs(valorGlosaBruto - valorGlosaProtocolos) > 0.01
    )) {
      addLog(
        '      ⚠️ Demonstrativo ' + numeroDemonstrativo + ': totais gerais divergentes dos protocolos; resumo operacional usa a soma dos protocolos (informado R$ ' + valorInformadoProtocolos.toFixed(2) + ', glosa R$ ' + valorGlosaProtocolos.toFixed(2) + ').',
        'warning'
      );
    }
`,
  'totais operacionais por protocolos'
)

fs.writeFileSync(importadorPath, importador)

const testPath = 'tests/recurso102Locator.test.mjs'
fs.writeFileSync(testPath, `import test from 'node:test'\nimport assert from 'node:assert/strict'\nimport { criarIndicesPagamentoTiss, localizarConciliacaoPagamentoTiss } from '../src/utils/tissPagamento.js'\n\ntest('recurso AMB/102 cruza ANS quando protocolo histórico, lote e guia convergem', () => {\n  const alvo = {\n    id: 'a05b7a09-a094-45c4-9898-94c9db4643fe',\n    convenio_id: 'bradesco-421715',\n    unidade_id: 'u1',\n    numero_lote: 'AMB/102',\n    protocolo: '341221334992',\n    metadata: {\n      demonstrativos_pagamento: [\n        { numero_protocolo: '740114433142', numero_lote: 'AMB/102', numero_demonstrativo: '521322189' }\n      ]\n    }\n  }\n  const concorrente = { id: 'outro', convenio_id: 'bradesco-005711', unidade_id: 'u2', numero_lote: 'AMB/102', protocolo: 'OUTRO' }\n  const indices = criarIndicesPagamentoTiss(\n    [alvo, concorrente],\n    [{ conciliacao_id: alvo.id, numero_guia_prestador: '1607061460', numero_guia_operadora: '24000000000859399202' }],\n    []\n  )\n\n  const resultado = localizarConciliacaoPagamentoTiss({\n    tipoPagamento: '2',\n    numeroProtocolo: '740114433142',\n    numeroLote: '102',\n    convenioId: 'bradesco-005711',\n    codigoPrestador: '00000000056509',\n    guias: [{ numeroGuiaPrestador: '1607061460', numeroGuiaOperadora: '24000000000859399202' }],\n    indices\n  })\n\n  assert.equal(resultado.conciliacao?.id, alvo.id)\n  assert.equal(resultado.criterio, 'recurso_protocolo_lote_guia_global')\n  assert.equal(resultado.alerta, 'convenio_divergente')\n})\n\ntest('recurso não cruza convênio apenas por lote e protocolo sem guia confirmatória', () => {\n  const alvo = {\n    id: 'alvo', convenio_id: 'op-a', unidade_id: 'u1', numero_lote: 'AMB/102',\n    metadata: { demonstrativos_pagamento: [{ numero_protocolo: '740114433142' }] }\n  }\n  const indices = criarIndicesPagamentoTiss([alvo], [], [])\n  const resultado = localizarConciliacaoPagamentoTiss({\n    tipoPagamento: '2', numeroProtocolo: '740114433142', numeroLote: '102', convenioId: 'op-b', guias: [], indices\n  })\n  assert.equal(resultado.conciliacao, null)\n})\n\ntest('importador prioriza protocolos e débitos por data no resumo operacional', async () => {\n  const { readFile } = await import('node:fs/promises')\n  const source = await readFile(new URL('../src/pages/app/ImportarDemonstrativo.jsx', import.meta.url), 'utf8')\n  assert.match(source, /const possuiTotaisProtocolos = protocolosDemonstrativo\\.length > 0/)\n  assert.match(source, /valorInformadoOperacional = possuiTotaisProtocolos \\? valorInformadoProtocolos : valorInformadoBruto/)\n  assert.match(source, /const debitosPorDataDemonstrativo = pagamentosPorDataDemo\\.flatMap/)\n})\n`)

console.log('Patch recurso 102 aplicado com sucesso.')
