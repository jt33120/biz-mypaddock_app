/**
 * LA FABRIQUE DE LIENS — un tableau de dates devient la page d'un organisateur
 * (FR-77, récit 27.3).
 *
 *   npm run prospection:lien -- dates.csv --nom "Club Exemple" --cle club-exemple \
 *     --site https://club-exemple.fr --domaine exemple.fr
 *
 * Le tableau a une ligne de titres. Trois colonnes suffisent, les autres aident :
 *
 *   date;jours;circuit;prix;prix_jusquau;prix_ensuite;lien
 *   10/04/2027;1;Nogaro;135;10/03/2027;160;https://club-exemple.fr/nogaro
 *
 * ⚠ LES DATES VIENNENT DU SITE DE L'ORGANISATEUR, jamais d'un annuaire qui les a
 * déjà rassemblées : recopier la base d'un autre n'est pas à nous.
 */
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { adresseSure, DATES_MAX, ecrireFragment, lireFragment } from '../../src/plan/lien.ts'
import { enCentimes, estUnJour } from '../../src/plan/ecrit.ts'
import { JOURS_MAX } from '../../src/plan/calcul.ts'

const COLONNES = ['date', 'jours', 'circuit', 'prix', 'prix_jusquau', 'prix_ensuite', 'lien']
const OBLIGATOIRES = ['date', 'circuit']

/** Une ligne de tableur, guillemets compris : « "Club, Nogaro";135 ». */
const decouper = (ligne, separateur) => {
  const cases = ['']
  let dedans = false
  for (let i = 0; i < ligne.length; i++) {
    const c = ligne[i]
    if (c === '"') { if (dedans && ligne[i + 1] === '"') { cases[cases.length - 1] += '"'; i++ } else dedans = !dedans }
    else if (c === separateur && !dedans) cases.push('')
    else cases[cases.length - 1] += c
  }
  return cases.map((c) => c.trim())
}

/** « 10/04/2027 » ou « 2027-04-10 ». `null` pour tout le reste, sans deviner. */
const enJour = (x) => {
  const m = x.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  const j = m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : x
  return estUnJour(j) ? j : null
}

/** Rend les dates, ou jette une erreur qui nomme la ligne. Une date fausse chez un
 *  organisateur se paie plus cher qu'un lien qui n'est pas parti. */
export const lireTableau = (contenu) => {
  const lignes = contenu.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim())
  if (lignes.length < 2) throw new Error('le tableau est vide')
  const separateur = [';', '\t', ','].find((s) => lignes[0].includes(s)) ?? ';'
  const titres = decouper(lignes[0], separateur).map((t) => t.toLowerCase())
  const inconnues = titres.filter((t) => !COLONNES.includes(t))
  if (inconnues.length) throw new Error(`colonne inconnue : ${inconnues.join(', ')}`)
  const manque = OBLIGATOIRES.filter((c) => !titres.includes(c))
  if (manque.length) throw new Error(`il manque la colonne : ${manque.join(', ')}`)

  return lignes.slice(1).map((ligne, i) => {
    const cases = decouper(ligne, separateur)
    const l = Object.fromEntries(titres.map((t, k) => [t, cases[k] ?? '']))
    const non = (quoi) => { throw new Error(`ligne ${i + 2} : ${quoi}`) }
    const jour = (nom) => !l[nom] ? null : enJour(l[nom]) ?? non(`${nom} illisible « ${l[nom]} »`)
    const montant = (nom) => {
      if (!l[nom]) return null
      return enCentimes(l[nom].replace(/€/g, '')) ?? non(`${nom} illisible « ${l[nom]} »`)
    }
    const jours = l.jours ? Number(l.jours) : 1
    if (!Number.isInteger(jours) || jours < 1 || jours > JOURS_MAX) non(`jours illisible « ${l.jours} »`)
    if (l.lien && !adresseSure(l.lien)) non(`le lien doit commencer par https « ${l.lien} »`)
    const d = {
      date: jour('date') ?? non('pas de date'), jours,
      circuit: l.circuit || non('pas de circuit'), organisateur: null,
      prixCentimes: montant('prix'), prixJusquau: jour('prix_jusquau'),
      prixEnsuiteCentimes: montant('prix_ensuite'), lien: l.lien ? adresseSure(l.lien) : null,
    }
    if (d.prixJusquau && d.prixCentimes == null) non('un tarif qui change sans tarif de départ')
    if (d.prixEnsuiteCentimes != null && !d.prixJusquau) non('un tarif d\'après sans date de bascule')
    return d
  }).sort((a, b) => a.date.localeCompare(b.date))
}

export const CLE = /^[a-z0-9][a-z0-9-]{0,39}$/

/** L'adresse finie. Elle est relue avant d'être rendue : ce qui sort s'ouvre sur
 *  exactement les journées entrées, ou ne sort pas. */
export const fabriquer = ({ dates, nom, cle, site, domaine, releveLe }) => {
  if (!CLE.test(cle ?? '')) throw new Error('la clé est un mot court en minuscules, sans accent : club-exemple')
  if (!nom?.trim()) throw new Error('il manque le nom de l\'organisateur')
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domaine ?? '')) throw new Error('le domaine s\'écrit sans https : exemple.fr')
  if (site && !adresseSure(site)) throw new Error('le site commence par https')
  if (!estUnJour(releveLe)) throw new Error('la date de relevé s\'écrit AAAA-MM-JJ')
  if (dates.length > DATES_MAX) throw new Error(`${dates.length} dates : un lien en porte ${DATES_MAX} au plus`)
  const annees = new Set(dates.map((d) => d.date.slice(0, 4)))
  if (annees.size !== 1) throw new Error(`les dates couvrent plusieurs années : ${[...annees].join(', ')}`)
  const saison = {
    genre: 'organisateur', nom: nom.trim(), annee: Number([...annees][0]), releveLe,
    site: site ? adresseSure(site) : null, dates,
  }
  const fragment = ecrireFragment(saison)
  const relue = lireFragment(fragment)
  if (!relue?.ok || JSON.stringify(relue.saison) !== JSON.stringify(saison))
    throw new Error('le lien relu ne rend pas exactement ce tableau : un nom trop long, ou un prix hors bornes')
  return `https://${domaine}/saison?de=${cle}&quoi=calendrier#${fragment}`
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { values: v, positionals: [fichier] } = parseArgs({ allowPositionals: true, options: {
      nom: { type: 'string' }, cle: { type: 'string' }, site: { type: 'string' },
      domaine: { type: 'string' }, releve: { type: 'string' },
    } })
    if (!fichier) throw new Error('il manque le fichier de dates')
    const releveLe = v.releve ?? new Date().toLocaleDateString('fr-CA')
    const dates = lireTableau(readFileSync(fichier, 'utf8'))
    const lien = fabriquer({ dates, nom: v.nom, cle: v.cle, site: v.site, domaine: v.domaine, releveLe })
    const passees = dates.filter((d) => d.date < releveLe).length
    const sansPrix = dates.filter((d) => d.prixCentimes == null).length
    console.error(`${dates.length} dates, relevées le ${releveLe}`
      + (sansPrix ? ` · ${sansPrix} sans prix` : '') + (passees ? ` · ⚠ ${passees} déjà passées` : ''))
    console.log(lien)
  } catch (e) { console.error(`✗ ${e.message}`); process.exit(1) }
}
