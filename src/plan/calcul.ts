/**
 * LE PLAN DE SAISON — le seul endroit où il se calcule (AD-23).
 *
 * L'application et la page publique affichent les mêmes chiffres parce qu'elles
 * appellent ces fonctions, pas parce qu'on les a recopiées avec soin. Rien ici
 * ne connaît React, la base ni le réseau, et **le jour courant est toujours un
 * paramètre** : un calcul qui lit l'horloge ne s'éprouve pas à ses bords.
 *
 * ⚠ CE N'EST PAS UNE PRÉVISION. Un total additionne des montants SAISIS. Ce qui
 * manque se compte et se dit ; ça ne se devine jamais.
 */
import {
  ajouterJours, aplati, dansLaPhrase, enJournees, jourComplet, jourDuMois, joursDe,
} from './ecrit.ts'

/** Les trois états, DÉCLARÉS par le pilote. Le produit n'en déduit aucun. */
export const ETATS = ['etude', 'retenue', 'reservee'] as const
export type Etat = (typeof ETATS)[number]

export const NOM_ETAT: Readonly<Record<Etat, string>> = {
  etude: 'à l’étude', retenue: 'retenue', reservee: 'réservée',
}

export const JOURS_MAX = 4

/** Une date au plan. Le prix est celui de la date ENTIÈRE : un week-end de deux
 *  jours à 270 € porte 270 €, pas 135 €. C'est ce qu'on lit chez l'organisateur
 *  et ce qu'on paie. */
export type DatePlan = {
  id: string
  date: string
  jours: number
  circuit: string
  organisateur: string | null
  etat: Etat
  prixCentimes: number | null
  /** Le DERNIER jour où ce prix vaut, compris. */
  prixJusquau: string | null
  prixEnsuiteCentimes: number | null
  /** Route, pneus, nuit, repas : ce que la date coûte hors inscription. */
  aCoteCentimes: number | null
  lien: string | null
  note: string | null
}

/** Une journée du carnet, réduite à ce dont le plan a besoin. */
export type JourneeDuCarnet = {
  id: string
  date: string
  circuit: string
  /** Ce qui a été noté en inscription, ou `null` si rien ne l'a été. */
  engagementCentimes: number | null
  /** Tout le reste de la journée, ou `null` si rien n'a été noté. */
  autresCentimes: number | null
}

/* ─── LE PRIX DU JOUR ──────────────────────────────────────────────────────
   Un tarif de roulage a une date de fin. L'écran dit le prix d'aujourd'hui et ce
   qu'il devient ; il ne compte jamais les jours qui restent (FR-65). */

export type Prix =
  | { genre: 'absent' }
  | { genre: 'fixe'; centimes: number }
  /** Encore valable, et on sait jusqu'à quand. */
  | { genre: 'avant'; centimes: number; jusquau: string; ensuite: number | null }
  /** Le tarif suivant court déjà. */
  | { genre: 'depuis'; centimes: number; jusquau: string; avant: number }
  /** Le tarif est passé et personne n'a noté la suite. */
  | { genre: 'perime'; jusquau: string; avant: number }

type Tarif = Pick<DatePlan, 'prixCentimes' | 'prixJusquau' | 'prixEnsuiteCentimes'>

export const prixAu = (d: Tarif, jour: string): Prix => {
  if (d.prixCentimes == null) return { genre: 'absent' }
  if (!d.prixJusquau) return { genre: 'fixe', centimes: d.prixCentimes }
  if (jour <= d.prixJusquau)
    return { genre: 'avant', centimes: d.prixCentimes, jusquau: d.prixJusquau, ensuite: d.prixEnsuiteCentimes }
  return d.prixEnsuiteCentimes == null
    ? { genre: 'perime', jusquau: d.prixJusquau, avant: d.prixCentimes }
    : { genre: 'depuis', centimes: d.prixEnsuiteCentimes, jusquau: d.prixJusquau, avant: d.prixCentimes }
}

/** Le montant à additionner. Un tarif périmé dont on ignore la suite rend
 *  `null`, pas l'ancien prix : il se compte parmi ce qui manque. */
export const montantDe = (p: Prix): number | null =>
  p.genre === 'absent' || p.genre === 'perime' ? null : p.centimes

