import { swalConfirmText, swalInfo } from '../../lib/swal'
import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { abrirAnexoPrivado } from '../../services/anexosService'
import {
  ArrowLeft, FileCode, Save, CheckCircle, AlertCircle,
  DollarSign, Calendar, Hash, User, Building2, CreditCard,
  FileText, Clock, ChevronDown, ChevronRight, Edit, X,
  Plus, Trash2, Eye, Paperclip, Upload, Image, File,
  Database, Search, Info, Loader, ExternalLink, HelpCircle,
  Receipt, Check, Printer, XCircle, FileSpreadsheet, UploadCloud
} from 'lucide-react'

// =============================================
// COMPONENTE: StatusBadge
// =============================================
const StatusBadge = ({ status, valorGlosa, valorPago }) => {
  let finalStatus = status
  let tooltip = ''

  if (status === 'conciliada' || (valorPago && valorPago > 0)) {
    finalStatus = 'conciliada'
    tooltip = 'Guia conciliada - pagamento confirmado'
  } else if (valorGlosa && valorGlosa > 0) {
    finalStatus = 'com_glosa'
    tooltip = 'Guia com glosa - valor não pago'
  } else if (status === 'pendente') {
    finalStatus = 'pendente'
    tooltip = 'Aguardando processamento'
  }

  const styles = {
    pendente: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    com_glosa: 'bg-red-100 text-red-700 border-red-200',
    conciliada: 'bg-green-100 text-green-700 border-green-200',
    cancelada: 'bg-gray-100 text-gray-700 border-gray-200'
  }

  const labels = {
    pendente: 'Pendente',
    com_glosa: 'Com Glosa',
    conciliada: 'Conciliada',
    cancelada: 'Cancelada'
  }

  const icons = {
    pendente: <Clock className="w-3 h-3" />,
    com_glosa: <AlertCircle className="w-3 h-3" />,
    conciliada: <CheckCircle className="w-3 h-3" />,
    cancelada: <XCircle className="w-3 h-3" />
  }

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${styles[finalStatus] || 'bg-gray-100 text-gray-700 border-gray-200'}`}
      title={tooltip}
    >
      {icons[finalStatus]}
      {labels[finalStatus] || finalStatus}
    </span>
  )
}

// =============================================
// COMPONENTE: Tooltip
// =============================================
const Tooltip = ({ children, content }) => {
  const [show, setShow] = useState(false)

  return (
    <div className="relative inline-block">
      <span
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        className="cursor-help"
      >
        {children}
      </span>
      {show && (
        <div className="absolute z-50 px-2 py-1 text-xs text-white bg-gray-900 rounded shadow-lg -top-8 left-1/2 transform -translate-x-1/2 whitespace-nowrap">
          {content}
          <div className="absolute w-2 h-2 bg-gray-900 transform rotate-45 -bottom-1 left-1/2 -translate-x-1/2"></div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: SecaoAnexos (COM UPLOAD EM MASSA)
// =============================================
const SecaoAnexos = ({ anexos, guiaId, tenantId, onRefresh }) => {
  const [expanded, setExpanded] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [descricao, setDescricao] = useState('')
  const [error, setError] = useState(null)
  const [uploadProgress, setUploadProgress] = useState({})
  const [arquivosSelecionados, setArquivosSelecionados] = useState([])

  const handleFilesSelect = (e) => {
    const files = Array.from(e.target.files)
    setArquivosSelecionados(files)
  }

  const handleUploadMultiplos = async () => {
    if (arquivosSelecionados.length === 0) {
      void swalInfo('Aviso', 'Selecione pelo menos um arquivo')
      return
    }

    setUploading(true)
    setError(null)

    let sucesso = 0
    let falhas = 0

    for (const file of arquivosSelecionados) {
      try {
        // Atualizar progresso
        setUploadProgress(prev => ({ ...prev, [file.name]: 'uploading' }))

        const fileName = `${tenantId}/guias/${guiaId}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`

        // Upload para storage
        const { error: uploadError } = await supabase.storage
          .from('anexos')
          .upload(fileName, file, {
            cacheControl: '3600',
            upsert: false
          })

        if (uploadError) throw uploadError

        const { data: { publicUrl } } = supabase.storage
          .from('anexos')
          .getPublicUrl(fileName)

        // Inserir na tabela anexos
        const anexoData = {
          tenant_id: tenantId,
          guia_tiss_id: guiaId,
          categoria: 'guia',
          nome: file.name,
          descricao: descricao || null,
          url: publicUrl,
          tipo: file.type,
          tamanho: file.size,
          created_at: new Date(),
          updated_at: new Date()
        }

        // Remover campos undefined
        Object.keys(anexoData).forEach(key => {
          if (anexoData[key] === undefined) delete anexoData[key]
        })

        const { error: insertError } = await supabase
          .from('anexos')
          .insert(anexoData)

        if (insertError) throw insertError

        setUploadProgress(prev => ({ ...prev, [file.name]: 'success' }))
        sucesso++

      } catch (error) {
        console.error(`Erro ao enviar ${file.name}:`, error)
        setUploadProgress(prev => ({ ...prev, [file.name]: 'error', error: error.message }))
        falhas++
      }
    }

    // Reset após concluir
    setTimeout(() => {
      setUploadProgress({})
      setArquivosSelecionados([])
      setDescricao('')
      setShowForm(false)
      onRefresh()

      if (sucesso > 0) {
        void swalInfo('Aviso', `${sucesso} arquivo(s) enviado(s) com sucesso!${falhas > 0 ? ` ${falhas} falha(s).` : ''}`)
      } else {
        void swalInfo('Aviso', `Falha ao enviar ${falhas} arquivo(s)`)
      }
    }, 1500)

    setUploading(false)
  }

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const getFileIcon = (tipo) => {
    if (tipo?.includes('image')) return <Image className="w-4 h-4 text-blue-600" />
    if (tipo?.includes('pdf')) return <File className="w-4 h-4 text-red-600" />
    if (tipo?.includes('sheet') || tipo?.includes('excel')) return <FileSpreadsheet className="w-4 h-4 text-green-600" />
    if (tipo?.includes('document') || tipo?.includes('word')) return <FileText className="w-4 h-4 text-blue-600" />
    return <FileCode className="w-4 h-4 text-purple-600" />
  }

  const limparSelecao = () => {
    setArquivosSelecionados([])
    setUploadProgress({})
  }

  return (
    <div className="bg-white rounded-lg shadow-sm">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 rounded-t-lg hover:bg-gray-100 transition"
      >
        <div className="flex items-center gap-2">
          <Paperclip className="w-4 h-4 text-gray-500" />
          <span className="font-medium text-sm">Anexos da Guia</span>
          {anexos && anexos.length > 0 && (
            <span className="px-1.5 py-0.5 bg-blue-100 text-blue-700 text-xs rounded-full">{anexos.length}</span>
          )}
        </div>
        {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
      </button>

      {expanded && (
        <div className="p-3 sm:p-4">
          {error && (
            <div className="mb-3 p-2 bg-red-50 border border-red-200 rounded text-xs text-red-700">
              <AlertCircle className="w-3 h-3 inline mr-1" />
              Erro: {error}
            </div>
          )}

          {/* Lista de anexos existentes */}
          {!anexos || anexos.length === 0 ? (
            <div className="text-center py-6 border-2 border-dashed border-gray-200 rounded-lg mb-4">
              <Paperclip className="w-8 h-8 text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-500">Nenhum anexo</p>
              <p className="text-xs text-gray-400">Clique em "Adicionar anexos" para fazer upload</p>
            </div>
          ) : (
            <div className="space-y-2 mb-4 max-h-64 overflow-y-auto">
              {anexos.map((anexo) => (
                <div key={anexo.id} className="group flex flex-col gap-3 rounded-lg border p-3 transition hover:bg-gray-50 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="p-2 bg-gray-100 rounded-lg">
                      {getFileIcon(anexo.tipo)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{anexo.nome}</p>
                      <div className="flex items-center gap-2 text-xs text-gray-400">
                        <span>{new Date(anexo.created_at).toLocaleDateString('pt-BR')}</span>
                        <span>•</span>
                        <span>{formatFileSize(anexo.tamanho)}</span>
                      </div>
                      {anexo.descricao && (
                        <p className="text-xs text-gray-500 truncate mt-0.5">{anexo.descricao}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex w-full items-center justify-end gap-1 opacity-100 transition sm:w-auto sm:opacity-0 sm:group-hover:opacity-100">
                    <button
                      onClick={() => abrirAnexoPrivado(anexo).catch((error) => { console.error('Erro ao abrir anexo:', error); void swalInfo('Aviso', 'Não foi possível abrir o anexo.') })}
                      className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded transition"
                      title="Visualizar"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      onClick={async () => {
                        if (await swalConfirmText(`Excluir "${anexo.nome}"?`)) {
                          const { error } = await supabase
                            .from('anexos')
                            .delete()
                            .eq('id', anexo.id)
                          if (error) {
                            void swalInfo('Aviso', 'Erro ao excluir: ' + error.message)
                          } else {
                            onRefresh()
                          }
                        }
                      }}
                      className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded transition"
                      title="Excluir"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Formulário de upload em massa */}
          <div className="mt-3">
            {!showForm ? (
              <button
                onClick={() => setShowForm(true)}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-blue-100 px-3 py-2 text-sm font-medium text-blue-600 transition hover:bg-blue-50 hover:text-blue-700 sm:w-auto sm:justify-start sm:border-0 sm:px-0"
              >
                <Upload className="w-4 h-4" /> Adicionar anexos
              </button>
            ) : (
              <div className="space-y-3 rounded-lg border bg-gray-50 p-3 sm:p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-700">Upload de Arquivos</span>
                  <button
                    onClick={() => {
                      setShowForm(false)
                      setArquivosSelecionados([])
                      setUploadProgress({})
                      setDescricao('')
                    }}
                    className="hover:bg-gray-200 rounded p-1 transition"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Descrição (opcional - será aplicada a todos)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Documentos da glosa, Comprovantes..."
                    value={descricao}
                    onChange={(e) => setDescricao(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Selecionar Arquivos
                  </label>
                  <div className="cursor-pointer rounded-lg border-2 border-dashed border-gray-300 bg-white p-3 text-center transition hover:border-blue-400 sm:p-4">
                    <input
                      type="file"
                      multiple
                      onChange={handleFilesSelect}
                      className="hidden"
                      id="multi-upload"
                      accept=".pdf,.jpg,.jpeg,.png,.xls,.xlsx,.doc,.docx,.txt"
                    />
                    <label
                      htmlFor="multi-upload"
                      className="cursor-pointer flex flex-col items-center gap-2"
                    >
                      <UploadCloud className="w-8 h-8 text-gray-400" />
                      <span className="text-sm text-gray-600">Clique para selecionar ou arraste arquivos</span>
                      <span className="text-xs text-gray-400">PDF, imagens, planilhas, documentos - até 10MB por arquivo</span>
                    </label>
                  </div>
                </div>

                {/* Lista de arquivos selecionados com progresso */}
                {arquivosSelecionados.length > 0 && (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    <div className="flex items-center justify-between text-xs font-medium text-gray-600 mb-1">
                      <span>{arquivosSelecionados.length} arquivo(s) selecionado(s)</span>
                      <button
                        onClick={limparSelecao}
                        className="text-red-500 hover:text-red-600 text-xs"
                      >
                        Limpar todos
                      </button>
                    </div>
                    {arquivosSelecionados.map((file, idx) => {
                      const status = uploadProgress[file.name]
                      return (
                        <div key={idx} className="flex items-center justify-between p-2 bg-white rounded border">
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            {getFileIcon(file.type)}
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-medium truncate">{file.name}</p>
                              <p className="text-xs text-gray-400">{formatFileSize(file.size)}</p>
                            </div>
                          </div>
                          <div className="ml-2">
                            {status === 'uploading' && (
                              <Loader className="w-4 h-4 animate-spin text-blue-500" />
                            )}
                            {status === 'success' && (
                              <CheckCircle className="w-4 h-4 text-green-500" />
                            )}
                            {status === 'error' && (
                              <AlertCircle className="w-4 h-4 text-red-500" />
                            )}
                            {!status && (
                              <div className="w-4 h-4" />
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

                <div className="flex flex-col gap-2 pt-2 sm:flex-row">
                  <button
                    onClick={handleUploadMultiplos}
                    disabled={uploading || arquivosSelecionados.length === 0}
                    className="flex-1 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed transition"
                  >
                    {uploading ? (
                      <Loader className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    {uploading ? 'Enviando...' : `Enviar ${arquivosSelecionados.length} arquivo(s)`}
                  </button>
                  <button
                    onClick={() => {
                      setShowForm(false)
                      setArquivosSelecionados([])
                      setUploadProgress({})
                      setDescricao('')
                    }}
                    className="w-full rounded-lg border px-3 py-2 text-sm transition hover:bg-gray-100 sm:w-auto"
                  >
                    Cancelar
                  </button>
                </div>

                <div className="text-xs text-gray-400 text-center">
                  💡 Dica: Você pode selecionar múltiplos arquivos de uma vez (Ctrl+Click ou Shift+Click)
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: ModalPagamento
// =============================================
const ModalPagamento = ({ isOpen, onClose, onConfirm, guia, loading }) => {
  const [valorPago, setValorPago] = useState('')

  if (!isOpen || !guia) return null

  const valorMaximo = (guia.valor_informado_guia || 0) - (guia.valor_glosa_guia || 0)

  const handleConfirm = () => {
    const valor = parseFloat(valorPago)
    if (isNaN(valor) || valor <= 0) {
      void swalInfo('Aviso', 'Informe um valor válido')
      return
    }
    if (valor > valorMaximo) {
      void swalInfo('Aviso', `Valor não pode ser maior que R$ ${valorMaximo.toLocaleString('pt-BR')}`)
      return
    }
    onConfirm(guia.id, valor)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4">
      <div className="max-h-[calc(100dvh-1rem)] w-full overflow-y-auto rounded-xl bg-white shadow-2xl sm:max-h-[90vh] sm:max-w-md">
        <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-green-50 to-emerald-50">
          <div>
            <h3 className="font-bold text-gray-900">Registrar Pagamento</h3>
            <p className="text-sm text-gray-600">Guia: {guia.numero_guia_prestador || guia.numero_guia_operadora}</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/50 rounded">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="bg-gray-50 p-3 rounded-lg">
            <div className="flex justify-between mb-2">
              <span className="text-sm text-gray-600">Valor Informado:</span>
              <span className="font-bold">R$ {guia.valor_informado_guia?.toLocaleString('pt-BR') || '0,00'}</span>
            </div>
            {guia.valor_glosa_guia > 0 && (
              <div className="flex justify-between mb-2">
                <span className="text-sm text-gray-600">Valor Glosa:</span>
                <span className="font-bold text-red-600">R$ {guia.valor_glosa_guia?.toLocaleString('pt-BR')}</span>
              </div>
            )}
            <div className="flex justify-between pt-2 border-t">
              <span className="text-sm text-gray-600">Valor a Pagar:</span>
              <span className="font-bold text-green-600">R$ {valorMaximo.toLocaleString('pt-BR')}</span>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Valor Pago (R$)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              max={valorMaximo}
              value={valorPago}
              onChange={(e) => setValorPago(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg"
              placeholder="Digite o valor pago"
              autoFocus
            />
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t bg-gray-50 p-4 sm:flex-row sm:justify-end">
          <button onClick={onClose} className="w-full rounded-lg border px-4 py-2 text-sm hover:bg-white sm:w-auto">
            Cancelar
          </button>
          <button onClick={handleConfirm} disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm text-white hover:bg-green-700 sm:w-auto">
            {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            Registrar Pagamento
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function DetalhesGuia() {
  const { guiaId } = useParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [buscandoDescricao, setBuscandoDescricao] = useState(false)
  const [guia, setGuia] = useState(null)
  const [conciliacao, setConciliacao] = useState(null)
  const [glosa, setGlosa] = useState(null)
  const [anexos, setAnexos] = useState([])
  const [procedimentosExpanded, setProcedimentosExpanded] = useState(true)
  const [editMode, setEditMode] = useState(false)
  const [modalPagamentoOpen, setModalPagamentoOpen] = useState(false)
  const [pageError, setPageError] = useState(null)
  const [formData, setFormData] = useState({
    status_conciliacao: '',
    observacoes: '',
    valor_glosa_manual: '',
    codigo_glosa_manual: '',
    descricao_glosa_manual: '',
    motivo_glosa: ''
  })
  const [descricaoEncontrada, setDescricaoEncontrada] = useState(null)

  useEffect(() => {
    carregarDados()
  }, [guiaId])

  const buscarDescricaoGlosaOnline = async (codigo) => {
    if (!codigo || codigo.length < 2) {
      setDescricaoEncontrada(null)
      return null
    }

    setBuscandoDescricao(true)
    try {
      const { data, error } = await supabase
        .rpc('buscar_descricao_glosa', { codigo_glosa: codigo })

      if (error) throw error

      if (data) {
        setDescricaoEncontrada(data)
        setFormData(prev => ({ ...prev, descricao_glosa_manual: data }))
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
      setBuscandoDescricao(false)
    }
  }

  const handleCodigoGlosaChange = async (e) => {
    const codigo = e.target.value
    setFormData({ ...formData, codigo_glosa_manual: codigo })

    if (codigo && codigo.trim()) {
      await buscarDescricaoGlosaOnline(codigo.trim())
    } else {
      setDescricaoEncontrada(null)
    }
  }

  const carregarDados = async () => {
    setLoading(true)
    setPageError(null)
    try {
      // Carregar guia
      const { data: guiaData, error: guiaError } = await supabase
        .from('guias_tiss')
        .select('*')
        .eq('id', guiaId)
        .single()

      if (guiaError) throw guiaError
      setGuia(guiaData)

      // Carregar anexos da guia - com tratamento de erro
      try {
        const { data: anexosData, error: anexosError } = await supabase
          .from('anexos')
          .select('*')
          .eq('guia_tiss_id', guiaId)
          .order('created_at', { ascending: false })

        if (anexosError) {
          console.warn('Erro ao carregar anexos:', anexosError)
          setAnexos([])
        } else {
          setAnexos(anexosData || [])
        }
      } catch (anexosErr) {
        console.warn('Erro ao carregar anexos:', anexosErr)
        setAnexos([])
      }

      if (guiaData?.conciliacao_id) {
        // Carregar conciliação
        const { data: concData } = await supabase
          .from('conciliacoes')
          .select('*, unidades(nome), convenios(nome)')
          .eq('id', guiaData.conciliacao_id)
          .single()
        setConciliacao(concData)

        // Verificar se já existe glosa para esta guia
        const { data: glosaData } = await supabase
          .from('glosas')
          .select('*')
          .eq('guia_tiss_id', guiaId)
          .maybeSingle()
        setGlosa(glosaData)

        if (glosaData) {
          setFormData({
            status_conciliacao: guiaData.status_conciliacao || 'com_glosa',
            observacoes: glosaData.motivo || '',
            valor_glosa_manual: glosaData.valor?.toString() || '',
            codigo_glosa_manual: glosaData.codigo_glosa || '',
            descricao_glosa_manual: glosaData.descricao || '',
            motivo_glosa: glosaData.motivo || ''
          })
        } else {
          setFormData({
            status_conciliacao: guiaData.status_conciliacao || 'pendente',
            observacoes: '',
            valor_glosa_manual: guiaData.valor_glosa_guia?.toString() || '',
            codigo_glosa_manual: guiaData.codigo_glosa || '',
            descricao_glosa_manual: guiaData.descricao_glosa || '',
            motivo_glosa: guiaData.motivo_glosa || ''
          })
          if (guiaData.codigo_glosa) {
            await buscarDescricaoGlosaOnline(guiaData.codigo_glosa)
          }
        }
      }
    } catch (error) {
      console.error('Erro ao carregar:', error)
      setPageError(error.message)
    } finally {
      setLoading(false)
    }
  }

  const recalcularTotaisConciliacao = async () => {
    try {
      const { data: guiasData } = await supabase
        .from('guias_tiss')
        .select('*')
        .eq('conciliacao_id', guia?.conciliacao_id)

      const totalPago = guiasData?.reduce((sum, g) => sum + (g.valor_pago_guia || 0), 0) || 0
      const totalGlosa = guiasData?.reduce((sum, g) => sum + (g.valor_glosa_guia || 0), 0) || 0
      const totalCobrado = guiasData?.reduce((sum, g) => sum + (g.valor_informado_guia || 0), 0) || 0

      let statusConciliacao = 'pendente'
      if (totalPago >= totalCobrado) {
        statusConciliacao = 'conciliada'
      } else if (totalGlosa > 0) {
        statusConciliacao = 'processada'
      }

      await supabase
        .from('conciliacoes')
        .update({
          valor_pago: totalPago,
          valor_glosa: totalGlosa,
          status: statusConciliacao,
          updated_at: new Date()
        })
        .eq('id', guia?.conciliacao_id)
    } catch (error) {
      console.error('Erro ao recalcular totais:', error)
    }
  }

  const handleRegistrarPagamento = async (guiaId, valorPago) => {
    setSaving(true)
    try {
      await supabase
        .from('guias_tiss')
        .update({
          valor_pago_guia: valorPago,
          status_conciliacao: 'conciliada',
          data_pagamento: new Date().toISOString().split('T')[0],
          updated_at: new Date()
        })
        .eq('id', guiaId)

      await recalcularTotaisConciliacao()
      await carregarDados()
      setModalPagamentoOpen(false)
      void swalInfo('Aviso', 'Pagamento registrado com sucesso!')
    } catch (error) {
      console.error('Erro ao registrar pagamento:', error)
      void swalInfo('Aviso', 'Erro ao registrar pagamento')
    } finally {
      setSaving(false)
    }
  }

  const handleSalvar = async () => {
    setSaving(true)
    try {
      // Atualizar status da guia
      await supabase
        .from('guias_tiss')
        .update({
          status_conciliacao: formData.status_conciliacao,
          updated_at: new Date()
        })
        .eq('id', guiaId)

      const valorGlosa = parseFloat(formData.valor_glosa_manual) || 0

      if (valorGlosa > 0) {
        const glosaData = {
          tenant_id: guia.tenant_id,
          conciliacao_id: guia.conciliacao_id,
          unidade_id: guia.unidade_id,
          convenio_id: guia.convenio_id,
          guia_tiss_id: guiaId,
          codigo_glosa: formData.codigo_glosa_manual || guia.codigo_glosa || 'N/A',
          descricao: formData.descricao_glosa_manual || guia.descricao_glosa || 'Glosa da guia',
          motivo: formData.motivo_glosa || formData.observacoes || null,
          valor: valorGlosa,
          status: 'pendente',
          data_identificacao: new Date().toISOString().split('T')[0],
          possui_recurso: false,
          metadata: {
            origem: 'manual',
            codigo_ans: formData.codigo_glosa_manual
          }
        }

        if (glosa?.id) {
          await supabase.from('glosas').update(glosaData).eq('id', glosa.id)
        } else {
          await supabase.from('glosas').insert(glosaData)
          const novoTotal = (conciliacao?.valor_glosa || 0) + valorGlosa
          await supabase.from('conciliacoes').update({ valor_glosa: novoTotal }).eq('id', guia.conciliacao_id)
        }
      }

      void swalInfo('Aviso', 'Guia atualizada com sucesso!')
      carregarDados()
      setEditMode(false)
    } catch (error) {
      console.error('Erro ao salvar:', error)
      void swalInfo('Aviso', 'Erro ao salvar alterações')
    } finally {
      setSaving(false)
    }
  }

  const handleIrParaRecurso = () => {
    navigate(`/conciliacao/recursos/${guia.conciliacao_id}`)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (!guia) {
    return (
      <div className="p-8 text-center">
        <p className="text-gray-500">{pageError ? `Erro ao carregar a guia: ${pageError}` : 'Guia não encontrada'}</p>
        <Link to="/conciliacao" className="text-blue-600 hover:underline mt-4 block">Voltar</Link>
      </div>
    )
  }

  const valorPendente = (guia.valor_informado_guia || 0) - (guia.valor_pago_guia || 0) - (guia.valor_glosa_guia || 0)
  const isPaga = guia.valor_pago_guia > 0

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="border-b bg-white px-3 py-3 sm:px-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <Link to={`/conciliacao/guias/${guia.conciliacao_id}`} className="p-1.5 hover:bg-gray-100 rounded-lg">
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </Link>
            <div className="min-w-0">
              <h1 className="flex flex-wrap items-center gap-2 text-lg font-bold text-gray-900">
                <FileCode className="w-5 h-5 text-blue-600" />
                Detalhes da Guia
              </h1>
              <p className="break-all text-sm text-gray-600">
                {guia.numero_guia_prestador || guia.numero_guia_operadora}
              </p>
            </div>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
            <StatusBadge
              status={guia.status_conciliacao}
              valorGlosa={guia.valor_glosa_guia}
              valorPago={guia.valor_pago_guia}
            />
            {!editMode && !isPaga && (
              <>
                <button onClick={() => setEditMode(true)} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm hover:bg-gray-50 sm:flex-none sm:py-1.5">
                  <Edit className="w-4 h-4" /> Editar
                </button>
                <button
                  onClick={() => setModalPagamentoOpen(true)}
                  className="flex min-w-[180px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-green-600 px-3 py-2 text-sm text-white hover:bg-green-700 sm:flex-none sm:py-1.5"
                >
                  <DollarSign className="w-4 h-4" /> Registrar Pagamento
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="p-3 sm:p-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Coluna Esquerda - Informações */}
          <div className="lg:col-span-2 space-y-4">
            {/* Informações da Guia */}
            <div className="bg-white rounded-lg shadow-sm">
              <div className="px-4 py-3 border-b bg-gray-50">
                <h2 className="font-medium text-sm flex items-center gap-2">
                  <FileCode className="w-4 h-4 text-blue-600" />
                  Informações da Guia
                </h2>
              </div>
              <div className="p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                  <div>
                    <p className="text-xs text-gray-500">Guia Prestador</p>
                    <p className="font-medium">{guia.numero_guia_prestador || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Guia Operadora</p>
                    <p className="font-medium">{guia.numero_guia_operadora || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Senha</p>
                    <p className="font-medium">{guia.senha || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Número Carteira</p>
                    <p className="font-medium">{guia.numero_carteira || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Data Início Faturamento</p>
                    <p className="font-medium">{guia.data_inicio_fat ? new Date(guia.data_inicio_fat).toLocaleDateString('pt-BR') : '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Situação Guia</p>
                    <p className="font-medium">{guia.situacao_guia || '-'}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Valores */}
            <div className="bg-white rounded-lg shadow-sm">
              <div className="px-4 py-3 border-b bg-gray-50">
                <h2 className="font-medium text-sm flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-green-600" />
                  Valores
                </h2>
              </div>
              <div className="p-4">
                <div className="grid grid-cols-2 gap-2 sm:gap-4">
                  <div className="bg-gray-50 p-3 rounded-lg">
                    <p className="text-xs text-gray-500">Valor Informado</p>
                    <p className="break-words text-lg font-bold sm:text-xl">R$ {guia.valor_informado_guia?.toLocaleString('pt-BR') || '0,00'}</p>
                  </div>
                  <div className="bg-gray-50 p-3 rounded-lg">
                    <p className="text-xs text-gray-500">Valor Processado</p>
                    <p className="break-words text-lg font-bold sm:text-xl">R$ {guia.valor_processado_guia?.toLocaleString('pt-BR') || '0,00'}</p>
                  </div>
                  <div className={`p-3 rounded-lg border ${guia.valor_pago_guia > 0 ? 'bg-green-50 border-green-200' : 'bg-gray-50'}`}>
                    <p className="text-xs text-gray-500">Valor Pago</p>
                    <p className={`break-words text-lg font-bold sm:text-xl ${guia.valor_pago_guia > 0 ? 'text-green-600' : ''}`}>
                      R$ {guia.valor_pago_guia?.toLocaleString('pt-BR') || '0,00'}
                    </p>
                  </div>
                  <div className={`p-3 rounded-lg border ${guia.valor_glosa_guia > 0 ? 'bg-red-50 border-red-200' : 'bg-gray-50'}`}>
                    <p className="text-xs text-gray-500">Valor Glosa</p>
                    <p className={`break-words text-lg font-bold sm:text-xl ${guia.valor_glosa_guia > 0 ? 'text-red-600' : ''}`}>
                      R$ {guia.valor_glosa_guia?.toLocaleString('pt-BR') || '0,00'}
                    </p>
                  </div>
                </div>
                {!isPaga && valorPendente > 0 && (
                  <div className="mt-3 p-2 bg-yellow-50 rounded-lg text-center">
                    <p className="text-xs text-yellow-700">Valor pendente: R$ {valorPendente.toLocaleString('pt-BR')}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Glosa */}
            {(guia.valor_glosa_guia > 0 || guia.codigo_glosa) && (
              <div className="bg-white rounded-lg shadow-sm border border-red-200">
                <div className="px-4 py-3 border-b bg-red-50">
                  <h2 className="font-medium text-sm flex items-center gap-2 text-red-700">
                    <AlertCircle className="w-4 h-4" />
                    Glosa Identificada
                  </h2>
                </div>
                <div className="p-4">
                  <div className="mb-3">
                    <p className="text-xs text-gray-500">Código da Glosa</p>
                    <p className="font-medium font-mono">{guia.codigo_glosa || 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Descrição</p>
                    <p className="text-sm">{guia.descricao_glosa || 'N/A'}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Procedimentos */}
            {guia.procedimentos?.length > 0 && (
              <div className="bg-white rounded-lg shadow-sm">
                <button
                  onClick={() => setProcedimentosExpanded(!procedimentosExpanded)}
                  className="w-full px-4 py-3 flex items-center justify-between bg-gray-50 rounded-t-lg"
                >
                  <h2 className="font-medium text-sm flex items-center gap-2">
                    <FileText className="w-4 h-4 text-blue-600" />
                    Procedimentos ({guia.procedimentos.length})
                  </h2>
                  {procedimentosExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </button>
                {procedimentosExpanded && (
                  <div className="p-4 divide-y">
                    {guia.procedimentos.map((proc, idx) => (
                      <div key={idx} className="py-3 first:pt-0 last:pb-0">
                        <p className="font-medium text-sm">{proc.descricaoProcedimento}</p>
                        <div className="mt-2 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2 xl:grid-cols-3">
                          <div><span className="text-gray-500">Código:</span> {proc.codigoProcedimento}</div>
                          <div><span className="text-gray-500">Tabela:</span> {proc.codigoTabela}</div>
                          <div><span className="text-gray-500">Qtd:</span> {proc.qtdExecutada}</div>
                          <div><span className="text-gray-500">Data:</span> {proc.dataRealizacao ? new Date(proc.dataRealizacao).toLocaleDateString('pt-BR') : '-'}</div>
                          <div><span className="text-gray-500">Valor Informado:</span> R$ {proc.valorInformado?.toLocaleString('pt-BR')}</div>
                          <div><span className="text-gray-500">Valor Liberado:</span> R$ {proc.valorLiberado?.toLocaleString('pt-BR')}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Anexos */}
            <SecaoAnexos
              anexos={anexos}
              guiaId={guiaId}
              tenantId={guia.tenant_id}
              onRefresh={carregarDados}
            />
          </div>

          {/* Coluna Direita - Ações e Conciliação */}
          <div className="space-y-4">
            {/* Conciliação */}
            <div className="bg-white rounded-lg shadow-sm">
              <div className="px-4 py-3 border-b bg-gray-50">
                <h2 className="font-medium text-sm flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-blue-600" />
                  Conciliação
                </h2>
              </div>
              <div className="p-4">
                <div className="space-y-3">
                  <div>
                    <p className="text-xs text-gray-500">Número Lote</p>
                    <p className="font-medium">{conciliacao?.numero_lote || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Unidade</p>
                    <p className="font-medium">{conciliacao?.unidades?.nome || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Convênio</p>
                    <p className="font-medium">{conciliacao?.convenios?.nome || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Protocolo</p>
                    <p className="font-medium">{conciliacao?.protocolo || guia.numero_protocolo || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Operadora</p>
                    <p className="font-medium">{guia.nome_operadora || '-'}</p>
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t flex flex-col gap-2">
                  <Link
                    to={`/conciliacao/detalhes/${guia.conciliacao_id}`}
                    className="text-blue-600 hover:underline text-sm flex items-center gap-1"
                  >
                    Ver conciliação completa <Eye className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            </div>

            {/* Ações de Conciliação da Guia */}
            <div className="bg-white rounded-lg shadow-sm">
              <div className="px-4 py-3 border-b bg-gray-50">
                <h2 className="font-medium text-sm">Conciliação da Guia</h2>
              </div>
              <div className="p-4">
                {editMode ? (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-medium mb-1">Status</label>
                      <select
                        value={formData.status_conciliacao}
                        onChange={(e) => setFormData({...formData, status_conciliacao: e.target.value})}
                        className="w-full px-3 py-1.5 border rounded-lg text-sm"
                      >
                        <option value="pendente">Pendente</option>
                        <option value="com_glosa">Com Glosa</option>
                        <option value="conciliada">Conciliada</option>
                        <option value="cancelada">Cancelada</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium mb-1 flex items-center gap-1">
                        <Hash className="w-3.5 h-3.5" /> Código da Glosa (ANS)
                        <Tooltip content="Código da Tabela 38 ANS - Busca automática da descrição">
                          <HelpCircle className="w-3 h-3 text-gray-400" />
                        </Tooltip>
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          value={formData.codigo_glosa_manual}
                          onChange={handleCodigoGlosaChange}
                          className="w-full px-3 py-1.5 border rounded-lg text-sm pr-8"
                          placeholder="Ex: 1705"
                        />
                        {buscandoDescricao && (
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
                      <label className="block text-xs font-medium mb-1">Descrição da Glosa</label>
                      <input
                        type="text"
                        value={formData.descricao_glosa_manual}
                        onChange={(e) => setFormData({...formData, descricao_glosa_manual: e.target.value})}
                        className="w-full px-3 py-1.5 border rounded-lg text-sm"
                        placeholder="Descrição da glosa"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium mb-1">Valor da Glosa (R$)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={formData.valor_glosa_manual}
                        onChange={(e) => setFormData({...formData, valor_glosa_manual: e.target.value})}
                        className="w-full px-3 py-1.5 border rounded-lg text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium mb-1">Motivo / Justificativa</label>
                      <textarea
                        rows={3}
                        value={formData.motivo_glosa}
                        onChange={(e) => setFormData({...formData, motivo_glosa: e.target.value})}
                        className="w-full px-3 py-1.5 border rounded-lg text-sm resize-none"
                        placeholder="Informe o motivo detalhado da glosa..."
                      />
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row">
                      <button
                        onClick={handleSalvar}
                        disabled={saving}
                        className="flex-1 px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm flex items-center justify-center gap-1.5"
                      >
                        <Save className="w-4 h-4" /> {saving ? 'Salvando...' : 'Salvar'}
                      </button>
                      <button
                        onClick={() => setEditMode(false)}
                        className="w-full rounded-lg border px-3 py-2 text-sm hover:bg-gray-50 sm:w-auto sm:py-1.5"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {glosa && (
                      <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                        <p className="text-sm font-medium text-blue-800 flex items-center gap-1">
                          <AlertCircle className="w-4 h-4" /> Glosa Registrada
                        </p>
                        <p className="text-xs text-blue-700 mt-1">Valor: R$ {glosa.valor?.toLocaleString('pt-BR')}</p>
                        <p className="text-xs text-blue-700">Código: {glosa.codigo_glosa}</p>
                        <p className="text-xs text-blue-700">Status: {glosa.status}</p>
                      </div>
                    )}

                    {!isPaga && valorPendente > 0 && (
                      <button
                        onClick={() => setModalPagamentoOpen(true)}
                        className="w-full px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm flex items-center justify-center gap-1.5"
                      >
                        <Receipt className="w-4 h-4" /> Registrar Pagamento (R$ {valorPendente.toLocaleString('pt-BR')})
                      </button>
                    )}

                    {isPaga && (
                      <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                        <p className="text-sm font-medium text-green-800 flex items-center gap-1">
                          <CheckCircle className="w-4 h-4" /> Pagamento Confirmado
                        </p>
                        <p className="text-xs text-green-700 mt-1">Valor: R$ {guia.valor_pago_guia?.toLocaleString('pt-BR')}</p>
                        <p className="text-xs text-green-700">Data: {guia.data_pagamento ? new Date(guia.data_pagamento).toLocaleDateString('pt-BR') : '-'}</p>
                      </div>
                    )}

                    {glosa && glosa.status === 'pendente' && !isPaga && (
                      <button
                        onClick={handleIrParaRecurso}
                        className="w-full px-3 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 text-sm flex items-center justify-center gap-1.5"
                      >
                        <AlertCircle className="w-4 h-4" /> Registrar Recurso
                      </button>
                    )}

                    <div className="text-xs text-gray-500">
                      <p>Status atual: <StatusBadge
                        status={guia.status_conciliacao}
                        valorGlosa={guia.valor_glosa_guia}
                        valorPago={guia.valor_pago_guia}
                      /></p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Totais do Protocolo */}
            <div className="bg-white rounded-lg shadow-sm">
              <div className="px-4 py-3 border-b bg-gray-50">
                <h2 className="font-medium text-sm">Totais do Protocolo</h2>
              </div>
              <div className="p-4">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-xs text-gray-500">Informado:</span>
                    <span className="text-sm font-medium">R$ {guia.valor_informado_protocolo?.toLocaleString('pt-BR') || '0,00'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-xs text-gray-500">Processado:</span>
                    <span className="text-sm font-medium">R$ {guia.valor_processado_protocolo?.toLocaleString('pt-BR') || '0,00'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-xs text-gray-500">Liberado:</span>
                    <span className="text-sm font-medium text-green-600">R$ {guia.valor_liberado_protocolo?.toLocaleString('pt-BR') || '0,00'}</span>
                  </div>
                  <div className="flex justify-between border-t pt-2">
                    <span className="text-xs text-gray-500">Glosa Protocolo:</span>
                    <span className="text-sm font-bold text-red-600">R$ {guia.valor_glosa_protocolo?.toLocaleString('pt-BR') || '0,00'}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal de Pagamento */}
      <ModalPagamento
        isOpen={modalPagamentoOpen}
        onClose={() => setModalPagamentoOpen(false)}
        onConfirm={handleRegistrarPagamento}
        guia={guia}
        loading={saving}
      />
    </div>
  )
}
