// LE ROULAGE À VENIR — épique 17, récits 17.1 et 17.2.
//
// Cet essai suit LE GESTE RÉEL DE JULIAN, dans son ordre : « je veux saisir ma
// journée du 12 septembre à Pau-Arnos, sans organisateur, et qu'un tap dessus
// ouvre ce qui la prépare ».
//
// ⚠ CE N'EST PAS UNE FONCTIONNALITÉ QUI MANQUAIT, C'EST UN CHEMIN QUI MENTAIT.
// Les quatre morceaux existaient : la date future s'accepte, l'accueil sait dire
// « Prochain roulage · dans N jours », « Avant d'y aller » se dérive, le
// chargement est livré. Et pourtant :
//
//   · après validation, l'application enchaînait sur « Meilleur tour de la
//     session » — elle demandait le chrono d'une journée qui n'a pas eu lieu ;
//   · le tap sur le bloc de l'accueil ouvrait le BILAN : « Meilleur tour du
//     jour — », « Sessions 0 », le bloc des chutes, et « Saisir une session »
//     en bouton primaire pleine largeur ;
//   · l'accueil comptait « 6 roulages » pour 5 vécus, et le bilan de saison
//     annonçait la journée « sans chrono » — un trou qui n'en est pas un.
//
// ⚠ ET IL VÉRIFIE AUSSI CE QUI NE DOIT PAS SE FERMER. « On change ce qui est
// PROPOSÉ EN PREMIER, on ne ferme aucune porte » : le chemin vers la saisie
// d'une session existe encore sur l'écran de la journée, et la journée à venir
// reste dans la liste des roulages, où elle se corrige et se retire.
import { chromium } from 'playwright-core'
import { ouvrirTousLesPlis } from './plis.mjs'

const nav = await chromium.launch({
  executablePath: process.env.CHROME
    ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
})
const page = await nav.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
const erreurs = []
page.on('console', m => { if (m.type() === 'error') erreurs.push('console: ' + m.text()) })
page.on('pageerror', e => erreurs.push('pageerror: ' + e.message))
const pret = () => page.waitForFunction(
  () => !document.body.textContent.includes('chargement…'), null, { timeout: 60_000 })

const manques = []
const verifier = (titre, vrai, detail = '') => {
  console.log(`${vrai ? '  ok ' : '  ÉCHEC '} ${titre}${detail ? ' — ' + detail : ''}`)
  if (!vrai) manques.push(titre)
}
const texte = async (sel) => (await page.textContent(sel)).replace(/\s+/g, ' ')
const onglet = n => page.click(`nav.barre .onglet:has-text("${n}")`)

// ⚠ LES DATES SONT RELATIVES, JAMAIS ÉCRITES. Un « 2026-09-12 » en dur fait un
// essai qui passe au vert le 11 septembre et rouge le 13 — c'est-à-dire un
// essai qui ment sur ce qu'il éprouve, ce qui est pire qu'un essai absent.
const jour = (d) => { const t = new Date(); t.setDate(t.getDate() + d); return t.toISOString().slice(0, 10) }

await page.goto('http://localhost:4173', { waitUntil: 'networkidle' })
await pret()

// ── LA SAISON DE JULIAN : quatre journées vécues, avec leurs chronos.
await onglet('Garage')
await page.click('text=Reprendre la CBR 83')
await page.waitForSelector('.garage-titre', { timeout: 20_000 })
await page.click('text=Reprendre la saison 2026 · Pau-Arnos')
await page.waitForTimeout(1500)

// Ce que le garage compte AVANT la journée annoncée. La saison de démonstration
// sème elle-même un roulage futur : on part donc du nombre observé, et c'est ce
// nombre qui ne doit pas bouger.
// ⚠ LE CHIFFRE SE LIT DANS LE DOM, PAS DANS LE TEXTE APLATI. L'étiquette et sa
// valeur sont deux nœuds collés — « roulages4 » une fois les espaces réduits —
// et une expression régulière sur ce texte-là rend `NaN` sans que rien ne
// paraisse faux. Un essai qui compare `NaN` à `NaN` est un essai muet.
const compterRoulages = () => page.$$eval('.garage .chiffres > div', (l) => {
  const d = l.find((x) => x.querySelector('.et')?.textContent.trim() === 'roulages')
  return d ? Number(d.querySelector('.va').textContent.trim()) : NaN
})
await page.waitForSelector('.garage .chiffres', { timeout: 20_000 })
const roulagesAvant = await compterRoulages()
verifier('le garage compte quelque chose avant', Number.isFinite(roulagesAvant),
  `${roulagesAvant} roulage(s)`)

