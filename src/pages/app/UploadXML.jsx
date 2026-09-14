import { swalInfo } from '../../lib/swal'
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
// FUNÇÃO PARA EXTRAIR DADOS DO PRESTADOR
// =============================================
const extractPrestadorData = (xmlDoc) => {
  let codigoPrestador = ''
  
  // Tentar buscar de várias formas possíveis no XML
  const allElements = xmlDoc.getElementsByTagName('*')
  
  for (let i = 0; i < allElements.length; i++) {
    const el = allElements[i]
    const localName = el.localName || el.tagName
    
    // Buscar em dadosPrestador
    if (localName === 'dadosPrestador' || localName === 'ans:dadosPrestador') {
      codigoPrestador = getElementText(el, 'codigoPrestador') || 
                       getElementText(el, 'codigoPrestadorNaOperadora') ||
                       getElementText(el, 'numeroRegistroAns') ||
                       ''
      if (codigoPrestador) break
    }
    
    // Buscar em dadosComplementaresPrestador
    if (localName === 'dadosComplementaresPrestador' || localName === 'ans:dadosComplementaresPrestador') {
      codigoPrestador = getElementText(el, 'codigoPrestador') || ''
      if (codigoPrestador) break
    }
    
    // Buscar em prestadorParaOperadora
    if (localName === 'prestadorParaOperadora' || localName === 'ans:prestadorParaOperadora') {
      const dadosPrestador = el.querySelector('*|dadosPrestador, ans\\:dadosPrestador, dadosPrestador')
      if (dadosPrestador) {
        codigoPrestador = getElementText(dadosPrestador, 'codigoPrestador') || 
                         getElementText(dadosPrestador, 'codigoPrestadorNaOperadora') || ''
        if (codigoPrestador) break
      }
    }
    
    // Buscar em operadoraParaPrestador
    if (localName === 'operadoraParaPrestador' || localName === 'ans:operadoraParaPrestador') {
      const dadosPrestador = el.querySelector('*|dadosPrestador, ans\\:dadosPrestador, dadosPrestador')
      if (dadosPrestador) {
        codigoPrestador = getElementText(dadosPrestador, 'codigoPrestador') || 
                         getElementText(dadosPrestador, 'codigoPrestadorNaOperadora') || ''
        if (codigoPrestador) break
      }
    }
    
    // Buscar diretamente como elemento filho
    if (localName === 'codigoPrestador' || localName === 'codigoPrestadorNaOperadora') {
      codigoPrestador = el.textContent || ''
      if (codigoPrestador) break
    }
  }
  
  return codigoPrestador
}

// =============================================
// FUNÇÃO PARA EXTRAIR CODIGO_PRESTADOR DO ELEMENTO GUIA
// =============================================
const extractCodigoPrestadorFromGuia = (guiaElement) => {
  // Tentar extrair diretamente do elemento guia
  let codigo = getElementText(guiaElement, 'codigoPrestador') ||
               getElementText(guiaElement, 'codigoPrestadorNaOperadora')
  
  // Se não encontrou, buscar nos pais
  if (!codigo) {
    let parent = guiaElement.parentElement
    let attempts = 0
    while (parent && attempts < 5) {
      const localName = parent.localName || parent.tagName
      if (localName === 'dadosPrestador' || localName === 'ans:dadosPrestador') {
        codigo = getElementText(parent, 'codigoPrestador') ||
                 getElementText(parent, 'codigoPrestadorNaOperadora')
        if (codigo) break
      }
      parent = parent.parentElement
      attempts++
    }
  }
  
  return codigo || ''
}

const parseMoney = (value) => parseFloat(String(value || '0').replace(',', '.')) || 0

const formatXml = (xml) => {
  const normalized = String(xml || '').replace(/>\s*</g, '><').trim()
  if (!normalized) return ''
  let indent = 0
  return normalized
    .replace(/</g, '\n<')
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      if (/^<\//.test(line)) indent = Math.max(0, indent - 1)
      const current = `${'  '.repeat(indent)}${line}`
      if (/^<[^!?/][^>]*>$/.test(line) && !/<\//.test(line) && !/\/>$/.test(line)) indent += 1
      return current
    })
    .join('\n')
}

const normalizeXmlText = (xmlText) => {
  const text = String(xmlText || '').trim()
  const firstRoot = text.search(/<mensagemTISS\b/)
  if (firstRoot === -1) return text

  const closeTag = '</mensagemTISS>'
  const firstClose = text.indexOf(closeTag, firstRoot)
  if (firstClose === -1) return text

  return text.slice(0, firstClose + closeTag.length)
}

const extractDebitosCreditos = (parent) => getElementsByLocalName(parent, 'debitosCreditos').map((item) => ({
  indicador: getElementText(item, 'indicador'),
  tipo_debito_credito: getElementText(item, 'tipoDebitoCredito'),
  descricao: getElementText(item, 'descricaoDbCr'),
  valor: parseMoney(getElementText(item, 'valorDbCr'))
}))

const extrairDadosGlosaGuia = (guia) => {
  const motivos = [
    ...getElementsByLocalName(guia, 'motivoGlosaGuia'),
    ...getElementsByLocalName(guia, 'relacaoGlosa')
  ]

  const codigos = []
  const descricoes = []

  motivos.forEach((motivo) => {
    const codigo = getElementText(motivo, 'codigoGlosa') || getElementText(motivo, 'tipoGlosa')
    const descricao = getElementText(motivo, 'descricaoGlosa') || getElementText(motivo, 'motivoGlosa')
    if (codigo) codigos.push(codigo)
    if (descricao) descricoes.push(descricao)
  })

  return {
    codigo: [...new Set(codigos)].join(', ') || 'N/A',
    descricao: [...new Set(descricoes)].join('; ')
  }
}

const calcularTributos = ({ valorLiberadoBruto, valorLiberadoLiquido, totalDebitos, debitosCreditos }) => {
  const debitosCreditosTotal = debitosCreditos.reduce((sum, item) => sum + (item.valor || 0), 0)
  const valorTributos = Math.max(0, parseMoney(totalDebitos) - debitosCreditosTotal)
  const valorRetido = valorTributos || Math.max(0, parseMoney(valorLiberadoBruto) - parseMoney(valorLiberadoLiquido) - debitosCreditosTotal)

  return {
    valor_total_tributos: Number(valorRetido.toFixed(2)),
    total_debitos: parseMoney(totalDebitos),
    total_debitos_creditos: Number(debitosCreditosTotal.toFixed(2)),
    observacao: valorRetido > 0
      ? 'Tributos/retencoes calculados pela diferenca entre total de debitos e debitos/creditos discriminados no demonstrativo.'
      : ''
  }
}


const extractProtocolosPagamento = (xmlDoc) => {
  const protocolos = getElementsByLocalName(xmlDoc, 'relacaoProtocolos')
    .map((protocolo) => getElementText(protocolo, 'numeroProtocolo').trim())
    .filter(Boolean)

  return [...new Set(protocolos)]
}

const validarLotesPorProtocoloPagamento = async (xmlDoc, conciliacaoAtual) => {
  const protocolos = extractProtocolosPagamento(xmlDoc)

  if (protocolos.length === 0) {
    throw new Error('Demonstrativo de pagamento sem numeroProtocolo. Não é possível identificar os lotes corretos para importação.')
  }

  const { data: conciliacoes, error } = await supabase
    .from('conciliacoes')
    .select('id, tenant_id, unidade_id, convenio_id, numero_lote, protocolo, valor_cobrado, valor_glosa, valor_tributos, status, metadata')
    .eq('tenant_id', conciliacaoAtual.tenant_id)
    .in('protocolo', protocolos)

  if (error) throw error

  const porProtocolo = {}
  const duplicados = []

  for (const item of conciliacoes || []) {
    if (porProtocolo[item.protocolo]) {
      duplicados.push(item.protocolo)
    } else {
      porProtocolo[item.protocolo] = item
    }
  }

  if (duplicados.length > 0) {
    throw new Error(`Protocolo(s) vinculado(s) a mais de um lote: ${[...new Set(duplicados)].join(', ')}. Corrija o cadastro antes de importar o pagamento.`)
  }

  const naoEncontrados = protocolos.filter((protocolo) => !porProtocolo[protocolo])
  if (naoEncontrados.length > 0) {
    throw new Error(`Nenhum lote encontrado para o(s) protocolo(s): ${naoEncontrados.join(', ')}. Cadastre/importe os protocolos dos lotes antes do demonstrativo de pagamento.`)
  }

  return porProtocolo
}