export const direLePrix = (p: Prix, annee?: number): string => {
  switch (p.genre) {
    case 'absent': return 'sans prix'
    case 'fixe': return dansLaPhrase(p.centimes)
    case 'avant': return `${dansLaPhrase(p.centimes)} jusqu’au ${jourDuMois(p.jusquau, annee)}`
      + (p.ensuite == null ? '.' : `, puis ${dansLaPhrase(p.ensuite)}.`)
    case 'depuis': return `${dansLaPhrase(p.avant)} jusqu’au ${jourDuMois(p.jusquau, annee)}, `
      + `${dansLaPhrase(p.centimes)} depuis.`
    case 'perime': return `${dansLaPhrase(p.avant)} jusqu’au ${jourDuMois(p.jusquau, annee)}. Prix à revoir.`
  }
}

/* ─── UNE SAISON, UNE LISTE ────────────────────────────────────────────────
   Le plan porte des projets, le carnet porte des journées. Les afficher en deux
   listes ferait compter deux fois la date qu'on vient de réserver (AD-21). */

/** Trois groupes de lecture. `acquise` réunit ce qui est réservé et ce qui est
 *  déjà au carnet : dans les deux cas, la place est prise. */
export type Groupe = 'acquise' | 'retenue' | 'etude'

export type Entree = {
  cle: string
  date: string
  jours: number
  circuit: string
  organisateur: string | null
  /** La ligne du plan, quand il y en a une. */
  plan: DatePlan | null
  /** Les journées du carnet tombées sur cette date. */
  carnet: JourneeDuCarnet[]
  groupe: Groupe
  /** Son dernier jour est derrière nous. */
  passee: boolean
  prix: Prix
  /** Ce qui s'additionne pour l'inscription. `null` = on ne sait pas. */
  inscriptionCentimes: number | null
  aCoteCentimes: number | null
}

const RANG: Record<Etat, number> = { reservee: 0, retenue: 1, etude: 2 }

const memeLieu = (a: { circuit: string }, b: { circuit: string }) =>
  aplati(a.circuit) === aplati(b.circuit)

const sommeOuRien = (l: (number | null)[]): number | null =>
  l.every((x) => x == null) ? null : l.reduce<number>((s, x) => s + (x ?? 0), 0)

/**
 * RÉUNIR LE PLAN ET LE CARNET — par le jour, puis par le circuit.
 *
 * Une journée du carnet absorbe UNE date du plan qui la couvre : celle du même
 * circuit, et la plus engagée s'il y en a deux. Les autres restent des projets.
 *
 * ⚠ LE CARNET FAIT FOI. Une place RÉSERVÉE à Nogaro et roulée à Pau-Arnos
 * s'affiche à Pau-Arnos : c'est là qu'il est allé. Mais un simple projet ailleurs
 * ce jour-là ne s'efface pas, et ne prête pas son prix : Pau-Arnos à l'étude à
 * 150 € faisait de Nogaro, saisi sans prix, une journée à 150 €.
 */
export const reunir = (
  plan: readonly DatePlan[], carnet: readonly JourneeDuCarnet[], jour: string,
): Entree[] => {
  const prises = new Map<string, JourneeDuCarnet[]>()
  const seules: JourneeDuCarnet[] = []
  for (const j of carnet) {
    const candidates = plan.filter((d) => joursDe(d.date, d.jours).includes(j.date)
        && (memeLieu(d, j) || (d.etat === 'reservee'
          && !carnet.some((x) => x.date === j.date && memeLieu(d, x)))))
      .sort((a, b) => Number(memeLieu(b, j)) - Number(memeLieu(a, j))
        || RANG[a.etat] - RANG[b.etat] || a.id.localeCompare(b.id))
    if (candidates[0]) prises.set(candidates[0].id, [...(prises.get(candidates[0].id) ?? []), j])
    else seules.push(j)
  }

  const entrees: Entree[] = plan.map((d) => {
    const siennes = (prises.get(d.id) ?? []).sort((a, b) => a.date.localeCompare(b.date))
    const passee = ajouterJours(d.date, d.jours - 1) < jour
    const paye = sommeOuRien(siennes.map((j) => j.engagementCentimes))
    const prix: Prix = paye != null ? { genre: 'fixe', centimes: paye } : prixAu(d, jour)
    const vecu = sommeOuRien(siennes.map((j) => j.autresCentimes))
    return {
      cle: d.id, date: d.date, jours: d.jours,
      circuit: siennes[0]?.circuit ?? d.circuit, organisateur: d.organisateur,
      plan: d, carnet: siennes,
      groupe: siennes.length || d.etat === 'reservee' ? 'acquise' : d.etat,
      passee, prix, inscriptionCentimes: montantDe(prix),
      // Une fois la journée passée, ce qui a été noté est ce qu'elle a coûté.
      // Avant, c'est ce qu'on a prévu — sauf si le réel l'a déjà dépassé.
      aCoteCentimes: vecu == null ? d.aCoteCentimes
        : passee ? vecu : Math.max(vecu, d.aCoteCentimes ?? 0),
    }
  })

  for (const j of seules) {
    const prix: Prix = j.engagementCentimes == null
      ? { genre: 'absent' } : { genre: 'fixe', centimes: j.engagementCentimes }
    entrees.push({
      cle: `carnet:${j.id}`, date: j.date, jours: 1, circuit: j.circuit, organisateur: null,
      plan: null, carnet: [j], groupe: 'acquise', passee: j.date < jour,
      prix, inscriptionCentimes: montantDe(prix), aCoteCentimes: j.autresCentimes,
    })
  }
  return entrees.sort((a, b) => a.date.localeCompare(b.date) || a.cle.localeCompare(b.cle))
}

