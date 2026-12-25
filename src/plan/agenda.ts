/**
 * LA SAISON DANS L'AGENDA — et l'agenda dans la saison (FR-71, FR-72).
 *
 * MyPaddock n'envoie aucune relance, et n'en enverra pas (contre-mesure C1).
 * C'est l'agenda du pilote qui rappelle un roulage ou un tarif, avec les règles
 * qu'il a choisies : c'est son outil, sa sonnerie et sa décision. Le fichier ne
 * porte donc **aucune alarme**.
 *
 * Format : iCalendar (RFC 5545), le seul que lisent Google, Apple et Outlook.
 */
import { NOM_ETAT, prixAu, montantDe, type DatePlan } from './calcul.ts'
import { CIRCUITS_EMBARQUES } from './circuits.ts'
import { ajouterJours, aplati, estUnJour, formaterEuros } from './ecrit.ts'
import { adresseSure, DATES_MAX, type DateRecue } from './lien.ts'

/* ─── ÉCRIRE ───────────────────────────────────────────────────────────────── */

const echapper = (s: string) =>
  s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

/** ⚠ LA LIGNE SE PLIE À 75 OCTETS, PAS À 75 LETTRES. Un « é » en vaut deux : plié
 *  au caractère, un nom de circuit accentué se coupe au milieu d'une lettre et
 *  l'agenda refuse le fichier entier. */
const plier = (ligne: string): string => {
  const morceaux: string[] = []
  let courant = '', octets = 0
  for (const c of ligne) {
    const n = new TextEncoder().encode(c).length
    if (octets + n > 74) { morceaux.push(courant); courant = ' '; octets = 1 }
    courant += c; octets += n
  }
  return [...morceaux, courant].join('\r\n')
}

const compact = (jour: string) => jour.replace(/-/g, '')

type Evenement = {
  uid: string; date: string; jours: number; titre: string
  lieu?: string | null; description?: string; lien?: string | null
}

const evenement = (e: Evenement, faitLe: string): string[] => [
  'BEGIN:VEVENT',
  `UID:${e.uid}`,
  `DTSTAMP:${compact(faitLe)}T120000Z`,
  // Journée entière. La fin est EXCLUE dans ce format : un samedi seul finit le
  // dimanche, et l'oublier ferait disparaître le dernier jour d'un week-end.
  `DTSTART;VALUE=DATE:${compact(e.date)}`,
  `DTEND;VALUE=DATE:${compact(ajouterJours(e.date, e.jours))}`,
  `SUMMARY:${echapper(e.titre)}`,
  ...(e.lieu ? [`LOCATION:${echapper(e.lieu)}`] : []),
  ...(e.description ? [`DESCRIPTION:${echapper(e.description)}`] : []),
  ...(e.lien ? [`URL:${e.lien}`] : []),
  'TRANSP:TRANSPARENT',
  'END:VEVENT',
]

export type PourAgenda = Pick<DatePlan,
  'id' | 'date' | 'jours' | 'circuit' | 'organisateur' | 'prixCentimes' | 'prixJusquau'
  | 'prixEnsuiteCentimes' | 'lien'> & { etat?: DatePlan['etat'] }

/**
 * @param tarifs ajoute un événement au DERNIER jour de chaque tarif. Demandé
 *   par le pilote, jamais posé d'office : ce sont des lignes de plus chez lui.
 */
export const ecrireAgenda = (
  dates: readonly PourAgenda[], jour: string, tarifs: boolean,
): string => {
  const lignes = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//saison-moto//FR', 'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ]
  for (const d of dates) {
    const prix = montantDe(prixAu(d, jour))
    lignes.push(...evenement({
      uid: `${d.id}@saison-moto`,
      date: d.date, jours: d.jours, titre: `Roulage · ${d.circuit}`, lieu: d.circuit,
      description: [d.organisateur, d.etat && NOM_ETAT[d.etat],
        prix != null && d.etat !== 'reservee' ? formaterEuros(prix) : null].filter(Boolean).join(' · '),
      lien: adresseSure(d.lien),
    }, jour))
    if (tarifs && d.prixJusquau && d.prixJusquau >= jour && d.prixCentimes != null && d.etat !== 'reservee')
      lignes.push(...evenement({
        uid: `${d.id}-tarif@saison-moto`,
        date: d.prixJusquau, jours: 1,
        titre: `${d.circuit} : dernier jour à ${formaterEuros(d.prixCentimes)}`,
        description: d.prixEnsuiteCentimes != null ? `Puis ${formaterEuros(d.prixEnsuiteCentimes)}.` : undefined,
        lien: adresseSure(d.lien),
      }, jour))
  }
  return [...lignes, 'END:VCALENDAR', ''].map(plier).join('\r\n')
}

