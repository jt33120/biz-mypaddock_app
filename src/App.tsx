import { useCallback, useEffect, useState } from 'react'
import { CalendarDays, ChartNoAxesCombined, Eye, EyeOff, House, UserRound, Wrench } from 'lucide-react'
import { ENVIRONNEMENT, EST_PRODUCTION, MOT_ENVIRONNEMENT } from './product'
import { suivreLaBande } from './theme'
import { demanderPersistance, ouvrirBase } from './db/powersync'
import { lireAbri, surAbri, type Abri } from './db/abri'
import {
  ajouterSession, anneeSaison, bilanRoulage, coutDuRoulage, creerRoulage, depenseSaison, formaterChrono,
  listerMachines, type Machine,
  enCentimes, formaterEcart, formaterEuros, listerRoulages, normaliserCircuits,
  modifierRoulage, normaliserEtats, poserBudget, poserPieceDeTenue,
  type CoutRoulage,
} from './db/depot'
import {
  tenueDuJour, type GenreDeTenue, type PieceDeTenue, type TenueDuJour,
} from './db/equipement'
import { Depense } from './ecrans/Depense'
import { Credits } from './ecrans/Credits'
import { jaugeBudget, repereMensuel } from './db/budget'
import { surCompte, type Identite } from './db/compte'
import { creerConnecteur, powersyncConfigure } from './db/connecteur'
import { adopter, estAdopte, marquerPremiereSauvegardeDite, premiereSauvegardeDite } from './db/sauvegarde'
import { supabaseConfigure } from './db/supabase'
import { ouverture } from './db/mesures'
import { surRetourDeReseau, televerserEnAttente } from './db/photos'
import { televerserVideosEnAttente } from './db/video'
import { Photos } from './ecrans/Photos'
import { TeteRepli } from './ecrans/Repli'
import { Entete } from './ecrans/Entete'
import { Accueil } from './ecrans/Accueil'
import type { Liste } from './ecrans/LigneRoulage'
import { Recap } from './ecrans/Recap'
import { lireLocale, nomLocal, photosDuRoulage } from './db/photos'
import { gestesDuRoulage, listerCaps } from './db/gestes'
import type { Matiere } from './recap/composer'
import { conseilDuJour, direLeJour, sourceAccueil, type Source } from './db/accueil'
import { anneeAffichee, demenager, suivreLaJournee } from './db/plan'
import { anneeDe, capitale } from './plan/ecrit'
import { lireFragment, type Lecture } from './plan/lien'
import { retenirProvenance } from './plan/provenance'
import { Compte } from './ecrans/Compte'
import { Garage } from './ecrans/Garage'
import { Plan } from './ecrans/Plan'
import { Reprise } from './ecrans/Reprise'
import { Legal } from './ecrans/Legal'
import { Courbe } from './ecrans/Courbe'
import { Checklist } from './ecrans/Checklist'
import { ChoixCircuit } from './ecrans/ChoixCircuit'
import { Cercle } from './ecrans/Cercle'
import { chronoVisible, rendreVisible } from './db/cercle'
import { courbeDuCircuit, type Courbe as DonneesCourbe } from './db/courbe'
import { televerserDocuments } from './db/documents'
import { Chutes } from './ecrans/Chute'
import { retirerLEcranDeChargement } from './chargement'
import { surveillerMotoDeChargement } from './visuals/splash-personalization'
import { Circuit } from './ecrans/Circuit'
import { Analyse, type DepartAnalyse } from './ecrans/Analyse'
import {
  argentParMoto, argentParPoste, gestesParMoto, journeesVecues, TOUTES_ANNEES,
} from './db/analyse'
import { Molettes } from './ecrans/Molettes'
import { Sonde } from './ecrans/Sonde'
import { useGeste } from './ecrans/geste'
import { Trophee } from './ecrans/Trophee'
import { Journee } from './ecrans/Journee'
import { aujourdhui, estAVenir, sePrepare } from './db/vecu'
import { LOCAL_NIGHT_PREVIEW, prepareLocalPreview } from './visuals/local-preview'
import { localPortraitData, useLocalPortrait } from './visuals/local-portraits'
import { estIllustrationImportee } from './visuals/import-illustration'

type Db = ReturnType<typeof ouvrirBase>

/** Où en est le dépôt de l'état local sur le serveur. `inconnue` tant qu'aucun
 *  compte n'existe — ce n'est ni un échec ni une attente, il n'y a simplement
 *  rien à adopter. */
export type Adoption =
  | { etat: 'inconnue' }
  | { etat: 'attend_le_reseau' }
  | { etat: 'hors_production' }
  | { etat: 'en_cours' }
  | { etat: 'faite' }
  | { etat: 'partielle'; refus: number; motif: string }
  | { etat: 'echec'; motif: string }
type Ecran = 'accueil' | 'garage' | 'saison' | 'reprise' | 'analyse' | 'nouveau' | 'modifier' | 'session' | 'bilan' | 'journee' | 'depense' | 'recap' | 'compte' | 'sonde' | 'legal' | 'circuit'
type Bilan = Awaited<ReturnType<typeof bilanRoulage>>

/** Le groupe se saisit sur l'échelle de SON organisateur. Pau-Arnos annonce
 *  2 à 4 groupes nommés Initiation/Intermédiaire/Confirmé/Expert, pas
 *  Blanc/Jaune/Rouge. Seul le RANG est comparable d'une sortie à l'autre. */
const GROUPES = ['Initiation', 'Intermédiaire', 'Confirmé', 'Expert']

/**
 * CE QUE L'ANALYSE A À MONTRER, EN QUATRE FAITS ET PAS EN UN BOOLÉEN.
 *
 * L'onglet se garde sur l'un, les portes pré-réglées se gardent chacune sur le
 * SIEN. Un seul booléen aurait suffi à l'onglet et aurait laissé les trois liens
 * promettre ce qu'ils n'ouvrent pas : un pilote qui n'a consigné que des gestes
 * d'atelier a bien un onglet à ouvrir, et rien à répartir entre ses motos. Un lien
 * qui annonce « ce que chaque moto t'a coûté » et qui ouvre autre chose ne se
 * distingue pas d'un lien cassé — l'analyse retombe alors sur le premier
 * croisement vivant, donc rien ne plante, et c'est justement ce qui rend le
 * défaut invisible en essai et visible au doigt.
 */
type Porte = {
  /** Au moins une dépense saisie, toutes saisons confondues. Garde le lien du
   *  bilan de saison — FINANCE · POSTE. */
  poste: boolean
  /** Au moins une machine qui porte de l'argent — une dépense de cible
   *  `machine`, ou une intervention chiffrée sans dépense (`argentParMoto` tient
   *  la clause qui empêche de compter deux fois). Garde le lien du garage —
   *  FINANCE · MOTO. */
  moto: boolean
  /** Les journées VÉCUES, au sens de `bilanSaison` — jamais celles à venir. */
  journees: number
  /** Au moins un geste d'atelier consigné. */
  gestes: boolean
}

/**
 * TROIS JOURNÉES VÉCUES, et c'est le seuil des ROULAGES SEULS — une dépense ou un
 * geste d'atelier ouvrent l'onglet dès le premier.
 *
 * Une ou deux journées ne font pas un tracé : une composition de deux barres se
 * lit déjà d'un coup d'œil dans la liste des roulages, et l'onglet n'ajouterait
 * que le détour. C'est le MÊME TROIS que `POINTS_MINIMUM` (src/db/courbe.ts), et
 * pour une raison voisine — deux points font toujours une droite, deux barres ne
 * font pas une forme — mais ce n'est pas la MÊME question, et il n'est donc pas
 * importé : si un tracé exigeait un jour quatre points, ce seuil-ci n'aurait
 * aucune raison de le suivre.
 */
const ROULAGES_A_ANALYSER = 3

/**
 * ─── LE TEST DE L'ONGLET — UX-DR9 appliquée au cinquième ────────────────────
 *
 * « Un onglet apparaît QUAND IL A QUELQUE CHOSE À MONTRER. » La règle est déjà
 * celle de la barre (voir son commentaire plus bas) ; ceci n'est que son test
 * pour l'analyse, et il porte sur des FAITS SAISIS, jamais sur une date ni sur un
 * réglage.
 *
 * ⚠ ET IL EST MESURÉ AVEC LES LECTURES DE L'ANALYSE ELLE-MÊME, pas avec des
 * requêtes écrites pour l'occasion. Un onglet gardé par un compte et rempli par
 * un autre finit par s'ouvrir sur un écran vide — c'est le défaut exact que ce
 * dépôt vient de payer ailleurs : une colonne posée en base, lue par un écran,
 * exigée par une fabrique, et écrite par personne. Ici les quatre lectures sont
 * QUATRE DES ONZE qui remplissent l'écran (`src/db/analyse.ts`) : le garde et le
 * contenu ne peuvent pas diverger sans que les deux bougent ensemble.
 *
 * ⚠ ET AUCUNE DES QUATRE N'EST COURT-CIRCUITÉE, alors qu'une seule suffirait
 * souvent à trancher l'onglet. Un champ rendu `false` parce qu'« on n'avait plus
 * besoin de le savoir » est un champ qui MENT à celui qui le lit ensuite — et
 * `moto` le lit. Quatre agrégats sur une base locale ne se sentent pas ; un fait
 * faux, si.
 *
 * Elles portent sur TOUTES LES SAISONS — `TOUTES_ANNEES` est le tableau vide, et
 * il ne filtre rien. Un onglet qui apparaîtrait puis disparaîtrait au 1er janvier
 * serait un onglet qui clignote une fois par an, sur une frontière que le pilote
 * n'a pas posée.
 */
const aDeQuoiAnalyser = async (db: Db): Promise<Porte> => ({
  // ⚠ SEULES LES LIGNES NON INCERTAINES COMPTENT, et c'est la règle de
  // `tracesDisponibles` recopiée ici plutôt que contredite. Elle refuse un tracé
  // fait UNIQUEMENT d'incertain — « une puce Mois qui n'ouvre que sur une barre
  // Sans mois promet un découpage que la donnée ne porte pas ». Le garde, lui,
  // comptait toutes les lignes : une seule dépense sans poste ET sans jour — une
  // ligne d'avant le récit 19.2, ou restaurée d'une vieille sauvegarde — ouvrait
  // donc l'onglet sur un écran que `tracesDisponibles` rendait vide. Le pilote
  // tapait ANALYSE et tombait sur un blanc, ce qui se lit comme un plantage.
  poste: (await argentParPoste(db, TOUTES_ANNEES)).some((l) => !l.incertain),
  moto: (await argentParMoto(db, TOUTES_ANNEES)).some((l) => !l.incertain),
  journees: (await journeesVecues(db, TOUTES_ANNEES)).length,
  gestes: (await gestesParMoto(db, TOUTES_ANNEES)).some((l) => !l.incertain),
})

/** L'onglet : une dépense, ou trois journées vécues, ou un geste consigné.
 *  `moto` n'y figure pas et n'a pas à y figurer — de l'argent sur une moto vient
 *  soit d'une dépense, soit d'une intervention chiffrée, donc l'un des deux
 *  autres est déjà vrai. L'ajouter ferait une quatrième condition qui ne peut
 *  jamais décider seule, c'est-à-dire une condition qu'on croit lire. */
const analysable = (p: Porte) =>
  p.poste || p.journees >= ROULAGES_A_ANALYSER || p.gestes

