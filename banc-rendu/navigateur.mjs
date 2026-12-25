// QUEL NAVIGATEUR FAIT TOURNER LE BANC.
//
// Le chemin de Chrome sur Mac était écrit en dur dans quarante fichiers, et
// `CHROME` devait être posé à la main partout ailleurs. Résultat constaté : sur
// une machine d'intégration, trente-quatre échecs d'un coup, aucun ne parlant du
// produit. Un banc qui rougit pour une raison qui n'est pas le sujet finit par
// ne plus être cru.
//
// Les deux lanceurs posent donc `CHROME` une fois, pour eux et pour tous les
// essais qu'ils démarrent. Un essai lancé seul garde son ancien comportement.
import { existsSync } from 'node:fs'
import { chromium } from 'playwright-core'

const CANDIDATS = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/opt/pw-browsers/chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
]

/** Le premier navigateur présent, ou `null`. `CHROME` prime toujours. */
export const trouverLeNavigateur = () => {
  if (process.env.CHROME) return process.env.CHROME
  const sien = (() => { try { return chromium.executablePath() } catch { return '' } })()
  return [...CANDIDATS, sien].find((c) => c && existsSync(c)) ?? null
}

/** Pose `CHROME` pour ce processus et ses enfants, ou arrête tout en le disant. */
export const poserLeNavigateur = () => {
  const chemin = trouverLeNavigateur()
  if (!chemin) {
    console.error('✗ aucun navigateur trouvé. Le banc a besoin de Chrome ou de Chromium :\n'
      + '  pose son chemin, par exemple  CHROME=/usr/bin/chromium npm run essais')
    process.exit(1)
  }
  process.env.CHROME = chemin
  return chemin
}
