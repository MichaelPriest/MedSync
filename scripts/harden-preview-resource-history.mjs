import fs from 'node:fs'

const path = 'src/pages/app/ImportarDemonstrativo.jsx'
let source = fs.readFileSync(path, 'utf8')

const required = (search, replacement, label) => {
  if (!source.includes(search)) throw new Error(`Âncora ausente: ${label}`)
  source = source.replace(search, replacement)
}

required(
`      const historicoExistente = existingGuia.historico_pagamentos || [];
      historicoExistente.push({
        data_pagamento: dataPagamentoReal,
        valor_liberado: Number(guiaData.valor_liberado_guia) || 0,
        valor_glosa: Number(guiaData.valor_glosa_guia) || 0,
        valor_pago: Number(guiaData.valor_pago_guia) || 0,
        valor_tributos: valorTributos,
        numero_demonstrativo: guiaData.numero_demonstrativo || null,
        numero_protocolo: guiaData.numero_protocolo || null,
        data_processamento: now,
        observacao: observacaoAdicional || null
      });
      updateData.historico_pagamentos = historicoExistente;`,
`      const historicoExistente = Array.isArray(existingGuia.historico_pagamentos)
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
      updateData.historico_pagamentos = historicoExistente;`,
  'histórico de pagamento idempotente'
)

required(
`    } else {
      const historicoInicial = [];`,
`    } else {
      if (tipoPagamentoTiss === '2') {
        console.warn('Pagamento de recurso ignorado porque a guia original não foi encontrada', {
          numeroGuiaPrestador: guiaData.numero_guia_prestador,
          numeroGuiaOperadora: guiaData.numero_guia_operadora,
          numeroDemonstrativo: guiaData.numero_demonstrativo,
          numeroProtocolo: guiaData.numero_protocolo,
          conciliacaoId: guiaData.conciliacao_id
        });
        return null;
      }

      const historicoInicial = [];`,
  'não criar guia nova por recurso'
)

fs.writeFileSync(path, source)
console.log('Histórico TISS e criação de guia de recurso endurecidos.')
