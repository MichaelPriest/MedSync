from pathlib import Path


def replace_once(text: str, old: str, new: str, label: str) -> str:
    count = text.count(old)
    if count != 1:
        raise RuntimeError(f'{label}: expected exactly 1 anchor, found {count}')
    return text.replace(old, new, 1)

path = Path('src/pages/app/ImportarDemonstrativo.jsx')
text = path.read_text(encoding='utf-8')

old_guide_history = r'''      const historicoExistente = Array.isArray(existingGuia.historico_pagamentos)
        ? [...existingGuia.historico_pagamentos]
        : [];
      const novoHistoricoPagamento = {
        data_pagamento: dataPagamentoReal,
        valor_liberado: Number(guiaData.valor_liberado_guia) || 0,
        valor_glosa: Number(guiaData.valor_glosa_guia) || 0,
        valor_pago: Number(guiaData.valor_pago_guia) || 0,
        valor_tributos: valorTributos,
        numero_demonstrativo: guiaData.numero_demonstrativo || null,
        numero_protocolo: guiaData.numero_protocolo || null,
        tipo_pagamento_tiss: tipoPagamentoTiss || null,
        data_processamento: now,
        observacao: observacaoAdicional || null
      };
      const indiceHistorico = historicoExistente.findIndex(item =>
        String(item?.numero_demonstrativo || '') === String(novoHistoricoPagamento.numero_demonstrativo || '') &&
        String(item?.numero_protocolo || '') === String(novoHistoricoPagamento.numero_protocolo || '') &&
        String(item?.data_pagamento || '') === String(novoHistoricoPagamento.data_pagamento || '') &&
        String(item?.tipo_pagamento_tiss || '') === String(novoHistoricoPagamento.tipo_pagamento_tiss || '')
      );
      if (indiceHistorico >= 0) historicoExistente[indiceHistorico] = { ...historicoExistente[indiceHistorico], ...novoHistoricoPagamento };
      else historicoExistente.push(novoHistoricoPagamento);
      updateData.historico_pagamentos = historicoExistente;'''

new_guide_history = r'''      const historicoExistente = Array.isArray(existingGuia.historico_pagamentos)
        ? [...existingGuia.historico_pagamentos]
        : [];
      const novoHistoricoPagamento = {
        data_pagamento: dataPagamentoReal,
        data_emissao: guiaData.data_emissao || null,
        numero_lote: guiaData.numero_lote || null,
        guias_movimento: [guiaData.numero_guia_prestador].filter(Boolean),
        valor_liberado: Number(guiaData.valor_liberado_guia) || 0,
        valor_glosa: Number(guiaData.valor_glosa_guia) || 0,
        valor_pago: Number(guiaData.valor_pago_guia) || 0,
        valor_tributos: valorTributos,
        numero_demonstrativo: guiaData.numero_demonstrativo || null,
        numero_protocolo: guiaData.numero_protocolo || null,
        tipo_pagamento_tiss: tipoPagamentoTiss || null,
        arquivo: guiaData.demonstrativo_pagamento?.arquivo || null,
        data_processamento: now,
        observacao: observacaoAdicional || null
      };
      // Um movimento corrente por guia. Reimportações/reemissões são atualizadas
      // e versões anteriores ficam aninhadas em historico_versoes.
      updateData.historico_pagamentos = upsertDemonstrativo(
        historicoExistente,
        novoHistoricoPagamento
      );'''
text = replace_once(text, old_guide_history, new_guide_history, 'guide payment history upsert')

old_conc_history = r'''    const historicoExistente = Array.isArray(conciliacao.historico_pagamentos)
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
      tipo_pagamento_tiss: Array.isArray(tiposPagamentoTiss) && tiposPagamentoTiss.length === 1 ? tiposPagamentoTiss[0] : null,
      tipos_pagamento_tiss: Array.isArray(tiposPagamentoTiss) ? tiposPagamentoTiss : [],
      status: statusFinal
    };
    const indiceHistorico = historicoExistente.findIndex(item =>
      String(item?.numero_demonstrativo || '') === String(historicoAtual.numero_demonstrativo || '') &&
      String(item?.numero_protocolo || '') === String(historicoAtual.numero_protocolo || '') &&
      String(item?.numero_lote || '') === String(historicoAtual.numero_lote || '') &&
      String(item?.data_pagamento || '') === String(historicoAtual.data_pagamento || '')
    );
    if (indiceHistorico >= 0) historicoExistente[indiceHistorico] = { ...historicoExistente[indiceHistorico], ...historicoAtual };
    else historicoExistente.push(historicoAtual);'''

new_conc_history = r'''    const historicoExistente = Array.isArray(conciliacao.historico_pagamentos)
      ? [...conciliacao.historico_pagamentos]
      : [];
    const historicoAtual = {
      data_processamento: now,
      data_pagamento: dataPagamentoRealizadaFinal,
      data_emissao: dataEmissaoDemonstrativo || null,
      guias_movimento: Array.isArray(guiasMovimento) ? guiasMovimento : [],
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
      tipo_pagamento_tiss: Array.isArray(tiposPagamentoTiss) && tiposPagamentoTiss.length === 1 ? tiposPagamentoTiss[0] : null,
      tipos_pagamento_tiss: Array.isArray(tiposPagamentoTiss) ? tiposPagamentoTiss : [],
      status: statusFinal
    };
    const historicoAtualizado = upsertDemonstrativo(historicoExistente, historicoAtual);'''
text = replace_once(text, old_conc_history, new_conc_history, 'conciliation payment history upsert')

text = replace_once(
    text,
    '        historico_pagamentos: historicoExistente,',
    '        historico_pagamentos: historicoAtualizado,',
    'conciliation history update payload'
)

path.write_text(text, encoding='utf-8')
print('Import history upsert patch applied successfully.')
