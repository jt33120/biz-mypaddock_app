/**
 * LE CONTRÔLE AVANT RELECTURE — FR-85, récit 27.2.
 *
 *   npm run prospection:verifier -- ~/prospection
 *
 * Le dossier est PRIVÉ et vit hors du dépôt :
 *
 *   reglages.json     qui écrit, le domaine, les plafonds, la règle d'arrêt
 *   journal.csv       date;organisation;adresse;cle;genre;reponse;diffuse
 *   opposition.txt    une adresse ou un @domaine par ligne : on ne leur écrit plus
 *   brouillons/*.md   un message par fichier, l'en-tête entre deux ---
 *
 * ⚠ IL N'ENVOIE RIEN ET NE CORRIGE RIEN. Il refuse, il dit pourquoi, et il rend
 * une erreur : un brouillon refusé ne se présente pas à la relecture.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { lireFragment } from '../../src/plan/lien.ts'
import { ajouterJours, estUnJour } from '../../src/plan/ecrit.ts'
import { CLE } from './lien.mjs'

/* ─── CE QU'ON LIT ─────────────────────────────────────────────────────────── */

export const lireBrouillon = (contenu) => {
  const m = contenu.replace(/^\uFEFF/, '').match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/)
  if (!m) return null
  const champs = {}
  for (const l of m[1].split(/\r?\n/)) {
    const c = l.match(/^([a-z_]+)\s*:\s*(.*)$/)
    if (c) champs[c[1]] = c[2].trim()
  }
  return { ...champs, corps: m[2].trim() }
}

const TITRES = 'date;organisation;adresse;cle;genre;reponse;diffuse'

/** ⚠ UN JOURNAL MAL LU EST PIRE QU'UN JOURNAL ABSENT : il dit « personne n'a encore
 *  été contacté ». Tout ce qu'on ne sait pas lire s'arrête ici, avec sa ligne. */
export const lireJournal = (contenu) => {
  const lignes = contenu.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim())
  if (lignes[0]?.replace(/\s/g, '').toLowerCase() !== TITRES)
    throw new Error(`journal.csv commence par la ligne ${TITRES}`)
  return lignes.slice(1).map((l, i) => {
    const [date, organisation, adresse, cle, genre, reponse, diffuse] = l.split(';').map((c) => c.trim())
    if (!estUnJour(date)) throw new Error(`journal.csv, ligne ${i + 2} : « ${date} », la date s'écrit AAAA-MM-JJ`)
    return {
      date, organisation, adresse: (adresse ?? '').toLowerCase(), cle, genre,
      reponse: (reponse ?? '').toLowerCase(), diffuse: /^oui$/i.test(diffuse ?? ''),
    }
  })
}

/** Une adresse, ou un domaine : `@club.fr` et `club.fr` disent la même chose. */
export const lireOpposition = (contenu) => contenu.replace(/^\uFEFF/, '').split(/\r?\n/)
  .map((l) => l.replace(/#.*$/, '').trim().toLowerCase()).filter(Boolean)
  .map((l) => {
    if (!/^(\S+@)?@?[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(l)) throw new Error(`opposition.txt : « ${l} » n'est ni une adresse ni un domaine`)
    return l.includes('@') ? l : `@${l}`
  })

/* ─── LES RÈGLES ───────────────────────────────────────────────────────────── */

const simple = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const hote = (u) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return null } }

/** Des boîtes de particulier. Bien des petites associations n'ont que ça : c'est
 *  permis si elles publient l'adresse, et c'est à relire. */
const BOITES = /@(gmail|googlemail|outlook|hotmail|live|yahoo|orange|wanadoo|free|sfr|laposte|icloud|me|proton|protonmail|gmx)\./
const GENERIQUE = /^(contact|info|infos|hello|bonjour|accueil|roulages?|pistes?|circuits?|inscriptions?|reservations?|secretariat|club|asso|association|admin|commercial|organisation|team|bureau)[0-9._-]*@/

const INTERDITS = [
  [/garanti|a coup sur|sans risque/, 'une promesse de résultat'],
  [/\bn ?1\b|numero (un|1)\b|\bleaders?\b|revolutionn|\bmeilleure?s? (app|appli|application|outil|carnet|site)/, 'un superlatif'],
  [/trackday|track day/, 'le mot « trackday » : on dit roulage ou journée'],
  [/certifi|homologu|securis/, 'une promesse de sécurité ou de certification'],
  [/partenaire officiel|en partenariat avec/, 'un partenariat qui n\'existe pas'],
  [/\b\d[\d ]*(pilotes|utilisateurs|membres|inscrits|abonnes|telechargements)\b/, 'un chiffre d\'audience'],
  [/urgent|derniere chance|plus que \d|offre limitee/, 'une urgence fabriquée'],
  [/gratuite?s? (a vie|pour toujours)|toujours gratuite?s?/, 'une promesse sur le prix de demain'],
]

export const MOTS_MAX = 170

/** Le domaine d'un club, hors boîtes de particulier : deux adresses du même club
 *  sont le même destinataire. */
const maison = (adresse) => BOITES.test(adresse) ? null : (adresse.split('@')[1] ?? null)

/** Tout ce qu'une messagerie rendrait cliquable, écrit avec ou sans `https`. */
const liensDe = (corps) => [...corps.replace(/[^\s@<>]+@[^\s@<>]+/g, ' ')
  .matchAll(/(?:https?:\/\/|www\.)[^\s<>"»)]+|\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s<>"»)]*)?/gi)]
  .map((m) => m[0].replace(/[.,;:!?]+$/, ''))
  .map((u) => /^https?:/i.test(u) ? u : `https://${u}`)

