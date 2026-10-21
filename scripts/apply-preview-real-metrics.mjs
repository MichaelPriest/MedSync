import fs from 'node:fs'

const path = 'src/pages/app/Relatorios.jsx'
let source = fs.readFileSync(path, 'utf8')
const required = (search, replacement, label) => {
  if (!source.includes(search)) throw new Error(`Âncora ausente: ${label}`)
  source = source.replace(search, replacement)
}

if (!source.includes("from '../../utils/financeMetrics'")) {
  required(
    "import { extrairNumeroDemonstrativo } from '../../utils/demonstrativoFinanceiro'",
    "import { extrairNumeroDemonstrativo } from '../../utils/demonstrativoFinanceiro'\nimport { agruparPendenciasPorConvenio, calcularDiasAtraso, calcularPerformanceConvenio, calcularProjecaoMensal, calcularScoreFinanceiro, calcularValorEmAberto, gerarAlertasFinanceiros, obterDataVencimento } from '../../utils/financeMetrics'",
    'import financeMetrics'
  )
}

required(
`      const pagamentosAberto = conciliacoes?.filter(c => c.status === 'pendente' || c.status === 'processada') || []
      const totalPagamentosAberto = pagamentosAberto.reduce((s, c) => s + ((c.valor_cobrado || 0) - (c.valor_pago || 0)), 0)
      const listaPendencias = Object.entries(pagamentosAberto.reduce((acc, c) => {
        const conv = c.convenios?.nome || 'N/A'
        acc[conv] = (acc[conv] || 0) + ((c.valor_cobrado || 0) - (c.valor_pago || 0))
        return acc
      }, {})).map(([convenio, valor]) => ({ convenio, valor, diasAtraso: Math.floor(Math.random() * 60) + 1, status: valor > 50000 ? 'critico' : valor > 10000 ? 'alerta' : 'normal' }))

      const vencendo7dias = listaPendencias.filter(p => p.diasAtraso <= 7).reduce((s, p) => s + p.valor, 0)
      const vencidos = listaPendencias.filter(p => p.diasAtraso > 30).reduce((s, p) => s + p.valor, 0)`,
`      const agora = new Date()
      const pagamentosAberto = conciliacoes?.filter(c => calcularValorEmAberto(c) > 0) || []
      const totalPagamentosAberto = pagamentosAberto.reduce((s, c) => s + calcularValorEmAberto(c), 0)
      const listaPendencias = agruparPendenciasPorConvenio(pagamentosAberto, agora)

      const vencendo7dias = pagamentosAberto.filter((c) => {
        const vencimento = obterDataVencimento(c)
        if (!vencimento) return false
        const dataVencimento = new Date(`\${String(vencimento).slice(0, 10)}T00:00:00`)
        const hoje = new Date(agora)
        hoje.setHours(0, 0, 0, 0)
        const dias = Math.ceil((dataVencimento.getTime() - hoje.getTime()) / (24 * 60 * 60 * 1000))
        return dias >= 0 && dias <= 7
      }).reduce((s, c) => s + calcularValorEmAberto(c), 0)
      const vencidos = pagamentosAberto.filter(c => calcularDiasAtraso(c, agora) > 0).reduce((s, c) => s + calcularValorEmAberto(c), 0)`,
    'pendências dashboard'
)

