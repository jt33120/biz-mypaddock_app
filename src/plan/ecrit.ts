/**
 * CE QUI SE TAPE ET CE QUI SE LIT — noms, montants, jours.
 *
 * Ces fonctions vivent hors de `src/db/` pour une seule raison : la page
 * publique `/saison` n'a le droit d'importer ni la base, ni le compte (AD-25).
 * Le carnet et la page doivent pourtant écrire un montant et une date de la
 * même façon. `src/db/depot.ts` les réexporte, donc rien n'est recopié.
 */

/** Comparaison de saisie : sans accent, sans casse, ET SANS SÉPARATEUR.
 *
 *  Le repli des traits d'union n'est pas une coquetterie — il a été trouvé par
 *  l'essai. « pau arnos » tapé un soir ne trouvait pas « Pau-Arnos », et pire :
 *  le bilan du lendemain annonçait « premier chrono sur ce circuit » alors que
 *  le pilote y roulait pour la deuxième fois. Deux noms qui ne diffèrent que par
 *  leur ponctuation désignent le même circuit ; il n'existe aucun contre-exemple. */
export const aplati = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim()

/** « 245,50 » comme « 245.5 » comme « 245 » → 24550. Rien d'autre ne passe —
 *  et surtout pas un flottant : 0,1 + 0,2 ne fait pas 0,3, et une saison entière
 *  d'additions finit par le montrer. */
export const enCentimes = (saisie: string): number | null => {
  const t = saisie.trim().replace(',', '.')
  if (!/^\d{1,6}(\.\d{0,2})?$/.test(t)) return null
  const [e, dec = ''] = t.split('.')
  return Number(e) * 100 + Number(dec.padEnd(2, '0'))
}

/** Un montant rond s'écrit sans décimales, un montant à centimes en porte DEUX.
 *  « 180,5 € » n'est pas une somme d'argent, c'est un nombre — et sur une colonne
 *  de dépenses ça saute aux yeux. */
export const formaterEuros = (centimes: number) => {
  const d = centimes % 100 === 0 ? 0 : 2
  return (centimes / 100).toLocaleString('fr-FR',
    { minimumFractionDigits: d, maximumFractionDigits: d }) + ' €'
}

/** Le même montant au milieu d'une phrase : le signe ne passe pas seul à la ligne. */
export const dansLaPhrase = (centimes: number): string => formaterEuros(centimes).replace(' ', '\u00a0')

/** Le même montant, prêt à être corrigé dans un champ : « 135 », « 135,50 ». */
export const enSaisie = (centimes: number | null): string =>
  centimes == null ? ''
    : centimes % 100 === 0 ? String(centimes / 100) : (centimes / 100).toFixed(2).replace('.', ',')

/* ─── LES JOURS ────────────────────────────────────────────────────────────
   Un jour est une chaîne `AAAA-MM-JJ`. Aucun fuseau n'entre ici : le passage de
   l'instant au jour vécu se fait une fois, dans `src/db/vecu.ts`, et le jour
   courant est toujours REÇU en paramètre (AD-23). */

const SEMAINE = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']
const SEMAINE_COURTE = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.']
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août',
  'septembre', 'octobre', 'novembre', 'décembre']

/** Midi UTC : loin des deux bords, donc aucun changement d'heure n'y touche. */
const midi = (jour: string) => new Date(jour + 'T12:00:00Z')

/** Un jour qui existe vraiment. Le 31 avril n'existe pas, et `Date` le
 *  transformerait sans rien dire en 1er mai. */
export const estUnJour = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)
  && !Number.isNaN(midi(s).getTime()) && midi(s).toISOString().slice(0, 10) === s

