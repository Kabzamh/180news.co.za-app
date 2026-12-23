/* 180NEWS service worker — the Google-News-style pop-up for new stories.
   The push-notify edge function sends {title, body, url, icon, image, tag};
   this worker turns it into a system notification and opens the story on
   click (focusing an already-open tab instead of spawning a second one). */
self.addEventListener('push', (event) => {
  let payload = { title: '180NEWS', body: 'A new story was published', url: '/' }
  try {
    const data = event.data ? event.data.json() : {}
    payload = { ...payload, ...data }
  } catch (err) {
    /* non-JSON push: keep the defaults so readers still see something */
  }
  const options = {
    body: String(payload.body || '').slice(0, 240),
    icon: payload.icon || '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: payload.tag || '180news',
    renotify: true,
    data: { url: payload.url || '/' },
  }
  if (payload.image) options.image = String(payload.image)
  event.waitUntil(
    self.registration.showNotification(String(payload.title || '180NEWS').slice(0, 160), options),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('focus' in client) {
          if ('navigate' in client) client.navigate(url)
          return client.focus()
        }
      }
      return self.clients.openWindow(url)
    }),
  )
})

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
