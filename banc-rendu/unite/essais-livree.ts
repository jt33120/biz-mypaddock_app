/**
 * L'ALLURE « LIVRÉE », DE JOUR ET DE NUIT.
 *
 * Une couleur illisible ne fait rougir aucun écran, et personne n'ouvre l'application
 * dans les deux thèmes à chaque retouche. Les contrastes se calculent donc ici, sur les
 * jetons mêmes, et le réglage s'éprouve avec le vrai `/theme.js`.
 */
import design from '../../design/tokens.json'
import { lireTheme, poserTheme, suivreLaBande } from '../../src/theme'
import { lettres } from '../../src/ecrans/lettres'
import JETONS from '../../src/styles/jetons.css?raw'
import INDEX from '../../index.html?raw'
import { doit, egal, vrai } from './outils'

type Jeton = keyof typeof design.themes.jour
const CLE = 'mypaddock.theme'

/** Le contraste WCAG entre deux couleurs pleines. */
const contraste = (a: string, b: string): number => {
  const lum = (hexa: string) => {
    const [r, v, bl] = [1, 3, 5].map((i) => parseInt(hexa.slice(i, i + 2), 16) / 255)
      .map((c) => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)
    return .2126 * r + .7152 * v + .0722 * bl
  }
  const [clair, sombre] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (clair + .05) / (sombre + .05)
}

/** Le vrai script de l'en-tête, chargé une fois : c'est lui qui applique, pas `theme.ts`. */
let charge: Promise<void> | null = null
const leVraiScript = () => charge ??= new Promise((ok, ko) => {
  const s = document.createElement('script')
  s.src = '/theme.js'; s.onload = () => ok(); s.onerror = () => ko(new Error('/theme.js ne se charge pas'))
  document.head.append(s)
})
/** Le banc repart dans l'état où il était. */
const sansTrace = async (essai: () => void | Promise<void>) => {
  const avant = localStorage.getItem(CLE)
  try { await essai() } finally {
    if (avant === null) localStorage.removeItem(CLE)
    else localStorage.setItem(CLE, avant)
  }
}

