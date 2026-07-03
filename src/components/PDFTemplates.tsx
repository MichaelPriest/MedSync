// =============================================
// NOVO ARQUIVO: components/PDFTemplates.tsx
// =============================================
import React from 'react'

// =============================================
// TEMPLATE: Relatório de Glosas
// =============================================
export const TemplateGlosasPDF = ({ data, periodo, tenant, unidade }) => {
  const totalGlosa = data.reduce((sum, item) => sum + (item.valor || 0), 0)
  const totalCobrado = data.reduce((sum, item) => sum + (item.valor_cobrado || 0), 0)
  
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Relatório de Glosas</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Helvetica', Arial, sans-serif; padding: 40px; color: #1a1a2e; }
        .header { border-bottom: 3px solid #f59e0b; padding-bottom: 20px; margin-bottom: 30px; }
        .header h1 { font-size: 24px; color: #1a1a2e; }
        .header .subtitle { color: #6b7280; font-size: 14px; margin-top: 4px; }
        .info-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 30px; }
        .info-card { background: #f9fafb; padding: 16px; border-radius: 8px; text-align: center; }
        .info-card .label { font-size: 12px; color: #6b7280; }
        .info-card .value { font-size: 20px; font-weight: bold; margin-top: 4px; }
        .info-card .value.total { color: #dc2626; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th { background: #f3f4f6; padding: 12px; text-align: left; font-size: 12px; text-transform: uppercase; color: #6b7280; border-bottom: 2px solid #e5e7eb; }
        td { padding: 12px; border-bottom: 1px solid #e5e7eb; font-size: 13px; }
        .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center; color: #9ca3af; font-size: 12px; }
        .badge { display: inline-block; padding: 2px 10px; border-radius: 12px; font-size: 11px; font-weight: 500; }
        .badge-pendente { background: #fef3c7; color: #d97706; }
        .badge-em_recurso { background: #dbeafe; color: #2563eb; }
        .badge-deferida { background: #d1fae5; color: #059669; }
        .badge-indeferida { background: #fee2e2; color: #dc2626; }
        .badge-cancelada { background: #f3f4f6; color: #6b7280; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        .font-bold { font-weight: bold; }
        .text-red { color: #dc2626; }
        .text-green { color: #059669; }
        .summary-box { background: linear-gradient(135deg, #fef3c7, #fde68a); padding: 20px; border-radius: 12px; margin: 20px 0; }
        .summary-box .row { display: flex; justify-content: space-between; padding: 4px 0; }
        .summary-box .label { color: #92400e; }
        .summary-box .value { font-weight: bold; color: #78350f; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>📋 Relatório de Glosas</h1>
        <div class="subtitle">${tenant?.nome || 'Grupo Hospitalar'} • ${unidade?.nome || 'Todas as Unidades'}</div>
        <div class="subtitle">Período: ${periodo.inicio} a ${periodo.fim}</div>
      </div>

      <div class="info-grid">
        <div class="info-card">
          <div class="label">Total de Glosas</div>
          <div class="value total">R$ ${totalGlosa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="info-card">
          <div class="label">Valor Cobrado</div>
          <div class="value">R$ ${totalCobrado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="info-card">
          <div class="label">Quantidade de Glosas</div>
          <div class="value">${data.length}</div>
        </div>
        <div class="info-card">
          <div class="label">Taxa de Glosa</div>
          <div class="value">${totalCobrado > 0 ? ((totalGlosa / totalCobrado) * 100).toFixed(1) : 0}%</div>
        </div>
      </div>

      <h2 style="font-size: 16px; margin-bottom: 12px; color: #1a1a2e;">📊 Detalhamento das Glosas</h2>
      
      ${data.length > 0 ? `
        <table>
          <thead>
            <tr>
              <th>Unidade</th>
              <th>Convênio</th>
              <th>Código Glosa</th>
              <th>Descrição</th>
              <th class="text-right">Valor</th>
              <th class="text-center">Status</th>
            </tr>
          </thead>
          <tbody>
            ${data.map(item => `
              <tr>
                <td>${item.unidades?.nome || 'N/A'}</td>
                <td>${item.convenios?.nome || 'N/A'}</td>
                <td>${item.codigo_glosa || 'N/A'}</td>
                <td>${item.descricao || item.motivo || 'Sem descrição'}</td>
                <td class="text-right text-red">R$ ${(item.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                <td class="text-center"><span class="badge badge-${item.status || 'pendente'}">${item.status || 'Pendente'}</span></td>
              </tr>
            `).join('')}
          </tbody>
          <tfoot>
            <tr style="font-weight: bold; background: #f9fafb;">
              <td colspan="4" style="text-align: right;">TOTAL</td>
              <td class="text-right text-red">R$ ${totalGlosa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      ` : `
        <p style="text-align: center; color: #9ca3af; padding: 40px 0;">Nenhuma glosa encontrada para o período selecionado.</p>
      `}

      <div class="summary-box">
        <div class="row"><span class="label">Total de Glosas em Aberto:</span><span class="value">${data.filter(g => g.status === 'pendente').length}</span></div>
        <div class="row"><span class="label">Total de Glosas em Recurso:</span><span class="value">${data.filter(g => g.status === 'em_recurso').length}</span></div>
        <div class="row"><span class="label">Total de Glosas Deferidas:</span><span class="value">${data.filter(g => g.status === 'deferida').length}</span></div>
        <div class="row"><span class="label">Total de Glosas Indeferidas:</span><span class="value">${data.filter(g => g.status === 'indeferida').length}</span></div>
      </div>

      <div class="footer">
        Relatório gerado em ${new Date().toLocaleString('pt-BR')} • ${tenant?.nome || ''}
      </div>
    </body>
    </html>
  `
}

// =============================================
// TEMPLATE: Relatório de Pagamentos
// =============================================
export const TemplatePagamentosPDF = ({ data, periodo, tenant, unidade }) => {
  const totalPendente = data.reduce((sum, item) => sum + (item.valor_cobrado || 0), 0)
  const totalPago = data.reduce((sum, item) => sum + (item.valor_pago || 0), 0)
  
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Relatório de Pagamentos Pendentes</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Helvetica', Arial, sans-serif; padding: 40px; color: #1a1a2e; }
        .header { border-bottom: 3px solid #f59e0b; padding-bottom: 20px; margin-bottom: 30px; }
        .header h1 { font-size: 24px; color: #1a1a2e; }
        .header .subtitle { color: #6b7280; font-size: 14px; margin-top: 4px; }
        .info-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 30px; }
        .info-card { background: #f9fafb; padding: 16px; border-radius: 8px; text-align: center; }
        .info-card .label { font-size: 12px; color: #6b7280; }
        .info-card .value { font-size: 20px; font-weight: bold; margin-top: 4px; }
        .info-card .value.total { color: #d97706; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th { background: #f3f4f6; padding: 12px; text-align: left; font-size: 12px; text-transform: uppercase; color: #6b7280; border-bottom: 2px solid #e5e7eb; }
        td { padding: 12px; border-bottom: 1px solid #e5e7eb; font-size: 13px; }
        .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center; color: #9ca3af; font-size: 12px; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        .font-bold { font-weight: bold; }
        .text-amber { color: #d97706; }
        .text-emerald { color: #059669; }
        .text-rose { color: #dc2626; }
        .badge { display: inline-block; padding: 2px 10px; border-radius: 12px; font-size: 11px; font-weight: 500; }
        .badge-pendente { background: #fef3c7; color: #d97706; }
        .badge-processada { background: #dbeafe; color: #2563eb; }
        .badge-conciliada { background: #d1fae5; color: #059669; }
        .status-atrasado { color: #dc2626; font-weight: bold; }
        .status-vencendo { color: #d97706; font-weight: bold; }
        .status-normal { color: #6b7280; }
        .summary-box { background: linear-gradient(135deg, #fef3c7, #fde68a); padding: 20px; border-radius: 12px; margin: 20px 0; }
        .summary-box .row { display: flex; justify-content: space-between; padding: 4px 0; }
        .summary-box .label { color: #92400e; }
        .summary-box .value { font-weight: bold; color: #78350f; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>💰 Relatório de Pagamentos Pendentes</h1>
        <div class="subtitle">${tenant?.nome || 'Grupo Hospitalar'} • ${unidade?.nome || 'Todas as Unidades'}</div>
        <div class="subtitle">Período: ${periodo.inicio} a ${periodo.fim}</div>
      </div>

      <div class="info-grid">
        <div class="info-card">
          <div class="label">Total Pendente</div>
          <div class="value total">R$ ${totalPendente.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="info-card">
          <div class="label">Total Pago</div>
          <div class="value text-emerald">R$ ${totalPago.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="info-card">
          <div class="label">Quantidade</div>
          <div class="value">${data.length}</div>
        </div>
        <div class="info-card">
          <div class="label">Saldo a Receber</div>
          <div class="value text-rose">R$ ${(totalPendente - totalPago).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
      </div>

      <h2 style="font-size: 16px; margin-bottom: 12px; color: #1a1a2e;">📊 Detalhamento dos Pagamentos Pendentes</h2>
      
      ${data.length > 0 ? `
        <table>
          <thead>
            <tr>
              <th>Unidade</th>
              <th>Convênio</th>
              <th>Lote</th>
              <th>Competência</th>
              <th class="text-right">Valor</th>
              <th class="text-center">Previsão</th>
              <th class="text-center">Status</th>
            </tr>
          </thead>
          <tbody>
            ${data.map(item => {
              const dataPrevisao = item.data_pagamento ? new Date(item.data_pagamento) : null
              const hoje = new Date()
              let previsaoText = 'Sem previsão'
              let previsaoClass = 'status-normal'
              
              if (dataPrevisao) {
                const diffTime = dataPrevisao - hoje
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
                
                if (diffDays < 0) {
                  previsaoText = `Atrasado há ${Math.abs(diffDays)} dias`
                  previsaoClass = 'status-atrasado'
                } else if (diffDays === 0) {
                  previsaoText = 'Vence hoje!'
                  previsaoClass = 'status-vencendo'
                } else if (diffDays <= 5) {
                  previsaoText = `Vence em ${diffDays} dias`
                  previsaoClass = 'status-vencendo'
                } else {
                  previsaoText = dataPrevisao.toLocaleDateString('pt-BR')
                  previsaoClass = 'status-normal'
                }
              }
              
              const statusMap = {
                pendente: 'Aguardando',
                processada: 'Em processamento',
                conciliada: 'Conciliada'
              }
              
              return `
                <tr>
                  <td>${item.unidades?.nome || 'N/A'}</td>
                  <td>${item.convenios?.nome || 'N/A'}</td>
                  <td>${item.numero_lote || 'N/A'}</td>
                  <td>${item.data_competencia ? new Date(item.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</td>
                  <td class="text-right">R$ ${(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                  <td class="text-center ${previsaoClass}">${previsaoText}</td>
                  <td class="text-center"><span class="badge badge-${item.status || 'pendente'}">${statusMap[item.status] || item.status || 'Pendente'}</span></td>
                </tr>
              `
            }).join('')}
          </tbody>
          <tfoot>
            <tr style="font-weight: bold; background: #f9fafb;">
              <td colspan="4" style="text-align: right;">TOTAL</td>
              <td class="text-right text-amber">R$ ${totalPendente.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
              <td colspan="2"></td>
            </tr>
          </tfoot>
        </table>
      ` : `
        <p style="text-align: center; color: #9ca3af; padding: 40px 0;">Nenhum pagamento pendente encontrado para o período selecionado.</p>
      `}

      <div class="summary-box">
        <div class="row"><span class="label">Aguardando Pagamento:</span><span class="value">${data.filter(p => p.status === 'pendente').length}</span></div>
        <div class="row"><span class="label">Em Processamento:</span><span class="value">${data.filter(p => p.status === 'processada').length}</span></div>
        <div class="row"><span class="label">Com Atraso:</span><span class="value">${data.filter(p => {
          if (!p.data_pagamento) return false
          return new Date(p.data_pagamento) < new Date()
        }).length}</span></div>
      </div>

      <div class="footer">
        Relatório gerado em ${new Date().toLocaleString('pt-BR')} • ${tenant?.nome || ''}
      </div>
    </body>
    </html>
  `
}

// =============================================
// TEMPLATE: Relatório de Recursos
// =============================================
export const TemplateRecursosPDF = ({ data, periodo, tenant, unidade }) => {
  const totalSolicitado = data.reduce((sum, item) => sum + (item.valor_solicitado || 0), 0)
  const totalGlosaOriginal = data.reduce((sum, item) => sum + (item.glosas?.valor || 0), 0)
  
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Relatório de Recursos</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Helvetica', Arial, sans-serif; padding: 40px; color: #1a1a2e; }
        .header { border-bottom: 3px solid #8b5cf6; padding-bottom: 20px; margin-bottom: 30px; }
        .header h1 { font-size: 24px; color: #1a1a2e; }
        .header .subtitle { color: #6b7280; font-size: 14px; margin-top: 4px; }
        .info-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 30px; }
        .info-card { background: #f9fafb; padding: 16px; border-radius: 8px; text-align: center; }
        .info-card .label { font-size: 12px; color: #6b7280; }
        .info-card .value { font-size: 20px; font-weight: bold; margin-top: 4px; }
        .info-card .value.total { color: #7c3aed; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th { background: #f3f4f6; padding: 12px; text-align: left; font-size: 12px; text-transform: uppercase; color: #6b7280; border-bottom: 2px solid #e5e7eb; }
        td { padding: 12px; border-bottom: 1px solid #e5e7eb; font-size: 13px; }
        .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center; color: #9ca3af; font-size: 12px; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        .font-bold { font-weight: bold; }
        .text-purple { color: #7c3aed; }
        .text-rose { color: #dc2626; }
        .text-emerald { color: #059669; }
        .badge { display: inline-block; padding: 2px 10px; border-radius: 12px; font-size: 11px; font-weight: 500; }
        .badge-aberto { background: #fef3c7; color: #d97706; }
        .badge-em_analise { background: #dbeafe; color: #2563eb; }
        .badge-deferido { background: #d1fae5; color: #059669; }
        .badge-indeferido { background: #fee2e2; color: #dc2626; }
        .justificativa { background: #f9fafb; padding: 8px 12px; border-radius: 4px; font-size: 12px; color: #4b5563; max-width: 200px; }
        .summary-box { background: linear-gradient(135deg, #ede9fe, #c4b5fd); padding: 20px; border-radius: 12px; margin: 20px 0; }
        .summary-box .row { display: flex; justify-content: space-between; padding: 4px 0; }
        .summary-box .label { color: #5b21b6; }
        .summary-box .value { font-weight: bold; color: #4c1d95; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>⚖️ Relatório de Recursos</h1>
        <div class="subtitle">${tenant?.nome || 'Grupo Hospitalar'} • ${unidade?.nome || 'Todas as Unidades'}</div>
        <div class="subtitle">Período: ${periodo.inicio} a ${periodo.fim}</div>
      </div>

      <div class="info-grid">
        <div class="info-card">
          <div class="label">Total Solicitado</div>
          <div class="value total">R$ ${totalSolicitado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="info-card">
          <div class="label">Valor Original em Glosa</div>
          <div class="value text-rose">R$ ${totalGlosaOriginal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="info-card">
          <div class="label">Quantidade</div>
          <div class="value">${data.length}</div>
        </div>
        <div class="info-card">
          <div class="label">Taxa de Aprovação</div>
          <div class="value">${data.filter(r => r.status === 'deferido').length > 0 ? ((data.filter(r => r.status === 'deferido').length / data.length) * 100).toFixed(1) : 0}%</div>
        </div>
      </div>

      <h2 style="font-size: 16px; margin-bottom: 12px; color: #1a1a2e;">📊 Detalhamento dos Recursos</h2>
      
      ${data.length > 0 ? `
        <table>
          <thead>
            <tr>
              <th>Unidade</th>
              <th>Protocolo</th>
              <th>Justificativa</th>
              <th class="text-right">Valor Original</th>
              <th class="text-right">Valor Solicitado</th>
              <th class="text-center">Status</th>
            </tr>
          </thead>
          <tbody>
            ${data.map(item => `
              <tr>
                <td>${item.unidades?.nome || 'N/A'}</td>
                <td>${item.numero_protocolo || 'N/A'}</td>
                <td><div class="justificativa">${item.justificativa || 'Sem justificativa'}</div></td>
                <td class="text-right text-rose">R$ ${(item.glosas?.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                <td class="text-right text-emerald">R$ ${(item.valor_solicitado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                <td class="text-center"><span class="badge badge-${item.status || 'aberto'}">${item.status || 'Aberto'}</span></td>
              </tr>
            `).join('')}
          </tbody>
          <tfoot>
            <tr style="font-weight: bold; background: #f9fafb;">
              <td colspan="3" style="text-align: right;">TOTAL</td>
              <td class="text-right text-rose">R$ ${totalGlosaOriginal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
              <td class="text-right text-purple">R$ ${totalSolicitado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      ` : `
        <p style="text-align: center; color: #9ca3af; padding: 40px 0;">Nenhum recurso encontrado para o período selecionado.</p>
      `}

      <div class="summary-box">
        <div class="row"><span class="label">Recursos em Aberto:</span><span class="value">${data.filter(r => r.status === 'aberto').length}</span></div>
        <div class="row"><span class="label">Recursos em Análise:</span><span class="value">${data.filter(r => r.status === 'em_analise').length}</span></div>
        <div class="row"><span class="label">Recursos Deferidos:</span><span class="value">${data.filter(r => r.status === 'deferido').length}</span></div>
        <div class="row"><span class="label">Recursos Indeferidos:</span><span class="value">${data.filter(r => r.status === 'indeferido').length}</span></div>
      </div>

      <div class="footer">
        Relatório gerado em ${new Date().toLocaleString('pt-BR')} • ${tenant?.nome || ''}
      </div>
    </body>
    </html>
  `
}

// =============================================
// TEMPLATE: Relatório de Notas Fiscais
// =============================================
export const TemplateNotasFiscaisPDF = ({ data, periodo, tenant, unidade }) => {
  const totalNotas = data.reduce((sum, item) => sum + (item.valor_cobrado || 0), 0)
  
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Relatório de Notas Fiscais Pendentes</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Helvetica', Arial, sans-serif; padding: 40px; color: #1a1a2e; }
        .header { border-bottom: 3px solid #3b82f6; padding-bottom: 20px; margin-bottom: 30px; }
        .header h1 { font-size: 24px; color: #1a1a2e; }
        .header .subtitle { color: #6b7280; font-size: 14px; margin-top: 4px; }
        .info-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-bottom: 30px; }
        .info-card { background: #f9fafb; padding: 16px; border-radius: 8px; text-align: center; }
        .info-card .label { font-size: 12px; color: #6b7280; }
        .info-card .value { font-size: 20px; font-weight: bold; margin-top: 4px; }
        .info-card .value.total { color: #2563eb; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th { background: #f3f4f6; padding: 12px; text-align: left; font-size: 12px; text-transform: uppercase; color: #6b7280; border-bottom: 2px solid #e5e7eb; }
        td { padding: 12px; border-bottom: 1px solid #e5e7eb; font-size: 13px; }
        .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center; color: #9ca3af; font-size: 12px; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        .font-bold { font-weight: bold; }
        .text-blue { color: #2563eb; }
        .badge { display: inline-block; padding: 2px 10px; border-radius: 12px; font-size: 11px; font-weight: 500; }
        .badge-pendente { background: #fef3c7; color: #d97706; }
        .badge-emitida { background: #d1fae5; color: #059669; }
        .badge-cancelada { background: #fee2e2; color: #dc2626; }
        .summary-box { background: linear-gradient(135deg, #dbeafe, #93c5fd); padding: 20px; border-radius: 12px; margin: 20px 0; }
        .summary-box .row { display: flex; justify-content: space-between; padding: 4px 0; }
        .summary-box .label { color: #1e40af; }
        .summary-box .value { font-weight: bold; color: #1e3a8a; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>📄 Relatório de Notas Fiscais Pendentes</h1>
        <div class="subtitle">${tenant?.nome || 'Grupo Hospitalar'} • ${unidade?.nome || 'Todas as Unidades'}</div>
        <div class="subtitle">Período: ${periodo.inicio} a ${periodo.fim}</div>
      </div>

      <div class="info-grid">
        <div class="info-card">
          <div class="label">Total em Notas Pendentes</div>
          <div class="value total">R$ ${totalNotas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="info-card">
          <div class="label">Quantidade de Notas</div>
          <div class="value">${data.length}</div>
        </div>
        <div class="info-card">
          <div class="label">Média por Nota</div>
          <div class="value">R$ ${data.length > 0 ? (totalNotas / data.length).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '0,00'}</div>
        </div>
      </div>

      <h2 style="font-size: 16px; margin-bottom: 12px; color: #1a1a2e;">📊 Detalhamento das Notas Fiscais Pendentes</h2>
      
      ${data.length > 0 ? `
        <table>
          <thead>
            <tr>
              <th>Unidade</th>
              <th>Convênio</th>
              <th>Lote</th>
              <th>Competência</th>
              <th class="text-right">Valor</th>
              <th class="text-center">Status</th>
            </tr>
          </thead>
          <tbody>
            ${data.map(item => `
              <tr>
                <td>${item.unidades?.nome || 'N/A'}</td>
                <td>${item.convenios?.nome || 'N/A'}</td>
                <td>${item.numero_lote || 'N/A'}</td>
                <td>${item.data_competencia ? new Date(item.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</td>
                <td class="text-right text-blue">R$ ${(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                <td class="text-center"><span class="badge badge-pendente">Pendente</span></td>
              </tr>
            `).join('')}
          </tbody>
          <tfoot>
            <tr style="font-weight: bold; background: #f9fafb;">
              <td colspan="4" style="text-align: right;">TOTAL</td>
              <td class="text-right text-blue">R$ ${totalNotas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      ` : `
        <p style="text-align: center; color: #9ca3af; padding: 40px 0;">Nenhuma nota fiscal pendente encontrada para o período selecionado.</p>
      `}

      <div class="footer">
        Relatório gerado em ${new Date().toLocaleString('pt-BR')} • ${tenant?.nome || ''}
      </div>
    </body>
    </html>
  `
}

// =============================================
// TEMPLATE: Relatório de Protocolos
// =============================================
export const TemplateProtocolosPDF = ({ data, periodo, tenant, unidade }) => {
  const totalSemProtocolo = data.reduce((sum, item) => sum + (item.valor_cobrado || 0), 0)
  
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Relatório de Protocolos Pendentes</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Helvetica', Arial, sans-serif; padding: 40px; color: #1a1a2e; }
        .header { border-bottom: 3px solid #6b7280; padding-bottom: 20px; margin-bottom: 30px; }
        .header h1 { font-size: 24px; color: #1a1a2e; }
        .header .subtitle { color: #6b7280; font-size: 14px; margin-top: 4px; }
        .info-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-bottom: 30px; }
        .info-card { background: #f9fafb; padding: 16px; border-radius: 8px; text-align: center; }
        .info-card .label { font-size: 12px; color: #6b7280; }
        .info-card .value { font-size: 20px; font-weight: bold; margin-top: 4px; }
        .info-card .value.total { color: #4b5563; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th { background: #f3f4f6; padding: 12px; text-align: left; font-size: 12px; text-transform: uppercase; color: #6b7280; border-bottom: 2px solid #e5e7eb; }
        td { padding: 12px; border-bottom: 1px solid #e5e7eb; font-size: 13px; }
        .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center; color: #9ca3af; font-size: 12px; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        .font-bold { font-weight: bold; }
        .text-gray { color: #4b5563; }
        .badge { display: inline-block; padding: 2px 10px; border-radius: 12px; font-size: 11px; font-weight: 500; }
        .badge-sem_protocolo { background: #f3f4f6; color: #6b7280; }
        .badge-processada { background: #dbeafe; color: #2563eb; }
        .badge-conciliada { background: #d1fae5; color: #059669; }
        .summary-box { background: linear-gradient(135deg, #f3f4f6, #d1d5db); padding: 20px; border-radius: 12px; margin: 20px 0; }
        .summary-box .row { display: flex; justify-content: space-between; padding: 4px 0; }
        .summary-box .label { color: #374151; }
        .summary-box .value { font-weight: bold; color: #1f2937; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>🔢 Relatório de Protocolos Pendentes</h1>
        <div class="subtitle">${tenant?.nome || 'Grupo Hospitalar'} • ${unidade?.nome || 'Todas as Unidades'}</div>
        <div class="subtitle">Período: ${periodo.inicio} a ${periodo.fim}</div>
      </div>

      <div class="info-grid">
        <div class="info-card">
          <div class="label">Total sem Protocolo</div>
          <div class="value total">R$ ${totalSemProtocolo.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="info-card">
          <div class="label">Quantidade de Registros</div>
          <div class="value">${data.length}</div>
        </div>
        <div class="info-card">
          <div class="label">Média por Registro</div>
          <div class="value">R$ ${data.length > 0 ? (totalSemProtocolo / data.length).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '0,00'}</div>
        </div>
      </div>

      <h2 style="font-size: 16px; margin-bottom: 12px; color: #1a1a2e;">📊 Detalhamento dos Registros sem Protocolo</h2>
      
      ${data.length > 0 ? `
        <table>
          <thead>
            <tr>
              <th>Unidade</th>
              <th>Convênio</th>
              <th>Lote</th>
              <th>Competência</th>
              <th class="text-right">Valor</th>
              <th class="text-center">Status</th>
            </tr>
          </thead>
          <tbody>
            ${data.map(item => `
              <tr>
                <td>${item.unidades?.nome || 'N/A'}</td>
                <td>${item.convenios?.nome || 'N/A'}</td>
                <td>${item.numero_lote || 'N/A'}</td>
                <td>${item.data_competencia ? new Date(item.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</td>
                <td class="text-right text-gray">R$ ${(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                <td class="text-center"><span class="badge badge-sem_protocolo">Sem Protocolo</span></td>
              </tr>
            `).join('')}
          </tbody>
          <tfoot>
            <tr style="font-weight: bold; background: #f9fafb;">
              <td colspan="4" style="text-align: right;">TOTAL</td>
              <td class="text-right text-gray">R$ ${totalSemProtocolo.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      ` : `
        <p style="text-align: center; color: #9ca3af; padding: 40px 0;">Nenhum registro sem protocolo encontrado para o período selecionado.</p>
      `}

      <div class="footer">
        Relatório gerado em ${new Date().toLocaleString('pt-BR')} • ${tenant?.nome || ''}
      </div>
    </body>
    </html>
  `
}
