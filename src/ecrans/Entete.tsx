import type { ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'

/**
 * LA BANDE DU HAUT — une seule, pour tous les écrans.
 *
 * Elle dit où l'on est, comment on en sort, et LE chiffre de l'écran quand il en a
 * un. Trois en-têtes différents finissaient toujours par diverger : l'un perdait son
 * retour, l'autre sa marge sous l'encoche.
 *
 * ⚠ LE RETOUR NOMME SA DESTINATION. « Retour » seul oblige à se souvenir d'où l'on
 * vient ; « Garage » le dit.
 */
export function Entete({ avant, titre, sous, droite, retour, onRetour, children }: {
  /** Ce qui se tape au-dessus du titre, quand ce n'est pas un retour. */
  avant?: ReactNode
  titre: ReactNode
  sous?: ReactNode
  /** Le chiffre de l'écran, à droite du titre. */
  droite?: ReactNode
  /** Le nom du lieu où mène le retour. Sans lui, pas de bouton. */
  retour?: string
  onRetour?: () => void
  children?: ReactNode
}) {
  return (
    <header className="entete">
      {retour && onRetour && (
        <button type="button" className="entete-retour" onClick={onRetour}>
          <ArrowLeft aria-hidden="true" /> {retour}
        </button>
      )}
      {avant}
      <div className="entete-rang">
        <div>
          <h1 className="titre">{titre}</h1>
          {sous && <p className="entete-sous">{sous}</p>}
        </div>
        {droite && <div className="entete-droite">{droite}</div>}
      </div>
      {children}
    </header>
  )
}
