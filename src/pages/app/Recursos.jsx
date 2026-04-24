import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import { 
  Save, FileText, DollarSign, Calendar, Upload, FileUp, 
  ArrowLeft, Check, Loader, AlertCircle, X, Eye, ChevronDown,
  ChevronRight, Building2, CreditCard, Hash, FileCode, User,
  Clock, Package, Receipt, Plus, RefreshCw, Trash2, Link as LinkIcon,
  ChevronUp, Download, FileCheck, TrendingUp, TrendingDown
} from 'lucide-react'
import BatchRecursoModule from '../../components/recursos/BatchRecursoModule'

// =============================================
// UTILITÁRIOS PARA XML COM NAMESPACES
// =============================================

const getElementByTagNameIgnoreNS = (element, tagName) => {
  if (!element) return null
  let result = element.querySelector(`${tagName}`)
  if (result) return result
  const elements = element.querySelectorAll('*')
  for (const el of elements) {
    if (el.tagName.endsWith(`:${tagName}`) || el.tagName === tagName) {
      return el
    }
  }
  return null
}

const getElementsByTagNameIgnoreNS = (element, tagName) => {
  if (!element) return []
  let results = Array.from(element.querySelectorAll(`${tagName}`))
  if (results.length === 0) {
    const allElements = element.querySelectorAll('*')
    results = Array.from(allElements).filter(el => 
      el.tagName.endsWith(`:${tagName}`) || el.tagName === tagName
    )
  }
  return results
}

const extractTextIgnoreNS = (element, tagName) => {
  if (!element) return ''
  const targetElement = getElementByTagNameIgnoreNS(element, tagName)
  return targetElement?.textContent?.trim() || ''
}