/** Ce qui arrête tout, avant même de lire un message. */
export const controlerLeLot = ({ reglages: r, journal }) => {
  const non = []
  if (!r?.nom_public) non.push('le nom public n\'est pas tranché')
  if (!r?.domaine || /vercel\.app$/.test(r.domaine)) non.push('le domaine n\'est pas choisi')
  if (!r?.expediteur?.nom || !r?.expediteur?.adresse) non.push('l\'expéditeur n\'est pas nommé')
  if (!(r?.plafond_du_jour > 0)) non.push('le plafond du jour n\'est pas écrit')
  if (!(r?.arret?.messages > 0) || !(r?.arret?.diffusions > 0)) non.push('la règle d\'arrêt n\'est pas écrite')
  else {
    const envoyes = journal.length, diffusent = new Set(journal.filter((l) => l.diffuse).map((l) => l.cle)).size
    if (envoyes >= r.arret.messages && diffusent < r.arret.diffusions)
      non.push(`règle d'arrêt atteinte : ${envoyes} messages, ${diffusent} organisateur(s) qui diffusent, il en fallait ${r.arret.diffusions}`)
  }
  return non
}

/** Un brouillon devant les règles. `refus` l'arrête ; `aRelire` attire l'œil. */
export const controler = (b, { reglages: r, journal, opposition, jour }) => {
  const refus = [], aRelire = []
  if (!b) return { refus: ['l\'en-tête est illisible'], aRelire }
  const adresse = (b.a ?? '').toLowerCase()
  const domaineAdresse = adresse.split('@')[1] ?? ''
  const corps = b.corps ?? '', dit = simple(corps)
  const relance = b.relance === 'oui'

  // ─── À qui
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(adresse)) refus.push('l\'adresse est illisible')
  if (opposition.some((o) => o === adresse
    || (o.startsWith('@') && (`@${domaineAdresse}` === o || domaineAdresse.endsWith(`.${o.slice(1)}`)))))
    refus.push('cette adresse a demandé qu\'on ne lui écrive plus')
  // Le même club par une autre porte : sa clé, son nom ou son domaine suffisent.
  const passe = journal.filter((l) => l.adresse === adresse || (l.cle && l.cle === b.cle)
    || (simple(l.organisation ?? '') && simple(l.organisation) === simple(b.organisation ?? ''))
    || (maison(l.adresse) && maison(l.adresse) === maison(adresse)))
  if (passe.some((l) => l.reponse === 'refus')) refus.push('cet organisateur a déjà dit non')
  if (!relance && passe.length) refus.push(`déjà écrit le ${passe[0].date}`)
  if (relance) {
    const delai = r?.delai_de_relance_jours ?? 10
    if (!passe.length) refus.push('une relance sans premier message')
    else if (passe.length > 1) refus.push('déjà relancé une fois')
    else if (passe[0].reponse) refus.push('il a répondu : on lui répond, on ne le relance pas')
    else if (ajouterJours(passe[0].date, delai) > jour) refus.push(`premier message il y a moins de ${delai} jours`)
  }
  const siteHote = hote(b.site), sourceHote = hote(b.source)
  if (!siteHote) refus.push('il manque le site de l\'organisateur')
  if (!sourceHote) refus.push('il manque la page où l\'adresse est publiée')
  else if (siteHote && sourceHote !== siteHote) refus.push('l\'adresse ne vient pas du site de l\'organisateur')
  if (BOITES.test(adresse)) aRelire.push('une boîte de particulier : vérifie que le club la publie comme contact')
  else if (siteHote && domaineAdresse && !siteHote.endsWith(domaineAdresse) && !domaineAdresse.endsWith(siteHote))
    aRelire.push(`l'adresse n'est pas au nom du site (${siteHote})`)
  if (!GENERIQUE.test(adresse)) aRelire.push('une adresse nominative : préfère l\'adresse de contact si elle existe')

  // ─── Qui écrit, et comment refuser
  const nomme = (x) => ` ${dit} `.includes(` ${simple(x)} `)
  if (r?.expediteur?.nom && !nomme(r.expediteur.nom)) refus.push('il ne dit pas qui écrit')
  if (r?.nom_public && !nomme(r.nom_public)) refus.push('il ne nomme pas le produit')
  if (!/repondez (simplement )?non/.test(dit) || !/ne vous (re)?ecrirai (pas|plus)/.test(dit))
    refus.push('il ne dit pas comment refuser')
  if (!relance && !/votre site/.test(dit)) refus.push('il ne dit pas d\'où viennent l\'adresse et les dates')

  // ─── Ce qu'il dit
  const objet = b.objet ?? ''
  if (!objet || objet.length > 70) refus.push('l\'objet est vide ou trop long')
  if (/^\s*(re|tr|fwd?)\s*:/i.test(objet)) refus.push('l\'objet imite une réponse')
  if (objet.length > 8 && objet === objet.toUpperCase()) refus.push('l\'objet crie')
  // Une lettre d'un autre alphabet passe sous tous les motifs qui suivent.
  if (/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(objet + corps))
    refus.push('il contient une lettre d\'un autre alphabet')
  for (const [motif, quoi] of INTERDITS) if (motif.test(`${simple(objet)} ${dit}`)) refus.push(`il contient ${quoi}`)
  const mots = corps.replace(/https?:\S+/g, '').split(/\s+/).filter(Boolean).length
  if (mots > MOTS_MAX) refus.push(`${mots} mots : ${MOTS_MAX} au plus`)
  if (/\{\{|\}\}|\[[^\]]*\]|XXX/.test(objet + corps)) refus.push('il reste un blanc à remplir')

  // ─── Ses liens
  const adresses = liensDe(corps)
  const lesNotres = adresses.filter((u) => r?.domaine && hote(u) === r.domaine.replace(/^www\./, ''))
  for (const u of adresses)
    if (!lesNotres.includes(u) && hote(u) !== siteHote) refus.push(`un lien vers ailleurs : ${hote(u) ?? u}`)
  if (!lesNotres.length && !relance) refus.push('il ne porte pas la page de ses dates')
  if (lesNotres.length > 1) refus.push('plusieurs liens vers nous : un seul suffit')
  for (const u of lesNotres.slice(0, 1)) {
    const url = new URL(u), l = lireFragment(url.hash)
    if (url.protocol !== 'https:' || url.pathname !== '/saison') refus.push('le lien ne mène pas à la page /saison')
    if (!CLE.test(b.cle ?? '') || url.searchParams.get('de') !== b.cle) refus.push('la provenance du lien n\'est pas celle du brouillon')
    if (!l?.ok) { refus.push('le lien de ses dates ne s\'ouvre pas'); continue }
    const s = l.saison
    if (s.genre !== 'organisateur' || simple(s.nom ?? '') !== simple(b.organisation ?? ''))
      refus.push(`le lien porte les dates de « ${s.nom} », pas les siennes`)
    if (!s.dates.some((d) => d.date >= jour)) refus.push('toutes les dates du lien sont passées')
    if (!s.releveLe || s.releveLe > jour || ajouterJours(s.releveLe, r?.releve_max_jours ?? 30) < jour)
      refus.push('les prix ont été relevés il y a trop longtemps')
  }
  return { refus: [...new Set(refus)], aRelire }
}

