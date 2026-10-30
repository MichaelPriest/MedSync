import fs from 'node:fs'

const relatoriosPath = 'src/pages/app/Relatorios.jsx'
const importadorPath = 'src/pages/app/ImportarDemonstrativo.jsx'

const replaceRequired = (source, search, replacement, label) => {
  if (!source.includes(search)) throw new Error(`Âncora ausente: ${label}`)
  return source.replace(search, replacement)
}

const _replaceRegexRequired = (source, regex, replacement, label) => {
  if (!regex.test(source)) throw new Error(`Âncora regex ausente: ${label}`)
  return source.replace(regex, replacement)
}

let rel = fs.readFileSync(relatoriosPath, 'utf8')

if (!rel.includes("from '../../utils/tissPagamento'")) {
  rel = replaceRequired(
    rel,
    "import { extrairNumeroDemonstrativo } from '../../utils/demonstrativoFinanceiro'",
    "import { extrairNumeroDemonstrativo } from '../../utils/demonstrativoFinanceiro'\nimport { calcularSaldoReceber, dataDentroPeriodo, obterDataEmissaoNotaFiscal } from '../../utils/tissPagamento'\nimport { gerarRelatorioAtendimentosBeneficiario } from '../../services/relatorioAtendimentoService'\nimport RelatorioAtendimentosBeneficiario from '../../components/relatorios/RelatorioAtendimentosBeneficiario'",
    'imports relatórios TISS'
  )
}

rel = replaceRequired(
  rel,
  "    { id: 'pagamentos_por_data', title: 'Pagamentos por Data', description: 'Lista detalhada de todos os pagamentos com data, lote e nota fiscal', icon: Calendar, color: 'blue', badge: 'NOVO' },",
  "    { id: 'pagamentos_por_data', title: 'Pagamentos por Data', description: 'Lista detalhada de todos os pagamentos com data, lote e nota fiscal', icon: Calendar, color: 'blue', badge: 'NOVO' },\n    { id: 'atendimentos_beneficiario', title: 'Atendimentos por Beneficiário', description: 'Histórico longitudinal completo do beneficiário usando a carteira como chave', icon: Users, color: 'indigo', badge: 'NOVO' },",
  'card atendimento beneficiário'
)

rel = replaceRequired(
  rel,
  "      case 'pagamentos_por_data': return data?.pagamentosPorData || []",
  "      case 'pagamentos_por_data': return data?.pagamentosPorData || []\n      case 'atendimentos_beneficiario': return data?.atendimentos || []",
  'export atendimento beneficiário'
)

rel = replaceRequired(
  rel,
  "      } else if (tipo === 'guias_aberto') {\n        processedData = await gerarRelatorioGuias(conciliacoes, 'guias_aberto')",
  "      } else if (tipo === 'atendimentos_beneficiario') {\n        processedData = await gerarRelatorioAtendimentosBeneficiario(supabase, tenantId)\n      } else if (tipo === 'guias_aberto') {\n        processedData = await gerarRelatorioGuias(conciliacoes, 'guias_aberto')",
  'geração atendimento beneficiário'
)

rel = replaceRequired(
  rel,
  "      case 'pagamentos_por_data': return <RelatorioPagamentosPorData data={previewData.data} periodo={periodoTexto} />",
  "      case 'pagamentos_por_data': return <RelatorioPagamentosPorData data={previewData.data} periodo={periodoTexto} />\n      case 'atendimentos_beneficiario': return <RelatorioAtendimentosBeneficiario data={previewData.data} />",
  'render atendimento beneficiário'
)

rel = replaceRequired(
  rel,
  `      const valorPagoBrutoOriginal = valorPagoBruto
      if (valorRecursoDeferido > 0) {
        valorPagoBruto = Math.min(valor, valorPagoBrutoOriginal + valorRecursoDeferido)
        const valorRecursoIncorporadoAoPago = valorPagoBruto - valorPagoBrutoOriginal
        valorPago += valorRecursoIncorporadoAoPago
      }

      const valorAberto = Math.max(0, valor - valorPagoBruto - valorGlosado)`,
  `      // Deferimento de recurso não é sinônimo de pagamento. O valor só entra
      // em valorPagoBruto quando houver pagamento efetivamente importado/registrado.
      const valorAberto = calcularSaldoReceber({
        valorApresentado: valor,
        valorPagoBruto,
        valorGlosaAceita,
        valorRecursado
      })`,
  'saldo a receber pagamentos'
)

