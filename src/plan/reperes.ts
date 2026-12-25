/**
 * CE QUE COÛTE UNE SAISON, QUAND ON N'A ENCORE RIEN SAISI (FR-74).
 *
 * Un inconnu ouvre la page et lit un chiffre. Ce chiffre a besoin d'un point de
 * départ, et ce point de départ n'est pas un fait : ce sont des ordres de
 * grandeur publiés par des sites qui se contredisent entre eux. L'écran montre
 * donc chaque fourchette avec sa source, et chaque montant se corrige d'un tap.
 *
 * ⚠ CE QUE PERSONNE NE PUBLIE VAUT ZÉRO ET LE DIT. Inventer un prix de nuit
 * d'hôtel rendrait le total plus rond et moins vrai.
 */
export type Cle = 'inscription' | 'pneus' | 'trajet' | 'essence' | 'assurance' | 'nuit' | 'entretien'

type Source = { nom: string; url: string }

const TRACKMATE: Source = { nom: 'TrackMate', url: 'https://www.trackmate.fr/calendrier-piste' }
const ACCESSOIREMENT: Source = { nom: 'accessoirement.fr', url: 'https://accessoirement.fr/budget-piste-moto/' }
const GPM: Source = {
  nom: 'grand-prix-motos.com',
  url: 'https://www.grand-prix-motos.com/grand-prix-motos/le-cout-dune-journee-roulage-sur-circuit-moto/',
}
const I10: Source = { nom: 'i10speedway.com', url: 'https://www.i10speedway.com/budget-saison-circuit/' }

export type Repere = {
  cle: Cle
  nom: string
  par: 'journée' | 'saison'
  departCentimes: number
  pasCentimes: number
  /** Ce qu'on lit sous la ligne. */
  precision: string | null
  fourchettes: readonly { texte: string; source: Source }[]
}

/** Relevé en décembre 2026. À dater à chaque retouche. */
export const RELEVE_LE = '2026-12-25'
export const JOURNEES_DEPART = 6

export const REPERES: readonly Repere[] = [
  {
    cle: 'inscription', nom: 'Inscription', par: 'journée', departCentimes: 15000, pasCentimes: 1000,
    precision: null,
    fourchettes: [
      { texte: '99 à 389 €', source: TRACKMATE },
      { texte: '80 à 180 €', source: ACCESSOIREMENT },
      { texte: '150 à 260 €', source: GPM },
    ],
  },
  {
    cle: 'trajet', nom: 'Trajet et péages', par: 'journée', departCentimes: 9000, pasCentimes: 1000,
    precision: null,
    fourchettes: [{ texte: '50 à 150 €', source: GPM }],
  },
  {
    cle: 'essence', nom: 'Essence de la moto', par: 'journée', departCentimes: 6000, pasCentimes: 500,
    precision: null,
    fourchettes: [{ texte: '50 à 80 €', source: GPM }, { texte: '50 à 100 €', source: I10 }],
  },
  {
    cle: 'assurance', nom: 'Assurance responsabilité civile', par: 'journée', departCentimes: 2500, pasCentimes: 500,
    precision: 'Ou une licence à l’année, 100 à 350 €.',
    fourchettes: [{ texte: '15 à 40 €', source: ACCESSOIREMENT }, { texte: '20 à 50 €', source: GPM }],
  },
  {
    cle: 'pneus', nom: 'Pneus', par: 'saison', departCentimes: 60000, pasCentimes: 5000,
    precision: 'Deux trains au départ. Le prix d’un train :',
    fourchettes: [{ texte: '200 à 400 €', source: GPM }, { texte: '250 à 400 €', source: I10 }],
  },
  {
    cle: 'nuit', nom: 'Nuit et repas', par: 'journée', departCentimes: 0, pasCentimes: 1000,
    precision: 'Aucune fourchette publiée : à toi de voir.', fourchettes: [],
  },
  {
    cle: 'entretien', nom: 'Vidange et plaquettes', par: 'saison', departCentimes: 0, pasCentimes: 2500,
    precision: 'Aucune fourchette publiée : à toi de voir.', fourchettes: [],
  },
]

/** Le repère d'ensemble : une saison loisir de cinq à six journées. */
export const SAISON_LOISIR = { texte: '2 500 à 6 000 €', source: I10 }

export type Montants = Record<Cle, number>

export const montantsDeDepart = (): Montants =>
  Object.fromEntries(REPERES.map((r) => [r.cle, r.departCentimes])) as Montants

export type Estimation = {
  journees: number
  /** Dont celles qui ont un vrai prix d'inscription. */
  chiffrees: number
  parPoste: Montants
  totalCentimes: number
  /** Les postes laissés à zéro : ils ne sont pas gratuits, ils ne sont pas comptés. */
  nonComptes: string[]
}

/**
 * Dès qu'une date a un prix, il remplace la valeur de départ pour ses journées à
 * elle — et pour elles seules. Les autres gardent le repère, sinon le total
 * baisserait à mesure que la saison se remplit.
 */
export const estimer = (
  montants: Montants, journees: number,
  dates: readonly { jours: number; centimes: number | null }[] = [],
): Estimation => {
  const posees = dates.reduce((s, d) => s + d.jours, 0)
  const total = Math.max(journees, posees)
  const chiffrees = dates.filter((d) => d.centimes != null)
  const joursChiffres = chiffrees.reduce((s, d) => s + d.jours, 0)
  const parPoste = Object.fromEntries(REPERES.map((r) => [r.cle,
    r.cle === 'inscription'
      ? chiffrees.reduce((s, d) => s + d.centimes!, 0) + montants.inscription * (total - joursChiffres)
      : montants[r.cle] * (r.par === 'journée' ? total : total > 0 ? 1 : 0),
  ])) as Montants
  return {
    journees: total, chiffrees: joursChiffres, parPoste,
    totalCentimes: Object.values(parPoste).reduce((s, x) => s + x, 0),
    nonComptes: REPERES.filter((r) => montants[r.cle] === 0).map((r) => r.nom.toLowerCase()),
  }
}
