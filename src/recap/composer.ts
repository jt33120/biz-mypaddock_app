import { formaterChrono, formaterEcart, formaterEuros, type CoutRoulage } from '../db/depot'
import { enBlob } from '../pixel/octets'
import design from '../../design/tokens.json'

/**
 * LA COMPOSITION D'IMAGE — récit 4.1.
 *
 * La vitrine du produit, et l'un de ses deux moteurs d'acquisition.
 *
 * ⚠ ELLE TOURNE SUR LE FIL PRINCIPAL, et c'est un choix. AD-13 traite le cas du
 * Worker — « les polices sont ajoutées explicitement à `self.fonts`, rien n'est
 * hérité du document » — mais cette clause est CONDITIONNELLE : elle ne s'applique
 * que si l'on compose dans un Worker. En composant ici, le piège n'existe pas.
 * Le canevas fait 1080 × 1350, la composition prend quelques millisecondes, et
 * l'épine UX dit qu'il n'y a pas d'état de chargement au noyau.
 *
 * Mais le piège symétrique existe : sur le fil principal, `fillText` dessine
 * avec une police de repli si la fonte n'est pas encore chargée, SANS RIEN
 * DIRE. D'où l'attente explicite ci-dessous. C'est la même famille d'erreur —
 * silencieuse, invisible en développement, visible sur l'image partagée.
 */

export const LARGEUR = 1080
export const HAUTEUR = 1350   // 4:5 — le format portrait des fils

export type Gabarit = 'perf' | 'budget' | 'geste'

export type Matiere = {
  circuit: string
  date: string
  sessions: number
  meilleurMs: number | null
  ecartMs: number | null
  /** FR-34 : une PREMIÈRE est un événement en soi, et le gabarit perf le dit. */
  premiere: boolean
  cout: CoutRoulage | null
  gestes: string[]
  /** Le portrait de la machine, à défaut de photo. Ce n'est pas du décor de
   *  remplissage : c'est l'objet du produit, déjà local, déjà payé, et c'est ce
   *  qui rend l'image reconnaissable au premier coup d'œil dans un fil. */
  sprite: string | null
  /** La photo de fond vient de la COPIE LOCALE, jamais d'une URL distante :
   *  une autre origine teinte le canevas et l'export lève `SecurityError` — au
   *  moment de l'export seulement, donc loin de la cause. Et FR-36 exige que le
   *  récapitulatif se compose sans réseau, ce que la copie locale garantit. */
  fond: Blob | null
}

/** Une date se lit, elle ne se décode pas. « 2026-08-15 » est un identifiant ;
 *  « 15 août 2026 » est une date. */
