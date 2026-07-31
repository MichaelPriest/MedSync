import { useState, useEffect, useRef, useMemo } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import BatchRecursoModule from '../../components/recursos/BatchRecursoModule'
import { 
  Save, FileText, DollarSign, Calendar, Upload, FileUp, 
  ArrowLeft, Check, Loader, AlertCircle, X, Eye, ChevronDown,
  ChevronRight, Building2, CreditCard, Hash, FileCode, User,
  Clock, Package, Receipt, Plus, RefreshCw, Trash2, Link as LinkIcon,
  Smartphone, Shield, Target, TrendingUp, HelpCircle, List, Database,
  CheckSquare, Square, Unlock, Lock, Copy, FileCheck, FileWarning,
  Search, Info, AlertTriangle, Edit3, ClipboardList, ChevronUp, Menu,
  ArrowRight, Filter, Download, FileArchive, FileX, FileCheck2,
  Clipboard
} from 'lucide-react'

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
    const numeroProtocolo = extractText(guiaRecursoGlosa, 'numeroProtocolo')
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
      numeroProtocolo,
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

      for (const recurso of preview.recursos) {
        const recursoData = {
          tenant_id: tenantId,
          conciliacao_id: conciliacaoId,
          glosa_id: null,
          unidade_id: conciliacao?.unidade_id,
          numero_protocolo: recurso.numeroProtocolo || preview.numeroProtocolo,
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

      if (valorTotal > 0) {
        await supabase
          .from('conciliacoes')
          .update({ valor_recurso: (conciliacao?.valor_recurso || 0) + valorTotal })
          .eq('id', conciliacaoId)
      }

      notify.success(`${recursosInseridos} recurso(s) importado(s)! Total: R$ ${valorTotal.toFixed(2)}`)
      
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
        <div className="flex items-center gap-3">
          <div className="p-2 bg-purple-100 rounded-lg">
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
            className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 cursor-pointer text-sm flex items-center gap-2"
          >
            <Upload className="w-4 h-4" />
            {uploading ? 'Processando...' : 'Selecionar XML'}
          </label>
        </div>
      </div>

      {showPreview && preview && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[85vh] overflow-hidden flex flex-col">
            <div className="p-4 border-b bg-purple-50 flex justify-between items-center shrink-0">
              <div>
                <h3 className="font-bold text-gray-900">Confirmar Importação</h3>
                <p className="text-xs text-gray-600">
                  Protocolo: {preview.numeroProtocolo} | Itens: {preview.totalRecursos} | 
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
            
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div className="bg-gray-50 rounded-lg p-3">
                <h4 className="font-medium text-sm mb-2">Dados da Transação</h4>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div><span className="text-gray-500">Sequencial:</span> {preview.sequencialTransacao}</div>
                  <div><span className="text-gray-500">Data/Hora:</span> {preview.dataRegistroTransacao} {preview.horaRegistroTransacao}</div>
                  <div><span className="text-gray-500">Prestador:</span> {preview.codigoPrestadorNaOperadora}</div>
                  <div><span className="text-gray-500">Registro ANS:</span> {preview.registroANS}</div>
                </div>
              </div>

              <div className="space-y-3 max-h-96 overflow-y-auto">
                {preview.recursos.map((recurso, idx) => (
                  <div key={idx} className="border rounded-lg p-3 bg-white">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-mono text-sm font-medium">Guia: {recurso.numeroGuiaOrigem}</p>
                        <p className="text-xs text-gray-600">Senha: {recurso.senha} | Seq: {recurso.sequencialItem}</p>
                        <p className="text-sm mt-1">{recurso.descricaoProcedimento}</p>
                        <p className="text-xs text-gray-500 mt-1">Cód. Glosa: {recurso.codGlosaItem}</p>
                        <p className="text-xs text-gray-600 mt-1 line-clamp-2">Justificativa: {recurso.justificativaItem}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-purple-600">R$ {recurso.valorRecursado.toFixed(2)}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 border-t bg-gray-50 flex justify-end gap-2 shrink-0">
              <button 
                onClick={() => setShowPreview(false)} 
                className="px-4 py-2 border rounded-lg text-sm"
              >
                Cancelar
              </button>
              <button 
                onClick={handleConfirmarImportacao} 
                disabled={processing} 
                className="px-4 py-2 bg-purple-600 text-white rounded-lg text-sm flex items-center gap-2"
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
    <div className={`bg-white rounded-lg border overflow-hidden sticky top-20 transition-all duration-300 ${isCollapsed ? 'shadow-sm' : ''}`}>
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
                        {guia.itens.map((item, itemIndex) => (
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
const RecursoManualForm = ({ onSubmit, saving, onCancel, conciliacao, glosaParaPreencher, justificativaPreenchida }) => {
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
        descricaoProcedimento: glosa.descricao || '',
        dataRealizacao: glosa.data_identificacao || prev.dataRealizacao,
        sequencialItem: glosa.sequencial_item || '1'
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
    
    if (!formData.protocolo) {
      notify.error('Informe o número do protocolo')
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
            <label className="block text-xs font-medium mb-1">Número do Protocolo *</label>
            <input
              type="text"
              value={formData.protocolo || ''}
              onChange={(e) => setFormData({...formData, protocolo: e.target.value})}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="Número do demonstrativo"
              required
            />
          </div>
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

      <div className="flex justify-end gap-2 pt-2 border-t">
        <button type="button" onClick={onCancel} className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">
          Cancelar
        </button>
        <button type="submit" disabled={saving} className="px-5 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 text-sm flex items-center gap-2">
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
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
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
              Número do Protocolo *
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

          <div className="flex justify-end gap-2 pt-2 border-t">
            <button type="button" onClick={onClose} className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm flex items-center gap-2">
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
// COMPONENTE PRINCIPAL - Recursos (CORRIGIDO)
// =============================================
export default function Recursos() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [loadingProgress, setLoadingProgress] = useState({ etapa: 'Carregando...', progresso: 0 })
  const [saving, setSaving] = useState(false)
  const [conciliacao, setConciliacao] = useState(null)
  const [glosas, setGlosas] = useState([])
  const [recursosExistentes, setRecursosExistentes] = useState([])
  const [showManualForm, setShowManualForm] = useState(false)
  const [glosaSelecionada, setGlosaSelecionada] = useState(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [itensDisponiveis, setItensDisponiveis] = useState([])
  const [indiceItemAtual, setIndiceItemAtual] = useState(0)
  const [justificativasPorItem, setJustificativasPorItem] = useState({})
  
  const [modalProtocoloOpen, setModalProtocoloOpen] = useState(false)
  const [recursoProtocolo, setRecursoProtocolo] = useState(null)

  useEffect(() => { 
    carregarDados() 
  }, [id])

  const carregarDados = async () => {
    setLoading(true)
    setLoadingProgress({ etapa: 'Carregando conciliação...', progresso: 10 })
    try {
      // Buscar conciliação - REMOVENDO campos que não existem
      const { data: conc, error: concError } = await supabase
        .from('conciliacoes')
        .select(`
          *,
          unidades (
            id,
            nome,
            cnpj
          ),
          convenios (
            id,
            nome,
            registro_ans
          )
        `)
        .eq('id', id)
        .single()
      
      if (concError) throw concError
      setConciliacao(conc)
      
      setLoadingProgress({ etapa: 'Carregando glosas...', progresso: 30 })
      
      const { data: todasGlosas } = await supabase
        .from('glosas')
        .select('*')
        .eq('conciliacao_id', id)
      
      const glosasSemRecurso = (todasGlosas || []).filter(g => g.possui_recurso !== true)
      setGlosas(glosasSemRecurso)
      
      setLoadingProgress({ etapa: 'Carregando recursos existentes...', progresso: 50 })
      
      const { data: rec } = await supabase
        .from('recursos')
        .select('*, glosas(descricao, valor)')
        .eq('conciliacao_id', id)
        .order('created_at', { ascending: false })
      setRecursosExistentes(rec || [])
      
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
      const numeroGuia = guiaInfo?.numero || glosa.metadata?.numero_guia || 'SEM GUIA'
      
      let itemEncontrado = null
      if (guiaInfo && guiaInfo.itens && guiaInfo.itens.length > 0) {
        if (glosa.sequencial_item) {
          itemEncontrado = guiaInfo.itens.find(item => 
            String(item.sequencial_item) === String(glosa.sequencial_item)
          )
        }
        if (!itemEncontrado && glosa.codigo_glosa) {
          itemEncontrado = guiaInfo.itens.find(item => 
            item.codigo_glosa === glosa.codigo_glosa
          )
        }
        if (!itemEncontrado) {
          itemEncontrado = guiaInfo.itens.find(item => item.valor_glosa > 0) || guiaInfo.itens[0]
        }
      }
      
      const valorGlosa = glosa.valor || itemEncontrado?.valor_glosa || 0
      const idUnico = `${glosa.id}_${glosa.sequencial_item || '1'}`
      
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
        sequencial_item: glosa.sequencial_item || itemEncontrado?.sequencial_item || '1',
        codigo_procedimento: itemEncontrado?.codigo_procedimento || glosa?.metadata?.codigo_procedimento || '',
        descricao_procedimento: itemEncontrado?.descricao_procedimento || glosa.descricao || '',
        data_realizacao: itemEncontrado?.data_realizacao || glosa.data_identificacao || '',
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
  // HANDLERS
  // =============================================
  const handleSalvarRecursosLote = async (selecionadas, xmlLote = null, protocoloGeral = null) => {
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
              descricao: item.descricao_procedimento || `Glosa código ${item.codigo_glosa}`,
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
          unidade_id: conciliacao.unidade_id,
          numero_protocolo: protocoloGeral,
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
        await supabase
          .from('conciliacoes')
          .update({ 
            valor_recurso: (conciliacao.valor_recurso || 0) + valorTotalLote,
            numero_protocolo: protocoloGeral
          })
          .eq('id', id)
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
        await supabase.from('glosas').update({ possui_recurso: true, status: 'em_recurso' }).eq('id', glosaId)
      } else {
        const { data: novaGlosa } = await supabase
          .from('glosas')
          .insert({
            tenant_id: conciliacao.tenant_id,
            conciliacao_id: id,
            unidade_id: conciliacao.unidade_id,
            convenio_id: conciliacao.convenio_id,
            codigo_glosa: formData.codigoGlosa,
            descricao: formData.descricaoGlosa || formData.descricaoProcedimento || `Glosa código ${formData.codigoGlosa}`,
            motivo: formData.justificativa?.substring(0, 500),
            valor: valor,
            status: 'em_recurso',
            data_identificacao: formData.dataRealizacao,
            possui_recurso: true,
            sequencial_item: formData.sequencialItem || '1',
            metadata: {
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
        unidade_id: conciliacao.unidade_id,
        numero_protocolo: null,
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
      
      await supabase
        .from('conciliacoes')
        .update({ 
          valor_recurso: (conciliacao.valor_recurso || 0) + valor
        })
        .eq('id', id)
      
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

  // =============================================
  // GERADOR DE XML DE RECURSO - TODOS OS DADOS DO BANCO
  // =============================================
  const gerarXMLRecurso = async () => {
    try {
      const recursosParaXML = recursosExistentes.filter(r => r.status === 'aberto')
      
      if (recursosParaXML.length === 0) {
        notify.warning('Não há recursos abertos para gerar XML')
        return
      }
  
      const escapeXml = (value = '') => String(value || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;')
  
      const agora = new Date()
      const data = agora.toISOString().slice(0, 10)
      const sequencial = String(Date.now()).slice(-8)
      
      // =============================================
      // 1. BUSCAR CÓDIGO DO PRESTADOR (DO BANCO)
      // =============================================
      let codigoPrestador = ''
      
      // 1.1 Buscar da conciliação
      if (conciliacao?.codigo_prestador_operadora) {
        codigoPrestador = conciliacao.codigo_prestador_operadora
        console.log(`✅ Código prestador da conciliação: ${codigoPrestador}`)
      }
      
      // 1.2 Se não encontrou, buscar das guias
      if (!codigoPrestador || codigoPrestador === '0000000') {
        const { data: guias } = await supabase
          .from('guias_tiss')
          .select('codigo_prestador_operadora')
          .eq('conciliacao_id', id)
          .not('codigo_prestador_operadora', 'is', null)
          .neq('codigo_prestador_operadora', '')
          .neq('codigo_prestador_operadora', '0000000')
          .limit(1)
        
        if (guias && guias.length > 0 && guias[0].codigo_prestador_operadora) {
          codigoPrestador = guias[0].codigo_prestador_operadora
          console.log(`✅ Código prestador das guias: ${codigoPrestador}`)
        }
      }
      
      // 1.3 Se não encontrou, buscar do metadata dos recursos
      if (!codigoPrestador || codigoPrestador === '0000000') {
        for (const recurso of recursosParaXML) {
          if (recurso.metadata?.codigo_prestador && 
              recurso.metadata.codigo_prestador !== '0000000') {
            codigoPrestador = recurso.metadata.codigo_prestador
            console.log(`✅ Código prestador do metadata: ${codigoPrestador}`)
            break
          }
          if (recurso.metadata?.codigoPrestadorNaOperadora && 
              recurso.metadata.codigoPrestadorNaOperadora !== '0000000') {
            codigoPrestador = recurso.metadata.codigoPrestadorNaOperadora
            console.log(`✅ Código prestador do metadata (ANS): ${codigoPrestador}`)
            break
          }
        }
      }
      
      // 1.4 Se ainda não tem, buscar da tabela recursos (campo separado)
      if (!codigoPrestador || codigoPrestador === '0000000') {
        const { data: recs } = await supabase
          .from('recursos')
          .select('metadata')
          .eq('conciliacao_id', id)
          .not('metadata->codigo_prestador', 'is', null)
          .limit(1)
        
        if (recs && recs.length > 0 && recs[0].metadata?.codigo_prestador) {
          codigoPrestador = recs[0].metadata.codigo_prestador
        }
      }
      
      // Se não encontrou em lugar nenhum, usar valor padrão
      if (!codigoPrestador || codigoPrestador === '0000000') {
        codigoPrestador = '00000000056509'
        console.log(`⚠️ Código prestador não encontrado, usando padrão: ${codigoPrestador}`)
      }
  
      // =============================================
      // 2. BUSCAR NÚMERO DO LOTE (DO BANCO)
      // =============================================
      let numeroLote = conciliacao?.numero_lote || ''
      numeroLote = numeroLote.replace(/\D/g, '')
      
      if (!numeroLote || numeroLote.length === 0) {
        // Buscar da primeira guia
        const { data: guia } = await supabase
          .from('guias_tiss')
          .select('numero_lote_prestador')
          .eq('conciliacao_id', id)
          .not('numero_lote_prestador', 'is', null)
          .limit(1)
        
        if (guia && guia.length > 0 && guia[0].numero_lote_prestador) {
          numeroLote = guia[0].numero_lote_prestador.replace(/\D/g, '')
        }
      }
      
      if (!numeroLote || numeroLote.length === 0) {
        numeroLote = sequencial
        console.log(`⚠️ Número do lote não encontrado, usando sequencial: ${numeroLote}`)
      }
  
      // =============================================
      // 3. BUSCAR PROTOCOLO (DO BANCO)
      // =============================================
      let numeroProtocolo = ''
      
      // 3.1 Buscar dos recursos
      for (const recurso of recursosParaXML) {
        if (recurso.metadata?.protocolo_geral) {
          numeroProtocolo = recurso.metadata.protocolo_geral
          console.log(`✅ Protocolo do metadata: ${numeroProtocolo}`)
          break
        }
        if (recurso.numero_protocolo) {
          numeroProtocolo = recurso.numero_protocolo
          console.log(`✅ Protocolo do recurso: ${numeroProtocolo}`)
          break
        }
      }
      
      // 3.2 Se não encontrou, buscar das guias
      if (!numeroProtocolo) {
        const { data: guias } = await supabase
          .from('guias_tiss')
          .select('protocolo_recebimento')
          .eq('conciliacao_id', id)
          .not('protocolo_recebimento', 'is', null)
          .neq('protocolo_recebimento', '')
          .limit(1)
        
        if (guias && guias.length > 0 && guias[0].protocolo_recebimento) {
          numeroProtocolo = guias[0].protocolo_recebimento
          console.log(`✅ Protocolo das guias: ${numeroProtocolo}`)
        }
      }
      
      // 3.3 Se ainda não tem, usar o número do lote
      if (!numeroProtocolo) {
        numeroProtocolo = numeroLote
        console.log(`⚠️ Protocolo não encontrado, usando número do lote: ${numeroProtocolo}`)
      }
      
      numeroProtocolo = numeroProtocolo.replace(/[^a-zA-Z0-9]/g, '')
  
      const valorTotal = recursosParaXML.reduce((sum, r) => sum + (r.valor_solicitado || 0), 0)
      
      // =============================================
      // 4. BUSCAR REGISTRO ANS E NOME OPERADORA (DO BANCO)
      // =============================================
      let registroANS = ''
      let nomeOperadora = ''
      
      // 4.1 Buscar da conciliação
      if (conciliacao?.convenios?.registro_ans) {
        registroANS = conciliacao.convenios.registro_ans
      }
      if (conciliacao?.convenios?.nome) {
        nomeOperadora = conciliacao.convenios.nome
      }
      
      // 4.2 Se não encontrou, buscar das guias
      if (!registroANS || !nomeOperadora) {
        const { data: guias } = await supabase
          .from('guias_tiss')
          .select('registro_ans, nome_operadora')
          .eq('conciliacao_id', id)
          .not('registro_ans', 'is', null)
          .limit(1)
        
        if (guias && guias.length > 0) {
          if (!registroANS && guias[0].registro_ans) {
            registroANS = guias[0].registro_ans
          }
          if (!nomeOperadora && guias[0].nome_operadora) {
            nomeOperadora = guias[0].nome_operadora
          }
        }
      }
      
      // 4.3 Se ainda não tem, usar valores padrão
      if (!registroANS) {
        registroANS = '005711'
        console.log(`⚠️ Registro ANS não encontrado, usando padrão: ${registroANS}`)
      }
      if (!nomeOperadora) {
        nomeOperadora = 'BRADESCO SAÚDE S/A'
        console.log(`⚠️ Nome operadora não encontrado, usando padrão: ${nomeOperadora}`)
      }
  
      // =============================================
      // 5. BUSCAR DADOS DAS GUIAS (DO BANCO)
      // =============================================
      const guiasRecurso = {}
      
      for (const recurso of recursosParaXML) {
        const guiaOrigem = recurso.metadata?.numero_guia_origem || recurso.numeroGuia || 'SEM_GUIA'
        
        // Buscar dados completos da guia no banco
        let guiaCompleta = null
        if (guiaOrigem !== 'SEM_GUIA') {
          const { data: guia } = await supabase
            .from('guias_tiss')
            .select('*')
            .eq('numero_guia_prestador', guiaOrigem)
            .eq('conciliacao_id', id)
            .maybeSingle()
          
          if (guia) {
            guiaCompleta = guia
            console.log(`✅ Guia encontrada: ${guia.numero_guia_prestador}`)
          }
        }
        
        if (!guiasRecurso[guiaOrigem]) {
          // =============================================
          // NÚMERO DA GUIA OPERADORA (DO BANCO)
          // =============================================
          let numeroGuiaOperadora = ''
          
          // 1. Buscar da guia completa (prioridade)
          if (guiaCompleta?.numero_guia_operadora) {
            numeroGuiaOperadora = guiaCompleta.numero_guia_operadora
          }
          
          // 2. Buscar do metadata do recurso
          if (!numeroGuiaOperadora && recurso.metadata?.numero_guia_operadora) {
            numeroGuiaOperadora = recurso.metadata.numero_guia_operadora
          }
          
          // 3. Se ainda não tem, usar o mesmo número da guia prestador (NUNCA DEIXAR VAZIO)
          if (!numeroGuiaOperadora) {
            numeroGuiaOperadora = guiaOrigem
            console.log(`⚠️ Número guia operadora não encontrado, usando o mesmo da guia prestador: ${numeroGuiaOperadora}`)
          }
          
          // =============================================
          // SENHA DA GUIA (DO BANCO)
          // =============================================
          let senha = ''
          if (guiaCompleta?.senha) {
            senha = guiaCompleta.senha
          } else if (recurso.metadata?.senha) {
            senha = recurso.metadata.senha
          }
          
          guiasRecurso[guiaOrigem] = {
            guia: guiaOrigem,
            operadora: numeroGuiaOperadora,
            senha: senha,
            itens: [],
            guiaCompleta: guiaCompleta
          }
        }
        
        // =============================================
        // DATA DE REALIZAÇÃO (DO BANCO)
        // =============================================
        let dataRealizacao = ''
        
        // 1. Buscar do metadata do recurso
        if (recurso.metadata?.data_realizacao) {
          dataRealizacao = recurso.metadata.data_realizacao
        }
        
        // 2. Buscar dos itens da guia
        if (!dataRealizacao && guiaCompleta?.itens) {
          let itensArray = []
          if (typeof guiaCompleta.itens === 'string') {
            try { itensArray = JSON.parse(guiaCompleta.itens) } catch (e) { itensArray = [] }
          } else if (Array.isArray(guiaCompleta.itens)) {
            itensArray = guiaCompleta.itens
          }
          
          const sequencialItem = recurso.metadata?.sequencial_item || '1'
          const itemEncontrado = itensArray.find(item => 
            String(item.sequencial_item) === String(sequencialItem) ||
            String(item.sequencialItem) === String(sequencialItem)
          )
          
          if (itemEncontrado?.data_realizacao && itemEncontrado.data_realizacao !== '0001-01-01') {
            dataRealizacao = itemEncontrado.data_realizacao
          }
        }
        
        // 3. Buscar da data de início da guia
        if (!dataRealizacao && guiaCompleta?.data_inicio_fat && 
            guiaCompleta.data_inicio_fat !== '0001-01-01') {
          dataRealizacao = guiaCompleta.data_inicio_fat
        }
        
        // 4. Buscar da data de abertura do recurso
        if (!dataRealizacao) {
          dataRealizacao = recurso.data_abertura || data
        }
        
        console.log(`📅 Item ${recurso.metadata?.sequencial_item || '1'} da guia ${guiaOrigem}: data=${dataRealizacao}`)
        
        // =============================================
        // DADOS DO PROCEDIMENTO (DO BANCO)
        // =============================================
        const codigoTabela = recurso.metadata?.codigo_tabela || '00'
        const codigoProcedimento = recurso.metadata?.codigo_procedimento || '00000000'
        const descricaoProcedimento = recurso.metadata?.descricao_procedimento || 'Procedimento não especificado'
        const codGlosaItem = recurso.metadata?.cod_glosa || ''
        const valorRecursado = recurso.valor_solicitado || 0
        const justificativaItem = recurso.justificativa || 'Recurso conforme documentação anexa'
        
        guiasRecurso[guiaOrigem].itens.push({
          sequencialItem: recurso.metadata?.sequencial_item || '1',
          dataInicio: dataRealizacao,
          codigoTabela: codigoTabela,
          codigoProcedimento: codigoProcedimento,
          descricaoProcedimento: descricaoProcedimento,
          codGlosaItem: codGlosaItem,
          valorRecursado: valorRecursado,
          justificativaItem: justificativaItem
        })
      }
  
      // =============================================
      // CONSTRUIR XML
      // =============================================
      let xml = `<?xml version="1.0" encoding="ISO-8859-1"?>\n`
      xml += `<ans:mensagemTISS xmlns:ans="http://www.ans.gov.br/padroes/tiss/schemas" xmlns:ns2="http://www.w3.org/2000/09/xmldsig#">\n`
      
      xml += `  <ans:cabecalho>\n`
      xml += `    <ans:identificacaoTransacao>\n`
      xml += `      <ans:tipoTransacao>RECURSO_GLOSA</ans:tipoTransacao>\n`
      xml += `      <ans:sequencialTransacao>${sequencial}</ans:sequencialTransacao>\n`
      xml += `      <ans:dataRegistroTransacao>${data}</ans:dataRegistroTransacao>\n`
      xml += `      <ans:horaRegistroTransacao>${agora.toTimeString().slice(0, 8)}</ans:horaRegistroTransacao>\n`
      xml += `    </ans:identificacaoTransacao>\n`
      xml += `    <ans:origem>\n`
      xml += `      <ans:identificacaoPrestador>\n`
      xml += `        <ans:codigoPrestadorNaOperadora>${escapeXml(codigoPrestador)}</ans:codigoPrestadorNaOperadora>\n`
      xml += `      </ans:identificacaoPrestador>\n`
      xml += `    </ans:origem>\n`
      xml += `    <ans:destino>\n`
      xml += `      <ans:registroANS>${escapeXml(registroANS)}</ans:registroANS>\n`
      xml += `    </ans:destino>\n`
      xml += `    <ans:Padrao>4.02.00</ans:Padrao>\n`
      xml += `  </ans:cabecalho>\n`
      
      xml += `  <ans:prestadorParaOperadora>\n`
      xml += `    <ans:recursoGlosa>\n`
      xml += `      <ans:guiaRecursoGlosa>\n`
      xml += `        <ans:registroANS>${escapeXml(registroANS)}</ans:registroANS>\n`
      xml += `        <ans:numeroGuiaRecGlosaPrestador>${sequencial}</ans:numeroGuiaRecGlosaPrestador>\n`
      xml += `        <ans:nomeOperadora>${escapeXml(nomeOperadora)}</ans:nomeOperadora>\n`
      xml += `        <ans:objetoRecurso>2</ans:objetoRecurso>\n`
      xml += `        <ans:dadosContratado>\n`
      xml += `          <ans:codigoPrestadorNaOperadora>${escapeXml(codigoPrestador)}</ans:codigoPrestadorNaOperadora>\n`
      xml += `        </ans:dadosContratado>\n`
      xml += `        <ans:numeroLote>${numeroLote}</ans:numeroLote>\n`
      xml += `        <ans:numeroProtocolo>${escapeXml(numeroProtocolo)}</ans:numeroProtocolo>\n`
      xml += `        <ans:opcaoRecurso>\n`
      
      let valorTotalGeral = 0
      for (const guiaKey of Object.keys(guiasRecurso)) {
        const guia = guiasRecurso[guiaKey]
        let valorTotalGuia = 0
        
        xml += `          <ans:recursoGuia>\n`
        xml += `            <ans:numeroGuiaOrigem>${escapeXml(guia.guia)}</ans:numeroGuiaOrigem>\n`
        xml += `            <ans:numeroGuiaOperadora>${escapeXml(guia.operadora)}</ans:numeroGuiaOperadora>\n`
        if (guia.senha) {
          xml += `            <ans:senha>${escapeXml(guia.senha)}</ans:senha>\n`
        }
        xml += `            <ans:opcaoRecursoGuia>\n`
        
        for (const item of guia.itens) {
          xml += `              <ans:itensGuia>\n`
          xml += `                <ans:sequencialItem>${escapeXml(item.sequencialItem)}</ans:sequencialItem>\n`
          xml += `                <ans:dataInicio>${item.dataInicio}</ans:dataInicio>\n`
          xml += `                <ans:procRecurso>\n`
          xml += `                  <ans:codigoTabela>${escapeXml(item.codigoTabela)}</ans:codigoTabela>\n`
          xml += `                  <ans:codigoProcedimento>${escapeXml(item.codigoProcedimento)}</ans:codigoProcedimento>\n`
          xml += `                  <ans:descricaoProcedimento>${escapeXml(item.descricaoProcedimento)}</ans:descricaoProcedimento>\n`
          xml += `                </ans:procRecurso>\n`
          xml += `                <ans:grauParticipacao>00</ans:grauParticipacao>\n`
          xml += `                <ans:codGlosaItem>${escapeXml(item.codGlosaItem)}</ans:codGlosaItem>\n`
          xml += `                <ans:valorRecursado>${item.valorRecursado.toFixed(2)}</ans:valorRecursado>\n`
          xml += `                <ans:justificativaItem>${escapeXml(item.justificativaItem)}</ans:justificativaItem>\n`
          xml += `              </ans:itensGuia>\n`
          valorTotalGuia += item.valorRecursado
        }
        
        xml += `            </ans:opcaoRecursoGuia>\n`
        xml += `          </ans:recursoGuia>\n`
        valorTotalGeral += valorTotalGuia
      }
      
      xml += `        </ans:opcaoRecurso>\n`
      xml += `        <ans:valorTotalRecursado>${valorTotalGeral.toFixed(2)}</ans:valorTotalRecursado>\n`
      xml += `        <ans:dataRecurso>${data}</ans:dataRecurso>\n`
      xml += `      </ans:guiaRecursoGlosa>\n`
      xml += `    </ans:recursoGlosa>\n`
      xml += `  </ans:prestadorParaOperadora>\n`
      
      const hash = await calcularMD5(xml.replace(/<\?xml.*?\?>\n?/, ''))
      xml += `  <ans:epilogo>\n`
      xml += `    <ans:hash>${hash}</ans:hash>\n`
      xml += `  </ans:epilogo>\n`
      xml += `</ans:mensagemTISS>`
      
      const blob = new Blob([xml], { type: 'application/xml' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `RECURSO_GLOSA_${nomeOperadora.replace(/[^a-zA-Z0-9]/g, '')}_${numeroLote}_${data}.xml`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      
      notify.success(`XML gerado com ${recursosParaXML.length} recurso(s)!`)
      
    } catch (error) {
      console.error('Erro ao gerar XML:', error)
      notify.error('Erro ao gerar XML: ' + error.message)
    }
  }
  
  // =============================================
  // FUNÇÃO PARA CALCULAR MD5 (PADRÃO TISS)
  // =============================================
  
  // Função MD5 completa em JavaScript (puro, sem dependências)
  const calcularMD5 = (texto) => {
    // Função auxiliar para MD5
    function md5(string) {
      function md5RotateLeft(lValue, iShiftBits) {
        return (lValue << iShiftBits) | (lValue >>> (32 - iShiftBits));
      }
  
      function md5AddUnsigned(lX, lY) {
        var lX4, lY4, lX8, lY8, lResult;
        lX8 = (lX & 0x80000000);
        lY8 = (lY & 0x80000000);
        lX4 = (lX & 0x40000000);
        lY4 = (lY & 0x40000000);
        lResult = (lX & 0x3FFFFFFF) + (lY & 0x3FFFFFFF);
        if (lX4 & lY4) {
          return (lResult ^ 0x80000000 ^ lX8 ^ lY8);
        }
        if (lX4 | lY4) {
          if (lResult & 0x40000000) {
            return (lResult ^ 0xC0000000 ^ lX8 ^ lY8);
          } else {
            return (lResult ^ 0x40000000 ^ lX8 ^ lY8);
          }
        } else {
          return (lResult ^ lX8 ^ lY8);
        }
      }
  
      function md5F(x, y, z) { return (x & y) | ((~x) & z); }
      function md5G(x, y, z) { return (x & z) | (y & (~z)); }
      function md5H(x, y, z) { return (x ^ y ^ z); }
      function md5I(x, y, z) { return (y ^ (x | (~z))); }
  
      function md5FF(a, b, c, d, x, s, ac) {
        a = md5AddUnsigned(a, md5AddUnsigned(md5AddUnsigned(md5F(b, c, d), x), ac));
        return md5AddUnsigned(md5RotateLeft(a, s), b);
      }
  
      function md5GG(a, b, c, d, x, s, ac) {
        a = md5AddUnsigned(a, md5AddUnsigned(md5AddUnsigned(md5G(b, c, d), x), ac));
        return md5AddUnsigned(md5RotateLeft(a, s), b);
      }
  
      function md5HH(a, b, c, d, x, s, ac) {
        a = md5AddUnsigned(a, md5AddUnsigned(md5AddUnsigned(md5H(b, c, d), x), ac));
        return md5AddUnsigned(md5RotateLeft(a, s), b);
      }
  
      function md5II(a, b, c, d, x, s, ac) {
        a = md5AddUnsigned(a, md5AddUnsigned(md5AddUnsigned(md5I(b, c, d), x), ac));
        return md5AddUnsigned(md5RotateLeft(a, s), b);
      }
  
      function md5ConvertToWordArray(string) {
        var lWordCount;
        var lMessageLength = string.length;
        var lNumberOfWords_temp1 = lMessageLength + 8;
        var lNumberOfWords_temp2 = (lNumberOfWords_temp1 - (lNumberOfWords_temp1 % 64)) / 64;
        var lNumberOfWords = (lNumberOfWords_temp2 + 1) * 16;
        var lWordArray = new Array(lNumberOfWords - 1);
        var lBytePosition = 0;
        var lByteCount = 0;
        while (lByteCount < lMessageLength) {
          lWordCount = (lByteCount - (lByteCount % 4)) / 4;
          lBytePosition = (lByteCount % 4) * 8;
          lWordArray[lWordCount] = (lWordArray[lWordCount] | (string.charCodeAt(lByteCount) << lBytePosition));
          lByteCount++;
        }
        lWordCount = (lByteCount - (lByteCount % 4)) / 4;
        lBytePosition = (lByteCount % 4) * 8;
        lWordArray[lWordCount] = lWordArray[lWordCount] | (0x80 << lBytePosition);
        lWordArray[lNumberOfWords - 2] = lMessageLength << 3;
        lWordArray[lNumberOfWords - 1] = lMessageLength >>> 29;
        return lWordArray;
      }
  
      function md5WordToHex(lValue) {
        var lWordToHexValue = "", lWordToHexValue_temp = "", lByte, lCount;
        for (lCount = 0; lCount <= 3; lCount++) {
          lByte = (lValue >>> (lCount * 8)) & 255;
          lWordToHexValue_temp = "0" + lByte.toString(16);
          lWordToHexValue = lWordToHexValue + lWordToHexValue_temp.substr(lWordToHexValue_temp.length - 2, 2);
        }
        return lWordToHexValue;
      }
  
      function md5Utf8Encode(string) {
        string = string.replace(/\r\n/g, "\n");
        var utftext = "";
        for (var n = 0; n < string.length; n++) {
          var c = string.charCodeAt(n);
          if (c < 128) {
            utftext += String.fromCharCode(c);
          } else if ((c > 127) && (c < 2048)) {
            utftext += String.fromCharCode((c >> 6) | 192);
            utftext += String.fromCharCode((c & 63) | 128);
          } else {
            utftext += String.fromCharCode((c >> 12) | 224);
            utftext += String.fromCharCode(((c >> 6) & 63) | 128);
            utftext += String.fromCharCode((c & 63) | 128);
          }
        }
        return utftext;
      }
  
      var x = md5ConvertToWordArray(md5Utf8Encode(string));
      var a = 0x67452301;
      var b = 0xEFCDAB89;
      var c = 0x98BADCFE;
      var d = 0x10325476;
      var aa, bb, cc, dd;
  
      for (var k = 0; k < x.length; k += 16) {
        aa = a;
        bb = b;
        cc = c;
        dd = d;
        a = md5FF(a, b, c, d, x[k + 0], 7, 0xD76AA478);
        d = md5FF(d, a, b, c, x[k + 1], 12, 0xE8C7B756);
        c = md5FF(c, d, a, b, x[k + 2], 17, 0x242070DB);
        b = md5FF(b, c, d, a, x[k + 3], 22, 0xC1BDCEEE);
        a = md5FF(a, b, c, d, x[k + 4], 7, 0xF57C0FAF);
        d = md5FF(d, a, b, c, x[k + 5], 12, 0x4787C62A);
        c = md5FF(c, d, a, b, x[k + 6], 17, 0xA8304613);
        b = md5FF(b, c, d, a, x[k + 7], 22, 0xFD469501);
        a = md5FF(a, b, c, d, x[k + 8], 7, 0x698098D8);
        d = md5FF(d, a, b, c, x[k + 9], 12, 0x8B44F7AF);
        c = md5FF(c, d, a, b, x[k + 10], 17, 0xFFFF5BB1);
        b = md5FF(b, c, d, a, x[k + 11], 22, 0x895CD7BE);
        a = md5FF(a, b, c, d, x[k + 12], 7, 0x6B901122);
        d = md5FF(d, a, b, c, x[k + 13], 12, 0xFD987193);
        c = md5FF(c, d, a, b, x[k + 14], 17, 0xA679438E);
        b = md5FF(b, c, d, a, x[k + 15], 22, 0x49B40821);
        a = md5GG(a, b, c, d, x[k + 1], 5, 0xF61E2562);
        d = md5GG(d, a, b, c, x[k + 6], 9, 0xC040B340);
        c = md5GG(c, d, a, b, x[k + 11], 14, 0x265E5A51);
        b = md5GG(b, c, d, a, x[k + 0], 20, 0xE9B6C7AA);
        a = md5GG(a, b, c, d, x[k + 5], 5, 0xD62F105D);
        d = md5GG(d, a, b, c, x[k + 10], 9, 0x02441453);
        c = md5GG(c, d, a, b, x[k + 15], 14, 0xD8A1E681);
        b = md5GG(b, c, d, a, x[k + 4], 20, 0xE7D3FBC8);
        a = md5GG(a, b, c, d, x[k + 9], 5, 0x21E1CDE6);
        d = md5GG(d, a, b, c, x[k + 14], 9, 0xC33707D6);
        c = md5GG(c, d, a, b, x[k + 3], 14, 0xF4D50D87);
        b = md5GG(b, c, d, a, x[k + 8], 20, 0x455A14ED);
        a = md5GG(a, b, c, d, x[k + 13], 5, 0xA9E3E905);
        d = md5GG(d, a, b, c, x[k + 2], 9, 0xFCEFA3F8);
        c = md5GG(c, d, a, b, x[k + 7], 14, 0x676F02D9);
        b = md5GG(b, c, d, a, x[k + 12], 20, 0x8D2A4C8A);
        a = md5HH(a, b, c, d, x[k + 5], 4, 0xFFFA3942);
        d = md5HH(d, a, b, c, x[k + 8], 11, 0x8771F681);
        c = md5HH(c, d, a, b, x[k + 11], 16, 0x6D9D6122);
        b = md5HH(b, c, d, a, x[k + 14], 23, 0xFDE5380C);
        a = md5HH(a, b, c, d, x[k + 1], 4, 0xA4BEEA44);
        d = md5HH(d, a, b, c, x[k + 4], 11, 0x4BDECFA9);
        c = md5HH(c, d, a, b, x[k + 7], 16, 0xF6BB4B60);
        b = md5HH(b, c, d, a, x[k + 10], 23, 0xBEBFBC70);
        a = md5HH(a, b, c, d, x[k + 13], 4, 0x289B7EC6);
        d = md5HH(d, a, b, c, x[k + 0], 11, 0xEAA127FA);
        c = md5HH(c, d, a, b, x[k + 3], 16, 0xD4EF3085);
        b = md5HH(b, c, d, a, x[k + 6], 23, 0x04881D05);
        a = md5HH(a, b, c, d, x[k + 9], 4, 0xD9D4D039);
        d = md5HH(d, a, b, c, x[k + 12], 11, 0xE6DB99E5);
        c = md5HH(c, d, a, b, x[k + 15], 16, 0x1FA27CF8);
        b = md5HH(b, c, d, a, x[k + 2], 23, 0xC4AC5665);
        a = md5II(a, b, c, d, x[k + 0], 6, 0xF4292244);
        d = md5II(d, a, b, c, x[k + 7], 10, 0x432AFF97);
        c = md5II(c, d, a, b, x[k + 14], 15, 0xAB9423A7);
        b = md5II(b, c, d, a, x[k + 5], 21, 0xFC93A039);
        a = md5II(a, b, c, d, x[k + 12], 6, 0x655B59C3);
        d = md5II(d, a, b, c, x[k + 3], 10, 0x8F0CCC92);
        c = md5II(c, d, a, b, x[k + 10], 15, 0xFFEFF47D);
        b = md5II(b, c, d, a, x[k + 1], 21, 0x85845DD1);
        a = md5II(a, b, c, d, x[k + 8], 6, 0x6FA87E4F);
        d = md5II(d, a, b, c, x[k + 15], 10, 0xFE2CE6E0);
        c = md5II(c, d, a, b, x[k + 6], 15, 0xA3014314);
        b = md5II(b, c, d, a, x[k + 13], 21, 0x4E0811A1);
        a = md5II(a, b, c, d, x[k + 4], 6, 0xF7537E82);
        d = md5II(d, a, b, c, x[k + 11], 10, 0xBD3AF235);
        c = md5II(c, d, a, b, x[k + 2], 15, 0x2AD7D2BB);
        b = md5II(b, c, d, a, x[k + 9], 21, 0xEB86D391);
        a = md5AddUnsigned(a, aa);
        b = md5AddUnsigned(b, bb);
        c = md5AddUnsigned(c, cc);
        d = md5AddUnsigned(d, dd);
      }
  
      return (md5WordToHex(a) + md5WordToHex(b) + md5WordToHex(c) + md5WordToHex(d)).toLowerCase();
    }
  
    // Aplicar MD5 ao texto
    return md5(texto);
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
  // RENDER
  // =============================================
  
  if (loading) {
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
        <div className="ml-auto flex items-center gap-3">
          <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
            {itensDisponiveis.length} itens disponíveis
          </span>
          {recursosComProtocolo > 0 && (
            <span className="text-xs text-green-600 bg-green-50 px-2 py-1 rounded-full flex items-center gap-1">
              <Check className="w-3 h-3" />
              {recursosComProtocolo} com protocolo
            </span>
          )}
          {recursosExistentes.filter(r => r.status === 'aberto').length > 0 && (
            <button
              onClick={gerarXMLRecurso}
              className="px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 text-xs flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              Gerar XML ({recursosExistentes.filter(r => r.status === 'aberto').length})
            </button>
          )}
        </div>
      </div>

      {/* Grid Principal com Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-0">
        {/* Coluna Principal */}
        <div className={`${sidebarCollapsed ? 'lg:col-span-3' : 'lg:col-span-2'} border-r transition-all duration-300`}>
          <div className="p-4">
            {/* Cards Resumo */}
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

            {/* Upload XML */}
            <UploadXMLRecurso 
              conciliacaoId={id} 
              tenantId={conciliacao?.tenant_id} 
              conciliacao={conciliacao} 
              onProcessado={carregarDados} 
            />

            {/* Botão Adicionar Manual */}
            <button 
              onClick={() => {
                setGlosaSelecionada(null)
                setShowManualForm(true)
              }} 
              className="w-full mb-4 px-4 py-2 border-2 border-dashed border-purple-300 rounded-lg text-purple-600 hover:bg-purple-50 text-sm flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" /> Adicionar Recurso Manual
            </button>

            {/* Formulário Manual */}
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

            {/* BATCH RECURSO MODULE */}
            <BatchRecursoModule
              glosas={glosas}
              conciliacao={conciliacao}
              onSubmit={handleSalvarRecursosLote}
              submitting={saving}
              recursosSalvos={recursosExistentes}
              onRefresh={carregarDados}
            />

            {/* Lista de Recursos Registrados com Edição de Protocolo */}
            <div className="bg-white rounded-lg border mt-4">
              <div className="px-4 py-2.5 border-b bg-gray-50 flex justify-between items-center">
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
                    
                    return (
                      <div key={recurso.id} className="p-3 hover:bg-gray-50">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <p className="font-medium text-sm">
                              {recurso.glosas?.descricao || recurso.metadata?.descricao_procedimento || 'Recurso'}
                            </p>
                            <p className="text-xs text-gray-500">Protocolo: {recurso.numero_protocolo || 'N/A'}</p>
                            {recurso.metadata?.numero_guia_origem && (
                              <p className="text-xs text-gray-500">Guia: {recurso.metadata.numero_guia_origem}</p>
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
                          <div className="text-right">
                            <p className="font-bold text-purple-600">R$ {recurso.valor_solicitado?.toFixed(2)}</p>
                            {recurso.valor_deferido > 0 && (
                              <p className="text-xs text-green-600">Deferido: R$ {recurso.valor_deferido?.toFixed(2)}</p>
                            )}
                            <p className="text-xs text-gray-400">{new Date(recurso.created_at).toLocaleDateString()}</p>
                            {recurso.status === 'aberto' && (
                              <div className="mt-1 flex flex-col items-end gap-1">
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
                                    if (!confirm('Excluir este recurso?')) return
                                    try {
                                      const { error } = await supabase.from('recursos').delete().eq('id', recurso.id)
                                      if (error) throw error
                                      
                                      if (recurso.glosa_id) {
                                        await supabase
                                          .from('glosas')
                                          .update({ possui_recurso: false, status: 'pendente' })
                                          .eq('id', recurso.glosa_id)
                                      }
                                      
                                      await supabase
                                        .from('conciliacoes')
                                        .update({ valor_recurso: Math.max(0, (conciliacao.valor_recurso || 0) - (recurso.valor_solicitado || 0)) })
                                        .eq('id', id)
                                      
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

        {/* Sidebar Direita - Guias com Glosa */}
        <div className="lg:col-span-1 bg-gray-50 p-4">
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
              to="/conciliacao" 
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

      {/* Modal de Edição de Protocolo */}
      <EditarProtocoloModal
        isOpen={modalProtocoloOpen}
        onClose={() => {
          setModalProtocoloOpen(false)
          setRecursoProtocolo(null)
        }}
        recurso={recursoProtocolo}
        onSave={handleSalvarProtocolo}
      />
    </div>
  )
}
