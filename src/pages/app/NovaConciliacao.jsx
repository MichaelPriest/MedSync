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
  
  // Buscar código do prestador e CNPJ
  let codigoPrestador = ''
  let cnpjPrestador = ''
  let razaoSocialPrestador = ''
  
  const identificacaoPrestador = origem?.getElementsByTagName('ans:identificacaoPrestador')[0] ||
                                  origem?.getElementsByTagName('identificacaoPrestador')[0]
  
  if (identificacaoPrestador) {
    // Tentar buscar codigoPrestadorNaOperadora
    const codigoElement = identificacaoPrestador.getElementsByTagName('ans:codigoPrestadorNaOperadora')[0] ||
                          identificacaoPrestador.getElementsByTagName('codigoPrestadorNaOperadora')[0]
    codigoPrestador = codigoElement?.textContent || ''
    
    // Buscar CNPJ
    const cnpjElement = identificacaoPrestador.getElementsByTagName('ans:CNPJ')[0] ||
                        identificacaoPrestador.getElementsByTagName('CNPJ')[0]
    cnpjPrestador = cnpjElement?.textContent || ''
    
    // Buscar razão social
    const razaoSocialElement = identificacaoPrestador.getElementsByTagName('ans:razaoSocial')[0] ||
                               identificacaoPrestador.getElementsByTagName('razaoSocial')[0]
    razaoSocialPrestador = razaoSocialElement?.textContent || ''
  }
  
  // Se não encontrou, buscar no prestadorParaOperadora
  if (!codigoPrestador && !cnpjPrestador) {
    const prestadorParaOperadora = xmlDoc.getElementsByTagName('ans:prestadorParaOperadora')[0]
    if (prestadorParaOperadora) {
      const loteGuias = prestadorParaOperadora.getElementsByTagName('ans:loteGuias')[0]
      if (loteGuias) {
        const guiasTISS = loteGuias.getElementsByTagName('ans:guiasTISS')[0]
        if (guiasTISS) {
          const primeiraGuia = guiasTISS.getElementsByTagName('ans:guiaSP-SADT')[0]
          if (primeiraGuia) {
            const dadosSolicitante = primeiraGuia.getElementsByTagName('ans:dadosSolicitante')[0]
            if (dadosSolicitante) {
              const contratadoSolicitante = dadosSolicitante.getElementsByTagName('ans:contratadoSolicitante')[0]
              if (contratadoSolicitante) {
                const cnpjElement = contratadoSolicitante.getElementsByTagName('ans:cnpjContratado')[0] ||
                                    contratadoSolicitante.getElementsByTagName('cnpjContratado')[0]
                cnpjPrestador = cnpjElement?.textContent || ''
              }
            }
          }
        }
      }
    }
  }

  return {
    tipoTransacao: identificacaoTransacao ? getElementValue(identificacaoTransacao, 'tipoTransacao') : '',
    sequencialTransacao: identificacaoTransacao ? getElementValue(identificacaoTransacao, 'sequencialTransacao') : '',
    dataRegistroTransacao: identificacaoTransacao ? getElementValue(identificacaoTransacao, 'dataRegistroTransacao') : '',
    horaRegistroTransacao: identificacaoTransacao ? getElementValue(identificacaoTransacao, 'horaRegistroTransacao') : '',
    codigoPrestador: codigoPrestador,
    cnpjPrestador: cnpjPrestador,
    razaoSocialPrestador: razaoSocialPrestador,
    registroANS: destino ? getElementValue(destino, 'registroANS') : '',
    numeroLote: (() => {
      const loteGuias = xmlDoc.getElementsByTagName('ans:loteGuias')[0] || 
                        xmlDoc.getElementsByTagName('loteGuias')[0]
      return loteGuias ? getElementValue(loteGuias, 'numeroLote') : ''
    })()
  }
}

/**
 * Extrai dados completos de uma guia SP-SADT
 */
