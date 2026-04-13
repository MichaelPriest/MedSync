import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useTenant } from '../contexts/TenantContext'
import { notificacaoService, TIPOS_NOTIFICACAO, PRIORIDADES_NOTIFICACAO } from '../services/notificacaoService'
import { 
  Bell, Check, Trash2, AlertCircle, FileText, CheckCircle,
  Settings, ChevronRight, Filter, Search, X, RefreshCw,
  Eye, EyeOff, Calendar, Clock, Star, TrendingUp, DollarSign,
  Activity, Award, Target, Users, BarChart3, PieChart
} from 'lucide-react'

export default function Notificacoes() {
  const { profile } = useAuth()
  const { tenantAtual } = useTenant()
  const [notificacoes, setNotificacoes] = useState([])
  const [loading, setLoading] = useState(true)
  const [filtro, setFiltro] = useState('todas')
  const [tipoFiltro, setTipoFiltro] = useState('todos')
  const [prioridadeFiltro, setPrioridadeFiltro] = useState('todas')
  const [searchTerm, setSearchTerm] = useState('')
  const [stats, setStats] = useState({ total: 0, naoLidas: 0, semana: 0, mes: 0, porTipo: {} })
  const [showStats, setShowStats] = useState(false)

  useEffect(() => {
    if (profile?.id && tenantAtual?.id) {
      carregarNotificacoes()
      carregarEstatisticas()
    }
  }, [profile, tenantAtual])

  const carregarNotificacoes = async () => {
    setLoading(true)
    try {
      const filters = {}
      if (filtro === 'nao_lidas') filters.lida = false
      if (filtro === 'lidas') filters.lida = true
      if (tipoFiltro !== 'todos') filters.tipo = tipoFiltro
      if (prioridadeFiltro !== 'todas') filters.prioridade = prioridadeFiltro
      
      const data = await notificacaoService.getNotificacoes(
        profile.id,
        tenantAtual.id,
        100,
        0,
        filters
      )
      setNotificacoes(data)
    } catch (error) {
      console.error('Erro ao carregar notificações:', error)
    } finally {
      setLoading(false)
    }
  }

  const carregarEstatisticas = async () => {
    try {
      const estatisticas = await notificacaoService.getEstatisticas(profile.id, tenantAtual.id)
      setStats(estatisticas)
    } catch (error) {
      console.error('Erro ao carregar estatísticas:', error)
    }
  }

  const handleMarcarComoLida = async (id) => {
    await notificacaoService.marcarComoLida(id)
    carregarNotificacoes()
    carregarEstatisticas()
  }

  const handleMarcarTodasComoLidas = async () => {
    if (confirm('Marcar todas as notificações como lidas?')) {
      await notificacaoService.marcarTodasComoLidas(profile.id, tenantAtual.id)
      carregarNotificacoes()
      carregarEstatisticas()
    }
  }

  const handleMarcarPorTipo = async (tipo) => {
    if (confirm(`Marcar todas as notificações do tipo "${tipo}" como lidas?`)) {
      await notificacaoService.marcarPorTipoComoLidas(profile.id, tenantAtual.id, tipo)
      carregarNotificacoes()
      carregarEstatisticas()
    }
  }

  const handleDeletar = async (id) => {
    if (confirm('Excluir esta notificação?')) {
      await notificacaoService.deletarNotificacao(id)
      carregarNotificacoes()
      carregarEstatisticas()
    }
  }

  const handleDeletarAntigas = async () => {
    if (confirm('Excluir todas as notificações lidas com mais de 30 dias?')) {
      await notificacaoService.deletarNotificacoesAntigas(tenantAtual.id, 30)
      carregarNotificacoes()
      carregarEstatisticas()
    }
  }

  const getIconePorTipo = (tipo) => {
    switch(tipo) {
      case 'glosa': return <AlertCircle className="w-5 h-5 text-yellow-600" />
      case 'conciliacao': return <FileText className="w-5 h-5 text-blue-600" />
      case 'recurso': return <CheckCircle className="w-5 h-5 text-green-600" />
      case 'success': return <CheckCircle className="w-5 h-5 text-green-600" />
      case 'warning': return <AlertCircle className="w-5 h-5 text-yellow-600" />
      case 'error': return <AlertCircle className="w-5 h-5 text-red-600" />
      case 'info': return <Bell className="w-5 h-5 text-blue-600" />
      default: return <Settings className="w-5 h-5 text-purple-600" />
    }
  }

  const getCorPorPrioridade = (prioridade) => {
    switch(prioridade) {
      case 'urgente': return 'border-l-4 border-red-500'
      case 'alta': return 'border-l-4 border-orange-500'
      case 'normal': return 'border-l-4 border-blue-500'
      case 'baixa': return 'border-l-4 border-gray-400'
      default: return ''
    }
  }

  const notificacoesFiltradas = notificacoes.filter(n => {
    const matchSearch = searchTerm === '' || 
      n.titulo?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      n.mensagem?.toLowerCase().includes(searchTerm.toLowerCase())
    return matchSearch
  })

  const tipos = [
    { value: 'todos', label: 'Todos os tipos' },
    { value: 'conciliacao', label: 'Conciliação' },
    { value: 'glosa', label: 'Glosa' },
    { value: 'recurso', label: 'Recurso' },
    { value: 'success', label: 'Sucesso' },
    { value: 'warning', label: 'Aviso' },
    { value: 'error', label: 'Erro' },
    { value: 'info', label: 'Informação' }
  ]

  const prioridades = [
    { value: 'todas', label: 'Todas prioridades' },
    { value: 'urgente', label: 'Urgente' },
    { value: 'alta', label: 'Alta' },
    { value: 'normal', label: 'Normal' },
    { value: 'baixa', label: 'Baixa' }
  ]

  const naoLidas = notificacoes.filter(n => !n.lida).length

  return (
    <div className="p-6 lg:p-8 bg-gray-50 min-h-screen">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <h1 className="text-2xl lg:text-3xl font-bold text-gray-900 mb-2 flex items-center gap-2">
                <Bell className="w-7 h-7 text-blue-600" />
                Notificações
              </h1>
              <p className="text-gray-600">
                Gerencie todas as suas notificações do sistema
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setShowStats(!showStats)}
                className="px-3 py-2 border rounded-lg hover:bg-gray-50 text-sm flex items-center gap-2"
              >
                <BarChart3 className="w-4 h-4" />
                Estatísticas
              </button>
              <button
                onClick={carregarNotificacoes}
                className="p-2 border rounded-lg hover:bg-gray-50"
                title="Atualizar"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Cards de Estatísticas */}
        {showStats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-white rounded-lg p-4 border">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500">Total</p>
                  <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
                </div>
                <Bell className="w-8 h-8 text-blue-400" />
              </div>
            </div>
            <div className="bg-white rounded-lg p-4 border">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500">Não Lidas</p>
                  <p className="text-2xl font-bold text-blue-600">{stats.naoLidas}</p>
                </div>
                <EyeOff className="w-8 h-8 text-blue-400" />
              </div>
            </div>
            <div className="bg-white rounded-lg p-4 border">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500">Esta Semana</p>
                  <p className="text-2xl font-bold text-gray-900">{stats.semana}</p>
                </div>
                <Calendar className="w-8 h-8 text-green-400" />
              </div>
            </div>
            <div className="bg-white rounded-lg p-4 border">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500">Este Mês</p>
                  <p className="text-2xl font-bold text-gray-900">{stats.mes}</p>
                </div>
                <Clock className="w-8 h-8 text-purple-400" />
              </div>
            </div>
          </div>
        )}

        {/* Barra de Ações */}
        <div className="bg-white rounded-lg shadow p-4 mb-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Buscar notificações..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9 pr-3 py-2 border rounded-lg text-sm w-64"
                />
              </div>
              
              <select
                value={filtro}
                onChange={(e) => setFiltro(e.target.value)}
                className="px-3 py-2 border rounded-lg text-sm bg-white"
                onMouseEnter={carregarEstatisticas}
              >
                <option value="todas">Todas</option>
                <option value="nao_lidas">Não lidas ({naoLidas})</option>
                <option value="lidas">Lidas</option>
              </select>

              <select
                value={tipoFiltro}
                onChange={(e) => setTipoFiltro(e.target.value)}
                className="px-3 py-2 border rounded-lg text-sm bg-white"
              >
                {tipos.map(tipo => (
                  <option key={tipo.value} value={tipo.value}>{tipo.label}</option>
                ))}
              </select>

              <select
                value={prioridadeFiltro}
                onChange={(e) => setPrioridadeFiltro(e.target.value)}
                className="px-3 py-2 border rounded-lg text-sm bg-white"
              >
                {prioridades.map(pri => (
                  <option key={pri.value} value={pri.value}>{pri.label}</option>
                ))}
              </select>

              <button
                onClick={carregarNotificacoes}
                className="px-3 py-2 border rounded-lg hover:bg-gray-50 text-sm flex items-center gap-2"
              >
                <Filter className="w-4 h-4" />
                Aplicar
              </button>
            </div>

            <div className="flex items-center gap-3">
              {naoLidas > 0 && (
                <button
                  onClick={handleMarcarTodasComoLidas}
                  className="text-sm text-blue-600 hover:text-blue-700"
                >
                  Marcar todas como lidas
                </button>
              )}
              <button
                onClick={handleDeletarAntigas}
                className="text-sm text-red-600 hover:text-red-700"
              >
                Limpar antigas
              </button>
            </div>
          </div>
        </div>

        {/* Lista de Notificações */}
        <div className="bg-white rounded-lg shadow divide-y">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
          ) : notificacoesFiltradas.length === 0 ? (
            <div className="text-center py-12">
              <Bell className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">Nenhuma notificação encontrada</p>
              <p className="text-sm text-gray-400 mt-1">Tente ajustar os filtros ou buscar por outro termo</p>
            </div>
          ) : (
            notificacoesFiltradas.map((notif) => (
              <div
                key={notif.id}
                className={`p-4 hover:bg-gray-50 transition ${!notif.lida ? 'bg-blue-50/30' : ''} ${getCorPorPrioridade(notif.prioridade)}`}
              >
                <div className="flex items-start gap-4">
                  <div className={`p-2 rounded-lg ${
                    notif.tipo === 'glosa' ? 'bg-yellow-100' :
                    notif.tipo === 'conciliacao' ? 'bg-blue-100' :
                    notif.tipo === 'recurso' ? 'bg-green-100' :
                    notif.tipo === 'success' ? 'bg-green-100' :
                    notif.tipo === 'warning' ? 'bg-yellow-100' :
                    notif.tipo === 'error' ? 'bg-red-100' :
                    'bg-gray-100'
                  }`}>
                    {getIconePorTipo(notif.tipo)}
                  </div>

                  <div className="flex-1">
                    <div className="flex items-start justify-between flex-wrap gap-2">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-medium text-gray-900">{notif.titulo}</p>
                          {notif.prioridade && (
                            <span className={`text-xs px-2 py-0.5 rounded-full ${
                              notif.prioridade === 'urgente' ? 'bg-red-100 text-red-700' :
                              notif.prioridade === 'alta' ? 'bg-orange-100 text-orange-700' :
                              notif.prioridade === 'normal' ? 'bg-blue-100 text-blue-700' :
                              'bg-gray-100 text-gray-700'
                            }`}>
                              {notif.prioridade}
                            </span>
                          )}
                          {notif.tipo && (
                            <span className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full">
                              {tipos.find(t => t.value === notif.tipo)?.label || notif.tipo}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-600 mt-1">{notif.mensagem}</p>
                        <div className="flex items-center gap-3 mt-2">
                          <p className="text-xs text-gray-400">
                            {new Date(notif.data_criacao).toLocaleString('pt-BR')}
                          </p>
                          {notif.data_leitura && (
                            <p className="text-xs text-gray-400">
                              Lida em: {new Date(notif.data_leitura).toLocaleString('pt-BR')}
                            </p>
                          )}
                        </div>
                        {notif.link && (
                          <a
                            href={notif.link}
                            className="inline-flex items-center gap-1 mt-2 text-xs text-blue-600 hover:text-blue-700"
                          >
                            Ver detalhes <ChevronRight className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      
                      <div className="flex items-center gap-2">
                        {!notif.lida && (
                          <span className="w-2 h-2 bg-blue-600 rounded-full"></span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    {!notif.lida && (
                      <button
                        onClick={() => handleMarcarComoLida(notif.id)}
                        className="p-2 hover:bg-gray-200 rounded-lg text-gray-600 transition"
                        title="Marcar como lida"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => handleDeletar(notif.id)}
                      className="p-2 hover:bg-red-50 rounded-lg text-red-500 transition"
                      title="Excluir"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Botão para marcar por tipo (apenas admin) */}
                {profile?.role === 'admin_grupo' && notif.tipo && (
                  <div className="mt-2 pl-14">
                    <button
                      onClick={() => handleMarcarPorTipo(notif.tipo)}
                      className="text-xs text-gray-400 hover:text-blue-600"
                    >
                      Marcar todas do tipo "{tipos.find(t => t.value === notif.tipo)?.label || notif.tipo}" como lidas
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Footer com informações */}
        {notificacoes.length > 0 && (
          <div className="mt-4 text-center text-xs text-gray-400">
            Mostrando {notificacoesFiltradas.length} de {notificacoes.length} notificações
          </div>
        )}
      </div>
    </div>
  )
}