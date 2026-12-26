// MA SAISON — épique 24, de bout en bout sur la vraie base.
//
// Ce que cet essai protège, dans l'ordre d'importance :
//
//   ① LE TOTAL DIT CE QUI LUI MANQUE. Une date sans prix ne vaut pas zéro : elle
//     se lit AVANT le total, qui sinon annoncerait une saison moins chère qu'elle.
//   ② « RÉSERVÉE » N'ÉCRIT QU'UNE FOIS. La date entre au carnet avec sa dépense,
//     et le total ne bouge pas : la même journée comptée au plan ET au carnet
//     doublerait la saison dès la première place prise.
//   ③ RIEN NE POUSSE. Ni compte à rebours, ni « reste », ni jauge. Un prix a une
//     date de fin ; c'est au pilote de décider ce qu'il en fait.
//   ④ TOUT SURVIT AU RECHARGEMENT — c'est une base, pas un formulaire.
import { inflateRawSync } from 'node:zlib'
import { chromium } from 'playwright-core'
import { sortir } from './verdict.mjs'

const nav = await chromium.launch({
  executablePath: process.env.CHROME
    ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
})
const page = await nav.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
page.setDefaultTimeout(8_000)
const erreurs = []
page.on('console', m => { if (m.type() === 'error') erreurs.push('console: ' + m.text()) })
page.on('pageerror', e => erreurs.push('pageerror: ' + e.message))
const dire = (quoi, ok) => console.log(`   ${quoi} :`, ok ? 'oui' : 'NON')
const shot = async (n) => page.screenshot({
  path: process.argv[2]?.replace('.png', n + '.png') ?? `plan${n}.png`, fullPage: true })
const pret = async () => {
  await page.waitForFunction(
    () => !document.body.textContent.includes('chargement…'), null, { timeout: 60_000 })
  // Le décor d'ouverture s'efface en fondu : une capture prise pendant montrerait
  // deux écrans l'un sur l'autre.
  await page.locator('#chargement').waitFor({ state: 'detached' })
}
// L'insécable du format monétaire se compare comme une espace.
const texte = async (sel) => (await page.locator(sel).innerText()).replace(/[\u00a0\u202f]/g, ' ')

/** Un jour de l'année PROCHAINE, donc toujours à venir : le banc tourne en
 *  décembre comme en juillet. */
const an = Number(new Date().toLocaleDateString('fr-CA').slice(0, 4)) + 1
const jour = (mois, j) => `${an}-${String(mois).padStart(2, '0')}-${String(j).padStart(2, '0')}`

await page.goto('http://localhost:4173/', { waitUntil: 'load' })
await pret()

console.log('\n── L\'accueil d\'un inconnu ouvre sur sa saison')
dire('la phrase dit ce que fait le produit',
  await page.getByRole('heading', { name: /Pose ta saison, sache ce qu’elle coûte/ })
    .waitFor().then(() => true, () => false))
await page.getByRole('button', { name: 'Poser ma saison' }).click()
await page.getByRole('heading', { name: /^Ma saison \d{4}$/ }).waitFor()
dire('l\'écran vide propose la première date',
  await page.getByText('Pose ta première date. Circuit et jour suffisent.').count() === 1)
dire('aucun total à zéro n\'est affiché', !(await texte('.plan')).includes('0 €'))
await shot('-vide')

const poser = async ({ circuit, date, jours, etat, prix, jusquau, ensuite, aCote }) => {
  await page.getByRole('button', { name: 'Ajouter une date' }).click()
  await page.getByLabel('Circuit').fill(circuit)
  await page.getByLabel('Premier jour').fill(date)
  if (jours) await page.getByRole('button', { name: `${jours} jours`, exact: true }).click()
  if (etat) await page.getByRole('button', { name: etat, exact: true }).click()
  if (prix) await page.getByLabel(/^Prix/).fill(prix)
  if (jusquau || aCote) {
    await page.getByRole('button', { name: /Tarif qui change/ }).click()
    if (jusquau) await page.getByLabel('Ce prix vaut jusqu’au').fill(jusquau)
    if (ensuite) await page.getByLabel(/^Après le/).fill(ensuite)
    if (aCote) await page.getByLabel(/^À côté/).fill(aCote)
  }
  await page.getByRole('button', { name: 'Poser cette date' }).click()
  await page.locator(`.plan-date[data-jour="${date}"]`).first().waitFor()
}

