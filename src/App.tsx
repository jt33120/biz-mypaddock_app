import { useCallback, useEffect, useState } from 'react'
import { ArrowUpRight, CalendarDays, ChartNoAxesCombined, Flag, Gauge, House, MoreHorizontal, ShieldCheck, UserRound, Wrench } from 'lucide-react'
import { ENVIRONNEMENT, EST_PRODUCTION, MOT_ENVIRONNEMENT, PRODUCT_NAME } from './product'
import { demanderPersistance, ouvrirBase } from './db/powersync'
import { direLAbri, lireAbri, proposerInstallation, surAbri, type Abri } from './db/abri'
import {
  ajouterSession, anneeSaison, bilanRoulage, coutDuRoulage, creerRoulage, depenseSaison, formaterChrono,
  classerRoulages, listerMachines, type Machine,
  enCentimes, formaterEcart, formaterEuros, listerRoulages, normaliserCircuits,
  modifierRoulage, normaliserEtats, poserBudget, poserPieceDeTenue, supprimerRoulage,
  type ContenuDuRoulage,
  type CoutRoulage,
} from './db/depot'
import {
  tenueDuJour, type GenreDeTenue, type PieceDeTenue, type TenueDuJour,
} from './db/equipement'
import { Depense } from './ecrans/Depense'
import { Credits } from './ecrans/Credits'
import { jaugeBudget, repereMensuel } from './db/budget'
import { NoterUneDepense } from './ecrans/Budget'
import { surCompte, type Identite } from './db/compte'
import { creerConnecteur, powersyncConfigure } from './db/connecteur'
import { adopter, estAdopte, marquerPremiereSauvegardeDite, premiereSauvegardeDite } from './db/sauvegarde'
import { supabaseConfigure } from './db/supabase'
import { ouverture } from './db/mesures'
import { surRetourDeReseau, televerserEnAttente } from './db/photos'
import { televerserVideosEnAttente } from './db/video'
import { Photos } from './ecrans/Photos'
import { TeteRepli } from './ecrans/Repli'
import { Icone } from './ecrans/Icones'
import { useGlissement } from './ecrans/glissement'
import { Recap } from './ecrans/Recap'
import { lireLocale, nomLocal, photosDuRoulage } from './db/photos'
import { gestesDuRoulage, listerCaps } from './db/gestes'
import type { Matiere } from './recap/composer'
import { conseilDuJour, direAVenir, direPasse, sourceAccueil, type Source } from './db/accueil'
import { anneeAffichee, demenager, suivreLaJournee } from './db/plan'
import { montantDe, NOM_ETAT, prixAu } from './plan/calcul'
import { anneeDe, jourComplet, jourDuMois, jourLisible, plageLisible } from './plan/ecrit'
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
import { Saison } from './ecrans/Saison'
import { Cercle } from './ecrans/Cercle'
import { chronoVisible, rendreVisible } from './db/cercle'
import { courbeDuCircuit, type Courbe as DonneesCourbe } from './db/courbe'
import { evenements, viserEvenement, type Evenement } from './db/atelier'
import {
  chiffresChoisis, ETIQUETTES as ETIQUETTES_CHIFFRES, MAX as MAX_CHIFFRES,
  poserChiffres, valeurs as valeursChiffres, type Cle, type Valeur as ValeurChiffre,
} from './db/chiffres'
import { televerserDocuments } from './db/documents'
import { Chutes } from './ecrans/Chute'
import { Preparation } from './ecrans/Preparation'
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
type Ecran = 'accueil' | 'garage' | 'roulages' | 'plan' | 'reprise' | 'analyse' | 'nouveau' | 'modifier' | 'session' | 'bilan' | 'journee' | 'depense' | 'recap' | 'compte' | 'sonde' | 'legal' | 'circuit'
type Bilan = Awaited<ReturnType<typeof bilanRoulage>>
type Liste = Awaited<ReturnType<typeof listerRoulages>>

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
    if (db && ecran === 'roulages') void rafraichir(db)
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
      <p className="libelle">l'application n'a pas pu s'ouvrir</p>
      <h1 className="titre">Le stockage a refusé</h1>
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
    : 'roulages'

  return (
    <div className="app-shell">
      <div className="sol" aria-hidden />
      {/* ⚠ LE BANDEAU N'EST PAS DÉCORATIF. Recette et production sont identiques
          au pixel près et parlent à la MÊME base : sans ces mots, on retire une
          vraie journée en croyant éprouver un bouton. Il est en haut, il ne se
          referme pas, et il dit la conséquence — pas seulement le nom. */}
      {!EST_PRODUCTION && (
        <p className="bandeau-environnement" role="status">
          {LOCAL_NIGHT_PREVIEW ? 'APERÇU LOCAL · Copie de ton garage, sans synchronisation avec ton compte' : MOT_ENVIRONNEMENT[ENVIRONNEMENT as Exclude<typeof ENVIRONNEMENT, 'production'>]}
        </p>
      )}
      <header className="app-header">
        <button className="app-brand" onClick={() => setEcran('accueil')} aria-label={`${PRODUCT_NAME} · Accueil`}>
          <Flag aria-hidden="true" /><span className="app-wordmark">{PRODUCT_NAME}</span>
          <span className="app-edition">Night Session</span>
        </button>
        <span className="app-season"><Gauge aria-hidden="true" /> Saison {annee}</span>
      </header>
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
          <p className="note premiere-sauvegarde">
            C'est gardé. Ta saison est maintenant sur ton compte en plus de ce téléphone —
            elle redescendra sur tes autres appareils, et tu n'auras plus rien à faire pour ça.
          </p>
        )}
        {ecran === 'accueil' && (
          <Accueil db={db} src={src} conseil={conseil} abri={abri}
                   onNouveau={() => { setDepenseNote(null); setEcran('nouveau') }}
                   onOuvrir={(id) => { setDepenseNote(null); return ouvrirRoulage(id) }}
                   onGarage={() => { setDepenseNote(null); setEcran('garage') }}
                   onLegal={() => { setDepenseNote(null); setEcran('legal') }}
                   annee={annee} onPlan={() => { setDepenseNote(null); setEcran('plan') }}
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
        {ecran === 'plan' && (
          <Plan db={db} annee={annee} onJournee={(id) => void ouvrirRoulage(id)}
                onReprendre={() => { setRecue(null); setEcran('reprise') }}
                onEcrit={() => void rafraichir(db)} />
        )}
        {ecran === 'reprise' && (
          <Reprise key={recuePassage} db={db} recue={recue}
                   onFini={(a) => { setRecue(null); setAnnee(a); setEcran('plan'); void rafraichir(db) }}
                   onAnnuler={() => { setRecue(null); setEcran('plan') }} />
        )}
        {ecran === 'roulages' && <Roulages db={db} liste={liste} onOuvrir={ouvrirRoulage}
                                            annee={annee} onPlan={() => setEcran('plan')}
                                            onModifier={(id) => { setAModifier(id); setEcran('modifier') }}
                                            onNouveau={() => setEcran('nouveau')}
                                            onEcrit={() => void rafraichir(db)}
                                            onArgentParPoste={porte.poste
                                              ? (annee) => {
                                                // La porte ouvre sur LA saison qu'on regardait, pas
                                                // sur celle que l'analyse choisirait par défaut.
                                                setDepartAnalyse({
                                                  domaine: 'finance', axe: 'poste', periode: [annee],
                                                })
                                                setEcran('analyse')
                                              }
                                              : null} />}
        {/* ⚠ LA LIGNE VIENT DE `liste`, ET C'EST VOULU : elle porte déjà le
            circuit, la date, le groupe et la machine, lus dans la même requête
            que la liste. Une seconde lecture par identifiant ferait un second
            chemin vers les mêmes colonnes, et c'est toujours celui-là qui prend
            du retard. Si la journée n'y est plus — elle vient d'être retirée
            depuis un autre onglet — l'écran ne se monte simplement pas. */}
        {ecran === 'modifier' && aModifier && liste.some((r) => r.id === aModifier) && (
          <Modifier db={db} r={liste.find((r) => r.id === aModifier)!}
                    onFini={() => { setAModifier(null); setEcran('roulages'); void rafraichir(db) }}
                    onAnnuler={() => { setAModifier(null); setEcran('roulages') }} />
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
          }} onAnnuler={() => setEcran('accueil')} />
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
            onAccueil={() => setEcran('accueil')}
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
            onAccueil={() => setEcran('accueil')}
          />
        )}
        {ecran === 'recap' && matiere && courant && (
          <Recap db={db} matiere={matiere} onFermer={() => void ouvrirRoulage(courant)} />
        )}
        {ecran === 'depense' && (depenseLibre || (courant && bilan)) && (
          <Depense db={db}
                   roulageId={depenseLibre ? null : courant}
                   dateRoulage={depenseLibre ? null : bilan?.date ?? null}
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
          <Circuit db={db} nom={circuitVu}
                   onFermer={() => { if (courant) void ouvrirRoulage(courant); else setEcran('roulages') }} />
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
        <button className="onglet" data-actif={ongletActif === 'accueil' ? '1' : '0'} onClick={() => setEcran('accueil')} aria-current={ongletActif === 'accueil' ? 'page' : undefined}><House aria-hidden="true" /><span>ACCUEIL</span></button>
        <button className="onglet" data-actif={ongletActif === 'garage' ? '1' : '0'} onClick={() => { setDepenseNote(null); setEcran('garage') }} aria-current={ongletActif === 'garage' ? 'page' : undefined}><Wrench aria-hidden="true" /><span>GARAGE</span></button>
        <button className="onglet" data-actif={ongletActif === 'roulages' ? '1' : '0'} onClick={() => { setDepenseNote(null); setEcran('roulages') }} aria-current={ongletActif === 'roulages' ? 'page' : undefined}><Flag aria-hidden="true" /><span>ROULAGES</span></button>
        {analysable(porte) && <button className="onglet" data-actif={ongletActif === 'analyse' ? '1' : '0'}
          onClick={() => { setDepenseNote(null); setDepartAnalyse(null); setEcran('analyse') }}
          aria-current={ongletActif === 'analyse' ? 'page' : undefined}><ChartNoAxesCombined aria-hidden="true" /><span>ANALYSE</span></button>}
        <button className="onglet" data-actif={ongletActif === 'compte' ? '1' : '0'} onClick={() => { setDepenseNote(null); setEcran('compte') }} aria-current={ongletActif === 'compte' ? 'page' : undefined}><UserRound aria-hidden="true" /><span>COMPTE</span></button>
      </nav>
    </div>
  )
}

