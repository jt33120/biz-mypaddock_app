import { useEffect, useRef, useState } from 'react'
import type { PowerSyncDatabase } from '@powersync/web'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  compteAuTotal, direCeQuiManque, direCeQuiSePartage, direLaDate, direLePack, direLePrix, direLEtat,
  enDates, ETATS, JOURS_MAX, memeJour, montantDe, NOM_ETAT, prixAu, verifierPack,
  type DatePlan, type Entree, type Etat, type Groupe,
} from '../plan/calcul'
import { ecrireAgenda } from '../plan/agenda'
import {
  anneeDe, capitale, compter, dansLaPhrase, enCentimes, enJournees, enSaisie, estUnJour, formaterEuros, jourDuMois,
  joursDe, plageLisible,
} from '../plan/ecrit'
import { adresseSure, aPartager, ecrireFichier, ecrireFragment, NOTE_MAX } from '../plan/lien'
import { LigneDate } from '../saison/LigneDate'
import { envoyerLien, sortirFichier, type Sortie } from '../saison/sortir'
import {
  anneesAVenir, changerDate, dernierACote, lireSaison, poserDate, reserver, retirerDate, type SaisieDate, type SaisonDuPlan,
} from '../db/plan'
import { classerRoulages, poserBudget } from '../db/depot'
import { aujourdhui } from '../db/vecu'
import { PLAN_SYNCHRONISE, PRODUCT_NAME } from '../product'
import { ChoixCircuit } from './ChoixCircuit'
import { Entete } from './Entete'
import { Evenements } from './Evenements'
import { useGeste } from './geste'
import { LigneRoulage, type Liste } from './LigneRoulage'
import { TeteRepli } from './Repli'
import { Saison } from './Saison'
import '../styles/plan.css'

/**
 * MA SAISON — épique 24, et depuis le 26 décembre 2026 le carnet avec elle.
 *
 * Le plan et les journées roulées vivaient sur deux écrans, avec un bouton pour passer de
 * l'un à l'autre. C'est la même saison : ce qui vient, puis ce qui est fait.
 *
 * ⚠ IL ÉNONCE, IL NE POUSSE PAS. Ce qui manque au total se lit avant lui ; un tarif a une
 * date de fin, jamais un compte à rebours ; le plafond se lit à côté du total, sans
 * soustraction ni jauge — ce qu'il reste à dépenser est une invitation à dépenser.
 */
type Vue =
  | { genre: 'liste' } | { genre: 'date'; entree: Entree | null }
  | { genre: 'pack' } | { genre: 'envoi' } | { genre: 'agenda' }

const NOM_GROUPE: Record<Groupe, string> = {
  acquise: 'Réservées', retenue: 'Retenues', etude: 'À l’étude',
}

/** Ce que « Déjà roulé » montre avant de proposer le reste. Trois journées : la profondeur
 *  à laquelle on se souvient encore de ce qu'on cherche. */
const JOURNEES_MONTREES = 3