export default function App() {
  const [db, setDb] = useState<Db | null>(null)
  /* NFR-1, seconde moitié : l'état de la persistance se LIT quelque part. Il
     était demandé à chaque démarrage et le booléen était jeté. */
  const [abri, setAbri] = useState<Abri | null>(null)
  const [panne, setPanne] = useState<string | null>(null)
  /* La saison est LUE, pas seulement la base ouverte. C'est la dernière des
     cinq étapes de `chargement.ts`, et la seule que le décor n'attendait pas. */
  const [pretPremierEcran, setPretPremierEcran] = useState(false)

  // Reveal the first fully loaded screen, or the recoverable storage error.
  useEffect(() => {
    if (pretPremierEcran || panne) retirerLEcranDeChargement()
  }, [pretPremierEcran, panne])
  const [ecran, setEcran] = useState<Ecran>(LOCAL_NIGHT_PREVIEW ? 'garage' : 'accueil')
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [ecran])
  // La barre du navigateur prolonge la bande du haut : rouge à l'accueil, noire ailleurs.
  useEffect(() => suivreLaBande(ecran === 'accueil'), [ecran])
  /** D'où la journée ouverte a été ouverte : c'est là que son retour ramène. */
  const [origine, setOrigine] = useState<'accueil' | 'saison'>('accueil')
  /** UNE SAISON REÇUE PAR L'ADRESSE — `/#s=…` (FR-76). Elle se lit, puis l'adresse
   *  se nettoie : recharger la page ne doit pas rouvrir la reprise. Un second lien
   *  ouvert dans le même onglet n'émet que `hashchange`. */
  const [recue, setRecue] = useState<Lecture | null>(null)
  const [recuePassage, setRecuePassage] = useState(0)
  useEffect(() => {
    try { retenirProvenance(localStorage, location.search) } catch { /* stockage refusé */ }
    const lire = () => {
      const l = lireFragment(location.hash)
      if (!l) return
      history.replaceState(null, '', location.pathname + location.search)
      setRecue(l); setRecuePassage((n) => n + 1); setEcran('reprise')
    }
    lire()
    window.addEventListener('hashchange', lire)
    return () => window.removeEventListener('hashchange', lire)
  }, [])
  const [soldeSignal, setSoldeSignal] = useState(0)
  /** L'accueil ouvre une dépense libre ; une journée conserve son rattachement.
   *  Sans ce témoin, le dernier roulage resté en mémoire gagnerait en silence. */
  const [depenseLibre, setDepenseLibre] = useState(false)
  const [depenseNote, setDepenseNote] = useState<string | null>(null)
  /** La journée que le récit 22.1 va corriger. Un identifiant et non la ligne :
   *  la liste se rafraîchit après l'enregistrement, et une copie figée
   *  afficherait l'ancien circuit sur l'écran qu'on vient de quitter. */
  const [aModifier, setAModifier] = useState<string | null>(null)
  /** Récit 22.3 — la toute première sauvegarde se dit UNE fois. */
  const [premiereSauvegarde, setPremiereSauvegarde] = useState(false)
  const [liste, setListe] = useState<Liste>([])
  const [courant, setCourant] = useState<string | null>(null)
  const [bilan, setBilan] = useState<Bilan>(null)
  const [cout, setCout] = useState<CoutRoulage | null>(null)
  const [matiere, setMatiere] = useState<Matiere | null>(null)
  // Épique 11 : elle s'allume sur une CONDITION OBSERVABLE — trois roulages
  // chronométrés sur ce circuit — et jamais sur une date.
  const [courbe, setCourbe] = useState<DonneesCourbe | null>(null)
  const [identite, setIdentite] = useState<Identite | null>(null)
  const [src, setSrc] = useState<Source | null>(null)
  const [conseil, setConseil] = useState<string | null>(null)
  /** Le circuit dont on regarde la fiche. Il voyage par son NOM et non par un
   *  identifiant : le référentiel peut ne pas le connaître, et la fiche doit
   *  quand même s'ouvrir — c'est ce que le pilote y a fait qui la remplit. */
  const [circuitVu, setCircuitVu] = useState<string | null>(null)
  /** L'année de la prochaine date (FR-82), à défaut l'année en cours. */
  const [annee, setAnnee] = useState(() => anneeDe(aujourdhui()))
  /** Ce que l'analyse a à montrer — UX-DR9, voir `aDeQuoiAnalyser`. Il démarre
   *  À VIDE : l'onglet n'apparaît qu'après la première lecture, jamais avant.
   *  L'inverse — le supposer plein puis le retirer — ferait clignoter la barre au
   *  démarrage, et une barre qui bouge sous le pouce fait taper à côté. */
  const [porte, setPorte] = useState<Porte>(
    { poste: false, moto: false, journees: 0, gestes: false })
  /** LA MOLETTE PRÉ-TOURNÉE quand on entre par une porte, et `null` quand on
   *  entre par l'onglet.
   *
   *  ⚠ IL SE REMET À `null` SUR L'ONGLET, et ce n'est pas de la propreté. L'écran
   *  d'analyse se démonte quand on le quitte : à la remontée, il relit `depart`
   *  pour son état initial. Gardé d'un passage à l'autre, le dernier raccourci
   *  emprunté déciderait de ce que l'onglet ouvre — le pilote taperait ANALYSE et
   *  retomberait sur la question qu'un lien lui avait posée trois écrans plus tôt.
   *  L'onglet est le chemin NEUTRE, et il doit le rester. */
  const [departAnalyse, setDepartAnalyse] = useState<DepartAnalyse | null>(null)
  /** L'ADOPTION SE FAIT TOUTE SEULE — « ça devrait se faire automatiquement
   *  aussi hein ». Son état est ici et non dans l'écran du compte : c'est
   *  l'application qui l'entreprend, l'écran ne fait que la raconter. */
  const [adoption, setAdoption] = useState<Adoption>({ etat: 'inconnue' })
  const [essai, setEssai] = useState(0)

  useEffect(() => {
    const d = ouvrirBase(LOCAL_NIGHT_PREVIEW ? 'mypaddock-night-preview.db' : undefined)
    // La reprise des circuits tourne AVANT que quoi que ce soit puisse partir :
    // une base écrite par la v0 range le nom du circuit dans la référence, et
    // aucune de ses lignes ne franchirait la clé étrangère (récit 1.2).
    d.init()
      .then(() => prepareLocalPreview(d))
      // AD-5 / NFR-1 : la persistance SE DEMANDE À CHAQUE DÉMARRAGE. Ce n'est
      // pas une formalité — tant qu'elle est refusée, tout ce qui n'est pas
      // encore parti au serveur, photos de la journée comprises, vit dans un
      // stockage que le navigateur peut évincer.
      .then(() => demanderPersistance())
      .then(() => normaliserCircuits(d))
      .then(() => normaliserEtats(d))
      // Les dates posées avant l'ouverture de la porte passent dans la table
      // synchronisée (AD-22). Sans rien à déplacer, c'est une lecture de plus.
      .then(() => demenager(d))
      // Instrument ③ : l'ouverture se compte AVANT toute saisie, et elle naît
      // « n'a rien produit » — l'état attendu, jamais un échec (FR-59).
      .then(() => ouverture(d))
      // Le marquage « cette ouverture a produit une saisie » n'est PAS ici :
      // il vit dans le dépôt, sur le chemin d'écriture. Posé écran par écran,
      // il finissait par manquer au suivant — et un marquage manquant ne se
      // signale pas, il fait juste dire à l'instrument que rien n'a été saisi.
      .then(() => setDb(d))
      // ⚠ LE FILET. Sans lui, un seul échec — OPFS refusé, worker interdit,
      // stockage plein — laissait l'écran sur « chargement… » POUR TOUJOURS,
      // sans un mot. C'est le seul défaut du produit qui transforme un clic
      // publicitaire en écran blanc, et le WebView d'Instagram sur iOS est
      // exactement le terrain où il se déclenche.
      .catch((e: unknown) => setPanne((e as Error)?.message ?? 'cause inconnue'))
  }, [])

  // L'identité est lue en local et survit hors ligne : traverser un tunnel ne
  // déconnecte personne, ça suspend seulement la synchronisation.
  useEffect(() => { if (!LOCAL_NIGHT_PREVIEW) return surCompte(setIdentite) }, [])
  useEffect(() => {
    if (db) return surveillerMotoDeChargement(db)
  }, [db, identite?.id, adoption])

  // La synchronisation continue ne s'allume qu'à TROIS conditions : un compte,
  // une instance à qui parler, et une base déjà adoptée une fois. La troisième
  // n'est pas une précaution de confort — sans elle, le journal d'avant le
  // compte serait rejoué, et c'est précisément ce que l'adoption évite.
  useEffect(() => {
    if (!db) return
    if (!identite || !powersyncConfigure || !estAdopte(identite.id)) { void db.disconnect(); return }
    void db.connect(creerConnecteur(identite.id, (i) =>
      console.warn('[synchro] ligne écartée', i)))
    return () => { void db.disconnect() }
    // `adoption` est dans les dépendances pour que la synchronisation continue
    // s'allume DÈS que l'adoption automatique aboutit, sans attendre un
    // rechargement. Sans elle, la première sauvegarde réussissait et le suivi
    // continu restait éteint jusqu'à la prochaine ouverture.
  }, [db, identite, adoption])


  const rafraichir = useCallback(async (base: Db) => {
    /* ⚠ LE SOLDE SE RELIT ICI ET PAS AILLEURS, parce qu'ici est déjà la liste
       exacte des moments où il peut avoir bougé : à l'ouverture, à chaque
       écriture, au retour au premier plan. Garder un portrait passe par
       `onEcrit`, donc par ce chemin — un compteur branché sur un abonnement à
       part aurait fini par rater le seul instant qui compte, celui où le crédit
       vient d'être dépensé. */
    setSoldeSignal((n) => n + 1)
    setListe(await listerRoulages(base))
    // AD-6 : l'accueil se recalcule À L'OUVERTURE et à chaque écriture. Rien ne
    // tourne pendant que l'application est fermée, donc rien ne peut avoir
    // manqué son rendez-vous — l'accueil est immunisé par construction.
    setSrc(await sourceAccueil(base, aujourdhui()))
    setAnnee(await anneeAffichee(base, aujourdhui()))
    setConseil(await conseilDuJour(base, aujourdhui()))
    /* ⚠ ET L'ONGLET D'ANALYSE SE RECALCULE ICI, avec tout le reste. Posé dans un
       effet à lui, il aurait raté la seule chose qui compte : la PREMIÈRE
       dépense, le PREMIER geste, la TROISIÈME journée — c'est-à-dire l'instant
       exact où il doit apparaître. `rafraichir` part à l'ouverture, à chaque
       écriture des roulages, au retour au premier plan et à l'ouverture de la
       liste : ce sont déjà tous les moments où le produit gagne de la matière. */
    setPorte(await aDeQuoiAnalyser(base))
  }, [])
  /* ⚠ C'EST LA PREMIÈRE PASSE QUI LIBÈRE LE DÉCOR, et le `.finally` est
     délibéré : même si une lecture échoue, le décor doit partir. Le retenir sur
     un échec rendrait l'application inatteignable pour une saison illisible —
     exactement le défaut que le filet de `.catch` ci-dessus existe pour
     empêcher, et qu'on rouvrirait trois lignes plus bas. */
  useEffect(() => {
    if (!db) return
    void rafraichir(db).finally(() => setPretPremierEcran(true))
  }, [db, rafraichir])

  // A fresh device can finish its first local read before the account arrives.
  // Refresh home and Analysis once per completed sync, without delaying startup.
  useEffect(() => {
    if (!db) return
    let derniereLecture: number | undefined
    const relire = (status: Db['currentStatus']) => {
      const passage = status.lastSyncedAt?.getTime()
      if (!status.hasSynced || passage === undefined || passage === derniereLecture) return
      derniereLecture = passage
      void rafraichir(db).catch(() => { /* Keep the last usable screen on a transient read failure. */ })
    }
    const arreter = db.registerListener({ statusChanged: relire })
    relire(db.currentStatus)
    return arreter
  }, [db, rafraichir])

  /* L'abri se relit au retour au premier plan et quand l'invitation arrive :
     l'événement `beforeinstallprompt` est tiré une fois, tôt, et il ne repasse
     pas — l'écran doit pouvoir se mettre à jour après coup. */
  useEffect(() => {
    const relire = () => { void lireAbri().then(setAbri) }
    relire()
    return surAbri(relire)
  }, [])

  /**
   * ⚠ ET ELLE SE RECOMPOSE CHAQUE FOIS QU'ON OUVRE LA LISTE.
   *
   * `rafraichir` ne partait qu'à l'ouverture de l'application et sur les
   * écritures que l'écran des roulages déclenche lui-même. Or tout ce qui se
   * saisit DANS une journée — une dépense, un geste, une photo, une chute —
   * s'écrit depuis un autre écran et revient au bilan, jamais à la liste. La
   * liste gardait donc l'état d'avant jusqu'au prochain démarrage.
   *
   * Ce n'était déjà pas rien : une journée à 180 € s'y affichait sans son
   * argent. C'est devenu grave quand la phrase de confirmation de suppression
   * s'est mise à lire ces comptes — elle aurait annoncé « elle part seule » sur
   * une journée qui emportait une dépense. Sur le seul geste irréversible du
   * produit, une donnée périmée est un mensonge.
   */
  useEffect(() => {
    if (db && ecran === 'saison') void rafraichir(db)
  }, [db, ecran, rafraichir])

  /**
   * ⚠ LA PREMIÈRE SAUVEGARDE NE SE DEMANDE PLUS — retour de Julian : « bug de
   * sauvegarde, ça devrait se faire automatiquement aussi hein ». Il a raison
   * sur les deux plans, et le second est le vrai sujet.
   *
   * Le produit exigeait un tap sur « Première sauvegarde » pour déposer au
   * serveur ce qui avait été saisi avant le compte — et TANT QUE CE TAP
   * N'AVAIT PAS EU LIEU, la synchronisation continue restait éteinte. Une
   * saison entière pouvait donc vivre sur un seul téléphone, avec un compte
   * connecté qui affichait « en attente » sans que personne ne comprenne ce
   * qu'on attendait de lui. Une sauvegarde qu'il faut penser à faire est une
   * sauvegarde qu'on n'a pas.
   *
   * Le bouton reste, comme recours et comme preuve : on peut toujours forcer,
   * et voir ce qui est parti.
   *
   * TROIS GARDE-FOUS, et le troisième est le plus important :
   *   ① Rien ne part hors ligne — ce serait un échec garanti, et un message
   *     d'erreur pour une situation normale au paddock.
   *   ② `estAdopte` interdit de rejouer : l'adoption dépose l'état local
   *     ENTIER sous le nom du pilote, et n'a de sens qu'une fois.
   *   ③ Aucune boucle. Une tentative par apparition de compte, et une par
   *     retour de réseau ou de premier plan — c'est-à-dire par geste humain.
   *     Un échec qui se relance tout seul devient une facture.
   */
  useEffect(() => {
    if (!db || !identite || !supabaseConfigure) return
    if (estAdopte(identite.id)) { setAdoption({ etat: 'faite' }); return }
    // ⚠ ④ ET HORS PRODUCTION, ELLE NE PART PAS TOUTE SEULE — voir `ENVIRONNEMENT`
    //   dans product.ts pour l'enchaînement complet. Le drapeau d'adoption vit
    //   dans le localStorage, donc par ORIGINE : sur une recette il est absent,
    //   le produit se croit vierge, et le premier « se connecter » déverse la
    //   base d'essai dans la vraie saison. Le bouton manuel reste, et il montre
    //   ce qu'il enverrait avant de l'envoyer. C'est la différence entre un
    //   dépôt décidé et un dépôt subi.
    if (!EST_PRODUCTION) { setAdoption({ etat: 'hors_production' }); return }
    if (!navigator.onLine) { setAdoption({ etat: 'attend_le_reseau' }); return }

    let vivant = true
    setAdoption({ etat: 'en_cours' })
    void adopter(db, identite.id)
      .then(({ refus }) => {
        if (!vivant) return
        /* ⚠ ELLE SE DIT UNE FOIS, EN CLAIR, ET NE SE REDIT PLUS — récit 22.3.
           C'est le seul moment du produit où le pilote a besoin d'entendre ce
           qui vient de se passer : jusque-là tout vivait sur son téléphone, et
           depuis cet instant tout est aussi ailleurs. Le redire à chaque
           ouverture en ferait un décor qu'on cesse de lire, et l'effet
           rassurant se paierait en attention perdue — le drapeau est posé au
           moment où on le montre, jamais rejoué.
           Il n'est PAS posé quand `estAdopte` a court-circuité plus haut : ce
           chemin-là est celui des ouvertures suivantes, où il n'y a rien à
           annoncer. */
        if (!refus.length && !premiereSauvegardeDite()) {
          setPremiereSauvegarde(true); marquerPremiereSauvegardeDite()
        }
        setAdoption(refus.length
          ? { etat: 'partielle', refus: refus.length, motif: refus[0].motif }
          : { etat: 'faite' })
        void rafraichir(db)
      })
      .catch((e: unknown) => {
        if (vivant) setAdoption({ etat: 'echec', motif: (e as Error).message })
      })
    return () => { vivant = false }
  }, [db, identite, essai, rafraichir])

  /* AD-6 — Les deux événements de reprise du téléphone :
     le retour au premier plan et le retour de connectivité. Sur iOS rien ne
     s'exécute pendant que l'application est fermée — WebKit a refusé Background
     Sync et n'a jamais implémenté Background Fetch. Toute file de requêtes de
     Service Worker est par ailleurs interdite par AD-4.

     Ils portent DEUX choses : le téléversement différé des photos, et le
     recalcul de l'accueil — une application laissée ouverte au premier plan ne
     changeait pas de jour. */
  useEffect(() => {
    if (!db) return
    return surRetourDeReseau(() => {
      void rafraichir(db)
      // La reprise d'une suppression locale ne dépend pas d'un compte ; seul
      // l'envoi d'une nouvelle photo est court-circuité sans identité.
      void televerserEnAttente(db, identite?.id ?? null)
      // ⚠ LA VIDÉO PASSE PAR LES MÊMES DEUX DÉCLENCHEURS, mais elle est la seule
      // à REPRENDRE au lieu de recommencer : un clip coupé à 80 % sur la 4G du
      // paddock repart de 80 % à la prochaine ouverture. C'est ce qui la rend
      // durable — sans reprise, un fichier de cette taille ne finit jamais de
      // monter et le carnet montrerait une pièce que le serveur n'a pas.
      void televerserVideosEnAttente(db, identite?.id ?? null)
      if (identite) {
        // Les documents suivent le même chemin et les mêmes deux déclencheurs :
        // un manuel versé au paddock part au retour du réseau, pas avant.
        void televerserDocuments(db, identite.id)
      }
      // Et l'adoption retente, si elle n'a pas encore abouti. C'est le seul
      // rythme qu'elle a : un geste humain, jamais une horloge.
      setEssai((n) => n + 1)
    })
  }, [db, identite, rafraichir])


  // La panne se DIT, et elle laisse une sortie. Un écran figé sur « chargement… »
  // ne se distingue pas d'un téléphone lent, donc personne ne signale rien —
  // et le pilote conclut que l'application ne marche pas.
  if (panne) return (
    <div className="ecran">
      <Entete titre="Le stockage a refusé" sous="L’application n’a pas pu s’ouvrir" />
      <p className="texte">
        Ce navigateur n'a pas accordé à MyPaddock l'espace dont il a besoin. C'est fréquent
        quand l'application s'ouvre à l'intérieur d'une autre — depuis Instagram ou Facebook,
        par exemple. Ouvrir le lien dans Safari ou Chrome suffit le plus souvent.
      </p>
      <p className="note">Détail technique : {panne}</p>
      <button className="bouton" onClick={() => location.reload()}>Réessayer</button>
      <a className="bouton secondaire" href={location.href} target="_blank" rel="noreferrer">
        Ouvrir dans le navigateur
      </a>
    </div>
  )

  // ⚠ TANT QUE LA BASE N'EST PAS LÀ, ON NE REND RIEN DU TOUT — et surtout pas
  // le mot « chargement ». Le décor d'index.html occupe l'écran depuis le
  // premier coup d'œil ; lui superposer deux mots gris serait le cacher au
  // moment précis où il sert.
  if (!db) return null

  /** La matière du récapitulatif — rassemblée à partir des mêmes données que
   *  l'écran, jamais recalculée autrement. La photo de fond vient de la COPIE
   *  LOCALE : une URL distante teinterait le canevas, et FR-36 exige de toute
   *  façon que le récapitulatif se compose sans réseau. */
  const rassembler = async (id: string): Promise<Matiere | null> => {
    const b = await bilanRoulage(db, id)
    if (!b) return null
    const ph = await photosDuRoulage(db, id)
    const caps = await listerCaps(db)
    const g = await gestesDuRoulage(db, id)
    const moto = (await listerMachines(db)).find(m => m.id === b.machine_id)
    return {
      circuit: b.circuit, date: b.date, sessions: b.sessions,
      meilleurMs: b.meilleur, ecartMs: b.ecart,
      premiere: b.reference == null,
      cout: await coutDuRoulage(db, id, anneeSaison(b.date)),
      gestes: g.map((x) => caps.find((c) => c.code === x.cap_code)?.libelle ?? x.cap_code),
      // À défaut de photo, le portrait de la machine qui a roulé. Déjà local,
      // déjà payé : la bande visuelle du récapitulatif ne reste jamais vide.
      sprite: estIllustrationImportee(moto?.sprite) ? moto!.sprite : await localPortraitData(moto?.id) ?? moto?.sprite ?? null,
      fond: ph[0] ? await lireLocale(nomLocal(ph[0])) : null,
    }
  }

  /** Charge un roulage SANS décider de l'écran. Séparer les deux a supprimé un
   *  clignotement réel : la fin d'une saisie affichait le bilan une fraction de
   *  seconde avant de basculer sur le récapitulatif. Un écran qui apparaît pour
   *  disparaître aussitôt se lit comme un bug, même quand il ne l'est pas. */
  const chargerRoulage = async (id: string) => {
    setCourant(id)
    const b = await bilanRoulage(db, id)
    setBilan(b)
    setCout(b ? await coutDuRoulage(db, id, anneeSaison(b.date)) : null)
    setCourbe(b ? await courbeDuCircuit(db, b.circuit) : null)
    return b
  }

  /**
   * OUVRIR UNE JOURNÉE — ET C'EST LA JOURNÉE QUI DÉCIDE DE L'ÉCRAN, récit 17.2.
   *
   * ⚠ CE SEUL AIGUILLAGE EST TOUT LE RÉCIT. Il n'y avait pas d'aiguillage : le
   * tap ouvrait `bilan`, toujours, y compris sur une journée saisie pour
   * septembre — et le bilan demandait alors « Meilleur tour du jour », affichait
   * « Sessions 0 », proposait de déclarer une chute et poussait « Saisir une
   * session » en bouton primaire. L'application réclamait le récit d'une journée
   * qui n'a pas eu lieu.
   *
   * Le prédicat vit dans `src/db/vecu.ts` et il tient à un FAIT OBSERVABLE — la
   * date, et la première MESURE saisie sur la journée — jamais à une heure ni à
   * un réglage. Il est le même depuis l'accueil et depuis la liste des
   * roulages : deux chemins vers la même journée ne peuvent pas ouvrir deux
   * écrans différents.
   */
  const ouvrirRoulage = async (id: string) => {
    const b = await chargerRoulage(id)
    setEcran(b && sePrepare(b) ? 'journee' : 'bilan')
    return b
  }

  /**
   * LES GESTES DE LA JOURNÉE — COMPOSÉS UNE FOIS, RENDUS SUR LES DEUX ÉCRANS.
   *
   * ⚠ CE BLOC EST LA CORRECTION D'UNE PORTE FERMÉE EN SILENCE. Le bilan portait
   * les photos, les gestes, la chute, le coût, le récapitulatif et
   * l'interrupteur de visibilité ; l'écran de préparation, non. Or sur une
   * journée datée du JOUR MÊME c'est LUI qui s'ouvre — le pilote est au
   * paddock, et il venait de perdre les six chemins sans qu'une ligne le lui
   * dise. « On change ce qui est PROPOSÉ EN PREMIER, on ne ferme aucune porte » :
   * la première moitié était tenue, la seconde ne l'était pas.
   *
   * ⚠ ET ILS SONT COMPOSÉS ICI, PAS DANS CHAQUE ÉCRAN. Deux compositions du
   * même bloc divergent à la première correction — c'est exactement ce que la
   * checklist s'interdit en se DÉPLAÇANT plutôt qu'en se dupliquant. Un seul
   * `<Photos>`, un seul `<Chutes>`, un seul `<BlocCout>`, un seul
   * `<Visibilite>`, une seule `<Tenue>` : les deux écrans reçoivent le même
   * nœud.
   *
   * ⚠ LA TENUE ENTRE ICI POUR NE PAS SE FERMER APRÈS LA PREMIÈRE SESSION.
   * Elle se déclare la veille, sur l'écran de préparation — et à la première
   * trace saisie, `sePrepare` bascule et cet écran-là disparaît au profit du
   * bilan. Montée dans le seul `<Journee>`, elle serait devenue INDÉCLARABLE et
   * INCORRIGIBLE le soir même : on ne se souvient de noter sa combinaison qu'en
   * relisant sa journée. C'est mot pour mot la porte qui s'est déjà refermée en
   * silence sur les six chemins ci-dessus, et elle ne se rouvre qu'ici.
   */
  const gestesDeLaJournee = bilan && courant ? {
    photos: <Photos db={db} roulageId={courant} />,
    /* La moto, le casque et la combinaison en une image. Le
       roulage suffit : la tenue lit ses trois liens elle-même, et un
       `machineId` passé en second aurait donné deux sources pour la même
       moto. */
    tenue: <Tenue db={db} roulageId={courant} />,
    chutes: (
      <Chutes db={db} roulageId={courant} machineId={bilan.machine_id} date={bilan.date}
              onEcrit={() => {
                void rafraichir(db)
                // Une réparation de crash écrit bien une dépense de machine,
                // mais ce bloc est un instantané de la journée. Le recalculer
                // ici évite d'exiger une navigation pour voir le coût gardé.
                void coutDuRoulage(db, courant, anneeSaison(bilan.date)).then(setCout)
              }} />
    ),
    cout: cout && (
      <BlocCout c={cout} annee={anneeSaison(bilan.date)}
                onDepense={() => { setDepenseLibre(false); setEcran('depense') }}
                onBudget={async (centimes: number) => {
                  await poserBudget(db, anneeSaison(bilan.date), centimes)
                  setCout(await coutDuRoulage(db, courant, anneeSaison(bilan.date)))
                }} />
    ),
    visibilite: <Visibilite db={db} roulageId={courant} />,
    onRecap: () => void rassembler(courant).then((m) => { setMatiere(m); setEcran('recap') }),
  } : null

  const ongletActif = ecran === 'garage' ? 'garage'
    : ecran === 'analyse' ? 'analyse'
    : ['compte', 'sonde', 'legal'].includes(ecran) ? 'compte'
    : ecran === 'accueil' || (ecran === 'depense' && depenseLibre) ? 'accueil'
    : 'saison'
  const actif = (vers: typeof ongletActif) => ({
    'data-actif': ongletActif === vers ? '1' : '0',
    'aria-current': ongletActif === vers ? 'page' as const : undefined,
  })
  /** ⚠ LA CONFIRMATION D'UNE DÉPENSE SE LIT SUR L'ACCUEIL, UNE FOIS : elle part dès qu'on
   *  va ailleurs, sinon elle se redirait au retour comme une nouvelle. */
  const aller = (vers: Ecran) => { setDepenseNote(null); setEcran(vers) }
  const retour = origine === 'saison' ? 'Ma saison' : 'Accueil'

  return (
    <div className="app-shell" data-ecran={ecran}>
      {/* ⚠ LE BANDEAU N'EST PAS DÉCORATIF. Recette et production sont identiques
          au pixel près et parlent à la MÊME base : sans ces mots, on retire une
          vraie journée en croyant éprouver un bouton. Il est en haut, il ne se
          referme pas, et il dit la conséquence — pas seulement le nom. */}
      {!EST_PRODUCTION && (
        <p className="bandeau-environnement" role="status">
          {LOCAL_NIGHT_PREVIEW ? 'Aperçu local. Copie de ton garage, sans synchronisation avec ton compte.' : MOT_ENVIRONNEMENT[ENVIRONNEMENT as Exclude<typeof ENVIRONNEMENT, 'production'>]}
        </p>
      )}
      <div className="ecran" data-ecran={ecran} data-environnement={ENVIRONNEMENT}
           data-abri={abri ? (abri.menace ? 'menace' : 'persistant') : 'inconnu'}>
        {/* ⚠ EN HAUT À GAUCHE, ET DANS LA COQUE — donc sur tous les écrans. Les
            crédits se dépensent au garage et dans l'équipement, et se liront
            demain ailleurs : un compteur posé sur l'écran où l'on dépense se
            découvre au moment où il est trop tard pour en tenir compte. Il ne
            s'affiche pas sans compte — voir `Credits.tsx`, qui dit pourquoi. */}
        {!LOCAL_NIGHT_PREVIEW && <Credits signal={soldeSignal} />}
        {/* ⚠ ELLE SE DIT UNE FOIS ET NE SE REDIT PLUS — récit 22.3. Elle porte
            la seule chose que le pilote ne peut pas déduire de l'écran : ce qui
            vivait sur son téléphone est maintenant aussi ailleurs. Elle ne
            réclame rien, elle ne se referme par aucun tap obligatoire, et elle
            disparaît au changement d'écran comme un fait qu'on a lu. */}
        {premiereSauvegarde && (
          <p className="fait premiere-sauvegarde" role="status">
            C'est gardé. Ta saison est maintenant sur ton compte en plus de ce téléphone —
            elle redescendra sur tes autres appareils, et tu n'auras plus rien à faire pour ça.
          </p>
        )}
        {ecran === 'accueil' && (
          <Accueil db={db} src={src} conseil={conseil} abri={abri}
                   onNouveau={() => { setOrigine('accueil'); aller('nouveau') }}
                   onOuvrir={(id) => { setDepenseNote(null); setOrigine('accueil'); void ouvrirRoulage(id) }}
                   onGarage={() => aller('garage')} onLegal={() => aller('legal')}
                   annee={annee} onPlan={() => aller('saison')}
                   depenseNote={depenseNote}
                   onDepense={() => {
                     setDepenseNote(null); setDepenseLibre(true); setEcran('depense')
                   }}
                   onAller={(vers, roulageId) => {
                     setDepenseNote(null)
                     // L'argent d'une journée se saisit SUR la journée : la
                     // dépense d'engagement porte `cible = 'roulage'`, et la
                     // saisir ailleurs la rattacherait à la saison seule.
                     // ⚠ On CHARGE sans ouvrir : passer par l'aiguillage
                     // afficherait la journée une fraction de seconde avant de
                     // basculer sur la dépense, et un écran qui apparaît pour
                     // disparaître se lit comme un bug.
                     if (vers === 'budget') {
                       setDepenseLibre(false)
                       void chargerRoulage(roulageId).then(() => setEcran('depense'))
                     }
                     else setEcran('garage')
                   }} />
        )}
        {ecran === 'saison' && (
          <Plan db={db} annee={annee} liste={liste}
                onJournee={(id) => { setOrigine('saison'); void ouvrirRoulage(id) }}
                onModifier={(id) => { setAModifier(id); setEcran('modifier') }}
                onNouveau={() => { setOrigine('saison'); setEcran('nouveau') }}
                onReprendre={() => { setRecue(null); setEcran('reprise') }}
                onEcrit={() => void rafraichir(db)}
                /* Le bilan nomme SA saison : l'analyse s'ouvre sur l'argent de cette
                   année-là, poste par poste. */
                onArgentParPoste={porte.poste
                  ? (periode) => {
                    setDepartAnalyse({ domaine: 'finance', axe: 'poste', periode: [periode] })
                    setEcran('analyse')
                  }
                  : null} />
        )}
        {ecran === 'reprise' && (
          <Reprise key={recuePassage} db={db} recue={recue}
                   onFini={(a) => { setRecue(null); setAnnee(a); setEcran('saison'); void rafraichir(db) }}
                   onAnnuler={() => { setRecue(null); setEcran('saison') }} />
        )}
        {/* ⚠ LA LIGNE VIENT DE `liste`, ET C'EST VOULU : elle porte déjà le
            circuit, la date, le groupe et la machine, lus dans la même requête
            que la liste. Une seconde lecture par identifiant ferait un second
            chemin vers les mêmes colonnes, et c'est toujours celui-là qui prend
            du retard. Si la journée n'y est plus — elle vient d'être retirée
            depuis un autre onglet — l'écran ne se monte simplement pas. */}
        {ecran === 'modifier' && aModifier && liste.some((r) => r.id === aModifier) && (
          <Modifier db={db} r={liste.find((r) => r.id === aModifier)!}
                    onFini={() => { setAModifier(null); setEcran('saison'); void rafraichir(db) }}
                    onAnnuler={() => { setAModifier(null); setEcran('saison') }} />
        )}
        {ecran === 'nouveau' && (
          <Nouveau db={db} onValider={async (r) => {
            const id = await creerRoulage(db, r)
            setCourant(id); await rafraichir(db)
            /* ⚠ ON NE DEMANDE PAS LE CHRONO D'UNE JOURNÉE QUI N'A PAS EU LIEU
               — récit 17.1. La saisie d'une date future marchait déjà ; c'est
               la ligne suivante qui mentait, en enchaînant sur « Meilleur tour
               de la session » pour le 12 septembre saisi le 25 août.
               Une journée saisie AUJOURD'HUI garde son chemin : c'est le geste
               du soir en rentrant du circuit, et il ne change pas. */
            if (estAVenir(r.date)) await ouvrirRoulage(id)
            else setEcran('session')
          }} retour={retour} onAnnuler={() => setEcran(origine)} />
        )}
        {ecran === 'session' && courant && (
          <Session onValider={async (ms) => {
            await ajouterSession(db, courant, ms)
            await rafraichir(db)
            // FR-36 : LE RÉCAPITULATIF SE COMPOSE TOUT SEUL ET S'AFFICHE SANS
            // AVOIR ÉTÉ DEMANDÉ à la fin de la saisie. Ce n'est pas une
            // fonctionnalité qu'on va chercher : c'est ce que le produit rend
            // au pilote pour le travail qu'il vient de faire.
            await chargerRoulage(courant)
            setMatiere(await rassembler(courant))
            setEcran('recap')
          }} onAnnuler={() => void ouvrirRoulage(courant)} />
        )}
        {ecran === 'bilan' && bilan && courant && gestesDeLaJournee && (
          <BilanEcran
            db={db} b={bilan} courbe={courbe} identite={identite}
            onSession={() => setEcran('session')}
            retour={retour} onRetour={() => setEcran(origine)}
            onRecap={gestesDeLaJournee.onRecap}
            photos={gestesDeLaJournee.photos}
            chutes={gestesDeLaJournee.chutes}
            cout={gestesDeLaJournee.cout}
            tenue={gestesDeLaJournee.tenue}
            visibilite={gestesDeLaJournee.visibilite}
            onCircuit={() => { setCircuitVu(bilan.circuit); setEcran('circuit') }}
            onAnalyse={analysable(porte)
              ? () => {
                setDepartAnalyse({ domaine: 'performance', axe: 'circuit' })
                setEcran('analyse')
              }
              : null}
          />
        )}
        {/* ⚠ LE MÊME ROULAGE, L'AUTRE MOITIÉ DU CHEMIN — récit 17.2. Ce n'est
            pas un second bilan : c'est ce qui PRÉPARE la journée, là où le
            bilan raconte ce qu'elle a été. Aucun des deux n'est atteignable
            depuis l'autre par erreur — `sePrepare` tranche, et il tranche sur
            un fait observable. */}
        {ecran === 'journee' && bilan && courant && gestesDeLaJournee && (
          <Journee
            db={db}
            r={{ id: bilan.id, circuit: bilan.circuit, date: bilan.date,
                 machine_id: bilan.machine_id }}
            /* ⚠ LES MÊMES NŒUDS QUE LE BILAN, ET C'EST TOUTE LA CORRECTION. Ces
               six chemins se fermaient en silence sur une journée du jour même. */
            photos={gestesDeLaJournee.photos}
            chutes={gestesDeLaJournee.chutes}
            cout={gestesDeLaJournee.cout}
            tenue={gestesDeLaJournee.tenue}
            visibilite={gestesDeLaJournee.visibilite}
            onRecap={gestesDeLaJournee.onRecap}
            onAller={(vers) => {
              if (vers === 'budget') { setDepenseLibre(false); setEcran('depense') }
              else setEcran('garage')
            }}
            onSession={() => setEcran('session')}
            onCircuit={() => { setCircuitVu(bilan.circuit); setEcran('circuit') }}
            retour={retour} onRetour={() => setEcran(origine)}
          />
        )}
        {ecran === 'recap' && matiere && courant && (
          <Recap db={db} matiere={matiere} onFermer={() => void ouvrirRoulage(courant)} />
        )}
        {ecran === 'depense' && (depenseLibre || (courant && bilan)) && (
          <Depense db={db}
                   roulageId={depenseLibre ? null : courant}
                   dateRoulage={depenseLibre ? null : bilan?.date ?? null}
                   retour={depenseLibre ? 'Accueil' : 'La journée'}
                   onFini={async (centimes) => {
                     await rafraichir(db)
                     if (depenseLibre) {
                       const total = await depenseSaison(db, Number(aujourdhui().slice(0, 4)))
                       setDepenseNote(
                         `Dépense notée · ${formaterEuros(centimes)} · Saison ${formaterEuros(total)}`)
                       setDepenseLibre(false); setEcran('accueil')
                     }
                     else if (courant) void ouvrirRoulage(courant)
                   }}
                   onAnnuler={() => {
                     if (depenseLibre) { setDepenseLibre(false); setEcran('accueil') }
                     else if (courant) void ouvrirRoulage(courant)
                   }} />
        )}
        {ecran === 'garage' && (
          <Garage db={db} onEcrit={() => void rafraichir(db)}
                  /* LA PORTE DU GARAGE — FINANCE · MOTO, et elle n'existe que
                     s'il y a de l'argent à répartir. `null` la retire : Garage
                     ne rend rien du tout, plutôt qu'un lien gris. */
                  onArgentParMoto={porte.moto
                    ? () => {
                        // ⚠ ELLE OUVRE SUR TOUTES LES SAISONS, ET SON LIBELLÉ NE NOMME
                        // AUCUNE ANNÉE : « ce que chaque moto t'a coûté » se lit sur la
                        // vie de la machine, pas sur l'exercice en cours, et le garage
                        // lui-même n'est découpé par aucune saison. C'est aussi la seule
                        // période sur laquelle l'écran a de la matière À COUP SÛR : le
                        // garde qui a offert cette porte a été mesuré sur toutes
                        // (`aDeQuoiAnalyser`), et ouvrir sur la saison la plus récente
                        // pouvait donc tomber sur un écran vide.
                        setDepartAnalyse({
                          domaine: 'finance', axe: 'moto', periode: TOUTES_ANNEES,
                        })
                        setEcran('analyse')
                      }
                    : null} />
        )}
        {/* ⚠ L'ÉCRAN NE SE MONTE QUE SI L'ONGLET EXISTE, et ce n'est pas une
            ceinture de plus. `Analyse` ne rend rien quand rien n'a de matière —
            un écran blanc entre la barre du haut et celle du bas, qui se lit
            comme un plantage. Le même test décide donc des deux : ce qui n'a pas
            d'onglet n'a pas d'écran. */}
        {ecran === 'analyse' && analysable(porte) && (
          <Analyse db={db} depart={departAnalyse ?? undefined} />
        )}
        {ecran === 'compte' && LOCAL_NIGHT_PREVIEW && <section className="bloc pile"><span className="libelle">Aperçu privé</span><h1 className="titre">Ton garage, en local.</h1><p className="texte">Cette copie permet de découvrir les nouveaux portraits de ta moto, de ta combinaison et de ton casque. Les modifications de cet aperçu restent sur ce navigateur.</p><a className="bouton secondaire" href="/">Revenir à l’application</a></section>}
        {ecran === 'compte' && !LOCAL_NIGHT_PREVIEW && <Compte db={db} identite={identite} adoption={adoption}
                                       onLegal={() => setEcran('legal')}
                                       onSonde={() => setEcran('sonde')} />}
        {ecran === 'sonde' && <Sonde db={db} onFermer={() => setEcran('compte')} />}
        {/* QO-11 : les textes existent, et ils sont ATTEIGNABLES. Un document
            juridique que rien ne lie n'a jamais été publié. */}
        {ecran === 'legal' && <Legal onFermer={() => setEcran('compte')} />}
        {/* ⚠ LE RETOUR DE LA FICHE PASSE PAR L'AIGUILLAGE, lui aussi. Écrit en
            dur, il ramenait sur `bilan` — donc, depuis la fiche ouverte d'une
            journée à venir, sur le post-mortem qu'on vient précisément de
            retirer du chemin. Une sortie qui ne ramène pas d'où l'on vient est
            un cul-de-sac déguisé. */}
        {ecran === 'circuit' && circuitVu && (
          <Circuit db={db} nom={circuitVu} retour={courant ? 'La journée' : 'Ma saison'}
                   onFermer={() => { if (courant) void ouvrirRoulage(courant); else setEcran('saison') }} />
        )}
      </div>

      {/* UX-DR9 — LA BARRE SE CALCULE, elle n'est pas une liste figée. Un onglet
          apparaît QUAND IL A QUELQUE CHOSE À MONTRER : « Machine, Saison et
          Cercle n'apparaissent pas tant qu'ils n'ont rien à montrer. »

          La règle nommait deux onglets au noyau. Elle est antérieure à la
          réorientation du 18 août, qui fait du garage le centre du produit — le
          garage a donc maintenant quelque chose à montrer, et c'est le TEST de
          la règle qui tranche, pas son exemple chiffré.

          ⚠ ET ANALYSE EST LE PREMIER ONGLET DU PRODUIT QUI APPLIQUE VRAIMENT LA
          RÈGLE — 1er septembre 2026. Les quatre autres sont rendus à plat : le
          garage parce qu'un garage vide est l'écran par lequel on déclare sa
          moto, l'accueil et le compte parce qu'ils existent avant toute saisie,
          les roulages parce que c'est là qu'on en saisit un. Aucun n'avait donc
          de test à passer, et la règle n'était plus qu'un commentaire. Celui-ci
          en a un, et il vit dans `aDeQuoiAnalyser` : au moins une dépense, ou
          trois journées vécues, ou un geste d'atelier consigné. Un pilote qui
          vient d'installer l'application voit quatre onglets, pas cinq — et le
          cinquième arrive le jour où il a de quoi le remplir, sans rien réclamer.

          ⚠ ET GARAGE EST TOUJOURS VISIBLE, y compris sans machine. Le masquer
          jusqu'à la première machine rendait la première machine INATTEIGNABLE
          — trouvé par l'essai, pas par la relecture. Un garage vide n'est pas
          une pièce vide : c'est l'écran qui explique l'axe machine et par lequel
          on déclare sa moto. AD-2 le dit déjà — une machine sans roulage est un
          état valide, donc un garage sans machine en est un aussi.

          ⚠ LE COMPTE EST DESCENDU DANS LA BARRE — retour de Julian : « le bouton
          compte un peu décevant, ça fait pas app mobile, ce serait quoi le
          mieux, en bas non ? ». Il avait raison sur les deux plans. Un lien
          souligné de treize pixels en tête d'écran, c'est la convention du web
          de 2005 ; sur un téléphone, ce qu'on atteint au pouce est en bas. Et
          surtout, ce lien portait la SAUVEGARDE — la seule chose qui empêche une
          saison entière de mourir avec le téléphone. Le ranger comme un réglage
          discret disait au pilote qu'elle en était un.

          La sonde, elle, reste un instrument et n'est pas un lieu : elle
          s'atteint depuis le compte. « À propos » reste en tête de l'accueil,
          parce qu'il doit se lire SANS compte — un inconnu venu d'une publicité
          ne doit pas avoir à ouvrir l'onglet du compte pour savoir ce qu'on fait
          de ses données. */}
      {/* ⚠ L'AVERTISSEMENT PERMANENT — LA CONTREPARTIE POSÉE PAR JULIAN LUI-MÊME
          le 25 août, et sans elle le récit 17.5 n'aurait pas dû s'écrire :

            « C'est la pratique d'un sport, un petit disclaimer en bas de l'app
              devrait suffire. »

          Ce que ça paie : le produit accepte maintenant qu'on POSE ce qu'on vient
          chercher — « poser le genou à gauche », « faire 1 min 30 » —, c'est-à-dire
          trois règles écrites levées d'un coup (le mot « objectif » interdit, la
          cible chiffrée de chrono, les caps de bravoure). Une chose qu'on s'est
          promise avant de partir pèse sur la décision qu'on prend en piste, et
          c'est exactement pour ça que ces règles existaient.

          ⚠ IL NE SE FERME PAS, IL NE SE COCHE PAS, IL NE S'OUBLIE PAS. Un
          avertissement qu'on peut renvoyer d'un tap est un avertissement qu'on
          renvoie une fois pour toutes le premier jour. Il est en bas, discret,
          sur tous les écrans — c'est le prix de la levée, et il se paie en
          continu ou il ne se paie pas. */}
      <p className="note avertissement">
        Le roulage sur circuit est une pratique sportive à risque. Ce que tu poses ici
        n'engage que toi : aucune ligne de cette application ne vaut un conseil, une
        validation, ni une raison de forcer.
      </p>

      <nav className="barre" aria-label="Navigation principale">
        <button className="onglet" {...actif('accueil')} onClick={() => setEcran('accueil')}><House aria-hidden="true" /><span>Accueil</span></button>
        <button className="onglet" {...actif('saison')} onClick={() => aller('saison')}><CalendarDays aria-hidden="true" /><span>Saison</span></button>
        <button className="onglet" {...actif('garage')} onClick={() => aller('garage')}><Wrench aria-hidden="true" /><span>Garage</span></button>
        {analysable(porte) && (
          <button className="onglet" {...actif('analyse')} onClick={() => { setDepartAnalyse(null); aller('analyse') }}><ChartNoAxesCombined aria-hidden="true" /><span>Analyse</span></button>
        )}
        <button className="onglet" {...actif('compte')} onClick={() => aller('compte')}><UserRound aria-hidden="true" /><span>Compte</span></button>
      </nav>
    </div>
  )
}


