import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { 
  Plus, DollarSign, AlertCircle, Paperclip, Eye, Trash2, 
  ChevronDown, ChevronRight, Image, File, FileCode, ArrowLeft,
  X, CheckCircle, Upload, Hash, FileText, Loader, FileUp, Check, 
  AlertTriangle, List, ExternalLink, Database, Search, Info,
  Calendar, Building2, CreditCard, User, Phone, Mail, MapPin,
  Clock, FileWarning, Receipt, ClipboardList, Stethoscope, Pill,
  Activity, Heart, Shield, Truck, Package, Settings, HelpCircle
} from 'lucide-react'

const UploadAnexo = ({ conciliacaoId, categoria, onUploaded, tenantId }) => {
  const [uploading, setUploading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [descricao, setDescricao] = useState('')

  const handleFileSelect = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setUploading(true)
    try {
      const fileName = `${tenantId}/${categoria}/${Date.now()}_${file.name}`
      const { error } = await supabase.storage.from('anexos').upload(fileName, file)
      if (error) throw error
      const { data: { publicUrl } } = supabase.storage.from('anexos').getPublicUrl(fileName)
      await supabase.from('anexos').insert({ 
        tenant_id: tenantId, 
        conciliacao_id: conciliacaoId, 
        categoria, 
        nome: file.name, 
        descricao, 
        url: publicUrl, 
        tipo: file.type, 
        tamanho: file.size 
      })
      setDescricao('')
      setShowForm(false)
      onUploaded()
    } catch (error) { 
      console.error('Erro ao enviar:', error)
      alert('Erro ao enviar arquivo') 
    } finally { 
      setUploading(false) 
    }
  }

  return (
    <div>
      {!showForm ? (
        <button onClick={() => setShowForm(true)} className="flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-700">
          <Plus className="w-3.5 h-3.5" /> Adicionar anexo
        </button>
      ) : (
        <div className="border rounded-lg p-3 bg-gray-50">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium">Novo Anexo</span>
            <button onClick={() => setShowForm(false)}><X className="w-3.5 h-3.5" /></button>
          </div>
          <input type="text" placeholder="Descrição" value={descricao} onChange={(e) => setDescricao(e.target.value)} className="w-full px-2.5 py-1.5 border rounded-lg mb-2 text-xs" />
          <div className="flex items-center gap-2">
            <input type="file" onChange={handleFileSelect} className="hidden" id={`upload-${Date.now()}`} />
            <label htmlFor={`upload-${Date.now()}`} className="flex-1 px-3 py-1.5 border-2 border-dashed border-gray-300 rounded-lg text-center cursor-pointer text-xs">
              <Upload className="w-3.5 h-3.5 inline mr-1" /> {uploading ? 'Enviando...' : 'Selecionar'}
            </label>
          </div>
        </div>
      )}
    </div>
  )
}

