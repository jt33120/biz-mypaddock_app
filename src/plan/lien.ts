/**
 * LA SAISON QUI VOYAGE — un lien, un fichier, et rien d'intime (AD-24).
 *
 * Le contenu vit dans le FRAGMENT de l'adresse, après le `#`. Un navigateur ne
 * l'envoie jamais au serveur : partager une saison ne la confie donc à personne,
 * pas même à nous. C'est aussi ce qui permet à la page publique de n'avoir ni
 * compte, ni base.
 *
 * ⚠ TOUT CE QUI SORT D'UN LIEN EST DU TEXTE ÉTRANGER. N'importe qui peut en
 * fabriquer un. Longueurs bornées, nombres bornés, adresses `https` seulement,
 * et un défaut n'importe où rend `abime` au lieu d'une saison à moitié lue.
 */
import { deflateSync, inflateSync } from 'fflate'
import { ETATS, JOURS_MAX, type DatePlan, type Etat } from './calcul.ts'
import { anneeDe, estUnJour } from './ecrit.ts'

/** Le numéro en tête du lien. Il monte le jour où un vieux lien ne se lit plus
 *  avec le nouveau code — pas avant : ceux qui circulent ne se rappellent pas.
 *
 *  `2` est comprimé. Le calendrier d'un organisateur faisait 6 600 caractères,
 *  qu'une messagerie peut couper ; il en fait moins de 1 000. `1` se lit toujours. */
export const VERSION = 2
export const DATES_MAX = 60
const TEXTE_MAX = 60
const LIEN_MAX = 300
const PRIX_MAX = 1_000_000 // 10 000 €
const FRAGMENT_MAX = 24_000
/** Soixante dates aux bornes tiennent dedans. Quelques lettres peuvent se déplier en
 *  mégaoctets : au-delà d'ici, on n'écrit plus, et le contenu coupé se lit `abime`. */
const DEPLIE_MAX = 65_536

/** Une date telle qu'elle voyage : ce que l'organisateur publie, et rien de ce
 *  que le pilote a payé ou noté. */
export type DateRecue = {
  date: string
  jours: number
  circuit: string
  organisateur: string | null
  prixCentimes: number | null
  prixJusquau: string | null
  prixEnsuiteCentimes: number | null
  lien: string | null
}

export type SaisonRecue = {
  /** `organisateur` : un calendrier. `pilote` : la saison de quelqu'un. */
  genre: 'organisateur' | 'pilote'
  nom: string | null
  annee: number
  /** Le jour où l'organisateur a été relevé. Un tarif sans date de relevé se
   *  prend pour une promesse. */
  releveLe: string | null
  site: string | null
  dates: DateRecue[]
}

export type Lecture =
  | { ok: true; saison: SaisonRecue }
  | { ok: false; raison: 'version' | 'abime' | 'vide' }

/* ─── LES BORNES ───────────────────────────────────────────────────────────── */

const texte = (x: unknown): string | null => {
  if (typeof x !== 'string') return null
  // Les caractères de contrôle n'ont rien à faire dans un nom, et les marques
  // de direction peuvent faire lire un nom à l'envers.
  const t = x.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ')
    .replace(/\s+/g, ' ').trim()
  return t && t.length <= TEXTE_MAX ? t : t ? t.slice(0, TEXTE_MAX).trim() : null
}

/** `https` et rien d'autre. `javascript:` s'écrit très bien dans un lien. */
export const adresseSure = (x: unknown): string | null => {
  if (typeof x !== 'string' || x.length > LIEN_MAX) return null
  try {
    const u = new URL(x.trim())
    return u.protocol === 'https:' && !u.username && !u.password ? u.href : null
  } catch { return null }
}

const prix = (x: unknown): number | null =>
  typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= PRIX_MAX ? x : null

const jour = (x: unknown): string | null => estUnJour(x) ? x : null

const nombreDeJours = (x: unknown): number =>
  typeof x === 'number' && Number.isInteger(x) && x >= 1 && x <= JOURS_MAX ? x : 1

