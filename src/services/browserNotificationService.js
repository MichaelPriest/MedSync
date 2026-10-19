const STORAGE_KEY = 'medsync_browser_notifications'

export function browserNotificationsSupported() {
  return typeof window !== 'undefined' && 'Notification' in window
}

export function getBrowserNotificationState() {
  const supported = browserNotificationsSupported()
  const permission = supported ? Notification.permission : 'unsupported'
  const enabled = supported && localStorage.getItem(STORAGE_KEY) === 'true' && permission === 'granted'
  return { supported, permission, enabled }
}

export function disableBrowserNotifications() {
  if (typeof window !== 'undefined') localStorage.setItem(STORAGE_KEY, 'false')
  return getBrowserNotificationState()
}

export async function enableBrowserNotifications() {
  if (!browserNotificationsSupported()) return getBrowserNotificationState()
  const permission = Notification.permission === 'granted'
    ? 'granted'
    : await Notification.requestPermission()
  localStorage.setItem(STORAGE_KEY, permission === 'granted' ? 'true' : 'false')
  return getBrowserNotificationState()
}

export function showBrowserNotification({ title, body, link = null, tag = null }) {
  const state = getBrowserNotificationState()
  if (!state.enabled) return false

  const notification = new Notification(title || 'MedSync', {
    body: body || '',
    tag: tag || undefined,
    renotify: Boolean(tag),
  })

  notification.onclick = () => {
    window.focus()
    if (link) window.location.assign(link)
    notification.close()
  }

  return true
}
