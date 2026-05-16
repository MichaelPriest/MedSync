import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import { 
  Save, FileText, DollarSign, Calendar, Upload, FileUp, 
  ArrowLeft, Check, Loader, AlertCircle, X, Eye, ChevronDown,
  ChevronRight, Building2, CreditCard, Hash, FileCode, User,
  Clock, Package, Receipt, Plus, RefreshCw, Trash2, Link as LinkIcon,
  Smartphone, Shield, Target, TrendingUp, HelpCircle, List, Database
} from 'lucide-react'
import BatchRecursoModule from '../../components/recursos/BatchRecursoModule'

// =============================================
// UTILITÁRIOS PARA XML COM NAMESPACES
// =============================================

const getElementByTagNameIgnoreNS = (element, tagName) => {
  if (!element) return null
  
  // Tenta com namespace ans:
  let result = element.querySelector(`ans\\:${tagName}`)
  if (result) return result
  
  // Tenta sem namespace
  result = element.querySelector(tagName)
  if (result) return result
  
  // Busca por qualquer elemento com o mesmo localName
  const allElements = element.querySelectorAll('*')
  for (const el of allElements) {
    if (el.localName === tagName || el.tagName === tagName || el.tagName.endsWith(`:${tagName}`)) {
      return el
    }
  }
  return null
}

const getElementsByTagNameIgnoreNS = (element, tagName) => {
  if (!element) return []
  
  // Tenta com namespace ans:
  let elements = element.querySelectorAll(`ans\\:${tagName}`)
  if (elements.length > 0) return Array.from(elements)
  
  // Tenta sem namespace
  elements = element.querySelectorAll(tagName)
  if (elements.length > 0) return Array.from(elements)
  
  // Busca por localName
  const allElements = element.querySelectorAll('*')
  return Array.from(allElements).filter(el => 
    el.localName === tagName || el.tagName === tagName || el.tagName.endsWith(`:${tagName}`)
  )
}

const extractText = (element, tagName) => {
  if (!element) return ''
  const target = getElementByTagNameIgnoreNS(element, tagName)
  return target?.textContent?.trim() || ''
}

const extractNumber = (element, tagName) => {
  const text = extractText(element, tagName)
  if (!text) return 0
  const cleaned = text.trim().replace(/\./g, '').replace(',', '.')
  const parsed = parseFloat(cleaned)
  return isNaN(parsed) ? 0 : parsed
}

