// LA PAGE PUBLIQUE `/saison`, ET CE QUI EN SORT — épique 25.
//
// Ce que cet essai protège, dans l'ordre d'importance :
//
//   ① UN CHIFFRE SANS RIEN TAPER, et rien n'est envoyé nulle part pour l'obtenir.
//   ② LE LIEN VOYAGE. Celui d'un organisateur montre ses journées, celui d'un ami
//     sa saison, un lien abîmé le dit sans casser la page.
//   ③ LE CARNET NE PREND QUE CE QU'ON COCHE, et jamais deux fois la même date.
//   ④ LA PAGE SE ROUVRE SANS RÉSEAU, et n'installe pas l'application.
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { sortir } from './verdict.mjs'
import { ecrireFragment } from '../src/plan/lien.ts'

const URL_BANC = 'http://localhost:4173'
const nav = await chromium.launch({
  executablePath: process.env.CHROME
    ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
})
const erreurs = []
const dire = (quoi, ok, detail = '') =>
  console.log(`   ${quoi} :`, ok ? 'oui' : 'NON', ok || !detail ? '' : `— ${detail}`)
const lisse = (s) => s.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ')
const shot = (page, n) => page.screenshot({
  path: process.argv[2]?.replace('.png', n + '.png') ?? `/tmp/saison${n}.png`, fullPage: true })

/** Un visiteur neuf : son stockage est vide, et ses requêtes sont comptées. */
const visiteur = async (options = {}) => {
  const contexte = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, ...options })
  await contexte.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL_BANC })
  const page = await contexte.newPage()
  page.setDefaultTimeout(8_000)
  const dehors = []
  page.on('request', (r) => { if (!r.url().startsWith(URL_BANC) && !/^(data|blob):/.test(r.url())) dehors.push(r.url()) })
  page.on('console', (m) => { if (m.type() === 'error') erreurs.push('console: ' + m.text()) })
  page.on('pageerror', (e) => erreurs.push('pageerror: ' + e.message))
  return { contexte, page, dehors }
}
const total = async (page) => lisse(await page.locator('.somme-totale').innerText())

const an = Number(new Date().toLocaleDateString('fr-CA').slice(0, 4)) + 1
const jour = (mois, j) => `${an}-${String(mois).padStart(2, '0')}-${String(j).padStart(2, '0')}`