export function Plan({ db, annee: depart, liste, onJournee, onModifier, onNouveau, onReprendre, onEcrit, onArgentParPoste }: {
  db: PowerSyncDatabase
  /** L'année sur laquelle l'écran s'ouvre : celle de la prochaine date. */
  annee: number
  /** Tout le carnet, tel que l'application le tient. */
  liste: Liste
  onJournee: (roulageId: string) => void
  onModifier: (roulageId: string) => void
  onNouveau: () => void
  onReprendre: () => void
  onEcrit: () => void
  /** La porte du bilan de saison vers l'analyse — FINANCE · POSTE. `null` quand aucune
   *  dépense n'est saisie : le bilan ne montre alors rien à ouvrir. */
  onArgentParPoste: ((annee: number) => void) | null
}) {
  const [annee, setAnnee] = useState(depart)
  const [saison, setSaison] = useState<SaisonDuPlan | null>(null)
  const [ailleurs, setAilleurs] = useState<{ annee: number; dates: number }[]>([])
  const [vue, poserVue] = useState<Vue>({ genre: 'liste' })
  const [passage, setPassage] = useState(0)
  /** Où la liste en était. On corrige sa huitième date, on revient à la huitième. */
  const defile = useRef(0)
  const setVue = (v: Vue) => {
    if (vue.genre === 'liste') defile.current = window.scrollY
    poserVue(v)
  }
  useEffect(() => {
    window.scrollTo({ top: vue.genre === 'liste' ? defile.current : 0, behavior: 'instant' })
  }, [vue.genre])

  // `liste` compte parmi les déclencheurs : une journée retirée ici, ou descendue d'un
  // autre appareil, change aussi le total et la case de sa date.
  useEffect(() => {
    let vivant = true
    // L'année affichée est celle de la donnée REÇUE, pas celle qu'on demande : deux taps
    // rapides ne peuvent pas montrer 2028 au-dessus de dates de 2027.
    void Promise.all([lireSaison(db, annee, aujourdhui()), anneesAVenir(db, aujourdhui())])
      .then(([s, a]) => { if (vivant) { setSaison(s); setAilleurs(a) } })
    return () => { vivant = false }
  }, [db, annee, passage, liste])

  const relire = (vers?: number) => {
    if (vers != null) setAnnee(vers)
    setPassage((n) => n + 1); onEcrit()
  }
  const revenir = () => setVue({ genre: 'liste' })

  if (!saison) return null

  if (vue.genre === 'date')
    return <FicheDate db={db} entree={vue.entree} annee={saison.annee} onAnnuler={revenir}
                      onJournee={onJournee}
                      onFini={(vers) => { revenir(); relire(vers) }} />
  if (vue.genre === 'pack') return <VerifierUnPack saison={saison} onRetour={revenir} />
  if (vue.genre === 'envoi') return <Envoyer saison={saison} onRetour={revenir} />
  if (vue.genre === 'agenda') return <DansMonAgenda saison={saison} onRetour={revenir} />

  const jour = aujourdhui()
  const { entrees } = saison
  const vide = !entrees.length
  /* TROIS TEMPS, SANS RECOUVREMENT. Une date de deux jours entamée hier est encore
     d'aujourd'hui ; son premier jour, lui, est déjà roulé et se lit plus bas. */
  const duJour = entrees.filter((e) => !e.passee && joursDe(e.date, e.jours).includes(jour))
  const prochaines = entrees.filter((e) => !e.passee && !duJour.includes(e))
  // Passée sans avoir été roulée : elle se lit, elle ne compte plus, et elle ferme la liste.
  const manquees = entrees.filter((e) => e.passee && !e.carnet.length)
  const autres = ailleurs.filter((a) => a.annee !== saison.annee)
  const passes = classerRoulages(liste, jour).passes
  const revolue = saison.annee < anneeDe(jour)

  const lignes = (l: Entree[]) => l.map((e) => (
    <Ligne key={e.cle} e={e} db={db} saison={saison} liste={liste} jour={jour}
           onJournee={onJournee} onModifierJournee={onModifier} onEcrit={() => relire()}
           onOuvrir={() => setVue({ genre: 'date', entree: e })} />
  ))

  return (
    <section className="plan" aria-label={`Ma saison ${saison.annee}`}>
      <Entete
        avant={
          <nav className="entete-annees" aria-label="Changer d’année">
            <button aria-label={`Saison ${saison.annee - 1}`} onClick={() => setAnnee(saison.annee - 1)}>
              <ChevronLeft aria-hidden="true" /> {saison.annee - 1}
            </button>
            <button aria-label={`Saison ${saison.annee + 1}`} onClick={() => setAnnee(saison.annee + 1)}>
              {saison.annee + 1} <ChevronRight aria-hidden="true" />
            </button>
          </nav>
        }
        titre={<>Ma saison <br />{saison.annee}</>}
        droite={saison.totaux.tout.dates > 0 && <LeTotal saison={saison} />} />

      <div className="plan-corps">
        <div className="pile plan-suite">
          {duJour.length > 0 && (
            <section className="pile groupe-roulages" aria-labelledby="roulages-aujourdhui">
              <h2 id="roulages-aujourdhui" className="titre-section">Aujourd'hui</h2>
              <ol className="plan-dates">{lignes(duJour)}</ol>
            </section>
          )}
          {vide && !(revolue && passes.length) && (
            <div className="bloc">
              <p className="texte">
                {!revolue ? 'Pose ta première date. Circuit et jour suffisent.'
                  : `Rien n’est posé en ${saison.annee}.`}
              </p>
            </div>
          )}
          {prochaines.length + manquees.length > 0 && (
            <section className="pile groupe-roulages" aria-labelledby="roulages-a-venir">
              {/* Seule sur l'écran, la liste n'a pas besoin qu'on la nomme : le titre de la
                  page l'a déjà fait. Elle le reste pour qui l'écoute. */}
              <h2 id="roulages-a-venir" className={duJour.length ? 'titre-section' : 'pour-la-voix'}>À venir</h2>
              <ol className="plan-dates" aria-label={`Tes dates ${saison.annee}`}>
                {lignes(prochaines)}{lignes(manquees)}
              </ol>
            </section>
          )}
          {/* ⚠ UNE DATE HORS DE L'ANNÉE REGARDÉE NE DISPARAÎT PAS : elle se compte, et le
              bouton y mène. En décembre, la saison court sur deux années. */}
          {autres.map((a) => (
            <button key={a.annee} className="lien" onClick={() => setAnnee(a.annee)}>
              {compter(a.dates, 'date', 'dates')} en {a.annee}
            </button>
          ))}
          <button className="bouton" onClick={() => setVue({ genre: 'date', entree: null })}>
            Ajouter une date
          </button>
        </div>

        <div className="pile plan-suite">
          <LeDetail db={db} saison={saison} onEcrit={() => relire()} />
          <div className="puces plan-actions">
            {!vide && <>
              <button className="lien" onClick={() => setVue({ genre: 'pack' })}>Vérifier un pack</button>
              <button className="lien" onClick={() => setVue({ genre: 'envoi' })}>Envoyer</button>
              <button className="lien" onClick={() => setVue({ genre: 'agenda' })}>Mettre dans mon agenda</button>
            </>}
            <button className="lien" onClick={onReprendre}>Reprendre une saison</button>
          </div>
          {!vide && !PLAN_SYNCHRONISE && (
            <div className="pile plan-abri">
              <p className="note">Ce plan vit sur ce téléphone. Emporte-le pour ne pas le perdre.</p>
              <button className="lien" onClick={() => void sortirFichier(
                ecrireFichier(enDates(entrees), saison.annee),
                `saison-${saison.annee}.json`, 'application/json')}>Emporter ma saison</button>
            </div>
          )}
        </div>

        <div className="pile plan-suite">
          <DejaRoule db={db} annee={saison.annee} onOuvrir={onJournee} onModifier={onModifier}
                     onEcrit={() => relire()} tout={revolue}
                     liste={revolue ? passes.filter((r) => anneeDe(r.date_jour) === saison.annee) : passes} />
          <button className="bouton secondaire" onClick={onNouveau}>Saisir un roulage</button>
        </div>
        <div className="pile plan-suite">
          {/* Le bilan de saison est la vue d'ensemble de ce que la liste détaille.
              Consultable à tout moment (FR-55), jamais réservé à une fin de saison. */}
          <Saison db={db} onArgentParPoste={onArgentParPoste} />
          {/* FR-54 — L'ÉVÉNEMENT VISÉ vit ici et non au garage : il ne touche pas la
              machine, il vise une SORTIE. « Désiré avant d'être réservé ». */}
          <Evenements db={db} onEcrit={onEcrit} />
        </div>
      </div>
    </section>
  )
}

