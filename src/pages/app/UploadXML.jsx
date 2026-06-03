import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { 
  Upload, FileCode, X, CheckCircle, ArrowLeft,
  Loader, FileUp, AlertCircle, Building2, CreditCard,
  Eye, FileText, Hash, Calendar, Clock,
  Database, Save, List, Receipt, DollarSign,
  BarChart3, Activity, Check, RefreshCw, Info,
  Sparkles, Shield, Zap, Layers
} from 'lucide-react'

// =============================================
// FUNÇÃO PARA EXTRAIR TEXTO DE ELEMENTOS XML
// =============================================
const getElementText = (element, selector) => {
  if (!element) return ''
  
  let el = element.querySelector(selector)
  if (el) return el.textContent || ''
  
  el = element.querySelector(`ans\\:${selector}`)
  if (el) return el.textContent || ''
  
  el = element.querySelector(`*|${selector}`)
  if (el) return el.textContent || ''
  
  return ''
}

// =============================================
// FUNÇÃO PARA EXTRAIR TODOS OS ELEMENTOS POR NOME
// =============================================
const getElementsByLocalName = (element, name) => {
  const result = []
  if (!element) return result
  
  const search = (node) => {
    for (let i = 0; i < node.children.length; i++) {
      const child = node.children[i]
      const localName = child.localName || child.tagName
      if (localName === name || localName === `ans:${name}`) {
        result.push(child)
      }
      if (child.children && child.children.length > 0) {
        search(child)
      }
    }
  }
  
  search(element)
  return result
}

// =============================================
// FUNÇÃO PARA VERIFICAR E CRIAR TABELAS NECESSÁRIAS
// =============================================
const verificarTabelas = async () => {
  try {
    // Verificar se a tabela guias_tiss existe
    const { error: checkError } = await supabase
      .from('guias_tiss')
      .select('id')
      .limit(1)
    
    if (checkError && checkError.message.includes('does not exist')) {
      console.warn('⚠️ Tabela guias_tiss não existe. Criando...')
      
      // Criar tabela guias_tiss
      const { error: createError } = await supabase.rpc('create_guias_tiss_table')
      if (createError) {
        console.error('❌ Erro ao criar tabela guias_tiss:', createError)
        return false
      }
    }
    
    // Verificar se a tabela glosas existe
    const { error: checkGlosaError } = await supabase
      .from('glosas')
      .select('id')
      .limit(1)
    
    if (checkGlosaError && checkGlosaError.message.includes('does not exist')) {
      console.warn('⚠️ Tabela glosas não existe. Criando...')
      
      const { error: createError } = await supabase.rpc('create_glosas_table')
      if (createError) {
        console.error('❌ Erro ao criar tabela glosas:', createError)
      }
    }
    
    return true
  } catch (error) {
    console.error('❌ Erro ao verificar tabelas:', error)
    return false
  }
}

// =============================================
// FUNÇÃO PARA SALVAR GUIA INDIVIDUALMENTE
// =============================================
const salvarGuia = async (guiaData, conciliacaoId) => {
  try {
    console.log(`💾 Salvando guia: ${guiaData.numero_guia_prestador}`)
    
    // Verificar se já existe
    const { data: existingGuia, error: findError } = await supabase
      .from('guias_tiss')
      .select('id')
      .eq('numero_guia_prestador', guiaData.numero_guia_prestador)
      .eq('conciliacao_id', conciliacaoId)
      .maybeSingle()
    
    if (findError) {
      console.error(`❌ Erro ao buscar guia existente:`, findError)
      return null
    }
    
    let result
    if (existingGuia) {
      // Atualizar guia existente
      console.log(`   Atualizando guia existente ID: ${existingGuia.id}`)
      const { data, error } = await supabase
        .from('guias_tiss')
        .update({
          ...guiaData,
          updated_at: new Date().toISOString()
        })
        .eq('id', existingGuia.id)
        .select()
      
      if (error) {
        console.error(`❌ Erro ao atualizar guia:`, error)
        return null
      }
      result = data?.[0] || { ...guiaData, id: existingGuia.id }
      console.log(`   ✅ Guia atualizada com sucesso!`)
    } else {
      // Inserir nova guia
      console.log(`   Inserindo nova guia`)
      const { data, error } = await supabase
        .from('guias_tiss')
        .insert([{
          ...guiaData,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }])
        .select()
      
      if (error) {
        console.error(`❌ Erro ao inserir guia:`, error)
        return null
      }
      result = data?.[0]
      console.log(`   ✅ Guia inserida com sucesso! ID: ${result?.id}`)
    }
    
    return result
  } catch (error) {
    console.error(`❌ Erro exceção ao salvar guia:`, error)
    return null
  }
}

// =============================================
// FUNÇÃO PARA SALVAR GLOSA INDIVIDUALMENTE
// =============================================
const salvarGlosa = async (glosaData, conciliacaoId) => {
  try {
    const { data: existingGlosa, error: findError } = await supabase
      .from('glosas')
      .select('id')
      .eq('conciliacao_id', conciliacaoId)
      .eq('numero_guia_prestador', glosaData.numero_guia_prestador)
      .eq('sequencial_item', glosaData.sequencial_item || '')
      .maybeSingle()
    
    if (findError && !findError.message.includes('does not exist')) {
      console.error(`Erro ao buscar glosa:`, findError)
    }
    
    if (existingGlosa) {
      const { error } = await supabase
        .from('glosas')
        .update({
          ...glosaData,
          updated_at: new Date().toISOString()
        })
        .eq('id', existingGlosa.id)
      
      if (error) console.error(`Erro ao atualizar glosa:`, error)
    } else {
      const { error } = await supabase
        .from('glosas')
        .insert([{
          ...glosaData,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }])
      
      if (error) console.error(`Erro ao inserir glosa:`, error)
    }
  } catch (error) {
    console.error(`Erro exceção ao salvar glosa:`, error)
  }
}

