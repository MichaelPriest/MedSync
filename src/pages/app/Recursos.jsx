import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import { 
  Save, FileText, DollarSign, Calendar, Upload, FileUp, 
  ArrowLeft, Check, Loader, AlertCircle, X, Eye, ChevronDown,
  ChevronRight, Building2, CreditCard, Hash, FileCode, User,
  Clock, Package, Receipt, Plus, RefreshCw, Trash2, Link as LinkIcon
} from 'lucide-react'
import BatchRecursoModule from '../../components/recursos/BatchRecursoModule'

// =============================================
// UTILITÁRIOS PARA XML COM NAMESPACES
// =============================================

// Função para obter elementos ignorando namespaces
const getElementByTagNameIgnoreNS = (element, tagName) => {
  if (!element) return null
  
  // Tenta encontrar o elemento sem namespace
  let result = element.querySelector(`${tagName}`)
  if (result) return result
  
  // Busca por qualquer elemento que termine com o nome da tag
  const elements = element.querySelectorAll('*')
  for (const el of elements) {
    if (el.tagName.endsWith(`:${tagName}`) || el.tagName === tagName) {
      return el
    }
  }
  return null
}

// Função para obter múltiplos elementos ignorando namespaces
const getElementsByTagNameIgnoreNS = (element, tagName) => {
  if (!element) return []
  
  // Tenta encontrar elementos sem namespace
  let results = Array.from(element.querySelectorAll(`${tagName}`))
  
  if (results.length === 0) {
    // Busca por qualquer elemento que termine com o nome da tag
    const allElements = element.querySelectorAll('*')
    results = Array.from(allElements).filter(el => 
      el.tagName.endsWith(`:${tagName}`) || el.tagName === tagName
    )
  }
  
  return results
}

// Função para extrair texto de um elemento ignorando namespaces
const extractTextIgnoreNS = (element, tagName) => {
  if (!element) return ''
  const targetElement = getElementByTagNameIgnoreNS(element, tagName)
  return targetElement?.textContent?.trim() || ''
}

// =============================================
// COMPONENTE: DetalhesGuiaAssociada
// =============================================
const DetalhesGuiaAssociada = ({ glosa, onGuiaUtilizada }) => {
  const [expanded, setExpanded] = useState(false)
  const [guia, setGuia] = useState(null)
  const [loading, setLoading] = useState(false)
  const [utilizando, setUtilizando] = useState(false)

  const carregarGuia = async () => {
    if (guia) { setExpanded(!expanded); return }
    setLoading(true)
    try {
      const { data } = await supabase.from('guias_tiss').select('*').eq('codigo_glosa', glosa.codigo_glosa).eq('conciliacao_id', glosa.conciliacao_id).maybeSingle()
      setGuia(data); setExpanded(true)
    } catch (error) { console.error('Erro ao carregar guia:', error) } finally { setLoading(false) }
  }

  const marcarGuiaComoUtilizada = async () => {
    if (!guia || utilizando) return
    
    setUtilizando(true)
    try {
      const { error } = await supabase
        .from('guias_tiss')
        .update({ 
          status_utilizacao: 'utilizada',
          data_utilizacao: new Date().toISOString(),
          recurso_utilizado: true
        })
        .eq('id', guia.id)
      
      if (error) throw error
      
      notify.success('Guia marcada como utilizada no recurso!')
      onGuiaUtilizada?.(guia.id)
      
      // Atualiza local
      setGuia({ ...guia, status_utilizacao: 'utilizada', recurso_utilizado: true })
    } catch (error) {
      console.error('Erro ao marcar guia:', error)
      notify.error('Erro ao marcar guia como utilizada')
    } finally {
      setUtilizando(false)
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
            <div><span className="text-gray-500">Data Início:</span> {guia.data_inicio_fat ? new Date(guia.data_inicio_fat).toLocaleDateString('pt-BR') : '-'}</div>
            <div><span className="text-gray-500">Situação:</span> 
              {guia.status_utilizacao === 'utilizada' ? (
                <span className="ml-1 px-1.5 py-0.5 bg-green-100 text-green-700 rounded text-xs">✓ Utilizada</span>
              ) : (
                <span className="ml-1 px-1.5 py-0.5 bg-yellow-100 text-yellow-700 rounded text-xs">Disponível</span>
              )}
            </div>
          </div>
          {guia.procedimentos?.length > 0 && (
            <details className="mt-2">
              <summary className="text-blue-600 cursor-pointer">Procedimentos ({guia.procedimentos.length})</summary>
              <div className="mt-2 space-y-1">
                {guia.procedimentos.map((proc, i) => (
                  <div key={i} className="bg-white p-2 rounded">
                    <p className="font-medium">{proc.descricaoProcedimento}</p>
                    <p className="text-gray-500">Cód: {proc.codigoProcedimento} | Qtd: {proc.qtdExecutada}</p>
                  </div>
                ))}
              </div>
            </details>
          )}
          {guia.status_utilizacao !== 'utilizada' && onGuiaUtilizada && (
            <button
              onClick={marcarGuiaComoUtilizada}
              disabled={utilizando}
              className="mt-2 w-full px-2 py-1 bg-green-100 text-green-700 rounded text-xs hover:bg-green-200 flex items-center justify-center gap-1"
            >
              <LinkIcon className="w-3 h-3" />
              {utilizando ? 'Marcando...' : 'Marcar como utilizada no recurso'}
            </button>
          )}
        </div>
      )}
      {expanded && !guia && !loading && <p className="text-xs text-gray-500 mt-1">Nenhuma guia associada encontrada</p>}
    </div>
  )
}