// ── ① SAISIR UNE JOURNÉE À VENIR NE DEMANDE PAS DE CHRONO.
await onglet('Accueil')
await page.click('text=Saisir un roulage')
await page.fill('.champ[placeholder="Pau-Arnos"]', 'Pau-Arnos')
await page.fill('input[type=date]', jour(18))
await page.click('text=Continuer')
// ⚠ ON ATTEND L'UN **OU** L'AUTRE, JAMAIS SEULEMENT CE QU'ON ESPÈRE. Un
// `waitForSelector('.journee-page')` seul fait mourir l'essai sur un Timeout de
// Playwright quand le défaut est présent : il échoue bien, mais en cachant les
// vingt vérifications suivantes derrière une trace de pile. Un banc doit dire CE
// QUI ne va pas, pas seulement tomber — la même clause que `fumee-preparation`.
await page.waitForFunction(
  () => !!document.querySelector('.journee-page') || !!document.querySelector('.molettes'),
  null, { timeout: 30_000 })
const prepare = await page.isVisible('.journee-page')

verifier('① la validation n\'ouvre PAS les molettes du chrono',
  prepare && !await page.isVisible('.molettes'),
  prepare ? '' : 'elle a ouvert « Meilleur tour de la session »')

// ⚠ ON ATTEND LE CONTENU, PAS L'ÉLÉMENT — même classe de défaut que la course
// de `fumee-coffre`, corrigée hier. `.journee-page` PARAÎT avant que ses deux
// listes aient répondu : la capture qui suivait immédiatement l'apparition du
// sélecteur ne tenait que l'état d'attente de la préparation, à chaque
// exécution, et toutes les vérifications par la négative écrites plus bas
// portaient donc sur une page encore vide. Elles ne pouvaient plus rougir — et
// une garde qu'on croit tenue et qui ne tient pas est pire qu'une garde absente.
//
// La condition n'est pas « l'élément existe » mais « la liste a répondu » :
// `data-etat` porte, dans le DOM, la distinction que l'écran fait entre « je ne
// sais pas encore » et « il n'y a rien » (src/ecrans/Preparation.tsx).
//
// ⚠ ET CE N'EST PAS CETTE ATTENTE QUI GARDE `data-etat`, ÉPROUVÉ : en remettant
// l'affirmation trop tôt — les deux sorties marquées « su » — le banc est resté
// VERT trois fois sur trois, parce que la seconde moitié de la condition, le
// bloc du chargement, laisse à la requête le temps de répondre. Ce qui garde
// cette moitié-là est l'essai unitaire « la préparation ne dit pas “rien” avant
// de savoir ». Ce que l'attente garde, elle, est éprouvé plus bas.
if (prepare) await page.waitForFunction(() => {
  const p = document.querySelector('.journee-page .preparation')
  const c = document.querySelector('.journee-page .checklist, .journee-page .chargement-vide')
  return !!p && p.getAttribute('data-etat') === 'su' && !!c
}, null, { timeout: 30_000 })

const fiche = await texte(prepare ? '.journee-page' : '.ecran')
verifier('   ni « Meilleur tour de la session »',
  !fiche.includes('Meilleur tour de la session'), fiche.slice(0, 120))
verifier('   l\'écran nomme la journée', fiche.includes('Pau-Arnos'), fiche.slice(0, 120))
verifier('   et il dit QUAND, sans échéance',
  /dans \d+ jours/.test(fiche) && !/reste|plus que|encore/i.test(fiche), fiche.slice(0, 160))