// =============================================
// FUNÇÃO PARA PROCESSAR DEMONSTRATIVO_ANALISE_CONTA
// CORRIGIDA - COM LOGS DETALHADOS
// =============================================
const processarDemonstrativoAnaliseConta = async (xmlDoc, conciliacaoId, tenantId, unidadeId, convenioId) => {
  console.log('🚀 Iniciando processamento do XML...')
  console.log(`   conciliacaoId: ${conciliacaoId}`)
  console.log(`   tenantId: ${tenantId}`)
  console.log(`   unidadeId: ${unidadeId}`)
  console.log(`   convenioId: ${convenioId}`)
  
  // Verificar tabelas antes de começar
  await verificarTabelas()
  
  const guiasSalvas = []
  const todasGlosas = []
  const demonstrativosProcessados = []
  
  let totalInformadoGeral = 0
  let totalProcessadoGeral = 0
  let totalLiberadoGeral = 0
  let totalGlosaGeral = 0
  let primeiroProtocolo = ''
  let primeiroLote = ''
  
  // Buscar TODOS os demonstrativosAnaliseConta
  const demonstrativosElements = []
  const allElements = xmlDoc.getElementsByTagName('*')
  
  for (let i = 0; i < allElements.length; i++) {
    const el = allElements[i]
    const localName = el.localName || el.tagName
    if (localName === 'demonstrativoAnaliseConta' || localName === 'ans:demonstrativoAnaliseConta') {
      demonstrativosElements.push(el)
    }
  }
  
  // Se não encontrou, buscar dentro de operadoraParaPrestador -> demonstrativosRetorno
  if (demonstrativosElements.length === 0) {
    const operadoraParaPrestador = xmlDoc.querySelector('*|operadoraParaPrestador, ans\\:operadoraParaPrestador')
    if (operadoraParaPrestador) {
      const demonstrativosRetorno = operadoraParaPrestador.querySelector('*|demonstrativosRetorno, ans\\:demonstrativosRetorno')
      if (demonstrativosRetorno) {
        for (let i = 0; i < demonstrativosRetorno.children.length; i++) {
          const child = demonstrativosRetorno.children[i]
          if (child.localName === 'demonstrativoAnaliseConta' || child.localName === 'ans:demonstrativoAnaliseConta') {
            demonstrativosElements.push(child)
          }
        }
      }
    }
  }
  
  console.log(`📊 Total de demonstrativos encontrados: ${demonstrativosElements.length}`)
  
  if (demonstrativosElements.length === 0) {
    console.error('❌ Nenhum demonstrativo encontrado no XML!')
    return {
      guias: [],
      glosas: [],
      demonstrativos: [],
      totalDemonstrativos: 0,
      totalGuias: 0,
      totalGlosas: 0,
      valorTotalInformado: 0,
      valorTotalProcessado: 0,
      valorTotalLiberado: 0,
      valorTotalGlosa: 0,
      numeroProtocolo: '',
      numeroLote: ''
    }
  }
  
  // Para cada demonstrativo, processar suas guias
  for (let demoIndex = 0; demoIndex < demonstrativosElements.length; demoIndex++) {
    const demonstrativo = demonstrativosElements[demoIndex]
    
    console.log(`\n📋 Processando Demonstrativo ${demoIndex + 1}/${demonstrativosElements.length}`)
    
    // ===========================================
    // 1. EXTRAIR CABEÇALHO DO DEMONSTRATIVO
    // ===========================================
    let registroANS = ''
    let numeroDemonstrativo = ''
    let nomeOperadora = ''
    let dataEmissao = ''
    let cnpjOperadora = ''
    
    const cabecalho = demonstrativo.querySelector('*|cabecalhoDemonstrativo, ans\\:cabecalhoDemonstrativo, cabecalhoDemonstrativo')
    if (cabecalho) {
      registroANS = getElementText(cabecalho, 'registroANS')
      numeroDemonstrativo = getElementText(cabecalho, 'numeroDemonstrativo')
      nomeOperadora = getElementText(cabecalho, 'nomeOperadora')
      dataEmissao = getElementText(cabecalho, 'dataEmissao')
      cnpjOperadora = getElementText(cabecalho, 'numeroCNPJ')
    }
    
    console.log(`   Operadora: ${nomeOperadora}`)
    console.log(`   Nº Demonstrativo: ${numeroDemonstrativo}`)
    
    // ===========================================
    // 2. EXTRAIR DADOS DO PRESTADOR
    // ===========================================
    let codigoPrestadorOperadora = ''
    let cnes = ''
    
    const dadosPrestador = demonstrativo.querySelector('*|dadosPrestador, ans\\:dadosPrestador, dadosPrestador')
    if (dadosPrestador) {
      const dadosContratado = dadosPrestador.querySelector('*|dadosContratado, ans\\:dadosContratado, dadosContratado')
      if (dadosContratado) {
        codigoPrestadorOperadora = getElementText(dadosContratado, 'codigoPrestadorNaOperadora')
      }
      cnes = getElementText(dadosPrestador, 'CNES')
    }
    
    // ===========================================
    // 3. EXTRAIR DADOS DO PROTOCOLO
    // ===========================================
    let numeroProtocolo = ''
    let numeroLote = ''
    let dataProtocolo = ''
    let situacaoProtocolo = ''
    let valorInformadoProtocolo = 0
    let valorProcessadoProtocolo = 0
    let valorLiberadoProtocolo = 0
    let valorGlosaProtocolo = 0
    
    const dadosConta = demonstrativo.querySelector('*|dadosConta, ans\\:dadosConta, dadosConta')
    if (dadosConta) {
      const dadosProtocolo = dadosConta.querySelector('*|dadosProtocolo, ans\\:dadosProtocolo, dadosProtocolo')
      if (dadosProtocolo) {
        numeroProtocolo = getElementText(dadosProtocolo, 'numeroProtocolo')
        numeroLote = getElementText(dadosProtocolo, 'numeroLotePrestador')
        dataProtocolo = getElementText(dadosProtocolo, 'dataProtocolo')
        situacaoProtocolo = getElementText(dadosProtocolo, 'situacaoProtocolo')
        
        valorInformadoProtocolo = parseFloat(getElementText(dadosProtocolo, 'valorInformadoProtocolo') || '0')
        valorProcessadoProtocolo = parseFloat(getElementText(dadosProtocolo, 'valorProcessadoProtocolo') || '0')
        valorLiberadoProtocolo = parseFloat(getElementText(dadosProtocolo, 'valorLiberadoProtocolo') || '0')
        valorGlosaProtocolo = parseFloat(getElementText(dadosProtocolo, 'valorGlosaProtocolo') || '0')
        
        if (!primeiroProtocolo) primeiroProtocolo = numeroProtocolo
        if (!primeiroLote) primeiroLote = numeroLote
      }
    }
    
    // ===========================================
    // 4. EXTRAIR VALORES GERAIS DO DEMONSTRATIVO
    // ===========================================
    let valorInformadoGeralDemo = parseFloat(getElementText(demonstrativo, 'valorInformadoGeral') || '0')
    let valorProcessadoGeralDemo = parseFloat(getElementText(demonstrativo, 'valorProcessadoGeral') || '0')
    let valorLiberadoGeralDemo = parseFloat(getElementText(demonstrativo, 'valorLiberadoGeral') || '0')
    let valorGlosaGeralDemo = parseFloat(getElementText(demonstrativo, 'valorGlosaGeral') || '0')
    let observacao = getElementText(demonstrativo, 'observacao')
    
    // Se os valores gerais não foram encontrados, usar os valores do protocolo
    if (valorInformadoGeralDemo === 0) valorInformadoGeralDemo = valorInformadoProtocolo
    if (valorProcessadoGeralDemo === 0) valorProcessadoGeralDemo = valorProcessadoProtocolo
    if (valorLiberadoGeralDemo === 0) valorLiberadoGeralDemo = valorLiberadoProtocolo
    if (valorGlosaGeralDemo === 0) valorGlosaGeralDemo = valorGlosaProtocolo
    
    // Acumular totais gerais
    totalInformadoGeral += valorInformadoGeralDemo
    totalProcessadoGeral += valorProcessadoGeralDemo
    totalLiberadoGeral += valorLiberadoGeralDemo
    totalGlosaGeral += valorGlosaGeralDemo
    
    console.log(`   Valores do Demonstrativo: Informado=R$${valorInformadoGeralDemo} | Glosa=R$${valorGlosaGeralDemo}`)
    
    demonstrativosProcessados.push({
      registroANS,
      numeroDemonstrativo,
      nomeOperadora,
      valorInformado: valorInformadoGeralDemo,
      valorProcessado: valorProcessadoGeralDemo,
      valorLiberado: valorLiberadoGeralDemo,
      valorGlosa: valorGlosaGeralDemo,
      protocolo: numeroProtocolo,
      lote: numeroLote
    })
    
    // ===========================================
    // 5. BUSCAR TODAS AS GUIAS DO DEMONSTRATIVO
    // ===========================================
    const relacaoGuiasElements = getElementsByLocalName(demonstrativo, 'relacaoGuias')
    
    console.log(`   📄 Guias encontradas: ${relacaoGuiasElements.length}`)
    
    if (relacaoGuiasElements.length === 0) {
      console.warn(`   ⚠️ Nenhuma guia encontrada neste demonstrativo!`)
      continue
    }
    
    let totalInformadoGuiasDemo = 0
    let totalProcessadoGuiasDemo = 0
    let totalLiberadoGuiasDemo = 0
    let totalGlosaGuiasDemo = 0
    
    // ===========================================
    // 6. PROCESSAR CADA GUIA
    // ===========================================
    for (let guiaIdx = 0; guiaIdx < relacaoGuiasElements.length; guiaIdx++) {
      const guiaElement = relacaoGuiasElements[guiaIdx]
      
      // Dados básicos da guia
      let numeroGuiaPrestador = getElementText(guiaElement, 'numeroGuiaPrestador') || ''
      let numeroGuiaOperadora = getElementText(guiaElement, 'numeroGuiaOperadora') || ''
      let senha = getElementText(guiaElement, 'senha') || ''
      let nomeBeneficiario = getElementText(guiaElement, 'nomeBeneficiario') || ''
      let numeroCarteira = getElementText(guiaElement, 'numeroCarteira') || ''
      let dataInicioFat = getElementText(guiaElement, 'dataInicioFat') || ''
      let dataFimFat = getElementText(guiaElement, 'dataFimFat') || ''
      let situacaoGuia = getElementText(guiaElement, 'situacaoGuia') || ''
      
      // Valores da guia
      let valorInformadoGuia = parseFloat(getElementText(guiaElement, 'valorInformadoGuia') || '0')
      let valorProcessadoGuia = parseFloat(getElementText(guiaElement, 'valorProcessadoGuia') || '0')
      let valorLiberadoGuia = parseFloat(getElementText(guiaElement, 'valorLiberadoGuia') || '0')
      let valorGlosaGuia = parseFloat(getElementText(guiaElement, 'valorGlosaGuia') || '0')
      
      // Corrigir valores inconsistentes
      if (valorLiberadoGuia === 0 && valorGlosaGuia > 0 && valorInformadoGuia > 0) {
        valorLiberadoGuia = valorInformadoGuia - valorGlosaGuia
      }
      
      if (valorGlosaGuia === 0 && valorInformadoGuia > valorLiberadoGuia && valorLiberadoGuia > 0) {
        valorGlosaGuia = valorInformadoGuia - valorLiberadoGuia
      }
      
      // Acumular totais das guias
      totalInformadoGuiasDemo += valorInformadoGuia
      totalProcessadoGuiasDemo += valorProcessadoGuia
      totalLiberadoGuiasDemo += valorLiberadoGuia
      totalGlosaGuiasDemo += valorGlosaGuia
      
      // Verificar motivo de glosa
      let temMotivoGlosa = false
      let codigoGlosaGuia = ''
      let descricaoGlosaGuia = ''
      
      const motivoGlosaGuia = guiaElement.querySelector('*|motivoGlosaGuia, ans\\:motivoGlosaGuia, motivoGlosaGuia')
      if (motivoGlosaGuia) {
        temMotivoGlosa = true
        codigoGlosaGuia = getElementText(motivoGlosaGuia, 'codigoGlosa')
        descricaoGlosaGuia = getElementText(motivoGlosaGuia, 'descricaoGlosa')
      }
      
      const possuiGlosa = temMotivoGlosa || valorGlosaGuia > 0
      
      // Buscar detalhes da guia
      const detalhesGuias = getElementsByLocalName(guiaElement, 'detalhesGuia')
      
      console.log(`      Guia ${guiaIdx + 1}: ${numeroGuiaPrestador} | Informado: R$${valorInformadoGuia} | Glosa: R$${valorGlosaGuia}`)
      
      // Processar detalhes da guia (itens)
      const itensProcessados = []
      for (const detalheGuia of detalhesGuias) {
        const sequencialItem = getElementText(detalheGuia, 'sequencialItem')
        const dataRealizacao = getElementText(detalheGuia, 'dataRealizacao')
        
        let codigoTabela = ''
        let codigoProcedimento = ''
        let descricaoProcedimento = ''
        
        const procedimento = detalheGuia.querySelector('*|procedimento, ans\\:procedimento, procedimento')
        if (procedimento) {
          codigoTabela = getElementText(procedimento, 'codigoTabela')
          codigoProcedimento = getElementText(procedimento, 'codigoProcedimento')
          descricaoProcedimento = getElementText(procedimento, 'descricaoProcedimento')
        }
        
        const grauParticipacao = getElementText(detalheGuia, 'grauParticipacao')
        const valorInformadoItem = parseFloat(getElementText(detalheGuia, 'valorInformado') || '0')
        const quantidade = parseFloat(getElementText(detalheGuia, 'qtdExecutada') || '0')
        const valorProcessadoItem = parseFloat(getElementText(detalheGuia, 'valorProcessado') || '0')
        const valorLiberadoItem = parseFloat(getElementText(detalheGuia, 'valorLiberado') || '0')
        const valorGlosaItem = valorInformadoItem - valorLiberadoItem
        
        let codigoGlosaItem = ''
        let descricaoGlosaItem = ''
        let valorGlosaItemDetalhe = 0
        
        const relacaoGlosa = detalheGuia.querySelector('*|relacaoGlosa, ans\\:relacaoGlosa, relacaoGlosa')
        if (relacaoGlosa) {
          valorGlosaItemDetalhe = parseFloat(getElementText(relacaoGlosa, 'valorGlosa') || '0')
          codigoGlosaItem = getElementText(relacaoGlosa, 'tipoGlosa') || getElementText(relacaoGlosa, 'codigoGlosa')
          descricaoGlosaItem = getElementText(relacaoGlosa, 'descricaoGlosa') || ''
        }
        
        const valorGlosaFinal = valorGlosaItemDetalhe > 0 ? valorGlosaItemDetalhe : valorGlosaItem
        
        itensProcessados.push({
          sequencial: sequencialItem,
          dataRealizacao,
          procedimento: descricaoProcedimento,
          codigoTabela,
          codigoProcedimento,
          grauParticipacao,
          quantidade,
          valorInformado: valorInformadoItem,
          valorProcessado: valorProcessadoItem,
          valorLiberado: valorLiberadoItem,
          valorGlosa: valorGlosaFinal,
          codigoGlosa: codigoGlosaItem,
          descricaoGlosa: descricaoGlosaItem
        })
        
        // Criar glosa se houver valor
        if (valorGlosaFinal > 0 && numeroGuiaPrestador) {
          const glosaData = {
            tenant_id: tenantId,
            conciliacao_id: conciliacaoId,
            unidade_id: unidadeId,
            convenio_id: convenioId,
            numero_guia_prestador: numeroGuiaPrestador,
            numero_guia_operadora: numeroGuiaOperadora,
            sequencial_item: sequencialItem,
            codigo_tabela: codigoTabela,
            codigo_procedimento: codigoProcedimento,
            descricao_procedimento: descricaoProcedimento,
            quantidade: quantidade,
            valor_informado: valorInformadoItem,
            valor_processado: valorProcessadoItem,
            valor_liberado: valorLiberadoItem,
            valor_glosa: valorGlosaFinal,
            codigo_glosa: codigoGlosaItem,
            descricao_glosa: descricaoGlosaItem,
            data_realizacao: dataRealizacao,
            status: 'pendente'
          }
          todasGlosas.push(glosaData)
          await salvarGlosa(glosaData, conciliacaoId)
        }
      }
      
      // Status da conciliação
      let statusConciliacao = 'pendente'
      if (possuiGlosa) {
        statusConciliacao = 'com_glosa'
      } else if (valorLiberadoGuia < valorInformadoGuia && valorInformadoGuia > 0) {
        statusConciliacao = 'parcial'
      } else if (valorLiberadoGuia >= valorInformadoGuia && valorInformadoGuia > 0) {
        statusConciliacao = 'aprovada'
      }
      
      // Dados completos da guia
      const guiaData = {
        tenant_id: tenantId,
        conciliacao_id: conciliacaoId,
        unidade_id: unidadeId,
        convenio_id: convenioId,
        numero_guia_prestador: numeroGuiaPrestador,
        numero_guia_operadora: numeroGuiaOperadora,
        senha: senha,
        nome_beneficiario: nomeBeneficiario,
        numero_carteira: numeroCarteira,
        data_inicio_faturamento: dataInicioFat,
        data_fim_faturamento: dataFimFat,
        situacao_guia: situacaoGuia,
        valor_informado_guia: valorInformadoGuia,
        valor_processado_guia: valorProcessadoGuia,
        valor_liberado_guia: valorLiberadoGuia,
        valor_glosa_guia: valorGlosaGuia,
        status_conciliacao: statusConciliacao,
        protocolo: numeroProtocolo,
        numero_lote: numeroLote,
        registro_ans_operadora: registroANS,
        nome_operadora: nomeOperadora,
        cnpj_operadora: cnpjOperadora,
        numero_demonstrativo: numeroDemonstrativo,
        data_demonstrativo: dataEmissao,
        codigo_prestador_operadora: codigoPrestadorOperadora,
        cnes: cnes,
        itens_guia: itensProcessados
      }
      
      // Salvar guia no banco
      const guiaSalva = await salvarGuia(guiaData, conciliacaoId)
      if (guiaSalva) {
        guiasSalvas.push(guiaSalva)
      } else {
        console.error(`   ❌ Falha ao salvar guia ${numeroGuiaPrestador}`)
      }
      
      // Se tem glosa no nível da guia e não tem detalhes
      if (possuiGlosa && detalhesGuias.length === 0 && numeroGuiaPrestador && valorGlosaGuia > 0) {
        const glosaData = {
          tenant_id: tenantId,
          conciliacao_id: conciliacaoId,
          unidade_id: unidadeId,
          convenio_id: convenioId,
          numero_guia_prestador: numeroGuiaPrestador,
          numero_guia_operadora: numeroGuiaOperadora,
          valor_glosa: valorGlosaGuia,
          codigo_glosa: codigoGlosaGuia,
          descricao_glosa: descricaoGlosaGuia,
          status: 'pendente'
        }
        todasGlosas.push(glosaData)
        await salvarGlosa(glosaData, conciliacaoId)
      }
    }
    
    // Validação do demonstrativo
    console.log(`   🔍 Validação: Informado Guias=R$${totalInformadoGuiasDemo} | Demonstrativo=R$${valorInformadoGeralDemo}`)
  }
  
  console.log(`\n📊 RESUMO FINAL:`)
  console.log(`   Demonstrativos: ${demonstrativosElements.length}`)
  console.log(`   Guias salvas: ${guiasSalvas.length}`)
  console.log(`   Glosas salvas: ${todasGlosas.length}`)
  console.log(`   Valor Total Informado: R$ ${totalInformadoGeral.toFixed(2)}`)
  console.log(`   Valor Total Glosa: R$ ${totalGlosaGeral.toFixed(2)}`)
  
  return {
    guias: guiasSalvas,
    glosas: todasGlosas,
    demonstrativos: demonstrativosProcessados,
    totalDemonstrativos: demonstrativosElements.length,
    totalGuias: guiasSalvas.length,
    totalGlosas: todasGlosas.length,
    valorTotalInformado: totalInformadoGeral,
    valorTotalProcessado: totalProcessadoGeral,
    valorTotalLiberado: totalLiberadoGeral,
    valorTotalGlosa: totalGlosaGeral,
    numeroProtocolo: primeiroProtocolo,
    numeroLote: primeiroLote
  }
}

