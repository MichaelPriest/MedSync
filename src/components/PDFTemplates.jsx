// =============================================
// ARQUIVO: components/PDFTemplates.jsx
// =============================================
import React from 'react'

// =============================================
// UTILITÁRIOS PARA AGRUPAMENTO HIERÁRQUICO
// =============================================

// Agrupa por Unidade → Convênio → Competência → Lotes
const agruparHierarquico = (data) => {
  const resultado = {}
  
  data.forEach(item => {
    // Nível 1: Unidade
    const unidadeId = item.unidades?.id || 'sem_unidade'
    const unidadeNome = item.unidades?.nome || 'Sem Unidade'
    
    if (!resultado[unidadeId]) {
      resultado[unidadeId] = {
        id: unidadeId,
        nome: unidadeNome,
        convenios: {}
      }
    }
    
    // Nível 2: Convênio
    const convenioId = item.convenios?.id || 'sem_convenio'
    const convenioNome = item.convenios?.nome || 'Sem Convênio'
    
    if (!resultado[unidadeId].convenios[convenioId]) {
      resultado[unidadeId].convenios[convenioId] = {
        id: convenioId,
        nome: convenioNome,
        competencias: {}
      }
    }
    
    // Nível 3: Competência
    const dataCompetencia = item.data_competencia || item.created_at
    let competenciaKey = 'sem_data'
    let competenciaLabel = 'Sem Data'
    let competenciaMes = 0
    let competenciaAno = 0
    
    if (dataCompetencia) {
      const date = new Date(dataCompetencia)
      competenciaKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
      competenciaLabel = `${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`
      competenciaMes = date.getMonth()
      competenciaAno = date.getFullYear()
    }
    
    if (!resultado[unidadeId].convenios[convenioId].competencias[competenciaKey]) {
      resultado[unidadeId].convenios[convenioId].competencias[competenciaKey] = {
        key: competenciaKey,
        label: competenciaLabel,
        mes: competenciaMes,
        ano: competenciaAno,
        itens: [],
        total: 0
      }
    }
    
    // Adiciona o item à competência
    resultado[unidadeId].convenios[convenioId].competencias[competenciaKey].itens.push(item)
    resultado[unidadeId].convenios[convenioId].competencias[competenciaKey].total += (item.valor || item.valor_cobrado || 0)
  })
  
  // Ordenar e converter para array
  const unidadesArray = Object.values(resultado)
  
  unidadesArray.forEach(unidade => {
    // Ordenar convênios alfabeticamente
    const conveniosArray = Object.values(unidade.convenios)
    conveniosArray.sort((a, b) => a.nome.localeCompare(b.nome))
    unidade.convenios = conveniosArray
    
    unidade.convenios.forEach(convenio => {
      // Ordenar competências por data (mais recente primeiro)
      const competenciasArray = Object.values(convenio.competencias)
      competenciasArray.sort((a, b) => {
        if (a.ano !== b.ano) return b.ano - a.ano
        return b.mes - a.mes
      })
      convenio.competencias = competenciasArray
    })
  })
  
  return unidadesArray
}