const direDate = (iso: string) =>
  new Date(iso + 'T12:00:00Z').toLocaleDateString('fr-FR',
    { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/* ⚠ L'IMAGE N'A QU'UNE ALLURE, de jour comme de nuit : elle quitte le téléphone, et deux
   pilotes qui la comparent doivent reconnaître la même. Ses couleurs viennent des
   jetons ; les deux de l'écart sont celles de la nuit, parce qu'elles se lisent sur le
   noir du bas. */
const { marque: ROUGE, bande: NOIR, 'sur-bande': BLANC, 'sur-bande-2': GRIS, turquoise: TURQUOISE } = design.themes.jour
/** Le fond des portraits, le même que dans le garage : leur détourage laisse
 *  transparent ce qui était sombre, et un fond clair blanchirait les pneus. */
const SCENE = design.communs.scene
const { mieux: MIEUX, 'plus-lent': PLUS_LENT } = design.themes.nuit

const M = 72
const PENTE = 118
const TITRE = '"Barlow Condensed", sans-serif'

/** Les fontes DOIVENT être prêtes avant le premier `fillText`. Sinon le canevas
 *  dessine en repli système, silencieusement, et l'image partie est fausse. */
const attendreLesFontes = async () => {
  try {
    await Promise.all([
      document.fonts.load('italic 800 96px "Barlow Condensed"'),
      document.fonts.load('600 32px "Barlow"'),
    ])
    await document.fonts.ready
  } catch { /* repli système : l'image sort quand même, moins belle */ }
}

/** Un aplat d'un bord à l'autre, coupé en biais comme la bande de l'application : plus
 *  bas à gauche qu'à droite. `haut` et `bas` se mesurent au bord gauche. */
const aplat = (c: CanvasRenderingContext2D, haut: number, bas: number, teinte: string) => {
  c.fillStyle = teinte
  c.beginPath()
  c.moveTo(0, haut); c.lineTo(LARGEUR, haut - PENTE)
  c.lineTo(LARGEUR, bas - PENTE); c.lineTo(0, bas)
  c.fill()
}

const libelle = (c: CanvasRenderingContext2D, t: string, x: number, y: number, teinte = GRIS) => {
  c.font = '600 36px "Barlow", sans-serif'
  c.fillStyle = teinte
  c.fillText(t, x, y)
}

/** Un texte de la police des titres, aussi grand que la largeur le permet et jamais plus
 *  que `max` : « Albi » et « Circuit de la Ferté-Gaucher » remplissent la même place. */
const titre = (c: CanvasRenderingContext2D, t: string, x: number, y: number, max: number, teinte = BLANC) => {
  c.font = `italic 800 100px ${TITRE}`
  const taille = Math.min(max, 100 * (LARGEUR - M - x) / c.measureText(t).width)
  c.font = `italic 800 ${taille}px ${TITRE}`
  c.fillStyle = teinte
  c.fillText(t, x, y)
}

/**
 * FR-35 CROISÉE AVEC FR-21 — la clause que le compositeur doit tenir seul.
 *
 * Masquer le budget masque LE COÛT AU TOUR AVEC LUI. Le domaine porte déjà
 * l'invariant dans son type — `auTour` transporte son budget, on ne peut pas
 * déstructurer la moitié du couple — et ici on ajoute la seule chose que le type
 * ne peut pas porter : le choix du pilote de masquer. Masquer rend le couple
 * ENTIER indisponible, jamais sa moitié.
 */
const coutAffichable = (cout: CoutRoulage | null, masquer: boolean) =>
  masquer ? null : cout

export const composer = async (m: Matiere, gabarit: Gabarit, masquerBudget: boolean): Promise<Blob> => {
  await attendreLesFontes()

  const canevas = document.createElement('canvas')
  canevas.width = LARGEUR; canevas.height = HAUTEUR
  const c = canevas.getContext('2d')!

  /* LA BANDE NE RESTE JAMAIS VIDE, et ce n'est pas une question de décor.
     Une image partagée dont le milieu est vide se lit comme une image ratée, et
     la vitrine est l'un des deux moteurs d'acquisition du produit. Trois cas,
     par ordre de vérité : la photo du jour, puis le portrait de la machine —
     déjà local, déjà payé — puis rien, et alors le rouge descend et le nom du
     circuit prend toute la place. */
  const seul = !m.fond && !m.sprite
  const ROUGE_BAS = seul ? 800 : 392, NOIR_HAUT = 880
  c.fillStyle = SCENE
  c.fillRect(0, 0, LARGEUR, HAUTEUR)

  if (m.fond) {
    // Elle est déjà réduite sous le plafond de canevas au moment où elle a été
    // versée : on ne redécode jamais un fichier brut d'appareil photo ici.
    const bmp = await createImageBitmap(m.fond)
    const haut = ROUGE_BAS - PENTE, place = NOIR_HAUT - haut
    const ech = Math.max(LARGEUR / bmp.width, place / bmp.height)
    const w = bmp.width * ech, h = bmp.height * ech
    c.save()
    c.beginPath(); c.rect(0, haut, LARGEUR, place); c.clip()
    c.drawImage(bmp, (LARGEUR - w) / 2, haut + (place - h) / 2, w, h)
    c.restore()
    bmp.close()
  } else if (m.sprite) {
    // `enBlob` et non `fetch` : le sprite est une URI `data:`, et `connect-src`
    // ne l'autorise pas. Voir src/pixel/octets.ts — c'est ce qui cassait la
    // vitrine en ligne alors que tout passait en local.
    const bmp = await createImageBitmap(await enBlob(m.sprite))
    const haut = ROUGE_BAS - PENTE / 2, place = NOIR_HAUT - PENTE / 2 - haut
    const ech = Math.min((LARGEUR - M * 2) / bmp.width, (place - 24) / bmp.height)
    const w = bmp.width * ech, h = bmp.height * ech
    c.drawImage(bmp, (LARGEUR - w) / 2, haut + (place - h) / 2, w, h)
    bmp.close()
  }

  aplat(c, 0, ROUGE_BAS + 26, TURQUOISE)
  aplat(c, 0, ROUGE_BAS, ROUGE)
  c.fillStyle = NOIR
  c.beginPath()
  c.moveTo(0, NOIR_HAUT); c.lineTo(LARGEUR, NOIR_HAUT - PENTE)
  c.lineTo(LARGEUR, HAUTEUR); c.lineTo(0, HAUTEUR)
  c.fill()

  libelle(c, direDate(m.date), M, 104, BLANC)
  titre(c, m.circuit.toUpperCase(), M - 4, seul ? 560 : 258, seul ? 340 : 190)

  let y = NOIR_HAUT + 92

  if (gabarit === 'perf') {
    libelle(c, 'Meilleur tour du jour', M, y)
    titre(c, m.meilleurMs != null ? formaterChrono(m.meilleurMs) : '—', M - 6, y + 196, 248)
    y += 282
    // FR-34 : une première EST un événement. On l'énonce ; on ne la décerne pas.
    if (m.premiere) {
      libelle(c, `Premier roulage à ${m.circuit}`, M, y)
    } else if (m.ecartMs != null) {
      libelle(c, 'À circuit constant', M, y)
      titre(c, formaterEcart(m.ecartMs), M + 330, y + 2, 64, m.ecartMs < 0 ? MIEUX : PLUS_LENT)
    }
    y += 62
    libelle(c, `${m.sessions} session${m.sessions > 1 ? 's' : ''}`, M, y)
  }

  if (gabarit === 'budget') {
    const co = coutAffichable(m.cout, masquerBudget)
    libelle(c, 'Ce que la journée a coûté', M, y)
    titre(c, co ? formaterEuros(co.journeeCentimes) : '—', M - 6, y + 196, 248)
    y += 282
    // Le couple ENTIER, ou rien. Jamais le rapport seul.
    if (co?.auTour) {
      libelle(c, `${formaterEuros(co.auTour.centimes)} au tour, sur ${co.tours} tour${co.tours > 1 ? 's' : ''}`, M, y)
      y += 62
      libelle(c, `Saison : ${formaterEuros(co.auTour.consommeCentimes)} sur ${formaterEuros(co.auTour.budgetCentimes)}`, M, y)
    }
  }

  if (gabarit === 'geste') {
    libelle(c, 'Ce qui est arrivé', M, y)
    const l = m.gestes.length ? m.gestes : ['Roulage saisi']
    l.slice(0, 3).forEach((g, i) => titre(c, g, M - 3, y + 112 + i * 104, 100))
  }

  /* ⚠ AUCUNE SIGNATURE DE PRODUIT SUR L'IMAGE, et c'est une contrainte, pas un
     oubli. QO-1 est ouverte : le nom exact est exploité par Oracle Red Bull
     Racing et ThePaddock est déjà le même produit sur l'App Store. Une image
     postée est publique — y apposer le nom de code, ce serait exactement
     l'usage public que le dossier interdit tant que le nom n'est pas tranché.
     La marque reviendra ici le jour où elle sera à nous. */

  /**
   * AD-13 — `blob.type` SE VÉRIFIE APRÈS COUP.
   *
   * `toBlob(cb, 'image/png')` peut ignorer le format demandé sans lever
   * d'erreur. Déduire le type du format demandé, c'est construire un `File`
   * dont le nom et le type mentent — et `canShare` refuse alors l'objet, très
   * loin de la cause.
   */
  const blob = await new Promise<Blob | null>((r) => canevas.toBlob(r, 'image/png'))
  if (!blob) throw new Error("Le canevas n'a rien rendu.")
  return blob
}

/** Le nom du fichier se dérive du TYPE RÉEL, jamais du format demandé. */
export const enFichier = (blob: Blob, circuit: string, date: string): File => {
  const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg'
  const nom = `${circuit.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${date}.${ext}`
  return new File([blob], nom, { type: blob.type })
}
