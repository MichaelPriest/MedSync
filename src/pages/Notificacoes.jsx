import { swalConfirmText } from '../lib/swal'
import { useState, useEffect, useCallback as _useCallback } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useTenant } from '../contexts/TenantContext'
import { notificacaoService, TIPOS_NOTIFICACAO, PRIORIDADES_NOTIFICACAO } from '../services/notificacaoService'
import { Check, Trash2, AlertCircle, CheckCircle, Settings, ChevronRight, Filter, Search, X, RefreshCw, Eye, EyeOff, Clock, Star, TrendingUp, Activity, Award, Target, Users, PieChart, Mail, MailOpen, Inbox, Zap, Shield, Sparkles, Menu, Stethoscope } from 'lucide-react'
import { NotificacaoIcon as Bell, DocumentoClinicoIcon as FileText, AgendaClinicaIcon as Calendar, FinanceiroClinicoIcon as DollarSign, RelatorioClinicoIcon as BarChart3, NotificacaoIcon } from '../components/layout/MedSyncCoreIcons'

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
  const [_selectedNotif, _setSelectedNotif] = useState(null)
  const [_sidebarOpen, _setSidebarOpen] = useState(false)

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
    if (await swalConfirmText('Marcar todas as notificações como lidas?')) {
      await notificacaoService.marcarTodasComoLidas(profile.id, tenantAtual.id)
      carregarNotificacoes()
      carregarEstatisticas()
    }
  }

  const handleMarcarPorTipo = async (tipo) => {
    if (await swalConfirmText(`Marcar todas as notificações do tipo "${tipo}" como lidas?`)) {
      await notificacaoService.marcarPorTipoComoLidas(profile.id, tenantAtual.id, tipo)
      carregarNotificacoes()
      carregarEstatisticas()
    }
  }

  const handleDeletar = async (id) => {
    if (await swalConfirmText('Excluir esta notificação?')) {
      await notificacaoService.deletarNotificacao(id)
      carregarNotificacoes()
      carregarEstatisticas()
    }
  }

  const handleDeletarAntigas = async () => {
    if (await swalConfirmText('Excluir todas as notificações lidas com mais de 30 dias?')) {
      await notificacaoService.deletarNotificacoesAntigas(tenantAtual.id, 30)
      carregarNotificacoes()
      carregarEstatisticas()
    }
  }

  const getIconePorTipo = (tipo) => {
    switch(tipo) {
      case 'glosa': return <AlertCircle className="w-5 h-5 text-amber-600" />
      case 'conciliacao': return <FileText className="w-5 h-5 text-sky-600" />
      case 'recurso': return <CheckCircle className="w-5 h-5 text-emerald-600" />
      case 'success': return <CheckCircle className="w-5 h-5 text-emerald-600" />
      case 'warning': return <AlertCircle className="w-5 h-5 text-amber-600" />
      case 'error': return <AlertCircle className="w-5 h-5 text-rose-600" />
      case 'info': return <Bell className="w-5 h-5 text-sky-600" />
      case 'clinica': return <Stethoscope className="w-5 h-5 text-cyan-600" />
      default: return <Settings className="w-5 h-5 text-purple-600" />
    }
  }

  const getBgPorTipo = (tipo) => {
    switch(tipo) {
      case 'glosa': return 'bg-amber-50'
      case 'conciliacao': return 'bg-sky-50'
      case 'recurso': return 'bg-emerald-50'
      case 'success': return 'bg-emerald-50'
      case 'warning': return 'bg-amber-50'
      case 'error': return 'bg-rose-50'
      default: return 'bg-gray-50'
    }
  }

  const getCorPorPrioridade = (prioridade) => {
    switch(prioridade) {
      case 'urgente': return 'border-l-4 border-rose-500 bg-rose-50/30'
      case 'alta': return 'border-l-4 border-orange-500 bg-orange-50/30'
      case 'normal': return 'border-l-4 border-sky-500 bg-sky-50/30'
      case 'baixa': return 'border-l-4 border-gray-400 bg-gray-50/30'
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
    { value: 'todos', label: 'Todos os tipos', icon: Bell },
    { value: 'conciliacao', label: 'Conciliação', icon: FileText },
    { value: 'glosa', label: 'Glosa', icon: AlertCircle },
    { value: 'recurso', label: 'Recurso', icon: CheckCircle },
    { value: 'success', label: 'Sucesso', icon: CheckCircle },
    { value: 'warning', label: 'Aviso', icon: AlertCircle },
    { value: 'error', label: 'Erro', icon: AlertCircle },
    { value: 'info', label: 'Informação', icon: Bell },
    { value: 'clinica', label: 'Clínica', icon: Stethoscope }
  ]

  const prioridades = [
    { value: 'todas', label: 'Todas prioridades', color: 'gray' },
    { value: 'urgente', label: 'Urgente', color: 'rose' },
    { value: 'alta', label: 'Alta', color: 'orange' },
    { value: 'normal', label: 'Normal', color: 'sky' },
    { value: 'baixa', label: 'Baixa', color: 'gray' }
  ]

  const naoLidas = notificacoes.filter(n => !n.lida).length

  const StatCard = ({ title, value, icon: Icon, color, trend }) => (
    <div className="group rounded-2xl border border-gray-100 bg-white p-4 shadow-sm transition-all duration-300 hover:shadow-md sm:p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500 mb-1">{title}</p>
          <p className="text-2xl font-bold text-gray-900 sm:text-3xl">{value}</p>
          {trend && (
            <p className="text-xs text-green-600 mt-2 flex items-center gap-1">
              <TrendingUp className="w-3 h-3" />
              {trend}
            </p>
          )}
        </div>
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl bg-${color}-100 transition-transform group-hover:scale-110 sm:h-12 sm:w-12`}>
          <Icon className={`w-6 h-6 text-${color}-600`} />
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="px-3 py-4 sm:p-6 lg:p-10">
        <div className="mx-auto max-w-7xl">
          {/* Header Aprimorado */}
          <div className="mb-6 sm:mb-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 shadow-lg sm:h-12 sm:w-12 sm:rounded-2xl">
                    <Bell className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h1 className="bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-2xl font-bold text-transparent sm:text-3xl lg:text-4xl flex items-center gap-2"><NotificacaoIcon className="h-7 w-7 shrink-0 text-blue-700"/>
                      Central de Notificações
                    </h1>
                    <p className="text-gray-500 mt-1">
                      Acompanhe todas as atividades e alertas do sistema
                    </p>
                  </div>
                </div>
              </div>
              
              <div className="flex w-full gap-2 sm:w-auto sm:gap-3">
                <button
                  onClick={() => setShowStats(!showStats)}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm font-medium text-gray-700 shadow-sm transition-all duration-200 hover:bg-gray-50 sm:flex-none sm:px-4"
                >
                  <BarChart3 className="w-4 h-4" />
                  {showStats ? 'Ocultar Estatísticas' : 'Ver Estatísticas'}
                </button>
                <button
                  onClick={carregarNotificacoes}
                  className="p-2.5 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-all duration-200 shadow-sm"
                  title="Atualizar"
                >
                  <RefreshCw className="w-4 h-4 text-gray-600" />
                </button>
              </div>
            </div>
          </div>

          {/* Stats Cards Aprimorados */}
          {showStats && (
            <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-5 lg:mb-8 lg:grid-cols-4">
              <StatCard title="Total de Notificações" value={stats.total} icon={Inbox} color="blue" trend="Últimos 30 dias" />
              <StatCard title="Não Lidas" value={stats.naoLidas} icon={Mail} color="purple" />
              <StatCard title="Esta Semana" value={stats.semana} icon={Calendar} color="emerald" />
              <StatCard title="Este Mês" value={stats.mes} icon={Clock} color="amber" />
            </div>
          )}

          {/* Filtros Aprimorados */}
          <div className="mb-6 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
                {/* Search */}
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    data-manual-id="notificacoes-busca"
                    type="text"
                    placeholder="Buscar por título ou mensagem..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>
                
                {/* Filtro Status */}
                <div className="grid w-full grid-cols-3 gap-1 rounded-xl bg-gray-100 p-1 sm:flex sm:w-auto sm:gap-2">
                  {['todas', 'nao_lidas', 'lidas'].map((opcao) => (
                    <button
                      key={opcao}
                      onClick={() => setFiltro(opcao)}
                      className={`whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-medium transition-all sm:px-4 sm:text-sm ${
                        filtro === opcao
                          ? 'bg-white text-blue-600 shadow-sm'
                          : 'text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      {opcao === 'todas' && 'Todas'}
                      {opcao === 'nao_lidas' && `Não Lidas (${naoLidas})`}
                      {opcao === 'lidas' && 'Lidas'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:w-auto sm:items-center sm:gap-3">
                {/* Tipo Filter */}
                <select
                  data-manual-id="notificacoes-tipo"
                  value={tipoFiltro}
                  onChange={(e) => setTipoFiltro(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 sm:w-auto"
                >
                  {tipos.map(tipo => (
                    <option key={tipo.value} value={tipo.value}>{tipo.label}</option>
                  ))}
                </select>

                {/* Prioridade Filter */}
                <select
                  data-manual-id="notificacoes-prioridade"
                  value={prioridadeFiltro}
                  onChange={(e) => setPrioridadeFiltro(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 sm:w-auto"
                >
                  {prioridades.map(pri => (
                    <option key={pri.value} value={pri.value}>{pri.label}</option>
                  ))}
                </select>

                <button
                  data-manual-id="notificacoes-aplicar"
                  onClick={carregarNotificacoes}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-all duration-200 hover:bg-blue-700 sm:w-auto"
                >
                  <Filter className="w-4 h-4" />
                  Aplicar
                </button>
              </div>
            </div>

            {/* Ações Rápidas */}
            <div className="mt-4 flex flex-col gap-2 border-t border-gray-100 pt-4 sm:flex-row sm:items-center sm:gap-3">
              {naoLidas > 0 && (
                <button
                  data-manual-id="notificacoes-marcar-todas"
                  onClick={handleMarcarTodasComoLidas}
                  className="flex w-full items-center gap-1 text-sm text-blue-600 hover:text-blue-700 sm:w-auto"
                >
                  <MailOpen className="w-4 h-4" />
                  Marcar todas como lidas
                </button>
              )}
              <button
                onClick={handleDeletarAntigas}
                className="flex w-full items-center gap-1 text-sm text-rose-600 hover:text-rose-700 sm:w-auto"
              >
                <Trash2 className="w-4 h-4" />
                Limpar notificações antigas
              </button>
            </div>
          </div>

          {/* Lista de Notificações Aprimorada */}
          <div data-manual-id="notificacoes-lista" className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-14 sm:py-20">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4"></div>
                <p className="text-gray-500">Carregando notificações...</p>
              </div>
            ) : notificacoesFiltradas.length === 0 ? (
              <div className="px-4 py-14 text-center sm:py-20">
                <div className="w-20 h-20 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <Bell className="w-10 h-10 text-gray-300" />
                </div>
                <p className="text-gray-500 font-medium">Nenhuma notificação encontrada</p>
                <p className="text-sm text-gray-400 mt-1">Tente ajustar os filtros ou buscar por outro termo</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {notificacoesFiltradas.map((notif, _index) => (
                  <div
                    key={notif.id}
                    className={`group relative transition-all duration-200 hover:bg-gray-50 ${
                      !notif.lida ? 'bg-blue-50/20' : ''
                    } ${getCorPorPrioridade(notif.prioridade)}`}
                  >
                    <div className="p-4 sm:p-6">
                      <div className="flex items-start gap-3 sm:gap-4">
                        {/* Ícone com animação */}
                        <div className={`shrink-0 rounded-xl p-2.5 ${getBgPorTipo(notif.tipo)} transition-transform group-hover:scale-105 sm:p-3`}>
                          {getIconePorTipo(notif.tipo)}
                        </div>

                        <div className="flex-1 min-w-0">
                          {/* Header da notificação */}
                          <div className="flex items-start justify-between flex-wrap gap-2 mb-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-semibold text-gray-900">
                                {notif.titulo}
                              </h3>
                              {notif.prioridade && notif.prioridade !== 'normal' && (
                                <span className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full font-medium ${
                                  notif.prioridade === 'urgente' ? 'bg-rose-100 text-rose-700' :
                                  notif.prioridade === 'alta' ? 'bg-orange-100 text-orange-700' :
                                  'bg-gray-100 text-gray-700'
                                }`}>
                                  <Zap className="w-3 h-3" />
                                  {notif.prioridade}
                                </span>
                              )}
                              {notif.tipo && (
                                <span className="text-xs px-2 py-1 bg-gray-100 text-gray-600 rounded-full">
                                  {tipos.find(t => t.value === notif.tipo)?.label || notif.tipo}
                                </span>
                              )}
                            </div>
                            
                            {/* Indicador de não lida */}
                            {!notif.lida && (
                              <div className="flex items-center gap-2">
                                <span className="relative flex h-2 w-2">
                                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                                  <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
                                </span>
                                <span className="text-xs text-blue-600 font-medium">Nova</span>
                              </div>
                            )}
                          </div>

                          {/* Mensagem */}
                          <p className="text-gray-600 text-sm mb-3 leading-relaxed">
                            {notif.mensagem}
                          </p>

                          {/* Metadados */}
                          <div className="flex flex-wrap items-center gap-4 text-xs text-gray-400">
                            <div className="flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {new Date(notif.data_criacao).toLocaleString('pt-BR')}
                            </div>
                            {notif.data_leitura && (
                              <div className="flex items-center gap-1">
                                <Eye className="w-3 h-3" />
                                Lida em: {new Date(notif.data_leitura).toLocaleString('pt-BR')}
                              </div>
                            )}
                          </div>

                          {/* Link de ação */}
                          {notif.link && (
                            <a
                              href={notif.link}
                              className="inline-flex items-center gap-1 mt-3 text-sm text-blue-600 hover:text-blue-700 font-medium transition-colors"
                            >
                              Ver detalhes
                              <ChevronRight className="w-4 h-4" />
                            </a>
                          )}
                        </div>

                        {/* Botões de ação */}
                        <div className="flex shrink-0 items-center gap-1 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100">
                          {!notif.lida && (
                            <button
                              onClick={() => handleMarcarComoLida(notif.id)}
                              className="p-2 hover:bg-gray-200 rounded-xl text-gray-600 transition-all"
                              title="Marcar como lida"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => handleDeletar(notif.id)}
                            className="p-2 hover:bg-rose-50 rounded-xl text-rose-500 transition-all"
                            title="Excluir"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Marcar por tipo (admin) */}
                      {profile?.role === 'admin_grupo' && notif.tipo && (
                        <div className="mt-3 sm:ml-16">
                          <button
                            onClick={() => handleMarcarPorTipo(notif.tipo)}
                            className="text-xs text-gray-400 hover:text-blue-600 transition-colors flex items-center gap-1"
                          >
                            <MailOpen className="w-3 h-3" />
                            Marcar todas do tipo "{tipos.find(t => t.value === notif.tipo)?.label || notif.tipo}" como lidas
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          {notificacoes.length > 0 && (
            <div className="mt-6 flex flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between">
              <p className="text-gray-400">
                Mostrando {notificacoesFiltradas.length} de {notificacoes.length} notificações
              </p>
              <div className="flex items-start gap-2 sm:items-center">
                <Sparkles className="w-4 h-4 text-gray-400" />
                <p className="text-gray-400">
                  Notificações são mantidas por 30 dias
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