/* ─── DÉJÀ ROULÉ ───────────────────────────────────────────────────────────── */

function DejaRoule({ db, liste, annee, tout: ouvert, onOuvrir, onModifier, onEcrit }: {
  db: PowerSyncDatabase; liste: Liste; annee: number
  /** Une année révolue se montre entière : c'est elle qu'on est venu lire. */
  tout: boolean
  onOuvrir: (id: string) => void; onModifier: (id: string) => void; onEcrit: () => void
}) {
  /* ⚠ LE RESTE SE DÉPLIE, IL NE DISPARAÎT PAS, ET LE LIEN LE COMPTE. Montrer les trois
     dernières et DIRE combien il y en a d'autres n'est pas cacher un fait : c'est le nommer.
     Une liste tronquée en silence, elle, est un mensonge — Julian s'est déjà retrouvé avec
     vingt-cinq roulages là où il en avait saisi cinq, et c'est précisément une liste à
     laquelle on ne peut pas se fier qui a coûté le plus cher à ce produit. */
  const [deplie, setDeplie] = useState(false)
  if (!liste.length) return null
  const montrees = deplie || ouvert ? liste : liste.slice(0, JOURNEES_MONTREES)
  const cachees = liste.length - montrees.length
  return (
    <section className="pile groupe-roulages" aria-labelledby="roulages-passes">
      <h2 id="roulages-passes" className="titre-section">Déjà roulé</h2>
      <div className="plan-dates">
        {montrees.map((r) => (
          <LigneRoulage key={r.id} db={db} r={r} annee={annee} onOuvrir={onOuvrir}
                        onModifier={onModifier} onEcrit={onEcrit} />
        ))}
      </div>
      {cachees > 0 && (
        <button className="lien" onClick={() => setDeplie(true)}>
          {cachees > 1 ? `Voir les ${cachees} autres` : 'Voir l’autre journée'}
        </button>
      )}
    </section>
  )
}

/* ─── LE TOTAL ─────────────────────────────────────────────────────────────── */

/** Dans la bande, à droite du titre. ⚠ CE QUI LUI MANQUE S'ÉCRIT AVANT LUI (FR-67) : une
 *  date sans prix ne vaut pas zéro, et le total annoncerait sinon une saison moins chère
 *  qu'elle. */
function LeTotal({ saison: { totaux: { tout: s } } }: { saison: SaisonDuPlan }) {
  const manque = direCeQuiManque(s)
  const montant = formaterEuros(s.inscriptionsCentimes)
  return (
    <div className="plan-total">
      {manque && <p>{manque}</p>}
      {s.inscriptionsCentimes > 0 && (
        <p className="chiffre" data-long={montant.length > 6 ? '1' : undefined}>{montant}</p>
      )}
      <p>{enJournees(s.journees)}</p>
    </div>
  )
}

