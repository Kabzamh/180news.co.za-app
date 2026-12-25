/* 180NEWS service worker — the Google-News-style pop-up for new stories.
   The push-notify edge function sends {title, body, url, icon, image, tag};
   this worker turns it into a system notification and opens the story on
   click (focusing a tab already on the story, pointing an open tab at it,
   or opening a fresh one — navigation must actually succeed before we
   settle for merely focusing a window). */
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
    /* The status-bar badge is re-coloured by the OS from the image's alpha
       channel: it must be a white glyph on transparency. The full-colour
       logo has no transparency, so Android draws it as a solid square. */
    badge: '/icons/badge-96.png',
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
  const raw = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil(
    (async () => {
      let target = '/'
      try {
        target = new URL(raw, self.location.origin).href
      } catch (err) {
        target = new URL('/', self.location.origin).href
      }
      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      // A tab already sitting on the story: bring it forward, nothing else.
      for (const client of clients) {
        try {
          if (new URL(client.url).href === target) return client.focus()
        } catch (err) { /* skip URLs that do not parse */ }
      }
      // Otherwise point an open tab at the story and wait for the answer:
      // navigate() can be missing (older Safari), refuse (a blocked frame),
      // or resolve with nothing — each failure moves on to the next tab and
      // finally to a fresh window, instead of focusing the current page.
      for (const client of clients) {
        if (!('navigate' in client)) continue
        try {
          const navigated = await client.navigate(target)
          if (navigated) return navigated.focus()
        } catch (err) { /* try the next window / fall back below */ }
      }
      // No usable tab (browser closed, or every navigation failed).
      return self.clients.openWindow(target)
    })(),
  )
})

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
