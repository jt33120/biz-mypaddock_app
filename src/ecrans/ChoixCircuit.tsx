import { useEffect, useState } from 'react'
import type { PowerSyncDatabase } from '@powersync/web'
import { circuitsProposes, type Propose } from '../db/depot'

/**
 * LE CHOIX DU CIRCUIT — une liste qui propose, un champ qui décide.
 *
 * L'ordre des propositions est celui d'un pilote, pas celui d'un annuaire : ses
 * circuits d'abord, le plus récent en tête, puis le référentiel. Sur onze
 * ouvertures par an, la bonne réponse est presque toujours l'un des deux
 * derniers roulages — et elle s'atteint alors en un seul geste, ganté.
 *
 * ⚠ LE CHAMP RESTE LIBRE. Aucune proposition n'est imposée, aucune saisie n'est
 * refusée parce qu'elle est absente de la liste, et rien n'annonce qu'un circuit
 * est « inconnu » : le produit énonce, il ne corrige pas (FR-13). Un circuit
 * privé se saisit exactement comme Pau-Arnos.
 */
export function ChoixCircuit({ db, valeur, sur }: {
  db: PowerSyncDatabase; valeur: string; sur: (nom: string) => void
}) {
  const [propositions, setPropositions] = useState<Propose[]>([])
  useEffect(() => {
    let vivant = true
    // AU REPOS, LA LISTE EST COURTE — trois rangs, pas six. La capture de
    // l'essai l'a montré sans appel : six propositions poussaient la date, le
    // groupe et « Continuer » hors de l'écran, et le pilote devait faire défiler
    // une liste qu'il n'avait pas demandée pour atteindre le bouton. Dès qu'il
    // tape, il cherche : la liste peut alors s'allonger, le clavier occupe de
    // toute façon le bas de l'écran.
    void circuitsProposes(db, valeur, valeur.trim() ? 6 : 3)
      .then((c) => { if (vivant) setPropositions(c) })
    return () => { vivant = false }
  }, [db, valeur])

  return (
    <>
      <input className="champ" value={valeur} onChange={(e) => sur(e.target.value)}
             placeholder="Pau-Arnos" autoComplete="off" aria-label="Circuit" />
      {propositions.length > 0 && (
        <div className="circuits">
          {propositions.map((c) => (
            <button key={c.nom} className="circuit" type="button" onClick={() => sur(c.nom)}>
              <span className="nom">{c.nom}</span>
              {c.source === 'deja' && <span className="libelle">déjà roulé</span>}
            </button>
          ))}
        </div>
      )}
    </>
  )
}