console.log('\n── Un inconnu ouvre la page')
{
  const { contexte, page, dehors } = await visiteur()
  await page.goto(`${URL_BANC}/saison?de=club-du-banc&quoi=calendrier`)
  await page.locator('.somme-totale').waitFor()
  dire('un chiffre se lit sans rien taper', (await total(page)) === '2 550 € pour 6 journées', await total(page))
  const t = lisse(await page.locator('main').innerText())
  dire('ce qu\'il ne compte pas se lit avant lui',
    t.indexOf('Sans compter : nuit et repas') > 0 && t.indexOf('Sans compter') < t.indexOf('2 550 €'))
  dire('chaque poste cite ses sources', await page.locator('.ligne a').count() >= 9)
  await shot(page, '')

  await page.getByRole('button', { name: 'Une journée de plus' }).click()
  dire('une journée de plus ajoute son prix, pas des pneus', (await total(page)) === '2 875 € pour 7 journées', await total(page))
  await page.getByRole('button', { name: 'Inscription : 10 € de moins' }).click()
  dire('un poste se corrige d\'un tap', (await total(page)) === '2 805 € pour 7 journées', await total(page))
  await page.getByRole('textbox', { name: 'Nuit et repas, en euros' }).fill('40')
  dire('ou se tape', (await total(page)) === '3 085 € pour 7 journées', await total(page))
  await page.getByRole('textbox', { name: 'Nuit et repas, en euros' }).fill('')
  dire('un champ vidé vaut zéro, pas une page cassée', (await total(page)).startsWith('2 805 €'), await total(page))

  await page.getByLabel('Circuit').fill('Nogaro')
  await page.getByLabel('Premier jour').fill(jour(4, 10))
  await page.getByLabel('Nombre de jours').selectOption('2')
  await page.getByLabel(/^Prix, si tu le connais/).fill('270')
  await page.getByRole('button', { name: 'Ajouter cette date' }).click()
  await page.locator('.choix-dates li').waitFor()
  dire('un vrai tarif remplace le repère de ses deux jours',
    (await total(page)) === '2 795 € pour 7 journées', await total(page))
  await page.reload()
  await page.locator('.choix-dates li').waitFor()
  dire('tout est encore là après rechargement', (await total(page)) === '2 795 € pour 7 journées', await total(page))

  console.log('\n── Elle envoie sa saison à quelqu\'un')
  await page.getByLabel(/^Ton prénom/).fill('Zoé')
  await page.getByRole('button', { name: 'Envoyer', exact: true }).click()
  await page.getByText('Lien copié.').waitFor()
  const lien = await page.evaluate(() => navigator.clipboard.readText())
  dire('le lien est propre : la provenance ne se transmet pas', /\/saison#s=2\./.test(lien) && !lien.includes('de='))
  const [fichier] = await Promise.all([
    page.waitForEvent('download'), page.getByRole('button', { name: 'Dans mon agenda' }).click()])
  dire('l\'agenda se prend aussi', fichier.suggestedFilename() === `saison-${an}.ics`)
  dire('rien n\'est parti ailleurs', dehors.length === 0, dehors.join(', '))
  dire('l\'application ne s\'est pas installée en douce', await page.evaluate(async () => {
    const l = await navigator.serviceWorker.getRegistrations()
    return l.length === 1 && new URL(l[0].scope).pathname === '/saison'
  }))
  dire('aucune base n\'a été créée', await page.evaluate(async () => (await indexedDB.databases()).length === 0))

  console.log('\n── Et hors réseau')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.waitForFunction(async () => (await (await caches.open('page-saison')).keys()).length >= 4)
  await contexte.setOffline(true)
  await page.reload()
  dire('la page se rouvre sans réseau', await page.locator('.somme-totale').waitFor().then(() => true, () => false))
  await contexte.setOffline(false)

  console.log('\n── Ses dates à elle ne s\'ajoutent à rien')
  // La page retient ce qu'on y tape : rouvrir son propre lien comptait tout deux fois.
  const onglet2 = await contexte.newPage()
  await onglet2.goto(lien)
  await onglet2.locator('.choix-dates li').first().waitFor()
  dire('elle rouvre son propre lien : une date, pas deux',
    await onglet2.locator('.choix-dates li').count() === 1 && /pour 2 journées/.test(await total(onglet2)), await total(onglet2))
  await onglet2.close()
  const onglet3 = await contexte.newPage()
  await onglet3.goto(`${URL_BANC}/saison#${ecrireFragment({
    genre: 'pilote', nom: 'Ana', annee: an, releveLe: jour(1, 2), site: null,
    dates: [{ date: jour(5, 8), jours: 1, circuit: 'Albi', organisateur: null, prixCentimes: 14000, prixJusquau: null, prixEnsuiteCentimes: null, lien: null }],
  })}`)
  await onglet3.locator('.choix-dates li').first().waitFor()
  dire('la saison d\'une autre ne porte pas ses dates à elle',
    await onglet3.locator('.choix-dates li').count() === 1 && /pour 1 journée/.test(await total(onglet3)), await total(onglet3))
  dire('et son prénom s\'élide', (await onglet3.locator('body').innerText()).includes(`La saison ${an} d’Ana`))
  await onglet3.close()

  const ami = await visiteur()
  await ami.page.goto(lien)
  await ami.page.locator('.choix-dates li').waitFor()
  const u = lisse(await ami.page.locator('main').innerText())
  dire('la saison d\'un ami porte son prénom et ses dates', u.includes(`La saison ${an} de Zoé`) && u.includes('Nogaro'))
  dire('elle arrive cochée et chiffrée pour ses journées à elle',
    /pour 2 journées/.test(await total(ami.page)), await total(ami.page))
  await ami.contexte.close(); await contexte.close()
}

console.log('\n── Le calendrier d\'un organisateur')
const calendrier = ecrireFragment({
  genre: 'organisateur', nom: 'Club du banc', annee: an, releveLe: jour(1, 2), site: 'https://exemple.fr/',
  dates: [
    { date: jour(4, 10), jours: 1, circuit: 'Nogaro', organisateur: null, prixCentimes: 13500, prixJusquau: jour(3, 10), prixEnsuiteCentimes: 16000, lien: 'https://exemple.fr/nogaro' },
    { date: jour(6, 5), jours: 2, circuit: 'Lédenon', organisateur: null, prixCentimes: 29900, prixJusquau: null, prixEnsuiteCentimes: null, lien: null },
    { date: jour(9, 18), jours: 1, circuit: 'Pau-Arnos', organisateur: null, prixCentimes: null, prixJusquau: null, prixEnsuiteCentimes: null, lien: null },
  ],
})
const { contexte, page } = await visiteur()
await page.goto(`${URL_BANC}/saison?de=club-du-banc&quoi=calendrier#${calendrier}`)
await page.locator('.choix-dates li').first().waitFor()
let t = lisse(await page.locator('main').innerText())
dire('il dit de qui, et de quand', t.includes(`Les journées ${an} de Club du banc`) && /Prix relevés le 2 janvier/.test(t))
dire('ses dates viennent avant le chiffre', t.indexOf('Lédenon') < t.indexOf('Ce qu’elle coûte'.toUpperCase()) || t.indexOf('Lédenon') < t.indexOf('2 550 €'))
dire('rien n\'est coché d\'office', await page.locator('[role=checkbox][aria-checked=true]').count() === 0)
dire('réserver mène chez lui', await page.getByRole('link', { name: /Réserver Nogaro/ }).getAttribute('href') === 'https://exemple.fr/nogaro')
dire('et le site où l\'on part est écrit', (await page.getByRole('link', { name: /Réserver Nogaro/ }).innerText()).trim() === 'Réserver sur exemple.fr')
await page.getByRole('checkbox', { name: /Nogaro/ }).click()
await page.getByRole('checkbox', { name: /Lédenon/ }).click()
dire('le total suit les cases', (await total(page)) === '2 534 € pour 6 journées', await total(page))
await page.getByRole('checkbox', { name: /dernier jour de ce tarif/ }).click()
{
  const [fichier] = await Promise.all([
    page.waitForEvent('download'), page.getByRole('button', { name: 'Dans mon agenda' }).click()])
  const ics = readFileSync(await fichier.path(), 'utf8')
  dire('l\'agenda prend le dernier jour du tarif quand on le demande',
    (ics.match(/BEGIN:VEVENT/g) ?? []).length === 3 && ics.includes(jour(3, 10).replaceAll('-', '')) && !ics.includes('VALARM'))
}
await shot(page, '-organisateur')

console.log('\n── Garder dans le carnet')
await page.getByRole('link', { name: 'Garder dans mon carnet' }).click()
await page.locator('[data-reprise="lien"]').waitFor({ timeout: 30_000 })
dire('le carnet s\'ouvre sur ce qu\'il reçoit, coché', await page.locator('[data-reprise] [aria-checked=true]').count() === 2)
dire('l\'adresse est nettoyée : recharger ne rejoue rien', !page.url().includes('#'))
await shot(page, '-reprise')
await page.getByRole('button', { name: 'retenue', exact: true }).click()
await page.getByRole('button', { name: 'Garder 2 dates' }).click()
await page.locator('.plan-date').first().waitFor()
t = lisse(await page.locator('.plan').innerText())
dire('les dates sont au plan, avec leur organisateur et leur tarif',
  t.includes('Club du banc') && t.includes('135 € jusqu’au 10 mars, puis 160 €') && t.includes('434 €'), t.slice(0, 300))

// Même document : c'est `hashchange` qui le reçoit, l'application déjà ouverte.
await page.goto(`${URL_BANC}/#${calendrier}`)
await page.locator('[data-reprise="lien"]').waitFor({ timeout: 30_000 })
dire('le même lien rouvert : les dates déjà là sont signalées et décochées',
  await page.locator('[data-reprise] [aria-checked=true]').count() === 1
  && await page.getByRole('checkbox', { name: /déjà dans ta saison/ }).count() === 2)
await page.getByRole('button', { name: 'Ne rien garder' }).click()
await page.locator('.plan-date').first().waitFor()
dire('ne rien garder n\'ajoute rien', await page.locator('.plan-date').count() === 2)

console.log('\n── Un agenda exporté')
await page.getByRole('button', { name: 'Reprendre une saison' }).click()
await page.locator('#reprise-fichier').setInputFiles({
  name: 'agenda.ics', mimeType: 'text/calendar', buffer: Buffer.from([
    'BEGIN:VCALENDAR', 'VERSION:2.0',
    'BEGIN:VEVENT', `DTSTART;VALUE=DATE:${jour(7, 3).replaceAll('-', '')}`, `DTEND;VALUE=DATE:${jour(7, 5).replaceAll('-', '')}`, 'SUMMARY:Roulage Magny-Cours', 'END:VEVENT',
    'BEGIN:VEVENT', `DTSTART:${jour(7, 8).replaceAll('-', '')}T090000Z`, `DTEND:${jour(7, 8).replaceAll('-', '')}T100000Z`, 'SUMMARY:Dentiste', 'END:VEVENT',
    'END:VCALENDAR'].join('\r\n')) })
await page.locator('[data-reprise="agenda"]').waitFor()
dire('le circuit reconnu est coché, le dentiste non',
  await page.getByRole('checkbox', { name: /Magny-Cours/ }).getAttribute('aria-checked') === 'true'
  && await page.getByRole('checkbox', { name: /Dentiste/ }).getAttribute('aria-checked') === 'false')

console.log('\n── D\'où il vient')
await page.getByRole('button', { name: 'COMPTE', exact: true }).click()
await page.getByText('Données et confidentialité').click()
dire('la marque du lien se lit dans le compte',
  lisse(await page.locator('details [data-provenance]').innerText()).includes('club-du-banc · calendrier'))

console.log('\n── Avec l\'application installée, le lien ouvre bien la page')
await page.evaluate(() => navigator.serviceWorker.ready)
await page.goto(`${URL_BANC}/saison#${calendrier}`)
dire('et pas l\'accueil', await page.getByRole('heading', { name: /Les journées .* de Club du banc/ })
  .waitFor().then(() => true, () => false))

console.log('\n── Un lien coupé en route')
await page.goto(`${URL_BANC}/saison#${calendrier.slice(0, 60)}`)
await page.locator('[role=alert]').waitFor()
dire('il le dit, et la page marche encore', (await total(page)).includes('€'))
for (const largeur of [320, 390, 1280]) {
  await page.setViewportSize({ width: largeur, height: 844 })
  dire(`rien ne déborde à ${largeur} px`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
}

await contexte.close(); await nav.close()
sortir(erreurs)
