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
// FUNÇÃO PARA EXTRAIR GLOSAS DOS DETALHES DA GUIA
// =============================================
const extrairGlosasDeDetalhes = (detalhesGuia, conciliacaoId, guiaTissId, tenantId) => {
  const glosas = []
  
  let relacaoGlosa = null
  for (let i = 0; i < detalhesGuia.children.length; i++) {
    const child = detalhesGuia.children[i]
    if (child.localName === 'relacaoGlosa' || child.tagName === 'relacaoGlosa' || 
        child.localName === 'ans:relacaoGlosa' || child.tagName === 'ans:relacaoGlosa') {
      relacaoGlosa = child
      break
    }
  }
  
  if (relacaoGlosa) {
    const valorGlosa = parseFloat(getElementText(relacaoGlosa, 'valorGlosa') || '0')
    const tipoGlosa = getElementText(relacaoGlosa, 'tipoGlosa') || getElementText(relacaoGlosa, 'codigoGlosa')
    const descricaoGlosa = getElementText(relacaoGlosa, 'descricaoGlosa') || ''
    
    if (valorGlosa > 0) {
      glosas.push({
        valor: valorGlosa,
        codigo_glosa: tipoGlosa,
        descricao: descricaoGlosa,
        motivo: descricaoGlosa,
        status: 'pendente',
        conciliacao_id: conciliacaoId,
        guia_tiss_id: guiaTissId,
        tenant_id: tenantId
      })
    }
  }
  
  return glosas
}