const SecaoAnexos = ({ titulo, categoria, anexos, conciliacaoId, tenantId, onRefresh }) => {
  const [expanded, setExpanded] = useState(true)
  const anexosFiltrados = anexos.filter(a => a.categoria === categoria)
  
  return (
    <div className="border rounded-lg overflow-hidden bg-white">
      <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center justify-between px-4 py-2.5 bg-gray-50 hover:bg-gray-100">
        <div className="flex items-center gap-2">
          <Paperclip className="w-4 h-4 text-gray-500" />
          <span className="font-medium text-sm">{titulo}</span>
          {anexosFiltrados.length > 0 && (
            <span className="px-1.5 py-0.5 bg-blue-100 text-blue-700 text-xs rounded-full">{anexosFiltrados.length}</span>
          )}
        </div>
        {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
      </button>
      {expanded && (
        <div className="p-4">
          {anexosFiltrados.length === 0 ? (
            <div className="text-center py-6">
              <Paperclip className="w-8 h-8 text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-500">Nenhum anexo</p>
            </div>
          ) : (
            <div className="space-y-2 mb-4 max-h-64 overflow-y-auto">
              {anexosFiltrados.map((anexo) => (
                <div key={anexo.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="p-2 bg-gray-100 rounded">
                      {anexo.tipo?.includes('image') ? <Image className="w-4 h-4 text-blue-600" /> : 
                       anexo.tipo?.includes('pdf') ? <File className="w-4 h-4 text-red-600" /> : 
                       <FileCode className="w-4 h-4 text-purple-600" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{anexo.nome}</p>
                      <p className="text-xs text-gray-400">{new Date(anexo.created_at).toLocaleDateString('pt-BR')}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => window.open(anexo.url, '_blank')} className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded">
                      <Eye className="w-4 h-4" />
                    </button>
                    <button onClick={async () => { 
                      if (confirm('Excluir este anexo?')) { 
                        await supabase.from('anexos').delete().eq('id', anexo.id)
                        onRefresh() 
                      } 
                    }} className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <UploadAnexo conciliacaoId={conciliacaoId} categoria={categoria} tenantId={tenantId} onUploaded={onRefresh} />
        </div>
      )}
    </div>
  )
}

const UploadXMLGlosas = ({ conciliacaoId, tenantId, conciliacao, onProcessado, valorDisponivel }) => {
  const [uploading, setUploading] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [preview, setPreview] = useState(null)
  const [glosasEncontradas, setGlosasEncontradas] = useState([])
  const [guiasCompletas, setGuiasCompletas] = useState([])
  const [showPreview, setShowPreview] = useState(false)
  const fileInputRef = useRef(null)

  const buscarDescricaoGlosa = async (codigoGlosa) => {
    if (!codigoGlosa) return null
    
    try {
      const { data, error } = await supabase
        .rpc('buscar_descricao_glosa', { codigo_glosa: codigoGlosa })
      
      if (error) throw error
      return data
    } catch (error) {
      console.error('Erro ao buscar descrição da glosa:', error)
      return null
    }
  }

  const parseXMLTISS = async (xmlText) => {
    const parser = new DOMParser()
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml')
    
    const parserError = xmlDoc.querySelector('parsererror')
    if (parserError) throw new Error('XML inválido ou mal formatado')
  
    // Função auxiliar para buscar elementos com namespace
    const getElementText = (element, tagName) => {
      if (!element) return ''
      
      // Tenta encontrar o elemento independente do namespace
      let found = null
      
      // Procura por tag com namespace (ans:tag)
      found = element.getElementsByTagName(`ans:${tagName}`)[0]
      if (found) return found.textContent || ''
      
      // Procura por tag sem namespace
      found = element.getElementsByTagName(tagName)[0]
      if (found) return found.textContent || ''
      
      // Procura por qualquer tag com o nome local (em qualquer namespace)
      const allElements = element.getElementsByTagName('*')
      for (let i = 0; i < allElements.length; i++) {
        if (allElements[i].localName === tagName) {
          return allElements[i].textContent || ''
        }
      }
      
      return ''
    }
  
    // Função para buscar múltiplos elementos
    const getElements = (element, tagName) => {
      if (!element) return []
      
      let result = []
      
      // Tenta por namespace ans:
      let elements = element.getElementsByTagName(`ans:${tagName}`)
      if (elements.length > 0) return Array.from(elements)
      
      // Tenta sem namespace
      elements = element.getElementsByTagName(tagName)
      if (elements.length > 0) return Array.from(elements)
      
      // Procura por localName
      const allElements = element.getElementsByTagName('*')
      for (let i = 0; i < allElements.length; i++) {
        if (allElements[i].localName === tagName) {
          result.push(allElements[i])
        }
      }
      
      return result
    }
  
    // Função recursiva para buscar elementos aninhados
    const findNestedElement = (element, tagName) => {
      if (!element) return null
      
      // Busca direta
      let found = getElements(element, tagName)[0]
      if (found) return found
      
      // Busca em filhos
      const children = element.childNodes
      for (let i = 0; i < children.length; i++) {
        if (children[i].nodeType === 1) { // Element node
          found = findNestedElement(children[i], tagName)
          if (found) return found
        }
      }
      
      return null
    }
  
    // Cabeçalho do Demonstrativo
    const cabecalhoDemonstrativo = getElements(xmlDoc, 'cabecalhoDemonstrativo')[0] || xmlDoc
    const registroANS = getElementText(cabecalhoDemonstrativo, 'registroANS')
    const numeroDemonstrativo = getElementText(cabecalhoDemonstrativo, 'numeroDemonstrativo')
    const nomeOperadora = getElementText(cabecalhoDemonstrativo, 'nomeOperadora')
    const cnpjOperadora = getElementText(cabecalhoDemonstrativo, 'numeroCNPJ')
    const dataEmissao = getElementText(cabecalhoDemonstrativo, 'dataEmissao')
    
    // Dados do Protocolo
    const dadosProtocolo = getElements(xmlDoc, 'dadosProtocolo')[0] || xmlDoc
    const numeroLotePrestador = getElementText(dadosProtocolo, 'numeroLotePrestador')
    const numeroProtocolo = getElementText(dadosProtocolo, 'numeroProtocolo')
    const dataProtocolo = getElementText(dadosProtocolo, 'dataProtocolo')
    const situacaoProtocolo = getElementText(dadosProtocolo, 'situacaoProtocolo')
    
    const valorInformadoProtocolo = parseFloat(getElementText(dadosProtocolo, 'valorInformadoProtocolo') || '0')
    const valorProcessadoProtocolo = parseFloat(getElementText(dadosProtocolo, 'valorProcessadoProtocolo') || '0')
    const valorLiberadoProtocolo = parseFloat(getElementText(dadosProtocolo, 'valorLiberadoProtocolo') || '0')
    const valorGlosaProtocolo = parseFloat(getElementText(dadosProtocolo, 'valorGlosaProtocolo') || '0')
    
    // Valores Gerais
    const valorInformadoGeral = parseFloat(getElementText(xmlDoc, 'valorInformadoGeral') || '0')
    const valorProcessadoGeral = parseFloat(getElementText(xmlDoc, 'valorProcessadoGeral') || '0')
    const valorLiberadoGeral = parseFloat(getElementText(xmlDoc, 'valorLiberadoGeral') || '0')
    const valorGlosaGeral = parseFloat(getElementText(xmlDoc, 'valorGlosaGeral') || '0')
    
    // Relação de Guias
    const guias = getElements(xmlDoc, 'relacaoGuias')
    const glosas = []
    const guiasCompletas = []
    
    for (const guia of guias) {
      // Dados básicos da guia
      const numeroGuiaPrestador = getElementText(guia, 'numeroGuiaPrestador')
      const numeroGuiaOperadora = getElementText(guia, 'numeroGuiaOperadora')
      const senha = getElementText(guia, 'senha')
      const numeroCarteira = getElementText(guia, 'numeroCarteira')
      const dataInicioFat = getElementText(guia, 'dataInicioFat')
      const situacaoGuia = getElementText(guia, 'situacaoGuia')
      const valorInformadoGuia = parseFloat(getElementText(guia, 'valorInformadoGuia') || '0')
      const valorProcessadoGuia = parseFloat(getElementText(guia, 'valorProcessadoGuia') || '0')
      const valorLiberadoGuia = parseFloat(getElementText(guia, 'valorLiberadoGuia') || '0')
      const valorGlosaGuia = parseFloat(getElementText(guia, 'valorGlosaGuia') || '0')
      
      // Processar detalhes da guia (itens/procedimentos)
      const detalhesGuias = getElements(guia, 'detalhesGuia')
      const itensProcessados = []
      let glosaPorItem = 0
      const codigosGlosaPorItem = []
      
      for (const detalhe of detalhesGuias) {
        const sequencialItem = getElementText(detalhe, 'sequencialItem')
        const dataRealizacao = getElementText(detalhe, 'dataRealizacao')
        const valorInformado = parseFloat(getElementText(detalhe, 'valorInformado') || '0')
        const valorProcessado = parseFloat(getElementText(detalhe, 'valorProcessado') || '0')
        const valorLiberado = parseFloat(getElementText(detalhe, 'valorLiberado') || '0')
        const qtdExecutada = parseFloat(getElementText(detalhe, 'qtdExecutada') || '0')
        const grauParticipacao = getElementText(detalhe, 'grauParticipacao')
        
        // Dados do procedimento
        const procedimento = getElements(detalhe, 'procedimento')[0]
        const codigoTabela = getElementText(procedimento, 'codigoTabela')
        const codigoProcedimento = getElementText(procedimento, 'codigoProcedimento')
        const descricaoProcedimento = getElementText(procedimento, 'descricaoProcedimento')
        
        // Verificar glosa no item
        const relacaoGlosa = getElements(detalhe, 'relacaoGlosa')[0]
        let codigoGlosaItem = ''
        let valorGlosaItem = 0
        
        if (relacaoGlosa) {
          valorGlosaItem = parseFloat(getElementText(relacaoGlosa, 'valorGlosa') || '0')
          codigoGlosaItem = getElementText(relacaoGlosa, 'tipoGlosa') || getElementText(relacaoGlosa, 'codigoGlosa')
          
          if (codigoGlosaItem) {
            codigosGlosaPorItem.push(codigoGlosaItem)
            glosaPorItem += valorGlosaItem
          }
        }
        
        itensProcessados.push({
          sequencial_item: sequencialItem,
          data_realizacao: dataRealizacao,
          codigo_tabela: codigoTabela,
          codigo_procedimento: codigoProcedimento,
          descricao_procedimento: descricaoProcedimento,
          grau_participacao: grauParticipacao,
          quantidade: qtdExecutada,
          valor_informado: valorInformado,
          valor_processado: valorProcessado,
          valor_liberado: valorLiberado,
          valor_glosa: valorGlosaItem,
          codigo_glosa: codigoGlosaItem
        })
      }
      
      // Determinar código e descrição da glosa (prioridade: motivoGlosaGuia > relacaoGlosa da guia > glosas por item)
      let codigoGlosa = ''
      let descricaoGlosa = ''
      let motivoGlosa = ''
      
      // Primeiro tenta buscar em motivoGlosaGuia
      const motivoGlosaGuia = findNestedElement(guia, 'motivoGlosaGuia')
      if (motivoGlosaGuia) {
        codigoGlosa = getElementText(motivoGlosaGuia, 'codigoGlosa')
        descricaoGlosa = getElementText(motivoGlosaGuia, 'descricaoGlosa')
        motivoGlosa = descricaoGlosa
      }
      
      // Se não encontrou, tenta em relacaoGlosa da guia
      if (!codigoGlosa) {
        const relacaoGlosaGuia = findNestedElement(guia, 'relacaoGlosa')
        if (relacaoGlosaGuia) {
          codigoGlosa = getElementText(relacaoGlosaGuia, 'tipoGlosa') || getElementText(relacaoGlosaGuia, 'codigoGlosa')
          if (codigoGlosa) {
            const descricaoANS = await buscarDescricaoGlosa(codigoGlosa)
            if (descricaoANS) {
              descricaoGlosa = descricaoANS
              motivoGlosa = descricaoANS
            } else {
              descricaoGlosa = getElementText(relacaoGlosaGuia, 'descricaoGlosa')
              motivoGlosa = descricaoGlosa
            }
          }
        }
      }
      
      // Se ainda não tem código, pega dos itens
      if (!codigoGlosa && codigosGlosaPorItem.length > 0) {
        codigoGlosa = codigosGlosaPorItem[0]
        const descricaoANS = await buscarDescricaoGlosa(codigoGlosa)
        if (descricaoANS) {
          descricaoGlosa = descricaoANS
          motivoGlosa = descricaoANS
        }
      }
      
      const valorGlosaFinal = valorGlosaGuia || glosaPorItem
      
      const guiaCompleta = {
        numero_demonstrativo: numeroDemonstrativo,
        registro_ans: registroANS,
        nome_operadora: nomeOperadora,
        cnpj_operadora: cnpjOperadora,
        data_emissao: dataEmissao,
        numero_lote_prestador: numeroLotePrestador,
        numero_protocolo: numeroProtocolo,
        data_protocolo: dataProtocolo,
        situacao_protocolo: situacaoProtocolo,
        numero_guia_prestador: numeroGuiaPrestador,
        numero_guia_operadora: numeroGuiaOperadora,
        senha: senha,
        numero_carteira: numeroCarteira,
        data_inicio_fat: dataInicioFat,
        situacao_guia: situacaoGuia,
        valor_informado_guia: valorInformadoGuia,
        valor_processado_guia: valorProcessadoGuia,
        valor_liberado_guia: valorLiberadoGuia,
        valor_glosa_guia: valorGlosaFinal,
        codigo_glosa: codigoGlosa,
        descricao_glosa: descricaoGlosa,
        motivo_glosa: motivoGlosa,
        itens: itensProcessados,
        valor_informado_protocolo: valorInformadoProtocolo,
        valor_processado_protocolo: valorProcessadoProtocolo,
        valor_liberado_protocolo: valorLiberadoProtocolo,
        valor_glosa_protocolo: valorGlosaProtocolo,
        valor_informado_geral: valorInformadoGeral,
        valor_processado_geral: valorProcessadoGeral,
        valor_liberado_geral: valorLiberadoGeral,
        valor_glosa_geral: valorGlosaGeral
      }
      
      guiasCompletas.push(guiaCompleta)
      
      if (valorGlosaFinal > 0 || codigoGlosa) {
        glosas.push({
          ...guiaCompleta,
          valor: valorGlosaFinal
        })
      }
    }
    
    return {
      numeroDemonstrativo,
      nomeOperadora,
      dataEmissao,
      numeroProtocolo,
      glosas,
      guiasCompletas,
      totalGlosas: glosas.reduce((sum, g) => sum + (g.valor_glosa_guia || g.valor || 0), 0)
    }
  }

  const handleFileSelect = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    
    if (!file.name.toLowerCase().endsWith('.xml')) {
      alert('Por favor, selecione um arquivo XML válido')
      return
    }

    setUploading(true)
    try {
      const text = await file.text()
      const dados = await parseXMLTISS(text)
      setPreview(dados)
      setGlosasEncontradas(dados.glosas)
      setGuiasCompletas(dados.guiasCompletas)
      setShowPreview(true)
    } catch (error) {
      console.error('Erro ao processar XML:', error)
      alert(`Erro ao processar XML: ${error.message}`)
    } finally {
      setUploading(false)
    }
  }

  const handleConfirmarImportacao = async () => {
    if (!preview || glosasEncontradas.length === 0) {
      alert('Nenhuma glosa para importar')
      return
    }
  
    const tolerancia = 0.01
    if (preview.totalGlosas - valorDisponivel > tolerancia) {
      alert(`Valor total das glosas (R$ ${preview.totalGlosas.toFixed(2)}) excede o valor disponível (R$ ${valorDisponivel.toFixed(2)})`)
      return
    }
  
    setProcessing(true)
    try {
      let totalImportado = 0
      let glosasInseridas = 0
      let guiasImportadas = 0
      let guiasAtualizadas = 0
      let glosasAtualizadas = 0
      
      for (const guiaCompleta of guiasCompletas) {
        // 1. Verificar se a guia já existe
        const { data: guiaExistente, error: buscaError } = await supabase
          .from('guias_tiss')
          .select('id, valor_glosa_guia, status_conciliacao')
          .eq('conciliacao_id', conciliacaoId)
          .eq('numero_guia_prestador', guiaCompleta.numero_guia_prestador)
          .maybeSingle()
        
        if (buscaError) throw new Error(`Erro ao buscar guia: ${buscaError.message}`)
        
        let guiaInserida = guiaExistente
        
        // 2. Se a guia já existe, verificar se precisa atualizar
        if (guiaExistente) {
          const glosaExistente = guiaCompleta.valor_glosa_guia > 0
          
          // Verificar se o valor da glosa mudou (tolerância de 0.01)
          const valorDifere = Math.abs(guiaExistente.valor_glosa_guia - guiaCompleta.valor_glosa_guia) > tolerancia
          
          if (valorDifere) {
            // Atualizar o valor da glosa na guia existente
            const { error: updateGuiaError } = await supabase
              .from('guias_tiss')
              .update({
                valor_glosa_guia: guiaCompleta.valor_glosa_guia,
                valor_processado_guia: guiaCompleta.valor_processado_guia,
                valor_liberado_guia: guiaCompleta.valor_liberado_guia,
                situacao_guia: guiaCompleta.situacao_guia,
                codigo_glosa: guiaCompleta.codigo_glosa,
                descricao_glosa: guiaCompleta.descricao_glosa,
                motivo_glosa: guiaCompleta.motivo_glosa,
                status_conciliacao: glosaExistente ? 'com_glosa' : 'pendente',
                updated_at: new Date(),
                itens: guiaCompleta.itens
              })
              .eq('id', guiaExistente.id)
            
            if (updateGuiaError) throw new Error(`Erro ao atualizar guia: ${updateGuiaError.message}`)
            guiasAtualizadas++
          }
          
          // 3. Verificar se já existe glosa para esta guia
          const { data: glosaExistenteData, error: buscaGlosaError } = await supabase
            .from('glosas')
            .select('id, valor, codigo_glosa')
            .eq('conciliacao_id', conciliacaoId)
            .eq('guia_tiss_id', guiaExistente.id)
            .maybeSingle()
          
          if (buscaGlosaError && !buscaGlosaError.message.includes('no rows')) {
            throw new Error(`Erro ao buscar glosa: ${buscaGlosaError.message}`)
          }
          
          // 4. Se tem glosa na importação
          if (guiaCompleta.valor_glosa_guia > 0) {
            if (glosaExistenteData) {
              // Glosa já existe - verificar se precisa atualizar
              const valorDifereGlosa = Math.abs(glosaExistenteData.valor - guiaCompleta.valor_glosa_guia) > tolerancia
              const codigoDifere = glosaExistenteData.codigo_glosa !== guiaCompleta.codigo_glosa
              
              if (valorDifereGlosa || codigoDifere) {
                // Atualizar glosa existente
                const { error: updateGlosaError } = await supabase
                  .from('glosas')
                  .update({
                    valor: guiaCompleta.valor_glosa_guia,
                    codigo_glosa: String(guiaCompleta.codigo_glosa || 'N/A').substring(0, 50),
                    descricao: String(guiaCompleta.descricao_glosa || `Glosa na guia ${guiaCompleta.numero_guia_prestador}`).substring(0, 255),
                    motivo: (guiaCompleta.motivo_glosa || '').substring(0, 500),
                    updated_at: new Date(),
                    metadata: {
                      ...glosaExistenteData.metadata,
                      atualizado_em: new Date().toISOString(),
                      valor_anterior: glosaExistenteData.valor,
                      codigo_anterior: glosaExistenteData.codigo_glosa
                    }
                  })
                  .eq('id', glosaExistenteData.id)
                
                if (updateGlosaError) throw new Error(`Erro ao atualizar glosa: ${updateGlosaError.message}`)
                glosasAtualizadas++
              }
            } else {
              // Glosa não existe - criar nova
              const glosaData = {
                tenant_id: tenantId,
                conciliacao_id: conciliacaoId,
                unidade_id: conciliacao?.unidade_id || null,
                convenio_id: conciliacao?.convenio_id || null,
                guia_tiss_id: guiaExistente.id,
                codigo_glosa: String(guiaCompleta.codigo_glosa || 'N/A').substring(0, 50),
                descricao: String(guiaCompleta.descricao_glosa || `Glosa na guia ${guiaCompleta.numero_guia_prestador}`).substring(0, 255),
                motivo: (guiaCompleta.motivo_glosa || '').substring(0, 500),
                valor: guiaCompleta.valor_glosa_guia,
                status: 'pendente',
                data_identificacao: new Date().toISOString().split('T')[0],
                possui_recurso: false,
                metadata: {
                  origem: 'importacao_xml',
                  protocolo: preview.numeroProtocolo,
                  codigo_ans: guiaCompleta.codigo_glosa,
                  numero_guia: guiaCompleta.numero_guia_prestador,
                  senha: guiaCompleta.senha,
                  numero_carteira: guiaCompleta.numero_carteira,
                  itens: guiaCompleta.itens,
                  data_importacao: new Date().toISOString()
                }
              }
              
              const { error: glosaError } = await supabase.from('glosas').insert(glosaData)
              if (glosaError) throw new Error(`Erro ao inserir glosa: ${glosaError.message}`)
              glosasInseridas++
            }
            
            totalImportado += guiaCompleta.valor_glosa_guia
          } else if (glosaExistenteData && guiaCompleta.valor_glosa_guia === 0) {
            // Se a importação não tem glosa mas existe glosa no sistema, remover a glosa?
            // Opcional: perguntar ao usuário ou apenas ignorar
            console.log(`Guia ${guiaCompleta.numero_guia_prestador} não tem glosa na importação, mas existe glosa no sistema`)
          }
          
        } else {
          // 5. Guia não existe - criar nova guia e glosa
          const guiaData = {
            conciliacao_id: conciliacaoId,
            tenant_id: tenantId,
            unidade_id: conciliacao?.unidade_id || null,
            convenio_id: conciliacao?.convenio_id || null,
            numero_demonstrativo: guiaCompleta.numero_demonstrativo,
            registro_ans: guiaCompleta.registro_ans,
            nome_operadora: guiaCompleta.nome_operadora,
            cnpj_operadora: guiaCompleta.cnpj_operadora,
            data_emissao: guiaCompleta.data_emissao || null,
            numero_protocolo: guiaCompleta.numero_protocolo,
            data_protocolo: guiaCompleta.data_protocolo || null,
            situacao_protocolo: guiaCompleta.situacao_protocolo,
            numero_guia_prestador: guiaCompleta.numero_guia_prestador,
            numero_guia_operadora: guiaCompleta.numero_guia_operadora,
            senha: guiaCompleta.senha,
            numero_carteira: guiaCompleta.numero_carteira,
            data_inicio_fat: guiaCompleta.data_inicio_fat || null,
            situacao_guia: guiaCompleta.situacao_guia,
            valor_informado_guia: guiaCompleta.valor_informado_guia,
            valor_processado_guia: guiaCompleta.valor_processado_guia,
            valor_liberado_guia: guiaCompleta.valor_liberado_guia,
            valor_glosa_guia: guiaCompleta.valor_glosa_guia,
            codigo_glosa: guiaCompleta.codigo_glosa,
            descricao_glosa: guiaCompleta.descricao_glosa,
            motivo_glosa: guiaCompleta.motivo_glosa,
            status_conciliacao: guiaCompleta.valor_glosa_guia > 0 ? 'com_glosa' : 'pendente',
            created_at: new Date(),
            updated_at: new Date(),
            itens: guiaCompleta.itens
          }
          
          const { data: insertedGuia, error: guiaError } = await supabase
            .from('guias_tiss')
            .insert(guiaData)
            .select()
            .single()
          
          if (guiaError) throw new Error(`Erro ao inserir guia: ${guiaError.message}`)
          
          guiaInserida = insertedGuia
          guiasImportadas++
          
          // Criar glosa se houver valor
          if (guiaCompleta.valor_glosa_guia > 0 && guiaInserida) {
            const glosaData = {
              tenant_id: tenantId,
              conciliacao_id: conciliacaoId,
              unidade_id: conciliacao?.unidade_id || null,
              convenio_id: conciliacao?.convenio_id || null,
              guia_tiss_id: guiaInserida.id,
              codigo_glosa: String(guiaCompleta.codigo_glosa || 'N/A').substring(0, 50),
              descricao: String(guiaCompleta.descricao_glosa || `Glosa na guia ${guiaCompleta.numero_guia_prestador}`).substring(0, 255),
              motivo: (guiaCompleta.motivo_glosa || '').substring(0, 500),
              valor: guiaCompleta.valor_glosa_guia,
              status: 'pendente',
              data_identificacao: new Date().toISOString().split('T')[0],
              possui_recurso: false,
              metadata: {
                origem: 'importacao_xml',
                protocolo: preview.numeroProtocolo,
                codigo_ans: guiaCompleta.codigo_glosa,
                numero_guia: guiaCompleta.numero_guia_prestador,
                senha: guiaCompleta.senha,
                numero_carteira: guiaCompleta.numero_carteira,
                itens: guiaCompleta.itens,
                data_importacao: new Date().toISOString()
              }
            }
            
            const { error: glosaError } = await supabase.from('glosas').insert(glosaData)
            if (glosaError) throw new Error(`Erro ao inserir glosa: ${glosaError.message}`)
            glosasInseridas++
            totalImportado += guiaCompleta.valor_glosa_guia
          }
        }
      }
      
      // 6. Calcular novo total de glosas da conciliação
      // Buscar todas as glosas atuais para recalcular
      const { data: todasGlosas, error: somaError } = await supabase
        .from('glosas')
        .select('valor')
        .eq('conciliacao_id', conciliacaoId)
      
      if (somaError) throw new Error(`Erro ao buscar glosas: ${somaError.message}`)
      
      const novoTotalGlosas = todasGlosas.reduce((sum, g) => sum + (g.valor || 0), 0)
      
      // 7. Atualizar a conciliação
      await supabase
        .from('conciliacoes')
        .update({ 
          valor_glosa: novoTotalGlosas, 
          status: novoTotalGlosas > 0 ? 'pendente' : 'conciliado',
          updated_at: new Date()
        })
        .eq('id', conciliacaoId)
      
      // 8. Montar mensagem de resumo
      let mensagem = []
      if (guiasImportadas > 0) mensagem.push(`${guiasImportadas} guia(s) importada(s)`)
      if (guiasAtualizadas > 0) mensagem.push(`${guiasAtualizadas} guia(s) atualizada(s)`)
      if (glosasInseridas > 0) mensagem.push(`${glosasInseridas} glosa(s) inserida(s)`)
      if (glosasAtualizadas > 0) mensagem.push(`${glosasAtualizadas} glosa(s) atualizada(s)`)
      
      mensagem.push(`Total de glosas: R$ ${totalImportado.toFixed(2)}`)
      
      if (guiasImportadas === 0 && guiasAtualizadas === 0 && glosasInseridas === 0 && glosasAtualizadas === 0) {
        alert('Nenhuma alteração detectada. Todas as guias já estão atualizadas.')
      } else {
        alert(mensagem.join('\n'))
      }
      
      setShowPreview(false)
      setPreview(null)
      setGlosasEncontradas([])
      setGuiasCompletas([])
      if (fileInputRef.current) fileInputRef.current.value = ''
      onProcessado()
      
    } catch (error) {
      console.error('Erro:', error)
      alert(`Erro: ${error.message}`)
    } finally {
      setProcessing(false)
    }
  }

  const handleCancelarPreview = () => {
    setShowPreview(false)
    setPreview(null)
    setGlosasEncontradas([])
    setGuiasCompletas([])
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  return (
    <div className="mb-4">
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4">
        <div className="flex items-center gap-3 mb-3">
          <div className="p-2 bg-blue-100 rounded-lg">
            <Database className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <h3 className="font-medium text-gray-900">Importar XML TISS</h3>
            <p className="text-xs text-gray-600">Upload do Demonstrativo de Análise de Conta (Padrão ANS)</p>
            <p className="text-xs text-green-600 mt-1">✓ Busca automática da descrição das glosas pela Tabela 38 ANS</p>
            <p className="text-xs text-green-600">✓ Suporte a detalhes de guia e glosas por item</p>
          </div>
        </div>
        
        <input
          ref={fileInputRef}
          type="file"
          accept=".xml,text/xml,application/xml"
          onChange={handleFileSelect}
          className="hidden"
          id="xml-tiss-upload"
        />
        
        <label
          htmlFor="xml-tiss-upload"
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer text-sm"
        >
          <Upload className="w-4 h-4" />
          {uploading ? 'Processando...' : 'Selecionar XML TISS'}
        </label>
      </div>

      {showPreview && preview && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[85vh] overflow-hidden mx-4">
            <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50">
              <div>
                <h3 className="font-bold text-gray-900">Confirmar Importação</h3>
                <p className="text-sm text-gray-600">Demonstrativo: {preview.numeroDemonstrativo}</p>
              </div>
              <button onClick={handleCancelarPreview} className="p-1.5 hover:bg-white/50 rounded"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-4 overflow-y-auto max-h-[calc(85vh-120px)]">
              <div className="bg-gray-50 rounded-lg p-3 mb-4">
                <div className="grid grid-cols-3 gap-3 text-sm">
                  <div><span className="text-gray-500">Operadora:</span> <span className="font-medium">{preview.nomeOperadora}</span></div>
                  <div><span className="text-gray-500">Protocolo:</span> <span className="font-medium">{preview.numeroProtocolo}</span></div>
                  <div><span className="text-gray-500">Total Guias:</span> <span className="font-medium">{guiasCompletas.length}</span></div>
                  <div><span className="text-gray-500">Guias com Glosa:</span> <span className="font-medium">{glosasEncontradas.length}</span></div>
                  <div><span className="text-gray-500">Total Glosas:</span> <span className="font-bold text-red-600">R$ {preview.totalGlosas.toFixed(2)}</span></div>
                </div>
              </div>
              
              {glosasEncontradas.length > 0 && (
                <div className="mt-3 pt-3 border-t border-gray-200">
                  <p className="text-xs font-medium text-gray-700 mb-2">Glosas Detectadas (Tabela 38 ANS):</p>
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {glosasEncontradas.map((glosa, idx) => (
                      <div key={idx} className="text-xs p-2 bg-red-50 rounded border border-red-200">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <span className="font-mono font-bold text-red-700">Código: {glosa.codigo_glosa || 'N/A'}</span>
                            <p className="text-gray-700 mt-1">{glosa.descricao_glosa || glosa.motivo_glosa}</p>
                            <p className="text-gray-500 text-xs mt-1">Guia: {glosa.numero_guia_prestador} | Senha: {glosa.senha}</p>
                            {glosa.itens && glosa.itens.length > 0 && (
                              <p className="text-gray-400 text-xs mt-1">{glosa.itens.length} item(ns) na guia</p>
                            )}
                          </div>
                          <span className="font-bold text-red-600 ml-2">R$ {glosa.valor_glosa_guia.toFixed(2)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="p-4 border-t bg-gray-50 flex justify-end gap-2">
              <button onClick={handleCancelarPreview} className="px-4 py-2 border rounded-lg hover:bg-white text-sm">Cancelar</button>
              <button
                onClick={handleConfirmarImportacao}
                disabled={processing || (preview.totalGlosas - valorDisponivel > 0.01)}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center gap-2 text-sm"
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

export default function Glosas() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [conciliacao, setConciliacao] = useState(null)
  const [glosas, setGlosas] = useState([])
  const [guias, setGuias] = useState([])
  const [anexos, setAnexos] = useState([])
  const [buscarDescricao, setBuscarDescricao] = useState(false)
  const [descricaoEncontrada, setDescricaoEncontrada] = useState(null)
  const [showFormularioCompleto, setShowFormularioCompleto] = useState(false)
  
  const [formData, setFormData] = useState({
    numero_guia_prestador: '',
    numero_guia_operadora: '',
    senha: '',
    numero_carteira: '',
    data_atendimento: '',
    codigo_glosa: '',
    descricao: '',
    motivo: '',
    valor: '',
    procedimento: '',
    especialidade: '',
    profissional: '',
    observacoes: ''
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
      
      const { data: glos } = await supabase
        .from('glosas')
        .select('*')
        .eq('conciliacao_id', id)
        .order('created_at', { ascending: false })
      setGlosas(glos || [])
      
      const { data: guiasData } = await supabase
        .from('guias_tiss')
        .select('*')
        .eq('conciliacao_id', id)
        .order('created_at', { ascending: false })
      setGuias(guiasData || [])
      
      const { data: anex } = await supabase
        .from('anexos')
        .select('*')
        .eq('conciliacao_id', id)
        .order('created_at', { ascending: false })
      setAnexos(anex || [])
    } catch (error) { 
      console.error('Erro:', error) 
    } finally { 
      setLoading(false) 
    }
  }

  const buscarDescricaoGlosaOnline = async (codigo) => {
    if (!codigo || codigo.length < 2) {
      setDescricaoEncontrada(null)
      return null
    }
    
    setBuscarDescricao(true)
    try {
      const { data, error } = await supabase
        .rpc('buscar_descricao_glosa', { codigo_glosa: codigo })
      
      if (error) throw error
      
      if (data) {
        setDescricaoEncontrada(data)
        setFormData(prev => ({ ...prev, descricao: data }))
        return data
      } else {
        setDescricaoEncontrada(null)
        return null
      }
    } catch (error) {
      console.error('Erro ao buscar descrição:', error)
      setDescricaoEncontrada(null)
      return null
    } finally {
      setBuscarDescricao(false)
    }
  }

  const handleCodigoGlosaChange = async (e) => {
    const codigo = e.target.value
    setFormData({ ...formData, codigo_glosa: codigo })
    
    if (codigo && codigo.trim()) {
      await buscarDescricaoGlosaOnline(codigo.trim())
    } else {
      setDescricaoEncontrada(null)
    }
  }

  const handleAddGlosa = async (e) => {
    e.preventDefault()
    
    const valor = parseFloat(formData.valor)
    const valorDisponivelCalc = (conciliacao?.valor_cobrado || 0) - (conciliacao?.valor_pago || 0)
    
    if (isNaN(valor) || valor <= 0) {
      alert('Valor inválido')
      return
    }
    
    if (valor > valorDisponivelCalc) { 
      alert(`Valor excede o disponível (R$ ${valorDisponivelCalc.toFixed(2)})`)
      return 
    }
    
    if (!formData.codigo_glosa.trim()) {
      alert('Código da glosa é obrigatório')
      return
    }
    
    if (!formData.descricao.trim()) {
      alert('Descrição da glosa é obrigatória')
      return
    }
    
    if (!formData.numero_guia_prestador.trim()) {
      alert('Número da Guia é obrigatório')
      return
    }
    
    try {
      let guiaId = null
      const { data: guiaExistente } = await supabase
        .from('guias_tiss')
        .select('id')
        .eq('conciliacao_id', id)
        .eq('numero_guia_prestador', formData.numero_guia_prestador)
        .maybeSingle()
      
      if (guiaExistente) {
        guiaId = guiaExistente.id
      } else {
        const guiaData = {
          conciliacao_id: id,
          tenant_id: conciliacao.tenant_id,
          unidade_id: conciliacao.unidade_id,
          convenio_id: conciliacao.convenio_id || null,
          numero_guia_prestador: formData.numero_guia_prestador,
          numero_guia_operadora: formData.numero_guia_operadora || null,
          senha: formData.senha || null,
          numero_carteira: formData.numero_carteira || null,
          data_inicio_fat: formData.data_atendimento || null,
          status_conciliacao: 'com_glosa',
          valor_glosa_guia: valor,
          created_at: new Date(),
          updated_at: new Date()
        }
        
        Object.keys(guiaData).forEach(key => {
          if (guiaData[key] === undefined || guiaData[key] === '') delete guiaData[key]
        })
        
        const { data: novaGuia, error: guiaError } = await supabase
          .from('guias_tiss')
          .insert(guiaData)
          .select()
          .single()
        
        if (guiaError) throw new Error(`Erro ao criar guia: ${guiaError.message}`)
        guiaId = novaGuia.id
      }
      
      const glosaData = {
        tenant_id: conciliacao.tenant_id,
        conciliacao_id: id,
        unidade_id: conciliacao.unidade_id,
        convenio_id: conciliacao.convenio_id || null,
        guia_tiss_id: guiaId,
        codigo_glosa: formData.codigo_glosa.substring(0, 50),
        descricao: formData.descricao.substring(0, 255),
        motivo: (formData.motivo || formData.descricao).substring(0, 500),
        valor: valor,
        status: 'pendente',
        data_identificacao: new Date().toISOString().split('T')[0],
        possui_recurso: false,
        metadata: { 
          origem: 'manual',
          codigo_ans: formData.codigo_glosa,
          numero_guia: formData.numero_guia_prestador,
          senha: formData.senha,
          numero_carteira: formData.numero_carteira,
          data_atendimento: formData.data_atendimento,
          procedimento: formData.procedimento,
          especialidade: formData.especialidade,
          profissional: formData.profissional,
          observacoes: formData.observacoes,
          data_criacao: new Date().toISOString()
        }
      }
      
      Object.keys(glosaData).forEach(key => {
        if (glosaData[key] === undefined) delete glosaData[key]
      })
      
      const { error: insertError } = await supabase.from('glosas').insert(glosaData)
      if (insertError) throw new Error(insertError.message)
      
      const novoTotal = (conciliacao.valor_glosa || 0) + valor
      await supabase
        .from('conciliacoes')
        .update({ valor_glosa: novoTotal, status: 'pendente' })
        .eq('id', id)
      
      alert('Glosa adicionada com sucesso!')
      
      setFormData({
        numero_guia_prestador: '',
        numero_guia_operadora: '',
        senha: '',
        numero_carteira: '',
        data_atendimento: '',
        codigo_glosa: '',
        descricao: '',
        motivo: '',
        valor: '',
        procedimento: '',
        especialidade: '',
        profissional: '',
        observacoes: ''
      })
      setDescricaoEncontrada(null)
      setShowFormularioCompleto(false)
      carregarDados()
    } catch (error) { 
      console.error('Erro:', error)
      alert(`Erro: ${error.message}`)
    }
  }

  const handleRemoverGlosa = async (glosaId, valor) => {
    if (!confirm('Remover esta glosa?')) return
    try {
      await supabase.from('glosas').delete().eq('id', glosaId)
      const novoTotal = (conciliacao.valor_glosa || 0) - valor
      await supabase
        .from('conciliacoes')
        .update({ valor_glosa: Math.max(0, novoTotal), status: 'pendente' })
        .eq('id', id)
      carregarDados()
    } catch (error) { 
      console.error('Erro:', error)
      alert('Erro ao remover') 
    }
  }

  const handleVerGuia = (guiaId) => {
    navigate(`/conciliacao/guia/${guiaId}`)
  }

  const handleIrParaRecurso = () => {
    navigate(`/conciliacao/recursos/${id}`)
  }

  const handleVoltar = () => {
    if (glosas.length > 0) {
      if (confirm('Glosas adicionadas. Deseja registrar um recurso agora?')) {
        navigate(`/conciliacao/recursos/${id}`)
      } else {
        navigate('/conciliacao')
      }
    } else {
      navigate('/conciliacao')
    }
  }

  if (loading) return (
    <div className="flex items-center justify-center h-screen bg-gray-50">
      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
    </div>
  )

  const valorDisponivelCalc = (conciliacao?.valor_cobrado || 0) - (conciliacao?.valor_pago || 0)
  const totalGlosas = glosas.reduce((sum, g) => sum + (g.valor || 0), 0)

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b px-4 py-3 flex items-center gap-3">
        <Link to="/conciliacao" className="p-1.5 hover:bg-gray-100 rounded-lg">
          <ArrowLeft className="w-5 h-5 text-gray-600" />
        </Link>
        <div>
          <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-red-600" /> 
            Adicionar Glosas
          </h1>
          <p className="text-sm text-gray-600">Conciliação: {conciliacao?.numero_lote}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-0">
        <div className="lg:col-span-2 border-r">
          <div className="p-4">
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-yellow-600" />
                <div>
                  <p className="text-sm font-medium text-yellow-800">Status: {conciliacao?.status?.toUpperCase()}</p>
                  <p className="text-xs text-yellow-700">Após adicionar as glosas, você poderá registrar um recurso na próxima etapa.</p>
                </div>
              </div>
            </div>

            <div className="bg-gradient-to-r from-red-50 to-orange-50 rounded-lg p-4 mb-4 border border-red-200">
              <div className="grid grid-cols-3 gap-4">
                <div><p className="text-xs text-gray-600">Valor Cobrado</p><p className="font-bold">R$ {conciliacao?.valor_cobrado?.toLocaleString('pt-BR')}</p></div>
                <div><p className="text-xs text-gray-600">Valor Pago</p><p className="font-bold text-green-600">R$ {conciliacao?.valor_pago?.toLocaleString('pt-BR')}</p></div>
                <div><p className="text-xs text-gray-600">Disponível</p><p className="font-bold text-orange-600">R$ {valorDisponivelCalc.toLocaleString('pt-BR')}</p></div>
              </div>
            </div>

            <UploadXMLGlosas 
              conciliacaoId={id} 
              tenantId={conciliacao?.tenant_id} 
              conciliacao={conciliacao}
              onProcessado={carregarDados}
              valorDisponivel={valorDisponivelCalc}
            />

            <button
              onClick={() => setShowFormularioCompleto(!showFormularioCompleto)}
              className="w-full mb-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              {showFormularioCompleto ? 'Ocultar Formulário' : 'Nova Glosa Manual com Dados da Guia'}
            </button>

            {showFormularioCompleto && (
              <form onSubmit={handleAddGlosa} className="bg-white rounded-lg border mb-4 overflow-hidden">
                <div className="bg-gradient-to-r from-blue-600 to-indigo-700 px-4 py-2.5">
                  <h3 className="font-medium text-white flex items-center gap-2">
                    <FileCode className="w-4 h-4" /> Dados da Guia e Glosa
                  </h3>
                </div>
                
                <div className="p-4 space-y-4">
                  <div className="border rounded-lg p-3 bg-gray-50">
                    <h4 className="font-medium text-sm mb-3 flex items-center gap-2 text-blue-700">
                      <FileText className="w-4 h-4" /> Dados da Guia
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium mb-1">
                          <Hash className="w-3.5 h-3.5 inline mr-1" /> Número da Guia *
                        </label>
                        <input 
                          type="text" 
                          value={formData.numero_guia_prestador} 
                          onChange={(e) => setFormData({...formData, numero_guia_prestador: e.target.value})} 
                          className="w-full px-3 py-1.5 border rounded-lg text-sm" 
                          placeholder="Ex: 1057671"
                          required 
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Número da Guia (Operadora)</label>
                        <input 
                          type="text" 
                          value={formData.numero_guia_operadora} 
                          onChange={(e) => setFormData({...formData, numero_guia_operadora: e.target.value})} 
                          className="w-full px-3 py-1.5 border rounded-lg text-sm" 
                          placeholder="Ex: 1057671"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Senha</label>
                        <input 
                          type="text" 
                          value={formData.senha} 
                          onChange={(e) => setFormData({...formData, senha: e.target.value})} 
                          className="w-full px-3 py-1.5 border rounded-lg text-sm" 
                          placeholder="Ex: 2505339452"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Número da Carteira</label>
                        <input 
                          type="text" 
                          value={formData.numero_carteira} 
                          onChange={(e) => setFormData({...formData, numero_carteira: e.target.value})} 
                          className="w-full px-3 py-1.5 border rounded-lg text-sm" 
                          placeholder="Ex: 09700032001684262"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Data do Atendimento</label>
                        <div className="relative">
                          <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                          <input 
                            type="date" 
                            value={formData.data_atendimento} 
                            onChange={(e) => setFormData({...formData, data_atendimento: e.target.value})} 
                            className="w-full pl-9 pr-3 py-1.5 border rounded-lg text-sm" 
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="border rounded-lg p-3 bg-gray-50">
                    <h4 className="font-medium text-sm mb-3 flex items-center gap-2 text-red-700">
                      <AlertCircle className="w-4 h-4" /> Dados da Glosa
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium mb-1 flex items-center gap-1">
                          <Hash className="w-3.5 h-3.5" /> Código ANS *
                          <span className="text-gray-400 text-xs ml-1">(Tabela 38)</span>
                        </label>
                        <div className="relative">
                          <input 
                            type="text" 
                            value={formData.codigo_glosa} 
                            onChange={handleCodigoGlosaChange} 
                            className="w-full px-3 py-1.5 border rounded-lg text-sm pr-8" 
                            placeholder="Ex: 1705"
                            required 
                          />
                          {buscarDescricao && (
                            <div className="absolute right-2 top-1/2 -translate-y-1/2">
                              <Loader className="w-4 h-4 animate-spin text-blue-500" />
                            </div>
                          )}
                        </div>
                        {descricaoEncontrada && (
                          <div className="mt-1 p-1.5 bg-green-50 border border-green-200 rounded text-xs text-green-700 flex items-start gap-1">
                            <Check className="w-3 h-3 mt-0.5 flex-shrink-0" />
                            <span>{descricaoEncontrada}</span>
                          </div>
                        )}
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">
                          <DollarSign className="w-3.5 h-3.5 inline mr-1" /> Valor da Glosa *
                        </label>
                        <input 
                          type="number" 
                          step="0.01" 
                          min="0" 
                          max={valorDisponivelCalc} 
                          value={formData.valor} 
                          onChange={(e) => setFormData({...formData, valor: e.target.value})} 
                          className="w-full px-3 py-1.5 border rounded-lg text-sm" 
                          placeholder="0,00"
                          required 
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium mb-1">Descrição *</label>
                        <input 
                          type="text" 
                          value={formData.descricao} 
                          onChange={(e) => setFormData({...formData, descricao: e.target.value})} 
                          className="w-full px-3 py-1.5 border rounded-lg text-sm" 
                          placeholder="Descrição da glosa (auto-preenchida ao digitar o código)"
                          required 
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium mb-1">Motivo / Justificativa</label>
                        <textarea 
                          rows={2} 
                          value={formData.motivo} 
                          onChange={(e) => setFormData({...formData, motivo: e.target.value})} 
                          className="w-full px-3 py-1.5 border rounded-lg text-sm resize-none" 
                          placeholder="Informe o motivo detalhado da glosa..."
                        />
                      </div>
                    </div>
                  </div>

                  <div className="border rounded-lg p-3 bg-gray-50">
                    <h4 className="font-medium text-sm mb-3 flex items-center gap-2 text-gray-700">
                      <ClipboardList className="w-4 h-4" /> Dados Adicionais (Opcionais)
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium mb-1">Procedimento</label>
                        <input 
                          type="text" 
                          value={formData.procedimento} 
                          onChange={(e) => setFormData({...formData, procedimento: e.target.value})} 
                          className="w-full px-3 py-1.5 border rounded-lg text-sm" 
                          placeholder="Ex: PACOTE PRONTO SOCORRO"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Especialidade</label>
                        <input 
                          type="text" 
                          value={formData.especialidade} 
                          onChange={(e) => setFormData({...formData, especialidade: e.target.value})} 
                          className="w-full px-3 py-1.5 border rounded-lg text-sm" 
                          placeholder="Ex: Ortopedia"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Profissional</label>
                        <input 
                          type="text" 
                          value={formData.profissional} 
                          onChange={(e) => setFormData({...formData, profissional: e.target.value})} 
                          className="w-full px-3 py-1.5 border rounded-lg text-sm" 
                          placeholder="Nome do médico/profissional"
                        />
                      </div>
                    </div>
                    <div className="mt-3">
                      <label className="block text-xs font-medium mb-1">Observações Gerais</label>
                      <textarea 
                        rows={2} 
                        value={formData.observacoes} 
                        onChange={(e) => setFormData({...formData, observacoes: e.target.value})} 
                        className="w-full px-3 py-1.5 border rounded-lg text-sm resize-none" 
                        placeholder="Informações adicionais sobre a glosa ou guia..."
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t">
                    <button 
                      type="button"
                      onClick={() => setShowFormularioCompleto(false)}
                      className="px-4 py-2 border rounded-lg hover:bg-gray-50 text-sm"
                    >
                      Cancelar
                    </button>
                    <button 
                      type="submit" 
                      className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" /> Adicionar Glosa
                    </button>
                  </div>
                </div>
              </form>
            )}

            {guias.length > 0 && (
              <div className="bg-white rounded-lg border mb-4">
                <div className="px-4 py-2.5 border-b bg-gray-50 flex items-center justify-between">
                  <h3 className="font-medium text-sm flex items-center gap-2">
                    <FileCode className="w-4 h-4 text-blue-600" /> Guias Importadas ({guias.length})
                  </h3>
                  <Link to={`/conciliacao/guias/${id}`} className="text-xs text-blue-600 hover:underline flex items-center gap-1">
                    Ver todas <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
                <div className="divide-y max-h-60 overflow-y-auto">
                  {guias.slice(0, 3).map((guia) => (
                    <div key={guia.id} className="p-3 hover:bg-gray-50 cursor-pointer" onClick={() => handleVerGuia(guia.id)}>
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-medium text-sm">Guia: {guia.numero_guia_prestador || guia.numero_guia_operadora}</p>
                          <p className="text-xs text-gray-500">Senha: {guia.senha} | Carteira: {guia.numero_carteira}</p>
                          {guia.codigo_glosa && (
                            <p className="text-xs text-red-600 mt-1">Código ANS: {guia.codigo_glosa}</p>
                          )}
                          {guia.itens && guia.itens.length > 0 && (
                            <p className="text-xs text-gray-400 mt-1">{guia.itens.length} procedimento(s)</p>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="text-sm">Informado: R$ {guia.valor_informado_guia?.toLocaleString('pt-BR')}</p>
                          {guia.valor_glosa_guia > 0 && <p className="font-bold text-red-600">Glosa: R$ {guia.valor_glosa_guia?.toLocaleString('pt-BR')}</p>}
                        </div>
                      </div>
                    </div>
                  ))}
                  {guias.length > 3 && (
                    <div className="p-2 text-center">
                      <Link to={`/conciliacao/guias/${id}`} className="text-xs text-blue-600 hover:underline">
                        + {guias.length - 3} guia(s) a mais
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="bg-white rounded-lg border">
              <div className="px-4 py-2.5 border-b bg-gray-50">
                <h3 className="font-medium text-sm">Glosas Adicionadas ({glosas.length})</h3>
              </div>
              <div className="divide-y max-h-80 overflow-y-auto">
                {glosas.length === 0 ? (
                  <p className="p-6 text-center text-gray-500 text-sm">Nenhuma glosa adicionada</p>
                ) : (
                  glosas.map((glosa) => (
                    <div key={glosa.id} className="p-3 hover:bg-gray-50">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-medium text-sm">{glosa.descricao}</p>
                            {glosa.codigo_glosa && (
                              <span className="text-xs bg-red-100 text-red-700 px-1.5 py-0.5 rounded font-mono">
                                Código: {glosa.codigo_glosa}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-600 mt-1">Valor: R$ {glosa.valor?.toLocaleString('pt-BR')}</p>
                          {glosa.motivo && glosa.motivo !== glosa.descricao && (
                            <p className="text-xs text-gray-500 mt-1">Obs: {glosa.motivo}</p>
                          )}
                          {glosa.guia_tiss_id && (
                            <button 
                              onClick={() => handleVerGuia(glosa.guia_tiss_id)} 
                              className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 bg-blue-100 text-blue-700 text-xs rounded hover:bg-blue-200"
                            >
                              <FileCode className="w-3 h-3" /> Ver guia
                            </button>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-red-600">R$ {glosa.valor?.toLocaleString('pt-BR')}</p>
                          <button 
                            onClick={() => handleRemoverGlosa(glosa.id, glosa.valor)} 
                            className="text-xs text-red-500 hover:text-red-700 mt-1"
                          >
                            Remover
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
              {glosas.length > 0 && (
                <div className="px-4 py-2.5 border-t bg-gray-50 flex justify-between">
                  <span className="font-medium text-sm">Total Glosas</span>
                  <span className="font-bold text-red-600">R$ {totalGlosas.toLocaleString('pt-BR')}</span>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 mt-4">
              <Link to="/conciliacao" className="px-4 py-2 border rounded-lg hover:bg-gray-50 flex items-center gap-1.5">
                <X className="w-4 h-4" /> Cancelar
              </Link>
              {glosas.length > 0 ? (
                <button onClick={handleIrParaRecurso} className="px-5 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4" /> Ir para Recursos
                </button>
              ) : (
                <button onClick={handleVoltar} className="px-5 py-2 bg-gray-400 text-white rounded-lg hover:bg-gray-500 flex items-center gap-1.5">
                  Voltar
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-1 bg-gray-50">
          <div className="p-4">
            <SecaoAnexos 
              titulo="Documentos de Glosa" 
              categoria="glosa" 
              anexos={anexos} 
              conciliacaoId={id} 
              tenantId={conciliacao?.tenant_id} 
              onRefresh={carregarDados} 
            />
          </div>
        </div>
      </div>
    </div>
  )
}
