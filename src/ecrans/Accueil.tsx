import { useEffect, useState } from 'react'
import type { PowerSyncDatabase } from '@powersync/web'
import { ChevronRight } from 'lucide-react'
import { PRODUCT_NAME } from '../product'
import { direLAbri, proposerInstallation, type Abri } from '../db/abri'
import { direAVenir, direPasse, type Source } from '../db/accueil'
import { horsDesJournees, jaugeBudget } from '../db/budget'
import {
  chiffresChoisis, ETIQUETTES, MAX, poserChiffres, valeurs, type Cle, type Valeur,
} from '../db/chiffres'
import { formaterChrono, formaterEuros } from '../db/depot'
import { lireSaison, type SaisonDuPlan } from '../db/plan'
import { aujourdhui } from '../db/vecu'
import { direCeQuiManque, montantDe, NOM_ETAT, prixAu } from '../plan/calcul'
import { ajouterJours, compter, enJournees, jourComplet, jourDuMois } from '../plan/ecrit'
import { NoterUneDepense } from './Budget'
import { lettres } from './lettres'
import { Preparation } from './Preparation'
import { TeteRepli } from './Repli'

/* ─── L'ACCUEIL — ce qui est le plus proche dans le temps ──────────────────
   UJ-2 : on n'ouvre jamais sur du vide, et jamais sur des cadres en attente.

   DEUX ZONES, et leur propriété n'est pas la même.

   · LA BANDE ROUGE est en tête et APPARTIENT AU SYSTÈME (FR-15). Le pilote n'y
     touche pas : c'est le produit qui décide de ce qui est le plus proche dans le
     temps, et c'est ce qui lui permet de changer tout seul entre deux roulages sans
     que rien n'ait tourné pendant la fermeture (AD-6).
   · LES CHIFFRES sont en dessous et appartiennent au pilote.

   FR-13, testé ligne par ligne : chaque libellé ÉNONCE UN FAIT et jamais une échéance
   ni une injonction. Pas d'impératif, pas d'exclamation, pas de mot de rareté. Un
   libellé qui y échoue est un défaut au même titre qu'un calcul faux. */
