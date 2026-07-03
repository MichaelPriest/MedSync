// =============================================
// ARQUIVO: components/PDFTemplates.jsx (ATUALIZADO)
// =============================================
import React from 'react'

// =============================================
// FUNÇÃO AUXILIAR: Formatar Mês/Ano
// =============================================
const formatarMesAno = (competencia) => {
  if (!competencia || competencia === 'Desconhecido') return competencia || 'Desconhecido'
  
  const partes = competencia.split('/')
  if (partes.length === 2) {
    const mes = parseInt(partes[0])
    const ano = partes[1]
    const meses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 
                   'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
    return `${meses[mes - 1]}/${ano}`
  }
  return competencia
}

// =============================================
// FUNÇÃO: Formatar Data
// =============================================
const formatarData = (data) => {
  if (!data) return 'N/A'
  const date = new Date(data)
  return date.toLocaleDateString('pt-BR')
}

// =============================================
// FUNÇÃO: Calcular Dias para Vencimento
// =============================================
const calcularDiasVencimento = (dataPrevisao) => {
  if (!dataPrevisao) return null
  const hoje = new Date()
  const diffTime = new Date(dataPrevisao) - hoje
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  return diffDays
}

// =============================================
// FUNÇÃO: Agrupar dados hierarquicamente
// =============================================
const agruparDados = (data, indiceValor, indiceData) => {
  const dadosAgrupados = {}
  const totaisPorCompetencia = {}
  const totaisPorUnidade = {}
  const totaisPorConvenio = {}
  let totalGeral = 0
  let totalRegistros = 0
  let totalAtendimentos = 0

  data.forEach(item => {
    // Extrair dados
    const unidade = item.unidades?.nome || 'Sem Unidade'
    const convenio = item.convenios?.nome || 'Sem Convênio'
    
    // Obter valor baseado no índice
    let valor = 0
    if (indiceValor === 'valor_cobrado') valor = item.valor_cobrado || 0
    else if (indiceValor === 'valor') valor = item.valor || 0
    else if (indiceValor === 'valor_solicitado') valor = item.valor_solicitado || 0
    else valor = item.valor_cobrado || item.valor || 0

    // Obter quantidade de atendimentos
    const atendimentos = item.quantidade_atendimentos || item.qtd_atendimentos || item.atendimentos || 0

    // Obter data de competência
    let competencia = 'Desconhecido'
    const dataCompetencia = item.data_competencia || item.created_at
    
    if (dataCompetencia) {
      const date = new Date(dataCompetencia)
      const mes = String(date.getMonth() + 1).padStart(2, '0')
      const ano = date.getFullYear()
      competencia = `${mes}/${ano}`
    }

    // Agrupar por Competência → Unidade → Convênio
    if (!dadosAgrupados[competencia]) {
      dadosAgrupados[competencia] = {}
    }
    if (!dadosAgrupados[competencia][unidade]) {
      dadosAgrupados[competencia][unidade] = {}
    }
    if (!dadosAgrupados[competencia][unidade][convenio]) {
      dadosAgrupados[competencia][unidade][convenio] = {
        totalRegistros: 0,
        totalValor: 0,
        totalAtendimentos: 0,
        itens: []
      }
    }

    dadosAgrupados[competencia][unidade][convenio].totalRegistros += 1
    dadosAgrupados[competencia][unidade][convenio].totalValor += valor
    dadosAgrupados[competencia][unidade][convenio].totalAtendimentos += atendimentos
    dadosAgrupados[competencia][unidade][convenio].itens.push(item)

    // Totais por competência
    if (!totaisPorCompetencia[competencia]) {
      totaisPorCompetencia[competencia] = { valor: 0, registros: 0, atendimentos: 0 }
    }
    totaisPorCompetencia[competencia].valor += valor
    totaisPorCompetencia[competencia].registros += 1
    totaisPorCompetencia[competencia].atendimentos += atendimentos

    // Totais por unidade
    if (!totaisPorUnidade[unidade]) {
      totaisPorUnidade[unidade] = { valor: 0, registros: 0, atendimentos: 0 }
    }
    totaisPorUnidade[unidade].valor += valor
    totaisPorUnidade[unidade].registros += 1
    totaisPorUnidade[unidade].atendimentos += atendimentos

    // Totais por convênio
    if (!totaisPorConvenio[convenio]) {
      totaisPorConvenio[convenio] = { valor: 0, registros: 0, atendimentos: 0 }
    }
    totaisPorConvenio[convenio].valor += valor
    totaisPorConvenio[convenio].registros += 1
    totaisPorConvenio[convenio].atendimentos += atendimentos

    totalGeral += valor
    totalRegistros += 1
    totalAtendimentos += atendimentos
  })

  return {
    dadosAgrupados,
    totaisPorCompetencia,
    totaisPorUnidade,
    totaisPorConvenio,
    totalGeral,
    totalRegistros,
    totalAtendimentos
  }
}