// =============================================
// FUNÇÃO PARA SALVAR GUIA NO BANCO
// =============================================
const salvarGuia = async (guiaData, conciliacaoId) => {
  try {
    console.log(`💾 Salvando guia: ${guiaData.numero_guia_prestador}`)
    
    // Verificar se a guia já existe
    const { data: existingGuia, error: findError } = await supabase
      .from('guias_tiss')
      .select('id')
      .eq('numero_guia_prestador', guiaData.numero_guia_prestador)
      .eq('conciliacao_id', conciliacaoId)
      .maybeSingle()
    
    if (findError) {
      console.error(`Erro ao buscar guia:`, findError)
      return null
    }
    
    let result
    if (existingGuia) {
      // Atualizar guia existente
      const { data, error } = await supabase
        .from('guias_tiss')
        .update({
          ...guiaData,
          updated_at: new Date().toISOString()
        })
        .eq('id', existingGuia.id)
        .select()
      
      if (error) {
        console.error(`Erro ao atualizar guia:`, error)
        return null
      }
      result = data?.[0]
      console.log(`   ✅ Guia atualizada: ${guiaData.numero_guia_prestador}`)
    } else {
      // Inserir nova guia
      const { data, error } = await supabase
        .from('guias_tiss')
        .insert([{
          ...guiaData,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }])
        .select()
      
      if (error) {
        console.error(`Erro ao inserir guia:`, error)
        return null
      }
      result = data?.[0]
      console.log(`   ✅ Guia inserida: ${guiaData.numero_guia_prestador}`)
    }
    
    return result
  } catch (error) {
    console.error(`❌ Erro ao salvar guia:`, error)
    return null
  }
}

// =============================================
// FUNÇÃO PARA SALVAR GLOSA NO BANCO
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
    
    if (existingGlosa) {
      await supabase
        .from('glosas')
        .update({
          ...glosaData,
          updated_at: new Date().toISOString()
        })
        .eq('id', existingGlosa.id)
    } else {
      await supabase
        .from('glosas')
        .insert([{
          ...glosaData,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }])
    }
  } catch (error) {
    console.error(`Erro ao salvar glosa:`, error)
  }
}

const salvarGlosaPagamento = async (glosaData) => {
  try {
    let query = supabase
      .from('glosas')
      .select('id')
      .eq('conciliacao_id', glosaData.conciliacao_id)

    if (glosaData.guia_tiss_id) {
      query = query.eq('guia_tiss_id', glosaData.guia_tiss_id)
    } else {
      query = query.eq('codigo_glosa', glosaData.codigo_glosa)
    }

    const { data: existingGlosa, error: findError } = await query.maybeSingle()
    if (findError) throw findError

    if (existingGlosa) {
      const { data, error } = await supabase
        .from('glosas')
        .update({ ...glosaData, updated_at: new Date().toISOString() })
        .eq('id', existingGlosa.id)
        .select()
        .single()

      if (error) throw error
      return data
    }

    const { data, error } = await supabase
      .from('glosas')
      .insert([{ ...glosaData, created_at: new Date().toISOString(), updated_at: new Date().toISOString() }])
      .select()
      .single()

    if (error) throw error
    return data
  } catch (error) {
    console.error('Erro ao salvar glosa do demonstrativo de pagamento:', error)
    return null
  }
}

// =============================================
// FUNÇÃO PARA ATUALIZAR CONCILIACAO COM CODIGO_PRESTADOR
// =============================================
const atualizarConciliacaoCodigoPrestador = async (conciliacaoId, codigoPrestador) => {
  if (!codigoPrestador) return
  
  try {
    console.log(`🔄 Atualizando conciliação ${conciliacaoId} com código do prestador: ${codigoPrestador}`)
    
    const { error } = await supabase
      .from('conciliacoes')
      .update({
        codigo_prestador_operadora: codigoPrestador,
        updated_at: new Date().toISOString()
      })
      .eq('id', conciliacaoId)
    
    if (error) {
      console.error('Erro ao atualizar conciliação com código do prestador:', error)
    } else {
      console.log('✅ Conciliação atualizada com código do prestador')
    }
  } catch (error) {
    console.error('Erro ao atualizar conciliação:', error)
  }
}

// =============================================
// FUNÇÃO PARA SALVAR CODIGO_PRESTADOR NAS RECURSOS
// =============================================
const atualizarRecursosCodigoPrestador = async (conciliacaoId, codigoPrestador) => {
  if (!codigoPrestador) return
  
  try {
    console.log(`🔄 Atualizando recursos da conciliação ${conciliacaoId} com código do prestador: ${codigoPrestador}`)
    
    const { error } = await supabase
      .from('recursos')
      .update({
        codigo_prestador_operadora: codigoPrestador,
        updated_at: new Date().toISOString()
      })
      .eq('conciliacao_id', conciliacaoId)
    
    if (error) {
      console.error('Erro ao atualizar recursos com código do prestador:', error)
    } else {
      console.log('✅ Recursos atualizados com código do prestador')
    }
  } catch (error) {
    console.error('Erro ao atualizar recursos:', error)
  }
}