export function Accueil({ db, src, conseil, abri, annee, depenseNote, onNouveau, onOuvrir, onPlan, onLegal, onGarage, onDepense, onAller }: {
  db: PowerSyncDatabase; src: Source | null; conseil: string | null; abri: Abri | null
  annee: number; onPlan: () => void
  depenseNote: string | null
  onNouveau: () => void; onOuvrir: (id: string) => void
  onLegal: () => void
  onGarage: () => void
  onDepense: () => void
  /** Chaque tâche de préparation MÈNE QUELQUE PART. Une liste de rappels dont
   *  les lignes ne mènent nulle part se lit une fois et ne se relit jamais. */
  onAller: (vers: 'atelier' | 'usure' | 'budget', roulageId: string) => void
}) {
  const inconnu = src?.genre === 'vide'
  const annonce = src && src.genre !== 'vide' ? annoncer(src, annee) : null
  const ouvrir = () => {
    if (!src) return
    if (src.genre === 'a_venir' || src.genre === 'dernier') onOuvrir(src.roulage.id)
    else if (src.genre === 'piece' || src.genre === 'reparations') onGarage()
    else onPlan()
  }
  return (
    <>
      <header className="entete entete-accueil" data-genre={src?.genre}>
        <div className="accueil-rang">
          <span className="accueil-marque">{PRODUCT_NAME}</span>
          <span>Saison {annee}</span>
        </div>
        {/* RIEN DE SAISI : la phrase dit ce que fait le produit (FR-78). Un inconnu ne
            devine pas à quoi sert un carnet de roulage. */}
        {inconnu && (
          <h1 className="titre accueil-phrase">Pose ta saison, sache ce qu’elle coûte, garde ta moto prête.</h1>
        )}
        {annonce && (<>
          <p className="accueil-quand">
            {annonce.quand}
            {annonce.dit && <span className="pour-la-voix">, {annonce.dit}</span>}
            <ChevronRight aria-hidden="true" />
          </p>
          <h1 className="titre accueil-nom" style={{ '--lettres': lettres(annonce.titre) } as React.CSSProperties}>
            {annonce.titre}
          </h1>
          {annonce.detail && <p className="accueil-detail">{annonce.detail}</p>}
        </>)}
        <div className="accueil-scene">
          {annonce?.plaque ? (
            // Le nombre et son mot sont déjà dans la phrase du haut, pour qui l'écoute.
            <div aria-hidden={annonce.dit ? 'true' : undefined}>
              <p className="plaque" data-long={annonce.plaque.valeur.length > 3 ? '1' : undefined}>
                <span>{annonce.plaque.valeur}</span>
              </p>
              {annonce.plaque.mot && <p className="plaque-mot">{annonce.plaque.mot}</p>}
            </div>
          ) : <div />}
          <img src="/images/livree-moto.webp" alt="" width="800" height="620" fetchPriority="high" />
        </div>
        {/* Toute la bande se tape : on vise un circuit de vingt centimètres carrés, pas
            un lien. Le bouton est POSÉ dessus, parce qu'un titre ne vit pas dans un bouton. */}
        {annonce && (
          <button type="button" className="time-card" onClick={ouvrir}
                  aria-label={`Ouvrir ${annonce.ouvrir}`} />
        )}
      </header>

      {depenseNote && <p className="texte accueil-note" role="status">{depenseNote}</p>}

      <div className="accueil-corps">
        <div className="pile accueil-saison">
          {inconnu ? (
            <button className="bouton" onClick={onPlan}>Poser ma saison</button>
          ) : src && (<>
            <Argent db={db} annee={annee} />
            <ZoneChiffres db={db} />
            <button className="bouton" onClick={onPlan}>Ouvrir ma saison</button>
          </>)}
          {/* La saisie vit sur tout accueil, même sans roulage : un achat existe toute
              l'année. Le formulaire s'ouvre sur sa page. */}
          <div className="deux-gestes">
            <button className="bouton secondaire" onClick={onNouveau}>
              {inconnu ? 'Saisir mon premier roulage' : 'Saisir un roulage'}
            </button>
            <NoterUneDepense onOuvrir={onDepense} />
          </div>
        </div>
        <div className="pile accueil-suite">
          {/* ⚠ LA PRÉPARATION N'APPARAÎT QUE SUR UN ROULAGE À VENIR, et jamais sur le
              dernier vécu. « Ce qui reste à faire » sur une journée déjà passée serait un
              reproche, et le produit ne reproche rien. */}
          {src?.genre === 'a_venir' && (
            <Preparation db={db} repliable
                         roulage={{ id: src.roulage.id, machineId: src.roulage.machine_id,
                                    date: src.roulage.date_jour }}
                         onAller={(vers) => onAller(vers, src.roulage.id)} />
          )}
          {/* ⚠ IL EST ICI, ET PAS DANS L'ÉCRAN DU COMPTE. Celui que ça menace est
              justement celui qui n'a pas de compte : un inconnu venu d'une publicité qui
              saisit sa première journée dans un onglet. Le mettre derrière le compte,
              c'est le montrer à ceux qui sont déjà protégés. */}
          <Abrite abri={abri} />
          {conseil && <Conseil texte={conseil} />}
          <button className="lien discret a-propos" onClick={onLegal}>à propos</button>
        </div>
      </div>
    </>
  )
}

/* ─── CE QUE LA BANDE ANNONCE ──────────────────────────────────────────────── */

type Annonce = {
  quand: string
  titre: string
  detail?: string
  plaque?: { valeur: string; mot?: string }
  /** La même chose que la plaque, en une phrase pour qui l'écoute. */
  dit?: string
  /** La fin de « Ouvrir… ». */
  ouvrir: string
}

/** « 105 / jours avant ». ⚠ « jours avant » énonce ; « plus que 105 jours »
 *  presserait. Le jour même et la veille se disent en un mot, jamais en chiffre. */
const plaqueDuJour = (jours: number): Annonce['plaque'] =>
  jours <= 0 ? { valeur: 'Aujourd’hui' } : jours === 1 ? { valeur: 'Demain' }
    : { valeur: String(jours), mot: 'jours avant' }

