import { useState, useEffect, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { 
  Save, 
  X, 
  FileText, 
  Building2, 
  CreditCard, 
  Calendar,
  DollarSign,
  Hash,
  Clock,
  AlertCircle,
  CheckCircle,
  Info,
  ChevronDown,
  Upload,
  HelpCircle,
  ExternalLink,
  Database,
  RefreshCw,
  Printer,
  FileSpreadsheet
} from 'lucide-react'

// =============================================
// FUNÇÃO AUXILIAR PARA NORMALIZAR CNPJ
// =============================================
const normalizarCNPJ = (cnpj) => {
  if (!cnpj) return ''
  return cnpj.replace(/[^0-9]/g, '')
}

// =============================================
// FUNÇÕES DE VALIDAÇÃO
// =============================================
const validarCNPJ = (cnpj) => {
  const cnpjLimpo = cnpj.replace(/[^\d]/g, '')
  if (cnpjLimpo.length !== 14) return false
  if (/^(\d)\1{13}$/.test(cnpjLimpo)) return false
  
  let tamanho = cnpjLimpo.length - 2
  let numeros = cnpjLimpo.substring(0, tamanho)
  const digitos = cnpjLimpo.substring(tamanho)
  let soma = 0
  let pos = tamanho - 7
  
  for (let i = tamanho; i >= 1; i--) {
    soma += numeros.charAt(tamanho - i) * pos--
    if (pos < 2) pos = 9
  }
  
  let resultado = soma % 11 < 2 ? 0 : 11 - (soma % 11)
  if (resultado !== parseInt(digitos.charAt(0))) return false
  
  tamanho = tamanho + 1
  numeros = cnpjLimpo.substring(0, tamanho)
  soma = 0
  pos = tamanho - 7
  
  for (let i = tamanho; i >= 1; i--) {
    soma += numeros.charAt(tamanho - i) * pos--
    if (pos < 2) pos = 9
  }
  
  resultado = soma % 11 < 2 ? 0 : 11 - (soma % 11)
  return resultado === parseInt(digitos.charAt(1))
}

const formatarCNPJ = (value) => {
  const cnpjLimpo = value.replace(/[^\d]/g, '')
  if (cnpjLimpo.length <= 2) return cnpjLimpo
  if (cnpjLimpo.length <= 5) return cnpjLimpo.replace(/^(\d{2})(\d{0,3})/, '$1.$2')
  if (cnpjLimpo.length <= 8) return cnpjLimpo.replace(/^(\d{2})(\d{3})(\d{0,3})/, '$1.$2.$3')
  if (cnpjLimpo.length <= 12) return cnpjLimpo.replace(/^(\d{2})(\d{3})(\d{3})(\d{0,4})/, '$1.$2.$3/$4')
  return cnpjLimpo.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{0,2})/, '$1.$2.$3/$4-$5')
}

// =============================================
// FUNÇÕES DE AUXÍLIO PARA EXTRAIR DADOS DO XML
// =============================================

const getElementValue = (parent, tagName) => {
  if (!parent) return ''
  let element = parent.getElementsByTagName?.(`ans:${tagName}`)?.[0]
  if (!element) element = parent.getElementsByTagName?.(tagName)?.[0]
  return element?.textContent?.trim() || ''
}

const extrairValorTotalGuia = (guia) => {
  let valorTotal = 0
  
  // Tentativa 1: Buscar valorTotalGeral diretamente
  let valorTotalGeralElem = guia.getElementsByTagName('ans:valorTotalGeral')[0]
  if (!valorTotalGeralElem) {
    valorTotalGeralElem = guia.getElementsByTagName('valorTotalGeral')[0]
  }
  
  if (valorTotalGeralElem) {
    const valorText = valorTotalGeralElem.textContent?.trim() || '0'
    valorTotal = parseFloat(valorText.replace(',', '.'))
    console.log(`✅ Valor encontrado via valorTotalGeral: R$ ${valorTotal.toFixed(2)}`)
    return valorTotal
  }
  
  // Tentativa 2: Buscar dentro de valorTotal
  const valorTotalElem = guia.getElementsByTagName('ans:valorTotal')[0] ||
                          guia.getElementsByTagName('valorTotal')[0]
  
  if (valorTotalElem) {
    // Buscar valorTotalGeral dentro de valorTotal
    let valorGeralElem = valorTotalElem.getElementsByTagName('ans:valorTotalGeral')[0]
    if (!valorGeralElem) {
      valorGeralElem = valorTotalElem.getElementsByTagName('valorTotalGeral')[0]
    }
    
    if (valorGeralElem) {
      const valorText = valorGeralElem.textContent?.trim() || '0'
      valorTotal = parseFloat(valorText.replace(',', '.'))
      console.log(`✅ Valor encontrado via valorTotal/valorTotalGeral: R$ ${valorTotal.toFixed(2)}`)
      return valorTotal
    }
    
    // Tentativa 3: Somar os componentes de valor
    const valorProcedimentos = valorTotalElem.getElementsByTagName('ans:valorProcedimentos')[0]
    const valorDiarias = valorTotalElem.getElementsByTagName('ans:valorDiarias')[0]
    const valorMateriais = valorTotalElem.getElementsByTagName('ans:valorMateriais')[0]
    const valorMedicamentos = valorTotalElem.getElementsByTagName('ans:valorMedicamentos')[0]
    const valorTaxas = valorTotalElem.getElementsByTagName('ans:valorTaxasAlugueis')[0]
    
    let somaComponentes = 0
    if (valorProcedimentos) somaComponentes += parseFloat(valorProcedimentos.textContent?.replace(',', '.') || '0')
    if (valorDiarias) somaComponentes += parseFloat(valorDiarias.textContent?.replace(',', '.') || '0')
    if (valorMateriais) somaComponentes += parseFloat(valorMateriais.textContent?.replace(',', '.') || '0')
    if (valorMedicamentos) somaComponentes += parseFloat(valorMedicamentos.textContent?.replace(',', '.') || '0')
    if (valorTaxas) somaComponentes += parseFloat(valorTaxas.textContent?.replace(',', '.') || '0')
    
    if (somaComponentes > 0) {
      valorTotal = somaComponentes
      console.log(`✅ Valor encontrado via soma de componentes: R$ ${valorTotal.toFixed(2)}`)
      return valorTotal
    }
  }
  
  // Tentativa 4: Buscar nos procedimentos
  const procedimentosExecutados = guia.getElementsByTagName('ans:procedimentosExecutados')[0] ||
                                   guia.getElementsByTagName('procedimentosExecutados')[0]
  
  if (procedimentosExecutados) {
    const procedimentosList = procedimentosExecutados.getElementsByTagName('ans:procedimentoExecutado') ||
                               procedimentosExecutados.getElementsByTagName('procedimentoExecutado')
    
    for (let i = 0; i < procedimentosList.length; i++) {
      const proc = procedimentosList[i]
      let valorProc = 0
      
      const valorTotalProc = proc.getElementsByTagName('ans:valorTotal')[0] ||
                              proc.getElementsByTagName('valorTotal')[0]
      if (valorTotalProc) {
        valorProc = parseFloat(valorTotalProc.textContent?.replace(',', '.') || '0')
      } else {
        const valorUnitario = parseFloat(getElementValue(proc, 'valorUnitario') || '0')
        const quantidade = parseInt(getElementValue(proc, 'quantidadeExecutada') || '1')
        valorProc = valorUnitario * quantidade
      }
      valorTotal += valorProc
    }
    
    if (valorTotal > 0) {
      console.log(`✅ Valor encontrado via soma de procedimentos: R$ ${valorTotal.toFixed(2)}`)
      return valorTotal
    }
  }
  
  console.warn(`⚠️ Nenhum valor encontrado para a guia`)
  return 0
}

