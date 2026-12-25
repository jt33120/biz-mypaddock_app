import type { PowerSyncDatabase } from '@powersync/web'
import { Preparation } from './Preparation'
import { Checklist } from './Checklist'
import { Objectifs } from './Objectifs'
import { direAVenir, direLeJour, ecartJours } from '../db/accueil'
import { aujourdhui } from '../db/vecu'
import type { Tache } from '../db/preparation'

/**
 * LA JOURNÉE QUI N'A PAS ENCORE EU LIEU — récit 17.2.
 *
 * ⚠ CE N'EST PAS UNE FONCTIONNALITÉ NEUVE, C'EST UN CHEMIN QUI CESSE DE MENTIR.
 *
 * Tout ce que cet écran rend existait déjà. Ce qui n'existait pas, c'était le
 * moyen d'y arriver : le tap sur « Prochain roulage » ouvrait le BILAN, et le
 * bilan d'une journée qui n'a pas eu lieu affiche « Meilleur tour du jour — »,
 * « Sessions 0 », le bloc des chutes, et propose « Saisir une session » en
 * bouton primaire pleine largeur. L'application demandait le chrono et la chute
 * d'une journée où le pilote n'était pas encore allé.
 *
 * ⚠ DEUX LISTES, ET ELLES NE SE MÉLANGENT PAS. C'est la seule règle de mise en
 * page qui compte ici, et elle est déjà dans le code (`CHARGEMENT`,
 * src/db/checklist.ts) :
 *
 *   · « AVANT D'Y ALLER » — ce qu'on FAIT avant. Dérivé de ce que le pilote a
 *     saisi, non cochable, chaque ligne mène là où elle se règle vraiment.
 *   · « CHARGEMENT » — ce qu'on EMPORTE. Composé une fois, cochable, il reste
 *     attaché à la journée comme trace.
 *
 * Elles vivaient sur deux écrans — la préparation sur l'accueil, le chargement
 * derrière un tap dans le bilan. Elles sont réunies ICI, sur la journée, parce
 * que c'est là qu'on les cherche le jeudi soir. Réunies, pas fusionnées : on
 * peut avoir tout chargé et n'avoir pas payé.
 *
 * ⚠ ET RIEN N'EST FERMÉ. « Saisir une session » est là, en lien discret : si le
 * pilote roule le jour même et veut entrer son chrono, le chemin existe. On
 * change ce qui est PROPOSÉ EN PREMIER, on ne condamne aucune porte — et à la
 * première session saisie, cet écran s'efface de lui-même au profit du bilan
 * (`sePrepare`, src/db/vecu.ts).
 *
 * ⚠ CETTE PROMESSE ÉTAIT TENUE POUR LE CHRONO SEUL, ET FAUSSE POUR SIX AUTRES
 * PORTES — la revue de l'épique 17 l'a relevé, et c'est le défaut le plus cher
 * de l'écran. Sur une journée datée du JOUR MÊME, `sePrepare` est vrai : c'est
 * cet écran-ci que le pilote ouvre au paddock, et il venait de perdre en
 * silence les photos, « Déclarer un geste », « J'ai chuté ce jour-là », ce que
 * la journée a coûté, « Ajouter une dépense », le récapitulatif et
 * l'interrupteur de visibilité. Ce sont EXACTEMENT les gestes du jour même : on
 * photographie, on chute, on paie le jour où l'on y est.
 *
 * Elles sont donc toutes ici, EN SECOND RANG — après ce qui prépare, jamais
 * avant : ce qui est proposé en premier reste « Avant d'y aller » et le
 * chargement. Et elles arrivent par INJECTION plutôt que par montage : ce sont
 * les nœuds mêmes du bilan, composés une seule fois dans src/App.tsx. Un second
 * `<Photos>` écrit ici aurait divergé du premier à la première correction —
 * c'est la même règle que la checklist, qui se DÉPLACE et ne se duplique pas.
 *
 * ⚠ AUCUN COMPTEUR, AUCUNE CERTIFICATION. Ni « 4 sur 7 », ni pourcentage, ni
 * barre qui se remplit, ni « prêt ». Et rien ne dit combien de jours il
 * « reste » pour préparer : « dans 23 jours » est un fait, « il te reste
 * 23 jours » est une échéance déguisée.
 */
