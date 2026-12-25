import type { PowerSyncDatabase } from '@powersync/web'
import {
  ETATS, JOURS_MAX, montantDe, prixAu, reunir, totaliser,
  type DatePlan, type Entree, type Etat, type JourneeDuCarnet, type Totaux,
} from '../plan/calcul'
import { ajouterJours, anneeAPreparer, anneeDe, aplati, joursDe } from '../plan/ecrit'
import { PLAN_SYNCHRONISE } from '../product'
import { budgetDeclare, creerDepense, creerRoulage } from './depot'
import { nouvelId } from './ids'
import { marquerSaisie } from './mesures'
import { A_EU_LIEU, TOUTES_JOURNEES } from './vecu'

/**
 * LE PLAN DE SAISON, CÔTÉ DONNÉES — épique 24.
 *
 * Ce fichier lit et écrit ; il ne calcule rien. Le prix du jour, le total et le
 * pack vivent dans `src/plan/`, que la page publique appelle aussi (AD-23).
 *
 * ⚠ UNE DATE VIT À UN SEUL ENDROIT À LA FOIS (AD-21). Le plan porte des projets,
 * `roulage` porte des journées, et c'est LE JOUR qui les relie — aucune clé
 * étrangère. Dès qu'une journée existe au carnet, c'est elle qui fait foi.
 */

/** ⚠ UNE SEULE CONSTANTE DÉCIDE DE LA TABLE (AD-22), et elle suit la porte de
 *  `product.ts`. Écrire dans la table synchronisée tant que le serveur ne la
 *  connaît pas arrêterait toute la file d'envoi. */
const TABLE = PLAN_SYNCHRONISE ? 'plan_journee' : 'plan_journee_local'

/** Ce qu'une date porte en base. `vient_de` dit par où elle est entrée. */
type Ligne = {
  id: string; date_jour: string; jours: number | null; circuit_nom: string
  organisateur_nom: string | null; etat: string | null
  prix_centimes: number | null; prix_jusquau: string | null
  prix_ensuite_centimes: number | null; a_cote_centimes: number | null
  lien: string | null; note: string | null; vient_de: string | null
}

const COLONNES = ['date_jour', 'jours', 'circuit_nom', 'organisateur_nom', 'etat', 'prix_centimes',
  'prix_jusquau', 'prix_ensuite_centimes', 'a_cote_centimes', 'lien', 'note', 'vient_de'] as const

const lue = (l: Ligne): DatePlan => ({
  id: l.id, date: l.date_jour, jours: Math.min(JOURS_MAX, Math.max(1, l.jours ?? 1)),
  circuit: l.circuit_nom, organisateur: l.organisateur_nom,
  etat: ETATS.includes(l.etat as Etat) ? l.etat as Etat : 'etude',
  prixCentimes: l.prix_centimes, prixJusquau: l.prix_jusquau,
  prixEnsuiteCentimes: l.prix_ensuite_centimes, aCoteCentimes: l.a_cote_centimes,
  lien: l.lien, note: l.note,
})

export type SaisieDate = Omit<DatePlan, 'id'>

/** Un tarif suivant sans date de fin, ou une date de fin sans tarif, ne veut
 *  rien dire : on ne garde pas une moitié de prix. */
const propre = (d: SaisieDate): SaisieDate => ({
  ...d,
  circuit: d.circuit.trim(),
  jours: Math.min(JOURS_MAX, Math.max(1, d.jours)),
  prixJusquau: d.prixCentimes == null ? null : d.prixJusquau,
  prixEnsuiteCentimes: d.prixCentimes == null || !d.prixJusquau ? null : d.prixEnsuiteCentimes,
})

const valeursDe = (d: SaisieDate, vientDe: string | null): (string | number | null)[] => [
  d.date, d.jours, d.circuit, d.organisateur, d.etat, d.prixCentimes, d.prixJusquau,
  d.prixEnsuiteCentimes, d.aCoteCentimes, d.lien, d.note, vientDe,
]

const INSERER = (table: string) =>
  `INSERT INTO ${table} (id, ${COLONNES.join(', ')})
   VALUES (${['id', ...COLONNES].map(() => '?').join(', ')})`

/* ─── LIRE ─────────────────────────────────────────────────────────────────── */

const bornesDe = (annee: number) => [`${annee}-01-01`, `${annee}-12-31`]