const annoncer = (src: Exclude<Source, { genre: 'vide' }>, annee: number): Annonce => {
  switch (src.genre) {
    case 'a_venir': {
      const r = src.roulage
      // FR-12 : sur un roulage à venir, le seul chiffre qui a du sens est le meilleur
      // tour DÉJÀ FAIT ICI. Pas un objectif, pas un écart à combler.
      return {
        quand: `Prochain roulage, ${jourComplet(r.date_jour, annee)}`, titre: r.circuit_nom,
        detail: src.meilleurIci != null
          ? `Ton meilleur tour ici : ${formaterChrono(src.meilleurIci)}` : 'Jamais roulé ici',
        plaque: plaqueDuJour(src.jours), dit: direAVenir(src.jours),
        ouvrir: `la journée à ${r.circuit_nom}`,
      }
    }
    /* UNE DATE POSÉE, RIEN ENCORE DE RÉSERVÉ. Elle tient la place de la prochaine journée
       tout l'hiver, avec son état : « retenue » n'est pas « réservée ». */
    case 'plan': {
      const d = src.date
      const montant = montantDe(prixAu(d, aujourdhui()))
      return {
        quand: `Prochaine date, ${jourComplet(d.date, annee)}`, titre: d.circuit,
        detail: `${NOM_ETAT[d.etat][0].toUpperCase()}${NOM_ETAT[d.etat].slice(1)}, `
          + (montant == null ? 'sans prix' : formaterEuros(montant)),
        plaque: plaqueDuJour(src.jours), dit: direAVenir(src.jours), ouvrir: 'ma saison',
      }
    }
    case 'dernier': {
      const r = src.roulage
      // Le coût s'affiche s'il existe, et RIEN ne le réclame s'il n'existe pas : l'accueil
      // montre ce qu'on a envie de voir, jamais ce qu'on a oublié de faire.
      return {
        quand: `Dernier roulage, ${direPasse(src.jours)}`, titre: r.circuit_nom,
        detail: [compter(r.sessions, 'session', 'sessions'),
          r.cout_centimes > 0 && formaterEuros(r.cout_centimes)].filter(Boolean).join(', '),
        plaque: r.meilleur != null
          ? { valeur: formaterChrono(r.meilleur), mot: 'meilleur tour du jour' } : undefined,
        ouvrir: `la journée à ${r.circuit_nom}`,
      }
    }
    /* ─── LES QUATRE SOURCES DE L'ATELIER — épique 9 ────────────────────────
       Chacune énonce UN FAIT et ne demande rien (FR-13). Aucune ne porte de compteur à
       rebours, aucune ne dit ce qui reste à faire, et aucune ne désigne une saisie
       manquante. */
    case 'anniversaire': return {
      quand: `Il y a ${src.ans === 1 ? 'un an' : `${src.ans} ans`}, jour pour jour`,
      titre: src.libelle, detail: `à ${src.circuit}`, ouvrir: 'ma saison',
    }
    // Une date APPROXIMATIVE se dit approximative : un nombre de jours sur la plaque
    // inventerait une précision que le pilote n'a pas donnée.
    case 'evenement': return {
      quand: src.jours == null ? 'Tu vises'
        : `Tu vises, vers le ${jourDuMois(ajouterJours(aujourdhui(), src.jours), annee)}`,
      titre: src.libelle,
      detail: src.centimes != null ? `environ ${formaterEuros(src.centimes)} estimés` : undefined,
      ouvrir: 'ma saison',
    }
    case 'piece': return {
      quand: 'Au garage', titre: src.libelle,
      detail: (src.n > 1 ? `et ${src.n - 1} autre${src.n > 2 ? 's' : ''}, ` : '') + `sur la ${src.machine}`,
      ouvrir: 'le garage',
    }
    case 'reparations': return {
      quand: 'Ça peut attendre', titre: `${compter(src.n, 'chose', 'choses')} à regarder`,
      detail: `sur la ${src.machine}`, ouvrir: 'le garage',
    }
  }
}

/* ─── L'ARGENT DE LA SAISON, EN TROIS NOMBRES ──────────────────────────────── */

/**
 * CE QUE COÛTE LA SAISON, FACE À CE QU'ON S'EST FIXÉ.
 *
 * ⚠ LE RESTE COMPTE TOUT L'ARGENT DE L'ANNÉE, PAS SEULEMENT LES INSCRIPTIONS. Le
 * plafond couvre les pneus et l'assurance ; en retrancher les seules journées
 * annoncerait une place que le train de pneus a déjà prise. La barre montre donc deux
 * longueurs, et la ligne sous le montant nomme la seconde.
 *
 * ⚠ ET CE QUI MANQUE SE LIT AVANT LE MONTANT (FR-67) : une date sans prix ne vaut pas
 * zéro.
 */