// ⚠ CELLE-CI DONNE DES DENTS À L'ATTENTE CI-DESSUS, et c'est sa seule raison
// d'être. « L'engagement » est dérivé d'une requête : sur une journée neuve
// aucune dépense d'engagement n'est saisie, donc la ligne EXISTE toujours — et
// elle n'arrive qu'après la réponse. ÉPROUVÉ : en remettant la capture juste
// après l'apparition du sélecteur, elle rougit trois fois sur trois. Sans elle,
// les quatre vérifications qui lisent `fiche` ne prouvaient plus rien.
verifier('   la préparation a RÉPONDU avant qu\'on lise la page',
  fiche.includes("L'engagement"), fiche.slice(0, 200))

// ── ② IL PORTE CE QUI PRÉPARE — les deux listes, réunies et non mélangées.
verifier('② « Avant d\'y aller » est là', await page.isVisible('.journee-page .preparation'))
// Le chargement vide est replié depuis le lot 3 : son en-tête le dit, et ce
// qu'il contient s'ouvre. On ouvre AVANT d'affirmer, jamais dans l'affirmation.
await ouvrirTousLesPlis(page)
verifier('   et le chargement aussi',
  await page.isVisible('text=Préparer le chargement')
  || await page.isVisible('.journee-page .checklist'))
verifier('   son bouton primaire ajoute une chose à faire',
  await page.isVisible('.journee-page .ajout-tache .bouton:not(.secondaire)'))

// ── ③ AUCUN POST-MORTEM CHRONOMÉTRIQUE. C'est une absence : elle se vérifie
//    par la négative. Ce qui est visé, ce sont les mots du BILAN — le meilleur
//    tour, le compte de sessions, la chute réclamée — jamais les gestes du jour.
for (const mot of ['Meilleur tour du jour', 'Sessions', 'Déclarer une chute']) {
  verifier(`③ aucun « ${mot} »`, !fiche.includes(mot))
}
verifier('   aucun compteur de progression',
  !/\d+\s*(sur|\/)\s*\d+/.test(fiche), fiche.slice(0, 160))

// ── ④ RIEN N'EST FERMÉ — ET C'EST LA MOITIÉ QUI MANQUAIT.
//
// « On change ce qui est PROPOSÉ EN PREMIER, on ne ferme aucune porte » : le
// banc ne vérifiait que la première moitié. Sur une journée datée du JOUR MÊME
// c'est cet écran-ci qui s'ouvre — le pilote est au paddock — et il retirait en
// silence six chemins que le bilan portait. Ce sont exactement les gestes du
// jour même : on photographie, on déclare, on chute, on paie.
//
// ⚠ « Voir le récapitulatif » VIENT DE SORTIR DE LA LISTE DES ABSENCES
// CI-DESSUS. Il y figurait, et c'était une erreur de conception recopiée dans
// le banc : un récapitulatif se compose de ce qui existe, et une journée sans
// chrono a ses photos et ses gestes à montrer.
//
// ⚠ ET QUATRE D'ENTRE ELLES ATTENDENT LE JOUR DIT — FR-80, 25 décembre 2026.
// « As-tu chuté ? » dix-huit jours avant la journée est une question absurde, et
// un inconnu qui découvre le produit en décembre n'y lit que ça. Le défaut que
// l'épique 17 a corrigé, lui, était de les perdre AU PADDOCK : la section ⑧, tout
// en bas, rejoue donc la même liste sur une journée datée d'AUJOURD'HUI.
const DE_TOUT_TEMPS = [
  ['les photos', '.journee-page .grille-album, .journee-page label.bouton:has-text("Ajouter des photos")'],
  ['« Déclarer un geste »', '.journee-page .lien:has-text("Déclarer un geste")'],
  ['ce que la journée a coûté', '.journee-page .libelle:has-text("Ce que la journée a coûté")'],
  ['« Ajouter une dépense »', '.journee-page :has-text("Ajouter une dépense")'],
]
const DU_JOUR_DIT = [
  ['« Saisir une session »', '.journee-page .lien:has-text("Saisir une session")'],
  ['« Documenter un crash »', '.journee-page .lien:has-text("Documenter un crash")'],
  ['« Voir le récapitulatif »', '.journee-page .bouton:has-text("Voir le récapitulatif")'],
  ['l\'interrupteur de visibilité', '.journee-page .lien:has-text("ton chrono de ce jour")'],
]
for (const [quoi, ou] of DE_TOUT_TEMPS)
  verifier(`④ ${quoi} · la porte est ouverte`, await page.isVisible(ou))
