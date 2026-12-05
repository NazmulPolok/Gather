// Registers the app-shell service worker (production only) and shows an
// "update available" bar when a new version is waiting.
//
// Kill switch: open the site with ?nosw=1 to unregister the worker and clear its caches.

function showUpdateBar(worker: ServiceWorker) {
  if (document.getElementById('sw-update-bar')) return
  const bar = document.createElement('div')
  bar.id = 'sw-update-bar'
  bar.setAttribute('role', 'status')
  bar.style.cssText =
    'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:100000;display:flex;gap:12px;align-items:center;' +
    'padding:10px 14px;border-radius:12px;background:#0f172a;color:#fff;font:600 13px system-ui,sans-serif;box-shadow:0 10px 25px rgba(0,0,0,.3)'
  const text = document.createElement('span')
  text.textContent = 'A new version of Gather is available.'
  const reload = document.createElement('button')
  reload.textContent = 'Reload'
  reload.style.cssText = 'border:0;border-radius:8px;padding:6px 12px;background:#2563eb;color:#fff;font:inherit;cursor:pointer'
  reload.onclick = () => worker.postMessage({ type: 'SKIP_WAITING' })
  const dismiss = document.createElement('button')
  dismiss.textContent = 'Later'
  dismiss.style.cssText = 'border:0;background:transparent;color:#cbd5e1;font:inherit;cursor:pointer'
  dismiss.onclick = () => bar.remove()
  bar.append(text, reload, dismiss)
  document.body.appendChild(bar)
}

async function removeEverything() {
  const registrations = await navigator.serviceWorker.getRegistrations()
  await Promise.all(registrations.map(r => r.unregister()))
  for (const name of await caches.keys()) {
    if (name.startsWith('gather-')) await caches.delete(name)
  }
}

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return

  if (new URLSearchParams(window.location.search).has('nosw')) {
    void removeEverything()
    return
  }
  if (!import.meta.env.PROD) return

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then(registration => {
      // A worker was already waiting when the page opened.
      if (registration.waiting && navigator.serviceWorker.controller) showUpdateBar(registration.waiting)
      registration.addEventListener('updatefound', () => {
        const incoming = registration.installing
        incoming?.addEventListener('statechange', () => {
          if (incoming.state === 'installed' && navigator.serviceWorker.controller) showUpdateBar(incoming)
        })
      })
      // Look for a new deploy once an hour while the tab stays open.
      window.setInterval(() => { void registration.update().catch(() => undefined) }, 60 * 60 * 1000)
    }).catch(() => undefined)

    let reloading = false
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading) return
      reloading = true
      window.location.reload()
    })
  })
}