// =============================================
// FUNÇÃO PARA PARSEAR XML (PREVIEW)
// =============================================
const parseXML = (xmlText) => {
  const parser = new DOMParser()
  const xmlDoc = parser.parseFromString(xmlText, 'text/xml')
  
  const parseError = xmlDoc.querySelector('parsererror')
  if (parseError) {
    throw new Error('Erro ao parsear XML: ' + parseError.textContent)
  }
  
  let tipoTransacao = ''
  const allElements = xmlDoc.getElementsByTagName('*')
  for (let i = 0; i < allElements.length; i++) {
    if (allElements[i].localName === 'tipoTransacao' || allElements[i].tagName === 'tipoTransacao') {
      tipoTransacao = allElements[i].textContent
      break
    }
  }
  
  let dados = {
    tipo: tipoTransacao,
    numeroLote: '',
    numeroProtocolo: '',
    dataEnvio: '',
    valorTotal: 0,
    valorTotalGlosa: 0,
    guias: [],
    demonstrativos: []
  }
  
  if (tipoTransacao === 'DEMONSTRATIVO_ANALISE_CONTA') {
    // Buscar todos os demonstrativos
    const demonstrativos = []
    for (let i = 0; i < allElements.length; i++) {
      const el = allElements[i]
      const localName = el.localName || el.tagName
      if (localName === 'demonstrativoAnaliseConta' || localName === 'ans:demonstrativoAnaliseConta') {
        demonstrativos.push(el)
      }
    }
    
    if (demonstrativos.length === 0) {
      const demonstrativosRetorno = xmlDoc.querySelector('*|demonstrativosRetorno, ans\\:demonstrativosRetorno')
      if (demonstrativosRetorno) {
        for (let i = 0; i < demonstrativosRetorno.children.length; i++) {
          const child = demonstrativosRetorno.children[i]
          if (child.localName === 'demonstrativoAnaliseConta' || child.localName === 'ans:demonstrativoAnaliseConta') {
            demonstrativos.push(child)
          }
        }
      }
    }
    
    let totalGeralInformado = 0
    let totalGeralGlosa = 0
    
    for (let idx = 0; idx < demonstrativos.length; idx++) {
      const demo = demonstrativos[idx]
      
      let registroANS = ''
      let nomeOperadora = ''
      let numeroDemonstrativo = ''
      let dataEmissao = ''
      
      const cabecalho = demo.querySelector('*|cabecalhoDemonstrativo, ans\\:cabecalhoDemonstrativo')
      if (cabecalho) {
        registroANS = getElementText(cabecalho, 'registroANS')
        nomeOperadora = getElementText(cabecalho, 'nomeOperadora')
        numeroDemonstrativo = getElementText(cabecalho, 'numeroDemonstrativo')
        dataEmissao = getElementText(cabecalho, 'dataEmissao')
      }
      
      let valorInformadoGeral = parseFloat(getElementText(demo, 'valorInformadoGeral') || '0')
      let valorGlosaGeral = parseFloat(getElementText(demo, 'valorGlosaGeral') || '0')
      
      const guiasDoDemo = []
      const relacaoGuiasNodes = getElementsByLocalName(demo, 'relacaoGuias')
      
      for (const guiaEl of relacaoGuiasNodes) {
        const guiaNumero = getElementText(guiaEl, 'numeroGuiaPrestador')
        const guiaValor = parseFloat(getElementText(guiaEl, 'valorInformadoGuia') || '0')
        const guiaGlosa = parseFloat(getElementText(guiaEl, 'valorGlosaGuia') || '0')
        
        if (guiaNumero) {
          guiasDoDemo.push({
            numeroGuia: guiaNumero,
            valorTotal: guiaValor,
            valorGlosa: guiaGlosa,
            beneficiario: getElementText(guiaEl, 'nomeBeneficiario'),
            carteira: getElementText(guiaEl, 'numeroCarteira'),
            senha: getElementText(guiaEl, 'senha')
          })
          totalGeralInformado += guiaValor
          totalGeralGlosa += guiaGlosa
        }
      }
      
      dados.demonstrativos.push({
        registroANS,
        nomeOperadora,
        numeroDemonstrativo,
        dataEmissao,
        valorInformado: valorInformadoGeral,
        valorGlosa: valorGlosaGeral,
        totalGuias: guiasDoDemo.length,
        guias: guiasDoDemo
      })
      
      if (idx === 0) {
        dados.registroANS = registroANS
        dados.nomeOperadora = nomeOperadora
        dados.numeroDemonstrativo = numeroDemonstrativo
        dados.dataEnvio = dataEmissao
        dados.guias = guiasDoDemo
      }
    }
    
    dados.valorTotal = totalGeralInformado
    dados.valorTotalGlosa = totalGeralGlosa
    
    const primeiroDemonstrativo = demonstrativos[0]
    if (primeiroDemonstrativo) {
      const dadosConta = primeiroDemonstrativo.querySelector('*|dadosConta, ans\\:dadosConta')
      if (dadosConta) {
        const dadosProtocolo = dadosConta.querySelector('*|dadosProtocolo, ans\\:dadosProtocolo')
        if (dadosProtocolo) {
          dados.numeroLote = getElementText(dadosProtocolo, 'numeroLotePrestador')
          dados.numeroProtocolo = getElementText(dadosProtocolo, 'numeroProtocolo')
        }
      }
    }
  }
  
  return dados
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function UploadXML() {
  const { id } = useParams()
  const navigate = useNavigate()
  const fileInputRef = useRef(null)
  
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [conciliacao, setConciliacao] = useState(null)
  const [arquivo, setArquivo] = useState(null)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploaded, setUploaded] = useState(false)
  const [xmlPreview, setXmlPreview] = useState(null)
  const [showPreview, setShowPreview] = useState(false)
  const [guiasSalvas, setGuiasSalvas] = useState([])
  const [glosasSalvas, setGlosasSalvas] = useState([])
  const [demonstrativosSalvos, setDemonstrativosSalvos] = useState([])
  const [processStats, setProcessStats] = useState({
    totalDemonstrativos: 0,
    totalGuias: 0,
    totalGlosas: 0,
    valorTotalInformado: 0,
    valorTotalProcessado: 0,
    valorTotalLiberado: 0,
    valorTotalGlosa: 0,
    protocolo: '',
    lote: ''
  })
  const [processingError, setProcessingError] = useState(null)
  const [processLogs, setProcessLogs] = useState([])

  useEffect(() => {
    carregarConciliacao()
  }, [id])

  const carregarConciliacao = async () => {
    try {
      const { data } = await supabase
        .from('conciliacoes')
        .select('*, unidades(nome), convenios(nome)')
        .eq('id', id)
        .single()
      setConciliacao(data)
    } catch (error) {
      console.error('Erro ao carregar:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleFileChange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    
    if (!file.name.toLowerCase().endsWith('.xml')) {
      alert('Por favor, selecione um arquivo XML válido')
      return
    }
    
    setArquivo(file)
    setProcessingError(null)
    
    try {
      const text = await file.text()
      const dados = parseXML(text)
      setXmlPreview(dados)
      setShowPreview(true)
    } catch (error) {
      console.error('Erro ao ler XML:', error)
      setProcessingError('Erro ao ler arquivo XML: ' + error.message)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!arquivo) {
      alert('Selecione um arquivo XML')
      return
    }

    setSaving(true)
    setUploadProgress(0)
    setProcessingError(null)
    setProcessLogs([])
    
    const addLog = (message, type = 'info') => {
      console.log(message)
      setProcessLogs(prev => [...prev, { message, type, timestamp: new Date().toLocaleTimeString() }])
    }
    
    try {
      addLog('📄 Lendo arquivo XML...')
      const xmlText = await arquivo.text()
      
      addLog('🔍 Parseando XML...')
      const parser = new DOMParser()
      const xmlDoc = parser.parseFromString(xmlText, 'text/xml')
      
      const parseError = xmlDoc.querySelector('parsererror')
      if (parseError) {
        throw new Error('Erro ao parsear XML: ' + parseError.textContent)
      }
      
      let tipoTransacao = ''
      const allElements = xmlDoc.getElementsByTagName('*')
      for (let i = 0; i < allElements.length; i++) {
        if (allElements[i].localName === 'tipoTransacao' || allElements[i].tagName === 'tipoTransacao') {
          tipoTransacao = allElements[i].textContent
          break
        }
      }
      
      addLog(`📋 Tipo de transação: ${tipoTransacao}`)
      
      let resultado
      
      if (tipoTransacao === 'DEMONSTRATIVO_ANALISE_CONTA') {
        addLog('🔄 Processando demonstrativo de análise de conta...')
        resultado = await processarDemonstrativoAnaliseConta(
          xmlDoc,
          id,
          conciliacao.tenant_id,
          conciliacao.unidade_id,
          conciliacao.convenio_id
        )
      } else {
        addLog(`⚠️ Tipo de transação não suportado para processamento automático: ${tipoTransacao}`)
        const dados = parseXML(xmlText)
        resultado = {
          guias: [],
          glosas: [],
          demonstrativos: [],
          totalDemonstrativos: 0,
          totalGuias: dados.guias.length,
          totalGlosas: 0,
          valorTotalInformado: dados.valorTotal,
          valorTotalProcessado: dados.valorTotal,
          valorTotalLiberado: dados.valorTotal,
          valorTotalGlosa: 0,
          numeroProtocolo: dados.numeroProtocolo,
          numeroLote: dados.numeroLote
        }
      }
      
      setUploadProgress(100)
      setGuiasSalvas(resultado.guias || [])
      setGlosasSalvas(resultado.glosas || [])
      setDemonstrativosSalvos(resultado.demonstrativos || [])
      setProcessStats({
        totalDemonstrativos: resultado.totalDemonstrativos || 0,
        totalGuias: resultado.totalGuias,
        totalGlosas: resultado.totalGlosas,
        valorTotalInformado: resultado.valorTotalInformado || 0,
        valorTotalProcessado: resultado.valorTotalProcessado || 0,
        valorTotalLiberado: resultado.valorTotalLiberado || 0,
        valorTotalGlosa: resultado.valorTotalGlosa || 0,
        protocolo: resultado.numeroProtocolo || '',
        lote: resultado.numeroLote || ''
      })
      
      addLog(`✅ Processamento concluído! ${resultado.totalGuias} guias e ${resultado.totalGlosas} glosas salvas.`)
      
      const metadata = conciliacao.metadata || {}
      metadata.xml_processado = {
        tipo: tipoTransacao,
        numero_lote: resultado.numeroLote,
        numero_protocolo: resultado.numeroProtocolo,
        total_demonstrativos: resultado.totalDemonstrativos,
        total_guias: resultado.totalGuias,
        total_glosas: resultado.totalGlosas,
        valor_informado: resultado.valorTotalInformado,
        valor_processado: resultado.valorTotalProcessado,
        valor_liberado: resultado.valorTotalLiberado,
        valor_glosa: resultado.valorTotalGlosa,
        data_processamento: new Date().toISOString(),
        status: 'processado'
      }
      
      addLog('💾 Salvando arquivo no storage...')
      const fileName = `${conciliacao.tenant_id}/xmls/${Date.now()}_${arquivo.name}`
      
      const { error: uploadError } = await supabase.storage
        .from('anexos')
        .upload(fileName, arquivo, { cacheControl: '3600', upsert: false })
      
      if (uploadError) throw uploadError
      
      const { data: { publicUrl } } = supabase.storage
        .from('anexos')
        .getPublicUrl(fileName)
      
      addLog('📝 Atualizando conciliação...')
      await supabase
        .from('conciliacoes')
        .update({ 
          arquivo_xml_url: publicUrl,
          metadata,
          valor_cobrado: resultado.valorTotalInformado || conciliacao.valor_cobrado,
          valor_glosa: resultado.valorTotalGlosa || conciliacao.valor_glosa,
          protocolo: resultado.numeroProtocolo || conciliacao.protocolo,
          status: resultado.totalGuias > 0 ? 'processada' : conciliacao.status,
          updated_at: new Date().toISOString()
        })
        .eq('id', id)
      
      await supabase.from('anexos').insert({
        tenant_id: conciliacao.tenant_id,
        conciliacao_id: id,
        categoria: 'xml',
        nome: arquivo.name,
        descricao: `${tipoTransacao} - ${resultado.totalGuias} guia(s), ${resultado.totalGlosas} glosa(s)`,
        url: publicUrl,
        tipo: arquivo.type,
        tamanho: arquivo.size
      })
      
      setUploaded(true)
      
      const mensagem = `XML processado com sucesso!\n\n` +
        `Tipo: ${tipoTransacao}\n` +
        `Demonstrativos: ${resultado.totalDemonstrativos || 1}\n` +
        `Total de guias: ${resultado.totalGuias}\n` +
        `Total de glosas: ${resultado.totalGlosas}\n` +
        `Valor Informado: R$ ${(resultado.valorTotalInformado || 0).toFixed(2)}\n` +
        `Valor Processado: R$ ${(resultado.valorTotalProcessado || 0).toFixed(2)}\n` +
        `Valor Liberado: R$ ${(resultado.valorTotalLiberado || 0).toFixed(2)}\n` +
        `Valor Glosa: R$ ${(resultado.valorTotalGlosa || 0).toFixed(2)}`
      
      alert(mensagem)
      
      setTimeout(() => {
        navigate(`/conciliacao/guias/${id}`)
      }, 2000)
      
    } catch (error) {
      console.error('❌ Erro ao processar:', error)
      setProcessingError(error.message)
      addLog(`❌ ERRO: ${error.message}`, 'error')
      alert('Erro ao processar arquivo XML: ' + error.message)
    } finally {
      setSaving(false)
    }
  }

  const handleDragOver = (e) => {
    e.preventDefault()
  }

  const handleDrop = (e) => {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file && file.name.endsWith('.xml')) {
      setArquivo(file)
      const reader = new FileReader()
      reader.onload = (event) => {
        const dados = parseXML(event.target.result)
        setXmlPreview(dados)
        setShowPreview(true)
      }
      reader.readAsText(file)
    } else {
      alert('Por favor, selecione um arquivo XML válido')
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gradient-to-br from-gray-50 to-gray-100">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-sky-600"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <div className="bg-white border-b border-gray-100 px-6 py-4 sticky top-0 z-10 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/conciliacao" className="p-1.5 hover:bg-gray-100 rounded-lg transition">
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-sky-700 to-indigo-700 bg-clip-text text-transparent flex items-center gap-2">
                <div className="p-2 bg-gradient-to-r from-sky-500 to-indigo-500 rounded-xl shadow-md">
                  <FileUp className="w-5 h-5 text-white" />
                </div>
                Upload de XML TISS
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                Conciliação: {conciliacao?.numero_lote} • {conciliacao?.unidades?.nome}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button 
              onClick={carregarConciliacao}
              className="p-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition shadow-sm"
              title="Recarregar"
            >
              <RefreshCw className="w-4 h-4 text-gray-600" />
            </button>
          </div>
        </div>
      </div>

      <div className="p-6">
        <div className="max-w-4xl mx-auto">
          {/* Cards de Informações */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-sky-100 rounded-xl">
                  <Building2 className="w-5 h-5 text-sky-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500">Unidade</p>
                  <p className="font-semibold text-gray-900">{conciliacao?.unidades?.nome || 'N/A'}</p>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-100 rounded-xl">
                  <CreditCard className="w-5 h-5 text-purple-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500">Convênio</p>
                  <p className="font-semibold text-gray-900">{conciliacao?.convenios?.nome || 'N/A'}</p>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-emerald-100 rounded-xl">
                  <Hash className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500">Pré-Nota</p>
                  <p className="font-semibold text-gray-900">{conciliacao?.numero_lote || 'N/A'}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Área de Upload */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white">
              <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                <Upload className="w-5 h-5 text-sky-600" />
                Envio de Arquivo XML
              </h2>
              <p className="text-sm text-gray-500 mt-1">Selecione um arquivo XML no padrão TISS para processamento</p>
            </div>
            
            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              <div>
                <div 
                  className={`border-2 border-dashed rounded-xl p-10 text-center transition-all ${
                    arquivo ? 'border-emerald-300 bg-emerald-50/30' : 'border-gray-200 hover:border-sky-300 bg-gray-50/30 hover:bg-gray-50'
                  }`}
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                >
                  {uploaded ? (
                    <div className="text-emerald-600">
                      <CheckCircle className="w-16 h-16 mx-auto mb-3 text-emerald-500" />
                      <p className="font-semibold text-lg">Arquivo processado com sucesso!</p>
                      <p className="text-sm mt-1">{processStats.totalDemonstrativos} demonstrativos, {guiasSalvas.length} guias e {glosasSalvas.length} glosas salvas</p>
                      <p className="text-sm text-gray-500 mt-2">Redirecionando para lista de guias...</p>
                    </div>
                  ) : (
                    <>
                      <FileCode className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-600 mb-2 font-medium">
                        {arquivo ? arquivo.name : 'Clique para selecionar ou arraste um arquivo XML'}
                      </p>
                      <p className="text-xs text-gray-400 mb-4">
                        Formatos aceitos: DEMONSTRATIVO_ANALISE_CONTA, ENVIO_LOTE_GUIAS, PROTOCOLO_RECEBIMENTO
                      </p>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".xml,text/xml,application/xml"
                        onChange={handleFileChange}
                        className="hidden"
                        id="xml-upload"
                      />
                      <label 
                        htmlFor="xml-upload" 
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl cursor-pointer hover:from-sky-600 hover:to-indigo-600 transition shadow-md font-medium"
                      >
                        <FileCode className="w-4 h-4" />
                        Selecionar Arquivo
                      </label>
                      {arquivo && (
                        <>
                          <button
                            type="button"
                            onClick={() => { setArquivo(null); setXmlPreview(null); setShowPreview(false); setProcessingError(null) }}
                            className="ml-3 px-5 py-2.5 border border-gray-200 rounded-xl hover:bg-gray-50 transition font-medium"
                          >
                            Remover
                          </button>
                          {xmlPreview && (
                            <button
                              type="button"
                              onClick={() => setShowPreview(true)}
                              className="ml-3 px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl hover:from-emerald-600 hover:to-teal-600 transition shadow-md font-medium"
                            >
                              <Eye className="w-4 h-4 inline mr-1" /> Preview
                            </button>
                          )}
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>

              {uploadProgress > 0 && uploadProgress < 100 && (
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Processando arquivo...</span>
                    <span className="font-medium text-sky-600">{Math.round(uploadProgress)}%</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <div 
                      className="bg-gradient-to-r from-sky-500 to-indigo-500 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Logs de Processamento */}
              {processLogs.length > 0 && (
                <div className="bg-gray-900 rounded-xl p-4 font-mono text-xs overflow-auto max-h-64">
                  {processLogs.map((log, idx) => (
                    <div key={idx} className={`${log.type === 'error' ? 'text-red-400' : 'text-green-400'} mb-1`}>
                      <span className="text-gray-500">[{log.timestamp}]</span> {log.message}
                    </div>
                  ))}
                </div>
              )}

              {processingError && (
                <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-sm flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
                  <span>{processingError}</span>
                </div>
              )}

              {/* Informação sobre processamento */}
              <div className="p-5 bg-gradient-to-r from-sky-50 to-indigo-50 rounded-xl border border-sky-100">
                <div className="flex items-start gap-4">
                  <div className="p-2 bg-white rounded-xl shadow-sm">
                    <Sparkles className="w-5 h-5 text-sky-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900">Processamento Automático Completo</p>
                    <p className="text-sm text-gray-600 mt-1">
                      O sistema irá processar o XML e extrair automaticamente:
                    </p>
                    <ul className="text-sm text-gray-600 mt-3 space-y-1.5">
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-500" />
                        Múltiplos demonstrativos (quando houver)
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-500" />
                        Todas as guias TISS com seus valores
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-500" />
                        Valores totais (Informado, Processado, Liberado, Glosa)
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-500" />
                        Glosas individuais por procedimento
                      </li>
                    </ul>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <Link 
                  to="/conciliacao" 
                  className="px-5 py-2.5 border border-gray-200 rounded-xl hover:bg-gray-50 text-gray-700 transition font-medium"
                >
                  Cancelar
                </Link>
                <button
                  type="submit"
                  disabled={saving || !arquivo || uploaded}
                  className="px-6 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl hover:from-emerald-600 hover:to-teal-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition shadow-md font-medium"
                >
                  {saving ? (
                    <>
                      <Loader className="w-4 h-4 animate-spin" />
                      Processando...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      Processar e Salvar
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Estatísticas após processamento */}
          {guiasSalvas.length > 0 && (
            <div className="mt-6 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white">
                <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-emerald-600" />
                  Resumo do Processamento
                </h3>
              </div>
              <div className="p-6">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-sky-50 rounded-xl p-4 text-center border border-sky-100">
                    <Layers className="w-6 h-6 text-sky-600 mx-auto mb-2" />
                    <p className="text-2xl font-bold text-sky-700">{processStats.totalDemonstrativos}</p>
                    <p className="text-xs text-gray-600">Demonstrativos</p>
                  </div>
                  <div className="bg-indigo-50 rounded-xl p-4 text-center border border-indigo-100">
                    <FileText className="w-6 h-6 text-indigo-600 mx-auto mb-2" />
                    <p className="text-2xl font-bold text-indigo-700">{processStats.totalGuias}</p>
                    <p className="text-xs text-gray-600">Guias Processadas</p>
                  </div>
                  <div className="bg-amber-50 rounded-xl p-4 text-center border border-amber-100">
                    <AlertCircle className="w-6 h-6 text-amber-600 mx-auto mb-2" />
                    <p className="text-2xl font-bold text-amber-700">{processStats.totalGlosas}</p>
                    <p className="text-xs text-gray-600">Glosas Identificadas</p>
                  </div>
                  <div className="bg-rose-50 rounded-xl p-4 text-center border border-rose-100">
                    <DollarSign className="w-6 h-6 text-rose-600 mx-auto mb-2" />
                    <p className="text-xl font-bold text-rose-700">R$ {processStats.valorTotalGlosa.toFixed(2)}</p>
                    <p className="text-xs text-gray-600">Valor Total Glosa</p>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                  <div className="bg-emerald-50 rounded-xl p-3 text-center border border-emerald-100">
                    <p className="text-xs text-gray-500">Valor Informado</p>
                    <p className="text-lg font-bold text-emerald-700">R$ {processStats.valorTotalInformado.toFixed(2)}</p>
                  </div>
                  <div className="bg-blue-50 rounded-xl p-3 text-center border border-blue-100">
                    <p className="text-xs text-gray-500">Valor Processado</p>
                    <p className="text-lg font-bold text-blue-700">R$ {processStats.valorTotalProcessado.toFixed(2)}</p>
                  </div>
                  <div className="bg-teal-50 rounded-xl p-3 text-center border border-teal-100">
                    <p className="text-xs text-gray-500">Valor Liberado</p>
                    <p className="text-lg font-bold text-teal-700">R$ {processStats.valorTotalLiberado.toFixed(2)}</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal de Preview do XML */}
      {showPreview && xmlPreview && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[85vh] overflow-hidden mx-4 animate-scaleIn">
            <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-sky-500 to-indigo-500">
              <div>
                <h3 className="font-bold text-xl text-white flex items-center gap-2">
                  <FileCode className="w-5 h-5" />
                  Preview do XML
                </h3>
                <p className="text-white/80 text-sm mt-1">Tipo: {xmlPreview.tipo || 'Não identificado'}</p>
              </div>
              <button onClick={() => setShowPreview(false)} className="p-1.5 hover:bg-white/20 rounded-xl transition">
                <X className="w-5 h-5 text-white" />
              </button>
            </div>
            
            <div className="overflow-y-auto max-h-[calc(85vh-100px)]">
              <div className="p-5 bg-gradient-to-r from-gray-50 to-white border-b">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {xmlPreview.numeroLote && (
                    <div className="bg-white p-3 rounded-xl border border-gray-100 shadow-sm">
                      <p className="text-xs text-gray-500">Número do Lote</p>
                      <p className="font-mono font-medium text-gray-900 text-sm">{xmlPreview.numeroLote}</p>
                    </div>
                  )}
                  {xmlPreview.numeroProtocolo && (
                    <div className="bg-white p-3 rounded-xl border border-gray-100 shadow-sm">
                      <p className="text-xs text-gray-500">Protocolo</p>
                      <p className="font-mono font-medium text-emerald-600 text-sm">{xmlPreview.numeroProtocolo}</p>
                    </div>
                  )}
                </div>
                
                {xmlPreview.nomeOperadora && (
                  <div className="mt-4 p-3 bg-sky-50 rounded-xl border border-sky-100">
                    <p className="text-xs text-gray-500">Operadora</p>
                    <p className="font-medium text-gray-900">{xmlPreview.nomeOperadora}</p>
                  </div>
                )}
                
                {xmlPreview.valorTotal > 0 && (
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <div className="bg-emerald-50 rounded-xl p-3 text-center">
                      <p className="text-xs text-gray-500">Valor Total Informado</p>
                      <p className="text-xl font-bold text-emerald-700">R$ {xmlPreview.valorTotal.toFixed(2)}</p>
                    </div>
                    {xmlPreview.valorTotalGlosa > 0 && (
                      <div className="bg-rose-50 rounded-xl p-3 text-center">
                        <p className="text-xs text-gray-500">Valor Total Glosa</p>
                        <p className="text-xl font-bold text-rose-700">R$ {xmlPreview.valorTotalGlosa.toFixed(2)}</p>
                      </div>
                    )}
                  </div>
                )}
                
                {/* Demonstrativos */}
                {xmlPreview.demonstrativos && xmlPreview.demonstrativos.length > 0 && (
                  <div className="mt-4">
                    <p className="text-sm font-semibold text-gray-700 mb-2">📋 Demonstrativos ({xmlPreview.demonstrativos.length})</p>
                    <div className="space-y-2">
                      {xmlPreview.demonstrativos.map((demo, idx) => (
                        <div key={idx} className="bg-gray-50 rounded-lg p-3 text-sm border border-gray-100">
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-medium text-gray-800">{demo.nomeOperadora}</p>
                              <p className="text-xs text-gray-500">Nº {demo.numeroDemonstrativo}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-sm font-semibold text-emerald-600">R$ {demo.valorInformado?.toFixed(2)}</p>
                              {demo.valorGlosa > 0 && (
                                <p className="text-xs text-rose-600">Glosa: R$ {demo.valorGlosa.toFixed(2)}</p>
                              )}
                            </div>
                          </div>
                          <p className="text-xs text-gray-400 mt-1">{demo.totalGuias} guias</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              
              {/* Lista de Guias */}
              {xmlPreview.guias && xmlPreview.guias.length > 0 && (
                <div className="p-5">
                  <h4 className="font-semibold text-gray-900 flex items-center gap-2 mb-4">
                    <List className="w-5 h-5 text-sky-600" />
                    Guias ({xmlPreview.guias.length})
                  </h4>
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {xmlPreview.guias.slice(0, 10).map((guia, idx) => (
                      <div key={idx} className="border border-gray-100 rounded-xl p-4 hover:bg-gray-50 transition">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-medium text-gray-900">{guia.numeroGuia}</p>
                            {guia.beneficiario && (
                              <p className="text-sm text-gray-600 mt-1">Beneficiário: {guia.beneficiario}</p>
                            )}
                          </div>
                          <div className="text-right">
                            <p className="text-lg font-bold text-emerald-600">R$ {guia.valorTotal.toFixed(2)}</p>
                            {guia.valorGlosa > 0 && (
                              <p className="text-xs text-rose-600">Glosa: R$ {guia.valorGlosa.toFixed(2)}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                    {xmlPreview.guias.length > 10 && (
                      <p className="text-center text-sm text-gray-400 py-2">+ {xmlPreview.guias.length - 10} guias adicionais</p>
                    )}
                  </div>
                </div>
              )}
            </div>
            
            <div className="p-5 border-t bg-gray-50 flex justify-end gap-3 rounded-b-2xl">
              <button onClick={() => setShowPreview(false)} className="px-5 py-2.5 border border-gray-200 rounded-xl hover:bg-white text-gray-700 transition font-medium">
                Fechar
              </button>
              <button 
                onClick={() => {
                  setShowPreview(false)
                  if (arquivo && !uploaded) {
                    const form = document.querySelector('form')
                    if (form) {
                      const submitEvent = new Event('submit', { bubbles: true, cancelable: true })
                      form.dispatchEvent(submitEvent)
                    }
                  }
                }}
                className="px-6 py-2.5 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl hover:from-sky-600 hover:to-indigo-600 transition shadow-md font-medium"
              >
                <CheckCircle className="w-4 h-4 inline mr-2" />
                Processar Agora
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        
        @keyframes scaleIn {
          from { 
            opacity: 0;
            transform: scale(0.95);
          }
          to { 
            opacity: 1;
            transform: scale(1);
          }
        }
        
        .animate-fadeIn {
          animation: fadeIn 0.2s ease-out;
        }
        
        .animate-scaleIn {
          animation: scaleIn 0.2s ease-out;
        }
      `}</style>
    </div>
  )
}