function Argent({ db, annee }: { db: PowerSyncDatabase; annee: number }) {
  const [su, setSu] = useState<{ saison: SaisonDuPlan; dehors: number } | null>(null)
  useEffect(() => {
    let vivant = true
    void Promise.all([lireSaison(db, annee, aujourdhui()), horsDesJournees(db, annee)])
      .then(([saison, dehors]) => { if (vivant) setSu({ saison, dehors }) })
    return () => { vivant = false }
  }, [db, annee])
  if (!su) return null

  const { totaux: { tout }, plafondCentimes: plafond } = su.saison
  const inscriptions = tout.inscriptionsCentimes
  const autres = tout.aCoteCentimes + su.dehors
  const total = inscriptions + autres
  if (!tout.dates && !total) return null

  // Aucune date : il n'y a que des dépenses, et c'est leur nom qu'elles portent.
  const principal = tout.dates ? inscriptions : autres
  const manque = direCeQuiManque(tout)
  const jauge = plafond ? jaugeBudget(total, plafond) : null
  const ecart = plafond == null ? 0 : plafond - total
  return (
    <section className="argent" aria-label={`L’argent de la saison ${annee}`}>
      <div className="argent-rang">
        <div>
          {manque && <p className="libelle">{manque}</p>}
          <p className="libelle">{tout.dates ? `Inscriptions ${annee}` : `Dépensé en ${annee}`}</p>
          <p className="chiffre argent-montant">{formaterEuros(principal)}</p>
        </div>
        <p className="argent-face">
          {plafond ? (<>
            Plafond {formaterEuros(plafond)}
            <b>{ecart >= 0 ? `reste ${formaterEuros(ecart)}` : `${formaterEuros(-ecart)} au-dessus`}</b>
          </>) : enJournees(tout.journees)}
        </p>
      </div>
      {jauge && total > 0 && (
        <div className="jauge" role="img"
             aria-label={`${formaterEuros(total)} pour un plafond de ${formaterEuros(plafond!)}`}>
          <span style={{ width: `${jauge.part}%` }}>
            {tout.dates > 0 && autres > 0 && <em style={{ width: `${(autres / total) * 100}%` }} />}
          </span>
          {jauge.repere != null && <i style={{ left: `${jauge.repere}%` }} aria-hidden="true" />}
        </div>
      )}
      {tout.dates > 0 && autres > 0 && (
        <p className="note argent-autres">et {formaterEuros(autres)} d’autres frais notés pour {annee}</p>
      )}
    </section>
  )
}

/* ─── LES CHIFFRES DU PILOTE ───────────────────────────────────────────────── */

/**
 * FR-15, la seule moitié de l'accueil qui appartient au pilote. Deux clauses la
 * tiennent, et elles se voient :
 *   · la disposition par défaut est complète et utilisable telle quelle ;
 *   · le réarrangement n'est JAMAIS une étape d'installation — pas d'assistant,
 *     pas d'invite, pas de pastille. Un lien discret, sous la zone, pour qui
 *     le cherche.
 */
function ZoneChiffres({ db }: { db: PowerSyncDatabase }) {
  const [choisis, setChoisis] = useState<Cle[]>(chiffresChoisis)
  const [vals, setVals] = useState<Record<Cle, Valeur | null> | null>(null)
  const [regler, setRegler] = useState(false)
  useEffect(() => { void valeurs(db).then(setVals) }, [db])
  if (!vals) return null

  const basculer = (c: Cle) => {
    const l = choisis.includes(c)
      // On ne descend jamais sous UN chiffre : une zone vide sous-délivre, et
      // un écran qui sous-délivre signale l'abandon (FR-14).
      ? (choisis.length > 1 ? choisis.filter((x) => x !== c) : choisis)
      : (choisis.length < MAX ? [...choisis, c] : choisis)
    setChoisis(l); poserChiffres(l)
  }

  return (
    <>
      {/* ⚠ LE MEILLEUR TOUR PORTE SON CIRCUIT ICI AUSSI. Julian l'a relevé sur le
          garage — « ça n'a pas de sens sinon au global comme ça » — et le même
          chiffre était faux sur l'accueil, à l'identique : 1'38 à Pau-Arnos et
          1'38 à Nogaro ne se comparent pas. Le contexte descend donc dans la
          valeur, pour les seuls chiffres qui en ont un. */}
      <div className="chiffres-saison">
        {choisis.map((c) => {
          const v = vals[c]
          return v && (
            <div key={c}>
              <p className="et">{v.nom ?? ETIQUETTES[c]}</p>
              <p className="va">{v.valeur}</p>
              {v.ou && <p className="ou">{v.ou}</p>}
            </div>
          )
        })}
      </div>
      {regler ? (
        <div className="bloc pile">
          <div className="libelle">Ce que tu veux voir, {choisis.length} sur {MAX}</div>
          <div className="puces">
            {(Object.keys(ETIQUETTES) as Cle[]).filter((c) => vals[c]).map((c) => (
              <button key={c} className="puce" data-actif={choisis.includes(c) ? '1' : '0'}
                      aria-pressed={choisis.includes(c)} onClick={() => basculer(c)}>
                {ETIQUETTES[c]}
              </button>
            ))}
          </div>
          <button className="lien" onClick={() => setRegler(false)}>Terminé</button>
        </div>
      ) : (
        <button className="lien discret" onClick={() => setRegler(true)}>changer ces chiffres</button>
      )}
    </>
  )
}