// =============================================
// FUNÇÃO PARA PROCESSAR DEMONSTRATIVO_ANALISE_CONTA
// CORRIGIDA PARA ACEITAR MÚLTIPLOS DEMONSTRATIVOS
// =============================================
const processarDemonstrativoAnaliseConta = async (xmlDoc, conciliacaoId, tenantId, unidadeId, convenioId) => {
  const guiasSalvas = []
  const todasGlosas = []
  let totalInformadoGlobal = 0
  let totalProcessadoGlobal = 0
  let totalLiberadoGlobal = 0
  let totalGlosaGlobal = 0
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
  
  console.log(`📊 Total de demonstrativos encontrados: ${demonstrativosElements.length}`)
  
  // Se não encontrou nenhum demonstrativo, tentar buscar no caminho alternativo
  if (demonstrativosElements.length === 0) {
    // Buscar dentro de operadoraParaPrestador -> demonstrativosRetorno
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
  
  console.log(`📊 Total de demonstrativos encontrados (após busca alternativa): ${demonstrativosElements.length}`)
  
  // Para cada demonstrativo, processar suas guias
  for (let demoIndex = 0; demoIndex < demonstrativosElements.length; demoIndex++) {
    const demonstrativo = demonstrativosElements[demoIndex]
    
    // Extrair informações do demonstrativo atual
    let registroANS = ''
    let numeroDemonstrativo = ''
    let nomeOperadora = ''
    let dataEmissao = ''
    
    // Buscar cabeçalho do demonstrativo
    const cabecalho = demonstrativo.querySelector('*|cabecalhoDemonstrativo, ans\\:cabecalhoDemonstrativo, cabecalhoDemonstrativo')
    if (cabecalho) {
      registroANS = getElementText(cabecalho, 'registroANS')
      numeroDemonstrativo = getElementText(cabecalho, 'numeroDemonstrativo')
      nomeOperadora = getElementText(cabecalho, 'nomeOperadora')
      dataEmissao = getElementText(cabecalho, 'dataEmissao')
    }
    
    console.log(`\n📋 Processando Demonstrativo ${demoIndex + 1}:`)
    console.log(`   Operadora: ${nomeOperadora}`)
    console.log(`   Registro ANS: ${registroANS}`)
    console.log(`   Nº Demonstrativo: ${numeroDemonstrativo}`)
    
    // Extrair dados do protocolo dentro deste demonstrativo
    let numeroProtocolo = ''
    let numeroLote = ''
    
    // Buscar dadosConta dentro do demonstrativo
    const dadosConta = demonstrativo.querySelector('*|dadosConta, ans\\:dadosConta, dadosConta')
    if (dadosConta) {
      const dadosProtocolo = dadosConta.querySelector('*|dadosProtocolo, ans\\:dadosProtocolo, dadosProtocolo')
      if (dadosProtocolo) {
        numeroProtocolo = getElementText(dadosProtocolo, 'numeroProtocolo')
        numeroLote = getElementText(dadosProtocolo, 'numeroLotePrestador')
        
        if (!primeiroProtocolo) primeiroProtocolo = numeroProtocolo
        if (!primeiroLote) primeiroLote = numeroLote
      }
    }
    
    // Buscar TODAS as relacaoGuias dentro deste demonstrativo
    const relacaoGuiasElements = []
    
    // Função recursiva para encontrar todos os relacaoGuias
    const encontrarRelacaoGuias = (elemento) => {
      for (let i = 0; i < elemento.children.length; i++) {
        const child = elemento.children[i]
        const childName = child.localName || child.tagName
        
        if (childName === 'relacaoGuias' || childName === 'ans:relacaoGuias') {
          relacaoGuiasElements.push(child)
        }
        
        // Continuar buscando recursivamente
        if (child.children && child.children.length > 0) {
          encontrarRelacaoGuias(child)
        }
      }
    }
    
    encontrarRelacaoGuias(demonstrativo)
    
    console.log(`   📄 Guias encontradas neste demonstrativo: ${relacaoGuiasElements.length}`)
    
    // Processar cada guia
    for (const guiaElement of relacaoGuiasElements) {
      let numeroGuiaPrestador = getElementText(guiaElement, 'numeroGuiaPrestador') || ''
      let numeroGuiaOperadora = getElementText(guiaElement, 'numeroGuiaOperadora') || ''
      let senha = getElementText(guiaElement, 'senha') || ''
      let nomeBeneficiario = getElementText(guiaElement, 'nomeBeneficiario') || ''
      let numeroCarteira = getElementText(guiaElement, 'numeroCarteira') || ''
      let situacaoGuia = getElementText(guiaElement, 'situacaoGuia') || ''
      let valorInformadoGuia = parseFloat(getElementText(guiaElement, 'valorInformadoGuia') || '0')
      let valorProcessadoGuia = parseFloat(getElementText(guiaElement, 'valorProcessadoGuia') || '0')
      let valorLiberadoGuia = parseFloat(getElementText(guiaElement, 'valorLiberadoGuia') || '0')
      let valorGlosaGuia = parseFloat(getElementText(guiaElement, 'valorGlosaGuia') || '0')
      
      // Verificar se existe motivo de glosa
      let temMotivoGlosa = false
      let codigoGlosa = ''
      let descricaoGlosa = ''
      
      let motivoGlosaGuia = null
      for (let i = 0; i < guiaElement.children.length; i++) {
        const child = guiaElement.children[i]
        const childName = child.localName || child.tagName
        if (childName === 'motivoGlosaGuia' || childName === 'ans:motivoGlosaGuia') {
          motivoGlosaGuia = child
          temMotivoGlosa = true
          break
        }
      }
      
      if (motivoGlosaGuia) {
        codigoGlosa = getElementText(motivoGlosaGuia, 'codigoGlosa')
        descricaoGlosa = getElementText(motivoGlosaGuia, 'descricaoGlosa')
      }
      
      const possuiGlosa = temMotivoGlosa || valorGlosaGuia > 0
      
      let valorLiberadoFinal = valorLiberadoGuia
      let valorGlosaFinal = valorGlosaGuia
      
      if (!possuiGlosa) {
        valorLiberadoFinal = valorInformadoGuia
        valorGlosaFinal = 0
      }
      
      // Buscar detalhesGuia (itens com glosas)
      const detalhesGuias = []
      for (let i = 0; i < guiaElement.children.length; i++) {
        const child = guiaElement.children[i]
        const childName = child.localName || child.tagName
        if (childName === 'detalhesGuia' || childName === 'ans:detalhesGuia') {
          detalhesGuias.push(child)
        }
      }
      
      // Status da conciliação
      const statusConciliacao = possuiGlosa ? 'com_glosa' : 'pendente'
      
      console.log(`     Guia: ${numeroGuiaPrestador} | Informado: ${valorInformadoGuia} | Liberado: ${valorLiberadoFinal} | Glosa: ${possuiGlosa}`)
      
      // Verificar se a guia já existe
      let guiaTissId = null
      
      const { data: existingGuia } = await supabase
        .from('guias_tiss')
        .select('id')
        .eq('numero_guia_prestador', numeroGuiaPrestador)
        .eq('conciliacao_id', conciliacaoId)
        .maybeSingle()
      
      // Dados da guia (incluindo informações do demonstrativo)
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
        situacao_guia: situacaoGuia,
        valor_informado_guia: valorInformadoGuia,
        valor_processado_guia: valorProcessadoGuia,
        valor_liberado_guia: valorLiberadoFinal,
        valor_glosa_guia: valorGlosaFinal,
        status_conciliacao: statusConciliacao,
        protocolo: numeroProtocolo,
        numero_lote: numeroLote,
        // Informações do demonstrativo
        registro_ans_operadora: registroANS,
        nome_operadora: nomeOperadora,
        numero_demonstrativo: numeroDemonstrativo,
        data_demonstrativo: dataEmissao,
        updated_at: new Date().toISOString()
      }
      
      if (existingGuia) {
        const { error } = await supabase
          .from('guias_tiss')
          .update(guiaData)
          .eq('id', existingGuia.id)
        
        if (!error) {
          guiaTissId = existingGuia.id
          guiasSalvas.push({ ...guiaData, id: existingGuia.id, atualizado: true })
        }
      } else {
        const { data: newGuia, error } = await supabase
          .from('guias_tiss')
          .insert([{ ...guiaData, created_at: new Date().toISOString() }])
          .select()
          .single()
        
        if (!error && newGuia) {
          guiaTissId = newGuia.id
          guiasSalvas.push({ ...newGuia, novo: true })
        }
      }
      
      // Processar glosas dos detalhes da guia (se houver)
      if (guiaTissId && detalhesGuias.length > 0) {
        for (const detalheGuia of detalhesGuias) {
          const glosas = extrairGlosasDeDetalhes(detalheGuia, conciliacaoId, guiaTissId, tenantId)
          
          for (const glosa of glosas) {
            if (glosa.valor > 0) {
              const { data: existingGlosa } = await supabase
                .from('glosas')
                .select('id')
                .eq('conciliacao_id', conciliacaoId)
                .eq('guia_tiss_id', guiaTissId)
                .eq('codigo_glosa', glosa.codigo_glosa)
                .maybeSingle()
              
              if (existingGlosa) {
                await supabase
                  .from('glosas')
                  .update({ ...glosa, updated_at: new Date().toISOString() })
                  .eq('id', existingGlosa.id)
              } else {
                await supabase
                  .from('glosas')
                  .insert([{ ...glosa, created_at: new Date().toISOString() }])
              }
              
              todasGlosas.push(glosa)
              totalGlosaGlobal += glosa.valor
            }
          }
        }
      }
      
      // Se tem glosa no nível da guia (motivoGlosaGuia) e não tem detalhes, criar glosa genérica
      if (possuiGlosa && detalhesGuias.length === 0 && codigoGlosa && guiaTissId) {
        const { data: existingGlosa } = await supabase
          .from('glosas')
          .select('id')
          .eq('conciliacao_id', conciliacaoId)
          .eq('guia_tiss_id', guiaTissId)
          .maybeSingle()
        
        const glosaData = {
          tenant_id: tenantId,
          conciliacao_id: conciliacaoId,
          guia_tiss_id: guiaTissId,
          valor: valorGlosaGuia > 0 ? valorGlosaGuia : (valorInformadoGuia - valorLiberadoFinal),
          codigo_glosa: codigoGlosa,
          descricao: descricaoGlosa,
          motivo: descricaoGlosa,
          status: 'pendente',
          updated_at: new Date().toISOString()
        }
        
        if (glosaData.valor > 0) {
          if (existingGlosa) {
            await supabase
              .from('glosas')
              .update(glosaData)
              .eq('id', existingGlosa.id)
          } else {
            await supabase
              .from('glosas')
              .insert([{ ...glosaData, created_at: new Date().toISOString() }])
          }
          
          todasGlosas.push(glosaData)
          totalGlosaGlobal += glosaData.valor
        }
      }
      
      totalInformadoGlobal += valorInformadoGuia
      totalProcessadoGlobal += valorProcessadoGuia
      totalLiberadoGlobal += valorLiberadoFinal
    }
  }
  
  console.log(`\n📊 RESUMO FINAL:`)
  console.log(`   Total de Demonstrativos: ${demonstrativosElements.length}`)
  console.log(`   Total de Guias: ${guiasSalvas.length}`)
  console.log(`   Total de Glosas: ${todasGlosas.length}`)
  console.log(`   Valor Total Informado: R$ ${totalInformadoGlobal.toFixed(2)}`)
  console.log(`   Valor Total Glosa: R$ ${totalGlosaGlobal.toFixed(2)}`)
  
  return {
    guias: guiasSalvas,
    glosas: todasGlosas,
    totalGuias: guiasSalvas.length,
    totalGlosas: todasGlosas.length,
    valorTotalInformado: totalInformadoGlobal,
    valorTotalProcessado: totalProcessadoGlobal,
    valorTotalLiberado: totalLiberadoGlobal,
    valorTotalGlosa: totalGlosaGlobal,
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
    guias: [],
    registroANS: '',
    nomeOperadora: '',
    numeroDemonstrativo: '',
    demonstrativos: [] // Adicionado para múltiplos demonstrativos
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
    
    // Se não encontrou diretamente, buscar dentro de demonstrativosRetorno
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
    
    console.log(`📊 Preview - Demonstrativos encontrados: ${demonstrativos.length}`)
    
    let totalGeral = 0
    let totalGuiasContadas = 0
    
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
      
      // Extrair guias deste demonstrativo
      const guiasDoDemo = []
      const demoString = new XMLSerializer().serializeToString(demo)
      const demoDoc = parser.parseFromString(demoString, 'text/xml')
      
      const relacaoGuiasNodes = demoDoc.querySelectorAll('*|relacaoGuias, ans\\:relacaoGuias')
      for (const guiaEl of relacaoGuiasNodes) {
        const guiaNumero = getElementText(guiaEl, 'numeroGuiaPrestador')
        const guiaValor = parseFloat(getElementText(guiaEl, 'valorInformadoGuia') || '0')
        if (guiaNumero) {
          guiasDoDemo.push({
            numeroGuia: guiaNumero,
            valorTotal: guiaValor,
            senha: getElementText(guiaEl, 'senha'),
            carteira: getElementText(guiaEl, 'numeroCarteira'),
            beneficiario: getElementText(guiaEl, 'nomeBeneficiario')
          })
          totalGeral += guiaValor
          totalGuiasContadas++
        }
      }
      
      // Se não encontrou guias, tentar outra abordagem
      if (guiasDoDemo.length === 0) {
        const allGuias = demo.querySelectorAll('*')
        for (let j = 0; j < allGuias.length; j++) {
          const el = allGuias[j]
          const localName = el.localName || el.tagName
          if (localName === 'relacaoGuias' || localName === 'ans:relacaoGuias') {
            const guiaNumero = getElementText(el, 'numeroGuiaPrestador')
            const guiaValor = parseFloat(getElementText(el, 'valorInformadoGuia') || '0')
            if (guiaNumero) {
              guiasDoDemo.push({
                numeroGuia: guiaNumero,
                valorTotal: guiaValor,
                senha: getElementText(el, 'senha'),
                carteira: getElementText(el, 'numeroCarteira'),
                beneficiario: getElementText(el, 'nomeBeneficiario')
              })
              totalGeral += guiaValor
              totalGuiasContadas++
            }
          }
        }
      }
      
      dados.demonstrativos.push({
        registroANS,
        nomeOperadora,
        numeroDemonstrativo,
        dataEmissao,
        totalGuias: guiasDoDemo.length,
        valorTotal: guiasDoDemo.reduce((sum, g) => sum + g.valorTotal, 0),
        guias: guiasDoDemo
      })
      
      // Manter compatibilidade com versão anterior (primeiro demonstrativo)
      if (idx === 0) {
        dados.registroANS = registroANS
        dados.nomeOperadora = nomeOperadora
        dados.numeroDemonstrativo = numeroDemonstrativo
        dados.dataEnvio = dataEmissao
        dados.guias = guiasDoDemo
      }
    }
    
    dados.valorTotal = totalGeral
    
    // Extrair protocolo/lote do primeiro demonstrativo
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
    
  } else if (tipoTransacao === 'ENVIO_LOTE_GUIAS') {
    dados.numeroLote = getElementText(xmlDoc, 'numeroLote')
    dados.dataEnvio = getElementText(xmlDoc, 'dataRegistroTransacao')
    dados.registroANS = getElementText(xmlDoc, 'registroANS')
    
    const guias = xmlDoc.querySelectorAll('guiaResumoInternacao, guiaConsulta, guiaSP-SADT')
    guias.forEach((guia, index) => {
      const numeroGuia = getElementText(guia, 'numeroGuiaPrestador') || `GUIA-${index}`
      const valorTotal = parseFloat(getElementText(guia, 'valorTotalGeral') || '0')
      dados.guias.push({ 
        numeroGuia, 
        valorTotal,
        senha: getElementText(guia, 'senha'),
        carteira: getElementText(guia, 'numeroCarteira')
      })
      dados.valorTotal += valorTotal
    })
  } else if (tipoTransacao === 'PROTOCOLO_RECEBIMENTO') {
    const protocolo = xmlDoc.querySelector('protocoloRecebimento')
    if (protocolo) {
      dados.numeroLote = getElementText(protocolo, 'numeroLote')
      dados.numeroProtocolo = getElementText(protocolo, 'numeroProtocolo')
      dados.dataEnvio = getElementText(protocolo, 'dataEnvioLote')
      dados.valorTotal = parseFloat(getElementText(protocolo, 'valorTotalProtocolo') || '0')
      dados.registroANS = getElementText(protocolo, 'registroANS')
    }
    
    const guias = xmlDoc.querySelectorAll('dadosGuias')
    guias.forEach((guia) => {
      dados.guias.push({
        numeroGuia: getElementText(guia, 'numeroGuiaPrestador'),
        numeroGuiaOperadora: getElementText(guia, 'numeroGuiaOperadora'),
        carteira: getElementText(guia, 'numeroCarteira'),
        situacao: getElementText(guia, 'situacaoGuia')
      })
    })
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
  const [processStats, setProcessStats] = useState({
    totalGuias: 0,
    totalGlosas: 0,
    valorTotalInformado: 0,
    valorTotalGlosa: 0,
    protocolo: '',
    lote: ''
  })
  const [processingError, setProcessingError] = useState(null)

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
    
    try {
      const xmlText = await arquivo.text()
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
      
      let resultado
      
      if (tipoTransacao === 'DEMONSTRATIVO_ANALISE_CONTA') {
        resultado = await processarDemonstrativoAnaliseConta(
          xmlDoc,
          id,
          conciliacao.tenant_id,
          conciliacao.unidade_id,
          conciliacao.convenio_id
        )
      } else {
        const dados = parseXML(xmlText)
        resultado = {
          guias: [],
          glosas: [],
          totalGuias: dados.guias.length,
          totalGlosas: 0,
          valorTotalInformado: dados.valorTotal,
          valorTotalGlosa: 0,
          numeroProtocolo: dados.numeroProtocolo,
          numeroLote: dados.numeroLote
        }
      }
      
      setUploadProgress(100)
      setGuiasSalvas(resultado.guias || [])
      setGlosasSalvas(resultado.glosas || [])
      setProcessStats({
        totalGuias: resultado.totalGuias,
        totalGlosas: resultado.totalGlosas,
        valorTotalInformado: resultado.valorTotalInformado || 0,
        valorTotalGlosa: resultado.valorTotalGlosa || 0,
        protocolo: resultado.numeroProtocolo || '',
        lote: resultado.numeroLote || ''
      })
      
      const metadata = conciliacao.metadata || {}
      metadata.xml_processado = {
        tipo: tipoTransacao,
        numero_lote: resultado.numeroLote,
        numero_protocolo: resultado.numeroProtocolo,
        total_guias: resultado.totalGuias,
        total_glosas: resultado.totalGlosas,
        valor_informado: resultado.valorTotalInformado,
        valor_glosa: resultado.valorTotalGlosa,
        data_processamento: new Date().toISOString(),
        status: 'processado'
      }
      
      const fileName = `${conciliacao.tenant_id}/xmls/${Date.now()}_${arquivo.name}`
      
      const { error: uploadError } = await supabase.storage
        .from('anexos')
        .upload(fileName, arquivo, { cacheControl: '3600', upsert: false })
      
      if (uploadError) throw uploadError
      
      const { data: { publicUrl } } = supabase.storage
        .from('anexos')
        .getPublicUrl(fileName)
      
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
        `Total de guias: ${resultado.totalGuias}\n` +
        `Total de glosas: ${resultado.totalGlosas}\n` +
        `Valor Informado: R$ ${(resultado.valorTotalInformado || 0).toFixed(2)}\n` +
        `Valor Glosa: R$ ${(resultado.valorTotalGlosa || 0).toFixed(2)}`
      
      alert(mensagem)
      
      setTimeout(() => {
        navigate(`/conciliacao/guias/${id}`)
      }, 2000)
      
    } catch (error) {
      console.error('❌ Erro ao processar:', error)
      setProcessingError(error.message)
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
      {/* Header Moderno igual ao da conciliação */}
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
          {/* Cards de Informações - Estilo igual ao dashboard */}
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

          {/* Área de Upload com Design Moderno */}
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
                      <p className="text-sm mt-1">{guiasSalvas.length} guias e {glosasSalvas.length} glosas salvas</p>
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
                    <p className="font-semibold text-gray-900">Processamento Automático</p>
                    <p className="text-sm text-gray-600 mt-1">
                      O sistema irá processar o XML e extrair automaticamente:
                    </p>
                    <ul className="text-sm text-gray-600 mt-3 space-y-1.5">
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-500" />
                        Todas as guias TISS (de múltiplos demonstrativos)
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-500" />
                        Glosas individuais por procedimento
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-500" />
                        Protocolos e números de lote
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-500" />
                        Valores totais e estatísticas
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
                    <FileText className="w-6 h-6 text-sky-600 mx-auto mb-2" />
                    <p className="text-2xl font-bold text-sky-700">{processStats.totalGuias}</p>
                    <p className="text-xs text-gray-600">Guias Processadas</p>
                  </div>
                  <div className="bg-amber-50 rounded-xl p-4 text-center border border-amber-100">
                    <AlertCircle className="w-6 h-6 text-amber-600 mx-auto mb-2" />
                    <p className="text-2xl font-bold text-amber-700">{processStats.totalGlosas}</p>
                    <p className="text-xs text-gray-600">Glosas Identificadas</p>
                  </div>
                  <div className="bg-emerald-50 rounded-xl p-4 text-center border border-emerald-100">
                    <DollarSign className="w-6 h-6 text-emerald-600 mx-auto mb-2" />
                    <p className="text-xl font-bold text-emerald-700">R$ {processStats.valorTotalInformado.toFixed(2)}</p>
                    <p className="text-xs text-gray-600">Valor Informado</p>
                  </div>
                  <div className="bg-rose-50 rounded-xl p-4 text-center border border-rose-100">
                    <AlertCircle className="w-6 h-6 text-rose-600 mx-auto mb-2" />
                    <p className="text-xl font-bold text-rose-700">R$ {processStats.valorTotalGlosa.toFixed(2)}</p>
                    <p className="text-xs text-gray-600">Valor Glosa</p>
                  </div>
                </div>
                
                {(processStats.protocolo || processStats.lote) && (
                  <div className="mt-4 pt-4 border-t border-gray-100 flex justify-center gap-6 text-sm">
                    {processStats.protocolo && (
                      <div className="flex items-center gap-2">
                        <Hash className="w-4 h-4 text-gray-400" />
                        <span className="text-gray-600">Protocolo:</span>
                        <span className="font-mono font-medium text-gray-900">{processStats.protocolo}</span>
                      </div>
                    )}
                    {processStats.lote && (
                      <div className="flex items-center gap-2">
                        <Layers className="w-4 h-4 text-gray-400" />
                        <span className="text-gray-600">Lote:</span>
                        <span className="font-mono font-medium text-gray-900">{processStats.lote}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal de Preview do XML (Design Moderno) */}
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
              {/* Informações do Documento */}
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
                  {xmlPreview.dataEnvio && (
                    <div className="bg-white p-3 rounded-xl border border-gray-100 shadow-sm">
                      <p className="text-xs text-gray-500">Data de Emissão</p>
                      <p className="font-medium text-gray-900 text-sm">{xmlPreview.dataEnvio}</p>
                    </div>
                  )}
                  {xmlPreview.numeroDemonstrativo && (
                    <div className="bg-white p-3 rounded-xl border border-gray-100 shadow-sm">
                      <p className="text-xs text-gray-500">Nº Demonstrativo</p>
                      <p className="font-medium text-purple-600 text-sm">{xmlPreview.numeroDemonstrativo}</p>
                    </div>
                  )}
                </div>
                
                {xmlPreview.nomeOperadora && (
                  <div className="mt-4 p-3 bg-sky-50 rounded-xl border border-sky-100">
                    <p className="text-xs text-gray-500">Operadora</p>
                    <p className="font-medium text-gray-900">{xmlPreview.nomeOperadora}</p>
                    {xmlPreview.registroANS && (
                      <p className="text-xs text-gray-500 mt-1">Registro ANS: {xmlPreview.registroANS}</p>
                    )}
                  </div>
                )}
                
                {/* Múltiplos Demonstrativos */}
                {xmlPreview.demonstrativos && xmlPreview.demonstrativos.length > 1 && (
                  <div className="mt-4">
                    <p className="text-sm font-semibold text-gray-700 mb-2">📋 Demonstrativos ({xmlPreview.demonstrativos.length})</p>
                    <div className="space-y-2">
                      {xmlPreview.demonstrativos.map((demo, idx) => (
                        <div key={idx} className="bg-gray-50 rounded-lg p-3 text-sm border border-gray-100">
                          <p className="font-medium text-gray-800">{demo.nomeOperadora}</p>
                          <p className="text-xs text-gray-500">Nº {demo.numeroDemonstrativo} • {demo.totalGuias} guias • R$ {demo.valorTotal.toFixed(2)}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              
              {/* Resumo de Valores */}
              {xmlPreview.valorTotal > 0 && (
                <div className="p-5 border-b">
                  <div className="bg-gradient-to-r from-emerald-50 to-teal-50 rounded-xl p-5 text-center">
                    <p className="text-sm text-gray-600 mb-1">Valor Total Informado (Todos Demonstrativos)</p>
                    <p className="text-3xl font-bold text-emerald-700">
                      R$ {xmlPreview.valorTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                </div>
              )}
              
              {/* Lista de Guias */}
              {xmlPreview.guias.length > 0 && (
                <div className="p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="font-semibold text-gray-900 flex items-center gap-2">
                      <List className="w-5 h-5 text-sky-600" />
                      Guias ({xmlPreview.guias.length})
                    </h4>
                  </div>
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {xmlPreview.guias.map((guia, idx) => (
                      <div key={idx} className="border border-gray-100 rounded-xl p-4 hover:bg-gray-50 transition">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <p className="font-medium text-gray-900">
                              {guia.numeroGuia}
                            </p>
                            {guia.beneficiario && (
                              <p className="text-sm text-gray-600 mt-1">
                                Beneficiário: {guia.beneficiario}
                              </p>
                            )}
                            <div className="flex flex-wrap gap-3 mt-2">
                              {guia.senha && (
                                <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">Senha: {guia.senha}</span>
                              )}
                              {guia.carteira && (
                                <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">Carteira: {guia.carteira}</span>
                              )}
                            </div>
                          </div>
                          {guia.valorTotal > 0 && (
                            <div className="text-right">
                              <p className="text-lg font-bold text-emerald-600">
                                R$ {guia.valorTotal.toFixed(2)}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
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
                    const event = new Event('submit')
                    document.querySelector('form')?.dispatchEvent(event)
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
