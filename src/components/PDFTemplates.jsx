// =============================================
// ARQUIVO: components/PDFTemplates.jsx (VERSÃO MELHORADA)
// =============================================
import React from 'react'

// =============================================
// UTILITÁRIOS PARA AGRUPAMENTO
// =============================================
const agruparPorUnidade = (data) => {
  const grupos = {}
  data.forEach(item => {
    const key = item.unidades?.id || 'sem_unidade'
    if (!grupos[key]) {
      grupos[key] = {
        id: key,
        nome: item.unidades?.nome || 'Sem Unidade',
        itens: [],
        total: 0
      }
    }
    grupos[key].itens.push(item)
    grupos[key].total += (item.valor || item.valor_cobrado || 0)
  })
  return Object.values(grupos).sort((a, b) => b.total - a.total)
}

const agruparPorConvenio = (data) => {
  const grupos = {}
  data.forEach(item => {
    const key = item.convenios?.id || 'sem_convenio'
    if (!grupos[key]) {
      grupos[key] = {
        id: key,
        nome: item.convenios?.nome || 'Sem Convênio',
        itens: [],
        total: 0
      }
    }
    grupos[key].itens.push(item)
    grupos[key].total += (item.valor || item.valor_cobrado || 0)
  })
  return Object.values(grupos).sort((a, b) => b.total - a.total)
}

const agruparPorCompetencia = (data) => {
  const grupos = {}
  data.forEach(item => {
    const dataCompetencia = item.data_competencia || item.created_at
    const key = dataCompetencia ? new Date(dataCompetencia).toISOString().split('T')[0] : 'sem_data'
    if (!grupos[key]) {
      grupos[key] = {
        id: key,
        label: dataCompetencia ? new Date(dataCompetencia).toLocaleDateString('pt-BR') : 'Sem Data',
        itens: [],
        total: 0,
        mes: dataCompetencia ? new Date(dataCompetencia).getMonth() : 0,
        ano: dataCompetencia ? new Date(dataCompetencia).getFullYear() : 0
      }
    }
    grupos[key].itens.push(item)
    grupos[key].total += (item.valor || item.valor_cobrado || 0)
  })
  return Object.values(grupos).sort((a, b) => {
    if (a.ano !== b.ano) return b.ano - a.ano
    return b.mes - a.mes
  })
}

