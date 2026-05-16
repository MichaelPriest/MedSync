import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import { 
  Save, FileText, DollarSign, Calendar, Upload, FileUp, 
  ArrowLeft, Check, Loader, AlertCircle, X, Eye, ChevronDown,
  ChevronRight, Building2, CreditCard, Hash, FileCode, User,
  Clock, Package, Receipt, Plus, RefreshCw, Trash2, Link as LinkIcon,
  Smartphone, Shield, Target, TrendingUp, HelpCircle, List, Database,
  CheckSquare, Square, Unlock, Lock, Copy, FileCheck, FileWarning
} from 'lucide-react'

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
  '1414': 'Data de validade da senha expirada.',
  '1705': 'Valor apresentado a maior.',
  '1814': 'Cobrança de procedimento com data de autorização posterior à do atendimento.',
  '2902': 'Glosa mantida.',
}

// =============================================
// FUNÇÕES DE UTILIDADE
// =============================================
const decodeHtmlEntities = (text) => {
  if (!text) return ''
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&aacute;/g, 'á')
    .replace(/&eacute;/g, 'é')
    .replace(/&iacute;/g, 'í')
    .replace(/&oacute;/g, 'ó')
    .replace(/&uacute;/g, 'ú')
    .replace(/&ccedil;/g, 'ç')
    .replace(/&atilde;/g, 'ã')
    .replace(/&otilde;/g, 'õ')
    .replace(/&uuml;/g, 'ü')
    .replace(/&Aacute;/g, 'Á')
    .replace(/&Eacute;/g, 'É')
    .replace(/&Iacute;/g, 'Í')
    .replace(/&Oacute;/g, 'Ó')
    .replace(/&Uacute;/g, 'Ú')
    .replace(/&Ccedil;/g, 'Ç')
    .replace(/&Atilde;/g, 'Ã')
    .replace(/&Otilde;/g, 'Õ')
    .replace(/&ntilde;/g, 'ñ')
    .replace(/&Ntilde;/g, 'Ñ')
}

const formatCurrency = (value) => {
  if (!value && value !== 0) return 'R$ 0,00'
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(value)
}

