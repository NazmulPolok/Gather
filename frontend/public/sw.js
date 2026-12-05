/* Gather service worker - app shell only.
 *
 * What it does:  makes the built app (HTML + hashed JS/CSS) load offline / on bad networks.
 * What it never does:  cache /api, /uploads, WebSockets, non-GET requests or other origins,
 *   so users never see stale chats, feeds, orders or private data.
 *
 * __BUILD_ID__ is replaced at build time (see vite.config.ts), so every deploy gets a new
 * worker; the page then shows an "update available" prompt instead of reloading silently.
 */
const BUILD_ID = '__BUILD_ID__'
const SHELL_CACHE = `gather-shell-${BUILD_ID}`
const ASSET_CACHE = `gather-assets-${BUILD_ID}`
const MAX_ASSETS = 120

self.addEventListener('install', event => {
  // Cache the entry document so the app can open offline. A failure here must not block install.
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then(cache => cache.add(new Request('/', { cache: 'reload' })))
      .catch(() => undefined)
  )
  // No skipWaiting() here: the page asks for it after the user accepts the update prompt.
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keep = new Set([SHELL_CACHE, ASSET_CACHE])
    for (const name of await caches.keys()) {
      if (name.startsWith('gather-') && !keep.has(name)) await caches.delete(name)
    }
    await self.clients.claim()
  })())
})

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting()
})

async function trim(cache) {
  const keys = await cache.keys()
  for (let i = 0; i < keys.length - MAX_ASSETS; i += 1) await cache.delete(keys[i])
}

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api') || url.pathname.startsWith('/uploads')) return

  // Page loads: network first (always fresh when online), cached shell when offline.
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request)
        if (response.ok) {
          const cache = await caches.open(SHELL_CACHE)
          cache.put('/', response.clone())
        }
        return response
      } catch {
        const cached = await caches.match('/', { cacheName: SHELL_CACHE })
        return cached || new Response('You are offline.', { status: 503, headers: { 'Content-Type': 'text/plain' } })
      }
    })())
    return
  }

  // Hashed build files never change for a given name, so cache-first is safe.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith((async () => {
      const cache = await caches.open(ASSET_CACHE)
      const hit = await cache.match(request)
      if (hit) return hit
      const response = await fetch(request)
      if (response.ok && response.type === 'basic') {
        await cache.put(request, response.clone())
        void trim(cache)
      }
      return response
    })())
  }
})