for (const [quoi, ou] of DU_JOUR_DIT)
  verifier(`   ${quoi} · n'interroge pas avant le jour`, !await page.isVisible(ou))

// ── ④bis DEUX OBJECTIFS ET DEUX COCHES RESTENT DEUX ÉCRITURES ─────────────
verifier('④bis le titre est Objectif',
  (await page.textContent('.objectifs > h2')).trim() === 'Objectif')
await page.click('.objectifs .lien:has-text("Ajouter un objectif")')
await page.fill('.objectifs input[placeholder="Autre chose"]', 'Travailler la sortie')
await page.click('.objectifs .bouton:has-text("Ajouter")')
await page.fill('.objectifs input[placeholder="Autre chose"]', 'Relâcher les épaules')
await page.click('.objectifs .bouton:has-text("Ajouter")')
await page.waitForFunction(() => {
  const t = document.querySelector('.objectifs')?.textContent ?? ''
  return t.includes('Travailler la sortie') && t.includes('Relâcher les épaules')
    && !/enregistrement…/i.test(t)
}, null, { timeout: 20_000 })
verifier('   deux ajouts rapprochés restent visibles',
  await page.$$eval('.objectifs .ligne-atelier .texte', (n) => n.length) === 2)
for (const largeur of [375, 390, 430]) {
  await page.setViewportSize({ width: largeur, height: 844 })
  const cible = await page.locator('.objectifs .ligne-atelier .lien.destructif').first()
    .boundingBox()
  verifier(`   retrait objectif · cible tactile à ${largeur}px`,
    !!cible && cible.width >= 44 && cible.height >= 44,
    cible ? `${Math.round(cible.width)}×${Math.round(cible.height)}` : 'absente')
}
await page.setViewportSize({ width: 390, height: 844 })

if (await page.isVisible('text=Préparer le chargement')) {
  await page.click('text=Préparer le chargement')
  await page.waitForSelector('.checklist', { timeout: 20_000 })
}
if ((await page.getAttribute('.checklist .atelier-tete', 'aria-expanded')) !== 'true')
  await page.click('.checklist .atelier-tete')
const urlAvantCoches = page.url()
await page.click('.checklist .coche:has-text("Casque")')
await page.click('.checklist .coche:has-text("Gants")')
verifier('   deux coches répondent immédiatement',
  (await texte('.checklist .atelier-tete')).includes('2 chargés'))
verifier('   la checklist reste ouverte et la route ne bouge pas',
  (await page.getAttribute('.checklist .atelier-tete', 'aria-expanded')) === 'true'
  && page.url() === urlAvantCoches)
await page.waitForFunction(() => {
  const entete = document.querySelector('.checklist .atelier-tete')?.textContent ?? ''
  return entete.includes('2 chargés') && !/enregistrement…/i.test(entete)
}, null, { timeout: 20_000 })

await page.reload({ waitUntil: 'networkidle' })
await pret()
await onglet('Saison')
await page.click(`.ligne-glissante[data-jour="${jour(18)}"] .glissable >> nth=0`)
await page.waitForSelector('.journee-page', { timeout: 20_000 })
/* ⚠ LE CADRE ARRIVE AVANT SES DONNÉES — corrigé le 3 septembre 2026, après une
   demi-douzaine de rouges dans cette seule zone. `.journee-page` existe dès que
   React rend l'écran ; les objectifs et la checklist, eux, viennent d'une
   lecture PowerSync qui part APRÈS le montage. Lire dans la foulée du sélecteur,
   c'est lire une page vraie mais pas encore remplie — et cet essai rougissait
   donc sous la charge du banc complet en restant vert seul, ce qui est la pire
   forme de rouge : celle qu'on finit par ignorer.
   L'attente est TOLÉRANTE et ne remplace pas l'assertion : si la donnée ne
   revient jamais, on veut une vérification rouge avec son détail, pas une
   exception qui empêche les suivantes de tourner. */