const extrairGuiaSPADT = (guia, tenantId, conciliacaoId, convenioId, unidadeId) => {
  // Dados do cabeçalho
  const cabecalhoGuia = guia.getElementsByTagName('ans:cabecalhoGuia')[0] ||
                         guia.getElementsByTagName('cabecalhoGuia')[0]
  const registroANS = getElementValue(cabecalhoGuia, 'registroANS')
  const numeroGuiaPrestador = getElementValue(cabecalhoGuia, 'numeroGuiaPrestador')
  const guiaPrincipal = getElementValue(cabecalhoGuia, 'guiaPrincipal')
  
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
  let cnpjSolicitante = ''
  let nomeSolicitante = ''
  if (dadosSolicitante) {
    const contratadoSolicitante = dadosSolicitante.getElementsByTagName('ans:contratadoSolicitante')[0]
    if (contratadoSolicitante) {
      cnpjSolicitante = getElementValue(contratadoSolicitante, 'cnpjContratado')
    }
    nomeSolicitante = getElementValue(dadosSolicitante, 'nomeContratadoSolicitante')
  }
  
  // Dados de solicitação
  const dadosSolicitacao = guia.getElementsByTagName('ans:dadosSolicitacao')[0] ||
                            guia.getElementsByTagName('dadosSolicitacao')[0]
  const dataSolicitacao = getElementValue(dadosSolicitacao, 'dataSolicitacao')
  const caraterAtendimento = getElementValue(dadosSolicitacao, 'caraterAtendimento')
  
  // Dados do executante
  const dadosExecutante = guia.getElementsByTagName('ans:dadosExecutante')[0] ||
                           guia.getElementsByTagName('dadosExecutante')[0]
  let cnpjExecutante = ''
  let cnes = ''
  if (dadosExecutante) {
    const contratadoExecutante = dadosExecutante.getElementsByTagName('ans:contratadoExecutante')[0]
    if (contratadoExecutante) {
      cnpjExecutante = getElementValue(contratadoExecutante, 'cnpjContratado')
    }
    cnes = getElementValue(dadosExecutante, 'CNES')
  }
  
  // Dados de atendimento
  const dadosAtendimento = guia.getElementsByTagName('ans:dadosAtendimento')[0] ||
                            guia.getElementsByTagName('dadosAtendimento')[0]
  const tipoAtendimento = getElementValue(dadosAtendimento, 'tipoAtendimento')
  const indicacaoAcidente = getElementValue(dadosAtendimento, 'indicacaoAcidente')
  const tipoConsulta = getElementValue(dadosAtendimento, 'tipoConsulta')
  const regimeAtendimento = getElementValue(dadosAtendimento, 'regimeAtendimento')
  
  // Profissional solicitante
  let profissionalSolicitante = null
  const profissionalSolicitanteElem = dadosSolicitante?.getElementsByTagName('ans:profissionalSolicitante')[0]
  if (profissionalSolicitanteElem) {
    profissionalSolicitante = {
      nome: getElementValue(profissionalSolicitanteElem, 'nomeProfissional'),
      conselho: getElementValue(profissionalSolicitanteElem, 'conselhoProfissional'),
      numero: getElementValue(profissionalSolicitanteElem, 'numeroConselhoProfissional'),
      uf: getElementValue(profissionalSolicitanteElem, 'UF'),
      cbo: getElementValue(profissionalSolicitanteElem, 'CBOS')
    }
  }
  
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
  let outrasDespesas = []
  let valorTaxasAlugueis = 0
  let valorMateriais = 0
  let valorMedicamentos = 0
  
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
        
        if (codigoDespesa === '07') {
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
  
  // Valores totais
  const valorTotalElem = guia.getElementsByTagName('ans:valorTotal')[0] ||
                          guia.getElementsByTagName('valorTotal')[0]
  
  const valorTotalGeral = parseFloat(getElementValue(valorTotalElem, 'valorTotalGeral') || '0')
  
  return {
    tenant_id: tenantId,
    conciliacao_id: conciliacaoId,
    unidade_id: unidadeId,
    convenio_id: convenioId,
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
    cnpj_solicitante: cnpjSolicitante,
    nome_solicitante: nomeSolicitante,
    cnpj_executante: cnpjExecutante,
    codigo_prestador: cnpjExecutante,
    profissional_solicitante: profissionalSolicitante,
    procedimentos: procedimentos,
    outras_despesas: outrasDespesas,
    valor_procedimentos: valorProcedimentos,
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
 * Função principal para extrair dados do XML TISS e importar guias
 */
const extrairDadosDoXML = async (xmlDoc, tenantId, conciliacaoId, convenioId, unidadeId) => {
  const cabecalho = extrairCabecalho(xmlDoc)
  
  // Buscar o lote de guias
  const loteGuias = xmlDoc.getElementsByTagName('ans:loteGuias')[0] || 
                    xmlDoc.getElementsByTagName('loteGuias')[0]
  
  const numeroLote = loteGuias ? getElementValue(loteGuias, 'numeroLote') : ''
  
  // Buscar todas as guias SP-SADT
  const guias = xmlDoc.getElementsByTagName('ans:guiaSP-SADT') ||
                xmlDoc.getElementsByTagName('guiaSP-SADT')
  
  let valorTotalGeral = 0
  let qtdContas = 0
  const guiasImportadas = []
  
  for (let i = 0; i < guias.length; i++) {
    const guia = guias[i]
    const guiaData = extrairGuiaSPADT(guia, tenantId, conciliacaoId, convenioId, unidadeId)
    
    valorTotalGeral += guiaData.valor_informado_guia
    qtdContas++
    
    guiasImportadas.push(guiaData)
    
    // Inserir guia no banco
    const { error: insertError } = await supabase
      .from('guias_tiss')
      .insert(guiaData)
    
    if (insertError) {
      console.error('Erro ao inserir guia:', insertError)
    } else {
      console.log(`✅ Guia ${guiaData.numero_guia_prestador} importada com sucesso`)
    }
  }
  
  // Determinar tipo de atendimento
  let tipoAtendimento = 'Pronto Socorro'
  
  const numeroPreNota = numeroLote || cabecalho.numeroLote || 
                        (guias[0]?.getElementsByTagName('ans:numeroGuiaPrestador')[0]?.textContent || '').substring(0, 10)
  
  console.log('📊 Dados extraídos do XML:', {
    pre_nota_numero: numeroPreNota,
    qtd_contas: qtdContas,
    valor_apresentado: valorTotalGeral.toFixed(2),
    guias_importadas: guiasImportadas.length
  })
  
  return {
    pre_nota_numero: numeroPreNota,
    pre_nota_tipo: tipoAtendimento === 'Internação' ? 'INT' : 'PS',
    qtd_contas: qtdContas.toString(),
    valor_apresentado: valorTotalGeral.toFixed(2),
    tipo_atendimento: tipoAtendimento,
    data_apresentacao: cabecalho.dataRegistroTransacao || new Date().toISOString().split('T')[0],
    ano: cabecalho.dataRegistroTransacao ? cabecalho.dataRegistroTransacao.split('-')[0] : '',
    competencia_mes: cabecalho.dataRegistroTransacao ? cabecalho.dataRegistroTransacao.split('-')[1] : '',
    competencia_ano: cabecalho.dataRegistroTransacao ? cabecalho.dataRegistroTransacao.split('-')[0] : '',
    registroANS: cabecalho.registroANS,
    codigoPrestador: cabecalho.codigoPrestador,
    cnpjPrestador: cabecalho.cnpjPrestador,
    nomePrestador: cabecalho.razaoSocialPrestador,
    guiasImportadas: guiasImportadas,
    valorTotalGeral: valorTotalGeral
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
// COMPONENTE: Modal de Importação XML COM PRÉVIA
// =============================================
const ModalImportarXML = ({ isOpen, onClose, onImport }) => {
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
      
      // Pré-visualizar o XML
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

      // Extrair dados de pré-visualização
      const cabecalho = extrairCabecalho(xmlDoc)
      
      // Buscar todas as guias SP-SADT
      const guias = xmlDoc.getElementsByTagName('ans:guiaSP-SADT') ||
                    xmlDoc.getElementsByTagName('guiaSP-SADT')
      
      const guiasList = []
      let valorTotal = 0
      
      for (let i = 0; i < guias.length; i++) {
        const guia = guias[i]
        
        // Extrair dados básicos da guia para prévia
        const cabecalhoGuia = guia.getElementsByTagName('ans:cabecalhoGuia')[0] ||
                               guia.getElementsByTagName('cabecalhoGuia')[0]
        const numeroGuiaPrestador = getElementValue(cabecalhoGuia, 'numeroGuiaPrestador')
        const numeroGuiaOperadora = getElementValue(cabecalhoGuia, 'numeroGuiaOperadora')
        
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
          numero_guia_operadora: numeroGuiaOperadora,
          senha: senha,
          numero_carteira: numeroCarteira,
          valor: valorTotalGuia
        })
      }
      
      setGuiasPreview(guiasList)
      setTotalValor(valorTotal)
      setPreview({
        registroANS: cabecalho.registroANS,
        numeroLote: cabecalho.numeroLote,
        qtdGuias: guiasList.length,
        valorTotal: valorTotal,
        dataTransacao: cabecalho.dataRegistroTransacao
      })
      setShowPreview(true)
      
    } catch (err) {
      console.error('Erro ao pré-visualizar XML:', err)
      setError(err.message || 'Erro ao processar o arquivo XML')
    } finally {
      setLoading(false)
    }
  }

  const handleConfirmImport = async () => {
    if (!file) {
      setError('Selecione um arquivo XML')
      return
    }

    setLoading(true)
    setError(null)

    try {
      const text = await file.text()
      const parser = new DOMParser()
      const xmlDoc = parser.parseFromString(text, 'text/xml')

      const parserError = xmlDoc.querySelector('parsererror')
      if (parserError) {
        throw new Error('Erro ao parsear o arquivo XML: ' + parserError.textContent)
      }

      onImport(xmlDoc)
      onClose()
      
      setFile(null)
      setError(null)
      setShowPreview(false)
      setGuiasPreview([])
      if (fileInputRef.current) fileInputRef.current.value = ''
    } catch (err) {
      console.error('Erro ao importar XML:', err)
      setError(err.message || 'Erro ao processar o arquivo XML')
    } finally {
      setLoading(false)
    }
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
                          <th className="text-left py-2 px-3 text-xs font-medium text-gray-500">Guia Operadora</th>
                          <th className="text-left py-2 px-3 text-xs font-medium text-gray-500">Senha</th>
                          <th className="text-left py-2 px-3 text-xs font-medium text-gray-500">Carteira</th>
                          <th className="text-right py-2 px-3 text-xs font-medium text-gray-500">Valor</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {guiasPreview.map((guia, idx) => (
                          <tr key={idx} className="hover:bg-gray-50">
                            <td className="py-2 px-3 text-xs font-mono">{guia.numero_guia_prestador || '-'}</td>
                            <td className="py-2 px-3 text-xs">{guia.numero_guia_operadora || '-'}</td>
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
                    onClick={handleConfirmImport}
                    disabled={loading}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center gap-2"
                  >
                    {loading ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Importando...
                      </>
                    ) : (
                      <>
                        <CheckCircle className="w-4 h-4" />
                        Confirmar Importação
                      </>
                    )}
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
  const [unidadesCompleta, setUnidadesCompleta] = useState([])
  const [alert, setAlert] = useState(null)
  const [errors, setErrors] = useState({})
  const [showModalXML, setShowModalXML] = useState(false)
  const [buscandoConvenio, setBuscandoConvenio] = useState(false)
  
  // Form Data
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
      carregarUnidades()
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

  const carregarUnidades = async () => {
    try {
      const { data, error } = await supabase
        .from('unidades')
        .select('*')
        .eq('tenant_id', tenantAtual.id)
        .eq('status', 'ativo')
        .order('nome')
      
      if (error) throw error
      setUnidadesCompleta(data || [])
    } catch (error) {
      console.error('Erro ao carregar unidades:', error)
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
   * Busca convênio pelo CNPJ (normalizando formato)
   */
  const buscarConvenioPorCNPJ = async (cnpj) => {
    if (!cnpj || !tenantAtual?.id) return null
    
    const cnpjLimpoXML = normalizarCNPJ(cnpj)
    
    try {
      const { data: conveniosList, error } = await supabase
        .from('convenios')
        .select('id, nome, codigo_ans, registro_ans, cnpj')
        .eq('tenant_id', tenantAtual.id)
        .eq('status', 'ativo')
      
      if (error) throw error
      
      const convenio = conveniosList?.find(conv => {
        if (!conv.cnpj) return false
        const cnpjBancoLimpo = normalizarCNPJ(conv.cnpj)
        return cnpjBancoLimpo === cnpjLimpoXML
      })
      
      if (convenio) {
        console.log(`✅ Convênio encontrado por CNPJ: ${convenio.nome}`)
        return convenio
      }
      
      return null
    } catch (error) {
      console.error('Erro ao buscar convênio por CNPJ:', error)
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

  /**
   * Busca unidade pelo código do prestador ou CNPJ (NORMALIZANDO)
   */
  const buscarUnidadePorIdentificador = async (codigoPrestador, cnpjPrestador) => {
    if (!tenantAtual?.id) return null
    
    let unidadeEncontrada = null
    
    // 1. Tentar buscar pelo código do prestador (pode ser CNPJ ou código)
    if (codigoPrestador) {
      try {
        const codigoLimpo = normalizarCNPJ(codigoPrestador)
        
        const { data, error } = await supabase
          .from('unidades')
          .select('id, nome, cnpj, cidade, uf, status')
          .eq('tenant_id', tenantAtual.id)
          .eq('status', 'ativo')
        
        if (!error && data) {
          unidadeEncontrada = data.find(u => {
            if (!u.cnpj) return false
            const cnpjUnidadeLimpo = normalizarCNPJ(u.cnpj)
            return cnpjUnidadeLimpo === codigoLimpo
          })
          
          if (unidadeEncontrada) {
            console.log(`✅ Unidade encontrada pelo código prestador: ${unidadeEncontrada.nome}`)
            return unidadeEncontrada
          }
        }
      } catch (error) {
        console.error('Erro ao buscar por código prestador:', error)
      }
    }
    
    // 2. Tentar buscar pelo CNPJ
    if (cnpjPrestador && !unidadeEncontrada) {
      const cnpjLimpo = normalizarCNPJ(cnpjPrestador)
      
      try {
        const { data, error } = await supabase
          .from('unidades')
          .select('id, nome, cnpj, cidade, uf, status')
          .eq('tenant_id', tenantAtual.id)
          .eq('status', 'ativo')
        
        if (!error && data) {
          unidadeEncontrada = data.find(u => {
            if (!u.cnpj) return false
            const cnpjUnidadeLimpo = normalizarCNPJ(u.cnpj)
            return cnpjUnidadeLimpo === cnpjLimpo
          })
          
          if (unidadeEncontrada) {
            console.log(`✅ Unidade encontrada por CNPJ: ${unidadeEncontrada.nome}`)
            return unidadeEncontrada
          }
        }
      } catch (error) {
        console.error('Erro ao buscar unidade por CNPJ:', error)
      }
    }
    
    console.log(`⚠️ Nenhuma unidade encontrada para código: ${codigoPrestador} ou CNPJ: ${cnpjPrestador}`)
    return null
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
   * Processa os dados importados do XML e importa as guias
   */
  const handleImportXML = async (xmlDoc) => {
    let alertMessage = ''
    let alertType = 'success'
    let convenioId = ''
    let unidadeId = ''
    
    try {
      // Extrair dados do cabeçalho
      const cabecalho = extrairCabecalho(xmlDoc)
      
      console.log('📋 Dados do cabeçalho:', cabecalho)
      
      // 1. Buscar convênio pelo registroANS ou CNPJ
      if (cabecalho.registroANS || cabecalho.cnpjPrestador) {
        setBuscandoConvenio(true)
        
        let convenio = null
        
        if (cabecalho.registroANS) {
          convenio = await buscarConvenioPorRegistroANS(cabecalho.registroANS)
        }
        
        if (!convenio && cabecalho.cnpjPrestador) {
          convenio = await buscarConvenioPorCNPJ(cabecalho.cnpjPrestador)
        }
        
        if (!convenio) {
          if (cabecalho.registroANS) {
            convenio = await criarConvenioDoXML(cabecalho.registroANS, cabecalho.razaoSocialPrestador)
            if (convenio) {
              alertMessage = `Convênio criado automaticamente: ${convenio.nome}`
            } else {
              alertMessage = `Não foi possível criar o convênio. Por favor, cadastre manualmente.`
              alertType = 'warning'
            }
          } else {
            alertMessage = 'Código ANS não encontrado no XML. Por favor, selecione convênio manualmente.'
            alertType = 'warning'
          }
        } else {
          alertMessage = `Convênio encontrado: ${convenio.nome}`
        }
        
        if (convenio) {
          convenioId = convenio.id
          
          // 2. Buscar unidade
          const unidadeEncontrada = await buscarUnidadePorIdentificador(
            cabecalho.codigoPrestador,
            cabecalho.cnpjPrestador
          )
          
          if (unidadeEncontrada) {
            unidadeId = unidadeEncontrada.id
            alertMessage += ` | Unidade identificada: ${unidadeEncontrada.nome}`
          } else {
            alertMessage += ` | Unidade não identificada. Selecione manualmente.`
            alertType = 'warning'
          }
        }
      } else {
        alertMessage = 'Código ANS e CNPJ não encontrados no XML. Por favor, selecione convênio e unidade manualmente.'
        alertType = 'warning'
      }
      
      // 3. Criar a conciliação primeiro
      const preNotaCompleta = `${formData.pre_nota_tipo}/${formData.pre_nota_numero || cabecalho.numeroLote || '000000'}`
      
      const { data: conciliacao, error: concError } = await supabase
        .from('conciliacoes')
        .insert({
          tenant_id: tenantAtual.id,
          unidade_id: unidadeId || formData.unidade_id,
          convenio_id: convenioId || formData.convenio_id,
          numero_lote: preNotaCompleta,
          data_processamento: cabecalho.dataRegistroTransacao || new Date().toISOString().split('T')[0],
          valor_cobrado: 0,
          valor_pago: 0,
          valor_glosa: 0,
          status: 'pendente',
          created_by: profile?.id
        })
        .select()
        .single()
      
      if (concError) throw concError
      
      // 4. Extrair e importar as guias
      const dadosExtraidos = await extrairDadosDoXML(xmlDoc, tenantAtual.id, conciliacao.id, convenioId, unidadeId)
      
      // 5. Atualizar a conciliação com os valores totais
      await supabase
        .from('conciliacoes')
        .update({
          valor_cobrado: dadosExtraidos.valorTotalGeral,
          qtd_contas: parseInt(dadosExtraidos.qtd_contas),
          observacoes: `Importado de XML TISS - ${dadosExtraidos.qtd_contas} guia(s) processada(s) - Valor total: R$ ${dadosExtraidos.valorTotalGeral.toFixed(2)}`
        })
        .eq('id', conciliacao.id)
      
      setBuscandoConvenio(false)
      
      // Processar data de competência
      let competenciaMes = ''
      let competenciaAno = ''
      if (cabecalho.dataRegistroTransacao) {
        const dataParts = cabecalho.dataRegistroTransacao.split('-')
        if (dataParts.length === 3) {
          competenciaMes = dataParts[1]
          competenciaAno = dataParts[0]
        }
      }
      
      // Atualizar formulário
      setFormData(prev => ({
        ...prev,
        pre_nota_numero: dadosExtraidos.pre_nota_numero || prev.pre_nota_numero,
        qtd_contas: dadosExtraidos.qtd_contas,
        valor_apresentado: dadosExtraidos.valorTotalGeral.toString(),
        tipo_atendimento: dadosExtraidos.tipo_atendimento,
        data_apresentacao: dadosExtraidos.data_apresentacao,
        ano: competenciaAno || prev.ano,
        competencia_mes: competenciaMes || '',
        competencia_ano: competenciaAno || '',
        convenio_id: convenioId || prev.convenio_id,
        unidade_id: unidadeId || prev.unidade_id
      }))

      if (dadosExtraidos.valorTotalGeral > 0) {
        setValorFormatado(dadosExtraidos.valorTotalGeral.toLocaleString('pt-BR', {
          style: 'currency',
          currency: 'BRL'
        }))
      }

      setAlert({
        type: alertType,
        message: alertMessage || `XML importado com sucesso! ${dadosExtraidos.qtd_contas} guia(s) processada(s) no valor total de ${dadosExtraidos.valorTotalGeral.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`
      })

      // Redirecionar para a conciliação criada
      setTimeout(() => {
        navigate(`/conciliacao/detalhes/${conciliacao.id}`)
      }, 2000)

    } catch (error) {
      console.error('Erro ao processar dados do XML:', error)
      setAlert({
        type: 'error',
        message: `Erro ao processar os dados do XML: ${error.message}`
      })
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
      
      const conciliacaoData = {
        tenant_id: tenantAtual.id,
        unidade_id: formData.unidade_id,
        convenio_id: formData.convenio_id,
        numero_lote: preNotaCompleta,
        data_competencia: formData.competencia_mes && formData.competencia_ano 
          ? `${formData.competencia_ano}-${formData.competencia_mes.padStart(2, '0')}-01`
          : null,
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
      
      const { data, error } = await supabase
        .from('conciliacoes')
        .insert(conciliacaoData)
        .select()
      
      if (error) throw error
      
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
    { value: '01', label: 'Janeiro' },
    { value: '02', label: 'Fevereiro' },
    { value: '03', label: 'Março' },
    { value: '04', label: 'Abril' },
    { value: '05', label: 'Maio' },
    { value: '06', label: 'Junho' },
    { value: '07', label: 'Julho' },
    { value: '08', label: 'Agosto' },
    { value: '09', label: 'Setembro' },
    { value: '10', label: 'Outubro' },
    { value: '11', label: 'Novembro' },
    { value: '12', label: 'Dezembro' }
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

        {/* Info Box - Importação XML */}
        <InfoBox title="Importação Inteligente de XML TISS">
          <div className="flex items-start gap-2">
            <Database className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <div>
              <p>✓ O sistema busca automaticamente o convênio pelo <strong>registroANS</strong> ou <strong>CNPJ</strong> no banco de dados</p>
              <p>✓ Normaliza CNPJ automaticamente (remove pontos, barras e traços)</p>
              <p>✓ Se o convênio não existir, ele é <strong>criado automaticamente</strong></p>
              <p>✓ Identifica a unidade pelo <strong>códigoPrestadorNaOperadora</strong> (que pode ser o CNPJ) ou <strong>CNPJ</strong></p>
              <p>✓ <strong>Importa todas as guias</strong> do XML para a tabela guias_tiss</p>
              <p>✓ O valor total é calculado pela soma do valorTotalGeral de todas as guias</p>
              <p className="text-xs mt-2 text-green-700">👉 Utilize o botão <strong>Importar XML</strong> para criar a conciliação e importar todas as guias automaticamente</p>
            </div>
          </div>
        </InfoBox>

        {/* Buscando Convênio - Loading Indicator */}
        {buscandoConvenio && (
          <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg flex items-center gap-3">
            <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
            <span className="text-sm text-blue-800">Processando XML e importando guias...</span>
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
            {/* Pré-Nota */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Pré-Nota *
                </label>
                <div className="flex gap-2">
                  <select
                    value={formData.pre_nota_tipo}
                    onChange={(e) => handleInputChange('pre_nota_tipo', e.target.value)}
                    className="w-24 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="PS">PS</option>
                    <option value="INT">INT</option>
                    <option value="AMB">AMB</option>
                    <option value="EXA">EXA</option>
                  </select>
                  <div className="flex-1">
                    <input
                      type="text"
                      value={formData.pre_nota_numero}
                      onChange={(e) => handleInputChange('pre_nota_numero', e.target.value)}
                      placeholder="Ex: 12356"
                      className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                        errors.pre_nota_numero ? 'border-red-300' : 'border-gray-300'
                      }`}
                    />
                  </div>
                </div>
                <p className="text-xs text-gray-500 mt-1">Ex: PS/12356</p>
                {errors.pre_nota_numero && (
                  <p className="text-xs text-red-600 mt-1">{errors.pre_nota_numero}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Convênio *
                </label>
                <div className="relative">
                  <CreditCard className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <select
                    value={formData.convenio_id}
                    onChange={(e) => handleInputChange('convenio_id', e.target.value)}
                    className={`w-full pl-9 pr-3 py-2 border rounded-lg appearance-none focus:ring-2 focus:ring-blue-500 ${
                      errors.convenio_id ? 'border-red-300' : 'border-gray-300'
                    }`}
                  >
                    <option value="">Selecione um convênio</option>
                    {convenios.map((c) => (
                      <option key={c.id} value={c.id}>{c.nome} {c.registro_ans ? `(ANS: ${c.registro_ans})` : ''}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
                {errors.convenio_id && (
                  <p className="text-xs text-red-600 mt-1">{errors.convenio_id}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Unidade *
                </label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <select
                    value={formData.unidade_id}
                    onChange={(e) => handleInputChange('unidade_id', e.target.value)}
                    className={`w-full pl-9 pr-3 py-2 border rounded-lg appearance-none focus:ring-2 focus:ring-blue-500 ${
                      errors.unidade_id ? 'border-red-300' : 'border-gray-300'
                    }`}
                  >
                    <option value="">Selecione a unidade</option>
                    {unidades.map((u) => (
                      <option key={u.id} value={u.id}>{u.nome}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
                {errors.unidade_id && (
                  <p className="text-xs text-red-600 mt-1">{errors.unidade_id}</p>
                )}
              </div>
            </div>

            {/* Tipo Atendimento */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tipo Atendimento *
                <Tooltip content="Selecionado automaticamente conforme o tipo da pré-nota">
                  <HelpCircle className="inline w-4 h-4 ml-1 text-gray-400" />
                </Tooltip>
              </label>
              <input
                type="text"
                value={formData.tipo_atendimento}
                readOnly
                className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 text-gray-700"
              />
            </div>

            {/* Nota Fiscal e Protocolo */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nota Fiscal
                </label>
                <input
                  type="text"
                  value={formData.nota_fiscal}
                  onChange={(e) => handleInputChange('nota_fiscal', e.target.value)}
                  placeholder="Número da nota"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Protocolo
                </label>
                <input
                  type="text"
                  value={formData.protocolo}
                  onChange={(e) => handleInputChange('protocolo', e.target.value)}
                  placeholder="Número do protocolo"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Competência */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Competência
                <span className="text-gray-400 text-xs ml-2">Mês/Ano da competência (opcional)</span>
              </label>
              <div className="flex gap-2">
                <select
                  value={formData.competencia_mes}
                  onChange={(e) => handleInputChange('competencia_mes', e.target.value)}
                  className="w-40 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Mês</option>
                  {meses.map((m) => (
                    <option key={m.value} value={m.value}>{m.label}</option>
                  ))}
                </select>
                <span className="text-gray-400 py-2">de</span>
                <select
                  value={formData.competencia_ano}
                  onChange={(e) => handleInputChange('competencia_ano', e.target.value)}
                  className="w-32 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Ano</option>
                  {anos.map((ano) => (
                    <option key={ano} value={ano}>{ano}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Ano */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Ano
                <span className="text-gray-400 text-xs ml-2">Ano da conciliação (opcional)</span>
              </label>
              <select
                value={formData.ano}
                onChange={(e) => handleInputChange('ano', e.target.value)}
                className="w-32 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Selecione o ano</option>
                {anos.map((ano) => (
                  <option key={ano} value={ano}>{ano}</option>
                ))}
              </select>
            </div>

            {/* Qtd Contas e Valor */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Qtd Contas *
                </label>
                <div className="relative">
                  <Hash className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="number"
                    min="1"
                    value={formData.qtd_contas}
                    onChange={(e) => handleInputChange('qtd_contas', e.target.value)}
                    placeholder="Ex: 10"
                    className={`w-full pl-9 pr-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                      errors.qtd_contas ? 'border-red-300' : 'border-gray-300'
                    }`}
                  />
                </div>
                {errors.qtd_contas && (
                  <p className="text-xs text-red-600 mt-1">{errors.qtd_contas}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Valor Apresentado *
                </label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    value={formData.valor_apresentado}
                    onChange={(e) => handleValorChange(e.target.value)}
                    placeholder="Ex: Digite 1250.00"
                    className={`w-full pl-9 pr-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                      errors.valor_apresentado ? 'border-red-300' : 'border-gray-300'
                    }`}
                  />
                </div>
                {valorFormatado && (
                  <p className="text-xs text-gray-600 mt-1">
                    → Mostrará <strong>{valorFormatado}</strong>
                  </p>
                )}
                {errors.valor_apresentado && (
                  <p className="text-xs text-red-600 mt-1">{errors.valor_apresentado}</p>
                )}
              </div>
            </div>

            {/* Datas */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Data Apresentação *
                </label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="date"
                    value={formData.data_apresentacao}
                    onChange={(e) => handleInputChange('data_apresentacao', e.target.value)}
                    className={`w-full pl-9 pr-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                      errors.data_apresentacao ? 'border-red-300' : 'border-gray-300'
                    }`}
                  />
                </div>
                {errors.data_apresentacao && (
                  <p className="text-xs text-red-600 mt-1">{errors.data_apresentacao}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Prev. Pagamento
                  <span className="text-gray-400 text-xs ml-2">Informe a data de previsão de pagamento (opcional)</span>
                </label>
                <div className="relative">
                  <Clock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="date"
                    value={formData.data_previsao_pagamento}
                    onChange={(e) => handleInputChange('data_previsao_pagamento', e.target.value)}
                    className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* Observações */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Observações
              </label>
              <textarea
                rows={3}
                value={formData.observacoes}
                onChange={(e) => handleInputChange('observacoes', e.target.value)}
                placeholder="Observações adicionais..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 resize-none"
              />
            </div>
          </div>

          {/* Footer do Formulário */}
          <div className="p-6 border-t bg-gray-50 flex items-center justify-between rounded-b-lg">
            <Link
              to="/conciliacao"
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-white"
            >
              Cancelar
            </Link>
            
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowModalXML(true)}
                className="px-4 py-2 border border-blue-300 text-blue-700 rounded-lg hover:bg-blue-50 flex items-center gap-2"
              >
                <Upload className="w-4 h-4" />
                Importar XML
              </button>
              
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                {loading ? 'Salvando...' : 'Salvar Conciliação'}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Modal de Importação XML */}
      <ModalImportarXML
        isOpen={showModalXML}
        onClose={() => setShowModalXML(false)}
        onImport={handleImportXML}
      />
    </div>
  )
}