/* ─── CE QUI SITUE UNE JOURNÉE — sélecteurs plutôt que clavier partout où c'est possible.
   Les mêmes champs à la saisie et à la correction : deux copies se contrediraient à la
   première retouche. */
type Reperes = { circuit: string; date: string; rang: number | null; machineId: string | null }

const enRoulage = ({ circuit, date, rang, machineId }: Reperes) => ({
  circuit: circuit.trim(), date, groupeNom: rang ? GROUPES[rang - 1] : null,
  rang, total: rang ? GROUPES.length : null, machineId,
})

function ChampsDeLaJournee({ db, v, sur, machines }: {
  db: Db; v: Reperes; sur: (change: Partial<Reperes>) => void; machines: Machine[]
}) {
  return (
    <>
      <div className="pile">
        <div className="libelle">Circuit</div>
        <ChoixCircuit db={db} valeur={v.circuit} sur={(circuit) => sur({ circuit })} />
      </div>
      <div className="pile">
        <label className="libelle" htmlFor="journee-date">Date</label>
        <input id="journee-date" className="champ" type="date" value={v.date}
               onChange={(e) => sur({ date: e.target.value })} />
      </div>
      {/* Le choix ne s'affiche qu'à partir de DEUX machines. AD-2 : un roulage
          sans machine reste valide, donc la sélection se dé-sélectionne. */}
      {machines.length > 1 && (
        <div className="pile">
          <div className="libelle">Moto</div>
          <div className="puces">
            {machines.map((m) => (
              <button key={m.id} className="puce" data-actif={v.machineId === m.id ? '1' : '0'}
                      aria-pressed={v.machineId === m.id}
                      onClick={() => sur({ machineId: v.machineId === m.id ? null : m.id })}>
                {m.modele}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="pile">
        <div className="libelle">Groupe, à l'échelle de l'organisateur</div>
        <div className="puces deux-colonnes">
          {GROUPES.map((g, i) => (
            <button key={g} className="puce" data-actif={v.rang === i + 1 ? '1' : '0'}
                    aria-pressed={v.rang === i + 1}
                    onClick={() => sur({ rang: v.rang === i + 1 ? null : i + 1 })}>
              {g}
            </button>
          ))}
        </div>
      </div>
    </>
  )
}

function Nouveau({ db, retour, onValider, onAnnuler }: {
  db: Db; retour: string
  onValider: (r: ReturnType<typeof enRoulage>) => Promise<void> | void
  onAnnuler: () => void
}) {
  // ⚠ `machineId` PARTAIT À NULL, EN DUR. Conséquence invisible à la saisie et
  // définitive au garage : les trois chiffres de la machine — roulages,
  // meilleur tour, ce qu'elle a coûté — restaient à zéro pour toujours, quel
  // que soit le nombre de roulages saisis. L'axe machine d'AD-2 existait dans
  // le schéma et nulle part dans les données.
  const [v, setV] = useState<Reperes>({ circuit: '', date: aujourdhui(), rang: null, machineId: null })
  const [machines, setMachines] = useState<Machine[]>([])
  const [valider, occupe] = useGeste(onValider)
  useEffect(() => {
    void listerMachines(db).then((m) => {
      setMachines(m)
      // Une seule machine au garage : c'est forcément elle. Demander laquelle
      // quand il n'y a pas de choix est une question sans réponse possible.
      if (m.length === 1) setV((x) => ({ ...x, machineId: m[0].id }))
    })
  }, [db])

  return (
    <>
      <Entete titre="Nouveau roulage" retour={retour} onRetour={onAnnuler} />
      <ChampsDeLaJournee db={db} v={v} machines={machines} sur={(c) => setV((x) => ({ ...x, ...c }))} />
      {/* ⚠ CE BOUTON A ÉCRIT 25 ROULAGES POUR 5 SAISIES. Il restait vivant pendant toute
          l'écriture ; le verrou est dans `useGeste`, `occupe` ne fait que le montrer. */}
      <button className="bouton" disabled={!v.circuit.trim() || occupe}
              onClick={() => void valider(enRoulage(v))}>
        {occupe ? 'Enregistrement…' : 'Continuer'}
      </button>
      <button className="bouton secondaire" onClick={onAnnuler}>Annuler</button>
    </>
  )
}

/**
 * MODIFIER UN ROULAGE — récit 22.1, et c'est un écran qui n'existait PAS.
 *
 * ⚠ IL FALLAIT SUPPRIMER LA JOURNÉE POUR CORRIGER SA DATE. La seule écriture
 * sur `roulage` hors création était `chrono_visible` et deux normalisations
 * d'ouverture : une journée saisie au mauvais circuit se corrigeait en la
 * retirant — avec ses sessions, ses tours, ses photos, ses gestes et ses
 * dépenses — puis en tout ressaisissant. C'est la même classe de défaut que les
 * vingt-cinq roulages qu'on ne pouvait pas effacer : une donnée qu'on ne peut
 * pas corriger cesse d'être saisie.
 *
 * ⚠ ET IL DOIT EXISTER AVANT LA LANGUETTE. Le récit 22.2 pose un « modifier »
 * au bout d'un glissement ; sans cet écran, cette languette ouvrirait le vide.
 * C'est pour ça que 22.1 précède 22.2 et pas l'inverse.
 *
 * ⚠ ENTRER PAR ERREUR ET RESSORTIR NE CHANGE RIEN. Le formulaire part de ce qui
 * est en base, et rien ne s'écrit avant le tap sur « Enregistrer ». C'est une
 * clause du récit, pas une évidence : un écran qui enregistre au fil de la
 * frappe transformerait une ouverture accidentelle en modification.
 */
function Modifier({ db, r, onFini, onAnnuler }: {
  db: Db; r: Liste[number]; onFini: () => void; onAnnuler: () => void
}) {
  const [v, setV] = useState<Reperes>({
    circuit: r.circuit_nom ?? '', date: r.date_jour, rang: r.groupe_rang ?? null, machineId: r.machine_id ?? null,
  })
  const [machines, setMachines] = useState<Machine[]>([])
  useEffect(() => { void listerMachines(db).then(setMachines) }, [db])

  /* ⚠ LE MÊME VERROU QUE PARTOUT. « Une seule écriture part » est une clause du
     récit, et c'est le défaut qui a produit vingt-cinq roulages pour cinq saisies. */
  const [enregistrer, occupe] = useGeste(async () => {
    await db.writeTransaction(async (tx) => {
      await modifierRoulage(tx, r.id, enRoulage(v))
      // Sa date au plan la suit, sinon la saison compterait la journée deux fois.
      await suivreLaJournee(tx, { date: r.date_jour, circuit: r.circuit_nom ?? '' },
        { date: v.date, circuit: v.circuit.trim() })
    })
    onFini()
  })

  return (
    <>
      <Entete titre="Modifier ce roulage" retour="Ma saison" onRetour={onAnnuler} />
      <ChampsDeLaJournee db={db} v={v} machines={machines} sur={(c) => setV((x) => ({ ...x, ...c }))} />
      {/* ⚠ CE QUI NE BOUGE PAS SE DIT. Une journée porte ses sessions, ses tours, ses
          photos : sans cette phrase, on préfère la supprimer et tout ressaisir — c'est
          exactement ce que cet écran existe pour éviter. */}
      <p className="note">
        Ce que cette journée porte ne bouge pas : ses sessions, ses tours, ses photos, ses
        gestes, ses dépenses et son chargement restent tels quels.
      </p>
      <button className="bouton" disabled={!v.circuit.trim() || occupe}
              onClick={() => void enregistrer()}>
        {occupe ? 'Enregistrement…' : 'Enregistrer'}
      </button>
      <button className="bouton secondaire" onClick={onAnnuler}>Annuler</button>
    </>
  )
}

function Session({ onValider, onAnnuler }: {
  onValider: (ms: number) => Promise<void> | void; onAnnuler: () => void
}) {
  const [ms, setMs] = useState(107300)
  // Même verrou, même motif : la saisie d'une session écrit une session, un
  // tour, un marquage, puis recompose le récapitulatif. C'est le geste le plus
  // long du produit, donc celui qu'on retape le plus.
  const [valider, occupe] = useGeste(onValider)
  return (
    <>
      <Entete titre="Meilleur tour de la session" retour="La journée" onRetour={onAnnuler} />
      <p className="chiffre hud-64 chrono-saisi">{formaterChrono(ms)}</p>
      <Molettes sur={setMs} />
      <button className="bouton" disabled={occupe} onClick={() => void valider(ms)}>
        {occupe ? 'Enregistrement…' : 'Enregistrer la session'}
      </button>
      <button className="bouton secondaire" onClick={onAnnuler}>Annuler</button>
    </>
  )
}

/* ─── LE RETOUR IMMÉDIAT — UJ-1 étape 3, sans réseau ───────────────────────
   Le produit ÉNONCE ce qui s'est passé. Il ne décerne jamais. */
function BilanEcran({ db, b, cout, courbe, identite, photos, chutes, tenue, visibilite, onCircuit, onAnalyse, onSession, retour, onRetour, onRecap }: {
  db: Db; b: NonNullable<Bilan>; courbe: DonneesCourbe | null
  identite: Identite | null
  /** ⚠ LE COÛT ET LA VISIBILITÉ ARRIVENT MONTÉS, ILS NE SE COMPOSENT PLUS ICI —
   *  et ce n'est pas un goût d'architecture. L'écran de la journée à venir doit
   *  porter EXACTEMENT les mêmes : deux compositions séparées auraient divergé,
   *  et c'est déjà par une divergence de ce genre que les six chemins du bilan
   *  se sont fermés sur l'écran de préparation sans que rien ne le dise. */
  cout: React.ReactNode
  visibilite: React.ReactNode
  photos: React.ReactNode
  /** La chute de cette journée. Elle vit EN BAS du bilan, après les photos et
   *  les gestes, et sa place est une décision : en tête elle ferait de chaque
   *  journée une question, et ailleurs qu'ici elle serait introuvable le soir
   *  où l'on en a besoin. */
  chutes: React.ReactNode
  /** LA TENUE DE CETTE JOURNÉE — la moto, le casque, la combinaison en une
   *  image. Elle arrive montée pour la même raison que les autres : l'écran de
   *  préparation porte EXACTEMENT le même nœud, et c'est là qu'on la déclare la
   *  veille. Composée deux fois, elle aurait divergé ; montée seulement
   *  là-bas, elle serait devenue incorrigible dès la première session. */
  tenue: React.ReactNode
  /** Le nom du circuit ouvre sa fiche. C'est le seul endroit d'où l'on y entre :
   *  une fiche de circuit se consulte quand on pense à ce circuit-là, et c'est
   *  en regardant sa journée qu'on y pense. */
  onCircuit: () => void
  /** La porte vers l'analyse, pré-réglée sur PERFORMANCE · CIRCUIT. Elle n'est
   *  offerte que sous la courbe, et `null` quand l'onglet d'analyse lui-même
   *  n'existe pas — voir sous la courbe pourquoi les DEUX gardes sont
   *  nécessaires. */
  onAnalyse: (() => void) | null
  onSession: () => void; onRecap: () => void
  /** Là d'où l'on est venu, et comment y retourner. */
  retour: string; onRetour: () => void
}) {
  const record = b.ecart != null && b.ecart < 0
  return (
    <>
      <Entete titre={b.circuit} sous={capitale(direLeJour(b.date))} retour={retour} onRetour={onRetour}
              droite={b.meilleur != null && (<>
                <p className="chiffre">{formaterChrono(b.meilleur)}</p>
                {/* Le trophée marque un FAIT MESURÉ — on n'a jamais tourné aussi vite ici.
                    Le produit constate, il ne décerne pas. */}
                <p className="avec-trophee">{record && <Trophee taille={16} />}Meilleur tour du jour</p>
              </>)} />
      {/* La fiche du circuit s'ouvre d'ici, et de nulle part ailleurs : on
          pense à un circuit en regardant la journée qu'on y a passée. Un lien
          discret sous le titre plutôt qu'un titre cliquable — un titre qui
          réagit au doigt sans le montrer se tape par accident, et un titre qui
          le montre cesse d'être un titre. */}
      <button className="lien" onClick={onCircuit}>Ce que tu sais de ce circuit</button>

      <div className="chiffres-saison">
        {b.meilleur != null && (
          <div>
            <p className="et">À circuit constant</p>
            {/* L'écart porte TOUJOURS son signe, jamais seulement sa couleur. */}
            {b.ecart != null
              ? <p className={'va ' + (record ? 'mieux' : 'plus-lent')}>{formaterEcart(b.ecart)}</p>
              : <p className="texte">Premier chrono sur ce circuit</p>}
          </div>
        )}
        <div><p className="et">Sessions</p><p className="va">{b.sessions}</p></div>
      </div>

      {/* FR-20 — elle n'apparaît QUE quand elle a de quoi dire quelque chose.
          Une courbe de deux points fait toujours une droite, donc toujours une
          progression ou toujours une chute : le pilote y lirait un mouvement
          qui n'existe pas. Rien ne signale son absence, et rien n'annonce ce
          qu'il faudrait faire pour la voir apparaître.

          ⚠ ET ELLE RESTE ICI. Le soir d'un roulage, la courbe se regarde DANS le
          contexte de la journée qu'on vient de vivre — c'est ce qui lui donne son
          sens, et la déplacer dans l'analyse l'aurait rendue introuvable au seul
          moment où on la cherche. Elle a gagné un SECOND point de montage
          (Circuit.tsx), elle n'en a pas changé. */}
      {courbe && (
        <>
          <Courbe d={courbe} />
          {/* LA PORTE VERS L'ANALYSE, PRÉ-RÉGLÉE SUR PERFORMANCE · CIRCUIT.
              DEUX GARDES, ET LA SECONDE N'EST PAS UNE CEINTURE DE PLUS.

              · `courbe` dit que le croisement a de la matière : cette journée a
                une courbe, donc ce circuit porte au moins trois journées
                chronométrées, donc PERFORMANCE · CIRCUIT montrera au moins un
                tracé. C'est le fait, pas une supposition.
              · `onAnalyse` dit que l'ONGLET existe, et les deux comptes ne sont
                PAS le même. La courbe prend TOUTES les journées (`TOUTES_JOURNEES`
                — « un tour prouve la journée mieux qu'une date »), le test de
                l'onglet ne compte que les journées VÉCUES, au sens de
                `bilanSaison`. Trois journées annoncées pour septembre et déjà
                chronométrées font donc une courbe et zéro journée vécue : sans
                cette seconde garde, ce lien s'afficherait sous un onglet absent,
                et il ouvrirait un écran que rien ne rend. C'est exactement le
                défaut « lu par un écran, écrit par personne » que ce lot a promis
                de ne pas rejouer.

              ⚠ ET IL DIT « TES CIRCUITS », PAS « CE CIRCUIT ». Le raccourci
              tourne les deux premières molettes, domaine et axe ; il ne porte
              aucun circuit, et l'analyse rend une courbe PAR circuit. Promettre
              celui-ci et en afficher cinq serait un lien qui ment sur sa
              destination — le mot suit ce que le lien fait vraiment. */}
          {onAnalyse && (
            <button className="lien" onClick={onAnalyse}>
              Tes chronos, circuit par circuit
            </button>
          )}
        </>
      )}

      {/* FR-49 — la checklist se coche au fur et à mesure du chargement et
          reste attachée au roulage comme TRACE. Elle ne se vide jamais : c'est
          ce qui la rend utile l'année suivante, quand on ne se rappelle plus
          ce qu'on avait pris. */}
      <Checklist db={db} roulageId={b.id} jour={b.date} />

      {/* La tenue suit le chargement, et c'est la même place que sur l'écran de
          préparation : la checklist dit CE QU'ON EMPORTE, la tenue dit LEQUEL.
          Les séparer d'un demi-écran obligerait à chercher deux fois la même
          chose, et la position devait rester la même des deux côtés — un bloc
          qui change de place selon l'écran se cherche à chaque ouverture. */}
      {tenue}

      {/* FR-19 — LA VISIBILITÉ DU CHRONO EST UN INTERRUPTEUR, ROULAGE PAR
          ROULAGE, masqué par défaut. Il vit à côté du cercle parce que c'est le
          seul endroit où il a une conséquence : ailleurs, le chrono est à toi
          et personne ne le regarde. */}
      {visibilite}
      <Cercle identite={identite} circuit={b.circuit} />

      {photos}

      {chutes}

      {cout}

      <button className="bouton" onClick={onSession}>Saisir une session</button>
      <button className="bouton secondaire" onClick={onRecap}>Voir le récapitulatif</button>
    </>
  )
}

/* ─── LE COÛT — et la clause de sécurité la plus facile à violer ────────────
   Le coût de la journée est une CONSTATATION. Le coût au tour est un RAPPORT,
   et un rapport se manipule : il descend quand on roule plus. Seul, il souffle
   « roule encore ». Adossé au budget consommé, il redevient une mesure.

   FR-21 : le budget consommé est DANS LE MÊME BLOC, sans interaction pour le
   révéler — pas un dépliant, pas une seconde page.
   FR-24 : sans budget déclaré, le coût au tour NE S'AFFICHE PAS. Ni zéro, ni
   tiret : l'absence est une absence. Un champ unique le demande à ce
   moment-là — au premier coût affiché, jamais à la création du compte. */
function BlocCout({ c, annee, onDepense, onBudget }: {
  c: CoutRoulage; annee: number; onDepense: () => void; onBudget: (centimes: number) => Promise<void>
}) {
  const [saisie, setSaisie] = useState('')
  const centimes = enCentimes(saisie)
  /* ⚠ REPLIÉ PAR DÉFAUT — lot 3, 2 septembre 2026. Mesuré à 172 px sur le bilan
     d'une journée, et 172 px pour écrire « Rien de saisi » quand rien n'est
     saisi : c'était le troisième bloc le plus lourd d'un écran qui en faisait
     2051. Le MONTANT, lui, reste dehors — c'est le fait qu'on vient chercher, et
     le mettre derrière un tap coûterait exactement ce que le pli fait gagner.
     Ce qui se plie est le détail : le coût au tour, le plafond, la jauge, la
     saisie du budget — tout ce qu'on ouvre quand on a une question, jamais
     quand on passe. */
  const [ouvert, setOuvert] = useState(false)

  if (!c.journeeCentimes) {
    return (
      <div className="bloc pile">
        <TeteRepli titre="Ce que la journée a coûté" etat="Rien de saisi"
                   ouvert={ouvert} onBasculer={() => setOuvert(!ouvert)} />
        {ouvert && (<>
          <p className="texte">Rien de saisi. Ça se note plus tard, pas maintenant.</p>
          <button className="bouton secondaire" onClick={onDepense}>Ajouter une dépense</button>
        </>)}
      </div>
    )
  }

  return (
    <div className="bloc pile">
      <TeteRepli titre="Ce que la journée a coûté"
                 chiffre={formaterEuros(c.journeeCentimes)}
                 ouvert={ouvert} onBasculer={() => setOuvert(!ouvert)} />
      {ouvert && (<>

      {c.auTour ? (
        <>
          <div className="rang">
            <span className="libelle">Au tour, sur {c.tours} tour{c.tours > 1 ? 's' : ''}</span>
            <span className="chiffre hud-24">{formaterEuros(c.auTour.centimes)}</span>
          </div>
          {/* Jamais séparable du chiffre ci-dessus — et ce n'est plus ce rendu
              qui tient la clause, c'est le type : `auTour` porte son budget. */}
          {/* ⚠ « SUR L'ANNÉE », PAS « SAISON » TOUT COURT — récit 19.1. Julian a
              lu « Budget de la saison 2026 » et saisi 500 en pensant 500 par
              mois : le mot « saison » ne dit pas assez fort qu'il s'agit de
              douze mois. La période est donc collée aux deux chiffres, celui
              qu'on a dépensé comme celui qu'on s'était fixé. */}
          {/* ⚠ DEUX LIGNES, PAS UN RANG — et c'est la capture qui l'a dit, pas
              la relecture. En `rang`, le libellé et le chiffre se partagent la
              largeur ; ici les deux ont grandi le même jour — « Dépensé sur
              l'année 2026 » d'un côté, « 2 180,50 € sur 2 000 € posés pour
              l'année » de l'autre — et `.chiffre` porte `white-space: nowrap`
              pour ne jamais couper un montant de son unité. Le montant ne
              pouvait donc pas plier : il passait PAR-DESSUS le libellé, sur un
              écran de 390 px. Le même défaut avait déjà été trouvé sur la ligne
              d'équipement, et il se répare pareil. */}
          <div className="depense-annee">
            <span className="libelle">Dépensé sur l'année {annee}</span>
            <span className="rang">
              <span className="chiffre hud-24">{formaterEuros(c.auTour.consommeCentimes)}</span>
              <span className="note">
                sur {formaterEuros(c.auTour.budgetCentimes)} posés pour l'année
              </span>
            </span>
          </div>
          {/* LA JAUGE — une TRACE, pas une alarme. Elle ne change pas de couleur,
              ni près du plafond ni au-delà : « dépasser son budget n'est pas une
              faute » est une règle écrite (systeme.css), et depuis le 24 août le
              rouge est réservé au geste qui détruit.
              Ce qu'elle sait dire depuis 19.1 : la DIFFÉRENCE entre 501 € et
              2180 € sur un plafond de 500 €. Bornée à 100 %, elle rendait une
              barre pleine dans les deux cas — donc rien. */}
          {(() => {
            const j = jaugeBudget(c.auTour.consommeCentimes, c.auTour.budgetCentimes)
            return (
              <div className="jauge" role="img"
                   aria-label={`${formaterEuros(c.auTour.consommeCentimes)} dépensés sur l'année ${annee}, pour un plafond posé de ${formaterEuros(c.auTour.budgetCentimes)}`}>
                <span style={{ width: `${j.part}%` }} />
                {/* Le plafond posé, marqué sur la barre quand elle le dépasse.
                    Sans lui, le dépassement n'aurait aucune échelle. */}
                {j.repere != null && <i style={{ left: `${j.repere}%` }} aria-hidden />}
              </div>
            )
          })()}
          {/* LE REPÈRE MENSUEL — l'autre moitié de la décision du 25 août :
              « un plafond annuel ET un repère mensuel ». Dit, jamais dessiné :
              une seconde jauge vers un plafond du mois ferait du repère un
              compteur à rebours, ce que les deux clauses d'argent refusent. */}
          {(() => {
            /* ⚠ ON REGARDE, PUIS ON AFFIRME. Deux appels et un `!` faisaient dire
               au second ce que le premier venait de vérifier — un garde qui tient
               par ressemblance, pas par construction. Une seule lecture, nommée,
               et le `!` n'a plus lieu d'être : `repereMensuel` rend `null` aussi
               sur un plafond à zéro, et `formaterEuros(null!)` afficherait « 0 € ». */
            const repere = repereMensuel(c.auTour.budgetCentimes)
            return repere == null ? null : (
              <p className="note">
                Soit un repère de {formaterEuros(repere)} par mois.
                Le détail mois par mois vit au garage, dans le budget.
              </p>
            )
          })()}
        </>
      ) : (
        /* ⚠ LE CHAMP DIT SA PÉRIODE À CÔTÉ DE LA VALEUR — récit 19.1, et c'est
           le défaut que Julian a payé : « le coût est de 2180 mais le budget est
           de 500/mois ». Il a saisi un montant MENSUEL dans un champ ANNUEL, et
           rien ne l'a contredit — le mot « saison » vivait dans un `<label>`
           au-dessus, le placeholder disait « 0 », et une fois posé le chiffre ne
           réaffichait plus sa période nulle part.
           Trois choses le tiennent maintenant, et il en faut trois : le mot
           « année » dans l'étiquette, l'unité qui porte « par an » COLLÉE au
           champ, et la conversion en repère mensuel écrite sous ce qu'on tape —
           celle-là est la seule qui parle la langue du malentendu. */
        <div className="pile">
          <label className="libelle" htmlFor="budget">
            Ce que tu te fixes pour l'année {annee} entière
          </label>
          <p className="note">
            Sans lui, le coût au tour reste caché : un chiffre qui baisse quand on roule plus
            n'est pas une mesure.
          </p>
          <div className="somme">
            <input id="budget" className="champ chiffre" value={saisie}
                   onChange={(e) => setSaisie(e.target.value)}
                   inputMode="decimal" placeholder={`Pour toute l'année ${annee}`}
                   autoComplete="off" />
            <span className="unite periode"><span>€</span><span>par an</span></span>
          </div>
          {/* LA CONVERSION, ÉNONCÉE PENDANT QU'ON TAPE. 500 € posés là rendent
              « soit 41,67 € par mois » : celui qui pensait 500 par mois le voit
              immédiatement, avant de valider. Ce n'est ni un avertissement ni un
              refus — le produit ne dit pas que c'est faux, il dit ce que c'est. */}
          {(() => {
            // Même règle : le repère se lit une fois et se rend s'il existe.
            const repere = centimes == null ? null : repereMensuel(centimes)
            return repere == null || centimes == null ? null : (
              <p className="note">
                {formaterEuros(centimes)} pour l'année {annee} entière, soit un repère
                de {formaterEuros(repere)} par mois.
              </p>
            )
          })()}
          <button className="bouton secondaire" disabled={!centimes}
                  onClick={() => centimes && void onBudget(centimes)}>
            Poser le budget
          </button>
        </div>
      )}

      <button className="lien" onClick={onDepense}>Ajouter une dépense</button>
      </>)}
    </div>
  )
}

/**
 * FR-19 — L'INTERRUPTEUR DE VISIBILITÉ, roulage par roulage.
 *
 * Masqué par défaut sur tout roulage neuf, et le défaut est celui qui protège :
 * « une comparaison imposée fait cesser la saisie de celui qui en a le plus
 * besoin ». Il ne se règle jamais globalement — un réglage d'un coup pour toute
 * la saison ferait exactement ce que la clause évite.
 */
function Visibilite({ db, roulageId }: { db: Db; roulageId: string }) {
  const [visible, setVisible] = useState(false)
  useEffect(() => { void chronoVisible(db, roulageId).then(setVisible) }, [db, roulageId])
  return (
    <button className="lien discret visibilite" aria-pressed={visible}
            onClick={() => void rendreVisible(db, roulageId, !visible).then(() => setVisible(!visible))}>
      {visible ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
      <span>{visible
        ? 'Ton chrono de ce jour est visible par ton cercle. Le masquer'
        : 'Ton chrono de ce jour est masqué. Le montrer à ton cercle'}</span>
    </button>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   LA TENUE DU JOUR — moto, casque, combinaison.

   « on peut lier à la journée de roule 1) la moto quand il y en a plusieurs,
     2) le casque 3) la combi » — puis : « faire des genre de skin comme un
   jeux vidéo ». — Julian, 1er septembre 2026.

   ⚠ C'EST UNE SEULE IMAGE, ET C'EST TOUT LE SUJET. Trois vignettes posées
   côte à côte se lisent comme trois objets rangés dans une caisse ; une grille
   unique, un seul sol, une seule respiration se lisent comme une TENUE. Le
   pilote doit reconnaître sa journée d'un coup d'œil, pas la déchiffrer.

   ⚠ AUCUN SCORE, AUCUNE COMPLÉTUDE, AUCUN PALIER. Ni « 2 sur 3 », ni barre qui
   se remplit, ni pastille, ni « tenue complète ». Une pièce non déclarée n'est
   pas une case vide à remplir : c'est une pièce dont le pilote n'a rien dit, et
   le produit ne relance JAMAIS personne pour compléter un carnet (AD-2, FR-31).
   La tentation est ici plus forte qu'ailleurs — trois cases alignées appellent
   un compteur — et c'est précisément pourquoi elle est écrite.

   ⚠ ET UNE ABSENCE SE DIT EN TOUTES LETTRES. Deux absences vivent ici et elles
   ne disent PAS la même chose : « rien de déclaré » (aucune pièce liée) et
   « pas encore de portrait » (la pièce est là, son portrait n'existe pas). Les
   confondre dans un même cadre gris ferait croire à un lien manquant là où il y
   en a un. Le mot porte toujours le sens, la couleur ne le porte jamais seule
   (UX-DR8) — c'est la même règle que la silhouette du garage.
   ═══════════════════════════════════════════════════════════════════════════ */

/**
 * UNE PIÈCE DANS LA SCÈNE — son portrait s'il existe, son absence sinon.
 *
 * ⚠ ELLE NE RETOMBE PAS SUR LA PHOTO RÉELLE, à la différence du garage, et
 * c'est une décision. Le garage montre UN objet : sprite, puis photo, puis
 * silhouette. Ici les trois pièces doivent se lire comme UNE image — une photo
 * de casque à côté de deux sprites ne compose plus rien, elle se lit comme un
 * montage raté. La photo garde sa place là où elle a un sens : sur la fiche de
 * la pièce, où le portrait se fabrique à partir d'elle.
 */
function PieceDeLaTenue({ place, piece }: {
  /** LE NOM DE LA PLACE EST AUSSI LE MOT AFFICHÉ, et c'est délibéré : deux
   *  propriétés qui portent toujours la même valeur finissent par diverger, et
   *  c'est alors la feuille de style qui dit une chose et l'écran une autre. */
  place: 'moto' | 'casque' | 'combinaison'
  piece: { id: string; nom: string; sprite: string | null } | null
}) {
  const localPortrait = useLocalPortrait(piece?.id)
  const portrait = estIllustrationImportee(piece?.sprite)
    ? piece?.sprite : localPortrait ?? piece?.sprite
  return (
    <div className="tenue-piece" data-place={place}>
      {piece && portrait
        ? <img className="tenue-sprite" src={portrait} alt={`Illustration de ${piece.nom}`} />
        : (
          <p className="tenue-absente">
            <span>{piece ? 'pas encore de portrait' : 'rien de déclaré'}</span>
          </p>
        )}
      {/* Le nom de la place d'abord, la pièce ensuite : sur une place vide, la
          ligne dit quand même DE QUOI on parle. Sans elle, un cadre hachuré ne
          se distingue pas d'une image qui n'a pas chargé — le défaut exact que
          la silhouette du garage a déjà payé. */}
      <p className="tenue-nom"><b>{place}</b>{piece?.nom}</p>
    </div>
  )
}

/**
 * LE SÉLECTEUR D'UNE PIÈCE — même forme que celui de la moto (`Nouveau` et
 * `Modifier`, plus haut), et même règle : IL NE S'AFFICHE QUE S'IL Y A DE QUOI
 * CHOISIR.
 *
 * ⚠ « DE QUOI CHOISIR » EST UNE PIÈCE ICI, ET DEUX MOTOS LÀ-BAS. Ce n'est pas
 * une divergence, c'est la même règle appliquée à deux situations qui ne se
 * ressemblent pas : `creerRoulage` LIE D'OFFICE la moto unique du garage, donc
 * en dessous de deux il n'y a rien à demander. Rien ne lie une tenue d'office —
 * et rien ne doit le faire, un casque lié tout seul affirmerait un fait que
 * personne n'a déclaré. Avec un seul casque au garage, le choix reste donc
 * entier : le déclarer, ou ne rien dire. Le seuil à deux le rendrait
 * indéclarable pour la plupart des pilotes, qui n'ont qu'un casque.
 *
 * ⚠ ET LE MÊME TAP DÉLIE. Taper la pièce active la retire — c'est la seule
 * façon de corriger une déclaration, et elle doit coûter le même geste. Les
 * puces de la moto se comportent déjà exactement ainsi.
 */
function ChoixDeTenue({ titre, genre, pieces, portee, occupe, sur }: {
  titre: string
  genre: GenreDeTenue
  pieces: PieceDeTenue[]
  portee: PieceDeTenue | null
  occupe: boolean
  sur: (genre: GenreDeTenue, equipementId: string | null) => void
}) {
  if (pieces.length === 0) return null
  return (
    <div className="pile">
      <div className="libelle">{titre}</div>
      <div className="puces">
        {pieces.map((p) => (
          <button key={p.id} className="puce" disabled={occupe}
                  data-actif={portee?.id === p.id ? '1' : '0'}
                  onClick={() => sur(genre, portee?.id === p.id ? null : p.id)}>
            {p.nom}
          </button>
        ))}
      </div>
    </div>
  )
}

function Tenue({ db, roulageId }: { db: Db; roulageId: string }) {
  const [tenue, setTenue] = useState<TenueDuJour | null>(null)
  /* La relecture après écriture passe par un compteur plutôt que par un appel
     direct : l'effet garde alors SON drapeau de vie, et une réponse en retard
     ne peut pas écraser l'état d'un autre roulage. Le compteur ne s'appelle
     surtout pas `tour` — dans ce dépôt un tour est un CHRONO. */
  const [relecture, setRelecture] = useState(0)
  useEffect(() => {
    let vivant = true
    void tenueDuJour(db, roulageId).then((t) => { if (vivant) setTenue(t) })
    return () => { vivant = false }
  }, [db, roulageId, relecture])

  /* ⚠ LE MÊME VERROU QUE PARTOUT, et il n'est pas décoratif ici : la puce est
     une BASCULE. Deux taps dans la même image de rendu verraient tous les deux
     l'ancien état — le premier lie le casque, le second le délie aussitôt, et
     le pilote voit sa déclaration disparaître sans comprendre. `useGeste` ferme
     la porte sur une valeur mutable, seule à être lue et écrite dans le même
     rendu. */
  const [poser, occupe] = useGeste(async (genre: GenreDeTenue, id: string | null) => {
    await poserPieceDeTenue(db, roulageId, genre, id)
    setRelecture((n) => n + 1)
  })

  /* « Je ne sais pas encore » et « il n'y a rien » sont deux états : le second
     se dit, le premier se tait. Annoncer « rien de déclaré » le temps d'une
     requête écrirait un fait faux à chaque ouverture — récit 17.2. */
  if (!tenue) return null

  /* ⚠ LE BLOC PARLE DE LA TENUE, ET LA MOTO SEULE N'EN EST PAS UNE. Tant
     qu'aucune pièce n'est portée ni disponible, il n'existe pas — sinon le
     pilote qui ne tient pas son équipement verrait à chaque journée un portrait
     de moto qu'il a déjà au garage, sous un titre qui lui rappelle ce qu'il n'a
     pas saisi. C'est une relance déguisée, et rien ici ne relance (AD-2). La
     moto REJOINT la scène dès qu'il y a une tenue à composer avec elle : c'est
     elle qui fait l'image, ce n'est pas elle qui la justifie. */
  const sansTenue = !tenue.casque && !tenue.combinaison
    && tenue.casques.length === 0 && tenue.combinaisons.length === 0
  if (sansTenue) return null

  return (
    <section className="bloc tenue">
      {/* Sans temps grammatical : ce bloc est le MÊME nœud sur le bilan et sur
          l'écran de préparation. « ce que tu portais » mentirait sur l'un,
          « ce que tu porteras » sur l'autre. */}
      <h2 className="titre-section">La tenue de ce jour-là</h2>

      <div className="tenue-scene">
        {/* ⚠ LES TROIS PLACES SUIVENT LA MÊME RÈGLE, et la moto y a échappé une
            version durant : une place n'apparaît que si elle a quelque chose à
            DIRE (une pièce portée) ou quelque chose à FAIRE (une pièce à
            choisir ici). Sinon elle répète « rien de déclaré » sans qu'aucun
            geste de ce bloc puisse y répondre.

            La moto n'a que la première branche, et c'est ce qui la distingue :
            elle se choisit à la création de la journée, pas ici. Sur une
            journée sans machine liée — `creerRoulage` accepte un `machineId`
            nul, garage vide au moment de la saisie — la place restait affichée
            avec une absence que rien dans cet écran ne pouvait lever. */}
        {tenue.machine && <PieceDeLaTenue place="moto" piece={tenue.machine} />}
        {(tenue.casque || tenue.casques.length > 0) && (
          <PieceDeLaTenue place="casque" piece={tenue.casque} />
        )}
        {(tenue.combinaison || tenue.combinaisons.length > 0) && (
          <PieceDeLaTenue place="combinaison" piece={tenue.combinaison} />
        )}
      </div>

      <ChoixDeTenue titre="Casque" genre="casque" pieces={tenue.casques}
                    portee={tenue.casque} occupe={occupe} sur={(g, id) => void poser(g, id)} />
      <ChoixDeTenue titre="Combinaison" genre="combinaison" pieces={tenue.combinaisons}
                    portee={tenue.combinaison} occupe={occupe} sur={(g, id) => void poser(g, id)} />
    </section>
  )
}
