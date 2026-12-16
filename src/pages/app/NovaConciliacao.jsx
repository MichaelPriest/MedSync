import { useState, useEffect, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { atendimentoFromPreNotaType, buildConciliationLot, canonicalConciliationLot, inferPreNotaTypeFromXml, parseConciliationReference } from '../../utils/conciliacaoIdentity'
import { filtrarUnidadesVinculadas, unidadeEstaVinculada } from '../../utils/unidadesPorConvenio'
import { calcularPrevisaoPagamentoConvenio, resolverRegrasConvenioUnidade, snapshotRegrasConvenio } from '../../lib/operacao/prazosConvenio'
import { calcularFaturamentoMinimoSolus } from '../../lib/conciliacao/pdfSolus'
import ConciliacaoWebserviceAssist from '../../components/tiss/ConciliacaoWebserviceAssist'
import ModalImportarPdfSolus from '../../components/conciliacao/ModalImportarPdfSolus'
import { uploadAnexoPrivado } from '../../services/anexosService'
import { Save, X, Hash, Clock, AlertCircle, CheckCircle, Info, ChevronDown, HelpCircle, ExternalLink, Database, RefreshCw, Printer, FileSearch, Sparkles, Shield, Zap } from 'lucide-react'
import { DocumentoClinicoIcon as FileText, UnidadeClinicaIcon as Building2, AgendaClinicaIcon as Calendar, FinanceiroClinicoIcon as DollarSign, ImportarDemonstrativoIcon as Upload, ConciliacaoIcon } from '../../components/layout/MedSyncCoreIcons'
import { ConvenioCardIcon as CreditCard, TabelaTissIcon as FileSpreadsheet } from '../../components/layout/MedSyncTissIcons'

// =============================================
// FUNÇÃO AUXILIAR PARA NORMALIZAR CNPJ
// =============================================
const normalizarCNPJ = (cnpj) => {
  if (!cnpj) return ''
  return cnpj.replace(/[^0-9]/g, '')
}


const buscarRegraConvenioUnidade = async ({ tenantId, convenioId, unidadeId }) => {
  if (!tenantId || !convenioId || !unidadeId) return null

  const { data, error } = await supabase
    .from('convenios_unidades')
    .select('unidade_id, faturamento_minimo_mensal, procedimentos_fora_faturamento_minimo')
    .eq('tenant_id', tenantId)
    .eq('convenio_id', convenioId)
    .eq('unidade_id', unidadeId)
    .maybeSingle()

  if (error) throw error
  return data || null
}

// =============================================
// FUNÇÕES DE VALIDAÇÃO
// =============================================
const _validarCNPJ = (cnpj) => {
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

const _formatarCNPJ = (value) => {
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
// COMPONENTES DE UI MODERNIZADOS
// =============================================

const Tooltip = ({ children, content }) => {
  const [show, setShow] = useState(false)
  return (
    <div className="relative inline-block">
      <span onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)} className="cursor-help">
        {children}
      </span>
      {show && (
        <div className="absolute z-50 px-3 py-2 text-xs text-white bg-gray-900 rounded-lg shadow-lg -top-2 left-full ml-2 backdrop-blur-sm">
          {content}
          <div className="absolute w-2 h-2 bg-gray-900 transform rotate-45 -left-1 top-3"></div>
        </div>
      )}
    </div>
  )
}

const Alert = ({ type, message, onClose }) => {
  const config = {
    success: {
      bg: 'bg-emerald-50',
      border: 'border-emerald-200',
      text: 'text-emerald-800',
      icon: <CheckCircle className="w-5 h-5 text-emerald-600" />
    },
    error: {
      bg: 'bg-rose-50',
      border: 'border-rose-200',
      text: 'text-rose-800',
      icon: <AlertCircle className="w-5 h-5 text-rose-600" />
    },
    warning: {
      bg: 'bg-amber-50',
      border: 'border-amber-200',
      text: 'text-amber-800',
      icon: <AlertCircle className="w-5 h-5 text-amber-600" />
    },
    info: {
      bg: 'bg-sky-50',
      border: 'border-sky-200',
      text: 'text-sky-800',
      icon: <Info className="w-5 h-5 text-sky-600" />
    }
  }
  
  const style = config[type] || config.info
  
  return (
    <div className={`${style.bg} ${style.border} border rounded-xl p-4 mb-4 flex items-start gap-3 shadow-sm animate-fadeIn`}>
      {style.icon}
      <div className={`flex-1 text-sm ${style.text}`}>{message}</div>
      {onClose && (
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  )
}

const InfoBox = ({ title, children }) => (
  <div className="bg-gradient-to-r from-sky-50 to-indigo-50 border border-sky-200 rounded-xl p-5 mb-6 shadow-sm">
    <h3 className="font-semibold text-sky-900 mb-3 flex items-center gap-2">
      <Sparkles className="w-5 h-5" />
      {title}
    </h3>
    <div className="text-sm text-sky-800 space-y-1.5">{children}</div>
  </div>
)

const ResumoImportacao = ({ qtdGuias, valorTotal, convenioNome, unidadeNome }) => {
  if (!qtdGuias && !valorTotal) return null
  
  return (
    <div className="mb-4 p-5 bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-xl shadow-sm animate-fadeIn">
      <h4 className="font-semibold text-emerald-800 mb-3 flex items-center gap-2">
        <CheckCircle className="w-5 h-5" />
        XML Processado com Sucesso
      </h4>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
        <div className="bg-white/60 rounded-lg p-3 backdrop-blur-sm">
          <span className="text-emerald-600 block text-xs mb-1">📄 Guias</span>
          <strong className="text-xl text-emerald-900">{qtdGuias || 0}</strong>
        </div>
        <div className="bg-white/60 rounded-lg p-3 backdrop-blur-sm">
          <span className="text-emerald-600 block text-xs mb-1">💰 Valor Total</span>
          <strong className="text-xl text-emerald-700">R$ {(valorTotal || 0).toLocaleString('pt-BR')}</strong>
        </div>
        <div className="bg-white/60 rounded-lg p-3 backdrop-blur-sm">
          <span className="text-emerald-600 block text-xs mb-1">🏥 Convênio</span>
          <strong className="text-emerald-900">{convenioNome || 'Selecionar'}</strong>
        </div>
        <div className="bg-white/60 rounded-lg p-3 backdrop-blur-sm">
          <span className="text-emerald-600 block text-xs mb-1">📍 Unidade</span>
          <strong className="text-emerald-900">{unidadeNome || 'Selecionar'}</strong>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: Modal de Importação XML (MODERNIZADO)
// =============================================
const ModalImportarXML = ({ isOpen, onClose, onPreview, onPreviewBatch }) => {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [mode, setMode] = useState('select')
  const [preview, setPreview] = useState(null)
  const [previews, setPreviews] = useState([])
  const [guiasPreview, setGuiasPreview] = useState([])
  const fileInputRef = useRef(null)

  if (!isOpen) return null

  const reset = () => {
    setLoading(false)
    setError(null)
    setMode('select')
    setPreview(null)
    setPreviews([])
    setGuiasPreview([])
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const close = () => {
    reset()
    onClose()
  }

  const getByLocalName = (root, localName) => {
    if (!root?.getElementsByTagName) return []
    return Array.from(root.getElementsByTagName('*')).filter((element) => element.localName === localName)
  }

  const previewXML = async (file) => {
    const xmlText = await file.text()
    const parser = new DOMParser()
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml')
    const parserError = xmlDoc.querySelector('parsererror')
    if (parserError) {
      throw new Error('XML inválido: ' + (parserError.textContent || 'falha ao interpretar o documento'))
    }

    const cabecalho = extrairCabecalho(xmlDoc)
    const guiasResumoInternacao = getByLocalName(xmlDoc, 'guiaResumoInternacao')
    const guiasSPADT = getByLocalName(xmlDoc, 'guiaSP-SADT')
    const guiasList = []
    let valorTotal = 0

    for (const guia of [...guiasResumoInternacao, ...guiasSPADT]) {
      const cabecalhoGuia = getByLocalName(guia, 'cabecalhoGuia')[0]
      const dadosAutorizacao = getByLocalName(guia, 'dadosAutorizacao')[0]
      const dadosBeneficiario = getByLocalName(guia, 'dadosBeneficiario')[0]
      const valor = Number(extrairValorTotalGuia(guia) || 0)
      valorTotal += valor
      guiasList.push({
        numero_guia_prestador: getElementValue(cabecalhoGuia, 'numeroGuiaPrestador'),
        numero_guia_operadora: getElementValue(dadosAutorizacao, 'numeroGuiaOperadora'),
        senha: getElementValue(dadosAutorizacao, 'senha'),
        numero_carteira: getElementValue(dadosBeneficiario, 'numeroCarteira'),
        valor,
        tipo: guia.localName === 'guiaResumoInternacao' ? 'Internação' : 'Ambulatorial'
      })
    }

    if (!guiasList.length) {
      throw new Error('Nenhuma guia guiaResumoInternacao ou guiaSP-SADT compatível foi encontrada.')
    }

    return {
      fileName: file.name,
      fileSize: file.size,
      registroANS: cabecalho.registroANS || '',
      numeroLote: cabecalho.numeroLote || '',
      qtdGuias: guiasList.length,
      valorTotal,
      dataTransacao: cabecalho.dataRegistroTransacao || '',
      codigoPrestador: cabecalho.codigoPrestador || '',
      cnpjPrestador: cabecalho.cnpjPrestador || '',
      razaoSocialPrestador: cabecalho.razaoSocialPrestador || '',
      xmlDoc,
      guiaTipos: guiasList.map((guia) => guia.tipo),
      guias: guiasList
    }
  }

  const handleFileChange = async (event) => {
    const selectedFiles = Array.from(event.target.files || [])
    if (!selectedFiles.length) return

    setLoading(true)
    setError(null)
    setPreview(null)
    setPreviews([])
    setGuiasPreview([])

    try {
      const parsedFiles = await Promise.all(selectedFiles.map(async (file) => {
        if (!file.name.toLowerCase().endsWith('.xml')) {
          return { fileName: file.name, fileSize: file.size, error: 'O arquivo não possui extensão XML.' }
        }
        try {
          return await previewXML(file)
        } catch (parseError) {
          return { fileName: file.name, fileSize: file.size, error: parseError.message || 'Falha ao processar o XML.' }
        }
      }))

      if (selectedFiles.length === 1) {
        const result = parsedFiles[0]
        if (result.error) {
          setError(result.error)
          setMode('select')
        } else {
          setPreview(result)
          setGuiasPreview(result.guias || [])
          setMode('single')
        }
      } else {
        setPreviews(parsedFiles)
        setMode('batch')
      }
    } catch (parseError) {
      setError(parseError.message || 'Erro ao processar os arquivos XML.')
      setMode('select')
    } finally {
      setLoading(false)
    }
  }

  const handleConfirmSingle = () => {
    if (!preview || !onPreview) return
    onPreview(preview)
    reset()
    onClose()
  }

  const handleConfirmBatch = () => {
    const validFiles = previews.filter((item) => !item.error && item.xmlDoc)
    if (!validFiles.length || !onPreviewBatch) return
    onPreviewBatch(previews)
    reset()
    onClose()
  }

  const totalGuias = previews.reduce((sum, item) => sum + (item.error ? 0 : Number(item.qtdGuias || 0)), 0)
  const totalValor = previews.reduce((sum, item) => sum + (item.error ? 0 : Number(item.valorTotal || 0)), 0)
  const validCount = previews.filter((item) => !item.error && item.xmlDoc).length
  const errorCount = previews.length - validCount
  const formatCurrency = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={close} />
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="relative w-full max-w-6xl rounded-2xl bg-white p-6 text-left shadow-2xl">
          <div className="flex items-center justify-between gap-4">
            <h3 className="text-xl font-bold text-gray-900 flex items-center gap-3">
              <span className="p-2 bg-gradient-to-r from-sky-500 to-indigo-500 rounded-xl shadow-lg">
                <Upload className="w-5 h-5 text-white" />
              </span>
              Importar XML TISS
            </h3>
            <button type="button" onClick={close} className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700" aria-label="Fechar importação">
              <X className="w-5 h-5" />
            </button>
          </div>

          {mode === 'select' && (
            <div className="mt-6">
              <p className="text-sm text-gray-600 mb-4">
                Selecione um XML para manter o cadastro individual ou vários arquivos para criar uma conciliação independente para cada lote.
              </p>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Arquivos XML TISS</label>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xml,text/xml,application/xml"
                multiple
                onChange={handleFileChange}
                className="w-full rounded-xl border-2 border-dashed border-gray-300 px-4 py-4 focus:border-sky-500 focus:ring-2 focus:ring-sky-200"
              />
              {loading && (
                <div className="mt-4 flex items-center gap-3 rounded-xl bg-sky-50 p-4 text-sm text-sky-700">
                  <div className="h-5 w-5 animate-spin rounded-full border-2 border-sky-600 border-t-transparent" />
                  Lendo e validando os arquivos selecionados...
                </div>
              )}
              {error && <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}
              <div className="mt-6 flex justify-end">
                <button type="button" onClick={close} className="rounded-xl border border-gray-300 px-5 py-2.5 font-medium text-gray-700 hover:bg-gray-50">Cancelar</button>
              </div>
            </div>
          )}

          {mode === 'single' && preview && (
            <div className="mt-6">
              <div className="rounded-xl bg-gradient-to-r from-sky-50 to-indigo-50 p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-semibold text-sky-900">Prévia do XML</h4>
                  <span className="text-xs text-gray-500">{preview.fileName}</span>
                </div>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <div className="rounded-lg bg-white/70 p-3"><span className="block text-xs text-gray-500">Registro ANS</span><strong>{preview.registroANS || 'N/A'}</strong></div>
                  <div className="rounded-lg bg-white/70 p-3"><span className="block text-xs text-gray-500">Lote</span><strong>{preview.numeroLote || 'N/A'}</strong></div>
                  <div className="rounded-lg bg-white/70 p-3"><span className="block text-xs text-gray-500">Guias</span><strong className="text-xl text-sky-700">{preview.qtdGuias}</strong></div>
                  <div className="rounded-lg bg-white/70 p-3"><span className="block text-xs text-gray-500">Valor total informado</span><strong className="text-emerald-700">{formatCurrency(preview.valorTotal)}</strong></div>
                </div>
              </div>
              <div className="mt-5 max-h-80 overflow-auto rounded-xl border border-gray-200">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-gray-50">
                    <tr>
                      <th className="px-3 py-3 text-left">Guia prestador</th>
                      <th className="px-3 py-3 text-left">Tipo</th>
                      <th className="px-3 py-3 text-left">Senha</th>
                      <th className="px-3 py-3 text-left">Carteira</th>
                      <th className="px-3 py-3 text-right">Valor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {guiasPreview.map((guia, index) => (
                      <tr key={index}>
                        <td className="px-3 py-2 font-mono text-xs">{guia.numero_guia_prestador || guia.numero_guia_operadora || '-'}</td>
                        <td className="px-3 py-2">{guia.tipo}</td>
                        <td className="px-3 py-2">{guia.senha || '-'}</td>
                        <td className="px-3 py-2">{guia.numero_carteira || '-'}</td>
                        <td className="px-3 py-2 text-right">{formatCurrency(guia.valor)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button type="button" onClick={reset} className="rounded-xl border border-gray-300 px-5 py-2.5 font-medium text-gray-700 hover:bg-gray-50">Voltar</button>
                <button type="button" onClick={handleConfirmSingle} className="rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 font-semibold text-white shadow-md hover:from-emerald-600 hover:to-teal-600">Aplicar dados</button>
              </div>
            </div>
          )}

          {mode === 'batch' && (
            <div className="mt-6">
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <div className="rounded-xl bg-sky-50 p-4"><span className="block text-xs text-sky-700">Arquivos selecionados</span><strong className="text-2xl">{previews.length}</strong></div>
                <div className="rounded-xl bg-emerald-50 p-4"><span className="block text-xs text-emerald-700">Arquivos válidos</span><strong className="text-2xl">{validCount}</strong></div>
                <div className="rounded-xl bg-rose-50 p-4"><span className="block text-xs text-rose-700">Com erro</span><strong className="text-2xl">{errorCount}</strong></div>
                <div className="rounded-xl bg-indigo-50 p-4"><span className="block text-xs text-indigo-700">Guias / valor total</span><strong className="text-lg">{totalGuias} · {formatCurrency(totalValor)}</strong></div>
              </div>

              <div className="mt-5 max-h-[55vh] space-y-3 overflow-auto pr-1">
                {previews.map((item, index) => (
                  <div key={item.fileName + index} className={`rounded-xl border p-4 ${item.error ? 'border-rose-200 bg-rose-50' : 'border-gray-200 bg-white'}`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-gray-900">{item.fileName}</p>
                        {item.error ? (
                          <p className="mt-1 text-sm text-rose-700">{item.error}</p>
                        ) : (
                          <p className="mt-1 text-xs text-gray-500">Lote {item.numeroLote || 'não identificado'} · ANS {item.registroANS || 'não identificado'} · {item.qtdGuias} guia(s)</p>
                        )}
                      </div>
                      {item.error ? (
                        <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700">Falha de leitura</span>
                      ) : (
                        <span className="text-sm font-semibold text-emerald-700">{formatCurrency(item.valorTotal)}</span>
                      )}
                    </div>
                    {!item.error && (
                      <details className="mt-3">
                        <summary className="cursor-pointer text-xs font-medium text-sky-700">Conferir identificação e guias deste XML</summary>
                        <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-gray-600 md:grid-cols-4">
                          <span>Data: {item.dataTransacao || 'não informada'}</span>
                          <span>Prestador: {item.codigoPrestador || item.cnpjPrestador || 'não identificado'}</span>
                          <span>Guias internação: {item.guias.filter((guia) => guia.tipo === 'Internação').length}</span>
                          <span>Guias SP/SADT: {item.guias.filter((guia) => guia.tipo === 'Ambulatorial').length}</span>
                        </div>
                        <div className="mt-2 max-h-40 overflow-auto rounded-lg border border-gray-100">
                          <table className="w-full text-xs">
                            <thead className="bg-gray-50"><tr><th className="px-2 py-2 text-left">Guia</th><th className="px-2 py-2 text-left">Tipo</th><th className="px-2 py-2 text-right">Valor</th></tr></thead>
                            <tbody>{item.guias.map((guia, guideIndex) => <tr key={guideIndex} className="border-t border-gray-100"><td className="px-2 py-1.5 font-mono">{guia.numero_guia_prestador || guia.numero_guia_operadora || '-'}</td><td className="px-2 py-1.5">{guia.tipo}</td><td className="px-2 py-1.5 text-right">{formatCurrency(guia.valor)}</td></tr>)}</tbody>
                          </table>
                        </div>
                      </details>
                    )}
                  </div>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap justify-end gap-3">
                <button type="button" onClick={reset} className="rounded-xl border border-gray-300 px-5 py-2.5 font-medium text-gray-700 hover:bg-gray-50">Selecionar novamente</button>
                <button type="button" onClick={close} className="rounded-xl border border-gray-300 px-5 py-2.5 font-medium text-gray-700 hover:bg-gray-50">Cancelar</button>
                <button type="button" onClick={handleConfirmBatch} disabled={!validCount} className="rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 font-semibold text-white shadow-md disabled:cursor-not-allowed disabled:opacity-50">
                  Preparar {validCount} conciliação(ões)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL (MODERNIZADO)
// =============================================
export default function NovaConciliacao() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { tenantAtual, unidades } = useTenant()
  
  const [loading, setLoading] = useState(false)
  const [convenios, setConvenios] = useState([])
  const [vinculosUnidades, setVinculosUnidades] = useState({ tenantId: '', convenioId: '', ids: [], loading: false, error: '' })
  const [alert, setAlert] = useState(null)
  const [errors, setErrors] = useState({})
  const [showModalXML, setShowModalXML] = useState(false)
  const [showModalPdfSolus, setShowModalPdfSolus] = useState(false)
  const [pdfSolusImportacao, setPdfSolusImportacao] = useState(null)
  const [buscandoConvenio, setBuscandoConvenio] = useState(false)
  const [guiasParaImportar, setGuiasParaImportar] = useState(null)
  const [xmlBatchDrafts, setXmlBatchDrafts] = useState([])
  const [xmlBatchResults, setXmlBatchResults] = useState([])
  const [previewData, setPreviewData] = useState(null)
  const [totalValor, setTotalValor] = useState(0)
  const [guiasPreviewCount, setGuiasPreviewCount] = useState(0)
  const [webserviceAplicado, setWebserviceAplicado] = useState(null)
  
  const [formData, setFormData] = useState({
    pre_nota_tipo: '',
    pre_nota_numero: '',
    convenio_id: '',
    unidade_id: '',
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
  const vinculosCarregados = Boolean(
    tenantAtual?.id
    && formData.convenio_id
    && vinculosUnidades.tenantId === tenantAtual.id
    && vinculosUnidades.convenioId === formData.convenio_id
    && !vinculosUnidades.loading
    && !vinculosUnidades.error
  )
  const unidadesDisponiveis = filtrarUnidadesVinculadas(
    unidades,
    vinculosCarregados ? vinculosUnidades.ids : []
  )

  useEffect(() => {
    if (tenantAtual?.id) {
      carregarConvenios()
    }
  }, [tenantAtual])

  // Carrega somente vínculos explícitos de convênio/unidade, sem expor
  // resultados de uma consulta anterior durante a troca de convênio.
  useEffect(() => {
    const tenantId = tenantAtual?.id || ''
    const convenioId = formData.convenio_id

    if (!tenantId || !convenioId) {
      setVinculosUnidades({ tenantId, convenioId, ids: [], loading: false, error: '' })
      setFormData((prev) => prev.unidade_id ? { ...prev, unidade_id: '' } : prev)
      return
    }

    let cancelado = false
    setVinculosUnidades({ tenantId, convenioId, ids: [], loading: true, error: '' })

    const carregarVinculos = async () => {
      try {
        const { data, error } = await supabase
          .from('convenios_unidades')
          .select('unidade_id')
          .eq('tenant_id', tenantId)
          .eq('convenio_id', convenioId)
        if (error) throw error
        if (cancelado) return

        const ids = [...new Set((data || []).map((item) => String(item.unidade_id)))]
        setVinculosUnidades({ tenantId, convenioId, ids, loading: false, error: '' })
        setFormData((prev) => {
          if (prev.convenio_id !== convenioId || !prev.unidade_id) return prev
          const valida = ids.includes(String(prev.unidade_id))
            && unidades.some((item) => String(item.id) === String(prev.unidade_id) && item.status === 'ativo')
          return valida ? prev : { ...prev, unidade_id: '' }
        })
      } catch (error) {
        if (cancelado) return
        console.error('Erro ao carregar unidades do convênio:', error)
        setVinculosUnidades({
          tenantId, convenioId, ids: [], loading: false,
          error: 'Não foi possível consultar as unidades vinculadas. Tente selecionar o convênio novamente.',
        })
        setFormData((prev) => prev.convenio_id === convenioId && prev.unidade_id
          ? { ...prev, unidade_id: '' } : prev)
      }
    }
    void carregarVinculos()
    return () => { cancelado = true }
  }, [tenantAtual?.id, formData.convenio_id, unidades])

  useEffect(() => {
    setFormData(prev => ({ ...prev, tipo_atendimento: atendimentoFromPreNotaType(formData.pre_nota_tipo) }))
  }, [formData.pre_nota_tipo])

  useEffect(() => {
    const vencimentoPdfSolus = pdfSolusImportacao?.dados?.vencimento
    if (vencimentoPdfSolus) {
      setFormData((prev) => prev.data_previsao_pagamento === vencimentoPdfSolus
        ? prev
        : { ...prev, data_previsao_pagamento: vencimentoPdfSolus })
      return
    }
    const convenio = convenios.find((item) => item.id === formData.convenio_id)
    const prevista = calcularPrevisaoPagamentoConvenio(convenio, formData.data_apresentacao)
    if (!prevista) return
    setFormData((prev) => prev.data_previsao_pagamento === prevista
      ? prev
      : { ...prev, data_previsao_pagamento: prevista })
  }, [convenios, formData.convenio_id, formData.data_apresentacao, pdfSolusImportacao])

  const carregarConvenios = async () => {
    try {
      const { data, error } = await supabase
        .from('convenios')
        .select('id, nome, codigo_ans, registro_ans, cnpj, prazo_pagamento_dias, prazo_faturamento_dias, prazo_recurso_glosa_dias, tolerancia_atraso_dias, limite_glosa_percentual, limite_diferenca_pagamento_percentual, faturamento_minimo_mensal, procedimentos_fora_faturamento_minimo')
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
        .select('id, nome, codigo_ans, registro_ans, cnpj, prazo_pagamento_dias, prazo_faturamento_dias, prazo_recurso_glosa_dias, tolerancia_atraso_dias, limite_glosa_percentual, limite_diferenca_pagamento_percentual, faturamento_minimo_mensal, procedimentos_fora_faturamento_minimo')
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

  const criarConvenioDoPdfSolus = async (dados) => {
    if (!tenantAtual?.id || !dados?.operadoraNome) return null
    const novoConvenio = {
      tenant_id: tenantAtual.id,
      nome: dados.operadoraNome,
      cnpj: dados.operadoraCnpj || null,
      tipo: 'operadora',
      status: 'ativo',
      created_by: profile?.id,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
    const { data, error } = await supabase.from('convenios').insert(novoConvenio).select().single()
    if (error) throw error
    await carregarConvenios()
    return data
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

  const construirRowsGuiasXml = (xmlDoc, convenioId, unidadeId) => {
    if (!xmlDoc) throw new Error('Documento XML não disponível para extração das guias.')

    const elementos = Array.from(xmlDoc.getElementsByTagName('*'))
    const internacao = elementos.filter((element) => element.localName === 'guiaResumoInternacao')
    const ambulatorial = elementos.filter((element) => element.localName === 'guiaSP-SADT')
    const rows = [
      ...internacao.map((guia) => extrairGuiaResumoInternacao(guia, tenantAtual.id, null, convenioId, unidadeId)),
      ...ambulatorial.map((guia) => extrairGuiaSPADT(guia, tenantAtual.id, null, convenioId, unidadeId))
    ]

    if (!rows.length) {
      throw new Error('O XML não contém guias de internação ou SP/SADT compatíveis para salvar.')
    }
    return rows
  }

  const importarGuiasAposSalvar = async (conciliacaoId) => {
    if (!guiasParaImportar || !conciliacaoId) return 0

    const rows = construirRowsGuiasXml(guiasParaImportar, formData.convenio_id, formData.unidade_id)
      .map((row) => ({ ...row, conciliacao_id: conciliacaoId }))
    const GUIAS_BATCH_SIZE = 50
    let guiasImportadas = 0

    for (let index = 0; index < rows.length; index += GUIAS_BATCH_SIZE) {
      const batch = rows.slice(index, index + GUIAS_BATCH_SIZE)
      const { data, error } = await supabase
        .from('guias_tiss')
        .insert(batch)
        .select('id')

      if (error) {
        throw new Error(`Falha ao salvar as guias ${index + 1} a ${index + batch.length}: ${error.message}`)
      }

      const gravadas = data?.length || 0
      if (gravadas !== batch.length) {
        throw new Error(`Gravação incompleta: eram esperadas ${batch.length} guias, mas o banco confirmou ${gravadas}.`)
      }
      guiasImportadas += gravadas
    }

    if (guiasImportadas !== rows.length) {
      throw new Error(`Importação incompleta: ${guiasImportadas} de ${rows.length} guias foram confirmadas.`)
    }

    console.log(`✅ ${guiasImportadas} guias TISS gravadas e vinculadas à conciliação ${conciliacaoId}`)
    return guiasImportadas
  }

  const importarGuiasPdfSolusAposSalvar = async (conciliacaoId) => {
    const guias = pdfSolusImportacao?.dados?.guias || []
    if (!conciliacaoId || !guias.length) return 0

    // O papel authenticated possui statement_timeout curto no Data API.
    // As guias acionam regras TISS por procedimento; lotes grandes podem exceder esse limite.
    const GUIAS_BATCH_SIZE = 50
    const GLOSAS_BATCH_SIZE = 5
    const CLEANUP_BATCH_SIZE = 100

    const rows = guias.map((guia) => ({
      tenant_id: tenantAtual.id,
      conciliacao_id: conciliacaoId,
      unidade_id: formData.unidade_id,
      convenio_id: formData.convenio_id,
      numero_guia_prestador: guia.guia || null,
      numero_guia_operadora: guia.conta || null,
      nome_beneficiario: guia.beneficiario || null,
      data_inicio_fat: guia.dataAtendimentoInicial || null,
      valor_informado_guia: Number(guia.valor || 0),
      valor_glosa_guia: Number(guia.valorGlosaRelatorio || 0),
      valor_pago_guia: 0,
      procedimentos: guia.procedimentos || [],
      status_conciliacao: 'pendente',
      metadata: {
        origem: 'pdf_solus',
        faturamento_externo: true,
        numero_conta_solus: guia.conta || null,
        prestador_solus: guia.prestador || null,
        plano_solus: guia.plano || null,
        datas_atendimento: guia.datasAtendimento || [],
        valor_glosa_identificada_relatorio: Number(guia.valorGlosaRelatorio || 0),
        valor_honorarios_identificado: Number(guia.valorHonorarios || 0),
        pagamento_evidenciado: false,
        pdf_fingerprint: pdfSolusImportacao?.fingerprint || null,
      },
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }))

    let inserted = 0
    const insertedRows = []

    const limparGuiasInseridas = async () => {
      try {
        await supabase.from('glosas')
          .delete()
          .eq('tenant_id', tenantAtual.id)
          .eq('conciliacao_id', conciliacaoId)
      } catch (cleanupGlosaError) {
        console.warn('Falha ao limpar glosas após erro na importação Solus:', cleanupGlosaError)
      }

      const ids = insertedRows.map((row) => row?.id).filter(Boolean)
      for (let index = 0; index < ids.length; index += CLEANUP_BATCH_SIZE) {
        try {
          await supabase.from('guias_tiss')
            .delete()
            .eq('tenant_id', tenantAtual.id)
            .in('id', ids.slice(index, index + CLEANUP_BATCH_SIZE))
        } catch (cleanupGuiaError) {
          console.warn('Falha ao limpar lote de guias após erro na importação Solus:', cleanupGuiaError)
        }
      }
    }

    try {
      for (let index = 0; index < rows.length; index += GUIAS_BATCH_SIZE) {
        const batch = rows.slice(index, index + GUIAS_BATCH_SIZE)
        const inicio = index + 1
        const fim = Math.min(index + batch.length, rows.length)

        const { data, error } = await supabase.from('guias_tiss')
          .insert(batch)
          .select('id, numero_guia_prestador, metadata')

        if (error) {
          throw new Error(`Guias Solus ${inicio}-${fim} de ${rows.length}: ${error.message}`)
        }

        inserted += batch.length
        insertedRows.push(...(data || []))
      }

      const sourceByConta = new Map(guias.map((guia) => [String(guia.conta || ''), guia]))
      const glosas = insertedRows
        .map((row) => {
          const conta = String(row?.metadata?.numero_conta_solus || '')
          const origem = sourceByConta.get(conta)
          const valor = Number(origem?.valorGlosaRelatorio || 0)
          if (!origem || valor <= 0) return null
          const itensGlosa = (origem.procedimentos || []).filter((item) => item.glosaRelatorio)
          return {
            tenant_id: tenantAtual.id,
            conciliacao_id: conciliacaoId,
            unidade_id: formData.unidade_id,
            convenio_id: formData.convenio_id,
            guia_tiss_id: row.id,
            codigo_glosa: 'SOLUS',
            descricao: itensGlosa.map((item) => item.descricao).filter(Boolean).join(' | ') || 'Glosa identificada no PDF Solus',
            motivo: 'Glosa importada de faturamento externo Solus',
            valor,
            status: 'pendente',
            data_identificacao: pdfSolusImportacao?.dados?.dataEmissao || new Date().toISOString().slice(0, 10),
            possui_recurso: false,
            metadata: {
              origem: 'pdf_solus',
              numero_conta_solus: conta,
              numero_guia_prestador: origem.guia || row.numero_guia_prestador || null,
              fingerprint: pdfSolusImportacao?.fingerprint || null,
              itens: itensGlosa,
            },
          }
        })
        .filter(Boolean)

      for (let index = 0; index < glosas.length; index += GLOSAS_BATCH_SIZE) {
        const batch = glosas.slice(index, index + GLOSAS_BATCH_SIZE)
        const inicio = index + 1
        const fim = Math.min(index + batch.length, glosas.length)
        const { error } = await supabase.from('glosas').insert(batch)
        if (error) {
          throw new Error(`Glosas Solus ${inicio}-${fim} de ${glosas.length}: ${error.message}`)
        }
      }

      return inserted
    } catch (error) {
      await limparGuiasInseridas()
      throw error
    }
  }

  const handlePreviewPdfSolus = async (importacao) => {
    const dados = importacao?.dados
    if (!dados || !tenantAtual?.id) return

    setBuscandoConvenio(true)
    try {
      const { data: duplicadaFingerprint, error: fingerprintError } = await supabase
        .from('conciliacoes')
        .select('id, numero_lote, status')
        .eq('tenant_id', tenantAtual.id)
        .contains('metadata', { importacao_pdf_solus: { fingerprint: importacao.fingerprint } })
        .limit(1)
      if (fingerprintError) throw fingerprintError
      if (duplicadaFingerprint?.length) {
        const existente = duplicadaFingerprint[0]
        setAlert({ type: 'error', message: `Este PDF Solus já foi importado na conciliação ${existente.numero_lote || existente.id} (status ${existente.status || 'N/A'}).` })
        return
      }

      const unidade = await buscarUnidadePorIdentificador(null, dados.cnpjPrestador)
      const cnpjOperadora = normalizarCNPJ(dados.operadoraCnpj)
      const normalizarNomeOperadora = (value) => String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .replace(/\b(cooperativa|medica|saude|s a|ltda|empresa)\b/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
      const nomeOperadora = normalizarNomeOperadora(dados.operadoraNome)
      const tokensOperadora = new Set(nomeOperadora.split(' ').filter((token) => token.length >= 3))
      let convenio = convenios.find((item) => cnpjOperadora && normalizarCNPJ(item.cnpj) === cnpjOperadora)
        || convenios
          .map((item) => {
            const nome = normalizarNomeOperadora(item.nome)
            const tokens = nome.split(' ').filter((token) => token.length >= 3)
            const intersecao = tokens.filter((token) => tokensOperadora.has(token)).length
            return { item, score: intersecao, nome }
          })
          .filter(({ score, nome }) => nomeOperadora && (score >= 2 || nomeOperadora.includes(nome) || nome.includes(nomeOperadora)))
          .sort((a, b) => b.score - a.score)[0]?.item
        || null
      let convenioCriado = false
      if (!convenio && dados.operadoraNome) {
        convenio = await criarConvenioDoPdfSolus(dados)
        convenioCriado = Boolean(convenio)
      }

      const associacaoUnidade = convenio?.id && unidade?.id
        ? await buscarRegraConvenioUnidade({
          tenantId: tenantAtual.id,
          convenioId: convenio.id,
          unidadeId: unidade.id,
        })
        : null
      const convenioEfetivo = resolverRegrasConvenioUnidade(convenio, associacaoUnidade)
      const financeiroSolus = calcularFaturamentoMinimoSolus({
        producao: dados,
        complemento: importacao.complemento?.dados || null,
        faturamentoMinimo: convenioEfetivo?.faturamento_minimo_mensal || 0,
        procedimentosForaMinimo: convenioEfetivo?.procedimentos_fora_faturamento_minimo || [],
      })
      if (importacao.complemento && financeiroSolus && !financeiroSolus.complementoConfere) {
        throw new Error(`O complemento de faturamento garantido não fecha com a regra do convênio. Calculado: ${Number(financeiroSolus.complementoCalculado || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}; relatório: ${Number(financeiroSolus.complementoInformado || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}.`)
      }

      const importacaoConsolidada = {
        ...importacao,
        financeiro: financeiroSolus,
        regraConvenioUnidade: snapshotRegrasConvenio(convenioEfetivo),
      }
      const [ano, mes] = String(dados.dataEmissao || '').split('-')
      const referencia = `SOLUS-${dados.nota || dados.lotes?.[0] || importacao.fingerprint.slice(0, 10)}`
      const observacaoImportacao = `Faturamento externo importado do PDF Solus. Lotes: ${(dados.lotes || []).join(' | ')}. Pagamento pendente: recebimento não preenchido no relatório.`

      setPdfSolusImportacao(importacaoConsolidada)
      setGuiasParaImportar(null)
      setFormData((prev) => ({
        ...prev,
        pre_nota_tipo: dados.tipoPreNotaSugerido || prev.pre_nota_tipo,
        pre_nota_numero: referencia,
        convenio_id: convenio?.id || prev.convenio_id,
        unidade_id: unidade?.id || prev.unidade_id,
        nota_fiscal: dados.nota || prev.nota_fiscal,
        competencia_mes: mes || prev.competencia_mes,
        competencia_ano: ano || prev.competencia_ano,
        ano: ano || prev.ano,
        qtd_contas: String(dados.quantidadeAtendimentos || dados.detalhes?.length || dados.guias?.length || ''),
        valor_apresentado: String(financeiroSolus?.creditosConsolidados || dados.creditos || dados.total || ''),
        data_apresentacao: dados.dataEmissao || prev.data_apresentacao,
        data_previsao_pagamento: dados.vencimento || prev.data_previsao_pagamento,
        observacoes: prev.observacoes?.includes('Faturamento externo importado do PDF Solus')
          ? prev.observacoes
          : [observacaoImportacao, prev.observacoes].filter(Boolean).join(' | '),
      }))

      setValorFormatado(Number(financeiroSolus?.creditosConsolidados || dados.creditos || dados.total || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }))
      setPreviewData({
        tipo: 'pdf_solus',
        numeroLote: referencia,
        dataTransacao: dados.dataEmissao,
        lotes: dados.lotes,
        liquido: financeiroSolus?.liquidoConsolidado ?? dados.liquido,
        faturamentoMinimo: financeiroSolus,
      })
      setTotalValor(Number(financeiroSolus?.creditosConsolidados || dados.creditos || dados.total || 0))
      setGuiasPreviewCount(dados.guias?.length || 0)

      const avisos = []
      if (!unidade) avisos.push(`unidade não localizada pelo CNPJ ${dados.cnpjPrestador || 'do PDF'}`)
      if (!convenio) avisos.push(`operadora ${dados.operadoraNome || 'do PDF'} não localizada nem criada automaticamente`)
      if (!dados.tipoPreNotaSugerido) avisos.push('selecione o tipo da pré-nota')
      if (financeiroSolus?.faturamentoMinimo > 0 && financeiroSolus.complementoCalculado > 0 && !financeiroSolus.complementoPresente) {
        avisos.push(`falta o relatório de complemento do faturamento mínimo (${Number(financeiroSolus.complementoCalculado).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })})`)
      }

      setAlert({
        type: avisos.length ? 'warning' : 'success',
        message: `PDF Solus carregado: ${dados.quantidadeAtendimentos || dados.detalhes?.length || 0} atendimento(s), glosas ${Number(financeiroSolus?.glosasConsolidadas ?? dados.glosasRelatorio ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}, tributos previstos ${Number(financeiroSolus?.totalTributos ?? dados.totalTributos ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}${financeiroSolus?.faturamentoMinimo > 0 ? `, mínimo ${Number(financeiroSolus.faturamentoMinimo).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}, fora do mínimo ${Number(financeiroSolus.valorForaMinimo).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}, complemento ${Number(financeiroSolus.complementoInformado || financeiroSolus.complementoCalculado).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}, previsão após glosas ${Number(financeiroSolus.totalAposGlosasConsolidado || financeiroSolus.valorPrevistoContratual).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}` : ''}. Pagamento permanece pendente.${convenioCriado ? ' Operadora criada automaticamente a partir do relatório.' : ''}${avisos.length ? ' Revise: ' + avisos.join('; ') + '.' : ''}`,
      })
    } catch (error) {
      console.error('Erro ao aplicar PDF Solus:', error)
      setPdfSolusImportacao(null)
      setAlert({ type: 'error', message: `Erro ao preparar importação do PDF Solus: ${error.message}` })
    } finally {
      setBuscandoConvenio(false)
    }
  }

  const handlePreviewXML = async (previewData) => {
    setPdfSolusImportacao(null)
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
      
      const inferenciaTipo = inferPreNotaTypeFromXml({ numeroLote: previewData.numeroLote, guiaTipos: previewData.guiaTipos })
      if (!inferenciaTipo.type && !formData.pre_nota_tipo) {
        alertType = 'warning'
        alertMessage += ' | Selecione PS, AMB ou EXA: uma guia SP/SADT não define essa categoria sozinha.'
      }

      setFormData(prev => ({
        ...prev,
        pre_nota_tipo: inferenciaTipo.type || prev.pre_nota_tipo,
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

  const handlePreviewXMLSingle = async (previewData) => {
    setXmlBatchDrafts([])
    setXmlBatchResults([])
    await handlePreviewXML(previewData)
  }

  const handlePreviewXMLBatch = async (previews) => {
    const allPreviews = Array.isArray(previews) ? previews : []
    const validPreviews = allPreviews.filter((item) => item?.xmlDoc && !item.error)
    const invalidPreviews = allPreviews.filter((item) => item?.error || !item?.xmlDoc)
    if (!validPreviews.length) {
      setAlert({ type: 'error', message: 'Nenhum XML válido foi preparado para importação.' })
      return
    }

    setPdfSolusImportacao(null)
    setXmlBatchResults([])
    await handlePreviewXML(validPreviews[0])
    setGuiasParaImportar(null)

    // Resolve each file's own insurer/provider identity before saving.
    // Cache by identifier to avoid creating the same insurer more than once.
    const convenioCache = new Map()
    const unidadeCache = new Map()
    const preparedPreviews = []
    for (const item of validPreviews) {
      let convenio = null
      if (item.registroANS) {
        const ans = String(item.registroANS)
        convenio = convenioCache.get(ans) || await buscarConvenioPorRegistroANS(ans)
        if (!convenio) convenio = await criarConvenioDoXML(ans, item.razaoSocialPrestador)
        if (convenio) convenioCache.set(ans, convenio)
      }

      const unitKey = String(item.cnpjPrestador || item.codigoPrestador || '').replace(/\D/g, '')
      let unidade = null
      if (unitKey) {
        unidade = unidadeCache.get(unitKey) || await buscarUnidadePorIdentificador(item.codigoPrestador, item.cnpjPrestador)
        if (unidade) unidadeCache.set(unitKey, unidade)
      }

      preparedPreviews.push({
        ...item,
        convenioId: convenio?.id || (!item.registroANS ? formData.convenio_id : ''),
        unidadeId: unidade?.id || ((!item.codigoPrestador && !item.cnpjPrestador) ? formData.unidade_id : '')
      })
    }
    setXmlBatchDrafts([...preparedPreviews, ...invalidPreviews.map((item) => ({ ...item, importError: item.error || 'Arquivo XML não pôde ser lido.' }))])

    const totalGuias = preparedPreviews.reduce((total, item) => total + Number(item.qtdGuias || 0), 0)
    const totalValor = preparedPreviews.reduce((total, item) => total + Number(item.valorTotal || 0), 0)
    setTotalValor(totalValor)
    setGuiasPreviewCount(totalGuias)
    setPreviewData(null)
    setAlert({
      type: invalidPreviews.length ? 'warning' : 'info',
      message: `${validPreviews.length} XML(s) válidos preparados para criar conciliações independentes${invalidPreviews.length ? `; ${invalidPreviews.length} arquivo(s) com erro foram mantidos na fila e não bloquearão os demais` : ''}. Total: ${totalGuias} guias e ${totalValor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}. Revise os dados de cada lote antes de salvar.`
    })
  }

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value, ...(field === 'convenio_id' ? { unidade_id: '' } : {}) }))
    if (['convenio_id', 'unidade_id', 'pre_nota_tipo', 'pre_nota_numero', 'protocolo'].includes(field)) {
      setWebserviceAplicado(null)
    }
    if (errors[field] || (field === 'convenio_id' && errors.unidade_id)) {
      setErrors(prev => ({ ...prev, [field]: null, ...(field === 'convenio_id' ? { unidade_id: null } : {}) }))
    }
  }

  const aplicarDadosWebservice = (dados) => {
    if (!dados) return
    const lote = parseConciliationReference(dados.numero_lote || '')
    const valorInformado = Number(dados.valor_apresentado || 0)
    const quantidadeGuias = Number(dados.quantidade_guias || 0)

    setFormData(prev => ({
      ...prev,
      pre_nota_tipo: lote.type || prev.pre_nota_tipo,
      pre_nota_numero: lote.reference || prev.pre_nota_numero,
      protocolo: dados.protocolo || prev.protocolo,
      qtd_contas: quantidadeGuias > 0 ? String(quantidadeGuias) : prev.qtd_contas,
      valor_apresentado: valorInformado > 0 ? String(valorInformado) : prev.valor_apresentado,
      data_apresentacao: dados.data_protocolo || prev.data_apresentacao,
    }))
    if (valorInformado > 0) {
      setValorFormatado(valorInformado.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }))
    }
    setWebserviceAplicado({
      origem: dados.origem || 'STATUS_PROTOCOLO_TISS',
      protocolo: dados.protocolo || null,
      numero_lote: dados.numero_lote || null,
      status_protocolo: dados.status_protocolo || null,
      status_label: dados.status_label || null,
      versao_tiss: dados.versao_tiss || null,
      codigo_prestador_operadora: dados.codigo_prestador_operadora || null,
      consultado_em: new Date().toISOString(),
    })
    setAlert({
      type: 'success',
      message: 'Dados do WebService aplicados ao formulário. Revise antes de salvar. Status de protocolo não altera pagamento ou glosa.',
    })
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
      pre_nota_tipo: '',
      pre_nota_numero: '',
      convenio_id: '',
      unidade_id: '',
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
    setXmlBatchDrafts([])
    setXmlBatchResults([])
    setPreviewData(null)
    setTotalValor(0)
    setGuiasPreviewCount(0)
    setWebserviceAplicado(null)
    setPdfSolusImportacao(null)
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
    if (!formData.pre_nota_tipo) newErrors.pre_nota_tipo = 'Selecione PS, INT, AMB, EXA ou LIMINAR'
    if (!formData.pre_nota_numero.trim()) newErrors.pre_nota_numero = 'Pré-nota é obrigatória'
    if (!formData.convenio_id) newErrors.convenio_id = 'Convênio é obrigatório'
    if (!formData.unidade_id) newErrors.unidade_id = 'Unidade é obrigatória'
    else if (!vinculosCarregados || !unidadeEstaVinculada(formData.unidade_id, unidadesDisponiveis)) {
      newErrors.unidade_id = 'A unidade não está vinculada ao convênio selecionado'
    }
    if (!formData.tipo_atendimento) newErrors.tipo_atendimento = 'Tipo de atendimento é obrigatório'
    if (!formData.qtd_contas || parseInt(formData.qtd_contas) <= 0) newErrors.qtd_contas = 'Quantidade de contas deve ser maior que zero'
    if (!formData.valor_apresentado || parseFloat(formData.valor_apresentado) <= 0) newErrors.valor_apresentado = 'Valor apresentado deve ser maior que zero'
    if (!formData.data_apresentacao) newErrors.data_apresentacao = 'Data de apresentação é obrigatória'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const atualizarXmlBatchDraft = (index, field, value) => {
    setXmlBatchDrafts((current) => current.map((draft, draftIndex) =>
      draftIndex === index ? { ...draft, [field]: value } : draft
    ))
  }

  const handleSubmitXmlBatch = async () => {
    if (!xmlBatchDrafts.length) return

    setLoading(true)
    setAlert(null)
    const succeeded = []
    const failed = []
    const seenIdentities = new Set()

    for (const draft of xmlBatchDrafts) {
      if (draft.error || !draft.xmlDoc) {
        failed.push({ ...draft, importError: draft.error || 'Arquivo XML inválido ou não disponível.' })
        continue
      }
      try {
        const fileName = draft.fileName || 'XML sem nome'
        const numeroLoteOriginal = String(draft.numeroLoteEditado ?? draft.numeroLote ?? formData.pre_nota_numero ?? '').trim()
        const inferenciaTipo = inferPreNotaTypeFromXml({
          numeroLote: draft.numeroLote,
          guiaTipos: draft.guiaTipos || []
        })
        const tipoPreNota = draft.tipoPreNota || inferenciaTipo.type || formData.pre_nota_tipo
        if (!tipoPreNota) throw new Error('Tipo de pré-nota não identificado. Selecione o tipo no formulário.')
        if (!numeroLoteOriginal) throw new Error('Número do lote/pré-nota não identificado no XML.')

        let convenioPorANS = null
        if (draft.registroANS) {
          convenioPorANS = await buscarConvenioPorRegistroANS(draft.registroANS)
          if (!convenioPorANS) convenioPorANS = await criarConvenioDoXML(draft.registroANS, draft.razaoSocialPrestador)
        }
        const convenioId = draft.convenioId || convenioPorANS?.id || (!draft.registroANS ? formData.convenio_id : null)
        if (!convenioId) throw new Error('Convênio não identificado pelo registro ANS. Selecione o convênio no formulário.')

        let unidadePorPrestador = null
        if (draft.codigoPrestador || draft.cnpjPrestador) {
          unidadePorPrestador = await buscarUnidadePorIdentificador(draft.codigoPrestador, draft.cnpjPrestador)
        }
        const unidadeId = draft.unidadeId || unidadePorPrestador?.id || ((!draft.codigoPrestador && !draft.cnpjPrestador) ? formData.unidade_id : null)
        if (!unidadeId) throw new Error('Unidade não identificada pelo prestador. Selecione a unidade no formulário.')
        const tipoAtendimento = draft.tipoAtendimento || atendimentoFromPreNotaType(tipoPreNota) || formData.tipo_atendimento
        if (!tipoAtendimento) throw new Error('Tipo de atendimento não pôde ser definido para este tipo de pré-nota.')

        const preNotaCompleta = buildConciliationLot(tipoPreNota, numeroLoteOriginal)
        const identity = [convenioId, unidadeId, canonicalConciliationLot(preNotaCompleta)].join('|')
        if (seenIdentities.has(identity)) {
          throw new Error('Outro arquivo desta seleção possui o mesmo convênio, unidade e número de lote.')
        }
        seenIdentities.add(identity)

        const { data: duplicadas, error: duplicateError } = await supabase.rpc('find_conciliacao_duplicate', {
          p_tenant_id: tenantAtual.id,
          p_convenio_id: convenioId,
          p_unidade_id: unidadeId,
          p_numero_lote: preNotaCompleta,
          p_exclude_id: null
        })
        if (duplicateError) throw duplicateError
        if (duplicadas?.length) {
          throw new Error(`Lote já cadastrado (${duplicadas[0].numero_lote || duplicadas[0].id}).`)
        }

        const associacaoUnidade = await buscarRegraConvenioUnidade({
          tenantId: tenantAtual.id,
          convenioId,
          unidadeId
        })
        if (!associacaoUnidade) {
          throw new Error('A unidade não está vinculada ao convênio identificado/selecionado.')
        }

        const rows = construirRowsGuiasXml(draft.xmlDoc, convenioId, unidadeId)
        if (rows.length !== Number(draft.qtdGuias || 0)) {
          throw new Error(`Contagem divergente: a prévia identificou ${draft.qtdGuias} guias, mas a extração encontrou ${rows.length}.`)
        }
        const somaGuias = rows.reduce((total, row) => total + Number(row.valor_informado_guia || 0), 0)
        const valorXml = Number(draft.valorTotal || 0)
        if (Math.abs(somaGuias - valorXml) > 0.02) {
          throw new Error(`Total divergente entre a prévia (${valorXml.toFixed(2)}) e as guias (${somaGuias.toFixed(2)}).`)
        }
        if (valorXml <= 0) throw new Error('O XML não apresentou valor total positivo.')

        const dataApresentacao = draft.dataApresentacao || draft.dataTransacao || formData.data_apresentacao
        if (!dataApresentacao) throw new Error('Data de apresentação não identificada e não preenchida.')
        const dataPartes = String(draft.dataTransacao || '').split('-')
        const competenciaInformada = String(draft.competencia || '').split('-')
        const competenciaMes = competenciaInformada.length === 2 ? competenciaInformada[1] : (dataPartes.length === 3 ? dataPartes[1] : formData.competencia_mes)
        const competenciaAno = competenciaInformada.length === 2 ? competenciaInformada[0] : (dataPartes.length === 3 ? dataPartes[0] : (formData.competencia_ano || formData.ano))
        const dataCompetencia = competenciaMes && competenciaAno
          ? `${competenciaAno}-${String(competenciaMes).padStart(2, '0')}-01`
          : dataApresentacao.slice(0, 7) + '-01'

        const convenioSelecionado = convenios.find((item) => item.id === convenioId) || null
        const regraConvenio = snapshotRegrasConvenio(
          resolverRegrasConvenioUnidade(convenioSelecionado, associacaoUnidade)
        )
        const observacoes = [
          `Qtd Contas: ${rows.length}`,
          (draft.protocolo ?? formData.protocolo) ? `Protocolo: ${draft.protocolo ?? formData.protocolo}` : null,
          (draft.notaFiscal ?? formData.nota_fiscal) ? `Nota Fiscal: ${draft.notaFiscal ?? formData.nota_fiscal}` : null,
          draft.observacoes ?? formData.observacoes ?? null
        ].filter(Boolean).join(' | ')

        const conciliacao = {
          unidade_id: unidadeId,
          convenio_id: convenioId,
          numero_lote: preNotaCompleta,
          protocolo: formData.protocolo.trim() || null,
          codigo_prestador_operadora: draft.codigoPrestador || null,
          data_competencia: dataCompetencia,
          data_processamento: dataApresentacao,
          data_pagamento: draft.dataPrevisaoPagamento ?? formData.data_previsao_pagamento ?? null,
          valor_cobrado: valorXml,
          observacoes,
          metadata: {
            tipo_atendimento: tipoAtendimento,
            tipo_pre_nota: tipoPreNota,
            identidade_lote: canonicalConciliationLot(preNotaCompleta),
            qtd_contas: rows.length,
            protocolo: draft.protocolo ?? formData.protocolo,
            nota_fiscal: draft.notaFiscal ?? formData.nota_fiscal,
            ano: competenciaAno,
            previsao_pagamento_origem: (draft.dataPrevisaoPagamento ?? formData.data_previsao_pagamento) ? 'manual' : null,
            regras_convenio_snapshot: regraConvenio,
            origem: 'importacao_massa_xml_tiss',
            importacao_xml: {
              arquivo: fileName,
              tamanho_bytes: draft.fileSize || null,
              registro_ans: draft.registroANS || null,
              numero_lote_origem: draft.numeroLote || null,
              codigo_prestador: draft.codigoPrestador || null,
              cnpj_prestador: draft.cnpjPrestador || null,
              data_transacao: draft.dataTransacao || null,
              quantidade_guias: rows.length,
              valor_total_guias: somaGuias,
              importado_em: new Date().toISOString()
            }
          }
        }

        const { data, error } = await supabase.rpc('medsync_import_xml_tiss_conciliacao', {
          p_conciliacao: conciliacao,
          p_guias: rows
        })
        if (error) throw error
        const persisted = Array.isArray(data) ? data[0] : data
        const conciliacaoId = persisted?.conciliacao_id
        const guiasImportadas = Number(persisted?.guias_importadas || 0)
        if (!conciliacaoId) throw new Error('O banco não retornou o identificador da conciliação criada.')
        if (guiasImportadas !== rows.length) {
          throw new Error(`O banco confirmou ${guiasImportadas} de ${rows.length} guias.`)
        }

        succeeded.push({
          fileName,
          conciliacaoId,
          numeroLote: preNotaCompleta,
          guias: guiasImportadas,
          valor: valorXml
        })
      } catch (importError) {
        failed.push({ ...draft, importError: importError?.message || 'Falha não identificada.' })
      }
    }

    setXmlBatchResults((previous) => [...previous, ...succeeded])
    setXmlBatchDrafts(failed)
    if (succeeded.length && !failed.length) {
      const totalGuias = succeeded.reduce((total, item) => total + item.guias, 0)
      setAlert({
        type: 'success',
        message: `Importação concluída: ${succeeded.length} conciliação(ões) criadas e ${totalGuias} guias TISS gravadas. Cada lote foi persistido em uma transação própria.`
      })
      setTimeout(() => navigate('/conciliacao'), 2200)
    } else if (succeeded.length) {
      setAlert({
        type: 'warning',
        message: `${succeeded.length} arquivo(s) importado(s) com sucesso. ${failed.length} arquivo(s) permaneceram na fila com erro; corrija os dados e tente novamente. Nenhum lote com falha foi confirmado parcialmente.`
      })
    } else {
      setAlert({
        type: 'error',
        message: `Nenhuma conciliação foi criada. ${failed.length} arquivo(s) permanecem na fila; consulte os erros abaixo.`
      })
    }
    setLoading(false)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (xmlBatchDrafts.length) {
      await handleSubmitXmlBatch()
      return
    }
    if (!validarFormulario()) {
      setAlert({ type: 'error', message: 'Por favor, corrija os erros no formulário.' })
      return
    }
    
    setLoading(true)
    setAlert(null)
    
    try {
      const preNotaCompleta = buildConciliationLot(formData.pre_nota_tipo, formData.pre_nota_numero)
      if (pdfSolusImportacao?.fingerprint) {
        const { data: fingerprintDuplicado, error: fingerprintError } = await supabase
          .from('conciliacoes')
          .select('id, numero_lote, status')
          .eq('tenant_id', tenantAtual.id)
          .contains('metadata', { importacao_pdf_solus: { fingerprint: pdfSolusImportacao.fingerprint } })
          .limit(1)
        if (fingerprintError) throw fingerprintError
        if (fingerprintDuplicado?.length) {
          const existente = fingerprintDuplicado[0]
          setAlert({ type: 'error', message: `Este PDF Solus já foi importado na conciliação ${existente.numero_lote || existente.id}. A duplicidade por fingerprint foi bloqueada.` })
          return
        }
      }

      let dataCompetencia = null
      if (formData.competencia_mes && formData.competencia_ano) {
        dataCompetencia = `${formData.competencia_ano}-${formData.competencia_mes.padStart(2, '0')}-01`
      }
      
      const { data: duplicadas, error: duplicateError } = await supabase.rpc('find_conciliacao_duplicate', {
        p_tenant_id: tenantAtual.id,
        p_convenio_id: formData.convenio_id,
        p_unidade_id: formData.unidade_id,
        p_numero_lote: preNotaCompleta,
        p_exclude_id: null
      })
      if (duplicateError) throw duplicateError
      if (duplicadas?.length) {
        const existente = duplicadas[0]
        setAlert({ type: 'error', message: `Esta conciliação já existe (${existente.numero_lote}, status ${existente.status || 'N/A'}). O cadastro duplicado foi bloqueado.` })
        return
      }

      const convenioSelecionado = convenios.find((item) => item.id === formData.convenio_id) || null
      const associacaoUnidadeSelecionada = await buscarRegraConvenioUnidade({
        tenantId: tenantAtual.id,
        convenioId: formData.convenio_id,
        unidadeId: formData.unidade_id,
      })
      if (!associacaoUnidadeSelecionada) {
        setErrors((prev) => ({ ...prev, unidade_id: 'Unidade não vinculada ao convênio selecionado' }))
        setAlert({ type: 'error', message: 'Não é possível salvar: esta unidade não está vinculada ao convênio. Atualize o vínculo no cadastro de convênios.' })
        return
      }
      const convenioEfetivoSelecionado = resolverRegrasConvenioUnidade(convenioSelecionado, associacaoUnidadeSelecionada)
      const regrasConvenio = pdfSolusImportacao?.regraConvenioUnidade
        || snapshotRegrasConvenio(convenioEfetivoSelecionado)

      const conciliacaoData = {
        tenant_id: tenantAtual.id,
        unidade_id: formData.unidade_id,
        convenio_id: formData.convenio_id,
        numero_lote: preNotaCompleta,
        protocolo: formData.protocolo.trim() || null,
        codigo_prestador_operadora: webserviceAplicado?.codigo_prestador_operadora || null,
        data_competencia: dataCompetencia,
        data_processamento: formData.data_apresentacao,
        data_pagamento: formData.data_previsao_pagamento || null,
        valor_cobrado: pdfSolusImportacao
          ? Number(pdfSolusImportacao.financeiro?.creditosConsolidados || pdfSolusImportacao.dados?.creditos || pdfSolusImportacao.dados?.total || 0)
          : (parseFloat(formData.valor_apresentado) || 0),
        valor_pago: 0,
        valor_glosa: pdfSolusImportacao ? Number(pdfSolusImportacao.financeiro?.glosasConsolidadas ?? pdfSolusImportacao.dados?.glosasRelatorio ?? 0) : 0,
        valor_glosa_original: pdfSolusImportacao ? Number(pdfSolusImportacao.financeiro?.glosasConsolidadas ?? pdfSolusImportacao.dados?.glosasRelatorio ?? 0) : undefined,
        valor_tributos: pdfSolusImportacao ? Number(pdfSolusImportacao.financeiro?.totalTributos ?? pdfSolusImportacao.dados?.totalTributos ?? 0) : undefined,
        valor_irrf: pdfSolusImportacao ? Number(pdfSolusImportacao.financeiro?.tributos?.irrf ?? pdfSolusImportacao.dados?.tributos?.irrf ?? 0) : undefined,
        valor_iss: pdfSolusImportacao ? Number(pdfSolusImportacao.financeiro?.tributos?.iss ?? pdfSolusImportacao.dados?.tributos?.iss ?? 0) : undefined,
        valor_inss: pdfSolusImportacao ? Number((pdfSolusImportacao.financeiro?.tributos?.inssPatronal ?? pdfSolusImportacao.dados?.tributos?.inssPatronal ?? 0) + (pdfSolusImportacao.financeiro?.tributos?.inssTrabalhador ?? pdfSolusImportacao.dados?.tributos?.inssTrabalhador ?? 0)) : undefined,
        valor_pis: pdfSolusImportacao ? Number(pdfSolusImportacao.financeiro?.tributos?.pis ?? pdfSolusImportacao.dados?.tributos?.pis ?? 0) : undefined,
        valor_cofins: pdfSolusImportacao ? Number(pdfSolusImportacao.financeiro?.tributos?.cofins ?? pdfSolusImportacao.dados?.tributos?.cofins ?? 0) : undefined,
        valor_csll: pdfSolusImportacao ? Number(pdfSolusImportacao.financeiro?.tributos?.csll ?? pdfSolusImportacao.dados?.tributos?.csll ?? 0) : undefined,
        valor_recurso: 0,
        status: 'pendente',
        observacoes: `Qtd Contas: ${formData.qtd_contas}${formData.protocolo ? ` | Protocolo: ${formData.protocolo}` : ''}${formData.nota_fiscal ? ` | Nota Fiscal: ${formData.nota_fiscal}` : ''}${formData.observacoes ? ' | ' + formData.observacoes : ''}`,
        metadata: {
          tipo_atendimento: formData.tipo_atendimento,
          tipo_pre_nota: formData.pre_nota_tipo,
          identidade_lote: canonicalConciliationLot(preNotaCompleta),
          qtd_contas: parseInt(formData.qtd_contas),
          protocolo: formData.protocolo,
          nota_fiscal: formData.nota_fiscal,
          ano: formData.ano,
          previsao_pagamento_origem: pdfSolusImportacao?.dados?.vencimento
            ? 'pdf_solus_vencimento'
            : (regrasConvenio?.prazo_pagamento_dias > 0 ? 'convenio_automatico' : (formData.data_previsao_pagamento ? 'manual' : null)),
          regras_convenio_snapshot: regrasConvenio,
          origem: pdfSolusImportacao ? 'faturamento_externo_pdf_solus' : undefined,
          faturamento_externo: Boolean(pdfSolusImportacao),
          pagamento_evidenciado: pdfSolusImportacao ? false : undefined,
          tributos_previstos: pdfSolusImportacao ? true : undefined,
          faturamento_minimo_contratual: pdfSolusImportacao?.financeiro || undefined,
          importacao_pdf_solus: pdfSolusImportacao ? {
            fingerprint: pdfSolusImportacao.fingerprint,
            parser_version: pdfSolusImportacao.dados?.parserVersion,
            arquivo: pdfSolusImportacao.file?.name,
            tamanho_bytes: pdfSolusImportacao.file?.size,
            paginas: pdfSolusImportacao.pages,
            arquivos: (pdfSolusImportacao.arquivos?.length ? pdfSolusImportacao.arquivos : [{
              file: pdfSolusImportacao.file,
              fingerprint: pdfSolusImportacao.fingerprint,
              pages: pdfSolusImportacao.pages,
              dados: pdfSolusImportacao.dados,
            }]).map((item) => ({
              arquivo: item.file?.name,
              tamanho_bytes: item.file?.size,
              fingerprint: item.fingerprint,
              paginas: item.pages,
              tipo_relatorio: item.dados?.tipoRelatorio,
              nota: item.dados?.nota || null,
              total: item.dados?.total || 0,
              creditos: item.dados?.creditos || 0,
              debitos: item.dados?.debitos || 0,
              liquido: item.dados?.liquido || 0,
              tributos: item.dados?.tributos || {},
            })),
            importado_em: new Date().toISOString(),
            importado_por: profile?.id || null,
            cnpj_prestador: pdfSolusImportacao.dados?.cnpjPrestador,
            operadora_nome: pdfSolusImportacao.dados?.operadoraNome,
            operadora_cnpj: pdfSolusImportacao.dados?.operadoraCnpj,
            data_emissao: pdfSolusImportacao.dados?.dataEmissao,
            vencimento: pdfSolusImportacao.dados?.vencimento,
            nota: pdfSolusImportacao.dados?.nota,
            lotes: pdfSolusImportacao.dados?.lotes || [],
            quantidade_atendimentos: pdfSolusImportacao.dados?.quantidadeAtendimentos || 0,
            quantidade_guias_contas: pdfSolusImportacao.dados?.guias?.length || 0,
            total: pdfSolusImportacao.dados?.total || 0,
            creditos: pdfSolusImportacao.dados?.creditos || 0,
            debitos: pdfSolusImportacao.dados?.debitos || 0,
            liquido: pdfSolusImportacao.dados?.liquido || 0,
            tributos: pdfSolusImportacao.dados?.tributos || {},
            glosas_identificadas_relatorio: pdfSolusImportacao.dados?.glosasRelatorio || 0,
            honorarios_identificados: pdfSolusImportacao.dados?.honorarios || 0,
            totais_prestador: pdfSolusImportacao.dados?.totaisPrestador || [],
            recebimento_preenchido: Boolean(pdfSolusImportacao.dados?.recebimentoPreenchido),
            validacoes: pdfSolusImportacao.dados?.validacoes || [],
            consolidado: pdfSolusImportacao.financeiro || null,
          } : null,
          pre_cadastro_webservice: webserviceAplicado ? {
            origem: webserviceAplicado.origem,
            consultado_em: webserviceAplicado.consultado_em,
            status_protocolo: webserviceAplicado.status_protocolo,
            status_label: webserviceAplicado.status_label,
            protocolo_confirmado: webserviceAplicado.protocolo,
            lote_confirmado: webserviceAplicado.numero_lote,
            versao_tiss: webserviceAplicado.versao_tiss,
            codigo_prestador_operadora: webserviceAplicado.codigo_prestador_operadora,
          } : null,
        },
        created_by: profile?.id
      }
      
      Object.keys(conciliacaoData).forEach(key => {
        if (conciliacaoData[key] === undefined || conciliacaoData[key] === null) delete conciliacaoData[key]
      })
      
      const { data, error } = await supabase.from('conciliacoes').insert(conciliacaoData).select()
      if (error) throw error
      
      const conciliacaoId = data[0].id
      try {
        if (pdfSolusImportacao) {
          try {
            await importarGuiasPdfSolusAposSalvar(conciliacaoId)
          } catch (importError) {
            throw new Error(`Importação das guias/glosas: ${importError.message}`)
          }

          const arquivosSolus = pdfSolusImportacao.arquivos?.length ? pdfSolusImportacao.arquivos : [{
            file: pdfSolusImportacao.file,
            fingerprint: pdfSolusImportacao.fingerprint,
            pages: pdfSolusImportacao.pages,
            dados: pdfSolusImportacao.dados,
          }]
          for (const item of arquivosSolus) {
            try {
              await uploadAnexoPrivado({
                tenantId: tenantAtual.id,
                conciliacaoId,
                categoria: 'faturamento_externo_solus',
                file: item.file,
                descricao: item.dados?.tipoRelatorio === 'complemento_faturamento_garantido'
                  ? 'PDF Solus de complemento do faturamento mínimo garantido'
                  : 'PDF Solus de produção/atendimentos usado como origem da conciliação',
                metadata: {
                  origem: 'pdf_solus',
                  tipo_relatorio: item.dados?.tipoRelatorio,
                  fingerprint: item.fingerprint,
                  parser_version: item.dados?.parserVersion,
                  lotes: item.dados?.lotes || [],
                  nota: item.dados?.nota || null,
                  pagamento_evidenciado: false,
                },
              })
            } catch (uploadError) {
              throw new Error(`Anexo Solus ${item.file?.name || 'PDF'}: ${uploadError.message}`)
            }
          }
        } else if (guiasParaImportar) {
          await importarGuiasAposSalvar(conciliacaoId)
        }
      } catch (postCreateError) {
        // A reversão é verificada: não afirmar rollback concluído se alguma exclusão falhar.
        const cleanupResults = await Promise.all([
          supabase.from('glosas').delete()
            .eq('tenant_id', tenantAtual.id).eq('conciliacao_id', conciliacaoId),
          supabase.from('guias_tiss').delete()
            .eq('tenant_id', tenantAtual.id).eq('conciliacao_id', conciliacaoId),
          supabase.from('conciliacoes').delete()
            .eq('tenant_id', tenantAtual.id).eq('id', conciliacaoId),
        ])
        const cleanupErrors = cleanupResults
          .map((result, index) => result.error ? `${['glosas', 'guias TISS', 'conciliação'][index]}: ${result.error.message}` : null)
          .filter(Boolean)
        if (cleanupErrors.length) {
          throw new Error(
            `Falha ao persistir detalhes da importação: ${postCreateError.message}. ` +
            `A reversão automática também apresentou falha: ${cleanupErrors.join('; ')}. Verifique o registro ${conciliacaoId} antes de tentar novamente.`
          )
        }
        throw new Error(`Falha ao persistir os detalhes/anexo da importação; os registros criados foram revertidos. ${postCreateError.message}`)
      }
      
      setAlert({ type: 'success', message: pdfSolusImportacao ? 'Conciliação criada a partir do PDF Solus, com pagamento pendente e PDF original anexado. Redirecionando...' : 'Conciliação criada com sucesso! Redirecionando...' })
      setTimeout(() => navigate('/conciliacao'), 2000)
    } catch (error) {
      console.error('Erro ao criar conciliação:', error)
      if (error?.code === '23505') setAlert({ type: 'error', message: 'Esta conciliação já está cadastrada para a mesma operadora, unidade e lote/pré-nota.' })
      else setAlert({ type: 'error', message: `Erro ao criar conciliação: ${error.message}` })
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
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        {/* Breadcrumb Moderno */}
        <div className="flex items-center gap-2 text-sm text-gray-500 mb-6">
          <Link to="/conciliacao" className="hover:text-sky-600 transition flex items-center gap-1">
            <FileText className="w-4 h-4" />
            Conciliações
          </Link>
          <span className="text-gray-300">›</span>
          <span className="text-gray-900 font-medium">Nova Conciliação</span>
        </div>

        {/* Header com gradiente */}
        <div className="mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-3xl lg:text-4xl font-bold bg-gradient-to-r from-sky-700 to-indigo-700 bg-clip-text text-transparent flex items-center gap-2"><ConciliacaoIcon className="h-7 w-7 shrink-0 text-blue-700 dark:text-blue-300"/>
                Criar Conciliação
              </h1>
              <p className="text-gray-500 mt-2 flex items-center gap-2">
                <Zap className="w-4 h-4 text-sky-500" />
                Preencha os dados para criar uma nova conciliação financeira
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setShowModalXML(true)}
                className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl hover:from-sky-600 hover:to-indigo-600 transition shadow-md font-medium"
              >
                <Upload className="w-4 h-4" />
                Importar XML
              </button>
              <button
                type="button"
                onClick={() => setShowModalPdfSolus(true)}
                className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white rounded-xl hover:from-violet-600 hover:to-fuchsia-600 transition shadow-md font-medium"
              >
                <FileSearch className="w-4 h-4" />
                Importar PDF Solus
              </button>
              <button
                type="button"
                onClick={handleLimparFormulario}
                className="flex items-center gap-2 px-5 py-2.5 border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition font-medium"
              >
                <RefreshCw className="w-4 h-4" />
                Limpar
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="flex items-center gap-2 px-5 py-2.5 border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition font-medium"
              >
                <Printer className="w-4 h-4" />
                Imprimir
              </button>
              <button
                type="button"
                onClick={gerarPDF}
                className="flex items-center gap-2 px-5 py-2.5 border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition font-medium"
              >
                <FileSpreadsheet className="w-4 h-4" />
                PDF
              </button>
              <Link to="/conciliacao" className="flex items-center gap-2 px-5 py-2.5 border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition font-medium">
                <X className="w-4 h-4" />
                Cancelar
              </Link>
            </div>
          </div>
        </div>

        {/* Alertas */}
        {alert && <Alert type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

        {xmlBatchDrafts.length > 0 && (
          <div className="mb-5 rounded-2xl border border-sky-200 bg-sky-50/80 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold text-sky-900">Importação em massa preparada</h3>
                <p className="mt-1 text-sm text-sky-800">
                  {xmlBatchDrafts.length} arquivo(s) aguardando gravação. Cada XML criará uma conciliação e manterá suas próprias guias vinculadas.
                </p>
              </div>
              <button type="button" onClick={() => { setXmlBatchDrafts([]); setXmlBatchResults([]); setGuiasParaImportar(null) }} className="rounded-lg border border-sky-300 bg-white px-3 py-2 text-xs font-semibold text-sky-800 hover:bg-sky-100">
                Remover seleção
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
              <div className="rounded-xl bg-white p-3"><span className="block text-xs text-gray-500">Arquivos</span><strong className="text-xl text-gray-900">{xmlBatchDrafts.length}</strong></div>
              <div className="rounded-xl bg-white p-3"><span className="block text-xs text-gray-500">Guias TISS</span><strong className="text-xl text-gray-900">{xmlBatchDrafts.reduce((sum, item) => sum + Number(item.qtdGuias || 0), 0)}</strong></div>
              <div className="col-span-2 rounded-xl bg-white p-3 md:col-span-1"><span className="block text-xs text-gray-500">Valor total apresentado</span><strong className="text-lg text-emerald-700">{xmlBatchDrafts.reduce((sum, item) => sum + Number(item.valorTotal || 0), 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong></div>
              <div className="rounded-xl bg-white p-3"><span className="block text-xs text-gray-500">Arquivos com erro</span><strong className="text-xl text-rose-700">{xmlBatchDrafts.filter((item) => item.error || item.importError).length}</strong></div>
            </div>
            <div className="mt-3 space-y-2">
              {xmlBatchDrafts.map((item, index) => (
                <div key={item.fileName + index} className="rounded-xl bg-white/90 px-3 py-3 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0"><span className="block truncate font-semibold text-gray-800">{item.fileName}</span><span className="text-xs text-gray-500">ANS {item.registroANS || 'não identificado'} · {item.qtdGuias} guias</span>{item.importError && <span className="block text-xs text-rose-600">{item.importError}</span>}</div>
                    <span className="font-semibold text-gray-700">{Number(item.valorTotal || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                  </div>
                  {!item.error && (
                  <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                    <label className="text-xs font-medium text-gray-600">Número do lote / pré-nota
                      <input value={item.numeroLoteEditado ?? item.numeroLote ?? formData.pre_nota_numero} onChange={(event) => atualizarXmlBatchDraft(index, 'numeroLoteEditado', event.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 px-2 py-2 text-sm" placeholder="Número do lote" />
                    </label>
                    <label className="text-xs font-medium text-gray-600">Tipo da pré-nota
                      <select value={item.tipoPreNota ?? (inferPreNotaTypeFromXml({ numeroLote: item.numeroLote, guiaTipos: item.guiaTipos || [] }).type || formData.pre_nota_tipo)} onChange={(event) => atualizarXmlBatchDraft(index, 'tipoPreNota', event.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 px-2 py-2 text-sm">
                        <option value="">Selecionar tipo</option><option value="PS">PS</option><option value="INT">INT</option><option value="AMB">AMB</option><option value="EXA">EXA</option><option value="LIMINAR">LIMINAR</option>
                      </select>
                    </label>
                    <label className="text-xs font-medium text-gray-600">Convênio
                      <select value={item.convenioId ?? convenios.find((convenio) => String(convenio.registro_ans || '') === String(item.registroANS || ''))?.id ?? (!item.registroANS ? formData.convenio_id : '')} onChange={(event) => atualizarXmlBatchDraft(index, 'convenioId', event.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 px-2 py-2 text-sm">
                        <option value="">Selecionar convênio</option>{convenios.map((convenio) => <option key={convenio.id} value={convenio.id}>{convenio.nome}</option>)}
                      </select>
                    </label>
                    <label className="text-xs font-medium text-gray-600">Unidade
                      <select value={item.unidadeId ?? unidades.find((unidade) => unidade.cnpj && (unidade.cnpj.replace(/\D/g, '') === String(item.cnpjPrestador || item.codigoPrestador || '').replace(/\D/g, '')))?.id ?? ((!item.codigoPrestador && !item.cnpjPrestador) ? formData.unidade_id : '')} onChange={(event) => atualizarXmlBatchDraft(index, 'unidadeId', event.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 px-2 py-2 text-sm">
                        <option value="">Selecionar unidade</option>{unidades.map((unidade) => <option key={unidade.id} value={unidade.id}>{unidade.nome}</option>)}
                      </select>
                    </label>
                    <label className="text-xs font-medium text-gray-600">Protocolo
                      <input value={item.protocolo ?? formData.protocolo} onChange={(event) => atualizarXmlBatchDraft(index, 'protocolo', event.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 px-2 py-2 text-sm" placeholder="Protocolo do lote" />
                    </label>
                    <label className="text-xs font-medium text-gray-600">Nota fiscal
                      <input value={item.notaFiscal ?? formData.nota_fiscal} onChange={(event) => atualizarXmlBatchDraft(index, 'notaFiscal', event.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 px-2 py-2 text-sm" placeholder="NF" />
                    </label>
                    <label className="text-xs font-medium text-gray-600">Data de apresentação
                      <input type="date" value={item.dataApresentacao ?? item.dataTransacao ?? formData.data_apresentacao} onChange={(event) => atualizarXmlBatchDraft(index, 'dataApresentacao', event.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 px-2 py-2 text-sm" />
                    </label>
                    <label className="text-xs font-medium text-gray-600">Competência
                      <input type="month" value={item.competencia ?? (item.dataTransacao ? item.dataTransacao.slice(0, 7) : (formData.competencia_ano && formData.competencia_mes ? formData.competencia_ano + '-' + formData.competencia_mes : ''))} onChange={(event) => atualizarXmlBatchDraft(index, 'competencia', event.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 px-2 py-2 text-sm" />
                    </label>
                    <label className="text-xs font-medium text-gray-600">Previsão de pagamento
                      <input type="date" value={item.dataPrevisaoPagamento ?? formData.data_previsao_pagamento} onChange={(event) => atualizarXmlBatchDraft(index, 'dataPrevisaoPagamento', event.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 px-2 py-2 text-sm" />
                    </label>
                    <label className="text-xs font-medium text-gray-600 md:col-span-2 xl:col-span-3">Observações
                      <textarea rows={2} value={item.observacoes ?? formData.observacoes} onChange={(event) => atualizarXmlBatchDraft(index, 'observacoes', event.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 px-2 py-2 text-sm" placeholder="Observações exclusivas desta conciliação" />
                    </label>
                  </div>
                  )}

                </div>
              ))}
            </div>
            {xmlBatchResults.length > 0 && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-white p-3">
                <p className="mb-2 text-sm font-semibold text-emerald-800">{xmlBatchResults.length} lote(s) gravado(s)</p>
                {xmlBatchResults.map((item) => <p key={item.conciliacaoId} className="text-xs text-gray-600">{item.fileName} · {item.numeroLote} · {item.guias} guias · {item.conciliacaoId}</p>)}
              </div>
            )}
          </div>
        )}

        {xmlBatchResults.length > 0 && xmlBatchDrafts.length === 0 && (
          <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            {xmlBatchResults.length} conciliação(ões) importada(s) com sucesso. Redirecionando para a listagem...
          </div>
        )}

        {/* Resumo da Importação */}
        <ResumoImportacao 
          qtdGuias={guiasPreviewCount}
          valorTotal={totalValor}
          convenioNome={convenios.find(c => c.id === formData.convenio_id)?.nome}
          unidadeNome={unidades.find(u => u.id === formData.unidade_id)?.nome}
        />

        {/* Info Box Moderno */}
        <InfoBox title="Importação Inteligente de XML TISS e PDF Solus">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="flex items-start gap-2">
              <Shield className="w-4 h-4 text-sky-600 mt-0.5" />
              <span>Suporte para <strong>guiaResumoInternacao</strong> e <strong>guiaSP-SADT</strong></span>
            </div>
            <div className="flex items-start gap-2">
              <Database className="w-4 h-4 text-sky-600 mt-0.5" />
              <span>Busca automática de convênio pelo <strong>registroANS</strong></span>
            </div>
            <div className="flex items-start gap-2">
              <Building2 className="w-4 h-4 text-sky-600 mt-0.5" />
              <span>Identificação automática da unidade pelo <strong>CNPJ</strong></span>
            </div>
            <div className="flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-sky-600 mt-0.5" />
              <span>Criação automática de convênios não cadastrados no fluxo XML</span>
            </div>
            <div className="flex items-start gap-2 md:col-span-2">
              <FileSearch className="w-4 h-4 text-violet-600 mt-0.5" />
              <span>PDF Solus cria <strong>faturamento externo/importado</strong>, preserva o arquivo original e mantém o pagamento pendente até existir evidência de baixa.</span>
            </div>
          </div>
        </InfoBox>

        {/* Buscando Convênio/Unidade */}
        {buscandoConvenio && (
          <div className="mb-4 p-4 bg-sky-50 border border-sky-200 rounded-xl flex items-center gap-3">
            <div className="w-5 h-5 border-2 border-sky-600 border-t-transparent rounded-full animate-spin" />
            <span className="text-sm text-sky-700">Processando importação e identificando convênio/unidade...</span>
          </div>
        )}

        {/* Formulário Moderno */}
        <div id="print-conteudo">
          <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-xl overflow-hidden">
            <div className="p-6 bg-gradient-to-r from-gray-50 to-white border-b border-gray-100">
              <h2 className="text-xl font-bold text-gray-900 flex items-center gap-3">
                <div className="p-2 bg-gradient-to-r from-sky-500 to-indigo-500 rounded-xl shadow-md">
                  <FileText className="w-5 h-5 text-white" />
                </div>
                Dados da Conciliação
              </h2>
            </div>

            <div className="p-6 space-y-6">
              {/* Linha 1: Pré-Nota, Convênio, Unidade */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Pré-Nota <span className="text-red-500">*</span>
                  </label>
                  <div className="flex gap-2">
                    <select 
                      value={formData.pre_nota_tipo} 
                      onChange={(e) => handleInputChange('pre_nota_tipo', e.target.value)} 
                      className="w-32 px-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 bg-gray-50"
                    >
                      <option value="">Selecione</option>
                      <option value="PS">PS</option>
                      <option value="INT">INT</option>
                      <option value="AMB">AMB</option>
                      <option value="EXA">EXA</option>
                      <option value="LIMINAR">LIMINAR</option>
                    </select>
                    <input 
                      data-manual-id="nova-conciliacao-lote"
                      type="text" 
                      value={formData.pre_nota_numero} 
                      onChange={(e) => handleInputChange('pre_nota_numero', e.target.value)} 
                      placeholder="Ex: 12356" 
                      className={`flex-1 px-3 py-2.5 border rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition ${errors.pre_nota_numero ? 'border-red-300 bg-red-50' : 'border-gray-200'}`} 
                    />
                  </div>
                  {errors.pre_nota_numero && <p className="text-xs text-red-500 mt-1">{errors.pre_nota_numero}</p>}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Convênio <span className="text-red-500">*</span>
                  </label>
                  <select 
                    data-manual-id="nova-conciliacao-convenio"
                    value={formData.convenio_id} 
                    onChange={(e) => handleInputChange('convenio_id', e.target.value)} 
                    className={`w-full px-3 py-2.5 border rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition ${errors.convenio_id ? 'border-red-300 bg-red-50' : 'border-gray-200'}`}
                  >
                    <option value="">Selecione um convênio</option>
                    {convenios.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome}{c.registro_ans ? ` (ANS: ${c.registro_ans})` : ''}
                      </option>
                    ))}
                  </select>
                  {errors.convenio_id && <p className="text-xs text-red-500 mt-1">{errors.convenio_id}</p>}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Unidade <span className="text-red-500">*</span>
                  </label>
                  <select
                    data-manual-id="nova-conciliacao-unidade"
                    value={unidadeEstaVinculada(formData.unidade_id, unidadesDisponiveis) ? formData.unidade_id : ''}
                    onChange={(e) => handleInputChange('unidade_id', e.target.value)}
                    disabled={!vinculosCarregados || unidadesDisponiveis.length === 0}
                    className={`w-full px-3 py-2.5 border rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition disabled:bg-gray-100 disabled:text-gray-500 ${errors.unidade_id ? 'border-red-300 bg-red-50' : 'border-gray-200'}`}
                  >
                    <option value="">
                      {!formData.convenio_id ? 'Selecione o convênio primeiro'
                        : !vinculosCarregados && !vinculosUnidades.error ? 'Carregando unidades...'
                          : vinculosUnidades.error ? 'Erro ao carregar unidades'
                            : unidadesDisponiveis.length === 0 ? 'Nenhuma unidade vinculada' : 'Selecione a unidade'}
                    </option>
                    {unidadesDisponiveis.map((u) => (<option key={u.id} value={u.id}>{u.nome}</option>))}
                  </select>
                  {vinculosUnidades.error && formData.convenio_id === vinculosUnidades.convenioId &&
                    <p className="text-xs text-red-600 mt-1">{vinculosUnidades.error}</p>}
                  {vinculosCarregados && unidadesDisponiveis.length === 0 &&
                    <p className="text-xs text-amber-700 mt-1">
                      Este convênio não possui unidades ativas vinculadas. <Link to="/convenios" className="underline">Gerenciar vínculos</Link>.
                    </p>}
                  {errors.unidade_id && <p className="text-xs text-red-500 mt-1">{errors.unidade_id}</p>}
                </div>
              </div>

              {/* Linha 2: Tipo Atendimento */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Tipo Atendimento <span className="text-red-500">*</span>
                </label>
                <input 
                  type="text" 
                  value={formData.tipo_atendimento} 
                  readOnly 
                  className="w-full px-3 py-2.5 border border-gray-200 rounded-xl bg-gray-50 text-gray-600" 
                />
              </div>

              {/* Linha 3: Nota Fiscal e Protocolo */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Nota Fiscal</label>
                  <input 
                    type="text" 
                    value={formData.nota_fiscal} 
                    onChange={(e) => handleInputChange('nota_fiscal', e.target.value)} 
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition" 
                    placeholder="NF-12345"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Protocolo</label>
                  <input 
                    data-manual-id="nova-conciliacao-protocolo"
                    type="text" 
                    value={formData.protocolo} 
                    onChange={(e) => handleInputChange('protocolo', e.target.value)} 
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition" 
                    placeholder="PROTO-123"
                  />
                </div>
              </div>

              <ConciliacaoWebserviceAssist
                convenioId={formData.convenio_id}
                unidadeId={formData.unidade_id}
                preNota={buildConciliationLot(formData.pre_nota_tipo, formData.pre_nota_numero)}
                protocolo={formData.protocolo}
                onApply={aplicarDadosWebservice}
              />

              {/* Linha 4: Competência e Ano */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Mês Competência</label>
                  <select 
                    data-manual-id="nova-conciliacao-competencia-mes"
                    value={formData.competencia_mes} 
                    onChange={(e) => handleInputChange('competencia_mes', e.target.value)} 
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                  >
                    <option value="">Selecione</option>
                    {meses.map((m) => (<option key={m.value} value={m.value}>{m.label}</option>))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Ano Competência</label>
                  <select 
                    data-manual-id="nova-conciliacao-competencia-ano"
                    value={formData.competencia_ano} 
                    onChange={(e) => handleInputChange('competencia_ano', e.target.value)} 
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                  >
                    <option value="">Selecione</option>
                    {anos.map((ano) => (<option key={ano} value={ano}>{ano}</option>))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Ano Referência</label>
                  <select 
                    value={formData.ano} 
                    onChange={(e) => handleInputChange('ano', e.target.value)} 
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                  >
                    <option value="">Selecione</option>
                    {anos.map((ano) => (<option key={ano} value={ano}>{ano}</option>))}
                  </select>
                </div>
              </div>

              {/* Linha 5: Qtd Contas e Valor */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Quantidade de Contas <span className="text-red-500">*</span>
                  </label>
                  <input 
                    type="number" 
                    min="1" 
                    value={formData.qtd_contas} 
                    onChange={(e) => handleInputChange('qtd_contas', e.target.value)} 
                    className={`w-full px-3 py-2.5 border rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition ${errors.qtd_contas ? 'border-red-300 bg-red-50' : 'border-gray-200'}`}
                    placeholder="Ex: 150"
                  />
                  {errors.qtd_contas && <p className="text-xs text-red-500 mt-1">{errors.qtd_contas}</p>}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Valor Apresentado <span className="text-red-500">*</span>
                  </label>
                  <input 
                    data-manual-id="nova-conciliacao-valor"
                    type="text" 
                    value={formData.valor_apresentado} 
                    onChange={(e) => handleValorChange(e.target.value)} 
                    placeholder="Ex: 1250.00" 
                    className={`w-full px-3 py-2.5 border rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition ${errors.valor_apresentado ? 'border-red-300 bg-red-50' : 'border-gray-200'}`}
                  />
                  {valorFormatado && <p className="text-xs text-emerald-600 mt-1">Formatado: {valorFormatado}</p>}
                  {errors.valor_apresentado && <p className="text-xs text-red-500 mt-1">{errors.valor_apresentado}</p>}
                </div>
              </div>

              {/* Linha 6: Datas */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Data Apresentação <span className="text-red-500">*</span>
                  </label>
                  <input 
                    type="date" 
                    value={formData.data_apresentacao} 
                    onChange={(e) => handleInputChange('data_apresentacao', e.target.value)} 
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition" 
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Previsão de Pagamento</label>
                  <input 
                    type="date" 
                    value={formData.data_previsao_pagamento} 
                    onChange={(e) => handleInputChange('data_previsao_pagamento', e.target.value)} 
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition" 
                  />
                  {Number(convenios.find((item) => item.id === formData.convenio_id)?.prazo_pagamento_dias || 0) > 0 && (
                    <p className="mt-1 text-xs text-violet-600">
                      Calculada automaticamente pelo prazo do convênio: {convenios.find((item) => item.id === formData.convenio_id)?.prazo_pagamento_dias} dias após a apresentação.
                    </p>
                  )}
                </div>
              </div>

              {/* Observações */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Observações</label>
                <textarea 
                  rows={3} 
                  value={formData.observacoes} 
                  onChange={(e) => handleInputChange('observacoes', e.target.value)} 
                  className="w-full px-3 py-2.5 border border-gray-200 rounded-xl resize-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition" 
                  placeholder="Informações adicionais sobre esta conciliação..."
                />
              </div>
            </div>

            {/* Footer do Formulário */}
            <div className="p-6 bg-gradient-to-r from-gray-50 to-white border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-sm text-gray-500 flex items-center gap-2">
                <Shield className="w-4 h-4 text-sky-500" />
                Campos marcados com <span className="text-red-500 font-semibold">*</span> são obrigatórios
              </div>
              <button 
                data-manual-id="nova-conciliacao-salvar"
                type="submit" 
                disabled={loading} 
                className="w-full sm:w-auto px-8 py-3 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl hover:from-sky-600 hover:to-indigo-600 disabled:opacity-50 flex items-center justify-center gap-2 transition shadow-md font-semibold"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Salvando...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    {xmlBatchDrafts.length ? `Salvar ${xmlBatchDrafts.length} conciliação(ões)` : 'Salvar Conciliação'}
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Modais de importação */}
      <ModalImportarXML isOpen={showModalXML} onClose={() => setShowModalXML(false)} onPreview={handlePreviewXMLSingle} onPreviewBatch={handlePreviewXMLBatch} />
      <ModalImportarPdfSolus isOpen={showModalPdfSolus} onClose={() => setShowModalPdfSolus(false)} onConfirm={handlePreviewPdfSolus} />
    </div>
  )
}
