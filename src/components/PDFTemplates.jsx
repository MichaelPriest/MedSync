// =============================================
// ARQUIVO: components/PDFTemplates.jsx (COMPLETO COM TODOS OS DADOS)
// =============================================
import React from 'react'

// =============================================
// MAPEAMENTO DE CÓDIGOS DE GLOSA ANS (TABELA 38)
// =============================================
const CODIGOS_GLOSA_ANS = {
  '1001': 'Número da carteira inválido.',
  '1002': 'Número do cartão nacional de saúde inválido.',
  '1003': 'A admissão do beneficiário no prestador ocorreu antes da inclusão do beneficiário na operadora.',
  '1004': 'Solicitação anterior à inclusão do beneficiário.',
  '1005': 'Atendimento anterior à inclusão do beneficiário.',
  '1006': 'Atendimento após o desligamento do beneficiário.',
  '1007': 'Atendimento dentro da carência do beneficiário.',
  '1008': 'Assinatura divergente.',
  '1009': 'Beneficiário com pagamento em aberto.',
  '1010': 'Assinatura do titular / responsável inexistente.',
  '1011': 'Identificação do beneficiário não consistente.',
  '1012': 'Serviço profissional hospitalar não é coberto pelo plano do beneficiário.',
  '1013': 'Cadastro do beneficiário com problemas.',
  '1014': 'Beneficiário com data de exclusão.',
  '1015': 'Idade do beneficiário acima idade limite.',
  '1016': 'Beneficiário com atendimento suspenso.',
  '1017': 'Data validade da carteira vencida.',
  '1018': 'Empresa do beneficiário suspensa / excluída.',
  '1019': 'Família do beneficiário com atendimento suspenso.',
  '1020': 'Via de cartão do beneficiário cancelada.',
  '1021': 'Via de cartão do beneficiário não liberada.',
  '1022': 'Via de cartão do beneficiário não compatível.',
  '1023': 'Nome do titular inválido.',
  '1024': 'Plano não existente.',
  '1025': 'Beneficiário não possui cobertura para assistência odontológica.',
  '1414': 'DATA DE VALIDADE DA SENHA EXPIRADA',
  '1705': 'Valor apresentado a maior.',
  '1814': 'COBRANÇA DE PROCEDIMENTO COM DATA DE AUTORIZAÇÃO POSTERIOR À DO ATENDIMENTO',
  '2513': 'COBRANÇA DE TRATAMENTO SERIADO SEM JUSTIFICATIVA CLÍNICA/TÉCNICA',
  '2902': 'Glosa mantida.',
  '3202': 'Procedimento não autorizado / cobrança indevida',
  '3292': 'Glosa na guia - motivo não especificado',
  '3306': 'Glosa por ausência de autorização prévia',
}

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
// FUNÇÃO: Formatar Data e Hora
// =============================================
const formatarDataHora = (data) => {
  if (!data) return 'N/A'
  const date = new Date(data)
  return date.toLocaleString('pt-BR')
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
        width: 50px; 
        height: 50px; 
        background: linear-gradient(135deg, #e0e7ff, #c7d2fe);
        border-radius: 12px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 24px;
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
        width: 50px; 
        height: 50px; 
        object-fit: cover; 
        border-radius: 12px;
        border: 2px solid #e2e8f0;
        flex-shrink: 0;
      "
      onerror="this.style.display='none'"
    />
  `
}

// =============================================
// FUNÇÃO: Buscar descrição da glosa ANS
// =============================================
const buscarDescricaoGlosa = (codigo) => {
  if (!codigo) return ''
  return CODIGOS_GLOSA_ANS[codigo] || `Código ${codigo}`
}

// =============================================
// FUNÇÃO: Agrupar dados hierarquicamente com todos os detalhes
// =============================================
const agruparDados = (data, indiceValor, indiceData) => {
  const dadosAgrupados = {}
  const totaisPorCompetencia = {}
  const totaisPorUnidade = {}
  const totaisPorConvenio = {}
  let totalGeral = 0
  let totalRegistros = 0
  let totalAtendimentos = 0
  let totalProcedimentos = 0
  let totalGlosas = 0
  let totalRecursos = 0

  data.forEach(item => {
    // Extrair dados da unidade
    const unidade = item.unidades?.nome || 'Sem Unidade'
    const unidadeLogo = item.unidades?.logo_url || null
    const unidadeId = item.unidades?.id || 'sem_unidade'
    const unidadeCidade = item.unidades?.cidade || ''
    const unidadeUF = item.unidades?.uf || ''
    const unidadeCNPJ = item.unidades?.cnpj || ''
    const unidadeTelefone = item.unidades?.telefone || ''
    const unidadeEmail = item.unidades?.email || ''
    
    // Extrair dados do convênio
    const convenio = item.convenios?.nome || 'Sem Convênio'
    const convenioLogo = item.convenios?.logo_url || null
    const convenioId = item.convenios?.id || 'sem_convenio'
    const convenioTipo = item.convenios?.tipo || 'convenio'
    const convenioCNPJ = item.convenios?.cnpj || ''
    const convenioCodigoANS = item.convenios?.codigo_ans || ''
    const convenioRegistroANS = item.convenios?.registro_ans || ''
    
    // Obter valor
    let valor = 0
    if (indiceValor === 'valor_cobrado') valor = item.valor_cobrado || 0
    else if (indiceValor === 'valor') valor = item.valor || 0
    else if (indiceValor === 'valor_solicitado') valor = item.valor_solicitado || 0
    else if (indiceValor === 'valor_glosa') valor = item.valor_glosa_guia || item.valor || 0
    else valor = item.valor_cobrado || item.valor || 0

    // Obter quantidade de atendimentos
    const atendimentos = item.quantidade_atendimentos || item.qtd_atendimentos || item.atendimentos || 0
    
    // Obter procedimentos
    const procedimentos = item.procedimentos || item.itens || []
    const qtdProcedimentos = procedimentos.length || 0

    // Dados da glosa
    const codigoGlosa = item.codigo_glosa || ''
    const descricaoGlosa = item.descricao_glosa || item.descricao || buscarDescricaoGlosa(codigoGlosa)
    const motivoGlosa = item.motivo_glosa || item.motivo || ''

    // Dados do recurso
    const possuiRecurso = item.possui_recurso || false
    const valorRecurso = item.valor_recurso || 0
    const statusRecurso = item.status_recurso || ''

    // Dados adicionais do lote
    const numeroLote = item.numero_lote || 'N/A'
    const numeroGuia = item.numero_guia || item.numero_guia_prestador || 'N/A'
    const numeroGuiaOperadora = item.numero_guia_operadora || ''
    const senha = item.senha || ''
    const numeroCarteira = item.numero_carteira || ''
    const dataCompetencia = item.data_competencia || item.created_at
    const dataProcessamento = item.data_processamento || ''
    const dataPagamento = item.data_pagamento || ''
    const status = item.status || 'pendente'
    const observacoes = item.observacoes || ''
    const protocolo = item.protocolo || ''
    const notaFiscal = item.nota_fiscal || ''
    const tipoAtendimento = item.tipo_atendimento || item.carater_atendimento || ''
    const nomeBeneficiario = item.nome_beneficiario || ''

    // Obter data de competência
    let competencia = 'Desconhecido'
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
    if (!dadosAgrupados[competencia][unidadeId]) {
      dadosAgrupados[competencia][unidadeId] = {
        id: unidadeId,
        nome: unidade,
        logo: unidadeLogo,
        cidade: unidadeCidade,
        uf: unidadeUF,
        cnpj: unidadeCNPJ,
        telefone: unidadeTelefone,
        email: unidadeEmail,
        convenios: {}
      }
    }
    if (!dadosAgrupados[competencia][unidadeId].convenios[convenioId]) {
      dadosAgrupados[competencia][unidadeId].convenios[convenioId] = {
        id: convenioId,
        nome: convenio,
        logo: convenioLogo,
        tipo: convenioTipo,
        cnpj: convenioCNPJ,
        codigoANS: convenioCodigoANS,
        registroANS: convenioRegistroANS,
        totalRegistros: 0,
        totalValor: 0,
        totalAtendimentos: 0,
        totalProcedimentos: 0,
        totalGlosas: 0,
        totalRecursos: 0,
        itens: []
      }
    }

    // Adicionar item com todos os dados
    const itemCompleto = {
      ...item,
      unidade_detalhes: {
        nome: unidade,
        logo: unidadeLogo,
        cidade: unidadeCidade,
        uf: unidadeUF,
        cnpj: unidadeCNPJ,
        telefone: unidadeTelefone,
        email: unidadeEmail
      },
      convenio_detalhes: {
        nome: convenio,
        logo: convenioLogo,
        tipo: convenioTipo,
        cnpj: convenioCNPJ,
        codigoANS: convenioCodigoANS,
        registroANS: convenioRegistroANS
      },
      numero_lote: numeroLote,
      numero_guia: numeroGuia,
      numero_guia_operadora: numeroGuiaOperadora,
      senha: senha,
      numero_carteira: numeroCarteira,
      data_competencia: dataCompetencia,
      data_processamento: dataProcessamento,
      data_pagamento: dataPagamento,
      status: status,
      observacoes: observacoes,
      protocolo: protocolo,
      nota_fiscal: notaFiscal,
      tipo_atendimento: tipoAtendimento,
      nome_beneficiario: nomeBeneficiario,
      qtd_procedimentos: qtdProcedimentos,
      procedimentos: procedimentos,
      codigo_glosa: codigoGlosa,
      descricao_glosa: descricaoGlosa,
      motivo_glosa: motivoGlosa,
      possui_recurso: possuiRecurso,
      valor_recurso: valorRecurso,
      status_recurso: statusRecurso,
      valor_glosa: item.valor_glosa_guia || item.valor || 0
    }

    dadosAgrupados[competencia][unidadeId].convenios[convenioId].itens.push(itemCompleto)
    dadosAgrupados[competencia][unidadeId].convenios[convenioId].totalRegistros += 1
    dadosAgrupados[competencia][unidadeId].convenios[convenioId].totalValor += valor
    dadosAgrupados[competencia][unidadeId].convenios[convenioId].totalAtendimentos += atendimentos
    dadosAgrupados[competencia][unidadeId].convenios[convenioId].totalProcedimentos += qtdProcedimentos
    dadosAgrupados[competencia][unidadeId].convenios[convenioId].totalGlosas += item.valor_glosa_guia || item.valor || 0
    dadosAgrupados[competencia][unidadeId].convenios[convenioId].totalRecursos += valorRecurso || 0

    // Totais por competência
    if (!totaisPorCompetencia[competencia]) {
      totaisPorCompetencia[competencia] = { 
        valor: 0, 
        registros: 0, 
        atendimentos: 0,
        procedimentos: 0,
        glosas: 0,
        recursos: 0
      }
    }
    totaisPorCompetencia[competencia].valor += valor
    totaisPorCompetencia[competencia].registros += 1
    totaisPorCompetencia[competencia].atendimentos += atendimentos
    totaisPorCompetencia[competencia].procedimentos += qtdProcedimentos
    totaisPorCompetencia[competencia].glosas += item.valor_glosa_guia || item.valor || 0
    totaisPorCompetencia[competencia].recursos += valorRecurso || 0

    // Totais por unidade
    if (!totaisPorUnidade[unidadeId]) {
      totaisPorUnidade[unidadeId] = { 
        id: unidadeId,
        nome: unidade, 
        logo: unidadeLogo,
        cidade: unidadeCidade,
        uf: unidadeUF,
        valor: 0, 
        registros: 0, 
        atendimentos: 0,
        procedimentos: 0,
        glosas: 0,
        recursos: 0
      }
    }
    totaisPorUnidade[unidadeId].valor += valor
    totaisPorUnidade[unidadeId].registros += 1
    totaisPorUnidade[unidadeId].atendimentos += atendimentos
    totaisPorUnidade[unidadeId].procedimentos += qtdProcedimentos
    totaisPorUnidade[unidadeId].glosas += item.valor_glosa_guia || item.valor || 0
    totaisPorUnidade[unidadeId].recursos += valorRecurso || 0

    // Totais por convênio
    if (!totaisPorConvenio[convenioId]) {
      totaisPorConvenio[convenioId] = { 
        id: convenioId,
        nome: convenio, 
        logo: convenioLogo,
        tipo: convenioTipo,
        codigoANS: convenioCodigoANS,
        registroANS: convenioRegistroANS,
        valor: 0, 
        registros: 0, 
        atendimentos: 0,
        procedimentos: 0,
        glosas: 0,
        recursos: 0
      }
    }
    totaisPorConvenio[convenioId].valor += valor
    totaisPorConvenio[convenioId].registros += 1
    totaisPorConvenio[convenioId].atendimentos += atendimentos
    totaisPorConvenio[convenioId].procedimentos += qtdProcedimentos
    totaisPorConvenio[convenioId].glosas += item.valor_glosa_guia || item.valor || 0
    totaisPorConvenio[convenioId].recursos += valorRecurso || 0

    totalGeral += valor
    totalRegistros += 1
    totalAtendimentos += atendimentos
    totalProcedimentos += qtdProcedimentos
    totalGlosas += item.valor_glosa_guia || item.valor || 0
    totalRecursos += valorRecurso || 0
  })

  return {
    dadosAgrupados,
    totaisPorCompetencia,
    totaisPorUnidade,
    totaisPorConvenio,
    totalGeral,
    totalRegistros,
    totalAtendimentos,
    totalProcedimentos,
    totalGlosas,
    totalRecursos
  }
}

// =============================================
// TEMPLATE: Relatório de Glosas e Recursos (COMPLETO)
// =============================================
export const TemplateGlosasRecursosPDF = ({ data, periodo, tenant, unidade, titulo }) => {
  const agrupado = agruparDados(data, 'valor', 'data_competencia')
  const { 
    dadosAgrupados, 
    totaisPorCompetencia, 
    totaisPorUnidade, 
    totaisPorConvenio, 
    totalGeral, 
    totalRegistros, 
    totalAtendimentos,
    totalProcedimentos,
    totalGlosas,
    totalRecursos
  } = agrupado

  const getStatusBadge = (status) => {
    const styles = {
      conciliada: 'badge-conciliada',
      pendente: 'badge-pendente',
      processada: 'badge-processada',
      em_andamento: 'badge-em_andamento',
      cancelada: 'badge-cancelada',
      deferida: 'badge-deferida',
      indeferida: 'badge-indeferida',
      em_recurso: 'badge-em_recurso',
      com_recurso: 'badge-com_recurso',
      com_glosa: 'badge-com_glosa'
    }
    return styles[status] || 'badge-pendente'
  }

  const labels = {
    conciliada: 'Conciliada',
    pendente: 'Pendente',
    processada: 'Processada',
    em_andamento: 'Em Andamento',
    cancelada: 'Cancelada',
    deferida: 'Deferida',
    indeferida: 'Indeferida',
    em_recurso: 'Em Recurso',
    com_recurso: 'Com Recurso',
    com_glosa: 'Com Glosa'
  }

  const competenciasOrdenadas = Object.keys(dadosAgrupados).sort((a, b) => {
    const [mesA, anoA] = a.split('/').map(Number)
    const [mesB, anoB] = b.split('/').map(Number)
    if (anoA !== anoB) return anoB - anoA
    return mesB - mesA
  })

  // Gerar conteúdo principal
  let conteudoTabela = competenciasOrdenadas.map(competencia => {
    const unidades = Object.keys(dadosAgrupados[competencia]).sort()
    
    let conteudoUnidades = unidades.map(unidadeId => {
      const unidadeData = dadosAgrupados[competencia][unidadeId]
      const convenios = Object.keys(unidadeData.convenios).sort()
      
      let conteudoConvenios = convenios.map(convenioId => {
        const convenioData = unidadeData.convenios[convenioId]
        const { totalRegistros: qtd, totalValor, totalAtendimentos: qtdAtendimentos, 
                totalProcedimentos: qtdProcedimentos, totalGlosas: qtdGlosas, 
                totalRecursos: qtdRecursos, itens } = convenioData
        
        // Gerar linhas da tabela com todos os detalhes
        let linhasTabela = itens.map(item => {
          const dataPrevisao = item.data_pagamento ? new Date(item.data_pagamento) : null
          const diasVencimento = dataPrevisao ? calcularDiasVencimento(item.data_pagamento) : null
          let previsaoText = 'Sem previsão'
          let previsaoClass = 'status-normal'
          
          if (dataPrevisao) {
            const diffDays = diasVencimento
            if (diffDays < 0) { 
              previsaoText = `⚠️ Atrasado ${Math.abs(diffDays)}d`
              previsaoClass = 'status-atrasado'
            } else if (diffDays === 0) { 
              previsaoText = '🔔 Hoje!'
              previsaoClass = 'status-vencendo'
            } else if (diffDays <= 5) { 
              previsaoText = `🔔 ${diffDays}d`
              previsaoClass = 'status-vencendo'
            } else { 
              previsaoText = formatarData(item.data_pagamento)
              previsaoClass = 'status-normal'
            }
          }

          // Descrição da glosa
          const descricaoGlosa = item.descricao_glosa || item.descricao || buscarDescricaoGlosa(item.codigo_glosa)
          const possuiRecurso = item.possui_recurso || false
          const valorRecurso = item.valor_recurso || 0

          // Gerar detalhes dos procedimentos
          let procedimentosHTML = ''
          if (item.procedimentos && item.procedimentos.length > 0) {
            procedimentosHTML = `
              <div style="margin-top: 4px; padding: 4px 8px; background: #f8fafc; border-radius: 4px; font-size: 10px;">
                <strong>Procedimentos:</strong>
                ${item.procedimentos.map((p, idx) => `
                  <span style="display: inline-block; margin: 2px 4px 2px 0; padding: 2px 6px; background: #e2e8f0; border-radius: 3px;">
                    ${p.codigo_procedimento || p.codigo || 'N/A'} - ${p.descricao || p.descricao_procedimento || 'Sem descrição'}
                    ${p.quantidade ? `(x${p.quantidade})` : ''}
                    ${p.valor_unitario ? `R$ ${p.valor_unitario.toFixed(2)}` : ''}
                  </span>
                `).join('')}
              </div>
            `
          }

          // Badge de recurso
          let recursoBadge = ''
          if (possuiRecurso) {
            recursoBadge = `<span class="badge badge-com_recurso" style="margin-left: 4px;">🔄 Recurso</span>`
          }

          return `
            <tr>
              <td><strong>${item.numero_lote || 'N/A'}</strong></td>
              <td>${item.numero_guia || 'N/A'}</td>
              <td>${formatarData(item.data_competencia || item.created_at)}</td>
              <td class="text-center">${item.qtd_atendimentos || item.atendimentos || 0}</td>
              <td class="text-center">${item.procedimentos?.length || 0}</td>
              <td>
                ${item.codigo_glosa ? `<span class="glosa-code">${item.codigo_glosa}</span>` : '-'}
                ${recursoBadge}
              </td>
              <td class="${previsaoClass}">${previsaoText}</td>
              <td class="text-right">
                R$ ${(item.valor_glosa || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                ${possuiRecurso ? `<br><span style="font-size: 10px; color: #7c3aed;">Recurso: R$ ${valorRecurso.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>` : ''}
              </td>
              <td class="text-center"><span class="badge ${getStatusBadge(item.status)}">${labels[item.status] || item.status || 'Pendente'}</span></td>
            </tr>
            ${procedimentosHTML ? `
            <tr>
              <td colspan="9" style="padding: 0;">
                ${procedimentosHTML}
              </td>
            </tr>
            ` : ''}
            ${descricaoGlosa ? `
            <tr>
              <td colspan="9" style="padding: 2px 8px; background: #fef2f2; font-size: 10px; color: #dc2626;">
                <strong>Glosa:</strong> ${descricaoGlosa}
                ${item.motivo_glosa ? ` - <span style="color: #6b7280;">${item.motivo_glosa}</span>` : ''}
              </td>
            </tr>
            ` : ''}
          `
        }).join('')

        const convenioLogoHTML = gerarLogoHTML(convenioData.logo, convenioData.nome, convenioData.tipo)

        return `
          <div class="convenio">
            <div class="convenio-header">
              <div class="convenio-header-left">
                ${convenioLogoHTML}
                <div>
                  <strong>🤝 ${convenioData.nome}</strong>
                  ${convenioData.registroANS ? `<span style="font-size: 11px; color: #64748b; margin-left: 8px;">ANS: ${convenioData.registroANS}</span>` : ''}
                  <div style="font-size: 11px; color: #64748b; margin-top: 2px;">
                    ${qtd} lote(s) • ${qtdAtendimentos} atendimento(s) • ${qtdProcedimentos} procedimento(s)
                    ${qtdGlosas > 0 ? `• <span style="color: #dc2626;">Glosas: R$ ${qtdGlosas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>` : ''}
                    ${qtdRecursos > 0 ? `• <span style="color: #7c3aed;">Recursos: R$ ${qtdRecursos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>` : ''}
                  </div>
                </div>
              </div>
              <span class="convenio-total">R$ ${totalValor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
            </div>
            <table>
              <thead>
                <tr>
                  <th style="width: 10%;">Lote</th>
                  <th style="width: 10%;">Guia</th>
                  <th style="width: 10%;">Data</th>
                  <th class="text-center" style="width: 7%;">Atend.</th>
                  <th class="text-center" style="width: 7%;">Proc.</th>
                  <th style="width: 15%;">Cód. Glosa</th>
                  <th style="width: 12%;">Previsão</th>
                  <th class="text-right" style="width: 12%;">Valor</th>
                  <th class="text-center" style="width: 10%;">Status</th>
                </tr>
              </thead>
              <tbody>
                ${linhasTabela}
              </tbody>
              <tfoot>
                <tr>
                  <td colspan="6" class="text-right"><strong>Subtotal</strong></td>
                  <td></td>
                  <td class="text-right"><strong>R$ ${totalValor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong></td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        `
      }).join('')

      const unidadeLogoHTML = gerarLogoHTML(unidadeData.logo, unidadeData.nome, 'hospital')

      return `
        <div class="unidade">
          <div class="unidade-header">
            <div class="unidade-header-left">
              ${unidadeLogoHTML}
              <div>
                <strong>🏥 ${unidadeData.nome}</strong>
                ${unidadeData.cidade ? `<span style="font-size: 12px; color: #64748b; margin-left: 8px;">${unidadeData.cidade}/${unidadeData.uf}</span>` : ''}
                ${unidadeData.cnpj ? `<span style="font-size: 11px; color: #94a3b8; margin-left: 8px;">CNPJ: ${unidadeData.cnpj}</span>` : ''}
              </div>
            </div>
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
            <span class="competencia-subtotal">
              ${totaisPorCompetencia[competencia].registros} lote(s) • 
              ${totaisPorCompetencia[competencia].atendimentos} atendimento(s) • 
              ${totaisPorCompetencia[competencia].procedimentos} procedimento(s)
              ${totaisPorCompetencia[competencia].glosas > 0 ? `• <span style="color: #dc2626;">Glosas: R$ ${totaisPorCompetencia[competencia].glosas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>` : ''}
              ${totaisPorCompetencia[competencia].recursos > 0 ? `• <span style="color: #7c3aed;">Recursos: R$ ${totaisPorCompetencia[competencia].recursos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>` : ''}
            </span>
          </div>
          <span class="competencia-total">R$ ${totaisPorCompetencia[competencia].valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
        </div>
        ${conteudoUnidades}
      </div>
    `
  }).join('')

  // Gerar resumo com logos
  let resumoUnidades = Object.values(totaisPorUnidade).sort((a, b) => b.valor - a.valor).map(u => `
    <tr>
      <td>
        <div style="display:flex;align-items:center;gap:8px;">
          ${gerarLogoHTML(u.logo, u.nome, 'hospital')}
          <div>
            <div style="font-weight:500;">${u.nome}</div>
            ${u.cidade ? `<div style="font-size:10px;color:#94a3b8;">${u.cidade}/${u.uf}</div>` : ''}
          </div>
        </div>
      </td>
      <td class="text-right">${u.registros}</td>
      <td class="text-right">${u.atendimentos}</td>
      <td class="text-right">${u.procedimentos}</td>
      <td class="text-right"><span style="color:#dc2626;">R$ ${u.glosas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span></td>
      <td class="text-right"><span style="color:#7c3aed;">R$ ${u.recursos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span></td>
      <td class="text-right">R$ ${u.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
    </tr>
  `).join('')

  let resumoConvenios = Object.values(totaisPorConvenio).sort((a, b) => b.valor - a.valor).map(c => `
    <tr>
      <td>
        <div style="display:flex;align-items:center;gap:8px;">
          ${gerarLogoHTML(c.logo, c.nome, c.tipo)}
          <div>
            <div style="font-weight:500;">${c.nome}</div>
            ${c.registroANS ? `<div style="font-size:10px;color:#94a3b8;">ANS: ${c.registroANS}</div>` : ''}
          </div>
        </div>
      </td>
      <td class="text-right">${c.registros}</td>
      <td class="text-right">${c.atendimentos}</td>
      <td class="text-right">${c.procedimentos}</td>
      <td class="text-right"><span style="color:#dc2626;">R$ ${c.glosas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span></td>
      <td class="text-right"><span style="color:#7c3aed;">R$ ${c.recursos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span></td>
      <td class="text-right">R$ ${c.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
    </tr>
  `).join('')

  let resumoTotais = `
    <div class="resumo-totais">
      <h3>📊 Resumo Geral</h3>
      
      <div class="resumo-grid">
        <div class="resumo-card">
          <div class="resumo-card-label">Total Geral</div>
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
          <div class="resumo-card-label">Total de Procedimentos</div>
          <div class="resumo-card-value">${totalProcedimentos}</div>
        </div>
        <div class="resumo-card">
          <div class="resumo-card-label">Total em Glosas</div>
          <div class="resumo-card-value" style="color:#dc2626;">R$ ${totalGlosas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="resumo-card">
          <div class="resumo-card-label">Total em Recursos</div>
          <div class="resumo-card-value" style="color:#7c3aed;">R$ ${totalRecursos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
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
                <th class="text-right">Proc.</th>
                <th class="text-right">Glosas</th>
                <th class="text-right">Recursos</th>
                <th class="text-right">Total</th>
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
                  <td class="text-right">${totaisPorCompetencia[comp].procedimentos}</td>
                  <td class="text-right" style="color:#dc2626;">R$ ${totaisPorCompetencia[comp].glosas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                  <td class="text-right" style="color:#7c3aed;">R$ ${totaisPorCompetencia[comp].recursos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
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
                <th class="text-right">Lotes</th>
                <th class="text-right">Atend.</th>
                <th class="text-right">Proc.</th>
                <th class="text-right">Glosas</th>
                <th class="text-right">Recursos</th>
                <th class="text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              ${resumoUnidades}
            </tbody>
          </table>
        </div>

        <div class="resumo-coluna">
          <h4>Por Convênio</h4>
          <table class="resumo-table">
            <thead>
              <tr>
                <th>Convênio</th>
                <th class="text-right">Lotes</th>
                <th class="text-right">Atend.</th>
                <th class="text-right">Proc.</th>
                <th class="text-right">Glosas</th>
                <th class="text-right">Recursos</th>
                <th class="text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              ${resumoConvenios}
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
      <title>${titulo || 'Relatório de Glosas e Recursos'}</title>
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
        .header .info-row { 
          display: flex; 
          flex-wrap: wrap; 
          gap: 20px; 
          margin-top: 12px; 
          padding-top: 12px; 
          border-top: 1px solid #334155;
        }
        .header .info-row .item { 
          font-size: 13px; 
          color: #cbd5e1;
        }
        .header .info-row .item strong { 
          color: white; 
          font-weight: 600;
        }
        
        .info-grid { 
          display: grid; 
          grid-template-columns: repeat(6, 1fr); 
          gap: 12px; 
          margin-bottom: 30px; 
        }
        .info-card { 
          background: white; 
          padding: 14px; 
          border-radius: 10px; 
          text-align: center;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
          border: 1px solid #e2e8f0;
        }
        .info-card .label { font-size: 11px; color: #64748b; text-transform: uppercase; }
        .info-card .value { font-size: 18px; font-weight: bold; margin-top: 4px; }
        .info-card .value.total { color: #1e293b; }
        .info-card .value.glosas { color: #dc2626; }
        .info-card .value.recursos { color: #7c3aed; }
        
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
          display: flex;
          align-items: center;
        }
        .unidade-header-left {
          display: flex;
          align-items: center;
          gap: 12px;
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
        .convenio-header-left {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .convenio-total {
          font-weight: bold;
          color: #7c3aed;
        }
        .convenio-subtotal {
          font-size: 11px;
          color: #64748b;
          margin-left: 8px;
        }
        
        table { 
          width: 100%; 
          border-collapse: collapse; 
          font-size: 11px;
        }
        th { 
          background: #f1f5f9; 
          padding: 6px 10px; 
          text-align: left; 
          font-size: 10px; 
          text-transform: uppercase; 
          color: #64748b; 
          border-bottom: 2px solid #e2e8f0;
        }
        td { padding: 5px 10px; border-bottom: 1px solid #e2e8f0; }
        tfoot td { 
          font-weight: bold;
          padding: 6px 10px;
          background: #f8fafc;
          border-top: 2px solid #e2e8f0;
        }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        
        .badge { 
          display: inline-block; 
          padding: 2px 10px; 
          border-radius: 12px; 
          font-size: 9px; 
          font-weight: 600;
        }
        .badge-pendente { background: #fef3c7; color: #d97706; }
        .badge-em_recurso { background: #dbeafe; color: #2563eb; }
        .badge-com_recurso { background: #ede9fe; color: #7c3aed; }
        .badge-com_glosa { background: #fee2e2; color: #dc2626; }
        .badge-deferida { background: #d1fae5; color: #059669; }
        .badge-indeferida { background: #fee2e2; color: #dc2626; }
        .badge-cancelada { background: #f3f4f6; color: #6b7280; }
        .badge-conciliada { background: #d1fae5; color: #059669; }
        .badge-processada { background: #dbeafe; color: #2563eb; }
        
        .glosa-code {
          display: inline-block;
          padding: 1px 6px;
          background: #fef2f2;
          color: #dc2626;
          border-radius: 4px;
          font-family: monospace;
          font-size: 10px;
          font-weight: bold;
        }
        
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
          grid-template-columns: repeat(6, 1fr);
          gap: 12px;
          margin-bottom: 24px;
        }
        .resumo-card {
          background: #f8fafc;
          padding: 14px;
          border-radius: 8px;
          text-align: center;
        }
        .resumo-card-label {
          font-size: 11px;
          color: #64748b;
          text-transform: uppercase;
        }
        .resumo-card-value {
          font-size: 18px;
          font-weight: bold;
          margin-top: 4px;
        }
        .resumo-card-value.total {
          color: #1e293b;
        }
        .resumo-detalhado {
          display: grid;
          grid-template-columns: 1fr 1fr 1fr;
          gap: 20px;
        }
        .resumo-coluna h4 {
          color: #1e293b;
          margin-bottom: 8px;
          font-size: 13px;
        }
        .resumo-table {
          width: 100%;
          font-size: 11px;
        }
        .resumo-table th {
          background: #f1f5f9;
          padding: 4px 6px;
          font-size: 9px;
        }
        .resumo-table td {
          padding: 3px 6px;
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
        
        @page {
          margin: 10mm;
        }
      </style>
    </head>
    <body onload="window.print(); setTimeout(() => window.close(), 1000);">
      <div class="header">
        <h1>📋 ${titulo || 'Relatório de Glosas e Recursos'}</h1>
        <div class="subtitle">${tenant?.nome || 'Grupo Hospitalar'} • ${unidade?.nome || 'Todas as Unidades'}</div>
        <div class="subtitle">Período: ${periodo.inicio} a ${periodo.fim} • Emitido em ${new Date().toLocaleString('pt-BR')}</div>
        <div class="info-row">
          <div class="item"><strong>Total de Lotes:</strong> ${totalRegistros}</div>
          <div class="item"><strong>Total de Atendimentos:</strong> ${totalAtendimentos}</div>
          <div class="item"><strong>Total de Procedimentos:</strong> ${totalProcedimentos}</div>
          <div class="item"><strong style="color:#dc2626;">Total em Glosas:</strong> R$ ${totalGlosas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
          <div class="item"><strong style="color:#7c3aed;">Total em Recursos:</strong> R$ ${totalRecursos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
          <div class="item"><strong>Valor Total:</strong> R$ ${totalGeral.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
      </div>

      <div class="info-grid">
        <div class="info-card">
          <div class="label">Total de Lotes</div>
          <div class="value total">${totalRegistros}</div>
        </div>
        <div class="info-card">
          <div class="label">Atendimentos</div>
          <div class="value">${totalAtendimentos}</div>
        </div>
        <div class="info-card">
          <div class="label">Procedimentos</div>
          <div class="value">${totalProcedimentos}</div>
        </div>
        <div class="info-card">
          <div class="label">Total em Glosas</div>
          <div class="value glosas">R$ ${totalGlosas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="info-card">
          <div class="label">Total em Recursos</div>
          <div class="value recursos">R$ ${totalRecursos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="info-card">
          <div class="label">Valor Total</div>
          <div class="value total">R$ ${totalGeral.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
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
// TEMPLATE: Relatório de Glosas (Individual)
// =============================================
export const TemplateGlosasPDF = ({ data, periodo, tenant, unidade }) => {
  const agrupado = agruparDados(data, 'valor', 'data_competencia')
  const { 
    dadosAgrupados, 
    totaisPorCompetencia, 
    totaisPorUnidade, 
    totaisPorConvenio, 
    totalGeral, 
    totalRegistros, 
    totalAtendimentos,
    totalProcedimentos,
    totalGlosas,
    totalRecursos
  } = agrupado

  // Usar o mesmo template mas com foco em glosas
  return TemplateGlosasRecursosPDF({ data, periodo, tenant, unidade, titulo: '📋 Relatório de Glosas' })
}

// =============================================
// TEMPLATE: Relatório de Recursos (Individual)
// =============================================
export const TemplateRecursosPDF = ({ data, periodo, tenant, unidade }) => {
  const agrupado = agruparDados(data, 'valor_solicitado', 'data_abertura')
  const { 
    dadosAgrupados, 
    totaisPorCompetencia, 
    totaisPorUnidade, 
    totaisPorConvenio, 
    totalGeral, 
    totalRegistros, 
    totalAtendimentos,
    totalProcedimentos,
    totalGlosas,
    totalRecursos
  } = agrupado

  // Usar o mesmo template mas com foco em recursos
  return TemplateGlosasRecursosPDF({ data, periodo, tenant, unidade, titulo: '⚖️ Relatório de Recursos' })
}

// =============================================
// TEMPLATE: Relatório de Pagamentos (Atualizado)
// =============================================
export const TemplatePagamentosPDF = ({ data, periodo, tenant, unidade }) => {
  const agrupado = agruparDados(data, 'valor_cobrado', 'data_competencia')
  const { 
    dadosAgrupados, 
    totaisPorCompetencia, 
    totaisPorUnidade, 
    totaisPorConvenio, 
    totalGeral, 
    totalRegistros, 
    totalAtendimentos,
    totalProcedimentos,
    totalGlosas,
    totalRecursos
  } = agrupado

  // Usar o mesmo template mas com foco em pagamentos
  return TemplateGlosasRecursosPDF({ data, periodo, tenant, unidade, titulo: '💰 Relatório de Pagamentos' })
}

// =============================================
// TEMPLATE: Relatório de Notas Fiscais
// =============================================
export const TemplateNotasFiscaisPDF = ({ data, periodo, tenant, unidade }) => {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Relatório de Notas Fiscais</title>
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
          grid-template-columns: repeat(3, 1fr); 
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
        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
        th { background: #f1f5f9; padding: 8px 12px; text-align: left; font-size: 10px; text-transform: uppercase; color: #64748b; border-bottom: 2px solid #e2e8f0; }
        td { padding: 6px 12px; border-bottom: 1px solid #e2e8f0; font-size: 12px; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        .badge { display: inline-block; padding: 2px 12px; border-radius: 12px; font-size: 10px; font-weight: 600; }
        .badge-pendente { background: #fef3c7; color: #d97706; }
        .footer { margin-top: 30px; padding-top: 16px; border-top: 1px solid #e2e8f0; text-align: center; color: #94a3b8; font-size: 12px; }
      </style>
    </head>
    <body onload="window.print(); setTimeout(() => window.close(), 1000);">
      <div class="header">
        <h1>📄 Relatório de Notas Fiscais</h1>
        <div class="subtitle">${tenant?.nome || 'Grupo Hospitalar'} • ${unidade?.nome || 'Todas as Unidades'}</div>
        <div class="subtitle">Período: ${periodo.inicio} a ${periodo.fim}</div>
      </div>
      <div class="info-grid">
        <div class="info-card">
          <div class="label">Total de Notas</div>
          <div class="value">${data.length}</div>
        </div>
        <div class="info-card">
          <div class="label">Valor Total</div>
          <div class="value total">R$ ${data.reduce((sum, item) => sum + (item.valor_cobrado || 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="info-card">
          <div class="label">Pendentes</div>
          <div class="value">${data.filter(item => item.status === 'pendente').length}</div>
        </div>
      </div>
      <table>
        <thead><tr><th>Lote</th><th>Unidade</th><th>Convênio</th><th class="text-right">Valor</th><th class="text-center">Status</th></tr></thead>
        <tbody>
          ${data.map(item => `
            <tr>
              <td>${item.numero_lote || 'N/A'}</td>
              <td>${item.unidades?.nome || 'N/A'}</td>
              <td>${item.convenios?.nome || 'N/A'}</td>
              <td class="text-right">R$ ${(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
              <td class="text-center"><span class="badge badge-pendente">Pendente</span></td>
            </tr>
          `).join('')}
        </tbody>
        <tfoot>
          <tr style="font-weight: bold; background: #f8fafc;">
            <td colspan="3" class="text-right">TOTAL</td>
            <td class="text-right">R$ ${data.reduce((sum, item) => sum + (item.valor_cobrado || 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
            <td></td>
          </tr>
        </tfoot>
      </table>
      <div class="footer">Relatório gerado automaticamente pelo Sys Conciliação Hospitalar</div>
    </body>
    </html>
  `
}

// =============================================
// TEMPLATE: Relatório de Protocolos
// =============================================
export const TemplateProtocolosPDF = ({ data, periodo, tenant, unidade }) => {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Relatório de Protocolos</title>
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
          grid-template-columns: repeat(3, 1fr); 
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
        .info-card .value.total { color: #4b5563; }
        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
        th { background: #f1f5f9; padding: 8px 12px; text-align: left; font-size: 10px; text-transform: uppercase; color: #64748b; border-bottom: 2px solid #e2e8f0; }
        td { padding: 6px 12px; border-bottom: 1px solid #e2e8f0; font-size: 12px; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        .badge { display: inline-block; padding: 2px 12px; border-radius: 12px; font-size: 10px; font-weight: 600; }
        .badge-pendente { background: #fef3c7; color: #d97706; }
        .footer { margin-top: 30px; padding-top: 16px; border-top: 1px solid #e2e8f0; text-align: center; color: #94a3b8; font-size: 12px; }
      </style>
    </head>
    <body onload="window.print(); setTimeout(() => window.close(), 1000);">
      <div class="header">
        <h1>🔢 Relatório de Protocolos</h1>
        <div class="subtitle">${tenant?.nome || 'Grupo Hospitalar'} • ${unidade?.nome || 'Todas as Unidades'}</div>
        <div class="subtitle">Período: ${periodo.inicio} a ${periodo.fim}</div>
      </div>
      <div class="info-grid">
        <div class="info-card">
          <div class="label">Total de Registros</div>
          <div class="value">${data.length}</div>
        </div>
        <div class="info-card">
          <div class="label">Valor Total</div>
          <div class="value total">R$ ${data.reduce((sum, item) => sum + (item.valor_cobrado || 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="info-card">
          <div class="label">Sem Protocolo</div>
          <div class="value">${data.filter(item => !item.protocolo).length}</div>
        </div>
      </div>
      <table>
        <thead><tr><th>Lote</th><th>Unidade</th><th>Convênio</th><th class="text-right">Valor</th><th class="text-center">Status</th></tr></thead>
        <tbody>
          ${data.map(item => `
            <tr>
              <td>${item.numero_lote || 'N/A'}</td>
              <td>${item.unidades?.nome || 'N/A'}</td>
              <td>${item.convenios?.nome || 'N/A'}</td>
              <td class="text-right">R$ ${(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
              <td class="text-center"><span class="badge badge-pendente">Sem Protocolo</span></td>
            </tr>
          `).join('')}
        </tbody>
        <tfoot>
          <tr style="font-weight: bold; background: #f8fafc;">
            <td colspan="3" class="text-right">TOTAL</td>
            <td class="text-right">R$ ${data.reduce((sum, item) => sum + (item.valor_cobrado || 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
            <td></td>
          </tr>
        </tfoot>
      </table>
      <div class="footer">Relatório gerado automaticamente pelo Sys Conciliação Hospitalar</div>
    </body>
    </html>
  `
}
