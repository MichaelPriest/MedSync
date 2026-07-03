// =============================================
// ARQUIVO: components/PDFTemplates.jsx
// =============================================
import React from 'react'

// =============================================
// FUNÇÕES AUXILIARES
// =============================================

const formatarData = (data) => {
  if (!data) return 'N/A'
  const date = new Date(data)
  return date.toLocaleDateString('pt-BR')
}

const formatarDataHora = (data) => {
  if (!data) return 'N/A'
  const date = new Date(data)
  return date.toLocaleString('pt-BR')
}

const formatarMesAno = (data) => {
  if (!data) return 'N/A'
  const date = new Date(data)
  const meses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 
                 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
  return `${meses[date.getMonth()]}/${date.getFullYear()}`
}

const calcularDiasVencimento = (dataPrevisao) => {
  if (!dataPrevisao) return null
  const hoje = new Date()
  const diffTime = new Date(dataPrevisao) - hoje
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  return diffDays
}

const getStatusPrevisao = (dataPrevisao) => {
  if (!dataPrevisao) return { text: 'Sem previsão', class: 'status-normal' }
  const dias = calcularDiasVencimento(dataPrevisao)
  if (dias < 0) return { text: `⚠️ Atrasado ${Math.abs(dias)}d`, class: 'status-atrasado' }
  if (dias === 0) return { text: '🔔 Vence hoje!', class: 'status-vencendo' }
  if (dias <= 5) return { text: `🔔 ${dias}d`, class: 'status-vencendo' }
  return { text: formatarData(dataPrevisao), class: 'status-normal' }
}

const gerarLogoHTML = (logoUrl, nome, tipo = 'convenio') => {
  if (!logoUrl) {
    const icones = {
      convenio: '🏥',
      operadora: '🏥',
      cooperativa: '🤝',
      seguradora: '🛡️',
      autogestao: '🏢',
      hospital: '🏥',
      clinica: '🏪',
      laboratorio: '🔬',
      consultorio: '🩺'
    }
    const icone = icones[tipo] || '🏢'
    return `<span style="font-size: 28px;">${icone}</span>`
  }
  return `<img src="${logoUrl}" alt="${nome}" style="width: 40px; height: 40px; object-fit: cover; border-radius: 8px; border: 1px solid #e2e8f0;" />`
}