/** Le lot entier. Le plafond compte ce qui est déjà parti aujourd'hui. */
export const controlerTout = (brouillons, contexte) => {
  const lot = controlerLeLot(contexte)
  const partis = contexte.journal.filter((l) => l.date === contexte.jour).length
  let place = (contexte.reglages?.plafond_du_jour ?? 0) - partis
  // La règle d'arrêt se compte message par message : à deux du terme, un lot de
  // cinq la franchirait avant qu'on la relise.
  const { messages: terme = Infinity, diffusions = 0 } = contexte.reglages?.arret ?? {}
  const diffusent = new Set(contexte.journal.filter((l) => l.diffuse).map((l) => l.cle)).size
  let avantTerme = diffusent < diffusions ? terme - contexte.journal.length : Infinity
  const vus = new Set()
  return {
    lot,
    messages: brouillons.map(({ fichier, brouillon }) => {
      const { refus, aRelire } = controler(brouillon, contexte)
      const adresse = brouillon?.a?.toLowerCase() ?? ''
      const siens = [adresse, maison(adresse), brouillon?.cle && `cle:${brouillon.cle}`,
        brouillon?.organisation && `nom:${simple(brouillon.organisation)}`].filter(Boolean)
      if (siens.some((x) => vus.has(x))) refus.push('deux brouillons pour le même organisateur')
      for (const x of siens) vus.add(x)
      if (!refus.length && --place < 0) refus.push(`plafond du jour atteint (${contexte.reglages?.plafond_du_jour})`)
      if (!refus.length && --avantTerme < 0) refus.push(`la règle d'arrêt tombe à ${terme} messages : relis les réponses d'abord`)
      return { fichier, a: brouillon?.a ?? '?', refus, aRelire }
    }),
  }
}