rel = replaceRequired(
  rel,
  "        notaFiscal,\n        previsaoPagamento: c.data_pagamento,",
  "        notaFiscal,\n        dataEmissaoNotaFiscal: obterDataEmissaoNotaFiscal(c),\n        previsaoPagamento: c.data_pagamento,",
  'data emissão NF no pagamento'
)

rel = replaceRequired(
  rel,
  "    { key: 'notaFiscal', label: 'NF' },\n    { key: 'pagamentoReal', label: 'Data(s) Pagamento Real'",
  "    { key: 'notaFiscal', label: 'NF' },\n    { key: 'dataEmissaoNotaFiscal', label: 'Data Emissão NF', formatter: (v) => formatarDataRelatorio(v) },\n    { key: 'pagamentoReal', label: 'Data(s) Pagamento Real'",
  'coluna emissão NF pagamentos'
)

rel = replaceRequired(
  rel,
  "    { key: 'notaFiscal', label: 'Nota Fiscal' },\n    {\n      key: 'valorApresentado',",
  "    { key: 'notaFiscal', label: 'Nota Fiscal' },\n    { key: 'dataEmissaoNotaFiscal', label: 'Data Emissão Nota Fiscal', formatter: (v) => formatarDataRelatorio(v) },\n    {\n      key: 'valorApresentado',",
  'coluna emissão NF pagamentos por data'
)

rel = rel.replaceAll(
  "                notaFiscal: p.notaFiscal || 'N/A',\n",
  "                notaFiscal: p.notaFiscal || 'N/A',\n                dataEmissaoNotaFiscal: p.dataEmissaoNotaFiscal || null,\n"
)

rel = replaceRequired(
  rel,
  "      const inicio = filtros.dataRecebimentoInicio ? new Date(filtros.dataRecebimentoInicio) : null\n      const fim = filtros.dataRecebimentoFim ? new Date(filtros.dataRecebimentoFim) : null",
  "      const inicio = filtros.dataRecebimentoInicio ? normalizarDataRelatorio(filtros.dataRecebimentoInicio) : null\n      const fim = filtros.dataRecebimentoFim ? normalizarDataRelatorio(filtros.dataRecebimentoFim) : null",
  'normalização período pagamentos'
)

rel = replaceRequired(
  rel,
  "      if (dataRecebimentoInicio) query = query.gte('data_pagamento_realizada', dataRecebimentoInicio)\n      if (dataRecebimentoFim) query = query.lte('data_pagamento_realizada', dataRecebimentoFim)",
  "      // data_pagamento_realizada pode conter múltiplas datas. Para os relatórios\n      // de pagamento, o filtro é aplicado nas datas normalizadas após expandir os demonstrativos.\n      if (!['pagamentos', 'pagamentos_por_data'].includes(tipo)) {\n        if (dataRecebimentoInicio) query = query.gte('data_pagamento_realizada', dataRecebimentoInicio)\n        if (dataRecebimentoFim) query = query.lte('data_pagamento_realizada', dataRecebimentoFim)\n      }",
  'query período pagamentos'
)

rel = replaceRequired(
  rel,
  "        processedData = { pagamentosPorData, totalBrutoGeral, totalTributosOperadoraGeral, totalTributosNFGeral }",
  `        const pagamentosPorDataFiltrados = pagamentosPorData.filter(item => {
          if (!dataRecebimentoInicio && !dataRecebimentoFim) return true
          return dataDentroPeriodo(item.data, dataRecebimentoInicio || null, dataRecebimentoFim || null)
        })
        const totaisPeriodo = pagamentosPorDataFiltrados.reduce((acc, item) => {
          acc.totalBrutoGeral += Number(item.valorBruto) || 0
          acc.totalTributosOperadoraGeral += Number(item.tributosOperadora ?? item.valorTributos) || 0
          acc.totalTributosNFGeral += Number(item.tributosNF) || 0
          return acc
        }, { totalBrutoGeral: 0, totalTributosOperadoraGeral: 0, totalTributosNFGeral: 0 })
        processedData = { pagamentosPorData: pagamentosPorDataFiltrados, ...totaisPeriodo }`,
  'filtro final pagamentos por data'
)

fs.writeFileSync(relatoriosPath, rel)

let imp = fs.readFileSync(importadorPath, 'utf8')

