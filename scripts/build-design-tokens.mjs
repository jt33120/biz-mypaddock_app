/**
 * UNE SEULE SOURCE POUR L'ALLURE — `design/tokens.json`, deux thèmes.
 *
 * Ce script en tire deux copies, et elles ne s'écrivent jamais à la main :
 *   · `src/styles/jetons.css`, que l'application et la page `/saison` importent ;
 *   · le bloc `--ch-*` et la couleur de barre d'`index.html`, parce que le décor
 *     de démarrage se peint avant que la moindre feuille de style soit là.
 *
 * ⚠ TROIS BLOCS ET PAS DEUX. `/theme.js` pose `data-theme` sur l'application, qui
 * a un réglage Auto / Jour / Nuit. La page publique n'a ni réglage ni script : elle
 * suit le téléphone, et c'est la requête `prefers-color-scheme` qui l'habille. Elle
 * sert aussi de filet à l'application si le script ne se charge pas.
 */
import { readFileSync, writeFileSync } from 'node:fs'

const { themes, communs } = JSON.parse(readFileSync(new URL('../design/tokens.json', import.meta.url), 'utf8'))
const lignes = (jetons, marge) => Object.entries(jetons).map(([cle, valeur]) => `${marge}--${cle}: ${valeur};`).join('\n')

writeFileSync(new URL('../src/styles/jetons.css', import.meta.url), `/* Tiré de design/tokens.json par scripts/build-design-tokens.mjs. Ne pas corriger ici. */
:root {
  color-scheme: light;
${lignes(communs, '  ')}
${lignes(themes.jour, '  ')}
}

:root[data-theme="nuit"] {
  color-scheme: dark;
${lignes(themes.nuit, '  ')}
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) {
    color-scheme: dark;
${lignes(themes.nuit, '    ')}
  }
}
`)

/* Le décor de démarrage a la même livrée de jour et de nuit : un haut rouge, une
   photo, un pied noir. Il n'a donc besoin d'aucun des deux thèmes. */
const decor = {
  'ch-rouge': themes.jour.marque, 'ch-noir': themes.jour.bande, 'ch-blanc': themes.jour['sur-bande'],
  'ch-gris': themes.jour['sur-bande-2'], 'ch-turquoise': themes.jour.turquoise,
  'ch-display': communs['font-display'], 'ch-face': communs.face,
  'ch-marque': communs['splash-brand'], 'ch-sortie': communs['splash-exit'],
}
const entree = new URL('../index.html', import.meta.url)
writeFileSync(entree, readFileSync(entree, 'utf8')
  .replace(/:root \{[^}]*\}/, `:root {\n${lignes(decor, '        ')}\n      }`)
  .replace(/(<meta name="theme-color" content=")[^"]+/, `$1${themes.jour.marque}`))