// =============================================
// TEMPLATE: Relatório de Glosas com Agrupamentos
// =============================================
export const TemplateGlosasPDF = ({ data, periodo, tenant, unidade }) => {
  const totalGlosa = data.reduce((sum, item) => sum + (item.valor || 0), 0)
  const totalCobrado = data.reduce((sum, item) => sum + (item.valor_cobrado || 0), 0)
  
  const gruposUnidade = agruparPorUnidade(data)
  const gruposConvenio = agruparPorConvenio(data)
  const gruposCompetencia = agruparPorCompetencia(data)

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
        
        .section { margin: 30px 0; }
        .section-title { font-size: 18px; font-weight: bold; color: #1a1a2e; margin-bottom: 15px; padding-bottom: 8px; border-bottom: 2px solid #e5e7eb; }
        .group-card { background: #f9fafb; border-radius: 8px; padding: 16px; margin-bottom: 16px; border-left: 4px solid #f59e0b; }
        .group-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
        .group-name { font-weight: bold; font-size: 16px; color: #1a1a2e; }
        .group-total { font-weight: bold; color: #dc2626; font-size: 16px; }
        .group-subtotal { font-size: 13px; color: #6b7280; }
        .group-subtotal span { font-weight: bold; color: #1a1a2e; }
        
        table { width: 100%; border-collapse: collapse; margin-top: 8px; }
        th { background: #f3f4f6; padding: 8px 12px; text-align: left; font-size: 11px; text-transform: uppercase; color: #6b7280; border-bottom: 2px solid #e5e7eb; }
        td { padding: 8px 12px; border-bottom: 1px solid #e5e7eb; font-size: 12px; }
        .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center; color: #9ca3af; font-size: 12px; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        .font-bold { font-weight: bold; }
        .text-red { color: #dc2626; }
        .text-green { color: #059669; }
        .text-gray { color: #6b7280; }
        .badge { display: inline-block; padding: 2px 10px; border-radius: 12px; font-size: 10px; font-weight: 500; }
        .badge-pendente { background: #fef3c7; color: #d97706; }
        .badge-em_recurso { background: #dbeafe; color: #2563eb; }
        .badge-deferida { background: #d1fae5; color: #059669; }
        .badge-indeferida { background: #fee2e2; color: #dc2626; }
        .badge-cancelada { background: #f3f4f6; color: #6b7280; }
        .summary-box { background: linear-gradient(135deg, #fef3c7, #fde68a); padding: 20px; border-radius: 12px; margin: 20px 0; }
        .summary-box .row { display: flex; justify-content: space-between; padding: 4px 0; }
        .summary-box .label { color: #92400e; }
        .summary-box .value { font-weight: bold; color: #78350f; }
        .page-break { page-break-after: always; }
        .empty-state { text-align: center; color: #9ca3af; padding: 20px 0; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>📋 Relatório de Glosas</h1>
        <div class="subtitle">${tenant?.nome || 'Grupo Hospitalar'} • ${unidade?.nome || 'Todas as Unidades'}</div>
        <div class="subtitle">Período: ${periodo.inicio} a ${periodo.fim}</div>
        <div class="subtitle">Total de Registros: ${data.length}</div>
      </div>

      <!-- Resumo Geral -->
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
          <div class="label">Quantidade</div>
          <div class="value">${data.length}</div>
        </div>
        <div class="info-card">
          <div class="label">Taxa de Glosa</div>
          <div class="value">${totalCobrado > 0 ? ((totalGlosa / totalCobrado) * 100).toFixed(1) : 0}%</div>
        </div>
      </div>

      <!-- AGUPAMENTO POR UNIDADE -->
      <div class="section">
        <h2 class="section-title">🏥 Por Unidade</h2>
        ${gruposUnidade.length > 0 ? gruposUnidade.map(grupo => `
          <div class="group-card">
            <div class="group-header">
              <span class="group-name">${grupo.nome}</span>
              <span class="group-total">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </div>
            <div class="group-subtotal">${grupo.itens.length} registro(s) • ${((grupo.total / totalGlosa) * 100).toFixed(1)}% do total</div>
            <table>
              <thead>
                <tr>
                  <th>Convênio</th>
                  <th>Código</th>
                  <th>Descrição</th>
                  <th class="text-right">Valor</th>
                  <th class="text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                ${grupo.itens.map(item => `
                  <tr>
                    <td>${item.convenios?.nome || 'N/A'}</td>
                    <td>${item.codigo_glosa || 'N/A'}</td>
                    <td>${item.descricao || item.motivo || 'Sem descrição'}</td>
                    <td class="text-right text-red">R$ ${(item.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                    <td class="text-center"><span class="badge ${getStatusBadge(item.status)}">${item.status || 'Pendente'}</span></td>
                  </tr>
                `).join('')}
                <tr style="font-weight: bold; background: #f3f4f6;">
                  <td colspan="3" class="text-right">Subtotal</td>
                  <td class="text-right text-red">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                  <td></td>
                </tr>
              </tbody>
            </table>
          </div>
        `).join('') : `
          <div class="empty-state">Nenhuma unidade encontrada</div>
        `}
      </div>

      <!-- AGUPAMENTO POR CONVÊNIO -->
      <div class="section page-break">
        <h2 class="section-title">🤝 Por Convênio</h2>
        ${gruposConvenio.length > 0 ? gruposConvenio.map(grupo => `
          <div class="group-card" style="border-left-color: #8b5cf6;">
            <div class="group-header">
              <span class="group-name">${grupo.nome}</span>
              <span class="group-total">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </div>
            <div class="group-subtotal">${grupo.itens.length} registro(s) • ${((grupo.total / totalGlosa) * 100).toFixed(1)}% do total</div>
            <table>
              <thead>
                <tr>
                  <th>Unidade</th>
                  <th>Código</th>
                  <th>Descrição</th>
                  <th class="text-right">Valor</th>
                  <th class="text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                ${grupo.itens.map(item => `
                  <tr>
                    <td>${item.unidades?.nome || 'N/A'}</td>
                    <td>${item.codigo_glosa || 'N/A'}</td>
                    <td>${item.descricao || item.motivo || 'Sem descrição'}</td>
                    <td class="text-right text-red">R$ ${(item.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                    <td class="text-center"><span class="badge ${getStatusBadge(item.status)}">${item.status || 'Pendente'}</span></td>
                  </tr>
                `).join('')}
                <tr style="font-weight: bold; background: #f3f4f6;">
                  <td colspan="3" class="text-right">Subtotal</td>
                  <td class="text-right text-red">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                  <td></td>
                </tr>
              </tbody>
            </table>
          </div>
        `).join('') : `
          <div class="empty-state">Nenhum convênio encontrado</div>
        `}
      </div>

      <!-- AGUPAMENTO POR COMPETÊNCIA -->
      <div class="section page-break">
        <h2 class="section-title">📅 Por Competência</h2>
        ${gruposCompetencia.length > 0 ? gruposCompetencia.map(grupo => `
          <div class="group-card" style="border-left-color: #3b82f6;">
            <div class="group-header">
              <span class="group-name">${grupo.label}</span>
              <span class="group-total">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </div>
            <div class="group-subtotal">${grupo.itens.length} registro(s) • ${((grupo.total / totalGlosa) * 100).toFixed(1)}% do total</div>
            <table>
              <thead>
                <tr>
                  <th>Unidade</th>
                  <th>Convênio</th>
                  <th>Código</th>
                  <th class="text-right">Valor</th>
                  <th class="text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                ${grupo.itens.map(item => `
                  <tr>
                    <td>${item.unidades?.nome || 'N/A'}</td>
                    <td>${item.convenios?.nome || 'N/A'}</td>
                    <td>${item.codigo_glosa || 'N/A'}</td>
                    <td class="text-right text-red">R$ ${(item.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                    <td class="text-center"><span class="badge ${getStatusBadge(item.status)}">${item.status || 'Pendente'}</span></td>
                  </tr>
                `).join('')}
                <tr style="font-weight: bold; background: #f3f4f6;">
                  <td colspan="3" class="text-right">Subtotal</td>
                  <td class="text-right text-red">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                  <td></td>
                </tr>
              </tbody>
            </table>
          </div>
        `).join('') : `
          <div class="empty-state">Nenhuma competência encontrada</div>
        `}
      </div>

      <div class="summary-box">
        <div class="row"><span class="label">Total de Glosas em Aberto:</span><span class="value">${data.filter(g => g.status === 'pendente').length}</span></div>
        <div class="row"><span class="label">Total de Glosas em Recurso:</span><span class="value">${data.filter(g => g.status === 'em_recurso').length}</span></div>
        <div class="row"><span class="label">Total de Glosas Deferidas:</span><span class="value">${data.filter(g => g.status === 'deferida').length}</span></div>
        <div class="row"><span class="label">Total de Glosas Indeferidas:</span><span class="value">${data.filter(g => g.status === 'indeferida').length}</span></div>
        <div class="row"><span class="label">Total de Unidades:</span><span class="value">${gruposUnidade.length}</span></div>
        <div class="row"><span class="label">Total de Convênios:</span><span class="value">${gruposConvenio.length}</span></div>
        <div class="row"><span class="label">Total de Competências:</span><span class="value">${gruposCompetencia.length}</span></div>
      </div>

      <div class="footer">
        Relatório gerado em ${new Date().toLocaleString('pt-BR')} • ${tenant?.nome || ''}
      </div>
    </body>
    </html>
  `
}

// =============================================
// TEMPLATE: Relatório de Pagamentos com Agrupamentos
// =============================================
export const TemplatePagamentosPDF = ({ data, periodo, tenant, unidade }) => {
  const totalPendente = data.reduce((sum, item) => sum + (item.valor_cobrado || 0), 0)
  const totalPago = data.reduce((sum, item) => sum + (item.valor_pago || 0), 0)
  
  const gruposUnidade = agruparPorUnidade(data)
  const gruposConvenio = agruparPorConvenio(data)
  const gruposCompetencia = agruparPorCompetencia(data)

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
        .section { margin: 30px 0; }
        .section-title { font-size: 18px; font-weight: bold; color: #1a1a2e; margin-bottom: 15px; padding-bottom: 8px; border-bottom: 2px solid #e5e7eb; }
        .group-card { background: #f9fafb; border-radius: 8px; padding: 16px; margin-bottom: 16px; border-left: 4px solid #f59e0b; }
        .group-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
        .group-name { font-weight: bold; font-size: 16px; color: #1a1a2e; }
        .group-total { font-weight: bold; color: #d97706; font-size: 16px; }
        .group-subtotal { font-size: 13px; color: #6b7280; }
        table { width: 100%; border-collapse: collapse; margin-top: 8px; }
        th { background: #f3f4f6; padding: 8px 12px; text-align: left; font-size: 11px; text-transform: uppercase; color: #6b7280; border-bottom: 2px solid #e5e7eb; }
        td { padding: 8px 12px; border-bottom: 1px solid #e5e7eb; font-size: 12px; }
        .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center; color: #9ca3af; font-size: 12px; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        .font-bold { font-weight: bold; }
        .text-amber { color: #d97706; }
        .text-emerald { color: #059669; }
        .text-rose { color: #dc2626; }
        .badge { display: inline-block; padding: 2px 10px; border-radius: 12px; font-size: 10px; font-weight: 500; }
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
        .page-break { page-break-after: always; }
        .empty-state { text-align: center; color: #9ca3af; padding: 20px 0; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>💰 Relatório de Pagamentos Pendentes</h1>
        <div class="subtitle">${tenant?.nome || 'Grupo Hospitalar'} • ${unidade?.nome || 'Todas as Unidades'}</div>
        <div class="subtitle">Período: ${periodo.inicio} a ${periodo.fim}</div>
        <div class="subtitle">Total de Registros: ${data.length}</div>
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

      <!-- Por Unidade -->
      <div class="section">
        <h2 class="section-title">🏥 Por Unidade</h2>
        ${gruposUnidade.length > 0 ? gruposUnidade.map(grupo => `
          <div class="group-card">
            <div class="group-header">
              <span class="group-name">${grupo.nome}</span>
              <span class="group-total">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </div>
            <div class="group-subtotal">${grupo.itens.length} registro(s) • ${((grupo.total / totalPendente) * 100).toFixed(1)}% do total</div>
            <table>
              <thead>
                <tr>
                  <th>Convênio</th>
                  <th>Lote</th>
                  <th>Competência</th>
                  <th class="text-right">Valor</th>
                  <th class="text-center">Previsão</th>
                </tr>
              </thead>
              <tbody>
                ${grupo.itens.map(item => {
                  const dataPrevisao = item.data_pagamento ? new Date(item.data_pagamento) : null
                  const hoje = new Date()
                  let previsaoText = 'Sem previsão'
                  let previsaoClass = 'status-normal'
                  
                  if (dataPrevisao) {
                    const diffDays = Math.ceil((dataPrevisao - hoje) / (1000 * 60 * 60 * 24))
                    if (diffDays < 0) { previsaoText = 'Atrasado'; previsaoClass = 'status-atrasado' }
                    else if (diffDays <= 5) { previsaoText = 'Vence em breve'; previsaoClass = 'status-vencendo' }
                    else { previsaoText = dataPrevisao.toLocaleDateString('pt-BR'); previsaoClass = 'status-normal' }
                  }
                  
                  return `
                    <tr>
                      <td>${item.convenios?.nome || 'N/A'}</td>
                      <td>${item.numero_lote || 'N/A'}</td>
                      <td>${item.data_competencia ? new Date(item.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</td>
                      <td class="text-right text-amber">R$ ${(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                      <td class="text-center ${previsaoClass}">${previsaoText}</td>
                    </tr>
                  `
                }).join('')}
                <tr style="font-weight: bold; background: #f3f4f6;">
                  <td colspan="3" class="text-right">Subtotal</td>
                  <td class="text-right text-amber">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                  <td></td>
                </tr>
              </tbody>
            </table>
          </div>
        `).join('') : `
          <div class="empty-state">Nenhuma unidade encontrada</div>
        `}
      </div>

      <!-- Por Convênio -->
      <div class="section page-break">
        <h2 class="section-title">🤝 Por Convênio</h2>
        ${gruposConvenio.length > 0 ? gruposConvenio.map(grupo => `
          <div class="group-card" style="border-left-color: #8b5cf6;">
            <div class="group-header">
              <span class="group-name">${grupo.nome}</span>
              <span class="group-total">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </div>
            <div class="group-subtotal">${grupo.itens.length} registro(s) • ${((grupo.total / totalPendente) * 100).toFixed(1)}% do total</div>
            <table>
              <thead>
                <tr>
                  <th>Unidade</th>
                  <th>Lote</th>
                  <th>Competência</th>
                  <th class="text-right">Valor</th>
                  <th class="text-center">Previsão</th>
                </tr>
              </thead>
              <tbody>
                ${grupo.itens.map(item => {
                  const dataPrevisao = item.data_pagamento ? new Date(item.data_pagamento) : null
                  const hoje = new Date()
                  let previsaoText = 'Sem previsão'
                  let previsaoClass = 'status-normal'
                  
                  if (dataPrevisao) {
                    const diffDays = Math.ceil((dataPrevisao - hoje) / (1000 * 60 * 60 * 24))
                    if (diffDays < 0) { previsaoText = 'Atrasado'; previsaoClass = 'status-atrasado' }
                    else if (diffDays <= 5) { previsaoText = 'Vence em breve'; previsaoClass = 'status-vencendo' }
                    else { previsaoText = dataPrevisao.toLocaleDateString('pt-BR'); previsaoClass = 'status-normal' }
                  }
                  
                  return `
                    <tr>
                      <td>${item.unidades?.nome || 'N/A'}</td>
                      <td>${item.numero_lote || 'N/A'}</td>
                      <td>${item.data_competencia ? new Date(item.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</td>
                      <td class="text-right text-amber">R$ ${(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                      <td class="text-center ${previsaoClass}">${previsaoText}</td>
                    </tr>
                  `
                }).join('')}
                <tr style="font-weight: bold; background: #f3f4f6;">
                  <td colspan="3" class="text-right">Subtotal</td>
                  <td class="text-right text-amber">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                  <td></td>
                </tr>
              </tbody>
            </table>
          </div>
        `).join('') : `
          <div class="empty-state">Nenhum convênio encontrado</div>
        `}
      </div>

      <!-- Por Competência -->
      <div class="section page-break">
        <h2 class="section-title">📅 Por Competência</h2>
        ${gruposCompetencia.length > 0 ? gruposCompetencia.map(grupo => `
          <div class="group-card" style="border-left-color: #3b82f6;">
            <div class="group-header">
              <span class="group-name">${grupo.label}</span>
              <span class="group-total">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </div>
            <div class="group-subtotal">${grupo.itens.length} registro(s) • ${((grupo.total / totalPendente) * 100).toFixed(1)}% do total</div>
            <table>
              <thead>
                <tr>
                  <th>Unidade</th>
                  <th>Convênio</th>
                  <th>Lote</th>
                  <th class="text-right">Valor</th>
                </tr>
              </thead>
              <tbody>
                ${grupo.itens.map(item => `
                  <tr>
                    <td>${item.unidades?.nome || 'N/A'}</td>
                    <td>${item.convenios?.nome || 'N/A'}</td>
                    <td>${item.numero_lote || 'N/A'}</td>
                    <td class="text-right text-amber">R$ ${(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                  </tr>
                `).join('')}
                <tr style="font-weight: bold; background: #f3f4f6;">
                  <td colspan="3" class="text-right">Subtotal</td>
                  <td class="text-right text-amber">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                </tr>
              </tbody>
            </table>
          </div>
        `).join('') : `
          <div class="empty-state">Nenhuma competência encontrada</div>
        `}
      </div>

      <div class="summary-box">
        <div class="row"><span class="label">Aguardando Pagamento:</span><span class="value">${data.filter(p => p.status === 'pendente').length}</span></div>
        <div class="row"><span class="label">Em Processamento:</span><span class="value">${data.filter(p => p.status === 'processada').length}</span></div>
        <div class="row"><span class="label">Com Atraso:</span><span class="value">${data.filter(p => p.data_pagamento && new Date(p.data_pagamento) < new Date()).length}</span></div>
        <div class="row"><span class="label">Total de Unidades:</span><span class="value">${gruposUnidade.length}</span></div>
        <div class="row"><span class="label">Total de Convênios:</span><span class="value">${gruposConvenio.length}</span></div>
        <div class="row"><span class="label">Total de Competências:</span><span class="value">${gruposCompetencia.length}</span></div>
      </div>

      <div class="footer">
        Relatório gerado em ${new Date().toLocaleString('pt-BR')} • ${tenant?.nome || ''}
      </div>
    </body>
    </html>
  `
}

// =============================================
// TEMPLATE: Relatório de Recursos com Agrupamentos
// =============================================
export const TemplateRecursosPDF = ({ data, periodo, tenant, unidade }) => {
  const totalSolicitado = data.reduce((sum, item) => sum + (item.valor_solicitado || 0), 0)
  const totalGlosaOriginal = data.reduce((sum, item) => sum + (item.glosas?.valor || 0), 0)
  
  const gruposUnidade = agruparPorUnidade(data)
  const gruposConvenio = agruparPorConvenio(data)
  const gruposCompetencia = agruparPorCompetencia(data)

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
        .section { margin: 30px 0; }
        .section-title { font-size: 18px; font-weight: bold; color: #1a1a2e; margin-bottom: 15px; padding-bottom: 8px; border-bottom: 2px solid #e5e7eb; }
        .group-card { background: #f9fafb; border-radius: 8px; padding: 16px; margin-bottom: 16px; border-left: 4px solid #8b5cf6; }
        .group-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
        .group-name { font-weight: bold; font-size: 16px; color: #1a1a2e; }
        .group-total { font-weight: bold; color: #7c3aed; font-size: 16px; }
        .group-subtotal { font-size: 13px; color: #6b7280; }
        table { width: 100%; border-collapse: collapse; margin-top: 8px; }
        th { background: #f3f4f6; padding: 8px 12px; text-align: left; font-size: 11px; text-transform: uppercase; color: #6b7280; border-bottom: 2px solid #e5e7eb; }
        td { padding: 8px 12px; border-bottom: 1px solid #e5e7eb; font-size: 12px; }
        .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center; color: #9ca3af; font-size: 12px; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        .font-bold { font-weight: bold; }
        .text-purple { color: #7c3aed; }
        .text-rose { color: #dc2626; }
        .text-emerald { color: #059669; }
        .badge { display: inline-block; padding: 2px 10px; border-radius: 12px; font-size: 10px; font-weight: 500; }
        .badge-aberto { background: #fef3c7; color: #d97706; }
        .badge-em_analise { background: #dbeafe; color: #2563eb; }
        .badge-deferido { background: #d1fae5; color: #059669; }
        .badge-indeferido { background: #fee2e2; color: #dc2626; }
        .justificativa { background: #f9fafb; padding: 4px 8px; border-radius: 4px; font-size: 11px; color: #4b5563; max-width: 200px; }
        .summary-box { background: linear-gradient(135deg, #ede9fe, #c4b5fd); padding: 20px; border-radius: 12px; margin: 20px 0; }
        .summary-box .row { display: flex; justify-content: space-between; padding: 4px 0; }
        .summary-box .label { color: #5b21b6; }
        .summary-box .value { font-weight: bold; color: #4c1d95; }
        .page-break { page-break-after: always; }
        .empty-state { text-align: center; color: #9ca3af; padding: 20px 0; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>⚖️ Relatório de Recursos</h1>
        <div class="subtitle">${tenant?.nome || 'Grupo Hospitalar'} • ${unidade?.nome || 'Todas as Unidades'}</div>
        <div class="subtitle">Período: ${periodo.inicio} a ${periodo.fim}</div>
        <div class="subtitle">Total de Registros: ${data.length}</div>
      </div>

      <div class="info-grid">
        <div class="info-card">
          <div class="label">Total Solicitado</div>
          <div class="value total">R$ ${totalSolicitado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="info-card">
          <div class="label">Valor Original</div>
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

      <!-- Por Unidade -->
      <div class="section">
        <h2 class="section-title">🏥 Por Unidade</h2>
        ${gruposUnidade.length > 0 ? gruposUnidade.map(grupo => `
          <div class="group-card">
            <div class="group-header">
              <span class="group-name">${grupo.nome}</span>
              <span class="group-total">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </div>
            <div class="group-subtotal">${grupo.itens.length} recurso(s) • ${((grupo.total / totalSolicitado) * 100).toFixed(1)}% do total</div>
            <table>
              <thead>
                <tr>
                  <th>Protocolo</th>
                  <th>Justificativa</th>
                  <th class="text-right">Original</th>
                  <th class="text-right">Solicitado</th>
                  <th class="text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                ${grupo.itens.map(item => `
                  <tr>
                    <td>${item.numero_protocolo || 'N/A'}</td>
                    <td><div class="justificativa">${item.justificativa || 'Sem justificativa'}</div></td>
                    <td class="text-right text-rose">R$ ${(item.glosas?.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                    <td class="text-right text-emerald">R$ ${(item.valor_solicitado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                    <td class="text-center"><span class="badge badge-${item.status || 'aberto'}">${item.status || 'Aberto'}</span></td>
                  </tr>
                `).join('')}
                <tr style="font-weight: bold; background: #f3f4f6;">
                  <td colspan="2" class="text-right">Subtotal</td>
                  <td class="text-right text-rose">R$ ${grupo.itens.reduce((sum, i) => sum + (i.glosas?.valor || 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                  <td class="text-right text-purple">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                  <td></td>
                </tr>
              </tbody>
            </table>
          </div>
        `).join('') : `
          <div class="empty-state">Nenhuma unidade encontrada</div>
        `}
      </div>

      <!-- Por Convênio -->
      <div class="section page-break">
        <h2 class="section-title">🤝 Por Convênio</h2>
        ${gruposConvenio.length > 0 ? gruposConvenio.map(grupo => `
          <div class="group-card" style="border-left-color: #10b981;">
            <div class="group-header">
              <span class="group-name">${grupo.nome}</span>
              <span class="group-total">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </div>
            <div class="group-subtotal">${grupo.itens.length} recurso(s) • ${((grupo.total / totalSolicitado) * 100).toFixed(1)}% do total</div>
            <table>
              <thead>
                <tr>
                  <th>Unidade</th>
                  <th>Protocolo</th>
                  <th class="text-right">Original</th>
                  <th class="text-right">Solicitado</th>
                  <th class="text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                ${grupo.itens.map(item => `
                  <tr>
                    <td>${item.unidades?.nome || 'N/A'}</td>
                    <td>${item.numero_protocolo || 'N/A'}</td>
                    <td class="text-right text-rose">R$ ${(item.glosas?.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                    <td class="text-right text-emerald">R$ ${(item.valor_solicitado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                    <td class="text-center"><span class="badge badge-${item.status || 'aberto'}">${item.status || 'Aberto'}</span></td>
                  </tr>
                `).join('')}
                <tr style="font-weight: bold; background: #f3f4f6;">
                  <td colspan="2" class="text-right">Subtotal</td>
                  <td class="text-right text-rose">R$ ${grupo.itens.reduce((sum, i) => sum + (i.glosas?.valor || 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                  <td class="text-right text-purple">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                  <td></td>
                </tr>
              </tbody>
            </table>
          </div>
        `).join('') : `
          <div class="empty-state">Nenhum convênio encontrado</div>
        `}
      </div>

      <!-- Por Competência -->
      <div class="section page-break">
        <h2 class="section-title">📅 Por Competência</h2>
        ${gruposCompetencia.length > 0 ? gruposCompetencia.map(grupo => `
          <div class="group-card" style="border-left-color: #3b82f6;">
            <div class="group-header">
              <span class="group-name">${grupo.label}</span>
              <span class="group-total">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </div>
            <div class="group-subtotal">${grupo.itens.length} recurso(s) • ${((grupo.total / totalSolicitado) * 100).toFixed(1)}% do total</div>
            <table>
              <thead>
                <tr>
                  <th>Unidade</th>
                  <th>Convênio</th>
                  <th>Protocolo</th>
                  <th class="text-right">Solicitado</th>
                  <th class="text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                ${grupo.itens.map(item => `
                  <tr>
                    <td>${item.unidades?.nome || 'N/A'}</td>
                    <td>${item.convenios?.nome || 'N/A'}</td>
                    <td>${item.numero_protocolo || 'N/A'}</td>
                    <td class="text-right text-emerald">R$ ${(item.valor_solicitado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                    <td class="text-center"><span class="badge badge-${item.status || 'aberto'}">${item.status || 'Aberto'}</span></td>
                  </tr>
                `).join('')}
                <tr style="font-weight: bold; background: #f3f4f6;">
                  <td colspan="3" class="text-right">Subtotal</td>
                  <td class="text-right text-purple">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                  <td></td>
                </tr>
              </tbody>
            </table>
          </div>
        `).join('') : `
          <div class="empty-state">Nenhuma competência encontrada</div>
        `}
      </div>

      <div class="summary-box">
        <div class="row"><span class="label">Recursos em Aberto:</span><span class="value">${data.filter(r => r.status === 'aberto').length}</span></div>
        <div class="row"><span class="label">Recursos em Análise:</span><span class="value">${data.filter(r => r.status === 'em_analise').length}</span></div>
        <div class="row"><span class="label">Recursos Deferidos:</span><span class="value">${data.filter(r => r.status === 'deferido').length}</span></div>
        <div class="row"><span class="label">Recursos Indeferidos:</span><span class="value">${data.filter(r => r.status === 'indeferido').length}</span></div>
        <div class="row"><span class="label">Total de Unidades:</span><span class="value">${gruposUnidade.length}</span></div>
        <div class="row"><span class="label">Total de Convênios:</span><span class="value">${gruposConvenio.length}</span></div>
        <div class="row"><span class="label">Total de Competências:</span><span class="value">${gruposCompetencia.length}</span></div>
      </div>

      <div class="footer">
        Relatório gerado em ${new Date().toLocaleString('pt-BR')} • ${tenant?.nome || ''}
      </div>
    </body>
    </html>
  `
}

// =============================================
// TEMPLATE: Relatório de Notas Fiscais com Agrupamentos
// =============================================
export const TemplateNotasFiscaisPDF = ({ data, periodo, tenant, unidade }) => {
  const totalNotas = data.reduce((sum, item) => sum + (item.valor_cobrado || 0), 0)
  
  const gruposUnidade = agruparPorUnidade(data)
  const gruposConvenio = agruparPorConvenio(data)
  const gruposCompetencia = agruparPorCompetencia(data)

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
        .section { margin: 30px 0; }
        .section-title { font-size: 18px; font-weight: bold; color: #1a1a2e; margin-bottom: 15px; padding-bottom: 8px; border-bottom: 2px solid #e5e7eb; }
        .group-card { background: #f9fafb; border-radius: 8px; padding: 16px; margin-bottom: 16px; border-left: 4px solid #3b82f6; }
        .group-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
        .group-name { font-weight: bold; font-size: 16px; color: #1a1a2e; }
        .group-total { font-weight: bold; color: #2563eb; font-size: 16px; }
        .group-subtotal { font-size: 13px; color: #6b7280; }
        table { width: 100%; border-collapse: collapse; margin-top: 8px; }
        th { background: #f3f4f6; padding: 8px 12px; text-align: left; font-size: 11px; text-transform: uppercase; color: #6b7280; border-bottom: 2px solid #e5e7eb; }
        td { padding: 8px 12px; border-bottom: 1px solid #e5e7eb; font-size: 12px; }
        .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center; color: #9ca3af; font-size: 12px; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        .font-bold { font-weight: bold; }
        .text-blue { color: #2563eb; }
        .badge { display: inline-block; padding: 2px 10px; border-radius: 12px; font-size: 10px; font-weight: 500; }
        .badge-pendente { background: #fef3c7; color: #d97706; }
        .summary-box { background: linear-gradient(135deg, #dbeafe, #93c5fd); padding: 20px; border-radius: 12px; margin: 20px 0; }
        .summary-box .row { display: flex; justify-content: space-between; padding: 4px 0; }
        .summary-box .label { color: #1e40af; }
        .summary-box .value { font-weight: bold; color: #1e3a8a; }
        .page-break { page-break-after: always; }
        .empty-state { text-align: center; color: #9ca3af; padding: 20px 0; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>📄 Relatório de Notas Fiscais Pendentes</h1>
        <div class="subtitle">${tenant?.nome || 'Grupo Hospitalar'} • ${unidade?.nome || 'Todas as Unidades'}</div>
        <div class="subtitle">Período: ${periodo.inicio} a ${periodo.fim}</div>
        <div class="subtitle">Total de Registros: ${data.length}</div>
      </div>

      <div class="info-grid">
        <div class="info-card">
          <div class="label">Total Pendente</div>
          <div class="value total">R$ ${totalNotas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="info-card">
          <div class="label">Quantidade</div>
          <div class="value">${data.length}</div>
        </div>
        <div class="info-card">
          <div class="label">Média por Nota</div>
          <div class="value">R$ ${data.length > 0 ? (totalNotas / data.length).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '0,00'}</div>
        </div>
      </div>

      <!-- Por Unidade -->
      <div class="section">
        <h2 class="section-title">🏥 Por Unidade</h2>
        ${gruposUnidade.length > 0 ? gruposUnidade.map(grupo => `
          <div class="group-card">
            <div class="group-header">
              <span class="group-name">${grupo.nome}</span>
              <span class="group-total">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </div>
            <div class="group-subtotal">${grupo.itens.length} nota(s) • ${((grupo.total / totalNotas) * 100).toFixed(1)}% do total</div>
            <table>
              <thead>
                <tr>
                  <th>Convênio</th>
                  <th>Lote</th>
                  <th>Competência</th>
                  <th class="text-right">Valor</th>
                </tr>
              </thead>
              <tbody>
                ${grupo.itens.map(item => `
                  <tr>
                    <td>${item.convenios?.nome || 'N/A'}</td>
                    <td>${item.numero_lote || 'N/A'}</td>
                    <td>${item.data_competencia ? new Date(item.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</td>
                    <td class="text-right text-blue">R$ ${(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                  </tr>
                `).join('')}
                <tr style="font-weight: bold; background: #f3f4f6;">
                  <td colspan="3" class="text-right">Subtotal</td>
                  <td class="text-right text-blue">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                </tr>
              </tbody>
            </table>
          </div>
        `).join('') : `
          <div class="empty-state">Nenhuma unidade encontrada</div>
        `}
      </div>

      <!-- Por Convênio -->
      <div class="section page-break">
        <h2 class="section-title">🤝 Por Convênio</h2>
        ${gruposConvenio.length > 0 ? gruposConvenio.map(grupo => `
          <div class="group-card" style="border-left-color: #8b5cf6;">
            <div class="group-header">
              <span class="group-name">${grupo.nome}</span>
              <span class="group-total">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </div>
            <div class="group-subtotal">${grupo.itens.length} nota(s) • ${((grupo.total / totalNotas) * 100).toFixed(1)}% do total</div>
            <table>
              <thead>
                <tr>
                  <th>Unidade</th>
                  <th>Lote</th>
                  <th>Competência</th>
                  <th class="text-right">Valor</th>
                </tr>
              </thead>
              <tbody>
                ${grupo.itens.map(item => `
                  <tr>
                    <td>${item.unidades?.nome || 'N/A'}</td>
                    <td>${item.numero_lote || 'N/A'}</td>
                    <td>${item.data_competencia ? new Date(item.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</td>
                    <td class="text-right text-blue">R$ ${(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                  </tr>
                `).join('')}
                <tr style="font-weight: bold; background: #f3f4f6;">
                  <td colspan="3" class="text-right">Subtotal</td>
                  <td class="text-right text-blue">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                </tr>
              </tbody>
            </table>
          </div>
        `).join('') : `
          <div class="empty-state">Nenhum convênio encontrado</div>
        `}
      </div>

      <!-- Por Competência -->
      <div class="section page-break">
        <h2 class="section-title">📅 Por Competência</h2>
        ${gruposCompetencia.length > 0 ? gruposCompetencia.map(grupo => `
          <div class="group-card" style="border-left-color: #10b981;">
            <div class="group-header">
              <span class="group-name">${grupo.label}</span>
              <span class="group-total">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </div>
            <div class="group-subtotal">${grupo.itens.length} nota(s) • ${((grupo.total / totalNotas) * 100).toFixed(1)}% do total</div>
            <table>
              <thead>
                <tr>
                  <th>Unidade</th>
                  <th>Convênio</th>
                  <th>Lote</th>
                  <th class="text-right">Valor</th>
                </tr>
              </thead>
              <tbody>
                ${grupo.itens.map(item => `
                  <tr>
                    <td>${item.unidades?.nome || 'N/A'}</td>
                    <td>${item.convenios?.nome || 'N/A'}</td>
                    <td>${item.numero_lote || 'N/A'}</td>
                    <td class="text-right text-blue">R$ ${(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                  </tr>
                `).join('')}
                <tr style="font-weight: bold; background: #f3f4f6;">
                  <td colspan="3" class="text-right">Subtotal</td>
                  <td class="text-right text-blue">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                </tr>
              </tbody>
            </table>
          </div>
        `).join('') : `
          <div class="empty-state">Nenhuma competência encontrada</div>
        `}
      </div>

      <div class="summary-box">
        <div class="row"><span class="label">Total de Notas Pendentes:</span><span class="value">${data.length}</span></div>
        <div class="row"><span class="label">Total de Unidades:</span><span class="value">${gruposUnidade.length}</span></div>
        <div class="row"><span class="label">Total de Convênios:</span><span class="value">${gruposConvenio.length}</span></div>
        <div class="row"><span class="label">Total de Competências:</span><span class="value">${gruposCompetencia.length}</span></div>
      </div>

      <div class="footer">
        Relatório gerado em ${new Date().toLocaleString('pt-BR')} • ${tenant?.nome || ''}
      </div>
    </body>
    </html>
  `
}

// =============================================
// TEMPLATE: Relatório de Protocolos com Agrupamentos
// =============================================
export const TemplateProtocolosPDF = ({ data, periodo, tenant, unidade }) => {
  const totalSemProtocolo = data.reduce((sum, item) => sum + (item.valor_cobrado || 0), 0)
  
  const gruposUnidade = agruparPorUnidade(data)
  const gruposConvenio = agruparPorConvenio(data)
  const gruposCompetencia = agruparPorCompetencia(data)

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
        .section { margin: 30px 0; }
        .section-title { font-size: 18px; font-weight: bold; color: #1a1a2e; margin-bottom: 15px; padding-bottom: 8px; border-bottom: 2px solid #e5e7eb; }
        .group-card { background: #f9fafb; border-radius: 8px; padding: 16px; margin-bottom: 16px; border-left: 4px solid #6b7280; }
        .group-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
        .group-name { font-weight: bold; font-size: 16px; color: #1a1a2e; }
        .group-total { font-weight: bold; color: #4b5563; font-size: 16px; }
        .group-subtotal { font-size: 13px; color: #6b7280; }
        table { width: 100%; border-collapse: collapse; margin-top: 8px; }
        th { background: #f3f4f6; padding: 8px 12px; text-align: left; font-size: 11px; text-transform: uppercase; color: #6b7280; border-bottom: 2px solid #e5e7eb; }
        td { padding: 8px 12px; border-bottom: 1px solid #e5e7eb; font-size: 12px; }
        .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center; color: #9ca3af; font-size: 12px; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        .font-bold { font-weight: bold; }
        .text-gray { color: #4b5563; }
        .badge { display: inline-block; padding: 2px 10px; border-radius: 12px; font-size: 10px; font-weight: 500; }
        .badge-sem_protocolo { background: #f3f4f6; color: #6b7280; }
        .summary-box { background: linear-gradient(135deg, #f3f4f6, #d1d5db); padding: 20px; border-radius: 12px; margin: 20px 0; }
        .summary-box .row { display: flex; justify-content: space-between; padding: 4px 0; }
        .summary-box .label { color: #374151; }
        .summary-box .value { font-weight: bold; color: #1f2937; }
        .page-break { page-break-after: always; }
        .empty-state { text-align: center; color: #9ca3af; padding: 20px 0; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>🔢 Relatório de Protocolos Pendentes</h1>
        <div class="subtitle">${tenant?.nome || 'Grupo Hospitalar'} • ${unidade?.nome || 'Todas as Unidades'}</div>
        <div class="subtitle">Período: ${periodo.inicio} a ${periodo.fim}</div>
        <div class="subtitle">Total de Registros: ${data.length}</div>
      </div>

      <div class="info-grid">
        <div class="info-card">
          <div class="label">Total sem Protocolo</div>
          <div class="value total">R$ ${totalSemProtocolo.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="info-card">
          <div class="label">Quantidade</div>
          <div class="value">${data.length}</div>
        </div>
        <div class="info-card">
          <div class="label">Média por Registro</div>
          <div class="value">R$ ${data.length > 0 ? (totalSemProtocolo / data.length).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '0,00'}</div>
        </div>
      </div>

      <!-- Por Unidade -->
      <div class="section">
        <h2 class="section-title">🏥 Por Unidade</h2>
        ${gruposUnidade.length > 0 ? gruposUnidade.map(grupo => `
          <div class="group-card">
            <div class="group-header">
              <span class="group-name">${grupo.nome}</span>
              <span class="group-total">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </div>
            <div class="group-subtotal">${grupo.itens.length} registro(s) • ${((grupo.total / totalSemProtocolo) * 100).toFixed(1)}% do total</div>
            <table>
              <thead>
                <tr>
                  <th>Convênio</th>
                  <th>Lote</th>
                  <th>Competência</th>
                  <th class="text-right">Valor</th>
                </tr>
              </thead>
              <tbody>
                ${grupo.itens.map(item => `
                  <tr>
                    <td>${item.convenios?.nome || 'N/A'}</td>
                    <td>${item.numero_lote || 'N/A'}</td>
                    <td>${item.data_competencia ? new Date(item.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</td>
                    <td class="text-right text-gray">R$ ${(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                  </tr>
                `).join('')}
                <tr style="font-weight: bold; background: #f3f4f6;">
                  <td colspan="3" class="text-right">Subtotal</td>
                  <td class="text-right text-gray">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                </tr>
              </tbody>
            </table>
          </div>
        `).join('') : `
          <div class="empty-state">Nenhuma unidade encontrada</div>
        `}
      </div>

      <!-- Por Convênio -->
      <div class="section page-break">
        <h2 class="section-title">🤝 Por Convênio</h2>
        ${gruposConvenio.length > 0 ? gruposConvenio.map(grupo => `
          <div class="group-card" style="border-left-color: #8b5cf6;">
            <div class="group-header">
              <span class="group-name">${grupo.nome}</span>
              <span class="group-total">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </div>
            <div class="group-subtotal">${grupo.itens.length} registro(s) • ${((grupo.total / totalSemProtocolo) * 100).toFixed(1)}% do total</div>
            <table>
              <thead>
                <tr>
                  <th>Unidade</th>
                  <th>Lote</th>
                  <th>Competência</th>
                  <th class="text-right">Valor</th>
                </tr>
              </thead>
              <tbody>
                ${grupo.itens.map(item => `
                  <tr>
                    <td>${item.unidades?.nome || 'N/A'}</td>
                    <td>${item.numero_lote || 'N/A'}</td>
                    <td>${item.data_competencia ? new Date(item.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</td>
                    <td class="text-right text-gray">R$ ${(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                  </tr>
                `).join('')}
                <tr style="font-weight: bold; background: #f3f4f6;">
                  <td colspan="3" class="text-right">Subtotal</td>
                  <td class="text-right text-gray">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                </tr>
              </tbody>
            </table>
          </div>
        `).join('') : `
          <div class="empty-state">Nenhum convênio encontrado</div>
        `}
      </div>

      <!-- Por Competência -->
      <div class="section page-break">
        <h2 class="section-title">📅 Por Competência</h2>
        ${gruposCompetencia.length > 0 ? gruposCompetencia.map(grupo => `
          <div class="group-card" style="border-left-color: #10b981;">
            <div class="group-header">
              <span class="group-name">${grupo.label}</span>
              <span class="group-total">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </div>
            <div class="group-subtotal">${grupo.itens.length} registro(s) • ${((grupo.total / totalSemProtocolo) * 100).toFixed(1)}% do total</div>
            <table>
              <thead>
                <tr>
                  <th>Unidade</th>
                  <th>Convênio</th>
                  <th>Lote</th>
                  <th class="text-right">Valor</th>
                </tr>
              </thead>
              <tbody>
                ${grupo.itens.map(item => `
                  <tr>
                    <td>${item.unidades?.nome || 'N/A'}</td>
                    <td>${item.convenios?.nome || 'N/A'}</td>
                    <td>${item.numero_lote || 'N/A'}</td>
                    <td class="text-right text-gray">R$ ${(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                  </tr>
                `).join('')}
                <tr style="font-weight: bold; background: #f3f4f6;">
                  <td colspan="3" class="text-right">Subtotal</td>
                  <td class="text-right text-gray">R$ ${grupo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                </tr>
              </tbody>
            </table>
          </div>
        `).join('') : `
          <div class="empty-state">Nenhuma competência encontrada</div>
        `}
      </div>

      <div class="summary-box">
        <div class="row"><span class="label">Total de Registros sem Protocolo:</span><span class="value">${data.length}</span></div>
        <div class="row"><span class="label">Total de Unidades:</span><span class="value">${gruposUnidade.length}</span></div>
        <div class="row"><span class="label">Total de Convênios:</span><span class="value">${gruposConvenio.length}</span></div>
        <div class="row"><span class="label">Total de Competências:</span><span class="value">${gruposCompetencia.length}</span></div>
      </div>

      <div class="footer">
        Relatório gerado em ${new Date().toLocaleString('pt-BR')} • ${tenant?.nome || ''}
      </div>
    </body>
    </html>
  `
}
