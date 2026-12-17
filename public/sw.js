// Service Worker de Áncora — maneja notificaciones push y su click.
// iOS exige que CADA push muestre una notificación (si no, retira la suscripción), así que aquí siempre se muestra una, aunque el mensaje llegue vacío o dañado.

self.addEventListener('install', (event) => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('push', (event) => {
  let data = {}
  try { data = event.data ? event.data.json() : {} } catch (e) { data = { title: 'Áncora', body: event.data ? event.data.text() : '' } }
  if (!data || typeof data !== 'object') data = {}

  const title = (typeof data.title === 'string' && data.title.trim()) || 'Áncora'
  const body = (typeof data.body === 'string' && data.body.trim()) || 'Tienes un aviso nuevo.'
  const options = {
    body,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    lang: 'es',
    data: { url: typeof data.url === 'string' ? data.url : '/' },
    tag: typeof data.tag === 'string' && data.tag ? data.tag : undefined,
  }

  event.waitUntil(self.registration.showNotification(title, options))
})

// Solo se abre una dirección de esta misma app (nunca otro sitio, aunque el mensaje lo pidiera).
function destino(url) {
  try {
    const u = new URL(typeof url === 'string' && url ? url : '/', self.location.origin)
    return u.origin === self.location.origin ? u.href : self.location.origin + '/'
  } catch (e) { return self.location.origin + '/' }
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = destino(event.notification.data && event.notification.data.url)

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsArr) => {
      const existing = clientsArr.find((c) => c.url === url) || clientsArr[0]
      if (existing) {
        return existing.focus().then((c) => (c && 'navigate' in c && c.url !== url ? c.navigate(url) : c))
      }
      return self.clients.openWindow(url)
    })
  )
})