export function Journee({
  db, r, photos, chutes, cout, tenue, visibilite, onAller, onSession, onCircuit, onAccueil, onRecap,
}: {
  db: PowerSyncDatabase
  r: { id: string; circuit: string; date: string; machine_id: string | null }
  /** LES CINQ BLOCS QUI VALENT DES DEUX CÔTÉS. Ce sont les mêmes nœuds que ceux
   *  du bilan, composés dans src/App.tsx et passés aux deux écrans : deux
   *  compositions séparées auraient divergé. Quatre d'entre eux viennent du
   *  bilan — ce sont les portes qui s'étaient refermées ici en silence ; la
   *  tenue, elle, se déclare surtout AVANT et se relit après, donc elle est
   *  partagée dès sa naissance et pour la même raison. */
  photos: React.ReactNode
  chutes: React.ReactNode
  cout: React.ReactNode
  tenue: React.ReactNode
  visibilite: React.ReactNode
  /** Chaque ligne dérivée MÈNE QUELQUE PART — c'est la même promesse que sur
   *  l'accueil, et elle est portée par le même composant. */
  onAller: (vers: Tache['vers']) => void
  onSession: () => void
  onCircuit: () => void
  onAccueil: () => void
  onRecap: () => void
}) {
  const jours = ecartJours(aujourdhui(), r.date)
  /** ⚠ LE JOUR DIT, TOUT EST LÀ ; AVANT, RIEN N'INTERROGE (FR-80). Un crash, un
   *  chrono, un récapitulatif n'existent pas trois mois avant la journée — et
   *  « As-tu chuté ? » sous une date d'avril lue en décembre est la seule
   *  question d'un écran qui devrait n'en poser aucune. Ils reviennent le matin
   *  même : le défaut de l'épique 17 était de les perdre AU PADDOCK. */
  const leJourVenu = jours <= 0

  return (
    <section className="garage journee-page">
      <header className="garage-tete">
        <button className="lien" onClick={onAccueil}>← accueil</button>
        {/* « dans 12 jours », « demain », « aujourd'hui » — un fait, jamais un
            décompte. `direAVenir` porte déjà la clause FR-13 et ses interdits :
            pas d'impératif, pas d'exclamation, aucun mot de rareté. */}
        <p className="libelle">{direAVenir(jours)}</p>
      </header>

      <div className="garage-titre">
        <p className="marque">tu y vas</p>
        <h1 className="modele">{r.circuit}</h1>
        <p className="sous-titre">{direLeJour(r.date)}</p>
      </div>

      <button className="lien" onClick={onCircuit}>Ce que tu sais de ce circuit</button>

      {/* ① CE QU'ON FAIT AVANT. Dérivée, non cochable, et son champ d'ajout est
          l'action première de l'écran : ce que le pilote sait, lui, et que le
          produit ne peut pas dériver — « prévenir Ludo », « passer chercher le
          bidon ». */}
      <Preparation db={db} ajoutPrimaire
                   roulage={{ id: r.id, machineId: r.machine_id, date: r.date }}
                   onAller={onAller} />

      {/* ② CE QU'ON VIENT CHERCHER — récit 17.5. Il vient APRÈS ce qu'il faut
          faire et AVANT ce qu'il faut charger : le jeudi soir on règle d'abord
          ce qui bloque (payer, réparer), et ce qu'on vient travailler se pose
          quand la journée est acquise. Rien ne s'y coche, et rien n'en remonte
          sur la courbe. */}
      <Objectifs db={db} roulage={{ id: r.id, circuit: r.circuit }} />

      {/* ③ CE QU'ON EMPORTE. Le composant se DÉPLACE, il ne se duplique pas :
          c'est celui du bilan, monté ici. Une seconde checklist écrite à part
          aurait pris du retard sur la première dès la semaine suivante. */}
      <Checklist db={db} roulageId={r.id} jour={r.date} />

      {/* ④ CE QU'ON PORTE. Le bloc prolonge le chargement plutôt qu'il ne
          l'interrompt : la checklist dit qu'on emporte un casque et une
          combinaison, la tenue dit LESQUELS. C'est encore de la préparation, il
          reste donc au premier rang, juste à la fin.

          ⚠ AUCUNE DES DEUX PIÈCES N'EST EXIGÉE, et rien ne le réclame : une
          journée sans tenue déclarée est un état valide (AD-2). Le bloc ne compte
          rien, ne se remplit pas, et se tait entièrement quand il n'y a ni pièce
          liée ni pièce à choisir. */}
      {tenue}

      {/* ─── ⑤ LE SECOND RANG — LES GESTES DU JOUR MÊME ───────────────────
          Le pilote est au paddock : il photographie, il déclare un geste, il
          chute, il paie. Aucun de ces gestes n'appartient au bilan plutôt qu'à
          la préparation — ils appartiennent à la JOURNÉE, et l'écran qui la
          porte doit les porter tous. Ils sont en second rang, pas en premier :
          ce qu'on propose d'abord reste ce qui prépare. */}
      {photos}

      {leJourVenu && chutes}

      {cout}

      {/* Le récapitulatif se compose de ce qui existe : sur une journée sans
          chrono il montre ses photos et ses gestes, et c'est un état juste. Il
          n'a pas à disparaître parce que la journée n'a pas de meilleur tour. */}
      {leJourVenu && (
        <button className="bouton secondaire" onClick={onRecap}>Voir le récapitulatif</button>
      )}

      {/* FR-19 — l'interrupteur du cercle, roulage par roulage. Il se règle le
          jour même aussi bien que le soir : le retirer d'ici obligeait à
          attendre la première session pour pouvoir décider. */}
      {leJourVenu && visibilite}

      {/* ⚠ IL EST DISCRET, ET C'EST TOUTE LA DÉCISION. En bouton primaire
          pleine largeur, il redemanderait le chrono d'une journée qui n'a pas
          eu lieu — c'est exactement le défaut qu'on retire. En lien, il reste
          atteignable pour le pilote qui rentre du circuit le soir même. */}
      {leJourVenu && <button className="lien" onClick={onSession}>Saisir une session</button>}
    </section>
  )
}
