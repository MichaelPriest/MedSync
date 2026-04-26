import { useState, useEffect, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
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
  Database
} from 'lucide-react'

// =============================================
// FUNÇÃO AUXILIAR PARA NORMALIZAR CNPJ
// =============================================
const normalizarCNPJ = (cnpj) => {
  if (!cnpj) return ''
  return cnpj.replace(/[^0-9]/g, '')
}

// =============================================
// FUNÇÕES DE AUXÍLIO PARA EXTRAIR DADOS DO XML
// =============================================

/**
 * Extrai o valor de um elemento XML
 */
const getElementValue = (parent, tagName) => {
  if (!parent) return ''
  
  let element = parent.getElementsByTagName?.(`ans:${tagName}`)?.[0]
  if (!element) element = parent.getElementsByTagName?.(tagName)?.[0]
  
  return element?.textContent || ''
}

/**
 * Extrai dados do cabeçalho da mensagem TISS
 */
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
  
  // Buscar código do prestador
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
  
  // Buscar número do lote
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

/**
 * Extrai dados completos de uma guia Resumo de Internação
 */
const extrairGuiaResumoInternacao = (guia, tenantId, conciliacaoId, convenioId, unidadeId) => {
  // Dados do cabeçalho
  const cabecalhoGuia = guia.getElementsByTagName('ans:cabecalhoGuia')[0] ||
                         guia.getElementsByTagName('cabecalhoGuia')[0]
  const registroANS = getElementValue(cabecalhoGuia, 'registroANS')
  const numeroGuiaPrestador = getElementValue(cabecalhoGuia, 'numeroGuiaPrestador')
  
  // Dados de autorização
  const dadosAutorizacao = guia.getElementsByTagName('ans:dadosAutorizacao')[0] ||
                            guia.getElementsByTagName('dadosAutorizacao')[0]
  const numeroGuiaOperadora = getElementValue(dadosAutorizacao, 'numeroGuiaOperadora')
  const dataAutorizacao = getElementValue(dadosAutorizacao, 'dataAutorizacao')
  const senha = getElementValue(dadosAutorizacao, 'senha')
  
  // Dados do beneficiário
  const dadosBeneficiario = guia.getElementsByTagName('ans:dadosBeneficiario')[0] ||
                             guia.getElementsByTagName('dadosBeneficiario')[0]
  const numeroCarteira = getElementValue(dadosBeneficiario, 'numeroCarteira')
  const atendimentoRN = getElementValue(dadosBeneficiario, 'atendimentoRN')
  
  // Dados de internação
  const dadosInternacao = guia.getElementsByTagName('ans:dadosInternacao')[0] ||
                           guia.getElementsByTagName('dadosInternacao')[0]
  const caraterAtendimento = getElementValue(dadosInternacao, 'caraterAtendimento')
  const tipoFaturamento = getElementValue(dadosInternacao, 'tipoFaturamento')
  const dataInicioFaturamento = getElementValue(dadosInternacao, 'dataInicioFaturamento')
  const horaInicioFaturamento = getElementValue(dadosInternacao, 'horaInicioFaturamento')
  const dataFinalFaturamento = getElementValue(dadosInternacao, 'dataFinalFaturamento')
  const horaFinalFaturamento = getElementValue(dadosInternacao, 'horaFinalFaturamento')
  const tipoInternacao = getElementValue(dadosInternacao, 'tipoInternacao')
  const regimeInternacao = getElementValue(dadosInternacao, 'regimeInternacao')
  
  // Dados de saída
  const dadosSaidaInternacao = guia.getElementsByTagName('ans:dadosSaidaInternacao')[0] ||
                                guia.getElementsByTagName('dadosSaidaInternacao')[0]
  const diagnostico = getElementValue(dadosSaidaInternacao, 'diagnostico')
  const indicadorAcidente = getElementValue(dadosSaidaInternacao, 'indicadorAcidente')
  const motivoEncerramento = getElementValue(dadosSaidaInternacao, 'motivoEncerramento')
  
  // Dados do executante
  const dadosExecutante = guia.getElementsByTagName('ans:dadosExecutante')[0] ||
                           guia.getElementsByTagName('dadosExecutante')[0]
  let cnes = ''
  if (dadosExecutante) {
    cnes = getElementValue(dadosExecutante, 'CNES')
  }
  
  // Procedimentos executados
  const procedimentosExecutados = guia.getElementsByTagName('ans:procedimentosExecutados')[0] ||
                                   guia.getElementsByTagName('procedimentosExecutados')[0]
  const procedimentos = []
  let valorProcedimentos = 0
  let valorDiarias = 0
  let valorMateriais = 0
  let valorMedicamentos = 0
  let valorTaxasAlugueis = 0
  
  if (procedimentosExecutados) {
    const procedimentosList = procedimentosExecutados.getElementsByTagName('ans:procedimentoExecutado') ||
                               procedimentosExecutados.getElementsByTagName('procedimentoExecutado')
    
    for (let i = 0; i < procedimentosList.length; i++) {
      const proc = procedimentosList[i]
      const procedimentoElem = proc.getElementsByTagName('ans:procedimento')[0] ||
                                proc.getElementsByTagName('procedimento')[0]
      
      const valorTotal = parseFloat(getElementValue(proc, 'valorTotal') || '0')
      valorProcedimentos += valorTotal
      
      procedimentos.push({
        sequencial: getElementValue(proc, 'sequencialItem'),
        dataExecucao: getElementValue(proc, 'dataExecucao'),
        horaInicial: getElementValue(proc, 'horaInicial'),
        horaFinal: getElementValue(proc, 'horaFinal'),
        codigoTabela: procedimentoElem ? getElementValue(procedimentoElem, 'codigoTabela') : '',
        codigoProcedimento: procedimentoElem ? getElementValue(procedimentoElem, 'codigoProcedimento') : '',
        descricao: procedimentoElem ? getElementValue(procedimentoElem, 'descricaoProcedimento') : '',
        quantidade: parseInt(getElementValue(proc, 'quantidadeExecutada') || '1'),
        valorUnitario: parseFloat(getElementValue(proc, 'valorUnitario') || '0'),
        valorTotal: valorTotal
      })
    }
  }
  
  // Outras despesas
  const outrasDespesasElem = guia.getElementsByTagName('ans:outrasDespesas')[0] ||
                              guia.getElementsByTagName('outrasDespesas')[0]
  const outrasDespesas = []
  
  if (outrasDespesasElem) {
    const despesas = outrasDespesasElem.getElementsByTagName('ans:despesa') ||
                      outrasDespesasElem.getElementsByTagName('despesa')
    
    for (let i = 0; i < despesas.length; i++) {
      const despesa = despesas[i]
      const codigoDespesa = getElementValue(despesa, 'codigoDespesa')
      const servicos = despesa.getElementsByTagName('ans:servicosExecutados')[0] ||
                        despesa.getElementsByTagName('servicosExecutados')[0]
      
      if (servicos) {
        const valorTotal = parseFloat(getElementValue(servicos, 'valorTotal') || '0')
        
        if (codigoDespesa === '05') {
          valorDiarias += valorTotal
        } else if (codigoDespesa === '07') {
          valorTaxasAlugueis += valorTotal
        } else if (codigoDespesa === '03') {
          valorMateriais += valorTotal
        } else if (codigoDespesa === '02') {
          valorMedicamentos += valorTotal
        }
        
        outrasDespesas.push({
          sequencial: getElementValue(despesa, 'sequencialItem'),
          codigoDespesa: codigoDespesa,
          dataExecucao: getElementValue(servicos, 'dataExecucao'),
          codigoProcedimento: getElementValue(servicos, 'codigoProcedimento'),
          descricao: getElementValue(servicos, 'descricaoProcedimento'),
          quantidade: parseInt(getElementValue(servicos, 'quantidadeExecutada') || '1'),
          valorUnitario: parseFloat(getElementValue(servicos, 'valorUnitario') || '0'),
          valorTotal: valorTotal
        })
      }
    }
  }
  
  // Valor total
  const valorTotalElem = guia.getElementsByTagName('ans:valorTotal')[0] ||
                          guia.getElementsByTagName('valorTotal')[0]
  
  let valorTotalGeral = 0
  if (valorTotalElem) {
    valorTotalGeral = parseFloat(getElementValue(valorTotalElem, 'valorTotalGeral') || '0')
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
    carater_atendimento: caraterAtendimento,
    tipo_internacao: tipoInternacao,
    regime_internacao: regimeInternacao,
    diagnostico: diagnostico,
    indicacao_acidente: indicadorAcidente,
    motivo_encerramento: motivoEncerramento,
    data_inicio_fat: dataInicioFaturamento,
    data_final_fat: dataFinalFaturamento,
    procedimentos: procedimentos,
    outras_despesas: outrasDespesas,
    valor_procedimentos: valorProcedimentos,
    valor_diarias: valorDiarias,
    valor_taxas_alugueis: valorTaxasAlugueis,
    valor_materiais: valorMateriais,
    valor_medicamentos: valorMedicamentos,
    valor_informado_guia: valorTotalGeral,
    status_conciliacao: 'pendente',
    created_at: new Date(),
    updated_at: new Date()
  }
}

