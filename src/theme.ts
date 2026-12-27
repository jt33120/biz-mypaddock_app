/**
 * AUTO, JOUR, NUIT — le réglage, et rien d'autre.
 *
 * Ce module écrit le choix et le dit ; c'est `public/theme.js` qui l'applique, parce
 * qu'il est le seul à tourner avant le premier dessin. Deux endroits qui posent la
 * même couleur finiraient par se contredire au démarrage.
 *
 * ⚠ IL RESTE SUR CE TÉLÉPHONE et ne part pas avec la sauvegarde : on lit sa saison
 * de nuit sur l'un et de jour sur l'autre, ce n'est pas un fait de la saison.
 */
export type Theme = 'auto' | 'jour' | 'nuit'

const CLE = 'mypaddock.theme'

export const lireTheme = (): Theme => {
  try {
    const v = localStorage.getItem(CLE)
    return v === 'jour' || v === 'nuit' ? v : 'auto'
  } catch { return 'auto' }
}

export const poserTheme = (theme: Theme): void => {
  try {
    if (theme === 'auto') localStorage.removeItem(CLE)
    else localStorage.setItem(CLE, theme)
  } catch { /* stockage refusé : le choix tient jusqu'à la fermeture */ }
  window.dispatchEvent(new CustomEvent('mypaddock:theme', { detail: theme }))
}

/**
 * LA BARRE DU NAVIGATEUR PROLONGE LA BANDE DU HAUT : rouge à l'accueil, noire ailleurs.
 * Sa couleur se lit dans la feuille, au moment où elle change : l'écrire ici ferait un
 * second endroit à corriger, et celui-là ne suivrait ni la nuit ni les jetons.
 */
export const suivreLaBande = (accueil: boolean): (() => void) => {
  const balise = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  const sombre = window.matchMedia('(prefers-color-scheme: dark)')
  const teindre = () => {
    const c = getComputedStyle(document.documentElement).getPropertyValue(accueil ? '--marque' : '--bande').trim()
    if (balise && c) balise.content = c
  }
  teindre()
  window.addEventListener('mypaddock:theme', teindre)
  sombre.addEventListener('change', teindre)
  return () => {
    window.removeEventListener('mypaddock:theme', teindre)
    sombre.removeEventListener('change', teindre)
  }
}
