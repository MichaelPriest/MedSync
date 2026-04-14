import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { 
  Plus, DollarSign, AlertCircle, Paperclip, Eye, Trash2, 
  ChevronDown, ChevronRight, Image, File, FileCode, ArrowLeft,
  X, CheckCircle, Upload, Hash, FileText, Loader, FileUp, Check, 
  AlertTriangle, List, ExternalLink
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

  const parseXMLTISS = (xmlText) => {
    const parser = new DOMParser()
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml')
    
    const parserError = xmlDoc.querySelector('parsererror')
    if (parserError) throw new Error('XML inválido ou mal formatado')

    const cabecalhoDemonstrativo = xmlDoc.querySelector('cabecalhoDemonstrativo')
    const registroANS = cabecalhoDemonstrativo?.querySelector('registroANS')?.textContent || ''
    const numeroDemonstrativo = cabecalhoDemonstrativo?.querySelector('numeroDemonstrativo')?.textContent || 'N/A'
    const nomeOperadora = cabecalhoDemonstrativo?.querySelector('nomeOperadora')?.textContent || 'N/A'
    const cnpjOperadora = cabecalhoDemonstrativo?.querySelector('numeroCNPJ')?.textContent || ''
    const dataEmissao = cabecalhoDemonstrativo?.querySelector('dataEmissao')?.textContent || ''
    
    const dadosProtocolo = xmlDoc.querySelector('dadosProtocolo')
    const numeroLotePrestador = dadosProtocolo?.querySelector('numeroLotePrestador')?.textContent || ''
    const numeroProtocolo = dadosProtocolo?.querySelector('numeroProtocolo')?.textContent || ''
    const dataProtocolo = dadosProtocolo?.querySelector('dataProtocolo')?.textContent || ''
    const situacaoProtocolo = dadosProtocolo?.querySelector('situacaoProtocolo')?.textContent || ''
    
    const valorInformadoProtocolo = parseFloat(dadosProtocolo?.querySelector('valorInformadoProtocolo')?.textContent || '0')
    const valorProcessadoProtocolo = parseFloat(dadosProtocolo?.querySelector('valorProcessadoProtocolo')?.textContent || '0')
    const valorLiberadoProtocolo = parseFloat(dadosProtocolo?.querySelector('valorLiberadoProtocolo')?.textContent || '0')
    const valorGlosaProtocolo = parseFloat(dadosProtocolo?.querySelector('valorGlosaProtocolo')?.textContent || '0')
    
    const valorInformadoGeral = parseFloat(xmlDoc.querySelector('valorInformadoGeral')?.textContent || '0')
    const valorProcessadoGeral = parseFloat(xmlDoc.querySelector('valorProcessadoGeral')?.textContent || '0')
    const valorLiberadoGeral = parseFloat(xmlDoc.querySelector('valorLiberadoGeral')?.textContent || '0')
    const valorGlosaGeral = parseFloat(xmlDoc.querySelector('valorGlosaGeral')?.textContent || '0')
    
    const guias = xmlDoc.querySelectorAll('relacaoGuias, *|relacaoGuias')
    const glosas = []
    const guiasCompletas = []
    
    guias.forEach((guia) => {
      const getText = (selector) => {
        return guia.querySelector(selector)?.textContent || 
               guia.querySelector(`*|${selector}`)?.textContent || ''
      }
      
      const numeroGuiaPrestador = getText('numeroGuiaPrestador')
      const numeroGuiaOperadora = getText('numeroGuiaOperadora')
      const senha = getText('senha')
      const numeroCarteira = getText('numeroCarteira')
      const dataInicioFat = getText('dataInicioFat')
      const situacaoGuia = getText('situacaoGuia')
      const valorInformadoGuia = parseFloat(getText('valorInformadoGuia') || '0')
      const valorProcessadoGuia = parseFloat(getText('valorProcessadoGuia') || '0')
      const valorLiberadoGuia = parseFloat(getText('valorLiberadoGuia') || '0')
      const valorGlosaGuia = parseFloat(getText('valorGlosaGuia') || '0')
      
      const motivoGlosa = guia.querySelector('motivoGlosaGuia') || guia.querySelector('*|motivoGlosaGuia')
      const codigoGlosa = motivoGlosa?.querySelector('codigoGlosa')?.textContent || ''
      const descricaoGlosa = motivoGlosa?.querySelector('descricaoGlosa')?.textContent || ''
      
      const procedimentos = []
      const detalhesGuia = guia.querySelectorAll('detalhesGuia, *|detalhesGuia')
      detalhesGuia.forEach((detalhe) => {
        const procedimento = detalhe.querySelector('procedimento') || detalhe.querySelector('*|procedimento')
        procedimentos.push({
          sequencial: getText('sequencialItem') || (procedimentos.length + 1).toString(),
          dataRealizacao: getText('dataRealizacao'),
          codigoTabela: procedimento?.querySelector('codigoTabela')?.textContent || '',
          codigoProcedimento: procedimento?.querySelector('codigoProcedimento')?.textContent || '',
          descricaoProcedimento: procedimento?.querySelector('descricaoProcedimento')?.textContent || '',
          grauParticipacao: getText('grauParticipacao'),
          valorInformado: parseFloat(getText('valorInformado') || '0'),
          qtdExecutada: parseInt(getText('qtdExecutada') || '1'),
          valorProcessado: parseFloat(getText('valorProcessado') || '0'),
          valorLiberado: parseFloat(getText('valorLiberado') || '0')
        })
      })
      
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
        valor_glosa_guia: valorGlosaGuia,
        codigo_glosa: codigoGlosa,
        descricao_glosa: descricaoGlosa,
        motivo_glosa: descricaoGlosa,
        procedimentos: procedimentos,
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
      
      if (valorGlosaGuia > 0 || codigoGlosa) {
        glosas.push({
          ...guiaCompleta,
          valor: valorGlosaGuia
        })
      }
    })
    
    return {
      numeroDemonstrativo,
      nomeOperadora,
      dataEmissao,
      numeroProtocolo,
      glosas,
      guiasCompletas,
      totalGlosas: glosas.reduce((sum, g) => sum + g.valor_glosa_guia, 0)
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
      const dados = parseXMLTISS(text)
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
      let guiasInseridas = 0
      
      console.log('Iniciando importação de', guiasCompletas.length, 'guias...')
      
      for (const guiaCompleta of guiasCompletas) {
        // Verificar se a guia já existe
        const { data: guiaExistente } = await supabase
          .from('guias_tiss')
          .select('id')
          .eq('conciliacao_id', conciliacaoId)
          .eq('numero_guia_prestador', guiaCompleta.numero_guia_prestador)
          .maybeSingle()
        
        let guiaInserida = guiaExistente
        
        if (!guiaExistente) {
          // Preparar dados da guia (apenas colunas que existem)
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
            status_conciliacao: guiaCompleta.valor_glosa_guia > 0 ? 'com_glosa' : 'pendente'
          }
          
          // Remover campos undefined
          Object.keys(guiaData).forEach(key => {
            if (guiaData[key] === undefined) {
              delete guiaData[key]
            }
          })
          
          console.log('Inserindo guia:', guiaData.numero_guia_prestador)
          
          const { data: insertedGuia, error: guiaError } = await supabase
            .from('guias_tiss')
            .insert(guiaData)
            .select()
            .single()
          
          if (guiaError) {
            console.error('Erro ao inserir guia:', guiaError)
            throw new Error(`Erro ao inserir guia: ${guiaError.message}`)
          }
          
          guiaInserida = insertedGuia
          guiasInseridas++
          console.log('Guia inserida com ID:', guiaInserida?.id)
        }
        
        // Inserir glosa se houver valor - CORRIGIDO: usar colunas corretas
        if (guiaCompleta.valor_glosa_guia > 0 && guiaInserida) {
          const glosaData = {
            tenant_id: tenantId,
            conciliacao_id: conciliacaoId,
            unidade_id: conciliacao?.unidade_id || null,
            convenio_id: conciliacao?.convenio_id || null,  // ← usar convenio_id, não convenio
            guia_tiss_id: guiaInserida.id,
            codigo_glosa: String(guiaCompleta.codigo_glosa || 'N/A').substring(0, 50),
            descricao: String(guiaCompleta.descricao_glosa || 'Glosa importada via XML').substring(0, 255),
            motivo: guiaCompleta.motivo_glosa?.substring(0, 500) || null,
            valor: guiaCompleta.valor_glosa_guia,
            status: 'pendente',
            data_identificacao: new Date().toISOString().split('T')[0],
            possui_recurso: false
          }
          
          // Remover campos undefined
          Object.keys(glosaData).forEach(key => {
            if (glosaData[key] === undefined) {
              delete glosaData[key]
            }
          })
          
          console.log('Inserindo glosa para guia:', guiaCompleta.numero_guia_prestador, 'Valor:', guiaCompleta.valor_glosa_guia)
          
          const { data: insertedGlosa, error: glosaError } = await supabase
            .from('glosas')
            .insert(glosaData)
            .select()
          
          if (glosaError) {
            console.error('Erro ao inserir glosa:', glosaError)
            throw new Error(`Erro ao inserir glosa: ${glosaError.message}`)
          }
          
          totalImportado += guiaCompleta.valor_glosa_guia
          glosasInseridas++
          console.log('Glosa inserida com sucesso:', insertedGlosa)
        }
      }
      
      // Atualizar total de glosas na conciliação
      const novoTotalGlosas = (conciliacao?.valor_glosa || 0) + totalImportado
      
      const { error: updateError } = await supabase
        .from('conciliacoes')
        .update({ 
          valor_glosa: novoTotalGlosas,
          status: 'pendente'
        })
        .eq('id', conciliacaoId)
      
      if (updateError) {
        console.error('Erro ao atualizar conciliação:', updateError)
        throw new Error(`Erro ao atualizar conciliação: ${updateError.message}`)
      }
      
      alert(`${guiasInseridas} guia(s) e ${glosasInseridas} glosa(s) importadas com sucesso! Total glosas: R$ ${totalImportado.toFixed(2)}`)
      setShowPreview(false)
      setPreview(null)
      setGlosasEncontradas([])
      setGuiasCompletas([])
      if (fileInputRef.current) fileInputRef.current.value = ''
      onProcessado()
      
    } catch (error) {
      console.error('Erro detalhado na importação:', error)
      alert(`Erro ao importar: ${error.message || 'Erro desconhecido'}`)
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
            <FileUp className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <h3 className="font-medium text-gray-900">Importar XML TISS</h3>
            <p className="text-xs text-gray-600">Upload do Demonstrativo de Análise de Conta (Padrão ANS)</p>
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
                  <div><span className="text-gray-500">Data Emissão:</span> <span className="font-medium">{preview.dataEmissao}</span></div>
                  <div><span className="text-gray-500">Total de Guias:</span> <span className="font-medium">{guiasCompletas.length}</span></div>
                  <div><span className="text-gray-500">Guias com Glosa:</span> <span className="font-medium">{glosasEncontradas.length}</span></div>
                  <div><span className="text-gray-500">Total Glosas:</span> <span className="font-bold text-red-600">R$ {preview.totalGlosas.toFixed(2)}</span></div>
                </div>
              </div>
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
  const [formData, setFormData] = useState({ codigo_glosa: '', descricao: '', motivo: '', valor: '' })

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
    
    try {
      console.log('Inserindo glosa manual...')
      
      const glosaData = {
        tenant_id: conciliacao.tenant_id,
        conciliacao_id: id,
        unidade_id: conciliacao.unidade_id,
        convenio_id: conciliacao.convenio_id,  // ← usar convenio_id, não convenio
        codigo_glosa: formData.codigo_glosa.substring(0, 50),
        descricao: formData.descricao.substring(0, 255),
        motivo: formData.motivo?.substring(0, 500) || null,
        valor: valor,
        status: 'pendente',
        data_identificacao: new Date().toISOString().split('T')[0],
        possui_recurso: false
      }
      
      // Remover campos undefined
      Object.keys(glosaData).forEach(key => {
        if (glosaData[key] === undefined) {
          delete glosaData[key]
        }
      })
      
      console.log('Dados da glosa a inserir:', glosaData)
      
      const { data, error: insertError } = await supabase
        .from('glosas')
        .insert(glosaData)
        .select()
      
      if (insertError) {
        console.error('Erro ao inserir glosa:', insertError)
        throw new Error(insertError.message)
      }
      
      console.log('Glosa inserida:', data)
      
      // Atualizar total de glosas na conciliação
      const novoTotal = (conciliacao.valor_glosa || 0) + valor
      
      const { error: updateError } = await supabase
        .from('conciliacoes')
        .update({ 
          valor_glosa: novoTotal,
          status: 'pendente'
        })
        .eq('id', id)
      
      if (updateError) {
        console.error('Erro ao atualizar conciliação:', updateError)
        throw new Error(updateError.message)
      }
      
      alert('Glosa adicionada com sucesso!')
      setFormData({ codigo_glosa: '', descricao: '', motivo: '', valor: '' })
      carregarDados()
      
    } catch (error) { 
      console.error('Erro detalhado:', error)
      alert(`Erro ao adicionar glosa: ${error.message}`)
    }
  }

  const handleRemoverGlosa = async (glosaId, valor) => {
    if (!confirm('Remover esta glosa?')) return
    try {
      await supabase.from('glosas').delete().eq('id', glosaId)
      const novoTotal = (conciliacao.valor_glosa || 0) - valor
      await supabase
        .from('conciliacoes')
        .update({ 
          valor_glosa: novoTotal,
          status: 'pendente'
        })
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

            <form onSubmit={handleAddGlosa} className="bg-white rounded-lg border p-4 mb-4">
              <h3 className="font-medium text-sm mb-3 flex items-center gap-2"><Plus className="w-4 h-4" /> Nova Glosa (Manual)</h3>
              <div className="grid grid-cols-2 gap-3 mb-3">
                <div><label className="block text-xs mb-1"><Hash className="w-3.5 h-3.5 inline mr-1" />Código *</label>
                <input type="text" value={formData.codigo_glosa} onChange={(e) => setFormData({...formData, codigo_glosa: e.target.value})} className="w-full px-3 py-1.5 border rounded text-sm" required /></div>
                <div><label className="block text-xs mb-1"><DollarSign className="w-3.5 h-3.5 inline mr-1" />Valor *</label>
                <input type="number" step="0.01" min="0" max={valorDisponivelCalc} value={formData.valor} onChange={(e) => setFormData({...formData, valor: e.target.value})} className="w-full px-3 py-1.5 border rounded text-sm" required /></div>
              </div>
              <div className="mb-3"><label className="block text-xs mb-1">Descrição *</label>
              <input type="text" value={formData.descricao} onChange={(e) => setFormData({...formData, descricao: e.target.value})} className="w-full px-3 py-1.5 border rounded text-sm" required /></div>
              <div className="mb-3"><label className="block text-xs mb-1">Motivo</label>
              <textarea rows={2} value={formData.motivo} onChange={(e) => setFormData({...formData, motivo: e.target.value})} className="w-full px-3 py-1.5 border rounded text-sm resize-none" /></div>
              <div className="flex justify-end"><button type="submit" className="px-4 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm flex items-center gap-1.5"><Plus className="w-4 h-4" /> Adicionar</button></div>
            </form>

            {guias.length > 0 && (
              <div className="bg-white rounded-lg border mb-4">
                <div className="px-4 py-2.5 border-b bg-gray-50 flex items-center justify-between">
                  <h3 className="font-medium text-sm flex items-center gap-2"><FileCode className="w-4 h-4 text-blue-600" /> Guias Importadas ({guias.length})</h3>
                  <Link to={`/conciliacao/guias/${id}`} className="text-xs text-blue-600 hover:underline flex items-center gap-1">Ver todas <ExternalLink className="w-3 h-3" /></Link>
                </div>
                <div className="divide-y max-h-60 overflow-y-auto">
                  {guias.slice(0, 3).map((guia) => (
                    <div key={guia.id} className="p-3 hover:bg-gray-50 cursor-pointer" onClick={() => handleVerGuia(guia.id)}>
                      <div className="flex items-start justify-between">
                        <div><p className="font-medium text-sm">Guia: {guia.numero_guia_prestador || guia.numero_guia_operadora}</p>
                        <p className="text-xs text-gray-500">Senha: {guia.senha} | Carteira: {guia.numero_carteira}</p></div>
                        <div className="text-right"><p className="text-sm">Informado: R$ {guia.valor_informado_guia?.toLocaleString('pt-BR')}</p>
                        {guia.valor_glosa_guia > 0 && <p className="font-bold text-red-600">Glosa: R$ {guia.valor_glosa_guia?.toLocaleString('pt-BR')}</p>}</div>
                      </div>
                    </div>
                  ))}
                  {guias.length > 3 && <div className="p-2 text-center"><Link to={`/conciliacao/guias/${id}`} className="text-xs text-blue-600 hover:underline">+ {guias.length - 3} guia(s) a mais</Link></div>}
                </div>
              </div>
            )}

            <div className="bg-white rounded-lg border">
              <div className="px-4 py-2.5 border-b bg-gray-50"><h3 className="font-medium text-sm">Glosas Adicionadas ({glosas.length})</h3></div>
              <div className="divide-y max-h-80 overflow-y-auto">
                {glosas.length === 0 ? <p className="p-6 text-center text-gray-500 text-sm">Nenhuma glosa</p> : glosas.map((glosa) => (
                  <div key={glosa.id} className="p-3 hover:bg-gray-50">
                    <div className="flex items-start justify-between">
                      <div className="flex-1"><p className="font-medium text-sm">{glosa.descricao}</p><p className="text-xs text-gray-500">Cód: {glosa.codigo_glosa}</p>
                      {glosa.guia_tiss_id && <button onClick={() => handleVerGuia(glosa.guia_tiss_id)} className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 bg-blue-100 text-blue-700 text-xs rounded hover:bg-blue-200"><FileCode className="w-3 h-3" /> Ver guia</button>}</div>
                      <div className="text-right"><p className="font-bold text-red-600">R$ {glosa.valor?.toLocaleString('pt-BR')}</p>
                      <button onClick={() => handleRemoverGlosa(glosa.id, glosa.valor)} className="text-xs text-red-500 hover:text-red-700 mt-1">Remover</button></div>
                    </div>
                  </div>
                ))}
              </div>
              {glosas.length > 0 && <div className="px-4 py-2.5 border-t bg-gray-50 flex justify-between"><span className="font-medium text-sm">Total Glosas</span><span className="font-bold text-red-600">R$ {totalGlosas.toLocaleString('pt-BR')}</span></div>}
            </div>

            <div className="flex justify-end gap-2 mt-4">
              <Link to="/conciliacao" className="px-4 py-2 border rounded-lg hover:bg-gray-50 flex items-center gap-1.5"><X className="w-4 h-4" /> Cancelar</Link>
              {glosas.length > 0 ? (
                <button onClick={handleIrParaRecurso} className="px-5 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 flex items-center gap-1.5"><AlertCircle className="w-4 h-4" /> Ir para Recursos</button>
              ) : (
                <button onClick={handleVoltar} className="px-5 py-2 bg-gray-400 text-white rounded-lg hover:bg-gray-500 flex items-center gap-1.5">Voltar</button>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-1 bg-gray-50">
          <div className="p-4">
            <SecaoAnexos titulo="Documentos de Glosa" categoria="glosa" anexos={anexos} conciliacaoId={id} tenantId={conciliacao?.tenant_id} onRefresh={carregarDados} />
          </div>
        </div>
      </div>
    </div>
  )
}
