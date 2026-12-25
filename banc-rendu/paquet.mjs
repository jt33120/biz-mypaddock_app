// CE QUE PÈSE LE PAQUET, ET CE QU'IL EMPORTE — épique 28, NFR-20 et NFR-21.
//
// Une installation pesait 8,9 Mo, dont 6,1 Mo de moteurs SQLite que le produit ne
// charge jamais : quatre variantes livrées par le SDK, une seule utilisée. Rien
// ne le signalait, parce que tout marche très bien avec 6 Mo de trop — sauf au
// bord d'un circuit, sur une barre de réseau.
//
// Cet essai lit le PAQUET CONSTRUIT, pas la configuration : c'est lui qui part.
//
//   node banc-rendu/paquet.mjs [dossier]
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join, posix } from 'node:path'
import { runInNewContext } from 'node:vm'
import { gzipSync } from 'node:zlib'

const DOSSIER = process.argv[2] ?? 'dist'
const MO = 1024 * 1024
const INSTALLATION_MAX = 3.5 * MO
const PAGE_MAX = 120 * 1024

const manques = []
const verifier = (titre, vrai, detail = '') => {
  console.log(`${vrai ? '  ok ' : '  ÉCHEC '} ${titre}${detail ? ' — ' + detail : ''}`)
  if (!vrai) manques.push(titre)
}
const lire = (f) => readFileSync(join(DOSSIER, f), 'utf8')