// =============================================
// FUNÇÃO PARA PROCESSAR DEMONSTRATIVO_ANALISE_CONTA
// =============================================
const processarDemonstrativoAnaliseConta = async (xmlDoc, conciliacaoId, tenantId, unidadeId, convenioId) => {
  console.log('🚀 Iniciando processamento do XML...')
  console.log(`   conciliacaoId: ${conciliacaoId}`)
  
  // Extrair código do prestador uma vez para todo o XML
  const codigoPrestadorGlobal = extractPrestadorData(xmlDoc)
  console.log(`📌 Código do Prestador (global): ${codigoPrestadorGlobal || 'Não encontrado'}`)
  
  const guiasSalvas = []
  const todasGlosas = []
  let totalInformadoGeral = 0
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
    console.error('❌ Nenhum demonstrativo encontrado!')
    return {
      guias: [],
      glosas: [],
      totalDemonstrativos: 0,
      totalGuias: 0,
      totalGlosas: 0,
      valorTotalInformado: 0,
      valorTotalGlosa: 0,
      numeroProtocolo: '',
      numeroLote: '',
      codigoPrestador: ''
    }
  }
  
  // Processar cada demonstrativo
  for (let demoIndex = 0; demoIndex < demonstrativosElements.length; demoIndex++) {
    const demonstrativo = demonstrativosElements[demoIndex]
    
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
    
    // ===========================================
    // 2. EXTRAIR DADOS DO PROTOCOLO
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
    // 3. EXTRAIR VALORES GERAIS DO DEMONSTRATIVO
    // ===========================================
    let valorInformadoGeralDemo = parseFloat(getElementText(demonstrativo, 'valorInformadoGeral') || '0')
    let valorProcessadoGeralDemo = parseFloat(getElementText(demonstrativo, 'valorProcessadoGeral') || '0')
    let valorLiberadoGeralDemo = parseFloat(getElementText(demonstrativo, 'valorLiberadoGeral') || '0')
    let valorGlosaGeralDemo = parseFloat(getElementText(demonstrativo, 'valorGlosaGeral') || '0')
    
    if (valorInformadoGeralDemo === 0) valorInformadoGeralDemo = valorInformadoProtocolo
    if (valorGlosaGeralDemo === 0) valorGlosaGeralDemo = valorGlosaProtocolo
    
    totalInformadoGeral += valorInformadoGeralDemo
    totalGlosaGeral += valorGlosaGeralDemo
    
    console.log(`\n📋 Demonstrativo ${demoIndex + 1}: ${nomeOperadora}`)
    console.log(`   Registro ANS: ${registroANS}`)
    console.log(`   Nº Demonstrativo: ${numeroDemonstrativo}`)
    console.log(`   Protocolo: ${numeroProtocolo} | Lote: ${numeroLote}`)
    console.log(`   Valor Informado: R$ ${valorInformadoGeralDemo}`)
    console.log(`   Valor Glosa: R$ ${valorGlosaGeralDemo}`)
    
    // ===========================================
    // 4. BUSCAR TODAS AS GUIAS
    // ===========================================
    const relacaoGuiasElements = getElementsByLocalName(demonstrativo, 'relacaoGuias')
    console.log(`   📄 Guias encontradas: ${relacaoGuiasElements.length}`)
    
    // ===========================================
    // 5. PROCESSAR CADA GUIA
    // ===========================================
    for (let guiaIdx = 0; guiaIdx < relacaoGuiasElements.length; guiaIdx++) {
      const guiaElement = relacaoGuiasElements[guiaIdx]
      
      // Extrair código do prestador da guia (se disponível)
      const codigoPrestadorGuia = extractCodigoPrestadorFromGuia(guiaElement)
      const codigoPrestadorFinal = codigoPrestadorGuia || codigoPrestadorGlobal
      
      // Dados da guia
      const numeroGuiaPrestador = getElementText(guiaElement, 'numeroGuiaPrestador') || ''
      const numeroGuiaOperadora = getElementText(guiaElement, 'numeroGuiaOperadora') || ''
      const senha = getElementText(guiaElement, 'senha') || ''
      const nomeBeneficiario = getElementText(guiaElement, 'nomeBeneficiario') || ''
      const numeroCarteira = getElementText(guiaElement, 'numeroCarteira') || ''
      const dataInicioFat = getElementText(guiaElement, 'dataInicioFat') || ''
      const situacaoGuia = getElementText(guiaElement, 'situacaoGuia') || ''
      
      // Valores da guia
      let valorInformadoGuia = parseFloat(getElementText(guiaElement, 'valorInformadoGuia') || '0')
      let valorProcessadoGuia = parseFloat(getElementText(guiaElement, 'valorProcessadoGuia') || '0')
      let valorLiberadoGuia = parseFloat(getElementText(guiaElement, 'valorLiberadoGuia') || '0')
      let valorGlosaGuia = parseFloat(getElementText(guiaElement, 'valorGlosaGuia') || '0')
      
      // Corrigir valores inconsistentes
      if (valorLiberadoGuia === 0 && valorGlosaGuia > 0 && valorInformadoGuia > 0) {
        valorLiberadoGuia = valorInformadoGuia - valorGlosaGuia
      }
      
      // Motivo da glosa
      let codigoGlosa = ''
      let descricaoGlosa = ''
      let motivoGlosa = ''
      
      const motivoGlosaGuia = guiaElement.querySelector('*|motivoGlosaGuia, ans\\:motivoGlosaGuia, motivoGlosaGuia')
      if (motivoGlosaGuia) {
        codigoGlosa = getElementText(motivoGlosaGuia, 'codigoGlosa')
        descricaoGlosa = getElementText(motivoGlosaGuia, 'descricaoGlosa')
        motivoGlosa = descricaoGlosa
      }
      
      // Status da conciliação
      let statusConciliacao = 'pendente'
      if (valorGlosaGuia > 0 || codigoGlosa) {
        statusConciliacao = 'com_glosa'
      } else if (valorLiberadoGuia < valorInformadoGuia && valorInformadoGuia > 0) {
        statusConciliacao = 'parcial'
      } else if (valorLiberadoGuia >= valorInformadoGuia && valorInformadoGuia > 0) {
        statusConciliacao = 'aprovada'
      }
      
      // Processar itens/detalhes da guia
      const detalhesGuias = getElementsByLocalName(guiaElement, 'detalhesGuia')
      const itensProcessados = []
      
      for (const detalhe of detalhesGuias) {
        const sequencialItem = getElementText(detalhe, 'sequencialItem')
        const dataRealizacao = getElementText(detalhe, 'dataRealizacao')
        let codigoProcedimento = ''
        let descricaoProcedimento = ''
        
        const procedimento = detalhe.querySelector('*|procedimento, ans\\:procedimento')
        if (procedimento) {
          codigoProcedimento = getElementText(procedimento, 'codigoProcedimento')
          descricaoProcedimento = getElementText(procedimento, 'descricaoProcedimento')
        }
        
        const quantidade = parseFloat(getElementText(detalhe, 'qtdExecutada') || '0')
        const valorInformadoItem = parseFloat(getElementText(detalhe, 'valorInformado') || '0')
        const valorLiberadoItem = parseFloat(getElementText(detalhe, 'valorLiberado') || '0')
        const valorGlosaItem = valorInformadoItem - valorLiberadoItem
        
        let codigoGlosaItem = ''
        let descricaoGlosaItem = ''
        
        const relacaoGlosa = detalhe.querySelector('*|relacaoGlosa, ans\\:relacaoGlosa')
        if (relacaoGlosa) {
          codigoGlosaItem = getElementText(relacaoGlosa, 'tipoGlosa') || getElementText(relacaoGlosa, 'codigoGlosa')
          descricaoGlosaItem = getElementText(relacaoGlosa, 'descricaoGlosa') || ''
        }
        
        itensProcessados.push({
          sequencial_item: sequencialItem,
          data_realizacao: dataRealizacao,
          codigo_procedimento: codigoProcedimento,
          descricao_procedimento: descricaoProcedimento,
          quantidade: quantidade,
          valor_informado: valorInformadoItem,
          valor_liberado: valorLiberadoItem,
          valor_glosa: valorGlosaItem,
          codigo_glosa: codigoGlosaItem,
          descricao_glosa: descricaoGlosaItem
        })
        
        // Salvar glosa do item
        if (valorGlosaItem > 0 && numeroGuiaPrestador) {
          const glosaData = {
            tenant_id: tenantId,
            conciliacao_id: conciliacaoId,
            unidade_id: unidadeId,
            convenio_id: convenioId,
            numero_guia_prestador: numeroGuiaPrestador,
            numero_guia_operadora: numeroGuiaOperadora,
            sequencial_item: sequencialItem,
            codigo_procedimento: codigoProcedimento,
            descricao_procedimento: descricaoProcedimento,
            quantidade: quantidade,
            valor_informado: valorInformadoItem,
            valor_liberado: valorLiberadoItem,
            valor_glosa: valorGlosaItem,
            codigo_glosa: codigoGlosaItem,
            descricao_glosa: descricaoGlosaItem,
            data_realizacao: dataRealizacao,
            status: 'pendente',
            codigo_prestador_operadora: codigoPrestadorFinal // ADICIONADO
          }
          todasGlosas.push(glosaData)
          await salvarGlosa(glosaData, conciliacaoId)
        }
      }
      
      // Dados para salvar (mapeamento correto para a tabela)
      const guiaData = {
        tenant_id: tenantId,
        conciliacao_id: conciliacaoId,
        unidade_id: unidadeId,
        convenio_id: convenioId,
        numero_demonstrativo: numeroDemonstrativo,
        registro_ans: registroANS,
        nome_operadora: nomeOperadora,
        cnpj_operadora: cnpjOperadora,
        data_emissao: dataEmissao,
        numero_protocolo: numeroProtocolo,
        data_protocolo: dataProtocolo,
        situacao_protocolo: situacaoProtocolo,
        numero_guia_prestador: numeroGuiaPrestador,
        numero_guia_operadora: numeroGuiaOperadora,
        senha: senha,
        numero_carteira: numeroCarteira,
        data_inicio_fat: dataInicioFat,
        situacao_guia: situacaoGuia,
        valor_informado_guia: valorInformadoGuia,
        valor_processado_guia: valorProcessadoGuia,
        valor_liberado_guia: valorLiberadoGuia,
        valor_glosa_guia: valorGlosaGuia,
        codigo_glosa: codigoGlosa,
        descricao_glosa: descricaoGlosa,
        motivo_glosa: motivoGlosa,
        procedimentos: itensProcessados,
        valor_informado_protocolo: valorInformadoProtocolo,
        valor_processado_protocolo: valorProcessadoProtocolo,
        valor_liberado_protocolo: valorLiberadoProtocolo,
        valor_glosa_protocolo: valorGlosaProtocolo,
        valor_informado_geral: valorInformadoGeralDemo,
        valor_processado_geral: valorProcessadoGeralDemo,
        valor_liberado_geral: valorLiberadoGeralDemo,
        valor_glosa_geral: valorGlosaGeralDemo,
        status_conciliacao: statusConciliacao,
        numero_lote: numeroLote,
        itens: JSON.stringify(itensProcessados),
        valor_pago_guia: valorLiberadoGuia,
        nome_beneficiario: nomeBeneficiario,
        status_utilizacao: 'disponivel',
        status_recurso: 'pendente',
        codigo_prestador_operadora: codigoPrestadorFinal // ADICIONADO
      }
      
      console.log(`      Guia ${guiaIdx + 1}: ${numeroGuiaPrestador} | R$ ${valorInformadoGuia} | Glosa: R$ ${valorGlosaGuia} | Prestador: ${codigoPrestadorFinal || 'N/A'}`)
      
      // Salvar guia
      const guiaSalva = await salvarGuia(guiaData, conciliacaoId)
      if (guiaSalva) {
        guiasSalvas.push(guiaSalva)
      }
    }
  }
  
  // Atualizar conciliação e recursos com o código do prestador
  if (codigoPrestadorGlobal) {
    await atualizarConciliacaoCodigoPrestador(conciliacaoId, codigoPrestadorGlobal)
    await atualizarRecursosCodigoPrestador(conciliacaoId, codigoPrestadorGlobal)
  }
  
  console.log(`\n📊 RESUMO FINAL:`)
  console.log(`   Demonstrativos: ${demonstrativosElements.length}`)
  console.log(`   Guias salvas: ${guiasSalvas.length}`)
  console.log(`   Glosas salvas: ${todasGlosas.length}`)
  console.log(`   Valor Total Informado: R$ ${totalInformadoGeral.toFixed(2)}`)
  console.log(`   Valor Total Glosa: R$ ${totalGlosaGeral.toFixed(2)}`)
  console.log(`   Código Prestador: ${codigoPrestadorGlobal || 'N/A'}`)
  
  return {
    guias: guiasSalvas,
    glosas: todasGlosas,
    totalDemonstrativos: demonstrativosElements.length,
    totalGuias: guiasSalvas.length,
    totalGlosas: todasGlosas.length,
    valorTotalInformado: totalInformadoGeral,
    valorTotalGlosa: totalGlosaGeral,
    numeroProtocolo: primeiroProtocolo,
    numeroLote: primeiroLote,
    codigoPrestador: codigoPrestadorGlobal
  }
}


