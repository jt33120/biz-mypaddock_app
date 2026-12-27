/* LA PAGE /saison SANS RÉSEAU — AD-25.
 *
 * Un organisateur l'envoie, on l'ouvre au paddock : elle doit s'afficher sur zéro
 * barre. Ce service worker ne garde QUE cette page et ses fichiers. Celui de
 * l'application, trois mégaoctets, ne s'installe que chez qui ouvre l'application.
 */
const CASIER = 'page-saison'
const PAGE = '/saison'
const fichiersDe = (html) => [...new Set([...html.matchAll(/(?:src|href)="(\/[^"]+\.(?:js|css|svg|woff2))"/g)].map((m) => m[1]))]

/** Range la page et ce qu'elle charge, puis jette ce qu'elle ne charge plus. */
const ranger = async (reponse) => {
  if (!reponse.ok) return
  const html = await reponse.clone().text()
  const fichiers = fichiersDe(html)
  if (!fichiers.length) return
  const casier = await caches.open(CASIER)
  const deja = await Promise.all(fichiers.map((f) => casier.match(f)))
  // Tous, ou rien : une page neuve sans ses fichiers serait une page blanche.
  await casier.addAll(fichiers.filter((_, i) => !deja[i]))
  await casier.put(PAGE, reponse)
  for (const r of await casier.keys()) {
    const { pathname } = new URL(r.url)
    if (pathname !== PAGE && !fichiers.includes(pathname)) await casier.delete(r)
  }
}

self.addEventListener('install', (e) => {
  e.waitUntil(fetch(PAGE, { cache: 'no-cache' }).then(ranger).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return
  if (e.request.mode === 'navigate') {
    if (url.pathname !== PAGE) return
    e.respondWith((async () => {
      const copie = await caches.match(PAGE).catch(() => undefined)
      const neuve = fetch(e.request).then(async (r) => {
        const rangee = ranger(r.clone())
        // Une page neuve n'est rendue que ses fichiers arrivés : le réseau qui coupe
        // entre les deux laissait un écran vide, la copie complète juste à côté.
        // Un téléphone plein n'est pas une coupure : la page neuve passe quand même.
        if (copie && r.ok) await rangee.catch((x) => { if (x?.name !== 'QuotaExceededError') throw x })
        else e.waitUntil(rangee.catch(() => {}))
        return r
      })
      if (!copie) return neuve
      // Une barre de réseau accepte la demande et ne répond jamais.
      const patience = new Promise((_, non) => setTimeout(() => non(new Error('trop long')), 6000))
      return Promise.race([neuve, patience]).catch(() => copie)
    })())
    return
  }
  e.respondWith(caches.open(CASIER).then((c) => c.match(url.pathname)).catch(() => undefined)
    .then((r) => r ?? fetch(e.request)))
})