if (!imp.includes("from '../../utils/tissPagamento'")) {
  imp = replaceRequired(
    imp,
    "import { calcularStatusDemonstrativo, extrairNumeroDemonstrativo, somarDemonstrativosUnicos, upsertDemonstrativo } from '../../utils/demonstrativoFinanceiro';",
    "import { calcularStatusDemonstrativo, extrairNumeroDemonstrativo, somarDemonstrativosUnicos, upsertDemonstrativo } from '../../utils/demonstrativoFinanceiro';\nimport { calcularEstadoGuiaAposPagamentoRecurso, classificarTipoPagamentoTiss, criarIndicesPagamentoTiss, localizarConciliacaoPagamentoTiss } from '../../utils/tissPagamento';",
    'imports importador TISS'
  )
}

imp = replaceRequired(
  imp,
  `  const conciliacoesPorProtocolo = {};
  for (const conc of todasConciliacoes || []) {
    if (conc.protocolo) {
      conciliacoesPorProtocolo[conc.protocolo] = conc;
    }
  }

  addLog(\`   📋 \${Object.keys(conciliacoesPorProtocolo).length} protocolos mapeados\`);`,
  `  const conciliacoesPorProtocolo = {};
  for (const conc of todasConciliacoes || []) {
    if (conc.protocolo) conciliacoesPorProtocolo[conc.protocolo] = conc;
  }

  const conciliacaoIds = (todasConciliacoes || []).map(item => item.id).filter(Boolean);
  let guiasIndice = [];
  if (conciliacaoIds.length > 0) {
    const { data: guiasMapeamento, error: guiasMapeamentoError } = await supabase
      .from('guias_tiss')
      .select('id, conciliacao_id, numero_guia_prestador, numero_guia_operadora, numero_carteira')
      .in('conciliacao_id', conciliacaoIds);
    if (guiasMapeamentoError) throw guiasMapeamentoError;
    guiasIndice = guiasMapeamento || [];
  }
  const indicesPagamentoTiss = criarIndicesPagamentoTiss(todasConciliacoes || [], guiasIndice);

  addLog(\`   📋 \${Object.keys(conciliacoesPorProtocolo).length} protocolos de faturamento mapeados | \${guiasIndice.length} guias indexadas\`);`,
  'índices TISS importador'
)

imp = replaceRequired(
  imp,
  `        const conciliacao = conciliacoesPorProtocolo[numeroProtocolo];
        const numeroLoteXml = getElementText(protocolo, 'numeroLote');
        const numeroLote = conciliacao?.numero_lote || numeroLoteXml;
        
        if (!conciliacao) {
          addLog(\`         ⚠️ Lote \${numeroLote} (Protocolo: \${numeroProtocolo}) não encontrado\`, 'warning');
          continue;
        }`,
  `        const numeroLoteXml = getElementText(protocolo, 'numeroLote');
        const guiasXmlVinculo = getElementsByLocalName(protocolo, 'guiasDoLote');
        const tiposPagamento = [...new Set(guiasXmlVinculo.map(guia => getElementText(guia, 'tipoPagamento')).filter(Boolean))];
        const tipoPagamentoProtocolo = tiposPagamento.length === 1 ? tiposPagamento[0] : (tiposPagamento.includes('2') ? '2' : tiposPagamento[0] || '');
        const vinculoPagamento = localizarConciliacaoPagamentoTiss({
          tipoPagamento: tipoPagamentoProtocolo,
          numeroProtocolo,
          numeroLote: numeroLoteXml,
          guias: guiasXmlVinculo.map(guia => ({
            numeroGuiaPrestador: getElementText(guia, 'numeroGuiaPrestador'),
            numeroGuiaOperadora: getElementText(guia, 'numeroGuiaOperadora')
          })),
          indices: indicesPagamentoTiss
        });
        const conciliacao = vinculoPagamento.conciliacao;
        const numeroLote = conciliacao?.numero_lote || numeroLoteXml;
        const classificacaoPagamento = classificarTipoPagamentoTiss(tipoPagamentoProtocolo);

        if (!conciliacao) {
          addLog(\`         ⚠️ Lote \${numeroLote} | Protocolo demonstrativo \${numeroProtocolo} | \${classificacaoPagamento.label}: conciliação não encontrada (\${vinculoPagamento.criterio})\`, 'warning');
          continue;
        }
        addLog(\`         🔗 Lote \${numeroLote}: \${classificacaoPagamento.label} vinculado por \${vinculoPagamento.criterio}\`);`,
  'vínculo protocolo/lote recurso'
)

imp = replaceRequired(
  imp,
  "    const valorTributos = Number(guiaData.valor_tributos) || 0;\n    \n    if (existingGuia) {",
  "    const valorTributos = Number(guiaData.valor_tributos) || 0;\n    const tipoPagamentoTiss = String(guiaData.situacao_guia || '').trim();\n    let estadoPagamentoRecurso = null;\n    \n    if (existingGuia) {",
  'estado recurso salvarGuia'
)

