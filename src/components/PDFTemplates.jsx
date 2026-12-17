// =============================================
// ARQUIVO: components/PDFTemplates.jsx (CORRIGIDO - NOTAS FISCAIS)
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

const normalizarNumero = (valor) => {
  if (valor === null || valor === undefined || valor === '') return 0
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : 0
  if (typeof valor === 'string') {
    const limpo = valor.trim().replace(/R\$\s?/g, '').replace(/\./g, '').replace(',', '.')
    const numero = Number(limpo)
    return Number.isFinite(numero) ? numero : 0
  }
  const numero = Number(valor)
  return Number.isFinite(numero) ? numero : 0
}

const formatarValor = (valor) => {
  const numero = normalizarNumero(valor)
  return `R$ ${numero.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
}

const getValorGlosa = (item) => normalizarNumero(item.valor_glosa_guia ?? item.valor_glosa ?? item.valor ?? 0)
const getValorCobrado = (item) => normalizarNumero(item.valor_cobrado ?? item.conciliacoes?.valor_cobrado ?? item.valor_informado_guia ?? 0)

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

const getCompetencia = (item) => {
  const data = item.data_competencia || item.conciliacoes?.data_competencia || item.created_at || item.data_apresentacao || item.data_inicio_fat
  if (!data) return 'Sem Competência'
  const date = new Date(data)
  const _mes = String(date.getMonth() + 1).padStart(2, '0')
  const ano = date.getFullYear()
  const meses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 
                 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
  return `${meses[date.getMonth()]}/${ano}`
}

// =============================================
// FUNÇÃO: Gerar HTML da Logo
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
// FUNÇÃO: Buscar nota fiscal de múltiplas fontes
// =============================================
const getNotaFiscal = (item, anexos = []) => {
  // Priorizar a lista completa; manter compatibilidade com registros antigos.
  const metadata = item.metadata || item.conciliacoes?.metadata || {}
  const notasSalvas = Array.isArray(metadata.notas_fiscais) && metadata.notas_fiscais.length
    ? metadata.notas_fiscais
    : [metadata.nota_fiscal].filter(Boolean)
  let notaFiscal = notasSalvas.length
    ? {
        ...((typeof notasSalvas[0] === 'object' && notasSalvas[0]) || {}),
        numero: [...new Set(notasSalvas.map((nota) => typeof nota === 'string' ? nota : (nota?.numero || nota?.nf || nota?.nota_fiscal_numero)).filter(Boolean).map(String))].join(', '),
        notas: notasSalvas
      }
    : null
  
  // 2. Se não encontrou no metadata, buscar dos anexos
  if (!notaFiscal && anexos && anexos.length > 0) {
    const anexosNF = anexos.filter(a => 
      a.conciliacao_id === (item.id || item.conciliacao_id) && 
      (a.categoria === 'nota_fiscal' || a.categoria === 'notas_fiscais')
    )
    
    if (anexosNF.length > 0) {
      const nf = anexosNF[0]
      // Extrair número da NF da descrição ou nome
      let numeroNF = null
      if (nf.descricao) {
        const match = nf.descricao.match(/(?:Nota Fiscal|NF)[:\s]*(\d+)/i)
        if (match) numeroNF = match[1]
      }
      if (!numeroNF && nf.nome) {
        const match = nf.nome.match(/\b(\d+)\b/)
        if (match) numeroNF = match[1]
      }
      
      notaFiscal = {
        numero: numeroNF || 'N/A',
        url: nf.url,
        descricao: nf.descricao,
        nome: nf.nome
      }
    }
  }
  
  // 3. Se ainda não encontrou, verificar se o item tem nota_fiscal diretamente
  if (!notaFiscal && item.nota_fiscal) {
    notaFiscal = { numero: item.nota_fiscal }
  }
  
  return notaFiscal
}

// =============================================
// FUNÇÃO: Buscar protocolo de múltiplas fontes
// =============================================
const getProtocolo = (item, anexos = []) => {
  // 1. Tentar buscar dos anexos
  if (anexos && anexos.length > 0) {
    const anexosProtocolo = anexos.filter(a => 
      a.conciliacao_id === (item.id || item.conciliacao_id) && 
      (a.categoria === 'protocolo' || a.categoria === 'protocolos')
    )
    
    if (anexosProtocolo.length > 0) {
      const p = anexosProtocolo[0]
      let numeroProtocolo = null
      if (p.descricao) {
        const match = p.descricao.match(/(?:Protocolo)[:\s]*(\d+)/i)
        if (match) numeroProtocolo = match[1]
      }
      if (!numeroProtocolo && p.nome) {
        const match = p.nome.match(/\b(\d+)\b/)
        if (match) numeroProtocolo = match[1]
      }
      return numeroProtocolo || 'N/A'
    }
  }
  
  // 2. Buscar do item diretamente
  return item.protocolo || item.numero_protocolo || item.conciliacoes?.protocolo || 'N/A'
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
    
    const convenioNome = item.convenios?.nome || 'Sem Convênio'
    const convenioId = item.convenios?.id || 'sem_convenio'
    const convenioLogo = item.convenios?.logo_url || null
    const convenioTipo = item.convenios?.tipo || 'convenio'
    const convenioRegistroANS = item.convenios?.registro_ans || ''
    
    const competencia = getCompetencia(item)
    
    // Buscar nota fiscal e protocolo
    const notaFiscal = getNotaFiscal(item, anexos)
    const protocolo = getProtocolo(item, anexos)
    
    const notaFiscalDisplay = notaFiscal?.numero || 'N/A'
    const protocoloDisplay = protocolo || 'N/A'
    
    if (!resultado[unidadeId]) {
      resultado[unidadeId] = {
        id: unidadeId,
        nome: unidadeNome,
        logo: unidadeLogo,
        cidade: unidadeCidade,
        uf: unidadeUF,
        convenios: {}
      }
    }
    if (!resultado[unidadeId].convenios[convenioId]) {
      resultado[unidadeId].convenios[convenioId] = {
        id: convenioId,
        nome: convenioNome,
        logo: convenioLogo,
        tipo: convenioTipo,
        registroANS: convenioRegistroANS,
        competencias: {}
      }
    }
    if (!resultado[unidadeId].convenios[convenioId].competencias[competencia]) {
      resultado[unidadeId].convenios[convenioId].competencias[competencia] = {
        nome: competencia,
        itens: [],
        total: 0,
        totalGlosa: 0
      }
    }
    
    resultado[unidadeId].convenios[convenioId].competencias[competencia].itens.push({
      id: item.id,
      conciliacao_id: item.conciliacao_id || item.id,
      numero_lote: item.numero_lote || item.conciliacoes?.numero_lote || item.pre_nota || 'N/A',
      numero_guia: item.numero_guia_prestador || item.numero_guia || 'N/A',
      protocolo: protocoloDisplay,
      nota_fiscal: notaFiscalDisplay,
      nota_fiscal_url: notaFiscal?.url || null,
      tipo_atendimento: item.tipo_atendimento || item.carater_atendimento || 'N/A',
      valor_glosa: getValorGlosa(item),
      valor_cobrado: getValorCobrado(item),
      valor_solicitado: item.valor_solicitado || item.valor_recurso || 0,
      data_identificacao: item.data_identificacao || item.created_at || item.data_inicio_fat,
      data_pagamento: item.data_pagamento || item.conciliacoes?.data_pagamento || item.data_previsao_pagamento,
      data_apresentacao: item.data_apresentacao || item.created_at,
      status: item.status,
      item_original: item,
      tem_nf: notaFiscal && notaFiscal.numero && notaFiscal.numero !== 'N/A',
      tem_protocolo: protocolo && protocolo !== 'N/A'
    })
    resultado[unidadeId].convenios[convenioId].competencias[competencia].total += getValorCobrado(item)
    resultado[unidadeId].convenios[convenioId].competencias[competencia].totalGlosa += getValorGlosa(item)
  })
  
  const unidadesArray = Object.values(resultado).sort((a, b) => a.nome.localeCompare(b.nome))
  
  unidadesArray.forEach(unidade => {
    const conveniosArray = Object.values(unidade.convenios).sort((a, b) => a.nome.localeCompare(b.nome))
    unidade.convenios = conveniosArray
    
    unidade.convenios.forEach(convenio => {
      const competenciasArray = Object.values(convenio.competencias)
      competenciasArray.sort((a, b) => {
        const aDate = a.itens[0]?.data_identificacao || a.itens[0]?.item_original?.created_at
        const bDate = b.itens[0]?.data_identificacao || b.itens[0]?.item_original?.created_at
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
  const dadosComGlosa = data.filter(item => ['pendente', 'em_recurso'].includes(String(item.status || '').toLowerCase()) && getValorGlosa(item) > 0)
  const totalGeral = dadosComGlosa.reduce((sum, item) => sum + getValorGlosa(item), 0)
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
                <span style="font-size: 10px; color: #94a3b8; margin-left: 8px;">${competencia.itens.length} lote(s)</span>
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
                  ${competencia.itens.map(item => `
                    <tr>
                      <td><strong>${item.numero_lote}</strong></td>
                      <td>${item.protocolo}</td>
                      <td>${item.nota_fiscal}</td>
                      <td>${item.tipo_atendimento}</td>
                      <td class="text-right">${formatarValor(item.valor_glosa)}</td>
                      <td>${formatarData(item.data_identificacao)}</td>
                    </tr>
                  `).join('')}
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

      <div class="footer">Relatório gerado automaticamente pelo Sys Conciliação Hospitalar</div>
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
                <span style="font-size: 10px; color: #94a3b8; margin-left: 8px;">${competencia.itens.length} lote(s)</span>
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
                    const previsao = getStatusPrevisao(item.data_pagamento)
                    return `
                      <tr>
                        <td><strong>${item.numero_lote}</strong></td>
                        <td>${item.protocolo}</td>
                        <td>${item.nota_fiscal}</td>
                        <td class="text-right">${formatarValor(item.valor_cobrado)}</td>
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

      <div class="footer">Relatório gerado automaticamente pelo Sys Conciliação Hospitalar</div>
    </body>
    </html>
  `
}

// =============================================
// TEMPLATE 3: RELATÓRIO DE RECURSOS EM ABERTO
// =============================================
export const TemplateRecursosPDF = ({ data, periodo, tenant, unidade, anexos = [] }) => {
  const dadosRecursos = data.filter(item => item.status === 'aberto' || item.status === 'em_analise' || item.status === 'em_recurso' || item.status === 'protocolado')
  const totalGeral = dadosRecursos.reduce((sum, item) => sum + normalizarNumero(item.valor_solicitado ?? item.valor_recurso), 0)
  const grupos = new Map()
  const camposFinanceiros = ['valor_cobrado','valor_glosa_original','valor_glosa_aceito','valor_recurso','valor_recurso_deferido','valor_recurso_indeferido']
  const financeiro = item => camposFinanceiros.map(k=>item.conciliacoes?.[k] ?? null)
  const moeda = v => v == null ? '—' : formatarValor(normalizarNumero(v))
  const somarCampo = (items,k) => items.some(i=>financeiro(i)[k]==null) ? null : items.reduce((s,i)=>s+normalizarNumero(financeiro(i)[k]),0)
  const esc = v => String(v ?? '').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))
  for (const item of dadosRecursos) {
    const key = JSON.stringify([item.unidades?.id || item.unidade_id, item.conciliacoes?.convenio_id || item.convenio_id, item.conciliacao_id || item.id])
    if (!grupos.has(key)) grupos.set(key,[])
    grupos.get(key).push(item)
  }
  const lotes = [...grupos.values()].map(rs=>{
    const item=rs[0]
    const unicos=fn=>[...new Set(rs.map(fn).filter(Boolean))].sort()
    const previsoes=unicos(r=>r.data_previsao_pagamento)
    return {...item, data_competencia:item.conciliacoes?.data_competencia || item.data_competencia, valor_solicitado:rs.reduce((sum,r)=>sum+normalizarNumero(r.valor_solicitado ?? r.valor_recurso),0), quantidade_itens:rs.length, protocolos:unicos(r=>String(r.numero_protocolo || '').trim()), apresentacoes:unicos(r=>r.data_apresentacao), previsoes, sem_previsao:rs.some(r=>!r.data_previsao_pagamento), sem_protocolo:rs.some(r=>!String(r.numero_protocolo || '').trim())}
  })
  const unidades = agruparHierarquico(lotes.map(item => ({
    ...item,
    unidades: item.unidades || item.conciliacoes?.unidades,
    convenios: item.convenios || item.conciliacoes?.convenios,
    valor_cobrado: normalizarNumero(item.valor_solicitado ?? item.valor_recurso),
    valor_solicitado: normalizarNumero(item.valor_solicitado ?? item.valor_recurso)
  })), [])
  for (const unidade of unidades) for (const convenio of unidade.convenios) for (const competencia of convenio.competencias) {
    competencia.total = competencia.itens.reduce((sum, item) => sum + item.valor_solicitado, 0)
  }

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
                <span style="font-size: 10px; color: #94a3b8; margin-left: 8px;">${competencia.itens.length} lote(s)</span>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Lote / Pré-Nota</th>
                    <th>Protocolo faturamento</th><th>Protocolos de recurso</th><th>Itens</th>
                    ${["Faturamento","Glosa inicial","Aceito","Recurso","Deferido","Indeferido"].map(n=>`<th class="text-right">${n}</th>`).join("")}<th class="text-right">Em aberto</th>
                    <th>Data Apresentação</th>
                    <th>Previsão Pagamento</th>
                  </tr>
                </thead>
                <tbody>
                  ${competencia.itens.map(item => {
                    const original = item.item_original
                    const previsoes = original.previsoes.map(d=>{const p=getStatusPrevisao(d);return `<span class="${p.class}">${esc(formatarData(d))+' · '+esc(p.text)}</span>`}).join('<br>')
                    return `
                      <tr>
                        <td><strong>${esc(item.numero_lote)}</strong></td>
                        <td class="protocolo-faturamento">${esc(original.conciliacoes?.protocolo || 'Não informado')}</td>
                         <td>${original.protocolos.map(esc).join('<br>') || 'Não informado'}${original.sem_protocolo && original.protocolos.length ? '<br>Parcial' : ''}</td><td>${original.quantidade_itens}</td>
                        ${financeiro(original).map(v=>`<td class="text-right">${moeda(v)}</td>`).join("")}<td class="text-right">${formatarValor(item.valor_solicitado)}</td>
                        <td>${original.apresentacoes.map(d=>esc(formatarData(d))).join('<br>') || '—'}</td>
                        <td>${previsoes || 'Sem previsão'}${original.sem_previsao && previsoes ? '<br>Parcial sem previsão' : ''}</td>
                      </tr>
                    `
                  }).join('')}
                </tbody>
                <tfoot>
                  <tr>
                    <td colspan="4" class="text-right"><strong>Subtotal</strong></td>
                    ${camposFinanceiros.map((_,k)=>`<td class="text-right">${moeda(somarCampo(competencia.itens.map(i=>i.item_original),k))}</td>`).join("")}<td class="text-right"><strong>${formatarValor(competencia.total)}</strong></td>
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
        
        @page { size: A4 landscape; margin: 8mm; }
        @media print { body { background: white; padding: 0; } table { font-size: 8px; } th, td { padding: 3px; } th { font-size: 8px; } .convenio-section, .competencia-section { padding-left: 0; padding-right: 0; } .protocolo-faturamento { white-space: nowrap; } tr { break-inside: avoid; } tfoot { display: table-row-group; } .header { background: #7c3aed; } }
      </style>
    </head>
    <body onload="window.print(); setTimeout(() => window.close(), 1000);">
      <div class="header">
        <h1>⚖️ Relatório de Recursos em Aberto</h1>
        <div class="subtitle">${tenant?.nome || 'Grupo Hospitalar'} • ${unidade?.nome || 'Todas as Unidades'}</div>
        <div class="subtitle">Filtro da dashboard: ${periodo.inicio} a ${periodo.fim} • Carteira em aberto</div>
        <div class="info">
          <span><strong>Total de Lotes:</strong> ${lotes.length}</span>
          <span><strong>Valor Total:</strong> ${formatarValor(totalGeral)}</span>
          <span><strong>Unidades:</strong> ${unidades.length}</span>
          <span><strong>Data Emissão:</strong> ${new Date().toLocaleString('pt-BR')}</span>
        </div>
      </div>

      ${conteudoTabelas}

      <div class="resumo">
        <h3>📊 Resumo Geral</h3>
        <div class="resumo-grid">${camposFinanceiros.map((_,k)=>`<div class="resumo-card"><div class="label">${["Faturamento","Glosa inicial","Aceito","Recurso","Deferido","Indeferido"][k]}</div><div class="value">${moeda(somarCampo(lotes,k))}</div></div>`).join("")}
          <div class="resumo-card">
            <div class="label">Total de Lotes</div>
            <div class="value">${lotes.length}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Valor Total</div>
            <div class="value">${formatarValor(totalGeral)}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Média por Lote</div>
            <div class="value">${formatarValor(lotes.length > 0 ? totalGeral / lotes.length : 0)}</div>
          </div>
          <div class="resumo-card">
            <div class="label">Lotes com previsão</div>
            <div class="value">${lotes.filter(item => item.previsoes.length > 0).length}</div>
          </div>
        </div>
      </div>

      <div class="footer">Relatório gerado automaticamente pelo Sys Conciliação Hospitalar</div>
    </body>
    </html>
  `
}

