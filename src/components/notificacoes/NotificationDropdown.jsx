import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { 
  Bell, 
  Check, 
  Trash2, 
  AlertCircle, 
  FileText, 
  CheckCircle,
  Settings,
  X,
  Clock,
  ChevronRight,
  Loader
} from 'lucide-react'
import { notificacaoService } from '../../services/notificacaoService'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'

const NotificationDropdown = () => {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { tenantAtual } = useTenant()
  const [isOpen, setIsOpen] = useState(false)
  const [notificacoes, setNotificacoes] = useState([])
  const [loading, setLoading] = useState(false)
  const [naoLidas, setNaoLidas] = useState(0)
  const [novaNotificacao, setNovaNotificacao] = useState(false)
  const dropdownRef = useRef(null)

  useEffect(() => {
    if (profile?.id && tenantAtual?.id) {
      carregarNotificacoes()
      carregarContagem()
      
      // Configurar subscription em tempo real
      const subscription = supabase
        .channel('notificacoes_realtime')
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'notificacoes',
            filter: `user_id=eq.${profile.id}`
          },
          (payload) => {
            console.log('Nova notificação recebida:', payload)
            // Adicionar nova notificação ao topo da lista
            setNotificacoes(prev => [payload.new, ...prev])
            setNaoLidas(prev => prev + 1)
            setNovaNotificacao(true)
            
            // Remover o indicador após 5 segundos
            setTimeout(() => setNovaNotificacao(false), 5000)
            
            // Tocar som se disponível (opcional)
            // const audio = new Audio('/notification.mp3')
            // audio.play()
          }
        )
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'notificacoes',
            filter: `user_id=eq.${profile.id}`
          },
          (payload) => {
            console.log('Notificação atualizada:', payload)
            // Atualizar notificação na lista
            setNotificacoes(prev => 
              prev.map(n => n.id === payload.new.id ? payload.new : n)
            )
            carregarContagem()
          }
        )
        .on(
          'postgres_changes',
          {
            event: 'DELETE',
            schema: 'public',
            table: 'notificacoes',
            filter: `user_id=eq.${profile.id}`
          },
          (payload) => {
            console.log('Notificação removida:', payload)
            // Remover notificação da lista
            setNotificacoes(prev => prev.filter(n => n.id !== payload.old.id))
            carregarContagem()
          }
        )
        .subscribe()
      
      // Atualizar a cada 30 segundos como fallback
      const interval = setInterval(() => {
        carregarContagem()
      }, 30000)
      
      return () => {
        subscription.unsubscribe()
        clearInterval(interval)
      }
    }
  }, [profile, tenantAtual])

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false)
      }
    }
    
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const carregarNotificacoes = async () => {
    setLoading(true)
    try {
      const data = await notificacaoService.getNotificacoes(
        profile.id,
        tenantAtual.id,
        20
      )
      setNotificacoes(data)
    } catch (error) {
      console.error('Erro ao carregar notificações:', error)
    } finally {
      setLoading(false)
    }
  }

  const carregarContagem = async () => {
    try {
      const count = await notificacaoService.getNotificacoesNaoLidas(
        profile.id,
        tenantAtual.id
      )
      setNaoLidas(count)
    } catch (error) {
      console.error('Erro ao carregar contagem:', error)
    }
  }

  const handleMarcarComoLida = async (id) => {
    try {
      await notificacaoService.marcarComoLida(id)
      setNotificacoes(prev => 
        prev.map(n => n.id === id ? { ...n, lida: true, data_leitura: new Date().toISOString() } : n)
      )
      carregarContagem()
    } catch (error) {
      console.error('Erro ao marcar como lida:', error)
    }
  }

  const handleMarcarTodasComoLidas = async () => {
    try {
      await notificacaoService.marcarTodasComoLidas(profile.id, tenantAtual.id)
      setNotificacoes(prev => prev.map(n => ({ ...n, lida: true, data_leitura: new Date().toISOString() })))
      setNaoLidas(0)
    } catch (error) {
      console.error('Erro ao marcar todas como lidas:', error)
    }
  }

  const handleDeletar = async (id) => {
    try {
      await notificacaoService.deletarNotificacao(id)
      setNotificacoes(prev => prev.filter(n => n.id !== id))
      carregarContagem()
    } catch (error) {
      console.error('Erro ao deletar notificação:', error)
    }
  }

  const handleClickNotificacao = async (notificacao) => {
    if (!notificacao.lida) {
      await handleMarcarComoLida(notificacao.id)
    }
    
    if (notificacao.link) {
      navigate(notificacao.link)
    }
    
    setIsOpen(false)
  }

  const getIcone = (tipo) => {
    const icons = {
      glosa: <AlertCircle className="w-4 h-4 text-yellow-600" />,
      conciliacao: <FileText className="w-4 h-4 text-blue-600" />,
      recurso: <CheckCircle className="w-4 h-4 text-green-600" />,
      pagamento: <CheckCircle className="w-4 h-4 text-green-600" />,
      sistema: <Settings className="w-4 h-4 text-purple-600" />,
      alerta: <AlertCircle className="w-4 h-4 text-red-600" />,
      success: <CheckCircle className="w-4 h-4 text-green-600" />,
      warning: <AlertCircle className="w-4 h-4 text-yellow-600" />,
      error: <AlertCircle className="w-4 h-4 text-red-600" />,
      info: <Bell className="w-4 h-4 text-blue-600" />
    }
    return icons[tipo] || <Bell className="w-4 h-4 text-gray-600" />
  }

  const getTempoRelativo = (data) => {
    const agora = new Date()
    const notificacaoData = new Date(data)
    const diff = agora - notificacaoData
    const minutos = Math.floor(diff / 60000)
    const horas = Math.floor(diff / 3600000)
    const dias = Math.floor(diff / 86400000)
    
    if (minutos < 1) return 'Agora'
    if (minutos < 60) return `${minutos} min`
    if (horas < 24) return `${horas} h`
    if (dias < 7) return `${dias} d`
    return notificacaoData.toLocaleDateString('pt-BR')
  }

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => {
          setIsOpen(!isOpen)
          if (!isOpen) carregarNotificacoes()
        }}
        className="relative p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition"
      >
        <Bell className="w-5 h-5" />
        {naoLidas > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center animate-pulse">
            {naoLidas > 9 ? '9+' : naoLidas}
          </span>
        )}
        {novaNotificacao && (
          <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-green-500 rounded-full animate-ping"></span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-96 bg-white rounded-lg shadow-xl border z-50">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b bg-gradient-to-r from-blue-50 to-indigo-50 rounded-t-lg">
            <div className="flex items-center gap-2">
              <Bell className="w-5 h-5 text-blue-600" />
              <h3 className="font-semibold text-gray-900">Notificações</h3>
              {naoLidas > 0 && (
                <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs rounded-full">
                  {naoLidas} novas
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {naoLidas > 0 && (
                <button
                  onClick={handleMarcarTodasComoLidas}
                  className="text-xs text-blue-600 hover:text-blue-700"
                >
                  Marcar todas
                </button>
              )}
              <button
                onClick={() => setIsOpen(false)}
                className="p-1 hover:bg-gray-200 rounded transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Lista de Notificações */}
          <div className="max-h-96 overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader className="w-6 h-6 text-blue-600 animate-spin" />
              </div>
            ) : notificacoes.length === 0 ? (
              <div className="text-center py-8">
                <Bell className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                <p className="text-gray-500 text-sm">Nenhuma notificação</p>
                <p className="text-xs text-gray-400 mt-1">As notificações aparecerão aqui</p>
              </div>
            ) : (
              <div className="divide-y">
                {notificacoes.map((notif) => (
                  <div
                    key={notif.id}
                    className={`relative p-4 hover:bg-gray-50 cursor-pointer transition group ${
                      !notif.lida ? 'bg-blue-50/30 border-l-4 border-l-blue-500' : ''
                    }`}
                    onClick={() => handleClickNotificacao(notif)}
                  >
                    <div className="flex items-start gap-3">
                      <div className="p-2 bg-gray-100 rounded-lg flex-shrink-0">
                        {getIcone(notif.tipo)}
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-medium text-sm text-gray-900 truncate">
                            {notif.titulo}
                          </p>
                          <span className="text-xs text-gray-400 flex-shrink-0">
                            {getTempoRelativo(notif.data_criacao)}
                          </span>
                        </div>
                        
                        <p className="text-xs text-gray-600 mt-0.5 line-clamp-2">
                          {notif.mensagem}
                        </p>
                        
                        {!notif.lida && (
                          <span className="inline-block w-2 h-2 bg-blue-600 rounded-full mt-1 animate-pulse"></span>
                        )}
                      </div>
                    </div>

                    {/* Ações ao passar o mouse */}
                    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition flex gap-1">
                      {!notif.lida && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleMarcarComoLida(notif.id)
                          }}
                          className="p-1.5 hover:bg-gray-200 rounded text-gray-600 transition"
                          title="Marcar como lida"
                        >
                          <Check className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDeletar(notif.id)
                        }}
                        className="p-1.5 hover:bg-red-100 rounded text-red-500 transition"
                        title="Excluir"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="border-t p-2 bg-gray-50 rounded-b-lg">
            <button
              onClick={() => {
                navigate('/notificacoes')
                setIsOpen(false)
              }}
              className="w-full px-3 py-2 text-sm text-blue-600 hover:bg-blue-50 rounded-lg flex items-center justify-center gap-1 transition"
            >
              Ver todas as notificações
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default NotificationDropdown