/* ─── ACCUEIL — ce qui est le plus proche dans le temps ────────────────────
   UJ-2 : on n'ouvre jamais sur du vide, et jamais sur des cadres en attente.
   Une seule action quand il n'y a rien. */
/* ─── L'ACCUEIL TEMPOREL — récits 6.1 et 6.2 ───────────────────────────────
   DEUX ZONES, et leur propriété n'est pas la même.

   · La ZONE TEMPORELLE est en tête et APPARTIENT AU SYSTÈME (FR-15). Le pilote
     n'y touche pas : c'est le produit qui décide de ce qui est le plus proche
     dans le temps, et c'est ce qui lui permet de changer tout seul entre deux
     roulages sans que rien n'ait tourné pendant la fermeture (AD-6).
   · La ZONE DES CHIFFRES est en dessous et appartient au pilote.

   FR-13, testé ligne par ligne : chaque libellé ÉNONCE UN FAIT et jamais une
   échéance ni une injonction. Pas d'impératif, pas d'exclamation, pas de mot de
   rareté. Un libellé qui y échoue est un défaut au même titre qu'un calcul faux. */
function Accueil({ db, src, conseil, abri, annee, depenseNote, onNouveau, onOuvrir, onPlan, onLegal, onGarage, onDepense, onAller }: {
  db: Db; src: Source | null; conseil: string | null; abri: Abri | null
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
  // RIEN DE SAISI : la phrase qui dit ce que fait le produit prend la place du
  // slogan, qui passe en second (FR-78). Un inconnu ne devine pas « Repeat ».
  const inconnu = src?.genre === 'vide'
  return (
    <>
      <header className="tete">
        <div className="home-heading"><span className="libelle">Le plaisir, entre deux sessions</span><h1 className="titre">Ton paddock.</h1></div>
        <nav className="reglages"><button className="lien" onClick={onLegal}>à propos</button></nav>
      </header>
      <section className="night-hero" aria-labelledby="night-title">
        <img src="/images/night-session.webp" alt="" width="1536" height="1024" fetchPriority="high" />
        <div className="night-hero-copy">
          {inconnu ? (<>
            <span className="night-hero-kicker"><Flag aria-hidden="true" /> Ride. Remember. Repeat.</span>
            <h2 id="night-title" className="phrase">Pose ta saison, sache ce qu’elle coûte, garde ta moto prête.</h2>
          </>) : (<>
            <span className="night-hero-kicker"><Flag aria-hidden="true" /> La piste. Ta moto. Ton histoire.</span>
            <h2 id="night-title">Ride.<br /><span>Remember.</span><br />Repeat.</h2>
            <p>Les journées qui comptent.<br />La moto qui les accompagne.</p>
          </>)}
          <div className="night-hero-portes">
            <button className="bouton" onClick={onPlan}>
              {inconnu ? 'Poser ma saison' : `Ma saison ${annee}`} <CalendarDays aria-hidden="true" />
            </button>
            <button className="bouton secondaire" onClick={onGarage}>
              Entrer au garage <ArrowUpRight aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
      <div className="home-dashboard">
      <div className="home-primary">
        <h2 className="home-section-title"><CalendarDays aria-hidden="true" /> Dans ton carnet</h2>
      <ZoneTemporelle src={src} annee={annee} onNouveau={onNouveau} onOuvrir={onOuvrir} onPlan={onPlan} />
      {/* ⚠ IL EST ICI, ET PAS DANS L'ÉCRAN DU COMPTE. Celui que ça menace est
          justement celui qui n'a pas de compte : un inconnu venu d'une publicité
          qui saisit sa première journée dans un onglet. Le mettre derrière le
          compte, c'est le montrer à ceux qui sont déjà protégés. */}
      <Abrite abri={abri} />
      {/* ⚠ LA PRÉPARATION N'APPARAÎT QUE SUR UN ROULAGE À VENIR, et jamais sur
          le dernier vécu. « Ce qui reste à faire » sur une journée déjà passée
          serait un reproche, et le produit ne reproche rien.

          Elle vit sous la zone temporelle et au-dessus des chiffres : c'est ce
          qu'on vient chercher quand une date approche, et ce n'est rien du tout
          le reste de l'année — où elle est simplement absente. */}
      {src?.genre === 'a_venir' && (
        <Preparation db={db} repliable
                     roulage={{ id: src.roulage.id, machineId: src.roulage.machine_id,
                                date: src.roulage.date_jour }}
                     onAller={(vers) => onAller(vers, src.roulage.id)} />
      )}
      {/* La saisie vit avant l'analyse et sur tout accueil, même sans roulage :
          un achat existe toute l'année. Le formulaire s'ouvre sur sa page. */}
      </div>
      <div className="home-secondary">
        <h2 className="home-section-title"><ShieldCheck aria-hidden="true" /> Au fil de la saison</h2>
      <NoterUneDepense onOuvrir={onDepense} />
      {depenseNote && <p className="note" role="status">{depenseNote}</p>}
      {src && src.genre !== 'vide' && <ZoneChiffres db={db} />}
      {conseil && <Conseil texte={conseil} />}
      </div>
      </div>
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
      {/* ⚠ REPLIÉ PAR DÉFAUT — lot 3, 2 septembre 2026. Mesuré à 216 px sur un
          accueil qui en faisait 1562 : c'était le deuxième bloc le plus lourd de
          l'écran le plus ouvert du produit, et il y était À CHAQUE OUVERTURE.

          ⚠ ET CE N'EST PAS UN FAIT DE LA SAISON, C'EST UNE INVITATION. « Une
          source de l'accueil est CE QU'ON A ENVIE DE VOIR, jamais ce qu'on a
          oublié de faire » — la règle est écrite en tête de `db/accueil.ts`, et
          une proposition d'installation est exactement l'autre moitié. Elle
          n'est pas retirée pour autant : le risque qu'elle nomme est réel, un
          navigateur PEUT libérer la place et la saison avec. Le titre le dit
          replié — « ta saison vit dans un onglet » se lit sans ouvrir — et ce
          qu'il faut faire est derrière un tap au lieu d'un cinquième d'écran. */}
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
   geste à part entière, et il n'a rien à voir avec ce retour-là. Elle ne porte
   plus aucun écran ; elle ne coûte rien à personne.

   ⚠ CE QUI N'EST PAS CONCERNÉ : le conseil du jour reste. Il n'a jamais rien
   demandé au pilote — c'est une phrase à lire, pas un champ à remplir. */

function ZoneTemporelle({ src, annee, onNouveau, onOuvrir, onPlan }: {
  src: Source | null; annee: number
  onNouveau: () => void; onOuvrir: (id: string) => void; onPlan: () => void
}) {
  // Il n'existe AUCUN écran vide (FR-14) : sans donnée, une seule action, et une
  // phrase qui dit ce que l'application fait — pas ce qu'il faudrait faire.
  if (!src || src.genre === 'vide') {
    return (
      <>
        <div className="bloc pile">
          <div className="libelle">Rien de saisi</div>
          <div style={{ fontSize: 18 }}>
            Un premier roulage ouvrira les analyses. Une dépense peut déjà être notée ci-dessous.
          </div>
        </div>
        <button className="bouton" onClick={onNouveau}>Saisir mon premier roulage</button>
      </>
    )
  }

  /* ─── LES QUATRE SOURCES DE L'ATELIER — épique 9 ────────────────────────
     Chacune énonce UN FAIT et ne demande rien (FR-13). Aucune ne porte de
     compteur à rebours, aucune ne dit ce qui reste à faire, et aucune ne
     désigne une saisie manquante — c'est la clause qui a fait réécrire la
     deuxième ligne du tableau de FR-12. */

  if (src.genre === 'anniversaire') {
    return (
      <div className="bloc pile">
        <div className="libelle">Il y a {src.ans === 1 ? 'un an' : `${src.ans} ans`}, jour pour jour</div>
        <div className="titre">{src.libelle}</div>
        <div className="libelle faible">à {src.circuit}</div>
      </div>
    )
  }

  if (src.genre === 'evenement') {
    return (
      <div className="bloc pile">
        <div className="rang">
          <span className="libelle">Tu vises</span>
          {/* Une date APPROXIMATIVE se dit approximative. Afficher « dans
              97 jours » sur un « juin » inventerait une précision. */}
          {src.jours != null && <span className="hud-16 miami">{direAVenir(src.jours)}</span>}
        </div>
        <div className="titre">{src.libelle}</div>
        {src.centimes != null && (
          <div className="libelle faible">environ {formaterEuros(src.centimes)} estimés</div>
        )}
      </div>
    )
  }

  /* UNE DATE POSÉE, RIEN ENCORE DE RÉSERVÉ. Elle tient la place de la prochaine
     journée tout l'hiver, avec son état : « retenue » n'est pas « réservée ». */
  if (src.genre === 'plan') {
    const { date: d } = src
    const montant = montantDe(prixAu(d, aujourdhui()))
    return (
      <>
        <button className="bloc pile time-card" onClick={onPlan}>
          <div className="rang">
            <span className="libelle">Prochaine date · {NOM_ETAT[d.etat]}</span>
            <span className="hud-16 miami">{direAVenir(src.jours)}</span>
          </div>
          <div className="titre">{d.circuit}</div>
          <div className="rang">
            <span className="libelle">{plageLisible(d.date, d.jours, annee)}</span>
            <span className="chiffre hud-16">{montant == null ? 'sans prix' : formaterEuros(montant)}</span>
          </div>
        </button>
        <button className="bouton secondaire" onClick={onNouveau}>Saisir un roulage</button>
      </>
    )
  }

  if (src.genre === 'piece') {
    return (
      <div className="bloc pile">
        <div className="libelle">Au garage</div>
        <div className="titre">{src.libelle}</div>
        <div className="libelle faible">
          {src.n > 1 ? `et ${src.n - 1} autre${src.n > 2 ? 's' : ''} · ` : ''}
          sur la {src.machine}
        </div>
      </div>
    )
  }

  if (src.genre === 'reparations') {
    return (
      <div className="bloc pile">
        <div className="libelle">Ça peut attendre</div>
        <div className="titre">
          {src.n} chose{src.n > 1 ? 's' : ''} à regarder
        </div>
        <div className="libelle faible">sur la {src.machine}</div>
      </div>
    )
  }

  const r = src.roulage
  const aVenir = src.genre === 'a_venir'

  return (
    <>
      <button className="bloc pile time-card" onClick={() => onOuvrir(r.id)}>
        <div className="rang">
          <span className="libelle">{aVenir ? 'Prochain roulage' : 'Dernier roulage'}</span>
          {/* « dans 12 jours » et « il y a 3 jours » énoncent. Ni « plus que »,
              ni « encore », ni « reste » — ces mots-là fabriquent une pression. */}
          <span className="hud-16 miami">
            {aVenir ? direAVenir(src.jours) : direPasse(src.jours)}
          </span>
        </div>

        <div className="titre">{r.circuit_nom}</div>
        {aVenir && <div className="libelle">{jourLisible(r.date_jour, annee)}</div>}

        {aVenir ? (
          // FR-12 : sur un roulage à venir, le seul chiffre qui a du sens est le
          // meilleur tour DÉJÀ FAIT ICI. Pas un objectif, pas un écart à combler.
          <div className="rang">
            <span className="libelle">
              {src.meilleurIci != null ? 'Ton meilleur tour ici' : 'Jamais roulé ici'}
            </span>
            {src.meilleurIci != null && (
              <span className="chiffre hud-40 miami avec-trophee">
                <Trophee taille={20} />{formaterChrono(src.meilleurIci)}
              </span>
            )}
          </div>
        ) : (
          <>
            {r.meilleur != null && (
              <div className="rang">
                <span className="libelle">Meilleur tour du jour</span>
                {/* Le trophée marque un FAIT MESURÉ — le meilleur tour — et rien
                    d'autre. Il n'est jamais posé sur un objectif ni sur un reste
                    à faire : le produit constate, il ne décerne pas. */}
                <span className="chiffre hud-40 miami avec-trophee">
                  <Trophee taille={20} />{formaterChrono(r.meilleur)}
                </span>
              </div>
            )}
            <div className="rang">
              <span className="libelle">
                {r.sessions} session{r.sessions > 1 ? 's' : ''}
              </span>
              {/* Le coût s'affiche s'il existe, et RIEN ne le réclame s'il
                  manque : une source de l'accueil est ce qu'on a envie de voir,
                  jamais ce qu'on a oublié de faire. */}
              {r.cout_centimes > 0 && (
                <span className="chiffre hud-16">{formaterEuros(r.cout_centimes)}</span>
              )}
            </div>
          </>
        )}
      </button>

      <button className="bouton secondaire" onClick={onNouveau}>Saisir un roulage</button>

    </>
  )
}

/**
 * LES ÉVÉNEMENTS VISÉS — FR-54, « un objet léger ».
 *
 * Sa pauvreté est le sujet, pas un manque : une date APPROXIMATIVE et un coût
 * ESTIMÉ. Exiger un jour précis transformerait un désir en engagement, et le
 * pilote cesserait d'en poser. Rien ici ne relance, rien ne décompte.
 */
function Evenements({ db, onEcrit }: { db: Db; onEcrit: () => void }) {
  const [liste, setListe] = useState<Evenement[]>([])
  const [saisie, setSaisie] = useState(false)
  const [libelle, setLibelle] = useState('')
  const [date, setDate] = useState('')
  const [cout, setCout] = useState('')

  const charger = useCallback(async () => setListe(await evenements(db)), [db])
  useEffect(() => { void charger() }, [charger])

  const poser = async () => {
    await viserEvenement(db, {
      libelle, date: date || null, centimes: cout.trim() ? enCentimes(cout) : null,
    })
    setLibelle(''); setDate(''); setCout(''); setSaisie(false)
    await charger(); onEcrit()
  }

  return (
    <>
      {liste.length > 0 && <div className="libelle">Ce que tu vises</div>}
      {liste.map((e) => (
        <div key={e.id} className="bloc rang">
          <span className="texte">{e.libelle}</span>
          <span className="libelle faible">
            {e.date_approx ? `vers le ${jourDuMois(e.date_approx, anneeDe(aujourdhui()))}` : 'sans date'}
            {e.cout_estime_centimes != null ? ` · ~${formaterEuros(e.cout_estime_centimes)}` : ''}
          </span>
        </div>
      ))}
      {saisie ? (
        <div className="bloc pile">
          <div className="libelle">Ce que tu vises</div>
          <input className="champ" value={libelle} onChange={(e) => setLibelle(e.target.value)}
                 placeholder="Bol d'Or" autoComplete="off" />
          <div className="libelle">Quand, à peu près</div>
          <input className="champ" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <div className="libelle">Ce que ça coûterait, à vue de nez</div>
          <input className="champ" value={cout} onChange={(e) => setCout(e.target.value)}
                 placeholder="600" inputMode="decimal" />
          <button className="bouton" disabled={!libelle.trim()} onClick={() => void poser()}>
            Le viser
          </button>
          <button className="lien" onClick={() => setSaisie(false)}>Annuler</button>
        </div>
      ) : (
        <button className="lien" onClick={() => setSaisie(true)}>Viser un événement</button>
      )}
    </>
  )
}

/** La zone des chiffres — elle appartient au pilote. Elle porte sa saison, pas
 *  la journée : la zone du dessus s'en charge déjà. */
/**
 * LA ZONE DES CHIFFRES — FR-15, la seule moitié de l'accueil qui appartient au
 * pilote. Deux clauses la tiennent, et elles se voient :
 *   · la disposition par défaut est complète et utilisable telle quelle ;
 *   · le réarrangement n'est JAMAIS une étape d'installation — pas d'assistant,
 *     pas d'invite, pas de pastille. Un lien discret, sous la zone, pour qui
 *     le cherche.
 */
function ZoneChiffres({ db }: { db: Db }) {
  const [choisis, setChoisis] = useState<Cle[]>(chiffresChoisis)
  const [vals, setVals] = useState<Record<Cle, ValeurChiffre> | null>(null)
  const [regler, setRegler] = useState(false)
  useEffect(() => { void valeursChiffres(db).then(setVals) }, [db])
  if (!vals) return null

  const basculer = (c: Cle) => {
    const l = choisis.includes(c)
      // On ne descend jamais sous UN chiffre : une zone vide sous-délivre, et
      // un écran qui sous-délivre signale l'abandon (FR-14).
      ? (choisis.length > 1 ? choisis.filter((x) => x !== c) : choisis)
      : (choisis.length < MAX_CHIFFRES ? [...choisis, c] : choisis)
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
        {choisis.map((c) => (
          <div key={c}>
            <p className="et">{ETIQUETTES_CHIFFRES[c]}</p>
            <p className="va">{vals[c].valeur}</p>
            {vals[c].ou && <p className="ou">{vals[c].ou}</p>}
          </div>
        ))}
      </div>
      {regler ? (
        <div className="bloc pile">
          <div className="libelle">ce que tu veux voir · {choisis.length} sur {MAX_CHIFFRES}</div>
          <div className="puces">
            {(Object.keys(ETIQUETTES_CHIFFRES) as Cle[]).map((c) => (
              <button key={c} className="puce" data-actif={choisis.includes(c) ? '1' : '0'}
                      onClick={() => basculer(c)}>
                {ETIQUETTES_CHIFFRES[c].toUpperCase()}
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

function Roulages({ db, liste, annee, onPlan, onOuvrir, onModifier, onNouveau, onEcrit, onArgentParPoste }: {
  db: Db; liste: Liste; annee: number; onPlan: () => void
  onOuvrir: (id: string) => void; onModifier: (id: string) => void
  onNouveau: () => void; onEcrit: () => void
  /** La porte du bilan de saison vers l'analyse — FINANCE · POSTE. `null` quand
   *  aucune dépense n'est saisie : le bilan ne montre alors rien à ouvrir. */
  onArgentParPoste: ((annee: number) => void) | null
}) {
  const groupes = classerRoulages(liste)
  return (
    <>
      <header className="rides-header"><div><span className="libelle">Le carnet de ta saison</span><h1 className="titre">Tes roulages.</h1><p className="texte faible">Les circuits changent. Les souvenirs restent.</p></div><Flag aria-hidden="true" /></header>
      {/* Ce qui vient avant ce qui est passé : la saison qu'on prépare s'ouvre
          d'ici, au-dessus du bilan de celle qu'on a vécue. */}
      <button className="bouton secondaire" onClick={onPlan}>
        <CalendarDays aria-hidden="true" /> Ma saison {annee}
      </button>
      {/* Le bilan de saison ouvre l'écran des roulages : c'est la vue d'ensemble
          de ce que la liste détaille en dessous. Consultable à tout moment
          (FR-55), jamais réservé à une fin de saison. */}
      <Saison db={db} onArgentParPoste={onArgentParPoste} />

      {/* UN ROULAGE EST UNE JOURNÉE, jamais une session — Julian a eu à le
          rappeler, ce qui veut dire que l'écran ne le disait pas. Il le dit
          maintenant, une fois, à l'endroit où l'on compte. */}
      <div className="libelle rides-count">Roulages · {liste.length} journée{liste.length > 1 ? 's' : ''}</div>
      {/* ⚠ `seul` : LES SECTIONS VIDES SE TAISENT, SAUF QUAND ELLES SONT SEULES —
          lot 3, 2 septembre 2026. « Aujourd'hui · Aucun roulage aujourd'hui »
          coûtait 65 px pour ne rien dire, et il les coûtait TOUS LES JOURS sauf
          onze par an. C'est la règle que le budget applique déjà à ses postes :
          « un poste vide ne s'affiche ni à zéro ni en tiret — il n'a rien à
          dire ».

          ⚠ MAIS UN ÉCRAN ENTIÈREMENT MUET N'EST PAS UN ÉCRAN VIDE, C'EST UN
          ÉCRAN CASSÉ. Quand AUCUNE section n'a de journée, la phrase est la
          seule chose que le pilote a à lire : `seul` la laisse alors passer, et
          seulement là. Sans ce garde, un compte neuf ouvrait ROULAGES sur un
          titre et un bouton, sans un mot expliquant ce qui manque. */}
      <SectionRoulages id="aujourdhui" titre="Aujourd'hui" vide="Aucun roulage aujourd'hui."
                       seul={!liste.length}
                       db={db} liste={groupes.aujourdhui} onOuvrir={onOuvrir}
                       onModifier={onModifier} onEcrit={onEcrit} />
      <SectionRoulages id="a-venir" titre="À venir" vide="Aucun roulage à venir."
                       seul={false}
                       db={db} liste={groupes.aVenir} onOuvrir={onOuvrir}
                       onModifier={onModifier} onEcrit={onEcrit} />
      <SectionRoulages id="passes" titre="Passés" vide="Aucun roulage passé."
                       seul={false}
                       db={db} liste={groupes.passes} onOuvrir={onOuvrir}
                       onModifier={onModifier} onEcrit={onEcrit} />
      <button className="bouton" onClick={onNouveau}>Saisir un roulage</button>
      {/* FR-54 — L'ÉVÉNEMENT VISÉ vit ici et non au garage : il ne touche pas la
          machine, il vise une SORTIE. « Désiré avant d'être réservé » : c'est
          exactement ce qui manquait à l'accueil temporel pour avoir quelque
          chose à montrer quand rien n'est encore réservé. */}
      <Evenements db={db} onEcrit={onEcrit} />
    </>
  )
}

/** Ce qu'une section montre avant de proposer le reste. Trois journées : c'est
 *  ce qui tient sous le pli avec le titre, et c'est aussi la profondeur à
 *  laquelle on se souvient encore de ce qu'on cherche. */
const JOURNEES_MONTREES = 3

function SectionRoulages({ id, titre, vide, seul, db, liste, onOuvrir, onModifier, onEcrit }: {
  id: 'aujourdhui' | 'a-venir' | 'passes'; titre: string; vide: string
  /** `true` seulement pour la section qui doit parler quand AUCUNE n'a de
   *  journée — voir le commentaire de l'appelant. */
  seul: boolean
  db: Db; liste: Liste
  onOuvrir: (id: string) => void; onModifier: (id: string) => void; onEcrit: () => void
}) {
  /* ⚠ LE RESTE SE DÉPLIE, IL NE DISPARAÎT PAS, ET LE LIEN LE COMPTE. Quatre
     journées passées faisaient 536 px à elles seules. Montrer les trois
     dernières et DIRE combien il y en a d'autres n'est pas cacher un fait :
     c'est le nommer. Une liste tronquée en silence, elle, est un mensonge —
     Julian s'est déjà retrouvé avec vingt-cinq roulages là où il en avait saisi
     cinq, et c'est précisément une liste à laquelle on ne peut pas se fier qui
     a coûté le plus cher à ce produit. */
  const [tout, setTout] = useState(false)
  if (!liste.length && !seul) return null
  const montrees = tout ? liste : liste.slice(0, JOURNEES_MONTREES)
  const cachees = liste.length - montrees.length
  return (
    <section className="pile groupe-roulages" aria-labelledby={`roulages-${id}`}>
      <h2 id={`roulages-${id}`} className="titre-section">{titre}</h2>
      {liste.length ? montrees.map((r) => (
        <LigneRoulage key={r.id} db={db} r={r} onOuvrir={onOuvrir}
                      onModifier={onModifier} onEcrit={onEcrit} />
      )) : <p className="note">{vide}</p>}
      {cachees > 0 && (
        <button className="lien" onClick={() => setTout(true)}>
          Voir les {cachees} autre{cachees > 1 ? 's' : ''}
        </button>
      )}
    </section>
  )
}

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
function LigneRoulage({ db, r, onOuvrir, onModifier, onEcrit }: {
  db: Db; r: Liste[number]; onOuvrir: (id: string) => void
  onModifier: (id: string) => void; onEcrit: () => void
}) {
  const [confirme, setConfirme] = useState(false)
  const glisse = useGlissement()
  const [retirer, occupe] = useGeste(async () => {
    await supprimerRoulage(db, r.id)
    onEcrit()
  })
  const chronoAccessible = r.meilleur != null
    ? `chrono ${formaterChrono(r.meilleur)}` : estAVenir(r.date_jour) ? 'à venir' : 'aucun chrono'
  // Une journée à venir n'a pas de crash « à renseigner » (FR-80).
  const crashAccessible = r.chutes > 0
    ? r.chutes === 1 ? 'Crash documenté' : `${r.chutes} crashs documentés`
    : estAVenir(r.date_jour) ? null
    : r.crash_statut === 'aucun' ? 'Aucun crash déclaré' : 'Crash à renseigner'
  const cetteAnnee = anneeDe(aujourdhui())
  const quand = jourComplet(r.date_jour, cetteAnnee)

  /* ⚠ LA PHRASE NOMME CE QUI EST LÀ. La suppression emporte aussi les gestes,
     la checklist et LES DÉPENSES DE LA JOURNÉE : promettre moins que ce qu'on
     détruit est le seul mensonge qu'un produit ne peut pas se permettre sur son
     unique geste irréversible. Les comptes descendent avec la liste, donc la
     phrase est là au tap — une confirmation qui attend une requête est une
     confirmation qu'on tape deux fois. */
  const enumere = (c: ContenuDuRoulage): string => {
    const p: string[] = []
    if (c.sessions) p.push(`${c.sessions} session${c.sessions > 1 ? 's' : ''} chronométrée${c.sessions > 1 ? 's' : ''}`)
    if (c.photos) p.push(`${c.photos} photo${c.photos > 1 ? 's' : ''}`)
    if (c.gestes) p.push(`${c.gestes} geste${c.gestes > 1 ? 's' : ''} déclaré${c.gestes > 1 ? 's' : ''}`)
    if (c.chutes) p.push(`${c.chutes} crash${c.chutes > 1 ? 's' : ''} documenté${c.chutes > 1 ? 's' : ''}`)
    if (c.depenses) p.push(`${c.depenses} dépense${c.depenses > 1 ? 's' : ''} — ${formaterEuros(c.depenses_centimes)}`)
    if (c.checklist) p.push('sa checklist')
    if (!p.length) return ''
    return p.length === 1 ? p[0] : `${p.slice(0, -1).join(', ')} et ${p[p.length - 1]}`
  }

  return (
    <div className="bloc pile ligne-glissante" data-ouvert={glisse.ouvert ? '1' : '0'}
         data-roulage-id={r.id} data-jour={r.date_jour}>
      {/* ⚠ `touch-action: pan-y` VIT DANS LA FEUILLE, SUR CETTE CLASSE. Sans lui
          le navigateur ne sait pas qu'il garde le défilement vertical pour lui,
          et une liste qu'on fait défiler s'entrouvre sous le pouce. */}
      <div className="ride-card-meta">
        <span className="libelle">{jourLisible(r.date_jour, cetteAnnee)}</span>
        <button className="ride-options" aria-expanded={glisse.ouvert}
                aria-label={`Options pour ${r.circuit_nom}, ${quand}`}
                onClick={() => { if (glisse.ouvert) glisse.fermer(); else glisse.ouvrir() }}>
          <MoreHorizontal aria-hidden="true" /> Options
        </button>
      </div>
      <div className="pile glissable" {...glisse.liaisons}
           role="button" tabIndex={0}
           aria-label={['Ouvrir ' + r.circuit_nom, quand, chronoAccessible, crashAccessible]
             .filter(Boolean).join(', ')}
           onClick={() => { if (!glisse.ouvert) onOuvrir(r.id) }}
           onKeyDown={(e) => {
             if (!glisse.ouvert && (e.key === 'Enter' || e.key === ' ')) {
               e.preventDefault(); onOuvrir(r.id)
             }
           }}>
        <div className="rang">
          <span className="titre" style={{ fontSize: 20 }}>{r.circuit_nom}</span>
        </div>
        <div className="rang">
          <span className="hud-12 faible">
            {r.groupe_nom ?? '—'}{r.groupe_rang ? ` · ${r.groupe_rang}/${r.groupe_total}` : ''}
          </span>
          <span className="rang ligne-roulage-resultats">
            {r.chutes > 0 && (
              <span className="marqueur-crash">
                <Icone nom="impact" taille={14} />
                {r.chutes === 1 ? 'Crash' : `${r.chutes} crashs`}
              </span>
            )}
            <span className="chiffre hud-24 miami">
              {r.meilleur != null ? formaterChrono(r.meilleur) : '—'}
            </span>
          </span>
        </div>
      </div>

      {confirme ? (
        <div className="pile">
          <p className="note">
            {enumere(r)
              ? <>Cette journée part définitivement, avec {enumere(r)}.</>
              : <>Cette journée ne contient rien d'autre : elle part seule.</>}
          </p>
          <div className="rang">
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
        /* ─── LES DEUX LANGUETTES — récit 22.2 ──────────────────────────────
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
              Le rouge du produit est compté — un essai unitaire recompte les
              `.bouton.destructif` et les `.lien.destructif` contre le nombre
              écrit dans systeme.css — et une troisième forme de bouton rouge
              sortirait de ce compte sans que rien ne le dise. C'est le conteneur
              `.languettes` qui leur donne leur taille de cible (NFR-8, 56 px) et
              leur partage de largeur, pas leur classe. */}
          <button className="lien" onClick={() => { glisse.fermer(); onModifier(r.id) }}>
            <Icone nom="crayon" taille={14} /> Modifier cette journée
          </button>
          <button className="lien destructif"
                  onClick={() => { glisse.fermer(); setConfirme(true) }}
                  aria-label={`retirer la journée du ${quand} à ${r.circuit_nom}`}>
            <Icone nom="poubelle" taille={14} /> Retirer cette journée
          </button>
        </div>
      )}
    </div>
  )
}

/* ─── NOUVEAU ROULAGE — sélecteurs plutôt que clavier partout où c'est possible */
function Nouveau({ db, onValider, onAnnuler }: {
  db: Db
  onValider: (r: { circuit: string; date: string; groupeNom: string | null; rang: number | null; total: number | null; machineId: string | null }) => Promise<void> | void
  onAnnuler: () => void
}) {
  const [circuit, setCircuit] = useState('')
  const [date, setDate] = useState(aujourdhui())
  const [rang, setRang] = useState<number | null>(null)
  // ⚠ `machineId` PARTAIT À NULL, EN DUR. Conséquence invisible à la saisie et
  // définitive au garage : les trois chiffres de la machine — roulages,
  // meilleur tour, ce qu'elle a coûté — restaient à zéro pour toujours, quel
  // que soit le nombre de roulages saisis. L'axe machine d'AD-2 existait dans
  // le schéma et nulle part dans les données.
  const [machines, setMachines] = useState<Machine[]>([])
  const [machineId, setMachineId] = useState<string | null>(null)
  const [valider, occupe] = useGeste(onValider)
  useEffect(() => {
    void listerMachines(db).then((m) => {
      setMachines(m)
      // Une seule machine au garage : c'est forcément elle. Demander laquelle
      // quand il n'y a pas de choix est une question sans réponse possible.
      if (m.length === 1) setMachineId(m[0].id)
    })
  }, [db])

  return (
    <>
      <div className="libelle">Nouveau roulage</div>

      <div className="pile">
        <div className="libelle">Circuit</div>
        <ChoixCircuit db={db} valeur={circuit} sur={setCircuit} />
      </div>

      {/* Le choix ne s'affiche qu'à partir de DEUX machines. AD-2 : un roulage
          sans machine reste valide, donc la sélection se dé-sélectionne. */}
      {machines.length > 1 && (
        <div className="pile">
          <div className="libelle">Moto</div>
          <div className="puces">
            {machines.map((m) => (
              <button key={m.id} className="puce" data-actif={machineId === m.id ? '1' : '0'}
                      onClick={() => setMachineId(machineId === m.id ? null : m.id)}>
                {m.modele.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="pile">
        <div className="libelle">Date</div>
        <input className="champ" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>

      <div className="pile">
        <div className="libelle">Groupe · échelle de l'organisateur</div>
        <div className="puces">
          {GROUPES.map((g, i) => (
            <button key={g} className="puce" data-actif={rang === i + 1 ? '1' : '0'}
                    onClick={() => setRang(rang === i + 1 ? null : i + 1)}>
              {g.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* ⚠ CE BOUTON A ÉCRIT 25 ROULAGES POUR 5 SAISIES. Il restait vivant
          pendant toute l'écriture — worker OPFS, marquage de saisie, puis quatre
          requêtes de recalcul de l'accueil — et rien ne bougeait à l'écran. On
          retape, et chaque tap est une journée de plus, indélébile jusqu'ici.
          Le verrou est dans `useGeste` et il est mutable, pas d'état : deux taps
          dans la même image de rendu voient tous les deux l'ancien état. */}
      <button className="bouton" disabled={!circuit.trim() || occupe}
              onClick={() => void valider({
                circuit: circuit.trim(), date,
                groupeNom: rang ? GROUPES[rang - 1] : null,
                rang, total: rang ? GROUPES.length : null, machineId,
              })}>
        {occupe ? 'enregistrement…' : 'Continuer'}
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
  const [circuit, setCircuit] = useState(r.circuit_nom ?? '')
  const [date, setDate] = useState(r.date_jour)
  const [rang, setRang] = useState<number | null>(r.groupe_rang ?? null)
  const [machines, setMachines] = useState<Machine[]>([])
  const [machineId, setMachineId] = useState<string | null>(r.machine_id ?? null)
  useEffect(() => { void listerMachines(db).then(setMachines) }, [db])

  /* ⚠ LE MÊME VERROU QUE PARTOUT. « Une seule écriture part » est une clause du
     récit, et c'est exactement le défaut qui a produit 25 roulages pour 5
     saisies : le bouton reste vivant pendant l'écriture — worker OPFS, marquage
     de saisie, puis le recalcul de la liste — et rien ne bouge à l'écran.
     Ici le second tap n'écrirait pas une journée de plus mais rejouerait le même
     UPDATE ; il remettrait surtout `circuit_id` à nul une seconde fois, donc
     relancerait la résolution serveur pour rien. */
  const [enregistrer, occupe] = useGeste(async () => {
    await db.writeTransaction(async (tx) => {
      await modifierRoulage(tx, r.id, {
        circuit: circuit.trim(), date,
        groupeNom: rang ? GROUPES[rang - 1] : null,
        rang, total: rang ? GROUPES.length : null, machineId,
      })
      // Sa date au plan la suit, sinon la saison compterait la journée deux fois.
      await suivreLaJournee(tx, { date: r.date_jour, circuit: r.circuit_nom ?? '' },
        { date, circuit: circuit.trim() })
    })
    onFini()
  })

  return (
    <>
      <div className="libelle">Modifier ce roulage</div>

      <div className="pile">
        <div className="libelle">Circuit</div>
        <ChoixCircuit db={db} valeur={circuit} sur={setCircuit} />
      </div>

      {machines.length > 1 && (
        <div className="pile">
          <div className="libelle">Moto</div>
          <div className="puces">
            {machines.map((m) => (
              <button key={m.id} className="puce" data-actif={machineId === m.id ? '1' : '0'}
                      onClick={() => setMachineId(machineId === m.id ? null : m.id)}>
                {m.modele.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="pile">
        <div className="libelle">Date</div>
        <input className="champ" type="date" value={date}
               onChange={(e) => setDate(e.target.value)} />
      </div>

      <div className="pile">
        <div className="libelle">Groupe · échelle de l'organisateur</div>
        <div className="puces">
          {GROUPES.map((g, i) => (
            <button key={g} className="puce" data-actif={rang === i + 1 ? '1' : '0'}
                    onClick={() => setRang(rang === i + 1 ? null : i + 1)}>
              {g.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* ⚠ CE QUI NE BOUGE PAS SE DIT. Une journée porte ses sessions, ses
          photos, ses gestes et ses dépenses : sans cette phrase, corriger une
          date ressemble à une opération risquée, et on préfère supprimer et
          ressaisir — c'est-à-dire exactement ce que cet écran existe pour
          éviter. */}
      <p className="note">
        Ce que cette journée porte ne bouge pas : ses sessions, ses tours, ses photos, ses
        gestes, ses dépenses et son chargement restent tels quels.
      </p>

      <button className="bouton" disabled={!circuit.trim() || occupe}
              onClick={() => void enregistrer()}>
        {occupe ? 'enregistrement…' : 'Enregistrer'}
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
      <div className="libelle">Meilleur tour de la session</div>
      <div className="plat"><Molettes sur={setMs} /></div>
      <div style={{ textAlign: 'center' }}>
        <span className="chiffre hud-64 miami">{formaterChrono(ms)}</span>
      </div>
      <button className="bouton" disabled={occupe} onClick={() => void valider(ms)}>
        {occupe ? 'enregistrement…' : 'Enregistrer la session'}
      </button>
      <button className="bouton secondaire" onClick={onAnnuler}>Retour</button>
    </>
  )
}

/* ─── LE RETOUR IMMÉDIAT — UJ-1 étape 3, sans réseau ───────────────────────
   Le produit ÉNONCE ce qui s'est passé. Il ne décerne jamais. */
function BilanEcran({ db, b, cout, courbe, identite, photos, chutes, tenue, visibilite, onCircuit, onAnalyse, onSession, onAccueil, onRecap }: {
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
  onSession: () => void; onAccueil: () => void; onRecap: () => void
}) {
  const record = b.ecart != null && b.ecart < 0
  return (
    <>
      <h1 className={'titre ' + (record ? 'record lueur-record' : 'neon')}>
        {b.circuit}
      </h1>
      {/* La fiche du circuit s'ouvre d'ici, et de nulle part ailleurs : on
          pense à un circuit en regardant la journée qu'on y a passée. Un lien
          discret sous le titre plutôt qu'un titre cliquable — un titre qui
          réagit au doigt sans le montrer se tape par accident, et un titre qui
          le montre cesse d'être un titre. */}
      <button className="lien" onClick={onCircuit}>Ce que tu sais de ce circuit</button>

      <div className="bloc pile">
        <div className="libelle">Meilleur tour du jour</div>
        <div style={{ textAlign: 'center' }}>
          <span className={'chiffre hud-64 ' + (record ? 'record' : 'miami')}>
            {b.meilleur != null ? formaterChrono(b.meilleur) : '—'}
          </span>
        </div>

        {/* L'écart porte TOUJOURS son signe, jamais seulement sa couleur. */}
        {b.ecart != null && (
          <div className="rang">
            <span className="libelle">À circuit constant</span>
            <span className={'chiffre hud-24 ' + (b.ecart < 0 ? 'mieux' : 'plus-lent')}>
              {formaterEcart(b.ecart)}
            </span>
          </div>
        )}
        {b.ecart == null && b.meilleur != null && (
          <div className="libelle">Premier chrono sur ce circuit</div>
        )}

        <div className="rang">
          <span className="libelle">Sessions</span>
          <span className="chiffre hud-24">{b.sessions}</span>
        </div>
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

      <button className="bouton secondaire" onClick={onRecap}>Voir le récapitulatif</button>
      <button className="bouton" onClick={onSession}>Saisir une session</button>
      <button className="bouton secondaire" onClick={onAccueil}>Accueil</button>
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
        <TeteRepli titre="Ce que la journée a coûté" etat="rien de saisi"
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
            <span className="libelle">Au tour · {c.tours} tour{c.tours > 1 ? 's' : ''}</span>
            <span className="chiffre hud-24 miami">{formaterEuros(c.auTour.centimes)}</span>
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
          <div className="pile" style={{ gap: 2 }}>
            <span className="libelle">Dépensé sur l'année {annee}</span>
            <span className="rang" style={{ flexWrap: 'wrap', gap: 8 }}>
              <span className="chiffre hud-24">{formaterEuros(c.auTour.consommeCentimes)}</span>
              <span className="libelle faible">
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
                   inputMode="decimal" placeholder={`pour toute l'année ${annee}`}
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
    <button className="lien discret"
            onClick={() => void rendreVisible(db, roulageId, !visible).then(() => setVisible(!visible))}>
      {visible
        ? 'ton chrono de ce jour est visible par ton cercle · le masquer'
        : 'ton chrono de ce jour est masqué · le montrer à ton cercle'}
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
            {piece ? 'pas encore de portrait' : 'rien de déclaré'}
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
            {p.nom.toUpperCase()}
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
      <p className="libelle">La tenue de ce jour-là</p>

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
