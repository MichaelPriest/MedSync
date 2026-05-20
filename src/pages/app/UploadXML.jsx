import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { 
  Upload, FileCode, X, CheckCircle, ArrowLeft,
  Loader, FileUp, AlertCircle, Building2, CreditCard,
  Send, Download, Eye, FileText, Hash, Calendar, Clock,
  Database, Save, List, Receipt, DollarSign, TrendingUp,
  TrendingDown, BarChart3, PieChart, Activity, ShieldCheck
} from 'lucide-react'

// =============================================
// COMPONENTE: UploadXML com suporte a Demonstrativo de Análise de Conta
// =============================================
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
  const [processStats, setProcessStats] = useState({
    totalGuias: 0,
    valorTotalInformado: 0,
    valorTotalProcessado: 0,
    valorTotalLiberado: 0,
    guiasComGlosa: 0,
    protocolo: ''
  })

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

  // Função para parsear XML e extrair informações (suporte a DEMONSTRATIVO_ANALISE_CONTA)
  const parseXML = (xmlText) => {
    const parser = new DOMParser()
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml')
    
    // Verificar se houve erro de parsing
    const parseError = xmlDoc.querySelector('parsererror')
    if (parseError) {
      throw new Error('Erro ao parsear XML: ' + parseError.textContent)
    }
    
    // Buscar o tipo de transação (suporte a namespace)
    const tipoTransacao = xmlDoc.querySelector('tipoTransacao')?.textContent || 
                          xmlDoc.querySelector('*|tipoTransacao')?.textContent ||
                          xmlDoc.querySelector('mensagemTISS')?.querySelector('tipoTransacao')?.textContent
    
    console.log('Tipo de transação encontrado:', tipoTransacao)
    
    let dados = {
      tipo: tipoTransacao,
      numeroLote: '',
      numeroProtocolo: '',
      dataEmissao: '',
      valorInformadoGeral: 0,
      valorProcessadoGeral: 0,
      valorLiberadoGeral: 0,
      guias: [],
      registroANS: '',
      nomeOperadora: '',
      cnpjOperadora: '',
      numeroDemonstrativo: ''
    }
    
    // Caso 1: DEMONSTRATIVO_ANALISE_CONTA
    if (tipoTransacao === 'DEMONSTRATIVO_ANALISE_CONTA') {
      console.log('Processando DEMONSTRATIVO_ANALISE_CONTA...')
      
      // Buscar dados do demonstrativo
      const demonstrativo = xmlDoc.querySelector('demonstrativoAnaliseConta')
      if (demonstrativo) {
        // Cabeçalho do demonstrativo
        const cabecalho = demonstrativo.querySelector('cabecalhoDemonstrativo')
        if (cabecalho) {
          dados.registroANS = cabecalho.querySelector('registroANS')?.textContent || ''
          dados.numeroDemonstrativo = cabecalho.querySelector('numeroDemonstrativo')?.textContent || ''
          dados.nomeOperadora = cabecalho.querySelector('nomeOperadora')?.textContent || ''
          dados.cnpjOperadora = cabecalho.querySelector('numeroCNPJ')?.textContent || ''
          dados.dataEmissao = cabecalho.querySelector('dataEmissao')?.textContent || ''
        }
        
        // Dados do protocolo
        const dadosProtocolo = demonstrativo.querySelector('dadosProtocolo')
        if (dadosProtocolo) {
          dados.numeroLote = dadosProtocolo.querySelector('numeroLotePrestador')?.textContent || ''
          dados.numeroProtocolo = dadosProtocolo.querySelector('numeroProtocolo')?.textContent || ''
          
          const valorInformadoProtocolo = parseFloat(dadosProtocolo.querySelector('valorInformadoProtocolo')?.textContent || '0')
          const valorProcessadoProtocolo = parseFloat(dadosProtocolo.querySelector('valorProcessadoProtocolo')?.textContent || '0')
          const valorLiberadoProtocolo = parseFloat(dadosProtocolo.querySelector('valorLiberadoProtocolo')?.textContent || '0')
          
          dados.valorInformadoGeral = valorInformadoProtocolo
          dados.valorProcessadoGeral = valorProcessadoProtocolo
          dados.valorLiberadoGeral = valorLiberadoProtocolo
          
          // Extrair guias
          const relacaoGuias = dadosProtocolo.querySelectorAll('relacaoGuias')
          relacaoGuias.forEach((guia, index) => {
            const numeroGuiaPrestador = guia.querySelector('numeroGuiaPrestador')?.textContent || `GUIA-${index}`
            const numeroGuiaOperadora = guia.querySelector('numeroGuiaOperadora')?.textContent || ''
            const senha = guia.querySelector('senha')?.textContent || ''
            const nomeBeneficiario = guia.querySelector('nomeBeneficiario')?.textContent || ''
            const numeroCarteira = guia.querySelector('numeroCarteira')?.textContent || ''
            const situacaoGuia = guia.querySelector('situacaoGuia')?.textContent || ''
            const valorInformadoGuia = parseFloat(guia.querySelector('valorInformadoGuia')?.textContent || '0')
            const valorProcessadoGuia = parseFloat(guia.querySelector('valorProcessadoGuia')?.textContent || '0')
            const valorLiberadoGuia = parseFloat(guia.querySelector('valorLiberadoGuia')?.textContent || '0')
            
            // Determinar se tem glosa
            const temGlosa = valorInformadoGuia > valorLiberadoGuia
            const valorGlosaGuia = temGlosa ? valorInformadoGuia - valorLiberadoGuia : 0
            
            dados.guias.push({ 
              numeroGuiaPrestador,
              numeroGuiaOperadora,
              senha,
              nomeBeneficiario,
              numeroCarteira,
              situacaoGuia,
              valorInformadoGuia,
              valorProcessadoGuia,
              valorLiberadoGuia,
              temGlosa,
              valorGlosaGuia
            })
          })
        }
        
        // Valores gerais
        dados.valorInformadoGeral = parseFloat(demonstrativo.querySelector('valorInformadoGeral')?.textContent || dados.valorInformadoGeral)
        dados.valorProcessadoGeral = parseFloat(demonstrativo.querySelector('valorProcessadoGeral')?.textContent || dados.valorProcessadoGeral)
        dados.valorLiberadoGeral = parseFloat(demonstrativo.querySelector('valorLiberadoGeral')?.textContent || dados.valorLiberadoGeral)
      }
      
    } else if (tipoTransacao === 'ENVIO_LOTE_GUIAS') {
      // Caso 2: ENVIO_LOTE_GUIAS
      dados.numeroLote = xmlDoc.querySelector('numeroLote')?.textContent || ''
      dados.dataEmissao = xmlDoc.querySelector('dataRegistroTransacao')?.textContent || ''
      dados.registroANS = xmlDoc.querySelector('destino')?.querySelector('registroANS')?.textContent || ''
      
      const guias = xmlDoc.querySelectorAll('guiaResumoInternacao, guiaConsulta, guiaSP-SADT')
      guias.forEach((guia, index) => {
        const numeroGuiaPrestador = guia.querySelector('numeroGuiaPrestador')?.textContent || `GUIA-${index}`
        const valorInformadoGuia = parseFloat(guia.querySelector('valorTotalGeral')?.textContent || '0')
        dados.guias.push({ 
          numeroGuiaPrestador,
          valorInformadoGuia,
          senha: guia.querySelector('senha')?.textContent || '',
          numeroCarteira: guia.querySelector('numeroCarteira')?.textContent || ''
        })
        dados.valorInformadoGeral += valorInformadoGuia
      })
      
    } else if (tipoTransacao === 'PROTOCOLO_RECEBIMENTO') {
      // Caso 3: PROTOCOLO_RECEBIMENTO
      const protocolo = xmlDoc.querySelector('protocoloRecebimento')
      dados.numeroLote = protocolo?.querySelector('numeroLote')?.textContent || ''
      dados.numeroProtocolo = protocolo?.querySelector('numeroProtocolo')?.textContent || ''
      dados.dataEmissao = protocolo?.querySelector('dataEnvioLote')?.textContent || ''
      dados.valorInformadoGeral = parseFloat(protocolo?.querySelector('valorTotalProtocolo')?.textContent || '0')
      dados.registroANS = protocolo?.querySelector('registroANS')?.textContent || ''
      
      const guias = xmlDoc.querySelectorAll('dadosGuias')
      guias.forEach((guia) => {
        const numeroGuiaPrestador = guia.querySelector('numeroGuiaPrestador')?.textContent || ''
        const numeroGuiaOperadora = guia.querySelector('numeroGuiaOperadora')?.textContent || ''
        const carteira = guia.querySelector('numeroCarteira')?.textContent || ''
        const situacao = guia.querySelector('situacaoGuia')?.textContent || ''
        dados.guias.push({ numeroGuiaPrestador, numeroGuiaOperadora, carteira, situacao })
      })
    }
    
    console.log('Dados extraídos do XML:', dados)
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
      
      // Calcular estatísticas
      const totalGuias = dados.guias.length
      const guiasComGlosa = dados.guias.filter(g => g.temGlosa || (g.valorInformadoGuia > g.valorLiberadoGuia)).length
      
      setProcessStats({
        totalGuias,
        valorTotalInformado: dados.valorInformadoGeral,
        valorTotalProcessado: dados.valorProcessadoGeral,
        valorTotalLiberado: dados.valorLiberadoGeral,
        guiasComGlosa,
        protocolo: dados.numeroProtocolo || ''
      })
      
      setShowPreview(true)
    } catch (error) {
      console.error('Erro ao ler XML:', error)
      alert('Erro ao ler arquivo XML: ' + error.message)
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
        
        const totalGuias = dados.guias.length
        const guiasComGlosa = dados.guias.filter(g => g.temGlosa || (g.valorInformadoGuia > g.valorLiberadoGuia)).length
        
        setProcessStats({
          totalGuias,
          valorTotalInformado: dados.valorInformadoGeral,
          valorTotalProcessado: dados.valorProcessadoGeral,
          valorTotalLiberado: dados.valorLiberadoGeral,
          guiasComGlosa,
          protocolo: dados.numeroProtocolo || ''
        })
        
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
      const xmlText = await arquivo.text()
      const dadosXml = parseXML(xmlText)
      
      let guiasSalvasList = []
      let totalInformado = 0
      let totalProcessado = 0
      let totalLiberado = 0
      let totalGlosa = 0
      
      // Processar cada guia
      for (const guiaData of dadosXml.guias) {
        setUploadProgress(prev => Math.min(prev + (100 / dadosXml.guias.length), 99))
        
        const guiaTissData = {
          tenant_id: conciliacao.tenant_id,
          conciliacao_id: id,
          unidade_id: conciliacao.unidade_id,
          convenio_id: conciliacao.convenio_id,
          numero_guia_prestador: guiaData.numeroGuiaPrestador,
          numero_guia_operadora: guiaData.numeroGuiaOperadora || '',
          senha: guiaData.senha || '',
          nome_beneficiario: guiaData.nomeBeneficiario || '',
          numero_carteira: guiaData.numeroCarteira || '',
          valor_informado_guia: guiaData.valorInformadoGuia || 0,
          valor_processado_guia: guiaData.valorProcessadoGuia || 0,
          valor_liberado_guia: guiaData.valorLiberadoGuia || 0,
          valor_glosa_guia: guiaData.valorGlosaGuia || (guiaData.valorInformadoGuia - guiaData.valorLiberadoGuia) || 0,
          status_conciliacao: guiaData.valorGlosaGuia > 0 || (guiaData.valorInformadoGuia > guiaData.valorLiberadoGuia) ? 'com_glosa' : 'pendente',
          data_realizacao: guiaData.dataInicioFat || null,
          created_at: new Date(),
          updated_at: new Date()
        }
        
        totalInformado += guiaTissData.valor_informado_guia
        totalProcessado += guiaTissData.valor_processado_guia
        totalLiberado += guiaTissData.valor_liberado_guia
        totalGlosa += guiaTissData.valor_glosa_guia
        
        // Verificar se a guia já existe
        const { data: existingGuia } = await supabase
          .from('guias_tiss')
          .select('id')
          .eq('numero_guia_prestador', guiaTissData.numero_guia_prestador)
          .eq('conciliacao_id', id)
          .maybeSingle()
        
        if (existingGuia) {
          const { error } = await supabase
            .from('guias_tiss')
            .update(guiaTissData)
            .eq('id', existingGuia.id)
          if (!error) guiasSalvasList.push({ ...guiaTissData, id: existingGuia.id, atualizado: true })
        } else {
          const { data: newGuia, error } = await supabase
            .from('guias_tiss')
            .insert(guiaTissData)
            .select()
            .single()
          if (!error && newGuia) guiasSalvasList.push({ ...newGuia, novo: true })
        }
      }
      
      // Atualizar conciliação com os valores totais
      const metadata = conciliacao.metadata || {}
      metadata.xml_processado = {
        tipo: dadosXml.tipo,
        numero_lote: dadosXml.numeroLote,
        numero_protocolo: dadosXml.numeroProtocolo,
        numero_demonstrativo: dadosXml.numeroDemonstrativo,
        nome_operadora: dadosXml.nomeOperadora,
        cnpj_operadora: dadosXml.cnpjOperadora,
        data_emissao: dadosXml.dataEmissao,
        total_guias: dadosXml.guias.length,
        valor_informado: totalInformado,
        valor_processado: totalProcessado,
        valor_liberado: totalLiberado,
        data_processamento: new Date().toISOString(),
        status: 'processado'
      }
      
      // Nome do arquivo para storage
      const fileName = `${conciliacao.tenant_id}/xmls/${Date.now()}_${arquivo.name}`
      
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('anexos')
        .upload(fileName, arquivo, { cacheControl: '3600', upsert: false })
      
      if (uploadError) throw uploadError
      
      const { data: { publicUrl } } = supabase.storage
        .from('anexos')
        .getPublicUrl(fileName)
      
      // Atualizar conciliação
      await supabase
        .from('conciliacoes')
        .update({ 
          arquivo_xml_url: publicUrl,
          metadata,
          valor_cobrado: totalInformado,
          valor_glosa: totalGlosa,
          protocolo: dadosXml.numeroProtocolo || conciliacao.protocolo,
          status: dadosXml.guias.length > 0 ? 'processada' : 'pendente',
          updated_at: new Date()
        })
        .eq('id', id)
      
      // Registrar anexo
      await supabase.from('anexos').insert({
        tenant_id: conciliacao.tenant_id,
        conciliacao_id: id,
        categoria: 'xml',
        nome: arquivo.name,
        descricao: `${dadosXml.tipo} - ${dadosXml.guias.length} guia(s) processada(s)`,
        url: publicUrl,
        tipo: arquivo.type,
        tamanho: arquivo.size
      })
      
      setUploadProgress(100)
      setGuiasSalvas(guiasSalvasList)
      setUploaded(true)
      
      // Mensagem de sucesso com detalhes
      const mensagem = `XML processado com sucesso!\n\n` +
        `Tipo: ${dadosXml.tipo}\n` +
        `Total de guias: ${guiasSalvasList.length}\n` +
        `Valor Informado: R$ ${totalInformado.toFixed(2)}\n` +
        `Valor Processado: R$ ${totalProcessado.toFixed(2)}\n` +
        `Valor Liberado: R$ ${totalLiberado.toFixed(2)}\n` +
        `Valor Glosa: R$ ${totalGlosa.toFixed(2)}`
      
      alert(mensagem)
      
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
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-gray-400" />
                <div>
                  <p className="text-xs text-gray-500">Unidade</p>
                  <p className="font-medium">{conciliacao?.unidades?.nome}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-gray-400" />
                <div>
                  <p className="text-xs text-gray-500">Convênio</p>
                  <p className="font-medium">{conciliacao?.convenios?.nome}</p>
                </div>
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
                        Formatos aceitos: ENVIO_LOTE_GUIAS, PROTOCOLO_RECEBIMENTO e DEMONSTRATIVO_ANALISE_CONTA (Padrão TISS ANS)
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
                        className="inline-block px-4 py-2 bg-blue-600 text-white rounded-lg cursor-pointer hover:bg-blue-700 transition"
                      >
                        Selecionar Arquivo
                      </label>
                      {arquivo && (
                        <>
                          <button
                            type="button"
                            onClick={() => { setArquivo(null); setXmlPreview(null); setShowPreview(false) }}
                            className="ml-2 px-4 py-2 border rounded-lg hover:bg-gray-50 transition"
                          >
                            Remover
                          </button>
                          {xmlPreview && (
                            <button
                              type="button"
                              onClick={() => setShowPreview(true)}
                              className="ml-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition"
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
                    <span>Processando guias...</span>
                    <span>{Math.round(uploadProgress)}%</span>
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
                      <li>✓ • Extrair todas as guias do XML (suporte a DEMONSTRATIVO_ANALISE_CONTA)</li>
                      <li>✓ • Salvar cada guia na tabela <strong>guias_tiss</strong></li>
                      <li>✓ • Extrair protocolos, números de lote e demonstrativos</li>
                      <li>✓ • Calcular valores totais e glosas automaticamente</li>
                      <li>✓ • Atualizar a conciliação com os valores processados</li>
                    </ul>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t">
                <Link to="/conciliacao" className="px-4 py-2 border rounded-lg hover:bg-gray-50 transition">
                  Cancelar
                </Link>
                <button
                  type="submit"
                  disabled={saving || !arquivo || uploaded}
                  className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2 transition"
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
                <BarChart3 className="w-4 h-4 text-green-600" />
                Resumo do Processamento
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                <div className="bg-blue-50 p-3 rounded-lg text-center">
                  <FileText className="w-5 h-5 text-blue-600 mx-auto mb-1" />
                  <p className="text-2xl font-bold text-blue-700">{guiasSalvas.length}</p>
                  <p className="text-xs text-gray-600">Guias Processadas</p>
                </div>
                <div className="bg-green-50 p-3 rounded-lg text-center">
                  <DollarSign className="w-5 h-5 text-green-600 mx-auto mb-1" />
                  <p className="text-2xl font-bold text-green-700">R$ {processStats.valorTotalInformado.toFixed(2)}</p>
                  <p className="text-xs text-gray-600">Valor Informado</p>
                </div>
                <div className="bg-yellow-50 p-3 rounded-lg text-center">
                  <TrendingDown className="w-5 h-5 text-yellow-600 mx-auto mb-1" />
                  <p className="text-2xl font-bold text-yellow-700">R$ {(processStats.valorTotalInformado - processStats.valorTotalLiberado).toFixed(2)}</p>
                  <p className="text-xs text-gray-600">Valor Glosa</p>
                </div>
                <div className="bg-purple-50 p-3 rounded-lg text-center">
                  <Activity className="w-5 h-5 text-purple-600 mx-auto mb-1" />
                  <p className="text-2xl font-bold text-purple-700">{processStats.guiasComGlosa}</p>
                  <p className="text-xs text-gray-600">Guias com Glosa</p>
                </div>
              </div>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {guiasSalvas.slice(0, 10).map((guia, idx) => (
                  <div key={idx} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                    <div>
                      <p className="font-medium text-sm">{guia.numero_guia_prestador || guia.numeroGuiaPrestador}</p>
                      <p className="text-xs text-gray-500">
                        R$ {(guia.valor_informado_guia || guia.valorInformadoGuia || 0).toFixed(2)}
                      </p>
                    </div>
                    <span className={`text-xs px-2 py-1 rounded-full ${(guia.valor_glosa_guia > 0 || (guia.valorInformadoGuia > guia.valorLiberadoGuia)) ? 'bg-yellow-100 text-yellow-700' : 'bg-green-100 text-green-700'}`}>
                      {(guia.valor_glosa_guia > 0 || (guia.valorInformadoGuia > guia.valorLiberadoGuia)) ? 'Com Glosa' : 'OK'}
                    </span>
                  </div>
                ))}
                {guiasSalvas.length > 10 && (
                  <div className="text-center text-sm text-gray-500 pt-2">
                    + {guiasSalvas.length - 10} outras guias
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal de Preview do XML */}
      {showPreview && xmlPreview && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[85vh] overflow-hidden mx-4">
            <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50">
              <div>
                <h3 className="font-bold text-gray-900 flex items-center gap-2">
                  <FileCode className="w-5 h-5 text-blue-600" />
                  Preview do XML
                </h3>
                <p className="text-sm text-gray-600">Tipo: {xmlPreview.tipo}</p>
              </div>
              <button onClick={() => setShowPreview(false)} className="p-1.5 hover:bg-white/50 rounded">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-4 overflow-y-auto max-h-[calc(85vh-120px)]">
              {/* Cabeçalho do Demonstrativo */}
              <div className="grid grid-cols-2 gap-3 mb-4">
                {xmlPreview.numeroDemonstrativo && (
                  <div className="bg-purple-50 p-3 rounded">
                    <p className="text-xs text-gray-500">Nº Demonstrativo</p>
                    <p className="font-medium text-purple-700">{xmlPreview.numeroDemonstrativo}</p>
                  </div>
                )}
                {xmlPreview.nomeOperadora && (
                  <div className="bg-sky-50 p-3 rounded">
                    <p className="text-xs text-gray-500">Operadora</p>
                    <p className="font-medium text-sky-700">{xmlPreview.nomeOperadora}</p>
                  </div>
                )}
                {xmlPreview.cnpjOperadora && (
                  <div className="bg-sky-50 p-3 rounded">
                    <p className="text-xs text-gray-500">CNPJ Operadora</p>
                    <p className="font-mono text-sm">{xmlPreview.cnpjOperadora}</p>
                  </div>
                )}
                {xmlPreview.numeroLote && (
                  <div className="bg-gray-50 p-3 rounded">
                    <p className="text-xs text-gray-500">Número do Lote</p>
                    <p className="font-medium">{xmlPreview.numeroLote}</p>
                  </div>
                )}
                {xmlPreview.numeroProtocolo && (
                  <div className="bg-green-50 p-3 rounded">
                    <p className="text-xs text-gray-500">Número do Protocolo</p>
                    <p className="font-medium text-green-600">{xmlPreview.numeroProtocolo}</p>
                  </div>
                )}
                {xmlPreview.dataEmissao && (
                  <div className="bg-gray-50 p-3 rounded">
                    <p className="text-xs text-gray-500">Data de Emissão</p>
                    <p className="font-medium">{xmlPreview.dataEmissao}</p>
                  </div>
                )}
                {xmlPreview.registroANS && (
                  <div className="bg-gray-50 p-3 rounded">
                    <p className="text-xs text-gray-500">Registro ANS</p>
                    <p className="font-medium">{xmlPreview.registroANS}</p>
                  </div>
                )}
              </div>
              
              {/* Resumo de Valores */}
              {(xmlPreview.valorInformadoGeral > 0 || xmlPreview.valorProcessadoGeral > 0) && (
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-4 mb-4">
                  <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                    <PieChart className="w-4 h-4 text-blue-600" />
                    Resumo de Valores
                  </h4>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="text-center">
                      <p className="text-xs text-gray-500">Valor Informado</p>
                      <p className="text-xl font-bold text-blue-600">R$ {xmlPreview.valorInformadoGeral.toFixed(2)}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-xs text-gray-500">Valor Processado</p>
                      <p className="text-xl font-bold text-gray-600">R$ {xmlPreview.valorProcessadoGeral.toFixed(2)}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-xs text-gray-500">Valor Liberado</p>
                      <p className="text-xl font-bold text-green-600">R$ {xmlPreview.valorLiberadoGeral.toFixed(2)}</p>
                    </div>
                  </div>
                  {xmlPreview.valorInformadoGeral > xmlPreview.valorLiberadoGeral && (
                    <div className="mt-3 pt-2 border-t border-blue-200 text-center">
                      <p className="text-sm font-medium text-amber-600">
                        Glosa Total: R$ {(xmlPreview.valorInformadoGeral - xmlPreview.valorLiberadoGeral).toFixed(2)}
                      </p>
                    </div>
                  )}
                </div>
              )}
              
              {/* Lista de Guias */}
              {xmlPreview.guias.length > 0 && (
                <>
                  <h4 className="font-medium text-sm mb-3 flex items-center gap-2">
                    <List className="w-4 h-4 text-blue-600" />
                    Guias ({xmlPreview.guias.length})
                  </h4>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {xmlPreview.guias.slice(0, 20).map((guia, idx) => (
                      <div key={idx} className="border rounded-lg p-3 bg-gray-50 hover:bg-gray-100 transition">
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <p className="font-medium text-sm">
                              {guia.numeroGuiaPrestador || guia.numeroGuia}
                            </p>
                            {guia.numeroGuiaOperadora && (
                              <p className="text-xs text-gray-500">Guia Operadora: {guia.numeroGuiaOperadora}</p>
                            )}
                            {guia.nomeBeneficiario && (
                              <p className="text-xs text-gray-600">Beneficiário: {guia.nomeBeneficiario}</p>
                            )}
                            {guia.senha && (
                              <p className="text-xs text-gray-500">Senha: {guia.senha}</p>
                            )}
                            {guia.numeroCarteira && (
                              <p className="text-xs text-gray-500">Carteira: {guia.numeroCarteira}</p>
                            )}
                          </div>
                          <div className="text-right">
                            {guia.valorInformadoGuia > 0 && (
                              <p className="font-medium text-gray-900">
                                R$ {guia.valorInformadoGuia.toFixed(2)}
                              </p>
                            )}
                            {guia.valorLiberadoGuia > 0 && (
                              <p className="text-xs text-green-600">
                                Liberado: R$ {guia.valorLiberadoGuia.toFixed(2)}
                              </p>
                            )}
                            {guia.temGlosa && (
                              <span className="inline-block mt-1 text-xs px-2 py-0.5 bg-yellow-100 text-yellow-700 rounded-full">
                                Com Glosa
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                    {xmlPreview.guias.length > 20 && (
                      <div className="text-center text-sm text-gray-500 pt-2">
                        + {xmlPreview.guias.length - 20} outras guias
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
            
            <div className="p-4 border-t bg-gray-50 flex justify-end gap-3">
              <button onClick={() => setShowPreview(false)} className="px-4 py-2 border rounded-lg hover:bg-white transition">
                Fechar
              </button>
              <button 
                onClick={() => {
                  setShowPreview(false)
                  // Se já tiver arquivo, processar
                  if (arquivo && !uploaded) {
                    const event = new Event('submit')
                    document.querySelector('form')?.dispatchEvent(event)
                  }
                }}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
              >
                Processar Agora
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