const extrairCabecalho = (xmlDoc) => {
  const cabecalho = xmlDoc.getElementsByTagName('ans:cabecalho')[0] || 
                    xmlDoc.getElementsByTagName('cabecalho')[0]
  if (!cabecalho) return {}

  const identificacaoTransacao = cabecalho.getElementsByTagName('ans:identificacaoTransacao')[0] ||
                                  cabecalho.getElementsByTagName('identificacaoTransacao')[0]
  const origem = cabecalho.getElementsByTagName('ans:origem')[0] ||
                 cabecalho.getElementsByTagName('origem')[0]
  const destino = cabecalho.getElementsByTagName('ans:destino')[0] ||
                  cabecalho.getElementsByTagName('destino')[0]
  
  let codigoPrestador = ''
  let cnpjPrestador = ''
  let razaoSocialPrestador = ''
  
  const identificacaoPrestador = origem?.getElementsByTagName('ans:identificacaoPrestador')[0] ||
                                  origem?.getElementsByTagName('identificacaoPrestador')[0]
  
  if (identificacaoPrestador) {
    const codigoElement = identificacaoPrestador.getElementsByTagName('ans:codigoPrestadorNaOperadora')[0] ||
                          identificacaoPrestador.getElementsByTagName('codigoPrestadorNaOperadora')[0]
    codigoPrestador = codigoElement?.textContent || ''
    
    const cnpjElement = identificacaoPrestador.getElementsByTagName('ans:CNPJ')[0] ||
                        identificacaoPrestador.getElementsByTagName('CNPJ')[0]
    cnpjPrestador = cnpjElement?.textContent || ''
    
    const razaoSocialElement = identificacaoPrestador.getElementsByTagName('ans:razaoSocial')[0] ||
                               identificacaoPrestador.getElementsByTagName('razaoSocial')[0]
    razaoSocialPrestador = razaoSocialElement?.textContent || ''
  }
  
  const loteGuias = xmlDoc.getElementsByTagName('ans:loteGuias')[0] || 
                    xmlDoc.getElementsByTagName('loteGuias')[0]
  const numeroLote = loteGuias ? getElementValue(loteGuias, 'numeroLote') : ''

  return {
    tipoTransacao: identificacaoTransacao ? getElementValue(identificacaoTransacao, 'tipoTransacao') : '',
    sequencialTransacao: identificacaoTransacao ? getElementValue(identificacaoTransacao, 'sequencialTransacao') : '',
    dataRegistroTransacao: identificacaoTransacao ? getElementValue(identificacaoTransacao, 'dataRegistroTransacao') : '',
    horaRegistroTransacao: identificacaoTransacao ? getElementValue(identificacaoTransacao, 'horaRegistroTransacao') : '',
    codigoPrestador: codigoPrestador,
    cnpjPrestador: cnpjPrestador,
    razaoSocialPrestador: razaoSocialPrestador,
    registroANS: destino ? getElementValue(destino, 'registroANS') : '',
    numeroLote: numeroLote
  }
}

const extrairGuiaResumoInternacao = (guia, tenantId, conciliacaoId, convenioId, unidadeId) => {
  const cabecalhoGuia = guia.getElementsByTagName('ans:cabecalhoGuia')[0] ||
                         guia.getElementsByTagName('cabecalhoGuia')[0]
  const registroANS = getElementValue(cabecalhoGuia, 'registroANS')
  const numeroGuiaPrestador = getElementValue(cabecalhoGuia, 'numeroGuiaPrestador')
  
  const dadosAutorizacao = guia.getElementsByTagName('ans:dadosAutorizacao')[0] ||
                            guia.getElementsByTagName('dadosAutorizacao')[0]
  const numeroGuiaOperadora = getElementValue(dadosAutorizacao, 'numeroGuiaOperadora')
  const dataAutorizacao = getElementValue(dadosAutorizacao, 'dataAutorizacao')
  const senha = getElementValue(dadosAutorizacao, 'senha')
  
  const dadosBeneficiario = guia.getElementsByTagName('ans:dadosBeneficiario')[0] ||
                             guia.getElementsByTagName('dadosBeneficiario')[0]
  const numeroCarteira = getElementValue(dadosBeneficiario, 'numeroCarteira')
  const atendimentoRN = getElementValue(dadosBeneficiario, 'atendimentoRN')
  
  const dadosInternacao = guia.getElementsByTagName('ans:dadosInternacao')[0] ||
                           guia.getElementsByTagName('dadosInternacao')[0]
  const caraterAtendimento = getElementValue(dadosInternacao, 'caraterAtendimento')
  const dataInicioFaturamento = getElementValue(dadosInternacao, 'dataInicioFaturamento')
  const dataFinalFaturamento = getElementValue(dadosInternacao, 'dataFinalFaturamento')
  const tipoInternacao = getElementValue(dadosInternacao, 'tipoInternacao')
  const regimeInternacao = getElementValue(dadosInternacao, 'regimeInternacao')
  
  const dadosSaidaInternacao = guia.getElementsByTagName('ans:dadosSaidaInternacao')[0] ||
                                guia.getElementsByTagName('dadosSaidaInternacao')[0]
  const diagnostico = getElementValue(dadosSaidaInternacao, 'diagnostico')
  
  const valorTotalGeral = extrairValorTotalGuia(guia)
  
  return {
    tenant_id: tenantId,
    conciliacao_id: conciliacaoId,
    unidade_id: unidadeId,
    convenio_id: convenioId,
    registro_ans: registroANS,
    numero_guia_prestador: numeroGuiaPrestador,
    numero_guia_operadora: numeroGuiaOperadora,
    senha: senha,
    numero_carteira: numeroCarteira,
    atendimento_rn: atendimentoRN,
    data_autorizacao: dataAutorizacao,
    carater_atendimento: caraterAtendimento,
    tipo_internacao: tipoInternacao,
    regime_internacao: regimeInternacao,
    diagnostico: diagnostico,
    data_inicio_fat: dataInicioFaturamento,
    data_final_fat: dataFinalFaturamento,
    valor_informado_guia: valorTotalGeral,
    status_conciliacao: 'pendente',
    created_at: new Date(),
    updated_at: new Date()
  }
}