const extractDate = (element, tagName) => {
  const text = extractText(element, tagName)
  if (!text) return null
  if (text.match(/^\d{4}-\d{2}-\d{2}$/)) return text
  if (text.match(/^\d{2}\/\d{2}\/\d{4}$/)) {
    const [dia, mes, ano] = text.split('/')
    return `${ano}-${mes}-${dia}`
  }
  return text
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
      const { data } = await supabase
        .from('guias_tiss')
        .select('*')
        .eq('codigo_glosa', glosa.codigo_glosa)
        .eq('conciliacao_id', glosa.conciliacao_id)
        .maybeSingle()
      setGuia(data)
      setExpanded(true)
    } catch (error) {
      console.error('Erro ao carregar guia:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mt-2">
      <button onClick={carregarGuia} className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1">
        {expanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
        {loading ? 'Carregando...' : 'Ver dados da guia'}
      </button>
      {expanded && guia && (
        <div className="mt-2 p-3 bg-blue-50/50 rounded-lg border border-blue-100 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <div><span className="text-gray-500">Guia Prestador:</span> {guia.numero_guia_prestador || '-'}</div>
            <div><span className="text-gray-500">Guia Operadora:</span> {guia.numero_guia_operadora || '-'}</div>
            <div><span className="text-gray-500">Senha:</span> {guia.senha || '-'}</div>
            <div><span className="text-gray-500">Carteira:</span> {guia.numero_carteira || '-'}</div>
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: Formulário de Recurso (Simplificado)
// =============================================
const RecursoForm = ({ onSubmit, saving, glosas, conciliacao, onCancel }) => {
  const [formData, setFormData] = useState({
    glosa_id: '',
    numero_protocolo: '',
    data_recurso: new Date().toISOString().split('T')[0],
    valor_recursado: '',
    justificativa: '',
    numero_guia_origem: '',
    senha: '',
    codigo_glosa: '',
    descricao_procedimento: ''
  })

  const [dadosGuia, setDadosGuia] = useState(null)

  const handleGlosaSelect = async (glosaId) => {
    const glosa = glosas.find(g => g.id === glosaId)
    if (!glosa) return

    setFormData(prev => ({
      ...prev,
      glosa_id: glosaId,
      codigo_glosa: glosa.codigo_glosa || '',
      descricao_procedimento: glosa.descricao || '',
      justificativa: glosa.motivo || '',
      valor_recursado: glosa.valor?.toString() || ''
    }))

    try {
      const { data: guia } = await supabase
        .from('guias_tiss')
        .select('numero_guia_prestador, senha, numero_guia_operadora')
        .eq('codigo_glosa', glosa.codigo_glosa)
        .eq('conciliacao_id', conciliacao?.id)
        .maybeSingle()

      if (guia) {
        setDadosGuia(guia)
        setFormData(prev => ({
          ...prev,
          numero_guia_origem: guia.numero_guia_prestador || '',
          senha: guia.senha || ''
        }))
      }
    } catch (error) {
      console.error('Erro ao carregar guia:', error)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!formData.valor_recursado || parseFloat(formData.valor_recursado) <= 0) {
      notify.error('Informe um valor válido para o recurso')
      return
    }
    if (!formData.numero_protocolo) {
      notify.error('Informe o número do protocolo')
      return
    }
    if (!formData.justificativa) {
      notify.error('Informe a justificativa do recurso')
      return
    }
    onSubmit(formData)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Coluna 1: Dados da Glosa */}
        <div className="space-y-3">
          <div className="bg-purple-50 rounded-lg p-3 border border-purple-200">
            <label className="block text-xs font-semibold mb-2 text-purple-700 flex items-center gap-1">
              <Target className="w-3.5 h-3.5" /> Selecionar Glosa
            </label>
            <select
              value={formData.glosa_id}
              onChange={(e) => handleGlosaSelect(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-sm bg-white"
            >
              <option value="">Selecione uma glosa</option>
              {glosas.map((glosa) => (
                <option key={glosa.id} value={glosa.id}>
                  {glosa.codigo_glosa} - {glosa.descricao?.substring(0, 40)} - R$ {glosa.valor?.toLocaleString('pt-BR')}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1 text-gray-700">Código da Glosa</label>
            <div className="relative">
              <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={formData.codigo_glosa}
                onChange={(e) => setFormData({...formData, codigo_glosa: e.target.value})}
                className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm bg-gray-50"
                placeholder="Ex: 1705"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1 text-gray-700">Procedimento</label>
            <div className="relative">
              <Package className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={formData.descricao_procedimento}
                onChange={(e) => setFormData({...formData, descricao_procedimento: e.target.value})}
                className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
                placeholder="Descrição do procedimento"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1 text-gray-700">Valor Recursado *</label>
            <div className="relative">
              <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="number"
                step="0.01"
                min="0"
                value={formData.valor_recursado}
                onChange={(e) => setFormData({...formData, valor_recursado: e.target.value})}
                className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm font-medium"
                placeholder="0,00"
                required
              />
            </div>
          </div>
        </div>

        {/* Coluna 2: Dados do Recurso */}
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold mb-1 text-gray-700">Protocolo *</label>
            <div className="relative">
              <FileCode className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={formData.numero_protocolo}
                onChange={(e) => setFormData({...formData, numero_protocolo: e.target.value})}
                className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
                placeholder="Número do protocolo"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1 text-gray-700">Data do Recurso *</label>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="date"
                value={formData.data_recurso}
                onChange={(e) => setFormData({...formData, data_recurso: e.target.value})}
                className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1 text-gray-700">Nº Guia Origem</label>
              <div className="relative">
                <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={formData.numero_guia_origem}
                  onChange={(e) => setFormData({...formData, numero_guia_origem: e.target.value})}
                  className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
                  placeholder="Guia"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-gray-700">Senha</label>
              <div className="relative">
                <Smartphone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={formData.senha}
                  onChange={(e) => setFormData({...formData, senha: e.target.value})}
                  className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
                  placeholder="Senha"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1 text-gray-700">Justificativa *</label>
            <textarea
              rows={3}
              value={formData.justificativa}
              onChange={(e) => setFormData({...formData, justificativa: e.target.value})}
              className="w-full px-3 py-2 border rounded-lg text-sm resize-none"
              placeholder="Informe os motivos do recurso..."
              required
            />
          </div>
        </div>
      </div>

      {dadosGuia && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-xs">
          <p className="font-medium text-green-800 flex items-center gap-1"><Check className="w-3.5 h-3.5" /> Guia encontrada:</p>
          <p className="text-gray-600 mt-1">Nº: {dadosGuia.numero_guia_prestador} | Senha: {dadosGuia.senha}</p>
        </div>
      )}

      <div className="flex justify-end gap-2 pt-2 border-t">
        <button type="button" onClick={onCancel} className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">Cancelar</button>
        <button type="submit" disabled={saving} className="px-5 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 text-sm flex items-center gap-2">
          <Save className="w-4 h-4" />
          {saving ? 'Salvando...' : 'Registrar Recurso'}
        </button>
      </div>
    </form>
  )
}

// =============================================
// COMPONENTE: UploadXMLRecurso (Parser Completo)
// =============================================
const UploadXMLRecurso = ({ conciliacaoId, tenantId, conciliacao, glosas, onProcessado }) => {
  const [uploading, setUploading] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [preview, setPreview] = useState(null)
  const [showPreview, setShowPreview] = useState(false)
  const fileInputRef = useRef(null)

  const parseXMLRecurso = (xmlText) => {
    const parser = new DOMParser()
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml')
    
    const parserError = xmlDoc.querySelector('parsererror')
    if (parserError) throw new Error('XML inválido ou mal formatado')

    // Cabeçalho
    const cabecalho = getElementByTagNameIgnoreNS(xmlDoc, 'cabecalho') || xmlDoc
    const identificacaoTransacao = getElementByTagNameIgnoreNS(cabecalho, 'identificacaoTransacao') || cabecalho
    
    const tipoTransacao = extractText(identificacaoTransacao, 'tipoTransacao')
    if (tipoTransacao !== 'RECURSO_GLOSA') {
      throw new Error(`XML não é do tipo RECURSO_GLOSA. Tipo: ${tipoTransacao || 'NÃO IDENTIFICADO'}`)
    }
    
    const sequencialTransacao = extractText(identificacaoTransacao, 'sequencialTransacao')
    const dataRegistroTransacao = extractDate(identificacaoTransacao, 'dataRegistroTransacao')
    const horaRegistroTransacao = extractText(identificacaoTransacao, 'horaRegistroTransacao')
    
    const origem = getElementByTagNameIgnoreNS(cabecalho, 'origem') || cabecalho
    const identificacaoPrestador = getElementByTagNameIgnoreNS(origem, 'identificacaoPrestador') || origem
    const codigoPrestadorNaOperadora = extractText(identificacaoPrestador, 'codigoPrestadorNaOperadora')
    
    const destino = getElementByTagNameIgnoreNS(cabecalho, 'destino') || cabecalho
    const registroANS = extractText(destino, 'registroANS')
    
    // Dados do Recurso
    const prestadorParaOperadora = getElementByTagNameIgnoreNS(xmlDoc, 'prestadorParaOperadora') || xmlDoc
    let recursoGlosa = getElementByTagNameIgnoreNS(prestadorParaOperadora, 'recursoGlosa')
    if (!recursoGlosa) recursoGlosa = getElementByTagNameIgnoreNS(xmlDoc, 'recursoGlosa')
    
    const guiaRecursoGlosa = getElementByTagNameIgnoreNS(recursoGlosa, 'guiaRecursoGlosa') || recursoGlosa
    const numeroGuiaRecGlosaPrestador = extractText(guiaRecursoGlosa, 'numeroGuiaRecGlosaPrestador')
    const nomeOperadoraGuia = extractText(guiaRecursoGlosa, 'nomeOperadora')
    const objetoRecurso = extractText(guiaRecursoGlosa, 'objetoRecurso')
    const numeroProtocolo = extractText(guiaRecursoGlosa, 'numeroProtocolo')
    const dataRecurso = extractDate(guiaRecursoGlosa, 'dataRecurso')
    const valorTotalRecursado = extractNumber(guiaRecursoGlosa, 'valorTotalRecursado')
    const numeroLote = extractText(guiaRecursoGlosa, 'numeroLote')
    
    const dadosContratado = getElementByTagNameIgnoreNS(guiaRecursoGlosa, 'dadosContratado') || guiaRecursoGlosa
    const codigoPrestador = extractText(dadosContratado, 'codigoPrestadorNaOperadora')
    
    // Processar recursos (itens)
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
        const dataInicio = extractDate(item, 'dataInicio')
        
        const procRecurso = getElementByTagNameIgnoreNS(item, 'procRecurso') || item
        const codigoTabela = extractText(procRecurso, 'codigoTabela')
        const codigoProcedimento = extractText(procRecurso, 'codigoProcedimento')
        const descricaoProcedimento = extractText(procRecurso, 'descricaoProcedimento')
        
        const grauParticipacao = extractText(item, 'grauParticipacao')
        const codGlosaItem = extractText(item, 'codGlosaItem')
        const valorRecursado = extractNumber(item, 'valorRecursado')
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
          grauParticipacao,
          codGlosaItem,
          valorRecursado,
          justificativaItem
        })
      }
    }
    
    const epilogo = getElementByTagNameIgnoreNS(xmlDoc, 'epilogo') || xmlDoc
    const hash = extractText(epilogo, 'hash')
    
    return {
      tipoTransacao,
      sequencialTransacao,
      dataRegistroTransacao,
      horaRegistroTransacao,
      codigoPrestadorNaOperadora,
      registroANS,
      numeroGuiaRecGlosaPrestador,
      nomeOperadoraGuia,
      objetoRecurso,
      numeroProtocolo,
      dataRecurso,
      valorTotalRecursado,
      numeroLote,
      codigoPrestador,
      recursos,
      totalRecursos: recursos.length,
      hash,
      xmlOriginal: xmlText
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

  const handleConfirmarImportacao = async () => {
    if (!preview || preview.recursos.length === 0) {
      notify.error('Nenhum recurso para importar')
      return
    }

    setProcessing(true)
    try {
      let recursosInseridos = 0
      let valorTotal = 0
      const glosasAtualizadas = []

      for (const recurso of preview.recursos) {
        // Buscar glosa correspondente pelo código
        const glosaAssociada = glosas.find(g => g.codigo_glosa === recurso.codGlosaItem)
        
        let glosaId = null
        if (glosaAssociada) {
          glosaId = glosaAssociada.id
          glosasAtualizadas.push(glosaId)
        }

        const recursoData = {
          tenant_id: tenantId,
          conciliacao_id: conciliacaoId,
          glosa_id: glosaId,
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
            data_registro_transacao: preview.dataRegistroTransacao,
            codigo_prestador: preview.codigoPrestadorNaOperadora,
            registro_ans: preview.registroANS,
            numero_guia_rec_glosa_prestador: preview.numeroGuiaRecGlosaPrestador,
            numero_guia_origem: recurso.numeroGuiaOrigem,
            numero_guia_operadora: recurso.numeroGuiaOperadora,
            senha: recurso.senha,
            sequencial_item: recurso.sequencialItem,
            data_inicio: recurso.dataInicio,
            cod_glosa: recurso.codGlosaItem,
            codigo_tabela: recurso.codigoTabela,
            codigo_procedimento: recurso.codigoProcedimento,
            descricao_procedimento: recurso.descricaoProcedimento,
            grau_participacao: recurso.grauParticipacao
          }
        }

        const { error } = await supabase.from('recursos').insert(recursoData)
        if (error) throw error

        recursosInseridos++
        valorTotal += recurso.valorRecursado
      }

      // Atualizar glosas
      if (glosasAtualizadas.length > 0) {
        const { error } = await supabase
          .from('glosas')
          .update({ possui_recurso: true, status: 'em_recurso' })
          .in('id', glosasAtualizadas)
        
        if (error) console.error('Erro ao atualizar glosas:', error)
      }

      // Atualizar total na conciliação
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
      <div className="bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-200 rounded-lg p-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-purple-100 rounded-lg"><FileUp className="w-5 h-5 text-purple-600" /></div>
          <div className="flex-1">
            <h3 className="font-medium text-gray-900">Importar XML de Recurso</h3>
            <p className="text-xs text-gray-600">Upload do arquivo RECURSO_GLOSA (Padrão ANS TISS 4.02.00)</p>
          </div>
          <input ref={fileInputRef} type="file" accept=".xml" onChange={handleFileSelect} className="hidden" id="xml-recurso-upload" />
          <label htmlFor="xml-recurso-upload" className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 cursor-pointer text-sm flex items-center gap-2">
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
                <p className="text-xs text-gray-600">Protocolo: {preview.numeroProtocolo} | Guias: {preview.recursos.filter((r, i, a) => a.findIndex(x => x.numeroGuiaOrigem === r.numeroGuiaOrigem) === i).length} | Itens: {preview.totalRecursos}</p>
              </div>
              <button onClick={() => setShowPreview(false)} className="p-1 hover:bg-white/50 rounded"><X className="w-5 h-5" /></button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-green-50 p-3 rounded-lg">
                  <p className="text-xs text-gray-500">Total Recursos</p>
                  <p className="text-xl font-bold text-green-600">{preview.totalRecursos}</p>
                </div>
                <div className="bg-blue-50 p-3 rounded-lg">
                  <p className="text-xs text-gray-500">Valor Total</p>
                  <p className="text-xl font-bold text-blue-600">R$ {preview.valorTotalRecursado.toFixed(2)}</p>
                </div>
                <div className="bg-purple-50 p-3 rounded-lg">
                  <p className="text-xs text-gray-500">Guias</p>
                  <p className="text-xl font-bold text-purple-600">{preview.recursos.filter((r, i, a) => a.findIndex(x => x.numeroGuiaOrigem === r.numeroGuiaOrigem) === i).length}</p>
                </div>
              </div>

              <div className="bg-gray-50 rounded-lg p-3">
                <h4 className="font-medium text-sm mb-2">Dados da Transação</h4>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div><span className="text-gray-500">Sequencial:</span> {preview.sequencialTransacao}</div>
                  <div><span className="text-gray-500">Data/Hora:</span> {preview.dataRegistroTransacao} {preview.horaRegistroTransacao}</div>
                  <div><span className="text-gray-500">Prestador:</span> {preview.codigoPrestadorNaOperadora}</div>
                  <div><span className="text-gray-500">Registro ANS:</span> {preview.registroANS}</div>
                </div>
              </div>

              <div>
                <h4 className="font-medium text-sm mb-2 flex items-center gap-2">
                  <List className="w-4 h-4" /> Itens do Recurso ({preview.totalRecursos})
                </h4>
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
            </div>

            <div className="p-4 border-t bg-gray-50 flex justify-end gap-2 shrink-0">
              <button onClick={() => setShowPreview(false)} className="px-4 py-2 border rounded-lg text-sm">Cancelar</button>
              <button onClick={handleConfirmarImportacao} disabled={processing} className="px-4 py-2 bg-purple-600 text-white rounded-lg text-sm flex items-center gap-2">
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
  const [showForm, setShowForm] = useState(false)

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
        .eq('possui_recurso', false)
      setGlosas(glos || [])

      const { data: rec } = await supabase
        .from('recursos')
        .select('*, glosas(descricao, valor)')
        .eq('conciliacao_id', id)
        .order('created_at', { ascending: false })
      setRecursosExistentes(rec || [])
    } catch (error) {
      console.error('Erro:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmitRecurso = async (formData) => {
    setSaving(true)
    try {
      const valor = parseFloat(formData.valor_recursado)

      let glosaId = formData.glosa_id
      if (!glosaId && valor > 0) {
        const { data: novaGlosa } = await supabase
          .from('glosas')
          .insert({
            tenant_id: conciliacao.tenant_id,
            conciliacao_id: id,
            unidade_id: conciliacao.unidade_id,
            convenio_id: conciliacao.convenio_id,
            codigo_glosa: formData.codigo_glosa,
            descricao: formData.descricao_procedimento,
            justificativa: formData.justificativa?.substring(0, 500),
            valor: valor,
            status: 'em_recurso',
            data_identificacao: formData.data_recurso,
            possui_recurso: true
          })
          .select()
          .single()
        glosaId = novaGlosa.id
      } else if (glosaId) {
        await supabase.from('glosas').update({ possui_recurso: true, status: 'em_recurso' }).eq('id', glosaId)
      }

      const recursoData = {
        tenant_id: conciliacao.tenant_id,
        conciliacao_id: id,
        glosa_id: glosaId,
        unidade_id: conciliacao.unidade_id,
        numero_protocolo: formData.numero_protocolo,
        data_abertura: formData.data_recurso,
        valor_solicitado: valor,
        valor_deferido: 0,
        status: 'aberto',
        justificativa: formData.justificativa,
        metadata: {
          origem: 'MANUAL',
          numero_guia_origem: formData.numero_guia_origem,
          senha: formData.senha,
          cod_glosa: formData.codigo_glosa,
          descricao_procedimento: formData.descricao_procedimento
        }
      }

      const { error } = await supabase.from('recursos').insert(recursoData)
      if (error) throw error

      await supabase
        .from('conciliacoes')
        .update({ valor_recurso: (conciliacao.valor_recurso || 0) + valor })
        .eq('id', id)

      notify.success('Recurso registrado com sucesso!')
      setShowForm(false)
      carregarDados()
    } catch (error) {
      notify.error('Erro ao registrar recurso: ' + error.message)
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteRecurso = async (recurso) => {
    if (!confirm('Excluir este recurso?')) return
    try {
      const { error } = await supabase.from('recursos').delete().eq('id', recurso.id)
      if (error) throw error

      const novoValor = (conciliacao.valor_recurso || 0) - (recurso.valor_solicitado || 0)
      await supabase.from('conciliacoes').update({ valor_recurso: Math.max(0, novoValor) }).eq('id', id)

      if (recurso.glosa_id) {
        const { data: outros } = await supabase.from('recursos').select('id').eq('glosa_id', recurso.glosa_id).neq('id', recurso.id)
        if (!outros || outros.length === 0) {
          await supabase.from('glosas').update({ possui_recurso: false, status: 'pendente' }).eq('id', recurso.glosa_id)
        }
      }

      notify.success('Recurso excluído!')
      carregarDados()
    } catch (error) {
      notify.error('Erro ao excluir: ' + error.message)
    }
  }

  if (loading) return (
    <div className="flex items-center justify-center h-screen">
      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-purple-600"></div>
    </div>
  )

  const glosasDisponiveis = glosas

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b px-4 py-3 flex items-center gap-3 sticky top-0 z-10">
        <Link to="/conciliacao" className="p-1.5 hover:bg-gray-100 rounded-lg"><ArrowLeft className="w-5 h-5 text-gray-600" /></Link>
        <div>
          <h1 className="text-lg font-bold flex items-center gap-2"><FileText className="w-5 h-5 text-purple-600" />Recursos de Glosa</h1>
          <p className="text-sm text-gray-600">Conciliação: {conciliacao?.numero_lote}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-0">
        <div className="lg:col-span-2 border-r">
          <div className="p-4">
            {/* Cards Resumo */}
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="bg-white rounded-lg p-3 border-l-4 border-l-red-500 shadow-sm">
                <p className="text-xs text-gray-500">Total Glosas</p>
                <p className="font-bold text-red-600 text-lg">R$ {glosas.reduce((s, g) => s + (g.valor || 0), 0).toLocaleString('pt-BR')}</p>
                <p className="text-xs text-gray-400">{glosas.length} glosa(s)</p>
              </div>
              <div className="bg-white rounded-lg p-3 border-l-4 border-l-purple-500 shadow-sm">
                <p className="text-xs text-gray-500">Total Recursos</p>
                <p className="font-bold text-purple-600 text-lg">R$ {conciliacao?.valor_recurso?.toLocaleString('pt-BR') || '0,00'}</p>
                <p className="text-xs text-gray-400">{recursosExistentes.length} recurso(s)</p>
              </div>
            </div>

            <UploadXMLRecurso 
              conciliacaoId={id}
              tenantId={conciliacao?.tenant_id}
              conciliacao={conciliacao}
              glosas={glosasDisponiveis}
              onProcessado={carregarDados}
            />

            {!showForm && glosasDisponiveis.length > 0 && (
              <button onClick={() => setShowForm(true)} className="w-full mb-4 px-4 py-2 border-2 border-dashed border-purple-300 rounded-lg text-purple-600 hover:bg-purple-50 text-sm flex items-center justify-center gap-2">
                <Plus className="w-4 h-4" /> Novo Recurso Manual
              </button>
            )}

            {showForm && (
              <div className="bg-white rounded-lg border p-4 mb-4 shadow-sm">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="font-medium text-sm flex items-center gap-2"><FileText className="w-4 h-4 text-purple-600" />Novo Recurso</h3>
                  <button onClick={() => setShowForm(false)} className="p-1 hover:bg-gray-100 rounded"><X className="w-4 h-4" /></button>
                </div>
                <RecursoForm
                  onSubmit={handleSubmitRecurso}
                  saving={saving}
                  glosas={glosasDisponiveis}
                  conciliacao={conciliacao}
                  onCancel={() => setShowForm(false)}
                />
              </div>
            )}

            <BatchRecursoModule
              glosas={glosasDisponiveis}
              conciliacao={conciliacao}
              onSubmit={async (selecionadas) => {
                setSaving(true)
                try {
                  let valorTotal = 0
                  for (const item of selecionadas) {
                    const valor = parseFloat(item.valor || 0)
                    if (valor <= 0) continue
                    
                    const recursoData = {
                      tenant_id: conciliacao.tenant_id,
                      conciliacao_id: id,
                      glosa_id: item.glosa.id,
                      unidade_id: conciliacao.unidade_id,
                      numero_protocolo: `LOTE-${Date.now()}`,
                      data_abertura: new Date().toISOString().split('T')[0],
                      valor_solicitado: valor,
                      valor_deferido: 0,
                      status: 'aberto',
                      justificativa: item.justificativa || item.glosa.motivo || 'Recurso em lote',
                      metadata: { origem: 'LOTE_GLOSA' }
                    }
                    await supabase.from('recursos').insert(recursoData)
                    await supabase.from('glosas').update({ possui_recurso: true, status: 'em_recurso' }).eq('id', item.glosa.id)
                    valorTotal += valor
                  }
                  await supabase.from('conciliacoes').update({ valor_recurso: (conciliacao.valor_recurso || 0) + valorTotal }).eq('id', id)
                  notify.success(`Recursos registrados! Total: R$ ${valorTotal.toLocaleString('pt-BR')}`)
                  carregarDados()
                } catch (error) {
                  notify.error('Erro ao registrar lote')
                } finally {
                  setSaving(false)
                }
              }}
              submitting={saving}
            />

            {/* Lista de Recursos */}
            <div className="bg-white rounded-lg border">
              <div className="px-4 py-2.5 border-b bg-gray-50">
                <h3 className="font-medium text-sm">Recursos Registrados ({recursosExistentes.length})</h3>
              </div>
              <div className="divide-y max-h-96 overflow-y-auto">
                {recursosExistentes.length === 0 ? (
                  <p className="p-6 text-center text-gray-500 text-sm">Nenhum recurso registrado</p>
                ) : (
                  recursosExistentes.map((recurso) => (
                    <div key={recurso.id} className="p-3 hover:bg-gray-50">
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <p className="font-medium text-sm">{recurso.glosas?.descricao || 'Recurso'}</p>
                          <p className="text-xs text-gray-500">Protocolo: {recurso.numero_protocolo}</p>
                          {recurso.metadata?.numero_guia_origem && (
                            <p className="text-xs text-gray-500">Guia: {recurso.metadata.numero_guia_origem}</p>
                          )}
                          <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-xs ${recurso.status === 'aberto' ? 'bg-yellow-100 text-yellow-700' : 'bg-green-100 text-green-700'}`}>
                            {recurso.status}
                          </span>
                          {recurso.metadata?.origem === 'XML_RECURSO_GLOSA' && (
                            <span className="ml-2 inline-block px-2 py-0.5 rounded-full text-xs bg-purple-100 text-purple-700">
                              Importado por XML
                            </span>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-purple-600">R$ {recurso.valor_solicitado?.toLocaleString('pt-BR')}</p>
                          {recurso.status === 'aberto' && (
                            <button onClick={() => handleDeleteRecurso(recurso)} className="mt-1 text-xs text-red-600 hover:text-red-700 flex items-center gap-1">
                              <Trash2 className="w-3 h-3" /> Excluir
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

        <div className="lg:col-span-1 bg-gray-50">
          <div className="p-4">
            <div className="bg-white rounded-lg border p-4 sticky top-20">
              <h3 className="font-medium text-sm mb-3 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-purple-600" />
                Glosas Disponíveis ({glosasDisponiveis.length})
              </h3>
              <div className="space-y-3 max-h-[calc(100vh-300px)] overflow-y-auto">
                {glosasDisponiveis.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-sm text-gray-500">Nenhuma glosa disponível</p>
                    <p className="text-xs text-gray-400">Todas as glosas já possuem recurso</p>
                  </div>
                ) : (
                  glosasDisponiveis.map((glosa) => (
                    <div key={glosa.id} className="p-3 bg-gray-50 rounded-lg border">
                      <p className="font-medium text-sm">{glosa.descricao}</p>
                      <p className="text-xs text-gray-500">Cód: {glosa.codigo_glosa}</p>
                      <p className="text-sm font-bold text-red-600 mt-2">R$ {glosa.valor?.toLocaleString('pt-BR')}</p>
                      <DetalhesGuiaAssociada glosa={glosa} />
                      <button 
                        onClick={() => { setShowForm(true); /* TODO: preencher com esta glosa */ }} 
                        className="mt-2 w-full px-3 py-1.5 bg-purple-100 text-purple-700 rounded-lg hover:bg-purple-200 text-xs font-medium"
                      >
                        Selecionar para recurso
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
