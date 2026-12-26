/**
 * KhetMitra service worker (offline mode).
 *
 * This is a template: pwa/offlinePlugin.ts fills in the file lists at build time and writes dist/sw.js.
 *
 * What is NOT cached, on purpose:
 *   /api/sensors  an old reading would look like a live one
 *   /api/mandi    an old price would look like today's (the app then uses mandi-snapshot.json with its date)
 */
const APP_FILES = __APP_FILES__
const MODEL_FILES = __MODEL_FILES__

const APP_CACHE = 'km-app-__APP_VERSION__'
const MODEL_CACHE = 'km-model-__MODEL_VERSION__' // separate, so a normal deploy does not download the model again
const DATA_CACHE = 'km-data'
const IMAGE_CACHE = 'km-images'
const MAX_IMAGES = 40
const PAGE_TIMEOUT_MS = 4000

async function fill(cacheName, files) {
  const cache = await caches.open(cacheName)
  await Promise.all(
    files.map(async (url) => {
      if (await cache.match(url)) return
      const res = await fetch(url, { cache: 'reload' })
      // the host answers a missing file with index.html: never save that in place of a script or the model
      const isHtml = (res.headers.get('content-type') || '').includes('text/html')
      if (!res.ok || (isHtml && !url.endsWith('.html'))) throw new Error(`Offline cache: could not load ${url}`)
      await cache.put(url, res)
    }),
  )
}

// if any file fails, the install fails and the browser tries again on the next visit
self.addEventListener('install', (event) => {
  event.waitUntil(Promise.all([fill(APP_CACHE, APP_FILES), fill(MODEL_CACHE, MODEL_FILES)]))
})

// No skipWaiting: a new version takes over only after all old tabs are closed, so an open tab never loses its files.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = [APP_CACHE, MODEL_CACHE, DATA_CACHE, IMAGE_CACHE]
      const names = await caches.keys()
      await Promise.all(names.filter((n) => n.startsWith('km-') && !keep.includes(n)).map((n) => caches.delete(n)))
      await self.clients.claim() // so that the very first visit already works offline
    })(),
  )
})

async function fromCache(cacheName, request) {
  const cache = await caches.open(cacheName)
  return cache.match(request, { ignoreVary: true })
}

/** Pages: newest from the network, the saved index.html when there is no network */
async function page(request) {
  try {
    return await fetch(request, { signal: AbortSignal.timeout(PAGE_TIMEOUT_MS) })
  } catch (err) {
    const saved = await fromCache(APP_CACHE, '/index.html')
    if (saved) return saved
    throw err
  }
}

/** Our own files: saved copy first */
async function appFile(request) {
  const saved = (await fromCache(APP_CACHE, request)) || (await fromCache(MODEL_CACHE, request))
  return saved || fetch(request)
}

/** Data: network first, saved copy only if `usable` accepts it */
async function data(request, usable) {
  const cache = await caches.open(DATA_CACHE)
  try {
    const res = await fetch(request)
    if (res.ok) {
      const headers = new Headers(res.headers)
      headers.set('x-km-saved', String(Date.now()))
      await cache.put(request, new Response(await res.clone().blob(), { status: res.status, headers }))
    }
    return res
  } catch (err) {
    const saved = await cache.match(request, { ignoreVary: true })
    if (saved && usable(Number(saved.headers.get('x-km-saved')))) return saved
    throw err
  }
}

// a forecast saved on an earlier day would show the wrong "today" and "tomorrow"
const savedToday = (time) => new Date(time).toDateString() === new Date().toDateString()

/** Photos from Unsplash: kept after they have been seen once */
async function photo(request) {
  const cache = await caches.open(IMAGE_CACHE)
  const saved = await cache.match(request.url)
  if (saved) return saved
  let res
  try {
    res = await fetch(request.url, { mode: 'cors', credentials: 'omit' })
  } catch {
    return fetch(request)
  }
  if (res.ok) {
    await cache.put(request.url, res.clone())
    const keys = await cache.keys()
    await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_IMAGES)).map((k) => cache.delete(k)))
  }
  return res
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)

  if (url.hostname === 'api.open-meteo.com') return event.respondWith(data(request, savedToday))
  if (url.hostname === 'images.unsplash.com') return event.respondWith(photo(request))
  if (url.origin !== self.location.origin) return

  if (url.pathname === '/api/mandi-history') return event.respondWith(data(request, () => true)) // every price has its own date
  if (url.pathname.startsWith('/api/')) return
  if (request.mode === 'navigate') return event.respondWith(page(request))
  event.respondWith(appFile(request))
})