required(
`      const financeiroData = {
        faturamento: { total: totalFaturado, recebido: totalRecebido, pendente: totalPendente, tributos: totalTributosGeral, evolucao: evolucaoMensal, porConvenio: porConvenioArray },
        glosas: { total: totalGlosasAberto, taxa: totalFaturado > 0 ? (totalGlosasAberto / totalFaturado) * 100 : 0, comRecurso: totalGlosasComRecurso, semRecurso: totalGlosasAberto - totalGlosasComRecurso, listaGlosas },
        pagamentos: { totalAberto: totalPagamentosAberto, vencendo7dias, vencidos, maiorPendencia: listaPendencias.sort((a, b) => b.valor - a.valor)[0]?.convenio || 'N/A', listaPendencias },
        recursos: { quantidade: recursosAberto.length, totalAguardando: totalRecursosAberto, maiorTempo: Math.max(...recursosAberto.map(r => Math.floor((new Date() - new Date(r.data_abertura)) / (1000 * 60 * 60 * 24))), 0), listaRecursos },
        guias: { porTipo: [], tipos: [{ nome: 'SP-SADT' }, { nome: 'Resumo Internação' }, { nome: 'Consulta' }, { nome: 'Internação' }] },
        radarFaturamento: 85, radarEficiencia: 70, radarGlosas: 45, radarRecursos: 60, radarPagamentos: 75, radarProdutividade: 80,
        scoreGlobal: 78, metaMes: 150000, realizadoMes: 135000, percentualMeta: 90, projecao: 180000,
        metaRealizado: [
          { mes: 'Jan', meta: 100000, realizado: 85000 },
          { mes: 'Fev', meta: 110000, realizado: 95000 },
          { mes: 'Mar', meta: 120000, realizado: 130000 },
          { mes: 'Abr', meta: 130000, realizado: 125000 },
          { mes: 'Mai', meta: 140000, realizado: 135000 },
          { mes: 'Jun', meta: 150000, realizado: 140000 }
        ],
        alertas: [
          { tipo: 'warning', mensagem: 'Taxa de glosa acima de 10% no convênio Unimed', sugestao: 'Revisar os motivos de glosa e ajustar os procedimentos.' },
          { tipo: 'danger', mensagem: 'Mais de 30 dias sem pagamento de 3 conciliações', sugestao: 'Entrar em contato com a operadora para regularizar.' },
          { tipo: 'info', mensagem: 'O recurso protocolado em 15/05 está em análise há 20 dias', sugestao: 'Verificar andamento no sistema da operadora.' }
        ]
      }`,
`      const taxaGlosaFinanceira = totalFaturado > 0 ? (totalGlosasAberto / totalFaturado) * 100 : 0
      const taxaRecebimento = totalFaturado > 0 ? (totalRecebido / totalFaturado) * 100 : 0
      const taxaAtraso = totalFaturado > 0 ? (vencidos / totalFaturado) * 100 : 0
      const totalRecursosDeferidos = recursos.reduce((s, r) => s + (Number(r.valor_deferido) || 0), 0)
      const totalRecursosSolicitados = recursos.reduce((s, r) => s + (Number(r.valor_solicitado) || 0), 0)
      const taxaRecuperacaoRecursos = totalRecursosSolicitados > 0 ? (totalRecursosDeferidos / totalRecursosSolicitados) * 100 : 0
      const conciliadas = (conciliacoes || []).filter(c => ['conciliada', 'conciliada_com_glosa'].includes(c.status)).length
      const taxaConclusao = (conciliacoes || []).length > 0 ? (conciliadas / conciliacoes.length) * 100 : 0
      const realizadoMes = evolucaoMensal.at(-1)?.valor || 0
      const metaMes = Number(tenantAtual?.configuracoes?.meta_faturamento_mensal || 0)
      const percentualMeta = metaMes > 0 ? (realizadoMes / metaMes) * 100 : 0
      const projecao = calcularProjecaoMensal(realizadoMes, agora)
      const scoreGlobal = calcularScoreFinanceiro({ faturado: totalFaturado, recebido: totalRecebido, glosas: totalGlosasAberto, atrasado: vencidos, recursosAbertos: recursosAberto.length })
      const alertas = gerarAlertasFinanceiros({ taxaGlosa: taxaGlosaFinanceira, pendencias: listaPendencias, recursos: listaRecursos })
      if (metaMes <= 0) alertas.push({ tipo: 'info', mensagem: 'Meta mensal de faturamento não configurada.', sugestao: 'Configure a meta da organização para habilitar o indicador de atingimento.' })

      const financeiroData = {
        faturamento: { total: totalFaturado, recebido: totalRecebido, pendente: totalPendente, tributos: totalTributosGeral, evolucao: evolucaoMensal, porConvenio: porConvenioArray },
        glosas: { total: totalGlosasAberto, taxa: taxaGlosaFinanceira, comRecurso: totalGlosasComRecurso, semRecurso: totalGlosasAberto - totalGlosasComRecurso, listaGlosas },
        pagamentos: { totalAberto: totalPagamentosAberto, vencendo7dias, vencidos, maiorPendencia: listaPendencias[0]?.convenio || 'N/A', listaPendencias },
        recursos: { quantidade: recursosAberto.length, totalAguardando: totalRecursosAberto, maiorTempo: Math.max(...recursosAberto.map(r => Math.floor((new Date() - new Date(r.data_abertura)) / (1000 * 60 * 60 * 24))), 0), listaRecursos },
        guias: { porTipo: [], tipos: [{ nome: 'SP-SADT' }, { nome: 'Resumo Internação' }, { nome: 'Consulta' }, { nome: 'Internação' }] },
        radarFaturamento: metaMes > 0 ? Math.min(100, percentualMeta) : 0,
        radarEficiencia: Math.min(100, taxaRecebimento),
        radarGlosas: Math.max(0, 100 - taxaGlosaFinanceira),
        radarRecursos: Math.min(100, taxaRecuperacaoRecursos),
        radarPagamentos: Math.max(0, 100 - taxaAtraso),
        radarProdutividade: Math.min(100, taxaConclusao),
        scoreGlobal,
        metaMes,
        realizadoMes,
        percentualMeta,
        projecao,
        metaRealizado: evolucaoMensal.map(item => ({ mes: item.mes, meta: metaMes || 0, realizado: item.valor })),
        alertas
      }`,
    'KPIs dashboard'
)