const propre = (d: Record<string, unknown>): DateRecue | null => {
  const date = jour(d.date), circuit = texte(d.circuit)
  if (!date || !circuit) return null
  const prixCentimes = prix(d.prixCentimes)
  const prixJusquau = prixCentimes == null ? null : jour(d.prixJusquau)
  return {
    date, jours: nombreDeJours(d.jours), circuit,
    organisateur: texte(d.organisateur),
    prixCentimes, prixJusquau,
    prixEnsuiteCentimes: prixJusquau ? prix(d.prixEnsuiteCentimes) : null,
    lien: adresseSure(d.lien),
  }
}

/* ─── LE LIEN ──────────────────────────────────────────────────────────────
   Le JSON est compact parce que l'adresse se partage dans une conversation : des
   tableaux plutôt que des clés répétées, et `0` pour « rien ». */

type Compact = {
  g: 'o' | 'p'; a: number; n?: string; r?: string; s?: string
  d: (string | number)[][]
}

const versBase64Url = (octets: Uint8Array): string => {
  let binaire = ''
  for (const o of octets) binaire += String.fromCharCode(o)
  return btoa(binaire).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

const depuisBase64Url = (s: string): Uint8Array =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

const enTexte = (o: Uint8Array): string => new TextDecoder('utf-8', { fatal: true }).decode(o)

const deplier = (o: Uint8Array): Uint8Array => inflateSync(o, { out: new Uint8Array(DEPLIE_MAX) })

/** `s=2.dY9…` — à poser derrière un `#`. */
export const ecrireFragment = (s: SaisonRecue): string => {
  const c: Compact = {
    g: s.genre === 'organisateur' ? 'o' : 'p',
    a: s.annee,
    ...(s.nom ? { n: s.nom } : {}),
    ...(s.releveLe ? { r: s.releveLe } : {}),
    ...(s.site ? { s: s.site } : {}),
    d: s.dates.slice(0, DATES_MAX).map((d) => {
      const l: (string | number)[] = [
        d.date, d.jours, d.circuit, d.organisateur ?? 0, d.prixCentimes ?? -1,
        d.prixJusquau ?? 0, d.prixEnsuiteCentimes ?? -1, d.lien ?? 0,
      ]
      // Les « rien » de la fin ne voyagent pas.
      while (l.length > 3 && (l[l.length - 1] === 0 || l[l.length - 1] === -1)) l.pop()
      return l
    }),
  }
  return `s=${VERSION}.${versBase64Url(deflateSync(new TextEncoder().encode(JSON.stringify(c)), { level: 9 }))}`
}

/** Le contenu d'une adresse, ou `null` quand elle ne porte aucune saison. */
export const lireFragment = (fragment: string): Lecture | null => {
  const brut = fragment.replace(/^#/, '').split('&').find((p) => p.startsWith('s='))?.slice(2)
  if (!brut) return null
  if (brut.length > FRAGMENT_MAX) return { ok: false, raison: 'abime' }
  const m = brut.match(/^(\d{1,3})\.([A-Za-z0-9_-]+)$/)
  if (!m) return { ok: false, raison: 'abime' }
  const version = Number(m[1])
  if (version !== 1 && version !== VERSION) return { ok: false, raison: 'version' }
  try {
    const octets = depuisBase64Url(m[2])
    const c = JSON.parse(enTexte(version === 1 ? octets : deplier(octets))) as Partial<Compact> | null
    if (!c || (c.g !== 'o' && c.g !== 'p') || !Array.isArray(c.d)) return { ok: false, raison: 'abime' }
    const dates = c.d.slice(0, DATES_MAX).map((l) => Array.isArray(l) ? propre({
      date: l[0], jours: l[1], circuit: l[2], organisateur: l[3], prixCentimes: l[4],
      prixJusquau: l[5], prixEnsuiteCentimes: l[6], lien: l[7],
    }) : null).filter((d): d is DateRecue => !!d)
      .sort((a, b) => a.date.localeCompare(b.date))
    if (!dates.length) return { ok: false, raison: 'vide' }
    const annee = Number.isInteger(c.a) && c.a! >= 2020 && c.a! <= 2100 ? c.a! : anneeDe(dates[0].date)
    return {
      ok: true,
      saison: {
        genre: c.g === 'o' ? 'organisateur' : 'pilote',
        nom: texte(c.n), annee, releveLe: jour(c.r), site: adresseSure(c.s), dates,
      },
    }
  } catch { return { ok: false, raison: 'abime' } }
}

export const DIRE_LECTURE: Readonly<Record<'version' | 'abime' | 'vide', string>> = {
  version: 'Ce lien a été fait par une version plus récente. Recharge la page, puis rouvre-le.',
  abime: 'Ce lien est abîmé : il a dû être coupé en route. Redemande-le à qui te l’a envoyé.',
  vide: 'Ce lien ne porte aucune date lisible.',
}

/**
 * CE QU'UN PILOTE PARTAGE — sans rien de ce qui est à lui.
 *
 * ⚠ LE PRIX D'UNE DATE RÉSERVÉE NE PART PAS : c'est ce qu'il a payé, pas un
 * tarif. Ni les notes, ni ce qui vient à côté. Celui d'une date à l'étude ou
 * retenue est le tarif public de l'organisateur, et c'est justement ce que le
 * copain veut voir.
 */
export const aPartager = (dates: readonly DatePlan[], nom: string | null, annee: number): SaisonRecue => ({
  genre: 'pilote', nom: texte(nom), annee, releveLe: null, site: null,
  dates: dates.slice(0, DATES_MAX).map((d) => ({
    date: d.date, jours: d.jours, circuit: d.circuit, organisateur: d.organisateur,
    prixCentimes: d.etat === 'reservee' ? null : d.prixCentimes,
    prixJusquau: d.etat === 'reservee' ? null : d.prixJusquau,
    prixEnsuiteCentimes: d.etat === 'reservee' ? null : d.prixEnsuiteCentimes,
    lien: adresseSure(d.lien),
  })),
})

/* ─── LE FICHIER DE SAISON ─────────────────────────────────────────────────
   Un JSON qu'un humain peut écrire à la main : des euros, des noms, des dates.
   Celui-là est privé, donc il porte tout ce que le pilote a noté. */

export const FORMAT_FICHIER = 'saison-moto'

export type DateDuFichier = DateRecue & { etat: Etat; aCoteCentimes: number | null; note: string | null }

const enEuros = (c: number | null) => c == null ? undefined : c / 100

export const ecrireFichier = (dates: readonly DatePlan[], annee: number): string => JSON.stringify({
  format: FORMAT_FICHIER, version: 1, annee,
  dates: dates.map((d) => ({
    date: d.date, jours: d.jours, circuit: d.circuit,
    organisateur: d.organisateur ?? undefined, etat: d.etat,
    prix: enEuros(d.prixCentimes), prix_jusquau: d.prixJusquau ?? undefined,
    prix_ensuite: enEuros(d.prixEnsuiteCentimes), a_cote: enEuros(d.aCoteCentimes),
    lien: d.lien ?? undefined, note: d.note ?? undefined,
  })),
}, null, 2)

const euros = (x: unknown): number | null =>
  typeof x === 'number' && Number.isFinite(x) ? prix(Math.round(x * 100)) : null

export const NOTE_MAX = 500

export const lireFichier = (contenu: string): { annee: number; dates: DateDuFichier[] } | null => {
  try {
    const f = JSON.parse(contenu) as { format?: unknown; annee?: unknown; dates?: unknown }
    if (f?.format !== FORMAT_FICHIER || !Array.isArray(f.dates)) return null
    const dates = (f.dates as Record<string, unknown>[]).slice(0, DATES_MAX).map((d) => {
      if (!d || typeof d !== 'object') return null
      const p = propre({
        date: d.date, jours: d.jours, circuit: d.circuit, organisateur: d.organisateur,
        prixCentimes: euros(d.prix), prixJusquau: d.prix_jusquau,
        prixEnsuiteCentimes: euros(d.prix_ensuite), lien: d.lien,
      })
      return p && {
        ...p,
        etat: ETATS.includes(d.etat as Etat) ? d.etat as Etat : 'etude' as Etat,
        aCoteCentimes: euros(d.a_cote),
        note: typeof d.note === 'string' ? d.note.trim().slice(0, NOTE_MAX) || null : null,
      }
    }).filter((d): d is DateDuFichier => !!d).sort((a, b) => a.date.localeCompare(b.date))
    if (!dates.length) return null
    return { annee: Number.isInteger(f.annee) ? f.annee as number : anneeDe(dates[0].date), dates }
  } catch { return null }
}