/**
 * Extrai dados completos de uma guia SP-SADT para importação
 */
const extrairGuiaSPADT = (guia, tenantId, conciliacaoId, convenioId, unidadeId) => {
  // Dados do cabeçalho
  const cabecalhoGuia = guia.getElementsByTagName('ans:cabecalhoGuia')[0] ||
                         guia.getElementsByTagName('cabecalhoGuia')[0]
  const registroANS = getElementValue(cabecalhoGuia, 'registroANS')
  const numeroGuiaPrestador = getElementValue(cabecalhoGuia, 'numeroGuiaPrestador')
  
  // Dados de autorização
  const dadosAutorizacao = guia.getElementsByTagName('ans:dadosAutorizacao')[0] ||
                            guia.getElementsByTagName('dadosAutorizacao')[0]
  const numeroGuiaOperadora = getElementValue(dadosAutorizacao, 'numeroGuiaOperadora')
  const dataAutorizacao = getElementValue(dadosAutorizacao, 'dataAutorizacao')
  const senha = getElementValue(dadosAutorizacao, 'senha')
  
  // Dados do beneficiário
  const dadosBeneficiario = guia.getElementsByTagName('ans:dadosBeneficiario')[0] ||
                             guia.getElementsByTagName('dadosBeneficiario')[0]
  const numeroCarteira = getElementValue(dadosBeneficiario, 'numeroCarteira')
  const atendimentoRN = getElementValue(dadosBeneficiario, 'atendimentoRN')
  
  // Dados do solicitante
  const dadosSolicitante = guia.getElementsByTagName('ans:dadosSolicitante')[0] ||
                            guia.getElementsByTagName('dadosSolicitante')[0]
  let nomeSolicitante = ''
  let profissionalSolicitante = null
  
  if (dadosSolicitante) {
    nomeSolicitante = getElementValue(dadosSolicitante, 'nomeContratadoSolicitante')
    
    const profissionalElem = dadosSolicitante.getElementsByTagName('ans:profissionalSolicitante')[0]
    if (profissionalElem) {
      profissionalSolicitante = {
        nome: getElementValue(profissionalElem, 'nomeProfissional'),
        conselho: getElementValue(profissionalElem, 'conselhoProfissional'),
        numero: getElementValue(profissionalElem, 'numeroConselhoProfissional'),
        uf: getElementValue(profissionalElem, 'UF'),
        cbo: getElementValue(profissionalElem, 'CBOS')
      }
    }
  }
  
  // Dados de solicitação
  const dadosSolicitacao = guia.getElementsByTagName('ans:dadosSolicitacao')[0] ||
                            guia.getElementsByTagName('dadosSolicitacao')[0]
  const dataSolicitacao = getElementValue(dadosSolicitacao, 'dataSolicitacao')
  const caraterAtendimento = getElementValue(dadosSolicitacao, 'caraterAtendimento')
  
  // Dados do executante
  const dadosExecutante = guia.getElementsByTagName('ans:dadosExecutante')[0] ||
                           guia.getElementsByTagName('dadosExecutante')[0]
  let cnes = ''
  if (dadosExecutante) {
    cnes = getElementValue(dadosExecutante, 'CNES')
  }
  
  // Dados de atendimento
  const dadosAtendimento = guia.getElementsByTagName('ans:dadosAtendimento')[0] ||
                            guia.getElementsByTagName('dadosAtendimento')[0]
  const tipoAtendimento = getElementValue(dadosAtendimento, 'tipoAtendimento')
  const indicacaoAcidente = getElementValue(dadosAtendimento, 'indicacaoAcidente')
  const tipoConsulta = getElementValue(dadosAtendimento, 'tipoConsulta')
  const regimeAtendimento = getElementValue(dadosAtendimento, 'regimeAtendimento')
  
  // Procedimentos executados
  const procedimentosExecutados = guia.getElementsByTagName('ans:procedimentosExecutados')[0] ||
                                   guia.getElementsByTagName('procedimentosExecutados')[0]
  const procedimentos = []
  let valorProcedimentos = 0
  
  if (procedimentosExecutados) {
    const procedimentosList = procedimentosExecutados.getElementsByTagName('ans:procedimentoExecutado') ||
                               procedimentosExecutados.getElementsByTagName('procedimentoExecutado')
    
    for (let i = 0; i < procedimentosList.length; i++) {
      const proc = procedimentosList[i]
      const procedimentoElem = proc.getElementsByTagName('ans:procedimento')[0] ||
                                proc.getElementsByTagName('procedimento')[0]
      
      const valorTotal = parseFloat(getElementValue(proc, 'valorTotal') || '0')
      valorProcedimentos += valorTotal
      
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
  
  // Valor total
  const valorTotalElem = guia.getElementsByTagName('ans:valorTotal')[0] ||
                          guia.getElementsByTagName('valorTotal')[0]
  
  let valorTotalGeral = 0
  if (valorTotalElem) {
    valorTotalGeral = parseFloat(getElementValue(valorTotalElem, 'valorTotalGeral') || '0')
  }
  
  console.log(`📊 Guia ${numeroGuiaPrestador}: Valor=${valorTotalGeral}`)
  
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
    indicacao_acidente: indicacaoAcidente,
    tipo_consulta: tipoConsulta,
    regime_atendimento: regimeAtendimento,
    nome_solicitante: nomeSolicitante,
    profissional_solicitante: profissionalSolicitante,
    procedimentos: procedimentos,
    valor_procedimentos: valorProcedimentos,
    valor_informado_guia: valorTotalGeral,
    status_conciliacao: 'pendente',
    created_at: new Date(),
    updated_at: new Date()
  }
}

// =============================================
// COMPONENTES DE UI
// =============================================

const Tooltip = ({ children, content }) => {
  const [show, setShow] = useState(false)
  
  return (
    <div className="relative inline-block">
      <span
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        className="cursor-help"
      >
        {children}
      </span>
      {show && (
        <div className="absolute z-50 w-64 px-3 py-2 text-xs text-white bg-gray-900 rounded-lg shadow-lg -top-2 left-full ml-2">
          {content}
          <div className="absolute w-2 h-2 bg-gray-900 transform rotate-45 -left-1 top-3"></div>
        </div>
      )}
    </div>
  )
}

const Alert = ({ type, message, onClose }) => {
  const styles = {
    success: 'bg-green-50 border-green-200 text-green-800',
    error: 'bg-red-50 border-red-200 text-red-800',
    warning: 'bg-yellow-50 border-yellow-200 text-yellow-800',
    info: 'bg-blue-50 border-blue-200 text-blue-800'
  }
  
  const icons = {
    success: <CheckCircle className="w-5 h-5 text-green-600" />,
    error: <AlertCircle className="w-5 h-5 text-red-600" />,
    warning: <AlertCircle className="w-5 h-5 text-yellow-600" />,
    info: <Info className="w-5 h-5 text-blue-600" />
  }
  
  return (
    <div className={`${styles[type]} border rounded-lg p-4 mb-4 flex items-start gap-3`}>
      {icons[type]}
      <div className="flex-1 text-sm">{message}</div>
      {onClose && (
        <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  )
}

const InfoBox = ({ title, children }) => (
  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
    <h3 className="font-medium text-blue-900 mb-2 flex items-center gap-2">
      <Info className="w-4 h-4" />
      {title}
    </h3>
    <div className="text-sm text-blue-800 space-y-1">
      {children}
    </div>
  </div>
)

// =============================================
// COMPONENTE: Modal de Importação XML com PRÉVIA
// =============================================
const ModalImportarXML = ({ isOpen, onClose, onImport, onPreview }) => {
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [preview, setPreview] = useState(null)
  const [showPreview, setShowPreview] = useState(false)
  const [guiasPreview, setGuiasPreview] = useState([])
  const [totalValor, setTotalValor] = useState(0)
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
      
      // Buscar guias de resumo de internação
      const guiasResumoInternacao = xmlDoc.getElementsByTagName('ans:guiaResumoInternacao') ||
                                     xmlDoc.getElementsByTagName('guiaResumoInternacao')
      
      // Buscar guias SP/SADT
      const guiasSPADT = xmlDoc.getElementsByTagName('ans:guiaSP-SADT') ||
                          xmlDoc.getElementsByTagName('guiaSP-SADT')
      
      const guiasList = []
      let valorTotal = 0
      
      // Processar guias de internação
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
        
        const valorTotalElem = guia.getElementsByTagName('ans:valorTotal')[0] ||
                                guia.getElementsByTagName('valorTotal')[0]
        const valorTotalGuia = parseFloat(getElementValue(valorTotalElem, 'valorTotalGeral') || '0')
        
        valorTotal += valorTotalGuia
        
        guiasList.push({
          numero_guia_prestador: numeroGuiaPrestador,
          senha: senha,
          numero_carteira: numeroCarteira,
          valor: valorTotalGuia,
          tipo: 'Internação'
        })
      }
      
      // Processar guias SP/SADT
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
        
        const valorTotalElem = guia.getElementsByTagName('ans:valorTotal')[0] ||
                                guia.getElementsByTagName('valorTotal')[0]
        const valorTotalGuia = parseFloat(getElementValue(valorTotalElem, 'valorTotalGeral') || '0')
        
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
      setTotalValor(valorTotal)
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
      <div className="fixed inset-0 bg-black bg-opacity-25" onClick={onClose} />
      <div className="flex min-h-full items-center justify-center p-4 text-center">
        <div className="relative w-full max-w-4xl transform overflow-hidden rounded-2xl bg-white p-6 text-left align-middle shadow-xl transition-all">
          <h3 className="text-lg font-medium leading-6 text-gray-900 flex items-center gap-2">
            <Upload className="w-5 h-5 text-blue-600" />
            Importar XML TISS
          </h3>
          
          <div className="mt-4">
            {!showPreview ? (
              <>
                <p className="text-sm text-gray-500 mb-4">
                  Selecione um arquivo XML no formato TISS (versão 4.02.00) para importar os dados da conciliação e as guias.
                </p>
                
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Arquivo XML
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xml"
                    onChange={handleFileChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                  />
                </div>
                
                {error && (
                  <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                    {error}
                  </div>
                )}
                
                <div className="mt-6 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                  >
                    Cancelar
                  </button>
                </div>
              </>
            ) : (
              <>
                {/* Resumo da Importação */}
                <div className="bg-blue-50 rounded-lg p-4 mb-4">
                  <h4 className="font-medium text-blue-900 mb-2">Resumo da Importação</h4>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                    <div>
                      <span className="text-gray-600">Registro ANS:</span>
                      <p className="font-medium">{preview?.registroANS || 'N/A'}</p>
                    </div>
                    <div>
                      <span className="text-gray-600">Número do Lote:</span>
                      <p className="font-medium">{preview?.numeroLote || 'N/A'}</p>
                    </div>
                    <div>
                      <span className="text-gray-600">Quantidade de Guias:</span>
                      <p className="font-medium text-blue-700">{preview?.qtdGuias || 0}</p>
                    </div>
                    <div>
                      <span className="text-gray-600">Valor Total:</span>
                      <p className="font-medium text-green-600">R$ {(preview?.valorTotal || 0).toLocaleString('pt-BR')}</p>
                    </div>
                  </div>
                </div>

                {/* Lista de Guias a serem importadas */}
                <div className="mb-4">
                  <h4 className="font-medium text-gray-900 mb-2 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-blue-600" />
                    Guias que serão importadas ({guiasPreview.length})
                  </h4>
                  
                  <div className="border rounded-lg overflow-hidden max-h-96 overflow-y-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 sticky top-0">
                        <tr>
                          <th className="text-left py-2 px-3 text-xs font-medium text-gray-500">Guia Prestador</th>
                          <th className="text-left py-2 px-3 text-xs font-medium text-gray-500">Tipo</th>
                          <th className="text-left py-2 px-3 text-xs font-medium text-gray-500">Senha</th>
                          <th className="text-left py-2 px-3 text-xs font-medium text-gray-500">Carteira</th>
                          <th className="text-right py-2 px-3 text-xs font-medium text-gray-500">Valor</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {guiasPreview.map((guia, idx) => (
                          <tr key={idx} className="hover:bg-gray-50">
                            <td className="py-2 px-3 text-xs font-mono">{guia.numero_guia_prestador || '-'}</td>
                            <td className="py-2 px-3 text-xs">
                              <span className={`px-1.5 py-0.5 rounded-full text-xs ${
                                guia.tipo === 'Internação' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'
                              }`}>
                                {guia.tipo || 'SP/SADT'}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-xs">{guia.senha || '-'}</td>
                            <td className="py-2 px-3 text-xs">{guia.numero_carteira || '-'}</td>
                            <td className="py-2 px-3 text-xs text-right font-medium">R$ {guia.valor.toLocaleString('pt-BR')}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-gray-50 sticky bottom-0">
                        <tr className="border-t">
                          <td colSpan="4" className="py-2 px-3 text-right font-medium">Total:</td>
                          <td className="py-2 px-3 text-right font-bold text-green-600">R$ {(preview?.valorTotal || 0).toLocaleString('pt-BR')}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

                {/* Botões de ação */}
                <div className="mt-6 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={handleCancelPreview}
                    className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                  >
                    Voltar
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmPreview}
                    disabled={loading}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center gap-2"
                  >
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
// COMPONENTE PRINCIPAL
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
  const [guiasParaImportar, setGuiasParaImportar] = useState(null)

  useEffect(() => {
    if (tenantAtual?.id) {
      carregarConvenios()
    }
  }, [tenantAtual])

  useEffect(() => {
    const convenio = convenios.find(c => c.id === formData.convenio_id)
    if (convenio?.nome?.toLowerCase().includes('bradesco')) {
      setFormData(prev => ({ ...prev, nota_fiscal: 'S/N' }))
    }
  }, [formData.convenio_id, convenios])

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

  /**
   * Busca convênio pelo registro ANS no banco de dados
   */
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
      
      if (data) {
        console.log(`✅ Convênio encontrado: ${data.nome} (ANS: ${data.registro_ans})`)
        return data
      }
      
      console.log(`⚠️ Nenhum convênio encontrado com ANS ${registroANS}`)
      return null
    } catch (error) {
      console.error('Erro ao buscar convênio por registro ANS:', error)
      return null
    }
  }

  /**
   * Cria um novo convênio a partir dos dados do XML
   */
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
      
      console.log('📝 Criando novo convênio:', novoConvenio.nome)
      
      const { data, error } = await supabase
        .from('convenios')
        .insert(novoConvenio)
        .select()
        .single()
      
      if (error) throw error
      
      await carregarConvenios()
      
      return data
    } catch (error) {
      console.error('Erro ao criar convênio:', error)
      return null
    }
  }

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: null }))
    }
  }

  const handleValorChange = (value) => {
    let cleanValue = value.replace(/[^\d.]/g, '')
    const parts = cleanValue.split('.')
    if (parts.length > 2) {
      cleanValue = parts[0] + '.' + parts.slice(1).join('')
    }
    
    setFormData(prev => ({ ...prev, valor_apresentado: cleanValue }))
    
    if (cleanValue) {
      const num = parseFloat(cleanValue)
      if (!isNaN(num)) {
        setValorFormatado(num.toLocaleString('pt-BR', {
          style: 'currency',
          currency: 'BRL'
        }))
      } else {
        setValorFormatado('')
      }
    } else {
      setValorFormatado('')
    }
  }

  /**
   * Importa as guias após a conciliação ser salva
   */
  const importarGuiasAposSalvar = async (conciliacaoId) => {
    if (!guiasParaImportar || !conciliacaoId) return
    
    try {
      // Buscar guias de resumo de internação
      const guiasResumoInternacao = guiasParaImportar.getElementsByTagName('ans:guiaResumoInternacao') ||
                                     guiasParaImportar.getElementsByTagName('guiaResumoInternacao')
      
      // Buscar guias SP/SADT
      const guiasSPADT = guiasParaImportar.getElementsByTagName('ans:guiaSP-SADT') ||
                          guiasParaImportar.getElementsByTagName('guiaSP-SADT')
      
      let guiasImportadas = 0
      
      // Importar guias de internação
      for (let i = 0; i < guiasResumoInternacao.length; i++) {
        const guia = guiasResumoInternacao[i]
        const guiaData = extrairGuiaResumoInternacao(guia, tenantAtual.id, conciliacaoId, formData.convenio_id, formData.unidade_id)
        
        const { error: insertError } = await supabase
          .from('guias_tiss')
          .insert(guiaData)
        
        if (!insertError) {
          guiasImportadas++
        } else {
          console.error('Erro ao importar guia de internação:', insertError)
        }
      }
      
      // Importar guias SP/SADT
      for (let i = 0; i < guiasSPADT.length; i++) {
        const guia = guiasSPADT[i]
        const guiaData = extrairGuiaSPADT(guia, tenantAtual.id, conciliacaoId, formData.convenio_id, formData.unidade_id)
        
        const { error: insertError } = await supabase
          .from('guias_tiss')
          .insert(guiaData)
        
        if (!insertError) {
          guiasImportadas++
        } else {
          console.error('Erro ao importar guia SP/SADT:', insertError)
        }
      }
      
      console.log(`✅ ${guiasImportadas} guias importadas com sucesso`)
      
    } catch (error) {
      console.error('Erro ao importar guias:', error)
    }
  }

  /**
   * Aplica a prévia do XML ao formulário
   */
  const handlePreviewXML = async (previewData) => {
    let alertMessage = ''
    let alertType = 'success'
    let convenioId = ''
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
            alertMessage = `Não foi possível criar o convênio. Por favor, cadastre manualmente.`
            alertType = 'warning'
          }
        } else {
          alertMessage = `Convênio encontrado: ${convenio.nome}`
        }
        
        if (convenio) {
          convenioId = convenio.id
        }
      } else {
        alertMessage = 'Código ANS não encontrado no XML. Por favor, selecione convênio manualmente.'
        alertType = 'warning'
      }
      
      // Processar data de competência
      let competenciaMes = ''
      let competenciaAno = ''
      if (previewData.dataTransacao) {
        const dataParts = previewData.dataTransacao.split('-')
        if (dataParts.length === 3) {
          competenciaMes = dataParts[1]
          competenciaAno = dataParts[0]
        }
      }
      
      // Atualizar formulário
      setFormData(prev => ({
        ...prev,
        pre_nota_numero: previewData.numeroLote || prev.pre_nota_numero,
        qtd_contas: previewData.qtdGuias.toString(),
        valor_apresentado: valorTotal.toString(),
        data_apresentacao: previewData.dataTransacao || prev.data_apresentacao,
        ano: competenciaAno || prev.ano,
        competencia_mes: competenciaMes || '',
        competencia_ano: competenciaAno || '',
        convenio_id: convenioId || prev.convenio_id
      }))

      if (valorTotal > 0) {
        setValorFormatado(valorTotal.toLocaleString('pt-BR', {
          style: 'currency',
          currency: 'BRL'
        }))
      }

      setGuiasParaImportar(previewData.xmlDoc)

      setAlert({
        type: alertType,
        message: alertMessage || `XML processado com sucesso! ${previewData.qtdGuias} guia(s) identificada(s) no valor total de ${valorTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}. Verifique os dados e clique em "Salvar Conciliação" para finalizar.`
      })

    } catch (error) {
      console.error('Erro ao processar dados do XML:', error)
      setAlert({
        type: 'error',
        message: `Erro ao processar os dados do XML: ${error.message}`
      })
    } finally {
      setBuscandoConvenio(false)
    }
  }

  const validarFormulario = () => {
    const newErrors = {}
    
    if (!formData.pre_nota_numero.trim()) {
      newErrors.pre_nota_numero = 'Pré-nota é obrigatória'
    }
    
    if (!formData.convenio_id) {
      newErrors.convenio_id = 'Convênio é obrigatório'
    }
    
    if (!formData.unidade_id) {
      newErrors.unidade_id = 'Unidade é obrigatória'
    }
    
    if (!formData.tipo_atendimento) {
      newErrors.tipo_atendimento = 'Tipo de atendimento é obrigatório'
    }
    
    if (!formData.qtd_contas || parseInt(formData.qtd_contas) <= 0) {
      newErrors.qtd_contas = 'Quantidade de contas deve ser maior que zero'
    }
    
    if (!formData.valor_apresentado || parseFloat(formData.valor_apresentado) <= 0) {
      newErrors.valor_apresentado = 'Valor apresentado deve ser maior que zero'
    }
    
    if (!formData.data_apresentacao) {
      newErrors.data_apresentacao = 'Data de apresentação é obrigatória'
    }
    
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    
    if (!validarFormulario()) {
      setAlert({
        type: 'error',
        message: 'Por favor, corrija os erros no formulário.'
      })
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
        observacoes: `Qtd Contas: ${formData.qtd_contas} | Protocolo: ${formData.protocolo || 'N/A'} | Nota Fiscal: ${formData.nota_fiscal || 'N/A'}${formData.observacoes ? ' | ' + formData.observacoes : ''}`,
        metadata: {
          tipo_atendimento: formData.tipo_atendimento,
          qtd_contas: parseInt(formData.qtd_contas),
          protocolo: formData.protocolo,
          nota_fiscal: formData.nota_fiscal,
          ano: formData.ano
        },
        created_by: profile?.id
      }
      
      // Remover campos undefined
      Object.keys(conciliacaoData).forEach(key => {
        if (conciliacaoData[key] === undefined || conciliacaoData[key] === null) {
          delete conciliacaoData[key]
        }
      })
      
      const { data, error } = await supabase
        .from('conciliacoes')
        .insert(conciliacaoData)
        .select()
      
      if (error) throw error
      
      // Importar guias após salvar a conciliação
      if (guiasParaImportar) {
        await importarGuiasAposSalvar(data[0].id)
      }
      
      setAlert({
        type: 'success',
        message: 'Conciliação criada com sucesso!'
      })
      
      setTimeout(() => {
        navigate('/conciliacao')
      }, 2000)
      
    } catch (error) {
      console.error('Erro ao criar conciliação:', error)
      setAlert({
        type: 'error',
        message: `Erro ao criar conciliação: ${error.message}`
      })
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
    <div className="p-6 lg:p-8 bg-gray-50 min-h-screen">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl lg:text-3xl font-bold text-gray-900">
                Criar Conciliação
              </h1>
              <p className="text-gray-600 mt-1">
                Preencha os dados para criar uma nova conciliação
              </p>
            </div>
            <Link
              to="/conciliacao"
              className="flex items-center gap-2 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
            >
              <X className="w-4 h-4" />
              Cancelar
            </Link>
          </div>
        </div>

        {/* Alertas */}
        {alert && (
          <Alert
            type={alert.type}
            message={alert.message}
            onClose={() => setAlert(null)}
          />
        )}

        {/* Info Box */}
        <InfoBox title="Importação Inteligente de XML TISS">
          <div className="flex items-start gap-2">
            <Database className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <div>
              <p>✓ Suporte para <strong>guiaResumoInternacao</strong> (Internação) e <strong>guiaSP-SADT</strong> (Ambulatorial)</p>
              <p>✓ Busca automaticamente convênio pelo <strong>registroANS</strong></p>
              <p>✓ Se o convênio não existir, ele é <strong>criado automaticamente</strong></p>
              <p>✓ Importa todas as guias do XML para a tabela guias_tiss APÓS salvar a conciliação</p>
              <p>✓ O valor total é calculado pela soma do <strong>valorTotalGeral</strong> de todas as guias</p>
            </div>
          </div>
        </InfoBox>

        {/* Buscando Convênio - Loading Indicator */}
        {buscandoConvenio && (
          <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg flex items-center gap-3">
            <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
            <span className="text-sm text-blue-800">Processando XML...</span>
          </div>
        )}

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow">
          <div className="p-6 border-b">
            <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue-600" />
              Dados da Conciliação
            </h2>
          </div>

          <div className="p-6 space-y-6">
            {/* Restante do formulário permanece igual */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Pré-Nota *</label>
                <div className="flex gap-2">
                  <select value={formData.pre_nota_tipo} onChange={(e) => handleInputChange('pre_nota_tipo', e.target.value)} className="w-24 px-3 py-2 border border-gray-300 rounded-lg">
                    <option value="PS">PS</option><option value="INT">INT</option><option value="AMB">AMB</option><option value="EXA">EXA</option>
                  </select>
                  <div className="flex-1">
                    <input type="text" value={formData.pre_nota_numero} onChange={(e) => handleInputChange('pre_nota_numero', e.target.value)} placeholder="Ex: 12356" className={`w-full px-3 py-2 border rounded-lg ${errors.pre_nota_numero ? 'border-red-300' : 'border-gray-300'}`} />
                  </div>
                </div>
                {errors.pre_nota_numero && <p className="text-xs text-red-600 mt-1">{errors.pre_nota_numero}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Convênio *</label>
                <div className="relative">
                  <CreditCard className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <select value={formData.convenio_id} onChange={(e) => handleInputChange('convenio_id', e.target.value)} className={`w-full pl-9 pr-3 py-2 border rounded-lg ${errors.convenio_id ? 'border-red-300' : 'border-gray-300'}`}>
                    <option value="">Selecione um convênio</option>
                    {convenios.map((c) => (<option key={c.id} value={c.id}>{c.nome} {c.registro_ans ? `(ANS: ${c.registro_ans})` : ''}</option>))}
                  </select>
                </div>
                {errors.convenio_id && <p className="text-xs text-red-600 mt-1">{errors.convenio_id}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Unidade *</label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <select value={formData.unidade_id} onChange={(e) => handleInputChange('unidade_id', e.target.value)} className={`w-full pl-9 pr-3 py-2 border rounded-lg ${errors.unidade_id ? 'border-red-300' : 'border-gray-300'}`}>
                    <option value="">Selecione a unidade</option>
                    {unidades.map((u) => (<option key={u.id} value={u.id}>{u.nome}</option>))}
                  </select>
                </div>
                {errors.unidade_id && <p className="text-xs text-red-600 mt-1">{errors.unidade_id}</p>}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Tipo Atendimento *</label>
              <input type="text" value={formData.tipo_atendimento} readOnly className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Nota Fiscal</label><input type="text" value={formData.nota_fiscal} onChange={(e) => handleInputChange('nota_fiscal', e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg" /></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Protocolo</label><input type="text" value={formData.protocolo} onChange={(e) => handleInputChange('protocolo', e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg" /></div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Competência</label>
              <div className="flex gap-2">
                <select value={formData.competencia_mes} onChange={(e) => handleInputChange('competencia_mes', e.target.value)} className="w-40 px-3 py-2 border rounded-lg"><option value="">Mês</option>{meses.map((m) => (<option key={m.value} value={m.value}>{m.label}</option>))}</select>
                <span className="text-gray-400 py-2">de</span>
                <select value={formData.competencia_ano} onChange={(e) => handleInputChange('competencia_ano', e.target.value)} className="w-32 px-3 py-2 border rounded-lg"><option value="">Ano</option>{anos.map((ano) => (<option key={ano} value={ano}>{ano}</option>))}</select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Ano</label>
              <select value={formData.ano} onChange={(e) => handleInputChange('ano', e.target.value)} className="w-32 px-3 py-2 border rounded-lg"><option value="">Selecione o ano</option>{anos.map((ano) => (<option key={ano} value={ano}>{ano}</option>))}</select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Qtd Contas *</label><input type="number" min="1" value={formData.qtd_contas} onChange={(e) => handleInputChange('qtd_contas', e.target.value)} className={`w-full px-3 py-2 border rounded-lg ${errors.qtd_contas ? 'border-red-300' : 'border-gray-300'}`} /></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Valor Apresentado *</label><input type="text" value={formData.valor_apresentado} onChange={(e) => handleValorChange(e.target.value)} placeholder="Ex: 1250.00" className={`w-full px-3 py-2 border rounded-lg ${errors.valor_apresentado ? 'border-red-300' : 'border-gray-300'}`} /></div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Data Apresentação *</label><input type="date" value={formData.data_apresentacao} onChange={(e) => handleInputChange('data_apresentacao', e.target.value)} className="w-full px-3 py-2 border rounded-lg" /></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Prev. Pagamento</label><input type="date" value={formData.data_previsao_pagamento} onChange={(e) => handleInputChange('data_previsao_pagamento', e.target.value)} className="w-full px-3 py-2 border rounded-lg" /></div>
            </div>

            <div><label className="block text-sm font-medium text-gray-700 mb-1">Observações</label><textarea rows={3} value={formData.observacoes} onChange={(e) => handleInputChange('observacoes', e.target.value)} className="w-full px-3 py-2 border rounded-lg resize-none" /></div>
          </div>

          <div className="p-6 border-t bg-gray-50 flex items-center justify-between rounded-b-lg">
            <Link to="/conciliacao" className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-white">Cancelar</Link>
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => setShowModalXML(true)} className="px-4 py-2 border border-blue-300 text-blue-700 rounded-lg hover:bg-blue-50 flex items-center gap-2">
                <Upload className="w-4 h-4" /> Importar XML
              </button>
              <button type="submit" disabled={loading} className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2">
                <Save className="w-4 h-4" /> {loading ? 'Salvando...' : 'Salvar Conciliação'}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Modal de Importação XML */}
      <ModalImportarXML
        isOpen={showModalXML}
        onClose={() => setShowModalXML(false)}
        onImport={() => {}}
        onPreview={handlePreviewXML}
      />
    </div>
  )
}
