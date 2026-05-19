import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { 
  Plus, DollarSign, AlertCircle, Paperclip, Eye, Trash2, 
  ChevronDown, ChevronRight, Image, File, FileCode, ArrowLeft,
  X, CheckCircle, Upload, Hash, FileText, Loader, FileUp, Check, 
  AlertTriangle, List, ExternalLink, Database, Search, Info,
  Calendar, Building2, CreditCard, User, Phone, Mail, MapPin,
  Clock, FileWarning, Receipt, ClipboardList, Stethoscope, Pill,
  Activity, Heart, Shield, Truck, Package, Settings, HelpCircle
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
// FUNÇÕES AUXILIARES PARA NAMESPACES
// =============================================

const getElementText = (element, tagName) => {
  if (!element) return ''
  
  let found = element.getElementsByTagName(`ans:${tagName}`)[0]
  if (found) return found.textContent || ''
  
  found = element.getElementsByTagName(tagName)[0]
  if (found) return found.textContent || ''
  
  const allElements = element.getElementsByTagName('*')
  for (let i = 0; i < allElements.length; i++) {
    if (allElements[i].localName === tagName) {
      return allElements[i].textContent || ''
    }
  }
  
  return ''
}

const getElements = (element, tagName) => {
  if (!element) return []
  
  let elements = element.getElementsByTagName(`ans:${tagName}`)
  if (elements.length > 0) return Array.from(elements)
  
  elements = element.getElementsByTagName(tagName)
  if (elements.length > 0) return Array.from(elements)
  
  const allElements = element.getElementsByTagName('*')
  const result = []
  for (let i = 0; i < allElements.length; i++) {
    if (allElements[i].localName === tagName) {
      result.push(allElements[i])
    }
  }
  
  return result
}

const findNestedElement = (element, tagName) => {
  if (!element) return null
  
  let found = getElements(element, tagName)[0]
  if (found) return found
  
  const children = element.childNodes
  for (let i = 0; i < children.length; i++) {
    if (children[i].nodeType === 1) {
      found = findNestedElement(children[i], tagName)
      if (found) return found
    }
  }
  
  return null
}

// =============================================
// FUNÇÃO CORRIGIDA PARA PARSE DE NÚMEROS
// =============================================
const parseNumber = (value) => {
  if (!value) return 0
  
  let str = String(value).trim()
  
  if (typeof value === 'number') return value
  
  str = str.replace(/[^\d,.-]/g, '')
  
  if (str.includes(',')) {
    str = str.replace(/\./g, '')
    str = str.replace(',', '.')
  }
  
  const parsed = parseFloat(str)
  return isNaN(parsed) ? 0 : parsed
}

// =============================================
// COMPONENTE: UploadAnexo
// =============================================
const UploadAnexo = ({ conciliacaoId, categoria, onUploaded, tenantId }) => {
  const [uploading, setUploading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [descricao, setDescricao] = useState('')

  const handleFileSelect = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setUploading(true)
    try {
      const fileName = `${tenantId}/${categoria}/${Date.now()}_${file.name}`
      const { error } = await supabase.storage.from('anexos').upload(fileName, file)
      if (error) throw error
      const { data: { publicUrl } } = supabase.storage.from('anexos').getPublicUrl(fileName)
      await supabase.from('anexos').insert({ 
        tenant_id: tenantId, 
        conciliacao_id: conciliacaoId, 
        categoria, 
        nome: file.name, 
        descricao, 
        url: publicUrl, 
        tipo: file.type, 
        tamanho: file.size 
      })
      setDescricao('')
      setShowForm(false)
      onUploaded()
    } catch (error) { 
      console.error('Erro ao enviar:', error)
      alert('Erro ao enviar arquivo') 
    } finally { 
      setUploading(false) 
    }
  }

  return (
    <div>
      {!showForm ? (
        <button onClick={() => setShowForm(true)} className="flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-700">
          <Plus className="w-3.5 h-3.5" /> Adicionar anexo
        </button>
      ) : (
        <div className="border rounded-lg p-3 bg-gray-50">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium">Novo Anexo</span>
            <button onClick={() => setShowForm(false)}><X className="w-3.5 h-3.5" /></button>
          </div>
          <input type="text" placeholder="Descrição" value={descricao} onChange={(e) => setDescricao(e.target.value)} className="w-full px-2.5 py-1.5 border rounded-lg mb-2 text-xs" />
          <div className="flex items-center gap-2">
            <input type="file" onChange={handleFileSelect} className="hidden" id={`upload-${Date.now()}`} />
            <label htmlFor={`upload-${Date.now()}`} className="flex-1 px-3 py-1.5 border-2 border-dashed border-gray-300 rounded-lg text-center cursor-pointer text-xs">
              <Upload className="w-3.5 h-3.5 inline mr-1" /> {uploading ? 'Enviando...' : 'Selecionar'}
            </label>
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: SecaoAnexos
// =============================================
const SecaoAnexos = ({ titulo, categoria, anexos, conciliacaoId, tenantId, onRefresh }) => {
  const [expanded, setExpanded] = useState(true)
  const anexosFiltrados = anexos.filter(a => a.categoria === categoria)
  
  return (
    <div className="border rounded-lg overflow-hidden bg-white">
      <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center justify-between px-4 py-2.5 bg-gray-50 hover:bg-gray-100">
        <div className="flex items-center gap-2">
          <Paperclip className="w-4 h-4 text-gray-500" />
          <span className="font-medium text-sm">{titulo}</span>
          {anexosFiltrados.length > 0 && (
            <span className="px-1.5 py-0.5 bg-blue-100 text-blue-700 text-xs rounded-full">{anexosFiltrados.length}</span>
          )}
        </div>
        {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
      </button>
      {expanded && (
        <div className="p-4">
          {anexosFiltrados.length === 0 ? (
            <div className="text-center py-6">
              <Paperclip className="w-8 h-8 text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-500">Nenhum anexo</p>
            </div>
          ) : (
            <div className="space-y-2 mb-4 max-h-64 overflow-y-auto">
              {anexosFiltrados.map((anexo) => (
                <div key={anexo.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="p-2 bg-gray-100 rounded">
                      {anexo.tipo?.includes('image') ? <Image className="w-4 h-4 text-blue-600" /> : 
                       anexo.tipo?.includes('pdf') ? <File className="w-4 h-4 text-red-600" /> : 
                       <FileCode className="w-4 h-4 text-purple-600" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{anexo.nome}</p>
                      <p className="text-xs text-gray-400">{new Date(anexo.created_at).toLocaleDateString('pt-BR')}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => window.open(anexo.url, '_blank')} className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded">
                      <Eye className="w-4 h-4" />
                    </button>
                    <button onClick={async () => { 
                      if (confirm('Excluir este anexo?')) { 
                        await supabase.from('anexos').delete().eq('id', anexo.id)
                        onRefresh() 
                      } 
                    }} className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <UploadAnexo conciliacaoId={conciliacaoId} categoria={categoria} tenantId={tenantId} onUploaded={onRefresh} />
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: UploadXMLGlosas (Parser Completo)
// =============================================
const UploadXMLGlosas = ({ conciliacaoId, tenantId, conciliacao, onProcessado, valorDisponivel }) => {
  const [uploading, setUploading] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [preview, setPreview] = useState(null)
  const [glosasEncontradas, setGlosasEncontradas] = useState([])
  const [guiasCompletas, setGuiasCompletas] = useState([])
  const [showPreview, setShowPreview] = useState(false)
  const [versaoPadrao, setVersaoPadrao] = useState('')
  const [dadosDemonstrativo, setDadosDemonstrativo] = useState({
    registroANS: '',
    numeroDemonstrativo: '',
    nomeOperadora: '',
    cnpjOperadora: '',
    dataEmissao: '',
    numeroProtocolo: '',
    numeroLote: '',
    dataProtocolo: '',
    situacaoProtocolo: '',
    valorInformadoProtocolo: 0,
    valorProcessadoProtocolo: 0,
    valorLiberadoProtocolo: 0,
    valorGlosaProtocolo: 0,
    valorInformadoGeral: 0,
    valorProcessadoGeral: 0,
    valorLiberadoGeral: 0,
    valorGlosaGeral: 0
  })
  const fileInputRef = useRef(null)

  const buscarDescricaoGlosa = async (codigoGlosa) => {
    if (!codigoGlosa) return null
    
    if (CODIGOS_GLOSA_ANS[codigoGlosa]) {
      return CODIGOS_GLOSA_ANS[codigoGlosa]
    }
    
    try {
      const { data, error } = await supabase
        .rpc('buscar_descricao_glosa', { codigo_glosa: codigoGlosa })
      
      if (error) throw error
      return data || CODIGOS_GLOSA_ANS[codigoGlosa] || null
    } catch (error) {
      console.error('Erro ao buscar descrição da glosa:', error)
      return CODIGOS_GLOSA_ANS[codigoGlosa] || null
    }
  }

  const processarGuia = async (guia, dadosProtocolo, dadosCabecalho) => {
    const numeroGuiaPrestador = getElementText(guia, 'numeroGuiaPrestador')
    const numeroGuiaOperadora = getElementText(guia, 'numeroGuiaOperadora')
    const senha = getElementText(guia, 'senha')
    const numeroCarteira = getElementText(guia, 'numeroCarteira')
    const dataInicioFat = getElementText(guia, 'dataInicioFat')
    const situacaoGuia = getElementText(guia, 'situacaoGuia')
    
    const valorInformadoGuia = parseNumber(getElementText(guia, 'valorInformadoGuia'))
    const valorProcessadoGuia = parseNumber(getElementText(guia, 'valorProcessadoGuia'))
    const valorLiberadoGuia = parseNumber(getElementText(guia, 'valorLiberadoGuia'))
    const valorGlosaGuia = parseNumber(getElementText(guia, 'valorGlosaGuia'))
    
    const detalhesGuias = getElements(guia, 'detalhesGuia')
    const itensProcessados = []
    let glosaPorItem = 0
    const codigosGlosaPorItem = []
    
    for (const detalhe of detalhesGuias) {
      const sequencialItem = getElementText(detalhe, 'sequencialItem')
      const dataRealizacao = getElementText(detalhe, 'dataRealizacao')
      const valorInformado = parseNumber(getElementText(detalhe, 'valorInformado'))
      const valorProcessado = parseNumber(getElementText(detalhe, 'valorProcessado'))
      const valorLiberado = parseNumber(getElementText(detalhe, 'valorLiberado'))
      const qtdExecutada = parseNumber(getElementText(detalhe, 'qtdExecutada')) || 1
      const grauParticipacao = getElementText(detalhe, 'grauParticipacao')
      
      const procedimento = getElements(detalhe, 'procedimento')[0]
      let codigoTabela = '', codigoProcedimento = '', descricaoProcedimento = ''
      
      if (procedimento) {
        codigoTabela = getElementText(procedimento, 'codigoTabela')
        codigoProcedimento = getElementText(procedimento, 'codigoProcedimento')
        descricaoProcedimento = getElementText(procedimento, 'descricaoProcedimento')
      }
      
      const relacaoGlosa = getElements(detalhe, 'relacaoGlosa')[0]
      let codigoGlosaItem = ''
      let valorGlosaItem = 0
      
      if (relacaoGlosa) {
        valorGlosaItem = parseNumber(getElementText(relacaoGlosa, 'valorGlosa'))
        codigoGlosaItem = getElementText(relacaoGlosa, 'tipoGlosa') || getElementText(relacaoGlosa, 'codigoGlosa')
        
        if (codigoGlosaItem) {
          codigosGlosaPorItem.push(codigoGlosaItem)
          glosaPorItem += valorGlosaItem
        }
      }
      
      itensProcessados.push({
        sequencial_item: sequencialItem,
        data_realizacao: dataRealizacao,
        codigo_tabela: codigoTabela,
        codigo_procedimento: codigoProcedimento,
        descricao_procedimento: descricaoProcedimento,
        grau_participacao: grauParticipacao,
        quantidade: qtdExecutada,
        valor_informado: valorInformado,
        valor_processado: valorProcessado,
        valor_liberado: valorLiberado,
        valor_glosa: valorGlosaItem,
        codigo_glosa: codigoGlosaItem
      })
    }
    
    let codigoGlosa = ''
    let descricaoGlosa = ''
    let motivoGlosa = ''
    
    const motivoGlosaGuia = findNestedElement(guia, 'motivoGlosaGuia')
    if (motivoGlosaGuia) {
      codigoGlosa = getElementText(motivoGlosaGuia, 'codigoGlosa')
      descricaoGlosa = getElementText(motivoGlosaGuia, 'descricaoGlosa')
      motivoGlosa = descricaoGlosa
    }
    
    if (!codigoGlosa) {
      const relacaoGlosaGuia = findNestedElement(guia, 'relacaoGlosa')
      if (relacaoGlosaGuia) {
        codigoGlosa = getElementText(relacaoGlosaGuia, 'tipoGlosa') || getElementText(relacaoGlosaGuia, 'codigoGlosa')
        if (codigoGlosa) {
          const descricaoANS = await buscarDescricaoGlosa(codigoGlosa)
          descricaoGlosa = descricaoANS || getElementText(relacaoGlosaGuia, 'descricaoGlosa') || `Código de glosa: ${codigoGlosa}`
          motivoGlosa = descricaoGlosa
        }
      }
    }
    
    if (!codigoGlosa && codigosGlosaPorItem.length > 0) {
      codigoGlosa = codigosGlosaPorItem[0]
      const descricaoANS = await buscarDescricaoGlosa(codigoGlosa)
      descricaoGlosa = descricaoANS || `Código de glosa: ${codigoGlosa}`
      motivoGlosa = descricaoGlosa
    }
    
    const valorGlosaFinal = valorGlosaGuia > 0 ? valorGlosaGuia : glosaPorItem
    
    return {
      registro_ans: dadosCabecalho?.registroANS || '',
      numero_demonstrativo: dadosCabecalho?.numeroDemonstrativo || '',
      nome_operadora: dadosCabecalho?.nomeOperadora || '',
      cnpj_operadora: dadosCabecalho?.cnpjOperadora || '',
      data_emissao: dadosCabecalho?.dataEmissao || '',
      numero_lote_prestador: dadosProtocolo?.numeroLotePrestador || '',
      numero_protocolo: dadosProtocolo?.numeroProtocolo || '',
      data_protocolo: dadosProtocolo?.dataProtocolo || '',
      situacao_protocolo: dadosProtocolo?.situacaoProtocolo || '',
      numero_guia_prestador: numeroGuiaPrestador,
      numero_guia_operadora: numeroGuiaOperadora,
      senha: senha,
      numero_carteira: numeroCarteira,
      data_inicio_fat: dataInicioFat,
      situacao_guia: situacaoGuia,
      valor_informado_guia: valorInformadoGuia,
      valor_processado_guia: valorProcessadoGuia,
      valor_liberado_guia: valorLiberadoGuia,
      valor_glosa_guia: valorGlosaFinal,
      codigo_glosa: codigoGlosa,
      descricao_glosa: descricaoGlosa,
      motivo_glosa: motivoGlosa,
      itens: itensProcessados,
      valor_informado_protocolo: dadosProtocolo?.valorInformadoProtocolo || 0,
      valor_processado_protocolo: dadosProtocolo?.valorProcessadoProtocolo || 0,
      valor_liberado_protocolo: dadosProtocolo?.valorLiberadoProtocolo || 0,
      valor_glosa_protocolo: dadosProtocolo?.valorGlosaProtocolo || 0
    }
  }

  const parseXMLTISS = async (xmlText) => {
    const parser = new DOMParser()
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml')
    
    const parserError = xmlDoc.querySelector('parsererror')
    if (parserError) throw new Error('XML inválido ou mal formatado')

    const cabecalhoPrincipal = getElements(xmlDoc, 'cabecalho')[0] || xmlDoc
    const padrao = getElementText(cabecalhoPrincipal, 'Padrao') || getElementText(cabecalhoPrincipal, 'padrao') || '4.02.00'
    const tipoTransacao = getElementText(xmlDoc, 'tipoTransacao')
    const isDemoAnaliseConta = tipoTransacao === 'DEMONSTRATIVO_ANALISE_CONTA'
    
    setVersaoPadrao(padrao)
    
    const sequencialTransacao = getElementText(cabecalhoPrincipal, 'sequencialTransacao')
    const dataRegistroTransacao = getElementText(cabecalhoPrincipal, 'dataRegistroTransacao')
    const horaRegistroTransacao = getElementText(cabecalhoPrincipal, 'horaRegistroTransacao')
    
    const destino = getElements(cabecalhoPrincipal, 'destino')[0] || cabecalhoPrincipal
    const registroANSDestino = getElementText(destino, 'registroANS')
    const nomeOperadoraDestino = getElementText(destino, 'nomeOperadora')
    
    const valorInformadoGeral = parseNumber(getElementText(xmlDoc, 'valorInformadoGeral'))
    const valorProcessadoGeral = parseNumber(getElementText(xmlDoc, 'valorProcessadoGeral'))
    const valorLiberadoGeral = parseNumber(getElementText(xmlDoc, 'valorLiberadoGeral'))
    const valorGlosaGeral = parseNumber(getElementText(xmlDoc, 'valorGlosaGeral'))
    
    let demonstrativos = []
    let guiasDiretas = []
    
    if (isDemoAnaliseConta && padrao >= '4.03.00') {
      const operadoraParaPrestador = getElements(xmlDoc, 'operadoraParaPrestador')[0] || xmlDoc
      const demonstrativosRetorno = getElements(operadoraParaPrestador, 'demonstrativosRetorno')[0] || operadoraParaPrestador
      demonstrativos = getElements(demonstrativosRetorno, 'demonstrativoAnaliseConta')
    } else {
      const prestadorParaOperadora = getElements(xmlDoc, 'prestadorParaOperadora')[0] || xmlDoc
      guiasDiretas = getElements(prestadorParaOperadora, 'relacaoGuias')
    }
    
    const todosGuiasCompletas = []
    const todasGlosas = []
    let totalGeralGlosas = 0
    let dadosDemo = null
    
    for (const demonstrativo of demonstrativos) {
      const cabecalhoDemo = getElements(demonstrativo, 'cabecalhoDemonstrativo')[0] || demonstrativo
      const dadosCabecalho = {
        registroANS: getElementText(cabecalhoDemo, 'registroANS'),
        numeroDemonstrativo: getElementText(cabecalhoDemo, 'numeroDemonstrativo'),
        nomeOperadora: getElementText(cabecalhoDemo, 'nomeOperadora'),
        cnpjOperadora: getElementText(cabecalhoDemo, 'numeroCNPJ'),
        dataEmissao: getElementText(cabecalhoDemo, 'dataEmissao')
      }
      
      const dadosConta = getElements(demonstrativo, 'dadosConta')[0] || demonstrativo
      const dadosProtocoloNode = getElements(dadosConta, 'dadosProtocolo')[0] || dadosConta
      
      const dadosProtocoloObj = {
        numeroLotePrestador: getElementText(dadosProtocoloNode, 'numeroLotePrestador'),
        numeroProtocolo: getElementText(dadosProtocoloNode, 'numeroProtocolo'),
        dataProtocolo: getElementText(dadosProtocoloNode, 'dataProtocolo'),
        situacaoProtocolo: getElementText(dadosProtocoloNode, 'situacaoProtocolo'),
        valorInformadoProtocolo: parseNumber(getElementText(dadosProtocoloNode, 'valorInformadoProtocolo')),
        valorProcessadoProtocolo: parseNumber(getElementText(dadosProtocoloNode, 'valorProcessadoProtocolo')),
        valorLiberadoProtocolo: parseNumber(getElementText(dadosProtocoloNode, 'valorLiberadoProtocolo')),
        valorGlosaProtocolo: parseNumber(getElementText(dadosProtocoloNode, 'valorGlosaProtocolo'))
      }
      
      dadosDemo = {
        registroANS: dadosCabecalho.registroANS,
        numeroDemonstrativo: dadosCabecalho.numeroDemonstrativo,
        nomeOperadora: dadosCabecalho.nomeOperadora,
        cnpjOperadora: dadosCabecalho.cnpjOperadora,
        dataEmissao: dadosCabecalho.dataEmissao,
        numeroProtocolo: dadosProtocoloObj.numeroProtocolo,
        numeroLote: dadosProtocoloObj.numeroLotePrestador,
        dataProtocolo: dadosProtocoloObj.dataProtocolo,
        situacaoProtocolo: dadosProtocoloObj.situacaoProtocolo,
        valorInformadoProtocolo: dadosProtocoloObj.valorInformadoProtocolo,
        valorProcessadoProtocolo: dadosProtocoloObj.valorProcessadoProtocolo,
        valorLiberadoProtocolo: dadosProtocoloObj.valorLiberadoProtocolo,
        valorGlosaProtocolo: dadosProtocoloObj.valorGlosaProtocolo,
        valorInformadoGeral,
        valorProcessadoGeral,
        valorLiberadoGeral,
        valorGlosaGeral
      }
      
      const guias = getElements(dadosProtocoloNode, 'relacaoGuias')
      
      for (const guia of guias) {
        const guiaCompleta = await processarGuia(guia, dadosProtocoloObj, dadosCabecalho)
        todosGuiasCompletas.push(guiaCompleta)
        
        if (guiaCompleta.valor_glosa_guia > 0) {
          todasGlosas.push(guiaCompleta)
          totalGeralGlosas += guiaCompleta.valor_glosa_guia
        }
      }
    }
    
    if (guiasDiretas.length > 0) {
      let dadosProtocoloObj = {}
      let dadosCabecalhoObj = {}
      
      const dadosProtocoloNode = getElements(xmlDoc, 'dadosProtocolo')[0]
      if (dadosProtocoloNode) {
        dadosProtocoloObj = {
          numeroLotePrestador: getElementText(dadosProtocoloNode, 'numeroLotePrestador'),
          numeroProtocolo: getElementText(dadosProtocoloNode, 'numeroProtocolo'),
          dataProtocolo: getElementText(dadosProtocoloNode, 'dataProtocolo'),
          situacaoProtocolo: getElementText(dadosProtocoloNode, 'situacaoProtocolo'),
          valorInformadoProtocolo: parseNumber(getElementText(dadosProtocoloNode, 'valorInformadoProtocolo')),
          valorProcessadoProtocolo: parseNumber(getElementText(dadosProtocoloNode, 'valorProcessadoProtocolo')),
          valorLiberadoProtocolo: parseNumber(getElementText(dadosProtocoloNode, 'valorLiberadoProtocolo')),
          valorGlosaProtocolo: parseNumber(getElementText(dadosProtocoloNode, 'valorGlosaProtocolo'))
        }
        
        dadosDemo = {
          ...dadosDemo,
          numeroProtocolo: dadosProtocoloObj.numeroProtocolo,
          numeroLote: dadosProtocoloObj.numeroLotePrestador,
          dataProtocolo: dadosProtocoloObj.dataProtocolo,
          situacaoProtocolo: dadosProtocoloObj.situacaoProtocolo,
          valorInformadoProtocolo: dadosProtocoloObj.valorInformadoProtocolo,
          valorProcessadoProtocolo: dadosProtocoloObj.valorProcessadoProtocolo,
          valorLiberadoProtocolo: dadosProtocoloObj.valorLiberadoProtocolo,
          valorGlosaProtocolo: dadosProtocoloObj.valorGlosaProtocolo,
          valorInformadoGeral,
          valorProcessadoGeral,
          valorLiberadoGeral,
          valorGlosaGeral
        }
      }
      
      dadosCabecalhoObj = {
        registroANS: registroANSDestino,
        nomeOperadora: nomeOperadoraDestino,
        dataEmissao: new Date().toISOString().split('T')[0]
      }
      
      for (const guia of guiasDiretas) {
        const guiaCompleta = await processarGuia(guia, dadosProtocoloObj, dadosCabecalhoObj)
        todosGuiasCompletas.push(guiaCompleta)
        
        if (guiaCompleta.valor_glosa_guia > 0) {
          todasGlosas.push(guiaCompleta)
          totalGeralGlosas += guiaCompleta.valor_glosa_guia
        }
      }
    }
    
    const epilogo = getElements(xmlDoc, 'epilogo')[0] || xmlDoc
    const hash = getElementText(epilogo, 'hash')
    
    console.log(`✅ Processado! Guias: ${todosGuiasCompletas.length} | Glosas: ${todasGlosas.length} | Valor: R$ ${totalGeralGlosas.toFixed(2)}`)
    
    setDadosDemonstrativo(dadosDemo || {})
    
    return {
      sequencialTransacao,
      dataRegistroTransacao,
      horaRegistroTransacao,
      registroANS: registroANSDestino,
      nomeOperadora: nomeOperadoraDestino,
      padrao,
      tipoTransacao,
      dadosDemonstrativo: dadosDemo,
      valorInformadoGeral,
      valorProcessadoGeral,
      valorLiberadoGeral,
      valorGlosaGeral,
      guias: todosGuiasCompletas,
      glosas: todasGlosas,
      totalGuias: todosGuiasCompletas.length,
      totalGlosas: todasGlosas.length,
      valorTotalGlosas: totalGeralGlosas,
      hash,
      xmlOriginal: xmlText
    }
  }

  const handleFileSelect = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    
    if (!file.name.toLowerCase().endsWith('.xml')) {
      alert('Por favor, selecione um arquivo XML válido')
      return
    }

    setUploading(true)
    try {
      const text = await file.text()
      const dados = await parseXMLTISS(text)
      setPreview(dados)
      setGlosasEncontradas(dados.glosas)
      setGuiasCompletas(dados.guias)
      setShowPreview(true)
    } catch (error) {
      console.error('Erro ao processar XML:', error)
      alert(`Erro ao processar XML: ${error.message}`)
    } finally {
      setUploading(false)
    }
  }

  const handleConfirmarImportacao = async () => {
    if (!preview || glosasEncontradas.length === 0) {
      alert('Nenhuma glosa para importar')
      return
    }
  
    const tolerancia = 0.01
    if (preview.valorTotalGlosas - valorDisponivel > tolerancia) {
      alert(`Valor total das glosas (R$ ${preview.valorTotalGlosas.toFixed(2)}) excede o valor disponível (R$ ${valorDisponivel.toFixed(2)})`)
      return
    }
  
    setProcessing(true)
    try {
      let totalImportado = 0
      let glosasInseridas = 0
      let guiasImportadas = 0
      let guiasAtualizadas = 0
      let glosasAtualizadas = 0
      
      for (const guiaCompleta of guiasCompletas) {
        if (guiaCompleta.valor_glosa_guia === 0) continue
        
        const { data: guiaExistente } = await supabase
          .from('guias_tiss')
          .select('id, valor_glosa_guia')
          .eq('conciliacao_id', conciliacaoId)
          .eq('numero_guia_prestador', guiaCompleta.numero_guia_prestador)
          .maybeSingle()
        
        if (guiaExistente) {
          const valorDifere = Math.abs(guiaExistente.valor_glosa_guia - guiaCompleta.valor_glosa_guia) > tolerancia
          
          if (valorDifere) {
            await supabase
              .from('guias_tiss')
              .update({
                valor_glosa_guia: guiaCompleta.valor_glosa_guia,
                valor_processado_guia: guiaCompleta.valor_processado_guia,
                valor_liberado_guia: guiaCompleta.valor_liberado_guia,
                situacao_guia: guiaCompleta.situacao_guia,
                codigo_glosa: guiaCompleta.codigo_glosa,
                descricao_glosa: guiaCompleta.descricao_glosa,
                motivo_glosa: guiaCompleta.motivo_glosa,
                updated_at: new Date(),
                itens: guiaCompleta.itens
              })
              .eq('id', guiaExistente.id)
            guiasAtualizadas++
          }
          
          const { data: glosaExistenteData } = await supabase
            .from('glosas')
            .select('id')
            .eq('conciliacao_id', conciliacaoId)
            .eq('guia_tiss_id', guiaExistente.id)
            .maybeSingle()
          
          if (!glosaExistenteData) {
            const glosaData = {
              tenant_id: tenantId,
              conciliacao_id: conciliacaoId,
              unidade_id: conciliacao?.unidade_id || null,
              convenio_id: conciliacao?.convenio_id || null,
              guia_tiss_id: guiaExistente.id,
              codigo_glosa: String(guiaCompleta.codigo_glosa || 'N/A').substring(0, 50),
              descricao: String(guiaCompleta.descricao_glosa || `Glosa na guia ${guiaCompleta.numero_guia_prestador}`).substring(0, 255),
              motivo: (guiaCompleta.motivo_glosa || '').substring(0, 500),
              valor: guiaCompleta.valor_glosa_guia,
              status: 'pendente',
              data_identificacao: new Date().toISOString().split('T')[0],
              possui_recurso: false,
              metadata: {
                origem: 'importacao_xml',
                protocolo: preview.dadosDemonstrativo?.numeroProtocolo,
                versao_padrao: preview.padrao,
                codigo_ans: guiaCompleta.codigo_glosa,
                numero_guia: guiaCompleta.numero_guia_prestador,
                senha: guiaCompleta.senha,
                numero_carteira: guiaCompleta.numero_carteira,
                itens: guiaCompleta.itens,
                data_importacao: new Date().toISOString()
              }
            }
            
            await supabase.from('glosas').insert(glosaData)
            glosasInseridas++
            totalImportado += guiaCompleta.valor_glosa_guia
          }
        } else {
          const guiaData = {
            conciliacao_id: conciliacaoId,
            tenant_id: tenantId,
            unidade_id: conciliacao?.unidade_id || null,
            convenio_id: conciliacao?.convenio_id || null,
            numero_demonstrativo: guiaCompleta.numero_demonstrativo,
            registro_ans: guiaCompleta.registro_ans,
            nome_operadora: guiaCompleta.nome_operadora,
            cnpj_operadora: guiaCompleta.cnpj_operadora,
            data_emissao: guiaCompleta.data_emissao || null,
            numero_protocolo: guiaCompleta.numero_protocolo,
            data_protocolo: guiaCompleta.data_protocolo || null,
            situacao_protocolo: guiaCompleta.situacao_protocolo,
            numero_guia_prestador: guiaCompleta.numero_guia_prestador,
            numero_guia_operadora: guiaCompleta.numero_guia_operadora,
            senha: guiaCompleta.senha,
            numero_carteira: guiaCompleta.numero_carteira,
            data_inicio_fat: guiaCompleta.data_inicio_fat || null,
            situacao_guia: guiaCompleta.situacao_guia,
            valor_informado_guia: guiaCompleta.valor_informado_guia,
            valor_processado_guia: guiaCompleta.valor_processado_guia,
            valor_liberado_guia: guiaCompleta.valor_liberado_guia,
            valor_glosa_guia: guiaCompleta.valor_glosa_guia,
            codigo_glosa: guiaCompleta.codigo_glosa,
            descricao_glosa: guiaCompleta.descricao_glosa,
            motivo_glosa: guiaCompleta.motivo_glosa,
            status_conciliacao: 'com_glosa',
            created_at: new Date(),
            updated_at: new Date(),
            itens: guiaCompleta.itens
          }
          
          const { data: insertedGuia, error: guiaError } = await supabase
            .from('guias_tiss')
            .insert(guiaData)
            .select()
            .single()
          
          if (guiaError) throw new Error(`Erro ao inserir guia: ${guiaError.message}`)
          
          guiasImportadas++
          
          const glosaData = {
            tenant_id: tenantId,
            conciliacao_id: conciliacaoId,
            unidade_id: conciliacao?.unidade_id || null,
            convenio_id: conciliacao?.convenio_id || null,
            guia_tiss_id: insertedGuia.id,
            codigo_glosa: String(guiaCompleta.codigo_glosa || 'N/A').substring(0, 50),
            descricao: String(guiaCompleta.descricao_glosa || `Glosa na guia ${guiaCompleta.numero_guia_prestador}`).substring(0, 255),
            motivo: (guiaCompleta.motivo_glosa || '').substring(0, 500),
            valor: guiaCompleta.valor_glosa_guia,
            status: 'pendente',
            data_identificacao: new Date().toISOString().split('T')[0],
            possui_recurso: false,
            metadata: {
              origem: 'importacao_xml',
              protocolo: preview.dadosDemonstrativo?.numeroProtocolo,
              versao_padrao: preview.padrao,
              codigo_ans: guiaCompleta.codigo_glosa,
              numero_guia: guiaCompleta.numero_guia_prestador,
              senha: guiaCompleta.senha,
              numero_carteira: guiaCompleta.numero_carteira,
              itens: guiaCompleta.itens,
              data_importacao: new Date().toISOString()
            }
          }
          
          await supabase.from('glosas').insert(glosaData)
          glosasInseridas++
          totalImportado += guiaCompleta.valor_glosa_guia
        }
      }
      
      const { data: todasGlosas } = await supabase
        .from('glosas')
        .select('valor')
        .eq('conciliacao_id', conciliacaoId)
      
      const novoTotalGlosas = todasGlosas.reduce((sum, g) => sum + (g.valor || 0), 0)
      
      await supabase
        .from('conciliacoes')
        .update({ 
          valor_glosa: novoTotalGlosas, 
          status: novoTotalGlosas > 0 ? 'pendente' : 'conciliado',
          updated_at: new Date()
        })
        .eq('id', conciliacaoId)
      
      let mensagem = []
      if (guiasImportadas > 0) mensagem.push(`${guiasImportadas} guia(s) importada(s)`)
      if (guiasAtualizadas > 0) mensagem.push(`${guiasAtualizadas} guia(s) atualizada(s)`)
      if (glosasInseridas > 0) mensagem.push(`${glosasInseridas} glosa(s) inserida(s)`)
      if (glosasAtualizadas > 0) mensagem.push(`${glosasAtualizadas} glosa(s) atualizada(s)`)
      
      mensagem.push(`Versão: ${versaoPadrao}`)
      mensagem.push(`Total de glosas: R$ ${totalImportado.toFixed(2)}`)
      
      alert(mensagem.join('\n'))
      
      setShowPreview(false)
      setPreview(null)
      setGlosasEncontradas([])
      setGuiasCompletas([])
      if (fileInputRef.current) fileInputRef.current.value = ''
      onProcessado()
      
    } catch (error) {
      console.error('Erro:', error)
      alert(`Erro: ${error.message}`)
    } finally {
      setProcessing(false)
    }
  }

  const handleCancelarPreview = () => {
    setShowPreview(false)
    setPreview(null)
    setGlosasEncontradas([])
    setGuiasCompletas([])
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  return (
    <div className="mb-4">
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4">
        <div className="flex items-center gap-3 mb-3">
          <div className="p-2 bg-blue-100 rounded-lg">
            <Database className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <h3 className="font-medium text-gray-900">Importar XML TISS</h3>
            <p className="text-xs text-gray-600">Upload do Demonstrativo de Análise de Conta (Padrão ANS 4.01.00, 4.02.00 e 4.03.00)</p>
            <p className="text-xs text-green-600 mt-1">✓ Busca automática da descrição das glosas pela Tabela 38 ANS</p>
            <p className="text-xs text-green-600">✓ Suporte a detalhes de guia e glosas por item</p>
          </div>
        </div>
        
        <input
          ref={fileInputRef}
          type="file"
          accept=".xml,text/xml,application/xml"
          onChange={handleFileSelect}
          className="hidden"
          id="xml-tiss-upload"
        />
        
        <label
          htmlFor="xml-tiss-upload"
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer text-sm"
        >
          <Upload className="w-4 h-4" />
          {uploading ? 'Processando...' : 'Selecionar XML TISS'}
        </label>
      </div>

      {showPreview && preview && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-hidden mx-4">
            <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50 sticky top-0">
              <div>
                <h3 className="font-bold text-gray-900 text-lg">Confirmar Importação de Glosas</h3>
                <p className="text-sm text-gray-600">Versão: {preview.padrao} | Tipo: {preview.tipoTransacao}</p>
              </div>
              <button onClick={handleCancelarPreview} className="p-1.5 hover:bg-white/50 rounded">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto max-h-[calc(90vh-120px)] space-y-4">
              {preview.dadosDemonstrativo && (
                <div className="bg-gray-50 rounded-lg p-4 border">
                  <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-blue-600" />
                    Dados do Demonstrativo
                  </h4>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                    <div>
                      <span className="text-gray-500">Registro ANS:</span>
                      <p className="font-medium">{preview.dadosDemonstrativo.registroANS || 'N/A'}</p>
                    </div>
                    <div>
                      <span className="text-gray-500">Nº Demonstrativo:</span>
                      <p className="font-medium">{preview.dadosDemonstrativo.numeroDemonstrativo || 'N/A'}</p>
                    </div>
                    <div>
                      <span className="text-gray-500">Operadora:</span>
                      <p className="font-medium">{preview.dadosDemonstrativo.nomeOperadora || 'N/A'}</p>
                    </div>
                    <div>
                      <span className="text-gray-500">CNPJ:</span>
                      <p className="font-medium">{preview.dadosDemonstrativo.cnpjOperadora || 'N/A'}</p>
                    </div>
                    <div>
                      <span className="text-gray-500">Data Emissão:</span>
                      <p className="font-medium">{preview.dadosDemonstrativo.dataEmissao || 'N/A'}</p>
                    </div>
                    <div>
                      <span className="text-gray-500">Protocolo:</span>
                      <p className="font-medium">{preview.dadosDemonstrativo.numeroProtocolo || 'N/A'}</p>
                    </div>
                    <div>
                      <span className="text-gray-500">Nº Lote:</span>
                      <p className="font-medium">{preview.dadosDemonstrativo.numeroLote || 'N/A'}</p>
                    </div>
                    <div>
                      <span className="text-gray-500">Data Protocolo:</span>
                      <p className="font-medium">{preview.dadosDemonstrativo.dataProtocolo || 'N/A'}</p>
                    </div>
                  </div>
                </div>
              )}

              <div className="bg-gray-50 rounded-lg p-4 border">
                <h4 className="font-semibold text-gray-900 mb-3">Resumo da Importação</h4>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-sm">
                  <div className="bg-white rounded-lg p-3 text-center">
                    <p className="text-gray-500">Total Guias</p>
                    <p className="text-2xl font-bold text-blue-600">{guiasCompletas.length}</p>
                  </div>
                  <div className="bg-white rounded-lg p-3 text-center">
                    <p className="text-gray-500">Guias com Glosa</p>
                    <p className="text-2xl font-bold text-orange-600">{glosasEncontradas.length}</p>
                  </div>
                  <div className="bg-white rounded-lg p-3 text-center">
                    <p className="text-gray-500">Valor Informado</p>
                    <p className="text-lg font-bold text-blue-600">R$ {preview.valorInformadoGeral?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                  </div>
                  <div className="bg-white rounded-lg p-3 text-center">
                    <p className="text-gray-500">Valor Processado</p>
                    <p className="text-lg font-bold text-cyan-600">R$ {preview.valorProcessadoGeral?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                  </div>
                  <div className="bg-white rounded-lg p-3 text-center bg-red-50">
                    <p className="text-gray-500">Total Glosas</p>
                    <p className="text-2xl font-bold text-red-600">R$ {preview.valorTotalGlosas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                  </div>
                </div>
              </div>

              {glosasEncontradas.length > 0 && (
                <div className="border rounded-lg overflow-hidden">
                  <h4 className="font-semibold text-gray-900 p-4 bg-gray-50 border-b flex items-center gap-2">
                    <List className="w-4 h-4 text-red-600" />
                    Guias com Glosa ({glosasEncontradas.length})
                  </h4>
                  <div className="divide-y max-h-96 overflow-y-auto">
                    {glosasEncontradas.map((guia, idx) => (
                      <div key={idx} className="p-4 hover:bg-gray-50">
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <p className="font-medium text-gray-900">Guia: {guia.numero_guia_prestador}</p>
                            <p className="text-xs text-gray-500">Senha: {guia.senha} | Carteira: {guia.numero_carteira}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-red-600">R$ {guia.valor_glosa_guia.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                            {guia.codigo_glosa && (
                              <span className="inline-block mt-1 px-2 py-0.5 bg-red-100 text-red-700 rounded-full text-xs">
                                Cód: {guia.codigo_glosa}
                              </span>
                            )}
                          </div>
                        </div>
                        <p className="text-sm text-gray-700">{guia.descricao_glosa || guia.motivo_glosa}</p>
                        {guia.itens && guia.itens.length > 0 && (
                          <details className="mt-2">
                            <summary className="text-xs text-blue-600 cursor-pointer">
                              {guia.itens.length} procedimento(s) na guia
                            </summary>
                            <div className="mt-2 space-y-1 pl-2 border-l-2 border-gray-200">
                              {guia.itens.map((item, itemIdx) => (
                                <div key={itemIdx} className="text-xs p-1">
                                  <p className="font-medium">Item {item.sequencial_item}: {item.descricao_procedimento}</p>
                                  <p className="text-gray-500">
                                    Data: {item.data_realizacao} | Valor: R$ {item.valor_informado.toFixed(2)} | 
                                    {item.codigo_glosa && <span className="text-red-600 ml-1">Glosa: R$ {item.valor_glosa.toFixed(2)}</span>}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </details>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 border-t bg-gray-50 flex justify-end gap-2 sticky bottom-0">
              <button onClick={handleCancelarPreview} className="px-4 py-2 border rounded-lg hover:bg-white text-sm">
                Cancelar
              </button>
              <button
                onClick={handleConfirmarImportacao}
                disabled={processing || preview.valorTotalGlosas === 0}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center gap-2 text-sm"
              >
                {processing ? <Loader className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                {processing ? 'Importando...' : `Confirmar Importação (R$ ${preview.valorTotalGlosas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })})`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function Glosas() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [conciliacao, setConciliacao] = useState(null)
  const [glosas, setGlosas] = useState([])
  const [guias, setGuias] = useState([])
  const [anexos, setAnexos] = useState([])
  const [buscarDescricao, setBuscarDescricao] = useState(false)
  const [descricaoEncontrada, setDescricaoEncontrada] = useState(null)
  const [showFormularioCompleto, setShowFormularioCompleto] = useState(false)
  
  const [formData, setFormData] = useState({
    numero_guia_prestador: '',
    numero_guia_operadora: '',
    senha: '',
    numero_carteira: '',
    data_atendimento: '',
    codigo_glosa: '',
    descricao: '',
    motivo: '',
    valor: '',
    procedimento: '',
    especialidade: '',
    profissional: '',
    observacoes: ''
  })

  useEffect(() => { carregarDados() }, [id])

  const carregarDados = async () => {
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
        .order('created_at', { ascending: false })
      setGlosas(glos || [])
      
      const { data: guiasData } = await supabase
        .from('guias_tiss')
        .select('*')
        .eq('conciliacao_id', id)
        .order('created_at', { ascending: false })
      setGuias(guiasData || [])
      
      const { data: anex } = await supabase
        .from('anexos')
        .select('*')
        .eq('conciliacao_id', id)
        .order('created_at', { ascending: false })
      setAnexos(anex || [])
    } catch (error) { 
      console.error('Erro:', error) 
    } finally { 
      setLoading(false) 
    }
  }

  const buscarDescricaoGlosaOnline = async (codigo) => {
    if (!codigo || codigo.length < 2) {
      setDescricaoEncontrada(null)
      return null
    }
    
    if (CODIGOS_GLOSA_ANS[codigo]) {
      setDescricaoEncontrada(CODIGOS_GLOSA_ANS[codigo])
      setFormData(prev => ({ ...prev, descricao: CODIGOS_GLOSA_ANS[codigo] }))
      return CODIGOS_GLOSA_ANS[codigo]
    }
    
    setBuscarDescricao(true)
    try {
      const { data, error } = await supabase
        .rpc('buscar_descricao_glosa', { codigo_glosa: codigo })
      
      if (error) throw error
      
      if (data) {
        setDescricaoEncontrada(data)
        setFormData(prev => ({ ...prev, descricao: data }))
        return data
      } else {
        setDescricaoEncontrada(null)
        return null
      }
    } catch (error) {
      console.error('Erro ao buscar descrição:', error)
      setDescricaoEncontrada(null)
      return null
    } finally {
      setBuscarDescricao(false)
    }
  }

  const handleCodigoGlosaChange = async (e) => {
    const codigo = e.target.value
    setFormData({ ...formData, codigo_glosa: codigo })
    
    if (codigo && codigo.trim()) {
      await buscarDescricaoGlosaOnline(codigo.trim())
    } else {
      setDescricaoEncontrada(null)
    }
  }

  const handleAddGlosa = async (e) => {
    e.preventDefault()
    
    const valor = parseFloat(formData.valor)
    const valorDisponivelCalc = (conciliacao?.valor_cobrado || 0) - (conciliacao?.valor_pago || 0)
    
    if (isNaN(valor) || valor <= 0) {
      alert('Valor inválido')
      return
    }
    
    if (valor > valorDisponivelCalc) { 
      alert(`Valor excede o disponível (R$ ${valorDisponivelCalc.toFixed(2)})`)
      return 
    }
    
    if (!formData.codigo_glosa.trim()) {
      alert('Código da glosa é obrigatório')
      return
    }
    
    if (!formData.descricao.trim()) {
      alert('Descrição da glosa é obrigatória')
      return
    }
    
    if (!formData.numero_guia_prestador.trim()) {
      alert('Número da Guia é obrigatório')
      return
    }
    
    try {
      let guiaId = null
      const { data: guiaExistente } = await supabase
        .from('guias_tiss')
        .select('id')
        .eq('conciliacao_id', id)
        .eq('numero_guia_prestador', formData.numero_guia_prestador)
        .maybeSingle()
      
      if (guiaExistente) {
        guiaId = guiaExistente.id
      } else {
        const guiaData = {
          conciliacao_id: id,
          tenant_id: conciliacao.tenant_id,
          unidade_id: conciliacao.unidade_id,
          convenio_id: conciliacao.convenio_id || null,
          numero_guia_prestador: formData.numero_guia_prestador,
          numero_guia_operadora: formData.numero_guia_operadora || null,
          senha: formData.senha || null,
          numero_carteira: formData.numero_carteira || null,
          data_inicio_fat: formData.data_atendimento || null,
          status_conciliacao: 'com_glosa',
          valor_glosa_guia: valor,
          created_at: new Date(),
          updated_at: new Date()
        }
        
        Object.keys(guiaData).forEach(key => {
          if (guiaData[key] === undefined || guiaData[key] === '') delete guiaData[key]
        })
        
        const { data: novaGuia, error: guiaError } = await supabase
          .from('guias_tiss')
          .insert(guiaData)
          .select()
          .single()
        
        if (guiaError) throw new Error(`Erro ao criar guia: ${guiaError.message}`)
        guiaId = novaGuia.id
      }
      
      const glosaData = {
        tenant_id: conciliacao.tenant_id,
        conciliacao_id: id,
        unidade_id: conciliacao.unidade_id,
        convenio_id: conciliacao.convenio_id || null,
        guia_tiss_id: guiaId,
        codigo_glosa: formData.codigo_glosa.substring(0, 50),
        descricao: formData.descricao.substring(0, 255),
        motivo: (formData.motivo || formData.descricao).substring(0, 500),
        valor: valor,
        status: 'pendente',
        data_identificacao: new Date().toISOString().split('T')[0],
        possui_recurso: false,
        metadata: { 
          origem: 'manual',
          codigo_ans: formData.codigo_glosa,
          numero_guia: formData.numero_guia_prestador,
          senha: formData.senha,
          numero_carteira: formData.numero_carteira,
          data_atendimento: formData.data_atendimento,
          procedimento: formData.procedimento,
          especialidade: formData.especialidade,
          profissional: formData.profissional,
          observacoes: formData.observacoes,
          data_criacao: new Date().toISOString()
        }
      }
      
      Object.keys(glosaData).forEach(key => {
        if (glosaData[key] === undefined) delete glosaData[key]
      })
      
      const { error: insertError } = await supabase.from('glosas').insert(glosaData)
      if (insertError) throw new Error(insertError.message)
      
      const novoTotal = (conciliacao.valor_glosa || 0) + valor
      await supabase
        .from('conciliacoes')
        .update({ valor_glosa: novoTotal, status: 'pendente' })
        .eq('id', id)
      
      alert('Glosa adicionada com sucesso!')
      
      setFormData({
        numero_guia_prestador: '',
        numero_guia_operadora: '',
        senha: '',
        numero_carteira: '',
        data_atendimento: '',
        codigo_glosa: '',
        descricao: '',
        motivo: '',
        valor: '',
        procedimento: '',
        especialidade: '',
        profissional: '',
        observacoes: ''
      })
      setDescricaoEncontrada(null)
      setShowFormularioCompleto(false)
      carregarDados()
    } catch (error) { 
      console.error('Erro:', error)
      alert(`Erro: ${error.message}`)
    }
  }

  const handleRemoverGlosa = async (glosaId, valor) => {
    if (!confirm('Remover esta glosa?')) return
    try {
      await supabase.from('glosas').delete().eq('id', glosaId)
      const novoTotal = (conciliacao.valor_glosa || 0) - valor
      await supabase
        .from('conciliacoes')
        .update({ valor_glosa: Math.max(0, novoTotal), status: 'pendente' })
        .eq('id', id)
      carregarDados()
    } catch (error) { 
      console.error('Erro:', error)
      alert('Erro ao remover') 
    }
  }

  const handleVerGuia = (guiaId) => {
    navigate(`/conciliacao/guia/${guiaId}`)
  }

  const handleIrParaRecurso = () => {
    navigate(`/conciliacao/recursos/${id}`)
  }

  const handleVoltar = () => {
    if (glosas.length > 0) {
      if (confirm('Glosas adicionadas. Deseja registrar um recurso agora?')) {
        navigate(`/conciliacao/recursos/${id}`)
      } else {
        navigate('/conciliacao')
      }
    } else {
      navigate('/conciliacao')
    }
  }

  if (loading) return (
    <div className="flex items-center justify-center h-screen bg-gray-50">
      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
    </div>
  )

  const valorDisponivelCalc = (conciliacao?.valor_cobrado || 0) - (conciliacao?.valor_pago || 0)
  const totalGlosas = glosas.reduce((sum, g) => sum + (g.valor || 0), 0)

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b px-4 py-3 flex items-center gap-3">
        <Link to="/conciliacao" className="p-1.5 hover:bg-gray-100 rounded-lg">
          <ArrowLeft className="w-5 h-5 text-gray-600" />
        </Link>
        <div>
          <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-red-600" /> 
            Adicionar Glosas
          </h1>
          <p className="text-sm text-gray-600">Conciliação: {conciliacao?.numero_lote}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-0">
        <div className="lg:col-span-2 border-r">
          <div className="p-4">
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-yellow-600" />
                <div>
                  <p className="text-sm font-medium text-yellow-800">Status: {conciliacao?.status?.toUpperCase()}</p>
                  <p className="text-xs text-yellow-700">Após adicionar as glosas, você poderá registrar um recurso na próxima etapa.</p>
                </div>
              </div>
            </div>

            <div className="bg-gradient-to-r from-red-50 to-orange-50 rounded-lg p-4 mb-4 border border-red-200">
              <div className="grid grid-cols-3 gap-4">
                <div><p className="text-xs text-gray-600">Valor Cobrado</p><p className="font-bold">R$ {conciliacao?.valor_cobrado?.toLocaleString('pt-BR')}</p></div>
                <div><p className="text-xs text-gray-600">Valor Pago</p><p className="font-bold text-green-600">R$ {conciliacao?.valor_pago?.toLocaleString('pt-BR')}</p></div>
                <div><p className="text-xs text-gray-600">Disponível</p><p className="font-bold text-orange-600">R$ {valorDisponivelCalc.toLocaleString('pt-BR')}</p></div>
              </div>
            </div>

            <UploadXMLGlosas 
              conciliacaoId={id} 
              tenantId={conciliacao?.tenant_id} 
              conciliacao={conciliacao}
              onProcessado={carregarDados}
              valorDisponivel={valorDisponivelCalc}
            />

            <button
              onClick={() => setShowFormularioCompleto(!showFormularioCompleto)}
              className="w-full mb-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              {showFormularioCompleto ? 'Ocultar Formulário' : 'Nova Glosa Manual com Dados da Guia'}
            </button>

            {showFormularioCompleto && (
              <form onSubmit={handleAddGlosa} className="bg-white rounded-lg border mb-4 overflow-hidden">
                <div className="bg-gradient-to-r from-blue-600 to-indigo-700 px-4 py-2.5">
                  <h3 className="font-medium text-white flex items-center gap-2">
                    <FileCode className="w-4 h-4" /> Dados da Guia e Glosa
                  </h3>
                </div>
                
                <div className="p-4 space-y-4">
                  <div className="border rounded-lg p-3 bg-gray-50">
                    <h4 className="font-medium text-sm mb-3 flex items-center gap-2 text-blue-700">
                      <FileText className="w-4 h-4" /> Dados da Guia
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium mb-1">
                          <Hash className="w-3.5 h-3.5 inline mr-1" /> Número da Guia *
                        </label>
                        <input 
                          type="text" 
                          value={formData.numero_guia_prestador} 
                          onChange={(e) => setFormData({...formData, numero_guia_prestador: e.target.value})} 
                          className="w-full px-3 py-1.5 border rounded-lg text-sm" 
                          placeholder="Ex: 1057671"
                          required 
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Número da Guia (Operadora)</label>
                        <input 
                          type="text" 
                          value={formData.numero_guia_operadora} 
                          onChange={(e) => setFormData({...formData, numero_guia_operadora: e.target.value})} 
                          className="w-full px-3 py-1.5 border rounded-lg text-sm" 
                          placeholder="Ex: 1057671"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Senha</label>
                        <input 
                          type="text" 
                          value={formData.senha} 
                          onChange={(e) => setFormData({...formData, senha: e.target.value})} 
                          className="w-full px-3 py-1.5 border rounded-lg text-sm" 
                          placeholder="Ex: 2505339452"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Número da Carteira</label>
                        <input 
                          type="text" 
                          value={formData.numero_carteira} 
                          onChange={(e) => setFormData({...formData, numero_carteira: e.target.value})} 
                          className="w-full px-3 py-1.5 border rounded-lg text-sm" 
                          placeholder="Ex: 09700032001684262"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Data do Atendimento</label>
                        <div className="relative">
                          <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                          <input 
                            type="date" 
                            value={formData.data_atendimento} 
                            onChange={(e) => setFormData({...formData, data_atendimento: e.target.value})} 
                            className="w-full pl-9 pr-3 py-1.5 border rounded-lg text-sm" 
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="border rounded-lg p-3 bg-gray-50">
                    <h4 className="font-medium text-sm mb-3 flex items-center gap-2 text-red-700">
                      <AlertCircle className="w-4 h-4" /> Dados da Glosa
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium mb-1 flex items-center gap-1">
                          <Hash className="w-3.5 h-3.5" /> Código ANS *
                          <span className="text-gray-400 text-xs ml-1">(Tabela 38)</span>
                        </label>
                        <div className="relative">
                          <input 
                            type="text" 
                            value={formData.codigo_glosa} 
                            onChange={handleCodigoGlosaChange} 
                            className="w-full px-3 py-1.5 border rounded-lg text-sm pr-8" 
                            placeholder="Ex: 1705, 1814, 1414"
                            required 
                          />
                          {buscarDescricao && (
                            <div className="absolute right-2 top-1/2 -translate-y-1/2">
                              <Loader className="w-4 h-4 animate-spin text-blue-500" />
                            </div>
                          )}
                        </div>
                        {descricaoEncontrada && (
                          <div className="mt-1 p-1.5 bg-green-50 border border-green-200 rounded text-xs text-green-700 flex items-start gap-1">
                            <Check className="w-3 h-3 mt-0.5 flex-shrink-0" />
                            <span>{descricaoEncontrada}</span>
                          </div>
                        )}
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">
                          <DollarSign className="w-3.5 h-3.5 inline mr-1" /> Valor da Glosa *
                        </label>
                        <input 
                          type="number" 
                          step="0.01" 
                          min="0" 
                          max={valorDisponivelCalc} 
                          value={formData.valor} 
                          onChange={(e) => setFormData({...formData, valor: e.target.value})} 
                          className="w-full px-3 py-1.5 border rounded-lg text-sm" 
                          placeholder="0,00"
                          required 
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium mb-1">Descrição *</label>
                        <input 
                          type="text" 
                          value={formData.descricao} 
                          onChange={(e) => setFormData({...formData, descricao: e.target.value})} 
                          className="w-full px-3 py-1.5 border rounded-lg text-sm" 
                          placeholder="Descrição da glosa (auto-preenchida ao digitar o código)"
                          required 
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium mb-1">Motivo / Justificativa</label>
                        <textarea 
                          rows={2} 
                          value={formData.motivo} 
                          onChange={(e) => setFormData({...formData, motivo: e.target.value})} 
                          className="w-full px-3 py-1.5 border rounded-lg text-sm resize-none" 
                          placeholder="Informe o motivo detalhado da glosa..."
                        />
                      </div>
                    </div>
                  </div>

                  <div className="border rounded-lg p-3 bg-gray-50">
                    <h4 className="font-medium text-sm mb-3 flex items-center gap-2 text-gray-700">
                      <ClipboardList className="w-4 h-4" /> Dados Adicionais (Opcionais)
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium mb-1">Procedimento</label>
                        <input 
                          type="text" 
                          value={formData.procedimento} 
                          onChange={(e) => setFormData({...formData, procedimento: e.target.value})} 
                          className="w-full px-3 py-1.5 border rounded-lg text-sm" 
                          placeholder="Ex: PACOTE PRONTO SOCORRO"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Especialidade</label>
                        <input 
                          type="text" 
                          value={formData.especialidade} 
                          onChange={(e) => setFormData({...formData, especialidade: e.target.value})} 
                          className="w-full px-3 py-1.5 border rounded-lg text-sm" 
                          placeholder="Ex: Ortopedia"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Profissional</label>
                        <input 
                          type="text" 
                          value={formData.profissional} 
                          onChange={(e) => setFormData({...formData, profissional: e.target.value})} 
                          className="w-full px-3 py-1.5 border rounded-lg text-sm" 
                          placeholder="Nome do médico/profissional"
                        />
                      </div>
                    </div>
                    <div className="mt-3">
                      <label className="block text-xs font-medium mb-1">Observações Gerais</label>
                      <textarea 
                        rows={2} 
                        value={formData.observacoes} 
                        onChange={(e) => setFormData({...formData, observacoes: e.target.value})} 
                        className="w-full px-3 py-1.5 border rounded-lg text-sm resize-none" 
                        placeholder="Informações adicionais sobre a glosa ou guia..."
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t">
                    <button 
                      type="button"
                      onClick={() => setShowFormularioCompleto(false)}
                      className="px-4 py-2 border rounded-lg hover:bg-gray-50 text-sm"
                    >
                      Cancelar
                    </button>
                    <button 
                      type="submit" 
                      className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" /> Adicionar Glosa
                    </button>
                  </div>
                </div>
              </form>
            )}

            {guias.length > 0 && (
              <div className="bg-white rounded-lg border mb-4">
                <div className="px-4 py-2.5 border-b bg-gray-50 flex items-center justify-between">
                  <h3 className="font-medium text-sm flex items-center gap-2">
                    <FileCode className="w-4 h-4 text-blue-600" /> Guias Importadas ({guias.length})
                  </h3>
                  <Link to={`/conciliacao/guias/${id}`} className="text-xs text-blue-600 hover:underline flex items-center gap-1">
                    Ver todas <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
                <div className="divide-y max-h-60 overflow-y-auto">
                  {guias.slice(0, 3).map((guia) => (
                    <div key={guia.id} className="p-3 hover:bg-gray-50 cursor-pointer" onClick={() => handleVerGuia(guia.id)}>
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-medium text-sm">Guia: {guia.numero_guia_prestador || guia.numero_guia_operadora}</p>
                          <p className="text-xs text-gray-500">Senha: {guia.senha} | Carteira: {guia.numero_carteira}</p>
                          {guia.codigo_glosa && (
                            <p className="text-xs text-red-600 mt-1">Código ANS: {guia.codigo_glosa}</p>
                          )}
                          {guia.itens && guia.itens.length > 0 && (
                            <p className="text-xs text-gray-400 mt-1">{guia.itens.length} procedimento(s)</p>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="text-sm">Informado: R$ {guia.valor_informado_guia?.toLocaleString('pt-BR')}</p>
                          {guia.valor_glosa_guia > 0 && <p className="font-bold text-red-600">Glosa: R$ {guia.valor_glosa_guia?.toLocaleString('pt-BR')}</p>}
                        </div>
                      </div>
                    </div>
                  ))}
                  {guias.length > 3 && (
                    <div className="p-2 text-center">
                      <Link to={`/conciliacao/guias/${id}`} className="text-xs text-blue-600 hover:underline">
                        + {guias.length - 3} guia(s) a mais
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="bg-white rounded-lg border">
              <div className="px-4 py-2.5 border-b bg-gray-50">
                <h3 className="font-medium text-sm">Glosas Adicionadas ({glosas.length})</h3>
              </div>
              <div className="divide-y max-h-80 overflow-y-auto">
                {glosas.length === 0 ? (
                  <p className="p-6 text-center text-gray-500 text-sm">Nenhuma glosa adicionada</p>
                ) : (
                  glosas.map((glosa) => (
                    <div key={glosa.id} className="p-3 hover:bg-gray-50">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-medium text-sm">{glosa.descricao}</p>
                            {glosa.codigo_glosa && (
                              <span className="text-xs bg-red-100 text-red-700 px-1.5 py-0.5 rounded font-mono">
                                Código: {glosa.codigo_glosa}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-600 mt-1">Valor: R$ {glosa.valor?.toLocaleString('pt-BR')}</p>
                          {glosa.motivo && glosa.motivo !== glosa.descricao && (
                            <p className="text-xs text-gray-500 mt-1">Obs: {glosa.motivo}</p>
                          )}
                          {glosa.guia_tiss_id && (
                            <button 
                              onClick={() => handleVerGuia(glosa.guia_tiss_id)} 
                              className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 bg-blue-100 text-blue-700 text-xs rounded hover:bg-blue-200"
                            >
                              <FileCode className="w-3 h-3" /> Ver guia
                            </button>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-red-600">R$ {glosa.valor?.toLocaleString('pt-BR')}</p>
                          <button 
                            onClick={() => handleRemoverGlosa(glosa.id, glosa.valor)} 
                            className="text-xs text-red-500 hover:text-red-700 mt-1"
                          >
                            Remover
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
              {glosas.length > 0 && (
                <div className="px-4 py-2.5 border-t bg-gray-50 flex justify-between">
                  <span className="font-medium text-sm">Total Glosas</span>
                  <span className="font-bold text-red-600">R$ {totalGlosas.toLocaleString('pt-BR')}</span>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 mt-4">
              <Link to="/conciliacao" className="px-4 py-2 border rounded-lg hover:bg-gray-50 flex items-center gap-1.5">
                <X className="w-4 h-4" /> Cancelar
              </Link>
              {glosas.length > 0 ? (
                <button onClick={handleIrParaRecurso} className="px-5 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4" /> Ir para Recursos
                </button>
              ) : (
                <button onClick={handleVoltar} className="px-5 py-2 bg-gray-400 text-white rounded-lg hover:bg-gray-500 flex items-center gap-1.5">
                  Voltar
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-1 bg-gray-50">
          <div className="p-4">
            <SecaoAnexos 
              titulo="Documentos de Glosa" 
              categoria="glosa" 
              anexos={anexos} 
              conciliacaoId={id} 
              tenantId={conciliacao?.tenant_id} 
              onRefresh={carregarDados} 
            />
          </div>
        </div>
      </div>
    </div>
  )
}
