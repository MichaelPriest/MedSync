import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { 
  ArrowLeft, FileCode, Save, CheckCircle, AlertCircle, 
  DollarSign, Calendar, Hash, User, Building2, CreditCard,
  FileText, Clock, ChevronDown, ChevronRight, Edit, X,
  Plus, Trash2, Eye, Paperclip, Upload, Image, File
} from 'lucide-react'

// =============================================
// COMPONENTE: StatusBadge
// =============================================
const StatusBadge = ({ status }) => {
  const styles = {
    pendente: 'bg-yellow-100 text-yellow-700',
    com_glosa: 'bg-red-100 text-red-700',
    conciliada: 'bg-green-100 text-green-700',
    em_analise: 'bg-blue-100 text-blue-700',
    cancelada: 'bg-gray-100 text-gray-700'
  }
  const labels = {
    pendente: 'Pendente',
    com_glosa: 'Com Glosa',
    conciliada: 'Conciliada',
    em_analise: 'Em Análise',
    cancelada: 'Cancelada'
  }
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${styles[status] || 'bg-gray-100'}`}>
      {labels[status] || status}
    </span>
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
  const [guia, setGuia] = useState(null)
  const [conciliacao, setConciliacao] = useState(null)
  const [glosa, setGlosa] = useState(null)
  const [procedimentosExpanded, setProcedimentosExpanded] = useState(true)
  const [editMode, setEditMode] = useState(false)
  const [formData, setFormData] = useState({
    status_conciliacao: '',
    observacoes: '',
    valor_glosa_manual: '',
    codigo_glosa_manual: '',
    descricao_glosa_manual: ''
  })

  useEffect(() => {
    carregarDados()
  }, [guiaId])

  const carregarDados = async () => {
    setLoading(true)
    try {
      // Carregar guia
      const { data: guiaData } = await supabase
        .from('guias_tiss')
        .select('*')
        .eq('id', guiaId)
        .single()
      setGuia(guiaData)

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
            descricao_glosa_manual: glosaData.descricao || ''
          })
        } else {
          setFormData({
            status_conciliacao: guiaData.status_conciliacao || 'pendente',
            observacoes: '',
            valor_glosa_manual: guiaData.valor_glosa_guia?.toString() || '',
            codigo_glosa_manual: guiaData.codigo_glosa || '',
            descricao_glosa_manual: guiaData.descricao_glosa || ''
          })
        }
      }
    } catch (error) {
      console.error('Erro ao carregar:', error)
    } finally {
      setLoading(false)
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
          motivo: formData.observacoes || null,
          valor: valorGlosa,
          status: 'pendente',
          data_identificacao: new Date().toISOString().split('T')[0],
          possui_recurso: false
        }

        if (glosa?.id) {
          // Atualizar glosa existente
          await supabase.from('glosas').update(glosaData).eq('id', glosa.id)
        } else {
          // Criar nova glosa
          await supabase.from('glosas').insert(glosaData)
          
          // Atualizar valor_glosa na conciliação
          const novoTotal = (conciliacao?.valor_glosa || 0) + valorGlosa
          await supabase.from('conciliacoes').update({ valor_glosa: novoTotal }).eq('id', guia.conciliacao_id)
        }
      }

      alert('Guia atualizada com sucesso!')
      carregarDados()
      setEditMode(false)
    } catch (error) {
      console.error('Erro ao salvar:', error)
      alert('Erro ao salvar alterações')
    } finally {
      setSaving(false)
    }
  }

  const handleCriarGlosa = async () => {
    const valor = parseFloat(formData.valor_glosa_manual) || guia.valor_glosa_guia || 0
    if (valor <= 0) {
      alert('Informe um valor para a glosa')
      return
    }

    setSaving(true)
    try {
      const glosaData = {
        tenant_id: guia.tenant_id,
        conciliacao_id: guia.conciliacao_id,
        unidade_id: guia.unidade_id,
        convenio_id: guia.convenio_id,
        guia_tiss_id: guiaId,
        codigo_glosa: formData.codigo_glosa_manual || guia.codigo_glosa || 'N/A',
        descricao: formData.descricao_glosa_manual || guia.descricao_glosa || 'Glosa da guia',
        motivo: formData.observacoes || guia.motivo_glosa || null,
        valor: valor,
        status: 'pendente',
        data_identificacao: new Date().toISOString().split('T')[0],
        possui_recurso: false
      }

      await supabase.from('glosas').insert(glosaData)

      // Atualizar valor_glosa na conciliação
      const novoTotal = (conciliacao?.valor_glosa || 0) + valor
      await supabase.from('conciliacoes').update({ valor_glosa: novoTotal }).eq('id', guia.conciliacao_id)

      // Atualizar status da guia
      await supabase
        .from('guias_tiss')
        .update({ status_conciliacao: 'com_glosa' })
        .eq('id', guiaId)

      alert('Glosa criada com sucesso!')
      carregarDados()
    } catch (error) {
      console.error('Erro ao criar glosa:', error)
      alert('Erro ao criar glosa')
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

  if (!guia) {
    return (
      <div className="p-8 text-center">
        <p className="text-gray-500">Guia não encontrada</p>
        <Link to="/conciliacao" className="text-blue-600 hover:underline mt-4 block">Voltar</Link>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to={`/conciliacao/guias/${guia.conciliacao_id}`} className="p-1.5 hover:bg-gray-100 rounded-lg">
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </Link>
            <div>
              <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <FileCode className="w-5 h-5 text-blue-600" />
                Detalhes da Guia
              </h1>
              <p className="text-sm text-gray-600">
                {guia.numero_guia_prestador || guia.numero_guia_operadora}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={guia.status_conciliacao || (guia.valor_glosa_guia > 0 ? 'com_glosa' : 'pendente')} />
            {!editMode && (
              <button onClick={() => setEditMode(true)} className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm flex items-center gap-1.5">
                <Edit className="w-4 h-4" /> Editar
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="p-4">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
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
                <div className="grid grid-cols-2 gap-4">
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
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-gray-50 p-3 rounded-lg">
                    <p className="text-xs text-gray-500">Valor Informado</p>
                    <p className="text-xl font-bold">R$ {guia.valor_informado_guia?.toLocaleString('pt-BR') || '0,00'}</p>
                  </div>
                  <div className="bg-gray-50 p-3 rounded-lg">
                    <p className="text-xs text-gray-500">Valor Processado</p>
                    <p className="text-xl font-bold">R$ {guia.valor_processado_guia?.toLocaleString('pt-BR') || '0,00'}</p>
                  </div>
                  <div className="bg-green-50 p-3 rounded-lg border border-green-200">
                    <p className="text-xs text-gray-500">Valor Liberado</p>
                    <p className="text-xl font-bold text-green-600">R$ {guia.valor_liberado_guia?.toLocaleString('pt-BR') || '0,00'}</p>
                  </div>
                  <div className={`p-3 rounded-lg border ${guia.valor_glosa_guia > 0 ? 'bg-red-50 border-red-200' : 'bg-gray-50'}`}>
                    <p className="text-xs text-gray-500">Valor Glosa</p>
                    <p className={`text-xl font-bold ${guia.valor_glosa_guia > 0 ? 'text-red-600' : ''}`}>
                      R$ {guia.valor_glosa_guia?.toLocaleString('pt-BR') || '0,00'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Glosa */}
            {guia.valor_glosa_guia > 0 && (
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
                    <p className="font-medium">{guia.codigo_glosa || 'N/A'}</p>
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
                        <div className="grid grid-cols-3 gap-2 mt-2 text-xs">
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
                <div className="mt-4 pt-4 border-t">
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
                      <label className="block text-xs font-medium mb-1">Código da Glosa</label>
                      <input
                        type="text"
                        value={formData.codigo_glosa_manual}
                        onChange={(e) => setFormData({...formData, codigo_glosa_manual: e.target.value})}
                        className="w-full px-3 py-1.5 border rounded-lg text-sm"
                        placeholder="Ex: 1403"
                      />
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
                      <label className="block text-xs font-medium mb-1">Observações</label>
                      <textarea
                        rows={3}
                        value={formData.observacoes}
                        onChange={(e) => setFormData({...formData, observacoes: e.target.value})}
                        className="w-full px-3 py-1.5 border rounded-lg text-sm resize-none"
                      />
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={handleSalvar}
                        disabled={saving}
                        className="flex-1 px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm flex items-center justify-center gap-1.5"
                      >
                        <Save className="w-4 h-4" /> {saving ? 'Salvando...' : 'Salvar'}
                      </button>
                      <button
                        onClick={() => setEditMode(false)}
                        className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {!glosa && guia.valor_glosa_guia > 0 && (
                      <button
                        onClick={handleCriarGlosa}
                        className="w-full px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm flex items-center justify-center gap-1.5"
                      >
                        <AlertCircle className="w-4 h-4" /> Registrar Glosa (R$ {guia.valor_glosa_guia?.toLocaleString('pt-BR')})
                      </button>
                    )}
                    
                    {glosa && (
                      <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                        <p className="text-sm font-medium text-green-800 flex items-center gap-1">
                          <CheckCircle className="w-4 h-4" /> Glosa Registrada
                        </p>
                        <p className="text-xs text-green-700 mt-1">Valor: R$ {glosa.valor?.toLocaleString('pt-BR')}</p>
                        <p className="text-xs text-green-700">Status: {glosa.status}</p>
                      </div>
                    )}

                    <div className="text-xs text-gray-500">
                      <p>Status atual: <StatusBadge status={guia.status_conciliacao || 'pendente'} /></p>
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
    </div>
  )
}