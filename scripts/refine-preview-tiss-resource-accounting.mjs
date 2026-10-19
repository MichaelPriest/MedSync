import fs from 'node:fs'

const path = 'src/pages/app/ImportarDemonstrativo.jsx'
let source = fs.readFileSync(path, 'utf8')

const required = (search, replacement, label) => {
  if (!source.includes(search)) throw new Error(`Âncora ausente: ${label}`)
  source = source.replace(search, replacement)
}

required(
  "    const tipoPagamentoTiss = String(guiaData.situacao_guia || '').trim();",
  "    const tipoPagamentoTiss = String(guiaData.demonstrativo_pagamento?.tipo_pagamento_tiss || guiaData.situacao_guia || '').trim();",
  'origem tipoPagamento TISS'
)

required(
`      if (tipoPagamentoTiss === '2') {
        estadoPagamentoRecurso = calcularEstadoGuiaAposPagamentoRecurso(existingGuia, {`,
`      if (tipoPagamentoTiss === '2') {
        // Pagamento de recurso confirma recuperação financeira; não deve zerar
        // valor processado nem substituir tributos originalmente registrados na produção.
        updateData.valor_processado_guia = Number(existingGuia.valor_processado_guia) || 0;
        updateData.valor_tributos = Number(existingGuia.valor_tributos) || 0;
        estadoPagamentoRecurso = calcularEstadoGuiaAposPagamentoRecurso(existingGuia, {`,
  'preservar produção ao receber recurso'
)

required(
`          valor_liberado: Number(guiaData.valor_liberado_guia) || 0,
          valor_informado_guia: Number(guiaData.valor_informado_guia) || 0
        });`,
`          valor_liberado: Number(guiaData.valor_liberado_guia) || 0,
          valor_tributos: valorTributos,
          valor_informado_guia: Number(guiaData.valor_informado_guia) || 0
        });`,
  'tributos no histórico do recurso'
)

required(
  "            situacao_guia: tipoPagamento,",
  "            situacao_guia: getElementText(guia, 'situacaoGuia') || null,",
  'não sobrecarregar situação guia'
)

required(
`            demonstrativo_pagamento: {
              dados_bancarios: dadosBancarios,`,
`            demonstrativo_pagamento: {
              tipo_pagamento_tiss: tipoPagamento,
              dados_bancarios: dadosBancarios,`,
  'tipo pagamento em metadata'
)

required(
`          valorTotalInformado: 0,
          valorTotalGlosa: 0,
          valorTotalTributos: 0,`,
`          valorTotalInformado: 0,
          valorTotalLiberado: 0,
          valorTotalGlosa: 0,
          valorTotalTributos: 0,`,
  'resumo total liberado init'
)

required(
`        resumo.valorTotalInformado += parseMoney(getElementText(protocolo, 'valorInformado'));
        resumo.valorTotalGlosa += valorGlosaProtocolo;`,
`        resumo.valorTotalInformado += parseMoney(getElementText(protocolo, 'valorInformado'));
        resumo.valorTotalLiberado += valorLiberadoProtocolo;
        resumo.valorTotalGlosa += valorGlosaProtocolo;`,
  'resumo total liberado acumula'
)

required(
`    const { conciliacao, numeroProtocolo, numeroLote, totalGuias, valorTotalInformado, valorTotalGlosa, valorTotalTributos, dataPagamentoRealizada, numeroDemonstrativo, debitosCreditos, observacoes } = resumo;`,
`    const { conciliacao, numeroProtocolo, numeroLote, totalGuias, valorTotalInformado, valorTotalLiberado, valorTotalGlosa, valorTotalTributos, dataPagamentoRealizada, numeroDemonstrativo, debitosCreditos, observacoes } = resumo;`,
  'desestrutura total liberado'
)

required(
`      valor_liberado: valorPagoCalculado,
      debitos_creditos: debitosCreditos,
      data_pagamento: dataPagamentoRealizada,
      status_calculado: calcularStatusDemonstrativo({ valorInformado: valorTotalInformado, valorLiberado: valorPagoCalculado, valorGlosa: valorTotalGlosa })`,
`      valor_liberado: Number(valorTotalLiberado || 0),
      debitos_creditos: debitosCreditos,
      data_pagamento: dataPagamentoRealizada,
      status_calculado: calcularStatusDemonstrativo({ valorInformado: valorTotalInformado, valorLiberado: valorTotalLiberado, valorGlosa: valorTotalGlosa })`,
  'demonstrativo usa liberado do XML'
)

required(
`    const historicoExistente = conciliacao.historico_pagamentos || [];
    historicoExistente.push({
      data_processamento: now,
      data_pagamento: dataPagamentoRealizadaFinal,
      valor_pago: valorPagoCalculado,
      valor_glosa: valorTotalGlosa,
      valor_tributos: valorTotalTributos,
      total_guias_pagas: totalGuias,
      qtd_contas_original: qtdContasOriginal,
      arquivo: fileName,
      status: statusFinal
    });`,
`    const historicoExistente = Array.isArray(conciliacao.historico_pagamentos)
      ? [...conciliacao.historico_pagamentos]
      : [];
    const historicoAtual = {
      data_processamento: now,
      data_pagamento: dataPagamentoRealizadaFinal,
      valor_pago: Number(valorTotalLiberado || 0),
      valor_pago_total_conciliacao: valorPagoCalculado,
      valor_glosa: valorTotalGlosa,
      valor_tributos: valorTotalTributos,
      total_guias_pagas: totalGuias,
      qtd_contas_original: qtdContasOriginal,
      arquivo: fileName,
      numero_demonstrativo: numeroDemonstrativo || extrairNumeroDemonstrativo({ arquivo: fileName }),
      numero_protocolo: numeroProtocolo,
      numero_lote: numeroLote,
      status: statusFinal
    };
    const indiceHistorico = historicoExistente.findIndex(item =>
      String(item?.numero_demonstrativo || '') === String(historicoAtual.numero_demonstrativo || '') &&
      String(item?.numero_protocolo || '') === String(historicoAtual.numero_protocolo || '') &&
      String(item?.numero_lote || '') === String(historicoAtual.numero_lote || '') &&
      String(item?.data_pagamento || '') === String(historicoAtual.data_pagamento || '')
    );
    if (indiceHistorico >= 0) historicoExistente[indiceHistorico] = { ...historicoExistente[indiceHistorico], ...historicoAtual };
    else historicoExistente.push(historicoAtual);`,
  'histórico conciliação idempotente'
)

required(
  "        valor_tributos: valorTotalTributos,\n        data_pagamento_realizada: dataPagamentoRealizadaFinal || null,",
  "        valor_tributos: Number(metadata.totais_demonstrativos?.tributosOperadora || valorTotalTributos || 0),\n        data_pagamento_realizada: dataPagamentoRealizadaFinal || null,",
  'tributos acumulados únicos'
)

fs.writeFileSync(path, source)
console.log('Semântica TISS de recurso refinada.')
