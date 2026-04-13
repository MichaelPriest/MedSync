import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { xmlProcessorService } from '../../services/xmlProcessorService'
import { 
  Upload, FileCode, X, CheckCircle, ArrowLeft,
  Loader, FileUp, AlertCircle, Building2, CreditCard,
  Send, Download, Eye, FileText, Hash, Calendar, Clock,
  Database, Save, List
} from 'lucide-react'

export default function UploadXML() {
  const { id } = useParams()
  const navigate = useNavigate()
  const fileInputRef = useRef(null)
  
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [conciliacao, setConciliacao] = useState(null)
  const [arquivo, setArquivo] = useState(null)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploaded, setUploaded] = useState(false)
  const [xmlPreview, setXmlPreview] = useState(null)
  const [showPreview, setShowPreview] = useState(false)
  const [guiasSalvas, setGuiasSalvas] = useState([])

  useEffect(() => {
    carregarConciliacao()
  }, [id])

  const carregarConciliacao = async () => {
    try {
      const { data } = await supabase
        .from('conciliacoes')
        .select('*, unidades(nome), convenios(nome)')
        .eq('id', id)
        .single()
      setConciliacao(data)
    } catch (error) {
      console.error('Erro ao carregar:', error)
    } finally {
      setLoading(false)
    }
  }

  // Função para parsear XML e extrair informações
  const parseXML = (xmlText) => {
    const parser = new DOMParser()
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml')
    
    const tipoTransacao = xmlDoc.querySelector('tipoTransacao')?.textContent || 
                          xmlDoc.querySelector('*|tipoTransacao')?.textContent
    
    let dados = {
      tipo: tipoTransacao,
      numeroLote: '',
      numeroProtocolo: '',
      dataEnvio: '',
      valorTotal: 0,
      guias: [],
      registroANS: ''
    }
    
    if (tipoTransacao === 'ENVIO_LOTE_GUIAS') {
      dados.numeroLote = xmlDoc.querySelector('numeroLote')?.textContent || ''
      dados.dataEnvio = xmlDoc.querySelector('dataRegistroTransacao')?.textContent || ''
      dados.registroANS = xmlDoc.querySelector('destino')?.querySelector('registroANS')?.textContent || ''
      
      const guias = xmlDoc.querySelectorAll('guiaResumoInternacao, guiaConsulta, guiaSP-SADT')
      guias.forEach((guia, index) => {
        const numeroGuia = guia.querySelector('numeroGuiaPrestador')?.textContent || `GUIA-${index}`
        const valorTotal = parseFloat(guia.querySelector('valorTotalGeral')?.textContent || '0')
        dados.guias.push({ 
          numeroGuia, 
          valorTotal,
          senha: guia.querySelector('senha')?.textContent || '',
          carteira: guia.querySelector('numeroCarteira')?.textContent || ''
        })
        dados.valorTotal += valorTotal
      })
    } else if (tipoTransacao === 'PROTOCOLO_RECEBIMENTO') {
      const protocolo = xmlDoc.querySelector('protocoloRecebimento')
      dados.numeroLote = protocolo?.querySelector('numeroLote')?.textContent || ''
      dados.numeroProtocolo = protocolo?.querySelector('numeroProtocolo')?.textContent || ''
      dados.dataEnvio = protocolo?.querySelector('dataEnvioLote')?.textContent || ''
      dados.valorTotal = parseFloat(protocolo?.querySelector('valorTotalProtocolo')?.textContent || '0')
      dados.registroANS = protocolo?.querySelector('registroANS')?.textContent || ''
      
      const guias = xmlDoc.querySelectorAll('dadosGuias')
      guias.forEach((guia) => {
        const numeroGuia = guia.querySelector('numeroGuiaPrestador')?.textContent || ''
        const numeroGuiaOperadora = guia.querySelector('numeroGuiaOperadora')?.textContent || ''
        const carteira = guia.querySelector('numeroCarteira')?.textContent || ''
        const situacao = guia.querySelector('situacaoGuia')?.textContent || ''
        dados.guias.push({ numeroGuia, numeroGuiaOperadora, carteira, situacao })
      })
    }
    
    return dados
  }

  const handleFileChange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    
    if (!file.name.toLowerCase().endsWith('.xml')) {
      alert('Por favor, selecione um arquivo XML válido')
      return
    }
    
    setArquivo(file)
    
    try {
      const text = await file.text()
      const dados = parseXML(text)
      setXmlPreview(dados)
      setShowPreview(true)
    } catch (error) {
      console.error('Erro ao ler XML:', error)
    }
  }

  const handleDrop = (e) => {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file && file.name.endsWith('.xml')) {
      setArquivo(file)
      file.text().then(text => {
        const dados = parseXML(text)
        setXmlPreview(dados)
        setShowPreview(true)
      })
    } else {
      alert('Por favor, selecione um arquivo XML válido')
    }
  }

  const handleDragOver = (e) => {
    e.preventDefault()
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!arquivo) {
      alert('Selecione um arquivo XML')
      return
    }

    setSaving(true)
    setUploadProgress(0)
    
    try {
      // Ler o conteúdo do XML
      const xmlText = await arquivo.text()
      
      // Processar o XML e salvar as guias
      const resultado = await xmlProcessorService.processarXML(
        xmlText,
        id,
        conciliacao.tenant_id,
        conciliacao.unidade_id,
        conciliacao.convenio_id
      )

      console.log('Resultado do processamento:', resultado)
      
      setGuiasSalvas(resultado.guias)
      
      // Nome do arquivo para storage
      const fileName = `${conciliacao.tenant_id}/xmls/${Date.now()}_${arquivo.name}`
      
      // Upload do arquivo para storage
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('anexos')
        .upload(fileName, arquivo, {
          cacheControl: '3600',
          upsert: false
        })
      
      if (uploadError) throw uploadError

      const { data: { publicUrl } } = supabase.storage
        .from('anexos')
        .getPublicUrl(fileName)

      // Atualizar conciliação
      const metadata = conciliacao.metadata || {}
      
      metadata.xml_processado = {
        tipo: resultado.tipo,
        numero_lote: xmlPreview?.numeroLote,
        numero_protocolo: xmlPreview?.numeroProtocolo,
        total_guias: resultado.totalGuias,
        valor_total: resultado.valorTotal,
        data_processamento: new Date().toISOString(),
        url_xml: publicUrl,
        status: 'processado'
      }
      
      // Atualizar valores totais da conciliação
      const valorTotalConciliacao = resultado.guias.reduce((sum, g) => sum + (g.valor_informado_guia || 0), 0)
      
      await supabase
        .from('conciliacoes')
        .update({ 
          arquivo_xml_url: publicUrl,
          metadata,
          valor_cobrado: valorTotalConciliacao,
          status: resultado.totalGuias > 0 ? 'processada' : 'pendente',
          updated_at: new Date()
        })
        .eq('id', id)

      // Registrar anexo
      await supabase.from('anexos').insert({
        tenant_id: conciliacao.tenant_id,
        conciliacao_id: id,
        categoria: 'xml',
        nome: arquivo.name,
        descricao: `${resultado.tipo} - ${resultado.totalGuias} guia(s) processada(s)`,
        url: publicUrl,
        tipo: arquivo.type,
        tamanho: arquivo.size
      })

      setUploaded(true)
      
      // Mensagem de sucesso
      alert(`XML processado com sucesso!\n\n${resultado.totalGuias} guia(s) salva(s) no banco de dados.\nValor total: R$ ${resultado.valorTotal.toFixed(2)}`)
      
      setTimeout(() => {
        navigate(`/conciliacao/guias/${id}`)
      }, 2000)
      
    } catch (error) {
      console.error('Erro ao processar:', error)
      alert('Erro ao processar arquivo XML: ' + error.message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b px-4 py-3 flex items-center gap-3">
        <Link to="/conciliacao" className="p-1.5 hover:bg-gray-100 rounded-lg">
          <ArrowLeft className="w-5 h-5 text-gray-600" />
        </Link>
        <div>
          <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <FileUp className="w-5 h-5 text-blue-600" />
            Upload de XML TISS
          </h1>
          <p className="text-sm text-gray-600">Conciliação: {conciliacao?.numero_lote}</p>
        </div>
      </div>

      <div className="p-4">
        <div className="max-w-3xl mx-auto">
          {/* Informações da Conciliação */}
          <div className="bg-white rounded-lg border p-4 mb-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-gray-500">Unidade</p>
                <p className="font-medium">{conciliacao?.unidades?.nome}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Convênio</p>
                <p className="font-medium">{conciliacao?.convenios?.nome}</p>
              </div>
            </div>
          </div>

          {/* Área de Upload */}
          <div className="bg-white rounded-lg border p-4">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Arquivo XML *</label>
                <div 
                  className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center"
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                >
                  {uploaded ? (
                    <div className="text-green-600">
                      <CheckCircle className="w-12 h-12 mx-auto mb-2" />
                      <p className="font-medium">Arquivo processado com sucesso!</p>
                      <p className="text-sm mt-1">{guiasSalvas.length} guias salvas no banco de dados</p>
                      <p className="text-sm mt-1">Redirecionando para lista de guias...</p>
                    </div>
                  ) : (
                    <>
                      <FileCode className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                      <p className="text-gray-600 mb-2">
                        {arquivo ? arquivo.name : 'Clique para selecionar ou arraste um arquivo XML'}
                      </p>
                      <p className="text-xs text-gray-400 mb-4">
                        Formatos aceitos: ENVIO_LOTE_GUIAS e PROTOCOLO_RECEBIMENTO (Padrão TISS ANS)
                      </p>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".xml,text/xml,application/xml"
                        onChange={handleFileChange}
                        className="hidden"
                        id="xml-upload"
                      />
                      <label 
                        htmlFor="xml-upload" 
                        className="inline-block px-4 py-2 bg-blue-600 text-white rounded-lg cursor-pointer hover:bg-blue-700"
                      >
                        Selecionar Arquivo
                      </label>
                      {arquivo && (
                        <>
                          <button
                            type="button"
                            onClick={() => { setArquivo(null); setXmlPreview(null); setShowPreview(false) }}
                            className="ml-2 px-4 py-2 border rounded-lg hover:bg-gray-50"
                          >
                            Remover
                          </button>
                          {xmlPreview && (
                            <button
                              type="button"
                              onClick={() => setShowPreview(true)}
                              className="ml-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                            >
                              <Eye className="w-4 h-4 inline mr-1" /> Preview
                            </button>
                          )}
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>

              {uploadProgress > 0 && uploadProgress < 100 && (
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span>Processando...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-blue-600 h-2 rounded-full transition-all"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Informação sobre salvamento automático */}
              <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                <div className="flex items-start gap-3">
                  <Database className="w-5 h-5 text-green-600 mt-0.5" />
                  <div>
                    <p className="font-medium text-green-800">Processamento Automático</p>
                    <p className="text-sm text-green-700">
                      Ao enviar o XML, o sistema irá automaticamente:
                    </p>
                    <ul className="text-sm text-green-700 mt-2 space-y-1">
                      <li>✓ • Extrair todas as guias do XML</li>
                      <li>✓ • Salvar cada guia na tabela <strong>guias_tiss</strong></li>
                      <li>✓ • Extrair protocolos e números de lote</li>
                      <li>✓ • Calcular valores totais automaticamente</li>
                    </ul>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t">
                <Link to="/conciliacao" className="px-4 py-2 border rounded-lg hover:bg-gray-50">
                  Cancelar
                </Link>
                <button
                  type="submit"
                  disabled={saving || !arquivo || uploaded}
                  className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
                >
                  {saving ? (
                    <>
                      <Loader className="w-4 h-4 animate-spin" />
                      Processando...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      Processar e Salvar Guias
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Estatísticas após processamento */}
          {guiasSalvas.length > 0 && (
            <div className="bg-white rounded-lg border p-4 mt-4">
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                <List className="w-4 h-4 text-green-600" />
                Guias Processadas ({guiasSalvas.length})
              </h3>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {guiasSalvas.map((guia, idx) => (
                  <div key={idx} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                    <div>
                      <p className="font-medium text-sm">{guia.numero_guia_prestador}</p>
                      <p className="text-xs text-gray-500">
                        R$ {guia.valor_informado_guia?.toFixed(2) || '0,00'}
                      </p>
                    </div>
                    <span className="text-xs px-2 py-1 bg-green-100 text-green-700 rounded-full">
                      Salva
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal de Preview do XML */}
      {showPreview && xmlPreview && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-hidden mx-4">
            <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50">
              <div>
                <h3 className="font-bold text-gray-900">Preview do XML</h3>
                <p className="text-sm text-gray-600">Tipo: {xmlPreview.tipo}</p>
              </div>
              <button onClick={() => setShowPreview(false)} className="p-1.5 hover:bg-white/50 rounded">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-4 overflow-y-auto max-h-[calc(80vh-120px)]">
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-xs text-gray-500">Número do Lote</p>
                  <p className="font-medium">{xmlPreview.numeroLote || 'N/A'}</p>
                </div>
                {xmlPreview.numeroProtocolo && (
                  <div className="bg-gray-50 p-3 rounded">
                    <p className="text-xs text-gray-500">Número do Protocolo</p>
                    <p className="font-medium text-green-600">{xmlPreview.numeroProtocolo}</p>
                  </div>
                )}
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-xs text-gray-500">Data de Envio</p>
                  <p className="font-medium">{xmlPreview.dataEnvio || 'N/A'}</p>
                </div>
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-xs text-gray-500">Registro ANS</p>
                  <p className="font-medium">{xmlPreview.registroANS || 'N/A'}</p>
                </div>
                {xmlPreview.valorTotal > 0 && (
                  <div className="bg-gray-50 p-3 rounded col-span-2">
                    <p className="text-xs text-gray-500">Valor Total</p>
                    <p className="font-bold text-blue-600">R$ {xmlPreview.valorTotal.toFixed(2)}</p>
                  </div>
                )}
              </div>
              
              {xmlPreview.guias.length > 0 && (
                <>
                  <h4 className="font-medium text-sm mb-2 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-blue-600" />
                    Guias ({xmlPreview.guias.length})
                  </h4>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {xmlPreview.guias.map((guia, idx) => (
                      <div key={idx} className="border rounded p-3 bg-gray-50">
                        <p className="font-medium text-sm">{guia.numeroGuia}</p>
                        {guia.numeroGuiaOperadora && (
                          <p className="text-xs text-gray-500">Guia Operadora: {guia.numeroGuiaOperadora}</p>
                        )}
                        {guia.carteira && (
                          <p className="text-xs text-gray-500">Carteira: {guia.carteira}</p>
                        )}
                        {guia.situacao && (
                          <p className="text-xs text-gray-500">Situação: {guia.situacao}</p>
                        )}
                        {guia.valorTotal > 0 && (
                          <p className="text-sm font-medium text-green-600 mt-1">R$ {guia.valorTotal.toFixed(2)}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
            
            <div className="p-4 border-t bg-gray-50 flex justify-end">
              <button onClick={() => setShowPreview(false)} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}