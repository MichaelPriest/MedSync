import { useState, useEffect, useRef } from 'react'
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
  ArrowRight, Filter, Download, FileArchive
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
            senha: recurso.senha,
            sequencial_item: recurso.sequencialItem,
            cod_glosa: recurso.codGlosaItem,
            descricao_procedimento: recurso.descricaoProcedimento
          }
        }

        const { error } = await supabase.from('recursos').insert(recursoData)
        if (error) throw error

        recursosInseridos++
        valorTotal += recurso.valorRecursado
      }

      await supabase
        .from('conciliacoes')
        .update({ valor_recurso: (conciliacao?.valor_recurso || 0) + valorTotal })
        .eq('id', conciliacaoId)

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
// COMPONENTE PRINCIPAL - Recursos
// =============================================
export default function Recursos() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [conciliacao, setConciliacao] = useState(null)
  const [glosas, setGlosas] = useState([])
  const [recursosExistentes, setRecursosExistentes] = useState([])
  const [showManualForm, setShowManualForm] = useState(false)
  const [glosaSelecionada, setGlosaSelecionada] = useState(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [itensDisponiveis, setItensDisponiveis] = useState([])
  const [indiceItemAtual, setIndiceItemAtual] = useState(0)
  const [modoFiltro, setModoFiltro] = useState('guia_atual')
  const [codigosFiltrados, setCodigosFiltrados] = useState([])
  const [justificativasPorItem, setJustificativasPorItem] = useState({})

  useEffect(() => { 
    carregarDados() 
  }, [id])

  const carregarDados = async () => {
    setLoading(true)
    try {
      // Buscar conciliação
      const { data: conc } = await supabase
        .from('conciliacoes')
        .select('*, unidades(nome), convenios(nome)')
        .eq('id', id)
        .single()
      setConciliacao(conc)
      
      // Buscar TODAS as glosas da conciliação
      const { data: todasGlosas } = await supabase
        .from('glosas')
        .select('*')
        .eq('conciliacao_id', id)
      
      // Filtrar apenas as que NÃO possuem recurso
      const glosasSemRecurso = (todasGlosas || []).filter(g => g.possui_recurso !== true)
      setGlosas(glosasSemRecurso)
      
      // Buscar recursos existentes
      const { data: rec } = await supabase
        .from('recursos')
        .select('*, glosas(descricao, valor)')
        .eq('conciliacao_id', id)
        .order('created_at', { ascending: false })
      setRecursosExistentes(rec || [])
      
      // Carregar itens disponíveis
      await carregarItensDisponiveis(glosasSemRecurso)
      
    } catch (error) { 
      console.error('Erro ao carregar dados:', error)
      notify.error('Erro ao carregar dados: ' + error.message)
    } finally { 
      setLoading(false) 
    }
  }

  const carregarItensDisponiveis = async (glosasList) => {
    const guiasMap = new Map()
    
    for (const glosa of glosasList) {
      let guia = null
      if (glosa.guia_tiss_id) {
        const { data } = await supabase
          .from('guias_tiss')
          .select('*')
          .eq('id', glosa.guia_tiss_id)
          .single()
        guia = data
      }
      
      const numeroGuia = guia?.numero_guia_prestador || glosa.metadata?.numero_guia || 'SEM GUIA'
      
      // Processar itens da guia
      let itensArray = []
      if (guia?.itens) {
        if (typeof guia.itens === 'string') {
          try { itensArray = JSON.parse(guia.itens) } catch (e) { itensArray = [] }
        } else if (Array.isArray(guia.itens)) {
          itensArray = guia.itens
        }
      }
      
      // Encontrar o item específico
      let itemEncontrado = null
      if (glosa.sequencial_item) {
        itemEncontrado = itensArray.find(item => 
          String(item.sequencial_item) === String(glosa.sequencial_item)
        )
      }
      if (!itemEncontrado && glosa.codigo_glosa) {
        itemEncontrado = itensArray.find(item => 
          item.codigo_glosa === glosa.codigo_glosa
        )
      }
      
      const valorGlosa = glosa.valor || itemEncontrado?.valor_glosa || 0
      
      if (guiasMap.has(numeroGuia)) {
        const existing = guiasMap.get(numeroGuia)
        existing.itens.push({
          glosa: glosa,
          item: itemEncontrado,
          sequencialItem: glosa.sequencial_item || itemEncontrado?.sequencial_item || '1',
          descricaoProcedimento: itemEncontrado?.descricao_procedimento || '',
          codigoProcedimento: itemEncontrado?.codigo_procedimento || '',
          valorGlosa: valorGlosa,
          dataRealizacao: itemEncontrado?.data_realizacao || ''
        })
        existing.totalGlosa += valorGlosa
        existing.totalItens = existing.itens.length
      } else {
        guiasMap.set(numeroGuia, {
          glosa: glosa,
          guia: guia,
          numeroGuia: numeroGuia,
          numeroGuiaOperadora: guia?.numero_guia_operadora || '',
          senha: guia?.senha || '',
          totalGlosa: valorGlosa,
          totalItens: 1,
          itens: [{
            glosa: glosa,
            item: itemEncontrado,
            sequencialItem: glosa.sequencial_item || itemEncontrado?.sequencial_item || '1',
            descricaoProcedimento: itemEncontrado?.descricao_procedimento || '',
            codigoProcedimento: itemEncontrado?.codigo_procedimento || '',
            valorGlosa: valorGlosa,
            dataRealizacao: itemEncontrado?.data_realizacao || ''
          }]
        })
      }
    }
    
    setItensDisponiveis(Array.from(guiasMap.values()))
    console.log(`📊 ${guiasMap.size} guias disponíveis com ${Array.from(guiasMap.values()).reduce((sum, g) => sum + g.totalItens, 0)} itens`)
  }

  // =============================================
  // HANDLERS DO BATCH RECURSO MODULE
  // =============================================
  const handleSalvarRecursosLote = async (selecionadas, xmlLote = null) => {
    if (!conciliacao?.tenant_id) {
      notify.error('Não foi possível identificar o tenant da conciliação')
      return
    }

    setSaving(true)
    try {
      const numeroProtocoloLote = `LOTE-${Date.now()}`
      const hoje = new Date().toISOString().split('T')[0]
      let valorTotalLote = 0
      let recursosInseridos = 0
      const glosasIdsParaAtualizar = []

      for (const item of selecionadas) {
        const valorSolicitado = parseFloat(item.valor || 0)
        if (!valorSolicitado || valorSolicitado <= 0) continue

        // Verificar se a glosa já existe
        let glosaId = item.glosa?.id || null

        // Se não tiver glosa, criar uma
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
                codigo_procedimento: item.codigo_procedimento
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
          numero_protocolo: numeroProtocoloLote,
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
            xml_recurso_lote: xmlLote
          }
        }

        const { error } = await supabase.from('recursos').insert(recursoData)
        if (error) throw error

        recursosInseridos += 1
        valorTotalLote += valorSolicitado
      }

      // Atualizar glosas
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
          .update({ valor_recurso: (conciliacao.valor_recurso || 0) + valorTotalLote })
          .eq('id', id)
      }

      notify.success(`${recursosInseridos} recurso(s) registrados! Total: R$ ${valorTotalLote.toFixed(2)}`)
      carregarDados()
      
    } catch (error) {
      console.error('Erro ao salvar recursos em lote:', error)
      notify.error('Erro ao registrar recursos em lote: ' + (error.message || 'Erro desconhecido'))
    } finally {
      setSaving(false)
    }
  }

  // =============================================
  // GERADOR DE XML DE RECURSO (TISS 4.02.00)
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
      
      const valorTotal = recursosParaXML.reduce((sum, r) => sum + (r.valor_solicitado || 0), 0)
      const codigoPrestador = conciliacao?.unidades?.codigo_prestador || conciliacao?.convenios?.codigo_prestador || '0000000'
      const registroANS = conciliacao?.convenios?.registro_ans || '0000000'
      
      // Agrupar por guia
      const guiasRecurso = {}
      for (const recurso of recursosParaXML) {
        const guiaOrigem = recurso.metadata?.numero_guia_origem || recurso.numeroGuia || 'SEM_GUIA'
        if (!guiasRecurso[guiaOrigem]) {
          guiasRecurso[guiaOrigem] = {
            guia: guiaOrigem,
            operadora: recurso.metadata?.numero_guia_operadora || '',
            senha: recurso.metadata?.senha || '',
            itens: []
          }
        }
        guiasRecurso[guiaOrigem].itens.push({
          sequencialItem: recurso.metadata?.sequencial_item || '1',
          dataInicio: recurso.data_abertura || data,
          codigoTabela: recurso.metadata?.codigo_tabela || '00',
          codigoProcedimento: recurso.metadata?.codigo_procedimento || '00000000',
          descricaoProcedimento: recurso.metadata?.descricao_procedimento || 'Procedimento não especificado',
          codGlosaItem: recurso.metadata?.cod_glosa || '',
          valorRecursado: recurso.valor_solicitado || 0,
          justificativaItem: recurso.justificativa || 'Recurso conforme documentação anexa'
        })
      }
      
      let xml = `<?xml version="1.0" encoding="ISO-8859-1"?>\n`
      xml += `<ans:mensagemTISS xmlns:ans="http://www.ans.gov.br/padroes/tiss/schemas" xmlns:ns2="http://www.w3.org/2000/09/xmldsig#">\n`
      
      // CABEÇALHO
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
      
      // CORPO
      xml += `  <ans:prestadorParaOperadora>\n`
      xml += `    <ans:recursoGlosa>\n`
      xml += `      <ans:guiaRecursoGlosa>\n`
      xml += `        <ans:registroANS>${escapeXml(registroANS)}</ans:registroANS>\n`
      xml += `        <ans:numeroGuiaRecGlosaPrestador>REC${sequencial}</ans:numeroGuiaRecGlosaPrestador>\n`
      xml += `        <ans:nomeOperadora>${escapeXml(conciliacao?.convenios?.nome || '')}</ans:nomeOperadora>\n`
      xml += `        <ans:objetoRecurso>2</ans:objetoRecurso>\n`
      xml += `        <ans:dadosContratado>\n`
      xml += `          <ans:codigoPrestadorNaOperadora>${escapeXml(codigoPrestador)}</ans:codigoPrestadorNaOperadora>\n`
      xml += `        </ans:dadosContratado>\n`
      xml += `        <ans:numeroLote>${sequencial}</ans:numeroLote>\n`
      xml += `        <ans:numeroProtocolo>${sequencial}</ans:numeroProtocolo>\n`
      xml += `        <ans:opcaoRecurso>\n`
      
      let valorTotalGeral = 0
      for (const guiaKey of Object.keys(guiasRecurso)) {
        const guia = guiasRecurso[guiaKey]
        let valorTotalGuia = 0
        
        xml += `          <ans:recursoGuia>\n`
        xml += `            <ans:numeroGuiaOrigem>${escapeXml(guia.guia)}</ans:numeroGuiaOrigem>\n`
        if (guia.operadora) xml += `            <ans:numeroGuiaOperadora>${escapeXml(guia.operadora)}</ans:numeroGuiaOperadora>\n`
        if (guia.senha) xml += `            <ans:senha>${escapeXml(guia.senha)}</ans:senha>\n`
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
      
      // EPÍLOGO
      const hash = await calcularMD5(xml.replace(/<\?xml.*?\?>\n?/, ''))
      xml += `  <ans:epilogo>\n`
      xml += `    <ans:hash>${hash}</ans:hash>\n`
      xml += `  </ans:epilogo>\n`
      xml += `</ans:mensagemTISS>`
      
      // Download
      const blob = new Blob([xml], { type: 'application/xml' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `RECURSO_GLOSA_${conciliacao?.convenios?.nome || 'OPERADORA'}_${conciliacao?.numero_lote || 'SEMPROTOCOLO'}_${data}.xml`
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

  const calcularMD5 = async (texto) => {
    const encoder = new TextEncoder()
    const data = encoder.encode(texto)
    const hashBuffer = await crypto.subtle.digest('SHA-256', data)
    const hashArray = Array.from(new Uint8Array(hashBuffer))
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('').substring(0, 32)
  }

  // =============================================
  // RENDER
  // =============================================
  
  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-purple-600"></div>
      </div>
    )
  }

  const totalGlosas = glosas.reduce((sum, g) => sum + (g.valor || 0), 0)
  const totalRecursos = recursosExistentes.reduce((sum, r) => sum + (r.valor_solicitado || 0), 0)
  const totalItens = itensDisponiveis.reduce((sum, g) => sum + g.totalItens, 0)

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
            {itensDisponiveis.length} guias | {totalItens} itens
          </span>
          {recursosExistentes.filter(r => r.status === 'aberto').length > 0 && (
            <button
              onClick={gerarXMLRecurso}
              className="px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 text-xs flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              XML
            </button>
          )}
        </div>
      </div>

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
            <p className="text-xs text-gray-400">{itensDisponiveis.length} guias pendentes</p>
          </div>
          <div className="bg-white rounded-lg p-3 border-l-4 border-l-green-500 shadow-sm">
            <p className="text-xs text-gray-500">Progresso</p>
            <p className="font-bold text-green-600 text-lg">
              {totalGlosas > 0 ? Math.round((totalRecursos / totalGlosas) * 100) : 0}%
            </p>
            <p className="text-xs text-gray-400">
              {recursosExistentes.length} recurso(s) registrados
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

        {/* BATCH RECURSO MODULE - Mostra TODAS as glosas disponíveis */}
        <BatchRecursoModule
          glosas={glosas}
          conciliacao={conciliacao}
          onSubmit={handleSalvarRecursosLote}
          submitting={saving}
          recursosSalvos={recursosExistentes}
          onRefresh={carregarDados}
        />

        {/* Lista de Recursos Registrados */}
        <div className="bg-white rounded-lg border mt-4">
          <div className="px-4 py-2.5 border-b bg-gray-50 flex justify-between items-center">
            <h3 className="font-medium text-sm flex items-center gap-2">
              <FileCheck className="w-4 h-4 text-green-600" />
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
              recursosExistentes.map((recurso) => (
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
                                .update({ valor_recurso: (conciliacao.valor_recurso || 0) - (recurso.valor_solicitado || 0) })
                                .eq('id', id)
                              
                              notify.success('Recurso excluído!')
                              carregarDados()
                            } catch (error) {
                              notify.error('Erro ao excluir: ' + error.message)
                            }
                          }} 
                          className="mt-1 text-xs text-red-600 hover:text-red-700 flex items-center gap-1 ml-auto"
                        >
                          <Trash2 className="w-3.5 h-3.5" />Excluir
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
