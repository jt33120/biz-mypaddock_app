import { useState, type ReactNode } from 'react'
import { MoreHorizontal } from 'lucide-react'
import type { PowerSyncDatabase } from '@powersync/web'
import {
  formaterChrono, formaterEuros, supprimerRoulage, type ContenuDuRoulage, type listerRoulages,
} from '../db/depot'
import { aujourdhui, estAVenir } from '../db/vecu'
import { anneeDe, compter, jourComplet } from '../plan/ecrit'
import { LigneDate } from '../saison/LigneDate'
import { useGeste } from './geste'
import { useGlissement } from './glissement'
import { Icone } from './Icones'

export type Liste = Awaited<ReturnType<typeof listerRoulages>>

/**
 * UNE JOURNÉE, ET LE MOYEN DE LA RETIRER.
 *
 * Ce bouton manquait, et son absence a coûté cher : Julian s'est retrouvé avec
 * vingt-cinq roulages là où il en avait saisi cinq, sans aucun moyen d'en
 * effacer un. Une liste fausse qu'on ne peut pas corriger n'est pas une gêne
 * d'affichage — c'est la fin de la saisie.
 *
 * DEUX TAPS, et le second est explicite. Un roulage porte ses sessions, ses
 * tours, ses photos et ses gestes : il n'y a pas d'annulation après coup, donc
 * il y a une question avant. Le mot « définitivement » y est parce qu'il est
 * vrai.
 */