// ── ① L'INSTALLATION : ce que le service worker télécharge d'office.
const sw = lire('sw.js')
const precache = [...new Set([...sw.matchAll(/url:"([^"]+)"/g)].map((m) => m[1]))]
verifier('① la liste d\'installation se lit', precache.length > 10, `${precache.length} fichiers`)
const absents = precache.filter((f) => !existsSync(join(DOSSIER, f)))
verifier('   chaque fichier annoncé existe', absents.length === 0, absents.join(', '))
const poids = precache.filter((f) => !absents.includes(f))
  .reduce((s, f) => s + statSync(join(DOSSIER, f)).size, 0)
verifier('   elle tient sous 3,5 Mo', poids <= INSTALLATION_MAX, `${(poids / MO).toFixed(2)} Mo`)

// ⚠ LE MOTEUR QUI RESTE EST CELUI QUI TOURNE. En retirer trois fait gagner 6 Mo ;
// se tromper de trois rend l'application vide hors réseau, et elle seule.
const moteurs = precache.filter((f) => f.endsWith('.wasm'))
verifier('   un seul moteur de base, et c\'est celui que le produit charge',
  moteurs.length === 1 && /^assets\/wa-sqlite-(?!async)[\w-]+\.wasm$/.test(moteurs[0] ?? ''),
  moteurs.join(', '))
verifier('   son code part avec lui',
  precache.some((f) => /^assets\/wa-sqlite-(?!async)[\w-]+\.js$/.test(f))
  && precache.some((f) => /^assets\/OPFSCoopSyncVFS-[\w-]+\.js$/.test(f)))

// ── ② LA PAGE PUBLIQUE : tout ce qu'elle peut charger, suivi depuis son HTML.
if (existsSync(join(DOSSIER, 'saison.html'))) {
  const html = lire('saison.html')
  const racine = (u) => u.replace(/^\//, '').split(/[?#]/)[0]
  const vus = new Set()
  const file = [...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map((m) => racine(m[1]))
    .filter((f) => /\.(js|css|woff2|webp|png|svg)$/.test(f))
  while (file.length) {
    const f = file.pop()
    if (vus.has(f) || !existsSync(join(DOSSIER, f))) continue
    vus.add(f)
    if (/\.(js|css)$/.test(f))
      for (const m of lire(f).matchAll(/["'(]((?:\.{1,2}|\/assets|assets)\/[\w./-]+\.(?:js|css|woff2|webp|png|svg|wasm))["')]/g))
        file.push(m[1].startsWith('.') ? posix.join(posix.dirname(f), m[1]) : racine(m[1]))
  }
  const charges = [...vus]
  // Une image et une police ne se compressent plus : leur poids est leur poids.
  const transfere = (f) => {
    const o = readFileSync(join(DOSSIER, f))
    return /\.(js|css|html|svg)$/.test(f) ? gzipSync(o, { level: 9 }).length : o.length
  }
  const total = ['saison.html', ...charges].reduce((s, f) => s + transfere(f), 0)
  verifier('② la page publique tient sous 120 Ko, styles et polices compris',
    total <= PAGE_MAX, `${(total / 1024).toFixed(1)} Ko · ${charges.length} fichiers`)
  const matiere = charges.filter((f) => f.endsWith('.js')).map(lire).join('\n')
  for (const interdit of ['powersync', 'supabase', 'wa-sqlite'])
    verifier(`   elle n'emporte rien de « ${interdit} »`, !matiere.toLowerCase().includes(interdit))
  const dehors = [...`${html}${charges.filter((f) => f.endsWith('.css')).map(lire).join('')}`
    .matchAll(/(?:src|href)="(https?:\/\/[^"]+)"|url\((https?:[^)]+)\)/g)].map((m) => m[1] ?? m[2])
  verifier('   et ne charge rien d\'ailleurs', dehors.length === 0, dehors.join(', '))
  verifier('   ouvrir la page n\'installe pas l\'application',
    !/registerSW|manifest\.webmanifest/.test(html) && !precache.includes('saison.html'))
}

// ── ④ LE RÉSEAU QUI COUPE AU MAUVAIS MOMENT, sur la page publique. Une version neuve
//    dont le code n'arrive pas laissait un écran vide, la copie complète juste à côté.
//    Le vrai fichier, sur un faux casier : une coupure ne se commande pas à un réseau.
if (existsSync(join(DOSSIER, 'saison-sw.js'))) {
  const NEUVE = '<script src="/assets/neuf.js"></script>neuve'
  const rendre = async ({ copie = 'copie', reseau, plein, casse }, chemin = '/saison') => {
    const range = new Map(copie ? [['/saison', copie]] : [])
    const cle = (r) => typeof r === 'string' ? r : new URL(r.url).pathname
    const fetch = async (r) => new Response(await reseau(cle(r)))
    const casier = {
      match: async (r) => range.has(cle(r)) ? new Response(range.get(cle(r))) : undefined,
      addAll: async (l) => {
        if (plein && l.length) throw new DOMException('plein', 'QuotaExceededError')
        for (const f of l) range.set(f, await (await fetch(f)).text())
      },
      put: async (f, r) => { range.set(cle(f), await r.text()) },
      keys: async () => [...range.keys()].map((k) => ({ url: `https://banc.example${k}` })),
      delete: async (r) => range.delete(cle(r)),
    }
    const ecoute = {}
    runInNewContext(lire('saison-sw.js'), {
      self: { location: { origin: 'https://banc.example' }, addEventListener: (n, f) => { ecoute[n] = f } },
      caches: { open: async () => { if (casse) throw new Error('casier abîmé'); return casier }, match: casier.match },
      fetch, URL, Response, setTimeout: (f) => setTimeout(f, 20),
    })
    let rendu
    ecoute.fetch({
      request: { method: 'GET', url: `https://banc.example${chemin}`, mode: chemin === '/saison' ? 'navigate' : 'no-cors' },
      respondWith: (p) => { rendu = p }, waitUntil: () => {},
    })
    return (await rendu).text()
  }
  const tout = (c) => c === '/saison' ? NEUVE : 'code'
  const coupe = (c) => { if (c !== '/saison') throw new TypeError('coupé'); return NEUVE }
  verifier('④ la page neuve passe quand tout arrive', await rendre({ reseau: tout }) === NEUVE)
  verifier('   coupée avant son code, c\'est la copie qui s\'ouvre', await rendre({ reseau: coupe }) === 'copie')
  verifier('   un réseau qui ne répond jamais aussi', await rendre({ reseau: () => new Promise(() => {}) }) === 'copie')
  verifier('   un téléphone plein n\'enferme pas dans la vieille page', await rendre({ reseau: tout, plein: true }) === NEUVE)
  verifier('   sans copie, le réseau fait foi', await rendre({ copie: null, reseau: tout }) === NEUVE)
  verifier('   un casier abîmé laisse passer le code', await rendre({ reseau: tout, casse: true }, '/assets/neuf.js') === 'code')
}

if (manques.length) {
  console.error(`\n✗ ${manques.length} vérification(s) du paquet en échec`)
  process.exit(1)
}
console.log('\n✓ le paquet pèse ce qu\'il doit, et rien de trop')