required(
`        processedData = { total, totalTributos, porUnidade, porConvenio, detalhes: detalhesArray, quantidade: conciliacoes?.length || 0, ticketMedio, crescimento: 12.5, evolucaoMensal }`,
`        const valorAtual = evolucaoMensal.at(-1)?.valor || 0
        const valorAnterior = evolucaoMensal.at(-2)?.valor || 0
        const crescimento = valorAnterior > 0 ? ((valorAtual - valorAnterior) / valorAnterior) * 100 : 0
        processedData = { total, totalTributos, porUnidade, porConvenio, detalhes: detalhesArray, quantidade: conciliacoes?.length || 0, ticketMedio, crescimento, evolucaoMensal }`,
    'crescimento real'
)

required(
`        const pagamentosAberto = conciliacoes?.filter(c => c.status !== 'conciliada' && c.status !== 'conciliada_com_glosa') || []
        const totalPendente = pagamentosAberto.reduce((s, c) => s + ((c.valor_cobrado || 0) - (c.valor_pago || 0)), 0)
        const porConvenio = {}
        pagamentosAberto.forEach(c => {
          const conv = c.convenios?.nome || 'N/A'
          porConvenio[conv] = (porConvenio[conv] || 0) + ((c.valor_cobrado || 0) - (c.valor_pago || 0))
        })
        const detalhesPendencias = Object.entries(porConvenio).map(([convenio, valor]) => ({
          convenio,
          valorPendente: valor,
          diasAtraso: Math.floor(Math.random() * 60) + 1,
          status: valor > 50000 ? 'critico' : valor > 10000 ? 'alerta' : 'normal'
        }))
        processedData = {
          totalPendente,
          porConvenio,
          detalhesPendencias,
          quantidadeAtrasadas: pagamentosAberto.length,
          ticketMedioPendente: totalPendente / (pagamentosAberto.length || 1)
        }`,
`        const pagamentosAberto = conciliacoes?.filter(c => calcularValorEmAberto(c) > 0) || []
        const agrupadas = agruparPendenciasPorConvenio(pagamentosAberto, new Date())
        const totalPendente = agrupadas.reduce((s, item) => s + item.valor, 0)
        const porConvenio = Object.fromEntries(agrupadas.map(item => [item.convenio, item.valor]))
        const detalhesPendencias = agrupadas.map(item => ({ convenio: item.convenio, valorPendente: item.valor, diasAtraso: item.diasAtraso, status: item.status }))
        processedData = {
          totalPendente,
          porConvenio,
          detalhesPendencias,
          quantidadeAtrasadas: pagamentosAberto.filter(c => calcularDiasAtraso(c, new Date()) > 0).length,
          ticketMedioPendente: totalPendente / (pagamentosAberto.length || 1)
        }`,
    'inadimplência real'
)

required(
`          if (!porConvenio[conv]) porConvenio[conv] = { faturamento: 0, quantidade: 0, glosa: 0, tributos: 0 }
          porConvenio[conv].faturamento += c.valor_cobrado || 0
          porConvenio[conv].quantidade += 1
          porConvenio[conv].tributos += c.valor_tributos || 0`,
`          if (!porConvenio[conv]) porConvenio[conv] = { faturamento: 0, recebido: 0, quantidade: 0, glosa: 0, tributos: 0, valorAtrasado: 0 }
          porConvenio[conv].faturamento += c.valor_cobrado || 0
          porConvenio[conv].recebido += c.valor_pago || 0
          porConvenio[conv].quantidade += 1
          porConvenio[conv].tributos += c.valor_tributos || 0
          if (calcularDiasAtraso(c, new Date()) > 0) porConvenio[conv].valorAtrasado += calcularValorEmAberto(c)`,
    'base performance convênio'
)

required(
`          performance: Math.random() * 30 + 70
        })).sort((a, b) => b.faturamento - a.faturamento)`,
`          performance: calcularPerformanceConvenio(d)
        })).sort((a, b) => b.performance - a.performance || b.faturamento - a.faturamento)`,
    'performance determinística'
)

fs.writeFileSync(path, source)
console.log('Métricas reais aplicadas ao relatório.')
