import { direLePrix, montantDe, prixAu } from '../plan/calcul'
import { formaterEuros, jourComplet, joursDe } from '../plan/ecrit'
import type { DateRecue } from '../plan/lien'
import { LigneDate } from './LigneDate'

export type DateACocher = DateRecue & {
  /** Déjà au plan ou au carnet : on la signale, et elle arrive décochée. */
  connue?: boolean
}

/** La clé d'une date reçue. Deux organisateurs peuvent proposer le même jour. */
export const cleDe = (d: DateRecue): string =>
  [d.date, d.jours, d.circuit, d.organisateur, d.prixCentimes].join('|')

/** Deux groupes du même jour, au même prix, font deux lignes identiques chez un
 *  organisateur : une seule case, sinon cocher l'une compterait les deux. */
export const sansDoublon = <T extends DateRecue>(l: readonly T[]): T[] =>
  [...new Map(l.map((d) => [cleDe(d), d])).values()]

/** Le site où mène « Réserver », écrit : un lien reçu peut mener n'importe où. */
const siteDe = (lien: string): string => {
  try { return new URL(lien).hostname.replace(/^www\./, '') } catch { return '' }
}

/**
 * DES DATES À COCHER — les mêmes dans le carnet et sur la page publique.
 *
 * Une case par ligne entière, pas un carré de vingt pixels. Le lien de
 * réservation reste à côté, jamais dedans : cocher ne doit pas faire partir.
 */
export function ChoixDates({ dates, cochees, jour, annee, onBasculer, onOter }: {
  dates: readonly DateACocher[]
  cochees: ReadonlySet<string>
  jour: string; annee: number
  onBasculer: (cle: string) => void
  /** De quoi retirer une date qu'on a tapée soi-même. Une date reçue se décoche. */
  onOter?: (d: DateACocher) => (() => void) | null
}) {
  return (
    <ul className="choix-dates">
      {dates.map((d) => {
        const cle = cleDe(d)
        const oui = cochees.has(cle)
        const prix = prixAu(d, jour)
        const montant = montantDe(prix)
        const oter = onOter?.(d)
        const passee = joursDe(d.date, d.jours).every((j) => j < jour)
        const suite = prix.genre === 'absent' || prix.genre === 'fixe' ? null : direLePrix(prix, annee)
        const dit = [d.organisateur, suite].filter(Boolean).join(' · ')
        const etat = [passee && 'passée', d.connue && 'déjà dans ta saison'].filter(Boolean).join(', ')
        return (
          <li key={cle} data-jour={d.date}>
            <button type="button" className="coche ligne-date choix-date" role="checkbox" aria-checked={oui}
                    data-actif={oui ? '1' : '0'} onClick={() => onBasculer(cle)}
                    aria-label={[joursDe(d.date, d.jours).map((j) => jourComplet(j, annee)).join(' et '),
                      d.circuit, d.organisateur, `inscription : ${direLePrix(prix, annee)}`,
                      d.connue && 'déjà dans ta saison'].filter(Boolean).join(', ')}>
              <LigneDate date={d.date} jours={d.jours} annee={annee} circuit={d.circuit} etat={etat} note={dit}
                         droite={montant == null
                           ? <span className="ligne-sans-prix">sans prix</span>
                           : <span className="chiffre ligne-nombre">{formaterEuros(montant)}</span>} />
            </button>
            {d.lien && !passee && (
              <a className="lien" href={d.lien} target="_blank" rel="noopener noreferrer"
                 aria-label={`Réserver ${d.circuit}, ${jourComplet(d.date, annee)}, sur ${siteDe(d.lien)}`}>
                Réserver sur {siteDe(d.lien)}
              </a>
            )}
            {oter && (
              <button type="button" className="lien destructif" onClick={oter}
                      aria-label={`Retirer ${d.circuit}, ${jourComplet(d.date, annee)}`}>Retirer</button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
