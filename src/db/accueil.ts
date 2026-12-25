import type { PowerSyncDatabase } from '@powersync/web'
import { nouvelId } from './ids'
import { CONSEILS_EMBARQUES } from './corpus'
import { marquerSaisie } from './mesures'
import { aplati } from './depot'
import { prochaineAuPlan } from './plan'
import { TOUTES_JOURNEES } from './vecu'
import type { DatePlan } from '../plan/calcul'

/**
 * L'ACCUEIL TEMPOREL — récit 6.1.
 *
 * Ce qui fait exister le produit ENTRE deux roulages. Un produit qu'on n'ouvre
 * qu'en piste n'existe que onze jours par an.
 *
 * ⚠ LA RÈGLE QUI GOUVERNE TOUT : une source de l'accueil est CE QU'ON A ENVIE
 * DE VOIR, jamais ce qu'on a oublié de faire. C'est pour ça qu'il n'existe ici
 * aucune notion de « en attente », « à compléter » ou « manquant » — et que le
 * coût, quand il se saisit depuis l'accueil, ne se réclame jamais.
 *
 * AD-6 : TOUT SE CALCULE À L'OUVERTURE. Rien ne tourne pendant que
 * l'application est fermée — WebKit a refusé Background Sync et n'a jamais
 * implémenté Background Fetch. L'accueil est donc immunisé par construction :
 * il ne peut pas dépendre de quelque chose qui aurait dû s'exécuter la nuit.
 */

export type Source =
  | { genre: 'a_venir'; roulage: Prochain; jours: number; meilleurIci: number | null }
  | { genre: 'dernier'; roulage: Prochain; jours: number; meilleurIci: number | null }
  // ─── ÉPIQUE 9 : les quatre sources de l'atelier ────────────────────────
  // « C'est ce branchement qui referme le vide saisonnier », pas l'axe machine
  // seul. Sans elles, entre novembre et avril, l'accueil n'a qu'un roulage
  // vieux de cinq mois à montrer — et un produit qui répète la même chose
  // pendant cinq mois est un produit qu'on cesse d'ouvrir.
  | { genre: 'anniversaire'; libelle: string; circuit: string; ans: number }
  | { genre: 'evenement'; libelle: string; jours: number | null; centimes: number | null }
  /** La prochaine date du PLAN, quand rien n'est encore réservé (FR-78). C'est
   *  elle qui referme l'hiver : on pose sa saison des mois avant de payer. */
  | { genre: 'plan'; date: DatePlan; jours: number }
  | { genre: 'piece'; libelle: string; machine: string; n: number }
  | { genre: 'reparations'; n: number; machine: string }
  | { genre: 'vide' }

export type Prochain = {
  id: string
  circuit_nom: string
  /** Nulle est un état valide (AD-2). Sert à dériver la préparation : sans
   *  machine, la liste se réduit aux points qui ne dépendent pas d'une moto. */
  machine_id: string | null
  date_jour: string
  meilleur: number | null
  sessions: number
  cout_centimes: number
}

/** Un écart en jours pleins entre deux dates ISO. Aucun mois n'est testé, aucun
 *  fuseau n'intervient : on compare deux jours, pas deux instants (AD-8). */
export const ecartJours = (de: string, a: string): number =>
  Math.round((Date.parse(a + 'T12:00:00Z') - Date.parse(de + 'T12:00:00Z')) / 86_400_000)

const LIGNE = `
  SELECT r.id, r.circuit_nom, r.machine_id, r.date_jour,
         (SELECT count(*) FROM session s WHERE s.roulage_id = r.id) AS sessions,
         (SELECT min(t.temps_ms) FROM tour t
            JOIN session s2 ON s2.id = t.session_id WHERE s2.roulage_id = r.id) AS meilleur,
         coalesce((SELECT sum(d.montant_centimes) FROM depense d
                     WHERE d.cible = 'roulage' AND d.roulage_id = r.id), 0) AS cout_centimes
    FROM roulage r ${TOUTES_JOURNEES}`
/* ⚠ ET C'EST LA SEULE LECTURE DU PRODUIT DONT LE SUJET EST LE FUTUR. Le
   prédicat partagé n'a rien à faire ici : c'est le `WHERE` de chaque appelant
   qui porte le temps, parce que l'un cherche ce qui vient et l'autre ce qui
   est passé. */