// =============================================
// COMPONENTE: UploadXMLRecurso - COM VALIDAÇÃO DE GUIAS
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

  // Função para dar baixa nas guias encontradas
  const darBaixaNasGuias = async (guiasIds) => {
    if (!guiasIds || guiasIds.length === 0) return
    
    try {
      const { error } = await supabase
        .from('guias_tiss')
        .update({ 
          status_utilizacao: 'utilizada',
          data_utilizacao: new Date().toISOString(),
          recurso_utilizado: true
        })
        .in('id', guiasIds)
      
      if (error) throw error
      
      console.log(`✅ ${guiasIds.length} guia(s) marcada(s) como utilizada(s)`)
      return true
    } catch (error) {
      console.error('Erro ao dar baixa nas guias:', error)
      return false
    }
  }

  const parseXMLRecurso = (xmlText) => {
    const parser = new DOMParser()
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml')
    const parserError = xmlDoc.querySelector('parsererror')
    if (parserError) throw new Error('XML inválido ou mal formatado: ' + (parserError.textContent || ''))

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
          sequencialItem,
          dataInicio,
          codGlosaItem,
          valorRecursado,
          justificativaItem,
          codigoTabela,
          codigoProcedimento,
          descricaoProcedimento,
          numeroGuiaOrigem,
          numeroGuiaOperadora,
          senha
        })
      }
    }

    const result = {
      codigoPrestador,
      registroANS,
      dataRegistro,
      horaRegistro,
      sequencialTransacao,
      numeroGuiaRecGlosaPrestador,
      nomeOperadora,
      numeroLote,
      numeroProtocolo,
      valorTotalRecursado,
      dataRecurso,
      objetoRecurso,
      codigoPrestadorNaOperadora,
      recursos,
      totalRecursos: recursos.length,
      xmlOriginal: xmlText
    }

    console.log('✅ XML parseado com sucesso:', result)
    return result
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
    if (!preview || preview.recursos.length === 0) { 
      notify.error('Nenhum recurso para importar'); 
      return; 
    }
  
    setProcessing(true)
    try {
      let recursosInseridos = 0
      let valorTotal = 0
      const guiasIdsParaBaixa = []
      
      // Coletar TODOS os códigos de glosa únicos do XML
      const codigosGlosaDoXML = new Set()
      for (const recurso of preview.recursos) {
        if (recurso.codGlosaItem) {
          codigosGlosaDoXML.add(recurso.codGlosaItem)
        }
      }
      
      console.log(`📋 Códigos de glosa encontrados no XML:`, Array.from(codigosGlosaDoXML))
      
      // Buscar TODAS as glosas que correspondem a esses códigos
      const { data: glosasParaAtualizar, error: buscaError } = await supabase
        .from('glosas')
        .select('id, codigo_glosa, descricao, possui_recurso, status')
        .eq('conciliacao_id', conciliacaoId)
        .in('codigo_glosa', Array.from(codigosGlosaDoXML))
      
      if (buscaError) {
        console.error('Erro ao buscar glosas:', buscaError)
      } else {
        console.log(`🔍 Encontradas ${glosasParaAtualizar?.length || 0} glosa(s) para atualizar:`, 
          glosasParaAtualizar?.map(g => ({ id: g.id, codigo: g.codigo_glosa, possui_recurso: g.possui_recurso })))
        
        // Atualizar TODAS as glosas encontradas
        if (glosasParaAtualizar && glosasParaAtualizar.length > 0) {
          const idsParaAtualizar = glosasParaAtualizar.map(g => g.id)
          
          console.log(`🔄 Atualizando ${idsParaAtualizar.length} glosa(s) com IDs:`, idsParaAtualizar)
          
          const { error: updateError, data: updateData } = await supabase
            .from('glosas')
            .update({ 
              possui_recurso: true, 
              status: 'em_recurso',
              updated_at: new Date().toISOString()
            })
            .in('id', idsParaAtualizar)
            .select()
          
          if (updateError) {
            console.error('❌ Erro ao atualizar glosas:', updateError)
          } else {
            console.log(`✅ ${updateData?.length || idsParaAtualizar.length} glosa(s) atualizada(s) com sucesso`)
          }
        }
      }
      
      // Agora processar cada recurso individualmente para criar os recursos
      for (const recurso of preview.recursos) {
        console.log(`📝 Processando recurso para código de glosa: ${recurso.codGlosaItem}`)
        
        const validacao = validarGuia(recurso)
        let glosaId = null
        
        // Buscar UMA glosa com este código (pode ser qualquer uma, já que todas serão marcadas)
        const glosaParaVincular = glosas.find(g => g.codigo_glosa === recurso.codGlosaItem)
        
        if (glosaParaVincular && glosaParaVincular.id) {
          glosaId = glosaParaVincular.id
          console.log(`✅ Vinculando recurso à glosa ID: ${glosaId}`)
        } else {
          // Criar nova glosa se não existir
          const novaGlosaData = {
            tenant_id: tenantId,
            conciliacao_id: conciliacaoId,
            unidade_id: conciliacao?.unidade_id || null,
            convenio_id: conciliacao?.convenio_id || null,
            codigo_glosa: recurso.codGlosaItem || 'N/A',
            descricao: recurso.descricaoProcedimento || 'Glosa importada via XML',
            motivo: recurso.justificativaItem?.substring(0, 500) || null,
            valor: recurso.valorRecursado || 0,
            status: 'em_recurso',
            data_identificacao: preview.dataRecurso || new Date().toISOString().split('T')[0],
            possui_recurso: true
          }
          
          const { data: novaGlosa, error: glosaError } = await supabase
            .from('glosas')
            .insert(novaGlosaData)
            .select()
            .single()
          
          if (!glosaError && novaGlosa) {
            glosaId = novaGlosa.id
            console.log(`✅ Nova glosa criada: ${novaGlosa.codigo_glosa}`)
          }
        }
        
        if (validacao.guiaEncontrada?.id) {
          guiasIdsParaBaixa.push(validacao.guiaEncontrada.id)
        }
        
        // Inserir recurso
        const recursoData = {
          tenant_id: tenantId,
          conciliacao_id: conciliacaoId,
          glosa_id: glosaId,
          unidade_id: conciliacao?.unidade_id || null,
          numero_protocolo: preview.numeroProtocolo,
          data_abertura: preview.dataRecurso || new Date().toISOString().split('T')[0],
          valor_solicitado: recurso.valorRecursado,
          valor_deferido: 0,
          status: 'aberto',
          justificativa: recurso.justificativaItem,
          metadata: {
            codigo_prestador: preview.codigoPrestador,
            registro_ans: preview.registroANS,
            data_registro: preview.dataRegistro,
            hora_registro: preview.horaRegistro,
            sequencial_transacao: preview.sequencialTransacao,
            numero_guia_rec_glosa_prestador: preview.numeroGuiaRecGlosaPrestador,
            nome_operadora: preview.nomeOperadora,
            numero_lote: preview.numeroLote,
            objeto_recurso: preview.objetoRecurso,
            numero_guia_origem: recurso.numeroGuiaOrigem,
            numero_guia_operadora: recurso.numeroGuiaOperadora,
            senha: recurso.senha,
            sequencial_item: recurso.sequencialItem,
            data_inicio: recurso.dataInicio,
            cod_glosa: recurso.codGlosaItem,
            codigo_tabela: recurso.codigoTabela,
            codigo_procedimento: recurso.codigoProcedimento,
            descricao_procedimento: recurso.descricaoProcedimento,
            origem: 'XML_RECURSO_GLOSA',
            guia_encontrada: !!validacao.guiaEncontrada,
            guia_id: validacao.guiaEncontrada?.id || null
          }
        }
        
        const { error: recursoError } = await supabase
          .from('recursos')
          .insert(recursoData)
        
        if (recursoError) {
          console.error('Erro ao inserir recurso:', recursoError)
        } else {
          recursosInseridos++
          valorTotal += recurso.valorRecursado
        }
      }
      
      // Dar baixa nas guias (removendo duplicatas)
      const guiasIdsUnicos = [...new Set(guiasIdsParaBaixa)]
      if (guiasIdsUnicos.length > 0) {
        const { error: guiaError } = await supabase
          .from('guias_tiss')
          .update({ 
            status_utilizacao: 'utilizada',
            data_utilizacao: new Date().toISOString(),
            recurso_utilizado: true
          })
          .in('id', guiasIdsUnicos)
        
        if (guiaError) {
          console.error('Erro ao atualizar guias:', guiaError)
        } else {
          console.log(`✅ ${guiasIdsUnicos.length} guia(s) marcada(s) como utilizada(s)`)
        }
      }
      
      // Atualizar total na conciliação
      await supabase
        .from('conciliacoes')
        .update({ valor_recurso: (conciliacao?.valor_recurso || 0) + valorTotal })
        .eq('id', conciliacaoId)
      
      const mensagem = `${recursosInseridos} recurso(s) importado(s)!\nTotal: R$ ${valorTotal.toFixed(2)}`
      notify.success(mensagem)
      
      // Limpar e recarregar
      setShowPreview(false)
      setPreview(null)
      setValidacao({ guiasEncontradas: [], guiasNaoEncontradas: [], glosasAssociadas: [] })
      if (fileInputRef.current) fileInputRef.current.value = ''
      
      // Recarregar dados
      await onProcessado()
      
    } catch (error) {
      console.error('❌ Erro ao importar recursos:', error)
      notify.error(`Erro ao importar recursos: ${error.message || 'Erro desconhecido'}`)
    } finally { 
      setProcessing(false) 
    }
  }

  return (
    <div className="mb-4">
      <div className="bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-200 rounded-lg p-4">
        <div className="flex items-center gap-3 mb-3">
          <div className="p-2 bg-purple-100 rounded-lg"><FileUp className="w-5 h-5 text-purple-600" /></div>
          <div><h3 className="font-medium text-gray-900">Importar XML de Recurso</h3><p className="text-xs text-gray-600">Upload do arquivo RECURSO_GLOSA (Padrão ANS TISS)</p></div>
        </div>
        {guiasExistentes.length > 0 && (
          <div className="mb-3 p-2 bg-green-50 border border-green-200 rounded-lg">
            <p className="text-xs text-green-700">📋 {guiasExistentes.length} guia(s) disponível(is) para vinculação</p>
          </div>
        )}
        <input ref={fileInputRef} type="file" accept=".xml,text/xml,application/xml" onChange={handleFileSelect} className="hidden" id="xml-recurso-upload" />
        <label htmlFor="xml-recurso-upload" className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 cursor-pointer text-sm"><Upload className="w-4 h-4" />{uploading ? 'Processando...' : 'Selecionar XML de Recurso'}</label>
        <p className="text-xs text-gray-500 mt-2">As guias encontradas no XML serão automaticamente marcadas como utilizadas.</p>
      </div>

      {showPreview && preview && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            {/* Header - Fixo no topo */}
            <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-purple-50 to-pink-50 shrink-0">
              <div>
                <h3 className="font-bold text-gray-900">Confirmar Importação de Recursos</h3>
                <p className="text-sm text-gray-600">Protocolo: {preview.numeroProtocolo}</p>
              </div>
              <button 
                onClick={() => setShowPreview(false)} 
                className="p-1.5 hover:bg-white/50 rounded transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
      
            {/* Conteúdo - Scrollável */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                  <p className="text-xs text-gray-500">Guias Encontradas</p>
                  <p className="text-xl font-bold text-green-600">{validacao.guiasEncontradas.length}</p>
                  <p className="text-xs text-green-600">Serão marcadas como utilizadas</p>
                </div>
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                  <p className="text-xs text-gray-500">Guias Não Encontradas</p>
                  <p className="text-xl font-bold text-yellow-600">{validacao.guiasNaoEncontradas.length}</p>
                  <p className="text-xs text-yellow-600">Não serão vinculadas</p>
                </div>
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <p className="text-xs text-gray-500">Glosas Associadas</p>
                  <p className="text-xl font-bold text-blue-600">{validacao.glosasAssociadas.length}</p>
                  <p className="text-xs text-blue-600">Serão marcadas com recurso</p>
                </div>
              </div>
              
              {validacao.guiasNaoEncontradas.length > 0 && (
                <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <p className="text-sm font-medium text-yellow-800 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" />
                    Atenção: {validacao.guiasNaoEncontradas.length} guia(s) não foram encontradas no sistema
                  </p>
                  <p className="text-xs text-yellow-700 mt-1">Os recursos serão importados, mas as guias não serão vinculadas automaticamente.</p>
                </div>
              )}
              
              <div className="bg-gray-50 rounded-lg p-3">
                <h4 className="font-medium text-sm mb-2 flex items-center gap-2">
                  <FileCode className="w-4 h-4 text-purple-600" />
                  Dados da Transação
                </h4>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                  <div>
                    <span className="text-gray-500">Cód. Prestador:</span>
                    <span className="font-medium ml-1">{preview.codigoPrestador}</span>
                  </div>
                  <div>
                    <span className="text-gray-500">Registro ANS:</span>
                    <span className="font-medium ml-1">{preview.registroANS}</span>
                  </div>
                  <div>
                    <span className="text-gray-500">Sequencial:</span>
                    <span className="font-medium ml-1">{preview.sequencialTransacao}</span>
                  </div>
                  <div>
                    <span className="text-gray-500">Data Registro:</span>
                    <span className="font-medium ml-1">{preview.dataRegistro}</span>
                  </div>
                  <div>
                    <span className="text-gray-500">Hora Registro:</span>
                    <span className="font-medium ml-1">{preview.horaRegistro}</span>
                  </div>
                </div>
              </div>
              
              <div className="bg-blue-50 rounded-lg p-3">
                <h4 className="font-medium text-sm mb-2 flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-blue-600" />
                  Guia de Recurso
                </h4>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                  <div>
                    <span className="text-gray-500">Operadora:</span>
                    <span className="font-medium ml-1">{preview.nomeOperadora}</span>
                  </div>
                  <div>
                    <span className="text-gray-500">Nº Guia Prestador:</span>
                    <span className="font-medium ml-1">{preview.numeroGuiaRecGlosaPrestador}</span>
                  </div>
                  <div>
                    <span className="text-gray-500">Nº Lote:</span>
                    <span className="font-medium ml-1">{preview.numeroLote}</span>
                  </div>
                  <div>
                    <span className="text-gray-500">Protocolo:</span>
                    <span className="font-medium ml-1">{preview.numeroProtocolo}</span>
                  </div>
                  <div>
                    <span className="text-gray-500">Data Recurso:</span>
                    <span className="font-medium ml-1">{preview.dataRecurso}</span>
                  </div>
                  <div>
                    <span className="text-gray-500">Valor Total:</span>
                    <span className="font-bold text-purple-600 ml-1">R$ {preview.valorTotalRecursado.toFixed(2)}</span>
                  </div>
                </div>
              </div>
              
              <div>
                <h4 className="font-medium text-sm mb-2 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-purple-600" />
                  Itens do Recurso ({preview.totalRecursos})
                </h4>
                <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                  {preview.recursos.map((recurso, idx) => {
                    const validacaoItem = validarGuia(recurso)
                    return (
                      <div key={idx} className={`border rounded-lg p-4 ${validacaoItem.guiaEncontrada ? 'bg-green-50/30 border-green-200' : 'bg-yellow-50/30 border-yellow-200'}`}>
                        <div className="flex flex-wrap items-center gap-2 mb-3">
                          {validacaoItem.guiaEncontrada ? (
                            <span className="px-2 py-0.5 bg-green-100 text-green-700 rounded-full text-xs flex items-center gap-1">
                              <Check className="w-3 h-3" /> Guia encontrada (será marcada)
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 bg-yellow-100 text-yellow-700 rounded-full text-xs flex items-center gap-1">
                              <AlertCircle className="w-3 h-3" /> Guia não encontrada
                            </span>
                          )}
                          {validacaoItem.glosaAssociada && (
                            <span className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full text-xs flex items-center gap-1">
                              <Check className="w-3 h-3" /> Glosa existente (será marcada)
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3 text-xs bg-white p-2 rounded">
                          <div>
                            <span className="text-gray-500">Guia Origem:</span>
                            <span className="font-medium ml-1">{recurso.numeroGuiaOrigem}</span>
                          </div>
                          <div>
                            <span className="text-gray-500">Guia Operadora:</span>
                            <span className="font-medium ml-1">{recurso.numeroGuiaOperadora}</span>
                          </div>
                          <div>
                            <span className="text-gray-500">Senha:</span>
                            <span className="font-medium ml-1">{recurso.senha}</span>
                          </div>
                          <div>
                            <span className="text-gray-500">Sequencial:</span>
                            <span className="font-medium ml-1">{recurso.sequencialItem}</span>
                          </div>
                          <div>
                            <span className="text-gray-500">Data Início:</span>
                            <span className="font-medium ml-1">{recurso.dataInicio}</span>
                          </div>
                          <div>
                            <span className="text-gray-500">Cód. Glosa:</span>
                            <span className="font-medium text-red-600 ml-1">{recurso.codGlosaItem}</span>
                          </div>
                        </div>
                        <div className="bg-white rounded p-3 mb-3">
                          <p className="text-sm font-medium mb-1">{recurso.descricaoProcedimento}</p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                            <div>
                              <span className="text-gray-500">Código Tabela:</span> {recurso.codigoTabela}
                            </div>
                            <div>
                              <span className="text-gray-500">Código Procedimento:</span> {recurso.codigoProcedimento}
                            </div>
                          </div>
                        </div>
                        <div className="bg-gray-50 rounded p-3 mb-2">
                          <p className="text-xs text-gray-500 mb-1">Justificativa:</p>
                          <p className="text-sm line-clamp-2">{recurso.justificativaItem}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-purple-600">Valor Recursado: R$ {recurso.valorRecursado.toFixed(2)}</p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
      
            {/* Footer com botões - Fixo no bottom */}
            <div className="p-4 border-t bg-gray-50 flex justify-end gap-2 shrink-0">
              <button 
                onClick={() => setShowPreview(false)} 
                className="px-4 py-2 border rounded-lg hover:bg-white text-sm transition-colors"
              >
                Cancelar
              </button>
              <button 
                onClick={handleConfirmarImportacao} 
                disabled={processing} 
                className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 flex items-center gap-2 text-sm transition-colors"
              >
                {processing ? <Loader className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                {processing ? 'Importando...' : 'Confirmar Importação'}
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
  const [guiasUtilizadas, setGuiasUtilizadas] = useState([])
  const [showManualForm, setShowManualForm] = useState(false)
  const [guiaAssociadaSelecionada, setGuiaAssociadaSelecionada] = useState(null)
  const [loadingGuiaSelecionada, setLoadingGuiaSelecionada] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [recursoParaExcluir, setRecursoParaExcluir] = useState(null)
  
  const [formData, setFormData] = useState({
    codigo_prestador: '', registro_ans: '', data_registro: '', hora_registro: '', sequencial_transacao: '',
    numero_guia_rec_glosa_prestador: '', numero_guia_rec_glosa_operadora: '', nome_operadora: '', numero_lote: '',
    numero_protocolo: '', data_recurso: new Date().toISOString().split('T')[0], objeto_recurso: '', codigo_prestador_operadora: '',
    valor_total_recursado: '', numero_guia_origem: '', numero_guia_operadora: '', senha: '', sequencial_item: '',
    data_inicio: '', cod_glosa: '', codigo_tabela: '', codigo_procedimento: '', descricao_procedimento: '',
    valor_recursado: '', valor_solicitado: '', justificativa: '', glosa_id: '', data_abertura: new Date().toISOString().split('T')[0]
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
      
      // IMPORTANTE: Filtrar glosas que NÃO possuem recurso
      const { data: glos } = await supabase
        .from('glosas')
        .select('*')
        .eq('conciliacao_id', id)
        .eq('possui_recurso', false)  // ← Filtro essencial
        .order('created_at', { ascending: false })
      
      console.log(`📊 Glosas sem recurso: ${glos?.length || 0}`)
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
    } finally { 
      setLoading(false) 
    }
  }

  const preencherCamposAutomaticos = (glosa = null) => {
    const hoje = new Date().toISOString().split('T')[0]
    const horaAgora = new Date().toTimeString().slice(0, 5)
    setFormData(prev => ({
      ...prev, 
      data_registro: hoje, 
      hora_registro: horaAgora,
      nome_operadora: conciliacao?.convenios?.nome || prev.nome_operadora || '',
      numero_lote: conciliacao?.numero_lote || prev.numero_lote || '',
      data_recurso: hoje, 
      data_abertura: hoje,
      objeto_recurso: prev.objeto_recurso || '2',
      ...(glosa ? { 
        cod_glosa: glosa.codigo_glosa || '', 
        valor_solicitado: glosa.valor?.toString() || '', 
        valor_recursado: glosa.valor?.toString() || '', 
        glosa_id: glosa.id || '' 
      } : {})
    }))
  }

  const carregarDadosGuiaParaFormulario = async (glosaId) => {
    const glosa = glosas.find(g => g.id === glosaId)
    if (!glosa) return
    setLoadingGuiaSelecionada(true)
    try {
      const { data: guia } = await supabase.from('guias_tiss').select('*').eq('codigo_glosa', glosa.codigo_glosa).eq('conciliacao_id', id).maybeSingle()
      setGuiaAssociadaSelecionada(guia)
      
      setFormData(prev => ({
        ...prev,
        ...(guia ? {
          numero_guia_origem: guia.numero_guia_prestador || '',
          numero_guia_operadora: guia.numero_guia_operadora || '',
          senha: guia.senha || '',
          data_inicio: guia.data_inicio_fat || '',
          cod_glosa: guia.codigo_glosa || glosa.codigo_glosa || '',
          codigo_tabela: guia.procedimentos?.[0]?.codigoTabela || '',
          codigo_procedimento: guia.procedimentos?.[0]?.codigoProcedimento || '',
          descricao_procedimento: guia.procedimentos?.[0]?.descricaoProcedimento || guia.descricao || '',
          valor_solicitado: glosa.valor?.toString() || guia.valor_glosa_guia?.toString() || '',
          valor_recursado: glosa.valor?.toString() || guia.valor_glosa_guia?.toString() || '',
          valor_total_recursado: guia.valor_glosa_protocolo?.toString() || guia.valor_glosa_guia?.toString() || '',
          justificativa: guia.motivo_glosa || glosa.motivo || '',
          numero_protocolo: guia.numero_protocolo || prev.numero_protocolo || ''
        } : {
          cod_glosa: glosa.codigo_glosa || '',
          descricao_procedimento: glosa.descricao || '',
          justificativa: glosa.motivo || '',
          valor_solicitado: glosa.valor?.toString() || '',
          valor_recursado: glosa.valor?.toString() || ''
        })
      }))
      preencherCamposAutomaticos(glosa)
    } catch (error) { 
      console.error('Erro ao carregar guia:', error)
      preencherCamposAutomaticos(glosa) 
    } finally { 
      setLoadingGuiaSelecionada(false) 
    }
  }

  const handleGlosaSelect = (glosaId) => {
    const glosa = glosas.find(g => g.id === glosaId)
    if (glosa) { 
      setFormData(prev => ({ ...prev, glosa_id: glosaId }))
      carregarDadosGuiaParaFormulario(glosaId) 
    }
  }

  const abrirFormularioManual = () => { setShowManualForm(true); preencherCamposAutomaticos() }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const valorRecursado = parseFloat(formData.valor_solicitado || formData.valor_recursado || 0)
      let glosaId = formData.glosa_id
      
      if (!glosaId && valorRecursado > 0) {
        const novaGlosaData = {
          tenant_id: conciliacao.tenant_id, 
          conciliacao_id: id, 
          unidade_id: conciliacao.unidade_id, 
          convenio_id: conciliacao.convenio_id,
          codigo_glosa: formData.cod_glosa || 'N/A', 
          descricao: formData.descricao_procedimento || 'Glosa de recurso manual',
          motivo: formData.justificativa?.substring(0, 500) || null, 
          valor: valorRecursado, 
          status: 'em_recurso',
          data_identificacao: formData.data_recurso || new Date().toISOString().split('T')[0], 
          possui_recurso: true
        }
        const { data: novaGlosa, error: glosaError } = await supabase.from('glosas').insert(novaGlosaData).select().single()
        if (!glosaError && novaGlosa) {
          glosaId = novaGlosa.id
          await supabase.from('conciliacoes').update({ valor_glosa: (conciliacao.valor_glosa || 0) + valorRecursado }).eq('id', id)
        }
      }
      
      const recursoData = {
        tenant_id: conciliacao.tenant_id, 
        conciliacao_id: id, 
        glosa_id: glosaId || null, 
        unidade_id: conciliacao.unidade_id,
        numero_protocolo: formData.numero_protocolo, 
        data_abertura: formData.data_recurso || formData.data_abertura,
        valor_solicitado: valorRecursado, 
        valor_deferido: 0, 
        status: 'aberto', 
        justificativa: formData.justificativa,
        metadata: {
          codigo_prestador: formData.codigo_prestador, 
          registro_ans: formData.registro_ans, 
          data_registro: formData.data_registro,
          hora_registro: formData.hora_registro, 
          sequencial_transacao: formData.sequencial_transacao,
          numero_guia_rec_glosa_prestador: formData.numero_guia_rec_glosa_prestador, 
          numero_guia_rec_glosa_operadora: formData.numero_guia_rec_glosa_operadora,
          nome_operadora: formData.nome_operadora, 
          numero_lote: formData.numero_lote, 
          objeto_recurso: formData.objeto_recurso,
          codigo_prestador_operadora: formData.codigo_prestador_operadora, 
          numero_guia_origem: formData.numero_guia_origem,
          numero_guia_operadora: formData.numero_guia_operadora, 
          senha: formData.senha, 
          sequencial_item: formData.sequencial_item,
          data_inicio: formData.data_inicio, 
          cod_glosa: formData.cod_glosa, 
          codigo_tabela: formData.codigo_tabela,
          codigo_procedimento: formData.codigo_procedimento, 
          descricao_procedimento: formData.descricao_procedimento,
          valor_total_recursado: parseFloat(formData.valor_total_recursado) || valorRecursado, 
          origem: 'MANUAL'
        }
      }

      const { error } = await supabase.from('recursos').insert(recursoData)
      if (error) throw error
      
      // Atualizar glosa existente
      if (glosaId && formData.glosa_id) {
        await supabase.from('glosas').update({ possui_recurso: true, status: 'em_recurso' }).eq('id', glosaId)
      }
      
      await supabase.from('conciliacoes').update({ valor_recurso: (conciliacao.valor_recurso || 0) + valorRecursado }).eq('id', id)

      notify.success('Recurso registrado com sucesso!')
      await carregarDados()
      setShowManualForm(false)
      setGuiaAssociadaSelecionada(null)
      setFormData({
        codigo_prestador: '', registro_ans: '', data_registro: '', hora_registro: '', sequencial_transacao: '',
        numero_guia_rec_glosa_prestador: '', numero_guia_rec_glosa_operadora: '', nome_operadora: '', numero_lote: '',
        numero_protocolo: '', data_recurso: new Date().toISOString().split('T')[0], objeto_recurso: '', codigo_prestador_operadora: '',
        valor_total_recursado: '', numero_guia_origem: '', numero_guia_operadora: '', senha: '', sequencial_item: '',
        data_inicio: '', cod_glosa: '', codigo_tabela: '', codigo_procedimento: '', descricao_procedimento: '',
        valor_recursado: '', valor_solicitado: '', justificativa: '', glosa_id: '', data_abertura: new Date().toISOString().split('T')[0]
      })
    } catch (error) { 
      console.error('Erro ao salvar:', error)
      notify.error('Erro ao registrar recurso: ' + error.message) 
    } finally { 
      setSaving(false) 
    }
  }

  const handleSalvarRecursosLote = async (selecionadas, xmlLote = null) => {
    if (!conciliacao?.tenant_id) {
      notify.error('Não foi possível identificar o tenant da conciliação para registrar o lote.')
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

        const unidadeId = item.glosa?.unidade_id || conciliacao.unidade_id
        const tenantId = item.glosa?.tenant_id || conciliacao.tenant_id
        const conciliacaoId = item.glosa?.conciliacao_id || id

        if (!unidadeId) {
          throw new Error('Glosa sem unidade vinculada. Não foi possível registrar o recurso em lote.')
        }

        const recursoData = {
          tenant_id: tenantId,
          conciliacao_id: conciliacaoId,
          glosa_id: item.glosa.id,
          unidade_id: unidadeId,
          numero_protocolo: numeroProtocoloLote,
          data_abertura: hoje,
          valor_solicitado: valorSolicitado,
          valor_deferido: 0,
          status: 'aberto',
          justificativa: item.justificativa || item.glosa.motivo || 'Recurso em lote',
          metadata: {
            origem: 'LOTE_GLOSA',
            cod_glosa: item.glosa.codigo_glosa,
            descricao_procedimento: item.glosa.descricao,
            numero_lote_conciliacao: conciliacao.numero_lote,
            xml_recurso_lote: xmlLote
          }
        }

        const { error } = await supabase.from('recursos').insert(recursoData)
        if (error) throw error

        glosasIdsParaAtualizar.push(item.glosa.id)
        valorTotalLote += valorSolicitado
        recursosInseridos += 1
      }

      if (recursosInseridos === 0) {
        throw new Error('Nenhum recurso válido para registrar (verifique valores maiores que zero).')
      }

      // Atualizar todas as glosas do lote
      if (glosasIdsParaAtualizar.length > 0) {
        const { error: updateError } = await supabase
          .from('glosas')
          .update({ possui_recurso: true, status: 'em_recurso' })
          .in('id', glosasIdsParaAtualizar)
        
        if (updateError) {
          console.error('Erro ao atualizar glosas em lote:', updateError)
        }
      }

      if (valorTotalLote > 0) {
        await supabase.from('conciliacoes').update({ valor_recurso: (conciliacao.valor_recurso || 0) + valorTotalLote }).eq('id', id)
      }

      notify.success(`Recursos em lote registrados com sucesso! Total: R$ ${valorTotalLote.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`)
      await carregarDados()
    } catch (error) {
      console.error('Erro ao salvar recursos em lote:', error)
      notify.error('Erro ao registrar recursos em lote: ' + (error.message || 'Erro desconhecido'))
    } finally {
      setSaving(false)
    }
  }

  const baixarXmlRecurso = (xmlContent, recursoId) => {
    if (!xmlContent) return
    const blob = new Blob([xmlContent], { type: 'application/xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `recurso_${recursoId || 'lote'}.xml`
    a.click()
    URL.revokeObjectURL(url)
  }

  const confirmarExcluirRecurso = (recurso) => {
    setRecursoParaExcluir(recurso)
    setShowDeleteModal(true)
  }

  const handleExcluirRecurso = async () => {
    if (!recursoParaExcluir) return
    
    try {
      const { error } = await supabase.from('recursos').delete().eq('id', recursoParaExcluir.id)
      if (error) throw error

      const novoValorRecurso = (conciliacao.valor_recurso || 0) - (recursoParaExcluir.valor_solicitado || 0)
      await supabase.from('conciliacoes').update({ valor_recurso: Math.max(0, novoValorRecurso) }).eq('id', id)

      if (recursoParaExcluir.glosa_id) {
        const { data: outrosRecursos } = await supabase.from('recursos').select('id').eq('glosa_id', recursoParaExcluir.glosa_id).neq('id', recursoParaExcluir.id)
        if (!outrosRecursos || outrosRecursos.length === 0) {
          await supabase.from('glosas').update({ possui_recurso: false, status: 'pendente' }).eq('id', recursoParaExcluir.glosa_id)
        }
      }

      notify.success('Recurso excluído com sucesso!')
      setShowDeleteModal(false)
      setRecursoParaExcluir(null)
      await carregarDados()
    } catch (error) {
      console.error('Erro ao excluir recurso:', error)
      notify.error('Erro ao excluir recurso: ' + error.message)
      setShowDeleteModal(false)
    }
  }

  if (loading) return <div className="flex items-center justify-center h-screen bg-gray-50"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-purple-600"></div></div>

  // glosasDisponiveis já vem filtrada do banco (possui_recurso = false)
  const glosasDisponiveis = glosas

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b px-4 py-3 flex items-center gap-3">
        <Link to="/conciliacao" className="p-1.5 hover:bg-gray-100 rounded-lg"><ArrowLeft className="w-5 h-5 text-gray-600" /></Link>
        <div><h1 className="text-lg font-bold text-gray-900 flex items-center gap-2"><FileText className="w-5 h-5 text-purple-600" />Recursos de Glosa</h1><p className="text-sm text-gray-600">Conciliação: {conciliacao?.numero_lote}</p></div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-0">
        <div className="lg:col-span-2 border-r">
          <div className="p-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
              <div className="bg-white rounded-lg p-3"><p className="text-xs text-gray-500">Unidade</p><p className="font-medium text-sm truncate">{conciliacao?.unidades?.nome}</p></div>
              <div className="bg-white rounded-lg p-3"><p className="text-xs text-gray-500">Convênio</p><p className="font-medium text-sm truncate">{conciliacao?.convenios?.nome}</p></div>
              <div className="bg-white rounded-lg p-3 border-l-4 border-l-red-500"><p className="text-xs text-gray-500">Total em Glosas</p><p className="font-bold text-red-600">R$ {glosas.reduce((sum, g) => sum + (g.valor || 0), 0).toLocaleString('pt-BR')}</p></div>
              <div className="bg-white rounded-lg p-3 border-l-4 border-l-purple-500"><p className="text-xs text-gray-500">Total em Recursos</p><p className="font-bold text-purple-600">R$ {conciliacao?.valor_recurso?.toLocaleString('pt-BR') || '0,00'}</p></div>
            </div>

            <UploadXMLRecurso 
              conciliacaoId={id} 
              tenantId={conciliacao?.tenant_id} 
              conciliacao={conciliacao} 
              glosas={glosas} 
              onProcessado={carregarDados} 
            />

            {!showManualForm && (
              <button onClick={abrirFormularioManual} className="w-full mb-4 px-4 py-2 border-2 border-dashed border-purple-300 rounded-lg text-purple-600 hover:bg-purple-50 text-sm flex items-center justify-center gap-2">
                <FileText className="w-4 h-4" /> Adicionar Recurso Manualmente
              </button>
            )}

            {showManualForm && (
              <div className="bg-white rounded-lg border p-4 mb-4">
                <div className="flex items-center justify-between mb-4"><h3 className="font-medium text-sm">Novo Recurso (Manual)</h3><button onClick={() => { setShowManualForm(false); setGuiaAssociadaSelecionada(null) }} className="p-1 hover:bg-gray-100 rounded"><X className="w-4 h-4" /></button></div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-3 border border-blue-200">
                    <label className="block text-xs font-medium mb-2 text-blue-800">📋 Selecione uma Glosa para preenchimento automático</label>
                    <select value={formData.glosa_id || ''} onChange={(e) => handleGlosaSelect(e.target.value)} className="w-full px-3 py-1.5 border rounded-lg text-sm bg-white">
                      <option value="">Selecione uma glosa</option>
                      {glosasDisponiveis.map((glosa) => (<option key={glosa.id} value={glosa.id}>{glosa.codigo_glosa} - {glosa.descricao?.substring(0, 40)} - R$ {glosa.valor?.toLocaleString('pt-BR')}</option>))}
                    </select>
                    <p className="text-xs text-blue-600 mt-1">Os campos abaixo serão preenchidos automaticamente com os dados da glosa e guia associada.</p>
                  </div>

                  {/* Restante do formulário manual... (mantido igual) */}
                  <div className="border rounded-lg p-3 bg-gray-50"><h4 className="font-medium text-xs mb-3 flex items-center gap-2 text-gray-700"><FileCode className="w-4 h-4" />Dados da Transação</h4>
                    <div className="grid grid-cols-2 gap-3">
                      <div><label className="block text-xs font-medium mb-1">Código Prestador</label><input type="text" value={formData.codigo_prestador || ''} onChange={(e) => setFormData({...formData, codigo_prestador: e.target.value})} className="w-full px-3 py-1.5 border rounded-lg text-sm" /></div>
                      <div><label className="block text-xs font-medium mb-1">Registro ANS</label><input type="text" value={formData.registro_ans || ''} onChange={(e) => setFormData({...formData, registro_ans: e.target.value})} className="w-full px-3 py-1.5 border rounded-lg text-sm" /></div>
                      <div><label className="block text-xs font-medium mb-1">Data Registro</label><input type="date" value={formData.data_registro || ''} onChange={(e) => setFormData({...formData, data_registro: e.target.value})} className="w-full px-3 py-1.5 border rounded-lg text-sm" /></div>
                      <div><label className="block text-xs font-medium mb-1">Hora Registro</label><input type="time" value={formData.hora_registro || ''} onChange={(e) => setFormData({...formData, hora_registro: e.target.value})} className="w-full px-3 py-1.5 border rounded-lg text-sm" /></div>
                      <div><label className="block text-xs font-medium mb-1">Sequencial Transação</label><input type="text" value={formData.sequencial_transacao || ''} onChange={(e) => setFormData({...formData, sequencial_transacao: e.target.value})} className="w-full px-3 py-1.5 border rounded-lg text-sm" /></div>
                    </div>
                  </div>

                  <div className="border rounded-lg p-3 bg-blue-50"><h4 className="font-medium text-xs mb-3 flex items-center gap-2 text-blue-700"><Receipt className="w-4 h-4" />Guia de Recurso</h4>
                    <div className="grid grid-cols-2 gap-3">
                      <div><label className="block text-xs font-medium mb-1">Nº Guia Recurso Prestador</label><input type="text" value={formData.numero_guia_rec_glosa_prestador || ''} onChange={(e) => setFormData({...formData, numero_guia_rec_glosa_prestador: e.target.value})} className="w-full px-3 py-1.5 border rounded-lg text-sm bg-white" /></div>
                      <div><label className="block text-xs font-medium mb-1">Nº Guia Recurso Operadora</label><input type="text" value={formData.numero_guia_rec_glosa_operadora || ''} onChange={(e) => setFormData({...formData, numero_guia_rec_glosa_operadora: e.target.value})} className="w-full px-3 py-1.5 border rounded-lg text-sm bg-white" /></div>
                      <div><label className="block text-xs font-medium mb-1">Nome Operadora</label><input type="text" value={formData.nome_operadora || conciliacao?.convenios?.nome || ''} onChange={(e) => setFormData({...formData, nome_operadora: e.target.value})} className="w-full px-3 py-1.5 border rounded-lg text-sm bg-white" /></div>
                      <div><label className="block text-xs font-medium mb-1">Nº Lote</label><input type="text" value={formData.numero_lote || conciliacao?.numero_lote || ''} onChange={(e) => setFormData({...formData, numero_lote: e.target.value})} className="w-full px-3 py-1.5 border rounded-lg text-sm bg-white" /></div>
                      <div><label className="block text-xs font-medium mb-1">Número Protocolo *</label><input type="text" value={formData.numero_protocolo || ''} onChange={(e) => setFormData({...formData, numero_protocolo: e.target.value})} className="w-full px-3 py-1.5 border rounded-lg text-sm bg-white" required /></div>
                      <div><label className="block text-xs font-medium mb-1">Data Recurso *</label><input type="date" value={formData.data_recurso || formData.data_abertura || ''} onChange={(e) => setFormData({...formData, data_recurso: e.target.value, data_abertura: e.target.value})} className="w-full px-3 py-1.5 border rounded-lg text-sm bg-white" required /></div>
                      <div><label className="block text-xs font-medium mb-1">Objeto Recurso</label><select value={formData.objeto_recurso || ''} onChange={(e) => setFormData({...formData, objeto_recurso: e.target.value})} className="w-full px-3 py-1.5 border rounded-lg text-sm bg-white"><option value="">Selecione</option><option value="1">1 - Recurso de Glosa</option><option value="2">2 - Recurso Administrativo</option></select></div>
                      <div><label className="block text-xs font-medium mb-1">Código Prestador Operadora</label><input type="text" value={formData.codigo_prestador_operadora || ''} onChange={(e) => setFormData({...formData, codigo_prestador_operadora: e.target.value})} className="w-full px-3 py-1.5 border rounded-lg text-sm bg-white" /></div>
                    </div>
                  </div>

                  <div className="border rounded-lg p-3 bg-green-50"><h4 className="font-medium text-xs mb-3 flex items-center gap-2 text-green-700"><FileText className="w-4 h-4" />Guia Origem (Item Recursado)</h4>
                    <div className="grid grid-cols-2 gap-3">
                      <div><label className="block text-xs font-medium mb-1">Número Guia Origem *</label><input type="text" value={formData.numero_guia_origem || ''} onChange={(e) => setFormData({...formData, numero_guia_origem: e.target.value})} className="w-full px-3 py-1.5 border rounded-lg text-sm bg-white" required /></div>
                      <div><label className="block text-xs font-medium mb-1">Número Guia Operadora</label><input type="text" value={formData.numero_guia_operadora || ''} onChange={(e) => setFormData({...formData, numero_guia_operadora: e.target.value})} className="w-full px-3 py-1.5 border rounded-lg text-sm bg-white" /></div>
                      <div><label className="block text-xs font-medium mb-1">Senha *</label><input type="text" value={formData.senha || ''} onChange={(e) => setFormData({...formData, senha: e.target.value})} className="w-full px-3 py-1.5 border rounded-lg text-sm bg-white" required /></div>
                      <div><label className="block text-xs font-medium mb-1">Sequencial Item</label><input type="text" value={formData.sequencial_item || ''} onChange={(e) => setFormData({...formData, sequencial_item: e.target.value})} className="w-full px-3 py-1.5 border rounded-lg text-sm bg-white" /></div>
                      <div><label className="block text-xs font-medium mb-1">Data Início</label><input type="date" value={formData.data_inicio || ''} onChange={(e) => setFormData({...formData, data_inicio: e.target.value})} className="w-full px-3 py-1.5 border rounded-lg text-sm bg-white" /></div>
                      <div><label className="block text-xs font-medium mb-1">Código Glosa *</label><input type="text" value={formData.cod_glosa || ''} onChange={(e) => setFormData({...formData, cod_glosa: e.target.value})} className="w-full px-3 py-1.5 border rounded-lg text-sm bg-white" required /></div>
                    </div>
                  </div>

                  <div className="border rounded-lg p-3 bg-purple-50"><h4 className="font-medium text-xs mb-3 flex items-center gap-2 text-purple-700"><Package className="w-4 h-4" />Procedimento</h4>
                    <div className="grid grid-cols-2 gap-3">
                      <div><label className="block text-xs font-medium mb-1">Código Tabela</label><input type="text" value={formData.codigo_tabela || ''} onChange={(e) => setFormData({...formData, codigo_tabela: e.target.value})} className="w-full px-3 py-1.5 border rounded-lg text-sm bg-white" /></div>
                      <div><label className="block text-xs font-medium mb-1">Código Procedimento</label><input type="text" value={formData.codigo_procedimento || ''} onChange={(e) => setFormData({...formData, codigo_procedimento: e.target.value})} className="w-full px-3 py-1.5 border rounded-lg text-sm bg-white" /></div>
                      <div className="col-span-2"><label className="block text-xs font-medium mb-1">Descrição Procedimento *</label><input type="text" value={formData.descricao_procedimento || ''} onChange={(e) => setFormData({...formData, descricao_procedimento: e.target.value})} className="w-full px-3 py-1.5 border rounded-lg text-sm bg-white" required /></div>
                    </div>
                  </div>

                  <div className="border rounded-lg p-3 bg-yellow-50"><h4 className="font-medium text-xs mb-3 flex items-center gap-2 text-yellow-700"><DollarSign className="w-4 h-4" />Valores e Justificativa</h4>
                    <div className="space-y-3">
                      <div><label className="block text-xs font-medium mb-1">Valor Recursado *</label><div className="relative"><DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" /><input type="number" step="0.01" min="0" value={formData.valor_solicitado || formData.valor_recursado || ''} onChange={(e) => setFormData({...formData, valor_solicitado: e.target.value, valor_recursado: e.target.value})} className="w-full pl-9 pr-3 py-1.5 border rounded-lg text-sm bg-white" required /></div></div>
                      <div><label className="block text-xs font-medium mb-1">Valor Total Recursado (Geral)</label><div className="relative"><DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" /><input type="number" step="0.01" min="0" value={formData.valor_total_recursado || ''} onChange={(e) => setFormData({...formData, valor_total_recursado: e.target.value})} className="w-full pl-9 pr-3 py-1.5 border rounded-lg text-sm bg-white" /></div></div>
                      <div><label className="block text-xs font-medium mb-1">Justificativa *</label><textarea rows={4} value={formData.justificativa || ''} onChange={(e) => setFormData({...formData, justificativa: e.target.value})} className="w-full px-3 py-1.5 border rounded-lg text-sm bg-white resize-none" required /></div>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t">
                    <button type="button" onClick={() => { setShowManualForm(false); setGuiaAssociadaSelecionada(null) }} className="px-3 py-1.5 border rounded-lg text-sm hover:bg-gray-50">Cancelar</button>
                    <button type="submit" disabled={saving} className="px-4 py-1.5 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 text-sm flex items-center gap-1.5"><Save className="w-4 h-4" />{saving ? 'Salvando...' : 'Registrar Recurso'}</button>
                  </div>
                </form>
              </div>
            )}

            <BatchRecursoModule
              glosas={glosasDisponiveis}
              conciliacao={conciliacao}
              onSubmit={handleSalvarRecursosLote}
              submitting={saving}
            />

            <div className="bg-white rounded-lg border">
              <div className="px-4 py-2.5 border-b bg-gray-50 flex justify-between items-center">
                <h3 className="font-medium text-sm">Recursos Registrados ({recursosExistentes.length})</h3>
                {guiasUtilizadas.length > 0 && (
                  <span className="text-xs text-green-600 bg-green-50 px-2 py-1 rounded-full">
                    {guiasUtilizadas.length} guia(s) utilizadas
                  </span>
                )}
              </div>
              <div className="divide-y max-h-80 overflow-y-auto">
                {recursosExistentes.length === 0 ? <p className="p-6 text-center text-gray-500 text-sm">Nenhum recurso registrado</p> : recursosExistentes.map((recurso) => (
                  <div key={recurso.id} className="p-3 hover:bg-gray-50">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <p className="font-medium text-sm">{recurso.glosas?.descricao || 'N/A'}</p>
                        <p className="text-xs text-gray-500">Protocolo: {recurso.numero_protocolo || 'N/A'}</p>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span className={`px-2 py-0.5 rounded-full text-xs ${recurso.status==='aberto'?'bg-yellow-100 text-yellow-700':recurso.status==='deferido'?'bg-green-100 text-green-700':'bg-gray-100 text-gray-700'}`}>{recurso.status}</span>
                          {recurso.metadata?.origem === 'XML_RECURSO_GLOSA' && <span className="text-xs text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded"><FileCode className="w-3 h-3 inline mr-1" />Importado por XML</span>}
                          {recurso.metadata?.origem === 'MANUAL' && <span className="text-xs text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded"><FileText className="w-3 h-3 inline mr-1" />Manual</span>}
                          {recurso.metadata?.guia_encontrada && (
                            <span className="text-xs text-green-600 bg-green-50 px-1.5 py-0.5 rounded">
                              <LinkIcon className="w-3 h-3 inline mr-1" />
                              Guia vinculada
                            </span>
                          )}
                        </div>
                        {recurso.metadata?.numero_guia_origem && (
                          <div className="mt-2 text-xs text-gray-600 bg-gray-50 p-2 rounded">
                            <p>Guia Origem: {recurso.metadata.numero_guia_origem}</p>
                            <p>Senha: {recurso.metadata.senha}</p>
                            <p className="truncate">Procedimento: {recurso.metadata.descricao_procedimento}</p>
                          </div>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-purple-600">R$ {recurso.valor_solicitado?.toLocaleString('pt-BR')}</p>
                        {recurso.valor_deferido > 0 && <p className="text-xs text-green-600">Deferido: R$ {recurso.valor_deferido?.toLocaleString('pt-BR')}</p>}
                        {recurso.status === 'aberto' && (
                          <button onClick={() => confirmarExcluirRecurso(recurso)} className="mt-2 text-xs text-red-600 hover:text-red-700 flex items-center gap-1 ml-auto" title="Excluir recurso">
                            <Trash2 className="w-3.5 h-3.5" />Excluir
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {recursosExistentes.length > 0 && (
                <div className="px-4 py-2.5 border-t bg-gray-50 flex justify-between">
                  <span className="font-medium text-sm">Total em Recursos</span>
                  <span className="font-bold text-purple-600">R$ {recursosExistentes.reduce((sum, r) => sum + (r.valor_solicitado || 0), 0).toLocaleString('pt-BR')}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-1 bg-gray-50">
          <div className="p-4">
            <div className="bg-white rounded-lg border p-4">
              <h3 className="font-medium text-sm mb-3 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-purple-600" />
                Glosas Disponíveis ({glosasDisponiveis.length})
              </h3>
              <p className="text-xs text-gray-500 mb-3">Apenas glosas sem recurso vinculado aparecem aqui</p>
              <div className="space-y-3 max-h-[calc(100vh-200px)] overflow-y-auto">
                {glosasDisponiveis.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-sm text-gray-500">Nenhuma glosa disponível para recurso</p>
                    <p className="text-xs text-gray-400 mt-1">Glosas já com recurso ou guias utilizadas não aparecem aqui</p>
                  </div>
                ) : glosasDisponiveis.map((glosa) => (
                  <div key={glosa.id} className="p-3 bg-gray-50 rounded-lg border">
                    <p className="font-medium text-sm">{glosa.descricao}</p>
                    <p className="text-xs text-gray-500">Cód: {glosa.codigo_glosa}</p>
                    {glosa.motivo && <p className="text-xs text-gray-600 mt-1 line-clamp-2">{glosa.motivo}</p>}
                    <p className="text-sm font-bold text-red-600 mt-2">R$ {glosa.valor?.toLocaleString('pt-BR')}</p>
                    <DetalhesGuiaAssociada glosa={glosa} onGuiaUtilizada={carregarDados} />
                    <button 
                      onClick={() => { setShowManualForm(true); handleGlosaSelect(glosa.id) }} 
                      className="mt-3 w-full px-3 py-1.5 bg-purple-100 text-purple-700 rounded-lg hover:bg-purple-200 text-xs font-medium"
                    >
                      Selecionar para recurso
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-4 flex justify-end">
              <Link to="/conciliacao" className="px-4 py-2 border rounded-lg hover:bg-gray-50 text-sm">Voltar para Conciliações</Link>
            </div>
          </div>
        </div>
      </div>

      {/* Modal de Confirmação de Exclusão */}
      {showDeleteModal && recursoParaExcluir && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4">
            <div className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-3 bg-red-100 rounded-full"><Trash2 className="w-6 h-6 text-red-600" /></div>
                <div><h3 className="text-lg font-bold text-gray-900">Excluir Recurso</h3><p className="text-sm text-gray-500">Esta ação não pode ser desfeita</p></div>
              </div>
              <div className="bg-gray-50 rounded-lg p-4 mb-4">
                <p className="text-sm text-gray-700 mb-2"><strong>Protocolo:</strong> {recursoParaExcluir.numero_protocolo || 'N/A'}</p>
                <p className="text-sm text-gray-700 mb-2"><strong>Valor:</strong> <span className="text-purple-600 font-bold">R$ {recursoParaExcluir.valor_solicitado?.toLocaleString('pt-BR')}</span></p>
                {recursoParaExcluir.glosas?.descricao && <p className="text-sm text-gray-700"><strong>Glosa:</strong> {recursoParaExcluir.glosas.descricao}</p>}
              </div>
              <p className="text-sm text-gray-600 mb-4">Tem certeza que deseja excluir este recurso? O valor será subtraído do total de recursos da conciliação.</p>
              <div className="flex justify-end gap-2">
                <button onClick={() => { setShowDeleteModal(false); setRecursoParaExcluir(null) }} className="px-4 py-2 border rounded-lg hover:bg-gray-50 text-sm">Cancelar</button>
                <button onClick={handleExcluirRecurso} className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm flex items-center gap-1.5"><Trash2 className="w-4 h-4" />Sim, Excluir</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
