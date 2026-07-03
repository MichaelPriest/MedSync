// =============================================
// ARQUIVO: components/PDFTemplates.jsx (COMPLETO E FINAL)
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

const formatarValor = (valor) => {
  if (!valor || isNaN(valor)) return 'R$ 0,00'
  return `R$ ${valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
}

const formatarCNPJ = (cnpj) => {
  if (!cnpj) return 'N/A'
  const limpo = cnpj.replace(/\D/g, '')
  if (limpo.length !== 14) return cnpj
  return limpo.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5')
}

const getStatusPrevisao = (dataPrevisao) => {
  if (!dataPrevisao) return { text: 'Sem previsão', class: 'status-normal' }
  const hoje = new Date()
  const diffTime = new Date(dataPrevisao) - hoje
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  if (diffDays < 0) return { text: `⚠️ Atrasado ${Math.abs(diffDays)}d`, class: 'status-atrasado' }
  if (diffDays === 0) return { text: '🔔 Vence hoje!', class: 'status-vencendo' }
  if (diffDays <= 5) return { text: `🔔 ${diffDays}d`, class: 'status-vencendo' }
  return { text: formatarData(dataPrevisao), class: 'status-normal' }
}

const getStatusBadge = (status) => {
  const styles = {
    pendente: 'badge-pendente',
    conciliada: 'badge-conciliada',
    aprovada: 'badge-aprovada',
    com_glosa: 'badge-com_glosa',
    em_recurso: 'badge-em_recurso',
    processada: 'badge-processada',
    aberto: 'badge-aberto',
    em_analise: 'badge-em_analise',
    deferido: 'badge-deferido',
    indeferido: 'badge-indeferido',
    ativo: 'badge-ativo',
    inativo: 'badge-inativo'
  }
  return styles[status] || 'badge-pendente'
}

const labels = {
  pendente: 'Pendente',
  conciliada: 'Conciliada',
  aprovada: 'Aprovada',
  com_glosa: 'Com Glosa',
  em_recurso: 'Em Recurso',
  processada: 'Processada',
  aberto: 'Aberto',
  em_analise: 'Em Análise',
  deferido: 'Deferido',
  indeferido: 'Indeferido',
  ativo: 'Ativo',
  inativo: 'Inativo'
}

const getCompetencia = (item) => {
  const data = item.data_competencia || item.created_at || item.data_apresentacao
  if (!data) return 'Sem Competência'
  const date = new Date(data)
  const mes = String(date.getMonth() + 1).padStart(2, '0')
  const ano = date.getFullYear()
  const meses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 
                 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
  return `${meses[date.getMonth()]}/${ano}`
}

// =============================================
// FUNÇÃO: Gerar HTML da Logo (Base64 ou URL)
// =============================================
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
    return `
      <div style="
        width: 40px; 
        height: 40px; 
        background: linear-gradient(135deg, #e0e7ff, #c7d2fe);
        border-radius: 10px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 20px;
        border: 2px solid #e2e8f0;
        flex-shrink: 0;
      ">
        ${icone}
      </div>
    `
  }
  return `
    <img 
      src="${logoUrl}" 
      alt="${nome}" 
      style="
        width: 40px; 
        height: 40px; 
        object-fit: cover; 
        border-radius: 10px;
        border: 2px solid #e2e8f0;
        flex-shrink: 0;
      "
      onerror="this.style.display='none'"
    />
  `
}

// =============================================
// FUNÇÃO: Buscar anexos por conciliação
// =============================================
const getAnexosPorConciliacao = (anexos, conciliacaoId) => {
  if (!anexos || !conciliacaoId) return { notasFiscais: [], protocolos: [], glosas: [], pagamentos: [], gerais: [] }
  
  const filtrados = anexos.filter(a => a.conciliacao_id === conciliacaoId)
  
  return {
    notasFiscais: filtrados.filter(a => a.categoria === 'nota_fiscal' || a.categoria === 'notas_fiscais'),
    protocolos: filtrados.filter(a => a.categoria === 'protocolo' || a.categoria === 'protocolos'),
    glosas: filtrados.filter(a => a.categoria === 'glosa'),
    pagamentos: filtrados.filter(a => a.categoria === 'pagamento'),
    gerais: filtrados.filter(a => a.categoria === 'geral')
  }
}

// =============================================
// FUNÇÃO DE AGRUPAMENTO: Unidade → Convênio → Competência
// =============================================
const agruparHierarquico = (data, anexos = []) => {
  const resultado = {}
  
  data.forEach(item => {
    const unidadeNome = item.unidades?.nome || 'Sem Unidade'
    const unidadeId = item.unidades?.id || 'sem_unidade'
    const unidadeLogo = item.unidades?.logo_url || null
    const unidadeCidade = item.unidades?.cidade || ''
    const unidadeUF = item.unidades?.uf || ''
    const unidadeCNPJ = item.unidades?.cnpj || ''
    const unidadeTelefone = item.unidades?.telefone || ''
    const unidadeEmail = item.unidades?.email || ''
    
    const convenioNome = item.convenios?.nome || 'Sem Convênio'
    const convenioId = item.convenios?.id || 'sem_convenio'
    const convenioLogo = item.convenios?.logo_url || null
    const convenioTipo = item.convenios?.tipo || 'convenio'
    const convenioCNPJ = item.convenios?.cnpj || ''
    const convenioCodigoANS = item.convenios?.codigo_ans || ''
    const convenioRegistroANS = item.convenios?.registro_ans || ''
    const convenioTelefone = item.convenios?.telefone || ''
    const convenioEmail = item.convenios?.email || ''
    
    const competencia = getCompetencia(item)
    const anexosItem = getAnexosPorConciliacao(anexos, item.id || item.conciliacao_id)
    
    if (!resultado[unidadeId]) {
      resultado[unidadeId] = {
        id: unidadeId,
        nome: unidadeNome,
        logo: unidadeLogo,
        cidade: unidadeCidade,
        uf: unidadeUF,
        cnpj: unidadeCNPJ,
        telefone: unidadeTelefone,
        email: unidadeEmail,
        convenios: {}
      }
    }
    if (!resultado[unidadeId].convenios[convenioId]) {
      resultado[unidadeId].convenios[convenioId] = {
        id: convenioId,
        nome: convenioNome,
        logo: convenioLogo,
        tipo: convenioTipo,
        cnpj: convenioCNPJ,
        codigoANS: convenioCodigoANS,
        registroANS: convenioRegistroANS,
        telefone: convenioTelefone,
        email: convenioEmail,
        competencias: {}
      }
    }
    if (!resultado[unidadeId].convenios[convenioId].competencias[competencia]) {
      resultado[unidadeId].convenios[convenioId].competencias[competencia] = {
        nome: competencia,
        itens: [],
        total: 0,
        totalGlosa: 0,
        totalRecurso: 0
      }
    }
    resultado[unidadeId].convenios[convenioId].competencias[competencia].itens.push({
      ...item,
      anexos: anexosItem,
      unidade_detalhes: {
        nome: unidadeNome,
        logo: unidadeLogo,
        cidade: unidadeCidade,
        uf: unidadeUF,
        cnpj: unidadeCNPJ,
        telefone: unidadeTelefone,
        email: unidadeEmail
      },
      convenio_detalhes: {
        nome: convenioNome,
        logo: convenioLogo,
        tipo: convenioTipo,
        cnpj: convenioCNPJ,
        codigoANS: convenioCodigoANS,
        registroANS: convenioRegistroANS,
        telefone: convenioTelefone,
        email: convenioEmail
      }
    })
    resultado[unidadeId].convenios[convenioId].competencias[competencia].total += (item.valor_cobrado || item.valor_informado_guia || 0)
    resultado[unidadeId].convenios[convenioId].competencias[competencia].totalGlosa += (item.valor_glosa_guia || item.valor_glosa || 0)
    resultado[unidadeId].convenios[convenioId].competencias[competencia].totalRecurso += (item.valor_solicitado || item.valor_recurso || 0)
  })
  
  // Converter para array e ordenar
  const unidadesArray = Object.values(resultado).sort((a, b) => a.nome.localeCompare(b.nome))
  
  unidadesArray.forEach(unidade => {
    const conveniosArray = Object.values(unidade.convenios).sort((a, b) => a.nome.localeCompare(b.nome))
    unidade.convenios = conveniosArray
    
    unidade.convenios.forEach(convenio => {
      const competenciasArray = Object.values(convenio.competencias)
      competenciasArray.sort((a, b) => {
        const aDate = a.itens[0]?.data_competencia || a.itens[0]?.created_at
        const bDate = b.itens[0]?.data_competencia || b.itens[0]?.created_at
        if (!aDate) return 1
        if (!bDate) return -1
        return new Date(bDate) - new Date(aDate)
      })
      convenio.competencias = competenciasArray
    })
  })
  
  return unidadesArray
}

// =============================================
// TEMPLATE 1: RELATÓRIO DE GLOSAS EM ABERTO
// =============================================
export const TemplateGlosasPDF = ({ data, periodo, tenant, unidade, anexos = [] }) => {
  const dadosComGlosa = data.filter(item => (item.valor_glosa_guia || item.valor_glosa || 0) > 0)
  const totalGeral = dadosComGlosa.reduce((sum, item) => sum + (item.valor_glosa_guia || item.valor_glosa || 0), 0)
  const unidades = agruparHierarquico(dadosComGlosa, anexos)

  let conteudoTabelas = unidades.map(unidadeGroup => {
    const unidadeLogoHTML = gerarLogoHTML(unidadeGroup.logo, unidadeGroup.nome, 'hospital')
    const totalUnidade = unidadeGroup.convenios.reduce((sum, c) => sum + c.competencias.reduce((s, comp) => s + comp.totalGlosa, 0), 0)
    
    return `
    <div class="unidade-section">
      <div class="unidade-header">
        <div class="unidade-header-left">
          ${unidadeLogoHTML}
          <div>
            <span class="unidade-nome">🏥 ${unidadeGroup.nome}</span>
            ${unidadeGroup.cidade ? `<span style="font-size: 11px; color: #64748b; margin-left: 8px;">${unidadeGroup.cidade}/${unidadeGroup.uf}</span>` : ''}
          </div>
        </div>
        <span class="unidade-total">Total: ${formatarValor(totalUnidade)}</span>
      </div>
      
      ${unidadeGroup.convenios.map(convenio => {
        const convenioLogoHTML = gerarLogoHTML(convenio.logo, convenio.nome, convenio.tipo)
        const totalConvenio = convenio.competencias.reduce((sum, comp) => sum + comp.totalGlosa, 0)
        
        return `
        <div class="convenio-section">
          <div class="convenio-header">
            <div class="convenio-header-left">
              ${convenioLogoHTML}
              <div>
                <span class="convenio-nome">🤝 ${convenio.nome}</span>
                ${convenio.registroANS ? `<span style="font-size: 10px; color: #94a3b8; margin-left: 6px;">ANS: ${convenio.registroANS}</span>` : ''}
              </div>
            </div>
            <span class="convenio-total">${formatarValor(totalConvenio)}</span>
          </div>
          
          ${convenio.competencias.map(competencia => `
            <div class="competencia-section">
              <div class="competencia-header">
                <span class="competencia-nome">📅 ${competencia.nome}</span>
                <span class="competencia-total">${formatarValor(competencia.totalGlosa)}</span>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Pré-Nota</th>
                    <th>Protocolo</th>
                    <th>NF</th>
                    <th>Tipo</th>
                    <th class="text-right">Valor Glosado</th>
                    <th>Data</th>
                  </tr>
                </thead>
                <tbody>
                  ${competencia.itens.map(item => {
                    const anexosItem = getAnexosPorConciliacao(anexos, item.id || item.conciliacao_id)
                    const nfEncontrada = anexosItem.notasFiscais.length > 0 ? anexosItem.notasFiscais[0] : null
                    const protocoloEncontrado = anexosItem.protocolos.length > 0 ? anexosItem.protocolos[0] : null
                    
                    return `
                      <tr>
                        <td>${item.numero_lote || item.pre_nota || 'N/A'}</td>
                        <td>${protocoloEncontrado ? protocoloEncontrado.descricao || protocoloEncontrado.nome : item.protocolo || item.numero_protocolo || 'N/A'}</td>
                        <td>${nfEncontrada ? nfEncontrada.descricao || nfEncontrada.nome : item.nota_fiscal || item.numero_demonstrativo || 'N/A'}</td>
                        <td>${item.tipo_atendimento || item.carater_atendimento || 'N/A'}</td>
                        <td class="text-right">${formatarValor(item.valor_glosa_guia || item.valor_glosa || 0)}</td>
                        <td>${formatarData(item.data_identificacao || item.created_at)}</td>
                      </tr>
                    `
                  }).join('')}
                </tbody>
                <tfoot>
                  <tr>
                    <td colspan="4" class="text-right"><strong>Subtotal</strong></td>
                    <td class="text-right"><strong>${formatarValor(competencia.totalGlosa)}</strong></td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          `).join('')}
        </div>
        `
      }).join('')}
    </div>
    `
  }).join('')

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
        .unidade-header-left { display: flex; align-items: center; gap: 10px; }
        .unidade-nome { font-weight: bold; font-size: 15px; color: #991b1b; }
        .unidade-total { font-weight: bold; color: #dc2626; font-size: 14px; }
        
        .convenio-section { padding: 0 16px 8px 16px; }
        .convenio-header {
          background: #f1f5f9;
          padding: 8px 14px;
          border-radius: 6px;
          margin: 8px 0 8px 16px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-left: 3px solid #8b5cf6;
        }
        .convenio-header-left { display: flex; align-items: center; gap: 10px; }
        .convenio-nome { font-weight: 600; font-size: 14px; color: #1e293b; }
        .convenio-total { font-weight: bold; color: #7c3aed; font-size: 13px; }
        
        .competencia-section { padding: 0 0 8px 32px; }
        .competencia-header {
          background: #f8fafc;
          padding: 6px 12px;
          border-radius: 4px;
          margin: 6px 0 6px 16px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-left: 2px solid #3b82f6;
        }
        .competencia-nome { font-weight: 500; font-size: 13px; color: #0f172a; }
        .competencia-total { font-weight: bold; color: #2563eb; font-size: 12px; }
        
        table { width: 100%; border-collapse: collapse; font-size: 11px; }
        th { 
          background: #f1f5f9; 
          padding: 6px 10px; 
          text-align: left; 
          font-size: 9px; 
          text-transform: uppercase; 
          color: #64748b; 
          border-bottom: 2px solid #e2e8f0;
        }
        td { padding: 5px 10px; border-bottom: 1px solid #f1f5f9; }
        tfoot td { 
          font-weight: bold;
          padding: 6px 10px;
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
          <span><strong>Total de Glosas:</strong> ${dadosComGlosa.length}</span>
          <span><strong>Valor Total:</strong> ${formatarValor(totalGeral)}</span>
          <span><strong>Unidades:</strong> ${unidades.length}</span>
          <span><strong>Data Emissão:</strong> ${new Date().toLocaleString('pt-BR')}</span>
        </div>
      </div>

      ${conteudoTabelas}

      <div class="resumo">
        <h3>📊 Resumo Geral</h3>
        <div class="resumo-grid">
          <div class="resumo-card">
            <div class="label">Total de Glosas</div>
            <div class="value">${dadosComGlosa.length}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Valor Total</div>
            <div class="value">${formatarValor(totalGeral)}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Unidades</div>
            <div class="value">${unidades.length}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Média por Glosa</div>
            <div class="value">${formatarValor(dadosComGlosa.length > 0 ? totalGeral / dadosComGlosa.length : 0)}</div>
          </div>
        </div>
      </div>

      <div class="footer">Relatório gerado automaticamente pelo MedSync Concialiação</div>
    </body>
    </html>
  `
}

// =============================================
// TEMPLATE 2: RELATÓRIO DE PAGAMENTOS PENDENTES
// =============================================
export const TemplatePagamentosPDF = ({ data, periodo, tenant, unidade, anexos = [] }) => {
  const dadosPendentes = data.filter(item => item.status !== 'conciliada' && item.status !== 'aprovada')
  const totalGeral = dadosPendentes.reduce((sum, item) => sum + (item.valor_cobrado || item.valor_informado_guia || 0), 0)
  const unidades = agruparHierarquico(dadosPendentes, anexos)

  let conteudoTabelas = unidades.map(unidadeGroup => {
    const unidadeLogoHTML = gerarLogoHTML(unidadeGroup.logo, unidadeGroup.nome, 'hospital')
    const totalUnidade = unidadeGroup.convenios.reduce((sum, c) => sum + c.competencias.reduce((s, comp) => s + comp.total, 0), 0)
    
    return `
    <div class="unidade-section">
      <div class="unidade-header">
        <div class="unidade-header-left">
          ${unidadeLogoHTML}
          <div>
            <span class="unidade-nome">🏥 ${unidadeGroup.nome}</span>
            ${unidadeGroup.cidade ? `<span style="font-size: 11px; color: #64748b; margin-left: 8px;">${unidadeGroup.cidade}/${unidadeGroup.uf}</span>` : ''}
          </div>
        </div>
        <span class="unidade-total">Total: ${formatarValor(totalUnidade)}</span>
      </div>
      
      ${unidadeGroup.convenios.map(convenio => {
        const convenioLogoHTML = gerarLogoHTML(convenio.logo, convenio.nome, convenio.tipo)
        const totalConvenio = convenio.competencias.reduce((sum, comp) => sum + comp.total, 0)
        
        return `
        <div class="convenio-section">
          <div class="convenio-header">
            <div class="convenio-header-left">
              ${convenioLogoHTML}
              <div>
                <span class="convenio-nome">🤝 ${convenio.nome}</span>
                ${convenio.registroANS ? `<span style="font-size: 10px; color: #94a3b8; margin-left: 6px;">ANS: ${convenio.registroANS}</span>` : ''}
              </div>
            </div>
            <span class="convenio-total">${formatarValor(totalConvenio)}</span>
          </div>
          
          ${convenio.competencias.map(competencia => `
            <div class="competencia-section">
              <div class="competencia-header">
                <span class="competencia-nome">📅 ${competencia.nome}</span>
                <span class="competencia-total">${formatarValor(competencia.total)}</span>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Pré-Nota</th>
                    <th>Protocolo</th>
                    <th>NF</th>
                    <th class="text-right">Valor</th>
                    <th>Previsão</th>
                  </tr>
                </thead>
                <tbody>
                  ${competencia.itens.map(item => {
                    const previsao = getStatusPrevisao(item.data_pagamento || item.data_previsao_pagamento)
                    const anexosItem = getAnexosPorConciliacao(anexos, item.id || item.conciliacao_id)
                    const nfEncontrada = anexosItem.notasFiscais.length > 0 ? anexosItem.notasFiscais[0] : null
                    const protocoloEncontrado = anexosItem.protocolos.length > 0 ? anexosItem.protocolos[0] : null
                    
                    return `
                      <tr>
                        <td>${item.numero_lote || item.pre_nota || 'N/A'}</td>
                        <td>${protocoloEncontrado ? protocoloEncontrado.descricao || protocoloEncontrado.nome : item.protocolo || item.numero_protocolo || 'N/A'}</td>
                        <td>${nfEncontrada ? nfEncontrada.descricao || nfEncontrada.nome : item.nota_fiscal || item.numero_demonstrativo || 'N/A'}</td>
                        <td class="text-right">${formatarValor(item.valor_cobrado || item.valor_informado_guia || 0)}</td>
                        <td class="${previsao.class}">${previsao.text}</td>
                      </tr>
                    `
                  }).join('')}
                </tbody>
                <tfoot>
                  <tr>
                    <td colspan="3" class="text-right"><strong>Subtotal</strong></td>
                    <td class="text-right"><strong>${formatarValor(competencia.total)}</strong></td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          `).join('')}
        </div>
        `
      }).join('')}
    </div>
    `
  }).join('')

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
        .unidade-header-left { display: flex; align-items: center; gap: 10px; }
        .unidade-nome { font-weight: bold; font-size: 15px; color: #92400e; }
        .unidade-total { font-weight: bold; color: #d97706; font-size: 14px; }
        
        .convenio-section { padding: 0 16px 8px 16px; }
        .convenio-header {
          background: #f1f5f9;
          padding: 8px 14px;
          border-radius: 6px;
          margin: 8px 0 8px 16px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-left: 3px solid #8b5cf6;
        }
        .convenio-header-left { display: flex; align-items: center; gap: 10px; }
        .convenio-nome { font-weight: 600; font-size: 14px; color: #1e293b; }
        .convenio-total { font-weight: bold; color: #7c3aed; font-size: 13px; }
        
        .competencia-section { padding: 0 0 8px 32px; }
        .competencia-header {
          background: #f8fafc;
          padding: 6px 12px;
          border-radius: 4px;
          margin: 6px 0 6px 16px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-left: 2px solid #3b82f6;
        }
        .competencia-nome { font-weight: 500; font-size: 13px; color: #0f172a; }
        .competencia-total { font-weight: bold; color: #2563eb; font-size: 12px; }
        
        table { width: 100%; border-collapse: collapse; font-size: 11px; }
        th { 
          background: #f1f5f9; 
          padding: 6px 10px; 
          text-align: left; 
          font-size: 9px; 
          text-transform: uppercase; 
          color: #64748b; 
          border-bottom: 2px solid #e2e8f0;
        }
        td { padding: 5px 10px; border-bottom: 1px solid #f1f5f9; }
        tfoot td { 
          font-weight: bold;
          padding: 6px 10px;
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
          <span><strong>Total de Pagamentos:</strong> ${dadosPendentes.length}</span>
          <span><strong>Valor Total:</strong> ${formatarValor(totalGeral)}</span>
          <span><strong>Unidades:</strong> ${unidades.length}</span>
          <span><strong>Data Emissão:</strong> ${new Date().toLocaleString('pt-BR')}</span>
        </div>
      </div>

      ${conteudoTabelas}

      <div class="resumo">
        <h3>📊 Resumo Geral</h3>
        <div class="resumo-grid">
          <div class="resumo-card">
            <div class="label">Total Pendente</div>
            <div class="value">${dadosPendentes.length}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Valor Total</div>
            <div class="value">${formatarValor(totalGeral)}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Atrasados</div>
            <div class="value">${dadosPendentes.filter(item => item.data_pagamento && new Date(item.data_pagamento) < new Date()).length}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Vencem em 5 dias</div>
            <div class="value">${dadosPendentes.filter(item => {
              if (!item.data_pagamento) return false
              const diffTime = new Date(item.data_pagamento) - new Date()
              const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
              return diffDays >= 0 && diffDays <= 5
            }).length}</div>
          </div>
        </div>
      </div>

      <div class="footer">Relatório gerado automaticamente pelo MedSync Concialiação</div>
    </body>
    </html>
  `
}

// =============================================
// TEMPLATE 3: RELATÓRIO DE RECURSOS EM ABERTO
// =============================================
export const TemplateRecursosPDF = ({ data, periodo, tenant, unidade, anexos = [] }) => {
  const dadosRecursos = data.filter(item => item.status === 'aberto' || item.status === 'em_analise' || item.status === 'em_recurso')
  const totalGeral = dadosRecursos.reduce((sum, item) => sum + (item.valor_solicitado || item.valor_recurso || 0), 0)
  const unidades = agruparHierarquico(dadosRecursos, anexos)

  let conteudoTabelas = unidades.map(unidadeGroup => {
    const unidadeLogoHTML = gerarLogoHTML(unidadeGroup.logo, unidadeGroup.nome, 'hospital')
    const totalUnidade = unidadeGroup.convenios.reduce((sum, c) => sum + c.competencias.reduce((s, comp) => s + comp.totalRecurso, 0), 0)
    
    return `
    <div class="unidade-section">
      <div class="unidade-header">
        <div class="unidade-header-left">
          ${unidadeLogoHTML}
          <div>
            <span class="unidade-nome">🏥 ${unidadeGroup.nome}</span>
            ${unidadeGroup.cidade ? `<span style="font-size: 11px; color: #64748b; margin-left: 8px;">${unidadeGroup.cidade}/${unidadeGroup.uf}</span>` : ''}
          </div>
        </div>
        <span class="unidade-total">Total: ${formatarValor(totalUnidade)}</span>
      </div>
      
      ${unidadeGroup.convenios.map(convenio => {
        const convenioLogoHTML = gerarLogoHTML(convenio.logo, convenio.nome, convenio.tipo)
        const totalConvenio = convenio.competencias.reduce((sum, comp) => sum + comp.totalRecurso, 0)
        
        return `
        <div class="convenio-section">
          <div class="convenio-header">
            <div class="convenio-header-left">
              ${convenioLogoHTML}
              <div>
                <span class="convenio-nome">🤝 ${convenio.nome}</span>
                ${convenio.registroANS ? `<span style="font-size: 10px; color: #94a3b8; margin-left: 6px;">ANS: ${convenio.registroANS}</span>` : ''}
              </div>
            </div>
            <span class="convenio-total">${formatarValor(totalConvenio)}</span>
          </div>
          
          ${convenio.competencias.map(competencia => `
            <div class="competencia-section">
              <div class="competencia-header">
                <span class="competencia-nome">📅 ${competencia.nome}</span>
                <span class="competencia-total">${formatarValor(competencia.totalRecurso)}</span>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Pré-Nota</th>
                    <th>Protocolo</th>
                    <th class="text-right">Valor</th>
                    <th>Data Apresentação</th>
                    <th>Previsão Pagamento</th>
                  </tr>
                </thead>
                <tbody>
                  ${competencia.itens.map(item => {
                    const previsao = getStatusPrevisao(item.data_previsao_pagamento || item.data_pagamento)
                    const anexosItem = getAnexosPorConciliacao(anexos, item.id || item.conciliacao_id)
                    const protocoloEncontrado = anexosItem.protocolos.length > 0 ? anexosItem.protocolos[0] : null
                    
                    return `
                      <tr>
                        <td>${item.numero_lote || item.pre_nota || 'N/A'}</td>
                        <td>${protocoloEncontrado ? protocoloEncontrado.descricao || protocoloEncontrado.nome : item.numero_protocolo || item.protocolo || 'N/A'}</td>
                        <td class="text-right">${formatarValor(item.valor_solicitado || item.valor_recurso || 0)}</td>
                        <td>${formatarData(item.data_apresentacao || item.created_at)}</td>
                        <td class="${previsao.class}">${previsao.text}</td>
                      </tr>
                    `
                  }).join('')}
                </tbody>
                <tfoot>
                  <tr>
                    <td colspan="2" class="text-right"><strong>Subtotal</strong></td>
                    <td class="text-right"><strong>${formatarValor(competencia.totalRecurso)}</strong></td>
                    <td colspan="2"></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          `).join('')}
        </div>
        `
      }).join('')}
    </div>
    `
  }).join('')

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
        .unidade-header-left { display: flex; align-items: center; gap: 10px; }
        .unidade-nome { font-weight: bold; font-size: 15px; color: #5b21b6; }
        .unidade-total { font-weight: bold; color: #7c3aed; font-size: 14px; }
        
        .convenio-section { padding: 0 16px 8px 16px; }
        .convenio-header {
          background: #f1f5f9;
          padding: 8px 14px;
          border-radius: 6px;
          margin: 8px 0 8px 16px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-left: 3px solid #8b5cf6;
        }
        .convenio-header-left { display: flex; align-items: center; gap: 10px; }
        .convenio-nome { font-weight: 600; font-size: 14px; color: #1e293b; }
        .convenio-total { font-weight: bold; color: #7c3aed; font-size: 13px; }
        
        .competencia-section { padding: 0 0 8px 32px; }
        .competencia-header {
          background: #f8fafc;
          padding: 6px 12px;
          border-radius: 4px;
          margin: 6px 0 6px 16px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-left: 2px solid #3b82f6;
        }
        .competencia-nome { font-weight: 500; font-size: 13px; color: #0f172a; }
        .competencia-total { font-weight: bold; color: #2563eb; font-size: 12px; }
        
        table { width: 100%; border-collapse: collapse; font-size: 11px; }
        th { 
          background: #f1f5f9; 
          padding: 6px 10px; 
          text-align: left; 
          font-size: 9px; 
          text-transform: uppercase; 
          color: #64748b; 
          border-bottom: 2px solid #e2e8f0;
        }
        td { padding: 5px 10px; border-bottom: 1px solid #f1f5f9; }
        tfoot td { 
          font-weight: bold;
          padding: 6px 10px;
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
          <span><strong>Total de Recursos:</strong> ${dadosRecursos.length}</span>
          <span><strong>Valor Total:</strong> ${formatarValor(totalGeral)}</span>
          <span><strong>Unidades:</strong> ${unidades.length}</span>
          <span><strong>Data Emissão:</strong> ${new Date().toLocaleString('pt-BR')}</span>
        </div>
      </div>

      ${conteudoTabelas}

      <div class="resumo">
        <h3>📊 Resumo Geral</h3>
        <div class="resumo-grid">
          <div class="resumo-card">
            <div class="label">Total de Recursos</div>
            <div class="value">${dadosRecursos.length}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Valor Total</div>
            <div class="value">${formatarValor(totalGeral)}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Média por Recurso</div>
            <div class="value">${formatarValor(dadosRecursos.length > 0 ? totalGeral / dadosRecursos.length : 0)}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Com Previsão</div>
            <div class="value">${dadosRecursos.filter(item => item.data_previsao_pagamento || item.data_pagamento).length}</div>
          </div>
        </div>
      </div>

      <div class="footer">Relatório gerado automaticamente pelo MedSync Concialiação</div>
    </body>
    </html>
  `
}

// =============================================
// TEMPLATE 4: RELATÓRIO DE NOTAS FISCAIS PENDENTES
// =============================================
export const TemplateNotasFiscaisPDF = ({ data, periodo, tenant, unidade, anexos = [] }) => {
  // Filtrar registros sem nota fiscal anexada
  const dadosNotas = data.filter(item => {
    const anexosItem = getAnexosPorConciliacao(anexos, item.id || item.conciliacao_id)
    return anexosItem.notasFiscais.length === 0 && !item.nota_fiscal
  })
  
  const totalGeral = dadosNotas.reduce((sum, item) => sum + (item.valor_cobrado || item.valor_informado_guia || 0), 0)
  const unidades = agruparHierarquico(dadosNotas, anexos)

  let conteudoTabelas = unidades.map(unidadeGroup => {
    const unidadeLogoHTML = gerarLogoHTML(unidadeGroup.logo, unidadeGroup.nome, 'hospital')
    const totalUnidade = unidadeGroup.convenios.reduce((sum, c) => sum + c.competencias.reduce((s, comp) => s + comp.total, 0), 0)
    
    return `
    <div class="unidade-section">
      <div class="unidade-header">
        <div class="unidade-header-left">
          ${unidadeLogoHTML}
          <div>
            <span class="unidade-nome">🏥 ${unidadeGroup.nome}</span>
            ${unidadeGroup.cidade ? `<span style="font-size: 11px; color: #64748b; margin-left: 8px;">${unidadeGroup.cidade}/${unidadeGroup.uf}</span>` : ''}
          </div>
        </div>
        <span class="unidade-total">Total: ${formatarValor(totalUnidade)}</span>
      </div>
      
      ${unidadeGroup.convenios.map(convenio => {
        const convenioLogoHTML = gerarLogoHTML(convenio.logo, convenio.nome, convenio.tipo)
        const totalConvenio = convenio.competencias.reduce((sum, comp) => sum + comp.total, 0)
        
        return `
        <div class="convenio-section">
          <div class="convenio-header">
            <div class="convenio-header-left">
              ${convenioLogoHTML}
              <div>
                <span class="convenio-nome">🤝 ${convenio.nome}</span>
                ${convenio.registroANS ? `<span style="font-size: 10px; color: #94a3b8; margin-left: 6px;">ANS: ${convenio.registroANS}</span>` : ''}
              </div>
            </div>
            <span class="convenio-total">${formatarValor(totalConvenio)}</span>
          </div>
          
          ${convenio.competencias.map(competencia => `
            <div class="competencia-section">
              <div class="competencia-header">
                <span class="competencia-nome">📅 ${competencia.nome}</span>
                <span class="competencia-total">${formatarValor(competencia.total)}</span>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Pré-Nota</th>
                    <th>Nota Fiscal</th>
                    <th>Protocolo</th>
                    <th class="text-right">Valor</th>
                    <th>Data Apresentação</th>
                    <th>Previsão</th>
                  </tr>
                </thead>
                <tbody>
                  ${competencia.itens.map(item => {
                    const previsao = getStatusPrevisao(item.data_previsao_pagamento || item.data_pagamento)
                    const anexosItem = getAnexosPorConciliacao(anexos, item.id || item.conciliacao_id)
                    const protocoloEncontrado = anexosItem.protocolos.length > 0 ? anexosItem.protocolos[0] : null
                    
                    return `
                      <tr>
                        <td>${item.numero_lote || item.pre_nota || 'N/A'}</td>
                        <td style="color: #dc2626; font-weight: bold;">⚠️ Pendente</td>
                        <td>${protocoloEncontrado ? protocoloEncontrado.descricao || protocoloEncontrado.nome : item.protocolo || 'N/A'}</td>
                        <td class="text-right">${formatarValor(item.valor_cobrado || item.valor_informado_guia || 0)}</td>
                        <td>${formatarData(item.data_apresentacao || item.created_at)}</td>
                        <td class="${previsao.class}">${previsao.text}</td>
                      </tr>
                    `
                  }).join('')}
                </tbody>
                <tfoot>
                  <tr>
                    <td colspan="3" class="text-right"><strong>Subtotal</strong></td>
                    <td class="text-right"><strong>${formatarValor(competencia.total)}</strong></td>
                    <td colspan="2"></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          `).join('')}
        </div>
        `
      }).join('')}
    </div>
    `
  }).join('')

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
        .unidade-header-left { display: flex; align-items: center; gap: 10px; }
        .unidade-nome { font-weight: bold; font-size: 15px; color: #1e40af; }
        .unidade-total { font-weight: bold; color: #2563eb; font-size: 14px; }
        
        .convenio-section { padding: 0 16px 8px 16px; }
        .convenio-header {
          background: #f1f5f9;
          padding: 8px 14px;
          border-radius: 6px;
          margin: 8px 0 8px 16px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-left: 3px solid #8b5cf6;
        }
        .convenio-header-left { display: flex; align-items: center; gap: 10px; }
        .convenio-nome { font-weight: 600; font-size: 14px; color: #1e293b; }
        .convenio-total { font-weight: bold; color: #7c3aed; font-size: 13px; }
        
        .competencia-section { padding: 0 0 8px 32px; }
        .competencia-header {
          background: #f8fafc;
          padding: 6px 12px;
          border-radius: 4px;
          margin: 6px 0 6px 16px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-left: 2px solid #3b82f6;
        }
        .competencia-nome { font-weight: 500; font-size: 13px; color: #0f172a; }
        .competencia-total { font-weight: bold; color: #2563eb; font-size: 12px; }
        
        table { width: 100%; border-collapse: collapse; font-size: 11px; }
        th { 
          background: #f1f5f9; 
          padding: 6px 10px; 
          text-align: left; 
          font-size: 9px; 
          text-transform: uppercase; 
          color: #64748b; 
          border-bottom: 2px solid #e2e8f0;
        }
        td { padding: 5px 10px; border-bottom: 1px solid #f1f5f9; }
        tfoot td { 
          font-weight: bold;
          padding: 6px 10px;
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
          <span><strong>Total de Registros:</strong> ${dadosNotas.length}</span>
          <span><strong>Valor Total:</strong> ${formatarValor(totalGeral)}</span>
          <span><strong>Unidades:</strong> ${unidades.length}</span>
          <span><strong>Data Emissão:</strong> ${new Date().toLocaleString('pt-BR')}</span>
        </div>
      </div>

      ${conteudoTabelas}

      <div class="resumo">
        <h3>📊 Resumo Geral</h3>
        <div class="resumo-grid">
          <div class="resumo-card">
            <div class="label">Total de Registros</div>
            <div class="value">${dadosNotas.length}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Valor Total</div>
            <div class="value">${formatarValor(totalGeral)}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Unidades</div>
            <div class="value">${unidades.length}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Média por Registro</div>
            <div class="value">${formatarValor(dadosNotas.length > 0 ? totalGeral / dadosNotas.length : 0)}</div>
          </div>
        </div>
      </div>

      <div class="footer">Relatório gerado automaticamente pelo MedSync Concialiação</div>
    </body>
    </html>
  `
}

// =============================================
// TEMPLATE 5: RELATÓRIO DE FATURAMENTO SEM PROTOCOLO
// =============================================
export const TemplateProtocolosPDF = ({ data, periodo, tenant, unidade, anexos = [] }) => {
  // Filtrar registros sem protocolo anexado
  const dadosSemProtocolo = data.filter(item => {
    const anexosItem = getAnexosPorConciliacao(anexos, item.id || item.conciliacao_id)
    return anexosItem.protocolos.length === 0 && !item.protocolo
  })
  
  const totalGeral = dadosSemProtocolo.reduce((sum, item) => sum + (item.valor_cobrado || item.valor_informado_guia || 0), 0)
  const unidades = agruparHierarquico(dadosSemProtocolo, anexos)

  let conteudoTabelas = unidades.map(unidadeGroup => {
    const unidadeLogoHTML = gerarLogoHTML(unidadeGroup.logo, unidadeGroup.nome, 'hospital')
    const totalUnidade = unidadeGroup.convenios.reduce((sum, c) => sum + c.competencias.reduce((s, comp) => s + comp.total, 0), 0)
    
    return `
    <div class="unidade-section">
      <div class="unidade-header">
        <div class="unidade-header-left">
          ${unidadeLogoHTML}
          <div>
            <span class="unidade-nome">🏥 ${unidadeGroup.nome}</span>
            ${unidadeGroup.cidade ? `<span style="font-size: 11px; color: #64748b; margin-left: 8px;">${unidadeGroup.cidade}/${unidadeGroup.uf}</span>` : ''}
          </div>
        </div>
        <span class="unidade-total">Total: ${formatarValor(totalUnidade)}</span>
      </div>
      
      ${unidadeGroup.convenios.map(convenio => {
        const convenioLogoHTML = gerarLogoHTML(convenio.logo, convenio.nome, convenio.tipo)
        const totalConvenio = convenio.competencias.reduce((sum, comp) => sum + comp.total, 0)
        
        return `
        <div class="convenio-section">
          <div class="convenio-header">
            <div class="convenio-header-left">
              ${convenioLogoHTML}
              <div>
                <span class="convenio-nome">🤝 ${convenio.nome}</span>
                ${convenio.registroANS ? `<span style="font-size: 10px; color: #94a3b8; margin-left: 6px;">ANS: ${convenio.registroANS}</span>` : ''}
              </div>
            </div>
            <span class="convenio-total">${formatarValor(totalConvenio)}</span>
          </div>
          
          ${convenio.competencias.map(competencia => `
            <div class="competencia-section">
              <div class="competencia-header">
                <span class="competencia-nome">📅 ${competencia.nome}</span>
                <span class="competencia-total">${formatarValor(competencia.total)}</span>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Pré-Nota</th>
                    <th>Protocolo</th>
                    <th>Tipo</th>
                    <th class="text-right">Valor</th>
                    <th>Data Apres.</th>
                    <th>Previsão</th>
                  </tr>
                </thead>
                <tbody>
                  ${competencia.itens.map(item => {
                    const previsao = getStatusPrevisao(item.data_previsao_pagamento || item.data_pagamento)
                    
                    return `
                      <tr>
                        <td>${item.numero_lote || item.pre_nota || 'N/A'}</td>
                        <td style="color: #dc2626; font-weight: bold;">⚠️ Pendente</td>
                        <td>${item.tipo_atendimento || item.carater_atendimento || 'N/A'}</td>
                        <td class="text-right">${formatarValor(item.valor_cobrado || item.valor_informado_guia || 0)}</td>
                        <td>${formatarData(item.data_apresentacao || item.created_at)}</td>
                        <td class="${previsao.class}">${previsao.text}</td>
                      </tr>
                    `
                  }).join('')}
                </tbody>
                <tfoot>
                  <tr>
                    <td colspan="3" class="text-right"><strong>Subtotal</strong></td>
                    <td class="text-right"><strong>${formatarValor(competencia.total)}</strong></td>
                    <td colspan="2"></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          `).join('')}
        </div>
        `
      }).join('')}
    </div>
    `
  }).join('')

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
        .unidade-header-left { display: flex; align-items: center; gap: 10px; }
        .unidade-nome { font-weight: bold; font-size: 15px; color: #1e293b; }
        .unidade-total { font-weight: bold; color: #475569; font-size: 14px; }
        
        .convenio-section { padding: 0 16px 8px 16px; }
        .convenio-header {
          background: #f1f5f9;
          padding: 8px 14px;
          border-radius: 6px;
          margin: 8px 0 8px 16px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-left: 3px solid #8b5cf6;
        }
        .convenio-header-left { display: flex; align-items: center; gap: 10px; }
        .convenio-nome { font-weight: 600; font-size: 14px; color: #1e293b; }
        .convenio-total { font-weight: bold; color: #7c3aed; font-size: 13px; }
        
        .competencia-section { padding: 0 0 8px 32px; }
        .competencia-header {
          background: #f8fafc;
          padding: 6px 12px;
          border-radius: 4px;
          margin: 6px 0 6px 16px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-left: 2px solid #3b82f6;
        }
        .competencia-nome { font-weight: 500; font-size: 13px; color: #0f172a; }
        .competencia-total { font-weight: bold; color: #2563eb; font-size: 12px; }
        
        table { width: 100%; border-collapse: collapse; font-size: 11px; }
        th { 
          background: #f1f5f9; 
          padding: 6px 10px; 
          text-align: left; 
          font-size: 9px; 
          text-transform: uppercase; 
          color: #64748b; 
          border-bottom: 2px solid #e2e8f0;
        }
        td { padding: 5px 10px; border-bottom: 1px solid #f1f5f9; }
        tfoot td { 
          font-weight: bold;
          padding: 6px 10px;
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
          <span><strong>Total de Registros:</strong> ${dadosSemProtocolo.length}</span>
          <span><strong>Valor Total:</strong> ${formatarValor(totalGeral)}</span>
          <span><strong>Unidades:</strong> ${unidades.length}</span>
          <span><strong>Data Emissão:</strong> ${new Date().toLocaleString('pt-BR')}</span>
        </div>
      </div>

      ${conteudoTabelas}

      <div class="resumo">
        <h3>📊 Resumo Geral</h3>
        <div class="resumo-grid">
          <div class="resumo-card">
            <div class="label">Total de Registros</div>
            <div class="value">${dadosSemProtocolo.length}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Valor Total</div>
            <div class="value">${formatarValor(totalGeral)}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Unidades</div>
            <div class="value">${unidades.length}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Média por Registro</div>
            <div class="value">${formatarValor(dadosSemProtocolo.length > 0 ? totalGeral / dadosSemProtocolo.length : 0)}</div>
          </div>
        </div>
      </div>

      <div class="footer">Relatório gerado automaticamente pelo MedSync Concialiação</div>
    </body>
    </html>
  `
}