/** Ce que le total ne dit pas : ce qui vient à côté, où en sont les places, le plafond. */
function LeDetail({ db, saison, onEcrit }: {
  db: PowerSyncDatabase; saison: SaisonDuPlan; onEcrit: () => void
}) {
  const { totaux, entrees, annee } = saison
  const s = totaux.tout
  const partage = direCeQuiSePartage(entrees)
  const groupes = (['acquise', 'retenue', 'etude'] as const).filter((g) => totaux[g].dates)
  return (
    <div className="bloc pile plan-detail">
      {entrees.length > 0 && !s.dates && (
        <p className="note">Toutes les dates de {annee} sont passées sans être roulées.</p>
      )}
      {partage && <p className="note">{partage}</p>}
      {s.aCoteCentimes > 0 ? (
        <div className="rang">
          <span className="libelle">
            Avec ce qui vient à côté{s.sansACote > 0 && `, noté pour ${s.dates - s.sansACote} sur ${s.dates}`}
          </span>
          <span className="chiffre hud-24">{formaterEuros(s.totalCentimes)}</span>
        </div>
      ) : s.dates > 0 && (
        <p className="note">Rien de noté à côté : route, pneus, nuit, repas.</p>
      )}
      {groupes.length > 1 && groupes.map((g) => (
        <div key={g} className="rang">
          <span className="libelle">{NOM_GROUPE[g]} · {enJournees(totaux[g].journees)}</span>
          <span className="chiffre hud-16">{formaterEuros(totaux[g].inscriptionsCentimes)}</span>
        </div>
      ))}
      <Plafond db={db} saison={saison} onEcrit={onEcrit} />
    </div>
  )
}

/** Le plafond de l'année REGARDÉE : celui de 2027 se pose en décembre 2026. */
function Plafond({ db, saison, onEcrit }: {
  db: PowerSyncDatabase; saison: SaisonDuPlan; onEcrit: () => void
}) {
  const { annee, plafondCentimes } = saison
  const [saisie, setSaisie] = useState<string | null>(null)
  const centimes = saisie == null ? null : enCentimes(saisie)
  const [poser, occupe, , erreur] = useGeste(async () => {
    if (centimes == null || centimes <= 0) return
    await poserBudget(db, annee, centimes)
    setSaisie(null); onEcrit()
  }, 'Le plafond n’a pas été enregistré. Réessaie.')

  if (saisie == null) return (
    <div className="rang plan-plafond">
      <span className="libelle">
        Plafond {annee}{plafondCentimes != null && ' · '}
        {plafondCentimes != null && <b className="chiffre hud-16">{formaterEuros(plafondCentimes)}</b>}
      </span>
      <button className="lien" onClick={() => setSaisie(enSaisie(plafondCentimes))}>
        {plafondCentimes == null ? 'Poser un plafond' : 'Changer'}
      </button>
    </div>
  )
  return (
    <form className="pile" onSubmit={(e) => { e.preventDefault(); void poser() }}>
      <Montant id="plafond" libelle={`Plafond ${annee}`} valeur={saisie} sur={setSaisie} exemple="3000" />
      {erreur && <p className="mot-erreur" role="alert">{erreur}</p>}
      <button className="bouton" disabled={!centimes || occupe}>
        {occupe ? 'Enregistrement…' : 'Poser ce plafond'}
      </button>
      <button type="button" className="lien" onClick={() => setSaisie(null)}>Annuler</button>
    </form>
  )
}

/* ─── UNE LIGNE ────────────────────────────────────────────────────────────── */