console.log('\n── Trois dates : un tarif qui change, deux jours, une sans prix')
await page.getByRole('button', { name: 'Ajouter une date' }).click()
dire('sans circuit ni jour, rien ne s\'enregistre',
  await page.getByRole('button', { name: 'Poser cette date' }).isDisabled())
await page.getByLabel('Circuit').fill('Nogaro')
await page.getByLabel('Premier jour').fill(jour(4, 10))
await page.getByLabel(/^Prix/).fill('cent trente')
dire('un montant illisible se dit et bloque',
  await page.getByText('Un montant s’écrit 135 ou 135,50.').count() === 1
  && await page.getByRole('button', { name: 'Poser cette date' }).isDisabled())
await page.getByRole('button', { name: 'Annuler' }).click()

await poser({ circuit: 'Nogaro', date: jour(4, 10), prix: '135', jusquau: jour(2, 26), ensuite: '160', aCote: '84' })
await poser({ circuit: 'Lédenon', date: jour(6, 5), jours: 2, etat: 'Retenue', prix: '299,50' })
await poser({ circuit: 'Pau-Arnos', date: jour(9, 18) })

let t = await texte('.plan')
dire('le total s\'annonce incomplet avant de se donner',
  t.indexOf('1 date sans prix') > 0 && t.indexOf('1 date sans prix') < t.indexOf('434,50 €'))
dire('quatre journées et leurs inscriptions', /4 journées/i.test(t) && t.includes('434,50 €'))
dire('l\'à-côté s\'ajoute et dit pour combien de dates', /noté pour 1 sur 3/i.test(t) && t.includes('518,50 €'))
dire('le tarif dit sa fin et la suite', t.includes('jusqu’au 26 février') && t.includes('160 €'))
// La case dit « 10 avr. », le nom accessible le dit en entier.
const case1 = (await page.locator('.plan-date .ligne-quand').first().textContent()).replace(/\s+/g, ' ').trim()
const nom1 = await page.locator('.plan-date button').first().getAttribute('aria-label')
dire('les dates se lisent en français', case1 === '10 avr.' && /10 avril/.test(nom1)
  && !/\d{4}-\d{2}-\d{2}/.test(t + nom1))
dire('l\'état est écrit en toutes lettres', /à l’étude/i.test(t) && /retenue/i.test(t))
dire('rien ne décompte ni ne pousse',
  !/plus que|dans \d+ jours|reste|dépêche|dernière chance|%/i.test(t))
await shot('')

console.log('\n── Un plafond, posé pour la saison regardée')
await page.getByRole('button', { name: 'Poser un plafond' }).click()
await page.getByLabel(`Plafond ${an}`).fill('3000')
await page.getByRole('button', { name: 'Poser ce plafond' }).click()
await page.getByText('3 000 €').waitFor()
t = await texte('.plan')
dire('le plafond se lit, sans soustraction ni jauge',
  /plafond \d{4} · 3 000 €/i.test(t) && !t.includes('2 565,50') && await page.locator('.plan .jauge').count() === 0)

console.log('\n── Un pack, jugé sur ses dates')
await page.getByRole('button', { name: 'Vérifier un pack' }).click()
await page.getByLabel('Prix du pack').fill('300')
await page.getByLabel('Journées comprises').fill('8')
const pack = await texte('[data-pack]')
dire('il dit ce que valent les dates et ce qui dépasse', /4 journées/.test(pack) || /3 journées/.test(pack))
console.log('      ', pack.replace(/\n+/g, ' / '))
await shot('-pack')
await page.getByRole('button', { name: 'Ma saison', exact: true }).click()

console.log('\n── « Réservée » : le carnet, la dépense, et un total qui ne bouge pas')
const avant = await texte('.plan-total')
await page.getByRole('button', { name: /5 juin.*Lédenon/ }).click()
await page.getByRole('button', { name: 'Réservée', exact: true }).click()
dire('ce qui sera écrit se lit avant d\'appuyer',
  /entre dans tes roulages/.test(await texte('.plan-fiche'))
  && (await texte('.plan-fiche')).includes('une dépense de 299,50 €'))
