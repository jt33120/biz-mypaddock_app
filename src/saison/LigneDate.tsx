import type { ReactNode } from 'react'
import { anneeDe, caseDuJour, joursDeLaSemaine } from '../plan/ecrit'
import '../styles/lignes.css'

/**
 * UNE DATE, SUR UNE LIGNE — la même partout : le plan, le carnet, la page publique.
 *
 * La case dit quand, le milieu dit où et dans quel état, la droite porte LE nombre de la
 * ligne : un prix avant, un chrono après. La couleur de la case répète l'état, et le mot
 * est toujours écrit à côté : aucune couleur ne porte un sens seule.
 */
export function LigneDate({ date, jours = 1, annee, circuit, etat, note, droite }: {
  date: string
  jours?: number
  /** L'année qu'on est en train de lire. Elle ne s'écrit que si la ligne en change. */
  annee: number
  circuit: string
  /** Ce qui se dit après le jour de la semaine : « réservée », « Confirmé 3/4 ». */
  etat?: ReactNode
  note?: ReactNode
  droite?: ReactNode
}) {
  const { jour, mois } = caseDuJour(date, jours)
  return (
    <>
      <span className="ligne-quand">
        <b data-long={jour.length > 2 ? '1' : undefined}>{jour}</b> <span>{mois}</span>
        {anneeDe(date) !== annee && <> <span>{anneeDe(date)}</span></>}
      </span>
      <span className="ligne-ou">
        <b>{circuit}</b>
        <span className="ligne-etat">{joursDeLaSemaine(date, jours)}{etat && <> · {etat}</>}</span>
        {note && <span className="note">{note}</span>}
      </span>
      {droite}
    </>
  )
}
