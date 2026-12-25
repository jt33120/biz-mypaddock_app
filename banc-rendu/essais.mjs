// Tous les essais, d'un seul geste. L'ordre n'est pas anodin : les unitaires
// d'abord, parce qu'ils tournent en quelques secondes et qu'un invariant cassé
// rend inutile de dérouler dix parcours complets pour le découvrir.
import { spawn } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { poserLeNavigateur } from './navigateur.mjs'

console.log(`  navigateur : ${poserLeNavigateur()}`)

const lancer = (cmd, args, env = process.env) => new Promise((res) => {
  const p = spawn(cmd, args, { stdio: 'inherit', env })
  p.on('exit', (code) => res(code ?? 1))
})

/**
 * ⚠ LE BANC CONSTRUIT SON PROPRE PAQUET, AVEC SES PROPRES RÉGLAGES.
 *
 * Il éprouvait `dist/`, c'est-à-dire ce que la dernière construction avait
 * laissé là. Sans adresse Supabase au moment de construire, l'écran du compte
 * dit honnêtement « Sauvegarde non configurée » — et deux essais échouaient en
 * réclamant un formulaire qui n'avait aucune raison d'être affiché.
 *
 * L'adresse porte un tiret, et aucun projet Supabase n'en porte : elle ne mène
 * nulle part, donc aucun essai ne peut toucher la vraie base. Elle reste sous
 * `supabase.co` parce que la politique de sécurité n'autorise que ce domaine —
 * un `.invalid` était refusé par le navigateur avant même d'être intercepté.
 */
const PAQUET = 'dist-banc'
const REGLAGES = {
  ...process.env,
  VITE_SUPABASE_URL: 'https://banc-sans-projet.supabase.co',
  VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_banc',
  VITE_POWERSYNC_URL: 'https://banc-sans-projet.powersync.journeyapps.com',
  // La reprise de la moto et de la saison de l'essai sert de semence à treize
  // scénarios. Elle n'existe dans aucun autre paquet (FR-79).
  VITE_REPRISE_PERSO: 'oui',
}

/**
 * ⚠ LE BANC MONTE SON PROPRE SERVEUR.
 *
 * Sans ça, une session où `vite preview` n'a pas été lancé à la main rend
 * VINGT-DEUX ÉCHECS d'un coup — tous avec `ERR_CONNECTION_REFUSED`, aucun avec
 * un défaut du produit. C'est arrivé, et le premier réflexe devant vingt-deux
 * lignes rouges est de douter du code plutôt que du harnais.
 *
 * Un banc qui échoue pour une raison qui n'est pas le sujet est un banc qu'on
 * finit par ne plus croire, et un banc qu'on ne croit plus ne protège rien.
 */
const attendreLeServeur = async (url, essais = 60) => {
  for (let i = 0; i < essais; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(1000) })
      if (r.ok) return true
    } catch { /* pas encore debout */ }
    await new Promise((r) => setTimeout(r, 500))
  }
  return false
}

let serveur = null
const monterLeServeur = async () => {
  if (await attendreLeServeur('http://localhost:4173/', 1)) {
    console.log('  (un serveur écoute déjà sur 4173 — on l\'utilise)')
    return true
  }
  console.log('  démarrage de vite preview sur 4173…')
  // Sans `npx` : il recevait l'arrêt à la place de Vite, qui restait sur le port et
  // servait l'ancien paquet au passage suivant.
  serveur = spawn(process.execPath,
    ['node_modules/vite/bin/vite.js', 'preview', '--outDir', PAQUET, '--port', '4173', '--strictPort'],
    { stdio: 'ignore' })
  const debout = await attendreLeServeur('http://localhost:4173/')
  if (!debout) console.error('  ✗ le serveur n\'est pas monté — les essais vont tous échouer')
  return debout
}
const descendreLeServeur = () => { if (serveur) serveur.kill() }
process.on('exit', descendreLeServeur)
process.on('SIGINT', () => { descendreLeServeur(); process.exit(130) })

/* Un ou plusieurs noms en argument, et le banc ne joue que ceux-là :
   `npm run essais -- fumee-plan fumee-saison-publique`.
   `JOUR=2027-03-20 npm run essais` joue tout le banc ce jour-là. */
const DEMANDES = process.argv.slice(2)

