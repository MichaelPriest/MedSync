import { integracaoTissService } from '../../services/integracaoTissService'
import { filtrarRecursosPendentesEnvioTiss } from '../../utils/recursoEnvioTiss'
import { descricaoProcedimentoRecurso, descricaoProcedimentoSalvo } from '../../utils/recursoDescricoes'
import { swalConfirmText } from '../../lib/swal'
// =============================================
// Recursos.jsx - COMPLETO COM TODOS OS COMPONENTES
// =============================================

import { useState, useEffect, useRef, useMemo } from 'react'
import { useParams, useNavigate, Link, useLocation } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import BatchRecursoModule from '../../components/recursos/BatchRecursoModule'
import AuditoriaGlosaContrato from '../../components/recursos/AuditoriaGlosaContrato'
import { recalcularRecursosConciliacao } from '../../services/conciliacaoFinanceiroService'
import {
  ClinicLoading, ClinicMetricCard, ClinicPage, ClinicPageHeader, ClinicStatusBadge,
  clinicSecondaryButtonClass,
} from '../../components/clinica/ClinicUI'
import { ClinicTabs } from '../../components/clinica/ClinicOverlay'

// ÍCONES DO LUCIDE-REACT - COMPLETO
import { Save, ArrowLeft, Check, Loader, AlertCircle, X, Eye, ChevronDown, ChevronRight, Hash, User, Clock, Package, Plus, RefreshCw, Trash2, Link as LinkIcon, Smartphone, Shield, Target, TrendingUp, HelpCircle, List, Database, CheckSquare, Square, Unlock, Lock, Copy, FileCheck, Search, Info, AlertTriangle, Edit3, ClipboardList, ChevronUp, Menu, ArrowRight, Filter, Download, FileArchive, FileX, FileCheck2, Clipboard, Scale, PieChart as LucidePieChart, Activity, Award, Percent, Wallet, Layers, TrendingDown, XCircle, CheckCircle as CheckCircleIcon, Users, // ========== ADICIONAR ESTES ==========
  FileSpreadsheet, // Para exportação CSV/Excel
  ArrowUpDown, // Para ordenação na tabela
} from 'lucide-react'
import { DocumentoClinicoIcon as FileText, FinanceiroClinicoIcon as DollarSign, AgendaClinicaIcon as Calendar, ImportarDemonstrativoIcon as Upload, ImportarDemonstrativoIcon as FileUp, UnidadeClinicaIcon as Building2, NotaFiscalIcon as Receipt, RelatorioClinicoIcon as BarChart3 } from '../../components/layout/MedSyncCoreIcons'
import { ConvenioCardIcon as CreditCard, GuiaFaturamentoIcon as FileCode, GlosaGuiaIcon as FileWarning, GlosaGuiaIcon } from '../../components/layout/MedSyncTissIcons'

// GRÁFICOS
import {
  BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip,
  Legend, ResponsiveContainer, ComposedChart, Line, AreaChart, Area
} from 'recharts'

// EXPORTAÇÃO
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import * as XLSX from 'xlsx'

const COLORS = ['#8B5CF6', '#EF4444', '#10B981', '#F59E0B', '#3B82F6', '#EC4899', '#06B6D4', '#84CC16', '#F97316', '#6366F1']