imp = replaceRequired(
  imp,
  `        valor_processado_guia: Number(guiaData.valor_processado_guia) || 0,
      };`,
  `        valor_processado_guia: Number(guiaData.valor_processado_guia) || 0,
      };

      if (tipoPagamentoTiss === '2') {
        estadoPagamentoRecurso = calcularEstadoGuiaAposPagamentoRecurso(existingGuia, {
          numero_demonstrativo: guiaData.numero_demonstrativo,
          numero_protocolo: guiaData.numero_protocolo,
          numero_guia_prestador: guiaData.numero_guia_prestador,
          data_pagamento: dataPagamentoReal,
          valor_pago: Number(guiaData.valor_pago_guia) || Number(guiaData.valor_liberado_guia) || 0,
          valor_liberado: Number(guiaData.valor_liberado_guia) || 0,
          valor_informado_guia: Number(guiaData.valor_informado_guia) || 0
        });
        updateData.valor_pago_guia = estadoPagamentoRecurso.valorPagoGuia;
        updateData.valor_liberado_guia = estadoPagamentoRecurso.valorLiberadoGuia;
        updateData.valor_glosa_guia = estadoPagamentoRecurso.valorGlosaGuia;
        updateData.valor_recurso_deferido = estadoPagamentoRecurso.valorRecursoDeferido;
      }`,
  'cálculo aditivo recurso guia'
)

imp = replaceRequired(
  imp,
  "      const metadataAtualizada = { ...(existingGuia.metadata || {}) };\n      if (!metadataAtualizada.historico_demonstrativos) metadataAtualizada.historico_demonstrativos = [];",
  "      const metadataAtualizada = { ...(existingGuia.metadata || {}) };\n      if (estadoPagamentoRecurso) metadataAtualizada.pagamentos_recurso = estadoPagamentoRecurso.pagamentosRecurso;\n      if (!metadataAtualizada.historico_demonstrativos) metadataAtualizada.historico_demonstrativos = [];",
  'metadata pagamento recurso'
)

imp = imp.replaceAll(
  "          numero_protocolo: guiaData.numero_protocolo || null,\n",
  "          numero_protocolo: guiaData.numero_protocolo || null,\n          tipo_pagamento_tiss: tipoPagamentoTiss || null,\n"
)

imp = replaceRequired(
  imp,
  ".select('id, valor_pago_guia, valor_liberado_guia, valor_glosa_guia, valor_informado_guia, status_conciliacao')",
  ".select('id, valor_pago_guia, valor_liberado_guia, valor_glosa_guia, valor_informado_guia, status_conciliacao, valor_recurso_deferido, valor_recurso_indeferido')",
  'totais guias com recurso'
)

imp = replaceRequired(
  imp,
  "      const guiasComGlosa = todasGuiasLote.filter(g => {",
  "      const totalGlosaGuias = Number(todasGuiasLote.reduce((sum, guia) => sum + (Number(guia.valor_glosa_guia) || 0), 0).toFixed(2));\n      const totalRecursoDeferidoGuias = Number(todasGuiasLote.reduce((sum, guia) => sum + (Number(guia.valor_recurso_deferido) || 0), 0).toFixed(2));\n      const totalRecursoIndeferidoGuias = Number(todasGuiasLote.reduce((sum, guia) => sum + (Number(guia.valor_recurso_indeferido) || 0), 0).toFixed(2));\n\n      const guiasComGlosa = todasGuiasLote.filter(g => {",
  'totais recurso conciliação'
)

imp = replaceRequired(
  imp,
  "        valor_glosa: valorTotalGlosa,\n        valor_tributos: valorTotalTributos,",
  "        valor_glosa: typeof totalGlosaGuias === 'number' ? totalGlosaGuias : valorTotalGlosa,\n        valor_recurso_deferido: typeof totalRecursoDeferidoGuias === 'number' ? totalRecursoDeferidoGuias : (Number(conciliacao.valor_recurso_deferido) || 0),\n        valor_recurso_indeferido: typeof totalRecursoIndeferidoGuias === 'number' ? totalRecursoIndeferidoGuias : (Number(conciliacao.valor_recurso_indeferido) || 0),\n        valor_tributos: valorTotalTributos,",
  'persistir totais recurso conciliação'
)

fs.writeFileSync(importadorPath, imp)
console.log('Patch TISS/relatórios v2 aplicado com sucesso.')
