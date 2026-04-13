import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { 
  ArrowLeft, FileCode, Search, Eye, CheckCircle, AlertCircle, 
  Clock, DollarSign, Hash, Calendar, Building2, CreditCard,
  Filter, ChevronDown, Download, RefreshCw
} from 'lucide-react'

// =============================================
// COMPONENTE: StatusBadge
// =============================================
const StatusBadge = ({ status }) => {
  const styles = {
    pendente: 'bg-yellow-100 text-yellow-700',
    com_glosa: 'bg-red-100 text-red-700',
    conciliada: 'bg-green-100 text-green-700',
    em_analise: 'bg-blue-100 text-blue-700'
  }
  const labels = {
    pendente: 'Pendente',
    com_glosa: 'Com Glosa',
    conciliada: 'Conciliada',
    em_analise: 'Em Análise'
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
export default function GuiasConciliacao() {
  const { id } = useParams()
  const [loading, setLoading] = useState(true)
  const [conciliacao, setConciliacao] = useState(null)
  const [guias, setGuias] = useState([])
  const [filteredGuias, setFilteredGuias] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('todas')
  const [stats, setStats] = useState({ total: 0, comGlosa: 0, conciliadas: 0, pendentes: 0 })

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

      // Carregar guias
      const { data: guiasData } = await supabase
        .from('guias_tiss')
        .select('*')
        .eq('conciliacao_id', id)
        .order('created_at', { ascending: false })

      setGuias(guiasData || [])
      setFilteredGuias(guiasData || [])

      // Calcular estatísticas
      const total = guiasData?.length || 0
      const comGlosa = guiasData?.filter(g => g.valor_glosa_guia > 0).length || 0
      const conciliadas = guiasData?.filter(g => g.status_conciliacao === 'conciliada').length || 0
      const pendentes = guiasData?.filter(g => g.status_conciliacao === 'pendente').length || 0

      setStats({ total, comGlosa, conciliadas, pendentes })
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
        g.numero_carteira?.toLowerCase().includes(searchTerm.toLowerCase())
      )
    }

    if (statusFilter !== 'todas') {
      if (statusFilter === 'com_glosa') {
        filtered = filtered.filter(g => g.valor_glosa_guia > 0)
      } else {
        filtered = filtered.filter(g => g.status_conciliacao === statusFilter)
      }
    }

    setFilteredGuias(filtered)
  }

  const handleExport = () => {
    const headers = ['Guia Prestador', 'Guia Operadora', 'Senha', 'Carteira', 'Data Início', 'Valor Informado', 'Valor Glosa', 'Status']
    const rows = filteredGuias.map(g => [
      g.numero_guia_prestador || '',
      g.numero_guia_operadora || '',
      g.senha || '',
      g.numero_carteira || '',
      g.data_inicio_fat ? new Date(g.data_inicio_fat).toLocaleDateString('pt-BR') : '',
      g.valor_informado_guia?.toFixed(2) || '0.00',
      g.valor_glosa_guia?.toFixed(2) || '0.00',
      g.status_conciliacao || 'pendente'
    ])
    const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `guias_${conciliacao?.numero_lote}_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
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
      <div className="bg-white border-b px-4 py-3">
        <div className="flex items-center gap-3 mb-2">
          <Link to={`/conciliacao/glosas/${id}`} className="p-1.5 hover:bg-gray-100 rounded-lg">
            <ArrowLeft className="w-5 h-5 text-gray-600" />
          </Link>
          <div>
            <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <FileCode className="w-5 h-5 text-blue-600" />
              Guias da Conciliação
            </h1>
            <p className="text-sm text-gray-600">
              {conciliacao?.numero_lote} • {conciliacao?.unidades?.nome} • {conciliacao?.convenios?.nome}
            </p>
          </div>
        </div>
      </div>

      <div className="p-4">
        {/* Stats Cards */}
        <div className="grid grid-cols-4 gap-3 mb-4">
          <div className="bg-white rounded-lg shadow-sm p-3 border-l-4 border-l-blue-500">
            <p className="text-xs text-gray-500">Total de Guias</p>
            <p className="text-xl font-bold">{stats.total}</p>
          </div>
          <div className="bg-white rounded-lg shadow-sm p-3 border-l-4 border-l-red-500">
            <p className="text-xs text-gray-500">Com Glosa</p>
            <p className="text-xl font-bold text-red-600">{stats.comGlosa}</p>
          </div>
          <div className="bg-white rounded-lg shadow-sm p-3 border-l-4 border-l-green-500">
            <p className="text-xs text-gray-500">Conciliadas</p>
            <p className="text-xl font-bold text-green-600">{stats.conciliadas}</p>
          </div>
          <div className="bg-white rounded-lg shadow-sm p-3 border-l-4 border-l-yellow-500">
            <p className="text-xs text-gray-500">Pendentes</p>
            <p className="text-xl font-bold text-yellow-600">{stats.pendentes}</p>
          </div>
        </div>

        {/* Filtros */}
        <div className="bg-white rounded-lg shadow-sm p-3 mb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[250px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Buscar por guia, senha ou carteira..."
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
              <option value="pendente">Pendentes</option>
              <option value="com_glosa">Com Glosa</option>
              <option value="conciliada">Conciliadas</option>
            </select>

            <button onClick={carregarDados} className="p-2 border rounded-lg hover:bg-gray-50">
              <RefreshCw className="w-4 h-4" />
            </button>

            <button onClick={handleExport} className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm flex items-center gap-1.5">
              <Download className="w-4 h-4" /> Exportar
            </button>
          </div>
        </div>

        {/* Tabela de Guias */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="text-left py-3 px-3 text-xs font-medium text-gray-500">Guia Prestador</th>
                  <th className="text-left py-3 px-3 text-xs font-medium text-gray-500">Guia Operadora</th>
                  <th className="text-left py-3 px-3 text-xs font-medium text-gray-500">Senha</th>
                  <th className="text-left py-3 px-3 text-xs font-medium text-gray-500">Carteira</th>
                  <th className="text-left py-3 px-3 text-xs font-medium text-gray-500">Data Início</th>
                  <th className="text-right py-3 px-3 text-xs font-medium text-gray-500">Valor Informado</th>
                  <th className="text-right py-3 px-3 text-xs font-medium text-gray-500">Valor Glosa</th>
                  <th className="text-center py-3 px-3 text-xs font-medium text-gray-500">Status</th>
                  <th className="text-center py-3 px-3 text-xs font-medium text-gray-500">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredGuias.length === 0 ? (
                  <tr><td colSpan={9} className="text-center py-8 text-gray-500">Nenhuma guia encontrada</td></tr>
                ) : (
                  filteredGuias.map((guia) => (
                    <tr key={guia.id} className="hover:bg-gray-50">
                      <td className="py-3 px-3 text-sm font-mono">{guia.numero_guia_prestador || '-'}</td>
                      <td className="py-3 px-3 text-sm">{guia.numero_guia_operadora || '-'}</td>
                      <td className="py-3 px-3 text-sm">{guia.senha || '-'}</td>
                      <td className="py-3 px-3 text-sm">{guia.numero_carteira || '-'}</td>
                      <td className="py-3 px-3 text-sm">
                        {guia.data_inicio_fat ? new Date(guia.data_inicio_fat).toLocaleDateString('pt-BR') : '-'}
                      </td>
                      <td className="py-3 px-3 text-sm text-right">
                        R$ {guia.valor_informado_guia?.toLocaleString('pt-BR') || '0,00'}
                      </td>
                      <td className="py-3 px-3 text-sm text-right">
                        <span className={guia.valor_glosa_guia > 0 ? 'text-red-600 font-medium' : ''}>
                          R$ {guia.valor_glosa_guia?.toLocaleString('pt-BR') || '0,00'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <StatusBadge status={guia.status_conciliacao || (guia.valor_glosa_guia > 0 ? 'com_glosa' : 'pendente')} />
                      </td>
                      <td className="py-3 px-3 text-center">
                        <Link
                          to={`/conciliacao/guia/${guia.id}`}
                          className="inline-flex items-center gap-1 px-2 py-1 bg-blue-600 text-white rounded text-xs hover:bg-blue-700"
                        >
                          <Eye className="w-3 h-3" /> Detalhes
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}