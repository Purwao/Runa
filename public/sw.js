const CACHE_NAME = 'runa-shell-v1'
const INDEX_URL = new URL('./index.html', self.registration.scope).href
const APP_SHELL = [
  new URL('./', self.registration.scope).href,
  INDEX_URL,
  new URL('./manifest.webmanifest', self.registration.scope).href,
  new URL('./runa-app-icon.svg', self.registration.scope).href,
  new URL('./runa-icon-180.png', self.registration.scope).href,
  new URL('./runa-icon-192.png', self.registration.scope).href,
  new URL('./runa-icon-512.png', self.registration.scope).href,
]

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
  )
  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then((response) => {
      const copy = response.clone()
      void caches.open(CACHE_NAME).then((cache) => cache.put(INDEX_URL, copy))
      return response
    }).catch(async () => (await caches.match(INDEX_URL)) || (await caches.match(new URL('./', self.registration.scope).href))))
    return
  }

  if (url.pathname.includes('/assets/')) {
    event.respondWith(caches.match(request).then((cached) => {
      const update = fetch(request).then((response) => {
        if (response.ok) void caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()))
        return response
      })
      return cached || update
    }))
  }
})