function Ligne({ e, db, saison, liste, jour, onOuvrir, onJournee, onModifierJournee, onEcrit }: {
  e: Entree; db: PowerSyncDatabase; saison: SaisonDuPlan; liste: Liste; jour: string
  /** La fiche du plan. Une date au carnet s'ouvre, elle, dans le carnet. */
  onOuvrir: () => void
  onJournee: (roulageId: string) => void
  onModifierJournee: (roulageId: string) => void
  onEcrit: () => void
}) {
  const { annee, entrees } = saison
  const compte = compteAuTotal(e)
  const memes = compte ? memeJour(e, entrees.filter(compteAuTotal)) : []
  const change = e.prix.genre !== 'absent' && e.prix.genre !== 'fixe'
  const dit = [e.organisateur, change && direLePrix(e.prix, annee)].filter(Boolean).join(' · ')
  const note = (dit || memes.length > 0) && (<>
    {dit}{dit && memes.length > 0 && <br />}
    {memes.length > 0 && `Le même jour que ${memes.map((m) => m.circuit).join(' et ')}.`}
  </>)
  const montant = e.inscriptionCentimes == null
    ? <span className="ligne-sans-prix">sans prix</span>
    : <span className="chiffre ligne-nombre">{formaterEuros(e.inscriptionCentimes)}</span>
  const etat = direLEtat(e)
  const journees = e.carnet.filter((j) => j.date >= jour)
    .map((j) => liste.find((r) => r.id === j.id)).filter((r) => r != null)

  return (
    <li className="plan-date" data-jour={e.date} data-passee={compte ? undefined : '1'}
        data-etat={e.carnet.length ? 'reservee' : e.plan?.etat}>
      {/* Une place prise pour deux jours fait deux journées au carnet : chacune se corrige,
          se prépare et se retire à part. Le prix, lui, est celui de la place entière. */}
      {journees.length > 0 ? journees.map((r, i) => (
        <LigneRoulage key={r.id} db={db} r={r} annee={annee}
                      montant={i === 0 ? montant : undefined}
                      note={i === 0 ? note : 'même inscription'}
                      onOuvrir={onJournee} onModifier={onModifierJournee} onEcrit={onEcrit}
                      onACote={e.plan && i === 0 ? onOuvrir : undefined} />
      )) : e.plan && (
        <button className="plan-ouvrir ligne-date" data-etat={e.plan.etat} onClick={onOuvrir}
                aria-label={direLaDate(e, annee)}>
          <LigneDate date={e.date} jours={e.jours} annee={annee} circuit={e.circuit || 'Circuit non noté'}
                     etat={capitale(etat)} note={note} droite={montant} />
        </button>
      )}
    </li>
  )
}

/* ─── POSER OU CORRIGER UNE DATE ───────────────────────────────────────────── */

function Montant({ id, libelle, valeur, sur, exemple }: {
  id: string; libelle: string; valeur: string; sur: (v: string) => void; exemple?: string
}) {
  const illisible = valeur.trim() !== '' && enCentimes(valeur) == null
  return (
    <div className="pile">
      <label className="libelle" htmlFor={id}>{libelle}</label>
      <div className="somme">
        <input id={id} className="champ chiffre" value={valeur} onChange={(e) => sur(e.target.value)}
               inputMode="decimal" placeholder={exemple ?? '0'} autoComplete="off" />
        <span className="unite">€</span>
      </div>
      {illisible && <p className="mot-erreur" role="alert">Un montant s’écrit 135 ou 135,50.</p>}
    </div>
  )
}