export const lireDates = async (db: PowerSyncDatabase, annee: number): Promise<DatePlan[]> =>
  (await db.getAll<Ligne>(
    `SELECT * FROM ${TABLE} WHERE date_jour >= ? AND date_jour <= ? ORDER BY date_jour, id`,
    bornesDe(annee))).map(lue)

export const lireDate = async (db: PowerSyncDatabase, id: string): Promise<DatePlan | null> => {
  const l = await db.getAll<Ligne>(`SELECT * FROM ${TABLE} WHERE id = ?`, [id])
  return l[0] ? lue(l[0]) : null
}

/** Les journées du carnet, avec ce qu'elles ont coûté en deux morceaux. Le plan
 *  les veut TOUTES : celles à venir sont justement celles qu'on vient de réserver. */
export const lireJournees = (db: PowerSyncDatabase, annee: number): Promise<JourneeDuCarnet[]> =>
  db.getAll<JourneeDuCarnet>(
    `SELECT r.id, r.date_jour AS date, coalesce(r.circuit_nom, '') AS circuit,
            (SELECT sum(d.montant_centimes) FROM depense d
              WHERE d.cible = 'roulage' AND d.roulage_id = r.id
                AND d.poste = 'engagement') AS engagementCentimes,
            (SELECT sum(d.montant_centimes) FROM depense d
              WHERE d.cible = 'roulage' AND d.roulage_id = r.id
                AND coalesce(d.poste, '') <> 'engagement') AS autresCentimes
       FROM roulage r ${TOUTES_JOURNEES}
      WHERE r.date_jour >= ? AND r.date_jour <= ?
      ORDER BY r.date_jour, r.id`, bornesDe(annee))

export type SaisonDuPlan = {
  annee: number; entrees: Entree[]; totaux: Totaux; plafondCentimes: number | null
}

export const lireSaison = async (
  db: PowerSyncDatabase, annee: number, jour: string,
): Promise<SaisonDuPlan> => {
  const entrees = reunir(await lireDates(db, annee), await lireJournees(db, annee), jour)
  return {
    annee, entrees, totaux: totaliser(entrees), plafondCentimes: await budgetDeclare(db, annee),
  }
}

/**
 * LA SAISON QU'ON AFFICHE — FR-82.
 *
 * Celle de la prochaine date, au plan ou au carnet ; à défaut, celle qu'on
 * prépare (`anneeAPreparer`). En décembre, un pilote dont tout le calendrier est l'an prochain prépare l'an
 * prochain. ⚠ Aucun mois n'est testé (FR-53) : c'est la donnée qui décide, donc
 * un pilote qui roule le 28 décembre reste dans sa saison jusqu'au bout.
 */
export const anneeAffichee = async (db: PowerSyncDatabase, jour: string): Promise<number> => {
  const l = await db.getAll<{ date: string | null }>(
    `SELECT min(date_jour) AS date FROM roulage ${TOUTES_JOURNEES} WHERE date_jour >= ?
     UNION ALL
     SELECT min(date_jour) AS date FROM ${TABLE} WHERE date_jour >= ?`, [jour, jour])
  const suivantes = l.map((x) => x.date).filter((d): d is string => !!d).sort()
  return suivantes[0] ? anneeDe(suivantes[0]) : anneeAPreparer(jour)
}

/** La prochaine date du plan. À égalité de jour, la plus engagée. */
export const prochaineAuPlan = async (
  db: PowerSyncDatabase, jour: string,
): Promise<DatePlan | null> => {
  const l = (await db.getAll<Ligne>(
    `SELECT * FROM ${TABLE} WHERE date_jour >= ? ORDER BY date_jour, id LIMIT 8`, [jour])).map(lue)
  return l.sort((a, b) => a.date.localeCompare(b.date)
    || ETATS.indexOf(b.etat) - ETATS.indexOf(a.etat))[0] ?? null
}

/**
 * CE QUE ÇA A VRAIMENT COÛTÉ À CÔTÉ, LA DERNIÈRE FOIS — FR-66.
 *
 * C'est un REPORT, et il nomme sa journée. Une moyenne serait plus lisse et ne
 * dirait plus d'où elle vient ; le pilote ne pourrait ni la croire ni la
 * corriger.
 */