/** UN SEUL conseil, et il énonce une TECHNIQUE — jamais une performance à
 *  atteindre, jamais un chiffre à battre, et surtout aucun bandeau de
 *  prévention : l'attention à un avertissement chute dès la deuxième exposition,
 *  et une menace sans action facile associée produit de la défense, pas du
 *  changement (Witte & Allen, 93 études). */
function Conseil({ texte }: { texte: string }) {
  return (
    <div className="conseil">
      <p className="libelle">Une chose à la fois</p>
      <p className="texte">{texte}</p>
    </div>
  )
}

/**
 * CE QUI MENACE LA SAISON, DIT UNE FOIS, SANS INSISTER.
 *
 * Trois règles tiennent ce bloc, et elles sont plus importantes que son contenu :
 *   ① Il DISPARAÎT dès que le stockage est persistant. Ce n'est pas une campagne
 *     d'installation, c'est l'énoncé d'un état.
 *   ② Il dit la CONSÉQUENCE avant le geste — « sept jours sans visite », pas
 *     « installez notre application ».
 *   ③ Il ne promet rien qu'il ne tienne : sur iOS il n'y a aucun bouton à
 *     offrir, parce que Safari n'a jamais implémenté l'invitation. Un bouton qui
 *     ouvrirait un menu système inexistant serait pire que la phrase.
 */
function Abrite({ abri }: { abri: Abri | null }) {
  const [issue, setIssue] = useState<string | null>(null)
  const [ouvert, setOuvert] = useState(false)
  if (!abri) return null
  const mot = direLAbri(abri)
  if (!mot) return null

  return (
    <div className="bloc pile abri">
      {/* ⚠ REPLIÉ PAR DÉFAUT — lot 3, 2 septembre 2026. « Une source de l'accueil est CE
          QU'ON A ENVIE DE VOIR, jamais ce qu'on a oublié de faire », et une proposition
          d'installation est exactement l'autre moitié. Elle n'est pas retirée pour
          autant : le risque qu'elle nomme est réel, un navigateur PEUT libérer la place
          et la saison avec. Le titre le dit replié, le geste est derrière un tap. */}
      <TeteRepli titre={mot.titre} ouvert={ouvert} onBasculer={() => setOuvert(!ouvert)} />
      {ouvert && (<>
        <p className="texte">{mot.texte}</p>
        {abri.proposable ? (
          <button className="bouton secondaire" onClick={() => void proposerInstallation().then((i) => {
            // Un refus ne se commente pas : c'est un choix, pas une erreur.
            if (i === 'impossible') setIssue("Ce navigateur n'a pas ouvert l'installation.")
          })}>
            Poser {PRODUCT_NAME} sur l'écran d'accueil
          </button>
        ) : mot.geste ? <p className="note">{mot.geste}</p> : null}
        {issue && <p className="note">{issue}</p>}
      </>)}
    </div>
  )
}

/* ─── LE PLAN SI-ALORS EST RETIRÉ DE L'ACCUEIL — retour de Julian ──────────
   « Ça fait un peu gamin, personne va prendre le temps de le remplir. L'utilité
   est pas clair : c'est un quizz qui rapporte des points ? un message de
   prévention ? Là l'effet c'est : c'est quoi cette merde. »

   C'était l'intervention comportementale la mieux établie du dossier — d ≈ 0,65
   sur 94 essais — et je la retire quand même, sans la remplacer. Le motif n'est
   pas que la littérature ait tort ; c'est que sa condition d'efficacité est que
   la personne formule la phrase ELLE-MÊME. Une invite qui produit du rejet ne
   produit pas une phrase, donc elle ne produit aucun effet — elle ne coûte que
   la confiance dans l'écran où elle apparaît.

   ⚠ CE QUI RESTE : la table `plan_si_alors` reste au schéma et dans l'ordre
   d'envoi. Retirer une table d'une file de synchronisation déjà déployée est un
   geste à part entière. Elle ne porte plus aucun écran ; elle ne coûte rien. */