function FicheDate({ db, entree, annee, onFini, onAnnuler, onJournee }: {
  db: PowerSyncDatabase; entree: Entree | null; annee: number
  onFini: (annee: number) => void; onAnnuler: () => void; onJournee: (roulageId: string) => void
}) {
  const jour = aujourdhui()
  const p = entree?.plan ?? null
  /** Au carnet, le circuit, le jour et l'inscription se corrigent LÀ-BAS : deux
   *  endroits pour la même date finiraient par se contredire. */
  const auCarnet = !!entree?.carnet.length

  const [circuit, setCircuit] = useState(p?.circuit ?? '')
  const [date, setDate] = useState(p?.date ?? '')
  const [jours, setJours] = useState(p?.jours ?? 1)
  const [etat, setEtat] = useState<Etat>(p?.etat ?? 'etude')
  const [prix, setPrix] = useState(enSaisie(p?.prixCentimes ?? null))
  const [jusquau, setJusquau] = useState(p?.prixJusquau ?? '')
  const [ensuite, setEnsuite] = useState(enSaisie(p?.prixEnsuiteCentimes ?? null))
  const [aCote, setACote] = useState(enSaisie(p?.aCoteCentimes ?? null))
  const [organisateur, setOrganisateur] = useState(p?.organisateur ?? '')
  const [lien, setLien] = useState(p?.lien ?? '')
  const [note, setNote] = useState(p?.note ?? '')
  const [paye, setPaye] = useState(true)
  /** Ce que la place a coûté. Vide tant qu'on n'y a pas touché : elle suit alors
   *  le prix d'aujourd'hui. */
  const [regle, setRegle] = useState<string | null>(null)
  const [detail, setDetail] = useState(!!p && !auCarnet)
  const [passe, setPasse] = useState<{ date: string; centimes: number } | null>(null)
  /** ⚠ La ligne écrite par un premier essai. Si la suite échoue, on la corrige au
   *  lieu d'en poser une seconde. */
  const ecrite = useRef<string | null>(p?.id ?? null)

  const lieu = auCarnet ? entree!.circuit : circuit
  useEffect(() => {
    let vivant = true
    void dernierACote(db, lieu, aujourdhui()).then((x) => { if (vivant) setPasse(x) })
    return () => { vivant = false }
  }, [db, lieu])

  const tarif = {
    prixCentimes: enCentimes(prix), prixJusquau: estUnJour(jusquau) ? jusquau : null,
    prixEnsuiteCentimes: enCentimes(ensuite),
  }
  const duJour = montantDe(prixAu(tarif, jour))
  const reglement = regle ?? enSaisie(duJour)
  const reserve = etat === 'reservee' && !auCarnet
  const montants = [prix, ensuite, aCote, reserve ? reglement : '']
  const lisible = montants.every((m) => !m.trim() || enCentimes(m) != null)
  const pret = auCarnet ? lisible : !!circuit.trim() && estUnJour(date) && lisible

  const [enregistrer, occupe, , erreur] = useGeste(async () => {
    const d: SaisieDate = {
      date: auCarnet ? p!.date : date, jours: auCarnet ? p!.jours : jours,
      circuit: auCarnet ? p!.circuit : circuit.trim(),
      organisateur: organisateur.trim() || null,
      // « Réservée » s'écrit en dernier, par `reserver` : coupée au milieu, la
      // date reste retenue plutôt qu'annoncée au carnet sans y être.
      etat: reserve ? 'retenue' : etat,
      ...tarif,
      aCoteCentimes: enCentimes(aCote), lien: adresseSure(lien), note: note.trim() || null,
    }
    if (ecrite.current) await changerDate(db, ecrite.current, d)
    else ecrite.current = await poserDate(db, d)
    if (reserve)
      await reserver(db, ecrite.current, { prixCentimes: enCentimes(reglement), paye }, jour)
    onFini(anneeDe(d.date))
  }, 'La date n’a pas été enregistrée. La saisie reste ici : réessaie.')

  const [retirer] = useGeste(async () => {
    if (p) await retirerDate(db, p.id)
    onFini(annee)
  }, 'La date n’a pas été retirée. Réessaie.')

  const reglementCentimes = enCentimes(reglement)

  return (
    <form className="plan-fiche" onSubmit={(e) => { e.preventDefault(); if (pret) void enregistrer() }}>
      <Entete titre={auCarnet ? entree!.circuit : p ? 'Corriger cette date' : 'Une date de plus'}
              sous={auCarnet && capitale(`${plageLisible(entree!.date, entree!.jours, annee)}, au carnet`)}
              retour="Ma saison" onRetour={onAnnuler} />

      {auCarnet ? (
        <button type="button" className="bouton secondaire" onClick={() => onJournee(entree!.carnet[0].id)}>
          Ouvrir la journée
        </button>
      ) : (<>
        <div className="pile">
          <div className="libelle">Circuit</div>
          <ChoixCircuit db={db} valeur={circuit} sur={setCircuit} />
        </div>
        <div className="pile">
          <label className="libelle" htmlFor="plan-jour">Premier jour</label>
          <input id="plan-jour" className="champ" type="date" value={date}
                 onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="pile">
          <div className="libelle">Nombre de jours</div>
          <div className="puces plan-jours">
            {Array.from({ length: JOURS_MAX }, (_, i) => i + 1).map((n) => (
              <button key={n} type="button" className="puce" data-actif={jours === n ? '1' : '0'}
                      aria-pressed={jours === n} aria-label={`${n} jour${n > 1 ? 's' : ''}`}
                      onClick={() => setJours(n)}>{n}</button>
            ))}
          </div>
        </div>
        <div className="pile">
          <div className="libelle">Où tu en es</div>
          <div className="puces">
            {ETATS.map((x) => (
              <button key={x} type="button" className="puce" data-actif={etat === x ? '1' : '0'}
                      aria-pressed={etat === x} onClick={() => setEtat(x)}>{capitale(NOM_ETAT[x])}</button>
            ))}
          </div>
        </div>

        {reserve ? (
          <div className="bloc pile" data-reserve="1">
            <Montant id="plan-regle" libelle={jours > 1 ? 'Ce qu’elle coûte, tous jours compris' : 'Ce qu’elle coûte'}
                     valeur={reglement} sur={setRegle} exemple="135" />
            <div className="puces">
              {([[true, 'Payée'], [false, 'Pas encore payée']] as const).map(([oui, mot]) => (
                <button key={mot} type="button" className="puce" data-actif={paye === oui ? '1' : '0'}
                        aria-pressed={paye === oui} onClick={() => setPaye(oui)}>{mot}</button>
              ))}
            </div>
            <p className="note">
              Elle entre dans tes roulages, avec sa préparation
              {paye && reglementCentimes
                ? `, et une dépense de ${dansLaPhrase(reglementCentimes)} datée d’aujourd’hui.` : '.'}
            </p>
          </div>
        ) : (
          <Montant id="plan-prix" libelle={jours > 1 ? 'Prix, tous jours compris' : 'Prix, si tu le connais'}
                   valeur={prix} sur={setPrix} exemple="135" />
        )}
      </>)}

      <div className="bloc pile">
        <TeteRepli titre={auCarnet ? 'À côté, organisateur, note' : 'Tarif qui change, à côté, organisateur'}
                   ouvert={detail || auCarnet} onBasculer={() => setDetail(!detail)} />
        {(detail || auCarnet) && (<>
          {!auCarnet && !reserve && tarif.prixCentimes != null && (<>
            <div className="pile">
              <label className="libelle" htmlFor="plan-jusquau">Ce prix vaut jusqu’au</label>
              <input id="plan-jusquau" className="champ" type="date" value={jusquau}
                     onChange={(e) => setJusquau(e.target.value)} />
            </div>
            {tarif.prixJusquau && (
              <Montant id="plan-ensuite" libelle={`Après le ${jourDuMois(tarif.prixJusquau, annee)}`}
                       valeur={ensuite} sur={setEnsuite} exemple="160" />
            )}
          </>)}
          <Montant id="plan-a-cote" libelle="À côté : route, pneus, nuit, repas" valeur={aCote} sur={setACote} />
          {passe && enCentimes(aCote) !== passe.centimes && (
            <div className="pile">
              <p className="note">
                Ta dernière journée ici, le {jourDuMois(passe.date, anneeDe(jour))}, a
                coûté {dansLaPhrase(passe.centimes)} en plus de l’inscription.
              </p>
              <button type="button" className="lien" onClick={() => setACote(enSaisie(passe.centimes))}>
                Reprendre {formaterEuros(passe.centimes)}
              </button>
            </div>
          )}
          <div className="pile">
            <label className="libelle" htmlFor="plan-organisateur">Organisateur</label>
            <input id="plan-organisateur" className="champ" value={organisateur} maxLength={60}
                   onChange={(e) => setOrganisateur(e.target.value)} autoComplete="off" />
          </div>
          <div className="pile">
            <label className="libelle" htmlFor="plan-lien">Page de réservation</label>
            <input id="plan-lien" className="champ" type="url" inputMode="url" value={lien} maxLength={300}
                   onChange={(e) => setLien(e.target.value)} placeholder="https://" autoComplete="off" />
            {lien.trim() && !adresseSure(lien) && (
              <p className="note">Seule une adresse qui commence par https:// se garde.</p>
            )}
            {adresseSure(lien) && (
              <a className="lien" href={adresseSure(lien)!} target="_blank" rel="noopener noreferrer">
                Ouvrir la page
              </a>
            )}
          </div>
          <div className="pile">
            <label className="libelle" htmlFor="plan-note">Note</label>
            <textarea id="plan-note" className="champ" rows={3} value={note} maxLength={NOTE_MAX}
                      onChange={(e) => setNote(e.target.value)} />
          </div>
        </>)}
      </div>

      {erreur && <p className="mot-erreur" role="alert">{erreur}</p>}
      <button className="bouton" disabled={!pret || occupe}>
        {occupe ? 'Enregistrement…' : reserve ? 'Mettre au carnet' : p ? 'Enregistrer' : 'Poser cette date'}
      </button>
      <button type="button" className="bouton secondaire" onClick={onAnnuler}>Annuler</button>
      {p && !auCarnet && (
        <button type="button" className="lien destructif" onClick={() => void retirer()}>
          Retirer cette date du plan
        </button>
      )}
    </form>
  )
}

