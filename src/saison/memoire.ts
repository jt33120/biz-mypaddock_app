import { JOURNEES_DEPART, montantsDeDepart, REPERES, type Montants } from '../plan/reperes'
import type { DateRecue } from '../plan/lien'
import { estUnJour } from '../plan/ecrit'
import { JOURS_MAX } from '../plan/calcul'

/**
 * CE QUE LA PAGE RETIENT, ET OÙ — sur l'appareil, et nulle part ailleurs (FR-75).
 *
 * La clé porte le préfixe du produit : « Effacer » dans l'écran compte l'emporte
 * avec le reste.
 */
export const CLE_PAGE = 'mypaddock.page-saison'

export type DateAMoi = DateRecue & { aMoi: true }
export type Retenu = { montants: Montants; journees: number; dates: DateAMoi[] }

export const auDepart = (): Retenu => ({ montants: montantsDeDepart(), journees: JOURNEES_DEPART, dates: [] })

const montant = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= 9_999_900

/** Tout ce qui est rangé se relit avec méfiance : une version future, ou une main
 *  dans les outils du navigateur, ne doit pas rendre une page blanche. */
export const relire = (brut: string | null): Retenu => {
  const d = auDepart()
  try {
    const x = JSON.parse(brut ?? 'null') as Partial<Retenu> | null
    if (!x) return d
    for (const { cle } of REPERES) if (montant(x.montants?.[cle])) d.montants[cle] = x.montants![cle]
    if (Number.isInteger(x.journees) && x.journees! >= 1 && x.journees! <= 60) d.journees = x.journees!
    d.dates = (Array.isArray(x.dates) ? x.dates : []).slice(0, 60)
      .filter((y) => estUnJour(y?.date) && typeof y.circuit === 'string' && y.circuit.trim() !== ''
        && Number.isInteger(y.jours) && y.jours >= 1 && y.jours <= JOURS_MAX)
      .map((y) => ({
        date: y.date, jours: y.jours, circuit: y.circuit.slice(0, 60), organisateur: null,
        prixCentimes: montant(y.prixCentimes) ? y.prixCentimes : null,
        prixJusquau: null, prixEnsuiteCentimes: null, lien: null, aMoi: true,
      }))
    return d
  } catch { return d }
}
