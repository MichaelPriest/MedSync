import { supabase } from '../lib/supabase/client'

export const xmlProcessorService = {
  querySelectorNS(element, selector) {
    let result = element.querySelector(selector)
    if (result) return result
    result = element.querySelector(`ans\\:${selector}`)
    if (result) return result
    result = element.querySelector(`*|${selector}`)
    return result
  },
  
  // Função para extrair valor de forma robusta
  extractValor(node, ...selectors) {
    for (const selector of selectors) {
      const element = this.querySelectorNS(node, selector)
      if (element && element.textContent) {
        const valor = parseFloat(element.textContent.replace(',', '.'))
        if (!isNaN(valor) && valor > 0) {
          return valor
        }
      }
    }
    return 0
  },
  
  extractCabecalho(xmlDoc) {
    const tipoTransacao = this.querySelectorNS(xmlDoc, 'tipoTransacao')?.textContent || ''
    const sequencialTransacao = this.querySelectorNS(xmlDoc, 'sequencialTransacao')?.textContent || ''
    const dataRegistro = this.querySelectorNS(xmlDoc, 'dataRegistroTransacao')?.textContent || ''
    const horaRegistro = this.querySelectorNS(xmlDoc, 'horaRegistroTransacao')?.textContent || ''
    
    let origemCNPJ = ''
    let origemCodigoPrestador = ''
    const origemNode = this.querySelectorNS(xmlDoc, 'origem')
    if (origemNode) {
      const identificacaoPrestador = this.querySelectorNS(origemNode, 'identificacaoPrestador')
      if (identificacaoPrestador) {
        origemCNPJ = this.querySelectorNS(identificacaoPrestador, 'CNPJ')?.textContent || ''
        origemCodigoPrestador = this.querySelectorNS(identificacaoPrestador, 'codigoPrestadorNaOperadora')?.textContent || ''
      }
    }
    
    let destinoRegistroANS = ''
    const destinoNode = this.querySelectorNS(xmlDoc, 'destino')
    if (destinoNode) {
      destinoRegistroANS = this.querySelectorNS(destinoNode, 'registroANS')?.textContent || ''
    }
    
    return { tipoTransacao, sequencialTransacao, dataRegistro, horaRegistro, origemCNPJ, origemCodigoPrestador, destinoRegistroANS }
  },
  
  extractLote(xmlDoc) {
    const loteNode = this.querySelectorNS(xmlDoc, 'loteGuias')
    if (!loteNode) return { numeroLote: '' }
    const numeroLote = this.querySelectorNS(loteNode, 'numeroLote')?.textContent || ''
    return { numeroLote }
  },
  
  extractGuiaSPSADT(guiaNode, conciliacaoId, tenantId, unidadeId, convenioId, numeroLote) {
    const cabecalho = this.querySelectorNS(guiaNode, 'cabecalhoGuia')
    const registroANS = this.querySelectorNS(cabecalho, 'registroANS')?.textContent || ''
    const numeroGuiaPrestador = this.querySelectorNS(cabecalho, 'numeroGuiaPrestador')?.textContent || ''
    const guiaPrincipal = this.querySelectorNS(cabecalho, 'guiaPrincipal')?.textContent || ''
    
    const dadosAutorizacao = this.querySelectorNS(guiaNode, 'dadosAutorizacao')
    const numeroGuiaOperadora = this.querySelectorNS(dadosAutorizacao, 'numeroGuiaOperadora')?.textContent || ''
    const dataAutorizacao = this.querySelectorNS(dadosAutorizacao, 'dataAutorizacao')?.textContent || null
    const senha = this.querySelectorNS(dadosAutorizacao, 'senha')?.textContent || ''
    
    const dadosBeneficiario = this.querySelectorNS(guiaNode, 'dadosBeneficiario')
    const numeroCarteira = this.querySelectorNS(dadosBeneficiario, 'numeroCarteira')?.textContent || ''
    const atendimentoRN = this.querySelectorNS(dadosBeneficiario, 'atendimentoRN')?.textContent || ''
    
    const dadosSolicitante = this.querySelectorNS(guiaNode, 'dadosSolicitante')
    let cnpjSolicitante = ''
    let nomeSolicitante = ''
    let profissionalSolicitante = null
    
    if (dadosSolicitante) {
      const contratadoSolicitante = this.querySelectorNS(dadosSolicitante, 'contratadoSolicitante')
      if (contratadoSolicitante) {
        cnpjSolicitante = this.querySelectorNS(contratadoSolicitante, 'cnpjContratado')?.textContent || ''
      }
      nomeSolicitante = this.querySelectorNS(dadosSolicitante, 'nomeContratadoSolicitante')?.textContent || ''
      
      const profissional = this.querySelectorNS(dadosSolicitante, 'profissionalSolicitante')
      if (profissional) {
        profissionalSolicitante = {
          nome: this.querySelectorNS(profissional, 'nomeProfissional')?.textContent || '',
          conselho: this.querySelectorNS(profissional, 'conselhoProfissional')?.textContent || '',
          numero: this.querySelectorNS(profissional, 'numeroConselhoProfissional')?.textContent || '',
          uf: this.querySelectorNS(profissional, 'UF')?.textContent || '',
          cbo: this.querySelectorNS(profissional, 'CBOS')?.textContent || ''
        }
      }
    }
    
    const dadosSolicitacao = this.querySelectorNS(guiaNode, 'dadosSolicitacao')
    const dataSolicitacao = this.querySelectorNS(dadosSolicitacao, 'dataSolicitacao')?.textContent || null
    const caraterAtendimento = this.querySelectorNS(dadosSolicitacao, 'caraterAtendimento')?.textContent || ''
    
    const dadosExecutante = this.querySelectorNS(guiaNode, 'dadosExecutante')
    let cnpjExecutante = ''
    if (dadosExecutante) {
      const contratadoExecutante = this.querySelectorNS(dadosExecutante, 'contratadoExecutante')
      if (contratadoExecutante) {
        cnpjExecutante = this.querySelectorNS(contratadoExecutante, 'cnpjContratado')?.textContent || ''
      }
    }
    
    const dadosAtendimento = this.querySelectorNS(guiaNode, 'dadosAtendimento')
    const tipoAtendimento = this.querySelectorNS(dadosAtendimento, 'tipoAtendimento')?.textContent || ''
    const indicacaoAcidente = this.querySelectorNS(dadosAtendimento, 'indicacaoAcidente')?.textContent || ''
    const tipoConsulta = this.querySelectorNS(dadosAtendimento, 'tipoConsulta')?.textContent || ''
    const regimeAtendimento = this.querySelectorNS(dadosAtendimento, 'regimeAtendimento')?.textContent || ''
    
    // Procedimentos
    const procedimentos = []
    const procedimentosNodes = guiaNode.querySelectorAll('procedimentoExecutado, ans\\:procedimentoExecutado, *|procedimentoExecutado')
    procedimentosNodes.forEach(procNode => {
      const procedimentoNode = this.querySelectorNS(procNode, 'procedimento')
      procedimentos.push({
        sequencial: parseInt(this.querySelectorNS(procNode, 'sequencialItem')?.textContent || '0'),
        dataExecucao: this.querySelectorNS(procNode, 'dataExecucao')?.textContent || null,
        codigoTabela: this.querySelectorNS(procedimentoNode, 'codigoTabela')?.textContent || '',
        codigoProcedimento: this.querySelectorNS(procedimentoNode, 'codigoProcedimento')?.textContent || '',
        descricaoProcedimento: this.querySelectorNS(procedimentoNode, 'descricaoProcedimento')?.textContent || '',
        quantidade: parseInt(this.querySelectorNS(procNode, 'quantidadeExecutada')?.textContent || '0'),
        valorUnitario: parseFloat(this.querySelectorNS(procNode, 'valorUnitario')?.textContent || '0'),
        valorTotal: parseFloat(this.querySelectorNS(procNode, 'valorTotal')?.textContent || '0')
      })
    })
    
    // Outras despesas
    const outrasDespesas = []
    const despesasNodes = guiaNode.querySelectorAll('despesa, ans\\:despesa, *|despesa')
    despesasNodes.forEach(despesaNode => {
      const servicosNode = this.querySelectorNS(despesaNode, 'servicosExecutados')
      outrasDespesas.push({
        sequencial: parseInt(this.querySelectorNS(despesaNode, 'sequencialItem')?.textContent || '0'),
        codigoDespesa: this.querySelectorNS(despesaNode, 'codigoDespesa')?.textContent || '',
        dataExecucao: this.querySelectorNS(servicosNode, 'dataExecucao')?.textContent || null,
        codigoTabela: this.querySelectorNS(servicosNode, 'codigoTabela')?.textContent || '',
        codigoProcedimento: this.querySelectorNS(servicosNode, 'codigoProcedimento')?.textContent || '',
        descricaoProcedimento: this.querySelectorNS(servicosNode, 'descricaoProcedimento')?.textContent || '',
        quantidade: parseInt(this.querySelectorNS(servicosNode, 'quantidadeExecutada')?.textContent || '0'),
        valorUnitario: parseFloat(this.querySelectorNS(servicosNode, 'valorUnitario')?.textContent || '0'),
        valorTotal: parseFloat(this.querySelectorNS(servicosNode, 'valorTotal')?.textContent || '0')
      })
    })
    
    // EXTRAIR VALOR TOTAL - Múltiplas tentativas
    let valorTotalGeral = 0
    
    // Tentativa 1: Buscar no node valorTotalGeral
    const valorTotalNode = this.querySelectorNS(guiaNode, 'valorTotal')
    if (valorTotalNode) {
      valorTotalGeral = this.extractValor(valorTotalNode, 'valorTotalGeral')
    }
    
    // Tentativa 2: Se ainda for 0, somar os valores dos procedimentos
    if (valorTotalGeral === 0 && procedimentos.length > 0) {
      valorTotalGeral = procedimentos.reduce((sum, p) => sum + (p.valorTotal || 0), 0)
    }
    
    // Tentativa 3: Somar as outras despesas
    if (valorTotalGeral === 0 && outrasDespesas.length > 0) {
      valorTotalGeral = outrasDespesas.reduce((sum, d) => sum + (d.valorTotal || 0), 0)
    }
    
    // Calcular breakdown dos valores
    const valorProcedimentos = procedimentos.reduce((sum, p) => sum + (p.valorTotal || 0), 0)
    const valorMateriais = outrasDespesas.filter(d => d.codigoDespesa === '03').reduce((sum, d) => sum + (d.valorTotal || 0), 0)
    const valorMedicamentos = outrasDespesas.filter(d => d.codigoDespesa === '02').reduce((sum, d) => sum + (d.valorTotal || 0), 0)
    const valorTaxasAlugueis = outrasDespesas.filter(d => d.codigoDespesa === '07').reduce((sum, d) => sum + (d.valorTotal || 0), 0)
    
    console.log(`Valor extraído para guia ${numeroGuiaPrestador}:`, {
      valorTotalGeral,
      valorProcedimentos,
      valorMateriais,
      valorMedicamentos,
      qtdProcedimentos: procedimentos.length,
      qtdDespesas: outrasDespesas.length
    })
    
    return {
      tenant_id: tenantId,
      conciliacao_id: conciliacaoId,
      unidade_id: unidadeId,
      convenio_id: convenioId,
      numero_lote: numeroLote,
      registro_ans: registroANS,
      numero_guia_prestador: numeroGuiaPrestador,
      numero_guia_operadora: numeroGuiaOperadora,
      guia_principal: guiaPrincipal,
      senha: senha,
      numero_carteira: numeroCarteira,
      atendimento_rn: atendimentoRN,
      data_autorizacao: dataAutorizacao,
      data_solicitacao: dataSolicitacao,
      carater_atendimento: caraterAtendimento,
      tipo_atendimento: tipoAtendimento,
      indicacao_acidente: indicacaoAcidente,
      tipo_consulta: tipoConsulta,
      regime_atendimento: regimeAtendimento,
      cnpj_executante: cnpjExecutante,
      cnpj_solicitante: cnpjSolicitante,
      nome_solicitante: nomeSolicitante,
      profissional_solicitante: profissionalSolicitante,
      procedimentos: procedimentos,
      outras_despesas: outrasDespesas,
      valor_procedimentos: valorProcedimentos,
      valor_diarias: 0,
      valor_taxas_alugueis: valorTaxasAlugueis,
      valor_materiais: valorMateriais,
      valor_medicamentos: valorMedicamentos,
      valor_opme: 0,
      valor_gases_medicinais: 0,
      valor_informado_guia: valorTotalGeral,
      status_conciliacao: 'PENDENTE',
      created_at: new Date(),
      updated_at: new Date()
    }
  },
  
  extractGuiaResumoInternacao(guiaNode, conciliacaoId, tenantId, unidadeId, convenioId, numeroLote) {
    const cabecalho = this.querySelectorNS(guiaNode, 'cabecalhoGuia')
    const registroANS = this.querySelectorNS(cabecalho, 'registroANS')?.textContent || ''
    const numeroGuiaPrestador = this.querySelectorNS(cabecalho, 'numeroGuiaPrestador')?.textContent || ''
    const numeroGuiaSolicitacaoInternacao = this.querySelectorNS(guiaNode, 'numeroGuiaSolicitacaoInternacao')?.textContent || ''
    
    const dadosAutorizacao = this.querySelectorNS(guiaNode, 'dadosAutorizacao')
    const numeroGuiaOperadora = this.querySelectorNS(dadosAutorizacao, 'numeroGuiaOperadora')?.textContent || ''
    const dataAutorizacao = this.querySelectorNS(dadosAutorizacao, 'dataAutorizacao')?.textContent || null
    const senha = this.querySelectorNS(dadosAutorizacao, 'senha')?.textContent || ''
    
    const dadosBeneficiario = this.querySelectorNS(guiaNode, 'dadosBeneficiario')
    const numeroCarteira = this.querySelectorNS(dadosBeneficiario, 'numeroCarteira')?.textContent || ''
    const atendimentoRN = this.querySelectorNS(dadosBeneficiario, 'atendimentoRN')?.textContent || ''
    
    const dadosExecutante = this.querySelectorNS(guiaNode, 'dadosExecutante')
    let codigoPrestador = ''
    if (dadosExecutante) {
      const contratadoExecutante = this.querySelectorNS(dadosExecutante, 'contratadoExecutante')
      if (contratadoExecutante) {
        codigoPrestador = this.querySelectorNS(contratadoExecutante, 'codigoPrestadorNaOperadora')?.textContent || ''
      }
    }
    
    const dadosInternacao = this.querySelectorNS(guiaNode, 'dadosInternacao')
    const dataInicioFaturamento = this.querySelectorNS(dadosInternacao, 'dataInicioFaturamento')?.textContent || null
    const horaInicioFaturamento = this.querySelectorNS(dadosInternacao, 'horaInicioFaturamento')?.textContent || ''
    const dataFinalFaturamento = this.querySelectorNS(dadosInternacao, 'dataFinalFaturamento')?.textContent || null
    const horaFinalFaturamento = this.querySelectorNS(dadosInternacao, 'horaFinalFaturamento')?.textContent || ''
    const tipoInternacao = this.querySelectorNS(dadosInternacao, 'tipoInternacao')?.textContent || ''
    const regimeInternacao = this.querySelectorNS(dadosInternacao, 'regimeInternacao')?.textContent || ''
    const caraterAtendimento = this.querySelectorNS(dadosInternacao, 'caraterAtendimento')?.textContent || ''
    const tipoFaturamento = this.querySelectorNS(dadosInternacao, 'tipoFaturamento')?.textContent || ''
    
    const dadosSaida = this.querySelectorNS(guiaNode, 'dadosSaidaInternacao')
    const diagnostico = this.querySelectorNS(dadosSaida, 'diagnostico')?.textContent || ''
    const indicadorAcidente = this.querySelectorNS(dadosSaida, 'indicadorAcidente')?.textContent || ''
    const motivoEncerramento = this.querySelectorNS(dadosSaida, 'motivoEncerramento')?.textContent || ''
    
    // Procedimentos
    const procedimentos = []
    const procedimentosNodes = guiaNode.querySelectorAll('procedimentoExecutado, ans\\:procedimentoExecutado, *|procedimentoExecutado')
    procedimentosNodes.forEach(procNode => {
      const procedimentoNode = this.querySelectorNS(procNode, 'procedimento')
      procedimentos.push({
        sequencial: parseInt(this.querySelectorNS(procNode, 'sequencialItem')?.textContent || '0'),
        dataExecucao: this.querySelectorNS(procNode, 'dataExecucao')?.textContent || null,
        codigoTabela: this.querySelectorNS(procedimentoNode, 'codigoTabela')?.textContent || '',
        codigoProcedimento: this.querySelectorNS(procedimentoNode, 'codigoProcedimento')?.textContent || '',
        descricaoProcedimento: this.querySelectorNS(procedimentoNode, 'descricaoProcedimento')?.textContent || '',
        quantidade: parseInt(this.querySelectorNS(procNode, 'quantidadeExecutada')?.textContent || '0'),
        valorUnitario: parseFloat(this.querySelectorNS(procNode, 'valorUnitario')?.textContent || '0'),
        valorTotal: parseFloat(this.querySelectorNS(procNode, 'valorTotal')?.textContent || '0')
      })
    })
    
    // Outras despesas
    const outrasDespesas = []
    const despesasNodes = guiaNode.querySelectorAll('despesa, ans\\:despesa, *|despesa')
    despesasNodes.forEach(despesaNode => {
      const servicosNode = this.querySelectorNS(despesaNode, 'servicosExecutados')
      outrasDespesas.push({
        sequencial: parseInt(this.querySelectorNS(despesaNode, 'sequencialItem')?.textContent || '0'),
        codigoDespesa: this.querySelectorNS(despesaNode, 'codigoDespesa')?.textContent || '',
        dataExecucao: this.querySelectorNS(servicosNode, 'dataExecucao')?.textContent || null,
        codigoTabela: this.querySelectorNS(servicosNode, 'codigoTabela')?.textContent || '',
        codigoProcedimento: this.querySelectorNS(servicosNode, 'codigoProcedimento')?.textContent || '',
        descricaoProcedimento: this.querySelectorNS(servicosNode, 'descricaoProcedimento')?.textContent || '',
        quantidade: parseInt(this.querySelectorNS(servicosNode, 'quantidadeExecutada')?.textContent || '0'),
        valorUnitario: parseFloat(this.querySelectorNS(servicosNode, 'valorUnitario')?.textContent || '0'),
        valorTotal: parseFloat(this.querySelectorNS(servicosNode, 'valorTotal')?.textContent || '0')
      })
    })
    
    // Extrair valor total
    let valorTotalGeral = 0
    const valorTotalNode = this.querySelectorNS(guiaNode, 'valorTotal')
    if (valorTotalNode) {
      valorTotalGeral = this.extractValor(valorTotalNode, 'valorTotalGeral')
    }
    
    if (valorTotalGeral === 0 && procedimentos.length > 0) {
      valorTotalGeral = procedimentos.reduce((sum, p) => sum + (p.valorTotal || 0), 0)
    }
    
    const valorProcedimentos = procedimentos.reduce((sum, p) => sum + (p.valorTotal || 0), 0)
    const valorDiarias = outrasDespesas.filter(d => d.codigoDespesa === '05').reduce((sum, d) => sum + (d.valorTotal || 0), 0)
    
    console.log(`Valor extraído para guia de internação ${numeroGuiaPrestador}:`, {
      valorTotalGeral,
      valorProcedimentos,
      valorDiarias,
      qtdProcedimentos: procedimentos.length
    })
    
    return {
      tenant_id: tenantId,
      conciliacao_id: conciliacaoId,
      unidade_id: unidadeId,
      convenio_id: convenioId,
      numero_lote: numeroLote,
      registro_ans: registroANS,
      numero_guia_prestador: numeroGuiaPrestador,
      numero_guia_operadora: numeroGuiaOperadora,
      numero_guia_solicitacao: numeroGuiaSolicitacaoInternacao,
      senha: senha,
      numero_carteira: numeroCarteira,
      atendimento_rn: atendimentoRN,
      data_autorizacao: dataAutorizacao,
      data_inicio_fat: dataInicioFaturamento,
      hora_inicio_fat: horaInicioFaturamento,
      data_final_fat: dataFinalFaturamento,
      hora_final_fat: horaFinalFaturamento,
      tipo_internacao: tipoInternacao,
      regime_internacao: regimeInternacao,
      carater_atendimento: caraterAtendimento,
      tipo_faturamento: tipoFaturamento,
      diagnostico: diagnostico,
      indicador_acidente: indicadorAcidente,
      motivo_encerramento: motivoEncerramento,
      codigo_prestador: codigoPrestador,
      procedimentos: procedimentos,
      outras_despesas: outrasDespesas,
      valor_procedimentos: valorProcedimentos,
      valor_diarias: valorDiarias,
      valor_taxas_alugueis: 0,
      valor_materiais: 0,
      valor_medicamentos: 0,
      valor_opme: 0,
      valor_gases_medicinais: 0,
      valor_informado_guia: valorTotalGeral,
      status_conciliacao: 'PENDENTE',
      created_at: new Date(),
      updated_at: new Date()
    }
  },
  
  async processarXML(xmlText, conciliacaoId, tenantId, unidadeId, convenioId) {
    const parser = new DOMParser()
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml')
    
    const parserError = xmlDoc.querySelector('parsererror')
    if (parserError) {
      throw new Error('Erro ao processar XML: formato inválido')
    }
    
    const cabecalho = this.extractCabecalho(xmlDoc)
    const { numeroLote } = this.extractLote(xmlDoc)
    
    const guiasSalvas = []
    
    const guiasSPSADT = xmlDoc.querySelectorAll('guiaSP-SADT, ans\\:guiaSP-SADT, *|guiaSP-SADT')
    const guiasInternacao = xmlDoc.querySelectorAll('guiaResumoInternacao, ans\\:guiaResumoInternacao, *|guiaResumoInternacao')
    
    console.log(`Encontradas ${guiasSPSADT.length} guias SP-SADT`)
    console.log(`Encontradas ${guiasInternacao.length} guias de Internação`)
    
    for (const guiaNode of guiasSPSADT) {
      const guiaData = this.extractGuiaSPSADT(guiaNode, conciliacaoId, tenantId, unidadeId, convenioId, numeroLote)
      console.log(`Salvando guia: ${guiaData.numero_guia_prestador}, Valor: ${guiaData.valor_informado_guia}`)
      
      const { data: guia, error } = await supabase
        .from('guias_tiss')
        .insert(guiaData)
        .select()
        .single()
      
      if (!error && guia) {
        guiasSalvas.push(guia)
        console.log(`✓ Guia salva: ${guia.numero_guia_prestador} - R$ ${guia.valor_informado_guia}`)
      } else {
        console.error('Erro ao salvar guia:', error)
      }
    }
    
    for (const guiaNode of guiasInternacao) {
      const guiaData = this.extractGuiaResumoInternacao(guiaNode, conciliacaoId, tenantId, unidadeId, convenioId, numeroLote)
      console.log(`Salvando guia internação: ${guiaData.numero_guia_prestador}, Valor: ${guiaData.valor_informado_guia}`)
      
      const { data: guia, error } = await supabase
        .from('guias_tiss')
        .insert(guiaData)
        .select()
        .single()
      
      if (!error && guia) {
        guiasSalvas.push(guia)
        console.log(`✓ Guia internação salva: ${guia.numero_guia_prestador} - R$ ${guia.valor_informado_guia}`)
      } else {
        console.error('Erro ao salvar guia internação:', error)
      }
    }
    
    const valorTotal = guiasSalvas.reduce((sum, g) => sum + (g.valor_informado_guia || 0), 0)
    
    console.log(`Resumo final: ${guiasSalvas.length} guias salvas, Valor total: R$ ${valorTotal.toFixed(2)}`)
    
    return {
      tipo: cabecalho.tipoTransacao,
      numeroLote,
      guias: guiasSalvas,
      totalGuias: guiasSalvas.length,
      valorTotal,
      cabecalho
    }
  }
}