const extrairGuiaSPADT = (guia, tenantId, conciliacaoId, convenioId, unidadeId) => {
  const cabecalhoGuia = guia.getElementsByTagName('ans:cabecalhoGuia')[0] ||
                         guia.getElementsByTagName('cabecalhoGuia')[0]
  const registroANS = getElementValue(cabecalhoGuia, 'registroANS')
  const numeroGuiaPrestador = getElementValue(cabecalhoGuia, 'numeroGuiaPrestador')
  
  const dadosAutorizacao = guia.getElementsByTagName('ans:dadosAutorizacao')[0] ||
                            guia.getElementsByTagName('dadosAutorizacao')[0]
  const numeroGuiaOperadora = getElementValue(dadosAutorizacao, 'numeroGuiaOperadora')
  const dataAutorizacao = getElementValue(dadosAutorizacao, 'dataAutorizacao')
  const senha = getElementValue(dadosAutorizacao, 'senha')
  
  const dadosBeneficiario = guia.getElementsByTagName('ans:dadosBeneficiario')[0] ||
                             guia.getElementsByTagName('dadosBeneficiario')[0]
  const numeroCarteira = getElementValue(dadosBeneficiario, 'numeroCarteira')
  const atendimentoRN = getElementValue(dadosBeneficiario, 'atendimentoRN')
  
  const dadosSolicitante = guia.getElementsByTagName('ans:dadosSolicitante')[0] ||
                            guia.getElementsByTagName('dadosSolicitante')[0]
  let nomeSolicitante = ''
  if (dadosSolicitante) {
    nomeSolicitante = getElementValue(dadosSolicitante, 'nomeContratadoSolicitante')
  }
  
  const dadosSolicitacao = guia.getElementsByTagName('ans:dadosSolicitacao')[0] ||
                            guia.getElementsByTagName('dadosSolicitacao')[0]
  const dataSolicitacao = getElementValue(dadosSolicitacao, 'dataSolicitacao')
  const caraterAtendimento = getElementValue(dadosSolicitacao, 'caraterAtendimento')
  
  const dadosAtendimento = guia.getElementsByTagName('ans:dadosAtendimento')[0] ||
                            guia.getElementsByTagName('dadosAtendimento')[0]
  const tipoAtendimento = getElementValue(dadosAtendimento, 'tipoAtendimento')
  
  const valorTotalGeral = extrairValorTotalGuia(guia)
  
  // Extrair procedimentos
  const procedimentos = []
  const procedimentosExecutados = guia.getElementsByTagName('ans:procedimentosExecutados')[0] ||
                                   guia.getElementsByTagName('procedimentosExecutados')[0]
  
  if (procedimentosExecutados) {
    const procedimentosList = procedimentosExecutados.getElementsByTagName('ans:procedimentoExecutado') ||
                               procedimentosExecutados.getElementsByTagName('procedimentoExecutado')
    
    for (let i = 0; i < procedimentosList.length; i++) {
      const proc = procedimentosList[i]
      const procedimentoElem = proc.getElementsByTagName('ans:procedimento')[0] ||
                                proc.getElementsByTagName('procedimento')[0]
      
      let valorTotal = parseFloat(getElementValue(proc, 'valorTotal') || '0')
      if (valorTotal === 0) {
        const valorUnitario = parseFloat(getElementValue(proc, 'valorUnitario') || '0')
        const quantidade = parseInt(getElementValue(proc, 'quantidadeExecutada') || '1')
        valorTotal = valorUnitario * quantidade
      }
      
      procedimentos.push({
        sequencial: getElementValue(proc, 'sequencialItem'),
        dataExecucao: getElementValue(proc, 'dataExecucao'),
        codigoTabela: procedimentoElem ? getElementValue(procedimentoElem, 'codigoTabela') : '',
        codigoProcedimento: procedimentoElem ? getElementValue(procedimentoElem, 'codigoProcedimento') : '',
        descricao: procedimentoElem ? getElementValue(procedimentoElem, 'descricaoProcedimento') : '',
        quantidade: parseInt(getElementValue(proc, 'quantidadeExecutada') || '1'),
        valorUnitario: parseFloat(getElementValue(proc, 'valorUnitario') || '0'),
        valorTotal: valorTotal
      })
    }
  }
  
  return {
    tenant_id: tenantId,
    conciliacao_id: conciliacaoId,
    unidade_id: unidadeId,
    convenio_id: convenioId,
    registro_ans: registroANS,
    numero_guia_prestador: numeroGuiaPrestador,
    numero_guia_operadora: numeroGuiaOperadora,
    senha: senha,
    numero_carteira: numeroCarteira,
    atendimento_rn: atendimentoRN,
    data_autorizacao: dataAutorizacao,
    data_solicitacao: dataSolicitacao,
    carater_atendimento: caraterAtendimento,
    tipo_atendimento: tipoAtendimento,
    nome_solicitante: nomeSolicitante,
    procedimentos: procedimentos,
    valor_procedimentos: valorTotalGeral,
    valor_informado_guia: valorTotalGeral,
    status_conciliacao: 'pendente',
    created_at: new Date(),
    updated_at: new Date()
  }
}

// =============================================
// COMPONENTES DE UI COM TEMAS
// =============================================

const Tooltip = ({ children, content }) => {
  const [show, setShow] = useState(false)
  return (
    <div className="relative inline-block">
      <span onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)} className="cursor-help">
        {children}
      </span>
      {show && (
        <div className="absolute z-50 w-64 px-3 py-2 text-xs text-white bg-gray-900 dark:bg-gray-700 rounded-lg shadow-lg -top-2 left-full ml-2">
          {content}
          <div className="absolute w-2 h-2 bg-gray-900 dark:bg-gray-700 transform rotate-45 -left-1 top-3"></div>
        </div>
      )}
    </div>
  )
}