/** Une date à l'étude ou retenue que personne n'a roulée n'a rien coûté. Elle
 *  reste dans la liste, grisée ; elle sort du total. */
export const compteAuTotal = (e: Entree): boolean => !e.passee || e.groupe === 'acquise'

/** Les autres dates qui tombent le même jour. Un fait, pas un reproche : c'est
 *  ce qu'on veut savoir en choisissant entre deux organisateurs. */
export const memeJour = (e: Entree, toutes: readonly Entree[]): Entree[] => {
  const siens = new Set(joursDe(e.date, e.jours))
  return toutes.filter((x) => x.cle !== e.cle && joursDe(x.date, x.jours).some((j) => siens.has(j)))
}

/** Le mot d'état d'une ligne. Une journée passée n'est plus « réservée ». */
export const direLEtat = (e: Entree): string =>
  e.carnet.length ? (e.passee ? 'au carnet' : NOM_ETAT.reservee) : NOM_ETAT[e.plan?.etat ?? 'reservee']

/** La ligne entière, pour qui l'écoute : chaque montant avec son objet. */
export const direLaDate = (e: Entree, annee?: number): string => [
  joursDe(e.date, e.jours).map((j) => jourComplet(j, annee)).join(' et '),
  e.circuit, e.organisateur, direLEtat(e), `inscription : ${direLePrix(e.prix, annee)}`,
].filter(Boolean).join(', ')

/**
 * La saison telle qu'elle sort d'ici — vers un lien, un agenda ou un fichier.
 * Le carnet y parle à la place du plan : c'est lui qui sait où l'on va vraiment.
 */
export const enDates = (entrees: readonly Entree[]): DatePlan[] => entrees.map((e) => ({
  id: e.plan?.id ?? e.carnet[0].id, date: e.date, jours: e.jours, circuit: e.circuit,
  organisateur: e.organisateur, etat: e.carnet.length ? 'reservee' : e.plan!.etat,
  ...(e.plan && !e.carnet.length
    ? { prixCentimes: e.plan.prixCentimes, prixJusquau: e.plan.prixJusquau, prixEnsuiteCentimes: e.plan.prixEnsuiteCentimes }
    : { prixCentimes: e.inscriptionCentimes, prixJusquau: null, prixEnsuiteCentimes: null }),
  aCoteCentimes: e.aCoteCentimes, lien: e.plan?.lien ?? null, note: e.plan?.note ?? null,
}))

/* ─── LE TOTAL, ET D'ABORD CE QUI LUI MANQUE — FR-67 ───────────────────────── */

export type Somme = {
  dates: number
  journees: number
  inscriptionsCentimes: number
  aCoteCentimes: number
  totalCentimes: number
  /** Dates dont le prix est inconnu ou périmé. */
  sansPrix: number
  /** Dates dont ce qui vient à côté n'est pas noté. */
  sansACote: number
}

export const sommer = (entrees: readonly Entree[]): Somme => {
  const l = entrees.filter(compteAuTotal)
  const inscriptions = l.reduce((s, e) => s + (e.inscriptionCentimes ?? 0), 0)
  const aCote = l.reduce((s, e) => s + (e.aCoteCentimes ?? 0), 0)
  return {
    dates: l.length,
    journees: l.reduce((s, e) => s + e.jours, 0),
    inscriptionsCentimes: inscriptions,
    aCoteCentimes: aCote,
    totalCentimes: inscriptions + aCote,
    sansPrix: l.filter((e) => e.inscriptionCentimes == null).length,
    sansACote: l.filter((e) => e.aCoteCentimes == null).length,
  }
}

export type Totaux = { tout: Somme } & Record<Groupe, Somme>