/* ─── UN PACK, JUGÉ SUR MES DATES ──────────────────────────────────────────── */

function VerifierUnPack({ saison, onRetour }: { saison: SaisonDuPlan; onRetour: () => void }) {
  const [prix, setPrix] = useState('')
  const [journees, setJournees] = useState('')
  const [lieu, setLieu] = useState<string | null>(null)
  /** Une place déjà réservée ne se paiera pas avec un pack. */
  const libres = saison.entrees.filter((e) => !e.passee && e.groupe !== 'acquise')
  const circuits = [...new Set(libres.map((e) => e.circuit))]
  const siennes = libres.filter((e) => !lieu || e.circuit === lieu)
  const pack = { prixCentimes: enCentimes(prix) ?? 0, journees: Number(journees.replace(/\D/g, '')) || 0 }
  const verdict = verifierPack(pack, siennes.map((e) => ({ jours: e.jours, centimes: e.inscriptionCentimes })))

  return (
    <section className="plan-fiche">
      <Entete titre="Un pack, sur tes dates" retour="Ma saison" onRetour={onRetour} />
      {libres.length ? (<>
        <p className="texte">
          Compté sur tes {enJournees(libres.reduce((s, e) => s + e.jours, 0))} de {saison.annee} pas
          encore réservées.
        </p>
        <Montant id="pack-prix" libelle="Prix du pack" valeur={prix} sur={setPrix} exemple="900" />
        <div className="pile">
          <label className="libelle" htmlFor="pack-journees">Journées comprises</label>
          <input id="pack-journees" className="champ" inputMode="numeric" value={journees} maxLength={3}
                 onChange={(e) => setJournees(e.target.value)} placeholder="8" autoComplete="off" />
        </div>
        {circuits.length > 1 && (
          <div className="pile">
            <div className="libelle">Où il vaut</div>
            <div className="puces">
              {[null, ...circuits].map((c) => (
                <button key={c ?? ''} type="button" className="puce" data-actif={lieu === c ? '1' : '0'}
                        aria-pressed={lieu === c} onClick={() => setLieu(c)}>{c ?? 'Partout'}</button>
              ))}
            </div>
          </div>
        )}
        {verdict && (
          <div className="bloc pile" role="status" data-pack="1">
            {direLePack(verdict, pack).map((m) => <p key={m} className="texte">{m}</p>)}
          </div>
        )}
        {!verdict && pack.prixCentimes > 0 && pack.journees > 0 && (
          <p className="note" role="status">Aucune de ces dates n’a de prix : il n’y a rien à comparer.</p>
        )}
      </>) : (
        <p className="texte">
          Un pack se compare à des dates pas encore réservées, et {saison.annee} n’en a aucune.
        </p>
      )}
    </section>
  )
}