export const dernierACote = async (
  db: PowerSyncDatabase, circuit: string, jour: string,
): Promise<{ date: string; centimes: number } | null> => {
  const cle = aplati(circuit)
  if (!cle) return null
  const l = await db.getAll<{ date: string; circuit: string | null; centimes: number | null }>(
    `SELECT r.date_jour AS date, r.circuit_nom AS circuit,
            (SELECT sum(d.montant_centimes) FROM depense d
              WHERE d.cible = 'roulage' AND d.roulage_id = r.id
                AND coalesce(d.poste, '') <> 'engagement') AS centimes
       FROM roulage r WHERE ${A_EU_LIEU()}
      ORDER BY r.date_jour DESC, r.id DESC`, [jour])
  const trouve = l.find((x) => aplati(x.circuit ?? '') === cle && (x.centimes ?? 0) > 0)
  return trouve ? { date: trouve.date, centimes: trouve.centimes! } : null
}

/* ─── ÉCRIRE ───────────────────────────────────────────────────────────────── */

export const poserDate = async (db: PowerSyncDatabase, d: SaisieDate): Promise<string> => {
  const id = nouvelId()
  await db.execute(INSERER(TABLE), [id, ...valeursDe(propre(d), null)])
  await marquerSaisie(db)
  return id
}

/**
 * Une saison reprise entre d'un bloc : toutes les dates cochées, ou aucune.
 *
 * Une date marquée « réservée » — il n'y en a que dans un fichier du pilote —
 * entre ensuite au carnet, sans dépense : le fichier dit que la place est prise,
 * il ne dit pas quand elle a été payée.
 */
export const garderDates = async (
  db: PowerSyncDatabase, dates: readonly SaisieDate[], vientDe: 'lien' | 'fichier' | 'agenda', jour: string,
): Promise<number> => {
  const l = dates.map((d) => ({ id: nouvelId(), d: propre(d) }))
  await db.writeTransaction(async (tx) => {
    for (const { id, d } of l) await tx.execute(INSERER(TABLE), [id, ...valeursDe(d, vientDe)])
  })
  await marquerSaisie(db)
  for (const { id, d } of l)
    if (d.etat === 'reservee')
      await reserver(db, id, { prixCentimes: montantDe(prixAu(d, jour)), paye: false }, jour)
  return l.length
}

export const changerDate = async (db: PowerSyncDatabase, id: string, d: SaisieDate): Promise<void> => {
  // `vient_de` ne bouge pas : corriger une date n'en change pas l'origine.
  const colonnes = COLONNES.filter((c) => c !== 'vient_de')
  await db.execute(
    `UPDATE ${TABLE} SET ${colonnes.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`,
    [...valeursDe(propre(d), null).slice(0, -1), id])
  await marquerSaisie(db)
}

/** Retire la date DU PLAN. Une journée déjà au carnet y reste, avec sa dépense :
 *  c'est là qu'elle se retire, en nommant ce qu'elle emporte. */
export const retirerDate = async (db: PowerSyncDatabase, id: string): Promise<void> => {
  await db.execute(`DELETE FROM ${TABLE} WHERE id = ?`, [id])
}

/**
 * « C'EST RÉSERVÉ » — la date entre au carnet (FR-70).
 *
 * Une journée à venir par jour roulé, et une seule dépense d'inscription si le
 * pilote dit avoir payé.
 *
 * ⚠ CHAQUE ÉTAPE REGARDE AVANT D'ÉCRIRE, donc recommencer ne double rien : un
 * jour déjà au carnet garde sa journée, une inscription déjà notée garde son
 * montant. C'est ce qui permet de reprendre une réservation coupée au milieu.
 *
 * ⚠ LA DÉPENSE PORTE LE JOUR DU PAIEMENT, pas celui du roulage : la règle est
 * celle de `Depense.tsx`, tranchée le 26 août. Le total du plan, lui, la compte
 * dans la bonne saison, parce qu'il passe par la journée.
 */