await page.waitForFunction(() => {
  const t = document.querySelector('.journee-page')?.textContent ?? ''
  return t.includes('Travailler la sortie') && t.includes('Relâcher les épaules')
}, null, { timeout: 20_000 }).catch(() => {})
const apresRecharge = await texte('.journee-page')
verifier('   objectifs et coches persistent après rechargement',
  apresRecharge.includes('Travailler la sortie')
  && apresRecharge.includes('Relâcher les épaules')
  && (await texte('.checklist .atelier-tete')).includes('2 chargés'),
  `${apresRecharge.includes('Travailler la sortie')}/${apresRecharge.includes('Relâcher les épaules')}`
    + ` · ${await texte('.checklist .atelier-tete')}`)

const retraitObjectif = page.locator(
  '.objectifs .ligne-atelier:has-text("Travailler la sortie") .lien.destructif')
await retraitObjectif.focus()
await retraitObjectif.press('Enter')
await page.waitForFunction(() => {
  const t = document.querySelector('.objectifs')?.textContent ?? ''
  return !t.includes('Travailler la sortie') && t.includes('Relâcher les épaules')
}, null, { timeout: 20_000 })
await page.reload({ waitUntil: 'networkidle' })
await pret()
await onglet('Saison')
await page.click(`.ligne-glissante[data-jour="${jour(18)}"] .glissable >> nth=0`)
await page.waitForSelector('.journee-page', { timeout: 20_000 })
// Même course qu'au-dessus : on attend que l'objectif RESTANT soit revenu de la
// base avant de conclure que l'autre est bien parti. Sans ça, « les deux sont
// absents » se lit comme « le retrait a trop retiré ».
await page.waitForFunction(() => {
  const t = document.querySelector('.objectifs')?.textContent ?? ''
  return t.includes('Relâcher les épaules')
}, null, { timeout: 20_000 }).catch(() => {})
const apresRetrait = await texte('.objectifs')
verifier('   retirer un objectif ne retire pas l\'autre',
  !apresRetrait.includes('Travailler la sortie') && apresRetrait.includes('Relâcher les épaules'))

// ── ⑤ ELLE EST À L'ACCUEIL, ET LE TAP OUVRE CE QUI LA PRÉPARE.
await onglet('Accueil')
await page.waitForSelector('.entete-accueil:has-text("Prochain roulage")', { timeout: 20_000 })
const accueil = await texte('.ecran')
verifier('⑤ elle prend la tête de l\'accueil',
  accueil.includes('Prochain roulage') && /dans \d+ jours/.test(accueil), accueil.slice(0, 140))
// Le compte se lit sur la plaque, et il ÉNONCE : « 18 / jours avant », jamais « plus que ».
verifier('   la plaque porte le même compte, en gros',
  (await texte('.entete-accueil .plaque')).trim() === '18'
  && (await texte('.entete-accueil .plaque-mot')).trim() === 'jours avant')

await page.click('.entete-accueil .time-card')
await page.waitForTimeout(900)
verifier('   le tap ouvre la préparation, pas le bilan',
  await page.isVisible('.journee-page') && !await page.isVisible('text=Meilleur tour du jour'))

// ── ⑥ ET LE MÊME TAP DEPUIS LA LISTE DES ROULAGES. Deux chemins vers la même
//    journée ne peuvent pas ouvrir deux écrans différents.
await onglet('Saison')
await page.waitForSelector('.ligne-glissante', { timeout: 20_000 })
const liste = await texte('.ecran')
verifier('⑥ la journée à venir RESTE dans la liste — elle est saisie, elle compte',
  await page.locator(`.ligne-glissante[data-jour="${jour(18)}"]`).count() >= 1, liste.slice(0, 200))
// Une date se lit, elle ne se décode pas (FR-81) : plus aucune ne sort en ISO.
verifier('   et ses dates se lisent en français',
  !/\d{4}-\d{2}-\d{2}/.test(liste)
  // La case dit le jour et le mois, la ligne dit le jour de la semaine.
  && (await page.$$eval('.ligne-quand', (n) => n.map((x) => x.textContent.replace(/\s+/g, ' ').trim())))
    .every((q) => /^\d{1,2}(-\d{1,2})? (janv\.|févr\.|mars|avr\.|mai|juin|juil\.|août|sept\.|oct\.|nov\.|déc\.)( \d{4})?$/.test(q))
  && (await page.$$eval('.ligne-etat', (n) => n.map((x) => x.textContent.trim())))
    .every((e) => /^(lun|mar|mer|jeu|ven|sam|dim)\./.test(e)),
  liste.match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? '')