export const ajouterJours = (jour: string, n: number): string => {
  const d = midi(jour)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Tous les jours d'une date qui en couvre plusieurs. */
export const joursDe = (date: string, jours: number): string[] =>
  Array.from({ length: Math.max(1, jours) }, (_, i) => ajouterJours(date, i))

export const anneeDe = (jour: string): number => Number(jour.slice(0, 4))

/**
 * SANS AUCUNE DATE POSÉE, QUELLE SAISON PRÉPARE-T-ON ? — FR-82.
 *
 * Celle où tomberait une place réservée aujourd'hui, deux mois plus loin. « Pose
 * ta première date » sous le titre « Ma saison 2026 », un 25 décembre, invitait à
 * remplir une année finie. ⚠ Aucun mois n'est testé (FR-53) : c'est un délai de
 * réservation, et la première date posée prend aussitôt le relais.
 */
export const anneeAPreparer = (jour: string): number => anneeDe(ajouterJours(jour, 60))

const quantieme = (d: Date) => d.getUTCDate() === 1 ? '1er' : String(d.getUTCDate())

/** « 26 février » — et « 26 février 2028 » quand l'année n'est pas celle qu'on
 *  lit. Une année répétée sur chaque ligne ne dit rien ; une année manquante sur
 *  la seule ligne qui en change trompe. */
export const jourDuMois = (jour: string, annee?: number): string => {
  const d = midi(jour)
  const an = d.getUTCFullYear()
  return `${quantieme(d)} ${MOIS[d.getUTCMonth()]}${annee != null && an !== annee ? ` ${an}` : ''}`
}

/** « sam. 10 avril ». UNE DATE SE LIT, ELLE NE SE DÉCODE PAS — et le jour de la
 *  semaine compte ici plus qu'ailleurs : un roulage se pose un samedi. */
export const jourLisible = (jour: string, annee?: number): string =>
  `${SEMAINE_COURTE[midi(jour).getUTCDay()]} ${jourDuMois(jour, annee)}`

/** « samedi 10 avril », pour une étiquette lue à voix haute. */
export const jourComplet = (jour: string, annee?: number): string =>
  `${SEMAINE[midi(jour).getUTCDay()]} ${jourDuMois(jour, annee)}`

/** « sam. 10 et dim. 11 avril », « du ven. 9 au dim. 11 avril ». Le mois ne se
 *  répète que lorsqu'il change. */
export const plageLisible = (date: string, jours: number, annee?: number): string => {
  if (jours <= 1) return jourLisible(date, annee)
  const fin = ajouterJours(date, jours - 1)
  const memeMois = date.slice(0, 7) === fin.slice(0, 7)
  const d = midi(date)
  const debut = memeMois
    ? `${SEMAINE_COURTE[d.getUTCDay()]} ${quantieme(d)}` : jourLisible(date, anneeDe(fin))
  return jours === 2
    ? `${debut} et ${jourLisible(fin, annee)}` : `du ${debut} au ${jourLisible(fin, annee)}`
}

const MOIS_COURT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']

/** Le jour et le mois séparés, pour les écrire en gros dans une case : « 10 » et
 *  « avr. », « 5-6 » et « juin ». Le mois est celui du premier jour. */
export const caseDuJour = (date: string, jours = 1): { jour: string; mois: string } => ({
  jour: String(midi(date).getUTCDate())
    + (jours > 1 ? `-${midi(ajouterJours(date, jours - 1)).getUTCDate()}` : ''),
  mois: MOIS_COURT[midi(date).getUTCMonth()],
})

/** « sam. », « sam. et dim. », « ven. à dim. » : ce que la case ne dit pas. */
export const joursDeLaSemaine = (date: string, jours = 1): string => {
  const debut = SEMAINE_COURTE[midi(date).getUTCDay()]
  if (jours <= 1) return debut
  return `${debut} ${jours === 2 ? 'et' : 'à'} ${SEMAINE_COURTE[midi(ajouterJours(date, jours - 1)).getUTCDay()]}`
}

/** « 1 journée », « 6 journées ». Le pluriel est écrit, jamais fabriqué. */
export const compter = (n: number, un: string, plusieurs: string): string =>
  `${n} ${n > 1 ? plusieurs : un}`

export const enJournees = (n: number) => compter(n, 'journée', 'journées')

/** Un mot en tête d'une puce ou d'une ligne prend sa capitale ; au milieu d'une phrase,
 *  le même mot n'en a pas. On écrit donc l'état une seule fois, en minuscules. */
export const capitale = (mot: string) => mot.charAt(0).toUpperCase() + mot.slice(1)