/* ─── ENVOYER, ET METTRE DANS L'AGENDA ─────────────────────────────────────── */

const aVenir = (saison: SaisonDuPlan): DatePlan[] => enDates(saison.entrees.filter((e) => !e.passee))

const DIRE_SORTIE: Record<Sortie, string | null> = {
  partage: null, annule: null, copie: 'Lien copié.',
  refus: 'Ce navigateur refuse la copie. Sélectionne le lien ci-dessous.',
}

function Envoyer({ saison, onRetour }: { saison: SaisonDuPlan; onRetour: () => void }) {
  const [nom, setNom] = useState('')
  const [sortie, setSortie] = useState<Sortie | null>(null)
  const dates = aVenir(saison)
  const url = `${location.origin}/saison#${ecrireFragment(aPartager(dates, nom, saison.annee))}`
  return (
    <section className="plan-fiche">
      <Entete titre="Envoyer ma saison" retour="Ma saison" onRetour={onRetour} />
      {dates.length ? (<>
        <p className="texte">
          Le lien porte tes {dates.length > 1 ? `${dates.length} dates` : 'date'} à venir : jour,
          circuit, organisateur, tarif public.
        </p>
        <p className="note">
          Il ne porte ni ce que tu as payé, ni tes notes, ni ce qui vient à côté. Il s’ouvre sans
          compte et sans installer {PRODUCT_NAME}.
        </p>
        <div className="pile">
          <label className="libelle" htmlFor="envoi-nom">Ton prénom · facultatif</label>
          <input id="envoi-nom" className="champ" value={nom} maxLength={40} autoComplete="given-name"
                 onChange={(e) => { setNom(e.target.value); setSortie(null) }} />
        </div>
        <button className="bouton" onClick={() =>
          void envoyerLien(url, `Ma saison ${saison.annee}`).then(setSortie)}>Envoyer le lien</button>
        {sortie && DIRE_SORTIE[sortie] && <p className="note" role="status">{DIRE_SORTIE[sortie]}</p>}
        {sortie === 'refus' && (
          <textarea className="champ" readOnly rows={3} value={url} aria-label="Le lien de ta saison"
                    onFocus={(e) => e.target.select()} />
        )}
      </>) : <p className="texte">Aucune date à venir en {saison.annee}.</p>}
    </section>
  )
}

function DansMonAgenda({ saison, onRetour }: { saison: SaisonDuPlan; onRetour: () => void }) {
  const jour = aujourdhui()
  const dates = aVenir(saison)
  const tarifs = dates.filter((d) => prixAu(d, jour).genre === 'avant').length
  const [avecTarifs, setAvecTarifs] = useState(false)
  return (
    <section className="plan-fiche">
      <Entete titre="Dans mon agenda" retour="Ma saison" onRetour={onRetour} />
      {dates.length ? (<>
        <p className="texte">
          Un fichier que Google, Apple et Outlook savent ouvrir. Les rappels sont ceux de ton agenda :
          {' '}{PRODUCT_NAME} n’en envoie aucun.
        </p>
        {tarifs > 0 && (
          <button type="button" className="coche" role="checkbox" aria-checked={avecTarifs}
                  data-actif={avecTarifs ? '1' : '0'} onClick={() => setAvecTarifs(!avecTarifs)}>
            Ajouter aussi le dernier jour de {tarifs > 1 ? `ces ${tarifs} tarifs` : 'ce tarif'}
          </button>
        )}
        <button className="bouton" onClick={() => void sortirFichier(
          ecrireAgenda(dates, jour, avecTarifs), `saison-${saison.annee}.ics`, 'text/calendar')}>
          Prendre le fichier
        </button>
      </>) : <p className="texte">Aucune date à venir en {saison.annee}.</p>}
    </section>
  )
}