const sections = await page.$$eval('.groupe-roulages', (groupes) => groupes.map((g) => ({
  titre: g.querySelector('h2')?.textContent.trim(),
  reference: g.getAttribute('aria-labelledby'),
  titreId: g.querySelector('h2')?.id,
  ids: [...g.querySelectorAll('[data-roulage-id]')].map((n) => n.getAttribute('data-roulage-id')),
  dates: [...g.querySelectorAll('.ligne-glissante')].map((n) => n.dataset.jour),
})))
/* ⚠ UNE SECTION VIDE NE SE REND PLUS — lot 3, 2 septembre 2026. « Aujourd'hui ·
   Aucun roulage aujourd'hui » coûtait 65 px pour ne rien dire, tous les jours
   sauf onze par an. Ce qui est vérifié n'a pas changé de NATURE : les sections
   présentes restent distinctes et dans l'ordre du produit. C'est donc une
   SOUS-SUITE de l'ordre canonique qu'on exige, pas la liste entière — écrire
   ["À venir", "Passés"] en dur ferait rougir cet essai le jour où le banc
   tourne un jour de roulage, sur un produit parfaitement juste. */
const ORDRE = ["Aujourd'hui", 'À venir', 'Déjà roulé']
const sousSuite = (vus, ordre) => {
  let i = 0
  for (const v of vus) { i = ordre.indexOf(v, i); if (i < 0) return false; i += 1 }
  return true
}
const IDENTIFIANT = {
  "Aujourd'hui": 'roulages-aujourdhui', 'À venir': 'roulages-a-venir', 'Déjà roulé': 'roulages-passes',
}
verifier('   les sections rendues sont distinctes et dans le bon ordre',
  sections.length > 0 && new Set(sections.map((s) => s.titre)).size === sections.length
    && sousSuite(sections.map((s) => s.titre), ORDRE),
  sections.map((s) => s.titre).join(' · '))
verifier('   chaque section référence son titre par un identifiant stable',
  sections.every((s) => s.reference === IDENTIFIANT[s.titre] && s.reference === s.titreId),
  JSON.stringify(sections.map((s) => [s.reference, s.titreId])))
const futur = sections.find((s) => s.titre === 'À venir')
const passes = sections.find((s) => s.titre === 'Déjà roulé')
verifier('   à venir monte, passés descend',
  JSON.stringify(futur?.dates) === JSON.stringify([...(futur?.dates ?? [])].sort())
    && JSON.stringify(passes?.dates) === JSON.stringify([...(passes?.dates ?? [])].sort().reverse()),
  JSON.stringify(sections.map((s) => [s.titre, s.dates])))
const ids = sections.flatMap((s) => s.ids)
verifier('   chaque carte vit dans une seule section',
  ids.length === new Set(ids).size, `${ids.length} cartes · ${new Set(ids).size} identifiants`)
// ⚠ ON VISE LA JOURNÉE QU'ON VIENT DE SAISIR, PAS LE PREMIER BLOC. `nth=0`
// tapait sur le roulage semé par la démonstration — septembre, Pau-Arnos lui
// aussi — et la vérification passait donc quel que soit le résultat : elle
// ouvrait une autre journée à venir, qui ouvre le même écran pour d'autres
// raisons. La date est le seul trait qui sépare les deux, et c'est elle qu'on
// vise ; la vérification lit ensuite l'écart, qui n'appartient qu'à celle-ci.
const carteFuture = page.locator(`.ligne-glissante[data-jour="${jour(18)}"] .glissable`).first()
await carteFuture.focus()
await carteFuture.press('Enter')
await page.waitForSelector('.journee-page', { timeout: 20_000 })
const ouverte = await texte('.journee-page')
verifier('   et le tap y ouvre le même écran, sur LA journée tapée',
  /dans 18 jours/.test(ouverte) && ouverte.includes('Pau-Arnos'), ouverte.slice(0, 160))