export function LigneRoulage({ db, r, annee, montant, note, onOuvrir, onModifier, onEcrit, onACote }: {
  db: PowerSyncDatabase; r: Liste[number]
  /** L'année regardée : une journée d'une autre année écrit la sienne. */
  annee: number
  /** Ce que coûte la place, tant que la journée n'a pas eu lieu. Après, c'est le
   *  meilleur tour qui prend cette place. */
  montant?: ReactNode
  note?: ReactNode
  onOuvrir: (id: string) => void
  onModifier: (id: string) => void; onEcrit: () => void
  /** Ce que le plan est seul à porter : l'à-côté prévu, la note. */
  onACote?: () => void
}) {
  const [confirme, setConfirme] = useState(false)
  const glisse = useGlissement()
  const [retirer, occupe] = useGeste(async () => {
    await supprimerRoulage(db, r.id)
    onEcrit()
  })
  const aVenir = estAVenir(r.date_jour)
  const chronoAccessible = r.meilleur != null
    ? `chrono ${formaterChrono(r.meilleur)}` : aVenir ? 'à venir' : 'aucun chrono'
  // Une journée à venir n'a pas de crash « à renseigner » (FR-80).
  const crashAccessible = r.chutes > 0
    ? r.chutes === 1 ? 'Crash documenté' : `${r.chutes} crashs documentés`
    : aVenir ? null
    : r.crash_statut === 'aucun' ? 'Aucun crash déclaré' : 'Crash à renseigner'
  const quand = jourComplet(r.date_jour, anneeDe(aujourdhui()))
  const groupe = r.groupe_nom && `${r.groupe_nom}${r.groupe_rang ? ` ${r.groupe_rang}/${r.groupe_total}` : ''}`

  /* ⚠ LA PHRASE NOMME CE QUI EST LÀ. La suppression emporte aussi les gestes,
     la checklist et LES DÉPENSES DE LA JOURNÉE : promettre moins que ce qu'on
     détruit est le seul mensonge qu'un produit ne peut pas se permettre sur son
     unique geste irréversible. Les comptes descendent avec la liste, donc la
     phrase est là au tap — une confirmation qui attend une requête est une
     confirmation qu'on tape deux fois. */
  const enumere = (c: ContenuDuRoulage): string => {
    const p: string[] = []
    if (c.sessions) p.push(compter(c.sessions, 'session chronométrée', 'sessions chronométrées'))
    if (c.photos) p.push(compter(c.photos, 'photo', 'photos'))
    if (c.gestes) p.push(compter(c.gestes, 'geste déclaré', 'gestes déclarés'))
    if (c.chutes) p.push(compter(c.chutes, 'crash documenté', 'crashs documentés'))
    if (c.depenses) p.push(`${compter(c.depenses, 'dépense', 'dépenses')} — ${formaterEuros(c.depenses_centimes)}`)
    if (c.checklist) p.push('sa checklist')
    if (!p.length) return ''
    return p.length === 1 ? p[0] : `${p.slice(0, -1).join(', ')} et ${p[p.length - 1]}`
  }

  return (
    <div className="ligne-glissante" data-ouvert={glisse.ouvert ? '1' : '0'}
         data-roulage-id={r.id} data-jour={r.date_jour}>
      {/* ⚠ `touch-action: pan-y` VIT DANS LA FEUILLE, SUR CETTE CLASSE. Sans lui
          le navigateur ne sait pas qu'il garde le défilement vertical pour lui,
          et une liste qu'on fait défiler s'entrouvre sous le pouce. */}
      <div className="ligne-corps">
        <div className="ligne-date glissable" {...glisse.liaisons} data-etat={aVenir ? 'reservee' : 'roulee'}
             role="button" tabIndex={0}
             aria-label={['Ouvrir ' + r.circuit_nom, quand, chronoAccessible, crashAccessible]
               .filter(Boolean).join(', ')}
             onClick={() => { if (!glisse.ouvert) onOuvrir(r.id) }}
             onKeyDown={(e) => {
               if (!glisse.ouvert && (e.key === 'Enter' || e.key === ' ')) {
                 e.preventDefault(); onOuvrir(r.id)
               }
             }}>
          <LigneDate date={r.date_jour} annee={annee} circuit={r.circuit_nom || 'Circuit non noté'}
                     etat={aVenir ? 'Réservée' : groupe}
                     note={<>
                       {r.chutes > 0 && (
                         <span className="marqueur-crash">
                           <Icone nom="impact" taille={14} />
                           {r.chutes === 1 ? 'Crash' : `${r.chutes} crashs`}
                         </span>
                       )}
                       {note}
                     </>}
                     droite={r.meilleur != null
                       ? <span className="chiffre ligne-nombre">{formaterChrono(r.meilleur)}</span> : montant} />
        </div>
        <button className="ligne-options" aria-expanded={glisse.ouvert}
                aria-label={`Options pour ${r.circuit_nom}, ${quand}`}
                onClick={() => { if (glisse.ouvert) glisse.fermer(); else glisse.ouvrir() }}>
          <MoreHorizontal aria-hidden="true" />
        </button>
      </div>

      {confirme ? (
        <div className="pile ligne-question">
          <p className="note">
            {enumere(r)
              ? <>Cette journée part définitivement, avec {enumere(r)}.</>
              : <>Cette journée ne contient rien d'autre : elle part seule.</>}
          </p>
          <div className="deux-gestes">
            {/* ⚠ CE BOUTON ET « AJOUTER À ENTRETIEN » PORTAIENT LE MÊME DESSIN.
                `.bouton.secondaire` servait indifféremment à ajouter et à
                détruire : gants aux mains, on tape la forme reconnue avant
                d'avoir fini de lire. Le destructif a maintenant sa forme à lui,
                et elle ne se confond avec rien. */}
            <button className="bouton destructif" disabled={occupe} onClick={() => void retirer()}>
              {occupe ? 'suppression…' : 'Retirer définitivement'}
            </button>
            <button className="lien" onClick={() => setConfirme(false)}>Garder</button>
          </div>
        </div>
      ) : (
        /* ─── LES LANGUETTES — récit 22.2 ───────────────────────────────────
           ⚠ ELLES SONT DANS LE DOM EN PERMANENCE, et c'est délibéré. Rendues
           seulement quand le glissement a eu lieu, elles seraient introuvables
           au clavier et muettes pour un lecteur d'écran : EXPERIENCE.md:46
           interdit tout geste caché comme SEUL chemin. Le glissement les rend
           VISIBLES ; il ne les fait pas exister.

           ⚠ ET RIEN N'EST DÉTRUIT PAR LE GESTE. « Supprimer » ouvre la même
           confirmation qu'avant : le glissement remplace le premier tap, jamais
           le second. La phrase qui nomme ce qui part reste le dernier mot. */
        <div className="languettes">
          {/* ⚠ ELLES PORTENT `lien` ET `lien destructif`, PAS UNE FORME À ELLES.
              Ce qui détruit est compté — un essai unitaire recompte les
              `.bouton.destructif` et les `.lien.destructif` contre le nombre
              écrit dans systeme.css — et une troisième forme sortirait de ce
              compte sans que rien ne le dise. C'est le conteneur `.languettes`
              qui leur donne leur taille de cible (NFR-8, 56 px) et leur partage
              de largeur, pas leur classe. */}
          <button className="lien" onClick={() => { glisse.fermer(); onModifier(r.id) }}
                  aria-label={`Modifier cette journée, ${r.circuit_nom}, ${quand}`}>
            Modifier cette journée
          </button>
          {onACote && (
            <button className="lien" onClick={() => { glisse.fermer(); onACote() }}
                    aria-label={`À côté et note, ${r.circuit_nom}, ${quand}`}>À côté et note</button>
          )}
          <button className="lien destructif"
                  onClick={() => { glisse.fermer(); setConfirme(true) }}
                  aria-label={`Retirer cette journée, ${r.circuit_nom}, ${quand}`}>
            Retirer cette journée
          </button>
        </div>
      )}
    </div>
  )
}
