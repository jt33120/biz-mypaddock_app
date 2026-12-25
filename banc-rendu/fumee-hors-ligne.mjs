// SANS RÉSEAU, DU DÉMARRAGE À LA SAISIE — épique 28.
//
// « Au bord du circuit, il n'y a pas de réseau » est la promesse la plus
// ancienne du produit, et elle n'était éprouvée nulle part : aucun essai ne
// démarrait l'application hors ligne. Elle devient indispensable maintenant que
// l'installation ne porte plus qu'un moteur SQLite sur quatre — en retirer un de
// trop donne une application parfaite en ligne et vide au paddock.
import { chromium } from 'playwright-core'

const nav = await chromium.launch({
  executablePath: process.env.CHROME
    ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
})
const ctx = await nav.newContext({ viewport: { width: 390, height: 844 } })
const page = await ctx.newPage()
const erreurs = []
page.on('pageerror', e => erreurs.push('pageerror: ' + e.message))
const manques = []
const verifier = (titre, vrai, detail = '') => {
  console.log(`${vrai ? '  ok ' : '  ÉCHEC '} ${titre}${detail ? ' — ' + detail : ''}`)
  if (!vrai) manques.push(titre)
}
const pret = (p) => p.waitForFunction(
  () => !document.body.textContent.includes('chargement…'), null, { timeout: 60_000 })
const hier = (() => { const t = new Date(); t.setDate(t.getDate() - 1); return t.toISOString().slice(0, 10) })()

// ── ① UNE SEULE VISITE EN LIGNE SUFFIT À INSTALLER.
await page.goto('http://localhost:4173', { waitUntil: 'load' })
await pret(page)
await page.evaluate(() => navigator.serviceWorker.ready)
await page.waitForFunction(async () => {
  const noms = await caches.keys()
  for (const n of noms) {
    const urls = (await (await caches.open(n)).keys()).map((r) => r.url)
    if (urls.some((u) => /wa-sqlite-[^/]*\.wasm/.test(u)) && urls.some((u) => /index-[^/]*\.js/.test(u))) return true
  }
  return false
}, null, { timeout: 60_000 })
verifier('① une visite en ligne installe le moteur et l\'application', true)

// ── ② HORS RÉSEAU, UNE PAGE NEUVE DÉMARRE. Neuve, et pas rechargée : c'est ce
//    que fait un téléphone qu'on ressort de la poche au paddock.
await ctx.setOffline(true)
await page.close()
const page2 = await ctx.newPage()
page2.on('pageerror', e => erreurs.push('pageerror: ' + e.message))
const refuses = []
page2.on('requestfailed', r => { if (r.url().startsWith('http://localhost')) refuses.push(r.url()) })
await page2.goto('http://localhost:4173', { waitUntil: 'load' })
await pret(page2)
verifier('② l\'application démarre sans réseau',
  await page2.waitForSelector('text=Saisir mon premier roulage', { timeout: 30_000 })
    .then(() => true, () => false))
verifier('   et rien de ce qu\'elle demande ne manque à l\'installation',
  refuses.length === 0, refuses.join(', '))

// ── ③ ON SAISIT, ET ÇA RESTE. La base s'ouvre vraiment : une journée écrite
//    hors réseau se relit après fermeture.
await page2.click('text=Saisir mon premier roulage')
await page2.fill('.champ[placeholder="Pau-Arnos"]', 'Nogaro')
await page2.fill('input[type=date]', hier)
await page2.click('text=Continuer')
await page2.waitForSelector('.molettes', { timeout: 20_000 })
await page2.close()
const page3 = await ctx.newPage()
page3.on('pageerror', e => erreurs.push('pageerror: ' + e.message))
await page3.goto('http://localhost:4173', { waitUntil: 'load' })
await pret(page3)
await page3.click('nav.barre .onglet:has-text("ROULAGES")')
await page3.waitForSelector('.ligne-glissante', { timeout: 20_000 })
verifier('③ une journée saisie sans réseau est encore là après fermeture',
  (await page3.textContent('.groupe-roulages')).includes('Nogaro'))

await page3.screenshot({ path: process.argv[2] ?? '/tmp/hors-ligne.png' })
verifier('aucune erreur de page', erreurs.length === 0, erreurs.join(' | '))
await nav.close()
if (manques.length) {
  console.error(`\n✗ ${manques.length} vérification(s) en échec :\n  · ${manques.join('\n  · ')}`)
  process.exit(1)
}
console.log('\n✓ installée une fois, l\'application se passe du réseau')