export const totaliser = (entrees: readonly Entree[]): Totaux => ({
  tout: sommer(entrees),
  acquise: sommer(entrees.filter((e) => e.groupe === 'acquise')),
  retenue: sommer(entrees.filter((e) => e.groupe === 'retenue')),
  etude: sommer(entrees.filter((e) => e.groupe === 'etude')),
})

/** Ce qui manque au total, à lire AVANT lui. `null` quand il ne manque rien. */
export const direCeQuiManque = (s: Somme): string | null =>
  s.sansPrix ? `${s.sansPrix} date${s.sansPrix > 1 ? 's' : ''} sans prix` : null

/** Et ce qu'il compte deux fois : deux circuits envisagés pour un même samedi
 *  sont deux lignes, et le total les additionne. On le dit, on ne tranche pas. */
export const direCeQuiSePartage = (entrees: readonly Entree[]): string | null => {
  const l = entrees.filter(compteAuTotal)
  const n = l.filter((e) => memeJour(e, l).length).length
  return n === 0 ? null
    : n === 2 ? 'Deux dates tombent le même jour : le total compte les deux.'
    : `${n} dates partagent un jour avec une autre : le total les compte toutes.`
}

/* ─── LE PACK ──────────────────────────────────────────────────────────────
   Douze journées à moitié prix, ça se juge sur SES dates. L'écran donne le coût
   à l'unité, le coût du pack, et le seuil. Il ne propose jamais d'en ajouter. */

export type Pack = { prixCentimes: number; journees: number }

export type VerdictPack = {
  /** Mes journées concernées qui ont un prix. */
  journees: number
  /** Mes journées laissées de côté, faute de prix. */
  sansPrix: number
  uniteCentimes: number
  /** Avec le pack. Les journées au-delà de ce qu'il comprend se paient au prix
   *  moyen des miennes. */
  avecPackCentimes: number
  /** À partir de combien de journées il coûte moins, ou autant. `null` quand il
   *  n'y arrive jamais, même en roulant tout ce qu'il comprend. */
  seuil: number | null
}

export const verifierPack = (
  pack: Pack, dates: readonly { jours: number; centimes: number | null }[],
): VerdictPack | null => {
  if (!(pack.prixCentimes > 0) || !(pack.journees >= 1)) return null
  const chiffrees = dates.filter((d) => d.centimes != null)
  const journees = chiffrees.reduce((s, d) => s + d.jours, 0)
  const sansPrix = dates.reduce((s, d) => s + d.jours, 0) - journees
  const unite = chiffrees.reduce((s, d) => s + d.centimes!, 0)
  if (!journees || !unite) return null
  const enPlus = Math.max(0, journees - pack.journees)
  // Le prix moyen se garde en fraction : arrondi trop tôt, il déplacerait le
  // seuil d'une journée entière sur un pack de douze.
  const seuil = Math.ceil((pack.prixCentimes * journees) / unite)
  return {
    journees, sansPrix, uniteCentimes: unite,
    avecPackCentimes: pack.prixCentimes + Math.round((unite * enPlus) / journees),
    seuil: seuil <= pack.journees ? seuil : null,
  }
}

/** Trois phrases au plus, et aucune ne dit quoi faire. */
export const direLePack = (v: VerdictPack, pack: Pack): string[] => {
  const qui = v.journees > 1 ? `tes ${enJournees(v.journees)} coûtent` : 'ta journée coûte'
  const phrases = [`À l’unité, ${qui} ${dansLaPhrase(v.uniteCentimes)}. `
    + `Avec le pack, ${dansLaPhrase(v.avecPackCentimes)}.`]
  phrases.push(v.seuil == null
    ? `À ces prix il ne devient jamais gagnant, même en roulant ses ${enJournees(pack.journees)}.`
    : `Il devient gagnant à partir de ${enJournees(v.seuil)} ; tu en as ${v.journees}.`)
  if (v.sansPrix)
    phrases.push(`${enJournees(v.sansPrix)} sans prix, laissée${v.sansPrix > 1 ? 's' : ''} de côté.`)
  return phrases
}

/** Le même jour au même endroit : c'est la même date (FR-71). */
export const dejaConnue = (
  d: { date: string; jours: number; circuit: string }, entrees: readonly Entree[],
): boolean => {
  const siens = new Set(joursDe(d.date, d.jours))
  return entrees.some((e) => aplati(e.circuit) === aplati(d.circuit)
    && joursDe(e.date, e.jours).some((j) => siens.has(j)))
}