const Alert = ({ type, message, onClose }) => {
  const styles = {
    success: 'bg-success-soft border-success text-success',
    error: 'bg-danger-soft border-danger text-danger',
    warning: 'bg-warning-soft border-warning text-warning',
    info: 'bg-primary-soft border-primary text-primary'
  }
  const icons = {
    success: <CheckCircle className="w-5 h-5 text-success" />,
    error: <AlertCircle className="w-5 h-5 text-danger" />,
    warning: <AlertCircle className="w-5 h-5 text-warning" />,
    info: <Info className="w-5 h-5 text-primary" />
  }
  return (
    <div className={`${styles[type]} border rounded-lg p-4 mb-4 flex items-start gap-3`}>
      {icons[type]}
      <div className="flex-1 text-sm">{message}</div>
      {onClose && (
        <button onClick={onClose} className="text-muted hover:text-default">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  )
}

const InfoBox = ({ title, children }) => (
  <div className="bg-primary-soft border border-primary rounded-lg p-4 mb-6">
    <h3 className="font-medium text-primary mb-2 flex items-center gap-2">
      <Info className="w-4 h-4" />
      {title}
    </h3>
    <div className="text-sm text-default space-y-1">{children}</div>
  </div>
)

const ResumoImportacao = ({ qtdGuias, valorTotal, convenioNome, unidadeNome }) => {
  if (!qtdGuias && !valorTotal) return null
  
  return (
    <div className="mb-4 p-4 bg-success-soft border border-success rounded-lg">
      <h4 className="font-medium text-success mb-2 flex items-center gap-2">
        <CheckCircle className="w-4 h-4" />
        XML Processado com Sucesso
      </h4>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
        <div><span className="text-muted">Guias:</span><strong className="ml-1 text-strong">{qtdGuias || 0}</strong></div>
        <div><span className="text-muted">Valor Total:</span><strong className="ml-1 text-success">R$ {(valorTotal || 0).toLocaleString('pt-BR')}</strong></div>
        <div><span className="text-muted">Convênio:</span><strong className="ml-1 text-strong">{convenioNome || 'Selecionar'}</strong></div>
        <div><span className="text-muted">Unidade:</span><strong className="ml-1 text-strong">{unidadeNome || 'Selecionar'}</strong></div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: Modal de Importação XML com PRÉVIA (ATUALIZADO COM TEMAS)
// =============================================
const ModalImportarXML = ({ isOpen, onClose, onPreview }) => {
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [preview, setPreview] = useState(null)
  const [showPreview, setShowPreview] = useState(false)
  const [guiasPreview, setGuiasPreview] = useState([])
  const fileInputRef = useRef(null)

  if (!isOpen) return null

  const handleFileChange = async (e) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      if (!selectedFile.name.endsWith('.xml')) {
        setError('Por favor, selecione um arquivo XML válido')
        setFile(null)
        return
      }
      setFile(selectedFile)
      setError(null)
      await previewXML(selectedFile)
    }
  }

  const previewXML = async (file) => {
    setLoading(true)
    try {
      const text = await file.text()
      const parser = new DOMParser()
      const xmlDoc = parser.parseFromString(text, 'text/xml')

      const parserError = xmlDoc.querySelector('parsererror')
      if (parserError) {
        throw new Error('Erro ao parsear o arquivo XML: ' + parserError.textContent)
      }

      const cabecalho = extrairCabecalho(xmlDoc)
      
      const guiasResumoInternacao = xmlDoc.getElementsByTagName('ans:guiaResumoInternacao') ||
                                     xmlDoc.getElementsByTagName('guiaResumoInternacao')
      const guiasSPADT = xmlDoc.getElementsByTagName('ans:guiaSP-SADT') ||
                          xmlDoc.getElementsByTagName('guiaSP-SADT')
      
      const guiasList = []
      let valorTotal = 0
      
      for (let i = 0; i < guiasResumoInternacao.length; i++) {
        const guia = guiasResumoInternacao[i]
        const cabecalhoGuia = guia.getElementsByTagName('ans:cabecalhoGuia')[0] ||
                               guia.getElementsByTagName('cabecalhoGuia')[0]
        const numeroGuiaPrestador = getElementValue(cabecalhoGuia, 'numeroGuiaPrestador')
        const dadosAutorizacao = guia.getElementsByTagName('ans:dadosAutorizacao')[0] ||
                                  guia.getElementsByTagName('dadosAutorizacao')[0]
        const senha = getElementValue(dadosAutorizacao, 'senha')
        const dadosBeneficiario = guia.getElementsByTagName('ans:dadosBeneficiario')[0] ||
                                   guia.getElementsByTagName('dadosBeneficiario')[0]
        const numeroCarteira = getElementValue(dadosBeneficiario, 'numeroCarteira')
        
        // Debug: Verificar se a guia é válida
        console.log(`🔍 Processando guia de internação: ${numeroGuiaPrestador}`)
        
        const valorTotalGuia = extrairValorTotalGuia(guia)
        console.log(`📊 Guia ${numeroGuiaPrestador} (Internação) - Valor final: R$ ${valorTotalGuia.toFixed(2)}`)
        
        valorTotal += valorTotalGuia
        guiasList.push({
          numero_guia_prestador: numeroGuiaPrestador,
          senha: senha,
          numero_carteira: numeroCarteira,
          valor: valorTotalGuia,
          tipo: 'Internação'
        })
      }
      
      for (let i = 0; i < guiasSPADT.length; i++) {
        const guia = guiasSPADT[i]
        const cabecalhoGuia = guia.getElementsByTagName('ans:cabecalhoGuia')[0] ||
                               guia.getElementsByTagName('cabecalhoGuia')[0]
        const numeroGuiaPrestador = getElementValue(cabecalhoGuia, 'numeroGuiaPrestador')
        const dadosAutorizacao = guia.getElementsByTagName('ans:dadosAutorizacao')[0] ||
                                  guia.getElementsByTagName('dadosAutorizacao')[0]
        const senha = getElementValue(dadosAutorizacao, 'senha')
        const dadosBeneficiario = guia.getElementsByTagName('ans:dadosBeneficiario')[0] ||
                                   guia.getElementsByTagName('dadosBeneficiario')[0]
        const numeroCarteira = getElementValue(dadosBeneficiario, 'numeroCarteira')
        
        // Debug: Verificar se a guia é válida
        console.log(`🔍 Processando guia ambulatorial: ${numeroGuiaPrestador}`)
        
        const valorTotalGuia = extrairValorTotalGuia(guia)
        console.log(`📊 Guia ${numeroGuiaPrestador} (Ambulatorial) - Valor final: R$ ${valorTotalGuia.toFixed(2)}`)
        
        valorTotal += valorTotalGuia
        guiasList.push({
          numero_guia_prestador: numeroGuiaPrestador,
          senha: senha,
          numero_carteira: numeroCarteira,
          valor: valorTotalGuia,
          tipo: 'Ambulatorial'
        })
      }
      
      setGuiasPreview(guiasList)
      setPreview({
        registroANS: cabecalho.registroANS,
        numeroLote: cabecalho.numeroLote,
        qtdGuias: guiasList.length,
        valorTotal: valorTotal,
        dataTransacao: cabecalho.dataRegistroTransacao,
        codigoPrestador: cabecalho.codigoPrestador,
        cnpjPrestador: cabecalho.cnpjPrestador,
        razaoSocialPrestador: cabecalho.razaoSocialPrestador,
        xmlDoc: xmlDoc
      })
      setShowPreview(true)
      
    } catch (err) {
      console.error('Erro ao pré-visualizar XML:', err)
      setError(err.message || 'Erro ao processar o arquivo XML')
    } finally {
      setLoading(false)
    }
  }

  const handleConfirmPreview = () => {
    if (preview && onPreview) {
      onPreview(preview)
      onClose()
    }
    setShowPreview(false)
    setPreview(null)
    setGuiasPreview([])
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleCancelPreview = () => {
    setShowPreview(false)
    setPreview(null)
    setGuiasPreview([])
    setError(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div className="flex min-h-full items-center justify-center p-4 text-center">
        <div className="relative w-full max-w-4xl transform overflow-hidden rounded-2xl bg-surface p-6 text-left align-middle shadow-xl transition-all animate-scaleIn">
          <h3 className="text-lg font-medium leading-6 text-strong flex items-center gap-2">
            <Upload className="w-5 h-5 text-primary" />
            Importar XML TISS
          </h3>
          
          <div className="mt-4">
            {!showPreview ? (
              <>
                <p className="text-sm text-muted mb-4">
                  Selecione um arquivo XML no formato TISS (versão 4.02.00) para importar os dados da conciliação e as guias.
                </p>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-default mb-2">Arquivo XML</label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xml"
                    onChange={handleFileChange}
                    className="w-full px-3 py-2 border border rounded-lg focus:ring-2 focus:ring-primary bg-surface file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-primary-soft file:text-primary hover:file:bg-primary-soft/80"
                  />
                </div>
                {error && (
                  <div className="mb-4 p-3 bg-danger-soft border border-danger rounded-lg text-sm text-danger">
                    {error}
                  </div>
                )}
                <div className="mt-6 flex justify-end gap-3">
                  <button type="button" onClick={onClose} className="px-4 py-2 border border text-default rounded-lg hover:bg-surface-hover">
                    Cancelar
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="bg-primary-soft rounded-lg p-4 mb-4">
                  <h4 className="font-medium text-primary mb-2">Resumo da Importação</h4>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                    <div><span className="text-muted">Registro ANS:</span><p className="font-medium text-default">{preview?.registroANS || 'N/A'}</p></div>
                    <div><span className="text-muted">Número do Lote:</span><p className="font-medium text-default">{preview?.numeroLote || 'N/A'}</p></div>
                    <div><span className="text-muted">Quantidade de Guias:</span><p className="font-medium text-primary">{preview?.qtdGuias || 0}</p></div>
                    <div><span className="text-muted">Valor Total:</span><p className="font-medium text-success">R$ {(preview?.valorTotal || 0).toLocaleString('pt-BR')}</p></div>
                  </div>
                </div>

                <div className="mb-4">
                  <h4 className="font-medium text-strong mb-2 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-primary" />
                    Guias que serão importadas ({guiasPreview.length})
                  </h4>
                  
                  <div className="border rounded-lg overflow-hidden max-h-96 overflow-y-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-surface-soft sticky top-0">
                        <tr>
                          <th className="text-left py-2 px-3 text-xs font-medium text-muted">Guia</th>
                          <th className="text-left py-2 px-3 text-xs font-medium text-muted">Tipo</th>
                          <th className="text-left py-2 px-3 text-xs font-medium text-muted">Senha</th>
                          <th className="text-left py-2 px-3 text-xs font-medium text-muted">Carteira</th>
                          <th className="text-right py-2 px-3 text-xs font-medium text-muted">Valor</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {guiasPreview.map((guia, idx) => (
                          <tr key={idx} className="hover:bg-surface-hover">
                            <td className="py-2 px-3 text-xs font-mono text-default">{guia.numero_guia_prestador || '-'}</td>
                            <td className="py-2 px-3 text-xs">
                              <span className={`px-1.5 py-0.5 rounded-full text-xs ${
                                guia.tipo === 'Internação' ? 'bg-primary-soft text-primary' : 'bg-success-soft text-success'
                              }`}>
                                {guia.tipo || 'Ambulatorial'}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-xs text-default">{guia.senha || '-'}</td>
                            <td className="py-2 px-3 text-xs text-default">{guia.numero_carteira || '-'}</td>
                            <td className="py-2 px-3 text-xs text-right font-medium text-success">
                              R$ {guia.valor.toLocaleString('pt-BR')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-surface-soft sticky bottom-0 border-t">
                        <tr>
                          <td colSpan="4" className="py-2 px-3 text-right font-medium text-default">Total:</td>
                          <td className="py-2 px-3 text-right font-bold text-success">
                            R$ {(preview?.valorTotal || 0).toLocaleString('pt-BR')}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

                <div className="mt-6 flex justify-end gap-3">
                  <button type="button" onClick={handleCancelPreview} className="px-4 py-2 border border text-default rounded-lg hover:bg-surface-hover">
                    Voltar
                  </button>
                  <button type="button" onClick={handleConfirmPreview} disabled={loading} className="px-4 py-2 bg-success text-white rounded-lg hover:bg-success/80 disabled:opacity-50 flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    Aplicar Dados
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL (ATUALIZADO COM TEMAS)
// =============================================
export default function NovaConciliacao() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { tenantAtual, unidadeAtual, unidades } = useTenant()
  
  const [loading, setLoading] = useState(false)
  const [convenios, setConvenios] = useState([])
  const [alert, setAlert] = useState(null)
  const [errors, setErrors] = useState({})
  const [showModalXML, setShowModalXML] = useState(false)
  const [buscandoConvenio, setBuscandoConvenio] = useState(false)
  const [guiasParaImportar, setGuiasParaImportar] = useState(null)
  const [previewData, setPreviewData] = useState(null)
  const [totalValor, setTotalValor] = useState(0)
  const [guiasPreviewCount, setGuiasPreviewCount] = useState(0)
  
  const [formData, setFormData] = useState({
    pre_nota_tipo: 'PS',
    pre_nota_numero: '',
    convenio_id: '',
    unidade_id: unidadeAtual?.id || '',
    tipo_atendimento: '',
    nota_fiscal: '',
    protocolo: '',
    competencia_mes: '',
    competencia_ano: '',
    ano: new Date().getFullYear().toString(),
    qtd_contas: '',
    valor_apresentado: '',
    data_apresentacao: new Date().toISOString().split('T')[0],
    data_previsao_pagamento: '',
    observacoes: ''
  })

  const [valorFormatado, setValorFormatado] = useState('')

  useEffect(() => {
    if (tenantAtual?.id) {
      carregarConvenios()
    }
  }, [tenantAtual])

  useEffect(() => {
    if (formData.pre_nota_tipo === 'PS') {
      setFormData(prev => ({ ...prev, tipo_atendimento: 'Pronto Socorro' }))
    } else if (formData.pre_nota_tipo === 'INT') {
      setFormData(prev => ({ ...prev, tipo_atendimento: 'Internação' }))
    } else if (formData.pre_nota_tipo === 'AMB') {
      setFormData(prev => ({ ...prev, tipo_atendimento: 'Ambulatorial' }))
    }
  }, [formData.pre_nota_tipo])

  const carregarConvenios = async () => {
    try {
      const { data, error } = await supabase
        .from('convenios')
        .select('id, nome, codigo_ans, registro_ans, cnpj')
        .eq('tenant_id', tenantAtual.id)
        .eq('status', 'ativo')
        .order('nome')
      if (error) throw error
      setConvenios(data || [])
    } catch (error) {
      console.error('Erro ao carregar convênios:', error)
    }
  }

  const buscarConvenioPorRegistroANS = async (registroANS) => {
    if (!registroANS || !tenantAtual?.id) return null
    try {
      const { data, error } = await supabase
        .from('convenios')
        .select('id, nome, codigo_ans, registro_ans, cnpj')
        .eq('tenant_id', tenantAtual.id)
        .eq('registro_ans', String(registroANS))
        .eq('status', 'ativo')
        .maybeSingle()
      if (error) throw error
      return data || null
    } catch (error) {
      console.error('Erro ao buscar convênio:', error)
      return null
    }
  }

  const criarConvenioDoXML = async (registroANS, nomePrestador) => {
    if (!tenantAtual?.id) return null
    try {
      const novoConvenio = {
        tenant_id: tenantAtual.id,
        nome: nomePrestador || `Operadora ${registroANS}`,
        registro_ans: String(registroANS),
        codigo_ans: String(registroANS),
        tipo: 'operadora',
        status: 'ativo',
        created_by: profile?.id,
        created_at: new Date(),
        updated_at: new Date()
      }
      const { data, error } = await supabase.from('convenios').insert(novoConvenio).select().single()
      if (error) throw error
      await carregarConvenios()
      return data
    } catch (error) {
      console.error('Erro ao criar convênio:', error)
      return null
    }
  }

  const buscarUnidadePorIdentificador = async (codigoPrestador, cnpjPrestador) => {
    if (!tenantAtual?.id) return null
    
    try {
      const { data: unidadesData, error } = await supabase
        .from('unidades')
        .select('id, nome, cnpj, cidade, uf, status')
        .eq('tenant_id', tenantAtual.id)
        .eq('status', 'ativo')
      
      if (error) throw error
      if (!unidadesData) return null
      
      if (codigoPrestador) {
        const codigoLimpo = normalizarCNPJ(codigoPrestador)
        const unidade = unidadesData.find(u => {
          if (!u.cnpj) return false
          return normalizarCNPJ(u.cnpj) === codigoLimpo
        })
        if (unidade) return unidade
      }
      
      if (cnpjPrestador) {
        const cnpjLimpo = normalizarCNPJ(cnpjPrestador)
        const unidade = unidadesData.find(u => {
          if (!u.cnpj) return false
          return normalizarCNPJ(u.cnpj) === cnpjLimpo
        })
        if (unidade) return unidade
      }
      
      return null    } catch (error) {
      console.error('Erro ao buscar unidade:', error)
      return null
    }
  }

  const importarGuiasAposSalvar = async (conciliacaoId) => {
    if (!guiasParaImportar || !conciliacaoId) return
    
    try {
      const guiasResumoInternacao = guiasParaImportar.getElementsByTagName('ans:guiaResumoInternacao') ||
                                     guiasParaImportar.getElementsByTagName('guiaResumoInternacao')
      const guiasSPADT = guiasParaImportar.getElementsByTagName('ans:guiaSP-SADT') ||
                          guiasParaImportar.getElementsByTagName('guiaSP-SADT')
      
      let guiasImportadas = 0
      
      for (let i = 0; i < guiasResumoInternacao.length; i++) {
        const guiaData = extrairGuiaResumoInternacao(guiasResumoInternacao[i], tenantAtual.id, conciliacaoId, formData.convenio_id, formData.unidade_id)
        const { error } = await supabase.from('guias_tiss').insert(guiaData)
        if (!error) guiasImportadas++
      }
      
      for (let i = 0; i < guiasSPADT.length; i++) {
        const guiaData = extrairGuiaSPADT(guiasSPADT[i], tenantAtual.id, conciliacaoId, formData.convenio_id, formData.unidade_id)
        const { error } = await supabase.from('guias_tiss').insert(guiaData)
        if (!error) guiasImportadas++
      }
      
      console.log(`✅ ${guiasImportadas} guias importadas com sucesso`)
    } catch (error) {
      console.error('Erro ao importar guias:', error)
    }
  }

  const handlePreviewXML = async (previewData) => {
    let alertMessage = ''
    let alertType = 'success'
    let convenioId = ''
    let unidadeId = ''
    let valorTotal = previewData.valorTotal || 0
    
    try {
      setBuscandoConvenio(true)
      
      if (previewData.registroANS) {
        let convenio = await buscarConvenioPorRegistroANS(previewData.registroANS)
        
        if (!convenio) {
          convenio = await criarConvenioDoXML(previewData.registroANS, previewData.razaoSocialPrestador)
          if (convenio) {
            alertMessage = `Convênio criado automaticamente: ${convenio.nome}`
          } else {
            alertMessage = 'Não foi possível criar o convênio. Por favor, cadastre manualmente.'
            alertType = 'warning'
          }
        } else {
          alertMessage = `Convênio encontrado: ${convenio.nome}`
        }
        
        if (convenio) convenioId = convenio.id
        
        if (previewData.codigoPrestador || previewData.cnpjPrestador) {
          const unidade = await buscarUnidadePorIdentificador(
            previewData.codigoPrestador,
            previewData.cnpjPrestador
          )
          if (unidade) {
            unidadeId = unidade.id
            alertMessage += ` | Unidade identificada: ${unidade.nome}`
          }
        }
      } else {
        alertMessage = 'Código ANS não encontrado no XML. Por favor, selecione convênio manualmente.'
        alertType = 'warning'
      }
      
      let competenciaMes = '', competenciaAno = ''
      if (previewData.dataTransacao) {
        const dataParts = previewData.dataTransacao.split('-')
        if (dataParts.length === 3) {
          competenciaMes = dataParts[1]
          competenciaAno = dataParts[0]
        }
      }
      
      setFormData(prev => ({
        ...prev,
        pre_nota_numero: previewData.numeroLote || prev.pre_nota_numero,
        qtd_contas: previewData.qtdGuias.toString(),
        valor_apresentado: valorTotal.toString(),
        data_apresentacao: previewData.dataTransacao || prev.data_apresentacao,
        ano: competenciaAno || prev.ano,
        competencia_mes: competenciaMes || '',
        competencia_ano: competenciaAno || '',
        convenio_id: convenioId || prev.convenio_id,
        unidade_id: unidadeId || prev.unidade_id
      }))

      if (valorTotal > 0) {
        setValorFormatado(valorTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }))
      }

      setGuiasParaImportar(previewData.xmlDoc)
      setPreviewData({
        registroANS: previewData.registroANS,
        numeroLote: previewData.numeroLote,
        dataTransacao: previewData.dataTransacao,
        codigoPrestador: previewData.codigoPrestador
      })
      setTotalValor(valorTotal)
      setGuiasPreviewCount(previewData.qtdGuias)

      setAlert({
        type: alertType,
        message: alertMessage || `XML processado com sucesso! ${previewData.qtdGuias} guia(s) identificada(s) no valor total de ${valorTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}.`
      })

    } catch (error) {
      console.error('Erro ao processar dados do XML:', error)
      setAlert({ type: 'error', message: `Erro ao processar os dados do XML: ${error.message}` })
    } finally {
      setBuscandoConvenio(false)
    }
  }

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: null }))
  }

  const handleValorChange = (value) => {
    let cleanValue = value.replace(/[^\d.]/g, '')
    const parts = cleanValue.split('.')
    if (parts.length > 2) cleanValue = parts[0] + '.' + parts.slice(1).join('')
    setFormData(prev => ({ ...prev, valor_apresentado: cleanValue }))
    if (cleanValue) {
      const num = parseFloat(cleanValue)
      if (!isNaN(num)) setValorFormatado(num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }))
      else setValorFormatado('')
    } else setValorFormatado('')
  }

  const handleLimparFormulario = () => {
    setFormData({
      pre_nota_tipo: 'PS',
      pre_nota_numero: '',
      convenio_id: '',
      unidade_id: unidadeAtual?.id || '',
      tipo_atendimento: '',
      nota_fiscal: '',
      protocolo: '',
      competencia_mes: '',
      competencia_ano: '',
      ano: new Date().getFullYear().toString(),
      qtd_contas: '',
      valor_apresentado: '',
      data_apresentacao: new Date().toISOString().split('T')[0],
      data_previsao_pagamento: '',
      observacoes: ''
    })
    setValorFormatado('')
    setErrors({})
    setGuiasParaImportar(null)
    setPreviewData(null)
    setTotalValor(0)
    setGuiasPreviewCount(0)
    setAlert({ type: 'info', message: 'Formulário limpo com sucesso!' })
    setTimeout(() => setAlert(null), 3000)
  }

  // =============================================
  // FUNÇÕES DE IMPRESSÃO E PDF
  // =============================================
  
  const gerarPDF = async () => {
    try {
      const doc = new jsPDF()
      const dataAtual = new Date().toLocaleDateString('pt-BR')
      
      // Título
      doc.setFontSize(18)
      doc.text(`Pré-Nota: ${formData.pre_nota_tipo}/${formData.pre_nota_numero || 'N/A'}`, 14, 20)
      doc.setFontSize(12)
      doc.text(`Data de Geração: ${dataAtual}`, 14, 30)
      doc.text(`Unidade: ${unidades.find(u => u.id === formData.unidade_id)?.nome || 'N/A'}`, 14, 38)
      doc.text(`Convênio: ${convenios.find(c => c.id === formData.convenio_id)?.nome || 'N/A'}`, 14, 46)
      
      // Dados da Conciliação
      doc.setFontSize(14)
      doc.text('Dados da Conciliação', 14, 60)
      
      autoTable(doc, {
        startY: 65,
        head: [['Campo', 'Valor']],
        body: [
          ['Pré-Nota', `${formData.pre_nota_tipo}/${formData.pre_nota_numero}`],
          ['Convênio', convenios.find(c => c.id === formData.convenio_id)?.nome || 'N/A'],
          ['Unidade', unidades.find(u => u.id === formData.unidade_id)?.nome || 'N/A'],
          ['Tipo Atendimento', formData.tipo_atendimento],
          ['Qtd Contas', formData.qtd_contas],
          ['Valor Apresentado', `R$ ${parseFloat(formData.valor_apresentado || 0).toLocaleString('pt-BR')}`],
          ['Data Apresentação', new Date(formData.data_apresentacao).toLocaleDateString('pt-BR')],
          ['Previsão Pagamento', formData.data_previsao_pagamento ? new Date(formData.data_previsao_pagamento).toLocaleDateString('pt-BR') : 'N/A'],
          ['Protocolo', formData.protocolo || 'N/A'],
          ['Nota Fiscal', formData.nota_fiscal || 'N/A']
        ],
        theme: 'striped',
        headStyles: { fillColor: [41, 128, 185], textColor: 255 },
        styles: { fontSize: 10 }
      })
      
      let yFinal = doc.lastAutoTable.finalY + 10
      
      // Guias do XML
      if (guiasPreviewCount > 0 && previewData) {
        doc.addPage()
        doc.setFontSize(14)
        doc.text('Resumo das Guias do XML', 14, 20)
        
        autoTable(doc, {
          startY: 25,
          head: [['Informação', 'Detalhe']],
          body: [
            ['Registro ANS', previewData.registroANS || 'N/A'],
            ['Número do Lote', previewData.numeroLote || 'N/A'],
            ['Quantidade de Guias', guiasPreviewCount.toString()],
            ['Valor Total', `R$ ${totalValor.toLocaleString('pt-BR')}`],
            ['Data Transação', previewData.dataTransacao || 'N/A']
          ],
          theme: 'striped',
          headStyles: { fillColor: [41, 128, 185], textColor: 255 },
          styles: { fontSize: 10 }
        })
      }
      
      // Observações
      if (formData.observacoes) {
        yFinal = doc.lastAutoTable?.finalY + 10 || 150
        doc.setFontSize(12)
        doc.text('Observações:', 14, yFinal)
        doc.setFontSize(10)
        const splitText = doc.splitTextToSize(formData.observacoes, 180)
        doc.text(splitText, 14, yFinal + 8)
      }
      
      doc.save(`conciliacao_${formData.pre_nota_tipo}_${formData.pre_nota_numero}_${Date.now()}.pdf`)
      setAlert({ type: 'success', message: 'PDF gerado com sucesso!' })
      setTimeout(() => setAlert(null), 3000)
    } catch (error) {
      console.error('Erro ao gerar PDF:', error)
      setAlert({ type: 'error', message: 'Erro ao gerar PDF' })
      setTimeout(() => setAlert(null), 3000)
    }
  }

  const handlePrint = () => {
    const conteudo = document.getElementById('print-conteudo')
    if (!conteudo) return
    
    const janelaPrint = window.open('', '_blank')
    janelaPrint.document.write(`
      <html>
        <head>
          <title>Conciliação - ${formData.pre_nota_tipo}/${formData.pre_nota_numero}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; background-color: white; color: #111827; }
            h1 { color: #1e40af; }
            table { width: 100%; border-collapse: collapse; margin: 10px 0; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #3b82f6; color: white; }
            .header { text-align: center; margin-bottom: 20px; }
            .footer { margin-top: 30px; text-align: center; font-size: 12px; color: #666; }
            .info { background-color: #f0f9ff; padding: 10px; border-radius: 5px; margin: 10px 0; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>Conciliação Hospitalar</h1>
            <p>Pré-Nota: ${formData.pre_nota_tipo}/${formData.pre_nota_numero}</p>
            <p>Data de Emissão: ${new Date().toLocaleDateString('pt-BR')}</p>
          </div>
          
          <div class="info">
            <h3>Informações da Conciliação</h3>
            </table>
              <tr><th>Campo</th><th>Valor</th></tr>
              <tr><td>Convênio</td><td>${convenios.find(c => c.id === formData.convenio_id)?.nome || 'N/A'}</td></tr>
              <tr><td>Unidade</td><td>${unidades.find(u => u.id === formData.unidade_id)?.nome || 'N/A'}</td></tr>
              <tr><td>Tipo Atendimento</td><td>${formData.tipo_atendimento}</td></tr>
              <tr><td>Qtd Contas</td><td>${formData.qtd_contas}</td></tr>
              <tr><td>Valor Apresentado</td><td>R$ ${parseFloat(formData.valor_apresentado || 0).toLocaleString('pt-BR')}</td></tr>
              <tr><td>Data Apresentação</td><td>${new Date(formData.data_apresentacao).toLocaleDateString('pt-BR')}</td></tr>
              <tr><td>Previsão Pagamento</td><td>${formData.data_previsao_pagamento ? new Date(formData.data_previsao_pagamento).toLocaleDateString('pt-BR') : 'N/A'}</td></tr>
              <tr><td>Protocolo</td><td>${formData.protocolo || 'N/A'}</td></tr>
              <tr><td>Nota Fiscal</td><td>${formData.nota_fiscal || 'N/A'}</td></tr>
            </table>
          </div>
          
          ${guiasPreviewCount > 0 ? `
          <div class="info">
            <h3>Resumo do XML Processado</h3>
            <table>
              <tr><th>Informação</th><th>Valor</th></tr>
              <tr><td>Registro ANS</td><td>${previewData?.registroANS || 'N/A'}</td></tr>
              <tr><td>Número do Lote</td><td>${previewData?.numeroLote || 'N/A'}</td></tr>
              <tr><td>Quantidade de Guias</td><td>${guiasPreviewCount}</td></tr>
              <tr><td>Valor Total</td><td>R$ ${totalValor.toLocaleString('pt-BR')}</td></tr>
            </table>
          </div>
          ` : ''}
          
          ${formData.observacoes ? `
          <div class="info">
            <h3>Observações</h3>
            <p>${formData.observacoes}</p>
          </div>
          ` : ''}
          
          <div class="footer">
            <p>Documento gerado pelo Sistema de Conciliação Hospitalar</p>
          </div>
        </body>
      </html>
    `)
    janelaPrint.document.close()
    janelaPrint.print()
  }

  const validarFormulario = () => {
    const newErrors = {}
    if (!formData.pre_nota_numero.trim()) newErrors.pre_nota_numero = 'Pré-nota é obrigatória'
    if (!formData.convenio_id) newErrors.convenio_id = 'Convênio é obrigatório'
    if (!formData.unidade_id) newErrors.unidade_id = 'Unidade é obrigatória'
    if (!formData.tipo_atendimento) newErrors.tipo_atendimento = 'Tipo de atendimento é obrigatório'
    if (!formData.qtd_contas || parseInt(formData.qtd_contas) <= 0) newErrors.qtd_contas = 'Quantidade de contas deve ser maior que zero'
    if (!formData.valor_apresentado || parseFloat(formData.valor_apresentado) <= 0) newErrors.valor_apresentado = 'Valor apresentado deve ser maior que zero'
    if (!formData.data_apresentacao) newErrors.data_apresentacao = 'Data de apresentação é obrigatória'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validarFormulario()) {
      setAlert({ type: 'error', message: 'Por favor, corrija os erros no formulário.' })
      return
    }
    
    setLoading(true)
    setAlert(null)
    
    try {
      const preNotaCompleta = `${formData.pre_nota_tipo}/${formData.pre_nota_numero}`
      let dataCompetencia = null
      if (formData.competencia_mes && formData.competencia_ano) {
        dataCompetencia = `${formData.competencia_ano}-${formData.competencia_mes.padStart(2, '0')}-01`
      }
      
      const conciliacaoData = {
        tenant_id: tenantAtual.id,
        unidade_id: formData.unidade_id,
        convenio_id: formData.convenio_id,
        numero_lote: preNotaCompleta,
        data_competencia: dataCompetencia,
        data_processamento: formData.data_apresentacao,
        data_pagamento: formData.data_previsao_pagamento || null,
        valor_cobrado: parseFloat(formData.valor_apresentado) || 0,
        valor_pago: 0,
        valor_glosa: 0,
        valor_recurso: 0,
        status: 'pendente',
        observacoes: `Qtd Contas: ${formData.qtd_contas}${formData.protocolo ? ` | Protocolo: ${formData.protocolo}` : ''}${formData.nota_fiscal ? ` | Nota Fiscal: ${formData.nota_fiscal}` : ''}${formData.observacoes ? ' | ' + formData.observacoes : ''}`,
        metadata: {
          tipo_atendimento: formData.tipo_atendimento,
          qtd_contas: parseInt(formData.qtd_contas),
          protocolo: formData.protocolo,
          nota_fiscal: formData.nota_fiscal,
          ano: formData.ano
        },
        created_by: profile?.id
      }
      
      Object.keys(conciliacaoData).forEach(key => {
        if (conciliacaoData[key] === undefined || conciliacaoData[key] === null) delete conciliacaoData[key]
      })
      
      const { data, error } = await supabase.from('conciliacoes').insert(conciliacaoData).select()
      if (error) throw error
      
      if (guiasParaImportar) await importarGuiasAposSalvar(data[0].id)
      
      setAlert({ type: 'success', message: 'Conciliação criada com sucesso! Redirecionando...' })
      setTimeout(() => navigate('/conciliacao'), 2000)
    } catch (error) {
      console.error('Erro ao criar conciliação:', error)
      setAlert({ type: 'error', message: `Erro ao criar conciliação: ${error.message}` })
    } finally {
      setLoading(false)
    }
  }

  const meses = [
    { value: '01', label: 'Janeiro' }, { value: '02', label: 'Fevereiro' },
    { value: '03', label: 'Março' }, { value: '04', label: 'Abril' },
    { value: '05', label: 'Maio' }, { value: '06', label: 'Junho' },
    { value: '07', label: 'Julho' }, { value: '08', label: 'Agosto' },
    { value: '09', label: 'Setembro' }, { value: '10', label: 'Outubro' },
    { value: '11', label: 'Novembro' }, { value: '12', label: 'Dezembro' }
  ]

  const anos = Array.from({ length: 10 }, (_, i) => new Date().getFullYear() - i)

  return (
    <div className="min-h-screen bg-surface-muted">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm text-muted mb-4">
          <Link to="/conciliacao" className="hover:text-default transition">Conciliações</Link>
          <span>/</span>
          <span className="text-strong font-medium">Nova Conciliação</span>
        </div>

        {/* Header com botões de ação */}
        <div className="mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl lg:text-3xl font-bold text-strong">Criar Conciliação</h1>
              <p className="text-muted mt-1">Preencha os dados para criar uma nova conciliação</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowModalXML(true)}
                className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-hover transition shadow-sm"
              >
                <Upload className="w-4 h-4" />
                Importar XML
              </button>
              <button
                type="button"
                onClick={handleLimparFormulario}
                className="flex items-center gap-2 px-4 py-2 border border text-default rounded-lg hover:bg-surface-hover transition"
              >
                <RefreshCw className="w-4 h-4" />
                Limpar
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="flex items-center gap-2 px-4 py-2 border border text-default rounded-lg hover:bg-surface-hover transition"
              >
                <Printer className="w-4 h-4" />
                Imprimir
              </button>
              <button
                type="button"
                onClick={gerarPDF}
                className="flex items-center gap-2 px-4 py-2 border border text-default rounded-lg hover:bg-surface-hover transition"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Gerar PDF
              </button>
              <Link to="/conciliacao" className="flex items-center gap-2 px-4 py-2 border border text-default rounded-lg hover:bg-surface-hover transition">
                <X className="w-4 h-4" />
                Cancelar
              </Link>
            </div>
          </div>
        </div>

        {/* Alertas */}
        {alert && <Alert type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

        {/* Resumo da Importação */}
        <ResumoImportacao 
          qtdGuias={guiasPreviewCount}
          valorTotal={totalValor}
          convenioNome={convenios.find(c => c.id === formData.convenio_id)?.nome}
          unidadeNome={unidades.find(u => u.id === formData.unidade_id)?.nome}
        />

        {/* Info Box */}
        <InfoBox title="Importação Inteligente de XML TISS">
          <div className="flex items-start gap-2">
            <Database className="w-4 h-4 mt-0.5 flex-shrink-0 text-primary" />
            <div>
              <p>✓ Suporte para <strong>guiaResumoInternacao</strong> (Internação) e <strong>guiaSP-SADT</strong> (Ambulatorial)</p>
              <p>✓ Busca automaticamente convênio pelo <strong>registroANS</strong></p>
              <p>✓ Busca automaticamente unidade pelo <strong>CNPJ</strong> ou <strong>código prestador</strong></p>
              <p>✓ Se o convênio não existir, ele é <strong>criado automaticamente</strong></p>
              <p>✓ Importa todas as guias do XML APÓS salvar a conciliação</p>
              <p>✓ O valor total é calculado pela soma do <strong>valorTotalGeral</strong> de todas as guias</p>
            </div>
          </div>
        </InfoBox>

        {/* Buscando Convênio/Unidade */}
        {buscandoConvenio && (
          <div className="mb-4 p-3 bg-primary-soft border border-primary rounded-lg flex items-center gap-3">
            <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            <span className="text-sm text-primary">Processando XML e identificando convênio/unidade...</span>
          </div>
        )}

        {/* Formulário com ID para impressão */}
        <div id="print-conteudo">
          <form onSubmit={handleSubmit} className="bg-surface rounded-lg shadow">
            <div className="p-4 sm:p-6 border-b border">
              <h2 className="text-lg font-semibold text-strong flex items-center gap-2">
                <FileText className="w-5 h-5 text-primary" />
                Dados da Conciliação
              </h2>
            </div>

            <div className="p-4 sm:p-6 space-y-6">
              {/* Pré-Nota, Convênio, Unidade */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-default mb-1">Pré-Nota *</label>
                  <div className="flex gap-2">
                    <select value={formData.pre_nota_tipo} onChange={(e) => handleInputChange('pre_nota_tipo', e.target.value)} className="w-24 px-3 py-2 border border rounded-lg bg-surface text-default">
                      <option value="PS">PS</option><option value="INT">INT</option><option value="AMB">AMB</option><option value="EXA">EXA</option>
                    </select>
                    <input type="text" value={formData.pre_nota_numero} onChange={(e) => handleInputChange('pre_nota_numero', e.target.value)} placeholder="Ex: 12356" className={`flex-1 px-3 py-2 border rounded-lg bg-surface text-default ${errors.pre_nota_numero ? 'border-danger' : 'border'}`} />
                  </div>
                  {errors.pre_nota_numero && <p className="text-xs text-danger mt-1">{errors.pre_nota_numero}</p>}
                </div>

                <div>
                  <label className="block text-sm font-medium text-default mb-1">Convênio *</label>
                  <select value={formData.convenio_id} onChange={(e) => handleInputChange('convenio_id', e.target.value)} className={`w-full px-3 py-2 border rounded-lg bg-surface text-default ${errors.convenio_id ? 'border-danger' : 'border'}`}>
                    <option value="">Selecione um convênio</option>
                    {convenios.map((c) => (<option key={c.id} value={c.id}>{c.nome}{c.registro_ans ? ` (ANS: ${c.registro_ans})` : ''}</option>))}
                  </select>
                  {errors.convenio_id && <p className="text-xs text-danger mt-1">{errors.convenio_id}</p>}
                </div>

                <div>
                  <label className="block text-sm font-medium text-default mb-1">Unidade *</label>
                  <select value={formData.unidade_id} onChange={(e) => handleInputChange('unidade_id', e.target.value)} className={`w-full px-3 py-2 border rounded-lg bg-surface text-default ${errors.unidade_id ? 'border-danger' : 'border'}`}>
                    <option value="">Selecione a unidade</option>
                    {unidades.map((u) => (<option key={u.id} value={u.id}>{u.nome}</option>))}
                  </select>
                  {errors.unidade_id && <p className="text-xs text-danger mt-1">{errors.unidade_id}</p>}
                </div>
              </div>

              {/* Tipo Atendimento */}
              <div>
                <label className="block text-sm font-medium text-default mb-1">Tipo Atendimento *</label>
                <input type="text" value={formData.tipo_atendimento} readOnly className="w-full px-3 py-2 border border rounded-lg bg-surface-soft text-default" />
              </div>

              {/* Nota Fiscal e Protocolo */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div><label className="block text-sm font-medium text-default mb-1">Nota Fiscal</label><input type="text" value={formData.nota_fiscal} onChange={(e) => handleInputChange('nota_fiscal', e.target.value)} className="w-full px-3 py-2 border border rounded-lg bg-surface text-default" /></div>
                <div><label className="block text-sm font-medium text-default mb-1">Protocolo</label><input type="text" value={formData.protocolo} onChange={(e) => handleInputChange('protocolo', e.target.value)} className="w-full px-3 py-2 border border rounded-lg bg-surface text-default" /></div>
              </div>

              {/* Competência */}
              <div>
                <label className="block text-sm font-medium text-default mb-1">Competência</label>
                <div className="flex flex-wrap gap-2">
                  <select value={formData.competencia_mes} onChange={(e) => handleInputChange('competencia_mes', e.target.value)} className="w-40 px-3 py-2 border rounded-lg bg-surface text-default"><option value="">Mês</option>{meses.map((m) => (<option key={m.value} value={m.value}>{m.label}</option>))}</select>
                  <span className="text-muted py-2">de</span>
                  <select value={formData.competencia_ano} onChange={(e) => handleInputChange('competencia_ano', e.target.value)} className="w-32 px-3 py-2 border rounded-lg bg-surface text-default"><option value="">Ano</option>{anos.map((ano) => (<option key={ano} value={ano}>{ano}</option>))}</select>
                </div>
              </div>

              {/* Ano */}
              <div>
                <label className="block text-sm font-medium text-default mb-1">Ano</label>
                <select value={formData.ano} onChange={(e) => handleInputChange('ano', e.target.value)} className="w-32 px-3 py-2 border rounded-lg bg-surface text-default"><option value="">Selecione o ano</option>{anos.map((ano) => (<option key={ano} value={ano}>{ano}</option>))}</select>
              </div>

              {/* Qtd Contas e Valor */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div><label className="block text-sm font-medium text-default mb-1">Qtd Contas *</label><input type="number" min="1" value={formData.qtd_contas} onChange={(e) => handleInputChange('qtd_contas', e.target.value)} className={`w-full px-3 py-2 border rounded-lg bg-surface text-default ${errors.qtd_contas ? 'border-danger' : 'border'}`} /></div>
                <div><label className="block text-sm font-medium text-default mb-1">Valor Apresentado *</label><input type="text" value={formData.valor_apresentado} onChange={(e) => handleValorChange(e.target.value)} placeholder="Ex: 1250.00" className={`w-full px-3 py-2 border rounded-lg bg-surface text-default ${errors.valor_apresentado ? 'border-danger' : 'border'}`} /></div>
              </div>

              {/* Datas */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div><label className="block text-sm font-medium text-default mb-1">Data Apresentação *</label><input type="date" value={formData.data_apresentacao} onChange={(e) => handleInputChange('data_apresentacao', e.target.value)} className="w-full px-3 py-2 border rounded-lg bg-surface text-default" /></div>
                <div><label className="block text-sm font-medium text-default mb-1">Prev. Pagamento</label><input type="date" value={formData.data_previsao_pagamento} onChange={(e) => handleInputChange('data_previsao_pagamento', e.target.value)} className="w-full px-3 py-2 border rounded-lg bg-surface text-default" /></div>
              </div>

              {/* Observações */}
              <div><label className="block text-sm font-medium text-default mb-1">Observações</label><textarea rows={3} value={formData.observacoes} onChange={(e) => handleInputChange('observacoes', e.target.value)} className="w-full px-3 py-2 border rounded-lg resize-none bg-surface text-default" /></div>
            </div>

            {/* Footer do Formulário */}
            <div className="p-4 sm:p-6 border-t border bg-surface-muted flex flex-col sm:flex-row items-center justify-between gap-3 rounded-b-lg">
              <div className="text-sm text-muted hidden sm:block">
                Campos marcados com * são obrigatórios
              </div>
              <button type="submit" disabled={loading} className="w-full sm:w-auto px-6 py-2 bg-primary text-white rounded-lg hover:bg-primary-hover disabled:opacity-50 flex items-center justify-center gap-2 transition">
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Salvando...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Salvar Conciliação
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Modal de Importação XML */}
      <ModalImportarXML isOpen={showModalXML} onClose={() => setShowModalXML(false)} onPreview={handlePreviewXML} />
    </div>
  )
}