// =============================================
// TEMPLATE 4: RELATÓRIO DE NOTAS FISCAIS PENDENTES
// =============================================
export const TemplateNotasFiscaisPDF = ({ data, periodo, tenant, unidade, anexos = [] }) => {
  // Filtrar registros sem nota fiscal (verificando metadata e anexos)
  const dadosNotas = data.filter(item => {
    const notaFiscal = getNotaFiscal(item, anexos)
    return !notaFiscal || !notaFiscal.numero || notaFiscal.numero === 'N/A'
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
                <span style="font-size: 10px; color: #94a3b8; margin-left: 8px;">${competencia.itens.length} lote(s)</span>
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
                    const previsao = getStatusPrevisao(item.data_pagamento)
                    return `
                      <tr>
                        <td><strong>${item.numero_lote}</strong></td>
                        <td style="color: #dc2626; font-weight: bold;">⚠️ Pendente</td>
                        <td>${item.protocolo}</td>
                        <td class="text-right">${formatarValor(item.valor_cobrado)}</td>
                        <td>${formatarData(item.data_apresentacao)}</td>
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

      <div class="footer">Relatório gerado automaticamente pelo Sys Conciliação Hospitalar</div>
    </body>
    </html>
  `
}

// =============================================
// TEMPLATE 5: RELATÓRIO DE FATURAMENTO SEM PROTOCOLO
// =============================================
export const TemplateProtocolosPDF = ({ data, periodo, tenant, unidade, anexos = [] }) => {
  // Filtrar registros sem protocolo
  const dadosSemProtocolo = data.filter(item => {
    const protocolo = getProtocolo(item, anexos)
    return !protocolo || protocolo === 'N/A'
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
                <span style="font-size: 10px; color: #94a3b8; margin-left: 8px;">${competencia.itens.length} lote(s)</span>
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
                    const previsao = getStatusPrevisao(item.data_pagamento)
                    return `
                      <tr>
                        <td><strong>${item.numero_lote}</strong></td>
                        <td style="color: #dc2626; font-weight: bold;">⚠️ Pendente</td>
                        <td>${item.tipo_atendimento}</td>
                        <td class="text-right">${formatarValor(item.valor_cobrado)}</td>
                        <td>${formatarData(item.data_apresentacao)}</td>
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

      <div class="footer">Relatório gerado automaticamente pelo Sys Conciliação Hospitalar</div>
    </body>
    </html>
  `
}