// =============================================
// PARSER XML COMPLETO (SUPORTA 4.02.00 e 4.03.00)
// =============================================
const parseXMLDemonstrativo = async (xmlText, buscarDescricaoGlosa) => {
  const parser = new DOMParser()
  const xmlDoc = parser.parseFromString(xmlText, 'text/xml')
  
  const parserError = xmlDoc.querySelector('parsererror')
  if (parserError) throw new Error('XML inválido ou mal formatado')

  // Funções auxiliares para buscar elementos com namespace
  const getElementByTagNameIgnoreNS = (element, tagName) => {
    if (!element) return null
    let result = element.querySelector(`ans\\:${tagName}`)
    if (result) return result
    result = element.querySelector(tagName)
    if (result) return result
    const allElements = element.querySelectorAll('*')
    for (const el of allElements) {
      if (el.localName === tagName || el.tagName.endsWith(`:${tagName}`)) return el
    }
    return null
  }

  const getElementsByTagNameIgnoreNS = (element, tagName) => {
    if (!element) return []
    let elements = element.querySelectorAll(`ans\\:${tagName}`)
    if (elements.length > 0) return Array.from(elements)
    elements = element.querySelectorAll(tagName)
    if (elements.length > 0) return Array.from(elements)
    const allElements = element.querySelectorAll('*')
    return Array.from(allElements).filter(el => el.localName === tagName || el.tagName.endsWith(`:${tagName}`))
  }

  const extractText = (element, tagName) => {
    if (!element) return ''
    const target = getElementByTagNameIgnoreNS(element, tagName)
    return decodeHtmlEntities(target?.textContent?.trim() || '')
  }

  const extractNumber = (element, tagName) => {
    const text = extractText(element, tagName)
    if (!text) return 0
    let cleaned = text.trim().replace(/\./g, '').replace(',', '.')
    const parsed = parseFloat(cleaned)
    return isNaN(parsed) ? 0 : parsed
  }

  // Verificar tipo de transação
  const tipoTransacao = extractText(xmlDoc, 'tipoTransacao')
  const isDemoAnaliseConta = tipoTransacao === 'DEMONSTRATIVO_ANALISE_CONTA'

  // Extrair dados do cabeçalho
  const cabecalho = getElementByTagNameIgnoreNS(xmlDoc, 'cabecalho') || xmlDoc
  const identificacaoTransacao = getElementByTagNameIgnoreNS(cabecalho, 'identificacaoTransacao') || cabecalho
  const sequencialTransacao = extractText(identificacaoTransacao, 'sequencialTransacao')
  const dataRegistroTransacao = extractText(identificacaoTransacao, 'dataRegistroTransacao')
  const horaRegistroTransacao = extractText(identificacaoTransacao, 'horaRegistroTransacao')

  const origem = getElementByTagNameIgnoreNS(cabecalho, 'origem') || cabecalho
  const identificacaoPrestador = getElementByTagNameIgnoreNS(origem, 'identificacaoPrestador') || origem
  const codigoPrestadorNaOperadora = extractText(identificacaoPrestador, 'codigoPrestadorNaOperadora')

  const destino = getElementByTagNameIgnoreNS(cabecalho, 'destino') || cabecalho
  const registroANS = extractText(destino, 'registroANS')
  const nomeOperadora = extractText(destino, 'nomeOperadora')

  const padrao = extractText(cabecalho, 'Padrao') || extractText(cabecalho, 'padrao')

  // Dados do prestadorParaOperadora
  const prestadorParaOperadora = getElementByTagNameIgnoreNS(xmlDoc, 'prestadorParaOperadora') || xmlDoc

  // Coletar todas as guias
  const todasGuias = []
  let numeroProtocolo = ''
  let numeroLote = ''

  if (isDemoAnaliseConta) {
    // Formato 4.03.00: demonstrativoAnaliseConta > dadosProtocolo > relacaoGuias
    const demonstrativos = getElementsByTagNameIgnoreNS(xmlDoc, 'demonstrativoAnaliseConta')
    
    for (const demo of demonstrativos) {
      const dadosProtocolo = getElementByTagNameIgnoreNS(demo, 'dadosProtocolo')
      if (dadosProtocolo) {
        numeroProtocolo = extractText(dadosProtocolo, 'numeroProtocolo')
        numeroLote = extractText(dadosProtocolo, 'numeroLote')
      }
      
      const relacaoGuias = getElementsByTagNameIgnoreNS(demo, 'relacaoGuias')
      for (const guia of relacaoGuias) {
        todasGuias.push(guia)
      }
    }
  } else {
    // Formato 4.02.00: relacaoGuias direto
    const relacaoGuias = getElementsByTagNameIgnoreNS(xmlDoc, 'relacaoGuias')
    todasGuias.push(...relacaoGuias)
    
    const dadosProtocolo = getElementByTagNameIgnoreNS(xmlDoc, 'dadosProtocolo')
    if (dadosProtocolo) {
      numeroProtocolo = extractText(dadosProtocolo, 'numeroProtocolo')
      numeroLote = extractText(dadosProtocolo, 'numeroLote')
    }
  }

  // Processar cada guia
  const guias = []
  
  for (const guia of todasGuias) {
    // Dados básicos da guia
    const numeroGuiaPrestador = extractText(guia, 'numeroGuiaPrestador')
    const numeroGuiaOperadora = extractText(guia, 'numeroGuiaOperadora')
    const senha = extractText(guia, 'senha')
    const valorInformadoGuia = extractNumber(guia, 'valorInformadoGuia')
    const valorProcessadoGuia = extractNumber(guia, 'valorProcessadoGuia')
    const valorGlosaGuia = extractNumber(guia, 'valorGlosaGuia')
    
    const glosas = []
    
    // TIPO 1: Glosa na guia inteira (motivoGlosaGuia)
    const motivoGlosaGuia = getElementByTagNameIgnoreNS(guia, 'motivoGlosaGuia')
    if (motivoGlosaGuia) {
      const codigoGlosa = extractText(motivoGlosaGuia, 'codigoGlosa')
      const descricaoGlosa = extractText(motivoGlosaGuia, 'descricaoGlosa')
      const descricaoFormatada = CODIGOS_GLOSA_ANS[codigoGlosa] || descricaoGlosa || `Código de glosa: ${codigoGlosa}`
      
      glosas.push({
        sequencial: 'GUIA',
        codigoProcedimento: '',
        descricaoProcedimento: `GUIA INTEGRAL - ${descricaoFormatada.substring(0, 150)}`,
        dataRealizacao: new Date().toISOString().split('T')[0],
        valor_informado: valorInformadoGuia,
        valor_processado: valorProcessadoGuia,
        codigoTabela: '00',
        grauParticipacao: '00',
        tipo: codigoGlosa,
        descricao_glosa: descricaoFormatada,
        valor: valorGlosaGuia,
        valor_recursado: valorGlosaGuia,
        justificativa: ''
      })
    }
    
    // TIPO 2: Glosa por item (detalhesGuia)
    const detalhesGuias = getElementsByTagNameIgnoreNS(guia, 'detalhesGuia')
    
    for (const detalhe of detalhesGuias) {
      const sequencial = extractText(detalhe, 'sequencialItem')
      const dataRealizacao = extractText(detalhe, 'dataRealizacao')
      const valorInformado = extractNumber(detalhe, 'valorInformado')
      const valorProcessado = extractNumber(detalhe, 'valorProcessado')
      const qtdExecutada = extractNumber(detalhe, 'qtdExecutada') || 1
      const grauParticipacao = extractText(detalhe, 'grauParticipacao')
      
      // Dados do procedimento
      const procedimento = getElementByTagNameIgnoreNS(detalhe, 'procedimento')
      let codigoTabela = '', codigoProcedimento = '', descricaoProcedimento = ''
      
      if (procedimento) {
        codigoTabela = extractText(procedimento, 'codigoTabela')
        codigoProcedimento = extractText(procedimento, 'codigoProcedimento')
        descricaoProcedimento = extractText(procedimento, 'descricaoProcedimento')
      }
      
      // Buscar glosas do item
      const relacaoGlosa = getElementByTagNameIgnoreNS(detalhe, 'relacaoGlosa')
      if (relacaoGlosa) {
        const tipoGlosa = extractText(relacaoGlosa, 'tipoGlosa') || extractText(relacaoGlosa, 'codigoGlosa')
        const valorGlosa = extractNumber(relacaoGlosa, 'valorGlosa')
        const descricaoGlosa = CODIGOS_GLOSA_ANS[tipoGlosa] || `Código de glosa: ${tipoGlosa}`
        
        if (tipoGlosa) {
          glosas.push({
            sequencial,
            codigoProcedimento,
            descricaoProcedimento: descricaoProcedimento.substring(0, 200),
            dataRealizacao,
            valor_informado: valorInformado / qtdExecutada,
            valor_processado: valorProcessado / qtdExecutada,
            codigoTabela,
            grauParticipacao,
            tipo: tipoGlosa,
            descricao_glosa: descricaoGlosa,
            valor: valorGlosa / qtdExecutada,
            valor_recursado: valorGlosa / qtdExecutada,
            justificativa: ''
          })
        }
      }
    }
    
    if (glosas.length > 0 && numeroGuiaPrestador) {
      guias.push({
        numero: numeroGuiaPrestador,
        numeroGuiaOperadora,
        senha,
        glosas,
        totalGlosa: glosas.reduce((sum, g) => sum + g.valor, 0)
      })
    }
  }
  
  return {
    guias,
    dadosCabecalho: {
      sequencialTransacao,
      dataRegistroTransacao,
      horaRegistroTransacao,
      codigoPrestadorNaOperadora,
      registroANS,
      nomeOperadora,
      padrao,
      numeroProtocolo,
      numeroLote
    },
    totalGuias: guias.length,
    totalGlosas: guias.reduce((sum, g) => sum + g.glosas.length, 0),
    valorTotalGlosas: guias.reduce((sum, g) => sum + g.totalGlosa, 0)
  }
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function Recursos() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [dadosImportados, setDadosImportados] = useState(null)
  const [showPreview, setShowPreview] = useState(false)
  const [massJustify, setMassJustify] = useState('')
  const [allExpanded, setAllExpanded] = useState(true)
  const fileInputRef = useRef(null)

  const [conciliacao, setConciliacao] = useState(null)
  const [glosasExistentes, setGlosasExistentes] = useState([])

  useEffect(() => {
    carregarDadosConciliacao()
  }, [id])

  const carregarDadosConciliacao = async () => {
    setLoading(true)
    try {
      const { data: conc } = await supabase
        .from('conciliacoes')
        .select('*, unidades(nome), convenios(nome)')
        .eq('id', id)
        .single()
      setConciliacao(conc)

      const { data: glos } = await supabase
        .from('glosas')
        .select('*')
        .eq('conciliacao_id', id)
        .eq('possui_recurso', false)
      setGlosasExistentes(glos || [])
    } catch (error) {
      console.error('Erro:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleFileSelect = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.xml')) {
      notify.error('Selecione um arquivo XML válido')
      return
    }

    setUploading(true)
    try {
      const text = await file.text()
      const dados = await parseXMLDemonstrativo(text)
      
      if (dados.guias.length === 0) {
        notify.error('Nenhuma guia com glosa encontrada no XML')
        return
      }
      
      setDadosImportados(dados)
      setShowPreview(true)
    } catch (error) {
      console.error('Erro ao processar XML:', error)
      notify.error(`Erro ao processar XML: ${error.message}`)
    } finally {
      setUploading(false)
    }
  }

  const handleSelectAll = () => {
    if (!dadosImportados) return
    const novasGuias = dadosImportados.guias.map(guia => ({
      ...guia,
      glosas: guia.glosas.map(glosa => ({ ...glosa, selected: true }))
    }))
    setDadosImportados({ ...dadosImportados, guias: novasGuias })
  }

  const handleDeselectAll = () => {
    if (!dadosImportados) return
    const novasGuias = dadosImportados.guias.map(guia => ({
      ...guia,
      glosas: guia.glosas.map(glosa => ({ ...glosa, selected: false }))
    }))
    setDadosImportados({ ...dadosImportados, guias: novasGuias })
  }

  const handleToggleGuia = (guiaIndex) => {
    if (!dadosImportados) return
    const novasGuias = [...dadosImportados.guias]
    const guia = novasGuias[guiaIndex]
    const allSelected = guia.glosas.every(g => g.selected)
    guia.glosas = guia.glosas.map(g => ({ ...g, selected: !allSelected }))
    setDadosImportados({ ...dadosImportados, guias: novasGuias })
  }

  const handleToggleItem = (guiaIndex, itemIndex) => {
    if (!dadosImportados) return
    const novasGuias = [...dadosImportados.guias]
    novasGuias[guiaIndex].glosas[itemIndex].selected = !novasGuias[guiaIndex].glosas[itemIndex].selected
    setDadosImportados({ ...dadosImportados, guias: novasGuias })
  }

  const handleValorRecursadoChange = (guiaIndex, itemIndex, valor) => {
    if (!dadosImportados) return
    const novasGuias = [...dadosImportados.guias]
    novasGuias[guiaIndex].glosas[itemIndex].valor_recursado = parseFloat(valor) || 0
    setDadosImportados({ ...dadosImportados, guias: novasGuias })
  }

  const handleJustificativaChange = (guiaIndex, itemIndex, justificativa) => {
    if (!dadosImportados) return
    const novasGuias = [...dadosImportados.guias]
    novasGuias[guiaIndex].glosas[itemIndex].justificativa = justificativa
    setDadosImportados({ ...dadosImportados, guias: novasGuias })
  }

  const handleApplyMassJustify = () => {
    if (!massJustify.trim()) {
      notify.error('Digite uma justificativa antes de aplicar')
      return
    }
    if (!dadosImportados) return
    const novasGuias = dadosImportados.guias.map(guia => ({
      ...guia,
      glosas: guia.glosas.map(glosa => 
        glosa.selected ? { ...glosa, justificativa: massJustify } : glosa
      )
    }))
    setDadosImportados({ ...dadosImportados, guias: novasGuias })
    notify.success('Justificativa aplicada aos itens selecionados')
  }

  const handleApplyGuiaJustify = (guiaIndex, justificativa) => {
    if (!justificativa.trim()) {
      notify.error('Digite uma justificativa para aplicar')
      return
    }
    if (!dadosImportados) return
    const novasGuias = [...dadosImportados.guias]
    novasGuias[guiaIndex].glosas = novasGuias[guiaIndex].glosas.map(glosa =>
      glosa.selected ? { ...glosa, justificativa } : glosa
    )
    setDadosImportados({ ...dadosImportados, guias: novasGuias })
    notify.success('Justificativa aplicada aos itens selecionados desta guia')
  }

  const handleConfirmarImportacao = async () => {
    if (!dadosImportados) return
    
    const selectedItems = dadosImportados.guias.reduce((total, guia) => 
      total + guia.glosas.filter(g => g.selected).length, 0
    )
    
    if (selectedItems === 0) {
      notify.error('Selecione pelo menos um item para recursar')
      return
    }
    
    setProcessing(true)
    try {
      let recursosInseridos = 0
      let valorTotal = 0
      const glosasAtualizadas = []
      
      for (const guia of dadosImportados.guias) {
        for (const glosa of guia.glosas) {
          if (!glosa.selected) continue
          
          // Buscar glosa existente pelo código
          const glosaExistente = glosasExistentes.find(g => g.codigo_glosa === glosa.tipo)
          
          let glosaId = null
          if (glosaExistente) {
            glosaId = glosaExistente.id
            glosasAtualizadas.push(glosaId)
          } else {
            // Criar nova glosa
            const { data: novaGlosa, error: glosaError } = await supabase
              .from('glosas')
              .insert({
                tenant_id: conciliacao.tenant_id,
                conciliacao_id: id,
                unidade_id: conciliacao.unidade_id,
                convenio_id: conciliacao.convenio_id,
                codigo_glosa: glosa.tipo,
                descricao: glosa.descricao_glosa.substring(0, 255),
                motivo: glosa.justificativa?.substring(0, 500),
                valor: glosa.valor_recursado,
                status: 'em_recurso',
                data_identificacao: new Date().toISOString().split('T')[0],
                possui_recurso: true,
                metadata: {
                  origem: 'XML_DEMONSTRATIVO',
                  numero_guia: guia.numero,
                  senha: guia.senha,
                  sequencial_item: glosa.sequencial,
                  descricao_procedimento: glosa.descricaoProcedimento,
                  data_realizacao: glosa.dataRealizacao
                }
              })
              .select()
              .single()
            
            if (glosaError) throw glosaError
            glosaId = novaGlosa.id
          }
          
          // Criar recurso
          const recursoData = {
            tenant_id: conciliacao.tenant_id,
            conciliacao_id: id,
            glosa_id: glosaId,
            unidade_id: conciliacao.unidade_id,
            numero_protocolo: dadosImportados.dadosCabecalho.numeroProtocolo || `REC-${Date.now()}`,
            data_abertura: new Date().toISOString().split('T')[0],
            valor_solicitado: glosa.valor_recursado,
            valor_deferido: 0,
            status: 'aberto',
            justificativa: glosa.justificativa,
            metadata: {
              origem: 'XML_DEMONSTRATIVO',
              numero_guia_origem: guia.numero,
              senha: guia.senha,
              sequencial_item: glosa.sequencial,
              cod_glosa: glosa.tipo,
              descricao_glosa: glosa.descricao_glosa,
              descricao_procedimento: glosa.descricaoProcedimento,
              data_realizacao: glosa.dataRealizacao,
              codigo_tabela: glosa.codigoTabela,
              grau_participacao: glosa.grauParticipacao,
              sequencial_transacao: dadosImportados.dadosCabecalho.sequencialTransacao,
              codigo_prestador: dadosImportados.dadosCabecalho.codigoPrestadorNaOperadora,
              registro_ans: dadosImportados.dadosCabecalho.registroANS,
              nome_operadora: dadosImportados.dadosCabecalho.nomeOperadora
            }
          }
          
          const { error: recursoError } = await supabase.from('recursos').insert(recursoData)
          if (recursoError) throw recursoError
          
          recursosInseridos++
          valorTotal += glosa.valor_recursado
        }
      }
      
      // Atualizar glosas existentes
      if (glosasAtualizadas.length > 0) {
        await supabase
          .from('glosas')
          .update({ possui_recurso: true, status: 'em_recurso' })
          .in('id', glosasAtualizadas)
      }
      
      // Atualizar total na conciliação
      await supabase
        .from('conciliacoes')
        .update({ valor_recurso: (conciliacao.valor_recurso || 0) + valorTotal })
        .eq('id', id)
      
      notify.success(`${recursosInseridos} recurso(s) importado(s)! Total: ${formatCurrency(valorTotal)}`)
      
      setShowPreview(false)
      setDadosImportados(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      carregarDadosConciliacao()
    } catch (error) {
      console.error('Erro:', error)
      notify.error(`Erro ao importar: ${error.message}`)
    } finally {
      setProcessing(false)
    }
  }

  const handleCancelar = () => {
    setShowPreview(false)
    setDadosImportados(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const valorTotalSelecionado = dadosImportados?.guias.reduce(
    (total, guia) => total + guia.glosas.filter(g => g.selected).reduce((sum, g) => sum + (g.valor_recursado || 0), 0),
    0
  ) || 0

  const totalItensSelecionados = dadosImportados?.guias.reduce(
    (total, guia) => total + guia.glosas.filter(g => g.selected).length,
    0
  ) || 0

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-purple-600"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b px-4 py-3 flex items-center gap-3 sticky top-0 z-10 shadow-sm">
        <Link to="/conciliacao" className="p-1.5 hover:bg-gray-100 rounded-lg">
          <ArrowLeft className="w-5 h-5 text-gray-600" />
        </Link>
        <div>
          <h1 className="text-lg font-bold flex items-center gap-2">
            <FileText className="w-5 h-5 text-purple-600" />
            Recursos de Glosa
          </h1>
          <p className="text-sm text-gray-600">Conciliação: {conciliacao?.numero_lote}</p>
        </div>
      </div>

      <div className="p-6">
        {/* Cards Resumo */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-xl p-4 border-l-4 border-l-red-500 shadow-sm">
            <p className="text-xs text-gray-500">Total Glosas</p>
            <p className="font-bold text-red-600 text-xl">
              {formatCurrency(glosasExistentes.reduce((s, g) => s + (g.valor || 0), 0))}
            </p>
            <p className="text-xs text-gray-400">{glosasExistentes.length} glosa(s)</p>
          </div>
          <div className="bg-white rounded-xl p-4 border-l-4 border-l-purple-500 shadow-sm">
            <p className="text-xs text-gray-500">Total Recursos</p>
            <p className="font-bold text-purple-600 text-xl">
              {formatCurrency(conciliacao?.valor_recurso || 0)}
            </p>
            <p className="text-xs text-gray-400">Recursos já registrados</p>
          </div>
          <div className="bg-white rounded-xl p-4 border-l-4 border-l-blue-500 shadow-sm">
            <p className="text-xs text-gray-500">Disponível para Recurso</p>
            <p className="font-bold text-blue-600 text-xl">
              {formatCurrency(glosasExistentes.reduce((s, g) => s + (g.valor || 0), 0) - (conciliacao?.valor_recurso || 0))}
            </p>
            <p className="text-xs text-gray-400">Valor pendente</p>
          </div>
          <div className="bg-white rounded-xl p-4 border-l-4 border-l-green-500 shadow-sm">
            <p className="text-xs text-gray-500">Taxa de Sucesso</p>
            <p className="font-bold text-green-600 text-xl">
              {conciliacao?.valor_recurso > 0 ? Math.round((conciliacao.valor_deferido || 0) / conciliacao.valor_recurso * 100) : 0}%
            </p>
            <p className="text-xs text-gray-400">Recursos deferidos</p>
          </div>
        </div>

        {/* Área de Upload */}
        <div className="bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-200 rounded-xl p-5 mb-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-purple-100 rounded-lg">
              <FileUp className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <h3 className="font-medium text-gray-900">Importar Demonstrativo de Análise de Conta</h3>
              <p className="text-xs text-gray-600">Upload do arquivo XML de retorno da operadora (Padrão ANS TISS 4.02.00 / 4.03.00)</p>
            </div>
          </div>
          
          <input
            ref={fileInputRef}
            type="file"
            accept=".xml"
            onChange={handleFileSelect}
            className="hidden"
            id="xml-demo-upload"
          />
          
          <label
            htmlFor="xml-demo-upload"
            className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 cursor-pointer text-sm"
          >
            <Upload className="w-4 h-4" />
            {uploading ? 'Processando...' : 'Selecionar XML do Demonstrativo'}
          </label>
          
          <p className="text-xs text-gray-500 mt-2">
            O sistema extrairá automaticamente todas as guias e glosas, permitindo selecionar quais itens recursar.
          </p>
        </div>

        {/* Modal de Preview */}
        {showPreview && dadosImportados && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-hidden flex flex-col">
              {/* Header do Modal */}
              <div className="p-4 border-b bg-purple-50 flex justify-between items-center shrink-0">
                <div>
                  <h3 className="font-bold text-gray-900 text-lg">Prévia da Importação</h3>
                  <p className="text-xs text-gray-600">
                    Protocolo: {dadosImportados.dadosCabecalho.numeroProtocolo || 'N/A'} | 
                    Guias: {dadosImportados.totalGuias} | 
                    Glosas: {dadosImportados.totalGlosas} | 
                    Valor Total: {formatCurrency(dadosImportados.valorTotalGlosas)}
                  </p>
                </div>
                <button onClick={handleCancelar} className="p-1.5 hover:bg-white/50 rounded">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Toolbar */}
              <div className="p-4 border-b bg-gray-50 flex flex-wrap gap-2 justify-between items-center shrink-0">
                <div className="flex gap-2">
                  <button onClick={handleSelectAll} className="px-3 py-1.5 text-sm bg-green-100 text-green-700 rounded-lg hover:bg-green-200 flex items-center gap-1">
                    <CheckSquare className="w-4 h-4" /> Selecionar Todos
                  </button>
                  <button onClick={handleDeselectAll} className="px-3 py-1.5 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 flex items-center gap-1">
                    <Square className="w-4 h-4" /> Desmarcar Todos
                  </button>
                  <button onClick={() => setAllExpanded(!allExpanded)} className="px-3 py-1.5 text-sm bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 flex items-center gap-1">
                    {allExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    {allExpanded ? 'Recolher' : 'Expandir'} Guias
                  </button>
                </div>
                <div className="text-sm">
                  <span className="font-medium">Selecionados: {totalItensSelecionados} itens</span>
                  <span className="ml-3 font-bold text-purple-600">Total: {formatCurrency(valorTotalSelecionado)}</span>
                </div>
              </div>

              {/* Justificativa em Massa */}
              <div className="p-4 bg-yellow-50 border-b shrink-0">
                <div className="flex gap-3 items-start">
                  <textarea
                    value={massJustify}
                    onChange={(e) => setMassJustify(e.target.value)}
                    placeholder="Justificativa em massa para todos os itens selecionados..."
                    className="flex-1 px-3 py-2 border rounded-lg text-sm resize-none"
                    rows={2}
                  />
                  <button onClick={handleApplyMassJustify} className="px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 text-sm whitespace-nowrap">
                    Aplicar aos Selecionados
                  </button>
                </div>
              </div>

              {/* Lista de Guias */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {dadosImportados.guias.map((guia, guiaIndex) => {
                  const guiaSelecionada = guia.glosas.some(g => g.selected)
                  const totalGlosaGuia = guia.glosas.reduce((sum, g) => sum + g.valor, 0)
                  const totalSelecionadoGuia = guia.glosas.filter(g => g.selected).reduce((sum, g) => sum + (g.valor_recursado || 0), 0)
                  
                  return (
                    <div key={guiaIndex} className="border rounded-xl overflow-hidden bg-white shadow-sm">
                      {/* Header da Guia */}
                      <div 
                        className={`p-4 cursor-pointer flex justify-between items-center ${guiaSelecionada ? 'bg-purple-50' : 'bg-gray-50'} hover:bg-gray-100 transition`}
                        onClick={() => handleToggleGuia(guiaIndex)}
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={guia.glosas.every(g => g.selected)}
                            onChange={(e) => { e.stopPropagation(); handleToggleGuia(guiaIndex) }}
                            className="w-4 h-4 rounded"
                            onClick={(e) => e.stopPropagation()}
                          />
                          <Building2 className="w-5 h-5 text-gray-500" />
                          <div>
                            <p className="font-medium">Guia: {guia.numero}</p>
                            <p className="text-xs text-gray-500">Senha: {guia.senha}</p>
                          </div>
                          <div className="flex gap-2 ml-4">
                            <span className="text-xs bg-gray-200 px-2 py-0.5 rounded-full">{guia.glosas.length} itens</span>
                            <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full">Glosa: {formatCurrency(totalGlosaGuia)}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-purple-600">{formatCurrency(totalSelecionadoGuia)}</span>
                          {allExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                        </div>
                      </div>

                      {/* Conteúdo da Guia */}
                      {allExpanded && (
                        <div className="p-4 border-t">
                          {/* Justificativa rápida para a guia */}
                          <div className="mb-4 flex gap-2">
                            <input
                              type="text"
                              placeholder="Justificativa para todos os itens selecionados desta guia..."
                              className="flex-1 px-3 py-2 border rounded-lg text-sm"
                              id={`guia-justify-${guiaIndex}`}
                            />
                            <button
                              onClick={() => {
                                const justifyInput = document.getElementById(`guia-justify-${guiaIndex}`)
                                handleApplyGuiaJustify(guiaIndex, justifyInput?.value || '')
                                if (justifyInput) justifyInput.value = ''
                              }}
                              className="px-3 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 text-sm"
                            >
                              Aplicar
                            </button>
                          </div>

                          {/* Tabela de Itens */}
                          <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                              <thead className="bg-gray-50">
                                <tr>
                                  <th className="px-3 py-2 text-left w-10">
                                    <input type="checkbox" className="w-4 h-4 rounded" />
                                  </th>
                                  <th className="px-3 py-2 text-left w-16">Seq</th>
                                  <th className="px-3 py-2 text-left w-24">Código</th>
                                  <th className="px-3 py-2 text-left">Procedimento</th>
                                  <th className="px-3 py-2 text-left w-24">Data</th>
                                  <th className="px-3 py-2 text-right w-28">Valor Informado</th>
                                  <th className="px-3 py-2 text-right w-28">Valor Processado</th>
                                  <th className="px-3 py-2 text-right w-28">Valor Glosa</th>
                                  <th className="px-3 py-2 text-left w-24">Cód. Glosa</th>
                                  <th className="px-3 py-2 text-right w-28">Valor a Recursar</th>
                                  <th className="px-3 py-2 text-left min-w-[250px]">Justificativa</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y">
                                {guia.glosas.map((glosa, itemIndex) => (
                                  <tr key={itemIndex} className={glosa.selected ? 'bg-green-50' : ''}>
                                    <td className="px-3 py-2">
                                      <input
                                        type="checkbox"
                                        checked={glosa.selected}
                                        onChange={() => handleToggleItem(guiaIndex, itemIndex)}
                                        className="w-4 h-4 rounded"
                                      />
                                    </td>
                                    <td className="px-3 py-2">{glosa.sequencial}</td>
                                    <td className="px-3 py-2 font-mono text-xs">{glosa.codigoProcedimento || '-'}</td>
                                    <td className="px-3 py-2">
                                      <p className="line-clamp-2">{glosa.descricaoProcedimento || glosa.descricao_glosa}</p>
                                      {glosa.codigoTabela !== '00' && (
                                        <p className="text-xs text-gray-500">Tabela: {glosa.codigoTabela}</p>
                                      )}
                                    </td>
                                    <td className="px-3 py-2">
                                      {glosa.dataRealizacao && glosa.dataRealizacao !== '0001-01-01' 
                                        ? new Date(glosa.dataRealizacao).toLocaleDateString('pt-BR')
                                        : '-'}
                                    </td>
                                    <td className="px-3 py-2 text-right text-blue-600">{formatCurrency(glosa.valor_informado)}</td>
                                    <td className="px-3 py-2 text-right text-cyan-600">{formatCurrency(glosa.valor_processado)}</td>
                                    <td className="px-3 py-2 text-right text-red-600 font-medium">{formatCurrency(glosa.valor)}</td>
                                    <td className="px-3 py-2">
                                      <span className="tooltip-custom cursor-help inline-block px-2 py-0.5 bg-gray-200 rounded-full text-xs font-mono">
                                        {glosa.tipo}
                                        <span className="tooltip-text">{glosa.descricao_glosa}</span>
                                      </span>
                                    </td>
                                    <td className="px-3 py-2">
                                      <input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        max={glosa.valor}
                                        value={glosa.valor_recursado}
                                        onChange={(e) => handleValorRecursadoChange(guiaIndex, itemIndex, e.target.value)}
                                        className="w-28 px-2 py-1 border rounded text-right font-medium"
                                        disabled={!glosa.selected}
                                      />
                                    </td>
                                    <td className="px-3 py-2">
                                      <textarea
                                        value={glosa.justificativa}
                                        onChange={(e) => handleJustificativaChange(guiaIndex, itemIndex, e.target.value)}
                                        className="w-full px-2 py-1 border rounded text-sm resize-none"
                                        rows={2}
                                        placeholder={glosa.selected ? "Justificativa do recurso..." : ""}
                                        disabled={!glosa.selected}
                                      />
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>

              {/* Footer do Modal */}
              <div className="p-4 border-t bg-gray-50 flex justify-end gap-3 shrink-0">
                <button onClick={handleCancelar} className="px-4 py-2 border rounded-lg hover:bg-white text-sm">
                  Cancelar
                </button>
                <button
                  onClick={handleConfirmarImportacao}
                  disabled={processing || totalItensSelecionados === 0}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 text-sm flex items-center gap-2"
                >
                  {processing ? <Loader className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  {processing ? 'Importando...' : `Importar ${totalItensSelecionados} recurso(s)`}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