// =============================================
// FUNÇÃO PARA PROCESSAR DEMONSTRATIVO_PAGAMENTO
// =============================================
const processarDemonstrativoPagamento = async (xmlDoc, lotesPorProtocolo) => {
  // Extrair código do prestador uma vez para todo o XML
  const codigoPrestadorGlobal = extractPrestadorData(xmlDoc)
  console.log(`📌 Código do Prestador (global): ${codigoPrestadorGlobal || 'Não encontrado'}`)
  
  const demonstrativos = getElementsByLocalName(xmlDoc, 'demonstrativoPagamento')
  const guiasSalvas = []
  const glosasSalvas = []
  const debitosCreditos = []
  const conciliacoesProcessadas = {}
  let totalInformado = 0
  let totalGlosa = 0
  let totalTributos = 0
  let primeiroProtocolo = ''
  let primeiroLote = ''

  for (const demonstrativo of demonstrativos) {
    const cabecalho = demonstrativo.querySelector('*|cabecalhoDemonstrativo, ans\\:cabecalhoDemonstrativo, cabecalhoDemonstrativo')
    const registroANS = getElementText(cabecalho, 'registroANS')
    const numeroDemonstrativo = getElementText(cabecalho, 'numeroDemonstrativo')
    const nomeOperadora = getElementText(cabecalho, 'nomeOperadora')
    const cnpjOperadora = getElementText(cabecalho, 'numeroCNPJ')
    const dataEmissao = getElementText(cabecalho, 'dataEmissao')

    const totaisBrutos = demonstrativo.querySelector('*|totaisBrutosDemonstrativo, ans\\:totaisBrutosDemonstrativo, totaisBrutosDemonstrativo')
    const totaisLiquidos = demonstrativo.querySelector('*|totaisLiquidosDemonstrativo, ans\\:totaisLiquidosDemonstrativo, totaisLiquidosDemonstrativo')
    const valorLiberadoBruto = parseMoney(getElementText(totaisBrutos, 'valorLiberadoBruto'))
    const valorInformadoBruto = parseMoney(getElementText(totaisBrutos, 'valorInformadoBruto'))
    const valorLiberadoLiquido = parseMoney(getElementText(totaisLiquidos, 'valorLiberadoDemonstrativo'))
    const totalDebitosDemonstrativo = parseMoney(getElementText(totaisLiquidos, 'totalDebitosDemonstrativo'))
    const debitosDemo = extractDebitosCreditos(demonstrativo.querySelector('*|totaisDemonstrativo, ans\\:totaisDemonstrativo, totaisDemonstrativo') || demonstrativo)
    debitosCreditos.push(...debitosDemo)
    const tributosDemo = calcularTributos({
      valorLiberadoBruto,
      valorLiberadoLiquido,
      totalDebitos: totalDebitosDemonstrativo,
      debitosCreditos: debitosDemo
    })

    totalInformado += valorInformadoBruto
    totalTributos += tributosDemo.valor_total_tributos

    const pagamentosPorData = getElementsByLocalName(demonstrativo, 'pagamentosPorData')
    for (const pagamentoPorData of pagamentosPorData) {
      const dadosPagamento = pagamentoPorData.querySelector('*|dadosPagamento, ans\\:dadosPagamento, dadosPagamento')
      const dataPagamento = getElementText(dadosPagamento, 'dataPagamento')
      const dadosBancarios = {
        forma_pagamento: getElementText(dadosPagamento, 'formaPagamento'),
        banco: getElementText(dadosPagamento, 'banco'),
        agencia: getElementText(dadosPagamento, 'agencia'),
        conta: getElementText(dadosPagamento, 'nrContaCheque')
      }

      const totaisLiquidosPorData = pagamentoPorData.querySelector('*|totaisLiquidosPorData, ans\\:totaisLiquidosPorData, totaisLiquidosPorData')
      const totaisBrutosPorData = pagamentoPorData.querySelector('*|totaisBrutosPorData, ans\\:totaisBrutosPorData, totaisBrutosPorData')
      const debitosPorData = extractDebitosCreditos(pagamentoPorData.querySelector('*|debitosCreditosPorData, ans\\:debitosCreditosPorData, debitosCreditosPorData') || pagamentoPorData)
      const tributosPorData = calcularTributos({
        valorLiberadoBruto: parseMoney(getElementText(totaisBrutosPorData, 'totaLiberadoPorData') || getElementText(totaisBrutosPorData, 'totalLiberadoPorData')),
        valorLiberadoLiquido: parseMoney(getElementText(totaisLiquidosPorData, 'liquidoPorData')),
        totalDebitos: parseMoney(getElementText(totaisLiquidosPorData, 'totalDebitosPorData')),
        debitosCreditos: debitosPorData
      })

      const protocolos = getElementsByLocalName(pagamentoPorData, 'relacaoProtocolos')
      const protocolosComValores = protocolos.map((protocolo) => {
        const numeroProtocolo = getElementText(protocolo, 'numeroProtocolo')
        const valorBaseRateio = parseMoney(getElementText(protocolo, 'valorLiberado')) || parseMoney(getElementText(protocolo, 'valorProcessado'))
        const valorGlosaProtocolo = parseMoney(getElementText(protocolo, 'valorGlosa'))
        totalGlosa += valorGlosaProtocolo
        return { protocolo, numeroProtocolo, valorBaseRateio, valorGlosaProtocolo }
      })
      const totalBaseRateio = protocolosComValores.reduce((sum, item) => sum + item.valorBaseRateio, 0)

      for (const protocoloInfo of protocolosComValores) {
        const { protocolo, numeroProtocolo, valorBaseRateio, valorGlosaProtocolo } = protocoloInfo
        const loteSistema = lotesPorProtocolo[numeroProtocolo]
        const numeroLoteXml = getElementText(protocolo, 'numeroLote')
        const numeroLote = loteSistema?.numero_lote || numeroLoteXml
        const fatorRateioProtocolo = totalBaseRateio > 0 ? valorBaseRateio / totalBaseRateio : 1 / protocolosComValores.length
        const tributosProtocolo = Number((tributosPorData.valor_total_tributos * fatorRateioProtocolo).toFixed(2))
        if (!primeiroProtocolo) primeiroProtocolo = numeroProtocolo
        if (!primeiroLote) primeiroLote = numeroLote

        const guias = getElementsByLocalName(protocolo, 'guiasDoLote')
        const totalGuiasProtocolo = guias.reduce((sum, guia) => sum + (parseMoney(getElementText(guia, 'valorLiberadoGuia')) || parseMoney(getElementText(guia, 'valorProcessadoGuia'))), 0)

        for (const guia of guias) {
          // Extrair código do prestador da guia
          const codigoPrestadorGuia = extractCodigoPrestadorFromGuia(guia)
          const codigoPrestadorFinal = codigoPrestadorGuia || codigoPrestadorGlobal
          
          const valorProcessadoGuia = parseMoney(getElementText(guia, 'valorProcessadoGuia'))
          const valorLiberadoGuia = parseMoney(getElementText(guia, 'valorLiberadoGuia'))
          const valorGlosaGuia = parseMoney(getElementText(guia, 'valorGlosaGuia'))
          const numeroGuiaPrestador = getElementText(guia, 'numeroGuiaPrestador').trim()
          const numeroGuiaOperadora = getElementText(guia, 'numeroGuiaOperadora').trim()
          const dadosGlosa = extrairDadosGlosaGuia(guia)
          const fatorRateioGuia = totalGuiasProtocolo > 0 ? (valorLiberadoGuia || valorProcessadoGuia) / totalGuiasProtocolo : 1 / guias.length
          const tributosGuia = Number((tributosProtocolo * fatorRateioGuia).toFixed(2))
          const tributosRateados = {
            ...tributosPorData,
            valor_total_tributos: tributosGuia,
            valor_tributos_protocolo: tributosProtocolo,
            criterio_rateio: 'proporcional_valor_liberado',
            base_rateio_protocolo: valorBaseRateio,
            base_rateio_total_pagamento: totalBaseRateio
          }
          const guiaData = {
            tenant_id: loteSistema.tenant_id,
            conciliacao_id: loteSistema.id,
            unidade_id: loteSistema.unidade_id,
            convenio_id: loteSistema.convenio_id,
            numero_demonstrativo: numeroDemonstrativo,
            registro_ans: registroANS,
            nome_operadora: nomeOperadora,
            cnpj_operadora: cnpjOperadora,
            data_emissao: dataEmissao,
            numero_protocolo: numeroProtocolo,
            data_protocolo: getElementText(protocolo, 'dataProtocolo'),
            numero_lote: numeroLote,
            numero_guia_prestador: numeroGuiaPrestador,
            numero_guia_operadora: numeroGuiaOperadora,
            senha: getElementText(guia, 'senha'),
            situacao_guia: getElementText(guia, 'tipoPagamento'),
            valor_informado_guia: valorProcessadoGuia,
            valor_processado_guia: valorProcessadoGuia,
            valor_liberado_guia: valorLiberadoGuia,
            valor_glosa_guia: valorGlosaGuia,
            valor_pago_guia: valorLiberadoGuia,
            data_pagamento: dataPagamento,
            demonstrativo_pagamento: { dados_bancarios: dadosBancarios, debitos_creditos: debitosPorData, tributos: tributosRateados },
            valor_tributos: tributosGuia,
            total_debitos_pagamento: tributosPorData.total_debitos,
            total_creditos_pagamento: parseMoney(getElementText(totaisLiquidosPorData, 'totalCreditosPorData')),
            valor_liquido_pagamento: parseMoney(getElementText(totaisLiquidosPorData, 'liquidoPorData')),
            valor_informado_protocolo: parseMoney(getElementText(protocolo, 'valorInformado')),
            valor_processado_protocolo: parseMoney(getElementText(protocolo, 'valorProcessado')),
            valor_liberado_protocolo: parseMoney(getElementText(protocolo, 'valorLiberado')),
            valor_glosa_protocolo: parseMoney(getElementText(protocolo, 'valorGlosa')),
            valor_informado_geral: valorInformadoBruto,
            valor_processado_geral: parseMoney(getElementText(totaisBrutos, 'valorProcessadoBruto')),
            valor_liberado_geral: valorLiberadoBruto,
            valor_glosa_geral: valorGlosaProtocolo,
            status_conciliacao: valorGlosaGuia > 0 ? 'com_glosa' : 'conciliada',
            status_utilizacao: 'disponivel',
            status_recurso: 'pendente',
            itens: JSON.stringify({ demonstrativo_pagamento: { dados_bancarios: dadosBancarios, debitos_creditos: debitosPorData, tributos: tributosRateados } }),
            procedimentos: { demonstrativo_pagamento: { dados_bancarios: dadosBancarios, debitos_creditos: debitosPorData, tributos: tributosRateados } },
            codigo_prestador_operadora: codigoPrestadorFinal // ADICIONADO
          }

          const guiaSalva = await salvarGuia(guiaData, loteSistema.id)
          if (guiaSalva) {
            guiasSalvas.push(guiaSalva)

            if (valorGlosaGuia > 0) {
              const glosaSalva = await salvarGlosaPagamento({
                tenant_id: loteSistema.tenant_id,
                conciliacao_id: loteSistema.id,
                unidade_id: loteSistema.unidade_id,
                convenio_id: loteSistema.convenio_id,
                guia_tiss_id: guiaSalva.id,
                codigo_glosa: String(dadosGlosa.codigo || 'N/A').substring(0, 50),
                descricao: String(dadosGlosa.descricao || `Glosa na guia ${numeroGuiaPrestador}`).substring(0, 255),
                motivo: String(dadosGlosa.descricao || '').substring(0, 500),
                valor: valorGlosaGuia,
                status: 'pendente',
                data_identificacao: dataPagamento || dataEmissao || new Date().toISOString().split('T')[0],
                possui_recurso: false,
                metadata: {
                  origem: 'upload_xml_demonstrativo_pagamento',
                  numero_guia: numeroGuiaPrestador,
                  numero_guia_operadora: numeroGuiaOperadora,
                  numero_protocolo: numeroProtocolo,
                  numero_lote: numeroLote,
                  numero_demonstrativo: numeroDemonstrativo,
                  data_pagamento: dataPagamento,
                  valor_informado_guia: valorProcessadoGuia,
                  valor_liberado_guia: valorLiberadoGuia,
                  valor_glosa_guia: valorGlosaGuia,
                  codigo_prestador_operadora: codigoPrestadorFinal
                }
              })

              if (glosaSalva) glosasSalvas.push(glosaSalva)
            }
          }
        }

        const resumo = conciliacoesProcessadas[loteSistema.id] || {
          conciliacao: loteSistema,
          numeroProtocolo,
          numeroLote,
          totalGuias: 0,
          valorTotalInformado: 0,
          valorTotalGlosa: 0,
          valorTotalTributos: 0,
          dataPagamentoRealizada: null,
          debitosCreditos: []
        }
        resumo.totalGuias += guias.length
        resumo.valorTotalInformado += parseMoney(getElementText(protocolo, 'valorInformado'))
        resumo.valorTotalGlosa += valorGlosaProtocolo
        resumo.valorTotalTributos = Number((resumo.valorTotalTributos + tributosProtocolo).toFixed(2))
        resumo.dataPagamentoRealizada = resumo.dataPagamentoRealizada || dataPagamento || null
        resumo.debitosCreditos = debitosPorData
        conciliacoesProcessadas[loteSistema.id] = resumo
        
        // Atualizar cada conciliação com o código do prestador
        if (codigoPrestadorGlobal && loteSistema) {
          await atualizarConciliacaoCodigoPrestador(loteSistema.id, codigoPrestadorGlobal)
          await atualizarRecursosCodigoPrestador(loteSistema.id, codigoPrestadorGlobal)
        }
      }
    }
  }

  return {
    guias: guiasSalvas,
    glosas: glosasSalvas,
    demonstrativos,
    totalDemonstrativos: demonstrativos.length,
    totalGuias: guiasSalvas.length,
    totalGlosas: glosasSalvas.length,
    valorTotalInformado: totalInformado,
    valorTotalGlosa: totalGlosa,
    valorTotalTributos: Number(totalTributos.toFixed(2)),
    debitosCreditos,
    conciliacoesProcessadas: Object.values(conciliacoesProcessadas),
    numeroProtocolo: primeiroProtocolo,
    numeroLote: primeiroLote,
    codigoPrestador: codigoPrestadorGlobal
  }
}

