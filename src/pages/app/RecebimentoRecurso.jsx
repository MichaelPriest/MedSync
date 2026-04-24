import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import { 
  Save, DollarSign, Calendar, CheckCircle, ArrowLeft, 
  FileText, Package, Receipt, FileCode, AlertCircle,
  Building2, CreditCard, Hash, Eye, ChevronDown, ChevronRight,
  Check, X, RefreshCw, Search, Filter, CheckSquare, Square,
  Loader, List, User, Clock, Phone, Mail, MapPin, Activity,
  ClipboardList, Stethoscope, Pill, Thermometer, Scissors,
  Calendar as CalendarIcon, CreditCard as CreditCardIcon
} from 'lucide-react'

// =============================================
// COMPONENTE: StatusBadge
// =============================================
const StatusBadge = ({ status }) => {
  const styles = {
    pendente: 'bg-yellow-100 text-yellow-700',
    com_glosa: 'bg-red-100 text-red-700',
    conciliada: 'bg-green-100 text-green-700',
    glosa_mantida: 'bg-orange-100 text-orange-700',
    em_analise: 'bg-blue-100 text-blue-700',
    cancelada: 'bg-gray-100 text-gray-700',
    aberto: 'bg-yellow-100 text-yellow-700',
    deferido: 'bg-green-100 text-green-700',
    parcialmente_deferido: 'bg-blue-100 text-blue-700'
  }
  const labels = {
    pendente: 'Pendente',
    com_glosa: 'Com Glosa',
    conciliada: 'Conciliada',
    glosa_mantida: 'Glosa Mantida',
    em_analise: 'Em Análise',
    cancelada: 'Cancelada',
    aberto: 'Aberto',
    deferido: 'Deferido',
    parcialmente_deferido: 'Parcialmente Deferido'
  }
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${styles[status] || 'bg-gray-100'}`}>
      {labels[status] || status}
    </span>
  )
}

// =============================================
// COMPONENTE: ModalVisualizacaoGuia (Estilo Espelho TISS)
// =============================================
const ModalVisualizacaoGuia = ({ isOpen, onClose, guia }) => {
  const [activeTab, setActiveTab] = useState('principal')
  
  if (!isOpen || !guia) return null

  const formatarDate = (data) => {
    if (!data) return 'N/A'
    return new Date(data).toLocaleDateString('pt-BR')
  }

  const procedimentos = guia.procedimentos || []

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50 shrink-0">
          <div>
            <h3 className="font-bold text-gray-900 flex items-center gap-2">
              <Eye className="w-5 h-5 text-blue-600" />
              Visualização da Guia - Padrão TISS
            </h3>
            <p className="text-sm text-gray-600">
              {guia.tipo_guia || 'Guia'} | {guia.numero_guia_prestador || guia.numero_guia_operadora}
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/50 rounded">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 px-4 pt-3 border-b bg-gray-50 shrink-0">
          <button
            onClick={() => setActiveTab('principal')}
            className={`px-3 py-1.5 text-sm font-medium rounded-t-lg transition-colors ${
              activeTab === 'principal' 
                ? 'bg-white text-blue-600 border-t border-l border-r' 
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <FileText className="w-4 h-4 inline mr-1" /> Dados Principais
          </button>
          <button
            onClick={() => setActiveTab('procedimentos')}
            className={`px-3 py-1.5 text-sm font-medium rounded-t-lg transition-colors ${
              activeTab === 'procedimentos' 
                ? 'bg-white text-blue-600 border-t border-l border-r' 
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Activity className="w-4 h-4 inline mr-1" /> Procedimentos
          </button>
          <button
            onClick={() => setActiveTab('despesas')}
            className={`px-3 py-1.5 text-sm font-medium rounded-t-lg transition-colors ${
              activeTab === 'despesas' 
                ? 'bg-white text-blue-600 border-t border-l border-r' 
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Receipt className="w-4 h-4 inline mr-1" /> Outras Despesas
          </button>
        </div>

        {/* Conteúdo */}
        <div className="flex-1 overflow-y-auto p-4">
          {/* Aba Dados Principais */}
          {activeTab === 'principal' && (
            <div className="space-y-4">
              {/* Cabeçalho da Guia */}
              <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                <h4 className="font-medium text-sm text-blue-800 mb-3 flex items-center gap-2">
                  <CreditCardIcon className="w-4 h-4" /> Dados da Guia
                </h4>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-gray-500">Nº Guia Prestador</p>
                    <p className="font-mono font-medium">{guia.numero_guia_prestador || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Nº Guia Operadora</p>
                    <p className="font-mono font-medium">{guia.numero_guia_operadora || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Senha</p>
                    <p className="font-mono font-medium">{guia.senha || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Nº Carteira</p>
                    <p className="font-mono font-medium">{guia.numero_carteira || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Validade Carteira</p>
                    <p className="font-medium">{formatarDate(guia.validade_carteira)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Data de Validade</p>
                    <p className="font-medium">{formatarDate(guia.data_validade)}</p>
                  </div>
                </div>
              </div>

              {/* Beneficiário */}
              <div className="bg-gray-50 rounded-lg p-4 border">
                <h4 className="font-medium text-sm mb-3 flex items-center gap-2">
                  <User className="w-4 h-4 text-green-600" /> Dados do Beneficiário
                </h4>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                  <div className="col-span-2 md:col-span-4">
                    <p className="text-xs text-gray-500">Nome</p>
                    <p className="font-medium">{guia.nome_beneficiario || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Data Nascimento</p>
                    <p className="font-medium">{formatarDate(guia.data_nascimento_beneficiario)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Idade</p>
                    <p className="font-medium">{guia.idade_beneficiario || '-'} anos</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Sexo</p>
                    <p className="font-medium">{guia.sexo_beneficiario === 'M' ? 'Masculino' : guia.sexo_beneficiario === 'F' ? 'Feminino' : '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Número CNS</p>
                    <p className="font-mono font-medium">{guia.numero_cns || '-'}</p>
                  </div>
                </div>
              </div>

              {/* Atendimento */}
              <div className="bg-gray-50 rounded-lg p-4 border">
                <h4 className="font-medium text-sm mb-3 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-purple-600" /> Dados do Atendimento
                </h4>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-gray-500">Data Atendimento</p>
                    <p className="font-medium">{formatarDate(guia.data_atendimento)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Hora Atendimento</p>
                    <p className="font-medium">{guia.hora_atendimento?.substring(0, 5) || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Data Solicitação</p>
                    <p className="font-medium">{formatarDate(guia.data_solicitacao)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Hora Solicitação</p>
                    <p className="font-medium">{guia.hora_solicitacao?.substring(0, 5) || '-'}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-xs text-gray-500">Caráter Atendimento</p>
                    <p className="font-medium">{guia.carater_atendimento || '-'}</p>
                  </div>
                </div>
              </div>

              {/* Valores */}
              <div className="bg-green-50 rounded-lg p-4 border border-green-200">
                <h4 className="font-medium text-sm mb-3 flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-green-600" /> Valores da Guia
                </h4>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-gray-500">Valor Informado</p>
                    <p className="font-bold text-blue-600">R$ {guia.valor_informado_guia?.toLocaleString('pt-BR') || '0,00'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Valor Pago</p>
                    <p className="font-bold text-green-600">R$ {guia.valor_pago?.toLocaleString('pt-BR') || '0,00'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Valor Glosa</p>
                    <p className="font-bold text-red-600">R$ {guia.valor_glosa_guia?.toLocaleString('pt-BR') || '0,00'}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Aba Procedimentos */}
          {activeTab === 'procedimentos' && (
            <div className="space-y-3">
              {procedimentos.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <Activity className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                  <p>Nenhum procedimento cadastrado</p>
                </div>
              ) : (
                procedimentos.map((proc, idx) => (
                  <div key={idx} className="bg-white border rounded-lg p-4 hover:shadow-md transition-shadow">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <p className="font-medium text-sm">{proc.descricaoProcedimento || proc.descricao}</p>
                        <div className="flex flex-wrap gap-3 mt-1 text-xs">
                          <span className="text-gray-500">Código: {proc.codigoProcedimento || '-'}</span>
                          <span className="text-gray-500">Tabela: {proc.codigoTabela || '-'}</span>
                          <span className="text-gray-500">Qtd: {proc.qtdExecutada || proc.quantidade || 1}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-purple-600">R$ {(proc.valorUnitario || proc.valor || 0).toLocaleString('pt-BR')}</p>
                        {(proc.valorTotal || proc.valorTotalItem) && (
                          <p className="text-xs text-gray-500">Total: R$ {(proc.valorTotal || proc.valorTotalItem).toLocaleString('pt-BR')}</p>
                        )}
                      </div>
                    </div>
                    {proc.glosaProcedimento > 0 && (
                      <div className="mt-2 p-2 bg-red-50 rounded text-xs">
                        <p className="text-red-600 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" /> Glosa: R$ {proc.glosaProcedimento?.toLocaleString('pt-BR')}
                        </p>
                        <p className="text-gray-600 mt-1">{proc.justificativaGlosa}</p>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* Aba Outras Despesas */}
          {activeTab === 'despesas' && (
            <div className="space-y-3">
              {(guia.outras_despesas || []).length === 0 && (guia.materiais || []).length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <Receipt className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                  <p>Nenhuma despesa adicional cadastrada</p>
                </div>
              ) : (
                <>
                  {(guia.outras_despesas || []).length > 0 && (
                    <div>
                      <h4 className="font-medium text-sm mb-2 text-gray-700">Outras Despesas</h4>
                      {(guia.outras_despesas || []).map((desp, idx) => (
                        <div key={idx} className="bg-white border rounded-lg p-3 mb-2">
                          <div className="flex justify-between">
                            <div>
                              <p className="font-medium text-sm">{desp.descricao}</p>
                              <p className="text-xs text-gray-500">Código: {desp.codigo}</p>
                            </div>
                            <p className="font-bold text-purple-600">R$ {desp.valor?.toLocaleString('pt-BR') || '0,00'}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {(guia.materiais || []).length > 0 && (
                    <div>
                      <h4 className="font-medium text-sm mb-2 text-gray-700">Materiais Especiais</h4>
                      {(guia.materiais || []).map((mat, idx) => (
                        <div key={idx} className="bg-white border rounded-lg p-3 mb-2">
                          <div className="flex justify-between">
                            <div>
                              <p className="font-medium text-sm">{mat.descricao}</p>
                              <p className="text-xs text-gray-500">Ref: {mat.referencia}</p>
                            </div>
                            <p className="font-bold text-purple-600">R$ {mat.valor?.toLocaleString('pt-BR') || '0,00'}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t bg-gray-50 flex justify-end gap-2 shrink-0">
          <button 
            onClick={onClose} 
            className="px-4 py-2 border rounded-lg hover:bg-white text-sm"
          >
            Fechar
          </button>
          <button 
            onClick={() => window.print()} 
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm flex items-center gap-2"
          >
            <FileText className="w-4 h-4" />
            Imprimir
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: ModalConciliarGuia
// =============================================
const ModalConciliarGuia = ({ isOpen, onClose, guia, onSave }) => {
  const [status, setStatus] = useState(guia?.status_conciliacao || 'pendente')
  const [valorGlosa, setValorGlosa] = useState(guia?.valor_glosa_guia || 0)
  const [observacoes, setObservacoes] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (guia) {
      setStatus(guia.status_conciliacao || 'pendente')
      setValorGlosa(guia.valor_glosa_guia || 0)
      setObservacoes('')
    }
  }, [guia])

  if (!isOpen || !guia) return null

  const handleSalvar = async () => {
    setSaving(true)
    try {
      let updateData = { 
        status_conciliacao: status,
        updated_at: new Date()
      }
      
      if (status === 'com_glosa') {
        updateData.valor_glosa_guia = valorGlosa
        updateData.valor_pago = (guia.valor_informado_guia || 0) - valorGlosa
      } else if (status === 'glosa_mantida') {
        updateData.valor_glosa_guia = guia.valor_glosa_guia || 0
        updateData.valor_pago = (guia.valor_informado_guia || 0) - (guia.valor_glosa_guia || 0)
      } else if (status === 'conciliada') {
        updateData.valor_glosa_guia = 0
        updateData.valor_pago = guia.valor_informado_guia || 0
      } else {
        updateData.valor_glosa_guia = 0
        updateData.valor_pago = 0
      }

      await supabase
        .from('guias_tiss')
        .update(updateData)
        .eq('id', guia.id)
      
      notify.success('Guia conciliada com sucesso!')
      onSave()
      onClose()
    } catch (error) {
      console.error('Erro ao salvar:', error)
      notify.error('Erro ao atualizar status')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full max-h-[80vh] overflow-hidden mx-4">
        <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-green-50 to-emerald-50">
          <div>
            <h3 className="font-bold text-gray-900">Conciliar Guia</h3>
            <p className="text-sm text-gray-600">{guia.numero_guia_prestador || guia.numero_guia_operadora}</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/50 rounded"><X className="w-5 h-5" /></button>
        </div>
        
        <div className="p-4 overflow-y-auto max-h-[calc(80vh-120px)]">
          {/* Resumo da Guia */}
          <div className="bg-gray-50 rounded-lg p-3 mb-4">
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <p className="text-xs text-gray-500">Senha</p>
                <p className="font-medium">{guia.senha || '-'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Carteira</p>
                <p className="font-medium">{guia.numero_carteira || '-'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Valor Informado</p>
                <p className="font-medium">R$ {guia.valor_informado_guia?.toLocaleString('pt-BR') || '0,00'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Valor Glosa Atual</p>
                <p className="font-medium text-red-600">R$ {guia.valor_glosa_guia?.toLocaleString('pt-BR') || '0,00'}</p>
              </div>
            </div>
          </div>

          {/* Status */}
          <div className="mb-4">
            <label className="block text-xs font-medium mb-2">Status da Conciliação</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            >
              <option value="pendente">Pendente</option>
              <option value="com_glosa">Com Glosa</option>
              <option value="glosa_mantida">Glosa Mantida</option>
              <option value="conciliada">Conciliada</option>
              <option value="cancelada">Cancelada</option>
            </select>
          </div>

          {/* Valor da Glosa (aparece quando selecionado com_glosa) */}
          {status === 'com_glosa' && (
            <div className="mb-4">
              <label className="block text-xs font-medium mb-2">Valor da Glosa *</label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max={guia.valor_informado_guia || 0}
                  value={valorGlosa}
                  onChange={(e) => setValorGlosa(parseFloat(e.target.value) || 0)}
                  className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
                  placeholder="0,00"
                  required
                />
              </div>
              <p className="text-xs text-gray-500 mt-1">Máximo: R$ {(guia.valor_informado_guia || 0).toLocaleString('pt-BR')}</p>
            </div>
          )}

          {/* Observações */}
          <div>
            <label className="block text-xs font-medium mb-2">Observações</label>
            <textarea
              rows={3}
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-sm resize-none"
              placeholder="Observações sobre a conciliação..."
            />
          </div>
        </div>
        
        <div className="p-4 border-t bg-gray-50 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 border rounded-lg hover:bg-white text-sm">Cancelar</button>
          <button onClick={handleSalvar} disabled={saving} className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm flex items-center gap-2">
            <Check className="w-4 h-4" /> {saving ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function RecebimentoRecurso() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [conciliacao, setConciliacao] = useState(null)
  const [recursos, setRecursos] = useState([])
  const [guias, setGuias] = useState([])
  const [filteredGuias, setFilteredGuias] = useState([])
  const [recursoSelecionado, setRecursoSelecionado] = useState(null)
  const [showGuiaDetails, setShowGuiaDetails] = useState(false)
  const [showGuiasList, setShowGuiasList] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('todas')
  const [selectedGuias, setSelectedGuias] = useState(new Set())
  const [processingAll, setProcessingAll] = useState(false)
  const [modalConciliarOpen, setModalConciliarOpen] = useState(false)
  const [modalVisualizacaoOpen, setModalVisualizacaoOpen] = useState(false)
  const [guiaSelecionada, setGuiaSelecionada] = useState(null)
  
  const [formData, setFormData] = useState({
    recurso_id: '',
    valor_recebido: '',
    data_recebimento: new Date().toISOString().split('T')[0],
    observacoes: ''
  })

  useEffect(() => {
    carregarDados()
  }, [id])

  useEffect(() => {
    filtrarGuias()
  }, [guias, searchTerm, statusFilter])

  const carregarDados = async () => {
    setLoading(true)
    try {
      // Carregar conciliação
      const { data: conc } = await supabase
        .from('conciliacoes')
        .select('*, unidades(nome), convenios(nome)')
        .eq('id', id)
        .single()
      setConciliacao(conc)

      // Carregar recursos com dados das glosas e guias
      const { data: rec } = await supabase
        .from('recursos')
        .select('*, glosas(descricao, valor, codigo_glosa)')
        .eq('conciliacao_id', id)
        .in('status', ['aberto', 'em_analise', 'parcialmente_deferido'])
        .order('data_abertura', { ascending: false })
      
      // Enriquecer recursos com dados das guias
      const recursosEnriquecidos = await Promise.all((rec || []).map(async (recurso) => {
        if (recurso.metadata?.numero_guia_origem) {
          const { data: guia } = await supabase
            .from('guias_tiss')
            .select('numero_guia_prestador, numero_guia_operadora')
            .eq('numero_guia_prestador', recurso.metadata.numero_guia_origem)
            .eq('conciliacao_id', id)
            .maybeSingle()
          
          if (guia) {
            return {
              ...recurso,
              numero_guia: guia.numero_guia_prestador || guia.numero_guia_operadora
            }
          }
        }
        return recurso
      }))
      
      setRecursos(recursosEnriquecidos || [])

      // Carregar guias com todos os campos
      const { data: guiasData } = await supabase
        .from('guias_tiss')
        .select('*')
        .eq('conciliacao_id', id)
        .order('created_at', { ascending: false })
      setGuias(guiasData || [])
      setFilteredGuias(guiasData || [])
    } catch (error) {
      console.error('Erro ao carregar:', error)
    } finally {
      setLoading(false)
    }
  }

  const filtrarGuias = () => {
    let filtered = [...guias]
    
    if (searchTerm) {
      filtered = filtered.filter(g =>
        g.numero_guia_prestador?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        g.numero_guia_operadora?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        g.senha?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        g.numero_carteira?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        g.nome_beneficiario?.toLowerCase().includes(searchTerm.toLowerCase())
      )
    }
    
    if (statusFilter !== 'todas') {
      if (statusFilter === 'pendentes') {
        filtered = filtered.filter(g => g.status_conciliacao === 'pendente' || !g.status_conciliacao)
      } else if (statusFilter === 'com_glosa') {
        filtered = filtered.filter(g => g.status_conciliacao === 'com_glosa' || (g.valor_glosa_guia > 0 && g.status_conciliacao !== 'conciliada'))
      } else {
        filtered = filtered.filter(g => g.status_conciliacao === statusFilter)
      }
    }
    
    setFilteredGuias(filtered)
    // Limpar seleção quando filtrar
    setSelectedGuias(new Set())
  }

  const handleSelectAll = () => {
    if (selectedGuias.size === filteredGuias.length) {
      setSelectedGuias(new Set())
    } else {
      setSelectedGuias(new Set(filteredGuias.map(g => g.id)))
    }
  }

  const handleSelectAllRecursos = () => {
    const todosIds = recursos.map(r => r.id)
    const selecionados = new Set(formData.recurso_id === 'all' ? [] : todosIds)
    const novoValor = formData.recurso_id === 'all' ? '' : 'all'
    setFormData({ ...formData, recurso_id: novoValor })
  }

  const handleSelectGuia = (guiaId) => {
    const newSelected = new Set(selectedGuias)
    if (newSelected.has(guiaId)) {
      newSelected.delete(guiaId)
    } else {
      newSelected.add(guiaId)
    }
    setSelectedGuias(newSelected)
  }

  const handleConciliarTodas = async () => {
    if (selectedGuias.size === 0) {
      notify.error('Selecione pelo menos uma guia')
      return
    }

    if (!window.confirm(`Conciliar ${selectedGuias.size} guia(s) como "Conciliada"?`)) {
      return
    }

    setProcessingAll(true)
    try {
      const ids = Array.from(selectedGuias)
      
      const { error } = await supabase
        .from('guias_tiss')
        .update({ 
          status_conciliacao: 'conciliada',
          valor_glosa_guia: 0,
          valor_pago: 0,
          updated_at: new Date()
        })
        .in('id', ids)
      
      if (error) throw error

      notify.success(`${ids.length} guia(s) conciliada(s) com sucesso!`)
      setSelectedGuias(new Set())
      carregarDados()
    } catch (error) {
      console.error('Erro ao conciliar:', error)
      notify.error('Erro ao conciliar guias')
    } finally {
      setProcessingAll(false)
    }
  }

  const handleMarcarTodasComGlosa = async () => {
    if (selectedGuias.size === 0) {
      notify.error('Selecione pelo menos uma guia')
      return
    }

    if (!window.confirm(`Marcar ${selectedGuias.size} guia(s) como "Com Glosa"?`)) {
      return
    }

    setProcessingAll(true)
    try {
      const ids = Array.from(selectedGuias)
      
      const { error } = await supabase
        .from('guias_tiss')
        .update({ 
          status_conciliacao: 'com_glosa',
          updated_at: new Date()
        })
        .in('id', ids)
      
      if (error) throw error

      notify.success(`${ids.length} guia(s) marcada(s) com glosa!`)
      setSelectedGuias(new Set())
      carregarDados()
    } catch (error) {
      console.error('Erro ao marcar:', error)
      notify.error('Erro ao marcar guias')
    } finally {
      setProcessingAll(false)
    }
  }

  const handleRecursoSelect = (recursoId) => {
    if (recursoId === 'all') {
      setRecursoSelecionado(null)
      setFormData({
        ...formData,
        recurso_id: 'all',
        valor_recebido: ''
      })
      return
    }
    
    const recurso = recursos.find(r => r.id === recursoId)
    if (recurso) {
      setRecursoSelecionado(recurso)
      const valorPendente = (recurso.valor_solicitado || 0) - (recurso.valor_deferido || 0)
      setFormData({
        ...formData,
        recurso_id: recursoId,
        valor_recebido: valorPendente > 0 ? valorPendente.toString() : ''
      })
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    
    if (formData.recurso_id === 'all') {
      // Processar todos os recursos selecionados
      setSaving(true)
      try {
        let totalProcessado = 0
        for (const recurso of recursos) {
          const valorPendente = (recurso.valor_solicitado || 0) - (recurso.valor_deferido || 0)
          if (valorPendente > 0) {
            const novoValorDeferido = recurso.valor_solicitado
            const { error } = await supabase
              .from('recursos')
              .update({
                valor_deferido: novoValorDeferido,
                status: 'deferido',
                data_resposta: formData.data_recebimento,
                parecer: formData.observacoes || null,
                updated_at: new Date()
              })
              .eq('id', recurso.id)
            
            if (error) throw error
            totalProcessado += valorPendente
          }
        }
        notify.success(`${recursos.length} recurso(s) processado(s)! Total: R$ ${totalProcessado.toLocaleString('pt-BR')}`)
        navigate('/conciliacao')
      } catch (error) {
        console.error('Erro ao salvar:', error)
        notify.error('Erro ao processar recursos: ' + error.message)
      } finally {
        setSaving(false)
      }
      return
    }
    
    if (!recursoSelecionado) {
      notify.error('Selecione um recurso')
      return
    }
    
    const valorRecebido = parseFloat(formData.valor_recebido)
    const valorPendente = (recursoSelecionado.valor_solicitado || 0) - (recursoSelecionado.valor_deferido || 0)
    
    if (valorRecebido <= 0) {
      notify.error('Informe um valor válido')
      return
    }
    
    if (valorRecebido > valorPendente) {
      notify.error(`O valor recebido não pode ser maior que o valor pendente (R$ ${valorPendente.toFixed(2)})`)
      return
    }
    
    setSaving(true)
    
    try {
      const round2 = (value) => Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100
      const valorSolicitado = round2(recursoSelecionado.valor_solicitado || 0)
      const novoValorDeferido = round2((recursoSelecionado.valor_deferido || 0) + valorRecebido)
      const totalmenteDeferido = novoValorDeferido >= (valorSolicitado - 0.009)
      const novoStatus = totalmenteDeferido ? 'deferido' : 'parcialmente_deferido'

      const { error } = await supabase
        .from('recursos')
        .update({
          valor_deferido: novoValorDeferido,
          status: novoStatus,
          data_resposta: formData.data_recebimento,
          parecer: formData.observacoes || null,
          updated_at: new Date()
        })
        .eq('id', formData.recurso_id)
      
      if (error) throw error

      if (novoStatus === 'deferido' && recursoSelecionado.glosa_id) {
        await supabase
          .from('glosas')
          .update({ status: 'deferida', possui_recurso: false })
          .eq('id', recursoSelecionado.glosa_id)
      }

      notify.success('Recebimento de recurso registrado com sucesso!')
      navigate('/conciliacao')
    } catch (error) {
      console.error('Erro ao salvar:', error)
      notify.error('Erro ao registrar recebimento: ' + error.message)
    } finally {
      setSaving(false)
    }
  }

  const handleConciliarGuia = (guia) => {
    setGuiaSelecionada(guia)
    setModalConciliarOpen(true)
  }

  const handleVisualizarGuia = (guia) => {
    setGuiaSelecionada(guia)
    setModalVisualizacaoOpen(true)
  }

  const formatarData = (data) => {
    if (!data) return 'N/A'
    return new Date(data).toLocaleDateString('pt-BR')
  }

  // Estatísticas das guias
  const statsGuias = {
    total: guias.length,
    pendentes: guias.filter(g => g.status_conciliacao === 'pendente' || !g.status_conciliacao).length,
    conciliadas: guias.filter(g => g.status_conciliacao === 'conciliada').length,
    comGlosa: guias.filter(g => g.status_conciliacao === 'com_glosa' || g.status_conciliacao === 'glosa_mantida' || (g.valor_glosa_guia > 0 && g.status_conciliacao !== 'conciliada')).length
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-green-600"></div>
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
            <CheckCircle className="w-5 h-5 text-green-600" />
            Registrar Recebimento de Recurso
          </h1>
          <p className="text-sm text-gray-600">Conciliação: {conciliacao?.numero_lote}</p>
        </div>
      </div>

      <div className="p-4">
        {/* Tabs de Navegação */}
        <div className="flex gap-2 mb-4 border-b">
          <button
            onClick={() => setShowGuiasList(false)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              !showGuiasList ? 'border-green-600 text-green-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            <DollarSign className="w-4 h-4 inline mr-1" />
            Registrar Recebimento
          </button>
          <button
            onClick={() => setShowGuiasList(true)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              showGuiasList ? 'border-green-600 text-green-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            <List className="w-4 h-4 inline mr-1" />
            Conciliação de Guias ({guias.length})
          </button>
        </div>

        {!showGuiasList ? (
          // Aba de Registrar Recebimento
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <div className="bg-white rounded-lg border p-4">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-medium text-sm flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-green-600" />
                    Dados do Recebimento
                  </h3>
                  <button
                    type="button"
                    onClick={handleSelectAllRecursos}
                    className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
                  >
                    {formData.recurso_id === 'all' ? (
                      <><CheckSquare className="w-3 h-3" /> Desmarcar Todos</>
                    ) : (
                      <><Square className="w-3 h-3" /> Selecionar Todos</>
                    )}
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium mb-1">Selecione o Recurso *</label>
                    <select
                      value={formData.recurso_id}
                      onChange={(e) => handleRecursoSelect(e.target.value)}
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                      required
                    >
                      <option value="">Selecione um recurso</option>
                      <option value="all">✅ TODOS OS RECURSOS</option>
                      {recursos.map((recurso) => {
                        const valorPendente = (recurso.valor_solicitado || 0) - (recurso.valor_deferido || 0)
                        const numeroGuia = recurso.numero_guia || recurso.metadata?.numero_guia_origem || 'SEM GUIA'
                        return (
                          <option key={recurso.id} value={recurso.id}>
                            Guia: {numeroGuia} - {recurso.glosas?.descricao?.substring(0, 30)} - Pendente: R$ {valorPendente.toLocaleString('pt-BR')}
                          </option>
                        )
                      })}
                    </select>
                    {recursos.length === 0 && (
                      <p className="text-xs text-gray-500 mt-1">Nenhum recurso em aberto</p>
                    )}
                  </div>

                  {recursoSelecionado && formData.recurso_id !== 'all' && (
                    <>
                      <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-3 border border-green-200">
                        <div className="grid grid-cols-2 gap-2 text-sm">
                          <div>
                            <p className="text-xs text-gray-500">Nº Guia</p>
                            <p className="font-medium">{recursoSelecionado.numero_guia || recursoSelecionado.metadata?.numero_guia_origem || '-'}</p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-500">Valor Solicitado</p>
                            <p className="font-bold text-purple-600">
                              R$ {recursoSelecionado.valor_solicitado?.toLocaleString('pt-BR')}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-500">Já Recebido</p>
                            <p className="font-bold text-green-600">
                              R$ {(recursoSelecionado.valor_deferido || 0).toLocaleString('pt-BR')}
                            </p>
                          </div>
                          <div className="col-span-2">
                            <p className="text-xs text-gray-500">Valor Pendente</p>
                            <p className="font-bold text-orange-600">
                              R$ {((recursoSelecionado.valor_solicitado || 0) - (recursoSelecionado.valor_deferido || 0)).toLocaleString('pt-BR')}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium mb-1">Valor Recebido *</label>
                        <div className="relative">
                          <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            max={(recursoSelecionado.valor_solicitado || 0) - (recursoSelecionado.valor_deferido || 0)}
                            value={formData.valor_recebido}
                            onChange={(e) => setFormData({...formData, valor_recebido: e.target.value})}
                            className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
                            required
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {formData.recurso_id === 'all' && (
                    <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
                      <p className="text-sm font-medium text-blue-800">
                        Você selecionou TODOS os recursos ({recursos.length} recursos)
                      </p>
                      <p className="text-xs text-blue-600 mt-1">
                        Todos os recursos serão marcados como deferidos integralmente.
                      </p>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium mb-1">Data do Recebimento *</label>
                    <div className="relative">
                      <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="date"
                        value={formData.data_recebimento}
                        onChange={(e) => setFormData({...formData, data_recebimento: e.target.value})}
                        className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">Observações</label>
                    <textarea
                      rows={3}
                      value={formData.observacoes}
                      onChange={(e) => setFormData({...formData, observacoes: e.target.value})}
                      className="w-full px-3 py-2 border rounded-lg text-sm resize-none"
                      placeholder="Observações sobre o recebimento..."
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-3 border-t">
                    <Link to="/conciliacao" className="px-4 py-2 border rounded-lg hover:bg-gray-50 text-sm">
                      Cancelar
                    </Link>
                    <button
                      type="submit"
                      disabled={saving || (!recursoSelecionado && formData.recurso_id !== 'all')}
                      className="px-5 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 text-sm flex items-center gap-2"
                    >
                      <CheckCircle className="w-4 h-4" />
                      {saving ? 'Salvando...' : 'Registrar Recebimento'}
                    </button>
                  </div>
                </form>
              </div>
            </div>

            <div className="lg:col-span-1">
              {recursoSelecionado && formData.recurso_id !== 'all' ? (
                <div className="space-y-4">
                  <div className="bg-white rounded-lg border p-4">
                    <h3 className="font-medium text-sm mb-3 flex items-center gap-2 text-purple-700">
                      <FileText className="w-4 h-4" />
                      Detalhes do Recurso
                    </h3>
                    
                    <div className="space-y-2 text-sm">
                      <div><p className="text-xs text-gray-500">Protocolo</p><p className="font-medium">{recursoSelecionado.numero_protocolo || 'N/A'}</p></div>
                      <div><p className="text-xs text-gray-500">Data Abertura</p><p className="font-medium">{formatarData(recursoSelecionado.data_abertura)}</p></div>
                      <div><p className="text-xs text-gray-500">Status</p><StatusBadge status={recursoSelecionado.status || 'aberto'} /></div>
                      <div><p className="text-xs text-gray-500">Glosa</p><p className="font-medium">{recursoSelecionado.glosas?.descricao || 'N/A'}</p></div>
                    </div>
                  </div>

                  {recursoSelecionado.metadata && (
                    <div className="bg-white rounded-lg border p-4">
                      <button onClick={() => setShowGuiaDetails(!showGuiaDetails)} className="w-full flex items-center justify-between">
                        <h3 className="font-medium text-sm flex items-center gap-2 text-blue-700">
                          <FileCode className="w-4 h-4" />Dados da Guia
                        </h3>
                        {showGuiaDetails ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      </button>
                      {showGuiaDetails && (
                        <div className="mt-3 space-y-2 text-xs">
                          <div className="grid grid-cols-2 gap-1">
                            <span className="text-gray-500">Guia:</span>
                            <span className="font-medium">{recursoSelecionado.metadata.numero_guia_origem || 'N/A'}</span>
                            <span className="text-gray-500">Senha:</span>
                            <span className="font-medium">{recursoSelecionado.metadata.senha || 'N/A'}</span>
                            <span className="text-gray-500">Cód. Glosa:</span>
                            <span className="font-medium text-red-600">{recursoSelecionado.metadata.cod_glosa || 'N/A'}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-white rounded-lg border p-6 text-center">
                  <FileText className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                  <p className="text-sm text-gray-500">Selecione um recurso</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          // Aba de Conciliação de Guias
          <div>
            {/* Stats Cards */}
            <div className="grid grid-cols-4 gap-3 mb-4">
              <div className="bg-white rounded-lg p-3 border-l-4 border-l-blue-500">
                <p className="text-xs text-gray-500">Total de Guias</p>
                <p className="text-xl font-bold">{statsGuias.total}</p>
              </div>
              <div className="bg-white rounded-lg p-3 border-l-4 border-l-yellow-500">
                <p className="text-xs text-gray-500">Pendentes</p>
                <p className="text-xl font-bold text-yellow-600">{statsGuias.pendentes}</p>
              </div>
              <div className="bg-white rounded-lg p-3 border-l-4 border-l-green-500">
                <p className="text-xs text-gray-500">Conciliadas</p>
                <p className="text-xl font-bold text-green-600">{statsGuias.conciliadas}</p>
              </div>
              <div className="bg-white rounded-lg p-3 border-l-4 border-l-red-500">
                <p className="text-xs text-gray-500">Com Glosa</p>
                <p className="text-xl font-bold text-red-600">{statsGuias.comGlosa}</p>
              </div>
            </div>

            {/* Filtros e Ações */}
            <div className="bg-white rounded-lg border p-3 mb-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[250px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Buscar por guia, senha, carteira ou beneficiário..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 border rounded-lg text-sm"
                  />
                </div>
                
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-1.5 border rounded-lg text-sm bg-white"
                >
                  <option value="todas">Todas</option>
                  <option value="pendentes">Pendentes</option>
                  <option value="conciliada">Conciliadas</option>
                  <option value="com_glosa">Com Glosa</option>
                </select>

                <button onClick={carregarDados} className="p-2 border rounded-lg hover:bg-gray-50">
                  <RefreshCw className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    onClick={handleSelectAll}
                    className="px-3 py-1.5 border rounded-lg text-sm hover:bg-gray-50 flex items-center gap-1"
                  >
                    {selectedGuias.size === filteredGuias.length && filteredGuias.length > 0 ? (
                      <CheckSquare className="w-4 h-4 text-blue-600" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                    Selecionar Todos
                  </button>
                  
                  <button
                    onClick={handleConciliarTodas}
                    disabled={selectedGuias.size === 0 || processingAll}
                    className="px-3 py-1.5 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 disabled:opacity-50 flex items-center gap-1"
                  >
                    <Check className="w-4 h-4" />
                    Conciliar Selecionados
                  </button>
                  
                  <button
                    onClick={handleMarcarTodasComGlosa}
                    disabled={selectedGuias.size === 0 || processingAll}
                    className="px-3 py-1.5 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700 disabled:opacity-50 flex items-center gap-1"
                  >
                    <AlertCircle className="w-4 h-4" />
                    Marcar com Glosa
                  </button>
                </div>
              </div>
            </div>

            {/* Lista de Guias */}
            <div className="bg-white rounded-lg border overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="w-10 py-3 px-3 text-center">
                        <button onClick={handleSelectAll} className="p-1">
                          {selectedGuias.size === filteredGuias.length && filteredGuias.length > 0 ? (
                            <CheckSquare className="w-4 h-4 text-blue-600" />
                          ) : (
                            <Square className="w-4 h-4 text-gray-400" />
                          )}
                        </button>
                      </th>
                      <th className="text-left py-3 px-3 text-xs font-medium text-gray-500">Guia</th>
                      <th className="text-left py-3 px-3 text-xs font-medium text-gray-500">Beneficiário</th>
                      <th className="text-left py-3 px-3 text-xs font-medium text-gray-500">Senha</th>
                      <th className="text-left py-3 px-3 text-xs font-medium text-gray-500">Carteira</th>
                      <th className="text-right py-3 px-3 text-xs font-medium text-gray-500">Valor Info.</th>
                      <th className="text-right py-3 px-3 text-xs font-medium text-gray-500">Valor Pago</th>
                      <th className="text-right py-3 px-3 text-xs font-medium text-gray-500">Valor Glosa</th>
                      <th className="text-center py-3 px-3 text-xs font-medium text-gray-500">Status</th>
                      <th className="text-center py-3 px-3 text-xs font-medium text-gray-500">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {filteredGuias.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="text-center py-8 text-gray-500">Nenhuma guia encontrada</td>
                      </tr>
                    ) : (
                      filteredGuias.map((guia) => {
                        const isConciliada = guia.status_conciliacao === 'conciliada'
                        return (
                          <tr key={guia.id} className="hover:bg-gray-50">
                            <td className="py-3 px-3 text-center">
                              {!isConciliada ? (
                                <button onClick={() => handleSelectGuia(guia.id)} className="p-1">
                                  {selectedGuias.has(guia.id) ? (
                                    <CheckSquare className="w-4 h-4 text-blue-600" />
                                  ) : (
                                    <Square className="w-4 h-4 text-gray-400" />
                                  )}
                                </button>
                              ) : (
                                <div className="w-4" />
                              )}
                            </td>
                            <td className="py-3 px-3 text-sm font-mono">{guia.numero_guia_prestador || guia.numero_guia_operadora || '-'}</td>
                            <td className="py-3 px-3 text-sm">{guia.nome_beneficiario || '-'}</td>
                            <td className="py-3 px-3 text-sm">{guia.senha || '-'}</td>
                            <td className="py-3 px-3 text-sm">{guia.numero_carteira || '-'}</td>
                            <td className="py-3 px-3 text-sm text-right">R$ {guia.valor_informado_guia?.toLocaleString('pt-BR') || '0,00'}</td>
                            <td className="py-3 px-3 text-sm text-right text-green-600 font-medium">R$ {guia.valor_pago?.toLocaleString('pt-BR') || '0,00'}</td>
                            <td className="py-3 px-3 text-sm text-right">
                              <span className={guia.valor_glosa_guia > 0 ? 'text-red-600 font-medium' : ''}>
                                R$ {guia.valor_glosa_guia?.toLocaleString('pt-BR') || '0,00'}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-center">
                              <StatusBadge status={guia.status_conciliacao || (guia.valor_glosa_guia > 0 ? 'com_glosa' : 'pendente')} />
                            </td>
                            <td className="py-3 px-3 text-center">
                              <div className="flex items-center justify-center gap-2">
                                <button
                                  onClick={() => handleVisualizarGuia(guia)}
                                  className="inline-flex items-center gap-1 px-2 py-1 bg-blue-600 text-white rounded text-xs hover:bg-blue-700"
                                  title="Visualizar Guia"
                                >
                                  <Eye className="w-3 h-3" /> Ver
                                </button>
                                {!isConciliada && (
                                  <button
                                    onClick={() => handleConciliarGuia(guia)}
                                    className="inline-flex items-center gap-1 px-2 py-1 bg-green-600 text-white rounded text-xs hover:bg-green-700"
                                    title="Conciliar Guia"
                                  >
                                    <Check className="w-3 h-3" /> Conciliar
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal de Conciliação de Guia */}
      <ModalConciliarGuia
        isOpen={modalConciliarOpen}
        onClose={() => setModalConciliarOpen(false)}
        guia={guiaSelecionada}
        onSave={carregarDados}
      />

      {/* Modal de Visualização da Guia (Estilo Espelho TISS) */}
      <ModalVisualizacaoGuia
        isOpen={modalVisualizacaoOpen}
        onClose={() => setModalVisualizacaoOpen(false)}
        guia={guiaSelecionada}
      />
    </div>
  )
}