// =============================================
// UTILITÁRIOS
// =============================================
const formatarMoeda = (valor) => `R$ ${(Number(valor) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
const formatarDataRelatorio = (data) => {
  if (!data) return 'N/A'
  const d = new Date(data)
  return d.toLocaleDateString('pt-BR')
}
const normalizarValorRelatorio = (valor) => {
  if (valor === null || valor === undefined || valor === '') return 'N/A'
  if (typeof valor === 'string' || typeof valor === 'number' || typeof valor === 'boolean') return String(valor)
  if (Array.isArray(valor)) return valor.map(normalizarValorRelatorio).filter(v => v && v !== 'N/A').join(', ') || 'N/A'
  if (typeof valor === 'object') {
    const candidato = valor.numero || valor.nome || valor.descricao || valor.label || valor.url_arquivo || valor.url
    return candidato ? String(candidato) : JSON.stringify(valor)
  }
  return String(valor)
}

// =============================================
// UTILITÁRIOS PARA XML COM NAMESPACES
// =============================================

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
  return target?.textContent?.trim() || ''
}

const extractNumberCorrigido = (element, tagName) => {
  let text = extractText(element, tagName)
  if (!text) return 0
  text = text.trim()
  if (text.includes(',')) {
    text = text.replace(/\./g, '')
    text = text.replace(',', '.')
  }
  const parsed = parseFloat(text)
  return isNaN(parsed) ? 0 : parsed
}

// =============================================
// COMPONENTE: UploadXMLRecurso (Parser Completo)
// =============================================
const UploadXMLRecurso = ({ conciliacaoId, tenantId, conciliacao, onProcessado }) => {
  const [uploading, setUploading] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [preview, setPreview] = useState(null)
  const [showPreview, setShowPreview] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const fileInputRef = useRef(null)

  const parseXMLRecurso = (xmlText) => {
    const parser = new DOMParser()
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml')
    
    const parserError = xmlDoc.querySelector('parsererror')
    if (parserError) throw new Error('XML inválido ou mal formatado')

    const tipoTransacao = extractText(xmlDoc, 'tipoTransacao')
    if (tipoTransacao !== 'RECURSO_GLOSA') {
      throw new Error(`XML não é do tipo RECURSO_GLOSA. Tipo: ${tipoTransacao || 'NÃO IDENTIFICADO'}`)
    }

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

    const prestadorParaOperadora = getElementByTagNameIgnoreNS(xmlDoc, 'prestadorParaOperadora') || xmlDoc
    let recursoGlosa = getElementByTagNameIgnoreNS(prestadorParaOperadora, 'recursoGlosa')
    if (!recursoGlosa) recursoGlosa = getElementByTagNameIgnoreNS(xmlDoc, 'recursoGlosa')
    
    const guiaRecursoGlosa = getElementByTagNameIgnoreNS(recursoGlosa, 'guiaRecursoGlosa') || recursoGlosa
    const numeroProtocoloOrigem = extractText(guiaRecursoGlosa, 'numeroProtocolo')
    const dataRecurso = extractText(guiaRecursoGlosa, 'dataRecurso')
    const valorTotalRecursado = extractNumberCorrigido(guiaRecursoGlosa, 'valorTotalRecursado')
    const numeroLote = extractText(guiaRecursoGlosa, 'numeroLote')

    const opcaoRecurso = getElementByTagNameIgnoreNS(guiaRecursoGlosa, 'opcaoRecurso') || guiaRecursoGlosa
    const recursoGuias = getElementsByTagNameIgnoreNS(opcaoRecurso, 'recursoGuia')
    
    const recursos = []
    
    for (const recursoGuia of recursoGuias) {
      const numeroGuiaOrigem = extractText(recursoGuia, 'numeroGuiaOrigem')
      const numeroGuiaOperadora = extractText(recursoGuia, 'numeroGuiaOperadora')
      const senha = extractText(recursoGuia, 'senha')
      
      const opcaoRecursoGuia = getElementByTagNameIgnoreNS(recursoGuia, 'opcaoRecursoGuia') || recursoGuia
      const itensGuia = getElementsByTagNameIgnoreNS(opcaoRecursoGuia, 'itensGuia')
      
      for (const item of itensGuia) {
        const sequencialItem = extractText(item, 'sequencialItem')
        const dataInicio = extractText(item, 'dataInicio')
        
        const procRecurso = getElementByTagNameIgnoreNS(item, 'procRecurso') || item
        const codigoTabela = extractText(procRecurso, 'codigoTabela')
        const codigoProcedimento = extractText(procRecurso, 'codigoProcedimento')
        const descricaoProcedimento = extractText(procRecurso, 'descricaoProcedimento')
        
        const codGlosaItem = extractText(item, 'codGlosaItem')
        const valorRecursado = extractNumberCorrigido(item, 'valorRecursado')
        const justificativaItem = extractText(item, 'justificativaItem')
        
        recursos.push({
          numeroGuiaOrigem,
          numeroGuiaOperadora,
          senha,
          sequencialItem,
          dataInicio,
          codigoTabela,
          codigoProcedimento,
          descricaoProcedimento,
          codGlosaItem,
          valorRecursado,
          justificativaItem
        })
      }
    }
    
    return {
      sequencialTransacao,
      dataRegistroTransacao,
      horaRegistroTransacao,
      codigoPrestadorNaOperadora,
      registroANS,
      numeroProtocoloOrigem,
      dataRecurso,
      valorTotalRecursado,
      numeroLote,
      recursos,
      totalRecursos: recursos.length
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
      const dados = parseXMLRecurso(text)
      setPreview(dados)
      setShowPreview(true)
    } catch (error) {
      console.error('Erro ao processar XML:', error)
      notify.error(`Erro: ${error.message}`)
    } finally {
      setUploading(false)
    }
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    setDragOver(true)
  }

  const handleDragLeave = (e) => {
    e.preventDefault()
    setDragOver(false)
  }

  const handleDrop = async (e) => {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files[0]
    if (file && file.name.toLowerCase().endsWith('.xml')) {
      const fakeEvent = { target: { files: [file] } }
      await handleFileSelect(fakeEvent)
    } else {
      notify.error('Arraste apenas arquivos XML')
    }
  }

  const handleConfirmarImportacao = async () => {
    if (!preview || preview.recursos.length === 0) {
      notify.error('Nenhum recurso para importar')
      return
    }

    setProcessing(true)
    try {
      let recursosInseridos = 0
      let valorTotal = 0
      const guiasIdsParaBaixa = new Set()
      const glosasIdsParaBaixa = new Set()

      // Relaciona os números informados no XML às guias da conciliação. Além de
      // manter a rastreabilidade do recurso, isso permite retirar imediatamente da
      // fila de pendências as guias que já estão sendo enviadas à operadora.
      const { data: guiasDaConciliacao, error: guiasError } = await supabase
        .from('guias_tiss')
        .select('id, numero_guia_prestador, numero_guia_operadora')
        .eq('conciliacao_id', conciliacaoId)

      if (guiasError) throw guiasError

      const normalizarNumeroGuia = (numero) => String(numero || '').trim()
      const guiasPorNumero = new Map()

      for (const guia of guiasDaConciliacao || []) {
        const numeros = [guia.numero_guia_prestador, guia.numero_guia_operadora]
        for (const numero of numeros) {
          const numeroNormalizado = normalizarNumeroGuia(numero)
          if (numeroNormalizado) guiasPorNumero.set(numeroNormalizado, guia)
        }
      }

      const guiasEncontradasIds = [...new Set(
        preview.recursos
          .map((recurso) => guiasPorNumero.get(normalizarNumeroGuia(recurso.numeroGuiaOrigem))
            || guiasPorNumero.get(normalizarNumeroGuia(recurso.numeroGuiaOperadora)))
          .filter(Boolean)
          .map((guia) => guia.id)
      )]

      let glosasDasGuias = []
      if (guiasEncontradasIds.length > 0) {
        const { data, error } = await supabase
          .from('glosas')
          .select('id, guia_tiss_id, codigo_glosa, possui_recurso, metadata')
          .eq('conciliacao_id', conciliacaoId)
          .in('guia_tiss_id', guiasEncontradasIds)

        if (error) throw error
        glosasDasGuias = data || []
      }

      for (const recurso of preview.recursos) {
        const guiaEncontrada = guiasPorNumero.get(normalizarNumeroGuia(recurso.numeroGuiaOrigem))
          || guiasPorNumero.get(normalizarNumeroGuia(recurso.numeroGuiaOperadora))
        const glosasDaGuia = guiaEncontrada
          ? glosasDasGuias.filter((glosa) => glosa.guia_tiss_id === guiaEncontrada.id && !glosasIdsParaBaixa.has(glosa.id))
          : []
        const glosaEncontrada = glosasDaGuia.find((glosa) =>
          recurso.sequencialItem
          && String(glosa.metadata?.sequencial_item || '') === String(recurso.sequencialItem)
        ) || glosasDaGuia.find((glosa) =>
          recurso.codGlosaItem && String(glosa.codigo_glosa) === String(recurso.codGlosaItem)
        ) || glosasDaGuia[0]

        if (guiaEncontrada) guiasIdsParaBaixa.add(guiaEncontrada.id)
        if (glosaEncontrada) glosasIdsParaBaixa.add(glosaEncontrada.id)

        const recursoData = {
          tenant_id: tenantId,
          conciliacao_id: conciliacaoId,
          glosa_id: glosaEncontrada?.id || null,
          guia_tiss_id: guiaEncontrada?.id || glosaEncontrada?.guia_tiss_id || null,
          unidade_id: conciliacao?.unidade_id,
          numero_protocolo: null,
          numero_protocolo_origem: conciliacao?.protocolo || conciliacao?.numero_protocolo || preview.numeroProtocoloOrigem || null,
          data_abertura: recurso.dataInicio || preview.dataRecurso || new Date().toISOString().split('T')[0],
          valor_solicitado: recurso.valorRecursado,
          valor_deferido: 0,
          status: 'aberto',
          justificativa: recurso.justificativaItem,
          metadata: {
            origem: 'XML_RECURSO_GLOSA',
            sequencial_transacao: preview.sequencialTransacao,
            codigo_prestador: preview.codigoPrestadorNaOperadora,
            registro_ans: preview.registroANS,
            numero_guia_origem: recurso.numeroGuiaOrigem,
            numero_guia_operadora: recurso.numeroGuiaOperadora,
            senha: recurso.senha,
            sequencial_item: recurso.sequencialItem,
            cod_glosa: recurso.codGlosaItem,
            descricao_procedimento: recurso.descricaoProcedimento,
            codigo_tabela: recurso.codigoTabela,
            codigo_procedimento: recurso.codigoProcedimento
          }
        }

        const { error } = await supabase.from('recursos').insert(recursoData)
        if (error) throw error

        recursosInseridos++
        valorTotal += recurso.valorRecursado
      }

      if (glosasIdsParaBaixa.size > 0) {
        const { error } = await supabase
          .from('glosas')
          .update({ possui_recurso: true, status: 'em_recurso' })
          .in('id', [...glosasIdsParaBaixa])

        if (error) throw error
      }

      if (guiasIdsParaBaixa.size > 0) {
        const { error } = await supabase
          .from('guias_tiss')
          .update({ status_conciliacao: 'em_recurso' })
          .in('id', [...guiasIdsParaBaixa])

        if (error) throw error
      }

      if (valorTotal > 0) {
        await recalcularRecursosConciliacao(supabase, conciliacaoId)
      }

      const resumoBaixa = guiasIdsParaBaixa.size > 0
        ? ` ${guiasIdsParaBaixa.size} guia(s) marcada(s) como em recurso.`
        : ' Nenhuma guia correspondente foi encontrada nesta conciliação.'
      notify.success(`${recursosInseridos} recurso(s) importado(s)! Total: R$ ${valorTotal.toFixed(2)}.${resumoBaixa}`)
      
      setShowPreview(false)
      setPreview(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      onProcessado()
    } catch (error) {
      console.error('Erro:', error)
      notify.error(`Erro ao importar: ${error.message}`)
    } finally {
      setProcessing(false)
    }
  }

  return (
    <div className="mb-4">
      <div 
        className={`bg-gradient-to-r from-purple-50 to-pink-50 border-2 rounded-lg p-4 transition-all ${
          dragOver ? 'border-purple-500 bg-purple-100' : 'border-purple-200'
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="p-2 bg-purple-100 rounded-lg self-start">
            <FileUp className="w-5 h-5 text-purple-600" />
          </div>
          <div className="flex-1">
            <h3 className="font-medium text-gray-900">Importar XML de Recurso</h3>
            <p className="text-xs text-gray-600">
              Upload do arquivo RECURSO_GLOSA (Padrão ANS TISS) ou arraste o arquivo aqui
            </p>
          </div>
          <input 
            ref={fileInputRef} 
            type="file" 
            accept=".xml" 
            onChange={handleFileSelect} 
            className="hidden" 
            id="xml-recurso-upload" 
          />
          <label 
            htmlFor="xml-recurso-upload" 
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-sm text-white hover:bg-purple-700 sm:w-auto"
          >
            <Upload className="w-4 h-4" />
            {uploading ? 'Processando...' : 'Selecionar XML'}
          </label>
        </div>
      </div>

      {showPreview && preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4">
          <div className="flex max-h-[calc(100dvh-1rem)] w-full flex-col overflow-hidden rounded-xl bg-white shadow-2xl sm:max-h-[85vh] sm:max-w-3xl">
            <div className="flex shrink-0 items-start justify-between gap-3 border-b bg-purple-50 p-3 sm:p-4">
              <div className="min-w-0">
                <h3 className="font-bold text-gray-900">Confirmar Importação</h3>
                <p className="break-words text-xs text-gray-600">
                  Protocolo do faturamento/origem: {preview.numeroProtocoloOrigem || 'Não identificado'} | Itens: {preview.totalRecursos} | 
                  Valor: R$ {preview.valorTotalRecursado.toFixed(2)}
                </p>
              </div>
              <button 
                onClick={() => setShowPreview(false)} 
                className="p-1 hover:bg-white/50 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="flex-1 space-y-4 overflow-y-auto p-3 sm:p-4">
              <div className="bg-gray-50 rounded-lg p-3">
                <h4 className="font-medium text-sm mb-2">Dados da Transação</h4>
                <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                  <div><span className="text-gray-500">Sequencial:</span> {preview.sequencialTransacao}</div>
                  <div><span className="text-gray-500">Data/Hora:</span> {preview.dataRegistroTransacao} {preview.horaRegistroTransacao}</div>
                  <div><span className="text-gray-500">Prestador:</span> {preview.codigoPrestadorNaOperadora}</div>
                  <div><span className="text-gray-500">Registro ANS:</span> {preview.registroANS}</div>
                </div>
              </div>

              <div className="space-y-3 max-h-96 overflow-y-auto">
                {preview.recursos.map((recurso, idx) => (
                  <div key={idx} className="border rounded-lg p-3 bg-white">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="font-mono text-sm font-medium">Guia: {recurso.numeroGuiaOrigem}</p>
                        <p className="text-xs text-gray-600">Senha: {recurso.senha} | Seq: {recurso.sequencialItem}</p>
                        <p className="text-sm mt-1">{recurso.descricaoProcedimento}</p>
                        <p className="text-xs text-gray-500 mt-1">Cód. Glosa: {recurso.codGlosaItem}</p>
                        <p className="text-xs text-gray-600 mt-1 line-clamp-2">Justificativa: {recurso.justificativaItem}</p>
                      </div>
                      <div className="text-left sm:text-right">
                        <p className="font-bold text-purple-600">R$ {recurso.valorRecursado.toFixed(2)}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex shrink-0 flex-col-reverse gap-2 border-t bg-gray-50 p-3 sm:flex-row sm:justify-end sm:p-4">
              <button 
                onClick={() => setShowPreview(false)} 
                className="w-full rounded-lg border px-4 py-2 text-sm sm:w-auto"
              >
                Cancelar
              </button>
              <button 
                onClick={handleConfirmarImportacao} 
                disabled={processing} 
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-sm text-white sm:w-auto"
              >
                {processing ? <Loader className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                Confirmar Importação
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: SidebarGuiasComGlosa
// =============================================
const SidebarGuiasComGlosa = ({ 
  itensDisponiveis = [], 
  indiceAtual = 0, 
  onIrParaItem,
  sidebarCollapsed,
  setSidebarCollapsed
}) => {
  const [searchTerm, setSearchTerm] = useState('')
  const [expandedGuias, setExpandedGuias] = useState({})
  const [isCollapsed, setIsCollapsed] = useState(sidebarCollapsed !== undefined ? sidebarCollapsed : false)

  const toggleSidebar = () => {
    const newState = !isCollapsed
    setIsCollapsed(newState)
    if (setSidebarCollapsed) setSidebarCollapsed(newState)
  }

  const toggleGuiaExpandida = (numeroGuia) => {
    setExpandedGuias(prev => ({
      ...prev,
      [numeroGuia]: !prev[numeroGuia]
    }))
  }

  const guiasAgrupadas = useMemo(() => {
    const guiasMap = new Map()
    
    for (const item of itensDisponiveis) {
      const numeroGuia = item.numeroGuia || 'SEM GUIA'
      if (!guiasMap.has(numeroGuia)) {
        guiasMap.set(numeroGuia, {
          numeroGuia: numeroGuia,
          numeroGuiaOperadora: item.numeroGuiaOperadora || '',
          senha: item.senha || '',
          beneficiario: item.beneficiario || '',
          itens: [],
          totalValor: 0
        })
      }
      const guia = guiasMap.get(numeroGuia)
      guia.itens.push(item)
      guia.totalValor += item.valor || 0
    }
    
    return Array.from(guiasMap.values())
  }, [itensDisponiveis])

  const guiasFiltradas = searchTerm === '' 
    ? guiasAgrupadas 
    : guiasAgrupadas.filter(guia => 
        guia.numeroGuia?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        guia.beneficiario?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        guia.itens.some(item => 
          item.descricao_procedimento?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          item.codigo_glosa?.includes(searchTerm)
        )
      )

  const totalGlosaGeral = guiasAgrupadas.reduce((sum, g) => sum + g.totalValor, 0)
  const totalItens = itensDisponiveis.length

  return (
    <div className={`overflow-hidden rounded-lg border bg-white transition-all duration-300 lg:sticky lg:top-20 ${isCollapsed ? 'shadow-sm' : ''}`}>
      <button 
        onClick={toggleSidebar}
        className="w-full px-4 py-3 bg-gradient-to-r from-purple-50 to-indigo-50 border-b flex items-center justify-between hover:bg-purple-100 transition"
      >
        <div className="flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-purple-600" />
          <h3 className="font-medium text-sm">Guias com Glosa</h3>
          <span className="px-1.5 py-0.5 bg-purple-200 text-purple-800 text-xs rounded-full">
            {guiasAgrupadas.length}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-red-500">
            R$ {totalGlosaGeral.toFixed(2)}
          </span>
          <span className="text-xs text-gray-400">
            ({totalItens} itens)
          </span>
          {isCollapsed ? <ChevronDown className="w-4 h-4 text-gray-500" /> : <ChevronUp className="w-4 h-4 text-gray-500" />}
        </div>
      </button>

      {!isCollapsed && (
        <div className="p-3">
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar por guia, procedimento..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs border rounded-lg focus:ring-1 focus:ring-purple-500"
            />
          </div>
          
          <div className="space-y-3 max-h-[calc(100vh-480px)] overflow-y-auto pr-1">
            {guiasFiltradas.length === 0 ? (
              <div className="text-center py-6">
                <p className="text-xs text-gray-500">Nenhuma guia disponível</p>
              </div>
            ) : (
              guiasFiltradas.map((guia, index) => {
                const isCurrent = index === indiceAtual
                const isExpanded = expandedGuias[guia.numeroGuia] || isCurrent
                const totalValor = guia.totalValor
                
                return (
                  <div 
                    key={guia.numeroGuia} 
                    className={`border rounded-lg overflow-hidden transition ${isCurrent ? 'ring-2 ring-purple-400' : ''}`}
                  >
                    <div 
                      className={`p-2.5 cursor-pointer hover:bg-gray-50 ${isCurrent ? 'bg-purple-50' : 'bg-white'}`}
                      onClick={() => {
                        toggleGuiaExpandida(guia.numeroGuia)
                        if (!isExpanded && onIrParaItem) onIrParaItem(index)
                      }}
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-xs text-gray-900 truncate">
                              Guia: {guia.numeroGuia}
                            </span>
                            {isCurrent && (
                              <span className="px-1 py-0.5 bg-purple-200 text-purple-800 text-[9px] rounded-full whitespace-nowrap">
                                Atual
                              </span>
                            )}
                            {guia.itens.length > 1 && (
                              <span className="px-1 py-0.5 bg-gray-200 text-gray-700 text-[9px] rounded-full whitespace-nowrap">
                                {guia.itens.length} itens
                              </span>
                            )}
                          </div>
                          {guia.beneficiario && (
                            <p className="text-[10px] text-gray-500 truncate">{guia.beneficiario}</p>
                          )}
                          <p className="text-[10px] text-gray-400 truncate">Senha: {guia.senha || '-'}</p>
                        </div>
                        <div className="text-right ml-2">
                          <p className="font-bold text-red-600 text-xs">
                            R$ {totalValor.toFixed(2)}
                          </p>
                          {isExpanded ? 
                            <ChevronDown className="w-3 h-3 text-gray-400 mx-auto" /> : 
                            <ChevronRight className="w-3 h-3 text-gray-400 mx-auto" />
                          }
                        </div>
                      </div>
                    </div>
                    
                    {isExpanded && (
                      <div className="border-t bg-gray-50 divide-y max-h-48 overflow-y-auto">
                        {guia.itens.map((item, _itemIndex) => (
                          <div 
                            key={`${guia.numeroGuia}_${item.sequencial_item}`}
                            className="p-2 hover:bg-purple-50 cursor-pointer transition"
                            onClick={() => {
                              const itemIndex = itensDisponiveis.findIndex(i => i.id === item.id)
                              if (itemIndex !== -1 && onIrParaItem) {
                                onIrParaItem(itemIndex)
                              }
                            }}
                          >
                            <div className="flex justify-between items-start">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1">
                                  <span className="text-[10px] font-medium text-gray-700">
                                    Item {item.sequencial_item || '?'}
                                  </span>
                                  {item.codigo_procedimento && (
                                    <span className="text-[9px] text-gray-500 truncate">
                                      Cód: {item.codigo_procedimento}
                                    </span>
                                  )}
                                </div>
                                {item.descricao_procedimento && (
                                  <p className="text-[10px] text-gray-600 truncate">
                                    {item.descricao_procedimento}
                                  </p>
                                )}
                                {item.codigo_glosa && (
                                  <p className="text-[9px] text-red-500 truncate">
                                    Cód. Glosa: {item.codigo_glosa}
                                    {item.descricao_glosa && ` — ${item.descricao_glosa}`}
                                  </p>
                                )}
                              </div>
                              <div className="text-right ml-2">
                                <p className="font-bold text-red-600 text-xs">
                                  R$ {item.valor?.toFixed(2) || '0,00'}
                                </p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>
          
          {guiasAgrupadas.length > 0 && (
            <div className="mt-3 pt-2 border-t">
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-500">
                  {indiceAtual + 1}/{itensDisponiveis.length} itens
                </span>
                <div className="flex gap-1">
                  <button 
                    onClick={() => {
                      if (indiceAtual > 0 && onIrParaItem) onIrParaItem(indiceAtual - 1)
                    }}
                    className="text-purple-600 hover:text-purple-700 text-xs flex items-center gap-1 disabled:opacity-50"
                    disabled={indiceAtual === 0}
                  >
                    <ArrowLeft className="w-3 h-3" />
                  </button>
                  <button 
                    onClick={() => {
                      if (indiceAtual < itensDisponiveis.length - 1 && onIrParaItem) {
                        onIrParaItem(indiceAtual + 1)
                      }
                    }}
                    className="text-purple-600 hover:text-purple-700 text-xs flex items-center gap-1 disabled:opacity-50"
                    disabled={indiceAtual >= itensDisponiveis.length - 1}
                  >
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-1 mt-1">
                <div 
                  className="bg-purple-600 h-1 rounded-full transition-all duration-300"
                  style={{ width: `${((indiceAtual + 1) / itensDisponiveis.length) * 100}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: RecursoManualForm
// =============================================
const RecursoManualForm = ({ onSubmit, saving, onCancel, glosaParaPreencher, justificativaPreenchida }) => {
  const [formData, setFormData] = useState({
    protocolo: '',
    registroANS: '',
    codigoPrestador: '',
    nomeOperadora: '',
    numeroDemonstrativo: '',
    numeroGuia: '',
    numeroGuiaOperadora: '',
    senha: '',
    sequencialItem: '1',
    codigoProcedimento: '',
    descricaoProcedimento: '',
    dataRealizacao: new Date().toISOString().split('T')[0],
    codigoTabela: '00',
    grauParticipacao: '00',
    codigoGlosa: '',
    valorGlosa: '',
    valorRecursado: '',
    justificativa: ''
  })

  const [descricaoGlosaEncontrada, setDescricaoGlosaEncontrada] = useState('')
  const [buscandoDescricao, setBuscandoDescricao] = useState(false)
  const [carregandoDados, setCarregandoDados] = useState(false)

  useEffect(() => {
    if (glosaParaPreencher) {
      const glosa = glosaParaPreencher
      const valorGlosa = glosa.valor || 0
      
      setFormData(prev => ({
        ...prev,
        codigoGlosa: glosa.codigo_glosa || '',
        valorGlosa: valorGlosa.toString(),
        valorRecursado: valorGlosa.toString(),
        justificativa: justificativaPreenchida || '',
        codigoProcedimento: glosa.metadata?.codigo_procedimento || '',
        descricaoProcedimento: descricaoProcedimentoRecurso(glosa),
        dataRealizacao: glosa.metadata?.data_realizacao || '',
        sequencialItem: glosa.metadata?.sequencial_item || glosa.sequencial_item || ''
      }))
      
      if (glosa.codigo_glosa) {
        buscarDescricaoGlosa(glosa.codigo_glosa)
      }
      
      if (glosa.guia_tiss_id) {
        carregarDadosGuia(glosa.guia_tiss_id)
      }
    }
  }, [glosaParaPreencher, justificativaPreenchida])

  const carregarDadosGuia = async (guiaId) => {
    setCarregandoDados(true)
    try {
      const { data: guia } = await supabase
        .from('guias_tiss')
        .select('*')
        .eq('id', guiaId)
        .single()
      
      if (guia) {
        setFormData(prev => ({
          ...prev,
          numeroGuia: guia.numero_guia_prestador || prev.numeroGuia,
          numeroGuiaOperadora: guia.numero_guia_operadora || prev.numeroGuiaOperadora,
          senha: guia.senha || prev.senha,
          protocolo: guia.numero_demonstrativo || prev.protocolo,
          registroANS: guia.registro_ans || prev.registroANS
        }))
      }
    } catch (error) {
      console.error('Erro ao carregar guia:', error)
    } finally {
      setCarregandoDados(false)
    }
  }

  const buscarDescricaoGlosa = async (codigo) => {
    if (!codigo || codigo.length < 2) {
      setDescricaoGlosaEncontrada('')
      return
    }
    
    setBuscandoDescricao(true)
    try {
      const { data, error } = await supabase
        .from('glosas_ans')
        .select('descricao')
        .eq('codigo', codigo)
        .maybeSingle()
      
      if (error) throw error
      
      if (data) {
        setDescricaoGlosaEncontrada(data.descricao)
      } else {
        setDescricaoGlosaEncontrada('')
      }
    } catch (error) {
      console.error('Erro ao buscar descrição:', error)
      setDescricaoGlosaEncontrada('')
    } finally {
      setBuscandoDescricao(false)
    }
  }

  const handleCodigoGlosaChange = async (e) => {
    const codigo = e.target.value
    setFormData({ ...formData, codigoGlosa: codigo })
    if (codigo && codigo.trim()) {
      await buscarDescricaoGlosa(codigo.trim())
    } else {
      setDescricaoGlosaEncontrada('')
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    
    const valorRecursado = parseFloat(String(formData.valorRecursado).replace(',', '.') || 0)
    if (isNaN(valorRecursado) || valorRecursado <= 0) {
      notify.error('Informe um valor válido para o recurso')
      return
    }
    
    if (!formData.codigoGlosa) {
      notify.error('Informe o código da glosa')
      return
    }
    
    if (!formData.justificativa) {
      notify.error('Informe a justificativa do recurso')
      return
    }
    
    onSubmit({
      ...formData,
      valorRecursado,
      descricaoGlosa: descricaoGlosaEncontrada
    })
  }

  if (carregandoDados) {
    return (
      <div className="p-8 text-center">
        <Loader className="w-8 h-8 animate-spin text-purple-600 mx-auto mb-2" />
        <p className="text-sm text-gray-500">Carregando dados da guia...</p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="border rounded-lg p-4 bg-gray-50">
        <h4 className="font-medium text-sm mb-3 flex items-center gap-2 text-gray-700">
          <FileText className="w-4 h-4" /> Dados do Demonstrativo
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
         <div>
            <label className="block text-xs font-medium mb-1">Registro ANS</label>
            <input
              type="text"
              value={formData.registroANS || ''}
              onChange={(e) => setFormData({...formData, registroANS: e.target.value})}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="Registro ANS da operadora"
            />
          </div>
        </div>
      </div>

      <div className="border rounded-lg p-4 bg-blue-50">
        <h4 className="font-medium text-sm mb-3 flex items-center gap-2 text-blue-700">
          <FileCode className="w-4 h-4" /> Dados da Guia
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1">Número da Guia</label>
            <input
              type="text"
              value={formData.numeroGuia}
              onChange={(e) => setFormData({...formData, numeroGuia: e.target.value})}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="Número da guia prestador"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Nº Guia Operadora</label>
            <input
              type="text"
              value={formData.numeroGuiaOperadora}
              onChange={(e) => setFormData({...formData, numeroGuiaOperadora: e.target.value})}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="Número da guia operadora"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Senha</label>
            <input
              type="text"
              value={formData.senha}
              onChange={(e) => setFormData({...formData, senha: e.target.value})}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="Senha da guia"
            />
          </div>
        </div>
      </div>

      <div className="border rounded-lg p-4 bg-green-50">
        <h4 className="font-medium text-sm mb-3 flex items-center gap-2 text-green-700">
          <ClipboardList className="w-4 h-4" /> Dados do Item
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1">Sequencial Item</label>
            <input
              type="text"
              value={formData.sequencialItem}
              onChange={(e) => setFormData({...formData, sequencialItem: e.target.value})}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="1"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Código do Procedimento</label>
            <input
              type="text"
              value={formData.codigoProcedimento}
              onChange={(e) => setFormData({...formData, codigoProcedimento: e.target.value})}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="Código do procedimento"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Data Realização</label>
            <input
              type="date"
              value={formData.dataRealizacao}
              onChange={(e) => setFormData({...formData, dataRealizacao: e.target.value})}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium mb-1">Descrição do Procedimento</label>
            <input
              type="text"
              value={formData.descricaoProcedimento}
              onChange={(e) => setFormData({...formData, descricaoProcedimento: e.target.value})}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="Descrição do procedimento"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium mb-1">Código Tabela</label>
              <input
                type="text"
                value={formData.codigoTabela}
                onChange={(e) => setFormData({...formData, codigoTabela: e.target.value})}
                className="w-full px-3 py-2 border rounded-lg text-sm"
                placeholder="00"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Grau Participação</label>
              <input
                type="text"
                value={formData.grauParticipacao}
                onChange={(e) => setFormData({...formData, grauParticipacao: e.target.value})}
                className="w-full px-3 py-2 border rounded-lg text-sm"
                placeholder="00"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="border rounded-lg p-4 bg-red-50">
        <h4 className="font-medium text-sm mb-3 flex items-center gap-2 text-red-700">
          <AlertCircle className="w-4 h-4" /> Dados da Glosa
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1">Código da Glosa (ANS) *</label>
            <div className="relative">
              <input
                type="text"
                value={formData.codigoGlosa}
                onChange={handleCodigoGlosaChange}
                className="w-full px-3 py-2 border rounded-lg text-sm"
                placeholder="Ex: 1705, 1814"
                required
              />
              {buscandoDescricao && <Loader className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-blue-500" />}
            </div>
            {descricaoGlosaEncontrada && (
              <div className="mt-1 p-2 bg-green-50 border border-green-200 rounded text-xs text-green-700">
                <Check className="w-3 h-3 inline mr-1" />
                {descricaoGlosaEncontrada}
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Valor da Glosa</label>
            <input
              type="text"
              value={formData.valorGlosa}
              className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-100"
              readOnly
              disabled
            />
            <p className="text-xs text-gray-400 mt-1">Valor bloqueado para alteração</p>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Valor a Recursar *</label>
            <input
              type="text"
              value={formData.valorRecursado}
              onChange={(e) => setFormData({...formData, valorRecursado: e.target.value})}
              className="w-full px-3 py-2 border rounded-lg text-sm font-medium"
              placeholder="0,00"
              required
            />
          </div>
        </div>
      </div>

      <div className="border rounded-lg p-4 bg-yellow-50">
        <h4 className="font-medium text-sm mb-3 flex items-center gap-2 text-yellow-700">
          <Edit3 className="w-4 h-4" /> Justificativa do Recurso *
        </h4>
        <textarea
          rows={4}
          value={formData.justificativa}
          onChange={(e) => setFormData({...formData, justificativa: e.target.value})}
          className="w-full px-3 py-2 border rounded-lg text-sm resize-none"
          placeholder="Informe os argumentos técnicos e legais para o recurso..."
          required
        />
        <p className="text-xs text-gray-400 mt-1">Campo obrigatório</p>
      </div>

      <div className="flex flex-col-reverse gap-2 border-t pt-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} className="w-full rounded-lg border px-4 py-2 text-sm hover:bg-gray-50 sm:w-auto">
          Cancelar
        </button>
        <button type="submit" disabled={saving} className="flex w-full items-center justify-center gap-2 rounded-lg bg-purple-600 px-5 py-2 text-sm text-white hover:bg-purple-700 disabled:opacity-50 sm:w-auto">
          <Save className="w-4 h-4" />
          {saving ? 'Salvando...' : 'Registrar Recurso'}
        </button>
      </div>
    </form>
  )
}

// =============================================
// COMPONENTE: EditarProtocoloModal
// =============================================
const EditarProtocoloModal = ({ isOpen, onClose, recurso, onSave }) => {
  const [protocolo, setProtocolo] = useState('')
  const [dataEnvio, setDataEnvio] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (recurso) {
      setProtocolo(recurso.numero_protocolo || '')
      setDataEnvio(recurso.data_envio || new Date().toISOString().split('T')[0])
    }
  }, [recurso])

  if (!isOpen || !recurso) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!protocolo.trim()) {
      notify.error('Informe o número do protocolo')
      return
    }

    setSaving(true)
    try {
      await onSave(recurso.id, {
        numero_protocolo: protocolo.trim(),
        data_envio: dataEnvio || new Date().toISOString().split('T')[0]
      })
      onClose()
    } catch (error) {
      notify.error('Erro ao salvar protocolo: ' + error.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4">
      <div className="max-h-[calc(100dvh-1rem)] w-full overflow-y-auto rounded-xl bg-white shadow-2xl sm:max-h-[90vh] sm:max-w-md">
        <div className="p-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50 flex justify-between items-center">
          <div>
            <h3 className="font-bold text-gray-900 flex items-center gap-2">
              <FileCheck className="w-5 h-5 text-blue-600" />
              Adicionar Protocolo
            </h3>
            <p className="text-sm text-gray-600">Guia: {recurso.metadata?.numero_guia_origem || recurso.numeroGuia || 'N/A'}</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/50 rounded">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Protocolo do recurso recebido da operadora *
            </label>
            <input
              type="text"
              value={protocolo}
              onChange={(e) => setProtocolo(e.target.value.toUpperCase())}
              className="w-full px-3 py-2 border rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Ex: PROTO-2024-001 ou 48753312"
              autoFocus
              required
            />
            <p className="text-xs text-gray-400 mt-1">
              Informe o protocolo recebido da operadora após o envio do XML
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Data de Envio
            </label>
            <input
              type="date"
              value={dataEnvio}
              onChange={(e) => setDataEnvio(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div className="flex flex-col-reverse gap-2 border-t pt-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className="w-full rounded-lg border px-4 py-2 text-sm hover:bg-gray-50 sm:w-auto">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 sm:w-auto">
              {saving ? <Loader className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Salvar Protocolo
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: SELETOR DE COLUNAS
// =============================================
const SeletorColunas = ({ colunas, colunasVisiveis, setColunasVisiveis, label = 'Colunas' }) => {
  const [mostrarSeletor, setMostrarSeletor] = useState(false)
  const seletorRef = useRef(null)

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (seletorRef.current && !seletorRef.current.contains(event.target)) {
        setMostrarSeletor(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const qtdVisiveis = colunas.filter(col => colunasVisiveis[col.key] !== false).length

  return (
    <div className="relative" ref={seletorRef}>
      <button
        onClick={() => setMostrarSeletor(!mostrarSeletor)}
        className="px-3 py-2 text-sm border border-gray-200 rounded-xl hover:bg-gray-50 flex items-center gap-2 transition bg-white shadow-sm"
      >
        <Layers className="w-4 h-4 text-purple-600" />
        <span>{label}</span>
        <span className="text-xs text-gray-400">({qtdVisiveis}/{colunas.length})</span>
        <ChevronDown className={`w-4 h-4 text-gray-400 transition ${mostrarSeletor ? 'rotate-180' : ''}`} />
      </button>

      {mostrarSeletor && (
        <div className="absolute right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg p-3 z-30 min-w-[220px] max-h-[350px] overflow-y-auto">
          <div className="flex items-center justify-between mb-2 pb-2 border-b border-gray-100">
            <span className="text-sm font-medium text-gray-700">Colunas</span>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  const todas = {}
                  colunas.forEach(col => { todas[col.key] = true })
                  setColunasVisiveis(todas)
                }}
                className="text-xs text-purple-600 hover:text-purple-800"
              >
                Todas
              </button>
              <button
                onClick={() => {
                  const nenhuma = {}
                  colunas.forEach(col => { nenhuma[col.key] = false })
                  setColunasVisiveis(nenhuma)
                }}
                className="text-xs text-gray-500 hover:text-gray-700"
              >
                Nenhuma
              </button>
            </div>
          </div>
          {colunas.map(col => (
            <label key={col.key} className="flex items-center gap-2 py-1.5 text-sm hover:bg-gray-50 px-2 rounded-lg cursor-pointer">
              <input
                type="checkbox"
                checked={colunasVisiveis[col.key] !== false}
                onChange={() => {
                  setColunasVisiveis(prev => ({
                    ...prev,
                    [col.key]: prev[col.key] === false ? true : false
                  }))
                }}
                className="rounded border-gray-300 text-purple-600 focus:ring-purple-500"
              />
              <span className="text-gray-700">{col.label}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: KPI CARD
// =============================================
const KpiCard = ({ title, value, change, icon: Icon, color, prefix = '', suffix = '', tooltip }) => {
  const gradients = {
    purple: 'from-purple-500 to-indigo-500',
    green: 'from-emerald-500 to-teal-500',
    red: 'from-rose-500 to-red-500',
    yellow: 'from-amber-500 to-orange-500',
    blue: 'from-blue-500 to-indigo-500',
    orange: 'from-orange-500 to-amber-500'
  }
  const gradient = gradients[color] || gradients.purple
  return (
    <div className="bg-white rounded-xl border border-gray-100 p-4 hover:shadow-lg transition-all duration-200 relative group">
      <div className="flex items-center justify-between mb-2">
        <p className="text-sm text-gray-600">{title}</p>
        <div className={`p-2 rounded-xl bg-gradient-to-r ${gradient} shadow-sm`}>
          <Icon className={`w-4 h-4 text-white`} />
        </div>
      </div>
      <p className="text-2xl font-bold text-gray-900">
        {prefix}{typeof value === 'number' ? value.toLocaleString('pt-BR') : value}{suffix}
      </p>
      {tooltip && (
        <div className="absolute top-1 right-1">
          <span className="text-gray-400 text-xs cursor-help">ⓘ</span>
          <div className="absolute bottom-full right-0 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition pointer-events-none whitespace-nowrap z-10">
            {tooltip}
            <div className="absolute top-full right-3 border-4 border-transparent border-t-gray-900"></div>
          </div>
        </div>
      )}
      {change !== undefined && (
        <div className="flex items-center gap-1 mt-2">
          {change >= 0 ? <TrendingUp className="w-4 h-4 text-green-600" /> : <TrendingDown className="w-4 h-4 text-red-600" />}
          <span className={`text-sm ${change >= 0 ? 'text-green-600' : 'text-red-600'}`}>{Math.abs(change)}%</span>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: TABELA DETALHADA
// =============================================
const TabelaDetalhada = ({ titulo, colunas, dados, totalizadores, onFiltroChange: _onFiltroChange, colunasVisiveis, setColunasVisiveis }) => {
  const [ordenacao, setOrdenacao] = useState({ key: null, direction: 'asc' })
  const [pesquisa, setPesquisa] = useState('')
  const [filtrosColuna, setFiltrosColuna] = useState({})
  const [filtroAtivo, setFiltroAtivo] = useState(null)
  const [valoresUnicos, setValoresUnicos] = useState({})

  useEffect(() => {
    if (colunas.length > 0 && colunasVisiveis && Object.keys(colunasVisiveis).length === 0) {
      const inicial = {}
      colunas.forEach(col => { inicial[col.key] = true })
      setColunasVisiveis(inicial)
    }
  }, [colunas, colunasVisiveis, setColunasVisiveis])

  useEffect(() => {
    const unicos = {}
    colunas.forEach(col => {
      const valores = [...new Set((dados || []).map(row => {
        const valor = row[col.key]
        return typeof valor === 'string' ? valor.trim() : normalizarValorRelatorio(valor)
      }).filter(v => v && v !== 'N/A' && v !== 'undefined'))]
      unicos[col.key] = valores.slice(0, 50)
    })
    setValoresUnicos(unicos)
  }, [dados, colunas])

  const termoPesquisa = pesquisa.trim().toLowerCase()
  const dadosFiltrados = useMemo(() => {
    let filtrados = [...(dados || [])]
    if (termoPesquisa) {
      filtrados = filtrados.filter(row => colunas.some(col => normalizarValorRelatorio(row[col.key]).toLowerCase().includes(termoPesquisa)))
    }
    Object.entries(filtrosColuna).forEach(([key, valorFiltro]) => {
      if (valorFiltro && valorFiltro !== 'todos') {
        filtrados = filtrados.filter(row => normalizarValorRelatorio(row[key]) === valorFiltro)
      }
    })
    return filtrados
  }, [dados, termoPesquisa, colunas, filtrosColuna])

  const dadosOrdenados = useMemo(() => {
    const sorted = [...dadosFiltrados]
    if (ordenacao.key) {
      sorted.sort((a, b) => {
        const valorA = a[ordenacao.key]
        const valorB = b[ordenacao.key]
        const numeroA = Number(valorA)
        const numeroB = Number(valorB)
        const comparacao = !Number.isNaN(numeroA) && !Number.isNaN(numeroB)
          ? numeroA - numeroB
          : String(valorA || '').localeCompare(String(valorB || ''), 'pt-BR', { numeric: true, sensitivity: 'base' })
        return ordenacao.direction === 'asc' ? comparacao : -comparacao
      })
    }
    return sorted
  }, [dadosFiltrados, ordenacao])

  const totaisDinamicos = useMemo(() => {
    if (!totalizadores) return null
    const totais = {}
    colunas.forEach(col => {
      if (totalizadores[col.key]) {
        const valores = dadosOrdenados.map(row => Number(row[col.key])).filter(v => !isNaN(v))
        if (valores.length > 0) {
          const soma = valores.reduce((a, b) => a + b, 0)
          if (totalizadores[col.key] && typeof totalizadores[col.key] === 'string' && totalizadores[col.key].includes('R$')) {
            totais[col.key] = formatarMoeda(soma)
          } else {
            totais[col.key] = soma.toLocaleString('pt-BR')
          }
        } else {
          totais[col.key] = dadosOrdenados.length
        }
      }
    })
    return totais
  }, [dadosOrdenados, colunas, totalizadores])

  const alternarOrdenacao = (key) => setOrdenacao(prev => prev.key === key ? { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' } : { key, direction: 'asc' })
  const aplicarFiltroColuna = (key, valor) => {
    if (valor === 'todos' || !valor) {
      const novosFiltros = { ...filtrosColuna }
      delete novosFiltros[key]
      setFiltrosColuna(novosFiltros)
    } else {
      setFiltrosColuna({ ...filtrosColuna, [key]: valor })
    }
    setFiltroAtivo(null)
  }
  const limparTodosFiltros = () => { setFiltrosColuna({}); setPesquisa(''); setFiltroAtivo(null) }
  const temFiltroAtivo = Object.keys(filtrosColuna).some(k => filtrosColuna[k] && filtrosColuna[k] !== 'todos') || termoPesquisa
  const colunasVisiveisLista = colunas.filter(col => colunasVisiveis?.[col.key] !== false)

  return (
    <div className="bg-white rounded-xl border border-gray-100 overflow-hidden shadow-sm mt-6">
      <div className="px-5 py-4 border-b bg-gradient-to-r from-purple-50 to-white">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <FileText className="w-4 h-4 text-purple-600" />
            {titulo}
            <span className="text-xs font-normal text-gray-400 ml-2">({dadosOrdenados.length} {dadosOrdenados.length === 1 ? 'registro' : 'registros'})</span>
          </h3>
          <div className="flex items-center gap-2 flex-wrap">
            <SeletorColunas colunas={colunas} colunasVisiveis={colunasVisiveis} setColunasVisiveis={setColunasVisiveis} />
            <div className="relative w-full md:w-64">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input type="search" value={pesquisa} onChange={(e) => setPesquisa(e.target.value)} placeholder="Pesquisar..." className="w-full rounded-xl border border-gray-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-purple-500 focus:ring-2 focus:ring-purple-500" />
            </div>
            {temFiltroAtivo && (
              <button onClick={limparTodosFiltros} className="px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-xl transition">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
        {temFiltroAtivo && (
          <div className="mt-2 flex flex-wrap gap-2">
            <span className="text-xs text-gray-500">Filtros ativos:</span>
            {Object.entries(filtrosColuna).map(([key, valor]) => (
              <span key={key} className="inline-flex items-center gap-1 px-2 py-1 bg-purple-50 text-purple-700 rounded-lg text-xs">
                {colunas.find(c => c.key === key)?.label || key}: {valor}
                <button onClick={() => aplicarFiltroColuna(key, 'todos')} className="hover:text-red-600"><X className="w-3 h-3" /></button>
              </span>
            ))}
            {termoPesquisa && (
              <span className="inline-flex items-center gap-1 px-2 py-1 bg-gray-100 text-gray-700 rounded-lg text-xs">
                Busca: "{pesquisa}"
              </span>
            )}
          </div>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              {colunasVisiveisLista.map((col, idx) => (
                <th key={idx} className={`text-${col.alinhamento || 'left'} py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider`}>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => alternarOrdenacao(col.key)} className={`inline-flex items-center gap-1 hover:text-purple-600 transition ${col.alinhamento === 'right' ? 'justify-end w-full' : ''}`}>
                      {col.label}
                      <ArrowUpDown className={`w-3 h-3 ${ordenacao.key === col.key ? 'text-purple-600' : 'text-gray-300'}`} />
                      {ordenacao.key === col.key && <span className="text-[10px] text-purple-600">{ordenacao.direction === 'asc' ? 'ASC' : 'DESC'}</span>}
                    </button>
                    {valoresUnicos[col.key] && valoresUnicos[col.key].length > 1 && (
                      <div className="relative">
                        <button onClick={() => setFiltroAtivo(filtroAtivo === col.key ? null : col.key)} className="p-1 hover:bg-gray-200 rounded transition">
                          <Filter className="w-3 h-3 text-gray-400" />
                        </button>
                        {filtroAtivo === col.key && (
                          <div className="absolute z-20 top-full left-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg p-2 min-w-[150px] max-h-[200px] overflow-y-auto">
                            <button onClick={() => aplicarFiltroColuna(col.key, 'todos')} className={`block w-full text-left px-3 py-1.5 text-sm rounded-lg hover:bg-gray-100 transition ${!filtrosColuna[col.key] ? 'bg-purple-50 text-purple-700' : ''}`}>Todos</button>
                            {valoresUnicos[col.key]?.map(valor => (
                              <button key={valor} onClick={() => aplicarFiltroColuna(col.key, valor)} className={`block w-full text-left px-3 py-1.5 text-sm rounded-lg hover:bg-gray-100 transition ${filtrosColuna[col.key] === valor ? 'bg-purple-50 text-purple-700' : ''}`}>{valor}</button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {dadosOrdenados.length === 0 ? (
              <tr><td colSpan={colunasVisiveisLista.length} className="text-center py-8 text-gray-500">Nenhum dado encontrado com os filtros aplicados</td></tr>
            ) : (
              dadosOrdenados.map((row, idx) => (
                <tr key={idx} className="hover:bg-purple-50 transition">
                  {colunasVisiveisLista.map((col, colIdx) => (
                    <td key={colIdx} className={`py-3 px-4 text-sm ${col.alinhamento === 'right' ? 'text-right' : col.alinhamento === 'center' ? 'text-center' : 'text-left'} ${col.className || ''}`}>
                      {col.formatter ? col.formatter(row[col.key], row) : normalizarValorRelatorio(row[col.key])}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
          {totalizadores && dadosOrdenados.length > 0 && (
            <tfoot className="bg-gray-50 border-t font-semibold">
              <tr>
                {colunasVisiveisLista.map((col, idx) => {
                  const valorTotal = totaisDinamicos?.[col.key]
                  return <td key={idx} className={`py-3 px-4 text-sm ${col.alinhamento === 'right' ? 'text-right' : 'text-left'}`}>{valorTotal || (totalizadores[col.key] || '')}</td>
                })}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: RELATÓRIO DE RECURSOS RECURSADOS
// =============================================
const RelatorioRecursosRecursados = ({ recursos, conciliacao, glosas: _glosas, onRefresh }) => {
  const [colunasVisiveis, setColunasVisiveis] = useState({})
  const [filtroStatus, setFiltroStatus] = useState('todos')
  const [filtroOrigem, setFiltroOrigem] = useState('todos')
  const [filtroDataInicio, setFiltroDataInicio] = useState('')
  const [filtroDataFim, setFiltroDataFim] = useState('')
  const previewRef = useRef(null)

  // Processar dados para o relatório
  const dadosProcessados = useMemo(() => {
    if (!recursos || recursos.length === 0) {
      return { recursos: [], totais: { totalSolicitado: 0, totalDeferido: 0, totalIndeferido: 0, totalAberto: 0, qtdTotal: 0, qtdAberto: 0, qtdDeferido: 0, qtdIndeferido: 0, taxaSucesso: 0 } }
    }

    let filtrados = [...recursos]

    if (filtroStatus !== 'todos') {
      filtrados = filtrados.filter(r => r.status === filtroStatus)
    }

    if (filtroOrigem !== 'todos') {
      filtrados = filtrados.filter(r => r.metadata?.origem === filtroOrigem)
    }

    if (filtroDataInicio) {
      filtrados = filtrados.filter(r => r.data_abertura >= filtroDataInicio)
    }
    if (filtroDataFim) {
      filtrados = filtrados.filter(r => r.data_abertura <= filtroDataFim)
    }

    const totais = filtrados.reduce((acc, r) => ({
      totalSolicitado: acc.totalSolicitado + (r.valor_solicitado || 0),
      totalDeferido: acc.totalDeferido + (r.valor_deferido || 0),
      totalIndeferido: acc.totalIndeferido + (r.valor_indeferido || 0),
      totalAberto: acc.totalAberto + (r.valor_solicitado || 0) - ((r.valor_deferido || 0) + (r.valor_indeferido || 0)),
      qtdTotal: acc.qtdTotal + 1,
      qtdAberto: acc.qtdAberto + (r.status === 'aberto' ? 1 : 0),
      qtdDeferido: acc.qtdDeferido + (r.status === 'deferido' || r.status === 'parcialmente_deferido' ? 1 : 0),
      qtdIndeferido: acc.qtdIndeferido + (r.status === 'indeferido' ? 1 : 0)
    }), { totalSolicitado: 0, totalDeferido: 0, totalIndeferido: 0, totalAberto: 0, qtdTotal: 0, qtdAberto: 0, qtdDeferido: 0, qtdIndeferido: 0 })

    totais.taxaSucesso = totais.totalSolicitado > 0 ? (totais.totalDeferido / totais.totalSolicitado) * 100 : 0

    return { recursos: filtrados, totais }
  }, [recursos, filtroStatus, filtroOrigem, filtroDataInicio, filtroDataFim])

  const statusData = useMemo(() => {
    const mapa = { aberto: 0, deferido: 0, parcialmente_deferido: 0, indeferido: 0 }
    dadosProcessados.recursos.forEach(r => {
      mapa[r.status] = (mapa[r.status] || 0) + (r.valor_solicitado || 0)
    })
    return Object.entries(mapa).filter(([_, v]) => v > 0).map(([name, value]) => ({
      name: name === 'aberto' ? 'Em Aberto' :
            name === 'deferido' ? 'Deferido' :
            name === 'parcialmente_deferido' ? 'Parcialmente Deferido' : 'Indeferido',
      value
    }))
  }, [dadosProcessados.recursos])

  const origemData = useMemo(() => {
    const mapa = {}
    dadosProcessados.recursos.forEach(r => {
      const origem = r.metadata?.origem || 'Desconhecida'
      mapa[origem] = (mapa[origem] || 0) + 1
    })
    return Object.entries(mapa).map(([name, value]) => ({
      name: name === 'XML_RECURSO_GLOSA' ? 'Importado XML' :
            name === 'MANUAL' ? 'Manual' :
            name === 'LOTE_GLOSA' ? 'Lote de Glosas' : name,
      value
    }))
  }, [dadosProcessados.recursos])

  const evolucaoData = useMemo(() => {
    const mapa = {}
    dadosProcessados.recursos.forEach(r => {
      const mes = r.data_abertura ? r.data_abertura.substring(0, 7) : 'N/A'
      if (!mapa[mes]) mapa[mes] = { mes, solicitado: 0, deferido: 0, indeferido: 0 }
      mapa[mes].solicitado += r.valor_solicitado || 0
      mapa[mes].deferido += r.valor_deferido || 0
      mapa[mes].indeferido += r.valor_indeferido || 0
    })
    return Object.values(mapa).sort((a, b) => a.mes.localeCompare(b.mes)).map(item => ({
      ...item,
      mes: item.mes !== 'N/A' ? new Date(item.mes + '-01').toLocaleString('pt-BR', { month: 'short', year: 'numeric' }) : 'N/A'
    }))
  }, [dadosProcessados.recursos])

  const colunas = [
    { key: 'numero_protocolo', label: 'Protocolo', formatter: (v) => v || 'N/A' },
    { key: 'data_abertura', label: 'Data Abertura', formatter: formatarDataRelatorio },
    { key: 'status', label: 'Status', formatter: (v) => {
      const statusMap = {
        'aberto': <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700">Em Aberto</span>,
        'deferido': <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">Deferido</span>,
        'parcialmente_deferido': <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700">Parcial</span>,
        'indeferido': <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700">Indeferido</span>
      }
      return statusMap[v] || v
    } },
    { key: 'origem', label: 'Origem', formatter: (v, row) => {
      const origem = v || row.metadata?.origem || 'Desconhecida'
      const labels = {
        'XML_RECURSO_GLOSA': '📄 XML',
        'MANUAL': '✍️ Manual',
        'LOTE_GLOSA': '📦 Lote'
      }
      return labels[origem] || origem
    } },
    { key: 'guia_origem', label: 'Guia Origem', formatter: (_, row) => row.metadata?.numero_guia_origem || 'N/A' },
    { key: 'guia_operadora', label: 'Guia Operadora', formatter: (_, row) => row.metadata?.numero_guia_operadora || 'N/A' },
    { key: 'senha', label: 'Senha', formatter: (_, row) => row.metadata?.senha || 'N/A' },
    { key: 'procedimento', label: 'Procedimento', formatter: (_, row) => descricaoProcedimentoSalvo(row) || 'N/A' },
    { key: 'codigo_glosa', label: 'Cód. Glosa', formatter: (_, row) => row.metadata?.cod_glosa || 'N/A' },
    { key: 'valor_solicitado', label: 'Solicitado', alinhamento: 'right', formatter: (v) => formatarMoeda(v) },
    { key: 'valor_deferido', label: 'Deferido', alinhamento: 'right', formatter: (v) => Number(v) > 0 ? formatarMoeda(v) : '-' },
    { key: 'valor_indeferido', label: 'Indeferido', alinhamento: 'right', formatter: (v) => Number(v) > 0 ? formatarMoeda(v) : '-' },
    { key: 'justificativa', label: 'Justificativa', formatter: (v) => v || 'N/A' }
  ]

  const exportarPDF = async () => {
    if (!previewRef.current) return
    try {
      const canvas = await html2canvas(previewRef.current, { scale: 2, backgroundColor: '#ffffff', useCORS: true })
      const imgData = canvas.toDataURL('image/png')
      const pdf = new jsPDF('p', 'mm', 'a4')
      const imgWidth = 210
      const imgHeight = (canvas.height * imgWidth) / canvas.width

      if (imgHeight <= 297) {
        pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight)
      } else {
        let posicaoY = 0
        const alturaPorPagina = (297 * canvas.width) / imgWidth
        while (posicaoY < canvas.height) {
          const canvasPagina = document.createElement('canvas')
          canvasPagina.width = canvas.width
          canvasPagina.height = Math.min(alturaPorPagina, canvas.height - posicaoY)
          const ctx = canvasPagina.getContext('2d')
          ctx.drawImage(canvas, 0, posicaoY, canvas.width, canvasPagina.height, 0, 0, canvas.width, canvasPagina.height)
          const imgPagina = canvasPagina.toDataURL('image/png')
          if (posicaoY > 0) pdf.addPage()
          const alturaPaginaMm = (canvasPagina.height * imgWidth) / canvas.width
          pdf.addImage(imgPagina, 'PNG', 0, 0, imgWidth, alturaPaginaMm)
          posicaoY += canvasPagina.height
        }
      }

      pdf.save(`Relatorio_Recursos_${conciliacao?.numero_lote || 'lote'}_${new Date().toISOString().split('T')[0]}.pdf`)
      notify.success('PDF gerado com sucesso!')
    } catch (error) {
      console.error('Erro ao gerar PDF:', error)
      notify.error('Erro ao gerar PDF')
    }
  }

  const exportarCSV = () => {
    let csv = 'Protocolo,Data Abertura,Status,Origem,Guia Origem,Guia Operadora,Senha,Procedimento,Código Glosa,Valor Solicitado,Valor Deferido,Valor Indeferido,Justificativa\n'
    dadosProcessados.recursos.forEach(r => {
      csv += `${r.numero_protocolo || 'N/A'},${r.data_abertura || 'N/A'},${r.status || 'N/A'},${r.metadata?.origem || 'N/A'},${r.metadata?.numero_guia_origem || 'N/A'},${r.metadata?.numero_guia_operadora || 'N/A'},${r.metadata?.senha || 'N/A'},${r.metadata?.descricao_procedimento || 'N/A'},${r.metadata?.cod_glosa || 'N/A'},${r.valor_solicitado || 0},${r.valor_deferido || 0},${r.valor_indeferido || 0},${r.justificativa || ''}\n`
    })
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `Relatorio_Recursos_${conciliacao?.numero_lote || 'lote'}_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
    notify.success('CSV exportado com sucesso!')
  }

  const exportarExcel = () => {
    try {
      const rows = dadosProcessados.recursos.map(r => ({
        Protocolo: r.numero_protocolo || 'N/A',
        'Data Abertura': r.data_abertura || 'N/A',
        Status: r.status || 'N/A',
        Origem: r.metadata?.origem || 'N/A',
        'Guia Origem': r.metadata?.numero_guia_origem || 'N/A',
        'Guia Operadora': r.metadata?.numero_guia_operadora || 'N/A',
        Senha: r.metadata?.senha || 'N/A',
        Procedimento: r.metadata?.descricao_procedimento || 'N/A',
        'Código Glosa': r.metadata?.cod_glosa || 'N/A',
        'Valor Solicitado': r.valor_solicitado || 0,
        'Valor Deferido': r.valor_deferido || 0,
        'Valor Indeferido': r.valor_indeferido || 0,
        Justificativa: r.justificativa || ''
      }))
      const workbook = XLSX.utils.book_new()
      const worksheet = XLSX.utils.json_to_sheet(rows.length ? rows : [{ mensagem: 'Nenhum dado encontrado' }])
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Recursos')
      XLSX.writeFile(workbook, `Relatorio_Recursos_${conciliacao?.numero_lote || 'lote'}_${new Date().toISOString().split('T')[0]}.xlsx`)
      notify.success('Excel exportado com sucesso!')
    } catch (error) {
      console.error('Erro ao exportar Excel:', error)
      notify.error('Erro ao exportar Excel')
    }
  }

  const { totais } = dadosProcessados

  return (
    <div ref={previewRef} className="space-y-6">
      <div className="text-center pb-4 border-b border-gray-100">
        <div className="inline-flex items-center justify-center p-2 bg-gradient-to-r from-purple-500 to-indigo-500 rounded-xl shadow-md mb-3">
          <Scale className="w-6 h-6 text-white" />
        </div>
        <h2 className="text-xl font-bold bg-gradient-to-r from-purple-700 to-indigo-700 bg-clip-text text-transparent">
          Relatório de Recursos
        </h2>
        <p className="text-sm text-gray-600">Lote: {conciliacao?.numero_lote || 'N/A'} | Convênio: {conciliacao?.convenios?.nome || 'N/A'}</p>
        <div className="flex justify-center gap-4 mt-2 text-xs text-gray-400">
          <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> Gerado em: {new Date().toLocaleString('pt-BR')}</span>
          <span className="flex items-center gap-1"><FileText className="w-3 h-3" /> {recursos?.length || 0} recurso(s) encontrado(s)</span>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Status</label>
            <select
              value={filtroStatus}
              onChange={(e) => setFiltroStatus(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-purple-500"
            >
              <option value="todos">Todos</option>
              <option value="aberto">Em Aberto</option>
              <option value="deferido">Deferido</option>
              <option value="parcialmente_deferido">Parcialmente Deferido</option>
              <option value="indeferido">Indeferido</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Origem</label>
            <select
              value={filtroOrigem}
              onChange={(e) => setFiltroOrigem(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-purple-500"
            >
              <option value="todos">Todas</option>
              <option value="XML_RECURSO_GLOSA">Importado XML</option>
              <option value="MANUAL">Manual</option>
              <option value="LOTE_GLOSA">Lote de Glosas</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Data Início</label>
            <input
              type="date"
              value={filtroDataInicio}
              onChange={(e) => setFiltroDataInicio(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-purple-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Data Fim</label>
            <input
              type="date"
              value={filtroDataFim}
              onChange={(e) => setFiltroDataFim(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-purple-500"
            />
          </div>
        </div>
        <div className="flex items-center gap-2 mt-3">
          <button
            onClick={() => {
              setFiltroStatus('todos')
              setFiltroOrigem('todos')
              setFiltroDataInicio('')
              setFiltroDataFim('')
            }}
            className="px-3 py-1.5 text-sm text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition"
          >
            Limpar filtros
          </button>
          <span className="text-xs text-gray-400 ml-auto">
            {dadosProcessados.recursos.length} recurso(s) exibido(s)
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
        <KpiCard
          title="Total Solicitado"
          value={formatarMoeda(totais.totalSolicitado)}
          icon={DollarSign}
          color="purple"
          tooltip="Valor total solicitado em recursos"
        />
        <KpiCard
          title="Total Deferido"
          value={formatarMoeda(totais.totalDeferido)}
          icon={CheckCircleIcon}
          color="green"
          tooltip="Valor total deferido (aprovado)"
        />
        <KpiCard
          title="Total Indeferido"
          value={formatarMoeda(totais.totalIndeferido)}
          icon={XCircle}
          color="red"
          tooltip="Valor total indeferido (negado)"
        />
        <KpiCard
          title="Em Aberto"
          value={formatarMoeda(totais.totalAberto)}
          icon={Clock}
          color="yellow"
          tooltip="Valor ainda em análise"
        />
        <KpiCard
          title="Taxa de Sucesso"
          value={totais.taxaSucesso.toFixed(1)}
          icon={Target}
          color="green"
          suffix="%"
          tooltip="Percentual de recursos deferidos"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
          <h3 className="font-semibold text-gray-900 mb-4">Distribuição por Status</h3>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie
                data={statusData}
                cx="50%"
                cy="50%"
                label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                outerRadius={100}
                dataKey="value"
              >
                {statusData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <RechartsTooltip formatter={(v) => formatarMoeda(v)} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
          <h3 className="font-semibold text-gray-900 mb-4">Distribuição por Origem</h3>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie
                data={origemData}
                cx="50%"
                cy="50%"
                label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                outerRadius={100}
                dataKey="value"
              >
                {origemData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[(index + 3) % COLORS.length]} />
                ))}
              </Pie>
              <RechartsTooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {evolucaoData.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
          <h3 className="font-semibold text-gray-900 mb-4">Evolução Mensal dos Recursos</h3>
          <ResponsiveContainer width="100%" height={280}>
            <ComposedChart data={evolucaoData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="mes" />
              <YAxis tickFormatter={(v) => `R$ ${(v / 1000).toFixed(0)}k`} />
              <RechartsTooltip formatter={(v) => formatarMoeda(v)} />
              <Legend />
              <Bar dataKey="solicitado" fill="#8B5CF6" name="Solicitado" radius={[4, 4, 0, 0]} />
              <Bar dataKey="deferido" fill="#10B981" name="Deferido" radius={[4, 4, 0, 0]} />
              <Bar dataKey="indeferido" fill="#EF4444" name="Indeferido" radius={[4, 4, 0, 0]} />
              <Line type="monotone" dataKey="solicitado" stroke="#8B5CF6" name="Total" />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={exportarPDF}
          className="px-4 py-2 bg-red-600 text-white rounded-xl hover:bg-red-700 text-sm flex items-center gap-2 transition"
        >
          <FileText className="w-4 h-4" /> PDF
        </button>
        <button
          onClick={exportarCSV}
          className="px-4 py-2 bg-green-600 text-white rounded-xl hover:bg-green-700 text-sm flex items-center gap-2 transition"
        >
          <FileSpreadsheet className="w-4 h-4" /> CSV
        </button>
        <button
          onClick={exportarExcel}
          className="px-4 py-2 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 text-sm flex items-center gap-2 transition"
        >
          <FileSpreadsheet className="w-4 h-4" /> Excel
        </button>
        <button
          onClick={onRefresh}
          className="px-4 py-2 bg-purple-600 text-white rounded-xl hover:bg-purple-700 text-sm flex items-center gap-2 transition ml-auto"
        >
          <RefreshCw className="w-4 h-4" /> Atualizar
        </button>
      </div>

      <TabelaDetalhada
        titulo="Detalhamento dos Recursos"
        colunas={colunas}
        dados={dadosProcessados.recursos}
        colunasVisiveis={colunasVisiveis}
        setColunasVisiveis={setColunasVisiveis}
        totalizadores={{
          valor_solicitado: formatarMoeda(totais.totalSolicitado),
          valor_deferido: formatarMoeda(totais.totalDeferido),
          valor_indeferido: formatarMoeda(totais.totalIndeferido),
          data_abertura: `${totais.qtdTotal} registros`
        }}
      />
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL - Recursos
// =============================================
export default function Recursos() {
  const { id } = useParams()
  const _navigate = useNavigate()
  const location = useLocation()
  const isClinicRoute = location.pathname.startsWith('/clinica/')
  const backHref = isClinicRoute ? '/clinica/glosas-recursos' : '/conciliacao'
  const [loading, setLoading] = useState(true)
  const [loadingProgress, setLoadingProgress] = useState({ etapa: 'Carregando...', progresso: 0 })
  const [saving, setSaving] = useState(false)
  const [conciliacao, setConciliacao] = useState(null)
  const [glosas, setGlosas] = useState([])
  const [recursosExistentes, setRecursosExistentes] = useState([])
  const [gerandoXml, setGerandoXml] = useState(false)
  const recursosPendentesXml = filtrarRecursosPendentesEnvioTiss(recursosExistentes)
  const [showManualForm, setShowManualForm] = useState(false)
  const [glosaSelecionada, setGlosaSelecionada] = useState(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [itensDisponiveis, setItensDisponiveis] = useState([])
  const [indiceItemAtual, setIndiceItemAtual] = useState(0)
  const [justificativasPorItem, _setJustificativasPorItem] = useState({})
  const [sugestaoRecurso, setSugestaoRecurso] = useState(null)
  const [abaAtiva, setAbaAtiva] = useState('recursos')
  const [modalProtocoloOpen, setModalProtocoloOpen] = useState(false)
  const [recursoProtocolo, setRecursoProtocolo] = useState(null)

  useEffect(() => {
    carregarDados()
  }, [id])

  const carregarDados = async () => {
    setLoading(true)
    setLoadingProgress({ etapa: 'Carregando conciliação...', progresso: 10 })
    try {
      const { data: conc, error: concError } = await supabase
        .from('conciliacoes')
        .select(`
          *,
          unidades (id, nome, cnpj),
          convenios (id, nome, registro_ans)
        `)
        .eq('id', id)
        .single()

      if (concError) throw concError
      setConciliacao(conc)

      setLoadingProgress({ etapa: 'Reconhecendo glosas já importadas...', progresso: 25 })
      const { error: materializacaoError } = await supabase.rpc(
        'materializar_glosas_existentes_conciliacao',
        { p_conciliacao_id: id }
      )
      if (materializacaoError) {
        console.warn('Não foi possível materializar glosas já existentes:', materializacaoError)
      }

      setLoadingProgress({ etapa: 'Carregando glosas...', progresso: 30 })

      const { data: todasGlosas } = await supabase
        .from('glosas')
        .select('*')
        .eq('conciliacao_id', id)

      const glosasSemRecurso = (todasGlosas || []).filter(g => g.possui_recurso !== true)
      setGlosas(glosasSemRecurso)

      setLoadingProgress({ etapa: 'Carregando recursos existentes...', progresso: 50 })

      // Mantém a consulta de recursos independente da relação entre glosas e
      // guias. O relacionamento aninhado fazia toda a consulta retornar vazia em
      // bancos onde o PostgREST não encontra essa relação automaticamente.
      const { data: rec, error: recursosError } = await supabase
        .from('recursos')
        .select('*, glosas(descricao, valor, metadata, guia_tiss_id)')
        .eq('conciliacao_id', id)
        .order('created_at', { ascending: false })

      if (recursosError) throw recursosError

      const recursosCarregados = rec || []
      const guiasIdsDosRecursos = [...new Set(
        recursosCarregados.map(recurso => recurso.glosas?.guia_tiss_id).filter(Boolean)
      )]
      const guiasDosRecursos = new Map()

      if (guiasIdsDosRecursos.length > 0) {
        const { data: guiasRelacionadas, error: guiasRelacionadasError } = await supabase
          .from('guias_tiss')
          .select('id, numero_guia_prestador, numero_guia_operadora')
          .in('id', guiasIdsDosRecursos)

        if (guiasRelacionadasError) throw guiasRelacionadasError
        ;(guiasRelacionadas || []).forEach(guia => guiasDosRecursos.set(guia.id, guia))
      }

      const recursosComGuias = recursosCarregados.map(recurso => ({
        ...recurso,
        glosas: recurso.glosas
          ? {
              ...recurso.glosas,
              guias_tiss: guiasDosRecursos.get(recurso.glosas.guia_tiss_id) || null
            }
          : null
      }))

      setRecursosExistentes(recursosComGuias)

      setLoadingProgress({ etapa: 'Carregando itens disponíveis...', progresso: 70 })

      await carregarItensDisponiveis(glosasSemRecurso)

      setLoadingProgress({ etapa: 'Concluído!', progresso: 100 })
    } catch (error) {
      console.error('Erro ao carregar dados:', error)
      notify.error('Erro ao carregar dados: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  const carregarItensDisponiveis = async (glosasList) => {
    const itens = []
    const guiasInfo = {}

    const guiasIds = [...new Set(glosasList.filter(g => g.guia_tiss_id).map(g => g.guia_tiss_id))]
    if (guiasIds.length > 0) {
      const { data } = await supabase
        .from('guias_tiss')
        .select('id, numero_guia_prestador, numero_guia_operadora, senha, itens, nome_beneficiario, codigo_prestador_operadora, nome_operadora, registro_ans')
        .in('id', guiasIds)

      data.forEach(guia => {
        let itensArray = []
        if (guia.itens) {
          if (typeof guia.itens === 'string') {
            try { itensArray = JSON.parse(guia.itens) } catch (e) { itensArray = [] }
          } else if (Array.isArray(guia.itens)) {
            itensArray = guia.itens
          }
        }
        guiasInfo[guia.id] = {
          numero: guia.numero_guia_prestador,
          numeroOperadora: guia.numero_guia_operadora,
          senha: guia.senha,
          beneficiario: guia.nome_beneficiario,
          itens: itensArray,
          codigoPrestador: guia.codigo_prestador_operadora || '',
          nomeOperadora: guia.nome_operadora || '',
          registroANS: guia.registro_ans || ''
        }
      })
    }

    for (const glosa of glosasList) {
      const guiaInfo = glosa?.guia_tiss_id ? guiasInfo[glosa.guia_tiss_id] : null
      const numeroGuia = glosa.metadata?.numero_guia_prestador || guiaInfo?.numero || glosa.metadata?.numero_guia || 'SEM GUIA'

      const meta = glosa.metadata || {}
      const seq = meta.sequencial_item || glosa.sequencial_item
      const candidatos = (guiaInfo?.itens || []).filter(item =>
        (seq || meta.codigo_procedimento) &&
        (!seq || String(item.sequencial_item) === String(seq)) &&
        (!meta.codigo_procedimento || String(item.codigo_procedimento) === String(meta.codigo_procedimento))
      )
      const itemEncontrado = candidatos.length === 1 ? candidatos[0] : null
      const valorGlosa = glosa.valor ?? 0
      const idUnico = glosa.id

      itens.push({
        id: idUnico,
        glosaId: glosa.id,
        glosa: glosa,
        numeroGuia: numeroGuia,
        numeroGuiaOperadora: guiaInfo?.numeroOperadora || glosa?.metadata?.numero_guia_operadora || '',
        senha: guiaInfo?.senha || glosa?.metadata?.senha || '',
        beneficiario: guiaInfo?.beneficiario || '',
        codigoPrestador: guiaInfo?.codigoPrestador || '',
        nomeOperadora: guiaInfo?.nomeOperadora || '',
        registroANS: guiaInfo?.registroANS || '',
        sequencial_item: seq || itemEncontrado?.sequencial_item || '',
        codigo_procedimento: meta.codigo_procedimento || itemEncontrado?.codigo_procedimento || '',
        descricao_procedimento: descricaoProcedimentoRecurso(glosa, itemEncontrado),
        data_realizacao: meta.data_realizacao || itemEncontrado?.data_realizacao || '',
        codigo_tabela: itemEncontrado?.codigo_tabela || glosa?.metadata?.codigo_tabela || '00',
        grau_participacao: itemEncontrado?.grau_participacao || glosa?.metadata?.grau_participacao || '00',
        valor: valorGlosa,
        codigo_glosa: glosa.codigo_glosa || itemEncontrado?.codigo_glosa || '',
        descricao_glosa: glosa.descricao || ''
      })
    }

    setItensDisponiveis(itens)
  }

  // =============================================
  // HANDLERS (mantidos do original)
  // =============================================
  const handleSalvarRecursosLote = async (selecionadas, _xmlLote = null, protocoloGeral = null) => {
    if (!conciliacao?.tenant_id) {
      notify.error('Não foi possível identificar o tenant da conciliação')
      return
    }

    if (!protocoloGeral) {
      notify.error('Informe o número do protocolo geral para registrar os recursos.')
      return
    }

    setSaving(true)
    try {
      const hoje = new Date().toISOString().split('T')[0]
      let valorTotalLote = 0
      let recursosInseridos = 0
      const glosasIdsParaAtualizar = []

      for (const item of selecionadas) {
        const valorSolicitado = parseFloat(item.valor || 0)
        if (!valorSolicitado || valorSolicitado <= 0) continue

        let glosaId = item.glosa?.id || null

        if (!glosaId) {
          const { data: novaGlosa, error: glosaError } = await supabase
            .from('glosas')
            .insert({
              tenant_id: conciliacao.tenant_id,
              conciliacao_id: id,
              unidade_id: conciliacao.unidade_id,
              convenio_id: conciliacao.convenio_id,
              codigo_glosa: item.codigo_glosa || '',
              descricao: item.descricao_glosa || `Glosa código ${item.codigo_glosa}`,
              motivo: item.justificativa?.substring(0, 500),
              valor: valorSolicitado,
              status: 'em_recurso',
              data_identificacao: item.data_realizacao || hoje,
              possui_recurso: true,
              sequencial_item: item.sequencial_item || '1',
              metadata: {
                numero_guia: item.numeroGuia,
                senha: item.senha,
                codigo_procedimento: item.codigo_procedimento,
                descricao_procedimento: item.descricao_procedimento,
                codigo_prestador: item.codigoPrestador || '',
                nome_operadora: item.nomeOperadora || '',
                registro_ans: item.registroANS || ''
              }
            })
            .select()
            .single()

          if (glosaError) throw glosaError
          glosaId = novaGlosa.id
        } else {
          glosasIdsParaAtualizar.push(glosaId)
        }

        const recursoData = {
          tenant_id: conciliacao.tenant_id,
          conciliacao_id: id,
          glosa_id: glosaId,
          guia_tiss_id: item.glosa?.guia_tiss_id || null,
          unidade_id: conciliacao.unidade_id,
          numero_protocolo: null,
          numero_protocolo_origem: protocoloGeral,
          data_abertura: hoje,
          valor_solicitado: valorSolicitado,
          valor_deferido: 0,
          status: 'aberto',
          justificativa: item.justificativa || 'Recurso em lote',
          metadata: {
            origem: 'LOTE_GLOSA',
            cod_glosa: item.codigo_glosa,
            descricao_procedimento: item.descricao_procedimento,
            numero_guia_origem: item.numeroGuia,
            numero_guia_operadora: item.numeroGuiaOperadora,
            senha: item.senha,
            sequencial_item: item.sequencial_item,
            codigo_procedimento: item.codigo_procedimento,
            data_realizacao: item.data_realizacao,
            codigo_tabela: item.codigo_tabela || '00',
            grau_participacao: item.grau_participacao || '00',
            protocolo_geral: protocoloGeral,
            codigo_prestador: item.codigoPrestador || '',
            nome_operadora: item.nomeOperadora || '',
            registro_ans: item.registroANS || ''
          }
        }

        const { error } = await supabase.from('recursos').insert(recursoData)
        if (error) throw error

        recursosInseridos += 1
        valorTotalLote += valorSolicitado
      }

      if (glosasIdsParaAtualizar.length > 0) {
        await supabase
          .from('glosas')
          .update({ possui_recurso: true, status: 'em_recurso' })
          .in('id', glosasIdsParaAtualizar)
      }

      if (recursosInseridos === 0) {
        throw new Error('Nenhum recurso válido para registrar')
      }

      if (valorTotalLote > 0) {
        // O protocolo do recurso não substitui o protocolo de faturamento.
        await recalcularRecursosConciliacao(supabase, id)
      }

      notify.success(`${recursosInseridos} recurso(s) registrados! Protocolo: ${protocoloGeral} | Total: R$ ${valorTotalLote.toFixed(2)}`)
      carregarDados()
    } catch (error) {
      console.error('Erro ao salvar recursos em lote:', error)
      notify.error('Erro ao registrar recursos em lote: ' + (error.message || 'Erro desconhecido'))
    } finally {
      setSaving(false)
    }
  }

  const handleSubmitManual = async (formData) => {
    setSaving(true)
    try {
      const valor = formData.valorRecursado

      let glosaId = null
      if (glosaSelecionada) {
        glosaId = glosaSelecionada.id
      } else {
        const { data: novaGlosa } = await supabase
          .from('glosas')
          .insert({
            tenant_id: conciliacao.tenant_id,
            conciliacao_id: id,
            unidade_id: conciliacao.unidade_id,
            convenio_id: conciliacao.convenio_id,
            codigo_glosa: formData.codigoGlosa,
            descricao: formData.descricaoGlosa || `Glosa código ${formData.codigoGlosa}`,
            motivo: formData.justificativa?.substring(0, 500),
            valor: valor,
            status: 'em_recurso',
            data_identificacao: formData.dataRealizacao,
            possui_recurso: true,
            sequencial_item: formData.sequencialItem || '1',
            metadata: {
              codigo_procedimento: formData.codigoProcedimento,
              descricao_procedimento: formData.descricaoProcedimento,
              codigo_prestador: formData.codigoPrestador || '',
              nome_operadora: formData.nomeOperadora || '',
              registro_ans: formData.registroANS || ''
            }
          })
          .select()
          .single()
        glosaId = novaGlosa.id
      }

      const recursoData = {
        tenant_id: conciliacao.tenant_id,
        conciliacao_id: id,
        glosa_id: glosaId,
        guia_tiss_id: glosaSelecionada?.guia_tiss_id || null,
        unidade_id: conciliacao.unidade_id,
        numero_protocolo: null,
        numero_protocolo_origem: conciliacao?.protocolo || conciliacao?.numero_protocolo || null,
        data_abertura: formData.dataRealizacao,
        valor_solicitado: valor,
        valor_deferido: 0,
        status: 'aberto',
        justificativa: formData.justificativa,
        metadata: {
          origem: 'MANUAL',
          registro_ans: formData.registroANS,
          codigo_prestador: formData.codigoPrestador,
          nome_operadora: formData.nomeOperadora,
          numero_demonstrativo: formData.numeroDemonstrativo,
          numero_guia_origem: formData.numeroGuia,
          numero_guia_operadora: formData.numeroGuiaOperadora,
          senha: formData.senha,
          sequencial_item: formData.sequencialItem,
          codigo_procedimento: formData.codigoProcedimento,
          descricao_procedimento: formData.descricaoProcedimento,
          data_realizacao: formData.dataRealizacao,
          codigo_tabela: formData.codigoTabela,
          grau_participacao: formData.grauParticipacao,
          cod_glosa: formData.codigoGlosa,
          descricao_glosa: formData.descricaoGlosa
        }
      }

      const { error } = await supabase.from('recursos').insert(recursoData)
      if (error) throw error

      await recalcularRecursosConciliacao(supabase, id)

      notify.success('Recurso registrado com sucesso!')
      setShowManualForm(false)
      setGlosaSelecionada(null)
      carregarDados()
    } catch (error) {
      console.error('Erro:', error)
      notify.error('Erro ao registrar recurso: ' + error.message)
    } finally {
      setSaving(false)
    }
  }

  const handleSalvarProtocolo = async (recursoId, dados) => {
    try {
      const { error } = await supabase
        .from('recursos')
        .update({
          numero_protocolo: dados.numero_protocolo,
          data_envio: dados.data_envio
        })
        .eq('id', recursoId)

      if (error) throw error

      notify.success(`Protocolo ${dados.numero_protocolo} registrado com sucesso!`)
      carregarDados()
    } catch (error) {
      console.error('Erro ao salvar protocolo:', error)
      throw error
    }
  }

  // =============================================
  // GERADOR DE XML DE RECURSO (SIMPLIFICADO)
  // =============================================
  const gerarXMLRecurso = async () => {
    if (gerandoXml || !recursosPendentesXml.length) return
    setGerandoXml(true)
    try {
      await integracaoTissService.baixarXmlRecursoGlosa(id, conciliacao?.convenio_id, recursosPendentesXml.map(r => r.id))
      notify.success('XML de recurso validado pelo XSD e baixado.')
    } catch (error) {
      notify.error(error.message || 'Não foi possível gerar o XML de recurso.')
    } finally {
      setGerandoXml(false)
    }
  }

  // =============================================
  // RENDER
  // =============================================

  if (loading) {
    if (isClinicRoute) {
      return (
        <ClinicPage>
          <ClinicLoading label={loadingProgress.etapa || 'Carregando recursos...'} />
        </ClinicPage>
      )
    }
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="text-center max-w-md">
          <Loader className="w-12 h-12 animate-spin text-purple-600 mx-auto mb-4" />
          <p className="text-gray-500">{loadingProgress.etapa}</p>
          <div className="w-full bg-gray-200 rounded-full h-2 mt-3 overflow-hidden">
            <div
              className="bg-purple-600 h-2 rounded-full transition-all duration-300 ease-out"
              style={{ width: `${loadingProgress.progresso}%` }}
            />
          </div>
          <p className="text-xs text-gray-400 mt-2">{loadingProgress.progresso}%</p>
        </div>
      </div>
    )
  }

  const totalGlosas = glosas.reduce((sum, g) => sum + (g.valor || 0), 0)
  const totalRecursos = recursosExistentes.reduce((sum, r) => sum + (r.valor_solicitado || 0), 0)
  const totalItens = itensDisponiveis.length
  const recursosComProtocolo = recursosExistentes.filter(r => r.numero_protocolo).length

  const Shell = isClinicRoute ? ClinicPage : 'div'

  return (
    <Shell className={isClinicRoute ? '' : 'min-h-screen bg-gray-50'}>
      {isClinicRoute ? (
        <>
          <ClinicPageHeader
            title="Recursos de glosa"
            description="Prepare, protocole e acompanhe os recursos vinculados às glosas originadas no ciclo TISS da Clínica."
            icon={Scale}
            eyebrow="Clínica › Glosas e recursos"
            meta={<ClinicStatusBadge tone="violet">Lote {conciliacao?.numero_lote || '—'}</ClinicStatusBadge>}
            actions={<Link to={backHref} className={clinicSecondaryButtonClass}><ArrowLeft className="h-4 w-4" />Voltar à central</Link>}
          />
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <ClinicMetricCard label="Glosas disponíveis" value={`R$ ${Number(totalGlosas || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} icon={FileWarning} tone="rose" />
            <ClinicMetricCard label="Valor recursado" value={`R$ ${Number(totalRecursos || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} icon={Scale} tone="violet" />
            <ClinicMetricCard label="Itens disponíveis" value={totalItens} icon={ClipboardList} tone="sky" />
            <ClinicMetricCard label="Com protocolo" value={recursosComProtocolo} icon={FileCheck} tone="emerald" />
          </section>
          <ClinicTabs
            value={abaAtiva}
            onChange={setAbaAtiva}
            items={[
              { value:'recursos', label:'Gerenciar recursos', icon:ClipboardList, count:totalItens },
              { value:'relatorio', label:'Relatório de recursos', icon:BarChart3, count:recursosExistentes.length },
            ]}
          />
        </>
      ) : (
        <>
          {/* Header */}
          <div className="sticky top-0 z-10 flex flex-wrap items-start gap-3 border-b bg-white px-3 py-3 shadow-sm sm:px-4">
            <Link to={backHref} className="p-1.5 hover:bg-gray-100 rounded-lg">
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </Link>
            <div className="min-w-0 flex-1">
              <h1 className="flex items-center gap-2 text-lg font-bold">
                <GlosaGuiaIcon className="h-5 w-5 text-rose-600"/>
                Recursos de Glosa
              </h1>
              <p className="break-all text-sm text-gray-600">Lote: {conciliacao?.numero_lote}</p>
            </div>
            <div className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto sm:justify-end sm:gap-3">
              <Link to={(location.pathname.startsWith('/clinica/') ? '/clinica/modelos-tiss' : '/conciliacao/modelos-tiss') + '?modelo=recurso-glosa'} className="rounded-lg border px-3 py-2 text-xs font-semibold">Guia oficial de recurso</Link>
              <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">{itensDisponiveis.length} itens disponíveis</span>
              {recursosComProtocolo > 0 && (
                <span className="text-xs text-green-600 bg-green-50 px-2 py-1 rounded-full flex items-center gap-1"><Check className="w-3 h-3" />{recursosComProtocolo} com protocolo</span>
              )}
              {recursosPendentesXml.length > 0 && (
                <button onClick={gerarXMLRecurso} disabled={gerandoXml} className="flex w-full items-center justify-center gap-1 rounded-lg bg-green-600 px-3 py-2 text-xs text-white hover:bg-green-700 sm:w-auto sm:py-1.5">
                  <Download className="w-3.5 h-3.5" />{gerandoXml ? 'Validando XML…' : `Gerar XML (${recursosPendentesXml.length})`}
                </button>
              )}
            </div>
          </div>

          {/* Abas */}
          <div className="border-b bg-white px-3 sm:px-4">
            <div className="flex gap-1 overflow-x-auto">
              <button onClick={() => setAbaAtiva('recursos')} className={`px-4 py-2.5 text-sm font-medium border-b-2 transition ${abaAtiva === 'recursos' ? 'border-purple-600 text-purple-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}><ClipboardList className="w-4 h-4 inline mr-2" />Gerenciar Recursos</button>
              <button onClick={() => setAbaAtiva('relatorio')} className={`px-4 py-2.5 text-sm font-medium border-b-2 transition ${abaAtiva === 'relatorio' ? 'border-purple-600 text-purple-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}><BarChart3 className="w-4 h-4 inline mr-2" />Relatório de Recursos</button>
            </div>
          </div>
        </>
      )}

      {/* Conteúdo */}
      <div className={isClinicRoute ? 'rounded-2xl border border-slate-200/80 bg-white p-3 shadow-[0_10px_30px_rgba(15,23,42,0.05)] sm:p-4' : 'p-3 sm:p-4'}>
        {abaAtiva === 'recursos' ? (
          <div className="grid grid-cols-1 gap-0 lg:grid-cols-3">
            <div className={`${sidebarCollapsed ? 'lg:col-span-3' : 'lg:col-span-2'} transition-all duration-300 lg:border-r`}>
              <div className="p-0 sm:p-4">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
                  <div className="bg-white rounded-lg p-3 border-l-4 border-l-red-500 shadow-sm">
                    <p className="text-xs text-gray-500">Total Glosas</p>
                    <p className="font-bold text-red-600 text-lg">R$ {totalGlosas.toFixed(2)}</p>
                    <p className="text-xs text-gray-400">{glosas.length} glosa(s)</p>
                  </div>
                  <div className="bg-white rounded-lg p-3 border-l-4 border-l-purple-500 shadow-sm">
                    <p className="text-xs text-gray-500">Total Recursos</p>
                    <p className="font-bold text-purple-600 text-lg">R$ {totalRecursos.toFixed(2)}</p>
                    <p className="text-xs text-gray-400">{recursosExistentes.filter(r => r.status === 'aberto').length} aberto(s)</p>
                  </div>
                  <div className="bg-white rounded-lg p-3 border-l-4 border-l-blue-500 shadow-sm">
                    <p className="text-xs text-gray-500">Disponível</p>
                    <p className="font-bold text-blue-600 text-lg">R$ {(totalGlosas - totalRecursos).toFixed(2)}</p>
                    <p className="text-xs text-gray-400">{itensDisponiveis.length} itens pendentes</p>
                  </div>
                  <div className="bg-white rounded-lg p-3 border-l-4 border-l-green-500 shadow-sm">
                    <p className="text-xs text-gray-500">Progresso</p>
                    <p className="font-bold text-green-600 text-lg">
                      {totalGlosas > 0 ? Math.round((totalRecursos / totalGlosas) * 100) : 0}%
                    </p>
                    <p className="text-xs text-gray-400">
                      {recursosExistentes.length} recurso(s) registrados
                      {recursosComProtocolo > 0 && ` | ${recursosComProtocolo} com protocolo`}
                    </p>
                  </div>
                </div>

                <AuditoriaGlosaContrato conciliacao={conciliacao} glosas={glosas} onAplicarSugestao={sugestao => setSugestaoRecurso({ ...sugestao, conciliacaoId: id })} />

                <UploadXMLRecurso
                  conciliacaoId={id}
                  tenantId={conciliacao?.tenant_id}
                  conciliacao={conciliacao}
                  onProcessado={carregarDados}
                />

                <button
                  onClick={() => {
                    setGlosaSelecionada(null)
                    setShowManualForm(true)
                  }}
                  className="w-full mb-4 px-4 py-2 border-2 border-dashed border-purple-300 rounded-lg text-purple-600 hover:bg-purple-50 text-sm flex items-center justify-center gap-2"
                >
                  <Plus className="w-4 h-4" /> Adicionar Recurso Manual
                </button>

                {showManualForm && (
                  <div className="bg-white rounded-lg border mb-4">
                    <div className="bg-gradient-to-r from-purple-600 to-indigo-700 px-4 py-2.5 rounded-t-lg flex justify-between items-center">
                      <h3 className="font-medium text-white flex items-center gap-2">
                        <FileText className="w-4 h-4" /> Novo Recurso Manual
                      </h3>
                      <button
                        onClick={() => {
                          setShowManualForm(false)
                          setGlosaSelecionada(null)
                        }}
                        className="p-1 text-white hover:bg-white/20 rounded"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="p-4">
                      <RecursoManualForm
                        onSubmit={handleSubmitManual}
                        saving={saving}
                        onCancel={() => {
                          setShowManualForm(false)
                          setGlosaSelecionada(null)
                        }}
                        conciliacao={conciliacao}
                        glosaParaPreencher={glosaSelecionada}
                        justificativaPreenchida={glosaSelecionada ? justificativasPorItem[glosaSelecionada.id] : ''}
                      />
                    </div>
                  </div>
                )}

                <BatchRecursoModule
                  glosas={glosas}
                  conciliacao={conciliacao}
                  onSubmit={handleSalvarRecursosLote}
                  submitting={saving}
                  recursosSalvos={recursosExistentes}
                  onRefresh={carregarDados}
                  sugestaoRecurso={sugestaoRecurso?.conciliacaoId === id ? sugestaoRecurso : null}
                  onSugestaoConsumida={setSugestaoRecurso}
                />

                <div className="bg-white rounded-lg border mt-4">
                  <div className="flex flex-col gap-2 border-b bg-gray-50 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                    <h3 className="font-medium text-sm flex items-center gap-2">
                      <FileCheck2 className="w-4 h-4 text-green-600" />
                      Recursos Registrados ({recursosExistentes.length})
                    </h3>
                    <span className="text-xs text-purple-600 bg-purple-50 px-2 py-1 rounded-full">
                      Total: R$ {totalRecursos.toFixed(2)}
                    </span>
                  </div>
                  <div className="divide-y max-h-80 overflow-y-auto">
                    {recursosExistentes.length === 0 ? (
                      <p className="p-6 text-center text-gray-500 text-sm">
                        Nenhum recurso registrado. Utilize o módulo acima para recursar glosas.
                      </p>
                    ) : (
                      recursosExistentes.map((recurso) => {
                        const temProtocolo = recurso.numero_protocolo && recurso.numero_protocolo.length > 0
                        const guiaRelacionada = Array.isArray(recurso.glosas?.guias_tiss)
                          ? recurso.glosas.guias_tiss[0]
                          : recurso.glosas?.guias_tiss
                        const numeroGuiaPrestador = guiaRelacionada?.numero_guia_prestador
                          || recurso.metadata?.numero_guia_origem
                          || recurso.glosas?.metadata?.numero_guia
                        const numeroGuiaOperadora = guiaRelacionada?.numero_guia_operadora
                          || recurso.metadata?.numero_guia_operadora
                          || recurso.glosas?.metadata?.numero_guia_operadora

                        return (
                          <div key={recurso.id} className="p-3 hover:bg-gray-50">
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                              <div className="flex-1">
                                <p className="font-medium text-sm">
                                  {recurso.glosas?.descricao || recurso.metadata?.descricao_procedimento || 'Recurso'}
                                </p>
                                <p className="text-xs text-gray-500">Protocolo: {recurso.numero_protocolo || 'N/A'}</p>
                                {numeroGuiaPrestador && (
                                  <p className="text-xs text-gray-500">
                                    Guia prestador: {numeroGuiaPrestador}
                                    {numeroGuiaOperadora && ` | Guia operadora: ${numeroGuiaOperadora}`}
                                  </p>
                                )}
                                <div className="flex items-center gap-2 mt-1 flex-wrap">
                                  <span className={`px-2 py-0.5 rounded-full text-xs ${
                                    recurso.status === 'aberto' ? 'bg-yellow-100 text-yellow-700' :
                                    recurso.status === 'deferido' ? 'bg-green-100 text-green-700' :
                                    'bg-gray-100 text-gray-700'
                                  }`}>
                                    {recurso.status === 'aberto' ? 'Aberto' :
                                     recurso.status === 'deferido' ? 'Deferido' :
                                     recurso.status === 'indeferido' ? 'Indeferido' : recurso.status}
                                  </span>
                                  {temProtocolo ? (
                                    <span className="text-xs text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded-full flex items-center gap-1">
                                      <FileCheck className="w-3 h-3" />
                                      Protocolo: {recurso.numero_protocolo}
                                      {recurso.data_envio && (
                                        <span className="text-[10px] text-gray-400 ml-1">
                                          ({new Date(recurso.data_envio).toLocaleDateString('pt-BR')})
                                        </span>
                                      )}
                                    </span>
                                  ) : (
                                    <span className="text-xs text-orange-600 bg-orange-50 px-1.5 py-0.5 rounded-full flex items-center gap-1">
                                      <AlertCircle className="w-3 h-3" />
                                      Sem protocolo
                                    </span>
                                  )}
                                  {recurso.metadata?.origem === 'XML_RECURSO_GLOSA' && (
                                    <span className="text-xs text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded">
                                      <FileCode className="w-3 h-3 inline mr-1" />Importado
                                    </span>
                                  )}
                                  {recurso.metadata?.origem === 'MANUAL' && (
                                    <span className="text-xs text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">
                                      <FileText className="w-3 h-3 inline mr-1" />Manual
                                    </span>
                                  )}
                                  {recurso.metadata?.origem === 'LOTE_GLOSA' && (
                                    <span className="text-xs text-green-600 bg-green-50 px-1.5 py-0.5 rounded">
                                      <CheckSquare className="w-3 h-3 inline mr-1" />Lote
                                    </span>
                                  )}
                                </div>
                                {recurso.justificativa && (
                                  <p className="text-xs text-gray-600 mt-1 line-clamp-2">{recurso.justificativa}</p>
                                )}
                              </div>
                              <div className="text-left sm:text-right">
                                <p className="font-bold text-purple-600">R$ {recurso.valor_solicitado?.toFixed(2)}</p>
                                {recurso.valor_deferido > 0 && (
                                  <p className="text-xs text-green-600">Deferido: R$ {recurso.valor_deferido?.toFixed(2)}</p>
                                )}
                                <p className="text-xs text-gray-400">{new Date(recurso.created_at).toLocaleDateString()}</p>
                                {recurso.status === 'aberto' && (
                                  <div className="mt-2 flex flex-col items-start gap-2 sm:mt-1 sm:items-end sm:gap-1">
                                    {!temProtocolo ? (
                                      <button
                                        onClick={() => {
                                          setRecursoProtocolo(recurso)
                                          setModalProtocoloOpen(true)
                                        }}
                                        className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
                                      >
                                        <Clipboard className="w-3.5 h-3.5" />
                                        Adicionar Protocolo
                                      </button>
                                    ) : (
                                      <button
                                        onClick={() => {
                                          setRecursoProtocolo(recurso)
                                          setModalProtocoloOpen(true)
                                        }}
                                        className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
                                      >
                                        <Edit3 className="w-3.5 h-3.5" />
                                        Editar Protocolo
                                      </button>
                                    )}
                                    <button
                                      onClick={async () => {
                                        if (!await swalConfirmText('Excluir este recurso?')) return
                                        try {
                                          const { error } = await supabase.from('recursos').delete().eq('id', recurso.id)
                                          if (error) throw error

                                          await recalcularRecursosConciliacao(supabase, id)

                                          notify.success('Recurso excluído!')
                                          carregarDados()
                                        } catch (error) {
                                          notify.error('Erro ao excluir: ' + error.message)
                                        }
                                      }}
                                      className="text-xs text-red-600 hover:text-red-700 flex items-center gap-1"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      Excluir
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-gray-50 p-3 sm:p-4 lg:col-span-1">
              <SidebarGuiasComGlosa
                itensDisponiveis={itensDisponiveis}
                indiceAtual={indiceItemAtual}
                onIrParaItem={(index) => {
                  setIndiceItemAtual(index)
                  const item = itensDisponiveis[index]
                  if (item) {
                    setGlosaSelecionada(item.glosa)
                    setShowManualForm(true)
                  }
                }}
                sidebarCollapsed={sidebarCollapsed}
                setSidebarCollapsed={setSidebarCollapsed}
              />

              <div className="mt-4 flex flex-col gap-2">
                <Link
                  to={backHref}
                  className="px-4 py-2 border rounded-lg hover:bg-gray-50 text-sm text-center flex items-center justify-center gap-2"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Voltar para Conciliações
                </Link>
                <button
                  onClick={() => carregarDados()}
                  className="px-4 py-2 border rounded-lg hover:bg-gray-50 text-sm text-center flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  Recarregar
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="max-w-full">
            <RelatorioRecursosRecursados
              recursos={recursosExistentes}
              conciliacao={conciliacao}
              glosas={glosas}
              onRefresh={carregarDados}
            />
          </div>
        )}
      </div>

      <EditarProtocoloModal
        isOpen={modalProtocoloOpen}
        onClose={() => {
          setModalProtocoloOpen(false)
          setRecursoProtocolo(null)
        }}
        recurso={recursoProtocolo}
        onSave={handleSalvarProtocolo}
      />
    </Shell>
  )
}