/**
 * La source du jour, et l'ORDRE compte.
 *
 * ① Un roulage à venir gagne toujours : c'est la seule chose que le pilote a
 *    envie de voir en ouvrant hors d'un roulage.
 * ② Sinon le dernier roulage vécu — son chrono, ce qu'il a coûté.
 * ③ Et s'il n'y a rien, il n'y a pas d'écran vide : il y a une seule action.
 */
export const sourceAccueil = async (db: PowerSyncDatabase, jour: string): Promise<Source> => {
  // ① L'ANNIVERSAIRE D'UN GESTE gagne sur tout, parce qu'il est AUJOURD'HUI.
  //    Rien n'est plus proche dans le temps que zéro jour, et c'est la seule
  //    source qui disparaît d'elle-même le lendemain.
  //
  //    ⚠ FR-53 tient toujours : comparer deux dates sur leur jour et leur mois
  //    n'est pas « tester un mois de l'année ». La distinction est nette — ici
  //    aucune branche ne dit « si on est en décembre », elle dit « si ces deux
  //    dates tombent le même jour ». Le comportement suit la donnée du pilote,
  //    jamais le calendrier.
  // Un GESTE déclaré prouve la journée : on ne pose pas un genou à terre sur une
  // date qui n'est pas venue, et la requête ne remonte de toute façon que des
  // années strictement antérieures.
  const anniv = await db.getAll<{ libelle: string; circuit: string; annee: string }>(
    `SELECT coalesce(c.libelle, g.cap_code) AS libelle, r.circuit_nom AS circuit,
            substr(r.date_jour, 1, 4) AS annee
       FROM geste g
       JOIN roulage r ${TOUTES_JOURNEES} ON r.id = g.roulage_id
       LEFT JOIN cap c ON c.code = g.cap_code
      WHERE substr(r.date_jour, 6, 5) = substr(?, 6, 5)
        AND substr(r.date_jour, 1, 4) < substr(?, 1, 4)
      ORDER BY r.date_jour ASC LIMIT 1`, [jour, jour])
  if (anniv[0]) {
    return {
      genre: 'anniversaire', libelle: anniv[0].libelle, circuit: anniv[0].circuit,
      ans: Number(jour.slice(0, 4)) - Number(anniv[0].annee),
    }
  }

  /**
   * ⚠ LE JOUR MÊME EST ENCORE « À VENIR », TANT QU'AUCUNE SESSION N'EST SAISIE.
   *
   * Le filtre était `date_jour > ?`, en strict. Conséquence exacte : le 12
   * septembre à 6 h du matin, en chargeant le camion, la journée sortait de
   * « Prochain roulage » et l'accueil basculait sur « Dernier roulage ·
   * aujourd'hui », « Meilleur tour du jour — », « 0 session ». La liste « Avant
   * d'y aller » — celle qu'on ouvre justement ce matin-là — disparaissait le
   * seul jour où elle sert, et l'écran demandait le bilan d'une journée qui
   * n'avait pas commencé.
   *
   * Le basculement tient donc à un FAIT OBSERVABLE et à rien d'autre : une
   * session existe. Jamais une heure, jamais un réglage. Le pilote rentre son
   * premier chrono à midi, et l'accueil montre sa journée.
   */
  const aVenir = await db.getAll<Prochain>(
    `${LIGNE} WHERE r.date_jour > ?
        OR (r.date_jour = ?
            AND (SELECT count(*) FROM session s3 WHERE s3.roulage_id = r.id) = 0)
      ORDER BY r.date_jour ASC LIMIT 1`, [jour, jour])

  // ② Le roulage à venir et l'ÉVÉNEMENT VISÉ se disputent la place, et c'est
  //    LE PLUS PROCHE qui l'emporte (FR-11) — pas le plus « officiel ». Un
  //    événement daté de juin devant un roulage réservé en septembre est bien
  //    ce que le pilote a envie de voir.
  const ev = await db.getAll<{ libelle: string; date_approx: string | null; c: number | null }>(
    `SELECT libelle, date_approx, cout_estime_centimes AS c FROM evenement_vise
      WHERE date_approx IS NULL OR date_approx > ?
      ORDER BY coalesce(date_approx, '9999') ASC LIMIT 1`, [jour])

  const joursRoulage = aVenir[0] ? ecartJours(jour, aVenir[0].date_jour) : null
  const joursEv = ev[0]?.date_approx ? ecartJours(jour, ev[0].date_approx) : null

  if (aVenir[0] && (joursEv === null || (joursRoulage ?? 0) <= joursEv)) {
    return {
      genre: 'a_venir',
      roulage: aVenir[0],
      jours: joursRoulage ?? 0,
      meilleurIci: await meilleurAuCircuit(db, aVenir[0].circuit_nom, aVenir[0].id),
    }
  }
  // Une date au plan est plus précise qu'une envie, mais la règle ne change
  // pas : la plus proche l'emporte. Une envie sans date passe après elle.
  const auPlan = aVenir[0] ? null : await prochaineAuPlan(db, jour)
  if (auPlan) {
    const jours = ecartJours(jour, auPlan.date)
    if (joursEv === null || jours <= joursEv) return { genre: 'plan', date: auPlan, jours }
  }
  if (ev[0]) {
    return { genre: 'evenement', libelle: ev[0].libelle, jours: joursEv, centimes: ev[0].c }
  }

  // ③ CE QUI ATTEND AU GARAGE, et seulement quand aucun futur n'est en vue.
  //    C'est exactement le trou de novembre à avril : plus rien devant, et le
  //    dernier roulage remonte à cinq mois. Une pièce sur l'établi, elle, est
  //    quelque chose dont on a envie — pas une corvée qu'on rappelle. La
  //    formulation le tient : on énonce sa présence, jamais son attente.
  const attente = await db.getAll<{ categorie: string; n: number; libelle: string; machine: string }>(
    `SELECT i.categorie, count(*) AS n, min(i.libelle) AS libelle,
            min(m.modele) AS machine
       FROM intervention i JOIN machine m ON m.id = i.machine_id
      WHERE i.etat = 'visee' GROUP BY i.categorie`)
  const piece = attente.find((a) => a.categorie !== 'reparation_non_vitale')
  if (piece) {
    return { genre: 'piece', libelle: piece.libelle, machine: piece.machine, n: piece.n }
  }
  const rep = attente.find((a) => a.categorie === 'reparation_non_vitale')
  if (rep) {
    return { genre: 'reparations', n: rep.n, machine: rep.machine }
  }

  const dernier = await db.getAll<Prochain>(
    `${LIGNE} WHERE r.date_jour <= ? ORDER BY r.date_jour DESC, r.id DESC LIMIT 1`, [jour])
  if (dernier[0]) {
    return {
      genre: 'dernier',
      roulage: dernier[0],
      jours: ecartJours(dernier[0].date_jour, jour),
      meilleurIci: await meilleurAuCircuit(db, dernier[0].circuit_nom, dernier[0].id),
    }
  }

  return { genre: 'vide' }
}