// ── ⑦ AUCUN COMPTEUR DE JOURNÉES VÉCUES NE L'INCLUT.
await onglet('Garage')
await page.waitForSelector('.garage .chiffres[data-charge="1"]', { timeout: 20_000 })
const roulagesApres = await compterRoulages()
verifier('⑦ le garage ne compte pas la journée annoncée',
  Number.isFinite(roulagesApres) && roulagesApres === roulagesAvant,
  `${roulagesAvant} → ${roulagesApres}`)

await onglet('Saison')
await page.waitForSelector('.saison', { timeout: 20_000 })
// ⚠ LE BILAN DE SAISON EST REPLIÉ PAR DÉFAUT depuis le lot 3 : il pesait 637 px
// sur 759 utiles, avant même que la liste commence. Ce qu'il dit n'a pas changé,
// l'endroit où on le lit non plus — il faut seulement l'ouvrir. La complétude,
// elle, reste dans l'en-tête plié (FR-55) : c'est la seule chose qu'on lise sans
// ce tap, et c'est voulu.
const ouvrirLeBilan = async () => {
  const tete = page.locator('.saison .atelier-tete')
  await tete.waitFor({ state: 'visible', timeout: 20_000 })
  if (await tete.getAttribute('aria-expanded') === 'false') await tete.click()
  await page.waitForSelector('.saison .chiffres-saison', { timeout: 20_000 })
}
await ouvrirLeBilan()
const saison = await texte('.saison')
verifier('   le bilan de saison non plus',
  !/sans chrono/.test(saison), saison.slice(0, 200))
// Les bornes de la saison sont « du premier au dernier roulage SAISI » — elles
// ne peuvent pas aller chercher une date où le pilote n'est pas encore allé.
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août',
  'septembre', 'octobre', 'novembre', 'décembre']
const [, leJour, leMois] = saison.match(/ au (\d+)(?:er)? (\S+?),/) ?? []
// L'année est celle du titre : en juillet, le dernier bilan est celui de l'an passé.
const [anneeDuBilan] = saison.match(/20\d\d/) ?? [jour(0).slice(0, 4)]
const au = `${anneeDuBilan}-${String(MOIS.indexOf(leMois) + 1).padStart(2, '0')}-${String(leJour).padStart(2, '0')}`
verifier('   et sa dernière borne n\'est pas une date à venir',
  MOIS.includes(leMois) && au <= jour(0), `${au} · ${saison.match(/Du .{0,60}/)?.[0]}`)

// ── ⑧ LE JOUR DIT, TOUT EST LÀ. Au paddock, sans une session encore : c'est
//    l'écran de préparation qui s'ouvre, et il doit porter les huit portes.
await onglet('Accueil')
await page.click('text=Saisir un roulage')
await page.fill('.champ[placeholder="Pau-Arnos"]', 'Lédenon')
await page.fill('input[type=date]', jour(0))
await page.click('text=Continuer')
await page.waitForSelector('.journee-page, .molettes', { timeout: 20_000 })
if (await page.isVisible('.molettes')) {
  // Une journée du jour même ouvre d'abord le chrono : on revient à la liste.
  await onglet('Saison')
  await page.click(`.ligne-glissante[data-jour="${jour(0)}"] .glissable >> nth=0`)
  await page.waitForSelector('.journee-page', { timeout: 20_000 })
}
await page.locator(DU_JOUR_DIT[0][1]).waitFor({ timeout: 10_000 }).catch(() => {})
await ouvrirTousLesPlis(page)
for (const [quoi, ou] of [...DE_TOUT_TEMPS, ...DU_JOUR_DIT])
  verifier(`⑧ le jour même, ${quoi} · la porte est ouverte`,
    await page.locator(ou).first().waitFor({ timeout: 5_000 }).then(() => true, () => false))

await page.screenshot({ path: process.argv[2] ?? '/tmp/a-venir.png', fullPage: true })
verifier('aucune erreur de console', erreurs.length === 0, erreurs.join(' | '))
await nav.close()

if (manques.length) {
  console.error(`\n✗ ${manques.length} vérification(s) en échec :\n  · ${manques.join('\n  · ')}`)
  process.exit(1)
}
console.log('\n✓ une journée annoncée est un projet : elle ne se compte pas, et le tap la prépare')