await shot('-reserver')
await page.getByRole('button', { name: 'Mettre au carnet' }).click()
await page.locator('.plan-dates').waitFor()
t = await texte('.plan-total')
dire('le total des inscriptions n\'a pas bougé', t.includes('434,50 €') && avant.includes('434,50 €'))
dire('la même date n\'est pas en double',
  await page.locator(`.plan-date[data-jour="${jour(6, 5)}"]`).count() === 1)

await page.reload({ waitUntil: 'load' }); await pret()
await page.locator('.time-card').waitFor()
await shot('-accueil')
const accueil = await texte('body')
dire('l\'accueil montre la prochaine journée réservée', /Lédenon/i.test(accueil) && /5 juin/i.test(accueil))
dire('l\'en-tête porte la saison de cette date', accueil.includes(`Saison ${an}`) || accueil.includes(`Ma saison ${an}`))
await page.getByRole('button', { name: 'Saison', exact: true }).click()
await page.locator('[data-roulage-id]').first().waitFor()
dire('deux jours font deux roulages', await page.locator('[data-roulage-id]').count() === 2)
dire('l\'onglet ouvre sur la saison de cette date',
  await page.getByRole('heading', { name: `Ma saison ${an}`, exact: true }).count() === 1)
await page.locator('.plan-dates').first().waitFor()
dire('le plan a survécu au rechargement', await page.locator('.plan-date').count() === 3)

console.log('\n── Corriger, puis retirer')
await page.getByRole('button', { name: /10 avril.*Nogaro/ }).click()
await page.getByLabel(/^Prix/).fill('139')
await page.getByRole('button', { name: 'Enregistrer' }).click()
await page.locator('.plan-dates').waitFor()
// L'écran relit la base après l'enregistrement : sous charge, le total suit la liste d'un instant.
await page.waitForFunction(() => /438,50/.test(document.querySelector('.plan-total')?.textContent ?? ''), null, { timeout: 5000 })
  .catch(() => {})
dire('la correction se voit au total', (await texte('.plan-total')).includes('438,50 €'))
await page.getByRole('button', { name: /18 septembre.*Pau-Arnos/ }).click()
await page.getByRole('button', { name: 'Retirer cette date du plan' }).click()
await page.locator('.plan-dates').waitFor()
await page.waitForFunction(() => document.querySelectorAll('.plan-date').length === 2)
dire('la date retirée a quitté le plan', !(await texte('.plan')).includes('Pau-Arnos'))
dire('et rien ne manque plus au total', !/sans prix/.test(await texte('.plan-total')))

console.log('\n── Ce qui sort : le lien et l\'agenda')
await page.getByRole('button', { name: 'Envoyer', exact: true }).click()
const envoi = await texte('.plan-fiche')
dire('le lien dit ce qu\'il ne porte pas', /ni ce que tu as payé, ni tes notes/.test(envoi))
await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
await page.getByRole('button', { name: 'Envoyer le lien' }).click()
await page.getByText('Lien copié.').waitFor()
const lien = await page.evaluate(() => navigator.clipboard.readText())
dire('le lien porte la saison dans l\'adresse, après le #', /\/saison#s=2\./.test(lien))
const dedans = inflateRawSync(Buffer.from(lien.split('#s=2.')[1], 'base64url')).toString('utf8')
dire('ni le prix payé, ni l\'à-côté n\'y sont', !dedans.includes('29950') && !dedans.includes('8400'))
await page.getByRole('button', { name: 'Ma saison', exact: true }).click()

await page.getByRole('button', { name: 'Mettre dans mon agenda' }).click()
await page.getByRole('checkbox', { name: /dernier jour de ce tarif/ }).click()
const [fichier] = await Promise.all([
  page.waitForEvent('download'), page.getByRole('button', { name: 'Prendre le fichier' }).click()])
const ics = (await import('node:fs')).readFileSync(await fichier.path(), 'utf8')
dire('l\'agenda porte les deux dates et la fin du tarif', (ics.match(/BEGIN:VEVENT/g) ?? []).length === 3)

const debord = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
dire('rien ne déborde sur 390 px', !debord)

if (erreurs.length) console.log('\n⚠ ERREURS\n' + erreurs.join('\n'))
await nav.close()
sortir(erreurs)