export const essaisLivree = [
  doit('Livrée — tout ce qui se lit passe 4,5 pour 1, de jour comme de nuit', () => {
    const fonds: Jeton[] = ['fond', 'surface', 'surface-2']
    const textes: Jeton[] = ['encre', 'encre-2', 'encre-3', 'marque-texte', 'turquoise-texte', 'mieux', 'plus-lent', 'alerte']
    for (const [nom, theme] of Object.entries(design.themes)) {
      const trop: string[] = []
      const mesurer = (encre: Jeton, fond: Jeton, seuil: number) => {
        const c = contraste(theme[encre], theme[fond])
        if (c < seuil) trop.push(`${encre} sur ${fond} ${c.toFixed(2)}`)
      }
      for (const fond of fonds) for (const texte of textes) mesurer(texte, fond, 4.5)
      // Les aplats portent leur propre encre, et la puce choisie s'inverse.
      mesurer('sur-marque', 'marque', 4.5)
      mesurer('sur-encre', 'encre', 4.5)
      mesurer('sur-bande', 'bande', 4.5)
      mesurer('sur-bande-2', 'bande', 4.5)
      mesurer('sur-bande', 'marque', 4.5)
      mesurer('fond', 'turquoise-texte', 4.5)
      // Le bord d'un champ se voit sans se lire : 3 pour 1 suffit (WCAG 1.4.11).
      for (const fond of fonds.slice(0, 2)) mesurer('filet-vif', fond, 3)
      egal(trop, [], `contrastes trop faibles, thème ${nom}`)
    }
    vrai(Math.abs(contraste('#000000', '#ffffff') - 21) < .01, 'la mesure du contraste est fausse')
  }),

  doit('Livrée — les deux thèmes ont les mêmes jetons, et la feuille les porte tous', () => {
    const { jour, nuit } = design.themes
    egal(Object.keys(nuit), Object.keys(jour), 'jetons de nuit')
    // La feuille est ÉCRITE par `npm run design:tokens` : corrigée à la main, ou pas
    // régénérée, elle et les jetons se contredisent en silence.
    const bloc = (selecteur: string) => {
      const i = JETONS.indexOf(selecteur)
      vrai(i >= 0, `${selecteur} a disparu de jetons.css`)
      return JETONS.slice(i, JETONS.indexOf('}', i))
    }
    for (const [selecteur, theme] of [
      [':root {', jour], [':root[data-theme="nuit"] {', nuit], [':root:not([data-theme]) {', nuit],
    ] as const) {
      const b = bloc(selecteur)
      egal(Object.entries(theme).filter(([k, v]) => !b.includes(`--${k}: ${v};`)).map(([k]) => k), [],
        `jetons absents de « ${selecteur} »`)
    }
    vrai(INDEX.includes(`<meta name="theme-color" content="${jour.marque}"`),
      'la barre du navigateur ne démarre plus dans le rouge de l\'accueil')
  }),

  doit('Livrée — Auto suit le téléphone, Jour et Nuit s\'imposent, et le choix se garde', () => sansTrace(async () => {
    localStorage.removeItem(CLE)
    await leVraiScript()
    const pose = () => document.documentElement.dataset.theme
    const telephone = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'nuit' : 'jour'
    egal(lireTheme(), 'auto', 'sans choix')
    for (const choix of ['nuit', 'jour'] as const) {
      poserTheme(choix)
      egal([pose(), lireTheme(), localStorage.getItem(CLE)], [choix, choix, choix])
    }
    poserTheme('auto')
    egal([pose(), lireTheme(), localStorage.getItem(CLE)], [telephone, 'auto', null],
      'Auto ne laisse rien derrière lui')
    // Une valeur qu'on ne connaît pas ne fige pas l'application dans un thème.
    localStorage.setItem(CLE, 'crépuscule')
    egal(lireTheme(), 'auto', 'valeur inconnue')
    // Un second onglet de la même application change avec le premier.
    localStorage.setItem(CLE, 'nuit')
    window.dispatchEvent(new StorageEvent('storage', { key: CLE }))
    egal(pose(), 'nuit', 'le second onglet')
    localStorage.clear()
    window.dispatchEvent(new StorageEvent('storage', { key: null }))
    egal(pose(), telephone, 'tout effacé')
  })),

  doit('Livrée — la barre du navigateur prolonge la bande : rouge à l\'accueil, noire ailleurs', () => {
    const racine = document.documentElement
    const balise = document.head.appendChild(document.createElement('meta'))
    balise.name = 'theme-color'
    try {
      racine.style.setProperty('--marque', '#c8101c'); racine.style.setProperty('--bande', '#101216')
      const lacher = suivreLaBande(true)
      egal(balise.content, '#c8101c', 'à l\'accueil')
      racine.style.setProperty('--marque', '#d61521')
      window.dispatchEvent(new CustomEvent('mypaddock:theme', { detail: 'nuit' }))
      egal(balise.content, '#d61521', 'à l\'accueil, passé en nuit')
      lacher()
      suivreLaBande(false)()
      egal(balise.content, '#101216', 'sur un autre écran')
      window.dispatchEvent(new CustomEvent('mypaddock:theme', { detail: 'jour' }))
      egal(balise.content, '#101216', 'un écran quitté ne teint plus rien')
    } finally {
      balise.remove(); racine.style.removeProperty('--marque'); racine.style.removeProperty('--bande')
    }
  }),

  doit('Livrée — le nom du circuit se coupe en deux avant de rapetisser', () => {
    egal(['Nogaro', 'Pau-Arnos', 'Croix-en-Ternois', 'Magny-Cours Club', 'Ricard'].map(lettres), [6, 9, 9, 10, 6])
    egal(lettres('Nürburgringring'), 15, 'un nom sans coupure garde sa longueur')
  }),
]
