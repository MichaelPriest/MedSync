import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase/client'
import { notificacaoService } from '../services/notificacaoService'
import { useAuth } from './AuthContext'
import { useTenant } from './TenantContext'
import { showBrowserNotification } from '../services/browserNotificationService'

const NotificationContext = createContext(null)

export function NotificationProvider({ children }) {
  const { profile } = useAuth()
  const { tenantAtual } = useTenant()
  const [naoLidas, setNaoLidas] = useState(0)
  const [notificacoesVersion, setNotificacoesVersion] = useState(0)
  const [novaNotificacao, setNovaNotificacao] = useState(false)
  const novaNotificacaoTimerRef = useRef(null)

  const userId = profile?.id || null
  const tenantId = tenantAtual?.id || null

  const refreshNotificacoes = useCallback(async () => {
    if (!userId || !tenantId) {
      setNaoLidas(0)
      return 0
    }

    const count = await notificacaoService.getNotificacoesNaoLidas(userId, tenantId)
    const total = Number(count) || 0
    setNaoLidas(total)
    return total
  }, [userId, tenantId])

  const sinalizarAlteracao = useCallback((eventType) => {
    setNotificacoesVersion((version) => version + 1)

    if (eventType === 'INSERT') {
      setNovaNotificacao(true)
      if (novaNotificacaoTimerRef.current) clearTimeout(novaNotificacaoTimerRef.current)
      novaNotificacaoTimerRef.current = setTimeout(() => {
        setNovaNotificacao(false)
        novaNotificacaoTimerRef.current = null
      }, 5000)
    }
  }, [])

  useEffect(() => {
    if (!userId || !tenantId) {
      setNaoLidas(0)
      return undefined
    }

    refreshNotificacoes()

    const subscription = supabase
      .channel(`notificacoes_contagem_${tenantId}_${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notificacoes',
          filter: `user_id=eq.${userId}`
        },
        (payload) => {
          const registro = payload.new || payload.old || {}
          if (registro.tenant_id && registro.tenant_id !== tenantId) return

          sinalizarAlteracao(payload.eventType)
          if (payload.eventType === 'INSERT' && document.visibilityState !== 'visible') {
            showBrowserNotification({
              title: registro.titulo || 'MedSync',
              body: registro.mensagem || '',
              link: registro.link || null,
              tag: registro.id || null,
            })
          }
          refreshNotificacoes()
        }
      )
      .subscribe()

    const handleFocus = () => refreshNotificacoes()
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') refreshNotificacoes()
    }

    window.addEventListener('focus', handleFocus)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    // Fallback para ambientes onde Realtime não esteja habilitado para a tabela.
    const interval = window.setInterval(refreshNotificacoes, 30000)

    return () => {
      supabase.removeChannel(subscription)
      window.removeEventListener('focus', handleFocus)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.clearInterval(interval)
    }
  }, [userId, tenantId, refreshNotificacoes, sinalizarAlteracao])

  useEffect(() => () => {
    if (novaNotificacaoTimerRef.current) clearTimeout(novaNotificacaoTimerRef.current)
  }, [])

  const value = useMemo(() => ({
    naoLidas,
    novaNotificacao,
    notificacoesVersion,
    refreshNotificacoes
  }), [naoLidas, novaNotificacao, notificacoesVersion, refreshNotificacoes])

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  )
}

export function useNotifications() {
  const context = useContext(NotificationContext)
  if (!context) {
    throw new Error('useNotifications deve ser usado dentro de NotificationProvider')
  }
  return context
}