// =============================================
// TEMPLATE: Relatório de Glosas
// =============================================
export const TemplateGlosasPDF = ({ data, periodo, tenant, unidade }) => {
  const totalGlosa = data.reduce((sum, item) => sum + (item.valor || 0), 0)
  const totalCobrado = data.reduce((sum, item) => sum + (item.valor_cobrado || 0), 0)
  
  // Agrupar dados hierarquicamente
  const unidades = agruparHierarquico(data)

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
        
        /* Unidade */
        .unidade { margin-bottom: 40px; }
        .unidade-header { 
          background: linear-gradient(135deg, #1e293b, #334155);
          color: white;
          padding: 16px 20px;
          border-radius: 12px;
          margin-bottom: 20px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .unidade-header h2 { font-size: 20px; font-weight: bold; }
        .unidade-header .total { font-size: 18px; font-weight: bold; color: #fcd34d; }
        .unidade-subtotal { font-size: 14px; color: #94a3b8; margin-top: 4px; }
        
        /* Convênio */
        .convenio { 
          margin: 16px 0 16px 20px;
          border-left: 4px solid #8b5cf6;
          padding-left: 16px;
        }
        .convenio-header {
          background: #f8fafc;
          padding: 12px 16px;
          border-radius: 8px;
          margin-bottom: 12px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border: 1px solid #e2e8f0;
        }
        .convenio-header h3 { font-size: 16px; font-weight: bold; color: #1e293b; }
        .convenio-header .total { font-size: 16px; font-weight: bold; color: #7c3aed; }
        .convenio-subtotal { font-size: 13px; color: #64748b; }
        
        /* Competência */
        .competencia {
          margin: 12px 0 12px 20px;
          border-left: 3px solid #3b82f6;
          padding-left: 12px;
        }
        .competencia-header {
          background: #f1f5f9;
          padding: 8px 12px;
          border-radius: 6px;
          margin-bottom: 8px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .competencia-header h4 { font-size: 14px; font-weight: 600; color: #0f172a; }
        .competencia-header .total { font-size: 14px; font-weight: bold; color: #2563eb; }
        
        /* Tabela de Lotes */
        table { width: 100%; border-collapse: collapse; margin-top: 8px; }
        th { 
          background: #f1f5f9; 
          padding: 6px 10px; 
          text-align: left; 
          font-size: 10px; 
          text-transform: uppercase; 
          color: #64748b; 
          border-bottom: 2px solid #e2e8f0;
        }
        td { padding: 6px 10px; border-bottom: 1px solid #e2e8f0; font-size: 12px; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        .font-bold { font-weight: bold; }
        .text-red { color: #dc2626; }
        .text-gray { color: #6b7280; }
        
        .badge { display: inline-block; padding: 2px 10px; border-radius: 12px; font-size: 10px; font-weight: 500; }
        .badge-pendente { background: #fef3c7; color: #d97706; }
        .badge-em_recurso { background: #dbeafe; color: #2563eb; }
        .badge-deferida { background: #d1fae5; color: #059669; }
        .badge-indeferida { background: #fee2e2; color: #dc2626; }
        .badge-cancelada { background: #f3f4f6; color: #6b7280; }
        
        .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center; color: #9ca3af; font-size: 12px; }
        .summary-box { background: linear-gradient(135deg, #fef3c7, #fde68a); padding: 20px; border-radius: 12px; margin: 20px 0; }
        .summary-box .row { display: flex; justify-content: space-between; padding: 4px 0; }
        .summary-box .label { color: #92400e; }
        .summary-box .value { font-weight: bold; color: #78350f; }
        .page-break { page-break-after: always; }
        .empty-state { text-align: center; color: #9ca3af; padding: 20px 0; }
        
        .numero-lote { font-family: monospace; font-size: 12px; color: #0f172a; }
        .descricao-cell { max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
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

      <!-- Estrutura Hierárquica: Unidade → Convênio → Competência → Lotes -->
      ${unidades.length > 0 ? unidades.map(unidadeItem => `
        <div class="unidade">
          <div class="unidade-header">
            <div>
              <h2>🏥 ${unidadeItem.nome}</h2>
              <div class="unidade-subtotal">
                ${unidadeItem.convenios.reduce((sum, c) => sum + c.competencias.reduce((s, comp) => s + comp.itens.length, 0), 0)} registros
              </div>
            </div>
            <div class="total">
              R$ ${unidadeItem.convenios.reduce((sum, c) => sum + c.competencias.reduce((s, comp) => s + comp.total, 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </div>
          </div>

          ${unidadeItem.convenios.map(convenioItem => `
            <div class="convenio">
              <div class="convenio-header">
                <div>
                  <h3>🤝 ${convenioItem.nome}</h3>
                  <div class="convenio-subtotal">
                    ${convenioItem.competencias.reduce((sum, comp) => sum + comp.itens.length, 0)} registros
                  </div>
                </div>
                <div class="total">
                  R$ ${convenioItem.competencias.reduce((sum, comp) => sum + comp.total, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </div>
              </div>

              ${convenioItem.competencias.map(competenciaItem => `
                <div class="competencia">
                  <div class="competencia-header">
                    <h4>📅 ${competenciaItem.label}</h4>
                    <div class="total">
                      R$ ${competenciaItem.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      <span style="font-weight: normal; color: #64748b; font-size: 12px; margin-left: 8px;">
                        (${competenciaItem.itens.length} itens)
                      </span>
                    </div>
                  </div>

                  <table>
                    <thead>
                      <tr>
                        <th>Lote</th>
                        <th>Código</th>
                        <th>Descrição</th>
                        <th class="text-right">Valor</th>
                        <th class="text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${competenciaItem.itens.map(item => `
                        <tr>
                          <td><span class="numero-lote">${item.numero_lote || 'N/A'}</span></td>
                          <td>${item.codigo_glosa || 'N/A'}</td>
                          <td class="descricao-cell">${item.descricao || item.motivo || 'Sem descrição'}</td>
                          <td class="text-right text-red">R$ ${(item.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                          <td class="text-center"><span class="badge ${getStatusBadge(item.status)}">${item.status || 'Pendente'}</span></td>
                        </tr>
                      `).join('')}
                      <tr style="font-weight: bold; background: #f8fafc;">
                        <td colspan="3" class="text-right">Subtotal</td>
                        <td class="text-right text-red">R$ ${competenciaItem.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                        <td></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              `).join('')}
            </div>
          `).join('')}
        </div>
      `).join('') : `
        <div class="empty-state">
          <p>Nenhuma glosa encontrada para o período selecionado.</p>
        </div>
      `}

      <div class="summary-box">
        <div class="row"><span class="label">Total de Unidades:</span><span class="value">${unidades.length}</span></div>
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
  
  const unidades = agruparHierarquico(data)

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
        
        .unidade { margin-bottom: 40px; }
        .unidade-header { 
          background: linear-gradient(135deg, #1e293b, #334155);
          color: white;
          padding: 16px 20px;
          border-radius: 12px;
          margin-bottom: 20px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .unidade-header h2 { font-size: 20px; font-weight: bold; }
        .unidade-header .total { font-size: 18px; font-weight: bold; color: #fcd34d; }
        .unidade-subtotal { font-size: 14px; color: #94a3b8; margin-top: 4px; }
        
        .convenio { 
          margin: 16px 0 16px 20px;
          border-left: 4px solid #8b5cf6;
          padding-left: 16px;
        }
        .convenio-header {
          background: #f8fafc;
          padding: 12px 16px;
          border-radius: 8px;
          margin-bottom: 12px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border: 1px solid #e2e8f0;
        }
        .convenio-header h3 { font-size: 16px; font-weight: bold; color: #1e293b; }
        .convenio-header .total { font-size: 16px; font-weight: bold; color: #7c3aed; }
        .convenio-subtotal { font-size: 13px; color: #64748b; }
        
        .competencia {
          margin: 12px 0 12px 20px;
          border-left: 3px solid #3b82f6;
          padding-left: 12px;
        }
        .competencia-header {
          background: #f1f5f9;
          padding: 8px 12px;
          border-radius: 6px;
          margin-bottom: 8px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .competencia-header h4 { font-size: 14px; font-weight: 600; color: #0f172a; }
        .competencia-header .total { font-size: 14px; font-weight: bold; color: #2563eb; }
        
        table { width: 100%; border-collapse: collapse; margin-top: 8px; }
        th { 
          background: #f1f5f9; 
          padding: 6px 10px; 
          text-align: left; 
          font-size: 10px; 
          text-transform: uppercase; 
          color: #64748b; 
          border-bottom: 2px solid #e2e8f0;
        }
        td { padding: 6px 10px; border-bottom: 1px solid #e2e8f0; font-size: 12px; }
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
        
        .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center; color: #9ca3af; font-size: 12px; }
        .summary-box { background: linear-gradient(135deg, #fef3c7, #fde68a); padding: 20px; border-radius: 12px; margin: 20px 0; }
        .summary-box .row { display: flex; justify-content: space-between; padding: 4px 0; }
        .summary-box .label { color: #92400e; }
        .summary-box .value { font-weight: bold; color: #78350f; }
        .page-break { page-break-after: always; }
        .empty-state { text-align: center; color: #9ca3af; padding: 20px 0; }
        .numero-lote { font-family: monospace; font-size: 12px; color: #0f172a; }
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

      ${unidades.length > 0 ? unidades.map(unidadeItem => `
        <div class="unidade">
          <div class="unidade-header">
            <div>
              <h2>🏥 ${unidadeItem.nome}</h2>
              <div class="unidade-subtotal">
                ${unidadeItem.convenios.reduce((sum, c) => sum + c.competencias.reduce((s, comp) => s + comp.itens.length, 0), 0)} registros
              </div>
            </div>
            <div class="total">
              R$ ${unidadeItem.convenios.reduce((sum, c) => sum + c.competencias.reduce((s, comp) => s + comp.total, 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </div>
          </div>

          ${unidadeItem.convenios.map(convenioItem => `
            <div class="convenio">
              <div class="convenio-header">
                <div>
                  <h3>🤝 ${convenioItem.nome}</h3>
                  <div class="convenio-subtotal">
                    ${convenioItem.competencias.reduce((sum, comp) => sum + comp.itens.length, 0)} registros
                  </div>
                </div>
                <div class="total">
                  R$ ${convenioItem.competencias.reduce((sum, comp) => sum + comp.total, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </div>
              </div>

              ${convenioItem.competencias.map(competenciaItem => `
                <div class="competencia">
                  <div class="competencia-header">
                    <h4>📅 ${competenciaItem.label}</h4>
                    <div class="total">
                      R$ ${competenciaItem.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      <span style="font-weight: normal; color: #64748b; font-size: 12px; margin-left: 8px;">
                        (${competenciaItem.itens.length} itens)
                      </span>
                    </div>
                  </div>

                  <table>
                    <thead>
                      <tr>
                        <th>Lote</th>
                        <th>Previsão</th>
                        <th class="text-right">Valor</th>
                        <th class="text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${competenciaItem.itens.map(item => {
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
                        
                        const statusMap = {
                          pendente: 'Aguardando',
                          processada: 'Em processamento',
                          conciliada: 'Conciliada'
                        }
                        
                        return `
                          <tr>
                            <td><span class="numero-lote">${item.numero_lote || 'N/A'}</span></td>
                            <td class="${previsaoClass}">${previsaoText}</td>
                            <td class="text-right text-amber">R$ ${(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                            <td class="text-center"><span class="badge badge-${item.status || 'pendente'}">${statusMap[item.status] || item.status || 'Pendente'}</span></td>
                          </tr>
                        `
                      }).join('')}
                      <tr style="font-weight: bold; background: #f8fafc;">
                        <td colspan="2" class="text-right">Subtotal</td>
                        <td class="text-right text-amber">R$ ${competenciaItem.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                        <td></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              `).join('')}
            </div>
          `).join('')}
        </div>
      `).join('') : `
        <div class="empty-state">
          <p>Nenhum pagamento pendente encontrado para o período selecionado.</p>
        </div>
      `}

      <div class="summary-box">
        <div class="row"><span class="label">Total de Unidades:</span><span class="value">${unidades.length}</span></div>
        <div class="row"><span class="label">Aguardando Pagamento:</span><span class="value">${data.filter(p => p.status === 'pendente').length}</span></div>
        <div class="row"><span class="label">Em Processamento:</span><span class="value">${data.filter(p => p.status === 'processada').length}</span></div>
        <div class="row"><span class="label">Com Atraso:</span><span class="value">${data.filter(p => p.data_pagamento && new Date(p.data_pagamento) < new Date()).length}</span></div>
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
  
  const unidades = agruparHierarquico(data)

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
        
        .unidade { margin-bottom: 40px; }
        .unidade-header { 
          background: linear-gradient(135deg, #1e293b, #334155);
          color: white;
          padding: 16px 20px;
          border-radius: 12px;
          margin-bottom: 20px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .unidade-header h2 { font-size: 20px; font-weight: bold; }
        .unidade-header .total { font-size: 18px; font-weight: bold; color: #c4b5fd; }
        .unidade-subtotal { font-size: 14px; color: #94a3b8; margin-top: 4px; }
        
        .convenio { 
          margin: 16px 0 16px 20px;
          border-left: 4px solid #8b5cf6;
          padding-left: 16px;
        }
        .convenio-header {
          background: #f8fafc;
          padding: 12px 16px;
          border-radius: 8px;
          margin-bottom: 12px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border: 1px solid #e2e8f0;
        }
        .convenio-header h3 { font-size: 16px; font-weight: bold; color: #1e293b; }
        .convenio-header .total { font-size: 16px; font-weight: bold; color: #7c3aed; }
        .convenio-subtotal { font-size: 13px; color: #64748b; }
        
        .competencia {
          margin: 12px 0 12px 20px;
          border-left: 3px solid #3b82f6;
          padding-left: 12px;
        }
        .competencia-header {
          background: #f1f5f9;
          padding: 8px 12px;
          border-radius: 6px;
          margin-bottom: 8px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .competencia-header h4 { font-size: 14px; font-weight: 600; color: #0f172a; }
        .competencia-header .total { font-size: 14px; font-weight: bold; color: #2563eb; }
        
        table { width: 100%; border-collapse: collapse; margin-top: 8px; }
        th { 
          background: #f1f5f9; 
          padding: 6px 10px; 
          text-align: left; 
          font-size: 10px; 
          text-transform: uppercase; 
          color: #64748b; 
          border-bottom: 2px solid #e2e8f0;
        }
        td { padding: 6px 10px; border-bottom: 1px solid #e2e8f0; font-size: 12px; }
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
        
        .justificativa { background: #f9fafb; padding: 4px 8px; border-radius: 4px; font-size: 11px; color: #4b5563; max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center; color: #9ca3af; font-size: 12px; }
        .summary-box { background: linear-gradient(135deg, #ede9fe, #c4b5fd); padding: 20px; border-radius: 12px; margin: 20px 0; }
        .summary-box .row { display: flex; justify-content: space-between; padding: 4px 0; }
        .summary-box .label { color: #5b21b6; }
        .summary-box .value { font-weight: bold; color: #4c1d95; }
        .page-break { page-break-after: always; }
        .empty-state { text-align: center; color: #9ca3af; padding: 20px 0; }
        .numero-lote { font-family: monospace; font-size: 12px; color: #0f172a; }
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

      ${unidades.length > 0 ? unidades.map(unidadeItem => `
        <div class="unidade">
          <div class="unidade-header">
            <div>
              <h2>🏥 ${unidadeItem.nome}</h2>
              <div class="unidade-subtotal">
                ${unidadeItem.convenios.reduce((sum, c) => sum + c.competencias.reduce((s, comp) => s + comp.itens.length, 0), 0)} registros
              </div>
            </div>
            <div class="total">
              R$ ${unidadeItem.convenios.reduce((sum, c) => sum + c.competencias.reduce((s, comp) => s + comp.total, 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </div>
          </div>

          ${unidadeItem.convenios.map(convenioItem => `
            <div class="convenio">
              <div class="convenio-header">
                <div>
                  <h3>🤝 ${convenioItem.nome}</h3>
                  <div class="convenio-subtotal">
                    ${convenioItem.competencias.reduce((sum, comp) => sum + comp.itens.length, 0)} registros
                  </div>
                </div>
                <div class="total">
                  R$ ${convenioItem.competencias.reduce((sum, comp) => sum + comp.total, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </div>
              </div>

              ${convenioItem.competencias.map(competenciaItem => `
                <div class="competencia">
                  <div class="competencia-header">
                    <h4>📅 ${competenciaItem.label}</h4>
                    <div class="total">
                      R$ ${competenciaItem.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      <span style="font-weight: normal; color: #64748b; font-size: 12px; margin-left: 8px;">
                        (${competenciaItem.itens.length} itens)
                      </span>
                    </div>
                  </div>

                  <table>
                    <thead>
                      <tr>
                        <th>Lote</th>
                        <th>Protocolo</th>
                        <th>Justificativa</th>
                        <th class="text-right">Original</th>
                        <th class="text-right">Solicitado</th>
                        <th class="text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${competenciaItem.itens.map(item => `
                        <tr>
                          <td><span class="numero-lote">${item.numero_lote || 'N/A'}</span></td>
                          <td>${item.numero_protocolo || 'N/A'}</td>
                          <td><div class="justificativa">${item.justificativa || 'Sem justificativa'}</div></td>
                          <td class="text-right text-rose">R$ ${(item.glosas?.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                          <td class="text-right text-emerald">R$ ${(item.valor_solicitado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                          <td class="text-center"><span class="badge badge-${item.status || 'aberto'}">${item.status || 'Aberto'}</span></td>
                        </tr>
                      `).join('')}
                      <tr style="font-weight: bold; background: #f8fafc;">
                        <td colspan="3" class="text-right">Subtotal</td>
                        <td class="text-right text-rose">R$ ${competenciaItem.itens.reduce((sum, i) => sum + (i.glosas?.valor || 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                        <td class="text-right text-purple">R$ ${competenciaItem.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                        <td></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              `).join('')}
            </div>
          `).join('')}
        </div>
      `).join('') : `
        <div class="empty-state">
          <p>Nenhum recurso encontrado para o período selecionado.</p>
        </div>
      `}

      <div class="summary-box">
        <div class="row"><span class="label">Total de Unidades:</span><span class="value">${unidades.length}</span></div>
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
  const unidades = agruparHierarquico(data)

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
        
        .unidade { margin-bottom: 40px; }
        .unidade-header { 
          background: linear-gradient(135deg, #1e293b, #334155);
          color: white;
          padding: 16px 20px;
          border-radius: 12px;
          margin-bottom: 20px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .unidade-header h2 { font-size: 20px; font-weight: bold; }
        .unidade-header .total { font-size: 18px; font-weight: bold; color: #93c5fd; }
        .unidade-subtotal { font-size: 14px; color: #94a3b8; margin-top: 4px; }
        
        .convenio { 
          margin: 16px 0 16px 20px;
          border-left: 4px solid #8b5cf6;
          padding-left: 16px;
        }
        .convenio-header {
          background: #f8fafc;
          padding: 12px 16px;
          border-radius: 8px;
          margin-bottom: 12px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border: 1px solid #e2e8f0;
        }
        .convenio-header h3 { font-size: 16px; font-weight: bold; color: #1e293b; }
        .convenio-header .total { font-size: 16px; font-weight: bold; color: #7c3aed; }
        .convenio-subtotal { font-size: 13px; color: #64748b; }
        
        .competencia {
          margin: 12px 0 12px 20px;
          border-left: 3px solid #3b82f6;
          padding-left: 12px;
        }
        .competencia-header {
          background: #f1f5f9;
          padding: 8px 12px;
          border-radius: 6px;
          margin-bottom: 8px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .competencia-header h4 { font-size: 14px; font-weight: 600; color: #0f172a; }
        .competencia-header .total { font-size: 14px; font-weight: bold; color: #2563eb; }
        
        table { width: 100%; border-collapse: collapse; margin-top: 8px; }
        th { 
          background: #f1f5f9; 
          padding: 6px 10px; 
          text-align: left; 
          font-size: 10px; 
          text-transform: uppercase; 
          color: #64748b; 
          border-bottom: 2px solid #e2e8f0;
        }
        td { padding: 6px 10px; border-bottom: 1px solid #e2e8f0; font-size: 12px; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        .font-bold { font-weight: bold; }
        .text-blue { color: #2563eb; }
        
        .badge { display: inline-block; padding: 2px 10px; border-radius: 12px; font-size: 10px; font-weight: 500; }
        .badge-pendente { background: #fef3c7; color: #d97706; }
        
        .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center; color: #9ca3af; font-size: 12px; }
        .summary-box { background: linear-gradient(135deg, #dbeafe, #93c5fd); padding: 20px; border-radius: 12px; margin: 20px 0; }
        .summary-box .row { display: flex; justify-content: space-between; padding: 4px 0; }
        .summary-box .label { color: #1e40af; }
        .summary-box .value { font-weight: bold; color: #1e3a8a; }
        .page-break { page-break-after: always; }
        .empty-state { text-align: center; color: #9ca3af; padding: 20px 0; }
        .numero-lote { font-family: monospace; font-size: 12px; color: #0f172a; }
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

      ${unidades.length > 0 ? unidades.map(unidadeItem => `
        <div class="unidade">
          <div class="unidade-header">
            <div>
              <h2>🏥 ${unidadeItem.nome}</h2>
              <div class="unidade-subtotal">
                ${unidadeItem.convenios.reduce((sum, c) => sum + c.competencias.reduce((s, comp) => s + comp.itens.length, 0), 0)} registros
              </div>
            </div>
            <div class="total">
              R$ ${unidadeItem.convenios.reduce((sum, c) => sum + c.competencias.reduce((s, comp) => s + comp.total, 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </div>
          </div>

          ${unidadeItem.convenios.map(convenioItem => `
            <div class="convenio">
              <div class="convenio-header">
                <div>
                  <h3>🤝 ${convenioItem.nome}</h3>
                  <div class="convenio-subtotal">
                    ${convenioItem.competencias.reduce((sum, comp) => sum + comp.itens.length, 0)} registros
                  </div>
                </div>
                <div class="total">
                  R$ ${convenioItem.competencias.reduce((sum, comp) => sum + comp.total, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </div>
              </div>

              ${convenioItem.competencias.map(competenciaItem => `
                <div class="competencia">
                  <div class="competencia-header">
                    <h4>📅 ${competenciaItem.label}</h4>
                    <div class="total">
                      R$ ${competenciaItem.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      <span style="font-weight: normal; color: #64748b; font-size: 12px; margin-left: 8px;">
                        (${competenciaItem.itens.length} itens)
                      </span>
                    </div>
                  </div>

                  <table>
                    <thead>
                      <tr>
                        <th>Lote</th>
                        <th class="text-right">Valor</th>
                        <th class="text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${competenciaItem.itens.map(item => `
                        <tr>
                          <td><span class="numero-lote">${item.numero_lote || 'N/A'}</span></td>
                          <td class="text-right text-blue">R$ ${(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                          <td class="text-center"><span class="badge badge-pendente">Pendente</span></td>
                        </tr>
                      `).join('')}
                      <tr style="font-weight: bold; background: #f8fafc;">
                        <td class="text-right">Subtotal</td>
                        <td class="text-right text-blue">R$ ${competenciaItem.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                        <td></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              `).join('')}
            </div>
          `).join('')}
        </div>
      `).join('') : `
        <div class="empty-state">
          <p>Nenhuma nota fiscal pendente encontrada para o período selecionado.</p>
        </div>
      `}

      <div class="summary-box">
        <div class="row"><span class="label">Total de Unidades:</span><span class="value">${unidades.length}</span></div>
        <div class="row"><span class="label">Total de Notas Pendentes:</span><span class="value">${data.length}</span></div>
      </div>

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
  const unidades = agruparHierarquico(data)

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
        
        .unidade { margin-bottom: 40px; }
        .unidade-header { 
          background: linear-gradient(135deg, #1e293b, #334155);
          color: white;
          padding: 16px 20px;
          border-radius: 12px;
          margin-bottom: 20px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .unidade-header h2 { font-size: 20px; font-weight: bold; }
        .unidade-header .total { font-size: 18px; font-weight: bold; color: #94a3b8; }
        .unidade-subtotal { font-size: 14px; color: #94a3b8; margin-top: 4px; }
        
        .convenio { 
          margin: 16px 0 16px 20px;
          border-left: 4px solid #8b5cf6;
          padding-left: 16px;
        }
        .convenio-header {
          background: #f8fafc;
          padding: 12px 16px;
          border-radius: 8px;
          margin-bottom: 12px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border: 1px solid #e2e8f0;
        }
        .convenio-header h3 { font-size: 16px; font-weight: bold; color: #1e293b; }
        .convenio-header .total { font-size: 16px; font-weight: bold; color: #7c3aed; }
        .convenio-subtotal { font-size: 13px; color: #64748b; }
        
        .competencia {
          margin: 12px 0 12px 20px;
          border-left: 3px solid #3b82f6;
          padding-left: 12px;
        }
        .competencia-header {
          background: #f1f5f9;
          padding: 8px 12px;
          border-radius: 6px;
          margin-bottom: 8px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .competencia-header h4 { font-size: 14px; font-weight: 600; color: #0f172a; }
        .competencia-header .total { font-size: 14px; font-weight: bold; color: #2563eb; }
        
        table { width: 100%; border-collapse: collapse; margin-top: 8px; }
        th { 
          background: #f1f5f9; 
          padding: 6px 10px; 
          text-align: left; 
          font-size: 10px; 
          text-transform: uppercase; 
          color: #64748b; 
          border-bottom: 2px solid #e2e8f0;
        }
        td { padding: 6px 10px; border-bottom: 1px solid #e2e8f0; font-size: 12px; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        .font-bold { font-weight: bold; }
        .text-gray { color: #4b5563; }
        
        .badge { display: inline-block; padding: 2px 10px; border-radius: 12px; font-size: 10px; font-weight: 500; }
        .badge-sem_protocolo { background: #f3f4f6; color: #6b7280; }
        
        .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center; color: #9ca3af; font-size: 12px; }
        .summary-box { background: linear-gradient(135deg, #f3f4f6, #d1d5db); padding: 20px; border-radius: 12px; margin: 20px 0; }
        .summary-box .row { display: flex; justify-content: space-between; padding: 4px 0; }
        .summary-box .label { color: #374151; }
        .summary-box .value { font-weight: bold; color: #1f2937; }
        .page-break { page-break-after: always; }
        .empty-state { text-align: center; color: #9ca3af; padding: 20px 0; }
        .numero-lote { font-family: monospace; font-size: 12px; color: #0f172a; }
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

      ${unidades.length > 0 ? unidades.map(unidadeItem => `
        <div class="unidade">
          <div class="unidade-header">
            <div>
              <h2>🏥 ${unidadeItem.nome}</h2>
              <div class="unidade-subtotal">
                ${unidadeItem.convenios.reduce((sum, c) => sum + c.competencias.reduce((s, comp) => s + comp.itens.length, 0), 0)} registros
              </div>
            </div>
            <div class="total">
              R$ ${unidadeItem.convenios.reduce((sum, c) => sum + c.competencias.reduce((s, comp) => s + comp.total, 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </div>
          </div>

          ${unidadeItem.convenios.map(convenioItem => `
            <div class="convenio">
              <div class="convenio-header">
                <div>
                  <h3>🤝 ${convenioItem.nome}</h3>
                  <div class="convenio-subtotal">
                    ${convenioItem.competencias.reduce((sum, comp) => sum + comp.itens.length, 0)} registros
                  </div>
                </div>
                <div class="total">
                  R$ ${convenioItem.competencias.reduce((sum, comp) => sum + comp.total, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </div>
              </div>

              ${convenioItem.competencias.map(competenciaItem => `
                <div class="competencia">
                  <div class="competencia-header">
                    <h4>📅 ${competenciaItem.label}</h4>
                    <div class="total">
                      R$ ${competenciaItem.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      <span style="font-weight: normal; color: #64748b; font-size: 12px; margin-left: 8px;">
                        (${competenciaItem.itens.length} itens)
                      </span>
                    </div>
                  </div>

                  <table>
                    <thead>
                      <tr>
                        <th>Lote</th>
                        <th class="text-right">Valor</th>
                        <th class="text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${competenciaItem.itens.map(item => `
                        <tr>
                          <td><span class="numero-lote">${item.numero_lote || 'N/A'}</span></td>
                          <td class="text-right text-gray">R$ ${(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                          <td class="text-center"><span class="badge badge-sem_protocolo">Sem Protocolo</span></td>
                        </tr>
                      `).join('')}
                      <tr style="font-weight: bold; background: #f8fafc;">
                        <td class="text-right">Subtotal</td>
                        <td class="text-right text-gray">R$ ${competenciaItem.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                        <td></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              `).join('')}
            </div>
          `).join('')}
        </div>
      `).join('') : `
        <div class="empty-state">
          <p>Nenhum registro sem protocolo encontrado para o período selecionado.</p>
        </div>
      `}

      <div class="summary-box">
        <div class="row"><span class="label">Total de Unidades:</span><span class="value">${unidades.length}</span></div>
        <div class="row"><span class="label">Total de Registros sem Protocolo:</span><span class="value">${data.length}</span></div>
      </div>

      <div class="footer">
        Relatório gerado em ${new Date().toLocaleString('pt-BR')} • ${tenant?.nome || ''}
      </div>
    </body>
    </html>
  `
}