/** Le meilleur tour du pilote SUR CE CIRCUIT, hors du roulage affiché — c'est
 *  la seule comparaison qui veuille dire quelque chose. Comparer deux circuits
 *  différents ne compare rien. */
export const meilleurAuCircuit = async (
  db: PowerSyncDatabase, circuit: string, saufRoulageId: string,
): Promise<number | null> => {
  // À plat, comme partout ailleurs : deux orthographes du même circuit ne font
  // pas deux circuits. La même égalité stricte a déjà coûté un écart disparu
  // dans le bilan et une courbe amputée.
  const l = await db.getAll<{ nom: string; m: number }>(
    `SELECT r.circuit_nom AS nom, min(t.temps_ms) AS m
       FROM tour t
       JOIN session s ON s.id = t.session_id
       JOIN roulage r ${TOUTES_JOURNEES} ON r.id = s.roulage_id
      WHERE r.id <> ? AND r.circuit_nom IS NOT NULL
      GROUP BY r.circuit_nom`, [saufRoulageId])
  const cle = aplati(circuit)
  return l.filter((x) => aplati(x.nom) === cle)
    .reduce<number | null>((m, x) => (m == null || x.m < m ? x.m : m), null)
}

/**
 * LES LIBELLÉS DE TEMPS — et c'est ici que FR-13 se tient ou tombe.
 *
 * « dans 12 jours » énonce un fait. « plus que 12 jours ! » est une échéance.
 * « il y a 3 jours » énonce un fait. « saisis-le vite » est une injonction.
 * La différence n'est pas de ton, elle est de nature : un fait ne demande rien.
 *
 * Aucune de ces chaînes ne contient de verbe à l'impératif, de point
 * d'exclamation, ni de mot de rareté (« plus que », « reste », « encore »).
 */
export const direAVenir = (jours: number): string =>
  jours <= 0 ? "aujourd'hui" : jours === 1 ? 'demain' : `dans ${jours} jours`

export const direPasse = (jours: number): string =>
  jours <= 0 ? "aujourd'hui" : jours === 1 ? 'hier' : `il y a ${jours} jours`