/* ─── LIRE ─────────────────────────────────────────────────────────────────── */

const deplier = (s: string) => s.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '')

const desechapper = (s: string) =>
  s.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').replace(/\s+/g, ' ').trim()

/** `20270410` ou `20270410T080000Z`. Un horaire en `Z` se ramène au jour LOCAL :
 *  un événement à 22 h UTC est déjà le lendemain à Paris l'été. */
const jourDe = (v: string): string | null => {
  const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})\d{2}(Z)?)?$/)
  if (!m) return null
  if (m[6]) {
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]))
    const l = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${l(d.getMonth() + 1)}-${l(d.getDate())}`
  }
  const j = `${m[1]}-${m[2]}-${m[3]}`
  return estUnJour(j) ? j : null
}

const ecart = (a: string, b: string) =>
  Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86_400_000)

/** Le circuit nommé dans un titre ou un lieu, s'il est de ceux qu'on connaît. */
export const circuitReconnu = (...textes: (string | null | undefined)[]): string | null => {
  const matiere = ` ${aplati(textes.filter(Boolean).join(' '))} `
  // Les noms longs d'abord : « Le Mans » ne doit pas gagner sur un nom qui le
  // contiendrait.
  return [...CIRCUITS_EMBARQUES].sort((a, b) => b.nom.length - a.nom.length)
    .find((c) => matiere.includes(` ${aplati(c.nom)} `))?.nom ?? null
}

export type DateDAgenda = DateRecue & {
  /** Vrai quand le circuit a été reconnu. Un agenda contient aussi des dentistes :
   *  seules ces lignes-là se proposent cochées. */
  reconnue: boolean
}

export const lireAgenda = (contenu: string, depuis: string): DateDAgenda[] | null => {
  const s = deplier(contenu)
  if (!/BEGIN:VCALENDAR/i.test(s)) return null
  const sortie: DateDAgenda[] = []
  for (const bloc of s.split(/BEGIN:VEVENT/i).slice(1)) {
    const champs = new Map<string, string>()
    for (const l of bloc.split(/END:VEVENT/i)[0].split('\n')) {
      // Outlook met un deux-points dans ses fuseaux : `TZID="(UTC+01:00) Paris"`.
      const m = l.match(/^([A-Za-z-]+)(?:;(?:"[^"]*"|[^:"])*)?:(.*)$/)
      if (m && !champs.has(m[1].toUpperCase())) champs.set(m[1].toUpperCase(), m[2].trim())
    }
    if (/^CANCELLED$/i.test(champs.get('STATUS') ?? '')) continue
    const date = jourDe(champs.get('DTSTART') ?? '')
    if (!date || date < depuis) continue
    const finBrute = champs.get('DTEND') ?? ''
    const fin = jourDe(finBrute)
    // Une fin sans heure est exclue, et finir à minuit revient au même ; une fin
    // avec heure tombe le jour même.
    const jours = fin ? ecart(date, fin) + (/T(?!0000)/.test(finBrute) ? 1 : 0) : 1
    const titre = desechapper(champs.get('SUMMARY') ?? ''), lieu = desechapper(champs.get('LOCATION') ?? '')
    const circuit = circuitReconnu(titre, lieu)
    const nom = circuit ?? titre.slice(0, 60)
    // Un tarif exporté par nous n'est pas un roulage.
    if (!nom || /dernier jour à/i.test(titre)) continue
    sortie.push({
      date, jours: Math.min(4, Math.max(1, jours)), circuit: nom, organisateur: null,
      prixCentimes: null, prixJusquau: null, prixEnsuiteCentimes: null,
      lien: adresseSure(champs.get('URL')), reconnue: !!circuit,
    })
  }
  return sortie.sort((a, b) => Number(b.reconnue) - Number(a.reconnue) || a.date.localeCompare(b.date))
    .slice(0, DATES_MAX).sort((a, b) => a.date.localeCompare(b.date))
}
