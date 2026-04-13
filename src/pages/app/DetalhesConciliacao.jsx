import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { 
  FileText, Building2, CreditCard, Calendar, 
  DollarSign, RefreshCw, AlertCircle, Edit,
  Paperclip, Eye, Trash2, Plus, ChevronDown, 
  ChevronRight, ChevronLeft, Image, File, FileCode, Receipt,
  Download, Clock, Hash, MapPin, Phone, Mail,
  User, Package, TrendingUp, TrendingDown,
  CheckCircle, XCircle, BarChart3, ExternalLink,
  Copy, Check, Info, Wallet, PieChart, Activity,
  Upload, Send, FileUp
} from 'lucide-react'

// =============================================
// COMPONENTE: StatusBadge
// =============================================
const StatusBadge = ({ status }) => {
  const styles = {
    conciliada: 'bg-green-100 text-green-700',
    pendente: 'bg-yellow-100 text-yellow-700',
    processada: 'bg-blue-100 text-blue-700',
    cancelada: 'bg-red-100 text-red-700',
    enviado: 'bg-green-100 text-green-700',
    processando: 'bg-yellow-100 text-yellow-700',
    erro: 'bg-red-100 text-red-700'
  }
  const labels = {
    conciliada: 'Conciliada', pendente: 'Pendente', 
    processada: 'Processada', cancelada: 'Cancelada',
    enviado: 'Enviado', processando: 'Processando', erro: 'Erro'
  }
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${styles[status] || 'bg-gray-100'}`}>
      {labels[status] || status}
    </span>
  )
}

// =============================================
// COMPONENTE: InfoCard
// =============================================
const InfoCard = ({ title, value, icon: Icon, color, subtitle }) => {
  const colors = {
    blue: 'bg-blue-50 border-blue-200',
    green: 'bg-green-50 border-green-200',
    red: 'bg-red-50 border-red-200',
    yellow: 'bg-yellow-50 border-yellow-200',
    purple: 'bg-purple-50 border-purple-200',
    orange: 'bg-orange-50 border-orange-200'
  }
  
  return (
    <div className={`${colors[color]} border rounded-lg p-3`}>
      <div className="flex items-center gap-2 mb-1">
        <Icon className={`w-4 h-4 text-${color}-600`} />
        <span className="text-xs font-medium text-gray-600">{title}</span>
      </div>
      <p className="text-lg font-bold text-gray-900">{value}</p>
      {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
    </div>
  )
}

// =============================================
// COMPONENTE: ProgressBar
// =============================================
const ProgressBar = ({ value, max, color, label }) => {
  const percent = max > 0 ? (value / max) * 100 : 0
  
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-gray-600">{label}</span>
        <span className="font-medium">{percent.toFixed(1)}%</span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-2">
        <div 
          className={`h-2 rounded-full ${color}`}
          style={{ width: `${Math.min(percent, 100)}%` }}
        />
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: UploadAnexo
// =============================================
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
      
      const { error } = await supabase.storage
        .from('anexos')
        .upload(fileName, file)
      
      if (error) throw error

      const { data: { publicUrl } } = supabase.storage
        .from('anexos')
        .getPublicUrl(fileName)

      await supabase.from('anexos').insert({
        tenant_id: tenantId,
        conciliacao_id: conciliacaoId,
        categoria: categoria,
        nome: file.name,
        descricao: descricao,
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
        <button onClick={() => setShowForm(true)} className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700">
          <Plus className="w-3.5 h-3.5" /> Adicionar anexo
        </button>
      ) : (
        <div className="border rounded-lg p-3 bg-gray-50">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium">Novo Anexo</span>
            <button onClick={() => setShowForm(false)}><XCircle className="w-3.5 h-3.5 text-gray-400 hover:text-gray-600" /></button>
          </div>
          <input type="text" placeholder="Descrição (opcional)" value={descricao} onChange={(e) => setDescricao(e.target.value)} className="w-full px-2.5 py-1.5 border rounded-lg mb-2 text-xs" />
          <div className="flex items-center gap-2">
            <input type="file" onChange={handleFileSelect} className="hidden" id={`upload-${categoria}-${Date.now()}`} />
            <label htmlFor={`upload-${categoria}-${Date.now()}`} className="flex-1 px-3 py-1.5 border-2 border-dashed border-gray-300 rounded-lg text-center cursor-pointer hover:border-blue-400 text-xs">
              <Upload className="w-3.5 h-3.5 inline mr-1" />
              {uploading ? 'Enviando...' : 'Selecionar arquivo'}
            </label>
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: SecaoAnexos
// =============================================
const SecaoAnexos = ({ titulo, categoria, anexos, conciliacaoId, tenantId, onRefresh }) => {
  const [expanded, setExpanded] = useState(true)
  const anexosFiltrados = anexos.filter(a => a.categoria === categoria)

  return (
    <div className="border rounded-lg overflow-hidden bg-white shadow-sm">
      <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center justify-between px-3 lg:px-4 py-2.5 bg-gray-50 hover:bg-gray-100 transition">
        <div className="flex items-center gap-2">
          <Paperclip className="w-4 h-4 text-gray-500" />
          <span className="font-medium text-sm">{titulo}</span>
          {anexosFiltrados.length > 0 && <span className="px-1.5 py-0.5 bg-blue-100 text-blue-700 text-xs rounded-full">{anexosFiltrados.length}</span>}
        </div>
        {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
      </button>
      {expanded && (
        <div className="p-3">
          {anexosFiltrados.length === 0 ? (
            <div className="text-center py-4">
              <Paperclip className="w-6 h-6 text-gray-300 mx-auto mb-1" />
              <p className="text-xs text-gray-500">Nenhum anexo</p>
            </div>
          ) : (
            <div className="space-y-2 mb-3 max-h-64 overflow-y-auto">
              {anexosFiltrados.map((anexo) => (
                <div key={anexo.id} className="flex items-center justify-between p-2 border rounded-lg hover:bg-gray-50">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <div className="p-1.5 bg-gray-100 rounded flex-shrink-0">
                      {anexo.tipo?.includes('image') ? <Image className="w-3.5 h-3.5" /> : 
                       anexo.tipo?.includes('pdf') ? <File className="w-3.5 h-3.5" /> : 
                       anexo.tipo?.includes('xml') ? <FileCode className="w-3.5 h-3.5" /> : 
                       <Paperclip className="w-3.5 h-3.5" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-xs truncate">{anexo.nome}</p>
                      <p className="text-xs text-gray-400">{new Date(anexo.created_at).toLocaleDateString('pt-BR')}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button onClick={() => window.open(anexo.url, '_blank')} className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded" title="Visualizar">
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={async () => { if (confirm('Excluir este anexo?')) { await supabase.from('anexos').delete().eq('id', anexo.id); onRefresh() } }} className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded" title="Excluir">
                      <Trash2 className="w-3.5 h-3.5" />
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

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function DetalhesConciliacao() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [conciliacao, setConciliacao] = useState(null)
  const [glosas, setGlosas] = useState([])
  const [recursos, setRecursos] = useState([])
  const [anexos, setAnexos] = useState([])
  const [guias, setGuias] = useState([])
  const [activeTab, setActiveTab] = useState('geral')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    carregarDados()
  }, [id])

  const carregarDados = async () => {
    setLoading(true)
    try {
      const { data: conc } = await supabase
        .from('conciliacoes')
        .select(`*, unidades (id, nome, cidade, uf, cnpj, telefone, email), convenios (id, nome, codigo_ans, cnpj)`)
        .eq('id', id)
        .single()
      setConciliacao(conc)
      
      const { data: glos } = await supabase.from('glosas').select('*').eq('conciliacao_id', id).order('created_at', { ascending: false })
      setGlosas(glos || [])
      
      const { data: rec } = await supabase.from('recursos').select('*, glosas(descricao, valor)').eq('conciliacao_id', id).order('created_at', { ascending: false })
      setRecursos(rec || [])
      
      const { data: anex } = await supabase.from('anexos').select('*').eq('conciliacao_id', id).order('created_at', { ascending: false })
      setAnexos(anex || [])
      
      const { data: guiasData } = await supabase.from('guias_tiss').select('*').eq('conciliacao_id', id).order('created_at', { ascending: false })
      setGuias(guiasData || [])
    } catch (error) { 
      console.error('Erro ao carregar:', error) 
    } finally { 
      setLoading(false) 
    }
  }

  const handleCopyId = () => {
    navigator.clipboard?.writeText(id)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (loading) return (
    <div className="flex items-center justify-center h-screen bg-gray-50">
      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
    </div>
  )
  
  if (!conciliacao) return (
    <div className="p-8 text-center">
      <p className="text-gray-500">Conciliação não encontrada</p>
      <Link to="/conciliacao" className="text-blue-600 hover:underline mt-4 block">Voltar</Link>
    </div>
  )

  const tabs = [
    { id: 'geral', label: 'Geral', icon: FileText },
    { id: 'valores', label: 'Valores', icon: DollarSign },
    { id: 'glosas', label: `Glosas (${glosas.length})`, icon: AlertCircle },
    { id: 'recursos', label: `Recursos (${recursos.length})`, icon: RefreshCw },
    { id: 'guias', label: `Guias (${guias.length})`, icon: FileCode },
    { id: 'anexos', label: `Anexos (${anexos.length})`, icon: Paperclip }
  ]

  const totalGlosas = glosas.reduce((sum, g) => sum + (g.valor || 0), 0)
  const totalRecursos = recursos.reduce((sum, r) => sum + (r.valor_solicitado || 0), 0)
  const guiasComGlosa = guias.filter(g => g.valor_glosa_guia > 0).length
  const saldoReceber = (conciliacao.valor_cobrado || 0) - (conciliacao.valor_pago || 0)
  const taxaGlosa = conciliacao.valor_cobrado > 0 ? (totalGlosas / conciliacao.valor_cobrado) * 100 : 0

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header com gradiente */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-700 text-white px-4 py-4">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <Link to="/conciliacao" className="p-1.5 hover:bg-white/20 rounded-lg transition">
                <ChevronLeft className="w-5 h-5" />
              </Link>
              <h1 className="text-xl font-bold">{conciliacao.numero_lote || 'N/A'}</h1>
              <StatusBadge status={conciliacao.status} />
            </div>
            <div className="flex items-center gap-4 text-sm text-blue-100">
              <span className="flex items-center gap-1">
                <Building2 className="w-4 h-4" />
                {conciliacao.unidades?.nome}
              </span>
              <span className="flex items-center gap-1">
                <CreditCard className="w-4 h-4" />
                {conciliacao.convenios?.nome}
              </span>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleCopyId}
              className="px-3 py-1.5 bg-white/20 rounded-lg hover:bg-white/30 text-sm flex items-center gap-1.5 transition"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copiado!' : 'Copiar ID'}
            </button>
            <Link to={`/conciliacao/editar/${id}`} className="px-3 py-1.5 bg-white text-blue-700 rounded-lg hover:bg-blue-50 flex items-center gap-1.5 text-sm transition">
              <Edit className="w-4 h-4" /> Editar
            </Link>
          </div>
        </div>
      </div>

      {/* Cards de Resumo Rápido */}
      <div className="px-4 py-3 bg-white border-b">
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
          <InfoCard title="Cobrado" value={`R$ ${(conciliacao.valor_cobrado || 0).toLocaleString('pt-BR')}`} icon={DollarSign} color="blue" />
          <InfoCard title="Pago" value={`R$ ${(conciliacao.valor_pago || 0).toLocaleString('pt-BR')}`} icon={CheckCircle} color="green" />
          <InfoCard title="Glosa" value={`R$ ${totalGlosas.toLocaleString('pt-BR')}`} icon={AlertCircle} color="red" subtitle={`${taxaGlosa.toFixed(1)}%`} />
          <InfoCard title="Recurso" value={`R$ ${totalRecursos.toLocaleString('pt-BR')}`} icon={RefreshCw} color="purple" />
          <InfoCard title="Saldo" value={`R$ ${saldoReceber.toLocaleString('pt-BR')}`} icon={Wallet} color="orange" />
          <InfoCard title="Guias" value={guias.length.toString()} icon={FileCode} color="blue" subtitle={`${guiasComGlosa} com glosa`} />
        </div>
      </div>

      {/* Tabs */}
      <div className="px-4 pt-3 border-b bg-white">
        <nav className="flex overflow-x-auto gap-1">
          {tabs.map((tab) => { 
            const Icon = tab.icon
            return (
              <button 
                key={tab.id} 
                onClick={() => setActiveTab(tab.id)} 
                className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                  activeTab === tab.id 
                    ? 'border-blue-600 text-blue-600' 
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                <Icon className="w-4 h-4" /> {tab.label}
              </button>
            )
          })}
        </nav>
      </div>

      {/* Conteúdo */}
      <div className="p-4">
        <div className="space-y-4">
          {/* Tab Geral */}
          {activeTab === 'geral' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 space-y-4">
                {/* Informações da Conciliação */}
                <div className="bg-white rounded-lg shadow-sm border">
                  <div className="px-4 py-3 border-b bg-gray-50">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                      <Info className="w-4 h-4 text-blue-600" />
                      Informações da Conciliação
                    </h2>
                  </div>
                  <div className="p-4">
                    <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                      <div><p className="text-xs text-gray-500">Protocolo</p><p className="font-medium">{conciliacao.protocolo || 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500">Competência</p><p className="font-medium">{conciliacao.data_competencia ? new Date(conciliacao.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500">Apresentação</p><p className="font-medium">{conciliacao.data_processamento ? new Date(conciliacao.data_processamento).toLocaleDateString('pt-BR') : 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500">Pagamento</p><p className="font-medium">{conciliacao.data_pagamento ? new Date(conciliacao.data_pagamento).toLocaleDateString('pt-BR') : 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500">Criado em</p><p className="font-medium">{conciliacao.created_at ? new Date(conciliacao.created_at).toLocaleDateString('pt-BR') : 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500">Atualizado</p><p className="font-medium">{conciliacao.updated_at ? new Date(conciliacao.updated_at).toLocaleDateString('pt-BR') : 'N/A'}</p></div>
                    </div>
                    {(conciliacao.metadata?.qtd_contas || conciliacao.metadata?.tipo_atendimento) && (
                      <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t">
                        {conciliacao.metadata?.qtd_contas && <div><p className="text-xs text-gray-500">Qtd Contas</p><p className="font-medium">{conciliacao.metadata.qtd_contas}</p></div>}
                        {conciliacao.metadata?.tipo_atendimento && <div><p className="text-xs text-gray-500">Tipo Atendimento</p><p className="font-medium">{conciliacao.metadata.tipo_atendimento}</p></div>}
                      </div>
                    )}
                    {conciliacao.observacoes && (
                      <div className="mt-4 pt-4 border-t">
                        <p className="text-xs text-gray-500 mb-1">Observações</p>
                        <p className="text-sm text-gray-700 bg-gray-50 p-3 rounded-lg">{conciliacao.observacoes}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Unidade */}
                <div className="bg-white rounded-lg shadow-sm border">
                  <div className="px-4 py-3 border-b bg-gray-50">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-green-600" />
                      Unidade
                    </h2>
                  </div>
                  <div className="p-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div><p className="text-xs text-gray-500">Nome</p><p className="font-medium">{conciliacao.unidades?.nome || 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500">CNPJ</p><p className="font-medium">{conciliacao.unidades?.cnpj || 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500">Cidade/UF</p><p className="font-medium">{conciliacao.unidades?.cidade}/{conciliacao.unidades?.uf}</p></div>
                      <div><p className="text-xs text-gray-500">Telefone</p><p className="font-medium">{conciliacao.unidades?.telefone || 'N/A'}</p></div>
                      <div className="col-span-2"><p className="text-xs text-gray-500">Email</p><p className="font-medium">{conciliacao.unidades?.email || 'N/A'}</p></div>
                    </div>
                  </div>
                </div>

                {/* Convênio */}
                <div className="bg-white rounded-lg shadow-sm border">
                  <div className="px-4 py-3 border-b bg-gray-50">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-purple-600" />
                      Convênio
                    </h2>
                  </div>
                  <div className="p-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div><p className="text-xs text-gray-500">Nome</p><p className="font-medium">{conciliacao.convenios?.nome || 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500">CNPJ</p><p className="font-medium">{conciliacao.convenios?.cnpj || 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500">Código ANS</p><p className="font-medium">{conciliacao.convenios?.codigo_ans || 'N/A'}</p></div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                {/* Nota Fiscal */}
                <div className="bg-white rounded-lg shadow-sm border">
                  <div className="px-4 py-3 border-b bg-gray-50">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                      <Receipt className="w-4 h-4 text-orange-600" />
                      Nota Fiscal
                    </h2>
                  </div>
                  <div className="p-4">
                    {conciliacao.metadata?.nota_fiscal ? (
                      <div className="space-y-3">
                        <div className="flex justify-between">
                          <span className="text-xs text-gray-500">Número</span>
                          <span className="font-medium text-sm">
                            {typeof conciliacao.metadata.nota_fiscal === 'string' 
                              ? conciliacao.metadata.nota_fiscal 
                              : conciliacao.metadata.nota_fiscal.numero || 'N/A'}
                          </span>
                        </div>
                        {conciliacao.metadata.nota_fiscal.data_emissao && (
                          <div className="flex justify-between">
                            <span className="text-xs text-gray-500">Data Emissão</span>
                            <span className="font-medium text-sm">
                              {new Date(conciliacao.metadata.nota_fiscal.data_emissao).toLocaleDateString('pt-BR')}
                            </span>
                          </div>
                        )}
                        {conciliacao.metadata.nota_fiscal.valor_total && (
                          <div className="flex justify-between">
                            <span className="text-xs text-gray-500">Valor Total</span>
                            <span className="font-medium text-sm text-green-600">
                              R$ {parseFloat(conciliacao.metadata.nota_fiscal.valor_total).toLocaleString('pt-BR')}
                            </span>
                          </div>
                        )}
                        {conciliacao.metadata.nota_fiscal.protocolo && (
                          <div className="flex justify-between">
                            <span className="text-xs text-gray-500">Protocolo</span>
                            <span className="font-medium text-sm">{conciliacao.metadata.nota_fiscal.protocolo}</span>
                          </div>
                        )}
                        {conciliacao.metadata.nota_fiscal.url_arquivo && (
                          <a 
                            href={conciliacao.metadata.nota_fiscal.url_arquivo} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 text-sm"
                          >
                            <ExternalLink className="w-4 h-4" />
                            Visualizar PDF
                          </a>
                        )}
                      </div>
                    ) : (
                      <div className="text-center py-4">
                        <Receipt className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                        <p className="text-sm text-gray-500">Nenhuma nota fiscal</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* XML TISS */}
                <div className="bg-white rounded-lg shadow-sm border">
                  <div className="px-4 py-3 border-b bg-gray-50">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                      <FileCode className="w-4 h-4 text-blue-600" />
                      XML TISS
                    </h2>
                  </div>
                  <div className="p-4">
                    {conciliacao.arquivo_xml_url ? (
                      <a 
                        href={conciliacao.arquivo_xml_url} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-3 py-1.5 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 text-sm"
                      >
                        <Download className="w-4 h-4" />
                        Baixar XML
                      </a>
                    ) : (
                      <div className="text-center py-4">
                        <FileCode className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                        <p className="text-sm text-gray-500">Nenhum XML anexado</p>
                        <Link 
                          to={`/conciliacao/upload-xml/${id}`}
                          className="mt-2 inline-flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-700"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          Enviar XML
                        </Link>
                      </div>
                    )}
                  </div>
                </div>

                {/* Protocolo de Envio XML */}
                <div className="bg-white rounded-lg shadow-sm border">
                  <div className="px-4 py-3 border-b bg-gray-50">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                      <Send className="w-4 h-4 text-green-600" />
                      Protocolo de Envio XML
                    </h2>
                  </div>
                  <div className="p-4">
                    {conciliacao.metadata?.protocolo_envio_xml ? (
                      <div className="space-y-3">
                        <div className="flex justify-between">
                          <span className="text-xs text-gray-500">Protocolo</span>
                          <span className="font-medium text-sm">
                            {conciliacao.metadata.protocolo_envio_xml.numero || 'N/A'}
                          </span>
                        </div>
                        {conciliacao.metadata.protocolo_envio_xml.data_envio && (
                          <div className="flex justify-between">
                            <span className="text-xs text-gray-500">Data Envio</span>
                            <span className="font-medium text-sm">
                              {new Date(conciliacao.metadata.protocolo_envio_xml.data_envio).toLocaleString('pt-BR')}
                            </span>
                          </div>
                        )}
                        {conciliacao.metadata.protocolo_envio_xml.status && (
                          <div className="flex justify-between">
                            <span className="text-xs text-gray-500">Status</span>
                            <StatusBadge status={conciliacao.metadata.protocolo_envio_xml.status} />
                          </div>
                        )}
                        {conciliacao.metadata.protocolo_envio_xml.nome_arquivo && (
                          <div className="flex justify-between">
                            <span className="text-xs text-gray-500">Arquivo</span>
                            <span className="font-medium text-sm truncate max-w-[180px]">
                              {conciliacao.metadata.protocolo_envio_xml.nome_arquivo}
                            </span>
                          </div>
                        )}
                        {conciliacao.metadata.protocolo_envio_xml.observacao && (
                          <div className="mt-2 p-2 bg-gray-50 rounded text-xs text-gray-600">
                            {conciliacao.metadata.protocolo_envio_xml.observacao}
                          </div>
                        )}
                        {conciliacao.metadata.protocolo_envio_xml.url_arquivo && (
                          <a 
                            href={conciliacao.metadata.protocolo_envio_xml.url_arquivo} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 bg-green-50 text-green-700 rounded-lg hover:bg-green-100 text-sm"
                          >
                            <Download className="w-4 h-4" />
                            Baixar Comprovante
                          </a>
                        )}
                      </div>
                    ) : (
                      <div className="text-center py-4">
                        <Send className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                        <p className="text-sm text-gray-500">Nenhum protocolo de envio</p>
                        <Link 
                          to={`/conciliacao/upload-xml/${id}`}
                          className="mt-2 inline-flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-700"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          Enviar XML TISS
                        </Link>
                      </div>
                    )}
                  </div>
                </div>

                {/* Documentos Gerais */}
                <SecaoAnexos titulo="Documentos Gerais" categoria="geral" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
              </div>
            </div>
          )}

          {/* Tab Valores */}
          {activeTab === 'valores' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 space-y-4">
                <div className="bg-white rounded-lg shadow-sm border">
                  <div className="px-4 py-3 border-b bg-gray-50">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-green-600" />
                      Resumo Financeiro
                    </h2>
                  </div>
                  <div className="p-4">
                    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-4 mb-4">
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                        <div><p className="text-xs text-gray-600">Valor Cobrado</p><p className="text-xl font-bold text-gray-900">R$ {(conciliacao.valor_cobrado || 0).toLocaleString('pt-BR')}</p></div>
                        <div><p className="text-xs text-gray-600">Valor Pago</p><p className="text-xl font-bold text-green-600">R$ {(conciliacao.valor_pago || 0).toLocaleString('pt-BR')}</p></div>
                        <div><p className="text-xs text-gray-600">Valor Glosa</p><p className="text-xl font-bold text-red-600">R$ {totalGlosas.toLocaleString('pt-BR')}</p></div>
                        <div><p className="text-xs text-gray-600">Valor Recurso</p><p className="text-xl font-bold text-purple-600">R$ {totalRecursos.toLocaleString('pt-BR')}</p></div>
                      </div>
                    </div>
                    
                    <div className="space-y-3">
                      <ProgressBar value={conciliacao.valor_pago || 0} max={conciliacao.valor_cobrado || 1} color="bg-green-600" label="Percentual Pago" />
                      <ProgressBar value={totalGlosas} max={conciliacao.valor_cobrado || 1} color="bg-red-600" label="Percentual Glosado" />
                      <ProgressBar value={totalRecursos} max={totalGlosas || 1} color="bg-purple-600" label="Percentual em Recurso" />
                    </div>

                    <div className="grid grid-cols-2 gap-4 mt-6 pt-4 border-t">
                      <div className="bg-green-50 p-3 rounded-lg">
                        <p className="text-xs text-gray-600">Saldo a Receber</p>
                        <p className="text-xl font-bold text-green-600">R$ {saldoReceber.toLocaleString('pt-BR')}</p>
                      </div>
                      <div className="bg-blue-50 p-3 rounded-lg">
                        <p className="text-xs text-gray-600">Valor Líquido</p>
                        <p className="text-xl font-bold text-blue-600">R$ {((conciliacao.valor_cobrado || 0) - totalGlosas).toLocaleString('pt-BR')}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="space-y-4">
                <SecaoAnexos titulo="Comprovantes de Pagamento" categoria="pagamento" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
              </div>
            </div>
          )}

          {/* Tab Glosas */}
          {activeTab === 'glosas' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2">
                <div className="bg-white rounded-lg shadow-sm border">
                  <div className="px-4 py-3 border-b bg-gray-50 flex items-center justify-between">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-red-600" />
                      Glosas ({glosas.length})
                    </h2>
                    <Link to={`/conciliacao/glosas/${id}`} className="px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-1.5 text-sm">
                      <Plus className="w-3.5 h-3.5" /> Adicionar
                    </Link>
                  </div>
                  <div className="divide-y">
                    {glosas.length === 0 ? (
                      <p className="p-6 text-center text-gray-500 text-sm">Nenhuma glosa registrada</p>
                    ) : (
                      glosas.map((glosa) => (
                        <div key={glosa.id} className="p-4 hover:bg-gray-50">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <p className="font-medium">{glosa.descricao}</p>
                              <p className="text-xs text-gray-500 mt-1">Código: {glosa.codigo_glosa}</p>
                              {glosa.motivo && <p className="text-sm text-gray-600 mt-2">{glosa.motivo}</p>}
                              <div className="flex items-center gap-3 mt-2">
                                <span className={`px-2 py-0.5 rounded-full text-xs ${
                                  glosa.status === 'pendente' ? 'bg-yellow-100 text-yellow-700' :
                                  glosa.status === 'deferida' ? 'bg-green-100 text-green-700' :
                                  glosa.status === 'em_recurso' ? 'bg-blue-100 text-blue-700' :
                                  'bg-gray-100 text-gray-700'
                                }`}>
                                  {glosa.status}
                                </span>
                                <span className="text-xs text-gray-400">
                                  {new Date(glosa.data_identificacao).toLocaleDateString('pt-BR')}
                                </span>
                                {glosa.possui_recurso && (
                                  <span className="text-xs text-purple-600 bg-purple-50 px-2 py-0.5 rounded">Possui recurso</span>
                                )}
                              </div>
                            </div>
                            <p className="text-lg font-bold text-red-600">R$ {glosa.valor?.toLocaleString('pt-BR')}</p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                  {glosas.length > 0 && (
                    <div className="px-4 py-3 border-t bg-gray-50 flex justify-between">
                      <span className="font-medium">Total</span>
                      <span className="font-bold text-red-600">R$ {totalGlosas.toLocaleString('pt-BR')}</span>
                    </div>
                  )}
                </div>
              </div>
              <div className="space-y-4">
                <SecaoAnexos titulo="Documentos de Glosa" categoria="glosa" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
              </div>
            </div>
          )}

          {/* Tab Recursos */}
          {activeTab === 'recursos' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2">
                <div className="bg-white rounded-lg shadow-sm border">
                  <div className="px-4 py-3 border-b bg-gray-50 flex items-center justify-between">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                      <RefreshCw className="w-4 h-4 text-purple-600" />
                      Recursos ({recursos.length})
                    </h2>
                    <Link to={`/conciliacao/recursos/${id}`} className="px-3 py-1.5 bg-purple-600 text-white rounded-lg hover:bg-purple-700 flex items-center gap-1.5 text-sm">
                      <Plus className="w-3.5 h-3.5" /> Adicionar
                    </Link>
                  </div>
                  <div className="divide-y">
                    {recursos.length === 0 ? (
                      <p className="p-6 text-center text-gray-500 text-sm">Nenhum recurso registrado</p>
                    ) : (
                      recursos.map((recurso) => (
                        <div key={recurso.id} className="p-4 hover:bg-gray-50">
                          <div className="mb-3">
                            <p className="font-medium">{recurso.glosas?.descricao || 'N/A'}</p>
                            <p className="text-xs text-gray-500">Protocolo: {recurso.numero_protocolo || 'N/A'}</p>
                          </div>
                          <div className="bg-gray-50 p-3 rounded-lg mb-3">
                            <p className="text-sm text-gray-600">{recurso.justificativa || 'Sem justificativa'}</p>
                          </div>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <span className={`px-2 py-0.5 rounded-full text-xs ${
                                recurso.status === 'aberto' ? 'bg-yellow-100 text-yellow-700' :
                                recurso.status === 'deferido' ? 'bg-green-100 text-green-700' :
                                recurso.status === 'indeferido' ? 'bg-red-100 text-red-700' :
                                'bg-blue-100 text-blue-700'
                              }`}>
                                {recurso.status}
                              </span>
                              <span className="text-xs text-gray-400">{new Date(recurso.data_abertura).toLocaleDateString('pt-BR')}</span>
                            </div>
                            <div className="text-right">
                              <p className="text-xs text-gray-500">Solicitado</p>
                              <p className="font-bold text-purple-600">R$ {recurso.valor_solicitado?.toLocaleString('pt-BR')}</p>
                              {recurso.valor_deferido > 0 && (
                                <>
                                  <p className="text-xs text-gray-500 mt-1">Deferido</p>
                                  <p className="font-bold text-green-600">R$ {recurso.valor_deferido?.toLocaleString('pt-BR')}</p>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
              <div className="space-y-4">
                <SecaoAnexos titulo="Documentos de Recurso" categoria="recurso" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
              </div>
            </div>
          )}

          {/* Tab Guias */}
          {activeTab === 'guias' && (
            <div className="bg-white rounded-lg shadow-sm border">
              <div className="px-4 py-3 border-b bg-gray-50 flex items-center justify-between">
                <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                  <FileCode className="w-4 h-4 text-green-600" />
                  Guias TISS ({guias.length})
                </h2>
                <Link to={`/conciliacao/guias/${id}`} className="text-sm text-blue-600 hover:underline flex items-center gap-1">
                  Ver todas <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="text-left py-3 px-4 text-xs font-medium text-gray-500">Guia</th>
                      <th className="text-left py-3 px-4 text-xs font-medium text-gray-500">Senha</th>
                      <th className="text-right py-3 px-4 text-xs font-medium text-gray-500">Valor Info.</th>
                      <th className="text-right py-3 px-4 text-xs font-medium text-gray-500">Valor Glosa</th>
                      <th className="text-center py-3 px-4 text-xs font-medium text-gray-500">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {guias.length === 0 ? (
                      <tr><td colSpan={5} className="text-center py-8 text-gray-500">Nenhuma guia importada</td></tr>
                    ) : (
                      guias.slice(0, 5).map((guia) => (
                        <tr key={guia.id} className="hover:bg-gray-50">
                          <td className="py-3 px-4 text-sm">{guia.numero_guia_prestador || guia.numero_guia_operadora || '-'}</td>
                          <td className="py-3 px-4 text-sm">{guia.senha || '-'}</td>
                          <td className="py-3 px-4 text-sm text-right">R$ {guia.valor_informado_guia?.toLocaleString('pt-BR') || '0,00'}</td>
                          <td className="py-3 px-4 text-sm text-right">
                            <span className={guia.valor_glosa_guia > 0 ? 'text-red-600 font-medium' : ''}>
                              R$ {guia.valor_glosa_guia?.toLocaleString('pt-BR') || '0,00'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <StatusBadge status={guia.status_conciliacao || (guia.valor_glosa_guia > 0 ? 'com_glosa' : 'pendente')} />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              {guias.length > 5 && (
                <div className="px-4 py-3 border-t text-center">
                  <Link to={`/conciliacao/guias/${id}`} className="text-sm text-blue-600 hover:underline">
                    + {guias.length - 5} guia(s) a mais - Ver todas
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* Tab Anexos */}
          {activeTab === 'anexos' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <SecaoAnexos titulo="Documentos Gerais" categoria="geral" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
              <SecaoAnexos titulo="Comprovantes de Pagamento" categoria="pagamento" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
              <SecaoAnexos titulo="Notas Fiscais" categoria="nota_fiscal" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
              <SecaoAnexos titulo="Documentos de Glosa" categoria="glosa" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
              <SecaoAnexos titulo="Documentos de Recurso" categoria="recurso" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
              <SecaoAnexos titulo="Arquivos XML" categoria="xml" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
              <SecaoAnexos titulo="Protocolos de Envio" categoria="protocolo" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}