/** UNE DATE SE LIT, ELLE NE SE DÉCODE PAS. « 2026-09-12 » est un identifiant ;
 *  « samedi 12 septembre 2026 » est une date — et le JOUR DE LA SEMAINE compte
 *  ici plus qu'ailleurs : un roulage se pose un samedi, et c'est à ça qu'on le
 *  reconnaît dans son calendrier. La même règle est déjà écrite pour les fiches
 *  d'organisateur (`direPublication`, src/db/checklist.ts) ; elle vaut mot pour
 *  mot pour la journée qu'on prépare. */
export const direLeJour = (jour: string): string =>
  new Date(jour + 'T12:00:00Z').toLocaleDateString('fr-FR',
    { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/* ─── LE CONSEIL DU JOUR ET LE PLAN SI-ALORS — récit 6.3 ───────────────────
   Le meilleur rapport valeur/coût de la réorientation, et le seul de ses
   garde-fous que la littérature soutienne réellement.

   ⚠ AUCUNE NOTIFICATION. Ni push, ni rappel, ni relance. Ils sont là QUAND LE
   PILOTE OUVRE ; ils ne vont pas le chercher. C'est la contre-mesure C1 du PRD,
   et son indicateur est « notifications de relance envoyées = 0 » — nommé comme
   le signal d'échec le plus important du dispositif. */

/** Un seul conseil, choisi de façon DÉTERMINISTE à partir de la date.
 *
 *  Déterministe et non aléatoire, pour deux raisons qui tiennent toutes les
 *  deux : deux ouvertures le même jour montrent la même chose — sinon le
 *  produit a l'air de tirer au sort — et rien n'a besoin d'être mémorisé, donc
 *  rien ne se désynchronise entre deux appareils. */
export const conseilDuJour = async (
  db: PowerSyncDatabase, jour: string,
): Promise<string | null> => {
  const l = await db.getAll<{ texte: string }>(
    `SELECT texte FROM conseil WHERE actif <> 0 ORDER BY id`)
  // La base fait autorité dès qu'elle a quelque chose. Sinon le repli embarqué :
  // le référentiel DESCEND par la synchronisation, donc il n'existe pas au
  // premier lancement hors ligne — et c'est précisément là que le conseil doit
  // être présent. Les deux exigences ne s'opposent qu'en apparence (corpus.ts).
  const textes = l.length ? l.map((c) => c.texte) : CONSEILS_EMBARQUES
  if (!textes.length) return null
  const jours = Math.floor(Date.parse(jour + 'T12:00:00Z') / 86_400_000)
  return textes[jours % textes.length]
}

/** Le seuil du récit : quatre sessions saisies. Pas quatre roulages — c'est la
 *  répétition du geste de saisie qui montre que le produit a pris. */
export const SESSIONS_AVANT_INVITE = 4

export type EtatPlan = { texte: string | null; sessions: number; inviter: boolean }

/** L'invite est UNIQUE, jamais récurrente. Trois conditions, et la troisième
 *  est locale : un refus est un état d'affichage, pas une donnée de saison. */
export const etatPlan = async (db: PowerSyncDatabase, jour: string): Promise<EtatPlan> => {
  void jour
  const p = await db.getAll<{ texte: string }>(
    `SELECT texte FROM plan_si_alors ORDER BY id DESC LIMIT 1`)
  const s = await db.get<{ n: number }>(`SELECT count(*) AS n FROM session`)
  return {
    texte: p[0]?.texte ?? null,
    sessions: s.n,
    inviter: !p[0] && s.n >= SESSIONS_AVANT_INVITE && !inviteEcartee(),
  }
}

const CLE_INVITE = 'mypaddock.plan.ecartee'
export const inviteEcartee = (): boolean => {
  try { return localStorage.getItem(CLE_INVITE) === 'oui' } catch { return false }
}
export const ecarterInvite = () => {
  try { localStorage.setItem(CLE_INVITE, 'oui') } catch { /* rien à faire */ }
}

/** Enregistre le plan TEL QU'IL EST ÉCRIT. Le seul nettoyage autorisé est de
 *  retirer les espaces aux extrémités — tout le reste, ponctuation, tournure,
 *  fautes comprises, appartient au pilote et le produit n'y touche pas. */
export const poserPlan = async (db: PowerSyncDatabase, texte: string) => {
  const t = texte.trim()
  if (!t) return null
  const id = nouvelId()
  await db.execute(`INSERT INTO plan_si_alors (id, texte) VALUES (?, ?)`, [id, t])
  await marquerSaisie(db)
  return id
}