/* ─── LA LIGNE DE COMMANDE ─────────────────────────────────────────────────── */

const DEPOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values, positionals: [dossier] } = parseArgs({ allowPositionals: true, options: { jour: { type: 'string' } } })
  const arreter = (quoi) => { console.error(`✗ ${quoi}`); process.exit(1) }
  if (!dossier || !existsSync(dossier)) arreter('il manque le dossier privé')
  const racine = resolve(dossier)
  if (!relative(DEPOT, racine).startsWith('..')) arreter('ce dossier est dans le dépôt, qui est public : déplace-le ailleurs')
  const jour = values.jour ?? new Date().toLocaleDateString('fr-CA')
  if (!estUnJour(jour)) arreter('--jour s\'écrit AAAA-MM-JJ')
  const lire = (nom, defaut) => existsSync(join(racine, nom)) ? readFileSync(join(racine, nom), 'utf8') : defaut
  let reglages
  try { reglages = JSON.parse(lire('reglages.json', '{}')) } catch { arreter('reglages.json est illisible') }
  // Un fichier absent ou mal nommé se lirait « personne n'a dit non ».
  for (const f of ['journal.csv', 'opposition.txt'])
    if (!existsSync(join(racine, f))) arreter(`il manque ${f} (vide au départ, avec sa ligne de titres pour le journal)`)
  let journal, opposition
  try { journal = lireJournal(lire('journal.csv', '')); opposition = lireOpposition(lire('opposition.txt', '')) }
  catch (e) { arreter(e.message) }
  const contexte = { reglages, jour, journal, opposition }
  const dossierBrouillons = join(racine, 'brouillons')
  const brouillons = (existsSync(dossierBrouillons) ? readdirSync(dossierBrouillons) : [])
    .filter((f) => f.endsWith('.md')).sort()
    .map((fichier) => ({ fichier, brouillon: lireBrouillon(readFileSync(join(dossierBrouillons, fichier), 'utf8')) }))

  const { lot, messages } = controlerTout(brouillons, contexte)
  for (const l of lot) console.log(`✗ tout le lot : ${l}`)
  for (const m of messages) {
    console.log(`${m.refus.length ? '✗' : '✓'} ${m.fichier} → ${m.a}`)
    for (const x of m.refus) console.log(`    refusé : ${x}`)
    for (const x of m.aRelire) console.log(`    à relire : ${x}`)
  }
  const bons = messages.filter((m) => !m.refus.length).length
  console.log(lot.length ? '\nRien ne part tant que ces points restent ouverts.'
    : `\n${bons} brouillon(s) à relire, ${messages.length - bons} refusé(s). C'est toi qui envoies.`)
  process.exit(lot.length || bons < messages.length ? 1 : 0)
}