export const reserver = async (
  db: PowerSyncDatabase, id: string,
  r: { prixCentimes: number | null; paye: boolean }, jour: string,
): Promise<{ journees: string[]; creees: number } | null> => {
  const d = await lireDate(db, id)
  if (!d) return null

  const jours = joursDe(d.date, d.jours)
  const existantes = await db.getAll<{ id: string; date: string }>(
    `SELECT id, date_jour AS date FROM roulage ${TOUTES_JOURNEES}
      WHERE date_jour >= ? AND date_jour <= ? ORDER BY date_jour, id`, [jours[0], jours[jours.length - 1]])

  const journees: string[] = []
  let creees = 0
  for (const j of jours) {
    const deja = existantes.find((x) => x.date === j)
    if (deja) { journees.push(deja.id); continue }
    journees.push(await creerRoulage(db, {
      circuit: d.circuit, date: j, groupeNom: null, rang: null, total: null, machineId: null,
    }))
    creees++
  }

  if (r.paye && r.prixCentimes != null && r.prixCentimes > 0) {
    const notee = await db.get<{ n: number }>(
      `SELECT count(*) AS n FROM depense WHERE cible = 'roulage' AND poste = 'engagement'
        AND roulage_id IN (${journees.map(() => '?').join(', ')})`, journees)
    if (!notee.n)
      await creerDepense(db, {
        cible: 'roulage', roulageId: journees[0], machineId: null, centimes: r.prixCentimes,
        libelle: d.organisateur ? `Inscription ${d.organisateur}` : 'Inscription',
        date: jour, poste: 'engagement',
      })
  }

  // Le prix se FIGE : une place réservée ne change plus de tarif, quoi que
  // disent les dates qu'on avait notées.
  await changerDate(db, id, {
    ...d, etat: 'reservee', prixCentimes: r.prixCentimes, prixJusquau: null, prixEnsuiteCentimes: null,
  })
  return { journees, creees }
}

/**
 * UNE JOURNÉE CORRIGÉE AU CARNET EMMÈNE SA DATE.
 *
 * Sans ça, déplacer un roulage du 17 au 24 laisserait sa date réservée au 17,
 * avec son prix : la saison compterait la journée deux fois. La date suivie est
 * celle que `reunir` aurait appariée — même jour, puis même circuit.
 */
export const suivreLaJournee = async (
  db: PowerSyncDatabase,
  avant: { date: string; circuit: string }, apres: { date: string; circuit: string },
): Promise<void> => {
  if (avant.date === apres.date && aplati(avant.circuit) === aplati(apres.circuit)) return
  const candidates = (await db.getAll<Ligne>(
    `SELECT * FROM ${TABLE} WHERE date_jour >= ? AND date_jour <= ? ORDER BY id`,
    [ajouterJours(avant.date, 1 - JOURS_MAX), avant.date])).map(lue)
    .filter((d) => joursDe(d.date, d.jours).includes(avant.date))
  const sienne = candidates.find((d) => aplati(d.circuit) === aplati(avant.circuit))
    ?? candidates.find((d) => d.etat === 'reservee')
  if (!sienne) return
  const ecart = Math.round(
    (Date.parse(apres.date + 'T12:00:00Z') - Date.parse(avant.date + 'T12:00:00Z')) / 86_400_000)
  // Encore dans les jours de cette date : rien à déplacer, on corrige le lieu.
  const dedans = joursDe(sienne.date, sienne.jours).includes(apres.date)
  await changerDate(db, sienne.id, {
    ...sienne, circuit: apres.circuit,
    date: dedans ? sienne.date : ajouterJours(sienne.date, ecart),
  })
}

/**
 * LA PORTE S'OUVRE : ce qui vivait sur ce téléphone passe dans la table
 * synchronisée (AD-22). Une transaction, au démarrage. Une date déjà passée ne
 * repasse pas, et la seconde ouverture ne trouve plus rien à déplacer.
 */
export const demenager = async (
  db: PowerSyncDatabase, ouverte: boolean = PLAN_SYNCHRONISE,
): Promise<number> => {
  if (!ouverte) return 0
  return db.writeTransaction(async (tx) => {
    const l = await tx.getAll<Ligne>(`SELECT * FROM plan_journee_local`)
    for (const d of l) {
      const deja = await tx.getAll<{ id: string }>(`SELECT id FROM plan_journee WHERE id = ?`, [d.id])
      if (!deja.length)
        await tx.execute(INSERER('plan_journee'), [d.id, ...COLONNES.map((c) => d[c])])
      await tx.execute(`DELETE FROM plan_journee_local WHERE id = ?`, [d.id])
    }
    return l.length
  })
}