// =============================================
// TEMPLATE 1: RELATÓRIO DE GLOSAS EM ABERTO
// Colunas: Unidade | Convênio | Pré-Nota | Protocolo | NF | Tipo | Valor Glosado | Data
// =============================================
export const TemplateGlosasPDF = ({ data, periodo, tenant, unidade }) => {
  const totalGeral = data.reduce((sum, item) => sum + (item.valor || 0), 0)
  
  const grupos = {}
  data.forEach(item => {
    const unidadeNome = item.unidades?.nome || 'Sem Unidade'
    if (!grupos[unidadeNome]) grupos[unidadeNome] = { nome: unidadeNome, itens: [], total: 0 }
    grupos[unidadeNome].itens.push(item)
    grupos[unidadeNome].total += (item.valor || 0)
  })

  const unidadesOrdenadas = Object.values(grupos).sort((a, b) => a.nome.localeCompare(b.nome))

  let conteudoTabelas = unidadesOrdenadas.map(unidadeGroup => `
    <div class="unidade-section">
      <div class="unidade-header">
        <span class="unidade-nome">🏥 ${unidadeGroup.nome}</span>
        <span class="unidade-total">Total: R$ ${unidadeGroup.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
      </div>
      <table>
        <thead>
          <tr>
            <th>Convênio</th>
            <th>Pré-Nota</th>
            <th>Protocolo</th>
            <th>NF</th>
            <th>Tipo</th>
            <th class="text-right">Valor Glosado</th>
            <th>Data</th>
          </tr>
        </thead>
        <tbody>
          ${unidadeGroup.itens.map(item => `
            <tr>
              <td>${item.convenios?.nome || 'N/A'}</td>
              <td>${item.numero_lote || item.pre_nota || 'N/A'}</td>
              <td>${item.protocolo || 'N/A'}</td>
              <td>${item.nota_fiscal || 'N/A'}</td>
              <td>${item.tipo_atendimento || item.tipo || 'N/A'}</td>
              <td class="text-right">R$ ${(item.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
              <td>${formatarData(item.data_identificacao || item.created_at)}</td>
            </tr>
          `).join('')}
        </tbody>
        <tfoot>
          <tr>
            <td colspan="5" class="text-right"><strong>Subtotal</strong></td>
            <td class="text-right"><strong>R$ ${unidadeGroup.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong></td>
            <td></td>
          </tr>
        </tfoot>
      </table>
    </div>
  `).join('')

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Relatório de Glosas em Aberto</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Segoe UI', Arial, sans-serif; padding: 30px; color: #1a1a2e; background: #f8fafc; }
        
        .header { 
          background: linear-gradient(135deg, #dc2626, #ef4444);
          color: white;
          padding: 20px 25px;
          border-radius: 12px;
          margin-bottom: 25px;
        }
        .header h1 { font-size: 22px; }
        .header .subtitle { color: #fca5a5; font-size: 13px; margin-top: 4px; }
        .header .info { margin-top: 10px; padding-top: 10px; border-top: 1px solid #f87171; display: flex; gap: 30px; flex-wrap: wrap; }
        .header .info span { font-size: 13px; }
        .header .info strong { color: white; }
        
        .unidade-section { margin-bottom: 25px; background: white; border-radius: 10px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
        .unidade-header { 
          background: #fef2f2; 
          padding: 10px 16px; 
          border-bottom: 2px solid #fecaca;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .unidade-nome { font-weight: bold; font-size: 15px; color: #991b1b; }
        .unidade-total { font-weight: bold; color: #dc2626; font-size: 14px; }
        
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th { 
          background: #f8fafc; 
          padding: 8px 12px; 
          text-align: left; 
          font-size: 10px; 
          text-transform: uppercase; 
          color: #64748b; 
          border-bottom: 2px solid #e2e8f0;
        }
        td { padding: 7px 12px; border-bottom: 1px solid #f1f5f9; }
        tfoot td { 
          font-weight: bold;
          padding: 8px 12px;
          background: #f8fafc;
          border-top: 2px solid #e2e8f0;
        }
        .text-right { text-align: right; }
        
        .resumo {
          background: white;
          border-radius: 10px;
          padding: 20px;
          margin-top: 20px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }
        .resumo h3 { color: #1e293b; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 2px solid #e2e8f0; }
        .resumo-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
        .resumo-card { background: #f8fafc; padding: 12px; border-radius: 8px; text-align: center; }
        .resumo-card .label { font-size: 11px; color: #64748b; text-transform: uppercase; }
        .resumo-card .value { font-size: 18px; font-weight: bold; margin-top: 4px; color: #dc2626; }
        
        .footer { margin-top: 25px; padding-top: 15px; border-top: 1px solid #e2e8f0; text-align: center; color: #94a3b8; font-size: 12px; }
        
        @media print { body { background: white; padding: 20px; } .header { background: #dc2626; } }
      </style>
    </head>
    <body onload="window.print(); setTimeout(() => window.close(), 1000);">
      <div class="header">
        <h1>📋 Relatório de Glosas em Aberto</h1>
        <div class="subtitle">${tenant?.nome || 'Grupo Hospitalar'} • ${unidade?.nome || 'Todas as Unidades'}</div>
        <div class="subtitle">Período: ${periodo.inicio} a ${periodo.fim}</div>
        <div class="info">
          <span><strong>Total de Glosas:</strong> ${data.length}</span>
          <span><strong>Valor Total:</strong> R$ ${totalGeral.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
          <span><strong>Unidades:</strong> ${Object.keys(grupos).length}</span>
          <span><strong>Data Emissão:</strong> ${new Date().toLocaleString('pt-BR')}</span>
        </div>
      </div>

      ${conteudoTabelas}

      <div class="resumo">
        <h3>📊 Resumo Geral</h3>
        <div class="resumo-grid">
          <div class="resumo-card">
            <div class="label">Total de Glosas</div>
            <div class="value">${data.length}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Valor Total</div>
            <div class="value">R$ ${totalGeral.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Unidades</div>
            <div class="value">${Object.keys(grupos).length}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Média por Glosa</div>
            <div class="value">R$ ${data.length > 0 ? (totalGeral / data.length).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '0,00'}</div>
          </div>
        </div>
      </div>

      <div class="footer">Relatório gerado automaticamente pelo MedSync Conciliação</div>
    </body>
    </html>
  `
}

// =============================================
// TEMPLATE 2: RELATÓRIO DE PAGAMENTOS PENDENTES
// Colunas: Unidade | Convênio | Pré-Nota | Protocolo | NF | Valor | Previsão
// =============================================
export const TemplatePagamentosPDF = ({ data, periodo, tenant, unidade }) => {
  const totalGeral = data.reduce((sum, item) => sum + (item.valor_cobrado || 0), 0)
  
  const grupos = {}
  data.forEach(item => {
    const unidadeNome = item.unidades?.nome || 'Sem Unidade'
    if (!grupos[unidadeNome]) grupos[unidadeNome] = { nome: unidadeNome, itens: [], total: 0 }
    grupos[unidadeNome].itens.push(item)
    grupos[unidadeNome].total += (item.valor_cobrado || 0)
  })

  const unidadesOrdenadas = Object.values(grupos).sort((a, b) => a.nome.localeCompare(b.nome))

  let conteudoTabelas = unidadesOrdenadas.map(unidadeGroup => `
    <div class="unidade-section">
      <div class="unidade-header">
        <span class="unidade-nome">🏥 ${unidadeGroup.nome}</span>
        <span class="unidade-total">Total: R$ ${unidadeGroup.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
      </div>
      <table>
        <thead>
          <tr>
            <th>Convênio</th>
            <th>Pré-Nota</th>
            <th>Protocolo</th>
            <th>NF</th>
            <th class="text-right">Valor</th>
            <th>Previsão</th>
          </tr>
        </thead>
        <tbody>
          ${unidadeGroup.itens.map(item => {
            const previsao = getStatusPrevisao(item.data_pagamento)
            return `
              <tr>
                <td>${item.convenios?.nome || 'N/A'}</td>
                <td>${item.numero_lote || item.pre_nota || 'N/A'}</td>
                <td>${item.protocolo || 'N/A'}</td>
                <td>${item.nota_fiscal || 'N/A'}</td>
                <td class="text-right">R$ ${(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                <td class="${previsao.class}">${previsao.text}</td>
              </tr>
            `
          }).join('')}
        </tbody>
        <tfoot>
          <tr>
            <td colspan="4" class="text-right"><strong>Subtotal</strong></td>
            <td class="text-right"><strong>R$ ${unidadeGroup.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong></td>
            <td></td>
          </tr>
        </tfoot>
      </table>
    </div>
  `).join('')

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
          background: linear-gradient(135deg, #d97706, #f59e0b);
          color: white;
          padding: 20px 25px;
          border-radius: 12px;
          margin-bottom: 25px;
        }
        .header h1 { font-size: 22px; }
        .header .subtitle { color: #fcd34d; font-size: 13px; margin-top: 4px; }
        .header .info { margin-top: 10px; padding-top: 10px; border-top: 1px solid #fbbf24; display: flex; gap: 30px; flex-wrap: wrap; }
        .header .info span { font-size: 13px; }
        .header .info strong { color: white; }
        
        .unidade-section { margin-bottom: 25px; background: white; border-radius: 10px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
        .unidade-header { 
          background: #fffbeb; 
          padding: 10px 16px; 
          border-bottom: 2px solid #fde68a;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .unidade-nome { font-weight: bold; font-size: 15px; color: #92400e; }
        .unidade-total { font-weight: bold; color: #d97706; font-size: 14px; }
        
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th { 
          background: #f8fafc; 
          padding: 8px 12px; 
          text-align: left; 
          font-size: 10px; 
          text-transform: uppercase; 
          color: #64748b; 
          border-bottom: 2px solid #e2e8f0;
        }
        td { padding: 7px 12px; border-bottom: 1px solid #f1f5f9; }
        tfoot td { 
          font-weight: bold;
          padding: 8px 12px;
          background: #f8fafc;
          border-top: 2px solid #e2e8f0;
        }
        .text-right { text-align: right; }
        .status-atrasado { color: #dc2626; font-weight: bold; }
        .status-vencendo { color: #d97706; font-weight: bold; }
        .status-normal { color: #64748b; }
        
        .resumo {
          background: white;
          border-radius: 10px;
          padding: 20px;
          margin-top: 20px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }
        .resumo h3 { color: #1e293b; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 2px solid #e2e8f0; }
        .resumo-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
        .resumo-card { background: #f8fafc; padding: 12px; border-radius: 8px; text-align: center; }
        .resumo-card .label { font-size: 11px; color: #64748b; text-transform: uppercase; }
        .resumo-card .value { font-size: 18px; font-weight: bold; margin-top: 4px; color: #d97706; }
        
        .footer { margin-top: 25px; padding-top: 15px; border-top: 1px solid #e2e8f0; text-align: center; color: #94a3b8; font-size: 12px; }
        
        @media print { body { background: white; padding: 20px; } .header { background: #d97706; } }
      </style>
    </head>
    <body onload="window.print(); setTimeout(() => window.close(), 1000);">
      <div class="header">
        <h1>💰 Relatório de Pagamentos Pendentes</h1>
        <div class="subtitle">${tenant?.nome || 'Grupo Hospitalar'} • ${unidade?.nome || 'Todas as Unidades'}</div>
        <div class="subtitle">Período: ${periodo.inicio} a ${periodo.fim}</div>
        <div class="info">
          <span><strong>Total de Pagamentos:</strong> ${data.length}</span>
          <span><strong>Valor Total:</strong> R$ ${totalGeral.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
          <span><strong>Unidades:</strong> ${Object.keys(grupos).length}</span>
          <span><strong>Data Emissão:</strong> ${new Date().toLocaleString('pt-BR')}</span>
        </div>
      </div>

      ${conteudoTabelas}

      <div class="resumo">
        <h3>📊 Resumo Geral</h3>
        <div class="resumo-grid">
          <div class="resumo-card">
            <div class="label">Total Pendente</div>
            <div class="value">${data.length}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Valor Total</div>
            <div class="value">R$ ${totalGeral.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Atrasados</div>
            <div class="value">${data.filter(item => item.data_pagamento && new Date(item.data_pagamento) < new Date()).length}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Vencem em 5 dias</div>
            <div class="value">${data.filter(item => {
              if (!item.data_pagamento) return false
              const dias = calcularDiasVencimento(item.data_pagamento)
              return dias !== null && dias >= 0 && dias <= 5
            }).length}</div>
          </div>
        </div>
      </div>

      <div class="footer">Relatório gerado automaticamente pelo MedSync Conciliação</div>
    </body>
    </html>
  `
}

// =============================================
// TEMPLATE 3: RELATÓRIO DE RECURSOS EM ABERTO
// Colunas: Unidade | Convênio | Pré-Nota | Protocolo | Valor | Data Apresentação | Previsão Pagamento
// =============================================
export const TemplateRecursosPDF = ({ data, periodo, tenant, unidade }) => {
  const totalGeral = data.reduce((sum, item) => sum + (item.valor_solicitado || 0), 0)
  
  const grupos = {}
  data.forEach(item => {
    const unidadeNome = item.unidades?.nome || 'Sem Unidade'
    if (!grupos[unidadeNome]) grupos[unidadeNome] = { nome: unidadeNome, itens: [], total: 0 }
    grupos[unidadeNome].itens.push(item)
    grupos[unidadeNome].total += (item.valor_solicitado || 0)
  })

  const unidadesOrdenadas = Object.values(grupos).sort((a, b) => a.nome.localeCompare(b.nome))

  let conteudoTabelas = unidadesOrdenadas.map(unidadeGroup => `
    <div class="unidade-section">
      <div class="unidade-header">
        <span class="unidade-nome">🏥 ${unidadeGroup.nome}</span>
        <span class="unidade-total">Total: R$ ${unidadeGroup.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
      </div>
      <table>
        <thead>
          <tr>
            <th>Convênio</th>
            <th>Pré-Nota</th>
            <th>Protocolo</th>
            <th class="text-right">Valor</th>
            <th>Data Apresentação</th>
            <th>Previsão Pagamento</th>
          </tr>
        </thead>
        <tbody>
          ${unidadeGroup.itens.map(item => {
            const previsao = getStatusPrevisao(item.data_previsao_pagamento || item.data_pagamento)
            return `
              <tr>
                <td>${item.convenios?.nome || 'N/A'}</td>
                <td>${item.numero_lote || item.pre_nota || 'N/A'}</td>
                <td>${item.numero_protocolo || item.protocolo || 'N/A'}</td>
                <td class="text-right">R$ ${(item.valor_solicitado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                <td>${formatarData(item.data_apresentacao || item.created_at)}</td>
                <td class="${previsao.class}">${previsao.text}</td>
              </tr>
            `
          }).join('')}
        </tbody>
        <tfoot>
          <tr>
            <td colspan="3" class="text-right"><strong>Subtotal</strong></td>
            <td class="text-right"><strong>R$ ${unidadeGroup.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong></td>
            <td colspan="2"></td>
          </tr>
        </tfoot>
      </table>
    </div>
  `).join('')

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Relatório de Recursos em Aberto</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Segoe UI', Arial, sans-serif; padding: 30px; color: #1a1a2e; background: #f8fafc; }
        
        .header { 
          background: linear-gradient(135deg, #7c3aed, #8b5cf6);
          color: white;
          padding: 20px 25px;
          border-radius: 12px;
          margin-bottom: 25px;
        }
        .header h1 { font-size: 22px; }
        .header .subtitle { color: #c4b5fd; font-size: 13px; margin-top: 4px; }
        .header .info { margin-top: 10px; padding-top: 10px; border-top: 1px solid #a78bfa; display: flex; gap: 30px; flex-wrap: wrap; }
        .header .info span { font-size: 13px; }
        .header .info strong { color: white; }
        
        .unidade-section { margin-bottom: 25px; background: white; border-radius: 10px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
        .unidade-header { 
          background: #f5f3ff; 
          padding: 10px 16px; 
          border-bottom: 2px solid #ddd6fe;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .unidade-nome { font-weight: bold; font-size: 15px; color: #5b21b6; }
        .unidade-total { font-weight: bold; color: #7c3aed; font-size: 14px; }
        
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th { 
          background: #f8fafc; 
          padding: 8px 12px; 
          text-align: left; 
          font-size: 10px; 
          text-transform: uppercase; 
          color: #64748b; 
          border-bottom: 2px solid #e2e8f0;
        }
        td { padding: 7px 12px; border-bottom: 1px solid #f1f5f9; }
        tfoot td { 
          font-weight: bold;
          padding: 8px 12px;
          background: #f8fafc;
          border-top: 2px solid #e2e8f0;
        }
        .text-right { text-align: right; }
        .status-atrasado { color: #dc2626; font-weight: bold; }
        .status-vencendo { color: #d97706; font-weight: bold; }
        .status-normal { color: #64748b; }
        
        .resumo {
          background: white;
          border-radius: 10px;
          padding: 20px;
          margin-top: 20px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }
        .resumo h3 { color: #1e293b; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 2px solid #e2e8f0; }
        .resumo-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
        .resumo-card { background: #f8fafc; padding: 12px; border-radius: 8px; text-align: center; }
        .resumo-card .label { font-size: 11px; color: #64748b; text-transform: uppercase; }
        .resumo-card .value { font-size: 18px; font-weight: bold; margin-top: 4px; color: #7c3aed; }
        
        .footer { margin-top: 25px; padding-top: 15px; border-top: 1px solid #e2e8f0; text-align: center; color: #94a3b8; font-size: 12px; }
        
        @media print { body { background: white; padding: 20px; } .header { background: #7c3aed; } }
      </style>
    </head>
    <body onload="window.print(); setTimeout(() => window.close(), 1000);">
      <div class="header">
        <h1>⚖️ Relatório de Recursos em Aberto</h1>
        <div class="subtitle">${tenant?.nome || 'Grupo Hospitalar'} • ${unidade?.nome || 'Todas as Unidades'}</div>
        <div class="subtitle">Período: ${periodo.inicio} a ${periodo.fim}</div>
        <div class="info">
          <span><strong>Total de Recursos:</strong> ${data.length}</span>
          <span><strong>Valor Total:</strong> R$ ${totalGeral.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
          <span><strong>Unidades:</strong> ${Object.keys(grupos).length}</span>
          <span><strong>Data Emissão:</strong> ${new Date().toLocaleString('pt-BR')}</span>
        </div>
      </div>

      ${conteudoTabelas}

      <div class="resumo">
        <h3>📊 Resumo Geral</h3>
        <div class="resumo-grid">
          <div class="resumo-card">
            <div class="label">Total de Recursos</div>
            <div class="value">${data.length}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Valor Total</div>
            <div class="value">R$ ${totalGeral.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Média por Recurso</div>
            <div class="value">R$ ${data.length > 0 ? (totalGeral / data.length).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '0,00'}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Com Previsão</div>
            <div class="value">${data.filter(item => item.data_previsao_pagamento || item.data_pagamento).length}</div>
          </div>
        </div>
      </div>

      <div class="footer">Relatório gerado automaticamente pelo MedSync Conciliação</div>
    </body>
    </html>
  `
}

// =============================================
// TEMPLATE 4: RELATÓRIO DE NOTAS FISCAIS PENDENTES
// Colunas: Unidade | Convênio | Pré-Nota | Nota Fiscal | Valor | Data Apresentação | Previsão
// =============================================
export const TemplateNotasFiscaisPDF = ({ data, periodo, tenant, unidade }) => {
  const totalGeral = data.reduce((sum, item) => sum + (item.valor_cobrado || 0), 0)
  
  const grupos = {}
  data.forEach(item => {
    const unidadeNome = item.unidades?.nome || 'Sem Unidade'
    if (!grupos[unidadeNome]) grupos[unidadeNome] = { nome: unidadeNome, itens: [], total: 0 }
    grupos[unidadeNome].itens.push(item)
    grupos[unidadeNome].total += (item.valor_cobrado || 0)
  })

  const unidadesOrdenadas = Object.values(grupos).sort((a, b) => a.nome.localeCompare(b.nome))

  let conteudoTabelas = unidadesOrdenadas.map(unidadeGroup => `
    <div class="unidade-section">
      <div class="unidade-header">
        <span class="unidade-nome">🏥 ${unidadeGroup.nome}</span>
        <span class="unidade-total">Total: R$ ${unidadeGroup.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
      </div>
      <table>
        <thead>
          <tr>
            <th>Convênio</th>
            <th>Pré-Nota</th>
            <th>Nota Fiscal</th>
            <th class="text-right">Valor</th>
            <th>Data Apresentação</th>
            <th>Previsão</th>
          </tr>
        </thead>
        <tbody>
          ${unidadeGroup.itens.map(item => {
            const previsao = getStatusPrevisao(item.data_previsao_pagamento || item.data_pagamento)
            return `
              <tr>
                <td>${item.convenios?.nome || 'N/A'}</td>
                <td>${item.numero_lote || item.pre_nota || 'N/A'}</td>
                <td>${item.nota_fiscal || 'N/A'}</td>
                <td class="text-right">R$ ${(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                <td>${formatarData(item.data_apresentacao || item.created_at)}</td>
                <td class="${previsao.class}">${previsao.text}</td>
              </tr>
            `
          }).join('')}
        </tbody>
        <tfoot>
          <tr>
            <td colspan="3" class="text-right"><strong>Subtotal</strong></td>
            <td class="text-right"><strong>R$ ${unidadeGroup.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong></td>
            <td colspan="2"></td>
          </tr>
        </tfoot>
      </table>
    </div>
  `).join('')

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
          background: linear-gradient(135deg, #2563eb, #3b82f6);
          color: white;
          padding: 20px 25px;
          border-radius: 12px;
          margin-bottom: 25px;
        }
        .header h1 { font-size: 22px; }
        .header .subtitle { color: #93c5fd; font-size: 13px; margin-top: 4px; }
        .header .info { margin-top: 10px; padding-top: 10px; border-top: 1px solid #60a5fa; display: flex; gap: 30px; flex-wrap: wrap; }
        .header .info span { font-size: 13px; }
        .header .info strong { color: white; }
        
        .unidade-section { margin-bottom: 25px; background: white; border-radius: 10px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
        .unidade-header { 
          background: #eff6ff; 
          padding: 10px 16px; 
          border-bottom: 2px solid #bfdbfe;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .unidade-nome { font-weight: bold; font-size: 15px; color: #1e40af; }
        .unidade-total { font-weight: bold; color: #2563eb; font-size: 14px; }
        
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th { 
          background: #f8fafc; 
          padding: 8px 12px; 
          text-align: left; 
          font-size: 10px; 
          text-transform: uppercase; 
          color: #64748b; 
          border-bottom: 2px solid #e2e8f0;
        }
        td { padding: 7px 12px; border-bottom: 1px solid #f1f5f9; }
        tfoot td { 
          font-weight: bold;
          padding: 8px 12px;
          background: #f8fafc;
          border-top: 2px solid #e2e8f0;
        }
        .text-right { text-align: right; }
        .status-atrasado { color: #dc2626; font-weight: bold; }
        .status-vencendo { color: #d97706; font-weight: bold; }
        .status-normal { color: #64748b; }
        
        .resumo {
          background: white;
          border-radius: 10px;
          padding: 20px;
          margin-top: 20px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }
        .resumo h3 { color: #1e293b; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 2px solid #e2e8f0; }
        .resumo-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
        .resumo-card { background: #f8fafc; padding: 12px; border-radius: 8px; text-align: center; }
        .resumo-card .label { font-size: 11px; color: #64748b; text-transform: uppercase; }
        .resumo-card .value { font-size: 18px; font-weight: bold; margin-top: 4px; color: #2563eb; }
        
        .footer { margin-top: 25px; padding-top: 15px; border-top: 1px solid #e2e8f0; text-align: center; color: #94a3b8; font-size: 12px; }
        
        @media print { body { background: white; padding: 20px; } .header { background: #2563eb; } }
      </style>
    </head>
    <body onload="window.print(); setTimeout(() => window.close(), 1000);">
      <div class="header">
        <h1>📄 Relatório de Notas Fiscais Pendentes</h1>
        <div class="subtitle">${tenant?.nome || 'Grupo Hospitalar'} • ${unidade?.nome || 'Todas as Unidades'}</div>
        <div class="subtitle">Período: ${periodo.inicio} a ${periodo.fim}</div>
        <div class="info">
          <span><strong>Total de Notas:</strong> ${data.length}</span>
          <span><strong>Valor Total:</strong> R$ ${totalGeral.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
          <span><strong>Unidades:</strong> ${Object.keys(grupos).length}</span>
          <span><strong>Data Emissão:</strong> ${new Date().toLocaleString('pt-BR')}</span>
        </div>
      </div>

      ${conteudoTabelas}

      <div class="resumo">
        <h3>📊 Resumo Geral</h3>
        <div class="resumo-grid">
          <div class="resumo-card">
            <div class="label">Total de Notas</div>
            <div class="value">${data.length}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Valor Total</div>
            <div class="value">R$ ${totalGeral.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Média por Nota</div>
            <div class="value">R$ ${data.length > 0 ? (totalGeral / data.length).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '0,00'}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Sem NF</div>
            <div class="value">${data.filter(item => !item.nota_fiscal).length}</div>
          </div>
        </div>
      </div>

      <div class="footer">Relatório gerado automaticamente pelo MedSync Conciliação</div>
    </body>
    </html>
  `
}

// =============================================
// TEMPLATE 5: RELATÓRIO DE FATURAMENTO SEM PROTOCOLO
// Colunas: Unidade | Convênio | Pré-Nota | Protocolo | Tipo | Valor | Data Apres. | Previsão
// =============================================
export const TemplateProtocolosPDF = ({ data, periodo, tenant, unidade }) => {
  const totalGeral = data.reduce((sum, item) => sum + (item.valor_cobrado || 0), 0)
  
  const grupos = {}
  data.forEach(item => {
    const unidadeNome = item.unidades?.nome || 'Sem Unidade'
    if (!grupos[unidadeNome]) grupos[unidadeNome] = { nome: unidadeNome, itens: [], total: 0 }
    grupos[unidadeNome].itens.push(item)
    grupos[unidadeNome].total += (item.valor_cobrado || 0)
  })

  const unidadesOrdenadas = Object.values(grupos).sort((a, b) => a.nome.localeCompare(b.nome))

  let conteudoTabelas = unidadesOrdenadas.map(unidadeGroup => `
    <div class="unidade-section">
      <div class="unidade-header">
        <span class="unidade-nome">🏥 ${unidadeGroup.nome}</span>
        <span class="unidade-total">Total: R$ ${unidadeGroup.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
      </div>
      <table>
        <thead>
          <tr>
            <th>Convênio</th>
            <th>Pré-Nota</th>
            <th>Protocolo</th>
            <th>Tipo</th>
            <th class="text-right">Valor</th>
            <th>Data Apres.</th>
            <th>Previsão</th>
          </tr>
        </thead>
        <tbody>
          ${unidadeGroup.itens.map(item => {
            const previsao = getStatusPrevisao(item.data_previsao_pagamento || item.data_pagamento)
            return `
              <tr>
                <td>${item.convenios?.nome || 'N/A'}</td>
                <td>${item.numero_lote || item.pre_nota || 'N/A'}</td>
                <td>${item.protocolo || 'N/A'}</td>
                <td>${item.tipo_atendimento || item.tipo || 'N/A'}</td>
                <td class="text-right">R$ ${(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                <td>${formatarData(item.data_apresentacao || item.created_at)}</td>
                <td class="${previsao.class}">${previsao.text}</td>
              </tr>
            `
          }).join('')}
        </tbody>
        <tfoot>
          <tr>
            <td colspan="4" class="text-right"><strong>Subtotal</strong></td>
            <td class="text-right"><strong>R$ ${unidadeGroup.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong></td>
            <td colspan="2"></td>
          </tr>
        </tfoot>
      </table>
    </div>
  `).join('')

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Relatório de Faturamento sem Protocolo</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Segoe UI', Arial, sans-serif; padding: 30px; color: #1a1a2e; background: #f8fafc; }
        
        .header { 
          background: linear-gradient(135deg, #64748b, #94a3b8);
          color: white;
          padding: 20px 25px;
          border-radius: 12px;
          margin-bottom: 25px;
        }
        .header h1 { font-size: 22px; }
        .header .subtitle { color: #cbd5e1; font-size: 13px; margin-top: 4px; }
        .header .info { margin-top: 10px; padding-top: 10px; border-top: 1px solid #94a3b8; display: flex; gap: 30px; flex-wrap: wrap; }
        .header .info span { font-size: 13px; }
        .header .info strong { color: white; }
        
        .unidade-section { margin-bottom: 25px; background: white; border-radius: 10px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
        .unidade-header { 
          background: #f1f5f9; 
          padding: 10px 16px; 
          border-bottom: 2px solid #e2e8f0;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .unidade-nome { font-weight: bold; font-size: 15px; color: #1e293b; }
        .unidade-total { font-weight: bold; color: #475569; font-size: 14px; }
        
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th { 
          background: #f8fafc; 
          padding: 8px 12px; 
          text-align: left; 
          font-size: 10px; 
          text-transform: uppercase; 
          color: #64748b; 
          border-bottom: 2px solid #e2e8f0;
        }
        td { padding: 7px 12px; border-bottom: 1px solid #f1f5f9; }
        tfoot td { 
          font-weight: bold;
          padding: 8px 12px;
          background: #f8fafc;
          border-top: 2px solid #e2e8f0;
        }
        .text-right { text-align: right; }
        .status-atrasado { color: #dc2626; font-weight: bold; }
        .status-vencendo { color: #d97706; font-weight: bold; }
        .status-normal { color: #64748b; }
        
        .resumo {
          background: white;
          border-radius: 10px;
          padding: 20px;
          margin-top: 20px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }
        .resumo h3 { color: #1e293b; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 2px solid #e2e8f0; }
        .resumo-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
        .resumo-card { background: #f8fafc; padding: 12px; border-radius: 8px; text-align: center; }
        .resumo-card .label { font-size: 11px; color: #64748b; text-transform: uppercase; }
        .resumo-card .value { font-size: 18px; font-weight: bold; margin-top: 4px; color: #475569; }
        
        .footer { margin-top: 25px; padding-top: 15px; border-top: 1px solid #e2e8f0; text-align: center; color: #94a3b8; font-size: 12px; }
        
        @media print { body { background: white; padding: 20px; } .header { background: #64748b; } }
      </style>
    </head>
    <body onload="window.print(); setTimeout(() => window.close(), 1000);">
      <div class="header">
        <h1>🔢 Relatório de Faturamento sem Protocolo</h1>
        <div class="subtitle">${tenant?.nome || 'Grupo Hospitalar'} • ${unidade?.nome || 'Todas as Unidades'}</div>
        <div class="subtitle">Período: ${periodo.inicio} a ${periodo.fim}</div>
        <div class="info">
          <span><strong>Total de Registros:</strong> ${data.length}</span>
          <span><strong>Valor Total:</strong> R$ ${totalGeral.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
          <span><strong>Unidades:</strong> ${Object.keys(grupos).length}</span>
          <span><strong>Data Emissão:</strong> ${new Date().toLocaleString('pt-BR')}</span>
        </div>
      </div>

      ${conteudoTabelas}

      <div class="resumo">
        <h3>📊 Resumo Geral</h3>
        <div class="resumo-grid">
          <div class="resumo-card">
            <div class="label">Total de Registros</div>
            <div class="value">${data.length}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Valor Total</div>
            <div class="value">R$ ${totalGeral.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Média por Registro</div>
            <div class="value">R$ ${data.length > 0 ? (totalGeral / data.length).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '0,00'}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Sem Protocolo</div>
            <div class="value">${data.length}</div>
          </div>
        </div>
      </div>

      <div class="footer">Relatório gerado automaticamente pelo MedSync Conciliação</div>
    </body>
    </html>
  `
}
