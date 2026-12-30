// L'app s'obri a l'instant i també sense connexió. Les dades sempre van a la xarxa.
const CAU = 'lacolla-2'
const BASE = new URL('./', self.location).href

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CAU).then(c => c.add(new Request(BASE, { cache: 'reload' }))).then(() => self.skipWaiting()))
})
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('lacolla-') && k !== CAU).map(k => caches.delete(k)))).then(() => self.clients.claim()))
})

self.addEventListener('fetch', e => {
  const { request } = e
  if (request.method !== 'GET' || !request.url.startsWith(BASE)) return

  // Pantalles: primer la xarxa, perquè sempre s'òbriga l'última versió publicada
  if (request.mode === 'navigate') {
    e.respondWith((async () => {
      const cau = await caches.open(CAU)
      try {
        const res = await fetch(BASE, { cache: 'no-cache', signal: AbortSignal.timeout(4000) })
        if (!res.ok) throw new Error()
        const text = await res.clone().text()
        const abans = await (await cau.match(BASE))?.text()
        await cau.put(BASE, res.clone())
        if (abans && abans !== text) { // versió nova: fora els fitxers que ja no s'usen
          for (const k of await cau.keys()) if (/\/_expo\//.test(k.url) && !text.includes(new URL(k.url).pathname)) await cau.delete(k)
        }
        return res
      } catch { return (await cau.match(BASE)) ?? Response.error() }
    })())
    return
  }
  // El nom d'estos fitxers canvia quan canvia el contingut
  if (/\/(_expo|assets|pegatines)\//.test(request.url)) {
    e.respondWith(caches.open(CAU).then(async cau => {
      const guardat = await cau.match(request)
      if (guardat) return guardat
      const res = await fetch(request)
      if (res.ok) cau.put(request, res.clone())
      return res
    }))
  }
})
