// Le lanceur des essais unitaires.
//
// Ils tournent dans Chrome, sur les modules RÉELS servis par Vite en mode
// développement — pas sur une copie transpilée à part. Un essai qui éprouve
// autre chose que ce qui part n'éprouve rien.
import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { poserLeNavigateur } from './navigateur.mjs'

const navigateur = poserLeNavigateur()

/* ⚠ UN PORT LIBRE, ET VITE LANCÉ SANS INTERMÉDIAIRE — 25 décembre 2026. `npx`
   recevait le signal d'arrêt et mourait seul : Vite lui survivait sur le port
   5199, et le passage SUIVANT s'éprouvait contre ce serveur-là, avec les réglages
   de l'ancien. La porte ouverte et la porte fermée rendaient donc le même vert. */
const port = await new Promise((r) => {
  const s = createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)) })
})
const vite = spawn(process.execPath,
  ['node_modules/vite/bin/vite.js', '--port', String(port), '--strictPort'], { stdio: 'ignore' })
const mourir = (code) => { try { vite.kill('SIGTERM') } catch { /* déjà partie */ } process.exit(code) }

// On attend que le serveur réponde, sans jamais dormir à l'aveugle.
const attendre = async () => {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`http://localhost:${port}/`)).ok) return true } catch { /* pas encore */ }
    await new Promise((r) => setTimeout(r, 500))
  }
  return false
}
if (!await attendre()) { console.error('vite n\'a pas démarré'); mourir(1) }

// Le navigateur se cherche dans `navigateur.mjs` — `CHROME` prime, puis les
// emplacements connus. Aucune machine n'a plus à modifier ce fichier.
const nav = await chromium.launch({ executablePath: navigateur })
const page = await nav.newPage()
const erreurs = []
page.on('pageerror', (e) => erreurs.push(e.message))
// ⚠ ON ATTEND LE CHARGEMENT, PAS LE SILENCE DU RÉSEAU. Vite garde une connexion
// ouverte pour le rechargement à chaud : `networkidle` peut ne jamais venir, et
// l'attente expirait avant qu'un seul essai ne tourne. Le vrai signal est
// `window.__unite`, posé par le dernier essai.
await page.goto(`http://localhost:${port}/banc-rendu/unite/index.html`, { waitUntil: 'load', timeout: 60_000 })
await page.waitForFunction(() => !!window.__unite, null, { timeout: 90_000 }).catch(() => {})

const u = await page.evaluate(() => window.__unite ?? null)
await nav.close()

if (!u) {
  console.error('les essais n\'ont pas tourné :', erreurs.length ? erreurs : 'raison inconnue')
  mourir(1)
}
for (const r of u.resultats)
  console.log(`${r.ok ? '  ok  ' : '  RATÉ'}  ${r.titre}${r.detail ? '\n          ' + r.detail : ''}`)
console.log(`\n${u.total - u.rates} / ${u.total} essais unitaires`)
if (erreurs.length) console.log('erreurs de page :', erreurs)
mourir(u.rates || erreurs.length ? 1 : 0)