const BOUT_EN_BOUT = [
  'fumee', 'fumee-hors-ligne', 'fumee-chargement', 'fumee-accueil', 'fumee-conseil', 'fumee-cout', 'fumee-instruments',
  'fumee-confirmation', 'fumee-journee', 'fumee-plan', 'fumee-saison-publique', 'fumee-chute', 'fumee-video', 'fumee-tenue', 'fumee-preparation', 'fumee-a-venir', 'fumee-photo', 'fumee-coffre', 'fumee-recap', 'fumee-circuit', 'fumee-circuit-fiche', 'fumee-emport', 'fumee-portrait', 'fumee-atelier', 'fumee-budget', 'fumee-machine', 'fumee-legal', 'fumee-vide-saisonnier', 'fumee-courbe', 'fumee-usure', 'fumee-chantier', 'fumee-checklist', 'fumee-saison', 'fumee-analyse', 'fumee-cercle', 'fumee-destructif',
].filter((t) => !DEMANDES.length || DEMANDES.includes(t))

console.log('\n═══ essais unitaires ═══')
// Deux fois : la porte du plan fermée (production d'aujourd'hui), puis ouverte
// (AD-22). La table synchronisée doit tenir AVANT qu'on ouvre, pas après.
const rates = []
for (const [nom, porte] of [['porte fermée', ''], ['porte ouverte', 'oui']]) {
  console.log(`\n  — ${nom}`)
  if (await lancer('node', ['banc-rendu/unite.mjs'], { ...process.env, VITE_PLAN_SYNCHRONISE: porte }))
    rates.push(`unitaires, ${nom}`)
}

console.log('\n═══ paquet du banc ═══')
if (await lancer('npx', ['vite', 'build', '--outDir', PAQUET, '--logLevel', 'warn'], REGLAGES)) {
  console.error('\n✗ le paquet du banc ne se construit pas')
  process.exit(1)
}
if (await lancer('node', ['banc-rendu/paquet.mjs', PAQUET])) rates.push('paquet')

console.log('\n═══ prospection ═══')
if (await lancer('node', ['--no-warnings', 'banc-rendu/prospection.mjs'])) rates.push('prospection')

// Les essais de bout en bout attaquent le PAQUET CONSTRUIT, servi par `vite
// preview` — pas les sources. C'est le seul moyen de voir un défaut que le
// bundler introduit, et c'est déjà arrivé.
// La photo de 48,8 Mpx que quatre essais versent se fabrique ICI, une fois. Si
// elle échouait à l'intérieur d'un essai, on lirait quatre échecs là où il n'y a
// qu'un problème de harnais — c'est exactement ce qui est arrivé.
console.log('\n═══ essais de bout en bout ═══')
const { photoDEssai } = await import('./photo-essai.mjs')
const photo = await photoDEssai()
console.log(`  photo d'essai : ${photo}`)
if (!await monterLeServeur()) {
  console.error('\n✗ aucun serveur sur 4173 : les essais de bout en bout n\'ont pas tourné.')
  process.exit(1)
}
/**
 * ⚠ LES ESSAIS TOURNENT À PLUSIEURS, ET C'EST SANS DANGER : chacun ouvre son
 * navigateur, donc sa base. Rien n'est partagé que le serveur, qui ne retient
 * rien. Un par un, le banc prenait un quart d'heure ; un banc qu'on n'attend pas
 * est un banc qu'on lance.
 *
 * La sortie de chacun se garde et s'imprime D'UN BLOC à la fin : quatre essais
 * qui parlent en même temps sont quatre essais qu'on ne lit pas.
 * `ESSAIS_EN_PARALLELE=1` revient à l'ancien rythme.
 */
const ENSEMBLE = Math.max(1, Number(process.env.ESSAIS_EN_PARALLELE)
  || Math.min(4, availableParallelism()))
const jouer = (t) => new Promise((res) => {
  const args = t === 'fumee'
    ? [`banc-rendu/${t}.mjs`, 'http://localhost:4173', `/tmp/${t}.png`]
    : [`banc-rendu/${t}.mjs`, `/tmp/${t}.png`]
  // `autre-jour.mjs` ne fait rien sans `JOUR=AAAA-MM-JJ`.
  const p = spawn('node', ['--import', './banc-rendu/autre-jour.mjs', ...args],
    { stdio: ['ignore', 'pipe', 'pipe'] })
  let dit = ''
  p.stdout.on('data', (d) => { dit += d }); p.stderr.on('data', (d) => { dit += d })
  p.on('exit', (code) => {
    console.log(`\n─── ${t}\n${dit.trimEnd()}`)
    if (code) rates.push(t)
    res()
  })
})
const file = [...BOUT_EN_BOUT]
await Promise.all(Array.from({ length: ENSEMBLE }, async () => {
  while (file.length) await jouer(file.shift())
}))

descendreLeServeur()
console.log(rates.length
  ? `\n✗ ${rates.length} en échec : ${rates.join(', ')}`
  : `\n✓ ${BOUT_EN_BOUT.length + 4} essais verts`)
process.exit(rates.length ? 1 : 0)
