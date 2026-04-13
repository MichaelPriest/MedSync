import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { 
  FileText, Search, Eye, ChevronLeft, Calendar, 
  Building2, CreditCard, Download, Filter, ChevronDown,
  Check, AlertCircle, CheckCircle, Clock, RefreshCw,
  FileCode, Hash, User, Package, DollarSign, X
} from 'lucide-react'

// =============================================
// COMPONENTE: StatusBadge
// =============================================
const StatusBadge = ({ status }) => {
  const styles = {
    conciliada: 'bg-green-100 text-green-700',
    pendente: 'bg-yellow-100 text-yellow-700',
    com_glosa: 'bg-red-100 text-red-700',
    em_analise: 'bg-blue-100 text-blue-700',
    cancelada: 'bg-gray-100 text-gray-700'
  }
  const labels = {
    conciliada: 'Conciliada', 
    pendente: 'Pendente',
    com_glosa: 'Com Glosa',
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
// COMPONENTE: FilterDropdown
// =============================================
const FilterDropdown = ({ options, value, onChange }) => {
  const [isOpen, setIsOpen] = useState(false)
  const selected = options.find(o => o.value === value)
  
  return (
    <div className="relative">
      <button 
        onClick={() => setIsOpen(!isOpen)} 
        className="flex items-center gap-2 px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm"
      >
        <Filter className="w-4 h-4" />
        <span>{selected?.label || 'Status'}</span>
        <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {isOpen && (
        <div className="absolute left-0 mt-1 w-44 bg-white rounded-lg shadow-lg border py-1 z-50">
          {options.map((o) => (
            <button 
              key={o.value} 
              onClick={() => { onChange(o.value); setIsOpen(false) }} 
              className="w-full px-3 py-1.5 text-left text-sm hover:bg-gray-50 flex items-center justify-between"
            >
              {o.label}
              {value === o.value && <Check className="w-4 h-4 text-blue-600" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: ModalDetalhesGuia
// =============================================
const ModalDetalhesGuia = ({ isOpen, onClose, guia }) => {
  if (!isOpen || !guia) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[85vh] overflow-hidden mx-4">
        <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50">
          <div>
            <h3 className="font-bold text-gray-900">Detalhes da Guia TISS</h3>
            <p className="text-sm text-gray-600">{guia.numero_guia_prestador || guia.numero_guia_operadora}</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/50 rounded">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="p-4 overflow-y-auto max-h-[calc(85vh-120px)]">
          {/* Informações Básicas */}
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="bg-gray-50 p-3 rounded">
              <p className="text-xs text-gray-500">Guia Prestador</p>
              <p className="font-medium">{guia.numero_guia_prestador || '-'}</p>
            </div>
            <div className="bg-gray-50 p-3 rounded">
              <p className="text-xs text-gray-500">Guia Operadora</p>
              <p className="font-medium">{guia.numero_guia_operadora || '-'}</p>
            </div>
            <div className="bg-gray-50 p-3 rounded">
              <p className="text-xs text-gray-500">Senha</p>
              <p className="font-medium">{guia.senha || '-'}</p>
            </div>
            <div className="bg-gray-50 p-3 rounded">
              <p className="text-xs text-gray-500">Número Carteira</p>
              <p className="font-medium">{guia.numero_carteira || '-'}</p>
            </div>
            <div className="bg-gray-50 p-3 rounded">
              <p className="text-xs text-gray-500">Data Início</p>
              <p className="font-medium">
                {guia.data_inicio_fat ? new Date(guia.data_inicio_fat).toLocaleDateString('pt-BR') : '-'}
              </p>
            </div>
            <div className="bg-gray-50 p-3 rounded">
              <p className="text-xs text-gray-500">Situação</p>
              <p className="font-medium">{guia.situacao_guia || '-'}</p>
            </div>
          </div>

          {/* Valores */}
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-3 mb-4">
            <h4 className="font-medium text-sm mb-2">Valores</h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-gray-600">Valor Informado</p>
                <p className="text-lg font-bold">R$ {(guia.valor_informado_guia || 0).toLocaleString('pt-BR')}</p>
              </div>
              <div>
                <p className="text-xs text-gray-600">Valor Processado</p>
                <p className="text-lg font-bold">R$ {(guia.valor_processado_guia || 0).toLocaleString('pt-BR')}</p>
              </div>
              <div>
                <p className="text-xs text-gray-600">Valor Liberado</p>
                <p className="text-lg font-bold text-green-600">R$ {(guia.valor_liberado_guia || 0).toLocaleString('pt-BR')}</p>
              </div>
              <div>
                <p className="text-xs text-gray-600">Valor Glosa</p>
                <p className="text-lg font-bold text-red-600">R$ {(guia.valor_glosa_guia || 0).toLocaleString('pt-BR')}</p>
              </div>
            </div>
          </div>

          {/* Glosa */}
          {guia.codigo_glosa && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4">
              <h4 className="font-medium text-sm text-red-800 mb-2">Glosa Identificada</h4>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <p className="text-xs text-gray-500">Código da Glosa</p>
                  <p className="font-medium">{guia.codigo_glosa}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Valor Glosado</p>
                  <p className="font-medium text-red-600">R$ {(guia.valor_glosa_guia || 0).toLocaleString('pt-BR')}</p>
                </div>
              </div>
              {guia.descricao_glosa && (
                <div className="mt-2">
                  <p className="text-xs text-gray-500">Descrição</p>
                  <p className="text-sm">{guia.descricao_glosa}</p>
                </div>
              )}
            </div>
          )}

          {/* Procedimentos */}
          {guia.procedimentos?.length > 0 && (
            <div>
              <h4 className="font-medium text-sm mb-2">Procedimentos ({guia.procedimentos.length})</h4>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {guia.procedimentos.map((proc, idx) => (
                  <div key={idx} className="bg-gray-50 p-3 rounded text-sm">
                    <p className="font-medium">{proc.descricaoProcedimento}</p>
                    <div className="grid grid-cols-3 gap-2 mt-1 text-xs text-gray-500">
                      <span>Cód: {proc.codigoProcedimento}</span>
                      <span>Qtd: {proc.qtdExecutada}</span>
                      <span>Valor: R$ {proc.valorInformado?.toLocaleString('pt-BR')}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        
        <div className="p-4 border-t bg-gray-50 flex justify-end">
          <button onClick={onClose} className="px-4 py-1.5 border rounded-lg hover:bg-white text-sm">
            Fechar
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function ListarConciliacoes() {
  const { id } = useParams()
  const [loading, setLoading] = useState(true)
  const [conciliacao, setConciliacao] = useState(null)
  const [guias, setGuias] = useState([])
  const [filteredGuias, setFilteredGuias] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('todas')
  const [modalOpen, setModalOpen] = useState(false)
  const [guiaSelecionada, setGuiaSelecionada] = useState(null)
  const [stats, setStats] = useState({ 
    total: 0, 
    totalValor: 0,
    totalGlosa: 0,
    pendentes: 0,
    conciliadas: 0,
    comGlosa: 0
  })

  useEffect(() => {
    carregarDados()
  }, [id])

  useEffect(() => {
    filtrarGuias()
  }, [searchTerm, statusFilter, guias])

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

      // Carregar GUIAS TISS da conciliação
      const { data: guiasData } = await supabase
        .from('guias_tiss')
        .select('*')
        .eq('conciliacao_id', id)
        .order('created_at', { ascending: false })

      setGuias(guiasData || [])
      setFilteredGuias(guiasData || [])
      
      // Calcular estatísticas
      const total = guiasData?.length || 0
      const totalValor = (guiasData || []).reduce((sum, g) => sum + (g.valor_informado_guia || 0), 0)
      const totalGlosa = (guiasData || []).reduce((sum, g) => sum + (g.valor_glosa_guia || 0), 0)
      const pendentes = (guiasData || []).filter(g => g.status_conciliacao === 'pendente' || !g.status_conciliacao).length
      const conciliadas = (guiasData || []).filter(g => g.status_conciliacao === 'conciliada').length
      const comGlosa = (guiasData || []).filter(g => g.valor_glosa_guia > 0).length
      
      setStats({ total, totalValor, totalGlosa, pendentes, conciliadas, comGlosa })
      
    } catch (error) {
      console.error('Erro ao carregar:', error)
    } finally {
      setLoading(false)
    }
  }

  const filtrarGuias = () => {
    let filtered = [...guias]
    
    // Filtro de busca
    if (searchTerm) {
      filtered = filtered.filter(g => 
        g.numero_guia_prestador?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        g.numero_guia_operadora?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        g.senha?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        g.numero_carteira?.toLowerCase().includes(searchTerm.toLowerCase())
      )
    }
    
    // Filtro de status
    if (statusFilter !== 'todas') {
      if (statusFilter === 'pendente') {
        filtered = filtered.filter(g => g.status_conciliacao === 'pendente' || !g.status_conciliacao)
      } else if (statusFilter === 'com_glosa') {
        filtered = filtered.filter(g => g.valor_glosa_guia > 0)
      } else {
        filtered = filtered.filter(g => g.status_conciliacao === statusFilter)
      }
    }
    
    setFilteredGuias(filtered)
  }

  const handleViewGuia = (guia) => {
    setGuiaSelecionada(guia)
    setModalOpen(true)
  }

  const handleExport = () => {
    const headers = ['Guia Prestador', 'Guia Operadora', 'Senha', 'Carteira', 'Data Início', 'Valor Informado', 'Valor Glosa', 'Status']
    const rows = filteredGuias.map(g => [
      g.numero_guia_prestador || '',
      g.numero_guia_operadora || '',
      g.senha || '',
      g.numero_carteira || '',
      g.data_inicio_fat || '',
      g.valor_informado_guia?.toFixed(2) || '0.00',
      g.valor_glosa_guia?.toFixed(2) || '0.00',
      g.status_conciliacao || (g.valor_glosa_guia > 0 ? 'com_glosa' : 'pendente')
    ])
    const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `guias_${conciliacao?.numero_lote}_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
  }

  const statusOptions = [
    { value: 'todas', label: 'Todas as Guias' },
    { value: 'pendente', label: 'Pendentes' },
    { value: 'conciliada', label: 'Conciliadas' },
    { value: 'com_glosa', label: 'Com Glosa' }
  ]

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
      <div className="bg-white border-b px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/conciliacao" className="p-1.5 hover:bg-gray-100 rounded-lg">
              <ChevronLeft className="w-5 h-5 text-gray-600" />
            </Link>
            <div>
              <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <FileCode className="w-5 h-5 text-blue-600" />
                Guias TISS da Conciliação
              </h1>
              <p className="text-sm text-gray-600">
                {conciliacao?.numero_lote} • {conciliacao?.unidades?.nome} • {conciliacao?.convenios?.nome}
              </p>
            </div>
          </div>
          <button
            onClick={handleExport}
            className="flex items-center gap-1.5 px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm"
          >
            <Download className="w-4 h-4" /> Exportar
          </button>
        </div>
      </div>

      <div className="p-4">
        <div className="max-w-full mx-auto">
          {/* Stats Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 mb-4">
            <div className="bg-white rounded-lg border p-3">
              <div className="flex items-center gap-2">
                <FileCode className="w-4 h-4 text-blue-500" />
                <p className="text-xs text-gray-500">Total de Guias</p>
              </div>
              <p className="text-xl font-bold">{stats.total}</p>
            </div>
            <div className="bg-white rounded-lg border p-3">
              <div className="flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-green-500" />
                <p className="text-xs text-gray-500">Valor Total</p>
              </div>
              <p className="text-xl font-bold text-green-600">
                R$ {stats.totalValor.toLocaleString('pt-BR')}
              </p>
            </div>
            <div className="bg-white rounded-lg border p-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-500" />
                <p className="text-xs text-gray-500">Total Glosas</p>
              </div>
              <p className="text-xl font-bold text-red-600">
                R$ {stats.totalGlosa.toLocaleString('pt-BR')}
              </p>
            </div>
            <div className="bg-white rounded-lg border p-3">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-yellow-500" />
                <p className="text-xs text-gray-500">Pendentes</p>
              </div>
              <p className="text-xl font-bold text-yellow-600">{stats.pendentes}</p>
            </div>
            <div className="bg-white rounded-lg border p-3">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <p className="text-xs text-gray-500">Conciliadas</p>
              </div>
              <p className="text-xl font-bold text-green-600">{stats.conciliadas}</p>
            </div>
            <div className="bg-white rounded-lg border p-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-500" />
                <p className="text-xs text-gray-500">Com Glosa</p>
              </div>
              <p className="text-xl font-bold text-red-600">{stats.comGlosa}</p>
            </div>
          </div>

          {/* Filtros */}
          <div className="bg-white rounded-lg border p-3 mb-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[250px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Buscar por guia, senha ou carteira..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 border rounded-lg text-sm bg-white"
                />
              </div>
              <FilterDropdown 
                options={statusOptions} 
                value={statusFilter} 
                onChange={setStatusFilter} 
              />
              <button 
                onClick={carregarDados} 
                className="p-2 border rounded-lg hover:bg-gray-50"
                title="Atualizar"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Tabela de Guias */}
          <div className="bg-white rounded-lg border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="text-left py-2.5 px-3 text-xs font-medium text-gray-500">Guia Prestador</th>
                    <th className="text-left py-2.5 px-3 text-xs font-medium text-gray-500">Guia Operadora</th>
                    <th className="text-left py-2.5 px-3 text-xs font-medium text-gray-500">Senha</th>
                    <th className="text-left py-2.5 px-3 text-xs font-medium text-gray-500">Carteira</th>
                    <th className="text-left py-2.5 px-3 text-xs font-medium text-gray-500">Data Início</th>
                    <th className="text-right py-2.5 px-3 text-xs font-medium text-gray-500">Valor Informado</th>
                    <th className="text-right py-2.5 px-3 text-xs font-medium text-gray-500">Valor Glosa</th>
                    <th className="text-center py-2.5 px-3 text-xs font-medium text-gray-500">Status</th>
                    <th className="text-center py-2.5 px-3 text-xs font-medium text-gray-500">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredGuias.length === 0 ? (
                    <tr><td colSpan={9} className="text-center py-8 text-gray-500">Nenhuma guia encontrada</td></tr>
                  ) : (
                    filteredGuias.map((guia) => (
                      <tr key={guia.id} className="hover:bg-gray-50">
                        <td className="py-2.5 px-3 text-sm font-mono">{guia.numero_guia_prestador || '-'}</td>
                        <td className="py-2.5 px-3 text-sm">{guia.numero_guia_operadora || '-'}</td>
                        <td className="py-2.5 px-3 text-sm">{guia.senha || '-'}</td>
                        <td className="py-2.5 px-3 text-sm">{guia.numero_carteira || '-'}</td>
                        <td className="py-2.5 px-3 text-sm">
                          {guia.data_inicio_fat ? new Date(guia.data_inicio_fat).toLocaleDateString('pt-BR') : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-sm text-right font-medium">
                          R$ {(guia.valor_informado_guia || 0).toLocaleString('pt-BR')}
                        </td>
                        <td className="py-2.5 px-3 text-sm text-right">
                          <span className={guia.valor_glosa_guia > 0 ? 'text-red-600 font-medium' : ''}>
                            R$ {(guia.valor_glosa_guia || 0).toLocaleString('pt-BR')}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <StatusBadge status={guia.status_conciliacao || (guia.valor_glosa_guia > 0 ? 'com_glosa' : 'pendente')} />
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            onClick={() => handleViewGuia(guia)}
                            className="inline-flex items-center gap-1 px-2 py-1 bg-blue-50 text-blue-700 rounded hover:bg-blue-100 text-xs"
                            title="Visualizar detalhes"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Ver
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            
            {/* Rodapé com totais */}
            <div className="px-4 py-2.5 border-t bg-gray-50 flex justify-between">
              <span className="text-sm text-gray-600">
                {filteredGuias.length} guia(s) encontrada(s)
              </span>
              <div className="flex gap-4">
                <span className="text-sm">
                  Total Informado: <strong>R$ {filteredGuias.reduce((sum, g) => sum + (g.valor_informado_guia || 0), 0).toLocaleString('pt-BR')}</strong>
                </span>
                <span className="text-sm">
                  Total Glosa: <strong className="text-red-600">R$ {filteredGuias.reduce((sum, g) => sum + (g.valor_glosa_guia || 0), 0).toLocaleString('pt-BR')}</strong>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal de Detalhes da Guia */}
      <ModalDetalhesGuia 
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        guia={guiaSelecionada}
      />
    </div>
  )
}