// =============================================
// TEMPLATE: Relatório de Glosas
// =============================================
export const TemplateGlosasPDF = ({ data, periodo, tenant, unidade }) => {
  const agrupado = agruparDados(data, 'valor', 'data_competencia')
  const { dadosAgrupados, totaisPorCompetencia, totaisPorUnidade, totaisPorConvenio, totalGeral, totalRegistros, totalAtendimentos } = agrupado

  const getStatusBadge = (status) => {
    const styles = {
      pendente: 'badge-pendente',
      em_recurso: 'badge-em_recurso',
      deferida: 'badge-deferida',
      indeferida: 'badge-indeferida',
      cancelada: 'badge-cancelada'
    }
    return styles[status] || 'badge-pendente'
  }

  const labels = {
    pendente: 'Pendente',
    em_recurso: 'Em Recurso',
    deferida: 'Deferida',
    indeferida: 'Indeferida',
    cancelada: 'Cancelada'
  }

  const competenciasOrdenadas = Object.keys(dadosAgrupados).sort((a, b) => {
    const [mesA, anoA] = a.split('/').map(Number)
    const [mesB, anoB] = b.split('/').map(Number)
    if (anoA !== anoB) return anoB - anoA
    return mesB - mesA
  })

  let conteudoTabela = competenciasOrdenadas.map(competencia => {
    const unidades = Object.keys(dadosAgrupados[competencia]).sort()
    
    let conteudoUnidades = unidades.map(unidade => {
      const convenios = Object.keys(dadosAgrupados[competencia][unidade]).sort()
      
      let conteudoConvenios = convenios.map(convenio => {
        const { totalRegistros: qtd, totalValor, totalAtendimentos: qtdAtendimentos, itens } = dadosAgrupados[competencia][unidade][convenio]
        
        let linhasTabela = itens.map(item => `
          <tr>
            <td>${item.numero_lote || 'N/A'}</td>
            <td>${formatarData(item.data_competencia || item.created_at)}</td>
            <td>${item.codigo_glosa || 'N/A'}</td>
            <td>${item.descricao || item.motivo || 'Sem descrição'}</td>
            <td class="text-center">${item.quantidade_atendimentos || item.qtd_atendimentos || item.atendimentos || 0}</td>
            <td class="text-right">R$ ${(item.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
            <td class="text-center"><span class="badge ${getStatusBadge(item.status)}">${labels[item.status] || item.status || 'Pendente'}</span></td>
          </tr>
        `).join('')

        return `
          <div class="convenio">
            <div class="convenio-header">
              <div>
                <strong>🤝 ${convenio}</strong>
                <span class="convenio-subtotal">${qtd} lote(s) • ${qtdAtendimentos} atendimento(s)</span>
              </div>
              <span class="convenio-total">R$ ${totalValor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Lote</th>
                  <th>Data</th>
                  <th>Código</th>
                  <th>Descrição</th>
                  <th class="text-center">Atend.</th>
                  <th class="text-right">Valor</th>
                  <th class="text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                ${linhasTabela}
              </tbody>
              <tfoot>
                <tr>
                  <td colspan="4" class="text-right"><strong>Subtotal</strong></td>
                  <td class="text-center"><strong>${qtdAtendimentos}</strong></td>
                  <td class="text-right"><strong>R$ ${totalValor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong></td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        `
      }).join('')

      return `
        <div class="unidade">
          <div class="unidade-header">
            <strong>🏥 ${unidade}</strong>
          </div>
          ${conteudoConvenios}
        </div>
      `
    }).join('')

    return `
      <div class="competencia">
        <div class="competencia-header">
          <div>
            📅 ${formatarMesAno(competencia)}
            <span class="competencia-subtotal">${totaisPorCompetencia[competencia].registros} lote(s) • ${totaisPorCompetencia[competencia].atendimentos} atendimento(s)</span>
          </div>
          <span class="competencia-total">R$ ${totaisPorCompetencia[competencia].valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
        </div>
        ${conteudoUnidades}
      </div>
    `
  }).join('')

  let resumoTotais = `
    <div class="resumo-totais">
      <h3>📊 Resumo Geral</h3>
      
      <div class="resumo-grid">
        <div class="resumo-card">
          <div class="resumo-card-label">Total de Glosas</div>
          <div class="resumo-card-value total">R$ ${totalGeral.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="resumo-card">
          <div class="resumo-card-label">Total de Lotes</div>
          <div class="resumo-card-value">${totalRegistros}</div>
        </div>
        <div class="resumo-card">
          <div class="resumo-card-label">Total de Atendimentos</div>
          <div class="resumo-card-value">${totalAtendimentos}</div>
        </div>
        <div class="resumo-card">
          <div class="resumo-card-label">Média por Lote</div>
          <div class="resumo-card-value">R$ ${totalRegistros > 0 ? (totalGeral / totalRegistros).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '0,00'}</div>
        </div>
      </div>

      <div class="resumo-detalhado">
        <div class="resumo-coluna">
          <h4>Por Competência</h4>
          <table class="resumo-table">
            <thead>
              <tr>
                <th>Competência</th>
                <th class="text-right">Lotes</th>
                <th class="text-right">Atend.</th>
                <th class="text-right">Valor</th>
              </tr>
            </thead>
            <tbody>
              ${Object.keys(totaisPorCompetencia).sort((a, b) => {
                const [mesA, anoA] = a.split('/').map(Number)
                const [mesB, anoB] = b.split('/').map(Number)
                if (anoA !== anoB) return anoB - anoA
                return mesB - mesA
              }).map(comp => `
                <tr>
                  <td>${formatarMesAno(comp)}</td>
                  <td class="text-right">${totaisPorCompetencia[comp].registros}</td>
                  <td class="text-right">${totaisPorCompetencia[comp].atendimentos}</td>
                  <td class="text-right">R$ ${totaisPorCompetencia[comp].valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <div class="resumo-coluna">
          <h4>Por Unidade</h4>
          <table class="resumo-table">
            <thead>
              <tr>
                <th>Unidade</th>
                <th class="text-right">Atend.</th>
                <th class="text-right">Valor</th>
              </tr>
            </thead>
            <tbody>
              ${Object.keys(totaisPorUnidade).sort().map(unidade => `
                <tr>
                  <td>${unidade}</td>
                  <td class="text-right">${totaisPorUnidade[unidade].atendimentos}</td>
                  <td class="text-right">R$ ${totaisPorUnidade[unidade].valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <div class="resumo-coluna">
          <h4>Por Convênio</h4>
          <table class="resumo-table">
            <thead>
              <tr>
                <th>Convênio</th>
                <th class="text-right">Atend.</th>
                <th class="text-right">Valor</th>
              </tr>
            </thead>
            <tbody>
              ${Object.keys(totaisPorConvenio).sort().map(convenio => `
                <tr>
                  <td>${convenio}</td>
                  <td class="text-right">${totaisPorConvenio[convenio].atendimentos}</td>
                  <td class="text-right">R$ ${totaisPorConvenio[convenio].valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Relatório de Glosas</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Segoe UI', Arial, sans-serif; padding: 30px; color: #1a1a2e; background: #f8fafc; }
        
        .header { 
          background: linear-gradient(135deg, #1e293b, #334155);
          color: white;
          padding: 25px 30px;
          border-radius: 12px;
          margin-bottom: 30px;
        }
        .header h1 { font-size: 24px; }
        .header .subtitle { color: #94a3b8; font-size: 14px; margin-top: 4px; }
        
        .info-grid { 
          display: grid; 
          grid-template-columns: repeat(4, 1fr); 
          gap: 16px; 
          margin-bottom: 30px; 
        }
        .info-card { 
          background: white; 
          padding: 16px; 
          border-radius: 10px; 
          text-align: center;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
          border: 1px solid #e2e8f0;
        }
        .info-card .label { font-size: 12px; color: #64748b; text-transform: uppercase; }
        .info-card .value { font-size: 22px; font-weight: bold; margin-top: 4px; }
        .info-card .value.total { color: #dc2626; }
        .info-card .value.primary { color: #7c3aed; }
        
        .competencia { 
          background: white;
          border-radius: 12px;
          margin-bottom: 24px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
          overflow: hidden;
        }
        .competencia-header {
          background: linear-gradient(135deg, #6f42c1, #8b5cf6);
          color: white;
          padding: 12px 20px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 16px;
          font-weight: bold;
        }
        .competencia-total { 
          background: rgba(255,255,255,0.2);
          padding: 4px 16px;
          border-radius: 20px;
          font-size: 14px;
        }
        .competencia-subtotal {
          font-size: 12px;
          font-weight: normal;
          opacity: 0.8;
          margin-left: 12px;
        }
        
        .unidade {
          padding: 12px 20px 4px 20px;
        }
        .unidade-header {
          background: #f1f5f9;
          padding: 8px 16px;
          border-radius: 8px;
          margin-bottom: 12px;
          font-size: 15px;
          color: #0f172a;
          border-left: 4px solid #6f42c1;
        }
        
        .convenio {
          padding: 8px 12px;
          margin-bottom: 12px;
          background: #f8fafc;
          border-radius: 8px;
          border: 1px solid #e2e8f0;
        }
        .convenio-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 6px 0;
        }
        .convenio-total {
          font-weight: bold;
          color: #7c3aed;
        }
        .convenio-subtotal {
          font-size: 12px;
          color: #64748b;
          margin-left: 8px;
        }
        
        table { 
          width: 100%; 
          border-collapse: collapse; 
          font-size: 12px;
        }
        th { 
          background: #f1f5f9; 
          padding: 8px 12px; 
          text-align: left; 
          font-size: 10px; 
          text-transform: uppercase; 
          color: #64748b; 
          border-bottom: 2px solid #e2e8f0;
        }
        td { padding: 6px 12px; border-bottom: 1px solid #e2e8f0; }
        tfoot td { 
          font-weight: bold;
          padding: 8px 12px;
          background: #f8fafc;
          border-top: 2px solid #e2e8f0;
        }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        
        .badge { 
          display: inline-block; 
          padding: 2px 12px; 
          border-radius: 12px; 
          font-size: 10px; 
          font-weight: 600;
        }
        .badge-pendente { background: #fef3c7; color: #d97706; }
        .badge-em_recurso { background: #dbeafe; color: #2563eb; }
        .badge-deferida { background: #d1fae5; color: #059669; }
        .badge-indeferida { background: #fee2e2; color: #dc2626; }
        .badge-cancelada { background: #f3f4f6; color: #6b7280; }
        
        .resumo-totais {
          background: white;
          border-radius: 12px;
          padding: 24px;
          margin-top: 30px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }
        .resumo-totais h3 {
          color: #1e293b;
          margin-bottom: 16px;
          padding-bottom: 8px;
          border-bottom: 2px solid #e2e8f0;
        }
        .resumo-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 16px;
          margin-bottom: 24px;
        }
        .resumo-card {
          background: #f8fafc;
          padding: 16px;
          border-radius: 8px;
          text-align: center;
        }
        .resumo-card-label {
          font-size: 12px;
          color: #64748b;
          text-transform: uppercase;
        }
        .resumo-card-value {
          font-size: 20px;
          font-weight: bold;
          margin-top: 4px;
        }
        .resumo-card-value.total {
          color: #7c3aed;
        }
        .resumo-detalhado {
          display: grid;
          grid-template-columns: 1fr 1fr 1fr;
          gap: 20px;
        }
        .resumo-coluna h4 {
          color: #1e293b;
          margin-bottom: 8px;
          font-size: 14px;
        }
        .resumo-table {
          width: 100%;
          font-size: 12px;
        }
        .resumo-table th {
          background: #f1f5f9;
          padding: 6px 8px;
          font-size: 10px;
        }
        .resumo-table td {
          padding: 4px 8px;
          border-bottom: 1px solid #e2e8f0;
        }
        
        .footer {
          margin-top: 30px;
          padding-top: 16px;
          border-top: 1px solid #e2e8f0;
          text-align: center;
          color: #94a3b8;
          font-size: 12px;
        }
        
        @media print {
          body { background: white; padding: 20px; }
          .header { background: #1e293b; }
          .competencia { box-shadow: none; border: 1px solid #e2e8f0; }
          .resumo-totais { box-shadow: none; border: 1px solid #e2e8f0; }
        }
      </style>
    </head>
    <body onload="window.print(); setTimeout(() => window.close(), 1000);">
      <div class="header">
        <h1>📋 Relatório de Glosas</h1>
        <div class="subtitle">${tenant?.nome || 'Grupo Hospitalar'} • ${unidade?.nome || 'Todas as Unidades'}</div>
        <div class="subtitle">Período: ${periodo.inicio} a ${periodo.fim} • Emitido em ${new Date().toLocaleString('pt-BR')}</div>
      </div>

      <div class="info-grid">
        <div class="info-card">
          <div class="label">Total de Glosas</div>
          <div class="value total">R$ ${totalGeral.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="info-card">
          <div class="label">Total de Lotes</div>
          <div class="value primary">${totalRegistros}</div>
        </div>
        <div class="info-card">
          <div class="label">Total de Atendimentos</div>
          <div class="value">${totalAtendimentos}</div>
        </div>
        <div class="info-card">
          <div class="label">Unidades</div>
          <div class="value">${Object.keys(totaisPorUnidade).length}</div>
        </div>
      </div>

      ${conteudoTabela}
      ${resumoTotais}

      <div class="footer">
        Relatório gerado automaticamente pelo Sys Conciliação Hospitalar
      </div>
    </body>
    </html>
  `
}

// =============================================
// TEMPLATE: Relatório de Pagamentos (ATUALIZADO)
// =============================================
export const TemplatePagamentosPDF = ({ data, periodo, tenant, unidade }) => {
  const agrupado = agruparDados(data, 'valor_cobrado', 'data_competencia')
  const { dadosAgrupados, totaisPorCompetencia, totaisPorUnidade, totaisPorConvenio, totalGeral, totalRegistros, totalAtendimentos } = agrupado

  const competenciasOrdenadas = Object.keys(dadosAgrupados).sort((a, b) => {
    const [mesA, anoA] = a.split('/').map(Number)
    const [mesB, anoB] = b.split('/').map(Number)
    if (anoA !== anoB) return anoB - anoA
    return mesB - mesA
  })

  let conteudoTabela = competenciasOrdenadas.map(competencia => {
    const unidades = Object.keys(dadosAgrupados[competencia]).sort()
    
    let conteudoUnidades = unidades.map(unidade => {
      const convenios = Object.keys(dadosAgrupados[competencia][unidade]).sort()
      
      let conteudoConvenios = convenios.map(convenio => {
        const { totalRegistros: qtd, totalValor, totalAtendimentos: qtdAtendimentos, itens } = dadosAgrupados[competencia][unidade][convenio]
        
        let linhasTabela = itens.map(item => {
          const dataPrevisao = item.data_pagamento ? new Date(item.data_pagamento) : null
          const diasVencimento = dataPrevisao ? calcularDiasVencimento(item.data_pagamento) : null
          let previsaoText = 'Sem previsão'
          let previsaoClass = 'status-normal'
          let previsaoDetalhe = ''
          
          if (dataPrevisao) {
            const diffDays = diasVencimento
            if (diffDays < 0) { 
              previsaoText = `⚠️ Atrasado há ${Math.abs(diffDays)} dias`
              previsaoClass = 'status-atrasado'
              previsaoDetalhe = `Vencido em ${formatarData(item.data_pagamento)}`
            } else if (diffDays === 0) { 
              previsaoText = '🔔 Vence hoje!'
              previsaoClass = 'status-vencendo'
              previsaoDetalhe = formatarData(item.data_pagamento)
            } else if (diffDays <= 5) { 
              previsaoText = `🔔 Vence em ${diffDays} dias`
              previsaoClass = 'status-vencendo'
              previsaoDetalhe = formatarData(item.data_pagamento)
            } else { 
              previsaoText = formatarData(item.data_pagamento)
              previsaoClass = 'status-normal'
              previsaoDetalhe = `${diffDays} dias para vencer`
            }
          }
          
          const statusMap = {
            pendente: 'Aguardando',
            processada: 'Em processamento',
            conciliada: 'Conciliada'
          }
          
          return `
            <tr>
              <td>${item.numero_lote || 'N/A'}</td>
              <td>${formatarData(item.data_competencia || item.created_at)}</td>
              <td>${item.codigo_glosa || 'N/A'}</td>
              <td class="text-center">${item.quantidade_atendimentos || item.qtd_atendimentos || item.atendimentos || 0}</td>
              <td class="${previsaoClass}">
                ${previsaoText}
                <div style="font-size: 10px; color: #94a3b8;">${previsaoDetalhe}</div>
              </td>
              <td class="text-right">R$ ${(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
              <td class="text-center"><span class="badge badge-${item.status || 'pendente'}">${statusMap[item.status] || item.status || 'Pendente'}</span></td>
            </tr>
          `
        }).join('')

        return `
          <div class="convenio">
            <div class="convenio-header">
              <div>
                <strong>🤝 ${convenio}</strong>
                <span class="convenio-subtotal">${qtd} lote(s) • ${qtdAtendimentos} atendimento(s)</span>
              </div>
              <span class="convenio-total">R$ ${totalValor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Lote</th>
                  <th>Data</th>
                  <th>Código</th>
                  <th class="text-center">Atend.</th>
                  <th>Previsão</th>
                  <th class="text-right">Valor</th>
                  <th class="text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                ${linhasTabela}
              </tbody>
              <tfoot>
                <tr>
                  <td colspan="4" class="text-right"><strong>Subtotal</strong></td>
                  <td></td>
                  <td class="text-right"><strong>R$ ${totalValor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong></td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        `
      }).join('')

      return `
        <div class="unidade">
          <div class="unidade-header">
            <strong>🏥 ${unidade}</strong>
          </div>
          ${conteudoConvenios}
        </div>
      `
    }).join('')

    return `
      <div class="competencia">
        <div class="competencia-header">
          <div>
            📅 ${formatarMesAno(competencia)}
            <span class="competencia-subtotal">${totaisPorCompetencia[competencia].registros} lote(s) • ${totaisPorCompetencia[competencia].atendimentos} atendimento(s)</span>
          </div>
          <span class="competencia-total">R$ ${totaisPorCompetencia[competencia].valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
        </div>
        ${conteudoUnidades}
      </div>
    `
  }).join('')

  let resumoTotais = `
    <div class="resumo-totais">
      <h3>📊 Resumo Geral</h3>
      <div class="resumo-grid">
        <div class="resumo-card">
          <div class="resumo-card-label">Total Pendente</div>
          <div class="resumo-card-value total">R$ ${totalGeral.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="resumo-card">
          <div class="resumo-card-label">Total de Lotes</div>
          <div class="resumo-card-value">${totalRegistros}</div>
        </div>
        <div class="resumo-card">
          <div class="resumo-card-label">Total de Atendimentos</div>
          <div class="resumo-card-value">${totalAtendimentos}</div>
        </div>
        <div class="resumo-card">
          <div class="resumo-card-label">Média por Lote</div>
          <div class="resumo-card-value">R$ ${totalRegistros > 0 ? (totalGeral / totalRegistros).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '0,00'}</div>
        </div>
      </div>
    </div>
  `

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Relatório de Pagamentos Pendentes</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Segoe UI', Arial, sans-serif; padding: 30px; color: #1a1a2e; background: #f8fafc; }
        
        .header { 
          background: linear-gradient(135deg, #1e293b, #334155);
          color: white;
          padding: 25px 30px;
          border-radius: 12px;
          margin-bottom: 30px;
        }
        .header h1 { font-size: 24px; }
        .header .subtitle { color: #94a3b8; font-size: 14px; margin-top: 4px; }
        
        .info-grid { 
          display: grid; 
          grid-template-columns: repeat(4, 1fr); 
          gap: 16px; 
          margin-bottom: 30px; 
        }
        .info-card { 
          background: white; 
          padding: 16px; 
          border-radius: 10px; 
          text-align: center;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
          border: 1px solid #e2e8f0;
        }
        .info-card .label { font-size: 12px; color: #64748b; text-transform: uppercase; }
        .info-card .value { font-size: 22px; font-weight: bold; margin-top: 4px; }
        .info-card .value.total { color: #d97706; }
        
        .competencia { 
          background: white;
          border-radius: 12px;
          margin-bottom: 24px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
          overflow: hidden;
        }
        .competencia-header {
          background: linear-gradient(135deg, #d97706, #f59e0b);
          color: white;
          padding: 12px 20px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 16px;
          font-weight: bold;
        }
        .competencia-total { 
          background: rgba(255,255,255,0.2);
          padding: 4px 16px;
          border-radius: 20px;
          font-size: 14px;
        }
        .competencia-subtotal {
          font-size: 12px;
          font-weight: normal;
          opacity: 0.8;
          margin-left: 12px;
        }
        
        .unidade {
          padding: 12px 20px 4px 20px;
        }
        .unidade-header {
          background: #f1f5f9;
          padding: 8px 16px;
          border-radius: 8px;
          margin-bottom: 12px;
          font-size: 15px;
          color: #0f172a;
          border-left: 4px solid #d97706;
        }
        
        .convenio {
          padding: 8px 12px;
          margin-bottom: 12px;
          background: #f8fafc;
          border-radius: 8px;
          border: 1px solid #e2e8f0;
        }
        .convenio-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 6px 0;
        }
        .convenio-total {
          font-weight: bold;
          color: #d97706;
        }
        .convenio-subtotal {
          font-size: 12px;
          color: #64748b;
          margin-left: 8px;
        }
        
        table { 
          width: 100%; 
          border-collapse: collapse; 
          font-size: 12px;
        }
        th { 
          background: #f1f5f9; 
          padding: 8px 12px; 
          text-align: left; 
          font-size: 10px; 
          text-transform: uppercase; 
          color: #64748b; 
          border-bottom: 2px solid #e2e8f0;
        }
        td { padding: 6px 12px; border-bottom: 1px solid #e2e8f0; }
        tfoot td { 
          font-weight: bold;
          padding: 8px 12px;
          background: #f8fafc;
          border-top: 2px solid #e2e8f0;
        }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        
        .badge { 
          display: inline-block; 
          padding: 2px 12px; 
          border-radius: 12px; 
          font-size: 10px; 
          font-weight: 600;
        }
        .badge-pendente { background: #fef3c7; color: #d97706; }
        .badge-processada { background: #dbeafe; color: #2563eb; }
        .badge-conciliada { background: #d1fae5; color: #059669; }
        
        .status-atrasado { color: #dc2626; font-weight: bold; }
        .status-vencendo { color: #d97706; font-weight: bold; }
        .status-normal { color: #64748b; }
        
        .resumo-totais {
          background: white;
          border-radius: 12px;
          padding: 24px;
          margin-top: 30px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }
        .resumo-totais h3 {
          color: #1e293b;
          margin-bottom: 16px;
          padding-bottom: 8px;
          border-bottom: 2px solid #e2e8f0;
        }
        .resumo-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 16px;
        }
        .resumo-card {
          background: #f8fafc;
          padding: 16px;
          border-radius: 8px;
          text-align: center;
        }
        .resumo-card-label {
          font-size: 12px;
          color: #64748b;
          text-transform: uppercase;
        }
        .resumo-card-value {
          font-size: 20px;
          font-weight: bold;
          margin-top: 4px;
        }
        .resumo-card-value.total {
          color: #d97706;
        }
        
        .footer {
          margin-top: 30px;
          padding-top: 16px;
          border-top: 1px solid #e2e8f0;
          text-align: center;
          color: #94a3b8;
          font-size: 12px;
        }
        
        @media print {
          body { background: white; padding: 20px; }
          .competencia { box-shadow: none; border: 1px solid #e2e8f0; }
          .resumo-totais { box-shadow: none; border: 1px solid #e2e8f0; }
        }
      </style>
    </head>
    <body onload="window.print(); setTimeout(() => window.close(), 1000);">
      <div class="header">
        <h1>💰 Relatório de Pagamentos Pendentes</h1>
        <div class="subtitle">${tenant?.nome || 'Grupo Hospitalar'} • ${unidade?.nome || 'Todas as Unidades'}</div>
        <div class="subtitle">Período: ${periodo.inicio} a ${periodo.fim} • Emitido em ${new Date().toLocaleString('pt-BR')}</div>
      </div>

      <div class="info-grid">
        <div class="info-card">
          <div class="label">Total Pendente</div>
          <div class="value total">R$ ${totalGeral.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="info-card">
          <div class="label">Total de Lotes</div>
          <div class="value">${totalRegistros}</div>
        </div>
        <div class="info-card">
          <div class="label">Total de Atendimentos</div>
          <div class="value">${totalAtendimentos}</div>
        </div>
        <div class="info-card">
          <div class="label">Unidades</div>
          <div class="value">${Object.keys(totaisPorUnidade).length}</div>
        </div>
      </div>

      ${conteudoTabela}
      ${resumoTotais}

      <div class="footer">
        Relatório gerado automaticamente pelo Sys Conciliação Hospitalar
      </div>
    </body>
    </html>
  `
}

// =============================================
// TEMPLATE: Relatório de Recursos (ATUALIZADO)
// =============================================
export const TemplateRecursosPDF = ({ data, periodo, tenant, unidade }) => {
  const agrupado = agruparDados(data, 'valor_solicitado', 'created_at')
  const { dadosAgrupados, totaisPorCompetencia, totaisPorUnidade, totaisPorConvenio, totalGeral, totalRegistros, totalAtendimentos } = agrupado

  const competenciasOrdenadas = Object.keys(dadosAgrupados).sort((a, b) => {
    const [mesA, anoA] = a.split('/').map(Number)
    const [mesB, anoB] = b.split('/').map(Number)
    if (anoA !== anoB) return anoB - anoA
    return mesB - mesA
  })

  let conteudoTabela = competenciasOrdenadas.map(competencia => {
    const unidades = Object.keys(dadosAgrupados[competencia]).sort()
    
    let conteudoUnidades = unidades.map(unidade => {
      const convenios = Object.keys(dadosAgrupados[competencia][unidade]).sort()
      
      let conteudoConvenios = convenios.map(convenio => {
        const { totalRegistros: qtd, totalValor, totalAtendimentos: qtdAtendimentos, itens } = dadosAgrupados[competencia][unidade][convenio]
        
        let linhasTabela = itens.map(item => {
          const dataAbertura = item.created_at ? new Date(item.created_at) : null
          let diasAberto = ''
          if (dataAbertura) {
            const diffTime = new Date() - dataAbertura
            const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))
            diasAberto = `${diffDays} dias`
          }
          
          return `
            <tr>
              <td>${item.numero_lote || 'N/A'}</td>
              <td>${formatarData(item.created_at)}</td>
              <td>${item.numero_protocolo || 'N/A'}</td>
              <td class="text-center">${item.quantidade_atendimentos || item.qtd_atendimentos || item.atendimentos || 0}</td>
              <td style="font-size: 11px; color: #64748b;">${diasAberto}</td>
              <td class="text-right">R$ ${(item.glosas?.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
              <td class="text-right">R$ ${(item.valor_solicitado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
              <td class="text-center"><span class="badge badge-${item.status || 'aberto'}">${item.status || 'Aberto'}</span></td>
            </tr>
          `
        }).join('')

        return `
          <div class="convenio">
            <div class="convenio-header">
              <div>
                <strong>🤝 ${convenio}</strong>
                <span class="convenio-subtotal">${qtd} lote(s) • ${qtdAtendimentos} atendimento(s)</span>
              </div>
              <span class="convenio-total">R$ ${totalValor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Lote</th>
                  <th>Data</th>
                  <th>Protocolo</th>
                  <th class="text-center">Atend.</th>
                  <th>Dias</th>
                  <th class="text-right">Original</th>
                  <th class="text-right">Solicitado</th>
                  <th class="text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                ${linhasTabela}
              </tbody>
              <tfoot>
                <tr>
                  <td colspan="5" class="text-right"><strong>Subtotal</strong></td>
                  <td class="text-right"><strong>R$ ${itens.reduce((sum, i) => sum + (i.glosas?.valor || 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong></td>
                  <td class="text-right"><strong>R$ ${totalValor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong></td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        `
      }).join('')

      return `
        <div class="unidade">
          <div class="unidade-header">
            <strong>🏥 ${unidade}</strong>
          </div>
          ${conteudoConvenios}
        </div>
      `
    }).join('')

    return `
      <div class="competencia">
        <div class="competencia-header">
          <div>
            📅 ${formatarMesAno(competencia)}
            <span class="competencia-subtotal">${totaisPorCompetencia[competencia].registros} lote(s) • ${totaisPorCompetencia[competencia].atendimentos} atendimento(s)</span>
          </div>
          <span class="competencia-total">R$ ${totaisPorCompetencia[competencia].valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
        </div>
        ${conteudoUnidades}
      </div>
    `
  }).join('')

  let resumoTotais = `
    <div class="resumo-totais">
      <h3>📊 Resumo Geral</h3>
      <div class="resumo-grid">
        <div class="resumo-card">
          <div class="resumo-card-label">Total Solicitado</div>
          <div class="resumo-card-value total">R$ ${totalGeral.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="resumo-card">
          <div class="resumo-card-label">Total de Lotes</div>
          <div class="resumo-card-value">${totalRegistros}</div>
        </div>
        <div class="resumo-card">
          <div class="resumo-card-label">Total de Atendimentos</div>
          <div class="resumo-card-value">${totalAtendimentos}</div>
        </div>
        <div class="resumo-card">
          <div class="resumo-card-label">Unidades</div>
          <div class="resumo-card-value">${Object.keys(totaisPorUnidade).length}</div>
        </div>
      </div>
    </div>
  `

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Relatório de Recursos</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Segoe UI', Arial, sans-serif; padding: 30px; color: #1a1a2e; background: #f8fafc; }
        
        .header { 
          background: linear-gradient(135deg, #1e293b, #334155);
          color: white;
          padding: 25px 30px;
          border-radius: 12px;
          margin-bottom: 30px;
        }
        .header h1 { font-size: 24px; }
        .header .subtitle { color: #94a3b8; font-size: 14px; margin-top: 4px; }
        
        .info-grid { 
          display: grid; 
          grid-template-columns: repeat(4, 1fr); 
          gap: 16px; 
          margin-bottom: 30px; 
        }
        .info-card { 
          background: white; 
          padding: 16px; 
          border-radius: 10px; 
          text-align: center;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
          border: 1px solid #e2e8f0;
        }
        .info-card .label { font-size: 12px; color: #64748b; text-transform: uppercase; }
        .info-card .value { font-size: 22px; font-weight: bold; margin-top: 4px; }
        .info-card .value.total { color: #7c3aed; }
        
        .competencia { 
          background: white;
          border-radius: 12px;
          margin-bottom: 24px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
          overflow: hidden;
        }
        .competencia-header {
          background: linear-gradient(135deg, #7c3aed, #8b5cf6);
          color: white;
          padding: 12px 20px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 16px;
          font-weight: bold;
        }
        .competencia-total { 
          background: rgba(255,255,255,0.2);
          padding: 4px 16px;
          border-radius: 20px;
          font-size: 14px;
        }
        .competencia-subtotal {
          font-size: 12px;
          font-weight: normal;
          opacity: 0.8;
          margin-left: 12px;
        }
        
        .unidade {
          padding: 12px 20px 4px 20px;
        }
        .unidade-header {
          background: #f1f5f9;
          padding: 8px 16px;
          border-radius: 8px;
          margin-bottom: 12px;
          font-size: 15px;
          color: #0f172a;
          border-left: 4px solid #7c3aed;
        }
        
        .convenio {
          padding: 8px 12px;
          margin-bottom: 12px;
          background: #f8fafc;
          border-radius: 8px;
          border: 1px solid #e2e8f0;
        }
        .convenio-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 6px 0;
        }
        .convenio-total {
          font-weight: bold;
          color: #7c3aed;
        }
        .convenio-subtotal {
          font-size: 12px;
          color: #64748b;
          margin-left: 8px;
        }
        
        table { 
          width: 100%; 
          border-collapse: collapse; 
          font-size: 12px;
        }
        th { 
          background: #f1f5f9; 
          padding: 8px 12px; 
          text-align: left; 
          font-size: 10px; 
          text-transform: uppercase; 
          color: #64748b; 
          border-bottom: 2px solid #e2e8f0;
        }
        td { padding: 6px 12px; border-bottom: 1px solid #e2e8f0; }
        tfoot td { 
          font-weight: bold;
          padding: 8px 12px;
          background: #f8fafc;
          border-top: 2px solid #e2e8f0;
        }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        
        .badge { 
          display: inline-block; 
          padding: 2px 12px; 
          border-radius: 12px; 
          font-size: 10px; 
          font-weight: 600;
        }
        .badge-aberto { background: #fef3c7; color: #d97706; }
        .badge-em_analise { background: #dbeafe; color: #2563eb; }
        .badge-deferido { background: #d1fae5; color: #059669; }
        .badge-indeferido { background: #fee2e2; color: #dc2626; }
        
        .resumo-totais {
          background: white;
          border-radius: 12px;
          padding: 24px;
          margin-top: 30px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }
        .resumo-totais h3 {
          color: #1e293b;
          margin-bottom: 16px;
          padding-bottom: 8px;
          border-bottom: 2px solid #e2e8f0;
        }
        .resumo-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 16px;
        }
        .resumo-card {
          background: #f8fafc;
          padding: 16px;
          border-radius: 8px;
          text-align: center;
        }
        .resumo-card-label {
          font-size: 12px;
          color: #64748b;
          text-transform: uppercase;
        }
        .resumo-card-value {
          font-size: 20px;
          font-weight: bold;
          margin-top: 4px;
        }
        .resumo-card-value.total {
          color: #7c3aed;
        }
        
        .footer {
          margin-top: 30px;
          padding-top: 16px;
          border-top: 1px solid #e2e8f0;
          text-align: center;
          color: #94a3b8;
          font-size: 12px;
        }
        
        @media print {
          body { background: white; padding: 20px; }
          .competencia { box-shadow: none; border: 1px solid #e2e8f0; }
          .resumo-totais { box-shadow: none; border: 1px solid #e2e8f0; }
        }
      </style>
    </head>
    <body onload="window.print(); setTimeout(() => window.close(), 1000);">
      <div class="header">
        <h1>⚖️ Relatório de Recursos</h1>
        <div class="subtitle">${tenant?.nome || 'Grupo Hospitalar'} • ${unidade?.nome || 'Todas as Unidades'}</div>
        <div class="subtitle">Período: ${periodo.inicio} a ${periodo.fim} • Emitido em ${new Date().toLocaleString('pt-BR')}</div>
      </div>

      <div class="info-grid">
        <div class="info-card">
          <div class="label">Total Solicitado</div>
          <div class="value total">R$ ${totalGeral.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="info-card">
          <div class="label">Total de Lotes</div>
          <div class="value">${totalRegistros}</div>
        </div>
        <div class="info-card">
          <div class="label">Total de Atendimentos</div>
          <div class="value">${totalAtendimentos}</div>
        </div>
        <div class="info-card">
          <div class="label">Unidades</div>
          <div class="value">${Object.keys(totaisPorUnidade).length}</div>
        </div>
      </div>

      ${conteudoTabela}
      ${resumoTotais}

      <div class="footer">
        Relatório gerado automaticamente pelo Sys Conciliação Hospitalar
      </div>
    </body>
    </html>
  `
}

// =============================================
// TEMPLATE: Relatório de Notas Fiscais (ATUALIZADO)
// =============================================
export const TemplateNotasFiscaisPDF = ({ data, periodo, tenant, unidade }) => {
  const agrupado = agruparDados(data, 'valor_cobrado', 'data_competencia')
  const { dadosAgrupados, totaisPorCompetencia, totaisPorUnidade, totaisPorConvenio, totalGeral, totalRegistros, totalAtendimentos } = agrupado

  const competenciasOrdenadas = Object.keys(dadosAgrupados).sort((a, b) => {
    const [mesA, anoA] = a.split('/').map(Number)
    const [mesB, anoB] = b.split('/').map(Number)
    if (anoA !== anoB) return anoB - anoA
    return mesB - mesA
  })

  let conteudoTabela = competenciasOrdenadas.map(competencia => {
    const unidades = Object.keys(dadosAgrupados[competencia]).sort()
    
    let conteudoUnidades = unidades.map(unidade => {
      const convenios = Object.keys(dadosAgrupados[competencia][unidade]).sort()
      
      let conteudoConvenios = convenios.map(convenio => {
        const { totalRegistros: qtd, totalValor, totalAtendimentos: qtdAtendimentos, itens } = dadosAgrupados[competencia][unidade][convenio]
        
        let linhasTabela = itens.map(item => `
          <tr>
            <td>${item.numero_lote || 'N/A'}</td>
            <td>${formatarData(item.data_competencia || item.created_at)}</td>
            <td class="text-center">${item.quantidade_atendimentos || item.qtd_atendimentos || item.atendimentos || 0}</td>
            <td class="text-right">R$ ${(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
            <td class="text-center"><span class="badge badge-pendente">Pendente</span></td>
          </tr>
        `).join('')

        return `
          <div class="convenio">
            <div class="convenio-header">
              <div>
                <strong>🤝 ${convenio}</strong>
                <span class="convenio-subtotal">${qtd} lote(s) • ${qtdAtendimentos} atendimento(s)</span>
              </div>
              <span class="convenio-total">R$ ${totalValor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Lote</th>
                  <th>Data</th>
                  <th class="text-center">Atend.</th>
                  <th class="text-right">Valor</th>
                  <th class="text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                ${linhasTabela}
              </tbody>
              <tfoot>
                <tr>
                  <td colspan="2" class="text-right"><strong>Subtotal</strong></td>
                  <td class="text-center"><strong>${qtdAtendimentos}</strong></td>
                  <td class="text-right"><strong>R$ ${totalValor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong></td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        `
      }).join('')

      return `
        <div class="unidade">
          <div class="unidade-header">
            <strong>🏥 ${unidade}</strong>
          </div>
          ${conteudoConvenios}
        </div>
      `
    }).join('')

    return `
      <div class="competencia">
        <div class="competencia-header">
          <div>
            📅 ${formatarMesAno(competencia)}
            <span class="competencia-subtotal">${totaisPorCompetencia[competencia].registros} lote(s) • ${totaisPorCompetencia[competencia].atendimentos} atendimento(s)</span>
          </div>
          <span class="competencia-total">R$ ${totaisPorCompetencia[competencia].valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
        </div>
        ${conteudoUnidades}
      </div>
    `
  }).join('')

  let resumoTotais = `
    <div class="resumo-totais">
      <h3>📊 Resumo Geral</h3>
      <div class="resumo-grid">
        <div class="resumo-card">
          <div class="resumo-card-label">Total Pendente</div>
          <div class="resumo-card-value total">R$ ${totalGeral.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="resumo-card">
          <div class="resumo-card-label">Total de Lotes</div>
          <div class="resumo-card-value">${totalRegistros}</div>
        </div>
        <div class="resumo-card">
          <div class="resumo-card-label">Total de Atendimentos</div>
          <div class="resumo-card-value">${totalAtendimentos}</div>
        </div>
        <div class="resumo-card">
          <div class="resumo-card-label">Unidades</div>
          <div class="resumo-card-value">${Object.keys(totaisPorUnidade).length}</div>
        </div>
      </div>
    </div>
  `

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Relatório de Notas Fiscais Pendentes</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Segoe UI', Arial, sans-serif; padding: 30px; color: #1a1a2e; background: #f8fafc; }
        
        .header { 
          background: linear-gradient(135deg, #1e293b, #334155);
          color: white;
          padding: 25px 30px;
          border-radius: 12px;
          margin-bottom: 30px;
        }
        .header h1 { font-size: 24px; }
        .header .subtitle { color: #94a3b8; font-size: 14px; margin-top: 4px; }
        
        .info-grid { 
          display: grid; 
          grid-template-columns: repeat(4, 1fr); 
          gap: 16px; 
          margin-bottom: 30px; 
        }
        .info-card { 
          background: white; 
          padding: 16px; 
          border-radius: 10px; 
          text-align: center;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
          border: 1px solid #e2e8f0;
        }
        .info-card .label { font-size: 12px; color: #64748b; text-transform: uppercase; }
        .info-card .value { font-size: 22px; font-weight: bold; margin-top: 4px; }
        .info-card .value.total { color: #2563eb; }
        
        .competencia { 
          background: white;
          border-radius: 12px;
          margin-bottom: 24px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
          overflow: hidden;
        }
        .competencia-header {
          background: linear-gradient(135deg, #2563eb, #3b82f6);
          color: white;
          padding: 12px 20px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 16px;
          font-weight: bold;
        }
        .competencia-total { 
          background: rgba(255,255,255,0.2);
          padding: 4px 16px;
          border-radius: 20px;
          font-size: 14px;
        }
        .competencia-subtotal {
          font-size: 12px;
          font-weight: normal;
          opacity: 0.8;
          margin-left: 12px;
        }
        
        .unidade {
          padding: 12px 20px 4px 20px;
        }
        .unidade-header {
          background: #f1f5f9;
          padding: 8px 16px;
          border-radius: 8px;
          margin-bottom: 12px;
          font-size: 15px;
          color: #0f172a;
          border-left: 4px solid #2563eb;
        }
        
        .convenio {
          padding: 8px 12px;
          margin-bottom: 12px;
          background: #f8fafc;
          border-radius: 8px;
          border: 1px solid #e2e8f0;
        }
        .convenio-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 6px 0;
        }
        .convenio-total {
          font-weight: bold;
          color: #2563eb;
        }
        .convenio-subtotal {
          font-size: 12px;
          color: #64748b;
          margin-left: 8px;
        }
        
        table { 
          width: 100%; 
          border-collapse: collapse; 
          font-size: 12px;
        }
        th { 
          background: #f1f5f9; 
          padding: 8px 12px; 
          text-align: left; 
          font-size: 10px; 
          text-transform: uppercase; 
          color: #64748b; 
          border-bottom: 2px solid #e2e8f0;
        }
        td { padding: 6px 12px; border-bottom: 1px solid #e2e8f0; }
        tfoot td { 
          font-weight: bold;
          padding: 8px 12px;
          background: #f8fafc;
          border-top: 2px solid #e2e8f0;
        }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        
        .badge { 
          display: inline-block; 
          padding: 2px 12px; 
          border-radius: 12px; 
          font-size: 10px; 
          font-weight: 600;
        }
        .badge-pendente { background: #fef3c7; color: #d97706; }
        
        .resumo-totais {
          background: white;
          border-radius: 12px;
          padding: 24px;
          margin-top: 30px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }
        .resumo-totais h3 {
          color: #1e293b;
          margin-bottom: 16px;
          padding-bottom: 8px;
          border-bottom: 2px solid #e2e8f0;
        }
        .resumo-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 16px;
        }
        .resumo-card {
          background: #f8fafc;
          padding: 16px;
          border-radius: 8px;
          text-align: center;
        }
        .resumo-card-label {
          font-size: 12px;
          color: #64748b;
          text-transform: uppercase;
        }
        .resumo-card-value {
          font-size: 20px;
          font-weight: bold;
          margin-top: 4px;
        }
        .resumo-card-value.total {
          color: #2563eb;
        }
        
        .footer {
          margin-top: 30px;
          padding-top: 16px;
          border-top: 1px solid #e2e8f0;
          text-align: center;
          color: #94a3b8;
          font-size: 12px;
        }
        
        @media print {
          body { background: white; padding: 20px; }
          .competencia { box-shadow: none; border: 1px solid #e2e8f0; }
          .resumo-totais { box-shadow: none; border: 1px solid #e2e8f0; }
        }
      </style>
    </head>
    <body onload="window.print(); setTimeout(() => window.close(), 1000);">
      <div class="header">
        <h1>📄 Relatório de Notas Fiscais Pendentes</h1>
        <div class="subtitle">${tenant?.nome || 'Grupo Hospitalar'} • ${unidade?.nome || 'Todas as Unidades'}</div>
        <div class="subtitle">Período: ${periodo.inicio} a ${periodo.fim} • Emitido em ${new Date().toLocaleString('pt-BR')}</div>
      </div>

      <div class="info-grid">
        <div class="info-card">
          <div class="label">Total Pendente</div>
          <div class="value total">R$ ${totalGeral.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="info-card">
          <div class="label">Total de Lotes</div>
          <div class="value">${totalRegistros}</div>
        </div>
        <div class="info-card">
          <div class="label">Total de Atendimentos</div>
          <div class="value">${totalAtendimentos}</div>
        </div>
        <div class="info-card">
          <div class="label">Unidades</div>
          <div class="value">${Object.keys(totaisPorUnidade).length}</div>
        </div>
      </div>

      ${conteudoTabela}
      ${resumoTotais}

      <div class="footer">
        Relatório gerado automaticamente pelo Sys Conciliação Hospitalar
      </div>
    </body>
    </html>
  `
}

// =============================================
// TEMPLATE: Relatório de Protocolos (ATUALIZADO)
// =============================================
export const TemplateProtocolosPDF = ({ data, periodo, tenant, unidade }) => {
  const agrupado = agruparDados(data, 'valor_cobrado', 'data_competencia')
  const { dadosAgrupados, totaisPorCompetencia, totaisPorUnidade, totaisPorConvenio, totalGeral, totalRegistros, totalAtendimentos } = agrupado

  const competenciasOrdenadas = Object.keys(dadosAgrupados).sort((a, b) => {
    const [mesA, anoA] = a.split('/').map(Number)
    const [mesB, anoB] = b.split('/').map(Number)
    if (anoA !== anoB) return anoB - anoA
    return mesB - mesA
  })

  let conteudoTabela = competenciasOrdenadas.map(competencia => {
    const unidades = Object.keys(dadosAgrupados[competencia]).sort()
    
    let conteudoUnidades = unidades.map(unidade => {
      const convenios = Object.keys(dadosAgrupados[competencia][unidade]).sort()
      
      let conteudoConvenios = convenios.map(convenio => {
        const { totalRegistros: qtd, totalValor, totalAtendimentos: qtdAtendimentos, itens } = dadosAgrupados[competencia][unidade][convenio]
        
        let linhasTabela = itens.map(item => `
          <tr>
            <td>${item.numero_lote || 'N/A'}</td>
            <td>${formatarData(item.data_competencia || item.created_at)}</td>
            <td class="text-center">${item.quantidade_atendimentos || item.qtd_atendimentos || item.atendimentos || 0}</td>
            <td class="text-right">R$ ${(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
            <td class="text-center"><span class="badge badge-sem_protocolo">Sem Protocolo</span></td>
          </tr>
        `).join('')

        return `
          <div class="convenio">
            <div class="convenio-header">
              <div>
                <strong>🤝 ${convenio}</strong>
                <span class="convenio-subtotal">${qtd} lote(s) • ${qtdAtendimentos} atendimento(s)</span>
              </div>
              <span class="convenio-total">R$ ${totalValor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Lote</th>
                  <th>Data</th>
                  <th class="text-center">Atend.</th>
                  <th class="text-right">Valor</th>
                  <th class="text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                ${linhasTabela}
              </tbody>
              <tfoot>
                <tr>
                  <td colspan="2" class="text-right"><strong>Subtotal</strong></td>
                  <td class="text-center"><strong>${qtdAtendimentos}</strong></td>
                  <td class="text-right"><strong>R$ ${totalValor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong></td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        `
      }).join('')

      return `
        <div class="unidade">
          <div class="unidade-header">
            <strong>🏥 ${unidade}</strong>
          </div>
          ${conteudoConvenios}
        </div>
      `
    }).join('')

    return `
      <div class="competencia">
        <div class="competencia-header">
          <div>
            📅 ${formatarMesAno(competencia)}
            <span class="competencia-subtotal">${totaisPorCompetencia[competencia].registros} lote(s) • ${totaisPorCompetencia[competencia].atendimentos} atendimento(s)</span>
          </div>
          <span class="competencia-total">R$ ${totaisPorCompetencia[competencia].valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
        </div>
        ${conteudoUnidades}
      </div>
    `
  }).join('')

  let resumoTotais = `
    <div class="resumo-totais">
      <h3>📊 Resumo Geral</h3>
      <div class="resumo-grid">
        <div class="resumo-card">
          <div class="resumo-card-label">Total sem Protocolo</div>
          <div class="resumo-card-value total">R$ ${totalGeral.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="resumo-card">
          <div class="resumo-card-label">Total de Lotes</div>
          <div class="resumo-card-value">${totalRegistros}</div>
        </div>
        <div class="resumo-card">
          <div class="resumo-card-label">Total de Atendimentos</div>
          <div class="resumo-card-value">${totalAtendimentos}</div>
        </div>
        <div class="resumo-card">
          <div class="resumo-card-label">Unidades</div>
          <div class="resumo-card-value">${Object.keys(totaisPorUnidade).length}</div>
        </div>
      </div>
    </div>
  `

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Relatório de Protocolos Pendentes</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Segoe UI', Arial, sans-serif; padding: 30px; color: #1a1a2e; background: #f8fafc; }
        
        .header { 
          background: linear-gradient(135deg, #1e293b, #334155);
          color: white;
          padding: 25px 30px;
          border-radius: 12px;
          margin-bottom: 30px;
        }
        .header h1 { font-size: 24px; }
        .header .subtitle { color: #94a3b8; font-size: 14px; margin-top: 4px; }
        
        .info-grid { 
          display: grid; 
          grid-template-columns: repeat(4, 1fr); 
          gap: 16px; 
          margin-bottom: 30px; 
        }
        .info-card { 
          background: white; 
          padding: 16px; 
          border-radius: 10px; 
          text-align: center;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
          border: 1px solid #e2e8f0;
        }
        .info-card .label { font-size: 12px; color: #64748b; text-transform: uppercase; }
        .info-card .value { font-size: 22px; font-weight: bold; margin-top: 4px; }
        .info-card .value.total { color: #64748b; }
        
        .competencia { 
          background: white;
          border-radius: 12px;
          margin-bottom: 24px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
          overflow: hidden;
        }
        .competencia-header {
          background: linear-gradient(135deg, #64748b, #94a3b8);
          color: white;
          padding: 12px 20px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 16px;
          font-weight: bold;
        }
        .competencia-total { 
          background: rgba(255,255,255,0.2);
          padding: 4px 16px;
          border-radius: 20px;
          font-size: 14px;
        }
        .competencia-subtotal {
          font-size: 12px;
          font-weight: normal;
          opacity: 0.8;
          margin-left: 12px;
        }
        
        .unidade {
          padding: 12px 20px 4px 20px;
        }
        .unidade-header {
          background: #f1f5f9;
          padding: 8px 16px;
          border-radius: 8px;
          margin-bottom: 12px;
          font-size: 15px;
          color: #0f172a;
          border-left: 4px solid #64748b;
        }
        
        .convenio {
          padding: 8px 12px;
          margin-bottom: 12px;
          background: #f8fafc;
          border-radius: 8px;
          border: 1px solid #e2e8f0;
        }
        .convenio-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 6px 0;
        }
        .convenio-total {
          font-weight: bold;
          color: #64748b;
        }
        .convenio-subtotal {
          font-size: 12px;
          color: #64748b;
          margin-left: 8px;
        }
        
        table { 
          width: 100%; 
          border-collapse: collapse; 
          font-size: 12px;
        }
        th { 
          background: #f1f5f9; 
          padding: 8px 12px; 
          text-align: left; 
          font-size: 10px; 
          text-transform: uppercase; 
          color: #64748b; 
          border-bottom: 2px solid #e2e8f0;
        }
        td { padding: 6px 12px; border-bottom: 1px solid #e2e8f0; }
        tfoot td { 
          font-weight: bold;
          padding: 8px 12px;
          background: #f8fafc;
          border-top: 2px solid #e2e8f0;
        }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        
        .badge { 
          display: inline-block; 
          padding: 2px 12px; 
          border-radius: 12px; 
          font-size: 10px; 
          font-weight: 600;
        }
        .badge-sem_protocolo { background: #f3f4f6; color: #6b7280; }
        
        .resumo-totais {
          background: white;
          border-radius: 12px;
          padding: 24px;
          margin-top: 30px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }
        .resumo-totais h3 {
          color: #1e293b;
          margin-bottom: 16px;
          padding-bottom: 8px;
          border-bottom: 2px solid #e2e8f0;
        }
        .resumo-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 16px;
        }
        .resumo-card {
          background: #f8fafc;
          padding: 16px;
          border-radius: 8px;
          text-align: center;
        }
        .resumo-card-label {
          font-size: 12px;
          color: #64748b;
          text-transform: uppercase;
        }
        .resumo-card-value {
          font-size: 20px;
          font-weight: bold;
          margin-top: 4px;
        }
        .resumo-card-value.total {
          color: #64748b;
        }
        
        .footer {
          margin-top: 30px;
          padding-top: 16px;
          border-top: 1px solid #e2e8f0;
          text-align: center;
          color: #94a3b8;
          font-size: 12px;
        }
        
        @media print {
          body { background: white; padding: 20px; }
          .competencia { box-shadow: none; border: 1px solid #e2e8f0; }
          .resumo-totais { box-shadow: none; border: 1px solid #e2e8f0; }
        }
      </style>
    </head>
    <body onload="window.print(); setTimeout(() => window.close(), 1000);">
      <div class="header">
        <h1>🔢 Relatório de Protocolos Pendentes</h1>
        <div class="subtitle">${tenant?.nome || 'Grupo Hospitalar'} • ${unidade?.nome || 'Todas as Unidades'}</div>
        <div class="subtitle">Período: ${periodo.inicio} a ${periodo.fim} • Emitido em ${new Date().toLocaleString('pt-BR')}</div>
      </div>

      <div class="info-grid">
        <div class="info-card">
          <div class="label">Total sem Protocolo</div>
          <div class="value total">R$ ${totalGeral.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="info-card">
          <div class="label">Total de Lotes</div>
          <div class="value">${totalRegistros}</div>
        </div>
        <div class="info-card">
          <div class="label">Total de Atendimentos</div>
          <div class="value">${totalAtendimentos}</div>
        </div>
        <div class="info-card">
          <div class="label">Unidades</div>
          <div class="value">${Object.keys(totaisPorUnidade).length}</div>
        </div>
      </div>

      ${conteudoTabela}
      ${resumoTotais}

      <div class="footer">
        Relatório gerado automaticamente pelo Sys Conciliação Hospitalar
      </div>
    </body>
    </html>
  `
}