// =============================================
// COMPONENTE: Modal de Confirmação
// =============================================
const ModalConfirmacao = ({ isOpen, onClose, onConfirm, preview, validacao, processing }) => {
  if (!isOpen || !preview) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-hidden">
        {/* Header com gradiente */}
        <div className="bg-gradient-to-r from-purple-600 to-pink-600 px-6 py-4 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <FileCheck className="w-5 h-5" />
              Confirmar Importação de Recursos
            </h3>
            <p className="text-sm text-purple-100 mt-1">
              Protocolo: {preview.numeroProtocolo || 'N/A'}
            </p>
          </div>
          <button 
            onClick={onClose} 
            className="p-2 hover:bg-white/20 rounded-lg transition-colors text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Conteúdo rolável */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-140px)]">
          {/* Cards de resumo */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="bg-green-50 border border-green-200 rounded-xl p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-green-100 rounded-lg">
                  <Check className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <p className="text-xs text-green-600 font-medium">GUIAS ENCONTRADAS</p>
                  <p className="text-2xl font-bold text-green-700">{validacao.guiasEncontradas.length}</p>
                  <p className="text-xs text-green-500">Serão marcadas como utilizadas</p>
                </div>
              </div>
            </div>
            <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-yellow-100 rounded-lg">
                  <AlertCircle className="w-5 h-5 text-yellow-600" />
                </div>
                <div>
                  <p className="text-xs text-yellow-600 font-medium">GUIAS NÃO ENCONTRADAS</p>
                  <p className="text-2xl font-bold text-yellow-700">{validacao.guiasNaoEncontradas.length}</p>
                  <p className="text-xs text-yellow-500">Não serão vinculadas</p>
                </div>
              </div>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-100 rounded-lg">
                  <LinkIcon className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-xs text-blue-600 font-medium">GLOSAS ASSOCIADAS</p>
                  <p className="text-2xl font-bold text-blue-700">{validacao.glosasAssociadas.length}</p>
                  <p className="text-xs text-blue-500">Serão marcadas com recurso</p>
                </div>
              </div>
            </div>
          </div>

          {/* Alerta de guias não encontradas */}
          {validacao.guiasNaoEncontradas.length > 0 && (
            <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-xl">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-yellow-800">Atenção: {validacao.guiasNaoEncontradas.length} guia(s) não foram encontradas no sistema</p>
                  <p className="text-sm text-yellow-700 mt-1">Os recursos serão importados, mas as guias não serão vinculadas automaticamente. Recomenda-se cadastrar as guias manualmente.</p>
                </div>
              </div>
            </div>
          )}

          {/* Dados da Transação */}
          <div className="bg-gray-50 rounded-xl p-4 mb-6">
            <h4 className="font-semibold text-sm mb-3 flex items-center gap-2 text-gray-700">
              <FileCode className="w-4 h-4 text-purple-600" />
              Dados da Transação
            </h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
              <div><span className="text-gray-500">Cód. Prestador:</span> <span className="font-medium">{preview.codigoPrestador || '-'}</span></div>
              <div><span className="text-gray-500">Registro ANS:</span> <span className="font-medium">{preview.registroANS || '-'}</span></div>
              <div><span className="text-gray-500">Sequencial:</span> <span className="font-medium">{preview.sequencialTransacao || '-'}</span></div>
              <div><span className="text-gray-500">Data Registro:</span> <span className="font-medium">{preview.dataRegistro || '-'}</span></div>
            </div>
          </div>

          {/* Guia de Recurso */}
          <div className="bg-blue-50 rounded-xl p-4 mb-6">
            <h4 className="font-semibold text-sm mb-3 flex items-center gap-2 text-blue-700">
              <Receipt className="w-4 h-4" />
              Guia de Recurso
            </h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
              <div><span className="text-gray-500">Operadora:</span> <span className="font-medium">{preview.nomeOperadora || '-'}</span></div>
              <div><span className="text-gray-500">Nº Guia Prestador:</span> <span className="font-medium">{preview.numeroGuiaRecGlosaPrestador || '-'}</span></div>
              <div><span className="text-gray-500">Nº Lote:</span> <span className="font-medium">{preview.numeroLote || '-'}</span></div>
              <div><span className="text-gray-500">Data Recurso:</span> <span className="font-medium">{preview.dataRecurso || '-'}</span></div>
              <div className="col-span-2 md:col-span-4">
                <span className="text-gray-500">Valor Total Recursado:</span> 
                <span className="font-bold text-purple-600 ml-2">R$ {preview.valorTotalRecursado?.toFixed(2) || '0,00'}</span>
              </div>
            </div>
          </div>

          {/* Itens do Recurso */}
          <h4 className="font-semibold text-sm mb-3 flex items-center gap-2 text-gray-700">
            <FileText className="w-4 h-4 text-purple-600" />
            Itens do Recurso ({preview.totalRecursos})
          </h4>
          <div className="space-y-4 max-h-96 overflow-y-auto pr-2">
            {preview.recursos.map((recurso, idx) => {
              const validacaoItem = validacao.guiasEncontradas.find(v => v.recurso === recurso) || 
                                    validacao.guiasNaoEncontradas.find(v => v.recurso === recurso)
              const guiaEncontrada = !!validacaoItem?.guiaEncontrada
              const glosaAssociada = !!validacaoItem?.glosaAssociada
              
              return (
                <div key={idx} className={`border rounded-xl p-4 ${guiaEncontrada ? 'bg-green-50/30 border-green-200' : 'bg-yellow-50/30 border-yellow-200'}`}>
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    {guiaEncontrada ? (
                      <span className="px-2 py-1 bg-green-100 text-green-700 rounded-lg text-xs flex items-center gap-1">
                        <Check className="w-3 h-3" /> Guia encontrada
                      </span>
                    ) : (
                      <span className="px-2 py-1 bg-yellow-100 text-yellow-700 rounded-lg text-xs flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> Guia não encontrada
                      </span>
                    )}
                    {glosaAssociada && (
                      <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded-lg text-xs flex items-center gap-1">
                        <Check className="w-3 h-3" /> Glosa existente
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3 text-xs bg-white p-3 rounded-lg">
                    <div><span className="text-gray-500">Guia Origem:</span> <span className="font-medium">{recurso.numeroGuiaOrigem || '-'}</span></div>
                    <div><span className="text-gray-500">Guia Operadora:</span> <span className="font-medium">{recurso.numeroGuiaOperadora || '-'}</span></div>
                    <div><span className="text-gray-500">Senha:</span> <span className="font-medium">{recurso.senha || '-'}</span></div>
                    <div><span className="text-gray-500">Sequencial:</span> <span className="font-medium">{recurso.sequencialItem || '-'}</span></div>
                    <div><span className="text-gray-500">Data Início:</span> <span className="font-medium">{recurso.dataInicio || '-'}</span></div>
                    <div><span className="text-gray-500">Cód. Glosa:</span> <span className="font-medium text-red-600">{recurso.codGlosaItem || '-'}</span></div>
                  </div>
                  <div className="bg-white rounded-lg p-3 mb-3">
                    <p className="text-sm font-medium mb-1">{recurso.descricaoProcedimento || 'Procedimento não especificado'}</p>
                    <div className="flex gap-3 text-xs">
                      <div><span className="text-gray-500">Código Tabela:</span> {recurso.codigoTabela || '-'}</div>
                      <div><span className="text-gray-500">Código Procedimento:</span> {recurso.codigoProcedimento || '-'}</div>
                    </div>
                  </div>
                  {recurso.justificativaItem && (
                    <div className="bg-gray-50 rounded-lg p-3 mb-2">
                      <p className="text-xs text-gray-500 mb-1">Justificativa original:</p>
                      <p className="text-sm">{recurso.justificativaItem}</p>
                    </div>
                  )}
                  <div className="text-right">
                    <p className="font-bold text-purple-600">Valor Recursado: R$ {recurso.valorRecursado?.toFixed(2) || '0,00'}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Footer com botões */}
        <div className="p-4 border-t bg-gray-50 flex justify-end gap-3">
          <button 
            onClick={onClose} 
            className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-white transition-colors text-sm font-medium"
          >
            Cancelar
          </button>
          <button 
            onClick={onConfirm} 
            disabled={processing} 
            className="px-6 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg hover:from-purple-700 hover:to-pink-700 disabled:opacity-50 transition-all flex items-center gap-2 text-sm font-medium shadow-md"
          >
            {processing ? <Loader className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            {processing ? 'Importando...' : 'Confirmar Importação'}
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: UploadXMLRecurso
// =============================================
const UploadXMLRecurso = ({ conciliacaoId, tenantId, conciliacao, glosas, onProcessado }) => {
  const [uploading, setUploading] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [preview, setPreview] = useState(null)
  const [showPreview, setShowPreview] = useState(false)
  const [guiasExistentes, setGuiasExistentes] = useState([])
  const [validacao, setValidacao] = useState({ guiasEncontradas: [], guiasNaoEncontradas: [], glosasAssociadas: [] })
  const fileInputRef = useRef(null)

  useEffect(() => { carregarGuiasExistentes() }, [conciliacaoId])

  const carregarGuiasExistentes = async () => {
    try {
      const { data } = await supabase
        .from('guias_tiss')
        .select('*')
        .eq('conciliacao_id', conciliacaoId)
        .eq('status_utilizacao', 'disponivel')
      setGuiasExistentes(data || [])
    } catch (error) { console.error('Erro ao carregar guias:', error) }
  }

  const validarGuia = (recurso) => {
    const guiaEncontrada = guiasExistentes.find(g => 
      g.numero_guia_prestador === recurso.numeroGuiaOrigem ||
      g.numero_guia_operadora === recurso.numeroGuiaOperadora ||
      g.senha === recurso.senha
    )
    const glosaAssociada = glosas.find(g => g.codigo_glosa === recurso.codGlosaItem)
    return { guiaEncontrada, glosaAssociada, recurso }
  }

  const parseXMLRecurso = (xmlText) => {
    const parser = new DOMParser()
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml')
    const parserError = xmlDoc.querySelector('parsererror')
    if (parserError) throw new Error('XML inválido ou mal formatado')

    const tipoTransacao = extractTextIgnoreNS(xmlDoc, 'tipoTransacao')
    if (tipoTransacao !== 'RECURSO_GLOSA') {
      throw new Error(`XML não é do tipo RECURSO_GLOSA. Tipo encontrado: ${tipoTransacao}`)
    }

    const cabecalho = getElementByTagNameIgnoreNS(xmlDoc, 'cabecalho') || xmlDoc
    
    const identificacaoTransacao = getElementByTagNameIgnoreNS(cabecalho, 'identificacaoTransacao') || cabecalho
    const sequencialTransacao = extractTextIgnoreNS(identificacaoTransacao, 'sequencialTransacao')
    const dataRegistro = extractTextIgnoreNS(identificacaoTransacao, 'dataRegistroTransacao')
    const horaRegistro = extractTextIgnoreNS(identificacaoTransacao, 'horaRegistroTransacao')
    
    const origem = getElementByTagNameIgnoreNS(cabecalho, 'origem') || cabecalho
    const identificacaoPrestador = getElementByTagNameIgnoreNS(origem, 'identificacaoPrestador') || origem
    const codigoPrestador = extractTextIgnoreNS(identificacaoPrestador, 'codigoPrestadorNaOperadora')
    
    const destino = getElementByTagNameIgnoreNS(cabecalho, 'destino') || cabecalho
    const registroANS = extractTextIgnoreNS(destino, 'registroANS')

    const prestadorParaOperadora = getElementByTagNameIgnoreNS(xmlDoc, 'prestadorParaOperadora') || xmlDoc
    const recursoGlosa = getElementByTagNameIgnoreNS(prestadorParaOperadora, 'recursoGlosa') || prestadorParaOperadora
    const guiaRecursoGlosa = getElementByTagNameIgnoreNS(recursoGlosa, 'guiaRecursoGlosa') || recursoGlosa

    const numeroGuiaRecGlosaPrestador = extractTextIgnoreNS(guiaRecursoGlosa, 'numeroGuiaRecGlosaPrestador')
    const nomeOperadora = extractTextIgnoreNS(guiaRecursoGlosa, 'nomeOperadora')
    const objetoRecurso = extractTextIgnoreNS(guiaRecursoGlosa, 'objetoRecurso')
    const numeroLote = extractTextIgnoreNS(guiaRecursoGlosa, 'numeroLote')
    const numeroProtocolo = extractTextIgnoreNS(guiaRecursoGlosa, 'numeroProtocolo')
    
    let valorTotalRecursadoStr = extractTextIgnoreNS(guiaRecursoGlosa, 'valorTotalRecursado')
    valorTotalRecursadoStr = valorTotalRecursadoStr.replace(',', '.')
    const valorTotalRecursado = parseFloat(valorTotalRecursadoStr) || 0
    
    const dataRecurso = extractTextIgnoreNS(guiaRecursoGlosa, 'dataRecurso')
    
    const dadosContratado = getElementByTagNameIgnoreNS(guiaRecursoGlosa, 'dadosContratado') || guiaRecursoGlosa
    const codigoPrestadorNaOperadora = extractTextIgnoreNS(dadosContratado, 'codigoPrestadorNaOperadora')

    const opcaoRecurso = getElementByTagNameIgnoreNS(guiaRecursoGlosa, 'opcaoRecurso') || guiaRecursoGlosa
    
    const recursos = []
    const recursoGuias = getElementsByTagNameIgnoreNS(opcaoRecurso, 'recursoGuia')
    
    for (const recursoGuia of recursoGuias) {
      const numeroGuiaOrigem = extractTextIgnoreNS(recursoGuia, 'numeroGuiaOrigem')
      const numeroGuiaOperadora = extractTextIgnoreNS(recursoGuia, 'numeroGuiaOperadora')
      const senha = extractTextIgnoreNS(recursoGuia, 'senha')
      
      const opcaoRecursoGuia = getElementByTagNameIgnoreNS(recursoGuia, 'opcaoRecursoGuia') || recursoGuia
      const itensGuia = getElementsByTagNameIgnoreNS(opcaoRecursoGuia, 'itensGuia')
      
      for (const item of itensGuia) {
        const sequencialItem = extractTextIgnoreNS(item, 'sequencialItem')
        const dataInicio = extractTextIgnoreNS(item, 'dataInicio')
        const codGlosaItem = extractTextIgnoreNS(item, 'codGlosaItem')
        
        let valorRecursadoStr = extractTextIgnoreNS(item, 'valorRecursado')
        valorRecursadoStr = valorRecursadoStr.replace(',', '.')
        const valorRecursado = parseFloat(valorRecursadoStr) || 0
        
        const justificativaItem = extractTextIgnoreNS(item, 'justificativaItem')
        
        const procRecurso = getElementByTagNameIgnoreNS(item, 'procRecurso')
        const codigoTabela = extractTextIgnoreNS(procRecurso, 'codigoTabela')
        const codigoProcedimento = extractTextIgnoreNS(procRecurso, 'codigoProcedimento')
        const descricaoProcedimento = extractTextIgnoreNS(procRecurso, 'descricaoProcedimento')
        
        recursos.push({
          sequencialItem, dataInicio, codGlosaItem, valorRecursado, justificativaItem,
          codigoTabela, codigoProcedimento, descricaoProcedimento,
          numeroGuiaOrigem, numeroGuiaOperadora, senha
        })
      }
    }

    return {
      codigoPrestador, registroANS, dataRegistro, horaRegistro, sequencialTransacao,
      numeroGuiaRecGlosaPrestador, nomeOperadora, numeroLote, numeroProtocolo,
      valorTotalRecursado, dataRecurso, objetoRecurso, codigoPrestadorNaOperadora,
      recursos, totalRecursos: recursos.length, xmlOriginal: xmlText
    }
  }

  const handleFileSelect = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.xml')) { notify.error('Selecione um arquivo XML válido'); return }

    setUploading(true)
    try {
      const text = await file.text()
      const dados = parseXMLRecurso(text)
      
      const guiasEncontradas = []; const guiasNaoEncontradas = []; const glosasAssociadas = []
      dados.recursos.forEach(recurso => {
        const validacao = validarGuia(recurso)
        if (validacao.guiaEncontrada) guiasEncontradas.push(validacao)
        else guiasNaoEncontradas.push(validacao)
        if (validacao.glosaAssociada) glosasAssociadas.push(validacao)
      })
      
      setValidacao({ guiasEncontradas, guiasNaoEncontradas, glosasAssociadas })
      setPreview(dados)
      setShowPreview(true)
    } catch (error) {
      console.error('❌ Erro ao processar XML:', error)
      notify.error(`Erro ao processar XML: ${error.message}`)
    } finally { setUploading(false) }
  }

  const handleConfirmarImportacao = async () => {
    if (!preview || preview.recursos.length === 0) { notify.error('Nenhum recurso para importar'); return }

    setProcessing(true)
    try {
      let recursosInseridos = 0, valorTotal = 0
      const guiasIdsParaBaixa = []
      const codigosGlosaDoXML = new Set()
      
      // Coletar todos os códigos de glosa únicos
      for (const recurso of preview.recursos) {
        if (recurso.codGlosaItem) codigosGlosaDoXML.add(recurso.codGlosaItem)
      }
      
      // Atualizar TODAS as glosas com os códigos encontrados
      if (codigosGlosaDoXML.size > 0) {
        const { data: glosasParaAtualizar } = await supabase
          .from('glosas')
          .select('id, codigo_glosa')
          .eq('conciliacao_id', conciliacaoId)
          .in('codigo_glosa', Array.from(codigosGlosaDoXML))
        
        if (glosasParaAtualizar && glosasParaAtualizar.length > 0) {
          const idsParaAtualizar = glosasParaAtualizar.map(g => g.id)
          await supabase
            .from('glosas')
            .update({ possui_recurso: true, status: 'em_recurso', updated_at: new Date().toISOString() })
            .in('id', idsParaAtualizar)
        }
      }
      
      // Inserir recursos
      for (const recurso of preview.recursos) {
        const validacao = validarGuia(recurso)
        let glosaId = null
        
        const glosaExistente = glosas.find(g => g.codigo_glosa === recurso.codGlosaItem)
        if (glosaExistente) glosaId = glosaExistente.id
        
        if (!glosaId) {
          const novaGlosaData = {
            tenant_id: tenantId, conciliacao_id: conciliacaoId, unidade_id: conciliacao?.unidade_id || null,
            convenio_id: conciliacao?.convenio_id || null, codigo_glosa: recurso.codGlosaItem || 'N/A',
            descricao: recurso.descricaoProcedimento || 'Glosa importada via XML',
            motivo: recurso.justificativaItem?.substring(0, 500) || null, valor: recurso.valorRecursado || 0,
            status: 'em_recurso', data_identificacao: preview.dataRecurso || new Date().toISOString().split('T')[0],
            possui_recurso: true
          }
          const { data: novaGlosa } = await supabase.from('glosas').insert(novaGlosaData).select().single()
          if (novaGlosa) glosaId = novaGlosa.id
        }
        
        if (validacao.guiaEncontrada?.id) guiasIdsParaBaixa.push(validacao.guiaEncontrada.id)
        
        const recursoData = {
          tenant_id: tenantId, conciliacao_id: conciliacaoId, glosa_id: glosaId,
          unidade_id: conciliacao?.unidade_id || null, numero_protocolo: preview.numeroProtocolo,
          data_abertura: preview.dataRecurso || new Date().toISOString().split('T')[0],
          valor_solicitado: recurso.valorRecursado, valor_deferido: 0, status: 'aberto',
          justificativa: recurso.justificativaItem,
          metadata: {
            codigo_prestador: preview.codigoPrestador, registro_ans: preview.registroANS,
            data_registro: preview.dataRegistro, hora_registro: preview.horaRegistro,
            sequencial_transacao: preview.sequencialTransacao,
            numero_guia_rec_glosa_prestador: preview.numeroGuiaRecGlosaPrestador,
            nome_operadora: preview.nomeOperadora, numero_lote: preview.numeroLote,
            objeto_recurso: preview.objetoRecurso, codigo_prestador_operadora: preview.codigoPrestadorNaOperadora,
            numero_guia_origem: recurso.numeroGuiaOrigem, numero_guia_operadora: recurso.numeroGuiaOperadora,
            senha: recurso.senha, sequencial_item: recurso.sequencialItem, data_inicio: recurso.dataInicio,
            cod_glosa: recurso.codGlosaItem, codigo_tabela: recurso.codigoTabela,
            codigo_procedimento: recurso.codigoProcedimento, descricao_procedimento: recurso.descricaoProcedimento,
            origem: 'XML_RECURSO_GLOSA', guia_encontrada: !!validacao.guiaEncontrada,
            guia_id: validacao.guiaEncontrada?.id || null
          }
        }

        const { error } = await supabase.from('recursos').insert(recursoData)
        if (!error) {
          recursosInseridos++
          valorTotal += recurso.valorRecursado
        }
      }
      
      // Dar baixa nas guias
      if (guiasIdsParaBaixa.length > 0) {
        const guiasIdsUnicos = [...new Set(guiasIdsParaBaixa)]
        await supabase
          .from('guias_tiss')
          .update({ status_utilizacao: 'utilizada', data_utilizacao: new Date().toISOString(), recurso_utilizado: true })
          .in('id', guiasIdsUnicos)
      }
      
      await supabase
        .from('conciliacoes')
        .update({ valor_recurso: (conciliacao?.valor_recurso || 0) + valorTotal })
        .eq('id', conciliacaoId)
      
      notify.success(`${recursosInseridos} recurso(s) importado(s)! Total: R$ ${valorTotal.toFixed(2)}`)
      setShowPreview(false); setPreview(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      onProcessado()
    } catch (error) {
      console.error('❌ Erro ao importar recursos:', error)
      notify.error(`Erro ao importar recursos: ${error.message}`)
    } finally { setProcessing(false) }
  }

  return (
    <div className="mb-6">
      <div className="bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-200 rounded-xl p-5">
        <div className="flex items-center gap-3 mb-3">
          <div className="p-2 bg-purple-100 rounded-xl">
            <FileUp className="w-5 h-5 text-purple-600" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">Importar XML de Recurso</h3>
            <p className="text-xs text-gray-500">Upload do arquivo RECURSO_GLOSA (Padrão ANS TISS 4.02.00)</p>
          </div>
        </div>
        
        {guiasExistentes.length > 0 && (
          <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg">
            <p className="text-sm text-green-700">📋 {guiasExistentes.length} guia(s) disponível(is) para vinculação</p>
          </div>
        )}
        
        <input ref={fileInputRef} type="file" accept=".xml,text/xml,application/xml" onChange={handleFileSelect} className="hidden" id="xml-recurso-upload" />
        <label 
          htmlFor="xml-recurso-upload" 
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg hover:from-purple-700 hover:to-pink-700 cursor-pointer text-sm font-medium transition-all shadow-md"
        >
          <Upload className="w-4 h-4" />
          {uploading ? 'Processando...' : 'Selecionar XML de Recurso'}
        </label>
        <p className="text-xs text-gray-400 mt-3">As guias encontradas no XML serão automaticamente marcadas como utilizadas.</p>
      </div>

      <ModalConfirmacao 
        isOpen={showPreview}
        onClose={() => setShowPreview(false)}
        onConfirm={handleConfirmarImportacao}
        preview={preview}
        validacao={validacao}
        processing={processing}
      />
    </div>
  )
}

// =============================================
// COMPONENTE: DetalhesGuiaAssociada
// =============================================
const DetalhesGuiaAssociada = ({ glosa, onGuiaUtilizada }) => {
  const [expanded, setExpanded] = useState(false)
  const [guia, setGuia] = useState(null)
  const [loading, setLoading] = useState(false)

  const carregarGuia = async () => {
    if (guia) { setExpanded(!expanded); return }
    setLoading(true)
    try {
      const { data } = await supabase.from('guias_tiss').select('*').eq('conciliacao_id', glosa.conciliacao_id).eq('codigo_glosa', glosa.codigo_glosa).maybeSingle()
      setGuia(data); setExpanded(true)
    } catch (error) { console.error('Erro ao carregar guia:', error) } finally { setLoading(false) }
  }

  return (
    <div className="mt-2">
      <button 
        onClick={carregarGuia} 
        className="text-xs text-purple-600 hover:text-purple-700 flex items-center gap-1 font-medium"
      >
        {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        {loading ? 'Carregando...' : 'Ver dados da guia'}
      </button>
      {expanded && guia && (
        <div className="mt-2 p-3 bg-purple-50/50 rounded-lg border border-purple-100 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <div><span className="text-gray-500">Guia Prestador:</span> {guia.numero_guia_prestador || '-'}</div>
            <div><span className="text-gray-500">Guia Operadora:</span> {guia.numero_guia_operadora || '-'}</div>
            <div><span className="text-gray-500">Senha:</span> {guia.senha || '-'}</div>
            <div><span className="text-gray-500">Carteira:</span> {guia.numero_carteira || '-'}</div>
            <div><span className="text-gray-500">Data Início:</span> {guia.data_inicio_fat ? new Date(guia.data_inicio_fat).toLocaleDateString('pt-BR') : '-'}</div>
            <div>
              <span className="text-gray-500">Situação:</span> 
              {guia.status_utilizacao === 'utilizada' ? (
                <span className="ml-1 px-2 py-0.5 bg-green-100 text-green-700 rounded-full text-xs">✓ Utilizada</span>
              ) : (
                <span className="ml-1 px-2 py-0.5 bg-yellow-100 text-yellow-700 rounded-full text-xs">Disponível</span>
              )}
            </div>
          </div>
          {guia.procedimentos?.length > 0 && (
            <details className="mt-2">
              <summary className="text-purple-600 cursor-pointer text-xs">Procedimentos ({guia.procedimentos.length})</summary>
              <div className="mt-2 space-y-1">
                {guia.procedimentos.map((proc, i) => (
                  <div key={i} className="bg-white p-2 rounded">
                    <p className="font-medium text-xs">{proc.descricaoProcedimento}</p>
                    <p className="text-gray-500 text-xs">Cód: {proc.codigoProcedimento} | Qtd: {proc.qtdExecutada}</p>
                  </div>
                ))}
              </div>
            </details>
          )}
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function Recursos() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [conciliacao, setConciliacao] = useState(null)
  const [glosas, setGlosas] = useState([])
  const [recursosExistentes, setRecursosExistentes] = useState([])
  const [guiasUtilizadas, setGuiasUtilizadas] = useState([])
  const [showManualForm, setShowManualForm] = useState(false)
  const [expandedGuia, setExpandedGuia] = useState(null)
  
  const [formData, setFormData] = useState({
    codigo_prestador: '', registro_ans: '', data_registro: '', hora_registro: '', sequencial_transacao: '',
    numero_guia_rec_glosa_prestador: '', numero_guia_rec_glosa_operadora: '', nome_operadora: '', numero_lote: '',
    numero_protocolo: '', data_recurso: new Date().toISOString().split('T')[0], objeto_recurso: '2',
    codigo_prestador_operadora: '', valor_total_recursado: '', numero_guia_origem: '', numero_guia_operadora: '',
    senha: '', sequencial_item: '', data_inicio: '', cod_glosa: '', codigo_tabela: '', codigo_procedimento: '',
    descricao_procedimento: '', valor_recursado: '', valor_solicitado: '', justificativa: '', glosa_id: '',
    data_abertura: new Date().toISOString().split('T')[0]
  })

  useEffect(() => { carregarDados() }, [id])

  const carregarDados = async () => {
    setLoading(true)
    try {
      const { data: conc } = await supabase.from('conciliacoes').select('*, unidades(nome), convenios(nome)').eq('id', id).single()
      setConciliacao(conc)
      
      const { data: glos } = await supabase
        .from('glosas')
        .select('*')
        .eq('conciliacao_id', id)
        .eq('possui_recurso', false)
        .order('created_at', { ascending: false })
      setGlosas(glos || [])
      
      const { data: rec } = await supabase
        .from('recursos')
        .select('*, glosas(descricao, valor)')
        .eq('conciliacao_id', id)
        .order('created_at', { ascending: false })
      setRecursosExistentes(rec || [])
      
      const { data: guias } = await supabase
        .from('guias_tiss')
        .select('id, numero_guia_prestador, status_utilizacao')
        .eq('conciliacao_id', id)
        .eq('status_utilizacao', 'utilizada')
      setGuiasUtilizadas(guias || [])
    } catch (error) { 
      console.error('Erro ao carregar:', error)
      notify.error('Erro ao carregar dados')
    } finally { setLoading(false) }
  }

  const totalGlosas = glosas.reduce((sum, g) => sum + (g.valor || 0), 0)
  const totalRecursos = recursosExistentes.reduce((sum, r) => sum + (r.valor_solicitado || 0), 0)

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gradient-to-br from-purple-50 to-pink-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Carregando recursos...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-purple-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4 sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/conciliacao" className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </Link>
            <div>
              <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <FileText className="w-5 h-5 text-purple-600" />
                Recursos de Glosa
              </h1>
              <p className="text-sm text-gray-500">Conciliação: {conciliacao?.numero_lote || 'N/A'}</p>
            </div>
          </div>
          <div className="flex gap-3">
            <div className="bg-red-50 rounded-xl px-4 py-2 text-center">
              <p className="text-xs text-red-600 font-medium">Total Glosado</p>
              <p className="text-lg font-bold text-red-600">R$ {totalGlosas.toLocaleString('pt-BR')}</p>
            </div>
            <div className="bg-purple-50 rounded-xl px-4 py-2 text-center">
              <p className="text-xs text-purple-600 font-medium">Total em Recurso</p>
              <p className="text-lg font-bold text-purple-600">R$ {totalRecursos.toLocaleString('pt-BR')}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Coluna Esquerda - Formulários e Lista de Recursos */}
          <div className="lg:col-span-2 space-y-6">
            {/* Upload XML */}
            <UploadXMLRecurso 
              conciliacaoId={id} 
              tenantId={conciliacao?.tenant_id} 
              conciliacao={conciliacao} 
              glosas={glosas} 
              onProcessado={carregarDados} 
            />

            {/* Botão Adicionar Manual */}
            {!showManualForm && (
              <button 
                onClick={() => setShowManualForm(true)} 
                className="w-full py-3 border-2 border-dashed border-purple-300 rounded-xl text-purple-600 hover:bg-purple-50 transition-all text-sm font-medium flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Adicionar Recurso Manualmente
              </button>
            )}

            {/* Formulário Manual */}
            {showManualForm && (
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                <div className="bg-gradient-to-r from-purple-600 to-pink-600 px-5 py-3 flex items-center justify-between">
                  <h3 className="font-semibold text-white">Novo Recurso (Manual)</h3>
                  <button 
                    onClick={() => { setShowManualForm(false) }} 
                    className="p-1 hover:bg-white/20 rounded-lg transition-colors text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="p-5">
                  <form onSubmit={async (e) => {
                    e.preventDefault()
                    setSaving(true)
                    try {
                      const valorRecursado = parseFloat(formData.valor_solicitado || 0)
                      let glosaId = formData.glosa_id
                      
                      if (!glosaId && valorRecursado > 0) {
                        const novaGlosaData = {
                          tenant_id: conciliacao.tenant_id, conciliacao_id: id,
                          unidade_id: conciliacao.unidade_id, convenio_id: conciliacao.convenio_id,
                          codigo_glosa: formData.cod_glosa || 'N/A',
                          descricao: formData.descricao_procedimento || 'Glosa de recurso manual',
                          motivo: formData.justificativa?.substring(0, 500) || null,
                          valor: valorRecursado, status: 'em_recurso',
                          data_identificacao: formData.data_recurso || new Date().toISOString().split('T')[0],
                          possui_recurso: true
                        }
                        const { data: novaGlosa } = await supabase.from('glosas').insert(novaGlosaData).select().single()
                        if (novaGlosa) glosaId = novaGlosa.id
                      }
                      
                      const recursoData = {
                        tenant_id: conciliacao.tenant_id, conciliacao_id: id, glosa_id: glosaId || null,
                        unidade_id: conciliacao.unidade_id, numero_protocolo: formData.numero_protocolo,
                        data_abertura: formData.data_recurso || new Date().toISOString().split('T')[0],
                        valor_solicitado: valorRecursado, valor_deferido: 0, status: 'aberto',
                        justificativa: formData.justificativa,
                        metadata: {
                          codigo_prestador: formData.codigo_prestador, registro_ans: formData.registro_ans,
                          data_registro: formData.data_registro, hora_registro: formData.hora_registro,
                          sequencial_transacao: formData.sequencial_transacao,
                          numero_guia_rec_glosa_prestador: formData.numero_guia_rec_glosa_prestador,
                          nome_operadora: formData.nome_operadora, numero_lote: formData.numero_lote,
                          objeto_recurso: formData.objeto_recurso, numero_guia_origem: formData.numero_guia_origem,
                          numero_guia_operadora: formData.numero_guia_operadora, senha: formData.senha,
                          sequencial_item: formData.sequencial_item, data_inicio: formData.data_inicio,
                          cod_glosa: formData.cod_glosa, codigo_tabela: formData.codigo_tabela,
                          codigo_procedimento: formData.codigo_procedimento,
                          descricao_procedimento: formData.descricao_procedimento,
                          valor_total_recursado: parseFloat(formData.valor_total_recursado) || valorRecursado,
                          origem: 'MANUAL'
                        }
                      }

                      const { error } = await supabase.from('recursos').insert(recursoData)
                      if (error) throw error
                      if (glosaId) await supabase.from('glosas').update({ possui_recurso: true, status: 'em_recurso' }).eq('id', glosaId)
                      await supabase.from('conciliacoes').update({ valor_recurso: (conciliacao.valor_recurso || 0) + valorRecursado }).eq('id', id)

                      notify.success('Recurso registrado com sucesso!')
                      await carregarDados()
                      setShowManualForm(false)
                      setFormData({
                        codigo_prestador: '', registro_ans: '', data_registro: '', hora_registro: '', sequencial_transacao: '',
                        numero_guia_rec_glosa_prestador: '', numero_guia_rec_glosa_operadora: '', nome_operadora: '', numero_lote: '',
                        numero_protocolo: '', data_recurso: new Date().toISOString().split('T')[0], objeto_recurso: '2',
                        codigo_prestador_operadora: '', valor_total_recursado: '', numero_guia_origem: '', numero_guia_operadora: '',
                        senha: '', sequencial_item: '', data_inicio: '', cod_glosa: '', codigo_tabela: '', codigo_procedimento: '',
                        descricao_procedimento: '', valor_recursado: '', valor_solicitado: '', justificativa: '', glosa_id: '',
                        data_abertura: new Date().toISOString().split('T')[0]
                      })
                    } catch (error) {
                      console.error('Erro ao salvar:', error)
                      notify.error('Erro ao registrar recurso')
                    } finally { setSaving(false) }
                  }} className="space-y-4">
                    {/* Campos do formulário simplificados */}
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Número Protocolo *</label>
                        <input type="text" value={formData.numero_protocolo} onChange={(e) => setFormData({...formData, numero_protocolo: e.target.value})} className="w-full px-3 py-2 border rounded-lg text-sm" required />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Data Recurso *</label>
                        <input type="date" value={formData.data_recurso} onChange={(e) => setFormData({...formData, data_recurso: e.target.value})} className="w-full px-3 py-2 border rounded-lg text-sm" required />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Número Guia Origem *</label>
                        <input type="text" value={formData.numero_guia_origem} onChange={(e) => setFormData({...formData, numero_guia_origem: e.target.value})} className="w-full px-3 py-2 border rounded-lg text-sm" required />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Senha *</label>
                        <input type="text" value={formData.senha} onChange={(e) => setFormData({...formData, senha: e.target.value})} className="w-full px-3 py-2 border rounded-lg text-sm" required />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Código Glosa *</label>
                        <input type="text" value={formData.cod_glosa} onChange={(e) => setFormData({...formData, cod_glosa: e.target.value})} className="w-full px-3 py-2 border rounded-lg text-sm" required />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Valor Recursado *</label>
                        <input type="number" step="0.01" value={formData.valor_solicitado} onChange={(e) => setFormData({...formData, valor_solicitado: e.target.value})} className="w-full px-3 py-2 border rounded-lg text-sm" required />
                      </div>
                      <div className="col-span-2">
                        <label className="block text-xs font-medium text-gray-700 mb-1">Justificativa *</label>
                        <textarea rows={3} value={formData.justificativa} onChange={(e) => setFormData({...formData, justificativa: e.target.value})} className="w-full px-3 py-2 border rounded-lg text-sm resize-none" required />
                      </div>
                    </div>
                    <div className="flex justify-end gap-3 pt-3">
                      <button type="button" onClick={() => setShowManualForm(false)} className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">Cancelar</button>
                      <button type="submit" disabled={saving} className="px-5 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg text-sm font-medium hover:from-purple-700 hover:to-pink-700 disabled:opacity-50 flex items-center gap-2">
                        <Save className="w-4 h-4" />
                        {saving ? 'Salvando...' : 'Registrar Recurso'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* Módulo de Lote */}
            <BatchRecursoModule
              glosas={glosas}
              conciliacao={conciliacao}
              onSubmit={async (selecionadas, xmlLote) => {
                // Implementar submit em lote
                notify.success('Recursos em lote registrados')
                await carregarDados()
              }}
              submitting={saving}
            />

            {/* Lista de Recursos Registrados */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="px-5 py-3 border-b bg-gray-50 flex justify-between items-center">
                <h3 className="font-semibold text-gray-900">Recursos Registrados ({recursosExistentes.length})</h3>
                {guiasUtilizadas.length > 0 && (
                  <span className="text-xs text-green-600 bg-green-50 px-2 py-1 rounded-full">
                    {guiasUtilizadas.length} guia(s) utilizadas
                  </span>
                )}
              </div>
              <div className="divide-y max-h-96 overflow-y-auto">
                {recursosExistentes.length === 0 ? (
                  <div className="p-8 text-center">
                    <FileText className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                    <p className="text-gray-500">Nenhum recurso registrado</p>
                    <p className="text-xs text-gray-400 mt-1">Importe um XML ou adicione manualmente</p>
                  </div>
                ) : recursosExistentes.map((recurso) => (
                  <div key={recurso.id} className="p-4 hover:bg-gray-50 transition-colors">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <p className="font-medium text-gray-900">{recurso.glosas?.descricao || 'Recurso de Glosa'}</p>
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          <span className="text-xs text-gray-500">Protocolo: {recurso.numero_protocolo || 'N/A'}</span>
                          <span className={`px-2 py-0.5 rounded-full text-xs ${recurso.status === 'aberto' ? 'bg-yellow-100 text-yellow-700' : recurso.status === 'deferido' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}`}>
                            {recurso.status}
                          </span>
                          {recurso.metadata?.origem === 'XML_RECURSO_GLOSA' && (
                            <span className="text-xs text-purple-600 bg-purple-50 px-2 py-0.5 rounded-full flex items-center gap-1">
                              <FileCode className="w-3 h-3" /> Importado
                            </span>
                          )}
                          {recurso.metadata?.guia_encontrada && (
                            <span className="text-xs text-green-600 bg-green-50 px-2 py-0.5 rounded-full flex items-center gap-1">
                              <LinkIcon className="w-3 h-3" /> Guia vinculada
                            </span>
                          )}
                        </div>
                        {recurso.metadata?.numero_guia_origem && (
                          <div className="mt-2 text-xs text-gray-500 bg-gray-50 p-2 rounded-lg">
                            <div className="grid grid-cols-2 gap-1">
                              <div><span className="font-medium">Guia Origem:</span> {recurso.metadata.numero_guia_origem}</div>
                              <div><span className="font-medium">Senha:</span> {recurso.metadata.senha}</div>
                              <div className="col-span-2"><span className="font-medium">Procedimento:</span> {recurso.metadata.descricao_procedimento}</div>
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-purple-600">R$ {recurso.valor_solicitado?.toLocaleString('pt-BR')}</p>
                        <button 
                          onClick={async () => {
                            if (confirm('Tem certeza que deseja excluir este recurso?')) {
                              const { error } = await supabase.from('recursos').delete().eq('id', recurso.id)
                              if (!error) {
                                notify.success('Recurso excluído')
                                await carregarDados()
                              }
                            }
                          }}
                          className="mt-2 text-xs text-red-500 hover:text-red-700 flex items-center gap-1 ml-auto"
                        >
                          <Trash2 className="w-3 h-3" /> Excluir
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {recursosExistentes.length > 0 && (
                <div className="px-5 py-3 border-t bg-gray-50 flex justify-between font-medium">
                  <span>Total em Recursos</span>
                  <span className="text-purple-600 font-bold">R$ {totalRecursos.toLocaleString('pt-BR')}</span>
                </div>
              )}
            </div>
          </div>

          {/* Coluna Direita - Glosas Disponíveis */}
          <div className="space-y-6">
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden sticky top-24">
              <div className="bg-gradient-to-r from-purple-600 to-pink-600 px-5 py-3">
                <h3 className="font-semibold text-white flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" />
                  Glosas Disponíveis ({glosas.length})
                </h3>
                <p className="text-xs text-purple-100 mt-1">Apenas glosas sem recurso vinculado</p>
              </div>
              <div className="divide-y max-h-[calc(100vh-200px)] overflow-y-auto">
                {glosas.length === 0 ? (
                  <div className="p-8 text-center">
                    <Check className="w-12 h-12 text-green-300 mx-auto mb-3" />
                    <p className="text-gray-500">Todas as glosas já possuem recurso</p>
                    <p className="text-xs text-gray-400 mt-1">Nenhuma glosa disponível para recurso</p>
                  </div>
                ) : glosas.map((glosa) => (
                  <div key={glosa.id} className="p-4 hover:bg-gray-50 transition-colors">
                    <p className="font-medium text-gray-900">{glosa.descricao}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-gray-500">Cód: {glosa.codigo_glosa}</span>
                      {glosa.motivo && (
                        <span className="text-xs text-gray-400 line-clamp-1">{glosa.motivo}</span>
                      )}
                    </div>
                    <p className="text-sm font-bold text-red-600 mt-2">R$ {glosa.valor?.toLocaleString('pt-BR')}</p>
                    
                    <DetalhesGuiaAssociada glosa={glosa} onGuiaUtilizada={carregarDados} />
                    
                    <button 
                      onClick={() => {
                        setShowManualForm(true)
                        setFormData(prev => ({ ...prev, glosa_id: glosa.id, cod_glosa: glosa.codigo_glosa, valor_solicitado: glosa.valor?.toString() || '', descricao_procedimento: glosa.descricao, justificativa: glosa.motivo || '' }))
                      }} 
                      className="mt-3 w-full py-2 bg-purple-100 text-purple-700 rounded-lg hover:bg-purple-200 transition-colors text-xs font-medium flex items-center justify-center gap-1"
                    >
                      <FileText className="w-3 h-3" />
                      Selecionar para recurso
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