// =============================================
// FUNÇÃO PARA PARSEAR XML (PREVIEW)
// =============================================
const parseXML = (xmlText) => {
  const parser = new DOMParser()
  const xmlDoc = parser.parseFromString(normalizeXmlText(xmlText), 'text/xml')
  
  const parseError = xmlDoc.querySelector('parsererror')
  if (parseError) {
    throw new Error('Erro ao parsear XML: ' + parseError.textContent)
  }
  
  // Extrair código do prestador
  const codigoPrestador = extractPrestadorData(xmlDoc)
  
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
    demonstrativos: [],
    codigoPrestador: codigoPrestador || '' // ADICIONADO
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
            senha: getElementText(guiaEl, 'senha'),
            codigoPrestador: codigoPrestador || ''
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
        guias: guiasDoDemo,
        codigoPrestador: codigoPrestador || ''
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
  } else if (tipoTransacao === 'DEMONSTRATIVO_PAGAMENTO') {
    const demonstrativos = getElementsByLocalName(xmlDoc, 'demonstrativoPagamento')
    let totalGuias = 0
    let totalInformado = 0
    let totalGlosa = 0
    let totalTributos = 0

    for (const demo of demonstrativos) {
      const cabecalho = demo.querySelector('*|cabecalhoDemonstrativo, ans\\:cabecalhoDemonstrativo')
      const totaisBrutos = demo.querySelector('*|totaisBrutosDemonstrativo, ans\\:totaisBrutosDemonstrativo')
      const totaisLiquidos = demo.querySelector('*|totaisLiquidosDemonstrativo, ans\\:totaisLiquidosDemonstrativo')
      const debitosDemo = extractDebitosCreditos(demo.querySelector('*|totaisDemonstrativo, ans\\:totaisDemonstrativo') || demo)
      const tributos = calcularTributos({
        valorLiberadoBruto: parseMoney(getElementText(totaisBrutos, 'valorLiberadoBruto')),
        valorLiberadoLiquido: parseMoney(getElementText(totaisLiquidos, 'valorLiberadoDemonstrativo')),
        totalDebitos: parseMoney(getElementText(totaisLiquidos, 'totalDebitosDemonstrativo')),
        debitosCreditos: debitosDemo
      })
      totalTributos += tributos.valor_total_tributos
      totalInformado += parseMoney(getElementText(totaisBrutos, 'valorInformadoBruto'))
      const guiasDoDemo = getElementsByLocalName(demo, 'guiasDoLote').map((guiaEl) => ({
        numeroGuia: getElementText(guiaEl, 'numeroGuiaPrestador').trim(),
        valorTotal: parseMoney(getElementText(guiaEl, 'valorProcessadoGuia')),
        valorGlosa: parseMoney(getElementText(guiaEl, 'valorGlosaGuia')),
        senha: getElementText(guiaEl, 'senha'),
        codigoPrestador: codigoPrestador || ''
      }))
      totalGuias += guiasDoDemo.length
      const valorGlosaGuiasDemo = guiasDoDemo.reduce((sum, guia) => sum + guia.valorGlosa, 0)
      totalGlosa += guiasDoDemo.length > 0 ? valorGlosaGuiasDemo : parseMoney(getElementText(totaisBrutos, 'valorGlosaBruto'))

      dados.demonstrativos.push({
        registroANS: getElementText(cabecalho, 'registroANS'),
        nomeOperadora: getElementText(cabecalho, 'nomeOperadora'),
        numeroDemonstrativo: getElementText(cabecalho, 'numeroDemonstrativo'),
        dataEmissao: getElementText(cabecalho, 'dataEmissao'),
        valorInformado: parseMoney(getElementText(totaisBrutos, 'valorInformadoBruto')),
        valorGlosa: guiasDoDemo.length > 0 ? valorGlosaGuiasDemo : parseMoney(getElementText(totaisBrutos, 'valorGlosaBruto')),
        valorTributos: tributos.valor_total_tributos,
        totalGuias: guiasDoDemo.length,
        guias: guiasDoDemo,
        codigoPrestador: codigoPrestador || ''
      })

      if (dados.guias.length === 0) dados.guias = guiasDoDemo
    }

    const primeiroProtocolo = getElementsByLocalName(xmlDoc, 'relacaoProtocolos')[0]
    dados.numeroProtocolo = getElementText(primeiroProtocolo, 'numeroProtocolo')
    dados.numeroLote = getElementText(primeiroProtocolo, 'numeroLote')
    dados.valorTotal = totalInformado
    dados.valorTotalGlosa = totalGlosa
    dados.valorTotalTributos = Number(totalTributos.toFixed(2))
    dados.totalGuias = totalGuias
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
  const [xmlRaw, setXmlRaw] = useState('')
  const [previewMode, setPreviewMode] = useState('resumo')
  const [xmlSearch, setXmlSearch] = useState('')
  const [showPreview, setShowPreview] = useState(false)
  const [guiasSalvas, setGuiasSalvas] = useState([])
  const [glosasSalvas, setGlosasSalvas] = useState([])
  const [demonstrativosSalvos, setDemonstrativosSalvos] = useState([])
  const [processStats, setProcessStats] = useState({
    totalDemonstrativos: 0,
    totalGuias: 0,
    totalGlosas: 0,
    valorTotalInformado: 0,
    valorTotalGlosa: 0,
    protocolo: '',
    lote: '',
    codigoPrestador: ''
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
      void swalInfo('Aviso', 'Por favor, selecione um arquivo XML válido')
      return
    }
    
    setArquivo(file)
    setProcessingError(null)
    
    try {
      const text = await file.text()
      setXmlRaw(normalizeXmlText(text))
      setPreviewMode('resumo')
      setXmlSearch('')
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
      void swalInfo('Aviso', 'Selecione um arquivo XML')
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
      const xmlDoc = parser.parseFromString(normalizeXmlText(xmlText), 'text/xml')
      
      const parseError = xmlDoc.querySelector('parsererror')
      if (parseError) {
        throw new Error('Erro ao parsear XML: ' + parseError.textContent)
      }
      
      // Extrair código do prestador
      const codigoPrestador = extractPrestadorData(xmlDoc)
      addLog(`📌 Código do Prestador: ${codigoPrestador || 'Não encontrado'}`)
      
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
      } else if (tipoTransacao === 'DEMONSTRATIVO_PAGAMENTO') {
        addLog('🔎 Validando lotes pelo número do protocolo...')
        const lotesPagamento = await validarLotesPorProtocoloPagamento(xmlDoc, conciliacao)
        addLog(`✅ ${Object.keys(lotesPagamento).length} protocolo(s) vinculado(s) aos seus lotes`)
        addLog('🔄 Processando demonstrativo de pagamento...')
        resultado = await processarDemonstrativoPagamento(xmlDoc, lotesPagamento)
      } else {
        addLog(`⚠️ Tipo de transação: ${tipoTransacao} - apenas armazenando arquivo`)
        const dados = parseXML(xmlText)
        resultado = {
          guias: [],
          glosas: [],
          totalDemonstrativos: 0,
          totalGuias: dados.guias.length,
          totalGlosas: 0,
          valorTotalInformado: dados.valorTotal,
          valorTotalGlosa: 0,
          numeroProtocolo: dados.numeroProtocolo,
          numeroLote: dados.numeroLote,
          codigoPrestador: codigoPrestador
        }
        
        // Atualizar conciliação com código do prestador mesmo para outros tipos
        if (codigoPrestador) {
          await atualizarConciliacaoCodigoPrestador(id, codigoPrestador)
          await atualizarRecursosCodigoPrestador(id, codigoPrestador)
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
        valorTotalGlosa: resultado.valorTotalGlosa || 0,
        protocolo: resultado.numeroProtocolo || '',
        lote: resultado.numeroLote || '',
        codigoPrestador: resultado.codigoPrestador || codigoPrestador || ''
      })
      
      addLog(`✅ Processamento concluído! ${resultado.totalGuias} guias e ${resultado.totalGlosas} glosas salvas.`)
      
      const metadata = conciliacao.metadata || {}
      metadata.xml_processado = {
        tipo: tipoTransacao,
        numero_lote: resultado.numeroLote,
        numero_protocolo: resultado.numeroProtocolo,
        codigo_prestador_operadora: resultado.codigoPrestador || codigoPrestador || '',
        total_demonstrativos: resultado.totalDemonstrativos,
        total_guias: resultado.totalGuias,
        total_glosas: resultado.totalGlosas,
        valor_informado: resultado.valorTotalInformado,
        valor_glosa: resultado.valorTotalGlosa,
        valor_tributos: resultado.valorTotalTributos || 0,
        debitos_creditos: resultado.debitosCreditos || [],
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
      if (tipoTransacao === 'DEMONSTRATIVO_PAGAMENTO' && resultado.conciliacoesProcessadas?.length > 0) {
        for (const item of resultado.conciliacoesProcessadas) {
          const conciliacaoLote = item.conciliacao
          const metadataLote = conciliacaoLote.metadata || {}
          metadataLote.xml_processado = {
            ...metadata.xml_processado,
            numero_lote: item.numeroLote,
            numero_protocolo: item.numeroProtocolo,
            codigo_prestador_operadora: item.codigoPrestador || codigoPrestador || '',
            total_guias: item.totalGuias,
            valor_informado: item.valorTotalInformado,
            valor_glosa: item.valorTotalGlosa,
            valor_tributos: item.valorTotalTributos,
            debitos_creditos: item.debitosCreditos || []
          }

          await supabase
            .from('conciliacoes')
            .update({
              arquivo_xml_url: publicUrl,
              metadata: metadataLote,
              valor_cobrado: item.valorTotalInformado || conciliacaoLote.valor_cobrado,
              valor_glosa: item.valorTotalGlosa || conciliacaoLote.valor_glosa,
              valor_tributos: item.valorTotalTributos || conciliacaoLote.valor_tributos || 0,
              data_pagamento_realizada: item.dataPagamentoRealizada || conciliacaoLote.data_pagamento_realizada || null,
              protocolo: item.numeroProtocolo || conciliacaoLote.protocolo,
              codigo_prestador_operadora: item.codigoPrestador || codigoPrestador || conciliacaoLote.codigo_prestador_operadora || '',
              status: item.valorTotalGlosa > 0 ? 'pendente' : (item.totalGuias > 0 ? 'processada' : conciliacaoLote.status),
              updated_at: new Date().toISOString()
            })
            .eq('id', conciliacaoLote.id)

          await supabase.from('anexos').insert({
            tenant_id: conciliacaoLote.tenant_id,
            conciliacao_id: conciliacaoLote.id,
            categoria: 'xml',
            nome: arquivo.name,
            descricao: `${tipoTransacao} - ${item.totalGuias} guia(s), tributos R$ ${(item.valorTotalTributos || 0).toFixed(2)}`,
            url: publicUrl,
            tipo: arquivo.type,
            tamanho: arquivo.size
          })
        }
      } else {
        await supabase
          .from('conciliacoes')
          .update({
            arquivo_xml_url: publicUrl,
            metadata,
            valor_cobrado: resultado.valorTotalInformado || conciliacao.valor_cobrado,
            valor_glosa: resultado.valorTotalGlosa || conciliacao.valor_glosa,
            valor_tributos: resultado.valorTotalTributos || conciliacao.valor_tributos || 0,
            protocolo: resultado.numeroProtocolo || conciliacao.protocolo,
            codigo_prestador_operadora: resultado.codigoPrestador || codigoPrestador || conciliacao.codigo_prestador_operadora || '',
            status: resultado.valorTotalGlosa > 0 ? 'pendente' : (resultado.totalGuias > 0 ? 'processada' : conciliacao.status),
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
      }
      
      setUploaded(true)
      
      const mensagem = `XML processado com sucesso!\n\n` +
        `Tipo: ${tipoTransacao}\n` +
        `Código Prestador: ${resultado.codigoPrestador || codigoPrestador || 'N/A'}\n` +
        `Demonstrativos: ${resultado.totalDemonstrativos || 1}\n` +
        `Total de guias: ${resultado.totalGuias}\n` +
        `Total de glosas: ${resultado.totalGlosas}\n` +
        `Valor Informado: R$ ${(resultado.valorTotalInformado || 0).toFixed(2)}\n` +
        `Valor Glosa: R$ ${(resultado.valorTotalGlosa || 0).toFixed(2)}\n` +
        `Valor Tributos: R$ ${(resultado.valorTotalTributos || 0).toFixed(2)}`
      
      void swalInfo('Aviso', mensagem)
      
      setTimeout(() => {
        navigate(`/conciliacao/guias/${id}`)
      }, 2000)
      
    } catch (error) {
      console.error('❌ Erro ao processar:', error)
      setProcessingError(error.message)
      addLog(`❌ ERRO: ${error.message}`, 'error')
      void swalInfo('Aviso', 'Erro ao processar arquivo XML: ' + error.message)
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
        const raw = String(event.target.result || '')
        setXmlRaw(normalizeXmlText(raw))
        setPreviewMode('resumo')
        setXmlSearch('')
        const dados = parseXML(raw)
        setXmlPreview(dados)
        setShowPreview(true)
      }
      reader.readAsText(file)
    } else {
      void swalInfo('Aviso', 'Por favor, selecione um arquivo XML válido')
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
                      {processStats.codigoPrestador && (
                        <p className="text-sm text-sky-600 mt-1 font-mono">Código Prestador: {processStats.codigoPrestador}</p>
                      )}
                      <p className="text-sm text-gray-500 mt-2">Redirecionando para lista de guias...</p>
                    </div>
                  ) : (
                    <>
                      <FileCode className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-600 mb-2 font-medium">
                        {arquivo ? arquivo.name : 'Clique para selecionar ou arraste um arquivo XML'}
                      </p>
                      <p className="text-xs text-gray-400 mb-4">
                        Formatos aceitos: DEMONSTRATIVO_ANALISE_CONTA, DEMONSTRATIVO_PAGAMENTO, ENVIO_LOTE_GUIAS, PROTOCOLO_RECEBIMENTO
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
                            onClick={() => { setArquivo(null); setXmlPreview(null); setXmlRaw(''); setPreviewMode('resumo'); setXmlSearch(''); setShowPreview(false); setProcessingError(null) }}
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
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-500" />
                        Código do Prestador (extraído automaticamente do XML)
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
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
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
                  <div className="bg-purple-50 rounded-xl p-4 text-center border border-purple-100">
                    <Shield className="w-6 h-6 text-purple-600 mx-auto mb-2" />
                    <p className="text-sm font-bold text-purple-700 truncate max-w-[120px]">{processStats.codigoPrestador || 'N/A'}</p>
                    <p className="text-xs text-gray-600">Código Prestador</p>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                  <div className="bg-emerald-50 rounded-xl p-3 text-center border border-emerald-100">
                    <p className="text-xs text-gray-500">Valor Informado</p>
                    <p className="text-lg font-bold text-emerald-700">R$ {processStats.valorTotalInformado.toFixed(2)}</p>
                  </div>
                  <div className="bg-teal-50 rounded-xl p-3 text-center border border-teal-100">
                    <p className="text-xs text-gray-500">Protocolo/Lote</p>
                    <p className="text-sm font-mono font-medium text-gray-700">{processStats.protocolo || processStats.lote || 'N/A'}</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal de Preview do XML */}
      {showPreview && xmlPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 backdrop-blur-sm animate-fadeIn sm:p-4">
          <div className="flex max-h-[calc(100dvh-1rem)] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl animate-scaleIn sm:max-h-[85vh] sm:max-w-4xl">
            <div className="border-b bg-gradient-to-r from-sky-500 to-indigo-500">
              <div className="flex items-center justify-between p-5">
                <div>
                  <h3 className="font-bold text-xl text-white flex items-center gap-2">
                    <FileCode className="w-5 h-5" />
                    Visualização do XML TISS
                  </h3>
                  <p className="text-white/80 text-sm mt-1">Tipo: {xmlPreview.tipo || 'Não identificado'}</p>
                </div>
                <button onClick={() => setShowPreview(false)} className="p-1.5 hover:bg-white/20 rounded-xl transition">
                  <X className="w-5 h-5 text-white" />
                </button>
              </div>
              <div className="flex flex-wrap gap-2 px-5 pb-4">
                {[
                  ['resumo', 'Resumo'],
                  ['guias', `Guias (${xmlPreview.guias?.length || 0})`],
                  ['xml', 'XML formatado']
                ].map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setPreviewMode(mode)}
                    className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${previewMode === mode ? 'bg-white text-sky-700 shadow-sm' : 'bg-white/15 text-white hover:bg-white/25'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            
            <div className="overflow-y-auto max-h-[calc(85vh-150px)] bg-gray-50/50">
              {previewMode === 'xml' && (
                <div className="p-5">
                  <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h4 className="font-semibold text-gray-900">XML formatado</h4>
                      <p className="text-xs text-gray-500">Somente leitura. Use a busca para localizar tags, protocolos, guias ou valores.</p>
                    </div>
                    <input
                      value={xmlSearch}
                      onChange={(e) => setXmlSearch(e.target.value)}
                      placeholder="Buscar no XML..."
                      className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm sm:w-72"
                    />
                  </div>
                  <pre className="max-h-[58vh] overflow-auto rounded-xl border border-gray-800 bg-gray-950 p-4 text-xs leading-6 text-gray-100 shadow-inner">
                    {formatXml(xmlRaw)
                      .split('\n')
                      .filter((line) => !xmlSearch || line.toLowerCase().includes(xmlSearch.toLowerCase()))
                      .join('\n') || 'XML não disponível para visualização.'}
                  </pre>
                </div>
              )}
              {previewMode === 'guias' && (
                <div className="p-5">
                  <h4 className="mb-4 font-semibold text-gray-900">Guias identificadas</h4>
                  {xmlPreview.guias?.length ? (
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {xmlPreview.guias.map((guia, idx) => (
                        <div key={`${guia.numeroGuia || 'guia'}-${idx}`} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-xs uppercase tracking-wide text-gray-400">Guia do prestador</p>
                              <p className="break-all font-semibold text-gray-900">{guia.numeroGuia || 'Não informada'}</p>
                              {guia.beneficiario && <p className="mt-1 text-sm text-gray-600">{guia.beneficiario}</p>}
                              {guia.codigoPrestador && <p className="mt-1 break-all font-mono text-xs text-purple-600">Prestador: {guia.codigoPrestador}</p>}
                            </div>
                            <div className="text-right">
                              <p className="font-bold text-emerald-700">R$ {(guia.valorTotal || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                              {(guia.valorGlosa || 0) > 0 && <p className="text-xs font-medium text-rose-600">Glosa: R$ {guia.valorGlosa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-500">Nenhuma guia identificada neste XML.</div>
                  )}
                </div>
              )}
              {previewMode === 'resumo' && (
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
                  {xmlPreview.codigoPrestador && (
                    <div className="bg-white p-3 rounded-xl border border-purple-100 shadow-sm">
                      <p className="text-xs text-gray-500">Código do Prestador</p>
                      <p className="font-mono font-medium text-purple-600 text-sm">{xmlPreview.codigoPrestador}</p>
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
                    {xmlPreview.valorTotalTributos > 0 && (
                      <div className="bg-amber-50 rounded-xl p-3 text-center">
                        <p className="text-xs text-gray-500">Tributos/Retenções</p>
                        <p className="text-xl font-bold text-amber-700">R$ {xmlPreview.valorTotalTributos.toFixed(2)}</p>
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
                              {demo.codigoPrestador && (
                                <p className="text-xs text-purple-600 font-mono">Prestador: {demo.codigoPrestador}</p>
                              )}
                            </div>
                            <div className="text-right">
                              <p className="text-sm font-semibold text-emerald-600">R$ {demo.valorInformado?.toFixed(2)}</p>
                              {demo.valorGlosa > 0 && (
                                <p className="text-xs text-rose-600">Glosa: R$ {demo.valorGlosa.toFixed(2)}</p>
                              )}
                              {demo.valorTributos > 0 && (
                                <p className="text-xs text-amber-600">Tributos: R$ {demo.valorTributos.toFixed(2)}</p>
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
              
              )}
              {/* Lista de Guias */}
              {previewMode === 'resumo' && xmlPreview.guias && xmlPreview.guias.length > 0 && (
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
                            {guia.codigoPrestador && (
                              <p className="text-xs text-purple-600 font-mono">Prestador: {guia.codigoPrestador}</p>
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
