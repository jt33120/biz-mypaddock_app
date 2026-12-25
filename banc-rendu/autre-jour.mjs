// JOUER LE BANC UN AUTRE JOUR — épique 28, NFR-23.
//
//   JOUR=2027-03-20 npm run essais
//
// Deux essais ont rougi le 20 septembre sans qu'une ligne du produit ait bougé :
// leur « prochain roulage » était passé. Et un défaut de changement d'année ne se
// voit, par construction, qu'un jour par an. Ce module décale donc l'horloge de
// l'essai ET celle de la page, du même nombre de jours. Il se charge avant chaque
// essai (`--import`) et ne touche à rien quand `JOUR` est absent.
//
// ⚠ L'HORLOGE AVANCE. Une date figée bloquerait les animations et les attentes :
// on décale, on n'arrête pas.
import { chromium } from 'playwright-core'

const jour = process.env.JOUR
if (jour) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(jour)) throw new Error(`JOUR=${jour} : attendu AAAA-MM-JJ`)
  const reel = new Date()
  const midi = new Date(reel); midi.setHours(12, 0, 0, 0)
  const cible = new Date(`${jour}T12:00:00`)
  const decalage = Math.round((cible - midi) / 86_400_000) * 86_400_000

  // ⚠ UNE SEULE FOIS PAR PAGE. `browser.newPage()` passe par `newContext()` selon la
  // version de Playwright : le décalage s'y posait deux fois, et un banc lancé pour
  // juillet 2027 jouait février 2028 dans la page.
  const decaler = (ms) => {
    if (globalThis.__jourDecale) return
    globalThis.__jourDecale = true
    const Vraie = Date
    class Decalee extends Vraie {
      constructor(...a) { if (a.length) super(...a); else super(Vraie.now() + ms) }
      static now() { return Vraie.now() + ms }
    }
    globalThis.Date = Decalee
  }
  decaler(decalage)

  const lancer = chromium.launch.bind(chromium)
  chromium.launch = async (...a) => {
    const nav = await lancer(...a)
    const contexte = nav.newContext.bind(nav), page = nav.newPage.bind(nav)
    nav.newContext = async (...b) => {
      const c = await contexte(...b)
      await c.addInitScript(decaler, decalage)
      return c
    }
    // Et pour les versions où `browser.newPage()` crée son contexte sans passer par
    // la méthode ci-dessus : sans cette ligne, la moitié du banc jouerait
    // aujourd'hui en croyant jouer un autre jour.
    nav.newPage = async (...b) => {
      const p = await page(...b)
      await p.addInitScript(decaler, decalage)
      return p
    }
    return nav
  }
}
